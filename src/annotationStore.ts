import * as vscode from 'vscode';
import {
    NODE_ICONS,
    NODE_LABEL_POSITIONS,
    type NodeIconId,
    type NodeLabelPosition
} from './nodeIcons';
import type {
    AnnotationFile,
    LinkAnnotation,
    NetworkAnnotations,
    NodeAnnotation
} from './rfc8345Types';

function isNodeIconId(value: string): value is NodeIconId {
    return Object.prototype.hasOwnProperty.call(NODE_ICONS, value);
}

function isNodeLabelPosition(value: string): value is NodeLabelPosition {
    return NODE_LABEL_POSITIONS.some((position) => position === value);
}

export function getAnnotationUri(documentUri: vscode.Uri): vscode.Uri {
    const base = documentUri.path.replace(/\.(ya?ml)$/i, '');
    return documentUri.with({ path: `${base}.annote.json` });
}

/**
 * Validates and sanitizes parsed `.annote.json` data, pruning empty entries
 * and discarding unrecognized values.
 */
export function normalizeAnnotationFile(raw: unknown): AnnotationFile {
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
                    nObj.size &&
                    typeof nObj.size === 'object' &&
                    !Array.isArray(nObj.size)
                ) {
                    const size = nObj.size as Record<string, unknown>;
                    if (
                        typeof size.width === 'number' &&
                        Number.isFinite(size.width) &&
                        size.width >= 120 &&
                        typeof size.height === 'number' &&
                        Number.isFinite(size.height) &&
                        size.height >= 80
                    ) {
                        entry.size = { width: size.width, height: size.height };
                    }
                }
                if (
                    nObj.terminationPointPositions &&
                    typeof nObj.terminationPointPositions === 'object' &&
                    !Array.isArray(nObj.terminationPointPositions)
                ) {
                    const positions: Record<string, { x: number; y: number }> = {};
                    for (const [tpId, rawPosition] of Object.entries(
                        nObj.terminationPointPositions as Record<string, unknown>
                    )) {
                        if (
                            !rawPosition ||
                            typeof rawPosition !== 'object' ||
                            Array.isArray(rawPosition)
                        ) {
                            continue;
                        }
                        const position = rawPosition as Record<string, unknown>;
                        if (
                            typeof position.x === 'number' &&
                            Number.isFinite(position.x) &&
                            typeof position.y === 'number' &&
                            Number.isFinite(position.y)
                        ) {
                            positions[tpId] = { x: position.x, y: position.y };
                        }
                    }
                    if (Object.keys(positions).length > 0) {
                        entry.terminationPointPositions = positions;
                    }
                }
                if (
                    entry.color ||
                    entry.shape ||
                    entry.icon ||
                    entry.labelPosition ||
                    entry.position ||
                    entry.size ||
                    entry.terminationPointPositions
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
export async function loadAnnotations(annoteUri: vscode.Uri): Promise<AnnotationFile> {
    try {
        const bytes = await vscode.workspace.fs.readFile(annoteUri);
        const text = Buffer.from(bytes).toString('utf8');
        if (!text.trim()) {
            return { version: 1, networks: {} };
        }
        return normalizeAnnotationFile(JSON.parse(text));
    } catch {
        return { version: 1, networks: {} };
    }
}

/**
 * Writes normalized visual annotations to `<prefix>.annote.json`.
 * Skips unsaved `untitled:` buffers and avoids creating an empty file when no overrides exist.
 */
export async function saveAnnotations(
    annoteUri: vscode.Uri,
    annotations: AnnotationFile
): Promise<void> {
    if (annoteUri.scheme === 'untitled') {
        return;
    }
    const normalized = normalizeAnnotationFile(annotations);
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
