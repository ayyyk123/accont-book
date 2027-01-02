/* 가계부 52차 — 알림 문구 파서 단위 테스트 (Node)
   실행: node tests/quick-alert-parser-52.test.js
   - 아래 알림 예시는 모두 가짜(익명화) 금액·이름·카드 끝자리입니다.
   - 실제 카드 알림톡 4종(롯데 LOCA · KB국민 · 삼성 · BC바로)의 줄 배치만 그대로 따랐습니다. */
const P = require('../js/30-quick-alert-parser-52.js');
const TODAY = '2027-01-02';
let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { pass += 1; console.log('  ok   ' + name); }
  else { fail += 1; console.log('  FAIL ' + name + ' :: ' + JSON.stringify(detail)); }
}

const cases = [
  /* ---------- 카카오톡 카드 알림톡 (실제 4종 줄 배치) ---------- */
  { name: '카톡 롯데(LOCA) — 카드사 이름 없이 LOCA로만 표시',
    text: ['스타벅스코리아', '4,800원 승인', '홍*동 LOCA LIKIT 1.2(1*2*)', '일시불, 01/01 18:40', '누적금액 512,300원', '', '채널 추가하고 이 채널의 마케팅 메시지 등을 카카오톡으로 받기'].join('\n'),
    exp: { valid: true, canSave: true, isCancel: false, amount: 4800, merchant: '스타벅스코리아', issuerKey: 'lotte', issuerName: '롯데카드', date: '2027-01-01', time: '18:40', installmentMonths: 1, installmentLabel: '일시불', kind: 'card' } },
  { name: '카톡 롯데(LOCA) — 한 줄로 이어 붙여도 동작',
    text: '스타벅스코리아 4,800원 승인 홍*동 LOCA LIKIT 1.2(1*2*) 일시불, 01/01 18:40 누적금액 512,300원 채널 추가하고 이 채널의 마케팅 메시지 등을 카카오톡으로 받기',
    exp: { valid: true, amount: 4800, merchant: '스타벅스코리아', issuerKey: 'lotte', date: '2027-01-01', time: '18:40' } },
  { name: '카톡 KB국민 — 머리줄의 카드 끝 4자리 + 다음 줄 가맹점(주)',
    text: ['KB국민카드1234승인', '홍*동님', '58,400원 일시불', '01/01 21:49', '(주)  이랜드월드', '누적987,654원', '', '채널 추가하고 이 채널의 마케팅 메시지 등을 카카오톡으로 받기'].join('\n'),
    exp: { valid: true, canSave: true, isCancel: false, amount: 58400, merchant: '(주) 이랜드월드', issuerKey: 'kb', issuerName: 'KB국민카드', cardLast4: '1234', date: '2027-01-01', time: '21:49', installmentLabel: '일시불' } },
  { name: '카톡 KB국민 — 할부 3개월',
    text: ['KB국민카드1234승인', '홍*동님', '58,400원 3개월 할부', '01/01 21:49', '(주) 이랜드월드', '누적987,654원'].join('\n'),
    exp: { valid: true, amount: 58400, merchant: '(주) 이랜드월드', issuerKey: 'kb', cardLast4: '1234', installmentMonths: 3, installmentLabel: '3개월 할부' } },
  { name: '카톡 KB국민 — 승인취소',
    text: ['KB국민카드1234승인취소', '홍*동님', '58,400원 일시불', '01/01 21:49', '(주)  이랜드월드', '누적987,654원'].join('\n'),
    exp: { valid: true, canSave: false, isCancel: true, amount: 58400, merchant: '(주) 이랜드월드', issuerKey: 'kb', cardLast4: '1234' } },
  { name: '카톡 삼성 — 날짜·시각 줄 뒤에 가맹점이 같은 줄',
    text: ['삼성1234승인 홍*동', '37,000원 일시불', '01/01 14:45 주식회사카카오', '누적654,321원', '', '채널 추가하고 이 채널의 마케팅 메시지 등을 카카오톡으로 받기'].join('\n'),
    exp: { valid: true, canSave: true, isCancel: false, amount: 37000, merchant: '주식회사카카오', issuerKey: 'samsung', issuerName: '삼성카드', cardLast4: '1234', date: '2027-01-01', time: '14:45', installmentLabel: '일시불' } },
  { name: '카톡 삼성 — 할부',
    text: ['삼성1234승인 홍*동', '37,000원 3개월 할부', '01/01 14:45 주식회사카카오', '누적654,321원'].join('\n'),
    exp: { valid: true, amount: 37000, merchant: '주식회사카카오', issuerKey: 'samsung', installmentMonths: 3 } },
  { name: '카톡 BC바로 — 승인이라는 단어 없이 ■ 카드 사용 안내',
    text: ['■ 카드 사용 안내', 'BC바로 홍*동님', 'kt DC PLUS BC바로(1234)', '27,900원 일시불 12/24 19:47', '총누적 456,789원', '비씨카드 고객센터:1588-4000', ' ', '한화손해보험(주)', '( 서울 영등포구 여의대로 56  ☏ 0215668000 )', '', '※스미싱, 보이스피싱 범죄가 지속 발생되고 있습니다. 의심스러운 URL주소는 클릭하지 마시고, 타인에게 신분증 및 카드 비밀번호 등은 절대 알려주지 마세요!!'].join('\n'),
    exp: { valid: true, canSave: true, isCancel: false, amount: 27900, merchant: '한화손해보험(주)', issuerKey: 'bc', issuerName: 'BC카드', cardLast4: '1234', date: '2026-12-24', time: '19:47', installmentLabel: '일시불', kind: 'card' } },
  { name: '카톡 BC바로 — 할부',
    text: ['■ 카드 사용 안내', 'BC바로 홍*동님', 'kt DC PLUS BC바로(1234)', '27,900원 2개월 할부 12/24 19:47', '총누적 456,789원', '비씨카드 고객센터:1588-4000', '', '한화손해보험(주)'].join('\n'),
    exp: { valid: true, amount: 27900, merchant: '한화손해보험(주)', issuerKey: 'bc', installmentMonths: 2 } },
  { name: '카톡 BC바로 — 금액 줄에 취소가 붙으면 저장 불가',
    text: ['■ 카드 사용 안내', 'BC바로 홍*동님', 'kt DC PLUS BC바로(1234)', '27,900원 일시불 12/24 19:47 취소', '총누적 456,789원', '비씨카드 고객센터:1588-4000', '', '한화손해보험(주)'].join('\n'),
    exp: { valid: true, canSave: false, isCancel: true, amount: 27900 } },

  /* ---------- 일반 카드/은행/페이 문자·푸시 ---------- */
  { name: 'KB국민 승인 (일시불, 누적 제외)',
    text: '[KB국민카드] 01/02 12:34 스타벅스 4,500원 일시불 승인\n누적 1,234,560원',
    exp: { valid: true, canSave: true, isCancel: false, amount: 4500, merchant: '스타벅스', issuerKey: 'kb', issuerName: 'KB국민카드', date: '2027-01-02', time: '12:34', installmentMonths: 1, kind: 'card', cardLast4: '' } },
  { name: 'KB국민 (카드 끝4자리 + 이름)',
    text: 'KB국민카드(5678) 홍길동님 스타벅스 4,500원 일시불 승인',
    exp: { valid: true, amount: 4500, merchant: '스타벅스', issuerKey: 'kb', cardLast4: '5678', installmentLabel: '일시불' } },
  { name: '롯데 승인 + 누적',
    text: '[롯데카드] 01/02 21:40 배달의민족 23,500원 일시불 승인 (누적 456,700원)',
    exp: { valid: true, amount: 23500, merchant: '배달의민족', issuerKey: 'lotte', issuerName: '롯데카드', time: '21:40', date: '2027-01-02' } },
  { name: '롯데 라벨 형식',
    text: '롯데카드 승인 안내\n가맹점: 이마트24 강남역점\n금액: 12,300원\n일시불\n누적금액: 812,300원',
    exp: { valid: true, amount: 12300, merchant: '이마트24 강남역점', issuerKey: 'lotte' } },
  { name: '삼성 할부 3개월',
    text: '[삼성카드] 01/03 08:20 애플 19,000원 3개월 할부 승인\n누적 550,000원',
    exp: { valid: true, amount: 19000, merchant: '애플', issuerKey: 'samsung', issuerName: '삼성카드', installmentMonths: 3, installmentLabel: '3개월 할부' } },
  { name: '삼성 할부 (금액 앞에 할부)',
    text: '삼성카드 쿠팡 45,000원 3개월 할부 승인',
    exp: { valid: true, amount: 45000, merchant: '쿠팡', issuerKey: 'samsung', installmentMonths: 3 } },
  { name: 'BC 승인취소',
    text: '[BC카드] 01/02 13:05 스타벅스 4,500원 일시불 승인취소',
    exp: { valid: true, canSave: false, isCancel: true, amount: 4500, merchant: '스타벅스', issuerKey: 'bc', issuerName: 'BC카드' } },
  { name: 'BC 비씨 승인 취소 띄어쓰기',
    text: '비씨카드 스타벅스 4,500원 승인 취소',
    exp: { valid: true, canSave: false, isCancel: true, amount: 4500, merchant: '스타벅스', issuerKey: 'bc' } },
  { name: '페이북(BC) 승인',
    text: '[페이북] 01/02 10:11 GS25 3,200원 승인',
    exp: { valid: true, amount: 3200, merchant: 'GS25', issuerKey: 'bc', issuerName: 'BC카드' } },
  { name: 'BC카드 승인번호 줄은 가맹점에 안 섞임',
    text: '[BC카드] 01/02 12:00 스타벅스 4,500원 일시불 승인\n승인번호 12345678',
    exp: { valid: true, amount: 4500, merchant: '스타벅스', issuerKey: 'bc' } },
  { name: 'KB Pay 앱 이름과 함께',
    text: '스타벅스 4,500원 일시불 승인', app: 'KB Pay',
    exp: { valid: true, amount: 4500, merchant: '스타벅스', issuerKey: 'kb' } },
  { name: 'monimo(삼성) 앱 이름과 함께',
    text: '이마트 32,000원 일시불 승인', app: 'monimo',
    exp: { valid: true, amount: 32000, merchant: '이마트', issuerKey: 'samsung' } },
  { name: '카카오페이 (금액 뒤 승인, 가맹점 뒤)',
    text: '카카오페이 4,500원 승인 스타벅스',
    exp: { valid: true, amount: 4500, merchant: '스타벅스', issuerKey: 'kakaopay', issuerName: '카카오페이' } },
  { name: '토스뱅크 출금(계좌)',
    text: '[토스뱅크] 01/02 12:00 스타벅스 4,500원 출금',
    exp: { valid: true, amount: 4500, merchant: '스타벅스', issuerKey: 'tossbank', issuerName: '토스뱅크', kind: 'account' } },
  { name: '카카오뱅크 체크 출금(계좌)',
    text: '카카오뱅크 스타벅스 4,500원 출금',
    exp: { valid: true, amount: 4500, merchant: '스타벅스', issuerKey: 'kakaobank', kind: 'account' } },
  { name: '신한 승인 (호환)',
    text: '[신한카드] 스타벅스 4,500원 일시불 승인 (01/02 12:34) 누적 1,234,500원',
    exp: { valid: true, amount: 4500, merchant: '스타벅스', issuerKey: 'shinhan', time: '12:34', date: '2027-01-02' } },
  { name: '현대 승인 (호환)',
    text: '현대카드 승인 스타벅스 4,500원 일시불 (12:34)',
    exp: { valid: true, amount: 4500, merchant: '스타벅스', issuerKey: 'hyundai', time: '12:34' } },
  { name: '금액 쉼표 없이',
    text: '[롯데카드] 01/02 09:00 지하철 1550원 승인',
    exp: { valid: true, amount: 1550, merchant: '지하철', issuerKey: 'lotte', date: '2027-01-02' } },
  { name: '연말 알림이 해를 넘어와도 작년 날짜로',
    text: '[BC카드] 12/31 23:50 편의점 3,000원 일시불 승인',
    exp: { valid: true, amount: 3000, merchant: '편의점', date: '2026-12-31', time: '23:50' } },

  /* ---------- 결제가 아닌 알림·일반 카톡은 거절 ---------- */
  { name: '인증번호 OTP 알림은 결제 아님',
    text: '[KB국민카드] 인증번호 123456을 입력하세요. 3분 이내',
    exp: { valid: false, noise: 'auth' } },
  { name: '광고/이벤트 알림은 결제 아님',
    text: '[롯데카드] 1월 이벤트 10,000원 캐시백 혜택! 수신거부 080-000-0000',
    exp: { valid: false, noise: 'promo' } },
  { name: '결제 신호 없는 잡문구',
    text: '[BC카드] 고객센터 운영시간 안내 09:00~18:00',
    exp: { valid: false } },
  { name: '금액 없음',
    text: '[삼성카드] 스타벅스 일시불 승인',
    exp: { valid: false, reason: '결제 금액(원)을 찾지 못했어요.' } },
  { name: '일반 카톡 잡담 (승인이라는 말만)',
    text: '민수야 내일 회식 승인했지? 5시까지 와 ㅋㅋ',
    exp: { valid: false } },
  { name: '일반 카톡 (승인 + 원 + 날짜만, 카드 알림 구조 아님)',
    text: '엄마 나 10,000원 승인했어? 01/02에 갚을게',
    exp: { valid: false } },
  { name: '일반 카톡 (카드 이름 + 승인 + 원이지만 날짜·시각·일시불 없음)',
    text: '내가 어제 카드 승인 30,000원 받았어',
    exp: { valid: false } },
  { name: '카톡 채널 안내문',
    text: '[카카오톡] 새 메시지가 도착했어요. 지금 확인해 보세요.',
    exp: { valid: false } }
];

