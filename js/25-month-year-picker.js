/* PR #26 — 년·월 선택 드롭다운 (2027년 1월 ⌄ 등)
   - 22-toss-ui.js가 input[type="month"] 위에 라벨(.toss-month-ov-4852 / ::after)을 덮어써서
     글자 부분을 눌러도 PC 브라우저에서는 포커스만 생기고 월 선택 창이 열리지 않았습니다.
   - 라벨이 덮인 월 입력칸(.month-picker-276, .month-day-control-361.toss-month-host-4852)을 누르면
     앱 안의 년·월 드롭다운을 즉시 열고, 고른 달을 input.value에 넣은 뒤 기존 change 처리를 그대로 탑니다.
   - 계산식·저장 키·Firebase 경로는 건드리지 않습니다. */
(function () {
  'use strict';
  if (window.__monthYearPicker4903) return;
  window.__monthYearPicker4903 = true;

  var MENU_ID = 'monthYearMenu4903';
  var activeInput = null;
  var viewYear = 0;

  function pad2(n) { return String(n).padStart(2, '0'); }

  function currentMonthValue() {
    try { if (typeof currentMonth === 'function') return currentMonth(); } catch (e) {}
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1);
  }

  function fallbackMonth(input) {
    if (input && /^\d{4}-\d{2}$/.test(input.value || '')) return input.value;
    var main = document.getElementById('mainMonth');
    if (main && /^\d{4}-\d{2}$/.test(main.value || '')) return main.value;
    return currentMonthValue();
  }

  function hostOf(input) {
    if (!input || input.type !== 'month') return null;
    var host = input.closest ? input.closest('.month-picker-276, .month-day-control-361') : null;
    if (!host) return null;
    if (host.classList.contains('month-picker-276')) return host;
    if (host.classList.contains('toss-month-host-4852')) return host;
    return null;
  }

  function ensureMenu() {
    var menu = document.getElementById(MENU_ID);
    if (menu) return menu;
    menu = document.createElement('div');
    menu.id = MENU_ID;
    menu.className = 'month-year-menu-4903';
    menu.hidden = true;
    menu.setAttribute('role', 'dialog');
    menu.setAttribute('aria-label', '년·월 선택');
    menu.innerHTML =
      '<div class="month-year-head-4903">' +
        '<button type="button" class="month-year-nav-4903" data-month-year-step4903="-1" aria-label="이전 해">‹</button>' +
        '<b class="month-year-title-4903" id="monthYearTitle4903"></b>' +
        '<button type="button" class="month-year-nav-4903" data-month-year-step4903="1" aria-label="다음 해">›</button>' +
        '<button type="button" class="month-year-close-4903" data-month-year-close4903 aria-label="닫기">×</button>' +
      '</div>' +
      '<div class="month-year-grid-4903" id="monthYearGrid4903"></div>' +
      '<button type="button" class="month-year-this-4903" data-month-year-this4903>이번 달로</button>';
    document.body.appendChild(menu);
    return menu;
  }

  function render() {
    var menu = document.getElementById(MENU_ID);
    if (!menu || !activeInput) return;
    var selected = fallbackMonth(activeInput);
    var selYear = Number(selected.slice(0, 4));
    var selMonth = Number(selected.slice(5, 7));
    var todayValue = currentMonthValue();
    var todayYear = Number(todayValue.slice(0, 4));
    var todayMonth = Number(todayValue.slice(5, 7));
    var title = document.getElementById('monthYearTitle4903');
    if (title) title.textContent = viewYear + '년';
    var grid = document.getElementById('monthYearGrid4903');
    if (!grid) return;
    var html = '';
    for (var m = 1; m <= 12; m += 1) {
      var isSelected = viewYear === selYear && m === selMonth;
      var isToday = viewYear === todayYear && m === todayMonth;
      html += '<button type="button" class="month-year-opt-4903' +
        (isSelected ? ' selected-4903' : '') +
        (isToday ? ' today-4903' : '') +
        '" data-month-year-pick4903="' + m + '" aria-pressed="' + (isSelected ? 'true' : 'false') + '">' + m + '월</button>';
    }
    grid.innerHTML = html;
  }

  function position(menu, host) {
    if (!menu || !host) return;
    menu.style.left = '0px';
    menu.style.top = '0px';
    var r = host.getBoundingClientRect();
    var mw = menu.offsetWidth;
    var mh = menu.offsetHeight;
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var left = Math.round(r.left + r.width / 2 - mw / 2);
    left = Math.min(Math.max(8, left), Math.max(8, vw - mw - 8));
    var top = Math.round(r.bottom + 6);
    if (top + mh > vh - 8 && r.top - mh - 6 >= 8) top = Math.round(r.top - mh - 6);
    menu.style.left = left + 'px';
    menu.style.top = top + 'px';
  }

  function open(input, host) {
    var menu = ensureMenu();
    activeInput = input;
    viewYear = Number(fallbackMonth(input).slice(0, 4));
    menu.hidden = false;
    render();
    position(menu, host);
    host.classList.add('month-year-open-4903');
    host.setAttribute('aria-expanded', 'true');
  }

  function close() {
    var menu = document.getElementById(MENU_ID);
    if (menu) menu.hidden = true;
    var opened = document.querySelectorAll('.month-year-open-4903');
    for (var i = 0; i < opened.length; i += 1) {
      opened[i].classList.remove('month-year-open-4903');
      opened[i].removeAttribute('aria-expanded');
    }
    activeInput = null;
  }

  function pick(month) {
    if (!activeInput) return;
    var input = activeInput;
    var value = viewYear + '-' + pad2(month);
    var changed = input.value !== value;
    if (changed) {
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
    close();
  }

  function openTargetFromEvent(event) {
    var t = event.target;
    if (!t || t.nodeType !== 1) return null;
    if (t.closest('#monthYearMenu4903')) return null;
    if (t.closest('button, a, select')) return null;
    var host = t.closest('.month-picker-276, .month-day-control-361');
    if (!host) return null;
    if (t !== host && !(t.matches && t.matches('input[type="month"]'))) return null;
    var input = host.querySelector('input[type="month"]');
    if (!hostOf(input)) return null;
    return { input: input, host: host };
  }

  document.addEventListener('click', function (event) {
    var t = event.target;
    var menu = document.getElementById(MENU_ID);

    if (menu && !menu.hidden && t && t.closest && t.closest('#monthYearMenu4903')) {
      var step = t.closest('[data-month-year-step4903]');
      if (step) {
        event.preventDefault();
        event.stopPropagation();
        viewYear += Number(step.getAttribute('data-month-year-step4903')) || 0;
        render();
        position(menu, hostOf(activeInput));
        return;
      }
      var opt = t.closest('[data-month-year-pick4903]');
      if (opt) {
        event.preventDefault();
        event.stopPropagation();
        pick(Number(opt.getAttribute('data-month-year-pick4903')));
        return;
      }
      if (t.closest('[data-month-year-close4903]')) {
        event.preventDefault();
        event.stopPropagation();
        close();
        return;
      }
      if (t.closest('[data-month-year-this4903]')) {
        event.preventDefault();
        event.stopPropagation();
        var todayValue = currentMonthValue();
        viewYear = Number(todayValue.slice(0, 4));
        render();
        pick(Number(todayValue.slice(5, 7)));
        return;
      }
    }

    var target = openTargetFromEvent(event);
    if (target) {
      event.preventDefault();
      event.stopPropagation();
      if (menu && !menu.hidden && activeInput === target.input) {
        close();
        return;
      }
      if (menu && !menu.hidden) close();
      open(target.input, target.host);
      return;
    }

    if (menu && !menu.hidden && !(t && t.closest && t.closest('#monthYearMenu4903'))) close();
  }, true);

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      close();
      return;
    }
    if (event.key !== 'Enter' && event.key !== ' ') return;
    var t = event.target;
    if (!t || !t.matches || !t.matches('input[type="month"]')) return;
    var host = hostOf(t);
    if (!host) return;
    event.preventDefault();
    open(t, host);
  }, true);

  function reposition() {
    var menu = document.getElementById(MENU_ID);
    if (!menu || menu.hidden || !activeInput) return;
    var host = hostOf(activeInput);
    if (host) position(menu, host);
  }
  window.addEventListener('resize', reposition);
  window.addEventListener('scroll', reposition, true);
})();
