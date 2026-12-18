import * as vscode from 'vscode';
import * as yaml from 'js-yaml';
import {
    type AnnotationFile,
    type L2LinkAttributesDto,
    type L2NodeAttributesDto,
    type L2TopologyAttributesDto,
    type L2TpAttributesDto,
    type L3LinkAttributesDto,
    type L3NodeAttributesDto,
    type L3PrefixDto,
    type L3TopologyAttributesDto,
    type L3TpAttributesDto,
    type LinkDto,
    type NetworkSummaryDto,
    type NetworkTypesDto,
    type NodeDto,
    type Rfc8345Root,
    type SupportingLinkDto,
    type SupportingNodeDto,
    type SupportingTpDto,
    type TerminationPointDto,
    type TopologyPayload,
    type LinkEndpoint,
    type LinkModel,
    type NetworkModel,
    type NodeModel,
    type TerminationPointModel
} from './rfc8345Types';

// YANG module prefixes used for RFC 8346 (L3) and RFC 8944 (L2) augmentations
const L3_PREFIX = 'ietf-l3-unicast-topology';
const L3_LEGACY_PREFIX = 'ietf-l3-topology';
const L2_PREFIX = 'ietf-l2-topology';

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

function pickL3TerminationPointContainer(
    obj: Record<string, unknown> | undefined
): Record<string, unknown> | undefined {
    return (
        pickContainer(
            obj,
            `${L3_PREFIX}:l3-termination-point-attributes`,
            'l3-termination-point-attributes'
        ) ?? asRecord(obj?.[`${L3_LEGACY_PREFIX}:l3-termination-point-attributes`])
    );
}

/** Converts an unknown YAML array into a non-empty trimmed string array. */
function toStringArray(val: unknown): string[] | undefined {
    if (!Array.isArray(val)) {
        return undefined;
    }
    const items = val.map((v) => String(v).trim()).filter(Boolean);
    return items.length > 0 ? items : undefined;
}

