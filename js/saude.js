// [js/saude.js] Saúde: remédios, doses, ficha e vacinas (separado do index.html na V3.68)
    // ============================================================================
    // 14. SAÚDE: REMÉDIOS, HISTÓRICO DE DOSES, FICHA & VACINAS
    // ============================================================================
    function buildTimestampFromTimeInput(hhmm) {
      if (!hhmm || !hhmm.includes(':')) return Date.now();
      const [h, m] = hhmm.split(':').map(Number);
      const now = new Date();
      now.setHours(h, m, 0, 0);
      if (now.getTime() > Date.now() + 60000) now.setDate(now.getDate() - 1);
      return now.getTime();
    }

    function formatTimeFromTimestamp(ts) {
      if (!ts) return 'Nenhuma dose';
      const d = new Date(ts);
      const hora = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      const isToday = dateToISO(d) === getTodayISO();
      return isToday ? `${hora} (hoje)` : `${hora} (${formatShortBR(dateToISO(d))})`;
    }

    function getProximaDoseInfo(remedio) {
      if (!remedio.ultimaDoseTimestamp) return null;
      const nextTs = remedio.ultimaDoseTimestamp + (Number(remedio.intervaloHoras) || 8) * 3600000;
      const d = new Date(nextTs);
      const hora = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      const isToday = dateToISO(d) === getTodayISO();
      const overdue = Date.now() >= nextTs;
      return { nextTs, texto: isToday ? hora : `${hora} (${formatShortBR(dateToISO(d))})`, overdue };
    }

    function syncRemedioSummaryFromLogs(remedioId) {
      const rem = appState.saude.remedios.find(r => r.id === remedioId);
      if (!rem) return;
      const logs = (appState.saude.historicoDoses || [])
        .filter(l => l.remedioId === remedioId)
        .sort((a, b) => b.timestamp - a.timestamp);
      if (logs.length > 0) {
        rem.ultimaDoseTimestamp = logs[0].timestamp;
        rem.ultimaDoseTexto = formatTimeFromTimestamp(logs[0].timestamp);
        rem.responsavelUltima = logs[0].responsavel;
      } else {
        rem.ultimaDoseTimestamp = null;
        rem.ultimaDoseTexto = 'Nenhuma dose registrada';
        rem.responsavelUltima = '-';
      }
    }

    function openModalNovoRemedio(editId = null) {
      const rem = editId ? appState.saude.remedios.find(r => r.id === editId) : null;
      const defaultInt = rem ? String(rem.intervaloHoras) : '8';
      openSheet(rem ? 'Editar Remédio ✏️' : 'Novo Remédio Ativo 💊', `
        <label>Nome do Remédio</label>
        <input type="text" id="inp-rem-nome" value="${escapeHTML(rem ? rem.nome : '')}" placeholder="Ex: Dipirona gotas, Predsim..." />
        <label>Dosagem / Instrução</label>
        <input type="text" id="inp-rem-dose" value="${escapeHTML(rem ? rem.dosagem : '')}" placeholder="Ex: 20 gotas ou 5 ml" />
        <label>Intervalo entre doses</label>
        <div class="chip-group">
          <button type="button" class="chip-opt ${defaultInt === '4' ? 'selected' : ''}" data-val="4" onclick="selectChip(this, 'inp-rem-int')">4h</button>
          <button type="button" class="chip-opt ${defaultInt === '6' ? 'selected' : ''}" data-val="6" onclick="selectChip(this, 'inp-rem-int')">6h</button>
          <button type="button" class="chip-opt ${defaultInt === '8' ? 'selected' : ''}" data-val="8" onclick="selectChip(this, 'inp-rem-int')">8h</button>
          <button type="button" class="chip-opt ${defaultInt === '12' ? 'selected' : ''}" data-val="12" onclick="selectChip(this, 'inp-rem-int')">12h</button>
          <button type="button" class="chip-opt ${defaultInt === '24' ? 'selected' : ''}" data-val="24" onclick="selectChip(this, 'inp-rem-int')">24h</button>
        </div>
        <input type="hidden" id="inp-rem-int" value="${defaultInt}" />
      `, () => {
        const nome = document.getElementById('inp-rem-nome').value.trim();
        const dosagem = document.getElementById('inp-rem-dose').value.trim();
        const intervaloHoras = Number(document.getElementById('inp-rem-int').value) || 8;
        if (!nome) { showSheetError('Informe o nome do remédio.'); return false; }
        if (rem) {
          rem.nome = nome;
          rem.dosagem = dosagem || `De ${intervaloHoras} em ${intervaloHoras}h`;
          rem.intervaloHoras = intervaloHoras;
        } else {
          appState.saude.remedios.push({
            id: Date.now(), nome, dosagem: dosagem || `De ${intervaloHoras} em ${intervaloHoras}h`,
            intervaloHoras, ultimaDoseTimestamp: null, ultimaDoseTexto: 'Nenhuma dose registrada', responsavelUltima: '-'
          });
        }
        saveState(['saude']);
        showToast(rem ? 'Remédio atualizado!' : 'Remédio adicionado!');
      });
    }

    function deleteRemedio(id) {
      openConfirmSheet('Encerrar Remédio', 'Encerrar e remover este remédio dos ativos?', () => {
        appState.saude.remedios = appState.saude.remedios.filter(r => r.id !== id);
        saveState(['saude']);
        showToast('Remédio encerrado.');
      }, 'Encerrar', true);
    }

    function openModalRegistrarDose(remedioId) {
      const rem = appState.saude.remedios.find(r => r.id === remedioId);
      if (!rem) return;
      const now = new Date();
      const nowHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const defaultResp = getActiveAdultUser();

      openSheet(`Registrar Dose · ${rem.nome}`, `
        <label>Horário que o remédio foi dado</label>
        <input type="time" id="inp-dose-hora" value="${nowHHMM}" />
        <label>Quem administrou?</label>
        <div class="chip-group">
          <button type="button" class="chip-opt ${defaultResp === 'Paulo' ? 'selected' : ''}" data-val="Paulo" onclick="selectChip(this, 'inp-dose-resp')">🧔🏾 Paulo</button>
          <button type="button" class="chip-opt ${defaultResp === 'Isabela' ? 'selected' : ''}" data-val="Isabela" onclick="selectChip(this, 'inp-dose-resp')">👩 Isabela</button>
          <button type="button" class="chip-opt" data-val="Rede de Apoio" onclick="selectChip(this, 'inp-dose-resp')">👵 Rede de Apoio</button>
        </div>
        <input type="hidden" id="inp-dose-resp" value="${escapeHTML(defaultResp)}" />
      `, () => {
        const hhmm = document.getElementById('inp-dose-hora').value || nowHHMM;
        const resp = document.getElementById('inp-dose-resp').value;
        const ts = buildTimestampFromTimeInput(hhmm);
        appState.saude.historicoDoses.unshift({
          id: Date.now(), remedioId: rem.id, remedioNome: rem.nome, dosagem: rem.dosagem, timestamp: ts, responsavel: resp
        });
        syncRemedioSummaryFromLogs(rem.id);
        saveState(['saude']);
        fireNotificationTrigger('saudeDoseRegistrada', {
          title: `💊 Dose de ${rem.nome} registrada`,
          body: `${rem.dosagem} administrada às ${hhmm} por ${resp}.`,
          tab: 'saude',
          targetProfiles: ['Paulo', 'Isabela', 'Apoio']
        });
        showToast(`Dose de ${rem.nome} registrada às ${hhmm}!`);
      });
    }

    function openModalLancarDoseAvulsa() {
      const now = new Date();
      const nowHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const defaultResp = getActiveAdultUser();
      openSheet('Lançar Dose Avulsa / Passada 💊', `
        <label>Nome do Remédio</label>
        <input type="text" id="inp-avulsa-nome" placeholder="Ex: Antitérmico, Xarope..." />
        <label>Dosagem</label>
        <input type="text" id="inp-avulsa-dose" placeholder="Ex: 5 ml" />
        <label>Horário que foi dado</label>
        <input type="time" id="inp-avulsa-hora" value="${nowHHMM}" />
        <label>Quem deu?</label>
        <div class="chip-group">
          <button type="button" class="chip-opt ${defaultResp === 'Paulo' ? 'selected' : ''}" data-val="Paulo" onclick="selectChip(this, 'inp-avulsa-resp')">🧔🏾 Paulo</button>
          <button type="button" class="chip-opt ${defaultResp === 'Isabela' ? 'selected' : ''}" data-val="Isabela" onclick="selectChip(this, 'inp-avulsa-resp')">👩 Isabela</button>
          <button type="button" class="chip-opt" data-val="Rede de Apoio" onclick="selectChip(this, 'inp-avulsa-resp')">👵 Rede de Apoio</button>
        </div>
        <input type="hidden" id="inp-avulsa-resp" value="${escapeHTML(defaultResp)}" />
      `, () => {
        const nome = document.getElementById('inp-avulsa-nome').value.trim();
        const dosagem = document.getElementById('inp-avulsa-dose').value.trim();
        const hhmm = document.getElementById('inp-avulsa-hora').value || nowHHMM;
        const resp = document.getElementById('inp-avulsa-resp').value;
        if (!nome) { showSheetError('Informe o nome do remédio.'); return false; }
        const ts = buildTimestampFromTimeInput(hhmm);
        appState.saude.historicoDoses.unshift({
          id: Date.now(), remedioId: null, remedioNome: nome, dosagem: dosagem || 'Dose avulsa', timestamp: ts, responsavel: resp
        });
        saveState(['saude']);
        fireNotificationTrigger('saudeDoseRegistrada', {
          title: `💊 Dose avulsa de ${nome}`,
          body: `${dosagem || 'Dose'} administrada às ${hhmm} por ${resp}.`,
          tab: 'saude',
          targetProfiles: ['Paulo', 'Isabela', 'Apoio']
        });
        showToast(`Dose avulsa de ${nome} registrada!`);
      });
    }

    function openModalEditarDoseLog(logId) {
      const log = appState.saude.historicoDoses.find(l => l.id === logId);
      if (!log) return;
      const d = new Date(log.timestamp);
      const hhmm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      openSheet('Corrigir Registro de Dose ✏️', `
        <label>Remédio</label>
        <input type="text" id="inp-edit-log-nome" value="${escapeHTML(log.remedioNome)}" />
        <label>Horário Correto</label>
        <input type="time" id="inp-edit-log-hora" value="${hhmm}" />
        <label>Quem administrou?</label>
        <div class="chip-group">
          <button type="button" class="chip-opt ${log.responsavel === 'Paulo' ? 'selected' : ''}" data-val="Paulo" onclick="selectChip(this, 'inp-edit-log-resp')">🧔🏾 Paulo</button>
          <button type="button" class="chip-opt ${log.responsavel === 'Isabela' ? 'selected' : ''}" data-val="Isabela" onclick="selectChip(this, 'inp-edit-log-resp')">👩 Isabela</button>
          <button type="button" class="chip-opt ${log.responsavel === 'Rede de Apoio' ? 'selected' : ''}" data-val="Rede de Apoio" onclick="selectChip(this, 'inp-edit-log-resp')">👵 Rede de Apoio</button>
        </div>
        <input type="hidden" id="inp-edit-log-resp" value="${escapeHTML(log.responsavel)}" />
      `, () => {
        const novoNome = document.getElementById('inp-edit-log-nome').value.trim();
        const novaHora = document.getElementById('inp-edit-log-hora').value || hhmm;
        const novoResp = document.getElementById('inp-edit-log-resp').value;
        if (!novoNome) { showSheetError('Informe o nome do remédio.'); return false; }
        const baseDate = new Date(log.timestamp);
        const [h, m] = novaHora.split(':').map(Number);
        baseDate.setHours(h, m, 0, 0);
        log.remedioNome = novoNome;
        log.timestamp = baseDate.getTime();
        log.responsavel = novoResp;
        if (log.remedioId) syncRemedioSummaryFromLogs(log.remedioId);
        saveState(['saude']);
        showToast('Registro de dose corrigido!');
      });
    }

    function deleteDoseLog(logId) {
      openConfirmSheet('Excluir Registro', 'Excluir este registro de dose errado?', () => {
        const log = appState.saude.historicoDoses.find(l => l.id === logId);
        const remId = log ? log.remedioId : null;
        appState.saude.historicoDoses = appState.saude.historicoDoses.filter(l => l.id !== logId);
        if (remId) syncRemedioSummaryFromLogs(remId);
        saveState(['saude']);
        showToast('Registro excluído.');
      }, 'Excluir', true);
    }

    function openModalFicha() {
      const f = appState.saude.ficha;
      openSheet('Editar Ficha de Saúde · Duda', `
        <label>Tipo Sanguíneo</label>
        <input type="text" id="inp-ficha-sangue" value="${escapeHTML(f.tipoSanguineo)}" />
        <label>Alergias Importantes</label>
        <input type="text" id="inp-ficha-alergia" value="${escapeHTML(f.alergias)}" />
        <label>Pediatra e Telefone</label>
        <input type="text" id="inp-ficha-ped" value="${escapeHTML(f.pediatra)}" />
        <label>Plano de Saúde / Carteirinha</label>
        <input type="text" id="inp-ficha-plano" value="${escapeHTML(f.plano)}" />
      `, () => {
        appState.saude.ficha = {
          tipoSanguineo: document.getElementById('inp-ficha-sangue').value.trim() || f.tipoSanguineo,
          alergias: document.getElementById('inp-ficha-alergia').value.trim() || f.alergias,
          pediatra: document.getElementById('inp-ficha-ped').value.trim() || f.pediatra,
          plano: document.getElementById('inp-ficha-plano').value.trim() || f.plano
        };
        saveState(['saude']);
        showToast('Ficha de saúde atualizada!');
      });
    }

    function openModalVacina(editId = null) {
      const vac = editId ? (appState.saude.vacinas || []).find(v => v.id === editId) : null;
      const defaultStatus = vac ? vac.status : 'tomada';
      openSheet(vac ? 'Editar Vacina ✏️' : 'Registrar Vacina / Reforço 💉', `
        <label>Nome da Vacina</label>
        <input type="text" id="inp-vac-nome" value="${escapeHTML(vac ? vac.nome : '')}" placeholder="Ex: Tríplice Viral, Gripe 2026..." />
        <label>Data (aplicada ou prevista)</label>
        <input type="date" id="inp-vac-data" value="${escapeHTML(vac ? vac.data : getTodayISO())}" />
        <label>Situação</label>
        <div class="chip-group">
          <button type="button" class="chip-opt ${defaultStatus === 'tomada' ? 'selected' : ''}" data-val="tomada" onclick="selectChip(this, 'inp-vac-status')">✅ Já Tomada</button>
          <button type="button" class="chip-opt ${defaultStatus === 'proxima' ? 'selected' : ''}" data-val="proxima" onclick="selectChip(this, 'inp-vac-status')">📅 Próxima / Agendada</button>
        </div>
        <input type="hidden" id="inp-vac-status" value="${defaultStatus}" />
      `, () => {
        const nome = document.getElementById('inp-vac-nome').value.trim();
        const data = document.getElementById('inp-vac-data').value || getTodayISO();
        const status = document.getElementById('inp-vac-status').value;
        if (!nome) { showSheetError('Informe o nome da vacina.'); return false; }
        if (!Array.isArray(appState.saude.vacinas)) appState.saude.vacinas = [];
        if (vac) {
          vac.nome = nome;
          vac.data = data;
          vac.status = status;
        } else {
          appState.saude.vacinas.unshift({ id: Date.now(), nome, data, status });
        }
        saveState(['saude']);
        showToast(vac ? 'Vacina atualizada!' : 'Vacina registrada!');
      });
    }

    function deleteVacina(id) {
      appState.saude.vacinas = (appState.saude.vacinas || []).filter(v => v.id !== id);
      saveState(['saude']);
    }
