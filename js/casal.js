// [js/casal.js] Missões do casal com placar (separado do index.html na V3.68)
    // ============================================================================
    // 15C. 🏆 MISSÕES DO CASAL COM PLACAR (PAULO × ISABELA)
    // ============================================================================
    function setCasalPlacarPeriodo(periodo) {
      casalPlacarPeriodo = periodo === 'mes' ? 'mes' : 'semana';
      renderCasalMissoes();
    }

    function getCasalFilteredHistory(periodo) {
      const today = getTodayISO();
      const hist = Array.isArray(appState.casalMissoesHistorico) ? appState.casalMissoesHistorico : [];
      if (periodo === 'mes') {
        const prefix = today.slice(0, 7);
        return hist.filter(h => (h.date || '').startsWith(prefix));
      }
      const weekSet = new Set(getWeekDatesArray(getMondayOfWeekISO(today)));
      return hist.filter(h => weekSet.has(h.date));
    }

    function isCasalMissionCompletedInCycle(m) {
      const today = getTodayISO();
      const hist = Array.isArray(appState.casalMissoesHistorico) ? appState.casalMissoesHistorico : [];
      const tipo = m.frequenciaTipo || 'diaria';
      if (tipo === 'pontual') return Boolean(m.concluidaPontual);
      if (tipo === 'diaria') {
        return hist.some(h => h.missaoId === m.id && h.date === today);
      }
      if (tipo === 'semanal') {
        const weekSet = new Set(getWeekDatesArray(getMondayOfWeekISO(today)));
        return hist.some(h => h.missaoId === m.id && weekSet.has(h.date));
      }
      if (tipo === 'mensal') {
        const prefix = today.slice(0, 7);
        return hist.some(h => h.missaoId === m.id && (h.date || '').startsWith(prefix));
      }
      return false;
    }

    function getCasalMissionFreqLabel(m) {
      const tipo = m.frequenciaTipo || 'diaria';
      if (tipo === 'diaria') return '🔁 Diária';
      if (tipo === 'semanal') {
        const dias = Array.isArray(m.diasSemana) ? m.diasSemana.map(Number) : [];
        const nomes = WEEKDAY_ORDER_SEG_DOM.filter(d => dias.includes(d.dow)).map(d => d.label);
        return nomes.length ? `🗓️ ${nomes.join(', ')}` : '🗓️ Semanal';
      }
      if (tipo === 'mensal') return `📆 Dia ${Number(m.diaMes) || 1}`;
      return '⚡ Pontual';
    }

    function openModalConcluirMissaoCasal(missaoId) {
      const m = (appState.casalMissoes || []).find(item => item.id === missaoId);
      if (!m) return;
      const defaultQuem = (m.responsavelSugerido === 'Paulo' || m.responsavelSugerido === 'Isabela')
        ? m.responsavelSugerido
        : getActiveAdultUser();
      const pts = Math.max(1, Number(m.pontos) || 1);

      openSheet(`Concluir Missão · +${pts} ${pts === 1 ? 'pt' : 'pts'}`, `
        <div class="bridge-summary-card" style="margin-bottom:10px;">
          <div>
            <strong>${escapeHTML(m.emoji || '🏆')} ${escapeHTML(m.titulo)}</strong>
            <small>${escapeHTML(getCasalMissionFreqLabel(m))} · Vale +${pts} ${pts === 1 ? 'ponto' : 'pontos'}</small>
          </div>
          <span style="font-size:20px;">🏅</span>
        </div>
        <label>Quem concluiu esta tarefa?</label>
        <div class="chip-group">
          <button type="button" class="chip-opt ${defaultQuem === 'Paulo' ? 'selected' : ''}" data-val="Paulo" onclick="selectChip(this, 'inp-casal-done-quem')">🧔🏾 Paulo</button>
          <button type="button" class="chip-opt ${defaultQuem === 'Isabela' ? 'selected' : ''}" data-val="Isabela" onclick="selectChip(this, 'inp-casal-done-quem')">👩 Isabela</button>
        </div>
        <input type="hidden" id="inp-casal-done-quem" value="${escapeHTML(defaultQuem)}" />
        <label>Data da Conclusão</label>
        <input type="date" id="inp-casal-done-date" value="${getTodayISO()}" />
      `, () => {
        const quem = document.getElementById('inp-casal-done-quem').value || getActiveAdultUser();
        const date = document.getElementById('inp-casal-done-date').value || getTodayISO();
        const now = new Date();
        const hora = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

        if (!Array.isArray(appState.casalMissoesHistorico)) appState.casalMissoesHistorico = [];
        appState.casalMissoesHistorico.unshift({
          id: Date.now(),
          missaoId: m.id,
          titulo: m.titulo,
          emoji: m.emoji || '🏆',
          pontos: pts,
          quem,
          date,
          hora
        });
        if (appState.casalMissoesHistorico.length > 150) {
          appState.casalMissoesHistorico = appState.casalMissoesHistorico.slice(0, 150);
        }
        if ((m.frequenciaTipo || 'diaria') === 'pontual') {
          m.concluidaPontual = true;
        }
        saveState(['casalMissoes', 'casalMissoesHistorico']);
        fireNotificationTrigger('casalMissaoConcluida', {
          title: `🏆 ${quem} pontuou no Placar do Casal!`,
          body: `${m.emoji || '✅'} ${m.titulo} (+${pts} ${pts === 1 ? 'pt' : 'pts'})`,
          tab: 'familia',
          targetProfiles: ['Paulo', 'Isabela']
        });
        showToast(`🏆 +${pts} ${pts === 1 ? 'ponto' : 'pontos'} para ${quem}!`);
      });
      document.getElementById('sheet-save-btn').textContent = `✅ Somar +${pts} pts`;
    }

    function selectCasalMissionFreqMode(btn, mode) {
      selectChip(btn, 'inp-cm-freq');
      const semBox = document.getElementById('cm-panel-semanal');
      const mesBox = document.getElementById('cm-panel-mensal');
      if (semBox) semBox.classList.toggle('hidden', mode !== 'semanal');
      if (mesBox) mesBox.classList.toggle('hidden', mode !== 'mensal');
    }

    function openModalMissaoCasal(editId = null) {
      const item = editId ? (appState.casalMissoes || []).find(m => m.id === editId) : null;
      const defaultEmoji = item ? (item.emoji || '🏆') : '🏆';
      const defaultPts = item ? (Number(item.pontos) || 2) : 2;
      const defaultFreq = item ? (item.frequenciaTipo || 'diaria') : 'diaria';
      const defaultDias = (item && Array.isArray(item.diasSemana)) ? item.diasSemana.map(Number) : [1, 4];
      const defaultDiaMes = (item && item.diaMes) ? Number(item.diaMes) : 10;
      const defaultResp = item ? (item.responsavelSugerido || 'Casal') : 'Casal';

      openSheet(item ? 'Editar Missão do Casal ✏️' : 'Nova Missão do Casal 🏆', `
        <label>Título da Tarefa</label>
        <input type="text" id="inp-cm-titulo" value="${escapeHTML(item ? item.titulo : '')}" placeholder="Ex: Lavar roupa, Fazer compras, Limpar quintal..." />

        <label>Ícone</label>
        <div class="chip-group">
          ${['🏆', '🍽️', '🧺', '🧹', '🗑️', '🛒', '🚗', '🌱', '🐶', '💊', '📄', '💡'].map(em => `
            <button type="button" class="chip-opt ${defaultEmoji === em ? 'selected' : ''}" data-val="${em}" onclick="selectChip(this, 'inp-cm-emoji')">${em}</button>
          `).join('')}
        </div>
        <input type="hidden" id="inp-cm-emoji" value="${escapeHTML(defaultEmoji)}" />

        <label>Pontuação Definida por Vocês (pontos)</label>
        <div class="chip-group" style="margin-bottom:8px;">
          ${[1, 2, 3, 5, 10].map(p => `
            <button type="button" class="chip-opt ${defaultPts === p ? 'selected' : ''}" onclick="document.getElementById('inp-cm-pts').value=${p}; selectChip(this, 'inp-cm-pts-chip')">+${p} pts</button>
          `).join('')}
        </div>
        <input type="hidden" id="inp-cm-pts-chip" value="${defaultPts}" />
        <input type="number" min="1" max="100" inputmode="numeric" id="inp-cm-pts" value="${defaultPts}" placeholder="Ou digite outra pontuação..." />

        <label>Frequência</label>
        <div class="chip-group">
          <button type="button" class="chip-opt ${defaultFreq === 'diaria' ? 'selected' : ''}" data-val="diaria" onclick="selectCasalMissionFreqMode(this, 'diaria')">🔁 Diária</button>
          <button type="button" class="chip-opt ${defaultFreq === 'semanal' ? 'selected' : ''}" data-val="semanal" onclick="selectCasalMissionFreqMode(this, 'semanal')">🗓️ Semanal</button>
          <button type="button" class="chip-opt ${defaultFreq === 'mensal' ? 'selected' : ''}" data-val="mensal" onclick="selectCasalMissionFreqMode(this, 'mensal')">📆 Mensal</button>
          <button type="button" class="chip-opt ${defaultFreq === 'pontual' ? 'selected' : ''}" data-val="pontual" onclick="selectCasalMissionFreqMode(this, 'pontual')">⚡ Pontual</button>
        </div>
        <input type="hidden" id="inp-cm-freq" value="${escapeHTML(defaultFreq)}" />

        <div id="cm-panel-semanal" class="${defaultFreq === 'semanal' ? '' : 'hidden'}">
          <label>Dias da Semana</label>
          <div class="chip-group" id="cm-weekdays-group">
            ${WEEKDAY_ORDER_SEG_DOM.map(d => `
              <button type="button" class="chip-opt ${defaultDias.includes(d.dow) ? 'selected' : ''}" data-dow="${d.dow}" onclick="toggleMissionWeekdayChip(this)">${d.label}</button>
            `).join('')}
          </div>
        </div>

        <div id="cm-panel-mensal" class="${defaultFreq === 'mensal' ? '' : 'hidden'}">
          <label>Dia do Mês (1 a 31)</label>
          <input type="number" id="inp-cm-dia-mes" min="1" max="31" value="${defaultDiaMes}" />
        </div>

        <label>Responsável Preferencial</label>
        <div class="chip-group">
          <button type="button" class="chip-opt ${defaultResp === 'Casal' ? 'selected' : ''}" data-val="Casal" onclick="selectChip(this, 'inp-cm-resp')">🤝 Ambos / Quem fizer</button>
          <button type="button" class="chip-opt ${defaultResp === 'Paulo' ? 'selected' : ''}" data-val="Paulo" onclick="selectChip(this, 'inp-cm-resp')">🧔🏾 Paulo</button>
          <button type="button" class="chip-opt ${defaultResp === 'Isabela' ? 'selected' : ''}" data-val="Isabela" onclick="selectChip(this, 'inp-cm-resp')">👩 Isabela</button>
        </div>
        <input type="hidden" id="inp-cm-resp" value="${escapeHTML(defaultResp)}" />

        <label>Detalhes / Combinado (opcional)</label>
        <input type="text" id="inp-cm-desc" value="${escapeHTML(item ? (item.descricao || '') : '')}" placeholder="Ex: Inclui secar e guardar" />
      `, () => {
        const titulo = document.getElementById('inp-cm-titulo').value.trim();
        const emoji = document.getElementById('inp-cm-emoji').value || '🏆';
        const pontos = Math.max(1, parseInt(document.getElementById('inp-cm-pts').value, 10) || 1);
        const frequenciaTipo = document.getElementById('inp-cm-freq').value || 'diaria';
        const responsavelSugerido = document.getElementById('inp-cm-resp').value || 'Casal';
        const descricao = document.getElementById('inp-cm-desc').value.trim();

        if (!titulo) { showSheetError('Informe o título da missão do casal.'); return false; }

        let diasSemana = [];
        let diaMes = null;
        if (frequenciaTipo === 'semanal') {
          const btns = document.querySelectorAll('#cm-weekdays-group .chip-opt.selected');
          diasSemana = Array.from(btns).map(b => Number(b.getAttribute('data-dow')));
          if (!diasSemana.length) { showSheetError('Selecione pelo menos um dia da semana.'); return false; }
        } else if (frequenciaTipo === 'mensal') {
          diaMes = parseInt(document.getElementById('inp-cm-dia-mes').value, 10) || 1;
        }

        if (!Array.isArray(appState.casalMissoes)) appState.casalMissoes = [];
        if (item) {
          item.titulo = titulo;
          item.emoji = emoji;
          item.pontos = pontos;
          item.frequenciaTipo = frequenciaTipo;
          item.diasSemana = diasSemana;
          item.diaMes = diaMes;
          item.responsavelSugerido = responsavelSugerido;
          item.descricao = descricao;
          if (frequenciaTipo !== 'pontual') item.concluidaPontual = false;
        } else {
          appState.casalMissoes.push({
            id: Date.now(),
            titulo,
            emoji,
            pontos,
            frequenciaTipo,
            diasSemana,
            diaMes,
            responsavelSugerido,
            descricao,
            concluidaPontual: false
          });
        }
        saveState(['casalMissoes']);
        showToast(item ? 'Missão do casal atualizada!' : 'Missão do casal criada!');
      });
    }

    function deleteMissaoCasal(id) {
      openConfirmSheet('Excluir Missão do Casal', 'Remover esta tarefa da lista do casal? Os pontos já conquistados no extrato permanecem.', () => {
        appState.casalMissoes = (appState.casalMissoes || []).filter(m => m.id !== id);
        saveState(['casalMissoes']);
        showToast('Missão removida.');
      }, 'Excluir', true);
    }

    function deleteCasalExtratoLog(logId) {
      openConfirmSheet('Estornar Conclusão', 'Remover este registro do extrato e descontar os pontos do placar?', () => {
        appState.casalMissoesHistorico = (appState.casalMissoesHistorico || []).filter(h => h.id !== logId);
        saveState(['casalMissoesHistorico']);
        showToast('Registro removido e placar atualizado.');
      }, 'Remover', true);
    }

    function renderCasalMissoes() {
      const periodBtns = document.getElementById('casal-placar-period-btns');
      const placarBox = document.getElementById('casal-placar-box');
      const listEl = document.getElementById('casal-missoes-list');
      const extratoEl = document.getElementById('casal-extrato-list');
      if (!placarBox || !listEl || !extratoEl) return;

      if (periodBtns) {
        periodBtns.innerHTML = `
          <button type="button" class="btn-mini ${casalPlacarPeriodo === 'semana' ? '' : 'export'}" onclick="setCasalPlacarPeriodo('semana')">Semana</button>
          <button type="button" class="btn-mini ${casalPlacarPeriodo === 'mes' ? '' : 'export'}" onclick="setCasalPlacarPeriodo('mes')">Mês</button>
        `;
      }

      const periodLogs = getCasalFilteredHistory(casalPlacarPeriodo);
      let pauloPts = 0;
      let pauloCount = 0;
      let isabelaPts = 0;
      let isabelaCount = 0;

      periodLogs.forEach(h => {
        const pts = Number(h.pontos) || 0;
        if (h.quem === 'Paulo') { pauloPts += pts; pauloCount++; }
        else if (h.quem === 'Isabela') { isabelaPts += pts; isabelaCount++; }
      });

      const totalPts = pauloPts + isabelaPts;
      const pauloPct = totalPts > 0 ? Math.round((pauloPts / totalPts) * 100) : 50;
      const isabelaPct = 100 - pauloPct;
      const periodLabel = casalPlacarPeriodo === 'mes'
        ? `${MESES_PT[parseISOToLocalDate(getTodayISO()).getMonth()]}`
        : 'Semana Atual';

      let statusBanner = `🤝 Empate em ${periodLabel}! Quem marca a próxima?`;
      if (pauloPts > isabelaPts) {
        statusBanner = `🧔🏾 Paulo lidera ${periodLabel} por +${pauloPts - isabelaPts} ${pauloPts - isabelaPts === 1 ? 'pt' : 'pts'}!`;
      } else if (isabelaPts > pauloPts) {
        statusBanner = `👩 Isabela lidera ${periodLabel} por +${isabelaPts - pauloPts} ${isabelaPts - pauloPts === 1 ? 'pt' : 'pts'}!`;
      }

      placarBox.innerHTML = `
        <div class="couple-score-grid">
          <div class="couple-player-box ${pauloPts > isabelaPts ? 'leader' : ''}">
            <span>🧔🏾 Paulo</span>
            <strong>${pauloPts} pts</strong>
            <small>${pauloCount} ${pauloCount === 1 ? 'tarefa' : 'tarefas'}</small>
          </div>
          <div class="couple-player-box ${isabelaPts > pauloPts ? 'leader' : ''}">
            <span>👩 Isabela</span>
            <strong>${isabelaPts} pts</strong>
            <small>${isabelaCount} ${isabelaCount === 1 ? 'tarefa' : 'tarefas'}</small>
          </div>
        </div>
        <div class="couple-split-bar">
          <div class="couple-split-paulo" style="width:${pauloPct}%"></div>
          <div class="couple-split-isabela" style="width:${isabelaPct}%"></div>
        </div>
        <div class="finance-balance-banner" style="margin-bottom:0; justify-content:center;">
          <span>${escapeHTML(statusBanner)}</span>
        </div>
      `;

      const missoes = appState.casalMissoes || [];
      listEl.innerHTML = missoes.length
        ? missoes.map(m => {
            const doneInCycle = isCasalMissionCompletedInCycle(m);
            const freqLabel = getCasalMissionFreqLabel(m);
            const pts = Math.max(1, Number(m.pontos) || 1);
            const respTag = m.responsavelSugerido && m.responsavelSugerido !== 'Casal'
              ? ` · ${m.responsavelSugerido === 'Paulo' ? '🧔🏾 Paulo' : '👩 Isabela'}`
              : '';
            return `
              <div class="check-item ${doneInCycle ? 'done' : ''}">
                <div onclick="openModalConcluirMissaoCasal(${m.id})" style="flex:1; min-width:0; cursor:pointer;">
                  <div>
                    <span class="mission-freq-badge ${m.frequenciaTipo === 'pontual' ? 'oneoff' : ''}">${escapeHTML(freqLabel)}</span>
                    <span class="item-text-main">${doneInCycle ? '✅' : '⬜'} ${escapeHTML(m.emoji || '🏆')} <strong>${escapeHTML(m.titulo)}</strong></span>
                  </div>
                  ${m.descricao || respTag ? `<span class="mission-desc-preview">${escapeHTML((m.descricao || '') + respTag)}</span>` : ''}
                </div>
                <span class="item-actions-inline">
                  <span class="week-badge-stars">+${pts} ${pts === 1 ? 'pt' : 'pts'}</span>
                  <span class="act-icon" title="Editar" onclick="openModalMissaoCasal(${m.id})">✏️</span>
                  <span class="act-icon" title="Excluir" onclick="deleteMissaoCasal(${m.id})">🗑️</span>
                </span>
              </div>
            `;
          }).join('')
        : '<p class="hint" style="margin:0;">Nenhuma missão do casal cadastrada. Toque em "+ Missão" para começar.</p>';

      extratoEl.innerHTML = periodLogs.length
        ? periodLogs.slice(0, 25).map(h => `
            <div class="star-log-row">
              <div>
                <strong>${h.quem === 'Paulo' ? '🧔🏾 Paulo' : '👩 Isabela'}</strong> · ${escapeHTML(h.emoji || '🏆')} ${escapeHTML(h.titulo)}
                <div style="font-size:11px; color:var(--text-muted); margin-top:2px;">
                  ${formatShortBR(h.date)}${h.hora ? ` às ${escapeHTML(h.hora)}` : ''}
                </div>
              </div>
              <span class="item-actions-inline">
                <span class="star-log-delta">+${Number(h.pontos) || 1} pts</span>
                <span class="act-icon" title="Remover registro" onclick="deleteCasalExtratoLog(${h.id})">🗑️</span>
              </span>
            </div>
          `).join('')
        : `<p class="hint" style="margin:0;">Nenhuma conclusão registrada em ${escapeHTML(periodLabel)}.</p>`;
    }
