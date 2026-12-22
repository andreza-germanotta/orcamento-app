/* =============================================
   CONTROLE ORCAMENTARIO MULTICANAL (OTB) v3.3
   Canal Loja + VD | Orcamento por Semana
   Previsao vs Real | Pedidos Regulares e Especiais
   ============================================= */

// ========== CONFIGURACAO FIREBASE ==========
console.log('APP JS VERSAO 3.3.0 - MULTICANAL & MODO DEMO LOCAL');

const firebaseConfig = {
  apiKey: "SUA_API_KEY_AQUI",
  authDomain: "SEU_AUTH_DOMAIN_AQUI",
  databaseURL: "SUA_DATABASE_URL_AQUI",
  projectId: "SEU_PROJECT_ID_AQUI",
  storageBucket: "SEU_STORAGE_BUCKET_AQUI",
  messagingSenderId: "SEU_MESSAGING_SENDER_ID_AQUI",
  appId: "SEU_APP_ID_AQUI",
  measurementId: "SEU_MEASUREMENT_ID_AQUI"
};

const LOCAL_STORAGE_KEY = 'orcamento_multicanal_demo_v1';
const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
  !firebaseConfig.apiKey.includes('SUA_API_KEY') &&
  firebaseConfig.databaseURL &&
  firebaseConfig.databaseURL.startsWith('http')
);

let db = null;
if (isFirebaseConfigured) {
  try {
    firebase.initializeApp(firebaseConfig);
    db = firebase.database();
  } catch (e) {
    console.error("Erro ao iniciar Firebase:", e);
  }
}

