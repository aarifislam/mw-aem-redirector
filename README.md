# MW AEM Redirector

A small Chrome extension that redirects requests to the old Moveworks AEM Cloud Manager program (`p76052`) to the new program (`p190212`) during the cloud migration window. Works across dev, stage, and prod for author / publish / preview surfaces.

## Install — for teammates

### One-time setup

Paste this into your terminal (macOS / Linux). It clones the extension into `~/Library/Application Support/mw-aem-redirector/` — a stable path that won't get wiped like Downloads.

```bash
DEST="$HOME/Library/Application Support/mw-aem-redirector"
mkdir -p "$(dirname "$DEST")"
if [ -d "$DEST/.git" ]; then
  git -C "$DEST" pull --ff-only
else
  git clone https://github.com/aarifislam/mw-aem-redirector.git "$DEST"
fi
echo "✅ Installed at: $DEST"
echo "Now: open chrome://extensions → Developer mode ON → Load unpacked → select the folder above"
```

Then in Chrome:

1. Open `chrome://extensions`.
2. Toggle **Developer mode** on (top right).
3. Click **Load unpacked** → paste `~/Library/Application Support/mw-aem-redirector` into the file dialog (⌘+Shift+G on macOS to type a path).
4. Pin the green-icon extension to your toolbar.

Verify: visit `https://author-p76052-e658870.adobeaemcloud.com/ui` — you should land on the new `p190212` host.

### Updating

Re-run the same one-liner above (it auto-detects existing install and pulls). Then hit the **↻ refresh** icon on the extension's tile at `chrome://extensions`. No re-install needed.

```bash
git -C "$HOME/Library/Application Support/mw-aem-redirector" pull --ff-only
```

> **Windows users**: replace `$HOME/Library/Application Support/mw-aem-redirector` with `%LOCALAPPDATA%\mw-aem-redirector` and run the equivalent in Git Bash or PowerShell.

## Maintainer notes

- Bump `manifest.json` → `version` whenever you push user-visible changes. Teammates' Chrome will show the new version after they `git pull` + ↻ refresh.
- Service-worker errors: `chrome://extensions` → click **service worker** under this extension → console.
- Popup-side errors: shown in the red banner at the top of the popup, also stored under `chrome.storage.local["mwAemRedirectorLastError"]`.

## How it works

- Uses the Chrome `declarativeNetRequest` API to register redirect rules at the network layer — no JS runs on every request, and Chrome's MV3 policies are respected.
- One dynamic rule per host pair. Each rule:
  - Matches `^https://<old-host>\.adobeaemcloud\.com(.*)`.
  - Redirects to `https://<new-host>.adobeaemcloud.com$1` (full path, query, and hash are preserved).
  - Only applies to top-level navigation (`main_frame` + `sub_frame`). Sub-resources (XHR, images, CSS) are left alone so half-migrated apps don't break in unexpected ways.

## UI

- **Popup** (extension icon): master on/off toggle, count of active mappings, quick view of the live mapping list, link to options.
- **Options page** (right-click icon → Options, or the popup's "Edit mappings" button): editable table of mappings. Add, remove, or edit rows; changes apply immediately. "Reset to defaults" restores the built-in mapping seeded on first install.
- **Badge** on the toolbar icon shows the live rule count when enabled, or `OFF` when disabled.

## Built-in mappings

| Env   | Surface  | Old                              | New                               |
| ----- | -------- | -------------------------------- | --------------------------------- |
| dev   | author   | `author-p76052-e658870`          | `author-p190212-e2010198`         |
| dev   | publish  | `publish-p76052-e658870`         | `publish-p190212-e2010198`        |
| dev   | preview  | `preview-p76052-e658870`         | `preview-p190212-e2010198`        |
| stage | author   | `author-p76052-e741973`          | `author-p190212-e2010409`         |
| stage | publish  | `publish-p76052-e741973`         | `publish-p190212-e2010409`        |
| stage | preview  | `preview-p76052-e741973`         | `preview-p190212-e2010409`        |
| prod  | author   | `author-p76052-e741972`          | `author-p190212-e2010199`         |
| prod  | publish  | `publish-p76052-e741972`         | `publish-p190212-e2010199`        |
| prod  | preview  | `preview-p76052-e741972`         | `preview-p190212-e2010199`        |

(The `.adobeaemcloud.com` suffix is added automatically — the options table accepts the host prefix only.)

## Files

```
mw-aem-redirector/
├── manifest.json     # MV3 manifest
├── background.js     # service worker — DNR rules + DEFAULT_STATE seed
├── popup.html / .css / .js   # toolbar popup
├── options.html / .css / .js # mapping editor
└── README.md
```

## Troubleshooting

- **Redirect not firing?** Open `chrome://extensions`, click the extension's **service worker** link to view its console. Confirm `chrome.declarativeNetRequest.getDynamicRules()` returns your mappings.
- **Need to visit the old instance temporarily?** Click the popup and toggle **Disabled**. The redirect pauses until re-enabled — no uninstall needed.
- **A redirect is wrong / missing?** Open the Options page and edit the row. Changes apply immediately; no reload required.
- **Reset everything:** Options page → **Reset to defaults**.

## When to remove

After the cloud migration is complete and DNS / bookmarks are pointing at the new program by default, uninstall the extension or simply disable it permanently. The rules carry zero overhead when the toggle is off.
