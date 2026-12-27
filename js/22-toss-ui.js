/*! 가계부 스크립트: 22-toss-ui — 49차 토스 UI 최종 주입 레이어(시각·모바일 5탭 쉘·PR3~8 보정) */
/* ==========================================================================
   49차 PR #20 후속 2-② — 카드 결제취소를 소비 통계에도 반영
   - 카드대금 차감형(refundMode4777 !== 'cash')과 통장 현금환급형 모두, 취소일이 속한 달의
     소비 통계에서 취소금액을 차감합니다. (예산 personalMonthExpense 와 같은 '취소일 귀속')
   - 현금환급형은 통장 입금(excludeFromIncome)으로 들어와 소득에 잡히지 않으므로,
     소비 통계에서도 빼야 '소비'와 '남은 예산'이 같은 금액이 됩니다.
   - 취소 건이 없으면 기존 계산·표시와 0원 차이입니다.
   ========================================================================== */
(function () {
  'use strict';
  if (window.__cancelConsumption4870) return;
  window.__cancelConsumption4870 = true;

  var CANCEL_ID_PREFIX_4870 = 'cardcancel4760:'; // 47.60 CANCEL_PREFIX4760 과 같은 값(그 블록 안의 const 라 여기서는 문자열로 사용)
  function num(v) { var n = Number(v || 0); return isFinite(n) ? n : 0; }
  function monthOf(d) { return String(d || '').slice(0, 7); }
  function purchaseOf(c) { try { return (typeof purchaseById === 'function' && c && c.purchaseId) ? purchaseById(c.purchaseId) : null; } catch (e) { return null; } }
  function amountOf(c) { return Math.max(0, num(c && c.amount)); }
  function countsForConsumption(c, p) { return !!c && !!c.id && !!p && !p.excludeFromExpense388 && amountOf(c) > 0; }

  // 취소일이 이 달인 결제취소 중, 소비 통계에 잡혀 있던 원결제의 취소만
  function consumptionCancels(month) {
    var list = (state && state.cardCancellations4760) || [];
    var out = [];
    if (!month) return out;
    for (var i = 0; i < list.length; i += 1) {
      var c = list[i];
      if (!c || monthOf(c.date) !== month) continue;
      var p = purchaseOf(c);
      if (!countsForConsumption(c, p)) continue;
      out.push({ cancel: c, purchase: p, amount: amountOf(c), mode: c.refundMode4777 === 'cash' ? 'cash' : 'card' });
    }
    return out;
  }
  function consumptionCancelTotal(month) {
    return consumptionCancels(month).reduce(function (s, x) { return s + x.amount; }, 0);
  }
  function consumptionCancelTotalUpTo(month, exact) {
    return consumptionCancels(month).filter(function (x) { return String(x.cancel.date || '') <= exact; })
      .reduce(function (s, x) { return s + x.amount; }, 0);
  }

  function categoryIconOf(p) {
    try { return (typeof categoryById === 'function' && categoryById(p.majorCategoryId)?.icon) || (typeof iconForCategory === 'function' ? iconForCategory('expense', p.majorCategory) : '📌'); }
    catch (e) { return '📌'; }
  }

  // All 목록·달력·날짜 상세·결제수단별 팝업이 함께 쓰는 '결제취소' 차감 행(음수 금액)
  function cancelConsumptionRows(month) {
    return consumptionCancels(month).map(function (x) {
      var c = x.cancel, p = x.purchase;
      var card = null;
      try { card = typeof cardById === 'function' ? cardById(p.cardId) : null; } catch (e) {}
      return {
        kind: 'card', flowType: 'expense',
        id: CANCEL_ID_PREFIX_4870 + c.id,
        date: c.date || '',
        title: (p.merchant || '카드 사용') + ' · 결제취소',
        amount: -x.amount,
        sourceId: p.cardId || '',
        sourceName: card ? (card.name || '카드') : '카드',
        sourceColor: typeof safeColor === 'function' ? safeColor(card && card.color, '#6b7280') : '#6b7280',
        majorId: p.majorCategoryId || '', subId: p.subCategoryId || '',
        major: p.majorCategory || '미분류', sub: p.subCategory || '미분류',
        memo: '결제취소 ' + (x.mode === 'cash' ? '현금환급' : '카드대금 차감') + (c.memo ? ' · ' + c.memo : '') + ' · 소비 통계에서 차감',
        raw: {
          budgetSource: p.budgetSource || 'personal',
          cardCancellationConsumptionRow4870: true,
          cardCancellationId4870: c.id,
          cardCancellationPurchaseId4870: p.id,
          cardCancellationMode4870: x.mode
        },
        cardCancellationConsumption4870: true,
        cardCancellationId4870: c.id,
        cardCancellationPurchaseId4870: p.id
      };
    });
  }

  window.consumptionCancels4870 = consumptionCancels;
  window.consumptionCancelTotal4870 = consumptionCancelTotal;
  window.cancelConsumptionRows4870 = cancelConsumptionRows;

  // 1) All 목록·달력·날짜 상세·결제수단별 팝업 (allMonthlyRows310 과 allMonthlySpendingRows275 는 같은 함수)
  var baseRows4870 = window.allMonthlyRows310;
  if (typeof baseRows4870 === 'function') {
    var withCancelRows4870 = function (month) {
      var rows = baseRows4870.apply(this, arguments) || [];
      if (!month) return rows;
      var extra = cancelConsumptionRows(month);
      if (!extra.length) return rows;
      return rows.concat(extra).sort(function (a, b) {
        return String(b.date || '').localeCompare(String(a.date || '')) || String(b.id || '').localeCompare(String(a.id || ''));
      });
    };
    window.allMonthlyRows310 = withCancelRows4870;
    if (window.allMonthlySpendingRows275 === baseRows4870) window.allMonthlySpendingRows275 = withCancelRows4870;
  }

  // 2) 분류,통계 (기간 합계·차트·상세·CSV·자산비서 monthExpense)
  var baseStatsEntries4870 = window.statsEntries;
  if (typeof baseStatsEntries4870 === 'function') {
    window.statsEntries = function (type, start, end) {
      var rows = baseStatsEntries4870.apply(this, arguments);
      if (type !== 'expense' || !Array.isArray(rows)) return rows;
      var list = (state && state.cardCancellations4760) || [];
      if (!list.length) return rows;
      // statsEntries('expense') 는 state.purchases(기간·제외 필터) → state.cashflows(지출) 순서라 앞쪽이 원결제 행입니다.
      var purchases = (state.purchases || []).filter(function (p) {
        return !p.excludeFromExpense388 && p.date >= start && p.date <= end;
      });
      var rowIndexByPurchase = {};
      for (var i = 0; i < purchases.length && i < rows.length; i += 1) rowIndexByPurchase[purchases[i].id] = i;
      var next = rows.slice(), extra = [], drop = {}, changed = false;
      for (var j = 0; j < list.length; j += 1) {
        var c = list[j];
        var d = String((c && c.date) || '');
        if (!(d >= start && d <= end)) continue;
        var p = purchaseOf(c);
        if (!countsForConsumption(c, p)) continue;
        var amount = amountOf(c);
        var idx = rowIndexByPurchase[p.id];
        if (idx !== undefined) {
          // 같은 기간 안의 원결제 행에서 취소액을 덜어냅니다. (0원이 되면 건수에서도 빠짐)
          var left = num(next[idx].amount) - amount;
          next[idx] = Object.assign({}, next[idx], { amount: left });
          if (left <= 0) drop[idx] = true;
          changed = true;
        } else {
          // 다른 달 원결제의 취소: 취소일이 속한 기간에 음수 항목으로 차감합니다.
          extra.push({ date: d, major: p.majorCategory || '미분류', sub: p.subCategory || '미분류', icon: categoryIconOf(p), amount: -amount, title: (p.merchant || '카드 사용') + ' · 결제취소' });
        }
      }
      if (!changed && !extra.length) return rows;
      var out = next.filter(function (_, k) { return !drop[k]; });
      return out.concat(extra);
    };
  }

  // 3) monthSummary.consumption / cardConsumption
  var baseMonthSummary4870 = window.monthSummary;
  if (typeof baseMonthSummary4870 === 'function') {
    window.monthSummary = function (month) {
      var res = baseMonthSummary4870.apply(this, arguments);
      if (!res) return res;
      var adj = consumptionCancelTotal(month);
      if (!adj) return res;
      return Object.assign({}, res, {
        consumption: num(res.consumption) - adj,
        cardConsumption: num(res.cardConsumption) - adj
      });
    };
  }

  // 4) 날짜를 선택했을 때 상단 '소비' · 생활비 사용 · 남은 예산 (날짜 보정 레이어는 원결제 금액으로 다시 계산하므로 여기서 최종 차감)
  var baseDateMetrics4870 = window.mainDateMetrics361;
  if (typeof baseDateMetrics4870 === 'function') {
    window.mainDateMetrics361 = function () {
      var res = baseDateMetrics4870.apply(this, arguments);
      if (!res || !res.month || !res.exact) return res;
      var cancels = consumptionCancels(res.month).filter(function (x) { return String(x.cancel.date || '') <= res.exact; });
      if (!cancels.length) return res;
      var adj = 0, personalAdj = 0, purposeAdj = 0;
      cancels.forEach(function (x) {
        adj += x.amount;
        if ((x.purchase.budgetSource || 'personal') === 'personal') personalAdj += x.amount; else purposeAdj += x.amount;
      });
      var personalSpent = num(res.personalSpent) - personalAdj;
      var purposeSpentTotal = num(res.purposeSpentTotal) - purposeAdj;
      return Object.assign({}, res, {
        consumption: num(res.consumption) - adj,
        personalSpent: personalSpent,
        purposeSpentTotal: purposeSpentTotal,
        remainingBudget: num(res.budgetBase) - personalSpent - num(res.savingsPlanned)
      });
    };
  }
})();
;

/* ---- [226] toss-ui-shell-4852 ---- */
/* ==========================================================================
   49차 토스풍 모바일 5탭 쉘 (네비게이션 래퍼 전용)
   - 모든 이동은 기존 11개 탭 버튼의 .click() 을 그대로 호출해서 처리합니다.
   - 계산 / 저장 / Firebase / 기존 탭 로직은 전혀 건드리지 않습니다.
   - 새 요소에는 data-tab 을 붙이지 않아 기존 탭 전환 코드와 섞이지 않습니다.
   ========================================================================== */
