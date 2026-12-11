// [js/merge-sync.js] Mesclagem por item no Firebase (V3.69; estendida a todas as áreas na V3.71)
// Em vez de gravar a lista inteira (quem salva por último apaga a alteração do outro), o app calcula
// só o que ESTE aparelho mudou (adicionou, removeu, alterou campos) e aplica isso por cima do que
// está no Firebase naquele instante, dentro de uma transação. As alterações dos dois lados se somam.
// Funções puras (sem acesso ao Firebase nem à tela), para poderem ser testadas isoladamente.
//
// Tipos de dado (kind) que a mesclagem entende:
//   array     lista de itens com identificador (id)           ex.: mercado, agenda, despesas
//   fields    objeto simples, campo a campo                    ex.: ficha de saúde
//   object    objeto com partes de tipos diferentes            ex.: saúde, abastecimento
//   map       objeto indexado por chave (data, dia...)         ex.: logística por dia, cardápio, check-ins
//   scalarSet lista de valores simples (sem id)                ex.: missões concluídas no dia
//   counter   número que soma e subtrai                        ex.: saldo de estrelas

const mergeIdKey = (i) => (i ? i.id : undefined);

// Quais ramos do estado usam mesclagem e como. Para incluir outro ramo no futuro, basta declará-lo aqui.
const MERGE_BRANCHES = {
  mercado:          { kind: 'array', key: mergeIdKey },
  mercadoHistorico: { kind: 'array', key: mergeIdKey },
  // O catálogo de frequentes não tem id: o nome (sem maiúsculas/espaços nas pontas) identifica o item.
  mercadoCatalogo:  { kind: 'array', key: (i) => (i && i.nome != null ? String(i.nome).toLowerCase().trim() : undefined) },
  atividade:        { kind: 'array', key: mergeIdKey }, // histórico "quem mudou o quê"
  conquistas:       { kind: 'array', key: mergeIdKey }, // conquistas já registradas
  pendencias:       { kind: 'array', key: mergeIdKey },
  mural:            { kind: 'array', key: mergeIdKey },
  agenda:           { kind: 'array', key: mergeIdKey },
  despesas:         { kind: 'array', key: mergeIdKey },
  desejos:          { kind: 'array', key: mergeIdKey },
  missoes:          { kind: 'array', key: mergeIdKey },
  casalMissoes:     { kind: 'array', key: mergeIdKey },
  casalMissoesHistorico: { kind: 'array', key: mergeIdKey },
  documentos:       { kind: 'array', key: mergeIdKey },
  historicoEstrelas: { kind: 'array', key: mergeIdKey },
  integrantes:      { kind: 'array', key: mergeIdKey },
  // data -> lista de ids de missões concluídas naquele dia
  missoesHistorico: { kind: 'map', value: { kind: 'scalarSet' } },
  // saldo de estrelas: duas pessoas somando/subtraindo ao mesmo tempo não perdem nenhuma alteração
  estrelasTotais:   { kind: 'counter' },
  logisticaPorDia:  { kind: 'map', value: { kind: 'fields' } },
  checkinsApoio:    { kind: 'map', value: { kind: 'fields' } },
  cardapioSemanal:  { kind: 'map', value: { kind: 'fields' } },
  abastecimento: {
    kind: 'object',
    parts: {
      veiculos:        { kind: 'scalarSet' },
      ultimaTrocaOleo: { kind: 'map', value: { kind: 'fields' } },
      registros:       { kind: 'array', key: mergeIdKey }
    }
  },
  saude: {
    kind: 'object',
    parts: {
      remedios:       { kind: 'array', key: mergeIdKey },
      historicoDoses: { kind: 'array', key: mergeIdKey },
      vacinas:        { kind: 'array', key: mergeIdKey },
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

// Lista: itens adicionados (com a posição), removidos e alterados desde a última sincronização.
// "raw" é o que o Firebase tinha de fato na última sincronização (undefined = não sei). O app mostra valores
// padrão que ainda não existem no Firebase; o que for alterado e ainda não existir lá é enviado inteiro,
// e se a lista nem existe lá ainda, ela é gravada completa junto com a mudança (senão os padrões sumiriam).
function mergeDiffArray(baseV, localV, keyFn, raw) {
  const base = mergeToList(baseV);
  const local = mergeToList(localV);
  const baseMap = mergeKeyMap(base, keyFn);
  const localMap = mergeKeyMap(local, keyFn);
  if (!baseMap || !localMap) return null;
  const ops = { add: [], del: [], mod: {} };
  baseMap.forEach((_, k) => { if (!localMap.has(k)) ops.del.push(k); });
  const entrada = (idx) => ({ after: idx > 0 ? String(keyFn(local[idx - 1])) : null, item: mergeDeepClone(local[idx]) });
  const rawMap = raw === undefined ? null : mergeKeyMap(mergeToList(raw), keyFn);
  local.forEach((item, idx) => {
    const k = String(keyFn(item));
    if (!baseMap.has(k)) {
      ops.add.push(entrada(idx));
    } else {
      const d = mergeDiffFields(baseMap.get(k), item);
      if (!d) return;
      if (rawMap && !rawMap.has(k)) ops.add.push(entrada(idx)); // item só existia aqui (padrão): vai inteiro
      else ops.mod[k] = d;
    }
  });
  if (rawMap && rawMap.size === 0 && local.length && !mergeArrayOpsEmpty(ops)) {
    return { add: local.map((_, idx) => entrada(idx)), del: [], mod: {} }; // lista ainda não gravada: grava completa
  }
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

// ---- Motor recursivo: cada "kind" sabe calcular a diferença, saber se ela é vazia e aplicá-la ----

function mergePlainObject(v) {
  return (v && typeof v === 'object' && !Array.isArray(v)) ? v : null;
}

// Valores simples (ids) comparados por conteúdo, sem confundir 1 com "1"
function mergeScalarKey(v) { return JSON.stringify(v); }

function nodeDiff(spec, base, local, raw) {
  switch (spec.kind) {
    case 'array':
      return mergeDiffArray(base, local, spec.key, raw);
    case 'fields':
      return mergeDiffFields(base, local) || { set: {}, unset: [] };
    case 'counter': {
      const delta = (Number(local) || 0) - (Number(base) || 0);
      return Number.isFinite(delta) ? { delta } : null;
    }
    case 'scalarSet': {
      const b = mergeToList(base), l = mergeToList(local);
      const bs = new Set(b.map(mergeScalarKey)), ls = new Set(l.map(mergeScalarKey));
      const ops = { add: l.filter(v => !bs.has(mergeScalarKey(v))), del: b.filter(v => !ls.has(mergeScalarKey(v))) };
      if (raw !== undefined && !mergeToList(raw).length && l.length && (ops.add.length || ops.del.length)) {
        return { add: l.slice(), del: [] }; // lista ainda não gravada no Firebase: grava completa
      }
      return ops;
    }
    case 'map': {
      const b = mergePlainObject(base) || {}, l = mergePlainObject(local) || {};
      const rawObj = raw === undefined ? null : (mergePlainObject(raw) || {});
      const has = (o, k) => o[k] !== undefined && o[k] !== null;
      const ops = { add: {}, del: [], mod: {} };
      new Set(Object.keys(b).concat(Object.keys(l))).forEach(k => {
        if (has(b, k) && has(l, k)) {
          const d = nodeDiff(spec.value, b[k], l[k], rawObj ? rawObj[k] : undefined);
          if (d === null) { ops.__unsafe = true; return; }
          if (nodeEmpty(spec.value, d)) return;
          // entrada que só existia aqui (valor padrão): vai inteira (listas de valores simples se criam sozinhas)
          if (rawObj && spec.value.kind !== 'scalarSet' && !has(rawObj, k)) ops.add[k] = mergeDeepClone(l[k]);
          else ops.mod[k] = d;
        } else if (has(l, k)) {
          ops.add[k] = mergeDeepClone(l[k]);
        } else if (has(b, k)) {
          ops.del.push(k);
        }
      });
      if (ops.__unsafe) return null;
      if (rawObj && spec.value.kind !== 'scalarSet' && !Object.keys(rawObj).length && Object.keys(l).length && !nodeEmpty(spec, ops)) {
        const todas = {}; Object.keys(l).forEach(k => { if (has(l, k)) todas[k] = mergeDeepClone(l[k]); });
        return { add: todas, del: [], mod: {} }; // mapa ainda não gravado: grava completo
      }
      return ops;
    }
    case 'object': {
      const b = mergePlainObject(base) || {}, l = mergePlainObject(local) || {};
      const names = Object.keys(spec.parts);
      const sub = {};
      const rawObj = raw === undefined ? null : (mergePlainObject(raw) || {});
      for (const name of names) {
        const rawPart = rawObj ? (rawObj[name] === undefined ? null : rawObj[name]) : undefined;
        const d = nodeDiff(spec.parts[name], b[name], l[name], rawPart);
        if (d === null) return null;
        if (!nodeEmpty(spec.parts[name], d)) sub[name] = d;
      }
      // Campos que não estão declarados nas partes (ex.: um campo novo no futuro) seguem como campo simples
      const pick = (o) => { const r = {}; Object.keys(o).forEach(k => { if (!names.includes(k)) r[k] = o[k]; }); return r; };
      const rest = mergeDiffFields(pick(b), pick(l));
      return { sub, rest: rest || { set: {}, unset: [] } };
    }
    default:
      return null;
  }
}

function nodeEmpty(spec, ops) {
  if (!ops) return true;
  switch (spec.kind) {
    case 'array':     return mergeArrayOpsEmpty(ops);
    case 'fields':    return !Object.keys(ops.set || {}).length && !(ops.unset || []).length;
    case 'counter':   return ops.delta === 0;
    case 'scalarSet': return !ops.add.length && !ops.del.length;
    case 'map':       return !Object.keys(ops.add).length && !ops.del.length && !Object.keys(ops.mod).length;
    case 'object':    return !Object.keys(ops.sub).length && nodeEmpty({ kind: 'fields' }, ops.rest);
    default:          return true;
  }
}

// Aplica a diferença sobre o valor atual do Firebase. Devolve null se não for possível mesclar.
function nodeApply(spec, cur, ops) {
  switch (spec.kind) {
    case 'array':
      return mergeApplyArray(cur, ops, spec.key);
    case 'fields':
      return mergeApplyFields(cur, ops);
    case 'counter':
      return Math.max(0, (Number(cur) || 0) + ops.delta);
    case 'scalarSet': {
      const delSet = new Set(ops.del.map(mergeScalarKey));
      const out = mergeToList(cur).filter(v => !delSet.has(mergeScalarKey(v)));
      const have = new Set(out.map(mergeScalarKey));
      ops.add.forEach(v => { if (!have.has(mergeScalarKey(v))) { out.push(v); have.add(mergeScalarKey(v)); } });
      return out;
    }
    case 'map': {
      const out = Object.assign({}, mergePlainObject(cur) || {});
      ops.del.forEach(k => { delete out[k]; });
      Object.keys(ops.mod).forEach(k => {
        const existe = out[k] !== undefined && out[k] !== null;
        // Entrada removida por outra pessoa continua removida. Exceção: lista de valores simples, porque
        // o Firebase apaga a chave quando a lista fica vazia (isso não é uma remoção de verdade)
        if (!existe && spec.value.kind !== 'scalarSet') return;
        const r = nodeApply(spec.value, existe ? out[k] : null, ops.mod[k]);
        if (r === null) { out.__falha = true; return; }
        out[k] = r;
      });
      Object.keys(ops.add).forEach(k => {
        if (out[k] === undefined || out[k] === null) { out[k] = mergeDeepClone(ops.add[k]); return; }
        // já existe (outra pessoa criou a mesma chave): junta em vez de trocar
        if (spec.value.kind === 'fields') out[k] = mergeApplyFields(out[k], { set: ops.add[k], unset: [] });
        else if (spec.value.kind === 'scalarSet') out[k] = nodeApply(spec.value, out[k], { add: mergeToList(ops.add[k]), del: [] });
        else out[k] = mergeDeepClone(ops.add[k]);
      });
      if (out.__falha) return null;
      // O Firebase não guarda listas/objetos vazios
      Object.keys(out).forEach(k => { if (Array.isArray(out[k]) && !out[k].length) delete out[k]; });
      return out;
    }
    case 'object': {
      const out = Object.assign({}, mergePlainObject(cur) || {});
      for (const name of Object.keys(ops.sub)) {
        const r = nodeApply(spec.parts[name], out[name], ops.sub[name]);
        if (r === null) return null;
        out[name] = r;
      }
      if (ops.rest) {
        Object.assign(out, mergeDeepClone(ops.rest.set) || {});
        (ops.rest.unset || []).forEach(k => { delete out[k]; });
      }
      return out;
    }
    default:
      return null;
  }
}

// ---- Interface usada pelo estado-sync.js ----

// Calcula o que mudou entre a última versão sincronizada (base) e a versão local do ramo.
// Devolve null quando não dá para mesclar com segurança (aí o app usa a gravação antiga).
function diffBranchOps(branch, base, local, raw) {
  const spec = MERGE_BRANCHES[branch];
  return spec ? nodeDiff(spec, base, local, raw) : null;
}

function isEmptyBranchOps(branch, ops) {
  const spec = MERGE_BRANCHES[branch];
  return !spec || nodeEmpty(spec, ops);
}

// Aplica as mudanças sobre o valor atual do Firebase (cur). Devolve null se não for possível mesclar.
function applyBranchOps(branch, cur, ops) {
  const spec = MERGE_BRANCHES[branch];
  return spec ? nodeApply(spec, cur, ops) : null;
}

// O Firebase não aceita "undefined": remove tudo que ele recusaria
function cleanForFirebase(v) {
  return v === undefined ? null : JSON.parse(JSON.stringify(v));
}
