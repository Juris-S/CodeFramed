package uk.paradigmshifters.codeframed

import com.intellij.openapi.vfs.VirtualFile

object LanguageMap {
    private val byExtension = mapOf(
        "cs" to "csharp",
        "csx" to "csharp",
        "fs" to "fsharp",
        "fsx" to "fsharp",
        "fsi" to "fsharp",
        "vb" to "vb",
        "xaml" to "xml",
        "axaml" to "xml",
        "csproj" to "xml",
        "fsproj" to "xml",
        "vbproj" to "xml",
        "props" to "xml",
        "targets" to "xml",
        "razor" to "razor",
        "cshtml" to "razor",
        "shader" to "hlsl",
        "hlsl" to "hlsl",
        "cginc" to "hlsl",
        "compute" to "hlsl",
        "glsl" to "glsl",
        "vert" to "glsl",
        "frag" to "glsl",
        "ts" to "typescript",
        "tsx" to "tsx",
        "js" to "javascript",
        "jsx" to "jsx",
        "mjs" to "javascript",
        "cjs" to "javascript",
        "kt" to "kotlin",
        "kts" to "kotlin",
        "java" to "java",
        "cpp" to "cpp",
        "cc" to "cpp",
        "cxx" to "cpp",
        "hpp" to "cpp",
        "hh" to "cpp",
        "h" to "cpp",
        "c" to "c",
        "rs" to "rust",
        "go" to "go",
        "py" to "python",
        "rb" to "ruby",
        "php" to "php",
        "swift" to "swift",
        "sql" to "sql",
        "json" to "json",
        "jsonc" to "jsonc",
        "yaml" to "yaml",
        "yml" to "yaml",
        "toml" to "toml",
        "xml" to "xml",
        "html" to "html",
        "htm" to "html",
        "css" to "css",
        "scss" to "scss",
        "less" to "less",
        "md" to "markdown",
        "sh" to "shellscript",
        "bash" to "shellscript",
        "zsh" to "shellscript",
        "ps1" to "powershell",
        "psm1" to "powershell",
        "dockerfile" to "dockerfile",
        "lua" to "lua",
        "gd" to "gdscript",
        "zig" to "zig"
    )

    fun shikiLanguageFor(file: VirtualFile?): String {
        if (file == null) return "text"
        val nameLower = file.name.lowercase()
        if (nameLower == "dockerfile") return "dockerfile"
        val ext = file.extension?.lowercase() ?: return "text"
        return byExtension[ext] ?: ext
    }

    fun dedentCode(text: String, tabSize: Int = 4): String {
        val indent = " ".repeat(tabSize.coerceAtLeast(1))
        val lines = text
            .replace("\r\n", "\n")
            .replace("\r", "\n")
            .replace("\t", indent)
            .split("\n")
            .toMutableList()
        while (lines.isNotEmpty() && lines.last().isBlank()) {
            lines.removeAt(lines.lastIndex)
        }
        val minIndent = lines
            .filter { it.isNotBlank() }
            .minOfOrNull { line -> line.indexOfFirst { it != ' ' }.let { if (it < 0) line.length else it } }
            ?: 0
        return lines.joinToString("\n") { line ->
            if (line.length >= minIndent) line.substring(minIndent) else line.trimStart()
        }
    }
}
