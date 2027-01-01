/*! 가계부 스크립트: 27-five-tabs-travel-rollover-20270101 — PR #28
   (A) 옛 탭 ID 호환 라우팅(더보기 제거 5탭 구조)
   (B) 여행 태그(선택 메타 필드 travelTag) + 자산 > 예산 > 목적자금 > 여행자금 모아보기
   - 계산식·잔액·예산·카드값·목적자금(받을 돈/남은 금액 내 생활비 부담 budgetWriteoffAmount478)·
     Firebase 경로·저장 키는 1원도 변경하지 않습니다.
   - travelTag 는 거래(purchases/cashflows)에만 붙는 선택 문자열이며 비어 있으면 기존과 100% 동일합니다.
*/
(function () {
  'use strict';
  if (window.__pr28FiveTabsTravel) return;
  window.__pr28FiveTabsTravel = true;

  function num28(v) { var n = Number(v || 0); return isFinite(n) ? n : 0; }
  function won28(v) { try { if (typeof window.won === 'function') return window.won(v); } catch (e) {} return num28(v).toLocaleString('ko-KR') + '원'; }
  function esc28(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function tagOf28(row) { return String((row && row.travelTag) || '').trim(); }

  /* ========================================================================
     (A) 옛 탭 ID 호환 — budget 은 자산 > 예산, smart/search 는 통계, settings/backup/more 는 설정
     ======================================================================== */
  var TAB_ALIAS_28 = { more: 'settings', backup: 'settings', settings: 'settings', search: 'smart', smart: 'smart' };
  var switchTabBefore28 = window.switchTab;
  if (typeof switchTabBefore28 === 'function') {
    window.switchTab = function (id) {
      var mapped = TAB_ALIAS_28[id] || id;
      return switchTabBefore28.call(this, mapped);
    };
  }

  /* ========================================================================
     (B-1) 여행 태그 입력칸 — 모달 열기/수정 시 값 채우기 · 저장 시 travelTag 보존
     ======================================================================== */
  function setTravelTagInput28(id, value) {
    var el = document.getElementById(id);
    if (el) el.value = value ? String(value) : '';
  }
  function travelTagValue28(id) {
    var el = document.getElementById(id);
    return el ? String(el.value || '').trim() : '';
  }
  function purposeFundName28(id) {
    if (!id || id === 'personal') return '';
    var list = (state && state.purposeFunds) || [];
    for (var i = 0; i < list.length; i += 1) if (list[i] && list[i].id === id) return String(list[i].name || '목적자금');
    return '';
  }
  function collectTravelTags28() {
    var seen = {};
    (state.purchases || []).forEach(function (p) { var t = tagOf28(p); if (t) seen[t] = true; });
    (state.cashflows || []).forEach(function (f) { if (f && f.type === 'expense') { var t = tagOf28(f); if (t) seen[t] = true; } });
    (state.purposeFunds || []).forEach(function (f) {
      if (f && f.active !== false && String(f.name || '').indexOf('여행') >= 0) seen[String(f.name || '').trim()] = true;
    });
    return Object.keys(seen).filter(Boolean).sort(function (a, b) { return a.localeCompare(b, 'ko'); });
  }
  function refreshTravelTagOptions28() {
    var dl = document.getElementById('travelTagOptions28');
    if (!dl) return;
    var tags = collectTravelTags28();
    var html = tags.map(function (t) { return '<option value="' + esc28(t) + '"></option>'; }).join('');
    if (dl.innerHTML !== html) dl.innerHTML = html;
  }

  function syncCashflowTravelVisibility28() {
    var wrap = document.getElementById('cashflowTravelTagWrap28');
    if (!wrap) return;
    var type = document.getElementById('cashflowType') ? document.getElementById('cashflowType').value : '';
    wrap.style.display = (type === 'expense') ? '' : 'none';
  }

  var openPurchaseBefore28 = window.openPurchaseModal;
  if (typeof openPurchaseBefore28 === 'function') {
    window.openPurchaseModal = function () {
      var res = openPurchaseBefore28.apply(this, arguments);
      try { setTravelTagInput28('purchaseTravelTag', ''); refreshTravelTagOptions28(); } catch (e) {}
      return res;
    };
  }
  var editPurchaseBefore28 = window.editPurchase;
  if (typeof editPurchaseBefore28 === 'function') {
    window.editPurchase = function (id) {
      var row = (typeof window.purchaseById === 'function') ? window.purchaseById(id) : null;
      var res = editPurchaseBefore28.apply(this, arguments);
      try { setTravelTagInput28('purchaseTravelTag', row ? tagOf28(row) : ''); refreshTravelTagOptions28(); } catch (e) {}
      return res;
    };
  }
  var openCashflowBefore28 = window.openCashflowModal;
  if (typeof openCashflowBefore28 === 'function') {
    window.openCashflowModal = function () {
      var res = openCashflowBefore28.apply(this, arguments);
      try { setTravelTagInput28('cashflowTravelTag', ''); refreshTravelTagOptions28(); syncCashflowTravelVisibility28(); } catch (e) {}
      return res;
    };
  }
  var editCashflowBefore28 = window.editCashflow;
  if (typeof editCashflowBefore28 === 'function') {
    window.editCashflow = function (id) {
      var row = null;
      try { row = (state.cashflows || []).find(function (x) { return x && x.id === id; }) || null; } catch (e) {}
      var res = editCashflowBefore28.apply(this, arguments);
      try {
        setTravelTagInput28('cashflowTravelTag', row && row.type === 'expense' ? tagOf28(row) : '');
        refreshTravelTagOptions28();
        syncCashflowTravelVisibility28();
      } catch (e) {}
      return res;
    };
  }
  var cashflowTypeEl28 = document.getElementById('cashflowType');
  if (cashflowTypeEl28) {
    cashflowTypeEl28.addEventListener('change', function () { try { syncCashflowTravelVisibility28(); } catch (e) {} });
  }

  /* 저장: 기존 폼 제출 로직(01-core)이 만든 거래를 찾아 travelTag 필드만 붙입니다. */
  var pendingTravel28 = { purchase: null, cashflow: null };

  function captureTravel28(kind) {
    var idEl = document.getElementById(kind === 'purchase' ? 'purchaseId' : 'cashflowId');
    var rows = kind === 'purchase' ? (state.purchases || []) : (state.cashflows || []);
    var beforeIds = {};
    rows.forEach(function (r) { if (r && r.id) beforeIds[r.id] = true; });
    var tag = travelTagValue28(kind === 'purchase' ? 'purchaseTravelTag' : 'cashflowTravelTag');
    if (kind === 'cashflow') {
      var typeEl = document.getElementById('cashflowType');
      if (!typeEl || typeEl.value !== 'expense') tag = '';
    }
    var amountEl = document.getElementById(kind === 'purchase' ? 'purchaseAmount' : 'cashflowAmount');
    var dateEl = document.getElementById(kind === 'purchase' ? 'purchaseDate' : 'cashflowDate');
    var titleEl = document.getElementById(kind === 'purchase' ? 'purchaseMerchant' : 'cashflowDescription');
    var amount = 0;
    try { amount = typeof window.parseMoney === 'function' ? num28(window.parseMoney(amountEl ? amountEl.value : 0)) : num28(String((amountEl && amountEl.value) || '').replace(/[^\d.-]/g, '')); } catch (e) { amount = num28((amountEl && amountEl.value) || 0); }
    return {
      kind: kind,
      oldId: idEl ? (idEl.value || '') : '',
      beforeIds: beforeIds,
      tag: tag,
      date: dateEl ? (dateEl.value || '') : '',
      title: titleEl ? String(titleEl.value || '').trim() : '',
      amount: amount
    };
  }

  document.addEventListener('submit', function (ev) {
    var fid = ev.target && ev.target.id;
    if (fid === 'purchaseForm') pendingTravel28.purchase = captureTravel28('purchase');
    else if (fid === 'cashflowForm') pendingTravel28.cashflow = captureTravel28('cashflow');
  }, true);

  function applyPendingTravel28(pending) {
    if (!pending) return;
    var rows = pending.kind === 'purchase' ? (state.purchases || []) : (state.cashflows || []);
    var row = pending.oldId ? rows.find(function (r) { return r && r.id === pending.oldId; }) : null;
    if (!row) {
      var fresh = rows.filter(function (r) { return r && r.id && !pending.beforeIds[r.id]; });
      row = fresh.find(function (r) {
        if ((r.date || '') !== pending.date) return false;
        if (pending.kind === 'purchase') return String(r.merchant || '').trim() === pending.title && num28(r.totalAmount) === pending.amount;
        return String(r.description || '').trim() === pending.title && num28(r.amount) === pending.amount;
      }) || fresh[fresh.length - 1] || null;
    }
    if (!row) return;
    if (pending.tag) row.travelTag = pending.tag;
    else delete row.travelTag;
    try { refreshTravelTagOptions28(); } catch (e) {}
    if (purposeSubTab28 === 'travel') { try { renderTravelFundPanel28(); } catch (e) {} }
    try { saveState(); } catch (e) {}
  }

  ['purchaseForm', 'cashflowForm'].forEach(function (fid) {
    var form = document.getElementById(fid);
    if (!form) return;
    form.addEventListener('submit', function () {
      var kind = fid === 'purchaseForm' ? 'purchase' : 'cashflow';
      var pending = pendingTravel28[kind];
      pendingTravel28[kind] = null;
      if (!pending) return;
      setTimeout(function () { try { applyPendingTravel28(pending); } catch (e) { console.warn('PR28 여행 태그 저장 실패', e); } }, 0);
    });
  });

  /* ========================================================================
     (B-2) 자산 > 예산 > 목적자금 > 여행자금
     ======================================================================== */
  var purposeSubTab28 = 'list';

  function purposeFundById28(id) {
    var list = (state && state.purposeFunds) || [];
    for (var i = 0; i < list.length; i += 1) if (list[i] && list[i].id === id) return list[i];
    return null;
  }
  function debtById28(id) {
    var list = (state && state.debts) || [];
    for (var i = 0; i < list.length; i += 1) if (list[i] && list[i].id === id) return list[i];
    return null;
  }
  function debtRemaining28(debt) {
    if (!debt) return 0;
    var paid = (debt.payments || []).reduce(function (s, p) { return s + Math.max(0, num28(p && p.amount)); }, 0);
    return Math.max(0, num28(debt.amount) - paid - Math.max(0, num28(debt.waivedAmount)));
  }
  function settlementOf28(fundId) {
    var map = state && state.travelSettlements4813;
    if (!map || typeof map !== 'object' || Array.isArray(map)) return null;
    return map[fundId] || null;
  }

  function travelRows28() {
    var out = [];
    (state.purchases || []).forEach(function (p) {
      if (!p || !tagOf28(p)) return;
      out.push({
        kind: 'purchase', id: p.id, row: p, tag: tagOf28(p), date: p.date || '',
        title: p.merchant || '카드 사용', amount: num28(p.totalAmount),
        major: p.majorCategory || '미분류', sub: p.subCategory || '미분류',
        budgetSource: p.budgetSource || 'personal'
      });
    });
    (state.cashflows || []).forEach(function (f) {
      if (!f || f.type !== 'expense' || !tagOf28(f)) return;
      out.push({
        kind: 'cashflow', id: f.id, row: f, tag: tagOf28(f), date: f.date || '',
        title: f.description || '지출', amount: num28(f.amount),
        major: f.majorCategory || '미분류', sub: f.subCategory || '미분류',
        budgetSource: f.budgetSource || 'personal'
      });
    });
    return out;
  }

  function travelGroups28() {
    var map = {};
    travelRows28().forEach(function (r) {
      if (!map[r.tag]) map[r.tag] = { tag: r.tag, rows: [], total: 0, byMajor: {}, fundIds: {}, personalTotal: 0, latest: '' };
      var g = map[r.tag];
      g.rows.push(r);
      g.total += r.amount;
      g.byMajor[r.major] = num28(g.byMajor[r.major]) + r.amount;
      if (r.budgetSource !== 'personal') g.fundIds[r.budgetSource] = true;
      else g.personalTotal += r.amount;
      if (r.date > g.latest) g.latest = r.date;
    });
    return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) {
      if (a.latest !== b.latest) return b.latest.localeCompare(a.latest);
      return a.tag.localeCompare(b.tag, 'ko');
    });
  }

  function travelFundLines28(g) {
    var fundIds = Object.keys(g.fundIds);
    var lines = [];
    fundIds.forEach(function (fid) {
      var fund = purposeFundById28(fid);
      var name = fund ? String(fund.name || '목적자금') : '연결된 목적자금';
      var funded = g.rows.filter(function (r) { return r.budgetSource === fid; }).reduce(function (s, r) { return s + r.amount; }, 0);
      var rec = settlementOf28(fid);
      var refund = 0, due = 0, own = 0, ownLabel = '', status = '';
      if (rec) {
        refund = num28(rec.refund);
        var support = num28(rec.support4821);
        own = Math.max(0, num28(rec.gross) - support - refund);
        var debt = rec.debtId ? debtById28(rec.debtId) : null;
        due = debt ? debtRemaining28(debt) : 0;
        ownLabel = rec.mode === 'personal' ? '생활비 예산 차감' : '여행 목적자금 부담';
        status = refund <= 0 ? '정산 완료' : (!debt ? '연결된 받을 돈 없음' : (due > 0 ? '남은 ' + won28(due) : '입금 완료'));
      }
      lines.push(
        '<div class="travel-link-row-28">' +
          '<span class="travel-link-key-28">연결된 목적자금</span> <b>' + esc28(name) + '</b>' +
          '<span class="travel-link-sub-28">이 여행에서 ' + won28(funded) + '</span>' +
        '</div>' +
        '<div class="travel-link-row-28">' +
          '<span class="travel-link-key-28">정산받을 돈</span> <b>' + (rec ? won28(refund) : '여행 정산 전') + '</b>' +
          (rec ? '<span class="travel-link-sub-28">' + esc28(status) + '</span>' : '') +
        '</div>' +
        '<div class="travel-link-row-28">' +
          '<span class="travel-link-key-28">내 실제 부담금</span> <b>' + (rec ? won28(own) : '정산 전') + '</b>' +
          (rec ? '<span class="travel-link-sub-28">' + esc28(ownLabel) + ' · 여행 정산 기준</span>' : '<span class="travel-link-sub-28">여행 정산을 저장하면 확정돼요</span>') +
        '</div>'
      );
    });
    if (!fundIds.length) {
      lines.push(
        '<div class="travel-link-row-28"><span class="travel-link-key-28">연결된 목적자금</span> <b>없음</b> <span class="travel-link-sub-28">내 생활비에서 부담</span></div>' +
        '<div class="travel-link-row-28"><span class="travel-link-key-28">내 실제 부담금</span> <b>' + won28(g.total) + '</b></div>'
      );
    } else if (g.personalTotal > 0) {
      lines.push('<div class="travel-link-row-28"><span class="travel-link-key-28">내 생활비 부담</span> <b>' + won28(g.personalTotal) + '</b> <span class="travel-link-sub-28">목적자금 외 결제</span></div>');
    }
    return lines.join('');
  }

  function travelGroupHtml28(g) {
    var majors = Object.keys(g.byMajor).sort(function (a, b) { return num28(g.byMajor[b]) - num28(g.byMajor[a]); });
    var breakdown = majors.map(function (m) {
      return '<span class="travel-chip-28"><span>' + esc28(m) + '</span> <b>' + won28(g.byMajor[m]) + '</b></span>';
    }).join('');
    var rowsHtml = g.rows.slice().sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); }).map(function (r) {
      var src = r.budgetSource === 'personal' ? '내 생활비' : (purposeFundName28(r.budgetSource) || '목적자금');
      var edit = r.kind === 'purchase'
        ? '<button type="button" class="small-btn" onclick="editPurchase(\'' + esc28(r.id) + '\')">수정</button>'
        : '<button type="button" class="small-btn" onclick="editCashflow(\'' + esc28(r.id) + '\')">수정</button>';
      return '<div class="travel-tx-row-28">' +
        '<div class="travel-tx-main-28"><b>' + esc28(r.title) + '</b><span class="travel-tx-amt-28">' + won28(r.amount) + '</span></div>' +
        '<div class="travel-tx-sub-28"><span>' + esc28(r.date) + ' · ' + esc28(r.major) + ' › ' + esc28(r.sub) + ' · ' + esc28(src) + '</span>' + edit + '</div>' +
      '</div>';
    }).join('');

    return '<div class="travel-group-28" data-travel-tag28="' + esc28(g.tag) + '">' +
      '<div class="travel-group-head-28">' +
        '<div class="travel-group-title-28"><span class="travel-group-tag-28">' + esc28(g.tag) + '</span><span class="travel-group-count-28">' + g.rows.length + '건</span></div>' +
        '<div class="travel-group-total-28"><span>총 지출</span> <b>' + won28(g.total) + '</b></div>' +
      '</div>' +
      '<div class="travel-breakdown-28" aria-label="분류별 합계">' + breakdown + '</div>' +
      '<div class="travel-links-28">' + travelFundLines28(g) + '</div>' +
      '<div class="travel-tx-list-28">' + rowsHtml + '</div>' +
    '</div>';
  }

  function renderTravelFundPanel28() {
    var host = document.getElementById('travelFundPanel28');
    if (!host) return;
    refreshTravelTagOptions28();
    var groups = travelGroups28();
    var head = '<div class="travel-panel-head-28">' +
      '<div class="subtle">거래에 <b>여행 태그</b>를 달면 여행별로 지출을 모아 보여줘요. 식비·숙박 같은 원래 분류와 예산·잔액은 그대로 유지돼요.</div>' +
      '<div class="actions"><button type="button" class="small-btn" onclick="openPurchaseModal()">+ 카드 지출</button>' +
      '<button type="button" class="small-btn" onclick="openCashflowModal(\'expense\')">+ 통장 지출</button></div>' +
    '</div>';
    if (!groups.length) {
      host.innerHTML = head +
        '<div class="travel-empty-28"><b>아직 여행 태그가 붙은 지출이 없어요.</b>' +
        '<div class="subtle">카드 사용·직접 지출을 등록하거나 수정할 때 <b>여행 태그</b>를 적으면 여기에 여행별로 모여요.</div></div>';
      return;
    }
    host.innerHTML = head + groups.map(travelGroupHtml28).join('');
  }

  function applyPurposeSubTab28() {
    var wrap = document.querySelector('.purpose-subtabs-28');
    if (wrap) {
      Array.prototype.slice.call(wrap.querySelectorAll('[data-purpose-subtab28]')).forEach(function (b) {
        var on = b.getAttribute('data-purpose-subtab28') === purposeSubTab28;
        b.classList.toggle('active-28', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    }
    var list = document.getElementById('purposeFundList');
    var panel = document.getElementById('travelFundPanel28');
    if (list) {
      if (purposeSubTab28 === 'travel') list.style.setProperty('display', 'none', 'important');
      else list.style.removeProperty('display');
    }
    if (panel) {
      panel.hidden = purposeSubTab28 !== 'travel';
      if (purposeSubTab28 === 'travel') panel.style.setProperty('display', 'block', 'important');
      else panel.style.setProperty('display', 'none', 'important');
    }
    if (purposeSubTab28 === 'travel') renderTravelFundPanel28();
  }

  window.switchPurposeSubTab28 = function (id) {
    purposeSubTab28 = (id === 'travel') ? 'travel' : 'list';
    applyPurposeSubTab28();
  };

  var switchBudgetBefore28 = window.switchBudgetTab;
  if (typeof switchBudgetBefore28 === 'function') {
    window.switchBudgetTab = function (id) {
      if (id === 'travel' || id === 'travel28') {
        var res = switchBudgetBefore28.call(this, 'purpose');
        purposeSubTab28 = 'travel';
        try { applyPurposeSubTab28(); } catch (e) {}
        return res;
      }
      var out = switchBudgetBefore28.apply(this, arguments);
      try {
        if (id === 'purpose') { purposeSubTab28 = 'list'; applyPurposeSubTab28(); }
        else if (id === 'history') { /* inner panel hidden with its parent */ }
      } catch (e) {}
      return out;
    };
  }

  function afterRender28() {
    refreshTravelTagOptions28();
    if (purposeSubTab28 === 'travel') renderTravelFundPanel28();
  }
  var renderBudgetBefore28 = window.renderBudget;
  if (typeof renderBudgetBefore28 === 'function') {
    window.renderBudget = function () {
      var res = renderBudgetBefore28.apply(this, arguments);
      try { afterRender28(); } catch (e) {}
      return res;
    };
  }
  var renderAllBefore28 = window.renderAll;
  if (typeof renderAllBefore28 === 'function') {
    window.renderAll = function () {
      var res = renderAllBefore28.apply(this, arguments);
      try { afterRender28(); } catch (e) {}
      return res;
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { try { applyPurposeSubTab28(); refreshTravelTagOptions28(); } catch (e) {} });
  else { try { applyPurposeSubTab28(); refreshTravelTagOptions28(); } catch (e) {} }
  setTimeout(function () { try { applyPurposeSubTab28(); refreshTravelTagOptions28(); } catch (e) {} }, 800);
  window.addEventListener('load', function () { setTimeout(function () { try { applyPurposeSubTab28(); refreshTravelTagOptions28(); } catch (e) {} }, 400); });
})();
