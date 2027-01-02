/*! 가계부 스크립트: 29-travel-budget-tabs-category-bulk-20270101 — PR #32
   (A) 자산 > 예산 4탭 완전 분리: 내 생활비 | 목적자금 | 여행자금 | 월별 예산
       · 목적자금 탭 안의 [목적자금 목록 | 여행자금] 하위 탭을 없애고 여행자금을 독립 탭으로 분리
       · 옛 라우팅 ID(travel / travel28 등)는 여행자금 탭으로 연결
       · 기존 여행 목적자금(🤍 신혼여행 등)의 계산·지원금·받을 돈·budgetWriteoffAmount478·금전거래 연동은 그대로
   (B) 새 여행 태그 예산 반영 선택 + 독립 여행 정산
       · 새 여행 이름 입력 시 인라인 선택: '내 예산 차감 반영'(기본, 기존과 100% 동일) / '내 예산 차감 안 함 (나중에 정산)'
       · 설정은 새 선택 키 state.travelMeta[tagName] = { budgetMode:'reflect'|'defer', settlement?, ... } 에만 저장
       · defer 태그 지출은 카드값·통장 잔액·내역·통계(실제 지출)는 그대로, '내 생활비 사용' 예산 계산에서만 정산 전까지 제외
       · 여행자금 탭 카드의 [여행 정산] 모달에서 총 지출·지원금·받을 돈(받을 돈 금전거래 연동)·내 부담금·반영할 달을 저장하면
         그 달 내 생활비 예산에 내 실제 부담금만 더해집니다.
   (C) 분류 일괄 변경 + 분류 삭제 공통 체크박스 목록 팝업
       · 분류 항목 관리에 [분류 일괄 변경] — 대상 거래 N건 + 체크박스 목록(기본 전체 선택) → 선택한 M건만 변경
       · 분류 삭제 시 연결 거래 N>0건이면 같은 체크박스 목록 팝업 → [취소] / [기존 거래 유지하고 분류만 삭제] /
         [선택한 M건 새 분류로 바꾸고 삭제]
   - 기존 계산식·Firebase 경로·저장 키·기존 여행 목적자금 정산은 건드리지 않습니다. travelMeta 는 값이 없으면 기존과 100% 동일합니다.
   (D) 52차 PR #33 — 분류 삭제 시 연결 거래가 0건이면 깔끔한 확인창 한 번만: "'여가' 대분류에 연결된 거래가 0건이에요. 바로 삭제할까요?"
       (문구만 변경, 삭제 동작은 기존 deleteMajorCategory/deleteSubCategory 와 동일)
*/
(function () {
  'use strict';
  if (window.__pr32TravelBudgetCategoryBulk) return;
  window.__pr32TravelBudgetCategoryBulk = true;

  function num32(v) { var n = Number(v || 0); return isFinite(n) ? n : 0; }
  function won32(v) { try { if (typeof window.won === 'function') return window.won(v); } catch (e) {} return num32(v).toLocaleString('ko-KR') + '원'; }
  function esc32(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function trim32(s) { return String(s == null ? '' : s).trim(); }
  function money32(v) {
    try { if (typeof window.parseMoney === 'function') { var x = Number(window.parseMoney(v == null ? '' : v)); if (isFinite(x)) return x; } } catch (e) {}
    var m = String(v == null ? '' : v).replace(/[^0-9.-]/g, '');
    var n = Number(m); return isFinite(n) ? n : 0;
  }
  function pickMonth32() {
    var el = document.getElementById('mainMonth');
    return (el && el.value) || (typeof window.currentMonth === 'function' ? window.currentMonth() : '');
  }
  function fmtMonth32(v) {
    var m = trim32(v);
    if (!/^\d{4}-\d{2}$/.test(m)) return '';
    return m;
  }

  /* ======================================================================
     공통: 여행 메타 (새 선택 키 state.travelMeta)
     ====================================================================== */
  function travelMetaMap32(create) {
    if (!state.travelMeta || typeof state.travelMeta !== 'object' || Array.isArray(state.travelMeta)) {
      if (!create) return {};
      state.travelMeta = {};
    }
    return state.travelMeta;
  }
  function metaOf32(tag) {
    var t = trim32(tag);
    if (!t) return null;
    var map = travelMetaMap32(false);
    var m = map[t];
    return (m && typeof m === 'object' && !Array.isArray(m)) ? m : null;
  }
  function tagIsDefer32(tag) {
    var m = metaOf32(tag);
    return Boolean(m && m.budgetMode === 'defer');
  }
  function settlementOf32(tag) {
    var m = metaOf32(tag);
    var rec = m && m.settlement;
    return (rec && typeof rec === 'object' && !Array.isArray(rec) && /^\d{4}-\d{2}$/.test(String(rec.month || ''))) ? rec : null;
  }
  function ownOf32(rec) {
    if (!rec) return 0;
    return Math.max(0, num32(rec.gross) - num32(rec.support) - num32(rec.refund));
  }
  function isInvestmentRelated32(row) {
    try { if (typeof window.isInvestmentRelated415 === 'function') return Boolean(window.isInvestmentRelated415(row)); } catch (e) {}
    return Boolean(row && (row.investmentExpenseId388 || row.investmentTreatment406 || row.investmentId388));
  }
  function purchaseBudgetForMonth32(p, month) {
    try {
      if (typeof window.purchaseBudgetAmountForMonth414 === 'function') return num32(window.purchaseBudgetAmountForMonth414(p, month));
    } catch (e) {}
    return ((p && p.date || '').slice(0, 7) === month) ? num32(p && p.totalAmount) : 0;
  }

  /* 이 달에 base personalMonthExpense 가 포함하지만, defer 여행이라 빼야 하는 금액 */
  function deferredPersonalTotal32(month) {
    var total = 0, i, p, f;
    var purchases = (state && state.purchases) || [];
    for (i = 0; i < purchases.length; i += 1) {
      p = purchases[i];
      if (!p || !tagIsDefer32(p.travelTag)) continue;
      if ((p.budgetSource || 'personal') !== 'personal') continue;
      if (p.excludeFromExpense388) continue;
      if (isInvestmentRelated32(p)) continue;
      total += purchaseBudgetForMonth32(p, month);
    }
    var flows = (state && state.cashflows) || [];
    for (i = 0; i < flows.length; i += 1) {
      f = flows[i];
      if (!f || f.type !== 'expense' || !tagIsDefer32(f.travelTag)) continue;
      if ((f.budgetSource || 'personal') !== 'personal') continue;
      if (f.excludeFromExpense388) continue;
      if (isInvestmentRelated32(f)) continue;
      if ((f.date || '').slice(0, 7) !== month) continue;
      total += num32(f.amount);
    }
    return total;
  }

  /* 정산을 저장한 달에 내 실제 부담금만 내 생활비 사용으로 되돌리는 금액 */
  function settledOwnForMonth32(month) {
    var total = 0;
    var map = travelMetaMap32(false);
    Object.keys(map).forEach(function (tag) {
      var m = map[tag];
      if (!m || m.budgetMode !== 'defer') return;
      var rec = m.settlement;
      if (!rec || typeof rec !== 'object') return;
      if (String(rec.month || '') !== month) return;
      total += ownOf32(rec);
    });
    return total;
  }

  /* 이 여행 태그(내 생활비 결제)의 총 지출 */
  function tagGross32(tag) {
    var t = trim32(tag), total = 0, i, p, f;
    if (!t) return 0;
    var purchases = (state && state.purchases) || [];
    for (i = 0; i < purchases.length; i += 1) {
      p = purchases[i];
      if (!p || trim32(p.travelTag) !== t) continue;
      if ((p.budgetSource || 'personal') !== 'personal') continue;
      if (p.excludeFromExpense388) continue;
      if (isInvestmentRelated32(p)) continue;
      total += num32(p.totalAmount);
    }
    var flows = (state && state.cashflows) || [];
    for (i = 0; i < flows.length; i += 1) {
      f = flows[i];
      if (!f || f.type !== 'expense' || trim32(f.travelTag) !== t) continue;
      if ((f.budgetSource || 'personal') !== 'personal') continue;
      if (f.excludeFromExpense388) continue;
      if (isInvestmentRelated32(f)) continue;
      total += num32(f.amount);
    }
    return Math.round(total);
  }

  /* ── 계산 연결: personalMonthExpense / budgetUsageRows412 (최외곽 래퍼) ── */
  if (typeof window.personalMonthExpense === 'function') {
    var personalMonthExpenseBefore32 = window.personalMonthExpense;
    window.personalMonthExpense = function (month) {
      var base = num32(personalMonthExpenseBefore32.apply(this, arguments));
      if (!state || !state.travelMeta) return base;
      return base - deferredPersonalTotal32(month) + settledOwnForMonth32(month);
    };
    personalMonthExpense = window.personalMonthExpense;
  }

  function isDeferredUsageRow32(row) {
    var raw = (row && row.raw) || null;
    if (!raw) return false;
    if (raw.travelSettle32) return false;
    var tag = trim32(raw.travelTag);
    if (!tag || !tagIsDefer32(tag)) return false;
    if ((raw.budgetSource || 'personal') !== 'personal') return false;
    if (raw.kind === 'purchase' || raw.kind === 'cashflow' || raw.kind === 'expense') return true;
    // 카드/통장 원본 거래면 kind 값과 무관하게 raw 자체로 판별합니다.
    if (raw.merchant !== undefined || raw.totalAmount !== undefined) return true;
    if (raw.description !== undefined && (raw.type === 'expense' || raw.accountId !== undefined)) return true;
    return Boolean(row.kind === 'card' || row.kind === 'account' || row.kind === 'cashflow');
  }

  function settlementUsageRows32(month) {
    var out = [];
    var map = travelMetaMap32(false);
    Object.keys(map).forEach(function (tag) {
      var m = map[tag];
      if (!m || m.budgetMode !== 'defer') return;
      var rec = m.settlement;
      if (!rec || typeof rec !== 'object') return;
      if (String(rec.month || '') !== month) return;
      var own = ownOf32(rec);
      if (!own) return;
      out.push({
        kind: 'travelSettle32',
        id: 'travelSettle32:' + tag,
        date: month + '-01',
        title: tag + ' 여행 정산 · 내 부담금',
        amount: own,
        budgetImpact412: own,
        sourceId: '',
        sourceName: '여행 정산',
        sourceColor: '#3182f6',
        majorId: '', subId: '', major: '여행 정산', sub: tag,
        memo: '여행 정산 내 실제 부담금을 ' + month + ' 내 생활비 예산에 반영',
        raw: { budgetSource: 'personal', travelSettle32: true, travelTag: tag, settlementMonth: month }
      });
    });
    return out;
  }

  if (typeof window.budgetUsageRows412 === 'function') {
    var budgetUsageRowsBefore32 = window.budgetUsageRows412;
    window.budgetUsageRows412 = function (month, type) {
      var rows = budgetUsageRowsBefore32.apply(this, arguments) || [];
      if (type !== 'personal' || !state || !state.travelMeta) return rows;
      var out = rows.filter(function (r) { return !isDeferredUsageRow32(r); });
      var extra = settlementUsageRows32(month);
      if (!extra.length) return out;
      out = out.concat(extra);
      out.sort(function (a, b) { return String((b && b.date) || '').localeCompare(String((a && a.date) || '')); });
      return out;
    };
    budgetUsageRows412 = window.budgetUsageRows412;
  }

  /* ======================================================================
     (A) 자산 > 예산 4탭 완전 분리
     ====================================================================== */
  function ensureTravelPurposeSection32() {
    var section = document.getElementById('travelPurposeSection28');
    if (section) return section;
    var list = document.getElementById('purposeFundList');
    if (!list || !list.parentNode) return null;
    var home = document.getElementById('purposeListHome28');
    if (!home) return null;
    var parent = home.parentNode || list.parentNode;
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
    return section;
  }

  function initBudgetTabs32() {
    var subtabs = document.querySelector('#budget .subtabs');
    if (!subtabs) return;
    var purposePanel = document.getElementById('budgetPurposePanel');
    // 1) 목적자금 안의 하위 [목적자금 목록 | 여행자금] 탭 제거 (여행자금은 독립 탭으로)
    var psub = document.querySelector('#budget .purpose-subtabs-28');
    if (psub && psub.parentNode) psub.parentNode.removeChild(psub);

    // 2) 여행자금 탭 버튼 (목적자금 다음, 월별 예산 앞)
    var travelBtn = document.getElementById('budgetTravelTabBtn32');
    if (!travelBtn) {
      travelBtn = document.createElement('button');
      travelBtn.type = 'button';
      travelBtn.className = 'subtab';
      travelBtn.id = 'budgetTravelTabBtn32';
      travelBtn.setAttribute('data-budget-tab', 'travel');
      travelBtn.setAttribute('role', 'tab');
      travelBtn.setAttribute('aria-selected', 'false');
      travelBtn.textContent = '여행자금';
      travelBtn.addEventListener('click', function () { try { window.switchBudgetTab('travel'); } catch (e) {} });
      var historyBtn = subtabs.querySelector('[data-budget-tab=\"history\"]');
      var purposeBtn = subtabs.querySelector('[data-budget-tab=\"purpose\"]');
      if (historyBtn) subtabs.insertBefore(travelBtn, historyBtn);
      else if (purposeBtn) purposeBtn.insertAdjacentElement('afterend', travelBtn);
      else subtabs.appendChild(travelBtn);
    }

    // 3) 여행자금 패널
    var travelPanel = document.getElementById('budgetTravelPanel');
    if (!travelPanel) {
      travelPanel = document.createElement('div');
      travelPanel.id = 'budgetTravelPanel';
      travelPanel.className = 'budget-subpanel';
      travelPanel.innerHTML =
        '<div class="section-head budget-travel-head-32"><div><h2>여행자금</h2>' +
        '<div class="subtle" style="margin-top:5px">여행 태그별 지출과 여행 목적자금의 정산·지원금·받을 돈을 한 곳에서 관리합니다.</div></div>' +
        '<div class="actions"><button class="small-btn primary" type="button" id="budgetTravelAddFund32">+ 목적자금</button></div></div>' +
        '<div id="travelPanelMount32"></div>';
      if (purposePanel && purposePanel.parentNode) purposePanel.insertAdjacentElement('afterend', travelPanel);
      else subtabs.insertAdjacentElement('afterend', travelPanel);
      var addBtn = document.getElementById('budgetTravelAddFund32');
      if (addBtn) addBtn.addEventListener('click', function () { try { if (typeof window.openPurposeFundModal === 'function') window.openPurposeFundModal(); } catch (e) {} });
    }
    var mount = document.getElementById('travelPanelMount32');
    if (mount) {
      var section = ensureTravelPurposeSection32();
      if (section && section.parentNode !== mount) mount.appendChild(section);
      var travelPanel28 = document.getElementById('travelFundPanel28');
      if (travelPanel28 && travelPanel28.parentNode !== mount) mount.appendChild(travelPanel28);
    }
    try { decorateTravelCards32(); } catch (e) {}
  }

  /* 옛 라우팅·호환 탭 ID → 여행자금 탭 */
  var TRAVEL_ALIAS_32 = { travel: 'travel', travel28: 'travel', travelfund: 'travel', 'travel-fund': 'travel', 'purpose-travel': 'travel' };
  var switchBudgetTabBefore32 = window.switchBudgetTab;
  if (typeof switchBudgetTabBefore32 === 'function') {
    window.switchBudgetTab = function (id) {
      try { initBudgetTabs32(); } catch (e) {}
      var key = String(id == null ? '' : id);
      var mapped = TRAVEL_ALIAS_32[key] || key;
      if (mapped === 'travel') {
        // js/27 이 'travel' 을 목적자금 + 여행자금 하위탭으로 처리하므로 그대로 호출한 뒤 활성 탭만 여행자금으로 맞춥니다.
        var out = switchBudgetTabBefore32.call(this, 'travel');
        try {
          var tabs = document.querySelectorAll('#budget [data-budget-tab]');
          Array.prototype.slice.call(tabs).forEach(function (b) {
            var on = b.getAttribute('data-budget-tab') === 'travel';
            b.classList.toggle('active', on);
            if (b.getAttribute('role') === 'tab') b.setAttribute('aria-selected', on ? 'true' : 'false');
          });
          ['budgetPersonalPanel', 'budgetPurposePanel', 'budgetHistoryPanel402'].forEach(function (pid) {
            var el = document.getElementById(pid); if (el) el.classList.remove('active');
          });
          var tp = document.getElementById('budgetTravelPanel'); if (tp) tp.classList.add('active');
        } catch (e) {}
        try { decorateTravelCards32(); } catch (e) {}
        return out;
      }
      // 여행자금 탭을 떠날 때는 목적자금 목록을 제자리(목적자금 탭)로 돌려놓습니다.
      if (mapped !== 'travel' && typeof window.switchPurposeSubTab28 === 'function') {
        try { window.switchPurposeSubTab28('list'); } catch (e) {}
      }
      var res = switchBudgetTabBefore32.apply(this, arguments);
      try {
        var travelPanel = document.getElementById('budgetTravelPanel'); if (travelPanel) travelPanel.classList.remove('active');
      } catch (e) {}
      return res;
    };
  }

  var switchPurposeSubTabBefore32 = window.switchPurposeSubTab28;
  if (typeof switchPurposeSubTabBefore32 === 'function') {
    window.switchPurposeSubTab28 = function () {
      var out = switchPurposeSubTabBefore32.apply(this, arguments);
      try { decorateTravelCards32(); } catch (e) {}
      return out;
    };
  }

  /* ======================================================================
     (B) 새 여행 태그 예산 반영 선택 — 입력칸 아래 인라인 라디오
     ====================================================================== */
  function existingTravelTags32() {
    var seen = {};
    (state.purchases || []).forEach(function (p) { var t = trim32(p && p.travelTag); if (t) seen[t] = true; });
    (state.cashflows || []).forEach(function (f) { if (f && f.type === 'expense') { var t = trim32(f.travelTag); if (t) seen[t] = true; } });
    (state.purposeFunds || []).forEach(function (f) { if (f && f.active !== false && String(f.name || '').indexOf('여행') >= 0) { var t = trim32(f.name); if (t) seen[t] = true; } });
    var map = travelMetaMap32(false);
    Object.keys(map).forEach(function (t) { if (trim32(t)) seen[trim32(t)] = true; });
    return seen;
  }
  function kindIds32(kind) {
    return kind === 'purchase'
      ? { input: 'purchaseTravelTag', radio: 'purchaseTravelMode32', wrap: null }
      : { input: 'cashflowTravelTag', radio: 'cashflowTravelMode32', wrap: 'cashflowTravelTagWrap28' };
  }
  function ensureChoiceBox32(kind) {
    var ids = kindIds32(kind);
    var input = document.getElementById(ids.input);
    if (!input) return null;
    var host = input.closest('.travel-tag-field-28') || input.parentNode;
    if (!host) return null;
    var box = host.querySelector('.travel-budget-choice-32');
    if (!box) {
      box = document.createElement('div');
      box.className = 'travel-budget-choice-32';
      box.setAttribute('data-travel-choice32', kind);
      box.hidden = true;
      box.style.display = 'none';
      box.innerHTML =
        '<div class="tbc-title32">새 여행 <b class="tbc-tag32"></b>의 지출을 내 생활비 예산에 어떻게 반영할까요?</div>' +
        '<div class="tbc-options32">' +
          '<label class="tbc-option32"><input type="radio" name="' + ids.radio + '" value="reflect" checked>' +
            '<span><b>내 예산 차감 반영</b><small>지출한 달의 내 생활비 예산에서 바로 차감해요 (기본)</small></span></label>' +
          '<label class="tbc-option32"><input type="radio" name="' + ids.radio + '" value="defer">' +
            '<span><b>내 예산 차감 안 함 (나중에 정산)</b><small>정산 전까지 내 생활비 예산에서 빼고, 여행자금 탭에서 정산할 때 내 부담금만 반영해요</small></span></label>' +
        '</div>';
      var hint = host.querySelector('.hint');
      if (hint && hint.parentNode === host) host.insertBefore(box, hint); else host.appendChild(box);
      input.addEventListener('input', function () { try { syncChoiceBox32(kind); } catch (e) {} });
      box.addEventListener('change', function () { try { syncChoiceBox32(kind); } catch (e) {} });
    }
    return box;
  }
  function choiceVisible32(kind) {
    var ids = kindIds32(kind);
    var input = document.getElementById(ids.input);
    var tag = trim32(input && input.value);
    if (!tag) return false;
    if (kind === 'cashflow') {
      var ty = document.getElementById('cashflowType');
      if (!ty || ty.value !== 'expense') return false;
      var wrap = document.getElementById(ids.wrap);
      if (wrap && wrap.style.display === 'none') return false;
    }
    return !existingTravelTags32()[tag];
  }
  function syncChoiceBox32(kind) {
    var box = ensureChoiceBox32(kind);
    if (!box) return;
    var visible = choiceVisible32(kind);
    box.hidden = !visible;
    box.style.display = visible ? '' : 'none';
    if (visible) {
      var input = document.getElementById(kindIds32(kind).input);
      var t = box.querySelector('.tbc-tag32');
      if (t) t.textContent = '「' + trim32(input && input.value) + '」';
    }
  }
  function resetChoiceRadio32(kind) {
    var ids = kindIds32(kind);
    var radios = document.querySelectorAll('input[name=\"' + ids.radio + '\"]');
    Array.prototype.slice.call(radios).forEach(function (r) { r.checked = r.value === 'reflect'; });
  }
  function chosenMode32(kind) {
    var ids = kindIds32(kind);
    var checked = document.querySelector('input[name=\"' + ids.radio + '\"]:checked');
    return checked && checked.value === 'defer' ? 'defer' : 'reflect';
  }

  ['openPurchaseModal', 'editPurchase', 'openCashflowModal', 'editCashflow'].forEach(function (fnName) {
    var prev = window[fnName];
    if (typeof prev !== 'function') return;
    window[fnName] = function () {
      var out = prev.apply(this, arguments);
      try {
        var kind = fnName.indexOf('Purchase') >= 0 ? 'purchase' : 'cashflow';
        resetChoiceRadio32(kind);
        syncChoiceBox32(kind);
        setTimeout(function () { try { syncChoiceBox32(kind); } catch (e) {} }, 0);
      } catch (e) {}
      return out;
    };
  });

  var cashflowTypeEl32 = document.getElementById('cashflowType');
  if (cashflowTypeEl32) {
    cashflowTypeEl32.addEventListener('change', function () { try { syncChoiceBox32('cashflow'); } catch (e) {} });
  }

  /* 저장: 실제 저장은 기존 로직(01-core + js/27 applyPendingTravel28 → saveState)이 하고,
     여기서는 새 여행 이름일 때 선택한 예산 설정을 state.travelMeta 에 먼저 적어 둡니다.
     → js/27 의 같은 저장(saveState)에 함께 실려 한 번에 저장됩니다. */
  document.addEventListener('submit', function (ev) {
    var fid = ev.target && ev.target.id;
    if (fid !== 'purchaseForm' && fid !== 'cashflowForm') return;
    var kind = fid === 'purchaseForm' ? 'purchase' : 'cashflow';
    try {
      if (kind === 'cashflow') {
        var ty = document.getElementById('cashflowType');
        if (!ty || ty.value !== 'expense') return;
      }
      var ids = kindIds32(kind);
      var input = document.getElementById(ids.input);
      var tag = trim32(input && input.value);
      if (!tag) return;
      if (existingTravelTags32()[tag]) return; // 기존 태그는 기존 설정 그대로
      var mode = chosenMode32(kind);
      var map = travelMetaMap32(true);
      var cur = (map[tag] && typeof map[tag] === 'object' && !Array.isArray(map[tag])) ? map[tag] : {};
      cur.budgetMode = mode === 'defer' ? 'defer' : 'reflect';
      map[tag] = cur;
    } catch (e) { console.warn('PR32 여행 예산 설정 저장 실패', e); }
  }, false);

  /* 여행 태그 이름 변경 시 travelMeta 도 같이 이동 (js/27 renameTravelTag28 래핑) */
  var renameTravelTagBefore32 = window.renameTravelTag28;
  if (typeof renameTravelTagBefore32 === 'function') {
    window.renameTravelTag28 = function (oldTag) {
      var oldName = trim32(oldTag);
      var captured = null;
      var origPrompt = window.prompt;
      window.prompt = function () { var v = origPrompt.apply(window, arguments); captured = v; return v; };
      var changed = 0;
      try { changed = renameTravelTagBefore32.apply(this, arguments); }
      finally { window.prompt = origPrompt; }
      try {
        var newName = trim32(captured);
        if (changed > 0 && oldName && newName && newName !== oldName) {
          var map = travelMetaMap32(false);
          if (map[oldName]) {
            if (!map[newName]) map[newName] = map[oldName];
            delete map[oldName];
            if (typeof window.saveState === 'function') window.saveState();
          }
        }
      } catch (e) {}
      return changed;
    };
  }

  /* ======================================================================
     (B-2) 여행자금 카드 [여행 정산] 버튼 + 독립 정산 모달
     ====================================================================== */
  function debtById32(id) {
    if (!id) return null;
    var list = (state && state.debts) || [];
    for (var i = 0; i < list.length; i += 1) if (list[i] && list[i].id === id) return list[i];
    return null;
  }
  function debtProcessed32(debt) {
    if (!debt) return 0;
    var paid = (debt.payments || []).reduce(function (s, p) { return s + Math.max(0, num32(p && p.amount)); }, 0);
    return paid + Math.max(0, num32(debt.waivedAmount));
  }
  function debtRemaining32(debt) {
    if (!debt) return 0;
    if (typeof window.debtRemaining === 'function') { try { return Math.max(0, num32(window.debtRemaining(debt))); } catch (e) {} }
    return Math.max(0, num32(debt.amount) - debtProcessed32(debt));
  }

  function ensureSettleModal32() {
    if (document.getElementById('travelSettleModal32')) return;
    var d = document.createElement('dialog');
    d.id = 'travelSettleModal32';
    d.innerHTML =
      '<form class="modal travel-settle-modal-32" id="travelSettleForm32" novalidate>' +
        '<div class="modal-head"><h2 id="travelSettleTitle32">여행 정산</h2>' +
          '<button class="icon-btn" type="button" onclick="closeDialog(\'travelSettleModal32\')">×</button></div>' +
        '<input type="hidden" id="travelSettleTag32"/>' +
        '<div class="form-grid">' +
          '<div class="full"><div class="hint" id="travelSettleDesc32"></div></div>' +
          '<div><label>총 여행 지출</label><div class="tsv-readonly32" id="travelSettleGross32">0원</div></div>' +
          '<div><label>반영할 달</label><input type="month" id="travelSettleMonth32" required/></div>' +
          '<div><label>받은 지원금 (선택)</label><input class="money-input" id="travelSettleSupport32" type="text" inputmode="numeric" placeholder="0"/></div>' +
          '<div><label>받을 돈 (선택)</label><input class="money-input" id="travelSettleRefund32" type="text" inputmode="numeric" placeholder="0"/></div>' +
          '<div><label>받을 사람</label><input id="travelSettlePerson32" type="text" value="일행" placeholder="예: 남편, 일행"/></div>' +
          '<div><label>내 실제 부담금</label><div class="tsv-readonly32 tsv-own32" id="travelSettleOwn32">0원</div></div>' +
          '<div class="full travel-preview-4813" id="travelSettlePreview32"></div>' +
          '<div class="full travel-hint-4813">정산 전에는 이 여행 지출이 내 생활비 예산에서 빠져 있어요. 저장하면 <b>반영할 달</b>의 내 생활비 예산에 <b>내 실제 부담금</b>만 더해져요. 받을 돈은 기존 금전거래(받을 돈)에 연결되고 입금은 그곳에서 처리해요.</div>' +
        '</div>' +
        '<div class="form-actions">' +
          '<button class="small-btn danger" id="travelSettleRemove32" type="button" hidden>정산 삭제</button>' +
          '<button class="ghost-btn" type="button" onclick="closeDialog(\'travelSettleModal32\')">취소</button>' +
          '<button class="primary-btn" type="button" id="travelSettleSubmit32">정산 저장</button>' +
        '</div>' +
      '</form>';
    document.body.appendChild(d);
    ['travelSettleMonth32', 'travelSettleSupport32', 'travelSettleRefund32', 'travelSettlePerson32'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener(id === 'travelSettleMonth32' || id === 'travelSettlePerson32' ? 'change' : 'input', function () { try { previewSettle32(); } catch (e) {} });
    });
    document.getElementById('travelSettleSubmit32').addEventListener('click', function () { try { submitSettle32(); } catch (e) { console.warn('여행 정산 저장 실패', e); } });
    document.getElementById('travelSettleRemove32').addEventListener('click', function () { try { removeSettle32(); } catch (e) { console.warn('여행 정산 삭제 실패', e); } });
    document.getElementById('travelSettleForm32').addEventListener('submit', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      try { submitSettle32(); } catch (e) { console.warn('여행 정산 저장 실패', e); }
    }, false);
  }

  function settleModalValues32() {
    var tag = trim32((document.getElementById('travelSettleTag32') || {}).value);
    var gross = tagGross32(tag);
    var support = Math.max(0, money32((document.getElementById('travelSettleSupport32') || {}).value));
    var refund = Math.max(0, money32((document.getElementById('travelSettleRefund32') || {}).value));
    var month = fmtMonth32((document.getElementById('travelSettleMonth32') || {}).value) || pickMonth32();
    var person = trim32((document.getElementById('travelSettlePerson32') || {}).value) || '일행';
    var own = Math.max(0, gross - support - refund);
    return { tag: tag, gross: gross, support: support, refund: refund, month: month, person: person, own: own };
  }

  function previewSettle32() {
    var v = settleModalValues32();
    var prior = settlementOf32(v.tag);
    var oldDebt = prior && prior.debtId ? debtById32(prior.debtId) : null;
    var alreadyPaid = debtProcessed32(oldDebt);
    var warn = '';
    if (v.support + v.refund > v.gross) warn = '<div class="tsv-warn32">지원금과 받을 돈의 합계가 총 지출을 초과할 수 없어요.</div>';
    else if (v.refund < alreadyPaid) warn = '<div class="tsv-warn32">이미 입금 처리한 ' + won32(alreadyPaid) + '보다 받을 돈을 작게 수정할 수 없어요.</div>';
    var changed = prior && num32(prior.gross) !== v.gross
      ? '<div class="travel-hint-4813">정산 저장 이후 지출이 바뀌었어요. 저장하면 현재 금액 ' + won32(v.gross) + '(으)로 다시 반영돼요.</div>'
      : '';
    var el = document.getElementById('travelSettleGross32');
    if (el) el.textContent = won32(v.gross);
    var el2 = document.getElementById('travelSettleOwn32');
    if (el2) el2.textContent = won32(v.own);
    var pv = document.getElementById('travelSettlePreview32');
    if (pv) {
      pv.innerHTML =
        '총 여행 지출 <strong>' + won32(v.gross) + '</strong> − 받은 지원금 <strong>' + won32(v.support) + '</strong> − 받을 돈 <strong>' + won32(v.refund) + '</strong><br>' +
        '내 실제 부담금 <strong>' + won32(v.own) + '</strong> → <strong>' + esc32(v.month) + '</strong> 내 생활비 사용에 반영' +
        warn + changed;
    }
  }

  function openTravelSettle32(tag) {
    ensureSettleModal32();
    try { neutralizeCompactModal32(); } catch (e) {}
    var t = trim32(tag);
    var meta = metaOf32(t);
    if (!meta || meta.budgetMode !== 'defer') return;
    var rec = settlementOf32(t);
    var gross = tagGross32(t);
    var month = rec ? rec.month : pickMonth32();
    var setVal = function (id, val) { var el = document.getElementById(id); if (el) el.value = val; };
    setVal('travelSettleTag32', t);
    var title = document.getElementById('travelSettleTitle32');
    if (title) title.textContent = t + ' 여행 정산';
    var desc = document.getElementById('travelSettleDesc32');
    if (desc) desc.textContent = rec
      ? '저장된 정산이 있어요. 금액을 고치고 다시 저장하거나 정산을 삭제할 수 있어요.'
      : '이 여행 태그에 붙은 내 생활비 결제 금액을 자동으로 모아 정산합니다.';
    setVal('travelSettleMonth32', month || '');
    setVal('travelSettleSupport32', rec ? (num32(rec.support) ? String(num32(rec.support)) : '') : '');
    setVal('travelSettleRefund32', rec ? (num32(rec.refund) ? String(num32(rec.refund)) : '') : '');
    setVal('travelSettlePerson32', rec ? (rec.person || '일행') : '일행');
    var rm = document.getElementById('travelSettleRemove32');
    if (rm) rm.hidden = !rec;
    previewSettle32();
    try { if (typeof window.installMoneyInputs === 'function') window.installMoneyInputs(); } catch (e) {}
    try { if (typeof window.openDialog === 'function') window.openDialog('travelSettleModal32'); } catch (e) {}
  }
  window.openTravelSettle32 = openTravelSettle32;

  function submitSettle32() {
    var v = settleModalValues32();
    var meta = metaOf32(v.tag);
    if (!meta || meta.budgetMode !== 'defer') { window.alert('새 여행 태그 설정을 찾을 수 없어요.'); return; }
    if (!/^\d{4}-\d{2}$/.test(v.month)) { window.alert('반영할 달을 확인해주세요.'); return; }
    var liveGross = tagGross32(v.tag);
    if (liveGross <= 0) { window.alert('먼저 이 여행에 지출을 입력해주세요.'); return; }
    var rawSupport = money32(document.getElementById('travelSettleSupport32').value);
    var rawRefund = money32(document.getElementById('travelSettleRefund32').value);
    if (!isFinite(rawSupport) || rawSupport < 0) { window.alert('받은 지원금은 0원 이상으로 입력해주세요.'); return; }
    if (!isFinite(rawRefund) || rawRefund < 0) { window.alert('받을 돈은 0원 이상으로 입력해주세요.'); return; }
    if (rawRefund > liveGross) { window.alert('받을 돈은 총 여행 지출 이하로 입력해주세요.'); return; }
    if (rawSupport + rawRefund > liveGross) { window.alert('지원금과 받을 돈의 합계가 총 여행 지출보다 많아요. 입력금액을 확인해주세요.'); return; }
    var prior = settlementOf32(v.tag);
    var priorDebt = prior && prior.debtId ? debtById32(prior.debtId) : null;
    var alreadyPaid = debtProcessed32(priorDebt);
    if (rawRefund < alreadyPaid) { window.alert('이미 입금 처리한 금액 ' + won32(alreadyPaid) + '보다 받을 돈을 작게 수정할 수 없어요.'); return; }
    if (prior && prior.debtId && !priorDebt && num32(prior.refund) > 0 && !window.confirm('기존에 연결된 받을 돈 기록이 보이지 않아요. 새 정산을 저장하면서 받을 돈을 다시 만들까요?')) return;
    var debtId = '';
    if (rawRefund > 0) {
      debtId = priorDebt ? priorDebt.id : (typeof window.uid === 'function' ? window.uid('debt') : 'debt-' + Date.now());
      var base = priorDebt || { id: debtId, type: 'receivable', payments: [], waivedAmount: 0, closedReason: '', sourceCashflowId: '', date: v.month + '-01' };
      var updated = Object.assign({}, base, {
        person: v.person,
        title: v.tag + ' 여행 정산',
        amount: rawRefund,
        originalAmount: Math.max(num32(base.originalAmount), rawRefund),
        memo: '여행 태그 정산 · 입금은 받을 돈에서 처리',
        date: base.date || (v.month + '-01')
      });
      state.debts = priorDebt
        ? (state.debts || []).map(function (d) { return d.id === priorDebt.id ? updated : d; })
        : (state.debts || []).concat([updated]);
    } else if (priorDebt && alreadyPaid === 0) {
      state.debts = (state.debts || []).filter(function (d) { return d.id !== priorDebt.id; });
    }
    meta.settlement = {
      month: v.month,
      gross: liveGross,
      support: rawSupport,
      refund: rawRefund,
      person: v.person,
      debtId: debtId
    };
    try { if (typeof window.closeDialog === 'function') window.closeDialog('travelSettleModal32'); } catch (e) {}
    if (typeof window.saveState === 'function') window.saveState();
    try { decorateTravelCards32(); } catch (e) {}
  }

  function removeSettle32() {
    var tag = trim32((document.getElementById('travelSettleTag32') || {}).value);
    var meta = metaOf32(tag);
    var rec = meta && meta.settlement;
    if (!rec) return;
    var debt = rec.debtId ? debtById32(rec.debtId) : null;
    if (debt && debtProcessed32(debt) > 0) { window.alert('이미 정산금을 입금 처리했어요. 입금 기록을 먼저 확인한 뒤 정산을 삭제해주세요.'); return; }
    if (!window.confirm('이 여행 정산만 삭제할까요? 카드·통장 지출과 여행 태그는 그대로 유지되고, 연결된 미수령 받을 돈만 정리돼요.')) return;
    if (debt) state.debts = (state.debts || []).filter(function (d) { return d.id !== debt.id; });
    delete meta.settlement;
    var map = travelMetaMap32(false);
    if (map[tag] && !map[tag].settlement && map[tag].budgetMode !== 'defer') delete map[tag];
    try { if (typeof window.closeDialog === 'function') window.closeDialog('travelSettleModal32'); } catch (e) {}
    if (typeof window.saveState === 'function') window.saveState();
    try { decorateTravelCards32(); } catch (e) {}
  }

  function deferStatusHtml32(tag) {
    var rec = settlementOf32(tag);
    var gross = tagGross32(tag);
    if (!rec) {
      return '<span class="tds-chip32">정산 전</span> 이 여행 지출 <b>' + won32(gross) + '</b>은 지금 내 생활비 예산에서 빠져 있어요. <b>여행 정산</b>을 저장하면 내 부담금만 반영돼요.';
    }
    var own = ownOf32(rec);
    var debt = rec.debtId ? debtById32(rec.debtId) : null;
    var due = debt ? debtRemaining32(debt) : 0;
    var text = '<span class="tds-chip32 tds-done32">정산 완료</span> <b>' + esc32(rec.month) + '</b> 내 생활비 예산에 내 부담금 <b>' + won32(own) + '</b> 반영';
    if (num32(rec.support) > 0) text += ' · 지원금 ' + won32(rec.support);
    if (num32(rec.refund) > 0) text += ' · 받을 돈 ' + won32(rec.refund) + (debt ? (due > 0 ? ' (미입금 ' + won32(due) + ')' : ' (입금 완료)') : '');
    if (num32(rec.gross) !== gross) text += '<br><span class="tds-changed32">정산 이후 지출이 바뀌었어요. [여행 정산 수정]에서 다시 저장해주세요.</span>';
    return text;
  }

  function decorateTravelCards32() {
    var host = document.getElementById('travelFundPanel28');
    if (!host) return;
    var cards = host.querySelectorAll('.travel-group-28[data-travel-tag28], [data-travel-tag28]');
    Array.prototype.slice.call(cards).forEach(function (card) {
      if (!card.classList || !card.classList.contains('travel-group-28')) return;
      var tag = trim32(card.getAttribute('data-travel-tag28'));
      var meta = metaOf32(tag);
      var isDefer = Boolean(meta && meta.budgetMode === 'defer');
      var btn = card.querySelector('[data-travel-settle32]');
      var badge = card.querySelector('.travel-defer-badge-32');
      var status = card.querySelector('.travel-defer-status-32');
      if (!isDefer) {
        if (btn && btn.parentNode) btn.parentNode.removeChild(btn);
        if (badge && badge.parentNode) badge.parentNode.removeChild(badge);
        if (status && status.parentNode) status.parentNode.removeChild(status);
        return;
      }
      var rec = settlementOf32(tag);
      var title = card.querySelector('.travel-group-title-28');
      if (title) {
        if (!badge) {
          badge = document.createElement('span');
          badge.className = 'badge fixed travel-defer-badge-32';
          badge.textContent = '예산 차감 안 함';
          var renameBtn = title.querySelector('.travel-group-rename-28');
          if (renameBtn) title.insertBefore(badge, renameBtn); else title.appendChild(badge);
        }
        if (!btn) {
          btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'small-btn travel-settle-btn-32';
          btn.setAttribute('data-travel-settle32', tag);
          btn.addEventListener('click', function (ev) {
            try { ev.preventDefault(); ev.stopPropagation(); } catch (e) {}
            try { openTravelSettle32(tag); } catch (e) { console.warn('여행 정산 열기 실패', e); }
          });
          var renameBtn2 = title.querySelector('.travel-group-rename-28');
          if (renameBtn2 && renameBtn2.parentNode === title) renameBtn2.insertAdjacentElement('afterend', btn); else title.appendChild(btn);
        }
        var label = rec ? '여행 정산 수정' : '여행 정산';
        if (btn.textContent !== label) btn.textContent = label;
      }
      if (!status) {
        status = document.createElement('div');
        status.className = 'travel-defer-status-32';
        var body = card.querySelector('.travel-group-body-28');
        if (body) body.insertBefore(status, body.firstChild); else card.appendChild(status);
      }
      var html = deferStatusHtml32(tag);
      if (status.getAttribute('data-html32') !== html) {
        status.setAttribute('data-html32', html);
        status.innerHTML = html;
      }
    });
  }

  var travelPanelObserver32 = null;
  function watchTravelPanel32() {
    if (travelPanelObserver32 || !window.MutationObserver) return;
    var host = document.getElementById('travelFundPanel28');
    if (!host) return;
    var queued = false;
    travelPanelObserver32 = new MutationObserver(function () {
      if (queued) return;
      queued = true;
      setTimeout(function () { queued = false; try { decorateTravelCards32(); } catch (e) {} }, 0);
    });
    travelPanelObserver32.observe(host, { childList: true, subtree: false });
  }

  /* ======================================================================
     (C) 분류 일괄 변경 + 분류 삭제 공통 체크박스 목록 팝업
     ====================================================================== */
  function categoriesOfType32(type) {
    return ((state && state.categories) || []).filter(function (c) { return c && c.type === type; });
  }
  function majorById32(id) {
    return ((state && state.categories) || []).find(function (c) { return c && c.id === id; }) || null;
  }
  function subById32(major, id) {
    return (major && Array.isArray(major.children) ? major.children : []).find(function (s) { return s && s.id === id; }) || null;
  }
  function catPath32(major, sub) {
    return [major ? major.name : '', sub ? sub.name : ''].filter(Boolean).join(' › ');
  }
  function findOrMakeSub32(major, name) {
    var nm = trim32(name);
    if (!major || !nm) return null;
    if (!Array.isArray(major.children)) major.children = [];
    var found = major.children.find(function (s) { return s && trim32(s.name) === nm; });
    if (found) return found;
    var sub = { id: (typeof window.uid === 'function' ? window.uid('sub') : 'sub-' + Date.now()), name: nm };
    major.children.push(sub);
    return sub;
  }

  /* 분류가 설정된 모든 거래(카드 지출·통장 지출/수입·예정소득·고정지출/고정수입) */
  function categoryRows32(type, majorId, subId) {
    var out = [];
    if (!majorId) return out;
    (state.purchases || []).forEach(function (p) {
      if (!p || type !== 'expense') return;
      if (p.majorCategoryId !== majorId) return;
      if (subId && p.subCategoryId !== subId) return;
      out.push({
        key: 'purchase|' + p.id, kind: 'purchase', id: p.id, date: p.date || '', title: p.merchant || '카드 사용',
        amount: num32(p.totalAmount), badge: '카드 지출', raw: p
      });
    });
    (state.cashflows || []).forEach(function (f) {
      if (!f) return;
      var isIncome = f.type === 'income' || f.type === 'planned_income';
      if (!isIncome && f.type !== 'expense') return;
      var ftype = isIncome ? 'income' : 'expense';
      if (ftype !== type) return;
      if (f.majorCategoryId !== majorId) return;
      if (subId && f.subCategoryId !== subId) return;
      var badge = f.type === 'planned_income' ? '예정소득' : (isIncome ? '통장 수입' : '통장 지출');
      out.push({
        key: 'cashflow|' + f.id, kind: f.type === 'planned_income' ? 'planned' : 'cashflow', id: f.id,
        date: f.date || '', title: f.description || (isIncome ? '통장 수입' : '통장 지출'),
        amount: num32(f.amount), badge: badge, raw: f
      });
    });
    (state.recurringItems || []).forEach(function (r) {
      if (!r) return;
      if (r.majorCategoryId !== majorId) return;
      if (subId && r.subCategoryId !== subId) return;
      out.push({
        key: 'recurring|' + r.id, kind: 'recurring', id: r.id,
        date: (r.startMonth || '') + (r.endMonth ? '~' + r.endMonth : '~'),
        title: r.description || '고정항목', amount: num32(r.amount),
        badge: r.type === 'income' ? '고정수입' : (r.type === 'savings' ? '고정저축' : '고정지출'), raw: r
      });
    });
    out.sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
    return out;
  }
  function assignCategoryToRaw32(raw, major, sub) {
    if (!raw || !major) return;
    raw.majorCategoryId = major.id;
    raw.subCategoryId = sub ? sub.id : '';
    raw.majorCategory = major.name;
    raw.subCategory = sub ? sub.name : '';
  }

  /* ───────── 공통 체크박스 목록 컴포넌트 ───────── */
  function pickListHtml32(rows, emptyText) {
    if (!rows.length) return '<div class="empty cat-pick-empty32">' + esc32(emptyText || '해당하는 거래가 없어요.') + '</div>';
    return '<div class="cat-pick-box32" data-cat-pick-box32>' +
      '<div class="cat-pick-head32">' +
        '<label class="cat-pick-all32"><input type="checkbox" data-cat-pick-all32 checked><span>전체 선택</span></label>' +
        '<span class="cat-pick-count32">총 <b>' + rows.length + '</b>건</span>' +
      '</div>' +
      '<div class="cat-pick-list32">' + rows.map(function (r) {
        return '<label class="cat-pick-row32">' +
          '<input type="checkbox" data-cat-pick-key32="' + esc32(r.key) + '" checked>' +
          '<span class="cat-pick-main32"><b>' + esc32(r.title) + '</b><small>' + esc32(r.date) + '</small></span>' +
          '<span class="cat-pick-badge32">' + esc32(r.badge) + '</span>' +
          '<span class="cat-pick-amt32">' + won32(r.amount) + '</span>' +
        '</label>';
      }).join('') + '</div>' +
    '</div>';
  }
  function pickBoxRows32(container) {
    if (!container) return [];
    return Array.prototype.slice.call(container.querySelectorAll('[data-cat-pick-key32]'));
  }
  function pickBoxCheckedKeys32(container) {
    var out = {};
    pickBoxRows32(container).forEach(function (cb) { if (cb.checked) out[cb.getAttribute('data-cat-pick-key32')] = true; });
    return out;
  }
  function pickBoxCounts32(container) {
    var all = pickBoxRows32(container);
    var checked = all.filter(function (cb) { return cb.checked; }).length;
    return { total: all.length, checked: checked };
  }
  function installPickBoxEvents32(container, onChange) {
    if (!container || container.getAttribute('data-cat-pick-events32') === '1') return;
    container.setAttribute('data-cat-pick-events32', '1');
    container.addEventListener('change', function (ev) {
      var t = ev.target;
      if (!t) return;
      if (t.hasAttribute && t.hasAttribute('data-cat-pick-all32')) {
        pickBoxRows32(container).forEach(function (cb) { cb.checked = t.checked; });
      } else if (t.hasAttribute && t.hasAttribute('data-cat-pick-key32')) {
        var allCb = container.querySelector('[data-cat-pick-all32]');
        if (allCb) {
          var all = pickBoxRows32(container);
          allCb.checked = all.length > 0 && all.every(function (cb) { return cb.checked; });
        }
      }
      if (typeof onChange === 'function') { try { onChange(); } catch (e) {} }
    });
  }

  /* ───────── (C-1) 분류 일괄 변경 ───────── */
  var bulkState32 = { type: 'expense', rows: [] };

  function ensureBulkModal32() {
    if (document.getElementById('catBulkModal32')) return;
    var d = document.createElement('dialog');
    d.id = 'catBulkModal32';
    d.innerHTML =
      '<form class="modal cat-bulk-modal-32" id="catBulkForm32" novalidate>' +
        '<div class="modal-head"><h2>분류 일괄 변경</h2>' +
          '<button class="icon-btn" type="button" onclick="closeDialog(\'catBulkModal32\')">×</button></div>' +
        '<input type="hidden" id="catBulkType32"/>' +
        '<div class="form-grid cat-bulk-grid32">' +
          '<div><label><span id="catBulkFromLabel32">바꿀 분류</span> · 대분류</label><select id="catBulkFromMajor32"></select></div>' +
          '<div><label>바꿀 분류 · 소분류</label><select id="catBulkFromSub32"></select></div>' +
          '<div><label>새 분류 · 대분류</label><select id="catBulkToMajor32"></select></div>' +
          '<div><label>새 분류 · 소분류</label><select id="catBulkToSub32"></select></div>' +
          '<div class="full" id="catBulkNewSubWrap32" hidden><label>새 소분류 이름</label><input id="catBulkNewSubName32" placeholder="예: 선물" autocomplete="off"/></div>' +
          '<div class="full cat-bulk-summary32" id="catBulkSummary32"></div>' +
          '<div class="full" id="catBulkList32"></div>' +
        '</div>' +
        '<div class="form-actions">' +
          '<button class="ghost-btn" type="button" onclick="closeDialog(\'catBulkModal32\')">취소</button>' +
          '<button class="primary-btn" type="button" id="catBulkApply32" disabled>선택한 0건 일괄 변경</button>' +
        '</div>' +
      '</form>';
    document.body.appendChild(d);
    document.getElementById('catBulkFromMajor32').addEventListener('change', function () { try { onBulkFromMajorChange32(); } catch (e) {} });
    document.getElementById('catBulkFromSub32').addEventListener('change', function () { try { refreshBulkList32(true); } catch (e) {} });
    ['catBulkToMajor32', 'catBulkToSub32'].forEach(function (id) {
      document.getElementById(id).addEventListener('change', function () { try { onBulkTargetChange32(); } catch (e) {} });
    });
    document.getElementById('catBulkNewSubName32').addEventListener('input', function () { try { updateBulkButton32(); } catch (e) {} });
    installPickBoxEvents32(document.getElementById('catBulkList32'), function () { try { updateBulkCounts32(); } catch (e) {} });
    document.getElementById('catBulkApply32').addEventListener('click', function () { try { applyBulkChange32(); } catch (e) { console.warn('분류 일괄 변경 실패', e); } });
    document.getElementById('catBulkForm32').addEventListener('submit', function (ev) { ev.preventDefault(); ev.stopPropagation(); });
  }

  function fillCatSelect32(sel, type, selected, opts) {
    if (!sel) return;
    var o = opts || {};
    var list = categoriesOfType32(type).filter(function (c) { return !o.excludeMajorId || c.id !== o.excludeMajorId; });
    var html = '';
    if (o.allLabel) html += '<option value=\"\">' + esc32(o.allLabel) + '</option>';
    html += list.map(function (c) {
      return '<option value=\"' + esc32(c.id) + '\">' + esc32((c.icon ? c.icon + ' ' : '') + c.name) + '</option>';
    }).join('');
    if (o.withNew) html += '<option value=\"__new__\">+ 새 소분류 직접 입력</option>';
    sel.innerHTML = html;
    if (selected && Array.prototype.some.call(sel.options, function (op) { return op.value === selected; })) sel.value = selected;
  }
  function fillSubSelect32(sel, major, selected, opts) {
    if (!sel) return;
    var o = opts || {};
    var html = '';
    if (o.allLabel) html += '<option value=\"\">' + esc32(o.allLabel) + '</option>';
    ((major && major.children) || []).forEach(function (s) {
      if (o.excludeSubId && s.id === o.excludeSubId) return;
      html += '<option value=\"' + esc32(s.id) + '\">' + esc32(s.name) + '</option>';
    });
    if (o.withNew) html += '<option value=\"__new__\">+ 새 소분류 직접 입력</option>';
    sel.innerHTML = html;
    if (selected && Array.prototype.some.call(sel.options, function (op) { return op.value === selected; })) sel.value = selected;
  }

  function bulkFrom32() {
    var type = bulkState32.type;
    var majorId = (document.getElementById('catBulkFromMajor32') || {}).value || '';
    var subId = (document.getElementById('catBulkFromSub32') || {}).value || '';
    var major = majorById32(majorId);
    var sub = subId ? subById32(major, subId) : null;
    return { type: type, majorId: majorId, subId: subId, major: major, sub: sub };
  }
  function bulkTarget32() {
    var type = bulkState32.type;
    var majorId = (document.getElementById('catBulkToMajor32') || {}).value || '';
    var subSel = (document.getElementById('catBulkToSub32') || {}).value || '';
    var major = majorById32(majorId);
    return { majorId: majorId, major: major, subSel: subSel };
  }
  function bulkTargetName32() {
    var t = bulkTarget32();
    if (!t.major) return '';
    if (t.subSel === '__new__') return catPath32(t.major, { name: trim32((document.getElementById('catBulkNewSubName32') || {}).value) || '새 소분류' });
    var sub = subById32(t.major, t.subSel);
    return catPath32(t.major, sub);
  }
  function bulkTargetReady32() {
    var t = bulkTarget32();
    if (!t.major) return false;
    if (t.subSel === '__new__') return Boolean(trim32((document.getElementById('catBulkNewSubName32') || {}).value));
    return Boolean(subById32(t.major, t.subSel));
  }
  function bulkIsSameTarget32() {
    var f = bulkFrom32(), t = bulkTarget32();
    if (!f.major || !t.major || f.major.id !== t.major.id) return false;
    if (t.subSel === '__new__') {
      var nm = trim32((document.getElementById('catBulkNewSubName32') || {}).value);
      return Boolean(nm && f.sub && trim32(f.sub.name) === nm);
    }
    return Boolean(f.subId && t.subSel === f.subId);
  }

  function onBulkFromMajorChange32() {
    var f = bulkFrom32();
    fillSubSelect32(document.getElementById('catBulkFromSub32'), f.major, '', { allLabel: '소분류 전체' });
    // 목적지 기본값: 다른 대분류가 있으면 그쪽 첫 대분류 (같으면 그대로 둠)
    var toSel = document.getElementById('catBulkToMajor32');
    var curTo = toSel.value;
    if (!curTo) {
      var cats = categoriesOfType32(bulkState32.type);
      var pick = cats.find(function (c) { return c.id !== f.majorId; }) || cats[0];
      if (pick) curTo = pick.id;
    }
    fillCatSelect32(toSel, bulkState32.type, curTo);
    onBulkTargetChange32(true);
    refreshBulkList32(true);
  }

  function resetBulkRows32() {
    var f = bulkFrom32();
    fillSubSelect32(document.getElementById('catBulkFromSub32'), f.major, '', { allLabel: '소분류 전체' });
    var toSel = document.getElementById('catBulkToMajor32');
    var curTo = toSel.value;
    if (!curTo) {
      var cats = categoriesOfType32(bulkState32.type);
      var pick = cats.find(function (c) { return c.id !== f.majorId; }) || cats[0];
      if (pick) curTo = pick.id;
    }
    fillCatSelect32(toSel, bulkState32.type, curTo);
    onBulkTargetChange32(true);
    refreshBulkList32(true);
  }

  function onBulkTargetChange32(skipRender) {
    var t = bulkTarget32();
    var subSel = document.getElementById('catBulkToSub32');
    var cur = subSel ? subSel.value : '';
    var keep = cur === '__new__' ? '__new__' : cur;
    fillSubSelect32(subSel, t.major, keep, { withNew: true });
    var wrap = document.getElementById('catBulkNewSubWrap32');
    if (wrap) wrap.hidden = subSel.value !== '__new__';
    if (!skipRender) updateBulkButton32();
  }

  function refreshBulkList32(resetChecked) {
    var f = bulkFrom32();
    var rows = categoryRows32(f.type, f.majorId, f.subId);
    bulkState32.rows = rows;
    var sum = rows.reduce(function (s, r) { return s + r.amount; }, 0);
    var fromName = catPath32(f.major, f.sub) || '(분류 선택)';
    var label = document.getElementById('catBulkFromLabel32');
    var summary = document.getElementById('catBulkSummary32');
    var listWrap = document.getElementById('catBulkList32');
    if (summary) {
      summary.innerHTML = rows.length
        ? '<b>' + esc32(fromName) + '</b>' + (f.sub ? '' : ' 대분류') + '(으)로 설정된 거래가 <b>' + rows.length + '건</b> 있어요 <span class="cat-bulk-sum32">(합계 ' + won32(sum) + ')</span>'
        : '<b>' + esc32(fromName) + '</b>(으)로 설정된 거래가 없어요.';
    }
    if (listWrap) {
      listWrap.innerHTML = rows.length ? pickListHtml32(rows, '') : '';
      installPickBoxEvents32(listWrap, function () { try { updateBulkCounts32(); } catch (e) {} });
    }
    if (label) label.textContent = '바꿀 분류';
    if (resetChecked) updateBulkButton32();
    else updateBulkCounts32();
    void fromName;
  }

  function updateBulkCounts32() {
    var listWrap = document.getElementById('catBulkList32');
    var c = pickBoxCounts32(listWrap);
    var summary = document.getElementById('catBulkSummary32');
    if (!summary || !bulkState32.rows.length) { updateBulkButton32(c.checked); return; }
    var f = bulkFrom32();
    var fromName = catPath32(f.major, f.sub) || '(분류 선택)';
    var sum = bulkState32.rows.reduce(function (s, r) { return s + r.amount; }, 0);
    summary.innerHTML = '<b>' + esc32(fromName) + '</b>' + (f.sub ? '' : ' 대분류') + '(으)로 설정된 거래가 <b>' + c.total + '건</b> 있어요 <span class="cat-bulk-sum32">(합계 ' + won32(sum) + ')</span>' +
      (c.checked !== c.total ? ' <span class="cat-bulk-sel32">· 체크한 ' + c.checked + '건만 바뀜</span>' : '');
    updateBulkButton32(c.checked);
  }

  function updateBulkButton32(checkedCount) {
    var btn = document.getElementById('catBulkApply32');
    if (!btn) return;
    var listWrap = document.getElementById('catBulkList32');
    var c = typeof checkedCount === 'number' ? { checked: checkedCount, total: bulkState32.rows.length } : pickBoxCounts32(listWrap);
    btn.textContent = '선택한 ' + c.checked + '건 일괄 변경';
    var ready = c.checked > 0 && bulkTargetReady32() && !bulkIsSameTarget32();
    btn.disabled = !ready;
    btn.title = !bulkTargetReady32() ? '새 분류를 선택해주세요.' : (bulkIsSameTarget32() ? '이미 같은 분류예요.' : '');
  }

  function openCatBulk32(type) {
    ensureBulkModal32();
    try { neutralizeCompactModal32(); } catch (e) {}
    var t = (type === 'income') ? 'income' : 'expense';
    bulkState32 = { type: t, rows: [] };
    document.getElementById('catBulkType32').value = t;
    var cats = categoriesOfType32(t);
    if (!cats.length) { window.alert((t === 'income' ? '소득' : '지출') + ' 대분류가 없어요.'); return; }
    var preferred = '';
    try {
      if (typeof selectedCategoryMajor313 !== 'undefined' && selectedCategoryMajor313 && selectedCategoryMajor313[t]) preferred = selectedCategoryMajor313[t];
    } catch (e) {}
    var fromSel = document.getElementById('catBulkFromMajor32');
    fillCatSelect32(fromSel, t, preferred || (cats[0] && cats[0].id));
    var toSel = document.getElementById('catBulkToMajor32');
    toSel.innerHTML = '';
    var newSubWrap = document.getElementById('catBulkNewSubWrap32');
    if (newSubWrap) newSubWrap.hidden = true;
    var newSubInput = document.getElementById('catBulkNewSubName32');
    if (newSubInput) newSubInput.value = '';
    resetBulkRows32();
    try { if (typeof window.openDialog === 'function') window.openDialog('catBulkModal32'); } catch (e) {}
  }
  window.openCatBulk32 = openCatBulk32;

  function applyBulkChange32() {
    var f = bulkFrom32();
    var t = bulkTarget32();
    if (!f.major || !t.major) return;
    var sub;
    if (t.subSel === '__new__') sub = findOrMakeSub32(t.major, (document.getElementById('catBulkNewSubName32') || {}).value);
    else sub = subById32(t.major, t.subSel);
    if (!sub) { window.alert('새 소분류를 선택하거나 이름을 입력해주세요.'); return; }
    var listWrap = document.getElementById('catBulkList32');
    var checked = pickBoxCheckedKeys32(listWrap);
    var changed = 0;
    bulkState32.rows.forEach(function (r) {
      if (!checked[r.key]) return;
      assignCategoryToRaw32(r.raw, t.major, sub);
      changed += 1;
    });
    if (!changed) return;
    try { if (typeof window.closeDialog === 'function') window.closeDialog('catBulkModal32'); } catch (e) {}
    if (typeof window.saveState === 'function') window.saveState();
    return changed;
  }

  /* ───────── (C-2) 분류 삭제 + 체크박스 목록 팝업 ───────── */
  var delState32 = { kind: 'sub', majorId: '', subId: '', type: 'expense', rows: [] };

  function ensureDeleteModal32() {
    if (document.getElementById('catDeleteModal32')) return;
    var d = document.createElement('dialog');
    d.id = 'catDeleteModal32';
    d.innerHTML =
      '<form class="modal cat-bulk-modal-32" id="catDeleteForm32" novalidate>' +
        '<div class="modal-head"><h2>분류 삭제</h2>' +
          '<button class="icon-btn" type="button" onclick="closeDialog(\'catDeleteModal32\')">×</button></div>' +
        '<input type="hidden" id="catDeleteKind32"/>' +
        '<div class="form-grid cat-bulk-grid32">' +
          '<div class="full cat-del-msg32" id="catDeleteMsg32"></div>' +
          '<div class="full" id="catDeleteList32"></div>' +
          '<div class="cat-del-reassign32">' +
            '<div><label>새 분류 · 대분류</label><select id="catDeleteToMajor32"></select></div>' +
            '<div><label>새 분류 · 소분류</label><select id="catDeleteToSub32"></select></div>' +
          '</div>' +
          '<div class="full" id="catDeleteNewSubWrap32" hidden><label>새 소분류 이름</label><input id="catDeleteNewSubName32" placeholder="예: 선물" autocomplete="off"/></div>' +
          '<div class="full travel-hint-4813">체크를 해제한 거래는 지금 분류 이름 그대로 남아요. 아래에서 새 분류를 골라 [선택한 M건 새 분류로 바꾸고 삭제]를 누르면 체크한 거래만 새 분류로 옮겨요.</div>' +
        '</div>' +
        '<div class="form-actions cat-del-actions32">' +
          '<button class="small-btn danger" type="button" id="catDeleteKeepBtn32">기존 거래 유지하고 분류만 삭제</button>' +
          '<button class="ghost-btn" type="button" onclick="closeDialog(\'catDeleteModal32\')">취소</button>' +
          '<button class="primary-btn" type="button" id="catDeleteApplyBtn32" disabled>선택한 0건 새 분류로 바꾸고 삭제</button>' +
        '</div>' +
      '</form>';
    document.body.appendChild(d);
    installPickBoxEvents32(document.getElementById('catDeleteList32'), function () { try { updateDeleteButton32(); } catch (e) {} });
    ['catDeleteToMajor32', 'catDeleteToSub32'].forEach(function (id) {
      document.getElementById(id).addEventListener('change', function () { try { onDeleteTargetChange32(); } catch (e) {} });
    });
    document.getElementById('catDeleteNewSubName32').addEventListener('input', function () { try { updateDeleteButton32(); } catch (e) {} });
    document.getElementById('catDeleteKeepBtn32').addEventListener('click', function () { try { deleteKeepOnly32(); } catch (e) { console.warn('분류만 삭제 실패', e); } });
    document.getElementById('catDeleteApplyBtn32').addEventListener('click', function () { try { deleteWithReassign32(); } catch (e) { console.warn('분류 바꾸고 삭제 실패', e); } });
    document.getElementById('catDeleteForm32').addEventListener('submit', function (ev) { ev.preventDefault(); ev.stopPropagation(); });
  }

  function deleteTargetInfo32() {
    var kind = delState32.kind;
    var majorId = (document.getElementById('catDeleteToMajor32') || {}).value || '';
    var subSel = (document.getElementById('catDeleteToSub32') || {}).value || '';
    var major = majorById32(majorId);
    if (!major) return { major: null };
    if (kind === 'major' && major.id === delState32.majorId) return { major: null };
    if (kind === 'sub' && major.id === delState32.majorId && subSel === delState32.subId) return { major: null };
    var ready = subSel === '__new__'
      ? Boolean(trim32((document.getElementById('catDeleteNewSubName32') || {}).value))
      : Boolean(subById32(major, subSel));
    return { major: major, subSel: subSel, ready: ready };
  }
  function onDeleteTargetChange32() {
    var info = deleteTargetInfo32();
    var major = info.major || majorById32((document.getElementById('catDeleteToMajor32') || {}).value || '');
    var subSel = document.getElementById('catDeleteToSub32');
    var opts = { withNew: true };
    if (delState32.kind === 'sub' && major && major.id === delState32.majorId) opts.excludeSubId = delState32.subId;
    var curSub = subSel ? subSel.value : '';
    fillSubSelect32(subSel, major, curSub === '__new__' ? '__new__' : curSub, opts);
    var wrap = document.getElementById('catDeleteNewSubWrap32');
    if (wrap) wrap.hidden = subSel.value !== '__new__';
    updateDeleteButton32();
  }
  function updateDeleteButton32() {
    var btn = document.getElementById('catDeleteApplyBtn32');
    if (!btn) return;
    var c = pickBoxCounts32(document.getElementById('catDeleteList32'));
    var info = deleteTargetInfo32();
    btn.textContent = '선택한 ' + c.checked + '건 새 분류로 바꾸고 삭제';
    btn.disabled = !(c.checked > 0 && info.major && info.ready);
  }
  function openCategoryDelete32(kind, majorId, subId) {
    ensureDeleteModal32();
    try { neutralizeCompactModal32(); } catch (e) {}
    var major = majorById32(majorId);
    if (!major) return;
    var type = major.type === 'income' ? 'income' : 'expense';
    var sub = subId ? subById32(major, subId) : null;
    var rows = categoryRows32(type, majorId, subId || '');
    if (!rows.length) return false;
    delState32 = { kind: kind, majorId: majorId, subId: subId || '', type: type, rows: rows };
    document.getElementById('catDeleteKind32').value = kind;
    var name = catPath32(major, sub);
    var msg = document.getElementById('catDeleteMsg32');
    if (msg) {
      msg.innerHTML = kind === 'major'
        ? '\'<b>' + esc32(name) + '</b>\' 대분류(소분류 포함)로 설정된 거래가 <b>' + rows.length + '건</b> 있어요.'
        : '\'<b>' + esc32(name) + '</b>\'(으)로 설정된 거래가 <b>' + rows.length + '건</b> 있어요.';
    }
    var listWrap = document.getElementById('catDeleteList32');
    if (listWrap) {
      listWrap.innerHTML = pickListHtml32(rows, '');
      installPickBoxEvents32(listWrap, function () { try { updateDeleteButton32(); } catch (e) {} });
    }
    var allCats = categoriesOfType32(type).filter(function (c) { return !(kind === 'major' && c.id === majorId); });
    var toMajorSel = document.getElementById('catDeleteToMajor32');
    var defaultMajor = null;
    if (kind === 'sub') {
      var sameMajorHasOtherSub = (major.children || []).some(function (s) { return s.id !== subId; });
      if (sameMajorHasOtherSub) defaultMajor = major.id;
      else defaultMajor = allCats.find(function (c) { return c.id !== majorId; }) || (allCats[0] && allCats[0].id);
    } else {
      defaultMajor = allCats[0] ? allCats[0].id : '';
    }
    fillCatSelect32(toMajorSel, type, defaultMajor || '', { excludeMajorId: kind === 'major' ? majorId : '' });
    var subSel = document.getElementById('catDeleteToSub32');
    subSel.innerHTML = '';
    if (toMajorSel) {
      var dm = majorById32(toMajorSel.value);
      var opts = { withNew: true };
      if (kind === 'sub' && dm && dm.id === majorId) opts.excludeSubId = subId;
      fillSubSelect32(subSel, dm, '', opts);
    }
    var wrap = document.getElementById('catDeleteNewSubWrap32');
    if (wrap) wrap.hidden = true;
    var inp = document.getElementById('catDeleteNewSubName32');
    if (inp) inp.value = '';
    updateDeleteButton32();
    try { if (typeof window.openDialog === 'function') window.openDialog('catDeleteModal32'); } catch (e) {}
    return true;
  }

  function removeCategoryOnly32() {
    var kind = delState32.kind;
    var major = majorById32(delState32.majorId);
    if (!major) return;
    if (kind === 'major') {
      state.categories = (state.categories || []).filter(function (c) { return c.id !== delState32.majorId; });
    } else {
      major.children = (major.children || []).filter(function (s) { return s.id !== delState32.subId; });
    }
  }
  function deleteKeepOnly32() {
    removeCategoryOnly32();
    try { if (typeof window.closeDialog === 'function') window.closeDialog('catDeleteModal32'); } catch (e) {}
    if (typeof window.saveState === 'function') window.saveState();
  }
  function deleteWithReassign32() {
    var info = deleteTargetInfo32();
    if (!info.major) return;
    var sub;
    if (info.subSel === '__new__') sub = findOrMakeSub32(info.major, (document.getElementById('catDeleteNewSubName32') || {}).value);
    else sub = subById32(info.major, info.subSel);
    if (!sub) { window.alert('새 소분류를 선택하거나 이름을 입력해주세요.'); return; }
    var listWrap = document.getElementById('catDeleteList32');
    var checked = pickBoxCheckedKeys32(listWrap);
    var moved = 0;
    delState32.rows.forEach(function (r) {
      if (!checked[r.key]) return;
      assignCategoryToRaw32(r.raw, info.major, sub);
      moved += 1;
    });
    if (moved > 0) {
      // 새 분류(대분류가 삭제 대상과 같은 경우는 sub 만 추가된 상태)를 확정한 뒤 삭제 대상 분류를 지웁니다.
      var targetMajor = majorById32(info.major.id);
      removeCategoryOnly32();
      if (targetMajor && info.subSel === '__new__') {
        // 방금 만든 소분류가 삭제 대상 대분류 안에 있었던 경우는 방어 (대분류 삭제 시 새 소분류는 다른 대분류에만 생김)
      }
    } else {
      return;
    }
    try { if (typeof window.closeDialog === 'function') window.closeDialog('catDeleteModal32'); } catch (e) {}
    if (typeof window.saveState === 'function') window.saveState();
  }

  /* 기존 삭제 함수 래핑: 연결 거래가 있으면 체크박스 목록 팝업으로, 0건이면 확인창 한 번만 */
  /* 52차(PR #33): 0건일 때 예전 문구("과거 기록은 그대로 유지됩니다") 대신 깔끔한 확인창을 띄웁니다.
     · 대분류: '여가' 대분류에 연결된 거래가 0건이에요. 바로 삭제할까요?
     · 소분류: '여가 › 선물' 소분류에 연결된 거래가 0건이에요. 바로 삭제할까요? */
  function zeroRowsDeleteMessage32(kind, major, sub) {
    var name = catPath32(major, sub);
    var what = kind === 'major' ? '대분류' : '소분류';
    return "'" + name + "' " + what + '에 연결된 거래가 0건이에요. 바로 삭제할까요?';
  }
  /* 기존 삭제 함수(js/01-core.js)는 자기 confirm 이 true 일 때만 지우므로,
     확인을 이미 받은 뒤에는 기존 함수를 부르는 동안에만 confirm 이 true 를 돌려주게 해서
     confirm 이 두 번 뜨지 않고 실제 삭제 동작(분류 필터 + saveState)은 기존과 100% 같게 합니다. */
  function deleteZeroRows32(prevFn, kind, major, sub, args) {
    var ok = false;
    try { ok = window.confirm(zeroRowsDeleteMessage32(kind, major, sub)); } catch (e) { ok = false; }
    if (!ok) return;
    var prevConfirm = window.confirm;
    window.confirm = function () { return true; };
    try { return prevFn.apply(window, args); }
    finally { window.confirm = prevConfirm; }
  }
  var deleteMajorBefore32 = window.deleteMajorCategory;
  window.deleteMajorCategory = function (id) {
    var major = null, rows = null;
    try {
      major = majorById32(id);
      if (major) rows = categoryRows32(major.type === 'income' ? 'income' : 'expense', id, '');
    } catch (e) { console.warn('PR32 분류 삭제 확인 실패', e); major = null; rows = null; }
    if (major && rows) {
      if (rows.length) { openCategoryDelete32('major', id, ''); return; }
      if (typeof deleteMajorBefore32 === 'function') { deleteZeroRows32(deleteMajorBefore32, 'major', major, null, [id]); return; }
    }
    if (typeof deleteMajorBefore32 === 'function') return deleteMajorBefore32.apply(this, arguments);
  };
  var deleteSubBefore32 = window.deleteSubCategory;
  window.deleteSubCategory = function (majorId, subId) {
    var major = null, sub = null, rows = null;
    try {
      major = majorById32(majorId);
      sub = subById32(major, subId);
      if (major && sub) rows = categoryRows32(major.type === 'income' ? 'income' : 'expense', majorId, subId);
    } catch (e) { console.warn('PR32 분류 삭제 확인 실패', e); major = null; sub = null; rows = null; }
    if (major && sub && rows) {
      if (rows.length) { openCategoryDelete32('sub', majorId, subId); return; }
      if (typeof deleteSubBefore32 === 'function') { deleteZeroRows32(deleteSubBefore32, 'sub', major, sub, [majorId, subId]); return; }
    }
    if (typeof deleteSubBefore32 === 'function') return deleteSubBefore32.apply(this, arguments);
  };

  /* 분류 항목 관리 열 머리에 [분류 일괄 변경] 버튼 (정적 헤더라 다시 그려도 유지) */
  function decorateCategoryHeads32() {
    var cols = document.querySelectorAll('#statistics .category-columns .category-column');
    Array.prototype.slice.call(cols).forEach(function (col, idx) {
      var head = col.querySelector('.category-column-head');
      if (!head || head.querySelector('[data-cat-bulk-open32]')) return;
      var type = col.querySelector('#expenseCategoryList') ? 'expense' : (col.querySelector('#incomeCategoryList') ? 'income' : (idx === 0 ? 'expense' : 'income'));
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'small-btn cat-bulk-open-btn-32';
      btn.setAttribute('data-cat-bulk-open32', type);
      btn.textContent = '분류 일괄 변경';
      btn.addEventListener('click', function () { try { openCatBulk32(type); } catch (e) { console.warn('분류 일괄 변경 열기 실패', e); } });
      var addBtn = head.querySelector('button.primary') || head.querySelector('button');
      if (addBtn && addBtn.parentNode === head) head.insertBefore(btn, addBtn);
      else head.appendChild(btn);
    });
  }

  /* 이 앱의 입력 모달 컴팩트 CSS(js/18 setupInputModals4773)는 submit 버튼이 있는 모든 dialog 에
     input-modal-4773 클래스를 붙이고 PC 에서는 아래쪽 .form-actions 를 숨깁니다(헤더에 복제 버튼 생성).
     우리 모달은 아래쪽 버튼(정산 삭제·선택한 N건 일괄 변경 등)을 그대로 보여 줘야 하므로 그 클래스를 뗍니다. */
  function neutralizeCompactModal32() {
    ['travelSettleModal32', 'catBulkModal32', 'catDeleteModal32'].forEach(function (id) {
      var d = document.getElementById(id);
      if (!d) return;
      if (d.classList.contains('input-modal-4773')) d.classList.remove('input-modal-4773');
      var dup = d.querySelector('.modal-head .desktop-modal-actions-4773');
      if (dup && dup.parentNode) dup.parentNode.removeChild(dup);
    });
  }

  /* ======================================================================
     부팅
     ====================================================================== */
  function boot32() {
    try { initBudgetTabs32(); } catch (e) { console.warn('PR32 예산 탭 초기화 실패', e); }
    try { ensureChoiceBox32('purchase'); ensureChoiceBox32('cashflow'); syncChoiceBox32('purchase'); syncChoiceBox32('cashflow'); } catch (e) {}
    try { ensureSettleModal32(); } catch (e) {}
    try { watchTravelPanel32(); decorateTravelCards32(); } catch (e) {}
    try { ensureBulkModal32(); ensureDeleteModal32(); decorateCategoryHeads32(); } catch (e) {}
    try { neutralizeCompactModal32(); } catch (e) {}
  }

  var renderAllBefore32 = window.renderAll;
  if (typeof renderAllBefore32 === 'function') {
    window.renderAll = function () {
      var res = renderAllBefore32.apply(this, arguments);
      try { initBudgetTabs32(); decorateCategoryHeads32(); } catch (e) {}
      try { decorateTravelCards32(); } catch (e) {}
      return res;
    };
  }
  var renderBudgetBefore32 = window.renderBudget;
  if (typeof renderBudgetBefore32 === 'function') {
    window.renderBudget = function () {
      var res = renderBudgetBefore32.apply(this, arguments);
      try { initBudgetTabs32(); } catch (e) {}
      try { decorateTravelCards32(); } catch (e) {}
      return res;
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { try { boot32(); } catch (e) {} });
  else boot32();
  [200, 500, 1000, 1600, 2400].forEach(function (delay) { setTimeout(function () { try { boot32(); } catch (e) {} }, delay); });
  window.addEventListener('load', function () { setTimeout(function () { try { boot32(); } catch (e) {} }, 300); });
})();
