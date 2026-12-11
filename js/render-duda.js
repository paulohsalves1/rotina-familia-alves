// [js/render-duda.js] Tela da Duda (separado do render.js na V3.71)
    function renderDuda() {
      const today = getTodayISO();
      if (dudaSelectedDateISO > today) dudaSelectedDateISO = today;

      const isSelectedToday = dudaSelectedDateISO === today;
      const dayMissions = getMissionsForDate(dudaSelectedDateISO);
      const doneIds = getCompletedIdsForDate(dudaSelectedDateISO);
      const total = dayMissions.length;
      const done = dayMissions.filter(m => doneIds.includes(m.id)).length;
      const pct = total ? Math.round((done / total) * 100) : 0;
      const saldo = appState.estrelasTotais || 0;

      document.getElementById('duda-today-stars').textContent = `⭐ ${done} ${done === 1 ? 'estrela' : 'estrelas'} ${isSelectedToday ? 'hoje' : `em ${formatShortBR(dudaSelectedDateISO)}`}`;
      document.getElementById('duda-total-stars').textContent = `🏆 Saldo: ${saldo} ${saldo === 1 ? 'estrela' : 'estrelas'} ▾`;
      document.getElementById('duda-counter-text').textContent = `${done} de ${total} Missões Feitas!`;
      document.getElementById('duda-progress-fill').style.width = pct + '%';

      const banner = document.getElementById('duda-celebration-banner');
      if (total > 0 && done === total) {
        banner.textContent = isSelectedToday
          ? '🎉 INCRÍVEL DUDA! Você completou TODAS as missões de hoje!'
          : `🎉 Você completou TODAS as missões de ${formatShortBR(dudaSelectedDateISO)}!`;
        banner.classList.remove('hidden');
      } else {
        banner.classList.add('hidden');
      }

      const recentPenalties = (appState.historicoEstrelas || []).filter(h => (h.tipo === 'penalty' || h.delta < 0) && !h.vistaPelaDuda);
      const transContainer = document.getElementById('duda-transparency-container');
      if (recentPenalties.length > 0) {
        transContainer.innerHTML = `
          <div class="duda-transparency-card">
            <div class="duda-transparency-head">
              <h3>💬 Recado Importante sobre Estrelas</h3>
              <button type="button" class="btn-past-weeks" style="background:#fff; color:var(--accent-dark); border:1px solid var(--accent-border);" onclick="openModalDudaExtrato()">Ver Tudo</button>
            </div>
            ${recentPenalties.map(p => `
              <div class="duda-penalty-item">
                <div>
                  <strong>${p.delta} ${Math.abs(p.delta) === 1 ? 'estrela' : 'estrelas'} (${formatShortBR(p.date)})</strong>
                  <p>${escapeHTML(p.motivo)}</p>
                  <small>Explicado por ${escapeHTML(p.autor || 'Pais')}</small>
                </div>
                <button type="button" class="btn-duda-ack" onclick="acknowledgePenaltyDuda(${p.id})">Entendi 👍</button>
              </div>
            `).join('')}
          </div>
        `;
      } else {
        transContainer.innerHTML = '';
      }

      const thisMon = getMondayOfWeekISO(today);
      const weekDates = getWeekDatesArray(thisMon);
      let weekTotalStars = 0;
      weekDates.forEach(d => {
        const mForDay = getMissionsForDate(d);
        const doneForDay = getCompletedIdsForDate(d);
        weekTotalStars += mForDay.filter(m => doneForDay.includes(m.id)).length;
      });

      document.getElementById('duda-week-title').textContent = `📅 Minha Semana (${weekTotalStars} ⭐)`;
      document.getElementById('duda-week-strip').innerHTML = weekDates.map((iso, idx) => {
        const mForDay = getMissionsForDate(iso);
        const doneForDay = getCompletedIdsForDate(iso);
        const dCount = mForDay.filter(m => doneForDay.includes(m.id)).length;
        const isT = iso === today;
        const isSel = iso === dudaSelectedDateISO;
        const isFut = iso > today;
        return `
          <button type="button" class="week-day-pill ${isT ? 'today' : ''} ${isSel ? 'selected' : ''} ${isFut ? 'future' : ''}"
            ${isFut ? 'disabled' : `onclick="selectDudaWeekDay('${iso}')"`}>
            <small>${DIAS_CURTOS_SEG_DOM[idx]}</small>
            <strong>${iso.split('-')[2]}</strong>
            <span>${isFut ? '-' : `${dCount}⭐`}</span>
          </button>
        `;
      }).join('');

      const { medals } = computeDudaStatsAndMedals();
      renderStreakBoxes();
      document.getElementById('duda-medals-container').innerHTML = medals.map(med => `
        <span class="medal-pill ${med.unlocked ? '' : 'locked'}">${med.unlocked ? med.icon : '🔒'} ${escapeHTML(med.label)}</span>
      `).join('');

      const roNotice = document.getElementById('duda-readonly-notice');
      if (!isSelectedToday) {
        roNotice.innerHTML = `👀 Você está vendo as missões de <strong>${formatShortBR(dudaSelectedDateISO)}</strong> (somente consulta). <span style="text-decoration:underline; cursor:pointer;" onclick="selectDudaWeekDay('${today}')">Voltar para Hoje</span>`;
        roNotice.classList.remove('hidden');
      } else {
        roNotice.classList.add('hidden');
      }

      document.getElementById('duda-long-goal-container').innerHTML = renderLongGoalCardHTML(false);

      const wishes = appState.desejos || [];
      document.getElementById('duda-wishes-container').innerHTML = wishes.length
        ? wishes.map(w => {
            const isApproved = w.status === 'aprovado';
            const isRejected = w.status === 'recusado';
            return `
              <div class="duda-wish-item ${isApproved ? 'approved' : (isRejected ? 'rejected' : '')}">
                <div style="flex:1;">
                  <div>${isApproved ? '🎉' : (isRejected ? '💬' : '🎁')} <strong>${escapeHTML(w.titulo)}</strong></div>
                  ${isRejected && w.motivoRecusa ? `<div class="duda-wish-reason">Recado: ${escapeHTML(w.motivoRecusa)}</div>` : ''}
                </div>
                <span class="wish-tag-mini">
                  ${isApproved ? '✅ Aprovado!' : (isRejected ? '❌ Recusado' : `⭐ ${w.custo}`)}
                </span>
              </div>
            `;
          }).join('')
        : '<p class="hint" style="margin:4px 0 0;">Toque em "+ Escolher Desejo" para pedir uma recompensa ou meta!</p>';

      const turnos = ["Manhã", "Tarde", "Noite"];
      const container = document.getElementById('duda-missoes-container');
      if (!dayMissions.length) {
        container.innerHTML = `
          <div class="duda-week-card" style="text-align:center; padding:22px 16px; margin-top:12px;">
            <div style="font-size:32px; margin-bottom:6px;">🎈</div>
            <strong style="font-size:16px; color:var(--text-main);">Nenhuma missão para este dia!</strong>
            <p class="hint" style="margin:6px 0 0;">Aproveite o dia livre, Duda!</p>
          </div>
        `;
        return;
      }
      container.innerHTML = turnos.map(turno => {
        const list = sortDudaMissions(dayMissions.filter(m => m.turno === turno), doneIds);
        if (!list.length) return '';
        const icon = turno === "Manhã" ? "☀️" : (turno === "Tarde" ? "🌤️" : "🌙");
        return `
          <div class="duda-turno-title">${icon} ${turno}</div>
          ${list.map(m => {
            const isDone = doneIds.includes(m.id);
            const desc = (m.descricao || '').trim();
            return `
              <div class="duda-mission-card ${isDone ? 'completed' : ''} ${!isSelectedToday ? 'locked-past' : ''}" onclick="toggleMissao(${m.id})">
                <div class="mission-left">
                  <span class="mission-emoji">${escapeHTML(m.emoji)}</span>
                  <div class="mission-text-col">
                    <span>${escapeHTML(m.titulo)}</span>
                    ${desc ? `<span class="mission-sub-hint">${escapeHTML(desc)}</span>` : ''}
                  </div>
                </div>
                <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
                  ${desc ? `<button type="button" class="btn-mission-detail" onclick="event.stopPropagation(); openModalDetalheMissao(${m.id})">ℹ️</button>` : ''}
                  <span class="mission-star-tag">${isDone ? '⭐ +1' : '+1 ⭐'}</span>
                  <div class="mission-circle">${isDone ? '✓' : ''}</div>
                </div>
              </div>
            `;
          }).join('')}
        `;
      }).join('');
    }
