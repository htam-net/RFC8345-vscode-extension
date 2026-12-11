import * as vscode from 'vscode';
import * as yaml from 'js-yaml';
import {
    NODE_ICONS,
    NODE_LABEL_POSITIONS,
    type NodeIconId,
    type NodeLabelPosition
} from './nodeIcons';

// ============================================================================
// Raw YANG-to-YAML models (RFC 8345 base topology)
// ============================================================================

/** Underlay node reference in `supporting-node` (RFC 8345). */
interface SupportingNodeModel {
    'network-ref': string;
    'node-ref': string;
}

/** Underlay termination point reference in `supporting-termination-point` (RFC 8345). */
interface SupportingTpModel {
    'network-ref': string;
    'node-ref': string;
    'tp-ref': string;
}

/** Underlay link reference in `supporting-link` (RFC 8345). */
interface SupportingLinkModel {
    'network-ref': string;
    'link-ref': string;
}

/** Termination point (port/interface) belonging to a node in RFC 8345. */
interface TerminationPointModel {
    'tp-id': string;
    'supporting-termination-point'?: SupportingTpModel[];
    [key: string]: unknown;
}

/** Network node in RFC 8345 (`ietf-network:networks/network/node`). */
interface NodeModel {
    'node-id': string;
    'supporting-node'?: SupportingNodeModel[];
    'ietf-network-topology:termination-point'?: TerminationPointModel[];
    [key: string]: unknown;
}

/** Source or destination endpoint of a link in RFC 8345. */
interface LinkEndpoint {
    'source-node'?: string;
    'source-tp'?: string;
    'dest-node'?: string;
    'dest-tp'?: string;
    [key: string]: unknown;
}

/** Unidirectional/logical link in RFC 8345 (`ietf-network-topology:link`). */
interface LinkModel {
    'link-id': string;
    source?: LinkEndpoint;
    destination?: LinkEndpoint;
    'supporting-link'?: SupportingLinkModel[];
    [key: string]: unknown;
}

/** Single network layer entry inside `ietf-network:networks.network[]`. */
interface NetworkModel {
    'network-id': string;
    node?: NodeModel[];
    'ietf-network-topology:link'?: LinkModel[];
    [key: string]: unknown;
}

/** Root YAML document structure defined by RFC 8345. */
interface Rfc8345Root {
    'ietf-network:networks'?: {
        network?: NetworkModel[];
        [key: string]: unknown;
    };
    [key: string]: unknown;
}

// ============================================================================
// Webview Data Transfer Objects (DTOs) for RFC 8345, RFC 8346 (L3), RFC 8944 (L2)
// ============================================================================

export interface SupportingNodeDto {
    networkRef: string;
    nodeRef: string;
}

export interface SupportingTpDto {
    networkRef: string;
    nodeRef: string;
    tpRef: string;
}

export interface SupportingLinkDto {
    networkRef: string;
    linkRef: string;
}

export interface L3PrefixDto {
    prefix: string;
    metric?: number;
    flag?: string[];
    extra?: Record<string, unknown>;
}

export interface L3TopologyAttributesDto {
    name?: string;
    flag?: string[];
    extra?: Record<string, unknown>;
}

export interface L2TopologyAttributesDto {
    name?: string;
    flags?: string[];
    extra?: Record<string, unknown>;
}

export interface NetworkTypesDto {
    l3UnicastTopology?: boolean;
    l2Topology?: boolean;
    extra?: Record<string, unknown>;
}

export interface L3NodeAttributesDto {
    name?: string;
    flag?: string[];
    routerId?: string[];
    prefix?: L3PrefixDto[];
    extra?: Record<string, unknown>;
}

export interface L2NodeAttributesDto {
    name?: string;
    flags?: string[];
    bridgeId?: string[];
    managementAddress?: string[];
    managementMac?: string;
    managementVlan?: string;
    extra?: Record<string, unknown>;
}

export interface L3TpAttributesDto {
    ipAddress?: string[];
    unnumberedId?: number;
    interfaceName?: string;
    extra?: Record<string, unknown>;
}

export interface L2TpAttributesDto {
    interfaceName?: string;
    macAddress?: string;
    portNumber?: number[];
    unnumberedId?: number[];
    encapsulationType?: string;
    extra?: Record<string, unknown>;
}

export interface L3LinkAttributesDto {
    name?: string;
    flag?: string[];
    metric1?: number;
    metric2?: number;
    extra?: Record<string, unknown>;
}

export interface L2LinkAttributesDto {
    name?: string;
    flags?: string[];
    rate?: number;
    delay?: number;
    autoNego?: boolean;
    duplex?: string;
    extra?: Record<string, unknown>;
}

export interface TerminationPointDto {
    id: string;
    supportingTps: SupportingTpDto[];
    l3Attributes?: L3TpAttributesDto;
    l2Attributes?: L2TpAttributesDto;
    extra?: Record<string, unknown>;
}

export interface NodeDto {
    id: string;
    tps: TerminationPointDto[];
    supportingNodes: SupportingNodeDto[];
    l3Attributes?: L3NodeAttributesDto;
    l2Attributes?: L2NodeAttributesDto;
    extra?: Record<string, unknown>;
}

export interface LinkDto {
    id: string;
    source: string;
    target: string;
    sourceTp: string;
    targetTp: string;
    supportingLinks: SupportingLinkDto[];
    l3Attributes?: L3LinkAttributesDto;
    l2Attributes?: L2LinkAttributesDto;
    extra?: Record<string, unknown>;
}

