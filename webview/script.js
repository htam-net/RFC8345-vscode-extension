        // Acquire the VS Code webview bridge API and hold the active network state in memory
        const vscode = acquireVsCodeApi();
        const NODE_ICONS = window.NODE_ICONS;
        let currentNetworkIndex = 0;
        let currentNetworkId = 'network-1';
        let currentNetworkTypes = {};
        let currentL3TopoAttrs = undefined;
        let currentL2TopoAttrs = undefined;
        let currentNetworkSupportingNetworks = [];
        let allNetworks = [{
            networkId: 'network-1',
            networkTypes: {},
            supportingNetworks: [],
            nodes: [],
            links: []
        }];
        let annotationsFile = { version: 1, networks: {} };
        let selectedVlanId = '';
        let activePropertyTab = 'physical';
        const terminationPointElementIds = new Map();
        const topologyNodeLabelElementIds = new Map();
        const terminationPointDragBounds = new Map();
        const topologyNodeDragOrigins = new Map();
        let nextTerminationPointElementId = 0;

        const cyContainer = document.getElementById('cy');
        const networkSelect = document.getElementById('networkSelect');
        const vlanOverlayGroup = document.getElementById('vlanOverlayGroup');
        const vlanSelect = document.getElementById('vlanSelect');
        const networkIdInput = document.getElementById('networkIdInput');
        const networkPropsBtn = document.getElementById('networkPropsBtn');
        const errorBanner = document.getElementById('errorBanner');
        const contextMenu = document.getElementById('contextMenu');
        const modalOverlay = document.getElementById('modalOverlay');
        const modalTitle = document.getElementById('modalTitle');
        const modalBody = document.getElementById('modalBody');
        const modalFooter = document.getElementById('modalFooter');
        const propertiesHeading = document.getElementById('propertiesHeading');
        const propertiesContent = document.getElementById('propertiesContent');

        // Suppress the browser's native context menu so Cytoscape `cxttap` drives our custom menu
        cyContainer.addEventListener('contextmenu', (e) => e.preventDefault());

        // Initialize Cytoscape graph.
        // Selector order matters: custom .annote.json styles override dependency defaults,
        // and :selected styles stay last so selection highlights remain visible.
        const cy = cytoscape({
            container: cyContainer,
            selectionType: 'additive',
            boxSelectionEnabled: true,
            boxSelectionType: 'additive',
            elements: [],
            style: [
                {
                    selector: 'node',
                    style: {
                        'background-color': '#0e639c',
                        'label': 'data(label)',
                        'color': '#ffffff',
                        'text-valign': 'data(labelValign)',
                        'text-halign': 'data(labelHalign)',
                        'text-margin-x': 'data(labelMarginX)',
                        'text-margin-y': 'data(labelMarginY)',
                        'shape': 'rectangle',
                        'z-index-compare': 'manual',
                        'z-index': 3,
                        'width': 'label',
                        'height': 'label',
                        'padding': '12px',
                        'font-size': '12px',
                        'text-wrap': 'wrap',
                        'text-max-width': '160px'
                    }
                },
                {
                    selector: 'node.topology-node',
                    style: {
                        'width': 'data(nodeWidth)',
                        'height': 'data(nodeHeight)',
                        'padding': 0,
                        'shape': 'rectangle',
                        'z-index': 1
                    }
                },
                {
                    selector: 'node.termination-point',
                    style: {
                        'background-color': '#263744',
                        'border-color': '#718896',
                        'border-width': 1,
                        'color': '#f3f6f8',
                        'font-size': 9,
                        'height': 'label',
                        'padding': '5px',
                        'shape': 'rectangle',
                        'text-max-width': 100,
                        'text-wrap': 'wrap',
                        'width': 'label',
                        'z-index': 3
                    }
                },
                {
                    selector: 'node.topology-node-label',
                    style: {
                        'background-opacity': 0,
                        'border-width': 0,
                        'color': '#ffffff',
                        'events': 'no',
                        'font-size': 12,
                        'height': 'label',
                        'padding': 0,
                        'shape': 'rectangle',
                        'text-wrap': 'wrap',
                        'text-max-width': 160,
                        'width': 'label',
                        'z-index': 4
                    }
                },
                {
                    selector: 'node[?hasDependencies]',
                    style: {
                        'border-width': 2,
                        'border-color': '#4ec9b0'
                    }
                },
                {
                    selector: 'node[customColor]',
                    style: {
                        'background-color': 'data(customColor)'
                    }
                },
                {
                    selector: 'node[customShape]',
                    style: {
                        'shape': 'data(customShape)'
                    }
                },
                {
                    selector: 'node[customIcon]',
                    style: {
                        'background-color': 'transparent',
                        'background-opacity': 0,
                        'background-image': 'data(iconImage)',
                        'background-fit': 'contain',
                        'background-clip': 'none',
                        'background-width': '100%',
                        'background-height': '100%',
                        'padding': 0,
                        'border-width': 0
                    }
                },
                {
                    selector: 'node.vlan-dim',
                    style: {
                        'opacity': 0.18
                    }
                },
                {
                    selector: 'node.vlan-member',
                    style: {
                        'border-width': 4,
                        'border-color': '#ffd166',
                        'font-weight': 'bold'
                    }
                },
                {
                    selector: 'node:selected',
                    style: {
                        'border-width': 3,
                        'border-color': '#f9c74f'
                    }
                },
                {
                    selector: 'edge',
                    style: {
                        'z-index-compare': 'manual',
                        'width': 2.5,
                        'z-index': 2,
                        'line-color': '#4ec9b0',
                        'curve-style': 'bezier',
                        'label': 'data(label)',
                        'font-size': '10px',
                        'color': '#d4d4d4',
                        'text-background-color': '#1e1e1e',
                        'text-background-opacity': 0.85,
                        'text-background-padding': '2px',
                        'text-wrap': 'wrap',
                        'text-max-width': '160px'
                    }
                },
                {
                    selector: 'edge[?hasDependencies]',
                    style: {
                        'line-style': 'dashed',
                        'line-dash-pattern': [8, 4]
                    }
                },
                {
                    selector: 'edge[customColor]',
                    style: {
                        'line-color': 'data(customColor)'
                    }
                },
                {
                    selector: 'edge[customLineStyle]',
                    style: {
                        'line-style': 'data(customLineStyle)'
                    }
                },
                {
                    selector: 'edge[customCurveStyle]',
                    style: {
                        'curve-style': 'data(customCurveStyle)'
                    }
                },
                {
                    selector: 'edge[customWidth]',
                    style: {
                        'width': 'data(customWidth)'
                    }
                },
                {
                    selector: 'edge.vlan-dim',
                    style: {
                        'opacity': 0.12
                    }
                },
                {
                    selector: 'edge.vlan-member',
                    style: {
                        'line-color': '#ffd166',
                        'width': 4
                    }
                },
                {
                    selector: 'edge:selected',
                    style: {
                        'line-color': '#f9c74f'
                    }
                }
            ],
            layout: { name: 'cose', animate: false }
        });

        let modifierClickSelection = null;
        cy.on('tapstart', 'node.topology-node', (evt) => {
            const originalEvent = evt.originalEvent;
            if (originalEvent?.ctrlKey || originalEvent?.metaKey) {
                modifierClickSelection = {
                    nodeId: evt.target.id(),
                    wasSelected: evt.target.selected()
                };
            } else {
                modifierClickSelection = null;
            }
        });
        cy.on('tap', 'node.topology-node', (evt) => {
            const node = evt.target;
            const originalEvent = evt.originalEvent;
            if (
                modifierClickSelection?.nodeId === node.id() &&
                (originalEvent?.ctrlKey || originalEvent?.metaKey)
            ) {
                if (modifierClickSelection.wasSelected) {
                    node.unselect();
                } else {
                    node.select();
                }
            }
            modifierClickSelection = null;
        });

        let lastObjectTap;
        cy.on('tap', 'node.topology-node, edge', (evt) => {
            const element = evt.target;
            const objectType = element.isNode() ? 'node' : 'link';
            const objectId = element.id();
            const now = Date.now();
            if (
                lastObjectTap?.objectType === objectType &&
                lastObjectTap.objectId === objectId &&
                now - lastObjectTap.time <= 450
            ) {
                vscode.postMessage({
                    type: 'highlightYamlObject',
                    objectType,
                    objectId,
                    networkId: currentNetworkId,
                    networkIndex: currentNetworkIndex
                });
                lastObjectTap = undefined;
                return;
            }
            lastObjectTap = { objectType, objectId, time: now };
        });

        // --- State & Label Helpers ---

        /** Ensures each termination point entry is a normalized object with `supportingTps`. */
        function normalizeNodeTps(nodeId, tps) {
            if (!Array.isArray(tps) || tps.length === 0) {
                return [];
            }
            return tps.map((tp) => {
                if (typeof tp === 'string') {
                    return { id: tp, supportingTps: [] };
                }
                return {
                    id: tp.id,
                    supportingTps: Array.isArray(tp.supportingTps) ? tp.supportingTps : [],
                    l3Attributes: tp.l3Attributes,
                    l2Attributes: tp.l2Attributes,
                    extra: tp.extra
                };
            });
        }

        function terminationPointKey(nodeId, tpId) {
            return JSON.stringify([nodeId, tpId]);
        }

        function terminationPointElementId(nodeId, tpId) {
            return terminationPointElementIds.get(terminationPointKey(nodeId, tpId)) || nodeId;
        }

        function allocateInternalNodeElementId(reservedIds) {
            let id;
            do {
                id = `__rfc8345_internal_${nextTerminationPointElementId++}`;
            } while (
                reservedIds.has(id) ||
                cy.getElementById(id).length > 0 ||
                [...terminationPointElementIds.values()].includes(id) ||
                [...topologyNodeLabelElementIds.values()].includes(id)
            );
            return id;
        }

        function defaultNodeSize(nodeId, tps) {
            const minimum = nodeMinimumSize(nodeId, tps);
            return {
                width: Math.max(180, minimum.width),
                height: Math.max(100, minimum.height)
            };
        }

        function nodeMinimumSize(nodeId, tps) {
            const columns = Math.min(2, Math.max(1, tps.length));
            const rows = Math.ceil(tps.length / columns);
            const tpWidths = tps.map((tp) =>
                Math.min(
                    100,
                    Math.max(45, getTerminationPointLabel(nodeId, tp.id).length * 5 + 14)
                )
            );
            const rowWidths = [];
            tpWidths.forEach((width, index) => {
                const row = Math.floor(index / columns);
                rowWidths[row] = (rowWidths[row] ?? 12) + width + (index % columns === 1 ? 8 : 0);
            });
            return {
                width: Math.max(120, ...rowWidths),
                height: Math.max(80, rows * 30 + 40)
            };
        }

        function topologyNodeSize(node) {
            return {
                width: Number(node.data('nodeWidth')) || 180,
                height: Number(node.data('nodeHeight')) || 100
            };
        }

        function topologyNodeVisualOffsets(nodeId) {
            const offsets = new Map();
            const node = cy.getElementById(nodeId);
            if (node.length === 0) {
                return offsets;
            }
            const center = node.position();
            cy.nodes('.termination-point, .topology-node-label').filter(
                (child) => child.data('nodeId') === nodeId
            ).forEach((child) => {
                const position = child.position();
                offsets.set(child.id(), {
                    x: position.x - center.x,
                    y: position.y - center.y
                });
            });
            return offsets;
        }

        function syncTopologyNodeVisuals(nodeId, offsets = topologyNodeVisualOffsets(nodeId), clampTps = false) {
            const node = cy.getElementById(nodeId);
            if (node.length === 0) {
                return;
            }
            const center = node.position();
            const { width, height } = topologyNodeSize(node);
            const labelId = topologyNodeLabelElementIds.get(nodeId);
            if (labelId) {
                const labelLayout = getNodeLabelLayout(getNodeAnnotation(nodeId).labelPosition);
                const labelOffset = {
                    x: labelLayout.halign === 'left'
                        ? -width / 2
                        : labelLayout.halign === 'right'
                          ? width / 2
                          : 0,
                    y: labelLayout.valign === 'top'
                        ? -height / 2 - 22
                        : labelLayout.valign === 'bottom'
                          ? height / 2 + 22
                          : 0
                };
                cy.getElementById(labelId).position({
                    x: center.x + labelOffset.x,
                    y: center.y + labelOffset.y
                });
            }
            cy.nodes('.termination-point').filter(
                (tpNode) => tpNode.data('nodeId') === nodeId
            ).forEach((tpNode) => {
                const offset = offsets.get(tpNode.id()) ?? { x: 0, y: height / 2 - 20 };
                const halfWidth = tpNode.outerWidth() / 2 + 4;
                const halfHeight = tpNode.outerHeight() / 2 + 4;
                const minX = -width / 2 + halfWidth;
                const maxX = width / 2 - halfWidth;
                const minY = -height / 2 + halfHeight;
                const maxY = height / 2 - halfHeight;
                tpNode.position({
                    x: center.x + (clampTps && minX <= maxX
                        ? Math.max(minX, Math.min(maxX, offset.x))
                        : offset.x),
                    y: center.y + (clampTps && minY <= maxY
                        ? Math.max(minY, Math.min(maxY, offset.y))
                        : offset.y)
                });
            });
        }

        function createTerminationPointElement(nodeId, tp, reservedIds = new Set(), position) {
            const key = terminationPointKey(nodeId, tp.id);
            let id = terminationPointElementIds.get(key);
            if (!id) {
                id = allocateInternalNodeElementId(reservedIds);
                terminationPointElementIds.set(key, id);
            }
            return {
                group: 'nodes',
                classes: 'termination-point',
                data: {
                    id,
                    nodeId,
                    tpId: tp.id,
                    label: getTerminationPointLabel(nodeId, tp.id)
                },
                ...(position ? { position: { x: position.x, y: position.y } } : {}),
                selectable: true,
                grabbable: true,
                locked: false
            };
        }

        function createTopologyNodeElements(nodeData, position, reservedIds = new Set()) {
            const nodeId = nodeData.id;
            const tps = normalizeNodeTps(nodeId, nodeData.tps);
            const labelElementId = allocateInternalNodeElementId(reservedIds);
            topologyNodeLabelElementIds.set(nodeId, labelElementId);
            const elements = [
                {
                    group: 'nodes',
                    classes: 'topology-node',
                    data: {
                        ...nodeData,
                        id: nodeId,
                        tps,
                        label: ''
                    },
                    ...(position ? { position: { x: position.x, y: position.y } } : {})
                }
            ];
            elements.push({
                group: 'nodes',
                classes: 'topology-node-label',
                data: {
                    id: labelElementId,
                    nodeId,
                    label: computeNodeLabel(nodeId)
                },
                ...(position
                    ? { position: { x: position.x, y: position.y - 28 } }
                    : {}),
                selectable: false,
                grabbable: false,
                locked: false
            });
            const size = nodeData.size ?? defaultNodeSize(nodeId, tps);
            const nodePosition = position ?? { x: 0, y: 0 };
            const nodeWidth = nodeData.nodeWidth ?? size.width;
            const nodeHeight = nodeData.nodeHeight ?? size.height;
            elements[0].data.nodeWidth = nodeWidth;
            elements[0].data.nodeHeight = nodeHeight;
            const tpPositions = nodeData.terminationPointPositions ?? {};
            const columns = Math.min(2, Math.max(1, tps.length));
            const rows = Math.ceil(tps.length / columns);
            tps.forEach((tp, index) => {
                const row = Math.floor(index / columns);
                const column = index % columns;
                const offset = tpPositions[tp.id] ?? {
                    x: columns === 1 ? 0 : (column - (columns - 1) / 2) * (nodeWidth / columns),
                    y: nodeHeight / 2 - 20 - (rows - 1 - row) * 30
                };
                elements.push(createTerminationPointElement(nodeId, tp, reservedIds, {
                    x: nodePosition.x + offset.x,
                    y: nodePosition.y + offset.y
                }));
            });
            return elements;
        }

        function createLinkElement(linkData) {
            return {
                group: 'edges',
                data: {
                    ...linkData,
                    source:
                        linkData.sourceNode && linkData.sourceTp
                            ? terminationPointElementId(linkData.sourceNode, linkData.sourceTp)
                            : linkData.sourceNode,
                    target:
                        linkData.targetNode && linkData.targetTp
                            ? terminationPointElementId(linkData.targetNode, linkData.targetTp)
                            : linkData.targetNode,
                    label: computeEdgeLabel(linkData.id)
                }
            };
        }

        function removeTerminationPointElements(nodeId, tpIds) {
            tpIds.forEach((tpId) => {
                const key = terminationPointKey(nodeId, tpId);
                const elementId = terminationPointElementIds.get(key);
                if (elementId) {
                    cy.getElementById(elementId).remove();
                    terminationPointElementIds.delete(key);
                }
            });
        }

        function removeTopologyNodeLabelElement(nodeId) {
            const elementId = topologyNodeLabelElementIds.get(nodeId);
            if (elementId) {
                cy.getElementById(elementId).remove();
                topologyNodeLabelElementIds.delete(nodeId);
            }
        }

        function removeTopologyNodeVisualChildren(nodeId, tps) {
            removeTerminationPointElements(nodeId, tps.map((tp) => tp.id));
            removeTopologyNodeLabelElement(nodeId);
        }

        function linkDataFromEdge(edge) {
            return {
                id: edge.id(),
                sourceNode: edge.data('sourceNode'),
                targetNode: edge.data('targetNode'),
                sourceTp: edge.data('sourceTp') ?? '',
                targetTp: edge.data('targetTp') ?? '',
                supportingLinks: [...(edge.data('supportingLinks') || [])],
                l3Attributes: edge.data('l3Attributes'),
                l2Attributes: edge.data('l2Attributes'),
                extra: edge.data('extra'),
                hasDependencies: edge.data('hasDependencies')
            };
        }

        function syncTerminationPointElements(nodeId, oldTps, newTps, renameMap) {
            const node = cy.getElementById(nodeId);
            const position = node.position();
            const oldAnnotation = getNodeAnnotation(nodeId);
            const currentSize = topologyNodeSize(node);
            const minimumSize = nodeMinimumSize(nodeId, newTps);
            const nextSize = {
                width: Math.max(currentSize.width, minimumSize.width),
                height: Math.max(currentSize.height, minimumSize.height)
            };
            node.data('nodeWidth', nextSize.width);
            node.data('nodeHeight', nextSize.height);
            const savedPositions = { ...(oldAnnotation.terminationPointPositions ?? {}) };
            oldTps.forEach((tp) => {
                const elementId = terminationPointElementIds.get(
                    terminationPointKey(nodeId, tp.id)
                );
                const tpNode = elementId ? cy.getElementById(elementId) : cy.collection();
                if (tpNode.length > 0) {
                    const tpPosition = tpNode.position();
                    savedPositions[tp.id] = {
                        x: tpPosition.x - position.x,
                        y: tpPosition.y - position.y
                    };
                }
            });
            const affectedEdges = cy
                .edges()
                .filter(
                    (edge) =>
                        edge.data('sourceNode') === nodeId ||
                        edge.data('targetNode') === nodeId
                )
                .map(linkDataFromEdge);

            removeTerminationPointElements(nodeId, oldTps.map((tp) => tp.id));
            const nextPositions = {};
            const nodeSize = nextSize;
            const columns = Math.min(2, Math.max(1, newTps.length));
            const rows = Math.ceil(newTps.length / columns);
            newTps.forEach((tp, index) => {
                const row = Math.floor(index / columns);
                const column = index % columns;
                const renamedFrom = [...renameMap.entries()].find(
                    ([, newTpId]) => newTpId === tp.id
                )?.[0];
                const savedPosition = savedPositions[renamedFrom ?? tp.id];
                const offset = isValidNodePosition(savedPosition)
                    ? savedPosition
                    : {
                          x: columns === 1
                              ? 0
                              : (column - (columns - 1) / 2) * (nodeSize.width / columns),
                          y: nodeSize.height / 2 - 20 - (rows - 1 - row) * 30
                      };
                nextPositions[tp.id] = offset;
                const tpPosition = {
                    x: position.x + offset.x,
                    y: position.y + offset.y
                };
                cy.add(createTerminationPointElement(nodeId, tp, new Set(), tpPosition));
            });
            setNodeAnnotation(nodeId, {
                ...oldAnnotation,
                size: nextSize,
                terminationPointPositions: nextPositions
            });
            syncTopologyNodeVisuals(nodeId, topologyNodeVisualOffsets(nodeId), true);
            emitAnnotationsUpdate();

            affectedEdges.forEach((link) => {
                if (link.sourceNode === nodeId && renameMap.has(link.sourceTp)) {
                    link.sourceTp = renameMap.get(link.sourceTp);
                }
                if (link.targetNode === nodeId && renameMap.has(link.targetTp)) {
                    link.targetTp = renameMap.get(link.targetTp);
                }
                cy.getElementById(link.id).remove();
                cy.add(createLinkElement(link));
            });
        }

        function hasNonEmptyAttrs(obj) {
            if (!obj || typeof obj !== 'object') {
                return false;
            }
            return Object.entries(obj).some(([k, v]) => {
                if (k === 'extra') {
                    return v && typeof v === 'object' && Object.keys(v).length > 0;
                }
                if (Array.isArray(v)) {
                    return v.length > 0;
                }
                return v !== undefined && v !== null && v !== '';
            });
        }

        function computeNodeLabel(id) {
            return id;
        }

        function computeEdgeLabel(id) {
            return id;
        }

        function updateNetworkPropsButtonLabel() {
            const tags = [];
            if (currentNetworkTypes?.l2Topology || hasNonEmptyAttrs(currentL2TopoAttrs)) {
                tags.push('L2');
            }
            if (currentNetworkTypes?.l3UnicastTopology || hasNonEmptyAttrs(currentL3TopoAttrs)) {
                tags.push('L3');
            }
            networkPropsBtn.textContent =
                tags.length > 0 ? `L2 / L3 (${tags.join('·')})…` : 'L2 / L3…';
        }

        function networkLayerLabels(networkTypes = {}) {
            const labels = [];
            if (networkTypes.l3UnicastTopology) {
                labels.push('L3 (VRF)');
            }
            if (networkTypes.l2Topology) {
                labels.push('L2 (VLAN)');
            }
            return labels;
        }

        function parseCommaStrings(str) {
            const items = String(str || '')
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean);
            return items.length > 0 ? items : undefined;
        }

        function parseCommaNumbers(str) {
            const items = String(str || '')
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
                .map((s) => Number(s))
                .filter((n) => Number.isFinite(n));
            return items.length > 0 ? items : undefined;
        }

        function parseOptionalNumber(str) {
            const s = String(str ?? '').trim();
            if (!s) {
                return undefined;
            }
            const n = Number(s);
            return Number.isFinite(n) ? n : undefined;
        }

        function parseOptionalString(str) {
            const s = String(str ?? '').trim();
            return s || undefined;
        }

        function computeNodeHasDeps(tps, supportingNodes) {
            if (Array.isArray(supportingNodes) && supportingNodes.length > 0) {
                return true;
            }
            return Array.isArray(tps) && tps.some((tp) => tp.supportingTps && tp.supportingTps.length > 0);
        }

        /** Keeps the local `allNetworks` summary in sync for dependency autocomplete lists. */
        function syncLocalNetworkSummary(nodes, links) {
            if (!allNetworks[currentNetworkIndex]) {
                allNetworks[currentNetworkIndex] = {
                    networkId: currentNetworkId,
                    networkTypes: currentNetworkTypes,
                    supportingNetworks: currentNetworkSupportingNetworks,
                    nodes: [],
                    links: []
                };
            }
            allNetworks[currentNetworkIndex] = {
                ...allNetworks[currentNetworkIndex],
                networkId: currentNetworkId,
                networkTypes: currentNetworkTypes,
                supportingNetworks: currentNetworkSupportingNetworks,
                nodes: nodes.map((n) => ({ id: n.id, tps: n.tps.map((tp) => tp.id) })),
                links: links.map((l) => ({ id: l.id }))
            };
            renderNetworkSelect();
        }

        function renderNetworkSelect() {
            networkSelect.innerHTML = '';
            allNetworks.forEach((net, idx) => {
                const opt = document.createElement('option');
                opt.value = String(idx);
                const layers = networkLayerLabels(net.networkTypes);
                opt.textContent = [
                    net.networkId || `network-${idx + 1}`,
                    ...(layers.length > 0 ? [layers.join(' + ')] : [])
                ].join(' — ');
                if (net.supportingNetworks?.length > 0) {
                    opt.textContent += ` ← ${net.supportingNetworks.join(', ')}`;
                }
                const referencingNetworks = allNetworks.filter(
                    (candidate) =>
                        candidate.networkId !== net.networkId &&
                        (candidate.supportingNetworks || []).includes(net.networkId)
                );
                if (referencingNetworks.length > 0) {
                    opt.textContent += ` → ${referencingNetworks
                        .map((candidate) => candidate.networkId)
                        .join(', ')}`;
                }
                if (idx === currentNetworkIndex) {
                    opt.selected = true;
                }
                networkSelect.appendChild(opt);
            });
        }

        function getTpVlanId(tp) {
            const value = tp?.l2Attributes?.extra?.['port-vlan-id'];
            if (typeof value !== 'number' && typeof value !== 'string') {
                return undefined;
            }
            const vlanId = Number(value);
            return Number.isInteger(vlanId) && vlanId >= 0 ? String(vlanId) : undefined;
        }

        function getTerminationPointLabel(nodeId, tpId) {
            if (!tpId) {
                return '';
            }
            const node = cy.getElementById(nodeId);
            const tps = node.empty() ? [] : normalizeNodeTps(nodeId, node.data('tps'));
            const tp = tps.find((item) => item.id === tpId);
            if (!tp) {
                return tpId;
            }

            const vlanId = getTpVlanId(tp);
            const encapsulationType = tp.l2Attributes?.encapsulationType?.toLowerCase();
            const isTrunk =
                encapsulationType === 'dot1q' ||
                encapsulationType === 'ietf-l2-topology:dot1q';
            const parentTps = tp.supportingTps || [];
            const parentLabel = parentTps.length > 0
                ? `← ${parentTps.map((parent) => parent.tpRef).join(', ')}`
                : '';
            const membership = vlanId !== undefined ? `VLAN ${vlanId}` : isTrunk ? 'T' : '';
            return [tpId, parentLabel, membership].filter(Boolean).join(' · ');
        }

        function refreshTerminationPointLabels() {
            cy.nodes('.termination-point').forEach((tpNode) => {
                tpNode.data(
                    'label',
                    getTerminationPointLabel(tpNode.data('nodeId'), tpNode.data('tpId'))
                );
            });
        }

        function renderVlanSelect() {
            const vlanIds = new Set();
            cy.nodes('.topology-node').forEach((node) => {
                const tps = Array.isArray(node.data('tps')) ? node.data('tps') : [];
                tps.forEach((tp) => {
                    const vlanId = getTpVlanId(tp);
                    if (vlanId !== undefined) {
                        vlanIds.add(vlanId);
                    }
                });
            });

            vlanSelect.innerHTML = '';
            const noOverlay = document.createElement('option');
            noOverlay.value = '';
            noOverlay.textContent = 'Aucun overlay';
            vlanSelect.appendChild(noOverlay);
            [...vlanIds]
                .sort((a, b) => Number(a) - Number(b))
                .forEach((vlanId) => {
                    const option = document.createElement('option');
                    option.value = vlanId;
                    option.textContent = `VLAN ${vlanId}`;
                    vlanSelect.appendChild(option);
                });

            vlanOverlayGroup.style.display = vlanIds.size > 0 ? 'flex' : 'none';
            if (!vlanIds.has(selectedVlanId)) {
                selectedVlanId = '';
            }
            vlanSelect.value = selectedVlanId;
            applyVlanOverlay();
        }

        function nodeHasVlan(node, vlanId) {
            const tps = Array.isArray(node.data('tps')) ? node.data('tps') : [];
            return tps.some((tp) => getTpVlanId(tp) === vlanId);
        }

        function linkHasVlanPort(edge, vlanId) {
            const endpoints = [
                { nodeId: edge.data('sourceNode'), tpId: edge.data('sourceTp') },
                { nodeId: edge.data('targetNode'), tpId: edge.data('targetTp') }
            ];
            return endpoints.some(({ nodeId, tpId }) => {
                const node = cy.getElementById(nodeId);
                if (node.empty() || !tpId) {
                    return false;
                }
                const tps = Array.isArray(node.data('tps')) ? node.data('tps') : [];
                const tp = tps.find((item) => item.id === tpId);
                return tp ? getTpVlanId(tp) === vlanId : false;
            });
        }

        function applyVlanOverlay() {
            cy.nodes().removeClass('vlan-member vlan-dim');
            cy.edges().removeClass('vlan-member vlan-dim');
            if (!selectedVlanId) {
                return;
            }

            cy.nodes('.topology-node').forEach((node) => {
                node.addClass(nodeHasVlan(node, selectedVlanId) ? 'vlan-member' : 'vlan-dim');
            });
            cy.nodes('.termination-point').forEach((tpNode) => {
                const node = cy.getElementById(tpNode.data('nodeId'));
                const tp = normalizeNodeTps(node.id(), node.data('tps')).find(
                    (item) => item.id === tpNode.data('tpId')
                );
                tpNode.addClass(tp && getTpVlanId(tp) === selectedVlanId ? 'vlan-member' : 'vlan-dim');
            });
            cy.edges().forEach((edge) => {
                edge.addClass(linkHasVlanPort(edge, selectedVlanId) ? 'vlan-member' : 'vlan-dim');
            });
        }

        // Grid toggle functionality
        const gridToggleBtn = document.getElementById('gridToggleBtn');
        let gridVisible = true; // Start with grid visible

        function toggleGrid() {
            gridVisible = !gridVisible;
            
            // Find the cytoscape container element
            const cyContainer = document.querySelector('#cy');
            
            if (cyContainer) {
                if (gridVisible) {
                    cyContainer.classList.add('grid-visible');
                    gridToggleBtn.textContent = 'Hide Grid';
                } else {
                    cyContainer.classList.remove('grid-visible');
                    gridToggleBtn.textContent = 'Show Grid';
                }
            }
        }

        // Initialize grid toggle button
        if (gridToggleBtn) {
            gridToggleBtn.addEventListener('click', toggleGrid);
        }
