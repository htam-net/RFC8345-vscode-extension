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

        cy.on('cxttap', 'node.topology-node', (evt) => {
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
                        removeTopologyNodeVisualChildren(
                            node.id(),
                            normalizeNodeTps(node.id(), node.data('tps'))
                        );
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
