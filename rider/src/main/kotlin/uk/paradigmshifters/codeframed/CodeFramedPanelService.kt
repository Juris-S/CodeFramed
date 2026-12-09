package uk.paradigmshifters.codeframed

import com.google.gson.Gson
import com.google.gson.JsonArray
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import com.intellij.ide.ui.LafManagerListener
import com.intellij.openapi.Disposable
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.Service
import com.intellij.openapi.editor.EditorFactory
import com.intellij.openapi.editor.event.SelectionEvent
import com.intellij.openapi.editor.event.SelectionListener
import com.intellij.openapi.fileChooser.FileChooserFactory
import com.intellij.openapi.fileChooser.FileSaverDescriptor
import com.intellij.openapi.ide.CopyPasteManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.Disposer
import com.intellij.openapi.vfs.LocalFileSystem
import com.intellij.openapi.wm.ToolWindowManager
import com.intellij.ui.jcef.JBCefApp
import com.intellij.ui.jcef.JBCefBrowser
import com.intellij.ui.jcef.JBCefBrowserBase
import com.intellij.ui.jcef.JBCefJSQuery
import com.intellij.util.Alarm
import org.cef.browser.CefBrowser
import org.cef.browser.CefFrame
import org.cef.handler.CefRequestHandlerAdapter
import org.cef.handler.CefResourceHandler
import org.cef.handler.CefResourceRequestHandler
import org.cef.handler.CefResourceRequestHandlerAdapter
import org.cef.misc.BoolRef
import org.cef.network.CefRequest
import java.awt.Image
import java.awt.Toolkit
import java.awt.datatransfer.DataFlavor
import java.awt.datatransfer.StringSelection
import java.awt.datatransfer.Transferable
import java.awt.datatransfer.UnsupportedFlavorException
import java.io.ByteArrayInputStream
import java.io.File
import java.nio.charset.StandardCharsets
import java.util.Base64
import javax.imageio.ImageIO
import javax.swing.JComponent
import javax.swing.JLabel
import javax.swing.SwingConstants

@Service(Service.Level.PROJECT)
class CodeFramedPanelService(private val project: Project) : Disposable {

    private val gson = Gson()
    private val debounceAlarm = Alarm(Alarm.ThreadToUse.SWING_THREAD, this)
    private var browser: JBCefBrowser? = null
    private var jsQuery: JBCefJSQuery? = null
    private var ready = false
    private var pendingSnapshot: CodeSnapshot? = null

    init {
        val multicaster = EditorFactory.getInstance().eventMulticaster
        multicaster.addSelectionListener(object : SelectionListener {
            override fun selectionChanged(e: SelectionEvent) {
                val editor = e.editor
                if (editor.project != project || !editor.selectionModel.hasSelection()) return
                val tw = ToolWindowManager.getInstance(project).getToolWindow("Code Framed")
                if (tw == null || !tw.isVisible) return
                debounceAlarm.cancelAllRequests()
                debounceAlarm.addRequest({
                    if (!project.isDisposed && editor.selectionModel.hasSelection()) {
                        sendSnapshot(SelectionHelper.snapshotOf(editor, forced = false))
                    }
                }, 200)
            }
        }, this)

        ApplicationManager.getApplication().messageBus.connect(this)
            .subscribe(LafManagerListener.TOPIC, LafManagerListener {
                updateThemeCss()
            })
    }

