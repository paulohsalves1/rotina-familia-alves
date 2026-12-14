// ============================================================================
// LEMBRETES LOCAIS (horário exato) — remédios, agenda e vacinas
// Usa o plugin @capacitor/local-notifications: o próprio Android dispara o aviso
// no horário, sem depender de internet ou do GitHub Actions. Só funciona no APK.
// Depende de funções/estado do script principal (appState, getEventsForDate,
// dateToISO, parseISOToLocalDate, getActiveProfileForPush, showToast, switchTab),
// que são resolvidos apenas em tempo de execução.
// ============================================================================

const LEMBRETES_STORE_KEY = 'familia_alves_lembretes_v1';
const LEMBRETES_CFG = {
  horizonteDias: 7,          // agenda/vacinas agendadas com até 7 dias de antecedência
  agendaAntecedenciaMin: 30, // compromisso: avisa 30 min antes
  vacinaHoraVespera: 9,      // vacina: avisa na véspera às 09:00 e no dia às 08:00
  maxNotificacoes: 60,
  canalId: 'lembretes'
};

let lembretesTimer = null;
let lembretesCanalCriado = false;
let lembretesEmExecucao = false;
let lembretesListenerOk = false;

function getLembretesPlugin() {
  const cap = window.Capacitor;
  if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return null;
  return (cap.Plugins && cap.Plugins.LocalNotifications) || null;
}

// Hash FNV-1a de 31 bits: o Android exige id numérico inteiro para cada notificação
function lembretesHashId(key) {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h & 0x7fffffff) || 1;
}

function lembretesLerStore() {
  try { return JSON.parse(localStorage.getItem(LEMBRETES_STORE_KEY) || '{}'); } catch (e) { return {}; }
}
function lembretesSalvarStore(obj) {
  try { localStorage.setItem(LEMBRETES_STORE_KEY, JSON.stringify(obj)); } catch (e) { /* ignora */ }
}

