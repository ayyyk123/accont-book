/*! 가계부 스크립트: 30-quick-alert-parser-52 — 카드·뱅크·페이 결제 알림 문구 파서 (52차)
   - 하는 일: 알림 문구(한국어 카드/은행/페이 승인·취소 메시지, 카카오톡 알림톡 포함)에서
     금액·가맹점·카드사·할부·취소 여부·날짜/시각·카드 끝 4자리만 읽어냅니다.
   - 하지 않는 일: state 저장, 금액 계산, 기존 거래/잔액/예산/카드값/통계 로직은 전혀 건드리지 않습니다.
   - 이 파일은 문법만 담은 순수 파서라 Node 테스트에서도 그대로 불러 쓸 수 있습니다.
*/
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.QuickAlertParser52 = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* 카드사·페이: 구체적인 이름부터. LOCA(롯데 LOCA 카드)·페이북(BC)·monimo(삼성)·KB Pay도 같은 카드사로 봅니다. */
  var ISSUERS = [
    { key: 'lotte',     name: '롯데카드',   kind: 'card',    re: /롯데\s*카드|롯데카드|롯데\s*LOCA|\bLOCA\b|롯데\s*\d{2,4}\s*(?:승인|취소)/i, match: ['롯데', 'LOCA'] },
    { key: 'kb',        name: 'KB국민카드', kind: 'card',    re: /KB\s*국민\s*카드|KB국민카드|KB국민|국민\s*카드|국민카드|KB\s*Pay|KB\s*페이|KB\s*\d{2,4}\s*(?:승인|취소)/i, match: ['KB', '국민'] },
    { key: 'samsung',   name: '삼성카드',   kind: 'card',    re: /삼성\s*카드|삼성카드|삼성\s*\d{2,4}\s*(?:승인|취소)|monimo|모니모/i, match: ['삼성'] },
    { key: 'bc',        name: 'BC카드',     kind: 'card',    re: /BC\s*카드|BC카드|BC\s*바로|\bBC\b|비씨\s*카드|비씨카드|페이북|paybooc|비씨\s*\d{2,4}\s*(?:승인|취소)/i, match: ['BC', '비씨'] },
    { key: 'shinhan',   name: '신한카드',   kind: 'card',    re: /신한\s*카드|신한카드|신한\s*\d{2,4}\s*(?:승인|취소)|신한\s*SOL|SOL\s*트래블/i, match: ['신한'] },
    { key: 'hyundai',   name: '현대카드',   kind: 'card',    re: /현대\s*카드|현대카드|현대\s*\d{2,4}\s*(?:승인|취소)/i, match: ['현대'] },
    { key: 'woori',     name: '우리카드',   kind: 'card',    re: /우리\s*카드|우리카드|우리\s*\d{2,4}\s*(?:승인|취소)/i, match: ['우리'] },
    { key: 'hana',      name: '하나카드',   kind: 'card',    re: /하나\s*카드|하나카드|하나\s*\d{2,4}\s*(?:승인|취소)/i, match: ['하나'] },
    { key: 'nh',        name: 'NH농협카드', kind: 'card',    re: /NH\s*농협\s*카드|NH\s*농협|농협\s*카드|농협카드|NH\s*페이|농협\s*\d{2,4}\s*(?:승인|취소)/i, match: ['농협', 'NH'] },
    { key: 'kakaobank', name: '카카오뱅크', kind: 'account', re: /카카오\s*뱅크|kakao\s*bank/i,                              match: ['카카오뱅크'] },
    { key: 'kakaopay',  name: '카카오페이', kind: 'card',    re: /카카오\s*페이|kakao\s*pay/i,                               match: ['카카오페이'] },
    { key: 'tossbank',  name: '토스뱅크',   kind: 'account', re: /토스\s*뱅크/i,                                             match: ['토스뱅크', '토스'] },
    { key: 'tosspay',   name: '토스페이',   kind: 'card',    re: /토스\s*페이|toss\s*pay/i,                                   match: ['토스'] },
    { key: 'toss',      name: '토스',       kind: 'card',    re: /토스|toss/i,                                                match: ['토스'] }
  ];

  var CANCEL_RE = /(승인\s*취소|취소\s*승인|결제\s*취소|매입\s*취소|청구\s*취소|승인취소|취소\s*완료|취소되었|환불)/;
  var CANCEL_LOOSE_RE = /(^|[\s\]\)])취소($|[\s.,!\]\)])/;

  var EXCLUDE_AMOUNT_PRE = /(누적|잔액|잔여|한도|가용|포인트|적립|리워드|마일리지|캐시백|청구예정|결제예정|할인|수수료|사용가능|이용가능|상한)/;

  function cleanSpace(s) {
    return String(s == null ? '' : s).replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{2,}/g, '\n').trim();
  }

  /* 카카오톡 알림톡 아래에 늘 붙는 안내 꼬리말은 읽지 않습니다. */
  function stripKakaoFooter(text) {
    var lines = String(text || '').replace(/\r/g, '\n').split('\n');
    var out = [];
    for (var i = 0; i < lines.length; i += 1) {
      var l = lines[i].trim();
      if (!l) continue;
      /* 꼬리말이 같은 줄 뒤에 붙어 있으면 그 지점부터 잘라 냅니다 (한 줄로 이어 붙인 문구도 처리) */
      l = l.replace(/채널\s*추가하고[\s\S]*$/, '').trim();
      l = l.replace(/카카오톡으로\s*받기[\s\S]*$/, '').trim();
      l = l.replace(/마케팅\s*메시지[\s\S]*$/, '').trim();
      l = l.replace(/(?:※\s*)?스미싱[\s\S]*$/, '').trim();
      if (!l) continue;
      if (/^(무료\s*)?수신\s*거부/.test(l)) continue;
      if (/(클릭하지\s*마|절대\s*알려주지)/.test(l)) continue;
      out.push(l);
    }
    return out.join('\n');
  }

  function detectIssuer(text, app) {
    var full = String(app || '') + ' ' + String(text || '');
    for (var i = 0; i < ISSUERS.length; i += 1) {
      if (ISSUERS[i].re.test(full)) return { key: ISSUERS[i].key, name: ISSUERS[i].name, kind: ISSUERS[i].kind, match: ISSUERS[i].match };
    }
    return null;
  }

  function detectLast4(text) {
    var s = String(text || '');
    var pats = [
      /(?:카드|삼성|롯데|국민|비씨|BC|신한|현대|우리|하나|농협)\s*(\d{4})\s*(?:승인|취소)/i,
      /끝\s*자리\s*[:：]?\s*(\d{4})/,
      /끝\s*4\s*자리\s*[:：]?\s*(\d{4})/,
      /카드\s*끝\s*[:：]?\s*(\d{4})/,
      /\*\s*\*\s*\*+\s*-?\s*(\d{4})/,
      /x{2,}\s*-?\s*(\d{4})\b/i,
      /\(\s*(\d{4})\s*\)/
    ];
    for (var i = 0; i < pats.length; i += 1) {
      var m = pats[i].exec(s);
      if (m) return m[1];
    }
    return '';
  }

  function yearOf(todayStr) { var m = /^(\d{4})/.exec(String(todayStr || '')); return m ? m[1] : String(new Date().getFullYear()); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function validYmd(y, mo, d) { return mo >= 1 && mo <= 12 && d >= 1 && d <= 31; }
  function shiftYearIfFuture(dateStr, todayStr) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || !/^\d{4}-\d{2}-\d{2}$/.test(String(todayStr || ''))) return dateStr;
    var d = new Date(dateStr + 'T00:00:00');
    var t = new Date(todayStr + 'T00:00:00');
    if (isNaN(d.getTime()) || isNaN(t.getTime())) return dateStr;
    if ((d.getTime() - t.getTime()) > 7 * 86400000) return String(Number(dateStr.slice(0, 4)) - 1) + dateStr.slice(4);
    return dateStr;
  }

  function detectDateTime(text, todayStr) {
    var s = String(text || '');
    var out = { date: '', time: '' };
    /* 1순위: 날짜 바로 뒤에 시각이 붙은 'MM/DD HH:mm' (카드 알림의 기본 모양, '1.2' 같은 숫자 오인 방지) */
    var mdt = /(^|[^\d])(\d{1,2})\s*[-.\/]\s*(\d{1,2})\s+(\d{1,2})\s*:\s*(\d{1,2})(?!\d)/.exec(s);
    if (mdt && validYmd(0, Number(mdt[2]), Number(mdt[3])) && Number(mdt[4]) <= 23 && Number(mdt[5]) <= 59) {
      out.date = yearOf(todayStr) + '-' + pad2(Number(mdt[2])) + '-' + pad2(Number(mdt[3]));
      out.time = pad2(Number(mdt[4])) + ':' + pad2(Number(mdt[5]));
      out.date = shiftYearIfFuture(out.date, todayStr);
      return out;
    }
    var m = /(\d{4})\s*[-.\/]\s*(\d{1,2})\s*[-.\/]\s*(\d{1,2})/.exec(s);
    if (m && validYmd(Number(m[1]), Number(m[2]), Number(m[3]))) {
      out.date = m[1] + '-' + pad2(Number(m[2])) + '-' + pad2(Number(m[3]));
      s = s.replace(m[0], ' ');
    }
    if (!out.date) {
      var k = /(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(s);
      if (k && validYmd(0, Number(k[1]), Number(k[2]))) {
        out.date = yearOf(todayStr) + '-' + pad2(Number(k[1])) + '-' + pad2(Number(k[2]));
        s = s.replace(k[0], ' ');
      }
    }
    if (!out.date) {
      var md = /(^|[^\d])(\d{1,2})\s*[-.\/]\s*(\d{1,2})(?!\d)/.exec(s);
      if (md && validYmd(0, Number(md[2]), Number(md[3]))) {
        out.date = yearOf(todayStr) + '-' + pad2(Number(md[2])) + '-' + pad2(Number(md[3]));
      }
    }
    out.date = shiftYearIfFuture(out.date, todayStr);
    var t = /(^|[^\d])(\d{1,2})\s*:\s*(\d{2})(?!\d)/.exec(s);
    if (t && Number(t[2]) <= 23 && Number(t[3]) <= 59) out.time = pad2(Number(t[2])) + ':' + t[3];
    return out;
  }

  function lineHasDateTime(line) {
    var s = String(line || '');
    return /(\d{4}\s*[-.\/]\s*\d{1,2}\s*[-.\/]\s*\d{1,2})|(\d{1,2}\s*[-.\/]\s*\d{1,2})|(\d{1,2}\s*월\s*\d{1,2}\s*일)/.test(s) && /\d{1,2}\s*:\s*\d{2}/.test(s);
  }

  /* 금액 후보: '누적/잔액/한도/포인트...' 앞에 붙은 금액은 제외합니다. */
  function amountCandidates(text) {
    var out = [];
    var s = String(text || '');
    var re = /(\d{1,3}(?:,\d{3})+|\d+)\s*원/g;
    var m;
    while ((m = re.exec(s))) {
      var idx = m.index;
      var lineStart = s.lastIndexOf('\n', idx - 1) + 1;
      var before = s.slice(lineStart, idx);
      var after = s.slice(idx + m[0].length, idx + m[0].length + 18);
      var digits = m[1].replace(/,/g, '');
      if (!/^\d+$/.test(digits)) continue;
      var val = Number(digits);
      if (!isFinite(val) || val <= 0) continue;
      var preCompact = before.replace(/\s+/g, '');
      var preTail = preCompact.slice(-10);
      if (EXCLUDE_AMOUNT_PRE.test(preTail)) continue;
      var score = 0;
      if (/^\s*(승인|일시불|할부|출금|결제|사용|취소|환불|승인취소)/.test(after)) score += 3;
      else if (/(승인|일시불|할부|출금|결제|사용|취소|환불)/.test(after)) score += 1;
      if (/(금액|승인금액|결제금액|사용금액)\s*[:：]?\s*$/.test(before)) score += 2;
      if (before.trim().length > 0) score += 1;
      out.push({ value: val, index: idx, score: score, before: before, after: after });
    }
    return out;
  }

  function pickAmount(cands) {
    if (!cands.length) return null;
    var best = cands[0];
    for (var i = 1; i < cands.length; i += 1) if (cands[i].score > best.score) best = cands[i];
    return best;
  }

  function detectInstallment(text) {
    var s = String(text || '');
    var m = /(\d{1,2})\s*개\s*월\s*할부/.exec(s) || /할부\s*(\d{1,2})\s*개\s*월/.exec(s) || /(\d{1,2})\s*회\s*할부/.exec(s);
    if (m) {
      var n = Number(m[1]);
      if (n >= 2 && n <= 36) return { months: n, label: n + '개월 할부' };
      if (n === 1) return { months: 1, label: '일시불' };
    }
    if (/무이자\s*할부|할부/.test(s)) return { months: 1, label: '할부' };
    if (/일시불/.test(s)) return { months: 1, label: '일시불' };
    return { months: 1, label: '' };
  }

  /* 가맹점 이름에서 카드사·날짜·금액·상태어·이름(홍길동님/김*영)을 걷어냅니다. (주)는 살려 둡니다. */
  function stripToMerchant(text, issuer, app) {
    var s = String(text || '');
    if (app) s = s.replace(String(app), ' ');
    s = s.replace(/\r/g, '\n');
    s = s.replace(/\(주\)/g, '\u3271'); /* ㈜ — 괄호 제거 때 날아가지 않게 보호 */
    s = s.replace(/\[[^\]\n]{0,40}\]/g, ' ');
    s = s.replace(/\([^)\n]{0,40}\)/g, ' ');
    s = s.replace(/\{[^}\n]{0,40}\}/g, ' ');
    s = s.replace(/https?:\/\/\S+/gi, ' ');
    s = s.replace(/\b0\d{1,2}[-\s]?\d{3,4}[-\s]?\d{4}\b/g, ' ');
    s = s.replace(/\b\d{3,4}-\d{4}\b/g, ' ');
    s = s.replace(/(승인\s*번호|사업자\s*번호|전화\s*번호|카드\s*번호|거래\s*번호|단말기\s*번호|승인\s*No\.?)\s*[:：]?\s*[\d*-]+/gi, ' ');
    s = s.replace(/\d{4}\s*[-.\/년]\s*\d{1,2}\s*[-.\/월]\s*\d{1,2}\s*일?/g, ' ');
    s = s.replace(/\d{1,2}\s*월\s*\d{1,2}\s*일/g, ' ');
    s = s.replace(/(^|[^\d])\d{1,2}\s*[-.\/]\s*\d{1,2}(?!\d)/g, '$1 ');
    s = s.replace(/(오전|오후)?\s*\d{1,2}\s*:\s*\d{2}(\s*:\s*\d{2})?/g, ' ');
    s = s.replace(/(\d{1,3}(?:,\d{3})+|\d+)\s*원/g, ' ');
    s = s.replace(/\d{1,2}\s*(개\s*월|회)\s*할부/g, ' ');
    s = s.replace(/할부\s*\d{1,2}\s*(개\s*월|회)/g, ' ');
    s = s.replace(/무이자\s*할부|일시불|할부/g, ' ');
    for (var i = 0; i < ISSUERS.length; i += 1) s = s.replace(new RegExp(ISSUERS[i].re.source, 'gi'), ' ');
    if (issuer && issuer.name) s = s.split(issuer.name).join(' ');
    /* 이름: 홍길동님 · 김*영 · 김*영님 */
    s = s.replace(/[가-힣]\s*\*\s*[가-힣]{0,2}\s*님?/g, ' ');
    s = s.replace(/[가-힣]{2,4}\s*님/g, ' ');
    s = s.replace(/고객\s*님/g, ' ');
    s = s.replace(/(가맹점명|가맹점|사용처|이용처|상호명|상호|결제금액|승인금액|사용금액|청구금액|누적금액|총누적|누적|잔여한도|잔액|한도|포인트|적립|금액|비고|구분|결제수단|카드종류|고객센터|고객\s*센터)\s*[:：]?/g, ' ');
    s = s.replace(/(승인\s*취소|취소\s*승인|결제\s*취소|매입\s*취소|청구\s*취소|승인취소|환불|승인|결제|출금|입금|이체|사용|완료|안내|알림|성공|처리|요청|자동이체|감사합니다|이용해\s*주셔서)/g, ' ');
    s = s.replace(/(^|\s)(체크|신용|법인|개인)?\s*카드(?=\s|$)/g, ' ');
    s = s.replace(/(^|\s)(체크|신용|법인)(?=\s|$)/g, ' ');
    s = s.replace(/(^|\s)앱\s*카드(?=\s|$)/g, ' ');
    s = s.replace(/[|·•,;:=\-\(\)\[\]{}<>"'“”‘’~!?\/\\■●▶※☏☎]/g, ' ');
    s = s.replace(/\s+/g, ' ').trim();
    if (s.length > 40) s = s.slice(0, 40).trim();
    if (!/[가-힣A-Za-z]/.test(s)) return '';
    return s;
  }

  function cleanMerchantPhrase(raw) {
    var v = stripToMerchant(raw, null, null);
    v = v.replace(/\u3271\s*/g, '(주) ').replace(/\s+/g, ' ').trim();
    return v;
  }

  function labeledMerchant(text) {
    var m = /(?:가맹점명|가맹점|사용처|이용처|상호명|상호)\s*[:：]\s*([^\n\r]{1,50})/.exec(String(text || ''));
    if (!m) return '';
    return cleanMerchantPhrase(m[1]);
  }

  function isMaskedNameLine(line) {
    var l = String(line || '').trim();
    return /^[가-힣]{1,3}\s*\*+\s*[가-힣]{0,3}\s*님?$/.test(l) || /^[가-힣]{2,4}\s*님$/.test(l) || /^\*\s*[가-힣]{1,3}$/.test(l);
  }
  function isNoiseLine(line) {
    var l = String(line || '').trim();
    if (!l) return true;
    if (/^(총\s*)?(누적|잔액|잔여|한도|포인트|적립)/.test(l)) return true;
    if (/(승인\s*번호|사업자\s*번호|거래\s*번호)/.test(l)) return true;
    if (/^(■|●|▶|※|\[)/.test(l)) return true;
    if (/(고객\s*센터|고객센터|상담\s*전화|스미싱|보이스피싱|☏|☎)/.test(l)) return true;
    if (isMaskedNameLine(l)) return true;
    return false;
  }
  /* 카드사 머리줄: 'KB국민카드0039승인', '삼성0529승인 김*영', '[롯데카드] ...' 처럼 카드사+승인만 있는 줄 */
  function isHeaderLine(line, issuer) {
    var l = String(line || '').trim();
    if (!l) return false;
    if (!/(승인|취소|안내)/.test(l)) return false;
    var rest = cleanMerchantPhrase(l);
    if (!rest) return true;
    if (issuer) {
      var words = rest.split(/\s+/).filter(Boolean);
      if (words.length && words.every(function (w) { return /^\d{2,4}$/.test(w) || isMaskedNameLine(w); })) return true;
    }
    return false;
  }
  /* '비씨카드 고객센터:1588-4000', '위' 같은 안내 꼬리줄 거르기 */
  function isFooterLikeLine(line) {
    var l = String(line || '').trim();
    if (!l) return true;
    if (/(고객\s*센터|고객센터|상담|문의|신고)/.test(l) && /\d{3,4}/.test(l)) return true;
    if (/(서울|경기|부산|대구|인천|광주|대전|울산|세종|제주)[^\n]{0,20}(구|시|로|길|동)\s/.test(l) && /(☏|☎|\(\s*0\d)/.test(l)) return true;
    return false;
  }
  function containsChosenAmount(line, amount) {
    if (!amount) return false;
    var re = /(\d{1,3}(?:,\d{3})+|\d+)\s*원/g, m;
    while ((m = re.exec(line))) {
      if (Number(m[1].replace(/,/g, '')) === amount) return true;
    }
    return false;
  }
  /* 그 줄에서 금액만 빼고 나면 이름·상태어 말고 아무것도 안 남는 '금액 줄'인지 */
  function isAmountOnlyLine(line, amount) {
    if (!containsChosenAmount(line, amount)) return false;
    var l = String(line || '');
    var s = l.replace(/(\d{1,3}(?:,\d{3})+|\d+)\s*원/g, ' ');
    s = s.replace(/누적금액|누적|승인\s*취소|승인취소|승인|취소|일시불|할부|결제|출금|사용|금액|,|\./g, ' ');
    s = s.replace(/\s+/g, ' ').trim();
    return s === '';
  }

  /* 줄 단위 가맹점 추출 — 카카오톡 알림톡 3가지 실제 배치를 모두 처리합니다.
     (롯데) 상호 / 400원 승인 / 이름 LOCA ... / 일시불, 01/01 18:40
     (KB)  KB국민카드0039승인 / 이름님 / 185,400원 일시불 / 01/01 21:49 / (주) 이랜드월드
     (삼성) 삼성0529승인 이름 / 107,000원 일시불 / 01/01 14:45 주식회사카카오 */
  function merchantFromLines(text, issuer, app, amount) {
    var labeled = labeledMerchant(text);
    if (labeled) return labeled;

    var lines = String(text || '').split('\n').map(function (x) { return x.replace(/\s+/g, ' ').trim(); }).filter(Boolean);

    /* 1) 같은 줄에 가맹점과 금액: "스타벅스 4,500원 일시불 승인", "카카오페이 4,500원 승인 스타벅스",
          "01/01 14:45 주식회사카카오"처럼 한 줄로 합쳐져도 금액 옆 가맹점을 먼저 찾습니다. */
    for (var j = 0; j < lines.length; j += 1) {
      var ln = lines[j];
      if (!containsChosenAmount(ln, amount)) continue;
      var reA = /(\d{1,3}(?:,\d{3})+|\d+)\s*원/g, mm, hit = null;
      while ((mm = reA.exec(ln))) {
        if (Number(mm[1].replace(/,/g, '')) === amount) { hit = mm; break; }
      }
      if (!hit) continue;
      var before = ln.slice(0, hit.index);
      var after = ln.slice(hit.index + hit[0].length);
      var cb = cleanMerchantPhrase(before);
      if (cb && !isMaskedNameLine(cb) && !isHeaderLine(before, issuer)) return cb;
      var ca = cleanMerchantPhrase(after);
      if (ca && !isMaskedNameLine(ca)) return ca;
    }

    /* 2) 같은 줄에 날짜·시각과 가맹점이 함께: "01/01 14:45 주식회사카카오", "[BC카드] 01/02 13:05 스타벅스 ..." */
    for (var i = 0; i < lines.length; i += 1) {
      if (!lineHasDateTime(lines[i])) continue;
      if (isNoiseLine(lines[i])) continue;
      var c1 = cleanMerchantPhrase(lines[i]);
      if (c1 && !isMaskedNameLine(c1)) return c1;
    }

    /* 3) 날짜·시각만 있는 줄 바로 다음 줄이 가맹점 (KB 배치) */
    for (var k = 0; k < lines.length; k += 1) {
      if (!lineHasDateTime(lines[k])) continue;
      var onlyTime = cleanMerchantPhrase(lines[k]);
      if (onlyTime) continue; /* 이 줄에 가맹점이 있으면 위 1)에서 이미 처리됨 */
      for (var n = k + 1; n < lines.length; n += 1) {
        if (isNoiseLine(lines[n]) || isFooterLikeLine(lines[n])) continue;
        if (containsChosenAmount(lines[n], amount)) break;
        var c3 = cleanMerchantPhrase(lines[n]);
        if (c3 && !isMaskedNameLine(c3) && !isHeaderLine(lines[n], issuer)) return c3;
        break;
      }
    }

    /* 4) 금액만 있는 줄 바로 앞 줄이 가맹점 (롯데 배치) */
    for (var p = 1; p < lines.length; p += 1) {
      if (!isAmountOnlyLine(lines[p], amount)) continue;
      var prev = lines[p - 1];
      if (isNoiseLine(prev) || isFooterLikeLine(prev) || isHeaderLine(prev, issuer) || lineHasDateTime(prev) || containsChosenAmount(prev, amount)) continue;
      var c4 = cleanMerchantPhrase(prev);
      if (c4 && !isMaskedNameLine(c4)) return c4;
    }

    /* 5) 마지막: 평범한 줄 중 카드사 머리줄·이름줄·누적줄이 아닌 줄 */
    for (var q = 0; q < lines.length; q += 1) {
      var l5 = lines[q];
      if (isNoiseLine(l5) || isFooterLikeLine(l5) || isHeaderLine(l5, issuer) || lineHasDateTime(l5)) continue;
      if (containsChosenAmount(l5, amount) && isAmountOnlyLine(l5, amount)) continue;
      var c5 = cleanMerchantPhrase(l5);
      if (c5 && !isMaskedNameLine(c5)) return c5;
    }

    /* 6) 그래도 없으면 문구 전체에서 걷어내기 */
    return cleanMerchantPhrase(text);
  }

  function normalizeKeyword(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/[\s\-_.,·•'"`()\[\]{}]/g, '').replace(/^(주식회사|\(주\)|주\))/, '').trim();
  }

  function keywordOf(merchant) {
    var s = String(merchant == null ? '' : merchant).replace(/\s+/g, ' ').trim();
    s = s.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim();
    return s;
  }

  function guessCategory(merchant) {
    var s = String(merchant || '');
    var rules = [
      { re: /(배달의민족|배민|요기요|쿠팡이츠|배달통)/, major: '식비', sub: '배달·간식' },
      { re: /(이마트|홈플러스|롯데마트|코스트코|농협하나로|하나로마트|마트|편의점|GS25|CU|씨유|세븐일레븐|이마트24)/, major: '식비', sub: '장보기' },
      { re: /(스타벅스|투썸|이디야|메가커피|컴포즈|빽다방|커피|카페|베이커리|파리바게뜨|뚜레쥬르|던킨|크리스피|롯데리아|맥도날드|버거킹|맘스터치|KFC|피자|치킨|김밥|분식|국밥|초밥|식당|레스토랑)/i, major: '식비', sub: '외식' },
      { re: /(지하철|버스|택시|카카오T|카카오택시|우버|코레일|KTX|SRT|고속철도|철도|교통카드)/, major: '교통', sub: '대중교통' },
      { re: /(주유|GS칼텍스|SK엔크린|S-OIL|에스오일|현대오일뱅크|충전|하이패스|주차)/, major: '교통', sub: '주유·충전' },
      { re: /(한화손해보험|삼성화재|현대해상|KB손해보험|DB손해보험|메리츠화재|보험료|보험)/, major: '의료·보험', sub: '보험료' },
      { re: /(병원|의원|약국|치과|한의원|보건소|건강검진)/, major: '의료·보험', sub: '병원·약국' },
      { re: /(넷플릭스|유튜브|디즈니|왓챠|티빙|웨이브|CGV|메가박스|롯데시네마|영화관|공연|교보문고|예스24|알라딘)/, major: '여가', sub: '문화·취미' },
      { re: /(이랜드월드|이랜드|뉴코아|스파오|미쏘|후아유)/, major: '쇼핑', sub: '의류' },
      { re: /(올리브영|무신사|지그재그|에이블리|아마존|쿠팡|네이버쇼핑|SSG|11번가|G마켓|옥션|온라인쇼핑)/, major: '쇼핑', sub: '온라인쇼핑' },
      { re: /(미용|헤어|네일)/, major: '쇼핑', sub: '미용' },
      { re: /(SKT|KT|LG\s*U\+|유플러스|통신|인터넷|알뜰폰)/i, major: '생활', sub: '통신비' },
      { re: /(관리비|전기요금|한전|가스요금|도시가스|수도요금|수자원)/, major: '생활', sub: '관리비' }
    ];
    for (var i = 0; i < rules.length; i += 1) if (rules[i].re.test(s)) return { major: rules[i].major, sub: rules[i].sub };
    return null;
  }

  function parse(text, opts) {
    opts = opts || {};
    var raw = String(text == null ? '' : text);
    var body = stripKakaoFooter(raw);
    var cleaned = cleanSpace(body);
    var app = String(opts.app || '').trim();
    var todayStr = String(opts.today || '');
    var out = {
      raw: raw, cleaned: cleaned, app: app,
      valid: false, canSave: false, reason: '', noise: '',
      isCancel: false, kind: '', issuerKey: '', issuerName: '',
      cardLast4: '', amount: 0, merchant: '', date: '', time: '',
      installmentMonths: 1, installmentLabel: '', signal: ''
    };
    if (!cleaned) { out.reason = '알림 문구가 비어 있어요.'; return out; }

    var issuer = detectIssuer(cleaned, app);
    out.issuerKey = issuer ? issuer.key : '';
    out.issuerName = issuer ? issuer.name : '';
    out.cardLast4 = detectLast4(cleaned);
    var dt = detectDateTime(cleaned, todayStr);
    out.date = dt.date;
    out.time = dt.time;

    /* 인증·로그인 알림은 결제가 아닙니다 */
    if (/(인증\s*번호|인증\s*코드|OTP|일회용\s*비밀번호|보안\s*코드|로그인\s*코드|인증을\s*완료)/i.test(cleaned)) {
      out.noise = 'auth'; out.reason = '인증·로그인 알림이라 결제가 아니에요.'; return out;
    }
    /* 광고·이벤트 알림: 승인/출금 같은 결제 신호가 없으면 결제로 보지 않습니다 */
    var promo = /(광고|수신\s*거부|무료\s*수신\s*거부|이벤트|프로모션|쿠폰|당첨|설문|혜택\s*안내|캐시백\s*안내)/.test(cleaned);
    if (promo && !/(승인|출금|결제\s*완료|사용\s*완료|승인취소)/.test(cleaned)) {
      out.noise = 'promo'; out.reason = '광고·이벤트 알림이라 결제가 아니에요.'; return out;
    }

    /* 카드·은행·페이 결제 알림의 기본 형식인지 확인 (일반 카톡·잡담을 걸러 냄)
       → 카드사 이름 · 날짜+시각 · 일시불/할부/출금/입금/취소 같은 결제 구조 중 하나는 있어야 합니다.
       "내가 어제 카드 승인 30,000원 받았어" 같은 잡담은 '카드'라는 단어만으로 통과되지 않습니다. */
    var hasDateTime = !!(dt.date && dt.time);
    var structured = Boolean(issuer) || hasDateTime || /(일시불|할부|출금|환불|이체|입금|승인\s*취소|취소\s*승인|결제\s*취소|승인취소|매입\s*취소|결제\s*완료|사용\s*완료|자동\s*이체)/.test(cleaned);
    var hasPaySignal = /(승인\s*취소|취소\s*승인|결제\s*취소|승인취소|승인|출금|결제|사용|환불|이체|입금)/.test(cleaned);
    if (!structured || (!hasPaySignal && !issuer)) {
      out.reason = '결제 알림 형식이 아니라 저장하지 않았어요.'; return out;
    }
    out.signal = (/승인\s*취소|취소\s*승인|결제\s*취소|승인취소|승인|출금|결제|사용|환불|이체|입금/.exec(cleaned) || [''])[0];

    var cands = amountCandidates(cleaned);
    var picked = pickAmount(cands);
    if (picked) out.amount = picked.value;
    if (!out.amount) { out.reason = '결제 금액(원)을 찾지 못했어요.'; return out; }

    out.merchant = merchantFromLines(cleaned, issuer, app, out.amount);

    var inst = detectInstallment(cleaned);
    out.installmentMonths = inst.months;
    out.installmentLabel = inst.label;

    out.isCancel = (CANCEL_RE.test(cleaned) || CANCEL_LOOSE_RE.test(cleaned)) && !/취소\s*불가|취소\s*수수료/.test(cleaned);

    if (!out.merchant) { out.reason = '가맹점 이름을 찾지 못했어요.'; return out; }

    if (issuer) out.kind = issuer.kind;
    else if (/(카드|승인|일시불|할부)/.test(cleaned)) out.kind = 'card';
    else if (/(뱅크|은행|출금|이체|입금)/.test(cleaned)) out.kind = 'account';
    else out.kind = opts.hasCards === false ? 'account' : 'card';

    out.valid = true;
    out.canSave = !out.isCancel;
    if (out.isCancel) out.reason = '결제취소 알림은 자동으로 저장하지 않아요.';
    return out;
  }

  return {
    ISSUERS: ISSUERS,
    parse: parse,
    detectIssuer: detectIssuer,
    detectDateTime: detectDateTime,
    detectLast4: detectLast4,
    amountCandidates: amountCandidates,
    stripKakaoFooter: stripKakaoFooter,
    normalizeKeyword: normalizeKeyword,
    keywordOf: keywordOf,
    guessCategory: guessCategory
  };
});
