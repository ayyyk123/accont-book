/*! 가계부 스크립트: 13-loans-debts-reminders — 대출 지출 제외·임시 카드결제·받을 돈 알림·이체예정 정산(v443~v454) */
/* ---- [101] v443-loan-expense-exclusion-script ---- */
// ===== 44.4차: 대여금은 통장잔액·받을 돈에는 반영하고 생활비·소비통계에서는 제외 =====
function isLoanExpense443(flow,targetState=state){
  if(!flow||flow.type!=='expense')return false;
  if(flow.subCategory==='대여금'||flow.majorCategory==='대여금')return true;
  const debtId=flow.debtId||'';
  if(!debtId)return false;
  const debt=(targetState?.debts||[]).find(item=>item.id===debtId);
  return Boolean(debt&&debt.type==='receivable'&&(!debt.sourceCashflowId||debt.sourceCashflowId===flow.id));
}

function repairLoanExpenseExclusion443(targetState){
  const target=targetState||state;
  let changed=0;
  (Array.isArray(target?.cashflows)?target.cashflows:[]).forEach(flow=>{
    if(isLoanExpense443(flow,target)){
      if(flow.excludeFromExpense388!==true){flow.excludeFromExpense388=true;changed++;}
      if(flow.loanExpenseExcluded443!==true){flow.loanExpenseExcluded443=true;changed++;}
      return;
    }
    // 44.4이 붙인 제외표시만 되돌립니다. 투자지출 등 다른 제외사유는 건드리지 않습니다.
    if(flow.loanExpenseExcluded443===true){
      delete flow.loanExpenseExcluded443;
      changed++;
      if(flow.excludeFromExpense388===true&&!flow.investmentExpenseId388&&!flow.investmentTreatment406&&!flow.investmentExpensePayment388){
        delete flow.excludeFromExpense388;
        changed++;
      }
    }
  });
  return changed;
}

// 로컬·백업·클라우드에서 자료를 읽을 때 기존 대여금도 자동으로 소비 제외 상태로 보정합니다.
const normalizeStateBefore443=normalizeState;
normalizeState=function(raw){
  const normalized=normalizeStateBefore443(raw);
  repairLoanExpenseExclusion443(normalized);
  return normalized;
};

// 새 대여금/수정 대여금도 저장 직전에 동일하게 보정합니다.
const saveStateBefore443=saveState;
saveState=function(){
  repairLoanExpenseExclusion443(state);
  return saveStateBefore443.apply(this,arguments);
};

// 목적자금이 선택되어 있어도 대여금은 목적자금 사용액으로 차감하지 않습니다.
const purposeMonthExpenseRowsBefore443=purposeMonthExpenseRows282;
purposeMonthExpenseRows282=function(fundId,month){
  return purposeMonthExpenseRowsBefore443(fundId,month).filter(row=>{
    const raw=row.kind==='purchase'
      ?purchaseById(row.id)
      :(state.cashflows||[]).find(item=>item.id===row.id);
    return !raw?.excludeFromExpense388;
  });
};
purposeSpent282=function(fundId,month){
  return purposeMonthExpenseRows282(fundId,month).reduce((sum,row)=>sum+Number(row.amount||0),0);
};
purposeSpent=function(fundId,month){return purposeSpent282(fundId,month)};

if(typeof actualPurposeSpentMonth389==='function'){
  actualPurposeSpentMonth389=function(month){
    const card=(state.purchases||[])
      .filter(row=>purposeFundById(row.budgetSource||'')&&!row.excludeFromExpense388)
      .reduce((sum,row)=>sum+(typeof purchaseBudgetAmountForMonth414==='function'?purchaseBudgetAmountForMonth414(row,month):((row.date||'').slice(0,7)===month?Number(row.totalAmount||0):0)),0);
    const account=(state.cashflows||[])
      .filter(row=>row.type==='expense'&&(row.date||'').slice(0,7)===month&&purposeFundById(row.budgetSource||'')&&!row.excludeFromExpense388)
      .reduce((sum,row)=>sum+Number(row.amount||0),0);
    return card+account;
  };
}

// 일자 조회에서도 상단 '소비'에 대여금이 다시 섞이지 않도록 맞춥니다.
const mainDateMetricsBefore443=mainDateMetrics361;
mainDateMetrics361=function(){
  const result=mainDateMetricsBefore443();
  if(!result)return result;
  const month=result.month;
  const exact=result.exact;
  const cardConsumption=(state.purchases||[])
    .filter(row=>!row.excludeFromExpense388&&(row.date||'').slice(0,7)===month&&(row.date||'')<=exact)
    .reduce((sum,row)=>sum+Number(row.totalAmount||0),0);
  const direct=(state.cashflows||[])
    .filter(row=>row.type==='expense'&&!row.excludeFromExpense388&&(row.date||'').slice(0,7)===month&&(row.date||'')<=exact)
    .reduce((sum,row)=>sum+Number(row.amount||0),0);
  return {...result,consumption:cardConsumption+direct};
};

// All 월 총내역의 '소비' 요약도 소비 제외 거래는 합계에서 뺍니다.
// 거래 행 자체와 실제 통장 증감은 그대로 남습니다.
renderAllSummary310=function(rows){
  const element=document.getElementById('purchaseListSummary275');
  if(!element)return;
  const incomes=(rows||[]).filter(row=>row.flowType==='income');
  const deposits=(rows||[]).filter(row=>row.flowType==='deposit');
  const withdrawals=(rows||[]).filter(row=>row.flowType==='withdrawal');
  const expenseOutflows=(rows||[]).filter(row=>row.flowType==='expense');
  const expenses=expenseOutflows.filter(row=>!row.raw?.excludeFromExpense388);
  const sum=list=>list.reduce((total,row)=>total+Number(row.amount||0),0);
  const incomeTotal=sum(incomes);
  const depositTotal=sum(deposits);
  const withdrawalTotal=sum(withdrawals);
  const expenseTotal=sum(expenses);
  const expenseOutflowTotal=sum(expenseOutflows);
  const net=incomeTotal+depositTotal-withdrawalTotal-expenseOutflowTotal;
  element.innerHTML=
    `<span class="summary-chip-275">전체 <b>${(rows||[]).length}건</b></span>`+
    `<span class="summary-chip-275">소득 <b class="all-flow-positive-310">${incomes.length}건 · ${won(incomeTotal)}</b></span>`+
    `<span class="summary-chip-275">통장입금 <b class="all-flow-deposit-353">${deposits.length}건 · ${won(depositTotal)}</b></span>`+
    `<span class="summary-chip-275">통장출금 <b class="all-flow-withdrawal-354">${withdrawals.length}건 · ${won(withdrawalTotal)}</b></span>`+
    `<span class="summary-chip-275">소비 <b class="all-flow-negative-310">${expenses.length}건 · ${won(expenseTotal)}</b></span>`+
    `<span class="summary-chip-275">통장 증감 <b class="${net>=0?'all-flow-positive-310':'all-flow-negative-310'}">${net>=0?'+':'-'}${won(Math.abs(net))}</b></span>`;
};

// 대여금 입력 중 예산 미리보기에서도 생활비 차감액을 0원으로 표시합니다.
const enteredBudgetDeductionBefore443=enteredBudgetDeduction391;
enteredBudgetDeduction391=function(kind,source){
  if(kind==='cashflow'&&document.getElementById('cashflowType')?.value==='expense'){
    const major=document.getElementById('cashflowMajor');
    const sub=document.getElementById('cashflowSub');
    const majorName=major?.options?.[major.selectedIndex]?.textContent?.trim()||'';
    const subName=sub?.options?.[sub.selectedIndex]?.textContent?.trim()||'';
    if(majorName==='대여금'||subName==='대여금')return 0;
  }
  return enteredBudgetDeductionBefore443(kind,source);
};

document.addEventListener('change',event=>{
  const id=event.target?.id||'';
  if(id==='cashflowMajor'||id==='cashflowSub'){
    try{updateBudgetBalancePreview391('cashflow');}catch(error){}
  }
});

// All > 월 총내역 아래의 중복 거래입력 버튼은 제거합니다.
// 상단 '거래등록'(모바일 '+ 입력')은 그대로 사용합니다.
function removeMonthlyEntryButtons443(){
  const section=document.querySelector('#purchases [data-collapse-title320="월 총내역"]');
  const actions=section?.querySelector(':scope > .section-head > .actions');
  if(actions)actions.remove();
}

repairLoanExpenseExclusion443(state);
removeMonthlyEntryButtons443();
try{renderTop();renderAll();}catch(error){console.warn('44.4 대여금 소비제외 화면 갱신 오류',error)}
window.addEventListener('load',()=>setTimeout(()=>{
  repairLoanExpenseExclusion443(state);
  removeMonthlyEntryButtons443();
  try{renderTop();renderAll();}catch(error){}
},0));
;

/* ---- [102] v444-loan-expense-save-order-fix-script ---- */
// ===== 44.4차: 대여금 수정 저장 직후 소비 제외가 풀렸다가 다시 적용되는 현상 수정 =====
// 40.6차 투자처리 정리 함수가 일반 대여금의 excludeFromExpense388까지 지우던 순서 충돌을 보정합니다.
// 투자처리 정리가 끝난 직후 대여금 제외표시를 다시 확인한 다음 실제 저장 단계로 넘어가게 합니다.
if(typeof reconcileInvestmentTreatment406==='function'&&typeof repairLoanExpenseExclusion443==='function'){
  const reconcileInvestmentTreatmentBefore444=reconcileInvestmentTreatment406;
  reconcileInvestmentTreatment406=function(){
    const result=reconcileInvestmentTreatmentBefore444.apply(this,arguments);
    repairLoanExpenseExclusion443(state);
    return result;
  };
}

// 현재 메모리 상태도 한 번 맞춰 두되, 금액/분류/받을 돈 연결 자체는 건드리지 않습니다.
try{
  repairLoanExpenseExclusion443(state);
  renderTop();
  renderAll();
}catch(error){
  console.warn('44.4 대여금 저장순서 보정 화면 갱신 오류',error);
}
;

