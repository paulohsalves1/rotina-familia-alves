// [js/mercado-despesas.js] Lista de mercado e despesas compartilhadas (separado do index.html na V3.68)
    // ============================================================================
    // 13. LISTA DE MERCADO & DESPESAS COMPARTILHADAS
    // ============================================================================

    let selectedMercadoLojaFilter = 'Todas';

    function getMercadoSecaoEmoji(secaoNome) {
      const found = MERCADO_SECOES.find(s => s.nome === secaoNome);
      return found ? found.emoji : '📦';
    }

    function inferMercadoCategoria(nomeItem) {
      const t = String(nomeItem || '').toLowerCase();
      if (!t) return 'Mercearia';
      if (/(banana|maçã|maca|uva|laranja|limão|limao|mamão|mamao|melancia|abacaxi|morango|tomate|cebola|alho|batata|cenoura|alface|rúcula|rucula|verdura|legume|fruta|cheiro verde|coentro|abobrinha|brócolis|brocolis)/.test(t)) return 'Hortifrúti';
      if (/(carne|frango|peixe|tilápia|tilapia|bife|alcatra|patinho|acém|acem|moída|moida|linguiça|linguica|bacon|presunto|mussarela|queijo|peito de peru|salsicha|hambúrguer|hamburguer)/.test(t)) return 'Açougue & Frios';
      if (/(leite|iogurte|manteiga|margarina|requeijão|requeijao|creme de leite|leite condensado|pão|pao|bisnaguinha|bolo|torrada|ovo|ovos)/.test(t)) return 'Laticínios & Padaria';
      if (/(água|agua|suco|refrigerante|coca|guaraná|guarana|cerveja|vinho|energético|energetico|chá|cha|café|cafe|achocolatado|toddy|nescau)/.test(t)) return 'Bebidas';
      if (/(detergente|sabão|sabao|amaciante|água sanitária|agua sanitaria|desinfetante|esponja|papel toalha|saco de lixo|multiuso|veja|álcool|alcool|pano)/.test(t)) return 'Limpeza';
      if (/(shampoo|condicionador|sabonete|pasta de dente|creme dental|escova|papel higiênico|papel higienico|desodorante|fralda|lenço|lenco|absorvente|algodão|algodao|protetor)/.test(t)) return 'Higiene & Bebê';
      if (/(arroz|feijão|feijao|macarrão|macarrao|óleo|oleo|azeite|sal|açúcar|acucar|farinha|molho|extrato|milho|ervilha|atum|sardinha|bolacha|biscoito|cereal|aveia|tempero)/.test(t)) return 'Mercearia';
      return 'Outros';
    }

    function getMercadoItemUnitPrice(item) {
      if (!item) return 0;
      if (typeof item.precoUnit === 'number' && !isNaN(item.precoUnit) && item.precoUnit > 0) {
        return item.precoUnit;
      }
      const totalLegacy = parseCurrencyTextToNumber(item.valor);
      const q = Number(item.qtd) || 1;
      return totalLegacy > 0 ? (totalLegacy / q) : 0;
    }

    function getMercadoItemTotal(item) {
      if (!item) return 0;
      const q = Number(item.qtd) || 1;
      const unit = getMercadoItemUnitPrice(item);
      if (unit > 0) return q * unit;
      return parseCurrencyTextToNumber(item.valor);
    }

    function formatMercadoValorLabel(rawVal) {
      const num = parseCurrencyTextToNumber(rawVal);
      if (num > 0) return formatCurrencyBR(num);
      return '';
    }

    function upsertMercadoCatalogoItem(nome, categoria, unidade, precoUnit, incrementCount = true) {
      const cleanName = String(nome || '').trim();
      if (!cleanName) return;
      if (!Array.isArray(appState.mercadoCatalogo)) appState.mercadoCatalogo = [];
      const idx = appState.mercadoCatalogo.findIndex(c => c.nome.toLowerCase() === cleanName.toLowerCase());
      if (idx !== -1) {
        const cur = appState.mercadoCatalogo[idx];
        cur.nome = cleanName;
        if (categoria) cur.categoria = categoria;
        if (unidade) cur.unidade = unidade;
        if (Number(precoUnit) > 0) cur.ultimoPreco = Number(precoUnit);
        if (incrementCount) cur.vezes = (Number(cur.vezes) || 1) + 1;
      } else {
        appState.mercadoCatalogo.unshift({
          nome: cleanName,
          categoria: categoria || inferMercadoCategoria(cleanName),
          unidade: unidade || 'un',
          ultimoPreco: Number(precoUnit) > 0 ? Number(precoUnit) : 0,
          vezes: 1
        });
      }
      appState.mercadoCatalogo.sort((a, b) => (b.vezes || 1) - (a.vezes || 1));
      if (appState.mercadoCatalogo.length > 100) {
        appState.mercadoCatalogo = appState.mercadoCatalogo.slice(0, 100);
      }
    }

    function updateMercadoModalPreview() {
      const qtdEl = document.getElementById('inp-merc-qtd');
      const unitEl = document.getElementById('inp-merc-preco-unit');
      const prevEl = document.getElementById('merc-total-preview');
      if (!qtdEl || !unitEl || !prevEl) return;
      const q = parseFloat(String(qtdEl.value || '1').replace(',', '.')) || 1;
      const u = parseCurrencyTextToNumber(unitEl.value);
      const tot = q * u;
      prevEl.textContent = tot > 0 ? formatCurrencyBR(tot) : 'R$ 0,00 (opcional)';
    }

    function onMercadoItemInput(val) {
      const catEl = document.getElementById('inp-merc-cat');
      const unitEl = document.getElementById('inp-merc-unidade');
      const precoEl = document.getElementById('inp-merc-preco-unit');
      const catalog = appState.mercadoCatalogo || [];
      const match = catalog.find(c => c.nome.toLowerCase() === String(val || '').trim().toLowerCase());
      const stockHintEl = document.getElementById('merc-despensa-stock-hint');
      if (match) {
        if (catEl && match.categoria) catEl.value = match.categoria;
        if (unitEl && match.unidade) unitEl.value = match.unidade;
        if (precoEl && !precoEl.value && Number(match.ultimoPreco) > 0) {
          precoEl.value = Number(match.ultimoPreco).toFixed(2).replace('.', ',');
          updateMercadoModalPreview();
        }
        if (stockHintEl) {
          if (match.estoqueStatus === 'tem') {
            stockHintEl.textContent = '🟢 Na Despensa consta como "Tem em casa"';
            stockHintEl.classList.remove('hidden');
          } else if (match.estoqueStatus === 'acabando') {
            stockHintEl.textContent = '🟡 Na Despensa consta como "Acabando"';
            stockHintEl.classList.remove('hidden');
          } else if (match.estoqueStatus === 'acabou') {
            stockHintEl.textContent = '🔴 Na Despensa consta como "Acabou"';
            stockHintEl.classList.remove('hidden');
          } else {
            stockHintEl.classList.add('hidden');
          }
        }
      } else {
        if (stockHintEl) stockHintEl.classList.add('hidden');
        if (catEl && !catEl.dataset.manual) {
          catEl.value = inferMercadoCategoria(val);
        }
      }
    }

    function openModalMercado(editId = null) {
      const item = editId ? appState.mercado.find(m => m.id === editId) : null;
      const qtdInitial = item ? (Number(item.qtd) || 1) : 1;
      const unidadeInitial = item ? (item.unidade || 'un') : 'un';
      const unitPriceInitial = item ? getMercadoItemUnitPrice(item) : 0;
      const initialFieldVal = unitPriceInitial > 0 ? unitPriceInitial.toFixed(2).replace('.', ',') : '';
      const catInitial = item ? (item.categoria || inferMercadoCategoria(item.item)) : 'Mercearia';
      const lojaInitial = item ? (item.loja || (selectedMercadoLojaFilter !== 'Todas' ? selectedMercadoLojaFilter : 'Supermercado')) : (selectedMercadoLojaFilter !== 'Todas' ? selectedMercadoLojaFilter : 'Supermercado');
      const catalog = appState.mercadoCatalogo || [];

      openSheet(item ? 'Editar Item da Lista ✏️' : 'Novo Item da Lista 🛒', `
        <label>Produto / Item</label>
        <input type="text" id="inp-merc-item" list="mercado-catalogo-datalist" value="${escapeHTML(item ? item.item : '')}" placeholder="Ex: Café, Arroz, Banana, Detergente..." oninput="onMercadoItemInput(this.value)" />
        <datalist id="mercado-catalogo-datalist">
          ${catalog.map(c => `<option value="${escapeHTML(c.nome)}"></option>`).join('')}
        </datalist>
        <div id="merc-despensa-stock-hint" class="hint hidden" style="margin-top:5px; font-weight:800; color:var(--primary-dark);"></div>

        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
          <div>
            <label>Quantidade</label>
            <input type="number" step="0.1" min="0.1" inputmode="decimal" id="inp-merc-qtd" value="${qtdInitial}" oninput="updateMercadoModalPreview()" />
          </div>
          <div>
            <label>Unidade</label>
            <select id="inp-merc-unidade">
              ${MERCADO_UNIDADES.map(u => `<option value="${u}" ${u === unidadeInitial ? 'selected' : ''}>${u}</option>`).join('')}
            </select>
          </div>
        </div>

        <label>Preço Unitário (opcional · vazio = R$ 0,00)</label>
        <div class="currency-input-wrap">
          <span class="currency-prefix">R$</span>
          <input type="text" inputmode="decimal" id="inp-merc-preco-unit" value="${escapeHTML(initialFieldVal)}" placeholder="0,00" oninput="updateMercadoModalPreview()" />
        </div>

        <div class="mercado-calc-preview">
          <span>Total estimado do item:</span>
          <span id="merc-total-preview">${qtdInitial * unitPriceInitial > 0 ? formatCurrencyBR(qtdInitial * unitPriceInitial) : 'R$ 0,00 (opcional)'}</span>
        </div>

        <label>Seção / Corredor do Mercado</label>
        <select id="inp-merc-cat" onchange="this.dataset.manual='1'">
          ${MERCADO_SECOES.map(s => `<option value="${escapeHTML(s.nome)}" ${s.nome === catInitial ? 'selected' : ''}>${s.emoji} ${escapeHTML(s.nome)}</option>`).join('')}
        </select>

        <label>Estabelecimento / Lista</label>
        <div class="chip-group">
          ${MERCADO_LOJAS_PADRAO.map(lj => `
            <button type="button" class="chip-opt ${lojaInitial === lj ? 'selected' : ''}" data-val="${escapeHTML(lj)}" onclick="selectChip(this, 'inp-merc-loja')">${escapeHTML(lj)}</button>
          `).join('')}
        </div>
        <input type="hidden" id="inp-merc-loja" value="${escapeHTML(lojaInitial)}" />
      `, () => {
        const nome = document.getElementById('inp-merc-item').value.trim();
        const qtd = parseFloat(String(document.getElementById('inp-merc-qtd').value || '1').replace(',', '.')) || 1;
        const unidade = document.getElementById('inp-merc-unidade').value || 'un';
        const precoUnit = parseCurrencyTextToNumber(document.getElementById('inp-merc-preco-unit').value);
        const totalItem = precoUnit > 0 ? (qtd * precoUnit) : 0;
        const valorFormatado = totalItem > 0 ? formatCurrencyBR(totalItem) : '';
        const categoria = document.getElementById('inp-merc-cat').value || inferMercadoCategoria(nome);
        const loja = document.getElementById('inp-merc-loja').value || 'Supermercado';

        if (!nome) { showSheetError('Digite o nome do item.'); return false; }

        if (item) {
          item.item = nome;
          item.qtd = qtd;
          item.unidade = unidade;
          item.precoUnit = precoUnit;
          item.valor = valorFormatado;
          item.categoria = categoria;
          item.loja = loja;
        } else {
          appState.mercado.push({
            id: Date.now(),
            item: nome,
            qtd,
            unidade,
            precoUnit,
            valor: valorFormatado,
            categoria,
            loja,
            done: false
          });
        }
        upsertMercadoCatalogoItem(nome, categoria, unidade, precoUnit, !item);
        saveState(['mercado', 'mercadoCatalogo']);
        showToast(item ? 'Item atualizado!' : 'Item adicionado à lista!');
      });
    }

    function openQuickPriceMercado(id, ev) {
      if (ev) ev.stopPropagation();
      const item = (appState.mercado || []).find(m => m.id === id);
      if (!item) return;
      const qtdInitial = Number(item.qtd) || 1;
      const unitInitial = getMercadoItemUnitPrice(item);
      const initialFieldVal = unitInitial > 0 ? unitInitial.toFixed(2).replace('.', ',') : '';

      openSheet(`💲 Preço no Carrinho · ${item.item}`, `
        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
          <div>
            <label>Quantidade (${escapeHTML(item.unidade || 'un')})</label>
            <input type="number" step="0.1" min="0.1" inputmode="decimal" id="inp-merc-qtd" value="${qtdInitial}" oninput="updateMercadoModalPreview()" />
          </div>
          <div>
            <label>Preço Unitário (R$)</label>
            <div class="currency-input-wrap">
              <span class="currency-prefix">R$</span>
              <input type="text" inputmode="decimal" id="inp-merc-preco-unit" value="${escapeHTML(initialFieldVal)}" placeholder="0,00" oninput="updateMercadoModalPreview()" />
            </div>
          </div>
        </div>
        <div class="mercado-calc-preview">
          <span>Subtotal deste item:</span>
          <span id="merc-total-preview">${qtdInitial * unitInitial > 0 ? formatCurrencyBR(qtdInitial * unitInitial) : 'R$ 0,00'}</span>
        </div>
      `, () => {
        const qtd = parseFloat(String(document.getElementById('inp-merc-qtd').value || '1').replace(',', '.')) || 1;
        const precoUnit = parseCurrencyTextToNumber(document.getElementById('inp-merc-preco-unit').value);
        const totalItem = precoUnit > 0 ? (qtd * precoUnit) : 0;
        item.qtd = qtd;
        item.precoUnit = precoUnit;
        item.valor = totalItem > 0 ? formatCurrencyBR(totalItem) : '';
        item.done = true;
        upsertMercadoCatalogoItem(item.item, item.categoria || inferMercadoCategoria(item.item), item.unidade || 'un', precoUnit, false);
        saveState(['mercado', 'mercadoCatalogo']);
        showToast('Preço atualizado e marcado no carrinho!');
      });
    }

    function toggleMercado(id) {
      const item = appState.mercado.find(m => m.id === id);
      if (item) {
        item.done = !item.done;
        saveState(['mercado']);
      }
    }

    function toggleAllMercado(forceDone = null) {
      if (!Array.isArray(appState.mercado) || appState.mercado.length === 0) {
        showToast('Nenhum item na lista de compras.');
        return;
      }

      const isFiltered = selectedMercadoLojaFilter && selectedMercadoLojaFilter !== 'Todas';
      const targetIndices = [];
      appState.mercado.forEach((item, idx) => {
        const matchesLoja = !isFiltered || ((item.loja || 'Supermercado') === selectedMercadoLojaFilter);
        if (matchesLoja) targetIndices.push(idx);
      });

      if (targetIndices.length === 0) {
        showToast('Nenhum item visível neste filtro.');
        return;
      }

      const allCurrentlyDone = targetIndices.every(idx => Boolean(appState.mercado[idx].done));
      const nextDone = typeof forceDone === 'boolean' ? forceDone : !allCurrentlyDone;

      let changedCount = 0;
      targetIndices.forEach(idx => {
        if (Boolean(appState.mercado[idx].done) !== nextDone) {
          appState.mercado[idx].done = nextDone;
          changedCount++;
        }
      });

      if (changedCount === 0) {
        showToast(nextDone ? 'Todos os itens já estão marcados!' : 'Todos os itens já estão desmarcados!');
        return;
      }

      saveState(['mercado']);
      showToast(
        nextDone
          ? `${changedCount} ${changedCount === 1 ? 'item marcado' : 'itens marcados'} na lista!`
          : `${changedCount} ${changedCount === 1 ? 'item desmarcado' : 'itens desmarcados'} na lista!`
      );
    }

    function clearMarkedMercado() {
      if (!Array.isArray(appState.mercado) || appState.mercado.length === 0) {
        showToast('Nenhum item na lista de compras.');
        return;
      }

      const isFiltered = selectedMercadoLojaFilter && selectedMercadoLojaFilter !== 'Todas';
      const markedItems = appState.mercado.filter(m => {
        const matchesLoja = !isFiltered || ((m.loja || 'Supermercado') === selectedMercadoLojaFilter);
        return matchesLoja && Boolean(m.done);
      });

      if (markedItems.length === 0) {
        showToast('Nenhum item marcado para limpar.');
        return;
      }

      const qtd = markedItems.length;
      const escopoTexto = isFiltered ? ` da loja "${selectedMercadoLojaFilter}"` : '';
      openConfirmSheet(
        'Limpar Itens Marcados 🧹',
        `Remover os ${qtd} ${qtd === 1 ? 'item marcado (✅)' : 'itens marcados (✅)'}${escopoTexto} da lista de compras? Os itens ainda não marcados serão mantidos.`,
        () => {
          const idsRemover = new Set(markedItems.map(m => m.id));
          markedItems.forEach(m => markCatalogoItemAsTem(m.item));
          appState.mercado = appState.mercado.filter(m => !idsRemover.has(m.id));
          saveState(['mercado', 'mercadoCatalogo']);
          showToast(`${qtd} ${qtd === 1 ? 'item removido' : 'itens removidos'} e marcados como 🟢 Tem na despensa!`);
        },
        `Remover (${qtd})`,
        true
      );
    }

    function deleteMercado(id) {
      appState.mercado = appState.mercado.filter(m => m.id !== id);
      saveState(['mercado']);
    }

    function setMercadoLojaFilter(loja) {
      selectedMercadoLojaFilter = loja;
      renderMercado();
    }

    function toggleFrequentItemToMercado(nome) {
      const catalog = appState.mercadoCatalogo || [];
      const catItem = catalog.find(c => c.nome.toLowerCase() === String(nome).toLowerCase());
      if (!catItem) return;
      const existingIdx = (appState.mercado || []).findIndex(m => m.item.toLowerCase() === catItem.nome.toLowerCase());
      if (existingIdx !== -1) {
        appState.mercado.splice(existingIdx, 1);
        showToast(`"${catItem.nome}" removido da lista.`);
      } else {
        const unit = Number(catItem.ultimoPreco) || 0;
        appState.mercado.push({
          id: Date.now() + Math.floor(Math.random() * 100),
          item: catItem.nome,
          qtd: 1,
          unidade: catItem.unidade || 'un',
          precoUnit: unit,
          valor: unit > 0 ? formatCurrencyBR(unit) : '',
          categoria: catItem.categoria || inferMercadoCategoria(catItem.nome),
          loja: selectedMercadoLojaFilter !== 'Todas' ? selectedMercadoLojaFilter : 'Supermercado',
          done: false
        });
        catItem.vezes = (Number(catItem.vezes) || 1) + 1;
        showToast(`"${catItem.nome}" adicionado!`);
      }
      saveState(['mercado', 'mercadoCatalogo']);
      renderFrequentesModalList();
    }

    function removeFrequentCatalogItem(nome) {
      appState.mercadoCatalogo = (appState.mercadoCatalogo || []).filter(c => c.nome.toLowerCase() !== String(nome).toLowerCase());
      saveState(['mercadoCatalogo']);
      renderFrequentesModalList();
    }

    let freqSearchQuery = '';
    let freqSecaoFilter = 'Todas';

    function setFreqSecaoFilter(sec) {
      freqSecaoFilter = sec;
      renderFrequentesModalList();
    }

    function setFreqSearchQuery(val) {
      freqSearchQuery = val || '';
      renderFrequentesModalList();
    }

    function addAllFilteredFrequentes() {
      const catalog = getFilteredFrequentesCatalog();
      const activeNames = new Set((appState.mercado || []).map(m => m.item.toLowerCase()));
      let added = 0;
      catalog.forEach(c => {
        if (!activeNames.has(c.nome.toLowerCase())) {
          const unit = Number(c.ultimoPreco) || 0;
          appState.mercado.push({
            id: Date.now() + added + Math.floor(Math.random() * 1000),
            item: c.nome,
            qtd: 1,
            unidade: c.unidade || 'un',
            precoUnit: unit,
            valor: unit > 0 ? formatCurrencyBR(unit) : '',
            categoria: c.categoria || inferMercadoCategoria(c.nome),
            loja: selectedMercadoLojaFilter !== 'Todas' ? selectedMercadoLojaFilter : 'Supermercado',
            done: false
          });
          added++;
        }
      });
      if (added > 0) {
        saveState(['mercado']);
        showToast(`${added} ${added === 1 ? 'item adicionado' : 'itens adicionados'} à lista!`);
      } else {
        showToast('Todos os itens desta seção já estão na lista!');
      }
      renderFrequentesModalList();
    }

    function getFilteredFrequentesCatalog() {
      const catalog = appState.mercadoCatalogo || [];
      const q = freqSearchQuery.trim().toLowerCase();
      return catalog.filter(c => {
        const matchSec = freqSecaoFilter === 'Todas' || (c.categoria || 'Mercearia') === freqSecaoFilter;
        const matchText = !q || c.nome.toLowerCase().includes(q) || (c.categoria || '').toLowerCase().includes(q);
        return matchSec && matchText;
      });
    }

    function renderFrequentesModalList() {
      const container = document.getElementById('freq-catalog-list');
      const pillsEl = document.getElementById('freq-secao-pills');
      if (!container) return;

      if (pillsEl) {
        const cats = ['Todas', ...MERCADO_SECOES.map(s => s.nome)];
        pillsEl.innerHTML = cats.map(cat => {
          const label = cat === 'Todas' ? 'Todas' : `${getMercadoSecaoEmoji(cat)} ${cat.split(' ')[0]}`;
          return `<button type="button" class="mercado-loja-pill ${freqSecaoFilter === cat ? 'active' : ''}" onclick="setFreqSecaoFilter('${escapeJSArg(cat)}')">${escapeHTML(label)}</button>`;
        }).join('');
      }

      const catalog = getFilteredFrequentesCatalog();
      const activeNames = new Set((appState.mercado || []).map(m => m.item.toLowerCase()));
      if (!catalog.length) {
        container.innerHTML = '<p class="hint">Nenhum item encontrado com esse filtro.</p>';
        return;
      }
      container.innerHTML = catalog.map(c => {
        const inList = activeNames.has(c.nome.toLowerCase());
        const emoji = getMercadoSecaoEmoji(c.categoria);
        const priceInfo = Number(c.ultimoPreco) > 0 ? ` · Último: ${formatCurrencyBR(c.ultimoPreco)}/${c.unidade || 'un'}` : '';
        return `
          <div class="freq-item-row ${inList ? 'in-list' : ''}">
            <div style="flex:1; cursor:pointer;" onclick="toggleFrequentItemToMercado('${escapeJSArg(c.nome)}')">
              <strong style="font-size:13px;">${inList ? '✅' : '➕'} ${escapeHTML(c.nome)}</strong>
              <div style="font-size:11px; color:var(--text-muted); margin-top:2px;">${emoji} ${escapeHTML(c.categoria || 'Mercearia')} (${escapeHTML(c.unidade || 'un')})${escapeHTML(priceInfo)}</div>
            </div>
            <span class="act-icon" title="Remover dos frequentes" onclick="removeFrequentCatalogItem('${escapeJSArg(c.nome)}')">🗑️</span>
          </div>
        `;
      }).join('');
    }

    function openModalMercadoFrequentes() {
      freqSearchQuery = '';
      freqSecaoFilter = 'Todas';
      openSheet('⚡ Itens Frequentes (1 Toque)', `
        <p class="hint" style="margin-bottom:8px;">Toque nos itens para adicionar ou remover da sua lista de compras:</p>
        <input type="text" id="inp-freq-search" placeholder="🔍 Buscar item (ex: arroz, frango, sabão...)" oninput="setFreqSearchQuery(this.value)" style="margin-bottom:8px;" />
        <div id="freq-secao-pills" style="display:flex; gap:6px; overflow-x:auto; padding-bottom:6px; margin-bottom:8px;"></div>
        <div style="display:flex; justify-content:flex-end; margin-bottom:8px;">
          <button type="button" class="btn-mini" onclick="addAllFilteredFrequentes()">➕ Adicionar todos visíveis</button>
        </div>
        <div id="freq-catalog-list" style="max-height:46vh; overflow-y:auto;"></div>
      `, null, 'Concluir');
      renderFrequentesModalList();
    }

    function openModalMercadoHistorico() {
      const hist = appState.mercadoHistorico || [];
      const body = hist.length
        ? hist.map(h => `
            <div class="freq-item-row" style="flex-direction:column; align-items:stretch;">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <strong>🛒 ${escapeHTML(h.loja || 'Supermercado')} · ${formatShortBR(h.date)}</strong>
                <strong style="color:var(--primary-dark);">${formatCurrencyBR(h.total)}</strong>
              </div>
              <div style="font-size:12px; color:var(--text-muted); margin-top:4px;">
                ${h.qtdItens} ${h.qtdItens === 1 ? 'item' : 'itens'}: ${(h.itens || []).slice(0, 6).map(i => escapeHTML(i.item)).join(', ')}${(h.itens || []).length > 6 ? '...' : ''}
              </div>
            </div>
          `).join('')
        : '<p class="hint">Nenhuma compra fechada registrada ainda. Ao usar "💸 Fechar", o resumo da compra fica salvo aqui.</p>';

      openSheet('📜 Histórico de Compras', `<div style="max-height:55vh; overflow-y:auto;">${body}</div>`, null, 'Fechar');
    }

    function copyMercadoWhatsApp() {
      const lista = appState.mercado || [];
      const filtrada = selectedMercadoLojaFilter === 'Todas'
        ? lista
        : lista.filter(i => (i.loja || 'Supermercado') === selectedMercadoLojaFilter);
      const pendentes = filtrada.filter(i => !i.done);
      const base = pendentes.length > 0 ? pendentes : filtrada;

      if (!base.length) {
        showToast('A lista está vazia para copiar.', true);
        return;
      }

      const tituloLoja = selectedMercadoLojaFilter !== 'Todas' ? ` (${selectedMercadoLojaFilter})` : '';
      const lines = [`🛒 *Lista de Compras · Família Alves${tituloLoja}*`, ''];

      let totalEst = 0;
      MERCADO_SECOES.forEach(sec => {
        const itensSec = base.filter(i => (i.categoria || inferMercadoCategoria(i.item)) === sec.nome);
        if (itensSec.length > 0) {
          lines.push(`${sec.emoji} *${sec.nome}*`);
          itensSec.forEach(i => {
            const q = Number(i.qtd) || 1;
            const un = i.unidade || 'un';
            const tot = getMercadoItemTotal(i);
            totalEst += tot;
            const qtdStr = (q !== 1 || un !== 'un') ? `${q} ${un} · ` : '';
            const valStr = tot > 0 ? ` (${formatCurrencyBR(tot)})` : '';
            lines.push(`• ${qtdStr}${i.item}${valStr}`);
          });
          lines.push('');
        }
      });

      if (totalEst > 0) {
        lines.push(`💰 *Total estimado:* ${formatCurrencyBR(totalEst)}`);
      }

      const finalTxt = lines.join('\n').trim();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(finalTxt).then(() => {
          showToast('Lista copiada para o WhatsApp! 📋');
        }).catch(() => {
          openSheet('📋 Copiar Lista', `<textarea rows="10" style="width:100%; font-size:13px;">${escapeHTML(finalTxt)}</textarea>`, null, 'Fechar');
        });
      } else {
        openSheet('📋 Copiar Lista', `<textarea rows="10" style="width:100%; font-size:13px;">${escapeHTML(finalTxt)}</textarea>`, null, 'Fechar');
      }
    }

    function openModalDespesa(editId = null) {
      const item = editId ? appState.despesas.find(d => d.id === editId) : null;
      const defaultPagoPor = item ? item.pagoPor : getActiveAdultUser();
      const defaultDiv = item ? (item.dividido ? 'sim' : 'nao') : 'sim';
      const defaultStatus = item ? (item.status || 'pendente') : 'pendente';

      openSheet(item ? 'Editar Despesa ✏️' : 'Nova Despesa da Casa / Família 💸', `
        <label>Descrição da Despesa</label>
        <input type="text" id="inp-desp-desc" value="${escapeHTML(item ? item.descricao : '')}" placeholder="Ex: Supermercado, Escola Duda, Farmácia..." />
        <label>Valor (R$)</label>
        <input type="number" step="0.01" inputmode="decimal" id="inp-desp-val" value="${escapeHTML(item ? item.valor : '')}" placeholder="0,00" />
        <label>Quem pagou?</label>
        <div class="chip-group">
          <button type="button" class="chip-opt ${defaultPagoPor === 'Paulo' ? 'selected' : ''}" data-val="Paulo" onclick="selectChip(this, 'inp-desp-pagou')">🧔🏾 Paulo</button>
          <button type="button" class="chip-opt ${defaultPagoPor === 'Isabela' ? 'selected' : ''}" data-val="Isabela" onclick="selectChip(this, 'inp-desp-pagou')">👩 Isabela</button>
        </div>
        <input type="hidden" id="inp-desp-pagou" value="${escapeHTML(defaultPagoPor)}" />
        <label>Dividir entre o casal (50% / 50%)?</label>
        <div class="chip-group">
          <button type="button" class="chip-opt ${defaultDiv === 'sim' ? 'selected' : ''}" data-val="sim" onclick="selectChip(this, 'inp-desp-div')">Sim · Dividir 50/50</button>
          <button type="button" class="chip-opt ${defaultDiv === 'nao' ? 'selected' : ''}" data-val="nao" onclick="selectChip(this, 'inp-desp-div')">Não · Individual</button>
        </div>
        <input type="hidden" id="inp-desp-div" value="${defaultDiv}" />
        <label>Status de Conferência</label>
        <div class="chip-group">
          <button type="button" class="chip-opt ${defaultStatus === 'pendente' ? 'selected' : ''}" data-val="pendente" onclick="selectChip(this, 'inp-desp-status')">⏳ Pendente</button>
          <button type="button" class="chip-opt ${defaultStatus === 'aprovada' ? 'selected' : ''}" data-val="aprovada" onclick="selectChip(this, 'inp-desp-status')">✅ Conferida / OK</button>
        </div>
        <input type="hidden" id="inp-desp-status" value="${defaultStatus}" />
      `, () => {
        const descricao = document.getElementById('inp-desp-desc').value.trim();
        const valor = parseFloat(String(document.getElementById('inp-desp-val').value).replace(',', '.'));
        const pagoPor = document.getElementById('inp-desp-pagou').value;
        const dividido = document.getElementById('inp-desp-div').value === 'sim';
        const status = document.getElementById('inp-desp-status').value;

        if (!descricao || isNaN(valor) || valor <= 0) { showSheetError('Preencha a descrição e um valor válido.'); return false; }

        if (item) {
          item.descricao = descricao;
          item.valor = valor;
          item.pagoPor = pagoPor;
          item.dividido = dividido;
          item.status = status;
        } else {
          appState.despesas.unshift({ id: Date.now(), date: getTodayISO(), descricao, valor, pagoPor, dividido, status, enviadoFinanceiro: false });
        }
        saveState(['despesas']);
        if (!item) {
          fireNotificationTrigger('despesaNova', {
            title: `💸 Nova despesa (${pagoPor})`,
            body: `${descricao} · ${formatCurrencyBR(valor)} (${dividido ? '50/50' : 'Individual'})`,
            tab: 'familia',
            targetProfiles: ['Paulo', 'Isabela']
          });
        }
        showToast(item ? 'Despesa atualizada!' : 'Despesa lançada!');
      });
    }

    function toggleDespesaStatus(id) {
      const d = appState.despesas.find(x => x.id === id);
      if (d) {
        d.status = d.status === 'aprovada' ? 'pendente' : 'aprovada';
        saveState(['despesas']);
      }
    }

    function deleteDespesa(id) {
      openConfirmSheet('Excluir Despesa', 'Deseja remover este lançamento de despesa?', () => {
        appState.despesas = appState.despesas.filter(d => d.id !== id);
        saveState(['despesas']);
        showToast('Despesa removida.');
      }, 'Excluir', true);
    }
