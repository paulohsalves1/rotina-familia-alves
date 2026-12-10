// [js/cardapio-despensa.js] Cardápio semanal e despensa (separado do index.html na V3.68)
    // ============================================================================
    // 15D. 🍽️ CARDÁPIO SEMANAL + 🥫 DESPENSA DE 3 ESTADOS
    // ============================================================================

    function addIngredientsListToMercado(rawText) {
      const parts = String(rawText || '')
        .split(/[,;\n]+/)
        .map(s => s.trim())
        .filter(Boolean);
      if (!parts.length) return { added: 0, skipped: 0 };

      if (!Array.isArray(appState.mercado)) appState.mercado = [];
      let added = 0;
      let skipped = 0;

      parts.forEach((rawName, idx) => {
        const exists = appState.mercado.some(m => !m.done && m.item.toLowerCase().trim() === rawName.toLowerCase());
        const catMatch = (appState.mercadoCatalogo || []).find(c => c.nome.toLowerCase().trim() === rawName.toLowerCase());
        if (catMatch && catMatch.estoqueStatus === 'tem') {
          catMatch.estoqueStatus = 'acabando';
        }
        if (exists) {
          skipped++;
        } else {
          const cat = catMatch ? catMatch.categoria : inferMercadoCategoria(rawName);
          const un = catMatch ? (catMatch.unidade || 'un') : 'un';
          const unit = catMatch ? (Number(catMatch.ultimoPreco) || 0) : 0;
          appState.mercado.push({
            id: Date.now() + idx + Math.floor(Math.random() * 500),
            item: catMatch ? catMatch.nome : rawName,
            qtd: 1,
            unidade: un,
            precoUnit: unit,
            valor: unit > 0 ? formatCurrencyBR(unit) : '',
            categoria: cat,
            loja: 'Supermercado',
            done: false
          });
          upsertMercadoCatalogoItem(catMatch ? catMatch.nome : rawName, cat, un, unit, false);
          added++;
        }
      });

      return { added, skipped };
    }

    function openModalEditarCardapioDia(dayKey) {
      const dayMeta = CARDAPIO_DIAS.find(d => d.key === dayKey) || CARDAPIO_DIAS[0];
      const cardapio = normalizeCardapioSemanal(appState.cardapioSemanal);
      const cur = cardapio[dayKey] || { lanche: '', almoco: '', jantar: '' };

      openSheet(`🍽️ Cardápio · ${dayMeta.nome}`, `
        <label>🎒 Lanche da Escola</label>
        <input type="text" id="inp-meal-lanche" value="${escapeHTML(cur.lanche)}" placeholder="Ex: Maçã, pão de queijo e suco" />

        <label>☀️ Almoço</label>
        <input type="text" id="inp-meal-almoco" value="${escapeHTML(cur.almoco)}" placeholder="Ex: Arroz, feijão, frango grelhado e salada" />

        <label>🌙 Jantar</label>
        <input type="text" id="inp-meal-jantar" value="${escapeHTML(cur.jantar)}" placeholder="Ex: Sopa de legumes ou omelete" />

        <hr class="divider" />
        <label>🛒 Enviar Ingredientes em Falta p/ Compras (opcional)</label>
        <input type="text" id="inp-meal-missing" placeholder="Ex: Maçã, filé de frango, queijo (separe por vírgula)" />
        <p class="hint" style="margin-top:4px;">Os itens digitados acima vão direto para a Lista de Compras sem duplicar.</p>
      `, () => {
        const lanche = document.getElementById('inp-meal-lanche').value.trim();
        const almoco = document.getElementById('inp-meal-almoco').value.trim();
        const jantar = document.getElementById('inp-meal-jantar').value.trim();
        const missingRaw = document.getElementById('inp-meal-missing').value.trim();

        appState.cardapioSemanal = normalizeCardapioSemanal(appState.cardapioSemanal);
        appState.cardapioSemanal[dayKey] = { lanche, almoco, jantar };

        if (missingRaw) {
          const res = addIngredientsListToMercado(missingRaw);
          saveState(['cardapioSemanal', 'mercado', 'mercadoCatalogo']);
          showToast(`Cardápio salvo! ${res.added} ${res.added === 1 ? 'item enviado' : 'itens enviados'} p/ Compras${res.skipped > 0 ? ` (${res.skipped} já na lista)` : ''}.`);
        } else {
          saveState(['cardapioSemanal']);
          showToast(`Cardápio de ${dayMeta.nome} atualizado!`);
        }
      });
    }

    function clearCardapioSemana() {
      openConfirmSheet('Limpar Cardápio da Semana', 'Deseja limpar todas as refeições de Segunda a Domingo para planejar uma nova semana?', () => {
        appState.cardapioSemanal = normalizeCardapioSemanal({});
        saveState(['cardapioSemanal']);
        showToast('Cardápio da semana limpo!');
      }, 'Limpar Semana', true);
    }

    function copyCardapioWhatsApp() {
      const cardapio = normalizeCardapioSemanal(appState.cardapioSemanal);
      const lines = ['🍽️ *Cardápio da Semana · Família Alves*', ''];
      CARDAPIO_DIAS.forEach(d => {
        const c = cardapio[d.key] || {};
        lines.push(`*${d.nome}*`);
        lines.push(`• 🎒 Lanche: ${c.lanche || '-'}`);
        lines.push(`• ☀️ Almoço: ${c.almoco || '-'}`);
        lines.push(`• 🌙 Jantar: ${c.jantar || '-'}`);
        lines.push('');
      });
      const txt = lines.join('\n').trim();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(() => {
          showToast('📋 Cardápio copiado para o WhatsApp!');
        }).catch(() => {
          openSheet('📋 Copiar Cardápio', `<textarea rows="10" style="width:100%; font-size:13px;">${escapeHTML(txt)}</textarea>`, null, 'Fechar');
        });
      } else {
        openSheet('📋 Copiar Cardápio', `<textarea rows="10" style="width:100%; font-size:13px;">${escapeHTML(txt)}</textarea>`, null, 'Fechar');
      }
    }

    function renderCardapioSemanal() {
      const container = document.getElementById('cardapio-semana-list');
      if (!container) return;
      const cardapio = normalizeCardapioSemanal(appState.cardapioSemanal);
      const todayDow = parseISOToLocalDate(getTodayISO()).getDay();

      container.innerHTML = CARDAPIO_DIAS.map(d => {
        const c = cardapio[d.key] || { lanche: '', almoco: '', jantar: '' };
        const isToday = d.dow === todayDow;
        return `
          <div class="meal-day-card ${isToday ? 'today' : ''}" onclick="openModalEditarCardapioDia('${d.key}')" style="cursor:pointer;">
            <div class="meal-day-head">
              <strong>${escapeHTML(d.nome)} ${isToday ? '<span class="valor-pill" style="background:var(--primary); color:#fff;">Hoje</span>' : ''}</strong>
              <span class="act-icon" title="Editar dia">✏️</span>
            </div>
            <div class="meal-slot-row">
              <span class="meal-slot-label">🎒 Lanche da Escola:</span>
              <span class="meal-slot-val ${c.lanche ? '' : 'empty'}">${escapeHTML(c.lanche || 'Toque para definir')}</span>
            </div>
            <div class="meal-slot-row">
              <span class="meal-slot-label">☀️ Almoço:</span>
              <span class="meal-slot-val ${c.almoco ? '' : 'empty'}">${escapeHTML(c.almoco || 'Toque para definir')}</span>
            </div>
            <div class="meal-slot-row">
              <span class="meal-slot-label">🌙 Jantar:</span>
              <span class="meal-slot-val ${c.jantar ? '' : 'empty'}">${escapeHTML(c.jantar || 'Toque para definir')}</span>
            </div>
          </div>
        `;
      }).join('');
    }

    function markCatalogoItemAsTem(nomeItem) {
      const clean = String(nomeItem || '').toLowerCase().trim();
      if (!clean || !Array.isArray(appState.mercadoCatalogo)) return;
      const found = appState.mercadoCatalogo.find(c => (c.nome || '').toLowerCase().trim() === clean);
      if (found) {
        found.estoqueStatus = 'tem';
      }
    }

    function setDespensaFilter(statusFilter) {
      selectedDespensaFilter = statusFilter;
      renderDespensa();
    }

    function setDespensaSearch(q) {
      despensaSearchQuery = q || '';
      renderDespensa();
    }

    function setDespensaItemStatus(nomeItem, newStatus) {
      const catalog = appState.mercadoCatalogo || [];
      const item = catalog.find(c => (c.nome || '').toLowerCase().trim() === String(nomeItem || '').toLowerCase().trim());
      if (!item) return;

      item.estoqueStatus = newStatus;

      if (newStatus === 'acabando' || newStatus === 'acabou') {
        if (!Array.isArray(appState.mercado)) appState.mercado = [];
        const alreadyInMercado = appState.mercado.some(
          m => !m.done && (m.item || '').toLowerCase().trim() === item.nome.toLowerCase().trim()
        );
        if (!alreadyInMercado) {
          const unit = Number(item.ultimoPreco) || 0;
          appState.mercado.push({
            id: Date.now(),
            item: item.nome,
            qtd: 1,
            unidade: item.unidade || 'un',
            precoUnit: unit,
            valor: unit > 0 ? formatCurrencyBR(unit) : '',
            categoria: item.categoria || inferMercadoCategoria(item.nome),
            loja: 'Supermercado',
            done: false
          });
          saveState(['mercadoCatalogo', 'mercado']);
          const badge = newStatus === 'acabou' ? '🔴 Acabou' : '🟡 Acabando';
          fireNotificationTrigger('despensaFalta', {
            title: `🛒 ${badge} na Despensa`,
            body: `"${item.nome}" foi adicionado automaticamente à Lista de Compras.`,
            tab: 'familia',
            targetProfiles: ['Paulo', 'Isabela']
          });
          showToast(`${badge}: "${item.nome}" enviado para Compras!`);
          return;
        } else {
          saveState(['mercadoCatalogo']);
          showToast(`Status atualizado! "${item.nome}" já está na Lista de Compras.`);
          return;
        }
      }

      saveState(['mercadoCatalogo']);
      showToast(`🟢 "${item.nome}" marcado como Tem em casa.`);
    }

    function syncAllDespensaToMercado() {
      const catalog = appState.mercadoCatalogo || [];
      const emFalta = catalog.filter(c => c.estoqueStatus === 'acabando' || c.estoqueStatus === 'acabou');
      if (!emFalta.length) {
        showToast('Nenhum item marcado como 🟡 Acabando ou 🔴 Acabou na despensa.');
        return;
      }
      if (!Array.isArray(appState.mercado)) appState.mercado = [];
      let added = 0;
      emFalta.forEach((c, idx) => {
        const exists = appState.mercado.some(
          m => !m.done && (m.item || '').toLowerCase().trim() === c.nome.toLowerCase().trim()
        );
        if (!exists) {
          const unit = Number(c.ultimoPreco) || 0;
          appState.mercado.push({
            id: Date.now() + idx,
            item: c.nome,
            qtd: 1,
            unidade: c.unidade || 'un',
            precoUnit: unit,
            valor: unit > 0 ? formatCurrencyBR(unit) : '',
            categoria: c.categoria || inferMercadoCategoria(c.nome),
            loja: 'Supermercado',
            done: false
          });
          added++;
        }
      });
      if (added > 0) {
        saveState(['mercado']);
        showToast(`📥 ${added} ${added === 1 ? 'item enviado' : 'itens enviados'} para Lista de Compras!`);
      } else {
        showToast('Todos os itens em falta já estão na Lista de Compras!');
      }
    }

    function openModalNovoItemDespensa() {
      openSheet('Novo Item na Despensa 🥫', `
        <label>Nome do Produto</label>
        <input type="text" id="inp-despensa-nome" placeholder="Ex: Leite condensado, Azeite, Papel toalha..." oninput="const c=document.getElementById('inp-despensa-cat'); if(c && !c.dataset.manual) c.value=inferMercadoCategoria(this.value);" />
        <label>Seção</label>
        <select id="inp-despensa-cat" onchange="this.dataset.manual='1'">
          ${MERCADO_SECOES.map(s => `<option value="${escapeHTML(s.nome)}">${s.emoji} ${escapeHTML(s.nome)}</option>`).join('')}
        </select>
        <label>Estado Atual na Despensa</label>
        <div class="chip-group">
          <button type="button" class="chip-opt selected" data-val="tem" onclick="selectChip(this, 'inp-despensa-status')">🟢 Tem</button>
          <button type="button" class="chip-opt" data-val="acabando" onclick="selectChip(this, 'inp-despensa-status')">🟡 Acabando</button>
          <button type="button" class="chip-opt penalty" data-val="acabou" onclick="selectChip(this, 'inp-despensa-status')">🔴 Acabou</button>
        </div>
        <input type="hidden" id="inp-despensa-status" value="tem" />
      `, () => {
        const nome = document.getElementById('inp-despensa-nome').value.trim();
        const categoria = document.getElementById('inp-despensa-cat').value || inferMercadoCategoria(nome);
        const status = document.getElementById('inp-despensa-status').value || 'tem';
        if (!nome) { showSheetError('Informe o nome do produto.'); return false; }

        upsertMercadoCatalogoItem(nome, categoria, 'un', 0, false);
        setDespensaItemStatus(nome, status);
      });
    }

    function renderDespensa() {
      const toolbarEl = document.getElementById('despensa-toolbar');
      const listEl = document.getElementById('despensa-list');
      if (!toolbarEl || !listEl) return;

      const catalog = appState.mercadoCatalogo || [];
      const countTem = catalog.filter(c => (c.estoqueStatus || 'tem') === 'tem').length;
      const countAcabando = catalog.filter(c => c.estoqueStatus === 'acabando').length;
      const countAcabou = catalog.filter(c => c.estoqueStatus === 'acabou').length;

      toolbarEl.innerHTML = `
        <input type="text" value="${escapeHTML(despensaSearchQuery)}" placeholder="🔍 Buscar na despensa (ex: arroz, leite, sabão...)" oninput="setDespensaSearch(this.value)" style="width:100%; padding:10px 12px; border:1.5px solid var(--border); border-radius:13px; font-size:13px; background:var(--bg-adult); color:var(--text-main); margin-bottom:8px;" />
        <div class="mercado-toolbar" style="margin-bottom:8px;">
          <button type="button" class="mercado-loja-pill ${selectedDespensaFilter === 'Todos' ? 'active' : ''}" onclick="setDespensaFilter('Todos')">Todos (${catalog.length})</button>
          <button type="button" class="mercado-loja-pill ${selectedDespensaFilter === 'acabou' ? 'active' : ''}" onclick="setDespensaFilter('acabou')">🔴 Acabou (${countAcabou})</button>
          <button type="button" class="mercado-loja-pill ${selectedDespensaFilter === 'acabando' ? 'active' : ''}" onclick="setDespensaFilter('acabando')">🟡 Acabando (${countAcabando})</button>
          <button type="button" class="mercado-loja-pill ${selectedDespensaFilter === 'tem' ? 'active' : ''}" onclick="setDespensaFilter('tem')">🟢 Tem (${countTem})</button>
        </div>
      `;

      const q = despensaSearchQuery.trim().toLowerCase();
      const activeMercadoNames = new Set(
        (appState.mercado || []).filter(m => !m.done).map(m => (m.item || '').toLowerCase().trim())
      );

      const priorityOrder = { acabou: 1, acabando: 2, tem: 3 };
      const filtered = catalog
        .filter(c => {
          const st = c.estoqueStatus || 'tem';
          const matchStatus = selectedDespensaFilter === 'Todos' || st === selectedDespensaFilter;
          const matchQuery = !q || (c.nome || '').toLowerCase().includes(q) || (c.categoria || '').toLowerCase().includes(q);
          return matchStatus && matchQuery;
        })
        .sort((a, b) => {
          const pa = priorityOrder[a.estoqueStatus || 'tem'] || 3;
          const pb = priorityOrder[b.estoqueStatus || 'tem'] || 3;
          if (pa !== pb) return pa - pb;
          return (a.nome || '').localeCompare(b.nome || '');
        });

      listEl.innerHTML = filtered.length
        ? filtered.slice(0, 60).map(c => {
            const st = c.estoqueStatus || 'tem';
            const inCart = activeMercadoNames.has((c.nome || '').toLowerCase().trim());
            const emoji = getMercadoSecaoEmoji(c.categoria);
            return `
              <div class="pantry-row">
                <div style="flex:1; min-width:0;">
                  <strong style="font-size:13.5px; display:block;">${escapeHTML(c.nome)}</strong>
                  <small style="font-size:11px; color:var(--text-muted);">
                    ${emoji} ${escapeHTML(c.categoria || 'Mercearia')}
                    ${inCart ? '<span class="valor-pill" style="background:var(--primary-soft); color:var(--primary-dark);">🛒 Na lista</span>' : ''}
                  </small>
                </div>
                <div class="pantry-state-group">
                  <button type="button" class="pantry-state-btn ${st === 'tem' ? 'active-tem' : ''}" onclick="setDespensaItemStatus('${escapeJSArg(c.nome)}', 'tem')" title="Tem em casa">🟢 Tem</button>
                  <button type="button" class="pantry-state-btn ${st === 'acabando' ? 'active-acabando' : ''}" onclick="setDespensaItemStatus('${escapeJSArg(c.nome)}', 'acabando')" title="Acabando (envia p/ Compras)">🟡 Acabando</button>
                  <button type="button" class="pantry-state-btn ${st === 'acabou' ? 'active-acabou' : ''}" onclick="setDespensaItemStatus('${escapeJSArg(c.nome)}', 'acabou')" title="Acabou (envia p/ Compras)">🔴 Acabou</button>
                </div>
              </div>
            `;
          }).join('')
        : '<p class="hint" style="margin:4px 0;">Nenhum item encontrado na despensa com este filtro.</p>';
    }
