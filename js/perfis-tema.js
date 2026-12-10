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
    // 7. CONTROLE DE PERFIS & SENHAS INDIVIDUAIS
    // ============================================================================
    let pendingAdultTarget = null;
    let modalSelectedWho = 'Paulo';

    function getActiveAdultUser() {
      return sessionStorage.getItem('familia_alves_session_profile') || localStorage.getItem('familia_alves_last_adult') || 'Paulo';
    }

    function initProfile() {
      checkDailyReset();
      const params = new URLSearchParams(window.location.search);
      const urlModo = params.get('modo');

      if (urlModo === 'apoio') { selectPublicProfile('Apoio'); return; }
      if (urlModo === 'duda') { selectPublicProfile('Duda'); return; }

      const activeSessionProfile = sessionStorage.getItem('familia_alves_session_profile');
      if (activeSessionProfile === 'Paulo' || activeSessionProfile === 'Isabela') {
        applyProfileView(activeSessionProfile);
        renderAll();
        return;
      }

      const lockedPublicMode = localStorage.getItem('familia_alves_public_mode');
      if (lockedPublicMode === 'Duda' || lockedPublicMode === 'Apoio') {
        applyProfileView(lockedPublicMode);
        renderAll();
        return;
      }

      document.getElementById('profile-gate').classList.remove('hidden');
      renderAll();
    }

    function selectPinWho(who) {
      modalSelectedWho = who;
      document.getElementById('pin-who-paulo').classList.toggle('selected', who === 'Paulo');
      document.getElementById('pin-who-isabela').classList.toggle('selected', who === 'Isabela');
      document.getElementById('pin-modal-title').textContent = `Acesso · ${who}`;
      document.getElementById('pin-input').focus();
    }

    function requestAdultProfile(profile) {
      pendingAdultTarget = profile;
      modalSelectedWho = profile;
      document.getElementById('pin-who-selector').classList.add('hidden');
      document.getElementById('pin-modal-title').textContent = `Acesso · ${profile}`;
      document.getElementById('pin-modal-subtitle').textContent = `Digite a senha individual de ${profile} (4 dígitos)`;
      openPinModal();
    }

    function selectPublicProfile(profile) {
      sessionStorage.removeItem('familia_alves_session_profile');
      localStorage.setItem('familia_alves_public_mode', profile);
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

    function openPinModal() {
      if (!pendingAdultTarget) {
        const defaultWho = localStorage.getItem('familia_alves_last_adult') || 'Paulo';
        document.getElementById('pin-who-selector').classList.remove('hidden');
        selectPinWho(defaultWho);
        document.getElementById('pin-modal-subtitle').textContent = 'Selecione seu perfil e digite sua senha de 4 dígitos';
      }
      document.getElementById('pin-input').value = '';
      document.getElementById('pin-modal').classList.remove('hidden');
      setTimeout(() => document.getElementById('pin-input').focus(), 100);
    }

    function closePinModal() {
      pendingAdultTarget = null;
      document.getElementById('pin-who-selector').classList.add('hidden');
      document.getElementById('pin-modal').classList.add('hidden');
    }

    function verifyPin() {
      const entered = document.getElementById('pin-input').value;
      const targetProfile = pendingAdultTarget || modalSelectedWho || 'Paulo';
      const pins = normalizePins(appState);
      const validPin = String(pins[targetProfile] || "1234");

      if (entered === validPin) {
        closePinModal();
        localStorage.removeItem('familia_alves_public_mode');
        localStorage.setItem('familia_alves_last_adult', targetProfile);
        sessionStorage.setItem('familia_alves_session_profile', targetProfile);
        document.getElementById('profile-gate').classList.add('hidden');
        applyProfileView(targetProfile);
        renderAll();
      } else {
        showToast(`Senha de ${targetProfile} incorreta!`, true);
        document.getElementById('pin-input').value = '';
      }
    }