(function () {
  'use strict';
  if (window.__tossUiShell4852) return;
  window.__tossUiShell4852 = true;

  var HOME_TAB = 'purchases';
  var GROUPS = {
    history: { title: '내역', tabs: ['recurring', 'payments', 'debts'] },
    assets:  { title: '자산', tabs: ['accounts', 'loans', 'investments'] },
    stats:   { title: '통계', tabs: ['statistics', 'budget'] }
  };
  var MORE_TABS = ['smart', 'settings'];

  var GROUP_OF = {};
  Object.keys(GROUPS).forEach(function (k) {
    GROUPS[k].tabs.forEach(function (t) { GROUP_OF[t] = k; });
  });

  /* ---------- 아이콘 (stroke 24px) ---------- */
  var IC = {
    home: '<path d="M4 10.8 12 4.5l8 6.3V19a1.2 1.2 0 0 1-1.2 1.2H15v-5.6H9v5.6H5.2A1.2 1.2 0 0 1 4 19z"/>',
    history: '<path d="M6.5 4h11a1 1 0 0 1 1 1v15l-2.6-1.8L13.3 20l-2.6-1.8L8.1 20l-2.6-1.8V5a1 1 0 0 1 1-1Z"/><path d="M8.5 9h7M8.5 12.5h7"/>',
    wallet: '<rect x="3.5" y="6.5" width="17" height="12" rx="3"/><path d="M16 12.5h4.5v3H16a1.5 1.5 0 0 1 0-3Z"/>',
    chart: '<path d="M5 20v-7M12 20V5M19 20v-8"/>',
    more: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    recurring: '<path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5"/><path d="M20 4.5v4h-4"/><path d="M20 12a8 8 0 0 1-13.7 5.6L4 15.5"/><path d="M4 19.5v-4h4"/>',
    payments: '<rect x="3" y="5.5" width="18" height="13" rx="3"/><path d="M3 10h18"/><path d="M6.5 14.5h4"/>',
    debts: '<path d="M4 8h14M14 4l4 4-4 4"/><path d="M20 16H6M10 12l-4 4 4 4"/>',
    accounts: '<path d="M3.5 9.5 12 4.5l8.5 5"/><path d="M5.5 10v8M9.8 10v8M14.2 10v8M18.5 10v8"/><path d="M3.5 19.5h17"/>',
    loans: '<circle cx="12" cy="12" r="8"/><path d="M9 8.5l3 4 3-4M9 12.5h6M9 15h6M12 12.5v4.5"/>',
    investments: '<path d="M4 16.5 9.5 11l3.5 3.5L20 7.5"/><path d="M15.5 7.5H20V12"/>',
    statistics: '<circle cx="12" cy="12" r="8"/><path d="M12 4v8h8"/>',
    budget: '<rect x="3.5" y="6.5" width="17" height="12" rx="3"/><path d="M3.5 10h17"/><path d="M15.5 14.5h2.5"/>',
    smart: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.9 2.9l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.9-2.9l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.9-2.9l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.9 2.9l-.1.1a1.7 1.7 0 0 0-.3 1.9v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'
  };
  function svg(name) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[name] || IC.more) + '</svg>';
  }

  /* ---------- 기존 탭 버튼 조회 / 클릭 (로직 100% 그대로 실행) ---------- */
  function realTabButton(id) {
    return document.querySelector('nav.bottom-nav [data-tab="' + id + '"]') ||
           document.querySelector('nav.tabs [data-tab="' + id + '"]');
  }
  function tabLabel(id) {
    var b = document.querySelector('nav.tabs [data-tab="' + id + '"]') || document.querySelector('nav.bottom-nav [data-tab="' + id + '"]');
    var txt = b ? (b.textContent || '').trim() : '';
    return txt || id;
  }
  function clickRealTab(id) {
    var b = realTabButton(id);
    if (b) { b.click(); return true; }
    if (typeof window.switchTab === 'function') { window.switchTab(id); return true; }
    return false;
  }
  function currentTab() {
    var p = document.querySelector('main .panel.active');
    if (p && p.id && p.id !== 'dashboard' && p.id !== 'cards') return p.id;
    var attr = document.body && document.body.getAttribute('data-active-tab351');
    return attr || HOME_TAB;
  }

  /* ---------- 그룹별 마지막으로 본 탭 기억 (UI 전용 별도 키) ---------- */
  var LAST_KEY = 'toss-ui-4852-last-tab';
  var lastInGroup = { history: null, assets: null, stats: null };
  try {
    var saved = JSON.parse(localStorage.getItem(LAST_KEY) || 'null');
    if (saved && typeof saved === 'object') {
      Object.keys(lastInGroup).forEach(function (k) {
        if (saved[k] && GROUPS[k].tabs.indexOf(saved[k]) >= 0) lastInGroup[k] = saved[k];
      });
    }
  } catch (e) {}
  function rememberLast() {
    try { localStorage.setItem(LAST_KEY, JSON.stringify(lastInGroup)); } catch (e) {}
  }

  /* ---------- DOM 만들기 ---------- */
  var subgWrap = document.createElement('div');
  subgWrap.className = 'toss-subg-wrap-4852';
  subgWrap.id = 'tossSubgWrap4852';
  var subgHtml = '';
  Object.keys(GROUPS).forEach(function (g) {
    subgHtml += '<div class="toss-subg-4852" data-toss-subg4852="' + g + '" aria-label="' + GROUPS[g].title + ' 하위 메뉴">' +
      '<div class="toss-subg-track-4852" role="tablist">';
    GROUPS[g].tabs.forEach(function (t) {
      subgHtml += '<button type="button" class="toss-subg-btn-4852" role="tab" aria-selected="false" data-toss-goto4852="' + t + '">' + escapeHtml(tabLabel(t)) + '</button>';
    });
    subgHtml += '</div></div>';
  });
  subgWrap.innerHTML = subgHtml;

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  /* 하단 5탭 바 */
  var tabbar = document.createElement('nav');
  tabbar.className = 'toss-tabbar-4852';
  tabbar.id = 'tossTabbar4852';
  tabbar.setAttribute('aria-label', '메인 메뉴');
  tabbar.innerHTML =
    '<div class="toss-tabbar-inner-4852">' +
      '<button type="button" class="toss-tab-4852" data-toss-nav4852="home" aria-selected="false">' + svg('home') + '<span>홈</span></button>' +
      '<button type="button" class="toss-tab-4852" data-toss-nav4852="history" aria-selected="false">' + svg('history') + '<span>내역</span></button>' +
      '<button type="button" class="toss-tab-4852" data-toss-nav4852="assets" aria-selected="false">' + svg('wallet') + '<span>자산</span></button>' +
      '<button type="button" class="toss-tab-4852" data-toss-nav4852="stats" aria-selected="false">' + svg('chart') + '<span>통계</span></button>' +
      '<button type="button" class="toss-tab-4852" data-toss-nav4852="more" aria-selected="false">' + svg('more') + '<span>더보기</span></button>' +
    '</div>';

  /* 우하단 플로팅 + 버튼 */
  var fab = document.createElement('button');
  fab.type = 'button';
  fab.className = 'toss-fab-4852';
  fab.id = 'tossFab4852';
  fab.setAttribute('aria-label', '거래 등록');
  fab.setAttribute('title', '거래 등록');
  fab.innerHTML = svg('plus');

  /* 더보기 바텀시트 */
  var backdrop = document.createElement('div');
  backdrop.className = 'toss-sheet-backdrop-4852';
  backdrop.id = 'tossSheetBackdrop4852';
  backdrop.setAttribute('aria-hidden', 'true');

  var sheet = document.createElement('section');
  sheet.className = 'toss-sheet-4852';
  sheet.id = 'tossSheet4852';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-labelledby', 'tossSheetTitle4852');
  sheet.setAttribute('aria-hidden', 'true');

  var SHEET_GROUPS = [
    { title: '기타', tabs: MORE_TABS }
  ];
  var sheetBodyHtml = '';
  SHEET_GROUPS.forEach(function (grp) {
    sheetBodyHtml += '<div class="toss-sheet-group-4852"><h3 class="toss-sheet-group-title-4852">' + escapeHtml(grp.title) + '</h3>' +
      '<div class="toss-sheet-grid-4852">';
    grp.tabs.forEach(function (t) {
      sheetBodyHtml += '<button type="button" class="toss-sheet-item-4852" data-toss-sheetgoto4852="' + t + '">' +
        '<span class="toss-sheet-ic-4852">' + svg(t) + '</span>' +
        '<span class="toss-sheet-label-4852">' + escapeHtml(tabLabel(t)) + '</span>' +
        '<span class="toss-sheet-chev-4852" aria-hidden="true">›</span></button>';
    });
    sheetBodyHtml += '</div></div>';
  });
  sheet.innerHTML =
    '<div class="toss-sheet-grab-4852" aria-hidden="true"></div>' +
    '<div class="toss-sheet-head-4852"><h2 id="tossSheetTitle4852">더보기</h2>' +
    '<button type="button" class="toss-sheet-close-4852" id="tossSheetClose4852" aria-label="닫기">×</button></div>' +
    '<div class="toss-sheet-body-4852">' + sheetBodyHtml + '</div>';

  function mount() {
    var anchor = document.getElementById('activeViewBar');
    if (anchor && anchor.parentNode) {
      anchor.parentNode.insertBefore(subgWrap, anchor.nextSibling);
    } else {
      var appEl = document.querySelector('.app');
      if (appEl) appEl.appendChild(subgWrap);
    }
    var appHost = document.querySelector('.app');
    if (appHost && appHost.firstChild) appHost.insertBefore(tabbar, appHost.firstChild);
    else document.body.appendChild(tabbar);
    document.body.appendChild(fab);
    document.body.appendChild(backdrop);
    document.body.appendChild(sheet);
  }

  /* ---------- 활성 상태 동기화 ---------- */
  var navBtns = Array.prototype.slice.call(tabbar.querySelectorAll('[data-toss-nav4852]'));
  var subgEls = Array.prototype.slice.call(subgWrap.querySelectorAll('[data-toss-subg4852]'));
  var sheetItems = Array.prototype.slice.call(sheet.querySelectorAll('[data-toss-sheetgoto4852]'));

  function syncActive() {
    var id = currentTab();
    var g = GROUP_OF[id] || null;
    if (g && lastInGroup[g] !== id) { lastInGroup[g] = id; rememberLast(); }
    var sel = (id === HOME_TAB) ? 'home' : (g || 'more');
    navBtns.forEach(function (b) {
      var on = b.getAttribute('data-toss-nav4852') === sel;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    subgEls.forEach(function (el) {
      var on = !!g && el.getAttribute('data-toss-subg4852') === g;
      el.classList.toggle('on-4852', on);
      if (on) {
        Array.prototype.slice.call(el.querySelectorAll('[data-toss-goto4852]')).forEach(function (b) {
          b.setAttribute('aria-selected', b.getAttribute('data-toss-goto4852') === id ? 'true' : 'false');
        });
      }
    });
    sheetItems.forEach(function (b) {
      b.classList.toggle('current-4852', b.getAttribute('data-toss-sheetgoto4852') === id);
    });
    /* PR #5: 하위 탭이 있는 화면인지 표시(모바일 하단 고정 하위 탭 바 표시·본문 여백용) */
    subgWrap.classList.toggle('has-on-4852', !!g);
    if (document.body) document.body.classList.toggle('toss-has-subg-4852', !!g);
  }

  /* ---------- 더보기 시트 열기/닫기 ---------- */
  var sheetOpen = false;
  var sheetCloseBtn = sheet.querySelector('#tossSheetClose4852');
  var lastFocus = null;

  function openSheet() {
    if (sheetOpen) return;
    sheetOpen = true;
    lastFocus = document.activeElement;
    syncActive();
    navBtns.forEach(function (b) {
      if (b.getAttribute('data-toss-nav4852') === 'more') b.setAttribute('aria-selected', 'true');
    });
    backdrop.classList.add('open-4852');
    sheet.classList.add('open-4852');
    backdrop.setAttribute('aria-hidden', 'false');
    sheet.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('toss-sheet-open-4852');
    if (sheetCloseBtn) { try { sheetCloseBtn.focus({ preventScroll: true }); } catch (e) { sheetCloseBtn.focus(); } }
  }
  function closeSheet(refocus) {
    if (!sheetOpen) return;
    sheetOpen = false;
    backdrop.classList.remove('open-4852');
    sheet.classList.remove('open-4852');
    backdrop.setAttribute('aria-hidden', 'true');
    sheet.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('toss-sheet-open-4852');
    syncActive();
    if (refocus) {
      var moreBtn = tabbar.querySelector('[data-toss-nav4852="more"]');
      if (moreBtn) { try { moreBtn.focus({ preventScroll: true }); } catch (e) {} }
    }
  }

  /* ---------- 이벤트 ---------- */
  tabbar.addEventListener('click', function (ev) {
    var btn = ev.target.closest ? ev.target.closest('[data-toss-nav4852]') : null;
    if (!btn) return;
    var key = btn.getAttribute('data-toss-nav4852');
    if (key === 'more') { openSheet(); return; }
    if (key === 'home') {
      clickRealTab(HOME_TAB);
      syncActive();
      return;
    }
    var grp = GROUPS[key];
    if (!grp) return;
    var cur = currentTab();
    if (grp.tabs.indexOf(cur) >= 0) {
      /* 이미 그 그룹 안이면 맨 위로 (토스 앱 탭 동작) */
      try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
      return;
    }
    var target = lastInGroup[key] && grp.tabs.indexOf(lastInGroup[key]) >= 0 ? lastInGroup[key] : grp.tabs[0];
    clickRealTab(target);
    syncActive();
  });

  subgWrap.addEventListener('click', function (ev) {
    var btn = ev.target.closest ? ev.target.closest('[data-toss-goto4852]') : null;
    if (!btn) return;
    var id = btn.getAttribute('data-toss-goto4852');
    clickRealTab(id);
    syncActive();
  });

  sheet.addEventListener('click', function (ev) {
    if (ev.target.closest && ev.target.closest('#tossSheetClose4852')) { closeSheet(true); return; }
    var item = ev.target.closest ? ev.target.closest('[data-toss-sheetgoto4852]') : null;
    if (item) {
      var id = item.getAttribute('data-toss-sheetgoto4852');
      closeSheet(false);
      clickRealTab(id);
      syncActive();
    }
  });
  backdrop.addEventListener('click', function () { closeSheet(true); });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && sheetOpen) { closeSheet(true); }
  });

  /* + 버튼: 기존 "거래등록" 버튼의 .click() 을 그대로 호출 */
  fab.addEventListener('click', function () {
    var real = document.querySelector('.topbar .desktop-actions .primary-btn') ||
               document.querySelector('.topbar .primary-btn.mobile-only') ||
               document.querySelector('.topbar .primary-btn');
    if (real) { real.click(); return; }
    if (typeof window.openQuickMenu === 'function') window.openQuickMenu();
  });

  /* 기존 탭이 바뀌면(body[data-active-tab351]) 새 네비 상태도 따라 갱신 */
  if (window.MutationObserver) {
    new MutationObserver(function () { syncActive(); })
      .observe(document.body, { attributes: true, attributeFilter: ['data-active-tab351'] });
  }

  mount();
  syncActive();
})();

