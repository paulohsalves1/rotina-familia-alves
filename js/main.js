// [js/main.js] Inicialização do app: sincronização Firebase, service worker e start (separado do index.html na V3.68)
// Este arquivo precisa ser o ÚLTIMO a carregar: o listener do Firebase usa funções de todos os módulos.
    if (db) {
      firebase.database().ref('.info/connected').on('value', (snap) => {
        const dot = document.getElementById('sync-dot');
        if (dot) dot.className = snap.val() === true ? 'sync-dot online' : 'sync-dot offline';
      });

      db.on('value', (snapshot) => {
        const remoteData = snapshot.val();
        if (remoteData) {
          const now = Date.now();
          const isAlreadyInit = !!remoteData.initialized || !!appState.initialized;
          const emptyAwareBase = isAlreadyInit
            ? {
                ...defaultState,
                pendencias: [],
                mural: [],
                agenda: [],
                mercado: [],
                despesas: [],
                desejos: [],
                historicoEstrelas: [],
                casalMissoes: [],
                casalMissoesHistorico: [],
                documentos: [],
                saude: { ...defaultState.saude, remedios: [], vacinas: [] },
                mercadoCatalogo: [],
                missoes: []
              }
            : defaultState;
          const merged = { ...emptyAwareBase, ...remoteData, initialized: true };
          Object.keys(localBranchWriteTimestamps).forEach(branch => {
            if (MERGE_BRANCHES[branch]) return; // ramos mesclados vêm sempre do Firebase (já incluem a alteração local pendente)
            if (now - localBranchWriteTimestamps[branch] < BRANCH_LOCK_MS && appState[branch] !== undefined) {
              merged[branch] = appState[branch];
            }
          });
          appState = merged;
          appState.pins = normalizePins(appState);
          appState.integrantes = normalizeIntegrantes(appState.integrantes);
          appState.mercadoCatalogo = normalizeMercadoCatalogo(appState.mercadoCatalogo);
          appState.abastecimento = normalizeAbastecimentoState(appState.abastecimento);
          appState.saude = normalizeSaudeState(appState.saude);
          if (!Array.isArray(appState.desejos)) appState.desejos = [];
          if (!Array.isArray(appState.despesas)) appState.despesas = [];
          if (!Array.isArray(appState.historicoEstrelas)) appState.historicoEstrelas = [];
          if (!appState.missoesHistorico) appState.missoesHistorico = {};
          if (!appState.logisticaPorDia) appState.logisticaPorDia = {};
          if (!Array.isArray(appState.casalMissoes)) appState.casalMissoes = [];
          if (!Array.isArray(appState.casalMissoesHistorico)) appState.casalMissoesHistorico = [];
          appState.cardapioSemanal = normalizeCardapioSemanal(appState.cardapioSemanal);
          if (!Array.isArray(appState.documentos)) appState.documentos = [];
          if (!appState.checkinsApoio || typeof appState.checkinsApoio !== 'object') appState.checkinsApoio = {};
          localStorage.setItem('familia_alves_v24', JSON.stringify(appState));
          if (!Array.isArray(appState.atividade)) appState.atividade = [];
          if (!Array.isArray(appState.conquistas)) appState.conquistas = [];
          captureMergeBases(remoteData); // guarda a versão atual dos ramos mesclados como base das próximas gravações
          captureActivityBases(); // base do histórico "quem mudou o quê"
          firebaseReady = true;
          checkDailyReset(); // agora roda sobre os dados atuais do Firebase (idempotente)
          seedConquistasSilenciosas(); // registra em silêncio as conquistas que já existiam
          renderAll();
        } else {
          captureMergeBases();
          captureActivityBases();
          firebaseReady = true;
          db.set(appState);
        }
      });
    }

    // Registra o service worker (sw.js) só no app nativo (APK). Ele força a busca da versão mais nova
    // dos arquivos, evitando que o WebView do Android sirva um index.html antigo do cache.
    // No navegador comum não registra, para não interferir no fluxo de Web Push.
    function registerAppServiceWorker() {
      if (!('serviceWorker' in navigator) || detectRuntimePlatform() === 'web') return;
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
        .then((reg) => reg.update().catch(() => {}))
        .catch((err) => console.warn('Falha ao registrar service worker:', err));
    }
    if (document.readyState === 'complete') registerAppServiceWorker();
    else window.addEventListener('load', registerAppServiceWorker);

    initTheme();
    initProfile();
    setTimeout(() => { initPushNotifications(false); }, 1200);
    iniciarVerificacaoDeVersao(); // avisa quando houver versão nova publicada