/** Lightweight summary of a network layer used to populate dependency autocomplete lists. */
export interface NetworkSummaryDto {
    networkId: string;
    nodes: Array<{ id: string; tps: string[] }>;
    links: Array<{ id: string }>;
}

// ============================================================================
// Sidecar visual annotation schema (<filename>.annote.json)
// ============================================================================

/** Visual overrides for a single node stored outside the RFC YAML file. */
export interface NodeAnnotation {
    color?: string;
    shape?: string;
    icon?: NodeIconId;
    labelPosition?: NodeLabelPosition;
    position?: { x: number; y: number };
}

/** Visual overrides for a single link stored outside the RFC YAML file. */
export interface LinkAnnotation {
    color?: string;
    lineStyle?: 'solid' | 'dashed' | 'dotted';
    curveStyle?: 'bezier' | 'straight' | 'taxi';
    width?: number;
}

export interface NetworkAnnotations {
    nodes?: Record<string, NodeAnnotation>;
    links?: Record<string, LinkAnnotation>;
}

/** Root structure of the `.annote.json` sidecar file. */
export interface AnnotationFile {
    version: number;
    networks: Record<string, NetworkAnnotations>;
}

/** Full state payload sent from the extension host to the webview on load/update. */
export interface TopologyPayload {
    networkIndex: number;
    networkId: string;
    networkTypes: NetworkTypesDto;
    l3TopologyAttributes?: L3TopologyAttributesDto;
    l2TopologyAttributes?: L2TopologyAttributesDto;
    nodes: NodeDto[];
    links: LinkDto[];
    allNetworks: NetworkSummaryDto[];
    annotations: AnnotationFile;
    parseError?: string;
}

// YANG module prefixes used for RFC 8346 (L3) and RFC 8944 (L2) augmentations
const L3_PREFIX = 'ietf-l3-unicast-topology';
const L2_PREFIX = 'ietf-l2-topology';

function isNodeIconId(value: string): value is NodeIconId {
    return Object.prototype.hasOwnProperty.call(NODE_ICONS, value);
}

function isNodeLabelPosition(value: string): value is NodeLabelPosition {
    return NODE_LABEL_POSITIONS.some((position) => position === value);
}

/** Safely narrows an unknown value to a plain key-value object (excluding arrays). */
function asRecord(val: unknown): Record<string, unknown> | undefined {
    return val && typeof val === 'object' && !Array.isArray(val)
        ? (val as Record<string, unknown>)
        : undefined;
}

/**
 * Looks up a YANG augmentation container using its canonical module-prefixed key first,
 * falling back to the unprefixed key so manually written YAML files are also accepted.
 */
function pickContainer(
    obj: Record<string, unknown> | undefined,
    prefixedKey: string,
    shortKey: string
): Record<string, unknown> | undefined {
    if (!obj) {
        return undefined;
    }
    return asRecord(obj[prefixedKey]) ?? asRecord(obj[shortKey]);
}

/** Converts an unknown YAML array into a non-empty trimmed string array. */
function toStringArray(val: unknown): string[] | undefined {
    if (!Array.isArray(val)) {
        return undefined;
    }
    const items = val.map((v) => String(v).trim()).filter(Boolean);
    return items.length > 0 ? items : undefined;
}

/** Converts an unknown YAML array into a non-empty array of finite numbers. */
function toNumberArray(val: unknown): number[] | undefined {
    if (!Array.isArray(val)) {
        return undefined;
    }
    const items = val.map((v) => Number(v)).filter((n) => Number.isFinite(n));
    return items.length > 0 ? items : undefined;
}

/** Parses an optional numeric field, returning `undefined` for empty or invalid values. */
function toOptNumber(val: unknown): number | undefined {
    if (val === undefined || val === null || val === '') {
        return undefined;
    }
    const n = Number(val);
    return Number.isFinite(n) ? n : undefined;
}

/** Parses an optional trimmed string, returning `undefined` when blank. */
function toOptString(val: unknown): string | undefined {
    if (typeof val !== 'string') {
        return val !== undefined && val !== null ? String(val).trim() || undefined : undefined;
    }
    const s = val.trim();
    return s || undefined;
}

/**
 * Strips undefined, null, empty string, and empty array properties from an object.
 * Returns `undefined` if no properties remain so empty YAML blocks are omitted.
 */
function cleanRecord(obj: Record<string, unknown>): Record<string, unknown> | undefined {
    const out: Record<string, unknown> = {};
    let hasKeys = false;
    for (const [k, v] of Object.entries(obj)) {
        if (v === undefined || v === null || v === '') {
            continue;
        }
        if (Array.isArray(v) && v.length === 0) {
            continue;
        }
        out[k] = v;
        hasKeys = true;
    }
    return hasKeys ? out : undefined;
}

/**
 * Extracts unrecognized/custom YAML keys (e.g., vendor or higher-layer augmentations)
 * so they survive round-trip editing in the visual editor without data loss.
 */
function pickExtra(
    obj: Record<string, unknown> | undefined,
    excludedKeys: Set<string>
): Record<string, unknown> | undefined {
    if (!obj || typeof obj !== 'object') {
        return undefined;
    }
    const extra: Record<string, unknown> = {};
    let hasKeys = false;
    for (const [key, value] of Object.entries(obj)) {
        if (!excludedKeys.has(key)) {
            extra[key] = value;
            hasKeys = true;
        }
    }
    return hasKeys ? extra : undefined;
}

