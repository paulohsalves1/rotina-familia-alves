// [js/widget.js] Ponte com o widget da tela inicial (só no APK)
(function () {
  function plugin() {
    const cap = window.Capacitor;
    if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return null;
    return (cap.Plugins && cap.Plugins.WidgetFamilia) || null;
  }
  let ultimoEnvio = '';
  let pendente = '';

  function visivel(id) {
    const el = document.getElementById(id);
    return !!el && !el.classList.contains('hidden');
  }

  function enviarCompromissos(p) {
    if (!firebaseReady) return; // não envia dados antigos antes de sincronizar
    const lista = [];
    if (!visivel('duda-app') && !visivel('apoio-app')) {
      for (let i = 0; i < 14; i++) {
        const iso = addDaysISO(getTodayISO(), i);
        getEventsForDate(iso)
          .slice().sort((a, b) => (a.time || '').localeCompare(b.time || ''))
          .forEach(ev => lista.push({ d: iso, t: ev.time || '', n: ev.titulo || '' }));
      }
    }
    const json = JSON.stringify(lista);
    if (json === ultimoEnvio) return;
    ultimoEnvio = json;
    p.atualizar({ eventos: json }).catch(() => { ultimoEnvio = ''; });
  }

  function executar(atalho) {
    const familia = (sub) => {
      switchTab('familia', 'Calendário & Família', document.getElementById('nav-btn-familia'));
      switchFamiliaSubtab(sub);
    };
    closeSheet();
    if (atalho === 'agenda') familia('agenda');
    else if (atalho === 'abastecer') familia('veiculos');
    else if (atalho === 'mercado') familia('compras');
    else if (atalho === 'novo_item') { familia('compras'); openModalMercado(); }
    else if (atalho === 'mural') {
      switchTab('hoje', 'Família Alves · Dia', document.getElementById('nav-btn-hoje'));
      goHojeToday();
      document.getElementById('mural-card-title').scrollIntoView({ block: 'center' });
    }
  }

  async function ciclo() {
    const p = plugin();
    if (!p) return;
    try {
      const r = await p.consumirAtalho();
      if (r && r.atalho) pendente = r.atalho;
      // espera a senha ser digitada antes de abrir a tela
      if (pendente && visivel('adult-app')) { const a = pendente; pendente = ''; executar(a); }
      enviarCompromissos(p);
    } catch (e) { console.warn('Widget:', e); }
  }

  setInterval(ciclo, 1000);
})();
