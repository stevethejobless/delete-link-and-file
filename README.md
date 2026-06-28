# Delete Link and File - Obsidian Plugin

An Obsidian plugin that adds context menu options and configurable hotkeys to delete internal links under the cursor from within the editor, with optional deletion of the corresponding file in your vault.

## Features

### 💻 Context Menu Integration
Right-click on any internal link (Wikilink or Markdown link) inside the editor to open the context menu. You will see two new options:
1. **Delete Link**: Replaces the link syntax and target completely, removing it from the active note (leaving the rest of your text intact).
2. **Delete Link & File**: Removes the link from the note and moves the referenced file to the system trash.
   * *Aesthetic design*: The "Delete Link & File" menu option is colored in red with a trash bin icon at the beginning to prevent accidental clicks.

### ⌨️ Configurable Hotkeys
Provides specific commands for both operations that can be mapped to any keyboard shortcuts:
- **Delete Link**
- **Delete Link & File**

> [!NOTE]
> For safety, the hotkeys/commands will **only** trigger when the editor cursor is positioned directly inside an internal link. Pressing the hotkeys elsewhere does nothing.

### 🔗 Wide Compatibility
Works across all modes of Obsidian's internal links:
- **Wikilinks**: e.g., `[[Note Title]]`, aliased `[[Note Title|Alias]]`, headers `[[Note Title#Header]]`, and block references `[[Note Title^block-id]]`.
- **Markdown Links**: e.g., `[Alias](Note%20Title)`, angle bracket links `[Alias](<Note Title>)`, relative path links, and URL encodings.
- Handles self-referenced header/block links cleanly.

### ⚙️ settings
- **Confirm file deletion**: Enable or disable a confirmation modal before deleting a file. If enabled, clicking "Delete Link & File" presents a dialog:
  > **Delete link and file**
  > This will delete the linked file
  > `Cancel` | `Ok`

---

## Installation

### Manual Installation
To install this plugin locally:
1. Download a release containing `manifest.json`, `main.js`, and `styles.css`.
2. Move the files to a new folder in your Obsidian vault at:
   ```bash
   <Your Vault>/.obsidian/plugins/delete-link-and-file/
   ```
3. Open Obsidian, go to **Settings** > **Community plugins**, click reload, and toggle **Delete Link and File** to **ON**.

---

## Development

If you want to build or modify this plugin:

1. Clone or copy this repository.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Build the plugin in production mode:
   ```bash
   npm run build
   ```
4. Build and track changes during development:
   ```bash
   npm run dev
   ```

---

## License

This project is licensed under the MIT License.
