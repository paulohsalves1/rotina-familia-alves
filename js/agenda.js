// [js/agenda.js] Agenda com recorrência e linha do tempo (separado do index.html na V3.68)
    // ============================================================================
    // 12. AGENDA COM RECORRÊNCIA & LINHA DO TEMPO
    // ============================================================================
    function getEventsForDate(isoStr) {
      const targetDate = parseISOToLocalDate(isoStr);
      const targetDow = targetDate.getDay();
      const targetDom = targetDate.getDate();

      return (appState.agenda || []).filter(ev => {
        if (!ev.date) return false;
        if (ev.date === isoStr) return true;
        if (isoStr < ev.date) return false;

        const rec = ev.recorrencia || 'none';
        if (rec === 'daily') return true;
        if (rec === 'weekdays') return targetDow >= 1 && targetDow <= 5;
        if (rec === 'weekly') return parseISOToLocalDate(ev.date).getDay() === targetDow;
        if (rec === 'monthly') return parseISOToLocalDate(ev.date).getDate() === targetDom;
        return false;
      });
    }

    function getRecorrenciaLabel(rec) {
      if (rec === 'daily') return '🔁 Diário';
      if (rec === 'weekdays') return '🔁 Seg a Sex';
      if (rec === 'weekly') return '🔁 Semanal';
      if (rec === 'monthly') return '🔁 Mensal';
      return '';
    }

    function renderAgendaFilterPills() {
      const container = document.getElementById('familia-filter-pills');
      if (!container) return;
      const lista = appState.integrantes || DEFAULT_INTEGRANTES;
      const pillsHTML = [
        `<button type="button" class="pill ${currentAgendaFilter === 'Todos' ? 'active' : ''}" onclick="setAgendaFilter('Todos')">Todos</button>`,
        ...lista.map(m => `
          <button type="button" class="pill ${currentAgendaFilter === m.nome ? 'active' : ''}" onclick="setAgendaFilter('${escapeJSArg(m.nome)}')">
            <span style="width:8px; height:8px; border-radius:50%; background:${currentAgendaFilter === m.nome ? '#fff' : escapeHTML(m.cor)}; display:inline-block;"></span>
            ${escapeHTML(m.nome)}
          </button>
        `),
        `<button type="button" class="pill add-member" onclick="openModalNovoIntegrante()">+ Integrante</button>`
      ].join('');
      container.innerHTML = pillsHTML;
    }

    function setAgendaFilter(cat) {
      currentAgendaFilter = cat;
      if (currentFamiliaSubtab !== 'agenda') {
        switchFamiliaSubtab('agenda');
      }
      renderAgendaFilterPills();
      renderCalendar();
      renderAgenda();
    }

    function changeMonth(delta) {
      calCurrentMonth += delta;
      if (calCurrentMonth < 0) { calCurrentMonth = 11; calCurrentYear--; }
      else if (calCurrentMonth > 11) { calCurrentMonth = 0; calCurrentYear++; }
      renderCalendar();
    }

    function selectCalendarDay(isoStr) {
      selectedDateISO = isoStr;
      renderCalendar();
      renderAgenda();
    }

    function openModalAgenda(editId = null, prefillDate = null) {
      const item = editId ? appState.agenda.find(a => a.id === editId) : null;
      const baseDate = item ? item.date : (prefillDate || selectedDateISO);
      const defaultCat = item ? (item.categoria === 'Casal' ? 'Família' : item.categoria) : (currentAgendaFilter !== 'Todos' ? currentAgendaFilter : 'Família');
      const defaultRec = item ? (item.recorrencia || 'none') : 'none';

      openSheet(item ? 'Editar Compromisso ✏️' : `Novo Compromisso · ${formatShortBR(baseDate)}`, `
        <label>Data Inicial</label>
        <input type="date" id="inp-ag-date" value="${escapeHTML(baseDate)}" />
        <label>Horário (opcional)</label>
        <input type="time" id="inp-ag-time" value="${escapeHTML(item ? (item.time || '') : '')}" />
        <label>De quem é este compromisso? (pode marcar mais de um)</label>
        ${renderIntegrantesChips(defaultCat, 'inp-ag-cat', true)}
        <label>Repetição / Recorrência</label>
        <div class="chip-group">
          <button type="button" class="chip-opt ${defaultRec === 'none' ? 'selected' : ''}" data-val="none" onclick="selectChip(this, 'inp-ag-rec')">Uma vez</button>
          <button type="button" class="chip-opt ${defaultRec === 'daily' ? 'selected' : ''}" data-val="daily" onclick="selectChip(this, 'inp-ag-rec')">Diário</button>
          <button type="button" class="chip-opt ${defaultRec === 'weekdays' ? 'selected' : ''}" data-val="weekdays" onclick="selectChip(this, 'inp-ag-rec')">Seg a Sex</button>
          <button type="button" class="chip-opt ${defaultRec === 'weekly' ? 'selected' : ''}" data-val="weekly" onclick="selectChip(this, 'inp-ag-rec')">Semanal</button>
          <button type="button" class="chip-opt ${defaultRec === 'monthly' ? 'selected' : ''}" data-val="monthly" onclick="selectChip(this, 'inp-ag-rec')">Mensal</button>
        </div>
        <input type="hidden" id="inp-ag-rec" value="${escapeHTML(defaultRec)}" />
        <label>Descrição</label>
        <input type="text" id="inp-ag-titulo" value="${escapeHTML(item ? item.titulo : '')}" placeholder="Ex: Reunião escolar, Dentista, Academia..." />
      `, () => {
        const date = document.getElementById('inp-ag-date').value || baseDate;
        const time = document.getElementById('inp-ag-time').value;
        const categoria = document.getElementById('inp-ag-cat').value;
        const recorrencia = document.getElementById('inp-ag-rec').value || 'none';
        const titulo = document.getElementById('inp-ag-titulo').value.trim();
        if (!titulo) { showSheetError('Informe o nome do compromisso.'); return false; }

        if (item) {
          item.date = date;
          item.time = time;
          item.categoria = categoria;
          item.recorrencia = recorrencia;
          item.titulo = titulo;
        } else {
          appState.agenda.push({ id: Date.now(), date, time, categoria, recorrencia, titulo });
        }
        selectedDateISO = date;
        hojeSelectedDateISO = date;
        const d = parseISOToLocalDate(date);
        calCurrentYear = d.getFullYear();
        calCurrentMonth = d.getMonth();
        saveState(['agenda']);
        if (!item) {
          fireNotificationTrigger('agendaNovoCompromisso', {
            title: `📅 Novo compromisso (${categoria})`,
            body: `${titulo} em ${formatShortBR(date)}${time ? ' às ' + time : ''}`,
            tab: 'familia',
            targetProfiles: ['Todos']
          });
        }
        showToast(item ? 'Compromisso atualizado!' : 'Compromisso salvo!');
      });
    }

    function deleteAgenda(id) {
      openConfirmSheet('Excluir Compromisso', 'Deseja remover este compromisso (e suas repetições, se houver)?', () => {
        appState.agenda = appState.agenda.filter(a => a.id !== id);
        saveState(['agenda']);
        showToast('Compromisso removido.');
      }, 'Excluir', true);
    }
