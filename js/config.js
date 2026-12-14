// ============================================================================
// CONFIGURAÇÕES DO FIREBASE, PONTE FINANÇAS, CONSTANTES E ESTADO INICIAL
// ============================================================================
const APP_VERSION_LABEL = "V3.78 - 14/12/2026 08:00";

const firebaseConfig = {
  apiKey: "AIzaSyDytzPCQOItH7iUSSRwDAdMA7u1znNBIz4",
  authDomain: "rotina-familia-alves.firebaseapp.com",
  databaseURL: "https://rotina-familia-alves-default-rtdb.firebaseio.com",
  projectId: "rotina-familia-alves",
  storageBucket: "rotina-familia-alves.firebasestorage.app",
  messagingSenderId: "809425013156",
  appId: "1:809425013156:web:71b324195a355ac29ad931"
};

// Projeto Firebase do app de Finanças (usado só para o login e a ponte de lançamentos)
const FINANCAS_FIREBASE_CONFIG = {
  apiKey: "AIzaSyBODcAfLJ1gOw35KgYNPw8TTwP9XO2rbCI",
  authDomain: "financas-paulo-isabela.firebaseapp.com",
  databaseURL: "https://financas-paulo-isabela-default-rtdb.firebaseio.com",
  projectId: "financas-paulo-isabela",
  appId: "1:851470825434:web:5ebd4d84747cfb5e0cf2e3"
};

const FINANCAS_BRIDGE_CONFIG = {
  dbUrl: "https://financas-paulo-isabela-default-rtdb.firebaseio.com",
  roomCode: "2325Ogros"
};

let db = null;
try {
  if (firebaseConfig.apiKey && firebaseConfig.apiKey !== "SUA_API_KEY") {
    firebase.initializeApp(firebaseConfig);
    db = firebase.database().ref('familia_alves');
  }
} catch (e) {
  console.warn("Firebase offline:", e);
}

// Constantes Globais
const MESES_PT = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const DIAS_SEMANA_PT = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
const DIAS_CURTOS_SEG_DOM = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

const WEEKDAY_ORDER_SEG_DOM = [
  { dow: 1, label: 'Seg' },
  { dow: 2, label: 'Ter' },
  { dow: 3, label: 'Qua' },
  { dow: 4, label: 'Qui' },
  { dow: 5, label: 'Sex' },
  { dow: 6, label: 'Sáb' },
  { dow: 0, label: 'Dom' }
];

const CARDAPIO_DIAS = [
  { key: 'seg', nome: 'Segunda-feira', dow: 1 },
  { key: 'ter', nome: 'Terça-feira', dow: 2 },
  { key: 'qua', nome: 'Quarta-feira', dow: 3 },
  { key: 'qui', nome: 'Quinta-feira', dow: 4 },
  { key: 'sex', nome: 'Sexta-feira', dow: 5 },
  { key: 'sab', nome: 'Sábado', dow: 6 },
  { key: 'dom', nome: 'Domingo', dow: 0 }
];

const MERCADO_SECOES = [
  { nome: 'Hortifrúti', emoji: '🥬' },
  { nome: 'Açougue & Frios', emoji: '🥩' },
  { nome: 'Laticínios & Padaria', emoji: '🥛' },
  { nome: 'Mercearia', emoji: '🥫' },
  { nome: 'Bebidas', emoji: '🥤' },
  { nome: 'Limpeza', emoji: '🧹' },
  { nome: 'Higiene & Bebê', emoji: '🧴' },
  { nome: 'Outros', emoji: '📦' }
];

const MERCADO_UNIDADES = ['un', 'kg', 'g', 'L', 'ml', 'pct', 'cx', 'dz'];
const MERCADO_LOJAS_PADRAO = ['Supermercado', 'Açougue', 'Feira', 'Farmácia', 'Pet Shop'];

const DEFAULT_INTEGRANTES = [
  { id: 'int_fam', nome: 'Família', emoji: '🏡', cor: '#4A7C59', fixo: true },
  { id: 'int_paulo', nome: 'Paulo', emoji: '🧔🏾', cor: '#2B6CB0', fixo: true },
  { id: 'int_isabela', nome: 'Isabela', emoji: '👩', cor: '#B83280', fixo: true },
  { id: 'int_duda', nome: 'Duda', emoji: '🌟', cor: '#C96A48', fixo: true }
];