/* ==========================================================================
   49차 v2 — 앱형 UI 보조 (설명 ⓘ 토글 · 월 표시 라벨 · 남은 설명 접기)
   - DOM에 버튼/라벨만 추가하고 기존 텍스트·숫자·핸들러는 건드리지 않습니다.
   - 새로 붙는 버튼은 글자 없는 SVG 아이콘만 씁니다(textContent 변화 0).
   ========================================================================== */
(function () {
  'use strict';
  if (window.__tossV2Ui4852) return;
  window.__tossV2Ui4852 = true;

  var INFO_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 11v5"></path><path d="M12 7.5h.01"></path></svg>';

  /* ---------- 1) 홈 요약 카드 ⓘ 버튼 (설명은 기본 접힘) ---------- */
  function markStatButtons() {
    var stats = document.querySelectorAll('#monthlySummary351 > .stat');
    for (var i = 0; i < stats.length; i += 1) {
      var stat = stats[i];
      if (stat.querySelector(':scope > .toss-info-btn-4852')) continue;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toss-info-btn-4852' + (stat.id === 'budgetStat' ? ' budget-advance-link-4852' : '');
      btn.title = '설명 보기';
      btn.setAttribute('aria-label', '설명 보기');
      btn.setAttribute('aria-expanded', 'false');
      btn.innerHTML = INFO_SVG;
      (function (statEl, b) {
        b.addEventListener('click', function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          var open = !statEl.classList.contains('toss-open-4852');
          statEl.classList.toggle('toss-open-4852', open);
          b.setAttribute('aria-expanded', String(open));
          b.title = open ? '설명 접기' : '설명 보기';
          b.setAttribute('aria-label', open ? '설명 접기' : '설명 보기');
        });
      })(stat, btn);
      stat.appendChild(btn);
    }
  }

  /* ---------- 2) 월 표시 오버레이 (12월 2026) ---------- */
  function syncMonthOverlay() {
    var inputs = document.querySelectorAll('input[type="month"]');
    for (var n = 0; n < inputs.length; n += 1) {
      var input = inputs[n];
      var host = input.closest ? input.closest('.month-picker-276, .month-day-control-361') : null;
      if (!host) continue;
      var v = input.value || '';
      var label = '월 선택', year = '';
      if (/^\d{4}-\d{2}$/.test(v)) { label = Number(v.slice(5, 7)) + '월'; year = v.slice(0, 4); }
      if (host.classList.contains('month-day-control-361')) {
        /* 패널 안 날짜칸은 글자(textContent)를 건드리지 않고 CSS attr() 로만 표시 */
        var txt = year ? (label + ' ' + year) : label;
        if (host.getAttribute('data-toss-month-4852') !== txt) host.setAttribute('data-toss-month-4852', txt);
        host.classList.add('toss-month-host-4852');
        var ir0 = input.getBoundingClientRect(), hr0 = host.getBoundingClientRect();
        if (ir0.width > 0 && hr0.width > 0) {
          host.style.setProperty('--toss-month-left', Math.round(ir0.left - hr0.left) + 'px');
          host.style.setProperty('--toss-month-width', Math.round(ir0.width) + 'px');
        }
        continue;
      }
      var ov = host.querySelector('.toss-month-ov-4852');
      if (!ov) {
        ov = document.createElement('span');
        ov.className = 'toss-month-ov-4852';
        ov.setAttribute('aria-hidden', 'true');
        ov.innerHTML = '<b></b><i></i>';
        host.appendChild(ov);
      }
      var b = ov.querySelector('b'), it = ov.querySelector('i');
      var full = year ? (year + '년 ' + label) : label;
      if (b.textContent !== full) b.textContent = full;
      if (it.textContent !== '') it.textContent = '';
      var ir = input.getBoundingClientRect(), hr = host.getBoundingClientRect();
      if (ir.width > 0 && hr.width > 0) {
        ov.style.left = Math.round(ir.left - hr.left) + 'px';
        ov.style.width = Math.round(ir.width) + 'px';
      }
    }
  }

  /* ---------- 3) 남은 안내 문장 접기 (기존 ⓘ(312) 방식 재사용) ---------- */
  var EXPLAIN_SEL = [
    '.auto-funding-toolbar-4734 .meta',
    '.auto-funding-reserve-note-4734',
    '.auto-funding-status-4734',
    '.auto-funding-save-row-4736 > span',
    '.investment-expense-kind-note-409',
    '#nextRecurringMonthLabel.subtle',
    '#recurringCalendarMonthLabel300.subtle',
    '.tab-order-note-386',
    '#budget .budget-subpanel .section-head .subtle',
    '#settings .settings-box .collapse-body-320 > p',
    '#settings .settings-box > p'
  ].join(',');

  function ensureBoxInfoButton(box) {
    var head = box.querySelector(':scope > .section-head, :scope > .settings-title-row-315');
    var btn = null;
    if (head) btn = head.querySelector('.info-toggle-312, .info-toggle-313, .toss-info-toggle-4852');
    if (!btn) btn = box.querySelector(':scope > .toss-info-toggle-4852');
    if (btn) return btn;
    btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'toss-info-toggle-4852';
    btn.title = '설명 보기';
    btn.setAttribute('aria-label', '설명 펼치기');
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = INFO_SVG;
    btn.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      var open = !box.classList.contains('info-open-312');
      box.classList.toggle('info-open-312', open);
      btn.classList.toggle('active-312', open);
      btn.setAttribute('aria-expanded', String(open));
      btn.title = open ? '설명 접기' : '설명 보기';
      btn.setAttribute('aria-label', open ? '설명 접기' : '설명 펼치기');
    });
    if (head) head.appendChild(btn); else box.appendChild(btn);
    box.classList.add('has-info-312');
    return btn;
  }

  function markExplains() {
    var els = document.querySelectorAll(EXPLAIN_SEL);
    for (var i = 0; i < els.length; i += 1) {
      var el = els[i];
      if (el.classList.contains('toss-explain-4852')) continue;
      if (!String(el.textContent || '').trim()) continue;
      var box = el.closest ? el.closest('.settings-box, .section') : null;
      if (!box) continue;
      el.classList.add('toss-explain-4852');
      ensureBoxInfoButton(box);
    }
  }

  /* ---------- 4) 스캔 예약(렌더링 후 자동 재적용) ---------- */
  var timer = null;
  function scheduleScan() {
    if (timer) return;
    timer = setTimeout(function () {
      timer = null;
      try { markStatButtons(); } catch (e) {}
      try { markExplains(); } catch (e) {}
      try { syncMonthOverlay(); } catch (e) {}
    }, 220);
  }

  function bindMonth() {
    var input = document.getElementById('mainMonth');
    if (!input || input.dataset.tossV2Month4852 === '1') return;
    input.dataset.tossV2Month4852 = '1';
    input.addEventListener('change', function () { setTimeout(syncMonthOverlay, 30); });
    input.addEventListener('input', function () { setTimeout(syncMonthOverlay, 30); });
  }

  function init() {
    bindMonth();
    syncMonthOverlay();
    scheduleScan();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  window.addEventListener('resize', function () { setTimeout(syncMonthOverlay, 60); });
  window.addEventListener('load', function () { setTimeout(scheduleScan, 300); });
  setTimeout(scheduleScan, 800);
  setTimeout(scheduleScan, 2000);
  setTimeout(scheduleScan, 4000);

  var lastMonthValue = null;
  setInterval(function () {
    var input = document.getElementById('mainMonth');
    if (input && input.value !== lastMonthValue) {
      lastMonthValue = input.value;
      bindMonth();
    }
    try { syncMonthOverlay(); } catch (e) {}
  }, 800);

  if (window.MutationObserver) {
    new MutationObserver(function () { setTimeout(syncMonthOverlay, 60); })
      .observe(document.body, { attributes: true, attributeFilter: ['data-active-tab351'] });
  }

  if (window.MutationObserver) {
    var mo = new MutationObserver(scheduleScan);
    mo.observe(document.body, { childList: true, subtree: true });
  }
})();

