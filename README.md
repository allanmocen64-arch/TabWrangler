<div align="center">

<img src="icons/icons8-t-60.png" alt="TabWrangler icon" width="60">

# TabWrangler

**A lightweight Chrome extension built to cure your tab hoarding.**

Find duplicates · Save sessions · Group tabs · Snooze for later

![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4?logo=googlechrome&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla-F7DF1E?logo=javascript&logoColor=black)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS](https://img.shields.io/badge/CSS-1572B6?logo=css&logoColor=white)

</div>

---

## Features

| | Feature | What it does |
|---|---|---|
|  | **Duplicate Killer** | Finds duplicate tabs across your windows and closes the extras in one click |
|  | **Workspace Sessions** | Saves all open tabs as a named session and restores them in a new window |
|  | **Auto-Grouping** | Groups tabs in the current window by domain using native Chrome tab groups |
|  | **Saved Tab Groups** | Keeps named collections of tabs you can reopen or close at any time |
|  | **Tab Snoozing** | Closes the current tab and reopens it after 1 min, 5 min, 30 min, 1 hour or 1 day |

## Installation

TabWrangler is currently loaded as an unpacked extension.
 
1.  Clone the repository:
 ```bash
   git clone https://github.com/boaz205-lab/tabwrangler.git
 ```
2.  Open `chrome://extensions/` in Chrome.
3.  Turn on **Developer mode** (top right).
4.  Click **Load unpacked** and select the `tabwrangler` folder (the one containing `manifest.json`).
5.  Open the extensions menu and pin **TabWrangler**.

## How to Use

Click the TabWrangler icon in your toolbar, then pick a tab:

- **Duplicates:** Click **Scan for duplicates**, review the list, then **Close them**.
- **Sessions:** Name your workspace and click the save icon. Restore or delete it from the list.
- **Groups:** Click **Group tabs by domain** (needs 2+ tabs from the same site). To keep tabs for later, create a saved group and click **Save current tab**. Use **Open**, **Open all**, **Close tabs** or **Delete** to manage it.
- **Snooze:** Choose a time and click **Snooze Tab**. Use **Wake** to bring it back early.

## Permissions

| Permission | Why it's needed |
|---|---|
| `tabs` | Read, open and close tabs |
| `tabGroups` | Name and colour tab groups |
| `storage` | Save sessions, groups and snoozed tabs locally |
| `alarms` | Wake snoozed tabs on time |

## Project Structure

```text
tabwrangler/
├── icons/                  # Extension icons
├── test/
│   └── background.test.cjs # Snooze alarm tests
├── background.js           # Service worker
├── manifest.json
├── popup.html
├── popup.css
└── popup.js
```

## Running Tests

With Node.js installed:

```bash
node --test test/background.test.cjs
```
