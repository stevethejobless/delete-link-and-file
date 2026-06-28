import { App, Editor, MarkdownFileInfo, MarkdownView, Menu, MenuItem, Modal, Notice, Plugin, PluginSettingTab, Setting, TFile } from 'obsidian';

// Settings structure
interface DeleteLinkSettings {
    confirmDeleteFile: boolean;
}

const DEFAULT_SETTINGS: DeleteLinkSettings = {
    confirmDeleteFile: true
}

interface LinkInfo {
    text: string;        // Full raw text of the link (e.g., "[[Target|Display]]")
    linkTarget: string;   // Clean target path/filename to resolve the link
    startIndex: number;   // Character start offset on the line
    endIndex: number;     // Character end offset on the line
    line: number;         // Storing the line number
    type: 'wiki' | 'markdown';
}

export default class DeleteLinkAndFilePlugin extends Plugin {
    declare settings: DeleteLinkSettings;

    async onload() {
        await this.loadSettings();

        // 1. Context Menu Integration
        this.registerEvent(
            this.app.workspace.on('editor-menu', (menu: Menu, editor: Editor, info: MarkdownView | MarkdownFileInfo) => {
                const linkInfo = this.getLinkUnderCursor(editor);
                if (!linkInfo) return;

                const sourcePath = info.file ? info.file.path : '';

                menu.addItem((item: MenuItem) => {
                    item.setTitle("Delete Link")
                        .setIcon("link-2-off")
                        .onClick(() => {
                            this.deleteLink(editor, linkInfo);
                        });
                });

                menu.addItem((item: MenuItem) => {
                    item.setTitle("Delete Link & File")
                        .setIcon("trash")
                        .onClick(() => {
                            this.deleteLinkAndFile(editor, linkInfo, sourcePath);
                        });
                    // Apply red coloring using the CSS class
                    (item as any).dom.addClass('delete-link-and-file-danger');
                });
            })
        );

        // 2. Register Commands with Conditionally Enabled Hotkeys
        this.addCommand({
            id: 'delete-link-at-cursor',
            name: 'Delete Link',
            editorCheckCallback: (checking: boolean, editor: Editor, ctx: MarkdownView | MarkdownFileInfo) => {
                const linkInfo = this.getLinkUnderCursor(editor);
                if (linkInfo) {
                    if (!checking) {
                        this.deleteLink(editor, linkInfo);
                    }
                    return true;
                }
                return false;
            }
        });

        this.addCommand({
            id: 'delete-link-and-file-at-cursor',
            name: 'Delete Link & File',
            editorCheckCallback: (checking: boolean, editor: Editor, ctx: MarkdownView | MarkdownFileInfo) => {
                const linkInfo = this.getLinkUnderCursor(editor);
                if (linkInfo) {
                    if (!checking) {
                        const sourcePath = ctx.file ? ctx.file.path : '';
                        this.deleteLinkAndFile(editor, linkInfo, sourcePath);
                    }
                    return true;
                }
                return false;
            }
        });

        // 3. Add Settings Tab
        this.addSettingTab(new DeleteLinkSettingTab(this.app, this));
    }

    async loadSettings() {
        this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
    }

    async saveSettings() {
        await this.saveData(this.settings);
    }

    /**
     * Parses the current line under the cursor to detect if the cursor falls within an internal link.
     */
    getLinkUnderCursor(editor: Editor): LinkInfo | null {
        const cursor = editor.getCursor();
        const lineText = editor.getLine(cursor.line);
        const ch = cursor.ch;

        // Find all Wikilinks: [[Target]] or [[Target|Alias]] (optionally embedded: ![[Target]])
        const wikiRegex = /!?\[\[([^\]]+)\]\]/g;
        let match;
        while ((match = wikiRegex.exec(lineText)) !== null) {
            const start = match.index;
            const end = wikiRegex.lastIndex;
            if (ch >= start && ch <= end) {
                const rawContent = match[1];
                let target = rawContent;
                const pipeIndex = rawContent.indexOf('|');
                if (pipeIndex !== -1) {
                    target = rawContent.substring(0, pipeIndex);
                }
                
                // Strip sub-note references (headers `#` or blocks `^`)
                const hashIndex = target.indexOf('#');
                if (hashIndex !== -1) {
                    target = target.substring(0, hashIndex);
                }
                const blockIndex = target.indexOf('^');
                if (blockIndex !== -1) {
                    target = target.substring(0, blockIndex);
                }

                return {
                    text: match[0],
                    linkTarget: target.trim(),
                    startIndex: start,
                    endIndex: end,
                    line: cursor.line,
                    type: 'wiki'
                };
            }
        }

