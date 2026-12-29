// [js/render-abastecimento.js] Aba Família: abastecimento (separado do render.js na V3.71)
    function renderFamiliaAbastecimento() {
      const sumEl = document.getElementById('familia-abastecimento-summary');
      const listEl = document.getElementById('familia-abastecimento-list');
      if (!sumEl || !listEl) return;

      const stats = computeFuelAnalytics('Todos');

      sumEl.innerHTML = `
        <div class="finance-summary-grid" style="grid-template-columns: repeat(2, 1fr);">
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
          <div class="finance-stat-box">
            <span>KM no Mês</span>
            <strong>${stats.kmMes !== null ? `${stats.kmMes.toLocaleString('pt-BR')} km` : '--'}</strong>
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
