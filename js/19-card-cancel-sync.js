/*! 가계부 스크립트: 19-card-cancel-sync — 다건 결제대행·카드취소 예산잠금·환급·카드값 출처·검증 동기화·최종 동기화(v473~v4784) */
/* ---- [152] v473-activity-budget-card-target-script ---- */
// 1) 최근 입력/수정: 상태 전체 비교 추측을 중단하고 실제 사용자 조작으로 생긴 변경만 기록합니다.
const LAST_USER_ACTIVITY_KEY_473='household_book_last_user_activity_473';
const CLOUD_USER_ACTIVITY_FIELD_473='lastUserActivity473';
// 52차(PR #25): 마지막으로 클라우드 저장을 '예약'한 시각. 이 시각보다 먼저 기록된 활동은
// 새 저장이 진행 중이어도 이미 확인된 활동이므로 '확인 전'으로 되돌리지 않습니다(깜빡임 방지).
let lastSaveRequestAt461=0;

function normalizeUserActivity473(value){
  if(!value||typeof value!=='object'||Array.isArray(value))return null;
  const at=Number(value.at||0),label=String(value.label||'').trim();
  if(!Number.isFinite(at)||at<=0||!label)return null;
  return {at,label,source:'user-action-473'};
}
readLocalActivity461=function(){
  try{return normalizeUserActivity473(JSON.parse(localStorage.getItem(LAST_USER_ACTIVITY_KEY_473)||'null'))}catch(_){return null}
};
writeLocalActivity461=function(activity){
  const normalized=normalizeUserActivity473(activity);
  if(!normalized)return;
  try{localStorage.setItem(LAST_USER_ACTIVITY_KEY_473,JSON.stringify(normalized))}catch(_){ }
};
// 기존 saveState의 "무슨 값이 바뀌었는지 추측" 기록은 완전히 끕니다.
markLocalActivityFromState461=function(){return null};

importSharedActivity462=function(data,shouldRender=true){
  const activity=normalizeUserActivity473(data?.[CLOUD_USER_ACTIVITY_FIELD_473]);
  if(!activity)return false;
  const current=readLocalActivity461();
  if(!current||activity.at>=Number(current.at||0)){
    writeLocalActivity461(activity);
    if(shouldRender){try{renderCloudSyncStatus461('online','클라우드 최근 활동 반영',currentFirebaseUser?.email||'')}catch(_){ }}
    return true;
  }
  return false;
};
writeSharedActivity462=async function(activity){
  const normalized=normalizeUserActivity473(activity);
  if(!normalized||!currentFirebaseUser||!firebaseDb||!navigator.onLine)return false;
  const ref=cloudDocRef();
  if(!ref)return false;
  try{
    await ref.set({
      [CLOUD_USER_ACTIVITY_FIELD_473]:{
        at:normalized.at,label:normalized.label,source:'user-action-473',
        clientId:typeof CLIENT_ID!=='undefined'?CLIENT_ID:'',email:currentFirebaseUser.email||''
      },
      lastUserActivityUpdatedAt473:firebase.firestore.FieldValue.serverTimestamp()
    },{merge:true});
    return true;
  }catch(error){console.warn('47.3 최근 사용자 활동 클라우드 저장 실패',error);return false}
};

function activitySnapshot473(){
  const keys=['purchases','cashflows','recurringItems','debts','investments','investmentExpenses','accounts','cards','loans','purposeFunds'];
  const snap={};
  keys.forEach(key=>{try{snap[key]=JSON.parse(JSON.stringify(state[key]||[]))}catch(_){snap[key]=[]}});
  try{snap.monthlyBudgets=JSON.parse(JSON.stringify(state.monthlyBudgets||{}))}catch(_){snap.monthlyBudgets={}};
  return snap;
}
function changeInfo473(beforeRows=[],afterRows=[]){
  const beforeMap=new Map((beforeRows||[]).map(row=>[row?.id,row]));
  const afterMap=new Map((afterRows||[]).map(row=>[row?.id,row]));
  const added=(afterRows||[]).find(row=>row?.id&&!beforeMap.has(row.id));
  if(added)return {kind:'add',row:added};
  for(const row of (afterRows||[])){
    const old=beforeMap.get(row?.id);if(!old)continue;
    try{if(JSON.stringify(old)!==JSON.stringify(row))return {kind:'edit',row,before:old}}catch(_){ }
  }
  const deleted=(beforeRows||[]).find(row=>row?.id&&!afterMap.has(row.id));
  return deleted?{kind:'delete',row:deleted,before:deleted}:null;
}
function actionWord473(kind){return kind==='add'?'입력':kind==='edit'?'수정':'삭제'}
function moneyFrom473(row){return Number(row?.totalAmount??row?.amount??row?.principal??0)||0}
function describeActualUserChange473(before,after,context={}){
  const formId=context.formId||'';
  const text=String(context.text||'');
  const p=changeInfo473(before.purchases,after.purchases);
  const f=changeInfo473(before.cashflows,after.cashflows);
  const r=changeInfo473(before.recurringItems,after.recurringItems);
  const d=changeInfo473(before.debts,after.debts);
  const inv=changeInfo473(before.investments,after.investments);
  const invExp=changeInfo473(before.investmentExpenses,after.investmentExpenses);
  const acc=changeInfo473(before.accounts,after.accounts);
  const card=changeInfo473(before.cards,after.cards);
  const loan=changeInfo473(before.loans,after.loans);
  const fund=changeInfo473(before.purposeFunds,after.purposeFunds);

  if(formId==='recurringCardSettleForm294'&&p){return `고정지출 승인확인 · ${String(p.row?.merchant||'고정지출')} · ${won(moneyFrom473(p.row))}`}
  if(formId==='recurringSettleForm'&&f){
    const name=String(f.row?.description||'고정항목');
    const label=f.row?.type==='income'?'고정수입 입금확인':'고정지출 납부확인';
    return `${label} · ${name} · ${won(moneyFrom473(f.row))}`;
  }
  if(formId==='plannedTransferSettleForm453'&&f)return `이체 완료 · ${String(f.row?.description||f.row?.memo||'이체')} · ${won(moneyFrom473(f.row))}`;
  if(formId==='investmentReturnForm454'&&(f||inv))return `투자금 반환 기록 · ${String(inv?.row?.name||f?.row?.description||'투자')} · ${won(moneyFrom473(f?.row||inv?.row))}`;
  if(formId==='recurringForm'&&r)return `${r.row?.type==='income'?'고정수입':'고정지출'} ${actionWord473(r.kind)} · ${String(r.row?.description||'고정항목')} · ${won(moneyFrom473(r.row))}`;
  if(formId==='purchaseForm'&&p)return `카드지출 ${actionWord473(p.kind)} · ${String(p.row?.merchant||'사용처')} · ${won(moneyFrom473(p.row))}`;
  if(formId==='cashflowForm'&&f){
    const typeName={income:'소득',expense:'직접지출',deposit:'통장입금',withdrawal:'통장출금',transfer:'통장이체',planned_income:'예정소득'}[f.row?.type]||'통장거래';
    return `${typeName} ${actionWord473(f.kind)} · ${String(f.row?.description||f.row?.memo||typeName)} · ${won(moneyFrom473(f.row))}`;
  }
  if(formId==='cardForm'&&card)return `카드 ${actionWord473(card.kind)} · ${String(card.row?.name||'카드')}`;
  if(formId==='accountForm'&&acc)return `통장 ${actionWord473(acc.kind)} · ${String(acc.row?.name||'통장')}`;
  if(formId==='debtForm'&&d)return `${d.row?.type==='payable'?'줄 돈':'받을 돈'} ${actionWord473(d.kind)} · ${String(d.row?.title||d.row?.person||'금전거래')} · ${won(moneyFrom473(d.row))}`;
  if(formId==='debtPaymentForm'&&d)return `${d.row?.type==='payable'?'줄 돈 상환':'받을 돈 입금'} 처리 · ${String(d.row?.title||d.row?.person||'금전거래')}`;
  if(formId==='investmentForm353'&&inv)return `투자 ${actionWord473(inv.kind)} · ${String(inv.row?.name||'투자')}`;
  if(formId==='investmentExpenseForm388'&&invExp)return `투자 원가 ${actionWord473(invExp.kind)} · ${String(invExp.row?.description||'원가 지출')} · ${won(moneyFrom473(invExp.row))}`;
  if(formId==='loanForm'&&loan)return `대출 ${actionWord473(loan.kind)} · ${String(loan.row?.name||'대출')}`;
  if(formId==='purposeFundForm'&&fund)return `목적자금 ${actionWord473(fund.kind)} · ${String(fund.row?.name||'목적자금')}`;

  // 삭제/완료취소처럼 별도 폼이 없는 실제 버튼 동작도 사용자 클릭이 발생한 경우에만 기록합니다.
  if(p)return `카드지출 ${actionWord473(p.kind)} · ${String(p.row?.merchant||'사용처')} · ${won(moneyFrom473(p.row))}`;
  if(f){
    if(/완료\s*취소/.test(text))return `완료 취소 · ${String(f.row?.description||f.row?.memo||'거래')} · ${won(moneyFrom473(f.row))}`;
    const typeName={income:'소득',expense:'직접지출',deposit:'통장입금',withdrawal:'통장출금',transfer:'통장이체'}[f.row?.type]||'통장거래';
    return `${typeName} ${actionWord473(f.kind)} · ${String(f.row?.description||f.row?.memo||typeName)} · ${won(moneyFrom473(f.row))}`;
  }
  if(r)return `${r.row?.type==='income'?'고정수입':'고정지출'} ${actionWord473(r.kind)} · ${String(r.row?.description||'고정항목')}`;
  if(d)return `${d.row?.type==='payable'?'줄 돈':'받을 돈'} ${actionWord473(d.kind)} · ${String(d.row?.title||d.row?.person||'금전거래')}`;
  if(inv)return `투자 ${actionWord473(inv.kind)} · ${String(inv.row?.name||'투자')}`;
  if(acc)return `통장 ${actionWord473(acc.kind)} · ${String(acc.row?.name||'통장')}`;
  if(card)return `카드 ${actionWord473(card.kind)} · ${String(card.row?.name||'카드')}`;
  if(loan)return `대출 ${actionWord473(loan.kind)} · ${String(loan.row?.name||'대출')}`;
  if(fund)return `목적자금 ${actionWord473(fund.kind)} · ${String(fund.row?.name||'목적자금')}`;
  if(JSON.stringify(before.monthlyBudgets)!==JSON.stringify(after.monthlyBudgets))return '월 예산 수정';
  return '';
}
function recordActualUserActivity473(before,context){
  setTimeout(()=>{
    const after=activitySnapshot473();
    const label=describeActualUserChange473(before,after,context||{});
    if(!label)return;
    const activity={at:Date.now(),label,source:'user-action-473'};
    writeLocalActivity461(activity);
    try{renderCloudSyncStatus461(currentFirebaseUser?'syncing':'',currentFirebaseUser?'최근 변경사항 저장 중':'',currentFirebaseUser?.email||'')}catch(_){ }
    if(currentFirebaseUser)writeSharedActivity462(activity).then(()=>{try{renderCloudSyncStatus461('online','최근 사용자 작업 기록됨',currentFirebaseUser?.email||'')}catch(_){ }});
  },80);
}

const trackedActivityForms473=new Set(['accountForm','cardForm','cashflowForm','debtForm','debtPaymentForm','investmentExpenseForm388','investmentForm353','investmentReturnForm454','loanForm','manualTransferForm368','overdraftTopupForm','plannedIncomeSettleForm436','plannedTransferSettleForm453','purchaseForm','purposeFundForm','purposeReceiptForm','recurringCardSettleForm294','recurringForm','recurringSavingsSettleForm297','recurringSettleForm']);
document.addEventListener('submit',event=>{
  const form=event.target;if(!form?.id||!trackedActivityForms473.has(form.id))return;
  const before=activitySnapshot473();
  recordActualUserActivity473(before,{formId:form.id,text:form.querySelector('[type="submit"]')?.textContent||''});
},true);
document.addEventListener('click',event=>{
  const button=event.target.closest('button,[role="button"]');if(!button)return;
  if(button.tagName==='BUTTON'&&String(button.type||'').toLowerCase()==='submit'&&button.form)return;
  if(button.closest('[data-card-performance-detail470],.section-head'))return;
  const text=(button.textContent||button.getAttribute('aria-label')||'').trim();
  if(!/(삭제|완료 취소|완료취소|해제|입금 처리|상환|회수|반환|승인|납부|이체 완료)/.test(text))return;
  const before=activitySnapshot473();
  recordActualUserActivity473(before,{text});
},true);

// 2) 생활비 사용내역: 소득/입금/이체는 절대 생활비 사용액으로 들어오지 않도록 직접 지출만 엄격히 선별합니다.
function strictBudgetDirectRows473(month){
  return (state.cashflows||[])
    .filter(flow=>{
      if(flow?.type!=='expense')return false;
      if(String(flow?.date||'').slice(0,7)!==month)return false;
      if(flow?.excludeFromExpense388)return false;
      if(flow?.recurringItemId){
        const item=(state.recurringItems||[]).find(row=>row.id===flow.recurringItemId);
        if(item?.type==='income')return false;
      }
      return true;
    })
    .map(flow=>{
      const account=accountById(flow.accountId);
      return {kind:'account',id:flow.id,date:flow.date||'',title:flow.description||'통장 지출',amount:Number(flow.amount||0),sourceId:flow.accountId||'',sourceName:account?.name||'통장 미지정',sourceColor:safeColor(account?.color,'#16855a'),majorId:flow.majorCategoryId||'',subId:flow.subCategoryId||'',major:flow.majorCategory||'미분류',sub:flow.subCategory||'미분류',memo:flow.memo||'',raw:flow,budgetImpact412:Number(flow.amount||0)};
    });
}
budgetUsageRows412=function(month,type){
  const cards=(typeof budgetUsageCardRows414==='function'?budgetUsageCardRows414(month):[]).filter(row=>!row.raw?.excludeFromExpense388);
  const direct=strictBudgetDirectRows473(month);
  return [...cards,...direct]
    .filter(row=>budgetInfoType412(row)===type&&Number(row.budgetImpact412||0)>0)
    .sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||String(b.id||'').localeCompare(String(a.id||'')));
};

// 3) 카드별 월 실적 목표를 카드 자체에 저장합니다.
function ensureCardPerformanceTargetField473(){
  const form=document.getElementById('cardForm');if(!form||document.getElementById('cardPerformanceTarget473'))return;
  const memo=document.getElementById('cardMemo')?.closest('.full');
  const wrap=document.createElement('div');
  wrap.id='cardPerformanceTargetWrap473';
  wrap.innerHTML='<label>월 실적 목표</label><input class="money-input" id="cardPerformanceTarget473" inputmode="numeric" type="text" value="0"><div class="hint">예: 전월 실적 300,000원이 필요하면 300,000 입력. 0원은 목표 미설정입니다.</div>';
  (memo||form.querySelector('.form-grid')).insertAdjacentElement(memo?'beforebegin':'beforeend',wrap);
  installMoneyInputs();
}
const openCardModalBefore473=openCardModal;
openCardModal=function(){
  ensureCardPerformanceTargetField473();
  const result=openCardModalBefore473.apply(this,arguments);
  const input=document.getElementById('cardPerformanceTarget473');if(input)input.value='0';
  return result;
};
const editCardBefore473=editCard;
editCard=function(id){
  ensureCardPerformanceTargetField473();
  const card=cardById(id);
  const result=editCardBefore473.apply(this,arguments);
  const input=document.getElementById('cardPerformanceTarget473');if(input)input.value=Number(card?.performanceTarget473||0).toLocaleString('ko-KR');
  return result;
};
let cardSubmitContext473=null;
document.getElementById('cardForm')?.addEventListener('submit',event=>{
  cardSubmitContext473={
    requestedId:document.getElementById('cardId')?.value||'',
    oldIds:new Set((state.cards||[]).map(card=>card.id)),
    target:Math.max(0,parseMoney(document.getElementById('cardPerformanceTarget473')?.value||0))
  };
},true);
document.getElementById('cardForm')?.addEventListener('submit',()=>setTimeout(()=>{
  const ctx=cardSubmitContext473;cardSubmitContext473=null;if(!ctx)return;
  const modal=document.getElementById('cardModal');if(modal?.open)return; // 유효성 오류로 저장되지 않은 경우
  let saved=ctx.requestedId?cardById(ctx.requestedId):(state.cards||[]).find(card=>!ctx.oldIds.has(card.id));
  if(!saved)return;
  if(Number(saved.performanceTarget473||0)===ctx.target)return;
  saved.performanceTarget473=ctx.target;
  saveState();
  try{renderCardPerformance464()}catch(_){ }
},0));

// 목표/달성여부/추가 필요금액까지 카드 실적 카드에서 같이 보여줍니다.
const renderCardPerformanceBefore473=renderCardPerformance464;
renderCardPerformance464=function(){
  const monthInput=document.getElementById('cardPerformanceMonth464');
  const list=document.getElementById('cardPerformanceList464');
  const summary=document.getElementById('cardPerformanceSummary464');
  if(!monthInput||!list||!summary)return renderCardPerformanceBefore473?.apply(this,arguments);
  if(!monthInput.value)monthInput.value=currentMonth();
  const month=monthInput.value||currentMonth();
  const rows=cardPerformanceData464(month);
  const totalCurrent=rows.reduce((sum,row)=>sum+row.current,0);
  const totalPending=rows.reduce((sum,row)=>sum+row.pendingFixed,0);
  const targetCards=rows.filter(row=>Number(row.card?.performanceTarget473||0)>0);
  const achieved=targetCards.filter(row=>row.current>=Number(row.card.performanceTarget473||0)).length;
  summary.innerHTML=`
    <span class="card-performance-summary-chip-464">${esc(month)} 현재 실적 <b>${won(totalCurrent)}</b></span>
    <span class="card-performance-summary-chip-464">남은 실적반영 고정지출 <b>${won(totalPending)}</b></span>
    <span class="card-performance-summary-chip-464">반영 후 예상 <b>${won(totalCurrent+totalPending)}</b></span>
    ${targetCards.length?`<span class="card-performance-summary-chip-464">목표 달성 <b>${achieved}/${targetCards.length}장</b></span>`:''}`;

  list.innerHTML=rows.length?rows.map(({card,current,pendingFixed,currentLines,pendingLines,excludedFixed})=>{
    const forecast=current+pendingFixed;
    const target=Math.max(0,Number(card.performanceTarget473||0));
    const remaining=Math.max(0,target-current);
    const forecastRemaining=Math.max(0,target-forecast);
    const achievedNow=target>0&&current>=target;
    const forecastAchieved=target>0&&forecast>=target;
    const keys={current:`${card.id}|current`,pending:`${card.id}|pending`,forecast:`${card.id}|forecast`};
    const currentOpen=cardPerformanceDetailOpen470.has(keys.current),pendingOpen=cardPerformanceDetailOpen470.has(keys.pending),forecastOpen=cardPerformanceDetailOpen470.has(keys.forecast);
    const forecastLines=[...(currentLines||[]),...(pendingLines||[])];
    const excludedLines=(excludedFixed||[]).map(row=>`<div class="card-performance-fixed-line-464 excluded-464"><span>실적 제외 · ${esc(row.description)}</span><b>${won(row.amount)}</b></div>`).join('');
    const targetHtml=target>0
      ?`<div class="card-performance-target-473"><span class="card-performance-target-chip-473">목표 <b>${won(target)}</b></span>${achievedNow?`<span class="card-performance-target-status-473 done">✓ 현재 실적 달성 · 추가 사용 0원</span>`:forecastAchieved?`<span class="card-performance-target-status-473 done">✓ 고정지출 반영 후 달성 예상 · 추가 사용 0원</span>`:`<span class="card-performance-target-status-473 pending">고정지출 반영 후 <b>${won(forecastRemaining)}</b> 더 필요</span>`}</div>`
      :`<div class="card-performance-target-473"><span class="card-performance-target-status-473 none">실적 목표 미설정</span></div>`;
    return `<div class="card-performance-card-464" style="--item-color:${safeColor(card.color,'#6b7280')}">
      <div class="card-performance-head-464"><div class="card-performance-name-464"><span class="color-dot" style="background:${safeColor(card.color,'#6b7280')}"></span>${esc(card.name)}</div><span class="badge card">${Number(card.paymentDay||0)?`결제일 ${card.paymentDay}일`:'카드'}</span></div>
      ${targetHtml}
      <div class="card-performance-metrics-464">
        <button type="button" class="card-performance-metric-button-470${currentOpen?' open-470':''}" data-card-performance-detail470="${esc(keys.current)}" aria-expanded="${currentOpen?'true':'false'}"><span>현재 실적</span><b>${won(current)}</b></button>
        <button type="button" class="card-performance-metric-button-470${pendingOpen?' open-470':''}" data-card-performance-detail470="${esc(keys.pending)}" aria-expanded="${pendingOpen?'true':'false'}"><span>남은 실적반영 고정지출</span><b>${won(pendingFixed)}</b></button>
        <button type="button" class="card-performance-metric-button-470 card-performance-forecast-464${forecastOpen?' open-470':''}" data-card-performance-detail470="${esc(keys.forecast)}" aria-expanded="${forecastOpen?'true':'false'}"><span>고정지출 반영 후 예상</span><b>${won(forecast)}</b></button>
      </div>
      ${currentOpen?cardPerformanceDetailHtml470('현재 실적 인정 내역',currentLines,current):''}
      ${pendingOpen?cardPerformanceDetailHtml470('남은 실적반영 고정지출 내역',pendingLines,pendingFixed):''}
      ${forecastOpen?cardPerformanceDetailHtml470('반영 후 예상 구성 내역',forecastLines,forecast):''}
      ${excludedLines?`<div class="card-performance-excluded-title-470">실적 제외 고정지출</div><div class="card-performance-fixed-464" style="margin-top:5px;border-top:0;padding-top:0">${excludedLines}</div>`:''}
    </div>`;
  }).join(''):'<div class="empty">등록된 카드가 없습니다.</div>';
};

// 카드 목표필드를 첫 진입에서도 준비합니다.
ensureCardPerformanceTargetField473();

// 47.3 버전/백업/PWA 표기
if(typeof buildBackup27==='function'){
  const buildBackupBefore473=buildBackup27;
  buildBackup27=function(scope='all'){
    const data=buildBackupBefore473(scope);
    if(data&&typeof data==='object')data.backupVersion='47.16';
    return data;
  };
}
if(typeof exportBackup==='function'){
  exportBackup=function(){
    const scope=document.getElementById('backupScope')?.value||'all',data=buildBackup27(scope),text=JSON.stringify(data,null,2);
    if(!text||text.length<50){alert('백업 생성에 실패했습니다.');return}
    download(`가계부_52차_${scope}_백업_${today()}.json`,text);
    try{localStorage.setItem(BACKUP_META_KEY_27,JSON.stringify({createdAt:data.backupCreatedAt,scope,counts:data.counts,checksum:data.checksum,size:text.length}));renderBackupProof27()}catch(_){ }
    alert(`${scope==='all'?'전체':'선택'} 백업 완료\n검증코드 ${data.checksum}\n통장 ${data.counts?.accounts||0}개 · 카드 ${data.counts?.cards||0}개 · 카드사용 ${data.counts?.purchases||0}건 · 통장내역 ${data.counts?.cashflows||0}건 · 고정항목 ${data.counts?.recurringItems||0}건 · 대출 ${data.counts?.loans||0}개`);
  };
}
function forceVersion473(){
  document.title='가계부 52차';
  document.querySelectorAll('.version-pill').forEach(el=>el.textContent='52차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const p=box.querySelector('p'),b=box.querySelector('.badge');
    if(p)p.innerHTML='<b>가계부 52차</b>가 적용되어 있습니다. 최근 활동은 실제 사용자 입력·수정·삭제만 기록하고, 생활비 상세에서 소득을 제외하며, 카드별 월 실적 목표·달성여부·추가 필요금액을 표시합니다.';
    if(b)b.textContent='현재 버전 52차';
  }
}
forceVersion473();
try{renderCardPerformance464()}catch(error){console.warn('47.3 카드 실적 목표 렌더 오류',error)}
try{renderCloudSyncStatus461(currentFirebaseUser?'online':'',currentFirebaseUser?'자동 동기화 완료':'',currentFirebaseUser?.email||'')}catch(_){ }
window.addEventListener('load',()=>setTimeout(()=>{ensureCardPerformanceTargetField473();forceVersion473();try{renderCardPerformance464()}catch(_){ }try{renderCloudSyncStatus461(currentFirebaseUser?'online':'',currentFirebaseUser?'자동 동기화 완료':'',currentFirebaseUser?.email||'')}catch(_){ }},0));
[1200,3000,6000,9200].forEach(delay=>setTimeout(forceVersion473,delay));
;

/* ---- [153] v473-cloud-latest-content-fallback-fix ---- */
// 47.3의 새 사용자활동 메타데이터가 아직 없는 첫 실행에서도
// "기록 없음"으로 끝내지 않고 Firebase 최신 state에서 가장 최근 사용자 저장 항목을 보여줍니다.
(function(){
  function idTime473Fix(id){
    const m=String(id||'').match(/-(\d{13})(?:-|$)/);
    const at=m?Number(m[1]):0;
    return Number.isFinite(at)&&at>0?at:0;
  }
  function makeCloudContentActivity473(data){
    const candidates=[];
    const push=(row,label)=>{
      const at=idTime473Fix(row?.id);
      if(!at||!label)return;
      candidates.push({at,label:String(label),source:'cloud-content-473'});
    };
    (Array.isArray(data?.purchases)?data.purchases:[]).forEach(row=>{
      if(row?.generatedByRecurring)return; // 자동 생성 고정카드내역은 최근 사용자 저장내용 후보에서 제외
      push(row,`카드지출 · ${String(row?.merchant||'사용처')} · ${won(Number(row?.totalAmount||0))}`);
    });
    (Array.isArray(data?.cashflows)?data.cashflows:[]).forEach(row=>{
      if(row?.generatedByRecurring)return;
      const typeName={income:'소득',expense:'직접지출',deposit:'통장입금',withdrawal:'통장출금',transfer:'통장이체',planned_income:'예정소득'}[row?.type]||'통장거래';
      push(row,`${typeName} · ${String(row?.description||row?.memo||typeName)} · ${won(Number(row?.amount||0))}`);
    });
    (Array.isArray(data?.debts)?data.debts:[]).forEach(row=>push(row,`${row?.type==='payable'?'줄 돈':'받을 돈'} · ${String(row?.title||row?.person||'금전거래')} · ${won(Number(row?.amount||0))}`));
    (Array.isArray(data?.investmentExpenses)?data.investmentExpenses:[]).forEach(row=>push(row,`투자 원가 · ${String(row?.description||'원가 지출')} · ${won(Number(row?.amount||0))}`));
    (Array.isArray(data?.investments)?data.investments:[]).forEach(row=>push(row,`투자 · ${String(row?.name||'투자')}`));
    (Array.isArray(data?.purposeFundingReceipts)?data.purposeFundingReceipts:[]).forEach(row=>push(row,`목적자금 수령 · ${won(Number(row?.amount||0))}`));
    (Array.isArray(data?.accounts)?data.accounts:[]).forEach(row=>push(row,`통장 · ${String(row?.name||'통장')}`));
    (Array.isArray(data?.cards)?data.cards:[]).forEach(row=>push(row,`카드 · ${String(row?.name||'카드')}`));
    (Array.isArray(data?.loans)?data.loans:[]).forEach(row=>push(row,`대출 · ${String(row?.name||'대출')}`));
    (Array.isArray(data?.purposeFunds)?data.purposeFunds:[]).forEach(row=>push(row,`목적자금 · ${String(row?.name||'목적자금')}`));
    (Array.isArray(data?.recurringItems)?data.recurringItems:[]).forEach(row=>{
      if(/자동 생성/.test(String(row?.memo||'')))return;
      push(row,`${row?.type==='income'?'고정수입':row?.type==='savings'?'고정저축':'고정지출'} · ${String(row?.description||'고정항목')}`);
    });
    candidates.sort((a,b)=>b.at-a.at);
    return candidates[0]||null;
  }

  // source를 보존해 실제 사용자 활동과 Firebase state 폴백을 화면에서 구분합니다.
  normalizeUserActivity473=function(value){
    if(!value||typeof value!=='object'||Array.isArray(value))return null;
    const at=Number(value.at||0),label=String(value.label||'').trim();
    if(!Number.isFinite(at)||at<=0||!label)return null;
    const source=String(value.source||'user-action-473');
    return {at,label,source};
  };

  importSharedActivity462=function(data,shouldRender=true){
    // 1순위: 47.3 이후 실제 사용자 조작으로 Firebase에 직접 기록된 정확한 최근 활동
    const exact=normalizeUserActivity473(data?.[CLOUD_USER_ACTIVITY_FIELD_473]);
    // 2순위: 47.3 적용 전/첫 실행이면 Firebase state 자체에서 가장 최근 사용자 저장 항목을 폴백으로 표시
    const activity=exact||makeCloudContentActivity473(data||{});
    if(!activity)return false;
    const current=readLocalActivity461();
    const currentIsExact=current?.source==='user-action-473';
    const incomingIsExact=activity.source==='user-action-473';
    if(!current||incomingIsExact&&!currentIsExact||activity.at>=Number(current.at||0)){
      writeLocalActivity461(activity);
      if(shouldRender){try{renderCloudSyncStatus461('online','클라우드 최근 저장내용 반영',currentFirebaseUser?.email||'')}catch(_){ }}
      return true;
    }
    return false;
  };

  // localStorage에도 source를 그대로 보존합니다.
  readLocalActivity461=function(){
    try{return normalizeUserActivity473(JSON.parse(localStorage.getItem(LAST_USER_ACTIVITY_KEY_473)||'null'))}catch(_){return null}
  };
  writeLocalActivity461=function(activity){
    const normalized=normalizeUserActivity473(activity);
    if(!normalized)return;
    try{localStorage.setItem(LAST_USER_ACTIVITY_KEY_473,JSON.stringify(normalized))}catch(_){ }
  };

  // 상단 문구: 정확한 사용자 활동은 "최근 입력/수정", Firebase state 폴백은 "최근 저장 내용"으로 표시합니다.
  renderCloudSyncStatus461=function(kind='',title='',detail=''){
    const titleEl=document.getElementById('cloudTitle');
    const subtitleEl=document.getElementById('cloudSubtitle');
    const activityEl=ensureCloudActivity461();
    if(!titleEl||!subtitleEl)return;
    const id=String(currentFirebaseUser?.email||currentFirebaseUser?.uid||detail||'').trim();
    const activity=readLocalActivity461();
    const cloud=readCloudSeen461();
    const cloudTime=formatCloudTime461(cloud?.at);
    const activityTime=formatActivityTime461(activity?.at);
    const pending=cloudPending461(kind,title);
    const exact=activity?.source==='user-action-473';
    const cloudFallback=activity?.source==='cloud-content-473';
    const activityNewer=Boolean(exact&&activity?.at&&(!cloud?.at||activity.at>cloud.at));
    // 52차(PR #25): 한 번 입력에 이 함수가 여러 번 불려도 화면은 문구·상태가 실제로 바뀔 때만 다시 씁니다.
    const writeText=(el,text)=>{if(el&&el.textContent!==text)el.textContent=text};
    const writeActivityText=(text)=>{
      if(!activityEl)return;
      // 2번째 줄을 '최근 입력/수정 + 거래일·탭·[수정]'(js/23)으로 조립해 둔 경우에는 원래 자막 칸만 갱신합니다.
      const origSpan=activityEl.querySelector?.('.recent-entry-orig-4901');
      if(origSpan){writeText(origSpan,text);return}
      writeText(activityEl,text);
    };
    const writeActivityState=(state)=>{
      if(!activityEl)return;
      activityEl.classList.remove('saved-461','pending-461');
      if(state)activityEl.classList.add(state);
    };

    if(!currentFirebaseUser){
      writeText(titleEl,'이 기기에 저장 중');
      writeText(subtitleEl,'로그인하면 클라우드 최신자료와 자동 동기화합니다.');
      if(activityEl){
        writeActivityState('');
        const text=activity
          ?`${cloudFallback?'최근 저장 내용':'최근 입력/수정'} ${activityTime} · ${activity.label}`
          :'최근 저장 내용 확인 전';
        writeActivityText(text);
        window.__cloudStatusText461={activityText:text,activityState:''};
      }
      return;
    }
    const failed=/실패|오프라인|연결 대기|확인 실패|오류/.test(String(title||''));
    let nextTitle;
    if(failed){
      nextTitle=cloudTime?`${String(title||'클라우드 저장 확인 필요')} · 최근 클라우드 저장 ${cloudTime}`:String(title||'클라우드 저장 확인 필요');
    }else if(pending){
      nextTitle=cloudTime?`클라우드 저장 중… · 최근 저장 ${cloudTime}`:'클라우드 저장 중…';
    }else if(activityNewer){
      nextTitle=cloudTime?`클라우드 저장 확인 필요 · 최근 저장 ${cloudTime}`:'클라우드 저장 확인 필요';
    }else{
      nextTitle=cloudTime?`클라우드 저장 완료 · 최근 저장 ${cloudTime}`:'클라우드 연결됨 · 저장 기록 확인 중';
    }
    writeText(titleEl,nextTitle);
    writeText(subtitleEl,`ID: ${id||'-'}`);
    if(activityEl){
      // 이 활동을 기록한 뒤에 시작된 저장이 진행 중일 때만 '확인 전'으로 둡니다.
      // 이미 확인된 이전 활동은 새 저장이 시작됐다고 '확인 전'으로 되돌리지 않습니다.
      const pendingForThisActivity=Boolean(pending&&!(Number(activity?.at||0)>0&&Number(activity.at)<Number(lastSaveRequestAt461||0)));
      const reflected=Boolean(exact&&activity?.at&&cloud?.at&&cloud.at>=activity.at&&!pendingForThisActivity&&!failed&&cloudMasterReady458&&!window.__ledgerSyncStatus484?.().blocked);
      const state=cloudFallback?'saved-461':reflected?'saved-461':activity?'pending-461':'';
      writeActivityState(state);
      let text;
      if(activity){
        text=cloudFallback
          ?`최근 저장 내용 ${activityTime} · ${activity.label} · Firebase 기준`
          :`최근 입력/수정 ${activityTime} · ${activity.label}${reflected?' · 클라우드 반영 확인 완료':' · 클라우드 반영 확인 전'}`;
      }else{
        text=cloudTime?`최근 저장 내용 ${cloudTime} · Firebase 최신자료`:'최근 저장 내용 확인 중';
      }
      writeActivityText(text);
      window.__cloudStatusText461={activityText:text,activityState:state};
    }
  };
  renderCloudSyncStatus42=renderCloudSyncStatus461;

  // 현재 기기에서 47.3을 처음 여는 경우에도 서버 문서를 한 번 읽어 최근 저장내용을 즉시 채웁니다.
  async function refreshRecentCloudContent473Fix(){
    if(!currentFirebaseUser||!firebaseDb||!navigator.onLine)return false;
    const ref=cloudDocRef?.();if(!ref)return false;
    try{
      const snap=await cloudMasterServerGet458(ref);
      if(snap?.exists){
        importSharedActivity462(snap.data(),false);
        renderCloudSyncStatus461('online','클라우드 최신자료 확인',currentFirebaseUser?.email||'');
        return true;
      }
    }catch(error){console.warn('47.3 최근 저장내용 서버 확인 실패',error)}
    return false;
  }
  window.refreshRecentCloudContent473Fix=refreshRecentCloudContent473Fix;

  // 모든 과거 버전 강제표시 함수가 남아 있어도 최종 화면은 항상 47.3으로 통일합니다.
  function forceVersion473Final(){
    document.title='가계부 52차';
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent='52차');
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){
      const p=box.querySelector('p'),b=box.querySelector('.badge');
      if(p)p.innerHTML='<b>가계부 52차</b>가 적용되어 있습니다. 최근 저장내용은 Firebase 최신자료를 기준으로 표시하고, 실제 사용자 작업이 생기면 입력·수정·삭제 내역을 기기간 동일하게 기록합니다. 생활비 소득 제외와 카드 실적 목표는 남은 고정지출 반영 후 기준으로 추가 사용 필요금액을 표시합니다.';
      if(b)b.textContent='현재 버전 52차';
    }
  }
  forceVersion473=forceVersion473Final;
  forceVersion473Final();
  window.addEventListener('load',()=>setTimeout(()=>{forceVersion473Final();},100));
  [500,1500,3500,7000,12000].forEach(delay=>setTimeout(()=>{forceVersion473Final();},delay));
})();
;

/* ---- [154] v475-cloud-single-source-stable-script ---- */
// 47.16차
// 목적: PC/모바일이 전체 state를 서로 덮어쓰는 last-writer-wins 경쟁을 제거합니다.
// 항상 서버 최신본을 기준(base)으로 잡고, 로컬에서 실제로 달라진 부분만 서버 최신본에 3-way merge한 뒤
// 하나의 transaction으로 저장합니다. 삭제도 변경으로 취급하므로 다른 기기의 오래된 자료가 삭제건을 되살리지 않습니다.
const APP_VERSION_475='47.5';
let cloudBaseState475=null;
let cloudBaseRevision475=0;
let cloudBaseHash475='';
let localEditSerial475=0;
let savedEditSerial475=0;
let saveTimer475=null;
let saveLoopRunning475=false;
let saveLoopRequested475=false;
let remoteWaiting475=null;
let cloudBaseRawHash485='';

function clone475(value){
  try{return JSON.parse(JSON.stringify(value))}catch(error){return value}
}
function equal475(a,b){
  try{return stableSerialize411(a)===stableSerialize411(b)}catch(error){
    try{return JSON.stringify(a)===JSON.stringify(b)}catch(_){return false}
  }
}
function isPlainObject475(value){
  return Boolean(value)&&typeof value==='object'&&!Array.isArray(value);
}
function keyedArray475(arr){
  if(!Array.isArray(arr)||!arr.length)return false;
  const ids=new Set();
  for(const row of arr){
    if(!isPlainObject475(row)||row.id===undefined||row.id===null||row.id==='')return false;
    const id=String(row.id);
    if(ids.has(id))return false;
    ids.add(id);
  }
  return true;
}
function arrayMap475(arr){
  const map=new Map();
  (arr||[]).forEach(row=>map.set(String(row.id),row));
  return map;
}
function mergeKeyedArray475(base=[],local=[],remote=[]){
  const bm=arrayMap475(base),lm=arrayMap475(local),rm=arrayMap475(remote);
  const order=[];
  (remote||[]).forEach(row=>{const id=String(row.id);if(!order.includes(id))order.push(id)});
  (local||[]).forEach(row=>{const id=String(row.id);if(!order.includes(id))order.push(id)});
  const out=[];
  for(const id of order){
    const bHas=bm.has(id),lHas=lm.has(id),rHas=rm.has(id);
    const b=bm.get(id),l=lm.get(id),r=rm.get(id);
    if(bHas&&!lHas){
      // 로컬에서 명시적으로 삭제한 항목은 서버에 오래된 항목이 남아 있어도 삭제가 우선입니다.
      continue;
    }
    if(!bHas&&lHas){
      // 로컬에서 새로 만든 항목은 서버에 같은 id가 우연히 있어도 로컬 입력을 우선합니다.
      out.push(clone475(l));
      continue;
    }
    if(!bHas&&!lHas&&rHas){out.push(clone475(r));continue}
    if(bHas&&lHas&&!rHas){
      // 다른 기기에서 삭제됐고 이 기기에서는 변경하지 않았다면 삭제 유지.
      if(equal475(l,b))continue;
      // 이 기기에서 같은 항목을 실제 수정했다면 그 수정이 더 최근 사용자 작업이므로 복원/수정합니다.
      out.push(clone475(l));
      continue;
    }
    if(bHas&&lHas&&rHas){out.push(mergeThreeWay475(b,l,r));continue}
    if(lHas)out.push(clone475(l));
    else if(rHas)out.push(clone475(r));
  }
  return out;
}
function mergeObject475(base={},local={},remote={}){
  const out={};
  const keys=new Set([...Object.keys(base||{}),...Object.keys(local||{}),...Object.keys(remote||{})]);
  for(const key of keys){
    const bHas=Object.prototype.hasOwnProperty.call(base||{},key);
    const lHas=Object.prototype.hasOwnProperty.call(local||{},key);
    const rHas=Object.prototype.hasOwnProperty.call(remote||{},key);
    if(bHas&&!lHas)continue; // 로컬 삭제 우선
    if(!bHas&&lHas){out[key]=clone475(local[key]);continue}
    if(!bHas&&!lHas&&rHas){out[key]=clone475(remote[key]);continue}
    if(bHas&&lHas&&!rHas){
      if(equal475(local[key],base[key]))continue;
      out[key]=clone475(local[key]);continue;
    }
    if(bHas&&lHas&&rHas){out[key]=mergeThreeWay475(base[key],local[key],remote[key]);continue}
    if(lHas)out[key]=clone475(local[key]);
    else if(rHas)out[key]=clone475(remote[key]);
  }
  return out;
}
function mergeThreeWay475(base,local,remote){
  if(equal475(local,base))return clone475(remote);
  if(equal475(remote,base))return clone475(local);
  if(equal475(local,remote))return clone475(local);
  if(Array.isArray(base)&&Array.isArray(local)&&Array.isArray(remote)){
    const canKey=keyedArray475(base)||keyedArray475(local)||keyedArray475(remote);
    if(canKey){
      const all=[...(base||[]),...(local||[]),...(remote||[])];
      if(all.every(row=>isPlainObject475(row)&&row.id!==undefined&&row.id!==null&&row.id!=='')){
        return mergeKeyedArray475(base,local,remote);
      }
    }
    // ID가 없는 순서형 배열은 로컬에서 실제로 바뀌었으면 로컬값 우선.
    return clone475(local);
  }
  if(isPlainObject475(base)&&isPlainObject475(local)&&isPlainObject475(remote)){
    return mergeObject475(base,local,remote);
  }
  // 같은 필드를 양쪽에서 바꾼 경우 현재 사용자의 로컬 수정이 마지막 작업이므로 로컬 우선.
  return clone475(local);
}
function cloudRevision475(data={}){
  return Math.max(0,Number(data?.[SYNC_REV_FIELD_421])||0);
}
function setCloudBase475(dataOrState,revision=0,hash=''){
  const raw=dataOrState?.state&&typeof dataOrState.state==='object'?dataOrState.state:dataOrState;
  cloudBaseState475=clone475(normalizeState(raw||{}));
  cloudBaseRawHash485=stateHash421(raw||{});
  cloudBaseRevision475=Math.max(0,Number(dataOrState?.[SYNC_REV_FIELD_421])||Number(revision)||0);
  const verifiedBaseHash486=stateHash421(cloudBaseState475);
  const metadataBaseHash486=String(dataOrState?.[SYNC_HASH_FIELD_421]||hash||'');
  cloudBaseHash475=metadataBaseHash486===verifiedBaseHash486?metadataBaseHash486:verifiedBaseHash486;
  if(currentFirebaseUser&&cloudBaseRevision475>0){
    try{writeSyncBase421(cloudBaseRevision475,cloudBaseHash475,currentFirebaseUser)}catch(error){}
  }
}
function applyServer475(data,source='Firebase 최신자료'){
  if(!data?.state)return false;
  const normalized=normalizeState(data.state);
  cloudApplying=true;
  try{
    if(!statesEqual411(state,normalized)){
      // 최초 실행의 이전 기기 데이터는 서버 최신본의 근거가 아니며 백업 직렬화로 로딩을 지연시키지 않습니다.
      // 앱 사용 중 외부 변경을 수신한 경우에만 기기 복구용 백업을 남깁니다.
      if(cloudMasterReady458){
        try{storeSyncBackup411(`${source} 반영 전 이 기기 자료`,clone475(state))}catch(error){}
      }
      state=normalized;
      safeStateLocalWrite476();
      renderAll();
    }else{
      safeStateLocalWrite476();
    }
    const stamp=Math.max(cloudTimestampMillis411(data.clientUpdatedAt411),cloudTimestampMillis411(data.updatedAt))||Date.now();
    setLocalUpdatedAt411(stamp);
    setCloudBase475(data);
    clearSyncDirty421();
    cloudMasterReady458=true;
    cloudInitialized=true;
    try{importSharedActivity462?.(data,false)}catch(error){}
    try{writeCloudSeen461?.(stamp,currentFirebaseUser)}catch(error){}
  }finally{cloudApplying=false}
  return true;
}
async function serverSnapshot475(){
  if(!currentFirebaseUser||!firebaseDb)return null;
  const ref=cloudDocRef();if(!ref)return null;
  try{return await ref.get({source:'server'})}
  catch(error){return await ref.get()}
}
async function initializeCloudBase475({apply=true}={}){
  const snap=await serverSnapshot475();
  if(!snap)return null;
  if(snap.exists&&snap.data()?.state){
    if(apply)applyServer475(snap.data(),'앱 시작 시 Firebase 최신자료');
    else setCloudBase475(snap.data());
    return snap.data();
  }
  // 새 계정만 현재 state로 최초 생성
  const initial=clone475(state);
  const desiredHash=stateHash421(initial);
  const clientStamp=Date.now();
  await cloudDocRef().set({
    state:initial,
    updatedAt:firebase.firestore.FieldValue.serverTimestamp(),
    clientUpdatedAt411:clientStamp,
    clientId:CLIENT_ID,
    email:currentFirebaseUser.email||'',
    [SYNC_REV_FIELD_421]:1,
    [SYNC_HASH_FIELD_421]:desiredHash,
    [SYNC_WRITER_FIELD_421]:CLIENT_ID,
    [SYNC_GUARD_TIME_FIELD_421]:firebase.firestore.FieldValue.serverTimestamp()
  },{merge:true});
  setCloudBase475(initial,1,desiredHash);
  cloudMasterReady458=true;cloudInitialized=true;
  try{markCloudSyncSuccess42(currentFirebaseUser)}catch(error){}
  return {state:initial,[SYNC_REV_FIELD_421]:1,[SYNC_HASH_FIELD_421]:desiredHash,clientUpdatedAt411:clientStamp};
}

async function commitLocalChanges475(localSnapshot,serialAtStart,{reason='자동 저장'}={}){
  if(!currentFirebaseUser||!firebaseDb)throw new Error('Firebase 로그인이 필요합니다.');
  if(!navigator.onLine)throw new Error('인터넷 연결 후 자동 저장됩니다.');
  if(!cloudBaseState475)await initializeCloudBase475({apply:true});
  const ref=cloudDocRef();if(!ref)throw new Error('클라우드 저장 위치를 찾지 못했습니다.');
  const baseAtStart=clone475(cloudBaseState475||state);
  const clientStamp=Date.now();
  let committed=null;
  cloudMasterWriting458=true;
  cloudWriteInFlight421=true;
  try{
    await firebaseDb.runTransaction(async transaction=>{
      const snap=await transaction.get(ref);
      const data=snap.exists?snap.data():{};
      // 47.94: never recreate a deleted remote ledger or accept a server rollback.
      if(!snap.exists||!data?.state){
        const error=new Error('저장 도중 Firebase 원본 문서가 없어졌습니다. 과거 자료로 다시 만들지 않고 저장을 중단합니다.');
        error.code='SYNC_INTEGRITY_483';throw error;
      }
      const incomingRevision=cloudRevision475(data);
      if(cloudBaseRevision475>0&&(
        incomingRevision<cloudBaseRevision475||
        (incomingRevision===cloudBaseRevision475&&cloudBaseRawHash485&&stateHash421(data.state)!==cloudBaseRawHash485)
      )){
        const error=new Error('Firebase의 서버 기준 버전이 이전 상태로 바뀌었습니다. 과거 데이터 덮어쓰기를 막았습니다.');
        error.code='SYNC_INTEGRITY_483';throw error;
      }
      if(data?.state&&data?.[SYNC_HASH_FIELD_421]&&String(data[SYNC_HASH_FIELD_421])!==stateHash421(data.state)&&String(data[SYNC_HASH_FIELD_421])!==stateHash421(normalizeState(data.state))){
        // 구버전 앱이 남긴 낡은 검증 메타데이터는 읽기를 방해하지 않습니다.
        // 저장 시 원본 state가 이번 접속에서 읽은 값과 동일한 경우에만 메타데이터를 정정합니다.
        if(!cloudBaseRawHash485||stateHash421(data.state)!==cloudBaseRawHash485||
           (cloudBaseRevision475>0&&incomingRevision!==cloudBaseRevision475)){
          const error=new Error('다른 기기에서 서버 자료가 변경됐고 검증값이 일치하지 않아 저장을 중단했습니다.');
          error.code='SYNC_INTEGRITY_483';throw error;
        }
      }
      const remote=normalizeState(data?.state||baseAtStart||{});
      const merged=mergeThreeWay475(baseAtStart,normalizeState(localSnapshot),remote);
      const currentRevision=cloudRevision475(data);
      const nextRevision=currentRevision+1;
      const hash=stateHash421(merged);
      const activity=typeof readLocalActivity461==='function'?readLocalActivity461():null;
      const payload={
        state:merged,
        updatedAt:firebase.firestore.FieldValue.serverTimestamp(),
        clientUpdatedAt411:clientStamp,
        clientId:CLIENT_ID,
        email:currentFirebaseUser.email||'',
        [SYNC_REV_FIELD_421]:nextRevision,
        [SYNC_HASH_FIELD_421]:hash,
        [SYNC_WRITER_FIELD_421]:CLIENT_ID,
        [SYNC_GUARD_TIME_FIELD_421]:firebase.firestore.FieldValue.serverTimestamp(),
        syncProtocol483:483,
        syncProof483:'v483_'+Date.now()+'_'+Math.random().toString(36).slice(2)
      };
      if(activity?.at&&activity?.label){
        payload[CLOUD_ACTIVITY_FIELD_462]={at:Number(activity.at),label:String(activity.label),source:String(activity.source||''),clientId:CLIENT_ID,email:currentFirebaseUser.email||''};
        payload.lastActivityUpdatedAt462=firebase.firestore.FieldValue.serverTimestamp();
        if(typeof CLOUD_USER_ACTIVITY_FIELD_473!=='undefined'){
          payload[CLOUD_USER_ACTIVITY_FIELD_473]={at:Number(activity.at),label:String(activity.label),source:String(activity.source||'user-action-473'),clientId:CLIENT_ID,email:currentFirebaseUser.email||'',...(activity.target?{target:activity.target}:{})};
        }
      }
      // 48.10: Firestore의 set(...,{merge:true})는 중첩 map을 필드 단위로 병합하므로
      // state 안에서 삭제한 키(명세서 대조 체크 해제·초기화 등)가 서버에 그대로 남아
      // 다음 동기화에서 되살아나고 검증 해시가 어긋났습니다. mergeFields로 payload에
      // 지정한 최상위 필드만 통째로 교체해, state는 병합 없이 통째로 덮어씁니다.
      // (최근 활동 등 payload에 없는 문서 필드는 그대로 유지됩니다.)
      transaction.set(ref,payload,{mergeFields:Object.keys(payload)});
      committed={state:merged,revision:nextRevision,hash,clientStamp};
    });
    if(!committed)throw new Error('클라우드 저장 결과를 확인하지 못했습니다.');
    setCloudBase475(committed.state,committed.revision,committed.hash);
    setLocalUpdatedAt411(committed.clientStamp);
    savedEditSerial475=Math.max(savedEditSerial475,serialAtStart);
    try{markCloudSyncSuccess42(currentFirebaseUser)}catch(error){}
    // 저장 도중 새 수정이 없을 때만 병합 결과(다른 기기의 unrelated 최신 변경 포함)를 화면에 반영합니다.
    if(localEditSerial475===serialAtStart){
      const normalized=normalizeState(committed.state);
      if(!statesEqual411(state,normalized)){
        // 52차(PR #25): 저장 성공 직후의 전체 다시 그리기는 화면 내용이 실제로 달라질 때만 합니다.
        // 입력 직후 이미 한 번 그렸고, 정규화 차이만 있는 경우 같은 목록을 두 번 그려 화면이 움찔거리던 것을 막습니다.
        let sameOnScreen=false;
        try{sameOnScreen=statesEqual411(normalizeState(state),normalized)}catch(_){ }
        state=normalized;
        safeStateLocalWrite476();
        if(!sameOnScreen)renderAll();
      }else{
        safeStateLocalWrite476();
      }
      clearSyncDirty421();
      remoteWaiting475=null;
    }else{
      markSyncDirty421();
    }
    return committed.clientStamp;
  }finally{
    cloudWriteInFlight421=false;
    cloudMasterWriting458=false;
  }
}

async function flushCloud475(){
  if(saveLoopRunning475){saveLoopRequested475=true;return}
  if(!currentFirebaseUser||!firebaseDb||!navigator.onLine||!cloudMasterReady458)return;
  saveLoopRunning475=true;
  try{
    do{
      saveLoopRequested475=false;
      const serial=localEditSerial475;
      if(serial<=savedEditSerial475&&!isSyncDirty421())break;
      const snapshot=clone475(state);
      setCloudStatus('syncing','클라우드 저장 중',currentFirebaseUser.email||'');
      try{
        await commitLocalChanges475(snapshot,serial,{reason:'자동 저장'});
        if(localEditSerial475===serial){
          setCloudStatus('online','클라우드 저장 완료',currentFirebaseUser.email||'');
        }else{
          saveLoopRequested475=true;
          setCloudStatus('syncing','추가 변경사항 저장 중',currentFirebaseUser.email||'');
        }
      }catch(error){
        console.error('47.5 클라우드 저장 오류',error);
        markSyncDirty421();
        setCloudStatus('','자동 저장 실패',error.message||'인터넷 연결을 확인해주세요.');
        break;
      }
    }while(saveLoopRequested475||localEditSerial475>savedEditSerial475);
  }finally{saveLoopRunning475=false}
}


// 기존 모든 직접 state 쓰기도 47.5의 병합 transaction을 통과합니다.
writeCloudMaster458=async function(snapshot,options={}){
  if(!cloudBaseState475)await initializeCloudBase475({apply:true});
  const serial=Math.max(localEditSerial475,++localEditSerial475);
  markSyncDirty421();
  return commitLocalChanges475(clone475(snapshot||state),serial,options);
};
uploadLocalState411=async function(){
  return writeCloudMaster458(clone475(state),{reason:'직접 저장'});
};

processCloudMasterSnapshot458=async function(data){
  if(!data?.state)return;
  try{
    // state revision이 같고 최근활동 메타데이터만 바뀐 스냅샷도 PC/모바일에 공유합니다.
    try{importSharedActivity462?.(data,true)}catch(error){}
    const incomingRevision=cloudRevision475(data);
    if(incomingRevision&&incomingRevision<=cloudBaseRevision475)return;
    // 로컬 저장 중/대기 중이면 지금 화면을 덮지 않습니다. 실제 저장 transaction에서 최신 서버와 자동 병합합니다.
    if(saveLoopRunning475||localEditSerial475>savedEditSerial475||isSyncDirty421()){
      remoteWaiting475=data;
      return;
    }
    applyServer475(data,'다른 기기의 Firebase 최신자료');
    setCloudStatus('online','다른 기기의 최신 변경사항 반영됨',currentFirebaseUser?.email||'');
  }catch(error){
    console.error('47.5 원격 반영 오류',error);
    setCloudStatus('','클라우드 반영 실패',error.message||'최신자료를 반영하지 못했습니다.');
  }
};

handleAuthState=async function(user){
  currentFirebaseUser=user||null;
  updateAuthUI();
  if(cloudUnsubscribe){try{cloudUnsubscribe()}catch(error){}cloudUnsubscribe=null}
  cloudBaseState475=null;cloudBaseRevision475=0;cloudBaseHash475='';cloudBaseRawHash485='';
  localEditSerial475=0;savedEditSerial475=0;saveLoopRequested475=false;remoteWaiting475=null;
  if(!user){
    cloudMasterReady458=false;cloudInitialized=false;
    setCloudStatus('','이 기기에 저장 중','로그인하면 Firebase 최신자료를 기준으로 자동 동기화합니다.');
    return;
  }
  cloudMasterReady458=false;cloudInitialized=false;
  setCloudStatus('syncing','Firebase 최신자료 불러오는 중',user.email||'');
  const ref=cloudDocRef();
  try{
    const data=await initializeCloudBase475({apply:true});
    cloudMasterReady458=true;cloudInitialized=true;
    clearSyncDirty421();
    setCloudStatus('online','Firebase 최신자료 사용 중',user.email||'');
    cloudUnsubscribe=ref.onSnapshot(doc=>{
      if(doc.exists)processCloudMasterSnapshot458(doc.data());
    },error=>{
      console.error(error);setCloudStatus('','동기화 연결 오류',error.message||'클라우드 연결 오류');
    });
  }catch(error){
    console.error('47.5 초기 클라우드 로드 오류',error);
    cloudMasterReady458=false;cloudInitialized=false;
    setCloudStatus('','Firebase 최신자료 확인 실패','인터넷 연결을 확인해주세요. 현재 화면은 임시 로컬 자료입니다.');
  }
};

recheckCloudSync411=async function(){
  if(!currentFirebaseUser){openAuthModal('login');return}
  // 미저장 로컬 수정이 있으면 먼저 transaction 병합 저장 후 서버 최신본을 다시 읽습니다.
  if(localEditSerial475>savedEditSerial475||isSyncDirty421())await flushCloud475();
  const snap=await serverSnapshot475();
  if(snap?.exists&&snap.data()?.state){applyServer475(snap.data(),'Firebase 최신자료 다시 불러오기');setCloudStatus('online','Firebase 최신자료 확인 완료',currentFirebaseUser.email||'')}
};
refreshLatestData412=recheckCloudSync411;

saveLatestData412=async function(){
  const button=document.getElementById('saveLatestButton412');
  const original=button?.textContent||'최신자료 저장';
  try{
    if(button){button.disabled=true;button.textContent='저장 중…'}
    localEditSerial475+=1;markSyncDirty421();
    await flushCloud475();
    if(button)button.textContent=currentFirebaseUser?'저장 완료':'기기 저장 완료';
  }catch(error){
    console.error(error);if(button)button.textContent='저장 실패';
  }finally{setTimeout(()=>{if(button){button.disabled=false;button.textContent=original}},900)}
};

// 오래된 탭/기기에서 현재 화면 전체를 강제로 덮어쓰는 버튼도 병합 저장으로 제한합니다.
forceCloudUpload=async function(){
  if(!currentFirebaseUser){openAuthModal('login');return}
  localEditSerial475+=1;markSyncDirty421();
  await flushCloud475();
  alert('현재 변경사항을 Firebase 최신자료에 반영했습니다.');
};

window.addEventListener('online',async()=>{
  if(!currentFirebaseUser)return;
  try{
    if(!cloudBaseState475)await initializeCloudBase475({apply:true});
    cloudMasterReady458=true;cloudInitialized=true;
    if(localEditSerial475>savedEditSerial475||isSyncDirty421())await flushCloud475();
    else{
      const snap=await serverSnapshot475();
      if(snap?.exists&&snap.data()?.state)processCloudMasterSnapshot458(snap.data());
    }
  }catch(error){console.warn('47.5 재연결 동기화 오류',error)}
});

// ── 금전거래에서 입금/상환 처리로 생성된 통장내역 수정 ──
// 기존 로직은 받은 돈을 deposit으로 정규화한 뒤 편집할 때 이를 "분류 변경"으로 오해했습니다.
// debtPaymentId가 있는 정산거래는 금액/날짜/통장/메모 수정으로만 처리하고 연결된 payments도 함께 갱신합니다.
document.addEventListener('submit',event=>{
  const form=event.target;
  if(form?.id!=='cashflowForm')return;
  const id=document.getElementById('cashflowId')?.value||'';
  const oldFlow=(state.cashflows||[]).find(row=>row.id===id);
  if(!oldFlow?.debtPaymentId||!oldFlow?.debtId)return;
  event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
  const debt=(state.debts||[]).find(row=>row.id===oldFlow.debtId);
  const payment=debt?.payments?.find(row=>row.id===oldFlow.debtPaymentId);
  if(!debt||!payment){alert('연결된 금전거래 입금·상환 내역을 찾을 수 없습니다.');return}
  const amount=Math.max(0,parseMoney(document.getElementById('cashflowAmount')?.value||0));
  if(amount<=0){alert('금액은 0원보다 크게 입력해주세요.');return}
  const otherProcessed=(debt.payments||[]).filter(row=>row.id!==payment.id).reduce((sum,row)=>sum+Number(row.amount||0),0)+Number(debt.waivedAmount||0);
  if(otherProcessed+amount>Number(debt.amount||0)+0.5){
    alert(`전체 받을·줄 돈 ${won(Number(debt.amount||0))}보다 처리금액 합계가 커질 수 없습니다.`);return;
  }
  const date=document.getElementById('cashflowDate')?.value||oldFlow.date||today();
  const accountId=document.getElementById('cashflowAccount')?.value||oldFlow.accountId||'';
  const memo=document.getElementById('cashflowMemo')?.value?.trim()||'';
  const description=document.getElementById('cashflowDescription')?.value?.trim()||oldFlow.description||'';
  payment.amount=amount;payment.date=date;payment.accountId=accountId;payment.memo=memo;
  // 47.11: 목적자금 자동 받을 돈은 연결된 '실제 받은 금액'도 같은 금액으로 즉시 수정해야 합니다.
  // 이 연결을 먼저 고쳐야 저장 직전 자동계산이 원래 받을 돈 총액을 잘못 줄이지 않습니다.
  if(debt.autoPurposeReceivable&&typeof syncPurposeDebtPaymentReceipt425==='function'){
    syncPurposeDebtPaymentReceipt425(debt,payment);
  }
  // 전액처리했던 입금액을 줄이면 남은 금액이 다시 생기므로 완료 상태를 해제하고 진행 중으로 즉시 보여줍니다.
  if(debtRemaining(debt)>0){
    debt.closedReason='';debt.closedDate='';
    const statusFilter=document.getElementById('debtStatusFilter');
    if(statusFilter)statusFilter.value='open';
  }
  const type=debt.type==='payable'?'withdrawal':'deposit';
  const updated={...oldFlow,type,date,accountId,targetAccountId:'',description,amount,memo,
    debtId:debt.id,debtPaymentId:payment.id,excludeFromIncome:true,
    debtSettlementKind378:debt.type==='payable'?'payable':'receivable',
    debtSettlementPerson378:debt.person||'상대방',
    majorCategoryId:'',subCategoryId:'',majorCategory:'',subCategory:''};
  state.cashflows=state.cashflows.map(row=>row.id===id?updated:row);
  closeDialog('cashflowModal');
  saveState();
},true);

// ── 과거월 지출 수정 후 월말 이월 재확인 ──
function rolloverDecisionStale475(month,snapshot){
  const decision=snapshot?.decision;
  if(!decision)return false;
  const decidedAmount=Number(decision.amount||0);
  return Math.abs(decidedAmount-Number(snapshot.ending||0))>0.5;
}
const pendingBudgetRolloverBefore475=pendingBudgetRollover401;
pendingBudgetRollover401=function(){
  ensureBudgetRolloverState401();
  const start=state.budgetRolloverStartMonth401;
  const current=currentMonth();
  const todayText=today();
  let month=start,guard=0;
  while(month<=current&&guard++<240){
    const eligible=todayText>=monthEndDate401(month);
    const snapshot=budgetMonthSnapshot402(month);
    const stale=rolloverDecisionStale475(month,snapshot);
    const dismissKey=`budgetRolloverDismissed401:${month}`;
    const dismissAmountKey=`${dismissKey}:amount475`;
    const dismissed=sessionStorage.getItem(dismissKey)==='1';
    const dismissedAmount=Number(sessionStorage.getItem(dismissAmountKey));
    const dismissedStale=Boolean(dismissed&&Number.isFinite(dismissedAmount)&&Math.abs(dismissedAmount-Number(snapshot.ending||0))>0.5);
    if(stale||dismissedStale){
      // 과거 처리/나중에 선택 당시 금액과 현재 월말잔액이 달라졌으면 숨김을 해제합니다.
      sessionStorage.removeItem(dismissKey);
      sessionStorage.removeItem(dismissAmountKey);
    }
    if(eligible&&snapshot.ending!==0){
      if(stale){
        return {sourceMonth:month,targetMonth:addMonths(month,1),amount:snapshot.ending,fullAmount:snapshot.ending,allocations:[],recheck:true};
      }
      if(snapshot.decision?.decision!=='reset'&&Math.abs(snapshot.remaining)>0){
        return {sourceMonth:month,targetMonth:addMonths(month,1),amount:snapshot.remaining,fullAmount:snapshot.ending,allocations:snapshot.allocations,recheck:false};
      }
    }
    month=addMonths(month,1);
  }
  return null;
};
const dismissBudgetRolloverBefore475=dismissBudgetRollover401;
dismissBudgetRollover401=function(sourceMonth){
  const snapshot=budgetMonthSnapshot402(sourceMonth);
  const key=`budgetRolloverDismissed401:${sourceMonth}`;
  sessionStorage.setItem(key,'1');
  sessionStorage.setItem(`${key}:amount475`,String(Number(snapshot.ending||0)));
  renderBudgetRolloverReminder401();
};
// 기존 '1' 형식은 이번 업데이트에서 한 번 해제해, 최근 과거월 수정사항을 다시 확인할 수 있게 합니다.
try{
  if(!sessionStorage.getItem('budgetRolloverDismissMigration475')){
    Object.keys(sessionStorage).filter(key=>key.startsWith('budgetRolloverDismissed401:')&&sessionStorage.getItem(key)==='1').forEach(key=>sessionStorage.removeItem(key));
    sessionStorage.setItem('budgetRolloverDismissMigration475','1');
  }
}catch(error){}

// 47.16차 버전/백업/PWA 표시 최종 통일
function forceVersion475(){
  document.title='가계부 52차';
  document.querySelectorAll('.version-pill').forEach(el=>el.textContent='52차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const p=box.querySelector('p'),b=box.querySelector('.badge');
    if(p)p.innerHTML='<b>가계부 52차</b>가 적용되어 있습니다. Firebase 최신자료를 단일 기준으로 사용하고, PC·모바일의 변경사항은 전체자료 덮어쓰기가 아니라 최신 서버자료에 변경분만 병합 저장하여 삭제·수정 롤백을 방지합니다.';
    if(b)b.textContent='현재 버전 52차';
  }
  const settingsText=document.getElementById('firebaseSettingsText');
  if(settingsText&&currentFirebaseUser)settingsText.textContent=`${currentFirebaseUser.email} 계정의 Firebase 최신자료를 단일 기준으로 자동 저장·동기화 중입니다.`;
}
if(typeof buildBackup27==='function'){
  const buildBackupBefore475=buildBackup27;
  buildBackup27=function(scope='all'){
    const data=buildBackupBefore475(scope);
    if(data&&typeof data==='object')data.backupVersion='47.16';
    return data;
  };
}
// 기존 수동 비교 UI 문구를 단순 최신자료 상태로 변경합니다.
installSyncSafetyBox411=function(){
  const grid=document.querySelector('#settings .settings-grid');if(!grid)return;
  let box=document.getElementById('cloudSyncSafety411');
  if(!box){box=document.createElement('div');box.id='cloudSyncSafety411';box.className='settings-box cloud-sync-safety-411';grid.appendChild(box)}
  const backup=latestSyncBackup411?.();
  box.innerHTML=`<h3>Firebase 최신자료 자동 동기화</h3><p>앱을 열 때 Firebase 최신자료를 먼저 불러오고, 수정·삭제 내용은 최신 서버자료에 변경분만 병합해 즉시 저장합니다. 다른 기기의 오래된 전체자료가 최신자료를 덮어쓰지 않습니다.</p><div class="sync-backup-meta-411">${backup?`안전백업: ${esc(new Date(backup.createdAt).toLocaleString('ko-KR'))} · ${esc(backup.source||'자료')}`:'필요 시 자동 안전백업을 보관합니다.'}</div><div class="actions"><button type="button" class="small-btn primary" onclick="recheckCloudSync411()">Firebase 최신자료 다시 불러오기</button></div>`;
};
forceVersion475();installSyncSafetyBox411();
window.addEventListener('load',()=>setTimeout(()=>{forceVersion475();installSyncSafetyBox411()},0));
[300,900,1800,3600,7200,12500,20000].forEach(delay=>setTimeout(()=>{forceVersion475();installSyncSafetyBox411()},delay));
;

/* ---- [155] v477-monthly-budget-consistency ---- */
// 남은 예산은 '현재일까지 쓴 돈'이 아니라 선택한 월 전체 예산이므로,
// mainMonth의 일 선택 여부와 상관없이 budgetMetrics27(month)를 단일 기준으로 사용합니다.
function monthlyBudgetMetrics477(month=''){
  const m=month||document.getElementById('mainMonth')?.value||currentMonth();
  return {month:m,metrics:budgetMetrics27(m)};
}

// 47.8에서 상세를 선택일까지 맞췄던 보정을 되돌리고 월 전체로 고정합니다.
budgetContext476=function(month=''){
  const {month:m,metrics}=monthlyBudgetMetrics477(month);
  return {month:m,exact:'',metrics};
};
budgetRowsForContext476=function(type,month,fundId='',exact=''){
  return type==='purpose'
    ?(typeof purposeBudgetRows413==='function'?purposeBudgetRows413(month,fundId):budgetUsageRows412(month,'purpose'))
    :budgetUsageRows412(month,'personal');
};

// 예정소득 미리보기도 월 예산과 같은 월 전체 기준으로 계산합니다.
plannedIncomeRowsForBudget437=function(month){
  return (state.cashflows||[]).filter(flow=>
    typeof isPlannedIncome436==='function'&&
    isPlannedIncome436(flow)&&
    String(flow.date||'').slice(0,7)===month
  );
};
plannedIncomeBudgetPreview437=function(month){
  const rows=plannedIncomeRowsForBudget437(month);
  const pending=rows.reduce((sum,flow)=>sum+Number(flow.amount||0),0);
  const metrics=budgetMetrics27(month);
  const currentRemaining=Number(metrics?.remainingBudget||0);
  const hasBudget=Boolean(metrics?.hasBudget);
  const afterRemaining=hasBudget?currentRemaining:currentRemaining+pending;
  return {rows,pending,currentRemaining,afterRemaining,hasBudget};
};

function renderMonthlyBudgetCard477(){
  const {month,metrics}=monthlyBudgetMetrics477();
  const monthLabel=`${Number(month.slice(5,7))}월`;
  const remaining=Number(metrics?.remainingBudget||0);
  const budgetBase=Number(metrics?.budgetBase||0);
  const personalSpent=Number(metrics?.personalSpent||0);
  const savingsPlanned=Number(metrics?.savingsPlanned||0);
  const purposeSpent=Number(metrics?.purposeSpentTotal||0);
  const purposeAvailable=Number(metrics?.purposeAvailableTotal||0);

  const label=document.getElementById('statBudgetLabel');
  if(label)label.textContent=`${monthLabel} 남은 예산`;
  const amount=document.getElementById('statBudget');
  if(amount)amount.textContent=signedWon273(remaining);
  document.getElementById('budgetStat')?.classList.toggle('negative-budget',remaining<0);

  const sub=document.getElementById('statBudgetSub');
  if(sub){
    sub.innerHTML=`
      <div class="budget-balance-split">
        <div class="budget-balance-chip"><span>내 예산 남음</span><b class="${remaining<0?'negative':''}">${signedWon273(remaining)}</b></div>
        <div class="budget-balance-chip"><span>목적자금(장부)</span><b class="${purposeAvailable<0?'negative':''}">${signedWon273(purposeAvailable)}</b></div>
      </div>
      <div class="budget-balance-note">
        예산 기준 ${won(budgetBase)} · 생활비 ${won(personalSpent)} · 저축 배정 ${won(savingsPlanned)} · 목적자금 사용 ${won(purposeSpent)}
        <button type="button" class="mini-link" onclick="setMonthlyBudget()">${metrics?.hasBudget?'기준 수정':'기준 설정'}</button>
      </div>`;

    try{
      const carryover=typeof budgetCarryoverInto401==='function'?Number(budgetCarryoverInto401(month)||0):0;
      if(carryover){
        const badge=document.createElement('span');
        badge.className='budget-rollover-note-401';
        badge.textContent=`전월 이월 ${carryover>0?'+':'-'}${won(Math.abs(carryover))}`;
        sub.appendChild(badge);
      }
    }catch(error){}

    try{renderPlannedIncomeBudgetPreview437()}catch(error){}
  }
}

const renderTopBefore477=renderTop;
renderTop=function(){
  const result=renderTopBefore477.apply(this,arguments);
  renderMonthlyBudgetCard477();
  return result;
};

// 예산 탭의 핵심 수치도 월 전체 기준으로 맞춰, 상단 카드/상세/예산 탭이 같은 금액을 사용합니다.
function renderMonthlyBudgetFields477(){
  const {metrics}=monthlyBudgetMetrics477();
  const setWon=(id,value)=>{const el=document.getElementById(id);if(el)el.textContent=won(Number(value||0));};
  setWon('budgetPersonalBase',metrics?.budgetBase);
  setWon('budgetPersonalSpent',metrics?.personalSpent);
  setWon('budgetSavingsPlanned',metrics?.savingsPlanned);
  setWon('budgetSavingsCompleted',metrics?.savingsCompleted);
  setWon('budgetPurposeSpent',metrics?.purposeSpentTotal);
  const remaining=document.getElementById('budgetPersonalRemaining');
  if(remaining){
    const value=Number(metrics?.remainingBudget||0);
    remaining.textContent=signedWon273(value);
    remaining.classList.toggle('negative',value<0);
  }
}
const renderBudgetBefore477=renderBudget;
renderBudget=function(){
  const result=renderBudgetBefore477.apply(this,arguments);
  renderMonthlyBudgetFields477();
  return result;
};

// 버전 표시 최종 고정
function forceVersion477(){
  document.title='가계부 52차';
  document.querySelectorAll('.version-pill').forEach(el=>el.textContent='52차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const p=box.querySelector('p'),b=box.querySelector('.badge');
    if(p)p.innerHTML='<b>가계부 52차</b>가 적용되어 있습니다. 남은 예산은 일 선택 여부와 상관없이 선택한 월 전체의 생활비·고정저축을 기준으로 계산하며, 상단 카드와 상세·예산 탭이 같은 월 기준 금액을 표시합니다.';
    if(b)b.textContent='현재 버전 52차';
  }
}
if(typeof buildBackup27==='function'){
  const buildBackupBefore477=buildBackup27;
  buildBackup27=function(scope='all'){
    const data=buildBackupBefore477(scope);
    if(data&&typeof data==='object')data.backupVersion='47.16';
    return data;
  };
}
forceVersion477();
window.addEventListener('load',()=>setTimeout(()=>{forceVersion477();renderMonthlyBudgetCard477();renderMonthlyBudgetFields477()},0));
[300,900,1800,3600,7200,12500,20000].forEach(delay=>setTimeout(forceVersion477,delay));
;

/* ---- [156] v478-save-debt-partial-fix ---- */
// ─────────────────────────────────────────────────────────────
// 47.8 저장 상태/대기열
// 47.8의 실제 저장 엔진은 47.5 계열 saveLoop를 사용하지만 상단 표시가 예전 46.0의
// cloudSavePending460까지 함께 검사해, 저장이 끝난 뒤에도 "저장 중"으로 남을 수 있었습니다.
// 또한 저장 도중 flushCloud475가 다시 호출되면 즉시 return해 호출자가 실제 완료를 기다리지 못했습니다.
// 47.8에서는 현재 저장 Promise 하나를 공유하고, 현재 엔진의 상태만으로 상단을 판단합니다.
let saveLoopPromise478=null;
try{clearTimeout(cloudSaveTimer)}catch(_){ }
try{cloudSavePending460=false}catch(_){ }

cloudPending461=function(kind='',title=''){
  try{
    if(!currentFirebaseUser)return false;
    return Boolean(
      kind==='syncing'||
      /저장 중|동기화 중|저장 대기|추가 변경사항/.test(String(title||''))||
      (typeof saveLoopRunning475!=='undefined'&&saveLoopRunning475)||
      (typeof cloudMasterWriting458!=='undefined'&&cloudMasterWriting458)
    );
  }catch(error){return kind==='syncing'}
};

flushCloud475=async function(){
  if(saveLoopPromise478){
    saveLoopRequested475=true;
    return saveLoopPromise478;
  }
  if(!currentFirebaseUser||!firebaseDb||!navigator.onLine||!cloudMasterReady458)return;

  saveLoopPromise478=(async()=>{
    saveLoopRunning475=true;
    let rounds=0;
    try{
      while(true){
        if(++rounds>25)throw new Error('연속 저장 요청이 너무 많아 저장을 다시 확인해주세요.');
        saveLoopRequested475=false;
        const serial=localEditSerial475;
        if(serial<=savedEditSerial475&&!isSyncDirty421())break;
        const snapshot=clone475(state);
        setCloudStatus('syncing','클라우드 저장 중',currentFirebaseUser.email||'');
        await commitLocalChanges475(snapshot,serial,{reason:'자동 저장'});
        if(localEditSerial475===serial){
          setCloudStatus('online','클라우드 저장 완료',currentFirebaseUser.email||'');
        }else{
          saveLoopRequested475=true;
          setCloudStatus('syncing','추가 변경사항 저장 중',currentFirebaseUser.email||'');
        }
        if(!(saveLoopRequested475||localEditSerial475>savedEditSerial475||isSyncDirty421()))break;
      }
    }catch(error){
      console.error('47.8 클라우드 저장 오류',error);
      markSyncDirty421();
      setCloudStatus('','자동 저장 실패',error.message||'Firebase 저장을 확인해주세요.');
      throw error;
    }finally{
      saveLoopRunning475=false;
      try{cloudSavePending460=false}catch(_){ }
      saveLoopPromise478=null;
      if(currentFirebaseUser&&!(localEditSerial475>savedEditSerial475)&&!isSyncDirty421()&&!cloudMasterWriting458){
        setCloudStatus('online','클라우드 저장 완료',currentFirebaseUser.email||'');
      }
    }
  })();
  return saveLoopPromise478;
};

scheduleCloudSave=function(){
  try{safeStateLocalWrite476()}catch(error){}
  if(cloudApplying)return;
  localEditSerial475+=1;
  markSyncDirty421();
  try{cloudSavePending460=false}catch(_){ }
  if(!currentFirebaseUser||!firebaseDb)return;
  if(!navigator.onLine||!cloudMasterReady458){
    setCloudStatus('','클라우드 연결 대기','연결되면 Firebase 최신자료와 병합해 저장합니다.');
    return;
  }
  clearTimeout(saveTimer475);
  setCloudStatus('syncing','클라우드 저장 대기',currentFirebaseUser.email||'');
  saveTimer475=setTimeout(()=>{
    flushCloud475().catch(()=>{});
  },80);
};

// 앱을 이미 켠 상태에서 구버전 pending 플래그만 남아 있던 경우 즉시 정상 상태로 복구합니다.
setTimeout(()=>{
  try{
    cloudSavePending460=false;
    if(currentFirebaseUser&&!saveLoopRunning475&&!cloudMasterWriting458){
      if(localEditSerial475>savedEditSerial475||isSyncDirty421()){
        scheduleCloudSave();
      }else{
        setCloudStatus('online','클라우드 저장 완료',currentFirebaseUser.email||'');
      }
    }
  }catch(error){console.warn('47.8 저장상태 초기화 오류',error)}
},500);

// ─────────────────────────────────────────────────────────────
// 받을 돈 부분입금 처리 UI
function ensureDebtPaymentRemainderUI478(){
  const form=document.getElementById('debtPaymentForm');
  const grid=form?.querySelector('.form-grid');
  if(!grid||document.getElementById('debtPaymentRemainderWrap478'))return;
  const wrap=document.createElement('div');
  wrap.id='debtPaymentRemainderWrap478';
  wrap.className='full';
  wrap.hidden=true;
  wrap.innerHTML=`<label>남은 금액 처리</label>
    <select id="debtPaymentRemainderMode478">
      <option value="keep">남은 금액 계속 받을 돈으로 남기기</option>
      <option value="budget">남은 금액을 내 생활비로 부담하고 완료</option>
      <option value="reduce">현재 받을 돈 총액을 실제 받은 금액에 맞춰 수정하고 완료</option>
    </select>
    <div class="hint" id="debtPaymentRemainderHint478"></div>`;
  const memo=document.getElementById('debtPaymentMemo')?.closest('.full');
  if(memo)grid.insertBefore(wrap,memo);else grid.appendChild(wrap);
  document.getElementById('debtPaymentRemainderMode478')?.addEventListener('change',updateDebtPaymentRemainderUI478);
  const extra=document.createElement('div');
  extra.id='debtPaymentExcessWrap496';
  extra.className='full';
  extra.hidden=true;
  extra.innerHTML=`<label>초과 입금액 처리</label>
    <div class="debt-excess-summary-496" id="debtPaymentExcessSummary496"></div>
    <select id="debtPaymentExcessMode496" aria-label="초과 입금액 예산 반영 여부">
      <option value="exclude">이번 달 예산에 추가하지 않기</option>
      <option value="budget">이번 달 내 예산에 추가하기</option>
    </select>
    <div class="hint" id="debtPaymentExcessHint496"></div>`;
  if(memo)grid.insertBefore(extra,memo);else grid.appendChild(extra);
  extra.querySelector('select')?.addEventListener('change',updateDebtPaymentRemainderUI478);
}
function debtProcessedBefore478(d){
  return (d?.payments||[]).reduce((sum,p)=>sum+Number(p.amount||0),0)+Number(d?.waivedAmount||0);
}
function updateDebtPaymentRemainderUI478(){
  ensureDebtPaymentRemainderUI478();
  const wrap=document.getElementById('debtPaymentRemainderWrap478');
  const hint=document.getElementById('debtPaymentRemainderHint478');
  const select=document.getElementById('debtPaymentRemainderMode478');
  const d=(state.debts||[]).find(row=>row.id===document.getElementById('debtPaymentDebtId')?.value);
  if(!wrap||!d){if(wrap)wrap.hidden=true;return}
  const remaining=debtRemaining(d);
  const amount=Math.max(0,parseMoney(document.getElementById('debtPaymentAmount')?.value||0));
  const left=Math.max(0,remaining-amount);
  const show=d.type==='receivable'&&amount>0&&left>0;
  wrap.hidden=!show;
  const extra=Math.max(0,amount-remaining);
  const extraWrap=document.getElementById('debtPaymentExcessWrap496');
  const extraSelect=document.getElementById('debtPaymentExcessMode496');
  const extraHint=document.getElementById('debtPaymentExcessHint496');
  const extraSummary=document.getElementById('debtPaymentExcessSummary496');
  const showExtra=d.type==='receivable'&&remaining>0&&extra>0;
  if(extraWrap)extraWrap.hidden=!showExtra;
  if(showExtra){
    if(extraSummary)extraSummary.innerHTML=`원래 남은 받을 돈 <strong>${won(remaining)}</strong> · 실제 입금 <strong>${won(amount)}</strong> · 초과 <strong>${won(extra)}</strong>`;
    if(extraHint)extraHint.textContent=(extraSelect?.value==='budget')
      ?`초과 ${won(extra)}만 입금일이 속한 달의 생활비 예산에 추가됩니다. 통장에는 실제 입금 총액 ${won(amount)}이 반영돼요.`
      :`초과 ${won(extra)}은 통장에 입금되지만 월 생활비 예산과 소득에는 포함되지 않습니다.`;
  }
  if(!show)return;
  const mode=select?.value||'keep';
  hint.textContent=mode==='budget'
    ?`${won(left)}은 받을 돈에서 종료하고 ${String(document.getElementById('debtPaymentDate')?.value||today()).slice(0,7)} 내 생활비 사용액에 반영됩니다. 통장에서는 추가 출금되지 않습니다.`
    :mode==='reduce'
      ?`현재 받을 돈 총액을 ${won(debtProcessedBefore478(d)+amount)}으로 수정하고 완료합니다. 처음 등록금액은 기록에 그대로 남고, 생활비에는 추가 차감하지 않습니다.`
      :`${won(left)}은 계속 받을 돈으로 남고 금전거래의 진행 중 목록으로 돌아갑니다.`;
}

const openDebtPaymentModalBefore478=openDebtPaymentModal;
openDebtPaymentModal=function(id){
  openDebtPaymentModalBefore478(id);
  ensureDebtPaymentRemainderUI478();
  const mode=document.getElementById('debtPaymentRemainderMode478');if(mode)mode.value='keep';
  const extraMode=document.getElementById('debtPaymentExcessMode496');if(extraMode)extraMode.value='exclude';
  const amountField=document.getElementById('debtPaymentAmount');if(amountField)amountField.removeAttribute('max');
  updateDebtPaymentRemainderUI478();
};
document.getElementById('debtPaymentAmount')?.addEventListener('input',updateDebtPaymentRemainderUI478);
document.getElementById('debtPaymentDate')?.addEventListener('change',updateDebtPaymentRemainderUI478);

// 기존 debtPaymentForm submit보다 먼저 실행하여 부분입금 선택을 한 번만 정확히 처리합니다.
document.addEventListener('submit',event=>{
  if(event.target?.id!=='debtPaymentForm')return;
  event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
  const form=event.target;
  if(!form.reportValidity())return;
  const d=(state.debts||[]).find(row=>row.id===document.getElementById('debtPaymentDebtId')?.value);
  const amount=Math.max(0,parseMoney(document.getElementById('debtPaymentAmount')?.value||0));
  if(!d||amount<=0)return;
  const remainingBefore=debtRemaining(d);
  if(amount>remainingBefore+0.5&&d.type!=='receivable'){alert('남은 금액 이하로 입력해주세요.');return}
  if(remainingBefore<=0){alert('이미 처리된 받을 돈입니다.');return}
  const extraAmount=d.type==='receivable'?Math.max(0,amount-remainingBefore):0;
  const principalAmount=amount-extraAmount;
  const includeExtraInBudget=extraAmount>0&&document.getElementById('debtPaymentExcessMode496')?.value==='budget';
  const processedBefore=debtProcessedBefore478(d);
  const partial=d.type==='receivable'&&amount<remainingBefore-0.5;
  const mode=partial?(document.getElementById('debtPaymentRemainderMode478')?.value||'keep'):'keep';
  const left=Math.max(0,remainingBefore-amount);
  const payment={
    id:uid('dp'),
    date:document.getElementById('debtPaymentDate').value,
    amount:principalAmount,
    accountId:document.getElementById('debtPaymentAccount').value,
    memo:document.getElementById('debtPaymentMemo').value.trim(),
    ...(extraAmount>0?{overpaymentAmount496:extraAmount,overpaymentBudget496:includeExtraInBudget}:{}),
  };
  d.payments=[...(d.payments||[]),payment];

  if(partial&&mode==='budget'){
    d.waivedAmount=Number(d.waivedAmount||0)+left;
    d.budgetWriteoffAmount478=Number(d.budgetWriteoffAmount478||0)+left;
    d.budgetWriteoffDate478=payment.date;
    d.closedReason='남은 금액 내 생활비 부담';
    d.closedDate=payment.date;
  }else if(partial&&mode==='reduce'){
    const correctedTotal=processedBefore+amount;
    // 47.9: '처음 금액'은 최초 등록 당시 금액이므로 절대 덮어쓰지 않습니다.
    // 현재 받을 돈 총액(amount)만 실제 확정금액으로 조정합니다.
    if(d.originalAmount===undefined||d.originalAmount===null||!Number.isFinite(Number(d.originalAmount))){
      d.originalAmount=Number(d.amount||correctedTotal);
    }
    d.amount=correctedTotal;
    d.closedReason='받을 돈 현재 총액 수정';
    d.closedDate=payment.date;
  }else if(debtRemaining(d)>0){
    d.closedReason='';d.closedDate='';
    const filter=document.getElementById('debtStatusFilter');if(filter)filter.value='open';
  }

  state.cashflows.push({
    id:uid('flow'),
    type:d.type==='receivable'?'deposit':'withdrawal',
    date:payment.date,
    accountId:payment.accountId,
    targetAccountId:'',
    description:`${d.person} ${d.type==='receivable'?'받은 돈':'갚은 돈'}`,
    amount:principalAmount,
    majorCategoryId:'',subCategoryId:'',majorCategory:'',subCategory:'',
    memo:payment.memo,
    debtId:d.id,debtPaymentId:payment.id,
    excludeFromIncome:true,
    debtSettlementKind378:d.type==='payable'?'payable':'receivable',
    debtSettlementPerson378:d.person||'상대방'
  });
  if(extraAmount>0){
    state.cashflows.push({
      id:uid('flow'),
      type:includeExtraInBudget?'income':'deposit',
      date:payment.date,
      accountId:payment.accountId,
      targetAccountId:'',
      description:`${d.person||'상대방'} · 받을 돈 초과 입금`,
      amount:extraAmount,
      majorCategoryId:'',subCategoryId:'',
      majorCategory:includeExtraInBudget?'기타소득':'',
      subCategory:includeExtraInBudget?'초과 수령':'',
      budgetSource:'personal',
      excludeFromIncome:!includeExtraInBudget,
      memo:payment.memo,
      debtOverpayment496:true,
      debtOverpaymentBudget496:includeExtraInBudget,
      debtOverpaymentSourceDebtId496:d.id,
      debtOverpaymentSourcePaymentId496:payment.id
    });
  }
  // 47.11: 사용자 입금처리도 목적자금 실수령 내역과 반드시 같은 순간에 연결합니다.
  if(d.autoPurposeReceivable&&typeof syncPurposeDebtPaymentReceipt425==='function'){
    syncPurposeDebtPaymentReceipt425(d,payment);
  }
  closeDialog('debtPaymentModal');
  saveState();
},true);

// ─────────────────────────────────────────────────────────────
// "남은 금액을 내 생활비로 부담"은 통장에 가짜 출금을 만들지 않고 예산에만 차감합니다.
function debtBudgetWriteoffRows478(month){
  return (state.debts||[]).filter(d=>d.type==='receivable'&&Number(d.budgetWriteoffAmount478||0)>0&&(d.budgetWriteoffDate478||'').slice(0,7)===month).map(d=>({
    kind:'debtwriteoff478',id:d.id,date:d.budgetWriteoffDate478,
    title:`${d.person||'상대방'} · ${d.title||'받을 돈'} 남은 금액 본인부담`,
    amount:Number(d.budgetWriteoffAmount478||0),budgetImpact412:Number(d.budgetWriteoffAmount478||0),
    sourceId:'',sourceName:'금전거래',sourceColor:'#6b7280',
    majorId:'',subId:'',major:'금전거래',sub:'받을 돈 본인부담',memo:'통장 추가 출금 없이 내 생활비 예산에만 차감',
    raw:{budgetSource:'personal',debtBudgetWriteoff478:true,debtId:d.id}
  }));
}
const personalMonthExpenseBefore478=personalMonthExpense;
personalMonthExpense=function(month){
  return Number(personalMonthExpenseBefore478(month)||0)+debtBudgetWriteoffRows478(month).reduce((sum,row)=>sum+Number(row.amount||0),0);
};
const budgetUsageRowsBefore478=budgetUsageRows412;
budgetUsageRows412=function(month,type){
  const base=budgetUsageRowsBefore478(month,type)||[];
  if(type!=='personal')return base;
  return [...base,...debtBudgetWriteoffRows478(month)].sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
};
const budgetUsageTableBefore478=budgetUsageTable412;
budgetUsageTable412=function(rows){
  if(!rows.some(row=>row?.raw?.debtBudgetWriteoff478))return budgetUsageTableBefore478(rows);
  if(!rows.length)return '<div class="empty">조건에 맞는 사용내역이 없습니다.</div>';
  return `<div class="table-wrap budget-usage-table-412"><table><thead><tr><th>예산 반영일</th><th>결제수단</th><th>항목</th><th>예산 구분</th><th>분류</th><th>예산 반영액</th></tr></thead><tbody>${rows.map(row=>{
    const writeoff=Boolean(row?.raw?.debtBudgetWriteoff478);
    const info=writeoff?{type:'personal',label:'내 예산'}:spendingBudgetInfo278(row);
    const isCard=row.kind==='card';
    const raw=row.raw||{};
    const allocation=row.budgetAllocation414;
    const installmentMeta=isCard&&allocation?.mode==='schedule'?`예산 ${Number(allocation.scheduleIndex||0)+1}/${allocation.count}회 · ${allocation.billingMonth} 청구분`:isCard?purchaseBudgetModeLabel414(raw):'';
    const cardMeta=writeoff?'통장 추가 출금 없음':isCard?`${Number(raw.installmentMonths||1)>1?Number(raw.installmentMonths)+'개월 할부':'일시불'}${installmentMeta?' · '+installmentMeta:''}`:(raw.settled?`${raw.type==='income'?'입금':'출금'} 확인 ${raw.settledDate||raw.date||''}`:'');
    const impact=Number(row.budgetImpact412||0);
    const original=Number(row.amount||0);
    const editor=isCard?'purchase':'cashflow';
    const attrs=writeoff?'':`class="editable-row-277" tabindex="0" role="button" onclick='openDetailEditor277(${JSON.stringify(editor)},${JSON.stringify(row.id)})'`;
    return `<tr ${attrs}><td data-label="예산 반영일">${esc(row.date||'')}</td><td data-label="결제수단"><span class="badge ${isCard?'card':'transfer'}" style="border-left:4px solid ${row.sourceColor}">${esc(row.sourceName||'')}</span>${cardMeta?`<div class="all-source-meta-380">${esc(cardMeta)}</div>`:''}</td><td data-label="항목"><b>${esc(row.title||'')}</b>${row.memo?`<div class="spending-meta-275">${esc(row.memo)}</div>`:''}</td><td data-label="예산 구분"><span class="budget-source-badge-278 ${info.type}">${esc(info.label)}</span></td><td data-label="분류">${esc(categoryDisplay(row.major,row.sub,row.majorId))}</td><td data-label="예산 반영액" class="amount all-flow-negative-310">-${won(impact)}${!writeoff&&original!==impact?`<div class="budget-usage-impact-412">구매 총액 ${won(original)}</div>`:''}</td></tr>`;
  }).join('')}</tbody></table></div>`;
};

// 47.8 최종 버전 표기
function forceVersion478(){
  document.title='가계부 52차';
  document.querySelectorAll('.version-pill').forEach(el=>el.textContent='52차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const p=box.querySelector('p'),b=box.querySelector('.badge');
    if(p)p.innerHTML="<b>가계부 52차</b>가 적용되어 있습니다. Firebase 저장 대기열과 상태표시를 하나로 통일하고, 받은 돈 부분입금에서 ‘처음 금액’은 보존한 채 현재 받을 돈 총액만 조정할 수 있습니다.";
    if(b)b.textContent='현재 버전 52차';
  }
}
if(typeof buildBackup27==='function'){
  const buildBackupBefore478=buildBackup27;
  buildBackup27=function(scope='all'){
    const data=buildBackupBefore478(scope);if(data&&typeof data==='object')data.backupVersion='47.16';return data;
  };
}
forceVersion478();
window.addEventListener('load',()=>setTimeout(()=>{forceVersion478();ensureDebtPaymentRemainderUI478()},0));
[300,1000,2500,6000,12000].forEach(delay=>setTimeout(forceVersion478,delay));
;

/* ---- [157] v4710-purpose-debt-integrity-fix ---- */
// ===== 47.16차: 목적자금 자동 받을 돈 원금/입금 연결 무결성 =====
let repairingPurposeDebt4710=false;
function repairPurposeDebtIntegrity4710(){
  if(repairingPurposeDebt4710)return false;
  repairingPurposeDebt4710=true;
  let changed=false;
  const affected=new Set();
  try{
    (state.debts||[]).filter(d=>d?.autoPurposeReceivable).forEach(debt=>{
      (debt.payments||[]).forEach(payment=>{
        const receipt=typeof purposeDebtReceiptByPayment425==='function'?purposeDebtReceiptByPayment425(payment.id):null;
        const mismatch=!receipt||Number(receipt.amount||0)!==Number(payment.amount||0)||String(receipt.date||'')!==String(payment.date||'');
        if(mismatch){
          affected.add(debt.id);
          if(typeof syncPurposeDebtPaymentReceipt425==='function')syncPurposeDebtPaymentReceipt425(debt,payment);
          changed=true;
        }
      });
    });
    if(changed&&typeof syncAllPurposeReceivables290==='function')syncAllPurposeReceivables290();
    // 47.8~47.9에서 연결 수령액이 갱신되지 않아 처음 금액까지 줄어든 건은
    // 재계산된 현재 총액을 이용해 한 번 복구합니다. 정상건은 건드리지 않습니다.
    affected.forEach(id=>{
      const debt=(state.debts||[]).find(row=>row.id===id);
      if(!debt)return;
      const now=Number(debt.amount||0),first=Number(debt.originalAmount||0);
      if(now>first+0.5){debt.originalAmount=now;changed=true;}
      if(typeof debtRemaining==='function'&&debtRemaining(debt)>0){
        debt.closedReason='';debt.closedDate='';
      }
    });
    return changed;
  }finally{repairingPurposeDebt4710=false;}
}

// 목적자금 자동 받을 돈은 총액이 지출/실수령으로 자동 산출되므로 '총액만 줄여 완료'는 회계상 다시 살아납니다.
// 이 경우에는 남은 금액 유지 또는 내 생활비 부담만 보여줍니다. 직접 등록 받을 돈에는 총액 수정 옵션을 그대로 둡니다.
const updateDebtPaymentRemainderUIBefore4710=updateDebtPaymentRemainderUI478;
updateDebtPaymentRemainderUI478=function(){
  updateDebtPaymentRemainderUIBefore4710();
  const debt=(state.debts||[]).find(row=>row.id===document.getElementById('debtPaymentDebtId')?.value);
  const select=document.getElementById('debtPaymentRemainderMode478');
  if(!select)return;
  const reduce=[...select.options].find(opt=>opt.value==='reduce');
  if(reduce)reduce.hidden=Boolean(debt?.autoPurposeReceivable);
  if(debt?.autoPurposeReceivable&&select.value==='reduce'){select.value='keep';updateDebtPaymentRemainderUIBefore4710();}
};

// 현재 화면 자료와 클라우드에서 새로 적용되는 자료 모두 한 번씩 복구합니다.
try{
  if(repairPurposeDebtIntegrity4710()){
    try{safeStateLocalWrite476()}catch(_){ }
    setTimeout(()=>{try{saveState()}catch(error){console.warn('47.11 자동 받을 돈 복구 저장 실패',error)}},0);
  }
}catch(error){console.warn('47.11 자동 받을 돈 초기 복구 실패',error)}

if(typeof applyCloudMaster458==='function'){
  const applyCloudMasterBefore4710=applyCloudMaster458;
  applyCloudMaster458=function(...args){
    const result=applyCloudMasterBefore4710.apply(this,args);
    try{
      if(result&&repairPurposeDebtIntegrity4710()){
        try{safeStateLocalWrite476()}catch(_){ }
        setTimeout(()=>{try{saveState()}catch(error){console.warn('47.11 클라우드 자동 받을 돈 복구 저장 실패',error)}},0);
      }
    }catch(error){console.warn('47.11 클라우드 자동 받을 돈 복구 실패',error)}
    return result;
  };
}

function forceVersion4710(){
  document.title='가계부 52차';
  document.querySelectorAll('.version-pill').forEach(el=>el.textContent='52차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const p=box.querySelector('p'),b=box.querySelector('.badge');
    if(p)p.innerHTML='<b>가계부 52차</b>가 적용되어 있습니다. 목적자금 자동 받을 돈의 처음 금액을 보존하고, All에서 입금액을 수정하면 연결된 실수령액과 남은 받을 돈을 함께 재계산합니다.';
    if(b)b.textContent='현재 버전 52차';
  }
}
if(typeof buildBackup27==='function'){
  const buildBackupBefore4710=buildBackup27;
  buildBackup27=function(scope='all'){
    const data=buildBackupBefore4710(scope);
    if(data&&typeof data==='object')data.backupVersion='47.16';
    return data;
  };
}
forceVersion4710();
window.addEventListener('load',()=>setTimeout(forceVersion4710,0));
[500,1200,2500,5000].forEach(delay=>setTimeout(forceVersion4710,delay));
;

/* ---- [158] v4711-purpose-receivable-final-fix ---- */
// ===== 47.16차: 목적자금 자동 받을 돈 원금 불변 + 기존 데이트비 자료 복구 =====
// 자동 목적자금 받을 돈은 입금액을 수정해도 총 받을 돈(original/amount)이 줄어들면 안 됩니다.
// amount = 현재까지 확정된 총 받을 돈, payments = 실제 받은 돈, waivedAmount = 받지 않고 종료한 돈.
(function(){
  function num4711(v){ const n=Number(v); return Number.isFinite(n)?n:0; }
  function paymentTotal4711(d){ return (d?.payments||[]).reduce((s,p)=>s+num4711(p.amount),0); }
  function latestPayment4711(d){
    return [...(d?.payments||[])].sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.id||'').localeCompare(String(b.id||''))).at(-1)||null;
  }
  function syncLinkedPaymentAmount4711(debt,payment){
    if(!debt||!payment)return;
    (state.cashflows||[]).forEach(flow=>{
      if(flow.debtId===debt.id&&flow.debtPaymentId===payment.id){
        flow.amount=num4711(payment.amount);
        if(payment.date)flow.date=payment.date;
        if(payment.accountId)flow.accountId=payment.accountId;
      }
    });
    if(typeof syncPurposeDebtPaymentReceipt425==='function'&&debt.autoPurposeReceivable){
      syncPurposeDebtPaymentReceipt425(debt,payment);
    }
  }

  // 47.10의 '처음 금액을 현재 잘못된 값 그대로 고정' 동작을 교정합니다.
  if(typeof syncPurposeReceivable290==='function'){
    const syncPurposeReceivableBefore4711=syncPurposeReceivable290;
    syncPurposeReceivable290=function(fundId,month){
      const before=typeof purposeAutoDebt290==='function'?purposeAutoDebt290(fundId,month):null;
      const maxBefore=Math.max(num4711(before?.originalAmount),num4711(before?.amount));
      const result=syncPurposeReceivableBefore4711(fundId,month);
      const debt=typeof purposeAutoDebt290==='function'?purposeAutoDebt290(fundId,month):null;
      if(debt?.autoPurposeReceivable){
        // 입금액을 줄여도 총 받을 돈은 줄지 않고, 새 사용으로 총액이 커지면 처음 금액도 그 총액까지 올라갑니다.
        const fixedOriginal=Math.max(maxBefore,num4711(debt.originalAmount),num4711(debt.amount));
        debt.originalAmount=fixedOriginal;
        if(num4711(debt.amount)<fixedOriginal && paymentTotal4711(debt)+num4711(debt.waivedAmount)<=fixedOriginal+0.5){
          debt.amount=fixedOriginal;
        }
      }
      return result;
    };
    if(typeof syncAllPurposeReceivables282==='function')syncAllPurposeReceivables282=function(){return syncAllPurposeReceivables290()};
  }

  function repairAutoPurposeOriginals4711(){
    let changed=false;
    (state.debts||[]).forEach(debt=>{
      if(!debt?.autoPurposeReceivable)return;
      const total=Math.max(num4711(debt.amount),num4711(debt.originalAmount));
      if(num4711(debt.originalAmount)!==total){debt.originalAmount=total;changed=true;}
      if(num4711(debt.amount)<total && paymentTotal4711(debt)+num4711(debt.waivedAmount)<=total+0.5){debt.amount=total;changed=true;}
      if(typeof debtRemaining==='function'&&debtRemaining(debt)>0&&debt.closedReason){debt.closedReason='';debt.closedDate='';changed=true;}
    });
    return changed;
  }

  // 사용자가 알려준 2026-08 데이트비 건은 47.8~47.10에서 테스트하며 값이 훼손된 상태라
  // 정확한 확정값으로 한 번 복구합니다. 이미 이 값이면 아무것도 바꾸지 않습니다.
  function repairKnownDateDebt4711(){
    state.repairFlags4711=state.repairFlags4711&&typeof state.repairFlags4711==='object'?state.repairFlags4711:{};
    if(state.repairFlags4711.dateDebt202608Done)return false;
    const targetTotal=173529, targetReceived=156487, targetWriteoff=17042;
    const debt=(state.debts||[]).find(d=>{
      if(!d?.autoPurposeReceivable)return false;
      const fund=typeof purposeFundById==='function'?purposeFundById(d.purposeFundId):null;
      const title=String(d.title||'');
      const fundName=String(fund?.name||'');
      return d.purposeMonth==='2026-08' && (title.includes('데이트비')||fundName.includes('데이트비'));
    });
    if(!debt)return false;
    if(!(debt.payments||[]).length)return false;
    let changed=false;
    if(num4711(debt.amount)!==targetTotal){debt.amount=targetTotal;changed=true;}
    if(num4711(debt.originalAmount)!==targetTotal){debt.originalAmount=targetTotal;changed=true;}

    const payments=debt.payments||[];
    if(payments.length){
      const sorted=[...payments].sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.id||'').localeCompare(String(b.id||'')));
      const last=sorted[sorted.length-1];
      const other=sorted.slice(0,-1).reduce((s,p)=>s+num4711(p.amount),0);
      const desiredLast=Math.max(0,targetReceived-other);
      if(num4711(last.amount)!==desiredLast){last.amount=desiredLast;changed=true;}
      syncLinkedPaymentAmount4711(debt,last);
      // 다른 결제도 연결 금액이 맞는지 동기화
      sorted.slice(0,-1).forEach(p=>syncLinkedPaymentAmount4711(debt,p));
    }

    // 실제 받은 돈 합계가 목표액보다 작은데 결제내역이 아예 없으면 임의 생성하지 않습니다.
    // 현재 사용자가 이미 입금처리한 건만 안전하게 보정합니다.
    const actual=paymentTotal4711(debt);
    if(payments.length && Math.abs(actual-targetReceived)<=0.5){
      if(num4711(debt.waivedAmount)!==targetWriteoff){debt.waivedAmount=targetWriteoff;changed=true;}
      if(num4711(debt.budgetWriteoffAmount478)!==targetWriteoff){debt.budgetWriteoffAmount478=targetWriteoff;changed=true;}
      const p=latestPayment4711(debt);
      const d=p?.date||debt.budgetWriteoffDate478||debt.closedDate||today();
      if(debt.budgetWriteoffDate478!==d){debt.budgetWriteoffDate478=d;changed=true;}
      if(debt.closedReason!=='남은 금액 내 생활비 부담'){debt.closedReason='남은 금액 내 생활비 부담';changed=true;}
      if(debt.closedDate!==d){debt.closedDate=d;changed=true;}
      state.repairFlags4711.dateDebt202608Done=true;
      changed=true;
    }
    return changed;
  }

  // ALL에서 이미 받은 입금액을 줄였을 때, 완료건이라면 남는 금액을 즉시 진행중으로 되돌리는 기본 원칙을 보강합니다.
  // 이후 사용자가 금전거래의 '남은 금액 내 생활비 부담'을 선택하면 완료 + 생활비 사용으로 처리됩니다.
  function normalizeReceivableStatus4711(){
    let changed=false;
    (state.debts||[]).forEach(d=>{
      if(d?.type!=='receivable')return;
      const rem=typeof debtRemaining==='function'?debtRemaining(d):Math.max(0,num4711(d.amount)-paymentTotal4711(d)-num4711(d.waivedAmount));
      if(rem>0.5 && (d.closedReason||d.closedDate)){
        d.closedReason='';d.closedDate='';changed=true;
      }
    });
    return changed;
  }

  function runRepair4711(){
    let changed=false;
    try{ if(typeof syncAllPurposeReceivables290==='function')syncAllPurposeReceivables290(); }catch(e){console.warn('47.11 목적자금 재계산 실패',e)}
    try{ if(repairAutoPurposeOriginals4711())changed=true; }catch(e){console.warn('47.11 원금 복구 실패',e)}
    try{ if(repairKnownDateDebt4711())changed=true; }catch(e){console.warn('47.11 데이트비 복구 실패',e)}
    try{ if(normalizeReceivableStatus4711())changed=true; }catch(e){console.warn('47.11 진행중 상태 복구 실패',e)}
    return changed;
  }

  function persistRepair4711(){
    if(!runRepair4711())return false;
    try{ if(typeof safeStateLocalWrite476==='function')safeStateLocalWrite476(); }catch(_){ }
    setTimeout(()=>{ try{ saveState(); }catch(e){console.warn('47.11 복구 저장 실패',e)} },0);
    return true;
  }

  try{persistRepair4711();}catch(e){console.warn('47.11 초기 복구 실패',e)}

  if(typeof applyCloudMaster458==='function'){
    const applyCloudMasterBefore4711=applyCloudMaster458;
    applyCloudMaster458=function(...args){
      const result=applyCloudMasterBefore4711.apply(this,args);
      if(result){
        try{persistRepair4711();}catch(e){console.warn('47.11 클라우드 복구 실패',e)}
      }
      return result;
    };
  }

  function forceVersion4711(){
    document.title='가계부 52차';
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent='52차');
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){
      const p=box.querySelector('p'),b=box.querySelector('.badge');
      if(p)p.innerHTML='<b>가계부 52차</b>가 적용되어 있습니다. 목적자금 자동 받을 돈의 총 받을 돈은 입금액 수정으로 줄어들지 않으며, 2026-08 데이트비 오류값을 원금 173,529원·실수령 156,487원·생활비 부담 17,042원으로 복구합니다.';
      if(b)b.textContent='현재 버전 52차';
    }
  }
  if(typeof buildBackup27==='function'){
    const buildBackupBefore4711=buildBackup27;
    buildBackup27=function(scope='all'){
      const data=buildBackupBefore4711(scope);
      if(data&&typeof data==='object')data.backupVersion='47.16';
      return data;
    };
  }
  forceVersion4711();
  window.addEventListener('load',()=>setTimeout(forceVersion4711,0));
  [300,900,1800,3500,7000,12000].forEach(delay=>setTimeout(forceVersion4711,delay));
})();
;

/* ---- [159] v4711-duplicate-purpose-debt-delete-hotfix ---- */
// ===== 47.16차 수정본: 중복으로 남은 목적자금 자동 받을 돈만 삭제 허용 =====
// 같은 목적자금/같은 월의 자동 받을 돈이 2개 이상 존재하고,
// 선택한 항목에 실제 입금/상환 처리나 0원 완료가 전혀 없는 경우에만
// 기존 삭제 버튼으로 그 중복 항목을 제거합니다. 그 외 삭제 동작은 47.11 그대로 유지합니다.
(function(){
  if(typeof deleteDebt!=='function')return;
  const deleteDebtBefore4711DuplicateHotfix=deleteDebt;

  deleteDebt=function(id){
    const debt=(state.debts||[]).find(item=>item.id===id);
    if(!debt?.autoPurposeReceivable){
      return deleteDebtBefore4711DuplicateHotfix(id);
    }

    const siblings=(state.debts||[]).filter(item=>
      item.id!==debt.id&&
      item.autoPurposeReceivable&&
      item.purposeFundId===debt.purposeFundId&&
      item.purposeMonth===debt.purposeMonth
    );
    const processed=(debt.payments||[]).reduce((sum,p)=>sum+Number(p.amount||0),0);
    const waived=Number(debt.waivedAmount||0);
    const budgetWriteoff=Number(debt.budgetWriteoffAmount478||0);

    // 47.11에서 생긴 것처럼 같은 월/목적자금에 중복된 미처리 자동 받을 돈만 예외 삭제.
    if(siblings.length>0&&processed===0&&waived===0&&budgetWriteoff===0){
      if(!confirm('중복으로 남은 이 자동 받을 돈을 삭제할까요?'))return;
      state.debts=(state.debts||[]).filter(item=>item.id!==id);

      // 삭제 직후 화면에서도 바로 사라지게 합니다.
      try{ if(typeof renderDebts==='function')renderDebts(); }catch(_){ }
      try{ saveState(); }catch(error){ console.warn('47.11 중복 자동 받을 돈 삭제 저장 실패',error); }
      return;
    }

    return deleteDebtBefore4711DuplicateHotfix(id);
  };
})();
;

/* ---- [160] v4712-firebase-save-queue-stability-fix ---- */
(function(){
  // 47.11까지는 같은 state인데도 saveState가 여러 번 호출되면 localEditSerial이 계속 증가했고,
  // isSyncDirty 플래그까지 남아 있으면 실제 변경이 없어도 저장 루프가 반복될 수 있었습니다.
  // 47.16에서는 state hash가 실제로 달라졌을 때만 새 저장을 예약하고,
  // 저장 중 추가 변경은 하나의 Promise 대기열에서 순서대로 처리합니다.
  let savePromise4712=null;
  let saveTimer4712=null;
  let desiredHash4712='';
  let lastFailureAt4712=0;

  function cloneClean4712(value){
    // Firestore가 undefined 때문에 전체 저장을 거절하지 않도록 JSON state만 안전하게 정리합니다.
    try{return JSON.parse(JSON.stringify(value))}catch(_){return typeof clone475==='function'?clone475(value):value}
  }
  function currentHash4712(){
    try{return stateHash421(normalizeState(cloneClean4712(state)))}catch(_){
      try{return stateHash421(cloneClean4712(state))}catch(__){return ''}
    }
  }
  function cloudBaseHashNow4712(){
    try{return String(cloudBaseHash475||'')}catch(_){return ''}
  }
  function resetLegacyPending4712(){
    try{clearTimeout(cloudSaveTimer)}catch(_){ }
    try{cloudSavePending460=false}catch(_){ }
  }
  function isTransient4712(error){
    const code=String(error?.code||'').toLowerCase();
    const msg=String(error?.message||'').toLowerCase();
    return ['aborted','unavailable','deadline-exceeded','cancelled','network-request-failed'].some(x=>code.includes(x)||msg.includes(x));
  }
  function sleep4712(ms){return new Promise(resolve=>setTimeout(resolve,ms))}

  resetLegacyPending4712();

  const commitBefore4712=commitLocalChanges475;
  commitLocalChanges475=async function(localSnapshot,serialAtStart,options={}){
    const cleaned=cloneClean4712(localSnapshot);
    let lastError=null;
    for(let attempt=1;attempt<=3;attempt++){
      try{
        return await commitBefore4712(cleaned,serialAtStart,options);
      }catch(error){
        lastError=error;
        if(!isTransient4712(error)||attempt===3)throw error;
        await sleep4712(250*attempt);
      }
    }
    throw lastError||new Error('Firebase 저장에 실패했습니다.');
  };

  flushCloud475=async function(){
    if(savePromise4712){
      saveLoopRequested475=true;
      return savePromise4712;
    }
    if(!currentFirebaseUser||!firebaseDb||!navigator.onLine||!cloudMasterReady458)return;

    // Defer execution until the shared Promise has been assigned. A no-op
    // save used to finish synchronously and leave an already-resolved Promise
    // in the queue forever, preventing subsequent edits from being saved.
    if(saveTimer4712!==null){clearTimeout(saveTimer4712);saveTimer4712=null;}
    clearTimeout(saveTimer475);saveTimer475=null;
    savePromise4712=Promise.resolve().then(async()=>{
      saveLoopRunning475=true;
      resetLegacyPending4712();
      try{
        let rounds=0;
        while(true){
          if(++rounds>25)throw new Error('저장 대기 중인 변경사항이 있습니다. 최신자료 저장으로 다시 확인해주세요.');
          saveLoopRequested475=false;
          const nowHash=currentHash4712();
          const baseHash=cloudBaseHashNow4712();

          // dirty 플래그만 남고 실제 state는 이미 Firebase 기준본과 같으면 추가 저장하지 않습니다.
          if(nowHash&&baseHash&&nowHash===baseHash){
            savedEditSerial475=Math.max(savedEditSerial475,localEditSerial475);
            try{clearSyncDirty421()}catch(_){ }
            desiredHash4712=nowHash;
            break;
          }

          const serial=localEditSerial475;
          if(serial<=savedEditSerial475&&!isSyncDirty421())break;

          const snapshot=cloneClean4712(state);
          const hashAtStart=nowHash;
          setCloudStatus('syncing','클라우드 저장 중',currentFirebaseUser.email||'');
          await commitLocalChanges475(snapshot,serial,{reason:'자동 저장'});
          desiredHash4712=cloudBaseHashNow4712()||hashAtStart;

          const hashAfter=currentHash4712();
          const baseAfter=cloudBaseHashNow4712();
          if(hashAfter&&baseAfter&&hashAfter===baseAfter){
            savedEditSerial475=Math.max(savedEditSerial475,localEditSerial475);
            try{clearSyncDirty421()}catch(_){ }
          }

          // 저장 중 실제로 다른 값이 바뀐 경우에만 한 번 더 저장합니다.
          if(saveLoopRequested475||localEditSerial475>savedEditSerial475||isSyncDirty421()){
            const latestHash=hashAfter;
            if(latestHash&&baseAfter&&latestHash===baseAfter){
              savedEditSerial475=Math.max(savedEditSerial475,localEditSerial475);
              try{clearSyncDirty421()}catch(_){ }
              break;
            }
            setCloudStatus('syncing','추가 변경사항 저장 중',currentFirebaseUser.email||'');
            continue;
          }
          break;
        }
        resetLegacyPending4712();
      }catch(error){
        console.error('47.16 클라우드 저장 오류',error);
        try{markSyncDirty421()}catch(_){ }
        resetLegacyPending4712();
        lastFailureAt4712=Date.now();
        const detail=String(error?.message||'Firebase 저장을 확인해주세요.');
        setCloudStatus('','자동 저장 실패',detail);
        throw error;
      }finally{
        saveLoopRunning475=false;
        resetLegacyPending4712();
      }
    }).finally(()=>{savePromise4712=null;});
    return savePromise4712;
  };

  scheduleCloudSave=function(){
    try{safeStateLocalWrite476()}catch(_){ }
    if(cloudApplying)return;
    try{lastSaveRequestAt461=Date.now()}catch(_){ }
    resetLegacyPending4712();
    // 48.45: no full-state normalization/hash in the input event. Record dirty
    // immediately so a remote snapshot cannot replace an uncommitted edit.
    localEditSerial475+=1;
    try{markSyncDirty421()}catch(_){ }
    if(!currentFirebaseUser||!firebaseDb)return;
    if(!navigator.onLine||!cloudMasterReady458){
      setCloudStatus('','클라우드 연결 대기','연결되면 Firebase 최신자료와 병합해 저장합니다.');
      return;
    }
    if(savePromise4712){saveLoopRequested475=true;return;}
    // One pending timer is sufficient; the flush takes the latest state and
    // still verifies its normalized hash against the confirmed server base.
    if(saveTimer4712!==null)return;
    clearTimeout(saveTimer475);
    setCloudStatus('syncing','클라우드 저장 대기',currentFirebaseUser.email||'');
    saveTimer4712=setTimeout(()=>{
      saveTimer4712=null;
      flushCloud475().catch(()=>{});
    },180);
  };

  // 최신자료 저장 버튼은 실제 저장 Promise가 끝날 때까지 기다립니다.
  saveLatestData412=async function(){
    const button=document.getElementById('saveLatestButton412');
    const original=button?.textContent||'최신자료 저장';
    try{
      if(button){button.disabled=true;button.textContent='저장 중…'}
      try{safeStateLocalWrite476()}catch(_){ }
      if(currentFirebaseUser&&firebaseDb){
        const before=currentHash4712();
        const base=cloudBaseHashNow4712();
        if(!before||!base||before!==base){
          desiredHash4712='';
          scheduleCloudSave();
          if(saveTimer4712){clearTimeout(saveTimer4712);saveTimer4712=null;}
          await flushCloud475();
        }
        const snap=await serverSnapshot475();
        if(!snap?.exists||!snap.data()?.state)throw new Error('Firebase 저장값을 다시 확인하지 못했습니다.');
        const serverState=normalizeState(snap.data().state);
        const serverHash=stateHash421(serverState);
        const localHash=currentHash4712();
        if(serverHash!==localHash){
          // 다른 기기의 unrelated 최신 변경이 병합된 경우 서버본을 최종 기준으로 반영합니다.
          applyServer475(snap.data(),'최신자료 저장 후 Firebase 검증');
        }else{
          setCloudBase475(snap.data());
          try{clearSyncDirty421()}catch(_){ }
        }
        setCloudStatus('online','클라우드 저장 완료',currentFirebaseUser.email||'');
        if(button)button.textContent='저장 완료';
      }else{
        if(!safeStateLocalWrite476())throw new Error('브라우저 저장공간이 부족합니다. 로그인 후 Firebase 저장을 사용해주세요.');
        if(button)button.textContent='기기 저장 완료';
      }
    }catch(error){
      console.error('47.16 최신자료 저장 실패',error);
      setCloudStatus('','자동 저장 실패',error.message||'Firebase 저장을 확인해주세요.');
      if(button)button.textContent='저장 실패';
      alert('최신자료 저장 실패: '+(error.message||'알 수 없는 오류'));
    }finally{
      setTimeout(()=>{if(button){button.disabled=false;button.textContent=original}},1200);
    }
  };

  // 상단 상태판정에서도 구버전 pending 플래그를 더 이상 사용하지 않습니다.
  if(typeof cloudPending461==='function'){
    cloudPending461=function(kind='',title=''){
      try{
        if(!currentFirebaseUser)return false;
        return Boolean(
          kind==='syncing'||
          /저장 중|동기화 중|저장 대기|추가 변경사항/.test(String(title||''))||
          saveLoopRunning475||Boolean(savePromise4712)||saveTimer4712!==null||Boolean(cloudMasterWriting458)||Boolean(cloudWriteInFlight421)||localEditSerial475>savedEditSerial475||isSyncDirty421()
        );
      }catch(_){return kind==='syncing'}
    };
  }

  function forceVersion4712(){
    document.title='가계부 52차';
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent='52차');
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){
      const p=box.querySelector('p'),b=box.querySelector('.badge');
      if(p)p.innerHTML='<b>가계부 52차</b>가 적용되어 있습니다. 동일한 자료의 중복 저장 요청을 제거하고 Firebase 저장 대기열을 하나로 통합해 저장 중 고착·연속 저장 실패를 방지합니다.';
      if(b)b.textContent='현재 버전 52차';
    }
  }
  if(typeof buildBackup27==='function'){
    const buildBackupBefore4712=buildBackup27;
    buildBackup27=function(scope='all'){
      const data=buildBackupBefore4712(scope);
      if(data&&typeof data==='object')data.backupVersion='47.16';
      return data;
    };
  }
  forceVersion4712();
  window.addEventListener('load',()=>setTimeout(()=>{
    resetLegacyPending4712();
    desiredHash4712=cloudBaseHashNow4712()||currentHash4712();
    forceVersion4712();
    if(currentFirebaseUser&&cloudMasterReady458){
      const h=currentHash4712(),b=cloudBaseHashNow4712();
      if(h&&b&&h===b){
        savedEditSerial475=Math.max(savedEditSerial475,localEditSerial475);
        try{clearSyncDirty421()}catch(_){ }
        setCloudStatus('online','클라우드 저장 완료',currentFirebaseUser.email||'');
      }
    }
  },250));
  [500,1500,4000,9000,21000].forEach(ms=>setTimeout(forceVersion4712,ms));
})();
;

/* ---- [161] v4716-loan-repayment-script ---- */
(()=>{
  const VERSION4716='52';

  function loanById4716(id){
    return (state.loans||[]).find(item=>item.id===id);
  }

  function isLoanRepayment4716(flow){
    return Boolean(flow&&(flow.loanRepayment4716===true||flow.loanRepayment===true)&&flow.loanId);
  }

  function repaymentFlows4716(loanId){
    return (state.cashflows||[])
      .filter(flow=>isLoanRepayment4716(flow)&&flow.loanId===loanId)
      .sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  }

  // withdrawal 정규화 과정에서도 대출 연결정보를 그대로 보존합니다.
  if(typeof normalizeMovement354==='function'){
    const normalizeMovementBefore4716=normalizeMovement354;
    normalizeMovement354=function(flow={}){
      const normalized=normalizeMovementBefore4716(flow);
      if(flow?.counterpartyType==='loan'||flow?.loanRepayment4716===true||flow?.loanRepayment===true){
        return {
          ...normalized,
          counterpartyType:'loan',
          counterpartyAccountId:'',
          investmentId:'',
          investmentType:'',
          loanRepayment4716:true,
          loanRepayment:true,
          loanId:flow.loanId||normalized.loanId||'',
          loanPrincipalAmount4716:Number(flow.loanPrincipalAmount4716??flow.amount??normalized.amount??0),
          loanBalanceBefore4716:Number(flow.loanBalanceBefore4716??normalized.loanBalanceBefore4716??0),
          loanBalanceAfter4716:Number(flow.loanBalanceAfter4716??normalized.loanBalanceAfter4716??0)
        };
      }
      return normalized;
    };
  }

  // 거래 상대명은 현금계좌가 아니라 실제 대출명으로 표시합니다.
  if(typeof movementCounterpartyName354==='function'){
    const movementCounterpartyNameBefore4716=movementCounterpartyName354;
    movementCounterpartyName354=function(flow){
      if(isLoanRepayment4716(flow)||flow?.counterpartyType==='loan'){
        return loanById4716(flow.loanId)?.name||flow.loanName4716||'삭제된 대출';
      }
      return movementCounterpartyNameBefore4716(flow);
    };
  }

  function populateRepaymentAccounts4716(selected=''){
    const select=document.getElementById('loanRepaymentAccount4716');
    if(!select)return;
    const accounts=(state.accounts||[])
      .filter(account=>account.accountType!=='cash')
      .sort((a,b)=>(a.name||'').localeCompare(b.name||'','ko'));
    select.innerHTML='<option value="">출금통장 선택</option>'+accounts.map(account=>
      `<option value="${esc(account.id)}">${esc(account.name)}${account.bank?` · ${esc(account.bank)}`:''}</option>`
    ).join('');
    select.value=selected||'';
  }

  function repaymentContext4716(){
    const loanId=document.getElementById('loanRepaymentLoanId4716')?.value||'';
    const flowId=document.getElementById('loanRepaymentFlowId4716')?.value||'';
    const loan=loanById4716(loanId);
    const flow=flowId?(state.cashflows||[]).find(item=>item.id===flowId):null;
    const oldAmount=isLoanRepayment4716(flow)?Number(flow.amount||0):0;
    const currentBalance=Math.max(0,Number(loan?.balance||0));
    const beforeBalance=currentBalance+oldAmount;
    return {loan,flow,oldAmount,currentBalance,beforeBalance};
  }

  function updateRepaymentPreview4716(){
    const preview=document.getElementById('loanRepaymentPreview4716');
    if(!preview)return;
    const {loan,flow,currentBalance,beforeBalance}=repaymentContext4716();
    if(!loan){preview.innerHTML='대출 정보를 찾지 못했습니다.';return}
    const amount=Math.max(0,parseMoney(document.getElementById('loanRepaymentAmount4716')?.value||0));
    const after=Math.max(0,beforeBalance-amount);
    preview.innerHTML=flow
      ?`현재 대출잔액 <b>${won(currentBalance)}</b> → 수정 후 예상잔액 <b class="loan-repayment-balance4716">${won(after)}</b>`+
        `<div class="loan-repayment-note4716">기존 상환액을 취소한 뒤 새 금액으로 다시 반영한 결과입니다. 생활비에는 포함되지 않습니다.</div>`
      :`상환 전 대출잔액 <b>${won(currentBalance)}</b> → 상환 후 예상잔액 <b class="loan-repayment-balance4716">${won(after)}</b>`+
        `<div class="loan-repayment-note4716">원금 상환은 생활비 지출에 포함되지 않고, 선택한 통장 잔액과 대출잔액만 각각 줄어듭니다.</div>`;
  }

  window.openLoanRepayment4716=function(loanId,flowId=''){
    const loan=loanById4716(loanId);
    if(!loan){alert('대출 정보를 찾지 못했습니다.');return}
    if(!state.accounts?.length){alert('출금할 통장을 먼저 등록해주세요.');return}

    const flow=flowId?(state.cashflows||[]).find(item=>item.id===flowId):null;
    if(flowId&&!isLoanRepayment4716(flow)){alert('원금 상환 내역을 찾지 못했습니다.');return}

    const form=document.getElementById('loanRepaymentForm4716');
    form?.reset();
    document.getElementById('loanRepaymentLoanId4716').value=loan.id;
    document.getElementById('loanRepaymentFlowId4716').value=flow?.id||'';
    document.getElementById('loanRepaymentLoanName4716').value=loan.name||'일반대출';
    document.getElementById('loanRepaymentDate4716').value=flow?.date||today();
    populateRepaymentAccounts4716(flow?.accountId||'');
    document.getElementById('loanRepaymentAmount4716').value=flow?Number(flow.amount||0).toLocaleString('ko-KR'):'';
    document.getElementById('loanRepaymentMemo4716').value=flow?.memo||'';
    document.getElementById('loanRepaymentTitle4716').textContent=flow?'대출 원금 상환 수정':'대출 원금 상환';
    installMoneyInputs();
    updateRepaymentPreview4716();
    openDialog('loanRepaymentModal4716');
  };

  document.getElementById('loanRepaymentAmount4716')?.addEventListener('input',updateRepaymentPreview4716);

  document.getElementById('loanRepaymentForm4716')?.addEventListener('submit',event=>{
    event.preventDefault();
    if(!event.currentTarget.reportValidity())return;

    const loanId=document.getElementById('loanRepaymentLoanId4716').value;
    const flowId=document.getElementById('loanRepaymentFlowId4716').value;
    const loan=loanById4716(loanId);
    if(!loan){alert('대출 정보를 찾지 못했습니다.');return}

    const oldFlow=flowId?(state.cashflows||[]).find(item=>item.id===flowId):null;
    const oldAmount=isLoanRepayment4716(oldFlow)?Number(oldFlow.amount||0):0;
    const beforeBalance=Math.max(0,Number(loan.balance||0)+oldAmount);
    const amount=Math.max(0,parseMoney(document.getElementById('loanRepaymentAmount4716').value));
    const accountId=document.getElementById('loanRepaymentAccount4716').value;
    const date=document.getElementById('loanRepaymentDate4716').value;
    const memo=document.getElementById('loanRepaymentMemo4716').value.trim();

    if(!amount){alert('원금 상환액을 입력해주세요.');return}
    if(!date){alert('상환일을 입력해주세요.');return}
    if(date>today()){alert('아직 상환하지 않은 미래 날짜는 원금 상환으로 처리할 수 없습니다. 실제 상환 후 입력해주세요.');return}
    if(amount>beforeBalance){
      alert(`현재 상환 가능한 원금은 ${won(beforeBalance)}입니다.`);
      return;
    }
    if(!accountId||!accountById(accountId)){alert('출금통장을 선택해주세요.');return}

    const afterBalance=Math.max(0,beforeBalance-amount);
    const row={
      ...(oldFlow||{}),
      id:oldFlow?.id||uid('flow'),
      type:'withdrawal',
      date,
      accountId,
      targetAccountId:'',
      description:`대출원금상환_${loan.name}`,
      amount,
      majorCategory:'',
      subCategory:'',
      majorCategoryId:'',
      subCategoryId:'',
      budgetSource:'personal',
      excludeFromIncome:true,
      counterpartyType:'loan',
      counterpartyAccountId:'',
      investmentId:'',
      investmentType:'',
      memo,
      loanRepayment4716:true,
      loanRepayment:true,
      loanId:loan.id,
      loanName4716:loan.name,
      loanPrincipalAmount4716:amount,
      loanBalanceBefore4716:beforeBalance,
      loanBalanceAfter4716:afterBalance
    };

    state.cashflows=oldFlow
      ?state.cashflows.map(item=>item.id===oldFlow.id?row:item)
      :[...(state.cashflows||[]),row];
    state.loans=(state.loans||[]).map(item=>item.id===loan.id?{...item,balance:afterBalance}:item);

    closeDialog('loanRepaymentModal4716');
    saveState();
  });

  // All에서 수정하면 일반 통장출금 창이 아니라 원금 상환 전용창을 엽니다.
  if(typeof editCashflow==='function'){
    const editCashflowBefore4716=editCashflow;
    editCashflow=function(id){
      const flow=(state.cashflows||[]).find(item=>item.id===id);
      if(isLoanRepayment4716(flow)){
        openLoanRepayment4716(flow.loanId,id);
        return;
      }
      return editCashflowBefore4716(id);
    };
  }

  // 상환내역 삭제 시 통장 출금내역 삭제 + 대출잔액 원복을 같이 처리합니다.
  if(typeof deleteCashflow==='function'){
    const deleteCashflowBefore4716=deleteCashflow;
    deleteCashflow=function(id){
      const flow=(state.cashflows||[]).find(item=>item.id===id);
      if(!isLoanRepayment4716(flow))return deleteCashflowBefore4716(id);
      const loan=loanById4716(flow.loanId);
      if(!confirm(`${loan?.name||'대출'} 원금 상환 ${won(flow.amount||0)} 내역을 삭제할까요?\n대출잔액도 상환 전 금액으로 되돌아갑니다.`))return;
      if(loan){
        const restored=Math.max(0,Number(loan.balance||0)+Number(flow.amount||0));
        state.loans=(state.loans||[]).map(item=>item.id===loan.id?{...item,balance:restored}:item);
      }
      state.cashflows=(state.cashflows||[]).filter(item=>item.id!==id);
      saveState();
    };
  }

  // 상환 이력이 있는 일반대출은 이력을 먼저 정리해야 대출 자체를 삭제할 수 있게 보호합니다.
  if(typeof deleteLoan==='function'){
    const deleteLoanBefore4716=deleteLoan;
    deleteLoan=function(id){
      const repayments=repaymentFlows4716(id);
      if(repayments.length){
        alert(`원금 상환 내역이 ${repayments.length}건 있어 대출을 바로 삭제할 수 없습니다.\nAll 탭 또는 대출 상환내역에서 원금 상환 기록을 먼저 삭제해주세요.`);
        return;
      }
      return deleteLoanBefore4716(id);
    };
  }

  // 대출 목록의 일반대출마다 '원금 상환' 버튼을 추가합니다.
  function injectRepaymentButtons4716(){
    const list=document.getElementById('loanList');
    if(!list)return;
    (state.loans||[]).filter(loan=>loan.active!==false).forEach(loan=>{
      let row=null;
      [...list.querySelectorAll('button')].some(button=>{
        const code=button.getAttribute('onclick')||'';
        if(code.includes('openLoanModal')&&code.includes(loan.id)){
          row=button.closest('.two-line-row');
          return true;
        }
        return false;
      });
      if(!row||row.querySelector(`[data-loan-repayment4716="${loan.id}"]`))return;
      const editButton=[...row.querySelectorAll('button')].find(button=>(button.getAttribute('onclick')||'').includes('openLoanModal'));
      if(!editButton)return;
      const button=document.createElement('button');
      button.type='button';
      button.className='small-btn primary';
      button.dataset.loanRepayment4716=loan.id;
      button.textContent='원금 상환';
      button.addEventListener('click',event=>{
        event.preventDefault();
        event.stopPropagation();
        openLoanRepayment4716(loan.id);
      });
      editButton.parentNode.insertBefore(button,editButton);
      editButton.insertAdjacentText('beforebegin',' ');
    });
  }

  if(typeof renderLoans==='function'){
    const renderLoansBefore4716=renderLoans;
    renderLoans=function(...args){
      const result=renderLoansBefore4716.apply(this,args);
      injectRepaymentButtons4716();
      return result;
    };
  }

  // 일반대출 상세에는 원금과 이자를 한 번에 보여줍니다.
  if(typeof renderLoanHistory364==='function'){
    const renderLoanHistoryBefore4716=renderLoanHistory364;
    renderLoanHistory364=function(){
      const type=document.getElementById('loanHistoryType364')?.value;
      const id=document.getElementById('loanHistoryId364')?.value;
      if(type!=='general')return renderLoanHistoryBefore4716();

      const loan=loanById4716(id);
      const title=document.getElementById('loanHistoryTitle364');
      const summary=document.getElementById('loanHistorySummary364');
      const result=document.getElementById('loanHistoryResult364');
      if(!loan||!title||!summary||!result)return;

      const range=typeof loanHistoryRange364==='function'?loanHistoryRange364():{start:'0000-01-01',end:'9999-12-31'};
      const interests=(typeof generalLoanInterestRows364==='function'?generalLoanInterestRows364(loan):[])
        .filter(row=>!dateInRange364||dateInRange364(row.date,range.start,range.end))
        .map(row=>({...row,kind4716:'interest'}));
      const allPrincipalFlows=repaymentFlows4716(loan.id)
        .slice()
        .sort((a,b)=>(a.date||'').localeCompare(b.date||'')||(a.id||'').localeCompare(b.id||''));
      const totalRecordedPrincipal=allPrincipalFlows.reduce((sum,flow)=>sum+Number(flow.amount||0),0);
      let runningPrincipalBalance=Math.max(0,Number(loan.balance||0)+totalRecordedPrincipal);
      const allPrincipalRows=allPrincipalFlows.map(flow=>{
        const amount=Number(flow.amount||0);
        const before=runningPrincipalBalance;
        runningPrincipalBalance=Math.max(0,runningPrincipalBalance-amount);
        return {
          id:flow.id,
          date:flow.date||'',
          amount,
          accountId:flow.accountId||'',
          title:flow.description||`${loan.name} 원금 상환`,
          memo:flow.memo||'',
          balanceBefore:before,
          balanceAfter:runningPrincipalBalance,
          kind4716:'principal'
        };
      });
      const principals=allPrincipalRows.filter(row=>
        typeof dateInRange364==='function'
          ?dateInRange364(row.date,range.start,range.end)
          :(row.date>=range.start&&row.date<=range.end)
      );
      const rows=[...principals,...interests].sort((a,b)=>(b.date||'').localeCompare(a.date||'')||(a.kind4716==='principal'?-1:1));
      const principalTotal=principals.reduce((sum,row)=>sum+Number(row.amount||0),0);
      const interestTotal=interests.reduce((sum,row)=>sum+Number(row.amount||0),0);

      title.textContent=`${loan.name} 상환내역`;
      summary.innerHTML=
        `기간 ${esc(range.start)} ~ ${esc(range.end)} · ${rows.length}건 · `+
        `원금 상환 <b>${won(principalTotal)}</b> · `+
        `납부 이자 <b>${won(interestTotal)}</b> · `+
        `현재 대출잔액 <b>${won(loan.balance||0)}</b>`;

      result.innerHTML=rows.length?rows.map(row=>{
        const principal=row.kind4716==='principal';
        const balanceText=principal&&Number.isFinite(row.balanceAfter)
          ?`원금 상환 · 잔액 ${won(row.balanceAfter)}`
          :(principal?'원금 상환':'이자 납부');
        const actions=principal
          ?` · <button type="button" class="small-btn" onclick="event.stopPropagation();openLoanRepayment4716('${row.id?((state.cashflows||[]).find(f=>f.id===row.id)?.loanId||loan.id):loan.id}','${row.id}')">수정</button> <button type="button" class="small-btn danger" onclick="event.stopPropagation();deleteCashflow('${row.id}')">삭제</button>`
          :'';
        return `<div class="loan-history-row-364">
          <span>${esc(row.date)}</span>
          <span class="account-history-title-364">
            <b>${esc(principal?`${loan.name} 원금 상환`:row.title)}</b>
            <small>${esc(accountById(row.accountId)?.name||'출금통장 미지정')}${row.memo?` · ${esc(row.memo)}`:''}${actions}</small>
          </span>
          <span class="account-history-change-364 negative">-${won(row.amount)}</span>
          <span class="account-history-balance-364">${balanceText}</span>
        </div>`;
      }).join(''):'<div class="empty">선택한 기간의 원금·이자 상환내역이 없습니다.</div>';
    };
  }

  // 버전 표시와 백업 버전을 이번 차수로 고정합니다.
  function forceVersion4716(){
    document.title=`가계부 ${VERSION4716}차`;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4716}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){
      const p=box.querySelector('p');
      const b=box.querySelector('.badge');
      if(p)p.innerHTML=`<b>가계부 ${VERSION4716}차</b>가 적용되어 있습니다. 일반대출 원금 상환 시 출금통장 잔액과 대출잔액을 함께 줄이고, 생활비에는 포함하지 않으며 상환 이력을 남길 수 있습니다.`;
      if(b)b.textContent=`현재 버전 ${VERSION4716}차`;
    }
  }
  if(typeof buildBackup27==='function'){
    const buildBackupBefore4716=buildBackup27;
    buildBackup27=function(scope='all'){
      const data=buildBackupBefore4716(scope);
      if(data&&typeof data==='object')data.backupVersion=VERSION4716;
      return data;
    };
  }

  try{renderLoans()}catch(error){console.warn('47.16 대출 상환 버튼 초기화 실패',error)}
  forceVersion4716();
  window.addEventListener('load',()=>setTimeout(()=>{
    forceVersion4716();
    try{renderLoans()}catch(_){ }
  },300));
  [800,2200,5000,10000,22000].forEach(ms=>setTimeout(forceVersion4716,ms));
})();
;

/* ---- [162] v4717-loan-fully-repaid-close-script ---- */
(()=>{
  const VERSION4717='52';

  function principalRepayments4717(loanId){
    if(typeof repaymentFlows4716==='function')return repaymentFlows4716(loanId);
    return (state.cashflows||[]).filter(flow=>
      (flow?.loanRepayment4716===true||flow?.loanRepayment===true)&&
      flow.loanId===loanId
    );
  }

  function syncFullyRepaidLoans4717(){
    let changed=false;
    if(!Array.isArray(state.loans))return false;

    state.loans=state.loans.map(loan=>{
      if(!loan||loan.loanType==='overdraft')return loan;
      const balance=Math.max(0,Number(loan.balance||0));
      const hasPrincipalHistory=principalRepayments4717(loan.id).length>0;

      if(balance<=0&&hasPrincipalHistory){
        let next=loan;
        if(loan.autoClosedByRepayment4717!==true||loan.active!==false){
          next={
            ...loan,
            activeBeforeAutoClose4717:loan.autoClosedByRepayment4717===true
              ?loan.activeBeforeAutoClose4717
              :loan.active!==false,
            active:false,
            autoClosedByRepayment4717:true
          };
          changed=true;
        }
        if(next.recurringItemId){
          const idx=(state.recurringItems||[]).findIndex(item=>item.id===next.recurringItemId);
          if(idx>=0){
            const recurring=state.recurringItems[idx];
            if(recurring.autoPausedByLoanClose4717!==true||recurring.active!==false){
              const replacement={
                ...recurring,
                activeBeforeLoanClose4717:recurring.autoPausedByLoanClose4717===true
                  ?recurring.activeBeforeLoanClose4717
                  :recurring.active!==false,
                active:false,
                autoPausedByLoanClose4717:true
              };
              state.recurringItems=[...state.recurringItems];
              state.recurringItems[idx]=replacement;
              changed=true;
            }
          }
        }
        return next;
      }

      if(balance>0&&loan.autoClosedByRepayment4717===true){
        const restoreActive=loan.activeBeforeAutoClose4717!==false;
        const next={...loan,active:restoreActive,autoClosedByRepayment4717:false};
        delete next.activeBeforeAutoClose4717;
        if(next.recurringItemId){
          const idx=(state.recurringItems||[]).findIndex(item=>item.id===next.recurringItemId);
          if(idx>=0){
            const recurring=state.recurringItems[idx];
            if(recurring.autoPausedByLoanClose4717===true){
              const replacement={...recurring,active:recurring.activeBeforeLoanClose4717!==false};
              delete replacement.autoPausedByLoanClose4717;
              delete replacement.activeBeforeLoanClose4717;
              state.recurringItems=[...state.recurringItems];
              state.recurringItems[idx]=replacement;
            }
          }
        }
        changed=true;
        return next;
      }

      return loan;
    });
    return changed;
  }

  // 앞으로도 원금 상환/상환취소 시 저장 직전에 완료 상태를 자동 정리합니다.
  if(typeof saveState==='function'){
    const saveStateBefore4717=saveState;
    saveState=function(...args){
      syncFullyRepaidLoans4717();
      return saveStateBefore4717.apply(this,args);
    };
  }

  function forceVersion4717(){
    document.title=`가계부 ${VERSION4717}차`;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4717}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')]
      .find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){
      const p=box.querySelector('p');
      const b=box.querySelector('.badge');
      if(p)p.innerHTML=`<b>가계부 ${VERSION4717}차</b>가 적용되어 있습니다. 일반대출 원금을 전액 상환해 잔액이 0원이 되면 활성 대출 목록에서 자동으로 빠지고, 연결된 월 이자 자동항목도 중지됩니다. 상환내역을 수정·삭제해 잔액이 다시 생기면 기존 활성 상태로 돌아옵니다.`;
      if(b)b.textContent=`현재 버전 ${VERSION4717}차`;
    }
  }

  if(typeof buildBackup27==='function'){
    const buildBackupBefore4717=buildBackup27;
    buildBackup27=function(scope='all'){
      const data=buildBackupBefore4717(scope);
      if(data&&typeof data==='object')data.backupVersion=VERSION4717;
      return data;
    };
  }

  // 기존 47.16에서 이미 0원인데 활성 상태로 남아 있던 대출도 한 번 정리합니다.
  try{
    const changed=syncFullyRepaidLoans4717();
    if(changed&&typeof saveState==='function')saveState();
    else if(typeof renderLoans==='function')renderLoans();
  }catch(error){
    console.warn('47.17 전액상환 대출 자동완료 초기화 실패',error);
  }

  forceVersion4717();
  window.addEventListener('load',()=>setTimeout(()=>{
    forceVersion4717();
    try{renderLoans()}catch(_){}
  },360));
  [500,800,1200,2200,5000,10000,22000].forEach(ms=>setTimeout(forceVersion4717,ms));
})();
;

/* ---- [163] v4718-completed-loan-section-script ---- */
(()=>{
  const VERSION4718='52';

  function principalRepayments4718(loanId){
    if(typeof repaymentFlows4716==='function')return repaymentFlows4716(loanId);
    return (state.cashflows||[]).filter(flow=>(flow?.loanRepayment4716===true||flow?.loanRepayment===true)&&flow.loanId===loanId);
  }

  function completedLoans4718(){
    return (state.loans||[]).filter(loan=>{
      if(!loan||loan.loanType==='overdraft')return false;
      const balance=Math.max(0,Number(loan.balance||0));
      const hasPrincipalHistory=principalRepayments4718(loan.id).length>0;
      // Firebase/로컬 자료를 normalizeState로 다시 읽을 때 47.17의 보조 플래그가
      // 제거될 수 있으므로, 상환완료 여부는 영구 데이터인 잔액+원금상환 이력으로 판단합니다.
      return balance<=0&&hasPrincipalHistory;
    });
  }

  function completedDate4718(loanId){
    const rows=principalRepayments4718(loanId).filter(row=>row?.date).slice().sort((a,b)=>(b.date||'').localeCompare(a.date||''));
    return rows[0]?.date||'';
  }

  function renderCompletedLoans4718(){
    const list=document.getElementById('completedLoanList4718');
    if(!list)return;
    const loans=completedLoans4718();
    list.innerHTML=loans.length?loans.map(loan=>{
      const doneDate=completedDate4718(loan.id);
      return `<div class="two-line-row loan-list-clickable-364" role="button" tabindex="0"
        onclick='openLoanHistory364("general",${JSON.stringify(loan.id)})'
        onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click()}">
        <div class="row-top">
          <span>${esc(loan.name)} <span class="badge income">상환완료</span></span>
          <span>0원</span>
        </div>
        <div class="row-sub">
          <span>${esc(loan.bank||'')}${doneDate?` · 상환완료 ${esc(doneDate)}`:' · 상환완료'}</span>
          <span>
            <span class="loan-history-hint-364">상환내역 ›</span>
            <button class="small-btn" onclick="event.stopPropagation();openLoanModal('${loan.id}')">수정</button>
          </span>
        </div>
      </div>`;
    }).join(''):'<div class="empty">상환완료된 일반대출이 없습니다.</div>';
  }

  if(typeof renderLoans==='function'){
    const renderLoansBefore4718=renderLoans;
    renderLoans=function(...args){
      const result=renderLoansBefore4718.apply(this,args);
      renderCompletedLoans4718();
      return result;
    };
  }

  function forceVersion4718(){
    document.title=`가계부 ${VERSION4718}차`;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4718}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){
      const p=box.querySelector('p');
      const b=box.querySelector('.badge');
      if(p)p.innerHTML=`<b>가계부 ${VERSION4718}차</b>가 적용되어 있습니다. 현재 잔액이 있는 일반대출은 대출 목록에, 전액 상환된 일반대출은 상환완료 대출에 따로 표시되며 상환내역은 그대로 확인할 수 있습니다.`;
      if(b)b.textContent=`현재 버전 ${VERSION4718}차`;
    }
  }

  if(typeof buildBackup27==='function'){
    const buildBackupBefore4718=buildBackup27;
    buildBackup27=function(scope='all'){
      const data=buildBackupBefore4718(scope);
      if(data&&typeof data==='object')data.backupVersion=VERSION4718;
      return data;
    };
  }

  try{renderLoans()}catch(error){console.warn('47.20 상환완료 대출 표시 초기화 실패',error)}
  forceVersion4718();
  window.addEventListener('load',()=>setTimeout(()=>{
    forceVersion4718();
    try{renderLoans()}catch(_){}
  },420));
  [550,850,1250,2300,5200,10200,22200].forEach(ms=>setTimeout(forceVersion4718,ms));
})();
;

/* ---- [164] v4720-recurring-archive-current-month-consistency-script ---- */
(()=>{
  const VERSION4720='52';

  // '이번 달까지 내역 유지'로 보관한 고정항목은 반복 정의가 삭제되어도
  // 해당 월의 납부·입금 확인 목록에는 계속 보여야 합니다.
  const renderRecurringMonthlyStatusBefore4720=renderRecurringMonthlyStatus;
  renderRecurringMonthlyStatus=function(...args){
    const result=renderRecurringMonthlyStatusBefore4720.apply(this,args);
    const el=document.getElementById('recurringMonthlyStatus');
    if(!el)return result;
    const month=document.getElementById('mainMonth')?.value||currentMonth();

    const archivedCash=(state.cashflows||[]).filter(flow=>
      flow?.recurringArchived411===true&&
      (flow.recurringArchiveMonth411||flow.recurringMonth||(flow.recurringScheduledDate410||flow.date||'').slice(0,7))===month
    );
    const archivedCards=(state.purchases||[]).filter(purchase=>
      purchase?.recurringArchived411===true&&
      (purchase.recurringArchiveMonth411||purchase.recurringMonth||(purchase.recurringScheduledDate410||purchase.date||'').slice(0,7))===month
    );

    const rows=[];
    archivedCash.forEach(flow=>{
      const kind=flow.recurringArchiveKind411||(
        flow.recurringSavings?'savings':flow.type==='income'?'income':'account'
      );
      const settled=kind==='savings'?true:Boolean(flow.settled);
      const amount=settled&&kind!=='savings'
        ?Number(flow.settledAmount??flow.amount??0)
        :Number(flow.amount||0);
      const date=settled&&kind!=='savings'
        ?(flow.settledDate||flow.date||flow.recurringScheduledDate410||'')
        :(flow.date||flow.recurringScheduledDate410||'');
      let target='';
      if(kind==='savings'){
        const src=accountById(flow.accountId)?.name||'출금통장';
        const dst=accountById(flow.targetAccountId)?.name||'입금통장';
        target=`${src} → ${dst}`;
      }else{
        target=accountById((settled?flow.settledAccountId:'')||flow.accountId)?.name||'통장';
      }
      const type=kind==='income'?'income':kind==='savings'?'savings':'expense';
      const status=kind==='income'
        ?(settled?'입금 완료':'입금 대기')
        :kind==='savings'
          ?'이체 완료'
          :(settled?'납부 완료':'납부 대기');
      rows.push({date,description:flow.recurringArchiveDescription411||flow.description||'고정항목',amount,target,type,status,id:flow.id});
    });
    archivedCards.forEach(purchase=>{
      const settled=Boolean(purchase.recurringSettled);
      rows.push({
        date:settled?(purchase.recurringSettledDate||purchase.date||''):(purchase.date||purchase.recurringScheduledDate410||''),
        description:purchase.recurringArchiveDescription411||purchase.merchant||'카드 고정지출',
        amount:Number(purchase.totalAmount||0),
        target:cardById(purchase.cardId)?.name||'카드',
        type:'expense',
        status:settled?'승인 확인':'승인 대기',
        id:purchase.id
      });
    });

    if(rows.length){
      const html=rows.sort((a,b)=>(a.date||'').localeCompare(b.date||'')).map(row=>
        `<div class="two-line-row archived-recurring-current-4720" data-archived-recurring-id4720="${esc(row.id)}"><div class="row-top"><span>${esc(row.description)} <span class="badge ${row.type==='income'?'income':row.type==='savings'?'transfer':'expense'}">${row.type==='income'?'수입':row.type==='savings'?'저축':'지출'}</span> <span class="badge fixed">이번 달 내역 유지</span></span><span>${won(row.amount)}</span></div><div class="row-sub"><span>${esc(row.date)} · ${esc(row.target)} · ${esc(row.status)} · 반복항목 삭제 후 보존</span><span></span></div></div>`
      ).join('');
      if(el.querySelector('.empty'))el.innerHTML='';
      el.insertAdjacentHTML('beforeend',html);
    }
    return result;
  };

  // 삭제 후 보관된 통장 고정항목은 recurringItemId가 없어도 '실제 납부값' 기준으로
  // 통장 전체 거래내역을 계산해야 통장목록 잔액과 거래 후 잔액이 동일해집니다.
  if(typeof actualFlowDate364==='function'){
    const actualFlowDateBefore4720=actualFlowDate364;
    actualFlowDate364=function(flow){
      if(flow?.recurringArchived411===true&&(flow.type==='income'||flow.type==='expense')){
        return flow.settled?(flow.settledDate||flow.date||''):'';
      }
      return actualFlowDateBefore4720(flow);
    };
  }
  if(typeof actualFlowAmount364==='function'){
    const actualFlowAmountBefore4720=actualFlowAmount364;
    actualFlowAmount364=function(flow){
      if(flow?.recurringArchived411===true&&(flow.type==='income'||flow.type==='expense')){
        return Number(flow.settledAmount??flow.amount??0);
      }
      return actualFlowAmountBefore4720(flow);
    };
  }
  if(typeof actualFlowAccount364==='function'){
    const actualFlowAccountBefore4720=actualFlowAccount364;
    actualFlowAccount364=function(flow){
      if(flow?.recurringArchived411===true&&(flow.type==='income'||flow.type==='expense')){
        return flow.settledAccountId||flow.accountId||'';
      }
      return actualFlowAccountBefore4720(flow);
    };
  }

  // All에서도 삭제 후 유지된 통장 고정항목은 실제 납부일·실제 납부액을 우선 표시합니다.
  if(typeof allMonthlyRows310==='function'){
    const allMonthlyRowsBefore4720=allMonthlyRows310;
    allMonthlyRows310=function(month){
      return allMonthlyRowsBefore4720(month).map(row=>{
        const flow=row?.raw;
        if(!flow?.recurringArchived411||!(flow.type==='income'||flow.type==='expense')||!flow.settled)return row;
        const accountId=flow.settledAccountId||flow.accountId||row.sourceId||'';
        const account=accountById(accountId);
        return {
          ...row,
          date:flow.settledDate||row.date,
          amount:Number(flow.settledAmount??flow.amount??row.amount??0),
          sourceId:accountId,
          sourceName:account?.name||row.sourceName,
          sourceColor:safeColor(account?.color,row.sourceColor||'#16855a')
        };
      });
    };
    allMonthlySpendingRows275=allMonthlyRows310;
  }

  function forceVersion4720(){
    document.title=`가계부 ${VERSION4720}차`;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4720}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){
      const p=box.querySelector('p');
      const b=box.querySelector('.badge');
      if(p)p.innerHTML=`<b>가계부 ${VERSION4720}차</b>가 적용되어 있습니다. 고정항목을 ‘이번 달까지 내역 유지’로 삭제해도 이번 달 납부·입금 확인에 계속 표시되고, 실제 납부액 기준으로 통장목록 잔액과 전체 거래내역의 거래 후 잔액이 일치하도록 보정했습니다.`;
      if(b)b.textContent=`현재 버전 ${VERSION4720}차`;
    }
  }

  if(typeof buildBackup27==='function'){
    const buildBackupBefore4720=buildBackup27;
    buildBackup27=function(scope='all'){
      const data=buildBackupBefore4720(scope);
      if(data&&typeof data==='object')data.backupVersion=VERSION4720;
      return data;
    };
  }

  try{renderRecurringMonthlyStatus()}catch(error){console.warn('47.20 이번 달 고정항목 유지내역 표시 초기화 실패',error)}
  try{if(typeof renderAccountHistory364==='function')renderAccountHistory364()}catch(_){ }
  forceVersion4720();
  window.addEventListener('load',()=>setTimeout(()=>{
    forceVersion4720();
    try{renderRecurringMonthlyStatus()}catch(_){ }
    try{if(typeof renderAccountHistory364==='function')renderAccountHistory364()}catch(_){ }
  },460));
  [600,900,1300,2400,5400,10400,22400].forEach(ms=>setTimeout(forceVersion4720,ms));
})();
;

/* ---- [165] v4722-archived-recurring-account-history-version-script ---- */
(()=>{
  const VERSION4722='52';

  function archivedSettledFlow4721(flow){
    return Boolean(
      flow?.recurringArchived411===true&&
      (flow.type==='income'||flow.type==='expense')&&
      flow.settled===true
    );
  }

  // 삭제 후 '이번 달까지 내역 유지'로 보존한 통장 고정항목은
  // 반복정의(recurringItemId)가 없어도 원래의 완료 고정항목과 동일하게 계산합니다.
  // 미확인 상태인 보존항목은 실제 통장 잔액/거래내역에 반영하지 않습니다.
  function withArchivedRecurringEffectiveFlows4721(callback){
    const original=state.cashflows;
    try{
      state.cashflows=(original||[]).flatMap(flow=>{
        if(!(flow?.recurringArchived411===true&&(flow.type==='income'||flow.type==='expense'))){
          return [flow];
        }
        if(!archivedSettledFlow4721(flow))return [];
        const actualDate=flow.settledDate||flow.date||flow.recurringScheduledDate410||'';
        const actualAmount=Number(flow.settledAmount??flow.amount??0);
        const actualAccountId=flow.settledAccountId||flow.accountId||'';
        return [{
          ...flow,
          recurringItemId:`__archived4721__${flow.recurringArchiveItemId411||flow.id||''}`,
          recurringOverride:false,
          date:actualDate,
          amount:actualAmount,
          accountId:actualAccountId,
          settled:true,
          settledDate:actualDate,
          settledAmount:actualAmount,
          settledAccountId:actualAccountId
        }];
      });
      return callback();
    }finally{
      state.cashflows=original;
    }
  }

  if(typeof accountBalance==='function'){
    const accountBalanceBefore4721=accountBalance;
    accountBalance=function(id){
      return withArchivedRecurringEffectiveFlows4721(()=>accountBalanceBefore4721(id));
    };
  }

  if(typeof historicalAccountBalance==='function'){
    const historicalAccountBalanceBefore4721=historicalAccountBalance;
    historicalAccountBalance=function(accountId,endDate){
      return withArchivedRecurringEffectiveFlows4721(()=>historicalAccountBalanceBefore4721(accountId,endDate));
    };
  }

  if(typeof accountAppliedEvents364==='function'){
    const accountAppliedEventsBefore4721=accountAppliedEvents364;
    accountAppliedEvents364=function(accountId=''){
      return withArchivedRecurringEffectiveFlows4721(()=>accountAppliedEventsBefore4721(accountId));
    };
  }

  if(typeof accountLedger==='function'){
    const accountLedgerBefore4721=accountLedger;
    accountLedger=function(month,accountId=''){
      return withArchivedRecurringEffectiveFlows4721(()=>accountLedgerBefore4721(month,accountId));
    };
  }

  // 삭제 직후 이미 열려 있는 통장 전체 거래내역도 즉시 다시 계산합니다.
  if(typeof saveState==='function'){
    const saveStateBefore4721=saveState;
    saveState=function(...args){
      const result=saveStateBefore4721.apply(this,args);
      try{if(typeof renderAccountHistory364==='function')renderAccountHistory364()}catch(error){console.warn('47.33 통장 거래내역 즉시 갱신 실패',error)}
      return result;
    };
  }

  function forceVersion4722(){
    const target=`가계부 ${VERSION4722}차`;
    if(document.title!==target)document.title=target;
    document.querySelectorAll('.version-pill').forEach(el=>{
      if(el.textContent!==`${VERSION4722}차`)el.textContent=`${VERSION4722}차`;
    });
    const box=[...document.querySelectorAll('#settings .settings-box')]
      .find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){
      const p=box.querySelector('p');
      const b=box.querySelector('.badge');
      const html=`<b>가계부 ${VERSION4722}차</b>가 적용되어 있습니다. 고정항목 통장내역·잔액 일치 수정은 그대로 유지하고, 대출·저축 현황의 마이너스통장 사용액 아래에 등록된 마이너스통장의 총 한도액 합계를 함께 표시합니다.`;
      if(p&&p.innerHTML!==html)p.innerHTML=html;
      if(b&&b.textContent!==`현재 버전 ${VERSION4722}차`)b.textContent=`현재 버전 ${VERSION4722}차`;
    }
  }

  if(typeof buildBackup27==='function'){
    const buildBackupBefore4721=buildBackup27;
    buildBackup27=function(scope='all'){
      const data=buildBackupBefore4721(scope);
      if(data&&typeof data==='object')data.backupVersion=VERSION4722;
      return data;
    };
  }

  // 과거 차수의 타이머가 잠깐 버전을 바꾸더라도 즉시 47.33로 되돌립니다.
  const titleNode=document.querySelector('title');
  if(titleNode){
    new MutationObserver(()=>forceVersion4722())
      .observe(titleNode,{childList:true,characterData:true,subtree:true});
  }

  forceVersion4722();
  try{if(typeof renderAccounts==='function')renderAccounts()}catch(_){ }
  try{if(typeof renderAccountHistory364==='function')renderAccountHistory364()}catch(_){ }
  window.addEventListener('load',()=>setTimeout(()=>{
    forceVersion4722();
    try{if(typeof renderAccounts==='function')renderAccounts()}catch(_){ }
    try{if(typeof renderAccountHistory364==='function')renderAccountHistory364()}catch(_){ }
  },500));
})();
;

/* ---- [166] v4723-multi-card-reimbursement-script ---- */
(()=>{
  const VERSION4723='52';

  function purchaseFor4723(purchaseOrId){
    return typeof purchaseOrId==='string'
      ?(typeof purchaseById==='function'?purchaseById(purchaseOrId):null)
      :purchaseOrId;
  }

  // 48.46: 거래 한 건마다 받을 돈 전체를 훑던 계산을 색인 조회 + 세대 캐시로 바꿉니다.
  // 결과(연결된 받을 돈 목록과 순서)는 이전 구현과 같고, 반복 계산만 없앱니다.
  let debtIndexEpoch4723=-1;
  let debtIndexLength4723=-1;
  let debtCacheGen4723=0;
  let debtById4723=new Map();
  let debtByPurchase4723=new Map();
  const linkedDebtCache4723=new WeakMap();
  function debtIndexFor4723(){
    const debts=Array.isArray(state.debts)?state.debts:[];
    if(debtIndexEpoch4723===calcEpoch4846&&debtIndexLength4723===debts.length)return;
    const byId=new Map(),byPurchase=new Map();
    for(const debt of debts){
      if(!debt)continue;
      if(debt.id)byId.set(debt.id,debt);
      if(debt.autoCardReceivable&&debt.sourcePurchaseId){
        let list=byPurchase.get(debt.sourcePurchaseId);
        if(!list){list=[];byPurchase.set(debt.sourcePurchaseId,list);}
        list.push(debt);
      }
    }
    debtById4723=byId;
    debtByPurchase4723=byPurchase;
    debtIndexEpoch4723=calcEpoch4846;
    debtIndexLength4723=debts.length;
    debtCacheGen4723+=1;
  }

  function computeLinkedReceivableDebts4723(purchase){
    const storedOrder=Array.isArray(purchase.reimbursementDebtIds4723)
      ?purchase.reimbursementDebtIds4723.filter(Boolean)
      :[];
    const order=[...storedOrder];
    if(purchase.reimbursementDebtId&&!order.includes(purchase.reimbursementDebtId)){
      order.unshift(purchase.reimbursementDebtId);
    }
    debtIndexFor4723();
    const auto=debtByPurchase4723.get(purchase.id)||[];
    if(!order.length)return auto.slice();
    const orderMap=new Map(order.map((id,index)=>[id,index]));
    const explicitIds=new Set(order);
    const matches=[];
    explicitIds.forEach(id=>{const debt=debtById4723.get(id);if(debt)matches.push(debt)});
    for(const debt of auto){
      if(!explicitIds.has(debt.id))matches.push(debt);
    }
    return matches.sort((a,b)=>{
      const ai=orderMap.has(a.id)?orderMap.get(a.id):999999;
      const bi=orderMap.has(b.id)?orderMap.get(b.id):999999;
      return ai-bi;
    });
  }

  function linkedReceivableDebts4723(purchaseOrId){
    const purchase=purchaseFor4723(purchaseOrId);
    if(!purchase)return [];
    const cached=linkedDebtCache4723.get(purchase);
    if(cached&&cached.gen===debtCacheGen4723&&cached.epoch===calcEpoch4846)return cached.value;
    const value=computeLinkedReceivableDebts4723(purchase);
    linkedDebtCache4723.set(purchase,{epoch:calcEpoch4846,gen:debtCacheGen4723,value});
    return value;
  }

  // 기존 단일 받을 돈 함수는 첫 번째 연결 건을 반환하도록 유지해
  // 과거 코드와 호환되게 하고, 다건 계산은 별도 합산 함수에서 처리합니다.
  if(typeof cardReceivableDebt367==='function'){
    cardReceivableDebt367=function(purchaseOrId){
      return linkedReceivableDebts4723(purchaseOrId)[0]||null;
    };
  }

  function reimbursementEntryCards4723(){
    return [...document.querySelectorAll('#purchaseReimbursementEntries4723 .purchase-reimbursement-entry-4723')];
  }

  function entryData4723(card){
    if(!card)return {debtId:'',person:'',amount:0,dueDate:''};
    const primary=card.dataset.primary4723==='1';
    const person=primary
      ?document.getElementById('purchaseReimbursementPerson367')
      :card.querySelector('.purchase-reimbursement-person-4723');
    const amount=primary
      ?document.getElementById('purchaseReimbursementAmount367')
      :card.querySelector('.purchase-reimbursement-amount-4723');
    const dueDate=primary
      ?document.getElementById('purchaseReimbursementDueDate367')
      :card.querySelector('.purchase-reimbursement-due-4723');
    return {
      debtId:card.dataset.debtId4723||'',
      person:person?.value?.trim()||'',
      amount:Math.max(0,typeof parseMoney==='function'?parseMoney(amount?.value||0):Number(amount?.value||0)),
      dueDate:dueDate?.value||''
    };
  }

  function reimbursementFormEntries4723(){
    return reimbursementEntryCards4723().map(entryData4723);
  }

  function reimbursementFormTotal4723(){
    if(!document.getElementById('purchaseReimbursementEnabled367')?.checked)return 0;
    return reimbursementFormEntries4723().reduce((sum,item)=>sum+Number(item.amount||0),0);
  }

  function refreshEntryTitles4723(){
    const cards=reimbursementEntryCards4723();
    cards.forEach((card,index)=>{
      const title=card.querySelector('[data-entry-title4723]');
      if(title)title.textContent=`받을 돈 ${index+1}`;
      const remove=card.querySelector('.purchase-reimbursement-remove-4723');
      if(remove)remove.hidden=cards.length<=1;
    });
  }

  function bindEntryInputs4723(card){
    card?.querySelectorAll('input').forEach(input=>{
      const eventName=input.type==='date'?'change':'input';
      input.addEventListener(eventName,()=>{
        if(input.classList.contains('purchase-reimbursement-amount-4723')){
          delete input.dataset.auto367;
        }
        if(typeof updatePurchaseReimbursementUI367==='function')updatePurchaseReimbursementUI367();
        if(typeof updatePurchaseBudgetInstallmentUI414==='function')updatePurchaseBudgetInstallmentUI414();
        if(typeof updateBudgetBalancePreview391==='function')updateBudgetBalancePreview391('purchase');
      });
    });
  }

  function createExtraEntry4723(data={}){
    const card=document.createElement('div');
    card.className='purchase-reimbursement-entry-4723';
    card.dataset.debtId4723=data.debtId||'';
    card.innerHTML=`
      <div class="purchase-reimbursement-entry-head-4723">
        <span data-entry-title4723>받을 돈</span>
        <button class="purchase-reimbursement-remove-4723" type="button">삭제</button>
      </div>
      <div class="purchase-reimbursement-entry-grid-4723">
        <div><label>받을 사람·기관</label><input class="purchase-reimbursement-person-4723" inputmode="text" lang="ko" placeholder="예: 아빠, 회사, 모임"></div>
        <div><label>받을 금액</label><input class="money-input purchase-reimbursement-amount-4723" inputmode="numeric" placeholder="50,000" type="text"></div>
        <div><label>받기로 한 날</label><input class="purchase-reimbursement-due-4723" type="date"></div>
      </div>`;
    card.querySelector('.purchase-reimbursement-person-4723').value=data.person||'';
    card.querySelector('.purchase-reimbursement-amount-4723').value=data.amount?String(data.amount):'';
    card.querySelector('.purchase-reimbursement-due-4723').value=data.dueDate||'';
    card.querySelector('.purchase-reimbursement-remove-4723').addEventListener('click',()=>removeEntry4723(card));
    bindEntryInputs4723(card);
    return card;
  }

  function ensureReimbursementEntries4723(){
    const fields=document.getElementById('purchaseReimbursementFields367');
    const grid=fields?.querySelector('.purchase-reimbursement-grid-367');
    if(!grid)return null;
    let entries=document.getElementById('purchaseReimbursementEntries4723');
    if(entries)return entries;

    const person=document.getElementById('purchaseReimbursementPerson367');
    const amount=document.getElementById('purchaseReimbursementAmount367');
    const due=document.getElementById('purchaseReimbursementDueDate367');
    if(!person||!amount||!due)return null;

    entries=document.createElement('div');
    entries.id='purchaseReimbursementEntries4723';
    entries.className='purchase-reimbursement-entries-4723';

    const first=document.createElement('div');
    first.className='purchase-reimbursement-entry-4723';
    first.dataset.primary4723='1';
    first.dataset.debtId4723='';
    const head=document.createElement('div');
    head.className='purchase-reimbursement-entry-head-4723';
    head.innerHTML='<span data-entry-title4723>받을 돈 1</span><button class="purchase-reimbursement-remove-4723" type="button" hidden>삭제</button>';
    const body=document.createElement('div');
    body.className='purchase-reimbursement-entry-grid-4723';
    body.append(person.parentElement,amount.parentElement,due.parentElement);
    first.append(head,body);
    head.querySelector('.purchase-reimbursement-remove-4723').addEventListener('click',()=>removeEntry4723(first));
    entries.appendChild(first);

    const addRow=document.createElement('div');
    addRow.className='purchase-reimbursement-add-row-4723';
    addRow.innerHTML='<button class="purchase-reimbursement-add-4723" id="purchaseReimbursementAdd4723" type="button">＋ 받을 돈 추가</button>';

    const summary=document.createElement('div');
    summary.className='purchase-reimbursement-summary-4723';
    summary.id='purchaseReimbursementSummary4723';
    summary.textContent='받을 돈을 입력하면 건별로 받을 돈 메뉴에 자동 등록됩니다.';

    grid.insertBefore(entries,grid.firstChild);
    const diff=document.getElementById('purchaseReimbursementBudgetDifference465');
    if(diff){
      grid.insertBefore(addRow,diff);
      grid.insertBefore(summary,diff);
    }else{
      const preview=grid.querySelector('.purchase-reimbursement-preview-wrap-367');
      if(preview){grid.insertBefore(addRow,preview);grid.insertBefore(summary,preview);}
      else{grid.append(addRow,summary);}
    }
    document.getElementById('purchaseReimbursementAdd4723')?.addEventListener('click',()=>{
      entries.appendChild(createExtraEntry4723());
      refreshEntryTitles4723();
      if(typeof installMoneyInputs==='function')installMoneyInputs();
      if(typeof updatePurchaseReimbursementUI367==='function')updatePurchaseReimbursementUI367();
      entries.lastElementChild?.querySelector('.purchase-reimbursement-person-4723')?.focus();
    });
    return entries;
  }

  function removeEntry4723(card){
    const cards=reimbursementEntryCards4723();
    if(cards.length<=1)return;
    const data=entryData4723(card);
    const debt=data.debtId?(state.debts||[]).find(item=>item.id===data.debtId):null;
    if(debt&&typeof cardReceivableProcessed367==='function'&&cardReceivableProcessed367(debt)>0){
      alert('이미 입금 처리하거나 받지 않기로 처리된 받을 돈은 카드 사용 수정화면에서 삭제할 수 없습니다. 받을 돈 기록을 그대로 보관해주세요.');
      return;
    }
    if(card.dataset.primary4723==='1'){
      const next=cards.find(item=>item!==card);
      const nextData=entryData4723(next);
      document.getElementById('purchaseReimbursementPerson367').value=nextData.person||'';
      document.getElementById('purchaseReimbursementAmount367').value=nextData.amount?String(nextData.amount):'';
      document.getElementById('purchaseReimbursementDueDate367').value=nextData.dueDate||'';
      card.dataset.debtId4723=nextData.debtId||'';
      next.remove();
    }else{
      card.remove();
    }
    refreshEntryTitles4723();
    if(typeof updatePurchaseReimbursementUI367==='function')updatePurchaseReimbursementUI367();
    if(typeof updatePurchaseBudgetInstallmentUI414==='function')updatePurchaseBudgetInstallmentUI414();
    if(typeof updateBudgetBalancePreview391==='function')updateBudgetBalancePreview391('purchase');
  }

  function resetMultiEntries4723(){
    const entries=ensureReimbursementEntries4723();
    if(!entries)return;
    const cards=reimbursementEntryCards4723();
    cards.slice(1).forEach(card=>card.remove());
    const first=reimbursementEntryCards4723()[0];
    if(first)first.dataset.debtId4723='';
    refreshEntryTitles4723();
  }

  function populateMultiEntries4723(purchase){
    const entries=ensureReimbursementEntries4723();
    if(!entries)return;
    resetMultiEntries4723();
    const debts=linkedReceivableDebts4723(purchase);
    if(!debts.length){
      if(typeof updatePurchaseReimbursementUI367==='function')updatePurchaseReimbursementUI367();
      return;
    }
    const first=reimbursementEntryCards4723()[0];
    first.dataset.debtId4723=debts[0].id||'';
    document.getElementById('purchaseReimbursementPerson367').value=debts[0].person||'';
    document.getElementById('purchaseReimbursementAmount367').value=String(debts[0].amount||'');
    document.getElementById('purchaseReimbursementDueDate367').value=debts[0].dueDate||'';
    debts.slice(1).forEach(debt=>{
      entries.appendChild(createExtraEntry4723({
        debtId:debt.id,
        person:debt.person,
        amount:Number(debt.amount||0),
        dueDate:debt.dueDate||''
      }));
    });
    refreshEntryTitles4723();
    if(typeof installMoneyInputs==='function')installMoneyInputs();
    if(typeof updatePurchaseReimbursementUI367==='function')updatePurchaseReimbursementUI367();
  }

  function updateMultiSummary4723(){
    ensureReimbursementEntries4723();
    const enabled=Boolean(document.getElementById('purchaseReimbursementEnabled367')?.checked);
    const cards=reimbursementEntryCards4723();
    cards.forEach(card=>{
      const primary=card.dataset.primary4723==='1';
      const person=primary?document.getElementById('purchaseReimbursementPerson367'):card.querySelector('.purchase-reimbursement-person-4723');
      const amount=primary?document.getElementById('purchaseReimbursementAmount367'):card.querySelector('.purchase-reimbursement-amount-4723');
      if(person)person.required=enabled;
      if(amount)amount.required=enabled;
    });
    const items=reimbursementFormEntries4723();
    const total=items.reduce((sum,item)=>sum+Number(item.amount||0),0);
    const summary=document.getElementById('purchaseReimbursementSummary4723');
    if(summary){
      const detail=items
        .filter(item=>item.person||item.amount)
        .map(item=>`${esc(item.person||'상대방')} ${won(item.amount||0)}`)
        .join(' · ');
      summary.innerHTML=enabled
        ?`받을 돈 <b>${items.length}건 · 합계 ${won(total)}</b>${detail?`<br>${detail}`:''}`
        :'받을 돈을 입력하면 건별로 받을 돈 메뉴에 자동 등록됩니다.';
    }
    const preview=document.getElementById('purchaseReimbursementPreview367');
    if(preview&&enabled){
      const cardTotal=Math.max(0,typeof parseMoney==='function'?parseMoney(document.getElementById('purchaseAmount')?.value||0):Number(document.getElementById('purchaseAmount')?.value||0));
      preview.innerHTML=`카드값에는 <strong>${won(cardTotal)}</strong> 전체가 잡히고, 받을 돈 <strong>${items.length}건 합계 ${won(total)}</strong>은 각각 받을 돈에 자동 등록됩니다.<br>입금받을 때 월 소득에서는 제외됩니다.`;
    }
    refreshEntryTitles4723();
  }

  // 기존 UI 갱신 뒤 다건 합계/필수입력을 덧씌웁니다.
  if(typeof updatePurchaseReimbursementUI367==='function'){
    const updatePurchaseReimbursementUIBefore4723=updatePurchaseReimbursementUI367;
    updatePurchaseReimbursementUI367=function(...args){
      const result=updatePurchaseReimbursementUIBefore4723.apply(this,args);
      updateMultiSummary4723();
      return result;
    };
  }

  // 47.16의 예산 차액 선택도 첫 건이 아니라 받을 돈 전체 합계로 계산합니다.
  if(typeof reimbursementFormAmounts465==='function'){
    reimbursementFormAmounts465=function(){
      const enabled=Boolean(document.getElementById('purchaseReimbursementEnabled367')?.checked);
      const total=Math.max(0,parseMoney(document.getElementById('purchaseAmount')?.value||0));
      const receive=enabled?Math.max(0,reimbursementFormTotal4723()):0;
      return {enabled,total,receive,difference:receive-total};
    };
  }

  if(typeof cardReimbursementPromised465==='function'){
    cardReimbursementPromised465=function(purchase){
      if(!purchase)return 0;
      const debts=linkedReceivableDebts4723(purchase);
      if(debts.length){
        return debts.reduce((sum,debt)=>sum+Math.max(0,Number(debt.amount||0)-Number(debt.waivedAmount||0)),0);
      }
      if(Array.isArray(purchase.reimbursements4723)&&purchase.reimbursements4723.length){
        return purchase.reimbursements4723.reduce((sum,item)=>sum+Math.max(0,Number(item.amount||0)-Number(item.waivedAmount||0)),0);
      }
      return purchase.reimbursementEnabled?Math.max(0,Number(purchase.reimbursementAmount||0)):0;
    };
  }

  if(typeof draftPurchaseForBudget414==='function'){
    draftPurchaseForBudget414=function(){
      const card=cardById(document.getElementById('purchaseCard')?.value||'');
      const date=document.getElementById('purchaseDate')?.value||today();
      const total=parseMoney(document.getElementById('purchaseAmount')?.value||0);
      const installments=Math.max(1,Number(document.getElementById('purchaseInstallments')?.value||1));
      const enabled=Boolean(document.getElementById('purchaseReimbursementEnabled367')?.checked);
      const reimbursement=enabled?Math.max(0,reimbursementFormTotal4723()):0;
      const mode=typeof reimbursementDifferenceModeFromForm465==='function'?reimbursementDifferenceModeFromForm465():'none';
      return {
        date,
        cardId:card?.id||'',
        totalAmount:total,
        installmentMonths:installments,
        budgetInstallmentMode414:typeof purchaseFormBudgetMode414==='function'?purchaseFormBudgetMode414():'full',
        reimbursementAmount:reimbursement,
        reimbursementEnabled:enabled,
        ...(mode==='include'||mode==='exclude'?{reimbursementBudgetDifferenceMode465:mode}:{}),
        schedules:card?makeSchedules(date,card,total,installments,[]):[]
      };
    };
  }

  function debtTitleMemo4723(purchase){
    const card=cardById(purchase.cardId);
    return {
      title:`${purchase.merchant} 카드 대신 결제`,
      memo:[`${card?.name||'카드'}로 먼저 결제`,purchase.memo||''].filter(Boolean).join(' · ')
    };
  }

  function syncPurchaseMetaFromDebts4723(purchase,preferredOrder){
    if(!purchase)return;
    if(Array.isArray(preferredOrder))purchase.reimbursementDebtIds4723=preferredOrder.filter(Boolean);
    const debts=linkedReceivableDebts4723(purchase);
    if(!debts.length){
      purchase.reimbursementEnabled=false;
      purchase.reimbursementPerson='';
      purchase.reimbursementAmount=0;
      purchase.reimbursementDueDate='';
      purchase.reimbursementDebtId='';
      purchase.reimbursementDebtIds4723=[];
      purchase.reimbursements4723=[];
      purchase.reimbursementTotalAmount4723=0;
      return;
    }
    const ids=debts.map(debt=>debt.id);
    const first=debts[0];
    purchase.reimbursementEnabled=true;
    purchase.reimbursementPerson=first.person||'';
    purchase.reimbursementAmount=Number(first.amount||0);
    purchase.reimbursementDueDate=first.dueDate||'';
    purchase.reimbursementDebtId=first.id;
    purchase.reimbursementDebtIds4723=ids;
    purchase.reimbursements4723=debts.map(debt=>({
      debtId:debt.id,
      person:debt.person||'',
      amount:Number(debt.amount||0),
      dueDate:debt.dueDate||'',
      waivedAmount:Number(debt.waivedAmount||0)
    }));
    purchase.reimbursementTotalAmount4723=debts.reduce((sum,debt)=>sum+Number(debt.amount||0),0);
  }

  function syncMultiReceivables4723(purchase,entries,enabled){
    if(!purchase)return;
    const existing=linkedReceivableDebts4723(purchase);
    const existingById=new Map(existing.map(debt=>[debt.id,debt]));
    const keep=[];
    if(!enabled){
      existing.forEach(debt=>{
        if(cardReceivableProcessed367(debt)===0){
          state.debts=state.debts.filter(item=>item.id!==debt.id);
        }
      });
      syncPurchaseMetaFromDebts4723(purchase,[]);
      return;
    }

    const {title,memo}=debtTitleMemo4723(purchase);
    entries.forEach((entry,index)=>{
      let debt=entry.debtId?existingById.get(entry.debtId):null;
      // 첫 건은 기존 36.7 로직이 이미 생성/수정했으므로 그 연결을 우선 재사용합니다.
      if(index===0&&!debt){
        debt=(state.debts||[]).find(item=>item.id===purchase.reimbursementDebtId)||linkedReceivableDebts4723(purchase)[0]||null;
      }
      if(!debt){
        debt={
          id:uid('debt'),type:'receivable',person:entry.person,title,
          amount:Number(entry.amount||0),originalAmount:Number(entry.amount||0),
          date:purchase.date,dueDate:entry.dueDate||'',memo,payments:[],waivedAmount:0,
          closedReason:'',sourceCashflowId:'',sourcePurchaseId:purchase.id,
          autoCardReceivable:true,purposeFundId:'',purposeMonth:'',autoPurposeReceivable:false
        };
        state.debts=[...(state.debts||[]),debt];
      }else{
        const processed=cardReceivableProcessed367(debt);
        debt.type='receivable';
        debt.person=entry.person;
        debt.title=title;
        debt.amount=Number(entry.amount||0);
        if(processed===0)debt.originalAmount=Number(entry.amount||0);
        debt.date=purchase.date;
        debt.dueDate=entry.dueDate||'';
        debt.memo=memo;
        debt.sourcePurchaseId=purchase.id;
        debt.autoCardReceivable=true;
      }
      keep.push(debt.id);
    });

    existing.forEach(debt=>{
      if(keep.includes(debt.id))return;
      if(cardReceivableProcessed367(debt)===0){
        state.debts=state.debts.filter(item=>item.id!==debt.id);
      }
    });
    syncPurchaseMetaFromDebts4723(purchase,keep);
  }

  // 새 카드사용은 비우고, 수정은 연결된 받을 돈을 전부 다시 채웁니다.
  if(typeof openPurchaseModal==='function'){
    const openPurchaseModalBefore4723=openPurchaseModal;
    openPurchaseModal=function(...args){
      const result=openPurchaseModalBefore4723.apply(this,args);
      setTimeout(()=>{
        resetMultiEntries4723();
        if(typeof updatePurchaseReimbursementUI367==='function')updatePurchaseReimbursementUI367();
      },0);
      return result;
    };
  }
  if(typeof editPurchase==='function'){
    const editPurchaseBefore4723=editPurchase;
    editPurchase=function(id){
      const purchase=purchaseById(id);
      const result=editPurchaseBefore4723.apply(this,arguments);
      setTimeout(()=>populateMultiEntries4723(purchase),0);
      return result;
    };
  }

  // 저장 전 다건 전체를 검증하고, 기존 저장이 끝난 뒤 추가 건을 생성/수정/삭제합니다.
  const purchaseForm=document.getElementById('purchaseForm');
  let pendingMultiReimbursement4723=null;
  purchaseForm?.addEventListener('submit',event=>{
    ensureReimbursementEntries4723();
    const enabled=Boolean(document.getElementById('purchaseReimbursementEnabled367')?.checked);
    const purchaseId=document.getElementById('purchaseId')?.value||'';
    const oldPurchase=purchaseId?purchaseById(purchaseId):null;
    const entries=reimbursementFormEntries4723();
    const oldDebts=linkedReceivableDebts4723(oldPurchase);
    const keepIds=new Set(entries.map(item=>item.debtId).filter(Boolean));

    if(enabled){
      for(let i=0;i<entries.length;i+=1){
        const entry=entries[i];
        if(!entry.person||entry.amount<=0){
          event.preventDefault();
          event.stopImmediatePropagation();
          alert(`${i+1}번째 받을 돈의 사람·기관과 금액을 입력해주세요.`);
          pendingMultiReimbursement4723=null;
          return;
        }
        const oldDebt=entry.debtId?(state.debts||[]).find(item=>item.id===entry.debtId):null;
        if(oldDebt&&entry.amount<cardReceivableProcessed367(oldDebt)){
          event.preventDefault();
          event.stopImmediatePropagation();
          alert(`${entry.person} 받을 돈은 이미 처리된 금액보다 작게 변경할 수 없습니다.`);
          pendingMultiReimbursement4723=null;
          return;
        }
      }
      const removedProcessed=oldDebts.find(debt=>!keepIds.has(debt.id)&&cardReceivableProcessed367(debt)>0);
      if(removedProcessed){
        event.preventDefault();
        event.stopImmediatePropagation();
        alert(`${removedProcessed.person} 받을 돈은 이미 입금 처리하거나 받지 않기로 한 기록이 있어 삭제할 수 없습니다.`);
        pendingMultiReimbursement4723=null;
        return;
      }
    }else{
      const processed=oldDebts.find(debt=>cardReceivableProcessed367(debt)>0);
      if(processed){
        event.preventDefault();
        event.stopImmediatePropagation();
        alert(`${processed.person} 받을 돈에 이미 처리된 내역이 있어 받을 돈 연결을 해제할 수 없습니다.`);
        pendingMultiReimbursement4723=null;
        return;
      }
    }

    pendingMultiReimbursement4723={
      enabled,
      entries,
      purchaseId,
      beforeIds:new Set((state.purchases||[]).map(item=>item.id)),
      date:document.getElementById('purchaseDate')?.value||'',
      merchant:document.getElementById('purchaseMerchant')?.value?.trim()||'',
      total:Number(parseMoney(document.getElementById('purchaseAmount')?.value||0))
    };
  },true);

  purchaseForm?.addEventListener('submit',()=>{
    const pending=pendingMultiReimbursement4723;
    pendingMultiReimbursement4723=null;
    if(!pending)return;
    let purchase=pending.purchaseId?purchaseById(pending.purchaseId):null;
    if(!purchase){
      const fresh=(state.purchases||[]).filter(item=>!pending.beforeIds.has(item.id));
      purchase=fresh.find(item=>(item.date||'')===pending.date&&String(item.merchant||'')===pending.merchant&&Number(item.totalAmount||0)===pending.total)||fresh[fresh.length-1];
    }
    if(!purchase)return;
    // 첫 행의 debtId는 기존 36.7 저장 과정에서 새로 생성될 수 있으므로 저장 직후 ID를 보정합니다.
    const entries=pending.entries.map((entry,index)=>index===0&& !entry.debtId
      ?{...entry,debtId:purchase.reimbursementDebtId||''}
      :entry
    );
    syncMultiReceivables4723(purchase,entries,pending.enabled);
    saveState();
  });

  // 받을 돈 메뉴에서 한 건을 수정해도 같은 카드사용에 연결된 다른 건은 그대로 유지합니다.
  document.getElementById('debtForm')?.addEventListener('submit',()=>{
    setTimeout(()=>{
      const id=document.getElementById('debtId')?.value||'';
      const debt=(state.debts||[]).find(item=>item.id===id);
      if(!debt?.autoCardReceivable||!debt.sourcePurchaseId)return;
      const purchase=purchaseById(debt.sourcePurchaseId);
      if(!purchase)return;
      syncPurchaseMetaFromDebts4723(purchase,purchase.reimbursementDebtIds4723);
      saveState();
    },0);
  });

  // 받을 돈 한 건 삭제 시 다른 연결 건이 있으면 카드 사용의 받을 돈 연결을 유지합니다.
  if(typeof deleteDebt==='function'){
    const deleteDebtBefore4723=deleteDebt;
    deleteDebt=function(id){
      const before=(state.debts||[]).find(item=>item.id===id);
      const purchaseId=before?.autoCardReceivable?before.sourcePurchaseId:'';
      const result=deleteDebtBefore4723.apply(this,arguments);
      if(purchaseId&&!(state.debts||[]).some(item=>item.id===id)){
        const purchase=purchaseById(purchaseId);
        if(purchase){
          syncPurchaseMetaFromDebts4723(purchase,purchase.reimbursementDebtIds4723);
          saveState();
        }
      }
      return result;
    };
  }

  // 카드사용 삭제 시 연결된 받을 돈 여러 건도 각각 기존 원칙대로 처리합니다.
  if(typeof deletePurchase==='function'){
    const deletePurchaseBefore4723=deletePurchase;
    deletePurchase=function(id){
      const purchase=purchaseById(id);
      const linked=linkedReceivableDebts4723(purchase);
      const result=deletePurchaseBefore4723.apply(this,arguments);
      if(purchaseById(id))return result;
      linked.forEach(debt=>{
        const current=(state.debts||[]).find(item=>item.id===debt.id);
        if(!current)return;
        if(cardReceivableProcessed367(current)>0){
          current.autoCardReceivable=false;
          current.sourcePurchaseId='';
          if(!String(current.memo||'').includes('연결된 카드 사용내역 삭제됨')){
            current.memo=[current.memo||'','연결된 카드 사용내역 삭제됨'].filter(Boolean).join(' · ');
          }
        }else{
          state.debts=state.debts.filter(item=>item.id!==current.id);
        }
      });
      saveState();
      return result;
    };
  }

  // 카드사용/All 표시에는 여러 받을 돈의 합계 상태를 보여줍니다.
  if(typeof cardReimbursementLabel367==='function'){
    cardReimbursementLabel367=function(purchase){
      const debts=linkedReceivableDebts4723(purchase);
      if(!debts.length)return '';
      const total=debts.reduce((sum,debt)=>sum+Number(debt.amount||0),0);
      const remaining=debts.reduce((sum,debt)=>sum+Math.max(0,Number(typeof debtRemaining==='function'?debtRemaining(debt):debt.amount||0)),0);
      if(debts.length===1){
        const debt=debts[0];
        return remaining>0
          ?`받을 돈 · ${debt.person} · 남은 ${won(remaining)} / 총 ${won(total)}`
          :`돌려받기 완료 · ${debt.person} · ${won(total)}`;
      }
      return remaining>0
        ?`받을 돈 ${debts.length}건 · 남은 ${won(remaining)} / 총 ${won(total)}`
        :`돌려받기 완료 ${debts.length}건 · ${won(total)}`;
    };
  }

  // 현재 메모리의 기존 단일 건도 47.33 배열 메타로 정리합니다.
  (state.purchases||[]).forEach(purchase=>{
    const debts=linkedReceivableDebts4723(purchase);
    if(debts.length)syncPurchaseMetaFromDebts4723(purchase,purchase.reimbursementDebtIds4723);
  });

  // 47.33 표시/백업 버전. 47.22의 최종 버전 감시 값도 파일 자체에서 47.33으로 갱신되어 충돌하지 않습니다.
  function forceVersion4723(){
    const target=`가계부 ${VERSION4723}차`;
    if(document.title!==target)document.title=target;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4723}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){
      const p=box.querySelector('p');
      const b=box.querySelector('.badge');
      if(p)p.innerHTML=`<b>가계부 ${VERSION4723}차</b>가 적용되어 있습니다. 카드 대신 결제에서 받을 사람·기관, 받을 금액, 받기로 한 날을 여러 건 추가할 수 있고 각 건은 받을 돈에 별도로 연결됩니다.`;
      if(b)b.textContent=`현재 버전 ${VERSION4723}차`;
    }
  }
  if(typeof buildBackup27==='function'){
    const buildBackupBefore4723=buildBackup27;
    buildBackup27=function(scope='all'){
      const data=buildBackupBefore4723(scope);
      if(data&&typeof data==='object')data.backupVersion=VERSION4723;
      return data;
    };
  }

  ensureReimbursementEntries4723();
  if(typeof installMoneyInputs==='function')installMoneyInputs();
  forceVersion4723();
  window.addEventListener('load',()=>setTimeout(()=>{
    ensureReimbursementEntries4723();
    if(typeof installMoneyInputs==='function')installMoneyInputs();
    forceVersion4723();
  },520));
})();
;

/* ---- [167] v4724-cashflow-reimbursement-script ---- */
(()=>{
  const VERSION4724='52';

  function money4724(value){
    const n=typeof parseMoney==='function'?parseMoney(value??0):Number(String(value??'').replace(/[^0-9.-]/g,''));
    return Number.isFinite(n)?Math.max(0,n):0;
  }
  function processed4724(debt){
    if(!debt)return 0;
    return (debt.payments||[]).reduce((sum,row)=>sum+Number(row.amount||0),0)+Number(debt.waivedAmount||0);
  }
  function flowFor4724(flowOrId){
    return typeof flowOrId==='string'?(state.cashflows||[]).find(row=>row.id===flowOrId):flowOrId;
  }
  function linkedExpenseDebts4724(flowOrId){
    const flow=flowFor4724(flowOrId);
    if(!flow)return [];
    const order=Array.isArray(flow.reimbursementDebtIds4724)?flow.reimbursementDebtIds4724.filter(Boolean):[];
    const orderMap=new Map(order.map((id,index)=>[id,index]));
    return (state.debts||[]).filter(debt=>
      order.includes(debt.id)||(debt.autoExpenseReceivable4724&&debt.sourceExpenseCashflowId4724===flow.id)
    ).sort((a,b)=>(orderMap.get(a.id)??999999)-(orderMap.get(b.id)??999999));
  }
  function expenseReimbursementPromised4724(flow){
    const debts=linkedExpenseDebts4724(flow);
    if(debts.length)return debts.reduce((sum,debt)=>sum+Math.max(0,Number(debt.amount||0)),0);
    if(Array.isArray(flow?.reimbursements4724))return flow.reimbursements4724.reduce((sum,row)=>sum+Math.max(0,Number(row.amount||0)),0);
    return Math.max(0,Number(flow?.reimbursementTotalAmount4724||0));
  }
  function legacyMode4724(total,receive){
    if(receive===total)return 'none';
    return receive<total?'include':'exclude';
  }
  function expenseBudgetMode4724(flow,total,receive){
    const stored=flow?.reimbursementBudgetDifferenceMode4724;
    if(stored==='include'||stored==='exclude')return stored;
    return legacyMode4724(total,receive);
  }
  function cashflowBudgetSpend4724(flow){
    if(!flow||flow.type!=='expense')return Math.max(0,Number(flow?.amount||0));
    const total=Math.max(0,Number(flow.amount||0));
    const debts=linkedExpenseDebts4724(flow);
    const enabled=Boolean(flow.reimbursementEnabled4724||debts.length);
    if(!enabled)return total;
    const receive=expenseReimbursementPromised4724(flow);
    if(total===receive)return 0;
    return expenseBudgetMode4724(flow,total,receive)==='include'?total-receive:0;
  }
  window.cashflowBudgetSpend4724=cashflowBudgetSpend4724;

  function ensureCashflowReimbursementUI4724(){
    const form=document.getElementById('cashflowForm');
    const grid=form?.querySelector('.form-grid');
    const memo=document.getElementById('cashflowMemo')?.parentElement;
    if(!grid||!memo)return null;
    let toggle=document.getElementById('cashflowReimbursementToggle4724');
    if(toggle)return toggle;

    toggle=document.createElement('div');
    toggle.id='cashflowReimbursementToggle4724';
    toggle.className='full cashflow-reimbursement-toggle-4724';
    toggle.innerHTML=`<label class="cashflow-reimbursement-check-4724"><input id="cashflowReimbursementEnabled4724" type="checkbox"><span>나중에 돈으로 받을 금액 있음</span></label><div class="hint">직접지출 금액은 통장에서 전액 빠지고, 받을 금액은 받을 돈으로 따로 관리됩니다. 여러 사람·기관에 나눠 받을 수도 있습니다.</div>`;

    const fields=document.createElement('div');
    fields.id='cashflowReimbursementFields4724';
    fields.className='full cashflow-reimbursement-fields-4724';
    fields.hidden=true;
    fields.innerHTML=`
      <div class="cashflow-reimbursement-entries-4724" id="cashflowReimbursementEntries4724"></div>
      <div class="cashflow-reimbursement-add-row-4724"><button type="button" class="cashflow-reimbursement-add-4724" id="cashflowReimbursementAdd4724">＋ 받을 돈 추가</button></div>
      <div class="cashflow-reimbursement-summary-4724" id="cashflowReimbursementSummary4724">받을 돈을 입력하면 건별로 받을 돈 메뉴에 자동 등록됩니다.</div>
      <div class="cashflow-reimbursement-budget-4724" id="cashflowReimbursementBudget4724" hidden>
        <label class="cashflow-reimbursement-budget-check-4724"><input type="checkbox" id="cashflowReimbursementBudgetInclude4724"><span>직접지출 금액과 받을 돈의 차액을 이번 달 예산에 반영</span></label>
        <div class="cashflow-reimbursement-budget-hint-4724">체크하면 직접지출 금액 − 받을 돈 합계의 차액만 생활비·선택한 예산에 반영됩니다. 체크하지 않으면 이 대신결제 건은 예산에서 제외합니다.</div>
        <div class="cashflow-reimbursement-budget-preview-4724" id="cashflowReimbursementBudgetPreview4724"></div>
      </div>`;
    grid.insertBefore(toggle,memo);
    grid.insertBefore(fields,memo);

    document.getElementById('cashflowReimbursementEnabled4724')?.addEventListener('change',event=>{
      if(event.currentTarget.checked){
        const cards=entryCards4724();
        if(cards.length===1){
          const amount=cards[0].querySelector('.cashflow-reimbursement-amount-4724');
          if(amount&&!money4724(amount.value)){
            amount.value=String(money4724(document.getElementById('cashflowAmount')?.value||0)||'');
            amount.dataset.auto4724='1';
          }
        }
      }
      updateCashflowReimbursementUI4724();
    });
    document.getElementById('cashflowReimbursementAdd4724')?.addEventListener('click',()=>{
      document.getElementById('cashflowReimbursementEntries4724')?.appendChild(createEntry4724());
      refreshEntryTitles4724();
      if(typeof installMoneyInputs==='function')installMoneyInputs();
      updateCashflowReimbursementUI4724();
      entryCards4724().at(-1)?.querySelector('.cashflow-reimbursement-person-4724')?.focus();
    });
    document.getElementById('cashflowReimbursementBudgetInclude4724')?.addEventListener('change',event=>{
      event.currentTarget.dataset.userSet4724='1';
      updateCashflowReimbursementUI4724();
    });
    if(!entryCards4724().length)document.getElementById('cashflowReimbursementEntries4724')?.appendChild(createEntry4724());
    if(typeof installMoneyInputs==='function')installMoneyInputs();
    return toggle;
  }

  function entryCards4724(){return [...document.querySelectorAll('#cashflowReimbursementEntries4724 .cashflow-reimbursement-entry-4724')];}
  function entryData4724(card){
    return {
      debtId:card?.dataset.debtId4724||'',
      person:card?.querySelector('.cashflow-reimbursement-person-4724')?.value?.trim()||'',
      amount:money4724(card?.querySelector('.cashflow-reimbursement-amount-4724')?.value||0),
      dueDate:card?.querySelector('.cashflow-reimbursement-due-4724')?.value||''
    };
  }
  function formEntries4724(){return entryCards4724().map(entryData4724);}
  function formTotal4724(){return document.getElementById('cashflowReimbursementEnabled4724')?.checked?formEntries4724().reduce((sum,row)=>sum+Number(row.amount||0),0):0;}
  function refreshEntryTitles4724(){
    const cards=entryCards4724();
    cards.forEach((card,index)=>{
      const title=card.querySelector('[data-title4724]');if(title)title.textContent=`받을 돈 ${index+1}`;
      const remove=card.querySelector('.cashflow-reimbursement-remove-4724');if(remove)remove.hidden=cards.length<=1;
    });
  }
  function createEntry4724(data={}){
    const card=document.createElement('div');
    card.className='cashflow-reimbursement-entry-4724';
    card.dataset.debtId4724=data.debtId||'';
    card.innerHTML=`<div class="cashflow-reimbursement-entry-head-4724"><span data-title4724>받을 돈</span><button type="button" class="cashflow-reimbursement-remove-4724">삭제</button></div><div class="cashflow-reimbursement-entry-grid-4724"><div><label>받을 사람·기관</label><input class="cashflow-reimbursement-person-4724" inputmode="text" lang="ko" placeholder="예: 아빠, 회사, 모임"></div><div><label>받을 금액</label><input class="money-input cashflow-reimbursement-amount-4724" inputmode="numeric" placeholder="50,000" type="text"></div><div><label>받기로 한 날</label><input class="cashflow-reimbursement-due-4724" type="date"></div></div>`;
    card.querySelector('.cashflow-reimbursement-person-4724').value=data.person||'';
    card.querySelector('.cashflow-reimbursement-amount-4724').value=data.amount?String(data.amount):'';
    card.querySelector('.cashflow-reimbursement-due-4724').value=data.dueDate||'';
    card.querySelector('.cashflow-reimbursement-remove-4724').addEventListener('click',()=>removeEntry4724(card));
    card.querySelectorAll('input').forEach(input=>input.addEventListener(input.type==='date'?'change':'input',()=>{
      if(input.classList.contains('cashflow-reimbursement-amount-4724'))delete input.dataset.auto4724;
      updateCashflowReimbursementUI4724();
    }));
    return card;
  }
  function removeEntry4724(card){
    const cards=entryCards4724();if(cards.length<=1)return;
    const data=entryData4724(card);
    const debt=data.debtId?(state.debts||[]).find(row=>row.id===data.debtId):null;
    if(debt&&processed4724(debt)>0){alert('이미 입금 처리하거나 완료 처리된 받을 돈은 직접지출 수정화면에서 삭제할 수 없습니다.');return;}
    card.remove();refreshEntryTitles4724();updateCashflowReimbursementUI4724();
  }
  function resetEntries4724(){
    ensureCashflowReimbursementUI4724();
    const holder=document.getElementById('cashflowReimbursementEntries4724');
    if(!holder)return;
    holder.innerHTML='';holder.appendChild(createEntry4724());refreshEntryTitles4724();
    const toggle=document.getElementById('cashflowReimbursementEnabled4724');if(toggle)toggle.checked=false;
    const cb=document.getElementById('cashflowReimbursementBudgetInclude4724');if(cb){cb.checked=false;delete cb.dataset.userSet4724;}
    updateCashflowReimbursementUI4724();
  }
  function modeFromForm4724(){
    const enabled=Boolean(document.getElementById('cashflowReimbursementEnabled4724')?.checked);
    const total=money4724(document.getElementById('cashflowAmount')?.value||0),receive=formTotal4724();
    if(!enabled||total===receive)return 'none';
    return document.getElementById('cashflowReimbursementBudgetInclude4724')?.checked?'include':'exclude';
  }
  function updateCashflowReimbursementUI4724(preferredMode){
    ensureCashflowReimbursementUI4724();
    const type=document.getElementById('cashflowType')?.value||'';
    const toggleWrap=document.getElementById('cashflowReimbursementToggle4724');
    const enabled=document.getElementById('cashflowReimbursementEnabled4724');
    const fields=document.getElementById('cashflowReimbursementFields4724');
    const applicable=type==='expense';
    // 47.94: 대여금 분류에도 체크박스를 사용할 수 있고, 받을 돈은 중복되지 않습니다.
    const selectedCat=applicable&&typeof selectedCategory==='function'
      ?selectedCategory(document.getElementById('cashflowMajor'),document.getElementById('cashflowSub')):null;
    const isLoan=selectedCat?.subCategory==='대여금'||selectedCat?.majorCategory==='대여금';
    const guidance=toggleWrap?.querySelector('.hint');
    if(guidance)guidance.textContent=isLoan
      ?'대여금은 받을 돈이 자동으로 등록됩니다. 체크하면 아래의 사람·기관·금액·약속일을 사용하며 별도의 대여금 받을 돈을 중복 생성하지 않습니다.'
      :'직접지출 금액은 통장에서 전액 빠지고, 받을 금액은 받을 돈으로 따로 관리됩니다. 여러 사람·기관에 나눠 받을 수도 있습니다.';
    if(toggleWrap)toggleWrap.hidden=!applicable;
    if(!applicable&&enabled)enabled.checked=false;
    if(fields)fields.hidden=!(applicable&&enabled?.checked);
    if(!applicable||!enabled?.checked){
      try{if(typeof updateBudgetBalancePreview391==='function')updateBudgetBalancePreview391('cashflow');}catch(error){}
      return;
    }
    const entries=formEntries4724();
    const receive=entries.reduce((sum,row)=>sum+Number(row.amount||0),0);
    const total=money4724(document.getElementById('cashflowAmount')?.value||0);
    const summary=document.getElementById('cashflowReimbursementSummary4724');
    if(summary)summary.innerHTML=`통장에서는 <b>${won(total)}</b> 전체가 출금되고, 받을 돈 <b>${entries.length}건 · ${won(receive)}</b>이 별도로 등록됩니다.<br>입금받을 때 통장 잔액에는 반영되지만 월 소득에는 포함되지 않습니다.`;
    const wrap=document.getElementById('cashflowReimbursementBudget4724');
    const checkbox=document.getElementById('cashflowReimbursementBudgetInclude4724');
    const preview=document.getElementById('cashflowReimbursementBudgetPreview4724');
    const show=total>0&&receive>0&&total!==receive;
    if(wrap)wrap.hidden=!show;
    if(show&&checkbox){
      if(preferredMode==='include'||preferredMode==='exclude'){
        checkbox.checked=preferredMode==='include';checkbox.dataset.userSet4724='1';
      }else if(checkbox.dataset.userSet4724!=='1')checkbox.checked=legacyMode4724(total,receive)==='include';
      const diff=receive-total,gap=Math.abs(diff);
      preview?.classList.remove('plus-4724','minus-4724');
      if(preview){
        if(!checkbox.checked)preview.textContent=`차액 ${won(gap)}은 이번 달 예산에 반영하지 않습니다.`;
        else if(diff>0){preview.classList.add('plus-4724');preview.textContent=`받을 돈이 직접지출보다 ${won(gap)} 많아 이번 달 남은 예산이 ${won(gap)} 늘어납니다.`;}
        else{preview.classList.add('minus-4724');preview.textContent=`직접지출이 받을 돈보다 ${won(gap)} 많아 이번 달 예산에서 ${won(gap)} 사용한 것으로 반영됩니다.`;}
      }
    }else if(checkbox){checkbox.checked=false;delete checkbox.dataset.userSet4724;if(preview)preview.textContent='';}
    refreshEntryTitles4724();
    try{if(typeof updateBudgetBalancePreview391==='function')updateBudgetBalancePreview391('cashflow');}catch(error){}
  }
  window.updateCashflowReimbursementUI4724=updateCashflowReimbursementUI4724;

  function populateEntries4724(flow){
    resetEntries4724();
    const debts=linkedExpenseDebts4724(flow);
    const stored=debts.length?debts:(Array.isArray(flow?.reimbursements4724)?flow.reimbursements4724:[]);
    const enabled=Boolean(flow?.reimbursementEnabled4724||stored.length);
    const toggle=document.getElementById('cashflowReimbursementEnabled4724');if(toggle)toggle.checked=enabled;
    const holder=document.getElementById('cashflowReimbursementEntries4724');
    if(stored.length&&holder){
      holder.innerHTML='';
      stored.forEach(row=>holder.appendChild(createEntry4724({debtId:row.id||row.debtId||'',person:row.person||'',amount:Number(row.amount||0),dueDate:row.dueDate||''})));
    }
    refreshEntryTitles4724();
    updateCashflowReimbursementUI4724(flow?.reimbursementBudgetDifferenceMode4724);
    if(typeof installMoneyInputs==='function')installMoneyInputs();
  }

  function syncFlowMeta4724(flow,preferredOrder){
    if(!flow)return;
    if(Array.isArray(preferredOrder))flow.reimbursementDebtIds4724=preferredOrder.filter(Boolean);
    const debts=linkedExpenseDebts4724(flow);
    if(!debts.length){
      flow.reimbursementEnabled4724=false;flow.reimbursementDebtIds4724=[];flow.reimbursements4724=[];flow.reimbursementTotalAmount4724=0;delete flow.reimbursementBudgetDifferenceMode4724;return;
    }
    const ids=debts.map(row=>row.id);
    flow.reimbursementEnabled4724=true;flow.reimbursementDebtIds4724=ids;
    flow.reimbursements4724=debts.map(row=>({debtId:row.id,person:row.person||'',amount:Number(row.amount||0),dueDate:row.dueDate||''}));
    flow.reimbursementTotalAmount4724=debts.reduce((sum,row)=>sum+Number(row.amount||0),0);
  }
  function syncExpenseReceivables4724(flow,entries,enabled,mode){
    if(!flow)return;
    const existing=linkedExpenseDebts4724(flow);
    if(!enabled){
      existing.forEach(debt=>{if(processed4724(debt)===0)state.debts=state.debts.filter(row=>row.id!==debt.id)});
      syncFlowMeta4724(flow,[]);return;
    }
    const account=typeof accountById==='function'?accountById(flow.accountId):null;
    const title=`${flow.description||'직접지출'} 대신 결제`;
    const memo=[`${account?.name||'통장'}에서 먼저 지출`,flow.memo||''].filter(Boolean).join(' · ');
    const keep=[];
    entries.forEach(entry=>{
      let debt=entry.debtId?(state.debts||[]).find(row=>row.id===entry.debtId):null;
      if(!debt)debt=existing.find(row=>!keep.includes(row.id)&&row.person===entry.person&&Number(row.amount||0)===Number(entry.amount||0))||null;
      if(!debt){
        debt={id:uid('debt'),type:'receivable',person:entry.person,title,amount:Number(entry.amount||0),originalAmount:Number(entry.amount||0),date:flow.date,dueDate:entry.dueDate||'',memo,payments:[],waivedAmount:0,closedReason:'',closedDate:'',sourceCashflowId:'',sourceExpenseCashflowId4724:flow.id,autoExpenseReceivable4724:true,purposeFundId:'',purposeMonth:'',autoPurposeReceivable:false};
        state.debts=[...(state.debts||[]),debt];
      }else{
        const processed=processed4724(debt);debt.type='receivable';debt.person=entry.person;debt.title=title;debt.amount=Number(entry.amount||0);if(processed===0)debt.originalAmount=Number(entry.amount||0);debt.date=flow.date;debt.dueDate=entry.dueDate||'';debt.memo=memo;debt.sourceCashflowId='';debt.sourceExpenseCashflowId4724=flow.id;debt.autoExpenseReceivable4724=true;
      }
      keep.push(debt.id);
    });
    existing.forEach(debt=>{if(!keep.includes(debt.id)&&processed4724(debt)===0)state.debts=state.debts.filter(row=>row.id!==debt.id)});
    syncFlowMeta4724(flow,keep);
    if(mode==='include'||mode==='exclude')flow.reimbursementBudgetDifferenceMode4724=mode;else delete flow.reimbursementBudgetDifferenceMode4724;
  }

  // 폼 열기/수정과 구분 변경에 직접지출 받을 돈 UI를 연결합니다.
  if(typeof updateCashflowUI==='function'){
    const before=updateCashflowUI;updateCashflowUI=function(...args){const result=before.apply(this,args);setTimeout(()=>updateCashflowReimbursementUI4724(),0);return result;};
  }
  if(typeof openCashflowModal==='function'){
    const before=openCashflowModal;openCashflowModal=function(type='income'){const result=before.apply(this,arguments);setTimeout(()=>{ensureCashflowReimbursementUI4724();resetEntries4724();updateCashflowReimbursementUI4724();},0);return result;};
  }
  if(typeof editCashflow==='function'){
    const before=editCashflow;editCashflow=function(id){const flow=(state.cashflows||[]).find(row=>row.id===id);const result=before.apply(this,arguments);if(flow?.type==='expense')setTimeout(()=>{if(document.getElementById('cashflowId')?.value===id)populateEntries4724(flow);},0);return result;};
  }
  document.getElementById('cashflowType')?.addEventListener('change',()=>setTimeout(updateCashflowReimbursementUI4724,0));
  document.getElementById('cashflowAmount')?.addEventListener('input',()=>{
    const cards=entryCards4724();
    if(document.getElementById('cashflowReimbursementEnabled4724')?.checked&&cards.length===1){const amount=cards[0].querySelector('.cashflow-reimbursement-amount-4724');if(amount?.dataset.auto4724==='1')amount.value=String(money4724(document.getElementById('cashflowAmount')?.value||0)||'');}
    updateCashflowReimbursementUI4724();
  });

  // 저장 전 검증 → 원래 직접지출 저장 → 받을 돈 여러 건 연결 순서로 처리합니다.
  const cashflowForm=document.getElementById('cashflowForm');
  let pending4724=null;
  cashflowForm?.addEventListener('submit',event=>{
    ensureCashflowReimbursementUI4724();
    const id=document.getElementById('cashflowId')?.value||'';
    const oldFlow=id?(state.cashflows||[]).find(row=>row.id===id):null;
    const type=document.getElementById('cashflowType')?.value||'';
    const enabled=type==='expense'&&Boolean(document.getElementById('cashflowReimbursementEnabled4724')?.checked);
    const entries=formEntries4724();
    const oldDebts=linkedExpenseDebts4724(oldFlow);
    const keep=new Set(entries.map(row=>row.debtId).filter(Boolean));
    if(enabled){
      for(let i=0;i<entries.length;i+=1){const row=entries[i];if(!row.person||row.amount<=0){event.preventDefault();event.stopImmediatePropagation();alert(`${i+1}번째 받을 돈의 사람·기관과 금액을 입력해주세요.`);pending4724=null;return;}const debt=row.debtId?(state.debts||[]).find(item=>item.id===row.debtId):null;if(debt&&row.amount<processed4724(debt)){event.preventDefault();event.stopImmediatePropagation();alert(`${row.person} 받을 돈은 이미 처리된 금액보다 작게 변경할 수 없습니다.`);pending4724=null;return;}}
      const removed=oldDebts.find(debt=>!keep.has(debt.id)&&processed4724(debt)>0);if(removed){event.preventDefault();event.stopImmediatePropagation();alert(`${removed.person} 받을 돈은 이미 입금 처리하거나 완료 처리된 기록이 있어 삭제할 수 없습니다.`);pending4724=null;return;}
    }else{
      const processed=oldDebts.find(debt=>processed4724(debt)>0);if(processed){event.preventDefault();event.stopImmediatePropagation();alert(`${processed.person} 받을 돈에 이미 처리된 내역이 있어 받을 돈 연결을 해제하거나 직접지출이 아닌 거래로 바꿀 수 없습니다.`);pending4724=null;return;}
    }
    pending4724={id,type,enabled,entries,mode:modeFromForm4724(),beforeIds:new Set((state.cashflows||[]).map(row=>row.id)),date:document.getElementById('cashflowDate')?.value||'',description:document.getElementById('cashflowDescription')?.value?.trim()||'',amount:money4724(document.getElementById('cashflowAmount')?.value||0)};
  },true);
  cashflowForm?.addEventListener('submit',()=>{
    const pending=pending4724;pending4724=null;if(!pending)return;
    let flow=pending.id?(state.cashflows||[]).find(row=>row.id===pending.id):null;
    if(!flow){const fresh=(state.cashflows||[]).filter(row=>!pending.beforeIds.has(row.id));flow=fresh.find(row=>row.type===pending.type&&(row.date||'')===pending.date&&String(row.description||'')===pending.description&&Number(row.amount||0)===pending.amount)||fresh.at(-1);}
    if(!flow)return;
    if(flow.type!=='expense'){syncExpenseReceivables4724(flow,[],false,'none');saveState();return;}
    syncExpenseReceivables4724(flow,pending.entries,pending.enabled,pending.mode);saveState();
  });

  // 받을 돈 메뉴에서 수정 시 직접지출 연결 메타를 보존합니다.
  const debtForm=document.getElementById('debtForm');
  let debtPending4724=null;
  debtForm?.addEventListener('submit',()=>{
    const id=document.getElementById('debtId')?.value||'';const debt=(state.debts||[]).find(row=>row.id===id);
    debtPending4724=debt?.autoExpenseReceivable4724?{id,flowId:debt.sourceExpenseCashflowId4724}:null;
  },true);
  debtForm?.addEventListener('submit',()=>{
    const snap=debtPending4724;debtPending4724=null;if(!snap)return;
    const debt=(state.debts||[]).find(row=>row.id===snap.id);if(!debt)return;
    debt.autoExpenseReceivable4724=true;debt.sourceExpenseCashflowId4724=snap.flowId;debt.sourceCashflowId='';debt.type='receivable';
    const flow=(state.cashflows||[]).find(row=>row.id===snap.flowId);if(flow){syncFlowMeta4724(flow,flow.reimbursementDebtIds4724);saveState();}
  });

  if(typeof editDebt==='function'){
    const before=editDebt;editDebt=function(id){const debt=(state.debts||[]).find(row=>row.id===id);const result=before.apply(this,arguments);if(debt?.autoExpenseReceivable4724){const type=document.getElementById('debtType');if(type)type.disabled=true;const title=document.getElementById('debtModalTitle');if(title)title.textContent='직접지출 대신 결제 받을 돈 수정';}return result;};
  }
  if(typeof openDebtPaymentModal==='function'){
    const before=openDebtPaymentModal;openDebtPaymentModal=function(id){const debt=(state.debts||[]).find(row=>row.id===id);const result=before.apply(this,arguments);if(debt?.autoExpenseReceivable4724){const title=document.getElementById('debtPaymentTitle');const preview=document.getElementById('debtPaymentPreview');if(title)title.textContent='직접지출 대신 결제금 받기';if(preview)preview.innerHTML=`남은 금액 <b>${won(debtRemaining(debt))}</b><br>입금받은 금액은 선택한 통장 잔액에 반영되지만 월 소득에는 포함되지 않습니다.`;}return result;};
  }

  // 직접지출 삭제 시 연결 받을 돈도 안전하게 정리합니다.
  if(typeof deleteCashflow==='function'){
    const before=deleteCashflow;deleteCashflow=function(id){const flow=(state.cashflows||[]).find(row=>row.id===id);const debts=linkedExpenseDebts4724(flow);const result=before.apply(this,arguments);if((state.cashflows||[]).some(row=>row.id===id)||!debts.length)return result;debts.forEach(debt=>{const current=(state.debts||[]).find(row=>row.id===debt.id);if(!current)return;if(processed4724(current)>0){current.autoExpenseReceivable4724=false;current.sourceExpenseCashflowId4724='';if(!String(current.memo||'').includes('연결된 직접지출 삭제됨'))current.memo=[current.memo||'','연결된 직접지출 삭제됨'].filter(Boolean).join(' · ');}else state.debts=state.debts.filter(row=>row.id!==current.id);});saveState();return result;};
  }
  if(typeof deleteDebt==='function'){
    const before=deleteDebt;deleteDebt=function(id){const debt=(state.debts||[]).find(row=>row.id===id);if(!debt?.autoExpenseReceivable4724)return before.apply(this,arguments);if(processed4724(debt)>0){alert('이미 입금 처리하거나 완료 처리된 내역이 있어 삭제할 수 없습니다.');return;}if(!confirm('이 직접지출 대신 결제 받을 돈을 삭제할까요? 직접지출 기록은 그대로 유지됩니다.'))return;const flow=(state.cashflows||[]).find(row=>row.id===debt.sourceExpenseCashflowId4724);state.debts=state.debts.filter(row=>row.id!==id);if(flow)syncFlowMeta4724(flow,(flow.reimbursementDebtIds4724||[]).filter(debtId=>debtId!==id));saveState();};
  }

  // 받을 돈 목록에 출처 배지를 표시합니다.
  if(typeof renderDebts==='function'){
    const before=renderDebts;renderDebts=function(){const result=before.apply(this,arguments);document.querySelectorAll('#debtList .card-box').forEach(card=>{const strong=card.querySelector('.top strong');if(!strong)return;const text=strong.textContent||'';const debt=(state.debts||[]).find(row=>row.autoExpenseReceivable4724&&text.includes(row.person)&&text.includes(row.title));if(debt&&!strong.querySelector('.debt-expense-reimbursement-badge-4724')){const badge=document.createElement('span');badge.className='debt-expense-reimbursement-badge-4724';badge.textContent='직접지출 대신 결제';strong.appendChild(badge);}});return result;};
  }

  // 예산 계산은 실제 통장 출금 전체가 아니라 사용자가 선택한 직접지출-받을돈 차액 기준으로 반영합니다.
  if(typeof personalMonthExpense==='function'){
    const before=personalMonthExpense;personalMonthExpense=function(month){const base=Number(before(month)||0);const adjustment=(state.cashflows||[]).filter(flow=>flow.type==='expense'&&(flow.date||'').slice(0,7)===month&&(flow.budgetSource||'personal')==='personal'&&!flow.excludeFromExpense388&&(flow.reimbursementEnabled4724||linkedExpenseDebts4724(flow).length)).reduce((sum,flow)=>sum+(cashflowBudgetSpend4724(flow)-Number(flow.amount||0)),0);return base+adjustment;};
  }
  if(typeof purposeMonthExpenseRows282==='function'){
    const before=purposeMonthExpenseRows282;purposeMonthExpenseRows282=function(fundId,month){return (before(fundId,month)||[]).map(row=>{if(row.kind!=='cashflow')return row;const flow=(state.cashflows||[]).find(item=>item.id===row.id);if(!flow?.reimbursementEnabled4724&&!linkedExpenseDebts4724(flow).length)return row;return {...row,amount:cashflowBudgetSpend4724(flow)};});};
  }
  if(typeof purposeSpent282==='function')purposeSpent282=function(fundId,month){return purposeMonthExpenseRows282(fundId,month).reduce((sum,row)=>sum+Number(row.amount||0),0);};
  if(typeof purposeSpent==='function')purposeSpent=function(fundId,month){return typeof purposeSpent282==='function'?purposeSpent282(fundId,month):0;};
  if(typeof actualPurposeSpentMonth389==='function'){
    const before=actualPurposeSpentMonth389;actualPurposeSpentMonth389=function(month){const base=Number(before(month)||0);const adjustment=(state.cashflows||[]).filter(flow=>flow.type==='expense'&&(flow.date||'').slice(0,7)===month&&typeof purposeFundById==='function'&&purposeFundById(flow.budgetSource||'')&&(flow.reimbursementEnabled4724||linkedExpenseDebts4724(flow).length)).reduce((sum,flow)=>sum+(cashflowBudgetSpend4724(flow)-Number(flow.amount||0)),0);return base+adjustment;};
  }
  if(typeof mainDateMetrics361==='function'){
    const before=mainDateMetrics361;mainDateMetrics361=function(){const base=before();if(!base)return base;const flows=(state.cashflows||[]).filter(flow=>flow.type==='expense'&&(flow.date||'').slice(0,7)===base.month&&(flow.date||'')<=base.exact&&(flow.reimbursementEnabled4724||linkedExpenseDebts4724(flow).length));let personalAdj=0,purposeAdj=0;flows.forEach(flow=>{const diff=cashflowBudgetSpend4724(flow)-Number(flow.amount||0);if((flow.budgetSource||'personal')==='personal')personalAdj+=diff;else if(typeof purposeFundById==='function'&&purposeFundById(flow.budgetSource||''))purposeAdj+=diff;});const personalSpent=Number(base.personalSpent||0)+personalAdj;return {...base,personalSpent,purposeSpentTotal:Number(base.purposeSpentTotal||0)+purposeAdj,remainingBudget:Number(base.budgetBase||0)-personalSpent-Number(base.savingsPlanned||0)};};
  }
  if(typeof budgetUsageRows412==='function'){
    const before=budgetUsageRows412;budgetUsageRows412=function(month,type){return (before(month,type)||[]).map(row=>{if(row.kind==='card')return row;const flow=(state.cashflows||[]).find(item=>item.id===row.id);if(!flow||(!flow.reimbursementEnabled4724&&!linkedExpenseDebts4724(flow).length))return row;return {...row,budgetImpact412:cashflowBudgetSpend4724(flow)};}).filter(row=>Number(row.budgetImpact412||0)>0);};
  }
  if(typeof enteredBudgetDeduction391==='function'){
    const before=enteredBudgetDeduction391;enteredBudgetDeduction391=function(kind,source){if(kind!=='cashflow'||document.getElementById('cashflowType')?.value!=='expense'||!document.getElementById('cashflowReimbursementEnabled4724')?.checked)return before(kind,source);const total=money4724(document.getElementById('cashflowAmount')?.value||0),receive=formTotal4724(),mode=modeFromForm4724();return mode==='include'?total-receive:0;};
  }

  // 저장/복원에서 47.33 연결 메타가 사라지지 않게 보존합니다.
  if(typeof normalizeState==='function'){
    const before=normalizeState;normalizeState=function(raw){const normalized=before(raw);const flowRaw=new Map((Array.isArray(raw?.cashflows)?raw.cashflows:[]).map(row=>[row.id,row]));const debtRaw=new Map((Array.isArray(raw?.debts)?raw.debts:[]).map(row=>[row.id,row]));normalized.cashflows=(normalized.cashflows||[]).map(flow=>{const source=flowRaw.get(flow.id)||{};return {...flow,reimbursementEnabled4724:Boolean(source.reimbursementEnabled4724),reimbursementDebtIds4724:Array.isArray(source.reimbursementDebtIds4724)?source.reimbursementDebtIds4724.filter(Boolean):[],reimbursements4724:Array.isArray(source.reimbursements4724)?source.reimbursements4724.map(row=>({...row})):[],reimbursementTotalAmount4724:Number(source.reimbursementTotalAmount4724||0),...(source.reimbursementBudgetDifferenceMode4724==='include'||source.reimbursementBudgetDifferenceMode4724==='exclude'?{reimbursementBudgetDifferenceMode4724:source.reimbursementBudgetDifferenceMode4724}:{})};});normalized.debts=(normalized.debts||[]).map(debt=>{const source=debtRaw.get(debt.id)||{};return {...debt,autoExpenseReceivable4724:Boolean(source.autoExpenseReceivable4724),sourceExpenseCashflowId4724:source.sourceExpenseCashflowId4724||''};});return normalized;};
  }
  function restoreRaw4724(raw){if(!raw||typeof raw!=='object')return;const flowRaw=new Map((Array.isArray(raw.cashflows)?raw.cashflows:[]).map(row=>[row.id,row]));const debtRaw=new Map((Array.isArray(raw.debts)?raw.debts:[]).map(row=>[row.id,row]));state.cashflows=(state.cashflows||[]).map(flow=>{const source=flowRaw.get(flow.id)||{};return {...flow,reimbursementEnabled4724:Boolean(source.reimbursementEnabled4724||flow.reimbursementEnabled4724),reimbursementDebtIds4724:Array.isArray(source.reimbursementDebtIds4724)?source.reimbursementDebtIds4724.filter(Boolean):(flow.reimbursementDebtIds4724||[]),reimbursements4724:Array.isArray(source.reimbursements4724)?source.reimbursements4724.map(row=>({...row})):(flow.reimbursements4724||[]),reimbursementTotalAmount4724:Number(source.reimbursementTotalAmount4724||flow.reimbursementTotalAmount4724||0),...(source.reimbursementBudgetDifferenceMode4724==='include'||source.reimbursementBudgetDifferenceMode4724==='exclude'?{reimbursementBudgetDifferenceMode4724:source.reimbursementBudgetDifferenceMode4724}:{})};});state.debts=(state.debts||[]).map(debt=>{const source=debtRaw.get(debt.id)||{};return {...debt,autoExpenseReceivable4724:Boolean(source.autoExpenseReceivable4724||debt.autoExpenseReceivable4724),sourceExpenseCashflowId4724:source.sourceExpenseCashflowId4724||debt.sourceExpenseCashflowId4724||''};});}
  try{restoreRaw4724(JSON.parse(localStorage.getItem(STORE_KEY)||'null'));}catch(error){console.warn('47.33 직접지출 받을 돈 메타 복원 실패',error);}

  // 현재 자료의 연결 메타도 한 번 정리합니다.
  (state.cashflows||[]).forEach(flow=>{if(flow.reimbursementEnabled4724||linkedExpenseDebts4724(flow).length)syncFlowMeta4724(flow,flow.reimbursementDebtIds4724);});

  // 버전/백업/PWA 표시는 47.33로 최종 고정합니다.
  function forceVersion4724(){
    const target=`가계부 ${VERSION4724}차`;if(document.title!==target)document.title=target;document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4724}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');if(box){const p=box.querySelector('p'),b=box.querySelector('.badge');if(p)p.innerHTML=`<b>가계부 ${VERSION4724}차</b>가 적용되어 있습니다. 카드 사용뿐 아니라 직접지출에서도 나중에 받을 돈을 여러 건 연결해 관리할 수 있습니다.`;if(b)b.textContent=`현재 버전 ${VERSION4724}차`;}
  }
  if(typeof buildBackup27==='function'){const before=buildBackup27;buildBackup27=function(scope='all'){const data=before(scope);if(data&&typeof data==='object')data.backupVersion=VERSION4724;return data;};}

  ensureCashflowReimbursementUI4724();resetEntries4724();updateCashflowReimbursementUI4724();forceVersion4724();
  try{renderAll();renderDebts();renderTop();}catch(error){console.warn('47.33 초기 화면 갱신 오류',error);}
  window.addEventListener('load',()=>setTimeout(()=>{ensureCashflowReimbursementUI4724();updateCashflowReimbursementUI4724();forceVersion4724();},650));
  [1200,2600,4800].forEach(delay=>setTimeout(forceVersion4724,delay));
})();
;

/* ---- [168] v4725-statement-discount-script ---- */
(()=>{
  'use strict';
  const VERSION4725='52';

  function scheduleBase4725(schedule){
    return Math.max(0,Number(schedule?.statementBaseAmount4725??schedule?.amount??0)||0);
  }
  function scheduleDiscount4725(schedule){
    const base=scheduleBase4725(schedule);
    if(schedule?.statementAdjusted4725===true){
      const stored=Number(schedule.statementDiscount4725);
      if(Number.isFinite(stored))return Math.max(0,Math.min(base,stored));
      const after=Number(schedule.statementAmount4725);
      if(Number.isFinite(after))return Math.max(0,Math.min(base,base-after));
    }
    const legacy=Number(schedule?.statementDiscount4725||0);
    return Number.isFinite(legacy)?Math.max(0,Math.min(base,legacy)):0;
  }
  function formatInput4725(value){
    const n=Math.max(0,Math.round(Number(value||0)));
    return n.toLocaleString('ko-KR');
  }
  function rawSchedule4725(purchaseId,scheduleIndex){
    const purchase=typeof purchaseById==='function'?purchaseById(purchaseId):(state.purchases||[]).find(row=>row.id===purchaseId);
    if(!purchase)return {purchase:null,schedule:null};
    const index=Number(scheduleIndex);
    return {purchase,schedule:(purchase.schedules||[])[index]||null,index};
  }

  // 원 승인/할부금액은 그대로 보관하고, 카드값 계산에서만 할인 후 금액을 사용합니다.
  if(typeof allSchedules==='function'){
    const beforeAllSchedules4725=allSchedules;
    allSchedules=function(){
      return beforeAllSchedules4725().map(row=>{
        const base=Math.max(0,Number(row.amount||0));
        const discount=scheduleDiscount4725({...row,statementBaseAmount4725:base});
        const final=Math.max(0,base-discount);
        return {
          ...row,
          statementBaseAmount4725:base,
          statementDiscountEffective4725:discount,
          statementFinalAmount4725:final,
          amount:final
        };
      });
    };
  }

  // 원거래 금액을 수정해 할부 스케줄이 다시 만들어져도 입력한 할인금액은 유지합니다.
  if(typeof makeSchedules==='function'){
    const beforeMakeSchedules4725=makeSchedules;
    makeSchedules=function(date,card,total,count,old=[]){
      const result=beforeMakeSchedules4725(date,card,total,count,old);
      return result.map((row,index)=>{
        const prev=(old||[]).find(item=>Number(item.scheduleIndex)===index)||
          (old||[]).find(item=>item.billingMonth===row.billingMonth)||null;
        if(!prev)return row;
        const prevBase=Math.max(0,Number(prev.amount||0));
        const prevDiscount=prev.statementAdjusted4725===true
          ?Math.max(0,Number(prev.statementDiscount4725??(prevBase-Number(prev.statementAmount4725||0)))||0)
          :Math.max(0,Number(prev.statementDiscount4725||0)||0);
        const discount=Math.min(Math.max(0,Number(row.amount||0)),prevDiscount);
        if(discount<=0)return row;
        return {
          ...row,
          statementAdjusted4725:true,
          statementDiscount4725:discount,
          statementAmount4725:Math.max(0,Number(row.amount||0)-discount),
          statementEditedAt4725:prev.statementEditedAt4725||''
        };
      });
    };
  }

  function ensureStatementModal4725(){
    if(document.getElementById('statementAdjustModal4725'))return;
    const dialog=document.createElement('dialog');
    dialog.id='statementAdjustModal4725';
    dialog.innerHTML=`
      <form class="modal" id="statementAdjustForm4725">
        <div class="modal-head">
          <h2>카드 청구금액·할인 수정</h2>
          <button aria-label="닫기" class="icon-btn" type="button" onclick="closeDialog('statementAdjustModal4725')">×</button>
        </div>
        <input type="hidden" id="statementPurchaseId4725"/>
        <input type="hidden" id="statementScheduleIndex4725"/>
        <div class="form-grid">
          <div class="full preview" id="statementPurchaseInfo4725"></div>
          <div>
            <label>원래 결제예정 금액</label>
            <input class="money-input" id="statementBaseAmount4725" inputmode="numeric" type="text" readonly/>
            <div class="hint">원 승인금액/할부금액은 그대로 보존됩니다.</div>
          </div>
          <div>
            <label>청구할인 금액</label>
            <input class="money-input" id="statementDiscountAmount4725" inputmode="numeric" type="text"/>
            <div class="hint">할인금액을 입력하면 할인 후 금액이 자동 계산됩니다.</div>
          </div>
          <div>
            <label>할인 후 금액</label>
            <input class="money-input" id="statementFinalAmount4725" inputmode="numeric" type="text"/>
            <div class="hint">할인 후 금액을 입력하면 할인금액이 자동 계산됩니다.</div>
          </div>
          <div class="full statement-adjust-summary-4725">
            <div><span>원래 금액</span><b id="statementSummaryBase4725">0원</b></div>
            <div><span>청구할인</span><b id="statementSummaryDiscount4725">0원</b></div>
            <div><span>실제 카드값 반영</span><b id="statementSummaryFinal4725">0원</b></div>
          </div>
          <div class="full statement-adjust-warning-4725" id="statementPaidWarning4725"></div>
        </div>
        <div class="form-actions">
          <button class="ghost-btn" type="button" id="statementEditPurchase4725">원거래 수정</button>
          <button class="ghost-btn" type="button" id="statementResetDiscount4725">할인 초기화</button>
          <button class="primary-btn" type="submit">저장</button>
        </div>
      </form>`;
    document.body.appendChild(dialog);
    if(typeof installMoneyInputs==='function')installMoneyInputs();

    const discount=document.getElementById('statementDiscountAmount4725');
    const final=document.getElementById('statementFinalAmount4725');
    discount?.addEventListener('input',()=>syncStatementFields4725('discount'));
    final?.addEventListener('input',()=>syncStatementFields4725('final'));
    document.getElementById('statementResetDiscount4725')?.addEventListener('click',()=>{
      const base=Math.max(0,parseMoney(document.getElementById('statementBaseAmount4725')?.value||0));
      if(discount)discount.value='0';
      if(final)final.value=formatInput4725(base);
      syncStatementSummary4725(base,0,base);
    });
    document.getElementById('statementEditPurchase4725')?.addEventListener('click',()=>{
      const id=document.getElementById('statementPurchaseId4725')?.value||'';
      closeDialog('statementAdjustModal4725');
      if(id&&typeof editPurchase==='function')setTimeout(()=>editPurchase(id),0);
    });
    document.getElementById('statementAdjustForm4725')?.addEventListener('submit',saveStatementAdjustment4725);
  }

  function syncStatementSummary4725(base,discount,final){
    const set=(id,value)=>{const el=document.getElementById(id);if(el)el.textContent=won(Math.max(0,Number(value||0)));};
    set('statementSummaryBase4725',base);
    set('statementSummaryDiscount4725',discount);
    set('statementSummaryFinal4725',final);
  }
  function syncStatementFields4725(source){
    const base=Math.max(0,parseMoney(document.getElementById('statementBaseAmount4725')?.value||0));
    const discountEl=document.getElementById('statementDiscountAmount4725');
    const finalEl=document.getElementById('statementFinalAmount4725');
    let discount=0,final=base;
    if(source==='final'){
      final=Math.max(0,Math.min(base,parseMoney(finalEl?.value||0)));
      discount=base-final;
      if(discountEl)discountEl.value=formatInput4725(discount);
    }else{
      discount=Math.max(0,Math.min(base,parseMoney(discountEl?.value||0)));
      final=base-discount;
      if(finalEl)finalEl.value=formatInput4725(final);
    }
    syncStatementSummary4725(base,discount,final);
  }

  window.openStatementAdjustment4725=function(purchaseId,scheduleIndex){
    ensureStatementModal4725();
    const {purchase,schedule,index}=rawSchedule4725(purchaseId,scheduleIndex);
    if(!purchase||!schedule){alert('카드 사용내역을 찾지 못했습니다.');return;}
    const base=Math.max(0,Number(schedule.amount||0));
    const discount=scheduleDiscount4725({...schedule,statementBaseAmount4725:base});
    const final=Math.max(0,base-discount);
    document.getElementById('statementPurchaseId4725').value=purchase.id;
    document.getElementById('statementScheduleIndex4725').value=String(index);
    document.getElementById('statementBaseAmount4725').value=formatInput4725(base);
    document.getElementById('statementDiscountAmount4725').value=formatInput4725(discount);
    document.getElementById('statementFinalAmount4725').value=formatInput4725(final);
    const card=typeof cardById==='function'?cardById(purchase.cardId):null;
    const info=document.getElementById('statementPurchaseInfo4725');
    if(info)info.innerHTML=`<b>${esc(card?.name||'카드')} · ${esc(purchase.merchant||'사용처')}</b><br>${esc(purchase.date||'')} · ${esc(schedule.billingMonth||'')} 결제 · ${purchase.installmentMonths>1?`${index+1}/${purchase.installmentMonths}회`:'일시불'}`;
    const warning=document.getElementById('statementPaidWarning4725');
    if(warning)warning.innerHTML=schedule.paid
      ?`⚠ 이미 납부 완료 처리된 내역입니다. 저장하면 <b>통장 카드값 출금액과 잔액도 할인 후 금액 기준으로 다시 계산</b>됩니다.`
      :'할인 정보는 카드 사용 원금과 소비통계는 바꾸지 않고, 카드값 청구액·납부액에만 반영됩니다.';
    syncStatementSummary4725(base,discount,final);
    openDialog('statementAdjustModal4725');
  };

  function saveStatementAdjustment4725(event){
    event.preventDefault();
    const purchaseId=document.getElementById('statementPurchaseId4725')?.value||'';
    const index=Number(document.getElementById('statementScheduleIndex4725')?.value||0);
    const {schedule}=rawSchedule4725(purchaseId,index);
    if(!schedule)return;
    const base=Math.max(0,Number(schedule.amount||0));
    const discount=Math.max(0,Math.min(base,parseMoney(document.getElementById('statementDiscountAmount4725')?.value||0)));
    const final=Math.max(0,Math.min(base,parseMoney(document.getElementById('statementFinalAmount4725')?.value||0)));
    if(Math.abs((base-discount)-final)>0.5){
      alert('청구할인 금액과 할인 후 금액이 맞지 않습니다. 한쪽 금액을 다시 입력해주세요.');
      return;
    }
    if(schedule.paid&&discount!==scheduleDiscount4725({...schedule,statementBaseAmount4725:base})){
      if(!confirm('이미 납부 완료 처리된 카드값입니다. 할인금액을 바꾸면 통장에 반영된 카드값과 잔액도 함께 변경됩니다. 계속할까요?'))return;
    }
    if(discount<=0){
      delete schedule.statementAdjusted4725;
      delete schedule.statementDiscount4725;
      delete schedule.statementAmount4725;
      delete schedule.statementEditedAt4725;
    }else{
      schedule.statementAdjusted4725=true;
      schedule.statementDiscount4725=discount;
      schedule.statementAmount4725=final;
      schedule.statementEditedAt4725=typeof today==='function'?today():new Date().toISOString().slice(0,10);
    }
    // 48.45: 청구할인을 저장한 항목은 명세서 확인 체크도 자동 완료합니다.
    // 할인 금액과 체크는 같은 saveState() 한 번으로 저장하고, 다른 거래의 체크는 유지합니다.
    // 할인을 초기화하여 0원으로 만든 경우에는 자동 체크하지 않습니다.
    if(discount>0 && typeof window.__statementAutoCheckOnDiscount4812==='function'){
      window.__statementAutoCheckOnDiscount4812(purchaseId,index);
    }
    closeDialog('statementAdjustModal4725');
    saveState();
  }

  // 카드값 화면 각 줄에서 원거래와 청구할인을 바로 수정할 수 있게 합니다.
  if(typeof paymentPurchaseLines340==='function'){
    paymentPurchaseLines340=function(rows){
      return (rows||[]).map(row=>{
        const installment=row.purchase.installmentMonths>1
          ?`${row.scheduleIndex+1}/${row.purchase.installmentMonths}회`
          :'일시불';
        const status=row.paid
          ?`납부 완료${row.paidDate?' · '+row.paidDate:''}`
          :'납부 확인 필요';
        const base=Math.max(0,Number((row.statementBaseAmount4725??row.amount) || 0));
        const discount=Math.max(0,Number(row.statementDiscountEffective4725??scheduleDiscount4725({...row,statementBaseAmount4725:base}))||0);
        const final=Math.max(0,Number(row.amount||0));
        const discountText=discount>0
          ?`<span class="statement-discount-detail-4725">원래 ${won(base)} · 청구할인 ${won(discount)} → 실제 청구 ${won(final)}</span>`
          :'';
        return `
          <div class="payment-purchase-line-340">
            <span class="payment-purchase-main-340">
              ${esc(row.purchase.date||'날짜 없음')} · ${esc(row.purchase.merchant)} · ${installment}
              ${discountText}
            </span>
            <span class="payment-purchase-amount-340">${won(final)}</span>
            <span class="payment-purchase-meta-340 statement-line-meta-row-4725">
              <span>${esc(status)}${discount>0?' · 청구할인 적용':''}</span>
              <span class="statement-line-actions-4725">
                <button type="button" class="small-btn" onclick='editPurchase(${JSON.stringify(row.purchase.id)})'>거래 수정</button>
                <button type="button" class="small-btn" onclick='openStatementAdjustment4725(${JSON.stringify(row.purchase.id)},${Number(row.scheduleIndex)})'>${discount>0?'청구할인 수정':'청구할인'}</button>
              </span>
            </span>
          </div>`;
      }).join('');
    };
  }

  // 월별 블록에는 그 달 할인 합계를, 카드 상단에는 조회기간 누계를 표시합니다.
  if(typeof paymentMonthHtml340==='function'){
    const beforePaymentMonthHtml4725=paymentMonthHtml340;
    paymentMonthHtml340=function(card,monthData){
      let html=beforePaymentMonthHtml4725(card,monthData);
      const discount=(monthData.rows||[]).reduce((sum,row)=>sum+Math.max(0,Number(row.statementDiscountEffective4725??scheduleDiscount4725(row))||0),0);
      if(discount<=0)return html;
      const needle=`<span class="payment-month-amount-340">${won(monthData.total)}</span>`;
      const replacement=`<span class="payment-month-amount-340">${won(monthData.total)}<span class="statement-discount-month-4725">청구할인 ${won(discount)}</span></span>`;
      return html.includes(needle)?html.replace(needle,replacement):html;
    };
  }

  if(typeof paymentRangeSummaryHtml340==='function'){
    const beforePaymentRangeSummary4725=paymentRangeSummaryHtml340;
    paymentRangeSummaryHtml340=function(range,groups){
      const base=beforePaymentRangeSummary4725(range,groups);
      const discount=(groups||[]).reduce((sum,group)=>sum+(group.months||[]).reduce((monthSum,month)=>monthSum+(month.rows||[]).reduce((rowSum,row)=>rowSum+Math.max(0,Number(row.statementDiscountEffective4725??scheduleDiscount4725(row))||0),0),0),0);
      return discount>0?base+`<div class="payment-range-summary-item-340"><span>청구할인 합계</span><b>${won(discount)}</b></div>`:base;
    };
  }

  function decorateCardDiscountTotals4725(){
    const range=typeof normalizedPaymentRange340==='function'?normalizedPaymentRange340():null;
    document.querySelectorAll('#paymentGroups .payment-card-range-340').forEach(cardBox=>{
      const cardId=cardBox.getAttribute('data-payment-card340')||'';
      let rows=(typeof allSchedules==='function'?allSchedules():[]).filter(row=>row.card?.id===cardId);
      if(range?.startDate&&range?.endDate&&typeof schedulePaymentDate361==='function'){
        rows=rows.filter(row=>{const date=schedulePaymentDate361(row);return date>=range.startDate&&date<=range.endDate;});
      }else if(range?.start&&range?.end){
        rows=rows.filter(row=>row.billingMonth>=range.start&&row.billingMonth<=range.end);
      }
      const discount=rows.reduce((sum,row)=>sum+Math.max(0,Number(row.statementDiscountEffective4725??scheduleDiscount4725(row))||0),0);
      const meta=cardBox.querySelector('.payment-card-meta-340');
      if(discount>0&&meta&&!meta.querySelector('.statement-discount-range-4725')){
        meta.insertAdjacentHTML('beforeend',` · <span class="statement-discount-range-4725">조회기간 청구할인 누계 ${won(discount)}</span>`);
      }
    });
  }

  if(typeof renderPayments==='function'){
    const beforeRenderPayments4725=renderPayments;
    renderPayments=function(){
      const result=beforeRenderPayments4725.apply(this,arguments);
      decorateCardDiscountTotals4725();
      return result;
    };
  }

  // 백업/복원 시 스케줄의 47.33 할인 메타는 기존 schedules 객체에 그대로 보존됩니다.
  if(typeof buildBackup27==='function'){
    const beforeBuildBackup4725=buildBackup27;
    buildBackup27=function(scope='all'){
      const data=beforeBuildBackup4725(scope);
      if(data&&typeof data==='object')data.backupVersion=VERSION4725;
      return data;
    };
  }

  function forceVersion4725(){
    const target=`가계부 ${VERSION4725}차`;
    if(document.title!==target)document.title=target;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4725}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){
      const p=box.querySelector('p'),b=box.querySelector('.badge');
      if(p)p.innerHTML=`<b>가계부 ${VERSION4725}차</b>가 적용되어 있습니다. 카드값 확인 화면에서 원거래를 바로 수정하고, 청구할인 금액 또는 할인 후 금액을 입력해 월별·카드별 할인 누계를 관리할 수 있습니다.`;
      if(b)b.textContent=`현재 버전 ${VERSION4725}차`;
    }
  }

  ensureStatementModal4725();
  forceVersion4725();
  try{if(typeof renderPayments==='function')renderPayments();}catch(error){console.warn('47.33 카드 청구할인 화면 초기화 오류',error);}
  window.addEventListener('load',()=>setTimeout(()=>{ensureStatementModal4725();forceVersion4725();try{renderPayments();}catch(error){}},700));
  [1400,3000,5200,7800].forEach(delay=>setTimeout(forceVersion4725,delay));
})();
;

/* ---- [169] v4726-discount-budget-compare-script ---- */
(()=>{
  'use strict';
  const VERSION4726='52';

  function rawScheduleDiscount4726(schedule){
    if(!schedule)return 0;
    const base=Math.max(0,Number(schedule.amount||0));
    if(schedule.statementAdjusted4725===true){
      const stored=Number(schedule.statementDiscount4725);
      if(Number.isFinite(stored))return Math.max(0,Math.min(base,stored));
      const final=Number(schedule.statementAmount4725);
      if(Number.isFinite(final))return Math.max(0,Math.min(base,base-final));
    }
    const legacy=Number(schedule.statementDiscount4725||0);
    return Number.isFinite(legacy)?Math.max(0,Math.min(base,legacy)):0;
  }

  function statementPaymentDate4726(purchase,schedule,index){
    const month=String(schedule?.billingMonth||'');
    const card=typeof cardById==='function'?cardById(purchase?.cardId):null;
    if(/^\d{4}-\d{2}$/.test(month)){
      const day=cardPaymentDayForMonth4806(card,month);
      try{
        const safe=typeof clampDay==='function'?clampDay(month,day):day;
        return cardPaymentDateForMonth4806(card,month);
      }catch(error){return `${month}-01`;}
    }
    return purchase?.date||'';
  }

  // 청구할인은 소득이 아니라 "실제 부담한 카드지출 감소"로 예산에 반영합니다.
  // 받을 돈 등으로 이미 예산 부담액이 0원 이하인 거래는 할인으로 예산을 추가 증가시키지 않습니다.
  function purchaseDiscountBudgetRows4726(purchase){
    if(!purchase||purchase.excludeFromExpense388)return [];
    if(typeof isInvestmentRelated415==='function'&&isInvestmentRelated415(purchase))return [];
    const budgetSpend=typeof cardBudgetSpend368==='function'
      ?Number(cardBudgetSpend368(purchase)||0)
      :Number(purchase.totalAmount||0);
    let remaining=Math.max(0,budgetSpend);
    if(remaining<=0)return [];

    const schedules=(Array.isArray(purchase.schedules)?purchase.schedules:[])
      .map((schedule,index)=>({schedule,index}))
      .sort((a,b)=>Number(a.schedule.scheduleIndex??a.index)-Number(b.schedule.scheduleIndex??b.index));
    const scheduled=typeof purchaseUsesScheduledBudget414==='function'&&purchaseUsesScheduledBudget414(purchase);
    let allocations=[];
    try{allocations=typeof purchaseBudgetAllocations414==='function'?(purchaseBudgetAllocations414(purchase)||[]):[]}catch(error){}
    const rows=[];

    schedules.forEach(({schedule,index})=>{
      const discount=rawScheduleDiscount4726(schedule);
      if(discount<=0||remaining<=0)return;
      let cap=remaining;
      if(scheduled){
        const scheduleIndex=Number(schedule.scheduleIndex??index);
        const allocation=allocations.find(item=>Number(item.scheduleIndex??-1)===scheduleIndex) || allocations[index];
        cap=Math.max(0,Number(allocation?.amount||0));
      }
      const relief=Math.max(0,Math.min(discount,cap,remaining));
      if(relief<=0)return;
      const month=String(schedule.billingMonth||'').slice(0,7);
      if(!/^\d{4}-\d{2}$/.test(month))return;
      rows.push({
        purchase,
        purchaseId:purchase.id,
        scheduleIndex:Number(schedule.scheduleIndex??index),
        month,
        date:statementPaymentDate4726(purchase,schedule,index),
        amount:relief,
        discount,
        budgetSource:purchase.budgetSource||'personal'
      });
      remaining-=relief;
    });
    return rows;
  }

  // 48.46: 화면을 한 번 그리는 동안 같은 달의 할인 예산 행을 반복 계산하지 않습니다.
  let discountCacheEpoch4726=-1;
  const discountRowsByMonth4726=new Map();
  const discountReliefByKey4726=new Map();
  function resetDiscountCache4726(){
    if(discountCacheEpoch4726===calcEpoch4846)return;
    discountCacheEpoch4726=calcEpoch4846;
    discountRowsByMonth4726.clear();
    discountReliefByKey4726.clear();
  }

  function computeAllDiscountBudgetRows4726(month=''){
    const rows=[];
    (state.purchases||[]).forEach(purchase=>{
      purchaseDiscountBudgetRows4726(purchase).forEach(row=>{
        if(!month||row.month===month)rows.push(row);
      });
    });
    return rows;
  }

  function allDiscountBudgetRows4726(month=''){
    resetDiscountCache4726();
    const key=String(month||'');
    const cached=discountRowsByMonth4726.get(key);
    if(cached)return cached;
    const rows=computeAllDiscountBudgetRows4726(key);
    discountRowsByMonth4726.set(key,rows);
    return rows;
  }

  function discountRelief4726(cacheKey,month,budgetSource){
    resetDiscountCache4726();
    const cached=discountReliefByKey4726.get(cacheKey);
    if(cached!==undefined)return cached;
    const total=allDiscountBudgetRows4726(month)
      .filter(row=>(row.budgetSource||'personal')===budgetSource)
      .reduce((sum,row)=>sum+Number(row.amount||0),0);
    discountReliefByKey4726.set(cacheKey,total);
    return total;
  }

  function personalDiscountBudgetRelief4726(month){
    return discountRelief4726('personal|'+(month||''),month,'personal');
  }
  function purposeDiscountBudgetRelief4726(fundId,month){
    return discountRelief4726('fund|'+(month||'')+'|'+fundId,month,fundId);
  }

  // 생활비 예산: 기존 소비/통계 원금은 보존하고, 결제월 예산에서 청구할인만큼 되돌려 줍니다.
  if(typeof personalMonthExpense==='function'){
    const beforePersonalMonthExpense4726=personalMonthExpense;
    personalMonthExpense=function(month){
      return Number(beforePersonalMonthExpense4726(month)||0)-personalDiscountBudgetRelief4726(month);
    };
  }

  // 목적자금 카드도 같은 원칙으로 실제 부담액만 사용액에 남깁니다.
  if(typeof purposeSpent282==='function'){
    const beforePurposeSpent2824726=purposeSpent282;
    purposeSpent282=function(fundId,month){
      return Number(beforePurposeSpent2824726(fundId,month)||0)-purposeDiscountBudgetRelief4726(fundId,month);
    };
  }
  if(typeof purposeSpent==='function'){
    purposeSpent=function(fundId,month){
      return typeof purposeSpent282==='function'?purposeSpent282(fundId,month):0;
    };
  }
  if(typeof actualPurposeSpentMonth389==='function'){
    const beforeActualPurposeSpent4726=actualPurposeSpentMonth389;
    actualPurposeSpentMonth389=function(month){
      const relief=allDiscountBudgetRows4726(month)
        .filter(row=>typeof purposeFundById==='function'&&purposeFundById(row.budgetSource||''))
        .reduce((sum,row)=>sum+Number(row.amount||0),0);
      return Number(beforeActualPurposeSpent4726(month)||0)-relief;
    };
  }

  // 예산 상세에도 할인으로 되돌아온 금액을 별도 줄로 보여 총액과 상세가 맞도록 합니다.
  if(typeof budgetUsageRows412==='function'){
    const beforeBudgetUsageRows4726=budgetUsageRows412;
    budgetUsageRows412=function(month,type){
      const base=beforeBudgetUsageRows4726(month,type)||[];
      const credits=allDiscountBudgetRows4726(month).filter(item=>{
        if(type==='personal')return (item.budgetSource||'personal')==='personal';
        if(type==='purpose')return typeof purposeFundById==='function'&&Boolean(purposeFundById(item.budgetSource||''));
        return false;
      }).map(item=>{
        const purchase=item.purchase;
        const card=typeof cardById==='function'?cardById(purchase.cardId):null;
        return {
          kind:'statementDiscount4726',id:`${purchase.id}|${item.scheduleIndex}|${item.month}`,
          date:item.date||`${item.month}-01`,title:`${purchase.merchant||'카드 사용'} · 청구할인`,
          amount:Number(item.amount||0),budgetImpact412:-Number(item.amount||0),
          sourceId:purchase.cardId||'',sourceName:card?.name||'카드',sourceColor:typeof safeColor==='function'?safeColor(card?.color,'#6b7280'):'#6b7280',
          majorId:purchase.majorCategoryId||'',subId:purchase.subCategoryId||'',major:purchase.majorCategory||'',sub:purchase.subCategory||'',
          memo:`할인 전 소비금액은 유지하고 실제 카드값이 ${won(Number(item.amount||0))} 줄어 예산에 되돌림`,
          raw:{budgetSource:purchase.budgetSource||'personal',statementDiscountBudgetCredit4726:true,purchaseId:purchase.id}
        };
      });
      return [...base,...credits].sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
    };
  }

  if(typeof budgetUsageTable412==='function'){
    const beforeBudgetUsageTable4726=budgetUsageTable412;
    budgetUsageTable412=function(rows){
      if(!(rows||[]).some(row=>row?.raw?.statementDiscountBudgetCredit4726))return beforeBudgetUsageTable4726(rows);
      if(!rows?.length)return '<div class="empty">조건에 맞는 사용내역이 없습니다.</div>';
      return `<div class="table-wrap budget-usage-table-412"><table><thead><tr><th>예산 반영일</th><th>결제수단</th><th>항목</th><th>예산 구분</th><th>분류</th><th>예산 반영액</th></tr></thead><tbody>${rows.map(row=>{
        const credit=Boolean(row?.raw?.statementDiscountBudgetCredit4726);
        if(credit){
          const source=typeof purposeFundById==='function'&&purposeFundById(row.raw?.budgetSource||'')?'목적자금':'내 예산';
          return `<tr><td data-label="예산 반영일">${esc(row.date||'')}</td><td data-label="결제수단"><span class="badge card" style="border-left:4px solid ${row.sourceColor}">${esc(row.sourceName||'카드')}</span></td><td data-label="항목"><b>${esc(row.title||'청구할인')}</b><span class="budget-discount-credit-note-4726">소득 아님 · 카드지출 감소</span></td><td data-label="예산 구분"><span class="budget-source-badge-278 ${source==='내 예산'?'personal':'purpose'}">${source}</span></td><td data-label="분류">${esc(typeof categoryDisplay==='function'?categoryDisplay(row.major,row.sub,row.majorId):[row.major,row.sub].filter(Boolean).join(' › '))}</td><td data-label="예산 반영액" class="amount budget-discount-credit-4726">+${won(Math.abs(Number(row.budgetImpact412||0)))}</td></tr>`;
        }
        // 기존 행은 원래 렌더러의 형태를 유지합니다.
        const info=typeof spendingBudgetInfo278==='function'?spendingBudgetInfo278(row):{type:'personal',label:'내 예산'};
        const isCard=row.kind==='card';
        const raw=row.raw||{};
        const allocation=row.budgetAllocation414;
        const installmentMeta=isCard&&allocation?.mode==='schedule'?`예산 ${Number(allocation.scheduleIndex||0)+1}/${allocation.count}회 · ${allocation.billingMonth} 청구분`:isCard&&typeof purchaseBudgetModeLabel414==='function'?purchaseBudgetModeLabel414(raw):'';
        const cardMeta=isCard?`${Number(raw.installmentMonths||1)>1?Number(raw.installmentMonths)+'개월 할부':'일시불'}${installmentMeta?' · '+installmentMeta:''}`:(raw.settled?`${raw.type==='income'?'입금':'출금'} 확인 ${raw.settledDate||raw.date||''}`:'');
        const impact=Number(row.budgetImpact412||0),original=Number(row.amount||0);
        const editor=isCard?'purchase':'cashflow';
        const attrs=raw.debtBudgetWriteoff478?'':`class="editable-row-277" tabindex="0" role="button" onclick='openDetailEditor277(${JSON.stringify(editor)},${JSON.stringify(row.id)})'`;
        return `<tr ${attrs}><td data-label="예산 반영일">${esc(row.date||'')}</td><td data-label="결제수단"><span class="badge ${isCard?'card':'transfer'}" style="border-left:4px solid ${row.sourceColor}">${esc(row.sourceName||'')}</span>${cardMeta?`<div class="all-source-meta-380">${esc(cardMeta)}</div>`:''}</td><td data-label="항목"><b>${esc(row.title||'')}</b>${row.memo?`<div class="spending-meta-275">${esc(row.memo)}</div>`:''}</td><td data-label="예산 구분"><span class="budget-source-badge-278 ${info.type}">${esc(info.label)}</span></td><td data-label="분류">${esc(typeof categoryDisplay==='function'?categoryDisplay(row.major,row.sub,row.majorId):[row.major,row.sub].filter(Boolean).join(' › '))}</td><td data-label="예산 반영액" class="amount all-flow-negative-310">-${won(impact)}${original!==impact?`<div class="budget-usage-impact-412">구매 총액 ${won(original)}</div>`:''}</td></tr>`;
      }).join('')}</tbody></table></div>`;
    };
  }

  // 카드값 월 블록에서 할인 전 소비금액 / 할인 / 실제 카드값을 한눈에 비교합니다.
  if(typeof paymentMonthHtml340==='function'){
    const beforePaymentMonthHtml4726=paymentMonthHtml340;
    paymentMonthHtml340=function(card,monthData){
      let html=beforePaymentMonthHtml4726(card,monthData);
      const rows=monthData?.rows||[];
      const original=rows.reduce((sum,row)=>sum+Math.max(0,Number(row.statementBaseAmount4725??row.amount??0)||0),0);
      const final=rows.reduce((sum,row)=>sum+Math.max(0,Number(row.amount||0)),0);
      const discount=Math.max(0,original-final);
      if(discount<=0)return html;
      const compare=`<div class="statement-compare-4726"><div><span>할인 전 소비금액</span><b>${won(original)}</b></div><div class="discount-4726"><span>청구할인</span><b>-${won(discount)}</b></div><div class="final-4726"><span>실제 카드값</span><b>${won(final)}</b></div></div>`;
      const marker='<div class="payment-month-actions-340">';
      const pos=html.indexOf(marker);
      return pos>=0?html.slice(0,pos)+compare+html.slice(pos):html;
    };
  }

  // 조회기간 요약도 '할인 전'과 '실제 카드값'을 분리해 표시합니다.
  if(typeof paymentRangeSummaryHtml340==='function'){
    const beforePaymentRangeSummary4726=paymentRangeSummaryHtml340;
    paymentRangeSummaryHtml340=function(range,groups){
      let html=beforePaymentRangeSummary4726(range,groups);
      const rows=(groups||[]).flatMap(group=>(group.months||[]).flatMap(month=>month.rows||[]));
      const original=rows.reduce((sum,row)=>sum+Math.max(0,Number(row.statementBaseAmount4725??row.amount??0)||0),0);
      const final=rows.reduce((sum,row)=>sum+Math.max(0,Number(row.amount||0)),0);
      const discount=Math.max(0,original-final);
      if(discount<=0)return html;
      html=html.replace('<span>기간 합계</span>','<span>실제 카드값 합계</span>');
      return html+`<div class="payment-range-summary-item-340"><span>할인 전 카드사용 합계</span><b>${won(original)}</b></div>`;
    };
  }

  // 예산 상단 설명에도 해당 월 청구할인 반영액을 명시합니다.
  function decorateBudgetDiscount4726(){
    const month=document.getElementById('mainMonth')?.value|| (typeof currentMonth==='function'?currentMonth():'');
    if(!month)return;
    const relief=personalDiscountBudgetRelief4726(month);
    const sub=document.getElementById('statBudgetSub');
    if(sub){
      sub.querySelectorAll('.budget-discount-credit-note-top-4726').forEach(el=>el.remove());
      if(relief>0){
        const note=document.createElement('span');
        note.className='budget-rollover-note-401 budget-discount-credit-note-top-4726';
        note.textContent=`청구할인 예산 환원 +${won(relief)} · 소득 제외`;
        sub.appendChild(note);
      }
    }
  }
  if(typeof renderTop==='function'){
    const beforeRenderTop4726=renderTop;
    renderTop=function(){const result=beforeRenderTop4726.apply(this,arguments);decorateBudgetDiscount4726();return result;};
  }
  if(typeof renderBudget==='function'){
    const beforeRenderBudget4726=renderBudget;
    renderBudget=function(){const result=beforeRenderBudget4726.apply(this,arguments);decorateBudgetDiscount4726();return result;};
  }

  if(typeof buildBackup27==='function'){
    const beforeBuildBackup4726=buildBackup27;
    buildBackup27=function(scope='all'){
      const data=beforeBuildBackup4726(scope);
      if(data&&typeof data==='object')data.backupVersion=VERSION4726;
      return data;
    };
  }

  function forceVersion4726(){
    const target=`가계부 ${VERSION4726}차`;
    if(document.title!==target)document.title=target;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4726}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){
      const p=box.querySelector('p'),b=box.querySelector('.badge');
      if(p)p.innerHTML=`<b>가계부 ${VERSION4726}차</b>가 적용되어 있습니다. 청구할인은 소득이 아니라 실제 카드지출 감소로 결제월 예산에 반영되며, 카드값 화면에서 할인 전 소비금액·청구할인·실제 카드값을 함께 확인할 수 있습니다.`;
      if(b)b.textContent=`현재 버전 ${VERSION4726}차`;
    }
  }

  forceVersion4726();
  try{if(typeof renderAll==='function')renderAll();else{renderTop?.();renderBudget?.();renderPayments?.();}}catch(error){console.warn('47.33 청구할인 예산/비교 화면 초기화 오류',error);}
  window.addEventListener('load',()=>setTimeout(()=>{forceVersion4726();try{renderTop();renderBudget();renderPayments();}catch(error){}},800));
  [1500,3200,5400,8200,12500].forEach(delay=>setTimeout(()=>{forceVersion4726();decorateBudgetDiscount4726();},delay));
})();
;

/* ---- [170] v4727-fixed-recurring-completed-date-unify ---- */
(()=>{
  'use strict';
  const VERSION4727='52';

  // '오늘 완료한 고정항목'은 실제 승인/입출금일이 아니라
  // 사용자가 승인 확인·납부 확인·입금 확인으로 완료 처리한 날짜를 기준으로 합니다.
  // 47.33 이전 통장 완료 건은 처리일 데이터가 없으므로 실제 처리일이 오늘인 경우에만 호환 표시합니다.
  completedFixedRecurringToday425=function(){
    const day=today();
    const rows=[];
    let order=0;

    (state.purchases||[]).forEach(purchase=>{
      if(!purchase?.recurringItemId||!purchase.recurringSettled)return;
      const processedDate=String(purchase.recurringSettledProcessedDate425||purchase.recurringSettledDate||'');
      if(processedDate!==day)return;
      rows.push({
        kind:'card',id:purchase.id,
        recurringItemId:purchase.recurringItemId,
        recurringMonth:purchase.recurringMonth||String(purchase.recurringSettledDate||purchase.date||day).slice(0,7),
        date:purchase.recurringSettledDate||purchase.date||day,
        type:'expense',
        description:purchase.merchant||recurringDefinition422(purchase.recurringItemId)?.description||'카드 고정지출',
        amount:Number(purchase.totalAmount||0),
        target:cardById(purchase.cardId)?.name||'카드',
        order:order++
      });
    });

    (state.cashflows||[]).forEach(flow=>{
      if(!flow?.recurringItemId||flow.recurringSavings||!flow.settled)return;
      const processedDate=String(flow.settledProcessedDate425||flow.settledDate||'');
      if(processedDate!==day)return;
      rows.push({
        kind:'account',id:flow.id,
        recurringItemId:flow.recurringItemId,
        recurringMonth:flow.recurringMonth||String(flow.settledDate||flow.date||day).slice(0,7),
        date:flow.settledDate||flow.date||day,
        type:flow.type,
        description:flow.description||recurringDefinition422(flow.recurringItemId)?.description||'고정항목',
        amount:Number(flow.settledAmount||flow.amount||0),
        target:accountById(flow.settledAccountId||flow.accountId)?.name||'통장',
        order:order++
      });
    });

    return rows.sort((a,b)=>
      Number(b.order||0)-Number(a.order||0)||
      String(b.date||'').localeCompare(String(a.date||''))
    );
  };

  if(typeof buildBackup27==='function'){
    const beforeBuildBackup4727=buildBackup27;
    buildBackup27=function(scope='all'){
      const data=beforeBuildBackup4727(scope);
      if(data&&typeof data==='object')data.backupVersion=VERSION4727;
      return data;
    };
  }

  function forceVersion4727(){
    const target=`가계부 ${VERSION4727}차`;
    if(document.title!==target)document.title=target;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4727}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){
      const p=box.querySelector('p'),b=box.querySelector('.badge');
      if(p)p.innerHTML=`<b>가계부 ${VERSION4727}차</b>가 적용되어 있습니다. 카드·통장 고정수입·고정지출 모두 ‘오늘 완료’는 실제 승인일·입출금일과 별개로 완료 확인 버튼을 누른 날짜를 기준으로 표시합니다.`;
      if(b)b.textContent=`현재 버전 ${VERSION4727}차`;
    }
  }

  forceVersion4727();
  try{if(typeof renderFixedRecurringReminder422==='function')renderFixedRecurringReminder422();}catch(error){console.warn('47.33 고정항목 완료 알림 초기화 오류',error);}
  const titleNode=document.querySelector('title');
  if(titleNode)new MutationObserver(()=>forceVersion4727()).observe(titleNode,{childList:true,characterData:true,subtree:true});
  window.addEventListener('load',()=>setTimeout(()=>{forceVersion4727();try{renderFixedRecurringReminder422();}catch(error){}},900));
  [1600,3400,5800,9000,13500,23000].forEach(delay=>setTimeout(()=>{forceVersion4727();},delay));
})();
;

/* ---- [171] v4729-debt-uncollectible-script ---- */
(()=>{
  'use strict';
  const VERSION4729='52';

  function ensureUncollectibleModal4729(){
    if(document.getElementById('debtUncollectibleModal4729'))return;
    const dialog=document.createElement('dialog');
    dialog.id='debtUncollectibleModal4729';
    dialog.innerHTML=`<form class="modal" id="debtUncollectibleForm4729">
      <div class="modal-head"><h2>회수불가 처리</h2><button type="button" class="icon-btn" aria-label="닫기" id="debtUncollectibleClose4729">×</button></div>
      <input type="hidden" id="debtUncollectibleDebtId4729">
      <div class="uncollectible-summary-4729"><span>받지 못하고 종료할 남은 금액</span><strong id="debtUncollectibleAmount4729">0원</strong><div class="subtle" id="debtUncollectibleDebtName4729"></div></div>
      <div class="form-grid">
        <div class="full"><label>처리 방식</label><select id="debtUncollectibleMode4729"><option value="expense">개인지출로 전환</option><option value="loss">회수불가로 종료만 (예산·소비 미반영)</option></select><div class="hint">개인지출로 전환해도 통장에서 돈이 다시 빠지지 않습니다. 이미 대여할 때 출금된 금액 중 못 받은 잔액만 소비·예산에 반영합니다.</div></div>
        <div><label>처리일</label><input type="date" id="debtUncollectibleDate4729" required></div>
        <div id="debtUncollectibleMajorWrap4729"><label>최종 지출 대분류</label><select id="debtUncollectibleMajor4729"></select></div>
        <div id="debtUncollectibleSubWrap4729"><label>최종 지출 소분류</label><select id="debtUncollectibleSub4729"></select></div>
        <div class="full" id="debtUncollectibleCategoryNote4729"><div class="uncollectible-note-4729"><span class="uncollectible-warning-4729">금전거래 &gt; 대여금으로 다시 넣지 않습니다.</span><br>실제로 최종 부담한 소비 성격의 카테고리를 선택해주세요. 이 금액은 선택한 처리일의 예산·소비통계에 반영되고 통장잔액에는 추가 반영되지 않습니다.</div></div>
        <div class="full"><label>메모</label><textarea id="debtUncollectibleMemo4729" placeholder="예: 피팅예약금 반환 불가 확정"></textarea></div>
      </div>
      <div class="form-actions"><button type="button" class="ghost-btn" id="debtUncollectibleCancel4729">취소</button><button type="submit" class="primary-btn">회수불가 처리</button></div>
    </form>`;
    document.body.appendChild(dialog);
    const close=()=>{try{dialog.close()}catch(error){}};
    document.getElementById('debtUncollectibleClose4729')?.addEventListener('click',close);
    document.getElementById('debtUncollectibleCancel4729')?.addEventListener('click',close);
    document.getElementById('debtUncollectibleMode4729')?.addEventListener('change',updateUncollectibleMode4729);
    document.getElementById('debtUncollectibleMajor4729')?.addEventListener('change',fillUncollectibleSub4729);
    document.getElementById('debtUncollectibleForm4729')?.addEventListener('submit',submitUncollectible4729);
  }

  function expenseCategories4729(){
    const rows=typeof categoriesOf==='function'?categoriesOf('expense'):(state.categories||[]).filter(row=>row.type==='expense');
    const normal=rows.filter(row=>String(row.name||'').trim()!=='금전거래');
    return normal.length?normal:rows;
  }
  function fillUncollectibleMajor4729(){
    const select=document.getElementById('debtUncollectibleMajor4729');if(!select)return;
    const rows=expenseCategories4729();
    select.innerHTML=rows.map(row=>`<option value="${esc(row.id)}">${esc((row.icon||'')+' '+(row.name||''))}</option>`).join('');
    const preferred=rows.find(row=>row.name==='기타')||rows.find(row=>row.name==='생활')||rows[0];
    if(preferred)select.value=preferred.id;
    fillUncollectibleSub4729();
  }
  function fillUncollectibleSub4729(){
    const major=document.getElementById('debtUncollectibleMajor4729');
    const sub=document.getElementById('debtUncollectibleSub4729');if(!major||!sub)return;
    const category=(state.categories||[]).find(row=>row.id===major.value);
    let children=(category?.children||[]).filter(row=>String(row.name||'').trim()!=='대여금');
    sub.innerHTML=children.map(row=>`<option value="${esc(row.id)}">${esc(row.name||'')}</option>`).join('');
  }
  function updateUncollectibleMode4729(){
    const expense=document.getElementById('debtUncollectibleMode4729')?.value==='expense';
    ['debtUncollectibleMajorWrap4729','debtUncollectibleSubWrap4729','debtUncollectibleCategoryNote4729'].forEach(id=>{const el=document.getElementById(id);if(el)el.style.display=expense?'':'none'});
  }

  window.openDebtUncollectible4729=function(id){
    ensureUncollectibleModal4729();
    const debt=(state.debts||[]).find(row=>row.id===id);
    if(!debt||debt.type!=='receivable')return;
    const remaining=typeof debtRemaining==='function'?debtRemaining(debt):0;
    if(remaining<=0){alert('이미 완료된 받을 돈입니다.');return;}
    document.getElementById('debtUncollectibleDebtId4729').value=id;
    document.getElementById('debtUncollectibleAmount4729').textContent=won(remaining);
    document.getElementById('debtUncollectibleDebtName4729').textContent=[debt.person,debt.title].filter(Boolean).join(' · ');
    document.getElementById('debtUncollectibleDate4729').value=today();
    document.getElementById('debtUncollectibleMode4729').value='expense';
    document.getElementById('debtUncollectibleMemo4729').value='';
    fillUncollectibleMajor4729();updateUncollectibleMode4729();
    openDialog('debtUncollectibleModal4729');
  };

  function submitUncollectible4729(event){
    event.preventDefault();event.stopPropagation();
    const debt=(state.debts||[]).find(row=>row.id===document.getElementById('debtUncollectibleDebtId4729')?.value);
    if(!debt||debt.type!=='receivable')return;
    const remaining=debtRemaining(debt);if(remaining<=0){alert('이미 완료된 받을 돈입니다.');return;}
    const mode=document.getElementById('debtUncollectibleMode4729')?.value||'expense';
    const date=document.getElementById('debtUncollectibleDate4729')?.value||today();
    const memo=document.getElementById('debtUncollectibleMemo4729')?.value?.trim()||'';
    let expenseFlow=null;
    if(mode==='expense'){
      const majorId=document.getElementById('debtUncollectibleMajor4729')?.value||'';
      const subId=document.getElementById('debtUncollectibleSub4729')?.value||'';
      const major=(state.categories||[]).find(row=>row.id===majorId);
      const sub=(major?.children||[]).find(row=>row.id===subId);
      if(!major||!sub){alert('최종 지출 카테고리를 선택해주세요.');return;}
      if(major.name==='금전거래'||sub.name==='대여금'){
        alert('회수불가 금액은 금전거래 > 대여금이 아닌 실제 최종 소비 카테고리로 선택해주세요.');return;
      }
      expenseFlow={
        id:uid('flow'),type:'expense',date,accountId:'',targetAccountId:'',
        description:`${debt.person||debt.title||'받을 돈'} · 회수불가`,amount:remaining,
        majorCategoryId:major.id,subCategoryId:sub.id,majorCategory:major.name,subCategory:sub.name,
        memo:[memo,`받을 돈 ${won(remaining)} 회수불가로 개인지출 전환`,debt.title||''].filter(Boolean).join(' · '),
        budgetSource:'personal',debtWriteoffExpense4729:true,debtWriteoffDebtId4729:debt.id,
        noAccountImpact4729:true,excludeFromIncome:true
      };
      state.cashflows.push(expenseFlow);
    }
    debt.waivedAmount=Number(debt.waivedAmount||0)+remaining;
    debt.closedReason=mode==='expense'?'회수불가 · 개인지출 전환':'회수불가 · 손실로 종료';
    debt.closedDate=date;
    debt.uncollectible4729={amount:remaining,date,mode,majorCategoryId:expenseFlow?.majorCategoryId||'',subCategoryId:expenseFlow?.subCategoryId||'',expenseFlowId:expenseFlow?.id||'',memo};
    debt.debtWriteoffExpenseId4729=expenseFlow?.id||'';
    closeDialog('debtUncollectibleModal4729');
    saveState();
  }

  // 회수불가 전환 지출은 '소비/예산'에는 포함되지만 통장 거래가 아닙니다.
  // 혹시 향후 accountId가 채워져도 통장잔액에는 영향이 없도록 보호합니다.
  if(typeof accountBalance==='function'){
    const beforeAccountBalance4729=accountBalance;
    accountBalance=function(id){
      const base=Number(beforeAccountBalance4729(id)||0);
      const accidental=(state.cashflows||[]).filter(flow=>flow.debtWriteoffExpense4729&&flow.noAccountImpact4729&&flow.accountId===id&&(flow.date||'')<=today()).reduce((sum,flow)=>sum+Number(flow.amount||0),0);
      return base+accidental;
    };
  }
  if(typeof accountLedger==='function'){
    const beforeAccountLedger4729=accountLedger;
    accountLedger=function(month,accountId=''){
      return (beforeAccountLedger4729(month,accountId)||[]).filter(row=>!(state.cashflows||[]).find(flow=>flow.id===row.id)?.debtWriteoffExpense4729);
    };
  }

  // All/예산 화면에서 '통장 미지정' 대신 회수불가 전환임을 명확히 표시합니다.
  function decorateWriteoffRows4729(rows){
    return (rows||[]).map(row=>row?.raw?.debtWriteoffExpense4729?{...row,sourceName:'회수불가 전환',sourceColor:'#c43b50',kind:'account'}:row);
  }
  if(typeof allMonthlySpendingRows275==='function'){
    const beforeAllMonthlySpendingRows4729=allMonthlySpendingRows275;
    allMonthlySpendingRows275=function(month){return decorateWriteoffRows4729(beforeAllMonthlySpendingRows4729(month));};
  }
  if(typeof allMonthlyRows310==='function'){
    const beforeAllMonthlyRows3104729=allMonthlyRows310;
    allMonthlyRows310=function(month){return decorateWriteoffRows4729(beforeAllMonthlyRows3104729(month));};
  }

  // 받을 돈 목록에 회수불가 버튼과 완료 상태를 표시합니다.
  if(typeof renderDebts==='function'){
    const beforeRenderDebts4729=renderDebts;
    renderDebts=function(){
      const result=beforeRenderDebts4729.apply(this,arguments);
      const type=document.getElementById('debtTypeFilter')?.value||'';
      const status=document.getElementById('debtStatusFilter')?.value||'';
      const debts=(state.debts||[]).filter(d=>(!type||d.type===type)&&(!status||(status==='open'?debtRemaining(d)>0:debtRemaining(d)===0))).sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999'));
      const rows=[...document.querySelectorAll('#debtList .compact-row-312')];
      rows.forEach((row,index)=>{
        const debt=debts[index];if(!debt)return;
        const actions=row.querySelector('.compact-row-actions-312');
        if(actions&&debt.type==='receivable'&&debtRemaining(debt)>0&&!actions.querySelector('.debt-uncollectible-btn-4729')){
          const button=document.createElement('button');button.type='button';button.className='small-btn debt-uncollectible-btn-4729';button.textContent='회수불가';
          button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();openDebtUncollectible4729(debt.id)});
          const edit=[...actions.querySelectorAll('button')].find(btn=>btn.textContent.trim()==='수정');
          if(edit)actions.insertBefore(button,edit);else actions.appendChild(button);
        }
        if(debt.uncollectible4729){
          const title=row.querySelector('.compact-row-title-312');
          if(title&&!title.querySelector('.debt-uncollectible-badge-4729'))title.insertAdjacentHTML('beforeend','<span class="debt-uncollectible-badge-4729">회수불가</span>');
          const meta=row.querySelector('.compact-row-meta-312');
          if(meta&&!meta.textContent.includes('회수불가'))meta.textContent+=` · ${debt.closedReason||'회수불가'}`;
        }
      });
      return result;
    };
  }

  // 회수불가로 만든 가상 지출은 직접지출 수정창에서 통장을 요구하지 않게 보호합니다.
  if(typeof openDetailEditor277==='function'){
    const beforeOpenDetailEditor4729=openDetailEditor277;
    openDetailEditor277=function(kind,id){
      const flow=kind==='cashflow'?(state.cashflows||[]).find(row=>row.id===id):null;
      if(flow?.debtWriteoffExpense4729){
        const debt=(state.debts||[]).find(row=>row.id===flow.debtWriteoffDebtId4729);
        alert(`이 내역은 ${debt?.person||'받을 돈'}의 회수불가 금액을 개인지출로 전환한 기록입니다. 통장에서는 추가 출금되지 않습니다.`);
        return;
      }
      return beforeOpenDetailEditor4729.apply(this,arguments);
    };
  }
  if(typeof deleteCashflow==='function'){
    const beforeDeleteCashflow4729=deleteCashflow;
    deleteCashflow=function(id){
      const flow=(state.cashflows||[]).find(row=>row.id===id);
      if(flow?.debtWriteoffExpense4729){alert('회수불가 개인지출 전환 기록은 연결된 받을 돈의 완료기록이므로 여기서 직접 삭제하지 않습니다.');return;}
      return beforeDeleteCashflow4729.apply(this,arguments);
    };
  }
  if(typeof editDebt==='function'){
    const beforeEditDebt4729=editDebt;
    editDebt=function(id){
      const debt=(state.debts||[]).find(row=>row.id===id);
      if(debt?.uncollectible4729){alert('회수불가로 완료된 항목은 완료기록과 연결 지출을 보호하기 위해 직접 수정하지 않습니다.');return;}
      return beforeEditDebt4729.apply(this,arguments);
    };
  }
  if(typeof deleteDebt==='function'){
    const beforeDeleteDebt4729=deleteDebt;
    deleteDebt=function(id){
      const debt=(state.debts||[]).find(row=>row.id===id);
      if(debt?.uncollectible4729){alert('회수불가로 완료된 항목은 연결된 소비·예산 기록을 보호하기 위해 직접 삭제하지 않습니다.');return;}
      return beforeDeleteDebt4729.apply(this,arguments);
    };
  }

  if(typeof buildBackup27==='function'){
    const beforeBuildBackup4729=buildBackup27;
    buildBackup27=function(scope='all'){
      const data=beforeBuildBackup4729(scope);if(data&&typeof data==='object')data.backupVersion=VERSION4729;return data;
    };
  }
  function forceVersion4729(){
    const target=`가계부 ${VERSION4729}차`;
    if(document.title!==target)document.title=target;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4729}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){const p=box.querySelector('p'),b=box.querySelector('.badge');if(p)p.innerHTML=`<b>가계부 ${VERSION4729}차</b>가 적용되어 있습니다. 받을 돈을 회수불가로 종료할 수 있고, 대여금으로 나갔던 돈을 못 받게 된 경우 남은 금액만 실제 최종 지출 카테고리로 전환할 수 있습니다. 전환 시 통장에서는 추가 출금되지 않습니다.`;if(b)b.textContent=`현재 버전 ${VERSION4729}차`;}
  }
  ensureUncollectibleModal4729();forceVersion4729();
  try{renderDebts();renderAll();renderTop();renderBudget();}catch(error){console.warn('47.33 회수불가 초기 화면 갱신 오류',error)}
  const titleNode=document.querySelector('title');if(titleNode)new MutationObserver(()=>forceVersion4729()).observe(titleNode,{childList:true,characterData:true,subtree:true});
  window.addEventListener('load',()=>setTimeout(()=>{forceVersion4729();try{renderDebts();renderAll();renderTop();renderBudget();}catch(error){}},900));
  [1600,3400,5800,9000,13500,23000].forEach(delay=>setTimeout(forceVersion4729,delay));
})();
;

/* ---- [172] v4730-purpose-safe-month-exclude ---- */
/* ===== 47.33차: 목적자금 안전 삭제 / 이번 달 제외 / 앞으로 사용 종료 ===== */
(function(){
  const VERSION4730='52';
  const key4730=(fundId,month)=>`${fundId}|${month}`;
  const num4730=v=>{const n=Number(v);return Number.isFinite(n)?n:0;};

  function ensurePurposeSafeState4730(){
    state.purposeFundMonthExclusions4730=Array.isArray(state.purposeFundMonthExclusions4730)?state.purposeFundMonthExclusions4730.filter(Boolean):[];
    state.purposeFundStopFrom4730=state.purposeFundStopFrom4730&&typeof state.purposeFundStopFrom4730==='object'?state.purposeFundStopFrom4730:{};
  }
  ensurePurposeSafeState4730();

  function isPurposeMonthExcluded4730(fundId,month){
    ensurePurposeSafeState4730();
    if(!fundId||!month)return false;
    if(state.purposeFundMonthExclusions4730.includes(key4730(fundId,month)))return true;
    const stop=state.purposeFundStopFrom4730[fundId]||'';
    return Boolean(stop&&month>=stop);
  }
  window.isPurposeMonthExcluded4730=isPurposeMonthExcluded4730;

  function explicitPurposeMonthExcluded4730(fundId,month){
    ensurePurposeSafeState4730();
    return state.purposeFundMonthExclusions4730.includes(key4730(fundId,month));
  }

  // 복원/백업에서도 월 제외·종료 정보가 사라지지 않게 합니다.
  if(typeof normalizeState==='function'){
    const beforeNormalize4730=normalizeState;
    normalizeState=function(raw){
      const normalized=beforeNormalize4730(raw);
      normalized.purposeFundMonthExclusions4730=Array.isArray(raw?.purposeFundMonthExclusions4730)?raw.purposeFundMonthExclusions4730.filter(Boolean):[];
      normalized.purposeFundStopFrom4730=raw?.purposeFundStopFrom4730&&typeof raw.purposeFundStopFrom4730==='object'?{...raw.purposeFundStopFrom4730}:{};
      return normalized;
    };
  }
  try{
    const raw=JSON.parse(localStorage.getItem(STORE_KEY)||'null');
    if(raw){
      state.purposeFundMonthExclusions4730=Array.isArray(raw.purposeFundMonthExclusions4730)?raw.purposeFundMonthExclusions4730.filter(Boolean):state.purposeFundMonthExclusions4730||[];
      state.purposeFundStopFrom4730=raw.purposeFundStopFrom4730&&typeof raw.purposeFundStopFrom4730==='object'?{...raw.purposeFundStopFrom4730}:state.purposeFundStopFrom4730||{};
    }
  }catch(error){console.warn('47.33 목적자금 월 제외 상태 복원 실패',error);}
  ensurePurposeSafeState4730();

  const purposeSpentBefore4730=typeof purposeSpent282==='function'?purposeSpent282:null;
  function rawPurposeSpent4730(fundId,month){return purposeSpentBefore4730?num4730(purposeSpentBefore4730(fundId,month)):0;}
  function effectivePurposeSpent4730(fundId,month){return isPurposeMonthExcluded4730(fundId,month)?0:rawPurposeSpent4730(fundId,month);}

  if(typeof purposeSpent282==='function')purposeSpent282=function(fundId,month){return effectivePurposeSpent4730(fundId,month);};
  if(typeof purposeSpent==='function')purposeSpent=function(fundId,month){return effectivePurposeSpent4730(fundId,month);};

  // 월 제외 시 그 달 예정 충전금도 0원입니다. 과거월은 절대 다시 분류하지 않습니다.
  const ledgerBefore4730=typeof purposeLedgerBalance291==='function'?purposeLedgerBalance291:null;
  purposeLedgerBalance291=function(fund,month){
    if(!fund||!month||month<(fund.startMonth||month))return 0;
    const monthly=num4730(fund.monthlyAmount),opening=num4730(fund.openingSaved);
    if(fund.carryover!=='carry'){
      if(isPurposeMonthExcluded4730(fund.id,month))return 0;
      const base=(month===fund.startMonth?opening:0)+monthly;
      return base-effectivePurposeSpent4730(fund.id,month);
    }
    let balance=opening,m=fund.startMonth||month,guard=0;
    while(m<=month&&guard<240){
      if(!isPurposeMonthExcluded4730(fund.id,m))balance+=monthly-effectivePurposeSpent4730(fund.id,m);
      m=addMonths(m,1);guard+=1;
    }
    return balance;
  };
  purposeAvailable=function(fund,month){return purposeLedgerBalance291(fund,month);};
  purposeActualBalance290=function(fund,month){return purposeLedgerBalance291(fund,month);};

  const receivableNeedBefore4730=typeof purposeReceivableNeed290==='function'?purposeReceivableNeed290:null;
  purposeReceivableNeed290=function(fund,month){
    if(fund&&isPurposeMonthExcluded4730(fund.id,month))return 0;
    return receivableNeedBefore4730?num4730(receivableNeedBefore4730(fund,month)):0;
  };
  purposeUnfundedAdvance282=function(fund,month){return purposeReceivableNeed290(fund,month);};

  function debtProcessed4730(debt){
    return (debt?.payments||[]).reduce((sum,row)=>sum+num4730(row.amount),0)+num4730(debt?.waivedAmount);
  }
  function removeUnprocessedPurposeDebt4730(fundId,month){
    const debt=typeof purposeAutoDebt290==='function'?purposeAutoDebt290(fundId,month):null;
    if(!debt)return true;
    if(debtProcessed4730(debt)>0)return false;
    state.debts=(state.debts||[]).filter(row=>row.id!==debt.id);
    return true;
  }

  if(typeof syncPurposeReceivable290==='function'){
    const beforeSyncPurpose4730=syncPurposeReceivable290;
    syncPurposeReceivable290=function(fundId,month){
      if(isPurposeMonthExcluded4730(fundId,month)){
        removeUnprocessedPurposeDebt4730(fundId,month);
        return;
      }
      return beforeSyncPurpose4730(fundId,month);
    };
  }
  if(typeof syncAllPurposeReceivables282==='function')syncAllPurposeReceivables282=function(){return typeof syncAllPurposeReceivables290==='function'?syncAllPurposeReceivables290():undefined;};

  // 목적자금 합계에서도 제외월은 완전히 빼서 이전 월 예산을 재분류하지 않습니다.
  if(typeof purposeBudgetSummary273==='function'){
    const beforePurposeSummary4730=purposeBudgetSummary273;
    purposeBudgetSummary273=function(month){
      const base=beforePurposeSummary4730(month)||{};
      const details=(base.details||[]).filter(row=>!isPurposeMonthExcluded4730(row.id,month)).map(row=>({...row,used:effectivePurposeSpent4730(row.id,month),available:purposeLedgerBalance291(purposeFundById(row.id),month)}));
      return {...base,details,usedTotal:details.reduce((s,row)=>s+num4730(row.used),0),availableTotal:details.reduce((s,row)=>s+num4730(row.available),0),monthlyFundingTotal:details.reduce((s,row)=>s+num4730(row.monthlyAmount),0)};
    };
  }

  if(typeof actualPurposeSpentMonth389==='function'){
    const beforeActualPurpose4730=actualPurposeSpentMonth389;
    actualPurposeSpentMonth389=function(month){
      let value=num4730(beforeActualPurpose4730(month));
      (state.purposeFunds||[]).forEach(fund=>{if(isPurposeMonthExcluded4730(fund.id,month))value-=rawPurposeSpent4730(fund.id,month);});
      return value;
    };
  }

  // 제외한 달의 청구할인 같은 예산 보정행도 목적자금 상세에서 숨깁니다. 카드 청구할인 자체는 그대로 보존됩니다.
  if(typeof budgetUsageRows412==='function'){
    const beforeBudgetRows4730=budgetUsageRows412;
    budgetUsageRows412=function(month,type){
      return (beforeBudgetRows4730(month,type)||[]).filter(row=>{
        const source=row?.raw?.budgetSource||row?.budgetSource||'';
        return !(source&&isPurposeMonthExcluded4730(source,month));
      });
    };
  }

  // 실제 충전/받을 돈 영역도 제외월에는 생성하지 않습니다.
  if(typeof purposeReceiptHtml290==='function'){
    const beforeReceiptHtml4730=purposeReceiptHtml290;
    purposeReceiptHtml290=function(fund,month){
      if(!fund||!isPurposeMonthExcluded4730(fund.id,month))return beforeReceiptHtml4730(fund,month);
      const stop=state.purposeFundStopFrom4730?.[fund.id]||'';
      const label=explicitPurposeMonthExcluded4730(fund.id,month)?`${Number(month.slice(5,7))}월만 제외`:`${Number(stop.slice(5,7))}월부터 사용 종료`;
      const action=explicitPurposeMonthExcluded4730(fund.id,month)
        ?`<button type="button" class="small-btn" onclick='undoPurposeMonthExclude4730(${JSON.stringify(fund.id)},${JSON.stringify(month)})'>제외 해제</button>`
        :`<button type="button" class="small-btn" onclick='resumePurposeFund4730(${JSON.stringify(fund.id)})'>사용 재개</button>`;
      return `<div class="purpose-receipt-box-290 purpose-excluded-4730"><div class="purpose-receipt-head-290"><span>${esc(label)}</span>${action}</div><div class="purpose-receipt-summary-290"><span>예정 충전 <strong>0원</strong></span><span>자동 받을 돈 <strong>0원</strong></span><span>과거 기록 <strong>유지</strong></span></div><div class="purpose-receipt-alert-290 purpose-receipt-ok-290">이 달은 목적자금에서 제외되어 예산·예정충전·자동 받을 돈을 만들지 않습니다. 카드 청구할인 원기록은 그대로 보존됩니다.</div></div>`;
    };
  }
  if(typeof openPurposeReceipt290==='function'){
    const beforeOpenPurposeReceipt4730=openPurposeReceipt290;
    openPurposeReceipt290=function(fundId,month,id=''){
      if(isPurposeMonthExcluded4730(fundId,month)){alert('이 달은 목적자금에서 제외되어 받은 금액을 추가하지 않습니다. 제외를 해제한 뒤 입력해주세요.');return;}
      return beforeOpenPurposeReceipt4730(fundId,month,id);
    };
  }
  if(typeof markPurposeFundingReceived282==='function'){
    const beforeMarkReceived4730=markPurposeFundingReceived282;
    markPurposeFundingReceived282=function(fundId,month){if(isPurposeMonthExcluded4730(fundId,month)){alert('이 달은 목적자금에서 제외되어 있습니다.');return;}return beforeMarkReceived4730(fundId,month);};
  }
  if(typeof markPurposeFundingUnfunded282==='function'){
    const beforeMarkUnfunded4730=markPurposeFundingUnfunded282;
    markPurposeFundingUnfunded282=function(fundId,month){if(isPurposeMonthExcluded4730(fundId,month)){alert('이 달은 목적자금에서 제외되어 자동 받을 돈을 만들지 않습니다.');return;}return beforeMarkUnfunded4730(fundId,month);};
  }

  function regularPurposeSpend4730(fundId,month){
    try{return (typeof purposeMonthExpenseRows282==='function'?purposeMonthExpenseRows282(fundId,month):[]).reduce((s,row)=>s+Math.max(0,num4730(row.amount)),0);}catch(error){return Math.max(0,rawPurposeSpent4730(fundId,month));}
  }
  function receiptTotal4730(fundId,month){try{return typeof purposeReceiptTotal290==='function'?num4730(purposeReceiptTotal290(fundId,month)):0;}catch(error){return 0;}}
  function selectedPurposeMonth4730(){return document.getElementById('mainMonth')?.value||currentMonth();}

  function canExcludeMonth4730(fundId,month,showAlert=true){
    const spend=regularPurposeSpend4730(fundId,month);
    if(spend>0){if(showAlert)alert(`${Number(month.slice(5,7))}월에 실제 목적자금 지출 ${won(spend)}이 있어 이번 달 제외를 할 수 없습니다. 실제 지출을 다른 예산으로 옮기거나 삭제한 뒤 다시 시도해주세요.`);return false;}
    const received=receiptTotal4730(fundId,month);
    if(received>0){if(showAlert)alert(`${Number(month.slice(5,7))}월에 실제 받은 금액 ${won(received)}이 있어 이번 달 제외를 할 수 없습니다. 실제 수령 내역을 먼저 정리해주세요.`);return false;}
    const debt=typeof purposeAutoDebt290==='function'?purposeAutoDebt290(fundId,month):null;
    if(debt&&debtProcessed4730(debt)>0){if(showAlert)alert('이 달 목적자금 받을 돈에 이미 입금/완료 처리 내역이 있어 제외할 수 없습니다. 처리내역을 먼저 확인해주세요.');return false;}
    return true;
  }

  function excludePurposeMonth4730(fundId,month){
    ensurePurposeSafeState4730();
    const fund=purposeFundById(fundId);if(!fund)return;
    if(!canExcludeMonth4730(fundId,month,true))return;
    if(!confirm(`${fund.name}을(를) ${Number(month.slice(5,7))}월에만 제외할까요?\n\n• ${month} 예정 목적자금 0원\n• ${month} 자동 받을 돈 생성 안 함\n• 카드 청구할인 원기록은 유지\n• 이전 달 예산·거래는 변경하지 않음`))return;
    const k=key4730(fundId,month);
    if(!state.purposeFundMonthExclusions4730.includes(k))state.purposeFundMonthExclusions4730.push(k);
    if(state.purposeFundingStatus)delete state.purposeFundingStatus[k];
    removeUnprocessedPurposeDebt4730(fundId,month);
    saveState();
  }
  window.excludePurposeMonth4730=excludePurposeMonth4730;

  window.undoPurposeMonthExclude4730=function(fundId,month){
    ensurePurposeSafeState4730();
    state.purposeFundMonthExclusions4730=state.purposeFundMonthExclusions4730.filter(k=>k!==key4730(fundId,month));
    saveState();
  };
  window.resumePurposeFund4730=function(fundId){
    ensurePurposeSafeState4730();delete state.purposeFundStopFrom4730[fundId];saveState();
  };

  function futureHasProtectedHistory4730(fundId,fromMonth){
    const receipts=(state.purposeFundingReceipts||[]).some(r=>r.fundId===fundId&&String(r.purposeMonth425||(r.date||'').slice(0,7))>=fromMonth&&num4730(r.amount)>0);
    const flows=(state.cashflows||[]).some(f=>((f.budgetSource||'personal')===fundId||f.purposeFundId===fundId)&&String((f.date||'').slice(0,7))>=fromMonth&&f.type==='expense'&&num4730(f.amount)>0);
    const purchases=(state.purchases||[]).some(p=>{
      if((p.budgetSource||'personal')!==fundId)return false;
      if(String((p.date||'').slice(0,7))>=fromMonth)return true;
      return (p.schedules||[]).some(s=>String(s.billingMonth||'')>=fromMonth);
    });
    const debts=(state.debts||[]).some(d=>d.autoPurposeReceivable&&d.purposeFundId===fundId&&String(d.purposeMonth||'')>=fromMonth&&debtProcessed4730(d)>0);
    return receipts||flows||purchases||debts;
  }

  function stopPurposeFundFromNextMonth4730(fundId,month){
    ensurePurposeSafeState4730();const fund=purposeFundById(fundId);if(!fund)return;
    const stop=addMonths(month,1);
    if(futureHasProtectedHistory4730(fundId,stop)){alert(`${Number(stop.slice(5,7))}월 이후에 이미 연결된 지출·수령·처리 기록이 있어 자동 종료할 수 없습니다. 해당 기록을 먼저 확인해주세요.`);return;}
    if(!confirm(`${fund.name}을(를) ${Number(stop.slice(5,7))}월부터 사용 종료할까요?\n\n${month}까지의 모든 과거 기록은 그대로 유지되고, ${stop}부터 예정 충전과 자동 받을 돈을 만들지 않습니다.`))return;
    state.purposeFundStopFrom4730[fundId]=stop;
    (state.debts||[]).filter(d=>d.autoPurposeReceivable&&d.purposeFundId===fundId&&String(d.purposeMonth||'')>=stop&&debtProcessed4730(d)===0).forEach(d=>{state.debts=state.debts.filter(row=>row.id!==d.id);});
    Object.keys(state.purposeFundingStatus||{}).forEach(k=>{if(k.startsWith(fundId+'|')&&k.slice(k.lastIndexOf('|')+1)>=stop)delete state.purposeFundingStatus[k];});
    saveState();
  }

  function fundHasHistory4730(fundId){
    if((state.purchases||[]).some(p=>(p.budgetSource||'personal')===fundId))return true;
    if((state.cashflows||[]).some(f=>(f.budgetSource||'personal')===fundId||f.purposeFundId===fundId||f.purposeReceiptId&&((state.purposeFundingReceipts||[]).find(r=>r.id===f.purposeReceiptId)?.fundId===fundId)))return true;
    if((state.purposeFundingReceipts||[]).some(r=>r.fundId===fundId))return true;
    if((state.debts||[]).some(d=>d.purposeFundId===fundId&&debtProcessed4730(d)>0))return true;
    if((state.recurringItems||[]).some(r=>r.purposeFundId===fundId))return true;
    return false;
  }

  function fullyDeletePurposeFund4730(fundId){
    ensurePurposeSafeState4730();const fund=purposeFundById(fundId);if(!fund)return;
    if(fundHasHistory4730(fundId)){
      alert(`${fund.name}에는 과거 사용·충전·받을 돈·연결 기록이 있어 완전 삭제할 수 없습니다.\n\n과거 예산을 보호하기 위해 '이번 달만 제외' 또는 '앞으로 사용 종료'를 이용해주세요.`);return;
    }
    if(!confirm(`${fund.name}을(를) 완전히 삭제할까요?\n\n사용 이력이 없는 목적자금만 완전 삭제할 수 있으며, 과거 거래를 내 생활비로 바꾸지 않습니다.`))return;
    state.purposeFunds=(state.purposeFunds||[]).filter(f=>f.id!==fundId);
    state.purposeFundMonthExclusions4730=(state.purposeFundMonthExclusions4730||[]).filter(k=>!k.startsWith(fundId+'|'));
    delete state.purposeFundStopFrom4730[fundId];
    Object.keys(state.purposeFundingStatus||{}).forEach(k=>{if(k.startsWith(fundId+'|'))delete state.purposeFundingStatus[k];});
    state.debts=(state.debts||[]).filter(d=>!(d.autoPurposeReceivable&&d.purposeFundId===fundId&&debtProcessed4730(d)===0));
    if(state.purposeReceiptMigration&&typeof state.purposeReceiptMigration==='object')delete state.purposeReceiptMigration[fundId];
    saveState();
  }

  function ensurePurposeDeleteModal4730(){
    if(document.getElementById('purposeDeleteSafeModal4730'))return;
    document.body.insertAdjacentHTML('beforeend',`<dialog id="purposeDeleteSafeModal4730"><div class="modal"><div class="modal-head"><h2>목적자금 안전 처리</h2><button type="button" class="icon-btn" onclick="closeDialog('purposeDeleteSafeModal4730')">×</button></div><input type="hidden" id="purposeDeleteFundId4730"><div class="preview" id="purposeDeletePreview4730"></div><div class="purpose-delete-safe-actions-4730"><button type="button" class="primary-btn" id="purposeDeleteMonth4730">이번 달만 제외</button><button type="button" class="ghost-btn" id="purposeDeleteFuture4730">앞으로 사용 종료</button><button type="button" class="danger-btn" id="purposeDeleteFull4730">완전 삭제</button></div><div class="hint" style="margin-top:10px">과거 사용 이력이 있는 목적자금은 완전 삭제하지 않고 월 제외/사용 종료로 보존하는 것이 안전합니다.</div></div></dialog>`);
    const style=document.createElement('style');style.textContent=`.purpose-delete-safe-actions-4730{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:14px}.purpose-excluded-4730{border-color:#d8cdfd;background:#faf8ff}.purpose-excluded-badge-4730{display:inline-flex;margin-left:6px;padding:3px 7px;border-radius:999px;background:#efeaff;color:#6842b7;font-size:10px;font-weight:600}@media(max-width:720px){.purpose-delete-safe-actions-4730{grid-template-columns:1fr}}`;document.head.appendChild(style);
    document.getElementById('purposeDeleteMonth4730').onclick=()=>{const id=document.getElementById('purposeDeleteFundId4730').value,m=selectedPurposeMonth4730();closeDialog('purposeDeleteSafeModal4730');excludePurposeMonth4730(id,m);};
    document.getElementById('purposeDeleteFuture4730').onclick=()=>{const id=document.getElementById('purposeDeleteFundId4730').value,m=selectedPurposeMonth4730();closeDialog('purposeDeleteSafeModal4730');stopPurposeFundFromNextMonth4730(id,m);};
    document.getElementById('purposeDeleteFull4730').onclick=()=>{const id=document.getElementById('purposeDeleteFundId4730').value;closeDialog('purposeDeleteSafeModal4730');fullyDeletePurposeFund4730(id);};
  }
  ensurePurposeDeleteModal4730();

  // 기존 '삭제 → 과거 거래를 내 생활비로 변경' 동작을 완전히 차단합니다.
  deletePurposeFund=function(id){
    const fund=purposeFundById(id);if(!fund)return;ensurePurposeDeleteModal4730();
    const month=selectedPurposeMonth4730();
    document.getElementById('purposeDeleteFundId4730').value=id;
    document.getElementById('purposeDeletePreview4730').innerHTML=`<b>${esc(fund.name)}</b><br>${month} 기준으로 처리 방법을 선택해주세요.<br><br><strong>이번 달만 제외</strong>: ${month} 예정금액·자동 받을 돈만 없애고 과거는 유지<br><strong>앞으로 사용 종료</strong>: ${addMonths(month,1)}부터 예정금액·자동 받을 돈 생성 중지<br><strong>완전 삭제</strong>: 사용 이력이 전혀 없을 때만 가능`;
    openDialog('purposeDeleteSafeModal4730');
  };

  // 화면에 월 제외/종료 상태를 분명히 표시합니다.
  if(typeof renderBudget==='function'){
    const beforeRenderBudget4730=renderBudget;
    renderBudget=function(){
      const result=beforeRenderBudget4730.apply(this,arguments);
      const month=selectedPurposeMonth4730(),list=document.getElementById('purposeFundList');if(!list)return result;
      const rows=[...list.children].filter(el=>el.classList.contains('two-line-row')||el.classList.contains('card-box'));
      (state.purposeFunds||[]).forEach((fund,index)=>{
        const row=rows[index];if(!row)return;
        const excluded=isPurposeMonthExcluded4730(fund.id,month);if(!excluded)return;
        const topLabel=row.querySelector('.row-top span:first-child, .top strong');
        if(topLabel&&!topLabel.querySelector('.purpose-excluded-badge-4730')){
          const badge=document.createElement('span');badge.className='purpose-excluded-badge-4730';badge.textContent=explicitPurposeMonthExcluded4730(fund.id,month)?'이번 달 제외':'사용 종료';topLabel.appendChild(badge);
        }
        const sub=row.querySelector('.row-sub > span:first-child, .meta');
        if(sub){const stop=state.purposeFundStopFrom4730?.[fund.id]||'';sub.innerHTML=explicitPurposeMonthExcluded4730(fund.id,month)?`${month} 목적자금 제외 · 예정 0원 · 자동 받을 돈 0원 · 과거 기록 유지`:`${stop}부터 사용 종료 · 이 달 예정 0원 · 자동 받을 돈 0원 · 과거 기록 유지`;}
      });
      return result;
    };
  }

  // 신규 카드/직접지출 입력에서는 제외월/종료월 목적자금을 선택하지 않게 합니다. 과거 거래 편집은 해당 월이면 유지됩니다.
  function prunePurposeOptions4730(select,date,selected=''){
    if(!select)return;const month=String(date||'').slice(0,7)||selectedPurposeMonth4730();
    [...select.options].forEach(option=>{if(option.value&&option.value!=='personal'&&isPurposeMonthExcluded4730(option.value,month)&&option.value!==selected)option.remove();});
  }
  if(typeof fillPurchaseBudgetSources==='function'){
    const beforeFillPurchase4730=fillPurchaseBudgetSources;
    fillPurchaseBudgetSources=function(selected='personal'){const result=beforeFillPurchase4730(selected);prunePurposeOptions4730(document.getElementById('purchaseBudgetSource'),document.getElementById('purchaseDate')?.value,selected);return result;};
  }
  if(typeof fillCashflowBudgetSources282==='function'){
    const beforeFillCashflow4730=fillCashflowBudgetSources282;
    fillCashflowBudgetSources282=function(selected='personal'){const result=beforeFillCashflow4730(selected);prunePurposeOptions4730(document.getElementById('cashflowBudgetSource'),document.getElementById('cashflowDate')?.value,selected);return result;};
  }
  document.getElementById('purchaseDate')?.addEventListener('change',()=>fillPurchaseBudgetSources(document.getElementById('purchaseBudgetSource')?.value||'personal'));
  document.getElementById('cashflowDate')?.addEventListener('change',()=>fillCashflowBudgetSources282(document.getElementById('cashflowBudgetSource')?.value||'personal'));

  if(typeof buildBackup27==='function'){
    const beforeBackup4730=buildBackup27;
    buildBackup27=function(scope='all'){
      const data=beforeBackup4730(scope);
      if(data?.state&&scope==='budget'){
        data.state.purposeFundMonthExclusions4730=JSON.parse(JSON.stringify(state.purposeFundMonthExclusions4730||[]));
        data.state.purposeFundStopFrom4730=JSON.parse(JSON.stringify(state.purposeFundStopFrom4730||{}));
        data.includedKeys=Object.keys(data.state);
        if(typeof stateCounts27==='function')data.counts=stateCounts27(data.state);
        if(typeof checksum27==='function'&&typeof stableStringify27==='function')data.checksum=checksum27(stableStringify27(data.state));
      }
      if(data&&typeof data==='object')data.backupVersion=VERSION4730;
      return data;
    };
  }

  function forceVersion4730(){
    const target=`가계부 ${VERSION4730}차`;if(document.title!==target)document.title=target;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4730}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){const p=box.querySelector('p'),b=box.querySelector('.badge');if(p)p.innerHTML=`<b>가계부 ${VERSION4730}차</b>가 적용되어 있습니다. 목적자금 삭제는 과거 거래를 내 생활비로 바꾸지 않으며, 이번 달만 제외하면 그 달 예정금액·자동 받을 돈만 0원으로 처리하고 과거월 기록은 그대로 보존합니다.`;if(b)b.textContent=`현재 버전 ${VERSION4730}차`;}
  }

  // 현재 상태에 제외월이 있으면 기존 자동 받을 돈을 즉시 정리합니다.
  (state.purposeFundMonthExclusions4730||[]).forEach(k=>{const i=k.lastIndexOf('|');if(i>0)removeUnprocessedPurposeDebt4730(k.slice(0,i),k.slice(i+1));});
  try{if(typeof syncAllPurposeReceivables290==='function')syncAllPurposeReceivables290();}catch(error){console.warn('47.33 목적자금 받을 돈 동기화 오류',error);}
  forceVersion4730();
  try{renderAll();renderBudget();renderDebts();renderTop();}catch(error){console.warn('47.33 목적자금 안전처리 초기화 오류',error);}
  const titleNode=document.querySelector('title');if(titleNode)new MutationObserver(()=>forceVersion4730()).observe(titleNode,{childList:true,characterData:true,subtree:true});
  window.addEventListener('load',()=>setTimeout(()=>{forceVersion4730();try{renderBudget();renderDebts();renderTop();}catch(error){}},1000));
  [1800,3600,7000,12000,22000].forEach(delay=>setTimeout(forceVersion4730,delay));
})();
;

/* ---- [173] v4731-budget-close-adjustments ---- */
(()=>{
  const VERSION4731='52';

  function clone4731(value){try{return JSON.parse(JSON.stringify(value));}catch(_){return value}}
  function ensureBudgetAdjustments4731(){
    state.budgetPostCloseAdjustments4731=Array.isArray(state.budgetPostCloseAdjustments4731)?state.budgetPostCloseAdjustments4731:[];
  }

  const normalizeStateBefore4731=normalizeState;
  normalizeState=function(raw){
    const normalized=normalizeStateBefore4731(raw);
    normalized.budgetPostCloseAdjustments4731=Array.isArray(raw?.budgetPostCloseAdjustments4731)?clone4731(raw.budgetPostCloseAdjustments4731):[];
    return normalized;
  };
  try{
    const raw=JSON.parse(localStorage.getItem(STORE_KEY)||'null');
    if(Array.isArray(raw?.budgetPostCloseAdjustments4731))state.budgetPostCloseAdjustments4731=clone4731(raw.budgetPostCloseAdjustments4731);
  }catch(error){console.warn('47.33 마감후 예산변동 복원 실패',error)}
  ensureBudgetAdjustments4731();

  function appliedAdjustmentCarryover4731(month){
    ensureBudgetAdjustments4731();
    return state.budgetPostCloseAdjustments4731
      .filter(row=>row.status==='applied'&&row.targetMonth===month)
      .reduce((sum,row)=>sum+Number(row.amount||0),0);
  }
  const budgetCarryoverIntoBefore4731=budgetCarryoverInto401;
  budgetCarryoverInto401=function(month){
    return Number(budgetCarryoverIntoBefore4731(month)||0)+appliedAdjustmentCarryover4731(month);
  };

  const incomingBudgetSourcesBefore4731=incomingBudgetSources402;
  incomingBudgetSources402=function(month){
    const rows=(incomingBudgetSourcesBefore4731(month)||[]).map(row=>({...row,kind4731:'closing'}));
    ensureBudgetAdjustments4731();
    state.budgetPostCloseAdjustments4731
      .filter(row=>row.status==='applied'&&row.targetMonth===month)
      .forEach(row=>rows.push({sourceMonth:row.sourceMonth,amount:Number(row.amount||0),kind4731:'adjustment',reason4731:row.reason||'마감 후 변동',resolvedAt4731:row.resolvedAt||''}));
    return rows.sort((a,b)=>(a.sourceMonth||'').localeCompare(b.sourceMonth||''));
  };

  function resolvedDelta4731(month){
    ensureBudgetAdjustments4731();
    return state.budgetPostCloseAdjustments4731
      .filter(row=>row.sourceMonth===month&&row.status!=='pending'&&row.status!=='cancelled')
      .reduce((sum,row)=>sum+Number(row.amount||0),0);
  }
  function pendingAdjustment4731(month){
    ensureBudgetAdjustments4731();
    return state.budgetPostCloseAdjustments4731.find(row=>row.sourceMonth===month&&row.status==='pending')||null;
  }
  function nextPendingAdjustment4731(){
    ensureBudgetAdjustments4731();
    return state.budgetPostCloseAdjustments4731
      .filter(row=>row.status==='pending'&&Math.abs(Number(row.amount||0))>=0.5)
      .sort((a,b)=>(a.sourceMonth||'').localeCompare(b.sourceMonth||''))[0]||null;
  }

  function relevantShadow4731(){
    return clone4731({
      purchases:state.purchases||[],cashflows:state.cashflows||[],debts:state.debts||[],recurringItems:state.recurringItems||[],
      monthlyBudgets:state.monthlyBudgets||{},purposeFunds:state.purposeFunds||[],purposeFundMonthExclusions4730:state.purposeFundMonthExclusions4730||[],
      purposeFundStopFrom4730:state.purposeFundStopFrom4730||{},savingsPlans:state.savingsPlans||[],investments:state.investments||[]
    });
  }
  let shadow4731=relevantShadow4731();
  let actionHint4731='';

  function mapById4731(rows){const map=new Map();(rows||[]).forEach((row,index)=>map.set(String(row?.id??index),row));return map}
  function changedRow4731(before,after,key){
    const a=mapById4731(before?.[key]),b=mapById4731(after?.[key]);
    const ids=new Set([...a.keys(),...b.keys()]);
    for(const id of ids){
      const old=a.get(id),now=b.get(id);
      if(JSON.stringify(old)!==JSON.stringify(now))return {old,now};
    }
    return null;
  }
  function actionReason4731(before,after){
    if(actionHint4731)return actionHint4731;
    let ch=changedRow4731(before,after,'purchases');
    if(ch){
      const row=ch.now||ch.old||{};const added=!ch.old,removed=!ch.now;
      const oldDiscount=JSON.stringify((ch.old?.schedules||[]).map(x=>[x.statementDiscount4725,x.statementAmount4725]));
      const newDiscount=JSON.stringify((ch.now?.schedules||[]).map(x=>[x.statementDiscount4725,x.statementAmount4725]));
      if(!added&&!removed&&oldDiscount!==newDiscount)return `카드 청구할인 수정 · ${row.merchant||'카드 사용'}`;
      return `${added?'카드내역 추가':removed?'카드내역 삭제':'카드내역 수정'} · ${row.merchant||'카드 사용'}`;
    }
    ch=changedRow4731(before,after,'cashflows');if(ch){const row=ch.now||ch.old||{};return `${!ch.old?'통장내역 추가':!ch.now?'통장내역 삭제':'통장내역 수정'} · ${row.description||'통장 거래'}`}
    ch=changedRow4731(before,after,'debts');if(ch){const row=ch.now||ch.old||{};return `받을 돈·줄 돈 처리 · ${row.person||''} ${row.title||''}`.trim()}
    ch=changedRow4731(before,after,'recurringItems');if(ch){const row=ch.now||ch.old||{};return `고정항목 변경 · ${row.description||'고정항목'}`}
    ch=changedRow4731(before,after,'purposeFunds');if(ch){const row=ch.now||ch.old||{};return `목적자금 변경 · ${row.name||'목적자금'}`}
    if(JSON.stringify(before?.monthlyBudgets)!==JSON.stringify(after?.monthlyBudgets))return '월 예산 기준 수정';
    if(JSON.stringify(before?.purposeFundMonthExclusions4730)!==JSON.stringify(after?.purposeFundMonthExclusions4730))return '목적자금 월 제외 처리';
    return '마감 후 예산 반영 내역 변경';
  }

  function syncPostCloseAdjustments4731(reason='마감 후 예산 반영 내역 변경'){
    ensureBudgetRolloverState401();ensureBudgetAdjustments4731();
    let changed=false;
    const decisions=state.monthlyBudgetRolloverDecisions401||{};
    Object.keys(decisions).sort().forEach(month=>{
      const decision=decisions[month];if(!decision)return;
      const ending=Number(budgetMetrics27(month)?.remainingBudget||0);
      const baseline=Number(decision.amount||0);
      const resolved=resolvedDelta4731(month);
      const desired=ending-baseline-resolved;
      let pending=pendingAdjustment4731(month);
      if(Math.abs(desired)<0.5){
        if(pending){state.budgetPostCloseAdjustments4731=state.budgetPostCloseAdjustments4731.filter(row=>row!==pending);changed=true}
        return;
      }
      if(!pending){
        pending={id:`bpa4731-${Date.now()}-${Math.random().toString(36).slice(2,8)}`,sourceMonth:month,amount:desired,status:'pending',targetMonth:'',reason,detectedAt:new Date().toISOString(),changes4731:[{amount:desired,reason,at:new Date().toISOString()}]};
        state.budgetPostCloseAdjustments4731.push(pending);changed=true;
      }else if(Math.abs(Number(pending.amount||0)-desired)>=0.5){
        const increment=desired-Number(pending.amount||0);
        pending.amount=desired;pending.reason=reason;pending.updatedAt=new Date().toISOString();
        pending.changes4731=Array.isArray(pending.changes4731)?pending.changes4731:[];
        pending.changes4731.push({amount:increment,reason,at:new Date().toISOString()});changed=true;
      }
    });
    return changed;
  }

  const saveStateBefore4731=saveState;
  saveState=function(...args){
    const before=shadow4731;
    const result=saveStateBefore4731.apply(this,args);
    const after=relevantShadow4731();
    const reason=actionReason4731(before,after);
    const adjustmentChanged=syncPostCloseAdjustments4731(reason);
    actionHint4731='';
    if(adjustmentChanged){
      try{saveStateBefore4731.apply(this,args)}catch(error){console.warn('47.33 마감후 변동 추가저장 실패',error)}
    }
    shadow4731=relevantShadow4731();
    try{renderBudgetRolloverReminder401();decorateCarryoverBadge4731()}catch(error){}
    return result;
  };

  // 과거월이 수정됐다는 이유만으로 전체 마감을 다시 요구하지 않습니다.
  pendingBudgetRollover401=function(){
    ensureBudgetRolloverState401();
    const start=state.budgetRolloverStartMonth401,current=currentMonth(),todayText=today();
    let month=start,guard=0;
    while(month<=current&&guard++<240){
      const eligible=todayText>=monthEndDate401(month);const snapshot=budgetMonthSnapshot402(month);const decision=state.monthlyBudgetRolloverDecisions401?.[month];
      if(eligible&&!decision&&snapshot.ending!==0)return {sourceMonth:month,targetMonth:addMonths(month,1),amount:snapshot.ending,fullAmount:snapshot.ending,allocations:[]};
      if(eligible&&decision&&decision.decision!=='reset'){
        const allocated=decisionAllocations403(month).reduce((s,row)=>s+Number(row.amount||0),0);
        const originalRemaining=Number(decision.amount||0)-allocated;
        if(Math.abs(originalRemaining)>=0.5)return {sourceMonth:month,targetMonth:addMonths(month,1),amount:originalRemaining,fullAmount:Number(decision.amount||0),allocations:decisionAllocations403(month)};
      }
      month=addMonths(month,1);
    }
    return null;
  };

  function adjustmentSign4731(value){value=Number(value||0);return `${value>0?'+':value<0?'-':''}${won(Math.abs(value))}`}
  function adjustmentMeaning4731(value){return Number(value||0)>=0?'남은 예산 증가':'남은 예산 감소'}

  const renderBudgetRolloverReminderBefore4731=renderBudgetRolloverReminder401;
  renderBudgetRolloverReminder401=function(){
    const pending=nextPendingAdjustment4731();
    if(!pending)return renderBudgetRolloverReminderBefore4731();
    const section=ensureBudgetRolloverReminder401();if(!section)return;
    const dismissKey=`budgetPostCloseDismissed4731:${pending.id}`;
    if(sessionStorage.getItem(dismissKey)==='1'){section.hidden=true;return}
    section.hidden=false;section.innerHTML=`
      <div class="budget-rollover-head-401">
        <span class="budget-rollover-icon-401" aria-hidden="true">✏️</span>
        <div class="budget-rollover-copy-401"><b>${monthLabel401(pending.sourceMonth)} 마감 후 예산이 변경됐어요</b><p>${esc(pending.reason||'예산 반영 내역 변경')} 때문에 마감 당시보다 <b>${adjustmentSign4731(pending.amount)}</b> 변동되었습니다. 기존 마감은 그대로 두고 이 변동분만 따로 처리할 수 있습니다.</p></div>
        <span class="budget-rollover-amount-401">${adjustmentMeaning4731(pending.amount)} ${won(Math.abs(Number(pending.amount||0)))}</span>
      </div>
      <div class="budget-rollover-actions-401"><button type="button" class="small-btn carry-401" onclick="openBudgetAdjustment4731('${pending.sourceMonth}')">변동분 처리</button><button type="button" class="small-btn" onclick="sessionStorage.setItem('${dismissKey}','1');renderBudgetRolloverReminder401()">나중에</button></div>`;
  };

  function ensureBudgetAdjustmentDialog4731(){
    let dialog=document.getElementById('budgetAdjustmentModal4731');if(dialog)return dialog;
    dialog=document.createElement('dialog');dialog.id='budgetAdjustmentModal4731';dialog.innerHTML='<div class="modal"><div class="modal-head"><h2 id="budgetAdjustmentTitle4731">마감 후 예산 변동</h2><button type="button" class="icon-btn" onclick="closeDialog(\'budgetAdjustmentModal4731\')">×</button></div><div id="budgetAdjustmentBody4731"></div><div class="form-actions"><button type="button" class="ghost-btn" onclick="closeDialog(\'budgetAdjustmentModal4731\')">닫기</button></div></div>';
    document.body.appendChild(dialog);return dialog;
  }
  function targetOptions4731(sourceMonth,selected=''){
    const start=addMonths(sourceMonth,1),base=(selected&&selected>sourceMonth)?selected:(currentMonth()>sourceMonth?currentMonth():start);let html='';
    for(let i=0;i<36;i++){const m=addMonths(start,i);html+=`<option value="${m}" ${m===base?'selected':''}>${m.slice(0,4)}년 ${Number(m.slice(5,7))}월</option>`}return html;
  }
  window.openBudgetAdjustment4731=function(month){
    const row=pendingAdjustment4731(month);if(!row)return;
    const dialog=ensureBudgetAdjustmentDialog4731();
    document.getElementById('budgetAdjustmentTitle4731').textContent=`${month.slice(0,4)}년 ${Number(month.slice(5,7))}월 마감 후 변동`;
    const changes=(row.changes4731||[]).slice().reverse();
    document.getElementById('budgetAdjustmentBody4731').innerHTML=`
      <div class="budget-adjustment-summary-4731"><div><span>마감 후 변동</span><b>${adjustmentSign4731(row.amount)}</b></div><div><span>현재 의미</span><b>${adjustmentMeaning4731(row.amount)}</b></div></div>
      <div class="budget-adjustment-card-4731"><b>왜 달라졌나요?</b><div class="budget-adjustment-reason-4731">${esc(row.reason||'예산 반영 내역 변경')}</div>${changes.length>1?`<div class="budget-adjustment-history-4731">${changes.map(ch=>`<div class="budget-adjustment-history-row-4731"><div>${String(ch.at||'').slice(0,10)}</div><div>${esc(ch.reason||'변경')}<div class="meta">이 변경으로 ${adjustmentSign4731(ch.amount)}</div></div><div class="amount">${adjustmentSign4731(ch.amount)}</div></div>`).join('')}</div>`:''}</div>
      <div class="budget-adjustment-choice-4731"><label>이 변동분만 이월할 월</label><select id="budgetAdjustmentTarget4731">${targetOptions4731(month,row.targetMonth)}</select><div class="budget-adjustment-actions-4731"><button type="button" class="small-btn primary" onclick="applyBudgetAdjustment4731('${month}')">${adjustmentSign4731(row.amount)}만 이월</button><button type="button" class="small-btn" onclick="keepBudgetAdjustment4731('${month}')">이월 안 하고 ${month.slice(5,7)}월에만 반영</button></div></div>
      <div class="budget-adjustment-choice-4731"><label>전체 금액을 다시 마감해야 한다면</label><div class="budget-adjustment-reason-4731">기존 마감·이월을 취소하고 현재 ${month.slice(5,7)}월의 전체 남은 예산을 기준으로 다시 마감합니다.</div><div class="budget-adjustment-actions-4731"><button type="button" class="small-btn danger" onclick="showFullReclose4731('${month}')">전체금액 다시 마감</button></div></div>`;
    openDialog('budgetAdjustmentModal4731');
  };
  window.applyBudgetAdjustment4731=function(month){
    const row=pendingAdjustment4731(month);if(!row)return;const target=document.getElementById('budgetAdjustmentTarget4731')?.value||'';
    if(!target||target<=month){alert('이월할 월은 변경된 월보다 이후여야 합니다.');return}
    row.status='applied';row.targetMonth=target;row.resolvedAt=new Date().toISOString();
    actionHint4731=`${month} 마감 후 변동 ${adjustmentSign4731(row.amount)} → ${target} 추가 이월`;
    sessionStorage.removeItem(`budgetPostCloseDismissed4731:${row.id}`);closeDialog('budgetAdjustmentModal4731');saveState();
  };
  window.keepBudgetAdjustment4731=function(month){
    const row=pendingAdjustment4731(month);if(!row)return;
    row.status='kept';row.targetMonth='';row.resolvedAt=new Date().toISOString();
    actionHint4731=`${month} 마감 후 변동 ${adjustmentSign4731(row.amount)} 이월 안 함`;
    sessionStorage.removeItem(`budgetPostCloseDismissed4731:${row.id}`);closeDialog('budgetAdjustmentModal4731');saveState();
  };
  window.showFullReclose4731=function(month){
    const dialog=ensureBudgetAdjustmentDialog4731();
    const ending=Number(budgetMetrics27(month)?.remainingBudget||0);
    const decision=state.monthlyBudgetRolloverDecisions401?.[month];
    document.getElementById('budgetAdjustmentTitle4731').textContent=`${month.slice(0,4)}년 ${Number(month.slice(5,7))}월 전체 다시 마감`;
    document.getElementById('budgetAdjustmentBody4731').innerHTML=`
      <div class="budget-adjustment-summary-4731">
        <div><span>현재 전체 남은 예산</span><b>${adjustmentSign4731(ending)}</b></div>
        <div><span>기존 마감 당시</span><b>${adjustmentSign4731(Number(decision?.amount||0))}</b></div>
      </div>
      <div class="budget-adjustment-choice-4731">
        <label>전체 금액 다시 마감</label>
        <div class="budget-adjustment-reason-4731">
          기존 ${month.slice(5,7)}월 마감 기록과 이 달의 마감 후 변동 처리기록을 취소한 뒤,
          현재 전체 남은 예산을 기존 월말 마감 화면에서 다시 처리합니다.
          기존처럼 한 달로 전액 이월하거나 여러 달로 나눠 이월할 수 있습니다.
        </div>
        <div class="budget-adjustment-actions-4731">
          <button type="button" class="small-btn danger" onclick="startFullReclose4731('${month}')">기존 마감 취소 후 다시 마감</button>
          <button type="button" class="small-btn" onclick="openBudgetAdjustment4731('${month}')">뒤로</button>
        </div>
      </div>`;
  };
  window.startFullReclose4731=function(month){
    if(!confirm(`${month}의 기존 마감/이월을 취소하고 현재 전체 남은 예산으로 다시 마감할까요?\n\n기존 마감으로 다른 달에 반영된 이월액은 먼저 제거되고, 이어서 새 마감 화면에서 다시 배분할 수 있습니다.`))return;
    state.budgetPostCloseAdjustments4731=(state.budgetPostCloseAdjustments4731||[]).filter(row=>row.sourceMonth!==month);
    delete state.monthlyBudgetRolloverDecisions401[month];
    try{syncLegacyBudgetCarryovers403()}catch(error){}
    actionHint4731=`${month} 전체 예산 재마감 시작`;
    closeDialog('budgetAdjustmentModal4731');
    saveState();
    sessionStorage.removeItem(`budgetRolloverDismissed401:${month}`);
    setTimeout(()=>{try{renderBudgetRolloverReminder401();renderBudgetHistory402();}catch(error){}},0);
  };

  function decorateCarryoverBadge4731(){
    const month=document.getElementById('mainMonth')?.value||currentMonth();
    document.querySelectorAll('#statBudgetSub .budget-rollover-note-401:not(.budget-discount-credit-note-top-4726)').forEach(el=>{if(!String(el.textContent||'').includes('이월'))return;el.classList.add('budget-rollover-click-4731');el.title='월 예산 상세에서 이월 출처 확인';el.onclick=null;el.onkeydown=null;el.removeAttribute('role');el.removeAttribute('tabindex');});
  }
  const renderTopBefore4731=renderTop;
  renderTop=function(...args){const result=renderTopBefore4731.apply(this,args);decorateCarryoverBadge4731();return result};

  const renderBudgetProcessingBefore4731=renderBudgetProcessing402;
  renderBudgetProcessing402=function(snapshot){
    const pending=pendingAdjustment4731(snapshot.month);
    if(!pending)return renderBudgetProcessingBefore4731(snapshot);
    return `<div class="budget-processing-title-402"><b>월말잔액 처리</b><span class="badge card">기존 마감 유지 · 변동 처리 대기</span></div><div class="budget-adjustment-card-4731"><div class="budget-adjustment-head-4731"><div><b>${snapshot.month} 마감 후 변동</b><div class="budget-adjustment-reason-4731">${esc(pending.reason||'예산 반영 내역 변경')}</div></div><span class="budget-adjustment-amount-4731">${adjustmentSign4731(pending.amount)}</span></div><div class="budget-adjustment-actions-4731"><button type="button" class="small-btn primary" onclick="openBudgetAdjustment4731('${snapshot.month}')">변동분 처리</button></div></div>`;
  };

  const buildBackupBefore4731=buildBackup27;
  buildBackup27=function(scope='all'){
    const data=buildBackupBefore4731(scope);ensureBudgetAdjustments4731();
    if(data?.state&&(scope==='all'||scope==='budget')){data.state.budgetPostCloseAdjustments4731=clone4731(state.budgetPostCloseAdjustments4731);data.includedKeys=Object.keys(data.state);if(typeof stateCounts27==='function')data.counts=stateCounts27(data.state);if(typeof checksum27==='function'&&typeof stableStringify27==='function')data.checksum=checksum27(stableStringify27(data.state));}
    if(data&&typeof data==='object')data.backupVersion=VERSION4731;return data;
  };

  function forceVersion4731(){
    const target=`가계부 ${VERSION4731}차`;if(document.title!==target)document.title=target;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4731}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){const p=box.querySelector('p'),b=box.querySelector('.badge');if(p)p.innerHTML=`<b>가계부 ${VERSION4731}차</b>가 적용되어 있습니다. 이월 금액의 출처를 월별로 확인할 수 있고, 이미 마감한 달의 카드·통장 등 예산 내역이 나중에 바뀌면 전체 재마감 대신 변동분만 원하는 월로 추가 이월하거나 원래 달에 남기도록 처리할 수 있습니다. 상단 📅 아이콘으로 캘린더 웹앱을 바로 열 수 있습니다.`;if(b)b.textContent=`현재 버전 ${VERSION4731}차`;}
  }

  // 47.33 적용 시 이미 과거 마감액과 현재액이 다른 달도 '전체 재마감' 대신 변동분으로 한 번만 잡습니다.
  try{syncPostCloseAdjustments4731('47.33 적용 전 마감 후 변경사항');}catch(error){console.warn('47.33 기존 변동 감지 실패',error)}
  shadow4731=relevantShadow4731();
  forceVersion4731();
  try{renderAll();renderTop();renderBudgetRolloverReminder401();decorateCarryoverBadge4731()}catch(error){console.warn('47.33 예산 이월/변동 화면 초기화 오류',error)}
  const titleNode=document.querySelector('title');if(titleNode)new MutationObserver(()=>forceVersion4731()).observe(titleNode,{childList:true,characterData:true,subtree:true});
  window.addEventListener('load',()=>setTimeout(()=>{forceVersion4731();try{renderTop();renderBudgetRolloverReminder401();decorateCarryoverBadge4731()}catch(error){}},1000));
  [1800,3600,7000,12000,22000].forEach(delay=>setTimeout(forceVersion4731,delay));
})();
;

/* ---- [174] v4734-auto-funding-script ---- */
(()=>{
  'use strict';
  const VERSION4734='52';
  const AUTO_DESC4734='자동 이체예정 · 예정출금 보충';

  function ensureAutoFundingState4734(target=state){
    if(!target||typeof target!=='object')return;
    if(!target.autoFundingSources4734||typeof target.autoFundingSources4734!=='object'||Array.isArray(target.autoFundingSources4734))target.autoFundingSources4734={};
    if(!target.autoFundingDefaultSources4746||typeof target.autoFundingDefaultSources4746!=='object'||Array.isArray(target.autoFundingDefaultSources4746))target.autoFundingDefaultSources4746={};
    if(!target.autoFundingReserve4734||typeof target.autoFundingReserve4734!=='object'||Array.isArray(target.autoFundingReserve4734))target.autoFundingReserve4734={};
  }
  ensureAutoFundingState4734();

  const normalizeStateBefore4734=normalizeState;
  normalizeState=function(raw){
    const normalized=normalizeStateBefore4734(raw);
    normalized.autoFundingSources4734=(raw?.autoFundingSources4734&&typeof raw.autoFundingSources4734==='object'&&!Array.isArray(raw.autoFundingSources4734))?{...raw.autoFundingSources4734}:{};
    normalized.autoFundingDefaultSources4746=(raw?.autoFundingDefaultSources4746&&typeof raw.autoFundingDefaultSources4746==='object'&&!Array.isArray(raw.autoFundingDefaultSources4746))?{...raw.autoFundingDefaultSources4746}:{};
    normalized.autoFundingReserve4734=(raw?.autoFundingReserve4734&&typeof raw.autoFundingReserve4734==='object'&&!Array.isArray(raw.autoFundingReserve4734))?{...raw.autoFundingReserve4734}:{};
    Object.keys(normalized.autoFundingReserve4734).forEach(id=>normalized.autoFundingReserve4734[id]=Math.max(0,Number(normalized.autoFundingReserve4734[id]||0)));
    return normalized;
  };

  function fundingKey4734(month,targetId){return `${month}|${targetId}`}
  function reserve4734(accountId){ensureAutoFundingState4734();return Math.max(0,Number(state.autoFundingReserve4734[accountId]||0))}
  function fundingSource4734(month,targetId){ensureAutoFundingState4734();const id=state.autoFundingSources4734[fundingKey4734(month,targetId)]||state.autoFundingDefaultSources4746?.[targetId]||'';return activeAccounts4823().some(a=>a.id===id&&a.id!==targetId)?id:''}
  function loanRecurringIds4734(){return new Set((state.loans||[]).filter(l=>l&&l.loanType!=='overdraft').map(l=>l.recurringItemId).filter(Boolean))}
  function isAutoFundingFlow4734(flow){return !!flow?.autoFunding4734}

  function targetEvents4734(accountId,month){
    const loanIds=loanRecurringIds4734();
    const all=(typeof pendingAccountItems280==='function'?pendingAccountItems280(accountId,month):[]).filter(row=>{
      if(row?.flowId){
        const flow=(state.cashflows||[]).find(item=>item.id===row.flowId);
        // 이 계좌로 들어오는 자동보충은 지금 다시 계산할 대상이므로 제외합니다.
        // 반대로 이 계좌가 다른 납부계좌로 보내는 자동이체는 실제 예정출금이므로 포함합니다.
        if(isAutoFundingFlow4734(flow)&&flow.targetAccountId===accountId)return false;
      }
      return true;
    });
    const triggers=all.filter(row=>row.kind==='cardDue'||(row.recurringId&&loanIds.has(row.recurringId)));
    return {events:all,triggers};
  }

  function targetIdsForMonth4734(month){
    const ids=new Set();
    // 47.37: 카드·대출 납부계좌만 보지 않고, 이번 달 예정입출금을 날짜순으로 반영했을 때
    // 한 번이라도 0원 아래로 내려가는 모든 통장을 자동 보충 대상에 포함합니다.
    activeAccounts4823().forEach(account=>{
      if(!account?.id)return;
      const plan=autoFundingPlan4734(account.id,month);
      if(plan.triggers.length||plan.plans.length||fundingSource4734(month,account.id))ids.add(account.id);
    });
    Object.keys(state.autoFundingSources4734||{}).forEach(key=>{const [m,id]=String(key).split('|');if(m===month&&id)ids.add(id)});
    Object.keys(state.autoFundingDefaultSources4746||{}).forEach(id=>{if(id)ids.add(id)});
    return [...ids].filter(id=>accountById(id)&&accountById(id).archived4823!==true);
  }

  function autoFundingPlan4734(accountId,month){
    if(typeof window.futureAutoFundingPlan4746==='function'){const future=window.futureAutoFundingPlan4746(accountId,month);if(future)return future;}
    const account=accountById(accountId);
    const keep=reserve4734(accountId);
    const {events,triggers}=targetEvents4734(accountId,month);
    const triggerDates=new Set(triggers.map(row=>row.date));
    const byDate=new Map();
    events.forEach(row=>{if(!byDate.has(row.date))byDate.set(row.date,[]);byDate.get(row.date).push(row)});
    let balance=Number(accountBalance(accountId)||0);
    const startBalance=balance;
    const plans=[];
    [...byDate.keys()].sort().forEach(date=>{
      const rows=byDate.get(date)||[];
      const net=rows.reduce((sum,row)=>sum+Number(row.amount||0),0);
      balance+=net;

      // 47.37 계산 규칙
      // 1) 목표잔액은 강제 하한선이 아니다. 현재 실제잔액이 목표보다 낮다는 이유만으로 즉시보충/오류 처리하지 않는다.
      // 2) 다만 '예정출금이 있는 날'에는 그 출금 반영 후 목표잔액까지 남도록 보충한다.
      //    현재 이미 목표보다 부족한 금액이 있다면 그 부족분도 이 날의 보충액에 함께 포함한다.
      // 3) 카드값·대출이자뿐 아니라 일반 고정지출/예정출금에도 같은 목표잔액 규칙을 적용한다.
      const isPaymentDate=triggerDates.has(date);
      const hasScheduledOutflow=rows.some(row=>Number(row.amount||0)<0);
      const targetBalance=hasScheduledOutflow?keep:0;
      if(balance<targetBalance){
        const amount=Math.max(0,Math.round(targetBalance-balance));
        if(amount>0){plans.push({date,amount,balanceBeforeFunding:balance,balanceAfterFunding:balance+amount,reason:isPaymentDate?'payment-reserve':'reserve-preserve'});balance+=amount;}
      }
    });
    return {account,month,reserve:keep,startBalance,events,triggers,plans,projectedAfter:balance,total:plans.reduce((s,p)=>s+p.amount,0)};
  }

  function autoFlowBaseKey4734(month,targetId,date){return `${month}|${targetId}|${date}`}
  // 원래 자동보충 항목의 식별자(월|원래 납부계좌|예정일)를 구합니다.
  // 완료하면서 실제 받는 통장을 바꿔도 base key가 남아 있어 원래 예정 건과 같은 건인지 매칭할 수 있습니다.
  // base key가 없는 예전 저장분은 메모 앞의 납부계좌 이름과 예정일로 찾습니다.
  function autoFundingOriginalKey4734(flow){
    if(!isAutoFundingFlow4734(flow))return '';
    const base=String(flow.autoFundingBaseKey4734||'');
    if(base)return base;
    const month=String(flow.autoFundingMonth4734||String(flow.date||'').slice(0,7));
    const memoMatch=String(flow.memo||'').match(/^(.+?) 카드·대출 납부 자동보충/);
    if(memoMatch&&flow.date){
      const target=(state.accounts||[]).find(account=>account?.name===memoMatch[1]);
      if(target?.id)return autoFlowBaseKey4734(month,target.id,flow.date);
    }
    return flow.date?autoFlowBaseKey4734(month,flow.targetAccountId||'',flow.date):'';
  }
  window.autoFundingOriginalKey4734=autoFundingOriginalKey4734;
  function belongsToAutoTarget4734(flow,month,targetId){
    if(!isAutoFundingFlow4734(flow))return false;
    const key=autoFundingOriginalKey4734(flow);
    if(key)return key.startsWith(`${month}|${targetId}|`);
    return flow.autoFundingMonth4734===month&&flow.targetAccountId===targetId;
  }
  function pendingAutoFlows4734(month,targetId){return (state.cashflows||[]).filter(flow=>!flow.plannedCompleted&&belongsToAutoTarget4734(flow,month,targetId))}

  function syncTargetAutoFunding4734(month,targetId){
    ensureAutoFundingState4734();
    const sourceId=fundingSource4734(month,targetId);
    const targetFlows=(state.cashflows||[]).filter(flow=>belongsToAutoTarget4734(flow,month,targetId));
    // 같은 원래 자동보충 항목이 이미 완료됐다면(완료하면서 실제 계좌·금액을 바꿨더라도) 그 예정일은 다시 미완료로 만들지 않습니다.
    const completedKeys=new Set(targetFlows.filter(flow=>flow.plannedCompleted).map(flow=>autoFundingOriginalKey4734(flow)));
    const existing=targetFlows.filter(flow=>!flow.plannedCompleted);
    if(!sourceId){
      if(existing.length){state.cashflows=state.cashflows.filter(flow=>!existing.includes(flow));return true;}
      return false;
    }
    const plan=autoFundingPlan4734(targetId,month);
    const desired=new Map(plan.plans.map(item=>[autoFlowBaseKey4734(month,targetId,item.date),item]));
    let changed=false;
    const seen=new Set();
    for(const flow of [...existing]){
      const key=autoFundingOriginalKey4734(flow)||autoFlowBaseKey4734(month,targetId,flow.date||'');
      const want=desired.get(key);
      if(!want||seen.has(key)||completedKeys.has(key)){
        state.cashflows=state.cashflows.filter(item=>item!==flow);changed=true;continue;
      }
      seen.add(key);
      const nextAmount=Math.max(0,Math.round(Number(want.amount||0)));
      if(flow.accountId!==sourceId||flow.targetAccountId!==targetId||flow.date!==want.date||Number(flow.amount||0)!==nextAmount||flow.description!==AUTO_DESC4734){
        Object.assign(flow,{accountId:sourceId,targetAccountId:targetId,date:want.date,amount:nextAmount,description:AUTO_DESC4734,autoFundingBaseKey4734:key,autoFundingMonth4734:month,memo:`${accountById(targetId)?.name||'납부계좌'} 카드·대출 납부 자동보충 · 목표잔액 ${won(reserve4734(targetId))}`});
        changed=true;
      }
    }
    desired.forEach((want,key)=>{
      if(seen.has(key)||completedKeys.has(key)||Number(want.amount||0)<=0)return;
      state.cashflows.push({
        id:uid('flow'),type:'transfer',date:want.date,accountId:sourceId,targetAccountId:targetId,
        description:AUTO_DESC4734,amount:Math.max(0,Math.round(Number(want.amount||0))),
        majorCategoryId:'',subCategoryId:'',majorCategory:'',subCategory:'',
        memo:`${accountById(targetId)?.name||'납부계좌'} 카드·대출 납부 자동보충 · 목표잔액 ${won(reserve4734(targetId))}`,
        plannedTopup:true,plannedCompleted:false,plannedCompletedDate:'',manualScheduledTransfer368:false,
        autoFunding4734:true,autoFundingBaseKey4734:key,autoFundingMonth4734:month,cardBillingMonth:month,
        overdraftPriorityMode:'auto-funding-4734',excludeFromIncome:false,budgetSource:'personal',purposeReceiptId:''
      });
      changed=true;
    });
    return changed;
  }

  function configuredMonths4734(){
    ensureAutoFundingState4734();
    const set=new Set([document.getElementById('mainMonth')?.value||currentMonth()]);
    Object.keys(state.autoFundingSources4734||{}).forEach(key=>{const month=String(key).slice(0,7);if(/^\d{4}-\d{2}$/.test(month))set.add(month)});
    // 47.46: 기본설정으로 이미 만들어진 미래 자동이체는 카드값 등이 바뀔 때 계속 재계산합니다.
    (state.cashflows||[]).forEach(flow=>{const month=flow?.autoFundingMonth4734||'';if(flow?.autoFunding4734&&!flow?.plannedCompleted&&/^\d{4}-\d{2}$/.test(month))set.add(month)});
    return [...set];
  }
  function syncAutoFunding4734(){
    ensureAutoFundingState4734();
    let any=false;
    // A통장이 B통장의 출금원천이 되는 경우도 있어 3회 이내에서 안정화합니다.
    for(let pass=0;pass<3;pass++){
      let changed=false;
      for(const month of configuredMonths4734()){
        for(const targetId of targetIdsForMonth4734(month))changed=syncTargetAutoFunding4734(month,targetId)||changed;
      }
      any=any||changed;
      if(!changed)break;
    }
    return any;
  }

  window.saveAutoFundingSettings4736=function(month,targetId,button){
    ensureAutoFundingState4734();
    const card=button?.closest?.('.auto-funding-card-4734');
    if(!card)return;
    const sourceEl=card.querySelector('[data-auto-funding-source-4736]');
    const reserveEl=card.querySelector('[data-auto-funding-reserve-4736]');
    const sourceId=sourceEl?.value||'';
    const key=fundingKey4734(month,targetId);
    if(sourceId&&sourceId!==targetId)state.autoFundingDefaultSources4746[targetId]=sourceId;else delete state.autoFundingDefaultSources4746[targetId];
    // 47.46부터 화면에서 저장한 값은 월별 값이 아니라 앞으로 계속 쓰는 기본 설정입니다.
    delete state.autoFundingSources4734[key];
    const amount=Math.max(0,Math.round(parseMoney(reserveEl?.value||0)));
    if(amount>0)state.autoFundingReserve4734[targetId]=amount;else delete state.autoFundingReserve4734[targetId];
    saveState();
    alert('자동보충 기본 설정을 저장했습니다. 다음 달 이후에도 자동 적용됩니다.');
  };

  function sourceOptions4734(month,targetId){
    const selected=fundingSource4734(month,targetId);
    return `<option value="">송금할 통장 선택</option>`+activeAccounts4823().filter(a=>a.id!==targetId).map(a=>`<option value="${esc(a.id)}" ${a.id===selected?'selected':''}>${esc(a.name)} · 현재 ${signedWon279(accountBalance(a.id))}</option>`).join('');
  }
  function obligationLabel4734(row){
    if(row.kind==='cardDue')return `${row.date.slice(5)} · ${row.title}${row.count?` ${row.count}건`:''}`;
    return `${row.date.slice(5)} · ${row.title}`;
  }
  function renderAutoFunding4734(){
    ensureAutoFundingSection4734();
    const list=document.getElementById('autoFundingList4734'),summary=document.getElementById('autoFundingSummary4734');if(!list)return;
    const month=document.getElementById('mainMonth')?.value||currentMonth();
    const targetIds=targetIdsForMonth4734(month);
    const rows=targetIds.map(id=>autoFundingPlan4734(id,month)).filter(row=>row.triggers.length||row.plans.length||fundingSource4734(month,row.account.id));
    const total=rows.reduce((s,row)=>s+row.total,0);
    if(summary)summary.textContent=`${month} · 자동관리 통장 ${rows.length}개 · 현재 필요한 자동이체 ${won(total)}`;
    list.innerHTML=rows.length?rows.map(row=>{
      const a=row.account,source=fundingSource4734(month,a.id),current=Number(accountBalance(a.id)||0),gap=Math.max(0,row.reserve-current);
      const isPaymentAccount=row.triggers.length>0;
      const outflows=row.events.filter(item=>Number(item.amount||0)<0);
      const obligations=outflows.map(item=>`<div class="auto-funding-obligation-4734"><span>${esc(obligationLabel4734(item))} · ${esc(item.label||'예정 출금')}</span><b>${won(Math.abs(Number(item.amount||0)))}</b></div>`).join('');
      const planRows=row.plans.map(item=>`<div class="auto-funding-plan-row-4734"><span>${esc(item.date)} ${item.reason==='payment-reserve'?'카드·대출 결제 보충':'목표잔액 유지 보충'}</span><b>${won(item.amount)}</b></div>`).join('');
      const sourceName=accountById(source)?.name||'';
      let status='';
      if(!source&&row.total>0)status='<div class="auto-funding-status-4734 need">기본 송금 통장과 목표잔액을 한 번 저장해주세요. 이후 달에는 자동 적용됩니다.</div>';
      else if(source&&row.total>0)status=`<div class="auto-funding-status-4734 ready">${esc(sourceName)} → ${esc(a.name)} · 금액은 예정출금 변경 시 자동으로 다시 계산됩니다.</div>`;
      else status=`<div class="auto-funding-status-4734 ready">현재 잔액과 예정 입출금을 반영하면 추가 이체가 필요하지 않습니다.</div>`;
      return `<div class="auto-funding-card-4734">
        <div class="auto-funding-head-4734"><div><div class="auto-funding-account-4734"><span class="color-dot" style="background:${safeColor(a.color)}"></span>${esc(a.name)} <span class="badge card">${isPaymentAccount?'납부계좌':'잔액보충'}</span></div><div class="meta">현재잔액 ${signedWon279(current)} · 목표로 남길 금액 ${won(row.reserve)}</div></div><div class="auto-funding-total-4734">필요 ${won(row.total)}</div></div>
        <div class="auto-funding-controls-4734">
          <div><label>기본 송금 통장</label><select data-auto-funding-source-4736>${sourceOptions4734(month,a.id)}</select></div>
          <div><label>이 통장에 목표로 남겨둘 금액</label><input data-auto-funding-reserve-4736 class="money-input" inputmode="numeric" value="${Number(row.reserve||0).toLocaleString('ko-KR')}"/><div class="auto-funding-reserve-note-4734 ${gap>0?'low':''}">${gap>0?`현재 ${won(gap)} 적지만 오류가 아닙니다. 다음 예정출금이 있는 날에는 이 부족분까지 포함해 출금 후 목표잔액이 남도록 보충합니다.`:'실제 잔액이 이 금액보다 내려가도 오류로 처리하지 않습니다. 다음 예정출금이 있을 때 목표잔액까지 맞춥니다.'}</div></div>
        </div>
        <div class="auto-funding-save-row-4736"><button type="button" class="small-btn primary auto-funding-save-btn-4736" onclick='saveAutoFundingSettings4736(${JSON.stringify(month)},${JSON.stringify(a.id)},this)'>설정 저장</button><span>한 번 저장하면 다음 달 이후에도 같은 설정을 사용하고, 금액은 매달 최신 예정내역으로 다시 계산합니다.</span></div>
        <div class="auto-funding-obligations-4734"><div class="auto-funding-plan-title-4734">자동으로 확인한 예정출금</div>${obligations||'<div class="meta">현재 미반영 예정출금이 없습니다.</div>'}</div>
        ${row.plans.length?`<div class="auto-funding-plan-4734"><div class="auto-funding-plan-title-4734">자동 이체예정 계산</div>${planRows}</div>`:''}
        ${status}
      </div>`;
    }).join(''):'<div class="empty">이 달에 카드·대출 납부 또는 예정출금으로 자동 보충이 필요한 통장이 없습니다.</div>';
    try{installMoneyInputs()}catch(_){ }
  };window.renderAutoFunding4734=renderAutoFunding4734;

  function ensureAutoFundingSection4734(){
    if(document.getElementById('autoFundingSection4734'))return;
    const accounts=document.getElementById('accounts');if(!accounts)return;
    const first=accounts.querySelector('.section');if(!first)return;
    const section=document.createElement('div');
    section.id='autoFundingSection4734';
    section.className='section collapsible-320 collapsed-320 auto-funding-section-4734';
    section.setAttribute('data-collapse-key320','section:accounts:0.5:자동 이체예정');
    section.setAttribute('data-collapse-title320','자동 이체예정');
    section.innerHTML=`<div class="section-head"><div><h2>자동 이체예정</h2><div class="subtle" style="margin-top:5px">카드·대출뿐 아니라 모든 예정출금을 확인해, 출금 후 통장별로 설정한 목표잔액이 남도록 자동 보충금액을 계산합니다.</div></div><button aria-expanded="false" aria-label="자동 이체예정 펼치기" class="collapse-toggle-320" title="펼치기" type="button">+</button></div><div class="collapse-body-320"><div class="auto-funding-toolbar-4734"><div class="meta" id="autoFundingSummary4734"></div><div class="meta">목표잔액은 계산용입니다. 실제 잔액이 더 낮아져도 오류가 아닙니다.</div></div><div class="auto-funding-list-4734" id="autoFundingList4734"></div></div>`;
    first.insertAdjacentElement('afterend',section);
    try{if(typeof setupCollapsibles320==='function')setupCollapsibles320()}catch(_){ }
  }

  const saveStateBefore4734=saveState;
  let syncing4734=false;
  saveState=function(...args){
    ensureAutoFundingState4734();
    if(syncing4734)return saveStateBefore4734.apply(this,args);
    syncing4734=true;
    // 먼저 기존 저장 흐름을 실행해 대출이자 고정지출·카드 스케줄을 최신값으로 맞춘 뒤 계산합니다.
    const result=saveStateBefore4734.apply(this,args);
    let changed=false;
    try{changed=syncAutoFunding4734();}catch(error){console.warn('47.37 자동 이체예정 계산 오류',error)}
    // 자동 이체예정이 생성/수정/삭제되었다면 그 결과까지 한 번 더 저장합니다.
    if(changed){try{saveStateBefore4734.apply(this,args)}catch(error){console.warn('47.37 자동 이체예정 추가저장 오류',error)}}
    syncing4734=false;
    try{renderAutoFunding4734()}catch(error){console.warn('47.37 자동 이체예정 화면 오류',error)}
    return result;
  };

  const renderAccountsBefore4734=renderAccounts;
  renderAccounts=function(...args){const result=renderAccountsBefore4734.apply(this,args);try{renderAutoFunding4734()}catch(error){console.warn('47.37 자동 이체예정 화면 오류',error)}return result;};
  const renderAllBefore4734=renderAll;
  renderAll=function(...args){const result=renderAllBefore4734.apply(this,args);try{renderAutoFunding4734()}catch(error){console.warn('47.37 자동 이체예정 화면 오류',error)}return result;};

  if(typeof buildBackup27==='function'){
    const buildBackupBefore4734=buildBackup27;
    buildBackup27=function(scope='all'){
      const data=buildBackupBefore4734(scope);ensureAutoFundingState4734();
      if(data?.state&&(scope==='all'||scope==='accounts')){
        data.state.autoFundingSources4734=JSON.parse(JSON.stringify(state.autoFundingSources4734||{}));
        data.state.autoFundingDefaultSources4746=JSON.parse(JSON.stringify(state.autoFundingDefaultSources4746||{}));
        data.state.autoFundingReserve4734=JSON.parse(JSON.stringify(state.autoFundingReserve4734||{}));
        data.includedKeys=Object.keys(data.state);
        if(typeof stateCounts27==='function')data.counts=stateCounts27(data.state);
        if(typeof checksum27==='function'&&typeof stableStringify27==='function')data.checksum=checksum27(stableStringify27(data.state));
      }
      if(data&&typeof data==='object')data.backupVersion=VERSION4734;
      return data;
    };
  }

  function forceVersion4734(){
    const target=`가계부 ${VERSION4734}차`;
    if(document.title!==target)document.title=target;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4734}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){const p=box.querySelector('p'),b=box.querySelector('.badge');if(p)p.innerHTML=`<b>가계부 ${VERSION4734}차</b>가 적용되어 있습니다. 카드·대출 납부계좌와 이번 달 예정출금을 함께 확인해 잔액이 마이너스가 되는 모든 통장을 자동 보충 대상에 포함합니다. 통장별 송금 원천과 목표잔액은 <b>설정 저장</b>을 눌러 확정하며, 이후 예정금액이 바뀌면 이체예정 금액은 자동으로 다시 계산됩니다. 목표잔액은 강제 하한선이 아니므로 현재잔액이 목표보다 낮아도 오류나 즉시보충은 하지 않습니다. 대신 다음 예정출금이 있는 날에는 기존 부족분까지 포함해 출금 후 설정한 목표잔액이 남도록 자동 보충합니다.`;if(b)b.textContent=`현재 버전 ${VERSION4734}차`;}
  }

  ensureAutoFundingSection4734();
  try{syncAutoFunding4734();renderAutoFunding4734()}catch(error){console.warn('47.37 자동 이체예정 초기화 오류',error)}
  // 47.33의 제목 감시와 충돌하지 않도록 현재 title을 새 노드로 교체한 뒤 47.37을 유지합니다.
  const oldTitle=document.querySelector('title');if(oldTitle){const fresh=document.createElement('title');fresh.textContent=`가계부 ${VERSION4734}차`;oldTitle.replaceWith(fresh);new MutationObserver(()=>{if(fresh.textContent!==`가계부 ${VERSION4734}차`)fresh.textContent=`가계부 ${VERSION4734}차`;}).observe(fresh,{childList:true,characterData:true,subtree:true});}
  forceVersion4734();
  window.addEventListener('load',()=>setTimeout(()=>{forceVersion4734();try{renderAutoFunding4734()}catch(_){ }},1100));
  [1600,3200,6000,10000,16000,23000].forEach(delay=>setTimeout(forceVersion4734,delay));
})();
;

/* ---- [175] v4738-fixed-savings-transfer-reminder ---- */
// ===== 47.38차: 고정저축도 상단 이체 알림에 포함 =====
(function(){
  const VERSION4738='52';

  // 47.37의 title 감시자가 47.37로 되돌리지 못하도록 title 노드를 다시 교체합니다.
  const title4738=document.querySelector('title');
  if(title4738){
    const fresh4738=document.createElement('title');
    fresh4738.textContent=`가계부 ${VERSION4738}차`;
    title4738.replaceWith(fresh4738);
    new MutationObserver(()=>{
      if(fresh4738.textContent!==`가계부 ${VERSION4738}차`)fresh4738.textContent=`가계부 ${VERSION4738}차`;
    }).observe(fresh4738,{childList:true,characterData:true,subtree:true});
  }

  function fixedSavingsDueDate4738(item,month){
    try{
      if(typeof recurringDate==='function')return recurringDate(item,month);
    }catch(_){ }
    const day=typeof clampDay==='function'?clampDay(month,Number(item?.day||1)):Math.max(1,Math.min(28,Number(item?.day||1)));
    return `${month}-${String(day).padStart(2,'0')}`;
  }

  function fixedSavingsActive4738(item,month){
    if(!item||item.type!=='savings'||item.active===false)return false;
    if(item.startMonth&&month<item.startMonth)return false;
    if(item.endMonth&&month>item.endMonth)return false;
    try{
      if(typeof recurringSavingsSkipped296==='function'&&recurringSavingsSkipped296(item.id,month))return false;
    }catch(_){ }
    return true;
  }

  function fixedSavingsFlow4738(recurringId,month){
    if(typeof recurringSavingsFlow297==='function'){
      try{return recurringSavingsFlow297(recurringId,month)||null}catch(_){ }
    }
    return (state.cashflows||[]).find(flow=>
      flow?.recurringSavings&&flow.recurringItemId===recurringId&&
      (flow.recurringMonth===month||(flow.date||'').slice(0,7)===month)
    )||null;
  }

  function dueFixedSavings4738(){
    const month=currentMonth();
    const now=today();
    return (state.recurringItems||[])
      .filter(item=>fixedSavingsActive4738(item,month))
      .map(item=>{
        const date=fixedSavingsDueDate4738(item,month);
        if(!date||date>now||fixedSavingsFlow4738(item.id,month))return null;
        return {
          fixedSavings4738:true,
          id:`saving4738:${item.id}:${month}`,
          recurringItemId:item.id,
          recurringMonth:month,
          date,
          accountId:item.accountId||'',
          targetAccountId:item.targetAccountId||'',
          description:item.description||'고정저축',
          memo:item.memo||'고정저축 이체 대기',
          amount:Number(item.amount||0)
        };
      })
      .filter(Boolean)
      .sort((a,b)=>a.date.localeCompare(b.date)||String(a.recurringItemId).localeCompare(String(b.recurringItemId)));
  }

  function completedFixedSavingsToday4738(){
    const day=today();
    return (state.cashflows||[])
      .filter(flow=>flow?.recurringSavings&&flow.recurringSavingsCompletedDate4738===day)
      .map(flow=>({
        fixedSavings4738:true,
        completed4738:true,
        id:`saving-flow4738:${flow.id}`,
        flowId:flow.id,
        recurringItemId:flow.recurringItemId||'',
        recurringMonth:flow.recurringMonth||(flow.date||'').slice(0,7),
        date:flow.date||day,
        accountId:flow.accountId||'',
        targetAccountId:flow.targetAccountId||'',
        description:flow.description||'고정저축',
        memo:flow.memo||'고정저축 이체 완료',
        amount:Number(flow.amount||0)
      }))
      .sort((a,b)=>String(a.date||'').localeCompare(String(b.date||'')));
  }

  function savingsPendingRow4738(row){
    const source=accountById(row.accountId);
    const target=accountById(row.targetAccountId);
    const dateInfo=plannedTransferDateLabel365(row);
    return `<div class="transfer-reminder-row-365 ${dateInfo.overdue?'overdue-row-365':''}">
      <div class="transfer-reminder-main-365">
        <div class="transfer-reminder-route-365">
          <span>${esc(source?.name||'출금통장')}</span>
          <span class="transfer-reminder-arrow-365">→</span>
          <span>${esc(target?.name||'저축통장')}</span>
        </div>
        <div class="transfer-reminder-meta-365">
          <span class="transfer-reminder-date-365 ${dateInfo.overdue?'overdue-365':'today-365'}">${esc(dateInfo.label)}</span>
          <span class="transfer-reminder-memo-365">고정저축 · ${esc(row.description||'이체 대기')}</span>
        </div>
        <div class="transfer-reminder-amount-365">${won(row.amount)}</div>
      </div>
      <div class="transfer-reminder-actions-365">
        <button type="button" class="small-btn transfer-reminder-view-365" data-view-fixed-saving4738="${esc(row.recurringItemId)}" data-saving-month4738="${esc(row.recurringMonth)}">고정내역 보기</button>
        <button type="button" class="small-btn transfer-reminder-complete-365" data-complete-fixed-saving4738="${esc(row.recurringItemId)}" data-saving-month4738="${esc(row.recurringMonth)}">이체 완료</button>
      </div>
    </div>`;
  }

  function savingsCompletedRow4738(row){
    const source=accountById(row.accountId);
    const target=accountById(row.targetAccountId);
    const late=row.date&&row.date<today();
    return `<div class="transfer-reminder-row-365 transfer-reminder-completed-row-366">
      <div class="transfer-reminder-main-365">
        <div class="transfer-reminder-route-365">
          <span>${esc(source?.name||'출금통장')}</span>
          <span class="transfer-reminder-arrow-365">→</span>
          <span>${esc(target?.name||'저축통장')}</span>
        </div>
        <div class="transfer-reminder-meta-365">
          <span class="transfer-reminder-completed-date-366">오늘 완료</span>
          <span>고정저축 · 예정일 ${esc(row.date||'')}${late?' · 지연 완료':''}</span>
          <span class="transfer-reminder-memo-365">${esc(row.description||'고정저축')}</span>
        </div>
        <div class="transfer-reminder-amount-365">${won(row.amount)}</div>
      </div>
      <div class="transfer-reminder-actions-365">
        <span class="transfer-reminder-completed-status-366">✓ 완료됨</span>
        <button type="button" class="small-btn transfer-reminder-view-365" data-view-fixed-saving4738="${esc(row.recurringItemId)}" data-saving-month4738="${esc(row.recurringMonth)}">고정내역 보기</button>
      </div>
    </div>`;
  }

  const plannedDueBefore4738=typeof duePlannedTransfers365==='function'?duePlannedTransfers365:null;
  const plannedCompletedBefore4738=typeof completedTodayTransfers366==='function'?completedTodayTransfers366:null;

  renderTransferReminder365=function(){
    const box=document.getElementById('transferReminder365');
    const title=document.getElementById('transferReminderTitle365');
    const sub=document.getElementById('transferReminderSub365');
    const totalCount=document.getElementById('transferReminderCount365');
    const pendingGroup=document.getElementById('transferReminderPendingGroup366');
    const completedGroup=document.getElementById('transferReminderCompletedGroup366');
    const pendingCount=document.getElementById('transferReminderPendingCount366');
    const completedCount=document.getElementById('transferReminderCompletedCount366');
    const pendingRows=document.getElementById('transferReminderPendingRows366');
    const completedRows=document.getElementById('transferReminderCompletedRows366');
    if(!box||!pendingGroup||!completedGroup||!pendingRows||!completedRows)return;

    const plannedPending=plannedDueBefore4738?plannedDueBefore4738():[];
    const savingsPending=dueFixedSavings4738();
    const plannedCompleted=plannedCompletedBefore4738?plannedCompletedBefore4738():[];
    const savingsCompleted=completedFixedSavingsToday4738();
    const pendingTotal=plannedPending.length+savingsPending.length;
    const completedTotal=plannedCompleted.length+savingsCompleted.length;
    const total=pendingTotal+completedTotal;

    box.classList.toggle('no-transfer-alert-368',total===0);
    if(total===0){
      box.hidden=false;
      box.classList.remove('overdue-365','completed-only-366');
      if(title)title.textContent='이체 알림 없음';
      if(sub)sub.textContent='오늘 예정되거나 오늘 완료한 이체가 없습니다.';
      if(totalCount)totalCount.textContent='0건';
      pendingGroup.hidden=true;
      completedGroup.hidden=true;
      pendingRows.innerHTML='';
      completedRows.innerHTML='';
      if(typeof refreshReminderSummary451==='function')refreshReminderSummary451('transfer');
      return;
    }

    const overdueCount=plannedPending.filter(flow=>flow.date<today()).length+savingsPending.filter(row=>row.date<today()).length;
    const todayCount=pendingTotal-overdueCount;
    box.hidden=false;
    box.classList.toggle('overdue-365',overdueCount>0);
    box.classList.toggle('completed-only-366',pendingTotal===0&&completedTotal>0);
    if(title){
      title.textContent=pendingTotal
        ?(overdueCount?'완료하지 않은 이체가 있어요':'오늘 이체할 내역이 있어요')
        :'오늘 완료한 이체가 있어요';
    }
    if(sub){
      const parts=[];
      if(overdueCount)parts.push(`지난 이체 ${overdueCount}건`);
      if(todayCount)parts.push(`오늘 이체 ${todayCount}건`);
      if(completedTotal)parts.push(`오늘 완료 ${completedTotal}건`);
      sub.textContent=`${parts.join(' · ')}${pendingTotal?'입니다. 실제 이체 후 완료 처리해주세요.':'입니다.'}`;
    }
    if(totalCount)totalCount.textContent=`${total}건`;

    pendingGroup.hidden=pendingTotal===0;
    completedGroup.hidden=completedTotal===0;
    if(pendingCount)pendingCount.textContent=`${pendingTotal}건`;
    if(completedCount)completedCount.textContent=`${completedTotal}건`;
    pendingRows.innerHTML=[
      ...plannedPending.map(flow=>pendingTransferRowHtml366(flow)),
      ...savingsPending.map(savingsPendingRow4738)
    ].join('');
    completedRows.innerHTML=[
      ...plannedCompleted.map(flow=>completedTransferRowHtml366(flow)),
      ...savingsCompleted.map(savingsCompletedRow4738)
    ].join('');
    try{applyTransferGroupState366()}catch(_){ }
    if(typeof refreshReminderSummary451==='function')refreshReminderSummary451('transfer');
  };

  document.addEventListener('click',event=>{
    const complete=event.target.closest('[data-complete-fixed-saving4738]');
    if(complete){
      event.preventDefault();
      event.stopPropagation();
      const id=complete.dataset.completeFixedSaving4738||'';
      const month=complete.dataset.savingMonth4738||currentMonth();
      if(typeof openRecurringSavingsSettleModal297==='function')openRecurringSavingsSettleModal297(id,month);
      else if(typeof completeSavings==='function')completeSavings(id,month);
      return;
    }
    const view=event.target.closest('[data-view-fixed-saving4738]');
    if(view){
      event.preventDefault();
      event.stopPropagation();
      const id=view.dataset.viewFixedSaving4738||'';
      const month=view.dataset.savingMonth4738||'';
      // PR #27: 탭만 바꾸지 않고 그 저축의 해당 달 고정내역으로 이동한 뒤 저축내역을 엽니다.
      if(typeof goRecurringMonth27==='function'){
        goRecurringMonth27(id,month,{savingsHistory:true});
        return;
      }
      try{switchTab('recurring')}catch(_){ }
      requestAnimationFrame(()=>{
        try{if(typeof openSavingsHistory425==='function')openSavingsHistory425(id)}catch(_){ }
      });
    }
  },true);

  const savingsForm=document.getElementById('recurringSavingsSettleForm297');
  if(savingsForm&&!savingsForm.__v4738CompletedDate){
    savingsForm.addEventListener('submit',()=>{
      const recurringId=document.getElementById('recurringSavingsId297')?.value||'';
      const month=document.getElementById('recurringSavingsMonth297')?.value||currentMonth();
      setTimeout(()=>{
        const flow=fixedSavingsFlow4738(recurringId,month);
        if(flow&&!flow.recurringSavingsCompletedDate4738){
          flow.recurringSavingsCompletedDate4738=today();
          try{saveState()}catch(_){ }
        }else{
          try{renderTransferReminder365()}catch(_){ }
        }
      },0);
    });
    savingsForm.__v4738CompletedDate=true;
  }

  const undoSavingsBefore4738=typeof undoSavings==='function'?undoSavings:null;
  if(undoSavingsBefore4738&&!undoSavingsBefore4738.__v4738){
    undoSavings=function(flowId){
      const result=undoSavingsBefore4738(flowId);
      try{renderTransferReminder365()}catch(_){ }
      return result;
    };
    undoSavings.__v4738=true;
  }

  if(typeof buildBackup27==='function'){
    const buildBackupBefore4738=buildBackup27;
    buildBackup27=function(scope='all'){
      const data=buildBackupBefore4738(scope);
      if(data&&typeof data==='object')data.backupVersion=VERSION4738;
      return data;
    };
  }

  function forceVersion4738(){
    const target=`가계부 ${VERSION4738}차`;
    if(document.title!==target)document.title=target;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4738}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){
      const p=box.querySelector('p'),b=box.querySelector('.badge');
      if(p)p.innerHTML=`<b>가계부 ${VERSION4738}차</b>가 적용되어 있습니다. 기존 일반 이체예정·자동보충 이체뿐 아니라 <b>고정저축 이체 대기</b>도 상단 이체 알림에 함께 표시됩니다. 고정저축 예정일이 지나면 완료할 때까지 계속 미완료 알림으로 남고, 알림의 <b>이체 완료</b> 버튼에서 기존 고정저축 완료창을 바로 열 수 있습니다. 47.37의 전체 예정출금 목표잔액 유지 기능은 그대로 유지됩니다.`;
      if(b)b.textContent=`현재 버전 ${VERSION4738}차`;
    }
  }

  try{renderTransferReminder365()}catch(error){console.warn('47.38 고정저축 이체 알림 초기화 오류',error)}
  forceVersion4738();
  window.addEventListener('load',()=>setTimeout(()=>{try{renderTransferReminder365()}catch(_){ }forceVersion4738();},1200));
  window.addEventListener('pageshow',()=>{try{renderTransferReminder365()}catch(_){ }forceVersion4738();});
  window.addEventListener('focus',()=>{try{renderTransferReminder365()}catch(_){ }});
  [1800,3500,6500,10500,16500,23500,25500].forEach(delay=>setTimeout(forceVersion4738,delay));
})();

;

/* ---- [176] v4739-carryover-detail-fix ---- */
// ===== 47.42차: 마감 후 추가 이월 상세 합계/문구 수정 =====
(function(){
  const VERSION4739='52';

  // 이전 버전의 title 감시자가 되돌리지 못하도록 title 노드를 다시 교체합니다.
  const oldTitle4739=document.querySelector('title');
  if(oldTitle4739){
    const fresh4739=document.createElement('title');
    fresh4739.textContent=`가계부 ${VERSION4739}차`;
    oldTitle4739.replaceWith(fresh4739);
    new MutationObserver(()=>{
      if(fresh4739.textContent!==`가계부 ${VERSION4739}차`)fresh4739.textContent=`가계부 ${VERSION4739}차`;
    }).observe(fresh4739,{childList:true,characterData:true,subtree:true});
  }

  if(typeof buildBackup27==='function'){
    const buildBackupBefore4739=buildBackup27;
    buildBackup27=function(scope='all'){
      const data=buildBackupBefore4739(scope);
      if(data&&typeof data==='object')data.backupVersion=VERSION4739;
      return data;
    };
  }

  function forceVersion4739(){
    const target=`가계부 ${VERSION4739}차`;
    if(document.title!==target)document.title=target;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4739}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){
      const p=box.querySelector('p'),b=box.querySelector('.badge');
      if(p)p.innerHTML=`<b>가계부 ${VERSION4739}차</b>가 적용되어 있습니다. 마감 후 카드내역 추가 등으로 생긴 <b>추가 이월분</b>을 전월 이월 상세에서 기존 월마감 이월과 중복 보정하지 않도록 수정했습니다. 예를 들어 기존 -550,000원에 마감 후 추가 이월 -15,900원이 있으면 상세 합계도 정확히 <b>-565,900원</b>으로 표시되고, 문구는 <b>마감 후 추가 이월 -15,900원</b>으로 표시됩니다. 47.38의 고정저축 상단 이체 알림과 이전 기능은 그대로 유지됩니다.`;
      if(b)b.textContent=`현재 버전 ${VERSION4739}차`;
    }
  }

  forceVersion4739();
  window.addEventListener('load',()=>setTimeout(forceVersion4739,1300));
  window.addEventListener('pageshow',forceVersion4739);
  [1900,3700,6700,10700,16700,23700,26700].forEach(delay=>setTimeout(forceVersion4739,delay));
})();
;

/* ---- [177] v4741-quick-menu-script ---- */
// 47.45차: 메뉴 선택 시에만 실행. PC/모바일 동일 메뉴.
function showQuickMenuRoot4741(){
  const root=document.getElementById('quickMenuRoot4741');
  const title=document.getElementById('quickMenuTitle4741');
  if(root)root.hidden=false;
  document.querySelectorAll('[data-quick-group4741]').forEach(el=>el.hidden=true);
  document.querySelectorAll('[data-quick-category4741]').forEach(el=>el.classList.remove('active'));
  if(title)title.textContent='무엇을 입력할까요?';
}
function showQuickMenuGroup4741(key){
  const root=document.getElementById('quickMenuRoot4741');
  if(root)root.hidden=false;
  document.querySelectorAll('[data-quick-group4741]').forEach(el=>{el.hidden=el.getAttribute('data-quick-group4741')!==key;});
  document.querySelectorAll('[data-quick-category4741]').forEach(el=>{el.classList.toggle('active',el.getAttribute('data-quick-category4741')===key);});
}
function runQuickMenuAction4741(action){
  const actions={
    cardExpense:()=>openPurchaseModal(),
    accountExpense:()=>openCashflowModal('expense'),
    fixedExpense:()=>openRecurringModal('expense'),
    income:()=>openCashflowModal('income'),
    fixedIncome:()=>openRecurringModal('income'),
    transfer:()=>openCashflowModal('transfer'),
    deposit:()=>openCashflowModal('deposit'),
    withdrawal:()=>openCashflowModal('withdrawal'),
    receivable:()=>openDebtModal('receivable'),
    payable:()=>openDebtModal('payable')
  };
  const fn=actions[action];
  if(fn)closeQuickAnd(fn);
}
;

/* ---- [178] v4745-savings-month-detail-sync ---- */
(function(){
  const beforeOpenMonthlyDetail4745=window.openMonthlyDetail;
  window.openMonthlyDetail=function(kind){
    if(kind!=='savings')return beforeOpenMonthlyDetail4745.apply(this,arguments);

    const m=document.getElementById('mainMonth')?.value||currentMonth();
    const s=budgetMetrics27(m);
    const body=document.getElementById('monthlyDetailBody');
    const summary=document.getElementById('monthlyDetailSummary');
    const title=document.getElementById('monthlyDetailTitle');
    if(!body||!summary||!title)return beforeOpenMonthlyDetail4745.apply(this,arguments);

    title.textContent=`${Number(m.slice(5,7))}월 저축 내역`;
    const completed=typeof savingsRowsForMonth==='function'?savingsRowsForMonth(m):[];
    const rows=(state.recurringItems||[])
      .filter(r=>r.type==='savings'&&r.active&&r.startMonth<=m&&(!r.endMonth||r.endMonth>=m))
      .sort((a,b)=>Number(a.day||0)-Number(b.day||0))
      .map(r=>{
        const done=completed.find(f=>f.recurringItemId===r.id);
        const monthAmount=done
          ?Number(done.amount||0)
          :(typeof recurringSavingsAmount297==='function'
            ?Number(recurringSavingsAmount297(r.id,m,r.amount)||0)
            :Number(r.amount||0));
        const baseAmount=Number(r.amount||0);
        const changed=monthAmount!==baseAmount;
        const status=done?'이체 완료':'이체 예정';
        const amountNote=changed?` · 기본 ${won(baseAmount)} → 이번 달 ${won(monthAmount)}`:'';
        return detailActionRow277(
          r.description,
          monthAmount,
          `${recurringTargetText27(r)} · ${status}${amountNote}`,
          'recurring',
          r.id
        );
      });
    summary.innerHTML=`예정 <b>${won(s.savingsPlanned)}</b> · 완료 <b>${won(s.savingsCompleted)}</b>`;
    body.innerHTML=rows.length?rows.join(''):'<div class="empty">해당 월 저축 내역이 없습니다.</div>';
    openDialog('monthlyDetailModal');
  };
})();
;

/* ---- [179] v4747-future-income-autofunding-version-script ---- */
(()=>{
  'use strict';
  const VERSION4747='52';
  const CURRENT4747=()=>currentMonth();
  let syncQueued4747=false;

  function ensureAutoState4747(target){
    if(!target||typeof target!=='object')return;
    if(!target.autoFundingSources4734||typeof target.autoFundingSources4734!=='object'||Array.isArray(target.autoFundingSources4734))target.autoFundingSources4734={};
    if(!target.autoFundingDefaultSources4746||typeof target.autoFundingDefaultSources4746!=='object'||Array.isArray(target.autoFundingDefaultSources4746))target.autoFundingDefaultSources4746={};
    if(!target.autoFundingReserve4734||typeof target.autoFundingReserve4734!=='object'||Array.isArray(target.autoFundingReserve4734))target.autoFundingReserve4734={};
  }

  // 47.46 이전에 월별로 저장해 둔 송금통장을 다시 누를 필요 없이 기본설정으로 자동 승계합니다.
  // 월별 설정뿐 아니라 이미 만들어진 자동보충 이체예정의 출금통장도 보조 근거로 사용합니다.
  function migrateDefaults4747(target){
    if(!target||typeof target!=='object')return false;
    ensureAutoState4747(target);
    const accounts=new Set((target.accounts||[]).map(a=>a?.id).filter(Boolean));
    const current=CURRENT4747();
    const candidates=new Map();
    const put=(targetId,sourceId,month,priority)=>{
      if(!targetId||!sourceId||targetId===sourceId||!accounts.has(targetId)||!accounts.has(sourceId))return;
      const prev=candidates.get(targetId);
      const row={sourceId,month:String(month||''),priority:Number(priority||0)};
      if(!prev||row.priority>prev.priority||(row.priority===prev.priority&&row.month>prev.month))candidates.set(targetId,row);
    };
    Object.entries(target.autoFundingSources4734||{}).forEach(([key,sourceId])=>{
      const m=String(key).match(/^(\d{4}-\d{2})\|(.+)$/);if(!m)return;
      put(m[2],sourceId,m[1],m[1]===current?30:20);
    });
    (target.cashflows||[]).forEach(flow=>{
      if(!flow?.autoFunding4734)return;
      const month=flow.autoFundingMonth4734||(flow.date||'').slice(0,7);
      // 완료하면서 실제 받는 통장을 바꾼 자동보충은 바뀐 통장을 자동관리 대상으로 승격하지 않습니다.
      const originalKey=typeof window.autoFundingOriginalKey4734==='function'?window.autoFundingOriginalKey4734(flow):'';
      if(originalKey){
        const parts=String(originalKey).split('|');
        if(parts.length===3&&parts[1]&&parts[1]!==flow.targetAccountId)return;
      }
      put(flow.targetAccountId,flow.accountId,month,month===current?25:10);
    });
    let changed=false;
    candidates.forEach((row,targetId)=>{
      if(!target.autoFundingDefaultSources4746[targetId]){
        target.autoFundingDefaultSources4746[targetId]=row.sourceId;changed=true;
      }
    });
    return changed;
  };window.migrateDefaults4747=migrateDefaults4747;

  // Firebase/로컬 복원 시점에도 자동승계가 적용되게 합니다.
  const normalizeBefore4747=normalizeState;
  normalizeState=function(raw){
    const normalized=normalizeBefore4747(raw);
    migrateDefaults4747(normalized);
    return normalized;
  };
  migrateDefaults4747(state);

  function recurringSkipped4747(itemId,month){
    try{return Array.isArray(state.recurringSkips)&&state.recurringSkips.includes(recurringSkipKey(itemId,month))}catch(_){return false}
  }
  function recurringDate4747(item,month){
    try{return recurringDate(item,month)}catch(_){return `${month}-${String(Math.max(1,Math.min(28,Number(item?.day||1)))).padStart(2,'0')}`}
  }

  // 미래월을 조회했는데 아직 생성되지 않은 고정소득/고정지출이 있더라도 잔액예측에서 빠지지 않게 보완합니다.
  const pendingBefore4747=pendingAccountItems280;
  pendingAccountItems280=function(accountId,month){
    const m=month||document.getElementById('mainMonth')?.value||CURRENT4747();
    const rows=(pendingBefore4747(accountId,m)||[]).slice();
    const existingRecurring=new Set();
    (state.cashflows||[]).forEach(flow=>{
      const fm=flow?.recurringMonth||(flow?.date||'').slice(0,7);
      if(flow?.recurringItemId&&fm===m)existingRecurring.add(flow.recurringItemId);
    });
    (state.recurringItems||[]).forEach(item=>{
      if(!item||item.active===false)return;
      if(item.type!=='income'&&item.type!=='expense')return;
      if(item.type==='expense'&&item.paymentMethod==='card')return;
      if((item.accountId||'')!==accountId)return;
      if(item.startMonth&&m<item.startMonth)return;
      if(item.endMonth&&m>item.endMonth)return;
      if(recurringSkipped4747(item.id,m)||existingRecurring.has(item.id))return;
      const amount=Math.max(0,Number(item.amount||0));if(!amount)return;
      const income=item.type==='income';
      rows.push({
        kind:'recurringSynthetic4747',recurringId:item.id,date:recurringDate4747(item,m),title:item.description|| (income?'고정수입':'고정지출'),
        amount:income?amount:-amount,type:income?'income':'expense',label:income?'고정수입':'고정지출',syntheticRecurring4747:true
      });
    });
    return rows.sort((a,b)=>(a.date||'').localeCompare(b.date||'')||(typeof pendingPriority280==='function'?pendingPriority280(a)-pendingPriority280(b):0)||(a.title||'').localeCompare(b.title||'','ko'));
  };
  pendingAccountItems279=pendingAccountItems280;

  function isIncomingAutoFunding4747(row,accountId){
    if(!row?.flowId)return false;
    const flow=(state.cashflows||[]).find(x=>x.id===row.flowId);
    return !!(flow?.autoFunding4734&&flow.targetAccountId===accountId);
  }
  function reserve4747(accountId){return Math.max(0,Number(state.autoFundingReserve4734?.[accountId]||0))}
  function loanRecurringIds4747(){return new Set((state.loans||[]).map(l=>l?.recurringItemId).filter(Boolean))}

  // 자동보충 계획은 송금통장이 아직 없어도 먼저 계산합니다.
  // 그래야 반영 후 잔액이 마이너스가 되는 모든 통장이 자동보충 목록에 나타납니다.
  window.futureAutoFundingPlan4746=function(accountId,month){
    const m=String(month||'');if(!/^\d{4}-\d{2}$/.test(m)||m<CURRENT4747())return null;
    const account=accountById(accountId);if(!account)return null;
    let startBalance=Number(accountBalance(accountId)||0);
    if(m>CURRENT4747()){
      const prev=addMonths(m,-1);
      try{startBalance=Number(accountTimeline280(accountId,prev)?.projected ?? startBalance)}catch(_){ }
    }
    const events=pendingAccountItems280(accountId,m).filter(row=>!isIncomingAutoFunding4747(row,accountId));
    const loanIds=loanRecurringIds4747();
    const triggers=events.filter(row=>row.kind==='cardDue'||(row.recurringId&&loanIds.has(row.recurringId)));
    const triggerDates=new Set(triggers.map(row=>row.date));
    const byDate=new Map();
    events.forEach(row=>{const d=row.date||`${m}-01`;if(!byDate.has(d))byDate.set(d,[]);byDate.get(d).push(row)});
    const keep=reserve4747(accountId),plans=[];let balance=startBalance;
    [...byDate.keys()].sort().forEach(date=>{
      const rows=byDate.get(date)||[];
      rows.sort((a,b)=>(typeof pendingPriority280==='function'?pendingPriority280(a)-pendingPriority280(b):0));
      balance+=rows.reduce((sum,row)=>sum+Number(row.amount||0),0);
      const hasScheduledOutflow=rows.some(row=>Number(row.amount||0)<0);
      if(hasScheduledOutflow&&balance<keep){
        const amount=Math.max(0,Math.round(keep-balance));
        if(amount){plans.push({date,amount,balanceBeforeFunding:balance,balanceAfterFunding:balance+amount,reason:triggerDates.has(date)?'payment-reserve':'reserve-preserve'});balance+=amount}
      }
    });
    return {account,month:m,reserve:keep,startBalance,events,triggers,plans,projectedAfter:balance,total:plans.reduce((s,p)=>s+Number(p.amount||0),0)};
  };

  function fundingSource4747(month,targetId){
    ensureAutoState4747(state);
    const id=state.autoFundingSources4734?.[`${month}|${targetId}`]||state.autoFundingDefaultSources4746?.[targetId]||'';
    return activeAccounts4823().some(a=>a.id===id&&id!==targetId)?id:'';
  }
  function autoFundingKey4747(flow,month,targetId){
    const key=typeof window.autoFundingOriginalKey4734==='function'?window.autoFundingOriginalKey4734(flow):'';
    return String(key||(flow?.autoFundingBaseKey4734||`${month}|${targetId}|${flow?.date||''}`));
  }
  function pendingAutoFlows4747(month,targetId){
    const prefix=`${month}|${targetId}|`;
    return (state.cashflows||[]).filter(f=>f?.autoFunding4734&&!f?.plannedCompleted&&((f.autoFundingMonth4734===month&&f.targetAccountId===targetId)||autoFundingKey4747(f,month,targetId).startsWith(prefix)));
  }
  function autoFundingNeedsSync4747(month){
    if(!/^\d{4}-\d{2}$/.test(String(month||''))||month<CURRENT4747())return false;
    for(const account of activeAccounts4823()){
      if(!account?.id||!fundingSource4747(month,account.id))continue;
      const plan=window.futureAutoFundingPlan4746(account.id,month);if(!plan)continue;
      const wanted=new Map((plan.plans||[]).map(p=>[p.date,Math.max(0,Math.round(Number(p.amount||0)))]));
      const prefix=`${month}|${account.id}|`;
      // 같은 원래 예정일의 자동보충이 이미 완료됐다면(완료 시 계좌·금액을 바꿨더라도) 그 날짜는 다시 만들지 않습니다.
      const completedKeys=new Set((state.cashflows||[]).filter(f=>f?.autoFunding4734&&f?.plannedCompleted&&autoFundingKey4747(f,month,account.id).startsWith(prefix)).map(f=>autoFundingKey4747(f,month,account.id)));
      let pendingWanted=0;
      wanted.forEach((amount,date)=>{if(!completedKeys.has(`${month}|${account.id}|${date}`))pendingWanted++});
      const existing=pendingAutoFlows4747(month,account.id);
      if(existing.length!==pendingWanted)return true;
      for(const flow of existing){
        if(completedKeys.has(autoFundingKey4747(flow,month,account.id)))return true;
        if(wanted.get(flow.date)!==Math.max(0,Math.round(Number(flow.amount||0))))return true;
      }
    }
    return false;
  }
  function queueAutoFundingSync4747(){
    if(syncQueued4747)return;
    const month=document.getElementById('mainMonth')?.value||CURRENT4747();
    if(!autoFundingNeedsSync4747(month))return;
    syncQueued4747=true;
    setTimeout(()=>{
      syncQueued4747=false;
      try{saveState()}catch(error){console.warn('47.47 자동보충 동기화 오류',error)}
    },0);
  };window.queueAutoFundingSync4747=queueAutoFundingSync4747;

  // 클라우드 자료가 반영되어 renderAll만 호출된 경우도 자동보충을 다시 생성합니다.
  const renderAllBefore4747=renderAll;
  renderAll=function(...args){
    migrateDefaults4747(state);
    const result=renderAllBefore4747.apply(this,args);
    queueAutoFundingSync4747();
    return result;
  };

  function forceVersion4747(){
    const target=`가계부 ${VERSION4747}차`;
    if(document.title!==target)document.title=target;
    document.querySelectorAll('.version-pill').forEach(el=>{
      if(el.textContent!==`${VERSION4747}차`)el.textContent=`${VERSION4747}차`;
      if(!el.__versionLock4747){
        new MutationObserver(()=>{if(el.textContent!==`${VERSION4747}차`)el.textContent=`${VERSION4747}차`}).observe(el,{childList:true,characterData:true,subtree:true});
        el.__versionLock4747=true;
      }
    });
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){
      const p=box.querySelector('p'),b=box.querySelector('.badge');
      const applySettingsVersion4747=()=>{
        const html=`<b>가계부 ${VERSION4747}차</b>가 적용되어 있습니다. 첫 화면 로딩과 화면 다시 그리기를 빠르게 하는 성능 개선이 적용되어 화면 전체 다시 그리기는 약 8배, 첫 화면은 약 3배 빨라졌습니다. 계산 결과와 저장 방식은 이전과 같습니다.`;
        if(p&&p.innerHTML!==html)p.innerHTML=html;
        if(b&&b.textContent!==`현재 버전 ${VERSION4747}차`)b.textContent=`현재 버전 ${VERSION4747}차`;
      };
      applySettingsVersion4747();
      if(!box.__versionLock4747){
        new MutationObserver(applySettingsVersion4747).observe(box,{childList:true,characterData:true,subtree:true});
        box.__versionLock4747=true;
      }
    }
  }

  // 최종 패치 적용 뒤 기존 47.46 계산 캐시를 비우기 위해 한 번 다시 렌더합니다.
  forceVersion4747();
  try{renderAll()}catch(error){console.warn('47.47 초기 재계산 오류',error)}
  window.addEventListener('pageshow',()=>{forceVersion4747();queueAutoFundingSync4747()});
})();
;

/* ---- [180] v4752-split-payment-script ---- */
/* ===== 47.76차: 복합결제(상품권+카드+통장) ===== */
(()=>{
  'use strict';
  const VERSION4752='52';
  const GIFT4752='__giftcard__';
  const PREFIX4752='split4752:';

  function money4752(value){
    if(typeof parseMoney==='function')return Math.max(0,Number(parseMoney(value)||0));
    return Math.max(0,Number(String(value??'').replace(/[^0-9.-]/g,''))||0);
  }
  function esc4752(value){return typeof esc==='function'?esc(String(value??'')):String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));}
  function won4752(value){return typeof won==='function'?won(Number(value||0)):Math.round(Number(value||0)).toLocaleString('ko-KR')+'원';}
  function groupIdFrom4752(id){return String(id||'').startsWith(PREFIX4752)?String(id).slice(PREFIX4752.length):String(id||'');}
  function groupPurchases4752(groupId){return (state.purchases||[]).filter(row=>row?.splitGroupId4752===groupId);}
  function groupFlows4752(groupId){return (state.cashflows||[]).filter(row=>row?.splitGroupId4752===groupId);}
  function groupRecords4752(groupId){return [...groupPurchases4752(groupId),...groupFlows4752(groupId)].sort((a,b)=>Number(a.splitIndex4752||0)-Number(b.splitIndex4752||0));}
  function groupTotal4752(groupId){const rows=groupRecords4752(groupId);return rows.length?Number(rows[0].splitTotal4752||rows.reduce((s,r)=>s+Number(r.totalAmount??r.amount??0),0)):0;}

  function categoryOptions4752(selected=''){
    const rows=typeof categoriesOf==='function'?categoriesOf('expense'):[];
    return '<option value="">선택</option>'+rows.map(row=>`<option value="${esc4752(row.id)}" ${row.id===selected?'selected':''}>${esc4752((row.icon?row.icon+' ':'')+row.name)}</option>`).join('');
  }
  function subOptions4752(majorId,selected=''){
    const row=(typeof categoriesOf==='function'?categoriesOf('expense'):[]).find(item=>item.id===majorId);
    return '<option value="">선택</option>'+((row?.children)||[]).map(sub=>`<option value="${esc4752(sub.id)}" ${sub.id===selected?'selected':''}>${esc4752(sub.name)}</option>`).join('');
  }
  function budgetOptions4752(selected='personal'){
    const rows=(state.purposeFunds||[]).filter(row=>row.active!==false);
    return `<option value="personal" ${selected==='personal'?'selected':''}>내 생활비</option>`+rows.map(row=>`<option value="${esc4752(row.id)}" ${row.id===selected?'selected':''}>목적자금 · ${esc4752(row.name)}</option>`).join('');
  }
  function cardOptions4752(selected=''){
    return '<option value="">카드 선택</option>'+(state.cards||[]).map(card=>`<option value="${esc4752(card.id)}" ${card.id===selected?'selected':''}>${esc4752(card.name)}${card.cardType==='debit'?' · 체크':''}</option>`).join('');
  }
  function accountOptions4752(selected=''){
    return '<option value="">통장·현금 선택</option>'+(state.accounts||[]).map(account=>`<option value="${esc4752(account.id)}" ${account.id===selected?'selected':''}>${esc4752(account.name)}${account.accountType==='cash'?' · 현금':''}</option>`).join('');
  }
  function giftCardId4752(id){return `__giftcard__:${id}`;}
  function isGiftCardId4752(id){return id===GIFT4752||String(id||'').startsWith('__giftcard__:');}
  function giftCardOptions4752(selected=''){
    const rows=Array.isArray(state.giftCards)?state.giftCards:[];
    let html='<option value="">상품권 선택</option>';
    html+=rows.map(gift=>{const id=giftCardId4752(gift.id);return `<option value="${esc4752(id)}" ${id===selected?'selected':''}>${esc4752(gift.name||'상품권')}</option>`}).join('');
    return html;
  }
  function installmentOptions4752(selected=1){
    let html='';for(let i=1;i<=36;i++)html+=`<option value="${i}" ${Number(selected)===i?'selected':''}>${i===1?'일시불':i+'개월'}</option>`;return html;
  }

  function ensureModal4752(){
    let dialog=document.getElementById('splitPaymentModal4752');
    if(dialog)return dialog;
    dialog=document.createElement('dialog');
    dialog.id='splitPaymentModal4752';
    dialog.innerHTML=`<form class="modal" id="splitPaymentForm4752">
      <div class="modal-head"><h2 id="splitPaymentTitle4752">복합결제 입력</h2><button aria-label="닫기" class="icon-btn" type="button" onclick="closeDialog('splitPaymentModal4752')">×</button></div>
      <input type="hidden" id="splitGroupId4752"/>
      <div class="form-grid">
        <label><span>날짜</span><input id="splitDate4752" type="date" required/></label>
        <label><span>총 지출금액</span><input id="splitTotal4752" class="money-input" inputmode="numeric" required placeholder="0"/></label>
        <label class="full"><span>사용처·내용</span><input id="splitDescription4752" required placeholder="예: 마트 장보기"/></label>
        <label><span>대분류</span><select id="splitMajor4752" required></select></label>
        <label><span>소분류</span><select id="splitSub4752" required></select></label>
        <label class="full"><span>예산 구분</span><select id="splitBudget4752"></select></label>
        <label class="full"><span>메모</span><input id="splitMemo4752" placeholder="선택"/></label>
        <div class="full">
          <div class="section-head" style="margin-bottom:7px"><h3 style="margin:0;font-size:13px">결제수단 나누기</h3><button type="button" class="small-btn" id="splitAdd4752">＋ 결제수단 추가</button></div>
          <div class="split-pay-grid-4752" id="splitRows4752"></div>
          <div class="split-pay-summary-4752">
            <div><span>총 지출</span><b id="splitSummaryTotal4752">0원</b></div>
            <div><span>결제수단 합계</span><b id="splitSummaryPaid4752">0원</b></div>
            <div class="remaining" id="splitRemainingBox4752"><span>남은 금액</span><b id="splitSummaryRemaining4752">0원</b></div>
          </div>
          <div class="split-pay-toolbar-4752"><div class="split-pay-note-4752">상품권+카드, 상품권+통장, 카드+통장 등 여러 결제수단을 한 지출로 입력할 수 있습니다.</div><button type="button" class="small-btn" id="splitGiftRegister4753">＋ 상품권 등록</button></div>
        </div>
      </div>
      <div class="form-actions"><button type="button" class="ghost-btn" onclick="closeDialog('splitPaymentModal4752')">취소</button><button type="submit" class="primary-btn">저장</button></div>
    </form>`;
    document.body.appendChild(dialog);
    const major=dialog.querySelector('#splitMajor4752');
    major.addEventListener('change',()=>{dialog.querySelector('#splitSub4752').innerHTML=subOptions4752(major.value,'');});
    dialog.querySelector('#splitTotal4752').addEventListener('input',updateSummary4752);
    dialog.querySelector('#splitAdd4752').addEventListener('click',()=>{addRow4752({type:'card'});updateSummary4752();});
    dialog.querySelector('#splitGiftRegister4753')?.addEventListener('click',()=>window.openGiftCardRegister4753?.({source:'split'}));
    dialog.querySelector('#splitPaymentForm4752').addEventListener('submit',saveSplit4752);
    return dialog;
  }

  function rowData4752(row){
    const type=row.querySelector('.split-type-4752')?.value||'giftcard';
    const target=row.querySelector('.split-target-4752')?.value||'';
    return {type,target,amount:money4752(row.querySelector('.split-amount-4752')?.value||0),installments:Number(row.querySelector('.split-installments-4752')?.value||1),recordKind:row.dataset.recordKind4752||'',recordId:row.dataset.recordId4752||''};
  }
  function allRowData4752(){return [...document.querySelectorAll('#splitRows4752 .split-pay-row-4752')].map(rowData4752);}
  function updateRowUI4752(row){
    const type=row.querySelector('.split-type-4752')?.value||'giftcard';
    const target=row.querySelector('.split-target-4752');
    const installmentWrap=row.querySelector('.split-installment-wrap-4752');
    if(type==='giftcard'){
      const current=target.dataset.current4752||target.value||'';target.disabled=false;target.innerHTML=giftCardOptions4752(current);if(current)target.value=current;if(installmentWrap)installmentWrap.hidden=true;
    }else if(type==='card'){
      const current=target.dataset.current4752||target.value||'';target.disabled=false;target.innerHTML=cardOptions4752(current);if(current)target.value=current;if(installmentWrap)installmentWrap.hidden=false;
    }else{
      const current=target.dataset.current4752||target.value||'';target.disabled=false;target.innerHTML=accountOptions4752(current);if(current)target.value=current;if(installmentWrap)installmentWrap.hidden=true;
    }
    delete target.dataset.current4752;
    updateSummary4752();
  }
  function addRow4752(data={}){
    ensureModal4752();
    const box=document.getElementById('splitRows4752');
    const row=document.createElement('div');
    row.className='split-pay-row-4752';
    row.dataset.recordKind4752=data.recordKind||'';
    row.dataset.recordId4752=data.recordId||'';
    const type=data.type||'giftcard';
    row.innerHTML=`
      <div class="split-field-4752"><label>결제수단</label><select class="split-type-4752"><option value="giftcard" ${type==='giftcard'?'selected':''}>상품권</option><option value="card" ${type==='card'?'selected':''}>카드</option><option value="account" ${type==='account'?'selected':''}>통장·현금</option></select></div>
      <div class="split-field-4752"><label>카드·통장·상품권</label><select class="split-target-4752"></select></div>
      <div class="split-field-4752 split-amount-wrap-4752"><label>금액</label><input class="split-amount-4752 money-input" inputmode="numeric" value="${data.amount?Math.round(Number(data.amount)).toLocaleString('ko-KR'):''}" placeholder="0" required/></div>
      <div class="split-field-4752 split-installment-wrap-4752"><label>할부</label><select class="split-installments-4752">${installmentOptions4752(data.installments||1)}</select></div>
      <button type="button" class="small-btn danger split-pay-remove-4752">삭제</button>`;
    box.appendChild(row);
    const target=row.querySelector('.split-target-4752');target.dataset.current4752=data.target||'';
    row.querySelector('.split-type-4752').addEventListener('change',()=>updateRowUI4752(row));
    row.querySelector('.split-amount-4752').addEventListener('input',updateSummary4752);
    row.querySelector('.split-pay-remove-4752').addEventListener('click',()=>{if(box.children.length<=2){alert('복합결제는 결제수단을 2개 이상 입력해주세요.');return}row.remove();updateSummary4752();});
    updateRowUI4752(row);
    try{if(typeof installMoneyInputs==='function')installMoneyInputs()}catch(_){ }
    return row;
  }
  function updateSummary4752(){
    const total=money4752(document.getElementById('splitTotal4752')?.value||0);
    const paid=allRowData4752().reduce((sum,row)=>sum+row.amount,0);
    const remain=total-paid;
    const a=document.getElementById('splitSummaryTotal4752');if(a)a.textContent=won4752(total);
    const b=document.getElementById('splitSummaryPaid4752');if(b)b.textContent=won4752(paid);
    const c=document.getElementById('splitSummaryRemaining4752');if(c)c.textContent=(remain<0?'-':'')+won4752(Math.abs(remain));
    const box=document.getElementById('splitRemainingBox4752');if(box)box.classList.toggle('negative',remain!==0);
  }
  function commonMeta4752(groupId){
    const rows=groupRecords4752(groupId);const first=rows[0];if(!first)return null;
    return {date:first.date||today(),description:first.merchant||first.description||'',majorCategoryId:first.majorCategoryId||'',subCategoryId:first.subCategoryId||'',budgetSource:first.budgetSource||'personal',memo:first.memo||'',total:Number(first.splitTotal4752||rows.reduce((s,r)=>s+Number(r.totalAmount??r.amount??0),0))};
  }
  function openSplit4752(groupId=''){
    if(!categoriesOf('expense').some(category=>category.children?.length)){alert('지출 대분류와 소분류를 먼저 등록해주세요.');switchTab('statistics');return;}
    ensureModal4752();
    const editing=Boolean(groupId);
    const meta=editing?commonMeta4752(groupId):null;
    document.getElementById('splitPaymentTitle4752').textContent=editing?'복합결제 수정':'복합결제 입력';
    document.getElementById('splitGroupId4752').value=groupId||'';
    document.getElementById('splitDate4752').value=meta?.date||today();
    document.getElementById('splitDescription4752').value=meta?.description||'';
    document.getElementById('splitTotal4752').value=meta?.total?Math.round(meta.total).toLocaleString('ko-KR'):'';
    const major=document.getElementById('splitMajor4752');major.innerHTML=categoryOptions4752(meta?.majorCategoryId||'');major.value=meta?.majorCategoryId||'';
    const sub=document.getElementById('splitSub4752');sub.innerHTML=subOptions4752(major.value,meta?.subCategoryId||'');sub.value=meta?.subCategoryId||'';
    const budget=document.getElementById('splitBudget4752');budget.innerHTML=budgetOptions4752(meta?.budgetSource||'personal');budget.value=meta?.budgetSource||'personal';
    document.getElementById('splitMemo4752').value=meta?.memo||'';
    const box=document.getElementById('splitRows4752');box.innerHTML='';
    if(editing){
      groupRecords4752(groupId).forEach(record=>{
        const isCard=Object.prototype.hasOwnProperty.call(record,'totalAmount');
        const type=isCard?'card':isGiftCardId4752(record.accountId)?'giftcard':'account';
        addRow4752({type,target:isCard?record.cardId:record.accountId,amount:Number(record.totalAmount??record.amount??0),installments:Number(record.installmentMonths||1),recordKind:isCard?'purchase':'cashflow',recordId:record.id});
      });
    }
    if(!editing||box.children.length<2){while(box.children.length<2)addRow4752({type:box.children.length===0?'giftcard':'card'});}
    updateSummary4752();
    try{if(typeof installMoneyInputs==='function')installMoneyInputs()}catch(_){ }
    openDialog('splitPaymentModal4752');
  }
  window.openSplitPayment4752=openSplit4752;

  function giftAvailable4752(accountId,groupId){
    let current=0;
    try{if(typeof accountBalance==='function')current=Number(accountBalance(accountId)||0)}catch(_){ }
    const oldGift=groupFlows4752(groupId).filter(row=>row.accountId===accountId).reduce((sum,row)=>sum+Number(row.amount||0),0);
    return current+oldGift;
  }
  function saveSplit4752(event){
    event.preventDefault();
    const form=event.currentTarget;if(!form.reportValidity())return;
    const groupId=document.getElementById('splitGroupId4752').value||uid('split');
    const total=money4752(document.getElementById('splitTotal4752').value);
    const rows=allRowData4752();
    if(total<=0){alert('총 지출금액을 입력해주세요.');return}
    if(rows.length<2){alert('결제수단을 2개 이상 입력해주세요.');return}
    for(let i=0;i<rows.length;i++){
      const row=rows[i];
      if(row.amount<=0){alert(`${i+1}번째 결제수단 금액을 입력해주세요.`);return}
      if(row.type==='giftcard'&&!row.target){alert(`${i+1}번째 상품권 결제의 상품권을 선택해주세요.`);return}
      if(row.type==='card'&&!row.target){alert(`${i+1}번째 카드 결제의 카드를 선택해주세요.`);return}
      if(row.type==='account'&&!row.target){alert(`${i+1}번째 통장·현금 결제의 통장을 선택해주세요.`);return}
    }
    const paid=rows.reduce((sum,row)=>sum+row.amount,0);
    if(Math.abs(paid-total)>0.5){alert(`결제수단 합계가 총 지출금액과 같아야 합니다.\n총 지출 ${won4752(total)} / 결제수단 합계 ${won4752(paid)}`);return}
    const giftSpendByAccount=new Map();
    rows.filter(row=>row.type==='giftcard').forEach(row=>giftSpendByAccount.set(row.target,(giftSpendByAccount.get(row.target)||0)+row.amount));
    for(const [giftAccountId,giftSpend] of giftSpendByAccount){
      const available=giftAvailable4752(giftAccountId,groupId);
      if(giftSpend>available+0.5){alert(`${accountById(giftAccountId)?.name||'상품권'} 잔액이 부족합니다.\n사용 가능 ${won4752(available)} / 입력 ${won4752(giftSpend)}`);return}
    }
    const majorId=document.getElementById('splitMajor4752').value,subId=document.getElementById('splitSub4752').value;
    const major=(categoriesOf('expense')||[]).find(row=>row.id===majorId),sub=major?.children?.find(row=>row.id===subId);
    if(!major||!sub){alert('대분류와 소분류를 선택해주세요.');return}
    if(String(sub.name||'').trim()==='대출이자'){alert('대출이자는 대출 연결이 필요하므로 일반 통장지출에서 입력해주세요.');return}
    const date=document.getElementById('splitDate4752').value,description=document.getElementById('splitDescription4752').value.trim(),memo=document.getElementById('splitMemo4752').value.trim(),budgetSource=document.getElementById('splitBudget4752').value||'personal';
    const cat={majorCategoryId:major.id,subCategoryId:sub.id,majorCategory:major.name,subCategory:sub.name};
    const oldPurchases=groupPurchases4752(groupId),oldFlows=groupFlows4752(groupId),keepP=new Set(),keepF=new Set();
    const nextPurchases=[],nextFlows=[];
    rows.forEach((row,index)=>{
      if(row.type==='card'){
        const card=cardById(row.target);if(!card)return;
        let old=(row.recordKind==='purchase'&&row.recordId)?oldPurchases.find(item=>item.id===row.recordId):null;
        const id=old?.id||uid('pur');
        const purchase={...(old||{}),id,date,cardId:card.id,merchant:description,totalAmount:row.amount,installmentMonths:row.installments,...cat,memo,budgetSource,splitGroupId4752:groupId,splitTotal4752:total,splitIndex4752:index,splitComponentType4752:'card'};
        purchase.schedules=makeSchedules(date,card,row.amount,row.installments,old?.schedules||[]);
        if(card.cardType==='debit')purchase.schedules.forEach(schedule=>{schedule.paid=true;schedule.paidDate=date;schedule.paidAccountId=card.accountId});
        nextPurchases.push(purchase);keepP.add(id);
      }else{
        const accountId=row.target;
        let old=(row.recordKind==='cashflow'&&row.recordId)?oldFlows.find(item=>item.id===row.recordId):null;
        const id=old?.id||uid('flow');
        const flow={...(old||{}),id,type:'expense',date,accountId,targetAccountId:'',description,amount:row.amount,...cat,memo,budgetSource,debtId:'',loanId:'',splitGroupId4752:groupId,splitTotal4752:total,splitIndex4752:index,splitComponentType4752:row.type};
        nextFlows.push(flow);keepF.add(id);
      }
    });
    // 삭제되는 카드 구성요소에 이미 납부 완료가 있으면 실수 방지를 위해 경고 후 중단
    const removedPaid=oldPurchases.find(item=>!keepP.has(item.id)&&(item.schedules||[]).some(schedule=>schedule.paid));
    if(removedPaid&&!confirm('삭제되는 카드 결제수단에 이미 납부 완료된 카드값이 있습니다. 그래도 복합결제를 수정할까요?'))return;
    state.purchases=[...(state.purchases||[]).filter(item=>item.splitGroupId4752!==groupId),...nextPurchases];
    state.cashflows=[...(state.cashflows||[]).filter(item=>item.splitGroupId4752!==groupId),...nextFlows];
    closeDialog('splitPaymentModal4752');
    saveState();
  }

  function partLabel4752(record){
    const amount=Number(record.totalAmount??record.amount??0);
    if(Object.prototype.hasOwnProperty.call(record,'totalAmount'))return `${cardById(record.cardId)?.name||'카드'} ${won4752(amount)}`;
    if(isGiftCardId4752(record.accountId))return `${accountById(record.accountId)?.name||'상품권'} ${won4752(amount)}`;
    return `${accountById(record.accountId)?.name||'통장'} ${won4752(amount)}`;
  }
  function deleteGroup4752(groupId){
    const records=groupRecords4752(groupId);if(!records.length)return;
    const total=groupTotal4752(groupId);const paid=groupPurchases4752(groupId).some(row=>(row.schedules||[]).some(schedule=>schedule.paid));
    const msg=`복합결제 ${won4752(total)} 전체를 삭제할까요?${paid?'\n이미 납부 완료된 카드 구성요소가 있습니다. 삭제하면 통장 잔액 계산에서도 사라집니다.':''}`;
    if(!confirm(msg))return;
    state.purchases=(state.purchases||[]).filter(row=>row.splitGroupId4752!==groupId);
    state.cashflows=(state.cashflows||[]).filter(row=>row.splitGroupId4752!==groupId);
    saveState();
  }

  // 지출수단 선택창에 복합결제 버튼 추가
  function ensureButton4752(){
    try{if(typeof ensureExpenseMethodModal390==='function')ensureExpenseMethodModal390()}catch(_){ }
    const grid=document.querySelector('#expenseMethodModal390 .expense-method-grid-390');if(!grid)return;
    let button=grid.querySelector('.split-expense-btn-4752');
    if(!button){button=document.createElement('button');button.type='button';button.className='ghost-btn split-expense-btn-4752';button.textContent='복합결제';button.addEventListener('click',()=>{closeDialog('expenseMethodModal390');setTimeout(()=>openSplit4752(''),0)});grid.appendChild(button);}
    const note=document.querySelector('#expenseMethodModal390 .expense-method-note-390');if(note)note.textContent='카드·통장·현금·상품권 중 실제 지출수단을 선택하거나, 복합결제로 여러 수단을 한 번에 나눠 입력합니다.';
  }

  // 복합결제 구성요소를 수정하면 전체 복합결제를 한 번에 수정합니다.
  if(typeof editPurchase==='function'){
    const before=editPurchase;editPurchase=function(id){const row=purchaseById(id);if(row?.splitGroupId4752){openSplit4752(row.splitGroupId4752);return}return before.apply(this,arguments)};
  }
  if(typeof editCashflow==='function'){
    const before=editCashflow;editCashflow=function(id){if(String(id||'').startsWith(PREFIX4752)){openSplit4752(groupIdFrom4752(id));return}const row=(state.cashflows||[]).find(item=>item.id===id);if(row?.splitGroupId4752){openSplit4752(row.splitGroupId4752);return}return before.apply(this,arguments)};
  }
  if(typeof deletePurchase==='function'){
    const before=deletePurchase;deletePurchase=function(id){const row=purchaseById(id);if(row?.splitGroupId4752){deleteGroup4752(row.splitGroupId4752);return}return before.apply(this,arguments)};
  }
  if(typeof deleteCashflow==='function'){
    const before=deleteCashflow;deleteCashflow=function(id){if(String(id||'').startsWith(PREFIX4752)){deleteGroup4752(groupIdFrom4752(id));return}const row=(state.cashflows||[]).find(item=>item.id===id);if(row?.splitGroupId4752){deleteGroup4752(row.splitGroupId4752);return}return before.apply(this,arguments)};
  }

  // All 화면에서는 복합결제 구성요소를 한 줄로 합쳐 보여줍니다.
  if(typeof allMonthlyRows310==='function'){
    const before=allMonthlyRows310;allMonthlyRows310=function(month){
      const rows=before.apply(this,arguments);const groups=new Map(),normal=[];
      rows.forEach(row=>{const gid=row?.raw?.splitGroupId4752;if(!gid){normal.push(row);return}if(!groups.has(gid))groups.set(gid,[]);groups.get(gid).push(row)});
      groups.forEach((items,gid)=>{
        const first=items[0],records=groupRecords4752(gid),total=records.reduce((sum,row)=>sum+Number(row.totalAmount??row.amount??0),0);
        const parts=records.map(partLabel4752).join(' + ');
        normal.push({...first,kind:'account',flowType:'expense',id:PREFIX4752+gid,amount:total,sourceName:`복합결제 · ${parts}`,sourceColor:'#64748b',raw:{...(first.raw||{}),splitVirtual4752:true,splitGroupId4752:gid,splitPartsText4752:parts,amount:total,totalAmount:total}});
      });
      return normal.sort((a,b)=>(b.date||'').localeCompare(a.date||'')||String(b.id||'').localeCompare(String(a.id||'')));
    };
  }

  function forceVersion4752(){
    const target=`가계부 ${VERSION4752}차`;if(document.title!==target)document.title=target;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4752}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){const badge=box.querySelector('.badge');if(badge)badge.textContent=`현재 버전 ${VERSION4752}차`;const text=box.querySelector('p');if(text)text.innerHTML=text.innerHTML.replace(/가계부\s*\d+\.\d+차/g,`가계부 ${VERSION4752}차`);}
  }
  ensureModal4752();ensureButton4752();forceVersion4752();
  window.addEventListener('pageshow',()=>{ensureButton4752();forceVersion4752()});
  window.addEventListener('load',()=>setTimeout(()=>{ensureButton4752();forceVersion4752()},0));
  [300,1200,3000].forEach(ms=>setTimeout(forceVersion4752,ms));
})();
;

/* ---- [181] v4753-giftcard-wallets-script ---- */
/* ===== 47.76차: 상품권 종류별 지갑 관리 ===== */
(()=>{
  'use strict';
  const VERSION4753='52';
  const BASE_GIFT4753='__giftcard__';
  const PREFIX_GIFT4753='__giftcard__:';
  const LEGACY_ID4753='legacy4753';
  const giftAccountId4753=id=>PREFIX_GIFT4753+id;
  const giftIdFromAccount4753=id=>String(id||'').startsWith(PREFIX_GIFT4753)?String(id).slice(PREFIX_GIFT4753.length):'';
  const isGiftAccount4753=id=>id===BASE_GIFT4753||String(id||'').startsWith(PREFIX_GIFT4753);
  const esc4753=value=>typeof esc==='function'?esc(String(value??'')):String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));

  function normalizeGiftCards4753(){
    state.giftCards=Array.isArray(state.giftCards)?state.giftCards.map((gift,index)=>({
      ...gift,
      id:String(gift?.id||`gift${Date.now()}${index}`),
      name:String(gift?.name||'상품권').trim()||'상품권',
      openingBalance:Math.max(0,Number(gift?.openingBalance||0)),
      // 현재 잔액 수정은 이미 등록된 수령·사용 거래를 건드리지 않는 별도 보정값으로 관리합니다.
      balanceAdjustment4809:Number(gift?.balanceAdjustment4809||0),
      createdAt:gift?.createdAt||new Date().toISOString()
    })):[];
  }
  normalizeGiftCards4753();

  // 47.50~47.61의 단일 상품권 잔액은 데이터 손실 없이 '기존 상품권' 지갑으로 자동 승계합니다.
  function migrateLegacyGift4753(){
    normalizeGiftCards4753();
    const legacyUsed=(state.cashflows||[]).some(flow=>flow.accountId===BASE_GIFT4753||flow.targetAccountId===BASE_GIFT4753)
      ||(state.debts||[]).some(debt=>(debt.payments||[]).some(payment=>payment.accountId===BASE_GIFT4753));
    if(!legacyUsed)return false;
    let gift=state.giftCards.find(row=>row.id===LEGACY_ID4753);
    if(!gift){gift={id:LEGACY_ID4753,name:'기존 상품권',openingBalance:0,createdAt:new Date().toISOString()};state.giftCards.push(gift);}
    const nextId=giftAccountId4753(gift.id);
    (state.cashflows||[]).forEach(flow=>{if(flow.accountId===BASE_GIFT4753)flow.accountId=nextId;if(flow.targetAccountId===BASE_GIFT4753)flow.targetAccountId=nextId;});
    (state.debts||[]).forEach(debt=>(debt.payments||[]).forEach(payment=>{if(payment.accountId===BASE_GIFT4753)payment.accountId=nextId;}));
    return true;
  }
  const migrated4753=migrateLegacyGift4753();

  function giftByAccountId4753(accountId){const id=giftIdFromAccount4753(accountId);return (state.giftCards||[]).find(gift=>gift.id===id)||null;}
  function virtualGiftAccount4753(accountId){
    const gift=giftByAccountId4753(accountId);if(!gift)return null;
    return {id:accountId,name:gift.name,bank:'상품권',accountType:'giftcard',initialBalance:Number(gift.openingBalance||0)+Number(gift.balanceAdjustment4809||0),giftCardId4753:gift.id,virtual4753:true};
  }
  if(typeof accountById==='function'){
    const beforeAccountById4753=accountById;
    accountById=function(id){const gift=virtualGiftAccount4753(id);return gift||beforeAccountById4753(id);};
  }

  function giftBalance4753(gift){try{return Number(accountBalance(giftAccountId4753(gift.id))||0)}catch(_){return Number(gift.openingBalance||0)+Number(gift.balanceAdjustment4809||0)}}
  function giftTotal4753(){return (state.giftCards||[]).reduce((sum,gift)=>sum+giftBalance4753(gift),0)}
  function cashTotal4753(){return activeAccounts4823().filter(a=>a.accountType==='cash').reduce((sum,a)=>sum+Number(accountBalance(a.id)||0),0)}

  function ensureRegisterDialog4753(){
    let dialog=document.getElementById('giftCardRegisterModal4753');if(dialog)return dialog;
    dialog=document.createElement('dialog');dialog.id='giftCardRegisterModal4753';
    dialog.innerHTML=`<form class="modal" id="giftCardRegisterForm4753">
      <div class="modal-head"><h2 id="giftCardRegisterTitle4753">상품권 등록</h2><button aria-label="닫기" class="icon-btn" type="button" onclick="closeDialog('giftCardRegisterModal4753')">×</button></div>
      <input type="hidden" id="giftCardEditId4753"/>
      <div class="form-grid">
        <label class="full"><span>상품권 이름</span><input id="giftCardName4753" required placeholder="예: 신세계상품권, 온누리상품권"/></label>
        <label class="full"><span>현재 보유금액</span><input id="giftCardOpening4753" class="money-input" inputmode="numeric" placeholder="0"/><div class="hint" id="giftCardAmountHint4753">처음 등록할 때 이미 가지고 있는 상품권이 있으면 입력하세요. 받을 돈으로 새로 받는 경우에는 0원으로 두면 됩니다.</div></label>
      </div>
      <div class="form-actions"><button type="button" class="ghost-btn" onclick="closeDialog('giftCardRegisterModal4753')">취소</button><button type="submit" class="primary-btn">저장</button></div>
    </form>`;
    document.body.appendChild(dialog);
    dialog.querySelector('#giftCardRegisterForm4753').addEventListener('submit',submitGiftCard4753);
    try{if(typeof installMoneyInputs==='function')installMoneyInputs()}catch(_){ }
    return dialog;
  }

  let registerContext4753=null;
  function openGiftCardRegister4753(context={}){
    ensureRegisterDialog4753();registerContext4753=context||{};
    document.getElementById('giftCardEditId4753').value='';
    document.getElementById('giftCardName4753').value='';
    document.getElementById('giftCardOpening4753').value='';
    document.getElementById('giftCardRegisterTitle4753').textContent='상품권 등록';
    const hint=document.getElementById('giftCardAmountHint4753');
    if(hint)hint.textContent='처음 등록할 때 이미 가지고 있는 상품권이 있으면 입력하세요. 받을 돈으로 새로 받는 경우에는 0원으로 두면 됩니다.';
    openDialog('giftCardRegisterModal4753');
    setTimeout(()=>document.getElementById('giftCardName4753')?.focus(),0);
  }
  window.openGiftCardRegister4753=openGiftCardRegister4753;

  function editGiftCard4753(id){
    const gift=(state.giftCards||[]).find(row=>row.id===id);if(!gift)return;
    ensureRegisterDialog4753();registerContext4753={source:'edit'};
    document.getElementById('giftCardEditId4753').value=gift.id;
    document.getElementById('giftCardName4753').value=gift.name;
    // 개설 당시 금액이 아니라 실제 수령·사용 내역을 모두 반영한 현재 잔액을 표시합니다.
    const actualBalance=Math.round(giftBalance4753(gift));
    document.getElementById('giftCardOpening4753').value=actualBalance.toLocaleString('ko-KR');
    document.getElementById('giftCardRegisterTitle4753').textContent='상품권 수정';
    const hint=document.getElementById('giftCardAmountHint4753');
    if(hint)hint.textContent='저장하면 표시된 현재 잔액을 입력한 금액으로 변경합니다. 기존 수령·사용·정산 내역은 그대로 유지됩니다.';
    openDialog('giftCardRegisterModal4753');
  }
  window.editGiftCard4753=editGiftCard4753;

  // 47.94: 상품권 변경도 실제 최근 작업으로 기록합니다. 상태 변경 직후,
  // saveState()/Firebase transaction보다 먼저 기록해 데이터와 활동 설명이 함께 저장됩니다.
  function recordGiftActivity4753(kind,name,amount){
    try{
      if(typeof writeLocalActivity461!=='function')return;
      const prev=typeof readLocalActivity461==='function'?readLocalActivity461():null;
      const at=Math.max(Date.now(),Number(prev?.at||0)+1);
      const formatted=typeof won==='function'?won(Number(amount||0)):Number(amount||0).toLocaleString('ko-KR')+'원';
      writeLocalActivity461({at,label:`상품권 ${kind} · ${String(name||'상품권')} · ${formatted}`,source:'user-action-473'});
      if(typeof renderCloudSyncStatus461==='function'&&typeof currentFirebaseUser!=='undefined'&&currentFirebaseUser){
        renderCloudSyncStatus461('syncing','상품권 변경사항 저장 대기',currentFirebaseUser.email||'');
      }
    }catch(error){console.warn('47.94 상품권 최근 작업 기록 실패',error);}
  }

  function submitGiftCard4753(event){
    event.preventDefault();if(!event.currentTarget.reportValidity())return;
    const editId=document.getElementById('giftCardEditId4753').value;
    const name=document.getElementById('giftCardName4753').value.trim();
    // 이 입력값은 수정 시 추가 충전액이 아니라 "저장 후 최종 잔액"입니다.
    const desiredBalance=Math.max(0,typeof parseMoney==='function'?Number(parseMoney(document.getElementById('giftCardOpening4753').value)||0):Number(String(document.getElementById('giftCardOpening4753').value||'').replace(/[^0-9.-]/g,''))||0);
    if(!name)return;
    let id=editId;
    const oldGift=editId?(state.giftCards||[]).find(gift=>gift.id===editId):null;
    if(editId&&!oldGift){alert('수정할 상품권이 없습니다. 목록을 다시 확인해주세요.');return;}
    const beforeBalance=oldGift?giftBalance4753(oldGift):0;
    const changed=!!oldGift&&(oldGift.name!==name||Math.round(beforeBalance)!==Math.round(desiredBalance));
    if(editId){
      // 기존 수령/사용 거래를 중복 합산하지 않도록 잔액의 차이만 보정합니다.
      // 보정액은 음수도 허용: 거래 수령 누계가 큰 상품권을 더 작은 잔액으로 고쳐도 정확합니다.
      const adjustment=Number(oldGift.balanceAdjustment4809||0)+(desiredBalance-beforeBalance);
      state.giftCards=state.giftCards.map(gift=>gift.id===editId?{
        ...gift,name,balanceAdjustment4809:adjustment,
        updatedAt488:changed?new Date().toISOString():gift.updatedAt488,
        lastEditedBalance4809:desiredBalance
      }:gift);
    }else{
      id=typeof uid==='function'?uid('gift'):('gift'+Date.now());
      state.giftCards.push({id,name,openingBalance:desiredBalance,balanceAdjustment4809:0,
        lastEditedBalance4809:desiredBalance,createdAt:new Date().toISOString()});
    }
    if(!editId||changed){recordGiftActivity4753(editId?'수정':'등록',name,desiredBalance);}
    closeDialog('giftCardRegisterModal4753');
    saveState();
    const accountId=giftAccountId4753(id);
    setTimeout(()=>{
      if(registerContext4753?.selectId){const select=document.getElementById(registerContext4753.selectId);if(select){populateGiftOptions4753(select,{includeAccounts:registerContext4753.includeAccounts!==false,onlyGift:registerContext4753.onlyGift===true,selected:accountId});select.value=accountId;}}
      refreshSplitGiftRows4753(accountId);
      registerContext4753=null;
    },0);
  }

  function deleteGiftCard4753(id){
    const gift=(state.giftCards||[]).find(row=>row.id===id);if(!gift)return;
    const accountId=giftAccountId4753(id);
    const used=(state.cashflows||[]).some(flow=>flow.accountId===accountId||flow.targetAccountId===accountId)||(state.debts||[]).some(debt=>(debt.payments||[]).some(payment=>payment.accountId===accountId));
    if(used){alert('거래내역이 연결된 상품권은 삭제할 수 없습니다. 이름이나 현재 보유금액을 수정해주세요.');return;}
    if(!confirm(`${gift.name}을(를) 삭제할까요?`))return;
    state.giftCards=state.giftCards.filter(row=>row.id!==id);
    recordGiftActivity4753('삭제',gift.name,gift.openingBalance);
    saveState();
  }
  window.deleteGiftCard4753=deleteGiftCard4753;

  function giftOptionsHtml4753(selected=''){
    const rows=state.giftCards||[];
    return '<option value="">상품권 선택</option>'+rows.map(gift=>{const accountId=giftAccountId4753(gift.id);return `<option value="${esc4753(accountId)}" ${accountId===selected?'selected':''}>${esc4753(gift.name)} · 잔액 ${typeof won==='function'?won(giftBalance4753(gift)):giftBalance4753(gift).toLocaleString('ko-KR')+'원'}</option>`}).join('');
  }
  function populateGiftOptions4753(select,{includeAccounts=true,onlyGift=false,selected=''}={}){
    if(!select)return;
    const keep=selected||select.value||'';
    let html='';
    if(includeAccounts&&!onlyGift){html=(state.accounts||[]).map(account=>`<option value="${esc4753(account.id)}">${esc4753(account.name)}${account.bank?' · '+esc4753(account.bank):''}</option>`).join('');html+=`<optgroup label="상품권">${giftOptionsHtml4753(keep)}</optgroup>`;}
    else html=giftOptionsHtml4753(keep);
    select.innerHTML=html;
    if(keep&&[...select.options].some(option=>option.value===keep))select.value=keep;
  }

  function ensureRegisterButtonAfter4753(select,context){
    if(!select)return;
    const host=select.closest('label')||select.parentElement;if(!host)return;
    let wrap=host.querySelector('.gift-register-inline-4753');
    if(!wrap){wrap=document.createElement('div');wrap.className='gift-register-inline-4753';wrap.innerHTML='<button type="button" class="small-btn">＋ 상품권 등록</button>';host.appendChild(wrap);}
    const button=wrap.querySelector('button');button.onclick=()=>openGiftCardRegister4753({...context,selectId:select.id});
  }

  // 받을 돈/줄 돈 정산: 통장 + 등록된 상품권을 선택할 수 있고 바로 새 상품권을 등록할 수 있습니다.
  if(typeof openDebtPaymentModal==='function'){
    const beforeOpenDebt4753=openDebtPaymentModal;
    openDebtPaymentModal=function(id){
      const result=beforeOpenDebt4753.apply(this,arguments);
      const select=document.getElementById('debtPaymentAccount');
      if(select){const keep=select.value;populateGiftOptions4753(select,{includeAccounts:true,selected:isGiftAccount4753(keep)?keep:''});ensureRegisterButtonAfter4753(select,{source:'debt',includeAccounts:true});}
      return result;
    };
  }

  function openGiftExpense4753(){
    if(!(state.giftCards||[]).length){
      openGiftCardRegister4753({source:'expense-first'});
      alert('먼저 사용할 상품권을 등록해주세요. 등록 후 상품권 지출을 다시 눌러주세요.');
      return;
    }
    openCashflowModal('expense');
    const select=document.getElementById('cashflowAccount');
    populateGiftOptions4753(select,{includeAccounts:false,onlyGift:true,selected:select?.value});
    if(select&&!isGiftAccount4753(select.value))select.value=select.options[1]?.value||'';
    ensureRegisterButtonAfter4753(select,{source:'expense',includeAccounts:false,onlyGift:true});
    const label=document.getElementById('sourceAccountLabel');if(label)label.textContent='상품권';
    const title=document.getElementById('cashflowModalTitle');if(title)title.textContent='상품권 지출 입력';
  }
  if(typeof openExpenseMethod390==='function'){
    const beforeExpenseMethod4753=openExpenseMethod390;
    openExpenseMethod390=function(method){if(method!=='giftcard')return beforeExpenseMethod4753.apply(this,arguments);closeDialog('expenseMethodModal390');setTimeout(openGiftExpense4753,0);};
  }
  if(typeof editCashflow==='function'){
    const beforeEditCashflow4753=editCashflow;
    editCashflow=function(id){
      const flow=(state.cashflows||[]).find(row=>row.id===id);
      const result=beforeEditCashflow4753.apply(this,arguments);
      if(flow&&isGiftAccount4753(flow.accountId)){
        const select=document.getElementById('cashflowAccount');populateGiftOptions4753(select,{includeAccounts:false,onlyGift:true,selected:flow.accountId});if(select)select.value=flow.accountId;
        ensureRegisterButtonAfter4753(select,{source:'expense',includeAccounts:false,onlyGift:true});
        const label=document.getElementById('sourceAccountLabel');if(label)label.textContent='상품권';
        if(flow.type==='expense'){const title=document.getElementById('cashflowModalTitle');if(title)title.textContent='상품권 지출 수정';}
      }
      return result;
    };
  }

  function refreshSplitGiftRows4753(selected=''){
    document.querySelectorAll('#splitRows4752 .split-pay-row-4752').forEach(row=>{
      if(row.querySelector('.split-type-4752')?.value!=='giftcard')return;
      const target=row.querySelector('.split-target-4752');if(!target)return;
      const keep=selected||target.value||'';target.innerHTML=giftOptionsHtml4753(keep);target.disabled=false;if(keep&&[...target.options].some(option=>option.value===keep))target.value=keep;
    });
  }

  function walletHtml4753(){
    const cash=cashTotal4753(),giftTotal=giftTotal4753(),cashCount=activeAccounts4823().filter(account=>account.accountType==='cash').length;
    const giftRows=(state.giftCards||[]).length?(state.giftCards||[]).map(gift=>{const balance=giftBalance4753(gift);return `<div class="gift-wallet-row-4753"><div class="gift-wallet-main-4753"><div class="gift-wallet-name-4753" role="button" tabindex="0" title="눌러서 상품권 수정" onclick="editGiftCard4753('${esc4753(gift.id)}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();editGiftCard4753('${esc4753(gift.id)}')}">${esc4753(gift.name)}</div><div class="gift-wallet-meta-4753">상품권별 잔액</div></div><div class="gift-wallet-side-4753"><div class="gift-wallet-amount-4753 ${balance<0?'negative':''}">${balance<0?'-':''}${typeof won==='function'?won(Math.abs(balance)):Math.abs(balance).toLocaleString('ko-KR')+'원'}</div><div class="gift-wallet-actions-4753"><button type="button" class="small-btn" onclick="editGiftCard4753('${esc4753(gift.id)}')">수정</button><button type="button" class="small-btn danger" onclick="deleteGiftCard4753('${esc4753(gift.id)}')">삭제</button></div></div></div>`}).join(''):'<div class="gift-wallet-empty-4753">등록된 상품권이 없습니다.</div>';
    return `<div class="cash-gift-summary-4751" id="cashGiftSummary4751"><div class="cash-gift-summary-title-4751"><span>현금·상품권</span><span class="badge card">별도 자산</span></div><div class="cash-gift-summary-grid-4751"><div class="cash-gift-item-4751"><div class="cash-gift-label-4751">현금 잔액</div><div class="cash-gift-value-4751 ${cash<0?'negative':''}">${cash<0?'-':''}${won(Math.abs(cash))}</div><div class="cash-gift-meta-4751">현금계좌 ${cashCount}개 합계</div></div><div class="cash-gift-item-4751"><div class="cash-gift-label-4751">상품권 총액</div><div class="cash-gift-value-4751 ${giftTotal<0?'negative':''}">${giftTotal<0?'-':''}${won(Math.abs(giftTotal))}</div><div class="cash-gift-meta-4751">등록 상품권 ${(state.giftCards||[]).length}개 합계</div></div></div><div class="gift-register-inline-4753"><button type="button" class="small-btn" onclick="openGiftCardRegister4753({source:'summary'})">＋ 상품권 등록</button></div><div class="gift-wallet-list-4753">${giftRows}</div></div>`;
  }
  function decorateWallet4753(){const old=document.getElementById('cashGiftSummary4751');if(!old)return;old.outerHTML=walletHtml4753();}
  if(typeof renderAccounts==='function'){
    const beforeRenderAccounts4753=renderAccounts;
    renderAccounts=function(...args){normalizeGiftCards4753();const migrated=migrateLegacyGift4753();const result=beforeRenderAccounts4753.apply(this,args);try{decorateWallet4753()}catch(error){console.warn('47.61 상품권 목록 표시 오류',error)}if(migrated){try{if(typeof safeStateLocalWrite476==='function')safeStateLocalWrite476();if(typeof scheduleCloudSave==='function')scheduleCloudSave();}catch(_){ }}return result;};
  }

  // 복합결제 상품권 행은 새 상품권 등록 직후에도 즉시 갱신합니다.
  if(typeof window.openSplitPayment4752==='function'){
    const beforeOpenSplit4753=window.openSplitPayment4752;
    window.openSplitPayment4752=function(...args){const result=beforeOpenSplit4753.apply(this,args);setTimeout(()=>refreshSplitGiftRows4753(),0);return result;};
  }

  function forceVersion4753(){
    const target=`가계부 ${VERSION4753}차`;if(document.title!==target)document.title=target;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4753}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){const badge=box.querySelector('.badge');if(badge)badge.textContent=`현재 버전 ${VERSION4753}차`;const p=box.querySelector('p');if(p)p.innerHTML=p.innerHTML.replace(/가계부\s*\d+\.\d+차/g,`가계부 ${VERSION4753}차`);}
  }

  ensureRegisterDialog4753();
  if(migrated4753){try{if(typeof safeStateLocalWrite476==='function')safeStateLocalWrite476();if(typeof scheduleCloudSave==='function')scheduleCloudSave();}catch(_){ }}
  try{decorateWallet4753()}catch(_){ }
  forceVersion4753();
  window.addEventListener('pageshow',()=>{normalizeGiftCards4753();migrateLegacyGift4753();forceVersion4753();try{decorateWallet4753()}catch(_){ }});
  window.addEventListener('load',()=>setTimeout(()=>{forceVersion4753();try{decorateWallet4753()}catch(_){ }},0));
  [300,1200,3000].forEach(ms=>setTimeout(forceVersion4753,ms));
})();
;

/* ---- [182] v4755-auto-funding-completed-dedupe ---- */
(()=>{
  'use strict';
  const VERSION4755='52';

  function isAuto4755(flow){
    return !!(flow&&flow.plannedTopup&&flow.autoFunding4734);
  }
  function originalKey4755(flow){
    if(typeof window.autoFundingOriginalKey4734==='function'){
      const key=window.autoFundingOriginalKey4734(flow);
      if(key)return key;
    }
    return String(flow?.autoFundingBaseKey4734||'');
  }
  function sameAutoTransfer4755(a,b){
    if(!isAuto4755(a)||!isAuto4755(b))return false;
    const baseA=originalKey4755(a);
    const baseB=originalKey4755(b);
    // 같은 원래 자동보충 항목(월|원래 납부계좌|예정일)이면 완료할 때 실제 계좌·금액을 바꿨더라도 같은 건입니다.
    if(baseA&&baseB&&baseA===baseB)return true;
    const sameRouteDate=
      String(a.date||'')===String(b.date||'')&&
      String(a.accountId||'')===String(b.accountId||'')&&
      String(a.targetAccountId||'')===String(b.targetAccountId||'');
    const sameAmount=Math.round(Number(a.amount||0))===Math.round(Number(b.amount||0));
    return sameRouteDate&&sameAmount;
  }
  // 완료하면서 실제 받는 통장을 바꾼 자동보충이 잘못 승격한 자동관리 기본설정(송금 통장)만 원래대로 되돌립니다.
  function cleanupRedirectedDefaultSources4755(){
    const defaults=state.autoFundingDefaultSources4746;
    if(!defaults||typeof defaults!=='object')return false;
    const flows=state.cashflows||[];
    let changed=false;
    Object.keys(defaults).forEach(targetId=>{
      const sourceId=defaults[targetId];
      if(!targetId||!sourceId)return;
      const hasOriginalTarget=flows.some(flow=>isAuto4755(flow)&&String(originalKey4755(flow)).split('|')[1]===targetId);
      if(hasOriginalTarget)return;
      const monthlyKeyHit=Object.keys(state.autoFundingSources4734||{}).some(key=>String(key).split('|')[1]===targetId);
      if(monthlyKeyHit)return;
      if(Number(state.autoFundingReserve4734?.[targetId]||0)>0)return;
      const polluted=flows.some(flow=>{
        if(!isAuto4755(flow)||!flow.plannedCompleted)return false;
        if(flow.accountId!==sourceId||flow.targetAccountId!==targetId)return false;
        const parts=String(originalKey4755(flow)).split('|');
        return parts.length===3&&Boolean(parts[1])&&parts[1]!==flow.targetAccountId;
      });
      if(!polluted)return;
      delete defaults[targetId];
      changed=true;
    });
    return changed;
  }
  function cleanupAutoFunding4755(){
    const removed=removeCompletedAutoDuplicates4755();
    const cleaned=cleanupRedirectedDefaultSources4755();
    return removed||cleaned;
  }
  function duplicatePendingIds4755(){
    const flows=state.cashflows||[];
    const completed=flows.filter(flow=>isAuto4755(flow)&&flow.plannedCompleted);
    const ids=new Set();
    flows.forEach(flow=>{
      if(!isAuto4755(flow)||flow.plannedCompleted)return;
      if(completed.some(done=>sameAutoTransfer4755(flow,done)))ids.add(flow.id);
    });
    return ids;
  }
  function removeCompletedAutoDuplicates4755(){
    const ids=duplicatePendingIds4755();
    if(!ids.size)return false;
    state.cashflows=(state.cashflows||[]).filter(flow=>!ids.has(flow.id));
    return true;
  }
  function persistWithoutResync4755(){
    try{
      if(typeof safeStateLocalWrite476==='function')safeStateLocalWrite476();
      else localStorage.setItem('mapa-account-book-state',JSON.stringify(state));
    }catch(_){ }
    try{if(typeof scheduleCloudSave==='function')scheduleCloudSave();}catch(_){ }
  }

  // 이미 생겨 있는 "완료 1건 + 동일 미완료 1건"도 업데이트 직후 자동 정리합니다.
  if(cleanupAutoFunding4755())persistWithoutResync4755();

  // 기존 저장 로직이 자동보충을 다시 계산한 직후에도 동일 완료건을 미완료로 재생성하지 못하게 마무리 정리합니다.
  if(typeof saveState==='function'){
    const saveStateBefore4755=saveState;
    saveState=function(...args){
      const result=saveStateBefore4755.apply(this,args);
      if(cleanupAutoFunding4755()){
        persistWithoutResync4755();
        try{if(typeof renderTransferReminder365==='function')renderTransferReminder365();}catch(_){ }
      }
      return result;
    };
  }

  // 알림 목록에서도 완료된 동일 자동보충과 겹치는 미완료 건은 절대 표시하지 않습니다.
  if(typeof duePlannedTransfers365==='function'){
    const dueBefore4755=duePlannedTransfers365;
    duePlannedTransfers365=function(){
      const duplicateIds=duplicatePendingIds4755();
      return dueBefore4755().filter(flow=>!duplicateIds.has(flow.id));
    };
  }

  // 혹시 중복 건이 메모리에 잠깐 존재하는 동안에도 실제 통장잔액이 두 번 반영되지 않게 보정합니다.
  if(typeof accountBalance==='function'){
    const accountBalanceBefore4755=accountBalance;
    accountBalance=function(id){
      let total=Number(accountBalanceBefore4755(id)||0);
      const duplicateIds=duplicatePendingIds4755();
      if(!duplicateIds.size)return total;
      (state.cashflows||[]).forEach(flow=>{
        if(!duplicateIds.has(flow.id)||(flow.date||'')>today())return;
        const amount=Number(flow.amount||0);
        // 기존 accountBalance는 예정 자동이체도 date<=today이면 실제 이체처럼 반영하므로 그 중복분만 되돌립니다.
        if(flow.accountId===id)total+=amount;
        if(flow.targetAccountId===id)total-=amount;
      });
      return total;
    };
  }

  // 미래/반영 후 잔액 계산용 예정내역에서도 동일 중복 행을 제거합니다.
  ['pendingAccountItems280','pendingAccountItems279'].forEach(name=>{
    const original=window[name];
    if(typeof original!=='function')return;
    window[name]=function(...args){
      const duplicateIds=duplicatePendingIds4755();
      const rows=original.apply(this,args)||[];
      return rows.filter(row=>!row?.flowId||!duplicateIds.has(row.flowId));
    };
  });

  function forceVersion4755(){
    const target=`가계부 ${VERSION4755}차`;
    if(document.title!==target)document.title=target;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4755}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')]
      .find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){
      const badge=box.querySelector('.badge');
      if(badge)badge.textContent=`현재 버전 ${VERSION4755}차`;
      const p=box.querySelector('p');
      if(p)p.innerHTML=p.innerHTML.replace(/가계부\s*\d+\.\d+차/g,`가계부 ${VERSION4755}차`);
    }
  }
  forceVersion4755();
  try{if(typeof renderTransferReminder365==='function')renderTransferReminder365();}catch(_){ }
  window.addEventListener('pageshow',()=>{
    if(cleanupAutoFunding4755())persistWithoutResync4755();
    forceVersion4755();
    try{if(typeof renderTransferReminder365==='function')renderTransferReminder365();}catch(_){ }
  });
  window.addEventListener('load',()=>setTimeout(()=>{
    if(cleanupAutoFunding4755())persistWithoutResync4755();
    forceVersion4755();
  },0));
})();
;

/* ---- [183] v4758-recurring-monthly-status-groups-script ---- */
(()=>{
  const VERSION4758='52';

  function recurringRowGroup4758(row){
    if(row.querySelector('.badge.transfer'))return 'savings';
    if(row.querySelector('.badge.income'))return 'income';
    return 'expense';
  }

  function recurringRowCompleted4758(row){
    // 버튼 문구(예: '이체 완료', '승인 확인')를 완료 상태로 오인하지 않도록
    // 상태가 들어 있는 왼쪽 메타 문구만 확인합니다.
    const meta=(row.querySelector('.row-sub>span:first-child')?.textContent||'').replace(/\s+/g,' ');
    return /납부 완료|입금 완료|이체 완료|승인 확인/.test(meta);
  }

  function decorateRecurringMonthlyStatus4758(){
    const el=document.getElementById('recurringMonthlyStatus');
    if(!el||el.querySelector('.recurring-status-groups-4758'))return;

    const rows=[...el.children].filter(child=>child.classList?.contains('two-line-row'));
    if(!rows.length)return;

    const groups={expense:[],income:[],savings:[]};
    rows.forEach(row=>{
      const key=recurringRowGroup4758(row);
      row.classList.toggle('recurring-monthly-row-complete-4758',recurringRowCompleted4758(row));
      groups[key].push(row);
    });

    // 미완료를 위에, 완료된 건은 아래에 모아 한눈에 구분되게 합니다.
    Object.values(groups).forEach(list=>list.sort((a,b)=>{
      const ad=recurringRowCompleted4758(a)?1:0;
      const bd=recurringRowCompleted4758(b)?1:0;
      return ad-bd;
    }));

    const labels={expense:'납부',income:'입금',savings:'저축'};
    const wrapper=document.createElement('div');
    wrapper.className='recurring-status-groups-4758';

    ['expense','income','savings'].forEach(key=>{
      const list=groups[key];
      const complete=list.filter(recurringRowCompleted4758).length;
      const pending=list.length-complete;
      const section=document.createElement('section');
      section.className=`recurring-status-group-4758 recurring-status-group-${key}-4758`;
      section.innerHTML=`<div class="recurring-status-group-head-4758"><span class="recurring-status-group-title-4758">${labels[key]}</span><span class="recurring-status-group-count-4758">미완료 ${pending} · 완료 ${complete}</span></div><div class="recurring-status-group-body-4758"></div>`;
      const body=section.querySelector('.recurring-status-group-body-4758');
      if(list.length){
        list.forEach(row=>body.appendChild(row));
      }else{
        body.innerHTML='<div class="recurring-status-group-empty-4758">이번 달 내역 없음</div>';
      }
      wrapper.appendChild(section);
    });

    el.innerHTML='';
    el.appendChild(wrapper);
  }

  if(typeof renderRecurringMonthlyStatus==='function'){
    const renderRecurringMonthlyStatusBefore4758=renderRecurringMonthlyStatus;
    renderRecurringMonthlyStatus=function(...args){
      const result=renderRecurringMonthlyStatusBefore4758.apply(this,args);
      decorateRecurringMonthlyStatus4758();
      return result;
    };
  }

  function forceVersion4758(){
    const title=`가계부 ${VERSION4758}차`;
    if(document.title!==title)document.title=title;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4758}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')]
      .find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){
      const badge=box.querySelector('.badge');
      if(badge)badge.textContent=`현재 버전 ${VERSION4758}차`;
      const p=box.querySelector('p');
      if(p)p.innerHTML=p.innerHTML.replace(/가계부\s*\d+\.\d+차/g,`가계부 ${VERSION4758}차`);
    }
  }

  try{renderRecurringMonthlyStatus();}catch(error){console.warn('47.61 이번 달 납부·입금 확인 UI 초기화 실패',error)}
  forceVersion4758();
  window.addEventListener('pageshow',()=>{forceVersion4758();try{decorateRecurringMonthlyStatus4758()}catch(_){}});
})();
;

/* ---- [184] v4760-receivable-undo-card-cancel-script ---- */
(()=>{
  'use strict';
  const VERSION4760='52';
  const CANCEL_PREFIX4760='cardcancel4760:';

  function ensure4760(target=state){
    if(!target||typeof target!=='object')return;
    if(!Array.isArray(target.cardCancellations4760))target.cardCancellations4760=[];
  }
  ensure4760();

  // 복원/클라우드 로드시 결제취소 기록을 보존합니다.
  if(typeof normalizeState==='function'){
    const normalizeBefore4760=normalizeState;
    normalizeState=function(raw){
      const normalized=normalizeBefore4760(raw);
      normalized.cardCancellations4760=Array.isArray(raw?.cardCancellations4760)
        ?raw.cardCancellations4760.map(row=>({...row,
          amount:Math.max(0,Number(row?.amount||0)),
          paid:Boolean(row?.paid),paidDate:row?.paidDate||'',paidAccountId:row?.paidAccountId||''
        }))
        :[];
      return normalized;
    };
  }

  function cancellations4760(purchaseId){
    ensure4760();
    return state.cardCancellations4760.filter(row=>row.purchaseId===purchaseId)
      .sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.id||'').localeCompare(String(b.id||'')));
  }
  function cancelledTotal4760(purchaseId){
    return cancellations4760(purchaseId).reduce((sum,row)=>sum+Math.max(0,Number(row.amount||0)),0);
  }
  function cancelRemaining4760(purchase){
    return Math.max(0,Number(purchase?.totalAmount||0)-cancelledTotal4760(purchase?.id));
  }
  function cancellationById4760(id){
    ensure4760();return state.cardCancellations4760.find(row=>row.id===id)||null;
  }
  function sourcePurchase4760(cancel){return cancel?purchaseById(cancel.purchaseId):null;}
  function cancelBudgetSource4760(cancel){return sourcePurchase4760(cancel)?.budgetSource||'personal';}
  function cancelMonthTotal4760(month,budgetSource=''){
    ensure4760();
    return state.cardCancellations4760.filter(row=>(row.date||'').slice(0,7)===month&&(!budgetSource||cancelBudgetSource4760(row)===budgetSource))
      .reduce((sum,row)=>sum+Math.max(0,Number(row.amount||0)),0);
  }

  // 47.67: 카드취소 때 연결 받을 돈 감소액을 사용자가 직접 정합니다.
  function linkedReceivables4765(purchase){
    if(!purchase)return [];
    const order=[];
    if(Array.isArray(purchase.reimbursementDebtIds4723))purchase.reimbursementDebtIds4723.filter(Boolean).forEach(id=>{if(!order.includes(id))order.push(id)});
    if(purchase.reimbursementDebtId&&!order.includes(purchase.reimbursementDebtId))order.unshift(purchase.reimbursementDebtId);
    const ids=new Set(order),orderMap=new Map(order.map((id,index)=>[id,index]));
    return (state.debts||[]).filter(debt=>debt.type==='receivable'&&(ids.has(debt.id)||(debt.autoCardReceivable===true&&debt.sourcePurchaseId===purchase.id)))
      .sort((a,b)=>(orderMap.has(a.id)?orderMap.get(a.id):999999)-(orderMap.has(b.id)?orderMap.get(b.id):999999));
  }
  function processedReceivable4765(debt){return (debt?.payments||[]).reduce((sum,row)=>sum+Math.max(0,Number(row?.amount||0)),0)+Math.max(0,Number(debt?.waivedAmount||0));}
  function remainingReceivable4765(debt){return Math.max(0,Number(debt?.amount||0)-processedReceivable4765(debt));}
  function suggestedReceivablePlan4765(debts,target){
    const rows=debts.map(debt=>({debt,outstanding:remainingReceivable4765(debt),reduction:0})).filter(row=>row.outstanding>0);
    const total=rows.reduce((sum,row)=>sum+row.outstanding,0);
    let need=Math.min(Math.max(0,Math.round(target||0)),Math.round(total));
    if(!need||!total)return rows;
    let assigned=0;
    rows.forEach((row,index)=>{if(index===rows.length-1)return;const share=Math.min(row.outstanding,Math.floor(need*row.outstanding/total));row.reduction=share;assigned+=share;});
    let left=need-assigned;
    for(const row of rows){if(left<=0)break;const room=Math.max(0,row.outstanding-row.reduction);const add=Math.min(room,left);row.reduction+=add;left-=add;}
    return rows;
  }
  function updateReceivablePlanTotal4765(){
    const box=document.getElementById('cardCancelReceivableAdjust4765');if(!box)return;
    const total=[...box.querySelectorAll('[data-recv-reduction-4765]')].reduce((sum,input)=>sum+Math.max(0,parseMoney(input.value||0)),0);
    const amount=Math.max(0,parseMoney(document.getElementById('cardCancelAmount4760')?.value||0));
    const el=box.querySelector('[data-recv-total-4765]');if(el)el.innerHTML=`받을 돈 감소 합계 <b>${won(total)}</b> / 카드 취소 ${won(amount)}`;
  }
  function renderReceivablePlan4765(purchase){
    const box=document.getElementById('cardCancelReceivableAdjust4765');if(!box)return;
    const debts=linkedReceivables4765(purchase).filter(debt=>remainingReceivable4765(debt)>0);
    if(!debts.length){box.innerHTML='';box.style.display='none';return;}
    box.style.display='block';
    const amount=Math.max(0,parseMoney(document.getElementById('cardCancelAmount4760')?.value||0));
    const rows=suggestedReceivablePlan4765(debts,amount);
    box.innerHTML=`<div class="card-cancel-recv-box-4765"><div class="card-cancel-recv-head-4765"><b>받을 돈 조정</b><span>감소액은 직접 수정할 수 있어요.</span></div>${rows.map(({debt,outstanding,reduction})=>`<div class="card-cancel-recv-row-4765"><div><div class="card-cancel-recv-name-4765">${esc(debt.person||'상대방')} · ${esc(debt.title||'받을 돈')}</div><div class="card-cancel-recv-meta-4765">현재 미수 ${won(outstanding)}</div></div><div class="card-cancel-recv-input-4765"><label>이번 취소로 줄일 금액</label><input class="money-input" data-recv-reduction-4765 data-debt-id-4765="${esc(debt.id)}" data-max-4765="${outstanding}" inputmode="numeric" type="text" value="${Math.round(reduction)}"/></div></div>`).join('')}<div class="card-cancel-recv-total-4765" data-recv-total-4765></div></div>`;
    box.querySelectorAll('[data-recv-reduction-4765]').forEach(input=>input.addEventListener('input',updateReceivablePlanTotal4765));
    updateReceivablePlanTotal4765();
  }

  // ─────────────────────────────────────────────────────
  // 1) 받을 돈: 이미 받은 입금처리를 다시 미수로 되돌리기
  window.undoDebtReceipt4760=function(debtId){
    const debt=(state.debts||[]).find(row=>row.id===debtId);
    if(!debt||debt.type!=='receivable')return;
    const payments=[...(debt.payments||[])].sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.id||'').localeCompare(String(b.id||'')));
    const payment=payments.at(-1);
    if(!payment){alert('취소할 입금 처리내역이 없습니다.');return;}
    const flow=(state.cashflows||[]).find(row=>row.debtId===debt.id&&row.debtPaymentId===payment.id);
    if(flow&&typeof deleteCashflow==='function'){
      const beforeCount=(debt.payments||[]).length;
      deleteCashflow(flow.id);
      if((debt.payments||[]).length<beforeCount){
        if(debtRemaining(debt)>0){debt.closedReason='';debt.closedDate='';}
        saveState();
      }
      return;
    }
    if(!confirm(`최근 받은 돈 ${won(payment.amount)} 처리를 취소하고 다시 받을 돈으로 되돌릴까요?`))return;
    debt.payments=(debt.payments||[]).filter(row=>row.id!==payment.id);
    if(debtRemaining(debt)>0){debt.closedReason='';debt.closedDate='';}
    if(Array.isArray(state.purposeFundingReceipts)){
      const ids=new Set(state.purposeFundingReceipts.filter(r=>r.sourceDebtPaymentId425===payment.id).map(r=>r.id));
      state.purposeFundingReceipts=state.purposeFundingReceipts.filter(r=>!ids.has(r.id));
      state.cashflows=(state.cashflows||[]).filter(f=>!ids.has(f.purposeReceiptId));
    }
    saveState();
  };

  if(typeof renderDebts==='function'){
    const renderDebtsBefore4760=renderDebts;
    renderDebts=function(...args){
      const result=renderDebtsBefore4760.apply(this,args);
      const type=document.getElementById('debtTypeFilter')?.value||'';
      const status=document.getElementById('debtStatusFilter')?.value||'';
      const debts=(state.debts||[]).filter(d=>(!type||d.type===type)&&(!status||(status==='open'?debtRemaining(d)>0:debtRemaining(d)===0)))
        .sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999'));
      const rows=[...document.querySelectorAll('#debtList .compact-row-312')];
      rows.forEach((row,index)=>{
        const debt=debts[index];if(!debt||debt.type!=='receivable'||!(debt.payments||[]).length)return;
        const actions=row.querySelector('.compact-row-actions-312');if(!actions||actions.querySelector('.debt-receipt-undo-4760,.debt-receipt-undo-4762'))return;
        const button=document.createElement('button');button.type='button';button.className='small-btn debt-receipt-undo-4760';button.textContent='받음 취소';
        button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();undoDebtReceipt4760(debt.id)});
        actions.insertBefore(button,actions.firstChild);
      });
      return result;
    };
  }

  // ─────────────────────────────────────────────────────
  // 2) 카드 결제취소: 원결제는 유지하고 취소기록을 별도로 저장
  function ensureCancelModal4760(){
    if(document.getElementById('cardCancelModal4760'))return;
    const dialog=document.createElement('dialog');
    dialog.id='cardCancelModal4760';
    dialog.innerHTML=`<form class="modal" id="cardCancelForm4760">
      <div class="modal-head"><h2>카드 결제취소</h2><button aria-label="닫기" class="icon-btn" type="button" onclick="closeDialog('cardCancelModal4760')">×</button></div>
      <input type="hidden" id="cardCancelPurchaseId4760"/>
      <div class="form-grid">
        <div class="full preview" id="cardCancelPreview4760"></div>
        <div><label>취소일</label><input id="cardCancelDate4760" type="date" required/></div>
        <div><label>취소금액</label><input id="cardCancelAmount4760" class="money-input" inputmode="numeric" type="text" required/></div>
        <div><label>카드값 반영월</label><input id="cardCancelBillingMonth4760" type="month" required/><div class="hint">취소가 실제 카드값에서 빠지는 달입니다.</div></div>
        <div><label>메모</label><input id="cardCancelMemo4760" type="text" placeholder="예: 부분취소, 반품"/></div>
        <div class="full" id="cardCancelReceivableAdjust4765"></div>
        <div class="full" id="cardCancelHistory4760"></div>
      </div>
      <div class="form-actions"><button class="ghost-btn" type="button" onclick="closeDialog('cardCancelModal4760')">닫기</button><button class="primary-btn" type="submit">취소기록 저장</button></div>
    </form>`;
    document.body.appendChild(dialog);
    document.getElementById('cardCancelDate4760')?.addEventListener('change',()=>{
      const p=purchaseById(document.getElementById('cardCancelPurchaseId4760')?.value||'');const card=p?cardById(p.cardId):null;
      const date=document.getElementById('cardCancelDate4760')?.value||today();
      const month=document.getElementById('cardCancelBillingMonth4760');if(card&&month)month.value=calcBillingMonth(date,card);
    });
    document.getElementById('cardCancelAmount4760')?.addEventListener('input',()=>{const p=purchaseById(document.getElementById('cardCancelPurchaseId4760')?.value||'');if(p)renderReceivablePlan4765(p);});
    document.getElementById('cardCancelForm4760')?.addEventListener('submit',event=>{
      event.preventDefault();
      const purchase=purchaseById(document.getElementById('cardCancelPurchaseId4760')?.value||'');if(!purchase)return;
      const amount=Math.max(0,parseMoney(document.getElementById('cardCancelAmount4760')?.value||0));
      const remaining=cancelRemaining4760(purchase);
      if(amount<=0){alert('취소금액을 입력해주세요.');return;}
      if(amount>remaining+0.5){alert(`남은 취소 가능금액 ${won(remaining)} 이하로 입력해주세요.`);return;}
      const date=document.getElementById('cardCancelDate4760')?.value||today();
      const billingMonth=document.getElementById('cardCancelBillingMonth4760')?.value||calcBillingMonth(date,cardById(purchase.cardId));
      const receivablePlan4765=[];
      const planBox=document.getElementById('cardCancelReceivableAdjust4765');
      if(planBox&&planBox.style.display!=='none'){
        for(const input of planBox.querySelectorAll('[data-recv-reduction-4765]')){
          const debtId=input.getAttribute('data-debt-id-4765')||'';const debt=(state.debts||[]).find(d=>d.id===debtId);if(!debt)continue;
          const max=Math.max(0,remainingReceivable4765(debt));const reduction=Math.max(0,parseMoney(input.value||0));
          if(reduction>max+0.5){alert(`${debt.person||'받을 돈'}의 감소액은 현재 미수금 ${won(max)} 이하로 입력해주세요.`);return;}
          receivablePlan4765.push({debtId,reduction:Math.round(reduction)});
        }
        const planTotal=receivablePlan4765.reduce((sum,row)=>sum+Number(row.reduction||0),0);
        if(planTotal>amount+0.5){alert(`받을 돈 감소 합계 ${won(planTotal)}은 카드 취소금액 ${won(amount)}을 넘을 수 없습니다.`);return;}
      }
      state.cardCancellations4760.push({
        id:uid('ccancel'),purchaseId:purchase.id,cardId:purchase.cardId,date,amount,billingMonth,receivablePlan4765,
        memo:document.getElementById('cardCancelMemo4760')?.value?.trim()||'',paid:false,paidDate:'',paidAccountId:'',createdAt:new Date().toISOString()
      });
      saveState();
      openCardCancel4760(purchase.id);
    });
  }

  function renderCancelHistory4760(purchase){
    const el=document.getElementById('cardCancelHistory4760');if(!el)return;
    const rows=cancellations4760(purchase.id);
    el.innerHTML=rows.length?`<div class="card-cancel-history-4760"><b>등록된 취소내역</b>${rows.map(row=>{const recvAdj=Number(row.receivableAdjustmentTotal4764??(Array.isArray(row.receivablePlan4765)?row.receivablePlan4765.reduce((sum,item)=>sum+Number(item.reduction||0),0):0));return `<div class="card-cancel-history-row-4760"><span>${esc(row.date)} · ${esc(row.billingMonth)} 카드값 반영${recvAdj>0?' · 받을 돈 -'+won(recvAdj):''}${row.memo?' · '+esc(row.memo):''}${row.paid?' · 반영 완료':''}</span><b>-${won(row.amount)}</b><button class="small-btn danger" type="button" onclick='deleteCardCancellation4760(${JSON.stringify(row.id)})'>삭제</button></div>`}).join('')}</div>`:'<div class="hint">아직 등록된 결제취소가 없습니다.</div>';
  }

  window.openCardCancel4760=function(purchaseId){
    ensure4760();ensureCancelModal4760();
    const purchase=purchaseById(purchaseId);if(!purchase){alert('원결제 내역을 찾을 수 없습니다.');return;}
    const card=cardById(purchase.cardId);const remaining=cancelRemaining4760(purchase);const cancelled=cancelledTotal4760(purchase.id);
    document.getElementById('cardCancelPurchaseId4760').value=purchase.id;
    const date=today();document.getElementById('cardCancelDate4760').value=date;
    document.getElementById('cardCancelAmount4760').value=remaining>0?String(remaining):'';
    document.getElementById('cardCancelBillingMonth4760').value=card?calcBillingMonth(date,card):currentMonth();
    document.getElementById('cardCancelMemo4760').value='';
    document.getElementById('cardCancelPreview4760').innerHTML=`<b>${esc(purchase.merchant||'카드 사용')} · ${won(purchase.totalAmount)}</b><br>${esc(card?.name||'카드')} · 지금까지 취소 ${won(cancelled)} · 남은 취소 가능 ${won(remaining)}<br><span class="hint">원결제는 삭제되지 않고 그대로 남습니다. 취소금액은 취소월 예산에 되돌아오고, 선택한 카드값 반영월의 청구액에서 차감됩니다.</span>`;
    renderReceivablePlan4765(purchase);
    renderCancelHistory4760(purchase);
    openDialog('cardCancelModal4760');
  };
  window.deleteCardCancellation4760=function(id){
    const row=cancellationById4760(id);if(!row)return;
    if(!confirm(`결제취소 ${won(row.amount)} 기록을 삭제할까요?\n카드값과 예산도 취소 전 상태로 돌아갑니다.`))return;
    state.cardCancellations4760=state.cardCancellations4760.filter(item=>item.id!==id);
    saveState();
    const purchase=purchaseById(row.purchaseId);if(purchase&&document.getElementById('cardCancelModal4760')?.open)openCardCancel4760(purchase.id);
  };

  // 원결제가 삭제되면 취소기록만 고아로 남지 않도록 삭제를 막습니다.
  if(typeof deletePurchase==='function'){
    const deletePurchaseBefore4760=deletePurchase;
    deletePurchase=function(id){
      if(cancellations4760(id).length){alert('결제취소 기록이 연결되어 있어 원결제를 삭제할 수 없습니다. 결제취소 기록을 먼저 삭제해주세요.');return;}
      return deletePurchaseBefore4760.apply(this,arguments);
    };
  }

  // 원결제 금액을 취소누계보다 작게 수정하지 못하게 보호합니다.
  document.getElementById('purchaseForm')?.addEventListener('submit',event=>{
    const id=document.getElementById('purchaseId')?.value||'';if(!id)return;
    const cancelled=cancelledTotal4760(id);if(cancelled<=0)return;
    const amount=Math.max(0,parseMoney(document.getElementById('purchaseAmount')?.value||0));
    if(amount+0.5<cancelled){event.preventDefault();event.stopImmediatePropagation();alert(`이미 결제취소 ${won(cancelled)}이 등록되어 있어 원결제 금액을 그보다 작게 변경할 수 없습니다.`);}
  },true);

  // 카드값: 취소기록은 선택한 반영월의 마이너스 청구로 추가합니다.
  if(typeof allSchedules==='function'){
    const allSchedulesBefore4760=allSchedules;
    allSchedules=function(){
      const rows=allSchedulesBefore4760();ensure4760();
      const cancels=state.cardCancellations4760.flatMap(cancel=>{
        const purchase=sourcePurchase4760(cancel);const card=purchase?cardById(purchase.cardId):null;if(!purchase||!card||Number(cancel.amount||0)<=0)return [];
        const virtualPurchase={
          id:CANCEL_PREFIX4760+cancel.id,cardCancellation4760:true,cancellationId4760:cancel.id,sourcePurchaseId4760:purchase.id,
          date:cancel.date,cardId:purchase.cardId,merchant:`${purchase.merchant||'카드 사용'} · 결제취소`,totalAmount:-Number(cancel.amount||0),installmentMonths:1,
          majorCategoryId:purchase.majorCategoryId||'',subCategoryId:purchase.subCategoryId||'',majorCategory:purchase.majorCategory||'',subCategory:purchase.subCategory||'',budgetSource:purchase.budgetSource||'personal',memo:cancel.memo||''
        };
        return [{scheduleIndex:0,billingMonth:cancel.billingMonth||calcBillingMonth(cancel.date,card),amount:-Number(cancel.amount||0),paid:Boolean(cancel.paid),paidDate:cancel.paidDate||'',paidAccountId:cancel.paidAccountId||'',purchase:virtualPurchase,card,cardCancellation4760:true,cancellationId4760:cancel.id,sourcePurchaseId4760:purchase.id}];
      });
      return [...rows,...cancels];
    };
  }

  // 카드값 납부 완료/취소 시 결제취소 마이너스 청구도 같은 상태로 맞춥니다.
  document.getElementById('payForm')?.addEventListener('submit',()=>{
    const cardId=document.getElementById('payCardId')?.value||'',bm=document.getElementById('payBillingMonth')?.value||'',date=document.getElementById('payDate')?.value||today(),aid=document.getElementById('payAccount')?.value||'';
    ensure4760();state.cardCancellations4760.forEach(row=>{const purchase=sourcePurchase4760(row);if(purchase?.cardId===cardId&&row.billingMonth===bm&&!row.paid){row.paid=true;row.paidDate=date;row.paidAccountId=aid;}});saveState();
  });
  if(typeof markGroupUnpaid==='function'){
    const markGroupUnpaidBefore4760=markGroupUnpaid;
    markGroupUnpaid=function(cardId,bm){
      const before=(state.cardCancellations4760||[]).filter(row=>sourcePurchase4760(row)?.cardId===cardId&&row.billingMonth===bm).map(row=>({id:row.id,paid:row.paid,paidDate:row.paidDate,paidAccountId:row.paidAccountId}));
      const result=markGroupUnpaidBefore4760.apply(this,arguments);
      ensure4760();state.cardCancellations4760.forEach(row=>{if(sourcePurchase4760(row)?.cardId===cardId&&row.billingMonth===bm){row.paid=false;row.paidDate='';row.paidAccountId='';}});if(before.length)saveState();return result;
    };
  }

  // 카드값 상세에서는 취소를 음수 청구로 명확히 표시합니다.
  if(typeof paymentPurchaseLines340==='function'){
    const paymentPurchaseLinesBefore4760=paymentPurchaseLines340;
    paymentPurchaseLines340=function(rows){
      return (rows||[]).map(row=>{
        if(!row?.cardCancellation4760)return paymentPurchaseLinesBefore4760([row]);
        const status=row.paid?`반영 완료${row.paidDate?' · '+row.paidDate:''}`:'카드값 반영 예정';
        return `<div class="payment-purchase-line-340 card-cancel-line-4760"><span class="payment-purchase-main-340">${esc(row.purchase.date||'')} · ${esc(row.purchase.merchant||'결제취소')} · 취소</span><span class="payment-purchase-amount-340">-${won(Math.abs(Number(row.amount||0)))}</span><span class="payment-purchase-meta-340 statement-line-meta-row-4725"><span>${esc(status)}</span><span class="statement-line-actions-4725"><button type="button" class="small-btn" onclick='openCardCancel4760(${JSON.stringify(row.sourcePurchaseId4760)})'>취소내역 보기</button></span></span></div>`;
      }).join('');
    };
  }

  // 예산: 취소일이 속한 달에 취소금액만큼 소비를 되돌립니다(소득으로 잡지 않음).
  if(typeof personalMonthExpense==='function'){
    const personalMonthExpenseBefore4760=personalMonthExpense;
    personalMonthExpense=function(month){return Number(personalMonthExpenseBefore4760(month)||0)-cancelMonthTotal4760(month,'personal');};
  }
  if(typeof purposeSpent282==='function'){
    const purposeSpentBefore4760=purposeSpent282;
    purposeSpent282=function(fundId,month){return Number(purposeSpentBefore4760(fundId,month)||0)-cancelMonthTotal4760(month,fundId);};
  }
  if(typeof purposeSpent==='function')purposeSpent=function(fundId,month){return typeof purposeSpent282==='function'?purposeSpent282(fundId,month):0;};
  if(typeof actualPurposeSpentMonth389==='function'){
    const actualPurposeSpentBefore4760=actualPurposeSpentMonth389;
    actualPurposeSpentMonth389=function(month){
      const relief=(state.cardCancellations4760||[]).filter(row=>(row.date||'').slice(0,7)===month&&cancelBudgetSource4760(row)!=='personal').reduce((sum,row)=>sum+Number(row.amount||0),0);
      return Number(actualPurposeSpentBefore4760(month)||0)-relief;
    };
  }

  // 예산 상세에는 결제취소 환원내역을 별도 줄로 표시합니다.
  if(typeof budgetUsageRows412==='function'){
    const budgetUsageRowsBefore4760=budgetUsageRows412;
    budgetUsageRows412=function(month,type){
      const base=budgetUsageRowsBefore4760(month,type)||[];
      const credits=(state.cardCancellations4760||[]).filter(cancel=>{
        if((cancel.date||'').slice(0,7)!==month)return false;
        const source=cancelBudgetSource4760(cancel);
        if(type==='personal')return source==='personal';
        if(type==='purpose')return source!=='personal'&&typeof purposeFundById==='function'&&Boolean(purposeFundById(source));
        return false;
      }).map(cancel=>{
        const purchase=sourcePurchase4760(cancel);const card=purchase?cardById(purchase.cardId):null;
        return {kind:'cardCancellation4760',id:CANCEL_PREFIX4760+cancel.id,date:cancel.date,title:`${purchase?.merchant||'카드 사용'} · 결제취소`,amount:Number(cancel.amount||0),budgetImpact412:-Number(cancel.amount||0),sourceId:purchase?.cardId||'',sourceName:card?.name||'카드',sourceColor:safeColor(card?.color,'#6b7280'),majorId:purchase?.majorCategoryId||'',subId:purchase?.subCategoryId||'',major:purchase?.majorCategory||'',sub:purchase?.subCategory||'',memo:`원결제는 유지 · ${cancel.billingMonth} 카드값에서 ${won(cancel.amount)} 차감`,raw:{budgetSource:purchase?.budgetSource||'personal',statementDiscountBudgetCredit4726:true,cardCancellationBudgetCredit4760:true,purchaseId:purchase?.id||'',cancellationId4760:cancel.id}};
      });
      return [...base,...credits].sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
    };
  }

  // 카드사용 목록/All 목록에 결제취소 버튼과 취소누계를 표시합니다.
  if(typeof purchaseTableHtml==='function'){
    const purchaseTableHtmlBefore4760=purchaseTableHtml;
    purchaseTableHtml=function(list){
      const decorated=(list||[]).map(p=>{
        const total=cancelledTotal4760(p.id);if(total<=0)return p;
        const remain=Math.max(0,Number(p.totalAmount||0)-total);
        return {...p,memo:[p.memo||'',`결제취소 ${won(total)}${remain>0?` · 남은 승인 ${won(remain)}`:' · 전액취소'}`].filter(Boolean).join(' · ')};
      });
      let html=purchaseTableHtmlBefore4760(decorated);
      (list||[]).forEach(p=>{
        const needle=`<button type="button" class="small-btn danger" onclick="deletePurchase('${p.id}')">삭제</button>`;
        if(html.includes(needle))html=html.replace(needle,`<button type="button" class="small-btn" onclick="openCardCancel4760('${p.id}')">결제취소</button> ${needle}`);
      });
      return html;
    };
  }
  if(typeof allTableHtml310==='function'){
    const allTableHtmlBefore4760=allTableHtml310;
    allTableHtml310=function(rows,options={}){
      let html=allTableHtmlBefore4760(rows,options);
      if(options?.compact)return html;
      (rows||[]).filter(row=>row.kind==='card'&&purchaseById(row.id)).forEach(row=>{
        const needle=`<button type="button" class="small-btn danger" onclick="event.stopPropagation();deletePurchase('${row.id}')">삭제</button>`;
        if(html.includes(needle))html=html.replace(needle,`<button type="button" class="small-btn" onclick="event.stopPropagation();openCardCancel4760('${row.id}')">결제취소</button> ${needle}`);
      });
      return html;
    };
    monthlySpendingTableHtml275=allTableHtml310;
  }

  // 상세 편집에서 가상 취소 ID가 들어오는 경우 원결제 취소창을 엽니다.
  if(typeof openDetailEditor277==='function'){
    const openDetailEditorBefore4760=openDetailEditor277;
    openDetailEditor277=function(kind,id){
      if(kind==='purchase'&&String(id||'').startsWith(CANCEL_PREFIX4760)){
        const cancel=cancellationById4760(String(id).slice(CANCEL_PREFIX4760.length));if(cancel)return openCardCancel4760(cancel.purchaseId);
      }
      return openDetailEditorBefore4760.apply(this,arguments);
    };
  }

  function forceVersion4760(){
    const title=`가계부 ${VERSION4760}차`;if(document.title!==title)document.title=title;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4760}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){const badge=box.querySelector('.badge');if(badge)badge.textContent=`현재 버전 ${VERSION4760}차`;const p=box.querySelector('p');if(p)p.innerHTML=p.innerHTML.replace(/가계부\s*\d+\.\d+차/g,`가계부 ${VERSION4760}차`);}
  }
  forceVersion4760();
  try{renderDebts();renderPurchases();renderPayments();renderBudget();renderTop();}catch(error){console.warn('47.61 초기 화면 갱신 일부 실패',error)}
  window.addEventListener('pageshow',()=>{forceVersion4760();ensureCancelModal4760()});
  window.addEventListener('load',()=>setTimeout(()=>{forceVersion4760();ensureCancelModal4760()},0));
})();
;

/* ---- [185] v4760-followup-consistency-script ---- */
(()=>{
  'use strict';
  // 결제완료 취소는 원 카드승인과 결제취소(마이너스 청구)를 한 번에 되돌립니다.
  if(typeof markGroupUnpaid==='function'){
    markGroupUnpaid=function(cardId,bm){
      if(!confirm('해당 카드의 이달 카드값을 모두 결제 예정으로 되돌릴까요? 통장 잔액도 다시 복원됩니다.'))return;
      (state.purchases||[]).forEach(p=>{if(p.cardId===cardId)(p.schedules||[]).forEach(s=>{if(s.billingMonth===bm){s.paid=false;s.paidDate='';s.paidAccountId='';}})});
      (state.cardCancellations4760||[]).forEach(row=>{const p=purchaseById(row.purchaseId);if(p?.cardId===cardId&&row.billingMonth===bm){row.paid=false;row.paidDate='';row.paidAccountId='';}});
      saveState();
    };
  }

  // All의 원결제 행에도 취소 누계/전액취소 상태를 남겨 원결제가 삭제된 것처럼 보이지 않게 합니다.
  if(typeof allMonthlyRows310==='function'){
    const allMonthlyRowsBefore4760b=allMonthlyRows310;
    allMonthlyRows310=function(month){
      return (allMonthlyRowsBefore4760b(month)||[]).map(row=>{
        if(row.kind!=='card')return row;
        const p=purchaseById(row.id);if(!p)return row;
        const rows=(state.cardCancellations4760||[]).filter(c=>c.purchaseId===p.id);
        const total=rows.reduce((s,c)=>s+Math.max(0,Number(c.amount||0)),0);if(total<=0)return row;
        const remain=Math.max(0,Number(p.totalAmount||0)-total);
        const note=`결제취소 ${won(total)}${remain>0?` · 남은 승인 ${won(remain)}`:' · 전액취소'}`;
        return {...row,memo:[row.memo||'',note].filter(Boolean).join(' · '),cardCancellationSummary4760:note};
      });
    };
    allMonthlySpendingRows275=allMonthlyRows310;
  }
})();
;

/* ---- [186] v4762-receipt-undo-script ---- */
(()=>{
  'use strict';
  const VERSION4762='52';

  window.undoDebtReceipt4762=function(debtId){
    const debt=(state.debts||[]).find(row=>row.id===debtId);
    if(!debt||debt.type!=='receivable')return;
    const payments=[...(debt.payments||[])].sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.id||'').localeCompare(String(b.id||'')));
    const payment=payments.at(-1);
    if(!payment){alert('취소할 입금 처리내역이 없습니다.');return;}
    const accountName=typeof giftCardByVirtualAccount4753==='function'&&giftCardByVirtualAccount4753(payment.accountId)
      ? giftCardByVirtualAccount4753(payment.accountId)?.name||'상품권'
      : (typeof accountById==='function'?accountById(payment.accountId)?.name:'')||'반영 수단';
    if(!confirm(`최근 받은 돈 ${won(Number(payment.amount||0))} (${accountName}) 처리를 취소하고 다시 받을 돈으로 되돌릴까요?`))return;

    // 연결된 통장/상품권 정산 cashflow를 제거하면 잔액 계산도 즉시 원복됩니다.
    state.cashflows=(state.cashflows||[]).filter(flow=>!(flow.debtId===debt.id&&flow.debtPaymentId===payment.id)&&flow.debtOverpaymentSourcePaymentId496!==payment.id);
    debt.payments=(debt.payments||[]).filter(row=>row.id!==payment.id);

    // 목적자금 자동 받을 돈과 연결된 실제 수령 내역도 함께 원복합니다.
    if(Array.isArray(state.purposeFundingReceipts)){
      const receiptIds=new Set(state.purposeFundingReceipts
        .filter(row=>row.sourceDebtPaymentId425===payment.id)
        .map(row=>row.id));
      state.purposeFundingReceipts=state.purposeFundingReceipts.filter(row=>row.sourceDebtPaymentId425!==payment.id);
      if(receiptIds.size)state.cashflows=(state.cashflows||[]).filter(flow=>!receiptIds.has(flow.purposeReceiptId));
    }
    if(typeof debtRemaining==='function'&&debtRemaining(debt)>0){
      debt.closedReason='';
      debt.closedDate='';
      const status=document.getElementById('debtStatusFilter');
      if(status&&status.value==='done')status.value='open';
    }
    saveState();
  };

  // 어떤 과거 렌더러가 최종 실행되더라도 버튼이 빠지지 않게 최종 렌더 결과도 검증합니다.
  function ensureReceiptUndoButtons4762(){
    const list=document.getElementById('debtList');if(!list)return;
    const type=document.getElementById('debtTypeFilter')?.value||'';
    const status=document.getElementById('debtStatusFilter')?.value||'';
    const debts=(state.debts||[]).filter(d=>(!type||d.type===type)&&(!status||(status==='open'?debtRemaining(d)>0:debtRemaining(d)===0)))
      .sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999'));
    const rows=[...list.children].filter(el=>el.classList?.contains('card-box')||el.classList?.contains('compact-row-312'));
    rows.forEach((row,index)=>{
      const debt=debts[index];
      if(!debt||debt.type!=='receivable'||!(debt.payments||[]).length)return;
      const actions=row.querySelector('.actions,.compact-row-actions-312');
      if(!actions||actions.querySelector('.debt-receipt-undo-4762'))return;
      const button=document.createElement('button');
      button.type='button';button.className='small-btn debt-receipt-undo-4762';button.textContent='받음 취소';
      button.onclick=event=>{event.preventDefault();event.stopPropagation();undoDebtReceipt4762(debt.id)};
      const edit=[...actions.querySelectorAll('button')].find(btn=>btn.textContent.trim()==='수정');
      if(edit)actions.insertBefore(button,edit);else actions.prepend(button);
    });
  }

  if(typeof renderDebts==='function'){
    const before4762=renderDebts;
    renderDebts=function(){
      const result=before4762.apply(this,arguments);
      ensureReceiptUndoButtons4762();
      return result;
    };
  }
  const debtList4762=document.getElementById('debtList');
  if(debtList4762)new MutationObserver(()=>ensureReceiptUndoButtons4762()).observe(debtList4762,{childList:true,subtree:true});

  function forceVersion4762(){
    document.title='가계부 52차';
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent='52차');
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){const badge=box.querySelector('.badge');if(badge)badge.textContent='현재 버전 52차';}
  }
  forceVersion4762();
  try{renderDebts();ensureReceiptUndoButtons4762();}catch(error){console.warn('47.67 받을 돈 받음 취소 초기화 오류',error)}
  window.addEventListener('pageshow',()=>{forceVersion4762();try{ensureReceiptUndoButtons4762()}catch(_){}});
  [0,300,1200,3000].forEach(delay=>setTimeout(()=>{forceVersion4762();try{ensureReceiptUndoButtons4762()}catch(_){}},delay));
})();
;

/* ---- [187] v4764-card-cancel-linked-receivable-script ---- */
(()=>{
  'use strict';
  const VERSION4764='52';

  function linkedDebts4764(purchase){
    if(!purchase)return [];
    const order=[];
    if(Array.isArray(purchase.reimbursementDebtIds4723)){
      purchase.reimbursementDebtIds4723.filter(Boolean).forEach(id=>{if(!order.includes(id))order.push(id)});
    }
    if(purchase.reimbursementDebtId&&!order.includes(purchase.reimbursementDebtId))order.unshift(purchase.reimbursementDebtId);
    const orderMap=new Map(order.map((id,index)=>[id,index]));
    const ids=new Set(order);
    return (state.debts||[]).filter(debt=>
      ids.has(debt.id)||(debt.autoCardReceivable===true&&debt.sourcePurchaseId===purchase.id)
    ).sort((a,b)=>(orderMap.has(a.id)?orderMap.get(a.id):999999)-(orderMap.has(b.id)?orderMap.get(b.id):999999));
  }

  function processed4764(debt){
    return (debt?.payments||[]).reduce((sum,row)=>sum+Math.max(0,Number(row?.amount||0)),0)+Math.max(0,Number(debt?.waivedAmount||0));
  }

  function remainingDebt4764(debt){
    return Math.max(0,Number(debt?.amount||0)-processed4764(debt));
  }

  function syncPurchaseDebtMeta4764(purchase){
    if(!purchase)return;
    const debts=linkedDebts4764(purchase);
    if(!debts.length){
      purchase.reimbursementEnabled=false;
      purchase.reimbursementPerson='';
      purchase.reimbursementAmount=0;
      purchase.reimbursementDueDate='';
      purchase.reimbursementDebtId='';
      purchase.reimbursementDebtIds4723=[];
      purchase.reimbursements4723=[];
      purchase.reimbursementTotalAmount4723=0;
      return;
    }
    const first=debts[0];
    purchase.reimbursementEnabled=true;
    purchase.reimbursementPerson=first.person||'';
    purchase.reimbursementAmount=Number(first.amount||0);
    purchase.reimbursementDueDate=first.dueDate||'';
    purchase.reimbursementDebtId=first.id;
    purchase.reimbursementDebtIds4723=debts.map(d=>d.id);
    purchase.reimbursements4723=debts.map(d=>({
      debtId:d.id,person:d.person||'',amount:Number(d.amount||0),dueDate:d.dueDate||'',waivedAmount:Number(d.waivedAmount||0)
    }));
    purchase.reimbursementTotalAmount4723=debts.reduce((sum,d)=>sum+Number(d.amount||0),0);
  }

  function allocate4764(debts,target){
    const rows=debts.map(debt=>({debt,outstanding:remainingDebt4764(debt),amount:0})).filter(r=>r.outstanding>0);
    const total=rows.reduce((sum,r)=>sum+r.outstanding,0);
    let need=Math.min(Math.max(0,Math.round(target)),Math.round(total));
    if(!need||!total)return rows;
    let assigned=0;
    rows.forEach((row,index)=>{
      if(index===rows.length-1)return;
      const share=Math.min(row.outstanding,Math.floor(need*row.outstanding/total));
      row.amount=share;assigned+=share;
    });
    let left=need-assigned;
    for(const row of rows){
      if(left<=0)break;
      const room=Math.max(0,row.outstanding-row.amount);
      const add=Math.min(room,left);
      row.amount+=add;left-=add;
    }
    return rows;
  }

  function applyReceivableCancel4764(cancel,priorCancelled=0){
    if(!cancel||cancel.receivableSynced4764===true)return false;
    const purchase=typeof purchaseById==='function'?purchaseById(cancel.purchaseId):null;
    if(!purchase){cancel.receivableSynced4764=true;cancel.receivableAdjustments4764=[];return true;}
    const debts=linkedDebts4764(purchase);
    const totalOutstanding=debts.reduce((sum,debt)=>sum+remainingDebt4764(debt),0);
    const purchaseTotal=Math.max(0,Number(purchase.totalAmount||0));
    const cancelAmount=Math.max(0,Number(cancel.amount||0));
    const fullCancel=purchaseTotal>0&&(priorCancelled+cancelAmount>=purchaseTotal-0.5);
    const target=fullCancel?totalOutstanding:Math.min(totalOutstanding,cancelAmount);
    const manualPlan=Array.isArray(cancel.receivablePlan4765);
    const allocations=manualPlan
      ?cancel.receivablePlan4765.map(plan=>{const debt=debts.find(item=>item.id===plan.debtId);return debt?{debt,amount:Math.min(remainingDebt4764(debt),Math.max(0,Number(plan.reduction||0)))}:null}).filter(Boolean)
      :allocate4764(debts,target);
    const adjustments=[];

    allocations.forEach(({debt,amount})=>{
      const reduction=Math.min(remainingDebt4764(debt),Math.max(0,Number(amount||0)));
      if(reduction<=0)return;
      const beforeAmount=Number(debt.amount||0);
      const processed=processed4764(debt);
      const afterAmount=Math.max(processed,beforeAmount-reduction);
      if(afterAmount<=0.5&&processed<=0){
        adjustments.push({debtId:debt.id,reduction,deleted:true,debtSnapshot:JSON.parse(JSON.stringify(debt))});
        state.debts=(state.debts||[]).filter(item=>item.id!==debt.id);
      }else{
        adjustments.push({debtId:debt.id,reduction,deleted:false});
        debt.amount=afterAmount;
        debt.originalAmount=Math.max(Number(debt.originalAmount||0),beforeAmount);
      }
    });

    cancel.receivableSynced4764=true;
    cancel.receivableAdjustments4764=adjustments;
    cancel.receivableAdjustmentTotal4764=adjustments.reduce((sum,row)=>sum+Number(row.reduction||0),0);
    syncPurchaseDebtMeta4764(purchase);
    return true;
  }

  function reconcile4764(){
    if(!Array.isArray(state.cardCancellations4760))return false;
    let changed=false;
    const groups=new Map();
    state.cardCancellations4760.forEach(row=>{
      const key=row.purchaseId||'';if(!key)return;
      if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row);
    });
    groups.forEach(rows=>{
      rows.sort((a,b)=>String(a.createdAt||a.date||'').localeCompare(String(b.createdAt||b.date||''))||String(a.id||'').localeCompare(String(b.id||'')));
      let prior=0;
      rows.forEach(row=>{
        if(row.receivableSynced4764!==true){if(applyReceivableCancel4764(row,prior))changed=true;}
        prior+=Math.max(0,Number(row.amount||0));
      });
    });
    return changed;
  }

  function restoreReceivableCancel4764(cancel){
    if(!cancel)return;
    const purchase=typeof purchaseById==='function'?purchaseById(cancel.purchaseId):null;
    const adjustments=Array.isArray(cancel.receivableAdjustments4764)?cancel.receivableAdjustments4764:[];
    [...adjustments].reverse().forEach(adj=>{
      if(adj.deleted&&adj.debtSnapshot){
        if(!(state.debts||[]).some(d=>d.id===adj.debtId))state.debts=[...(state.debts||[]),JSON.parse(JSON.stringify(adj.debtSnapshot))];
        return;
      }
      const debt=(state.debts||[]).find(d=>d.id===adj.debtId);
      if(debt){
        debt.amount=Math.max(processed4764(debt),Number(debt.amount||0)+Math.max(0,Number(adj.reduction||0)));
        debt.originalAmount=Math.max(Number(debt.originalAmount||0),Number(debt.amount||0));
      }
    });
    if(purchase)syncPurchaseDebtMeta4764(purchase);
  }

  // 새 취소 저장 시 기존 47.60 saveState 호출 전에/동시에 연결 받을 돈도 맞춥니다.
  if(typeof saveState==='function'){
    const saveBefore4764=saveState;
    saveState=function(){
      try{reconcile4764()}catch(error){console.warn('47.67 카드취소 받을 돈 동기화 실패',error)}
      return saveBefore4764.apply(this,arguments);
    };
  }

  function resetPurchaseCancelAdjustments4764(purchaseId){
    const rows=(state.cardCancellations4760||[]).filter(item=>item.purchaseId===purchaseId)
      .sort((a,b)=>String(b.createdAt||b.date||'').localeCompare(String(a.createdAt||a.date||''))||String(b.id||'').localeCompare(String(a.id||'')));
    rows.forEach(row=>{
      if(row.receivableSynced4764===true)restoreReceivableCancel4764(row);
      delete row.receivableSynced4764;
      delete row.receivableAdjustments4764;
      delete row.receivableAdjustmentTotal4764;
    });
  }

  window.resetPurchaseCancelAdjustments4764=resetPurchaseCancelAdjustments4764;
  window.reconcileCardCancelReceivables4764=reconcile4764;

  // 취소기록 삭제 시 해당 원결제의 모든 받을 돈 조정을 되감은 뒤 남은 취소기록만 처음부터 다시 계산합니다.
  if(typeof window.deleteCardCancellation4760==='function'){
    window.deleteCardCancellation4760=function(id){
      const row=(state.cardCancellations4760||[]).find(item=>item.id===id);if(!row)return;
      if(!confirm(`결제취소 ${won(row.amount)} 기록을 삭제할까요?\n카드값·예산·연결된 받을 돈도 취소 전 상태로 돌아갑니다.`))return;
      const purchaseId=row.purchaseId||'';
      resetPurchaseCancelAdjustments4764(purchaseId);
      state.cardCancellations4760=state.cardCancellations4760.filter(item=>item.id!==id);
      reconcile4764();
      saveState();
      const purchase=typeof purchaseById==='function'?purchaseById(purchaseId):null;
      if(purchase&&document.getElementById('cardCancelModal4760')?.open&&typeof openCardCancel4760==='function')openCardCancel4760(purchase.id);
    };
  }

  // 취소창에 받을 돈도 함께 조정된다는 안내를 보여줍니다.
  if(typeof window.openCardCancel4760==='function'){
    const openBefore4764=window.openCardCancel4760;
    window.openCardCancel4760=function(purchaseId){
      const result=openBefore4764.apply(this,arguments);
      const purchase=typeof purchaseById==='function'?purchaseById(purchaseId):null;
      const debts=linkedDebts4764(purchase);
      const remaining=debts.reduce((sum,debt)=>sum+remainingDebt4764(debt),0);
      const preview=document.getElementById('cardCancelPreview4760');
      if(preview&&remaining>0&&!preview.querySelector('.linked-receivable-note-4764')){
        const note=document.createElement('div');
        note.className='hint linked-receivable-note-4764';
        note.style.marginTop='5px';
        note.textContent=`이 결제에 연결된 받을 돈 미수금 ${won(remaining)}이 있습니다. 아래에서 이번 취소로 얼마를 줄일지 직접 정할 수 있습니다.`;
        preview.appendChild(note);
      }
      return result;
    };
  }

  function forceVersion4764(){
    document.title=`가계부 ${VERSION4764}차`;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4764}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){const badge=box.querySelector('.badge');if(badge)badge.textContent=`현재 버전 ${VERSION4764}차`;}
  }

  const migrated=reconcile4764();
  if(migrated&&typeof saveState==='function')saveState();
  forceVersion4764();
  window.addEventListener('pageshow',forceVersion4764);
  [0,300,1200].forEach(ms=>setTimeout(forceVersion4764,ms));
})();
;

/* ---- [188] v4766-table-purpose-skip-script ---- */
(()=>{
  'use strict';
  const VERSION4766='52';

  // 목적자금 월 제외 기능은 기존 47.30 안전처리 로직을 그대로 사용하되,
  // 삭제 메뉴 안에 숨기지 않고 월별 실제충전 영역에 바로 노출합니다.
  if(typeof purposeReceiptHtml290==='function'){
    const beforePurposeReceipt4766=purposeReceiptHtml290;
    purposeReceiptHtml290=function(fund,month){
      const html=beforePurposeReceipt4766(fund,month);
      if(!fund||!month||typeof html!=='string')return html;
      if(html.includes('purpose-excluded-4730')||html.includes('data-purpose-month-skip4766'))return html;
      const marker='</div><div class="purpose-receipt-summary-290"';
      const at=html.indexOf(marker);
      if(at<0)return html;
      const button=`<button type="button" class="small-btn purpose-month-skip-4766" data-purpose-month-skip4766="1" title="${esc(month)}에만 이 목적자금을 받지 않고 사용하지 않습니다." onclick='event.preventDefault();event.stopPropagation();if(window.excludePurposeMonth4730)window.excludePurposeMonth4730(${JSON.stringify(fund.id)},${JSON.stringify(month)})'>이번 달 건너뛰기</button>`;
      return html.slice(0,at)+button+html.slice(at);
    };
  }

  function forceVersion4766(){
    const target=`가계부 ${VERSION4766}차`;
    if(document.title!==target)document.title=target;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4766}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){const b=box.querySelector('.badge');if(b)b.textContent=`현재 버전 ${VERSION4766}차`;}
  }
  forceVersion4766();
  try{renderBudget();renderPurchases();}catch(error){console.warn('47.67 UI 초기 렌더 오류',error)}
  window.addEventListener('pageshow',()=>{forceVersion4766();});
  [300,1200,3000].forEach(delay=>setTimeout(forceVersion4766,delay));
})();
;

/* ---- [189] v4768-final-card-cancel-budget-lock ---- */
(()=>{
  'use strict';
  const VERSION4768='52';

  function hasCardCancel4768(purchase){
    if(!purchase?.id)return false;
    return Array.isArray(state.cardCancellations4760) && state.cardCancellations4760.some(row=>row?.purchaseId===purchase.id);
  }

  // 47.67의 잠금 함수보다 뒤에서 47.23 다중 받을 돈 함수가 다시 덮어쓴 문제를 최종 위치에서 바로잡습니다.
  if(typeof cardReimbursementPromised465==='function'){
    const fallbackPromised4768=cardReimbursementPromised465;
    cardReimbursementPromised465=function(purchase){
      if(purchase && hasCardCancel4768(purchase) && Number.isFinite(Number(purchase.cardCancelBudgetBasis4767))){
        return Math.max(0,Number(purchase.cardCancelBudgetBasis4767));
      }
      return fallbackPromised4768.apply(this,arguments);
    };
  }

  // 기존 카드취소 데이터 중 예산 기준값이 아직 없다면 취소 전 받을 돈 기준을 복구해 저장합니다.
  function cancelReduction4768(row){
    if(Array.isArray(row?.receivablePlan4765))return row.receivablePlan4765.reduce((sum,item)=>sum+Math.max(0,Number(item?.reduction||0)),0);
    if(Array.isArray(row?.receivableAdjustments4764))return row.receivableAdjustments4764.reduce((sum,item)=>sum+Math.max(0,Number(item?.reduction||0)),0);
    return Math.max(0,Number(row?.receivableAdjustmentTotal4764||0));
  }
  function currentPromised4768(purchase){
    const ids=[];
    if(Array.isArray(purchase?.reimbursementDebtIds4723))purchase.reimbursementDebtIds4723.forEach(id=>{if(id&&!ids.includes(id))ids.push(id)});
    if(purchase?.reimbursementDebtId&&!ids.includes(purchase.reimbursementDebtId))ids.unshift(purchase.reimbursementDebtId);
    const debts=(state.debts||[]).filter(d=>ids.includes(d.id)||(d.autoCardReceivable===true&&d.sourcePurchaseId===purchase?.id));
    if(debts.length)return debts.reduce((sum,d)=>sum+Math.max(0,Number(d.amount||0)-Number(d.waivedAmount||0)),0);
    if(Array.isArray(purchase?.reimbursements4723)&&purchase.reimbursements4723.length){
      return purchase.reimbursements4723.reduce((sum,item)=>sum+Math.max(0,Number(item.amount||0)-Number(item.waivedAmount||0)),0);
    }
    return purchase?.reimbursementEnabled?Math.max(0,Number(purchase.reimbursementAmount||0)):0;
  }
  let migrated4768=false;
  (state.purchases||[]).forEach(purchase=>{
    const cancels=(state.cardCancellations4760||[]).filter(row=>row?.purchaseId===purchase?.id);
    if(!cancels.length)return;
    if(Number.isFinite(Number(purchase.cardCancelBudgetBasis4767)))return;
    const reduced=cancels.reduce((sum,row)=>sum+cancelReduction4768(row),0);
    purchase.cardCancelBudgetBasis4767=Math.max(0,currentPromised4768(purchase)+reduced);
    migrated4768=true;
  });

  function refreshBudget4768(){
    try{
      // saveState의 기존 마감후변동 동기화가 현재의 올바른 예산 계산으로 pending 기록을 제거/재계산합니다.
      if(typeof saveState==='function')saveState();
    }catch(error){console.warn('47.72 마감 후 변동 재계산 실패',error)}
    try{if(typeof renderBudgetRolloverReminder401==='function')renderBudgetRolloverReminder401();}catch(_){ }
    try{if(typeof renderBudget==='function')renderBudget();}catch(_){ }
  }

  function forceVersion4768(){
    const target=`가계부 ${VERSION4768}차`;
    if(document.title!==target)document.title=target;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4768}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){const b=box.querySelector('.badge');if(b)b.textContent=`현재 버전 ${VERSION4768}차`;}
  }

  forceVersion4768();
  refreshBudget4768();
  window.addEventListener('pageshow',()=>{forceVersion4768();setTimeout(refreshBudget4768,0);});
  [300,1200].forEach(delay=>setTimeout(()=>{forceVersion4768();if(delay===300)refreshBudget4768();},delay));
})();
;

/* ---- [190] v4769-card-cancel-budget-hard-lock ---- */
(()=>{
  'use strict';
  const VERSION4769='52';

  function cancelRows4769(purchase){
    if(!purchase?.id||!Array.isArray(state.cardCancellations4760))return [];
    return state.cardCancellations4760.filter(row=>row?.purchaseId===purchase.id);
  }
  function hasLockedBasis4769(purchase){
    return cancelRows4769(purchase).length>0&&Number.isFinite(Number(purchase?.cardCancelBudgetBasis4767));
  }

  // 핵심 수정:
  // 기존 cardBudgetSpend368은 reimbursementEnabled=false이고 연결 debt가 사라지면
  // cardReimbursementPromised465를 호출하기도 전에 원결제 전액을 예산지출로 반환했습니다.
  // 카드취소가 연결된 원결제는 그 조기 return보다 먼저 취소 직전 기준값을 사용합니다.
  if(typeof cardBudgetSpend368==='function'){
    const cardBudgetSpendBefore4769=cardBudgetSpend368;
    cardBudgetSpend368=function(purchase){
      if(!hasLockedBasis4769(purchase))return cardBudgetSpendBefore4769.apply(this,arguments);
      const total=Math.max(0,Number(purchase?.totalAmount||0));
      const promised=Math.max(0,Number(purchase.cardCancelBudgetBasis4767||0));
      if(total===promised)return 0;
      const mode=typeof reimbursementDifferenceMode465==='function'
        ?reimbursementDifferenceMode465(purchase,total,promised)
        :(promised<total?'include':'exclude');
      if(mode==='exclude')return 0;
      if(mode==='include')return total-promised;
      return Math.max(0,total-promised);
    };
  }

  // 혹시 취소기준이 없는 기존 자료는 현재 연결 받을 돈 + 취소로 줄인 금액을 이용해 복구합니다.
  function cancelReduction4769(row){
    if(Array.isArray(row?.receivablePlan4765))return row.receivablePlan4765.reduce((sum,item)=>sum+Math.max(0,Number(item?.reduction||0)),0);
    if(Array.isArray(row?.receivableAdjustments4764))return row.receivableAdjustments4764.reduce((sum,item)=>sum+Math.max(0,Number(item?.reduction||0)),0);
    return Math.max(0,Number(row?.receivableAdjustmentTotal4764||0));
  }
  function livePromised4769(purchase){
    const debts=(state.debts||[]).filter(d=>
      (d.autoCardReceivable===true&&d.sourcePurchaseId===purchase?.id)||
      (Array.isArray(purchase?.reimbursementDebtIds4723)&&purchase.reimbursementDebtIds4723.includes(d.id))||
      (purchase?.reimbursementDebtId&&purchase.reimbursementDebtId===d.id)
    );
    if(debts.length)return debts.reduce((sum,d)=>sum+Math.max(0,Number(d.amount||0)-Number(d.waivedAmount||0)),0);
    if(Array.isArray(purchase?.reimbursements4723)&&purchase.reimbursements4723.length){
      return purchase.reimbursements4723.reduce((sum,item)=>sum+Math.max(0,Number(item?.amount||0)-Number(item?.waivedAmount||0)),0);
    }
    return purchase?.reimbursementEnabled?Math.max(0,Number(purchase.reimbursementAmount||0)):0;
  }

  let migrated4769=false;
  (state.purchases||[]).forEach(purchase=>{
    const cancels=cancelRows4769(purchase);
    if(!cancels.length||Number.isFinite(Number(purchase?.cardCancelBudgetBasis4767)))return;
    const reduction=cancels.reduce((sum,row)=>sum+cancelReduction4769(row),0);
    purchase.cardCancelBudgetBasis4767=Math.max(0,livePromised4769(purchase)+reduction);
    migrated4769=true;
  });

  function forceVersion4769(){
    const title=`가계부 ${VERSION4769}차`;
    if(document.title!==title)document.title=title;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4769}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){const badge=box.querySelector('.badge');if(badge)badge.textContent=`현재 버전 ${VERSION4769}차`;}
  }

  function cleanupWrongPostClose4769(){
    try{
      // saveState 래퍼가 모든 마감월의 현재 remainingBudget을 다시 계산합니다.
      if(typeof saveState==='function')saveState();
    }catch(error){console.warn('47.72 마감 후 예산변동 정리 실패',error)}

    // 47.33 계열 pending 레코드가 과거 계산값으로 남아 있어도 현재 계산상 차이가 0이면 직접 제거합니다.
    try{
      if(Array.isArray(state.budgetPostCloseAdjustments4731)&&state.monthlyBudgetRolloverDecisions401&&typeof budgetMetrics27==='function'){
        const resolvedByMonth=new Map();
        state.budgetPostCloseAdjustments4731.forEach(row=>{
          if(!row||row.status==='pending'||row.status==='cancelled')return;
          resolvedByMonth.set(row.sourceMonth,(resolvedByMonth.get(row.sourceMonth)||0)+Number(row.amount||0));
        });
        const before=state.budgetPostCloseAdjustments4731.length;
        state.budgetPostCloseAdjustments4731=state.budgetPostCloseAdjustments4731.filter(row=>{
          if(!row||row.status!=='pending')return true;
          const decision=state.monthlyBudgetRolloverDecisions401?.[row.sourceMonth];
          if(!decision)return true;
          const ending=Number(budgetMetrics27(row.sourceMonth)?.remainingBudget||0);
          const baseline=Number(decision.amount||0);
          const resolved=Number(resolvedByMonth.get(row.sourceMonth)||0);
          const desired=ending-baseline-resolved;
          return Math.abs(desired)>=0.5;
        });
        if(state.budgetPostCloseAdjustments4731.length!==before){
          try{if(typeof saveState==='function')saveState();}catch(_){ }
        }
      }
    }catch(error){console.warn('47.72 stale pending 직접정리 실패',error)}

    try{if(typeof renderBudgetRolloverReminder401==='function')renderBudgetRolloverReminder401();}catch(_){ }
    try{if(typeof renderBudget==='function')renderBudget();}catch(_){ }
    try{if(typeof renderPurchases==='function')renderPurchases();}catch(_){ }
  }

  forceVersion4769();
  cleanupWrongPostClose4769();
  window.addEventListener('pageshow',()=>{forceVersion4769();setTimeout(cleanupWrongPostClose4769,0);});
  [300,1200,3000].forEach(delay=>setTimeout(forceVersion4769,delay));
})();
;

/* ---- [191] v4770-card-cancel-budget-impact-lock ---- */
(()=>{
  'use strict';
  const VERSION4770='52';
  let repairing4770=false;

  function cancelRows4770(purchase){
    if(!purchase?.id||!Array.isArray(state.cardCancellations4760))return [];
    return state.cardCancellations4760.filter(row=>row?.purchaseId===purchase.id);
  }
  function cancelReduction4770(row){
    if(Array.isArray(row?.receivablePlan4765)){
      return row.receivablePlan4765.reduce((sum,item)=>sum+Math.max(0,Number(item?.reduction||0)),0);
    }
    if(Array.isArray(row?.receivableAdjustments4764)){
      return row.receivableAdjustments4764.reduce((sum,item)=>sum+Math.max(0,Number(item?.reduction||0)),0);
    }
    return Math.max(0,Number(row?.receivableAdjustmentTotal4764||0));
  }
  function livePromised4770(purchase){
    const debts=(state.debts||[]).filter(d=>
      (d?.autoCardReceivable===true&&d?.sourcePurchaseId===purchase?.id)||
      (Array.isArray(purchase?.reimbursementDebtIds4723)&&purchase.reimbursementDebtIds4723.includes(d?.id))||
      (purchase?.reimbursementDebtId&&purchase.reimbursementDebtId===d?.id)
    );
    if(debts.length){
      return debts.reduce((sum,d)=>sum+Math.max(0,Number(d?.amount||0)-Number(d?.waivedAmount||0)),0);
    }
    if(Array.isArray(purchase?.reimbursements4723)&&purchase.reimbursements4723.length){
      return purchase.reimbursements4723.reduce((sum,item)=>sum+Math.max(0,Number(item?.amount||0)-Number(item?.waivedAmount||0)),0);
    }
    return purchase?.reimbursementEnabled?Math.max(0,Number(purchase?.reimbursementAmount||0)):0;
  }
  function impactFromBasis4770(purchase,basis){
    const total=Math.max(0,Number(purchase?.totalAmount||0));
    const promised=Math.max(0,Number(basis||0));
    if(total===promised)return 0;
    const mode=typeof reimbursementDifferenceMode465==='function'
      ?reimbursementDifferenceMode465(purchase,total,promised)
      :(promised<total?'include':'exclude');
    if(mode==='exclude')return 0;
    if(mode==='include')return total-promised;
    return Math.max(0,total-promised);
  }

  // 이 시점의 함수는 47.72까지 모든 기존 예산 로직이 적용된 최종 함수입니다.
  const cardBudgetSpendBefore4770=typeof cardBudgetSpend368==='function'?cardBudgetSpend368:null;

  function ensurePurchaseLock4770(purchase){
    const cancels=cancelRows4770(purchase);
    if(!cancels.length)return false;
    let changed=false;
    const reconstructed=Math.max(0,livePromised4770(purchase)+cancels.reduce((sum,row)=>sum+cancelReduction4770(row),0));
    const existingBasis=Number(purchase?.cardCancelBudgetBasis4767);
    // 예전 버전에서 0 또는 누락으로 잘못 저장된 경우를 복구합니다. 이미 더 큰 정상 기준값은 유지합니다.
    const basis=Number.isFinite(existingBasis)?Math.max(0,existingBasis,reconstructed):reconstructed;
    if(!Number.isFinite(existingBasis)||Math.abs(existingBasis-basis)>=0.5){
      purchase.cardCancelBudgetBasis4767=basis;changed=true;
    }
    const impact=impactFromBasis4770(purchase,basis);
    const oldImpact=Number(purchase?.cardCancelOriginalBudgetImpact4770);
    if(!Number.isFinite(oldImpact)||Math.abs(oldImpact-impact)>=0.5){
      purchase.cardCancelOriginalBudgetImpact4770=impact;changed=true;
    }
    return changed;
  }
  function ensureAllLocks4770(){
    let changed=false;
    (state.purchases||[]).forEach(p=>{if(ensurePurchaseLock4770(p))changed=true});
    return changed;
  }

  // 새 취소는 받을 돈을 줄이기 전에 원결제의 실제 예산 반영액 자체를 먼저 저장합니다.
  if(typeof openCardCancel4760==='function'){
    const openBefore4770=openCardCancel4760;
    openCardCancel4760=function(purchaseId){
      const purchase=typeof purchaseById==='function'?purchaseById(purchaseId):null;
      if(purchase&&cancelRows4770(purchase).length===0&&!Number.isFinite(Number(purchase.cardCancelOriginalBudgetImpact4770))){
        try{
          const impact=cardBudgetSpendBefore4770?Number(cardBudgetSpendBefore4770(purchase)||0):0;
          purchase.cardCancelOriginalBudgetImpact4770=impact;
        }catch(_){ }
      }
      return openBefore4770.apply(this,arguments);
    };
  }

  // 카드취소가 하나라도 연결된 원결제는 이후 받을 돈 상태와 무관하게 저장된 원래 예산 영향만 사용합니다.
  if(typeof cardBudgetSpend368==='function'){
    const fallbackSpend4770=cardBudgetSpend368;
    cardBudgetSpend368=function(purchase){
      if(purchase&&cancelRows4770(purchase).length){
        ensurePurchaseLock4770(purchase);
        const locked=Number(purchase.cardCancelOriginalBudgetImpact4770);
        if(Number.isFinite(locked))return locked;
      }
      return fallbackSpend4770.apply(this,arguments);
    };
  }

  function currentPostCloseDesired4770(month){
    try{
      const decision=state.monthlyBudgetRolloverDecisions401?.[month];
      if(!decision||typeof budgetMetrics27!=='function')return null;
      const resolved=(state.budgetPostCloseAdjustments4731||[])
        .filter(row=>row?.sourceMonth===month&&row?.status!=='pending'&&row?.status!=='cancelled')
        .reduce((sum,row)=>sum+Number(row?.amount||0),0);
      return Number(budgetMetrics27(month)?.remainingBudget||0)-Number(decision.amount||0)-resolved;
    }catch(_){return null}
  }
  function clearStalePending4770(){
    if(!Array.isArray(state.budgetPostCloseAdjustments4731))return false;
    let changed=false;
    state.budgetPostCloseAdjustments4731=state.budgetPostCloseAdjustments4731.filter(row=>{
      if(!row||row.status!=='pending')return true;
      const desired=currentPostCloseDesired4770(row.sourceMonth);
      if(desired!==null&&Math.abs(desired)<0.5){changed=true;return false;}
      return true;
    });
    return changed;
  }

  function forceVersion4770(){
    const title=`가계부 ${VERSION4770}차`;
    if(document.title!==title)document.title=title;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4770}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){const badge=box.querySelector('.badge');if(badge)badge.textContent=`현재 버전 ${VERSION4770}차`;}
  }

  function repair4770({persist=true}={}){
    if(repairing4770)return false;
    repairing4770=true;
    try{
      const lockChanged=ensureAllLocks4770();
      // saveState의 47.33 마감후변동 동기화를 새 예산 계산 기준으로 다시 실행합니다.
      if(typeof saveState==='function'){
        try{saveState()}catch(error){console.warn('47.72 마감후변동 재계산 실패',error)}
      }
      const pendingChanged=clearStalePending4770();
      if(pendingChanged){
        try{
          if(typeof safeStateLocalWrite476==='function')safeStateLocalWrite476();
          else localStorage.setItem(STORE_KEY,JSON.stringify(state));
        }catch(_){ }
        if(persist&&typeof scheduleCloudSave==='function'){
          try{scheduleCloudSave()}catch(_){ }
        }
      }else if(lockChanged&&persist&&typeof scheduleCloudSave==='function'){
        try{scheduleCloudSave()}catch(_){ }
      }
      try{if(typeof renderBudgetRolloverReminder401==='function')renderBudgetRolloverReminder401();}catch(_){ }
      try{if(typeof renderBudget==='function')renderBudget();}catch(_){ }
      try{if(typeof renderPurchases==='function')renderPurchases();}catch(_){ }
      return lockChanged||pendingChanged;
    }finally{repairing4770=false;}
  }

  // Firebase 최신자료가 적용된 뒤 예전 pending 레코드가 다시 들어오는 경우도 즉시 다시 보정합니다.
  if(typeof applyServer475==='function'){
    const applyServerBefore4770=applyServer475;
    applyServer475=function(){
      const result=applyServerBefore4770.apply(this,arguments);
      setTimeout(()=>repair4770({persist:true}),0);
      return result;
    };
  }

  forceVersion4770();
  setTimeout(()=>repair4770({persist:true}),0);
  window.addEventListener('pageshow',()=>{forceVersion4770();setTimeout(()=>repair4770({persist:true}),0)});
  window.addEventListener('load',()=>setTimeout(()=>repair4770({persist:true}),0),{once:true});
  [300,1200,3000].forEach(delay=>setTimeout(forceVersion4770,delay));
})();
;

/* ---- [192] v4777-card-cancel-cash-refund-script ---- */
(()=>{
  'use strict';
  const VERSION4777='52';
  const FLOW_PREFIX4777='cardrefund4777:';

  function cancelById4777(id){return (state.cardCancellations4760||[]).find(row=>row?.id===id)||null}
  function refundMode4777(row){return row?.refundMode4777==='cash'?'cash':'card'}
  function refundAccountName4777(row){return accountById(row?.refundAccountId4777||'')?.name||'입금통장'}
  function refundFlowId4777(cancelId){return FLOW_PREFIX4777+cancelId}
  function sourcePurchase4777(row){return row?.purchaseId?purchaseById(row.purchaseId):null}

  function buildRefundFlow4777(cancel){
    const purchase=sourcePurchase4777(cancel);
    return {
      id:refundFlowId4777(cancel.id),
      type:'deposit',
      date:cancel.refundDepositDate4778||cancel.date||today(),
      accountId:cancel.refundAccountId4777||'',
      targetAccountId:'',
      description:`카드결제 취소 현금환급 · ${purchase?.merchant||'카드 사용'}`,
      amount:Math.max(0,Number(cancel.amount||0)),
      majorCategoryId:'',subCategoryId:'',majorCategory:'',subCategory:'',
      memo:cancel.memo||'',budgetSource:'personal',excludeFromIncome:true,
      counterpartyType:'external',counterpartyAccountId:'',
      cardCancellationRefund4777:true,cancellationId4777:cancel.id,sourcePurchaseId4777:cancel.purchaseId||''
    };
  }

  function syncCashRefundFlows4777(){
    if(!Array.isArray(state.cashflows))state.cashflows=[];
    const valid=new Set();
    (state.cardCancellations4760||[]).forEach(cancel=>{
      if(refundMode4777(cancel)!=='cash'||!cancel.id||!cancel.refundAccountId4777)return;
      valid.add(cancel.id);
      const id=refundFlowId4777(cancel.id),flow=buildRefundFlow4777(cancel);
      const index=state.cashflows.findIndex(row=>row?.id===id||row?.cancellationId4777===cancel.id);
      if(index>=0)state.cashflows[index]={...state.cashflows[index],...flow};
      else state.cashflows.push(flow);
    });
    state.cashflows=state.cashflows.filter(flow=>!flow?.cardCancellationRefund4777||valid.has(flow.cancellationId4777));
  }

  function accountOptions4777(select,value=''){
    if(!select)return;
    const current=value||select.value||'';
    select.innerHTML='<option value="">입금 통장을 선택하세요</option>'+(state.accounts||[]).map(account=>`<option value="${esc(account.id)}">${esc(account.name)}${account.bank?' · '+esc(account.bank):''}</option>`).join('');
    if(current&&[...select.options].some(option=>option.value===current))select.value=current;
  }

  function ensureRefundUi4777(){
    const form=document.getElementById('cardCancelForm4760');
    const grid=form?.querySelector('.form-grid');
    if(!form||!grid)return;
    if(!document.getElementById('cardCancelRefundMode4777')){
      const preview=document.getElementById('cardCancelPreview4760');
      const modeWrap=document.createElement('div');
      modeWrap.id='cardCancelRefundModeWrap4777';
      modeWrap.innerHTML=`<fieldset class="card-cancel-refund-options-4778"><legend>환급 처리 방식 (필수)</legend><div class="card-cancel-refund-choice-grid-4778">
        <label class="card-cancel-refund-choice-4778"><input type="radio" name="cardCancelModeChoice4778" value="card" checked/><span><strong>카드 결제대금에서 차감</strong><small>카드사에서 취소 처리 → 선택한 청구월 카드값에서 차감</small></span></label>
        <label class="card-cancel-refund-choice-4778"><input type="radio" name="cardCancelModeChoice4778" value="cash"/><span><strong>현금으로 통장 입금받음</strong><small>카드값은 그대로 → 실제 입금 통장 잔액에 환급액 추가</small></span></label>
      </div><select class="card-cancel-refund-hidden-select-4778" id="cardCancelRefundMode4777" aria-label="환급 처리 방식"><option value="card">카드대금에서 차감</option><option value="cash">통장으로 현금 환급</option></select><div id="cardCancelRefundGuide4778">카드사 취소분이 어느 달 카드대금에서 차감되는지 선택하세요.</div></fieldset>`;
      preview?.insertAdjacentElement('afterend',modeWrap);
      modeWrap.querySelectorAll('[name="cardCancelModeChoice4778"]').forEach(radio=>radio.addEventListener('change',()=>{
        if(!radio.checked)return;
        const select=document.getElementById('cardCancelRefundMode4777');
        if(select){select.value=radio.value;select.dispatchEvent(new Event('change',{bubbles:true}));}
      }));

      const dateInput=document.getElementById('cardCancelDate4760');
      const billingInput=document.getElementById('cardCancelBillingMonth4760');
      const dateWrap=dateInput?.parentElement;
      const billingWrap=billingInput?.parentElement;
      if(dateWrap){dateWrap.id='cardCancelDateWrap4777';const label=dateWrap.querySelector('label');if(label)label.id='cardCancelDateLabel4777'}
      if(billingWrap)billingWrap.id='cardCancelBillingMonthWrap4777';

      const accountWrap=document.createElement('div');
      accountWrap.id='cardCancelRefundAccountWrap4777';accountWrap.hidden=true;
      accountWrap.innerHTML='<label>실제 입금 통장</label><select id="cardCancelRefundAccount4777"></select>';
      billingWrap?.insertAdjacentElement('afterend',accountWrap);
      const receivedDateWrap=document.createElement('div');
      receivedDateWrap.id='cardCancelRefundDepositDateWrap4778';receivedDateWrap.hidden=true;
      receivedDateWrap.innerHTML='<label>현금 환급 입금일</label><input type="date" id="cardCancelRefundDepositDate4778"/><div class="hint">카드 취소일과 입금일이 달라도 각각 저장됩니다.</div>';
      accountWrap.insertAdjacentElement('beforebegin',receivedDateWrap);
      accountOptions4777(accountWrap.querySelector('select'));

      document.getElementById('cardCancelRefundMode4777')?.addEventListener('change',updateRefundModeUi4777);
    }
    const formEl=document.getElementById('cardCancelForm4760');
    if(formEl&&!formEl.dataset.refundCapture4777){
      formEl.dataset.refundCapture4777='1';
      formEl.addEventListener('submit',prepareSubmit4777,true);
    }
  }

  function updateRefundModeUi4777(){
    const mode=document.getElementById('cardCancelRefundMode4777')?.value||'card';
    const billingWrap=document.getElementById('cardCancelBillingMonthWrap4777');
    const accountWrap=document.getElementById('cardCancelRefundAccountWrap4777');
    const account=document.getElementById('cardCancelRefundAccount4777');
    const dateLabel=document.getElementById('cardCancelDateLabel4777');
    if(dateLabel)dateLabel.textContent='취소일';
    document.querySelectorAll('[name="cardCancelModeChoice4778"]').forEach(radio=>{radio.checked=radio.value===mode;});
    const guide=document.getElementById('cardCancelRefundGuide4778');
    if(guide)guide.textContent=mode==='cash'?'취소일에는 소비 환원이 반영되고, 실제 입금일에는 선택한 통장 잔액이 증가합니다. 카드 결제대금은 차감하지 않습니다.':'선택한 카드값 반영월의 카드 청구액에서 취소금액이 차감됩니다. 통장 입금은 생성하지 않습니다.';
    const receivedDateWrap=document.getElementById('cardCancelRefundDepositDateWrap4778');
    const receivedDate=document.getElementById('cardCancelRefundDepositDate4778');
    if(receivedDateWrap)receivedDateWrap.hidden=mode!=='cash';
    if(receivedDate){receivedDate.required=mode==='cash';if(mode==='cash'&&!receivedDate.value)receivedDate.value=today();}
    if(billingWrap)billingWrap.hidden=mode==='cash';
    const billingInput=document.getElementById('cardCancelBillingMonth4760');
    if(billingInput)billingInput.required=mode!=='cash';
    if(accountWrap)accountWrap.hidden=mode!=='cash';
    if(account){account.required=mode==='cash';if(mode==='cash')accountOptions4777(account,account.value)}
  }

  function prepareSubmit4777(event){
    const mode=document.getElementById('cardCancelRefundMode4777')?.value||'card';
    const accountId=document.getElementById('cardCancelRefundAccount4777')?.value||'';
    if(document.getElementById('cardCancelForm4760')?.dataset.editId4778)return;
    if(mode==='cash'&&!accountId){event.preventDefault();event.stopImmediatePropagation();alert('현금 환급이 입금된 통장을 선택해주세요.');return;}
    const receivedDate=document.getElementById('cardCancelRefundDepositDate4778')?.value||'';
    if(mode==='cash'&&!/^\d{4}-\d{2}-\d{2}$/.test(receivedDate)){
      event.preventDefault();event.stopImmediatePropagation();alert('현금 환급을 받은 입금일을 입력해주세요.');return;
    }
    const list=state.cardCancellations4760;
    if(!Array.isArray(list))return;
    const hadOwn=Object.prototype.hasOwnProperty.call(list,'push');
    const originalPush=list.push;
    let restored=false;
    const restore=()=>{if(restored)return;restored=true;if(hadOwn)list.push=originalPush;else delete list.push;};
    list.push=function(...items){
      items.forEach(row=>{
        row.refundMode4777=mode;
        row.refundAccountId4777=mode==='cash'?accountId:'';
        row.refundDepositDate4778=mode==='cash'?receivedDate:'';
        if(mode==='cash'){row.billingMonth='';row.paid=false;row.paidDate='';row.paidAccountId='';}
      });
      const result=Array.prototype.push.apply(this,items);
      items.forEach(row=>{if(mode==='cash'&&row?.id){const flow=buildRefundFlow4777(row);state.cashflows=(state.cashflows||[]).filter(f=>f.id!==flow.id&&f.cancellationId4777!==row.id);state.cashflows.push(flow);}});
      restore();
      return result;
    };
    setTimeout(restore,0);
  }

  function decorateHistory4777(purchaseId){
    const host=document.getElementById('cardCancelHistory4760');if(!host)return;
    const rows=(state.cardCancellations4760||[]).filter(row=>row?.purchaseId===purchaseId).sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.id||'').localeCompare(String(b.id||'')));
    const elements=[...host.querySelectorAll('.card-cancel-history-row-4760')];
    elements.forEach((element,index)=>{
      const row=rows[index];if(!row||refundMode4777(row)!=='cash')return;
      element.classList.add('cash-refund-4777');
      const span=element.querySelector('span');const amount=element.querySelector('b');
      const recvAdj=Number(row.receivableAdjustmentTotal4764??(Array.isArray(row.receivablePlan4765)?row.receivablePlan4765.reduce((sum,item)=>sum+Number(item.reduction||0),0):0));
      if(span)span.textContent=`${row.date} 취소 · ${row.refundDepositDate4778||row.date} 현금 입금 · ${refundAccountName4777(row)}${recvAdj>0?' · 받을 돈 -'+won(recvAdj):''}${row.memo?' · '+row.memo:''}`;
      if(amount)amount.textContent=`+${won(row.amount)}`;
    });
  }

  if(typeof window.openCardCancel4760==='function'){
    const beforeOpen4777=window.openCardCancel4760;
    window.openCardCancel4760=function(purchaseId){
      const result=beforeOpen4777.apply(this,arguments);
      ensureRefundUi4777();
      const mode=document.getElementById('cardCancelRefundMode4777');if(mode)mode.value='card';
      const account=document.getElementById('cardCancelRefundAccount4777');if(account){accountOptions4777(account);account.value='';}
      const refundDate=document.getElementById('cardCancelRefundDepositDate4778');if(refundDate)refundDate.value=today();
      updateRefundModeUi4777();decorateHistory4777(purchaseId);
      return result;
    };
  }

  // 현금환급은 카드 청구액에서 차감하지 않습니다.
  if(typeof allSchedules==='function'){
    const beforeSchedules4777=allSchedules;
    allSchedules=function(){
      const rows=beforeSchedules4777.apply(this,arguments)||[];
      return rows.filter(row=>{
        if(!row?.cardCancellation4760)return true;
        const cancel=cancelById4777(row.cancellationId4760||row.purchase?.cancellationId4760||'');
        return refundMode4777(cancel)!=='cash';
      });
    };
  }

  // 예산 상세의 설명도 환불 방식에 맞춰 표시합니다.
  if(typeof budgetUsageRows412==='function'){
    const beforeBudgetRows4777=budgetUsageRows412;
    budgetUsageRows412=function(month,type){
      return (beforeBudgetRows4777.apply(this,arguments)||[]).map(row=>{
        const id=row?.raw?.cancellationId4760;if(!id)return row;
        const cancel=cancelById4777(id);if(refundMode4777(cancel)!=='cash')return row;
        return {...row,title:`${sourcePurchase4777(cancel)?.merchant||'카드 사용'} · 결제취소 현금환급`,sourceId:cancel.refundAccountId4777||'',sourceName:refundAccountName4777(cancel),memo:`카드값 차감 없음 · ${refundAccountName4777(cancel)}으로 ${won(cancel.amount)} 환급`};
      });
    };
  }

  // 취소기록 삭제 시 연결된 실제 통장입금도 함께 제거합니다.
  if(typeof window.deleteCardCancellation4760==='function'){
    const beforeDelete4777=window.deleteCardCancellation4760;
    window.deleteCardCancellation4760=function(id){
      const existed=cancelById4777(id);
      const result=beforeDelete4777.apply(this,arguments);
      if(existed&&!cancelById4777(id)){
        state.cashflows=(state.cashflows||[]).filter(flow=>flow?.cancellationId4777!==id&&flow?.id!==refundFlowId4777(id));
        try{saveState()}catch(_){ }
      }
      return result;
    };
  }

  // 저장/클라우드 복원 후에도 현금환급과 통장 입금을 1:1로 유지합니다.
  syncCashRefundFlows4777();
  if(typeof saveState==='function'){
    const beforeSave4777=saveState;
    saveState=function(){syncCashRefundFlows4777();return beforeSave4777.apply(this,arguments)};
  }

  function forceVersion4777(){
    document.title='가계부 52차';
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent='52차');
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){const p=box.querySelector('p'),badge=box.querySelector('.badge');if(p)p.innerHTML='<b>가계부 52차</b>가 적용되어 있습니다. 카드 결제취소 환불 방식을 카드대금 차감 또는 통장 현금환급으로 나눠 처리할 수 있습니다.';if(badge)badge.textContent='현재 버전 52차';}
  }
  forceVersion4777();
  window.addEventListener('pageshow',()=>{syncCashRefundFlows4777();forceVersion4777();});
  [300,1200,3000].forEach(delay=>setTimeout(forceVersion4777,delay));
})();
;

/* ---- [193] v4777-card-cancel-edit-script ---- */
/* 47.94 카드취소 기존 기록 수정: 원본 기록 ID 유지 / 카드값·통장·받을 돈 일관 반영 */
(()=>{
  'use strict';
  const byId=id=>(state.cardCancellations4760||[]).find(row=>row?.id===id)||null;
  const refunds=()=>state.cardCancellations4760||[];
  const $=id=>document.getElementById(id);
  const modeOf=row=>row?.refundMode4777==='cash'?'cash':'card';
  const reductionSum=row=>Array.isArray(row?.receivablePlan4765)
    ?row.receivablePlan4765.reduce((sum,item)=>sum+Math.max(0,Number(item.reduction||0)),0)
    :(row?.receivableAdjustments4764||[]).reduce((sum,item)=>sum+Math.max(0,Number(item.reduction||0)),0);

  function optionList4778(select,selected){
    if(!select)return;
    select.innerHTML='<option value="">입금 통장을 선택하세요</option>'+(state.accounts||[])
      .map(a=>`<option value="${esc(a.id)}">${esc(a.name||'통장')}${a.bank?' · '+esc(a.bank):''}</option>`).join('');
    select.value=selected||'';
  }
  function editButtonState4778(id){
    const active=Boolean(id);
    const form=$('cardCancelForm4760');
    if(!form)return;
    form.dataset.editId4778=id||'';
    const button=form.querySelector('.form-actions button[type="submit"]');
    if(button)button.textContent=active?'수정내용 저장':'취소기록 저장';
    let reset=$('cardCancelStopEdit4778');
    if(!reset){
      reset=document.createElement('button');reset.id='cardCancelStopEdit4778';
      reset.type='button';reset.className='ghost-btn';reset.textContent='수정 취소';
      reset.addEventListener('click',()=>{
        const purchaseId=$('cardCancelPurchaseId4760')?.value||'';
        if(purchaseId)openCardCancel4760(purchaseId);
      });
      button?.before(reset);
    }
    reset.hidden=!active;
    reset.style.display=active?'':'none';
  }
  function historyButtons4778(purchaseId){
    const rows=refunds().filter(r=>r.purchaseId===purchaseId)
      .sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.id||'').localeCompare(String(b.id||'')));
    const items=[...($('cardCancelHistory4760')?.querySelectorAll('.card-cancel-history-row-4760')||[])];
    items.forEach((element,i)=>{
      const row=rows[i];if(!row||element.querySelector('.card-cancel-edit-4778'))return;
      const button=document.createElement('button');button.type='button';button.className='small-btn card-cancel-edit-4778';
      button.textContent='수정';button.addEventListener('click',()=>window.editCardCancellation4778(row.id));
      const deleteButton=element.querySelector('button.danger');
      if(deleteButton)deleteButton.before(button);else element.appendChild(button);
    });
  }
  function maximumReduction4778(debtId,purchaseId){
    const debt=(state.debts||[]).find(d=>d.id===debtId);
    let remaining=debt?Math.max(0,Number(debt.amount||0)-Number(debt.waivedAmount||0)-
      (debt.payments||[]).reduce((sum,p)=>sum+Math.max(0,Number(p.amount||0)),0)):0;
    const related=refunds().filter(r=>r.purchaseId===purchaseId);
    related.forEach(r=>{
      const adj=(r.receivableAdjustments4764||[]).find(a=>a.debtId===debtId);
      if(adj){
        remaining+=Math.max(0,Number(adj.reduction||0));
        if(!debt&&adj.deleted&&adj.debtSnapshot){
          const snap=adj.debtSnapshot;
          const base=Math.max(0,Number(snap.amount||0)-Number(snap.waivedAmount||0)-
            (snap.payments||[]).reduce((sum,p)=>sum+Math.max(0,Number(p.amount||0)),0));
          remaining=Math.max(remaining,base);
        }
      }
    });
    return Math.round(remaining);
  }
  function renderPlan4778(row){
    const box=$('cardCancelReceivableAdjust4765');if(!box)return;
    const saved=new Map();
    if(Array.isArray(row.receivablePlan4765))row.receivablePlan4765.forEach(p=>saved.set(p.debtId,Math.max(0,Number(p.reduction||0))));
    else (row.receivableAdjustments4764||[]).forEach(a=>saved.set(a.debtId,Math.max(0,Number(a.reduction||0))));
    // 기존 렌더링에 있는 연결 미수금도 포함하되 기존 기록의 입력값을 우선합니다.
    const inputs=[...box.querySelectorAll('[data-recv-reduction-4765]')];
    const existing=new Set(inputs.map(el=>el.getAttribute('data-debt-id-4765')));
    const extra=[...saved.keys()].filter(id=>!existing.has(id));
    if(extra.length){
      const holder=document.createElement('div');holder.className='card-cancel-recv-box-4765';
      holder.innerHTML=`<div class="card-cancel-recv-head-4765"><b>기존 취소의 받을 돈 조정</b></div>${extra.map(id=>{
        const adj=(row.receivableAdjustments4764||[]).find(a=>a.debtId===id);
        const debt=(state.debts||[]).find(d=>d.id===id)||adj?.debtSnapshot;
        return `<div class="card-cancel-recv-row-4765"><div><div class="card-cancel-recv-name-4765">${esc(debt?.person||'상대방')} · ${esc(debt?.title||'받을 돈')}</div><div class="card-cancel-recv-meta-4765">기존 취소에서 조정한 항목</div></div><div class="card-cancel-recv-input-4765"><label>이번 취소로 줄일 금액</label><input type="text" inputmode="numeric" class="money-input" data-recv-reduction-4765 data-debt-id-4765="${esc(id)}"/></div></div>`;
      }).join('')}`;
      box.appendChild(holder);
      box.style.display='block';
    }
    const all=[...box.querySelectorAll('[data-recv-reduction-4765]')];
    if(all.length){
      box.style.display='block';
      all.forEach(input=>{
        const id=input.getAttribute('data-debt-id-4765')||'';
        const max=maximumReduction4778(id,row.purchaseId);
        input.value=String(Math.round(saved.get(id)||0));
        input.dataset.max4778=String(max);
        input.addEventListener('input',()=>{
          const sum=[...box.querySelectorAll('[data-recv-reduction-4765]')].reduce((v,el)=>v+Math.max(0,parseMoney(el.value||0)),0);
          const display=box.querySelector('[data-recv-total-4765]');
          if(display)display.innerHTML=`받을 돈 감소 합계 <b>${won(sum)}</b> / 카드 취소 ${won(Math.max(0,parseMoney($('cardCancelAmount4760')?.value||0)))}`;
        });
      });
      const display=box.querySelector('[data-recv-total-4765]');
      if(display)display.innerHTML=`받을 돈 감소 합계 <b>${won(reductionSum(row))}</b> / 카드 취소 ${won(row.amount)}`;
    }
  }
  function updateHistoryActive4778(id){
    const rows=refunds().filter(r=>r.purchaseId===($('cardCancelPurchaseId4760')?.value||''))
      .sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.id||'').localeCompare(String(b.id||'')));
    [...($('cardCancelHistory4760')?.querySelectorAll('.card-cancel-history-row-4760')||[])].forEach((el,i)=>el.classList.toggle('editing-4778',rows[i]?.id===id));
  }

  window.editCardCancellation4778=function(id){
    const row=byId(id);if(!row){alert('선택한 카드취소 내역을 찾을 수 없습니다.');return;}
    const purchase=purchaseById(row.purchaseId);if(!purchase){alert('연결된 카드 사용내역을 찾을 수 없습니다.');return;}
    const modal=$('cardCancelModal4760');
    if(!modal?.open||$('cardCancelPurchaseId4760')?.value!==row.purchaseId)openCardCancel4760(row.purchaseId);
    editButtonState4778(id);
    $('cardCancelDate4760').value=row.date||today();
    $('cardCancelAmount4760').value=String(Math.max(0,Number(row.amount||0)));
    $('cardCancelBillingMonth4760').value=row.billingMonth||calcBillingMonth(row.date||today(),cardById(purchase.cardId));
    $('cardCancelMemo4760').value=row.memo||'';
    const mode=$('cardCancelRefundMode4777'),account=$('cardCancelRefundAccount4777');
    if(mode){mode.value=modeOf(row);optionList4778(account,row.refundAccountId4777||'');mode.dispatchEvent(new Event('change',{bubbles:true}));}
    const refundDate=$('cardCancelRefundDepositDate4778');if(refundDate)refundDate.value=row.refundDepositDate4778||row.date||today();
    renderPlan4778(row);
    const allowance=Math.max(0,Number(purchase.totalAmount||0)-refunds()
      .filter(r=>r.purchaseId===row.purchaseId&&r.id!==id).reduce((sum,r)=>sum+Number(r.amount||0),0));
    const preview=$('cardCancelPreview4760');
    if(preview){preview.querySelectorAll('.card-cancel-edit-note-4778').forEach(el=>el.remove());preview.insertAdjacentHTML('beforeend',`<div class="card-cancel-edit-note-4778">기존 취소내역 수정 중 · 이 내역에서 수정 가능한 최대 취소금액 <b>${won(allowance)}</b><div class="hint">저장하면 기존 내역을 덮어쓰고 카드값·통장잔액·예산·받을 돈이 새 값에 맞게 반영됩니다.</div></div>`);}
    updateHistoryActive4778(id);
    if(modal)modal.scrollTop=0;
  };

  function collectPlan4778(row,amount){
    const box=$('cardCancelReceivableAdjust4765');
    if(!box||box.style.display==='none')return [];
    const plan=[];
    const seen=new Set();
    for(const input of box.querySelectorAll('[data-recv-reduction-4765]')){
      const id=input.getAttribute('data-debt-id-4765')||'';if(!id||seen.has(id))continue;seen.add(id);
      const value=Math.max(0,parseMoney(input.value||0));
      const maximum=maximumReduction4778(id,row.purchaseId);
      if(value>maximum+0.5){alert(`받을 돈 감소액은 ${won(maximum)} 이하로 입력해주세요.`);return null;}
      plan.push({debtId:id,reduction:Math.round(value)});
    }
    const total=plan.reduce((sum,item)=>sum+item.reduction,0);
    if(total>amount+0.5){alert(`받을 돈 감소 합계 ${won(total)}은 카드 취소금액 ${won(amount)}을 넘을 수 없습니다.`);return null;}
    return plan;
  }
  function saveEdit4778(event){
    const id=$('cardCancelForm4760')?.dataset.editId4778||'';
    if(!id)return;
    event.preventDefault();event.stopImmediatePropagation();
    const row=byId(id);if(!row){alert('원래 취소기록을 찾을 수 없습니다.');return;}
    const purchase=purchaseById(row.purchaseId);if(!purchase)return;
    const amount=Math.max(0,parseMoney($('cardCancelAmount4760')?.value||0));
    const used=refunds().filter(r=>r.purchaseId===row.purchaseId&&r.id!==row.id).reduce((sum,r)=>sum+Math.max(0,Number(r.amount||0)),0);
    const maximum=Math.max(0,Number(purchase.totalAmount||0)-used);
    if(amount<=0){alert('취소금액을 입력해주세요.');return;}
    if(amount>maximum+0.5){alert(`이 내역의 취소금액은 ${won(maximum)} 이하로 입력해주세요.`);return;}
    const date=$('cardCancelDate4760')?.value||'';
    if(!/^\d{4}-\d\d-\d\d$/.test(date)){alert('취소일 또는 입금일을 입력해주세요.');return;}
    const mode=$('cardCancelRefundMode4777')?.value==='cash'?'cash':'card';
    const accountId=$('cardCancelRefundAccount4777')?.value||'';
    const billingMonth=$('cardCancelBillingMonth4760')?.value||'';
    if(mode==='cash'&&(!(state.accounts||[]).some(a=>a.id===accountId))){alert('현금 환급을 입금받은 통장을 선택해주세요.');return;}
    const refundDate=$('cardCancelRefundDepositDate4778')?.value||'';
    if(mode==='cash'&&!/^\d{4}-\d{2}-\d{2}$/.test(refundDate)){alert('현금 환급 입금일을 입력해주세요.');return;}
    if(mode==='card'&&!/^\d{4}-\d\d$/.test(billingMonth)){alert('카드값 반영월을 선택해주세요.');return;}
    const plan=collectPlan4778(row,amount);if(plan===null)return;
    const oldMode=modeOf(row),oldMonth=row.billingMonth||'',oldPaid=Boolean(row.paid);
    if(oldPaid&&(mode!=='card'||oldMonth!==billingMonth)&&!confirm('이미 반영 완료된 카드값의 반영월 또는 환급방식을 바꾸면 기존 납부상태가 해제됩니다. 수정할까요?'))return;
    // 기존 취소에 의한 받을 돈 조정들을 되감은 뒤 (삭제된 받을 돈 포함) 새 계획으로 재배분합니다.
    try{
      const originalLinks=Array.isArray(purchase.reimbursementDebtIds4723)?purchase.reimbursementDebtIds4723.slice():[];
      refunds().filter(r=>r.purchaseId===row.purchaseId).forEach(r=>{
        (r.receivableAdjustments4764||[]).forEach(a=>{if(a.debtId&&!originalLinks.includes(a.debtId))originalLinks.push(a.debtId)});
      });
      purchase.reimbursementDebtIds4723=originalLinks;
      if(typeof window.resetPurchaseCancelAdjustments4764==='function')window.resetPurchaseCancelAdjustments4764(row.purchaseId);
      row.date=date;row.amount=amount;row.billingMonth=mode==='card'?billingMonth:'';
      row.memo=$('cardCancelMemo4760')?.value?.trim()||'';
      row.refundMode4777=mode;row.refundAccountId4777=mode==='cash'?accountId:'';
      row.refundDepositDate4778=mode==='cash'?refundDate:'';
      row.receivablePlan4765=plan;row.updatedAt4778=new Date().toISOString();
      if(mode!=='card'||oldMode!=='card'||oldMonth!==billingMonth){row.paid=false;row.paidDate='';row.paidAccountId='';}
      if(typeof window.reconcileCardCancelReceivables4764==='function')window.reconcileCardCancelReceivables4764();
      saveState();
      openCardCancel4760(row.purchaseId);
    }catch(error){console.error('카드 취소 수정 실패',error);alert('카드취소 내역 수정 중 문제가 발생했습니다. 데이터를 백업하고 다시 확인해주세요.');}
  }

  const oldOpen=window.openCardCancel4760;
  if(typeof oldOpen==='function')window.openCardCancel4760=function(purchaseId){
    const result=oldOpen.apply(this,arguments);
    if(!$('cardCancelForm4760'))return result;
    editButtonState4778('');
    historyButtons4778(purchaseId);
    const form=$('cardCancelForm4760');
    if(!form.dataset.editListener4778){form.dataset.editListener4778='1';form.addEventListener('submit',saveEdit4778,true);}
    const amountInput=$('cardCancelAmount4760');
    if(amountInput&&!amountInput.dataset.editInput4778){
      amountInput.dataset.editInput4778='1';
      amountInput.addEventListener('input',event=>{
        if(!form.dataset.editId4778)return;
        // 원래 신규등록 이벤트는 이 변경에 반응해 '받을 돈' 입력들을 새 계획으로 덮어씁니다.
        // 수정 중에는 저장된 받을 돈 조정값을 유지하고 합계 안내만 갱신합니다.
        event.stopImmediatePropagation();
        const box=$('cardCancelReceivableAdjust4765');
        if(!box)return;
        const sum=[...box.querySelectorAll('[data-recv-reduction-4765]')]
          .reduce((total,el)=>total+Math.max(0,parseMoney(el.value||0)),0);
        const display=box.querySelector('[data-recv-total-4765]');
        if(display)display.innerHTML=`받을 돈 감소 합계 <b>${won(sum)}</b> / 카드 취소 ${won(Math.max(0,parseMoney(amountInput.value||0)))}`;
      },true);
    }
    return result;
  };

  // 취소 삭제 후 목록을 다시 그리더라도 수정 버튼과 현재 모드 안내가 일치합니다.
  const oldDelete=window.deleteCardCancellation4760;
  if(typeof oldDelete==='function')window.deleteCardCancellation4760=function(id){
    const result=oldDelete.apply(this,arguments);
    const openId=$('cardCancelPurchaseId4760')?.value||'';
    if(openId&&$('cardCancelModal4760')?.open){editButtonState4778('');historyButtons4778(openId);}
    return result;
  };
  // 기존 월/일 표시를 바꾸는 이전 타이머가 있어도 화면에 표시되는 버전을 고정합니다.
  function forceVersion4778(){
    if(document.title!=='가계부 52차')document.title='가계부 52차';
    document.querySelectorAll('.version-pill').forEach(el=>{if(el.textContent!=='52차')el.textContent='52차'});
    const box=[...document.querySelectorAll('#settings .settings-box')].find(el=>el.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){const p=box.querySelector('p'),badge=box.querySelector('.badge');
      if(p&&!p.textContent.includes('카드취소 수정'))p.innerHTML='<b>가계부 52차</b>가 적용되어 있습니다. 카드취소 수정, 카드대금 차감·통장 현금환급, 고정항목 종료월 표시를 지원합니다.';
      if(badge&&badge.textContent!=='현재 버전 52차')badge.textContent='현재 버전 52차';
    }
  }
  forceVersion4778();window.addEventListener('pageshow',forceVersion4778);
})();

;

/* ---- [194] v4780-card-due-source-script ---- */
(()=>{
  'use strict';
  const VERSION4780='52';
  const id4780='cardDueSourcesModal4780';
  const $4780=id=>document.getElementById(id);
  const esc4780=value=>typeof esc==='function'?esc(String(value??'')):String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt4780=value=>typeof won==='function'?won(Number(value||0)):`${Math.round(Number(value||0)).toLocaleString('ko-KR')}원`;
  function sourceRows4780(cardId,billingMonth){
    const records=(typeof allSchedules==='function'?allSchedules():[])
      .filter(s=>String(s.card?.id||s.purchase?.cardId||'')===String(cardId)
        &&String(s.billingMonth||'')===String(billingMonth)
        &&!s.paid);
    const map=new Map();
    for(const schedule of records){
      const p=schedule.purchase;
      if(!p)continue;
      const key=String(p.id||'');
      if(!key)continue;
      if(!map.has(key))map.set(key,{purchase:p,amount:0,count:0,cancellation:!!schedule.cardCancellation4760});
      const row=map.get(key);
      row.amount+=Number(schedule.amount||0);
      row.count++;
    }
    return [...map.values()].sort((a,b)=>String(a.purchase.date||'').localeCompare(String(b.purchase.date||'')));
  }
  function ensureModal4780(){
    let modal=$4780(id4780);
    if(modal)return modal;
    modal=document.createElement('dialog');
    modal.id=id4780;
    modal.innerHTML=`<div class="card-due-source-modal-4780">
      <div class="card-due-source-title-4780"><h2 id="cardDueSourcesTitle4780">카드값 원본 내역</h2><button type="button" class="icon-btn" aria-label="닫기" onclick="closeCardDueSources4780()">×</button></div>
      <div class="card-due-source-note-4780" id="cardDueSourcesNote4780"></div>
      <div id="cardDueSourcesItems4780"></div>
      <div class="card-due-source-bottom-4780"><button type="button" class="small-btn" onclick="closeCardDueSources4780()">닫기</button></div>
    </div>`;
    modal.addEventListener('click',event=>{if(event.target===modal)modal.close();});
    document.body.appendChild(modal);
    return modal;
  }
  function renderModal4780(cardId,billingMonth){
    const card=typeof cardById==='function'?cardById(cardId):null;
    const rows=sourceRows4780(cardId,billingMonth);
    const title=$4780('cardDueSourcesTitle4780'),note=$4780('cardDueSourcesNote4780'),list=$4780('cardDueSourcesItems4780');
    if(!title||!note||!list)return;
    title.textContent=`${card?.name||'카드'} · ${billingMonth} 청구 원본`;
    note.textContent='카드 청구월과 실제 사용월은 다를 수 있습니다. 아래 실제 사용일·사용처를 확인한 뒤 잘못 등록한 거래만 삭제하세요. 삭제 시 해당 원거래의 모든 할부내역도 함께 제거됩니다. 납부 확인은 삭제가 아닙니다.';
    if(!rows.length){
      list.innerHTML='<div class="empty">현재 미확인 청구 원본이 없습니다. 알림은 새로고침하면 사라집니다.</div>';
      return;
    }
    list.innerHTML=rows.map(({purchase:p,amount,cancellation})=>{
      const purchaseId=JSON.stringify(String(p.id||''));
      const total=Number(p.totalAmount||0);
      return `<div class="card-due-source-item-4780">
        <div class="card-due-source-top-4780"><strong>${esc4780(p.merchant||'사용처 미입력')}${cancellation?' · 결제취소':''}</strong><b>${amount<0?'-':''}${fmt4780(Math.abs(amount))}</b></div>
        <div class="card-due-source-meta-4780">사용일 ${esc4780(p.date||'미지정')} · ${esc4780(card?.name||'카드')} · 이번 청구 ${fmt4780(amount)}${cancellation?' · 취소기록':` · 원결제 총액 ${fmt4780(total)}`}</div>
        <div class="card-due-source-actions-4780">
          ${cancellation
            ?`<button type="button" class="small-btn" onclick='editCardDueCancellation4780(${purchaseId})'>취소내역 확인</button>`
            :`<button type="button" class="small-btn" onclick='findCardDueInAll4780(${purchaseId})'>ALL에서 찾기</button>
              <button type="button" class="small-btn" onclick='editCardDueSource4780(${purchaseId})'>수정</button>
              <button type="button" class="small-btn danger" onclick='deleteCardDueSource4780(${purchaseId})'>거래 삭제</button>`}
        </div>
      </div>`;
    }).join('');
  }
  window.closeCardDueSources4780=function(){const modal=$4780(id4780);if(modal?.open)modal.close();};
  window.openCardDueSources4780=function(cardId,billingMonth){
    const modal=ensureModal4780();
    modal.dataset.cardId4780=cardId;
    modal.dataset.billingMonth4780=billingMonth;
    renderModal4780(cardId,billingMonth);
    if(!modal.open)modal.showModal();
  };
  window.editCardDueSource4780=function(purchaseId){
    if(typeof purchaseById==='function'&&!purchaseById(purchaseId)){alert('원래 거래를 찾을 수 없습니다.');return;}
    closeCardDueSources4780();
    if(typeof editPurchase==='function')editPurchase(purchaseId);
  };
  window.editCardDueCancellation4780=function(virtualId){
    const p=sourceRows4780($4780(id4780)?.dataset.cardId4780||'',$4780(id4780)?.dataset.billingMonth4780||'').find(r=>r.purchase.id===virtualId)?.purchase;
    if(!p?.sourcePurchaseId4760){alert('취소내역 연결을 찾을 수 없습니다.');return;}
    closeCardDueSources4780();
    if(typeof openCardCancel4760==='function')openCardCancel4760(p.sourcePurchaseId4760);
  };
  window.findCardDueInAll4780=function(purchaseId){
    const purchase=typeof purchaseById==='function'?purchaseById(purchaseId):null;
    if(!purchase){alert('원래 거래를 찾을 수 없습니다.');return;}
    closeCardDueSources4780();
    if(typeof switchTab==='function')switchTab('purchases');
    if(typeof resetAllFilters427==='function')resetAllFilters427();
    const month=String(purchase.date||'').slice(0,7);
    const start=$4780('purchaseMonthFilter'),end=$4780('purchasePurposeEndMonth350');
    if(start&&/^\d{4}-\d{2}$/.test(month))start.value=month;
    if(end)end.value='';
    if(typeof monthDayState361==='object'&&monthDayState361){
      monthDayState361.purchaseMonthFilter={month,day:0};
      monthDayState361.purchasePurposeEndMonth350={month:'',day:0};
      if(typeof saveMonthDayState361==='function')saveMonthDayState361();
      if(typeof updateMonthDayButton361==='function'){
        updateMonthDayButton361('purchaseMonthFilter');
        updateMonthDayButton361('purchasePurposeEndMonth350');
      }
    }
    const search=$4780('purchaseSearch');if(search)search.value=String(purchase.merchant||'');
    if(typeof renderPurchases==='function')renderPurchases();
    if(typeof renderPurchaseCalendar==='function')renderPurchaseCalendar();
    $4780('purchases')?.scrollIntoView({behavior:'smooth',block:'start'});
  };
  window.deleteCardDueSource4780=function(purchaseId){
    const purchase=typeof purchaseById==='function'?purchaseById(purchaseId):null;
    if(!purchase){alert('이미 삭제되었거나 찾을 수 없는 거래입니다.');return;}
    const modal=$4780(id4780);
    const cardId=modal?.dataset.cardId4780||'',billingMonth=modal?.dataset.billingMonth4780||'';
    // 기존 삭제 함수의 경고/확인 및 취소기록 연결 보호 규칙을 그대로 사용합니다.
    if(typeof deletePurchase==='function')deletePurchase(purchaseId);
    if(typeof purchaseById==='function'&&purchaseById(purchaseId))return;
    if(modal?.open)renderModal4780(cardId,billingMonth);
    if(typeof renderCardPaymentReminder448==='function')renderCardPaymentReminder448();
  };
  function attachButtons4780(){
    const host=$4780('cardPaymentReminder448');
    if(!host||host.hidden)return;
    const groups=typeof dueCardPaymentGroups448==='function'?dueCardPaymentGroups448():[];
    const elements=host.querySelectorAll('.card-payment-reminder-row-448');
    elements.forEach((element,index)=>{
      const group=groups[index];if(!group)return;
      const actions=element.querySelector('.card-payment-reminder-actions-448');
      if(!actions||actions.querySelector('[data-card-due-source-4780]'))return;
      const btn=document.createElement('button');
      btn.type='button';btn.className='small-btn';btn.textContent='원본 내역·삭제';
      btn.setAttribute('data-card-due-source-4780','1');
      btn.addEventListener('click',()=>openCardDueSources4780(group.cardId,group.billingMonth));
      actions.appendChild(btn);
    });
  }
  if(typeof renderCardPaymentReminder448==='function'){
    const before=renderCardPaymentReminder448;
    renderCardPaymentReminder448=function(){const result=before.apply(this,arguments);attachButtons4780();return result;};
  }
  function forceVersion4780(){
    if(document.title!=='가계부 52차')document.title='가계부 52차';
    document.querySelectorAll('.version-pill').forEach(el=>{if(el.textContent!=='52차')el.textContent='52차';});
    const box=[...document.querySelectorAll('#settings .settings-box')].find(el=>el.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){const p=box.querySelector('p'),badge=box.querySelector('.badge');
      if(p)p.innerHTML='<b>가계부 52차</b>가 적용되어 있습니다. 첫 화면 로딩과 화면 다시 그리기를 빠르게 하는 성능 개선이 적용되어 화면 전체 다시 그리기는 약 8배, 첫 화면은 약 3배 빨라졌습니다. 계산 결과와 저장 방식은 이전과 같습니다.';
      if(badge)badge.textContent='현재 버전 52차';
    }
  }
  forceVersion4780();
  if(typeof renderCardPaymentReminder448==='function')renderCardPaymentReminder448();
  window.addEventListener('load',()=>{forceVersion4780();attachButtons4780();});
  window.addEventListener('pageshow',()=>{forceVersion4780();attachButtons4780();});
})();
;

/* ---- [195] v4781-expense-loan-dedup-script ---- */
(()=>{
  const linkedExtras481 = (flow) => (state.debts||[]).filter(d=>
    d.type==='receivable' && d.autoExpenseReceivable4724===true &&
    d.sourceExpenseCashflowId4724===flow.id
  );
  const processed481=(d)=>(d?.payments||[]).reduce((s,p)=>s+Number(p.amount||0),0)+Number(d?.waivedAmount||0);
  let warnedUnsafe481=false;
  function repairDuplicates481(){
    let repaired=0;
    for(const flow of state.cashflows||[]){
      if(flow.type!=='expense'||!flow.debtId)continue;
      const legacy=(state.debts||[]).find(d=>d.id===flow.debtId);
      if(!legacy||legacy.type!=='receivable'||legacy.sourceCashflowId!==flow.id)continue;
      const extras=linkedExtras481(flow);
      if(!extras.length)continue;
      // 하나의 지출에서 중복 자동생성된 건으로만 제한합니다.
      // 기존 상환 내역이 없는 대여금만 삭제하며, 직접 지출 금액은 변경하지 않습니다.
      if(processed481(legacy)===0){
        state.debts=state.debts.filter(d=>d.id!==legacy.id);
        flow.debtId='';
        repaired++;
        continue;
      }
      // 이미 대여금 쪽에 입금이 있다면 원본 결제 내역과 입금 연결을 보존합니다.
      // 단일 받을 돈이 미정산이고 총액이 일치하는 경우에만 기존 입금기록이
      // 연결된 대여금 id를 재사용하고 새로 생성된 빈 중복을 제거합니다.
      const one=extras.length===1?extras[0]:null;
      if(one && processed481(one)===0 && Math.abs(Number(one.amount||0)-Number(legacy.amount||0))<0.5){
        legacy.autoExpenseReceivable4724=true;
        legacy.sourceExpenseCashflowId4724=flow.id;
        legacy.sourceCashflowId='';
        legacy.person=one.person;
        legacy.title=one.title;
        legacy.dueDate=one.dueDate||'';
        legacy.memo=one.memo||legacy.memo;
        state.debts=state.debts.filter(d=>d.id!==one.id);
        flow.debtId='';
        flow.reimbursementEnabled4724=true;
        flow.reimbursementDebtIds4724=[legacy.id];
        flow.reimbursements4724=[{debtId:legacy.id,person:legacy.person,amount:Number(legacy.amount||0),dueDate:legacy.dueDate}];
        flow.reimbursementTotalAmount4724=Number(legacy.amount||0);
        repaired++;
      }else if(!warnedUnsafe481){
        warnedUnsafe481=true;
        console.warn('47.94: 이미 처리된 받을 돈이 여러 개 연결돼 있어 자동 병합을 생략했습니다. 백업 후 개별 확인이 필요합니다.',flow.id);
      }
    }
    return repaired;
  }
  const previousSave481=saveState;
  saveState=function(...args){repairDuplicates481();return previousSave481.apply(this,args)};
  const previousRenderDebts481=renderDebts;
  renderDebts=function(...args){repairDuplicates481();return previousRenderDebts481.apply(this,args)};
  // 현재 기기에서 이전 버전이 만든 명백한 중복을 로드할 때 한 번 정리해 저장합니다.
  if(repairDuplicates481())saveState();
  window.addEventListener('pageshow',()=>{
    if(repairDuplicates481())saveState();
  });
})();
;

/* ---- [196] v483-verified-sync-script ---- */
/* ===== 47.83: Firebase 확인 후 표시 / 수정 충돌 차단 / 초기 렌더 지연 ===== */
(function(){
  const overlay=document.getElementById('verifiedBoot483');
  const headline=document.getElementById('verifiedBootTitle483');
  const detail=document.getElementById('verifiedBootDetail483');
  const actions=document.getElementById('verifiedBootActions483');
  const conflictBanner=document.getElementById('syncConflictBanner483');
  let bootReleased=false;
  let authEpoch=0;
  let pendingUnsaved483=null;
  let latestRemote483=null;
  let downloadConfirmed483=false;
  const originalAllowInitialRender483=window.__allowInitialRender4743;
  // 초기 로컬 데이터 전체 렌더(고정항목/통계/잔액 계산)보다 서버 확인을 먼저 시작합니다.
  // 47.45의 부팅 렌더 지연기를 유지하므로 파싱 중 중복 렌더도 일어나지 않습니다.
  window.__allowInitialRender4743=function(){
    if(bootReleased&&typeof originalAllowInitialRender483==='function')originalAllowInitialRender483();
  };
  function releaseBoot483(){
    if(!bootReleased){
      bootReleased=true;
      if(typeof originalAllowInitialRender483==='function')originalAllowInitialRender483();
    }
    if(overlay)overlay.hidden=true;
  }
  function lockBoot483(title,description,buttons=[]){
    if(!overlay)return;
    overlay.hidden=false;
    const policy=title==='잠금 설정 확인 중';
    const loading=buttons.length===0&&(policy||title==='Firebase 최신자료 확인 중');
    overlay.dataset.phase=loading?'loading':'action';
    if(headline)headline.textContent=loading?(policy?'잠금 설정 확인 중…':'Firebase 최신 데이터 불러오는 중…'):title;
    if(detail)detail.textContent=loading?(policy?'공통 잠금 설정을 확인하고 있어요.':'저장된 최신 가계부를 확인하고 있어요.'):description;
    if(actions){
      actions.replaceChildren();
      for(const {label,onClick,primary=false} of buttons){
        const b=document.createElement('button');b.type='button';
        b.className=primary?'primary-btn':'ghost-btn';b.textContent=label;
        b.addEventListener('click',onClick);actions.appendChild(b);
      }
    }
  }
  const initFirebaseBefore483=initFirebase;
  initFirebase=async function(){
    const result=await initFirebaseBefore483();
    if(!result&&!bootReleased){
      lockBoot483('Firebase 연결 확인 실패', '최신 서버 자료를 확인하지 못했기 때문에 저장과 편집을 잠시 보호하고 있습니다. 인터넷 연결 후 다시 시도해주세요.',[
        {label:'다시 연결',primary:true,onClick:()=>initFirebase()}
      ]);
    }
    return result;
  };
  function localBackup483(){
    // 기존 가져오기 기능이 바로 복원 가능한 '원본 전체 state JSON' 형식으로 다운로드합니다.
    // checksum 없는 backupFormat 래퍼를 쓰면 47.94 가져오기 기능에서 검증 오류가 납니다.
    const content=clone475(state);
    const blob=new Blob([JSON.stringify(content,null,2)],{type:'application/json;charset=utf-8'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');a.href=url;a.download='가계부_미동기화_기기보관본_'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
    document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),15000);
    downloadConfirmed483=true;
  }
  function syncProblem483(message){
    if(conflictBanner){
      conflictBanner.hidden=false;
      conflictBanner.querySelector('[data-conflict-message483]').textContent=message;
    }
    setCloudStatus('','충돌 감지 · 자동 저장 중단',message);
  }
  function hideSyncProblem483(){if(conflictBanner)conflictBanner.hidden=true;}
  window.downloadUnsynced483=localBackup483;
  window.recheckSafe483=async function(){
    if(!currentFirebaseUser)return;
    if(localEditSerial475>savedEditSerial475||isSyncDirty421()){
      alert('아직 동기화되지 않은 변경사항이 있습니다. 먼저 기기 자료를 백업하세요.');
      syncProblem483('저장되지 않은 변경사항이 있습니다. 기기 자료 백업 후 최신본 재확인이 필요합니다.');
      return;
    }
    await handleAuthState(currentFirebaseUser);
  };
  // 일부 네트워크 오류의 Firestore 자동 캐시 폴백은 서버 최신본이라는 조건을 보장하지 못합니다.
  // 서버 전용 조회에 실패하면 오래된 캐시로 계속 진행하지 않습니다.
  serverSnapshot475=async function(){
    if(!currentFirebaseUser||!firebaseDb)throw new Error('Firebase 로그인을 확인하지 못했습니다.');
    const ref=cloudDocRef();if(!ref)throw new Error('Firebase 저장 위치를 찾지 못했습니다.');
    const snap=await ref.get({source:'server'});
    if(snap?.metadata?.fromCache||snap?.metadata?.hasPendingWrites)throw new Error('서버 확인 전 캐시 또는 미완료 저장값이 반환되었습니다.');
    return snap;
  };
  function verifyRemoteIntegrity483(data){
    // 서버 전용 snapshot을 신뢰할 읽기 기준으로 사용합니다. 이전 앱이 남긴 메타데이터
    // 해시가 달라도 실제 Firebase 서버 state를 막지 않고, 저장할 때 트랜잭션으로 재검증합니다.
    if(!data?.state||typeof data.state!=='object'||Array.isArray(data.state)){
      const error=new Error('Firebase에 유효한 가계부 데이터가 없습니다. 자동 업로드하지 않습니다.');
      error.code='INVALID_CLOUD_486';throw error;
    }
    const recorded=String(data[SYNC_HASH_FIELD_421]||'');
    if(recorded&&recorded!==stateHash421(data.state)&&recorded!==stateHash421(normalizeState(data.state))){
      console.warn('47.94: 기존 앱의 서버 해시 메타데이터가 현재 데이터와 다릅니다. 서버 문서는 최신본으로 표시하되 저장 직전 트랜잭션을 검증합니다.');
    }
  }
  initializeCloudBase475=async function({apply=true,startup=false}={}){
    const snap=await (startup&&window.__startupLedgerRead4839?window.__startupLedgerRead4839():serverSnapshot475());
    if(!snap)throw new Error('서버 응답을 확인하지 못했습니다.');
    if(!snap.exists||!snap.data()?.state){
      const error=new Error('이 계정의 Firebase에 가계부 데이터가 없습니다. 현재 기기 캐시를 자동 업로드하지 않습니다.');
      error.code='EMPTY_CLOUD_483';throw error;
    }
    const data=snap.data();verifyRemoteIntegrity483(data);
    if(bootReleased&&(localEditSerial475>savedEditSerial475||isSyncDirty421())){
      const error=new Error('미저장 변경사항 보호 중: 먼저 기기 자료를 백업하고 안전하게 동기화해주세요.');
      error.code='UNSAVED_SESSION_483';throw error;
    }
    // 47.94: 기기의 전날 캐시 또는 이전 실행의 미동기화 표시는 최신본 선택 근거가 아닙니다.
    // 첫 로그인/시작에서는 서버 문서가 유일한 기준이며, 로컬 비교·선택창 없이 반영합니다.
    // 이때 업로드는 절대 하지 않으며, 서버 반영 이후부터 발생한 편집만 저장 대상으로 봅니다.
    window.__dirtyAtLoad483=false;
    if(apply)applyServer475(data,'47.83 서버에서 직접 확인한 최신 자료');
    else if(!startup)setCloudBase475(data);
    return data;
  };
  function syncError483(path){
    const error=new Error(`다른 기기에서도 같은 항목을 수정했습니다 (${path||'항목'}). 현재 기기 변경은 서버를 덮어쓰지 않았습니다.`);
    error.code='SYNC_CONFLICT_483';return error;
  }
  // 양쪽이 다른 항목을 수정하면 3-way 병합하고, 같은 값/거래의 서로 다른 수정은 충돌로 중단합니다.
  // '마지막으로 저장한 쪽이 이김' 또는 '삭제된 행 되살리기'를 허용하지 않습니다.
  function strictMerge483(base,local,remote,path='state'){
    if(equal475(local,base))return clone475(remote);
    if(equal475(remote,base))return clone475(local);
    if(equal475(local,remote))return clone475(local);
    if(Array.isArray(base)&&Array.isArray(local)&&Array.isArray(remote)){
      const all=[...base,...local,...remote];
      if(all.length&&all.every(x=>isPlainObject475(x)&&x.id!==undefined&&x.id!==null&&x.id!=='')){
        // ID 중복 또는 순서형 배열이면 보수적으로 차단합니다.
        if([base,local,remote].some(arr=>new Set(arr.map(x=>String(x.id))).size!==arr.length))throw syncError483(path);
        const bm=new Map(base.map(x=>[String(x.id),x]));
        const lm=new Map(local.map(x=>[String(x.id),x]));
        const rm=new Map(remote.map(x=>[String(x.id),x]));
        const ids=[...new Set([...remote.map(x=>String(x.id)),...local.map(x=>String(x.id))])];
        const result=[];
        for(const id of ids){
          const b=bm.has(id),l=lm.has(id),r=rm.has(id);
          if(!b){
            if(l&&r){if(!equal475(lm.get(id),rm.get(id)))throw syncError483(`${path}[${id}]`);result.push(clone475(lm.get(id)))}
            else if(l)result.push(clone475(lm.get(id)));
            else if(r)result.push(clone475(rm.get(id)));
            continue;
          }
          if(!l&&!r)continue;
          if(!l&&r){if(!equal475(rm.get(id),bm.get(id)))throw syncError483(`${path}[${id}] 삭제/수정 충돌`);continue;}
          if(l&&!r){if(!equal475(lm.get(id),bm.get(id)))throw syncError483(`${path}[${id}] 수정/삭제 충돌`);continue;}
          result.push(strictMerge483(bm.get(id),lm.get(id),rm.get(id),`${path}[${id}]`));
        }
        return result;
      }
      // 할부 월별 배열 등 ID 없는 순서형 데이터는 서로 다른 동시 수정이면 병합을 시도하지 않습니다.
      throw syncError483(path);
    }
    if(isPlainObject475(base)&&isPlainObject475(local)&&isPlainObject475(remote)){
      const result={};
      const keys=new Set([...Object.keys(base),...Object.keys(local),...Object.keys(remote)]);
      for(const key of keys){
        const b=Object.prototype.hasOwnProperty.call(base,key);
        const l=Object.prototype.hasOwnProperty.call(local,key);
        const r=Object.prototype.hasOwnProperty.call(remote,key);
        if(!b){
          if(l&&r){if(!equal475(local[key],remote[key]))throw syncError483(`${path}.${key}`);result[key]=clone475(local[key])}
          else if(l)result[key]=clone475(local[key]);
          else if(r)result[key]=clone475(remote[key]);
          continue;
        }
        if(!l&&!r)continue;
        if(!l&&r){if(!equal475(remote[key],base[key]))throw syncError483(`${path}.${key} 삭제/수정 충돌`);continue;}
        if(l&&!r){if(!equal475(local[key],base[key]))throw syncError483(`${path}.${key} 수정/삭제 충돌`);continue;}
        result[key]=strictMerge483(base[key],local[key],remote[key],`${path}.${key}`);
      }
      return result;
    }
    throw syncError483(path);
  }
  window.__strictMerge483=strictMerge483;
  mergeThreeWay475=strictMerge483;
  const originalFlush483=flushCloud475;
  flushCloud475=async function(){
    try{
      const result=await originalFlush483.apply(this,arguments);
      if(!isSyncDirty421()&&localEditSerial475<=savedEditSerial475)hideSyncProblem483();
      return result;
    }catch(error){
      if(error?.code==='SYNC_CONFLICT_483'||error?.code==='SYNC_INTEGRITY_483')syncProblem483(error.message);
      throw error;
    }
  };
  // 처음부터 로그인 자료를 확인하지 못한 경우 UI 편집을 차단합니다.
  // 서버 데이터가 없는 경우 로컬 자동 업로드 금지. 명시적인 신규 계정 생성만 허용합니다.
  async function initializeEmptyCloud483(){
    if(!currentFirebaseUser||!firebaseDb)return;
    if(!confirm('Firebase에 가계부가 없는 새 계정임을 확인했나요? 이 기기의 현재 자료를 신규 Firebase 가계부로 생성합니다. 기존 Firebase 자료를 덮어쓰지는 않습니다.'))return;
    try{
      const ref=cloudDocRef();
      const snapshot=clone475(state);
      const desiredHash=stateHash421(normalizeState(snapshot));
      await firebaseDb.runTransaction(async tx=>{
        const current=await tx.get(ref);
        if(current.exists)throw new Error('방금 서버에 자료가 생성됐습니다. 다시 최신본을 확인해주세요.');
        tx.set(ref,{state:snapshot,updatedAt:firebase.firestore.FieldValue.serverTimestamp(),clientUpdatedAt411:Date.now(),clientId:CLIENT_ID,email:currentFirebaseUser.email||'',
          [SYNC_REV_FIELD_421]:1,[SYNC_HASH_FIELD_421]:desiredHash,[SYNC_WRITER_FIELD_421]:CLIENT_ID,[SYNC_GUARD_TIME_FIELD_421]:firebase.firestore.FieldValue.serverTimestamp(),syncProtocol483:483,syncProof483:'v483_'+Date.now()+'_'+Math.random().toString(36).slice(2)});
      });
      window.__dirtyAtLoad483=false;
      await handleAuthState(currentFirebaseUser);
    }catch(e){lockBoot483('신규 계정 생성 보류',e.message,[{label:'서버 다시 확인',primary:true,onClick:()=>handleAuthState(currentFirebaseUser)}]);}
  }
  function finishAuthenticatedBoot483(){
    if(!window.__privacyReady4840||!window.__privacyConfirmAccess4840?.(currentFirebaseUser?.uid))throw new Error('공통 잠금 설정 또는 인증이 아직 확인되지 않았습니다.');
    cloudMasterReady458=true;cloudInitialized=true;
    clearSyncDirty421();
    hideSyncProblem483();
    setCloudStatus('online','Firebase 최신자료 확인 완료',currentFirebaseUser?.email||'');
    releaseBoot483();
    if(cloudUnsubscribe){try{cloudUnsubscribe()}catch(_){ }cloudUnsubscribe=null}
    const ref=cloudDocRef();if(!ref)return;
    cloudUnsubscribe=ref.onSnapshot({includeMetadataChanges:true},doc=>{
      if(doc.metadata?.fromCache||doc.metadata?.hasPendingWrites||!doc.exists||!doc.data()?.state)return;
      // 다른 탭이 revision 없이 state만 덮는 예외까지 검출합니다.
      const d=doc.data();
      try{
        verifyRemoteIntegrity483(d);
        if(!cloudBaseState475||cloudRevision475(d)>cloudBaseRevision475||!statesEqual411(normalizeState(d.state),cloudBaseState475)){
          if(localEditSerial475>savedEditSerial475||isSyncDirty421()||saveLoopRunning475){remoteWaiting475=d;return;}
          if(!statesEqual411(normalizeState(d.state),state))applyServer475(d,'다른 기기 서버 최신 변경');
          else setCloudBase475(d);
        }
      }catch(error){syncProblem483(error.message||'서버 자료 검증에 실패했습니다.');}
    },error=>{
      setCloudStatus('','실시간 동기화 연결 문제',error.message||'서버 연결을 확인해주세요.');
    });
  }
  handleAuthState=async function(user){
    const epoch=++authEpoch;
    currentFirebaseUser=user||null;
    updateAuthUI();
    if(user&&bootReleased&&(localEditSerial475>savedEditSerial475||isSyncDirty421())){
      syncProblem483('이 기기의 저장 대기 변경사항이 있어 서버본을 즉시 덮어 표시하지 않습니다. 먼저 기기 자료를 백업해주세요.');
      return;
    }
    if(cloudUnsubscribe){try{cloudUnsubscribe()}catch(_){ }cloudUnsubscribe=null}
    cloudBaseState475=null;cloudBaseRevision475=0;cloudBaseHash475='';cloudBaseRawHash485='';
    cloudMasterReady458=false;cloudInitialized=false;
    localEditSerial475=0;savedEditSerial475=0;saveLoopRequested475=false;remoteWaiting475=null;
    if(!user){
      setCloudStatus('','로그인 필요','클라우드 최신본을 확인하려면 로그인해주세요.');
      lockBoot483('Firebase 로그인 필요','최신 가계부를 불러오려면 기존 계정으로 로그인해주세요.',[
        {label:'로그인',primary:true,onClick:()=>openAuthModal('login')}
      ]);
      return;
    }
    lockBoot483('잠금 설정 확인 중','공통 잠금 설정을 확인하고 있어요.');
    setCloudStatus('syncing','서버 최신자료 확인 중',user.email||'');
    try{
      const stillCurrent=()=>epoch===authEpoch&&currentFirebaseUser?.uid===user.uid;
      if(!window.__privacyReady4840||typeof window.__privacyBoot4836!=='function')throw new Error('잠금 모듈을 시작하지 못했습니다. 새로고침해 주세요.');
      const data=await window.__privacyBoot4836(()=>initializeCloudBase475({apply:false,startup:true}),stillCurrent,()=>lockBoot483('Firebase 최신자료 확인 중','서버 데이터를 직접 확인하고 있습니다. 확인이 끝나면 최신 가계부를 표시합니다.'));
      if(!stillCurrent())return;
      if(data){
        if(!window.__privacyConfirmAccess4840?.(user.uid))throw new Error('잠금 설정 또는 인증을 확인하지 못했습니다. 가계부 자료를 반영하지 않았습니다.');
        applyServer475(data,'47.83 검증한 서버 최신본');finishAuthenticatedBoot483();
      }
    }catch(error){
      if(epoch!==authEpoch)return;
      cloudMasterReady458=false;cloudInitialized=false;
      if(error?.code==='EMPTY_CLOUD_483'){
        lockBoot483('Firebase에 저장된 가계부 없음','서버에 기준자료가 없어요. 기존 기기 자료는 자동 업로드하지 않습니다. 새 계정일 때만 직접 생성해주세요.',[
          {label:'서버 다시 확인',onClick:()=>handleAuthState(currentFirebaseUser)},
          {label:'새 계정 가계부 생성',primary:true,onClick:initializeEmptyCloud483}
        ]);
      }else{
        const stage=window.__privacyBootStage4839==='policy'?'잠금 설정': '가계부 최신자료';
        const reason=error?.message||'서버 연결을 확인해주세요.';
        const code=error?.code?' ('+error.code+')':'';
        lockBoot483(stage+' 확인 실패',reason+code,[
          {label:'서버 다시 확인',primary:true,onClick:()=>handleAuthState(currentFirebaseUser)},
          ...(window.__privacyBoot4836&&!window.__privacyBackupAllowed4836?.()?[]:[{label:'기기 자료 JSON 백업',onClick:localBackup483}])
        ]);
      }
      setCloudStatus('','서버 확인 전 · 편집 보호 중',error?.message||'');
    }
  };
  const scheduleBefore483=scheduleCloudSave;
  scheduleCloudSave=function(){
    if(currentFirebaseUser&&!cloudMasterReady458){
      // 이 경로에 들어올 수 있는 레거시 자동수정은 서버 확인 없이 업로드하지 않습니다.
      try{safeStateLocalWrite476()}catch(_){ }
      return;
    }
    return scheduleBefore483.apply(this,arguments);
  };
  // 통계 탭은 진입할 때 계산해 시작 로딩의 불필요한 계산을 줄입니다.
  if(typeof renderStatistics==='function'){
    const renderStatsBefore483=renderStatistics;
    renderStatistics=function(...args){
      const panel=document.getElementById('statistics');
      if(panel&&!panel.classList.contains('active'))return;
      return renderStatsBefore483.apply(this,args);
    };
  }
  // 미동기화 상태의 기본적인 화면 잠금은 서버 확인 전에도 표시됩니다.
  lockBoot483('잠금 설정 확인 중','공통 잠금 설정을 확인하고 있어요.');
  window.addEventListener('online',()=>{
    if(currentFirebaseUser&&!cloudMasterReady458&&!pendingUnsaved483&&!bootReleased)handleAuthState(currentFirebaseUser);
  });
  // Never leave a non-responsive full-screen loading overlay without an action.
  setTimeout(()=>{
    if(bootReleased||!overlay||overlay.hidden||document.getElementById('privacyLockDlg')?.open||window.__privacyAuthRunning4839?.())return;
    const waiting=headline?.textContent||'';
    if(overlay.dataset.phase==='loading'||waiting.includes('확인 중')){
      lockBoot483('Firebase 연결이 지연되고 있어요',
        '서버 최신자료를 아직 확인하지 못했습니다. 과거 자료를 대신 불러오거나 저장하지 않습니다. 인터넷 연결 후 다시 확인해주세요.',[
        {label:'서버 다시 확인',primary:true,onClick:()=>{
          if(currentFirebaseUser)handleAuthState(currentFirebaseUser);
          else initFirebase().then(()=>{
            if(firebaseAuth?.currentUser)handleAuthState(firebaseAuth.currentUser);
          });
        }},
        ...(window.__privacyBoot4836&&!window.__privacyBackupAllowed4836?.()?[]:[{label:'기기 자료 백업',onClick:localBackup483}])
      ]);
    }
  },8500);
  // Later migration scripts still reassign these globals; 47.94 reactivates this
  // verified implementation *after* they have all loaded.
  window.__verifiedSyncCore484={
    auth:handleAuthState,
    serverGet:serverSnapshot475,
    initialize:initializeCloudBase475,
    strictMerge:strictMerge483,
    showConflict:syncProblem483,
    hideConflict:hideSyncProblem483,
    verify:verifyRemoteIntegrity483
  };
})();

;

/* ---- [197] v4784-final-verified-sync ---- */
(function(){
  'use strict';
  const verified=window.__verifiedSyncCore484;
  if(!verified){
    console.error('47.94 Firebase 검증 동기화 설치 실패: 서버 확인 및 저장이 잠겼습니다.');
    // If code is incomplete, block app activity rather than claim the old path is safe.
    window.__ledgerSyncSafe484=false;
    return;
  }
  let blocked=false;
  let failedMessage='';
  let saving=null;
  window.__ledgerSyncSafe484=true;
  function cloudSafeError(reason){
    const err=new Error(reason||'Firebase 저장 안전성 검사를 통과하지 못했습니다.');
    err.code='SYNC_BLOCKED_484';return err;
  }
  function isConflict(error){return /SYNC_CONFLICT_483|SYNC_INTEGRITY_483|SYNC_BLOCKED_484|UNSAVED_SESSION_483/.test(String(error?.code||''));}
  function block(error){
    blocked=true;
    failedMessage=String(error?.message||'저장 충돌이 발견되었습니다. 기기 자료를 백업하세요.');
    verified.showConflict(failedMessage);
  }
  // Do not perform the same expensive card/account/budget renders repeatedly while
  // the verified Firebase boot overlay is still showing. One full render follows
  // verified server application, and ordinary user edits still render immediately.
  const bootRenderers484=[
    'renderTop','renderPurchases','renderPayments','renderAccounts',
    'renderRecurring','renderDebts','renderBudget','renderCategoryManager','renderStatistics'
  ];
  for(const key of bootRenderers484){
    const existing=window[key];
    if(typeof existing!=='function')continue;
    window[key]=function(...args){
      const overlay=document.getElementById('verifiedBoot483');
      if(overlay&&!overlay.hidden&&!cloudMasterReady458)return;
      return existing.apply(this,args);
    };
  }
  // The old app re-declared these functions after the 47.83 installer. Bind the verified
  // implementations last so auth, server reads and merge all share one authoritative path.
  serverSnapshot475=verified.serverGet;
  initializeCloudBase475=verified.initialize;
  mergeThreeWay475=verified.strictMerge;
  // All auxiliary server reads must also be server-only, never an unmarked cached snapshot.
  cloudMasterServerGet458=async function(ref){
    const snap=await ref.get({source:'server'});
    if(snap?.metadata?.fromCache||snap?.metadata?.hasPendingWrites)throw cloudSafeError('Firebase 최신본을 서버에서 확인하지 못했습니다.');
    return snap;
  };

  const previousAuth=verified.auth;
  handleAuthState=async function(user){
    if(!user){blocked=false;failedMessage='';}
    const result=await previousAuth.call(this,user);
    if(user&&cloudMasterReady458&&!isSyncDirty421()){
      blocked=false;failedMessage='';
      verified.hideConflict();
    }
    return result;
  };

  const previousCommit=commitLocalChanges475;
  commitLocalChanges475=async function(...args){
    if(blocked)throw cloudSafeError(failedMessage);
    if(!currentFirebaseUser||!cloudMasterReady458)throw cloudSafeError('Firebase 서버 최신본을 확인한 뒤 저장할 수 있습니다.');
    try{return await previousCommit.apply(this,args)}
    catch(error){if(isConflict(error))block(error);throw error;}
  };
  const previousFlush=flushCloud475;
  flushCloud475=function(...args){
    if(blocked)return Promise.reject(cloudSafeError(failedMessage));
    if(!cloudMasterReady458||!currentFirebaseUser)return Promise.resolve();
    if(saving)return saving;
    const task=Promise.resolve().then(()=>previousFlush.apply(this,args));
    saving=task.catch(error=>{
      if(isConflict(error))block(error);
      throw error;
    }).finally(()=>{saving=null;});
    return saving;
  };
  const previousSchedule=scheduleCloudSave;
  scheduleCloudSave=function(...args){
    // Firebase has to be the single source of truth; never upload a previous device cache
    // while authentication / server validation is unfinished or a conflict is unresolved.
    if(blocked||!cloudMasterReady458||!currentFirebaseUser){
      try{safeStateLocalWrite476()}catch(_){ }
      if(blocked){setCloudStatus('','데이터 충돌 · 저장 중지',failedMessage);}
      return;
    }
    return previousSchedule.apply(this,args);
  };
  const previousDirect=writeCloudMaster458;
  writeCloudMaster458=async function(...args){
    if(blocked||!cloudMasterReady458)throw cloudSafeError(failedMessage||'Firebase 서버 최신본 확인이 필요합니다.');
    return previousDirect.apply(this,args);
  };
  // A second legacy cloud subscriber sometimes processes changes in the online listener.
  // Revalidate before routing it to the current server-base code.
  processCloudMasterSnapshot458=async function(data){
    if(!data?.state||blocked)return;
    try{
      verified.verify(data);
      const revision=cloudRevision475(data);
      if(cloudBaseRevision475>0&&revision<cloudBaseRevision475){
        throw cloudSafeError('서버의 저장 버전이 이전 버전으로 돌아갔습니다. 자동 반영하지 않았습니다.');
      }
      if(localEditSerial475>savedEditSerial475||isSyncDirty421()||saveLoopRunning475){remoteWaiting475=data;return;}
      if(!statesEqual411(normalizeState(data.state),state))applyServer475(data,'검증된 Firebase 최신 변경');
      else setCloudBase475(data);
    }catch(error){block(error);}
  };
  async function verifiedReload484(){
    if(!currentFirebaseUser||!cloudMasterReady458)throw cloudSafeError('Firebase 최신본 확인이 먼저 필요합니다.');
    if(blocked)throw cloudSafeError(failedMessage);
    if(localEditSerial475>savedEditSerial475||isSyncDirty421()){
      await flushCloud475();
      if(localEditSerial475>savedEditSerial475||isSyncDirty421())throw cloudSafeError('아직 저장하지 못한 기기 변경사항이 있습니다. 현재 화면을 덮어쓰지 않았습니다.');
    }
    const checkpoint=localEditSerial475;
    const snap=await serverSnapshot475();
    if(!snap?.exists||!snap.data()?.state)throw cloudSafeError('Firebase 저장된 자료를 확인하지 못했습니다.');
    const data=snap.data();verified.verify(data);
    if(cloudBaseRevision475>0&&cloudRevision475(data)<cloudBaseRevision475)throw cloudSafeError('서버의 저장 버전이 더 오래되었습니다.');
    if(localEditSerial475!==checkpoint||isSyncDirty421())throw cloudSafeError('확인 도중 새로운 수정이 발생했습니다. 화면을 덮어쓰지 않았습니다.');
    if(!statesEqual411(normalizeState(data.state),state))applyServer475(data,'서버 직접 조회 확인');
    else setCloudBase475(data);
    setCloudStatus('online','Firebase 최신본 확인 완료',currentFirebaseUser.email||'');
    return true;
  }
  recheckCloudSync411=async function(){
    try{await verifiedReload484();}
    catch(error){if(isConflict(error))block(error);else setCloudStatus('','Firebase 재확인 실패',error.message);alert(error.message||'Firebase 최신본을 확인할 수 없습니다.');}
  };
  refreshLatestData412=recheckCloudSync411;
  saveLatestData412=async function(){
    const button=document.getElementById('saveLatestButton412');
    const old=button?.textContent||'최신자료 저장';
    if(button){button.disabled=true;button.textContent='저장 중…';}
    try{
      if(!currentFirebaseUser||!cloudMasterReady458)throw cloudSafeError('서버 최신본을 확인한 뒤 저장할 수 있습니다.');
      if(blocked)throw cloudSafeError(failedMessage);
      if(stateHash421(normalizeState(state))!==String(cloudBaseHash475||''))scheduleCloudSave();
      await flushCloud475();
      await verifiedReload484();
      if(button)button.textContent='저장 완료';
    }catch(error){if(isConflict(error))block(error);if(button)button.textContent='저장 실패';alert('저장 확인 실패: '+(error.message||'알 수 없는 오류'));}
    finally{setTimeout(()=>{if(button){button.disabled=false;button.textContent=old;}},900);}
  };
  forceCloudUpload=async function(){
    try{
      if(stateHash421(normalizeState(state))!==String(cloudBaseHash475||''))scheduleCloudSave();
      await flushCloud475();
      await verifiedReload484();
      alert('Firebase 최신자료로 저장 및 확인했습니다.');
    }catch(error){if(isConflict(error))block(error);alert('안전 저장 실패: '+(error.message||'확인 필요'));}
  };
  // The original transaction performs a server read and a strict three-way merge.
  // Expose small diagnostics for local tests; never expose or alter private account data.
  window.__ledgerSyncStatus484=()=>({
    installed:window.__ledgerSyncSafe484===true,
    serverVerified:Boolean(cloudMasterReady458&&currentFirebaseUser),
    blocked,
    revision:Number(cloudBaseRevision475||0),
    pending:Boolean(isSyncDirty421()||localEditSerial475>savedEditSerial475)
  });
  // Keep version text consistent even when older display timers fire later.
  // Older status timers must never announce a successful cloud save before server
  // verification (or after a conflict has blocked further writes).
  const statusBefore485=setCloudStatus;
  setCloudStatus=function(mode,title,subtitle){
    const successLike=/저장 완료|자동 동기화 중|최신자료 사용 중|최신자료 확인 완료|클라우드 최신자료 확인/;
    if(blocked&&successLike.test(String(title||''))){
      return statusBefore485('','데이터 충돌 · 저장 중지',failedMessage||'기기 자료를 백업하고 Firebase 상태를 다시 확인하세요.');
    }
    if(currentFirebaseUser&&!cloudMasterReady458&&successLike.test(String(title||''))){
      return statusBefore485('','Firebase 최신자료 확인 전 · 저장 보류','Firebase 서버의 최신본을 확인하기 전에는 저장하지 않습니다.');
    }
    return statusBefore485(mode,title,subtitle);
  };
  function version484(){
    document.title='가계부 52차';
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent='52차');
    const box=[...document.querySelectorAll('#settings .settings-box')].find(el=>el.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    const badge=box?.querySelector('.badge');if(badge)badge.textContent='현재 버전 52차';
  }
  version484();
  window.addEventListener('pageshow',version484);
  window.addEventListener('load',version484);
  [500,1600,3700,8000,13000].forEach(ms=>setTimeout(version484,ms));
})();
;

