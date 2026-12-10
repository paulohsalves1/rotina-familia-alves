// [js/familia-subnav.js] Sub-navegação da aba Família (separado do index.html na V3.68)
    // ============================================================================
    // 15B. SUB-NAVEGAÇÃO ABA FAMÍLIA (GRADE 2x3 DE 6 CARDS)
    // ============================================================================
    const FAMILIA_SUBTABS = [
      { id: 'agenda', icon: '📅', title: 'Agenda' },
      { id: 'missoes', icon: '🏆', title: 'Missões Casal' },
      { id: 'cardapio', icon: '🍽️', title: 'Cardápio' },
      { id: 'compras', icon: '🛒', title: 'Compras' },
      { id: 'despesas', icon: '💸', title: 'Despesas & Docs' },
      { id: 'veiculos', icon: '⛽', title: 'Veículos' }
    ];

    function renderFamiliaSubnav() {
      const container = document.getElementById('familia-subnav-pills');
      if (!container) return;

      const today = getTodayISO();
      const eventosHoje = getEventsForDate(today).length;
      const comprasPendentes = (appState.mercado || []).filter(m => !m.done).length;
      const itensEmFalta = (appState.mercadoCatalogo || []).filter(c => c.estoqueStatus === 'acabando' || c.estoqueStatus === 'acabou').length;
      const despesasPendentes = (appState.despesas || []).filter(d => d.status !== 'aprovada').length;
      const totalDocs = (appState.documentos || []).length;

      const weekLogs = getCasalFilteredHistory('semana');
      let pauloPts = 0;
      let isabelaPts = 0;
      weekLogs.forEach(h => {
        const pts = Number(h.pontos) || 0;
        if (h.quem === 'Paulo') pauloPts += pts;
        else if (h.quem === 'Isabela') isabelaPts += pts;
      });

      const fuelStats = computeFuelAnalytics('Todos');

      const metaMap = {
        agenda: eventosHoje > 0 ? `${eventosHoje} ${eventosHoje === 1 ? 'evento hoje' : 'eventos hoje'}` : 'Calendário mensal',
        missoes: `P ${pauloPts} × ${isabelaPts} I pts`,
        cardapio: itensEmFalta > 0 ? `${itensEmFalta} em falta` : 'Semana & despensa',
        compras: comprasPendentes > 0 ? `${comprasPendentes} ${comprasPendentes === 1 ? 'item' : 'itens'}` : 'Lista em dia',
        despesas: despesasPendentes > 0 ? `${despesasPendentes} pend. · ${totalDocs} docs` : `${totalDocs} ${totalDocs === 1 ? 'doc' : 'docs'} no cofre`,
        veiculos: fuelStats.mediaGeralKmL ? `${fuelStats.mediaGeralKmL.toFixed(1).replace('.', ',')} km/L` : `${fuelStats.registros.length} abastec.`
      };

      container.innerHTML = FAMILIA_SUBTABS.map(st => {
        const activeCls = currentFamiliaSubtab === st.id ? 'active' : '';
        const meta = metaMap[st.id] || '';
        return `
          <button type="button" class="familia-subnav-card ${activeCls}" onclick="switchFamiliaSubtab('${st.id}')">
            <span class="sub-card-icon">${st.icon}</span>
            <span class="sub-card-info">
              <span class="sub-card-title">${escapeHTML(st.title)}</span>
              <span class="sub-card-meta">${escapeHTML(meta)}</span>
            </span>
          </button>
        `;
      }).join('');

      FAMILIA_SUBTABS.forEach(st => {
        const view = document.getElementById(`familia-sub-${st.id}`);
        if (view) view.classList.toggle('hidden', currentFamiliaSubtab !== st.id);
      });
    }

    function switchFamiliaSubtab(subId) {
      currentFamiliaSubtab = subId;
      renderFamiliaSubnav();
      if (subId === 'agenda') {
        renderCalendar();
        renderAgenda();
      } else if (subId === 'missoes') {
        renderCasalMissoes();
      } else if (subId === 'cardapio') {
        renderCardapioSemanal();
        renderDespensa();
      } else if (subId === 'compras') {
        renderMercado();
      } else if (subId === 'despesas') {
        renderDespesas();
        renderDocumentosVault();
      } else if (subId === 'veiculos') {
        renderFamiliaAbastecimento();
      }
    }
