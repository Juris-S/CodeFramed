package uk.paradigmshifters.codeframed

import org.cef.callback.CefCallback
import org.cef.handler.CefResourceHandlerAdapter
import org.cef.misc.IntRef
import org.cef.misc.StringRef
import org.cef.network.CefRequest
import org.cef.network.CefResponse
import java.net.URI
import java.nio.charset.StandardCharsets

class WebviewResourceHandler(
    private val bridgeScriptProvider: () -> String,
    private val themeCssProvider: () -> String
) : CefResourceHandlerAdapter() {

    private var data: ByteArray = ByteArray(0)
    private var offset: Int = 0
    private var mimeType: String = "application/octet-stream"
    private var statusCode: Int = 200

    override fun processRequest(request: CefRequest, callback: CefCallback): Boolean {
        val rawPath = try {
            URI(request.url).path.orEmpty().removePrefix("/")
        } catch (_: Exception) {
            "index.html"
        }
        val path = if (rawPath.isEmpty()) "index.html" else rawPath
        val resourcePath = "webview/$path"
        val stream = javaClass.classLoader.getResourceAsStream(resourcePath)

        if (stream == null) {
            statusCode = 404
            mimeType = "text/plain"
            data = "Not found: $path".toByteArray(StandardCharsets.UTF_8)
        } else {
            val rawBytes = stream.use { it.readBytes() }
            statusCode = 200
            mimeType = mimeFor(path)
            data = if (path == "index.html") {
                val html = String(rawBytes, StandardCharsets.UTF_8)
                val inject = "<style id=\"cf-jb-theme\">${themeCssProvider()}</style><script>${bridgeScriptProvider()}</script>"
                val match = Regex("<head[^>]*>", RegexOption.IGNORE_CASE).find(html)
                val injectedHtml = if (match != null) {
                    html.substring(0, match.range.last + 1) + inject + html.substring(match.range.last + 1)
                } else {
                    inject + html
                }
                injectedHtml.toByteArray(StandardCharsets.UTF_8)
            } else {
                rawBytes
            }
        }
        offset = 0
        callback.Continue()
        return true
    }

    override fun getResponseHeaders(
        response: CefResponse,
        responseLength: IntRef,
        redirectUrl: StringRef
    ) {
        response.status = statusCode
        response.mimeType = mimeType
        response.setHeaderByName("Access-Control-Allow-Origin", "*", true)
        responseLength.set(data.size)
    }

    override fun readResponse(
        dataOut: ByteArray,
        bytesToRead: Int,
        bytesRead: IntRef,
        callback: CefCallback
    ): Boolean {
        if (offset >= data.size) {
            bytesRead.set(0)
            return false
        }
        val toCopy = minOf(bytesToRead, data.size - offset)
        System.arraycopy(data, offset, dataOut, 0, toCopy)
        offset += toCopy
        bytesRead.set(toCopy)
        return true
    }

    companion object {
        const val ORIGIN = "http://codeframed.local"

        private fun mimeFor(path: String): String = when {
            path.endsWith(".html") -> "text/html; charset=utf-8"
            path.endsWith(".js") || path.endsWith(".mjs") -> "application/javascript; charset=utf-8"
            path.endsWith(".css") -> "text/css; charset=utf-8"
            path.endsWith(".svg") -> "image/svg+xml"
            path.endsWith(".png") -> "image/png"
            path.endsWith(".wasm") -> "application/wasm"
            path.endsWith(".json") -> "application/json; charset=utf-8"
            else -> "application/octet-stream"
        }
    }
}
