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

            const connectedEdges = cy
                .edges()
                .filter(
                    (e) => e.data('sourceNode') === oldId || e.data('targetNode') === oldId
                )
                .map((e) => ({
                    id: e.id(),
                    sourceNode: e.data('sourceNode') === oldId ? newId : e.data('sourceNode'),
                    targetNode: e.data('targetNode') === oldId ? newId : e.data('targetNode'),
                    sourceTp: e.data('sourceTp') ?? '',
                    targetTp: e.data('targetTp') ?? '',
                    supportingLinks: [...(e.data('supportingLinks') || [])],
                    l3Attributes: e.data('l3Attributes'),
                    l2Attributes: e.data('l2Attributes'),
                    extra: e.data('extra')
                }));

            removeTopologyNodeVisualChildren(oldId, tps);
            oldNode.remove();

            cy.add(
                createTopologyNodeElements(
                    {
                        id: newId,
                        tps,
                        supportingNodes,
                        l3Attributes,
                        l2Attributes,
                        extra,
                        hasDependencies: computeNodeHasDeps(tps, supportingNodes)
                    },
                    pos
                )
            );

            connectedEdges.forEach((edgeData) => {
                cy.add(createLinkElement({
                    ...edgeData,
                    hasDependencies: edgeData.supportingLinks.length > 0
                }));
            });

            // Update any intra-network supporting-node / supporting-termination-point references
            cy.nodes('.topology-node').forEach((n) => {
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
            applyNodePositionsFromAnnotations();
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
                sourceNode: oldEdge.data('sourceNode'),
                targetNode: oldEdge.data('targetNode'),
                sourceTp: oldEdge.data('sourceTp') ?? '',
                targetTp: oldEdge.data('targetTp') ?? '',
                supportingLinks: [...(oldEdge.data('supportingLinks') || [])],
                l3Attributes,
                l2Attributes,
                extra: oldEdge.data('extra')
            };

            oldEdge.remove();
            cy.add(createLinkElement({
                ...data,
                hasDependencies: data.supportingLinks.length > 0
            }));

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