    fun getComponent(): JComponent {
        if (!JBCefApp.isSupported()) {
            return JLabel(
                "Code Framed requires JetBrains JCEF support, which is disabled in this runtime.",
                SwingConstants.CENTER
            )
        }
        val existing = browser
        if (existing != null) return existing.component

        val jbBrowser = JBCefBrowser()
        val query = JBCefJSQuery.create(jbBrowser as JBCefBrowserBase)
        query.addHandler { payload ->
            handleWebMessage(payload)
            null
        }
        Disposer.register(this, query)
        Disposer.register(this, jbBrowser)

        jbBrowser.jbCefClient.addRequestHandler(object : CefRequestHandlerAdapter() {
            override fun getResourceRequestHandler(
                browser: CefBrowser?,
                frame: CefFrame?,
                request: CefRequest?,
                isNavigation: Boolean,
                isDownload: Boolean,
                requestInitiator: String?,
                disableDefaultHandling: BoolRef?
            ): CefResourceRequestHandler? {
                val url = request?.url ?: return null
                if (!url.startsWith(WebviewResourceHandler.ORIGIN)) return null
                return object : CefResourceRequestHandlerAdapter() {
                    override fun getResourceHandler(
                        browser: CefBrowser?,
                        frame: CefFrame?,
                        request: CefRequest?
                    ): CefResourceHandler = WebviewResourceHandler(
                        bridgeScriptProvider = {
                            "window.__codeframedHost = { postMessage: function(json) { ${query.inject("json")} } };"
                        },
                        themeCssProvider = { ThemeBridge.buildCssVariables() }
                    )
                }
            }
        }, jbBrowser.cefBrowser)

        browser = jbBrowser
        jsQuery = query
        jbBrowser.loadURL("${WebviewResourceHandler.ORIGIN}/index.html")
        return jbBrowser.component
    }

    fun showAndCapture(snapshot: CodeSnapshot?) {
        val tw = ToolWindowManager.getInstance(project).getToolWindow("Code Framed")
        if (snapshot != null) {
            pendingSnapshot = snapshot
        }
        if (tw != null) {
            tw.show {
                if (snapshot != null) {
                    sendSnapshot(snapshot)
                }
            }
        } else if (snapshot != null) {
            sendSnapshot(snapshot)
        }
    }

    fun sendSnapshot(snapshot: CodeSnapshot) {
        pendingSnapshot = snapshot
        if (ready) {
            postToWeb(snapshot.toJson())
        }
    }

    private fun updateThemeCss() {
        val b = browser ?: return
        val css = gson.toJson(ThemeBridge.buildCssVariables())
        val js = """
            (function() {
              var el = document.getElementById('cf-jb-theme');
              if (!el) {
                el = document.createElement('style');
                el.id = 'cf-jb-theme';
                document.head.appendChild(el);
              }
              el.textContent = $css;
            })();
        """.trimIndent()
        b.cefBrowser.executeJavaScript(js, b.cefBrowser.url, 0)
    }

    private fun postToWeb(obj: JsonObject) {
        val b = browser ?: return
        val json = gson.toJson(obj)
        b.cefBrowser.executeJavaScript(
            "window.__codeframedReceive && window.__codeframedReceive($json);",
            b.cefBrowser.url,
            0
        )
    }

    private fun postResult(action: String, ok: Boolean, message: String) {
        postToWeb(JsonObject().apply {
            addProperty("type", "result")
            addProperty("action", action)
            addProperty("ok", ok)
            addProperty("message", message)
        })
    }

    private fun buildStateMessage(): JsonObject {
        val st = CodeFramedSettingsService.getInstance().state
        val lookObj = if (st.lookJson.isNotBlank()) {
            try { JsonParser.parseString(st.lookJson).asJsonObject } catch (_: Exception) { JsonObject() }
        } else {
            JsonObject()
        }
        val configObj = if (st.configJson.isNotBlank()) {
            try { JsonParser.parseString(st.configJson).asJsonObject } catch (_: Exception) { defaultConfigJson() }
        } else {
            defaultConfigJson()
        }
        return JsonObject().apply {
            addProperty("type", "cf-state")
            add("settings", lookObj)
            add("config", configObj)
        }
    }

    private fun defaultConfigJson(): JsonObject = JsonObject().apply {
        addProperty("format", "png")
        addProperty("windowStyle", "mac")
        addProperty("lineNumbers", false)
    }

    private fun handleWebMessage(payload: String) {
        val msg = try {
            JsonParser.parseString(payload).asJsonObject
        } catch (_: Exception) {
            return
        }
        val type = msg.get("type")?.asString ?: return
        when (type) {
            "ready" -> {
                ready = true
                updateThemeCss()
                postToWeb(buildStateMessage())
                pendingSnapshot?.let { postToWeb(it.toJson()) }
            }
            "settings" -> {
                val st = CodeFramedSettingsService.getInstance().state
                msg.get("settings")?.let { st.lookJson = gson.toJson(it) }
                msg.get("config")?.let { st.configJson = gson.toJson(it) }
            }
            "config" -> {
                val st = CodeFramedSettingsService.getInstance().state
                msg.get("config")?.let { st.configJson = gson.toJson(it) }
            }
            "copy" -> handleCopy(msg)
            "save" -> handleSave(msg)
        }
    }

