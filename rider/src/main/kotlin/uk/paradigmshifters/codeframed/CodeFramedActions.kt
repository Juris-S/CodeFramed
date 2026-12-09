package uk.paradigmshifters.codeframed

import com.intellij.notification.NotificationGroupManager
import com.intellij.notification.NotificationType
import com.intellij.openapi.actionSystem.ActionUpdateThread
import com.intellij.openapi.actionSystem.AnAction
import com.intellij.openapi.actionSystem.AnActionEvent
import com.intellij.openapi.actionSystem.CommonDataKeys
import com.intellij.openapi.fileEditor.FileEditorManager
import com.intellij.openapi.ide.CopyPasteManager
import com.intellij.openapi.project.DumbAware
import java.awt.datatransfer.StringSelection

class CaptureSelectionAction : AnAction(), DumbAware {
    override fun getActionUpdateThread(): ActionUpdateThread = ActionUpdateThread.BGT

    override fun actionPerformed(e: AnActionEvent) {
        val project = e.project ?: return
        val editor = e.getData(CommonDataKeys.EDITOR)
            ?: FileEditorManager.getInstance(project).selectedTextEditor
        val snapshot = editor?.let { SelectionHelper.snapshotOf(it, forced = true) }
        CodeFramedPanelService.getInstance(project).showAndCapture(snapshot)
    }
}

class OpenPanelAction : AnAction(), DumbAware {
    override fun getActionUpdateThread(): ActionUpdateThread = ActionUpdateThread.BGT

    override fun actionPerformed(e: AnActionEvent) {
        val project = e.project ?: return
        val editor = FileEditorManager.getInstance(project).selectedTextEditor
        val snapshot = if (editor != null && editor.selectionModel.hasSelection()) {
            SelectionHelper.snapshotOf(editor, forced = true)
        } else {
            null
        }
        CodeFramedPanelService.getInstance(project).showAndCapture(snapshot)
    }
}

class CopyMarkdownAction : AnAction(), DumbAware {
    override fun getActionUpdateThread(): ActionUpdateThread = ActionUpdateThread.BGT

    override fun actionPerformed(e: AnActionEvent) {
        val project = e.project ?: return
        val editor = e.getData(CommonDataKeys.EDITOR)
            ?: FileEditorManager.getInstance(project).selectedTextEditor
            ?: return
        val snap = SelectionHelper.snapshotOf(editor, forced = true)
        val dedented = LanguageMap.dedentCode(snap.text, snap.tabSize)
        val markdown = "```${snap.language} ${snap.fileName}:${snap.startLine}-${snap.endLine}\n$dedented\n```"
        CopyPasteManager.getInstance().setContents(StringSelection(markdown))
        try {
            NotificationGroupManager.getInstance()
                .getNotificationGroup("Code Framed")
                ?.createNotification(
                    "Markdown snippet copied (${snap.fileName}:${snap.startLine}-${snap.endLine}).",
                    NotificationType.INFORMATION
                )
                ?.notify(project)
        } catch (_: Exception) {
            // Notification group is optional if not registered
        }
    }
}
