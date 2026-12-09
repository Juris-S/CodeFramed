package uk.paradigmshifters.codeframed

import com.google.gson.JsonObject
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.util.TextRange

data class CodeSnapshot(
    val text: String,
    val language: String,
    val fileName: String,
    val startLine: Int,
    val endLine: Int,
    val tabSize: Int,
    val forced: Boolean
) {
    fun toJson(): JsonObject = JsonObject().apply {
        addProperty("type", "snapshot")
        addProperty("text", text)
        addProperty("language", language)
        addProperty("fileName", fileName)
        addProperty("startLine", startLine)
        addProperty("tabSize", tabSize)
        if (forced) addProperty("forced", true)
    }
}

object SelectionHelper {
    fun snapshotOf(editor: Editor, forced: Boolean = false): CodeSnapshot {
        val doc = editor.document
        val file = FileDocumentManager.getInstance().getFile(doc)
        val selection = editor.selectionModel
        val tabSize = editor.settings.getTabSize(editor.project)
        val fileName = file?.name ?: "snippet"
        val language = LanguageMap.shikiLanguageFor(file)

        if (!selection.hasSelection()) {
            val lineCount = doc.lineCount.coerceAtLeast(1)
            return CodeSnapshot(
                text = doc.text,
                language = language,
                fileName = fileName,
                startLine = 1,
                endLine = lineCount,
                tabSize = tabSize,
                forced = forced
            )
        }

        val startOffset = selection.selectionStart
        val endOffset = selection.selectionEnd
        val startLineIdx = doc.getLineNumber(startOffset)
        var endLineIdx = doc.getLineNumber(endOffset)
        if (endLineIdx > startLineIdx && endOffset == doc.getLineStartOffset(endLineIdx)) {
            endLineIdx -= 1
        }

        val text = if (startLineIdx == endLineIdx) {
            selection.selectedText ?: ""
        } else {
            val rangeStart = doc.getLineStartOffset(startLineIdx)
            val rangeEnd = doc.getLineEndOffset(endLineIdx)
            doc.getText(TextRange(rangeStart, rangeEnd))
        }

        return CodeSnapshot(
            text = text,
            language = language,
            fileName = fileName,
            startLine = startLineIdx + 1,
            endLine = endLineIdx + 1,
            tabSize = tabSize,
            forced = forced
        )
    }
}
