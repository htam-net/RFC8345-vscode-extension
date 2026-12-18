import type { NodeIconId, NodeLabelPosition } from './nodeIcons';

// ============================================================================
// Raw YANG-to-YAML models (RFC 8345 base topology)
// ============================================================================

/** Underlay node reference in `supporting-node` (RFC 8345). */
export interface SupportingNodeModel {
    'network-ref': string;
    'node-ref': string;
}

/** Underlay termination point reference in `supporting-termination-point` (RFC 8345). */
export interface SupportingTpModel {
    'network-ref': string;
    'node-ref': string;
    'tp-ref': string;
}

/** Underlay link reference in `supporting-link` (RFC 8345). */
export interface SupportingLinkModel {
    'network-ref': string;
    'link-ref': string;
}

/** Underlying network reference in `supporting-network` (RFC 8345). */
export interface SupportingNetworkModel {
    'network-ref': string;
}

/** Termination point (port/interface) belonging to a node in RFC 8345. */
export interface TerminationPointModel {
    'tp-id': string;
    'supporting-termination-point'?: SupportingTpModel[];
    [key: string]: unknown;
}

/** Network node in RFC 8345 (`ietf-network:networks/network/node`). */
export interface NodeModel {
    'node-id': string;
    'supporting-node'?: SupportingNodeModel[];
    'ietf-network-topology:termination-point'?: TerminationPointModel[];
    [key: string]: unknown;
}

/** Source or destination endpoint of a link in RFC 8345. */
export interface LinkEndpoint {
    'source-node'?: string;
    'source-tp'?: string;
    'dest-node'?: string;
    'dest-tp'?: string;
    [key: string]: unknown;
}

/** Unidirectional/logical link in RFC 8345 (`ietf-network-topology:link`). */
export interface LinkModel {
    'link-id': string;
    source?: LinkEndpoint;
    destination?: LinkEndpoint;
    'supporting-link'?: SupportingLinkModel[];
    [key: string]: unknown;
}

/** Single network layer entry inside `ietf-network:networks.network[]`. */
export interface NetworkModel {
    'network-id': string;
    'supporting-network'?: Array<string | SupportingNetworkModel>;
    node?: NodeModel[];
    'ietf-network-topology:link'?: LinkModel[];
    [key: string]: unknown;
}

/** Root YAML document structure defined by RFC 8345. */
export interface Rfc8345Root {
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
    networkTypes: NetworkTypesDto;
    supportingNetworks: string[];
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
    size?: { width: number; height: number };
    terminationPointPositions?: Record<string, { x: number; y: number }>;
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
    supportingNetworks: string[];
    nodes: NodeDto[];
    links: LinkDto[];
    allNetworks: NetworkSummaryDto[];
    annotations: AnnotationFile;
    parseError?: string;
}
