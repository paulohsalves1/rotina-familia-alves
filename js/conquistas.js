// [js/conquistas.js] Sequência de dias e conquistas da Duda na interface (novo na V3.70)
// As regras ficam em js/engajamento.js (as mesmas usadas pelo resumo semanal do servidor).
// Aqui ficam só: o selo de sequência, a tela de conquistas e a comemoração de novas conquistas.

function renderStreakBoxes() {
  try {
    const hoje = getTodayISO();
    const seq = engStreak(appState, hoje);
    const lista = engConquistas(appState, hoje);
    const abertas = lista.filter(c => c.unlocked).length;
    let msg;
    if (!seq.hojeTotal) msg = 'Hoje não há missões previstas.';
    else if (seq.hojeCompleto) msg = 'Hoje está completo! 🎉';
    else msg = 'Hoje: ' + seq.hojeFeitas + '/' + seq.hojeTotal + ' missões';
    const html = '<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; '
      + 'padding:10px 12px; border-radius:12px; background:var(--surface-alt, rgba(255,160,0,.12));">'
      + '<div><div style="font-weight:800; font-size:15px;">🔥 ' + seq.atual + (seq.atual === 1 ? ' dia seguido' : ' dias seguidos') + '</div>'
      + '<div style="font-size:11px; color:var(--text-muted);">' + escapeHTML(msg) + ' · melhor sequência: ' + seq.melhor + '</div></div>'
      + '<button type="button" class="btn-mini" onclick="openModalConquistas()">🏅 Conquistas ' + abertas + '/' + lista.length + '</button></div>';
    ['duda-streak-container', 'admin-duda-streak-box'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = html;
    });
  } catch (e) { /* o selo nunca pode travar a tela */ }
}

function openModalConquistas() {
  const hoje = getTodayISO();
  const seq = engStreak(appState, hoje);
  const datas = {};
  mergeToList(appState.conquistas).forEach(c => { datas[c.id] = c.date; });
  const linhas = engConquistas(appState, hoje).map(c => {
    const pct = Math.round((c.atual / c.alvo) * 100);
    const quando = c.unlocked && datas[c.id] ? ' · ' + formatShortBR(datas[c.id]) : '';
    return '<div style="display:flex; gap:10px; align-items:center; padding:8px 0; border-bottom:1px solid var(--border, rgba(128,128,128,.2)); '
      + (c.unlocked ? '' : 'opacity:.6;') + '">'
      + '<div style="font-size:26px; width:34px; text-align:center;">' + (c.unlocked ? c.icon : '🔒') + '</div>'
      + '<div style="flex:1;"><div style="font-weight:700; font-size:14px;">' + escapeHTML(c.label) + escapeHTML(quando) + '</div>'
      + '<div style="font-size:11px; color:var(--text-muted);">' + escapeHTML(c.desc) + '</div>'
      + (c.unlocked ? '' : '<div style="height:6px; border-radius:3px; background:rgba(128,128,128,.25); margin-top:5px;">'
        + '<div style="height:6px; border-radius:3px; width:' + pct + '%; background:var(--primary, #f59e0b);"></div></div>'
        + '<div style="font-size:10px; color:var(--text-muted); margin-top:2px;">' + c.atual + ' / ' + c.alvo + '</div>')
      + '</div></div>';
  }).join('');
  const topo = '<div style="text-align:center; padding:6px 0 10px;"><div style="font-size:34px; font-weight:800;">🔥 ' + seq.atual + '</div>'
    + '<div style="font-size:12px; color:var(--text-muted);">dias seguidos · melhor sequência: ' + seq.melhor + '</div></div>';
  openSheet('Conquistas 🏅', topo + linhas, null, 'Fechar');
}

// Conquistas já existentes quando o recurso entrou no ar são registradas em silêncio (sem comemoração)
function seedConquistasSilenciosas() {
  try {
    if (!Array.isArray(appState.conquistas)) appState.conquistas = [];
    if (appState.conquistas.some(c => c && c.id === '__init__')) return;
    const hoje = getTodayISO();
    appState.conquistas.push({ id: '__init__', date: hoje });
    engConquistas(appState, hoje).filter(c => c.unlocked).forEach(c => appState.conquistas.push({ id: c.id, date: hoje }));
    saveState(['conquistas']);
  } catch (e) { console.warn('Falha ao registrar conquistas iniciais:', e); }
}

// Chamado depois de marcar missão / aprovar desejo: comemora conquistas recém-desbloqueadas
function checkNovasConquistas() {
  try {
    if (!Array.isArray(appState.conquistas)) appState.conquistas = [];
    if (!appState.conquistas.some(c => c && c.id === '__init__')) return; // ainda não semeado
    const hoje = getTodayISO();
    const jaTem = new Set(appState.conquistas.map(c => c && c.id));
    const novas = engConquistas(appState, hoje).filter(c => c.unlocked && !jaTem.has(c.id));
    if (!novas.length) return;
    novas.forEach(c => appState.conquistas.push({ id: c.id, date: hoje }));
    saveState(['conquistas']);
    const nomes = novas.map(c => c.icon + ' ' + c.label).join(' · ');
    showToast('🏅 Nova conquista: ' + nomes);
    if (localStorage.getItem('familia_alves_public_mode') === 'Duda') {
      const html = '<div style="text-align:center; padding:10px 0;">'
        + novas.map(c => '<div style="font-size:56px;">' + c.icon + '</div><div style="font-size:18px; font-weight:800; margin:4px 0;">'
          + escapeHTML(c.label) + '</div><div style="font-size:13px; color:var(--text-muted); margin-bottom:10px;">' + escapeHTML(c.desc) + '</div>').join('')
        + '</div>';
      openSheet('Nova conquista! 🎉', html, null, 'Oba!');
    }
    fireNotificationTrigger('dudaConquista', {
      title: '🏅 A Duda desbloqueou uma conquista!',
      body: nomes,
      tab: 'duda-admin',
      targetProfiles: ['Paulo', 'Isabela']
    });
  } catch (e) { console.warn('Falha ao verificar conquistas:', e); }
}
