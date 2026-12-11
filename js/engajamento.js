// [js/engajamento.js] Regras de sequência de dias, conquistas e resumo semanal (novo na V3.70)
// Funções puras: recebem o estado (appState) e a data de hoje em texto ISO (AAAA-MM-DD) e não tocam
// em tela nem em Firebase. O MESMO arquivo roda no app (script comum) e nas rotinas do GitHub Actions
// (require), então a regra de "o que conta como dia completo" é uma só nos dois lugares.

function engParse(iso) {
  const p = String(iso).split('-').map(Number);
  return new Date(p[0], p[1] - 1, p[2]);
}
function engISO(dt) {
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return dt.getFullYear() + '-' + m + '-' + d;
}
function engAddDays(iso, n) {
  const d = engParse(iso);
  d.setDate(d.getDate() + n);
  return engISO(d);
}
function engMondayOf(iso) {
  const dow = (engParse(iso).getDay() + 6) % 7; // segunda = 0
  return engAddDays(iso, -dow);
}

// Mesma regra de isMissionActiveOnDate (missoes-estrelas.js): a missão vale para aquele dia?
function engMissionActive(m, iso) {
  if (!m) return false;
  const tipo = m.frequenciaTipo || 'diaria';
  if (tipo === 'diaria') return true;
  if (tipo === 'semanal') {
    const dias = Array.isArray(m.diasSemana) ? m.diasSemana.map(Number) : [];
    return dias.includes(engParse(iso).getDay());
  }
  if (tipo === 'mensal') return engParse(iso).getDate() === Number(m.diaMes);
  if (tipo === 'extraordinaria' || tipo === 'data_especifica') return Boolean(m.dataUnica && m.dataUnica === iso);
  return true;
}

// Mesma regra de getCompletedIdsForDate
function engCompletedIds(state, iso, todayISO) {
  const hist = state && state.missoesHistorico;
  if (hist && Array.isArray(hist[iso])) return hist[iso];
  if (iso === todayISO) return ((state && state.missoes) || []).filter(m => m.done).map(m => m.id);
  return [];
}

function engDayStatus(state, iso, todayISO) {
  const ativas = ((state && state.missoes) || []).filter(m => engMissionActive(m, iso));
  const feitas = engCompletedIds(state, iso, todayISO);
  const done = ativas.filter(m => feitas.includes(m.id)).length;
  return { total: ativas.length, done, complete: ativas.length > 0 && done >= ativas.length };
}

// Sequência de dias completos. Dias sem nenhuma missão prevista não quebram nem somam.
// O dia de hoje, se ainda incompleto, não quebra a sequência (o dia ainda não acabou).
function engStreak(state, todayISO, maxDias) {
  const limite = maxDias || 400;
  let run = 0, melhor = 0, atual = null;
  for (let i = 0; i < limite; i++) {
    const st = engDayStatus(state, engAddDays(todayISO, -i), todayISO);
    if (!st.total) continue;
    if (st.complete) {
      run++;
      if (run > melhor) melhor = run;
    } else {
      if (i === 0) continue;
      if (atual === null) atual = run;
      run = 0;
    }
  }
  if (atual === null) atual = run;
  const hoje = engDayStatus(state, todayISO, todayISO);
  return { atual, melhor, hojeCompleto: hoje.complete, hojeFeitas: hoje.done, hojeTotal: hoje.total };
}

function engTotalMissoesConcluidas(state) {
  let n = 0;
  Object.values((state && state.missoesHistorico) || {}).forEach(arr => { if (Array.isArray(arr)) n += arr.length; });
  return n;
}

