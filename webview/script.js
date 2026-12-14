        // Acquire the VS Code webview bridge API and hold the active network state in memory
        const vscode = acquireVsCodeApi();
        const NODE_ICONS = window.NODE_ICONS;
        let currentNetworkIndex = 0;
        let currentNetworkId = 'network-1';
        let currentNetworkTypes = {};
        let currentL3TopoAttrs = undefined;
        let currentL2TopoAttrs = undefined;
        let allNetworks = [{ networkId: 'network-1', nodes: [], links: [] }];
        let annotationsFile = { version: 1, networks: {} };
        let selectedVlanId = '';
        let activePropertyTab = 'physical';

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
                        'shape': 'roundrectangle',
                        'width': 'label',
                        'height': 'label',
                        'padding': '12px',
                        'font-size': '12px',
                        'text-wrap': 'wrap',
                        'text-max-width': '160px'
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
                        'width': 48,
                        'height': 48,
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
                        'width': 2.5,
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
                    selector: 'edge[sourceTpLabel]',
                    style: {
                        'source-label': 'data(sourceTpLabel)',
                        'source-text-offset': 'data(sourceTpLabelOffset)',
                        'source-text-rotation': 'none',
                        'font-size': 9,
                        'color': '#f3f6f8',
                        'text-background-color': '#263744',
                        'text-background-opacity': 0.95,
                        'text-background-shape': 'round-rectangle',
                        'text-background-padding': '3px',
                        'text-border-color': '#718896',
                        'text-border-width': 1,
                        'text-border-opacity': 1,
                        'text-wrap': 'none'
                    }
                },
                {
                    selector: 'edge[targetTpLabel]',
                    style: {
                        'target-label': 'data(targetTpLabel)',
                        'target-text-offset': 'data(targetTpLabelOffset)',
                        'target-text-rotation': 'none',
                        'font-size': 9,
                        'color': '#f3f6f8',
                        'text-background-color': '#263744',
                        'text-background-opacity': 0.95,
                        'text-background-shape': 'round-rectangle',
                        'text-background-padding': '3px',
                        'text-border-color': '#718896',
                        'text-border-width': 1,
                        'text-border-opacity': 1,
                        'text-wrap': 'none'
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
                        'width': 4,
                        'z-index': 10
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
        cy.on('tapstart', 'node', (evt) => {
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
        cy.on('tap', 'node', (evt) => {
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
        cy.on('tap', 'node, edge', (evt) => {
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
                return [{ id: `${nodeId}-tp1`, supportingTps: [] }];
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

        function computeNodeLabel(id, l2Attrs, l3Attrs, tps) {
            const tags = [];
            const hasL2 =
                hasNonEmptyAttrs(l2Attrs) ||
                (Array.isArray(tps) && tps.some((tp) => hasNonEmptyAttrs(tp.l2Attributes)));
            const hasL3 =
                hasNonEmptyAttrs(l3Attrs) ||
                (Array.isArray(tps) && tps.some((tp) => hasNonEmptyAttrs(tp.l3Attributes)));
            if (hasL2) {
                tags.push('L2');
            }
            if (hasL3) {
                tags.push('L3');
            }
            return tags.length > 0 ? `${id}\n[${tags.join('·')}]` : id;
        }

        function computeEdgeLabel(id, l2Attrs, l3Attrs) {
            const tags = [];
            if (hasNonEmptyAttrs(l2Attrs)) {
                tags.push('L2');
            }
            if (hasNonEmptyAttrs(l3Attrs)) {
                tags.push('L3');
            }
            return tags.length > 0 ? `${id}\n[${tags.join('·')}]` : id;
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
                allNetworks[currentNetworkIndex] = { networkId: currentNetworkId, nodes: [], links: [] };
            }
            allNetworks[currentNetworkIndex] = {
                networkId: currentNetworkId,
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
                opt.textContent = net.networkId || `network-${idx + 1}`;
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
            const membership = vlanId !== undefined ? `VLAN ${vlanId}` : isTrunk ? 'T' : '';
            return membership ? `${tpId} · ${membership}` : tpId;
        }

        function refreshLinkTerminationPointLabels() {
            cy.edges().forEach((edge) => {
                const sourceLabel = getTerminationPointLabel(
                    edge.data('source'),
                    edge.data('sourceTp')
                );
                const targetLabel = getTerminationPointLabel(
                    edge.data('target'),
                    edge.data('targetTp')
                );
                if (sourceLabel) {
                    edge.data('sourceTpLabel', sourceLabel);
                    edge.data('sourceTpLabelOffset', Math.min(sourceLabel.length * 2.6 + 8, 80));
                } else {
                    edge.removeData('sourceTpLabel sourceTpLabelOffset');
                }
                if (targetLabel) {
                    edge.data('targetTpLabel', targetLabel);
                    edge.data('targetTpLabelOffset', Math.min(targetLabel.length * 2.6 + 8, 80));
                } else {
                    edge.removeData('targetTpLabel targetTpLabelOffset');
                }
            });
        }

        function renderVlanSelect() {
            const vlanIds = new Set();
            cy.nodes().forEach((node) => {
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
                { nodeId: edge.data('source'), tpId: edge.data('sourceTp') },
                { nodeId: edge.data('target'), tpId: edge.data('targetTp') }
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

            cy.nodes().forEach((node) => {
                node.addClass(nodeHasVlan(node, selectedVlanId) ? 'vlan-member' : 'vlan-dim');
            });
            cy.edges().forEach((edge) => {
                edge.addClass(linkHasVlanPort(edge, selectedVlanId) ? 'vlan-member' : 'vlan-dim');
            });
        }

        // --- Visual Annotations (.annote.json) Helpers ---

        /** Sets a Cytoscape data field or removes it when cleared so conditional selectors fall back to defaults. */
        function setOrRemoveData(ele, key, value) {
            if (value !== undefined && value !== null && value !== '') {
                ele.data(key, value);
            } else {
                ele.removeData(key);
            }
        }

        function getNetAnnotations(netId, create = false) {
            if (!annotationsFile || typeof annotationsFile !== 'object') {
                annotationsFile = { version: 1, networks: {} };
            }
            if (!annotationsFile.networks || typeof annotationsFile.networks !== 'object') {
                annotationsFile.networks = {};
            }
            if (!annotationsFile.networks[netId]) {
                if (!create) {
                    return null;
                }
                annotationsFile.networks[netId] = {};
            }
            return annotationsFile.networks[netId];
        }

        function getNodeAnnotation(nodeId) {
            return getNetAnnotations(currentNetworkId)?.nodes?.[nodeId] ?? {};
        }

        function getLinkAnnotation(linkId) {
            return getNetAnnotations(currentNetworkId)?.links?.[linkId] ?? {};
        }

        function isValidNodePosition(position) {
            return (
                position &&
                Number.isFinite(position.x) &&
                Number.isFinite(position.y)
            );
        }

        function setNodeAnnotation(nodeId, ann) {
            const netAnn = getNetAnnotations(currentNetworkId, true);
            netAnn.nodes = netAnn.nodes || {};
            const cleaned = {};
            if (ann.color) {
                cleaned.color = ann.color;
            }
            if (ann.shape) {
                cleaned.shape = ann.shape;
            }
            if (ann.icon && Object.prototype.hasOwnProperty.call(NODE_ICONS, ann.icon)) {
                cleaned.icon = ann.icon;
            }
            if (NODE_LABEL_LAYOUTS.some((layout) => layout.value === ann.labelPosition)) {
                cleaned.labelPosition = ann.labelPosition;
            }
            const position = ann.position ?? getNodeAnnotation(nodeId).position;
            if (isValidNodePosition(position)) {
                cleaned.position = { x: position.x, y: position.y };
            }
            if (Object.keys(cleaned).length > 0) {
                netAnn.nodes[nodeId] = cleaned;
            } else {
                delete netAnn.nodes[nodeId];
            }
        }

        function setLinkAnnotation(linkId, ann) {
            const netAnn = getNetAnnotations(currentNetworkId, true);
            netAnn.links = netAnn.links || {};
            const cleaned = {};
            if (ann.color) {
                cleaned.color = ann.color;
            }
            if (ann.lineStyle) {
                cleaned.lineStyle = ann.lineStyle;
            }
            if (ann.curveStyle) {
                cleaned.curveStyle = ann.curveStyle;
            }
            if (typeof ann.width === 'number' && Number.isFinite(ann.width) && ann.width > 0) {
                cleaned.width = ann.width;
            }
            if (Object.keys(cleaned).length > 0) {
                netAnn.links[linkId] = cleaned;
            } else {
                delete netAnn.links[linkId];
            }
        }

        function moveNodeAnnotation(oldId, newId) {
            const netAnn = getNetAnnotations(currentNetworkId);
            if (!netAnn?.nodes?.[oldId]) {
                return false;
            }
            netAnn.nodes[newId] = netAnn.nodes[oldId];
            delete netAnn.nodes[oldId];
            return true;
        }

        function moveLinkAnnotation(oldId, newId) {
            const netAnn = getNetAnnotations(currentNetworkId);
            if (!netAnn?.links?.[oldId]) {
                return false;
            }
            netAnn.links[newId] = netAnn.links[oldId];
            delete netAnn.links[oldId];
            return true;
        }

        /** Removes annotation entries for nodes/links no longer present in the active network. */
        function pruneNetworkAnnotations() {
            const netAnn = getNetAnnotations(currentNetworkId);
            if (!netAnn) {
                return;
            }
            const nodeIds = new Set(cy.nodes().map((n) => n.id()));
            const linkIds = new Set(cy.edges().map((e) => e.id()));
            if (netAnn.nodes) {
                for (const id of Object.keys(netAnn.nodes)) {
                    if (!nodeIds.has(id)) {
                        delete netAnn.nodes[id];
                    }
                }
            }
            if (netAnn.links) {
                for (const id of Object.keys(netAnn.links)) {
                    if (!linkIds.has(id)) {
                        delete netAnn.links[id];
                    }
                }
            }
        }

        /** Applies stored visual overrides from `annotationsFile` onto Cytoscape elements. */
        function applyAnnotationsToGraph() {
            cy.nodes().forEach((n) => {
                const ann = getNodeAnnotation(n.id());
                setOrRemoveData(n, 'customColor', ann.color);
                setOrRemoveData(n, 'customShape', ann.shape);
                setOrRemoveData(n, 'customIcon', ann.icon);
                setOrRemoveData(n, 'iconImage', getNodeIconDataUri(ann.icon));
                const labelLayout = getNodeLabelLayout(ann.labelPosition);
                n.data('labelValign', labelLayout.valign);
                n.data('labelHalign', labelLayout.halign);
                n.data('labelMarginX', labelLayout.marginX);
                n.data('labelMarginY', labelLayout.marginY);
            });
            cy.edges().forEach((e) => {
                const ann = getLinkAnnotation(e.id());
                setOrRemoveData(e, 'customColor', ann.color);
                setOrRemoveData(e, 'customLineStyle', ann.lineStyle);
                setOrRemoveData(e, 'customCurveStyle', ann.curveStyle);
                setOrRemoveData(e, 'customWidth', ann.width);
            });
        }

        function applyNodePositionsFromAnnotations() {
            cy.nodes().forEach((node) => {
                const position = getNodeAnnotation(node.id()).position;
                if (isValidNodePosition(position)) {
                    node.position({ x: position.x, y: position.y });
                }
            });
        }

        /** Sends the current annotation state to the extension host to save `.annote.json`. */
        function emitAnnotationsUpdate() {
            vscode.postMessage({
                type: 'updateAnnotations',
                payload: annotationsFile
            });
        }

        function saveNodePositions() {
            let changed = false;
            cy.nodes().forEach((node) => {
                const position = node.position();
                const existing = getNodeAnnotation(node.id()).position;
                if (
                    !isValidNodePosition(existing) ||
                    existing.x !== position.x ||
                    existing.y !== position.y
                ) {
                    setNodeAnnotation(node.id(), {
                        ...getNodeAnnotation(node.id()),
                        position: { x: position.x, y: position.y }
                    });
                    changed = true;
                }
            });
            if (changed) {
                emitAnnotationsUpdate();
            }
        }

        /**
         * Serializes the current Cytoscape graph back to the extension host so the YAML file
         * (and optionally `.annote.json`) is updated immediately.
         */
        function emitTopologyUpdate(includeAnnotations = false) {
            renderVlanSelect();
            refreshLinkTerminationPointLabels();
            const nodes = cy.nodes().map((n) => {
                const tps = normalizeNodeTps(n.id(), n.data('tps'));
                const supportingNodes = Array.isArray(n.data('supportingNodes'))
                    ? n.data('supportingNodes')
                    : [];
                return {
                    id: n.id(),
                    tps,
                    supportingNodes,
                    l3Attributes: n.data('l3Attributes'),
                    l2Attributes: n.data('l2Attributes'),
                    extra: n.data('extra')
                };
            });

            const links = cy.edges().map((e) => ({
                id: e.id(),
                source: e.data('source'),
                target: e.data('target'),
                sourceTp: e.data('sourceTp') ?? '',
                targetTp: e.data('targetTp') ?? '',
                supportingLinks: Array.isArray(e.data('supportingLinks'))
                    ? e.data('supportingLinks')
                    : [],
                l3Attributes: e.data('l3Attributes'),
                l2Attributes: e.data('l2Attributes'),
                extra: e.data('extra')
            }));

            syncLocalNetworkSummary(nodes, links);

            const payload = {
                networkIndex: currentNetworkIndex,
                networkId: currentNetworkId,
                networkTypes: currentNetworkTypes,
                l3TopologyAttributes: currentL3TopoAttrs,
                l2TopologyAttributes: currentL2TopoAttrs,
                nodes,
                links
            };
            if (includeAnnotations) {
                payload.annotations = annotationsFile;
            }

            vscode.postMessage({
                type: 'updateTopology',
                payload
            });
        }

        function runLayout() {
            cy.layout({ name: 'cose', animate: true, animationDuration: 250 }).run();
        }

        cy.on('free', 'node', saveNodePositions);
        cy.on('layoutstop', saveNodePositions);

        // --- Context Menu ---
        /** Closes and clears the floating right-click context menu. */
        function hideContextMenu() {
            contextMenu.classList.remove('visible');
            contextMenu.innerHTML = '';
        }

        function addMenuItem(label, onClick, isDanger = false) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = isDanger ? 'context-menu-item danger' : 'context-menu-item';
            btn.textContent = label;
            btn.addEventListener('click', () => {
                hideContextMenu();
                onClick();
            });
            contextMenu.appendChild(btn);
        }

        /**
         * Positions and displays the custom context menu, clamping coordinates so it stays
         * inside the webview viewport.
         */
        function showContextMenu(clientX, clientY, headerText, builder) {
            contextMenu.innerHTML = '';
            const header = document.createElement('div');
            header.className = 'context-menu-header';
            header.textContent = headerText;
            contextMenu.appendChild(header);

            builder();

            contextMenu.classList.add('visible');
            const rect = contextMenu.getBoundingClientRect();
            const left = Math.min(clientX, window.innerWidth - rect.width - 8);
            const top = Math.min(clientY, window.innerHeight - rect.height - 8);
            contextMenu.style.left = `${Math.max(4, left)}px`;
            contextMenu.style.top = `${Math.max(4, top)}px`;
        }

        cy.on('cxttap', 'node', (evt) => {
            const node = evt.target;
            cy.elements().unselect();
            node.select();
            const orig = evt.originalEvent;
            showContextMenu(orig.clientX, orig.clientY, `Nœud : ${node.id()}`, () => {
                addMenuItem('Renommer le nœud…', () => openRenameModal('node', node.id()));
                addMenuItem('Attributs L2 / L3 (RFC 8944 / 8346)…', () => openNodeL2L3Modal(node.id()));
                addMenuItem('Apparence (couleur / forme)…', () => openNodeAppearanceModal(node.id()));
                addMenuItem('Gérer les dépendances…', () => openNodeDependenciesModal(node.id()));
                const sep = document.createElement('div');
                sep.className = 'context-menu-separator';
                contextMenu.appendChild(sep);
                addMenuItem(
                    'Supprimer le nœud',
                    () => {
                        node.remove();
                        pruneNetworkAnnotations();
                        emitTopologyUpdate(true);
                    },
                    true
                );
            });
        });

        cy.on('cxttap', 'edge', (evt) => {
            const edge = evt.target;
            cy.elements().unselect();
            edge.select();
            const orig = evt.originalEvent;
            showContextMenu(orig.clientX, orig.clientY, `Lien : ${edge.id()}`, () => {
                addMenuItem('Renommer le lien…', () => openRenameModal('edge', edge.id()));
                addMenuItem('Attributs L2 / L3 (RFC 8944 / 8346)…', () => openLinkL2L3Modal(edge.id()));
                addMenuItem('Apparence (couleur / forme)…', () => openLinkAppearanceModal(edge.id()));
                addMenuItem('Gérer les dépendances…', () => openLinkDependenciesModal(edge.id()));
                const sep = document.createElement('div');
                sep.className = 'context-menu-separator';
                contextMenu.appendChild(sep);
                addMenuItem(
                    'Supprimer le lien',
                    () => {
                        edge.remove();
                        pruneNetworkAnnotations();
                        emitTopologyUpdate(true);
                    },
                    true
                );
            });
        });

        cy.on('tap pan zoom', hideContextMenu);
        document.addEventListener('click', (e) => {
            if (!contextMenu.contains(e.target)) {
                hideContextMenu();
            }
        });

        // --- Modal Helpers ---
        /** Closes the active modal dialog and clears its dynamic DOM content. */
        function closeModal() {
            modalOverlay.classList.remove('visible');
            modalBody.innerHTML = '';
            modalFooter.innerHTML = '';
        }

        document.getElementById('modalCloseBtn').addEventListener('click', closeModal);
        modalOverlay.addEventListener('click', (e) => {
            if (e.target === modalOverlay) {
                closeModal();
            }
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                hideContextMenu();
                if (modalOverlay.classList.contains('visible')) {
                    closeModal();
                }
            }
        });

        function openModal(title, renderFn) {
            hideContextMenu();
            modalTitle.textContent = title;
            modalBody.innerHTML = '';
            modalFooter.innerHTML = '';
            renderFn(modalBody, modalFooter);
            modalOverlay.classList.add('visible');
        }

        function makeButton(label, className, onClick) {
            const btn = document.createElement('button');
            btn.type = 'button';
            if (className) {
                btn.className = className;
            }
            btn.textContent = label;
            btn.addEventListener('click', onClick);
            return btn;
        }

        function createDatalist(id, values) {
            const dl = document.createElement('datalist');
            dl.id = id;
            values.forEach((v) => {
                const opt = document.createElement('option');
                opt.value = v;
                dl.appendChild(opt);
            });
            return dl;
        }

        function updateDatalistOptions(dl, values) {
            dl.innerHTML = '';
            values.forEach((v) => {
                const opt = document.createElement('option');
                opt.value = v;
                dl.appendChild(opt);
            });
        }

        // --- Rename Operations ---
        /**
         * Renames a node's `node-id` (`oldId` -> `newId`).
         * Cytoscape element IDs are immutable, so the node and its connected edges are
         * recreated at the same canvas position while updating intra-network references
         * and moving any `.annote.json` entry.
         */
        function renameNode(oldId, newId) {
            const oldNode = cy.getElementById(oldId);
            if (oldNode.length === 0 || oldId === newId) {
                return;
            }

            const pos = { ...oldNode.position() };
            const tps = normalizeNodeTps(oldId, oldNode.data('tps'));
            const supportingNodes = [...(oldNode.data('supportingNodes') || [])];
            const l3Attributes = oldNode.data('l3Attributes');
            const l2Attributes = oldNode.data('l2Attributes');
            const extra = oldNode.data('extra');

            const connectedEdges = oldNode.connectedEdges().map((e) => ({
                id: e.id(),
                source: e.data('source') === oldId ? newId : e.data('source'),
                target: e.data('target') === oldId ? newId : e.data('target'),
                sourceTp: e.data('sourceTp') ?? '',
                targetTp: e.data('targetTp') ?? '',
                supportingLinks: [...(e.data('supportingLinks') || [])],
                l3Attributes: e.data('l3Attributes'),
                l2Attributes: e.data('l2Attributes'),
                extra: e.data('extra')
            }));

            oldNode.remove();

            cy.add({
                group: 'nodes',
                position: pos,
                data: {
                    id: newId,
                    label: computeNodeLabel(newId, l2Attributes, l3Attributes, tps),
                    tps,
                    supportingNodes,
                    l3Attributes,
                    l2Attributes,
                    extra,
                    hasDependencies: computeNodeHasDeps(tps, supportingNodes)
                }
            });

            connectedEdges.forEach((edgeData) => {
                cy.add({
                    group: 'edges',
                    data: {
                        ...edgeData,
                        label: computeEdgeLabel(edgeData.id, edgeData.l2Attributes, edgeData.l3Attributes),
                        hasDependencies: edgeData.supportingLinks.length > 0
                    }
                });
            });

            // Update any intra-network supporting-node / supporting-termination-point references
            cy.nodes().forEach((n) => {
                let changed = false;
                const snList = (n.data('supportingNodes') || []).map((sn) => {
                    if (sn.networkRef === currentNetworkId && sn.nodeRef === oldId) {
                        changed = true;
                        return { ...sn, nodeRef: newId };
                    }
                    return sn;
                });
                const nTps = normalizeNodeTps(n.id(), n.data('tps')).map((tp) => ({
                    ...tp,
                    supportingTps: (tp.supportingTps || []).map((stp) => {
                        if (stp.networkRef === currentNetworkId && stp.nodeRef === oldId) {
                            changed = true;
                            return { ...stp, nodeRef: newId };
                        }
                        return stp;
                    })
                }));
                if (changed) {
                    n.data('supportingNodes', snList);
                    n.data('tps', nTps);
                    n.data('hasDependencies', computeNodeHasDeps(nTps, snList));
                }
            });

            const annMoved = moveNodeAnnotation(oldId, newId);
            applyAnnotationsToGraph();
            cy.getElementById(newId).select();
            emitTopologyUpdate(annMoved);
        }

        /**
         * Renames a link's `link-id` (`oldId` -> `newId`) by recreating the edge in Cytoscape
         * and updating intra-network `supporting-link` references plus `.annote.json`.
         */
        function renameEdge(oldId, newId) {
            const oldEdge = cy.getElementById(oldId);
            if (oldEdge.length === 0 || oldId === newId) {
                return;
            }

            const l3Attributes = oldEdge.data('l3Attributes');
            const l2Attributes = oldEdge.data('l2Attributes');
            const data = {
                id: newId,
                label: computeEdgeLabel(newId, l2Attributes, l3Attributes),
                source: oldEdge.data('source'),
                target: oldEdge.data('target'),
                sourceTp: oldEdge.data('sourceTp') ?? '',
                targetTp: oldEdge.data('targetTp') ?? '',
                supportingLinks: [...(oldEdge.data('supportingLinks') || [])],
                l3Attributes,
                l2Attributes,
                extra: oldEdge.data('extra')
            };

            oldEdge.remove();
            cy.add({
                group: 'edges',
                data: {
                    ...data,
                    hasDependencies: data.supportingLinks.length > 0
                }
            });

            // Update any intra-network supporting-link references
            cy.edges().forEach((e) => {
                const slList = e.data('supportingLinks') || [];
                let changed = false;
                const nextSl = slList.map((sl) => {
                    if (sl.networkRef === currentNetworkId && sl.linkRef === oldId) {
                        changed = true;
                        return { ...sl, linkRef: newId };
                    }
                    return sl;
                });
                if (changed) {
                    e.data('supportingLinks', nextSl);
                    e.data('hasDependencies', nextSl.length > 0);
                }
            });

            const annMoved = moveLinkAnnotation(oldId, newId);
            applyAnnotationsToGraph();
            cy.getElementById(newId).select();
            emitTopologyUpdate(annMoved);
        }

        /** Opens a modal prompt to rename a node/link or create a new network layer. */
        function openRenameModal(kind, currentId) {
            const title =
                kind === 'node'
                    ? `Renommer le nœud « ${currentId} »`
                    : kind === 'edge'
                      ? `Renommer le lien « ${currentId} »`
                      : 'Ajouter un réseau RFC 8345';

            openModal(title, (body, footer) => {
                const row = document.createElement('div');
                row.className = 'field-row';
                const label = document.createElement('label');
                label.textContent =
                    kind === 'node' ? 'node-id :' : kind === 'edge' ? 'link-id :' : 'network-id :';
                const input = document.createElement('input');
                input.type = 'text';
                input.value = currentId;

                const err = document.createElement('div');
                err.className = 'inline-error';

                row.appendChild(label);
                row.appendChild(input);
                body.appendChild(row);
                body.appendChild(err);

                const submit = () => {
                    const nextId = input.value.trim();
                    if (!nextId) {
                        err.textContent = "L'identifiant ne peut pas être vide.";
                        err.classList.add('visible');
                        return;
                    }
                    if (kind === 'network') {
                        if (allNetworks.some((n) => n.networkId === nextId)) {
                            err.textContent = `Le réseau « ${nextId} » existe déjà.`;
                            err.classList.add('visible');
                            return;
                        }
                        closeModal();
                        vscode.postMessage({ type: 'addNetwork', networkId: nextId });
                        return;
                    }
                    if (nextId !== currentId && cy.getElementById(nextId).length > 0) {
                        err.textContent = `L'identifiant « ${nextId} » est déjà utilisé.`;
                        err.classList.add('visible');
                        return;
                    }
                    closeModal();
                    if (kind === 'node') {
                        renameNode(currentId, nextId);
                    } else {
                        renameEdge(currentId, nextId);
                    }
                };

                input.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        submit();
                    }
                });

                footer.appendChild(makeButton('Annuler', 'secondary', closeModal));
                footer.appendChild(makeButton('Enregistrer', '', submit));
                setTimeout(() => {
                    input.focus();
                    input.select();
                }, 0);
            });
        }

        // --- Appearance Modals (.annote.json) ---
        // Note: window.prompt/alert/confirm are blocked in VS Code webviews, so all dialogs are HTML modals.
        const COLOR_SWATCHES = [
            '#0e639c',
            '#4ec9b0',
            '#2e7d32',
            '#d97706',
            '#c62828',
            '#6a1b9a',
            '#00838f',
            '#546e7a'
        ];

        const NODE_SHAPES = [
            { value: '', label: 'Par défaut (rectangle arrondi)' },
            { value: 'roundrectangle', label: 'Rectangle arrondi' },
            { value: 'rectangle', label: 'Rectangle' },
            { value: 'ellipse', label: 'Cercle / Ellipse' },
            { value: 'diamond', label: 'Losange' },
            { value: 'hexagon', label: 'Hexagone' },
            { value: 'triangle', label: 'Triangle' },
            { value: 'pentagon', label: 'Pentagone' },
            { value: 'octagon', label: 'Octogone' },
            { value: 'star', label: 'Étoile' }
        ];

        const NODE_LABEL_LAYOUTS = [
            {
                value: 'center',
                label: 'Centre (dans le nœud)',
                valign: 'center',
                halign: 'center',
                marginX: 0,
                marginY: 0
            },
            { value: 'top', label: 'Au-dessus', valign: 'top', halign: 'center', marginX: 0, marginY: -10 },
            { value: 'bottom', label: 'En dessous', valign: 'bottom', halign: 'center', marginX: 0, marginY: 10 },
            { value: 'left', label: 'À gauche', valign: 'center', halign: 'left', marginX: -10, marginY: 0 },
            { value: 'right', label: 'À droite', valign: 'center', halign: 'right', marginX: 10, marginY: 0 },
            {
                value: 'top-left',
                label: 'En haut à gauche',
                valign: 'top',
                halign: 'left',
                marginX: -10,
                marginY: -10
            },
            {
                value: 'top-right',
                label: 'En haut à droite',
                valign: 'top',
                halign: 'right',
                marginX: 10,
                marginY: -10
            },
            {
                value: 'bottom-left',
                label: 'En bas à gauche',
                valign: 'bottom',
                halign: 'left',
                marginX: -10,
                marginY: 10
            },
            {
                value: 'bottom-right',
                label: 'En bas à droite',
                valign: 'bottom',
                halign: 'right',
                marginX: 10,
                marginY: 10
            }
        ];

        const NODE_ICON_OPTIONS = Object.entries(NODE_ICONS).map(([value, icon]) => ({
            value,
            label: icon.label
        }));

        function getNodeIconDataUri(iconId) {
            const icon = NODE_ICONS[iconId];
            return icon?.src;
        }

        function getNodeLabelLayout(position) {
            return (
                NODE_LABEL_LAYOUTS.find((layout) => layout.value === position) ||
                NODE_LABEL_LAYOUTS[0]
            );
        }

        function buildAppearanceSelectRow(labelText, select) {
            const row = document.createElement('div');
            row.className = 'field-row';
            const label = document.createElement('label');
            label.textContent = labelText;
            row.append(label, select);
            return row;
        }

        function buildNodeIconSelect(value, allowUnchanged = false) {
            const select = document.createElement('select');
            if (allowUnchanged) {
                const unchanged = document.createElement('option');
                unchanged.value = '__unchanged__';
                unchanged.textContent = 'Ne pas modifier';
                select.appendChild(unchanged);
            }
            const none = document.createElement('option');
            none.value = '';
            none.textContent = 'Aucune icône (forme)';
            select.appendChild(none);
            NODE_ICON_OPTIONS.forEach((icon) => {
                const option = document.createElement('option');
                option.value = icon.value;
                option.textContent = icon.label;
                select.appendChild(option);
            });
            select.value = value;
            return select;
        }

        function buildNodeLabelPositionSelect(value, allowUnchanged = false) {
            const select = document.createElement('select');
            if (allowUnchanged) {
                const unchanged = document.createElement('option');
                unchanged.value = '__unchanged__';
                unchanged.textContent = 'Ne pas modifier';
                select.appendChild(unchanged);
            }
            NODE_LABEL_LAYOUTS.forEach((layout) => {
                const option = document.createElement('option');
                option.value = layout.value;
                option.textContent = layout.label;
                select.appendChild(option);
            });
            select.value = value;
            return select;
        }

        function buildColorControl(initialColor, defaultHex, onChange) {
            const container = document.createElement('div');
            container.style.display = 'flex';
            container.style.flexDirection = 'column';
            container.style.gap = '6px';

            const row = document.createElement('div');
            row.className = 'field-row';
            const label = document.createElement('label');
            label.textContent = 'Couleur :';
            const picker = document.createElement('input');
            picker.type = 'color';
            picker.value = initialColor || defaultHex;
            const hexLabel = document.createElement('span');
            hexLabel.textContent = initialColor ? initialColor : `Par défaut (${defaultHex})`;

            picker.addEventListener('input', () => {
                hexLabel.textContent = picker.value;
                onChange(picker.value);
            });

            const clearColorBtn = makeButton('Défaut', 'secondary small', () => {
                picker.value = defaultHex;
                hexLabel.textContent = `Par défaut (${defaultHex})`;
                onChange('');
            });

            row.append(label, picker, hexLabel, clearColorBtn);

            const swatches = document.createElement('div');
            swatches.className = 'swatch-row';
            COLOR_SWATCHES.forEach((hex) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'swatch';
                btn.style.backgroundColor = hex;
                btn.title = hex;
                btn.addEventListener('click', () => {
                    picker.value = hex;
                    hexLabel.textContent = hex;
                    onChange(hex);
                });
                swatches.appendChild(btn);
            });

            container.append(row, swatches);
            return container;
        }

        /** Opens the modal to edit a node's background color and shape in `.annote.json`. */
        function openNodeAppearanceModal(nodeId) {
            const node = cy.getElementById(nodeId);
            if (node.length === 0) {
                return;
            }
            const existing = getNodeAnnotation(nodeId);
            let draftColor = existing.color ?? '';
            let draftShape = existing.shape ?? '';
            let draftIcon = existing.icon ?? '';
            let draftLabelPosition = existing.labelPosition ?? 'center';

            openModal(`Apparence du nœud « ${nodeId} »`, (body, footer) => {
                const sec = document.createElement('div');
                sec.className = 'section';

                const colorCtrl = buildColorControl(draftColor, '#0e639c', (val) => {
                    draftColor = val;
                });

                const shapeRow = document.createElement('div');
                shapeRow.className = 'field-row';
                const shapeLabel = document.createElement('label');
                shapeLabel.textContent = 'Forme :';
                const shapeSel = document.createElement('select');
                NODE_SHAPES.forEach((s) => {
                    const opt = document.createElement('option');
                    opt.value = s.value;
                    opt.textContent = s.label;
                    if (s.value === draftShape) {
                        opt.selected = true;
                    }
                    shapeSel.appendChild(opt);
                });
                shapeSel.addEventListener('change', () => {
                    draftShape = shapeSel.value;
                });
                shapeRow.append(shapeLabel, shapeSel);

                const iconSelect = buildNodeIconSelect(draftIcon);
                iconSelect.addEventListener('change', () => {
                    draftIcon = iconSelect.value;
                });
                const labelPositionSelect = buildNodeLabelPositionSelect(draftLabelPosition);
                labelPositionSelect.addEventListener('change', () => {
                    draftLabelPosition = labelPositionSelect.value;
                });

                const note = document.createElement('div');
                note.className = 'section-subtitle';
                note.textContent =
                    'La forme, l’icône et la position du nom sont enregistrées dans le fichier annexe .annote.json, sans modifier le fichier YAML RFC 8345.';

                sec.append(
                    colorCtrl,
                    shapeRow,
                    buildAppearanceSelectRow('Icône :', iconSelect),
                    buildAppearanceSelectRow('Position du nom :', labelPositionSelect),
                    note
                );
                body.appendChild(sec);

                footer.appendChild(
                    makeButton('Réinitialiser', 'secondary', () => {
                        setNodeAnnotation(nodeId, {});
                        applyAnnotationsToGraph();
                        closeModal();
                        emitAnnotationsUpdate();
                    })
                );
                footer.appendChild(makeButton('Annuler', 'secondary', closeModal));
                footer.appendChild(
                    makeButton('Enregistrer', '', () => {
                        setNodeAnnotation(nodeId, {
                            color: draftColor || undefined,
                            shape: draftShape || undefined,
                            icon: draftIcon || undefined,
                            labelPosition:
                                draftLabelPosition === 'center' ? undefined : draftLabelPosition
                        });
                        applyAnnotationsToGraph();
                        closeModal();
                        emitAnnotationsUpdate();
                    })
                );
            });
        }

        function getSelectedNodesForBulkAction() {
            const selectedNodes = cy.nodes(':selected');
            if (selectedNodes.length === 0) {
                vscode.postMessage({
                    type: 'notifyError',
                    message: 'Sélectionnez au moins un nœud.'
                });
                return null;
            }
            return selectedNodes;
        }

        function openBulkNodeAppearanceModal() {
            const selectedNodes = getSelectedNodesForBulkAction();
            if (!selectedNodes) {
                return;
            }

            let draftColor = '';
            let colorWasChanged = false;
            let draftShape;
            let shapeWasChanged = false;
            let draftIcon = '__unchanged__';
            let iconWasChanged = false;
            let draftLabelPosition = '__unchanged__';
            let labelPositionWasChanged = false;
            openModal(`Apparence de ${selectedNodes.length} nœud(s)`, (body, footer) => {
                const sec = document.createElement('div');
                sec.className = 'section';
                sec.appendChild(
                    buildColorControl(draftColor, '#0e639c', (value) => {
                        draftColor = value;
                        colorWasChanged = true;
                    })
                );
                const shapeRow = document.createElement('div');
                shapeRow.className = 'field-row';
                const shapeLabel = document.createElement('label');
                shapeLabel.textContent = 'Forme :';
                const shapeSelect = document.createElement('select');
                const unchangedOption = document.createElement('option');
                unchangedOption.value = '__unchanged__';
                unchangedOption.textContent = 'Ne pas modifier';
                unchangedOption.selected = true;
                shapeSelect.appendChild(unchangedOption);
                NODE_SHAPES.forEach((shape) => {
                    const option = document.createElement('option');
                    option.value = shape.value;
                    option.textContent = shape.label;
                    shapeSelect.appendChild(option);
                });
                shapeSelect.addEventListener('change', () => {
                    draftShape = shapeSelect.value;
                    shapeWasChanged = true;
                });
                shapeRow.append(shapeLabel, shapeSelect);
                sec.appendChild(shapeRow);

                const iconSelect = buildNodeIconSelect(draftIcon, true);
                iconSelect.addEventListener('change', () => {
                    draftIcon = iconSelect.value;
                    iconWasChanged = true;
                });
                sec.appendChild(buildAppearanceSelectRow('Icône :', iconSelect));

                const labelPositionSelect = buildNodeLabelPositionSelect(
                    draftLabelPosition,
                    true
                );
                labelPositionSelect.addEventListener('change', () => {
                    draftLabelPosition = labelPositionSelect.value;
                    labelPositionWasChanged = true;
                });
                sec.appendChild(buildAppearanceSelectRow('Position du nom :', labelPositionSelect));

                const note = document.createElement('div');
                note.className = 'section-subtitle';
                note.textContent =
                    'Les modifications sont enregistrées dans le fichier annexe .annote.json. « Défaut » retire la personnalisation correspondante des nœuds sélectionnés.';
                sec.appendChild(note);
                body.appendChild(sec);

                footer.appendChild(makeButton('Annuler', 'secondary', closeModal));
                footer.appendChild(
                    makeButton('Appliquer', '', () => {
                        selectedNodes.forEach((node) => {
                            const existing = getNodeAnnotation(node.id());
                            setNodeAnnotation(node.id(), {
                                color: colorWasChanged ? draftColor || undefined : existing.color,
                                shape: shapeWasChanged ? draftShape || undefined : existing.shape,
                                icon: iconWasChanged ? draftIcon || undefined : existing.icon,
                                labelPosition: labelPositionWasChanged
                                    ? draftLabelPosition === 'center'
                                        ? undefined
                                        : draftLabelPosition
                                    : existing.labelPosition
                            });
                        });
                        applyAnnotationsToGraph();
                        closeModal();
                        emitAnnotationsUpdate();
                    })
                );
            });
        }

        function openBulkNodeAttributesModal() {
            const selectedNodes = getSelectedNodesForBulkAction();
            if (!selectedNodes) {
                return;
            }

            openModal(`Attributs RFC de ${selectedNodes.length} nœud(s)`, (body, footer) => {
                const note = document.createElement('div');
                note.className = 'section-subtitle';
                note.textContent =
                    'Cochez les champs à appliquer. Les champs non cochés restent inchangés ; les points de terminaison et préfixes ne sont pas modifiés.';
                body.appendChild(note);

                const l3Sec = document.createElement('div');
                l3Sec.className = 'section';
                const l3Title = document.createElement('div');
                l3Title.className = 'section-title';
                l3Title.textContent = 'RFC 8346 — l3-node-attributes';
                l3Sec.appendChild(l3Title);

                const l2Sec = document.createElement('div');
                l2Sec.className = 'section';
                const l2Title = document.createElement('div');
                l2Title.className = 'section-title';
                l2Title.textContent = 'RFC 8944 — l2-node-attributes';
                l2Sec.appendChild(l2Title);

                const fields = [];
                const addBulkField = (section, labelText, target, property, kind, placeholder) => {
                    const row = document.createElement('div');
                    row.className = 'bulk-field-row';
                    const label = document.createElement('label');
                    label.textContent = labelText;
                    const apply = document.createElement('input');
                    apply.type = 'checkbox';
                    apply.setAttribute('aria-label', `Appliquer ${labelText}`);
                    const input = document.createElement('input');
                    input.type = 'text';
                    input.placeholder = placeholder;
                    input.disabled = true;
                    apply.addEventListener('change', () => {
                        input.disabled = !apply.checked;
                        saveButton.disabled = !fields.some((field) => field.apply.checked);
                    });
                    row.append(label, apply, input);
                    section.appendChild(row);
                    const field = { apply, input, target, property, kind };
                    fields.push(field);
                    return field;
                };

                addBulkField(l3Sec, 'name :', 'l3', 'name', 'string', 'Nom DNS / hôte');
                addBulkField(
                    l3Sec,
                    'router-id :',
                    'l3',
                    'routerId',
                    'list',
                    'Adresses séparées par des virgules'
                );
                addBulkField(
                    l3Sec,
                    'flag :',
                    'l3',
                    'flag',
                    'list',
                    'Drapeaux séparés par des virgules'
                );
                addBulkField(l2Sec, 'name :', 'l2', 'name', 'string', 'Nom du nœud L2');
                addBulkField(l2Sec, 'flags :', 'l2', 'flags', 'list', 'Drapeaux séparés par des virgules');
                addBulkField(
                    l2Sec,
                    'bridge-id :',
                    'l2',
                    'bridgeId',
                    'list',
                    'Identifiants séparés par des virgules'
                );
                addBulkField(
                    l2Sec,
                    'mgmt-address :',
                    'l2',
                    'managementAddress',
                    'list',
                    'Adresses séparées par des virgules'
                );
                addBulkField(l2Sec, 'mgmt-mac :', 'l2', 'managementMac', 'string', 'Adresse MAC');
                addBulkField(l2Sec, 'mgmt-vlan :', 'l2', 'managementVlan', 'string', 'VLAN de gestion');
                body.append(l3Sec, l2Sec);

                const saveButton = makeButton('Appliquer', '', () => {
                    selectedNodes.forEach((node) => {
                        const nextL3 = { ...(node.data('l3Attributes') || {}) };
                        const nextL2 = { ...(node.data('l2Attributes') || {}) };
                        fields.forEach((field) => {
                            if (!field.apply.checked) {
                                return;
                            }
                            const value =
                                field.kind === 'list'
                                    ? parseCommaStrings(field.input.value)
                                    : parseOptionalString(field.input.value);
                            if (field.target === 'l3') {
                                nextL3[field.property] = value;
                            } else {
                                nextL2[field.property] = value;
                            }
                        });
                        const tps = normalizeNodeTps(node.id(), node.data('tps'));
                        node.data('l3Attributes', nextL3);
                        node.data('l2Attributes', nextL2);
                        node.data('label', computeNodeLabel(node.id(), nextL2, nextL3, tps));
                    });
                    closeModal();
                    emitTopologyUpdate();
                });
                saveButton.disabled = true;
                footer.append(makeButton('Annuler', 'secondary', closeModal), saveButton);
            });
        }

        /** Opens the modal to edit a link's color, stroke style, curve shape, and width in `.annote.json`. */
        function openLinkAppearanceModal(edgeId) {
            const edge = cy.getElementById(edgeId);
            if (edge.length === 0) {
                return;
            }
            const existing = getLinkAnnotation(edgeId);
            let draftColor = existing.color ?? '';
            let draftLineStyle = existing.lineStyle ?? '';
            let draftCurveStyle = existing.curveStyle ?? '';
            let draftWidth = existing.width ? String(existing.width) : '';

            openModal(`Apparence du lien « ${edgeId} »`, (body, footer) => {
                const sec = document.createElement('div');
                sec.className = 'section';

                const colorCtrl = buildColorControl(draftColor, '#4ec9b0', (val) => {
                    draftColor = val;
                });

                const styleRow = document.createElement('div');
                styleRow.className = 'field-row';
                const styleLabel = document.createElement('label');
                styleLabel.textContent = 'Style de trait :';
                const styleSel = document.createElement('select');
                [
                    { value: '', label: 'Par défaut' },
                    { value: 'solid', label: 'Trait plein (solid)' },
                    { value: 'dashed', label: 'Tirets (dashed)' },
                    { value: 'dotted', label: 'Pointillés (dotted)' }
                ].forEach((optData) => {
                    const opt = document.createElement('option');
                    opt.value = optData.value;
                    opt.textContent = optData.label;
                    if (optData.value === draftLineStyle) {
                        opt.selected = true;
                    }
                    styleSel.appendChild(opt);
                });
                styleSel.addEventListener('change', () => {
                    draftLineStyle = styleSel.value;
                });
                styleRow.append(styleLabel, styleSel);

                const curveRow = document.createElement('div');
                curveRow.className = 'field-row';
                const curveLabel = document.createElement('label');
                curveLabel.textContent = 'Forme du tracé :';
                const curveSel = document.createElement('select');
                [
                    { value: '', label: 'Par défaut (courbe)' },
                    { value: 'bezier', label: 'Courbe (bezier)' },
                    { value: 'straight', label: 'Ligne droite (straight)' },
                    { value: 'taxi', label: 'Orthogonale (taxi)' }
                ].forEach((optData) => {
                    const opt = document.createElement('option');
                    opt.value = optData.value;
                    opt.textContent = optData.label;
                    if (optData.value === draftCurveStyle) {
                        opt.selected = true;
                    }
                    curveSel.appendChild(opt);
                });
                curveSel.addEventListener('change', () => {
                    draftCurveStyle = curveSel.value;
                });
                curveRow.append(curveLabel, curveSel);

                const widthRow = document.createElement('div');
                widthRow.className = 'field-row';
                const widthLabel = document.createElement('label');
                widthLabel.textContent = 'Épaisseur :';
                const widthInput = document.createElement('input');
                widthInput.type = 'number';
                widthInput.min = '1';
                widthInput.max = '10';
                widthInput.step = '0.5';
                widthInput.placeholder = '2.5 (par défaut)';
                widthInput.value = draftWidth;
                widthInput.addEventListener('input', () => {
                    draftWidth = widthInput.value.trim();
                });
                widthRow.append(widthLabel, widthInput);

                const note = document.createElement('div');
                note.className = 'section-subtitle';
                note.textContent =
                    'Enregistré dans le fichier annexe .annote.json sans modifier le fichier YAML RFC 8345.';

                sec.append(colorCtrl, styleRow, curveRow, widthRow, note);
                body.appendChild(sec);

                footer.appendChild(
                    makeButton('Réinitialiser', 'secondary', () => {
                        setLinkAnnotation(edgeId, {});
                        applyAnnotationsToGraph();
                        closeModal();
                        emitAnnotationsUpdate();
                    })
                );
                footer.appendChild(makeButton('Annuler', 'secondary', closeModal));
                footer.appendChild(
                    makeButton('Enregistrer', '', () => {
                        const parsedWidth = draftWidth ? Number(draftWidth) : undefined;
                        setLinkAnnotation(edgeId, {
                            color: draftColor || undefined,
                            lineStyle: draftLineStyle || undefined,
                            curveStyle: draftCurveStyle || undefined,
                            width:
                                parsedWidth && Number.isFinite(parsedWidth) && parsedWidth > 0
                                    ? parsedWidth
                                    : undefined
                        });
                        applyAnnotationsToGraph();
                        closeModal();
                        emitAnnotationsUpdate();
                    })
                );
            });
        }

        // --- Node Dependencies Modal ---
        /** Opens the modal to manage RFC 8345 `supporting-node`, `termination-point`s, and connected links. */
        function openNodeDependenciesModal(nodeId) {
            const node = cy.getElementById(nodeId);
            if (node.length === 0) {
                return;
            }

            let draftSupportingNodes = JSON.parse(JSON.stringify(node.data('supportingNodes') || []));
            let draftTps = JSON.parse(JSON.stringify(normalizeNodeTps(nodeId, node.data('tps'))));
            const tpRenameMap = new Map(); // originalTpId -> currentTpId

            openModal(`Dépendances du nœud « ${nodeId} »`, (body, footer) => {
                const networkNames = allNetworks.map((n) => n.networkId);
                const netDatalist = createDatalist('dl-node-networks', networkNames);
                const nodeDatalist = createDatalist('dl-node-refs', []);
                const stpNetDatalist = createDatalist('dl-stp-networks', networkNames);
                const stpNodeDatalist = createDatalist('dl-stp-nodes', []);
                const stpTpDatalist = createDatalist('dl-stp-tps', []);
                body.append(netDatalist, nodeDatalist, stpNetDatalist, stpNodeDatalist, stpTpDatalist);

                // Section 1: supporting-node
                const snSection = document.createElement('div');
                snSection.className = 'section';
                const snTitle = document.createElement('div');
                snTitle.className = 'section-title';
                snTitle.textContent = 'supporting-node (nœuds sous-jacents RFC 8345)';
                const snSub = document.createElement('div');
                snSub.className = 'section-subtitle';
                snSub.textContent = 'Dépendances vers un nœud d’un réseau sous-jacent (network-ref, node-ref).';
                const snList = document.createElement('div');
                snList.className = 'item-list';

                const renderSupportingNodes = () => {
                    snList.innerHTML = '';
                    if (draftSupportingNodes.length === 0) {
                        const empty = document.createElement('div');
                        empty.className = 'empty-state';
                        empty.textContent = 'Aucune dépendance supporting-node.';
                        snList.appendChild(empty);
                        return;
                    }
                    draftSupportingNodes.forEach((sn, idx) => {
                        const card = document.createElement('div');
                        card.className = 'item-card';
                        const info = document.createElement('span');
                        info.textContent = `${sn.networkRef} / ${sn.nodeRef}`;
                        const delBtn = makeButton('Supprimer', 'danger small', () => {
                            draftSupportingNodes.splice(idx, 1);
                            renderSupportingNodes();
                        });
                        card.append(info, delBtn);
                        snList.appendChild(card);
                    });
                };

                const snAddRow = document.createElement('div');
                snAddRow.className = 'field-row';
                const snNetInput = document.createElement('input');
                snNetInput.type = 'text';
                snNetInput.placeholder = 'network-ref';
                snNetInput.setAttribute('list', 'dl-node-networks');
                const snNodeInput = document.createElement('input');
                snNodeInput.type = 'text';
                snNodeInput.placeholder = 'node-ref';
                snNodeInput.setAttribute('list', 'dl-node-refs');

                const refreshNodeSuggestions = () => {
                    const targetNet = allNetworks.find((n) => n.networkId === snNetInput.value.trim());
                    updateDatalistOptions(
                        nodeDatalist,
                        targetNet ? targetNet.nodes.map((n) => n.id) : []
                    );
                };
                snNetInput.addEventListener('input', refreshNodeSuggestions);

                const snErr = document.createElement('div');
                snErr.className = 'inline-error';

                const snAddBtn = makeButton('+ Ajouter', 'secondary small', () => {
                    const networkRef = snNetInput.value.trim();
                    const nodeRef = snNodeInput.value.trim();
                    if (!networkRef || !nodeRef) {
                        snErr.textContent = 'Renseignez network-ref et node-ref.';
                        snErr.classList.add('visible');
                        return;
                    }
                    const exists = draftSupportingNodes.some(
                        (item) => item.networkRef === networkRef && item.nodeRef === nodeRef
                    );
                    if (exists) {
                        snErr.textContent = 'Cette dépendance supporting-node existe déjà.';
                        snErr.classList.add('visible');
                        return;
                    }
                    snErr.classList.remove('visible');
                    draftSupportingNodes.push({ networkRef, nodeRef });
                    snNodeInput.value = '';
                    renderSupportingNodes();
                });

                snAddRow.append(snNetInput, snNodeInput, snAddBtn);
                snSection.append(snTitle, snSub, snList, snAddRow, snErr);

                // Section 2: termination-point & supporting-termination-point
                const tpSection = document.createElement('div');
                tpSection.className = 'section';
                const tpTitle = document.createElement('div');
                tpTitle.className = 'section-title';
                tpTitle.textContent = 'termination-point & supporting-termination-point';
                const tpList = document.createElement('div');
                tpList.className = 'item-list';

                const tpErr = document.createElement('div');
                tpErr.className = 'inline-error';

                const renderTps = () => {
                    tpList.innerHTML = '';
                    if (draftTps.length === 0) {
                        const empty = document.createElement('div');
                        empty.className = 'empty-state';
                        empty.textContent = 'Aucun point de terminaison.';
                        tpList.appendChild(empty);
                        return;
                    }

                    draftTps.forEach((tp, tpIdx) => {
                        const card = document.createElement('div');
                        card.className = 'item-card-col';

                        const headerRow = document.createElement('div');
                        headerRow.className = 'field-row';
                        const tpInput = document.createElement('input');
                        tpInput.type = 'text';
                        tpInput.value = tp.id;
                        tpInput.title = 'tp-id';

                        tpInput.addEventListener('change', () => {
                            const nextTpId = tpInput.value.trim();
                            if (!nextTpId) {
                                tpInput.value = tp.id;
                                return;
                            }
                            if (
                                nextTpId !== tp.id &&
                                draftTps.some((other, i) => i !== tpIdx && other.id === nextTpId)
                            ) {
                                tpErr.textContent = `Le tp-id « ${nextTpId} » existe déjà sur ce nœud.`;
                                tpErr.classList.add('visible');
                                tpInput.value = tp.id;
                                return;
                            }
                            tpErr.classList.remove('visible');
                            // Track rename for connected links
                            const prevOrig = [...tpRenameMap.entries()].find(
                                ([, val]) => val === tp.id
                            )?.[0];
                            tpRenameMap.set(prevOrig ?? tp.id, nextTpId);
                            tp.id = nextTpId;
                        });

                        const delTpBtn = makeButton('Supprimer TP', 'danger small', () => {
                            draftTps.splice(tpIdx, 1);
                            renderTps();
                        });

                        headerRow.append(tpInput, delTpBtn);
                        card.appendChild(headerRow);

                        // supporting-termination-point sublist
                        const stpSub = document.createElement('div');
                        stpSub.className = 'sublist';

                        const stps = tp.supportingTps || [];
                        stps.forEach((stp, stpIdx) => {
                            const stpRow = document.createElement('div');
                            stpRow.className = 'item-card';
                            const txt = document.createElement('span');
                            txt.textContent = `supporting-tp : ${stp.networkRef} / ${stp.nodeRef} / ${stp.tpRef}`;
                            const rmBtn = makeButton('×', 'danger small', () => {
                                tp.supportingTps.splice(stpIdx, 1);
                                renderTps();
                            });
                            stpRow.append(txt, rmBtn);
                            stpSub.appendChild(stpRow);
                        });

                        const addStpRow = document.createElement('div');
                        addStpRow.className = 'field-row';
                        const stpNet = document.createElement('input');
                        stpNet.type = 'text';
                        stpNet.placeholder = 'network-ref';
                        stpNet.setAttribute('list', 'dl-stp-networks');
                        const stpNode = document.createElement('input');
                        stpNode.type = 'text';
                        stpNode.placeholder = 'node-ref';
                        stpNode.setAttribute('list', 'dl-stp-nodes');
                        const stpTp = document.createElement('input');
                        stpTp.type = 'text';
                        stpTp.placeholder = 'tp-ref';
                        stpTp.setAttribute('list', 'dl-stp-tps');

                        stpNet.addEventListener('input', () => {
                            const net = allNetworks.find((n) => n.networkId === stpNet.value.trim());
                            updateDatalistOptions(
                                stpNodeDatalist,
                                net ? net.nodes.map((n) => n.id) : []
                            );
                        });
                        stpNode.addEventListener('input', () => {
                            const net = allNetworks.find((n) => n.networkId === stpNet.value.trim());
                            const refNode = net?.nodes.find((n) => n.id === stpNode.value.trim());
                            updateDatalistOptions(stpTpDatalist, refNode ? refNode.tps : []);
                        });

                        const addStpBtn = makeButton('+ Sup. TP', 'secondary small', () => {
                            const networkRef = stpNet.value.trim();
                            const nodeRef = stpNode.value.trim();
                            const tpRef = stpTp.value.trim();
                            if (!networkRef || !nodeRef || !tpRef) {
                                tpErr.textContent =
                                    'Renseignez network-ref, node-ref et tp-ref pour supporting-termination-point.';
                                tpErr.classList.add('visible');
                                return;
                            }
                            tpErr.classList.remove('visible');
                            tp.supportingTps = tp.supportingTps || [];
                            const dup = tp.supportingTps.some(
                                (s) =>
                                    s.networkRef === networkRef &&
                                    s.nodeRef === nodeRef &&
                                    s.tpRef === tpRef
                            );
                            if (!dup) {
                                tp.supportingTps.push({ networkRef, nodeRef, tpRef });
                            }
                            renderTps();
                        });

                        addStpRow.append(stpNet, stpNode, stpTp, addStpBtn);
                        stpSub.appendChild(addStpRow);
                        card.appendChild(stpSub);
                        tpList.appendChild(card);
                    });
                };

                const tpAddRow = document.createElement('div');
                tpAddRow.className = 'field-row';
                const newTpInput = document.createElement('input');
                newTpInput.type = 'text';
                newTpInput.placeholder = `Nouveau tp-id (ex: ${nodeId}-tp${draftTps.length + 1})`;
                const addTpBtn = makeButton('+ Ajouter TP', 'secondary small', () => {
                    const tpId = newTpInput.value.trim();
                    if (!tpId) {
                        tpErr.textContent = 'Le tp-id ne peut pas être vide.';
                        tpErr.classList.add('visible');
                        return;
                    }
                    if (draftTps.some((tp) => tp.id === tpId)) {
                        tpErr.textContent = `Le tp-id « ${tpId} » existe déjà.`;
                        tpErr.classList.add('visible');
                        return;
                    }
                    tpErr.classList.remove('visible');
                    draftTps.push({ id: tpId, supportingTps: [] });
                    newTpInput.value = '';
                    renderTps();
                });
                tpAddRow.append(newTpInput, addTpBtn);

                tpSection.append(tpTitle, tpList, tpAddRow, tpErr);

                // Section 3: Connected links overview
                const linksSection = document.createElement('div');
                linksSection.className = 'section';
                const linksTitle = document.createElement('div');
                linksTitle.className = 'section-title';
                linksTitle.textContent = 'Liens connectés à ce nœud';
                const linksList = document.createElement('div');
                linksList.className = 'item-list';

                const renderConnectedLinks = () => {
                    linksList.innerHTML = '';
                    const connected = node.connectedEdges();
                    if (connected.length === 0) {
                        const empty = document.createElement('div');
                        empty.className = 'empty-state';
                        empty.textContent = 'Aucun lien connecté.';
                        linksList.appendChild(empty);
                        return;
                    }
                    connected.forEach((edge) => {
                        const card = document.createElement('div');
                        card.className = 'item-card';
                        const info = document.createElement('span');
                        const srcTp = edge.data('sourceTp') ? ` (${edge.data('sourceTp')})` : '';
                        const dstTp = edge.data('targetTp') ? ` (${edge.data('targetTp')})` : '';
                        info.textContent = `${edge.id()} : ${edge.data('source')}${srcTp} ↔ ${edge.data('target')}${dstTp}`;
                        const actions = document.createElement('div');
                        actions.className = 'item-actions';
                        const editBtn = makeButton('Gérer…', 'secondary small', () => {
                            openLinkDependenciesModal(edge.id());
                        });
                        const delBtn = makeButton('Supprimer', 'danger small', () => {
                            edge.remove();
                            pruneNetworkAnnotations();
                            emitTopologyUpdate(true);
                            renderConnectedLinks();
                        });
                        actions.append(editBtn, delBtn);
                        card.append(info, actions);
                        linksList.appendChild(card);
                    });
                };

                linksSection.append(linksTitle, linksList);

                renderSupportingNodes();
                renderTps();
                renderConnectedLinks();

                body.append(snSection, tpSection, linksSection);

                footer.appendChild(makeButton('Annuler', 'secondary', closeModal));
                footer.appendChild(
                    makeButton('Enregistrer', '', () => {
                        node.data('supportingNodes', draftSupportingNodes);
                        node.data('tps', draftTps);
                        node.data('hasDependencies', computeNodeHasDeps(draftTps, draftSupportingNodes));
                        node.data(
                            'label',
                            computeNodeLabel(
                                nodeId,
                                node.data('l2Attributes'),
                                node.data('l3Attributes'),
                                draftTps
                            )
                        );

                        if (tpRenameMap.size > 0) {
                            node.connectedEdges().forEach((edge) => {
                                if (edge.data('source') === nodeId) {
                                    const oldTp = edge.data('sourceTp');
                                    if (tpRenameMap.has(oldTp)) {
                                        edge.data('sourceTp', tpRenameMap.get(oldTp));
                                    }
                                }
                                if (edge.data('target') === nodeId) {
                                    const oldTp = edge.data('targetTp');
                                    if (tpRenameMap.has(oldTp)) {
                                        edge.data('targetTp', tpRenameMap.get(oldTp));
                                    }
                                }
                            });
                        }

                        closeModal();
                        applyAnnotationsToGraph();
                        emitTopologyUpdate();
                    })
                );
            });
        }

        // --- Link Dependencies Modal ---
        /** Opens the modal to edit a link's `source`/`destination` endpoints and `supporting-link` dependencies. */
        function openLinkDependenciesModal(edgeId) {
            const edge = cy.getElementById(edgeId);
            if (edge.length === 0) {
                return;
            }

            let draftSupportingLinks = JSON.parse(JSON.stringify(edge.data('supportingLinks') || []));
            let draftSource = edge.data('source');
            let draftTarget = edge.data('target');
            let draftSourceTp = edge.data('sourceTp') ?? '';
            let draftTargetTp = edge.data('targetTp') ?? '';

            openModal(`Dépendances du lien « ${edgeId} »`, (body, footer) => {
                const networkNames = allNetworks.map((n) => n.networkId);
                const netDatalist = createDatalist('dl-link-networks', networkNames);
                const linkDatalist = createDatalist('dl-link-refs', []);
                const srcTpDatalist = createDatalist('dl-src-tps', []);
                const dstTpDatalist = createDatalist('dl-dst-tps', []);
                body.append(netDatalist, linkDatalist, srcTpDatalist, dstTpDatalist);

                // Section 1: Endpoints (source / destination)
                const epSection = document.createElement('div');
                epSection.className = 'section';
                const epTitle = document.createElement('div');
                epTitle.className = 'section-title';
                epTitle.textContent = 'Extrémités du lien (source / destination)';

                const nodeIds = cy.nodes().map((n) => n.id());

                const fillNodeSelect = (sel, currentVal) => {
                    sel.innerHTML = '';
                    nodeIds.forEach((nid) => {
                        const opt = document.createElement('option');
                        opt.value = nid;
                        opt.textContent = nid;
                        if (nid === currentVal) {
                            opt.selected = true;
                        }
                        sel.appendChild(opt);
                    });
                };

                const updateNodeTpDatalist = (nid, datalist) => {
                    const n = cy.getElementById(nid);
                    const tps = n.length > 0 ? normalizeNodeTps(nid, n.data('tps')).map((t) => t.id) : [];
                    updateDatalistOptions(datalist, tps);
                };

                const srcRow = document.createElement('div');
                srcRow.className = 'field-row';
                const srcLabel = document.createElement('label');
                srcLabel.textContent = 'source :';
                const srcNodeSel = document.createElement('select');
                fillNodeSelect(srcNodeSel, draftSource);
                const srcTpInput = document.createElement('input');
                srcTpInput.type = 'text';
                srcTpInput.value = draftSourceTp;
                srcTpInput.placeholder = 'source-tp';
                srcTpInput.setAttribute('list', 'dl-src-tps');
                updateNodeTpDatalist(draftSource, srcTpDatalist);

                srcNodeSel.addEventListener('change', () => {
                    draftSource = srcNodeSel.value;
                    updateNodeTpDatalist(draftSource, srcTpDatalist);
                });
                srcTpInput.addEventListener('input', () => {
                    draftSourceTp = srcTpInput.value.trim();
                });
                srcRow.append(srcLabel, srcNodeSel, srcTpInput);

                const dstRow = document.createElement('div');
                dstRow.className = 'field-row';
                const dstLabel = document.createElement('label');
                dstLabel.textContent = 'destination :';
                const dstNodeSel = document.createElement('select');
                fillNodeSelect(dstNodeSel, draftTarget);
                const dstTpInput = document.createElement('input');
                dstTpInput.type = 'text';
                dstTpInput.value = draftTargetTp;
                dstTpInput.placeholder = 'dest-tp';
                dstTpInput.setAttribute('list', 'dl-dst-tps');
                updateNodeTpDatalist(draftTarget, dstTpDatalist);

                dstNodeSel.addEventListener('change', () => {
                    draftTarget = dstNodeSel.value;
                    updateNodeTpDatalist(draftTarget, dstTpDatalist);
                });
                dstTpInput.addEventListener('input', () => {
                    draftTargetTp = dstTpInput.value.trim();
                });
                dstRow.append(dstLabel, dstNodeSel, dstTpInput);

                epSection.append(epTitle, srcRow, dstRow);

                // Section 2: supporting-link
                const slSection = document.createElement('div');
                slSection.className = 'section';
                const slTitle = document.createElement('div');
                slTitle.className = 'section-title';
                slTitle.textContent = 'supporting-link (liens sous-jacents RFC 8345)';
                const slSub = document.createElement('div');
                slSub.className = 'section-subtitle';
                slSub.textContent = 'Dépendances vers un lien d’un réseau sous-jacent (network-ref, link-ref).';
                const slList = document.createElement('div');
                slList.className = 'item-list';

                const renderSupportingLinks = () => {
                    slList.innerHTML = '';
                    if (draftSupportingLinks.length === 0) {
                        const empty = document.createElement('div');
                        empty.className = 'empty-state';
                        empty.textContent = 'Aucune dépendance supporting-link.';
                        slList.appendChild(empty);
                        return;
                    }
                    draftSupportingLinks.forEach((sl, idx) => {
                        const card = document.createElement('div');
                        card.className = 'item-card';
                        const info = document.createElement('span');
                        info.textContent = `${sl.networkRef} / ${sl.linkRef}`;
                        const delBtn = makeButton('Supprimer', 'danger small', () => {
                            draftSupportingLinks.splice(idx, 1);
                            renderSupportingLinks();
                        });
                        card.append(info, delBtn);
                        slList.appendChild(card);
                    });
                };

                const slAddRow = document.createElement('div');
                slAddRow.className = 'field-row';
                const slNetInput = document.createElement('input');
                slNetInput.type = 'text';
                slNetInput.placeholder = 'network-ref';
                slNetInput.setAttribute('list', 'dl-link-networks');
                const slLinkInput = document.createElement('input');
                slLinkInput.type = 'text';
                slLinkInput.placeholder = 'link-ref';
                slLinkInput.setAttribute('list', 'dl-link-refs');

                slNetInput.addEventListener('input', () => {
                    const targetNet = allNetworks.find((n) => n.networkId === slNetInput.value.trim());
                    updateDatalistOptions(
                        linkDatalist,
                        targetNet ? targetNet.links.map((l) => l.id) : []
                    );
                });

                const slErr = document.createElement('div');
                slErr.className = 'inline-error';

                const slAddBtn = makeButton('+ Ajouter', 'secondary small', () => {
                    const networkRef = slNetInput.value.trim();
                    const linkRef = slLinkInput.value.trim();
                    if (!networkRef || !linkRef) {
                        slErr.textContent = 'Renseignez network-ref et link-ref.';
                        slErr.classList.add('visible');
                        return;
                    }
                    const exists = draftSupportingLinks.some(
                        (item) => item.networkRef === networkRef && item.linkRef === linkRef
                    );
                    if (exists) {
                        slErr.textContent = 'Cette dépendance supporting-link existe déjà.';
                        slErr.classList.add('visible');
                        return;
                    }
                    slErr.classList.remove('visible');
                    draftSupportingLinks.push({ networkRef, linkRef });
                    slLinkInput.value = '';
                    renderSupportingLinks();
                });

                slAddRow.append(slNetInput, slLinkInput, slAddBtn);
                slSection.append(slTitle, slSub, slList, slAddRow, slErr);

                renderSupportingLinks();
                body.append(epSection, slSection);

                footer.appendChild(makeButton('Annuler', 'secondary', closeModal));
                footer.appendChild(
                    makeButton('Enregistrer', '', () => {
                        const endpointsChanged =
                            draftSource !== edge.data('source') ||
                            draftTarget !== edge.data('target');

                        if (endpointsChanged) {
                            const extra = edge.data('extra');
                            const l3Attributes = edge.data('l3Attributes');
                            const l2Attributes = edge.data('l2Attributes');
                            edge.remove();
                            cy.add({
                                group: 'edges',
                                data: {
                                    id: edgeId,
                                    label: computeEdgeLabel(edgeId, l2Attributes, l3Attributes),
                                    source: draftSource,
                                    target: draftTarget,
                                    sourceTp: draftSourceTp,
                                    targetTp: draftTargetTp,
                                    supportingLinks: draftSupportingLinks,
                                    l3Attributes,
                                    l2Attributes,
                                    extra,
                                    hasDependencies: draftSupportingLinks.length > 0
                                }
                            });
                        } else {
                            edge.data('sourceTp', draftSourceTp);
                            edge.data('targetTp', draftTargetTp);
                            edge.data('supportingLinks', draftSupportingLinks);
                            edge.data('hasDependencies', draftSupportingLinks.length > 0);
                        }

                        closeModal();
                        applyAnnotationsToGraph();
                        emitTopologyUpdate();
                    })
                );
            });
        }

        // --- RFC 8346 (L3) & RFC 8944 (L2) Modals ---
        /** Creates a labeled input row inside a modal section. */
        function addFieldInput(parent, labelText, value, placeholder = '', type = 'text') {
            const row = document.createElement('div');
            row.className = 'field-row';
            const label = document.createElement('label');
            label.textContent = labelText;
            const input = document.createElement('input');
            input.type = type;
            input.value = value ?? '';
            if (placeholder) {
                input.placeholder = placeholder;
            }
            row.append(label, input);
            parent.appendChild(row);
            return input;
        }

        function addFieldSelect(parent, labelText, options, currentVal) {
            const row = document.createElement('div');
            row.className = 'field-row';
            const label = document.createElement('label');
            label.textContent = labelText;
            const sel = document.createElement('select');
            options.forEach((optData) => {
                const opt = document.createElement('option');
                opt.value = optData.value;
                opt.textContent = optData.label;
                if (optData.value === currentVal) {
                    opt.selected = true;
                }
                sel.appendChild(opt);
            });
            row.append(label, sel);
            parent.appendChild(row);
            return sel;
        }

        /** Opens the modal to edit `network-types` and L2/L3 network-level topology attributes. */
        function openNetworkPropsModal() {
            openModal(`Types & Attributs réseau « ${currentNetworkId} »`, (body, footer) => {
                const typeSec = document.createElement('div');
                typeSec.className = 'section';
                const typeTitle = document.createElement('div');
                typeTitle.className = 'section-title';
                typeTitle.textContent = 'network-types (RFC 8345 / 8346 / 8944)';

                const makeCheckboxRow = (labelText, checked) => {
                    const row = document.createElement('label');
                    row.style.display = 'flex';
                    row.style.alignItems = 'center';
                    row.style.gap = '8px';
                    row.style.cursor = 'pointer';
                    const cb = document.createElement('input');
                    cb.type = 'checkbox';
                    cb.checked = Boolean(checked);
                    cb.style.flex = '0 0 auto';
                    const span = document.createElement('span');
                    span.textContent = labelText;
                    row.append(cb, span);
                    return { row, cb };
                };

                const l3Type = makeCheckboxRow(
                    'RFC 8346 — ietf-l3-unicast-topology:l3-unicast-topology',
                    currentNetworkTypes?.l3UnicastTopology
                );
                const l2Type = makeCheckboxRow(
                    'RFC 8944 — ietf-l2-topology:l2-topology',
                    currentNetworkTypes?.l2Topology
                );
                typeSec.append(typeTitle, l3Type.row, l2Type.row);

                // RFC 8346 l3-topology-attributes
                const l3Sec = document.createElement('div');
                l3Sec.className = 'section';
                const l3Title = document.createElement('div');
                l3Title.className = 'section-title';
                l3Title.textContent = 'RFC 8346 — l3-topology-attributes';
                l3Sec.appendChild(l3Title);
                const l3NameIn = addFieldInput(
                    l3Sec,
                    'name :',
                    currentL3TopoAttrs?.name ?? '',
                    'Nom de la topologie L3'
                );
                const l3FlagIn = addFieldInput(
                    l3Sec,
                    'flag :',
                    (currentL3TopoAttrs?.flag ?? []).join(', '),
                    'Drapeaux séparés par des virgules'
                );

                // RFC 8944 l2-topology-attributes
                const l2Sec = document.createElement('div');
                l2Sec.className = 'section';
                const l2Title = document.createElement('div');
                l2Title.className = 'section-title';
                l2Title.textContent = 'RFC 8944 — l2-topology-attributes';
                l2Sec.appendChild(l2Title);
                const l2NameIn = addFieldInput(
                    l2Sec,
                    'name :',
                    currentL2TopoAttrs?.name ?? '',
                    'Nom de la topologie L2'
                );
                const l2FlagsIn = addFieldInput(
                    l2Sec,
                    'flags :',
                    (currentL2TopoAttrs?.flags ?? []).join(', '),
                    'Drapeaux séparés par des virgules'
                );

                body.append(typeSec, l3Sec, l2Sec);

                footer.appendChild(makeButton('Annuler', 'secondary', closeModal));
                footer.appendChild(
                    makeButton('Enregistrer', '', () => {
                        currentNetworkTypes = {
                            extra: currentNetworkTypes?.extra,
                            l3UnicastTopology: l3Type.cb.checked,
                            l2Topology: l2Type.cb.checked
                        };
                        currentL3TopoAttrs = {
                            extra: currentL3TopoAttrs?.extra,
                            name: parseOptionalString(l3NameIn.value),
                            flag: parseCommaStrings(l3FlagIn.value)
                        };
                        currentL2TopoAttrs = {
                            extra: currentL2TopoAttrs?.extra,
                            name: parseOptionalString(l2NameIn.value),
                            flags: parseCommaStrings(l2FlagsIn.value)
                        };
                        updateNetworkPropsButtonLabel();
                        closeModal();
                        emitTopologyUpdate();
                    })
                );
            });
        }

        /** Opens the modal to edit RFC 8346 (L3) and RFC 8944 (L2) attributes on a node and its TPs. */
        function openNodeL2L3Modal(nodeId) {
            const node = cy.getElementById(nodeId);
            if (node.length === 0) {
                return;
            }
            const origL3 = node.data('l3Attributes') || {};
            const origL2 = node.data('l2Attributes') || {};
            const draftPrefixes = JSON.parse(JSON.stringify(origL3.prefix || []));
            const draftTps = JSON.parse(JSON.stringify(normalizeNodeTps(nodeId, node.data('tps'))));

            openModal(`Attributs L2 / L3 du nœud « ${nodeId} »`, (body, footer) => {
                // RFC 8346: l3-node-attributes
                const l3Sec = document.createElement('div');
                l3Sec.className = 'section';
                const l3Title = document.createElement('div');
                l3Title.className = 'section-title';
                l3Title.textContent = 'RFC 8346 — l3-node-attributes';
                l3Sec.appendChild(l3Title);

                const l3NameIn = addFieldInput(l3Sec, 'name :', origL3.name ?? '', 'Nom DNS / hôte');
                const l3RouterIdIn = addFieldInput(
                    l3Sec,
                    'router-id :',
                    (origL3.routerId ?? []).join(', '),
                    'ex: 10.0.0.1, 10.0.0.2'
                );
                const l3FlagIn = addFieldInput(
                    l3Sec,
                    'flag :',
                    (origL3.flag ?? []).join(', '),
                    'Drapeaux séparés par des virgules'
                );

                const pfxTitle = document.createElement('div');
                pfxTitle.className = 'section-subtitle';
                pfxTitle.textContent = 'Préfixes IP annoncés (prefix) :';
                const pfxList = document.createElement('div');
                pfxList.className = 'item-list';

                const renderPrefixes = () => {
                    pfxList.innerHTML = '';
                    if (draftPrefixes.length === 0) {
                        const empty = document.createElement('div');
                        empty.className = 'empty-state';
                        empty.textContent = 'Aucun préfixe configuré.';
                        pfxList.appendChild(empty);
                        return;
                    }
                    draftPrefixes.forEach((p, idx) => {
                        const card = document.createElement('div');
                        card.className = 'item-card';
                        const details = [p.prefix];
                        if (p.metric !== undefined) {
                            details.push(`metric=${p.metric}`);
                        }
                        if (p.flag && p.flag.length > 0) {
                            details.push(`flag=[${p.flag.join(', ')}]`);
                        }
                        const span = document.createElement('span');
                        span.textContent = details.join(' · ');
                        const delBtn = makeButton('Supprimer', 'danger small', () => {
                            draftPrefixes.splice(idx, 1);
                            renderPrefixes();
                        });
                        card.append(span, delBtn);
                        pfxList.appendChild(card);
                    });
                };

                const pfxAddRow = document.createElement('div');
                pfxAddRow.className = 'field-row';
                const pfxIn = document.createElement('input');
                pfxIn.type = 'text';
                pfxIn.placeholder = 'prefix (ex: 192.168.1.0/24)';
                const pfxMetricIn = document.createElement('input');
                pfxMetricIn.type = 'number';
                pfxMetricIn.placeholder = 'metric';
                pfxMetricIn.style.maxWidth = '90px';
                const pfxFlagIn = document.createElement('input');
                pfxFlagIn.type = 'text';
                pfxFlagIn.placeholder = 'flag (optionnel)';
                const pfxErr = document.createElement('div');
                pfxErr.className = 'inline-error';

                const pfxAddBtn = makeButton('+ Préfixe', 'secondary small', () => {
                    const pfx = pfxIn.value.trim();
                    if (!pfx) {
                        pfxErr.textContent = 'Le préfixe IP est requis.';
                        pfxErr.classList.add('visible');
                        return;
                    }
                    if (draftPrefixes.some((item) => item.prefix === pfx)) {
                        pfxErr.textContent = `Le préfixe « ${pfx} » existe déjà.`;
                        pfxErr.classList.add('visible');
                        return;
                    }
                    pfxErr.classList.remove('visible');
                    draftPrefixes.push({
                        prefix: pfx,
                        metric: parseOptionalNumber(pfxMetricIn.value),
                        flag: parseCommaStrings(pfxFlagIn.value)
                    });
                    pfxIn.value = '';
                    pfxMetricIn.value = '';
                    pfxFlagIn.value = '';
                    renderPrefixes();
                });

                pfxAddRow.append(pfxIn, pfxMetricIn, pfxFlagIn, pfxAddBtn);
                l3Sec.append(pfxTitle, pfxList, pfxAddRow, pfxErr);
                renderPrefixes();

                // RFC 8944: l2-node-attributes
                const l2Sec = document.createElement('div');
                l2Sec.className = 'section';
                const l2Title = document.createElement('div');
                l2Title.className = 'section-title';
                l2Title.textContent = 'RFC 8944 — l2-node-attributes';
                l2Sec.appendChild(l2Title);

                const l2NameIn = addFieldInput(l2Sec, 'name :', origL2.name ?? '', 'Nom du nœud L2');
                const l2FlagsIn = addFieldInput(
                    l2Sec,
                    'flags :',
                    (origL2.flags ?? []).join(', '),
                    'Drapeaux séparés par des virgules'
                );
                const l2BridgeIn = addFieldInput(
                    l2Sec,
                    'bridge-id :',
                    (origL2.bridgeId ?? []).join(', '),
                    'Identifiants de pont'
                );
                const l2MgmtIpIn = addFieldInput(
                    l2Sec,
                    'mgmt-address :',
                    (origL2.managementAddress ?? []).join(', '),
                    'Adresses IP de gestion'
                );
                const l2MgmtMacIn = addFieldInput(
                    l2Sec,
                    'mgmt-mac :',
                    origL2.managementMac ?? '',
                    'ex: 00:11:22:33:44:55'
                );
                const l2MgmtVlanIn = addFieldInput(
                    l2Sec,
                    'mgmt-vlan :',
                    origL2.managementVlan ?? '',
                    'ex: 100'
                );

                // Termination Point L2/L3 attributes
                const tpSec = document.createElement('div');
                tpSec.className = 'section';
                const tpTitle = document.createElement('div');
                tpTitle.className = 'section-title';
                tpTitle.textContent = 'Points de terminaison — Attributs L2 / L3';
                tpSec.appendChild(tpTitle);

                const tpBindings = [];
                draftTps.forEach((tp) => {
                    const card = document.createElement('div');
                    card.className = 'item-card-col';
                    const hdr = document.createElement('strong');
                    hdr.textContent = `tp-id : ${tp.id}`;
                    card.appendChild(hdr);

                    const l3Tp = tp.l3Attributes || {};
                    const l2Tp = tp.l2Attributes || {};

                    const l3TpSub = document.createElement('div');
                    l3TpSub.className = 'sublist';
                    const l3TpLbl = document.createElement('div');
                    l3TpLbl.className = 'section-subtitle';
                    l3TpLbl.textContent = 'RFC 8346 (l3-termination-point-attributes)';
                    l3TpSub.appendChild(l3TpLbl);
                    const tpIpIn = addFieldInput(
                        l3TpSub,
                        'ip-address :',
                        (l3Tp.ipAddress ?? []).join(', '),
                        'ex: 10.0.12.1'
                    );
                    const tpL3UnnumIn = addFieldInput(
                        l3TpSub,
                        'unnumbered-id :',
                        l3Tp.unnumberedId !== undefined ? String(l3Tp.unnumberedId) : '',
                        'uint32',
                        'number'
                    );
                    const tpL3IfIn = addFieldInput(
                        l3TpSub,
                        'interface-name :',
                        l3Tp.interfaceName ?? '',
                        'ex: eth0'
                    );

                    const l2TpSub = document.createElement('div');
                    l2TpSub.className = 'sublist';
                    const l2TpLbl = document.createElement('div');
                    l2TpLbl.className = 'section-subtitle';
                    l2TpLbl.textContent = 'RFC 8944 (l2-termination-point-attributes)';
                    l2TpSub.appendChild(l2TpLbl);
                    const tpL2IfIn = addFieldInput(
                        l2TpSub,
                        'interface-name :',
                        l2Tp.interfaceName ?? '',
                        'ex: Gi0/0'
                    );
                    const tpMacIn = addFieldInput(
                        l2TpSub,
                        'mac-address :',
                        l2Tp.macAddress ?? '',
                        'ex: aa:bb:cc:dd:ee:ff'
                    );
                    const tpPortIn = addFieldInput(
                        l2TpSub,
                        'port-number :',
                        (l2Tp.portNumber ?? []).join(', '),
                        'uint32 séparés par des virgules'
                    );
                    const tpL2UnnumIn = addFieldInput(
                        l2TpSub,
                        'unnumbered-id :',
                        (l2Tp.unnumberedId ?? []).join(', '),
                        'uint32 séparés par des virgules'
                    );
                    const tpEncapIn = addFieldInput(
                        l2TpSub,
                        'encapsulation :',
                        l2Tp.encapsulationType ?? '',
                        'ex: ietf-l2-topology:ethernet'
                    );

                    card.append(l3TpSub, l2TpSub);
                    tpSec.appendChild(card);

                    tpBindings.push({
                        tp,
                        tpIpIn,
                        tpL3UnnumIn,
                        tpL3IfIn,
                        tpL2IfIn,
                        tpMacIn,
                        tpPortIn,
                        tpL2UnnumIn,
                        tpEncapIn
                    });
                });

                body.append(l3Sec, l2Sec, tpSec);

                footer.appendChild(makeButton('Annuler', 'secondary', closeModal));
                footer.appendChild(
                    makeButton('Enregistrer', '', () => {
                        const nextL3Node = {
                            extra: origL3.extra,
                            name: parseOptionalString(l3NameIn.value),
                            flag: parseCommaStrings(l3FlagIn.value),
                            routerId: parseCommaStrings(l3RouterIdIn.value),
                            prefix: draftPrefixes.length > 0 ? draftPrefixes : undefined
                        };
                        const nextL2Node = {
                            extra: origL2.extra,
                            name: parseOptionalString(l2NameIn.value),
                            flags: parseCommaStrings(l2FlagsIn.value),
                            bridgeId: parseCommaStrings(l2BridgeIn.value),
                            managementAddress: parseCommaStrings(l2MgmtIpIn.value),
                            managementMac: parseOptionalString(l2MgmtMacIn.value),
                            managementVlan: parseOptionalString(l2MgmtVlanIn.value)
                        };

                        tpBindings.forEach((b) => {
                            b.tp.l3Attributes = {
                                extra: b.tp.l3Attributes?.extra,
                                ipAddress: parseCommaStrings(b.tpIpIn.value),
                                unnumberedId: parseOptionalNumber(b.tpL3UnnumIn.value),
                                interfaceName: parseOptionalString(b.tpL3IfIn.value)
                            };
                            b.tp.l2Attributes = {
                                extra: b.tp.l2Attributes?.extra,
                                interfaceName: parseOptionalString(b.tpL2IfIn.value),
                                macAddress: parseOptionalString(b.tpMacIn.value),
                                portNumber: parseCommaNumbers(b.tpPortIn.value),
                                unnumberedId: parseCommaNumbers(b.tpL2UnnumIn.value),
                                encapsulationType: parseOptionalString(b.tpEncapIn.value)
                            };
                        });

                        node.data('l3Attributes', nextL3Node);
                        node.data('l2Attributes', nextL2Node);
                        node.data('tps', draftTps);
                        node.data('label', computeNodeLabel(nodeId, nextL2Node, nextL3Node, draftTps));

                        closeModal();
                        emitTopologyUpdate();
                    })
                );
            });
        }

        /** Opens the modal to edit RFC 8346 (L3) and RFC 8944 (L2) attributes on a link. */
        function openLinkL2L3Modal(edgeId) {
            const edge = cy.getElementById(edgeId);
            if (edge.length === 0) {
                return;
            }
            const origL3 = edge.data('l3Attributes') || {};
            const origL2 = edge.data('l2Attributes') || {};

            openModal(`Attributs L2 / L3 du lien « ${edgeId} »`, (body, footer) => {
                // RFC 8346: l3-link-attributes
                const l3Sec = document.createElement('div');
                l3Sec.className = 'section';
                const l3Title = document.createElement('div');
                l3Title.className = 'section-title';
                l3Title.textContent = 'RFC 8346 — l3-link-attributes';
                l3Sec.appendChild(l3Title);

                const l3NameIn = addFieldInput(l3Sec, 'name :', origL3.name ?? '', 'Nom du lien L3');
                const l3M1In = addFieldInput(
                    l3Sec,
                    'metric1 :',
                    origL3.metric1 !== undefined ? String(origL3.metric1) : '',
                    'uint64',
                    'number'
                );
                const l3M2In = addFieldInput(
                    l3Sec,
                    'metric2 :',
                    origL3.metric2 !== undefined ? String(origL3.metric2) : '',
                    'uint64',
                    'number'
                );
                const l3FlagIn = addFieldInput(
                    l3Sec,
                    'flag :',
                    (origL3.flag ?? []).join(', '),
                    'Drapeaux séparés par des virgules'
                );

                // RFC 8944: l2-link-attributes
                const l2Sec = document.createElement('div');
                l2Sec.className = 'section';
                const l2Title = document.createElement('div');
                l2Title.className = 'section-title';
                l2Title.textContent = 'RFC 8944 — l2-link-attributes';
                l2Sec.appendChild(l2Title);

                const l2NameIn = addFieldInput(l2Sec, 'name :', origL2.name ?? '', 'Nom du lien L2');
                const l2RateIn = addFieldInput(
                    l2Sec,
                    'rate :',
                    origL2.rate !== undefined ? String(origL2.rate) : '',
                    'Débit (uint64)',
                    'number'
                );
                const l2DelayIn = addFieldInput(
                    l2Sec,
                    'delay :',
                    origL2.delay !== undefined ? String(origL2.delay) : '',
                    'Latence en µs (uint32)',
                    'number'
                );
                const l2AutoNegoSel = addFieldSelect(
                    l2Sec,
                    'auto-nego :',
                    [
                        { value: '', label: 'Non spécifié' },
                        { value: 'true', label: 'true' },
                        { value: 'false', label: 'false' }
                    ],
                    typeof origL2.autoNego === 'boolean' ? String(origL2.autoNego) : ''
                );
                const duplexOptions = [
                    { value: '', label: 'Non spécifié' },
                    { value: 'full-duplex', label: 'full-duplex' },
                    { value: 'half-duplex', label: 'half-duplex' }
                ];
                if (
                    origL2.duplex &&
                    !duplexOptions.some((opt) => opt.value === origL2.duplex)
                ) {
                    duplexOptions.push({ value: origL2.duplex, label: origL2.duplex });
                }
                const l2DuplexSel = addFieldSelect(
                    l2Sec,
                    'duplex :',
                    duplexOptions,
                    origL2.duplex ?? ''
                );
                const l2FlagsIn = addFieldInput(
                    l2Sec,
                    'flags :',
                    (origL2.flags ?? []).join(', '),
                    'Drapeaux séparés par des virgules'
                );

                body.append(l3Sec, l2Sec);

                footer.appendChild(makeButton('Annuler', 'secondary', closeModal));
                footer.appendChild(
                    makeButton('Enregistrer', '', () => {
                        const nextL3Link = {
                            extra: origL3.extra,
                            name: parseOptionalString(l3NameIn.value),
                            metric1: parseOptionalNumber(l3M1In.value),
                            metric2: parseOptionalNumber(l3M2In.value),
                            flag: parseCommaStrings(l3FlagIn.value)
                        };
                        const nextL2Link = {
                            extra: origL2.extra,
                            name: parseOptionalString(l2NameIn.value),
                            rate: parseOptionalNumber(l2RateIn.value),
                            delay: parseOptionalNumber(l2DelayIn.value),
                            autoNego:
                                l2AutoNegoSel.value === 'true'
                                    ? true
                                    : l2AutoNegoSel.value === 'false'
                                      ? false
                                      : undefined,
                            duplex: parseOptionalString(l2DuplexSel.value),
                            flags: parseCommaStrings(l2FlagsIn.value)
                        };

                        edge.data('l3Attributes', nextL3Link);
                        edge.data('l2Attributes', nextL2Link);
                        edge.data('label', computeEdgeLabel(edgeId, nextL2Link, nextL3Link));

                        closeModal();
                        emitTopologyUpdate();
                    })
                );
            });
        }

        function addPropertyTextField(parent, label, value, onSave, placeholder = '', type = 'text') {
            const input = addFieldInput(parent, label, value ?? '', placeholder, type);
            input.addEventListener('change', () => onSave(input.value));
            return input;
        }

        function addPropertyInfo(parent, label, value) {
            const row = document.createElement('div');
            row.className = 'field-row';
            const title = document.createElement('label');
            title.textContent = label;
            const detail = document.createElement('div');
            detail.className = 'section-subtitle';
            detail.textContent = value || '—';
            row.append(title, detail);
            parent.appendChild(row);
        }

        function updateNodeProperty(node, category, property, value) {
            const attrs = { ...(node.data(category) || {}) };
            attrs[property] = value;
            node.data(category, attrs);
            const tps = normalizeNodeTps(node.id(), node.data('tps'));
            node.data(
                'label',
                computeNodeLabel(
                    node.id(),
                    category === 'l2Attributes' ? attrs : node.data('l2Attributes'),
                    category === 'l3Attributes' ? attrs : node.data('l3Attributes'),
                    tps
                )
            );
            emitTopologyUpdate();
        }

        function updateLinkProperty(edge, category, property, value) {
            const attrs = { ...(edge.data(category) || {}) };
            attrs[property] = value;
            edge.data(category, attrs);
            edge.data(
                'label',
                computeEdgeLabel(
                    edge.id(),
                    category === 'l2Attributes' ? attrs : edge.data('l2Attributes'),
                    category === 'l3Attributes' ? attrs : edge.data('l3Attributes')
                )
            );
            emitTopologyUpdate();
        }

        function renderPropertiesPanel() {
            const selected = cy.elements(':selected');
            propertiesContent.innerHTML = '';
            document.querySelectorAll('[data-property-tab]').forEach((tab) => {
                const isActive = tab.dataset.propertyTab === activePropertyTab;
                tab.classList.toggle('active', isActive);
                tab.setAttribute('aria-selected', String(isActive));
            });

            if (selected.length !== 1) {
                propertiesHeading.textContent = 'Propriétés';
                const empty = document.createElement('div');
                empty.className = 'properties-empty';
                empty.textContent =
                    selected.length > 1
                        ? 'Sélectionnez un seul nœud ou lien pour modifier ses propriétés.'
                        : 'Sélectionnez un nœud ou un lien dans le graphe.';
                propertiesContent.appendChild(empty);
                return;
            }

            const element = selected[0];
            const isNode = element.isNode();
            const objectType = isNode ? 'Nœud' : 'Lien';
            const objectId = element.id();
            propertiesHeading.textContent = `${objectType} : ${objectId}`;

            if (activePropertyTab === 'physical') {
                addPropertyTextField(
                    propertiesContent,
                    isNode ? 'node-id :' : 'link-id :',
                    objectId,
                    (value) => {
                        const nextId = value.trim();
                        if (
                            !nextId ||
                            (nextId !== objectId && cy.getElementById(nextId).length > 0)
                        ) {
                            vscode.postMessage({
                                type: 'notifyError',
                                message: !nextId
                                    ? 'L’identifiant ne peut pas être vide.'
                                    : `L’identifiant « ${nextId} » existe déjà.`
                            });
                            renderPropertiesPanel();
                            return;
                        }
                        if (nextId !== objectId) {
                            isNode
                                ? renameNode(objectId, nextId)
                                : renameEdge(objectId, nextId);
                        }
                    },
                    'Identifiant RFC 8345'
                );

                if (isNode) {
                    const tps = normalizeNodeTps(objectId, element.data('tps'));
                    addPropertyInfo(
                        propertiesContent,
                        'Points de terminaison :',
                        tps.map((tp) => tp.id).join(', ')
                    );
                    addPropertyInfo(
                        propertiesContent,
                        'Supporting-node :',
                        (element.data('supportingNodes') || [])
                            .map((item) => `${item.networkRef}/${item.nodeRef}`)
                            .join(', ')
                    );
                    propertiesContent.appendChild(
                        makeButton('Interfaces et dépendances…', 'secondary', () =>
                            openNodeDependenciesModal(objectId)
                        )
                    );
                } else {
                    addPropertyInfo(
                        propertiesContent,
                        'source / source-tp :',
                        `${element.data('source')} / ${element.data('sourceTp') || '—'}`
                    );
                    addPropertyInfo(
                        propertiesContent,
                        'destination / dest-tp :',
                        `${element.data('target')} / ${element.data('targetTp') || '—'}`
                    );
                    addPropertyInfo(
                        propertiesContent,
                        'Supporting-link :',
                        (element.data('supportingLinks') || [])
                            .map((item) => `${item.networkRef}/${item.linkRef}`)
                            .join(', ')
                    );
                    propertiesContent.appendChild(
                        makeButton('Extrémités et dépendances…', 'secondary', () =>
                            openLinkDependenciesModal(objectId)
                        )
                    );
                }
                return;
            }

            if (activePropertyTab === 'layer3') {
                if (isNode) {
                    const attrs = element.data('l3Attributes') || {};
                    addPropertyTextField(propertiesContent, 'name :', attrs.name, (value) =>
                        updateNodeProperty(element, 'l3Attributes', 'name', parseOptionalString(value))
                    );
                    addPropertyTextField(
                        propertiesContent,
                        'router-id :',
                        (attrs.routerId || []).join(', '),
                        (value) =>
                            updateNodeProperty(element, 'l3Attributes', 'routerId', parseCommaStrings(value)),
                        'Adresses séparées par des virgules'
                    );
                    addPropertyTextField(
                        propertiesContent,
                        'flag :',
                        (attrs.flag || []).join(', '),
                        (value) =>
                            updateNodeProperty(element, 'l3Attributes', 'flag', parseCommaStrings(value)),
                        'Drapeaux séparés par des virgules'
                    );
                    propertiesContent.appendChild(
                        makeButton('Préfixes IP et attributs des interfaces…', 'secondary', () =>
                            openNodeL2L3Modal(objectId)
                        )
                    );
                } else {
                    const attrs = element.data('l3Attributes') || {};
                    addPropertyTextField(propertiesContent, 'name :', attrs.name, (value) =>
                        updateLinkProperty(element, 'l3Attributes', 'name', parseOptionalString(value))
                    );
                    for (const property of ['metric1', 'metric2']) {
                        addPropertyTextField(
                            propertiesContent,
                            `${property} :`,
                            attrs[property] === undefined ? '' : String(attrs[property]),
                            (value) =>
                                updateLinkProperty(
                                    element,
                                    'l3Attributes',
                                    property,
                                    parseOptionalNumber(value)
                                ),
                            'Métrique',
                            'number'
                        );
                    }
                    addPropertyTextField(
                        propertiesContent,
                        'flag :',
                        (attrs.flag || []).join(', '),
                        (value) =>
                            updateLinkProperty(element, 'l3Attributes', 'flag', parseCommaStrings(value)),
                        'Drapeaux séparés par des virgules'
                    );
                }
                return;
            }

            if (isNode) {
                const attrs = element.data('l2Attributes') || {};
                const fields = [
                    ['name', 'name :', 'string'],
                    ['flags', 'flags :', 'list'],
                    ['bridgeId', 'bridge-id :', 'list'],
                    ['managementAddress', 'management-address :', 'list'],
                    ['managementMac', 'management-mac :', 'string'],
                    ['managementVlan', 'management-vlan :', 'string']
                ];
                fields.forEach(([property, label, type]) => {
                    const value = type === 'list' ? (attrs[property] || []).join(', ') : attrs[property];
                    addPropertyTextField(propertiesContent, label, value, (inputValue) =>
                        updateNodeProperty(
                            element,
                            'l2Attributes',
                            property,
                            type === 'list'
                                ? parseCommaStrings(inputValue)
                                : parseOptionalString(inputValue)
                        )
                    );
                });
                propertiesContent.appendChild(
                    makeButton('Attributs L2 des interfaces…', 'secondary', () =>
                        openNodeL2L3Modal(objectId)
                    )
                );
                return;
            }

            const attrs = element.data('l2Attributes') || {};
            addPropertyTextField(propertiesContent, 'name :', attrs.name, (value) =>
                updateLinkProperty(element, 'l2Attributes', 'name', parseOptionalString(value))
            );
            addPropertyTextField(
                propertiesContent,
                'flags :',
                (attrs.flags || []).join(', '),
                (value) =>
                    updateLinkProperty(element, 'l2Attributes', 'flags', parseCommaStrings(value)),
                'Drapeaux séparés par des virgules'
            );
            for (const property of ['rate', 'delay']) {
                addPropertyTextField(
                    propertiesContent,
                    `${property} :`,
                    attrs[property] === undefined ? '' : String(attrs[property]),
                    (value) =>
                        updateLinkProperty(
                            element,
                            'l2Attributes',
                            property,
                            parseOptionalNumber(value)
                        ),
                    property === 'rate' ? 'Débit' : 'Latence en µs',
                    'number'
                );
            }
            const autoNego = addFieldSelect(
                propertiesContent,
                'auto-nego :',
                [
                    { value: '', label: 'Non spécifié' },
                    { value: 'true', label: 'true' },
                    { value: 'false', label: 'false' }
                ],
                typeof attrs.autoNego === 'boolean' ? String(attrs.autoNego) : ''
            );
            autoNego.addEventListener('change', () =>
                updateLinkProperty(
                    element,
                    'l2Attributes',
                    'autoNego',
                    autoNego.value === '' ? undefined : autoNego.value === 'true'
                )
            );
            const duplexOptions = [
                { value: '', label: 'Non spécifié' },
                { value: 'full-duplex', label: 'full-duplex' },
                { value: 'half-duplex', label: 'half-duplex' }
            ];
            if (attrs.duplex && !duplexOptions.some((option) => option.value === attrs.duplex)) {
                duplexOptions.push({ value: attrs.duplex, label: attrs.duplex });
            }
            const duplex = addFieldSelect(propertiesContent, 'duplex :', duplexOptions, attrs.duplex || '');
            duplex.addEventListener('change', () =>
                updateLinkProperty(
                    element,
                    'l2Attributes',
                    'duplex',
                    parseOptionalString(duplex.value)
                )
            );
        }

        document.querySelectorAll('[data-property-tab]').forEach((tab) => {
            tab.addEventListener('click', () => {
                activePropertyTab = tab.dataset.propertyTab;
                renderPropertiesPanel();
            });
        });
        cy.on('select unselect remove', 'node, edge', renderPropertiesPanel);

        // --- Toolbar Actions ---
        networkPropsBtn.addEventListener('click', openNetworkPropsModal);
        networkSelect.addEventListener('change', (e) => {
            const idx = Number(e.target.value);
            vscode.postMessage({ type: 'selectNetwork', networkIndex: idx });
        });

        document.getElementById('addNetworkBtn').addEventListener('click', () => {
            openRenameModal('network', `network-${allNetworks.length + 1}`);
        });

        networkIdInput.addEventListener('change', (e) => {
            const oldNetworkId = currentNetworkId;
            currentNetworkId = e.target.value.trim() || 'network-1';
            e.target.value = currentNetworkId;
            let movedNetAnn = false;
            if (oldNetworkId !== currentNetworkId && annotationsFile?.networks?.[oldNetworkId]) {
                annotationsFile.networks[currentNetworkId] = annotationsFile.networks[oldNetworkId];
                delete annotationsFile.networks[oldNetworkId];
                movedNetAnn = true;
            }
            emitTopologyUpdate(movedNetAnn);
        });

        document.getElementById('addNodeBtn').addEventListener('click', () => {
            let idx = cy.nodes().length + 1;
            let nodeId = `node-${idx}`;
            while (cy.getElementById(nodeId).length > 0) {
                idx++;
                nodeId = `node-${idx}`;
            }

            const defaultTps = [{ id: `${nodeId}-tp1`, supportingTps: [] }];
            cy.add({
                group: 'nodes',
                data: {
                    id: nodeId,
                    label: nodeId,
                    tps: defaultTps,
                    supportingNodes: [],
                    hasDependencies: false
                }
            });
            applyAnnotationsToGraph();
            runLayout();
            emitTopologyUpdate();
        });

        document.getElementById('linkSelectedBtn').addEventListener('click', () => {
            const selectedNodes = cy.nodes(':selected');
            if (selectedNodes.length !== 2) {
                vscode.postMessage({
                    type: 'notifyError',
                    message: 'Sélectionnez exactement 2 nœuds pour créer un lien RFC 8345.'
                });
                return;
            }

            const srcNode = selectedNodes[0];
            const dstNode = selectedNodes[1];
            const src = srcNode.id();
            const dst = dstNode.id();
            const srcTps = normalizeNodeTps(src, srcNode.data('tps'));
            const dstTps = normalizeNodeTps(dst, dstNode.data('tps'));

            let idx = cy.edges().length + 1;
            let linkId = `link-${src}-to-${dst}-${idx}`;
            while (cy.getElementById(linkId).length > 0) {
                idx++;
                linkId = `link-${src}-to-${dst}-${idx}`;
            }

            cy.add({
                group: 'edges',
                data: {
                    id: linkId,
                    source: src,
                    target: dst,
                    sourceTp: srcTps[0]?.id ?? `${src}-tp1`,
                    targetTp: dstTps[0]?.id ?? `${dst}-tp1`,
                    supportingLinks: [],
                    hasDependencies: false,
                    label: linkId
                }
            });
            emitTopologyUpdate();
        });

        document
            .getElementById('editSelectedNodesBtn')
            .addEventListener('click', openBulkNodeAttributesModal);
        document
            .getElementById('editSelectedNodesAppearanceBtn')
            .addEventListener('click', openBulkNodeAppearanceModal);

        document.getElementById('deleteSelectedBtn').addEventListener('click', () => {
            const selected = cy.elements(':selected');
            if (selected.length > 0) {
                selected.remove();
                pruneNetworkAnnotations();
                emitTopologyUpdate(true);
            }
        });

        document.getElementById('layoutBtn').addEventListener('click', runLayout);
        vlanSelect.addEventListener('change', () => {
            selectedVlanId = vlanSelect.value;
            applyVlanOverlay();
        });

        // --- Extension Host Message Listener ---
        // Receives topology or sidecar annotation updates whenever the backing files change
        window.addEventListener('message', (event) => {
            const msg = event.data;
            if (msg.type === 'loadAnnotations') {
                annotationsFile = msg.payload || { version: 1, networks: {} };
                applyAnnotationsToGraph();
                applyNodePositionsFromAnnotations();
                return;
            }
            if (msg.type === 'loadTopology') {
                const payload = msg.payload;
                if (payload.parseError) {
                    // Keep the last valid graph visible while showing the YAML syntax error banner
                    errorBanner.textContent = `YAML invalide : ${payload.parseError}`;
                    errorBanner.classList.add('visible');
                    return;
                }

                errorBanner.classList.remove('visible');
                errorBanner.textContent = '';

                const isSwitchingNetwork =
                    typeof payload.networkIndex === 'number' &&
                    payload.networkIndex !== currentNetworkIndex;

                currentNetworkIndex = payload.networkIndex ?? 0;
                currentNetworkId = payload.networkId || 'network-1';
                currentNetworkTypes = payload.networkTypes || {};
                currentL3TopoAttrs = payload.l3TopologyAttributes;
                currentL2TopoAttrs = payload.l2TopologyAttributes;
                allNetworks = Array.isArray(payload.allNetworks)
                    ? payload.allNetworks
                    : [{ networkId: currentNetworkId, nodes: [], links: [] }];
                if (payload.annotations) {
                    annotationsFile = payload.annotations;
                }

                networkIdInput.value = currentNetworkId;
                renderNetworkSelect();
                updateNetworkPropsButtonLabel();

                // Preserve existing node coordinates across external YAML text edits on the same network
                const savedPositions = {};
                if (!isSwitchingNetwork) {
                    cy.nodes().forEach((n) => {
                        savedPositions[n.id()] = { ...n.position() };
                    });
                }
                const hadAllPositions =
                    !isSwitchingNetwork &&
                    cy.nodes().length > 0 &&
                    payload.nodes.every((n) => Boolean(savedPositions[n.id]));
                const hadAllAnnotatedPositions =
                    payload.nodes.length > 0 &&
                    payload.nodes.every((n) =>
                        isValidNodePosition(getNodeAnnotation(n.id).position)
                    );

                const elements = [];
                for (const n of payload.nodes) {
                    const tps = normalizeNodeTps(n.id, n.tps);
                    const supportingNodes = Array.isArray(n.supportingNodes) ? n.supportingNodes : [];
                    const nodeEl = {
                        group: 'nodes',
                        data: {
                            id: n.id,
                            label: computeNodeLabel(n.id, n.l2Attributes, n.l3Attributes, tps),
                            tps,
                            supportingNodes,
                            l3Attributes: n.l3Attributes,
                            l2Attributes: n.l2Attributes,
                            extra: n.extra,
                            hasDependencies: computeNodeHasDeps(tps, supportingNodes)
                        }
                    };
                    const savedPosition =
                        savedPositions[n.id] ?? getNodeAnnotation(n.id).position;
                    if (isValidNodePosition(savedPosition)) {
                        nodeEl.position = { x: savedPosition.x, y: savedPosition.y };
                    }
                    elements.push(nodeEl);
                }
                for (const l of payload.links) {
                    const supportingLinks = Array.isArray(l.supportingLinks) ? l.supportingLinks : [];
                    elements.push({
                        group: 'edges',
                        data: {
                            id: l.id,
                            source: l.source,
                            target: l.target,
                            sourceTp: l.sourceTp ?? '',
                            targetTp: l.targetTp ?? '',
                            supportingLinks,
                            l3Attributes: l.l3Attributes,
                            l2Attributes: l.l2Attributes,
                            extra: l.extra,
                            hasDependencies: supportingLinks.length > 0,
                            label: computeEdgeLabel(l.id, l.l2Attributes, l.l3Attributes)
                        }
                    });
                }

                cy.elements().remove();
                cy.add(elements);
                refreshLinkTerminationPointLabels();
                applyAnnotationsToGraph();
                renderVlanSelect();
                if (!hadAllPositions && !hadAllAnnotatedPositions && payload.nodes.length > 0) {
                    runLayout();
                }
                renderPropertiesPanel();
            }
        });

        renderPropertiesPanel();

        // Notify the extension host that the webview script is ready to receive initial state
        vscode.postMessage({ type: 'ready' });
