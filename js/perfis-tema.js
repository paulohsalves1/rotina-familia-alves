// [js/perfis-tema.js] Tema claro/escuro, instalação PWA, perfis e PINs (separado do index.html na V3.68)
    // ============================================================================
    // 6. CONTROLE DE TEMA (CLARO / ESCURO) E INSTALAÇÃO PWA
    // ============================================================================
    let deferredInstallPrompt = null;

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
    });

    function initTheme() {
      const savedTheme = localStorage.getItem('familia_alves_theme');
      const isDark = savedTheme === 'dark';
      document.body.classList.toggle('dark-mode', isDark);
      updateThemeButtons(isDark);
    }

    function toggleThemeMode() {
      const isDark = !document.body.classList.contains('dark-mode');
      document.body.classList.toggle('dark-mode', isDark);
      localStorage.setItem('familia_alves_theme', isDark ? 'dark' : 'light');
      updateThemeButtons(isDark);
    }

    function updateThemeButtons(isDark) {
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) metaTheme.setAttribute('content', isDark ? '#121614' : '#4A7C59');
      document.querySelectorAll('[data-theme-btn]').forEach(btn => {
        const isCompact = !btn.textContent.includes('Modo');
        if (isCompact) {
          btn.textContent = isDark ? '☀️' : '🌙';
        } else {
          btn.textContent = isDark ? '☀️ Modo Claro' : '🌙 Modo Escuro';
        }
      });
    }

    async function triggerInstallApp() {
      if (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true) {
        showToast('O aplicativo já está instalado neste aparelho!');
        return;
      }

      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') {
          showToast('Instalação iniciada! Procure o ícone Família Alves na tela inicial.');
        }
        deferredInstallPrompt = null;
        return;
      }

      const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
      openSheet('Instalar como Aplicativo 📲', `
        <p class="hint">Adicione o <strong>Família Alves</strong> à tela inicial para abrir em tela cheia e sem barra de navegador:</p>
        ${isIOS ? `
          <div class="install-steps-box">
            <strong>No iPhone / iPad (Safari):</strong>
            <ol>
              <li>Toque no ícone <strong>Compartilhar</strong> (quadrado com seta para cima) na barra inferior.</li>
              <li>Role para baixo e toque em <strong>"Adicionar à Tela de Início"</strong>.</li>
              <li>Toque em <strong>Adicionar</strong> no canto superior direito.</li>
            </ol>
          </div>
        ` : `
          <div class="install-steps-box">
            <strong>No Android (Chrome / Edge):</strong>
            <ol>
              <li>Toque no menu <strong>⋮</strong> (três pontinhos) no canto superior direito do navegador.</li>
              <li>Selecione <strong>"Instalar aplicativo"</strong> ou <strong>"Adicionar à tela inicial"</strong>.</li>
              <li>Confirme tocando em <strong>Instalar</strong>.</li>
            </ol>
          </div>
        `}
      `, null, 'Entendi');
    }

    // ============================================================================
    // 7. CONTROLE DE PERFIS & LOGIN (mesma conta do app de Finanças)
    // ============================================================================
    // Resumo (SHA-256) do e-mail de cada responsável, para não expor os endereços no código.
    const PERFIL_EMAIL_HASH = {
      Paulo: 'd1f5d063e0f9b32ae042de3d1befd7b9063d3fa6065a0e19608608f29dd7159d',
      Isabela: 'e758f0e6652b228646cc1025ee9288b666d451bb1330e87b19045ef7416c6b4f'
    };
    // Marcado ao entrar no modo Duda/Apoio: o próximo acesso adulto pede a senha de novo.
    const CHAVE_PEDIR_SENHA = 'familia_alves_pedir_senha';
    let pendingAdultTarget = null;

    function getActiveAdultUser() {
      return sessionStorage.getItem('familia_alves_session_profile') || localStorage.getItem('familia_alves_last_adult') || 'Paulo';
    }

    async function emailPertenceAoPerfil(email, profile) {
      const bytes = new TextEncoder().encode(String(email || '').trim().toLowerCase());
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      const hex = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
      return hex === PERFIL_EMAIL_HASH[profile];
    }

    // true se este aparelho já está logado com a conta do perfil e não precisa digitar a senha
    async function temSessaoDoPerfil(profile) {
      if (localStorage.getItem(CHAVE_PEDIR_SENHA)) return false;
      const user = await waitFinancasUser();
      return !!user && emailPertenceAoPerfil(user.email, profile);
    }

    function enterAdultProfile(profile) {
      localStorage.removeItem('familia_alves_public_mode');
      localStorage.removeItem(CHAVE_PEDIR_SENHA);
      localStorage.setItem('familia_alves_last_adult', profile);
      sessionStorage.setItem('familia_alves_session_profile', profile);
      document.getElementById('profile-gate').classList.add('hidden');
      applyProfileView(profile);
      renderAll();
    }

    async function initProfile() {
      checkDailyReset();
      const params = new URLSearchParams(window.location.search);
      const urlModo = params.get('modo');

      if (urlModo === 'apoio') { selectPublicProfile('Apoio'); return; }
      if (urlModo === 'duda') { selectPublicProfile('Duda'); return; }

      const lockedPublicMode = localStorage.getItem('familia_alves_public_mode');
      const activeSessionProfile = sessionStorage.getItem('familia_alves_session_profile');
      if (!activeSessionProfile && (lockedPublicMode === 'Duda' || lockedPublicMode === 'Apoio')) {
        applyProfileView(lockedPublicMode);
        renderAll();
        return;
      }

      document.getElementById('profile-gate').classList.remove('hidden');
      renderAll();

      // recarregou o app com um perfil aberto: só volta direto se a sessão for da mesma pessoa
      if (activeSessionProfile) {
        if (await temSessaoDoPerfil(activeSessionProfile)) enterAdultProfile(activeSessionProfile);
        else sessionStorage.removeItem('familia_alves_session_profile');
      }
    }

    async function requestAdultProfile(profile) {
      if (await temSessaoDoPerfil(profile)) { enterAdultProfile(profile); return; }
      pendingAdultTarget = profile;
      document.getElementById('login-title').textContent = `Acesso · ${profile}`;
      const email = document.getElementById('login-email-rotina');
      email.value = localStorage.getItem('familia_alves_email_' + profile) || '';
      document.getElementById('login-senha-rotina').value = '';
      document.getElementById('login-erro-rotina').textContent = '';
      document.getElementById('login-modal').classList.remove('hidden');
      setTimeout(() => document.getElementById(email.value ? 'login-senha-rotina' : 'login-email-rotina').focus(), 100);
    }

    function closeLoginModal() {
      pendingAdultTarget = null;
      document.getElementById('login-senha-rotina').value = '';
      document.getElementById('login-modal').classList.add('hidden');
    }

    async function verifyLogin() {
      const profile = pendingAdultTarget;
      const btn = document.getElementById('login-btn-rotina');
      if (!profile || btn.disabled) return;
      const erro = document.getElementById('login-erro-rotina');
      const email = document.getElementById('login-email-rotina').value.trim();
      const senha = document.getElementById('login-senha-rotina').value;
      erro.textContent = '';
      if (!email || !senha) { erro.textContent = 'Informe o e-mail e a senha.'; return; }

      btn.disabled = true;
      btn.textContent = 'Entrando...';
      try {
        if (!(await emailPertenceAoPerfil(email, profile))) {
          erro.textContent = `Este e-mail não é o do perfil ${profile}.`;
          return;
        }
        const auth = getFinancasAuth();
        if (!auth) { erro.textContent = 'Login indisponível. Verifique a internet e reabra o app.'; return; }
        await auth.signInWithEmailAndPassword(email, senha);
        if (pendingAdultTarget !== profile) return; // cancelou enquanto entrava
        localStorage.setItem('familia_alves_email_' + profile, email);
        closeLoginModal();
        enterAdultProfile(profile);
      } catch (err) {
        erro.textContent = err && err.code === 'auth/network-request-failed'
          ? 'Sem conexão. Tente novamente.'
          : 'E-mail ou senha inválidos.';
      } finally {
        btn.disabled = false;
        btn.textContent = 'Entrar';
      }
    }

    // Sai da conta neste aparelho e volta para a tela inicial
    async function sairDaConta() {
      const auth = getFinancasAuth();
      if (auth) await auth.signOut();
      lockApp();
      showToast('Você saiu da conta neste aparelho.');
    }

    function selectPublicProfile(profile) {
      sessionStorage.removeItem('familia_alves_session_profile');
      localStorage.setItem('familia_alves_public_mode', profile);
      localStorage.setItem(CHAVE_PEDIR_SENHA, '1');
      document.getElementById('profile-gate').classList.add('hidden');
      applyProfileView(profile);
      renderAll();
    }

    function applyProfileView(profile) {
      const adultApp = document.getElementById('adult-app');
      const dudaApp = document.getElementById('duda-app');
      const apoioApp = document.getElementById('apoio-app');

      adultApp.classList.add('hidden');
      dudaApp.classList.add('hidden');
      apoioApp.classList.add('hidden');

      if (profile === 'Duda') {
        dudaApp.classList.remove('hidden');
      } else if (profile === 'Apoio') {
        apoioApp.classList.remove('hidden');
      } else {
        adultApp.classList.remove('hidden');
        document.getElementById('current-user-label').textContent = profile;
      }

      if (currentFcmTokenMemory) {
        persistFcmTokenToFirebase(currentFcmTokenMemory, profile);
      } else {
        initPushNotifications(false);
      }
    }

    function enterDudaMode() {
      localStorage.setItem('familia_alves_last_adult', getActiveAdultUser());
      selectPublicProfile('Duda');
    }

    function enterApoioMode() {
      closeSheet();
      localStorage.setItem('familia_alves_last_adult', getActiveAdultUser());
      selectPublicProfile('Apoio');
    }

    function lockApp() {
      closeSheet();
      const current = sessionStorage.getItem('familia_alves_session_profile');
      if (current) localStorage.setItem('familia_alves_last_adult', current);
      sessionStorage.removeItem('familia_alves_session_profile');
      localStorage.removeItem('familia_alves_public_mode');
      document.getElementById('adult-app').classList.add('hidden');
      document.getElementById('duda-app').classList.add('hidden');
      document.getElementById('apoio-app').classList.add('hidden');
      document.getElementById('profile-gate').classList.remove('hidden');
    }

    function switchAdultProfile(name) {
      closeSheet();
      const current = sessionStorage.getItem('familia_alves_session_profile');
      if (current === name) return;
      requestAdultProfile(name);
    }
