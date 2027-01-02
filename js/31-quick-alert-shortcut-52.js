/*! 가계부 스크립트: 31-quick-alert-shortcut-52 — 단축어·알림 빠른 입력 + 기억하기 규칙 (52차)
   - 아이폰 단축어(iOS 27 알림 트리거)가 연 주소(?quickAlert=... 또는 ?title=...&body=...&app=...)의
     카드·뱅크·페이 결제 알림을 읽어, **저장 전 확인 팝업**을 띄웁니다.
   - 절대 페이지 로드만으로 조용히 저장하지 않습니다. [저장]을 누를 때만 기존 카드 사용/직접 지출
     입력 폼(purchaseForm / cashflowForm)을 그대로 채워 기존 저장 경로로 저장합니다.
     → 기존 계산식·잔액·예산·카드값·통계·Firebase 경로·저장 키는 변경 없음.
   - 기억하기 규칙은 state.quickAlertRules52 (새로 추가된 선택 필드)에만 저장합니다.
   - 켜기/끄기 스위치는 localStorage 'accont_quick_alert_enabled' (기본 ON) 하나만 씁니다.
*/
(function () {
  'use strict';
  if (window.__quickAlert52) return;
  window.__quickAlert52 = true;

  var P = window.QuickAlertParser52;
  if (!P) return;

  var ENABLE_KEY = 'accont_quick_alert_enabled';
  var DIALOG_ID = 'quickAlertModal52';
  var BOX_ID = 'quickAlertSettingsBox52';
  var URL_KEYS = ['quickAlert', 'title', 'body', 'app', 'alert', 'text'];
  var OFFICIAL_BASE = 'https://ayyyk123.github.io/accont-book/';

  var ui = { enabled: true, parsed: null, matchedRule: null, initialSelection: '', source: '' };

  function num52(v) { var n = Number(v || 0); return isFinite(n) ? n : 0; }
  function won52(v) { var n = Math.round(num52(v)); try { return n.toLocaleString('ko-KR') + '원'; } catch (e) { return n + '원'; } }
  function esc52(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function byId(id) { return document.getElementById(id); }
  function parseAmount52(text) {
    try { if (typeof parseMoney === 'function') return num52(parseMoney(text)); } catch (e) {}
    var m = String(text == null ? '' : text).replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
    return m ? num52(m[0]) : 0;
  }
  function hasState() { try { return typeof state !== 'undefined' && state && typeof state === 'object'; } catch (e) { return false; } }
  function todayStr52() { try { if (typeof today === 'function') return today(); } catch (e) {} return new Date().toISOString().slice(0, 10); }
  function uid52() { return 'qa52-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7); }

  /* ---------------- 켜기/끄기 (localStorage 전용 키) ---------------- */
  function readEnabled52() {
    try { var v = localStorage.getItem(ENABLE_KEY); return !(v === '0' || v === 'false' || v === 'off'); } catch (e) { return true; }
  }
  function writeEnabled52(on) {
    try { localStorage.setItem(ENABLE_KEY, on ? '1' : '0'); } catch (e) {}
  }

  /* ---------------- 기억하기 규칙 (state.quickAlertRules52, 새 필드만) ---------------- */
  function getRules52() {
    if (!hasState()) return [];
    return Array.isArray(state.quickAlertRules52) ? state.quickAlertRules52 : [];
  }
  function ensureRules52() {
    if (!hasState()) return [];
    if (!Array.isArray(state.quickAlertRules52)) state.quickAlertRules52 = [];
    return state.quickAlertRules52;
  }
  function findRule52(merchant) {
    var norm = P.normalizeKeyword(P.keywordOf(merchant));
    if (!norm) return null;
    var best = null, bestLen = -1;
    getRules52().forEach(function (r) {
      if (!r) return;
      var k = r.keywordNorm || P.normalizeKeyword(P.keywordOf(r.keyword || ''));
      if (!k || k.length < 2) return;
      var hit = norm === k || norm.indexOf(k) >= 0 || k.indexOf(norm) >= 0;
      if (hit && k.length > bestLen) { best = r; bestLen = k.length; }
    });
    return best;
  }
  function upsertRule52(data) {
    var rules = ensureRules52();
    var norm = P.normalizeKeyword(data.keyword);
    var existing = null;
    if (ui.matchedRule && ui.matchedRule.id) existing = rules.find(function (r) { return r && r.id === ui.matchedRule.id; }) || null;
    if (!existing) existing = rules.find(function (r) { return r && (r.keywordNorm || P.normalizeKeyword(r.keyword || '')) === norm; }) || null;
    var payload = {
      keyword: String(data.keyword || '').trim(),
      keywordNorm: norm,
      kind: data.kind === 'account' ? 'account' : 'card',
      cardId: data.kind === 'account' ? '' : (data.cardId || ''),
      accountId: data.kind === 'account' ? (data.accountId || '') : '',
      majorCategoryId: data.majorCategoryId || '',
      subCategoryId: data.subCategoryId || '',
      budgetSource: data.budgetSource || 'personal',
      updatedAt: new Date().toISOString()
    };
    if (existing) { Object.assign(existing, payload); return existing; }
    var rec = Object.assign({ id: uid52(), createdAt: new Date().toISOString() }, payload);
    rules.push(rec);
    return rec;
  }
  function removeRule52(id) {
    if (!hasState() || !Array.isArray(state.quickAlertRules52)) return false;
    var before = state.quickAlertRules52.length;
    state.quickAlertRules52 = state.quickAlertRules52.filter(function (r) { return !r || r.id !== id; });
    return state.quickAlertRules52.length !== before;
  }

  /* ---------------- 카테고리·카드·통장 기본값 고르기 ---------------- */
  function expenseMajors52() {
    if (!hasState()) return [];
    return (state.categories || []).filter(function (c) { return c && c.type === 'expense' && c.children && c.children.length; });
  }
  function lookupCategory52(majorName, subName) {
    var majors = expenseMajors52();
    var major = majors.find(function (c) { return c.name === majorName; });
    if (!major) return null;
    var sub = (major.children || []).find(function (s) { return s.name === subName; }) || (major.children || [])[0];
    if (!sub) return null;
    return { majorId: major.id, subId: sub.id };
  }
  function fallbackCategory52() {
    return lookupCategory52('기타', '미분류') || lookupCategory52('기타', '') || (function () {
      var majors = expenseMajors52();
      var m = majors[majors.length - 1];
      return m && m.children && m.children[0] ? { majorId: m.id, subId: m.children[0].id } : { majorId: '', subId: '' };
    })();
  }
  function issuerTokens52(key) {
    if (!key) return [];
    for (var i = 0; i < P.ISSUERS.length; i += 1) if (P.ISSUERS[i].key === key) return P.ISSUERS[i].match || [];
    return [];
  }
  function matchCardByIssuer52(key) {
    var tokens = issuerTokens52(key);
    if (!tokens.length || !hasState()) return null;
    var hits = (state.cards || []).filter(function (c) {
      var n = P.normalizeKeyword(c && c.name);
      return tokens.some(function (t) { var k = P.normalizeKeyword(t); return k && n.indexOf(k) >= 0; });
    });
    return hits.length === 1 ? hits[0] : null; /* 확실할 때만 미리 맞춤 */
  }
  function activeAccounts52() {
    if (!hasState()) return [];
    return (state.accounts || []).filter(function (a) { return a && a.archived4823 !== true; });
  }
  function matchAccountByIssuer52(key) {
    var tokens = issuerTokens52(key);
    if (!tokens.length) return null;
    var hits = activeAccounts52().filter(function (a) {
      var n = P.normalizeKeyword((a.name || '') + ' ' + (a.bank || ''));
      return tokens.some(function (t) { var k = P.normalizeKeyword(t); return k && n.indexOf(k) >= 0; });
    });
    return hits.length === 1 ? hits[0] : null;
  }
  function lastUsedCard52() {
    if (!hasState()) return null;
    var rows = (state.purchases || []).slice().sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
    for (var i = 0; i < rows.length; i += 1) {
      var c = (state.cards || []).find(function (x) { return x && x.id === rows[i].cardId; });
      if (c) return c;
    }
    return (state.cards || [])[0] || null;
  }
  function budgetOptions52() {
    var out = [{ value: 'personal', label: '내 생활비' }];
    if (hasState()) (state.purposeFunds || []).forEach(function (f) {
      if (f && f.active !== false) out.push({ value: f.id, label: '목적자금 · ' + (f.name || '목적자금') });
    });
    return out;
  }

  function makeSelection52(p, rule) {
    var cards = hasState() ? (state.cards || []) : [];
    var accounts = activeAccounts52();
    var kind = p.kind === 'account' ? 'account' : 'card';
    var cardId = '', accountId = '', majorId = '', subId = '', budgetSource = 'personal';
    if (rule) {
      kind = rule.kind === 'account' ? 'account' : 'card';
      if (rule.cardId && cards.some(function (c) { return c.id === rule.cardId; })) cardId = rule.cardId;
      if (rule.accountId && accounts.some(function (a) { return a.id === rule.accountId; })) accountId = rule.accountId;
      var rm = (state.categories || []).find(function (c) { return c && c.id === rule.majorCategoryId && c.type === 'expense'; });
      if (rm && (rm.children || []).some(function (s) { return s.id === rule.subCategoryId; })) { majorId = rule.majorCategoryId; subId = rule.subCategoryId; }
      if (rule.budgetSource && budgetOptions52().some(function (o) { return o.value === rule.budgetSource; })) budgetSource = rule.budgetSource;
    }
    if (!majorId) {
      var g = P.guessCategory(p.merchant);
      var ids = (g && lookupCategory52(g.major, g.sub)) || fallbackCategory52();
      majorId = ids.majorId; subId = ids.subId;
    }
    if (kind === 'card' && !cardId) {
      var m = !rule ? matchCardByIssuer52(p.issuerKey) : null;
      var c = m || lastUsedCard52();
      cardId = c ? c.id : '';
    }
    if (kind === 'account' && !accountId) {
      var a = matchAccountByIssuer52(p.issuerKey) || accounts[0] || null;
      accountId = a ? a.id : '';
    }
    if (kind === 'card' && !cards.length && accounts.length) {
      kind = 'account';
      accountId = (matchAccountByIssuer52(p.issuerKey) || accounts[0] || {}).id || '';
    }
    if (kind === 'account' && !accounts.length && cards.length) {
      kind = 'card';
      cardId = (lastUsedCard52() || {}).id || '';
    }
    return {
      kind: kind, cardId: cardId, accountId: accountId, majorId: majorId, subId: subId, budgetSource: budgetSource,
      date: p.date || todayStr52(), merchant: p.merchant || '', amount: num52(p.amount),
      installments: Math.max(1, Math.min(36, num52(p.installmentMonths) || 1)),
      memo: '알림 자동입력' + (p.time ? ' ' + p.time : '')
    };
  }

  /* ---------------- 확인 팝업 ---------------- */
  function ensureDialog52() {
    var dlg = byId(DIALOG_ID);
    if (dlg) return dlg;
    dlg = document.createElement('dialog');
    dlg.id = DIALOG_ID;
    dlg.className = 'qa-dialog-52';
    dlg.setAttribute('aria-label', '알림으로 빠른 입력');
    dlg.innerHTML =
      '<div class="modal qa-modal-52">' +
        '<div class="modal-head qa-head-52">' +
          '<div><h2>알림으로 빠른 입력</h2><div class="qa-source-52" id="quickAlertSource52"></div></div>' +
          '<button type="button" class="icon-btn qa-x-52" id="quickAlertClose52" aria-label="닫기">×</button>' +
        '</div>' +
        '<div class="qa-summary-52">' +
          '<div class="qa-title-52"><b id="quickAlertMerchant52"></b><strong id="quickAlertAmount52"></strong></div>' +
          '<div class="qa-meta-52" id="quickAlertMeta52"></div>' +
        '</div>' +
        '<div class="qa-warn-52" id="quickAlertWarn52" hidden></div>' +
        '<div class="qa-ruleline-52" id="quickAlertRuleLine52" hidden></div>' +
        '<div class="qa-ask-52" id="quickAlertAsk52"></div>' +
        '<button type="button" class="qa-more-52" id="quickAlertMore52" aria-expanded="false">다른 분류/카드 고르기 ▾</button>' +
        '<div class="qa-fields-52" id="quickAlertFields52" hidden>' +
          '<div class="qa-grid-52">' +
            '<label>구분<select id="quickAlertKind52"><option value="card">카드</option><option value="account">통장</option></select></label>' +
            '<label id="quickAlertCardWrap52">카드<select id="quickAlertCard52"></select></label>' +
            '<label id="quickAlertAccountWrap52" hidden>통장<select id="quickAlertAccount52"></select></label>' +
            '<label>사용일<input type="date" id="quickAlertDate52"></label>' +
            '<label>사용처<input type="text" id="quickAlertMerchantInput52" placeholder="예: 스타벅스"></label>' +
            '<label>금액<input type="text" inputmode="numeric" id="quickAlertAmountInput52" class="money-input"></label>' +
            '<label id="quickAlertInstallWrap52">할부 개월<input type="number" min="1" max="36" id="quickAlertInstall52"></label>' +
            '<label>대분류<select id="quickAlertMajor52"></select></label>' +
            '<label>소분류<select id="quickAlertSub52"></select></label>' +
            '<label>예산 구분<select id="quickAlertBudget52"></select></label>' +
            '<label class="qa-full-52">메모<input type="text" id="quickAlertMemo52" placeholder="예: 알림 자동입력"></label>' +
          '</div>' +
        '</div>' +
        '<label class="qa-remember-52" id="quickAlertRememberWrap52"><input type="checkbox" id="quickAlertRemember52"><span><b>기억하기</b> — 이 가맹점은 다음 알림부터 위 분류·카드로 미리 맞춰요</span></label>' +
        '<div class="qa-msg-52" id="quickAlertMsg52" role="status" aria-live="polite"></div>' +
        '<div class="qa-actions-52">' +
          '<button type="button" class="ghost-btn qa-btn-52" id="quickAlertIgnore52">무시</button>' +
          '<button type="button" class="primary-btn qa-btn-52" id="quickAlertSave52">저장</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(dlg);
    bindDialog52(dlg);
    return dlg;
  }

  function setMsg52(text) {
    var el = byId('quickAlertMsg52');
    if (el) el.textContent = text || '';
  }

  function updateAsk52() {
    var ask = byId('quickAlertAsk52');
    if (!ask) return;
    var kind = byId('quickAlertKind52').value;
    var srcName = '카드';
    if (kind === 'card') {
      var c = (hasState() ? state.cards : []).find(function (x) { return x.id === byId('quickAlertCard52').value; });
      srcName = c ? (c.name || '카드') : '카드';
      srcName += ' 카드';
    } else {
      var a = activeAccounts52().find(function (x) { return x.id === byId('quickAlertAccount52').value; });
      srcName = (a ? (a.name || '통장') : '통장') + ' 통장';
    }
    var major = hasState() ? (state.categories || []).find(function (c) { return c.id === byId('quickAlertMajor52').value; }) : null;
    var sub = major ? (major.children || []).find(function (s) { return s.id === byId('quickAlertSub52').value; }) : null;
    var cat = major ? (major.name + (sub ? ' › ' + sub.name : '')) : '';
    ask.innerHTML = '<b>' + esc52(cat || '분류') + '</b> · <b>' + esc52(srcName) + '</b>로 저장할까요?';
  }

  function fillSubSelect52(majorId, selectedSubId) {
    var major = hasState() ? (state.categories || []).find(function (c) { return c.id === majorId; }) : null;
    var subSel = byId('quickAlertSub52');
    if (!subSel) return;
    subSel.innerHTML = (major && major.children ? major.children : []).map(function (s) {
      return '<option value="' + esc52(s.id) + '">' + esc52(s.name) + '</option>';
    }).join('');
    if (selectedSubId && Array.prototype.some.call(subSel.options, function (o) { return o.value === selectedSubId; })) subSel.value = selectedSubId;
  }

  function syncKind52() {
    var kind = byId('quickAlertKind52').value;
    var cardWrap = byId('quickAlertCardWrap52'), accWrap = byId('quickAlertAccountWrap52');
    if (cardWrap) cardWrap.hidden = kind !== 'card';
    if (accWrap) accWrap.hidden = kind !== 'account';
    var instWrap = byId('quickAlertInstallWrap52');
    if (instWrap) {
      var card = (hasState() ? state.cards : []).find(function (x) { return x.id === byId('quickAlertCard52').value; });
      var showInst = kind === 'card' && !(card && card.cardType === 'debit');
      instWrap.hidden = !showInst;
    }
    updateAsk52();
  }

  function fillDialog52(p, sel) {
    var cards = hasState() ? (state.cards || []) : [];
    var accounts = activeAccounts52();
    var kindSel = byId('quickAlertKind52');
    kindSel.innerHTML = (cards.length ? '<option value="card">카드</option>' : '') + (accounts.length ? '<option value="account">통장</option>' : '');
    if (!kindSel.options.length) kindSel.innerHTML = '<option value="card">카드</option>';
    kindSel.value = sel.kind;
    var cardSel = byId('quickAlertCard52');
    cardSel.innerHTML = cards.map(function (c) { return '<option value="' + esc52(c.id) + '">' + esc52(c.name) + (c.cardType === 'debit' ? ' · 체크' : '') + '</option>'; }).join('');
    if (sel.cardId) cardSel.value = sel.cardId;
    var accSel = byId('quickAlertAccount52');
    accSel.innerHTML = accounts.map(function (a) { return '<option value="' + esc52(a.id) + '">' + esc52(a.name) + (a.bank ? ' · ' + esc52(a.bank) : '') + '</option>'; }).join('');
    if (sel.accountId) accSel.value = sel.accountId;
    var majorSel = byId('quickAlertMajor52');
    majorSel.innerHTML = expenseMajors52().map(function (c) { return '<option value="' + esc52(c.id) + '">' + esc52((c.icon || '') + ' ' + c.name).trim() + '</option>'; }).join('');
    if (sel.majorId) majorSel.value = sel.majorId;
    fillSubSelect52(majorSel.value, sel.subId);
    var budgetSel = byId('quickAlertBudget52');
    budgetSel.innerHTML = budgetOptions52().map(function (o) { return '<option value="' + esc52(o.value) + '">' + esc52(o.label) + '</option>'; }).join('');
    budgetSel.value = sel.budgetSource || 'personal';
    byId('quickAlertDate52').value = sel.date;
    byId('quickAlertMerchantInput52').value = sel.merchant;
    byId('quickAlertAmountInput52').value = String(Math.round(sel.amount));
    byId('quickAlertInstall52').value = String(sel.installments || 1);
    byId('quickAlertMemo52').value = sel.memo || '';
    byId('quickAlertRemember52').checked = false;
    byId('quickAlertFields52').hidden = true;
    var more = byId('quickAlertMore52');
    more.textContent = '다른 분류/카드 고르기 ▾';
    more.setAttribute('aria-expanded', 'false');
    setMsg52('');
    syncKind52();
    ui.initialSelection = JSON.stringify({
      kind: kindSel.value, cardId: cardSel.value, accountId: accSel.value,
      majorId: majorSel.value, subId: byId('quickAlertSub52').value, budgetSource: budgetSel.value
    });
  }

  function updateRuleLine52(text) {
    var line = byId('quickAlertRuleLine52');
    if (!line) return;
    if (text) { line.hidden = false; line.innerHTML = esc52(text); return; }
    var rule = ui.matchedRule;
    if (!rule) { line.hidden = true; line.innerHTML = ''; return; }
    var cat = hasState() ? (state.categories || []).find(function (c) { return c.id === rule.majorCategoryId; }) : null;
    var sub = cat ? (cat.children || []).find(function (s) { return s.id === rule.subCategoryId; }) : null;
    var catText = cat ? (cat.name + (sub ? ' › ' + sub.name : '')) : '분류 미지정';
    var src = rule.kind === 'account'
      ? ((activeAccounts52().find(function (a) { return a.id === rule.accountId; }) || {}).name || '통장 미지정') + ' 통장'
      : (((hasState() ? state.cards : []).find(function (c) { return c.id === rule.cardId; }) || {}).name || '카드 미지정') + ' 카드';
    line.hidden = false;
    line.innerHTML = '<span class="qa-rule-chip-52">기억한 규칙</span> <b>' + esc52(rule.keyword) + '</b> · ' + esc52(catText) + ' · ' + esc52(src) +
      ' <button type="button" class="qa-link-52" id="quickAlertRuleCancel52">기억 취소</button>';
    var btn = byId('quickAlertRuleCancel52');
    if (btn) btn.addEventListener('click', function (ev) { ev.preventDefault(); cancelMatchedRule52(); });
  }

  function openQuickAlertPopup52(p, source) {
    if (!ui.enabled) return false;
    ensureDialog52();
    var rule = findRule52(p.merchant);
    ui.parsed = p;
    ui.matchedRule = rule;
    ui.source = source || '';
    var sel = makeSelection52(p, rule);
    fillDialog52(p, sel);

    byId('quickAlertSource52').textContent = source === 'paste' ? '붙여넣은 문구로 테스트' : (p.app ? p.app + ' 알림' : '알림 주소에서 읽음');
    byId('quickAlertMerchant52').textContent = p.merchant;
    byId('quickAlertAmount52').textContent = won52(p.amount);
    var meta = [];
    if (p.issuerName) meta.push(p.issuerName);
    if (p.cardLast4) meta.push('끝 ' + p.cardLast4);
    if (p.date || p.time) meta.push(((p.date || '').slice(5).replace('-', '/') || '오늘') + (p.time ? ' ' + p.time : ''));
    if (p.installmentLabel) meta.push(p.installmentLabel);
    byId('quickAlertMeta52').textContent = meta.join(' · ');

    var warn = byId('quickAlertWarn52');
    var saveBtn = byId('quickAlertSave52');
    var rememberWrap = byId('quickAlertRememberWrap52');
    if (p.isCancel) {
      warn.hidden = false;
      warn.textContent = '결제취소 알림이에요. 취소는 자동으로 저장하지 않아요. 원거래 화면에서 [결제취소]로 직접 기록해 주세요.';
      saveBtn.hidden = true;
      rememberWrap.hidden = true;
      byId('quickAlertMore52').hidden = true;
      byId('quickAlertAsk52').hidden = true;
    } else {
      warn.hidden = true; saveBtn.hidden = false; rememberWrap.hidden = false;
      byId('quickAlertMore52').hidden = false; byId('quickAlertAsk52').hidden = false;
    }
    if (rule) updateRuleLine52(''); else updateRuleLine52(null);
    try {
      if (typeof openDialog === 'function') openDialog(DIALOG_ID);
      else if (dlg.showModal) dlg.showModal();
    } catch (e) {}
    return true;
  }

  function closePopup52() {
    try { if (typeof closeDialog === 'function') closeDialog(DIALOG_ID); else byId(DIALOG_ID).close(); } catch (e) {}
  }

  function cancelMatchedRule52() {
    var rule = ui.matchedRule;
    if (!rule) return;
    try { removeRule52(rule.id); } catch (e) {}
    ui.matchedRule = null;
    try { if (typeof saveState === 'function') saveState(); } catch (e) {}
    renderRules52();
    updateRuleLine52('기억 취소했어요. 이번 저장은 지금 고른 분류·카드 그대로 저장돼요.');
    toast52('기억하기 규칙을 지웠어요.');
  }

  function readFields52() {
    var kind = byId('quickAlertKind52').value === 'account' ? 'account' : 'card';
    var card = (hasState() ? state.cards : []).find(function (x) { return x.id === byId('quickAlertCard52').value; }) || null;
    var account = activeAccounts52().find(function (x) { return x.id === byId('quickAlertAccount52').value; }) || null;
    var major = hasState() ? (state.categories || []).find(function (c) { return c.id === byId('quickAlertMajor52').value && c.type === 'expense'; }) : null;
    var sub = major ? (major.children || []).find(function (s) { return s.id === byId('quickAlertSub52').value; }) : null;
    var budgetSource = byId('quickAlertBudget52').value || 'personal';
    return {
      kind: kind, card: card, account: account, major: major, sub: sub,
      budgetSource: budgetSource,
      date: byId('quickAlertDate52').value || todayStr52(),
      merchant: String(byId('quickAlertMerchantInput52').value || '').trim(),
      amount: parseAmount52(byId('quickAlertAmountInput52').value),
      installments: Math.max(1, Math.min(36, Math.round(num52(byId('quickAlertInstall52').value) || 1))),
      memo: String(byId('quickAlertMemo52').value || '').trim(),
      remember: Boolean(byId('quickAlertRemember52').checked)
    };
  }

  /* 기존 카드 사용 입력 폼(purchaseForm)을 그대로 채워 기존 저장 경로로 제출합니다. */
  function submitPurchaseViaForm52(v) {
    var f = byId('purchaseForm');
    if (!f || typeof f.requestSubmit !== 'function') return false;
    if (typeof renderSelectors === 'function') renderSelectors();
    f.reset();
    byId('purchaseId').value = '';
    byId('purchaseDate').value = v.date;
    byId('purchaseCard').value = v.card.id;
    byId('purchaseMerchant').value = v.merchant;
    byId('purchaseAmount').value = String(Math.round(v.amount));
    byId('purchaseInstallments').value = String(v.card.cardType === 'debit' ? 1 : v.installments);
    byId('purchaseMemo').value = v.memo;
    if (typeof fillPurchaseBudgetSources === 'function') fillPurchaseBudgetSources(v.budgetSource);
    var bs = byId('purchaseBudgetSource');
    if (bs && Array.prototype.some.call(bs.options, function (o) { return o.value === v.budgetSource; })) bs.value = v.budgetSource;
    if (typeof setPurchaseCategories === 'function') setPurchaseCategories(v.major.id, v.sub.id);
    if (typeof updatePurchaseCardUI === 'function') updatePurchaseCardUI();
    var before = (state.purchases || []).length;
    f.requestSubmit();
    return (state.purchases || []).length === before + 1;
  }

  /* 기존 직접 지출 입력 폼(cashflowForm)을 그대로 채워 기존 저장 경로로 제출합니다. */
  function submitCashflowViaForm52(v) {
    var f = byId('cashflowForm');
    if (!f || typeof f.requestSubmit !== 'function') return false;
    if (typeof renderSelectors === 'function') renderSelectors();
    f.reset();
    byId('cashflowId').value = '';
    byId('cashflowType').value = 'expense';
    byId('cashflowDate').value = v.date;
    byId('cashflowAccount').value = v.account.id;
    byId('cashflowDescription').value = v.merchant;
    byId('cashflowAmount').value = String(Math.round(v.amount));
    byId('cashflowMemo').value = v.memo;
    if (typeof updateCashflowUI === 'function') updateCashflowUI(v.major.id, v.sub.id);
    else if (typeof setCashflowCategories === 'function') setCashflowCategories('expense', v.major.id, v.sub.id);
    var bs = byId('cashflowBudgetSource');
    if (bs && Array.prototype.some.call(bs.options, function (o) { return o.value === v.budgetSource; })) bs.value = v.budgetSource;
    if (typeof updateLoanCategoryHint === 'function') updateLoanCategoryHint();
    var before = (state.cashflows || []).length;
    f.requestSubmit();
    return (state.cashflows || []).length === before + 1;
  }

  function saveFromPopup52() {
    var p = ui.parsed;
    if (!p) return;
    if (p.isCancel || !p.valid) { setMsg52(p.reason || '저장할 수 없는 알림이에요.'); return; }
    var v = readFields52();
    if (!v.merchant) { setMsg52('사용처를 입력해 주세요.'); return; }
    if (!(v.amount > 0)) { setMsg52('금액을 확인해 주세요.'); return; }
    if (v.kind === 'card' && !v.card) { setMsg52('카드를 골라 주세요.'); return; }
    if (v.kind === 'account' && !v.account) { setMsg52('통장을 골라 주세요.'); return; }
    if (!v.major || !v.sub) { setMsg52('대분류와 소분류를 골라 주세요.'); return; }

    var snapshot = null;
    if (v.remember) {
      snapshot = JSON.stringify(getRules52());
      try {
        upsertRule52({
          keyword: P.keywordOf(v.merchant), kind: v.kind,
          cardId: v.card ? v.card.id : '', accountId: v.account ? v.account.id : '',
          majorCategoryId: v.major.id, subCategoryId: v.sub.id, budgetSource: v.budgetSource
        });
      } catch (e) { snapshot = null; }
    }
    var ok = false;
    try {
      ok = v.kind === 'card' ? submitPurchaseViaForm52(v) : submitCashflowViaForm52(v);
    } catch (e) {
      console.warn('PR52 알림 저장 실패', e);
      ok = false;
    }
    if (!ok) {
      if (snapshot !== null) { try { state.quickAlertRules52 = JSON.parse(snapshot); } catch (e) {} }
      setMsg52('저장하지 못했어요. 입력값을 확인해 주세요.');
      return;
    }
    var savedText = v.merchant + ' ' + won52(v.amount) + ' · ' + v.major.name + ' › ' + v.sub.name;
    ui.parsed = null; ui.matchedRule = null;
    closePopup52();
    renderRules52();
    toast52('저장했어요 · ' + savedText + (v.remember ? ' · 기억하기' : ''));
  }

  function bindDialog52(dlg) {
    byId('quickAlertClose52').addEventListener('click', function () { ui.parsed = null; ui.matchedRule = null; closePopup52(); });
    byId('quickAlertIgnore52').addEventListener('click', function () { ui.parsed = null; ui.matchedRule = null; closePopup52(); });
    byId('quickAlertSave52').addEventListener('click', saveFromPopup52);
    byId('quickAlertMore52').addEventListener('click', function () {
      var box = byId('quickAlertFields52');
      var open = box.hidden;
      box.hidden = !open;
      this.textContent = open ? '분류·카드 접기 ▴' : '다른 분류/카드 고르기 ▾';
      this.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) { try { byId('quickAlertMerchantInput52').focus(); } catch (e) {} }
    });
    byId('quickAlertKind52').addEventListener('change', syncKind52);
    byId('quickAlertCard52').addEventListener('change', syncKind52);
    byId('quickAlertAccount52').addEventListener('change', updateAsk52);
    byId('quickAlertMajor52').addEventListener('change', function () { fillSubSelect52(this.value, ''); updateAsk52(); });
    byId('quickAlertSub52').addEventListener('change', updateAsk52);
    dlg.addEventListener('cancel', function () { ui.parsed = null; ui.matchedRule = null; });
  }

  /* ---------------- 토스트 ---------------- */
  var toastTimer52 = null;
  function toast52(text) {
    var el = byId('quickAlertToast52');
    if (!el) {
      el = document.createElement('div');
      el.id = 'quickAlertToast52';
      el.className = 'qa-toast-52';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.classList.add('is-on-52');
    if (toastTimer52) clearTimeout(toastTimer52);
    toastTimer52 = setTimeout(function () { el.classList.remove('is-on-52'); }, 3200);
  }

  /* ---------------- 설정 화면: 단축어·알림 빠른 입력 ---------------- */
  function settingsBaseUrl52() {
    try {
      var h = location.hostname || '';
      if (!h || h === 'localhost' || h === '127.0.0.1' || /^192\.168\./.test(h)) return OFFICIAL_BASE;
      return location.origin + location.pathname.replace(/index\.html$/, '');
    } catch (e) { return OFFICIAL_BASE; }
  }
  function urlTemplate52() {
    return settingsBaseUrl52() + '?title=[알림 제목]&body=[알림 내용]&app=[앱 이름]';
  }
  function simpleTemplate52() {
    return settingsBaseUrl52() + '?quickAlert=[알림 내용]';
  }

  function settingsBoxHtml52() {
    return (
      '<div class="settings-title-row-315"><h3>단축어·알림 빠른 입력</h3>' +
        '<button aria-expanded="false" aria-label="단축어·알림 빠른 입력 펼치기" class="collapse-toggle-320" title="펼치기" type="button">+</button></div>' +
      '<div class="collapse-body-320">' +
        '<div class="qa-ss-52">' +
          '<div class="qa-ss-toggle-52">' +
            '<div class="qa-ss-toggle-copy-52"><b>단축어·알림 빠른 입력 사용</b>' +
              '<span>끄면 알림 주소가 와도 팝업을 띄우지 않아요. 기억하기 규칙은 그대로 보관돼요.</span></div>' +
            '<button type="button" role="switch" aria-checked="true" id="quickAlertMasterToggle52" class="qa-switch-52 is-on-52">' +
              '<span class="qa-switch-knob-52" aria-hidden="true"></span><span class="qa-switch-label-52">ON</span></button>' +
          '</div>' +
          '<div class="qa-ss-block-52">' +
            '<div class="qa-ss-h-52">1. 아이폰 단축어 설정 <span class="qa-tag-52">iOS 27 · 알림 트리거</span></div>' +
            '<div class="qa-steps-52">' +
              '<div>① 단축어 앱 → <b>자동화</b> → <b>+</b> → <b>알림</b> 선택</div>' +
              '<div>② 알림을 받을 앱에서 <b>롯데카드</b> · <b>KB국민카드(KB Pay)</b> · <b>삼성카드(monimo)</b> · <b>BC카드(페이북)</b>을 골라요. 카드사가 여러 개면 카드사마다 자동화를 하나씩 만들어요.</div>' +
              '<div>③ <span class="qa-inline-52">승인</span> 필터(선택) → <b>즉시 실행</b> → 동작으로 <b>URL 열기</b>를 추가해요.</div>' +
              '<div>④ 아래 주소를 붙여넣고 <span class="qa-inline-52">[알림 제목]</span> · <span class="qa-inline-52">[알림 내용]</span> 자리에 단축어 알림 변수를 끼워 넣어요.</div>' +
            '</div>' +
            '<div class="qa-url-52"><input type="text" id="quickAlertUrlTemplate52" readonly value="' + esc52(urlTemplate52()) + '"><button type="button" class="small-btn" id="quickAlertCopyUrl52">주소 복사</button></div>' +
            '<div class="qa-ss-note-52"><b>카카오톡 알림톡으로 받을 때:</b> 알림 트리거 앱을 <b>카카오톡</b>으로 고르고, 필터를 <b>승인</b> 또는 <b>카드 사용 안내</b>로 걸어 주세요. BC바로카드는 “승인”이라는 말 없이 <b>■ 카드 사용 안내</b>로 오기 때문에 <b>승인</b>만 걸면 BC바로를 놓쳐요. 카드사 앱 푸시(권장)든 카톡 알림톡(<b>승인 · 카드 사용 안내</b> 필터)이든 이 주소 하나로 받아요.</div>' +
            '<div class="qa-ss-note-52">문자(SMS)로만 오는 카드가 있으면: 자동화에서 <b>메시지</b> 트리거를 골라 같은 주소를 열게 해도 돼요. (<span class="qa-inline-52">?quickAlert=[알림 내용]</span> 한 줄 주소도 쓸 수 있어요)</div>' +
          '</div>' +
          '<div class="qa-ss-block-52">' +
            '<div class="qa-ss-h-52">2. 알림 문구 붙여넣어 테스트</div>' +
            '<textarea id="quickAlertPasteInput52" rows="3" placeholder="카드 승인·사용 알림 문구를 그대로 붙여넣어 보세요"></textarea>' +
            '<div class="qa-ss-actions-52"><button type="button" class="small-btn primary" id="quickAlertPasteTest52">테스트</button><span id="quickAlertPasteStatus52" class="qa-ss-status-52" role="status" aria-live="polite"></span></div>' +
          '</div>' +
          '<div class="qa-ss-block-52">' +
            '<div class="qa-ss-h-52">3. 기억하기 규칙 <span id="quickAlertRuleCount52" class="qa-count-52"></span></div>' +
            '<div id="quickAlertRules52" class="qa-rules-52"></div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function applyEnabledUi52() {
    var btn = byId('quickAlertMasterToggle52');
    var box = byId(BOX_ID);
    if (btn) {
      btn.classList.toggle('is-on-52', ui.enabled);
      btn.setAttribute('aria-checked', ui.enabled ? 'true' : 'false');
      btn.setAttribute('aria-label', ui.enabled ? '단축어·알림 빠른 입력 켜짐' : '단축어·알림 빠른 입력 꺼짐');
      var lbl = btn.querySelector('.qa-switch-label-52');
      if (lbl) lbl.textContent = ui.enabled ? 'ON' : 'OFF';
    }
    if (box) box.classList.toggle('qa-off-52', !ui.enabled);
  }

  function renderRules52() {
    var host = byId('quickAlertRules52');
    if (!host) return;
    var rules = getRules52();
    var cnt = byId('quickAlertRuleCount52');
    if (cnt) cnt.textContent = rules.length ? rules.length + '개' : '';
    if (!rules.length) {
      host.innerHTML = '<div class="qa-rules-empty-52">아직 기억한 가맹점이 없어요. 알림 저장할 때 <b>기억하기</b>를 체크하면 여기에 쌓여요.</div>';
      return;
    }
    host.innerHTML = rules.slice().sort(function (a, b) {
      return String((b && (b.updatedAt || b.createdAt)) || '').localeCompare(String((a && (a.updatedAt || a.createdAt)) || ''));
    }).map(function (r) {
      var major = (hasState() ? (state.categories || []) : []).find(function (c) { return c.id === r.majorCategoryId; });
      var sub = major ? (major.children || []).find(function (s) { return s.id === r.subCategoryId; }) : null;
      var catText = major ? (major.name + (sub ? ' › ' + sub.name : '')) : '분류 다시 고르기';
      var srcText;
      if (r.kind === 'account') srcText = ((activeAccounts52().find(function (a) { return a.id === r.accountId; }) || {}).name || '통장') + ' 통장';
      else srcText = (((hasState() ? state.cards : []).find(function (c) { return c.id === r.cardId; }) || {}).name || '카드') + ' 카드';
      var budgetText = '';
      if (r.budgetSource && r.budgetSource !== 'personal') {
        var fund = (hasState() ? (state.purposeFunds || []) : []).find(function (f) { return f.id === r.budgetSource; });
        budgetText = ' · ' + (fund ? fund.name : '목적자금');
      }
      return '<div class="qa-rule-row-52" data-qa-rule52="' + esc52(r.id) + '">' +
        '<div class="qa-rule-main-52"><b>' + esc52(r.keyword || '') + '</b><span>' + esc52(catText + ' · ' + srcText + budgetText) + '</span></div>' +
        '<button type="button" class="small-btn qa-rule-del-52" data-qa-cancel-rule52="' + esc52(r.id) + '">기억 취소</button>' +
      '</div>';
    }).join('');
  }

  function ensureSettingsBox52() {
    if (byId(BOX_ID)) return;
    var grid = document.querySelector('#settings .settings-grid');
    if (!grid) return;
    var box = document.createElement('div');
    box.id = BOX_ID;
    box.className = 'settings-box collapsible-320 collapsed-320 qa-settings-box-52';
    box.setAttribute('data-collapse-key320', 'settings-box:qa52:단축어·알림 빠른 입력');
    box.setAttribute('data-collapse-title320', '단축어·알림 빠른 입력');
    box.innerHTML = settingsBoxHtml52();
    var first = grid.firstElementChild;
    grid.insertBefore(box, first ? first.nextSibling : null);

    byId('quickAlertMasterToggle52').addEventListener('click', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      ui.enabled = !ui.enabled;
      writeEnabled52(ui.enabled);
      applyEnabledUi52();
      if (!ui.enabled) { try { closePopup52(); } catch (e) {} }
      var st = byId('quickAlertPasteStatus52');
      if (st) st.textContent = ui.enabled ? '빠른 입력을 켰어요.' : '빠른 입력을 껐어요. 기억하기 규칙은 그대로 남아 있어요.';
      toast52(ui.enabled ? '단축어·알림 빠른 입력 ON' : '단축어·알림 빠른 입력 OFF (규칙은 보관)');
    });
    byId('quickAlertCopyUrl52').addEventListener('click', function () {
      var text = urlTemplate52();
      var st = byId('quickAlertPasteStatus52');
      copyText52(text).then(function (ok) {
        toast52(ok ? '단축어용 주소를 복사했어요' : '주소를 길게 눌러 직접 복사해 주세요');
        if (st) st.textContent = ok ? '주소를 복사했어요. 단축어 URL 동작에 붙여넣어 주세요.' : '복사가 안 되면 주소칸을 길게 눌러 복사해 주세요.';
      });
    });
    byId('quickAlertPasteTest52').addEventListener('click', function () {
      var st = byId('quickAlertPasteStatus52');
      var input = byId('quickAlertPasteInput52');
      var text = String(input.value || '').trim();
      if (!ui.enabled) { if (st) st.textContent = '빠른 입력이 꺼져 있어요. 위 스위치를 켜면 테스트할 수 있어요.'; return; }
      if (!text) { if (st) st.textContent = '알림 문구를 먼저 붙여넣어 주세요.'; return; }
      var p = P.parse(text, { today: todayStr52(), app: '', hasCards: hasState() ? (state.cards || []).length > 0 : true });
      if (!p.valid) { if (st) st.textContent = '결제 알림이 아니에요 · ' + (p.reason || ''); return; }
      if (st) st.textContent = p.isCancel ? '결제취소 알림이에요. 저장 안내만 보여 줄게요.' : '알림을 읽었어요. 저장할지 골라 주세요.';
      openQuickAlertPopup52(p, 'paste');
    });
    byId('quickAlertRules52').addEventListener('click', function (ev) {
      var btn = ev.target && ev.target.closest ? ev.target.closest('[data-qa-cancel-rule52]') : null;
      if (!btn) return;
      ev.preventDefault();
      var id = btn.getAttribute('data-qa-cancel-rule52');
      var rule = getRules52().find(function (r) { return r && r.id === id; });
      var kw = rule ? rule.keyword : '이 가맹점';
      if (!window.confirm("'" + kw + "' 기억하기 규칙을 지울까요? 다음 알림부터 분류를 다시 골라야 해요.")) return;
      removeRule52(id);
      try { if (typeof saveState === 'function') saveState(); } catch (e) {}
      renderRules52();
      toast52('기억하기 규칙을 지웠어요.');
    });

    try { if (typeof installCollapses320 === 'function') installCollapses320(); } catch (e) {}
    applyEnabledUi52();
    renderRules52();
  }

  function copyText52(text) {
    return new Promise(function (resolve) {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { resolve(true); }, function () { resolve(fallbackCopy52(text)); });
          return;
        }
      } catch (e) {}
      resolve(fallbackCopy52(text));
    });
  }
  function fallbackCopy52(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.left = '-9999px';
      document.body.appendChild(ta); ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  /* ---------------- 주소 파라미터 읽기·지우기 ---------------- */
  function readUrlPayload52() {
    try {
      var url = new URL(location.href);
      var params = url.searchParams;
      var present = false;
      URL_KEYS.forEach(function (k) { if (params.has(k)) present = true; });
      if (!present) return null;
      var quick = params.get('quickAlert') || params.get('alert') || params.get('text') || '';
      var title = params.get('title') || '';
      var body = params.get('body') || '';
      var app = params.get('app') || '';
      URL_KEYS.forEach(function (k) { params.delete(k); });
      var qs = params.toString();
      try { history.replaceState(history.state, '', url.pathname + (qs ? '?' + qs : '') + url.hash); } catch (e) {}
      var text = quick || [title, body].filter(function (x) { return String(x || '').trim(); }).join('\n');
      return { text: text, app: app };
    } catch (e) { return null; }
  }

  function appReady52() {
    if (window.__tossV6Tone4860 !== true) return false;
    var stat = byId('statConsumption');
    if (!stat || !/[0-9]/.test(stat.textContent || '')) return false;
    var boot = byId('verifiedBoot483');
    if (boot && !boot.hidden) return false;
    var lock = byId('privacyLockDlg');
    if (lock && lock.open) return false;
    return true;
  }

  function processText52(text, app, source) {
    if (!ui.enabled) return false; /* 꺼져 있으면 조용히 무시 (규칙·데이터는 그대로) */
    var p = P.parse(text, { today: todayStr52(), app: app || '', hasCards: hasState() ? (state.cards || []).length > 0 : true });
    if (!p.valid) {
      toast52(p.reason || '결제 알림이 아니에요');
      return false;
    }
    return openQuickAlertPopup52(p, source || 'url');
  }

  /* ---------------- 시작: 주소에 실려 온 알림 처리 ---------------- */
  var bootPayload52 = readUrlPayload52();
  if (bootPayload52) {
    if (!ui.enabled) {
      /* 꺼진 상태: 팝업도 토스트도 없이 조용히 무시 (주소만 정리됨) */
    } else {
      (function waitBoot52(tries) {
        if (appReady52()) { processText52(bootPayload52.text, bootPayload52.app, 'url'); return; }
        if (tries > 900) return; /* 약 3분 */
        setTimeout(function () { waitBoot52(tries + 1); }, 200);
      })(0);
    }
  }

  /* ---------------- 부팅 시 설정 박스 붙이기 ---------------- */
  ui.enabled = readEnabled52();
  function boot52() {
    try { ensureSettingsBox52(); } catch (e) { console.warn('PR52 설정 박스 부착 실패', e); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot52);
  else boot52();
  window.addEventListener('load', function () { setTimeout(boot52, 300); });
  setTimeout(boot52, 1200);
  var raf52 = 0;
  if (window.MutationObserver) {
    new MutationObserver(function () {
      if (byId(BOX_ID)) return;
      if (raf52) return;
      raf52 = setTimeout(function () { raf52 = 0; try { ensureSettingsBox52(); } catch (e) {} }, 200);
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.documentElement && !byId(BOX_ID)) boot52();

  /* 테스트·디버그용 (화면에는 쓰지 않음) */
  window.QuickAlert52 = {
    version: '52',
    parse: function (text, opts) { return P.parse(text, opts || { today: todayStr52(), hasCards: hasState() ? (state.cards || []).length > 0 : true }); },
    testText: function (text, app) { return processText52(text, app || '', 'test'); },
    isEnabled: function () { return ui.enabled; },
    setEnabled: function (on) { ui.enabled = Boolean(on); writeEnabled52(ui.enabled); applyEnabledUi52(); if (!ui.enabled) closePopup52(); },
    rules: function () { return getRules52().slice(); },
    urlTemplate: urlTemplate52,
    isReady: appReady52
  };
})();
