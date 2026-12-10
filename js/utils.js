// [js/utils.js] Utilitários de data, segurança HTML e feedback (separado do index.html na V3.68)
    // ============================================================================
    // 2. UTILITÁRIOS DE DATA, SEGURANÇA HTML E FEEDBACK
    // ============================================================================

    function escapeHTML(str) {
      if (str === null || str === undefined) return '';
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function escapeJSArg(str) {
      return String(str || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    }

    let toastTimer = null;
    function showToast(msg, isError = false) {
      const el = document.getElementById('app-toast');
      if (!el) return;
      el.textContent = msg;
      el.classList.toggle('error', !!isError);
      el.classList.add('show');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        el.classList.remove('show');
      }, 3000);
    }

    function showSheetError(msg) {
      const box = document.getElementById('sheet-error-box');
      if (!box) return;
      if (!msg) {
        box.classList.add('hidden');
        box.textContent = '';
      } else {
        box.textContent = msg;
        box.classList.remove('hidden');
      }
    }

    function getTodayISO() {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    function parseISOToLocalDate(isoStr) {
      const [y, m, d] = (isoStr || getTodayISO()).split('-').map(Number);
      return new Date(y, m - 1, d);
    }

    function dateToISO(d) {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    function addDaysISO(isoStr, deltaDays) {
      const d = parseISOToLocalDate(isoStr);
      d.setDate(d.getDate() + deltaDays);
      return dateToISO(d);
    }

    function formatShortBR(isoStr) {
      if (!isoStr || !isoStr.includes('-')) return isoStr || '';
      const [, m, d] = isoStr.split('-');
      return `${d}/${m}`;
    }

    function formatFullDateBR(isoStr) {
      if (!isoStr || !isoStr.includes('-')) return isoStr || '';
      const [y, m, d] = isoStr.split('-');
      return `${d}/${m}/${y}`;
    }

    function formatCurrencyBR(val) {
      const num = parseFloat(val) || 0;
      return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    }

    function parseCurrencyTextToNumber(str) {
      if (typeof str === 'number') return str;
      if (!str) return 0;
      const cleaned = String(str)
        .replace(/[R$\s]/g, '')
        .replace(/\./g, '')
        .replace(',', '.');
      const num = parseFloat(cleaned);
      return isNaN(num) ? 0 : num;
    }

    function getMondayOfWeekISO(isoStr) {
      const d = parseISOToLocalDate(isoStr);
      const day = d.getDay();
      const diff = (day === 0 ? -6 : 1 - day);
      d.setDate(d.getDate() + diff);
      return dateToISO(d);
    }

    function getWeekDatesArray(mondayISO) {
      return Array.from({ length: 7 }, (_, i) => addDaysISO(mondayISO, i));
    }
