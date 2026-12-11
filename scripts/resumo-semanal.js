// Resumo semanal da Duda, enviado por push aos pais todo domingo à noite.
// Usa as mesmas regras do app (js/engajamento.js). Rodado pelo GitHub Actions (resumo-semanal.yml).
const admin = require('firebase-admin');
const eng = require('../js/engajamento.js');

const DATABASE_URL = 'https://rotina-familia-alves-default-rtdb.firebaseio.com';
const ROOT = 'familia_alves';
const SERVER_ROOT = 'familia_alves_servidor';
const PERFIS_DESTINO = ['Paulo', 'Isabela'];
const DEAD_TOKEN_CODES = ['messaging/registration-token-not-registered', 'messaging/invalid-registration-token', 'messaging/invalid-argument'];

// Data/dia da semana/hora no fuso de São Paulo
function agoraBRT(agora = new Date()) {
  const p = {};
  new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: '2-digit', hour12: false })
    .formatToParts(agora).forEach(x => { p[x.type] = x.value; });
  return { iso: `${p.year}-${p.month}-${p.day}`, dia: p.weekday, hora: Number(p.hour) % 24 };
}

// Semana a resumir: domingo a partir das 19h (semana que termina hoje) ou segunda até 12h (semana passada).
// Fora da janela devolve null, a não ser que "forcar" (teste manual): aí usa a semana atual.
function janelaSemana(agora, forcar) {
  const a = agoraBRT(agora);
  if (a.dia === 'Sun' && a.hora >= 19) return { segunda: eng.engMondayOf(a.iso), hoje: a.iso };
  if (a.dia === 'Mon' && a.hora < 12) return { segunda: eng.engAddDays(eng.engMondayOf(a.iso), -7), hoje: a.iso };
  if (forcar) return { segunda: eng.engMondayOf(a.iso), hoje: a.iso };
  return null;
}

function montarMensagem(r) {
  const partes = [`${r.done}/${r.total} missões (${r.pct}%)`];
  if (r.diasPerfeitos) partes.push(`${r.diasPerfeitos} ${r.diasPerfeitos === 1 ? 'dia perfeito' : 'dias perfeitos'}`);
  partes.push(`🔥 ${r.sequenciaAtual} ${r.sequenciaAtual === 1 ? 'dia seguido' : 'dias seguidos'}`);
  if (r.bonusLiquido) partes.push(`${r.bonusLiquido > 0 ? '+' : ''}${r.bonusLiquido} ⭐ em bônus/penalidades`);
  partes.push(`saldo ${r.saldoEstrelas} ⭐`);
  if (r.desejosPendentes) partes.push(`${r.desejosPendentes} ${r.desejosPendentes === 1 ? 'desejo aguardando' : 'desejos aguardando'} resposta`);
  return { title: '📊 Resumo da semana · Duda', body: partes.join(' · ') };
}

const lista = v => (Array.isArray(v) ? v.filter(x => x != null) : (v && typeof v === 'object' ? Object.values(v).filter(x => x != null) : []));

function normalizarEstado(bruto) {
  const hist = {};
  Object.entries(bruto.missoesHistorico || {}).forEach(([d, v]) => { hist[d] = lista(v); });
  return {
    missoes: lista(bruto.missoes), missoesHistorico: hist, historicoEstrelas: lista(bruto.historicoEstrelas),
    desejos: lista(bruto.desejos), estrelasTotais: Number(bruto.estrelasTotais) || 0
  };
}

async function main() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new Error('Secret FIREBASE_SERVICE_ACCOUNT não definido.');
  const forcar = process.env.FORCAR === 'true';
  const janela = janelaSemana(new Date(), forcar);
  if (!janela) { console.log('Fora da janela de envio (domingo ≥19h ou segunda <12h, horário de Brasília). Nada a fazer.'); return; }

  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)), databaseURL: DATABASE_URL });
  const root = admin.database().ref(ROOT);
  const flagRef = admin.database().ref(SERVER_ROOT).child('resumosEnviados').child(janela.segunda);

  if ((await root.child('pushConfig/gatilhos/resumoSemanal').once('value')).val() === false) { console.log('Gatilho desligado nas configurações. Nada a fazer.'); return; }
  if (!forcar && (await flagRef.once('value')).val()) { console.log('Resumo da semana de ' + janela.segunda + ' já foi enviado.'); return; }

  const bruto = {};
  for (const k of ['missoes', 'missoesHistorico', 'historicoEstrelas', 'desejos', 'estrelasTotais']) bruto[k] = (await root.child(k).once('value')).val();
  const resumo = eng.engResumoSemana(normalizarEstado(bruto), janela.segunda, janela.hoje);
  if (!resumo.total) { console.log('Sem missões previstas na semana. Nada a enviar.'); return; }
  const msg = montarMensagem(resumo);
  console.log('Resumo:', JSON.stringify(resumo), '\n' + msg.title + ' | ' + msg.body);

  const todos = (await root.child('fcmTokens').once('value')).val() || {};
  const tokens = [...new Set(Object.values(todos).filter(t => t && t.token && t.ativo !== false && PERFIS_DESTINO.includes(t.perfil)).map(t => t.token))];
  if (!tokens.length) { console.log('Nenhum aparelho de Paulo/Isabela com push ativo.'); return; }

  const res = await admin.messaging().sendEachForMulticast({
    tokens, notification: msg, data: { tab: 'duda-admin', triggerKey: 'resumoSemanal' }, android: { priority: 'high' }
  });
  const mortos = [];
  res.responses.forEach((r, i) => { if (!r.success && r.error && DEAD_TOKEN_CODES.includes(r.error.code)) mortos.push(tokens[i]); });
  for (const [id, e] of Object.entries(todos)) if (e && mortos.includes(e.token)) await root.child('fcmTokens').child(id).remove();
  if (!forcar) await flagRef.set({ enviadoEm: Date.now(), ok: res.successCount, falhas: res.failureCount });
  console.log(`📊 Resumo enviado: ${res.successCount} ok, ${res.failureCount} falhas.`);
}

module.exports = { agoraBRT, janelaSemana, montarMensagem, normalizarEstado };
if (require.main === module) main().then(() => process.exit(0)).catch(e => { console.error('❌', e.message); process.exit(1); });