        // Find all Markdown links: [Alias](Target) (optionally embedded: ![Alias](Target))
        const mdRegex = /!?\[([^\]]*)\]\(([^)]+)\)/g;
        while ((match = mdRegex.exec(lineText)) !== null) {
            const start = match.index;
            const end = mdRegex.lastIndex;
            if (ch >= start && ch <= end) {
                let target = match[2].trim();

                // Skip external links
                if (/^(https?|ftp|file|mailto|obsidian):/i.test(target)) {
                    continue;
                }

                // Strip leading / trailing angle brackets if formatted as [Alias](<Target File>)
                if (target.startsWith('<') && target.endsWith('>')) {
                    target = target.substring(1, target.length - 1).trim();
                }

                // Decode URL path encodings (e.g. %20 -> space)
                try {
                    target = decodeURIComponent(target);
                } catch (e) {
                    // Fail-safe if malformed URI components
                }

                // Strip sub-note references
                const hashIndex = target.indexOf('#');
                if (hashIndex !== -1) {
                    target = target.substring(0, hashIndex);
                }

                return {
                    text: match[0],
                    linkTarget: target,
                    startIndex: start,
                    endIndex: end,
                    line: cursor.line,
                    type: 'markdown'
                };
            }
        }

        return null;
    }

    /**
     * Delete the link from the document text
     */
    deleteLink(editor: Editor, linkInfo: LinkInfo) {
        editor.replaceRange(
            "",
            { line: linkInfo.line, ch: linkInfo.startIndex },
            { line: linkInfo.line, ch: linkInfo.endIndex }
        );
        // Position cursor where the link used to start
        editor.setCursor({ line: linkInfo.line, ch: linkInfo.startIndex });
    }

    /**
     * Resolves target file and handles the deletion check (confirmation dialog vs immediate deletion)
     */
    deleteLinkAndFile(editor: Editor, linkInfo: LinkInfo, sourcePath: string) {
        let file: TFile | null = null;

        // If target is empty, it refers to the file containing the link
        if (!linkInfo.linkTarget || linkInfo.linkTarget.trim() === '') {
            file = this.app.workspace.getActiveFile();
        } else {
            file = this.app.metadataCache.getFirstLinkpathDest(linkInfo.linkTarget, sourcePath);
        }

        if (!file) {
            // File not found (e.g. broken or red link): we delete the link and notify the user
            this.deleteLink(editor, linkInfo);
            new Notice("Removed broken link (target file not found in vault).");
            return;
        }

        if (this.settings.confirmDeleteFile) {
            new ConfirmationModal(this.app, () => {
                this.deleteFileAndLinkAction(editor, linkInfo, file!);
            }).open();
        } else {
            this.deleteFileAndLinkAction(editor, linkInfo, file);
        }
    }

    /**
     * Deletes the link text in the editor and trashes the target file.
     */
    async deleteFileAndLinkAction(editor: Editor, linkInfo: LinkInfo, file: TFile) {
        // Delete the link first
        this.deleteLink(editor, linkInfo);

        try {
            // Move file to system trash bin (safe deletion)
            await this.app.vault.trash(file, true);
            new Notice(`Deleted link and file: ${file.name}`);
        } catch (e) {
            console.error("Failed to delete file:", e);
            new Notice(`Failed to delete file: ${file.name}`);
        }
    }
}

// Confirmation Dialogue Modal
class ConfirmationModal extends Modal {
    onConfirm: () => void;

    constructor(app: App, onConfirm: () => void) {
        super(app);
        this.onConfirm = onConfirm;
    }

    onOpen() {
        const { contentEl } = this;
        
        // Modal styling
        contentEl.createEl('h3', { text: 'Delete link and file' });
        contentEl.createEl('p', { text: 'This will delete the linked file' });

        const buttonContainer = contentEl.createDiv({ cls: 'modal-button-container' });

        new Setting(buttonContainer)
            .addButton(btn => btn
                .setButtonText('Cancel')
                .onClick(() => {
                    this.close();
                }))
            .addButton(btn => btn
                .setButtonText('Ok')
                .setCta()
                .onClick(() => {
                    this.close();
                    this.onConfirm();
                }));
    }

    onClose() {
        const { contentEl } = this;
        contentEl.empty();
    }
}

// Plugin Settings Tab
class DeleteLinkSettingTab extends PluginSettingTab {
    plugin: DeleteLinkAndFilePlugin;

    constructor(app: App, plugin: DeleteLinkAndFilePlugin) {
        super(app, plugin);
        this.plugin = plugin;
    }

    display(): void {
        const { containerEl } = this;
        containerEl.empty();

        containerEl.createEl('h2', { text: 'Delete Link and File Settings' });

        new Setting(containerEl)
            .setName('Confirm file deletion')
            .setDesc('Enable/Disable Confirmation Dialogue when deleting the file along with the link.')
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.confirmDeleteFile)
                .onChange(async (value) => {
                    this.plugin.settings.confirmDeleteFile = value;
                    await this.plugin.saveSettings();
                }));
    }
}
