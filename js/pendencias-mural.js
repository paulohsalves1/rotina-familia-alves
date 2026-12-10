// [js/pendencias-mural.js] Pendências da casa e mural (separado do index.html na V3.68)
    // ============================================================================
    // 11. PENDÊNCIAS DA CASA & MURAL
    // ============================================================================
    function openModalPendencia(editId = null) {
      const item = editId ? appState.pendencias.find(p => p.id === editId) : null;
      openSheet(item ? 'Editar Pendência ✏️' : 'Nova Pendência da Casa', `
        <label>O que precisa ser feito?</label>
        <input type="text" id="inp-pend-texto" value="${escapeHTML(item ? item.texto : '')}" placeholder="Ex: Pagar conta de luz, abastecer carro..." />
        <label>Valor (opcional · permite enviar ao Finanças)</label>
        <input type="text" id="inp-pend-valor" value="${escapeHTML(item ? (item.valor || '') : '')}" placeholder="Ex: R$ 150,00" />
      `, () => {
        const texto = document.getElementById('inp-pend-texto').value.trim();
        const valor = document.getElementById('inp-pend-valor').value.trim();
        if (!texto) { showSheetError('Descreva a tarefa.'); return false; }
        if (item) {
          item.texto = texto;
          item.valor = valor;
        } else {
          appState.pendencias.push({ id: Date.now(), texto, valor, done: false, enviadoFinanceiro: false });
        }
        saveState(['pendencias']);
        showToast(item ? 'Pendência atualizada!' : 'Pendência adicionada!');
      });
    }

    function togglePendencia(id) {
      const item = appState.pendencias.find(p => p.id === id);
      if (item) { item.done = !item.done; saveState(['pendencias']); }
    }

    function deletePendencia(id) {
      appState.pendencias = appState.pendencias.filter(p => p.id !== id);
      saveState(['pendencias']);
    }

    function openModalMural(editId = null) {
      const item = editId ? appState.mural.find(m => m.id === editId) : null;
      const defaultAutor = item ? item.autor : getActiveAdultUser();
      openSheet(item ? 'Editar Recado ✏️' : `Recado no Mural · ${formatShortBR(hojeSelectedDateISO)}`, `
        <label>Quem está deixando o recado?</label>
        <div class="chip-group">
          <button type="button" class="chip-opt ${defaultAutor === 'Paulo' ? 'selected' : ''}" data-val="Paulo" onclick="selectChip(this, 'inp-mural-autor')">🧔🏾 Paulo</button>
          <button type="button" class="chip-opt ${defaultAutor === 'Isabela' ? 'selected' : ''}" data-val="Isabela" onclick="selectChip(this, 'inp-mural-autor')">👩 Isabela</button>
        </div>
        <input type="hidden" id="inp-mural-autor" value="${escapeHTML(defaultAutor)}" />
        <label>Mensagem</label>
        <input type="text" id="inp-mural-texto" value="${escapeHTML(item ? item.texto : '')}" placeholder="Ex: Levar guarda-chuva na mochila..." />
      `, () => {
        const autor = document.getElementById('inp-mural-autor').value;
        const texto = document.getElementById('inp-mural-texto').value.trim();
        if (!texto) { showSheetError('Escreva uma mensagem.'); return false; }
        if (item) {
          item.autor = autor;
          item.texto = texto;
        } else {
          appState.mural.unshift({ id: Date.now(), autor, texto, date: hojeSelectedDateISO });
        }
        saveState(['mural']);
        fireNotificationTrigger('apoioMural', {
          title: `👵 Recado de ${autor} no Mural`,
          body: texto,
          tab: 'hoje',
          targetProfiles: ['Paulo', 'Isabela']
        });
        showToast(item ? 'Recado atualizado!' : 'Recado fixado no mural!');
      });
    }

    function deleteMural(id) {
      appState.mural = appState.mural.filter(m => m.id !== id);
      saveState(['mural']);
    }

    function openModalMuralApoio(editId = null) {
      const item = editId ? appState.mural.find(m => m.id === editId) : null;
      const savedCaregiver = localStorage.getItem('familia_alves_caregiver_name') || '';
      const defaultAutor = item ? item.autor : savedCaregiver;
      const targetDate = apoioSelectedDateISO || getTodayISO();

      openSheet(item ? 'Editar Recado ✏️' : `Recado no Mural · ${formatShortBR(targetDate)}`, `
        <label>Quem está deixando o recado?</label>
        <div class="chip-group" style="margin-bottom:8px;">
          ${['Vovó', 'Vovô', 'Babá', 'Tia'].map(role => `
            <button type="button" class="chip-opt ${defaultAutor === role ? 'selected' : ''}" onclick="selectApoioAuthorPreset(this, '${role}')">👵 ${role}</button>
          `).join('')}
        </div>
        <input type="text" id="inp-mural-apoio-autor" value="${escapeHTML(defaultAutor)}" placeholder="Digite seu nome ou parentesco (ex: Vovó Maria, Babá Ana)..." />
        <label>Nota Rápida / Recado</label>
        <textarea id="inp-mural-apoio-texto" rows="3" placeholder="Ex: Almoçou bem, dormiu às 14h ou precisa levar agasalho...">${escapeHTML(item ? item.texto : '')}</textarea>
      `, () => {
        const autor = document.getElementById('inp-mural-apoio-autor').value.trim();
        const texto = document.getElementById('inp-mural-apoio-texto').value.trim();
        if (!autor) { showSheetError('Por favor, informe seu nome ou quem está escrevendo.'); return false; }
        if (!texto) { showSheetError('Escreva uma mensagem para o mural.'); return false; }

        localStorage.setItem('familia_alves_caregiver_name', autor);
        if (item) {
          item.autor = autor;
          item.texto = texto;
        } else {
          appState.mural.unshift({ id: Date.now(), autor, texto, date: targetDate, origem: 'apoio' });
        }
        saveState(['mural']);
        fireNotificationTrigger('paisMural', {
          title: `📌 Recado de ${autor} no Mural`,
          body: texto,
          tab: 'hoje',
          targetProfiles: ['Todos']
        });
        showToast(item ? 'Recado atualizado!' : 'Recado fixado no mural!');
      });
    }

    function selectApoioAuthorPreset(el, name) {
      const group = el.parentElement;
      group.querySelectorAll('.chip-opt').forEach(c => c.classList.remove('selected'));
      el.classList.add('selected');
      const inp = document.getElementById('inp-mural-apoio-autor');
      if (inp) inp.value = name;
    }
