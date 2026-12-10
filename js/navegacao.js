// [js/navegacao.js] Navegação por abas e dias (separado do index.html na V3.68)
    // ============================================================================
    // 10. NAVEGAÇÃO POR ABAS & DIAS (HOJE E REDE DE APOIO)
    // ============================================================================
    function switchTab(tabId, titleText, btnEl) {
      document.querySelectorAll('.tab-view').forEach(v => v.classList.remove('active'));
      document.getElementById('tab-' + tabId).classList.add('active');
      document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
      if (btnEl) btnEl.classList.add('active');
      document.getElementById('header-title').textContent = titleText;
      if (tabId === 'familia') {
        selectedDateISO = hojeSelectedDateISO;
        const d = parseISOToLocalDate(selectedDateISO);
        calCurrentYear = d.getFullYear();
        calCurrentMonth = d.getMonth();
        renderFamiliaSubnav();
        renderCalendar();
        renderAgenda();
      }
    }

    function shiftHojeDay(delta) {
      hojeSelectedDateISO = addDaysISO(hojeSelectedDateISO, delta);
      renderHoje();
    }

    function goHojeToday() {
      hojeSelectedDateISO = getTodayISO();
      renderHoje();
    }

    function shiftApoioDay(delta) {
      apoioSelectedDateISO = addDaysISO(apoioSelectedDateISO, delta);
      renderApoio();
    }

    function goApoioToday() {
      apoioSelectedDateISO = getTodayISO();
      renderApoio();
    }

    function openDayInHojeTab() {
      hojeSelectedDateISO = selectedDateISO;
      const btnHoje = document.getElementById('nav-btn-hoje');
      switchTab('hoje', 'Família Alves · Dia', btnHoje);
      renderHoje();
    }

    function getLogisticaForDate(isoStr) {
      return (appState.logisticaPorDia && appState.logisticaPorDia[isoStr]) || appState.logisticaDefault;
    }

    function openModalLogistica() {
      const log = getLogisticaForDate(hojeSelectedDateISO);
      const isToday = hojeSelectedDateISO === getTodayISO();
      openSheet(`Logística · ${isToday ? 'Hoje' : formatShortBR(hojeSelectedDateISO)}`, `
        <label>Quem Leva e Horário</label>
        <input type="text" id="inp-leva" value="${escapeHTML(log.leva)}" />
        <label>Quem Busca e Horário</label>
        <input type="text" id="inp-busca" value="${escapeHTML(log.busca)}" />
        <label>Aplicar alteração para:</label>
        <div class="chip-group">
          <button type="button" class="chip-opt selected" data-val="day" onclick="selectChip(this, 'inp-log-scope')">Somente este dia</button>
          <button type="button" class="chip-opt" data-val="default" onclick="selectChip(this, 'inp-log-scope')">Padrão de todos os dias</button>
        </div>
        <input type="hidden" id="inp-log-scope" value="day" />
      `, () => {
        const leva = document.getElementById('inp-leva').value.trim();
        const busca = document.getElementById('inp-busca').value.trim();
        const scope = document.getElementById('inp-log-scope').value;
        if (!leva || !busca) { showSheetError('Preencha quem leva e quem busca.'); return false; }
        if (scope === 'default') {
          appState.logisticaDefault = { leva, busca };
          delete appState.logisticaPorDia[hojeSelectedDateISO];
          saveState(['logisticaDefault', 'logisticaPorDia']);
        } else {
          appState.logisticaPorDia[hojeSelectedDateISO] = { leva, busca };
          saveState(['logisticaPorDia']);
        }
        fireNotificationTrigger('logisticaAlterada', {
          title: `🎒 Logística da Duda atualizada (${isToday ? 'Hoje' : formatShortBR(hojeSelectedDateISO)})`,
          body: `Leva: ${leva} · Busca: ${busca}`,
          tab: 'hoje',
          targetProfiles: ['Paulo', 'Isabela', 'Apoio']
        });
        showToast('Logística atualizada!');
      });
    }
