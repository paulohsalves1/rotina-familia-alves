// [js/atividade.js] Histórico "quem mudou o quê" (novo na V3.70)
// A cada gravação, compara a lista antes/depois e escreve em linguagem simples o que ESTE aparelho mudou
// ("Isabela adicionou “Leite”", "Paulo marcou “Pão”"). Nenhuma tela existente precisa avisar nada:
// o registro nasce da diferença entre a versão sincronizada e a versão nova, dentro do saveState.

const ATIVIDADE_MAX = 150;

const ATIVIDADE_RAMOS = {
  mercado:      { area: '🛒 Mercado',    titulo: i => i.item,      toggle: 'done', verbos: ['marcou', 'desmarcou'], ignorar: ['done_em'] },
  pendencias:   { area: '📋 Pendências', titulo: i => i.texto,     toggle: 'done', verbos: ['concluiu', 'reabriu'], ignorar: ['enviadoFinanceiro'] },
  agenda:       { area: '📅 Agenda',     titulo: i => i.titulo },
  mural:        { area: '📌 Mural',      titulo: i => i.texto },
  despesas:     { area: '💸 Despesas',   titulo: i => i.descricao, ignorar: ['enviadoFinanceiro'] },
  desejos:      { area: '🎁 Desejos',    titulo: i => i.titulo },
  // "done" das missões muda sozinho todo dia (reset diário); as conclusões entram pelo missoesHistorico
  missoes:      { area: '⭐ Missões',    titulo: i => i.titulo,    ignorar: ['done'] },
  casalMissoes: { area: '🏆 Casal',      titulo: i => i.titulo },
  documentos:   { area: '🗂️ Documentos', titulo: i => i.titulo }
};
const ATIVIDADE_RAMOS_MONITORADOS = Object.keys(ATIVIDADE_RAMOS).concat(['missoesHistorico', 'historicoEstrelas', 'saude']);

// Última versão de cada ramo monitorado vista por este aparelho (base da comparação)
const activityBase = {};

function atividadeAutor() {
  try {
    return sessionStorage.getItem('familia_alves_session_profile')
      || localStorage.getItem('familia_alves_public_mode')
      || 'Alguém';
  } catch (e) { return 'Alguém'; }
}

function captureActivityBases() {
  ATIVIDADE_RAMOS_MONITORADOS.forEach(b => {
    if (appState[b] !== undefined) activityBase[b] = mergeDeepClone(appState[b]);
  });
}

function atividadeMapa(lista) {
  const arr = mergeToList(lista);
  const mapa = new Map();
  for (const it of arr) {
    if (!it || it.id === undefined || it.id === null || mapa.has(String(it.id))) return null;
    mapa.set(String(it.id), it);
  }
  return mapa;
}

function atividadeCampoMudou(a, b, ignorar) {
  const ig = ignorar || [];
  const chaves = new Set(Object.keys(a || {}).concat(Object.keys(b || {})));
  const mudou = [];
  chaves.forEach(k => {
    if (ig.includes(k)) return;
    if (mergeStable((a || {})[k]) !== mergeStable((b || {})[k])) mudou.push(k);
  });
  return mudou;
}

// Junta "adicionou X" repetido em "adicionou 12 itens" quando são muitos de uma vez
function atividadeAgrupar(area, verbo, titulos, substantivo) {
  if (!titulos.length) return [];
  if (titulos.length > 3) return [{ area, texto: verbo + ' ' + titulos.length + ' ' + (substantivo || 'itens') }];
  return titulos.map(t => ({ area, texto: verbo + ' “' + t + '”' }));
}

function atividadeDiffLista(cfg, base, local) {
  const bm = atividadeMapa(base), lm = atividadeMapa(local);
  if (!bm || !lm) return [];
  const nome = (it) => String((cfg.titulo && cfg.titulo(it)) || 'item').slice(0, 60);
  const add = [], del = [], gen = {};
  lm.forEach((it, k) => {
    if (!bm.has(k)) { add.push(nome(it)); return; }
    const campos = atividadeCampoMudou(bm.get(k), it, cfg.ignorar);
    if (!campos.length) return;
    if (cfg.toggle && campos.length === 1 && campos[0] === cfg.toggle) {
      const verbo = it[cfg.toggle] ? cfg.verbos[0] : cfg.verbos[1];
      (gen[verbo] = gen[verbo] || []).push(nome(it));
    } else {
      (gen['alterou'] = gen['alterou'] || []).push(nome(it));
    }
  });
  bm.forEach((it, k) => { if (!lm.has(k)) del.push(nome(it)); });
  let out = [];
  out = out.concat(atividadeAgrupar(cfg.area, 'adicionou', add));
  Object.keys(gen).forEach(v => { out = out.concat(atividadeAgrupar(cfg.area, v, gen[v])); });
  out = out.concat(atividadeAgrupar(cfg.area, 'removeu', del));
  return out;
}

function atividadeDiffMissoes(base, local) {
  const area = '⭐ Missões';
  const titulos = {};
  ((appState && appState.missoes) || []).forEach(m => { titulos[String(m.id)] = m.titulo; });
  const nome = id => String(titulos[String(id)] || 'uma missão').slice(0, 60);
  const feitas = [], desfeitas = [];
  const b = base || {}, l = local || {};
  new Set(Object.keys(b).concat(Object.keys(l))).forEach(data => {
    const antes = mergeToList(b[data]), depois = mergeToList(l[data]);
    depois.filter(id => !antes.includes(id)).forEach(id => feitas.push(nome(id)));
    antes.filter(id => !depois.includes(id)).forEach(id => desfeitas.push(nome(id)));
  });
  return atividadeAgrupar(area, 'concluiu a missão', feitas, 'missões')
    .concat(atividadeAgrupar(area, 'desmarcou a missão', desfeitas, 'missões'));
}

