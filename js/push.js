// [js/push.js] Notificações push (FCM nativo/web) e gatilhos (separado do index.html na V3.68)
    // ============================================================================
    // 1. CONFIGURAÇÃO DO FIREBASE (ROTINA) & PONTE FINANÇAS (REST)
    // ============================================================================




    // ============================================================================
    // 1B. MOTOR DE NOTIFICAÇÕES PUSH (FCM TOKENS NATIVO CAPACITOR + WEB + GATILHOS)
    // ============================================================================
    const PUSH_PREFS_STORAGE_KEY = 'familia_alves_push_prefs_v1';
    const PUSH_DEVICE_ID_KEY = 'familia_alves_device_id_v1';
    const PUSH_TOKEN_CACHE_KEY = 'familia_alves_fcm_token_v1';
    const WEB_PUSH_VAPID_KEY = ''; // Opcional para PWA Web; no APK Capacitor usa google-services.json automaticamente

    const DEFAULT_PUSH_GATILHOS = {
      dudaMissaoConcluida: true,
      dudaNovoDesejo: true,
      dudaDesejoRespondido: true,
      apoioCheckin: true,
      apoioMural: true,
      paisMural: true,
      saudeDoseRegistrada: true,
      remedioAtrasado: true,
      despesaNova: true,
      agendaNovoCompromisso: true,
      casalMissaoConcluida: true,
      despensaFalta: true,
      logisticaAlterada: true,
      dudaConquista: true,
      resumoSemanal: true
    };

    const PUSH_GATILHOS_META = [
      { key: 'dudaMissaoConcluida', label: '🌟 Duda concluiu uma missão', desc: 'Avisa Paulo e Isabela quando a Duda marca uma tarefa como feita.', target: 'Pais' },
      { key: 'dudaNovoDesejo', label: '🎁 Novo pedido de desejo da Duda', desc: 'Avisa os pais quando a Duda pede uma recompensa ou meta.', target: 'Pais' },
      { key: 'dudaDesejoRespondido', label: '🎉 Resposta sobre desejo da Duda', desc: 'Avisa o aparelho da Duda quando um desejo é aprovado ou respondido.', target: 'Duda' },
      { key: 'apoioCheckin', label: '📋 Check-in diário da Rede de Apoio', desc: 'Avisa Paulo e Isabela quando a vovó/babá atualiza o check-in da Duda.', target: 'Pais' },
      { key: 'apoioMural', label: '👵 Recado da Rede de Apoio no mural', desc: 'Avisa os pais quando a Rede de Apoio deixa um aviso no mural.', target: 'Pais' },
      { key: 'paisMural', label: '📌 Novo recado dos pais no mural', desc: 'Avisa a Rede de Apoio e o outro responsável sobre avisos no mural.', target: 'Todos' },
      { key: 'saudeDoseRegistrada', label: '💊 Dose de remédio registrada', desc: 'Avisa o outro responsável sempre que um medicamento é administrado.', target: 'Pais & Apoio' },
      { key: 'remedioAtrasado', label: '⏰ Dose de remédio atrasada', desc: 'Avisa Pais e Rede de Apoio se uma dose passou 20 min do horário e ninguém registrou.', target: 'Pais & Apoio' },
      { key: 'despesaNova', label: '💸 Nova despesa compartilhada', desc: 'Avisa o parceiro(a) quando uma despesa é lançada na aba Família.', target: 'Casal' },
      { key: 'agendaNovoCompromisso', label: '📅 Novo compromisso na agenda', desc: 'Avisa quando um compromisso é criado na agenda da família.', target: 'Todos' },
      { key: 'casalMissaoConcluida', label: '🏆 Missão do casal concluída', desc: 'Avisa o parceiro(a) quando alguém conclui uma tarefa e pontua no placar.', target: 'Casal' },
      { key: 'despensaFalta', label: '🛒 Item acabando/acabou na despensa', desc: 'Avisa quando um item vai automaticamente para a lista de compras.', target: 'Casal' },
      { key: 'dudaConquista', label: '🏅 Duda desbloqueou uma conquista', desc: 'Avisa os pais quando a Duda alcança uma sequência de dias ou outra conquista.', target: 'Pais' },
      { key: 'resumoSemanal', label: '📊 Resumo semanal da Duda', desc: 'Todo domingo à noite: missões da semana, sequência, estrelas e desejos pendentes.', target: 'Pais' },
      { key: 'logisticaAlterada', label: '🎒 Alteração no Leva / Busca da Duda', desc: 'Avisa pais e Rede de Apoio se houver troca em quem leva ou busca.', target: 'Pais & Apoio' }
    ];

    function getDeviceInstallId() {
      let id = localStorage.getItem(PUSH_DEVICE_ID_KEY);
      if (!id) {
        id = 'dev_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 8);
        localStorage.setItem(PUSH_DEVICE_ID_KEY, id);
      }
      return id;
    }

    function getActiveProfileForPush() {
      const adultSession = sessionStorage.getItem('familia_alves_session_profile');
      if (adultSession === 'Paulo' || adultSession === 'Isabela') return adultSession;
      const publicMode = localStorage.getItem('familia_alves_public_mode');
      if (publicMode === 'Duda' || publicMode === 'Apoio') return publicMode;
      return localStorage.getItem('familia_alves_last_adult') || 'Paulo';
    }

    function getPushGatilhosConfig() {
      const saved = (appState && appState.pushConfig && appState.pushConfig.gatilhos) || {};
      return { ...DEFAULT_PUSH_GATILHOS, ...saved };
    }

    function getLocalPushPrefs() {
      try {
        const raw = JSON.parse(localStorage.getItem(PUSH_PREFS_STORAGE_KEY) || '{}');
        return {
          enabled: raw.enabled !== false,
          lastRegisteredAt: raw.lastRegisteredAt || null,
          platform: raw.platform || 'unknown'
        };
      } catch (e) {
        return { enabled: true, lastRegisteredAt: null, platform: 'unknown' };
      }
    }

    function setLocalPushPrefs(patch) {
      const next = { ...getLocalPushPrefs(), ...patch };
      localStorage.setItem(PUSH_PREFS_STORAGE_KEY, JSON.stringify(next));
      return next;
    }

    function detectRuntimePlatform() {
      const cap = window.Capacitor;
      if (cap && typeof cap.getPlatform === 'function') {
        return cap.getPlatform(); // 'android', 'ios', 'web'
      }
      if (cap && cap.isNativePlatform && cap.isNativePlatform()) {
        return /iPhone|iPad|iPod/i.test(navigator.userAgent) ? 'ios' : 'android';
      }
      return 'web';
    }

    let pushListenersInitialized = false;
    let currentFcmTokenMemory = localStorage.getItem(PUSH_TOKEN_CACHE_KEY) || '';

    async function persistFcmTokenToFirebase(token, explicitProfile = null) {
      if (!token) return;
      currentFcmTokenMemory = token;
      localStorage.setItem(PUSH_TOKEN_CACHE_KEY, token);

      const deviceId = getDeviceInstallId();
      const perfil = explicitProfile || getActiveProfileForPush();
      const platform = detectRuntimePlatform();
      const nowIso = new Date().toISOString();

      setLocalPushPrefs({ enabled: true, lastRegisteredAt: nowIso, platform });

      if (!appState.fcmTokens || typeof appState.fcmTokens !== 'object') {
        appState.fcmTokens = {};
      }
      const tokenEntry = {
        token,
        deviceId,
        perfil,
        platform,
        ativo: true,
        updatedAt: nowIso,
        appVersion: APP_VERSION_LABEL
      };
      appState.fcmTokens[deviceId] = tokenEntry;
      localStorage.setItem('familia_alves_v24', JSON.stringify(appState));

      if (db) {
        try {
          await db.child('fcmTokens').child(deviceId).set(tokenEntry);
        } catch (err) {
          console.warn('Erro ao salvar FCM token no Firebase:', err);
        }
      }
    }

    async function removeCurrentDeviceFcmToken() {
      const deviceId = getDeviceInstallId();
      setLocalPushPrefs({ enabled: false });
      localStorage.removeItem(PUSH_TOKEN_CACHE_KEY);
      currentFcmTokenMemory = '';

      if (appState.fcmTokens && appState.fcmTokens[deviceId]) {
        delete appState.fcmTokens[deviceId];
      }
      if (db) {
        try {
          await db.child('fcmTokens').child(deviceId).remove();
        } catch (err) {
          console.warn('Erro ao remover FCM token:', err);
        }
      }
    }

    async function initPushNotifications(interactive = false) {
      const prefs = getLocalPushPrefs();
      if (!interactive && prefs.enabled === false) return null;

      const cap = window.Capacitor;
      const pushPlugin = cap && cap.Plugins && cap.Plugins.PushNotifications;

      // 1. MODO NATIVO (APK ANDROID / IOS VIA CAPACITOR)
      if (pushPlugin) {
        try {
          if (!pushListenersInitialized) {
            pushListenersInitialized = true;

            pushPlugin.addListener('registration', async (tokenObj) => {
              const tokenValue = tokenObj && (tokenObj.value || tokenObj.token || tokenObj);
              if (tokenValue && typeof tokenValue === 'string') {
                await persistFcmTokenToFirebase(tokenValue);
                if (interactive) {
                  showToast('🔔 Notificações Push ativadas neste aparelho!');
                }
              }
            });

            pushPlugin.addListener('registrationError', (err) => {
              console.warn('Erro no registro FCM Capacitor:', err);
              if (interactive) {
                showToast('Não foi possível obter o token FCM. Verifique o google-services.json.', true);
              }
            });

            pushPlugin.addListener('pushNotificationReceived', (notification) => {
              const title = (notification && notification.title) || 'Família Alves';
              const body = (notification && notification.body) || '';
              showToast(`🔔 ${title}${body ? ': ' + body : ''}`);
            });

            pushPlugin.addListener('pushNotificationActionPerformed', (action) => {
              const data = (action && action.notification && action.notification.data) || {};
              if (data.tab && document.getElementById('adult-app') && !document.getElementById('adult-app').classList.contains('hidden')) {
                const btnMap = {
                  hoje: ['nav-btn-hoje', 'Família Alves · Dia'],
                  familia: ['nav-btn-familia', 'Calendário & Família'],
                  saude: ['nav-btn-saude', 'Saúde · Duda'],
                  'duda-admin': ['nav-btn-duda', 'Missões Duda']
                };
                const target = btnMap[data.tab];
                if (target) {
                  switchTab(data.tab, target[1], document.getElementById(target[0]));
                }
              }
            });
          }

          let permStatus = await pushPlugin.checkPermissions();
          if (permStatus.receive === 'prompt' || permStatus.receive === 'prompt-with-rationale') {
            permStatus = await pushPlugin.requestPermissions();
          }
          if (permStatus.receive !== 'granted') {
            if (interactive) {
              showToast('Permissão de notificações negada nas configurações do celular.', true);
            }
            return null;
          }

          await pushPlugin.register();
          return currentFcmTokenMemory || 'pending_native_registration';
        } catch (err) {
          console.warn('Falha ao inicializar PushNotifications Capacitor:', err);
          if (interactive) {
            showToast('Erro ao ativar notificações nativas.', true);
          }
          return null;
        }
      }

      // 2. FALLBACK PWA / NAVEGADOR WEB (FIREBASE MESSAGING)
      if ('Notification' in window && typeof firebase !== 'undefined' && typeof firebase.messaging === 'function') {
        try {
          let perm = Notification.permission;
          if (perm === 'default' && interactive) {
            perm = await Notification.requestPermission();
          }
          if (perm !== 'granted') {
            if (interactive) {
              showToast('Ative as notificações nas permissões do navegador.', true);
            }
            return null;
          }

          if (!pushListenersInitialized) {
            pushListenersInitialized = true;
            try {
              const messaging = firebase.messaging();
              messaging.onMessage((payload) => {
                const n = (payload && payload.notification) || {};
                if (n.title || n.body) {
                  showToast(`🔔 ${n.title || 'Família Alves'}${n.body ? ': ' + n.body : ''}`);
                }
              });
            } catch (e) {
              console.warn('Listener web messaging indisponível:', e);
            }
          }

          if ('serviceWorker' in navigator) {
            const reg = await navigator.serviceWorker.getRegistration();
            if (reg) {
              const messaging = firebase.messaging();
              const tokenOpts = { serviceWorkerRegistration: reg };
              if (WEB_PUSH_VAPID_KEY) tokenOpts.vapidKey = WEB_PUSH_VAPID_KEY;
              const webToken = await messaging.getToken(tokenOpts);
              if (webToken) {
                await persistFcmTokenToFirebase(webToken);
                if (interactive) {
                  showToast('🔔 Notificações Web Push ativadas!');
                }
                return webToken;
              }
            }
          }

          if (interactive) {
            showToast('Permissão concedida! Para Push em segundo plano, instale o APK Android com FCM.', false);
          }
        } catch (err) {
          console.warn('Web Push não suportado neste ambiente:', err);
          if (interactive) {
            showToast('Push Web indisponível neste navegador. Use o APK Android.', true);
          }
        }
      } else if (interactive) {
        showToast('Este aparelho/navegador não suporta Push externo.', true);
      }
      return null;
    }

    async function fireNotificationTrigger(triggerKey, payload) {
      try {
        const gatilhos = getPushGatilhosConfig();
        if (!gatilhos[triggerKey]) return;

        const senderProfile = getActiveProfileForPush();
        const senderDeviceId = getDeviceInstallId();
        const tokensMap = (appState && appState.fcmTokens && typeof appState.fcmTokens === 'object')
          ? appState.fcmTokens
          : {};

        const targetProfiles = Array.isArray(payload.targetProfiles) && payload.targetProfiles.length
          ? payload.targetProfiles
          : ['Paulo', 'Isabela'];

        const destinatarios = Object.values(tokensMap).filter(entry => {
          if (!entry || !entry.token || entry.ativo === false) return false;
          if (entry.deviceId === senderDeviceId) return false;
          if (targetProfiles.includes('Todos')) return true;
          return targetProfiles.includes(entry.perfil);
        });

        const notifEvent = {
          id: 'notif_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
          triggerKey,
          title: payload.title || 'Família Alves',
          body: payload.body || '',
          tab: payload.tab || 'hoje',
          senderProfile,
          senderDeviceId,
          targetProfiles,
          targetTokensCount: destinatarios.length,
          targetTokens: destinatarios.map(d => d.token),
          createdAt: Date.now(),
          createdAtISO: new Date().toISOString(),
          status: 'pending'
        };

        if (db) {
          await db.child('notificacoesFila').child(notifEvent.id).set(notifEvent);
        }
      } catch (err) {
        console.warn('Erro ao enfileirar gatilho de notificação:', err);
      }
    }

    function togglePushGatilho(key) {
      if (!appState.pushConfig || typeof appState.pushConfig !== 'object') {
        appState.pushConfig = { gatilhos: { ...DEFAULT_PUSH_GATILHOS } };
      }
      if (!appState.pushConfig.gatilhos) {
        appState.pushConfig.gatilhos = { ...DEFAULT_PUSH_GATILHOS };
      }
      const current = getPushGatilhosConfig()[key];
      appState.pushConfig.gatilhos[key] = !current;
      saveState(['pushConfig']);
      openModalNotificacoesPush();
    }

    async function sendTestPushTrigger() {
      const sender = getActiveProfileForPush();
      await fireNotificationTrigger('paisMural', {
        title: '🔔 Teste de Notificação · Família Alves',
        body: `Disparado por ${sender} às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.`,
        tab: 'hoje',
        targetProfiles: ['Todos']
      });
      showToast('📨 Gatilho de teste enviado para a fila FCM!');
    }

    function openModalNotificacoesPush() {
      const deviceId = getDeviceInstallId();
      const tokensMap = (appState && appState.fcmTokens && typeof appState.fcmTokens === 'object')
        ? appState.fcmTokens
        : {};
      const myEntry = tokensMap[deviceId];
      const hasToken = Boolean(myEntry && myEntry.token);
      const allDevices = Object.values(tokensMap).filter(d => d && d.token);
      const gatilhos = getPushGatilhosConfig();

      const devicesHTML = allDevices.length
        ? allDevices.map(d => {
            const isMe = d.deviceId === deviceId;
            const icon = d.perfil === 'Duda' ? '🌟' : (d.perfil === 'Apoio' ? '👵' : (d.perfil === 'Isabela' ? '👩' : '🧔🏾'));
            const platLabel = d.platform === 'android' ? 'Android APK' : (d.platform === 'ios' ? 'iOS' : 'Web');
            return `
              <div class="week-history-row" style="margin-bottom:6px;">
                <div>
                  <strong>${icon} ${escapeHTML(d.perfil || 'Aparelho')} ${isMe ? '(Este celular)' : ''}</strong>
                  <div style="font-size:11px; color:var(--text-muted);">
                    ${escapeHTML(platLabel)} · Token: ${escapeHTML(String(d.token).slice(0, 14))}…
                  </div>
                </div>
                <span class="week-badge-stars" style="background:var(--primary-soft); border-color:var(--primary-border); color:var(--primary-dark);">✅ Ativo</span>
              </div>
            `;
          }).join('')
        : '<p class="hint">Nenhum aparelho registrado com token FCM ainda. Toque em <strong>Ativar neste Aparelho</strong> abaixo.</p>';

      const gatilhosHTML = PUSH_GATILHOS_META.map(g => {
        const active = Boolean(gatilhos[g.key]);
        return `
          <div class="check-item" style="align-items:flex-start; gap:10px; padding:10px 0;" onclick="togglePushGatilho('${g.key}')">
            <div style="flex:1; min-width:0;">
              <strong style="font-size:13px; display:block;">${escapeHTML(g.label)}</strong>
              <small style="font-size:11px; color:var(--text-muted); display:block; margin-top:2px;">${escapeHTML(g.desc)}</small>
              <span class="valor-pill" style="margin-left:0; margin-top:4px; display:inline-block;">Destino: ${escapeHTML(g.target)}</span>
            </div>
            <button type="button" class="btn-mini ${active ? '' : 'export'}" style="flex-shrink:0;">
              ${active ? '🔔 Ativo' : '🔕 Mudo'}
            </button>
          </div>
        `;
      }).join('');

      openSheet('🔔 Notificações Push (FCM) & Gatilhos', `
        <div class="bridge-summary-card" style="margin-bottom:12px;">
          <div>
            <strong>${hasToken ? '✅ Este aparelho está pronto para Push' : '⚠️ Aparelho ainda não registrado no FCM'}</strong>
            <small>${hasToken
              ? `Perfil vinculado: ${escapeHTML(myEntry.perfil)} · ${allDevices.length} ${allDevices.length === 1 ? 'aparelho conectado' : 'aparelhos conectados'}`
              : 'Ative para receber alertas mesmo com o aplicativo fechado'}</small>
          </div>
          <span style="font-size:20px;">📲</span>
        </div>

        <div class="row-buttons" style="margin-bottom:14px;">
          <button type="button" class="btn-primary" style="flex:1;" onclick="initPushNotifications(true).then(() => ativarLembretesLocais(false)).then(() => openModalNotificacoesPush())">
            ${hasToken ? '🔄 Renovar Token FCM' : '🔔 Ativar neste Aparelho'}
          </button>
          ${hasToken ? `<button type="button" class="btn-secondary" onclick="removeCurrentDeviceFcmToken().then(() => { showToast('Push desativado neste aparelho.'); openModalNotificacoesPush(); })">Desativar</button>` : ''}
        </div>

        <span class="sub-title">📱 Aparelhos Conectados (${allDevices.length})</span>
        <div style="margin-bottom:14px;">${devicesHTML}</div>

        <hr class="divider" />
        <span class="sub-title">⏰ Lembretes no horário exato</span>
        <p class="hint">Avisos feitos pelo próprio celular, mesmo sem internet: hora de cada remédio, compromissos da agenda (30 min antes) e vacinas (véspera às 9h).</p>
        <div class="bridge-summary-card" style="margin-bottom:10px;">
          <div><small id="lembretes-status">Verificando…</small></div>
        </div>
        <button type="button" class="btn-primary" style="width:100%; margin-bottom:14px;" onclick="ativarLembretesLocais(true).then(() => openModalNotificacoesPush())">⏰ Ativar lembretes neste aparelho</button>

        <hr class="divider" />
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
          <span class="sub-title" style="margin:0;">⚡ Gatilhos Automáticos (${PUSH_GATILHOS_META.length})</span>
          <button type="button" class="btn-mini export" onclick="sendTestPushTrigger()">📨 Testar Envio</button>
        </div>
        <p class="hint">Escolha quais eventos da família disparam notificações push automaticamente:</p>
        <div>${gatilhosHTML}</div>
      `, null, 'Fechar');
      setTimeout(() => { if (typeof lembretesAtualizarStatus === 'function') lembretesAtualizarStatus(); }, 120);
    }