/* ==========================================================================
   49차 PR #5 — 모바일 거래내역 행 보조 (날짜 표시 속성 · 1탭 펼침 / 2탭 수정)
   - 기존 행의 텍스트·버튼·onclick 핸들러는 그대로 둡니다.
   - ⋯ 버튼은 없앴습니다. 모바일(<=640px)에서만 행을 1번 누르면 펼쳐지고(class 토글),
     이미 펼쳐진 행을 다시 누르면 기존 onclick(수정 화면)이 그대로 실행됩니다.
   ========================================================================== */
(function () {
  'use strict';
  if (window.__tossV4Rows4852) return;
  window.__tossV4Rows4852 = true;

  var ROW_SEL = '#purchaseTable tbody > tr.editable-row-277';
  var mq = window.matchMedia ? window.matchMedia('(max-width:640px)') : null;
  function isMobile() { return mq ? mq.matches : window.innerWidth <= 640; }

  function scan() {
    var rows = document.querySelectorAll(ROW_SEL);
    for (var i = 0; i < rows.length; i += 1) {
      var tr = rows[i];
      var dateTd = tr.querySelector(':scope > td[data-label="날짜"]');
      if (dateTd) {
        var d = (dateTd.textContent || '').trim();
        var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
        var short = m ? (m[2] + '-' + m[3]) : d;
        if (dateTd.getAttribute('data-toss-short-4852') !== short) dateTd.setAttribute('data-toss-short-4852', short);
      }
      /* 예전 버전의 ⋯ 버튼이 남아 있으면 제거 */
      var old = tr.querySelector(':scope > .toss-row-more-4852');
      if (old && old.parentNode) old.parentNode.removeChild(old);
      /* 줄바꿈용 장식 빈 칸(텍스트 없음 · PC에서는 숨김) */
      ['1', '2'].forEach(function (k) {
        if (tr.querySelector(':scope > .toss-row-brk-4852[data-toss-brk4852="' + k + '"]')) return;
        var brk = document.createElement('span');
        brk.className = 'toss-row-brk-4852';
        brk.setAttribute('data-toss-brk4852', k);
        brk.setAttribute('aria-hidden', 'true');
        tr.appendChild(brk);
      });
    }
  }

  function closeOthers(except) {
    var open = document.querySelectorAll(ROW_SEL + '.toss-open-4852');
    for (var i = 0; i < open.length; i += 1) {
      if (open[i] === except) continue;
      open[i].classList.remove('toss-open-4852');
      open[i].setAttribute('aria-expanded', 'false');
    }
  }

  /* 캡처 단계: 펼쳐지지 않은 행을 1번 누르면 펼침만 하고, 기존 onclick(수정 화면)은 막습니다.
     이미 펼쳐진 행이면 가로채지 않아 기존 행 onclick(openDetailEditor277 → editPurchase)이 그대로 실행됩니다.
     행 안의 버튼(수정·결제취소·삭제)은 원래 핸들러가 실행되도록 건드리지 않습니다. */
  document.addEventListener('click', function (ev) {
    if (!isMobile()) return;
    var t = ev.target;
    if (!t || !t.closest) return;
    if (t.closest('button, a, input, select, textarea, label')) return;
    var tr = t.closest(ROW_SEL);
    if (!tr) return;
    if (tr.classList.contains('toss-open-4852')) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
    closeOthers(tr);
    tr.classList.add('toss-open-4852');
    tr.setAttribute('aria-expanded', 'true');
  }, true);

  var timer = null;
  function schedule() {
    if (timer) return;
    timer = setTimeout(function () { timer = null; try { scan(); } catch (e) {} }, 140);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule);
  else schedule();
  window.addEventListener('load', function () { setTimeout(scan, 200); });
  setTimeout(scan, 600);
  setTimeout(scan, 1500);
  setTimeout(scan, 3000);

  if (window.MutationObserver) {
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  }
})();
/* ==========================================================================
   49차 v6 — 미니앱 톤 보조 (홈 3덩어리 묶기 · 예산 진행바 · 모바일 헤더)
   - 기존 노드의 위치만 옮겨 시각적으로 묶습니다.
   - 텍스트·숫자·onclick 핸들러·계산·저장 로직은 전혀 건드리지 않습니다.
   ========================================================================== */