const DEFAULT_ABASTECIMENTO = {
  veiculos: ['Carro', 'Moto'],
  ultimaTrocaOleo: {
    Carro: { km: 0, intervaloKm: 10000 },
    Moto: { km: 0, intervaloKm: 3000 }
  },
  registros: []
};

function getInitialTodayISO(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const initialTodayISO = getInitialTodayISO();

const defaultState = {
  pins: { Paulo: "1234", Isabela: "1234" },
  lastResetDate: initialTodayISO,
  integrantes: DEFAULT_INTEGRANTES,
  logisticaDefault: {
    leva: "Paulo (07:30)",
    busca: "Isabela (12:00)"
  },
  logisticaPorDia: {},
  pendencias: [
    { id: 1, texto: "Separar uniforme da natação da Duda", valor: "", done: false, enviadoFinanceiro: false },
    { id: 2, texto: "Confirmar pediatra quinta-feira", valor: "", done: true, enviadoFinanceiro: false }
  ],
  mural: [
    { id: 1, autor: "Isabela", texto: "Comprei frutas e iogurte pro lanche da escola 🍓", date: initialTodayISO },
    { id: 2, autor: "Paulo", texto: "Amanhã saio 15min mais cedo para buscar a Duda", date: initialTodayISO }
  ],
  agenda: [
    { id: 1, date: initialTodayISO, time: "08:00", categoria: "Duda", titulo: "Aula de Natação", recorrencia: "none" },
    { id: 2, date: initialTodayISO, time: "19:30", categoria: "Família", titulo: "Jantar em família", recorrencia: "none" }
  ],
  initialized: true,
  mercado: [
    { id: 1, item: "Leite integral", qtd: 2, unidade: "cx", precoUnit: 5.90, valor: "R$ 11,80", categoria: "Laticínios & Padaria", loja: "Supermercado", done: false },
    { id: 2, item: "Banana prata", qtd: 1, unidade: "kg", precoUnit: 7.50, valor: "R$ 7,50", categoria: "Hortifrúti", loja: "Supermercado", done: false }
  ],
  mercadoCatalogo: [
    { nome: "Arroz (5 kg)", categoria: "Mercearia", unidade: "pct", ultimoPreco: 0, vezes: 5 },
    { nome: "Feijão (1 kg)", categoria: "Mercearia", unidade: "pct", ultimoPreco: 0, vezes: 5 },
    { nome: "Óleo de soja (900 ml)", categoria: "Mercearia", unidade: "un", ultimoPreco: 0, vezes: 4 },
    { nome: "Azeite", categoria: "Mercearia", unidade: "un", ultimoPreco: 0, vezes: 3 },
    { nome: "Açúcar (2 kg ou 5 kg)", categoria: "Mercearia", unidade: "pct", ultimoPreco: 0, vezes: 4 },
    { nome: "Sal refinado (1 kg)", categoria: "Mercearia", unidade: "pct", ultimoPreco: 0, vezes: 3 },
    { nome: "Café em pó (500 g)", categoria: "Mercearia", unidade: "pct", ultimoPreco: 0, vezes: 5 },
    { nome: "Macarrão (espaguete / parafuso)", categoria: "Mercearia", unidade: "pct", ultimoPreco: 0, vezes: 4 },
    { nome: "Molho de tomate", categoria: "Mercearia", unidade: "un", ultimoPreco: 0, vezes: 4 },
    { nome: "Farinha de trigo (1 kg)", categoria: "Mercearia", unidade: "pct", ultimoPreco: 0, vezes: 3 },
    { nome: "Farinha de mandioca / farofa", categoria: "Mercearia", unidade: "pct", ultimoPreco: 0, vezes: 2 },
    { nome: "Fubá / flocão de milho", categoria: "Mercearia", unidade: "pct", ultimoPreco: 0, vezes: 2 },
    { nome: "Vinagre", categoria: "Mercearia", unidade: "un", ultimoPreco: 0, vezes: 2 },
    { nome: "Temperos secos (alho, cebola, caldo, orégano)", categoria: "Mercearia", unidade: "un", ultimoPreco: 0, vezes: 3 },
    { nome: "Milho verde / ervilha", categoria: "Mercearia", unidade: "un", ultimoPreco: 0, vezes: 3 },
    { nome: "Sardinha / atum em lata", categoria: "Mercearia", unidade: "un", ultimoPreco: 0, vezes: 2 },
    { nome: "Achocolatado em pó", categoria: "Mercearia", unidade: "un", ultimoPreco: 0, vezes: 4 },
    { nome: "Leite em pó", categoria: "Laticínios & Padaria", unidade: "un", ultimoPreco: 0, vezes: 3 },
    { nome: "Biscoito salgado (cream cracker)", categoria: "Mercearia", unidade: "pct", ultimoPreco: 0, vezes: 4 },
    { nome: "Biscoito doce / maisena", categoria: "Mercearia", unidade: "pct", ultimoPreco: 0, vezes: 4 },
    { nome: "Pão de forma", categoria: "Laticínios & Padaria", unidade: "pct", ultimoPreco: 0, vezes: 5 },
    { nome: "Torrada", categoria: "Laticínios & Padaria", unidade: "pct", ultimoPreco: 0, vezes: 3 },
    { nome: "Peito de frango / filé de frango", categoria: "Açougue & Frios", unidade: "kg", ultimoPreco: 0, vezes: 5 },
    { nome: "Coxa e sobrecoxa de frango", categoria: "Açougue & Frios", unidade: "kg", ultimoPreco: 0, vezes: 4 },
    { nome: "Carne moída", categoria: "Açougue & Frios", unidade: "kg", ultimoPreco: 0, vezes: 5 },
    { nome: "Carne bovina (bife / panela)", categoria: "Açougue & Frios", unidade: "kg", ultimoPreco: 0, vezes: 4 },
    { nome: "Carne suína (bisteca / lombo)", categoria: "Açougue & Frios", unidade: "kg", ultimoPreco: 0, vezes: 3 },
    { nome: "Linguiça toscana / calabresa", categoria: "Açougue & Frios", unidade: "kg", ultimoPreco: 0, vezes: 3 },
    { nome: "Salsicha", categoria: "Açougue & Frios", unidade: "kg", ultimoPreco: 0, vezes: 2 },
    { nome: "Ovos (bandeja 20 ou 30 un.)", categoria: "Laticínios & Padaria", unidade: "cx", ultimoPreco: 0, vezes: 5 },
    { nome: "Mussarela fatiada", categoria: "Açougue & Frios", unidade: "kg", ultimoPreco: 0, vezes: 5 },
    { nome: "Presunto fatiado", categoria: "Açougue & Frios", unidade: "kg", ultimoPreco: 0, vezes: 4 },
    { nome: "Requeijão cremoso", categoria: "Laticínios & Padaria", unidade: "un", ultimoPreco: 0, vezes: 4 },
    { nome: "Margarina / manteiga", categoria: "Laticínios & Padaria", unidade: "un", ultimoPreco: 0, vezes: 4 },
    { nome: "Leite integral (caixa 1 L)", categoria: "Laticínios & Padaria", unidade: "cx", ultimoPreco: 0, vezes: 5 },
    { nome: "Iogurte", categoria: "Laticínios & Padaria", unidade: "un", ultimoPreco: 0, vezes: 4 },
    { nome: "Suco concentrado / néctar", categoria: "Bebidas", unidade: "un", ultimoPreco: 0, vezes: 4 },
    { nome: "Refrigerante", categoria: "Bebidas", unidade: "un", ultimoPreco: 0, vezes: 3 },
    { nome: "Água mineral", categoria: "Bebidas", unidade: "un", ultimoPreco: 0, vezes: 4 },
    { nome: "Batata", categoria: "Hortifrúti", unidade: "kg", ultimoPreco: 0, vezes: 5 },
    { nome: "Cebola", categoria: "Hortifrúti", unidade: "kg", ultimoPreco: 0, vezes: 5 },
    { nome: "Alho", categoria: "Hortifrúti", unidade: "kg", ultimoPreco: 0, vezes: 5 },
    { nome: "Tomate", categoria: "Hortifrúti", unidade: "kg", ultimoPreco: 0, vezes: 5 },
    { nome: "Cenoura", categoria: "Hortifrúti", unidade: "kg", ultimoPreco: 0, vezes: 4 },
    { nome: "Alface / folhosos", categoria: "Hortifrúti", unidade: "un", ultimoPreco: 0, vezes: 4 },
    { nome: "Banana", categoria: "Hortifrúti", unidade: "kg", ultimoPreco: 0, vezes: 5 },
    { nome: "Maçã", categoria: "Hortifrúti", unidade: "kg", ultimoPreco: 0, vezes: 4 },
    { nome: "Laranja / limão", categoria: "Hortifrúti", unidade: "kg", ultimoPreco: 0, vezes: 4 },
    { nome: "Sabão em pó / lava-roupas líquido", categoria: "Limpeza", unidade: "un", ultimoPreco: 0, vezes: 4 },
    { nome: "Amaciante", categoria: "Limpeza", unidade: "un", ultimoPreco: 0, vezes: 4 },
    { nome: "Água sanitária", categoria: "Limpeza", unidade: "un", ultimoPreco: 0, vezes: 4 },
    { nome: "Desinfetante", categoria: "Limpeza", unidade: "un", ultimoPreco: 0, vezes: 4 },
    { nome: "Detergente líquido", categoria: "Limpeza", unidade: "un", ultimoPreco: 0, vezes: 5 },
    { nome: "Esponja dupla face", categoria: "Limpeza", unidade: "pct", ultimoPreco: 0, vezes: 3 },
    { nome: "Lã de aço", categoria: "Limpeza", unidade: "pct", ultimoPreco: 0, vezes: 2 },
    { nome: "Limpador multiuso", categoria: "Limpeza", unidade: "un", ultimoPreco: 0, vezes: 3 },
    { nome: "Saco de lixo (30 L / 50 L)", categoria: "Limpeza", unidade: "pct", ultimoPreco: 0, vezes: 4 },
    { nome: "Papel toalha", categoria: "Limpeza", unidade: "pct", ultimoPreco: 0, vezes: 4 },
    { nome: "Papel higiênico (pacote 12 ou 16 rolos)", categoria: "Higiene & Bebê", unidade: "pct", ultimoPreco: 0, vezes: 5 },
    { nome: "Sabonete", categoria: "Higiene & Bebê", unidade: "un", ultimoPreco: 0, vezes: 5 },
    { nome: "Creme dental", categoria: "Higiene & Bebê", unidade: "un", ultimoPreco: 0, vezes: 4 },
    { nome: "Escova de dentes", categoria: "Higiene & Bebê", unidade: "un", ultimoPreco: 0, vezes: 2 },
    { nome: "Shampoo", categoria: "Higiene & Bebê", unidade: "un", ultimoPreco: 0, vezes: 4 },
    { nome: "Condicionador", categoria: "Higiene & Bebê", unidade: "un", ultimoPreco: 0, vezes: 4 },
    { nome: "Desodorante", categoria: "Higiene & Bebê", unidade: "un", ultimoPreco: 0, vezes: 4 },
    { nome: "Algodão / hastes flexíveis", categoria: "Higiene & Bebê", unidade: "un", ultimoPreco: 0, vezes: 2 }
  ],
  mercadoHistorico: [],
  despesas: [
    { id: 101, date: initialTodayISO, descricao: "Feira e frutas da semana", valor: 86.50, pagoPor: "Isabela", dividido: true, status: "aprovada", enviadoFinanceiro: false },
    { id: 102, date: initialTodayISO, descricao: "Farmácia · Xarope e soro", valor: 54.00, pagoPor: "Paulo", dividido: true, status: "pendente", enviadoFinanceiro: false }
  ],
  abastecimento: JSON.parse(JSON.stringify(DEFAULT_ABASTECIMENTO)),
  casalMissoes: [
    { id: 1, titulo: "Lavar e guardar a louça do jantar", emoji: "🍽️", pontos: 2, frequenciaTipo: "diaria", diasSemana: [], diaMes: null, responsavelSugerido: "Casal", descricao: "Deixar a pia limpa e seca para o dia seguinte.", concluidaPontual: false },
    { id: 2, titulo: "Colocar o lixo para coleta", emoji: "🗑️", pontos: 2, frequenciaTipo: "semanal", diasSemana: [1, 3, 5], diaMes: null, responsavelSugerido: "Paulo", descricao: "Recolher lixos da cozinha e banheiros.", concluidaPontual: false },
    { id: 3, titulo: "Organizar a sala antes de dormir", emoji: "🛋️", pontos: 1, frequenciaTipo: "diaria", diasSemana: [], diaMes: null, responsavelSugerido: "Casal", descricao: "Guardar almofadas, controles e brinquedos.", concluidaPontual: false }
  ],
  casalMissoesHistorico: [],
  cardapioSemanal: {
    seg: { lanche: "Fruta picada, biscoito integral e suco", almoco: "Arroz, feijão, filé de frango e salada", jantar: "Sopa de legumes com macarrão" },
    ter: { lanche: "Pão de queijo e suco natural", almoco: "Arroz, feijão, carne moída e purê", jantar: "Omelete com legumes e torradas" },
    qua: { lanche: "Bolo caseiro e água de coco", almoco: "Macarrão ao sugo com almôndegas", jantar: "Caldo de feijão com torradinhas" },
    qui: { lanche: "Iogurte e banana", almoco: "Arroz, feijão, peixe grelhado e legumes", jantar: "Crepioca recheada e fruta" },
    sex: { lanche: "Sanduíche natural e suco", almoco: "Arroz, feijão, bife acebolado e salada", jantar: "Pizza caseira / lanche em família" },
    sab: { lanche: "Frutas da estação", almoco: "Almoço especial de sábado", jantar: "Lanche leve" },
    dom: { lanche: "Pipoca / fruta", almoco: "Almoço em família", jantar: "Sopa ou lanche rápido" }
  },
  documentos: [
    { id: 1, pessoa: "Duda", titulo: "Carteirinha Unimed", numero: "0045.8899.12", validade: "", linkAnexo: "", observacao: "Plano de saúde Duda", essencialDuda: true },
    { id: 2, pessoa: "Duda", titulo: "Cartão Nacional do SUS", numero: "", validade: "", linkAnexo: "", observacao: "Número do CNS da Duda", essencialDuda: true }
  ],
  checkinsApoio: {},
  saude: {
    remedios: [
      {
        id: 1,
        nome: "Amoxicilina 250mg",
        dosagem: "5 ml de 8 em 8 horas",
        intervaloHoras: 8,
        ultimaDoseTimestamp: null,
        ultimaDoseTexto: "Nenhuma dose hoje",
        responsavelUltima: "-"
      }
    ],
    historicoDoses: [],
    ficha: {
      tipoSanguineo: "O+",
      alergias: "Dipirona (evitar!)",
      pediatra: "Dra. Camila · (18) 99999-0000",
      plano: "Unimed · Cart. 0045.8899.12"
    },
    vacinas: [
      { id: 1, nome: "Influenza (Gripe) 2026", data: initialTodayISO, status: "tomada" },
      { id: 2, nome: "Reforço DTP / Poliomielite", data: getInitialTodayISO(45), status: "proxima" }
    ]
  },
  estrelasTotais: 6,
  historicoEstrelas: [
    { id: 1, date: initialTodayISO, tipo: "bonus", delta: 2, motivo: "Ajudou a organizar os brinquedos da sala sem precisar pedir", autor: "Paulo" }
  ],
  desejos: [
    { id: 1, titulo: "Escolher o filme de sexta 🎬", custo: 10, status: "pendente", motivoRecusa: "" }
  ],
  metaDestaqueId: null,
  missoes: [
    { id: 1, turno: "Manhã", titulo: "Escovar os dentes", emoji: "🪥", frequenciaTipo: "diaria", descricao: "Escovar bem os dentes de cima e de baixo por 2 minutinhos e enxaguar." },
    { id: 2, turno: "Manhã", titulo: "Arrumar a cama", emoji: "🛏️", frequenciaTipo: "diaria", descricao: "Esticar o lençol, ajeitar o travesseiro e colocar a coberta dobrada." },
    { id: 3, turno: "Tarde", titulo: "Fazer lição de casa", emoji: "📚", frequenciaTipo: "diaria", descricao: "Fazer a tarefa da escola com calma e guardar o estojo na mochila." },
    { id: 4, turno: "Noite", titulo: "Guardar os brinquedos", emoji: "🧸", frequenciaTipo: "diaria", descricao: "Recolher todos os brinquedos do chão e colocar na caixa antes de dormir." }
  ],
  missoesHistorico: {}
};
