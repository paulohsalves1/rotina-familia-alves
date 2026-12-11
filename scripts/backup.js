// Backup diário dos dados da família.
// Copia /familia_alves para /familia_alves_servidor/backups/AAAA-MM-DD (fora da área que o app lê e grava,
// então o app nunca sobrescreve os backups). Guarda os últimos 21 dias. Rodado pelo GitHub Actions
// (.github/workflows/backup.yml). Tokens de notificação e fila de push NÃO entram no backup.
const admin = require('firebase-admin');

const DATABASE_URL = 'https://rotina-familia-alves-default-rtdb.firebaseio.com';
const ROOT = 'familia_alves';
const SERVER_ROOT = 'familia_alves_servidor';
const RETENCAO_DIAS = 21;
const EXCLUIR = ['fcmTokens', 'notificacoesFila'];

function hojeBRT(agora = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(agora);
}

// Dados que valem como backup: ignora segredos e recusa estado vazio/suspeito
function prepararDados(bruto) {
  if (!bruto || typeof bruto !== 'object') throw new Error('Banco vazio: backup NÃO gravado (os backups anteriores foram mantidos).');
  const dados = {};
  Object.keys(bruto).forEach(k => { if (!EXCLUIR.includes(k)) dados[k] = bruto[k]; });
  if (Object.keys(dados).length < 3) throw new Error('Poucos dados no banco (' + Object.keys(dados).length + ' chaves): backup NÃO gravado.');
  return dados;
}

// Quais dias apagar: mantém os RETENCAO_DIAS mais recentes (chaves AAAA-MM-DD)
function diasParaApagar(chaves, retencao = RETENCAO_DIAS) {
  return chaves.filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort().reverse().slice(retencao);
}

async function main() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new Error('Secret FIREBASE_SERVICE_ACCOUNT não definido.');
  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)), databaseURL: DATABASE_URL });
  const db = admin.database();

  const dados = prepararDados((await db.ref(ROOT).once('value')).val());
  const bytes = Buffer.byteLength(JSON.stringify(dados));
  const dia = hojeBRT();
  const srv = db.ref(SERVER_ROOT);

  // Alerta se o banco encolheu muito desde o último backup (sinal de perda de dados)
  const indice = (await srv.child('backupsIndex').once('value')).val() || {};
  const anteriores = Object.keys(indice).filter(k => k !== dia && /^\d{4}-/.test(k)).sort();
  let alerta = '';
  if (anteriores.length) {
    const ult = indice[anteriores[anteriores.length - 1]];
    if (ult && ult.bytes && bytes < ult.bytes * 0.5) {
      alerta = `ATENÇÃO: o banco tem ${bytes} bytes, menos da metade do último backup (${ult.bytes}).`;
      console.warn('⚠️ ' + alerta);
    }
  }

  await srv.child('backups').child(dia).set({ criadoEm: new Date().toISOString(), bytes, dados });
  await srv.child('backupsIndex').child(dia).set({ criadoEm: new Date().toISOString(), bytes, chaves: Object.keys(dados).length });
  console.log(`✅ Backup ${dia}: ${Object.keys(dados).length} áreas, ${bytes} bytes.`);

  const apagar = diasParaApagar(Object.keys({ ...indice, [dia]: 1 }));
  for (const k of apagar) {
    await srv.child('backups').child(k).remove();
    await srv.child('backupsIndex').child(k).remove();
  }
  if (apagar.length) console.log(`🧹 Backups antigos removidos: ${apagar.join(', ')}`);
  if (alerta) throw new Error(alerta + ' O backup foi gravado, mas confira se houve perda de dados.');
}

module.exports = { prepararDados, diasParaApagar, hojeBRT, EXCLUIR };
if (require.main === module) main().then(() => process.exit(0)).catch(e => { console.error('❌', e.message); process.exit(1); });
