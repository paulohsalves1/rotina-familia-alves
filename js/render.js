// [js/render.js] Orquestrador: renderAll chama a renderização de cada área (separado do render.js na V3.71)
    // ============================================================================
    // 16. RENDERIZAÇÃO UNIFICADA DA INTERFACE
    // ============================================================================
    function renderAll() {
      renderHoje();
      renderAgendaFilterPills();
      renderFamiliaSubnav();
      renderCalendar();
      renderAgenda();
      renderCasalMissoes();
      renderCardapioSemanal();
      renderDespensa();
      renderMercado();
      renderDespesas();
      renderDocumentosVault();
      renderFamiliaAbastecimento();
      renderSaude();
      renderApoio();
      renderAdminDuda();
      renderDuda();
      if (typeof agendarLembretesLocais === 'function') agendarLembretesLocais(false);
    }
