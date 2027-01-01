/*! 가계부 스크립트: 28-budget-row-details-20270101 — PR #31
   (A) 자산 > 예산 > 내 생활비 > 월 생활비 예산 6개 행 클릭 펼침/접기 (세션 상태, 저장 안 함)
       · 내 생활비 예산  : 월 예산/소득 기준 + 전월 이월 + 당겨쓰기 ± + 초과입금 반영 breakdown
       · 내 생활비 사용  : 전체 / 고정생활비 / 일반(비고정) 3필터 + 건수·합계 (합계 = 행 금액)
       · 저축 배정       : 전체 / 고정 / 일회성(비고정) 3필터 + 건수·합계 (합계 = 행 금액)
       · 저축 완료       : 전체 / 고정 / 일회성(비고정) 3필터 + 건수·합계 (합계 = 행 금액)
       · 내 생활비 남음  : 예산 − 사용 − 저축 배정 breakdown (결과 = 행 금액)
       · 목적자금 사용   : 해당 달 목적자금 사용 내역 목록 (합계 = 행 금액)
   - 계산식·Firebase 경로·저장 키는 건드리지 않습니다. 표시용으로 기존 계산 결과와 기존 목록 빌더만 재사용합니다.
   - 고정 판별: 지출 = 기존 recurringStatus411(raw.recurringItemId/generatedByRecurring/recurringArchived411)
               저축 = 기존 buildRows(js/22 __pr7SavingsBuildRows4855)의 item/flow(oneTimeSavings4791) 구분 그대로.
*/
(function () {
  'use strict';
  if (window.__pr31BudgetRowDetails) return;
  window.__pr31BudgetRowDetails = true;

  var openRows = {};        // 세션 전용: 어떤 행이 펼쳐져 있는지
  var filters = { spent: 'all', savingsPlanned: 'all', savingsCompleted: 'all' };

  function num(v) { var n = Number(v || 0); return isFinite(n) ? n : 0; }
  function round(v) { return Math.round(num(v)); }
  function won31(v) { try { if (typeof window.won === 'function') return window.won(v); } catch (e) {} return num(v).toLocaleString('ko-KR') + '원'; }
  function signedWon31(v) { var n = num(v); return (n < 0 ? '-' : '') + won31(Math.abs(n)); }
  function esc31(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function pickMonth31() {
    var el = document.getElementById('mainMonth');
    return (el && el.value) || (typeof window.currentMonth === 'function' ? window.currentMonth() : '');
  }
  function prevMonth31(m) { return typeof addMonths === 'function' ? addMonths(m, -1) : ''; }
  function nextMonth31(m) { return typeof addMonths === 'function' ? addMonths(m, 1) : ''; }

  var ROW_DEFS = [
    { key: 'base', id: 'budgetPersonalBase', label: '내 생활비 예산' },
    { key: 'spent', id: 'budgetPersonalSpent', label: '내 생활비 사용', filtered: true },
    { key: 'savingsPlanned', id: 'budgetSavingsPlanned', label: '저축 배정(고정·일회성)', filtered: true, filterKind: 'savings' },
    { key: 'savingsCompleted', id: 'budgetSavingsCompleted', label: '저축 완료(고정·일회성)', filtered: true, filterKind: 'savings' },
    { key: 'remaining', id: 'budgetPersonalRemaining', label: '내 생활비 남음' },
    { key: 'purpose', id: 'budgetPurposeSpent', label: '목적자금 사용' }
  ];
  var FILTER_LABELS = {
    spent: { all: '전체', fixed: '고정생활비', variable: '일반(비고정)' },
    savings: { all: '전체', fixed: '고정', variable: '일회성(비고정)' }
  };
  function filterLabelsFor(def) { return def.filterKind === 'savings' ? FILTER_LABELS.savings : FILTER_LABELS.spent; }

  /* ---------- 목록 빌더 (기존 계산/플래그 재사용) ---------- */

  function isFixedSpendingRow31(row) {
    try { if (typeof window.recurringStatus411 === 'function') return Boolean(window.recurringStatus411(row)); } catch (e) {}
    var raw = (row && row.raw) || {};
    return Boolean(raw.recurringItemId || raw.generatedByRecurring || raw.recurringArchived411);
  }

  function isOneTimeSavingsRow31(row) {
    if (!row) return false;
    if (row.group === 2) return true;
    var f = row.flow || {};
    return f.oneTimeSavings4791 === true && f.recurringSavings !== true;
  }

  function defaultMeta31(row) {
    var raw = row.raw || {};
    var parts = [];
    if (row.kind === 'card') parts.push('카드');
    else if (row.kind === 'account') parts.push('통장');
    else if (raw.statementDiscountBudgetCredit4726) parts.push('조정');
    return parts.join(' · ');
  }

  function toDetailRow31(row, fixed) {
    var raw = row.raw || {};
    var isCard = row.kind === 'card';
    var impact = round(row.budgetImpact412);
    var original = round(row.amount);
    var metaParts = [row.date || '', row.sourceName || '', row.major ? (row.major + (row.sub ? ' › ' + row.sub : '')) : ''];
    if (isCard || row.kind === 'account') {
      if (original && original !== Math.abs(impact)) metaParts.push('결제 ' + won31(original));
    }
    if (fixed) metaParts.push('고정');
    metaParts.push(defaultMeta31(row));
    var editable = (row.kind === 'card' || row.kind === 'account') && row.id && !raw.statementDiscountBudgetCredit4726 && !raw.debtBudgetWriteoff478;
    return {
      title: row.title || (isCard ? '카드 사용' : '통장 지출'),
      meta: metaParts.filter(Boolean).join(' · '),
      amount: impact,
      fixed: Boolean(fixed),
      editKind: editable ? (isCard ? 'purchase' : 'cashflow') : '',
      editId: editable ? row.id : ''
    };
  }

  function buildSpending31(m, metrics) {
    var src = [];
    try { src = (typeof window.budgetUsageRows412 === 'function' ? window.budgetUsageRows412(m, 'personal') : []) || []; } catch (e) { src = []; }
    var rows = src.map(function (r) { return toDetailRow31(r, isFixedSpendingRow31(r)); });
    var sum = rows.reduce(function (s, r) { return s + num(r.amount); }, 0);
    var diff = round(metrics.personalSpent) - sum;
    if (diff !== 0) {
      rows.push({ title: '기타 조정', meta: '예산 계산에 함께 반영된 차이', amount: diff, fixed: false, editKind: '', editId: '' });
    }
    return { filtered: true, rows: rows, total: round(metrics.personalSpent), emptyText: '이 달에 내 생활비 사용 내역이 없습니다.' };
  }

  function savingsBuildRows31(m) {
    try { if (typeof window.__pr7SavingsBuildRows4855 === 'function') return window.__pr7SavingsBuildRows4855(m) || []; } catch (e) {}
    return [];
  }

  function buildSavings31(m, metrics, kind) {
    var field = kind === 'completed' ? 'completedAmt' : 'plannedAmt';
    var totalExpected = round(kind === 'completed' ? metrics.savingsCompleted : metrics.savingsPlanned);
    var src = savingsBuildRows31(m);
    var rows = [];
    src.forEach(function (r) {
      var amt = round(r[field]);
      if (!amt) return;
      rows.push({
        title: r.title || (kind === 'completed' ? '저축 완료' : '저축 배정'),
        meta: r.meta || '',
        amount: Math.abs(amt),
        fixed: !isOneTimeSavingsRow31(r),
        editKind: r.editKind || '',
        editId: r.editId || ''
      });
    });
    var sum = rows.reduce(function (s, r) { return s + num(r.amount); }, 0);
    var diff = totalExpected - sum;
    if (diff !== 0) {
      rows.push({ title: '기타 조정', meta: '저축 합계와 목록의 차이 보정', amount: diff, fixed: false, editKind: '', editId: '' });
    }
    return { filtered: true, rows: rows, total: totalExpected, emptyText: kind === 'completed' ? '이 달에 저축 완료 내역이 없습니다.' : '이 달에 저축 배정 내역이 없습니다.' };
  }

  function buildBase31(m, metrics) {
    var hasBudget = Boolean(metrics.hasBudget);
    var baseSet = hasBudget ? round((state.monthlyBudgets || {})[m]) : round(metrics.income);
    var lines = [];
    lines.push({
      title: hasBudget ? '월 예산 설정액' : '월 소득 자동 기준',
      meta: hasBudget ? '직접 설정한 월 예산' : '별도 설정 전 · ' + m + ' 소득 자동 적용',
      amount: baseSet,
      sign: '+'
    });
    var carry = 0;
    try { carry = round(typeof window.budgetCarryoverInto401 === 'function' ? window.budgetCarryoverInto401(m) : (state.monthlyBudgetCarryovers401 || {})[m]); } catch (e) { carry = 0; }
    if (carry !== 0) {
      lines.push({ title: '전월 이월', meta: prevMonth31(m) + ' 예산에서 이월', amount: carry, sign: carry < 0 ? '-' : '+' });
    }
    var adv = (state.monthlyBudgetAdvances4850 && typeof state.monthlyBudgetAdvances4850 === 'object') ? state.monthlyBudgetAdvances4850 : {};
    function advAmount(month) {
      var v = adv[month];
      return (Number.isSafeInteger(v) && v > 0) ? v : 0;
    }
    var incoming = advAmount(m);
    var outgoing = advAmount(prevMonth31(m));
    if (incoming) lines.push({ title: nextMonth31(m) + ' 예산 당겨옴', meta: '다음 달 예산에서 당겨온 금액', amount: incoming, sign: '+' });
    if (outgoing) lines.push({ title: prevMonth31(m) + ' 예산으로 당겨씀', meta: '이전 달에 당겨쓴 금액', amount: -outgoing, sign: '-' });
    var extra = 0;
    if (hasBudget) {
      try {
        extra = (state.cashflows || []).filter(function (f) {
          return f && f.debtOverpayment496 === true && f.debtOverpaymentBudget496 === true && f.type === 'income' && String(f.date || '').slice(0, 7) === m;
        }).reduce(function (s, f) { return s + Math.max(0, num(f.amount)); }, 0);
      } catch (e) { extra = 0; }
    }
    if (extra) lines.push({ title: '초과 입금 예산 반영', meta: '받을 돈 초과 입금 중 예산에 포함한 금액', amount: extra, sign: '+' });
    var sum = baseSet + carry + incoming - outgoing + extra;
    var diff = round(metrics.budgetBase) - sum;
    if (diff !== 0) {
      lines.push({ title: '기타 반영', meta: '예산 기준에 함께 합산된 금액', amount: diff, sign: diff < 0 ? '-' : '+' });
    }
    return { lines: lines, total: round(metrics.budgetBase) };
  }

  function buildRemaining31(m, metrics) {
    var base = round(metrics.budgetBase), spent = round(metrics.personalSpent), save = round(metrics.savingsPlanned);
    var rem = round(metrics.remainingBudget);
    var calc = base - spent - save;
    var lines = [
      { title: '내 생활비 예산', meta: '이 달 기준 예산', amount: base, sign: '+' },
      { title: '내 생활비 사용', meta: '카드·통장 지출 중 내 생활비', amount: -spent, sign: '-' },
      { title: '저축 배정(고정·일회성)', meta: '소비와 별도로 차감', amount: -save, sign: '-' }
    ];
    var diff = rem - calc;
    if (diff !== 0) lines.push({ title: '기타 조정', meta: '계산에 함께 반영된 차이', amount: diff, sign: diff < 0 ? '-' : '+' });
    return { lines: lines, total: rem };
  }

  function buildPurpose31(m, metrics) {
    var src = [];
    try { src = (typeof window.budgetUsageRows412 === 'function' ? window.budgetUsageRows412(m, 'purpose') : []) || []; } catch (e) { src = []; }
    var rows = src.map(function (r) {
      var raw = r.raw || {};
      var isCard = r.kind === 'card';
      var impact = round(r.budgetImpact412);
      var info = '';
      try { info = (typeof window.spendingBudgetInfo278 === 'function' ? window.spendingBudgetInfo278(r).label : '') || ''; } catch (e) {}
      var metaParts = [r.date || '', r.sourceName || '', info, r.major ? (r.major + (r.sub ? ' › ' + r.sub : '')) : ''];
      var editable = (r.kind === 'card' || r.kind === 'account') && r.id && !raw.statementDiscountBudgetCredit4726 && !raw.debtBudgetWriteoff478;
      return {
        title: r.title || (isCard ? '카드 사용' : '통장 지출'),
        meta: metaParts.filter(Boolean).join(' · '),
        amount: impact,
        editKind: editable ? (isCard ? 'purchase' : 'cashflow') : '',
        editId: editable ? r.id : ''
      };
    });
    var sum = rows.reduce(function (s, r) { return s + num(r.amount); }, 0);
    var diff = round(metrics.purposeSpentTotal) - sum;
    if (diff !== 0) rows.push({ title: '기타 조정', meta: '목적자금 사용 합계와 목록의 차이 보정', amount: diff, editKind: '', editId: '' });
    return { rows: rows, total: round(metrics.purposeSpentTotal), emptyText: '이 달에 목적자금 사용 내역이 없습니다.' };
  }

  /* ---------- HTML ---------- */

  function amountText31(r, forFilterRow) {
    var n = num(r.amount);
    if (forFilterRow) {
      if (n < 0) return '+' + won31(-n);
      if (n > 0) return '-' + won31(n);
      return won31(0);
    }
    var sign = r.sign || (n < 0 ? '-' : '+');
    return sign + won31(Math.abs(n));
  }

  function detailRowHtml31(r, forFilterRow) {
    var amt = num(r.amount);
    var cls = (forFilterRow && amt < 0) ? 'is-credit-31' : 'is-expense-31';
    var main = '<span class="bd-main-31"><b class="bd-title-31">' + esc31(r.title) + '</b>' +
      (r.meta ? '<span class="bd-meta-31">' + esc31(r.meta) + '</span>' : '') + '</span>' +
      '<span class="bd-amt-31 ' + cls + '">' + amountText31(r, forFilterRow) + '</span>';
    if (r.editKind && r.editId) {
      return '<button type="button" class="budget-detail-row-31 is-clickable-31" onclick=\'openDetailEditor277(' +
        JSON.stringify(r.editKind) + ',' + JSON.stringify(r.editId) + ')\'>' + main + '<span class="bd-hint-31">수정·보기 ›</span></button>';
    }
    return '<div class="budget-detail-row-31">' + main + '<span class="bd-hint-31"></span></div>';
  }

  function lineRowHtml31(l) {
    return detailRowHtml31({ title: l.title, meta: l.meta, amount: l.amount, sign: l.sign }, false);
  }

  function filterStats31(data, key) {
    var out = { all: { count: data.rows.length, sum: 0 }, fixed: { count: 0, sum: 0 }, variable: { count: 0, sum: 0 } };
    data.rows.forEach(function (r) {
      var a = num(r.amount);
      out.all.sum += a;
      if (r.fixed) { out.fixed.count += 1; out.fixed.sum += a; }
      else { out.variable.count += 1; out.variable.sum += a; }
    });
    // 전체 합계는 행 금액(data.total)과 같아야 한다. (목록 합이 다르면 조정행이 이미 포함되어 있음)
    out.all.sum = num(data.total);
    out.variable.sum = num(data.total) - out.fixed.sum;
    return out;
  }

  function panelInnerHtml31(def, m) {
    var metrics = (typeof window.budgetMetrics27 === 'function' ? window.budgetMetrics27(m) : null) || {};
    var key = def.key;
    if (key === 'base' || key === 'remaining') {
      var data = key === 'base' ? buildBase31(m, metrics) : buildRemaining31(m, metrics);
      return '<div class="budget-detail-list-31">' + data.lines.map(lineRowHtml31).join('') + '</div>' +
        '<div class="budget-detail-total-31"><span>합계</span><b>' + signedWon31(data.total) + '</b></div>';
    }
    if (key === 'spent' || key === 'savingsPlanned' || key === 'savingsCompleted' || key === 'purpose') {
      var d = key === 'spent' ? buildSpending31(m, metrics)
        : key === 'savingsPlanned' ? buildSavings31(m, metrics, 'planned')
        : key === 'savingsCompleted' ? buildSavings31(m, metrics, 'completed')
        : buildPurpose31(m, metrics);
      var labels = filterLabelsFor(def);
      var active = def.filtered ? (filters[key] || 'all') : 'all';
      var stats = def.filtered ? filterStats31(d, key) : null;
      var rows = d.rows || [];
      if (def.filtered) rows = rows.filter(function (r) { return active === 'all' ? true : (active === 'fixed' ? r.fixed : !r.fixed); });
      var listHtml = rows.length ? rows.map(function (r) { return detailRowHtml31(r, true); }).join('')
        : '<div class="budget-detail-empty-31">' + esc31(active === 'all' ? (d.emptyText || '표시할 내역이 없습니다.') : '이 필터에 해당하는 내역이 없습니다.') + '</div>';
      var filtersHtml = '';
      var summaryHtml = '';
      if (def.filtered) {
        var order = ['all', 'fixed', 'variable'];
        filtersHtml = '<div class="budget-detail-filters-31" role="group" aria-label="' + esc31(def.label) + ' 필터">' +
          order.map(function (f) {
            var st = stats[f];
            return '<button type="button" class="budget-filter-31' + (active === f ? ' is-active-31' : '') + '" data-budget-filter31="' + f +
              '" data-count31="' + st.count + '" data-sum31="' + round(st.sum) + '" aria-pressed="' + (active === f ? 'true' : 'false') + '">' + esc31(labels[f]) + '</button>';
          }).join('') + '</div>';
        var cur = stats[active];
        summaryHtml = '<div class="budget-detail-filter-summary-31" data-filter-summary31="' + key + '" data-selected31="' + active +
          '" data-count31="' + cur.count + '" data-sum31="' + round(cur.sum) + '">' + esc31(labels[active]) +
          ' <b>' + cur.count + '건</b> · <b>' + signedWon31(cur.sum) + '</b></div>';
      }
      var totalHtml = '<div class="budget-detail-total-31"><span>' + (def.filtered ? '전체 합계' : '합계') + '</span><b>' + signedWon31(d.total) + '</b></div>';
      return filtersHtml + summaryHtml + '<div class="budget-detail-list-31">' + listHtml + '</div>' + totalHtml;
    }
    return '';
  }

  function ensurePanel31(def) {
    var item = document.getElementById(def.id) ? document.getElementById(def.id).closest('.summary-item') : null;
    if (!item || !item.parentNode) return null;
    var panel = item.nextElementSibling;
    if (!panel || !panel.classList || !panel.classList.contains('budget-detail-panel-31') || panel.getAttribute('data-budget-panel31') !== def.key) {
      panel = document.createElement('div');
      panel.className = 'budget-detail-panel-31';
      panel.setAttribute('data-budget-panel31', def.key);
      panel.id = 'budgetDetailPanel31_' + def.key;
      item.parentNode.insertBefore(panel, item.nextSibling);
    }
    return panel;
  }

  function renderPanel31(def, m) {
    var panel = ensurePanel31(def);
    if (!panel) return;
    var open = Boolean(openRows[def.key]);
    panel.hidden = !open;
    panel.setAttribute('data-month', m);
    if (!open) { panel.innerHTML = ''; return; }
    var metrics = {};
    try { metrics = window.budgetMetrics27(m) || {}; } catch (e) { metrics = {}; }
    var total = def.key === 'base' ? round(metrics.budgetBase)
      : def.key === 'spent' ? round(metrics.personalSpent)
      : def.key === 'savingsPlanned' ? round(metrics.savingsPlanned)
      : def.key === 'savingsCompleted' ? round(metrics.savingsCompleted)
      : def.key === 'remaining' ? round(metrics.remainingBudget)
      : round(metrics.purposeSpentTotal);
    panel.setAttribute('data-total31', String(total));
    panel.innerHTML = panelInnerHtml31(def, m);
  }

  function decorateRows31() {
    var strip = document.querySelector('#budgetPersonalPanel > .summary-strip');
    if (!strip) return;
    ROW_DEFS.forEach(function (def) {
      var el = document.getElementById(def.id);
      var item = el ? el.closest('.summary-item') : null;
      if (!item || !strip.contains(item)) return;
      if (!item.dataset.budgetRow31) {
        item.dataset.budgetRow31 = def.key;
        item.classList.add('budget-row-toggle-31');
        item.setAttribute('role', 'button');
        item.setAttribute('tabindex', '0');
        item.setAttribute('aria-controls', 'budgetDetailPanel31_' + def.key);
        if (!item.querySelector('.budget-row-arrow-31')) {
          var arrow = document.createElement('i');
          arrow.className = 'budget-row-arrow-31';
          arrow.setAttribute('aria-hidden', 'true');
          arrow.textContent = '›';
          item.appendChild(arrow);
        }
      }
      item.setAttribute('aria-expanded', openRows[def.key] ? 'true' : 'false');
      item.classList.toggle('budget-row-open-31', Boolean(openRows[def.key]));
      renderPanel31(def, pickMonth31());
    });
  }

  function defByKey31(key) {
    for (var i = 0; i < ROW_DEFS.length; i += 1) if (ROW_DEFS[i].key === key) return ROW_DEFS[i];
    return null;
  }

  function toggleRow31(key) {
    var def = defByKey31(key);
    if (!def) return;
    openRows[key] = !openRows[key];
    var item = document.querySelector('#budgetPersonalPanel > .summary-strip > .summary-item[data-budget-row31="' + key + '"]');
    if (item) {
      item.setAttribute('aria-expanded', openRows[key] ? 'true' : 'false');
      item.classList.toggle('budget-row-open-31', Boolean(openRows[key]));
    }
    renderPanel31(def, pickMonth31());
  }

  function installStripClicks31() {
    var strip = document.querySelector('#budgetPersonalPanel > .summary-strip');
    if (!strip || strip.dataset.budgetClicks31 === '1') return;
    strip.dataset.budgetClicks31 = '1';
    strip.addEventListener('click', function (ev) {
      var t = ev.target;
      if (!t || !t.closest) return;
      var fbtn = t.closest('.budget-filter-31');
      if (fbtn && strip.contains(fbtn)) {
        var panel = fbtn.closest('.budget-detail-panel-31');
        var pkey = panel ? panel.getAttribute('data-budget-panel31') : '';
        var def = defByKey31(pkey);
        if (!def || !def.filtered) return;
        ev.preventDefault();
        ev.stopPropagation();
        filters[pkey] = fbtn.getAttribute('data-budget-filter31') || 'all';
        renderPanel31(def, pickMonth31());
        return;
      }
      if (t.closest('.budget-detail-panel-31, button, a, input, select, textarea, label')) return;
      var item = t.closest('.summary-item[data-budget-row31]');
      if (item && strip.contains(item)) {
        ev.preventDefault();
        toggleRow31(item.getAttribute('data-budget-row31'));
      }
    });
    strip.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      var t = ev.target;
      if (!t || !t.closest) return;
      var item = t.closest('.summary-item[data-budget-row31]');
      if (!item || !strip.contains(item) || t.closest('button, a, input, select, textarea')) return;
      ev.preventDefault();
      toggleRow31(item.getAttribute('data-budget-row31'));
    });
  }

  function refreshOpenPanels31() {
    if (!document.querySelector('#budgetPersonalPanel, #budget')) return;
    decorateRows31();
    ROW_DEFS.forEach(function (def) {
      if (!openRows[def.key]) return;
      var panel = document.getElementById('budgetDetailPanel31_' + def.key);
      if (!panel) { renderPanel31(def, pickMonth31()); return; }
      if (panel.getAttribute('data-month') !== pickMonth31()) { renderPanel31(def, pickMonth31()); return; }
      // 같은 달이면 수치가 바뀌었을 수 있으니 다시 그린다(열린 패널만).
      renderPanel31(def, pickMonth31());
    });
  }

  function boot31() {
    try { decorateRows31(); installStripClicks31(); } catch (e) { console.warn('PR31 예산 행 상세 초기화 실패', e); }
  }

  var renderBudgetPrev31 = window.renderBudget;
  if (typeof renderBudgetPrev31 === 'function') {
    window.renderBudget = function () {
      var res = renderBudgetPrev31.apply(this, arguments);
      try { refreshOpenPanels31(); } catch (e) {}
      return res;
    };
  }
  var renderAllPrev31 = window.renderAll;
  if (typeof renderAllPrev31 === 'function') {
    window.renderAll = function () {
      var res = renderAllPrev31.apply(this, arguments);
      try { refreshOpenPanels31(); } catch (e) {}
      return res;
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot31);
  else boot31();
  setTimeout(boot31, 500);
  setTimeout(boot31, 1500);
  window.addEventListener('load', function () { setTimeout(boot31, 300); });
})();
