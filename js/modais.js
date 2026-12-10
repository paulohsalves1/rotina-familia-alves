// [js/modais.js] Motor de bottom sheets (modais) (separado do index.html na V3.68)
    // ============================================================================
    // 9. MOTOR DE BOTTOM SHEET MODALS (SUPORTA SÍNCRONO E ASYNC)
    // ============================================================================
    let currentSheetSaveCallback = null;

    function openSheet(title, bodyHTML, onSave, singleCloseLabel = null) {
      document.getElementById('sheet-title').textContent = title;
      document.getElementById('sheet-body').innerHTML = bodyHTML;
      showSheetError('');
      currentSheetSaveCallback = onSave;
      const actionsBar = document.getElementById('sheet-actions-bar');
      const saveBtn = document.getElementById('sheet-save-btn');
      const cancelBtn = document.getElementById('sheet-cancel-btn');

      saveBtn.disabled = false;

      if (!onSave) {
        saveBtn.classList.add('hidden');
        cancelBtn.textContent = singleCloseLabel || 'Fechar';
      } else {
        saveBtn.classList.remove('hidden');
        cancelBtn.textContent = 'Cancelar';
        saveBtn.onclick = async () => {
          if (saveBtn.disabled) return;
          const originalText = saveBtn.textContent;
          saveBtn.disabled = true;
          saveBtn.textContent = 'Salvando...';
          try {
            const result = currentSheetSaveCallback ? await currentSheetSaveCallback() : true;
            const keepOpen = result === false;
            if (!keepOpen) {
              closeSheet();
            } else {
              saveBtn.disabled = false;
              saveBtn.textContent = originalText;
            }
          } catch (err) {
            saveBtn.disabled = false;
            saveBtn.textContent = originalText;
            console.error(err);
          }
        };
      }
      actionsBar.classList.remove('hidden');
      document.getElementById('bottom-sheet').classList.remove('hidden');
    }

    function openConfirmSheet(title, message, onConfirm, confirmLabel = 'Confirmar', isDanger = true) {
      openSheet(title, `<p style="font-size:14px; color:var(--text-main); line-height:1.5;">${escapeHTML(message)}</p>`, () => {
        if (onConfirm) onConfirm();
      });
      const saveBtn = document.getElementById('sheet-save-btn');
      saveBtn.textContent = confirmLabel;
      saveBtn.className = isDanger ? 'btn-primary penalty' : 'btn-primary';
    }

    function closeSheet() {
      const saveBtn = document.getElementById('sheet-save-btn');
      saveBtn.textContent = 'Salvar';
      saveBtn.className = 'btn-primary';
      saveBtn.disabled = false;
      showSheetError('');
      document.getElementById('bottom-sheet').classList.add('hidden');
      currentSheetSaveCallback = null;
    }

    function selectChip(el, hiddenInputId) {
      const group = el.parentElement;
      group.querySelectorAll('.chip-opt').forEach(c => c.classList.remove('selected'));
      el.classList.add('selected');
      document.getElementById(hiddenInputId).value = el.dataset.val;
    }

    function renderIntegrantesChips(selectedValue, hiddenId) {
      const lista = appState.integrantes || DEFAULT_INTEGRANTES;
      return `
        <div class="chip-group">
          ${lista.map(m => `
            <button type="button" class="chip-opt ${m.nome === selectedValue ? 'selected' : ''}"
              data-val="${escapeHTML(m.nome)}" onclick="selectChip(this, '${hiddenId}')">${escapeHTML(m.emoji)} ${escapeHTML(m.nome)}</button>
          `).join('')}
        </div>
        <input type="hidden" id="${hiddenId}" value="${escapeHTML(selectedValue)}" />
      `;
    }

    function openModalAlterarPin() {
      const currentUser = getActiveAdultUser();
      openSheet(`Alterar Minha Senha · ${currentUser} 🔑`, `
        <p class="hint">Você está alterando apenas a senha individual de <strong>${escapeHTML(currentUser)}</strong> (4 dígitos).</p>
        <label>Senha Atual de ${escapeHTML(currentUser)}</label>
        <input type="password" id="inp-pin-atual" maxlength="4" inputmode="numeric" placeholder="••••" />
        <label>Nova Senha (4 dígitos)</label>
        <input type="password" id="inp-pin-nova" maxlength="4" inputmode="numeric" placeholder="••••" />
        <label>Confirmar Nova Senha</label>
        <input type="password" id="inp-pin-confirma" maxlength="4" inputmode="numeric" placeholder="••••" />
      `, () => {
        const atual = document.getElementById('inp-pin-atual').value.trim();
        const nova = document.getElementById('inp-pin-nova').value.trim();
        const confirma = document.getElementById('inp-pin-confirma').value.trim();
        appState.pins = normalizePins(appState);
        const pinSalvo = String(appState.pins[currentUser] || '1234');

        if (atual !== pinSalvo) { showSheetError(`A senha atual de ${currentUser} está incorreta.`); return false; }
        if (!/^\d{4}$/.test(nova)) { showSheetError('A nova senha deve ter exatamente 4 números.'); return false; }
        if (nova !== confirma) { showSheetError('A confirmação da nova senha não confere.'); return false; }

        appState.pins[currentUser] = nova;
        saveState(['pins']);
        showToast(`Senha de ${currentUser} alterada com sucesso!`);
      });
    }

    function openModalNovoIntegrante() {
      const cores = ['#2B6CB0', '#B83280', '#D97706', '#0D9488', '#7C3AED', '#4A7C59'];
      openSheet('Novo Integrante da Família 👨‍👩‍👧', `
        <p class="hint">Adicione alguém da família (ex.: Vovó Maria, Babá, Tia Ana) para filtrar e lançar compromissos individuais.</p>
        <label>Nome</label>
        <input type="text" id="inp-int-nome" placeholder="Ex: Vovó Maria" />
        <label>Emoji</label>
        <div class="chip-group">
          ${['👵', '👴', '🧑', '👩', '🧒', '🍼', '🐾'].map((em, idx) => `
            <button type="button" class="chip-opt ${idx === 0 ? 'selected' : ''}" data-val="${em}" onclick="selectChip(this, 'inp-int-emoji')">${em}</button>
          `).join('')}
        </div>
        <input type="hidden" id="inp-int-emoji" value="👵" />
        <label>Cor no Calendário</label>
        <div class="chip-group">
          ${cores.map((c, idx) => `
            <button type="button" class="chip-opt ${idx === 0 ? 'selected' : ''}" data-val="${c}" onclick="selectChip(this, 'inp-int-cor')" style="border-color:${c};">
              <span style="display:inline-block; width:12px; height:12px; border-radius:50%; background:${c}; vertical-align:middle;"></span>
            </button>
          `).join('')}
        </div>
        <input type="hidden" id="inp-int-cor" value="${cores[0]}" />
      `, () => {
        const nome = document.getElementById('inp-int-nome').value.trim();
        const emoji = document.getElementById('inp-int-emoji').value || '🧑';
        const cor = document.getElementById('inp-int-cor').value || '#4A7C59';
        if (!nome) { showSheetError('Informe o nome do integrante.'); return false; }
        if ((appState.integrantes || []).some(i => i.nome.toLowerCase() === nome.toLowerCase())) {
          showSheetError('Já existe um integrante com esse nome.');
          return false;
        }
        appState.integrantes.push({ id: 'int_' + Date.now(), nome, emoji, cor, fixo: false });
        saveState(['integrantes']);
        showToast(`${nome} adicionado aos integrantes!`);
      });
    }

    function deleteIntegrante(id) {
      const m = (appState.integrantes || []).find(i => i.id === id);
      if (!m || m.fixo) return;
      openConfirmSheet('Remover Integrante', `Remover "${m.nome}" da lista de integrantes? Os eventos antigos permanecem salvos.`, () => {
        appState.integrantes = appState.integrantes.filter(i => i.id !== id);
        if (currentAgendaFilter === m.nome) currentAgendaFilter = 'Todos';
        saveState(['integrantes']);
        showToast('Integrante removido.');
      }, 'Remover', true);
    }