/* ---- [103] v445-temporary-card-payment-script ---- */
// ===== 44.7차: 임시계정 + 카드값 통장거래 통합 =====
function temporaryFlows445({includeFuture=false}={}){
  return (state.cashflows||[]).filter(flow=>(flow.type==='deposit'||flow.type==='withdrawal')&&flow.counterpartyType==='temporary'&&(includeFuture||(flow.date||'')<=today()));
}
function temporaryBalance445(){return temporaryFlows445().reduce((sum,flow)=>sum+(flow.type==='withdrawal'?Number(flow.amount||0):-Number(flow.amount||0)),0)}
function temporaryHistoryRows445(){
  let balance=0;
  return temporaryFlows445({includeFuture:true}).slice().sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.id||'').localeCompare(String(b.id||''))).map(flow=>{const delta=flow.type==='withdrawal'?Number(flow.amount||0):-Number(flow.amount||0);balance+=delta;return {flow,delta,balance}}).reverse();
}
function ensureTemporaryAccountOption445(){
  const select=document.getElementById('cashflowCounterpartyType354');if(!select)return;
  if(![...select.options].some(option=>option.value==='temporary')){const option=document.createElement('option');option.value='temporary';option.textContent='임시계정 (미확인 금액)';select.appendChild(option)}
}
const normalizeMovementBefore445=normalizeMovement354;
normalizeMovement354=function(flow={}){
  if((flow.type==='deposit'||flow.type==='withdrawal')&&flow.counterpartyType==='temporary')return {...flow,type:flow.type,targetAccountId:'',majorCategory:'',subCategory:'',majorCategoryId:'',subCategoryId:'',budgetSource:'personal',excludeFromIncome:true,counterpartyType:'temporary',counterpartyAccountId:'',investmentId:'',investmentType:'',investmentPrincipalReturn:0,investmentProfit:0,investmentLoss:0};
  return normalizeMovementBefore445(flow);
};
const movementCounterpartyNameBefore445=movementCounterpartyName354;
movementCounterpartyName354=function(flow){if(flow?.counterpartyType==='temporary')return '임시계정';return movementCounterpartyNameBefore445(flow)};
const updateCashflowMovementUIBefore445=updateCashflowMovementUI354;
updateCashflowMovementUI354=function(){
  ensureTemporaryAccountOption445();
  const type=movementType354(),counterparty=movementCounterparty354();
  if((type==='deposit'||type==='withdrawal')&&counterparty==='temporary'){
    const ids=['cashflowCashAccountWrap354','cashflowInvestmentTypeWrap354','cashflowInvestmentWrap354','cashflowInvestmentReturnWrap354'];ids.forEach(id=>{const el=document.getElementById(id);if(el)el.style.display='none'});
    const wrap=document.getElementById('cashflowCounterpartyTypeWrap354');if(wrap)wrap.style.display='block';
    const amount=document.getElementById('cashflowAmount');if(amount)amount.readOnly=false;
    const label=document.getElementById('cashflowAmountLabel354');if(label)label.textContent=type==='deposit'?'입금 금액':'출금 금액';
    return;
  }
  return updateCashflowMovementUIBefore445();
};
function openTemporaryMovement445(type='withdrawal'){
  ensureTemporaryAccountOption445();openCashflowModal(type);
  setTimeout(()=>{ensureTemporaryAccountOption445();const select=document.getElementById('cashflowCounterpartyType354');if(select)select.value='temporary';const description=document.getElementById('cashflowDescription');if(description&&!description.value.trim())description.value=type==='deposit'?'통장 입금 · 임시계정 보관':'통장 출금 · 임시계정 차감';updateCashflowMovementUI354()},0);
}
function ensureTemporaryHistoryModal445(){
  let dialog=document.getElementById('temporaryHistoryModal445');if(dialog)return dialog;
  dialog=document.createElement('dialog');dialog.id='temporaryHistoryModal445';dialog.innerHTML=`<div class="modal"><div class="modal-head"><h2>임시계정 내역</h2><button type="button" class="icon-btn" onclick="closeDialog('temporaryHistoryModal445')" aria-label="닫기">×</button></div><div class="notice" style="margin-bottom:12px"><b>실제 통장 잔액만 먼저 맞출 때 쓰는 미확인 금액 보관함입니다.</b><br>생활비·소득·전체 통장 자산합계에는 포함되지 않습니다. 원인을 찾으면 해당 거래를 수정해 실제 거래로 바꾸거나 삭제 후 실제 거래를 입력하세요.</div><div class="temporary-history-summary-445" id="temporaryHistorySummary445"></div><div id="temporaryHistoryList445"></div><div class="form-actions"><button type="button" class="small-btn" onclick="openTemporaryMovement445('deposit')">+ 통장 입금</button><button type="button" class="small-btn primary" onclick="openTemporaryMovement445('withdrawal')">+ 통장 출금</button><button type="button" class="ghost-btn" onclick="closeDialog('temporaryHistoryModal445')">닫기</button></div></div>`;document.body.appendChild(dialog);return dialog;
}
function renderTemporaryHistory445(){
  ensureTemporaryHistoryModal445();const summary=document.getElementById('temporaryHistorySummary445'),list=document.getElementById('temporaryHistoryList445');if(!summary||!list)return;
  const rows=temporaryHistoryRows445(),current=temporaryBalance445();summary.innerHTML=`<span class="account-history-chip-364">현재 미확인 잔액 <b>${signedWon279(current)}</b></span><span class="account-history-chip-364">등록 <b>${rows.length}건</b></span>`;
  list.innerHTML=rows.length?rows.map(({flow,delta,balance})=>{const account=accountById(flow.accountId),title=flow.description||(flow.type==='withdrawal'?'미확인 통장 출금':'미확인 통장 입금'),direction=flow.type==='withdrawal'?`${account?.name||'통장'} → 임시계정`:`임시계정 → ${account?.name||'통장'}`;return `<div class="temporary-history-row-445"><span>${esc(flow.date||'')}</span><span class="temporary-history-main-445"><b>${esc(title)}</b><small>${esc(direction)}${flow.memo?` · ${esc(flow.memo)}`:''}</small></span><span class="temporary-history-amount-445 ${delta>=0?'positive':'negative'}">${delta>=0?'+':'-'}${won(Math.abs(delta))}</span><span class="temporary-history-balance-445">임시잔액 ${signedWon279(balance)} · <button type="button" class="mini-link" onclick="editCashflow('${flow.id}')">수정</button> <button type="button" class="mini-link" onclick="deleteCashflow('${flow.id}')">삭제</button></span></div>`}).join(''):'<div class="empty">임시계정에 보관 중인 금액이 없습니다.</div>';
}
function openTemporaryHistory445(){renderTemporaryHistory445();openDialog('temporaryHistoryModal445')}
function renderTemporaryAccountCard445(){
  const list=document.getElementById('accountCards');if(!list)return;list.querySelector('.temporary-account-card-445')?.remove();const totalCard=list.querySelector('.total-card'),balance=temporaryBalance445(),count=temporaryFlows445().length,card=document.createElement('div');
  card.className='line-row temporary-account-card-445 account-no-quick-389';card.setAttribute('role','button');card.tabIndex=0;card.onclick=()=>openTemporaryHistory445();card.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();openTemporaryHistory445()}};
  card.innerHTML=`<div class="line-row-title"><span class="color-dot" style="background:#d79b22"></span>임시계정 <span class="badge temporary-account-badge-445">미확인 금액</span></div><div class="line-row-value ${balance>=0?'temporary-account-positive-445':'temporary-account-negative-445'}">${signedWon279(balance)}</div><div class="line-row-meta">현재 ${count}건 · 실제 통장잔액 조정용 · 전체 통장 자산합계/생활비/소득에서 제외</div><div class="line-row-actions account-manage-actions-379"><button type="button" class="small-btn" onclick="event.stopPropagation();openTemporaryHistory445()">내역</button><button type="button" class="small-btn" onclick="event.stopPropagation();openTemporaryMovement445('deposit')">입금</button><button type="button" class="small-btn primary" onclick="event.stopPropagation();openTemporaryMovement445('withdrawal')">출금</button></div>`;
  if(totalCard)totalCard.insertAdjacentElement('afterend',card);else list.prepend(card);
}
function cardPaymentDomId445(row){const text=String(row?.cardPaymentKey445||`${row?.date||''}|${row?.title||''}|${row?.billingMonth445||''}`);let hash=2166136261;for(let i=0;i<text.length;i++){hash^=text.charCodeAt(i);hash=Math.imul(hash,16777619)}return `cardpay445_${(hash>>>0).toString(36)}`}
const cardHistoryExpanded4824=new Set();
function toggleCardPaymentDetails445(id,button){const detail=document.getElementById(id);if(!detail)return;const open=detail.hidden;detail.hidden=!open;if(open)cardHistoryExpanded4824.add(id);else cardHistoryExpanded4824.delete(id);if(button)button.setAttribute('aria-expanded',open?'true':'false')}
const accountHistoryRowHtmlBefore445=accountHistoryRowHtml364;
accountHistoryRowHtml364=function(row){
  if(!row?.cardPaymentGroup445)return accountHistoryRowHtmlBefore445(row);
  const id=cardPaymentDomId445(row),details=(row.cardDetails445||[]).slice().sort((a,b)=>String(a.purchaseDate||'').localeCompare(String(b.purchaseDate||''))||String(a.merchant||'').localeCompare(String(b.merchant||''),'ko'));
  return `<div class="account-history-card-group-445"><button type="button" class="account-history-card-button-445" aria-expanded="${cardHistoryExpanded4824.has(id)}" onclick="toggleCardPaymentDetails445('${id}',this)"><div class="account-history-row-364"><span>${esc(row.date)}</span><span class="badge card">카드값</span><span class="account-history-title-364"><b>${esc(row.title||'카드값')}</b><small>${esc(row.detail||'')}</small></span><span class="account-history-change-364 negative">-${won(Math.abs(Number(row.amount||0)))}</span><span class="account-history-balance-364">잔액 ${signedWon279(row.balanceAfter)}</span></div></button><div id="${id}" class="account-history-card-details-445" ${cardHistoryExpanded4824.has(id)?'':'hidden'}>${details.map(item=>`<div class="account-history-card-detail-row-445"><span><b>${esc(item.merchant||'카드 결제')}</b><small>${esc(item.purchaseDate||'')} · ${item.installmentMonths>1?`${item.scheduleIndex+1}/${item.installmentMonths}회`:'일시불'} · ${esc(item.billingMonth||row.billingMonth445||'')} 청구</small></span><b>${won(Number(item.amount||0))}</b></div>`).join('')}<div class="account-history-card-detail-row-445"><span><small>카드값 수정·납부상태 변경은 카드값 탭에서 관리합니다.</small></span><b>합계 ${won(Math.abs(Number(row.amount||0)))}</b></div></div></div>`;
};
const renderAccountsBefore445=renderAccounts;
renderAccounts=function(){const result=renderAccountsBefore445();ensureTemporaryAccountOption445();renderTemporaryAccountCard445();return result};
const saveStateBefore445=saveState;
saveState=function(){const result=saveStateBefore445();try{renderTemporaryAccountCard445();if(document.getElementById('temporaryHistoryModal445')?.open)renderTemporaryHistory445()}catch(error){console.warn('44.7 임시계정 화면 갱신 오류',error)}return result};
function forceVersion445(){document.title='가계부 48.52차';document.querySelectorAll('.version-pill').forEach(element=>element.textContent='48.52차');const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');if(box){const paragraph=box.querySelector('p'),badge=box.querySelector('.badge');if(paragraph)paragraph.innerHTML='<b>가계부 48.52차</b>가 적용되어 있습니다. 임시계정으로 원인 미확인 통장 차액을 보관할 수 있고, 통장 거래내역의 카드값은 카드별 결제일 합계 1건으로 표시되며 눌러 세부내역을 확인할 수 있습니다.';if(badge)badge.textContent='현재 버전 48.52차'}}
ensureTemporaryAccountOption445();forceVersion445();
window.addEventListener('load',()=>setTimeout(()=>{ensureTemporaryAccountOption445();renderTemporaryAccountCard445();forceVersion445()},0));
[100,500,1200,3000,7000].forEach(delay=>setTimeout(()=>{forceVersion445();renderTemporaryAccountCard445()},delay));
renderAccounts();
;

/* ---- [104] v446-account-history-card-sort-fix-script ---- */
// 이전 버전에서 카드값 합계행이 래퍼 요소가 되면서 42.1 날짜정렬이 일반 거래행만 이동시켜
// 카드값 행이 통장내역 상단에 남던 문제를 수정합니다. 데이터/잔액 계산은 변경하지 않습니다.
if(typeof accountHistoryRowHtml364==='function'&&!accountHistoryRowHtml364.__v446){
  const accountHistoryRowHtmlBefore446=accountHistoryRowHtml364;
  accountHistoryRowHtml364=function(row){
    const html=accountHistoryRowHtmlBefore446(row);
    if(!row?.cardPaymentGroup445)return html;
    return html.replace(
      '<div class="account-history-card-group-445"',
      `<div class="account-history-card-group-445" data-date-sort-date421="${esc(row?.date||'')}" data-date-sort-order421="${Number(row?.order||0)}"`
    );
  };
  accountHistoryRowHtml364.__v446=true;
}

// 카드값 래퍼와 일반 거래행을 같은 형제 단위로 정렬합니다.
installAccountHistorySort421=function(){
  const result=document.getElementById('accountHistoryResult364');
  if(!result)return;
  const groups=[...result.querySelectorAll('.account-history-group-364')];
  if(!groups.some(group=>group.querySelector('.account-history-row-364')))return;
  toolbarForHost421(result);

  groups.forEach(group=>{
    const rows=[...group.children].filter(element=>
      element.matches?.('.account-history-row-364,.account-history-card-group-445')
    );
    if(rows.length<2)return;

    const items=rows.map((element,index)=>{
      const innerRow=element.matches('.account-history-row-364')
        ?element
        :element.querySelector('.account-history-row-364');
      const date=
        element.dataset.dateSortDate421||
        innerRow?.dataset?.dateSortDate421||
        fullDateFromText42(innerRow?.textContent||element.textContent||'');
      const explicitOrder=
        element.dataset.dateSortOrder421??
        innerRow?.dataset?.dateSortOrder421;
      const parsedOrder=Number(explicitOrder);
      return {
        element,
        date,
        sequence:Number.isFinite(parsedOrder)?parsedOrder:index,
        original:index
      };
    });

    items.sort((a,b)=>compareDateSequence421(a,b));
    const changed=items.some((item,index)=>rows[index]!==item.element);
    if(changed)items.forEach(item=>group.appendChild(item.element));
  });
};

function forceVersion446(){
  document.title='가계부 48.52차';
  document.querySelectorAll('.version-pill').forEach(element=>element.textContent='48.52차');
  const box=[...document.querySelectorAll('#settings .settings-box')]
    .find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const paragraph=box.querySelector('p');
    const badge=box.querySelector('.badge');
    if(paragraph)paragraph.innerHTML='<b>가계부 48.52차</b>가 적용되어 있습니다. 임시계정과 카드값 결제일 합계 표시를 유지하면서, 카드값 합계행도 일반 거래와 동일하게 날짜순으로 정렬됩니다.';
    if(badge)badge.textContent='현재 버전 48.52차';
  }
}
forceVersion446();
window.addEventListener('load',()=>setTimeout(()=>{forceVersion446();if(typeof installAccountHistorySort421==='function')installAccountHistorySort421()},0));
;

/* ---- [105] v447-mobile-temporary-balance-sync-fix-script ---- */
// 44.6에서 모바일 PWA가 이전 로컬 상태를 보유하거나 이전 정규화 과정을 거친 경우
// 임시계정 거래의 counterpartyType이 cash로 남아 임시계정 잔액만 0원으로 보일 수 있었습니다.
// 데이터 삭제 없이, 이 기능이 자동으로 만든 정확한 기본 문구/표식을 가진 거래만 임시계정으로 복구합니다.
function isTemporaryMovement447(flow={}){
  if(!flow||!['deposit','withdrawal'].includes(flow.type))return false;
  if(flow.counterpartyType==='temporary'||flow.temporaryAccount445===true||flow.temporaryAccount447===true)return true;
  const description=String(flow.description||'').trim();
  const generatedDescription=
    description==='미확인 금액 임시계정 보관'||
    description==='임시계정에서 통장 입금';
  return generatedDescription&&Boolean(flow.excludeFromIncome)&&!flow.targetAccountId&&!flow.investmentId;
}
function normalizeTemporaryMovement447(flow={}){
  if(!isTemporaryMovement447(flow))return flow;
  return {
    ...flow,
    counterpartyType:'temporary',
    counterpartyAccountId:'',
    investmentId:'',
    investmentType:'',
    investmentPrincipalReturn:0,
    investmentProfit:0,
    investmentLoss:0,
    excludeFromIncome:true,
    temporaryAccount445:true,
    temporaryAccount447:true
  };
}

// 클라우드/백업/로컬 복원 시에도 임시계정 표식을 보존합니다.
if(typeof normalizeState==='function'&&!normalizeState.__v447Temporary){
  const normalizeStateBefore447=normalizeState;
  normalizeState=function(raw){
    const normalized=normalizeStateBefore447(raw);
    normalized.cashflows=(normalized.cashflows||[]).map(normalizeTemporaryMovement447);
    return normalized;
  };
  normalizeState.__v447Temporary=true;
}
if(typeof normalizeMovement354==='function'&&!normalizeMovement354.__v447Temporary){
  const normalizeMovementBefore447=normalizeMovement354;
  normalizeMovement354=function(flow={}){
    const source=normalizeTemporaryMovement447(flow);
    const normalized=normalizeMovementBefore447(source);
    return isTemporaryMovement447(source)?normalizeTemporaryMovement447(normalized):normalized;
  };
  normalizeMovement354.__v447Temporary=true;
}

