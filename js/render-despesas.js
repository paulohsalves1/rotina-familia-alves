// [js/render-despesas.js] Despesas compartilhadas (separado do render.js na V3.71)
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
