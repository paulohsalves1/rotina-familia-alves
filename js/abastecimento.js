// [js/abastecimento.js] Módulo de abastecimento e consumo (separado do index.html na V3.68)
    // ============================================================================
    // 4B. MÓDULO ⛽ ABASTECIMENTO & CONSUMO (ACESSÍVEL PELO MENU ⚙️)
    // ============================================================================
    function computeFuelAnalytics(veiculoFiltro = 'Todos') {
      const ab = normalizeAbastecimentoState(appState.abastecimento);
      const allSorted = [...ab.registros].sort((a, b) => {
        if ((a.date || '') !== (b.date || '')) return (a.date || '').localeCompare(b.date || '');
        return (Number(a.odometro) || 0) - (Number(b.odometro) || 0);
      });

      // Calcula consumo trecho a trecho por veículo entre tanques cheios
      const byVehicle = {};
      allSorted.forEach(r => {
        const v = r.veiculo || 'Carro';
        if (!byVehicle[v]) byVehicle[v] = [];
        byVehicle[v].push(r);
      });

      const computedMap = {};
      Object.keys(byVehicle).forEach(v => {
        const list = byVehicle[v];
        let lastFullKm = null;
        let accLitros = 0;
        let accValor = 0;

        list.forEach(item => {
          const km = Number(item.odometro) || 0;
          const litros = Number(item.litros) || 0;
          const valor = Number(item.valor) || 0;
          const precoLitro = litros > 0 ? valor / litros : 0;

          let kmRodados = null;
          let kmPorLitro = null;
          let custoPorKm = null;

          if (lastFullKm !== null && km > lastFullKm) {
            accLitros += litros;
            accValor += valor;
            if (item.tanqueCheio) {
              kmRodados = km - lastFullKm;
              kmPorLitro = accLitros > 0 ? (kmRodados / accLitros) : null;
              custoPorKm = kmRodados > 0 ? (accValor / kmRodados) : null;
              lastFullKm = km;
              accLitros = 0;
              accValor = 0;
            }
          } else if (item.tanqueCheio && km > 0) {
            lastFullKm = km;
            accLitros = 0;
            accValor = 0;
          }

          computedMap[item.id] = {
            ...item,
            precoLitro,
            kmRodados,
            kmPorLitro,
            custoPorKm
          };
        });
      });

      const enrichedDesc = [...allSorted]
        .reverse()
        .map(r => computedMap[r.id] || r)
        .filter(r => veiculoFiltro === 'Todos' || r.veiculo === veiculoFiltro);

      const currentMonthPrefix = getTodayISO().slice(0, 7);
      let gastoMes = 0;
      let litrosMes = 0;
      let totalKmCalc = 0;
      let totalLitrosCalc = 0;
      let totalCustoCalc = 0;
      let ultimoKmPorLitro = null;
      let maiorOdometro = 0;

      enrichedDesc.forEach(r => {
        if ((r.date || '').startsWith(currentMonthPrefix)) {
          gastoMes += Number(r.valor) || 0;
          litrosMes += Number(r.litros) || 0;
        }
        if ((Number(r.odometro) || 0) > maiorOdometro) {
          maiorOdometro = Number(r.odometro) || 0;
        }
        if (r.kmPorLitro && r.kmRodados) {
          if (ultimoKmPorLitro === null) ultimoKmPorLitro = r.kmPorLitro;
          totalKmCalc += r.kmRodados;
          totalLitrosCalc += (r.kmRodados / r.kmPorLitro);
          totalCustoCalc += (r.custoPorKm ? r.custoPorKm * r.kmRodados : 0);
        }
      });

      // KM rodados no mês: por veículo, maior odômetro do mês − maior odômetro antes do mês
      const inicioMes = `${currentMonthPrefix}-01`;
      const odomPorVeiculo = {};
      allSorted.forEach(r => {
        const v = r.veiculo || 'Carro';
        const km = Number(r.odometro) || 0;
        const d = r.date || '';
        if (!odomPorVeiculo[v]) odomPorVeiculo[v] = { antes: 0, noMes: 0 };
        if (d && d < inicioMes) {
          odomPorVeiculo[v].antes = Math.max(odomPorVeiculo[v].antes, km);
        } else if (d.startsWith(currentMonthPrefix)) {
          odomPorVeiculo[v].noMes = Math.max(odomPorVeiculo[v].noMes, km);
        }
      });
      let kmMes = 0;
      let temKmMes = false;
      Object.values(odomPorVeiculo).forEach(x => {
        if (x.antes > 0 && x.noMes > x.antes) {
          kmMes += x.noMes - x.antes;
          temKmMes = true;
        }
      });

      const mediaGeralKmL = totalLitrosCalc > 0 ? (totalKmCalc / totalLitrosCalc) : null;
      const mediaCustoKm = totalKmCalc > 0 ? (totalCustoCalc / totalKmCalc) : null;

      return {
        veiculos: ab.veiculos,
        ultimaTrocaOleo: ab.ultimaTrocaOleo,
        registros: enrichedDesc,
        gastoMes,
        litrosMes,
        ultimoKmPorLitro,
        mediaGeralKmL,
        mediaCustoKm,
        maiorOdometro,
        kmMes: temKmMes ? kmMes : null
      };
    }

    function setFuelVehicleFilter(v) {
      selectedFuelVehicleFilter = v;
      openAbastecimentoModal();
    }

    function openAbastecimentoModal() {
      const ab = normalizeAbastecimentoState(appState.abastecimento);
      if (selectedFuelVehicleFilter !== 'Todos' && !ab.veiculos.includes(selectedFuelVehicleFilter)) {
        selectedFuelVehicleFilter = 'Todos';
      }
      const stats = computeFuelAnalytics(selectedFuelVehicleFilter);

      const filterPills = ['Todos', ...stats.veiculos].map(v => `
        <button type="button" class="chip-opt ${selectedFuelVehicleFilter === v ? 'selected' : ''}" onclick="setFuelVehicleFilter('${escapeJSArg(v)}')">
          ${v === 'Todos' ? '🚘 Todos' : (v.toLowerCase().includes('moto') ? `🏍️ ${escapeHTML(v)}` : `🚗 ${escapeHTML(v)}`)}
        </button>
      `).join('');

      let oilBannerHTML = '';
      if (selectedFuelVehicleFilter !== 'Todos') {
        const oilInfo = stats.ultimaTrocaOleo[selectedFuelVehicleFilter] || { km: 0, intervaloKm: 10000 };
        const proxTrocaKm = (Number(oilInfo.km) || 0) + (Number(oilInfo.intervaloKm) || 10000);
        const kmAtual = stats.maiorOdometro;
        const faltamKm = kmAtual > 0 && oilInfo.km > 0 ? (proxTrocaKm - kmAtual) : null;
        const isAlert = faltamKm !== null && faltamKm <= 500;

        oilBannerHTML = `
          <div class="fuel-oil-banner ${isAlert ? 'alert' : ''}">
            <div>
              <span>🛢️ Troca de Óleo (${escapeHTML(selectedFuelVehicleFilter)})</span>
              <div style="font-size:11px; margin-top:2px;">
                ${oilInfo.km > 0
                  ? `Última: ${oilInfo.km.toLocaleString('pt-BR')} km · Próxima: ${proxTrocaKm.toLocaleString('pt-BR')} km ${faltamKm !== null ? `(${faltamKm >= 0 ? `faltam ${faltamKm.toLocaleString('pt-BR')} km` : `passou ${Math.abs(faltamKm).toLocaleString('pt-BR')} km!`})` : ''}`
                  : 'Nenhuma troca de óleo registrada ainda'}
              </div>
            </div>
            <button type="button" class="btn-mini" onclick="openModalTrocaOleo('${escapeJSArg(selectedFuelVehicleFilter)}')">Ajustar</button>
          </div>
        `;
      }

      const rowsHTML = stats.registros.length
        ? stats.registros.slice(0, 25).map(r => {
            const mediaBadge = r.kmPorLitro
              ? `<span class="fuel-badge">⚡ ${r.kmPorLitro.toFixed(1).replace('.', ',')} km/L (${r.kmRodados} km)</span>`
              : (r.tanqueCheio
                  ? `<span class="fuel-badge">⛽ Tanque Cheio (Base)</span>`
                  : `<span class="fuel-badge partial">Parcial</span>`);

            return `
              <div class="fuel-row">
                <div style="flex:1; min-width:0;">
                  <div>
                    <strong>${escapeHTML(r.veiculo)} · ${escapeHTML(r.combustivel || 'Gasolina')}</strong>
                    ${mediaBadge}
                  </div>
                  <div style="font-size:12px; color:var(--text-main); margin-top:3px; font-weight:700;">
                    ${formatShortBR(r.date)} · ${Number(r.odometro).toLocaleString('pt-BR')} km · ${Number(r.litros).toFixed(2).replace('.', ',')} L (${formatCurrencyBR(r.precoLitro)}/L)
                  </div>
                  <div style="font-size:11px; color:var(--text-muted); margin-top:2px;">
                    Por <strong>${escapeHTML(r.pagoPor || 'Paulo')}</strong>${r.posto ? ` · ${escapeHTML(r.posto)}` : ''}${r.custoPorKm ? ` · ${formatCurrencyBR(r.custoPorKm)}/km` : ''}
                  </div>
                </div>
                <div style="text-align:right; flex-shrink:0;">
                  <strong style="display:block; font-size:14px; color:var(--text-main);">${formatCurrencyBR(r.valor)}</strong>
                  <div class="item-actions-inline" style="justify-content:flex-end; margin-top:5px;">
                    <button type="button" class="btn-bridge ${r.enviadoFinanceiro ? 'sent' : ''}" onclick="openBridgeFromAbastecimento(${r.id})" title="Lançar no App de Finanças">
                      ${r.enviadoFinanceiro ? '✅ Finanças' : '💸 Finanças'}
                    </button>
                    <span class="act-icon" title="Editar" onclick="openModalNovoAbastecimento(${r.id})">✏️</span>
                    <span class="act-icon" title="Excluir" onclick="deleteAbastecimento(${r.id})">🗑️</span>
                  </div>
                </div>
              </div>
            `;
          }).join('')
        : '<p class="hint" style="margin:6px 0;">Nenhum abastecimento registrado ainda. Toque em <strong>+ Abastecer</strong> para começar!</p>';

      openSheet('⛽ Abastecimento & Consumo', `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px; flex-wrap:wrap;">
          <div class="chip-group" style="margin-top:0;">${filterPills}</div>
          <div class="btn-group-mini">
            <button type="button" class="btn-mini export" onclick="openModalGerenciarVeiculos()" title="Gerenciar veículos">+ Veículo</button>
            <button type="button" class="btn-mini" onclick="openModalNovoAbastecimento()">+ Abastecer</button>
          </div>
        </div>

        <div class="fuel-kpi-grid">
          <div class="fuel-kpi-box">
            <span>Média Consumo</span>
            <strong>${stats.mediaGeralKmL ? `${stats.mediaGeralKmL.toFixed(1).replace('.', ',')} km/L` : '-- km/L'}</strong>
            <small>${stats.ultimoKmPorLitro ? `Última: ${stats.ultimoKmPorLitro.toFixed(1).replace('.', ',')} km/L` : 'Marque tanque cheio'}</small>
          </div>
          <div class="fuel-kpi-box">
            <span>Gasto no Mês</span>
            <strong>${formatCurrencyBR(stats.gastoMes)}</strong>
            <small>${stats.litrosMes.toFixed(1).replace('.', ',')} litros</small>
          </div>
          <div class="fuel-kpi-box">
            <span>Custo por Km</span>
            <strong>${stats.mediaCustoKm ? formatCurrencyBR(stats.mediaCustoKm) : 'R$ --'}</strong>
            <small>${stats.maiorOdometro > 0 ? `Odôm: ${stats.maiorOdometro.toLocaleString('pt-BR')} km` : 'Sem odômetro'}</small>
          </div>
        </div>

        ${oilBannerHTML}

        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
          <span class="sub-title" style="margin:0;">Histórico de Abastecimentos (${stats.registros.length})</span>
          <button type="button" class="btn-mini export" onclick="exportAbastecimentoWhatsApp()">📋 Copiar Resumo</button>
        </div>
        <div>${rowsHTML}</div>
      `, null, 'Fechar');
    }

    let fuelModalContext = { fromFamiliaTab: false };

    function openModalNovoAbastecimento(editId = null, opts = {}) {
      fuelModalContext = { fromFamiliaTab: !!opts.fromFamiliaTab };
      const ab = normalizeAbastecimentoState(appState.abastecimento);
      const item = editId ? ab.registros.find(r => r.id === editId) : null;
      const defaultVeiculo = item ? item.veiculo : (selectedFuelVehicleFilter !== 'Todos' ? selectedFuelVehicleFilter : ab.veiculos[0]);
      const defaultComb = item ? item.combustivel : 'Gasolina';
      const defaultTanque = item ? (item.tanqueCheio ? 'sim' : 'nao') : 'sim';
      const defaultPagou = item ? item.pagoPor : getActiveAdultUser();
      const defaultDate = item ? item.date : getTodayISO();

      // Sugere último odômetro conhecido do veículo
      const ultimosDoVeiculo = ab.registros
        .filter(r => r.veiculo === defaultVeiculo)
        .sort((a, b) => (Number(b.odometro) || 0) - (Number(a.odometro) || 0));
      const hintKm = ultimosDoVeiculo.length > 0 ? `Último: ${Number(ultimosDoVeiculo[0].odometro).toLocaleString('pt-BR')} km` : 'Ex: 45230';

      openSheet(item ? 'Editar Abastecimento ✏️' : 'Novo Abastecimento ⛽', `
        <label>Veículo</label>
        <div class="chip-group">
          ${ab.veiculos.map(v => `
            <button type="button" class="chip-opt ${v === defaultVeiculo ? 'selected' : ''}" data-val="${escapeHTML(v)}" onclick="selectChip(this, 'inp-fuel-veiculo')">
              ${v.toLowerCase().includes('moto') ? '🏍️' : '🚗'} ${escapeHTML(v)}
            </button>
          `).join('')}
        </div>
        <input type="hidden" id="inp-fuel-veiculo" value="${escapeHTML(defaultVeiculo)}" />

        <div class="fuel-grid-2">
          <div>
            <label>Data</label>
            <input type="date" id="inp-fuel-date" value="${escapeHTML(defaultDate)}" />
          </div>
          <div>
            <label>Odômetro Atual (km)</label>
            <input type="number" inputmode="numeric" id="inp-fuel-km" value="${escapeHTML(item ? item.odometro : '')}" placeholder="${escapeHTML(hintKm)}" />
          </div>
        </div>

        <div class="fuel-grid-2">
          <div>
            <label>Litros Abastecidos</label>
            <input type="number" step="0.01" inputmode="decimal" id="inp-fuel-litros" value="${escapeHTML(item ? item.litros : '')}" placeholder="Ex: 38,50" oninput="updateFuelPreview()" />
          </div>
          <div>
            <label>Valor Total (R$)</label>
            <input type="number" step="0.01" inputmode="decimal" id="inp-fuel-valor" value="${escapeHTML(item ? item.valor : '')}" placeholder="Ex: 225,00" oninput="updateFuelPreview()" />
          </div>
        </div>

        <div id="fuel-unit-price-preview" class="hint" style="margin-top:6px; font-weight:800; color:var(--primary-dark);">
          ${item && item.litros > 0 ? `Preço por litro: ${formatCurrencyBR(item.valor / item.litros)}/L` : 'Preço por litro será calculado automaticamente'}
        </div>

        <label>Combustível</label>
        <div class="chip-group">
          ${['Gasolina', 'Etanol', 'Diesel', 'GNV'].map(c => `
            <button type="button" class="chip-opt ${c === defaultComb ? 'selected' : ''}" data-val="${c}" onclick="selectChip(this, 'inp-fuel-comb')">${c}</button>
          `).join('')}
        </div>
        <input type="hidden" id="inp-fuel-comb" value="${escapeHTML(defaultComb)}" />

        <label>Encheu o tanque até a trava? (Calcula km/L exato)</label>
        <div class="chip-group">
          <button type="button" class="chip-opt ${defaultTanque === 'sim' ? 'selected' : ''}" data-val="sim" onclick="selectChip(this, 'inp-fuel-cheio')">⛽ Sim · Tanque Cheio</button>
          <button type="button" class="chip-opt ${defaultTanque === 'nao' ? 'selected' : ''}" data-val="nao" onclick="selectChip(this, 'inp-fuel-cheio')">💧 Não · Parcial</button>
        </div>
        <input type="hidden" id="inp-fuel-cheio" value="${defaultTanque}" />

        <label>Quem pagou?</label>
        <div class="chip-group">
          <button type="button" class="chip-opt ${defaultPagou === 'Paulo' ? 'selected' : ''}" data-val="Paulo" onclick="selectChip(this, 'inp-fuel-pagou')">🧔🏾 Paulo</button>
          <button type="button" class="chip-opt ${defaultPagou === 'Isabela' ? 'selected' : ''}" data-val="Isabela" onclick="selectChip(this, 'inp-fuel-pagou')">👩 Isabela</button>
        </div>
        <input type="hidden" id="inp-fuel-pagou" value="${escapeHTML(defaultPagou)}" />

        <label>Posto / Observação (opcional)</label>
        <input type="text" id="inp-fuel-posto" value="${escapeHTML(item ? (item.posto || '') : '')}" placeholder="Ex: Posto Shell Av. Brasil" />

        ${!item ? `
          <label>Lançar também no App de Finanças (2325Ogros)?</label>
          <div class="chip-group">
            <button type="button" class="chip-opt selected" data-val="sim" onclick="selectChip(this, 'inp-fuel-bridge')">💸 Sim · Abrir envio agora</button>
            <button type="button" class="chip-opt" data-val="nao" onclick="selectChip(this, 'inp-fuel-bridge')">Só salvar aqui</button>
          </div>
          <input type="hidden" id="inp-fuel-bridge" value="sim" />
        ` : ''}
      `, () => {
        const veiculo = document.getElementById('inp-fuel-veiculo').value || ab.veiculos[0];
        const date = document.getElementById('inp-fuel-date').value || getTodayISO();
        const odometro = parseFloat(String(document.getElementById('inp-fuel-km').value).replace(',', '.'));
        const litros = parseFloat(String(document.getElementById('inp-fuel-litros').value).replace(',', '.'));
        const valor = parseFloat(String(document.getElementById('inp-fuel-valor').value).replace(',', '.'));
        const combustivel = document.getElementById('inp-fuel-comb').value || 'Gasolina';
        const tanqueCheio = document.getElementById('inp-fuel-cheio').value === 'sim';
        const pagoPor = document.getElementById('inp-fuel-pagou').value || getActiveAdultUser();
        const posto = document.getElementById('inp-fuel-posto').value.trim();
        const sendBridgeEl = document.getElementById('inp-fuel-bridge');
        const shouldBridge = sendBridgeEl ? sendBridgeEl.value === 'sim' : false;
        const stayOnFamilia = fuelModalContext.fromFamiliaTab;

        if (isNaN(odometro) || odometro <= 0) {
          showSheetError('Informe o odômetro (km) atual do veículo.');
          return false;
        }
        if (isNaN(litros) || litros <= 0) {
          showSheetError('Informe a quantidade de litros abastecidos.');
          return false;
        }
        if (isNaN(valor) || valor <= 0) {
          showSheetError('Informe o valor total pago (R$).');
          return false;
        }

        if (item) {
          item.veiculo = veiculo;
          item.date = date;
          item.odometro = odometro;
          item.litros = litros;
          item.valor = valor;
          item.combustivel = combustivel;
          item.tanqueCheio = tanqueCheio;
          item.pagoPor = pagoPor;
          item.posto = posto;
          saveState(['abastecimento']);
          showToast('Abastecimento atualizado!');
          if (!stayOnFamilia) setTimeout(() => openAbastecimentoModal(), 120);
        } else {
          const newRecord = {
            id: Date.now(),
            veiculo,
            date,
            odometro,
            litros,
            valor,
            combustivel,
            tanqueCheio,
            pagoPor,
            posto,
            enviadoFinanceiro: false
          };
          appState.abastecimento.registros.unshift(newRecord);
          saveState(['abastecimento']);
          showToast('⛽ Abastecimento registrado!');

          if (shouldBridge) {
            setTimeout(() => {
              openBridgeFromAbastecimento(newRecord.id, { stayOnFamilia });
            }, 150);
          } else if (!stayOnFamilia) {
            setTimeout(() => openAbastecimentoModal(), 120);
          }
        }
      });
    }

    function updateFuelPreview() {
      const litros = parseFloat(String((document.getElementById('inp-fuel-litros') || {}).value || '').replace(',', '.'));
      const valor = parseFloat(String((document.getElementById('inp-fuel-valor') || {}).value || '').replace(',', '.'));
      const el = document.getElementById('fuel-unit-price-preview');
      if (!el) return;
      if (!isNaN(litros) && litros > 0 && !isNaN(valor) && valor > 0) {
        el.textContent = `Preço por litro: ${formatCurrencyBR(valor / litros)}/L`;
      } else {
        el.textContent = 'Preço por litro será calculado automaticamente';
      }
    }

    function openBridgeFromAbastecimento(regId, opts = {}) {
      const stayOnFamilia = !!opts.stayOnFamilia;
      const ab = normalizeAbastecimentoState(appState.abastecimento);
      const r = ab.registros.find(x => x.id === regId);
      if (!r) return;

      const desc = `Abastecimento ${r.veiculo} · ${r.combustivel} (${Number(r.litros).toFixed(1).replace('.', ',')}L${r.posto ? ` - ${r.posto}` : ''})`;

      const proceed = () => {
        openFinancasBridgeModal({
          descricao: desc,
          valor: r.valor,
          date: r.date || getTodayISO(),
          user: r.pagoPor || getActiveAdultUser(),
          categoryHint: 'Abastecimento',
          statusDefault: 'paid',
          onSuccessCallback: (tx) => {
            r.enviadoFinanceiro = true;
            r.financeiroTxId = tx.id;
            r.financeiroMeta = `${tx.category} · ${tx.account}`;
            saveState(['abastecimento']);
            if (!stayOnFamilia) setTimeout(() => openAbastecimentoModal(), 150);
          }
        });
      };

      if (r.enviadoFinanceiro) {
        openConfirmSheet(
          'Abastecimento já enviado',
          `Este abastecimento já foi enviado ao App de Finanças (${r.financeiroMeta || 'enviado'}). Deseja lançar novamente?`,
          proceed,
          'Enviar Novamente',
          false
        );
      } else {
        proceed();
      }
    }

    function deleteAbastecimento(regId) {
      openConfirmSheet('Excluir Abastecimento', 'Remover este registro de abastecimento?', () => {
        appState.abastecimento.registros = (appState.abastecimento.registros || []).filter(r => r.id !== regId);
        saveState(['abastecimento']);
        showToast('Registro excluído.');
        setTimeout(() => openAbastecimentoModal(), 120);
      }, 'Excluir', true);
    }

    function openModalGerenciarVeiculos() {
      const ab = normalizeAbastecimentoState(appState.abastecimento);
      const listHTML = ab.veiculos.map((v, idx) => `
        <div class="week-history-row" style="margin-bottom:6px;">
          <strong>${v.toLowerCase().includes('moto') ? '🏍️' : '🚗'} ${escapeHTML(v)}</strong>
          ${idx === 0
            ? '<small style="color:var(--text-muted); font-weight:700;">Principal</small>'
            : `<span class="act-icon" title="Remover veículo" onclick="removeFuelVehicle('${escapeJSArg(v)}')">🗑️</span>`}
        </div>
      `).join('');

      openSheet('Veículos Cadastrados 🚘', `
        <div style="margin-bottom:12px;">${listHTML}</div>
        <label>Adicionar Novo Veículo</label>
        <input type="text" id="inp-new-vehicle-name" placeholder="Ex: Carro 2, Utilitário..." />
      `, () => {
        const nome = document.getElementById('inp-new-vehicle-name').value.trim();
        if (!nome) {
          setTimeout(() => openAbastecimentoModal(), 100);
          return true;
        }
        if (ab.veiculos.some(v => v.toLowerCase() === nome.toLowerCase())) {
          showSheetError('Já existe um veículo com esse nome.');
          return false;
        }
        appState.abastecimento.veiculos.push(nome);
        appState.abastecimento.ultimaTrocaOleo[nome] = { km: 0, intervaloKm: 10000 };
        saveState(['abastecimento']);
        showToast(`Veículo "${nome}" adicionado!`);
        setTimeout(() => openAbastecimentoModal(), 120);
      });
    }

    function removeFuelVehicle(nome) {
      appState.abastecimento.veiculos = (appState.abastecimento.veiculos || []).filter(v => v !== nome);
      if (selectedFuelVehicleFilter === nome) selectedFuelVehicleFilter = 'Todos';
      saveState(['abastecimento']);
      showToast('Veículo removido.');
      setTimeout(() => openAbastecimentoModal(), 120);
    }

    function openModalTrocaOleo(veiculo) {
      const ab = normalizeAbastecimentoState(appState.abastecimento);
      const info = ab.ultimaTrocaOleo[veiculo] || { km: 0, intervaloKm: 10000 };
      openSheet(`🛢️ Troca de Óleo · ${veiculo}`, `
        <p class="hint">Informe o odômetro (km) da última troca de óleo para acompanhar automaticamente quando vencer a próxima.</p>
        <label>Odômetro da Última Troca (km)</label>
        <input type="number" inputmode="numeric" id="inp-oil-km" value="${escapeHTML(info.km || '')}" placeholder="Ex: 40000" />
        <label>Intervalo para Próxima Troca (km)</label>
        <div class="chip-group">
          ${[3000, 5000, 7500, 10000].map(iv => `
            <button type="button" class="chip-opt ${Number(info.intervaloKm) === iv ? 'selected' : ''}" data-val="${iv}" onclick="selectChip(this, 'inp-oil-int')">${iv.toLocaleString('pt-BR')} km</button>
          `).join('')}
        </div>
        <input type="hidden" id="inp-oil-int" value="${Number(info.intervaloKm) || 10000}" />
      `, () => {
        const km = parseFloat(String(document.getElementById('inp-oil-km').value).replace(',', '.')) || 0;
        const intervaloKm = Number(document.getElementById('inp-oil-int').value) || 10000;
        appState.abastecimento.ultimaTrocaOleo[veiculo] = { km, intervaloKm };
        saveState(['abastecimento']);
        showToast('Controle de troca de óleo atualizado!');
        setTimeout(() => openAbastecimentoModal(), 120);
      });
    }

    async function exportAbastecimentoWhatsApp() {
      const stats = computeFuelAnalytics(selectedFuelVehicleFilter);
      let txt = `⛽ *CONTROLE DE ABASTECIMENTO (${selectedFuelVehicleFilter})*\n`;
      txt += `📅 Gerado em: ${formatFullDateBR(getTodayISO())}\n\n`;
      txt += `• Média Geral: *${stats.mediaGeralKmL ? `${stats.mediaGeralKmL.toFixed(1).replace('.', ',')} km/L` : 'N/D'}*\n`;
      txt += `• Gasto no Mês: *${formatCurrencyBR(stats.gastoMes)}* (${stats.litrosMes.toFixed(1).replace('.', ',')} L)\n`;
      if (stats.mediaCustoKm) txt += `• Custo por km: *${formatCurrencyBR(stats.mediaCustoKm)}/km*\n`;
      txt += `\n*ÚLTIMOS ABASTECIMENTOS*\n`;
      stats.registros.slice(0, 10).forEach(r => {
        const mTxt = r.kmPorLitro ? ` · ⚡ ${r.kmPorLitro.toFixed(1).replace('.', ',')} km/L` : '';
        txt += `• ${formatShortBR(r.date)} (${r.veiculo}) — ${formatCurrencyBR(r.valor)} · ${Number(r.litros).toFixed(1).replace('.', ',')}L · ${Number(r.odometro).toLocaleString('pt-BR')} km${mTxt}\n`;
      });

      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(txt.trim());
        }
        showToast('📋 Resumo de abastecimento copiado!');
      } catch (e) {
        showToast('Não foi possível copiar automaticamente.', true);
      }
    }
