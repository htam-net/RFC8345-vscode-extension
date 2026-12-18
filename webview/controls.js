        // --- Graph Actions and Extension Host Messages ---
        function openCreateLinkModal(sourceNode, targetNode) {
            const sourceId = sourceNode.id();
            const targetId = targetNode.id();
            const sourceTps = normalizeNodeTps(sourceId, sourceNode.data('tps'));
            const targetTps = normalizeNodeTps(targetId, targetNode.data('tps'));

            let linkIndex = cy.edges().length + 1;
            let suggestedLinkId = `link-${sourceId}-to-${targetId}-${linkIndex}`;
            while (cy.getElementById(suggestedLinkId).length > 0) {
                linkIndex++;
                suggestedLinkId = `link-${sourceId}-to-${targetId}-${linkIndex}`;
            }

            openModal(`Créer un lien entre « ${sourceId} » et « ${targetId} »`, (body, footer) => {
                const linkIdRow = document.createElement('div');
                linkIdRow.className = 'field-row';
                const linkIdLabel = document.createElement('label');
                linkIdLabel.textContent = 'link-id :';
                const linkIdInput = document.createElement('input');
                linkIdInput.type = 'text';
                linkIdInput.value = suggestedLinkId;
                linkIdRow.append(linkIdLabel, linkIdInput);

                const makeTpSelect = (tps) => {
                    const select = document.createElement('select');
                    const placeholder = document.createElement('option');
                    placeholder.value = '';
                    placeholder.textContent = 'Sans interface (rattacher au nœud)';
                    placeholder.selected = true;
                    select.appendChild(placeholder);
                    tps.forEach((tp) => {
                        const option = document.createElement('option');
                        option.value = tp.id;
                        option.textContent = tp.id;
                        select.appendChild(option);
                    });
                    return select;
                };

                const sourceRow = document.createElement('div');
                sourceRow.className = 'field-row';
                const sourceLabel = document.createElement('label');
                sourceLabel.textContent = `Extrémité source (${sourceId}, interface facultative) :`;
                const sourceSelect = makeTpSelect(sourceTps);
                sourceRow.append(sourceLabel, sourceSelect);

                const targetRow = document.createElement('div');
                targetRow.className = 'field-row';
                const targetLabel = document.createElement('label');
                targetLabel.textContent = `Extrémité destination (${targetId}, interface facultative) :`;
                const targetSelect = makeTpSelect(targetTps);
                targetRow.append(targetLabel, targetSelect);

                const error = document.createElement('div');
                error.className = 'inline-error';
                body.append(linkIdRow, sourceRow, targetRow, error);

                const submit = () => {
                    const linkId = linkIdInput.value.trim();
                    if (!linkId) {
                        error.textContent = 'Renseignez le link-id.';
                        error.classList.add('visible');
                        return;
                    }
                    if (cy.getElementById(linkId).length > 0) {
                        error.textContent = `L’identifiant de lien « ${linkId} » existe déjà.`;
                        error.classList.add('visible');
                        return;
                    }

                    const currentSource = cy.getElementById(sourceId);
                    const currentTarget = cy.getElementById(targetId);
                    const sourceHasTp =
                        currentSource.length > 0 &&
                        (!sourceSelect.value ||
                            normalizeNodeTps(sourceId, currentSource.data('tps')).some(
                                (tp) => tp.id === sourceSelect.value
                            ));
                    const targetHasTp =
                        currentTarget.length > 0 &&
                        (!targetSelect.value ||
                            normalizeNodeTps(targetId, currentTarget.data('tps')).some(
                                (tp) => tp.id === targetSelect.value
                            ));
                    if (!sourceHasTp || !targetHasTp) {
                        error.textContent =
                            'Une des interfaces sélectionnées n’existe plus sur son nœud.';
                        error.classList.add('visible');
                        return;
                    }

                    cy.add(createLinkElement({
                        id: linkId,
                        sourceNode: sourceId,
                        targetNode: targetId,
                        sourceTp: sourceSelect.value,
                        targetTp: targetSelect.value,
                        supportingLinks: [],
                        hasDependencies: false
                    }));
                    closeModal();
                    emitTopologyUpdate();
                };

                footer.append(
                    makeButton('Annuler', 'secondary', closeModal),
                    makeButton('Créer le lien', '', submit)
                );
            });
        }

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
            const nextNetworkId = e.target.value.trim() || 'network-1';
            if (
                allNetworks.some(
                    (network, index) =>
                        index !== currentNetworkIndex && network.networkId === nextNetworkId
                )
            ) {
                e.target.value = oldNetworkId;
                vscode.postMessage({
                    type: 'notifyError',
                    message: `Le réseau « ${nextNetworkId} » existe déjà.`
                });
                return;
            }
            currentNetworkId = nextNetworkId;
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
            let idx = cy.nodes('.topology-node').length + 1;
            let nodeId = `node-${idx}`;
            while (cy.getElementById(nodeId).length > 0) {
                idx++;
                nodeId = `node-${idx}`;
            }

            const existingNodes = cy.nodes('.topology-node');
            const position =
                existingNodes.length > 0
                    ? {
                          x: Math.max(...existingNodes.map((node) => node.position('x'))) + 240,
                          y: existingNodes[0].position('y')
                      }
                    : { x: 0, y: 0 };
            cy.elements().unselect();
            cy.add(
                createTopologyNodeElements(
                    {
                    id: nodeId,
                    tps: [],
                    supportingNodes: [],
                    hasDependencies: false
                    },
                    position,
                    new Set(cy.elements().map((element) => element.id()))
                )
            );
            const addedNode = cy.getElementById(nodeId);
            addedNode.select();
            applyAnnotationsToGraph();
            runLayout();
            emitTopologyUpdate();
            if (
                allNetworks.some(
                    (network) =>
                        network.networkId !== currentNetworkId && network.nodes.length > 0
                )
            ) {
                openNodeDependenciesModal(nodeId);
            }
        });

        document.getElementById('addTerminationPointBtn').addEventListener('click', () => {
            const selectedNodes = cy.nodes('.topology-node:selected');
            if (selectedNodes.length !== 1) {
                vscode.postMessage({
                    type: 'notifyError',
                    message: 'Sélectionnez exactement 1 nœud pour lui ajouter une interface (TP).'
                });
                return;
            }

            const node = selectedNodes[0];
            const nodeId = node.id();
            const tps = normalizeNodeTps(nodeId, node.data('tps'));
            let nextIndex = tps.length + 1;
            let suggestedTpId = `${nodeId}-tp${nextIndex}`;
            while (tps.some((tp) => tp.id === suggestedTpId)) {
                nextIndex++;
                suggestedTpId = `${nodeId}-tp${nextIndex}`;
            }

            openModal(`Ajouter une interface au nœud « ${nodeId} »`, (body, footer) => {
                const row = document.createElement('div');
                row.className = 'field-row';
                const label = document.createElement('label');
                label.textContent = 'Identifiant de l’interface (tp-id) :';
                const input = document.createElement('input');
                input.type = 'text';
                input.value = suggestedTpId;

                const error = document.createElement('div');
                error.className = 'inline-error';
                row.append(label, input);
                body.append(row, error);

                const submit = () => {
                    const tpId = input.value.trim();
                    if (!tpId) {
                        error.textContent = 'Le tp-id ne peut pas être vide.';
                        error.classList.add('visible');
                        return;
                    }

                    const currentNode = cy.getElementById(nodeId);
                    if (currentNode.length === 0) {
                        closeModal();
                        vscode.postMessage({
                            type: 'notifyError',
                            message: `Le nœud « ${nodeId} » n’existe plus.`
                        });
                        return;
                    }

                    const currentTps = normalizeNodeTps(nodeId, currentNode.data('tps'));
                    if (currentTps.some((tp) => tp.id === tpId)) {
                        error.textContent = `Le tp-id « ${tpId} » existe déjà sur ce nœud.`;
                        error.classList.add('visible');
                        return;
                    }

                    const oldTps = [...currentTps];
                    currentTps.push({ id: tpId, supportingTps: [] });
                    currentNode.data('tps', currentTps);
                    syncTerminationPointElements(nodeId, oldTps, currentTps, new Map());
                    closeModal();
                    emitTopologyUpdate();
                };

                input.addEventListener('keydown', (event) => {
                    if (event.key === 'Enter') {
                        event.preventDefault();
                        submit();
                    }
                });
                footer.append(
                    makeButton('Annuler', 'secondary', closeModal),
                    makeButton('Ajouter', '', submit)
                );
                setTimeout(() => input.focus(), 0);
            });
        });

        document.getElementById('addSubInterfaceBtn').addEventListener('click', () => {
            const selectedNodes = cy.nodes('.topology-node:selected');
            if (selectedNodes.length !== 1) {
                vscode.postMessage({
                    type: 'notifyError',
                    message: 'Select exactly one node to add a sub-interface.'
                });
                return;
            }

            const node = selectedNodes[0];
            const nodeId = node.id();
            const eligibleNetworks = allNetworks.filter(
                (network) =>
                    network.networkId !== currentNetworkId &&
                    network.nodes.some((underlayNode) => underlayNode.tps.length > 0)
            );
            if (eligibleNetworks.length === 0) {
                vscode.postMessage({
                    type: 'notifyError',
                    message: 'Add a lower-layer network with at least one interface first.'
                });
                return;
            }

            const networkOptions = eligibleNetworks.map((network) => {
                const layers = networkLayerLabels(network.networkTypes);
                return {
                    value: network.networkId,
                    label: layers.length > 0
                        ? `${network.networkId} (${layers.join(' + ')})`
                        : network.networkId
                };
            });
            const defaultNetwork =
                currentNetworkSupportingNetworks.find((networkRef) =>
                    eligibleNetworks.some((network) => network.networkId === networkRef)
                ) || eligibleNetworks[0].networkId;

            openModal(`Add sub-interface to "${nodeId}"`, (body, footer) => {
                const networkSelect = addFieldSelect(
                    body,
                    'Underlying network:',
                    networkOptions,
                    defaultNetwork
                );
                const underlayNodeSelect = addFieldSelect(body, 'Underlying node:', [], '');
                const underlayTpSelect = addFieldSelect(body, 'Physical interface:', [], '');
                const tpInput = addFieldInput(
                    body,
                    'Sub-interface tp-id:',
                    '',
                    'For example: Gi0/0/1.100'
                );
                const ipInput = addFieldInput(
                    body,
                    'ip-address:',
                    '',
                    'Optional; separate multiple addresses with commas'
                );
                const error = document.createElement('div');
                error.className = 'inline-error';
                body.appendChild(error);

                const setOptions = (select, options, placeholder) => {
                    select.innerHTML = '';
                    const empty = document.createElement('option');
                    empty.value = '';
                    empty.textContent = placeholder;
                    select.appendChild(empty);
                    options.forEach((item) => {
                        const option = document.createElement('option');
                        option.value = item.value;
                        option.textContent = item.label;
                        select.appendChild(option);
                    });
                    if (options.length > 0) {
                        select.value = options[0].value;
                    }
                };

                const refreshUnderlayNodes = () => {
                    const network = eligibleNetworks.find(
                        (item) => item.networkId === networkSelect.value
                    );
                    const nodes = network?.nodes ?? [];
                    setOptions(
                        underlayNodeSelect,
                        nodes.map((underlayNode) => ({
                            value: underlayNode.id,
                            label: underlayNode.id
                        })),
                        'Select an underlying node'
                    );
                    refreshUnderlayTps();
                };
                const refreshUnderlayTps = () => {
                    const network = eligibleNetworks.find(
                        (item) => item.networkId === networkSelect.value
                    );
                    const underlayNode = network?.nodes.find(
                        (item) => item.id === underlayNodeSelect.value
                    );
                    const tps = underlayNode?.tps ?? [];
                    setOptions(
                        underlayTpSelect,
                        tps.map((tpId) => ({ value: tpId, label: tpId })),
                        'Select a physical interface'
                    );
                    if (underlayTpSelect.value) {
                        tpInput.value = `${underlayTpSelect.value}.100`;
                    }
                };
                networkSelect.addEventListener('change', refreshUnderlayNodes);
                underlayNodeSelect.addEventListener('change', refreshUnderlayTps);
                refreshUnderlayNodes();

                const submit = () => {
                    const tpId = tpInput.value.trim();
                    const networkRef = networkSelect.value;
                    const nodeRef = underlayNodeSelect.value;
                    const tpRef = underlayTpSelect.value;
                    if (!tpId || !networkRef || !nodeRef || !tpRef) {
                        error.textContent =
                            'Enter a sub-interface ID and select the underlying network, node, and interface.';
                        error.classList.add('visible');
                        return;
                    }
                    const oldTps = normalizeNodeTps(nodeId, node.data('tps'));
                    if (oldTps.some((tp) => tp.id === tpId)) {
                        error.textContent = `The termination point "${tpId}" already exists on this node.`;
                        error.classList.add('visible');
                        return;
                    }

                    const underlayNetwork = allNetworks.find(
                        (network) => network.networkId === networkRef
                    );
                    const underlayNode = underlayNetwork?.nodes.find(
                        (item) => item.id === nodeRef
                    );
                    if (!underlayNode?.tps.includes(tpRef)) {
                        error.textContent = 'The selected physical interface no longer exists.';
                        error.classList.add('visible');
                        return;
                    }

                    const nextTps = [
                        ...oldTps,
                        {
                            id: tpId,
                            supportingTps: [{ networkRef, nodeRef, tpRef }],
                            l3Attributes: {
                                ipAddress: parseCommaStrings(ipInput.value)
                            }
                        }
                    ];
                    const supportingNodes = [...(node.data('supportingNodes') || [])];
                    if (
                        !supportingNodes.some(
                            (item) =>
                                item.networkRef === networkRef && item.nodeRef === nodeRef
                        )
                    ) {
                        supportingNodes.push({ networkRef, nodeRef });
                    }
                    const nextNetworkTypes = {
                        ...currentNetworkTypes,
                        l3UnicastTopology: true
                    };
                    const nextSupportingNetworks = currentNetworkSupportingNetworks.includes(
                        networkRef
                    )
                        ? currentNetworkSupportingNetworks
                        : [...currentNetworkSupportingNetworks, networkRef];

                    node.data('tps', nextTps);
                    node.data('supportingNodes', supportingNodes);
                    node.data('hasDependencies', computeNodeHasDeps(nextTps, supportingNodes));
                    currentNetworkTypes = nextNetworkTypes;
                    currentNetworkSupportingNetworks = nextSupportingNetworks;
                    syncTerminationPointElements(nodeId, oldTps, nextTps, new Map());
                    updateNetworkPropsButtonLabel();
                    closeModal();
                    emitTopologyUpdate();
                };

                footer.append(
                    makeButton('Cancel', 'secondary', closeModal),
                    makeButton('Add sub-interface', '', submit)
                );
            });
        });

        document.getElementById('linkSelectedBtn').addEventListener('click', () => {
            const selectedNodes = cy.nodes('.topology-node:selected');
            if (selectedNodes.length !== 2) {
                vscode.postMessage({
                    type: 'notifyError',
                    message: 'Sélectionnez exactement 2 nœuds pour créer un lien RFC 8345.'
                });
                return;
            }

            openCreateLinkModal(selectedNodes[0], selectedNodes[1]);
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
                selected.nodes('.topology-node').forEach((node) => {
                    removeTopologyNodeVisualChildren(
                        node.id(),
                        normalizeNodeTps(node.id(), node.data('tps'))
                    );
                });
                selected.remove();
                pruneNetworkAnnotations();
                emitTopologyUpdate(true);
            }
        });

        const zoomGraph = (factor) => {
            const container = cy.container();
            const level = Math.max(
                cy.minZoom(),
                Math.min(cy.maxZoom(), cy.zoom() * factor)
            );
            cy.zoom({
                level,
                renderedPosition: {
                    x: container.clientWidth / 2,
                    y: container.clientHeight / 2
                }
            });
        };
        const centerGraphInView = () => {
            const elements = cy.elements();
            if (elements.length > 0) {
                cy.fit(elements, 40);
            }
        };

        document.getElementById('zoomInBtn').addEventListener('click', () => zoomGraph(1.2));
        document.getElementById('zoomOutBtn').addEventListener('click', () => zoomGraph(1 / 1.2));
        document.getElementById('centerViewBtn').addEventListener('click', centerGraphInView);
        document.getElementById('layoutBtn').addEventListener('click', () => {
            runLayout();
            centerGraphInView();
        });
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
                currentNetworkSupportingNetworks = payload.supportingNetworks || [];
                allNetworks = Array.isArray(payload.allNetworks)
                    ? payload.allNetworks
                    : [{
                        networkId: currentNetworkId,
                        networkTypes: currentNetworkTypes,
                        supportingNetworks: currentNetworkSupportingNetworks,
                        nodes: [],
                        links: []
                    }];
                if (payload.annotations) {
                    annotationsFile = payload.annotations;
                }

                networkIdInput.value = currentNetworkId;
                renderNetworkSelect();
                updateNetworkPropsButtonLabel();

                // Preserve existing node coordinates across external YAML text edits on the same network
                const savedPositions = {};
                if (!isSwitchingNetwork) {
                    cy.nodes('.topology-node').forEach((n) => {
                        savedPositions[n.id()] = { ...n.position() };
                    });
                }
                const hadAllPositions =
                    !isSwitchingNetwork &&
                    cy.nodes('.topology-node').length > 0 &&
                    payload.nodes.every((n) => Boolean(savedPositions[n.id]));
                const hadAllAnnotatedPositions =
                    payload.nodes.length > 0 &&
                    payload.nodes.every((n) =>
                        isValidNodePosition(getNodeAnnotation(n.id).position)
                    );

                const elements = [];
                terminationPointElementIds.clear();
                topologyNodeLabelElementIds.clear();
                nextTerminationPointElementId = 0;
                const reservedIds = new Set([
                    ...payload.nodes.map((node) => node.id),
                    ...payload.links.map((link) => link.id)
                ]);
                let initialNodeIndex = 0;
                for (const n of payload.nodes) {
                    const tps = normalizeNodeTps(n.id, n.tps);
                    const supportingNodes = Array.isArray(n.supportingNodes) ? n.supportingNodes : [];
                    const savedPosition =
                        savedPositions[n.id] ?? getNodeAnnotation(n.id).position;
                    const nodePosition = isValidNodePosition(savedPosition)
                        ? savedPosition
                        : {
                              x: (initialNodeIndex % 4) * 260,
                              y: Math.floor(initialNodeIndex / 4) * 220
                          };
                    initialNodeIndex++;
                    const nodeElements = createTopologyNodeElements({
                            id: n.id,
                            tps,
                            supportingNodes,
                            l3Attributes: n.l3Attributes,
                            l2Attributes: n.l2Attributes,
                            extra: n.extra,
                            hasDependencies: computeNodeHasDeps(tps, supportingNodes),
                            size: getNodeAnnotation(n.id).size,
                            terminationPointPositions:
                                getNodeAnnotation(n.id).terminationPointPositions
                        }, nodePosition, reservedIds
                    );
                    elements.push(...nodeElements);
                }
                for (const l of payload.links) {
                    const supportingLinks = Array.isArray(l.supportingLinks) ? l.supportingLinks : [];
                    elements.push(createLinkElement({
                            id: l.id,
                            sourceNode: l.source,
                            targetNode: l.target,
                            sourceTp: l.sourceTp ?? '',
                            targetTp: l.targetTp ?? '',
                            supportingLinks,
                            l3Attributes: l.l3Attributes,
                            l2Attributes: l.l2Attributes,
                            extra: l.extra,
                            hasDependencies: supportingLinks.length > 0
                        }));
                }

                cy.elements().remove();
                cy.add(elements);
                applyNodePositionsFromAnnotations();
                refreshTerminationPointLabels();
                applyAnnotationsToGraph();
                renderVlanSelect();
                if (
                    payload.nodes.length > 0 &&
                    ((!hadAllPositions && !hadAllAnnotatedPositions) || topologyNodesOverlap())
                ) {
                    runLayout();
                }
                renderPropertiesPanel();
            }
        });

        renderPropertiesPanel();

        // Notify the extension host that the webview script is ready to receive initial state
        vscode.postMessage({ type: 'ready' });
