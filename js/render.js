// [js/render.js] Renderização unificada da interface (separado do index.html na V3.68)
    // ============================================================================
    // 16. RENDERIZAÇÃO UNIFICADA DA INTERFACE
    // ============================================================================
    function renderAll() {
      renderHoje();
      renderAgendaFilterPills();
      renderFamiliaSubnav();
      renderCalendar();
      renderAgenda();
      renderCasalMissoes();
      renderCardapioSemanal();
      renderDespensa();
      renderMercado();
      renderDespesas();
      renderDocumentosVault();
      renderFamiliaAbastecimento();
      renderSaude();
      renderApoio();
      renderAdminDuda();
      renderDuda();
      if (typeof agendarLembretesLocais === 'function') agendarLembretesLocais(false);
    }

    function renderHoje() {
      const today = getTodayISO();
      const isToday = hojeSelectedDateISO === today;
      const dObj = parseISOToLocalDate(hojeSelectedDateISO);
      const diaSemana = DIAS_SEMANA_PT[dObj.getDay()];

      document.getElementById('hoje-day-label').textContent = isToday ? `Hoje · ${formatShortBR(hojeSelectedDateISO)}` : formatShortBR(hojeSelectedDateISO);
      document.getElementById('hoje-day-sublabel').textContent = diaSemana;
      document.getElementById('btn-back-today').classList.toggle('hidden', isToday);

      const alertBox = document.getElementById('hoje-med-alert-box');
      if (alertBox) {
        const overdueMeds = (appState.saude.remedios || []).filter(r => {
          const prox = getProximaDoseInfo(r);
          return prox && prox.overdue;
        });
        alertBox.innerHTML = overdueMeds.map(r => {
          const prox = getProximaDoseInfo(r);
          return `
            <div class="med-alert-banner">
              <div>
                <strong>⏰ Dose atrasada: ${escapeHTML(r.nome)} (${escapeHTML(r.dosagem)})</strong>
                <small>Prevista para ${escapeHTML(prox.texto)} · Última: ${escapeHTML(r.ultimaDoseTexto)}</small>
              </div>
              <button type="button" class="btn-med-quick" onclick="openModalRegistrarDose(${r.id})">Dar Agora</button>
            </div>
          `;
        }).join('');
      }

      const log = getLogisticaForDate(hojeSelectedDateISO);
      document.getElementById('hoje-leva').textContent = log.leva;
      document.getElementById('hoje-busca').textContent = log.busca;

      const dayMissions = getMissionsForDate(hojeSelectedDateISO);
      const totalM = dayMissions.length;
      const doneIds = getCompletedIdsForDate(hojeSelectedDateISO);
      const doneM = dayMissions.filter(m => doneIds.includes(m.id)).length;
      const pct = totalM ? Math.round((doneM / totalM) * 100) : 0;
      const pendentesCasa = (appState.pendencias || []).filter(p => !p.done).length;
      const dayEvents = getEventsForDate(hojeSelectedDateISO);

      document.getElementById('hoje-status-badge').textContent = isToday
        ? `✨ Relance de Hoje · ${dayEvents.length} ${dayEvents.length === 1 ? 'evento' : 'eventos'}`
        : `📅 Visão de ${formatShortBR(hojeSelectedDateISO)} · ${dayEvents.length} ${dayEvents.length === 1 ? 'evento' : 'eventos'}`;
      document.getElementById('logistica-card-title').textContent = isToday ? 'Duda · Relance de Hoje' : `Duda · ${formatShortBR(hojeSelectedDateISO)}`;
      document.getElementById('hoje-glance-summary').textContent = `${doneM}/${totalM} missões feitas · ${pendentesCasa} ${pendentesCasa === 1 ? 'pendência aberta' : 'pendências abertas'}`;
      document.getElementById('adult-duda-progress-label').textContent = isToday ? 'Missões da Duda (Hoje)' : `Missões da Duda (${formatShortBR(hojeSelectedDateISO)})`;
      document.getElementById('adult-duda-progress-text').textContent = `${doneM} de ${totalM}`;
      document.getElementById('adult-duda-progress-fill').style.width = pct + '%';

      document.getElementById('pendencias-list').innerHTML = appState.pendencias.length
        ? appState.pendencias.map(p => `
            <div class="check-item ${p.done ? 'done' : ''}">
              <span onclick="togglePendencia(${p.id})" style="flex:1;">
                <span class="item-text-main">${p.done ? '✅' : '⬜'} ${escapeHTML(p.texto)}</span>
                ${p.valor ? `<span class="valor-pill">${escapeHTML(p.valor)}</span>` : ''}
              </span>
              <span class="item-actions-inline">
                <button type="button" class="btn-bridge ${p.enviadoFinanceiro ? 'sent' : ''}" onclick="openBridgeFromPendencia(${p.id})" title="Enviar pendência ao App de Finanças">
                  ${p.enviadoFinanceiro ? '✅ Finanças' : '💸 Finanças'}
                </button>
                <span class="act-icon" title="Editar" onclick="openModalPendencia(${p.id})">✏️</span>
                <span class="act-icon" title="Excluir" onclick="deletePendencia(${p.id})">🗑️</span>
              </span>
            </div>
          `).join('')
        : '<p class="hint" style="margin:2px 0;">Nenhuma pendência aberta na casa.</p>';

      const checkinHojeBox = document.getElementById('hoje-checkin-apoio-box');
      if (checkinHojeBox) {
        const ci = appState.checkinsApoio && appState.checkinsApoio[hojeSelectedDateISO];
        if (ci) {
          checkinHojeBox.innerHTML = `
            <div class="card">
              <div class="card-header" style="margin-bottom:8px;">
                <h2>📋 Check-in da Duda · Rede de Apoio</h2>
                <button type="button" class="btn-mini" onclick="openModalCheckinApoio('${hojeSelectedDateISO}')">✏️ Editar</button>
              </div>
              ${renderCheckinSummaryContentHTML(ci)}
            </div>
          `;
        } else {
          checkinHojeBox.innerHTML = '';
        }
      }

      document.getElementById('mural-card-title').textContent = isToday ? '📌 Mural de Hoje' : `📌 Mural · ${formatShortBR(hojeSelectedDateISO)}`;
      const muralDoDia = appState.mural.filter(m => !m.date || m.date === hojeSelectedDateISO);
      document.getElementById('mural-list').innerHTML = muralDoDia.length
        ? muralDoDia.map(m => `
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; padding:6px 0; border-bottom:1px solid rgba(133,77,14,0.12); font-size:14px;">
              <div><strong>${escapeHTML(m.autor)}:</strong> ${escapeHTML(m.texto)}</div>
              <span class="item-actions-inline">
                <span class="act-icon" title="Editar" onclick="openModalMural(${m.id})">✏️</span>
                <span class="act-icon" title="Excluir" onclick="deleteMural(${m.id})">🗑️</span>
              </span>
            </div>
          `).join('')
        : '<p class="hint" style="margin:0;">Nenhum recado registrado neste dia.</p>';
    }

    function renderCalendar() {
      document.getElementById('cal-month-label').textContent = `${MESES_PT[calCurrentMonth]} ${calCurrentYear}`;
      const grid = document.getElementById('cal-days-grid');
      const firstDayWeek = new Date(calCurrentYear, calCurrentMonth, 1).getDay();
      const daysInMonth = new Date(calCurrentYear, calCurrentMonth + 1, 0).getDate();
      const today = getTodayISO();
      const memberMeta = buildMemberMetaCache();

      let html = '';
      for (let i = 0; i < firstDayWeek; i++) html += `<div class="cal-day empty"></div>`;

      for (let day = 1; day <= daysInMonth; day++) {
        const isoStr = `${calCurrentYear}-${String(calCurrentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const dayEvents = getEventsForDate(isoStr).filter(a => {
          const cat = a.categoria === 'Casal' ? 'Família' : (a.categoria || 'Família');
          return currentAgendaFilter === 'Todos' || cat === currentAgendaFilter;
        });
        const isToday = isoStr === today;
        const isSelected = isoStr === selectedDateISO;

        const dots = dayEvents.slice(0, 3).map(ev => {
          const cat = ev.categoria === 'Casal' ? 'Família' : (ev.categoria || 'Família');
          const cor = (memberMeta[cat] && memberMeta[cat].cor) || '#4A7C59';
          return `<span class="cal-dot" style="background:${escapeHTML(cor)};"></span>`;
        }).join('');

        html += `
          <div class="cal-day ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''}" onclick="selectCalendarDay('${isoStr}')">
            <span>${day}</span>
            <div class="cal-dots">${dots}</div>
          </div>
        `;
      }
      grid.innerHTML = html;
    }

    function renderAgenda() {
      const today = getTodayISO();
      const label = selectedDateISO === today ? `Hoje (${formatShortBR(selectedDateISO)})` : formatShortBR(selectedDateISO);
      document.getElementById('selected-day-title').textContent = `📅 Eventos · ${label}`;
      const memberMeta = buildMemberMetaCache();

      const filtrados = getEventsForDate(selectedDateISO)
        .filter(a => {
          const cat = a.categoria === 'Casal' ? 'Família' : (a.categoria || 'Família');
          return currentAgendaFilter === 'Todos' || cat === currentAgendaFilter;
        })
        .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));

      document.getElementById('agenda-list').innerHTML = filtrados.length
        ? filtrados.map(a => {
            const cat = a.categoria === 'Casal' ? 'Família' : (a.categoria || 'Família');
            const meta = memberMeta[cat] || { emoji: '📌', cor: '#4A7C59' };
            const rec = getRecorrenciaLabel(a.recorrencia);
            return `
              <div class="agenda-item">
                <div>
                  <span class="agenda-tag" style="background:${escapeHTML(meta.cor)}1A; color:${escapeHTML(meta.cor)};">${escapeHTML(meta.emoji)} ${escapeHTML(cat)}</span>
                  <strong>${a.time ? escapeHTML(a.time) + ' - ' : ''}</strong>${escapeHTML(a.titulo)}
                  ${rec ? `<span class="valor-pill">${escapeHTML(rec)}</span>` : ''}
                </div>
                <span class="item-actions-inline">
                  <span class="act-icon" title="Editar" onclick="openModalAgenda(${a.id})">✏️</span>
                  <span class="act-icon" title="Excluir" onclick="deleteAgenda(${a.id})">🗑️</span>
                </span>
              </div>
            `;
          }).join('')
        : '<p class="hint" style="margin:0;">Nenhum compromisso nesta data/filtro.</p>';
    }

    function renderMercado() {
      const lista = appState.mercado || [];
      const sumEl = document.getElementById('mercado-summary');
      const toolbarEl = document.getElementById('mercado-toolbar');
      const listEl = document.getElementById('mercado-list');

      // Coleta lojas presentes para exibir filtro discreto quando houver mais de 1 loja
      const lojasSet = new Set(['Todas']);
      lista.forEach(m => { if (m.loja) lojasSet.add(m.loja); });
      if (selectedMercadoLojaFilter !== 'Todas' && !lojasSet.has(selectedMercadoLojaFilter)) {
        selectedMercadoLojaFilter = 'Todas';
      }

      const filtrada = selectedMercadoLojaFilter === 'Todas'
        ? lista
        : lista.filter(m => (m.loja || 'Supermercado') === selectedMercadoLojaFilter);

      const allFilteredDone = filtrada.length > 0 && filtrada.every(m => Boolean(m.done));
      const someFilteredDone = filtrada.some(m => Boolean(m.done));
      const bulkToggleLabel = allFilteredDone
        ? '⬜ Desmarcar todos'
        : (someFilteredDone ? '☑️ Marcar restantes' : '☑️ Marcar todos');

      if (toolbarEl) {
        const histCount = (appState.mercadoHistorico || []).length;
        const showLojaChips = lojasSet.size > 2;
        const hasBulkBtn = filtrada.length > 0;
        const markedCount = filtrada.filter(m => Boolean(m.done)).length;
        if (showLojaChips || histCount > 0 || hasBulkBtn) {
          toolbarEl.innerHTML = `
            <div class="mercado-toolbar">
              ${hasBulkBtn ? `<button type="button" class="mercado-loja-pill" onclick="toggleAllMercado(${allFilteredDone ? 'false' : 'true'})" title="Marcar ou desmarcar todos os itens da lista">${bulkToggleLabel}</button>` : ''}
              ${markedCount > 0 ? `<button type="button" class="mercado-loja-pill" onclick="clearMarkedMercado()" title="Excluir apenas os itens já marcados (✅)">🧹 Limpar marcados (${markedCount})</button>` : ''}
              ${showLojaChips ? Array.from(lojasSet).map(lj => `
                <button type="button" class="mercado-loja-pill ${selectedMercadoLojaFilter === lj ? 'active' : ''}" onclick="setMercadoLojaFilter('${escapeJSArg(lj)}')">${escapeHTML(lj)}</button>
              `).join('') : ''}
              ${histCount > 0 ? `<button type="button" class="mercado-loja-pill" style="margin-left:auto;" onclick="openModalMercadoHistorico()">📜 Histórico (${histCount})</button>` : ''}
            </div>
          `;
        } else {
          toolbarEl.innerHTML = '';
        }
      }

      let subtotalMarcados = 0;
      let totalGeral = 0;
      let qtdMarcados = 0;
      filtrada.forEach(m => {
        const itemTot = getMercadoItemTotal(m);
        totalGeral += itemTot;
        if (m.done) {
          qtdMarcados++;
          subtotalMarcados += itemTot;
        }
      });

      if (sumEl) {
        sumEl.innerHTML = filtrada.length
          ? `
            <div class="mercado-summary-bar">
              <div>
                <span>🛒 Carrinho (${qtdMarcados}/${filtrada.length})</span>
                ${totalGeral > subtotalMarcados ? `<div style="font-size:11px; color:var(--text-muted); font-weight:700;">Total previsto da lista: ${formatCurrencyBR(totalGeral)}</div>` : ''}
              </div>
              <div style="display:flex; align-items:center; gap:8px;">
                <button type="button" class="btn-mini" onclick="toggleAllMercado(${allFilteredDone ? 'false' : 'true'})" title="Marcar ou desmarcar todos os itens">${allFilteredDone ? 'Desmarcar todos' : 'Marcar todos'}</button>
                <strong>${formatCurrencyBR(subtotalMarcados)}</strong>
              </div>
            </div>
          `
          : '';
      }

      if (!filtrada.length) {
        listEl.innerHTML = '<p class="hint" style="margin:0;">Lista vazia. Toque em <strong>+ Item</strong> ou <strong>⚡ Frequentes</strong> para montar suas compras.</p>';
        return;
      }

      // Agrupa por seção / corredor do mercado
      const groupedHTML = [];
      MERCADO_SECOES.forEach(sec => {
        const itensSec = filtrada.filter(m => (m.categoria || inferMercadoCategoria(m.item)) === sec.nome);
        if (!itensSec.length) return;
        // Pendentes primeiro, marcados no carrinho depois
        itensSec.sort((a, b) => (a.done === b.done ? 0 : (a.done ? 1 : -1)));
        const secTotal = itensSec.reduce((acc, it) => acc + getMercadoItemTotal(it), 0);

        groupedHTML.push(`
          <div class="mercado-aisle-group">
            <div class="mercado-aisle-header">
              <span>${sec.emoji} ${escapeHTML(sec.nome)} (${itensSec.length})</span>
              <span>${secTotal > 0 ? formatCurrencyBR(secTotal) : ''}</span>
            </div>
            ${itensSec.map(m => {
              const q = Number(m.qtd) || 1;
              const un = m.unidade || 'un';
              const tot = getMercadoItemTotal(m);
              const unit = getMercadoItemUnitPrice(m);
              const qtdLabel = (q !== 1 || un !== 'un') ? `<span class="mercado-qty-badge">${q} ${escapeHTML(un)}</span>` : '';
              const unitDetail = (q !== 1 && unit > 0) ? ` <small style="opacity:0.75;">(${formatCurrencyBR(unit)}/${escapeHTML(un)})</small>` : '';
              const lojaBadge = (selectedMercadoLojaFilter === 'Todas' && m.loja && m.loja !== 'Supermercado')
                ? `<span class="mercado-loja-tag">${escapeHTML(m.loja)}</span>` : '';

              return `
                <div class="check-item ${m.done ? 'done' : ''}">
                  <span onclick="toggleMercado(${m.id})" style="flex:1;">
                    <span class="item-text-main">${m.done ? '✅' : '⬜'} ${qtdLabel}${escapeHTML(m.item)}${lojaBadge}</span>
                    ${tot > 0
                      ? `<span class="valor-pill" title="Toque para ajustar preço/qtd" onclick="openQuickPriceMercado(${m.id}, event)">${formatCurrencyBR(tot)}${unitDetail}</span>`
                      : `<span class="valor-pill add-price" title="Informar preço no carrinho" onclick="openQuickPriceMercado(${m.id}, event)">+ R$</span>`}
                  </span>
                  <span class="item-actions-inline">
                    <span class="act-icon" title="Editar" onclick="openModalMercado(${m.id})">✏️</span>
                    <span class="act-icon" title="Excluir" onclick="deleteMercado(${m.id})">🗑️</span>
                  </span>
                </div>
              `;
            }).join('')}
          </div>
        `);
      });

      listEl.innerHTML = groupedHTML.join('');
    }

    function renderDespesas() {
      const lista = appState.despesas || [];
      let totalGeral = 0;
      let pauloPagouDiv = 0;
      let isabelaPagouDiv = 0;

      lista.forEach(d => {
        const val = Number(d.valor) || 0;
        totalGeral += val;
        if (d.dividido) {
          if (d.pagoPor === 'Paulo') pauloPagouDiv += val;
          else if (d.pagoPor === 'Isabela') isabelaPagouDiv += val;
        }
      });

      const diff = (pauloPagouDiv - isabelaPagouDiv) / 2;
      let acertoTexto = 'Contas compartilhadas empatadas (R$ 0,00)';
      if (diff > 0.01) acertoTexto = `Isabela acerta ${formatCurrencyBR(diff)} com Paulo`;
      else if (diff < -0.01) acertoTexto = `Paulo acerta ${formatCurrencyBR(Math.abs(diff))} com Isabela`;

      document.getElementById('familia-despesas-summary').innerHTML = `
        <div class="finance-summary-grid">
          <div class="finance-stat-box"><span>Total Lançado</span><strong>${formatCurrencyBR(totalGeral)}</strong></div>
          <div class="finance-stat-box"><span>Paulo (Divid.)</span><strong>${formatCurrencyBR(pauloPagouDiv)}</strong></div>
          <div class="finance-stat-box"><span>Isabela (Divid.)</span><strong>${formatCurrencyBR(isabelaPagouDiv)}</strong></div>
        </div>
        <div class="finance-balance-banner">
          <span>⚖️ ${acertoTexto}</span>
        </div>
      `;

      document.getElementById('familia-despesas-list').innerHTML = lista.length
        ? lista.map(d => {
            const isOk = d.status === 'aprovada';
            return `
              <div class="despesa-row">
                <div style="flex:1; min-width:0;">
                  <div>
                    <strong>${escapeHTML(d.descricao)}</strong>
                    <span class="despesa-status-badge ${isOk ? 'aprovada' : ''}" onclick="toggleDespesaStatus(${d.id})" style="cursor:pointer;">
                      ${isOk ? '✅ OK' : '⏳ Pendente'}
                    </span>
                  </div>
                  <div style="font-size:11px; color:var(--text-muted); margin-top:2px;">
                    ${formatShortBR(d.date)} · Pago por <strong>${escapeHTML(d.pagoPor)}</strong> · ${d.dividido ? 'Dividido 50/50' : 'Individual'}
                  </div>
                </div>
                <div style="text-align:right; flex-shrink:0;">
                  <strong style="display:block; font-size:14px; color:var(--text-main);">${formatCurrencyBR(d.valor)}</strong>
                  <div class="item-actions-inline" style="justify-content:flex-end; margin-top:4px;">
                    <button type="button" class="btn-bridge ${d.enviadoFinanceiro ? 'sent' : ''}" onclick="openBridgeFromDespesa(${d.id})" title="Lançar no App de Finanças">
                      ${d.enviadoFinanceiro ? '✅ Finanças' : '💸 Finanças'}
                    </button>
                    <span class="act-icon" title="Editar" onclick="openModalDespesa(${d.id})">✏️</span>
                    <span class="act-icon" title="Excluir" onclick="deleteDespesa(${d.id})">🗑️</span>
                  </div>
                </div>
              </div>
            `;
          }).join('')
        : '<p class="hint" style="margin:0;">Nenhuma despesa compartilhada lançada.</p>';
    }

    function renderFamiliaAbastecimento() {
      const sumEl = document.getElementById('familia-abastecimento-summary');
      const listEl = document.getElementById('familia-abastecimento-list');
      if (!sumEl || !listEl) return;

      const stats = computeFuelAnalytics('Todos');

      sumEl.innerHTML = `
        <div class="finance-summary-grid">
          <div class="finance-stat-box">
            <span>Média Consumo</span>
            <strong>${stats.mediaGeralKmL ? `${stats.mediaGeralKmL.toFixed(1).replace('.', ',')} km/L` : '-- km/L'}</strong>
          </div>
          <div class="finance-stat-box">
            <span>Gasto no Mês</span>
            <strong>${formatCurrencyBR(stats.gastoMes)}</strong>
          </div>
          <div class="finance-stat-box">
            <span>Último Odôm.</span>
            <strong>${stats.maiorOdometro > 0 ? `${stats.maiorOdometro.toLocaleString('pt-BR')} km` : '--'}</strong>
          </div>
        </div>
      `;

      listEl.innerHTML = stats.registros.length
        ? stats.registros.slice(0, 5).map(r => {
            const mediaBadge = r.kmPorLitro
              ? `<span class="fuel-badge">⚡ ${r.kmPorLitro.toFixed(1).replace('.', ',')} km/L</span>`
              : (r.tanqueCheio
                  ? `<span class="fuel-badge">⛽ Cheio</span>`
                  : `<span class="fuel-badge partial">Parcial</span>`);

            return `
              <div class="despesa-row">
                <div style="flex:1; min-width:0;">
                  <div>
                    <strong>${escapeHTML(r.veiculo)} · ${escapeHTML(r.combustivel || 'Gasolina')}</strong>
                    ${mediaBadge}
                  </div>
                  <div style="font-size:11px; color:var(--text-muted); margin-top:2px;">
                    ${formatShortBR(r.date)} · ${Number(r.litros).toFixed(1).replace('.', ',')}L · ${Number(r.odometro).toLocaleString('pt-BR')} km · por <strong>${escapeHTML(r.pagoPor || 'Paulo')}</strong>
                  </div>
                </div>
                <div style="text-align:right; flex-shrink:0;">
                  <strong style="display:block; font-size:14px; color:var(--text-main);">${formatCurrencyBR(r.valor)}</strong>
                  <div class="item-actions-inline" style="justify-content:flex-end; margin-top:4px;">
                    <button type="button" class="btn-bridge ${r.enviadoFinanceiro ? 'sent' : ''}" onclick="openBridgeFromAbastecimento(${r.id}, { stayOnFamilia: true })" title="Lançar no App de Finanças">
                      ${r.enviadoFinanceiro ? '✅ Finanças' : '💸 Finanças'}
                    </button>
                    <span class="act-icon" title="Editar" onclick="openModalNovoAbastecimento(${r.id}, { fromFamiliaTab: true })">✏️</span>
                  </div>
                </div>
              </div>
            `;
          }).join('')
        : '<p class="hint" style="margin:0;">Nenhum abastecimento registrado ainda. Toque em "+ Abastecer" para lançar.</p>';
    }

    function renderSaude() {
      const s = appState.saude;
      const remedios = s.remedios || [];

      document.getElementById('remedio-box').innerHTML = remedios.length
        ? remedios.map(r => {
            const prox = getProximaDoseInfo(r);
            return `
              <div class="remedio-card ${prox && prox.overdue ? 'overdue' : ''}">
                <div class="remedio-top">
                  <div>
                    <strong style="font-size:15px;">${escapeHTML(r.nome)}</strong> (${escapeHTML(r.dosagem)})
                    <div style="font-size:13px; color:var(--text-muted); margin-top:3px;">
                      Última dose: <strong>${escapeHTML(r.ultimaDoseTexto)}</strong> por ${escapeHTML(r.responsavelUltima)}
                    </div>
                    ${prox ? `<div style="font-size:12px; font-weight:800; color:${prox.overdue ? 'var(--accent-dark)' : 'var(--primary-dark)'}; margin-top:3px;">
                      ${prox.overdue ? '⏰ Dose atrasada! Prevista para ' : '⏱️ Próxima dose prevista: '}${escapeHTML(prox.texto)}
                    </div>` : ''}
                  </div>
                  <div class="remedio-actions-top">
                    <button type="button" class="icon-btn-tiny" title="Editar remédio" onclick="openModalNovoRemedio(${r.id})">✏️</button>
                    <button type="button" class="icon-btn-tiny" title="Encerrar remédio" onclick="deleteRemedio(${r.id})">🗑️</button>
                  </div>
                </div>
                <button type="button" class="btn-dose" onclick="openModalRegistrarDose(${r.id})">✅ Registrar Dose Agora</button>
              </div>
            `;
          }).join('')
        : '<p class="hint" style="margin:0;">Nenhum remédio contínuo/ativo cadastrado. Toque em "+ Remédio".</p>';

      const logs = s.historicoDoses || [];
      document.getElementById('dose-history-box').innerHTML = logs.length
        ? logs.slice(0, 15).map(l => `
            <div class="dose-log-row">
              <div class="dose-log-main">
                <strong>${escapeHTML(l.remedioNome)}</strong> <span style="color:var(--text-muted);">(${escapeHTML(l.dosagem)})</span>
                <div class="dose-log-meta">🕒 ${escapeHTML(formatTimeFromTimestamp(l.timestamp))} · por <strong>${escapeHTML(l.responsavel)}</strong></div>
              </div>
              <div class="dose-log-btns">
                <button type="button" class="icon-btn-tiny" title="Corrigir horário ou responsável" onclick="openModalEditarDoseLog(${l.id})">✏️</button>
                <button type="button" class="icon-btn-tiny" title="Excluir registro errado" onclick="deleteDoseLog(${l.id})">🗑️</button>
              </div>
            </div>
          `).join('')
        : '<p class="hint" style="margin:0;">Nenhuma dose registrada no histórico.</p>';

      document.getElementById('ficha-saude-box').innerHTML = `
        <p><strong>Tipo Sanguíneo:</strong> ${escapeHTML(s.ficha.tipoSanguineo)}</p>
        <p><strong>⚠️ Alergias:</strong> ${escapeHTML(s.ficha.alergias)}</p>
        <p><strong>Pediatra:</strong> ${escapeHTML(s.ficha.pediatra)}</p>
        <p><strong>Plano / Cart.:</strong> ${escapeHTML(s.ficha.plano)}</p>
        ${renderDudaEssentialDocsMirrorHTML()}
      `;

      const vacinas = s.vacinas || [];
      document.getElementById('vacinas-list-box').innerHTML = vacinas.length
        ? vacinas.map(v => `
            <div class="vaccine-row">
              <div>
                <strong>${escapeHTML(v.nome)}</strong>
                <div style="font-size:11px; color:var(--text-muted);">${formatShortBR(v.data)}</div>
              </div>
              <span class="item-actions-inline">
                <span class="vaccine-pill ${v.status === 'proxima' ? 'upcoming' : ''}">
                  ${v.status === 'proxima' ? '📅 Próxima' : '✅ Tomada'}
                </span>
                <span class="act-icon" title="Editar" onclick="openModalVacina(${v.id})">✏️</span>
                <span class="act-icon" title="Excluir" onclick="deleteVacina(${v.id})">🗑️</span>
              </span>
            </div>
          `).join('')
        : '<p class="hint" style="margin:0;">Nenhuma vacina cadastrada.</p>';
    }

    function renderApoio() {
      const today = getTodayISO();
      const iso = apoioSelectedDateISO || today;
      const isToday = iso === today;
      const dObj = parseISOToLocalDate(iso);
      const diaSemana = DIAS_SEMANA_PT[dObj.getDay()];

      document.getElementById('apoio-day-label').textContent = isToday ? `Hoje · ${formatShortBR(iso)}` : formatShortBR(iso);
      document.getElementById('apoio-day-sublabel').textContent = diaSemana;
      document.getElementById('btn-apoio-back-today').classList.toggle('hidden', isToday);

      const log = getLogisticaForDate(iso);
      document.getElementById('apoio-logistica-title').textContent = isToday ? '🎒 Logística da Duda · Hoje' : `🎒 Logística · ${formatShortBR(iso)}`;
      document.getElementById('apoio-leva').textContent = log.leva;
      document.getElementById('apoio-busca').textContent = log.busca;

      document.getElementById('apoio-agenda-title').textContent = isToday ? '📅 Agenda da Duda · Hoje' : `📅 Agenda · ${formatShortBR(iso)}`;
      const dudaAgenda = getEventsForDate(iso)
        .filter(ev => {
          const cat = ev.categoria === 'Casal' ? 'Família' : (ev.categoria || 'Família');
          return cat === 'Duda' || cat === 'Família';
        })
        .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));

      document.getElementById('apoio-agenda-list').innerHTML = dudaAgenda.length
        ? dudaAgenda.map(a => {
            const cat = a.categoria === 'Casal' ? 'Família' : (a.categoria || 'Família');
            const rec = getRecorrenciaLabel(a.recorrencia);
            return `
              <div class="agenda-item">
                <div>
                  <span class="agenda-tag">${cat === 'Duda' ? '🌟 Duda' : '🏡 Família'}</span>
                  <strong>${a.time ? escapeHTML(a.time) + ' - ' : ''}</strong>${escapeHTML(a.titulo)}
                  ${rec ? `<span class="valor-pill">${escapeHTML(rec)}</span>` : ''}
                </div>
              </div>
            `;
          }).join('')
        : '<p class="hint" style="margin:0;">Sem compromissos da Duda nesta data.</p>';

      const apoioMissoesTitle = document.getElementById('apoio-missoes-title');
      if (apoioMissoesTitle) {
        apoioMissoesTitle.textContent = isToday ? '🌟 Missões da Duda · Hoje' : `🌟 Missões da Duda · ${formatShortBR(iso)}`;
      }
      const apoioDayMissions = getMissionsForDate(iso);
      const apoioDoneIds = getCompletedIdsForDate(iso);
      const apoioDoneCount = apoioDayMissions.filter(m => apoioDoneIds.includes(m.id)).length;
      const apoioCounterEl = document.getElementById('apoio-missoes-counter');
      if (apoioCounterEl) {
        apoioCounterEl.textContent = `${apoioDoneCount} de ${apoioDayMissions.length} feitas`;
      }
      const apoioMissoesList = document.getElementById('apoio-missoes-list');
      if (apoioMissoesList) {
        const isFutureDay = iso > today;
        const sortedMissions = sortDudaMissions(apoioDayMissions, apoioDoneIds);
        apoioMissoesList.innerHTML = sortedMissions.length
          ? sortedMissions.map(m => {
              const isDone = apoioDoneIds.includes(m.id);
              const isApoioExtra = Boolean(m.criadoPorApoio);
              const desc = (m.descricao || '').trim();
              const turnoIcon = m.turno === 'Manhã' ? '☀️' : (m.turno === 'Tarde' ? '🌤️' : '🌙');
              const badgeLabel = isApoioExtra
                ? `⚡ Extra · por ${m.criadoPorApoio}`
                : `${turnoIcon} ${m.turno || 'Manhã'}`;
              return `
                <div class="check-item ${isDone ? 'done' : ''}">
                  <div onclick="${isFutureDay ? "showToast('Missões de dias futuros ainda não podem ser marcadas.', true)" : `toggleMissaoApoio('${iso}', ${m.id})`}" style="flex:1; min-width:0; cursor:${isFutureDay ? 'default' : 'pointer'};">
                    <div>
                      <span class="mission-freq-badge ${isApoioExtra ? 'oneoff' : ''}">${escapeHTML(badgeLabel)}</span>
                      <span class="item-text-main">${isDone ? '✅' : '⬜'} ${escapeHTML(m.emoji)} <strong>${escapeHTML(m.titulo)}</strong></span>
                    </div>
                    ${desc ? `<span class="mission-desc-preview">${escapeHTML(desc)}</span>` : ''}
                  </div>
                  <span class="item-actions-inline">
                    ${desc ? `<button type="button" class="btn-mission-detail" onclick="openModalDetalheMissao(${m.id})" title="Ver detalhamento">ℹ️</button>` : ''}
                    <span class="badge-user">+1 ⭐</span>
                    ${isApoioExtra ? `
                      <span class="act-icon" title="Editar missão extra" onclick="openModalMissaoExtraApoio(${m.id})">✏️</span>
                      <span class="act-icon" title="Excluir missão extra" onclick="deleteMissaoExtraApoio(${m.id})">🗑️</span>
                    ` : ''}
                  </span>
                </div>
              `;
            }).join('')
          : '<p class="hint" style="margin:0;">Nenhuma missão programada para este dia. Toque em "+ Extra" se precisar adicionar uma tarefa.</p>';
      }

      const s = appState.saude;
      const remedios = s.remedios || [];
      document.getElementById('apoio-remedio-box').innerHTML = remedios.length
        ? remedios.map(r => {
            const prox = getProximaDoseInfo(r);
            return `
              <div class="remedio-card ${prox && prox.overdue ? 'overdue' : ''}">
                <strong>${escapeHTML(r.nome)}</strong> (${escapeHTML(r.dosagem)})
                <div style="font-size:13px; color:var(--text-muted); margin-top:3px;">
                  Última dose: <strong>${escapeHTML(r.ultimaDoseTexto)}</strong> por ${escapeHTML(r.responsavelUltima)}
                </div>
                ${prox ? `<div style="font-size:12px; font-weight:800; color:${prox.overdue ? 'var(--accent-dark)' : 'var(--primary-dark)'}; margin-top:3px;">
                  ${prox.overdue ? '⏰ Dose atrasada! Prevista para ' : '⏱️ Próxima dose: '}${escapeHTML(prox.texto)}
                </div>` : ''}
              </div>
            `;
          }).join('')
        : '<p class="hint" style="margin:0;">Nenhum remédio ativo hoje.</p>';

      const apoioCheckinTitle = document.getElementById('apoio-checkin-title');
      const btnApoioCheckin = document.getElementById('btn-apoio-checkin');
      const apoioCheckinBox = document.getElementById('apoio-checkin-box');
      if (apoioCheckinBox) {
        const ci = appState.checkinsApoio && appState.checkinsApoio[iso];
        if (apoioCheckinTitle) {
          apoioCheckinTitle.textContent = isToday ? '📋 Check-in Diário da Duda' : `📋 Check-in · ${formatShortBR(iso)}`;
        }
        if (btnApoioCheckin) {
          btnApoioCheckin.textContent = ci ? '✏️ Atualizar' : '+ Registrar';
        }
        apoioCheckinBox.innerHTML = ci
          ? renderCheckinSummaryContentHTML(ci)
          : '<p class="hint" style="margin:0;">Registre rapidamente alimentação, sono/soneca, humor, água/banho e observações do dia para os pais acompanharem.</p>';
      }

      document.getElementById('apoio-ficha-box').innerHTML = `
        <p><strong>⚠️ Alergias:</strong> ${escapeHTML(s.ficha.alergias)}</p>
        <p><strong>Tipo Sanguíneo:</strong> ${escapeHTML(s.ficha.tipoSanguineo)}</p>
        <p><strong>Pediatra:</strong> ${escapeHTML(s.ficha.pediatra)}</p>
        <p><strong>Plano / Cart.:</strong> ${escapeHTML(s.ficha.plano)}</p>
        ${renderDudaEssentialDocsMirrorHTML()}
      `;

      const apoioMuralTitle = document.getElementById('apoio-mural-title');
      if (apoioMuralTitle) {
        apoioMuralTitle.textContent = isToday ? '📌 Mural de Hoje' : `📌 Mural · ${formatShortBR(iso)}`;
      }
      const apoioMuralList = document.getElementById('apoio-mural-list');
      if (apoioMuralList) {
        const muralDoDia = (appState.mural || []).filter(m => !m.date || m.date === iso);
        apoioMuralList.innerHTML = muralDoDia.length
          ? muralDoDia.map(m => `
              <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; padding:7px 0; border-bottom:1px solid rgba(133,77,14,0.12); font-size:14px;">
                <div><strong>${escapeHTML(m.autor)}:</strong> ${escapeHTML(m.texto)}</div>
                <span class="item-actions-inline">
                  <span class="act-icon" title="Editar" onclick="openModalMuralApoio(${m.id})">✏️</span>
                  <span class="act-icon" title="Excluir" onclick="deleteMural(${m.id})">🗑️</span>
                </span>
              </div>
            `).join('')
          : '<p class="hint" style="margin:0;">Nenhum recado registrado neste dia.</p>';
      }
    }

    function renderAdminDuda() {
      const saldo = appState.estrelasTotais || 0;
      document.getElementById('admin-estrelas-count').textContent = `⭐ ${saldo} estrelas`;

      const today = getTodayISO();
      const thisMon = getMondayOfWeekISO(today);
      const weekDates = getWeekDatesArray(thisMon);

      if (!weekDates.includes(adminWeekSelectedDateISO) || adminWeekSelectedDateISO > today) {
        adminWeekSelectedDateISO = today;
      }

      document.getElementById('admin-week-range-label').textContent = `Semana atual (${formatShortBR(weekDates[0])} a ${formatShortBR(weekDates[6])}) · Toque em um dia`;
      document.getElementById('admin-week-strip').innerHTML = weekDates.map((iso, idx) => {
        const dayM = getMissionsForDate(iso);
        const dayDoneIds = getCompletedIdsForDate(iso);
        const doneCount = dayM.filter(m => dayDoneIds.includes(m.id)).length;
        const totalForDay = dayM.length;
        const isToday = iso === today;
        const isSelected = iso === adminWeekSelectedDateISO;
        const isFuture = iso > today;
        return `
          <button type="button" class="week-day-pill ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''} ${isFuture ? 'future' : ''}"
            ${isFuture ? 'disabled' : `onclick="selectAdminWeekDay('${iso}')"`}>
            <small>${DIAS_CURTOS_SEG_DOM[idx]}</small>
            <strong>${iso.split('-')[2]}</strong>
            <span>${isFuture ? '-' : `${doneCount}/${totalForDay}`}</span>
          </button>
        `;
      }).join('');

      const selDayObj = parseISOToLocalDate(adminWeekSelectedDateISO);
      const selDayLabel = adminWeekSelectedDateISO === today
        ? `Hoje (${formatShortBR(adminWeekSelectedDateISO)} · ${DIAS_SEMANA_PT[selDayObj.getDay()]})`
        : `${formatShortBR(adminWeekSelectedDateISO)} · ${DIAS_SEMANA_PT[selDayObj.getDay()]}`;
      const selDoneIds = getCompletedIdsForDate(adminWeekSelectedDateISO);
      const selDayMissions = sortDudaMissions(getMissionsForDate(adminWeekSelectedDateISO), selDoneIds);
      const selDoneCount = selDayMissions.filter(m => selDoneIds.includes(m.id)).length;

      document.getElementById('admin-week-day-detail').innerHTML = `
        <div class="admin-day-detail-box">
          <div class="admin-day-detail-head">
            <strong>📋 Missões de ${escapeHTML(selDayLabel)}</strong>
            <span class="week-badge-stars">⭐ ${selDoneCount} / ${selDayMissions.length} feitas</span>
          </div>
          ${selDayMissions.length
            ? selDayMissions.map(m => {
                const isDone = selDoneIds.includes(m.id);
                return `
                  <div class="admin-day-mission-row">
                    <span onclick="toggleMissionOnSpecificAdminDate('${adminWeekSelectedDateISO}', ${m.id})" style="cursor:pointer; flex:1;">
                      ${isDone ? '✅' : '⬜'} <strong>${escapeHTML(m.emoji)} ${escapeHTML(m.titulo)}</strong>
                      <small style="color:var(--text-muted); font-weight:700;">${escapeHTML(formatMissionAdminBadge(m))}</small>
                    </span>
                    <span class="item-actions-inline">
                      ${(m.descricao || '').trim() ? `<button type="button" class="btn-mission-detail" onclick="openModalDetalheMissao(${m.id})">ℹ️</button>` : ''}
                      <span class="badge-user" style="cursor:pointer;" onclick="toggleMissionOnSpecificAdminDate('${adminWeekSelectedDateISO}', ${m.id})">
                        ${isDone ? '+1 ⭐' : 'Pendente'}
                      </span>
                    </span>
                  </div>
                `;
              }).join('')
            : '<p class="hint" style="margin:0;">Nenhuma missão programada para este dia.</p>'}
        </div>
      `;

      const { medals } = computeDudaStatsAndMedals();
      renderStreakBoxes();
      document.getElementById('admin-duda-medals-box').innerHTML = medals.map(med => `
        <span class="medal-pill ${med.unlocked ? '' : 'locked'}">${med.unlocked ? med.icon : '🔒'} ${escapeHTML(med.label)}</span>
      `).join('');

      document.getElementById('admin-duda-long-goal-box').innerHTML = renderLongGoalCardHTML(true);

      const pastWeeks = getPastWeeksSummary(4);
      document.getElementById('admin-past-weeks-list').innerHTML = pastWeeks.map(w => `
        <div class="week-history-row">
          <span>Semana <strong>${escapeHTML(w.label)}</strong></span>
          <span class="week-badge-stars">⭐ ${w.stars} / ${w.maxStars}</span>
        </div>
      `).join('');

      const starLogs = appState.historicoEstrelas || [];
      document.getElementById('admin-star-history-list').innerHTML = starLogs.length
        ? starLogs.slice(0, 30).map(h => {
            const isPen = h.tipo === 'penalty' || h.delta < 0;
            const sign = h.delta > 0 ? `+${h.delta}` : `${h.delta}`;
            return `
              <div class="star-log-row ${isPen ? 'penalty' : ''}">
                <div style="flex:1; min-width:0;">
                  <strong>${isPen ? '⚠️ Penalidade' : (h.tipo === 'redeem' ? '🎁 Resgate' : '🌟 Bônus')}</strong>
                  <div style="font-size:13px; margin-top:2px;">${escapeHTML(h.motivo)}</div>
                  <div style="font-size:11px; color:var(--text-muted); margin-top:2px;">
                    ${formatShortBR(h.date)} · por <strong>${escapeHTML(h.autor || 'Pais')}</strong>
                    ${isPen ? (h.vistaPelaDuda ? ' · 👀 Duda já leu' : ' · 🔔 Visível no topo da Duda') : ''}
                  </div>
                </div>
                <div style="display:flex; flex-direction:column; align-items:flex-end; gap:6px; flex-shrink:0;">
                  <span class="star-log-delta">${sign} ⭐</span>
                  <span class="item-actions-inline">
                    <span class="act-icon" title="Editar lançamento" onclick="openModalEditarStarLog(${h.id})">✏️</span>
                    <span class="act-icon" title="Excluir lançamento" onclick="deleteStarLog(${h.id})">🗑️</span>
                  </span>
                </div>
              </div>
            `;
          }).join('')
        : '<p class="hint" style="margin:0;">Nenhum ajuste manual ou penalidade registrada.</p>';

      const wishes = appState.desejos || [];
      const activeGoal = getActiveLongGoalWish();
      document.getElementById('admin-wishes-list').innerHTML = wishes.length
        ? wishes.map(w => {
            const isPending = w.status === 'pendente';
            const isRejected = w.status === 'recusado';
            const canApprove = isPending && saldo >= w.custo;
            const isPinned = activeGoal && activeGoal.id === w.id;
            return `
              <div class="wish-admin-card" style="${isRejected ? 'background:var(--accent-soft); border-color:var(--accent-border);' : (w.status === 'aprovado' ? 'background:var(--primary-soft); border-color:var(--primary-border);' : '')}">
                <div class="wish-admin-top">
                  <div>
                    <strong style="font-size:15px;">${escapeHTML(w.titulo)}</strong>
                    <div style="font-size:12px; color:var(--text-muted); margin-top:2px;">Custo: <strong>⭐ ${w.custo} estrelas</strong> ${isPinned ? '· 🎯 Meta Principal' : ''}</div>
                  </div>
                  <span class="item-actions-inline">
                    <span class="wish-status-pill ${w.status === 'aprovado' ? 'approved' : (isRejected ? 'rejected' : '')}">
                      ${w.status === 'aprovado' ? '✅ Aprovado' : (isRejected ? '❌ Recusado' : '⏳ Pendente')}
                    </span>
                    <span class="act-icon" title="Excluir pedido" onclick="deleteWish(${w.id})">🗑️</span>
                  </span>
                </div>
                ${isRejected && w.motivoRecusa ? `<div class="wish-reason-box">Motivo enviado à Duda: "${escapeHTML(w.motivoRecusa)}"</div>` : ''}
                ${isPending ? `
                  <div class="wish-actions">
                    <button type="button" class="btn-approve" onclick="approveWish(${w.id})" ${!canApprove ? 'style="opacity:0.55;"' : ''}>
                      ${canApprove ? `✅ Aprovar (-${w.custo}⭐)` : `Faltam ${w.custo - saldo}⭐`}
                    </button>
                    ${!isPinned ? `<button type="button" class="btn-secondary" style="padding:10px;" onclick="pinWishAsMainGoal(${w.id})" title="Fixar como meta principal">🎯</button>` : ''}
                    <button type="button" class="btn-reject" onclick="openModalRecusarDesejo(${w.id})">❌ Recusar</button>
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')
        : '<p class="hint" style="margin:0;">A Duda ainda não enviou nenhum pedido de desejo.</p>';

      const todayDoneIdsAdmin = getCompletedIdsForDate(today);
      const sortedAdminMissoes = sortDudaMissions(appState.missoes, todayDoneIdsAdmin);
      document.getElementById('admin-missoes-list').innerHTML = sortedAdminMissoes.length
        ? sortedAdminMissoes.map(m => {
            const desc = (m.descricao || '').trim();
            const isOneOff = (m.frequenciaTipo === 'extraordinaria' || m.frequenciaTipo === 'data_especifica');
            return `
              <div class="check-item">
                <div style="flex:1; min-width:0;">
                  <div>
                    <span class="mission-freq-badge ${isOneOff ? 'oneoff' : ''}">${escapeHTML(formatMissionAdminBadge(m))}</span>
                    ${escapeHTML(m.emoji)} <strong>${escapeHTML(m.titulo)}</strong>
                  </div>
                  ${desc ? `<span class="mission-desc-preview">${escapeHTML(desc)}</span>` : ''}
                </div>
                <span class="item-actions-inline">
                  <span class="badge-user">+1 ⭐</span>
                  <span class="act-icon" title="Editar missão e frequência" onclick="openModalMissao(${m.id})">✏️</span>
                  <span class="act-icon" title="Remover" onclick="deleteMissao(${m.id})">🗑️</span>
                </span>
              </div>
            `;
          }).join('')
        : '<p class="hint" style="margin:0;">Nenhuma missão cadastrada. Toque em "+ Missão" para criar.</p>';
    }

    function renderDuda() {
      const today = getTodayISO();
      if (dudaSelectedDateISO > today) dudaSelectedDateISO = today;

      const isSelectedToday = dudaSelectedDateISO === today;
      const dayMissions = getMissionsForDate(dudaSelectedDateISO);
      const doneIds = getCompletedIdsForDate(dudaSelectedDateISO);
      const total = dayMissions.length;
      const done = dayMissions.filter(m => doneIds.includes(m.id)).length;
      const pct = total ? Math.round((done / total) * 100) : 0;
      const saldo = appState.estrelasTotais || 0;

      document.getElementById('duda-today-stars').textContent = `⭐ ${done} ${done === 1 ? 'estrela' : 'estrelas'} ${isSelectedToday ? 'hoje' : `em ${formatShortBR(dudaSelectedDateISO)}`}`;
      document.getElementById('duda-total-stars').textContent = `🏆 Saldo: ${saldo} ${saldo === 1 ? 'estrela' : 'estrelas'} ▾`;
      document.getElementById('duda-counter-text').textContent = `${done} de ${total} Missões Feitas!`;
      document.getElementById('duda-progress-fill').style.width = pct + '%';

      const banner = document.getElementById('duda-celebration-banner');
      if (total > 0 && done === total) {
        banner.textContent = isSelectedToday
          ? '🎉 INCRÍVEL DUDA! Você completou TODAS as missões de hoje!'
          : `🎉 Você completou TODAS as missões de ${formatShortBR(dudaSelectedDateISO)}!`;
        banner.classList.remove('hidden');
      } else {
        banner.classList.add('hidden');
      }

      const recentPenalties = (appState.historicoEstrelas || []).filter(h => (h.tipo === 'penalty' || h.delta < 0) && !h.vistaPelaDuda);
      const transContainer = document.getElementById('duda-transparency-container');
      if (recentPenalties.length > 0) {
        transContainer.innerHTML = `
          <div class="duda-transparency-card">
            <div class="duda-transparency-head">
              <h3>💬 Recado Importante sobre Estrelas</h3>
              <button type="button" class="btn-past-weeks" style="background:#fff; color:var(--accent-dark); border:1px solid var(--accent-border);" onclick="openModalDudaExtrato()">Ver Tudo</button>
            </div>
            ${recentPenalties.map(p => `
              <div class="duda-penalty-item">
                <div>
                  <strong>${p.delta} ${Math.abs(p.delta) === 1 ? 'estrela' : 'estrelas'} (${formatShortBR(p.date)})</strong>
                  <p>${escapeHTML(p.motivo)}</p>
                  <small>Explicado por ${escapeHTML(p.autor || 'Pais')}</small>
                </div>
                <button type="button" class="btn-duda-ack" onclick="acknowledgePenaltyDuda(${p.id})">Entendi 👍</button>
              </div>
            `).join('')}
          </div>
        `;
      } else {
        transContainer.innerHTML = '';
      }

      const thisMon = getMondayOfWeekISO(today);
      const weekDates = getWeekDatesArray(thisMon);
      let weekTotalStars = 0;
      weekDates.forEach(d => {
        const mForDay = getMissionsForDate(d);
        const doneForDay = getCompletedIdsForDate(d);
        weekTotalStars += mForDay.filter(m => doneForDay.includes(m.id)).length;
      });

      document.getElementById('duda-week-title').textContent = `📅 Minha Semana (${weekTotalStars} ⭐)`;
      document.getElementById('duda-week-strip').innerHTML = weekDates.map((iso, idx) => {
        const mForDay = getMissionsForDate(iso);
        const doneForDay = getCompletedIdsForDate(iso);
        const dCount = mForDay.filter(m => doneForDay.includes(m.id)).length;
        const isT = iso === today;
        const isSel = iso === dudaSelectedDateISO;
        const isFut = iso > today;
        return `
          <button type="button" class="week-day-pill ${isT ? 'today' : ''} ${isSel ? 'selected' : ''} ${isFut ? 'future' : ''}"
            ${isFut ? 'disabled' : `onclick="selectDudaWeekDay('${iso}')"`}>
            <small>${DIAS_CURTOS_SEG_DOM[idx]}</small>
            <strong>${iso.split('-')[2]}</strong>
            <span>${isFut ? '-' : `${dCount}⭐`}</span>
          </button>
        `;
      }).join('');

      const { medals } = computeDudaStatsAndMedals();
      renderStreakBoxes();
      document.getElementById('duda-medals-container').innerHTML = medals.map(med => `
        <span class="medal-pill ${med.unlocked ? '' : 'locked'}">${med.unlocked ? med.icon : '🔒'} ${escapeHTML(med.label)}</span>
      `).join('');

      const roNotice = document.getElementById('duda-readonly-notice');
      if (!isSelectedToday) {
        roNotice.innerHTML = `👀 Você está vendo as missões de <strong>${formatShortBR(dudaSelectedDateISO)}</strong> (somente consulta). <span style="text-decoration:underline; cursor:pointer;" onclick="selectDudaWeekDay('${today}')">Voltar para Hoje</span>`;
        roNotice.classList.remove('hidden');
      } else {
        roNotice.classList.add('hidden');
      }

      document.getElementById('duda-long-goal-container').innerHTML = renderLongGoalCardHTML(false);

      const wishes = appState.desejos || [];
      document.getElementById('duda-wishes-container').innerHTML = wishes.length
        ? wishes.map(w => {
            const isApproved = w.status === 'aprovado';
            const isRejected = w.status === 'recusado';
            return `
              <div class="duda-wish-item ${isApproved ? 'approved' : (isRejected ? 'rejected' : '')}">
                <div style="flex:1;">
                  <div>${isApproved ? '🎉' : (isRejected ? '💬' : '🎁')} <strong>${escapeHTML(w.titulo)}</strong></div>
                  ${isRejected && w.motivoRecusa ? `<div class="duda-wish-reason">Recado: ${escapeHTML(w.motivoRecusa)}</div>` : ''}
                </div>
                <span class="wish-tag-mini">
                  ${isApproved ? '✅ Aprovado!' : (isRejected ? '❌ Recusado' : `⭐ ${w.custo}`)}
                </span>
              </div>
            `;
          }).join('')
        : '<p class="hint" style="margin:4px 0 0;">Toque em "+ Escolher Desejo" para pedir uma recompensa ou meta!</p>';

      const turnos = ["Manhã", "Tarde", "Noite"];
      const container = document.getElementById('duda-missoes-container');
      if (!dayMissions.length) {
        container.innerHTML = `
          <div class="duda-week-card" style="text-align:center; padding:22px 16px; margin-top:12px;">
            <div style="font-size:32px; margin-bottom:6px;">🎈</div>
            <strong style="font-size:16px; color:var(--text-main);">Nenhuma missão para este dia!</strong>
            <p class="hint" style="margin:6px 0 0;">Aproveite o dia livre, Duda!</p>
          </div>
        `;
        return;
      }
      container.innerHTML = turnos.map(turno => {
        const list = sortDudaMissions(dayMissions.filter(m => m.turno === turno), doneIds);
        if (!list.length) return '';
        const icon = turno === "Manhã" ? "☀️" : (turno === "Tarde" ? "🌤️" : "🌙");
        return `
          <div class="duda-turno-title">${icon} ${turno}</div>
          ${list.map(m => {
            const isDone = doneIds.includes(m.id);
            const desc = (m.descricao || '').trim();
            return `
              <div class="duda-mission-card ${isDone ? 'completed' : ''} ${!isSelectedToday ? 'locked-past' : ''}" onclick="toggleMissao(${m.id})">
                <div class="mission-left">
                  <span class="mission-emoji">${escapeHTML(m.emoji)}</span>
                  <div class="mission-text-col">
                    <span>${escapeHTML(m.titulo)}</span>
                    ${desc ? `<span class="mission-sub-hint">${escapeHTML(desc)}</span>` : ''}
                  </div>
                </div>
                <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
                  ${desc ? `<button type="button" class="btn-mission-detail" onclick="event.stopPropagation(); openModalDetalheMissao(${m.id})">ℹ️</button>` : ''}
                  <span class="mission-star-tag">${isDone ? '⭐ +1' : '+1 ⭐'}</span>
                  <div class="mission-circle">${isDone ? '✓' : ''}</div>
                </div>
              </div>
            `;
          }).join('')}
        `;
      }).join('');
    }
