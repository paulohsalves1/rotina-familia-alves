// [js/documentos.js] Cofre de documentos e espelho Saúde/Apoio (separado do index.html na V3.68)
    // ============================================================================
    // 15E. 🔐 COFRE DE DOCUMENTOS IMPORTANTES + ESPELHO SAÚDE & APOIO
    // ============================================================================
    function setDocumentosFilter(pessoa) {
      selectedDocumentosFilter = pessoa;
      renderDocumentosVault();
    }

    async function copyDocumentNumber(docId) {
      const doc = (appState.documentos || []).find(d => d.id === docId);
      if (!doc || !doc.numero) {
        showToast('Este documento ainda não tem número cadastrado.', true);
        return;
      }
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(doc.numero);
        }
        showToast(`📋 Número de "${doc.titulo}" copiado!`);
      } catch (e) {
        showToast('Não foi possível copiar automaticamente.', true);
      }
    }

    function openModalDocumento(editId = null) {
      const doc = editId ? (appState.documentos || []).find(d => d.id === editId) : null;
      const defaultPessoa = doc ? (doc.pessoa || 'Duda') : (selectedDocumentosFilter !== 'Todos' ? selectedDocumentosFilter : 'Duda');
      const defaultEssencial = doc ? (doc.essencialDuda ? 'sim' : 'nao') : (defaultPessoa === 'Duda' ? 'sim' : 'nao');

      openSheet(doc ? 'Editar Documento ✏️' : 'Novo Documento no Cofre 🔐', `
        <label>Pessoa / Categoria</label>
        ${renderIntegrantesChips(defaultPessoa, 'inp-doc-pessoa')}

        <label>Nome do Documento</label>
        <input type="text" id="inp-doc-titulo" value="${escapeHTML(doc ? doc.titulo : '')}" placeholder="Ex: Carteirinha Plano, Cartão SUS, CPF, RG, Apólice..." />

        <label>Número / Código</label>
        <input type="text" id="inp-doc-numero" value="${escapeHTML(doc ? (doc.numero || '') : '')}" placeholder="Ex: 0045.8899.12 ou 123.456.789-00" />

        <label>Validade / Informação Extra (opcional)</label>
        <input type="text" id="inp-doc-validade" value="${escapeHTML(doc ? (doc.validade || '') : '')}" placeholder="Ex: Val. 12/2028 · Órgão Emissor SSP" />

        <label>Link do Anexo / PDF / Drive (opcional)</label>
        <input type="url" id="inp-doc-link" value="${escapeHTML(doc ? (doc.linkAnexo || '') : '')}" placeholder="https://drive.google.com/..." />

        <label>Espelhar na Ficha de Saúde & Rede de Apoio (Duda)?</label>
        <div class="chip-group">
          <button type="button" class="chip-opt ${defaultEssencial === 'sim' ? 'selected' : ''}" data-val="sim" onclick="selectChip(this, 'inp-doc-essencial')">🩺 Sim · Exibir na Saúde e Apoio</button>
          <button type="button" class="chip-opt ${defaultEssencial === 'nao' ? 'selected' : ''}" data-val="nao" onclick="selectChip(this, 'inp-doc-essencial')">🔒 Não · Apenas no Cofre</button>
        </div>
        <input type="hidden" id="inp-doc-essencial" value="${defaultEssencial}" />
      `, () => {
        const pessoa = document.getElementById('inp-doc-pessoa').value || 'Duda';
        const titulo = document.getElementById('inp-doc-titulo').value.trim();
        const numero = document.getElementById('inp-doc-numero').value.trim();
        const validade = document.getElementById('inp-doc-validade').value.trim();
        const linkAnexo = document.getElementById('inp-doc-link').value.trim();
        const essencialDuda = document.getElementById('inp-doc-essencial').value === 'sim';

        if (!titulo) { showSheetError('Informe o nome do documento.'); return false; }

        if (!Array.isArray(appState.documentos)) appState.documentos = [];
        if (doc) {
          doc.pessoa = pessoa;
          doc.titulo = titulo;
          doc.numero = numero;
          doc.validade = validade;
          doc.linkAnexo = linkAnexo;
          doc.essencialDuda = essencialDuda;
        } else {
          appState.documentos.unshift({
            id: Date.now(),
            pessoa,
            titulo,
            numero,
            validade,
            linkAnexo,
            observacao: '',
            essencialDuda
          });
        }
        saveState(['documentos']);
        showToast(doc ? 'Documento atualizado!' : 'Documento salvo no cofre!');
      });
    }

    function deleteDocumento(id) {
      openConfirmSheet('Excluir Documento', 'Remover este documento do cofre?', () => {
        appState.documentos = (appState.documentos || []).filter(d => d.id !== id);
        saveState(['documentos']);
        showToast('Documento removido.');
      }, 'Excluir', true);
    }

    function renderDocumentosVault() {
      const pillsEl = document.getElementById('documentos-filter-pills');
      const listEl = document.getElementById('documentos-vault-list');
      if (!pillsEl || !listEl) return;

      const integrantes = appState.integrantes || DEFAULT_INTEGRANTES;
      const filterOptions = ['Todos', 'Duda', 'Paulo', 'Isabela', 'Família', ...integrantes.filter(i => !['Duda', 'Paulo', 'Isabela', 'Família'].includes(i.nome)).map(i => i.nome)];
      const memberMeta = buildMemberMetaCache();

      pillsEl.innerHTML = filterOptions.map(p => {
        const meta = memberMeta[p];
        const label = p === 'Todos' ? 'Todos' : `${meta ? meta.emoji + ' ' : ''}${p}`;
        return `<button type="button" class="pill ${selectedDocumentosFilter === p ? 'active' : ''}" onclick="setDocumentosFilter('${escapeJSArg(p)}')">${escapeHTML(label)}</button>`;
      }).join('');

      const docs = (appState.documentos || []).filter(d =>
        selectedDocumentosFilter === 'Todos' || (d.pessoa || 'Família') === selectedDocumentosFilter
      );

      listEl.innerHTML = docs.length
        ? docs.map(d => {
            const p = d.pessoa || 'Família';
            const meta = memberMeta[p] || { emoji: '📄', cor: '#4A7C59' };
            const hasSafeUrl = d.linkAnexo && /^https?:\/\//i.test(d.linkAnexo.trim());
            return `
              <div class="doc-vault-card">
                <div class="doc-vault-top">
                  <div>
                    <span class="agenda-tag" style="background:${escapeHTML(meta.cor)}1A; color:${escapeHTML(meta.cor)};">${escapeHTML(meta.emoji)} ${escapeHTML(p)}</span>
                    <strong>${escapeHTML(d.titulo)}</strong>
                    ${d.essencialDuda ? '<span class="valor-pill" style="background:var(--primary-soft); color:var(--primary-dark);">🩺 Saúde/Apoio</span>' : ''}
                  </div>
                  <span class="item-actions-inline">
                    <span class="act-icon" title="Editar" onclick="openModalDocumento(${d.id})">✏️</span>
                    <span class="act-icon" title="Excluir" onclick="deleteDocumento(${d.id})">🗑️</span>
                  </span>
                </div>
                ${d.numero ? `
                  <div class="doc-number-box">
                    <span style="letter-spacing:0.4px; word-break:break-all;">${escapeHTML(d.numero)}</span>
                    <button type="button" class="btn-mini" onclick="copyDocumentNumber(${d.id})">📋 Copiar</button>
                  </div>
                ` : '<p class="hint" style="margin:6px 0 0;">Sem número cadastrado (toque em ✏️ para preencher).</p>'}
                ${d.validade || hasSafeUrl ? `
                  <div class="doc-actions-bar">
                    ${d.validade ? `<span style="font-size:11.5px; color:var(--text-muted); font-weight:700;">ℹ️ ${escapeHTML(d.validade)}</span>` : ''}
                    ${hasSafeUrl ? `<a href="${escapeHTML(d.linkAnexo.trim())}" target="_blank" rel="noopener noreferrer" class="btn-doc-link">📎 Abrir Anexo ↗</a>` : ''}
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')
        : '<p class="hint" style="margin:0;">Nenhum documento cadastrado neste filtro. Toque em "+ Documento".</p>';
    }

    function renderDudaEssentialDocsMirrorHTML() {
      const essentials = (appState.documentos || []).filter(d => d.essencialDuda || d.pessoa === 'Duda');
      if (!essentials.length) return '';
      return `
        <div class="docs-mirror-box">
          <span class="sub-title" style="margin-bottom:4px; display:block;">🔐 Documentos Essenciais da Duda</span>
          ${essentials.map(d => {
            const hasSafeUrl = d.linkAnexo && /^https?:\/\//i.test(d.linkAnexo.trim());
            return `
              <div class="doc-mirror-row">
                <div style="flex:1; min-width:0;">
                  <strong style="display:block; font-size:12.5px;">${escapeHTML(d.titulo)}</strong>
                  <span style="font-size:12px; color:var(--text-muted); word-break:break-all;">${escapeHTML(d.numero || 'Número não informado')}${d.validade ? ` · ${escapeHTML(d.validade)}` : ''}</span>
                </div>
                <div class="item-actions-inline">
                  ${d.numero ? `<button type="button" class="btn-mini" onclick="copyDocumentNumber(${d.id})">📋 Copiar</button>` : ''}
                  ${hasSafeUrl ? `<a href="${escapeHTML(d.linkAnexo.trim())}" target="_blank" rel="noopener noreferrer" class="btn-doc-link">📎 Anexo</a>` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    }