function toNetworkRefs(val: unknown): string[] {
    if (!Array.isArray(val)) {
        return [];
    }
    return val
        .map((entry) => {
            if (typeof entry === 'string') {
                return entry.trim();
            }
            return toOptString(asRecord(entry)?.['network-ref']);
        })
        .filter((networkRef): networkRef is string => Boolean(networkRef));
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
    `${L3_LEGACY_PREFIX}:l3-termination-point-attributes`,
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

/** Locates a node or link's YAML block to reveal it in the text editor. */
export function findYamlObjectRange(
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
export function parseYamlToGraph(
    text: string,
    requestedIndex = 0,
    annotations: AnnotationFile = { version: 1, networks: {} }
): TopologyPayload {
    const defaultResult: TopologyPayload = {
        networkIndex: 0,
        networkId: 'network-1',
        networkTypes: {},
        supportingNetworks: [],
        nodes: [],
        links: [],
        allNetworks: [{
            networkId: 'network-1',
            networkTypes: {},
            supportingNetworks: [],
            nodes: [],
            links: []
        }],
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

        const allNetworks: NetworkSummaryDto[] = networks.map((n, idx) => {
            const types = asRecord(n?.['network-types']);
            const nodes = n?.node ?? [];
            return {
                networkId: String(n?.['network-id'] ?? `network-${idx + 1}`),
                networkTypes: {
                    l3UnicastTopology: Boolean(
                        types &&
                            (`${L3_PREFIX}:l3-unicast-topology` in types ||
                                'l3-unicast-topology' in types)
                    ) || nodes.some((node) =>
                        (node['ietf-network-topology:termination-point'] ?? []).some((tp) =>
                            Boolean(
                                pickL3TerminationPointContainer(tp)
                            )
                        )
                    ),
                    l2Topology: Boolean(
                        types &&
                            (`${L2_PREFIX}:l2-topology` in types || 'l2-topology' in types)
                    ) || nodes.some((node) =>
                        (node['ietf-network-topology:termination-point'] ?? []).some((tp) =>
                            Boolean(
                                pickContainer(
                                    tp,
                                    `${L2_PREFIX}:l2-termination-point-attributes`,
                                    'l2-termination-point-attributes'
                                )
                            )
                        )
                    )
                },
                supportingNetworks: toNetworkRefs(n?.['supporting-network']),
                nodes: nodes.map((node) => ({
                    id: String(node['node-id']),
                    tps: (node['ietf-network-topology:termination-point'] ?? []).map((tp) =>
                        String(tp['tp-id'])
                    )
                })),
                links: (n?.['ietf-network-topology:link'] ?? [])
                    .filter((l) => l && l['link-id'] !== undefined)
                    .map((l) => ({ id: String(l['link-id']) }))
            };
        });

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
                    const l3TpRaw = pickL3TerminationPointContainer(tp);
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
            supportingNetworks: toNetworkRefs(net['supporting-network']),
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

export function appendNetwork(
    existingText: string,
    networkId: string
): { yamlText: string; networkIndex: number } {
    const existingObj = safeLoadRoot(existingText);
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
        yamlText: dumpYaml(output),
        networkIndex: existingNetworks.length - 1
    };
}

export function buildYamlFromGraph(
    graphData: {
        networkIndex: number;
        networkId: string;
        networkTypes?: NetworkTypesDto;
        l3TopologyAttributes?: L3TopologyAttributesDto;
        l2TopologyAttributes?: L2TopologyAttributesDto;
        supportingNetworks?: string[];
        nodes: NodeDto[];
        links: LinkDto[];
    },
    existingText: string
): string {
    const existingObj = safeLoadRoot(existingText);
    const existingNetworks = [...(existingObj?.['ietf-network:networks']?.network ?? [])];
    const targetIndex =
        graphData.networkIndex >= 0 && graphData.networkIndex < existingNetworks.length
            ? graphData.networkIndex
            : 0;
    const baseNetwork = { ...(existingNetworks[targetIndex] ?? {}) } as Record<string, unknown>;
    const previousNetworkId = String(baseNetwork['network-id'] ?? '');
    const nextNetworkId = graphData.networkId || 'network-1';
    delete baseNetwork['network-types'];
    delete baseNetwork[`${L3_PREFIX}:l3-topology-attributes`];
    delete baseNetwork['l3-topology-attributes'];
    delete baseNetwork[`${L2_PREFIX}:l2-topology-attributes`];
    delete baseNetwork['l2-topology-attributes'];

    const builtNodes: NodeModel[] = graphData.nodes.map((node) => {
        const tps: TerminationPointModel[] = (node.tps ?? []).map((tp) => {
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
            ...(tps.length > 0 ? { 'ietf-network-topology:termination-point': tps } : {})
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
    if (graphData.supportingNetworks !== undefined) {
        delete updatedNetwork['supporting-network'];
        if (graphData.supportingNetworks.length > 0) {
            updatedNetwork['supporting-network'] = graphData.supportingNetworks.map(
                (networkRef) => ({ 'network-ref': networkRef })
            );
        }
    }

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

    if (previousNetworkId && previousNetworkId !== nextNetworkId) {
        const replaceNetworkRefs = <T extends { 'network-ref': string }>(
            refs: T[] | undefined
        ): T[] | undefined =>
            refs?.map((ref) =>
                ref['network-ref'] === previousNetworkId
                    ? { ...ref, 'network-ref': nextNetworkId }
                    : ref
            );
        existingNetworks.forEach((network, index) => {
            if (index === targetIndex) {
                return;
            }
            const otherNetwork = { ...network };
            const supportingNetworks = otherNetwork['supporting-network'];
            if (supportingNetworks) {
                otherNetwork['supporting-network'] = supportingNetworks.map((networkRef) => {
                    if (typeof networkRef === 'string') {
                        return networkRef === previousNetworkId ? nextNetworkId : networkRef;
                    }
                    return networkRef['network-ref'] === previousNetworkId
                        ? { ...networkRef, 'network-ref': nextNetworkId }
                        : networkRef;
                });
            }
            if (otherNetwork.node) {
                otherNetwork.node = otherNetwork.node.map((node) => {
                    const updatedNode = { ...node };
                    updatedNode['supporting-node'] = replaceNetworkRefs(
                        updatedNode['supporting-node']
                    );
                    const terminationPoints =
                        updatedNode['ietf-network-topology:termination-point'];
                    if (terminationPoints) {
                        updatedNode['ietf-network-topology:termination-point'] =
                            terminationPoints.map((tp) => ({
                                ...tp,
                                'supporting-termination-point': replaceNetworkRefs(
                                    tp['supporting-termination-point']
                                )
                            }));
                    }
                    return updatedNode;
                });
            }
            const links = otherNetwork['ietf-network-topology:link'];
            if (links) {
                otherNetwork['ietf-network-topology:link'] = links.map((link) => ({
                    ...link,
                    'supporting-link': replaceNetworkRefs(link['supporting-link'])
                }));
            }
            existingNetworks[index] = otherNetwork;
        });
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

    return dumpYaml(output);
}

function safeLoadRoot(text: string): Rfc8345Root {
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

function dumpYaml(output: Rfc8345Root): string {
    return yaml.dump(output, {
        indent: 2,
        lineWidth: 120,
        noRefs: true
    });
}
