# BriefKey — Instant Text Expander & Variable Snippets

> Type short triggers like ;thanks or ;date anywhere on the web and watch them expand into full dynamic templates instantly.

**Manifest V3 (`v1.0.0`)** · Local-First · Zero Login · Zero Tracking

![BriefKey Preview](docs/preview.png)

## What It Can Do (Screenshots)

| 1. Snippet Builder | 2. Saved Templates & Stats |
| :---: | :---: |
| ![1. Snippet Builder](docs/01-overview.png)<br>_Create trigger shortcuts with date, time, URL, cursor, and fill-in tokens._ | ![2. Saved Templates & Stats](docs/02-action.png)<br>_Live saved-character counter and searchable snippet library._ |

| 3. Live Quick-Test Box | 4. Live Textarea Expansion |
| :---: | :---: |
| ![3. Live Quick-Test Box](docs/03-controls.png)<br>_Preview expansions immediately before typing on real websites._ | ![4. Live Textarea Expansion](docs/04-result.png)<br>_Triggers expand cleanly in standard forms and contenteditable boxes._ |

## Overview
Expand short triggers like ;sig or ;thanks into dynamic templates anywhere on the web. Built using `Toolbar Action Popup, Content Script Page Integration, Background Service Worker` with `chrome.storage.local` persistence and zero external dependencies.

## Features
- Universal expansion in inputs, textareas, and rich `contenteditable` editors across all frames (Gmail, Slack, Notion, X, Reddit)
- Built-in variables: `{{date}}`, `{{time}}`, `{{day}}`, `{{url}}`, `{{title}}`, `{{date+2bd}}` (business-day math!), `{{cursor}}`
- Interactive `{{fill:Label}}` mini prompt (restores editor focus cleanly) & longest-trigger-first matching
- Inline snippet editing, duplicate trigger prevention, cursor-position variable insertion, search, and Live Quick-Test box
- Keystrokes-saved counter, JSON export/import, and Reset Counter / Restore Starters / Clear All controls

## Reset & Data Controls
Dedicated recovery and reset actions are built into the UI so you can clear state cleanly at any point:

- `Clear`
- `Reset Counter`
- `Restore Starters`
- `Clear All`

## Permissions & Privacy
**Permissions declared in `manifest.json`:** `storage, tabs, scripting`

- **`storage`**: Persists user preferences, rules, and local data inside `chrome.storage` without external servers.
- **`tabs`**: Reads/manages open browser tabs, URLs, or titles only when performing user-initiated tab actions.
- **`scripting`**: Injects local styles or reader/helper scripts into pages when requested.

- **Host access (`<all_urls>`)**: Used solely for local DOM integration without sending page data off-device.

All data stays inside your browser profile. See [PRIVACY.md](PRIVACY.md).

## Install Locally (Developer Mode)
1. Clone or download this repository:
   ```bash
   git clone https://github.com/parthwagh9999/briefkey.git
   ```
2. Open Chrome and go to `chrome://extensions`.
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the cloned `briefkey` folder.

## Project Structure
```text
briefkey/
.gitignore
LICENSE.md
PRIVACY.md
README.md
background.js
manifest.json
content/
  expander.js
docs/
  preview.png
  01-overview.png
  02-action.png
  03-controls.png
  04-result.png
icons/
  icon128.png
  icon16.png
  icon48.png
popup/
  popup.css
  popup.html
  popup.js
```

## License
Source-Available for **Personal, Non-Commercial Use Only**. See [LICENSE.md](LICENSE.md).
