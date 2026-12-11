// [js/backup-app.js] Exportar backup dos dados em arquivo JSON, direto do app (novo na V3.70)
// O backup automático diário roda no servidor (GitHub Actions). Este botão é a cópia que fica com você.

let backupTextoAtual = '';
let backupNomeAtual = '';

function montarBackupTexto() {
  const dados = JSON.parse(JSON.stringify(appState));
  delete dados.fcmTokens;        // tokens de notificação são segredos de cada aparelho
  delete dados.notificacoesFila;
  const payload = { app: 'Família Alves', versao: APP_VERSION_LABEL, exportadoEm: new Date().toISOString(), dados };
  return JSON.stringify(payload, null, 2);
}

function openModalBackup() {
  backupTextoAtual = montarBackupTexto();
  backupNomeAtual = 'backup-familia-alves-' + getTodayISO() + '.json';
  const kb = Math.max(1, Math.round(backupTextoAtual.length / 1024));
  openSheet('Backup dos dados 💾', `
    <p class="hint">Gera uma cópia de todos os dados da família (${kb} KB). Além desta, o servidor guarda uma cópia automática por dia, por 21 dias.</p>
    <div class="row-buttons" style="margin-bottom:10px;">
      <button type="button" class="btn-primary" style="flex:1;" onclick="compartilharBackup()">📤 Salvar / compartilhar arquivo</button>
    </div>
    <div class="row-buttons">
      <button type="button" class="btn-secondary" style="flex:1;" onclick="copiarBackup()">📋 Copiar conteúdo</button>
    </div>
    <p class="hint" style="margin-top:10px;">Guarde o arquivo em um lugar seguro: ele contém dados de saúde e finanças da família.</p>
  `, null, 'Fechar');
}

async function compartilharBackup() {
  try {
    const file = new File([backupTextoAtual], backupNomeAtual, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: backupNomeAtual });
      showToast('Backup compartilhado.');
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }
  try {
    const url = URL.createObjectURL(new Blob([backupTextoAtual], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = backupNomeAtual;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    showToast('Download iniciado. Se nada baixar, use "Copiar conteúdo".');
  } catch (e) {
    showToast('Não foi possível gerar o arquivo. Use "Copiar conteúdo".', true);
  }
}

async function copiarBackup() {
  try {
    await navigator.clipboard.writeText(backupTextoAtual);
    showToast('Backup copiado! Cole em um arquivo ou mensagem para guardar.');
  } catch (e) {
    showToast('Não foi possível copiar neste aparelho.', true);
  }
}
