// [js/merge-sync.js] Mesclagem por item no Firebase para mercado e saúde (novo na V3.69)
// Em vez de gravar a lista inteira (quem salva por último apaga a alteração do outro), o app calcula
// só o que ESTE aparelho mudou (adicionou, removeu, alterou campos) e aplica isso por cima do que
// está no Firebase naquele instante, dentro de uma transação. As alterações dos dois lados se somam.
// Funções puras (sem acesso ao Firebase nem à tela), para poderem ser testadas isoladamente.

// Quais ramos do estado usam mesclagem e qual campo identifica cada item.
// Para incluir outro ramo no futuro (agenda, pendências...), basta declará-lo aqui.
const MERGE_BRANCHES = {
  mercado:          { kind: 'array', key: (i) => (i ? i.id : undefined) },
  mercadoHistorico: { kind: 'array', key: (i) => (i ? i.id : undefined) },
  atividade:        { kind: 'array', key: (i) => (i ? i.id : undefined) }, // histórico "quem mudou o quê"
  conquistas:       { kind: 'array', key: (i) => (i ? i.id : undefined) }, // conquistas já registradas
  // O catálogo de frequentes não tem id: o nome (sem maiúsculas/espaços nas pontas) identifica o item.
  mercadoCatalogo:  { kind: 'array', key: (i) => (i && i.nome != null ? String(i.nome).toLowerCase().trim() : undefined) },
  saude: {
    kind: 'object',
    parts: {
      remedios:       { kind: 'array', key: (i) => (i ? i.id : undefined) },
      historicoDoses: { kind: 'array', key: (i) => (i ? i.id : undefined) },
      vacinas:        { kind: 'array', key: (i) => (i ? i.id : undefined) },
      ficha:          { kind: 'fields' }
    }
  }
};

function mergeDeepClone(v) {
  return v === undefined ? undefined : JSON.parse(JSON.stringify(v));
}

// Compara valores ignorando a ordem das chaves (o Firebase pode devolver objetos em outra ordem)
function mergeStable(v) {
  if (v === undefined) return 'undefined';
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(mergeStable).join(',') + ']';
  return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort()
    .map(k => JSON.stringify(k) + ':' + mergeStable(v[k])).join(',') + '}';
}

// O Firebase devolve listas como array ou como objeto de chaves numéricas; aqui vira sempre lista
function mergeToList(v) {
  if (Array.isArray(v)) return v.filter(x => x !== null && x !== undefined);
  if (v && typeof v === 'object') {
    return Object.keys(v).sort((a, b) => Number(a) - Number(b)).map(k => v[k]).filter(x => x !== null && x !== undefined);
  }
  return [];
}

// Mapa chave -> item. Devolve null se algum item não tem chave ou se há chaves repetidas
// (nesses casos não dá para mesclar com segurança)
function mergeKeyMap(list, keyFn) {
  const map = new Map();
  for (const item of list) {
    const k = keyFn(item);
    if (k === undefined || k === null || k === '') return null;
    const ks = String(k);
    if (map.has(ks)) return null;
    map.set(ks, item);
  }
  return map;
}

// Diferença campo a campo entre dois objetos: o que foi definido/alterado e o que foi removido
function mergeDiffFields(base, local) {
  const b = (base && typeof base === 'object') ? base : {};
  const l = (local && typeof local === 'object') ? local : {};
  const set = {};
  const unset = [];
  Object.keys(l).forEach(k => {
    if (l[k] === undefined) return;
    if (!(k in b) || mergeStable(b[k]) !== mergeStable(l[k])) set[k] = mergeDeepClone(l[k]);
  });
  Object.keys(b).forEach(k => {
    if (b[k] !== undefined && !(k in l && l[k] !== undefined)) unset.push(k);
  });
  return (Object.keys(set).length || unset.length) ? { set, unset } : null;
}

function mergeApplyFields(cur, ops) {
  const out = (cur && typeof cur === 'object' && !Array.isArray(cur)) ? { ...cur } : {};
  if (ops) {
    Object.assign(out, mergeDeepClone(ops.set) || {});
    (ops.unset || []).forEach(k => { delete out[k]; });
  }
  return out;
}

