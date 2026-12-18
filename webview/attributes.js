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

                const supportingSection = document.createElement('div');
                supportingSection.className = 'section';
                const supportingTitle = document.createElement('div');
                supportingTitle.className = 'section-title';
                supportingTitle.textContent = 'Underlying networks (supporting-network)';
                const supportingHint = document.createElement('div');
                supportingHint.className = 'section-subtitle';
                supportingHint.textContent =
                    'Select the lower-layer networks that support this network.';
                const supportingList = document.createElement('div');
                supportingList.className = 'item-list';
                const selectedSupportingNetworks = new Set(
                    currentNetworkSupportingNetworks.filter((id) => id !== currentNetworkId)
                );
                const availableNetworks = allNetworks.filter(
                    (network) => network.networkId !== currentNetworkId
                );
                if (availableNetworks.length === 0) {
                    const empty = document.createElement('div');
                    empty.className = 'empty-state';
                    empty.textContent = 'Add another network to define a supporting-network relationship.';
                    supportingList.appendChild(empty);
                }
                availableNetworks.forEach((network) => {
                    const row = document.createElement('label');
                    row.style.display = 'flex';
                    row.style.alignItems = 'center';
                    row.style.gap = '8px';
                    row.style.cursor = 'pointer';
                    const checkbox = document.createElement('input');
                    checkbox.type = 'checkbox';
                    checkbox.checked = selectedSupportingNetworks.has(network.networkId);
                    checkbox.style.flex = '0 0 auto';
                    checkbox.addEventListener('change', () => {
                        if (checkbox.checked) {
                            selectedSupportingNetworks.add(network.networkId);
                        } else {
                            selectedSupportingNetworks.delete(network.networkId);
                        }
                    });
                    const layerLabels = networkLayerLabels(network.networkTypes);
                    const label = document.createElement('span');
                    label.textContent = layerLabels.length > 0
                        ? `${network.networkId} (${layerLabels.join(' + ')})`
                        : network.networkId;
                    row.append(checkbox, label);
                    supportingList.appendChild(row);
                });
                supportingSection.append(supportingTitle, supportingHint, supportingList);

                const reverseSection = document.createElement('div');
                reverseSection.className = 'section';
                const reverseTitle = document.createElement('div');
                reverseTitle.className = 'section-title';
                reverseTitle.textContent = 'Referencing L2 / L3 networks';
                const reverseHint = document.createElement('div');
                reverseHint.className = 'section-subtitle';
                reverseHint.textContent =
                    'Networks that use this network as an RFC 8345 supporting-network.';
                const reverseList = document.createElement('div');
                reverseList.className = 'item-list';
                const referencingNetworks = allNetworks.filter(
                    (network) =>
                        network.networkId !== currentNetworkId &&
                        (network.supportingNetworks || []).includes(currentNetworkId)
                );
                if (referencingNetworks.length === 0) {
                    const empty = document.createElement('div');
                    empty.className = 'empty-state';
                    empty.textContent = 'No L2 or L3 network references this network.';
                    reverseList.appendChild(empty);
                } else {
                    referencingNetworks.forEach((network) => {
                        const card = document.createElement('div');
                        card.className = 'item-card';
                        const layerLabels = networkLayerLabels(network.networkTypes);
                        card.textContent = layerLabels.length > 0
                            ? `${network.networkId} (${layerLabels.join(' + ')})`
                            : network.networkId;
                        reverseList.appendChild(card);
                    });
                }
                reverseSection.append(reverseTitle, reverseHint, reverseList);

                body.append(typeSec, l3Sec, l2Sec, supportingSection, reverseSection);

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
                        currentNetworkSupportingNetworks = [...selectedSupportingNetworks];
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
                    const tpL2DescriptionIn = addFieldInput(
                        l2TpSub,
                        'description :',
                        l2Tp.extra?.description ?? '',
                        'Description de l’interface'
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
                        tpEncapIn,
                        tpL2DescriptionIn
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
                                extra: {
                                    ...(b.tp.l2Attributes?.extra || {}),
                                    description: parseOptionalString(b.tpL2DescriptionIn.value)
                                },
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