(function () {
  'use strict';
  if (window.__tossV6Tone4860) return;
  window.__tossV6Tone4860 = true;

  var INFO_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 11v5"></path><path d="M12 7.5h.01"></path></svg>';

  function ensureStatInfo(stat) {
    if (!stat) return;
    if (stat.querySelector(':scope > .toss-info-btn-4852')) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'toss-info-btn-4852' + (stat.id === 'budgetStat' ? ' budget-advance-link-4852' : '');
    btn.title = '설명 보기';
    btn.setAttribute('aria-label', '설명 보기');
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = INFO_SVG;
    btn.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      var open = !stat.classList.contains('toss-open-4852');
      stat.classList.toggle('toss-open-4852', open);
      btn.setAttribute('aria-expanded', String(open));
      btn.title = open ? '설명 접기' : '설명 보기';
      btn.setAttribute('aria-label', open ? '설명 접기' : '설명 보기');
    });
    stat.appendChild(btn);
  }

  /* ---------- 1) 홈 3덩어리 ---------- */
  function buildChunks() {
    var summary = document.getElementById('monthlySummary351');
    if (!summary || !summary.parentNode) return;
    var budget = document.getElementById('budgetStat');
    var consEl = document.getElementById('statConsumption');
    var incEl = document.getElementById('statIncome');
    var savEl = document.getElementById('statSavings');
    var cardEl = document.getElementById('statCardDue');
    if (!budget || !consEl) return;
    var consStat = consEl.closest ? consEl.closest('.stat') : null;
    var incStat = incEl && incEl.closest ? incEl.closest('.stat') : null;
    var savStat = savEl && savEl.closest ? savEl.closest('.stat') : null;
    var cardStat = cardEl && cardEl.closest ? cardEl.closest('.stat') : null;
    if (!consStat) return;

    var wrap = document.getElementById('tossChunks4860');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'tossChunks4860';
      wrap.className = 'toss-chunks-4860';
      summary.parentNode.insertBefore(wrap, summary);
    }
    var hero = document.getElementById('tossHero4860');
    if (!hero) {
      hero = document.createElement('section');
      hero.id = 'tossHero4860';
      hero.className = 'toss-card-4860 toss-hero-4860';
      hero.setAttribute('aria-label', '이번 달 요약');
      var main = document.createElement('div');
      main.id = 'tossHeroMain4860';
      main.className = 'toss-hero-main-4860';
      var strip = document.createElement('div');
      strip.id = 'tossHeroStrip4860';
      strip.className = 'toss-hero-strip-4860';
      hero.appendChild(main);
      hero.appendChild(strip);
    }
    var alerts = document.getElementById('tossAlerts4860');
    if (!alerts) {
      alerts = document.createElement('section');
      alerts.id = 'tossAlerts4860';
      alerts.className = 'toss-card-4860 toss-alerts-4860';
      alerts.setAttribute('aria-label', '알림');
    }
    var bchunk = document.getElementById('tossBudget4860');
    if (!bchunk) {
      bchunk = document.createElement('section');
      bchunk.id = 'tossBudget4860';
      bchunk.className = 'toss-card-4860 toss-budget-4860';
      bchunk.setAttribute('aria-label', '남은 예산');
    }
    /* 48.53차: [12월 소비 | 12월 남은 예산] 한 박스 통합 + 그 아래 연회색 띠 + 알림 한 장 */
    if (wrap.children[0] !== hero || wrap.children[1] !== alerts || (bchunk && wrap.children[2] !== bchunk)) {
      wrap.appendChild(hero);
      wrap.appendChild(alerts);
      if (bchunk) wrap.appendChild(bchunk);
    }

    var mainEl = document.getElementById('tossHeroMain4860');
    var stripEl = document.getElementById('tossHeroStrip4860');
    if (mainEl && consStat.parentNode !== mainEl) mainEl.appendChild(consStat);
    if (mainEl && budget.parentNode !== mainEl) mainEl.appendChild(budget);
    [incStat, savStat, cardStat].forEach(function (s) { if (s && stripEl && s.parentNode !== stripEl) stripEl.appendChild(s); });
    ['budgetRolloverReminder401', 'plannedIncomeReminder436', 'cardPaymentReminder448', 'fixedRecurringReminder422', 'transferReminder365'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el && el.parentNode !== alerts) alerts.appendChild(el);
    });
    /* 통합 카드로 옮긴 뒤 남는 옛 '남은 예산' 카드 껍데기는 빈 채로 숨김 */
    if (bchunk && bchunk.style.display !== 'none') bchunk.style.display = 'none';

    // 원래 요약 박스는 빈 껍데기만 남으므로 숨김
    summary.style.display = 'none';

    [consStat, incStat, savStat, cardStat, budget].forEach(ensureStatInfo);
    ensureBudgetBar();
    ensureEyeButton();
    applyHideState();
  }

  /* ---------- 금액 숨김 토글 (UI 전용 키 · 시각 마스킹만, DOM 텍스트/데이터 무변경) ---------- */
  var HIDE_KEY = 'toss-ui-hide-amounts-4852';
  var hideAmounts = false;
  try { hideAmounts = localStorage.getItem(HIDE_KEY) === '1'; } catch (e) {}
  var EYE_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.8 12s3.4-6.2 9.2-6.2S21.2 12 21.2 12s-3.4 6.2-9.2 6.2S2.8 12 2.8 12Z"></path><circle cx="12" cy="12" r="2.7"></circle></svg>';
  var EYE_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.2 4.2l15.6 15.6"></path><path d="M9.9 6.1A9.6 9.6 0 0 1 12 5.8c5.8 0 9.2 6.2 9.2 6.2a16.8 16.8 0 0 1-3.1 3.9"></path><path d="M6.3 7.4A16.4 16.4 0 0 0 2.8 12s3.4 6.2 9.2 6.2c1.2 0 2.3-.2 3.3-.6"></path><path d="M10 10a2.7 2.7 0 0 0 3.9 3.9"></path></svg>';

  function ensureEyeButton() {
    var hero = document.getElementById('tossHero4860');
    if (!hero) return null;
    var btn = document.getElementById('tossEyeBtn4852');
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'tossEyeBtn4852';
      btn.className = 'toss-eye-btn-4852';
      btn.setAttribute('aria-pressed', 'false');
      btn.addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        hideAmounts = !hideAmounts;
        try { localStorage.setItem(HIDE_KEY, hideAmounts ? '1' : '0'); } catch (e) {}
        applyHideState();
      });
      hero.appendChild(btn);
    } else if (btn.parentNode !== hero) {
      hero.appendChild(btn);
    }
    return btn;
  }

  function applyHideState() {
    var on = !!hideAmounts;
    if (document.body && document.body.classList.contains('toss-hide-amt-4852') !== on) {
      document.body.classList.toggle('toss-hide-amt-4852', on);
    }
    var btn = document.getElementById('tossEyeBtn4852');
    if (!btn) return;
    var state = on ? 'hidden' : 'shown';
    if (btn.getAttribute('data-toss-eye-state-4852') === state) return;
    btn.setAttribute('data-toss-eye-state-4852', state);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.setAttribute('aria-label', on ? '금액 보기' : '금액 숨기기');
    btn.title = on ? '금액 보기' : '금액 숨기기';
    btn.innerHTML = (on ? EYE_OFF : EYE_ON) + '<span>' + (on ? '보기' : '숨김') + '</span>';
  }

  /* ---------- 2) 남은 예산 진행바 — 1안 '아이폰 용량식' (표시 전용 · 계산식 변경 없음) ----------
     - 카드에 이미 표시된 숫자(statConsumption · statSavings · statBudget)를 그대로 읽어
       저축(#3182f6) · 소비(#4e5968) · 남음(#e5e8eb) / 초과(#e05246) 세그먼트로 나눕니다.
     - 계산식·state·저장은 건드리지 않습니다. 예산 기준이 0이거나 없으면 기존처럼 숨깁니다. */
  function budgetBarWonShort4902(n) {
    var v = Math.abs(Math.round(Number(n || 0)));
    if (v === 0) return '0원';
    if (v < 10000) return v.toLocaleString('ko-KR') + '원';
    return Math.round(v / 10000).toLocaleString('ko-KR') + '만';
  }
  function budgetBarWonParse4902(text) {
    var t = String(text || '').replace(/\s+/g, '');
    var neg = t.charAt(0) === '-';
    var m = /[\d,]+/.exec(t);
    if (!m) return 0;
    var n = Number(m[0].replace(/,/g, '')) || 0;
    return neg ? -n : n;
  }
  function ensureBudgetBar() {
    var budget = document.getElementById('budgetStat');
    var hero = document.getElementById('tossHero4860');
    var stripEl = document.getElementById('tossHeroStrip4860');
    if (!budget || !hero) return;
    var bar = hero.querySelector(':scope > .toss-budget-bar-4860');
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'toss-budget-bar-4860';
      bar.setAttribute('aria-hidden', 'true');
    }
    if (!bar.__segInit4902) {
      bar.__segInit4902 = true;
      bar.innerHTML = '<i class="toss-bar-seg-4902"></i><i class="toss-bar-seg-4902"></i><i class="toss-bar-seg-4902"></i>';
    }
    var legend = hero.querySelector(':scope > .toss-budget-legend-4902');
    if (!legend) {
      legend = document.createElement('div');
      legend.className = 'toss-budget-legend-4902';
      legend.id = 'tossBudgetLegend4902';
    }
    /* [금액 2열] → [진행바] → [범례] → [연회색 띠] 순서로 전체 폭 배치 */
    if (stripEl && stripEl.parentNode === hero) {
      if (bar.parentNode !== hero || bar.nextElementSibling !== legend || legend.nextElementSibling !== stripEl) {
        hero.insertBefore(bar, stripEl);
        hero.insertBefore(legend, stripEl);
      }
    } else {
      if (bar.parentNode !== hero) hero.appendChild(bar);
      if (legend.parentNode !== hero) hero.appendChild(legend);
    }
    /* 예전 위치(예산 stat 안)에 남은 막대·범례 제거 */
    var old = budget.querySelector(':scope > .toss-budget-bar-4860');
    if (old && old !== bar && old.parentNode) old.parentNode.removeChild(old);
    var oldLegend = budget.querySelector(':scope > .toss-budget-legend-4902');
    if (oldLegend && oldLegend !== legend && oldLegend.parentNode) oldLegend.parentNode.removeChild(oldLegend);

    /* 예산 기준: 기존처럼 설명 줄(statBudgetSub)의 '예산 기준 N원'을 그대로 읽음 */
    var sub = document.getElementById('statBudgetSub');
    var subText = sub ? (sub.textContent || '') : '';
    var mb = /예산 기준\s*([\d,]+)\s*원/.exec(subText);
    var base = mb ? Number(mb[1].replace(/,/g, '')) : 0;

    /* 카드에 표시된 금액 그대로(월 보기·날짜 보기 모두 같은 값): 소비 · 저축 · 남은 예산 */
    var consumeEl = document.getElementById('statConsumption');
    var savingEl = document.getElementById('statSavings');
    var budgetEl = document.getElementById('statBudget');
    var consume = Math.abs(budgetBarWonParse4902(consumeEl ? consumeEl.textContent : ''));
    var saving = Math.max(0, budgetBarWonParse4902(savingEl ? savingEl.textContent : ''));
    var remainSigned = budgetBarWonParse4902(budgetEl ? budgetEl.textContent : '');
    var isDeficit = remainSigned < 0 || (budget.classList && budget.classList.contains('negative-budget'));
    var exceed = isDeficit ? Math.abs(remainSigned) : 0;
    var left = (!isDeficit && remainSigned > 0) ? remainSigned : 0;
    var total = saving + consume + (isDeficit ? exceed : left);
    var ok = base > 0 && total > 0;

    /* !important CSS(display:block)를 이기도록 클래스로 숨김 */
    bar.className = 'toss-budget-bar-4860' + (ok ? '' : ' is-hidden-4902');
    legend.className = 'toss-budget-legend-4902' + (ok ? '' : ' is-hidden-4902');
    if (!ok) return;

    var segs = bar.children;
    function setSeg4902(el, amount, cls) {
      if (!el) return;
      var show = amount > 0;
      el.style.display = show ? '' : 'none';
      el.className = 'toss-bar-seg-4902' + (cls ? ' ' + cls : '');
      el.style.flexGrow = show ? String(amount / total) : '0';
    }
    setSeg4902(segs[0], saving, 'is-save-4902');
    setSeg4902(segs[1], consume, 'is-spend-4902');
    if (isDeficit) setSeg4902(segs[2], exceed, 'is-over-4902');
    else setSeg4902(segs[2], left, 'is-left-4902');

    var pct = function (amount) { return Math.round(amount / total * 100); };
    var parts = [];
    parts.push('<span class="tb-leg-4902"><i class="tb-dot-4902 is-save-4902"></i>저축 ' + pct(saving) + '% · <span class="tb-amt-4902">' + budgetBarWonShort4902(saving) + '</span></span>');
    parts.push('<span class="tb-leg-4902"><i class="tb-dot-4902 is-spend-4902"></i>소비 ' + pct(consume) + '% · <span class="tb-amt-4902">' + budgetBarWonShort4902(consume) + '</span></span>');
    if (isDeficit) parts.push('<span class="tb-leg-4902 is-over-4902"><i class="tb-dot-4902 is-over-4902"></i>초과 <span class="tb-amt-4902">' + budgetBarWonShort4902(exceed) + '</span></span>');
    else parts.push('<span class="tb-leg-4902"><i class="tb-dot-4902 is-left-4902"></i>남음 ' + pct(left) + '% · <span class="tb-amt-4902">' + budgetBarWonShort4902(left) + '</span></span>');
    var legendHtml = parts.join('');
    if (legend.__html4902 !== legendHtml) { legend.innerHTML = legendHtml; legend.__html4902 = legendHtml; }
  }

  /* ---------- 3) 모바일 헤더: 월 이동을 상단 바 안으로 ---------- */
  var mq = window.matchMedia ? window.matchMedia('(max-width:640px)') : null;

  function syncHeaderDot() {
    var dot = document.getElementById('tossHdrDot4860');
    if (!dot) return;
    var cd = document.getElementById('cloudDot');
    var cls = 'toss-hdr-dot-4860';
    if (cd && cd.classList.contains('online')) cls += ' online';
    else if (cd && cd.classList.contains('syncing')) cls += ' syncing';
    if (dot.className !== cls) dot.className = cls;
  }

  function arrangeHeader() {
    var topbar = document.querySelector('.app .topbar');
    var monthRow = document.querySelector('.app .month-row.month-nav-276');
    if (!topbar || !monthRow) return;
    var mobile = mq ? mq.matches : window.innerWidth <= 640;
    var actions = topbar.querySelector('.topbar-actions-4731');
    if (mobile) {
      if (monthRow.parentNode !== topbar) topbar.insertBefore(monthRow, actions || null);
      var dot = document.getElementById('tossHdrDot4860');
      if (!dot) {
        dot = document.createElement('span');
        dot.id = 'tossHdrDot4860';
        dot.className = 'toss-hdr-dot-4860';
        dot.setAttribute('aria-hidden', 'true');
        topbar.insertBefore(dot, actions || null);
      }
      syncHeaderDot();
    } else {
      if (monthRow.parentNode === topbar) {
        var cloudBar = topbar.parentNode ? topbar.parentNode.querySelector('.cloud-bar') : null;
        if (cloudBar && cloudBar.parentNode) cloudBar.parentNode.insertBefore(monthRow, cloudBar.nextSibling);
        else if (topbar.parentNode) topbar.parentNode.insertBefore(monthRow, topbar.nextSibling);
      }
      var d = document.getElementById('tossHdrDot4860');
      if (d && d.parentNode) d.parentNode.removeChild(d);
    }
  }

  /* ---------- 4) 렌더 후 재적용 ---------- */
  var timer = null;
  function run() {
    try { arrangeHeader(); } catch (e) {}
    try { buildChunks(); } catch (e) {}
    try { applyHideState(); } catch (e) {}
  }
  function schedule() {
    if (timer) return;
    timer = setTimeout(function () { timer = null; run(); }, 160);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
  window.addEventListener('load', function () { setTimeout(run, 200); });
  setTimeout(run, 500);
  setTimeout(run, 1200);
  setTimeout(run, 2500);
  setTimeout(run, 4500);
  if (mq) {
    if (mq.addEventListener) mq.addEventListener('change', function () { setTimeout(run, 30); });
    else if (mq.addListener) mq.addListener(function () { setTimeout(run, 30); });
  }
  window.addEventListener('resize', function () { setTimeout(arrangeHeader, 60); });
  setInterval(function () { try { ensureBudgetBar(); try { syncHeaderDot(); } catch (e) {} } catch (e) {} }, 900);

  if (window.MutationObserver) {
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  }
})();