const MESES = [
  'Janeiro', 'Fevereiro', 'Marco', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

// ========== ESTADO GLOBAL ==========
let state = {
  mesAtual: new Date().getMonth(),
  anoAtual: new Date().getFullYear(),
  abaAtual: 'mensal',
  meses: {}
};

let isSaving = false;
let isFirstLoad = true;
let salvarTimer = null;

function mesKey() {
  return `${state.anoAtual}-${String(state.mesAtual + 1).padStart(2, '0')}`;
}

function getMesData() {
  const key = mesKey();

  if (!state.meses[key]) {
    state.meses[key] = normalizarMesData();
  } else {
    state.meses[key] = normalizarMesData(state.meses[key]);
  }

  return state.meses[key];
}

// ========== SEGURANCA / VALIDACAO ==========
function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function gerarId(prefixo = 'id') {
  const cryptoObj = window.crypto || window.msCrypto;
  if (cryptoObj && cryptoObj.randomUUID) {
    return `${prefixo}-${cryptoObj.randomUUID()}`;
  }
  return `${prefixo}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function semanaValida(semana) {
  return Number.isInteger(semana) && semana >= 0 && semana <= 4;
}

function canalValido(canal) {
  return ['Loja', 'VD', 'Ambos'].includes(canal);
}

function normalizarPedido(p = {}, prefixo = 'p') {
  const semana = Number.parseInt(p.semana, 10);
  const canal = canalValido(p.canal) ? p.canal : 'Ambos';

  return {
    id: String(p.id || gerarId(prefixo)),
    nome: String(p.nome || '').trim(),
    valor: Number(p.valor) || 0,
    canal,
    semana: semanaValida(semana) ? semana : 0,
    data: p.data || new Date().toISOString()
  };
}

function normalizarMesData(d = {}) {
  return {
    planejadoLoja: Number(d.planejadoLoja) || 0,
    planejadoVD: Number(d.planejadoVD) || 0,
    semana5ManualAtiva: Boolean(d.semana5ManualAtiva),

    semanasOrc: Array.from({ length: 5 }, (_, i) => {
      const item = d.semanasOrc?.[i];

      if (typeof item === 'number') {
        return { loja: item / 2, vd: item / 2 };
      }

      return {
        loja: Number(item?.loja) || 0,
        vd: Number(item?.vd) || 0
      };
    }),

    semanas: Array.from({ length: 5 }, (_, i) => {
      const s = d.semanas?.[i] || {};
      return {
        previsaoLoja: Number(s.previsaoLoja) || 0,
        previsaoVD: Number(s.previsaoVD) || 0,
        realLoja: Number(s.realLoja) || 0,
        realVD: Number(s.realVD) || 0,
        observacao: String(s.observacao || '')
      };
    }),

    pedidosRegulares: Array.isArray(d.pedidosRegulares)
      ? d.pedidosRegulares.map(p => normalizarPedido(p, 'r')).filter(p => p.nome && p.valor > 0)
      : [],

    pedidosEspeciais: Array.isArray(d.pedidosEspeciais)
      ? d.pedidosEspeciais.map(p => normalizarPedido(p, 'e')).filter(p => p.nome && p.valor > 0)
      : []
  };
}

function normalizarMeses(dadosNuvem = {}) {
  return Object.fromEntries(
    Object.entries(dadosNuvem || {}).map(([key, value]) => [key, normalizarMesData(value)])
  );
}

// ========== PERSISTENCIA (NUVEM OU MODO DEMO LOCAL) ==========
function gerarDadosDemoIniciais() {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = agora.getMonth();
  const keyAtual = `${ano}-${String(mes + 1).padStart(2, '0')}`;
  const mesAnt1 = mes > 0 ? `${ano}-${String(mes).padStart(2, '0')}` : `${ano - 1}-12`;
  const mesAnt2 = mes > 1 ? `${ano}-${String(mes - 1).padStart(2, '0')}` : `${ano - 1}-11`;

  return normalizarMeses({
    [mesAnt2]: {
      planejadoLoja: 240000,
      planejadoVD: 560000,
      semanasOrc: [
        { loja: 60000, vd: 140000 },
        { loja: 60000, vd: 140000 },
        { loja: 60000, vd: 140000 },
        { loja: 60000, vd: 140000 },
        { loja: 0, vd: 0 }
      ],
      semanas: [
        { previsaoLoja: 60000, previsaoVD: 140000, realLoja: 58200, realVD: 136500, observacao: 'Fechamento dentro da meta' },
        { previsaoLoja: 60000, previsaoVD: 140000, realLoja: 61400, realVD: 139000, observacao: '' },
        { previsaoLoja: 60000, previsaoVD: 140000, realLoja: 59100, realVD: 142300, observacao: '' },
        { previsaoLoja: 60000, previsaoVD: 140000, realLoja: 57800, realVD: 134900, observacao: '' },
        { previsaoLoja: 0, previsaoVD: 0, realLoja: 0, realVD: 0, observacao: '' }
      ],
      pedidosRegulares: [],
      pedidosEspeciais: []
    },
    [mesAnt1]: {
      planejadoLoja: 260000,
      planejadoVD: 620000,
      semanasOrc: [
        { loja: 65000, vd: 155000 },
        { loja: 65000, vd: 155000 },
        { loja: 65000, vd: 155000 },
        { loja: 65000, vd: 155000 },
        { loja: 0, vd: 0 }
      ],
      semanas: [
        { previsaoLoja: 65000, previsaoVD: 155000, realLoja: 63500, realVD: 151200, observacao: '' },
        { previsaoLoja: 65000, previsaoVD: 155000, realLoja: 66800, realVD: 158400, observacao: 'Reforço de campanha sazonal' },
        { previsaoLoja: 65000, previsaoVD: 155000, realLoja: 64100, realVD: 153000, observacao: '' },
        { previsaoLoja: 65000, previsaoVD: 155000, realLoja: 62900, realVD: 149800, observacao: '' },
        { previsaoLoja: 0, previsaoVD: 0, realLoja: 0, realVD: 0, observacao: '' }
      ],
      pedidosRegulares: [],
      pedidosEspeciais: []
    },
    [keyAtual]: {
      planejadoLoja: 280000,
      planejadoVD: 640000,
      semana5ManualAtiva: false,
      semanasOrc: [
        { loja: 56666.67, vd: 160000 },
        { loja: 110000, vd: 160000 },
        { loja: 56666.67, vd: 160000 },
        { loja: 56666.67, vd: 160000 },
        { loja: 0, vd: 0 }
      ],
      semanas: [
        { previsaoLoja: 58000, previsaoVD: 160000, realLoja: 52400, realVD: 151800, observacao: 'Sobra de R$ 4,2k (Loja) redistribuída via Rollover' },
        { previsaoLoja: 96000, previsaoVD: 162000, realLoja: 94500, realVD: 159200, observacao: 'Entrada do kit promocional de campanha' },
        { previsaoLoja: 58000, previsaoVD: 164000, realLoja: 0, realVD: 0, observacao: 'Aguardando faturamento NF' },
        { previsaoLoja: 54000, previsaoVD: 158000, realLoja: 0, realVD: 0, observacao: '' },
        { previsaoLoja: 0, previsaoVD: 0, realLoja: 0, realVD: 0, observacao: '' }
      ],
      pedidosRegulares: [
        { id: 'r-demo-1', nome: 'Reposição Curva A - Perfumaria', valor: 58000, canal: 'Loja', semana: 2, data: agora.toISOString() },
        { id: 'r-demo-2', nome: 'Abastecimento Ciclo Regular VD', valor: 164000, canal: 'VD', semana: 2, data: agora.toISOString() },
        { id: 'r-demo-3', nome: 'Reposição Skincare & Corpo', valor: 54000, canal: 'Loja', semana: 3, data: agora.toISOString() }
      ],
      pedidosEspeciais: [
        { id: 'e-demo-1', nome: 'Antecipação Campanha Sazonal', valor: 40000, canal: 'Loja', semana: 1, data: agora.toISOString() }
      ]
    }
  });
}

function salvarLocal() {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state.meses));
  } catch (e) {
    console.warn('Não foi possível salvar no localStorage:', e);
  }
}

function salvar() {
  const key = mesKey();
  const dadosMes = normalizarMesData(getMesData());
  state.meses[key] = dadosMes;

  if (!db) {
    salvarLocal();
    mostrarToast('Salvo localmente (Modo Demo)', 'success');
    return Promise.resolve();
  }

  isSaving = true;

  return db.ref(`dados/${key}`).set(dadosMes)
    .then(() => mostrarToast('Salvo na nuvem', 'success'))
    .catch((e) => {
      console.error('Erro ao salvar:', e);
      mostrarToast('Erro ao salvar na nuvem', 'danger');
    })
    .finally(() => {
      setTimeout(() => {
        isSaving = false;
      }, 300);
    });
}

function salvarDebounced() {
  clearTimeout(salvarTimer);
  salvarTimer = setTimeout(() => {
    salvar();
  }, 500);
}

function carregar() {
  const footerEl = document.getElementById('sync-status-footer');

  if (!db) {
    if (footerEl) {
      footerEl.textContent = '🧪 Modo Demonstração Local (Dados fictícios salvos no navegador)';
    }
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        state.meses = normalizarMeses(JSON.parse(raw));
      } else {
        state.meses = gerarDadosDemoIniciais();
        salvarLocal();
      }
    } catch {
      state.meses = gerarDadosDemoIniciais();
    }
    isFirstLoad = false;
    return;
  }

  db.ref('dados').on('value', (snapshot) => {
    if (isSaving) {
      return;
    }

    const dadosNuvem = snapshot.val() || {};
    state.meses = normalizarMeses(dadosNuvem);

    if (!isFirstLoad) {
      mostrarToast('Atualizado por outro usuario', 'info');
    }

    const el = document.activeElement;
    const isTyping = el && (el.tagName === 'INPUT' || el.tagName === 'SELECT');

    if (!isTyping) {
      atualizarVisualizacao();
    }

    isFirstLoad = false;
  });
}

function removerMesAtualNuvem() {
  if (!db) {
    salvarLocal();
    return Promise.resolve();
  }

  isSaving = true;
  return db.ref(`dados/${mesKey()}`).remove()
    .catch((e) => {
      console.error('Erro ao resetar mes:', e);
      mostrarToast('Erro ao resetar mes na nuvem', 'danger');
    })
    .finally(() => {
      setTimeout(() => {
        isSaving = false;
      }, 300);
    });
}

// ========== HELPERS ==========
function semana5Ativa() {
  const d = getMesData();
  const orc5 = lerOrc(d.semanasOrc[4]);

  if (d.semana5ManualAtiva) return true;
  if (orc5.loja > 0 || orc5.vd > 0) return true;
  if (d.pedidosRegulares.some(p => p.semana === 4)) return true;
  if (d.pedidosEspeciais.some(p => p.semana === 4)) return true;

  const s5 = d.semanas[4];
  return Boolean(s5.previsaoLoja || s5.previsaoVD || s5.realLoja || s5.realVD);
}

function fmt(v) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(Number(v) || 0);
}

function fmtInput(v) {
  const n = Number(v) || 0;
  if (n === 0) return '';

  return n.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function fmtPct(prev, real) {
  if (!prev || prev === 0) return '-';
  const p = ((real - prev) / prev) * 100;
  return (p >= 0 ? '+' : '') + p.toFixed(0) + '%';
}

function fmtVarPlanejado(planejado, real) {
  if (!planejado || planejado === 0) return '-';
  const p = ((real - planejado) / planejado) * 100;
  return (p >= 0 ? '+' : '') + p.toFixed(0) + '%';
}

function fmtData(d) {
  const data = new Date(d);
  if (Number.isNaN(data.getTime())) return '--/--';
  return data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

function pctClass(prev, real) {
  if (!prev) return '';
  const p = ((real - prev) / prev) * 100;
  if (p > 5) return 'vr-pos';
  if (p < -5) return 'vr-neg';
  return 'vr-neutro';
}

function parseMoeda(str) {
  if (str === null || str === undefined || str === '') return 0;

  let valor = str.toString().trim();
  valor = valor.replace(/[^\d.,-]/g, '');

  const temVirgula = valor.includes(',');
  const temPonto = valor.includes('.');

  if (temVirgula && temPonto) {
    // Ex: 1.234,56 -> 1234.56
    valor = valor.replace(/\./g, '').replace(',', '.');
  } else if (temVirgula) {
    // Ex: 1234,56 -> 1234.56
    valor = valor.replace(',', '.');
  } else if (temPonto) {
    const partes = valor.split('.');
    const ultimaParte = partes[partes.length - 1];

    // Ex: 1.234 ou 12.345 ou 123.456 -> separador de milhar
    if (partes.length > 1 && ultimaParte.length === 3) {
      valor = valor.replace(/\./g, '');
    }
  }

  const num = Number(valor);
  return Number.isFinite(num) ? num : 0;
}

function mostrarToast(msg, tipo = 'success') {
  document.querySelectorAll('.toast').forEach(t => t.remove());

  const t = document.createElement('div');
  t.className = `toast toast-${tipo}`;
  t.textContent = msg;
  document.body.appendChild(t);

  setTimeout(() => t.remove(), 3000);
}

function lerOrc(orcItem = {}) {
  if (typeof orcItem === 'number') {
    return { loja: orcItem / 2, vd: orcItem / 2 };
  }

  return {
    loja: Number(orcItem?.loja) || 0,
    vd: Number(orcItem?.vd) || 0
  };
}

function orcTotal(orcItem) {
  const o = lerOrc(orcItem);
  return o.loja + o.vd;
}

function saldoCor(saldo, orc) {
  if (saldo < 0) return 'vr-neg';
  if (orc > 0 && saldo < orc * 0.2) return 'vr-neutro';
  return 'vr-pos';
}

function limparInput(el) {
  const raw = parseMoeda(el.value);
  // Ao focar, mostra o número puro sem formatacão para facilitar a edicao
  el.value = raw !== 0 ? raw : '';
}

function formatarInput(el) {
  const raw = parseMoeda(el.value);
  el.value = raw !== 0 ? fmtInput(raw) : '';
}

function preencherOrcamentoSemanalAutomatico() {
  const d = getMesData();
  let alterou = false;

  const semanasAtivas = 4; // Semana 5 continua opcional

  ['loja', 'vd'].forEach(canal => {
    const planejado = canal === 'loja' ? d.planejadoLoja : d.planejadoVD;

    if (planejado <= 0) return;

    const semanasZeradas = d.semanasOrc
      .slice(0, semanasAtivas)
      .every(o => (lerOrc(o)[canal] || 0) === 0);

    if (!semanasZeradas) return;

    const valorSemana = planejado / semanasAtivas;

    for (let i = 0; i < semanasAtivas; i++) {
      const orc = lerOrc(d.semanasOrc[i]);
      orc[canal] = valorSemana;
      d.semanasOrc[i] = orc;
    }

    alterou = true;
  });

  return alterou;
}
// ========== CALCULOS ==========
function getSemanasOrcAjustadas() {
  const d = getMesData();

  // Começa com o orçamento base salvo
  const matriz = Array.from({ length: 5 }, (_, i) => {
    const orc = lerOrc(d.semanasOrc[i]);
    return {
      loja: Number(orc.loja) || 0,
      vd: Number(orc.vd) || 0
    };
  });

  const aplicarEspecial = (pedido, cnl, valorCanal) => {
    const semanaIndex = pedido.semana;
    const n = (semana5Ativa() || semanaIndex === 4) ? 5 : 4;

    const pagadoras = [];

    for (let i = 0; i < n; i++) {
      if (i === semanaIndex) continue;

      const real = cnl === 'loja'
        ? d.semanas[i].realLoja
        : d.semanas[i].realVD;

      // Só semanas abertas podem compensar
      if (!(real > 0)) {
        pagadoras.push(i);
      }
    }

    // Regra 20/80: a semana do pedido absorve 20% do custo,
    // as outras semanas abertas absorvem os 80% restantes.
    const parcela20 = valorCanal * 0.20;
    const parcela80 = valorCanal * 0.80;

    // Semana do pedido: ganha o valor integral do pedido, mas cede 20% de volta ao equilíbrio
    matriz[semanaIndex][cnl] += valorCanal - parcela20;

    if (pagadoras.length > 0) {
      // Outras semanas abertas pagam os 80% restantes dividido entre elas
      const descontoOutras = parcela80 / pagadoras.length;
      pagadoras.forEach(i => {
        matriz[i][cnl] -= descontoOutras;
      });
    } else {
      // Sem outras semanas abertas: a própria semana absorve os 80% restantes
      matriz[semanaIndex][cnl] -= parcela80;
    }
  };

  d.pedidosEspeciais.forEach(p => {
    const valor = Number(p.valor) || 0;
    if (valor <= 0) return;

    if (p.canal === 'Loja') {
      aplicarEspecial(p, 'loja', valor);
    } else if (p.canal === 'VD') {
      aplicarEspecial(p, 'vd', valor);
    } else if (p.canal === 'Ambos') {
      aplicarEspecial(p, 'loja', valor / 2);
      aplicarEspecial(p, 'vd', valor / 2);
    }
  });

  return matriz;
}


function getRollovers(canal, semanasOrcBase = null) {
  const d = getMesData();
  const n = semana5Ativa() ? 5 : 4;
  const rollovers = Array(n).fill(0);
  const efetivos = Array(n).fill(0);

  const base = semanasOrcBase || d.semanasOrc;

  for (let i = 0; i < n; i++) {
    efetivos[i] = lerOrc(base[i])[canal] || 0;
  }

  for (let i = 0; i < n - 1; i++) {
    const realFaturado = canal === 'loja'
      ? d.semanas[i].realLoja
      : d.semanas[i].realVD;

    if (realFaturado > 0) {
      const leftover = efetivos[i] - realFaturado;
      efetivos[i] = realFaturado;

      const remainingWeeks = n - 1 - i;

      if (remainingWeeks > 0) {
        const spread = leftover / remainingWeeks;

        for (let j = i + 1; j < n; j++) {
          rollovers[j] += spread;
          efetivos[j] += spread;
        }
      }
    }
  }

  return { efetivos, rollovers };
}

function getOrcamentosEfetivosPorSemana() {
  const semanasOrcAjustadas = getSemanasOrcAjustadas();

  const { efetivos: efLoja } = getRollovers('loja', semanasOrcAjustadas);
  const { efetivos: efVD } = getRollovers('vd', semanasOrcAjustadas);

  return Array.from({ length: 5 }, (_, i) => ({
    loja: efLoja[i] || 0,
    vd: efVD[i] || 0
  }));
}

function getPedidosEspeciaisSemana(idx, canal = null) {
  const d = getMesData();

  return d.pedidosEspeciais.filter(p => {
    if (p.semana !== idx) return false;

    if (!canal) return true;
    if (canal === 'Loja') return p.canal === 'Loja' || p.canal === 'Ambos';
    if (canal === 'VD') return p.canal === 'VD' || p.canal === 'Ambos';

    return false;
  });
}

function renderBadgeEspecialSemana(idx, canal = null) {
  const especiais = getPedidosEspeciaisSemana(idx, canal);

  if (especiais.length === 0) return '';

  return especiais.map(p => {
    const nome = escapeHtml(p.nome && p.nome.trim() ? p.nome : 'Pedido sem nome');

    let valorCanal = Number(p.valor) || 0;

    if (canal && p.canal === 'Ambos') {
      valorCanal = valorCanal / 2;
    }

    return `
      <div style="
        margin-top:6px;
        display:inline-flex;
        align-items:center;
        gap:6px;
        font-size:0.72rem;
        font-weight:700;
        color:var(--accent-yellow);
        background:rgba(255, 193, 7, 0.10);
        border:1px solid rgba(255, 193, 7, 0.25);
        border-radius:999px;
        padding:4px 8px;
        white-space:nowrap;
      ">
        ⭐ ${nome} <span style="opacity:0.8">(${fmt(valorCanal)})</span>
      </div>
    `;
  }).join('');
}

function gastoSemana(idx) {
  const d = getMesData();
  const s = d.semanas[idx] || {};
  let loja = 0;
  let vd = 0;

  const temRealLoja = s.realLoja > 0;
  const temRealVD = s.realVD > 0;

  if (temRealLoja) loja = s.realLoja;
  if (temRealVD) vd = s.realVD;

  if (!temRealLoja || !temRealVD) {
    let calcLoja = 0;
    let calcVD = 0;
    const todos = [...d.pedidosRegulares, ...d.pedidosEspeciais];

    todos.forEach(p => {
      if (p.semana !== idx) return;
      if (p.canal === 'Loja') calcLoja += p.valor;
      else if (p.canal === 'VD') calcVD += p.valor;
      else {
        calcLoja += p.valor / 2;
        calcVD += p.valor / 2;
      }
    });

    if (!temRealLoja) loja = calcLoja;
    if (!temRealVD) vd = calcVD;
  }

  return { loja, vd, total: loja + vd };
}

function gastoSemanaTotal(idx) {
  return gastoSemana(idx).total;
}

function gastoTotal() {
  const n = semana5Ativa() ? 5 : 4;
  let total = 0;

  for (let i = 0; i < n; i++) {
    total += gastoSemana(i).total;
  }

  return total;
}

function ratearPedidoEspecial(valor, canal, semanaIndex, operacao = 'adicionar') {
  const d = getMesData();
  const sinal = operacao === 'adicionar' ? 1 : -1;
  const valorRateio = valor * sinal;
  const n = (semana5Ativa() || semanaIndex === 4) ? 5 : 4;

  const aplicarRateio = (cnl, vRateio) => {
    const outrasAbertas = [];

    for (let i = 0; i < n; i++) {
      if (i === semanaIndex) continue;

      const real = cnl === 'loja'
        ? d.semanas[i].realLoja
        : d.semanas[i].realVD;

      if (!(real > 0)) {
        outrasAbertas.push(i);
      }
    }

    const pagadoras = outrasAbertas.length > 0 ? outrasAbertas : [semanaIndex];
    const desconto = vRateio / pagadoras.length;

    for (let i = 0; i < n; i++) {
      const orc = lerOrc(d.semanasOrc[i]);

      if (i === semanaIndex) {
        orc[cnl] += vRateio;
      }

      if (pagadoras.includes(i)) {
        orc[cnl] -= desconto;
      }

      d.semanasOrc[i] = orc;
    }
  };

  if (canal === 'Loja' || canal === 'Ambos') {
    aplicarRateio('loja', canal === 'Ambos' ? valorRateio / 2 : valorRateio);
  }

  if (canal === 'VD' || canal === 'Ambos') {
    aplicarRateio('vd', canal === 'Ambos' ? valorRateio / 2 : valorRateio);
  }
}

function reequilibrarPedidosEspeciaisDoMes() {
  const d = getMesData();

  // Recria a base semanal a partir do orçamento planejado.
  // Mantém a regra original do app: planejamento dividido nas 4 primeiras semanas.
  d.semanasOrc = Array.from({ length: 5 }, () => ({
    loja: 0,
    vd: 0
  }));

  for (let i = 0; i < 4; i++) {
    d.semanasOrc[i] = {
      loja: d.planejadoLoja > 0 ? d.planejadoLoja / 4 : 0,
      vd: d.planejadoVD > 0 ? d.planejadoVD / 4 : 0
    };
  }

  // Aplica novamente todos os pedidos especiais existentes.
  d.pedidosEspeciais.forEach(p => {
    ratearPedidoEspecial(p.valor, p.canal, p.semana, 'adicionar');
  });
}


function mesKeyAnoMes(ano, mesIndex) {
  return `${ano}-${String(mesIndex + 1).padStart(2, '0')}`;
}

function getMesDataAno(ano, mesIndex) {
  const key = mesKeyAnoMes(ano, mesIndex);
  return normalizarMesData(state.meses[key] || {});
}

function semana5AtivaData(d) {
  const orc5 = lerOrc(d.semanasOrc[4]);

  if (d.semana5ManualAtiva) return true;
  if (orc5.loja > 0 || orc5.vd > 0) return true;
  if (d.pedidosRegulares.some(p => p.semana === 4)) return true;
  if (d.pedidosEspeciais.some(p => p.semana === 4)) return true;

  const s5 = d.semanas[4];
  return Boolean(s5.previsaoLoja || s5.previsaoVD || s5.realLoja || s5.realVD);
}

function gastoSemanaData(d, idx) {
  const s = d.semanas[idx] || {};
  let loja = 0;
  let vd = 0;

  const temRealLoja = s.realLoja > 0;
  const temRealVD = s.realVD > 0;

  if (temRealLoja) loja = s.realLoja;
  if (temRealVD) vd = s.realVD;

  if (!temRealLoja || !temRealVD) {
    let calcLoja = 0;
    let calcVD = 0;
    const todos = [...d.pedidosRegulares, ...d.pedidosEspeciais];

    todos.forEach(p => {
      if (p.semana !== idx) return;
      if (p.canal === 'Loja') calcLoja += p.valor;
      else if (p.canal === 'VD') calcVD += p.valor;
      else {
        calcLoja += p.valor / 2;
        calcVD += p.valor / 2;
      }
    });

    if (!temRealLoja) loja = calcLoja;
    if (!temRealVD) vd = calcVD;
  }

  return { loja, vd, total: loja + vd };
}

function gastoTotalData(d) {
  const n = semana5AtivaData(d) ? 5 : 4;
  let loja = 0;
  let vd = 0;

  for (let i = 0; i < n; i++) {
    const g = gastoSemanaData(d, i);
    loja += g.loja;
    vd += g.vd;
  }

  return { loja, vd, total: loja + vd };
}

function calcConsolidadoMesData(d) {
  let prevLoja = 0;
  let prevVD = 0;
  let realLoja = 0;
  let realVD = 0;

  d.semanas.forEach(s => {
    prevLoja += s.previsaoLoja;
    prevVD += s.previsaoVD;
    realLoja += s.realLoja;
    realVD += s.realVD;
  });

  const gasto = gastoTotalData(d);

  return {
    planejadoLoja: d.planejadoLoja,
    planejadoVD: d.planejadoVD,
    planejadoTotal: d.planejadoLoja + d.planejadoVD,
    prevLoja,
    prevVD,
    prevTotal: prevLoja + prevVD,
    realLoja,
    realVD,
    realTotal: realLoja + realVD,
    gastoLoja: gasto.loja,
    gastoVD: gasto.vd,
    gastoTotal: gasto.total
  };
}

function semanasComRealFaturado(d) {
  return d.semanas.filter(s =>
    (Number(s.realLoja) || 0) > 0 &&
    (Number(s.realVD) || 0) > 0
  ).length;
}

function mesDeveEntrarNoConsolidadoAno(ano, mesIndex, d) {
  const semanasFechadas = semanasComRealFaturado(d);

  const temAlgumValor =
    d.planejadoLoja > 0 ||
    d.planejadoVD > 0 ||
    d.semanas.some(s =>
      s.previsaoLoja > 0 ||
      s.previsaoVD > 0 ||
      s.realLoja > 0 ||
      s.realVD > 0
    );

  if (temAlgumValor && semanasFechadas < 2) {
    return false;
  }

  return true;
}


function calcConsolidadoAno(ano = state.anoAtual) {
  const total = {
    planejadoLoja: 0, planejadoVD: 0, planejadoTotal: 0,
    prevLoja: 0, prevVD: 0, prevTotal: 0,
    realLoja: 0, realVD: 0, realTotal: 0,
    gastoLoja: 0, gastoVD: 0, gastoTotal: 0
  };

  const meses = MESES.map((nome, mesIndex) => {
    const d = getMesDataAno(ano, mesIndex);
    const mostrarValores = mesDeveEntrarNoConsolidadoAno(ano, mesIndex, d);

    const c = mostrarValores
      ? calcConsolidadoMesData(d)
      : {
          planejadoLoja: 0,
          planejadoVD: 0,
          planejadoTotal: 0,
          prevLoja: 0,
          prevVD: 0,
          prevTotal: 0,
          realLoja: 0,
          realVD: 0,
          realTotal: 0,
          gastoLoja: 0,
          gastoVD: 0,
          gastoTotal: 0
        };

    Object.keys(total).forEach(k => {
      total[k] += c[k] || 0;
    });

    return {
      mesIndex,
      nome,
      mostrarValores,
      semanasRealFaturado: semanasComRealFaturado(d),
      ...c,
      saldoTotal: c.planejadoTotal - c.realTotal,
      saldoLoja: c.planejadoLoja - c.realLoja,
      saldoVD: c.planejadoVD - c.realVD
    };
  });

  total.saldoTotal = total.planejadoTotal - total.realTotal;
  total.saldoLoja = total.planejadoLoja - total.realLoja;
  total.saldoVD = total.planejadoVD - total.realVD;

  return { ano, meses, total };
}


function calcConsolidado() {
  const d = getMesData();
  let prevLoja = 0;
  let prevVD = 0;
  let realLoja = 0;
  let realVD = 0;

  d.semanas.forEach(s => {
    prevLoja += s.previsaoLoja;
    prevVD += s.previsaoVD;
    realLoja += s.realLoja;
    realVD += s.realVD;
  });

  // Soma dos pedidos especiais por canal
  let espLoja = 0;
  let espVD = 0;
  d.pedidosEspeciais.forEach(p => {
    const v = Number(p.valor) || 0;
    if (p.canal === 'Loja') espLoja += v;
    else if (p.canal === 'VD') espVD += v;
    else { espLoja += v / 2; espVD += v / 2; }
  });

  // Projeção: para semanas fechadas usa real, para abertas usa gasto calculado (pedidos)
  const n = semana5Ativa() ? 5 : 4;
  let projecaoLoja = 0;
  let projecaoVD = 0;
  for (let i = 0; i < n; i++) {
    const s = d.semanas[i];
    const g = gastoSemana(i);
    projecaoLoja += s.realLoja > 0 ? s.realLoja : g.loja;
    projecaoVD += s.realVD > 0 ? s.realVD : g.vd;
  }

  return {
    planejadoLoja: d.planejadoLoja,
    planejadoVD: d.planejadoVD,
    planejadoTotal: d.planejadoLoja + d.planejadoVD,
    espLoja,
    espVD,
    espTotal: espLoja + espVD,
    prevLoja,
    prevVD,
    prevTotal: prevLoja + prevVD,
    realLoja,
    realVD,
    realTotal: realLoja + realVD,
    projecaoLoja,
    projecaoVD,
    projecaoTotal: projecaoLoja + projecaoVD
  };
}

// ========== RENDERIZACAO ==========
function renderizar() {
  if (state.abaAtual === 'anual') {
    renderConsolidadoAno();
    return;
  }

  renderConsolidado();
  renderSemanas();
  renderPedidos();
  renderAlerta();
}

function renderConsolidado() {
  const c = calcConsolidado();
  document.getElementById('stat-plan-loja').textContent = fmt(c.planejadoLoja);
  document.getElementById('stat-plan-vd').textContent = fmt(c.planejadoVD);
  document.getElementById('stat-plan-total').textContent = fmt(c.planejadoTotal);

  // Barra de progresso: mostra gasto atual e projeção
  const gastoAtual = gastoTotal();
  const pctAtual = c.planejadoTotal > 0 ? (gastoAtual / c.planejadoTotal) * 100 : 0;
  const pctProj = c.planejadoTotal > 0 ? (c.projecaoTotal / c.planejadoTotal) * 100 : 0;
  const pctClamped = Math.min(pctAtual, 100);
  const pctProjClamped = Math.min(pctProj, 100);

  let cor = 'progress-green';
  if (pctProj > 100) cor = 'progress-red';
  else if (pctProj > 80) cor = 'progress-yellow';

  document.getElementById('progress-container').className = `progress-container ${cor}`;
  document.getElementById('progress-fill').style.width = pctClamped + '%';
  document.getElementById('progress-pct').textContent = pctAtual.toFixed(1) + '%';

  // Barra de projeção (pontilhada)
  let barraProj = document.getElementById('progress-fill-proj');
  if (!barraProj) {
    barraProj = document.createElement('div');
    barraProj.id = 'progress-fill-proj';
    barraProj.style.cssText = `
      position:absolute;top:0;left:0;height:100%;
      border-right:2px dashed rgba(255,255,255,0.8);
      background:rgba(255,255,255,0.12);
      pointer-events:none;
      transition:width 0.5s ease;
      border-radius:8px;
    `;
    document.getElementById('progress-fill').parentElement.style.position = 'relative';
    document.getElementById('progress-fill').parentElement.appendChild(barraProj);
  }
  barraProj.style.width = pctProjClamped + '%';
  barraProj.title = `Projeção de gasto ao fim do mês: ${fmt(c.projecaoTotal)} (${pctProj.toFixed(1)}%)`;

  // Rótulo de projeção
  let labelProj = document.getElementById('progress-proj-label');
  if (!labelProj) {
    labelProj = document.createElement('div');
    labelProj.id = 'progress-proj-label';
    labelProj.style.cssText = `
      font-size:0.75rem;
      color:var(--text-secondary);
      margin-top:4px;
      text-align:right;
    `;
    document.getElementById('progress-container').appendChild(labelProj);
  }
  const diffProj = c.projecaoTotal - c.planejadoTotal;
  const sinalProj = diffProj >= 0 ? '+' : '';
  labelProj.innerHTML = `📈 Realizado: <strong style="color:${pctProj > 100 ? 'var(--accent-red)' : pctProj > 80 ? 'var(--accent-yellow)' : 'var(--accent-green)'}">${fmt(c.projecaoTotal)}</strong> <span style="font-size:0.7rem">(${sinalProj}${fmt(diffProj)} vs planejado)</span>`;

  // Tabela consolidada com nova coluna de Pedido Especial
  const tbody = document.getElementById('tbody-consolidado');
  tbody.innerHTML = `
    <tr>
      <td>Canal Loja</td>
      <td>${fmt(c.planejadoLoja)}</td>
      <td style="color:var(--accent-yellow);font-weight:600">${c.espLoja > 0 ? fmt(c.espLoja) : '-'}</td>
      <td>${fmt(c.prevLoja)}</td>
      <td>${fmt(c.realLoja)}</td>
      <td class="${pctClass(c.prevLoja, c.realLoja)}">${fmtPct(c.prevLoja, c.realLoja)}</td>
    </tr>
    <tr>
      <td>Canal VD</td>
      <td>${fmt(c.planejadoVD)}</td>
      <td style="color:var(--accent-yellow);font-weight:600">${c.espVD > 0 ? fmt(c.espVD) : '-'}</td>
      <td>${fmt(c.prevVD)}</td>
      <td>${fmt(c.realVD)}</td>
      <td class="${pctClass(c.prevVD, c.realVD)}">${fmtPct(c.prevVD, c.realVD)}</td>
    </tr>
    <tr class="row-total">
      <td><strong>Consolidado do Grupo</strong></td>
      <td><strong>${fmt(c.planejadoTotal)}</strong></td>
      <td style="color:var(--accent-yellow);font-weight:600"><strong>${c.espTotal > 0 ? fmt(c.espTotal) : '-'}</strong></td>
      <td><strong>${fmt(c.prevTotal)}</strong></td>
      <td><strong>${fmt(c.realTotal)}</strong></td>
      <td class="${pctClass(c.prevTotal, c.realTotal)}"><strong>${fmtPct(c.prevTotal, c.realTotal)}</strong></td>
    </tr>`;
}


function renderConsolidadoAno() {
  const elAno = document.getElementById('current-year');
  const tbodyMeses = document.getElementById('tbody-consolidado-ano');
  const tbodyCanais = document.getElementById('tbody-consolidado-canais-ano');

  if (!elAno || !tbodyMeses) return;

  const { ano, meses, total } = calcConsolidadoAno();
  elAno.textContent = ano;

  tbodyMeses.innerHTML = meses.map(m => {
  if (!m.mostrarValores) {
    return `
      <tr>
        <td><strong>${m.nome}</strong></td>
        <td>${fmt(0)}</td>
        <td>${fmt(0)}</td>
        <td>${fmt(0)}</td>
        <td class="${saldoCor(0, 0)}">${fmt(0)}</td>
        <td>-</td>
      </tr>`;
  }

  return `
    <tr>
      <td><strong>${m.nome}</strong></td>
      <td>${fmt(m.planejadoTotal)}</td>
      <td>${fmt(m.prevTotal)}</td>
      <td>${fmt(m.realTotal)}</td>
      <td class="${saldoCor(m.saldoTotal, m.planejadoTotal)}">${fmt(m.saldoTotal)}</td>
      <td class="${pctClass(m.planejadoTotal, m.realTotal)}">${fmtVarPlanejado(m.planejadoTotal, m.realTotal)}</td>
    </tr>`;
}).join('') + `
  <tr class="row-total">
    <td><strong>Total do Ano</strong></td>
    <td><strong>${fmt(total.planejadoTotal)}</strong></td>
    <td><strong>${fmt(total.prevTotal)}</strong></td>
    <td><strong>${fmt(total.realTotal)}</strong></td>
    <td class="${saldoCor(total.saldoTotal, total.planejadoTotal)}"><strong>${fmt(total.saldoTotal)}</strong></td>
    <td class="${pctClass(total.planejadoTotal, total.realTotal)}"><strong>${fmtVarPlanejado(total.planejadoTotal, total.realTotal)}</strong></td>
  </tr>`;

  if (tbodyCanais) {
    const linhas = [
      { nome: 'Canal Loja', planejado: total.planejadoLoja, previsao: total.prevLoja, real: total.realLoja, saldo: total.saldoLoja },
      { nome: 'Canal VD', planejado: total.planejadoVD, previsao: total.prevVD, real: total.realVD, saldo: total.saldoVD },
      { nome: 'Consolidado do Grupo', planejado: total.planejadoTotal, previsao: total.prevTotal, real: total.realTotal, saldo: total.saldoTotal, total: true }
    ];

    tbodyCanais.innerHTML = linhas.map(l => `
      <tr class="${l.total ? 'row-total' : ''}">
        <td><strong>${l.nome}</strong></td>
        <td>${l.total ? `<strong>${fmt(l.planejado)}</strong>` : fmt(l.planejado)}</td>
        <td>${l.total ? `<strong>${fmt(l.previsao)}</strong>` : fmt(l.previsao)}</td>
        <td>${l.total ? `<strong>${fmt(l.real)}</strong>` : fmt(l.real)}</td>
        <td class="${saldoCor(l.saldo, l.planejado)}">${l.total ? `<strong>${fmt(l.saldo)}</strong>` : fmt(l.saldo)}</td>
        <td class="${pctClass(l.planejado, l.real)}">${l.total ? `<strong>${fmtVarPlanejado(l.planejado, l.real)}</strong>` : fmtVarPlanejado(l.planejado, l.real)}</td>
      </tr>`).join('');
  }
}

function renderTabelaOrcamento() {
  const d = getMesData();
  const tbody = document.getElementById('tbody-orcamento');
  let totOrcLoja = 0;
  let totOrcVD = 0;
  let totGastoLoja = 0;
  let totGastoVD = 0;
  let rows = '';

  const semanasOrcAjustadas = getSemanasOrcAjustadas();

  const { efetivos: efLoja, rollovers: rollLoja } = getRollovers('loja', semanasOrcAjustadas);
  const { efetivos: efVD, rollovers: rollVD } = getRollovers('vd', semanasOrcAjustadas);

semanasOrcAjustadas.forEach((orcRaw, i) => {
    const is5 = i === 4;
    const ativa = !is5 || semana5Ativa();
    const orc = { loja: efLoja[i] || 0, vd: efVD[i] || 0 };
    const gasto = gastoSemana(i);
    const orcTot = orc.loja + orc.vd;
    const saldoLoja = orc.loja - gasto.loja;
    const saldoVD = orc.vd - gasto.vd;
    const saldoTot = orcTot - gasto.total;

    if (ativa) {
      totOrcLoja += orc.loja;
      totOrcVD += orc.vd;
      totGastoLoja += gasto.loja;
      totGastoVD += gasto.vd;
    }

    const labelExtra = is5 ? ' <span style="font-size:0.7rem;color:var(--text-muted);background:rgba(255,255,255,0.05);padding:2px 7px;border-radius:10px;">Opcional</span>' : '';
    const ph = is5 ? 'Opcional' : '0';
    const fechadoLoja = d.semanas[i].realLoja > 0;
    const fechadoVD = d.semanas[i].realVD > 0;
    const badgeLoja = rollLoja[i] !== 0 ? `<div style="font-size:0.75rem;margin-top:4px;color:${rollLoja[i] > 0 ? 'var(--accent-green)' : 'var(--accent-red)'}">${rollLoja[i] > 0 ? '+' : ''}${fmt(rollLoja[i])} (rolagem)</div>` : '';
    const badgeVD = rollVD[i] !== 0 ? `<div style="font-size:0.75rem;margin-top:4px;color:${rollVD[i] > 0 ? 'var(--accent-green)' : 'var(--accent-red)'}">${rollVD[i] > 0 ? '+' : ''}${fmt(rollVD[i])} (rolagem)</div>` : '';

    rows += `<tr>
      <td rowspan="3" style="vertical-align:middle;font-weight:600">Sem. ${i + 1}${labelExtra}</td>
      <td style="font-size:0.8rem;color:var(--accent-blue)">Loja ${fechadoLoja ? '🔒' : ''}</td>
      <td>
        <input type="text" class="input-cell" value="${fmtInput(orc.loja)}" placeholder="${ph}" ${fechadoLoja ? 'disabled title="Semana fechada no Real Faturado"' : ''}
          onfocus="limparInput(this)" onblur="atualizarOrcSemana(${i},'loja',this.value)" onkeydown="if(event.key==='Enter')this.blur()">
        ${badgeLoja}
      </td>
      <td>${ativa ? fmt(gasto.loja) : '-'}</td>
      <td class="${ativa ? saldoCor(saldoLoja, orc.loja) : ''}">${ativa ? fmt(saldoLoja) : '-'}</td>
    </tr>`;

    rows += `<tr>
      <td style="font-size:0.8rem;color:var(--accent-purple)">VD ${fechadoVD ? '🔒' : ''}</td>
      <td>
        <input type="text" class="input-cell" value="${fmtInput(orc.vd)}" placeholder="${ph}" ${fechadoVD ? 'disabled title="Semana fechada no Real Faturado"' : ''}
          onfocus="limparInput(this)" onblur="atualizarOrcSemana(${i},'vd',this.value)" onkeydown="if(event.key==='Enter')this.blur()">
        ${badgeVD}
      </td>
      <td>${ativa ? fmt(gasto.vd) : '-'}</td>
      <td class="${ativa ? saldoCor(saldoVD, orc.vd) : ''}">${ativa ? fmt(saldoVD) : '-'}</td>
    </tr>`;

    rows += `<tr class="row-subtotal">
      <td style="font-weight:700;font-size:0.8rem">Total</td>
      <td><strong>${fmt(orcTot)}</strong></td>
      <td><strong>${ativa ? fmt(gasto.total) : '-'}</strong></td>
      <td class="${ativa ? saldoCor(saldoTot, orcTot) : ''}"><strong>${ativa ? fmt(saldoTot) : '-'}</strong></td>
    </tr>`;
  });

  const totOrc = totOrcLoja + totOrcVD;
  const totGasto = totGastoLoja + totGastoVD;
  const totSaldo = totOrc - totGasto;

  rows += `<tr class="row-total">
    <td colspan="2"><strong>Total Geral</strong></td>
    <td><strong>${fmt(totOrc)}</strong></td>
    <td><strong>${fmt(totGasto)}</strong></td>
    <td class="${saldoCor(totSaldo, totOrc)}"><strong>${fmt(totSaldo)}</strong></td>
  </tr>`;

  tbody.innerHTML = rows;
}

function renderSemanas() {
  const d = getMesData();
  const container = document.getElementById('semanas-container');
  const orcamentos = getOrcamentosEfetivosPorSemana();

  container.innerHTML = d.semanas.map((s, i) => {
    if (i === 4 && !semana5Ativa()) return '';

    const prevT = s.previsaoLoja + s.previsaoVD;
    const realT = s.realLoja + s.realVD;

    const orcLoja = orcamentos[i]?.loja || 0;
    const orcVD = orcamentos[i]?.vd || 0;
    const orcGrupo = orcLoja + orcVD;

    const btnDesativar5 = i === 4
      ? `<button type="button" onclick="desativarSemana5()" title="Desfazer 5ª Semana"
           style="margin-left:auto;padding:4px 12px;font-size:0.76rem;border-radius:6px;border:1px solid var(--accent-red);background:transparent;color:var(--accent-red);cursor:pointer;"
         >❌ Desativar 5ª Semana</button>`
      : '';

    const obsValor = escapeHtml(s.observacao || '');

    return `<div class="card semana-card">
      <div class="semana-header" style="display:flex;align-items:center;gap:8px;">
        <span class="semana-titulo">📅 ${i + 1}ª Semana</span>
        ${btnDesativar5}
      </div>
      <div class="table-scroll">
        <table class="tabela-semana">
          <thead>
            <tr>
              <th>Canal</th>
              <th>Previsao Pedido</th>
              <th>Real Faturado</th>
              <th>VR% / Status</th>
              <th style="min-width:160px;">Observação</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <strong>Canal Loja</strong>
                <span style="font-size:0.78rem;color:var(--accent-blue)">
                  (${fmt(orcLoja)})
                </span>
              </td>
              <td>
                <input type="text" class="input-cell" value="${fmtInput(s.previsaoLoja)}" placeholder="0"
                  onfocus="limparInput(this)"
                  onblur="atualizarSemana(${i},'previsaoLoja',this.value)"
                  onkeydown="if(event.key==='Enter')this.blur()">
              </td>
              <td>
                <input type="text" class="input-cell" value="${fmtInput(s.realLoja)}" placeholder="0"
                  onfocus="limparInput(this)"
                  onblur="atualizarSemana(${i},'realLoja',this.value)"
                  onkeydown="if(event.key==='Enter')this.blur()">
              </td>
              <td class="${pctClass(s.previsaoLoja, s.realLoja)}">
                <div>${fmtPct(s.previsaoLoja, s.realLoja)}</div>
                ${renderBadgeEspecialSemana(i, 'Loja')}
              </td>
              <td rowspan="3" style="vertical-align:top;padding-top:8px;">
                <textarea
                  placeholder="Anotações da semana..."
                  onblur="atualizarObservacaoSemana(${i}, this.value)"
                  style="width:100%;min-height:70px;resize:vertical;background:var(--bg-input);border:1px solid var(--border);border-radius:8px;padding:8px;color:var(--text-primary);font-size:0.82rem;font-family:inherit;box-sizing:border-box;"
                >${obsValor}</textarea>
              </td>
            </tr>

            <tr>
              <td>
                <strong>Canal VD</strong>
                <span style="font-size:0.78rem;color:var(--accent-purple)">
                  (${fmt(orcVD)})
                </span>
              </td>
              <td>
                <input type="text" class="input-cell" value="${fmtInput(s.previsaoVD)}" placeholder="0"
                  onfocus="limparInput(this)"
                  onblur="atualizarSemana(${i},'previsaoVD',this.value)"
                  onkeydown="if(event.key==='Enter')this.blur()">
              </td>
              <td>
                <input type="text" class="input-cell" value="${fmtInput(s.realVD)}" placeholder="0"
                  onfocus="limparInput(this)"
                  onblur="atualizarSemana(${i},'realVD',this.value)"
                  onkeydown="if(event.key==='Enter')this.blur()">
              </td>
              <td class="${pctClass(s.previsaoVD, s.realVD)}">
                <div>${fmtPct(s.previsaoVD, s.realVD)}</div>
                ${renderBadgeEspecialSemana(i, 'VD')}
              </td>
            </tr>

            <tr class="row-total">
              <td>
                <strong>Orcamento Grupo</strong>
                <span style="font-size:0.78rem;color:var(--text-muted)">
                  (${fmt(orcGrupo)})
                </span>
              </td>
              <td><strong>${fmt(prevT)}</strong></td>
              <td><strong>${fmt(realT)}</strong></td>
              <td class="${pctClass(prevT, realT)}">
                <div><strong>${fmtPct(prevT, realT)}</strong></div>
                ${renderBadgeEspecialSemana(i)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>`;
  }).join('');

  if (!semana5Ativa()) {
  container.innerHTML += `<button 
    type="button"
    class="card"
    onclick="ativarSemana5()"
    style="
      width:100%;
      border-style:dashed;
      opacity:0.75;
      text-align:center;
      padding:20px;
      cursor:pointer;
      transition:0.2s;
      background:transparent;
      color:inherit;
    "
  >
    <span style="font-size:1.8rem">+</span>
    <p style="color:var(--text-muted);font-size:0.85rem;margin-top:8px">
      <strong>5ª Semana - Opcional</strong><br>
      Clique para ativar a 5ª semana e reequilibrar o orçamento automaticamente.
    </p>
  </button>`;
}
}

function renderPedidos() {
  const d = getMesData();
  const container = document.getElementById('pedidos-list');

  const todos = [
    ...d.pedidosRegulares.map(p => ({ ...p, tipo: 'regular' })),
    ...d.pedidosEspeciais.map(p => ({ ...p, tipo: 'especial' }))
  ].sort((a, b) => new Date(b.data) - new Date(a.data));

  if (todos.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="icon">📦</div><p>Nenhum pedido registrado</p></div>`;
    return;
  }

  container.innerHTML = todos.map(p => {
    const icone = p.tipo === 'especial' ? '⭐' : '📦';
    const tipoLabel = p.tipo === 'especial' ? 'Especial' : 'Regular';
    const canalSeguro = escapeHtml(p.canal || '');
    const canalLabel = p.canal ? ` [${canalSeguro}]` : '';
    const semLabel = p.semana !== undefined ? ` • Sem. ${p.semana + 1}` : '';
    const idSeguro = escapeHtml(p.id);
    const tipoSeguro = escapeHtml(p.tipo);
    const nomeSeguro = escapeHtml(p.nome);

    return `<div class="history-item">
      <div class="history-dot ${tipoSeguro}"></div>
      <div class="history-info">
        <div class="history-name">${icone} ${nomeSeguro}<span style="font-size:0.75rem;color:var(--text-muted)">${canalLabel}</span></div>
        <div class="history-meta">${tipoLabel}${semLabel} • ${fmtData(p.data)}</div>
      </div>
      <div class="history-value">${fmt(p.valor)}</div>
      <div class="history-actions">
        <button
          type="button"
          class="btn-icon"
          onclick='editarPedido(${JSON.stringify(p.id)}, ${JSON.stringify(p.tipo)})'
          title="Editar"
          style="margin-right:4px;">✏️</button>
        <button
          type="button"
          class="btn-icon"
          onclick='removerPedido(${JSON.stringify(p.id)}, ${JSON.stringify(p.tipo)})'
          title="Remover">🗑️</button>
      </div>
    </div>`;
  }).join('');
}

function renderAlerta() {
  const c = calcConsolidado();
  const el = document.getElementById('alert-container');

  if (c.planejadoTotal === 0) {
    el.innerHTML = `<div class="alert alert-warning"><span>⚙️</span> Configure o orcamento planejado para comecar!</div>`;
    return;
  }

  const gasto = gastoTotal();
  const pct = gasto / c.planejadoTotal * 100;

  if (pct > 100) {
    el.innerHTML = `<div class="alert alert-danger"><span>🚨</span> Orcamento ULTRAPASSADO em ${fmt(gasto - c.planejadoTotal)}!</div>`;
  } else if (pct > 80) {
    el.innerHTML = `<div class="alert alert-warning"><span>⚠️</span> ${pct.toFixed(1)}% do orcamento ja utilizado. Atencao!</div>`;
  } else {
    el.innerHTML = '';
  }
}

// ========== ACOES DO USUARIO ==========
function recalcularOrcamentoBasePeloPlanejado(qtdSemanasForcada = null) {
  const d = getMesData();

  const qtdSemanas = qtdSemanasForcada || (d.semana5ManualAtiva ? 5 : 4);

  const lojaSemana = d.planejadoLoja > 0 ? d.planejadoLoja / qtdSemanas : 0;
  const vdSemana = d.planejadoVD > 0 ? d.planejadoVD / qtdSemanas : 0;

  d.semanasOrc = Array.from({ length: 5 }, (_, i) => {
    if (i < qtdSemanas) {
      return {
        loja: lojaSemana,
        vd: vdSemana
      };
    }

    return {
      loja: 0,
      vd: 0
    };
  });

  d.pedidosEspeciais.forEach(p => {
    ratearPedidoEspecial(p.valor, p.canal, p.semana, 'adicionar');
  });
}

function ativarSemana5() {
  console.log('CLICOU PARA ATIVAR SEMANA 5');

  const d = getMesData();

  d.semana5ManualAtiva = true;

  const lojaSemana = d.planejadoLoja > 0 ? d.planejadoLoja / 5 : 0;
  const vdSemana = d.planejadoVD > 0 ? d.planejadoVD / 5 : 0;

  d.semanasOrc = Array.from({ length: 5 }, () => ({
    loja: lojaSemana,
    vd: vdSemana
  }));

  d.pedidosEspeciais.forEach(p => {
    ratearPedidoEspecial(p.valor, p.canal, p.semana, 'adicionar');
  });

  renderizar();

  salvar().then(() => {
    atualizarVisualizacao();
  });

  mostrarToast('5ª Semana ativada e orçamento dividido em 5 semanas!', 'success');
}

function desativarSemana5() {
  if (!confirm('Desativar a 5ª Semana? O orçamento será redistribuído nas 4 semanas originais.')) return;

  const d = getMesData();
  d.semana5ManualAtiva = false;

  // Zera o orçamento e dados da Semana 5
  d.semanasOrc[4] = { loja: 0, vd: 0 };
  d.semanas[4] = { previsaoLoja: 0, previsaoVD: 0, realLoja: 0, realVD: 0, observacao: '' };
  d.pedidosRegulares = d.pedidosRegulares.filter(p => p.semana !== 4);
  d.pedidosEspeciais = d.pedidosEspeciais.filter(p => p.semana !== 4);

  // Recalcula o orçamento base dividindo em 4 semanas e reaplicando especiais
  recalcularOrcamentoBasePeloPlanejado(4);

  renderizar();
  salvar().then(() => atualizarVisualizacao());
  mostrarToast('5ª Semana desativada. Orçamento dividido em 4 semanas.', 'info');
}

function atualizarPlanejado() {
  const d = getMesData();

  const novoLoja = parseMoeda(document.getElementById('input-plan-loja').value);
  const novoVD = parseMoeda(document.getElementById('input-plan-vd').value);

  d.planejadoLoja = novoLoja;
  d.planejadoVD = novoVD;

  recalcularOrcamentoBasePeloPlanejado();

  atualizarVisualizacao();

  salvar().then(() => {
    atualizarVisualizacao();
  });
}

function atualizarOrcSemana(idx, canal, valorStr) {
  const d = getMesData();
  const { rollovers } = getRollovers(canal);
  const novoEfetivo = parseMoeda(valorStr);
  const antigaBase = lerOrc(d.semanasOrc[idx])[canal] || 0;
  const novaBase = novoEfetivo - (rollovers[idx] || 0);
  const diferenca = novaBase - antigaBase;

  if (diferenca === 0) return;

  const orcAtual = lerOrc(d.semanasOrc[idx]);
  orcAtual[canal] = novaBase;
  d.semanasOrc[idx] = orcAtual;

  const n = semana5Ativa() ? 5 : 4;
  const abertas = [];

  for (let i = 0; i < n; i++) {
    if (i === idx) continue;
    const real = canal === 'loja' ? d.semanas[i].realLoja : d.semanas[i].realVD;
    if (!(real > 0)) abertas.push(i);
  }

  if (abertas.length > 0) {
    const desconto = diferenca / abertas.length;
    abertas.forEach(i => {
      const orc = lerOrc(d.semanasOrc[i]);
      orc[canal] -= desconto;
      d.semanasOrc[i] = orc;
    });
    mostrarToast(`Rateio automático nas semanas abertas para equilibrar o orçamento.`, 'info');
  }

  salvarDebounced();
  renderizar();
}

function atualizarSemana(idx, campo, valorStr) {
  const d = getMesData();
  if (!d.semanas[idx]) return;
  d.semanas[idx][campo] = parseMoeda(valorStr);
  salvarDebounced();
  renderizar();
}

function atualizarObservacaoSemana(idx, texto) {
  const d = getMesData();
  if (!d.semanas[idx]) return;
  d.semanas[idx].observacao = texto;
  salvarDebounced();
}

function adicionarRegular() {
  const nomeEl = document.getElementById('input-reg-nome');
  const valorEl = document.getElementById('input-reg-valor');
  const canalEl = document.getElementById('input-reg-canal');
  const semanaEl = document.getElementById('input-reg-semana');

  if (!nomeEl || !valorEl || !canalEl || !semanaEl) {
    mostrarToast('Erro: campos do pedido regular nao encontrados', 'danger');
    return;
  }

  const nome = nomeEl.value.trim();
  const valor = parseMoeda(valorEl.value);
  const canal = canalEl.value;
  const semana = parseInt(semanaEl.value, 10);

  if (!nome) {
    mostrarToast('Informe o nome do pedido', 'info');
    nomeEl.focus();
    return;
  }

  if (valor <= 0) {
    mostrarToast('Informe um valor maior que zero', 'info');
    valorEl.focus();
    return;
  }

  if (!canalValido(canal)) {
    mostrarToast('Canal invalido', 'info');
    canalEl.focus();
    return;
  }

  if (!semanaValida(semana)) {
    mostrarToast('Semana invalida', 'info');
    semanaEl.focus();
    return;
  }

  const d = getMesData();
  d.pedidosRegulares.push({
    id: gerarId('r'),
    nome,
    valor,
    canal,
    semana,
    data: new Date().toISOString()
  });

  nomeEl.value = '';
  valorEl.value = '';

  salvarDebounced();
  renderizar();
  mostrarToast(`Pedido "${nome}" adicionado!`);
}

function adicionarEspecial() {
  const nomeEl = document.getElementById('input-esp-nome');
  const valorEl = document.getElementById('input-esp-valor');
  const canalEl = document.getElementById('input-esp-canal');
  const semanaEl = document.getElementById('input-esp-semana');

  if (!nomeEl || !valorEl || !canalEl || !semanaEl) {
    mostrarToast('Erro: campos do pedido especial nao encontrados', 'danger');
    return;
  }

  const nome = nomeEl.value.trim();
  const valor = parseMoeda(valorEl.value);
  const canal = canalEl.value;
  const semana = parseInt(semanaEl.value, 10);

  if (!nome) {
    mostrarToast('Informe o nome do pedido especial', 'info');
    nomeEl.focus();
    return;
  }

  if (valor <= 0) {
    mostrarToast('Informe um valor maior que zero', 'info');
    valorEl.focus();
    return;
  }

  if (!canalValido(canal)) {
    mostrarToast('Canal invalido', 'info');
    canalEl.focus();
    return;
  }

  if (!semanaValida(semana)) {
    mostrarToast('Semana invalida', 'info');
    semanaEl.focus();
    return;
  }

  const d = getMesData();

  d.pedidosEspeciais.push({
    id: gerarId('e'),
    nome,
    valor,
    canal,
    semana,
    data: new Date().toISOString()
  });

  recalcularOrcamentoBasePeloPlanejado(d.semana5ManualAtiva ? 5 : 4);

  nomeEl.value = '';
  valorEl.value = '';

  salvar();
  renderizar();

  mostrarToast(`Pedido especial "${nome}" registrado e orcamento reequilibrado!`);
}

function removerPedido(id, tipo) {
  console.log('Tentando remover pedido:', { id, tipo });

  if (!confirm('Remover este pedido?')) return;

  const d = getMesData();

  if (tipo === 'regular') {
    const antes = d.pedidosRegulares.length;
    d.pedidosRegulares = d.pedidosRegulares.filter(p => String(p.id) !== String(id));

    if (d.pedidosRegulares.length === antes) {
      console.warn('Pedido regular nao encontrado:', id);
      mostrarToast('Pedido regular nao encontrado', 'danger');
      return;
    }
  } else if (tipo === 'especial') {
    const antes = d.pedidosEspeciais.length;
    d.pedidosEspeciais = d.pedidosEspeciais.filter(p => String(p.id) !== String(id));

    if (d.pedidosEspeciais.length === antes) {
      console.warn('Pedido especial nao encontrado:', id);
      mostrarToast('Pedido especial nao encontrado', 'danger');
      return;
    }
  } else {
    console.warn('Tipo de pedido invalido:', tipo);
    mostrarToast('Tipo de pedido invalido', 'danger');
    return;
  }

  salvar();
  renderizar();
  mostrarToast('Pedido removido');
}

function editarPedido(id, tipo) {
  const d = getMesData();
  const lista = tipo === 'especial' ? d.pedidosEspeciais : d.pedidosRegulares;
  const pedido = lista.find(p => String(p.id) === String(id));
  if (!pedido) return;

  // Remove modal anterior se existir
  document.getElementById('modal-editar-pedido')?.remove();

  const semanaOptions = [0, 1, 2, 3, 4].map(i =>
    `<option value="${i}" ${pedido.semana === i ? 'selected' : ''}>Semana ${i + 1}${i === 4 ? ' (opcional)' : ''}</option>`
  ).join('');

  const canalOptions = ['Loja', 'VD', 'Ambos'].map(c =>
    `<option value="${c}" ${pedido.canal === c ? 'selected' : ''}>${c === 'Ambos' ? 'Ambos os Canais' : 'Canal ' + c}</option>`
  ).join('');

  const modal = document.createElement('div');
  modal.id = 'modal-editar-pedido';
  modal.style.cssText = `
    position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:9999;
    display:flex;align-items:center;justify-content:center;padding:16px;
  `;
  modal.innerHTML = `
    <div style="background:var(--bg-card);border:1px solid var(--border);border-radius:16px;padding:28px;width:100%;max-width:440px;box-shadow:0 24px 64px rgba(0,0,0,0.5);">
      <h3 style="margin:0 0 20px;font-size:1.05rem;color:var(--text-primary);">
        ✏️ Editar Pedido
      </h3>
      <div style="margin-bottom:14px;">
        <label style="display:block;font-size:0.82rem;color:var(--text-secondary);margin-bottom:6px;">Nome do Pedido</label>
        <input id="edit-nome" type="text" value="${escapeHtml(pedido.nome)}"
          style="width:100%;padding:10px 12px;background:var(--bg-input);border:1px solid var(--border);border-radius:8px;color:var(--text-primary);font-size:0.9rem;box-sizing:border-box;">
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:14px;">
        <div>
          <label style="display:block;font-size:0.82rem;color:var(--text-secondary);margin-bottom:6px;">Valor (R$)</label>
          <input id="edit-valor" type="text" value="${fmtInput(pedido.valor)}"
            onfocus="limparInput(this)" onblur="formatarInput(this)"
            style="width:100%;padding:10px 12px;background:var(--bg-input);border:1px solid var(--border);border-radius:8px;color:var(--text-primary);font-size:0.9rem;box-sizing:border-box;">
        </div>
        <div>
          <label style="display:block;font-size:0.82rem;color:var(--text-secondary);margin-bottom:6px;">Semana</label>
          <select id="edit-semana"
            style="width:100%;padding:10px 12px;background:var(--bg-input);border:1px solid var(--border);border-radius:8px;color:var(--text-primary);font-size:0.9rem;box-sizing:border-box;">
            ${semanaOptions}
          </select>
        </div>
      </div>
      <div style="margin-bottom:20px;">
        <label style="display:block;font-size:0.82rem;color:var(--text-secondary);margin-bottom:6px;">Canal</label>
        <select id="edit-canal"
          style="width:100%;padding:10px 12px;background:var(--bg-input);border:1px solid var(--border);border-radius:8px;color:var(--text-primary);font-size:0.9rem;box-sizing:border-box;">
          ${canalOptions}
        </select>
      </div>
      <div style="display:flex;gap:10px;justify-content:flex-end;">
        <button onclick="document.getElementById('modal-editar-pedido').remove()"
          style="padding:9px 20px;border:1px solid var(--border);border-radius:8px;background:transparent;color:var(--text-secondary);cursor:pointer;font-size:0.88rem;">
          Cancelar
        </button>
        <button onclick="salvarEdicaoPedido('${escapeHtml(id)}','${escapeHtml(tipo)}')"
          style="padding:9px 20px;border:none;border-radius:8px;background:var(--accent-blue);color:#fff;cursor:pointer;font-size:0.88rem;font-weight:600;">
          💾 Salvar Alterações
        </button>
      </div>
    </div>
  `;

  // Fecha ao clicar fora
  modal.addEventListener('click', e => {
    if (e.target === modal) modal.remove();
  });

  document.body.appendChild(modal);
  document.getElementById('edit-nome').focus();
}

function salvarEdicaoPedido(id, tipo) {
  const novoNome = document.getElementById('edit-nome').value.trim();
  const novoValor = parseMoeda(document.getElementById('edit-valor').value);
  const novaSemana = parseInt(document.getElementById('edit-semana').value, 10);
  const novoCanal = document.getElementById('edit-canal').value;

  if (!novoNome) { mostrarToast('Informe o nome do pedido', 'info'); return; }
  if (novoValor <= 0) { mostrarToast('Informe um valor maior que zero', 'info'); return; }
  if (!canalValido(novoCanal)) { mostrarToast('Canal inválido', 'info'); return; }
  if (!semanaValida(novaSemana)) { mostrarToast('Semana inválida', 'info'); return; }

  const d = getMesData();
  const lista = tipo === 'especial' ? d.pedidosEspeciais : d.pedidosRegulares;
  const idx = lista.findIndex(p => String(p.id) === String(id));
  if (idx === -1) { mostrarToast('Pedido não encontrado', 'danger'); return; }

  lista[idx] = { ...lista[idx], nome: novoNome, valor: novoValor, semana: novaSemana, canal: novoCanal };

  // Se for especial, recalcula o rateio do orçamento do zero
  if (tipo === 'especial') {
    recalcularOrcamentoBasePeloPlanejado(d.semana5ManualAtiva ? 5 : 4);
  }

  document.getElementById('modal-editar-pedido')?.remove();
  salvar();
  renderizar();
  mostrarToast('Pedido atualizado com sucesso!', 'success');
}


function exportarSheets() {
  const d = getMesData();
  const c = calcConsolidado();
  const mes = `${MESES[state.mesAtual]} ${state.anoAtual}`;
  let txt = `CONTROLE ORCAMENTARIO - ${mes}\n${'='.repeat(60)}\n\n`;

  txt += `CONSOLIDADO DO MES\nCanal\tPlanejado\tPrevisao\tReal\tVR%\n`;
  txt += `Canal Loja\t${fmt(c.planejadoLoja)}\t${fmt(c.prevLoja)}\t${fmt(c.realLoja)}\t${fmtPct(c.prevLoja, c.realLoja)}\n`;
  txt += `Canal VD\t${fmt(c.planejadoVD)}\t${fmt(c.prevVD)}\t${fmt(c.realVD)}\t${fmtPct(c.prevVD, c.realVD)}\n`;
  txt += `TOTAL\t${fmt(c.planejadoTotal)}\t${fmt(c.prevTotal)}\t${fmt(c.realTotal)}\t${fmtPct(c.prevTotal, c.realTotal)}\n\n`;

  const { efetivos: efLoja } = getRollovers('loja');
  const { efetivos: efVD } = getRollovers('vd');

  txt += `ORCAMENTO POR SEMANA\nSemana\tCanal\tOrcado Efetivo\tGasto\tSaldo\n`;
  d.semanasOrc.forEach((orcRaw, i) => {
    if (i === 4 && !semana5Ativa()) return;

    const orc = { loja: efLoja[i] || 0, vd: efVD[i] || 0 };
    const g = gastoSemana(i);
    txt += `Semana ${i + 1}\tLoja\t${fmt(orc.loja)}\t${fmt(g.loja)}\t${fmt(orc.loja - g.loja)}\n`;
    txt += `Semana ${i + 1}\tVD\t${fmt(orc.vd)}\t${fmt(g.vd)}\t${fmt(orc.vd - g.vd)}\n`;
    const orcT = orc.loja + orc.vd;
    txt += `Semana ${i + 1}\tTotal\t${fmt(orcT)}\t${fmt(g.total)}\t${fmt(orcT - g.total)}\n`;
  });
  txt += `\n`;

  d.semanas.forEach((s, i) => {
    if (i === 4 && !semana5Ativa()) return;
    const pT = s.previsaoLoja + s.previsaoVD;
    const rT = s.realLoja + s.realVD;
    txt += `${i + 1}ª SEMANA\nCanal Loja\t${fmt(s.previsaoLoja)}\t${fmt(s.realLoja)}\t${fmtPct(s.previsaoLoja, s.realLoja)}\n`;
    txt += `Canal VD\t${fmt(s.previsaoVD)}\t${fmt(s.realVD)}\t${fmtPct(s.previsaoVD, s.realVD)}\n`;
    txt += `Grupo\t${fmt(pT)}\t${fmt(rT)}\t${fmtPct(pT, rT)}\n\n`;
  });

  const todosP = [
    ...d.pedidosRegulares.map(p => ({ ...p, tipo: 'Regular' })),
    ...d.pedidosEspeciais.map(p => ({ ...p, tipo: 'Especial' }))
  ];

  if (todosP.length > 0) {
    txt += `PEDIDOS\nNome\tTipo\tCanal\tSemana\tValor\tData\n`;
    todosP.forEach(p => {
      txt += `${p.nome}\t${p.tipo}\t${p.canal || '-'}\tSem. ${(p.semana || 0) + 1}\t${fmt(p.valor)}\t${fmtData(p.data)}\n`;
    });
  }

  txt += `\n${'='.repeat(60)}\nGerado em: ${new Date().toLocaleString('pt-BR')}`;

  document.getElementById('export-text').textContent = txt;
  document.getElementById('export-area').style.display = 'block';

  navigator.clipboard.writeText(txt)
    .then(() => mostrarToast('Copiado! Cole no Google Sheets'))
    .catch(() => mostrarToast('Copie o texto manualmente', 'info'));
}


function exportarSheetsAno() {
  const { ano, meses, total } = calcConsolidadoAno();
  let txt = `CONSOLIDADO ORCAMENTARIO ANUAL - ${ano}\n${'='.repeat(70)}\n\n`;

  txt += 'CONSOLIDADO POR MES\n';
  txt += 'Mes\tPlanejado\tPrevisao Pedido\tReal Faturado\tSaldo\tVariacao\n';
  meses.forEach(m => {
    if (!m.mostrarValores) {
      txt += `${m.nome}\t${fmt(0)}\t${fmt(0)}\t${fmt(0)}\t${fmt(0)}\t-\n`;
      return;
    }
    txt += `${m.nome}\t${fmt(m.planejadoTotal)}\t${fmt(m.prevTotal)}\t${fmt(m.realTotal)}\t${fmt(m.saldoTotal)}\t${fmtVarPlanejado(m.planejadoTotal, m.realTotal)}\n`;
  });
  txt += `TOTAL\t${fmt(total.planejadoTotal)}\t${fmt(total.prevTotal)}\t${fmt(total.realTotal)}\t${fmt(total.saldoTotal)}\t${fmtVarPlanejado(total.planejadoTotal, total.realTotal)}\n\n`;

  txt += 'CONSOLIDADO POR CANAL NO ANO\n';
  txt += 'Canal\tPlanejado\tPrevisao Pedido\tReal Faturado\tSaldo\tVariacao\n';
  txt += `Canal Loja\t${fmt(total.planejadoLoja)}\t${fmt(total.prevLoja)}\t${fmt(total.realLoja)}\t${fmt(total.saldoLoja)}\t${fmtVarPlanejado(total.planejadoLoja, total.realLoja)}\n`;
  txt += `Canal VD\t${fmt(total.planejadoVD)}\t${fmt(total.prevVD)}\t${fmt(total.realVD)}\t${fmt(total.saldoVD)}\t${fmtVarPlanejado(total.planejadoVD, total.realVD)}\n`;
  txt += `Consolidado do Grupo\t${fmt(total.planejadoTotal)}\t${fmt(total.prevTotal)}\t${fmt(total.realTotal)}\t${fmt(total.saldoTotal)}\t${fmtVarPlanejado(total.planejadoTotal, total.realTotal)}\n`;

  txt += `\n${'='.repeat(70)}\nGerado em: ${new Date().toLocaleString('pt-BR')}`;

  document.getElementById('export-text-ano').textContent = txt;
  document.getElementById('export-area-ano').style.display = 'block';

  navigator.clipboard.writeText(txt)
    .then(() => mostrarToast('Consolidado anual copiado! Cole no Google Sheets'))
    .catch(() => mostrarToast('Copie o texto anual manualmente', 'info'));
}

// ========== NAVEGAR MESES ==========
function mesAnterior() {
  if (state.abaAtual === 'anual') {
    anoAnterior();
    return;
  }

  state.mesAtual--;
  if (state.mesAtual < 0) {
    state.mesAtual = 11;
    state.anoAtual--;
  }
  atualizarVisualizacao();
}

function mesProximo() {
  if (state.abaAtual === 'anual') {
    anoProximo();
    return;
  }

  state.mesAtual++;
  if (state.mesAtual > 11) {
    state.mesAtual = 0;
    state.anoAtual++;
  }
  atualizarVisualizacao();
}

function anoAnterior() {
  state.anoAtual--;
  atualizarVisualizacao();
}

function anoProximo() {
  state.anoAtual++;
  atualizarVisualizacao();
}

function selecionarAba(aba) {
  state.abaAtual = aba === 'anual' ? 'anual' : 'mensal';
  atualizarVisualizacao();
}

function atualizarAbas() {
  const mensal = state.abaAtual === 'mensal';
  const viewMensal = document.getElementById('view-mensal');
  const viewAnual = document.getElementById('view-anual');
  const tabMensal = document.getElementById('tab-mensal');
  const tabAnual = document.getElementById('tab-anual');

  if (viewMensal) viewMensal.style.display = mensal ? 'block' : 'none';
  if (viewAnual) viewAnual.style.display = mensal ? 'none' : 'block';
  if (tabMensal) tabMensal.className = mensal ? 'btn btn-primary' : 'btn';
  if (tabAnual) tabAnual.className = mensal ? 'btn' : 'btn btn-primary';
}

function atualizarVisualizacao() {
  atualizarAbas();

  const label = document.getElementById('current-month');
  if (label) {
    label.textContent = state.abaAtual === 'anual'
      ? `Ano ${state.anoAtual}`
      : `${MESES[state.mesAtual]} ${state.anoAtual}`;
  }

  if (state.abaAtual === 'anual') {
    const alertContainer = document.getElementById('alert-container');
    if (alertContainer) alertContainer.innerHTML = '';
    renderConsolidadoAno();
    return;
  }

  const d = getMesData();

  const alterou = preencherOrcamentoSemanalAutomatico();

  document.getElementById('input-plan-loja').value = fmtInput(d.planejadoLoja);
  document.getElementById('input-plan-vd').value = fmtInput(d.planejadoVD);

  renderizar();

  if (alterou) {
    salvarDebounced();
  }
}

function resetarMes() {
  if (!confirm(`Apagar todos os dados de ${MESES[state.mesAtual]} ${state.anoAtual}?`)) return;

  const key = mesKey();
  delete state.meses[key];

  removerMesAtualNuvem().then(() => {
    atualizarVisualizacao();
    mostrarToast('Mes resetado');
  });
}

// ========== INICIALIZAR ==========
document.addEventListener('DOMContentLoaded', () => {
  carregar();
  atualizarVisualizacao();

  document.addEventListener('click', (event) => {
    const btnSemana5 = event.target.closest('[data-ativar-semana5="true"]');

    if (btnSemana5) {
      event.preventDefault();
      ativarSemana5();
    }
  });
});