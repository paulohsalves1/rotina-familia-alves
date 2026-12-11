// Lista ou restaura backups. Rodado manualmente em Actions → "Restaurar backup" (restore-backup.yml).
//  - BACKUP_DATE vazio ou "listar": só mostra os backups disponíveis.
//  - BACKUP_DATE = AAAA-MM-DD e CONFIRMAR = RESTAURAR: restaura aquele dia.
// Antes de restaurar, salva uma cópia do estado atual ("pre-restauracao-...") para poder desfazer.
const admin = require('firebase-admin');

const DATABASE_URL = 'https://rotina-familia-alves-default-rtdb.firebaseio.com';
const ROOT = 'familia_alves';
const SERVER_ROOT = 'familia_alves_servidor';
const PROTEGIDOS = ['fcmTokens', 'notificacoesFila']; // nunca vêm do backup e nunca são apagados

// Monta a atualização atômica: tudo que está no backup volta; o que sobrou no banco (e não é protegido) sai
function montarAtualizacao(atual, backup) {
  const upd = {};
  Object.keys(backup).forEach(k => { if (!PROTEGIDOS.includes(k)) upd[k] = backup[k]; });
  Object.keys(atual || {}).forEach(k => { if (!PROTEGIDOS.includes(k) && !(k in upd)) upd[k] = null; });
  return upd;
}

async function main() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new Error('Secret FIREBASE_SERVICE_ACCOUNT não definido.');
  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)), databaseURL: DATABASE_URL });
  const db = admin.database();
  const srv = db.ref(SERVER_ROOT);
  const dia = String(process.env.BACKUP_DATE || '').trim();

  if (!dia || dia.toLowerCase() === 'listar') {
    const indice = (await srv.child('backupsIndex').once('value')).val() || {};
    const chaves = Object.keys(indice).sort().reverse();
    console.log(chaves.length ? 'Backups disponíveis (mais recente primeiro):' : 'Nenhum backup encontrado.');
    chaves.forEach(k => console.log(`  ${k}  ·  ${indice[k].chaves || '?'} áreas  ·  ${indice[k].bytes || '?'} bytes`));
    return;
  }
  if (!/^(\d{4}-\d{2}-\d{2}|pre-restauracao-\d+)$/.test(dia)) throw new Error('Data inválida. Use AAAA-MM-DD (ex.: 2026-12-09).');
  if (process.env.CONFIRMAR !== 'RESTAURAR') throw new Error('Para restaurar, escreva RESTAURAR no campo de confirmação.');

  const backup = (await srv.child('backups').child(dia).once('value')).val();
  if (!backup || !backup.dados) throw new Error('Backup "' + dia + '" não encontrado. Rode com "listar" para ver as datas.');

  const atual = (await db.ref(ROOT).once('value')).val() || {};
  const seguranca = 'pre-restauracao-' + Date.now();
  const copia = {};
  Object.keys(atual).forEach(k => { if (!PROTEGIDOS.includes(k)) copia[k] = atual[k]; });
  const bytes = Buffer.byteLength(JSON.stringify(copia));
  await srv.child('backups').child(seguranca).set({ criadoEm: new Date().toISOString(), bytes, dados: copia });
  await srv.child('backupsIndex').child(seguranca).set({ criadoEm: new Date().toISOString(), bytes, chaves: Object.keys(copia).length });
  console.log('🛟 Estado atual guardado como "' + seguranca + '" (use esse nome para desfazer a restauração).');

  await db.ref(ROOT).update(montarAtualizacao(atual, backup.dados));
  console.log('✅ Backup "' + dia + '" restaurado. Abra o app nos celulares para ver os dados voltando.');
}

module.exports = { montarAtualizacao };
if (require.main === module) main().then(() => process.exit(0)).catch(e => { console.error('❌', e.message); process.exit(1); });
