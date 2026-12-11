// [js/render-mercado.js] Aba Mercado (separado do render.js na V3.71)
    function renderMercado() {
      const lista = appState.mercado || [];
      const sumEl = document.getElementById('mercado-summary');
      const toolbarEl = document.getElementById('mercado-toolbar');
      const listEl = document.getElementById('mercado-list');

      // Coleta lojas presentes para exibir filtro discreto quando houver mais de 1 loja
      const lojasSet = new Set(['Todas']);
      lista.forEach(m => { if (m.loja) lojasSet.add(m.loja); });
      if (selectedMercadoLojaFilter !== 'Todas' && !lojasSet.has(selectedMercadoLojaFilter)) {
        selectedMercadoLojaFilter = 'Todas';
      }

      const filtrada = selectedMercadoLojaFilter === 'Todas'
        ? lista
        : lista.filter(m => (m.loja || 'Supermercado') === selectedMercadoLojaFilter);

      const allFilteredDone = filtrada.length > 0 && filtrada.every(m => Boolean(m.done));
      const someFilteredDone = filtrada.some(m => Boolean(m.done));
      const bulkToggleLabel = allFilteredDone
        ? '⬜ Desmarcar todos'
        : (someFilteredDone ? '☑️ Marcar restantes' : '☑️ Marcar todos');

      if (toolbarEl) {
        const histCount = (appState.mercadoHistorico || []).length;
        const showLojaChips = lojasSet.size > 2;
        const hasBulkBtn = filtrada.length > 0;
        const markedCount = filtrada.filter(m => Boolean(m.done)).length;
        if (showLojaChips || histCount > 0 || hasBulkBtn) {
          toolbarEl.innerHTML = `
            <div class="mercado-toolbar">
              ${hasBulkBtn ? `<button type="button" class="mercado-loja-pill" onclick="toggleAllMercado(${allFilteredDone ? 'false' : 'true'})" title="Marcar ou desmarcar todos os itens da lista">${bulkToggleLabel}</button>` : ''}
              ${markedCount > 0 ? `<button type="button" class="mercado-loja-pill" onclick="clearMarkedMercado()" title="Excluir apenas os itens já marcados (✅)">🧹 Limpar marcados (${markedCount})</button>` : ''}
              ${showLojaChips ? Array.from(lojasSet).map(lj => `
                <button type="button" class="mercado-loja-pill ${selectedMercadoLojaFilter === lj ? 'active' : ''}" onclick="setMercadoLojaFilter('${escapeJSArg(lj)}')">${escapeHTML(lj)}</button>
              `).join('') : ''}
              ${histCount > 0 ? `<button type="button" class="mercado-loja-pill" style="margin-left:auto;" onclick="openModalMercadoHistorico()">📜 Histórico (${histCount})</button>` : ''}
            </div>
          `;
        } else {
          toolbarEl.innerHTML = '';
        }
      }

      let subtotalMarcados = 0;
      let totalGeral = 0;
      let qtdMarcados = 0;
      filtrada.forEach(m => {
        const itemTot = getMercadoItemTotal(m);
        totalGeral += itemTot;
        if (m.done) {
          qtdMarcados++;
          subtotalMarcados += itemTot;
        }
      });

      if (sumEl) {
        sumEl.innerHTML = filtrada.length
          ? `
            <div class="mercado-summary-bar">
              <div>
                <span>🛒 Carrinho (${qtdMarcados}/${filtrada.length})</span>
                ${totalGeral > subtotalMarcados ? `<div style="font-size:11px; color:var(--text-muted); font-weight:700;">Total previsto da lista: ${formatCurrencyBR(totalGeral)}</div>` : ''}
              </div>
              <div style="display:flex; align-items:center; gap:8px;">
                <button type="button" class="btn-mini" onclick="toggleAllMercado(${allFilteredDone ? 'false' : 'true'})" title="Marcar ou desmarcar todos os itens">${allFilteredDone ? 'Desmarcar todos' : 'Marcar todos'}</button>
                <strong>${formatCurrencyBR(subtotalMarcados)}</strong>
              </div>
            </div>
          `
          : '';
      }

      if (!filtrada.length) {
        listEl.innerHTML = '<p class="hint" style="margin:0;">Lista vazia. Toque em <strong>+ Item</strong> ou <strong>⚡ Frequentes</strong> para montar suas compras.</p>';
        return;
      }

      // Agrupa por seção / corredor do mercado
      const groupedHTML = [];
      MERCADO_SECOES.forEach(sec => {
        const itensSec = filtrada.filter(m => (m.categoria || inferMercadoCategoria(m.item)) === sec.nome);
        if (!itensSec.length) return;
        // Pendentes primeiro, marcados no carrinho depois
        itensSec.sort((a, b) => (a.done === b.done ? 0 : (a.done ? 1 : -1)));
        const secTotal = itensSec.reduce((acc, it) => acc + getMercadoItemTotal(it), 0);

        groupedHTML.push(`
          <div class="mercado-aisle-group">
            <div class="mercado-aisle-header">
              <span>${sec.emoji} ${escapeHTML(sec.nome)} (${itensSec.length})</span>
              <span>${secTotal > 0 ? formatCurrencyBR(secTotal) : ''}</span>
            </div>
            ${itensSec.map(m => {
              const q = Number(m.qtd) || 1;
              const un = m.unidade || 'un';
              const tot = getMercadoItemTotal(m);
              const unit = getMercadoItemUnitPrice(m);
              const qtdLabel = (q !== 1 || un !== 'un') ? `<span class="mercado-qty-badge">${q} ${escapeHTML(un)}</span>` : '';
              const unitDetail = (q !== 1 && unit > 0) ? ` <small style="opacity:0.75;">(${formatCurrencyBR(unit)}/${escapeHTML(un)})</small>` : '';
              const lojaBadge = (selectedMercadoLojaFilter === 'Todas' && m.loja && m.loja !== 'Supermercado')
                ? `<span class="mercado-loja-tag">${escapeHTML(m.loja)}</span>` : '';

              return `
                <div class="check-item ${m.done ? 'done' : ''}">
                  <span onclick="toggleMercado(${m.id})" style="flex:1;">
                    <span class="item-text-main">${m.done ? '✅' : '⬜'} ${qtdLabel}${escapeHTML(m.item)}${lojaBadge}</span>
                    ${tot > 0
                      ? `<span class="valor-pill" title="Toque para ajustar preço/qtd" onclick="openQuickPriceMercado(${m.id}, event)">${formatCurrencyBR(tot)}${unitDetail}</span>`
                      : `<span class="valor-pill add-price" title="Informar preço no carrinho" onclick="openQuickPriceMercado(${m.id}, event)">+ R$</span>`}
                  </span>
                  <span class="item-actions-inline">
                    <span class="act-icon" title="Editar" onclick="openModalMercado(${m.id})">✏️</span>
                    <span class="act-icon" title="Excluir" onclick="deleteMercado(${m.id})">🗑️</span>
                  </span>
                </div>
              `;
            }).join('')}
          </div>
        `);
      });

      listEl.innerHTML = groupedHTML.join('');
    }
