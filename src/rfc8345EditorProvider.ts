import * as vscode from 'vscode';
import { NODE_ICONS } from './nodeIcons';
import {
    appendNetwork,
    buildYamlFromGraph,
    findYamlObjectRange,
    parseYamlToGraph
} from './rfc8345Yaml';
import { getAnnotationUri, loadAnnotations, saveAnnotations } from './annotationStore';
import type {
    AnnotationFile,
    L2TopologyAttributesDto,
    L3TopologyAttributesDto,
    LinkDto,
    NetworkTypesDto,
    NodeDto
} from './rfc8345Types';

export class Rfc8345EditorProvider implements vscode.CustomTextEditorProvider {
    public static readonly viewType = 'rfc8345.yamlTopologyEditor';

    constructor(private readonly context: vscode.ExtensionContext) {}

    /** Registers this provider with VS Code, keeping webview DOM/graph state alive when hidden. */
    public static register(context: vscode.ExtensionContext): vscode.Disposable {
        const provider = new Rfc8345EditorProvider(context);
        return vscode.window.registerCustomEditorProvider(
            Rfc8345EditorProvider.viewType,
            provider,
            {
                webviewOptions: {
                    retainContextWhenHidden: true
                }
            }
        );
    }

    /**
     * Initializes a webview panel for the given YAML `TextDocument` and sets up
     * bidirectional synchronization for both the YAML text and the `.annote.json` file.
     */
    public async resolveCustomTextEditor(
        document: vscode.TextDocument,
        webviewPanel: vscode.WebviewPanel,
        _token: vscode.CancellationToken
    ): Promise<void> {
        webviewPanel.webview.options = {
            enableScripts: true,
            localResourceRoots: [
                vscode.Uri.joinPath(this.context.extensionUri, 'webview')
            ]
        };

        webviewPanel.webview.html = this.getHtmlForWebview(webviewPanel.webview);

        // Guards prevent echoing webview-originated writes back into the webview
        let isUpdatingFromWebview = false;
        let isUpdatingAnnotations = false;
        let activeNetworkIndex = 0;
        const annoteUri = getAnnotationUri(document.uri);

        /** Parses the current YAML + sidecar annotations and pushes the full state to the webview. */
        const postDocumentState = async () => {
            if (isUpdatingFromWebview) {
                return;
            }
            const annotations = await loadAnnotations(annoteUri);
            const parsed = parseYamlToGraph(document.getText(), activeNetworkIndex, annotations);
            activeNetworkIndex = parsed.networkIndex;
            webviewPanel.webview.postMessage({
                type: 'loadTopology',
                payload: parsed
            });
        };

        /** Pushes only visual annotations to the webview (preserves graph layout on sidecar edits). */
        const postAnnotationsOnly = async () => {
            if (isUpdatingAnnotations) {
                return;
            }
            const annotations = await loadAnnotations(annoteUri);
            webviewPanel.webview.postMessage({
                type: 'loadAnnotations',
                payload: annotations
            });
        };

        // Handle commands sent from the webview UI
        webviewPanel.webview.onDidReceiveMessage(async (message) => {
            switch (message.type) {
                case 'ready':
                    await postDocumentState();
                    break;

                case 'selectNetwork': {
                    const nextIdx = Number(message.networkIndex);
                    if (Number.isInteger(nextIdx) && nextIdx >= 0) {
                        activeNetworkIndex = nextIdx;
                        await postDocumentState();
                    }
                    break;
                }

                case 'addNetwork': {
                    const newNetworkId = String(message.networkId || '').trim();
                    if (!newNetworkId) {
                        return;
                    }
                    const result = appendNetwork(document.getText(), newNetworkId);
                    activeNetworkIndex = result.networkIndex;
                    isUpdatingFromWebview = true;
                    try {
                        await this.replaceDocumentText(document, result.yamlText);
                    } finally {
                        isUpdatingFromWebview = false;
                    }
                    await postDocumentState();
                    break;
                }

                case 'updateTopology': {
                    const payload = message.payload as {
                        networkIndex?: number;
                        networkId: string;
                        networkTypes?: NetworkTypesDto;
                        l3TopologyAttributes?: L3TopologyAttributesDto;
                        l2TopologyAttributes?: L2TopologyAttributesDto;
                        supportingNetworks?: string[];
                        nodes: NodeDto[];
                        links: LinkDto[];
                        annotations?: AnnotationFile;
                    };
                    if (typeof payload.networkIndex === 'number' && payload.networkIndex >= 0) {
                        activeNetworkIndex = payload.networkIndex;
                    }
                    const yamlText = buildYamlFromGraph(
                        { ...payload, networkIndex: activeNetworkIndex },
                        document.getText()
                    );
                    isUpdatingFromWebview = true;
                    try {
                        await this.replaceDocumentText(document, yamlText);
                    } finally {
                        isUpdatingFromWebview = false;
                    }
                    if (payload.annotations) {
                        isUpdatingAnnotations = true;
                        try {
                            await saveAnnotations(annoteUri, payload.annotations);
                        } finally {
                            isUpdatingAnnotations = false;
                        }
                    }
                    break;
                }

                case 'updateAnnotations': {
                    const annotations = message.payload as AnnotationFile;
                    isUpdatingAnnotations = true;
                    try {
                        await saveAnnotations(annoteUri, annotations);
                    } finally {
                        isUpdatingAnnotations = false;
                    }
                    break;
                }

                case 'highlightYamlObject': {
                    const objectType =
                        message.objectType === 'node' || message.objectType === 'link'
                            ? message.objectType
                            : undefined;
                    const objectId = typeof message.objectId === 'string' ? message.objectId : '';
                    const networkIndex = Number(message.networkIndex);
                    const networkId = typeof message.networkId === 'string' ? message.networkId : '';
                    if (
                        !objectType ||
                        !objectId ||
                        !networkId ||
                        !Number.isInteger(networkIndex) ||
                        networkIndex < 0
                    ) {
                        return;
                    }

                    const range = findYamlObjectRange(
                        document,
                        objectType,
                        objectId,
                        networkId,
                        networkIndex
                    );
                    if (!range) {
                        vscode.window.showWarningMessage(
                            `Impossible de trouver « ${objectId} » dans le fichier YAML.`
                        );
                        return;
                    }

                    const editor = await vscode.window.showTextDocument(document, {
                        preserveFocus: false,
                        preview: false
                    });
                    editor.selection = new vscode.Selection(range.start, range.end);
                    editor.revealRange(range, vscode.TextEditorRevealType.InCenterIfOutsideViewport);
                    break;
                }

                case 'notifyError':
                    vscode.window.showErrorMessage(message.message);
                    break;
            }
        });

        // Sync external edits made in VS Code text editors for either the YAML or .annote.json file
        const changeSub = vscode.workspace.onDidChangeTextDocument((e) => {
            const docUriStr = e.document.uri.toString();
            if (docUriStr === document.uri.toString() && !isUpdatingFromWebview) {
                void postDocumentState();
            } else if (docUriStr === annoteUri.toString() && !isUpdatingAnnotations) {
                void postAnnotationsOnly();
            }
        });

        // Also watch the .annote.json file on disk in case it is modified or created outside an open tab
        const annoteBaseName = annoteUri.path.split('/').pop() || '*.annote.json';
        const annoteWatcher = vscode.workspace.createFileSystemWatcher(
            new vscode.RelativePattern(vscode.Uri.joinPath(annoteUri, '..'), annoteBaseName)
        );
        const onAnnoteFsEvent = () => {
            if (!isUpdatingAnnotations) {
                void postAnnotationsOnly();
            }
        };
        const annoteChangeSub = annoteWatcher.onDidChange(onAnnoteFsEvent);
        const annoteCreateSub = annoteWatcher.onDidCreate(onAnnoteFsEvent);
        const annoteDeleteSub = annoteWatcher.onDidDelete(onAnnoteFsEvent);

        webviewPanel.onDidDispose(() => {
            changeSub.dispose();
            annoteChangeSub.dispose();
            annoteCreateSub.dispose();
            annoteDeleteSub.dispose();
            annoteWatcher.dispose();
        });
    }

