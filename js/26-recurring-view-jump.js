/* PR #27 — '고정내역 보기'가 탭만 옮기지 않고 그 항목의 해당 달 고정내역으로 이동합니다.
   - '고정수입·지출 알림'(미완료 고정항목 · 오늘 완료한 고정항목)과 '고정저축' 알림의 '고정내역 보기' 버튼이
     모두 goRecurringMonth27() 하나를 씁니다.
   - 상단 조회월(mainMonth)과 고정내역 탭 안 달력의 월 선택기(recurringCalendarMonth313)를 그 항목의 달로 맞추고,
     그 달의 '이번 달 납부·입금 확인' 목록에서 해당 행을 잠깐(약 2초) 은은하게 강조합니다.
   - 바뀌는 것은 화면 표시(탭·조회월·펼침·강조)뿐입니다. 계산식·저장 데이터·저장 키·Firebase 경로는 건드리지 않습니다. */
(function () {
  'use strict';
  if (window.__recurringViewJump27) return;
  window.__recurringViewJump27 = true;

  var HL_CLASS = 'recurring-jump-highlight-27';
  var timers = [];
  var hlEls = [];

  function pad2(n) { return String(n).padStart(2, '0'); }
  function validMonth(m) {
    var s = String(m || '');
    return /^\d{4}-(0[1-9]|1[0-2])$/.test(s) ? s : '';
  }
  function stateItems() {
    try {
      return (typeof state !== 'undefined' && state && Array.isArray(state.recurringItems)) ? state.recurringItems : [];
    } catch (e) { return []; }
  }
  function itemById(id) {
    var list = stateItems();
    for (var i = 0; i < list.length; i += 1) {
      if (list[i] && list[i].id === id) return list[i];
    }
    return null;
  }
  function clampDay27(month, day) {
    if (typeof clampDay === 'function') {
      try { return clampDay(month, day); } catch (e) {}
    }
    var max = typeof daysInMonth === 'function' ? daysInMonth(month) : 31;
    var d = Number(day || 1);
    if (!isFinite(d) || d < 1) d = 1;
    return Math.min(max, d);
  }
  function clearTimers() {
    for (var i = 0; i < timers.length; i += 1) clearTimeout(timers[i]);
    timers = [];
  }
  function clearHighlight() {
    for (var i = 0; i < hlEls.length; i += 1) {
      try { hlEls[i].classList.remove(HL_CLASS); } catch (e) {}
    }
    hlEls = [];
  }
  function highlight(el) {
    if (!el || el.classList.contains(HL_CLASS)) return false;
    el.classList.add(HL_CLASS);
    hlEls.push(el);
    return true;
  }
  function expandBox(box) {
    if (!box) return;
    try {
      if (typeof applyCollapsed320 === 'function') applyCollapsed320(box, false, { save: true });
      else box.classList.remove('collapsed-320');
    } catch (e) { box.classList.remove('collapsed-320'); }
    if (box.id === 'recurringCalendarSection300') box.classList.remove('collapsed-300');
  }
  function targetRows(id) {
    var statusRows = [];
    var defRows = [];
    var s = document.querySelectorAll('#recurringMonthlyStatus .two-line-row[data-recurring-status-id27]');
    for (var i = 0; i < s.length; i += 1) {
      if (s[i].getAttribute('data-recurring-status-id27') === id) statusRows.push(s[i]);
    }
    var d = document.querySelectorAll('#recurring [data-recurring-item-id27]');
    for (var j = 0; j < d.length; j += 1) {
      if (d[j].getAttribute('data-recurring-item-id27') === id) defRows.push(d[j]);
    }
    return { statusRows: statusRows, defRows: defRows };
  }

  function goRecurringMonth27(itemId, month, opts) {
    opts = opts || {};
    var id = String(itemId || '');
    var mainEl = document.getElementById('mainMonth');
    var targetMonth = validMonth(month) ||
      validMonth(String(opts.date || '').slice(0, 7)) ||
      validMonth(mainEl && mainEl.value) || '';
    if (!targetMonth) {
      try { if (typeof currentMonth === 'function') targetMonth = currentMonth(); } catch (e) {}
    }
    if (!targetMonth) return false;

    clearTimers();
    clearHighlight();

    // 1) 상단 조회월을 그 항목의 달로 (사람이 월 선택기에서 바꿀 때와 같은 input·change 이벤트를 그대로 흘려보냄)
    if (mainEl && mainEl.value !== targetMonth) {
      mainEl.value = targetMonth;
      try { mainEl.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
      try { mainEl.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
    }

    // 2) 고정내역 탭으로 이동
    try { if (typeof switchTab === 'function') switchTab('recurring'); } catch (e) {}

    // 3) 고정내역 탭 안 달력도 그 달의 '월별 보기'로 맞춤
    var picker = document.getElementById('recurringCalendarMonth313');
    if (picker) picker.value = targetMonth;
    try { if (typeof setRecurringCalendarMode312 === 'function') setRecurringCalendarMode312('month'); } catch (e) {}
    var item = itemById(id);
    if (item) {
      var sched = targetMonth + '-' + pad2(clampDay27(targetMonth, item.day));
      try { recurringCalendarSelectedDate300 = sched; } catch (e) {}
      try { if (typeof renderRecurringCalendar300 === 'function') renderRecurringCalendar300(); } catch (e) {}
    }

    // 4) '이번 달 납부·입금 확인'과 그 목록을 담은 접힌 섹션을 엽니다 (화면 표시만)
    var statusEl = document.getElementById('recurringMonthlyStatus');
    var statusBox = statusEl && statusEl.closest ? statusEl.closest('.collapsible-320') : null;
    var outerBox = (statusBox && statusBox.parentElement && statusBox.parentElement.closest)
      ? statusBox.parentElement.closest('.collapsible-320') : null;
    if (!outerBox) outerBox = document.querySelector('#recurring > .collapsible-320');
    expandBox(outerBox);
    expandBox(statusBox);

    var started = Date.now();
    var scrolled = false;

    function paint(forceScroll) {
      // 늦게 다시 그려지면서 접히는 경우를 대비해 다시 펼침
      expandBox(outerBox);
      expandBox(statusBox);
      var found = targetRows(id);
      var rows = found.statusRows;
      if (!rows.length) {
        var def = found.defRows[0];
        if (def) {
          var box = def.closest ? def.closest('.collapsible-320') : null;
          if (box) expandBox(box);
          rows = found.defRows;
        }
      }
      if (!rows.length) return false;
      var added = false;
      for (var i = 0; i < rows.length; i += 1) {
        if (highlight(rows[i])) added = true;
      }
      var first = rows[0];
      var rect = first.getBoundingClientRect ? first.getBoundingClientRect() : null;
      var inView = !!(rect && rect.top >= 0 && rect.bottom <= window.innerHeight);
      var elapsed = Date.now() - started;
      if (first.scrollIntoView && (!scrolled || (forceScroll === true) || (!inView && elapsed > 750))) {
        try {
          first.scrollIntoView({ block: 'center', behavior: (!scrolled || forceScroll === true) ? 'smooth' : 'auto' });
        } catch (e) { try { first.scrollIntoView(); } catch (_) {} }
        scrolled = true;
      }
      return added;
    }

    function run() {
      var ok = false;
      try { ok = paint(false); } catch (e) {}
      if (ok) {
        timers.push(setTimeout(function () { try { paint(false); } catch (e) {} }, 260));
        timers.push(setTimeout(function () { try { paint(false); } catch (e) {} }, 620));
        timers.push(setTimeout(function () { try { paint(false); } catch (e) {} }, 1020));
        timers.push(setTimeout(clearHighlight, 2100));
      }
    }
    try { requestAnimationFrame(run); } catch (e) { setTimeout(run, 0); }

    if (opts.savingsHistory && typeof openSavingsHistory425 === 'function') {
      timers.push(setTimeout(function () { try { openSavingsHistory425(id); } catch (e) {} }, 140));
    }
    return true;
  }
  window.goRecurringMonth27 = goRecurringMonth27;

  // 알림 안 '고정내역 보기' 버튼(미완료 고정항목 · 오늘 완료한 고정항목) 공통 처리
  document.addEventListener('click', function (event) {
    var btn = event.target && event.target.closest ? event.target.closest('[data-recurring-jump-item27]') : null;
    if (!btn) return;
    event.preventDefault();
    event.stopPropagation();
    goRecurringMonth27(
      btn.getAttribute('data-recurring-jump-item27') || '',
      btn.getAttribute('data-recurring-jump-month27') || ''
    );
  }, true);
})();