function atividadeDiffEstrelas(base, local) {
  const bm = atividadeMapa(base), lm = atividadeMapa(local);
  if (!bm || !lm) return [];
  const out = [];
  lm.forEach((l, k) => {
    if (bm.has(k)) return;
    const d = Number(l.delta) || 0;
    const rotulo = l.tipo === 'redeem' ? 'resgatou estrelas' : (d >= 0 ? 'deu bônus de estrelas' : 'aplicou penalidade de estrelas');
    out.push({ area: '⭐ Estrelas', texto: rotulo + ' (' + (d > 0 ? '+' : '') + d + ' ⭐)' + (l.motivo ? ': ' + String(l.motivo).slice(0, 60) : '') });
  });
  return out;
}

function atividadeDiffSaude(base, local) {
  const area = '💊 Saúde';
  const b = base || {}, l = local || {};
  const rem = {};
  mergeToList(l.remedios).concat(mergeToList(b.remedios)).forEach(r => { if (r) rem[String(r.id)] = r.nome; });
  let out = [];
  out = out.concat(atividadeDiffLista({ area, titulo: i => i.nome, ignorar: ['ultimaDoseTimestamp', 'ultimaDoseTexto'] }, b.remedios, l.remedios)
    .map(e => ({ area, texto: e.texto.replace(/“/, 'o remédio “') })));
  out = out.concat(atividadeDiffLista({ area, titulo: i => i.nome }, b.vacinas, l.vacinas)
    .map(e => ({ area, texto: e.texto.replace(/“/, 'a vacina “') })));
  const bm = atividadeMapa(b.historicoDoses), lm = atividadeMapa(l.historicoDoses);
  if (bm && lm) {
    const doses = [];
    lm.forEach((d, k) => { if (!bm.has(k)) doses.push(String(d.remedioNome || rem[String(d.remedioId)] || 'remédio').slice(0, 60)); });
    out = out.concat(atividadeAgrupar(area, 'registrou dose de', doses, 'doses'));
  }
  if (atividadeCampoMudou(b.ficha, l.ficha).length) out.push({ area, texto: 'atualizou a ficha de saúde' });
  return out;
}

function atividadeResumirRamo(branch, base, local) {
  if (branch === 'missoesHistorico') return atividadeDiffMissoes(base, local);
  if (branch === 'historicoEstrelas') return atividadeDiffEstrelas(base, local);
  if (branch === 'saude') return atividadeDiffSaude(base, local);
  const cfg = ATIVIDADE_RAMOS[branch];
  return cfg ? atividadeDiffLista(cfg, base, local) : [];
}

// Chamado pelo saveState: devolve true se criou registros novos (aí o saveState também grava 'atividade')
function recordActivity(changedPaths) {
  if (!Array.isArray(changedPaths) || !changedPaths.length) return false;
  let novos = [];
  changedPaths.forEach(p => {
    if (!ATIVIDADE_RAMOS_MONITORADOS.includes(p) || appState[p] === undefined) return;
    if (activityBase[p] !== undefined) {
      try { novos = novos.concat(atividadeResumirRamo(p, activityBase[p], appState[p])); } catch (e) { /* o histórico nunca pode travar o salvamento */ }
    }
    activityBase[p] = mergeDeepClone(appState[p]);
  });
  if (!novos.length) return false;
  const ts = Date.now();
  const autor = atividadeAutor();
  const entradas = novos.map((n, i) => ({
    id: ts + '-' + i + '-' + Math.random().toString(36).slice(2, 6),
    ts: ts + (novos.length - i), // mantém a ordem do que foi feito dentro do mesmo salvamento
    autor, area: n.area, texto: n.texto
  }));
  appState.atividade = entradas.concat(mergeToList(appState.atividade)).slice(0, ATIVIDADE_MAX);
  return true;
}

function atividadeRotuloDia(ts) {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' });
  const dia = fmt.format(new Date(ts));
  const hoje = fmt.format(new Date());
  const ontem = fmt.format(new Date(Date.now() - 86400000));
  if (dia === hoje) return 'Hoje';
  if (dia === ontem) return 'Ontem';
  const p = dia.split('-');
  return p[2] + '/' + p[1] + '/' + p[0];
}

function openModalAtividade() {
  const lista = mergeToList(appState.atividade).sort((a, b) => b.ts - a.ts).slice(0, 100);
  let html;
  if (!lista.length) {
    html = '<p class="hint">Ainda não há registros. As próximas alterações feitas no app vão aparecer aqui, com quem fez e a que horas.</p>';
  } else {
    let diaAtual = '';
    html = lista.map(e => {
      const dia = atividadeRotuloDia(e.ts);
      const cab = dia !== diaAtual ? '<div style="font-size:12px; font-weight:700; color:var(--text-muted); margin:12px 0 4px;">' + escapeHTML(dia) + '</div>' : '';
      diaAtual = dia;
      const hora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }).format(new Date(e.ts));
      return cab + '<div style="display:flex; gap:8px; padding:6px 0; border-bottom:1px solid var(--border, rgba(128,128,128,.2)); font-size:13px;">'
        + '<span style="color:var(--text-muted); min-width:42px;">' + hora + '</span>'
        + '<span><strong>' + escapeHTML(e.autor || '?') + '</strong> ' + escapeHTML(e.texto || '')
        + ' <span style="color:var(--text-muted); font-size:11px;">· ' + escapeHTML(e.area || '') + '</span></span></div>';
    }).join('');
  }
  openSheet('Atividade recente 🕘', html, null, 'Fechar');
}
