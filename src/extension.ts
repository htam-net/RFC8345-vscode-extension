import * as vscode from 'vscode';
import { Rfc8345EditorProvider } from './rfc8345EditorProvider';

/**
 * Extension entry point called by VS Code when the extension activates.
 * Registers the custom graphical YAML editor and the editor-title command
 * that opens any active YAML file inside the visual topology editor.
 */
export function activate(context: vscode.ExtensionContext) {
    // Register the CustomTextEditorProvider for *.yaml / *.yml files
    context.subscriptions.push(Rfc8345EditorProvider.register(context));

    // Register the "Open in Visual Editor" command (also exposed in editor/title menu)
    const openCmd = vscode.commands.registerCommand(
        'rfc8345.openInVisualEditor',
        async (uri?: vscode.Uri) => {
            const targetUri = uri ?? vscode.window.activeTextEditor?.document.uri;
            if (!targetUri) {
                vscode.window.showWarningMessage('Aucun fichier YAML actif sélectionné.');
                return;
            }
            // Delegate opening to VS Code's custom editor viewType
            await vscode.commands.executeCommand(
                'vscode.openWith',
                targetUri,
                Rfc8345EditorProvider.viewType
            );
        }
    );

    context.subscriptions.push(openCmd);
}

/** Cleanup hook called by VS Code when the extension is deactivated. */
export function deactivate() {}
