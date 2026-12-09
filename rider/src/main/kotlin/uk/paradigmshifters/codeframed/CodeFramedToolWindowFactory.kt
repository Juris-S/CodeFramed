package uk.paradigmshifters.codeframed

import com.intellij.openapi.project.DumbAware
import com.intellij.openapi.project.Project
import com.intellij.openapi.wm.ToolWindow
import com.intellij.openapi.wm.ToolWindowFactory
import com.intellij.ui.content.ContentFactory

class CodeFramedToolWindowFactory : ToolWindowFactory, DumbAware {
    override fun createToolWindowContent(project: Project, toolWindow: ToolWindow) {
        val service = CodeFramedPanelService.getInstance(project)
        val content = ContentFactory.getInstance().createContent(service.getComponent(), "", false)
        toolWindow.contentManager.addContent(content)
    }
}
