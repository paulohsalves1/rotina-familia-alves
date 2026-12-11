// [js/estado-sync.js] Estado inicial, normalização e gravação no Firebase (saveState) (separado do index.html na V3.68)
    // ============================================================================
    // 3. ESTADO INICIAL, NORMALIZAÇÃO & SINCRONIZAÇÃO GRANULAR
    // ============================================================================
    const todayISO = getTodayISO();
    let calCurrentYear = parseISOToLocalDate(todayISO).getFullYear();
    let calCurrentMonth = parseISOToLocalDate(todayISO).getMonth();
    let selectedDateISO = todayISO;
    let hojeSelectedDateISO = todayISO;
    let apoioSelectedDateISO = todayISO;
    let dudaSelectedDateISO = todayISO;
    let adminWeekSelectedDateISO = todayISO;
    let currentAgendaFilter = 'Todos';
    let selectedFuelVehicleFilter = 'Todos';
    let currentFamiliaSubtab = 'agenda';
    let casalPlacarPeriodo = 'semana';
    let selectedDespensaFilter = 'Todos';
    let despensaSearchQuery = '';
    let selectedDocumentosFilter = 'Todos';




    function normalizePins(stateObj) {
      const legacy = String((stateObj && stateObj.pin) || "1234");
      const pins = (stateObj && stateObj.pins) || {};
      return {
        Paulo: String(pins.Paulo || legacy),
        Isabela: String(pins.Isabela || legacy)
      };
    }

    function normalizeMercadoCatalogo(list) {
      const base = Array.isArray(list) ? list.map(i => ({
        ...i,
        estoqueStatus: ['tem', 'acabando', 'acabou'].includes(i && i.estoqueStatus) ? i.estoqueStatus : 'tem'
      })) : [];
      const existing = new Set(base.map(i => (i.nome || '').toLowerCase().trim()));
      (defaultState.mercadoCatalogo || []).forEach(defItem => {
        const key = (defItem.nome || '').toLowerCase().trim();
        if (key && !existing.has(key)) {
          base.push({ ...defItem, estoqueStatus: 'tem' });
          existing.add(key);
        }
      });
      return base;
    }

    function normalizeCardapioSemanal(raw) {
      const days = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'];
      const out = {};
      days.forEach(k => {
        const srcDay = (raw && raw[k]) || {};
        out[k] = {
          lanche: String(srcDay.lanche || ''),
          almoco: String(srcDay.almoco || ''),
          jantar: String(srcDay.jantar || '')
        };
      });
      return out;
    }

    function normalizeIntegrantes(list) {
      if (!Array.isArray(list) || !list.length) return JSON.parse(JSON.stringify(DEFAULT_INTEGRANTES));
      const existingNames = new Set(list.map(i => i.nome));
      const merged = [...list];
      DEFAULT_INTEGRANTES.forEach(def => {
        if (!existingNames.has(def.nome)) merged.unshift(def);
      });
      return merged;
    }

    function normalizeAbastecimentoState(rawAb) {
      const ab = rawAb || {};
      const veiculos = Array.isArray(ab.veiculos) && ab.veiculos.length ? ab.veiculos : ['Carro', 'Moto'];
      const registros = Array.isArray(ab.registros) ? ab.registros : [];
      const ultimaTrocaOleo = (ab.ultimaTrocaOleo && typeof ab.ultimaTrocaOleo === 'object') ? ab.ultimaTrocaOleo : {};
      veiculos.forEach(v => {
        if (!ultimaTrocaOleo[v]) {
          ultimaTrocaOleo[v] = { km: 0, intervaloKm: v.toLowerCase().includes('moto') ? 3000 : 10000 };
        }
      });
      return { veiculos, ultimaTrocaOleo, registros };
    }

    function normalizeSaudeState(rawSaude) {
      const s = rawSaude || {};
      let remedios = Array.isArray(s.remedios) ? s.remedios : [];
      if (!remedios.length && s.remedioAtivo && s.remedioAtivo.nome) {
        remedios = [{
          id: 1,
          nome: s.remedioAtivo.nome,
          dosagem: s.remedioAtivo.dosagem || "",
          intervaloHoras: Number(s.remedioAtivo.intervaloHoras) || 8,
          ultimaDoseTimestamp: s.remedioAtivo.ultimaDoseTimestamp || null,
          ultimaDoseTexto: s.remedioAtivo.ultimaDose || "Nenhuma dose",
          responsavelUltima: s.remedioAtivo.responsavel || "-"
        }];
      }
      return {
        remedios,
        historicoDoses: Array.isArray(s.historicoDoses) ? s.historicoDoses : [],
        ficha: { ...defaultState.saude.ficha, ...(s.ficha || {}) },
        vacinas: Array.isArray(s.vacinas) ? s.vacinas : defaultState.saude.vacinas
      };
    }

    let appState = JSON.parse(localStorage.getItem('familia_alves_v24')) || defaultState;
    appState.pins = normalizePins(appState);
    appState.integrantes = normalizeIntegrantes(appState.integrantes);
    appState.mercadoCatalogo = normalizeMercadoCatalogo(appState.mercadoCatalogo);
    appState.abastecimento = normalizeAbastecimentoState(appState.abastecimento);
    appState.saude = normalizeSaudeState(appState.saude);
    if (!Array.isArray(appState.desejos)) appState.desejos = defaultState.desejos;
    if (!Array.isArray(appState.despesas)) appState.despesas = defaultState.despesas;
    if (!Array.isArray(appState.historicoEstrelas)) appState.historicoEstrelas = defaultState.historicoEstrelas;
    if (!appState.missoesHistorico) appState.missoesHistorico = {};
    if (!appState.logisticaPorDia) appState.logisticaPorDia = {};
    if (!Array.isArray(appState.casalMissoes)) appState.casalMissoes = defaultState.casalMissoes;
    if (!Array.isArray(appState.casalMissoesHistorico)) appState.casalMissoesHistorico = [];
    appState.cardapioSemanal = normalizeCardapioSemanal(appState.cardapioSemanal);
    if (!Array.isArray(appState.documentos)) appState.documentos = defaultState.documentos;
    if (!appState.checkinsApoio || typeof appState.checkinsApoio !== 'object') appState.checkinsApoio = {};

    function trimHistoricos() {
      if (Array.isArray(appState.saude.historicoDoses) && appState.saude.historicoDoses.length > 120) {
        appState.saude.historicoDoses = appState.saude.historicoDoses.slice(0, 120);
      }
      if (Array.isArray(appState.historicoEstrelas) && appState.historicoEstrelas.length > 120) {
        appState.historicoEstrelas = appState.historicoEstrelas.slice(0, 120);
      }
      if (appState.abastecimento && Array.isArray(appState.abastecimento.registros) && appState.abastecimento.registros.length > 200) {
        appState.abastecimento.registros = appState.abastecimento.registros.slice(0, 200);
      }
    }

    const localBranchWriteTimestamps = {};
    const BRANCH_LOCK_MS = 2200;

    // Última versão de cada ramo mesclado que este aparelho viu do Firebase (ou gravou).
    // É a "base" para calcular só o que ESTE aparelho mudou (ver js/merge-sync.js)
    const remoteBase = {};

    // O que o Firebase tinha de fato (antes de o app completar com valores padrão) na última sincronização
    const remoteRaw = {};

    // Guarda a versão atual dos ramos mesclados como base das próximas gravações. "rawData" são os dados
    // brutos do Firebase; sem ele (ex.: acabamos de gravar o estado inteiro), o raw é o próprio estado local.
    function captureMergeBases(rawData) {
      Object.keys(MERGE_BRANCHES).forEach(b => {
        if (appState[b] === undefined) return;
        remoteBase[b] = mergeDeepClone(appState[b]);
        remoteRaw[b] = rawData
          ? (rawData[b] === undefined ? null : mergeDeepClone(rawData[b]))
          : mergeDeepClone(appState[b]);
      });
    }

    // Etapa 1: calcula o que mudou neste aparelho em um ramo mesclado (ainda sem gravar nada).
    // Devolve: null = não dá para mesclar (usa a gravação antiga) | 'skip' = nada mudou | {branch, ops, localCopy}
    function prepareMergedBranch(branch) {
      const base = remoteBase[branch];
      const local = appState[branch];
      if (base === undefined || local === undefined) return null;
      let ops = null;
      try { ops = diffBranchOps(branch, base, local, remoteRaw[branch]); } catch (e) { ops = null; }
      if (ops === null) return null;
      remoteBase[branch] = mergeDeepClone(local);
      if (isEmptyBranchOps(branch, ops)) return 'skip';
      return { branch, ops, localCopy: mergeDeepClone(local) };
    }

    // Etapa 2: envia as mudanças dentro de uma transação, somadas ao que já está no Firebase
    function dispatchMergedBranch(job) {
      db.child(job.branch).transaction((cur) => {
        let out = null;
        try { out = applyBranchOps(job.branch, cur, job.ops); } catch (e) { out = null; }
        if (out === null) out = job.localCopy; // remoto fora do padrão: mantém o comportamento antigo
        return cleanForFirebase(out);
      }, (err) => {
        if (err) console.warn('Erro na transação Firebase (' + job.branch + '):', err);
      }, true);
    }

    function saveState(changedPaths = null) {
      trimHistoricos();
      // Histórico "quem mudou o quê": compara antes/depois e, se houver novidade, grava junto o ramo 'atividade'
      try { if (recordActivity(changedPaths)) changedPaths = changedPaths.concat('atividade'); } catch (e) { console.warn('Atividade:', e); }
      localStorage.setItem('familia_alves_v24', JSON.stringify(appState));
      const now = Date.now();
      if (db) {
        if (Array.isArray(changedPaths) && changedPaths.length > 0) {
          const patch = {};
          const merges = [];
          // IMPORTANTE: primeiro decide e captura TUDO que será gravado, depois envia. Cada envio devolve um
          // eco imediato do Firebase que troca o estado local; se ele chegasse antes de capturar o ramo
          // seguinte, a alteração local desse ramo seria perdida.
          changedPaths.forEach(p => {
            if (MERGE_BRANCHES[p] && firebaseReady) {
              const job = prepareMergedBranch(p);
              if (job === 'skip') return;
              if (job) { merges.push(job); return; }
            }
            localBranchWriteTimestamps[p] = now;
            if (appState[p] !== undefined) patch[p] = appState[p];
          });
          if (Object.keys(patch).length > 0) {
            db.update(patch).catch(err => console.warn("Erro update Firebase:", err));
          }
          merges.forEach(dispatchMergedBranch);
        } else {
          Object.keys(appState).forEach(k => { localBranchWriteTimestamps[k] = now; });
          db.set(appState).catch(err => console.warn("Erro set Firebase:", err));
        }
      }
      renderAll();
    }

    // CORREÇÃO: o reset diário só roda depois que o Firebase entregar os dados atuais.
    // Antes, ele rodava sobre a cópia local (possivelmente velha) e sobrescrevia as missões no Firebase.
    let firebaseReady = !db;

    function checkDailyReset() {
      const today = getTodayISO();
      if (!appState.missoesHistorico[today]) {
        const legacyDone = (appState.missoes || []).filter(m => m.done).map(m => m.id);
        appState.missoesHistorico[today] = legacyDone;
      }
      if (!firebaseReady) return; // espera os dados do Firebase antes de resetar e gravar
      if (appState.lastResetDate !== today) {
        appState.lastResetDate = today;
        appState.missoes.forEach(m => m.done = false);
        saveState(['lastResetDate', 'missoes', 'missoesHistorico']);
      }
    }

    function buildMemberMetaCache() {
      const cache = {};
      (appState.integrantes || []).forEach(m => { cache[m.nome] = m; });
      if (!cache['Casal']) cache['Casal'] = { nome: 'Família', emoji: '🏡', cor: '#4A7C59' };
      if (!cache['Casa']) cache['Casa'] = { nome: 'Casa', emoji: '🏠', cor: '#5F6C7B' };
      return cache;
    }
