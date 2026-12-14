// [js/render-apoio.js] Modo Apoio (rede de apoio) (separado do render.js na V3.71)
    function renderApoio() {
      const today = getTodayISO();
      const iso = apoioSelectedDateISO || today;
      const isToday = iso === today;
      const dObj = parseISOToLocalDate(iso);
      const diaSemana = DIAS_SEMANA_PT[dObj.getDay()];

      document.getElementById('apoio-day-label').textContent = isToday ? `Hoje · ${formatShortBR(iso)}` : formatShortBR(iso);
      document.getElementById('apoio-day-sublabel').textContent = diaSemana;
      document.getElementById('btn-apoio-back-today').classList.toggle('hidden', isToday);

      const log = getLogisticaForDate(iso);
      document.getElementById('apoio-logistica-title').textContent = isToday ? '🎒 Logística da Duda · Hoje' : `🎒 Logística · ${formatShortBR(iso)}`;
      document.getElementById('apoio-leva').textContent = log.leva;
      document.getElementById('apoio-busca').textContent = log.busca;

      document.getElementById('apoio-agenda-title').textContent = isToday ? '📅 Agenda da Duda · Hoje' : `📅 Agenda · ${formatShortBR(iso)}`;
      const dudaAgenda = getEventsForDate(iso)
        .filter(ev => {
          const cat = ev.categoria === 'Casal' ? 'Família' : (ev.categoria || 'Família');
          return cat.includes('Duda') || cat === 'Família';
        })
        .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));

      document.getElementById('apoio-agenda-list').innerHTML = dudaAgenda.length
        ? dudaAgenda.map(a => {
            const cat = a.categoria === 'Casal' ? 'Família' : (a.categoria || 'Família');
            const rec = getRecorrenciaLabel(a.recorrencia);
            return `
              <div class="agenda-item">
                <div>
                  <span class="agenda-tag">${cat === 'Família' ? '🏡 Família' : '🌟 ' + escapeHTML(cat)}</span>
                  <strong>${a.time ? escapeHTML(a.time) + ' - ' : ''}</strong>${escapeHTML(a.titulo)}
                  ${rec ? `<span class="valor-pill">${escapeHTML(rec)}</span>` : ''}
                </div>
              </div>
            `;
          }).join('')
        : '<p class="hint" style="margin:0;">Sem compromissos da Duda nesta data.</p>';

      const apoioMissoesTitle = document.getElementById('apoio-missoes-title');
      if (apoioMissoesTitle) {
        apoioMissoesTitle.textContent = isToday ? '🌟 Missões da Duda · Hoje' : `🌟 Missões da Duda · ${formatShortBR(iso)}`;
      }
      const apoioDayMissions = getMissionsForDate(iso);
      const apoioDoneIds = getCompletedIdsForDate(iso);
      const apoioDoneCount = apoioDayMissions.filter(m => apoioDoneIds.includes(m.id)).length;
      const apoioCounterEl = document.getElementById('apoio-missoes-counter');
      if (apoioCounterEl) {
        apoioCounterEl.textContent = `${apoioDoneCount} de ${apoioDayMissions.length} feitas`;
      }
      const apoioMissoesList = document.getElementById('apoio-missoes-list');
      if (apoioMissoesList) {
        const isFutureDay = iso > today;
        const sortedMissions = sortDudaMissions(apoioDayMissions, apoioDoneIds);
        apoioMissoesList.innerHTML = sortedMissions.length
          ? sortedMissions.map(m => {
              const isDone = apoioDoneIds.includes(m.id);
              const isApoioExtra = Boolean(m.criadoPorApoio);
              const desc = (m.descricao || '').trim();
              const turnoIcon = m.turno === 'Manhã' ? '☀️' : (m.turno === 'Tarde' ? '🌤️' : '🌙');
              const badgeLabel = isApoioExtra
                ? `⚡ Extra · por ${m.criadoPorApoio}`
                : `${turnoIcon} ${m.turno || 'Manhã'}`;
              return `
                <div class="check-item ${isDone ? 'done' : ''}">
                  <div onclick="${isFutureDay ? "showToast('Missões de dias futuros ainda não podem ser marcadas.', true)" : `toggleMissaoApoio('${iso}', ${m.id})`}" style="flex:1; min-width:0; cursor:${isFutureDay ? 'default' : 'pointer'};">
                    <div>
                      <span class="mission-freq-badge ${isApoioExtra ? 'oneoff' : ''}">${escapeHTML(badgeLabel)}</span>
                      <span class="item-text-main">${isDone ? '✅' : '⬜'} ${escapeHTML(m.emoji)} <strong>${escapeHTML(m.titulo)}</strong></span>
                    </div>
                    ${desc ? `<span class="mission-desc-preview">${escapeHTML(desc)}</span>` : ''}
                  </div>
                  <span class="item-actions-inline">
                    ${desc ? `<button type="button" class="btn-mission-detail" onclick="openModalDetalheMissao(${m.id})" title="Ver detalhamento">ℹ️</button>` : ''}
                    <span class="badge-user">+1 ⭐</span>
                    ${isApoioExtra ? `
                      <span class="act-icon" title="Editar missão extra" onclick="openModalMissaoExtraApoio(${m.id})">✏️</span>
                      <span class="act-icon" title="Excluir missão extra" onclick="deleteMissaoExtraApoio(${m.id})">🗑️</span>
                    ` : ''}
                  </span>
                </div>
              `;
            }).join('')
          : '<p class="hint" style="margin:0;">Nenhuma missão programada para este dia. Toque em "+ Extra" se precisar adicionar uma tarefa.</p>';
      }

      const s = appState.saude;
      const remedios = s.remedios || [];
      document.getElementById('apoio-remedio-box').innerHTML = remedios.length
        ? remedios.map(r => {
            const prox = getProximaDoseInfo(r);
            return `
              <div class="remedio-card ${prox && prox.overdue ? 'overdue' : ''}">
                <strong>${escapeHTML(r.nome)}</strong> (${escapeHTML(r.dosagem)})
                <div style="font-size:13px; color:var(--text-muted); margin-top:3px;">
                  Última dose: <strong>${escapeHTML(r.ultimaDoseTexto)}</strong> por ${escapeHTML(r.responsavelUltima)}
                </div>
                ${prox ? `<div style="font-size:12px; font-weight:800; color:${prox.overdue ? 'var(--accent-dark)' : 'var(--primary-dark)'}; margin-top:3px;">
                  ${prox.overdue ? '⏰ Dose atrasada! Prevista para ' : '⏱️ Próxima dose: '}${escapeHTML(prox.texto)}
                </div>` : ''}
              </div>
            `;
          }).join('')
        : '<p class="hint" style="margin:0;">Nenhum remédio ativo hoje.</p>';

      const apoioCheckinTitle = document.getElementById('apoio-checkin-title');
      const btnApoioCheckin = document.getElementById('btn-apoio-checkin');
      const apoioCheckinBox = document.getElementById('apoio-checkin-box');
      if (apoioCheckinBox) {
        const ci = appState.checkinsApoio && appState.checkinsApoio[iso];
        if (apoioCheckinTitle) {
          apoioCheckinTitle.textContent = isToday ? '📋 Check-in Diário da Duda' : `📋 Check-in · ${formatShortBR(iso)}`;
        }
        if (btnApoioCheckin) {
          btnApoioCheckin.textContent = ci ? '✏️ Atualizar' : '+ Registrar';
        }
        apoioCheckinBox.innerHTML = ci
          ? renderCheckinSummaryContentHTML(ci)
          : '<p class="hint" style="margin:0;">Registre rapidamente alimentação, sono/soneca, humor, água/banho e observações do dia para os pais acompanharem.</p>';
      }

      document.getElementById('apoio-ficha-box').innerHTML = `
        <p><strong>⚠️ Alergias:</strong> ${escapeHTML(s.ficha.alergias)}</p>
        <p><strong>Tipo Sanguíneo:</strong> ${escapeHTML(s.ficha.tipoSanguineo)}</p>
        <p><strong>Pediatra:</strong> ${escapeHTML(s.ficha.pediatra)}</p>
        <p><strong>Plano / Cart.:</strong> ${escapeHTML(s.ficha.plano)}</p>
        ${renderDudaEssentialDocsMirrorHTML()}
      `;

      const apoioMuralTitle = document.getElementById('apoio-mural-title');
      if (apoioMuralTitle) {
        apoioMuralTitle.textContent = isToday ? '📌 Mural de Hoje' : `📌 Mural · ${formatShortBR(iso)}`;
      }
      const apoioMuralList = document.getElementById('apoio-mural-list');
      if (apoioMuralList) {
        const muralDoDia = (appState.mural || []).filter(m => !m.date || m.date === iso);
        apoioMuralList.innerHTML = muralDoDia.length
          ? muralDoDia.map(m => `
              <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; padding:7px 0; border-bottom:1px solid rgba(133,77,14,0.12); font-size:14px;">
                <div><strong>${escapeHTML(m.autor)}:</strong> ${escapeHTML(m.texto)}</div>
                <span class="item-actions-inline">
                  <span class="act-icon" title="Editar" onclick="openModalMuralApoio(${m.id})">✏️</span>
                  <span class="act-icon" title="Excluir" onclick="deleteMural(${m.id})">🗑️</span>
                </span>
              </div>
            `).join('')
          : '<p class="hint" style="margin:0;">Nenhum recado registrado neste dia.</p>';
      }
    }