// 현재 기기에 이미 로드된 상태도 즉시 복구합니다. 실제 거래 금액/통장/날짜는 건드리지 않습니다.
function repairTemporaryState447(){
  if(typeof state==='undefined'||!Array.isArray(state.cashflows))return false;
  let changed=false;
  state.cashflows=state.cashflows.map(flow=>{
    if(!isTemporaryMovement447(flow))return flow;
    const fixed=normalizeTemporaryMovement447(flow);
    if(flow.counterpartyType!=='temporary'||flow.temporaryAccount447!==true)changed=true;
    return fixed;
  });
  if(changed){
    try{safeStateLocalWrite476()}catch(error){console.warn('44.7 임시계정 로컬 복구 저장 실패',error)}
  }
  return changed;
}

// 임시계정 잔액 계산은 모바일/PC 모두 동일한 판정 함수를 사용합니다.
temporaryFlows445=function({includeFuture=false}={}){
  return (state.cashflows||[]).filter(flow=>
    isTemporaryMovement447(flow)&&
    (includeFuture||(flow.date||'')<=today())
  );
};

function refreshTemporaryUI447(){
  try{
    repairTemporaryState447();
    if(typeof renderTemporaryAccountCard445==='function')renderTemporaryAccountCard445();
    if(document.getElementById('temporaryHistoryModal445')?.open&&typeof renderTemporaryHistory445==='function')renderTemporaryHistory445();
  }catch(error){console.warn('44.7 임시계정 화면 갱신 실패',error)}
}

// Firebase에서 다른 기기 자료를 적용한 직후 모바일에서도 즉시 다시 계산합니다.
if(typeof applyCloudState411==='function'&&!applyCloudState411.__v447Temporary){
  const applyCloudStateBefore447=applyCloudState411;
  applyCloudState411=function(data){
    const result=applyCloudStateBefore447(data);
    refreshTemporaryUI447();
    setTimeout(refreshTemporaryUI447,0);
    return result;
  };
  applyCloudState411.__v447Temporary=true;
}

// PWA가 백그라운드에서 돌아왔다가 다시 열리는 경우에도 최신 로컬 상태로 재계산합니다.
window.addEventListener('focus',refreshTemporaryUI447);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshTemporaryUI447()});
window.addEventListener('pageshow',refreshTemporaryUI447);
[0,300,1000,2500,6000].forEach(delay=>setTimeout(refreshTemporaryUI447,delay));

function forceVersion447(){
  document.title='가계부 48.52차';
  document.querySelectorAll('.version-pill').forEach(element=>element.textContent='48.52차');
  const box=[...document.querySelectorAll('#settings .settings-box')]
    .find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const paragraph=box.querySelector('p');
    const badge=box.querySelector('.badge');
    if(paragraph)paragraph.innerHTML='<b>가계부 48.52차</b>가 적용되어 있습니다. 모바일 PWA에서도 임시계정 거래 표식과 잔액을 동일하게 복원·계산하며, 클라우드 반영 직후 임시계정 잔액을 다시 계산합니다. 카드값 결제일 합계/세부내역 및 날짜정렬 기능은 그대로 유지됩니다.';
    if(badge)badge.textContent='현재 버전 48.52차';
  }
}
repairTemporaryState447();
refreshTemporaryUI447();
forceVersion447();
window.addEventListener('load',()=>{refreshTemporaryUI447();forceVersion447()});
;

/* ---- [106] v448-card-payment-reminder-script ---- */
// ===== 44.8차: 카드값 결제일에는 상단에 '오늘 카드값 나가는 날' 알림 표시 =====
function cardPaymentDueDate448(card,billingMonth){
  if(!card||!/^\d{4}-\d{2}$/.test(String(billingMonth||'')))return '';
  const day=typeof clampDay==='function'
    ?clampDay(billingMonth,cardPaymentDayForMonth4806(card,billingMonth))
    :Math.max(1,Math.min(31,cardPaymentDayForMonth4806(card,billingMonth)));
  return cardPaymentDateForMonth4806(card,billingMonth);
}

function dueCardPaymentGroups448(){
  const now=today();
  const groups=new Map();
  (typeof allSchedules==='function'?allSchedules():[]).forEach(schedule=>{
    const card=schedule.card;
    if(!card||card.cardType==='debit')return;
    const billingMonth=String(schedule.billingMonth||'');
    const dueDate=cardPaymentDueDate448(card,billingMonth);
    if(!dueDate||dueDate>now)return;
    const key=`${card.id||card.name||'card'}|${billingMonth}`;
    let group=groups.get(key);
    if(!group){
      group={
        key,
        card,
        cardId:card.id||'',
        billingMonth,
        dueDate,
        accountId:card.accountId||'',
        total:0,
        unpaid:0,
        rows:0
      };
      groups.set(key,group);
    }
    const amount=Number(schedule.amount||0);
    group.total+=amount;
    if(!schedule.paid)group.unpaid+=amount;
    group.rows+=1;
  });
  return [...groups.values()]
    // 결제일 당일은 납부완료여도 하루 동안 표시. 지난 결제일은 미납만 계속 표시.
    .filter(group=>group.unpaid>0||group.dueDate===now)
    .sort((a,b)=>String(a.dueDate).localeCompare(String(b.dueDate))||String(a.card?.name||'').localeCompare(String(b.card?.name||''),'ko'));
}

function ensureCardPaymentReminder448(){
  let box=document.getElementById('cardPaymentReminder448');
  if(box)return box;
  const fixed=document.getElementById('fixedRecurringReminder422');
  const transfer=document.getElementById('transferReminder365');
  const anchor=fixed||transfer;
  if(!anchor?.parentElement)return null;
  box=document.createElement('section');
  box.id='cardPaymentReminder448';
  box.className='card-payment-reminder-448';
  box.hidden=true;
  box.setAttribute('aria-label','카드값 결제일 알림');
  box.setAttribute('aria-live','polite');
  anchor.parentElement.insertBefore(box,anchor);
  return box;
}

function openCardPaymentDue448(cardId,billingMonth){
  try{
    if(typeof switchTab==='function')switchTab('payments');
    const legacy=document.getElementById('billingMonthFilter');
    const start=document.getElementById('billingStartMonth340');
    const end=document.getElementById('billingEndMonth340');
    if(billingMonth){
      if(legacy)legacy.value=billingMonth;
      if(start)start.value=billingMonth;
      if(end)end.value=billingMonth;
    }
    if(typeof renderPayments==='function')renderPayments();
  }catch(error){console.warn('44.8 카드값 화면 열기 오류',error)}
}

function confirmCardPaymentDue448(cardId,billingMonth){
  if(typeof openPayModal==='function'){
    openPayModal(cardId,billingMonth);
    return;
  }
  openCardPaymentDue448(cardId,billingMonth);
}

function renderCardPaymentReminder448(){
  const box=ensureCardPaymentReminder448();
  if(!box)return;
  const now=today();
  const groups=dueCardPaymentGroups448();
  box.hidden=groups.length===0;
  if(!groups.length){box.innerHTML='';return}

  const todayGroups=groups.filter(group=>group.dueDate===now);
  const overdueGroups=groups.filter(group=>group.dueDate<now&&group.unpaid>0);
  const pendingCount=groups.filter(group=>group.unpaid>0).length;
  const unpaidTotal=groups.reduce((sum,group)=>sum+Number(group.unpaid||0),0);
  const title=todayGroups.length?'오늘 카드값 나가는 날':'카드값 출금 확인 필요';
  const subtitle=todayGroups.length
    ?`${todayGroups.length}개 카드의 결제일입니다.${overdueGroups.length?` · 지난 미확인 ${overdueGroups.length}건`:''}`
    :`결제일이 지났지만 아직 납부 확인되지 않은 카드값이 있습니다.`;
  const countText=pendingCount
    ?`${pendingCount}건 · ${won(unpaidTotal)}`
    :`${todayGroups.length}건 완료`;

  box.innerHTML=`
    <div class="card-payment-reminder-head-448">
      <div class="card-payment-reminder-title-448">
        <span class="card-payment-reminder-icon-448" aria-hidden="true">💳</span>
        <div><b>${esc(title)}</b><span>${esc(subtitle)}</span></div>
      </div>
      <span class="card-payment-reminder-count-448">${esc(countText)}</span>
    </div>
    <div class="card-payment-reminder-rows-448">
      ${groups.map(group=>{
        const overdue=group.dueDate<now&&group.unpaid>0;
        const completed=group.unpaid<=0;
        const account=accountById(group.accountId)?.name||'출금통장 미지정';
        const dateText=completed
          ?`오늘 결제일 · 납부 완료`
          :overdue
            ?`결제일 ${group.dueDate} · 미확인`
            :`오늘 ${group.dueDate} 결제일`;
        const amount=completed?group.total:group.unpaid;
        return `<div class="card-payment-reminder-row-448 ${overdue?'overdue-448':''} ${completed?'completed-448':''}" data-reminder-paid-4827="${Math.max(0,Number(group.total||0)-Math.max(0,Number(group.unpaid||0)))}" data-reminder-unpaid-4827="${Math.max(0,Number(group.unpaid||0))}">
          <div class="card-payment-reminder-main-448">
            <div class="card-payment-reminder-name-448"><span class="badge card">카드값</span><strong>${esc(group.card?.name||'카드')}</strong></div>
            <div class="card-payment-reminder-meta-448"><span class="card-payment-reminder-date-448">${esc(dateText)}</span><span>${esc(group.billingMonth)} 청구 · ${esc(account)}</span></div>
            <div class="card-payment-reminder-amount-448">${won(amount)}</div>
          </div>
          <div class="card-payment-reminder-actions-448">
            ${completed
              ?`<span class="card-payment-reminder-done-448">✓ 납부 완료</span>`
              :`<button type="button" class="small-btn primary" onclick='confirmCardPaymentDue448(${JSON.stringify(group.cardId)},${JSON.stringify(group.billingMonth)})'>납부 확인</button>`}
            <button type="button" class="small-btn" onclick='openCardPaymentDue448(${JSON.stringify(group.cardId)},${JSON.stringify(group.billingMonth)})'>카드값 보기</button>
          </div>
        </div>`;
      }).join('')}
    </div>`;
}

let cardPaymentReminderTimer448=0;
function scheduleCardPaymentReminder448(delay=0){
  clearTimeout(cardPaymentReminderTimer448);
  cardPaymentReminderTimer448=setTimeout(()=>{
    try{renderCardPaymentReminder448()}catch(error){console.warn('44.8 카드 결제일 알림 갱신 오류',error)}
  },Math.max(0,Number(delay)||0));
}

// 일반 화면 렌더/저장/동기화 후 카드 결제일 알림도 같은 데이터로 즉시 갱신합니다.
if(typeof renderAll==='function'&&!renderAll.__v448CardDue){
  const renderAllBefore448=renderAll;
  renderAll=function(){
    const result=renderAllBefore448.apply(this,arguments);
    scheduleCardPaymentReminder448(0);
    return result;
  };
  renderAll.__v448CardDue=true;
}
if(typeof applyCloudState411==='function'&&!applyCloudState411.__v448CardDue){
  const applyCloudStateBefore448=applyCloudState411;
  applyCloudState411=function(data){
    const result=applyCloudStateBefore448(data);
    scheduleCardPaymentReminder448(0);
    return result;
  };
  applyCloudState411.__v448CardDue=true;
}

window.addEventListener('focus',()=>scheduleCardPaymentReminder448(0));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)scheduleCardPaymentReminder448(0)});
window.addEventListener('pageshow',()=>scheduleCardPaymentReminder448(0));
window.addEventListener('load',()=>scheduleCardPaymentReminder448(0));
[0,300,1000,2500,6000].forEach(delay=>setTimeout(()=>scheduleCardPaymentReminder448(0),delay));

function forceVersion448(){
  document.title='가계부 48.52차';
  document.querySelectorAll('.version-pill').forEach(element=>element.textContent='48.52차');
  const box=[...document.querySelectorAll('#settings .settings-box')]
    .find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const paragraph=box.querySelector('p');
    const badge=box.querySelector('.badge');
    if(paragraph)paragraph.innerHTML='<b>가계부 48.52차</b>가 적용되어 있습니다. 카드 결제일 당일에는 상단에 “오늘 카드값 나가는 날” 알림이 표시되고, 납부 미확인 상태라면 결제일 이후에도 출금 확인 알림이 유지됩니다. 임시계정과 카드값 통합·세부내역·날짜정렬·모바일 잔액 동기화 기능은 그대로 유지됩니다.';
    if(badge)badge.textContent='현재 버전 48.52차';
  }
}

forceVersion448();
scheduleCardPaymentReminder448(0);
;