const ENG_CONQUISTAS_DEF = [
  { id: 'seq3',   icon: '🔥', label: '3 dias seguidos',   desc: 'Complete todas as missões por 3 dias seguidos.',   tipo: 'seq', alvo: 3 },
  { id: 'seq7',   icon: '🔥', label: '1 semana seguida',  desc: 'Complete todas as missões por 7 dias seguidos.',   tipo: 'seq', alvo: 7 },
  { id: 'seq14',  icon: '⚡', label: '2 semanas seguidas', desc: 'Complete todas as missões por 14 dias seguidos.',  tipo: 'seq', alvo: 14 },
  { id: 'seq30',  icon: '🏅', label: '30 dias seguidos',  desc: 'Um mês inteiro sem deixar nenhuma missão para trás.', tipo: 'seq', alvo: 30 },
  { id: 'seq60',  icon: '🏆', label: '60 dias seguidos',  desc: 'Dois meses de dedicação total.',                   tipo: 'seq', alvo: 60 },
  { id: 'seq100', icon: '👑', label: '100 dias seguidos', desc: 'Cem dias! Isso é de campeã.',                      tipo: 'seq', alvo: 100 },
  { id: 'miss50',  icon: '🎯', label: '50 missões feitas',  desc: 'Conclua 50 missões ao todo.',  tipo: 'missoes', alvo: 50 },
  { id: 'miss200', icon: '🎯', label: '200 missões feitas', desc: 'Conclua 200 missões ao todo.', tipo: 'missoes', alvo: 200 },
  { id: 'miss500', icon: '🚀', label: '500 missões feitas', desc: 'Conclua 500 missões ao todo.', tipo: 'missoes', alvo: 500 },
  { id: 'desejo1', icon: '🎁', label: 'Primeiro desejo realizado', desc: 'Tenha um desejo aprovado.',  tipo: 'desejos', alvo: 1 },
  { id: 'desejo5', icon: '🎉', label: '5 desejos realizados',      desc: 'Tenha 5 desejos aprovados.', tipo: 'desejos', alvo: 5 }
];

function engConquistas(state, todayISO) {
  const seq = engStreak(state, todayISO);
  const totalMiss = engTotalMissoesConcluidas(state);
  const desejos = ((state && state.desejos) || []).filter(w => w && w.status === 'aprovado').length;
  return ENG_CONQUISTAS_DEF.map(def => {
    const valor = def.tipo === 'seq' ? seq.melhor : (def.tipo === 'missoes' ? totalMiss : desejos);
    return { id: def.id, icon: def.icon, label: def.label, desc: def.desc, alvo: def.alvo,
             atual: Math.min(valor, def.alvo), unlocked: valor >= def.alvo };
  });
}

// Resumo de uma semana (segunda a domingo) para o aviso de domingo
function engResumoSemana(state, segundaISO, todayISO) {
  let total = 0, done = 0, diasPerfeitos = 0;
  for (let i = 0; i < 7; i++) {
    const st = engDayStatus(state, engAddDays(segundaISO, i), todayISO);
    total += st.total;
    done += st.done;
    if (st.complete) diasPerfeitos++;
  }
  const domingoISO = engAddDays(segundaISO, 6);
  const bonus = ((state && state.historicoEstrelas) || [])
    .filter(l => l && l.date >= segundaISO && l.date <= domingoISO && (l.tipo === 'bonus' || l.tipo === 'penalty'))
    .reduce((s, l) => s + (Number(l.delta) || 0), 0);
  const seq = engStreak(state, todayISO);
  return {
    segunda: segundaISO, domingo: domingoISO, total, done,
    pct: total ? Math.round((done / total) * 100) : 0,
    diasPerfeitos, bonusLiquido: bonus,
    saldoEstrelas: Number((state && state.estrelasTotais) || 0),
    desejosPendentes: ((state && state.desejos) || []).filter(w => w && w.status === 'pendente').length,
    sequenciaAtual: seq.atual, melhorSequencia: seq.melhor
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { engParse, engISO, engAddDays, engMondayOf, engMissionActive, engCompletedIds, engDayStatus,
    engStreak, engTotalMissoesConcluidas, ENG_CONQUISTAS_DEF, engConquistas, engResumoSemana };
}