/* ==========================================================================
   48.54차 PR#6 — '월 소비 · 결제수단별' 팝업에 소득·통장입금·통장출금이 섞이던 문제 수정
   - 원인: 4720·4760b 보정이 allMonthlySpendingRows275 를 allMonthlyRows310 으로 덮어 써서
     (소득·통장입금·통장출금 행 포함) paymentMethodGroups278 이 그 행들까지 그룹·합산함.
     그래서 카드/통장 합계는 맞아도 전체 합계가 5천만 원대로 부풀고 같은 계좌가 여러 줄로 중복.
   - 수정: 기존 계산식·원본 함수·Firebase 경로·저장 키는 그대로 두고, 주입 레이어에서
     결제수단별 팝업 함수 3개가 실행되는 동안에만 allMonthlySpendingRows275 가
     실제 소비 행(kind==='card'|'account' && flowType==='expense' && !raw.excludeFromExpense388)만
     돌려주도록 감쌉니다. ('월 총내역'의 소비 합계와 같은 기준 — 대여금·투자지출 제외)
   ========================================================================== */
(function () {
  'use strict';
  if (window.__pr6SpendingOnly4854) return;
  window.__pr6SpendingOnly4854 = true;

  var baseSpendingRows = window.allMonthlySpendingRows275;

  function spendingOnlyRows(month) {
    var rows = typeof baseSpendingRows === 'function' ? baseSpendingRows(month) : [];
    if (!Array.isArray(rows)) return [];
    return rows.filter(function (r) {
      if (!r) return false;
      if (r.kind !== 'card' && r.kind !== 'account') return false;
      if (r.flowType !== 'expense') return false;
      if (r.raw && r.raw.excludeFromExpense388) return false;
      return true;
    });
  }

  function withSpendingOnly(fn) {
    return function () {
      var prev = window.allMonthlySpendingRows275;
      window.allMonthlySpendingRows275 = spendingOnlyRows;
      try {
        return fn.apply(this, arguments);
      } finally {
        window.allMonthlySpendingRows275 = prev;
      }
    };
  }

  ['paymentMethodGroups278', 'showMonthlySpendingGroups278', 'openMonthlySpendingSourceBreakdown278'].forEach(function (name) {
    if (typeof window[name] === 'function') window[name] = withSpendingOnly(window[name]);
  });
})();

/* ==========================================================================
   48.55차 PR #7 — ① 12월 저축 내역 팝업 합계·목록 일치  ② All 행 접기/펼치기 토글
   - 기존 본문·계산식·Firebase 경로·저장 키는 0줄 변경합니다.
   - 이 주입 레이어(#toss-ui-shell-4852) 안에서만 동작을 보정합니다.
   ========================================================================== */

/* ① 12월 저축 내역 팝업(openMonthlyDetail('savings'))만 감싸서
      위쪽 합계(예정=plannedSavingsForMonth / 완료=completedSavingsForMonth)와
      아래 목록의 합계가 1원도 다르지 않도록 행을 구성합니다.
      - 활성 고정저축(이체 예정 / 이체 완료, 이번 달 금액 수정 포함)
      - 일회성 저축(oneTimeSavings4791) — 예정(예산 차감)과 완료 합계에 함께 반영되는 항목 구분 표시
      - 비활성·삭제·기간 외·이번 달 취소된 고정저축의 이미 완료된 이체(완료 합계에만 반영)  */
(function () {
  'use strict';
  if (window.__pr7SavingsModalSync4855) return;
  window.__pr7SavingsModalSync4855 = true;

  var baseOpen = window.openMonthlyDetail;
  if (typeof baseOpen !== 'function') return;

  var ONE_FLAG = 'oneTimeSavings4791';
  var MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

  function arr(v) { return Array.isArray(v) ? v : []; }
  function num(v) { var x = Number(v || 0); return isFinite(x) ? x : 0; }
  function pos(v) { var x = num(v); return x > 0 ? x : 0; }
  function wonOr(v) { return typeof window.won === 'function' ? window.won(v) : (Number(v || 0).toLocaleString('ko-KR') + '원'); }
  function accountName(id, fallback) {
    try {
      var a = typeof window.accountById === 'function' ? window.accountById(id) : null;
      return (a && a.name) || fallback;
    } catch (e) { return fallback; }
  }
  function targetOf(item, flow) {
    var srcId = item ? item.accountId : (flow ? flow.accountId : '');
    var dstId = item ? item.targetAccountId : (flow ? flow.targetAccountId : '');
    return accountName(srcId, '출금통장') + ' → ' + accountName(dstId, '입금통장');
  }
  function skipped(id, m) {
    try { return typeof window.recurringSavingsSkipped296 === 'function' && !!window.recurringSavingsSkipped296(id, m); }
    catch (e) { return false; }
  }
  function flowFor(id, m) {
    try {
      if (typeof window.recurringSavingsFlow297 === 'function') return window.recurringSavingsFlow297(id, m) || null;
    } catch (e) {}
    var flows = arr(state && state.cashflows);
    for (var i = 0; i < flows.length; i += 1) {
      var f = flows[i];
      if (f && f.recurringSavings && f.recurringItemId === id && (f.recurringMonth === m || String(f.date || '').slice(0, 7) === m)) return f;
    }
    return null;
  }
  function isInMonth(f, m) { return !!f && String(f.date || '').slice(0, 7) === m; }
  function isOneTime(f) { return !!f && f[ONE_FLAG] === true && f.type === 'transfer'; }
  /* completedSavingsForMonth 최종 정의 = savingsRowsForMonth(월) + 일회성 저축 */
  function aContrib(f, m) { return f && f.type === 'transfer' && f.recurringSavings && isInMonth(f, m) ? num(f.amount) : 0; }
  function bContrib(f, m) { return isOneTime(f) && isInMonth(f, m) ? pos(f.amount) : 0; }
  /* plannedSavingsForMonth 최종 정의의 일회성 저축 몫(oneTimeBudgetSaving4794)과 같은 조건 */
  function oneTimeBudgetOk(f, m) {
    if (!MONTH_RE.test(String(m || ''))) return false;
    if (!f || f[ONE_FLAG] !== true || f.type !== 'transfer') return false;
    if (String(f.date || '').slice(0, 7) !== m) return false;
    if (f.savingsBudgetExcluded4821 === true) return false;
    if (!f.accountId || f.accountId !== f.targetAccountId) return false;
    if (!f.id) return false;
    return num(f.amount) > 0;
  }

  var BD_PAID = '<span class="badge paid">이체 완료</span>';
  var BD_PLAN = '<span class="badge unpaid">이체 예정</span>';
  var BD_ONE = '<span class="badge transfer">일회성 저축</span>';
  var BD_FIXED = '<span class="badge fixed">고정저축</span>';

  function buildRows(m) {
    var items = arr(state && state.recurringItems);
    var flows = arr(state && state.cashflows);
    var itemById = {};
    items.forEach(function (r) { if (r && r.id && !itemById[r.id]) itemById[r.id] = r; });

    var rows = [];
    var claimedBy = {};
    var creditedA = {};
    var seenOneTimeBudgetIds = {};

    /* (1) 예정 합계의 고정저축 몫: 활성 · 기간 안 · 이번 달 취소 아님 */
    items.forEach(function (r) {
      if (!r || r.type !== 'savings' || !r.active) return;
      if (!(r.startMonth <= m)) return;
      if (r.endMonth && !(r.endMonth >= m)) return;
      if (skipped(r.id, m)) return;
      var done = flowFor(r.id, m);
      var amount = num(done ? done.amount : r.amount);
      var base = num(r.amount);
      var notes = [targetOf(r, done), done ? '이체 완료' : '이체 예정', '고정저축'];
      if (done && amount !== base) notes.push('기본 ' + wonOr(base) + ' → 이번 달 ' + wonOr(amount));
      var row = {
        group: 0,
        order: Number(r.day || 0),
        item: r,
        flow: done,
        amount: amount,
        planned: true,
        completed: false,
        plannedAmt: amount,
        completedAmt: 0,
        title: (r.description || '고정저축'),
        badge: (done ? BD_PAID : BD_PLAN) + ' ' + BD_FIXED,
        meta: notes.join(' · '),
        editKind: 'recurring',
        editId: r.id
      };
      rows.push(row);
      if (done) {
        var idx = flows.indexOf(done);
        if (idx >= 0 && !claimedBy[idx]) claimedBy[idx] = row;
      }
    });

    /* (2) 완료 합계: 고정저축 완료 이체(savingsRowsForMonth) + 일회성 저축 */
    flows.forEach(function (f, idx) {
      var a = aContrib(f, m);
      var b = bContrib(f, m);
      if (!a && !b) return;
      var plannedRow = claimedBy[idx];
      if (plannedRow && !creditedA[idx]) {
        creditedA[idx] = true;
        if (a) { plannedRow.completedAmt += a; plannedRow.completed = true; }
        if (b) {
          plannedRow.completedAmt += b;
          plannedRow.completed = true;
          if (oneTimeBudgetOk(f, m) && !seenOneTimeBudgetIds[f.id]) {
            seenOneTimeBudgetIds[f.id] = true;
            plannedRow.plannedAmt += num(f.amount);
          }
        }
        return;
      }
      var amount = a + b;
      if (isOneTime(f) && !a) {
        var budgetCounted = false;
        if (oneTimeBudgetOk(f, m) && !seenOneTimeBudgetIds[f.id]) {
          seenOneTimeBudgetIds[f.id] = true;
          budgetCounted = true;
        }
        var acc = accountName(f.accountId, '통장');
        var dst = accountName(f.targetAccountId, '통장');
        var route = f.accountId && f.targetAccountId && f.accountId !== f.targetAccountId ? (acc + ' → ' + dst) : acc;
        var budgetNote = f.savingsBudgetExcluded4821 === true
          ? '생활비 차감 없음'
          : (budgetCounted ? '예산 차감' : (f.accountId && f.accountId !== f.targetAccountId ? '통장 간 이체 · 예산 차감 아님' : '예산 차감 제외'));
        rows.push({
          group: 2,
          order: String(f.date || ''),
          item: null,
          flow: f,
          amount: b,
          planned: budgetCounted,
          completed: true,
          plannedAmt: budgetCounted ? num(f.amount) : 0,
          completedAmt: b,
          title: (f.description || '일회성 저축'),
          badge: BD_PAID + ' ' + BD_ONE,
          meta: route + ' · 이체 완료 · 일회성 저축 · ' + budgetNote,
          editKind: 'cashflow',
          editId: f.id
        });
        return;
      }
      /* 예정 목록에 없는 고정저축 완료 이체: 비활성 · 삭제 · 기간 외 · 취소 · 추가 이체 */
      var item = f.recurringItemId ? itemById[f.recurringItemId] : null;
      if (item && item.type !== 'savings') item = null;
      var reason;
      if (!item) reason = '삭제된 고정저축';
      else if (!item.active) reason = '비활성 고정저축';
      else if (!(item.startMonth <= m)) reason = '시작 전 고정저축';
      else if (item.endMonth && !(item.endMonth >= m)) reason = '종료된 고정저축';
      else if (skipped(item.id, m)) reason = '이번 달 취소된 고정저축';
      else reason = '추가 이체';
      rows.push({
        group: 1,
        order: String(f.date || ''),
        item: item,
        flow: f,
        amount: amount,
        planned: false,
        completed: true,
        plannedAmt: 0,
        completedAmt: a + b,
        title: (item && item.description) || f.description || '고정저축',
        badge: BD_PAID + ' <span class="badge fixed">' + reason + '</span>',
        meta: targetOf(item, f) + ' · 이체 완료 · ' + reason,
        editKind: item ? 'recurring' : 'cashflow',
        editId: item ? item.id : f.id
      });
    });

    rows.sort(function (x, y) {
      if (x.group !== y.group) return x.group - y.group;
      if (x.group === 0) return x.order - y.order;
      var ox = String(x.order || ''), oy = String(y.order || '');
      return ox < oy ? -1 : (ox > oy ? 1 : 0);
    });
    return rows;
  }

  function renderSavingsDetail(m) {
    if (typeof window.detailActionRow277 !== 'function' || typeof window.budgetMetrics27 !== 'function') return false;
    var body = document.getElementById('monthlyDetailBody');
    var summary = document.getElementById('monthlyDetailSummary');
    var title = document.getElementById('monthlyDetailTitle');
    if (!body || !summary || !title) return false;
    var s = window.budgetMetrics27(m);
    if (!s) return false;

    var rows = buildRows(m);
    title.textContent = Number(String(m).slice(5, 7)) + '월 저축 내역';
    var html = rows.map(function (row) {
      var node = window.detailActionRow277(row.title, row.amount, row.meta, row.editKind, row.editId, row.badge);
      return node.replace('type="button"',
        'type="button" data-pr7-savings-row="1"' +
        ' data-pr7-planned="' + (row.planned ? '1' : '0') + '"' +
        ' data-pr7-completed="' + (row.completed ? '1' : '0') + '"' +
        ' data-pr7-planned-amt="' + row.plannedAmt + '"' +
        ' data-pr7-completed-amt="' + row.completedAmt + '"');
    }).join('');
    summary.innerHTML = '예정 <b>' + wonOr(s.savingsPlanned) + '</b> · 완료 <b>' + wonOr(s.savingsCompleted) + '</b>';
    body.innerHTML = html || '<div class="empty">해당 월 저축 내역이 없습니다.</div>';

    try {
      var sumP = rows.reduce(function (acc, r) { return acc + (r.planned ? r.amount : 0); }, 0);
      var sumC = rows.reduce(function (acc, r) { return acc + (r.completed ? r.amount : 0); }, 0);
      if (sumP !== num(s.savingsPlanned) || sumC !== num(s.savingsCompleted)) {
        console.warn('PR7 저축 내역 목록 합계 확인:', sumP, s.savingsPlanned, sumC, s.savingsCompleted);
      }
    } catch (e) {}

    if (typeof window.openDialog === 'function') window.openDialog('monthlyDetailModal');
    return true;
  }

  window.openMonthlyDetail = function (kind) {
    if (kind === 'savings') {
      try {
        var input = document.getElementById('mainMonth');
        var m = (input && input.value) || (typeof window.currentMonth === 'function' ? window.currentMonth() : '');
        if (renderSavingsDetail(m)) return;
      } catch (e) {
        console.warn('PR7 저축 내역 팝업 보정 실패:', e);
      }
    }
    return baseOpen.apply(this, arguments);
  };
})();

