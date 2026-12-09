# Code Framed

Free, open-source code screenshot extensions for **VS Code** and **JetBrains Rider** by
**Paradigm Shifters**. Turn selected code into framed images (PNG, SVG with real selectable
text, or animated GIF) with themes, gradients, window chrome, brand footers and social sizes,
all rendered locally with zero telemetry.

Clean-room implementation, written from scratch. Not affiliated with any other extension of
the same name.

## Screenshots

<table>
<tr><td align="center" width="50%"><img src="docs/screenshots/panel.png" alt="Live panel beside the editor" width="480"><br><sub><b>Live panel beside the editor</b></sub></td><td align="center" width="50%"><img src="docs/screenshots/sidebar.png" alt="Activity bar sidebar" width="480"><br><sub><b>Activity bar sidebar</b></sub></td></tr>
<tr><td align="center" width="50%"><img src="docs/screenshots/tokyo-neon.png" alt="Tokyo Night on Neon" width="480"><br><sub><b>Tokyo Night on Neon</b></sub></td><td align="center" width="50%"><img src="docs/screenshots/dracula-grape.png" alt="Dracula on Grape, Windows chrome" width="480"><br><sub><b>Dracula on Grape, Windows chrome</b></sub></td></tr>
<tr><td align="center" width="50%"><img src="docs/screenshots/onelight-flamingo.png" alt="One Light on Flamingo" width="480"><br><sub><b>One Light on Flamingo</b></sub></td><td align="center" width="50%"><img src="docs/screenshots/catppuccin-ocean.png" alt="Focus mode on Catppuccin Mocha" width="480"><br><sub><b>Focus mode on Catppuccin Mocha</b></sub></td></tr>
</table>

## Use it

### VS Code

1. Select code (or nothing: the whole file is used).
2. Press `Ctrl+Alt+Shift+S` (macOS `⌥⇧⌘S`), right-click → **Capture Selection**, or click the
   camera icon in the status bar.
3. Tune the look in the panel, then **Copy** (`⌘/Ctrl+C`) or **Save** (`⌘/Ctrl+S`).

While the panel is open it follows your selection: select other code and the preview updates.
Click a line in the preview to highlight it (Shift+click for a range, or type `3-5, 9`), and
turn on **Focus mode** to dim everything else. The **Code** box lets you edit the snippet
before capture without touching the file.

The **Code Framed** icon in the activity bar opens a sidebar with one-click capture,
copy/save, quick settings and your recently saved images.

### JetBrains Rider (and IntelliJ Platform IDEs)

1. Install the built plugin `.zip` (`rider/build/distributions/codeframed-rider-*.zip`) via
   **Settings → Plugins → gear icon → Install Plugin from Disk...** and restart Rider.
2. Select code in any editor and press `Ctrl+Alt+Shift+S` (macOS `⌥⇧⌘S`), or right-click →
   **Code Framed → Capture Selection**.
3. The **Code Framed** tool window opens on the right, matches your active Rider theme
   automatically via UI tokens, and shares the exact same renderer and controls as VS Code.

## Commands & Settings

- **Commands**: Capture Selection, Open Panel, Copy Image, Save Image, Choose Save Folder
  (VS Code), Copy Selection as Markdown Snippet (fenced block with a `file:start-end` caption
  and common indentation removed).
- **VS Code Settings**: `codeframed.saveFolder`, `codeframed.showStatusBarButton`,
  `codeframed.format` (`png` / `svg` / `gif`), `codeframed.windowStyle` (`mac` / `windows` /
  `none`), `codeframed.lineNumbers`. Everything else is set in the panel and persisted between
  sessions.

## Features

- **Themes**: all 90+ bundled Shiki themes, plus **Match editor** which follows your active
  VS Code or Rider editor colors.
- **Backdrop**: 12 gradients, solid color, or transparent.
- **Window chrome**: macOS or Windows title bars with an editable title, or none.
- **Point at what matters**: click / Shift+click / typed `3-5, 9` line highlights, focus mode,
  accurate line numbers, automatic dedent, CRLF normalization and tab expansion.
- **Export**: PNG copy + save at 1x to 4x, SVG with real selectable text and preserved indentation,
  animated GIF (typing or line-by-line), and exact social sizes (X/Twitter 1600×900, LinkedIn
  1200×627, Instagram square/portrait, Story/Reel 1080×1920, 1920×1080 slides, 1200×630 Open
  Graph).
- **Brand**: @handle and logo under the window; save and apply named brand templates in one
  click.
- **Consistent UI tokens**: all panel and sidebar styling is driven by `--cf-*` design tokens
  bridged to VS Code (`--vscode-*`) and JetBrains Rider (`--jb-*`) theme variables.

## Build & run

### VS Code extension

```sh
npm install
npm run build
npm run package
```

Open this folder in VS Code and press **F5** to launch the Extension Development Host, or
install the generated `.vsix` file.

For UI development in a browser without an IDE:

```sh
npm run dev
```

Open the printed localhost URL (`/sidebar.html` previews the VS Code sidebar).

### JetBrains Rider plugin

Requires JDK 21 and the webview built (`npm run build:webview`):

```sh
npm run build:webview
cd rider
./gradlew buildPlugin
```

The installable plugin archive is written to `rider/build/distributions/`.

## Contributing

Contributions are welcome. Before your first pull request, read the
[Contributor Licence Agreement](CLA.md). You keep copyright in your contributions, and you sign
once by commenting on your pull request.

## Licence

Code Framed is licensed under the [GNU Affero General Public License v3.0](LICENSE)
(`AGPL-3.0-only`).

Contributions are accepted under the [Contributor Licence Agreement](CLA.md). You keep your
copyright, and the agreement lets Paradigm Shifters also release Code Framed under other terms.

The "Code Framed" name and logos are trademarks of Paradigm Shifters
(<https://paradigmshifters.uk>) and are not covered by the AGPL. Forks must use a different
name and remove the logos.

Third-party notices: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
