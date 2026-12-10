// [js/checkin-apoio.js] Check-in diário do cuidador (Rede de Apoio) (separado do index.html na V3.68)
    // ============================================================================
    // 15F. 📋 CHECK-IN DIÁRIO DO CUIDADOR (REDE DE APOIO <-> ABA HOJE)
    // ============================================================================
    function selectCheckinAuthorPreset(el, name) {
      const group = el.parentElement;
      group.querySelectorAll('.chip-opt').forEach(c => c.classList.remove('selected'));
      el.classList.add('selected');
      const inp = document.getElementById('inp-ci-cuidador');
      if (inp) inp.value = name;
    }

    function toggleCheckinOptionChip(el, hiddenInputId) {
      const group = el.parentElement;
      const wasSelected = el.classList.contains('selected');
      group.querySelectorAll('.chip-opt').forEach(c => c.classList.remove('selected'));
      if (!wasSelected) {
        el.classList.add('selected');
        document.getElementById(hiddenInputId).value = el.dataset.val;
      } else {
        document.getElementById(hiddenInputId).value = '';
      }
    }

    function openModalCheckinApoio(customDateISO = null) {
      const targetDate = customDateISO || apoioSelectedDateISO || getTodayISO();
      const existing = (appState.checkinsApoio && appState.checkinsApoio[targetDate]) || {};
      const savedCaregiver = localStorage.getItem('familia_alves_caregiver_name') || '';
      const defaultCuidador = existing.cuidador || savedCaregiver || '';

      const humorOpts = ['😄 Ótimo', '🙂 Tranquila', '😴 Cansada', '🥺 Manhosa'];
      const alimOpts = ['😋 Comeu tudo', '👍 Comeu bem', '🤏 Comeu pouco', '❌ Recusou'];
      const sonoOpts = ['💤 Dormiu bem', '🛏️ Soneca feita', '👀 Sem soneca'];
      const aguaOpts = ['💧 Hidratada + 🛁 Banho ok', '💧 Boa hidratação', '🛁 Banho tomado', '⚠️ Pouca água'];

      openSheet(`📋 Check-in da Duda · ${formatShortBR(targetDate)}`, `
        <p class="hint" style="margin-top:0;">Atualize ao longo do dia. O resumo aparece automaticamente na aba <strong>Hoje</strong> dos pais.</p>

        <label>Quem está cuidando / registrando?</label>
        <div class="chip-group" style="margin-bottom:8px;">
          ${['Vovó', 'Vovô', 'Babá', 'Tia'].map(role => `
            <button type="button" class="chip-opt ${defaultCuidador === role ? 'selected' : ''}" onclick="selectCheckinAuthorPreset(this, '${role}')">👵 ${role}</button>
          `).join('')}
        </div>
        <input type="text" id="inp-ci-cuidador" value="${escapeHTML(defaultCuidador)}" placeholder="Nome ou parentesco (ex: Vovó Maria, Babá Ana)..." />

        <label>😊 Humor</label>
        <div class="chip-group">
          ${humorOpts.map(opt => `
            <button type="button" class="chip-opt ${existing.humor === opt ? 'selected' : ''}" data-val="${escapeHTML(opt)}" onclick="toggleCheckinOptionChip(this, 'inp-ci-humor')">${escapeHTML(opt)}</button>
          `).join('')}
        </div>
        <input type="hidden" id="inp-ci-humor" value="${escapeHTML(existing.humor || '')}" />

        <label>🍽️ Alimentação</label>
        <div class="chip-group">
          ${alimOpts.map(opt => `
            <button type="button" class="chip-opt ${existing.alimentacao === opt ? 'selected' : ''}" data-val="${escapeHTML(opt)}" onclick="toggleCheckinOptionChip(this, 'inp-ci-alim')">${escapeHTML(opt)}</button>
          `).join('')}
        </div>
        <input type="hidden" id="inp-ci-alim" value="${escapeHTML(existing.alimentacao || '')}" />

        <label>😴 Sono / Soneca</label>
        <div class="chip-group">
          ${sonoOpts.map(opt => `
            <button type="button" class="chip-opt ${existing.sono === opt ? 'selected' : ''}" data-val="${escapeHTML(opt)}" onclick="toggleCheckinOptionChip(this, 'inp-ci-sono')">${escapeHTML(opt)}</button>
          `).join('')}
        </div>
        <input type="hidden" id="inp-ci-sono" value="${escapeHTML(existing.sono || '')}" />

        <label>💧 Água & Banho</label>
        <div class="chip-group">
          ${aguaOpts.map(opt => `
            <button type="button" class="chip-opt ${existing.aguaBanho === opt ? 'selected' : ''}" data-val="${escapeHTML(opt)}" onclick="toggleCheckinOptionChip(this, 'inp-ci-agua')">${escapeHTML(opt)}</button>
          `).join('')}
        </div>
        <input type="hidden" id="inp-ci-agua" value="${escapeHTML(existing.aguaBanho || '')}" />

        <label>📝 Observações do Dia (opcional)</label>
        <textarea id="inp-ci-obs" rows="3" placeholder="Ex: Almoçou bem, dormiu das 13h30 às 15h e bebeu bastante água...">${escapeHTML(existing.observacao || '')}</textarea>
      `, () => {
        const cuidador = document.getElementById('inp-ci-cuidador').value.trim();
        const humor = document.getElementById('inp-ci-humor').value.trim();
        const alimentacao = document.getElementById('inp-ci-alim').value.trim();
        const sono = document.getElementById('inp-ci-sono').value.trim();
        const aguaBanho = document.getElementById('inp-ci-agua').value.trim();
        const observacao = document.getElementById('inp-ci-obs').value.trim();

        if (!cuidador) { showSheetError('Informe quem está registrando o check-in.'); return false; }
        if (!humor && !alimentacao && !sono && !aguaBanho && !observacao) {
          showSheetError('Marque pelo menos um item (humor, alimentação, sono, água/banho) ou escreva uma observação.');
          return false;
        }

        localStorage.setItem('familia_alves_caregiver_name', cuidador);
        const now = new Date();
        const atualizadoEm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

        if (!appState.checkinsApoio || typeof appState.checkinsApoio !== 'object') {
          appState.checkinsApoio = {};
        }
        appState.checkinsApoio[targetDate] = {
          date: targetDate,
          cuidador,
          atualizadoEm,
          humor,
          alimentacao,
          sono,
          aguaBanho,
          observacao
        };
        saveState(['checkinsApoio']);
        const resumoCi = [humor, alimentacao, sono, aguaBanho].filter(Boolean).join(' · ') || observacao;
        fireNotificationTrigger('apoioCheckin', {
          title: `📋 Check-in da Duda (${cuidador})`,
          body: resumoCi,
          tab: 'hoje',
          targetProfiles: ['Paulo', 'Isabela']
        });
        showToast('📋 Check-in salvo e enviado para a aba Hoje dos pais!');
      });
    }

    function renderCheckinSummaryContentHTML(checkin) {
      if (!checkin) return '';
      const pills = [checkin.humor, checkin.alimentacao, checkin.sono, checkin.aguaBanho]
        .filter(Boolean)
        .map(val => `<span class="checkin-badge">${escapeHTML(val)}</span>`)
        .join('');

      return `
        <div style="font-size:12px; color:var(--text-muted); font-weight:700;">
          Por <strong>${escapeHTML(checkin.cuidador || 'Rede de Apoio')}</strong>${checkin.atualizadoEm ? ` · atualizado às ${escapeHTML(checkin.atualizadoEm)}` : ''}
        </div>
        ${pills ? `<div class="checkin-pills-grid">${pills}</div>` : ''}
        ${checkin.observacao ? `<div class="checkin-obs-box">📝 ${escapeHTML(checkin.observacao)}</div>` : ''}
      `;
    }