/* ---- [107] v449-debt-detail-reminder-collapse-script ---- */
// ===== 47.16차: 받을 돈/줄 돈 항목을 누르면 발생 근거 + 분할 입금/상환 내역을 한 화면에서 확인 =====
function debtPaymentFlow449(paymentId){
  return (state.cashflows||[]).find(flow=>flow.debtPaymentId===paymentId)||null;
}
function debtSourceFlow449(debt){
  return debt?.sourceCashflowId?(state.cashflows||[]).find(flow=>flow.id===debt.sourceCashflowId)||null:null;
}
function debtSourcePurchase449(debt){
  return debt?.sourcePurchaseId?(state.purchases||[]).find(purchase=>purchase.id===debt.sourcePurchaseId)||null:null;
}
function debtPurposeFund449(debt){
  return debt?.purposeFundId&&typeof purposeFundById==='function'?purposeFundById(debt.purposeFundId):null;
}
function cashflowTypeLabel449(flow){
  const map={income:'소득',deposit:'통장 입금',expense:'통장 지출',withdrawal:'통장 출금',transfer:'통장 이체'};
  return map[flow?.type]||'통장 거래';
}
function cashflowAccountText449(flow){
  if(!flow)return '';
  const from=accountById(flow.accountId)?.name||'통장 미지정';
  if(flow.type==='transfer'){
    const to=accountById(flow.targetAccountId)?.name||'받는 통장 미지정';
    return `${from} → ${to}`;
  }
  return from;
}
function openDebtSourceCashflow449(id){
  closeDialog('debtDetailModal449');
  setTimeout(()=>{
    if(typeof editCashflow==='function')editCashflow(id);
    else if(typeof openDetailEditor277==='function')openDetailEditor277('cashflow',id);
  },0);
}
function openDebtSourcePurchase449(id){
  closeDialog('debtDetailModal449');
  setTimeout(()=>{
    if(typeof editPurchase==='function')editPurchase(id);
    else if(typeof openDetailEditor277==='function')openDetailEditor277('purchase',id);
  },0);
}
function openDebtPurposeUsage449(fundId,month){
  closeDialog('debtDetailModal449');
  setTimeout(()=>{
    if(typeof showBudgetUsageDetail413==='function')showBudgetUsageDetail413('purpose',month||'',fundId);
    else if(typeof showBudgetUsageDetail412==='function')showBudgetUsageDetail412('purpose',month||'');
    else if(typeof switchTab==='function')switchTab('budget');
  },0);
}
function openDebtPaymentFlow449(paymentId){
  const flow=debtPaymentFlow449(paymentId);
  if(!flow)return;
  openDebtSourceCashflow449(flow.id);
}
function debtOriginHtml449(debt){
  const blocks=[];
  const sourceFlow=debtSourceFlow449(debt);
  const fund=debtPurposeFund449(debt);
  const purchase=debtSourcePurchase449(debt);

  if(sourceFlow){
    const category=sourceFlow.debtOrigin4848===true?(sourceFlow.type==='deposit'?'금전거래 · 차입금':'금전거래 · 대여금'):(typeof categoryDisplay==='function'?categoryDisplay(sourceFlow.majorCategory,sourceFlow.subCategory,sourceFlow.majorCategoryId):[sourceFlow.majorCategory,sourceFlow.subCategory].filter(Boolean).join(' › '));
    blocks.push(`<div class="debt-origin-card-449"><div class="debt-origin-main-449"><strong><span class="badge transfer">${esc(cashflowTypeLabel449(sourceFlow))}</span> ${esc(sourceFlow.description||debt.person||'원거래')}</strong><div class="debt-origin-meta-449">${esc(sourceFlow.date||debt.date||'')} · ${esc(cashflowAccountText449(sourceFlow))}${category?` · ${esc(category)}`:''}${sourceFlow.memo?`<br>${esc(sourceFlow.memo)}`:''}</div></div><div><div class="debt-origin-amount-449">${won(Number(sourceFlow.amount||0))}</div><button type="button" class="debt-detail-link-449" onclick='openDebtSourceCashflow449(${JSON.stringify(sourceFlow.id)})'>이체·거래내역 보기</button></div></div>`);
  }

  if(fund){
    const month=debt.purposeMonth||(debt.date||'').slice(0,7);
    blocks.push(`<div class="debt-origin-card-449"><div class="debt-origin-main-449"><strong><span class="badge fixed">목적자금</span> <button type="button" class="debt-detail-link-449" onclick='openDebtPurposeUsage449(${JSON.stringify(fund.id)},${JSON.stringify(month)})'>${esc(fund.name)}</button></strong><div class="debt-origin-meta-449">${esc(month||'월 미지정')} 사용에서 발생${debt.autoPurposeReceivable?' · 자동 받을 돈':''}${fund.provider?` · 기본 제공자 ${esc(fund.provider)}`:''}<br>목적자금 이름을 누르면 해당 월의 ${esc(fund.name)} 사용내역을 전부 볼 수 있습니다.</div></div><div class="debt-origin-amount-449">${won(Number((debt.originalAmount??debt.amount)||0))}</div></div>`);
  }

  if(purchase){
    const card=typeof cardById==='function'?cardById(purchase.cardId):null;
    blocks.push(`<div class="debt-origin-card-449"><div class="debt-origin-main-449"><strong><span class="badge card">카드 대신 결제</span> ${esc(purchase.merchant||debt.title||'카드 사용')}</strong><div class="debt-origin-meta-449">${esc(purchase.date||debt.date||'')} · ${esc(card?.name||'카드')}${purchase.memo?`<br>${esc(purchase.memo)}`:''}</div></div><div><div class="debt-origin-amount-449">${won(Number(purchase.totalAmount||0))}</div><button type="button" class="debt-detail-link-449" onclick='openDebtSourcePurchase449(${JSON.stringify(purchase.id)})'>카드 사용내역 보기</button></div></div>`);
  }

  if(!blocks.length){
    blocks.push(`<div class="debt-detail-empty-449">직접 등록한 ${debt.type==='receivable'?'받을 돈':'줄 돈'}입니다. 등록일 ${esc(debt.date||'날짜 없음')}${debt.memo?` · ${esc(debt.memo)}`:''}</div>`);
  }
  return blocks.join('');
}
function debtPaymentsHtml449(debt){
  const payments=[...(debt.payments||[])].sort((a,b)=>String(a.date||'').localeCompare(String(b.date||'')));
  const rows=payments.map((payment,index)=>{
    const account=accountById(payment.accountId)?.name||'통장 미지정';
    const flow=debtPaymentFlow449(payment.id);
    return `<div class="debt-payment-line-449"><div class="debt-origin-main-449"><strong>${index+1}차 · ${esc(payment.date||'날짜 없음')} · ${esc(account)}</strong><div class="debt-origin-meta-449">${payment.memo?esc(payment.memo):debt.type==='receivable'?'입금 처리':'상환 처리'}${payment.overpaymentAmount496>0?` · 초과 입금 ${won(payment.overpaymentAmount496)} (${payment.overpaymentBudget496?'월 예산 포함':'월 예산 제외'})`:''}${flow?` · 통장 거래 연결됨`:''}</div></div><div><div class="debt-origin-amount-449">${debt.type==='receivable'?'+':'-'}${won(Number(payment.amount||0))}</div>${flow?`<button type="button" class="debt-detail-link-449" onclick='openDebtPaymentFlow449(${JSON.stringify(payment.id)})'>통장내역 보기</button>`:''}</div></div>`;
  });
  const waived=Number(debt.waivedAmount||0);
  if(waived>0){
    rows.push(`<div class="debt-payment-line-449 completed-waive-449"><div class="debt-origin-main-449"><strong>받지 않기로/갚지 않기로 처리</strong><div class="debt-origin-meta-449">${esc(debt.closedReason||'0원 완료 처리')}</div></div><div class="debt-origin-amount-449">${won(waived)}</div></div>`);
  }
  return rows.length?rows.join(''):`<div class="debt-detail-empty-449">아직 ${debt.type==='receivable'?'입금받은':'상환한'} 내역이 없습니다.</div>`;
}
function openDebtDetail449(id){
  const debt=(state.debts||[]).find(item=>item.id===id);
  if(!debt)return;
  const original=Number((debt.originalAmount??debt.amount)||0);
  const processed=(debt.payments||[]).reduce((sum,payment)=>sum+Number(payment.amount||0),0);
  const waived=Number(debt.waivedAmount||0);
  const remaining=typeof debtRemaining==='function'?debtRemaining(debt):Math.max(0,Number(debt.amount||0)-processed-waived);
  const title=document.getElementById('debtDetailTitle449');
  const subtitle=document.getElementById('debtDetailSubtitle449');
  const body=document.getElementById('debtDetailBody449');
  if(title)title.textContent=`${debt.type==='receivable'?'받을 돈':'줄 돈'} · ${debt.person||'상대방'}`;
  if(subtitle)subtitle.textContent=debt.title||'금전거래';
  if(body)body.innerHTML=`
    <div class="debt-detail-summary-449">
      <div class="debt-detail-stat-449"><span>처음 금액</span><b>${won(original)}</b></div>
      <div class="debt-detail-stat-449"><span>${debt.type==='receivable'?'받은 금액':'갚은 금액'}</span><b>${won(processed)}</b></div>
      <div class="debt-detail-stat-449"><span>남은 금액</span><b>${won(remaining)}</b></div>
    </div>
    <section class="debt-detail-section-449"><div class="debt-detail-section-title-449"><b>이 ${debt.type==='receivable'?'받을 돈이':'줄 돈이'} 생긴 이유</b><span class="badge ${debt.type==='receivable'?'income':'expense'}">${debt.type==='receivable'?'받을 돈':'줄 돈'}</span></div>${debtOriginHtml449(debt)}</section>
    <section class="debt-detail-section-449"><div class="debt-detail-section-title-449"><b>${debt.type==='receivable'?'나눠 받은 내역':'나눠 갚은 내역'}</b><span class="subtle">${paymentsCount449(debt)}건</span></div>${debtPaymentsHtml449(debt)}</section>
    ${debt.dueDate||debt.memo?`<div class="debt-detail-note-449">${debt.dueDate?`약속일 ${esc(debt.dueDate)}`:''}${debt.dueDate&&debt.memo?' · ':''}${debt.memo?`메모 ${esc(debt.memo)}`:''}</div>`:''}`;
  openDialog('debtDetailModal449');
}
function paymentsCount449(debt){return (debt?.payments||[]).length+(Number(debt?.waivedAmount||0)>0?1:0)}

// 기존 목록은 그대로 유지하고 행 클릭만 상세화합니다. 관리 버튼은 기존 동작을 유지합니다.
const renderDebtsBefore449=renderDebts;
renderDebts=function(){
  renderDebtsBefore449();
  const rows=[...document.querySelectorAll('#debtList .compact-row-312')];
  const type=document.getElementById('debtTypeFilter')?.value||'';
  const status=document.getElementById('debtStatusFilter')?.value||'';
  const debts=(state.debts||[]).filter(d=>(!type||d.type===type)&&(!status||(status==='open'?debtRemaining(d)>0:debtRemaining(d)===0))).sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999'));
  rows.forEach((row,index)=>{
    const debt=debts[index];
    if(!debt)return;
    row.classList.add('debt-detail-row-449');
    row.setAttribute('role','button');
    row.setAttribute('tabindex','0');
    row.setAttribute('aria-label',`${debt.type==='receivable'?'받을 돈':'줄 돈'} ${debt.person} 상세 보기`);
    row.onclick=event=>{
      if(event.target.closest('button,a,input,select,textarea'))return;
      openDebtDetail449(debt.id);
    };
    row.onkeydown=event=>{
      if(event.key==='Enter'||event.key===' '){event.preventDefault();openDebtDetail449(debt.id)}
    };
    const title=row.querySelector('.compact-row-title-312');
    if(title&&!title.querySelector('.debt-detail-hint-449'))title.insertAdjacentHTML('beforeend','<span class="debt-detail-hint-449">상세 ›</span>');
    row.querySelectorAll('.compact-row-actions-312 button').forEach(button=>button.addEventListener('click',event=>event.stopPropagation()));
  });
};

// ===== 상단 알림 박스 전체 접기/펴기 =====
const reminderBoxCollapsed449={
  transfer:true,
  fixed:true,
  card:true
};
function reminderConfig449(kind){
  return {
    transfer:{id:'transferReminder365',head:'.transfer-reminder-head-365'},
    fixed:{id:'fixedRecurringReminder422',head:'.fixed-recurring-reminder-head-422'},
    card:{id:'cardPaymentReminder448',head:'.card-payment-reminder-head-448'}
  }[kind]||null;
}
function applyReminderCollapse449(kind){
  const config=reminderConfig449(kind);if(!config)return;
  const box=document.getElementById(config.id);if(!box)return;
  const collapsed=Boolean(reminderBoxCollapsed449[kind]);
  box.classList.toggle('reminder-box-collapsed-449',collapsed);
  const head=box.querySelector(config.head);if(!head)return;
  let button=head.querySelector('.reminder-box-toggle-449');
  if(!button){
    button=document.createElement('button');button.type='button';button.className='reminder-box-toggle-449';
    button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();toggleReminderBox449(kind)});
    head.appendChild(button);
  }
  button.textContent=collapsed?'펼치기':'접기';
  button.setAttribute('aria-expanded',String(!collapsed));
  button.setAttribute('aria-label',`${kind==='transfer'?'이체':kind==='fixed'?'고정수입·지출':'카드값'} 알림 ${collapsed?'펼치기':'접기'}`);
}
function toggleReminderBox449(kind){
  if(!Object.prototype.hasOwnProperty.call(reminderBoxCollapsed449,kind))return;
  reminderBoxCollapsed449[kind]=!reminderBoxCollapsed449[kind];
  try{localStorage.setItem(`reminderCollapsed449:${kind}`,reminderBoxCollapsed449[kind]?'1':'0')}catch(error){}
  applyReminderCollapse449(kind);
}
function applyAllReminderCollapse449(){['transfer','fixed','card'].forEach(applyReminderCollapse449)}

if(typeof renderTransferReminder365==='function'&&!renderTransferReminder365.__v449Collapse){
  const before=renderTransferReminder365;
  renderTransferReminder365=function(){const result=before.apply(this,arguments);applyReminderCollapse449('transfer');return result};
  renderTransferReminder365.__v449Collapse=true;
}
if(typeof renderFixedRecurringReminder422==='function'&&!renderFixedRecurringReminder422.__v449Collapse){
  const before=renderFixedRecurringReminder422;
  renderFixedRecurringReminder422=function(){const result=before.apply(this,arguments);applyReminderCollapse449('fixed');return result};
  renderFixedRecurringReminder422.__v449Collapse=true;
}
if(typeof renderCardPaymentReminder448==='function'&&!renderCardPaymentReminder448.__v449Collapse){
  const before=renderCardPaymentReminder448;
  renderCardPaymentReminder448=function(){const result=before.apply(this,arguments);applyReminderCollapse449('card');return result};
  renderCardPaymentReminder448.__v449Collapse=true;
}

