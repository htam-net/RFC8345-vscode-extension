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
            { value: '', label: 'Par défaut (rectangle)' },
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
            const selectedNodes = cy.nodes('.topology-node:selected');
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
                        node.data('l3Attributes', nextL3);
                        node.data('l2Attributes', nextL2);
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