/* ② All 탭 거래내역 행: 1번 탭 펼침(PR #5) → 같은 행을 다시 탭하면 접힘 토글
      - PR #5의 1탭 펼침/2탭 수정이 적용된 모바일 범위(max-width:640px)에서 동작합니다.
      - 행 안의 실제 버튼(수정 · 결제취소 · 삭제 등)은 원래 핸들러가 그대로 실행됩니다.
      - PR #5 리스너가 이미 등록된 뒤에 실행되도록 두 번째 캡처 리스너로 붙입니다.  */
(function () {
  'use strict';
  if (window.__pr7AllRowToggle4855) return;
  window.__pr7AllRowToggle4855 = true;

  var ROW_SEL = '#purchaseTable tbody > tr.editable-row-277';
  var mq = window.matchMedia ? window.matchMedia('(max-width:640px)') : null;
  function isMobile() { return mq ? mq.matches : window.innerWidth <= 640; }

  document.addEventListener('click', function (ev) {
    if (!isMobile()) return;
    var t = ev.target;
    if (!t || !t.closest) return;
    if (t.closest('button, a, input, select, textarea, label')) return;
    var tr = t.closest(ROW_SEL);
    if (!tr) return;
    /* 닫힌 행은 PR #5 리스너가 펼침 처리하며 그 리스너가 전파를 멈춥니다. 여기서는 열린 행만 접습니다. */
    if (!tr.classList.contains('toss-open-4852')) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
    tr.classList.remove('toss-open-4852');
    tr.setAttribute('aria-expanded', 'false');
  }, true);
})();

/* ==========================================================================
   48.56차 PR #8 — 1단계(감사 버그 1·2·3): 소비·소득·예산 계산 기준 통일
   - 기존 본문·계산식·Firebase 경로·저장 키는 0줄 변경합니다.
   - 이 주입 레이어(#toss-ui-shell-4852) 안에서 기존 함수를 감싸기만 합니다.
   - ① 소비 기준(대여금·투자지출 등 excludeFromExpense388 제외)을
        홈 상단 '월 소비' · All 달력 날짜 칸 · 날짜 상세 팝업까지 통일
        (기준: PR#6 결제수단별 팝업 · All 소비 칩 · 분류,통계 statsEntries)
   - ② AI 자산비서 '예산 상태'를 budgetMetrics27(m).remainingBudget 으로 연결
   - ③ 아영님 확정 규칙: 목적자금 자동 받을 돈과 연결된 수입은
        '연결된 지출이 소비로 잡혀 있을 때만' 소득에 포함, 아니면 제외
   ========================================================================== */