// 44.8에서 이전 버전 표시 함수가 뒤늦게 실행되던 문제까지 이번 버전에서 고정합니다.
function forceVersion449(){
  document.title='가계부 48.52차';
  document.querySelectorAll('.version-pill').forEach(element=>element.textContent='48.52차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const paragraph=box.querySelector('p');const badge=box.querySelector('.badge');
    if(paragraph)paragraph.innerHTML='<b>가계부 48.52차</b>가 적용되어 있습니다. 받을 돈·줄 돈 항목을 누르면 발생 근거와 분할 입금·상환 내역을 볼 수 있고, 목적자금에서 생긴 받을 돈은 목적자금 이름을 눌러 해당 사용내역까지 이어서 확인할 수 있습니다. 상단 이체·고정항목·카드값 알림 박스는 전체 접기·펴기를 지원하며 접힌 상태에서도 건수가 보입니다.';
    if(badge)badge.textContent='현재 버전 48.52차';
  }
}

try{renderDebts()}catch(error){console.warn('44.9 받을 돈 상세 초기화 오류',error)}
try{applyAllReminderCollapse449()}catch(error){console.warn('44.9 알림 접기 초기화 오류',error)}
forceVersion449();
window.addEventListener('load',()=>setTimeout(()=>{try{renderDebts();applyAllReminderCollapse449()}catch(error){}forceVersion449()},0));
[100,500,900,1900,3700,5700,7700,9000].forEach(delay=>setTimeout(()=>{applyAllReminderCollapse449();forceVersion449()},delay));
;

/* ---- [108] v450-reminder-purpose-detail-script ---- */
// ===== 47.16차: 상단 알림 제어 위치를 모두 동일하게 맞춥니다. =====
const plannedReminderCollapsed450=true;
let plannedReminderState450=plannedReminderCollapsed450;

function reminderSpec450(kind){
  return {
    planned:{id:'plannedIncomeReminder436',head:'.fixed-recurring-reminder-head-422',count:'#plannedIncomeReminderCount436'},
    transfer:{id:'transferReminder365',head:'.transfer-reminder-head-365',count:'#transferReminderCount365'},
    card:{id:'cardPaymentReminder448',head:'.card-payment-reminder-head-448',count:'.card-payment-reminder-count-448'},
    fixed:{id:'fixedRecurringReminder422',head:'.fixed-recurring-reminder-head-422',count:'#fixedRecurringReminderCount422'}
  }[kind]||null;
}
function ensurePlannedReminderToggle450(){
  const spec=reminderSpec450('planned');
  const box=document.getElementById(spec.id);if(!box)return null;
  const head=box.querySelector(spec.head);if(!head)return null;
  let button=head.querySelector('.reminder-box-toggle-450');
  if(!button){
    button=document.createElement('button');
    button.type='button';
    button.className='reminder-box-toggle-450';
    button.addEventListener('click',event=>{
      event.preventDefault();event.stopPropagation();
      plannedReminderState450=!plannedReminderState450;
      try{localStorage.setItem('reminderCollapsed450:planned',plannedReminderState450?'1':'0')}catch(error){}
      applyPlannedReminderCollapse450();
    });
    head.appendChild(button);
  }
  return button;
}
function applyPlannedReminderCollapse450(){
  const spec=reminderSpec450('planned');
  const box=document.getElementById(spec.id);if(!box)return;
  box.classList.toggle('reminder-box-collapsed-450',Boolean(plannedReminderState450));
  const button=ensurePlannedReminderToggle450();
  if(button){
    button.textContent=plannedReminderState450?'펼치기':'접기';
    button.setAttribute('aria-expanded',String(!plannedReminderState450));
    button.setAttribute('aria-label',`예정소득 알림 ${plannedReminderState450?'펼치기':'접기'}`);
  }
  normalizeReminderHead450('planned');
}
function transferTitleWrap450(head){
  let title=head.querySelector(':scope > .reminder-head-title-450');
  if(title)return title;
  const icon=head.querySelector(':scope > .transfer-reminder-icon-365');
  const text=[...head.children].find(child=>child.tagName==='DIV'&&!child.classList.contains('reminder-head-controls-450'));
  if(!icon&&!text)return null;
  title=document.createElement('div');title.className='reminder-head-title-450';
  head.insertBefore(title,head.firstChild);
  if(icon)title.appendChild(icon);
  if(text)title.appendChild(text);
  return title;
}
function normalizeReminderHead450(kind){
  const spec=reminderSpec450(kind);if(!spec)return;
  const box=document.getElementById(spec.id);if(!box)return;
  const head=box.querySelector(spec.head);if(!head)return;
  head.classList.add('reminder-head-normalized-450');

  let title=null;
  if(kind==='transfer')title=transferTitleWrap450(head);
  else title=head.querySelector(':scope > .fixed-recurring-reminder-title-422, :scope > .card-payment-reminder-title-448, :scope > .reminder-head-title-450');
  if(title)title.classList.add('reminder-head-title-450');

  let controls=head.querySelector(':scope > .reminder-head-controls-450');
  if(!controls){controls=document.createElement('div');controls.className='reminder-head-controls-450';head.appendChild(controls)}
  const count=head.querySelector(spec.count)||box.querySelector(spec.count);
  let button=head.querySelector('.reminder-box-toggle-449,.reminder-box-toggle-450');
  if(kind==='planned')button=ensurePlannedReminderToggle450()||button;
  if(count&&count.parentElement!==controls)controls.appendChild(count);
  if(button&&button.parentElement!==controls)controls.appendChild(button);
}
function normalizeAllReminderHeads450(){
  ['planned','card','fixed','transfer'].forEach(kind=>normalizeReminderHead450(kind));
  applyPlannedReminderCollapse450();
}

// 44.9의 기존 접기 동작은 그대로 두고, 렌더 직후 위치만 다시 정렬합니다.
[['renderTransferReminder365','transfer'],['renderFixedRecurringReminder422','fixed'],['renderCardPaymentReminder448','card'],['renderPlannedIncomeReminder436','planned']].forEach(([name,kind])=>{
  const current=window[name];
  if(typeof current!=='function'||current.__v450ReminderNormalize)return;
  const wrapped=function(){
    const result=current.apply(this,arguments);
    if(kind==='planned')applyPlannedReminderCollapse450();
    normalizeReminderHead450(kind);
    return result;
  };
  wrapped.__v450ReminderNormalize=true;
  window[name]=wrapped;
});

// ===== 목적자금 이름 클릭 시 실제 연결된 사용내역을 직접 조회합니다. =====
function purposeUsageRowsRaw450(fundId,month){
  const rows=[];
  const add=(row)=>{if(Number(row.amount||0)>0)rows.push(row)};

  // 가장 정확한 최신 목적자금 장부 계산을 우선 사용합니다.
  if(typeof purposeMonthExpenseRows282==='function'){
    try{
      (purposeMonthExpenseRows282(fundId,month)||[]).forEach(row=>{
        if(row.kind==='purchase'){
          const purchase=typeof purchaseById==='function'?purchaseById(row.id):(state.purchases||[]).find(item=>item.id===row.id);
          const card=purchase&&typeof cardById==='function'?cardById(purchase.cardId):null;
          add({kind:'purchase',id:row.id,date:row.date||purchase?.date||'',title:row.title||purchase?.merchant||'카드 사용',amount:Number(row.amount||0),source:card?.name||'카드',major:purchase?.majorCategory||'',sub:purchase?.subCategory||'',memo:purchase?.memo||''});
        }else{
          const flow=(state.cashflows||[]).find(item=>item.id===row.id);
          const account=flow&&typeof accountById==='function'?accountById(flow.accountId):null;
          add({kind:'cashflow',id:row.id,date:row.date||flow?.date||'',title:row.title||flow?.description||'통장 지출',amount:Number(row.amount||0),source:account?.name||'통장',major:flow?.majorCategory||'',sub:flow?.subCategory||'',memo:flow?.memo||''});
        }
      });
    }catch(error){console.warn('45.0 목적자금 최신 장부 조회 실패',error)}
  }
  if(rows.length)return rows.sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));

  // 구버전/마이그레이션 데이터에서 위 계산이 비어도 budgetSource 원본을 직접 찾아 보여줍니다.
  (state.purchases||[]).forEach(purchase=>{
    if((purchase.budgetSource||'personal')!==fundId||purchase.excludeFromExpense388)return;
    let allocations=[];
    try{allocations=typeof purchaseBudgetAllocations414==='function'?(purchaseBudgetAllocations414(purchase)||[]):[]}catch(error){}
    const matched=allocations.filter(item=>item.month===month&&Number(item.amount||0)>0);
    if(matched.length){
      matched.forEach(item=>{
        const card=typeof cardById==='function'?cardById(purchase.cardId):null;
        add({kind:'purchase',id:purchase.id,date:item.date||purchase.date||'',title:purchase.merchant||'카드 사용',amount:Number(item.amount||0),source:card?.name||'카드',major:purchase.majorCategory||'',sub:purchase.subCategory||'',memo:purchase.memo||''});
      });
    }else if((purchase.date||'').slice(0,7)===month){
      const card=typeof cardById==='function'?cardById(purchase.cardId):null;
      const amount=typeof cardBudgetSpend368==='function'?cardBudgetSpend368(purchase):Number(purchase.totalAmount||0);
      add({kind:'purchase',id:purchase.id,date:purchase.date||'',title:purchase.merchant||'카드 사용',amount,source:card?.name||'카드',major:purchase.majorCategory||'',sub:purchase.subCategory||'',memo:purchase.memo||''});
    }
  });
  (state.cashflows||[]).forEach(flow=>{
    if(flow.type!=='expense'||(flow.budgetSource||'personal')!==fundId||flow.excludeFromExpense388||(flow.date||'').slice(0,7)!==month)return;
    const account=typeof accountById==='function'?accountById(flow.accountId):null;
    add({kind:'cashflow',id:flow.id,date:flow.date||'',title:flow.description||'통장 지출',amount:Number(flow.amount||0),source:account?.name||'통장',major:flow.majorCategory||'',sub:flow.subCategory||'',memo:flow.memo||''});
  });
  const seen=new Set();
  return rows.filter(row=>{const key=[row.kind,row.id,row.date,row.amount].join('|');if(seen.has(key))return false;seen.add(key);return true}).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
}
function purposeUsageMonths450(fundId){
  const months=new Set();
  (state.purchases||[]).forEach(purchase=>{
    if((purchase.budgetSource||'personal')!==fundId||purchase.excludeFromExpense388)return;
    let allocations=[];
    try{allocations=typeof purchaseBudgetAllocations414==='function'?(purchaseBudgetAllocations414(purchase)||[]):[]}catch(error){}
    allocations.forEach(item=>{if(/^\d{4}-\d{2}$/.test(item.month||'')&&Number(item.amount||0)>0)months.add(item.month)});
    if(!allocations.length&&/^\d{4}-\d{2}/.test(purchase.date||''))months.add((purchase.date||'').slice(0,7));
  });
  (state.cashflows||[]).forEach(flow=>{
    if(flow.type==='expense'&&(flow.budgetSource||'personal')===fundId&&!flow.excludeFromExpense388&&/^\d{4}-\d{2}/.test(flow.date||''))months.add((flow.date||'').slice(0,7));
  });
  return [...months].sort();
}
function purposeUsageTable450(rows){
  if(!rows.length)return '<div class="empty">연결된 목적자금 사용내역이 없습니다.</div>';
  return `<div class="table-wrap purpose-linked-table-450"><table><thead><tr><th>날짜</th><th>항목</th><th>결제수단</th><th>금액</th></tr></thead><tbody>${rows.map(row=>{
    const category=[row.major,row.sub].filter(Boolean).join(' › ');
    const editor=row.kind==='purchase'?'purchase':'cashflow';
    return `<tr class="editable-row-277" tabindex="0" role="button" onclick='openDetailEditor277(${JSON.stringify(editor)},${JSON.stringify(row.id)})'>
      <td data-label="날짜">${esc(row.date||'')}</td>
      <td data-label="항목"><b>${esc(row.title||'')}</b>${category||row.memo?`<span class="purpose-linked-source-450">${esc([category,row.memo].filter(Boolean).join(' · '))}</span>`:''}</td>
      <td data-label="결제수단">${esc(row.source||'')}</td>
      <td data-label="금액" class="purpose-linked-amount-450">-${won(Number(row.amount||0))}</td>
    </tr>`;
  }).join('')}</tbody></table></div>`;
}
function showDebtPurposeUsage450(fundId,requestedMonth=''){
  const fund=typeof purposeFundById==='function'?purposeFundById(fundId):null;
  let month=requestedMonth||document.getElementById('mainMonth')?.value||currentMonth();
  let rows=purposeUsageRowsRaw450(fundId,month);
  let fallbackAll=false;
  if(!rows.length){
    const months=purposeUsageMonths450(fundId);
    if(months.length){
      // 연결 월 메타가 오래된 경우 빈 화면 대신 이 목적자금의 실제 사용내역을 모두 보여줍니다.
      fallbackAll=true;
      rows=months.flatMap(item=>purposeUsageRowsRaw450(fundId,item)).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
    }
  }
  const body=document.getElementById('monthlyDetailBody');
  const summary=document.getElementById('monthlyDetailSummary');
  const title=document.getElementById('monthlyDetailTitle');
  if(!body||!summary||!title){if(typeof switchTab==='function')switchTab('budget');return}
  const total=rows.reduce((sum,row)=>sum+Number(row.amount||0),0);
  title.textContent=fallbackAll?`${fund?.name||'목적자금'} 사용내역`:`${Number(String(month).slice(5,7))||''}월 ${fund?.name||'목적자금'} 사용내역`;
  summary.innerHTML=`사용 <b>${won(total)}</b> · ${rows.length}건`;
  body.innerHTML=(fallbackAll?`<div class="purpose-linked-note-450">연결된 ${esc(month)}월 자료에서 사용내역을 찾지 못해, 현재 저장된 <b>${esc(fund?.name||'목적자금')}</b> 실제 사용내역 전체를 표시합니다.</div>`:'')+purposeUsageTable450(rows);
  openDialog('monthlyDetailModal');
}

