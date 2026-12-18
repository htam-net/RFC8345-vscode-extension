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
            const size = ann.size ?? getNodeAnnotation(nodeId).size;
            if (
                size &&
                Number.isFinite(size.width) &&
                size.width >= 120 &&
                Number.isFinite(size.height) &&
                size.height >= 80
            ) {
                cleaned.size = { width: size.width, height: size.height };
            }
            const tpPositions =
                ann.terminationPointPositions ??
                getNodeAnnotation(nodeId).terminationPointPositions;
            if (tpPositions && Object.keys(tpPositions).length > 0) {
                cleaned.terminationPointPositions = Object.fromEntries(
                    Object.entries(tpPositions).filter(([, tpPosition]) =>
                        isValidNodePosition(tpPosition)
                    )
                );
                if (Object.keys(cleaned.terminationPointPositions).length === 0) {
                    delete cleaned.terminationPointPositions;
                }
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
            const nodeIds = new Set(cy.nodes('.topology-node').map((n) => n.id()));
            const linkIds = new Set(cy.edges().map((e) => e.id()));
            if (netAnn.nodes) {
                for (const id of Object.keys(netAnn.nodes)) {
                    if (!nodeIds.has(id)) {
                        delete netAnn.nodes[id];
                        continue;
                    }
                    const node = cy.getElementById(id);
                    const tpIds = new Set(
                        normalizeNodeTps(id, node.data('tps')).map((tp) => tp.id)
                    );
                    const positions = netAnn.nodes[id].terminationPointPositions;
                    if (positions) {
                        for (const tpId of Object.keys(positions)) {
                            if (!tpIds.has(tpId)) {
                                delete positions[tpId];
                            }
                        }
                        if (Object.keys(positions).length === 0) {
                            delete netAnn.nodes[id].terminationPointPositions;
                        }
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
            cy.nodes('.topology-node').forEach((n) => {
                const ann = getNodeAnnotation(n.id());
                const defaultSize = defaultNodeSize(
                    n.id(),
                    normalizeNodeTps(n.id(), n.data('tps'))
                );
                n.data('nodeWidth', ann.size?.width ?? defaultSize.width);
                n.data('nodeHeight', ann.size?.height ?? defaultSize.height);
                setOrRemoveData(n, 'customColor', ann.color);
                setOrRemoveData(
                    n,
                    'customShape',
                    ann.shape === 'roundrectangle' ? 'rectangle' : ann.shape
                );
                setOrRemoveData(n, 'customIcon', ann.icon);
                setOrRemoveData(n, 'iconImage', getNodeIconDataUri(ann.icon));
                const labelLayout = getNodeLabelLayout(ann.labelPosition);
                n.data('labelValign', labelLayout.valign);
                n.data('labelHalign', labelLayout.halign);
                n.data('labelMarginX', labelLayout.marginX);
                n.data('labelMarginY', labelLayout.marginY);
                const labelNode = cy.getElementById(topologyNodeLabelElementIds.get(n.id()));
                if (labelNode.length > 0) {
                    labelNode.data('labelValign', labelLayout.valign);
                    labelNode.data('labelHalign', labelLayout.halign);
                    labelNode.data('labelMarginX', labelLayout.marginX);
                    labelNode.data('labelMarginY', labelLayout.marginY);
                }
                syncTopologyNodeVisuals(n.id(), undefined, true);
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
            cy.nodes('.topology-node').forEach((node) => {
                const position = getNodeAnnotation(node.id()).position;
                if (isValidNodePosition(position)) {
                    node.position({ x: position.x, y: position.y });
                }
            });
            const nodePositions = new Map(
                cy.nodes('.topology-node').map((node) => [node.id(), { ...node.position() }])
            );
            cy.nodes('.termination-point').forEach((tpNode) => {
                const nodeId = tpNode.data('nodeId');
                const tpPosition =
                    getNodeAnnotation(nodeId).terminationPointPositions?.[tpNode.data('tpId')];
                const nodePosition = nodePositions.get(nodeId);
                if (isValidNodePosition(tpPosition) && nodePosition) {
                    tpNode.position({
                        x: nodePosition.x + tpPosition.x,
                        y: nodePosition.y + tpPosition.y
                    });
                }
            });
            cy.nodes('.topology-node').forEach((node) =>
                syncTopologyNodeVisuals(node.id())
            );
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
            cy.nodes('.topology-node').forEach((node) => {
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

        function saveTerminationPointPositions() {
            let changed = false;
            cy.nodes('.topology-node').forEach((node) => {
                const position = node.position();
                const oldAnnotation = getNodeAnnotation(node.id());
                const positions = {};
                normalizeNodeTps(node.id(), node.data('tps')).forEach((tp) => {
                    const tpNodeId = terminationPointElementIds.get(
                        terminationPointKey(node.id(), tp.id)
                    );
                    const tpNode = tpNodeId ? cy.getElementById(tpNodeId) : cy.collection();
                    if (tpNode.length > 0) {
                        const tpPosition = tpNode.position();
                        positions[tp.id] = {
                            x: tpPosition.x - position.x,
                            y: tpPosition.y - position.y
                        };
                    }
                });
                if (JSON.stringify(positions) !== JSON.stringify(oldAnnotation.terminationPointPositions ?? {})) {
                    setNodeAnnotation(node.id(), {
                        ...oldAnnotation,
                        terminationPointPositions: positions
                    });
                    changed = true;
                }
            });
            if (changed) {
                emitAnnotationsUpdate();
            }
        }

        function saveMovedTerminationPoint(tpNode) {
            const nodeId = tpNode.data('nodeId');
            const node = cy.getElementById(nodeId);
            if (node.length === 0) {
                return;
            }
            const annotation = getNodeAnnotation(nodeId);
            const positions = { ...(annotation.terminationPointPositions ?? {}) };
            const nodePosition = node.position();
            const tpPosition = tpNode.position();
            positions[tpNode.data('tpId')] = {
                x: tpPosition.x - nodePosition.x,
                y: tpPosition.y - nodePosition.y
            };
            setNodeAnnotation(nodeId, {
                ...annotation,
                terminationPointPositions: positions
            });
            saveNodePositions();
            emitAnnotationsUpdate();
        }

        function saveNodeSize(node) {
            const size = topologyNodeSize(node);
            setNodeAnnotation(node.id(), {
                ...getNodeAnnotation(node.id()),
                size
            });
            emitAnnotationsUpdate();
        }

        /**
         * Serializes the current Cytoscape graph back to the extension host so the YAML file
         * (and optionally `.annote.json`) is updated immediately.
         */
        function emitTopologyUpdate(includeAnnotations = false) {
            renderVlanSelect();
            refreshTerminationPointLabels();
            if (topologyNodesOverlap()) {
                runLayout();
            }
            const nodes = cy.nodes('.topology-node').map((n) => {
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
                source: e.data('sourceNode'),
                target: e.data('targetNode'),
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
                supportingNetworks: currentNetworkSupportingNetworks,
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
            const nodes = cy.nodes('.topology-node');
            if (nodes.length === 0) {
                return;
            }
            const columns = Math.ceil(Math.sqrt(nodes.length));
            const cellWidth =
                Math.max(...nodes.map((node) => topologyNodeSize(node).width)) + 80;
            const cellHeight =
                Math.max(...nodes.map((node) => topologyNodeSize(node).height)) + 80;
            nodes.forEach((node, index) => {
                const offsets = topologyNodeVisualOffsets(node.id());
                node.position({
                    x: (index % columns) * cellWidth,
                    y: Math.floor(index / columns) * cellHeight
                });
                syncTopologyNodeVisuals(node.id(), offsets);
            });
            saveNodePositions();
            saveTerminationPointPositions();
        }

        function topologyNodesOverlap() {
            const nodes = cy.nodes('.topology-node');
            const boxes = nodes.map((node) =>
                node.boundingBox({ includeLabels: true, includeOverlays: false })
            );
            return boxes.some((box, index) =>
                boxes.slice(index + 1).some(
                    (other) =>
                        box.x1 < other.x2 + 12 &&
                        box.x2 + 12 > other.x1 &&
                        box.y1 < other.y2 + 12 &&
                        box.y2 + 12 > other.y1
                )
            );
        }

        cy.on('grab', 'node.termination-point', (event) => {
            const tpNode = event.target;
            const nodeId = tpNode.data('nodeId');
            const node = cy.getElementById(nodeId);
            if (node.length > 0) {
                const position = node.position();
                const size = topologyNodeSize(node);
                terminationPointDragBounds.set(
                    tpNode.id(),
                    {
                        x1: position.x - size.width / 2,
                        x2: position.x + size.width / 2,
                        y1: position.y - size.height / 2,
                        y2: position.y + size.height / 2,
                        nodeId,
                        size,
                        offsets: topologyNodeVisualOffsets(nodeId)
                    }
                );
            }
        });
        cy.on('grab', 'node.topology-node', (event) => {
            const node = event.target;
            topologyNodeDragOrigins.set(node.id(), topologyNodeVisualOffsets(node.id()));
        });
        cy.on('drag', 'node.topology-node', (event) => {
            const node = event.target;
            const offsets = topologyNodeDragOrigins.get(node.id());
            if (offsets) {
                syncTopologyNodeVisuals(node.id(), offsets);
            }
        });
        cy.on('drag', 'node.termination-point', (event) => {
            const tpNode = event.target;
            const bounds = terminationPointDragBounds.get(tpNode.id());
            if (!bounds) {
                return;
            }
            const node = cy.getElementById(bounds.nodeId);
            if (node.length === 0) {
                return;
            }
            const halfWidth = tpNode.outerWidth() / 2;
            const halfHeight = tpNode.outerHeight() / 2;
            const portPosition = tpNode.position();
            const minX = Math.min(bounds.x1, portPosition.x - halfWidth - 4);
            const maxX = Math.max(bounds.x2, portPosition.x + halfWidth + 4);
            const minY = Math.min(bounds.y1, portPosition.y - halfHeight - 4);
            const maxY = Math.max(bounds.y2, portPosition.y + halfHeight + 4);
            const width = Math.max(120, maxX - minX);
            const height = Math.max(80, maxY - minY);
            node.data('nodeWidth', width);
            node.data('nodeHeight', height);
            node.position({ x: (minX + maxX) / 2, y: (minY + maxY) / 2 });
            if (
                width !== bounds.size.width ||
                height !== bounds.size.height ||
                node.position('x') !== (bounds.x1 + bounds.x2) / 2 ||
                node.position('y') !== (bounds.y1 + bounds.y2) / 2
            ) {
                syncTopologyNodeVisuals(bounds.nodeId, bounds.offsets);
                tpNode.position(portPosition);
            }
        });
        cy.on('free', 'node.topology-node', saveNodePositions);
        cy.on('free', 'node.topology-node', (event) => {
            topologyNodeDragOrigins.delete(event.target.id());
        });
        cy.on('free', 'node.termination-point', (event) => {
            const drag = terminationPointDragBounds.get(event.target.id());
            terminationPointDragBounds.delete(event.target.id());
            const node = drag ? cy.getElementById(drag.nodeId) : cy.collection();
            if (
                node.length > 0 &&
                (topologyNodeSize(node).width !== drag.size.width ||
                    topologyNodeSize(node).height !== drag.size.height)
            ) {
                saveNodePositions();
                saveNodeSize(node);
            }
            saveMovedTerminationPoint(event.target);
        });
