// [js/render-admin-duda.js] Painel dos pais para a Duda (missões, estrelas, desejos) (separado do render.js na V3.71)
    function renderAdminDuda() {
      const saldo = appState.estrelasTotais || 0;
      document.getElementById('admin-estrelas-count').textContent = `⭐ ${saldo} estrelas`;

      const today = getTodayISO();
      const thisMon = getMondayOfWeekISO(today);
      const weekDates = getWeekDatesArray(thisMon);

      if (!weekDates.includes(adminWeekSelectedDateISO) || adminWeekSelectedDateISO > today) {
        adminWeekSelectedDateISO = today;
      }

      document.getElementById('admin-week-range-label').textContent = `Semana atual (${formatShortBR(weekDates[0])} a ${formatShortBR(weekDates[6])}) · Toque em um dia`;
      document.getElementById('admin-week-strip').innerHTML = weekDates.map((iso, idx) => {
        const dayM = getMissionsForDate(iso);
        const dayDoneIds = getCompletedIdsForDate(iso);
        const doneCount = dayM.filter(m => dayDoneIds.includes(m.id)).length;
        const totalForDay = dayM.length;
        const isToday = iso === today;
        const isSelected = iso === adminWeekSelectedDateISO;
        const isFuture = iso > today;
        return `
          <button type="button" class="week-day-pill ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''} ${isFuture ? 'future' : ''}"
            ${isFuture ? 'disabled' : `onclick="selectAdminWeekDay('${iso}')"`}>
            <small>${DIAS_CURTOS_SEG_DOM[idx]}</small>
            <strong>${iso.split('-')[2]}</strong>
            <span>${isFuture ? '-' : `${doneCount}/${totalForDay}`}</span>
          </button>
        `;
      }).join('');

      const selDayObj = parseISOToLocalDate(adminWeekSelectedDateISO);
      const selDayLabel = adminWeekSelectedDateISO === today
        ? `Hoje (${formatShortBR(adminWeekSelectedDateISO)} · ${DIAS_SEMANA_PT[selDayObj.getDay()]})`
        : `${formatShortBR(adminWeekSelectedDateISO)} · ${DIAS_SEMANA_PT[selDayObj.getDay()]}`;
      const selDoneIds = getCompletedIdsForDate(adminWeekSelectedDateISO);
      const selDayMissions = sortDudaMissions(getMissionsForDate(adminWeekSelectedDateISO), selDoneIds);
      const selDoneCount = selDayMissions.filter(m => selDoneIds.includes(m.id)).length;

      document.getElementById('admin-week-day-detail').innerHTML = `
        <div class="admin-day-detail-box">
          <div class="admin-day-detail-head">
            <strong>📋 Missões de ${escapeHTML(selDayLabel)}</strong>
            <span class="week-badge-stars">⭐ ${selDoneCount} / ${selDayMissions.length} feitas</span>
          </div>
          ${selDayMissions.length
            ? selDayMissions.map(m => {
                const isDone = selDoneIds.includes(m.id);
                return `
                  <div class="admin-day-mission-row">
                    <span onclick="toggleMissionOnSpecificAdminDate('${adminWeekSelectedDateISO}', ${m.id})" style="cursor:pointer; flex:1;">
                      ${isDone ? '✅' : '⬜'} <strong>${escapeHTML(m.emoji)} ${escapeHTML(m.titulo)}</strong>
                      <small style="color:var(--text-muted); font-weight:700;">${escapeHTML(formatMissionAdminBadge(m))}</small>
                    </span>
                    <span class="item-actions-inline">
                      ${(m.descricao || '').trim() ? `<button type="button" class="btn-mission-detail" onclick="openModalDetalheMissao(${m.id})">ℹ️</button>` : ''}
                      <span class="badge-user" style="cursor:pointer;" onclick="toggleMissionOnSpecificAdminDate('${adminWeekSelectedDateISO}', ${m.id})">
                        ${isDone ? '+1 ⭐' : 'Pendente'}
                      </span>
                    </span>
                  </div>
                `;
              }).join('')
            : '<p class="hint" style="margin:0;">Nenhuma missão programada para este dia.</p>'}
        </div>
      `;

      const { medals } = computeDudaStatsAndMedals();
      renderStreakBoxes();
      document.getElementById('admin-duda-medals-box').innerHTML = medals.map(med => `
        <span class="medal-pill ${med.unlocked ? '' : 'locked'}">${med.unlocked ? med.icon : '🔒'} ${escapeHTML(med.label)}</span>
      `).join('');

      document.getElementById('admin-duda-long-goal-box').innerHTML = renderLongGoalCardHTML(true);

      const pastWeeks = getPastWeeksSummary(4);
      document.getElementById('admin-past-weeks-list').innerHTML = pastWeeks.map(w => `
        <div class="week-history-row">
          <span>Semana <strong>${escapeHTML(w.label)}</strong></span>
          <span class="week-badge-stars">⭐ ${w.stars} / ${w.maxStars}</span>
        </div>
      `).join('');

      const starLogs = appState.historicoEstrelas || [];
      document.getElementById('admin-star-history-list').innerHTML = starLogs.length
        ? starLogs.slice(0, 30).map(h => {
            const isPen = h.tipo === 'penalty' || h.delta < 0;
            const sign = h.delta > 0 ? `+${h.delta}` : `${h.delta}`;
            return `
              <div class="star-log-row ${isPen ? 'penalty' : ''}">
                <div style="flex:1; min-width:0;">
                  <strong>${isPen ? '⚠️ Penalidade' : (h.tipo === 'redeem' ? '🎁 Resgate' : '🌟 Bônus')}</strong>
                  <div style="font-size:13px; margin-top:2px;">${escapeHTML(h.motivo)}</div>
                  <div style="font-size:11px; color:var(--text-muted); margin-top:2px;">
                    ${formatShortBR(h.date)} · por <strong>${escapeHTML(h.autor || 'Pais')}</strong>
                    ${isPen ? (h.vistaPelaDuda ? ' · 👀 Duda já leu' : ' · 🔔 Visível no topo da Duda') : ''}
                  </div>
                </div>
                <div style="display:flex; flex-direction:column; align-items:flex-end; gap:6px; flex-shrink:0;">
                  <span class="star-log-delta">${sign} ⭐</span>
                  <span class="item-actions-inline">
                    <span class="act-icon" title="Editar lançamento" onclick="openModalEditarStarLog(${h.id})">✏️</span>
                    <span class="act-icon" title="Excluir lançamento" onclick="deleteStarLog(${h.id})">🗑️</span>
                  </span>
                </div>
              </div>
            `;
          }).join('')
        : '<p class="hint" style="margin:0;">Nenhum ajuste manual ou penalidade registrada.</p>';

      const wishes = appState.desejos || [];
      const activeGoal = getActiveLongGoalWish();
      document.getElementById('admin-wishes-list').innerHTML = wishes.length
        ? wishes.map(w => {
            const isPending = w.status === 'pendente';
            const isRejected = w.status === 'recusado';
            const canApprove = isPending && saldo >= w.custo;
            const isPinned = activeGoal && activeGoal.id === w.id;
            return `
              <div class="wish-admin-card" style="${isRejected ? 'background:var(--accent-soft); border-color:var(--accent-border);' : (w.status === 'aprovado' ? 'background:var(--primary-soft); border-color:var(--primary-border);' : '')}">
                <div class="wish-admin-top">
                  <div>
                    <strong style="font-size:15px;">${escapeHTML(w.titulo)}</strong>
                    <div style="font-size:12px; color:var(--text-muted); margin-top:2px;">Custo: <strong>⭐ ${w.custo} estrelas</strong> ${isPinned ? '· 🎯 Meta Principal' : ''}</div>
                  </div>
                  <span class="item-actions-inline">
                    <span class="wish-status-pill ${w.status === 'aprovado' ? 'approved' : (isRejected ? 'rejected' : '')}">
                      ${w.status === 'aprovado' ? '✅ Aprovado' : (isRejected ? '❌ Recusado' : '⏳ Pendente')}
                    </span>
                    <span class="act-icon" title="Excluir pedido" onclick="deleteWish(${w.id})">🗑️</span>
                  </span>
                </div>
                ${isRejected && w.motivoRecusa ? `<div class="wish-reason-box">Motivo enviado à Duda: "${escapeHTML(w.motivoRecusa)}"</div>` : ''}
                ${isPending ? `
                  <div class="wish-actions">
                    <button type="button" class="btn-approve" onclick="approveWish(${w.id})" ${!canApprove ? 'style="opacity:0.55;"' : ''}>
                      ${canApprove ? `✅ Aprovar (-${w.custo}⭐)` : `Faltam ${w.custo - saldo}⭐`}
                    </button>
                    ${!isPinned ? `<button type="button" class="btn-secondary" style="padding:10px;" onclick="pinWishAsMainGoal(${w.id})" title="Fixar como meta principal">🎯</button>` : ''}
                    <button type="button" class="btn-reject" onclick="openModalRecusarDesejo(${w.id})">❌ Recusar</button>
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')
        : '<p class="hint" style="margin:0;">A Duda ainda não enviou nenhum pedido de desejo.</p>';

      const todayDoneIdsAdmin = getCompletedIdsForDate(today);
      const sortedAdminMissoes = sortDudaMissions(appState.missoes, todayDoneIdsAdmin);
      document.getElementById('admin-missoes-list').innerHTML = sortedAdminMissoes.length
        ? sortedAdminMissoes.map(m => {
            const desc = (m.descricao || '').trim();
            const isOneOff = (m.frequenciaTipo === 'extraordinaria' || m.frequenciaTipo === 'data_especifica');
            return `
              <div class="check-item">
                <div style="flex:1; min-width:0;">
                  <div>
                    <span class="mission-freq-badge ${isOneOff ? 'oneoff' : ''}">${escapeHTML(formatMissionAdminBadge(m))}</span>
                    ${escapeHTML(m.emoji)} <strong>${escapeHTML(m.titulo)}</strong>
                  </div>
                  ${desc ? `<span class="mission-desc-preview">${escapeHTML(desc)}</span>` : ''}
                </div>
                <span class="item-actions-inline">
                  <span class="badge-user">+1 ⭐</span>
                  <span class="act-icon" title="Editar missão e frequência" onclick="openModalMissao(${m.id})">✏️</span>
                  <span class="act-icon" title="Remover" onclick="deleteMissao(${m.id})">🗑️</span>
                </span>
              </div>
            `;
          }).join('')
        : '<p class="hint" style="margin:0;">Nenhuma missão cadastrada. Toque em "+ Missão" para criar.</p>';
    }