// Managed key sets excluded from `extra` so they are never serialized twice
const NETWORK_TYPE_MANAGED_KEYS = new Set([
    `${L3_PREFIX}:l3-unicast-topology`,
    'l3-unicast-topology',
    `${L2_PREFIX}:l2-topology`,
    'l2-topology'
]);

const NODE_MANAGED_KEYS = new Set([
    'node-id',
    'supporting-node',
    'ietf-network-topology:termination-point',
    `${L3_PREFIX}:l3-node-attributes`,
    'l3-node-attributes',
    `${L2_PREFIX}:l2-node-attributes`,
    'l2-node-attributes'
]);
const TP_MANAGED_KEYS = new Set([
    'tp-id',
    'supporting-termination-point',
    `${L3_PREFIX}:l3-termination-point-attributes`,
    'l3-termination-point-attributes',
    `${L2_PREFIX}:l2-termination-point-attributes`,
    'l2-termination-point-attributes'
]);
const LINK_MANAGED_KEYS = new Set([
    'link-id',
    'source',
    'destination',
    'supporting-link',
    `${L3_PREFIX}:l3-link-attributes`,
    'l3-link-attributes',
    `${L2_PREFIX}:l2-link-attributes`,
    'l2-link-attributes'
]);

const L3_TOPO_ATTR_KEYS = new Set(['name', 'flag']);
const L2_TOPO_ATTR_KEYS = new Set(['name', 'flags']);
const L3_NODE_ATTR_KEYS = new Set(['name', 'flag', 'router-id', 'prefix']);
const L3_PREFIX_KEYS = new Set(['prefix', 'metric', 'flag']);
const L2_NODE_ATTR_KEYS = new Set([
    'name',
    'flags',
    'bridge-id',
    'management-address',
    'management-mac',
    'management-vlan'
]);
const L3_TP_ATTR_KEYS = new Set(['ip-address', 'unnumbered-id', 'interface-name']);
const L2_TP_ATTR_KEYS = new Set([
    'interface-name',
    'mac-address',
    'port-number',
    'unnumbered-id',
    'encapsulation-type'
]);
const L3_LINK_ATTR_KEYS = new Set(['name', 'flag', 'metric1', 'metric2']);
const L2_LINK_ATTR_KEYS = new Set(['name', 'flags', 'rate', 'delay', 'auto-nego', 'duplex']);