function lembretesHHMM(ts) {
  const d = new Date(ts);
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

// Monta a lista do que deve estar agendado, a partir do estado atual do app
function lembretesMontarLista() {
  const lista = [];
  const agora = Date.now();
  const perfil = getActiveProfileForPush();
  if (perfil === 'Duda') return lista; // aparelho da Duda não recebe lembretes dos pais

  // 1) Remédios: hora exata da próxima dose (todos os perfis de adultos e Rede de Apoio)
  const remedios = (appState.saude && appState.saude.remedios) || [];
  remedios.forEach(rem => {
    if (!rem || !rem.ultimaDoseTimestamp) return;
    const nextTs = rem.ultimaDoseTimestamp + (Number(rem.intervaloHoras) || 8) * 3600000;
    if (nextTs <= agora) return;
    const quem = rem.responsavelUltima && rem.responsavelUltima !== '-' ? ' (' + rem.responsavelUltima + ')' : '';
    lista.push({
      key: 'rem:' + rem.id + ':' + nextTs,
      at: nextTs,
      title: '💊 Hora do remédio · ' + (rem.nome || 'Duda'),
      body: (rem.dosagem || 'Dose prevista') + ' · última dose às ' + lembretesHHMM(rem.ultimaDoseTimestamp) + quem,
      tab: 'saude'
    });
  });

  if (perfil === 'Apoio') return lista.sort((a, b) => a.at - b.at).slice(0, LEMBRETES_CFG.maxNotificacoes);

  // 2) Agenda: compromissos com horário nos próximos dias (inclui recorrentes)
  for (let i = 0; i < LEMBRETES_CFG.horizonteDias; i++) {
    const dia = new Date();
    dia.setDate(dia.getDate() + i);
    const iso = dateToISO(dia);
    getEventsForDate(iso).forEach(ev => {
      if (!ev.time || !/^\d{1,2}:\d{2}$/.test(ev.time)) return;
      const partes = ev.time.split(':').map(Number);
      const inicio = parseISOToLocalDate(iso);
      inicio.setHours(partes[0], partes[1], 0, 0);
      const at = inicio.getTime() - LEMBRETES_CFG.agendaAntecedenciaMin * 60000;
      if (at <= agora) return;
      lista.push({
        key: 'ag:' + ev.id + ':' + iso + ':' + at,
        at,
        title: '📅 ' + (ev.titulo || 'Compromisso') + ' às ' + ev.time,
        body: 'Começa em ' + LEMBRETES_CFG.agendaAntecedenciaMin + ' min' + (ev.categoria ? ' · ' + ev.categoria : ''),
        tab: 'familia'
      });
    });
  }

  // 3) Vacinas: véspera às 09:00 e no dia às 08:00
  const vacinas = (appState.saude && appState.saude.vacinas) || [];
  vacinas.forEach(v => {
    if (!v || v.status !== 'proxima' || !v.data) return;
    const dia = parseISOToLocalDate(v.data);
    const noDia = new Date(dia); noDia.setHours(8, 0, 0, 0);
    const vespera = new Date(dia); vespera.setDate(vespera.getDate() - 1); vespera.setHours(LEMBRETES_CFG.vacinaHoraVespera, 0, 0, 0);
    [[vespera, 'amanhã'], [noDia, 'hoje']].forEach(par => {
      const at = par[0].getTime();
      if (at <= agora) return;
      lista.push({
        key: 'vac:' + v.id + ':' + at,
        at,
        title: '💉 Vacina ' + par[1] + ' · ' + (v.nome || ''),
        body: 'Lembre de levar a carteirinha de vacinação.',
        tab: 'saude'
      });
    });
  });

  return lista.sort((a, b) => a.at - b.at).slice(0, LEMBRETES_CFG.maxNotificacoes);
}

// Agenda (com pequena espera) a sincronização dos lembretes; é chamada a cada renderAll()
function agendarLembretesLocais(force) {
  if (!getLembretesPlugin()) return;
  if (lembretesTimer) clearTimeout(lembretesTimer);
  lembretesTimer = setTimeout(() => lembretesExecutar(Boolean(force)), force ? 0 : 1500);
}

async function lembretesExecutar(force) {
  if (lembretesEmExecucao) return;
  lembretesEmExecucao = true;
  try {
    const plugin = getLembretesPlugin();
    if (!plugin) return;
    if (typeof appState === 'undefined' || !appState || !appState.saude) return; // estado ainda não carregou

    const perm = await plugin.checkPermissions();
    if (!perm || perm.display !== 'granted') return; // a permissão é pedida em "Ativar lembretes"

    const lista = lembretesMontarLista();
    const assinatura = 'icone-v1' + JSON.stringify(lista.map(i => [i.key, i.at, i.title, i.body]));
    const store = lembretesLerStore();
    if (!force && store.assinatura === assinatura) return; // nada mudou

    if (!lembretesCanalCriado && plugin.createChannel) {
      try {
        await plugin.createChannel({
          id: LEMBRETES_CFG.canalId,
          name: 'Lembretes (remédios, agenda, vacinas)',
          description: 'Avisos no horário exato dos remédios, compromissos e vacinas',
          importance: 5,
          visibility: 1,
          vibration: true
        });
        lembretesCanalCriado = true;
      } catch (e) { console.warn('Canal de lembretes:', e); }
    }

    if (Array.isArray(store.ids) && store.ids.length) {
      await plugin.cancel({ notifications: store.ids.map(id => ({ id })) });
    }
    if (lista.length) {
      await plugin.schedule({
        notifications: lista.map(i => ({
          id: lembretesHashId(i.key),
          title: i.title,
          body: i.body,
          channelId: LEMBRETES_CFG.canalId,
          smallIcon: 'ic_stat_familia',
          largeIcon: 'ic_notif_app',
          iconColor: '#3F6B4C',
          schedule: { at: new Date(i.at), allowWhileIdle: true },
          extra: { tab: i.tab }
        }))
      });
    }
    lembretesSalvarStore({
      assinatura,
      ids: lista.map(i => lembretesHashId(i.key)),
      total: lista.length,
      proximo: lista[0] ? { at: lista[0].at, title: lista[0].title } : null,
      atualizadoEm: Date.now()
    });
  } catch (err) {
    console.warn('Falha ao agendar lembretes locais:', err);
  } finally {
    lembretesEmExecucao = false;
  }
}

// Botão "Ativar lembretes neste aparelho": pede permissões e agenda
async function ativarLembretesLocais(interactive) {
  const plugin = getLembretesPlugin();
  if (!plugin) {
    if (interactive) showToast('Lembretes no horário exato funcionam apenas no APK Android.', true);
    return false;
  }
  try {
    let perm = await plugin.checkPermissions();
    if (!perm || perm.display !== 'granted') perm = await plugin.requestPermissions();
    if (!perm || perm.display !== 'granted') {
      if (interactive) showToast('Permissão de notificações negada. Libere nas configurações do Android.', true);
      return false;
    }
    if (plugin.checkExactNotificationSetting) {
      try {
        const ex = await plugin.checkExactNotificationSetting();
        if (ex && ex.exact_alarm !== 'granted' && interactive) {
          showToast('Permita "Alarmes e lembretes" para o horário ser exato.', false);
          if (plugin.changeExactNotificationSetting) await plugin.changeExactNotificationSetting();
        }
      } catch (e) { /* versões antigas do Android não têm essa configuração */ }
    }
    await lembretesExecutar(true);
    if (interactive) showToast('⏰ Lembretes no horário exato ativados neste aparelho!');
    return true;
  } catch (err) {
    console.warn('Erro ao ativar lembretes locais:', err);
    if (interactive) showToast('Não foi possível ativar os lembretes.', true);
    return false;
  }
}

// Texto de status mostrado no painel de notificações
async function lembretesAtualizarStatus() {
  const el = document.getElementById('lembretes-status');
  if (!el) return;
  const plugin = getLembretesPlugin();
  if (!plugin) { el.textContent = 'Disponível apenas no APK Android (não funciona no navegador).'; return; }
  try {
    const perm = await plugin.checkPermissions();
    if (!perm || perm.display !== 'granted') {
      el.textContent = '⚠️ Permissão de notificações pendente. Toque em "Ativar lembretes".';
      return;
    }
    let exatoOk = true;
    if (plugin.checkExactNotificationSetting) {
      const ex = await plugin.checkExactNotificationSetting();
      exatoOk = Boolean(ex && ex.exact_alarm === 'granted');
    }
    const store = lembretesLerStore();
    const total = store.total || 0;
    const prox = store.proximo && store.proximo.at > Date.now()
      ? ' Próximo: ' + store.proximo.title + ' (' + lembretesHHMM(store.proximo.at) + ').'
      : '';
    el.textContent = (exatoOk ? '✅ Horário exato liberado.' : '⚠️ Horário exato NÃO liberado: os avisos podem atrasar alguns minutos.')
      + ' ' + total + ' lembrete(s) agendado(s).' + prox;
  } catch (e) {
    el.textContent = 'Não foi possível verificar o status dos lembretes.';
  }
}

// Toque no lembrete: abre a aba correspondente
function lembretesAbrirAba(tab) {
  const adulto = document.getElementById('adult-app');
  if (!tab || !adulto || adulto.classList.contains('hidden')) return;
  const mapa = {
    hoje: ['nav-btn-hoje', 'Família Alves · Dia'],
    familia: ['nav-btn-familia', 'Calendário & Família'],
    saude: ['nav-btn-saude', 'Saúde · Duda'],
    'duda-admin': ['nav-btn-duda', 'Missões Duda']
  };
  const alvo = mapa[tab];
  if (alvo) switchTab(tab, alvo[1], document.getElementById(alvo[0]));
}

function lembretesRegistrarListeners() {
  if (lembretesListenerOk) return;
  const plugin = getLembretesPlugin();
  if (!plugin || !plugin.addListener) return;
  lembretesListenerOk = true;
  plugin.addListener('localNotificationActionPerformed', ev => {
    const extra = (ev && ev.notification && ev.notification.extra) || {};
    lembretesAbrirAba(extra.tab);
  });
}

document.addEventListener('DOMContentLoaded', lembretesRegistrarListeners);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') agendarLembretesLocais(false);
});
