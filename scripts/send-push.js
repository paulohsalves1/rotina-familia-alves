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

      // Remove tokens mortos do cadastro
      const dead = [];
      res.responses.forEach((r, i) => {
        if (!r.success && r.error && DEAD_TOKEN_CODES.includes(r.error.code)) dead.push(tokens[i]);
      });
      if (dead.length) {
        const tokSnap = await root.child('fcmTokens').once('value');
        const all = tokSnap.val() || {};
        for (const [deviceId, entry] of Object.entries(all)) {
          if (entry && dead.includes(entry.token)) await root.child('fcmTokens').child(deviceId).remove();
        }
      }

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

  console.log(`Fim. enviados=${sent} ignorados=${skipped} limpos=${removed}`);
  await admin.app().delete();
}

main().catch(err => { console.error(err); process.exit(1); });
