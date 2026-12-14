// [js/render-hoje.js] Tela Hoje, calendário e agenda (separado do render.js na V3.71)
    function renderHoje() {
      const today = getTodayISO();
      const isToday = hojeSelectedDateISO === today;
      const dObj = parseISOToLocalDate(hojeSelectedDateISO);
      const diaSemana = DIAS_SEMANA_PT[dObj.getDay()];

      document.getElementById('hoje-day-label').textContent = isToday ? `Hoje · ${formatShortBR(hojeSelectedDateISO)}` : formatShortBR(hojeSelectedDateISO);
      document.getElementById('hoje-day-sublabel').textContent = diaSemana;
      document.getElementById('btn-back-today').classList.toggle('hidden', isToday);

      const alertBox = document.getElementById('hoje-med-alert-box');
      if (alertBox) {
        const overdueMeds = (appState.saude.remedios || []).filter(r => {
          const prox = getProximaDoseInfo(r);
          return prox && prox.overdue;
        });
        alertBox.innerHTML = overdueMeds.map(r => {
          const prox = getProximaDoseInfo(r);
          return `
            <div class="med-alert-banner">
              <div>
                <strong>⏰ Dose atrasada: ${escapeHTML(r.nome)} (${escapeHTML(r.dosagem)})</strong>
                <small>Prevista para ${escapeHTML(prox.texto)} · Última: ${escapeHTML(r.ultimaDoseTexto)}</small>
              </div>
              <button type="button" class="btn-med-quick" onclick="openModalRegistrarDose(${r.id})">Dar Agora</button>
            </div>
          `;
        }).join('');
      }

      const log = getLogisticaForDate(hojeSelectedDateISO);
      document.getElementById('hoje-leva').textContent = log.leva;
      document.getElementById('hoje-busca').textContent = log.busca;

      const dayMissions = getMissionsForDate(hojeSelectedDateISO);
      const totalM = dayMissions.length;
      const doneIds = getCompletedIdsForDate(hojeSelectedDateISO);
      const doneM = dayMissions.filter(m => doneIds.includes(m.id)).length;
      const pct = totalM ? Math.round((doneM / totalM) * 100) : 0;
      const pendentesCasa = (appState.pendencias || []).filter(p => !p.done).length;
      const dayEvents = getEventsForDate(hojeSelectedDateISO);

      document.getElementById('hoje-status-badge').textContent = isToday
        ? `✨ Relance de Hoje · ${dayEvents.length} ${dayEvents.length === 1 ? 'evento' : 'eventos'}`
        : `📅 Visão de ${formatShortBR(hojeSelectedDateISO)} · ${dayEvents.length} ${dayEvents.length === 1 ? 'evento' : 'eventos'}`;
      document.getElementById('logistica-card-title').textContent = isToday ? 'Duda · Relance de Hoje' : `Duda · ${formatShortBR(hojeSelectedDateISO)}`;
      document.getElementById('hoje-glance-summary').textContent = `${doneM}/${totalM} missões feitas · ${pendentesCasa} ${pendentesCasa === 1 ? 'pendência aberta' : 'pendências abertas'}`;
      document.getElementById('adult-duda-progress-label').textContent = isToday ? 'Missões da Duda (Hoje)' : `Missões da Duda (${formatShortBR(hojeSelectedDateISO)})`;
      document.getElementById('adult-duda-progress-text').textContent = `${doneM} de ${totalM}`;
      document.getElementById('adult-duda-progress-fill').style.width = pct + '%';

      document.getElementById('pendencias-list').innerHTML = appState.pendencias.length
        ? appState.pendencias.map(p => `
            <div class="check-item ${p.done ? 'done' : ''}">
              <span onclick="togglePendencia(${p.id})" style="flex:1;">
                <span class="item-text-main">${p.done ? '✅' : '⬜'} ${escapeHTML(p.texto)}</span>
                ${p.valor ? `<span class="valor-pill">${escapeHTML(p.valor)}</span>` : ''}
              </span>
              <span class="item-actions-inline">
                <button type="button" class="btn-bridge ${p.enviadoFinanceiro ? 'sent' : ''}" onclick="openBridgeFromPendencia(${p.id})" title="Enviar pendência ao App de Finanças">
                  ${p.enviadoFinanceiro ? '✅ Finanças' : '💸 Finanças'}
                </button>
                <span class="act-icon" title="Editar" onclick="openModalPendencia(${p.id})">✏️</span>
                <span class="act-icon" title="Excluir" onclick="deletePendencia(${p.id})">🗑️</span>
              </span>
            </div>
          `).join('')
        : '<p class="hint" style="margin:2px 0;">Nenhuma pendência aberta na casa.</p>';

      const checkinHojeBox = document.getElementById('hoje-checkin-apoio-box');
      if (checkinHojeBox) {
        const ci = appState.checkinsApoio && appState.checkinsApoio[hojeSelectedDateISO];
        if (ci) {
          checkinHojeBox.innerHTML = `
            <div class="card">
              <div class="card-header" style="margin-bottom:8px;">
                <h2>📋 Check-in da Duda · Rede de Apoio</h2>
                <button type="button" class="btn-mini" onclick="openModalCheckinApoio('${hojeSelectedDateISO}')">✏️ Editar</button>
              </div>
              ${renderCheckinSummaryContentHTML(ci)}
            </div>
          `;
        } else {
          checkinHojeBox.innerHTML = '';
        }
      }

      document.getElementById('mural-card-title').textContent = isToday ? '📌 Mural de Hoje' : `📌 Mural · ${formatShortBR(hojeSelectedDateISO)}`;
      const muralDoDia = appState.mural.filter(m => !m.date || m.date === hojeSelectedDateISO);
      document.getElementById('mural-list').innerHTML = muralDoDia.length
        ? muralDoDia.map(m => `
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; padding:6px 0; border-bottom:1px solid rgba(133,77,14,0.12); font-size:14px;">
              <div><strong>${escapeHTML(m.autor)}:</strong> ${escapeHTML(m.texto)}</div>
              <span class="item-actions-inline">
                <span class="act-icon" title="Editar" onclick="openModalMural(${m.id})">✏️</span>
                <span class="act-icon" title="Excluir" onclick="deleteMural(${m.id})">🗑️</span>
              </span>
            </div>
          `).join('')
        : '<p class="hint" style="margin:0;">Nenhum recado registrado neste dia.</p>';
    }

    function renderCalendar() {
      document.getElementById('cal-month-label').textContent = `${MESES_PT[calCurrentMonth]} ${calCurrentYear}`;
      const grid = document.getElementById('cal-days-grid');
      const firstDayWeek = new Date(calCurrentYear, calCurrentMonth, 1).getDay();
      const daysInMonth = new Date(calCurrentYear, calCurrentMonth + 1, 0).getDate();
      const today = getTodayISO();
      const memberMeta = buildMemberMetaCache();

      let html = '';
      for (let i = 0; i < firstDayWeek; i++) html += `<div class="cal-day empty"></div>`;

      for (let day = 1; day <= daysInMonth; day++) {
        const isoStr = `${calCurrentYear}-${String(calCurrentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const dayEvents = getEventsForDate(isoStr).filter(a => {
          const cat = a.categoria === 'Casal' ? 'Família' : (a.categoria || 'Família');
          return currentAgendaFilter === 'Todos' || cat.split(' + ').includes(currentAgendaFilter);
        });
        const isToday = isoStr === today;
        const isSelected = isoStr === selectedDateISO;

        const dots = dayEvents.slice(0, 3).map(ev => {
          const cat = ev.categoria === 'Casal' ? 'Família' : (ev.categoria || 'Família');
          const cor = (memberMeta[cat.split(' + ')[0]] && memberMeta[cat.split(' + ')[0]].cor) || '#4A7C59';
          return `<span class="cal-dot" style="background:${escapeHTML(cor)};"></span>`;
        }).join('');

        html += `
          <div class="cal-day ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''}" onclick="selectCalendarDay('${isoStr}')">
            <span>${day}</span>
            <div class="cal-dots">${dots}</div>
          </div>
        `;
      }
      grid.innerHTML = html;
    }

    function renderAgenda() {
      const today = getTodayISO();
      const label = selectedDateISO === today ? `Hoje (${formatShortBR(selectedDateISO)})` : formatShortBR(selectedDateISO);
      document.getElementById('selected-day-title').textContent = `📅 Eventos · ${label}`;
      const memberMeta = buildMemberMetaCache();

      const filtrados = getEventsForDate(selectedDateISO)
        .filter(a => {
          const cat = a.categoria === 'Casal' ? 'Família' : (a.categoria || 'Família');
          return currentAgendaFilter === 'Todos' || cat.split(' + ').includes(currentAgendaFilter);
        })
        .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));

      document.getElementById('agenda-list').innerHTML = filtrados.length
        ? filtrados.map(a => {
            const cat = a.categoria === 'Casal' ? 'Família' : (a.categoria || 'Família');
            const meta = memberMeta[cat.split(' + ')[0]] || { emoji: '📌', cor: '#4A7C59' };
            const rec = getRecorrenciaLabel(a.recorrencia);
            return `
              <div class="agenda-item">
                <div>
                  <span class="agenda-tag" style="background:${escapeHTML(meta.cor)}1A; color:${escapeHTML(meta.cor)};">${escapeHTML(meta.emoji)} ${escapeHTML(cat)}</span>
                  <strong>${a.time ? escapeHTML(a.time) + ' - ' : ''}</strong>${escapeHTML(a.titulo)}
                  ${rec ? `<span class="valor-pill">${escapeHTML(rec)}</span>` : ''}
                </div>
                <span class="item-actions-inline">
                  <span class="act-icon" title="Editar" onclick="openModalAgenda(${a.id})">✏️</span>
                  <span class="act-icon" title="Excluir" onclick="deleteAgenda(${a.id})">🗑️</span>
                </span>
              </div>
            `;
          }).join('')
        : '<p class="hint" style="margin:0;">Nenhum compromisso nesta data/filtro.</p>';
    }
