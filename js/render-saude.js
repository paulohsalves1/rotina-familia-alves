// [js/render-saude.js] Aba Saúde (separado do render.js na V3.71)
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
