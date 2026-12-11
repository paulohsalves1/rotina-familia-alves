// [js/atualizacao.js] Aviso de "nova versão disponível" (novo na V3.71)
// O app lê o js/config.js publicado (sem usar cache), compara a versão com a que está rodando neste aparelho
// e, se forem diferentes, mostra uma faixa com o botão "Atualizar". Roda ao abrir, ao voltar para o app
// e a cada 30 minutos. Nas Configurações há um botão para verificar na hora.

const ATUALIZACAO_INTERVALO_MS = 30 * 60 * 1000;
const ATUALIZACAO_MIN_ENTRE_CHECAGENS_MS = 5 * 60 * 1000;
let atualizacaoUltimaChecagem = 0;
let atualizacaoDispensada = null; // versão que a pessoa mandou "Depois" (não insiste nesta sessão)

// Lê "V3.71 - 10/12/2026 18:30" de dentro do texto do config.js
function atualizacaoLerLabel(texto) {
  const m = /APP_VERSION_LABEL\s*=\s*["']([^"']+)["']/.exec(texto || '');
  return m ? m[1] : null;
}

function atualizacaoNumero(label) {
  const m = /V(\d+)\.(\d+)/.exec(label || '');
  return m ? [Number(m[1]), Number(m[2])] : null;
}

// 'nova' (publicada é mais recente), 'diferente' (publicada é mais antiga, ex.: versão restaurada) ou 'igual'
function atualizacaoComparar(local, remota) {
  if (!remota || remota === local) return 'igual';
  const a = atualizacaoNumero(local), b = atualizacaoNumero(remota);
  if (a && b && (b[0] < a[0] || (b[0] === a[0] && b[1] < a[1]))) return 'diferente';
  return 'nova';
}

function atualizacaoRemoverFaixa() {
  const el = document.getElementById('update-banner');
  if (el && el.parentNode) el.parentNode.removeChild(el);
}

function atualizacaoMostrarFaixa(remota, tipo) {
  atualizacaoRemoverFaixa();
  let tentouHaPouco = false;
  try { tentouHaPouco = Date.now() - Number(sessionStorage.getItem('familia_alves_update_tentativa') || 0) < 3 * 60 * 1000; } catch (e) { /* sem sessionStorage */ }
  const titulo = tipo === 'nova' ? '🔄 Nova versão disponível' : '🔄 A versão publicada mudou';
  const detalhe = tentouHaPouco
    ? 'Ainda aparece a versão antiga neste aparelho. Feche e abra o app; se continuar, limpe o cache do app nas configurações do Android.'
    : escapeHTML(remota) + ' (você está na ' + escapeHTML(APP_VERSION_LABEL) + ')';
  const el = document.createElement('div');
  el.id = 'update-banner';
  el.setAttribute('role', 'status');
  el.style.cssText = 'position:fixed; left:12px; right:12px; bottom:calc(88px + env(safe-area-inset-bottom, 0px)); z-index:1300; '
    + 'background:#1F2933; color:#fff; border-radius:16px; padding:12px 14px; box-shadow:0 12px 28px rgba(31,41,51,.3); '
    + 'display:flex; align-items:center; gap:10px; font-size:13px;';
  el.innerHTML = '<div style="flex:1; min-width:0;"><div style="font-weight:800;">' + titulo + '</div>'
    + '<div style="opacity:.8; font-size:11px; margin-top:2px;">' + detalhe + '</div></div>'
    + '<button type="button" id="update-banner-later" style="background:transparent; color:#fff; border:1px solid rgba(255,255,255,.4); border-radius:10px; padding:8px 10px; font-weight:700; font-size:12px;">Depois</button>'
    + '<button type="button" id="update-banner-now" style="background:#F59E0B; color:#1F2933; border:0; border-radius:10px; padding:8px 12px; font-weight:800; font-size:12px;">Atualizar</button>';
  document.body.appendChild(el);
  const agora = document.getElementById('update-banner-now');
  const depois = document.getElementById('update-banner-later');
  if (agora) agora.onclick = () => atualizarAgora();
  if (depois) depois.onclick = () => { atualizacaoDispensada = remota; atualizacaoRemoverFaixa(); };
}

// Busca os arquivos novos (sem cache) e recarrega o app
async function atualizarAgora() {
  try { sessionStorage.setItem('familia_alves_update_tentativa', String(Date.now())); } catch (e) { /* ok */ }
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map(r => r.update().catch(() => {})));
    }
  } catch (e) { /* ok */ }
  try {
    if (window.caches) {
      const chaves = await caches.keys();
      await Promise.all(chaves.map(k => caches.delete(k)));
    }
  } catch (e) { /* ok */ }
  location.reload();
}

// manual = true quando a pessoa pediu pelo botão das Configurações (aí sempre responde)
async function verificarNovaVersao(manual) {
  try {
    const resp = await fetch('js/config.js?_=' + Date.now(), { cache: 'no-store' });
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    const remota = atualizacaoLerLabel(await resp.text());
    if (!remota) throw new Error('versão não encontrada no arquivo publicado');
    atualizacaoUltimaChecagem = Date.now();
    const resultado = atualizacaoComparar(APP_VERSION_LABEL, remota);
    if (resultado === 'igual') {
      atualizacaoRemoverFaixa();
      if (manual) showToast('Você já está na versão mais recente (' + APP_VERSION_LABEL + ').');
      return 'igual';
    }
    if (!manual && atualizacaoDispensada === remota) return 'dispensada';
    atualizacaoMostrarFaixa(remota, resultado);
    return resultado;
  } catch (e) {
    if (manual) showToast('Não foi possível verificar agora. Confira a internet.', true);
    return 'erro';
  }
}

function iniciarVerificacaoDeVersao() {
  setTimeout(() => { verificarNovaVersao(false); }, 4000);
  setInterval(() => { verificarNovaVersao(false); }, ATUALIZACAO_INTERVALO_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - atualizacaoUltimaChecagem > ATUALIZACAO_MIN_ENTRE_CHECAGENS_MS) {
      verificarNovaVersao(false);
    }
  });
  window.addEventListener('online', () => { verificarNovaVersao(false); });
}