// Lista: itens adicionados (com a posição), removidos e alterados desde a última sincronização
function mergeDiffArray(baseV, localV, keyFn) {
  const base = mergeToList(baseV);
  const local = mergeToList(localV);
  const baseMap = mergeKeyMap(base, keyFn);
  const localMap = mergeKeyMap(local, keyFn);
  if (!baseMap || !localMap) return null;
  const ops = { add: [], del: [], mod: {} };
  baseMap.forEach((_, k) => { if (!localMap.has(k)) ops.del.push(k); });
  let prev = null;
  local.forEach(item => {
    const k = String(keyFn(item));
    if (!baseMap.has(k)) {
      ops.add.push({ after: prev, item: mergeDeepClone(item) });
    } else {
      const d = mergeDiffFields(baseMap.get(k), item);
      if (d) ops.mod[k] = d;
    }
    prev = k;
  });
  return ops;
}

function mergeArrayOpsEmpty(ops) {
  return !ops.add.length && !ops.del.length && !Object.keys(ops.mod).length;
}

// Aplica as mudanças sobre a lista que está no Firebase agora. Devolve null se ela não puder ser mesclada.
function mergeApplyArray(curV, ops, keyFn) {
  let list = mergeToList(curV);
  if (!mergeKeyMap(list, keyFn)) return null;
  const delSet = new Set(ops.del);
  // Remoção feita por outra pessoa vale: não ressuscitamos item apagado só porque aqui ele foi alterado
  list = list.filter(it => !delSet.has(String(keyFn(it))));
  list = list.map(it => {
    const d = ops.mod[String(keyFn(it))];
    return d ? mergeApplyFields(it, d) : it;
  });
  ops.add.forEach(a => {
    const k = String(keyFn(a.item));
    const idx = list.findIndex(it => String(keyFn(it)) === k);
    if (idx >= 0) {
      list[idx] = mergeApplyFields(list[idx], { set: a.item, unset: [] });
      return;
    }
    let pos;
    if (a.after === null) {
      pos = 0; // quem entrou no começo da lista (unshift) continua no começo
    } else {
      const ai = list.findIndex(it => String(keyFn(it)) === a.after);
      pos = ai >= 0 ? ai + 1 : list.length;
    }
    list.splice(pos, 0, mergeDeepClone(a.item));
  });
  return list;
}

// ---- Interface usada pelo estado-sync.js ----

// Calcula o que mudou entre a última versão sincronizada (base) e a versão local do ramo.
// Devolve null quando não dá para mesclar com segurança (aí o app usa a gravação antiga).
function diffBranchOps(branch, base, local) {
  const spec = MERGE_BRANCHES[branch];
  if (!spec) return null;
  if (spec.kind === 'array') return mergeDiffArray(base, local, spec.key);
  const b = (base && typeof base === 'object') ? base : {};
  const l = (local && typeof local === 'object') ? local : {};
  const sub = {};
  for (const name of Object.keys(spec.parts)) {
    const part = spec.parts[name];
    if (part.kind === 'array') {
      const o = mergeDiffArray(b[name], l[name], part.key);
      if (o === null) return null;
      if (!mergeArrayOpsEmpty(o)) sub[name] = o;
    } else {
      const o = mergeDiffFields(b[name], l[name]);
      if (o) sub[name] = o;
    }
  }
  return { sub };
}

function isEmptyBranchOps(branch, ops) {
  const spec = MERGE_BRANCHES[branch];
  if (!spec || !ops) return true;
  return spec.kind === 'array' ? mergeArrayOpsEmpty(ops) : Object.keys(ops.sub).length === 0;
}

// Aplica as mudanças sobre o valor atual do Firebase (cur). Devolve null se não for possível mesclar.
function applyBranchOps(branch, cur, ops) {
  const spec = MERGE_BRANCHES[branch];
  if (!spec) return null;
  if (spec.kind === 'array') return mergeApplyArray(cur, ops, spec.key);
  const out = (cur && typeof cur === 'object' && !Array.isArray(cur)) ? { ...cur } : {};
  for (const name of Object.keys(ops.sub)) {
    const part = spec.parts[name];
    if (part.kind === 'array') {
      const r = mergeApplyArray(out[name], ops.sub[name], part.key);
      if (r === null) return null;
      out[name] = r;
    } else {
      out[name] = mergeApplyFields(out[name], ops.sub[name]);
    }
  }
  return out;
}

// O Firebase não aceita "undefined": remove tudo que ele recusaria
function cleanForFirebase(v) {
  return v === undefined ? null : JSON.parse(JSON.stringify(v));
}
