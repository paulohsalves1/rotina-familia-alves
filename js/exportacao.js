// [js/exportacao.js] Exportação (WhatsApp texto e PDF/impressão) (separado do index.html na V3.68)
    // ============================================================================
    // 5. EXPORTAÇÃO RÁPIDA (WHATSAPP TEXTO + JANELA LIMPA DE PDF / IMPRESSÃO)
    // ============================================================================
    function buildSaudeExportData() {
      const f = appState.saude.ficha || {};
      const remedios = appState.saude.remedios || [];
      const logs = (appState.saude.historicoDoses || []).slice(0, 12);
      const vacinas = appState.saude.vacinas || [];
      const hojeBR = formatFullDateBR(getTodayISO());

      let txt = `🩺 *BOLETIM DE SAÚDE · DUDA ALVES*\n`;
      txt += `📅 Gerado em: ${hojeBR}\n\n`;
      txt += `*1. DADOS ESSENCIAIS*\n`;
      txt += `• Tipo Sanguíneo: ${f.tipoSanguineo || '-'}\n`;
      txt += `• ⚠️ Alergias: ${f.alergias || 'Nenhuma'}\n`;
      txt += `• Pediatra: ${f.pediatra || '-'}\n`;
      txt += `• Plano / Cart.: ${f.plano || '-'}\n\n`;

      txt += `*2. REMÉDIOS ATIVOS (${remedios.length})*\n`;
      if (remedios.length) {
        remedios.forEach(r => {
          const prox = getProximaDoseInfo(r);
          txt += `• *${r.nome}* (${r.dosagem})\n`;
          txt += `  Última dose: ${r.ultimaDoseTexto} (${r.responsavelUltima})\n`;
          if (prox) txt += `  Próxima dose: ${prox.texto}${prox.overdue ? ' ⚠️ ATRASADA' : ''}\n`;
        });
      } else {
        txt += `• Nenhum remédio ativo no momento.\n`;
      }

      txt += `\n*3. HISTÓRICO RECENTE DE DOSES*\n`;
      if (logs.length) {
        logs.forEach(l => {
          txt += `• ${formatTimeFromTimestamp(l.timestamp)} — ${l.remedioNome} (${l.dosagem}) · por ${l.responsavel}\n`;
        });
      } else {
        txt += `• Nenhuma dose registrada.\n`;
      }

      txt += `\n*4. CARTEIRINHA DE VACINAS*\n`;
      if (vacinas.length) {
        vacinas.forEach(v => {
          const st = v.status === 'proxima' ? '📅 Próxima' : '✅ Tomada';
          txt += `• ${v.nome} — ${formatFullDateBR(v.data)} (${st})\n`;
        });
      } else {
        txt += `• Nenhuma vacina registrada.\n`;
      }

      const html = `
        <h1>🩺 Boletim de Saúde · Duda Alves</h1>
        <p class="subtitle">Emitido em ${escapeHTML(hojeBR)} · Família Alves</p>
        <h2>1. Ficha Médica & Contatos</h2>
        <table>
          <tr><th>Tipo Sanguíneo</th><td>${escapeHTML(f.tipoSanguineo || '-')}</td></tr>
          <tr><th>Alergias Importantes</th><td><strong>${escapeHTML(f.alergias || 'Nenhuma')}</strong></td></tr>
          <tr><th>Pediatra</th><td>${escapeHTML(f.pediatra || '-')}</td></tr>
          <tr><th>Plano / Carteirinha</th><td>${escapeHTML(f.plano || '-')}</td></tr>
        </table>
        <h2>2. Medicamentos Ativos</h2>
        ${remedios.length ? `
          <table>
            <thead><tr><th>Medicamento</th><th>Dosagem</th><th>Última Dose</th><th>Próxima Dose</th></tr></thead>
            <tbody>
              ${remedios.map(r => {
                const prox = getProximaDoseInfo(r);
                return `<tr>
                  <td><strong>${escapeHTML(r.nome)}</strong></td>
                  <td>${escapeHTML(r.dosagem)}</td>
                  <td>${escapeHTML(r.ultimaDoseTexto)} (${escapeHTML(r.responsavelUltima)})</td>
                  <td>${prox ? escapeHTML(prox.texto) : '-'}</td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        ` : '<p>Nenhum medicamento ativo no momento.</p>'}
        <h2>3. Histórico Recente de Doses</h2>
        ${logs.length ? `
          <table>
            <thead><tr><th>Data / Hora</th><th>Medicamento</th><th>Dosagem</th><th>Responsável</th></tr></thead>
            <tbody>
              ${logs.map(l => `<tr>
                <td>${escapeHTML(formatTimeFromTimestamp(l.timestamp))}</td>
                <td>${escapeHTML(l.remedioNome)}</td>
                <td>${escapeHTML(l.dosagem)}</td>
                <td>${escapeHTML(l.responsavel)}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        ` : '<p>Nenhuma dose registrada.</p>'}
        <h2>4. Carteirinha de Vacinação</h2>
        ${vacinas.length ? `
          <table>
            <thead><tr><th>Vacina</th><th>Data</th><th>Situação</th></tr></thead>
            <tbody>
              ${vacinas.map(v => `<tr>
                <td>${escapeHTML(v.nome)}</td>
                <td>${escapeHTML(formatFullDateBR(v.data))}</td>
                <td>${v.status === 'proxima' ? 'Próxima / Agendada' : 'Aplicada'}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        ` : '<p>Nenhuma vacina cadastrada.</p>'}
      `;

      return { title: 'Exportar Boletim de Saúde 🩺', text: txt.trim(), html };
    }

    function buildDespesasExportData() {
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

      let txt = `💸 *EXTRATO DE DESPESAS · FAMÍLIA ALVES*\n`;
      txt += `📅 Gerado em: ${formatFullDateBR(getTodayISO())}\n\n`;
      txt += `*RESUMO DO ACERTO (50/50)*\n`;
      txt += `• Total Geral Lançado: ${formatCurrencyBR(totalGeral)}\n`;
      txt += `• Paulo pagou (divididas): ${formatCurrencyBR(pauloPagouDiv)}\n`;
      txt += `• Isabela pagou (divididas): ${formatCurrencyBR(isabelaPagouDiv)}\n`;
      txt += `• ⚖️ Resultado: *${acertoTexto}*\n\n`;

      txt += `*LANÇAMENTOS (${lista.length})*\n`;
      if (lista.length) {
        lista.forEach(d => {
          const modo = d.dividido ? '50/50' : 'Individual';
          const st = d.status === 'aprovada' ? '✅' : '⏳';
          txt += `• ${st} ${formatShortBR(d.date)} — ${d.descricao}: *${formatCurrencyBR(d.valor)}* (${d.pagoPor} · ${modo})\n`;
        });
      } else {
        txt += `• Nenhuma despesa lançada.\n`;
      }

      const html = `
        <h1>💸 Extrato de Despesas Compartilhadas</h1>
        <p class="subtitle">Família Alves · Emitido em ${escapeHTML(formatFullDateBR(getTodayISO()))}</p>
        <div class="summary-box">
          <p><strong>Total Geral Lançado:</strong> ${escapeHTML(formatCurrencyBR(totalGeral))}</p>
          <p><strong>Paulo (despesas divididas):</strong> ${escapeHTML(formatCurrencyBR(pauloPagouDiv))}</p>
          <p><strong>Isabela (despesas divididas):</strong> ${escapeHTML(formatCurrencyBR(isabelaPagouDiv))}</p>
          <p><strong>Acerto Final:</strong> ${escapeHTML(acertoTexto)}</p>
        </div>
        <h2>Detalhamento dos Lançamentos</h2>
        ${lista.length ? `
          <table>
            <thead><tr><th>Data</th><th>Descrição</th><th>Pago por</th><th>Divisão</th><th>Status</th><th>Valor</th></tr></thead>
            <tbody>
              ${lista.map(d => `<tr>
                <td>${escapeHTML(formatShortBR(d.date))}</td>
                <td>${escapeHTML(d.descricao)}</td>
                <td>${escapeHTML(d.pagoPor)}</td>
                <td>${d.dividido ? '50/50' : 'Individual'}</td>
                <td>${d.status === 'aprovada' ? 'Conferida' : 'Pendente'}</td>
                <td><strong>${escapeHTML(formatCurrencyBR(d.valor))}</strong></td>
              </tr>`).join('')}
            </tbody>
          </table>
        ` : '<p>Nenhuma despesa registrada.</p>'}
      `;

      return { title: 'Exportar Despesas Compartilhadas 💸', text: txt.trim(), html };
    }

    function buildApoioExportData() {
      const iso = apoioSelectedDateISO || getTodayISO();
      const log = getLogisticaForDate(iso);
      const f = appState.saude.ficha || {};
      const remedios = appState.saude.remedios || [];
      const dudaAgenda = getEventsForDate(iso)
        .filter(ev => {
          const cat = ev.categoria === 'Casal' ? 'Família' : (ev.categoria || 'Família');
          return cat.includes('Duda') || cat === 'Família';
        })
        .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));

      let txt = `👵 *ROTINA & CUIDADOS DUDA · ${formatFullDateBR(iso)}*\n\n`;
      txt += `*🎒 LOGÍSTICA DO DIA*\n`;
      txt += `• Leva: ${log.leva}\n`;
      txt += `• Busca: ${log.busca}\n\n`;

      txt += `*📅 AGENDA DA DUDA*\n`;
      if (dudaAgenda.length) {
        dudaAgenda.forEach(a => {
          txt += `• ${a.time || 'Dia todo'} — ${a.titulo}\n`;
        });
      } else {
        txt += `• Sem compromissos agendados neste dia.\n`;
      }

      txt += `\n*💊 REMÉDIOS ATIVOS*\n`;
      if (remedios.length) {
        remedios.forEach(r => {
          const prox = getProximaDoseInfo(r);
          txt += `• ${r.nome} (${r.dosagem}) — Última: ${r.ultimaDoseTexto}${prox ? ` | Próxima: ${prox.texto}` : ''}\n`;
        });
      } else {
        txt += `• Nenhum remédio ativo.\n`;
      }

      const muralApoioDia = (appState.mural || []).filter(m => !m.date || m.date === iso);
      txt += `\n*📌 MURAL DO DIA*\n`;
      if (muralApoioDia.length) {
        muralApoioDia.forEach(m => {
          txt += `• ${m.autor}: ${m.texto}\n`;
        });
      } else {
        txt += `• Nenhum recado registrado neste dia.\n`;
      }

      txt += `\n*🩺 EMERGÊNCIA & ALERGIAS*\n`;
      txt += `• ⚠️ Alergias: ${f.alergias || 'Nenhuma'}\n`;
      txt += `• Tipo Sanguíneo: ${f.tipoSanguineo || '-'}\n`;
      txt += `• Pediatra: ${f.pediatra || '-'}\n`;
      txt += `• Plano: ${f.plano || '-'}`;

      const html = `
        <h1>👵 Guia Rápido · Cuidados da Duda</h1>
        <p class="subtitle">Data: ${escapeHTML(formatFullDateBR(iso))} · Família Alves</p>
        <h2>Logística Escolar / Transporte</h2>
        <table>
          <tr><th>Quem Leva</th><td>${escapeHTML(log.leva)}</td></tr>
          <tr><th>Quem Busca</th><td>${escapeHTML(log.busca)}</td></tr>
        </table>
        <h2>Agenda do Dia</h2>
        ${dudaAgenda.length ? `
          <table>
            <thead><tr><th>Horário</th><th>Compromisso</th></tr></thead>
            <tbody>
              ${dudaAgenda.map(a => `<tr><td>${escapeHTML(a.time || 'Dia todo')}</td><td>${escapeHTML(a.titulo)}</td></tr>`).join('')}
            </tbody>
          </table>
        ` : '<p>Sem compromissos neste dia.</p>'}
        <h2>Remédios Ativos</h2>
        ${remedios.length ? `
          <table>
            <thead><tr><th>Remédio</th><th>Dosagem</th><th>Última Dose</th><th>Próxima Dose</th></tr></thead>
            <tbody>
              ${remedios.map(r => {
                const prox = getProximaDoseInfo(r);
                return `<tr><td>${escapeHTML(r.nome)}</td><td>${escapeHTML(r.dosagem)}</td><td>${escapeHTML(r.ultimaDoseTexto)}</td><td>${prox ? escapeHTML(prox.texto) : '-'}</td></tr>`;
              }).join('')}
            </tbody>
          </table>
        ` : '<p>Nenhum remédio ativo.</p>'}
        <h2>Ficha de Emergência</h2>
        <table>
          <tr><th>Alergias</th><td><strong>${escapeHTML(f.alergias || 'Nenhuma')}</strong></td></tr>
          <tr><th>Tipo Sanguíneo</th><td>${escapeHTML(f.tipoSanguineo || '-')}</td></tr>
          <tr><th>Pediatra</th><td>${escapeHTML(f.pediatra || '-')}</td></tr>
          <tr><th>Plano</th><td>${escapeHTML(f.plano || '-')}</td></tr>
        </table>
      `;

      return { title: 'Exportar Guia da Rede de Apoio 👵', text: txt.trim(), html };
    }

    let currentExportPayload = null;

    function openExportModal(scope) {
      if (scope === 'saude') currentExportPayload = buildSaudeExportData();
      else if (scope === 'despesas') currentExportPayload = buildDespesasExportData();
      else currentExportPayload = buildApoioExportData();

      openSheet(currentExportPayload.title, `
        <p class="hint">Escolha como deseja compartilhar ou salvar este resumo:</p>
        <div class="row-buttons" style="margin-bottom:12px;">
          <button type="button" class="btn-primary" style="flex:1;" onclick="copyExportText()">📋 Copiar p/ WhatsApp</button>
          <button type="button" class="btn-secondary" style="flex:1;" onclick="printExportPDF()">🖨️ PDF / Imprimir</button>
        </div>
        <label>Prévia do Texto Formatado</label>
        <textarea id="export-preview-textarea" rows="10" readonly>${escapeHTML(currentExportPayload.text)}</textarea>
      `, null, 'Fechar');
    }

    async function copyExportText() {
      if (!currentExportPayload) return;
      const text = currentExportPayload.text;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
        } else {
          const ta = document.getElementById('export-preview-textarea');
          if (ta) { ta.select(); document.execCommand('copy'); }
        }
        showToast('📋 Resumo copiado! Agora é só colar no WhatsApp.');
      } catch (e) {
        const ta = document.getElementById('export-preview-textarea');
        if (ta) { ta.select(); document.execCommand('copy'); }
        showToast('📋 Resumo copiado para a área de transferência!');
      }
    }

    function printExportPDF() {
      if (!currentExportPayload) return;
      const win = window.open('', '_blank');
      if (!win) {
        showToast('Permita pop-ups no navegador para gerar o PDF.', true);
        return;
      }
      win.document.write(`
        <!DOCTYPE html>
        <html lang="pt-BR">
        <head>
          <meta charset="UTF-8" />
          <title>${escapeHTML(currentExportPayload.title)}</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #1F2933; padding: 28px; max-width: 760px; margin: 0 auto; line-height: 1.45; }
            h1 { font-size: 20px; color: #365E42; margin-bottom: 4px; }
            .subtitle { font-size: 12px; color: #5F6C7B; margin-bottom: 18px; }
            h2 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.4px; color: #365E42; border-bottom: 1.5px solid #C4DCCB; padding-bottom: 4px; margin: 18px 0 8px; }
            table { width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 10px; }
            th, td { border: 1px solid #D9E2EC; padding: 7px 10px; text-align: left; }
            th { background: #F4F8F5; font-weight: 700; width: 32%; }
            thead th { width: auto; }
            .summary-box { background: #F4F8F5; border: 1px solid #C4DCCB; border-radius: 8px; padding: 12px 14px; font-size: 13px; }
            .summary-box p { margin: 4px 0; }
            @media print { body { padding: 12px; } }
          </style>
        </head>
        <body>
          ${currentExportPayload.html}
          <script>window.onload = function() { window.print(); };<\/script>
        </body>
        </html>
      `);
      win.document.close();
    }
