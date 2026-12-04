// Lê a fila /familia_alves/notificacoesFila e envia os itens pendentes via FCM.
// Rodado a cada 5 min pelo GitHub Actions (.github/workflows/send-push.yml).
const admin = require('firebase-admin');

const DATABASE_URL = 'https://rotina-familia-alves-default-rtdb.firebaseio.com';
const ROOT = 'familia_alves';
const MAX_AGE_MS = 24 * 60 * 60 * 1000;          // pendentes com mais de 24h expiram
const CLEANUP_AGE_MS = 7 * 24 * 60 * 60 * 1000;  // itens já tratados somem após 7 dias
const DEAD_TOKEN_CODES = [
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
  'messaging/invalid-argument'
];

const SERVER_ROOT = 'familia_alves_servidor';         // fora de /familia_alves para o app não sobrescrever
const ATRASO_MIN_MS = 20 * 60 * 1000;                 // só avisa após 20 min de atraso
const ATRASO_MAX_MS = 3 * 60 * 60 * 1000;             // e deixa de avisar após 3 h
const FLAGS_MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;

async function removerTokensMortos(root, tokens, res) {
  const dead = [];
  res.responses.forEach((r, i) => {
    if (!r.success && r.error && DEAD_TOKEN_CODES.includes(r.error.code)) dead.push(tokens[i]);
  });
  if (!dead.length) return;
  const tokSnap = await root.child('fcmTokens').once('value');
  const all = tokSnap.val() || {};
  for (const [deviceId, entry] of Object.entries(all)) {
    if (entry && dead.includes(entry.token)) await root.child('fcmTokens').child(deviceId).remove();
  }
}

// Avisa Pais e Rede de Apoio quando uma dose de remédio passou 20 min do horário sem registro.
// Usa o estado real do banco, então não gera alarme falso se outro celular já registrou a dose.
async function alertarDosesAtrasadas(root) {
  const now = Date.now();
  const gatilho = (await root.child('pushConfig/gatilhos/remedioAtrasado').once('value')).val();
  if (gatilho === false) return 0;

  const remedios = Object.values((await root.child('saude/remedios').once('value')).val() || {}).filter(Boolean);
  if (!remedios.length) return 0;

  const flagsRef = admin.database().ref(SERVER_ROOT).child('lembretesEnviados');
  const flags = (await flagsRef.once('value')).val() || {};
  for (const [k, v] of Object.entries(flags)) {
    if (now - ((v && v.enviadoEm) || 0) > FLAGS_MAX_AGE_MS) { await flagsRef.child(k).remove(); delete flags[k]; }
  }

  const todos = Object.values((await root.child('fcmTokens').once('value')).val() || {});
  const tokens = [...new Set(todos
    .filter(t => t && t.token && t.ativo !== false && t.perfil !== 'Duda')
    .map(t => t.token))];
  if (!tokens.length) return 0;

  let enviados = 0;
  for (const rem of remedios) {
    if (!rem.ultimaDoseTimestamp) continue;
    const nextTs = rem.ultimaDoseTimestamp + (Number(rem.intervaloHoras) || 8) * 3600000;
    const atraso = now - nextTs;
    if (atraso < ATRASO_MIN_MS || atraso > ATRASO_MAX_MS) continue;
    const flagKey = `rem_${rem.id}_${nextTs}`;
    if (flags[flagKey]) continue;

    const hora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })
      .format(new Date(nextTs));
    const res = await admin.messaging().sendEachForMulticast({
      tokens,
      notification: { title: `⏰ Dose atrasada · ${rem.nome || 'Remédio'}`, body: `Prevista para ${hora} e ainda não registrada.` },
      data: { tab: 'saude', triggerKey: 'remedioAtrasado' },
      android: { priority: 'high' }
    });
    await removerTokensMortos(root, tokens, res);
    await flagsRef.child(flagKey).set({ enviadoEm: Date.now(), ok: res.successCount, falhas: res.failureCount });
    enviados++;
    console.log(`⏰ dose atrasada ${rem.nome} (prevista ${hora}): ${res.successCount} ok, ${res.failureCount} falhas`);
  }
  return enviados;
}

async function main() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new Error('Secret FIREBASE_SERVICE_ACCOUNT não definido.');
  admin.initializeApp({
    credential: admin.credential.cert(JSON.parse(raw)),
    databaseURL: DATABASE_URL
  });

  const root = admin.database().ref(ROOT);
  const queueRef = root.child('notificacoesFila');
  const snap = await queueRef.once('value');
  const queue = snap.val() || {};
  const now = Date.now();
  const pendentes = Object.values(queue).filter(i => i && i.status === 'pending').length;
  console.log(`Fila: ${Object.keys(queue).length} itens, ${pendentes} pendentes.`);
  let sent = 0, skipped = 0, removed = 0;

  for (const [id, item] of Object.entries(queue)) {
    if (!item || typeof item !== 'object') continue;

    // Limpeza de itens antigos já tratados
    if (item.status !== 'pending') {
      const ref = item.sentAt || item.createdAt || 0;
      if (item.status !== 'sending' && ref && now - ref > CLEANUP_AGE_MS) {
        await queueRef.child(id).remove();
        removed++;
      }
      continue;
    }

    // Expira pendentes muito antigos (ex.: fila acumulada)
    if (item.createdAt && now - item.createdAt > MAX_AGE_MS) {
      await queueRef.child(id).update({ status: 'expired', sentAt: now });
      skipped++;
      continue;
    }

    // "Reserva" o item para evitar envio duplicado se duas execuções se sobrepuserem
    // Obs.: na 1ª chamada a transação recebe null (valor ainda não carregado); o Firebase
    // então revalida com o valor real e chama a função de novo. Por isso null também segue adiante.
    const claim = await queueRef.child(id).child('status').transaction(cur => (cur === 'pending' || cur === null ? 'sending' : undefined));
    if (!claim.committed) {
      console.log(`↷ ${id}: já reservado por outra execução, pulando.`);
      continue;
    }

    const tokens = [...new Set((item.targetTokens || []).filter(t => typeof t === 'string' && t))];
    if (!tokens.length) {
      await queueRef.child(id).update({ status: 'no_targets', sentAt: now });
      skipped++;
      continue;
    }

    try {
      const res = await admin.messaging().sendEachForMulticast({
        tokens,
        notification: { title: item.title || 'Família Alves', body: item.body || '' },
        data: { tab: String(item.tab || 'hoje'), triggerKey: String(item.triggerKey || '') },
        android: { priority: 'high' }
      });

      await removerTokensMortos(root, tokens, res);

      await queueRef.child(id).update({
        status: res.successCount > 0 ? 'sent' : 'failed',
        sentAt: Date.now(),
        successCount: res.successCount,
        failureCount: res.failureCount
      });
      sent++;
      console.log(`✔ ${id} (${item.triggerKey}): ${res.successCount} ok, ${res.failureCount} falhas`);
    } catch (err) {
      console.error(`✘ ${id}:`, err.message);
      await queueRef.child(id).update({ status: 'pending' }); // tenta de novo na próxima rodada
    }
  }

  const atrasos = await alertarDosesAtrasadas(root);
  console.log(`Fim. enviados=${sent} ignorados=${skipped} limpos=${removed} dosesAtrasadas=${atrasos}`);
  await admin.app().delete();
}

main().catch(err => { console.error(err); process.exit(1); });