    private fun handleCopy(msg: JsonObject) {
        val kind = msg.get("kind")?.asString ?: "png"
        try {
            if (kind == "svg") {
                val text = msg.get("text")?.asString ?: ""
                CopyPasteManager.getInstance().setContents(StringSelection(text))
                postResult("copy", true, "SVG markup copied to clipboard")
                return
            }
            val base64 = msg.get("base64")?.asString ?: ""
            val bytes = Base64.getDecoder().decode(base64)
            val image = ImageIO.read(ByteArrayInputStream(bytes))
                ?: throw IllegalStateException("Could not decode PNG image")
            Toolkit.getDefaultToolkit().systemClipboard.setContents(ImageSelection(image), null)
            postResult("copy", true, "Copied to clipboard")
        } catch (e: Exception) {
            postResult("copy", false, e.message ?: "Copy failed")
        }
    }

    private fun handleSave(msg: JsonObject) {
        val kind = msg.get("kind")?.asString ?: "png"
        val suggestedName = msg.get("name")?.asString ?: "codeframed.$kind"
        val bytes = try {
            if (kind == "svg") {
                (msg.get("text")?.asString ?: "").toByteArray(StandardCharsets.UTF_8)
            } else {
                Base64.getDecoder().decode(msg.get("base64")?.asString ?: "")
            }
        } catch (e: Exception) {
            postResult("save", false, e.message ?: "Failed to decode image")
            return
        }

        ApplicationManager.getApplication().invokeLater {
            try {
                val st = CodeFramedSettingsService.getInstance().state
                val descriptor = FileSaverDescriptor(
                    "Save ${kind.uppercase()}",
                    "Save Code Framed image",
                    kind
                )
                val dialog = FileChooserFactory.getInstance().createSaveFileDialog(descriptor, project)
                val baseDir = st.saveFolder.takeIf { it.isNotBlank() }?.let {
                    LocalFileSystem.getInstance().findFileByPath(it)
                }
                val wrapper = dialog.save(baseDir, suggestedName) ?: return@invokeLater
                val file = wrapper.file
                file.writeBytes(bytes)
                file.parentFile?.absolutePath?.let { st.saveFolder = it }
                recordRecent(st, file)
                postResult("save", true, "Saved ${file.absolutePath}")
            } catch (e: Exception) {
                postResult("save", false, e.message ?: "Save failed")
            }
        }
    }

    private fun recordRecent(st: CodeFramedSettingsService.State, file: File) {
        val list = try {
            JsonParser.parseString(st.recentsJson).asJsonArray
        } catch (_: Exception) {
            JsonArray()
        }
        val next = JsonArray()
        next.add(JsonObject().apply {
            addProperty("name", file.name)
            addProperty("path", file.absolutePath)
        })
        for (el in list) {
            if (next.size() >= 12) break
            val obj = el.asJsonObject
            if (obj.get("path")?.asString != file.absolutePath) {
                next.add(obj)
            }
        }
        st.recentsJson = gson.toJson(next)
    }

    override fun dispose() {
        debounceAlarm.cancelAllRequests()
        ready = false
        browser = null
        jsQuery = null
    }

    private class ImageSelection(private val image: Image) : Transferable {
        override fun getTransferDataFlavors(): Array<DataFlavor> = arrayOf(DataFlavor.imageFlavor)
        override fun isDataFlavorSupported(flavor: DataFlavor): Boolean = flavor == DataFlavor.imageFlavor
        override fun getTransferData(flavor: DataFlavor): Any {
            if (flavor != DataFlavor.imageFlavor) throw UnsupportedFlavorException(flavor)
            return image
        }
    }

    companion object {
        fun getInstance(project: Project): CodeFramedPanelService =
            project.getService(CodeFramedPanelService::class.java)
    }
}