    /** Replaces the entire contents of the backing VS Code `TextDocument` via a WorkspaceEdit. */
    private async replaceDocumentText(
        document: vscode.TextDocument,
        newText: string
    ): Promise<void> {
        const fullRange = new vscode.Range(
            document.positionAt(0),
            document.positionAt(document.getText().length)
        );
        const edit = new vscode.WorkspaceEdit();
        edit.replace(document.uri, fullRange, newText);
        await vscode.workspace.applyEdit(edit);
    }

    /** Loads the HTML template and resolves the local webview resources. */
    private getHtmlForWebview(webview: vscode.Webview): string {
        const webviewDir = vscode.Uri.joinPath(this.context.extensionUri, 'webview');
        const htmlUri = vscode.Uri.joinPath(webviewDir, 'index.html');
        const fs = require('fs') as typeof import('fs');
        const nodeIcons = Object.fromEntries(
            Object.entries(NODE_ICONS).map(([id, icon]) => {
                const iconUri = vscode.Uri.joinPath(this.context.extensionUri, 'icons', icon.file);
                const svg = fs.readFileSync(iconUri.fsPath, 'utf8');
                return [
                    id,
                    {
                        label: icon.label,
                        src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
                    }
                ];
            })
        );
        const scriptFiles = [
            'script.js',
            'annotations.js',
            'context-menu.js',
            'renaming.js',
            'appearance.js',
            'dependencies.js',
            'attributes.js',
            'properties.js',
            'controls.js'
        ];
        const scriptTags = scriptFiles
            .map((file) => {
                const uri = webview.asWebviewUri(vscode.Uri.joinPath(webviewDir, file));
                return `<script src="${uri.toString()}"></script>`;
            })
            .join('\n');

        return fs
            .readFileSync(htmlUri.fsPath, 'utf8')
            .replace('__NODE_ICONS__', JSON.stringify(nodeIcons))
            .replace(
                '__WEBVIEW_CSS__',
                webview.asWebviewUri(vscode.Uri.joinPath(webviewDir, 'styles.css')).toString()
            )
            .replace('__WEBVIEW_SCRIPTS__', scriptTags);
    }
}
