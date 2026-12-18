        // --- Property Panel ---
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
            emitTopologyUpdate();
        }

        function updateTerminationPointProperty(node, tpId, category, property, value) {
            const tps = normalizeNodeTps(node.id(), node.data('tps')).map((tp) => {
                if (tp.id !== tpId) {
                    return tp;
                }
                return {
                    ...tp,
                    [category]: {
                        ...(tp[category] || {}),
                        [property]: value
                    }
                };
            });
            node.data('tps', tps);
            emitTopologyUpdate();
        }

        function renderNodeTerminationPointProperties(node, layer, selectedTpId) {
            const tps = normalizeNodeTps(node.id(), node.data('tps')).filter(
                (tp) => !selectedTpId || tp.id === selectedTpId
            );
            if (tps.length === 0) {
                return;
            }

            const heading = document.createElement('div');
            heading.className = 'section-title';
            heading.textContent = `Interfaces (termination-point) — Layer ${layer}`;
            propertiesContent.appendChild(heading);

            tps.forEach((tp) => {
                const section = document.createElement('div');
                section.className = 'section';
                const title = document.createElement('div');
                title.className = 'section-subtitle';
                title.textContent = `tp-id : ${tp.id}`;
                section.appendChild(title);

                if (layer === 3) {
                    const attrs = tp.l3Attributes || {};
                    addPropertyTextField(
                        section,
                        'ip-address :',
                        (attrs.ipAddress || []).join(', '),
                        (value) =>
                            updateTerminationPointProperty(
                                node,
                                tp.id,
                                'l3Attributes',
                                'ipAddress',
                                parseCommaStrings(value)
                            ),
                        'Adresses séparées par des virgules'
                    );
                    addPropertyTextField(
                        section,
                        'unnumbered-id :',
                        attrs.unnumberedId === undefined ? '' : String(attrs.unnumberedId),
                        (value) =>
                            updateTerminationPointProperty(
                                node,
                                tp.id,
                                'l3Attributes',
                                'unnumberedId',
                                parseOptionalNumber(value)
                            ),
                        'Identifiant numérique',
                        'number'
                    );
                    addPropertyTextField(
                        section,
                        'interface-name :',
                        attrs.interfaceName,
                        (value) =>
                            updateTerminationPointProperty(
                                node,
                                tp.id,
                                'l3Attributes',
                                'interfaceName',
                                parseOptionalString(value)
                            ),
                        'Nom de l’interface'
                    );
                } else {
                    const attrs = tp.l2Attributes || {};
                    addPropertyTextField(
                        section,
                        'description :',
                        attrs.extra?.description,
                        (value) => {
                            const extra = { ...(attrs.extra || {}) };
                            const description = parseOptionalString(value);
                            if (description) {
                                extra.description = description;
                            } else {
                                delete extra.description;
                            }
                            updateTerminationPointProperty(
                                node,
                                tp.id,
                                'l2Attributes',
                                'extra',
                                Object.keys(extra).length > 0 ? extra : undefined
                            );
                        },
                        'Physical interface description'
                    );
                    addPropertyTextField(
                        section,
                        'interface-name :',
                        attrs.interfaceName,
                        (value) =>
                            updateTerminationPointProperty(
                                node,
                                tp.id,
                                'l2Attributes',
                                'interfaceName',
                                parseOptionalString(value)
                            ),
                        'Nom de l’interface'
                    );
                    addPropertyTextField(
                        section,
                        'mac-address :',
                        attrs.macAddress,
                        (value) =>
                            updateTerminationPointProperty(
                                node,
                                tp.id,
                                'l2Attributes',
                                'macAddress',
                                parseOptionalString(value)
                            ),
                        'Adresse MAC'
                    );
                    addPropertyTextField(
                        section,
                        'port-number :',
                        (attrs.portNumber || []).join(', '),
                        (value) =>
                            updateTerminationPointProperty(
                                node,
                                tp.id,
                                'l2Attributes',
                                'portNumber',
                                parseCommaNumbers(value)
                            ),
                        'Nombres séparés par des virgules'
                    );
                    addPropertyTextField(
                        section,
                        'unnumbered-id :',
                        (attrs.unnumberedId || []).join(', '),
                        (value) =>
                            updateTerminationPointProperty(
                                node,
                                tp.id,
                                'l2Attributes',
                                'unnumberedId',
                                parseCommaNumbers(value)
                            ),
                        'Identifiants séparés par des virgules'
                    );
                    addPropertyTextField(
                        section,
                        'encapsulation-type :',
                        attrs.encapsulationType,
                        (value) =>
                            updateTerminationPointProperty(
                                node,
                                tp.id,
                                'l2Attributes',
                                'encapsulationType',
                                parseOptionalString(value)
                            ),
                        'Type d’encapsulation'
                    );
                }
                propertiesContent.appendChild(section);
            });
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
            const isTerminationPoint = element.hasClass('termination-point');
            const node = isTerminationPoint
                ? cy.getElementById(element.data('nodeId'))
                : element;
            const tpId = isTerminationPoint ? element.data('tpId') : undefined;
            const objectType = isTerminationPoint ? 'Interface' : isNode ? 'Nœud' : 'Lien';
            const objectId = isTerminationPoint ? tpId : element.id();
            propertiesHeading.textContent = `${objectType} : ${objectId}`;

            if (activePropertyTab === 'physical') {
                if (isTerminationPoint) {
                    addPropertyInfo(propertiesContent, 'tp-id :', tpId);
                    addPropertyInfo(propertiesContent, 'Nœud :', node.id());
                    return;
                }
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
                        makeButton('Interfaces et références aux couches…', 'secondary', () =>
                            openNodeDependenciesModal(objectId)
                        )
                    );
                } else {
                    addPropertyInfo(
                        propertiesContent,
                        'source / source-tp :',
                        `${element.data('sourceNode')} / ${element.data('sourceTp') || '—'}`
                    );
                    addPropertyInfo(
                        propertiesContent,
                        'destination / dest-tp :',
                        `${element.data('targetNode')} / ${element.data('targetTp') || '—'}`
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
                if (isTerminationPoint) {
                    renderNodeTerminationPointProperties(node, 3, tpId);
                    return;
                }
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
                    renderNodeTerminationPointProperties(element, 3);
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

            if (isTerminationPoint) {
                renderNodeTerminationPointProperties(node, 2, tpId);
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
                renderNodeTerminationPointProperties(element, 2);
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
        cy.on(
            'select unselect remove',
            'node.topology-node, node.termination-point, edge',
            renderPropertiesPanel
        );
