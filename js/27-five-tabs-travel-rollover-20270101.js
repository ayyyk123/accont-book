/*! 가계부 스크립트: 27-five-tabs-travel-rollover-20270101 — PR #28 · PR #30
   (A) 옛 탭 ID 호환 라우팅(더보기 제거 5탭 구조)
   (B) 여행 태그(선택 메타 필드 travelTag) + 자산 > 예산 > 목적자금 > 여행자금 모아보기
   (C) PR #30: 여행 묶음 카드의 [이름 변경] — 그 태그가 붙은 모든 거래의 travelTag 문자열만 일괄 치환·합치기
   (D) PR #30: 목적자금 카드의 [여행 태그 달기] — 그 목적자금으로 쓴 거래에 travelTag 일괄 부여
   (E) PR #30: 여행 목적자금 카드는 '목적자금 목록'이 아니라 '여행자금' 탭에만 보이게(화면 위치만 분리)
   - 계산식·잔액·예산·카드값·목적자금(받을 돈/남은 금액 내 생활비 부담 budgetWriteoffAmount478)·
     정산·금전거래 연동·Firebase 경로·저장 키는 1원도 변경하지 않습니다.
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

  /* ========================================================================
     (C) PR #30 — 여행 묶음 [이름 변경]: 그 태그가 붙은 모든 거래의 travelTag 문자열만 일괄 치환
     금액·분류·예산·잔액·목적자금 연결은 건드리지 않습니다.
     ======================================================================== */
  function renameTravelTag28(oldTag) {
    var oldName = String(oldTag == null ? '' : oldTag).trim();
    if (!oldName) return 0;
    var count = 0;
    var existing = {};
    travelRows28().forEach(function (r) {
      existing[r.tag] = true;
      if (r.tag === oldName) count += 1;
    });
    if (!count) return 0;
    var input = window.prompt('새 여행 태그 이름을 입력해 주세요. 이미 있는 이름을 적으면 하나로 합쳐집니다.', oldName);
    if (input === null) return 0;
    var newName = String(input).trim();
    if (!newName) { window.alert('새 이름이 비어 있어 바꾸지 않았어요.'); return 0; }
    if (newName === oldName) return 0;
    if (existing[newName]) {
      if (!window.confirm('기존 \'' + newName + '\' 묶음과 하나로 합칠까요? (총 ' + count + '건 변경)')) return 0;
    }
    var changed = 0;
    (state.purchases || []).forEach(function (p) {
      if (p && tagOf28(p) === oldName) { p.travelTag = newName; changed += 1; }
    });
    (state.cashflows || []).forEach(function (f) {
      if (f && f.type === 'expense' && tagOf28(f) === oldName) { f.travelTag = newName; changed += 1; }
    });
    try { refreshTravelTagOptions28(); } catch (e) {}
    try { renderTravelFundPanel28(); } catch (e) {}
    try { saveState(); } catch (e) {}
    return changed;
  }
  window.renameTravelTag28 = renameTravelTag28;

  /* ========================================================================
     (D) PR #30 — 목적자금 카드 [여행 태그 달기]: budgetSource 가 그 목적자금인 거래에 travelTag 일괄 부여
     대분류/소분류·budgetSource·지원금·받을 돈·내 부담금·금전거래 연동은 건드리지 않습니다.
     ======================================================================== */
  function purposeFundTravelRows28(fundId) {
    var out = [];
    if (!fundId) return out;
    (state.purchases || []).forEach(function (p) {
      if (p && (p.budgetSource || 'personal') === fundId) out.push(p);
    });
    (state.cashflows || []).forEach(function (f) {
      if (f && f.type === 'expense' && (f.budgetSource || 'personal') === fundId) out.push(f);
    });
    return out;
  }

  function tagPurposeFundTravel28(fundId) {
    var fund = purposeFundById28(fundId);
    if (!fund) return 0;
    var fundName = String(fund.name || '').trim();
    var rows = purposeFundTravelRows28(fundId);
    if (!rows.length) {
      window.alert('이 목적자금에 연결된 거래가 없어서 여행 태그를 붙일 거래가 없어요.');
      return 0;
    }
    var input = window.prompt('이 목적자금 거래 ' + rows.length + '건에 붙일 여행 태그 이름을 입력해 주세요. 여행자금 탭에서 여행별로 모아 볼 수 있어요.', fundName);
    if (input === null) return 0;
    var newTag = String(input).trim();
    if (!newTag) { window.alert('태그 이름이 비어 있어 붙이지 않았어요.'); return 0; }
    var other = 0;
    rows.forEach(function (r) { if (tagOf28(r) && tagOf28(r) !== newTag) other += 1; });
    if (other > 0) {
      if (!window.confirm('이 목적자금 거래 중 ' + other + '건에는 이미 다른 여행 태그가 달려 있어요. 그 거래도 \'' + newTag + '\'(으)로 바꿔서 전체 ' + rows.length + '건에 붙일까요?')) return 0;
    }
    var changed = 0;
    rows.forEach(function (r) {
      if (tagOf28(r) !== newTag) { r.travelTag = newTag; changed += 1; }
    });
    try { refreshTravelTagOptions28(); } catch (e) {}
    try { renderTravelFundPanel28(); } catch (e) {}
    try { saveState(); } catch (e) {}
    if (!changed) window.alert('이 목적자금 거래 ' + rows.length + '건에는 이미 "' + newTag + '" 태그가 붙어 있어요.');
    else window.alert('"' + newTag + '" 태그를 ' + rows.length + '건에 붙였어요!');
    return changed;
  }
  window.tagPurposeFundTravel28 = tagPurposeFundTravel28;

  /* 목적자금 목록의 각 카드([내역 보기] 옆)에 [여행 태그 달기] 버튼을 렌더 뒤에 붙입니다. */
  function decoratePurposeFundTravelButtons28() {
    var list = document.getElementById('purposeFundList');
    if (!list) return;
    Array.prototype.slice.call(list.querySelectorAll('[data-purpose-fund-detail42]')).forEach(function (card) {
      var fundId = card.getAttribute('data-purpose-fund-detail42');
      if (!fundId) return;
      var detailBtn = card.querySelector('[data-purpose-detail-open42]');
      var editBtn = card.querySelector('button[onclick^="editPurposeFund("]');
      var anchor = detailBtn || editBtn;
      if (!anchor || !anchor.parentNode) return;
      var holder = anchor.parentNode;
      var old = holder.querySelector('[data-travel-tag-fund28]');
      if (old && old.getAttribute('data-travel-tag-fund28') === fundId) return;
      if (old) old.parentNode.removeChild(old);
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'small-btn purpose-travel-tag-28';
      btn.setAttribute('data-travel-tag-fund28', fundId);
      btn.setAttribute('title', '이 목적자금으로 쓴 거래에 여행 태그를 한 번에 붙여요');
      btn.textContent = '여행 태그 달기';
      btn.addEventListener('click', function (ev) {
        try { ev.preventDefault(); ev.stopPropagation(); } catch (e) {}
        try { tagPurposeFundTravel28(fundId); } catch (e) { console.warn('PR30 여행 태그 달기 실패', e); }
      });
      if (detailBtn) holder.insertBefore(btn, detailBtn.nextSibling);
      else holder.insertBefore(btn, editBtn);
    });
  }

  /* ========================================================================
     (E) PR #30 — 여행 목적자금은 '목적자금 목록'이 아니라 '여행자금' 탭에만 보여 주기
     화면 위치만 분리합니다. #purposeFundList 요소와 카드 DOM·이벤트는 그대로 살리고
     카드에 표시 클래스만 붙여 보이는 카드를 탭별로 가립니다(데이터·계산·정산·연동 무변경).
     판별: 여행 정산 기록이 있거나 · 이름에 '여행'이 들어갔거나 · 태그가 달린 거래가 있을 때.
     ======================================================================== */
  function isTravelPurposeFund28(fundId) {
    if (!fundId) return false;
    var fund = purposeFundById28(fundId);
    if (!fund) return false;
    if (settlementOf28(fundId)) return true;
    if (String(fund.name || '').indexOf('여행') >= 0) return true;
    var i, r;
    for (i = 0; i < (state.purchases || []).length; i += 1) {
      r = state.purchases[i];
      if (r && (r.budgetSource || 'personal') === fundId && tagOf28(r)) return true;
    }
    for (i = 0; i < (state.cashflows || []).length; i += 1) {
      r = state.cashflows[i];
      if (r && r.type === 'expense' && (r.budgetSource || 'personal') === fundId && tagOf28(r)) return true;
    }
    return false;
  }

  function ensurePurposeTravelLayout28() {
    var list = document.getElementById('purposeFundList');
    if (!list || !list.parentNode) return null;
    var parent = list.parentNode;
    var home = document.getElementById('purposeListHome28');
    var section = document.getElementById('travelPurposeSection28');
    if (!home) {
      home = document.createElement('div');
      home.id = 'purposeListHome28';
      home.className = 'purpose-list-home-28';
      parent.insertBefore(home, list);
    }
    var note = document.getElementById('purposeNormalEmpty28');
    if (!note) {
      note = document.createElement('div');
      note.id = 'purposeNormalEmpty28';
      note.className = 'travel-purpose-empty-28';
      note.textContent = '목적자금 목록에 보여 줄 일반 목적자금이 없어요. 여행 목적자금은 [여행자금] 탭에 모여 있어요.';
      note.style.display = 'none';
      home.appendChild(note);
    }
    if (!section) {
      section = document.createElement('div');
      section.id = 'travelPurposeSection28';
      section.className = 'travel-purpose-section-28';
      section.hidden = true;
      section.style.setProperty('display', 'none', 'important');
      var head = document.createElement('div');
      head.className = 'travel-purpose-head-28';
      head.innerHTML = '<b>여행 목적자금</b><span>여행 정산·지원금·받을 돈을 관리하는 목적자금이에요.</span>';
      section.appendChild(head);
      parent.insertBefore(section, home.nextSibling);
    }
    return { list: list, home: home, section: section, note: note };
  }

  function applyPurposeTravelLayout28() {
    var o = ensurePurposeTravelLayout28();
    if (!o) return;
    var list = o.list, home = o.home, section = o.section, note = o.note;
    var onTravel = purposeSubTab28 === 'travel';
    var merged = onTravel ? mergedTravelFundIds28() : {};
    var cards = Array.prototype.slice.call(list.children).filter(function (c) {
      return c && c.getAttribute && c.getAttribute('data-purpose-fund-detail42');
    });
    var travelCount = 0, unmergedCount = 0;
    cards.forEach(function (card) {
      var id = card.getAttribute('data-purpose-fund-detail42');
      var travel = isTravelPurposeFund28(id);
      var isMerged = Boolean(travel && merged[id]);
      card.classList.toggle('purpose-travel-fund-card-28', travel);
      card.classList.toggle('purpose-merged-31', isMerged);
      if (travel) travelCount += 1;
      if (travel && !isMerged) unmergedCount += 1;
    });
    var normalCount = cards.length - travelCount;
    if (onTravel) {
      if (list.parentNode !== section) section.appendChild(list);
      list.classList.remove('purpose-list-mode28');
      list.classList.add('purpose-travel-mode28');
      var showSection = travelCount > 0 && unmergedCount > 0;
      section.hidden = !showSection;
      section.style.setProperty('display', showSection ? 'block' : 'none', 'important');
    } else {
      if (list.parentNode !== home) home.insertBefore(list, note);
      list.classList.remove('purpose-travel-mode28');
      list.classList.add('purpose-list-mode28');
      section.hidden = true;
      section.style.setProperty('display', 'none', 'important');
    }
    var showNote = !onTravel && normalCount === 0 && list.children.length > 0 && (state.purposeFunds || []).length > 0;
    note.style.display = showNote ? '' : 'none';
  }

  function afterRenderPurpose28() {
    try { decoratePurposeFundTravelButtons28(); } catch (e) {}
    try { applyPurposeTravelLayout28(); } catch (e) {}
  }

  var purposeListWatch28 = null;
  function watchPurposeFundList28() {
    if (purposeListWatch28 || !window.MutationObserver) return;
    var list = document.getElementById('purposeFundList');
    if (!list) return;
    purposeListWatch28 = new MutationObserver(function () { try { afterRenderPurpose28(); } catch (e) {} });
    purposeListWatch28.observe(list, { childList: true });
  }

  /* ========================================================================
     PR #31 — 여행자금 탭 통합 카드
     · 여행 태그 묶음 1개 = 카드 1장. 그 묶음 거래에 연결된 목적자금이 있으면
       기존 목적자금 카드의 정산·수령 영역을 카드 안에 컴팩트하게 합쳐 보여 줍니다.
     · 연결된 목적자금이 없는 순수 태그 묶음도 같은 디자인의 카드 1장으로 보여 줍니다.
     · 표시 전용: 계산식·저장·Firebase 로직은 건드리지 않고, 기존 렌더 DOM의 글자·숫자만 옮겨 담습니다.
     ======================================================================== */
  var collapsedTravelTags28 = {};

  function travelMonthSel28() {
    return (document.getElementById('mainMonth') && document.getElementById('mainMonth').value) || (typeof currentMonth === 'function' ? currentMonth() : '');
  }

  function purposeFundCardEl28(fundId) {
    var list = document.getElementById('purposeFundList');
    if (!list) return null;
    var cards = list.querySelectorAll('[data-purpose-fund-detail42]');
    for (var i = 0; i < cards.length; i += 1) if (cards[i].getAttribute('data-purpose-fund-detail42') === fundId) return cards[i];
    return null;
  }

  /* 이번 달 여행자금 탭에서 통합 카드에 흡수되는 목적자금 ID 집합 */
  function mergedTravelFundIds28() {
    var out = {};
    travelGroups28().forEach(function (g) {
      Object.keys(g.fundIds || {}).forEach(function (fid) {
        if (purposeFundById28(fid)) out[fid] = true;
      });
    });
    return out;
  }

  function travelBadgeHtml28(fundId) {
    var card = purposeFundCardEl28(fundId);
    if (!card) return '';
    var badge = card.querySelector('.row-top .badge');
    if (!badge) return '';
    var txt = String(badge.textContent || '').trim();
    if (!txt) return '';
    return '<span class="badge ' + esc28(badge.className.replace(/^badge\s*/, '')) + ' travel-status-badge-31">' + esc28(txt) + '</span>';
  }

  function compactFundActions28(fundId, month) {
    var id = JSON.stringify(fundId);
    return '<button type="button" class="small-btn" onclick=\'showPurposeFundDetail42(' + id + ',' + JSON.stringify(month) + ')\'>내역 보기</button>' +
      '<button type="button" class="small-btn" onclick=\'editPurposeFund(' + id + ')\'>수정</button>' +
      '<button type="button" class="small-btn" onclick=\'deletePurposeFund(' + id + ')\'>삭제</button>';
  }

  function compactFieldLine28(label, value, sub) {
    return '<div class="tu-line-31"><span class="tu-label-31">' + esc28(label) + '</span>' +
      '<span class="tu-val-31"><b>' + esc28(value) + '</b>' + (sub ? '<small>' + esc28(sub) + '</small>' : '') + '</span></div>';
  }

  /* 기존 목적자금 카드의 렌더 결과(.purpose-receipt-box-290)에서 글자·숫자만 꺼내
     여행 태그 모아보기 카드와 같은 톤의 컴팩트 요약으로 다시 배치합니다. */
  function travelUnifiedSummary28(fundId, month) {
    var fund = purposeFundById28(fundId);
    var card = purposeFundCardEl28(fundId);
    if (!fund || !card) return '';
    var box = card.querySelector('.purpose-receipt-box-290');
    if (!box) return '';
    var body = '';
    var closedGrid = box.querySelector('.travel-closed-grid-4822');
    if (closedGrid) {
      var lines = '';
      Array.prototype.slice.call(closedGrid.querySelectorAll('.travel-closed-field-4822')).forEach(function (f) {
        var label = f.querySelector('span') ? f.querySelector('span').textContent : '';
        var val = f.querySelector('strong') ? f.querySelector('strong').textContent : '';
        var sub = f.querySelector('small') ? f.querySelector('small').textContent : '';
        lines += compactFieldLine28(label, val, sub);
      });
      var total = box.querySelector('.travel-closed-total-4822');
      var totalHtml = total
        ? '<div class="tu-total-31"><span>' + esc28(total.querySelector('span') ? total.querySelector('span').textContent : '') + '</span><b>' + esc28(total.querySelector('strong') ? total.querySelector('strong').textContent : '') + '</b></div>'
        : '';
      var note = box.querySelector('.travel-closed-note-4822');
      var noteHtml = note ? '<div class="tu-note-31">' + esc28(note.textContent) + '</div>' : '';
      var settle = box.querySelector('.travel-settlement-row-4813');
      var settleHtml = settle ? '<div class="travel-settlement-row-4813 tu-settlement-31">' + settle.innerHTML + '</div>' : '';
      body = '<div class="tu-lines-31">' + lines + '</div>' + totalHtml + noteHtml + settleHtml;
    } else {
      // 아직 정산 전인 여행 목적자금: 기존 실제 충전 영역의 라벨·금액·버튼을 그대로 컴팩트하게 옮깁니다.
      var head = box.querySelector('.purpose-receipt-head-290');
      var headTitle = head && head.querySelector('span') ? head.querySelector('span').textContent : '';
      var headBtns = [];
      Array.prototype.slice.call(box.querySelectorAll('.purpose-receipt-head-290 button, .purpose-month-skip-4766')).forEach(function (b) {
        if (b.textContent && b.textContent.trim()) headBtns.push(b.outerHTML);
      });
      var headHtml = (headTitle || headBtns.length)
        ? '<div class="tu-head-31"><span class="tu-title-31">' + esc28(headTitle) + '</span><span class="tu-head-actions-31">' + headBtns.join('') + '</span></div>'
        : '';
      var chips = [];
      Array.prototype.slice.call(box.querySelectorAll('.purpose-receipt-summary-290 > span')).forEach(function (sp) {
        if (sp.classList.contains('purpose-figure-4818')) {
          var cap = sp.querySelector('.purpose-figure-caption-4818');
          var valEl = sp.querySelector('strong');
          chips.push('<button type="button" class="travel-chip-28 tu-chip-31 tu-figure-31" data-tu-history31="' + esc28(sp.getAttribute('data-purpose-history-kind4819') || 'all') + '" data-tu-period31="' + esc28(sp.getAttribute('data-purpose-history-period4819') || 'cumulative') + '"><span>' + esc28(cap ? cap.textContent : '') + '</span> <b>' + esc28(valEl ? valEl.textContent : '') + '</b></button>');
        } else {
          chips.push('<span class="travel-chip-28 tu-chip-31">' + sp.innerHTML + '</span>');
        }
      });
      var chipsHtml = chips.length ? '<div class="tu-chips-31">' + chips.join('') + '</div>' : '';
      var list = box.querySelector('.purpose-receipt-list-290');
      var listHtml = list ? '<div class="tu-receipt-list-31">' + list.innerHTML + '</div>' : '';
      var empty = box.querySelector(':scope > .empty');
      var emptyHtml = empty ? '<div class="tu-empty-31">' + esc28(empty.textContent) + '</div>' : '';
      var alert = box.querySelector('.purpose-receipt-alert-290');
      var alertHtml = alert ? alert.outerHTML : '';
      var settle2 = box.querySelector('.travel-settlement-row-4813');
      var settleHtml2 = settle2 ? '<div class="travel-settlement-row-4813 tu-settlement-31">' + settle2.innerHTML + '</div>' : '';
      body = headHtml + chipsHtml + listHtml + emptyHtml + alertHtml + settleHtml2;
    }
    return '<div class="travel-unified-fund-31" data-unified-fund31="' + esc28(fundId) + '">' +
      '<div class="tu-fund-head-31"><span class="tu-fund-name-31">목적자금 · ' + esc28(fund.name || '목적자금') + '</span>' +
        '<span class="tu-fund-actions-31">' + compactFundActions28(fundId, month) + '</span></div>' +
      '<div class="travel-unified-summary-31">' + body + '</div>' +
    '</div>';
  }

  function travelGroupHtml28(g) {
    var month = travelMonthSel28();
    var linkedFunds = Object.keys(g.fundIds || {}).filter(function (fid) { return Boolean(purposeFundById28(fid)); });
    var badges = linkedFunds.map(function (fid) { return travelBadgeHtml28(fid); }).join('');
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

    var summaryHtml = '';
    if (linkedFunds.length) {
      summaryHtml = linkedFunds.map(function (fid) { return travelUnifiedSummary28(fid, month); }).join('');
    } else {
      summaryHtml = '<div class="travel-links-28 tu-links-31">' + travelFundLines28(g) + '</div>';
    }
    var collapsed = Boolean(collapsedTravelTags28[g.tag]);
    var caret = collapsed ? '▸' : '▾';

    return '<div class="travel-group-28 travel-unified-31' + (collapsed ? ' travel-group-collapsed-28' : '') + '" data-travel-tag28="' + esc28(g.tag) + '">' +
      '<div class="travel-group-head-28" role="button" tabindex="0" aria-expanded="' + (collapsed ? 'false' : 'true') + '" data-travel-head31="1">' +
        '<div class="travel-group-title-28"><span class="travel-group-tag-28">' + esc28(g.tag) + '</span><span class="travel-group-count-28">' + g.rows.length + '건</span>' + badges +
          '<button type="button" class="small-btn travel-group-rename-28" data-travel-rename28="' + esc28(g.tag) + '" onclick="renameTravelTag28(this.getAttribute(\'data-travel-rename28\'))" title="이 여행 태그가 붙은 거래의 이름을 한 번에 바꿔요">이름 변경</button></div>' +
        '<div class="travel-group-total-28"><span>총 지출</span> <b>' + won28(g.total) + '</b><span class="travel-group-caret-28" aria-hidden="true">' + caret + '</span></div>' +
      '</div>' +
      '<div class="travel-group-body-28">' +
        summaryHtml +
        '<div class="travel-breakdown-28" aria-label="분류별 합계">' + breakdown + '</div>' +
        '<div class="travel-tx-list-28">' + rowsHtml + '</div>' +
      '</div>' +
    '</div>';
  }

  function toggleTravelGroup28(group) {
    if (!group) return;
    var tag = group.getAttribute('data-travel-tag28') || '';
    var collapsed = !collapsedTravelTags28[tag];
    if (collapsed) collapsedTravelTags28[tag] = true; else delete collapsedTravelTags28[tag];
    group.classList.toggle('travel-group-collapsed-28', collapsed);
    var head = group.querySelector('.travel-group-head-28');
    if (head) head.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    var caret = group.querySelector('.travel-group-caret-28');
    if (caret) caret.textContent = collapsed ? '▸' : '▾';
  }

  function installTravelPanelClicks28() {
    var host = document.getElementById('travelFundPanel28');
    if (!host || host.getAttribute('data-travel-clicks31') === '1') return;
    host.setAttribute('data-travel-clicks31', '1');
    host.addEventListener('click', function (ev) {
      var t = ev.target;
      if (!t || !t.closest) return;
      var fig = t.closest('[data-tu-history31]');
      if (fig && host.contains(fig)) {
        ev.preventDefault(); ev.stopPropagation();
        var wrap = fig.closest('[data-unified-fund31]');
        if (wrap && typeof window.openPurposeHistory4819 === 'function') {
          try { window.openPurposeHistory4819(wrap.getAttribute('data-unified-fund31'), travelMonthSel28(), fig.getAttribute('data-tu-history31'), fig.getAttribute('data-tu-period31')); } catch (e) {}
        }
        return;
      }
      if (t.closest('button,a,input,select,textarea,label')) return;
      var head = t.closest('.travel-group-head-28');
      if (head && host.contains(head)) {
        ev.preventDefault();
        toggleTravelGroup28(head.closest('.travel-group-28'));
      }
    });
    host.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      var t = ev.target;
      if (!t || !t.closest) return;
      if (t.closest('button,a,input,select,textarea,label')) return;
      var head = t.closest('.travel-group-head-28');
      if (!head || !host.contains(head)) return;
      ev.preventDefault();
      toggleTravelGroup28(head.closest('.travel-group-28'));
    });
  }

  function renderTravelFundPanel28() {
    var host = document.getElementById('travelFundPanel28');
    if (!host) return;
    refreshTravelTagOptions28();
    var groups = travelGroups28();
    var head = '<div class="travel-panel-head-28">' +
      '<div class="travel-panel-copy-28"><div class="travel-panel-title-28">여행 태그 모아보기</div>' +
      '<div class="subtle">거래에 <b>여행 태그</b>를 달면 여행별로 지출을 모아 보여줘요. 식비·숙박 같은 원래 분류와 예산·잔액은 그대로 유지돼요.</div></div>' +
      '<div class="actions"><button type="button" class="small-btn" onclick="openPurchaseModal()">+ 카드 지출</button>' +
      '<button type="button" class="small-btn" onclick="openCashflowModal(\'expense\')">+ 통장 지출</button></div>' +
    '</div>';
    if (!groups.length) {
      host.innerHTML = head +
        '<div class="travel-empty-28"><b>아직 여행 태그가 붙은 지출이 없어요.</b>' +
        '<div class="subtle">카드 사용·직접 지출을 등록하거나 수정할 때 <b>여행 태그</b>를 적으면 여기에 여행별로 모여요.</div></div>';
      installTravelPanelClicks28();
      return;
    }
    host.innerHTML = head + groups.map(travelGroupHtml28).join('');
    installTravelPanelClicks28();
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
    var panel = document.getElementById('travelFundPanel28');
    if (panel) {
      panel.hidden = purposeSubTab28 !== 'travel';
      if (purposeSubTab28 === 'travel') panel.style.setProperty('display', 'block', 'important');
      else panel.style.setProperty('display', 'none', 'important');
    }
    try { decoratePurposeFundTravelButtons28(); } catch (e) {}
    try { applyPurposeTravelLayout28(); } catch (e) {}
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
    afterRenderPurpose28();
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

  function boot28() { try { applyPurposeSubTab28(); refreshTravelTagOptions28(); watchPurposeFundList28(); afterRenderPurpose28(); } catch (e) {} }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot28);
  else boot28();
  setTimeout(boot28, 800);
  window.addEventListener('load', function () { setTimeout(boot28, 400); });
})();