console.log('PR52 parser tests: ' + cases.length + ' cases');
cases.forEach((c) => {
  const r = P.parse(c.text, { today: TODAY, app: c.app || '' });
  let ok = true; const bad = {};
  Object.keys(c.exp).forEach((k) => {
    if (r[k] !== c.exp[k]) { ok = false; bad[k] = { got: r[k], want: c.exp[k] }; }
  });
  check(c.name, ok, Object.assign({ got: { valid: r.valid, canSave: r.canSave, isCancel: r.isCancel, amount: r.amount, merchant: r.merchant, issuer: r.issuerName, date: r.date, time: r.time, inst: r.installmentMonths, label: r.installmentLabel, kind: r.kind, last4: r.cardLast4, noise: r.noise, reason: r.reason } }, ok ? {} : bad));
});

/* 보조 함수 */
check('keywordOf strips parentheses', P.keywordOf('스타벅스(강남점)') === '스타벅스', P.keywordOf('스타벅스(강남점)'));
check('normalizeKeyword ignores spaces/case', P.normalizeKeyword('Starbucks 강남') === P.normalizeKeyword('starbucks강남'), [P.normalizeKeyword('Starbucks 강남'), P.normalizeKeyword('starbucks강남')]);
check('guessCategory 스타벅스 → 식비/외식', JSON.stringify(P.guessCategory('스타벅스')) === JSON.stringify({ major: '식비', sub: '외식' }), P.guessCategory('스타벅스'));
check('guessCategory 배달의민족 → 식비/배달·간식', JSON.stringify(P.guessCategory('배달의민족')) === JSON.stringify({ major: '식비', sub: '배달·간식' }), P.guessCategory('배달의민족'));
check('guessCategory GS25 → 식비/장보기', JSON.stringify(P.guessCategory('GS25')) === JSON.stringify({ major: '식비', sub: '장보기' }), P.guessCategory('GS25'));
check('guessCategory (주) 이랜드월드 → 쇼핑/의류', JSON.stringify(P.guessCategory('(주) 이랜드월드')) === JSON.stringify({ major: '쇼핑', sub: '의류' }), P.guessCategory('(주) 이랜드월드'));
check('guessCategory 한화손해보험(주) → 의료·보험/보험료', JSON.stringify(P.guessCategory('한화손해보험(주)')) === JSON.stringify({ major: '의료·보험', sub: '보험료' }), P.guessCategory('한화손해보험(주)'));

console.log('\nPASS ' + pass + ' / FAIL ' + fail);
process.exit(fail ? 1 : 0);