// 44.9 링크 함수가 일반 예산 조회를 타면서 0건이 되던 경우를 막고 목적자금 원본 장부를 직접 엽니다.
openDebtPurposeUsage449=function(fundId,month){
  closeDialog('debtDetailModal449');
  setTimeout(()=>showDebtPurposeUsage450(fundId,month||''),0);
};

function forceVersion450(){
  document.title='가계부 48.52차';
  document.querySelectorAll('.version-pill').forEach(element=>element.textContent='48.52차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const paragraph=box.querySelector('p');const badge=box.querySelector('.badge');
    if(paragraph)paragraph.innerHTML='<b>가계부 48.52차</b>가 적용되어 있습니다. 예정소득·카드값·고정항목·이체 알림의 건수와 접기/펴기 버튼 위치를 한 줄로 통일하고, 예정소득에도 접기/펴기를 추가했습니다. 받을 돈 상세의 목적자금 이름을 누르면 연결된 목적자금 실제 사용내역을 직접 조회합니다.';
    if(badge)badge.textContent='현재 버전 48.52차';
  }
}

try{normalizeAllReminderHeads450()}catch(error){console.warn('45.0 알림 헤더 초기화 오류',error)}
forceVersion450();
window.addEventListener('load',()=>setTimeout(()=>{try{normalizeAllReminderHeads450()}catch(error){}forceVersion450()},0));
[120,450,900,1800,3600,5800,7800,9300,11200].forEach(delay=>setTimeout(()=>{try{normalizeAllReminderHeads450()}catch(error){}forceVersion450()},delay));
;

/* ---- [109] v451-reminder-summary-layout-script ---- */
// ===== 47.16차: 고정알림 헤더가 3개 자식으로 갈라져 버튼이 아래로 밀리는 문제를 구조적으로 방지 =====
reminderSpec450=function(kind){
  return {
    planned:{id:'plannedIncomeReminder436',head:'.fixed-recurring-reminder-head-422',count:'#plannedIncomeReminderCount436'},
    transfer:{id:'transferReminder365',head:'.transfer-reminder-head-365',count:'#transferReminderCount365'},
    card:{id:'cardPaymentReminder448',head:'.card-payment-reminder-head-448',count:'.card-payment-reminder-count-448'},
    fixed:{id:'fixedRecurringReminder422',head:'.fixed-recurring-reminder-head-422',count:'.fixed-recurring-reminder-count-422'}
  }[kind]||null;
};

function reminderCountElement451(kind,box,head){
  if(!box||!head)return null;
  if(kind==='planned')return box.querySelector('#plannedIncomeReminderCount436')||head.querySelector('.fixed-recurring-reminder-count-422');
  if(kind==='transfer')return box.querySelector('#transferReminderCount365')||head.querySelector('.transfer-reminder-count-365');
  if(kind==='card')return head.querySelector('.card-payment-reminder-count-448')||box.querySelector('.card-payment-reminder-count-448');
  if(kind==='fixed')return head.querySelector('.fixed-recurring-reminder-count-422')||box.querySelector('.fixed-recurring-reminder-count-422');
  return null;
}

normalizeReminderHead450=function(kind){
  const spec=reminderSpec450(kind);if(!spec)return;
  const box=document.getElementById(spec.id);if(!box)return;
  const head=box.querySelector(spec.head);if(!head)return;
  head.classList.add('reminder-head-normalized-450');

  let title=null;
  if(kind==='transfer')title=transferTitleWrap450(head);
  else title=head.querySelector(':scope > .fixed-recurring-reminder-title-422, :scope > .card-payment-reminder-title-448, :scope > .reminder-head-title-450');
  if(title)title.classList.add('reminder-head-title-450');

  // 렌더 때마다 생길 수 있는 제어 컨테이너는 하나만 남깁니다.
  const existing=[...head.querySelectorAll(':scope > .reminder-head-controls-450')];
  let controls=existing.shift();
  if(!controls){controls=document.createElement('div');controls.className='reminder-head-controls-450'}
  existing.forEach(extra=>{
    while(extra.firstChild)controls.appendChild(extra.firstChild);
    extra.remove();
  });

  const count=reminderCountElement451(kind,box,head);
  let button=head.querySelector('.reminder-box-toggle-449,.reminder-box-toggle-450');
  if(kind==='planned')button=ensurePlannedReminderToggle450()||button;

  if(count&&count.parentElement!==controls)controls.appendChild(count);
  if(button&&button.parentElement!==controls)controls.appendChild(button);
  if(controls.parentElement!==head)head.appendChild(controls);

  // 고정알림은 최신 렌더러가 count id를 빼고 다시 만들기 때문에 다음 렌더에서도 찾을 수 있게 복구합니다.
  if(kind==='fixed'&&count&&!count.id)count.id='fixedRecurringReminderCount422';
};

normalizeAllReminderHeads450=function(){
  ['planned','card','fixed','transfer'].forEach(kind=>normalizeReminderHead450(kind));
  applyPlannedReminderCollapse450();
};

function sumReminderAmounts451(rows){
  return (rows||[]).reduce((sum,row)=>sum+Math.max(0,Number(row?.amount||0)),0);
}

function reminderSummary451(kind){
  try{
    if(kind==='planned'){
      const rows=typeof duePlannedIncomes436==='function'?duePlannedIncomes436():[];
      return {count:rows.length,amount:sumReminderAmounts451(rows)};
    }
    if(kind==='transfer'){
      const pending=typeof duePlannedTransfers365==='function'?duePlannedTransfers365():[];
      const completed=typeof completedTodayTransfers366==='function'?completedTodayTransfers366():[];
      const rows=[...pending,...completed];
      return {count:rows.length,amount:sumReminderAmounts451(rows)};
    }
    if(kind==='fixed'){
      const pending=typeof dueFixedRecurring422==='function'?dueFixedRecurring422():[];
      const completed=typeof completedFixedRecurringToday425==='function'?completedFixedRecurringToday425():[];
      const rows=[...pending,...completed];
      return {count:rows.length,amount:sumReminderAmounts451(rows)};
    }
    if(kind==='card'){
      const groups=typeof dueCardPaymentGroups448==='function'?dueCardPaymentGroups448():[];
      return {
        count:groups.length,
        amount:groups.reduce((sum,group)=>sum+Math.max(0,Number(group.unpaid>0?group.unpaid:group.total)||0),0)
      };
    }
  }catch(error){console.warn('45.1 알림 합계 계산 오류',kind,error)}
  return {count:0,amount:0};
}

function refreshReminderSummary451(kind){
  const spec=reminderSpec450(kind);if(!spec)return;
  const box=document.getElementById(spec.id);if(!box)return;
  const head=box.querySelector(spec.head);if(!head)return;
  const count=reminderCountElement451(kind,box,head);if(!count)return;
  // 48.45: count exactly the same rows as the expandable reminder, including
  // completed rows and fixed-savings transfers. Do not recalculate from another list.
  const rowSelector={card:'.card-payment-reminder-row-448',fixed:'.fixed-recurring-reminder-row-422',transfer:'.transfer-reminder-row-365'}[kind];
  if(rowSelector){
    const doneSelector={card:'.completed-448',fixed:'.fixed-recurring-completed-row-425',transfer:'.transfer-reminder-completed-row-366'}[kind];
    const rows=[...box.querySelectorAll(rowSelector)];
    const completed=rows.filter(row=>row.matches(doneSelector)).length;
    const pending=rows.length-completed;
    const first=`${completed}건/${rows.length}건`;
    // 48.52: counts and amounts both use completed/total.
    // Sum the exact reminder rows, including fixed savings and overdue items.
    // Card groups can be partially paid, so use both raw amounts from the renderer.
    const amountSelector={card:'.card-payment-reminder-amount-448',fixed:'.fixed-recurring-amount-422',transfer:'.transfer-reminder-amount-365'}[kind];
    let completedAmount=0,pendingAmount=0;
    for(const row of rows){
      if(kind==='card'&&row.hasAttribute('data-reminder-paid-4827')&&row.hasAttribute('data-reminder-unpaid-4827')){
        completedAmount+=Math.max(0,Number(row.getAttribute('data-reminder-paid-4827'))||0);
        pendingAmount+=Math.max(0,Number(row.getAttribute('data-reminder-unpaid-4827'))||0);
      }else{
        // These amount elements contain only won(amount), not dates or other numbers.
        const amount=Math.max(0,Number((row.querySelector(amountSelector)?.textContent||'').replace(/[,\s원]/g,''))||0);
        if(row.matches(doneSelector))completedAmount+=amount;else pendingAmount+=amount;
      }
    }
    const fmt=new Intl.NumberFormat('ko-KR');
    const totalAmount=completedAmount+pendingAmount;
    const paidText=fmt.format(completedAmount),totalText=fmt.format(totalAmount);
    const second=`${paidText}/${totalText}`;
    count.title=`완료 ${completed}건 / 전체 ${rows.length}건 · 완료 금액 ${won(completedAmount)} / 전체 금액 ${won(totalAmount)}`;
    count.setAttribute('aria-label',count.title);
    count.classList.add('reminder-progress-4826');
    count.classList.toggle('reminder-pending-4826',pending>0);
    count.classList.toggle('reminder-done-4826',rows.length>0&&pending===0);
    if(count.dataset.progress4826!==first+'|'+second||count.textContent!==first+second){
      const top=document.createElement('span');top.className='reminder-progress-main-4826';top.textContent=first;
      const bottom=document.createElement('span');bottom.className='reminder-progress-sub-4826';
      const paid=document.createElement('span');paid.className='reminder-paid-4827';paid.textContent=paidText;
      const total=document.createElement('span');total.className='reminder-total-4851';total.textContent=totalText;
      bottom.append(paid,document.createTextNode('/'),total);
      count.replaceChildren(top,bottom);count.dataset.progress4826=first+'|'+second;
    }
  }else{
    const summary=reminderSummary451(kind);
    count.textContent=`${summary.count}건 · ${won(summary.amount)}`;
  }
  normalizeReminderHead450(kind);
}

function refreshAllReminderSummaries451(){
  ['planned','card','fixed','transfer'].forEach(refreshReminderSummary451);
}

// 각 알림이 자기 HTML을 다시 만든 직후 합계/위치를 다시 적용합니다.
[['renderTransferReminder365','transfer'],['renderFixedRecurringReminder422','fixed'],['renderCardPaymentReminder448','card'],['renderPlannedIncomeReminder436','planned']].forEach(([name,kind])=>{
  const current=window[name];
  if(typeof current!=='function'||current.__v451SummaryLayout)return;
  const wrapped=function(){
    const result=current.apply(this,arguments);
    refreshReminderSummary451(kind);
    return result;
  };
  wrapped.__v451SummaryLayout=true;
  window[name]=wrapped;
});

function forceVersion451(){
  document.title='가계부 48.52차';
  document.querySelectorAll('.version-pill').forEach(element=>element.textContent='48.52차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const paragraph=box.querySelector('p');const badge=box.querySelector('.badge');
    if(paragraph)paragraph.innerHTML='<b>가계부 48.52차</b>가 적용되어 있습니다. 예정소득·카드값·고정수입/지출·이체 알림 모두 헤더에 건수와 합계금액을 함께 표시하고, 건수·금액 배지와 접기/펼치기 버튼을 오른쪽 한 줄에 고정했습니다.';
    if(badge)badge.textContent='현재 버전 48.52차';
  }
}

try{refreshAllReminderSummaries451()}catch(error){console.warn('45.1 알림 합계 초기화 오류',error)}
forceVersion451();
window.addEventListener('load',()=>setTimeout(()=>{try{refreshAllReminderSummaries451()}catch(error){}forceVersion451()},0));
[100,350,800,1500,2800,4600,6800,9000,11500].forEach(delay=>setTimeout(()=>{try{refreshAllReminderSummaries451()}catch(error){}forceVersion451()},delay));
;

