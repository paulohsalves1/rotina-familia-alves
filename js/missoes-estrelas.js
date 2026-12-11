// [js/missoes-estrelas.js] Missões, estrelas, metas e desejos (separado do index.html na V3.68)
    // ============================================================================
    // 15. MISSÕES, DETALHAMENTO, DIA CLICÁVEL NA SEMANA, METAS & DESEJOS
    // ============================================================================

    function isMissionActiveOnDate(m, isoStr) {
      if (!m) return false;
      const tipo = m.frequenciaTipo || 'diaria';
      if (tipo === 'diaria') return true;
      if (tipo === 'semanal') {
        const d = parseISOToLocalDate(isoStr);
        const dow = d.getDay();
        const dias = Array.isArray(m.diasSemana) ? m.diasSemana.map(Number) : [];
        return dias.includes(dow);
      }
      if (tipo === 'mensal') {
        const d = parseISOToLocalDate(isoStr);
        return d.getDate() === Number(m.diaMes);
      }
      if (tipo === 'extraordinaria' || tipo === 'data_especifica') {
        return Boolean(m.dataUnica && m.dataUnica === isoStr);
      }
      return true;
    }

    const TURNO_ORDER_MAP = { 'Manhã': 1, 'Tarde': 2, 'Noite': 3 };

    function sortDudaMissions(missions, completedIds = null) {
      const doneSet = completedIds ? new Set(completedIds) : null;
      return [...(missions || [])].sort((a, b) => {
        if (doneSet) {
          const aDone = doneSet.has(a.id) ? 1 : 0;
          const bDone = doneSet.has(b.id) ? 1 : 0;
          if (aDone !== bDone) return aDone - bDone;
        }
        const tA = TURNO_ORDER_MAP[a.turno] || 99;
        const tB = TURNO_ORDER_MAP[b.turno] || 99;
        if (tA !== tB) return tA - tB;
        return (a.id || 0) - (b.id || 0);
      });
    }

    function getMissionsForDate(isoStr) {
      return sortDudaMissions((appState.missoes || []).filter(m => isMissionActiveOnDate(m, isoStr)));
    }

    function getMissionFreqShortLabel(m) {
      const tipo = m.frequenciaTipo || 'diaria';
      if (tipo === 'diaria') return 'Diária';
      if (tipo === 'semanal') {
        const dias = Array.isArray(m.diasSemana) ? m.diasSemana.map(Number) : [];
        const nomes = WEEKDAY_ORDER_SEG_DOM.filter(d => dias.includes(d.dow)).map(d => d.label);
        return nomes.length ? nomes.join(', ') : 'Semanal';
      }
      if (tipo === 'mensal') {
        return `Dia ${Number(m.diaMes) || 1}`;
      }
      if (tipo === 'extraordinaria') {
        return m.dataUnica === getTodayISO() ? '⚡ Só hoje' : `⚡ ${formatShortBR(m.dataUnica)}`;
      }
      if (tipo === 'data_especifica') {
        return `📅 ${formatShortBR(m.dataUnica)}`;
      }
      return 'Diária';
    }

    function formatMissionAdminBadge(m) {
      const tipo = m.frequenciaTipo || 'diaria';
      const turno = m.turno || 'Manhã';
      const autorTag = m.criadoPorApoio ? ` · por ${m.criadoPorApoio}` : '';
      if (tipo === 'diaria') return `[${turno}]`;
      if (tipo === 'semanal') return `[${turno} · ${getMissionFreqShortLabel(m)}]`;
      if (tipo === 'mensal') return `[${turno} · ${getMissionFreqShortLabel(m)}]`;
      if (tipo === 'extraordinaria') {
        return m.dataUnica === getTodayISO()
          ? `[⚡ Só hoje · ${turno}${autorTag}]`
          : `[⚡ ${formatShortBR(m.dataUnica)} · ${turno}${autorTag}]`;
      }
      if (tipo === 'data_especifica') {
        return `[📅 ${formatShortBR(m.dataUnica)} · ${turno}${autorTag}]`;
      }
      return `[${turno}]`;
    }

    function getCompletedIdsForDate(isoStr) {
      if (appState.missoesHistorico && Array.isArray(appState.missoesHistorico[isoStr])) {
        return appState.missoesHistorico[isoStr];
      }
      if (isoStr === getTodayISO()) {
        return (appState.missoes || []).filter(m => m.done).map(m => m.id);
      }
      return [];
    }

    function computeDudaStatsAndMedals() {
      const today = getTodayISO();
      const thisMon = getMondayOfWeekISO(today);
      const fallbackDailyCount = (appState.missoes || []).filter(m => (m.frequenciaTipo || 'diaria') === 'diaria').length || 1;

      let totalHistoricoEstrelas = 0;
      Object.values(appState.missoesHistorico || {}).forEach(arr => {
        if (Array.isArray(arr)) totalHistoricoEstrelas += arr.length;
      });
      const acumuladoReal = Math.max(totalHistoricoEstrelas, appState.estrelasTotais || 0);

      let hasPerfectWeek = false;
      let streakAbove80 = 0;
      let recent4WeeksStars = 0;

      for (let w = 1; w <= 8; w++) {
        const mon = addDaysISO(thisMon, -7 * w);
        let sum = 0;
        let maxWeek = 0;
        getWeekDatesArray(mon).forEach(d => {
          const dayMissions = getMissionsForDate(d);
          const doneIds = getCompletedIdsForDate(d);
          maxWeek += dayMissions.length;
          sum += dayMissions.filter(m => doneIds.includes(m.id)).length;
        });
        if (sum >= maxWeek && maxWeek > 0) hasPerfectWeek = true;
        if (w <= 4) recent4WeeksStars += sum;
        if (maxWeek > 0 && sum >= Math.ceil(maxWeek * 0.8)) {
          if (streakAbove80 === w - 1) streakAbove80++;
        }
      }

      const avgStarsPerWeek = recent4WeeksStars > 0 ? Math.max(1, Math.round(recent4WeeksStars / 4)) : Math.max(1, fallbackDailyCount * 5);

      const medals = [
        { id: 'perfect', icon: '🔥', label: 'Semana Perfeita (100%)', unlocked: hasPerfectWeek },
        { id: 'streak3', icon: '🛡️', label: '3 Semanas >80%', unlocked: streakAbove80 >= 3 },
        { id: 'club100', icon: '💯', label: 'Clube 100+ Estrelas', unlocked: acumuladoReal >= 100 }
      ];

      return { acumuladoReal, avgStarsPerWeek, medals };
    }

    function getActiveLongGoalWish() {
      const wishes = appState.desejos || [];
      if (appState.metaDestaqueId) {
        const pinned = wishes.find(w => w.id === appState.metaDestaqueId && w.status === 'pendente');
        if (pinned) return pinned;
      }
      const pending = wishes.filter(w => w.status === 'pendente');
      if (!pending.length) return null;
      return [...pending].sort((a, b) => (Number(b.custo) || 0) - (Number(a.custo) || 0))[0];
    }

    function pinWishAsMainGoal(wishId) {
      appState.metaDestaqueId = wishId;
      saveState(['metaDestaqueId']);
      showToast('Meta principal fixada no topo! 🎯');
    }

    function renderLongGoalCardHTML(isAdmin = false) {
      const goal = getActiveLongGoalWish();
      if (!goal) return '';
      const saldo = appState.estrelasTotais || 0;
      const custo = Math.max(1, Number(goal.custo) || 10);
      const pct = Math.min(100, Math.round((saldo / custo) * 100));
      const faltam = Math.max(0, custo - saldo);
      const { avgStarsPerWeek } = computeDudaStatsAndMedals();
      const estWeeks = faltam === 0 ? 0 : Math.max(1, Math.ceil(faltam / avgStarsPerWeek));

      return `
        <div class="long-goal-card">
          <div class="long-goal-head">
            <strong>🎯 Meta Principal: ${escapeHTML(goal.titulo)}</strong>
            <span class="long-goal-tag">${saldo} / ${custo} ⭐ (${pct}%)</span>
          </div>
          <div class="long-goal-bar">
            <div class="long-goal-fill" style="width:${pct}%"></div>
          </div>
          <div class="long-goal-meta">
            <span>${faltam === 0 ? '🎉 Meta atingida! Já pode resgatar!' : `Faltam ${faltam} ${faltam === 1 ? 'estrela' : 'estrelas'}`}</span>
            <span>${faltam === 0 ? 'Pronto para aprovar' : `~${estWeeks} ${estWeeks === 1 ? 'semana' : 'semanas'} no ritmo atual`}</span>
          </div>
          ${isAdmin && faltam === 0 ? `
            <div style="margin-top:8px;">
              <button type="button" class="btn-approve" style="width:100%;" onclick="approveWish(${goal.id})">✅ Aprovar Meta Agora (-${custo}⭐)</button>
            </div>
          ` : ''}
        </div>
      `;
    }

    function openModalDetalheMissao(missaoId) {
      const m = (appState.missoes || []).find(item => item.id === missaoId);
      if (!m) return;
      const turnoIcon = m.turno === 'Manhã' ? '☀️' : (m.turno === 'Tarde' ? '🌤️' : '🌙');
      const desc = (m.descricao || '').trim();
      const freqLabel = getMissionFreqShortLabel(m);

      openSheet(`${m.emoji} ${m.titulo}`, `
        <div class="mission-detail-sheet-box">
          <span class="hoje-status-pill" style="margin-bottom:4px;">${turnoIcon} ${escapeHTML(m.turno)} · ${escapeHTML(freqLabel)} · +1 ⭐</span>
          <p>${desc ? escapeHTML(desc) : 'Nenhum detalhamento extra cadastrado para esta missão.'}</p>
        </div>
      `, null, 'Fechar');
    }

    function toggleMissao(id) {
      const today = getTodayISO();
      if (dudaSelectedDateISO !== today) {
        showToast('Missões de dias anteriores ficam apenas para consulta.');
        return;
      }
      const m = appState.missoes.find(item => item.id === id);
      if (!m || !isMissionActiveOnDate(m, today)) return;

      const list = [...getCompletedIdsForDate(today)];
      const idx = list.indexOf(id);
      if (idx === -1) {
        list.push(id);
        m.done = true;
        appState.estrelasTotais = (appState.estrelasTotais || 0) + 1;
        fireNotificationTrigger('dudaMissaoConcluida', {
          title: '🌟 Missão concluída pela Duda!',
          body: `${m.emoji || '⭐'} ${m.titulo} (+1 estrela)`,
          tab: 'duda-admin',
          targetProfiles: ['Paulo', 'Isabela']
        });
      } else {
        list.splice(idx, 1);
        m.done = false;
        appState.estrelasTotais = Math.max(0, (appState.estrelasTotais || 0) - 1);
      }
      appState.missoesHistorico[today] = list;
      saveState(['missoes', 'missoesHistorico', 'estrelasTotais']);
      checkNovasConquistas();
    }

    function selectDudaWeekDay(isoStr) {
      if (isoStr > getTodayISO()) return;
      dudaSelectedDateISO = isoStr;
      renderDuda();
    }

    function selectAdminWeekDay(isoStr) {
      if (isoStr > getTodayISO()) return;
      adminWeekSelectedDateISO = isoStr;
      renderAdminDuda();
    }

    function toggleMissionOnSpecificAdminDate(isoStr, missaoId) {
      const today = getTodayISO();
      if (isoStr > today) return;
      const m = (appState.missoes || []).find(item => item.id === missaoId);
      if (!m || !isMissionActiveOnDate(m, isoStr)) return;

      const list = [...getCompletedIdsForDate(isoStr)];
      const idx = list.indexOf(missaoId);
      if (idx === -1) {
        list.push(missaoId);
        if (isoStr === today) m.done = true;
        appState.estrelasTotais = (appState.estrelasTotais || 0) + 1;
        showToast(`+1 ⭐ creditada em ${formatShortBR(isoStr)}!`);
      } else {
        list.splice(idx, 1);
        if (isoStr === today) m.done = false;
        appState.estrelasTotais = Math.max(0, (appState.estrelasTotais || 0) - 1);
        showToast(`Missão desmarcada em ${formatShortBR(isoStr)}.`);
      }
      appState.missoesHistorico[isoStr] = list;
      saveState(['missoes', 'missoesHistorico', 'estrelasTotais']);
      checkNovasConquistas();
    }

    function openModalEstrelasManual(mode = 'bonus', prefillReason = '') {
      const isPenalty = mode === 'penalty';
      openSheet(isPenalty ? 'Aplicar Penalidade de Estrelas ⚠️' : 'Atribuir Bônus de Estrelas ⭐', `
        <p class="hint">${isPenalty
          ? 'Toda penalidade exige um motivo claro para que a Duda entenda o porquê na tela dela.'
          : 'Recompense uma atitude legal da Duda com estrelas extras e uma mensagem carinhosa.'}</p>
        <label>Quantidade de Estrelas</label>
        <div class="chip-group">
          ${[1, 2, 3, 5].map((qtd, idx) => `
            <button type="button" class="chip-opt ${isPenalty ? 'penalty' : ''} ${idx === 0 ? 'selected' : ''}" data-val="${qtd}" onclick="selectChip(this, 'inp-star-qtd')">
              ${isPenalty ? `-${qtd} ⭐` : `+${qtd} ⭐`}
            </button>
          `).join('')}
        </div>
        <input type="hidden" id="inp-star-qtd" value="1" />
        <label>Motivo (obrigatório · aparece para a Duda)</label>
        <input type="text" id="inp-star-motivo" value="${escapeHTML(prefillReason)}" placeholder="${isPenalty ? 'Ex: Não guardou o material escolar após o aviso' : 'Ex: Foi super paciente e carinhosa hoje'}" />
      `, () => {
        const qtd = Number(document.getElementById('inp-star-qtd').value) || 1;
        const motivo = document.getElementById('inp-star-motivo').value.trim();
        if (!motivo) { showSheetError('Escreva o motivo para manter a transparência com a Duda.'); return false; }

        const delta = isPenalty ? -qtd : qtd;
        appState.estrelasTotais = Math.max(0, (appState.estrelasTotais || 0) + delta);
        appState.historicoEstrelas.unshift({
          id: Date.now(), date: getTodayISO(), tipo: isPenalty ? 'penalty' : 'bonus',
          delta, motivo, autor: getActiveAdultUser(), vistaPelaDuda: false
        });
        saveState(['estrelasTotais', 'historicoEstrelas']);
        showToast(isPenalty ? 'Penalidade registrada com motivo.' : 'Bônus de estrelas atribuído!');
      });
      if (isPenalty) {
        document.getElementById('sheet-save-btn').className = 'btn-primary penalty';
      }
    }

    function acknowledgePenaltyDuda(logId) {
      const item = (appState.historicoEstrelas || []).find(h => h.id === logId);
      if (item) {
        item.vistaPelaDuda = true;
        saveState(['historicoEstrelas']);
        showToast('Combinado! Vamos continuar brilhando 🌟');
      }
    }

    function openModalDudaExtrato() {
      const logs = (appState.historicoEstrelas || []);
      const histMissoes = appState.missoesHistorico || {};
      const missionDailyEntries = Object.keys(histMissoes)
        .filter(iso => Array.isArray(histMissoes[iso]) && histMissoes[iso].length > 0)
        .sort((a, b) => b.localeCompare(a))
        .slice(0, 10)
        .map(iso => {
          const count = histMissoes[iso].length;
          return {
            date: iso,
            tipo: 'mission_day',
            delta: count,
            motivo: `${count} ${count === 1 ? 'missão concluída' : 'missões concluídas'} neste dia`,
            autor: 'Rotina Diária'
          };
        });

      const combined = [...logs.slice(0, 20), ...missionDailyEntries]
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
        .slice(0, 25);

      const html = combined.length
        ? combined.map(h => {
            const isPen = h.tipo === 'penalty' || h.delta < 0;
            const isRedeem = h.tipo === 'redeem';
            const isMission = h.tipo === 'mission_day';
            const sign = h.delta > 0 ? `+${h.delta}` : `${h.delta}`;
            const titleLabel = isPen
              ? '⚠️ Penalidade / Ajuste'
              : (isRedeem
                  ? '🎁 Desejo Realizado'
                  : (isMission ? '✅ Missões do Dia' : '🌟 Bônus dos Pais'));
            return `
              <div class="star-log-row ${isPen ? 'penalty' : ''}" style="margin-bottom:8px;">
                <div>
                  <strong>${titleLabel}</strong>
                  <p style="font-size:13px; margin-top:2px;">${escapeHTML(h.motivo)}</p>
                  <small style="font-size:11px; color:var(--text-muted);">${formatShortBR(h.date)} · ${escapeHTML(h.autor || 'Pais')}</small>
                </div>
                <span class="star-log-delta">${sign} ⭐</span>
              </div>
            `;
          }).join('')
        : '<p class="hint">Ainda não há movimentações no seu extrato de estrelas.</p>';

      openSheet('Meu Extrato Completo de Estrelas 🏆', `
        <div class="bridge-summary-card" style="margin-bottom:12px;">
          <div>
            <strong>Saldo Disponível: ⭐ ${appState.estrelasTotais || 0} estrelas</strong>
            <small>Veja aqui tudo que você ganhou, os bônus, desejos e ajustes</small>
          </div>
          <span style="font-size:20px;">📊</span>
        </div>
        <div style="max-height:52vh; overflow-y:auto;">${html}</div>
      `, null, 'Fechar');
    }

    function computeRealStarBalance() {
      let missionStars = 0;
      const hist = appState.missoesHistorico || {};
      Object.values(hist).forEach(arr => {
        if (Array.isArray(arr)) missionStars += arr.length;
      });
      let logsDelta = 0;
      (appState.historicoEstrelas || []).forEach(h => {
        logsDelta += Number(h.delta) || 0;
      });
      return Math.max(0, missionStars + logsDelta);
    }

    function reconcileSaldoEstrelas(silent = false) {
      const realSaldo = computeRealStarBalance();
      const currentSaldo = Number(appState.estrelasTotais) || 0;
      if (realSaldo !== currentSaldo) {
        appState.estrelasTotais = realSaldo;
        saveState(['estrelasTotais']);
        if (!silent) showToast(`Saldo corrigido para ⭐ ${realSaldo} estrelas!`);
      } else if (!silent) {
        showToast(`Saldo já está conferido (⭐ ${realSaldo} estrelas).`);
      }
      return realSaldo;
    }

    function openModalEditarStarLog(logId) {
      const log = (appState.historicoEstrelas || []).find(h => String(h.id) === String(logId));
      if (!log) return;

      const isRedeem = log.tipo === 'redeem';
      const initialType = isRedeem ? 'redeem' : ((log.tipo === 'penalty' || Number(log.delta) < 0) ? 'penalty' : 'bonus');
      const initialQtd = Math.max(1, Math.abs(Number(log.delta) || 1));

      openSheet('Editar Lançamento de Estrelas ✏️', `
        <p class="hint">O saldo atual da Duda (<strong>⭐ ${appState.estrelasTotais || 0}</strong>) será recalculado automaticamente após salvar.</p>
        ${!isRedeem ? `
          <label>Tipo de Lançamento</label>
          <div class="chip-group">
            <button type="button" class="chip-opt ${initialType === 'bonus' ? 'selected' : ''}" data-val="bonus" onclick="selectChip(this, 'inp-edit-star-tipo')">🌟 Bônus (+)</button>
            <button type="button" class="chip-opt penalty ${initialType === 'penalty' ? 'selected' : ''}" data-val="penalty" onclick="selectChip(this, 'inp-edit-star-tipo')">⚠️ Penalidade (-)</button>
          </div>
          <input type="hidden" id="inp-edit-star-tipo" value="${initialType}" />
        ` : `
          <input type="hidden" id="inp-edit-star-tipo" value="redeem" />
        `}
        <label>Quantidade de Estrelas</label>
        <input type="number" min="1" max="9999" inputmode="numeric" id="inp-edit-star-qtd" value="${initialQtd}" />
        <label>Motivo (obrigatório · aparece para a Duda)</label>
        <input type="text" id="inp-edit-star-motivo" value="${escapeHTML(log.motivo || '')}" placeholder="Descreva o motivo do lançamento..." />
      `, () => {
        const novoTipo = document.getElementById('inp-edit-star-tipo').value;
        const novaQtd = parseInt(document.getElementById('inp-edit-star-qtd').value, 10);
        const novoMotivo = document.getElementById('inp-edit-star-motivo').value.trim();

        if (isNaN(novaQtd) || novaQtd < 1) {
          showSheetError('Informe uma quantidade de estrelas maior que zero.');
          return false;
        }
        if (!novoMotivo) {
          showSheetError('Escreva o motivo para manter a transparência com a Duda.');
          return false;
        }

        const newDelta = novoTipo === 'bonus' ? novaQtd : -novaQtd;
        log.tipo = novoTipo;
        log.delta = newDelta;
        log.motivo = novoMotivo;
        if (novoTipo === 'penalty') {
          log.vistaPelaDuda = false;
        }

        appState.estrelasTotais = computeRealStarBalance();
        saveState(['estrelasTotais', 'historicoEstrelas']);
        showToast(`Lançamento atualizado! Saldo: ⭐ ${appState.estrelasTotais}`);
      });
    }

    function deleteStarLog(logId) {
      const log = (appState.historicoEstrelas || []).find(h => String(h.id) === String(logId));
      if (!log) return;

      const oldDelta = Number(log.delta) || 0;
      const absQtd = Math.abs(oldDelta);
      const effectDesc = oldDelta > 0
        ? `Isso vai descontar ${absQtd} ${absQtd === 1 ? 'estrela' : 'estrelas'} do saldo atual da Duda.`
        : (oldDelta < 0 ? `Isso vai devolver ${absQtd} ${absQtd === 1 ? 'estrela' : 'estrelas'} ao saldo atual da Duda.` : '');

      openConfirmSheet(
        'Excluir Lançamento',
        `Remover "${log.motivo}" do extrato? ${effectDesc}`,
        () => {
          appState.historicoEstrelas = (appState.historicoEstrelas || []).filter(h => String(h.id) !== String(logId));
          appState.estrelasTotais = computeRealStarBalance();
          saveState(['estrelasTotais', 'historicoEstrelas']);
          showToast(`Lançamento excluído! Saldo: ⭐ ${appState.estrelasTotais}`);
        },
        'Excluir',
        true
      );
    }

    function resetEstrelas() {
      openConfirmSheet('Zerar Saldo de Estrelas', 'Zerar o saldo acumulado de estrelas da Duda?', () => {
        appState.estrelasTotais = 0;
        saveState(['estrelasTotais']);
        showToast('Saldo zerado.');
      }, 'Zerar', true);
    }

    function selectWishPresetChip(el, val) {
      const group = el.parentElement;
      group.querySelectorAll('.chip-opt').forEach(c => c.classList.remove('selected'));
      el.classList.add('selected');
      const numInput = document.getElementById('inp-wish-custo-num');
      if (numInput) numInput.value = val;
    }

    function clearWishPresetChips() {
      const group = document.getElementById('wish-preset-chips');
      if (group) group.querySelectorAll('.chip-opt').forEach(c => c.classList.remove('selected'));
    }

    function openModalNovoDesejoDuda() {
      openSheet('Pedir um Desejo ou Meta 🎁', `
        <p class="hint">Você tem <strong>⭐ ${appState.estrelasTotais || 0} estrelas</strong> guardadas!</p>
        <label>O que você gostaria de ganhar ou fazer?</label>
        <input type="text" id="inp-wish-titulo" placeholder="Ex: Tomar sorvete, passear no parque, bicicleta..." />
        <label>Atalhos rápidos de estrelas</label>
        <div class="chip-group" id="wish-preset-chips">
          <button type="button" class="chip-opt" onclick="selectWishPresetChip(this, 5)">⭐ 5</button>
          <button type="button" class="chip-opt selected" onclick="selectWishPresetChip(this, 10)">⭐ 10</button>
          <button type="button" class="chip-opt" onclick="selectWishPresetChip(this, 25)">⭐ 25</button>
          <button type="button" class="chip-opt" onclick="selectWishPresetChip(this, 50)">⭐ 50</button>
          <button type="button" class="chip-opt" onclick="selectWishPresetChip(this, 100)">⭐ 100</button>
        </div>
        <label>Ou digite qualquer quantidade de estrelas</label>
        <input type="number" min="1" max="9999" inputmode="numeric" id="inp-wish-custo-num" value="10" oninput="clearWishPresetChips()" placeholder="Ex: 35" />
      `, () => {
        const titulo = document.getElementById('inp-wish-titulo').value.trim();
        const custo = parseInt(document.getElementById('inp-wish-custo-num').value, 10);
        if (!titulo) { showSheetError('Escreva qual é o seu desejo!'); return false; }
        if (isNaN(custo) || custo < 1) { showSheetError('Digite um número de estrelas maior que zero.'); return false; }
        const newId = Date.now();
        appState.desejos.unshift({ id: newId, titulo, custo, status: 'pendente', motivoRecusa: '' });
        if (!appState.metaDestaqueId && custo >= 15) {
          appState.metaDestaqueId = newId;
        }
        saveState(['desejos', 'metaDestaqueId']);
        fireNotificationTrigger('dudaNovoDesejo', {
          title: '🎁 Novo pedido de desejo da Duda!',
          body: `"${titulo}" (${custo} ⭐) aguardando avaliação.`,
          tab: 'duda-admin',
          targetProfiles: ['Paulo', 'Isabela']
        });
        showToast('Pedido enviado para o papai e a Isabela! 🌟');
      });
    }

    function approveWish(id) {
      const w = appState.desejos.find(item => item.id === id);
      if (!w) return;
      const saldo = appState.estrelasTotais || 0;
      if (saldo < w.custo) {
        showToast(`Saldo insuficiente (${saldo}⭐ de ${w.custo}⭐ necessárias).`, true);
        return;
      }
      openConfirmSheet('Aprovar Desejo', `Aprovar "${w.titulo}" e descontar ${w.custo} estrelas da Duda?`, () => {
        appState.estrelasTotais = saldo - w.custo;
        w.status = 'aprovado';
        w.motivoRecusa = '';
        if (appState.metaDestaqueId === w.id) appState.metaDestaqueId = null;
        appState.historicoEstrelas.unshift({
          id: Date.now(), date: getTodayISO(), tipo: 'redeem', delta: -w.custo,
          motivo: `Resgate do desejo: ${w.titulo}`, autor: getActiveAdultUser()
        });
        saveState(['estrelasTotais', 'desejos', 'metaDestaqueId', 'historicoEstrelas']);
        checkNovasConquistas();
        fireNotificationTrigger('dudaDesejoRespondido', {
          title: '🎉 Oba! Seu desejo foi aprovado!',
          body: `"${w.titulo}" foi aprovado! (-${w.custo} ⭐)`,
          tab: 'duda-admin',
          targetProfiles: ['Duda']
        });
        showToast('Desejo aprovado e estrelas descontadas!');
      }, 'Aprovar', false);
    }

    function openModalRecusarDesejo(id) {
      const w = appState.desejos.find(item => item.id === id);
      if (!w) return;
      openSheet('Recusar / Adiar Desejo 💬', `
        <p class="hint">Desejo pedido: <strong>${escapeHTML(w.titulo)} (${w.custo} ⭐)</strong></p>
        <label>Motivo para a Duda entender (aparece na tela dela)</label>
        <input type="text" id="inp-wish-recusa" placeholder="Ex: Vamos deixar para o fim de semana / Precisa juntar mais estrelas" />
      `, () => {
        const motivo = document.getElementById('inp-wish-recusa').value.trim();
        if (!motivo) { showSheetError('Escreva um motivo claro para a Duda.'); return false; }
        w.status = 'recusado';
        w.motivoRecusa = motivo;
        if (appState.metaDestaqueId === w.id) appState.metaDestaqueId = null;
        saveState(['desejos', 'metaDestaqueId']);
        fireNotificationTrigger('dudaDesejoRespondido', {
          title: '💬 Recado sobre o seu desejo',
          body: `"${w.titulo}": ${motivo}`,
          tab: 'duda-admin',
          targetProfiles: ['Duda']
        });
        showToast('Motivo enviado para a tela da Duda.');
      });
      document.getElementById('sheet-save-btn').className = 'btn-primary penalty';
    }

    function deleteWish(id) {
      appState.desejos = appState.desejos.filter(item => item.id !== id);
      if (appState.metaDestaqueId === id) appState.metaDestaqueId = null;
      saveState(['desejos', 'metaDestaqueId']);
    }

    function selectMissionFreqMode(btn, mode) {
      selectChip(btn, 'inp-mis-freq-tipo');
      ['diaria', 'semanal', 'mensal', 'extraordinaria', 'data_especifica'].forEach(k => {
        const box = document.getElementById(`mis-freq-panel-${k}`);
        if (box) box.classList.toggle('hidden', k !== mode);
      });
    }

    function toggleMissionWeekdayChip(btn) {
      btn.classList.toggle('selected');
    }

    function openModalMissao(editId = null) {
      const item = editId ? appState.missoes.find(m => m.id === editId) : null;
      const today = getTodayISO();
      const defaultTurno = item ? item.turno : 'Manhã';
      const defaultEmoji = item ? item.emoji : '⭐';
      const defaultFreq = item ? (item.frequenciaTipo || 'diaria') : 'diaria';
      const defaultDiasSemana = (item && Array.isArray(item.diasSemana)) ? item.diasSemana.map(Number) : [3, 6];
      const defaultDiaMes = (item && item.diaMes) ? Number(item.diaMes) : 15;
      const defaultDataUnica = (item && item.dataUnica && item.frequenciaTipo === 'data_especifica')
        ? item.dataUnica
        : addDaysISO(today, 1);

      openSheet(item ? 'Editar Missão ✏️' : 'Nova Missão da Duda', `
        <label>Turno</label>
        <div class="chip-group">
          <button type="button" class="chip-opt ${defaultTurno === 'Manhã' ? 'selected' : ''}" data-val="Manhã" onclick="selectChip(this, 'inp-mis-turno')">☀️ Manhã</button>
          <button type="button" class="chip-opt ${defaultTurno === 'Tarde' ? 'selected' : ''}" data-val="Tarde" onclick="selectChip(this, 'inp-mis-turno')">🌤️ Tarde</button>
          <button type="button" class="chip-opt ${defaultTurno === 'Noite' ? 'selected' : ''}" data-val="Noite" onclick="selectChip(this, 'inp-mis-turno')">🌙 Noite</button>
        </div>
        <input type="hidden" id="inp-mis-turno" value="${escapeHTML(defaultTurno)}" />

        <label>Frequência da Missão</label>
        <div class="chip-group">
          <button type="button" class="chip-opt ${defaultFreq === 'diaria' ? 'selected' : ''}" data-val="diaria" onclick="selectMissionFreqMode(this, 'diaria')">🔁 Diária</button>
          <button type="button" class="chip-opt ${defaultFreq === 'semanal' ? 'selected' : ''}" data-val="semanal" onclick="selectMissionFreqMode(this, 'semanal')">🗓️ Semanal</button>
          <button type="button" class="chip-opt ${defaultFreq === 'mensal' ? 'selected' : ''}" data-val="mensal" onclick="selectMissionFreqMode(this, 'mensal')">📆 Mensal</button>
          <button type="button" class="chip-opt ${defaultFreq === 'extraordinaria' ? 'selected' : ''}" data-val="extraordinaria" onclick="selectMissionFreqMode(this, 'extraordinaria')">⚡ Só hoje</button>
          <button type="button" class="chip-opt ${defaultFreq === 'data_especifica' ? 'selected' : ''}" data-val="data_especifica" onclick="selectMissionFreqMode(this, 'data_especifica')">📅 Data específica</button>
        </div>
        <input type="hidden" id="inp-mis-freq-tipo" value="${escapeHTML(defaultFreq)}" />

        <div id="mis-freq-panel-diaria" class="${defaultFreq === 'diaria' ? '' : 'hidden'}">
          <p class="hint" style="margin-top:6px;">🔁 Aparece todos os dias na rotina fixa da Duda.</p>
        </div>

        <div id="mis-freq-panel-semanal" class="${defaultFreq === 'semanal' ? '' : 'hidden'}">
          <label>Dias da semana em que aparece</label>
          <div class="chip-group" id="mis-weekdays-group">
            ${WEEKDAY_ORDER_SEG_DOM.map(d => `
              <button type="button" class="chip-opt ${defaultDiasSemana.includes(d.dow) ? 'selected' : ''}" data-dow="${d.dow}" onclick="toggleMissionWeekdayChip(this)">${d.label}</button>
            `).join('')}
          </div>
          <p class="hint" style="margin-top:4px;">Nos outros dias da semana ela não aparece e não desconta na meta diária.</p>
        </div>

        <div id="mis-freq-panel-mensal" class="${defaultFreq === 'mensal' ? '' : 'hidden'}">
          <label>Dia do mês (1 a 31)</label>
          <input type="number" id="inp-mis-dia-mes" min="1" max="31" value="${defaultDiaMes}" placeholder="Ex: 15" />
          <p class="hint" style="margin-top:4px;">Aparece automaticamente todo mês quando bater esse dia.</p>
        </div>

        <div id="mis-freq-panel-extraordinaria" class="${defaultFreq === 'extraordinaria' ? '' : 'hidden'}">
          <p class="hint" style="margin-top:6px;">⚡ Tarefa avulsa vinculada apenas à data de hoje (<strong>${formatShortBR(item && item.frequenciaTipo === 'extraordinaria' && item.dataUnica ? item.dataUnica : today)}</strong>), sem repetição.</p>
        </div>

        <div id="mis-freq-panel-data_especifica" class="${defaultFreq === 'data_especifica' ? '' : 'hidden'}">
          <label>Data única agendada (sem repetição)</label>
          <input type="date" id="inp-mis-data-unica" value="${escapeHTML(defaultDataUnica)}" />
        </div>

        <label>Ícone</label>
        <div class="chip-group">
          ${['⭐', '🪥', '🛏️', '📚', '🧸', '🥗', '🚿', '🎒', '🧴', '🧹', '👕', '🐶'].map(em => `
            <button type="button" class="chip-opt ${defaultEmoji === em ? 'selected' : ''}" data-val="${em}" onclick="selectChip(this, 'inp-mis-emoji')">${em}</button>
          `).join('')}
        </div>
        <input type="hidden" id="inp-mis-emoji" value="${escapeHTML(defaultEmoji)}" />
        <label>Nome da Missão</label>
        <input type="text" id="inp-mis-titulo" value="${escapeHTML(item ? item.titulo : '')}" placeholder="Ex: Lavar o cabelo" />
        <label>Detalhamento / Como fazer (opcional)</label>
        <textarea id="inp-mis-desc" rows="3" placeholder="Ex: Lavar bem com shampoo, enxaguar e pentear antes de dormir.">${escapeHTML(item ? (item.descricao || '') : '')}</textarea>
      `, () => {
        const turno = document.getElementById('inp-mis-turno').value;
        const emoji = document.getElementById('inp-mis-emoji').value;
        const titulo = document.getElementById('inp-mis-titulo').value.trim();
        const descricao = document.getElementById('inp-mis-desc').value.trim();
        const frequenciaTipo = document.getElementById('inp-mis-freq-tipo').value || 'diaria';

        if (!titulo) { showSheetError('Escreva o nome da missão.'); return false; }

        let diasSemana = [];
        let diaMes = null;
        let dataUnica = '';

        if (frequenciaTipo === 'semanal') {
          const selectedBtns = document.querySelectorAll('#mis-weekdays-group .chip-opt.selected');
          diasSemana = Array.from(selectedBtns).map(b => Number(b.getAttribute('data-dow')));
          if (!diasSemana.length) {
            showSheetError('Selecione pelo menos um dia da semana.');
            return false;
          }
        } else if (frequenciaTipo === 'mensal') {
          diaMes = parseInt(document.getElementById('inp-mis-dia-mes').value, 10);
          if (isNaN(diaMes) || diaMes < 1 || diaMes > 31) {
            showSheetError('Informe um dia do mês válido entre 1 e 31.');
            return false;
          }
        } else if (frequenciaTipo === 'extraordinaria') {
          dataUnica = (item && item.frequenciaTipo === 'extraordinaria' && item.dataUnica)
            ? item.dataUnica
            : getTodayISO();
        } else if (frequenciaTipo === 'data_especifica') {
          dataUnica = document.getElementById('inp-mis-data-unica').value;
          if (!dataUnica) {
            showSheetError('Escolha a data específica da missão.');
            return false;
          }
        }

        if (item) {
          item.turno = turno;
          item.emoji = emoji;
          item.titulo = titulo;
          item.descricao = descricao;
          item.frequenciaTipo = frequenciaTipo;
          item.diasSemana = diasSemana;
          item.diaMes = diaMes;
          item.dataUnica = dataUnica;
        } else {
          appState.missoes.push({
            id: Date.now(),
            turno,
            titulo,
            emoji,
            descricao,
            frequenciaTipo,
            diasSemana,
            diaMes,
            dataUnica,
            done: false
          });
        }
        saveState(['missoes']);
        showToast(item ? 'Missão atualizada!' : 'Missão criada!');
      });
    }

    function deleteMissao(id) {
      openConfirmSheet('Remover Missão', 'Remover esta missão da rotina da Duda?', () => {
        appState.missoes = appState.missoes.filter(m => m.id !== id);
        saveState(['missoes']);
        showToast('Missão removida.');
      }, 'Remover', true);
    }

    function toggleMissaoApoio(isoStr, missaoId) {
      const today = getTodayISO();
      const targetIso = isoStr || apoioSelectedDateISO || today;
      if (targetIso > today) {
        showToast('Missões de dias futuros ainda não podem ser marcadas.', true);
        return;
      }
      const m = (appState.missoes || []).find(item => item.id === missaoId);
      if (!m || !isMissionActiveOnDate(m, targetIso)) return;

      const list = [...getCompletedIdsForDate(targetIso)];
      const idx = list.indexOf(missaoId);
      if (idx === -1) {
        list.push(missaoId);
        if (targetIso === today) m.done = true;
        appState.estrelasTotais = (appState.estrelasTotais || 0) + 1;
        showToast(`✅ Missão concluída! +1 ⭐ para a Duda!`);
        fireNotificationTrigger('dudaMissaoConcluida', {
          title: '🌟 Missão da Duda marcada (Apoio)',
          body: `${m.emoji || '⭐'} ${m.titulo} (+1 estrela)`,
          tab: 'duda-admin',
          targetProfiles: ['Paulo', 'Isabela']
        });
      } else {
        list.splice(idx, 1);
        if (targetIso === today) m.done = false;
        appState.estrelasTotais = Math.max(0, (appState.estrelasTotais || 0) - 1);
        showToast('Missão desmarcada.');
      }
      appState.missoesHistorico[targetIso] = list;
      saveState(['missoes', 'missoesHistorico', 'estrelasTotais']);
      checkNovasConquistas();
    }

    function openModalMissaoExtraApoio(editId = null) {
      const item = editId ? (appState.missoes || []).find(m => m.id === editId) : null;
      if (editId && (!item || !item.criadoPorApoio)) {
        showToast('Somente missões extras lançadas pela Rede de Apoio podem ser editadas aqui.', true);
        return;
      }
      const targetDate = (item && item.dataUnica) ? item.dataUnica : (apoioSelectedDateISO || getTodayISO());
      const defaultTurno = item ? item.turno : 'Tarde';
      const defaultEmoji = item ? item.emoji : '⚡';
      const savedCaregiver = localStorage.getItem('familia_alves_caregiver_name') || '';
      const defaultAutor = item ? (item.criadoPorApoio || savedCaregiver) : savedCaregiver;

      openSheet(item ? 'Editar Missão Extra ✏️' : `Nova Missão Extra · ${formatShortBR(targetDate)}`, `
        <p class="hint" style="margin-top:0;">Esta tarefa extra vale <strong>+1 ⭐</strong> e aparece apenas no dia <strong>${formatShortBR(targetDate)}</strong> (sem repetição).</p>
        <label>Turno</label>
        <div class="chip-group">
          <button type="button" class="chip-opt ${defaultTurno === 'Manhã' ? 'selected' : ''}" data-val="Manhã" onclick="selectChip(this, 'inp-apoio-mis-turno')">☀️ Manhã</button>
          <button type="button" class="chip-opt ${defaultTurno === 'Tarde' ? 'selected' : ''}" data-val="Tarde" onclick="selectChip(this, 'inp-apoio-mis-turno')">🌤️ Tarde</button>
          <button type="button" class="chip-opt ${defaultTurno === 'Noite' ? 'selected' : ''}" data-val="Noite" onclick="selectChip(this, 'inp-apoio-mis-turno')">🌙 Noite</button>
        </div>
        <input type="hidden" id="inp-apoio-mis-turno" value="${escapeHTML(defaultTurno)}" />

        <label>Ícone</label>
        <div class="chip-group">
          ${['⚡', '⭐', '🧸', '📚', '🎒', '🚿', '🥗', '🧹', '👕', '🪥'].map(em => `
            <button type="button" class="chip-opt ${defaultEmoji === em ? 'selected' : ''}" data-val="${em}" onclick="selectChip(this, 'inp-apoio-mis-emoji')">${em}</button>
          `).join('')}
        </div>
        <input type="hidden" id="inp-apoio-mis-emoji" value="${escapeHTML(defaultEmoji)}" />

        <label>O que a Duda precisa fazer?</label>
        <input type="text" id="inp-apoio-mis-titulo" value="${escapeHTML(item ? item.titulo : '')}" placeholder="Ex: Guardar o material de pintura" />

        <label>Detalhamento / Como fazer (opcional)</label>
        <textarea id="inp-apoio-mis-desc" rows="2" placeholder="Ex: Lavar os pincéis e guardar na caixa azul.">${escapeHTML(item ? (item.descricao || '') : '')}</textarea>

        <label>Quem está lançando?</label>
        <div class="chip-group" style="margin-bottom:8px;">
          ${['Vovó', 'Vovô', 'Babá', 'Tia'].map(role => `
            <button type="button" class="chip-opt ${defaultAutor === role ? 'selected' : ''}" onclick="selectApoioMissionAuthorPreset(this, '${role}')">👵 ${role}</button>
          `).join('')}
        </div>
        <input type="text" id="inp-apoio-mis-autor" value="${escapeHTML(defaultAutor)}" placeholder="Digite seu nome ou parentesco (ex: Vovó Maria, Babá Ana)..." />
      `, () => {
        const turno = document.getElementById('inp-apoio-mis-turno').value || 'Tarde';
        const emoji = document.getElementById('inp-apoio-mis-emoji').value || '⚡';
        const titulo = document.getElementById('inp-apoio-mis-titulo').value.trim();
        const descricao = document.getElementById('inp-apoio-mis-desc').value.trim();
        const autor = document.getElementById('inp-apoio-mis-autor').value.trim();

        if (!titulo) { showSheetError('Escreva o nome da missão extra.'); return false; }
        if (!autor) { showSheetError('Informe quem está lançando a missão.'); return false; }

        localStorage.setItem('familia_alves_caregiver_name', autor);

        if (item) {
          item.turno = turno;
          item.emoji = emoji;
          item.titulo = titulo;
          item.descricao = descricao;
          item.criadoPorApoio = autor;
        } else {
          appState.missoes.push({
            id: Date.now(),
            turno,
            titulo,
            emoji,
            descricao,
            frequenciaTipo: 'extraordinaria',
            diasSemana: [],
            diaMes: null,
            dataUnica: targetDate,
            criadoPorApoio: autor,
            done: false
          });
        }
        saveState(['missoes']);
        showToast(item ? 'Missão extra atualizada!' : 'Missão extra adicionada (+1 ⭐)!');
      });
    }

    function selectApoioMissionAuthorPreset(el, name) {
      const group = el.parentElement;
      group.querySelectorAll('.chip-opt').forEach(c => c.classList.remove('selected'));
      el.classList.add('selected');
      const inp = document.getElementById('inp-apoio-mis-autor');
      if (inp) inp.value = name;
    }

    function deleteMissaoExtraApoio(id) {
      const item = (appState.missoes || []).find(m => m.id === id);
      if (!item || !item.criadoPorApoio) {
        showToast('A rotina fixa cadastrada pelos pais não pode ser excluída aqui.', true);
        return;
      }
      openConfirmSheet('Excluir Missão Extra', `Remover a missão extra "${item.titulo}"?`, () => {
        appState.missoes = (appState.missoes || []).filter(m => m.id !== id);
        saveState(['missoes']);
        showToast('Missão extra excluída.');
      }, 'Excluir', true);
    }

    function getPastWeeksSummary(numWeeks = 6) {
      const today = getTodayISO();
      const thisMon = getMondayOfWeekISO(today);
      const list = [];
      for (let w = 1; w <= numWeeks; w++) {
        const mon = addDaysISO(thisMon, -7 * w);
        const sun = addDaysISO(mon, 6);
        let sum = 0;
        let maxWeek = 0;
        getWeekDatesArray(mon).forEach(d => {
          const dayM = getMissionsForDate(d);
          const doneIds = getCompletedIdsForDate(d);
          maxWeek += dayM.length;
          sum += dayM.filter(m => doneIds.includes(m.id)).length;
        });
        list.push({
          mondayISO: mon,
          label: `${formatShortBR(mon)} a ${formatShortBR(sun)}`,
          stars: sum,
          maxStars: maxWeek
        });
      }
      return list;
    }

    function openModalDudaPastWeeks() {
      const weeks = getPastWeeksSummary(6);
      const html = weeks.map(w => `
        <div class="week-history-row" style="margin-bottom:8px;">
          <div>
            <strong>Semana ${escapeHTML(w.label)}</strong>
            <div style="font-size:11px; color:var(--text-muted);">De segunda a domingo</div>
          </div>
          <span class="week-badge-stars">⭐ ${w.stars} / ${w.maxStars}</span>
        </div>
      `).join('');
      openSheet('Minhas Semanas Anteriores 📅', html, null, 'Fechar');
    }
