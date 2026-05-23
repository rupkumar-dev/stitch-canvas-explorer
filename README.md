# Stitch Canvas Explorer

Offline Stitch Canvas Explorer is a local HTML workspace viewer for browsing project pages and image assets on a visual canvas. It runs from this folder and can scan the parent workspace for HTML and image files.

## Features

- Opens a local browser-based canvas at `http://localhost:8080/viewer.html`
- Scans the parent workspace through `/api/scan`
- Lists HTML pages and image assets in the sidebar
- Opens pages as movable canvas frames
- Supports zoom, pan, grid arrangement, minimap, dashboard, and layout export
- Runs locally without uploading project files anywhere

## Project Files

| File | Purpose |
| --- | --- |
| `viewer.html` | Main application page |
| `index.html` | Redirect page for GitHub Pages |
| `app.js` | Canvas, scanning, sidebar, layout, and interaction logic |
| `styles.css` | Application styling |
| `run-workspace.ps1` | PowerShell local server and workspace scanner |
| `server.js` | Node.js local server alternative |

## Run With PowerShell

From this project folder:

```powershell
.\run-workspace.ps1
```

The script starts a local HTTP server and opens:

```text
http://localhost:8080/viewer.html
```

If port `8080` is busy, the script tries the next available port up to `8100`.

To stop the server, press `Ctrl + C` in the PowerShell window.

## How Workspace Scanning Works

`run-workspace.ps1` serves the app from this folder, but scans the parent folder as the workspace. For example:

```text
Parent Folder/
  your-project-files/
  stitch-canvas-explorer/
    viewer.html
    app.js
    styles.css
    run-workspace.ps1
```

The scanner ignores folders such as:

```text
node_modules, .git, .gemini, brain, .system_generated, stitch-canvas-explorer
```

It includes:

```text
.html, .htm, .png, .jpg, .jpeg, .svg, .webp, .gif
```

## Optional Node Server

If you prefer Node.js, you can run:

```powershell
node server.js
```

Then open:

```text
http://localhost:8080/stitch-canvas-explorer/viewer.html
```

The PowerShell launcher is the recommended option because it opens the shorter `/viewer.html` URL.

## GitHub Pages

GitHub Pages can host the static app UI. After deployment, open:

```text
https://your-username.github.io/stitch-canvas-explorer/
```

`index.html` redirects this URL to `viewer.html`.

Local workspace scanning through `/api/scan` only works when running the local PowerShell or Node server.

## Troubleshooting

If the page does not open, check that PowerShell is running from the `stitch-canvas-explorer` folder.

If the scan does not show files, make sure the HTML or image files are in the parent workspace and not inside one of the excluded folders.

If port `8080` is already in use, look at the PowerShell output for the actual port that was selected.