/* ---- [110] v452-title-collapse-script ---- */
// ===== 47.16차: 모든 접기/펴기를 제목 또는 제목 옆 빈 공간 클릭으로 동작 =====
(function(){
  function clickedControl452(target,head){
    const control=target?.closest?.('button,a,input,select,textarea,label,summary,[contenteditable="true"],.small-btn,.primary-btn,.danger-btn,.ghost-btn,.icon-btn');
    return Boolean(control&&head.contains(control));
  }

  function toggleGenericSection452(head){
    const box=head?.parentElement;
    if(!box)return false;

    if(box.matches('.collapsible-320[data-collapse-key320]')){
      if(typeof applyCollapsed320==='function'){
        applyCollapsed320(box,!box.classList.contains('collapsed-320'),{save:true});
      }else{
        box.classList.toggle('collapsed-320');
      }
      return true;
    }

    if(box.matches('.collapsible-274')&&typeof setCollapsed274==='function'){
      const hiddenButton=box.querySelector(':scope > .section-head > .collapse-toggle-274, :scope > .settings-box-head > .collapse-toggle-274');
      if(hiddenButton){
        setCollapsed274(box,hiddenButton,!box.classList.contains('collapsed-274'));
        return true;
      }
    }
    return false;
  }

  function toggleTopReminder452(head){
    const box=head?.parentElement;
    if(!box)return false;

    if(box.id==='plannedIncomeReminder436'){
      if(typeof plannedReminderState450!=='undefined'&&typeof applyPlannedReminderCollapse450==='function'){
        plannedReminderState450=!plannedReminderState450;
        try{localStorage.setItem('reminderCollapsed450:planned',plannedReminderState450?'1':'0')}catch(_){ }
        applyPlannedReminderCollapse450();
        return true;
      }
      return false;
    }

    const kind={
      transferReminder365:'transfer',
      fixedRecurringReminder422:'fixed',
      cardPaymentReminder448:'card'
    }[box.id];
    if(kind&&typeof toggleReminderBox449==='function'){
      toggleReminderBox449(kind);
      return true;
    }
    return false;
  }

  document.addEventListener('click',event=>{
    const target=event.target;
    if(!(target instanceof Element))return;

    /* 상단 알림 박스 */
    const reminderHead=target.closest(
      '#plannedIncomeReminder436 > .fixed-recurring-reminder-head-422,'+
      '#cardPaymentReminder448 > .card-payment-reminder-head-448,'+
      '#fixedRecurringReminder422 > .fixed-recurring-reminder-head-422,'+
      '#transferReminder365 > .transfer-reminder-head-365'
    );
    if(reminderHead){
      if(clickedControl452(target,reminderHead))return;
      if(toggleTopReminder452(reminderHead))event.preventDefault();
      return;
    }

    /* 공통 섹션/설정 박스 */
    const commonHead=target.closest('.section-head,.settings-title-row-315,.settings-box-head');
    if(commonHead){
      const parent=commonHead.parentElement;
      if(parent?.matches('.collapsible-320[data-collapse-key320],.collapsible-274')){
        if(clickedControl452(target,commonHead))return;
        if(toggleGenericSection452(commonHead))event.preventDefault();
        return;
      }
    }

    /* 기간별 카드값 카드별 상세: 기존 + 버튼은 숨기고 제목 옆 빈 곳도 클릭 가능 */
    const paymentHead=target.closest('.payment-card-range-340 > .payment-card-head-340');
    if(paymentHead){
      if(clickedControl452(target,paymentHead))return;
      const cardId=paymentHead.parentElement?.dataset?.paymentCard340;
      if(cardId&&typeof togglePaymentCardRange340==='function'){
        event.preventDefault();
        togglePaymentCardRange340(cardId);
      }
    }
  });

  function forceVersion452(){
    document.title='가계부 48.52차';
    document.querySelectorAll('.version-pill').forEach(element=>element.textContent='48.52차');
    const box=[...document.querySelectorAll('#settings .settings-box')]
      .find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){
      const paragraph=box.querySelector('p');
      const badge=box.querySelector('.badge');
      if(paragraph)paragraph.innerHTML='<b>가계부 48.52차</b>가 적용되어 있습니다. 접기/펴기 전용 버튼을 없애고 제목과 제목 옆 빈 공간을 눌러 접고 펼치도록 PC·모바일 조작 방식을 통일했습니다. 기존 기능과 계산 방식은 그대로 유지됩니다.';
      if(badge)badge.textContent='현재 버전 48.52차';
    }
  }

  /* 이전 버전의 지연 버전표시 함수도 45.2로 고정 */
  try{forceVersion451=forceVersion452}catch(_){ }
  try{forceVersion450=forceVersion452}catch(_){ }
  try{forceVersion449=forceVersion452}catch(_){ }
  try{forceVersion448=forceVersion452}catch(_){ }

  forceVersion452();
  window.addEventListener('load',()=>setTimeout(forceVersion452,0));
  [100,350,800,1500,2800,4600,6800,9000,11800,13500].forEach(delay=>setTimeout(forceVersion452,delay));
})();
;

/* ---- [111] v453-planned-transfer-settle-script ---- */
function ensurePlannedTransferSettleModal453(){
  let dialog=document.getElementById('plannedTransferSettleModal453');
  if(dialog)return dialog;
  dialog=document.createElement('dialog');
  dialog.id='plannedTransferSettleModal453';
  dialog.innerHTML=`<form class="modal" id="plannedTransferSettleForm453">
    <div class="modal-head"><h2>이체 완료 확인</h2><button aria-label="닫기" class="icon-btn" onclick="closeDialog('plannedTransferSettleModal453')" type="button">×</button></div>
    <input id="plannedTransferSettleFlowId453" type="hidden"/>
    <div class="planned-transfer-settle-route-453" id="plannedTransferSettleRoute453"></div>
    <div class="form-grid" style="margin-top:12px">
      <label>실제 이체일<input id="plannedTransferSettleDate453" type="date" required/></label>
      <label>실제 이체금액<input class="money-input" id="plannedTransferSettleAmount453" inputmode="numeric" required/></label>
    </div>
    <div class="planned-transfer-settle-preview-453" id="plannedTransferSettlePreview453"></div>
    <div class="form-actions"><button class="ghost-btn" onclick="closeDialog('plannedTransferSettleModal453')" type="button">취소</button><button class="primary-btn" type="submit">이체 완료</button></div>
  </form>`;
  document.body.appendChild(dialog);
  dialog.querySelector('#plannedTransferSettleForm453')?.addEventListener('submit',event=>{
    event.preventDefault();
    const id=document.getElementById('plannedTransferSettleFlowId453')?.value||'';
    const flow=(state.cashflows||[]).find(item=>item.id===id&&item.plannedTopup&&!item.plannedCompleted);
    if(!flow)return;
    const date=document.getElementById('plannedTransferSettleDate453')?.value||localToday42Fix();
    const amount=Math.max(0,parseMoney(document.getElementById('plannedTransferSettleAmount453')?.value||0));
    if(!date||amount<=0){alert('실제 이체일과 이체금액을 확인해주세요.');return}
    flow.amount=amount;
    flow.plannedCompleted=true;
    flow.plannedCompletedDate=date;
    closeDialog('plannedTransferSettleModal453');
    saveState();
    try{closeDialog('monthlyDetailModal')}catch(error){}
    try{renderTransferReminder365()}catch(error){}
  });
  return dialog;
}

function openPlannedTransferSettle453(id){
  const flow=(state.cashflows||[]).find(item=>item.id===id&&item.plannedTopup&&!item.plannedCompleted);
  if(!flow)return;
  ensurePlannedTransferSettleModal453();
  const source=accountById(flow.accountId);
  const target=accountById(flow.targetAccountId);
  document.getElementById('plannedTransferSettleFlowId453').value=flow.id;
  document.getElementById('plannedTransferSettleDate453').value=localToday42Fix();
  document.getElementById('plannedTransferSettleAmount453').value=Number(flow.amount||0).toLocaleString('ko-KR');
  document.getElementById('plannedTransferSettleRoute453').textContent=`${source?.name||'보내는 통장'} → ${target?.name||'받는 통장'}`;
  document.getElementById('plannedTransferSettlePreview453').innerHTML=`예정금액 <b>${won(flow.amount)}</b> · 실제 이체금액이 다르면 위 금액을 수정한 뒤 완료해주세요. 완료 후에는 두 통장 잔액에 실제 금액으로 반영됩니다.`;
  installMoneyInputs();
  openDialog('plannedTransferSettleModal453');
}

completePlannedTransfer365=function(id){openPlannedTransferSettle453(id)};
completeTopup280=function(id){openPlannedTransferSettle453(id)};

// 45.2에서 완료 후 수정하며 표식이 사라진 항목 중, 앱이 만든 정확한 이름 + 오늘 예정인 수기이체만 복구합니다.
function repairTodayManualTransfer453(){
  let changed=false;
  (state.cashflows||[]).forEach(flow=>{
    if(
      flow?.type==='transfer'&&
      !flow.plannedTopup&&
      !flow.recurringItemId&&
      String(flow.description||'').trim()==='수기 이체 예정'&&
      String(flow.date||'')===localToday42Fix()
    ){
      flow.plannedTopup=true;
      flow.plannedCompleted=true;
      flow.plannedCompletedDate=localToday42Fix();
      flow.cardBillingMonth=String(flow.date||'').slice(0,7);
      flow.overdraftPriorityMode='manual';
      flow.manualScheduledTransfer368=true;
      changed=true;
    }
  });
  if(changed){saveState();try{renderTransferReminder365()}catch(error){}}
  return changed;
}

function forceVersion453(){
  document.title='가계부 48.52차';
  document.querySelectorAll('.version-pill').forEach(element=>element.textContent='48.52차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const paragraph=box.querySelector('p');
    const badge=box.querySelector('.badge');
    if(paragraph)paragraph.innerHTML='<b>가계부 48.52차</b>가 적용되어 있습니다. 수기 이체예정을 완료할 때 실제 이체금액과 날짜를 확인·수정할 수 있고, 완료 후 통장 거래내역에서 금액을 수정해도 이체예정 출신·완료상태·완료일이 유지됩니다.';
    if(badge)badge.textContent='현재 버전 48.52차';
  }
}

ensurePlannedTransferSettleModal453();
repairTodayManualTransfer453();
forceVersion453();
window.addEventListener('load',()=>setTimeout(()=>{repairTodayManualTransfer453();forceVersion453()},0));
[200,800,1800,3600,7000].forEach(delay=>setTimeout(forceVersion453,delay));
;

/* ---- [112] v454-settlement-return-script ---- */
// ===== 47.16차 =====
// 1) 카드 고정지출 승인 확인: 이번 달 실제 결제카드 변경 가능
function ensureRecurringCardSelector454(){
  const form=document.getElementById('recurringCardSettleForm294');
  const grid=form?.querySelector('.form-grid');
  if(!form||!grid)return null;
  let wrap=document.getElementById('recurringCardSettleCardWrap454');
  if(!wrap){
    wrap=document.createElement('div');
    wrap.id='recurringCardSettleCardWrap454';
    wrap.innerHTML=`<label>이번 달 실제 결제카드</label><select id="recurringCardSettleCard454" required></select><div class="settle-method-hint-454">여기서 바꿔도 고정항목의 다음 달 기본 카드는 바뀌지 않습니다.</div>`;
    const preview=document.getElementById('recurringCardSettlePreview294');
    if(preview)grid.insertBefore(wrap,preview);
    else grid.appendChild(wrap);
  }
  return wrap;
}
function populateRecurringCardSelector454(selected=''){
  ensureRecurringCardSelector454();
  const select=document.getElementById('recurringCardSettleCard454');
  if(!select)return;
  const cards=(state.cards||[]);
  select.innerHTML=cards.map(card=>`<option value="${esc(card.id)}">${esc(card.name)}${card.cardType==='debit'?' · 체크카드':''}</option>`).join('');
  if(selected&&cards.some(card=>card.id===selected))select.value=selected;
}
const openRecurringCardSettleModalBefore454=openRecurringCardSettleModal294;
openRecurringCardSettleModal294=function(id){
  const result=openRecurringCardSettleModalBefore454(id);
  const purchase=(state.purchases||[]).find(item=>item.id===id);
  populateRecurringCardSelector454(purchase?.cardId||'');
  return result;
};
ensureRecurringCardSelector454();
document.getElementById('recurringCardSettleForm294')?.addEventListener('submit',event=>{
  const id=document.getElementById('recurringCardSettlePurchaseId294')?.value||'';
  const purchase=(state.purchases||[]).find(item=>item.id===id);
  const cardId=document.getElementById('recurringCardSettleCard454')?.value||'';
  if(!purchase)return;
  if(!cardId||!cardById(cardId)){
    event.preventDefault();
    event.stopImmediatePropagation();
    alert('실제 결제카드를 선택해주세요.');
    return;
  }
  const oldCardId=purchase.cardId||'';
  if(cardId!==oldCardId&&!purchase.recurringSettled){
    // 승인 전 카드 변경이면 이전 카드의 결제상태를 새 카드로 잘못 이어받지 않습니다.
    purchase.schedules=[];
  }
  purchase.cardId=cardId;
  purchase.actualCardChanged454=cardId!==(recurringDefinition422(purchase.recurringItemId)?.cardId||cardId);
},true);
// 체크카드로 바꾼 경우에는 승인일에 연결통장에서 즉시 출금되도록 마무리합니다.
document.getElementById('recurringCardSettleForm294')?.addEventListener('submit',()=>{
  const id=document.getElementById('recurringCardSettlePurchaseId294')?.value||'';
  const purchase=(state.purchases||[]).find(item=>item.id===id);
  const card=cardById(purchase?.cardId||'');
  if(!purchase?.recurringSettled||card?.cardType!=='debit')return;
  (purchase.schedules||[]).forEach(schedule=>{
    schedule.paid=true;
    schedule.paidDate=purchase.recurringSettledDate||purchase.date||today();
    schedule.paidAccountId=card.accountId||'';
  });
  saveState();
});

// 2) 통장 고정수입·지출 확인: 이미 있던 금액/통장 선택을 명확히 결제수단 변경으로 표시
const openRecurringSettleModalBefore454=openRecurringSettleModal;
openRecurringSettleModal=function(id){
  const result=openRecurringSettleModalBefore454(id);
  const flow=(state.cashflows||[]).find(item=>item.id===id);
  const select=document.getElementById('recurringSettleAccount');
  const wrap=select?.closest('.full')||select?.parentElement;
  const label=wrap?.querySelector('label');
  if(label)label.textContent=flow?.type==='income'?'실제 입금 통장':'실제 결제·출금 통장';
  if(wrap&&!wrap.querySelector('.settle-method-hint-454')){
    const hint=document.createElement('div');
    hint.className='settle-method-hint-454';
    hint.textContent='이번 달 실제 처리 통장을 바꿀 수 있습니다. 다음 달 고정항목의 기본 통장은 그대로 유지됩니다.';
    wrap.appendChild(hint);
  }
  return result;
};