/**
 * VS Code CustomTextEditorProvider that synchronizes a YAML network topology document
 * (RFC 8345, RFC 8346, RFC 8944) and its `.annote.json` visual sidecar with the Cytoscape webview.
 */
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
        const annoteUri = this.getAnnotationUri(document.uri);

        /** Parses the current YAML + sidecar annotations and pushes the full state to the webview. */
        const postDocumentState = async () => {
            if (isUpdatingFromWebview) {
                return;
            }
            const annotations = await this.loadAnnotations(annoteUri);
            const parsed = this.parseYamlToGraph(document.getText(), activeNetworkIndex, annotations);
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
            const annotations = await this.loadAnnotations(annoteUri);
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
                    const result = this.appendNetwork(document.getText(), newNetworkId);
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
                        nodes: NodeDto[];
                        links: LinkDto[];
                        annotations?: AnnotationFile;
                    };
                    if (typeof payload.networkIndex === 'number' && payload.networkIndex >= 0) {
                        activeNetworkIndex = payload.networkIndex;
                    }
                    const yamlText = this.buildYamlFromGraph(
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
                            await this.saveAnnotations(annoteUri, payload.annotations);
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
                        await this.saveAnnotations(annoteUri, annotations);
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

                    const range = this.findYamlObjectRange(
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

    private findYamlObjectRange(
        document: vscode.TextDocument,
        objectType: 'node' | 'link',
        objectId: string,
        networkId: string,
        networkIndex: number
    ): vscode.Range | undefined {
        const lines = Array.from({ length: document.lineCount }, (_, index) =>
            document.lineAt(index).text
        );
        const sequenceIndent = (line: string): number | undefined =>
            /^\s*-(?:\s+|$)/.test(line) ? line.length - line.trimStart().length : undefined;
        const itemStart = (lineIndex: number): number => {
            if (sequenceIndent(lines[lineIndex]) !== undefined) {
                return lineIndex;
            }
            const propertyIndent = lines[lineIndex].length - lines[lineIndex].trimStart().length;
            for (let index = lineIndex - 1; index >= 0; index--) {
                const indent = sequenceIndent(lines[index]);
                if (indent !== undefined && indent < propertyIndent) {
                    return index;
                }
            }
            return lineIndex;
        };
        const itemEnd = (start: number): number => {
            const startIndent = sequenceIndent(lines[start]) ?? 0;
            for (let index = start + 1; index < lines.length; index++) {
                const indent = sequenceIndent(lines[index]);
                if (indent !== undefined && indent <= startIndent) {
                    return index;
                }
            }
            return lines.length;
        };
        const keyValue = (line: string, key: string): unknown => {
            const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const match = line.match(
                new RegExp(`^\\s*(?:-\\s*)?["']?${escapedKey}["']?\\s*:\\s*(.*)$`)
            );
            if (!match) {
                return undefined;
            }
            try {
                return yaml.load(match[1]);
            } catch {
                return undefined;
            }
        };

        const networkIdLines = lines
            .map((line, index) => ({ index, value: keyValue(line, 'network-id') }))
            .filter(({ value }) => value !== undefined);
        const network = networkIdLines[networkIndex];
        if (!network || String(network.value) !== networkId) {
            return undefined;
        }
        const networkLine = network.index;
        const networkStart = itemStart(networkLine);
        const networkEnd = itemEnd(networkStart);
        const idKey = objectType === 'node' ? 'node-id' : 'link-id';
        let objectLine: number | undefined;

        for (let index = networkStart; index < networkEnd; index++) {
            if (String(keyValue(lines[index], idKey) ?? '') === objectId) {
                objectLine = index;
                break;
            }
        }
        if (objectLine === undefined) {
            return undefined;
        }

        const objectStart = itemStart(objectLine);
        const objectEnd = itemEnd(objectStart);
        const start = new vscode.Position(objectStart, 0);
        const endLine = Math.min(objectEnd, document.lineCount - 1);
        const end = new vscode.Position(
            endLine,
            endLine === objectEnd ? 0 : document.lineAt(endLine).text.length
        );
        return new vscode.Range(start, end);
    }

    /**
     * Parses RFC 8345 YAML text into a graph payload for the selected `requestedIndex` network,
     * extracting RFC 8346 (L3) and RFC 8944 (L2) attributes plus a summary of all networks
     * for cross-layer dependency selection.
     */
    private parseYamlToGraph(
        text: string,
        requestedIndex = 0,
        annotations: AnnotationFile = { version: 1, networks: {} }
    ): TopologyPayload {
        const defaultResult: TopologyPayload = {
            networkIndex: 0,
            networkId: 'network-1',
            networkTypes: {},
            nodes: [],
            links: [],
            allNetworks: [{ networkId: 'network-1', nodes: [], links: [] }],
            annotations
        };

        if (!text.trim()) {
            return defaultResult;
        }

        try {
            const doc = yaml.load(text) as Rfc8345Root;
            const networks = doc?.['ietf-network:networks']?.network;
            if (!Array.isArray(networks) || networks.length === 0) {
                return defaultResult;
            }

            const safeIndex = Math.min(Math.max(0, requestedIndex), networks.length - 1);
            const net = networks[safeIndex];

            const allNetworks: NetworkSummaryDto[] = networks.map((n, idx) => ({
                networkId: String(n?.['network-id'] ?? `network-${idx + 1}`),
                nodes: (n?.node ?? []).map((node) => ({
                    id: String(node['node-id']),
                    tps: (node['ietf-network-topology:termination-point'] ?? []).map((tp) =>
                        String(tp['tp-id'])
                    )
                })),
                links: (n?.['ietf-network-topology:link'] ?? [])
                    .filter((l) => l && l['link-id'] !== undefined)
                    .map((l) => ({ id: String(l['link-id']) }))
            }));

            const netTypesRaw = asRecord(net['network-types']);
            const networkTypes: NetworkTypesDto = {
                l3UnicastTopology: Boolean(
                    netTypesRaw &&
                        (`${L3_PREFIX}:l3-unicast-topology` in netTypesRaw ||
                            'l3-unicast-topology' in netTypesRaw)
                ),
                l2Topology: Boolean(
                    netTypesRaw &&
                        (`${L2_PREFIX}:l2-topology` in netTypesRaw || 'l2-topology' in netTypesRaw)
                ),
                extra: pickExtra(netTypesRaw, NETWORK_TYPE_MANAGED_KEYS)
            };

            const l3TopoRaw = pickContainer(
                net,
                `${L3_PREFIX}:l3-topology-attributes`,
                'l3-topology-attributes'
            );
            const l3TopologyAttributes = l3TopoRaw
                ? {
                      name: toOptString(l3TopoRaw.name),
                      flag: toStringArray(l3TopoRaw.flag),
                      extra: pickExtra(l3TopoRaw, L3_TOPO_ATTR_KEYS)
                  }
                : undefined;

            const l2TopoRaw = pickContainer(
                net,
                `${L2_PREFIX}:l2-topology-attributes`,
                'l2-topology-attributes'
            );
            const l2TopologyAttributes = l2TopoRaw
                ? {
                      name: toOptString(l2TopoRaw.name),
                      flags: toStringArray(l2TopoRaw.flags),
                      extra: pickExtra(l2TopoRaw, L2_TOPO_ATTR_KEYS)
                  }
                : undefined;

            const nodes: NodeDto[] = (net.node ?? []).map((n) => {
                const l3NodeRaw = pickContainer(
                    n,
                    `${L3_PREFIX}:l3-node-attributes`,
                    'l3-node-attributes'
                );
                const l2NodeRaw = pickContainer(
                    n,
                    `${L2_PREFIX}:l2-node-attributes`,
                    'l2-node-attributes'
                );

                return {
                    id: String(n['node-id']),
                    tps: (n['ietf-network-topology:termination-point'] ?? []).map((tp) => {
                        const l3TpRaw = pickContainer(
                            tp,
                            `${L3_PREFIX}:l3-termination-point-attributes`,
                            'l3-termination-point-attributes'
                        );
                        const l2TpRaw = pickContainer(
                            tp,
                            `${L2_PREFIX}:l2-termination-point-attributes`,
                            'l2-termination-point-attributes'
                        );

                        return {
                            id: String(tp['tp-id']),
                            supportingTps: Array.isArray(tp['supporting-termination-point'])
                                ? tp['supporting-termination-point'].map((stp) => ({
                                      networkRef: String(stp['network-ref'] ?? ''),
                                      nodeRef: String(stp['node-ref'] ?? ''),
                                      tpRef: String(stp['tp-ref'] ?? '')
                                  }))
                                : [],
                            l3Attributes: l3TpRaw
                                ? {
                                      ipAddress: toStringArray(l3TpRaw['ip-address']),
                                      unnumberedId: toOptNumber(l3TpRaw['unnumbered-id']),
                                      interfaceName: toOptString(l3TpRaw['interface-name']),
                                      extra: pickExtra(l3TpRaw, L3_TP_ATTR_KEYS)
                                  }
                                : undefined,
                            l2Attributes: l2TpRaw
                                ? {
                                      interfaceName: toOptString(l2TpRaw['interface-name']),
                                      macAddress: toOptString(l2TpRaw['mac-address']),
                                      portNumber: toNumberArray(l2TpRaw['port-number']),
                                      unnumberedId: toNumberArray(l2TpRaw['unnumbered-id']),
                                      encapsulationType: toOptString(l2TpRaw['encapsulation-type']),
                                      extra: pickExtra(l2TpRaw, L2_TP_ATTR_KEYS)
                                  }
                                : undefined,
                            extra: pickExtra(tp, TP_MANAGED_KEYS)
                        };
                    }),
                    supportingNodes: Array.isArray(n['supporting-node'])
                        ? n['supporting-node'].map((sn) => ({
                              networkRef: String(sn['network-ref'] ?? ''),
                              nodeRef: String(sn['node-ref'] ?? '')
                          }))
                        : [],
                    l3Attributes: l3NodeRaw
                        ? {
                              name: toOptString(l3NodeRaw.name),
                              flag: toStringArray(l3NodeRaw.flag),
                              routerId: toStringArray(l3NodeRaw['router-id']),
                              prefix: Array.isArray(l3NodeRaw.prefix)
                                  ? l3NodeRaw.prefix
                                        .map((p) => asRecord(p))
                                        .filter((p): p is Record<string, unknown> => Boolean(p && p.prefix))
                                        .map((p) => ({
                                            prefix: String(p.prefix),
                                            metric: toOptNumber(p.metric),
                                            flag: toStringArray(p.flag),
                                            extra: pickExtra(p, L3_PREFIX_KEYS)
                                        }))
                                  : undefined,
                              extra: pickExtra(l3NodeRaw, L3_NODE_ATTR_KEYS)
                          }
                        : undefined,
                    l2Attributes: l2NodeRaw
                        ? {
                              name: toOptString(l2NodeRaw.name),
                              flags: toStringArray(l2NodeRaw.flags),
                              bridgeId: toStringArray(l2NodeRaw['bridge-id']),
                              managementAddress: toStringArray(l2NodeRaw['management-address']),
                              managementMac: toOptString(l2NodeRaw['management-mac']),
                              managementVlan: toOptString(l2NodeRaw['management-vlan']),
                              extra: pickExtra(l2NodeRaw, L2_NODE_ATTR_KEYS)
                          }
                        : undefined,
                    extra: pickExtra(n, NODE_MANAGED_KEYS)
                };
            });

            const links: LinkDto[] = (net['ietf-network-topology:link'] ?? [])
                .filter((l) => l.source?.['source-node'] && l.destination?.['dest-node'])
                .map((l) => {
                    const l3LinkRaw = pickContainer(
                        l,
                        `${L3_PREFIX}:l3-link-attributes`,
                        'l3-link-attributes'
                    );
                    const l2LinkRaw = pickContainer(
                        l,
                        `${L2_PREFIX}:l2-link-attributes`,
                        'l2-link-attributes'
                    );

                    return {
                        id: String(l['link-id']),
                        source: String(l.source!['source-node']),
                        target: String(l.destination!['dest-node']),
                        sourceTp: String(l.source!['source-tp'] ?? ''),
                        targetTp: String(l.destination!['dest-tp'] ?? ''),
                        supportingLinks: Array.isArray(l['supporting-link'])
                            ? l['supporting-link'].map((sl) => ({
                                  networkRef: String(sl['network-ref'] ?? ''),
                                  linkRef: String(sl['link-ref'] ?? '')
                              }))
                            : [],
                        l3Attributes: l3LinkRaw
                            ? {
                                  name: toOptString(l3LinkRaw.name),
                                  flag: toStringArray(l3LinkRaw.flag),
                                  metric1: toOptNumber(l3LinkRaw.metric1),
                                  metric2: toOptNumber(l3LinkRaw.metric2),
                                  extra: pickExtra(l3LinkRaw, L3_LINK_ATTR_KEYS)
                              }
                            : undefined,
                        l2Attributes: l2LinkRaw
                            ? {
                                  name: toOptString(l2LinkRaw.name),
                                  flags: toStringArray(l2LinkRaw.flags),
                                  rate: toOptNumber(l2LinkRaw.rate),
                                  delay: toOptNumber(l2LinkRaw.delay),
                                  autoNego:
                                      typeof l2LinkRaw['auto-nego'] === 'boolean'
                                          ? l2LinkRaw['auto-nego']
                                          : undefined,
                                  duplex: toOptString(l2LinkRaw.duplex),
                                  extra: pickExtra(l2LinkRaw, L2_LINK_ATTR_KEYS)
                              }
                            : undefined,
                        extra: pickExtra(l, LINK_MANAGED_KEYS)
                    };
                });

            return {
                networkIndex: safeIndex,
                networkId: String(net['network-id'] ?? `network-${safeIndex + 1}`),
                networkTypes,
                l3TopologyAttributes,
                l2TopologyAttributes,
                nodes,
                links,
                allNetworks,
                annotations
            };
        } catch (err) {
            return {
                ...defaultResult,
                parseError: err instanceof Error ? err.message : String(err)
            };
        }
    }

    /** Appends a new empty network layer to `ietf-network:networks.network` and returns its index. */
    private appendNetwork(
        existingText: string,
        networkId: string
    ): { yamlText: string; networkIndex: number } {
        const existingObj = this.safeLoadRoot(existingText);
        const existingNetworks = [...(existingObj?.['ietf-network:networks']?.network ?? [])];
        existingNetworks.push({
            'network-id': networkId,
            node: [],
            'ietf-network-topology:link': []
        });

        const output: Rfc8345Root = {
            ...existingObj,
            'ietf-network:networks': {
                ...(existingObj?.['ietf-network:networks'] ?? {}),
                network: existingNetworks
            }
        };

        return {
            yamlText: this.dumpYaml(output),
            networkIndex: existingNetworks.length - 1
        };
    }

    /**
     * Rebuilds the YAML document from the webview graph state for the active network layer,
     * preserving other networks in the file as well as any unrecognized `extra` YANG properties.
     */
    private buildYamlFromGraph(
        graphData: {
            networkIndex: number;
            networkId: string;
            networkTypes?: NetworkTypesDto;
            l3TopologyAttributes?: L3TopologyAttributesDto;
            l2TopologyAttributes?: L2TopologyAttributesDto;
            nodes: NodeDto[];
            links: LinkDto[];
        },
        existingText: string
    ): string {
        const existingObj = this.safeLoadRoot(existingText);
        const existingNetworks = [...(existingObj?.['ietf-network:networks']?.network ?? [])];
        const targetIndex =
            graphData.networkIndex >= 0 && graphData.networkIndex < existingNetworks.length
                ? graphData.networkIndex
                : 0;
        const baseNetwork = { ...(existingNetworks[targetIndex] ?? {}) } as Record<string, unknown>;
        delete baseNetwork['network-types'];
        delete baseNetwork[`${L3_PREFIX}:l3-topology-attributes`];
        delete baseNetwork['l3-topology-attributes'];
        delete baseNetwork[`${L2_PREFIX}:l2-topology-attributes`];
        delete baseNetwork['l2-topology-attributes'];

        const builtNodes: NodeModel[] = graphData.nodes.map((node) => {
            const tpList: TerminationPointDto[] =
                node.tps && node.tps.length > 0
                    ? node.tps
                    : [{ id: `${node.id}-tp1`, supportingTps: [] }];

            const tps: TerminationPointModel[] = tpList.map((tp) => {
                const tpObj: TerminationPointModel = {
                    ...(tp.extra ?? {}),
                    'tp-id': tp.id
                };
                if (tp.supportingTps && tp.supportingTps.length > 0) {
                    tpObj['supporting-termination-point'] = tp.supportingTps.map((stp) => ({
                        'network-ref': stp.networkRef,
                        'node-ref': stp.nodeRef,
                        'tp-ref': stp.tpRef
                    }));
                }
                const l3Tp = tp.l3Attributes
                    ? cleanRecord({
                          ...(tp.l3Attributes.extra ?? {}),
                          'ip-address': tp.l3Attributes.ipAddress,
                          'unnumbered-id': tp.l3Attributes.unnumberedId,
                          'interface-name': tp.l3Attributes.interfaceName
                      })
                    : undefined;
                if (l3Tp) {
                    tpObj[`${L3_PREFIX}:l3-termination-point-attributes`] = l3Tp;
                }
                const l2Tp = tp.l2Attributes
                    ? cleanRecord({
                          ...(tp.l2Attributes.extra ?? {}),
                          'interface-name': tp.l2Attributes.interfaceName,
                          'mac-address': tp.l2Attributes.macAddress,
                          'port-number': tp.l2Attributes.portNumber,
                          'unnumbered-id': tp.l2Attributes.unnumberedId,
                          'encapsulation-type': tp.l2Attributes.encapsulationType
                      })
                    : undefined;
                if (l2Tp) {
                    tpObj[`${L2_PREFIX}:l2-termination-point-attributes`] = l2Tp;
                }
                return tpObj;
            });

            const nodeObj: NodeModel = {
                ...(node.extra ?? {}),
                'node-id': node.id,
                'ietf-network-topology:termination-point': tps
            };

            if (node.supportingNodes && node.supportingNodes.length > 0) {
                nodeObj['supporting-node'] = node.supportingNodes.map((sn) => ({
                    'network-ref': sn.networkRef,
                    'node-ref': sn.nodeRef
                }));
            }

            const l3Node = node.l3Attributes
                ? cleanRecord({
                      ...(node.l3Attributes.extra ?? {}),
                      name: node.l3Attributes.name,
                      flag: node.l3Attributes.flag,
                      'router-id': node.l3Attributes.routerId,
                      prefix: node.l3Attributes.prefix?.map((p) =>
                          cleanRecord({
                              ...(p.extra ?? {}),
                              prefix: p.prefix,
                              metric: p.metric,
                              flag: p.flag
                          })
                      ).filter(Boolean)
                  })
                : undefined;
            if (l3Node) {
                nodeObj[`${L3_PREFIX}:l3-node-attributes`] = l3Node;
            }

            const l2Node = node.l2Attributes
                ? cleanRecord({
                      ...(node.l2Attributes.extra ?? {}),
                      name: node.l2Attributes.name,
                      flags: node.l2Attributes.flags,
                      'bridge-id': node.l2Attributes.bridgeId,
                      'management-address': node.l2Attributes.managementAddress,
                      'management-mac': node.l2Attributes.managementMac,
                      'management-vlan': node.l2Attributes.managementVlan
                  })
                : undefined;
            if (l2Node) {
                nodeObj[`${L2_PREFIX}:l2-node-attributes`] = l2Node;
            }

            return nodeObj;
        });

        const builtLinks: LinkModel[] = graphData.links.map((link) => {
            const source: LinkEndpoint = {
                'source-node': link.source
            };
            if (link.sourceTp) {
                source['source-tp'] = link.sourceTp;
            }

            const destination: LinkEndpoint = {
                'dest-node': link.target
            };
            if (link.targetTp) {
                destination['dest-tp'] = link.targetTp;
            }

            const linkObj: LinkModel = {
                ...(link.extra ?? {}),
                'link-id': link.id,
                source,
                destination
            };

            if (link.supportingLinks && link.supportingLinks.length > 0) {
                linkObj['supporting-link'] = link.supportingLinks.map((sl) => ({
                    'network-ref': sl.networkRef,
                    'link-ref': sl.linkRef
                }));
            }

            const l3Link = link.l3Attributes
                ? cleanRecord({
                      ...(link.l3Attributes.extra ?? {}),
                      name: link.l3Attributes.name,
                      flag: link.l3Attributes.flag,
                      metric1: link.l3Attributes.metric1,
                      metric2: link.l3Attributes.metric2
                  })
                : undefined;
            if (l3Link) {
                linkObj[`${L3_PREFIX}:l3-link-attributes`] = l3Link;
            }

            const l2Link = link.l2Attributes
                ? cleanRecord({
                      ...(link.l2Attributes.extra ?? {}),
                      name: link.l2Attributes.name,
                      flags: link.l2Attributes.flags,
                      rate: link.l2Attributes.rate,
                      delay: link.l2Attributes.delay,
                      'auto-nego': link.l2Attributes.autoNego,
                      duplex: link.l2Attributes.duplex
                  })
                : undefined;
            if (l2Link) {
                linkObj[`${L2_PREFIX}:l2-link-attributes`] = l2Link;
            }

            return linkObj;
        });

        const builtNetworkTypes: Record<string, unknown> = {
            ...(graphData.networkTypes?.extra ?? {})
        };
        if (graphData.networkTypes?.l3UnicastTopology) {
            builtNetworkTypes[`${L3_PREFIX}:l3-unicast-topology`] = {};
        }
        if (graphData.networkTypes?.l2Topology) {
            builtNetworkTypes[`${L2_PREFIX}:l2-topology`] = {};
        }

        const updatedNetwork: NetworkModel = {
            ...baseNetwork,
            'network-id': graphData.networkId || 'network-1',
            ...(Object.keys(builtNetworkTypes).length > 0
                ? { 'network-types': builtNetworkTypes }
                : {}),
            node: builtNodes,
            'ietf-network-topology:link': builtLinks
        };

        const l3Topo = graphData.l3TopologyAttributes
            ? cleanRecord({
                  ...(graphData.l3TopologyAttributes.extra ?? {}),
                  name: graphData.l3TopologyAttributes.name,
                  flag: graphData.l3TopologyAttributes.flag
              })
            : undefined;
        if (l3Topo) {
            updatedNetwork[`${L3_PREFIX}:l3-topology-attributes`] = l3Topo;
        }

        const l2Topo = graphData.l2TopologyAttributes
            ? cleanRecord({
                  ...(graphData.l2TopologyAttributes.extra ?? {}),
                  name: graphData.l2TopologyAttributes.name,
                  flags: graphData.l2TopologyAttributes.flags
              })
            : undefined;
        if (l2Topo) {
            updatedNetwork[`${L2_PREFIX}:l2-topology-attributes`] = l2Topo;
        }

        if (existingNetworks.length === 0) {
            existingNetworks.push(updatedNetwork);
        } else {
            existingNetworks[targetIndex] = updatedNetwork;
        }

        const output: Rfc8345Root = {
            ...existingObj,
            'ietf-network:networks': {
                ...(existingObj?.['ietf-network:networks'] ?? {}),
                network: existingNetworks
            }
        };

        return this.dumpYaml(output);
    }

    /** Parses YAML defensively, returning an empty object if the text is blank or invalid. */
    private safeLoadRoot(text: string): Rfc8345Root {
        try {
            const loaded = yaml.load(text);
            if (loaded && typeof loaded === 'object') {
                return loaded as Rfc8345Root;
            }
        } catch {
            // fallback to empty object
        }
        return {};
    }

    /** Serializes the root RFC object to formatted YAML without anchor/alias references. */
    private dumpYaml(output: Rfc8345Root): string {
        return yaml.dump(output, {
            indent: 2,
            lineWidth: 120,
            noRefs: true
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

    /** Computes the sidecar `.annote.json` URI by replacing `.yaml`/`.yml` on the document path. */
    private getAnnotationUri(documentUri: vscode.Uri): vscode.Uri {
        const base = documentUri.path.replace(/\.(ya?ml)$/i, '');
        return documentUri.with({ path: `${base}.annote.json` });
    }

    /**
     * Validates and sanitizes parsed `.annote.json` data, pruning empty entries
     * and discarding unrecognized values.
     */
    private normalizeAnnotationFile(raw: unknown): AnnotationFile {
        const empty: AnnotationFile = { version: 1, networks: {} };
        if (!raw || typeof raw !== 'object') {
            return empty;
        }
        const obj = raw as Record<string, unknown>;
        const networksRaw =
            obj.networks && typeof obj.networks === 'object'
                ? (obj.networks as Record<string, unknown>)
                : {};
        const networks: Record<string, NetworkAnnotations> = {};

        for (const [netId, netVal] of Object.entries(networksRaw)) {
            if (!netVal || typeof netVal !== 'object') {
                continue;
            }
            const netObj = netVal as Record<string, unknown>;
            const nodesOut: Record<string, NodeAnnotation> = {};
            const linksOut: Record<string, LinkAnnotation> = {};

            if (netObj.nodes && typeof netObj.nodes === 'object') {
                for (const [nodeId, nVal] of Object.entries(
                    netObj.nodes as Record<string, unknown>
                )) {
                    if (!nVal || typeof nVal !== 'object') {
                        continue;
                    }
                    const nObj = nVal as Record<string, unknown>;
                    const entry: NodeAnnotation = {};
                    if (typeof nObj.color === 'string' && nObj.color.trim()) {
                        entry.color = nObj.color.trim();
                    }
                    if (typeof nObj.shape === 'string' && nObj.shape.trim()) {
                        entry.shape = nObj.shape.trim();
                    }
                    if (typeof nObj.icon === 'string' && isNodeIconId(nObj.icon)) {
                        entry.icon = nObj.icon;
                    }
                    if (
                        typeof nObj.labelPosition === 'string' &&
                        isNodeLabelPosition(nObj.labelPosition)
                    ) {
                        entry.labelPosition = nObj.labelPosition;
                    }
                    if (
                        nObj.position &&
                        typeof nObj.position === 'object' &&
                        !Array.isArray(nObj.position)
                    ) {
                        const position = nObj.position as Record<string, unknown>;
                        if (
                            typeof position.x === 'number' &&
                            Number.isFinite(position.x) &&
                            typeof position.y === 'number' &&
                            Number.isFinite(position.y)
                        ) {
                            entry.position = { x: position.x, y: position.y };
                        }
                    }
                    if (
                        entry.color ||
                        entry.shape ||
                        entry.icon ||
                        entry.labelPosition ||
                        entry.position
                    ) {
                        nodesOut[nodeId] = entry;
                    }
                }
            }

            if (netObj.links && typeof netObj.links === 'object') {
                for (const [linkId, lVal] of Object.entries(
                    netObj.links as Record<string, unknown>
                )) {
                    if (!lVal || typeof lVal !== 'object') {
                        continue;
                    }
                    const lObj = lVal as Record<string, unknown>;
                    const entry: LinkAnnotation = {};
                    if (typeof lObj.color === 'string' && lObj.color.trim()) {
                        entry.color = lObj.color.trim();
                    }
                    if (
                        lObj.lineStyle === 'solid' ||
                        lObj.lineStyle === 'dashed' ||
                        lObj.lineStyle === 'dotted'
                    ) {
                        entry.lineStyle = lObj.lineStyle;
                    }
                    if (
                        lObj.curveStyle === 'bezier' ||
                        lObj.curveStyle === 'straight' ||
                        lObj.curveStyle === 'taxi'
                    ) {
                        entry.curveStyle = lObj.curveStyle;
                    }
                    if (typeof lObj.width === 'number' && Number.isFinite(lObj.width) && lObj.width > 0) {
                        entry.width = lObj.width;
                    }
                    if (entry.color || entry.lineStyle || entry.curveStyle || entry.width) {
                        linksOut[linkId] = entry;
                    }
                }
            }

            if (Object.keys(nodesOut).length > 0 || Object.keys(linksOut).length > 0) {
                const cleanedNet: NetworkAnnotations = {};
                if (Object.keys(nodesOut).length > 0) {
                    cleanedNet.nodes = nodesOut;
                }
                if (Object.keys(linksOut).length > 0) {
                    cleanedNet.links = linksOut;
                }
                networks[netId] = cleanedNet;
            }
        }

        return {
            version: typeof obj.version === 'number' ? obj.version : 1,
            networks
        };
    }

    /** Reads the `.annote.json` sidecar file if present, otherwise returns an empty annotation structure. */
    private async loadAnnotations(annoteUri: vscode.Uri): Promise<AnnotationFile> {
        try {
            const bytes = await vscode.workspace.fs.readFile(annoteUri);
            const text = Buffer.from(bytes).toString('utf8');
            if (!text.trim()) {
                return { version: 1, networks: {} };
            }
            return this.normalizeAnnotationFile(JSON.parse(text));
        } catch {
            return { version: 1, networks: {} };
        }
    }

    /**
     * Writes normalized visual annotations to `<prefix>.annote.json`.
     * Skips unsaved `untitled:` buffers and avoids creating an empty file when no overrides exist.
     */
    private async saveAnnotations(
        annoteUri: vscode.Uri,
        annotations: AnnotationFile
    ): Promise<void> {
        if (annoteUri.scheme === 'untitled') {
            return;
        }
        const normalized = this.normalizeAnnotationFile(annotations);
        const hasEntries = Object.keys(normalized.networks).length > 0;
        if (!hasEntries) {
            try {
                await vscode.workspace.fs.stat(annoteUri);
            } catch {
                // Avoid creating an empty .annote.json file when no annotations exist yet
                return;
            }
        }
        const content = JSON.stringify(normalized, null, 2) + '\n';
        await vscode.workspace.fs.writeFile(annoteUri, Buffer.from(content, 'utf8'));
    }

    /** Loads the static HTML template for the Cytoscape topology webview. */
    private getHtmlForWebview(_webview: vscode.Webview): string {
        const htmlUri = vscode.Uri.joinPath(this.context.extensionUri, 'webview', 'index.html');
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
        return fs
            .readFileSync(htmlUri.fsPath, 'utf8')
            .replace('__NODE_ICONS__', JSON.stringify(nodeIcons));
    }
}