(function () {
  'use strict';
  if (window.__pr8CalcConsistency4856) return;
  window.__pr8CalcConsistency4856 = true;

  function num(v) { var n = Number(v || 0); return isFinite(n) ? n : 0; }
  function monthOf(dateStr) { return String(dateStr || '').slice(0, 7); }
  function lastDayOf(month) {
    try { return daysInMonth(month); }
    catch (e) { return new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate(); }
  }
  function wonText(v) {
    try { if (typeof won === 'function') return won(v); } catch (e) {}
    return num(v).toLocaleString('ko-KR') + '원';
  }
  function monthRange(month) {
    return { start: month + '-01', end: month + '-' + String(lastDayOf(month)).padStart(2, '0') };
  }

  /* ---------- 소비 기준 (v388 statsEntries · v443 All 소비 칩 · PR#6 결제수단별 팝업과 동일) ---------- */
  function isConsumedPurchase(p) { return !!p && !p.excludeFromExpense388; }
  function isConsumedExpenseFlow(f) { return !!f && f.type === 'expense' && !f.excludeFromExpense388; }

  function unifiedConsumption(month) {
    var r = monthRange(month), card = 0, direct = 0;
    (state.purchases || []).forEach(function (p) {
      if (!p || !p.date || p.date < r.start || p.date > r.end) return;
      if (!isConsumedPurchase(p)) return;
      card += num(p.totalAmount);
    });
    (state.cashflows || []).forEach(function (f) {
      if (!f || !f.date || f.date < r.start || f.date > r.end) return;
      if (!isConsumedExpenseFlow(f)) return;
      direct += num(f.amount);
    });
    var cancelCredit = (typeof window.consumptionCancelTotal4870 === 'function' ? window.consumptionCancelTotal4870(month) : 0);
    return card + direct - cancelCredit;
  }

  /* ---------- ③ 목적자금 자동 받을 돈 연결 수입의 소득 포함 규칙 ---------- */
  function debtById(id) {
    if (!id) return null;
    var debts = (state && state.debts) || [];
    for (var i = 0; i < debts.length; i += 1) if (debts[i] && debts[i].id === id) return debts[i];
    return null;
  }
  function linkedAutoPurposeDebt(flow) {
    if (!flow || flow.type !== 'income' || !flow.debtId) return null;
    var d = debtById(flow.debtId);
    return (d && d.autoPurposeReceivable) ? d : null;
  }
  /* 자동 받을 돈이 발생한 목적자금·달의 지출 중 '소비'로 잡혀 있는 지출이 있는지.
     소비 기준은 결제수단별 팝업·All 소비 칩·분류,통계와 같은 excludeFromExpense388 제외 기준. */
  function purposeSpendIsConsumed(debt) {
    if (!debt) return false;
    var fundId = debt.purposeFundId || '';
    var month = debt.purposeMonth || monthOf(debt.date);
    if (!fundId || !month) return false;
    var consumed = 0;
    (state.purchases || []).forEach(function (p) {
      if (!p || (p.budgetSource || 'personal') !== fundId) return;
      if (monthOf(p.date) !== month) return;
      if (!isConsumedPurchase(p)) return;
      consumed += num(p.totalAmount);
    });
    (state.cashflows || []).forEach(function (f) {
      if (!f || f.type !== 'expense') return;
      if ((f.budgetSource || 'personal') !== fundId) return;
      if (monthOf(f.date) !== month) return;
      if (!isConsumedExpenseFlow(f)) return;
      consumed += num(f.amount);
    });
    return consumed > 0;
  }
  function isIncomeCounted(flow) {
    if (!flow || flow.type !== 'income') return false;
    if (flow.excludeFromIncome) return false;
    var debt = linkedAutoPurposeDebt(flow);
    if (debt) return purposeSpendIsConsumed(debt);
    return true;
  }
  function countedIncomeFlows(start, end) {
    return (state.cashflows || []).filter(function (f) {
      if (!f || f.type !== 'income') return false;
      var d = String(f.date || '');
      return d >= start && d <= end && isIncomeCounted(f);
    });
  }
  function countedIncomeTotal(month) {
    var r = monthRange(month);
    return countedIncomeFlows(r.start, r.end).reduce(function (s, f) { return s + num(f.amount); }, 0);
  }
  function incomeIcon(flow) {
    try {
      var c = typeof categoryById === 'function' ? categoryById(flow.majorCategoryId) : null;
      if (c && c.icon) return c.icon;
    } catch (e) {}
    try { return iconForCategory('income', flow.majorCategory); } catch (e) { return ''; }
  }

  /* ---------- ③-1 monthSummary: 소득을 새 규칙으로 재계산 (예산 미설정 달의 자동 기준도 함께) ---------- */
  var baseMonthSummary = window.monthSummary;
  if (typeof baseMonthSummary === 'function') {
    window.monthSummary = function (month) {
      var result = baseMonthSummary.apply(this, arguments);
      if (!result) return result;
      var income = countedIncomeTotal(month);
      var delta = income - num(result.income);
      if (!delta) return result;
      var next = Object.assign({}, result, { income: income });
      if (!result.hasBudget) {
        next.budgetBase = num(result.budgetBase) + delta;
        next.remainingBudget = num(result.remainingBudget) + delta;
      }
      return next;
    };
  }

  /* ---------- ①+③-2 budgetMetrics27: 상단 '월 소비'를 통일 기준으로, '월 소득'을 monthSummary 기준으로 ---------- */
  var baseBudgetMetrics = window.budgetMetrics27;
  if (typeof baseBudgetMetrics === 'function') {
    window.budgetMetrics27 = function (month) {
      var result = baseBudgetMetrics.apply(this, arguments);
      if (!result) return result;
      var ms = (typeof window.monthSummary === 'function') ? window.monthSummary(month) : null;
      var income = ms ? num(ms.income) : num(result.income);
      var delta = income - num(result.income);
      var next = Object.assign({}, result, {
        income: income,
        consumption: unifiedConsumption(month),
        direct: ms ? num(ms.direct) : num(result.direct),
        cardConsumption: ms ? num(ms.cardConsumption) : num(result.cardConsumption)
      });
      if (!result.hasBudget && delta) {
        next.budgetBase = num(result.budgetBase) + delta;
        next.remainingBudget = num(result.remainingBudget) + delta;
      }
      return next;
    };
  }

  /* ---------- ③-3 statsEntries('income'): 분류,통계 · monthIncome(자산비서 수지)에 같은 규칙 ---------- */
  var baseStatsEntries = window.statsEntries;
  if (typeof baseStatsEntries === 'function') {
    window.statsEntries = function (type, start, end) {
      if (type !== 'income') return baseStatsEntries.apply(this, arguments);
      return countedIncomeFlows(start, end).map(function (f) {
        return {
          date: f.date,
          major: f.majorCategory || '미분류',
          sub: f.subCategory || '미분류',
          icon: incomeIcon(f),
          amount: num(f.amount),
          title: f.description,
          kind: 'cashflow',
          id: f.id
        };
      });
    };
  }

  /* ---------- ③-4 All 월 총내역 · 달력 · 날짜 선택 상단: 소득으로 잡지 않는 연결 수입은 '통장입금(소득 제외)'로 분류 ----------
     (앱이 excludeFromIncome 소득을 통장입금으로 바꿔 보여주는 기존 방식과 같습니다. 행은 그대로 남아 수정·삭제할 수 있습니다.) */
  var baseAllMonthlyRows = window.allMonthlyRows310;
  if (typeof baseAllMonthlyRows === 'function') {
    window.allMonthlyRows310 = function (month) {
      var rows = baseAllMonthlyRows.apply(this, arguments);
      if (!Array.isArray(rows)) return rows;
      return rows.map(function (row) {
        if (!row || row.flowType !== 'income') return row;
        var raw = row.raw || {};
        if (isIncomeCounted(raw)) return row;
        return Object.assign({}, row, {
          flowType: 'deposit',
          kind: 'deposit',
          major: '통장 입금',
          sub: '소득 제외',
          majorId: '',
          subId: '',
          counterpartyName354: '목적자금 자동 받을 돈 연결',
          movementBreakdown354: '',
          pr8IncomeExcluded: true
        });
      });
    };
  }

  /* ---------- ③-5 '월 소득 내역' 팝업: 목록 합 = 합계 = 통계 소득 ---------- */
  function renderIncomeDetailPr8() {
    var m = (document.getElementById('mainMonth') || {}).value || currentMonth();
    var body = document.getElementById('monthlyDetailBody');
    var summary = document.getElementById('monthlyDetailSummary');
    var title = document.getElementById('monthlyDetailTitle');
    if (!body || !summary || !title) return false;
    var r = monthRange(m);
    var rows = countedIncomeFlows(r.start, r.end)
      .sort(function (a, b) { return String(a.date || '').localeCompare(String(b.date || '')); });
    title.textContent = Number(m.slice(5, 7)) + '월 소득 내역';
    var html = rows.map(function (f) {
      var acc = (typeof accountById === 'function' ? accountById(f.accountId) : null) || {};
      var cat = '';
      try { cat = typeof categoryPath === 'function' ? categoryPath(f.majorCategory, f.subCategory) : [f.majorCategory || '미분류', f.subCategory || '미분류'].join(' › '); }
      catch (e) { cat = [f.majorCategory || '미분류', f.subCategory || '미분류'].join(' › '); }
      return detailActionRow277(f.description, num(f.amount), f.date + ' · ' + (acc.name || '통장') + ' · ' + cat, 'cashflow', f.id);
    }).join('');
    body.innerHTML = html || '<div class="empty">해당 월 내역이 없습니다.</div>';
    summary.innerHTML = '합계 <b>' + wonText(countedIncomeTotal(m)) + '</b>';
    if (typeof openDialog === 'function') openDialog('monthlyDetailModal');
    return true;
  }
  var baseOpenMonthlyDetail = window.openMonthlyDetail;
  if (typeof baseOpenMonthlyDetail === 'function') {
    window.openMonthlyDetail = function (kind) {
      if (kind === 'income') {
        try { if (renderIncomeDetailPr8()) return; }
        catch (e) { console.warn('PR8 소득 내역 팝업 보정 실패:', e); }
      }
      return baseOpenMonthlyDetail.apply(this, arguments);
    };
  }

  /* ---------- ①-2 All 달력 · 날짜 상세 팝업: 소비 제외 지출(excludeFromExpense388)은 '지출 제외(출금)'로 표시 ----------
     - 소비 합계·소비 건수에서 빠집니다(= 통일 기준).
     - 통장 증감(실제 잔액 변화)은 그대로 유지됩니다.
     - 투자지출 카드 행이 이미 출금(지출 제외)으로 표시되는 방식과 같습니다. */
  function excludedExpenseAsWithdrawal(row) {
    if (!row || row.flowType !== 'expense') return row;
    var raw = row.raw || {};
    if (!raw.excludeFromExpense388) return row;
    var catLabel = '';
    try {
      if (typeof categoryDisplay === 'function') catLabel = categoryDisplay(row.major, row.sub, row.majorId);
    } catch (e) {}
    return Object.assign({}, row, {
      flowType: 'withdrawal',
      counterpartyName354: catLabel || '지출 제외',
      movementBreakdown354: '',
      pr8ExcludedExpense: true
    });
  }
  function isExcludedExpenseRow(row) {
    return !!(row && row.flowType === 'expense' && row.raw && row.raw.excludeFromExpense388);
  }
  var baseCalendarRows = window.allCalendarRows310;
  if (typeof baseCalendarRows === 'function') {
    window.allCalendarRows310 = function () {
      var rows = baseCalendarRows.apply(this, arguments) || [];
      var mode = (typeof allCalendarMode310 !== 'undefined' && allCalendarMode310) ? allCalendarMode310 : 'all';
      if (mode === 'expense') return rows.filter(function (r) { return !isExcludedExpenseRow(r); });
      if (mode === 'withdrawal') {
        var out = rows.map(excludedExpenseAsWithdrawal);
        try {
          var month = (document.getElementById('purchaseMonthFilter') || {}).value || currentMonth();
          var allRows = (typeof allCommonFilter310 === 'function' && typeof baseAllMonthlyRows === 'function')
            ? allCommonFilter310(baseAllMonthlyRows(month), { ignoreFlowType: true })
            : [];
          var seen = {};
          out.forEach(function (r) { if (r && r.id) seen[r.id] = true; });
          allRows.filter(isExcludedExpenseRow).forEach(function (r) {
            if (seen[r.id]) return;
            seen[r.id] = true;
            out.push(excludedExpenseAsWithdrawal(r));
          });
        } catch (e) {}
        return out;
      }
      if (mode === 'all') return rows.map(excludedExpenseAsWithdrawal);
      return rows;
    };
  }
  /* renderPurchaseCalendar(360차 본문)는 allCalendarRows310 이 아니라 allMonthlyRows310 을 직접 부릅니다.
     달력 렌더링이 도는 동안에만 allMonthlyRows310 을 같은 기준으로 감쌉니다. */
  var baseRenderPurchaseCalendar = window.renderPurchaseCalendar;
  if (typeof baseRenderPurchaseCalendar === 'function') {
    window.renderPurchaseCalendar = function () {
      var prevRowsFn = window.allMonthlyRows310;
      var mode = (typeof allCalendarMode310 !== 'undefined' && allCalendarMode310) ? allCalendarMode310 : 'all';
      if (mode === 'all' || mode === 'withdrawal' || mode === 'expense') {
        window.allMonthlyRows310 = function () {
          var rows = prevRowsFn.apply(this, arguments) || [];
          if (mode === 'expense') return rows.filter(function (r) { return !isExcludedExpenseRow(r); });
          return rows.map(excludedExpenseAsWithdrawal);
        };
      }
      try { return baseRenderPurchaseCalendar.apply(this, arguments); }
      finally { window.allMonthlyRows310 = prevRowsFn; }
    };
  }

  /* ---------- ② AI 자산비서 '예산 상태' ↔ 홈 '남은 예산' 카드 · 예산 탭 통일 ---------- */
  function patchAssistantBudgetCard() {
    var el = document.getElementById('assetAssistant');
    if (!el) return;
    var m = (document.getElementById('mainMonth') || {}).value || currentMonth();
    var budget = num((state.monthlyBudgets || {})[m]);
    if (!budget) return; /* 예산 미설정 → 기존 '예산 제안' 카드 유지 */
    var metrics = (typeof window.budgetMetrics27 === 'function') ? window.budgetMetrics27(m) : null;
    if (!metrics) return;
    var remaining = num(metrics.remainingBudget);
    var cards = el.querySelectorAll('.assistant-card');
    var target = null;
    for (var i = 0; i < cards.length; i += 1) {
      var b = cards[i].querySelector('b');
      if (b && String(b.textContent || '').trim() === '예산 상태') { target = cards[i]; break; }
    }
    if (!target) return;
    target.classList.remove('good', 'danger', 'warn', 'info');
    target.classList.add(remaining >= 0 ? 'good' : 'danger');
    var span = target.querySelector('span');
    if (span) {
      span.textContent = remaining >= 0
        ? ('이번 달 예산이 ' + wonText(remaining) + ' 남았습니다.')
        : ('이번 달 예산을 ' + wonText(Math.abs(remaining)) + ' 초과했습니다.');
    }
  }
  var baseRenderAssetAssistant = window.renderAssetAssistant;
  if (typeof baseRenderAssetAssistant === 'function') {
    window.renderAssetAssistant = function () {
      var result = baseRenderAssetAssistant.apply(this, arguments);
      try { patchAssistantBudgetCard(); }
      catch (e) { console.warn('PR8 자산비서 예산 상태 보정 실패:', e); }
      return result;
    };
  }

  window.__pr8Calc = {
    isIncomeCounted: isIncomeCounted,
    purposeSpendIsConsumed: purposeSpendIsConsumed,
    countedIncomeTotal: countedIncomeTotal,
    unifiedConsumption: unifiedConsumption
  };
})();

;

