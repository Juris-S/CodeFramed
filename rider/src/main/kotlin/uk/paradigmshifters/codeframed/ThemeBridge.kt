package uk.paradigmshifters.codeframed

import com.intellij.openapi.editor.colors.EditorColorsManager
import com.intellij.ui.JBColor
import com.intellij.util.ui.JBUI
import com.intellij.util.ui.UIUtil
import java.awt.Color
import javax.swing.UIManager

object ThemeBridge {
    private fun hex(c: Color?): String {
        val color = c ?: return "#1e1f22"
        return String.format("#%02x%02x%02x", color.red, color.green, color.blue)
    }

    private fun uiColor(key: String, fallback: Color): Color =
        UIManager.getColor(key) ?: fallback

    fun buildCssVariables(): String {
        val scheme = EditorColorsManager.getInstance().globalScheme
        val editorBg = scheme.defaultBackground
        val editorFg = scheme.defaultForeground
        val panelBg = UIUtil.getPanelBackground()
        val labelFg = UIUtil.getLabelForeground()
        val mutedFg = UIUtil.getContextHelpForeground()
        val border = JBColor.border()
        val accent = uiColor("Focus.borderColor", uiColor("Button.default.startBackground", JBColor(0x3574F0, 0x3574F0)))
        val btnBg = uiColor("Button.default.startBackground", accent)
        val btnFg = uiColor("Button.default.foreground", Color.WHITE)
        val btnHover = btnBg.brighter()
        val btn2Bg = uiColor("Button.startBackground", JBUI.CurrentTheme.Button.buttonColorStart())
        val btn2Fg = uiColor("Button.foreground", labelFg)
        val btn2Hover = btn2Bg.brighter()
        val inputBg = uiColor("TextField.background", editorBg)
        val inputFg = uiColor("TextField.foreground", labelFg)
        val inputBorder = uiColor("Component.borderColor", border)
        val linkFg = JBUI.CurrentTheme.Link.Foreground.ENABLED
        val fontFamily = UIUtil.getLabelFont().family.replace("\"", "")
        val monoFamily = scheme.editorFontName.replace("\"", "")

        return """
            :root {
              --jb-editor-background: ${hex(editorBg)};
              --jb-editor-foreground: ${hex(editorFg)};
              --jb-surface-background: ${hex(panelBg)};
              --jb-foreground: ${hex(labelFg)};
              --jb-muted-foreground: ${hex(mutedFg)};
              --jb-border-color: ${hex(border)};
              --jb-accent-color: ${hex(accent)};
              --jb-button-background: ${hex(btnBg)};
              --jb-button-hover-background: ${hex(btnHover)};
              --jb-button-foreground: ${hex(btnFg)};
              --jb-secondary-button-background: ${hex(btn2Bg)};
              --jb-secondary-button-hover-background: ${hex(btn2Hover)};
              --jb-secondary-button-foreground: ${hex(btn2Fg)};
              --jb-input-background: ${hex(inputBg)};
              --jb-input-foreground: ${hex(inputFg)};
              --jb-input-border: ${hex(inputBorder)};
              --jb-link-foreground: ${hex(linkFg)};
              --jb-font-family: "$fontFamily", system-ui, -apple-system, "Segoe UI", sans-serif;
              --jb-mono-font-family: "$monoFamily", "JetBrains Mono", ui-monospace, monospace;
            }
        """.trimIndent()
    }
}
