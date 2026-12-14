// [js/configuracoes.js] Menu de configurações, integrantes e segurança (separado do index.html na V3.68)
    // ============================================================================
    // 8. MENU DE CONFIGURAÇÕES, ABASTECIMENTO, INTEGRANTES & SEGURANÇA
    // ============================================================================
    function openSettingsMenu() {
      const currentUser = getActiveAdultUser();
      const isDark = document.body.classList.contains('dark-mode');

      const integrantesRows = (appState.integrantes || []).map(m => `
        <div class="week-history-row" style="margin-bottom:6px;">
          <span style="display:inline-flex; align-items:center; gap:7px;">
            <span style="width:10px; height:10px; border-radius:50%; background:${escapeHTML(m.cor)}; display:inline-block;"></span>
            <strong>${escapeHTML(m.emoji)} ${escapeHTML(m.nome)}</strong>
          </span>
          ${m.fixo
            ? `<small style="color:var(--text-muted); font-weight:700;">Principal</small>`
            : `<span class="act-icon" title="Remover integrante" onclick="deleteIntegrante('${escapeJSArg(m.id)}')">🗑️</span>`}
        </div>
      `).join('');

      openSheet('Configurações & Família ⚙️', `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
          <span class="sub-title" style="margin:0;">👨‍👩‍👧 Integrantes & Lançamentos</span>
          <button type="button" class="btn-mini" onclick="openModalNovoIntegrante()">+ Integrante</button>
        </div>
        <p class="hint">Quem aparece nos filtros da agenda e nos compromissos individuais:</p>
        <div style="margin-bottom:14px;">${integrantesRows}</div>

        <hr class="divider" />
        <span class="sub-title">💸 Ponte App de Finanças</span>
        <p class="hint">Sala <strong>${escapeHTML(FINANCAS_BRIDGE_CONFIG.roomCode)}</strong> (Finanças Paulo & Isabela). Você pode enviar gastos direto das Despesas, Pendências, Mercado, Saúde ou Abastecimento.</p>
        <p class="hint" id="financas-login-status">Verificando login no Finanças...</p>
        <div class="row-buttons" style="margin-bottom:14px;">
          <button type="button" class="btn-secondary" style="flex:1;" onclick="openFinancasBridgeModal({ descricao: '', valor: 0 })">💸 Novo Lançamento no Finanças</button>
        </div>

        <hr class="divider" />
        <span class="sub-title">🔔 Notificações Push & Gatilhos</span>
        <p class="hint">Gerencie os tokens FCM deste celular e os alertas automáticos da família.</p>
        <div class="row-buttons" style="margin-bottom:14px;">
          <button type="button" class="btn-secondary" style="flex:1;" onclick="openModalNotificacoesPush()">🔔 Configurar Push & Gatilhos</button>
        </div>

        <hr class="divider" />
        <span class="sub-title">🕘 Atividade & Backup</span>
        <p class="hint">Veja quem mudou o quê no app e guarde uma cópia dos dados da família.</p>
        <div class="row-buttons" style="margin-bottom:14px;">
          <button type="button" class="btn-secondary" style="flex:1;" onclick="openModalAtividade()">🕘 Atividade recente</button>
          <button type="button" class="btn-secondary" style="flex:1;" onclick="openModalBackup()">💾 Exportar backup</button>
        </div>

        <hr class="divider" />
        <span class="sub-title">🎨 Aparência & Aplicativo</span>
        <div class="row-buttons" style="margin-bottom:14px;">
          <button type="button" class="btn-secondary" style="flex:1;" onclick="toggleThemeMode(); openSettingsMenu();">${isDark ? '☀️ Modo Claro' : '🌙 Modo Escuro'}</button>
          <button type="button" class="btn-secondary" style="flex:1;" onclick="triggerInstallApp()">📲 Instalar App</button>
        </div>

        <hr class="divider" />
        <span class="sub-title">🔐 Perfil & Segurança (${escapeHTML(currentUser)})</span>
        <p class="hint">Acesso com o mesmo e-mail e senha do Finanças.</p>
        <div class="row-buttons">
          <button type="button" class="btn-secondary" onclick="sairDaConta()">🚪 Sair da conta</button>
          <button type="button" class="btn-secondary" onclick="switchAdultProfile('Paulo')">🧔🏾 Paulo</button>
          <button type="button" class="btn-secondary" onclick="switchAdultProfile('Isabela')">👩 Isabela</button>
          <button type="button" class="btn-secondary" onclick="enterApoioMode()">👵 Apoio</button>
          <button type="button" class="btn-secondary" onclick="lockApp()">🔒 Bloquear</button>
        </div>
        <div id="settings-version-badge" class="version-badge-settings">Versão do Código: ${escapeHTML(APP_VERSION_LABEL)}</div>
        <div class="row-buttons" style="margin-top:8px;">
          <button type="button" class="btn-secondary" style="flex:1;" onclick="verificarNovaVersao(true)">🔄 Verificar atualização</button>
        </div>
      `, null, 'Fechar');
      renderFinancasLoginStatus();
    }