// 3) 수기/보충 이체 예정 완료: 금액뿐 아니라 보내는 통장·받는 통장도 완료 직전에 변경 가능
function ensurePlannedTransferAccounts454(){
  const form=document.getElementById('plannedTransferSettleForm453');
  const grid=form?.querySelector('.form-grid');
  if(!form||!grid)return;
  if(!document.getElementById('plannedTransferSettleSource454')){
    const sourceWrap=document.createElement('label');
    sourceWrap.innerHTML='실제 보내는 통장<select id="plannedTransferSettleSource454" required></select>';
    const targetWrap=document.createElement('label');
    targetWrap.innerHTML='실제 받는 통장<select id="plannedTransferSettleTarget454" required></select>';
    grid.insertBefore(targetWrap,grid.firstElementChild);
    grid.insertBefore(sourceWrap,grid.firstElementChild);
  }
}
function fillPlannedTransferAccounts454(sourceId='',targetId=''){
  ensurePlannedTransferAccounts454();
  const source=document.getElementById('plannedTransferSettleSource454');
  const target=document.getElementById('plannedTransferSettleTarget454');
  if(!source||!target)return;
  const accounts=state.accounts||[];
  source.innerHTML=accounts.map(account=>`<option value="${esc(account.id)}">${esc(account.name)} · ${signedWon279(accountBalance(account.id))}</option>`).join('');
  if(sourceId&&accounts.some(account=>account.id===sourceId))source.value=sourceId;
  const actualSource=source.value||sourceId;
  const targets=accounts.filter(account=>account.id!==actualSource);
  target.innerHTML=targets.map(account=>`<option value="${esc(account.id)}">${esc(account.name)} · ${signedWon279(accountBalance(account.id))}</option>`).join('');
  if(targetId&&targets.some(account=>account.id===targetId))target.value=targetId;
}
function refreshPlannedTransferRoute454(){
  const source=accountById(document.getElementById('plannedTransferSettleSource454')?.value||'');
  const target=accountById(document.getElementById('plannedTransferSettleTarget454')?.value||'');
  const route=document.getElementById('plannedTransferSettleRoute453');
  if(route)route.textContent=`${source?.name||'보내는 통장'} → ${target?.name||'받는 통장'}`;
}
ensurePlannedTransferSettleModal453();
ensurePlannedTransferAccounts454();
const openPlannedTransferSettleBefore454=openPlannedTransferSettle453;
openPlannedTransferSettle453=function(id){
  const flow=(state.cashflows||[]).find(item=>item.id===id&&item.plannedTopup&&!item.plannedCompleted);
  const result=openPlannedTransferSettleBefore454(id);
  if(flow){
    fillPlannedTransferAccounts454(flow.accountId||'',flow.targetAccountId||'');
    refreshPlannedTransferRoute454();
  }
  return result;
};
document.getElementById('plannedTransferSettleSource454')?.addEventListener('change',()=>{
  const oldTarget=document.getElementById('plannedTransferSettleTarget454')?.value||'';
  fillPlannedTransferAccounts454(document.getElementById('plannedTransferSettleSource454')?.value||'',oldTarget);
  refreshPlannedTransferRoute454();
});
document.getElementById('plannedTransferSettleTarget454')?.addEventListener('change',refreshPlannedTransferRoute454);
document.getElementById('plannedTransferSettleForm453')?.addEventListener('submit',event=>{
  const id=document.getElementById('plannedTransferSettleFlowId453')?.value||'';
  const flow=(state.cashflows||[]).find(item=>item.id===id&&item.plannedTopup&&!item.plannedCompleted);
  if(!flow)return;
  const source=document.getElementById('plannedTransferSettleSource454')?.value||'';
  const target=document.getElementById('plannedTransferSettleTarget454')?.value||'';
  if(!source||!target||source===target){
    event.preventDefault();
    event.stopImmediatePropagation();
    alert('실제 보내는 통장과 받는 통장을 다르게 선택해주세요.');
    return;
  }
  flow.accountId=source;
  flow.targetAccountId=target;
},true);

// 4) 투자 원금을 되돌려 받을 때 원래 투자금 출금내역을 삭제하지 않고 '투자금 반환/회수' 입금으로 기록
function ensureInvestmentReturnModal454(){
  let dialog=document.getElementById('investmentReturnModal454');
  if(dialog)return dialog;
  dialog=document.createElement('dialog');
  dialog.id='investmentReturnModal454';
  dialog.innerHTML=`<form class="modal" id="investmentReturnForm454">
    <div class="modal-head"><h2>투자금 반환·회수</h2><button type="button" class="icon-btn" aria-label="닫기" onclick="closeDialog('investmentReturnModal454')">×</button></div>
    <input type="hidden" id="investmentReturnId454"/>
    <div class="investment-return-summary-454" id="investmentReturnSummary454"></div>
    <div class="form-grid" style="margin-top:12px">
      <div><label>입금일</label><input type="date" id="investmentReturnDate454" required/></div>
      <div><label>돌려받을 통장</label><select id="investmentReturnAccount454" required></select></div>
      <div><label>회수 원금</label><input class="money-input" inputmode="numeric" id="investmentReturnPrincipal454" required/></div>
      <div><label>수익</label><input class="money-input" inputmode="numeric" id="investmentReturnProfit454" value="0"/></div>
      <div><label>손실</label><input class="money-input" inputmode="numeric" id="investmentReturnLoss454" value="0"/></div>
      <div><label>실제 입금액</label><input id="investmentReturnActual454" readonly/></div>
      <label class="full investment-return-check-454"><input type="checkbox" id="investmentReturnClose454"/><span><b>이 반환 후 회수 완료 처리</b><br>패찰처럼 투자금이 전부 돌아와 더 이상 진행하지 않을 때 사용합니다.</span></label>
      <div class="full"><label>메모</label><textarea id="investmentReturnMemo454" placeholder="예: 경매 패찰로 입찰보증금 반환"></textarea></div>
    </div>
    <div class="form-actions"><button type="button" class="ghost-btn" onclick="closeDialog('investmentReturnModal454')">취소</button><button type="submit" class="primary-btn">반환 입금 기록</button></div>
  </form>`;
  document.body.appendChild(dialog);
  ['investmentReturnPrincipal454','investmentReturnProfit454','investmentReturnLoss454'].forEach(id=>{
    dialog.querySelector('#'+id)?.addEventListener('input',updateInvestmentReturnPreview454);
  });
  dialog.querySelector('#investmentReturnForm454')?.addEventListener('submit',saveInvestmentReturn454);
  return dialog;
}
function updateInvestmentReturnPreview454(){
  const principal=Math.max(0,parseMoney(document.getElementById('investmentReturnPrincipal454')?.value||0));
  const profit=Math.max(0,parseMoney(document.getElementById('investmentReturnProfit454')?.value||0));
  const loss=Math.max(0,parseMoney(document.getElementById('investmentReturnLoss454')?.value||0));
  const actual=principal+profit-loss;
  const input=document.getElementById('investmentReturnActual454');
  if(input)input.value=(actual<0?'-':'')+Math.abs(actual).toLocaleString('ko-KR')+'원';
  const item=(state.investments||[]).find(row=>row.id===document.getElementById('investmentReturnId454')?.value);
  if(item){
    const before=investmentRemainingPrincipal388(item);
    const close=document.getElementById('investmentReturnClose454');
    if(close&&!close.dataset.userTouched454)close.checked=principal>=before&&before>0;
  }
}
function openInvestmentReturn454(id){
  const item=(state.investments||[]).find(row=>row.id===id);
  if(!item)return;
  const remaining=Math.max(0,Number(investmentRemainingPrincipal388(item)||0));
  if(remaining<=0&&!confirm('현재 투자금이 0원입니다. 그래도 추가 반환/수익 입금을 기록할까요?'))return;
  ensureInvestmentReturnModal454();
  document.getElementById('investmentReturnId454').value=item.id;
  document.getElementById('investmentReturnDate454').value=typeof localToday42Fix==='function'?localToday42Fix():today();
  const account=document.getElementById('investmentReturnAccount454');
  account.innerHTML=(state.accounts||[]).filter(row=>row.accountType!=='cash').map(row=>`<option value="${esc(row.id)}">${esc(row.name)} · ${signedWon279(accountBalance(row.id))}</option>`).join('');
  document.getElementById('investmentReturnPrincipal454').value=remaining.toLocaleString('ko-KR');
  document.getElementById('investmentReturnProfit454').value='0';
  document.getElementById('investmentReturnLoss454').value='0';
  document.getElementById('investmentReturnMemo454').value=item.investmentType==='auction'?'경매 패찰·미낙찰 등 투자금 반환':'';
  const close=document.getElementById('investmentReturnClose454');
  close.dataset.userTouched454='';
  close.checked=remaining>0;
  close.onchange=()=>{close.dataset.userTouched454='1'};
  document.getElementById('investmentReturnSummary454').innerHTML=`<b>${esc(item.name)}</b><br>원래 투자금 출금내역은 그대로 남기고, 반환받은 금액을 별도의 투자금 회수 입금으로 기록합니다.<br>현재 투자금 <b>${won(remaining)}</b>`;
  installMoneyInputs();
  updateInvestmentReturnPreview454();
  openDialog('investmentReturnModal454');
}
function saveInvestmentReturn454(event){
  event.preventDefault();
  const id=document.getElementById('investmentReturnId454')?.value||'';
  const item=(state.investments||[]).find(row=>row.id===id);
  if(!item)return;
  const date=document.getElementById('investmentReturnDate454')?.value||'';
  const accountId=document.getElementById('investmentReturnAccount454')?.value||'';
  const principal=Math.max(0,parseMoney(document.getElementById('investmentReturnPrincipal454')?.value||0));
  const profit=Math.max(0,parseMoney(document.getElementById('investmentReturnProfit454')?.value||0));
  const loss=Math.max(0,parseMoney(document.getElementById('investmentReturnLoss454')?.value||0));
  const actual=principal+profit-loss;
  const remaining=Math.max(0,Number(investmentRemainingPrincipal388(item)||0));
  if(!date||!accountId||actual<=0){alert('입금일·돌려받을 통장·반환금액을 확인해주세요.');return}
  if(principal>remaining){alert(`회수 원금은 현재 투자금 ${won(remaining)}을 초과할 수 없습니다.`);return}
  state.cashflows.push({
    id:uid('flow'),type:'deposit',date,accountId,targetAccountId:'',
    description:`${item.name} 투자금 반환`,amount:actual,
    majorCategoryId:'',subCategoryId:'',majorCategory:'',subCategory:'',
    memo:document.getElementById('investmentReturnMemo454')?.value.trim()||'',
    budgetSource:'personal',excludeFromIncome:true,
    counterpartyType:'investment',counterpartyAccountId:'',
    investmentId:item.id,investmentType:item.investmentType,
    investmentPrincipalReturn:principal,investmentProfit:profit,investmentLoss:loss,
    investmentReturn454:true
  });
  const remainingAfter=Math.max(0,remaining-principal);
  if(document.getElementById('investmentReturnClose454')?.checked||remainingAfter<=0){
    item.status='closed';
    item.closedDate397=date;
    item.closedDate=date;
  }
  closeDialog('investmentReturnModal454');
  saveState();
  try{renderInvestments353()}catch(error){}
  try{renderInvestmentExpenses388()}catch(error){}
}

// 투자 목록에 반환 버튼 추가
const investmentRowHtmlBefore454=investmentRowHtml399;
investmentRowHtml399=function(item){
  let html=investmentRowHtmlBefore454(item);
  const button=`<button type="button" class="small-btn" onclick="event.stopPropagation();openInvestmentReturn454('${item.id}')">투자금 반환</button>`;
  const marker=`<button type="button" class="small-btn"\n              onclick="event.stopPropagation();openInvestmentModal353('${item.id}')">수정</button>`;
  if(html.includes(marker))html=html.replace(marker,button+'\n            '+marker);
  return html;
};
ensureInvestmentReturnModal454();
try{renderInvestments353()}catch(error){console.error('45.4 투자금 반환 버튼 표시 오류',error)}

// 5) 백업 내용의 버전과 다운로드 파일명을 실제 현재 차수로 통일
const buildBackupBefore454=buildBackup27;
buildBackup27=function(scope='all'){
  const data=buildBackupBefore454(scope);
  data.backupVersion='46.4';
  return data;
};
const downloadBefore454=download;
download=function(filename,...args){
  let next=String(filename||'');
  if(/^가계부_[0-9]+(?:\.[0-9]+)?차_.*백업/i.test(next)){
    next=next.replace(/^가계부_[0-9]+(?:\.[0-9]+)?차_/,'가계부_48.52차_');
  }
  return downloadBefore454(next,...args);
};

// 화면/PWA에 남아 있던 과거 버전 표시도 최종 현재 차수로 고정
function forceVersion454(){
  document.title='가계부 48.52차';
  document.querySelectorAll('.version-pill').forEach(element=>element.textContent='48.52차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const paragraph=box.querySelector('p');
    const badge=box.querySelector('.badge');
    if(paragraph)paragraph.innerHTML='<b>가계부 48.52차</b>가 적용되어 있습니다. 45.4차에서 서로 다른 버전 표시 감시가 충돌해 화면이 느려질 수 있던 문제를 제거했고, 결제수단 변경·투자금 반환·백업 버전 기능은 그대로 유지됩니다.';
    if(badge)badge.textContent='현재 버전 48.52차';
  }
}
forceVersion454();
const versionTitle454=document.querySelector('title');
if(versionTitle454){
  new MutationObserver(()=>{}).observe(versionTitle454,{childList:true,characterData:true,subtree:true});
}
[50,250,900,2000,4000,7200,10000].forEach(delay=>setTimeout(forceVersion454,delay));
window.addEventListener('load',()=>setTimeout(()=>{forceVersion454();try{renderInvestments353()}catch(error){}},0));
;

