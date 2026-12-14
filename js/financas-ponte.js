// [js/financas-ponte.js] Ponte com o app de Finanças (separado do index.html na V3.68)
    // ============================================================================
    // 4. PONTE COM APP DE FINANÇAS (financas-paulo-isabela / rooms/2325Ogros)
    // ============================================================================
    let financasCatalogCache = {
      accounts: ["Carteira", "Reserva Mercado Pago", "Inter"],
      categories: ["Casa", "Alimentação", "Abastecimento", "Mercado", "Lazer", "Farmácia", "Saúde"]
    };

    function getFinancasBaseUrl() {
      return `${FINANCAS_BRIDGE_CONFIG.dbUrl}/rooms/${FINANCAS_BRIDGE_CONFIG.roomCode}`;
    }

    // ---------------- Login no Finanças (e-mail e senha) ----------------
    // Usa uma instância Firebase separada ('financas'), sem mexer na conexão do Rotina.
    // A sessão fica salva no aparelho até tocar em "Sair".
    let financasAuthInstance = null;
    let financasAuthReady = null;

    function getFinancasAuth() {
      if (financasAuthInstance) return financasAuthInstance;
      if (typeof firebase === 'undefined' || !firebase.auth) return null;
      const app = firebase.apps.find(a => a.name === 'financas')
        || firebase.initializeApp(FINANCAS_FIREBASE_CONFIG, 'financas');
      financasAuthInstance = app.auth();
      return financasAuthInstance;
    }

    // Espera o Firebase restaurar a sessão salva
    function waitFinancasUser() {
      const auth = getFinancasAuth();
      if (!auth) return Promise.resolve(null);
      if (!financasAuthReady) {
        financasAuthReady = new Promise(resolve => {
          const stop = auth.onAuthStateChanged(() => { setTimeout(() => stop(), 0); resolve(); });
        });
      }
      return financasAuthReady.then(() => auth.currentUser);
    }

    // Monta a URL com o token do usuário logado (o token é renovado automaticamente)
    async function financasUrl(path) {
      const user = await waitFinancasUser();
      if (!user) throw new Error('Sem login no Finanças');
      const token = await user.getIdToken();
      return `${getFinancasBaseUrl()}/${path}.json?auth=${encodeURIComponent(token)}`;
    }

    function openFinancasLogin(onSuccess) {
      openSheet('🔐 Entrar no Finanças', `
        <p class="hint" style="margin:8px 0;">Use o mesmo e-mail e senha do app de Finanças. Só é preciso entrar uma vez neste aparelho.</p>
        <label>E-mail</label>
        <input type="email" id="inp-fin-email" autocomplete="email" placeholder="seu@email.com" />
        <label>Senha</label>
        <input type="password" id="inp-fin-senha" autocomplete="current-password" placeholder="••••••••" />
      `, async () => {
        const email = document.getElementById('inp-fin-email').value.trim();
        const senha = document.getElementById('inp-fin-senha').value;
        const auth = getFinancasAuth();
        if (!auth) {
          showSheetError('Login indisponível. Verifique a internet e reabra o app.');
          return false;
        }
        if (!email || !senha) {
          showSheetError('Informe o e-mail e a senha.');
          return false;
        }
        try {
          await auth.signInWithEmailAndPassword(email, senha);
        } catch (err) {
          showSheetError(err && err.code === 'auth/network-request-failed'
            ? 'Sem conexão. Tente novamente.'
            : 'E-mail ou senha inválidos.');
          return false;
        }
        showToast('✅ Conectado ao Finanças!');
        // abre a próxima tela depois que o botão desta terminar de ser restaurado
        setTimeout(() => { if (onSuccess) onSuccess(); }, 0);
        return false;
      });
      document.getElementById('sheet-save-btn').textContent = 'Entrar';
    }

    // Linha de status nas Configurações
    async function renderFinancasLoginStatus() {
      const user = await waitFinancasUser();
      const el = document.getElementById('financas-login-status');
      if (!el) return;
      el.innerHTML = user
        ? `✅ Conectado como <strong>${escapeHTML(user.email || '')}</strong> · <a href="#" onclick="closeSheet(); sairDaConta(); return false;">Sair</a>`
        : `⚠️ Não conectado · <a href="#" onclick="openFinancasLogin(openSettingsMenu); return false;">Entrar</a>`;
    }

    // Restaura a sessão já na abertura do app
    getFinancasAuth();

    function normalizeFirebaseList(raw) {
      if (!raw) return [];
      if (Array.isArray(raw)) return raw.filter(Boolean);
      if (typeof raw === 'object') return Object.values(raw).filter(Boolean);
      return [];
    }

    async function fetchFinancasCatalog() {
      try {
        const [accRes, catRes] = await Promise.all([
          fetch(await financasUrl('accounts')),
          fetch(await financasUrl('categories'))
        ]);

        const accRaw = accRes.ok ? await accRes.json() : null;
        const catRaw = catRes.ok ? await catRes.json() : null;

        const accList = normalizeFirebaseList(accRaw)
          .map(a => (typeof a === 'string' ? a : (a && a.name)))
          .filter(Boolean);

        const accounts = ["Carteira"];
        accList.forEach(name => {
          if (!accounts.some(x => x.toLowerCase() === name.toLowerCase())) {
            accounts.push(name);
          }
        });

        const catList = normalizeFirebaseList(catRaw)
          .map(c => (typeof c === 'string' ? c : (c && c.name)))
          .filter(Boolean);

        const categories = catList.length > 0 ? catList : financasCatalogCache.categories;
        financasCatalogCache = { accounts, categories, loadedFromCloud: catList.length > 0 };
        return financasCatalogCache;
      } catch (err) {
        console.warn("Falha ao buscar catálogo do Finanças:", err);
        return { ...financasCatalogCache, loadedFromCloud: false };
      }
    }

    function inferFinancasCategory(descricao, availableCategories, fallbackHint = '') {
      const list = Array.isArray(availableCategories) ? availableCategories : [];
      if (!list.length) return fallbackHint || 'Casa';

      if (fallbackHint) {
        const exactHint = list.find(c => c.toLowerCase() === fallbackHint.toLowerCase());
        if (exactHint) return exactHint;
      }

      const text = String(descricao || '').toLowerCase();
      const keywordRules = [
        { keys: ['gasolina', 'etanol', 'diesel', 'combustível', 'combustivel', 'posto', 'abastecimento'], targets: ['Abastecimento'] },
        { keys: ['mercado', 'supermercado', 'feira', 'hortifruti', 'açougue', 'acougue', 'compras'], targets: ['Mercado', 'Alimentação'] },
        { keys: ['restaurante', 'lanche', 'pizza', 'padaria', 'café', 'cafe', 'almoço', 'almoco', 'jantar', 'ifood', 'sorvete'], targets: ['Alimentação', 'Lazer'] },
        { keys: ['farmácia', 'farmacia', 'remédio', 'remedio', 'xarope', 'antibiótico', 'antibiotico', 'dipirona', 'soro', 'pomada'], targets: ['Farmácia', 'Saúde'] },
        { keys: ['pediatra', 'médico', 'medico', 'consulta', 'exame', 'dentista', 'vacina', 'hospital', 'saúde', 'saude'], targets: ['Saúde', 'Farmácia'] },
        { keys: ['cinema', 'parque', 'passeio', 'viagem', 'brinquedo', 'lazer', 'ingresso'], targets: ['Lazer'] },
        { keys: ['luz', 'energia', 'água', 'agua', 'internet', 'aluguel', 'condomínio', 'condominio', 'gás', 'gas', 'casa', 'boleto'], targets: ['Casa'] }
      ];

      for (const rule of keywordRules) {
        if (rule.keys.some(k => text.includes(k))) {
          for (const target of rule.targets) {
            const match = list.find(c => c.toLowerCase() === target.toLowerCase());
            if (match) return match;
          }
        }
      }

      const priorityDefaults = ['Casa', 'Mercado', 'Alimentação', 'Saúde'];
      for (const p of priorityDefaults) {
        const match = list.find(c => c.toLowerCase() === p.toLowerCase());
        if (match) return match;
      }
      return list[0];
    }

    function generateFinancasTxId() {
      const rand = Math.random().toString(36).substring(2, 6);
      return `tx_${Date.now()}_${rand}`;
    }

    async function pushTransactionToFinancas(txPayload) {
      const itemsRes = await fetch(await financasUrl('items'));
      if (!itemsRes.ok) {
        throw new Error(`Erro HTTP ${itemsRes.status} ao ler items do Finanças`);
      }
      const rawItems = await itemsRes.json();

      let nextIndex = 0;
      if (Array.isArray(rawItems)) {
        nextIndex = rawItems.length;
      } else if (rawItems && typeof rawItems === 'object') {
        const numericKeys = Object.keys(rawItems)
          .map(k => Number(k))
          .filter(n => !isNaN(n));
        nextIndex = numericKeys.length > 0 ? Math.max(...numericKeys) + 1 : 0;
      }

      const putRes = await fetch(await financasUrl(`items/${nextIndex}`), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(txPayload)
      });

      if (!putRes.ok) {
        throw new Error(`Erro HTTP ${putRes.status} ao gravar lançamento no Finanças`);
      }

      await fetch(await financasUrl('updatedAt'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Date.now())
      }).catch(() => {});

      return { index: nextIndex, transaction: txPayload };
    }

    async function openFinancasBridgeModal(options) {
      const {
        descricao = '',
        valor = 0,
        date = getTodayISO(),
        user = getActiveAdultUser(),
        categoryHint = '',
        statusDefault = 'paid',
        onSuccessCallback = null
      } = options || {};

      if (!(await waitFinancasUser())) {
        openFinancasLogin(() => openFinancasBridgeModal(options));
        return;
      }

      openSheet('💸 Lançar no App de Finanças', `
        <p class="hint" style="margin:8px 0;">Carregando contas e categorias reais da sala <strong>${escapeHTML(FINANCAS_BRIDGE_CONFIG.roomCode)}</strong>...</p>
      `, null, 'Cancelar');

      const catalog = await fetchFinancasCatalog();
      const accounts = catalog.accounts;
      const categories = catalog.categories;
      const suggestedCat = inferFinancasCategory(descricao, categories, categoryHint);
      const validUser = (user === 'Paulo' || user === 'Isabela') ? user : getActiveAdultUser();
      const initialAmount = Number(valor) > 0 ? Number(valor).toFixed(2) : '';

      openSheet('💸 Lançar no App de Finanças', `
        <div class="bridge-summary-card">
          <div>
            <strong>Destino: Finanças Paulo & Isabela</strong>
            <small>${catalog.loadedFromCloud
              ? `✅ ${accounts.length} contas e ${categories.length} categorias sincronizadas`
              : '⚠️ Usando lista local (verifique conexão com Finanças)'}</small>
          </div>
          <span style="font-size:18px;">🔗</span>
        </div>

        <label>Descrição do Lançamento</label>
        <input type="text" id="inp-br-desc" value="${escapeHTML(descricao)}" placeholder="Ex: Compras da semana, Posto, Farmácia..." />

        <label>Valor (R$)</label>
        <input type="number" step="0.01" inputmode="decimal" id="inp-br-amount" value="${escapeHTML(initialAmount)}" placeholder="0,00" />

        <label>Conta (Account)</label>
        <select id="inp-br-account">
          ${accounts.map(acc => `<option value="${escapeHTML(acc)}" ${acc === 'Carteira' ? 'selected' : ''}>${escapeHTML(acc)}</option>`).join('')}
        </select>

        <label>Categoria (Impacta nos Relatórios)</label>
        <select id="inp-br-category">
          ${categories.map(cat => `<option value="${escapeHTML(cat)}" ${cat === suggestedCat ? 'selected' : ''}>${escapeHTML(cat)}</option>`).join('')}
        </select>

        <label>Data</label>
        <input type="date" id="inp-br-date" value="${escapeHTML(date || getTodayISO())}" />

        <label>Responsável</label>
        <div class="chip-group">
          <button type="button" class="chip-opt ${validUser === 'Paulo' ? 'selected' : ''}" data-val="Paulo" onclick="selectChip(this, 'inp-br-user')">🧔🏾 Paulo</button>
          <button type="button" class="chip-opt ${validUser === 'Isabela' ? 'selected' : ''}" data-val="Isabela" onclick="selectChip(this, 'inp-br-user')">👩 Isabela</button>
        </div>
        <input type="hidden" id="inp-br-user" value="${escapeHTML(validUser)}" />

        <label>Situação no Finanças</label>
        <div class="chip-group">
          <button type="button" class="chip-opt ${statusDefault === 'paid' ? 'selected' : ''}" data-val="paid" onclick="selectChip(this, 'inp-br-status')">✅ Pago (Paid)</button>
          <button type="button" class="chip-opt ${statusDefault === 'pending' ? 'selected' : ''}" data-val="pending" onclick="selectChip(this, 'inp-br-status')">⏳ Pendente (Pending)</button>
        </div>
        <input type="hidden" id="inp-br-status" value="${escapeHTML(statusDefault)}" />
      `, async () => {
        const finalDesc = document.getElementById('inp-br-desc').value.trim();
        const finalAmount = parseFloat(String(document.getElementById('inp-br-amount').value).replace(',', '.'));
        const finalAccount = document.getElementById('inp-br-account').value;
        const finalCategory = document.getElementById('inp-br-category').value;
        const finalDate = document.getElementById('inp-br-date').value || getTodayISO();
        const finalUser = document.getElementById('inp-br-user').value || 'Paulo';
        const finalStatus = document.getElementById('inp-br-status').value || 'paid';

        if (!finalDesc) {
          showSheetError('Informe uma descrição para o lançamento.');
          return false;
        }
        if (isNaN(finalAmount) || finalAmount <= 0) {
          showSheetError('Informe um valor válido maior que zero.');
          return false;
        }
        if (!finalAccount || !finalCategory) {
          showSheetError('Selecione a conta e a categoria do Finanças.');
          return false;
        }

        const txPayload = {
          account: finalAccount,
          amount: Number(finalAmount.toFixed(2)),
          category: finalCategory,
          date: finalDate,
          description: finalDesc,
          id: generateFinancasTxId(),
          status: finalStatus,
          type: 'expense',
          user: finalUser
        };

        try {
          await pushTransactionToFinancas(txPayload);
          if (typeof onSuccessCallback === 'function') {
            onSuccessCallback(txPayload);
          }
          showToast(`✅ Lançado no Finanças (${finalCategory} · ${formatCurrencyBR(finalAmount)})!`);
          return true;
        } catch (err) {
          console.error(err);
          showSheetError('Não foi possível gravar no Finanças. Verifique a internet ou as regras da sala.');
          return false;
        }
      });

      const saveBtn = document.getElementById('sheet-save-btn');
      if (saveBtn) saveBtn.textContent = '💸 Enviar ao Finanças';
    }

    function openBridgeFromDespesa(despesaId) {
      const d = (appState.despesas || []).find(x => x.id === despesaId);
      if (!d) return;

      const proceed = () => {
        openFinancasBridgeModal({
          descricao: d.descricao,
          valor: d.valor,
          date: d.date || getTodayISO(),
          user: d.pagoPor || getActiveAdultUser(),
          statusDefault: 'paid',
          onSuccessCallback: (tx) => {
            d.enviadoFinanceiro = true;
            d.financeiroTxId = tx.id;
            d.financeiroMeta = `${tx.category} · ${tx.account}`;
            saveState(['despesas']);
          }
        });
      };

      if (d.enviadoFinanceiro) {
        openConfirmSheet(
          'Despesa já enviada',
          `Esta despesa já foi lançada no App de Finanças (${d.financeiroMeta || 'enviada'}). Deseja lançar novamente mesmo assim?`,
          proceed,
          'Enviar Novamente',
          false
        );
      } else {
        proceed();
      }
    }

    function openBridgeFromPendencia(pendId) {
      const p = (appState.pendencias || []).find(x => x.id === pendId);
      if (!p) return;

      const proceed = () => {
        openFinancasBridgeModal({
          descricao: p.texto,
          valor: parseCurrencyTextToNumber(p.valor),
          date: getTodayISO(),
          user: getActiveAdultUser(),
          statusDefault: p.done ? 'paid' : 'pending',
          onSuccessCallback: (tx) => {
            p.enviadoFinanceiro = true;
            p.financeiroTxId = tx.id;
            p.financeiroMeta = `${tx.category} · ${tx.account}`;
            if (!p.valor) p.valor = formatCurrencyBR(tx.amount);
            saveState(['pendencias']);
          }
        });
      };

      if (p.enviadoFinanceiro) {
        openConfirmSheet(
          'Tarefa já enviada',
          `Esta pendência já foi enviada ao App de Finanças (${p.financeiroMeta || 'enviada'}). Deseja enviar novamente?`,
          proceed,
          'Enviar Novamente',
          false
        );
      } else {
        proceed();
      }
    }

    function openBridgeFromMercado() {
      const lista = appState.mercado || [];
      const filtrada = selectedMercadoLojaFilter === 'Todas'
        ? lista
        : lista.filter(i => (i.loja || 'Supermercado') === selectedMercadoLojaFilter);
      const marcados = filtrada.filter(i => i.done);
      const baseItens = marcados.length > 0 ? marcados : filtrada;
      let somaEstimada = 0;
      baseItens.forEach(i => {
        somaEstimada += getMercadoItemTotal(i);
      });
      const qtdTexto = baseItens.length > 0 ? ` (${baseItens.length} ${baseItens.length === 1 ? 'item' : 'itens'})` : '';
      const lojaTag = selectedMercadoLojaFilter !== 'Todas' ? ` · ${selectedMercadoLojaFilter}` : '';

      openFinancasBridgeModal({
        descricao: `Compras Mercado${lojaTag}${qtdTexto}`,
        valor: somaEstimada,
        date: getTodayISO(),
        user: getActiveAdultUser(),
        categoryHint: selectedMercadoLojaFilter === 'Farmácia' ? 'Farmácia' : 'Mercado',
        statusDefault: 'paid',
        onSuccessCallback: (tx) => {
          if (!Array.isArray(appState.mercadoHistorico)) appState.mercadoHistorico = [];
          appState.mercadoHistorico.unshift({
            id: Date.now(),
            date: tx.date || getTodayISO(),
            total: Number(tx.amount) || somaEstimada,
            qtdItens: baseItens.length,
            loja: selectedMercadoLojaFilter !== 'Todas' ? selectedMercadoLojaFilter : 'Supermercado',
            itens: baseItens.map(i => ({
              item: i.item,
              qtd: Number(i.qtd) || 1,
              unidade: i.unidade || 'un',
              precoUnit: getMercadoItemUnitPrice(i),
              total: getMercadoItemTotal(i),
              categoria: i.categoria || inferMercadoCategoria(i.item)
            }))
          });
          if (appState.mercadoHistorico.length > 50) {
            appState.mercadoHistorico = appState.mercadoHistorico.slice(0, 50);
          }

          baseItens.forEach(i => {
            upsertMercadoCatalogoItem(i.item, i.categoria || inferMercadoCategoria(i.item), i.unidade || 'un', getMercadoItemUnitPrice(i), false);
          });

          if (marcados.length > 0) {
            const idsRemover = new Set(marcados.map(m => m.id));
            setTimeout(() => {
              openConfirmSheet(
                'Compra Lançada no Finanças! 🎉',
                `Deseja remover os ${marcados.length} ${marcados.length === 1 ? 'item marcado (✅)' : 'itens marcados (✅)'} da lista e manter apenas o que faltou comprar?`,
                () => {
                  marcados.forEach(m => markCatalogoItemAsTem(m.item));
                  appState.mercado = (appState.mercado || []).filter(m => !idsRemover.has(m.id));
                  saveState(['mercado', 'mercadoHistorico', 'mercadoCatalogo']);
                  showToast('Carrinho limpo e despensa atualizada (🟢 Tem)!');
                },
                'Limpar Carrinho (✅)',
                false
              );
            }, 220);
          }
          saveState(['mercadoHistorico', 'mercadoCatalogo']);
        }
      });
    }

    function openBridgeFromSaude() {
      const ativos = appState.saude.remedios || [];
      const descPadrao = ativos.length > 0 ? `Farmácia · ${ativos[0].nome}` : 'Farmácia / Saúde Duda';
      openFinancasBridgeModal({
        descricao: descPadrao,
        valor: 0,
        date: getTodayISO(),
        user: getActiveAdultUser(),
        categoryHint: 'Farmácia',
        statusDefault: 'paid'
      });
    }
