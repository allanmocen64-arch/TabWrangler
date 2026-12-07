ABOUT

A sleek, lightweight Chrome extension built to cure your tab hoarding. TabWrangler helps you find duplicates, save workspaces, group tabs natively, and snooze tabs for later—all wrapped in a premium dark-mode UI.

FEATURES

· Duplicate Killer: Instantly scan your window for duplicate tabs and close them with one click.
· Workspace Sessions: Save all your currently open tabs as a named session (e.g., "Research," "Gaming," "Work") and restore them later in a new window.
· Auto-Grouping: Clean up your tab bar instantly by grouping tabs from the same domain into native Chrome tab groups.
· Saved Tab Groups: Create named collections of tabs, save the current tab into a group, and reopen tabs or the whole group later—even after closing them.
· Tab Snoozing: Close a tab but schedule it to automatically reopen later using Chrome's Alarms API.

INSTALLATION (Local Development)

Since this extension is currently distributed as an unpacked extension, follow these steps to install it:

1. Download or Clone this repository to your local machine.
2. Open Google Chrome and navigate to chrome://extensions/.
3. Toggle Developer mode ON in the top-right corner.
4. Click the Load unpacked button in the top-left corner.
5. Select the tab-manager folder (the folder containing manifest.json).
6. Pin the extension to your toolbar by clicking the puzzle piece icon 🧩 and selecting the pin next to TabWrangler.

HOW TO USE

Click the TabWrangler icon in your Chrome toolbar to open the popup.

· Duplicates Tab: Click "Scan for duplicates". Review the list of redundant tabs, then click "Close them" to clean up.
· Sessions Tab: Type a name into the input (e.g., "Weekend Reading") and hit the save icon. You can restore or delete saved sessions from the list below.
· Groups Tab: Click "Group tabs by domain" to instantly tidy up a messy window. (Requires 2+ tabs from the same website).
  To keep tabs for later, create a saved group, choose it, and click "Save current tab". Use "Open" on a saved tab or "Open all" on a group to restore them.
· Snooze Tab: Put your current active tab to sleep. Choose a timeframe from the dropdown and click "Snooze Tab". It will reappear automatically.

TECH STACK

· Manifest V3 (Chrome Extension architecture)
· Vanilla HTML/CSS/JS (No heavy frameworks, fast loading)
· Chrome APIs used:
· chrome.tabs (reading, creating, removing, and updating tabs)
· chrome.tabGroups (native tab grouping)
· chrome.storage.local (saving sessions and snoozed tabs)
· chrome.alarms (waking up snoozed tabs accurately)
