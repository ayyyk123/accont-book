/*! 가계부 스크립트: 17-debts-loans-recurring — 받을돈·목적자금 무결성·저장 대기열·대출 상환·고정항목 보존·받을돈 다건(v4711~v4750) */
/* ---- [130] v4711-specific-stale-date-debt-delete-fix2 ---- */
// ===== 47.16차 삭제 수정 2: 2026-08 데이트비에 남은 미처리 자동 받을 돈 삭제 허용 + 재생성 방지 =====
// 다른 금전거래/목적자금 계산은 건드리지 않고, 사용자가 삭제한 이 미처리 자동 받을 돈만 다시 만들지 않습니다.
(function(){
  function n4711d(v){const n=Number(v);return Number.isFinite(n)?n:0}
  function processed4711d(d){return (d?.payments||[]).reduce((s,p)=>s+n4711d(p.amount),0)}
  function suppressionStore4711d(){
    state.autoPurposeDebtDeleteSuppress4711=state.autoPurposeDebtDeleteSuppress4711&&typeof state.autoPurposeDebtDeleteSuppress4711==='object'?state.autoPurposeDebtDeleteSuppress4711:{};
    return state.autoPurposeDebtDeleteSuppress4711;
  }
  function key4711d(d){
    if(!d)return '';
    return `${String(d.purposeFundId||'')}|${String(d.purposeMonth||'')}|${String(d.title||'')}`;
  }
  function isExactStaleDateDebt4711d(d){
    if(!d||d.type!=='receivable'||!d.autoPurposeReceivable)return false;
    if(processed4711d(d)!==0||n4711d(d.waivedAmount)!==0||n4711d(d.budgetWriteoffAmount478)!==0)return false;
    const fund=typeof purposeFundById==='function'?purposeFundById(d.purposeFundId):null;
    const text=`${String(d.title||'')} ${String(fund?.name||'')}`;
    return String(d.purposeMonth||'')==='2026-08'&&text.includes('데이트비');
  }
  function removeSuppressedUnprocessed4711d(){
    const store=suppressionStore4711d();
    const before=(state.debts||[]).length;
    state.debts=(state.debts||[]).filter(d=>{
      if(!d?.autoPurposeReceivable)return true;
      if(!store[key4711d(d)])return true;
      // 이미 실제 입금/면제/생활비부담이 있는 정상 기록은 절대 삭제하지 않습니다.
      return !(processed4711d(d)===0&&n4711d(d.waivedAmount)===0&&n4711d(d.budgetWriteoffAmount478)===0);
    });
    return (state.debts||[]).length!==before;
  }

  // 목적자금 자동계산이 같은 미처리 항목을 다시 생성해도, 사용자가 삭제한 정확한 항목만 즉시 제거합니다.
  if(typeof syncPurposeReceivable290==='function'){
    const syncPurposeReceivableBefore4711Delete2=syncPurposeReceivable290;
    syncPurposeReceivable290=function(fundId,month){
      const result=syncPurposeReceivableBefore4711Delete2.apply(this,arguments);
      removeSuppressedUnprocessed4711d();
      return result;
    };
  }

  if(typeof deleteDebt==='function'){
    const deleteDebtBefore4711Delete2=deleteDebt;
    deleteDebt=function(id){
      const debt=(state.debts||[]).find(item=>item.id===id);
      if(!isExactStaleDateDebt4711d(debt))return deleteDebtBefore4711Delete2(id);
      if(!confirm('이 2026-08 데이트비 자동 받을 돈을 삭제할까요?'))return;

      suppressionStore4711d()[key4711d(debt)]=true;
      state.debts=(state.debts||[]).filter(item=>item.id!==id);

      // 확인을 누른 즉시 현재 화면에서 사라지게 합니다.
      try{if(typeof renderDebts==='function')renderDebts()}catch(error){console.warn('47.11 데이트비 삭제 화면 반영 실패',error)}
      try{if(typeof safeStateLocalWrite476==='function')safeStateLocalWrite476()}catch(_){ }
      try{
        const r=saveState();
        if(r&&typeof r.catch==='function')r.catch(error=>console.warn('47.11 데이트비 삭제 Firebase 저장 실패',error));
      }catch(error){console.warn('47.11 데이트비 삭제 저장 실패',error)}
      return;
    };
  }

  // 클라우드 자료가 적용되는 순간에도 이미 삭제 표시된 미처리 항목이 되살아나지 않게 합니다.
  if(typeof applyCloudMaster458==='function'){
    const applyCloudMasterBefore4711Delete2=applyCloudMaster458;
    applyCloudMaster458=function(...args){
      const localSuppress={...(state.autoPurposeDebtDeleteSuppress4711||{})};
      const result=applyCloudMasterBefore4711Delete2.apply(this,args);
      state.autoPurposeDebtDeleteSuppress4711={...(state.autoPurposeDebtDeleteSuppress4711||{}),...localSuppress};
      if(removeSuppressedUnprocessed4711d()){
        try{if(typeof safeStateLocalWrite476==='function')safeStateLocalWrite476()}catch(_){ }
        setTimeout(()=>{try{saveState()}catch(error){console.warn('47.11 데이트비 삭제상태 재저장 실패',error)}},0);
      }
      return result;
    };
  }

  // 현재 메모리에 삭제표시가 이미 있으면 렌더 전에 한 번 정리합니다.
  try{if(removeSuppressedUnprocessed4711d()&&typeof renderDebts==='function')renderDebts()}catch(_){ }
})();
;

/* ---- [131] v4714-temporary-counterparty-option-guard ---- */
// ===== 47.16차: 임시계정 거래상대 옵션 안정화 (무한 MutationObserver 제거) =====
(()=>{
  const VALUE='temporary';
  const LABEL='임시계정 (미확인 금액)';

  function ensureTemporaryCounterpartyOption4714(){
    const select=document.getElementById('cashflowCounterpartyType354');
    if(!select)return null;

    let option=[...select.options].find(item=>item.value===VALUE);
    if(!option){
      option=document.createElement('option');
      option.value=VALUE;
      option.textContent=LABEL;
      const investment=[...select.options].find(item=>item.value==='investment');
      if(investment?.nextSibling)select.insertBefore(option,investment.nextSibling);
      else select.appendChild(option);
    }else{
      // 값이 실제로 다를 때만 DOM을 수정합니다.
      if(option.textContent!==LABEL)option.textContent=LABEL;
      if(option.disabled)option.disabled=false;
      if(option.hidden)option.hidden=false;
    }
    return select;
  }

  // 통장 입출금 창을 열거나 수정할 때만 옵션을 확인합니다.
  // document.body 전체 MutationObserver는 사용하지 않습니다.
  if(typeof openCashflowModal==='function'){
    const before=openCashflowModal;
    openCashflowModal=function(...args){
      const result=before.apply(this,args);
      ensureTemporaryCounterpartyOption4714();
      requestAnimationFrame(ensureTemporaryCounterpartyOption4714);
      return result;
    };
  }
  if(typeof editCashflow==='function'){
    const before=editCashflow;
    editCashflow=function(...args){
      const result=before.apply(this,args);
      ensureTemporaryCounterpartyOption4714();
      requestAnimationFrame(ensureTemporaryCounterpartyOption4714);
      return result;
    };
  }

  document.addEventListener('focusin',event=>{
    if(event.target?.id==='cashflowCounterpartyType354')ensureTemporaryCounterpartyOption4714();
  });

  // 기존 44.7 보조함수도 동일한 안전 함수 사용
  window.ensureTemporaryAccountOption445=ensureTemporaryCounterpartyOption4714;

  ensureTemporaryCounterpartyOption4714();
})();
;

/* ---- [132] v4715-temporary-hold-semantics ---- */
// ===== 47.16차: 통장으로 들어온 소득 제외 금액을 임시계정에 '보관'하는 방향으로 수정 =====
(()=>{
  function tempDelta4715(flow){
    const amount=Number(flow?.amount||0);
    if(flow?.temporarySemantics4715==='hold'){
      // 새 방식: 통장 입금 = 임시계정 보관(+), 통장 출금 = 임시계정 차감(-)
      return flow.type==='deposit'?amount:-amount;
    }
    // 기존 데이터는 예전 의미를 그대로 유지
    return flow.type==='withdrawal'?amount:-amount;
  }

  temporaryBalance445=function(){
    return temporaryFlows445().reduce((sum,flow)=>sum+tempDelta4715(flow),0);
  };
  temporaryHistoryRows445=function(){
    let balance=0;
    return temporaryFlows445({includeFuture:true})
      .slice()
      .sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.id||'').localeCompare(String(b.id||'')))
      .map(flow=>{const delta=tempDelta4715(flow);balance+=delta;return {flow,delta,balance}})
      .reverse();
  };

  function tempOptionLabel4715(){
    const select=document.getElementById('cashflowCounterpartyType354');
    if(!select)return;
    const option=[...select.options].find(item=>item.value==='temporary');
    if(!option)return;
    const type=document.getElementById('cashflowType')?.value||'';
    option.textContent=type==='deposit'?'임시계정에 보관 (미확인 금액)':type==='withdrawal'?'임시계정에서 차감 (미확인 금액)':'임시계정 (미확인 금액)';
  }

  const updateBefore4715=updateCashflowMovementUI354;
  updateCashflowMovementUI354=function(){
    const result=updateBefore4715.apply(this,arguments);
    tempOptionLabel4715();
    const type=document.getElementById('cashflowType')?.value||'';
    const cp=document.getElementById('cashflowCounterpartyType354')?.value||'';
    const cpLabel=document.querySelector('#cashflowCounterpartyTypeWrap354 > label');
    if(cpLabel)cpLabel.textContent=cp==='temporary'?'처리 방식':'거래 상대';
    if((type==='deposit'||type==='withdrawal')&&cp==='temporary'){
      const desc=document.getElementById('cashflowDescription');
      const oldTexts=['임시계정에서 통장 입금','미확인 금액 임시계정 보관'];
      if(desc&&(!desc.value.trim()||oldTexts.includes(desc.value.trim()))){
        desc.value=type==='deposit'?'통장 입금 · 임시계정 보관':'통장 출금 · 임시계정 차감';
      }
    }
    return result;
  };

  const renderCardBefore4715=renderTemporaryAccountCard445;
  renderTemporaryAccountCard445=function(){
    const result=renderCardBefore4715.apply(this,arguments);
    const card=document.querySelector('#accountCards .temporary-account-card-445');
    const meta=card?.querySelector('.line-row-meta');
    if(meta){
      const count=temporaryFlows445().length;
      meta.textContent=`현재 ${count}건 · 실제 통장 잔액에는 반영 · 생활비/소득 제외 · 임시계정 금액은 자산합계에 별도 중복합산하지 않음`;
    }
    return result;
  };

  const renderTempBefore4715=renderTemporaryHistory445;
  renderTemporaryHistory445=function(){
    ensureTemporaryHistoryModal445();
    const summary=document.getElementById('temporaryHistorySummary445');
    const list=document.getElementById('temporaryHistoryList445');
    if(!summary||!list)return;
    const rows=temporaryHistoryRows445(),current=temporaryBalance445();
    summary.innerHTML=`<span class="account-history-chip-364">현재 미확인 잔액 <b>${signedWon279(current)}</b></span><span class="account-history-chip-364">등록 <b>${rows.length}건</b></span>`;
    list.innerHTML=rows.length?rows.map(({flow,delta,balance})=>{
      const account=accountById(flow.accountId);
      const isHold=flow.temporarySemantics4715==='hold';
      const title=flow.description||(flow.type==='deposit'?'통장 입금 · 임시계정 보관':'통장 출금 · 임시계정 차감');
      const direction=isHold
        ?(flow.type==='deposit'?`${account?.name||'통장'} 입금 → 임시계정 보관`:`${account?.name||'통장'} 출금 → 임시계정 차감`)
        :(flow.type==='withdrawal'?`${account?.name||'통장'} → 임시계정`:`임시계정 → ${account?.name||'통장'}`);
      return `<div class="temporary-history-row-445"><span>${esc(flow.date||'')}</span><span class="temporary-history-main-445"><b>${esc(title)}</b><small>${esc(direction)}${flow.memo?` · ${esc(flow.memo)}`:''}</small></span><span class="temporary-history-amount-445 ${delta>=0?'positive':'negative'}">${delta>=0?'+':'-'}${won(Math.abs(delta))}</span><span class="temporary-history-balance-445">임시잔액 ${signedWon279(balance)} · <button type="button" class="mini-link" onclick="editCashflow('${flow.id}')">수정</button> <button type="button" class="mini-link" onclick="deleteCashflow('${flow.id}')">삭제</button></span></div>`;
    }).join(''):'<div class="empty">임시계정에 보관 중인 금액이 없습니다.</div>';
  };

  // 임시계정 안내문도 현재 의미에 맞춥니다.
  const ensureModalBefore4715=ensureTemporaryHistoryModal445;
  ensureTemporaryHistoryModal445=function(){
    const dialog=ensureModalBefore4715.apply(this,arguments);
    const notice=dialog?.querySelector('.notice');
    if(notice)notice.innerHTML='<b>소득·지출로 확정하지 않은 통장 입출금 금액을 임시로 보관하는 곳입니다.</b><br>통장에 실제 들어온 금액은 통장 잔액에 반영되지만 생활비·소득에는 포함되지 않습니다. 용도가 확정되면 해당 거래를 수정하거나 삭제 후 실제 거래로 입력하세요.';
    return dialog;
  };

  // 거래상대 문구도 혼동되지 않게 합니다.
  const refresh4715=()=>{try{tempOptionLabel4715();renderTemporaryAccountCard445();if(document.getElementById('temporaryHistoryModal445')?.open)renderTemporaryHistory445()}catch(_){}};
  document.getElementById('cashflowType')?.addEventListener('change',()=>setTimeout(refresh4715,0));
  document.getElementById('cashflowCounterpartyType354')?.addEventListener('change',()=>setTimeout(refresh4715,0));
  refresh4715();
})();
;

/* ---- [133] v4722-overdraft-total-limit-script ---- */
(()=>{
  function overdraftAccounts4722(){
    return activeAccounts4823().filter(account=>
      account?.accountType==='overdraft'||
      Number(account?.overdraftLimit||0)>0||
      Number(account?.initialBalance||0)<0
    );
  }

  function renderOverdraftLimitTotal4722(){
    const element=document.getElementById('overdraftLimitTotal4722');
    if(!element)return;
    const total=overdraftAccounts4722().reduce(
      (sum,account)=>sum+Math.max(0,Number(account.overdraftLimit||0)),
      0
    );
    element.textContent=won(total);
  }

  if(typeof renderLoans==='function'){
    const renderLoansBefore4722=renderLoans;
    renderLoans=function(...args){
      const result=renderLoansBefore4722.apply(this,args);
      renderOverdraftLimitTotal4722();
      return result;
    };
  }

  renderOverdraftLimitTotal4722();
  window.addEventListener('load',()=>setTimeout(renderOverdraftLimitTotal4722,520));
})();
;

/* ---- [134] v4728-external-deposit-no-counterparty-script ---- */
// ===== 47.33차: 통장 입금(소득 제외) 외부입금 · 상대계좌 없음 =====
(()=>{
  const VERSION4728='49';
  const EXTERNAL4728='external';

  function isExternalDeposit4728(flow){
    return Boolean(flow&&flow.type==='deposit'&&flow.counterpartyType===EXTERNAL4728);
  }

  function normalizeExternalDeposit4728(flow={}){
    return {
      ...flow,
      type:'deposit',
      targetAccountId:'',
      majorCategory:'',
      subCategory:'',
      majorCategoryId:'',
      subCategoryId:'',
      budgetSource:'personal',
      excludeFromIncome:true,
      counterpartyType:EXTERNAL4728,
      counterpartyAccountId:'',
      investmentId:'',
      investmentType:'',
      investmentPrincipalReturn:0,
      investmentProfit:0,
      investmentLoss:0,
      temporarySemantics4715:'',
      temporaryAccount445:false,
      temporaryAccount447:false
    };
  }

  // 저장/복원 정규화 과정에서 외부입금이 현금계좌 거래로 바뀌지 않도록 보존합니다.
  if(typeof normalizeMovement354==='function'){
    const normalizeMovementBefore4728=normalizeMovement354;
    normalizeMovement354=function(flow={}){
      if(isExternalDeposit4728(flow))return normalizeExternalDeposit4728(flow);
      return normalizeMovementBefore4728(flow);
    };
  }

  if(typeof normalizeState==='function'){
    const normalizeStateBefore4728=normalizeState;
    normalizeState=function(raw){
      const normalized=normalizeStateBefore4728(raw);
      const externalById=new Map((Array.isArray(raw?.cashflows)?raw.cashflows:[])
        .filter(isExternalDeposit4728)
        .map(flow=>[flow.id,flow]));
      if(externalById.size){
        normalized.cashflows=(normalized.cashflows||[]).map(flow=>{
          const source=externalById.get(flow.id);
          return source?normalizeExternalDeposit4728({...flow,...source}):flow;
        });
      }
      return normalized;
    };
  }

  // 페이지 시작 단계에서 이전 정규화가 먼저 실행됐더라도 로컬 원본의 외부입금 표식을 복구합니다.
  try{
    const raw=JSON.parse(localStorage.getItem(STORE_KEY)||'null');
    const externalById=new Map((Array.isArray(raw?.cashflows)?raw.cashflows:[])
      .filter(isExternalDeposit4728)
      .map(flow=>[flow.id,flow]));
    if(externalById.size&&Array.isArray(state?.cashflows)){
      state.cashflows=state.cashflows.map(flow=>{
        const source=externalById.get(flow.id);
        return source?normalizeExternalDeposit4728({...flow,...source}):flow;
      });
    }
  }catch(error){console.warn('47.33 외부입금 로컬 복구 확인 실패',error)}

  function ensureExternalOption4728(){
    const select=document.getElementById('cashflowCounterpartyType354');
    if(!select)return;
    let option=[...select.options].find(item=>item.value===EXTERNAL4728);
    if(!option){
      option=document.createElement('option');
      option.value=EXTERNAL4728;
      option.textContent='외부입금 · 상대계좌 없음';
      const temporary=[...select.options].find(item=>item.value==='temporary');
      if(temporary)select.insertBefore(option,temporary);
      else select.appendChild(option);
    }
    const type=document.getElementById('cashflowType')?.value||'';
    const enabled=type==='deposit';
    option.hidden=!enabled;
    option.disabled=!enabled;
    if(!enabled&&select.value===EXTERNAL4728)select.value='cash';
  }

  // 외부입금은 상대계좌/투자 선택이 전혀 필요하지 않습니다.
  const updateMovementBefore4728=updateCashflowMovementUI354;
  updateCashflowMovementUI354=function(){
    ensureExternalOption4728();
    const result=updateMovementBefore4728.apply(this,arguments);
    ensureExternalOption4728();
    const type=document.getElementById('cashflowType')?.value||'';
    const cp=document.getElementById('cashflowCounterpartyType354')?.value||'';
    if(type==='deposit'&&cp===EXTERNAL4728){
      ['cashflowCashAccountWrap354','cashflowInvestmentTypeWrap354','cashflowInvestmentWrap354','cashflowInvestmentReturnWrap354']
        .forEach(id=>{const el=document.getElementById(id);if(el)el.style.display='none'});
      const amount=document.getElementById('cashflowAmount');
      if(amount)amount.readOnly=false;
      const amountLabel=document.getElementById('cashflowAmountLabel354');
      if(amountLabel)amountLabel.textContent='입금 금액';
      const cpLabel=document.querySelector('#cashflowCounterpartyTypeWrap354 > label');
      if(cpLabel)cpLabel.textContent='거래 상대';
      const description=document.getElementById('cashflowDescription');
      if(description)description.placeholder='예: 계약금 환불, 보증금 반환, 잘못 보낸 돈 반환';
    }
    return result;
  };

  // 목록·통장 거래내역에는 현금계좌 미지정이 아니라 외부입금으로 표시합니다.
  const counterpartyNameBefore4728=movementCounterpartyName354;
  movementCounterpartyName354=function(flow){
    if(isExternalDeposit4728(flow))return '외부입금 · 상대계좌 없음';
    return counterpartyNameBefore4728(flow);
  };

  function syncExternalUI4728(){
    ensureExternalOption4728();
    try{updateCashflowMovementUI354()}catch(_){ }
  }
  document.getElementById('cashflowType')?.addEventListener('change',()=>setTimeout(syncExternalUI4728,0));
  document.getElementById('cashflowCounterpartyType354')?.addEventListener('change',()=>setTimeout(syncExternalUI4728,0));
  document.addEventListener('focusin',event=>{
    if(event.target?.id==='cashflowCounterpartyType354')ensureExternalOption4728();
  });
  ensureExternalOption4728();

  // 현재 버전 표시를 끝까지 47.33로 통일합니다.
  function forceVersion4728(){
    const target=`가계부 ${VERSION4728}차`;
    if(document.title!==target)document.title=target;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4728}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')]
      .find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){
      const p=box.querySelector('p');
      if(p)p.innerHTML=`<b>가계부 ${VERSION4728}차</b>가 적용되어 있습니다. 통장 입금(소득 제외)에 ‘외부입금 · 상대계좌 없음’을 추가해 다른 내 계좌를 차감하지 않고 입금받은 통장 잔액만 반영합니다.`;
      const badge=box.querySelector('.badge');
      if(badge)badge.textContent=`현재 버전 ${VERSION4728}차`;
    }
  }
  forceVersion4728();
  setTimeout(forceVersion4728,0);
  setTimeout(forceVersion4728,500);
  setTimeout(forceVersion4728,1800);

  try{if(typeof renderAll==='function')renderAll();}catch(error){console.warn('47.33 외부입금 화면 초기화 오류',error)}
})();
;

/* ---- [135] v4733-carryover-in-budget-detail ---- */
// ===== 47.33차: 전월 이월 출처를 기존 '월 예산 상세' 안에서 바로 표시 =====
(function(){
  const VERSION4733='49';

  function carryoverRows4733(month){
    const closingRows=[];

    // 기존 월마감 이월: monthlyBudgetCarryovers401의 기준 합계와만 맞춥니다.
    // 마감 후 추가 이월은 budgetCarryoverInto401에서 별도로 더해지므로
    // 기존 이월 합계 보정에 섞으면 +/− 보정행이 중복으로 생깁니다.
    Object.keys(state.monthlyBudgetRolloverDecisions401||{}).forEach(sourceMonth=>{
      let allocations=[];
      try{
        if(typeof decisionAllocations403==='function'){
          allocations=decisionAllocations403(sourceMonth)||[];
        }else{
          const d=state.monthlyBudgetRolloverDecisions401[sourceMonth];
          if(d?.decision==='carry'&&d?.targetMonth){
            allocations=[{targetMonth:d.targetMonth,amount:Number(d.amount||0)}];
          }
        }
      }catch(e){}
      allocations
        .filter(a=>a?.targetMonth===month&&Number(a?.amount||0)!==0)
        .forEach(a=>closingRows.push({
          sourceMonth,
          amount:Number(a.amount||0),
          kind:'월마감 이월'
        }));
    });

    // 아주 오래된 데이터 등 기존 월마감 출처를 복원할 수 없는 경우에만
    // legacy 합계와 기존 월마감 행을 맞춥니다. 마감 후 추가 이월은 여기서 제외합니다.
    const closingTotal=closingRows.reduce((sum,row)=>sum+Number(row.amount||0),0);
    const legacy=Number(state.monthlyBudgetCarryovers401?.[month]||0);
    if(!closingRows.length&&legacy){
      closingRows.push({sourceMonth:'출처 기록 없음',amount:legacy,kind:'기존 이월'});
    }else if(legacy && Math.round(closingTotal)!==Math.round(legacy)){
      const diff=legacy-closingTotal;
      if(diff)closingRows.push({sourceMonth:'기존 이월 조정',amount:diff,kind:'기존 이월'});
    }

    const adjustmentRows=[];
    (state.budgetPostCloseAdjustments4731||[])
      .filter(row=>row?.status==='applied'&&row?.targetMonth===month&&Number(row?.amount||0)!==0)
      .forEach(row=>adjustmentRows.push({
        sourceMonth:row.sourceMonth||'',
        amount:Number(row.amount||0),
        kind:'마감 후 추가 이월'
      }));

    return [...closingRows,...adjustmentRows];
  }

  function signed4733(amount){
    const n=Number(amount||0);
    return `${n>0?'+':n<0?'-':''}${won(Math.abs(n))}`;
  }

  function insertCarryoverRow4733(month){
    const body=document.getElementById('monthlyDetailBody');
    if(!body)return;
    body.querySelectorAll('.budget-carryover-row-4733').forEach(el=>el.remove());

    const rows=carryoverRows4733(month);
    if(!rows.length)return;

    const total=rows.reduce((sum,row)=>sum+Number(row.amount||0),0);
    const sourceText=rows.map(row=>{
      if(row.kind==='마감 후 추가 이월'){
        const source=row.sourceMonth?`${row.sourceMonth} 마감 후 추가 이월`:'마감 후 추가 이월';
        return `${source} ${signed4733(row.amount)}`;
      }
      const source=row.sourceMonth==='출처 기록 없음'||row.sourceMonth==='기존 이월 조정'
        ?row.sourceMonth
        :`${row.sourceMonth}에서 이월`;
      return `${source} ${signed4733(row.amount)}`;
    }).join(' · ');

    const html=`
      <div class="two-line-row budget-carryover-row-4733">
        <div class="row-top">
          <span>전월 이월</span>
          <span class="${total<0?'negative':'positive'}">${signed4733(total)}</span>
        </div>
        <div class="row-sub">
          <span>${esc(sourceText)}</span>
          <span></span>
        </div>
      </div>`;

    body.insertAdjacentHTML('afterbegin',html);
  }

  if(typeof showBudgetOverview413==='function'){
    const beforeShowBudgetOverview4733=showBudgetOverview413;
    showBudgetOverview413=function(month=''){
      const m=month||document.getElementById('mainMonth')?.value||currentMonth();
      const result=beforeShowBudgetOverview4733.apply(this,arguments);
      insertCarryoverRow4733(m);
      return result;
    };
  }

  if(typeof openMonthlyDetail==='function'){
    const beforeOpenMonthlyDetail4733=openMonthlyDetail;
    openMonthlyDetail=function(kind){
      const m=document.getElementById('mainMonth')?.value||currentMonth();
      const result=beforeOpenMonthlyDetail4733.apply(this,arguments);
      if(kind!=='income'&&kind!=='expense'&&kind!=='card'&&kind!=='savings'){
        insertCarryoverRow4733(m);
      }
      return result;
    };
  }

  // 47.33 버전 표시
  try{
    document.title=`가계부 ${VERSION4733}차`;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4733}차`);
  }catch(e){}
})();
;

/* ---- [136] v4743-fast-boot-and-pc-quick-menu ---- */
// ===== 47.45차: PC 모바일 메뉴 통일 + 초기 중복 전체렌더 방지 =====
(function(){
  const VERSION4743='49';

  if(typeof safeFinalRender407==='function'&&!safeFinalRender407.__v4743){
    const safeFinalRenderBefore4743=safeFinalRender407;
    safeFinalRender407=function(){
      if(window.__initialFullRender4743Done){
        try{if(typeof unlockSplash408==='function')unlockSplash408(); else if(typeof releaseBudgetSplash401==='function')releaseBudgetSplash401();}catch(_){ }
        return;
      }
      const result=safeFinalRenderBefore4743();
      window.__initialFullRender4743Done=true;
      return result;
    };
    safeFinalRender407.__v4743=true;
  }

  function forceVersion4743(){
    const target=`가계부 ${VERSION4743}차`;
    if(document.title!==target)document.title=target;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4743}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){
      const p=box.querySelector('p'),b=box.querySelector('.badge');
      if(p)p.innerHTML=`<b>가계부 ${VERSION4743}차</b>가 적용되어 있습니다. PC의 거래등록과 모바일 +입력이 같은 2단계 빠른입력 메뉴를 사용하고, 시작 시 누적되던 전체 렌더 호출을 한 번으로 합쳐 초기 로딩을 가볍게 했습니다. Firebase 동기화가 실제로 새 데이터를 적용할 때는 정상적으로 다시 렌더됩니다.`;
      if(b)b.textContent=`현재 버전 ${VERSION4743}차`;
    }
  }

  // 데스크톱 버튼이 과거 거래등록 모달로 되돌아가도 동일 빠른입력 메뉴를 사용합니다.
  document.querySelectorAll('.desktop-actions button').forEach(btn=>{
    if((btn.textContent||'').trim()==='거래등록')btn.setAttribute('onclick','openQuickMenu()');
  });

  forceVersion4743();
  window.addEventListener('pageshow',forceVersion4743);
})();
;

/* ---- [137] v4746-future-balance-fixed-transfer-script ---- */
(()=>{
  'use strict';
  const VERSION4746='49';
  const CURRENT_MONTH4746=()=>currentMonth();
  let futureProjectionCache4746=new Map();

  function ensure4746State(target=state){
    if(!target||typeof target!=='object')return;
    if(!target.autoFundingDefaultSources4746||typeof target.autoFundingDefaultSources4746!=='object'||Array.isArray(target.autoFundingDefaultSources4746))target.autoFundingDefaultSources4746={};
    if(!Array.isArray(target.recurringTransfers4746))target.recurringTransfers4746=[];
  }
  ensure4746State();

  function migrateAutoFundingDefaults4746(target=state){
    ensure4746State(target);
    const sourceMap=target.autoFundingSources4734||{};
    const byTarget=new Map();
    Object.entries(sourceMap).forEach(([key,sourceId])=>{
      const match=String(key).match(/^(\d{4}-\d{2})\|(.+)$/);if(!match||!sourceId)return;
      const [,month,targetId]=match;
      const prev=byTarget.get(targetId);
      if(!prev||month>prev.month)byTarget.set(targetId,{month,sourceId});
    });
    byTarget.forEach((row,targetId)=>{
      if(!target.autoFundingDefaultSources4746[targetId])target.autoFundingDefaultSources4746[targetId]=row.sourceId;
    });
  }
  migrateAutoFundingDefaults4746();

  const normalizeBefore4746=normalizeState;
  normalizeState=function(raw){
    const normalized=normalizeBefore4746(raw);
    normalized.autoFundingDefaultSources4746=(raw?.autoFundingDefaultSources4746&&typeof raw.autoFundingDefaultSources4746==='object'&&!Array.isArray(raw.autoFundingDefaultSources4746))?{...raw.autoFundingDefaultSources4746}:{};
    normalized.recurringTransfers4746=(Array.isArray(raw?.recurringTransfers4746)?raw.recurringTransfers4746:[]).map(row=>({
      id:row.id||uid('rtr'),description:String(row.description||'고정이체'),amount:Math.max(0,Number(row.amount||0)),day:Math.min(31,Math.max(1,Number(row.day||1))),
      sourceAccountId:row.sourceAccountId||'',targetAccountId:row.targetAccountId||'',startMonth:row.startMonth||currentMonth(),endMonth:row.endMonth||'',active:row.active!==false,memo:String(row.memo||''),
      // 47.94: 특정 월만 건너뛰며, 이후 달의 반복 설정은 보존합니다.
      skippedMonths47482:[...new Set((Array.isArray(row.skippedMonths47482)?row.skippedMonths47482:[]).filter(m=>/^\d{4}-(0[1-9]|1[0-2])$/.test(String(m))))]
    }));
    migrateAutoFundingDefaults4746(normalized);
    return normalized;
  };

  function sourceForMonth4746(targetId,month){
    ensure4746State();
    const monthKey=`${month}|${targetId}`;
    const id=state.autoFundingSources4734?.[monthKey]||state.autoFundingDefaultSources4746?.[targetId]||'';
    return activeAccounts4823().some(a=>a.id===id&&a.id!==targetId)?id:'';
  }
  function reserveFor4746(accountId){return Math.max(0,Number(state.autoFundingReserve4734?.[accountId]||0))}
  function monthRange4746(endMonth){
    const start=CURRENT_MONTH4746();
    if(!/^\d{4}-\d{2}$/.test(String(endMonth||''))||endMonth<start)return [];
    const out=[];let m=start,guard=0;
    while(m<=endMonth&&guard++<120){out.push(m);m=addMonths(m,1)}
    return out;
  }
  function isExistingAutoFundingRow4746(row){
    if(!row?.flowId)return false;
    const f=(state.cashflows||[]).find(x=>x.id===row.flowId);
    return !!f?.autoFunding4734;
  }
  function fixedTransferDone4746(id,month){
    return (state.cashflows||[]).find(f=>f.recurringTransfer4746&&f.recurringTransferId4746===id&&f.recurringTransferMonth4746===month);
  }
  function fixedTransferSkipped47482(row,month){
    return Boolean(row&&Array.isArray(row.skippedMonths47482)&&row.skippedMonths47482.includes(month));
  }
  function activeFixedTransfers4746(month){
    ensure4746State();
    return state.recurringTransfers4746.filter(r=>r.active&&r.startMonth<=month&&(!r.endMonth||r.endMonth>=month)&&!fixedTransferSkipped47482(r,month));
  }

  // 고정이체를 기존 통장 예정내역 계산에 포함합니다.
  const pendingBefore4746=pendingAccountItems280;
  pendingAccountItems280=function(accountId,month){
    const m=month||document.getElementById('mainMonth')?.value||currentMonth();
    const rows=pendingBefore4746(accountId,m).slice();
    activeFixedTransfers4746(m).forEach(r=>{
      if(fixedTransferDone4746(r.id,m))return;
      const date=`${m}-${String(clampDay(m,r.day)).padStart(2,'0')}`;
      const amount=Math.max(0,Number(r.amount||0));
      if(r.sourceAccountId===accountId)rows.push({kind:'fixedTransfer4746',recurringTransferId4746:r.id,date,title:r.description||'고정이체',amount:-amount,type:'fixedTransferOut4746',label:'고정이체 출금'});
      if(r.targetAccountId===accountId&&r.targetAccountId!==r.sourceAccountId)rows.push({kind:'fixedTransfer4746',recurringTransferId4746:r.id,date,title:r.description||'고정이체',amount:amount,type:'fixedTransferIn4746',label:'고정이체 입금'});
    });
    return rows.sort((a,b)=>(a.date||'').localeCompare(b.date||'')||(typeof pendingPriority280==='function'?pendingPriority280(a)-pendingPriority280(b):0)||(a.title||'').localeCompare(b.title||'','ko'));
  };
  pendingAccountItems279=pendingAccountItems280;

  const pendingRowBefore4746=typeof pendingRowHtml280==='function'?pendingRowHtml280:null;
  if(pendingRowBefore4746){
    pendingRowHtml280=function(row,accountId,month){
      if(row?.kind==='fixedTransfer4746'||row?.kind==='autoFundingVirtual4746'){
        return `<div class="two-line-row"><div class="row-top"><span><span class="badge transfer">${row.kind==='fixedTransfer4746'?'고정이체':'자동보충'}</span> ${esc(row.title||row.label||'이체')}</span><span class="${Number(row.amount||0)<0?'negative':'positive'}">${signedWon279(Number(row.amount||0))}</span></div><div class="row-sub"><span>${esc(row.date||'')} · ${esc(row.label||'예정 이체')}</span><span>예상잔액 계산용</span></div></div>`;
      }
      return pendingRowBefore4746(row,accountId,month);
    };
  }

  function simulation4746(endMonth){
    const cacheKey=endMonth;
    if(futureProjectionCache4746.has(cacheKey))return futureProjectionCache4746.get(cacheKey);
    const months=monthRange4746(endMonth);
    if(!months.length)return null;
    const accounts=activeAccounts4823().filter(a=>a?.id);
    const balances=new Map(accounts.map(a=>[a.id,Number(accountBalance(a.id)||0)]));
    const startActual=new Map(balances);
    const allItems=new Map(accounts.map(a=>[a.id,[]]));
    const allDays=new Map(accounts.map(a=>[a.id,[]]));
    const monthStartBalances=new Map();
    const autoPlansByMonthTarget=new Map();

    months.forEach(month=>{
      accounts.forEach(a=>monthStartBalances.set(`${month}|${a.id}`,Number(balances.get(a.id)||0)));
      const dateMap=new Map();
      accounts.forEach(a=>{
        const base=pendingAccountItems280(a.id,month).filter(row=>!isExistingAutoFundingRow4746(row));
        base.forEach(row=>{
          const date=row.date||`${month}-01`;
          if(!dateMap.has(date))dateMap.set(date,new Map());
          const perAccount=dateMap.get(date);
          if(!perAccount.has(a.id))perAccount.set(a.id,[]);
          perAccount.get(a.id).push({...row});
        });
      });

      [...dateMap.keys()].sort().forEach(date=>{
        const perAccount=dateMap.get(date);
        const starts=new Map(accounts.map(a=>[a.id,Number(balances.get(a.id)||0)]));
        const hadOutflow=new Set();
        perAccount.forEach((items,accountId)=>{
          items.sort((a,b)=>(typeof pendingPriority280==='function'?pendingPriority280(a)-pendingPriority280(b):0));
          items.forEach(item=>{balances.set(accountId,Number(balances.get(accountId)||0)+Number(item.amount||0));if(Number(item.amount||0)<0)hadOutflow.add(accountId)});
        });

        // 같은 날 연쇄 자동보충이 필요한 경우를 위해 여러 번 안정화하되, 순환 송금 방지를 위해 각 목표통장은 하루 한 번만 보충합니다.
        const fundedThisDate4746=new Set();
        for(let pass=0;pass<8;pass++){
          let changed=false;
          for(const target of accounts){
            const targetId=target.id;if(!hadOutflow.has(targetId)||fundedThisDate4746.has(targetId))continue;
            const sourceId=sourceForMonth4746(targetId,month);if(!sourceId||sourceId===targetId)continue;
            const reserve=reserveFor4746(targetId),before=Number(balances.get(targetId)||0);
            if(before>=reserve)continue;
            const amount=Math.max(0,Math.round(reserve-before));if(!amount)continue;
            fundedThisDate4746.add(targetId);
            balances.set(targetId,before+amount);
            balances.set(sourceId,Number(balances.get(sourceId)||0)-amount);
            hadOutflow.add(sourceId);
            const sourceItems=perAccount.get(sourceId)||[];
            const targetItems=perAccount.get(targetId)||[];
            sourceItems.push({kind:'autoFundingVirtual4746',date,title:`${target.name||'통장'} 자동보충`,amount:-amount,type:'autoFundingOut4746',label:'자동보충 이체 출금',virtualAutoFunding4746:true,targetAccountId:targetId});
            targetItems.push({kind:'autoFundingVirtual4746',date,title:`${target.name||'통장'} 자동보충`,amount:amount,type:'autoFundingIn4746',label:'자동보충 이체 입금',virtualAutoFunding4746:true,sourceAccountId:sourceId});
            perAccount.set(sourceId,sourceItems);perAccount.set(targetId,targetItems);
            const key=`${month}|${targetId}`;
            if(!autoPlansByMonthTarget.has(key))autoPlansByMonthTarget.set(key,[]);
            autoPlansByMonthTarget.get(key).push({date,amount,reason:'reserve-preserve',balanceBeforeFunding:before,balanceAfterFunding:before+amount});
            changed=true;
          }
          if(!changed)break;
        }

        accounts.forEach(a=>{
          const items=(perAccount.get(a.id)||[]).slice();
          if(!items.length)return;
          items.sort((x,y)=>(typeof pendingPriority280==='function'?pendingPriority280(x)-pendingPriority280(y):0));
          const start=Number(starts.get(a.id)||0),balance=Number(balances.get(a.id)||0),net=items.reduce((sum,row)=>sum+Number(row.amount||0),0);
          const limit=typeof overdraftLimit280==='function'?overdraftLimit280(a):0;
          const floor=typeof isOverdraftAccount280==='function'&&isOverdraftAccount280(a)&&limit>0?-limit:0;
          const shortage=Math.max(0,floor-balance),hasCard=items.some(r=>r.type==='cardDue');
          allItems.get(a.id).push(...items);
          allDays.get(a.id).push({date,items,start,net,balance,shortage,hasCard,topupNeed:Math.max(0,-balance),cumulativeNeed:Math.max(0,-balance),outflowLabels:items.filter(x=>Number(x.amount||0)<0).map(x=>x.label)});
        });
      });
    });
    const result={endMonth,months,balances,startActual,allItems,allDays,monthStartBalances,autoPlansByMonthTarget};
    futureProjectionCache4746.set(cacheKey,result);
    return result;
  }

  // 47.94: expose the existing read-only multi-account simulation to the final
  // projection renderer. Do not call saveState or materialize virtual transfers.
  window.ledgerAutoFundingPreview4793=simulation4746;

  // 미래 월은 '현재 실제잔액 + 오늘부터 선택월 말까지'를 누적 계산합니다.
  const timelineBefore4746=accountTimeline280;
  accountTimeline280=function(accountId,month){
    const m=month||document.getElementById('mainMonth')?.value||currentMonth();
    if(m<CURRENT_MONTH4746())return timelineBefore4746(accountId,m);
    const sim=simulation4746(m),a=accountById(accountId);
    if(!sim||!a)return timelineBefore4746(accountId,m);
    const current=Number(accountBalance(accountId)||0),pending=(sim.allItems.get(accountId)||[]).slice(),days=(sim.allDays.get(accountId)||[]).slice(),projected=Number(sim.balances.get(accountId)||0);
    const minBalance=days.reduce((min,d)=>Math.min(min,Number(d.balance||0)),current);
    return {account:a,current,pending,days,projected,minBalance,firstShortage:days.find(d=>d.shortage>0)||null,firstTopupNeed:days.find(d=>Number(d.topupNeed||0)>0)||null,futureRange4746:true,rangeStart4746:CURRENT_MONTH4746(),rangeEnd4746:m};
  };

  // 47.37의 실제 자동 이체예정 생성도 미래월 시작잔액을 누적 예상값으로 계산하도록 돕습니다.
  window.futureAutoFundingPlan4746=function(accountId,month){
    if(month<CURRENT_MONTH4746())return null;
    const sim=simulation4746(month),account=accountById(accountId);if(!sim||!account)return null;
    const key=`${month}|${accountId}`,plans=(sim.autoPlansByMonthTarget.get(key)||[]).map(x=>({...x}));
    const events=pendingAccountItems280(accountId,month).filter(row=>!isExistingAutoFundingRow4746(row));
    const loanIds=(typeof loanRecurringIds4734==='function'?loanRecurringIds4734():new Set());
    const triggers=events.filter(row=>row.kind==='cardDue'||(row.recurringId&&loanIds.has?.(row.recurringId)));
    const startBalance=Number(sim.monthStartBalances.get(key)||accountBalance(accountId)||0);
    const projectedAfter=Number(sim.balances.get(accountId)||0);
    return {account,month,reserve:reserveFor4746(accountId),startBalance,events,triggers,plans,projectedAfter,total:plans.reduce((s,p)=>s+Number(p.amount||0),0)};
  };

  // 기존 autoFundingPlan4734는 지역 함수라 직접 덮어쓸 수 없으므로, 표시/동기화에 쓰는 원본 코드가
  // 아래 전역 도우미를 사용할 수 있도록 소스에서 훅을 삽입했습니다.

  function clearProjection4746(){futureProjectionCache4746.clear()};window.clearProjection4746=clearProjection4746;
  const saveBefore4746=saveState;
  saveState=function(...args){clearProjection4746();const result=saveBefore4746.apply(this,args);clearProjection4746();try{renderRecurringTransfers4746()}catch(error){console.warn('47.46 예정 이체 표시 오류',error)}return result};
  const renderAllBefore4746=renderAll;
  renderAll=function(...args){clearProjection4746();const result=renderAllBefore4746.apply(this,args);try{renderRecurringTransfers4746()}catch(error){console.warn('47.46 예정 이체 표시 오류',error)}return result};
  document.getElementById('mainMonth')?.addEventListener('change',()=>{
    clearProjection4746();
    setTimeout(()=>{
      try{renderRecurringTransfers4746()}catch(_){ }
      const month=document.getElementById('mainMonth')?.value||currentMonth();
      // 기본 자동보충 설정이 있으면 선택한 미래월의 이체예정도 별도 '설정 저장' 없이 자동 생성합니다.
      if(month>=currentMonth()&&Object.keys(state.autoFundingDefaultSources4746||{}).length){try{saveState()}catch(error){console.warn('47.46 미래월 자동이체 생성 오류',error)}}
    },0);
  });

  function accountOptions4746(selected=''){
    return '<option value="">통장 선택</option>'+(state.accounts||[]).map(a=>`<option value="${esc(a.id)}" ${a.id===selected?'selected':''}>${esc(a.name)}${a.bank?` · ${esc(a.bank)}`:''}</option>`).join('');
  }
  function ensureFixedTransferUi4746(){
    const recurring=document.getElementById('recurring');if(!recurring)return;
    const head=recurring.querySelector('.section>.section-head .actions');
    if(head&&!head.querySelector('[data-open-fixed-transfer4746]')){
      const b=document.createElement('button');b.type='button';b.className='small-btn';b.dataset.openFixedTransfer4746='1';b.textContent='+ 고정이체';b.onclick=()=>openRecurringTransfer4746();head.appendChild(b);
    }
    const savings=document.getElementById('recurringSavingsSection');
    if(savings&&!document.getElementById('recurringTransferSection4746')){
      const section=document.createElement('div');section.id='recurringTransferSection4746';section.className='section collapsible-320 collapsed-320';section.style.margin='18px 0 0';section.setAttribute('data-collapse-key320','section:recurring:5.5:고정이체 목록');section.setAttribute('data-collapse-title320','고정이체 목록');
      section.innerHTML=`<div class="section-head"><div><h2>고정이체 목록</h2><div class="subtle" style="margin-top:5px">소득·지출이 아닌 통장 간 반복 이동입니다. 미래 통장잔액에는 출금·입금 양쪽 모두 반영됩니다.</div></div><span class="badge transfer" id="recurringTransferCount4746">0건</span><button aria-expanded="false" aria-label="고정이체 목록 펼치기" class="collapse-toggle-320" title="펼치기" type="button">+</button></div><div class="collapse-body-320"><div class="line-list fixed-transfer-list-4746" id="recurringTransferList4746"></div></div>`;
      savings.insertAdjacentElement('afterend',section);
      try{if(typeof setupCollapsibles320==='function')setupCollapsibles320()}catch(_){ }
    }
    const targetWrap=document.getElementById('recurringTargetAccountWrap');
    if(targetWrap&&!targetWrap.querySelector('.fixed-transfer-form-note-4746')){
      const note=document.createElement('div');note.className='fixed-transfer-form-note-4746';note.textContent='저축통장이 따로 없어도 일반통장을 입금 통장으로 선택할 수 있습니다. 선택한 통장의 미래 예상잔액에는 입금으로 반영됩니다.';targetWrap.appendChild(note);
    }
    if(!document.getElementById('recurringTransferModal4746')){
      const d=document.createElement('dialog');d.id='recurringTransferModal4746';d.innerHTML=`<form class="modal" id="recurringTransferForm4746"><div class="modal-head"><h2 id="recurringTransferTitle4746">고정이체 등록</h2><button aria-label="닫기" class="icon-btn" type="button" onclick="closeDialog('recurringTransferModal4746')">×</button></div><input id="recurringTransferId4746" type="hidden"/><div class="form-grid"><div><label>항목</label><input id="recurringTransferDescription4746" required placeholder="예: 비상금 통장 이동"/></div><div><label>매월 이체일</label><input id="recurringTransferDay4746" type="number" min="1" max="31" value="1" required/></div><div><label>보내는 통장</label><select id="recurringTransferSource4746" required></select></div><div><label>받는 통장</label><select id="recurringTransferTarget4746" required></select></div><div><label>금액</label><input id="recurringTransferAmount4746" class="money-input" inputmode="numeric" required/></div><div class="toggle-line"><input id="recurringTransferActive4746" type="checkbox" checked/><label for="recurringTransferActive4746" style="margin:0;color:var(--text)">사용 중</label></div><div><label>적용 시작월</label><input id="recurringTransferStart4746" type="month" required/></div><div><label>종료월 (선택)</label><input id="recurringTransferEnd4746" type="month"/></div><div class="full"><label>메모</label><textarea id="recurringTransferMemo4746"></textarea><div class="fixed-transfer-form-note-4746">고정이체는 소비·소득·저축 합계에는 넣지 않고 두 통장 잔액만 이동시킵니다.</div></div></div><div class="form-actions"><button class="ghost-btn" type="button" onclick="closeDialog('recurringTransferModal4746')">취소</button><button class="primary-btn" type="submit">저장</button></div></form>`;document.body.appendChild(d);
      document.getElementById('recurringTransferForm4746')?.addEventListener('submit',submitRecurringTransfer4746);
    }
  }

  window.openRecurringTransfer4746=function(id=''){
    ensureFixedTransferUi4746();
    const row=id?state.recurringTransfers4746.find(x=>x.id===id):null;
    document.getElementById('recurringTransferId4746').value=row?.id||'';
    document.getElementById('recurringTransferTitle4746').textContent=row?'고정이체 수정':'고정이체 등록';
    document.getElementById('recurringTransferDescription4746').value=row?.description||'';
    document.getElementById('recurringTransferDay4746').value=row?.day||1;
    document.getElementById('recurringTransferSource4746').innerHTML=accountOptions4746(row?.sourceAccountId||'');
    document.getElementById('recurringTransferTarget4746').innerHTML=accountOptions4746(row?.targetAccountId||'');
    document.getElementById('recurringTransferSource4746').value=row?.sourceAccountId||'';
    document.getElementById('recurringTransferTarget4746').value=row?.targetAccountId||'';
    document.getElementById('recurringTransferAmount4746').value=Number(row?.amount||0).toLocaleString('ko-KR');
    document.getElementById('recurringTransferStart4746').value=row?.startMonth||currentMonth();
    document.getElementById('recurringTransferEnd4746').value=row?.endMonth||'';
    document.getElementById('recurringTransferActive4746').checked=row?row.active!==false:true;
    document.getElementById('recurringTransferMemo4746').value=row?.memo||'';
    try{installMoneyInputs()}catch(_){ }
    openDialog('recurringTransferModal4746');
  };
  function submitRecurringTransfer4746(event){
    event.preventDefault();ensure4746State();
    const id=document.getElementById('recurringTransferId4746').value||'',source=document.getElementById('recurringTransferSource4746').value,target=document.getElementById('recurringTransferTarget4746').value;
    const start=document.getElementById('recurringTransferStart4746').value,end=document.getElementById('recurringTransferEnd4746').value;
    if(!source||!target||source===target){alert('서로 다른 보내는 통장과 받는 통장을 선택해주세요.');return}
    if(end&&end<start){alert('종료월은 시작월보다 빠를 수 없습니다.');return}
    const savedTransfer47482=id?state.recurringTransfers4746.find(x=>x.id===id):null;
    const row={id:id||uid('rtr'),description:document.getElementById('recurringTransferDescription4746').value.trim()||'고정이체',amount:Math.max(0,parseMoney(document.getElementById('recurringTransferAmount4746').value)),day:Number(document.getElementById('recurringTransferDay4746').value||1),sourceAccountId:source,targetAccountId:target,startMonth:start,endMonth:end,active:document.getElementById('recurringTransferActive4746').checked,memo:document.getElementById('recurringTransferMemo4746').value.trim(),skippedMonths47482:[...(savedTransfer47482?.skippedMonths47482||[])]};
    if(!row.amount){alert('금액을 입력해주세요.');return}
    state.recurringTransfers4746=id?state.recurringTransfers4746.map(x=>x.id===id?row:x):[...state.recurringTransfers4746,row];
    closeDialog('recurringTransferModal4746');saveState();
  }
  window.deleteRecurringTransfer4746=function(id){if(!confirm('이 고정이체를 삭제할까요?'))return;state.recurringTransfers4746=state.recurringTransfers4746.filter(x=>x.id!==id);saveState()};
  window.completeRecurringTransfer4746=function(id,month){
    const row=state.recurringTransfers4746.find(x=>x.id===id);if(!row||fixedTransferDone4746(id,month))return;
    if(fixedTransferSkipped47482(row,month)){alert('이번 달 취소된 고정이체입니다. 먼저 취소 해제를 눌러주세요.');return;}
    const date=today().slice(0,7)===month?today():`${month}-${String(clampDay(month,row.day)).padStart(2,'0')}`;
    state.cashflows.push({id:uid('flow'),type:'transfer',date,accountId:row.sourceAccountId,targetAccountId:row.targetAccountId,description:row.description,amount:Number(row.amount||0),majorCategoryId:'',subCategoryId:'',majorCategory:'',subCategory:'',memo:row.memo||'',recurringTransfer4746:true,recurringTransferId4746:row.id,recurringTransferMonth4746:month});saveState();
  };
  window.undoRecurringTransfer4746=function(id,month){const flow=fixedTransferDone4746(id,month);if(!flow)return;state.cashflows=state.cashflows.filter(x=>x!==flow);saveState()};

  // 47.94: 고정저축과 별개로 등록된 '고정이체'도 이번 달에만 취소할 수 있습니다.
  window.cancelRecurringTransferMonth47482=function(id,month){
    ensure4746State();
    const r=state.recurringTransfers4746.find(x=>x.id===id);
    if(!r||!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(month||'')))return;
    if(fixedTransferSkipped47482(r,month))return;
    if(!r.active||month<r.startMonth||(r.endMonth&&month>r.endMonth)){
      alert('이 달에 활성화된 고정이체가 아닙니다.');return;
    }
    const completed=(state.cashflows||[]).filter(f=>f.recurringTransfer4746===true&&f.recurringTransferId4746===id&&f.recurringTransferMonth4746===month);
    const msg=`${r.description||'고정이체'} ${month} 이체를 이번 달에만 취소할까요?\n\n`+
      (completed.length?`이미 이체 완료로 표시된 ${completed.length}건의 출금·입금 반영을 함께 취소합니다.\n`:'이번 달의 예정 출금·입금이 제외됩니다.\n')+
      `다음 달 이후의 고정이체는 그대로 유지됩니다.`;
    if(!confirm(msg))return;
    // 태그로 연결된 현재 월의 '이 고정이체'만 원복. 다른 통장 거래는 건드리지 않음.
    if(completed.length){
      const ids=new Set(completed.map(f=>f.id));
      state.cashflows=state.cashflows.filter(f=>!ids.has(f.id));
    }
    r.skippedMonths47482=[...new Set([...(r.skippedMonths47482||[]),month])].sort();
    saveState();
  };
  window.restoreRecurringTransferMonth47482=function(id,month){
    ensure4746State();
    const r=state.recurringTransfers4746.find(x=>x.id===id);
    if(!r||!fixedTransferSkipped47482(r,month))return;
    if(!confirm(`${r.description||'고정이체'}의 ${month} 이번 달 취소를 해제할까요?\n\n이체는 미완료(예정)로 돌아가며, 실제 완료한 경우에만 '이체 완료'를 눌러주세요.`))return;
    r.skippedMonths47482=r.skippedMonths47482.filter(m=>m!==month);
    saveState();
  };

  window.renderRecurringTransfers4746=function(){
    ensureFixedTransferUi4746();ensure4746State();
    const list=document.getElementById('recurringTransferList4746'),count=document.getElementById('recurringTransferCount4746');if(!list)return;
    const month=document.getElementById('mainMonth')?.value||currentMonth();
    const rows=state.recurringTransfers4746.slice().sort((a,b)=>Number(a.day||0)-Number(b.day||0)||String(a.description).localeCompare(String(b.description),'ko'));
    if(count)count.textContent=`${rows.length}건`;
    list.innerHTML=rows.length?rows.map(r=>{
      const done=fixedTransferDone4746(r.id,month),src=accountById(r.sourceAccountId)?.name||'출금통장',dst=accountById(r.targetAccountId)?.name||'입금통장';
      const activeMonth=r.active&&r.startMonth<=month&&(!r.endMonth||r.endMonth>=month);
      const skipped=activeMonth&&fixedTransferSkipped47482(r,month);
      const rid=JSON.stringify(r.id).replace(/"/g,'&quot;'),m=JSON.stringify(month).replace(/"/g,'&quot;');
      const monthlyActions=!activeMonth?'':skipped
        ?`<span class="badge">${month.slice(5,7)}월 이번 달 취소</span> <button class="small-btn" type="button" onclick="restoreRecurringTransferMonth47482(${rid},${m})">취소 해제</button>`
        :done
        ?`<span class="badge paid">${month.slice(5,7)}월 완료</span> <button class="small-btn" type="button" onclick="undoRecurringTransfer4746(${rid},${m})">완료 취소</button> <button class="small-btn danger" type="button" onclick="cancelRecurringTransferMonth47482(${rid},${m})">이번 달 취소</button>`
        :`<button class="small-btn primary" type="button" onclick="completeRecurringTransfer4746(${rid},${m})">${month.slice(5,7)}월 이체 완료</button> <button class="small-btn danger" type="button" onclick="cancelRecurringTransferMonth47482(${rid},${m})">이번 달 취소</button>`;
      return `<div class="two-line-row ${skipped?'fixed-transfer-skipped-47482':''}"><div class="row-top"><span>${esc(r.description)} <span class="badge fixed-transfer-badge-4746">고정이체</span>${!r.active?' <span class="badge">일시정지</span>':''}</span><span>${won(r.amount)}</span></div><div class="row-sub"><span>매월 ${r.day}일 · ${esc(src)} → ${esc(dst)}${r.startMonth?` · ${esc(r.startMonth)}부터`:''}${r.endMonth?` ~ ${esc(r.endMonth)}`:''}</span><span class="fixed-transfer-actions-47482">${monthlyActions} <button class="small-btn" type="button" onclick="openRecurringTransfer4746(${rid})">수정</button> <button class="small-btn danger" type="button" onclick="deleteRecurringTransfer4746(${rid})">삭제</button></span></div></div>`;
    }).join(''):'<div class="empty">등록된 고정이체가 없습니다.</div>';
  };

  // 자동보충 UI의 기존 월별 설정을 기본 설정으로 승격합니다.
  function migrateAndSaveDefaultsOnce4746(){
    const before=JSON.stringify(state.autoFundingDefaultSources4746||{});migrateAutoFundingDefaults4746();
    if(before!==JSON.stringify(state.autoFundingDefaultSources4746||{})){try{saveBefore4746()}catch(_){ }}
  }

  // 미래 누적 계산임을 잔액 상세에 표시합니다.
  const openAccountProjectionBefore4746=openAccountBalanceProjection279;
  openAccountBalanceProjection279=function(accountId,month=''){
    const m=month||document.getElementById('mainMonth')?.value||currentMonth();
    const result=openAccountProjectionBefore4746(accountId,m);
    if(m>currentMonth()){
      const title=document.getElementById('monthlyDetailTitle');if(title)title.textContent=`${Number(m.slice(5,7))}월 말 ${accountById(accountId)?.name||''} 예상잔액`;
      const summary=document.getElementById('monthlyDetailSummary');if(summary&&!summary.querySelector('.future-projection-note-4746'))summary.insertAdjacentHTML('beforeend',`<div class="future-projection-note-4746">현재 실제잔액에서 ${currentMonth()}의 남은 예정내역부터 ${m} 말까지 누적 계산한 값입니다. 카드 사용·고정항목이 바뀌면 자동으로 다시 계산됩니다.</div>`);
    }
    return result;
  };

  if(typeof buildBackup27==='function'){
    const backupBefore4746=buildBackup27;
    buildBackup27=function(scope='all'){
      const data=backupBefore4746(scope);ensure4746State();
      if(data?.state&&(scope==='all'||scope==='accounts'||scope==='recurring')){
        data.state.autoFundingDefaultSources4746=JSON.parse(JSON.stringify(state.autoFundingDefaultSources4746||{}));
        data.state.recurringTransfers4746=JSON.parse(JSON.stringify(state.recurringTransfers4746||[]));
        data.includedKeys=Object.keys(data.state);
        if(typeof stateCounts27==='function')data.counts=stateCounts27(data.state);
        if(typeof checksum27==='function'&&typeof stableStringify27==='function')data.checksum=checksum27(stableStringify27(data.state));
      }
      if(data&&typeof data==='object')data.backupVersion=VERSION4746;return data;
    };
  }

  function forceVersion4746(){
    const target=`가계부 ${VERSION4746}차`;if(document.title!==target)document.title=target;document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4746}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){const p=box.querySelector('p'),b=box.querySelector('.badge');if(p)p.innerHTML=`<b>가계부 ${VERSION4746}차</b>가 적용되어 있습니다. 자동보충은 월별 금액이 아니라 <b>기본 송금 통장 + 목표잔액</b>을 한 번 저장해 미래 모든 달에 적용하며, 카드값·고정지출 등이 바뀌면 예상이체액과 미래 반영 후 잔액을 다시 계산합니다. 미래 월의 통장잔액은 현재부터 선택한 월 말까지 누적 계산합니다. 또한 소비·소득과 별개인 <b>고정이체</b>를 등록해 보내는 통장과 받는 통장의 미래잔액에 함께 반영할 수 있습니다.`;if(b)b.textContent=`현재 버전 ${VERSION4746}차`;}
  }

  migrateAndSaveDefaultsOnce4746();ensureFixedTransferUi4746();renderRecurringTransfers4746();forceVersion4746();
  window.addEventListener('load',()=>setTimeout(()=>{clearProjection4746();ensureFixedTransferUi4746();renderRecurringTransfers4746();forceVersion4746()},900));
  window.addEventListener('pageshow',()=>{clearProjection4746();renderRecurringTransfers4746();forceVersion4746()});
})();
;

/* ---- [138] v4748-loan-interest-link-script ---- */
(()=>{
  'use strict';
  const loans4748=()=>{
    const general=(Array.isArray(state?.loans)?state.loans:[]).map(l=>({...l,_loanKind4749:'general'}));
    const overdrafts=(Array.isArray(state?.accounts)?state.accounts:[])
      .filter(a=>a&&(a.accountType==='overdraft'||Number(a.overdraftLimit||0)>0||Number(a.initialBalance||0)<0))
      .map(a=>({
        id:a.id,
        name:a.name||'마이너스통장',
        bank:a.bank||'',
        active:true,
        interestAccountId:a.id,
        recurringItemId:a.overdraftInterestRecurringId||'',
        _loanKind4749:'overdraft'
      }));
    return [...general,...overdrafts];
  };
  function loanOptions4748(selected=''){
    const rows=loans4748().slice().sort((a,b)=>(a.active===false)-(b.active===false)||String(a.name||'').localeCompare(String(b.name||''),'ko'));
    return '<option value="">대출을 선택하세요</option>'+rows.map(l=>`<option value="${esc(l.id)}"${l.id===selected?' selected':''}>${l._loanKind4749==='overdraft'?'[마이너스통장]':'[일반대출]'} ${esc(l.name||'대출')}${l.bank?` · ${esc(l.bank)}`:''}${l.active===false?' (종료)':''}</option>`).join('');
  }
  function selectedCashflowCategory4748(){
    const major=document.getElementById('cashflowMajor'),sub=document.getElementById('cashflowSub');
    if(!major||!sub)return {major:'',sub:''};
    return {major:major.options[major.selectedIndex]?.textContent?.trim()||'',sub:sub.options[sub.selectedIndex]?.textContent?.trim()||''};
  }
  function isLoanInterestCashflow4748(){
    const type=document.getElementById('cashflowType')?.value||'';
    const cat=selectedCashflowCategory4748();
    return type==='expense'&&cat.sub==='대출이자';
  }
  function inferLoanId4748(flow){
    if(flow?.loanId&&loans4748().some(l=>l.id===flow.loanId))return flow.loanId;
    if(flow?.recurringItemId){const linked=loans4748().find(l=>l.recurringItemId&&l.recurringItemId===flow.recurringItemId);if(linked)return linked.id;}
    const desc=String(flow?.description||'').trim();
    const exact=loans4748().find(l=>desc===`대출이자_${l.name}`||desc===`${l.name} 대출이자`);
    return exact?.id||'';
  }
  function refreshCashflowLoan4748(preferred){
    const wrap=document.getElementById('cashflowLoanWrap4748'),select=document.getElementById('cashflowLoan4748'),hint=document.getElementById('cashflowLoanHint4748');
    if(!wrap||!select)return;
    const show=isLoanInterestCashflow4748();
    wrap.style.display=show?'block':'none';
    wrap.hidden=!show;
    if(!show){select.required=false;select.value='';return;}
    const current=preferred!==undefined?preferred:(select.value||'');
    select.innerHTML=loanOptions4748(current);
    if(current&&[...select.options].some(o=>o.value===current))select.value=current;
    select.required=loans4748().length>0;
    if(hint)hint.textContent=loans4748().length?'선택한 일반대출 또는 마이너스통장의 이자 납부내역으로 연결됩니다.':'등록된 대출이 없습니다. 일반대출 또는 마이너스통장을 등록하면 이자내역을 대출별로 연결할 수 있습니다.';
  }
  const updateBefore4748=window.updateCashflowUI;
  if(typeof updateBefore4748==='function')window.updateCashflowUI=function(...args){const result=updateBefore4748.apply(this,args);setTimeout(()=>refreshCashflowLoan4748(),0);return result;};
  const openBefore4748=window.openCashflowModal;
  if(typeof openBefore4748==='function')window.openCashflowModal=function(type='income'){const result=openBefore4748.apply(this,arguments);setTimeout(()=>refreshCashflowLoan4748(''),0);return result;};
  const editBefore4748=window.editCashflow;
  if(typeof editBefore4748==='function')window.editCashflow=function(id){const flow=(state.cashflows||[]).find(x=>x.id===id);const result=editBefore4748.apply(this,arguments);setTimeout(()=>refreshCashflowLoan4748(inferLoanId4748(flow)),0);return result;};
  ['cashflowType','cashflowMajor','cashflowSub'].forEach(id=>document.getElementById(id)?.addEventListener('change',()=>setTimeout(()=>refreshCashflowLoan4748(),0)));
  document.getElementById('cashflowLoan4748')?.addEventListener('change',function(){
    const loan=loans4748().find(l=>l.id===this.value);if(!loan)return;
    const desc=document.getElementById('cashflowDescription');
    if(desc&&(!desc.value.trim()||/^대출\s*이자$/.test(desc.value.trim())||desc.value.trim()==='대출이자'))desc.value=`대출이자_${loan.name}`;
    const account=document.getElementById('cashflowAccount');
    if(account&&loan.interestAccountId&&[...account.options].some(o=>o.value===loan.interestAccountId)&&!document.getElementById('cashflowId')?.value)account.value=loan.interestAccountId;
  });

  function refreshRecurringLoan4748(flow){
    const wrap=document.getElementById('recurringSettleLoanWrap4748'),select=document.getElementById('recurringSettleLoan4748');if(!wrap||!select)return;
    const inferred=inferLoanId4748(flow);
    const loanInterest=Boolean(inferred)||String(flow?.subCategory||'').trim()==='대출이자'||/^대출이자_| 대출이자$/.test(String(flow?.description||''));
    wrap.hidden=!loanInterest;
    if(!loanInterest){select.required=false;select.value='';return;}
    select.innerHTML=loanOptions4748(inferred);
    if(inferred)select.value=inferred;
    select.required=loans4748().length>0;
  }
  const settleBefore4748=window.openRecurringSettleModal;
  if(typeof settleBefore4748==='function')window.openRecurringSettleModal=function(id){const flow=(state.cashflows||[]).find(x=>x.id===id);const result=settleBefore4748.apply(this,arguments);setTimeout(()=>refreshRecurringLoan4748(flow),0);return result;};

  let migrated=false;
  (state.cashflows||[]).forEach(flow=>{if(flow?.type!=='expense'||flow.loanId)return;const id=inferLoanId4748(flow);if(id){flow.loanId=id;migrated=true;}});
  if(migrated){try{saveState()}catch(error){console.warn('47.48 대출이자 연결 보강 저장 실패',error)}}
})();
;

/* ---- [139] app-version-4749-single-source ---- */
(()=>{
  const APP_VERSION='49';
  const title=document.querySelector('title');
  if(title){
    const fresh=document.createElement('title');
    fresh.textContent=`가계부 ${APP_VERSION}차`;
    title.replaceWith(fresh);
    new MutationObserver(()=>{
      const expected=`가계부 ${APP_VERSION}차`;
      if(fresh.textContent!==expected)fresh.textContent=expected;
    }).observe(fresh,{childList:true,characterData:true,subtree:true});
  }
  const sync=()=>{
    document.querySelectorAll('.version-pill').forEach(el=>{if(el.textContent!==`${APP_VERSION}차`)el.textContent=`${APP_VERSION}차`;});
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    const badge=box?.querySelector('.badge');
    if(badge&&badge.textContent!==`현재 버전 ${APP_VERSION}차`)badge.textContent=`현재 버전 ${APP_VERSION}차`;
  };
  sync();
  window.addEventListener('pageshow',sync);
})();
;

/* ---- [140] v4750-giftcard-debt-settlement ---- */
/* ===== 47.76차: 금전거래 처리수단 '상품권' 추가 ===== */
(function(){
  const GIFT_CARD_ACCOUNT_ID_4750='__giftcard__';
  const GIFT_CARD_NAME_4750='상품권';

  // 실제 통장은 아니지만 기존 표시 로직에서 '통장 미지정'으로 보이지 않도록
  // 가상 조회대상으로만 제공합니다. state.accounts에는 넣지 않으므로 통장 잔액/통장 수에는 포함되지 않습니다.
  if(typeof accountById==='function'){
    const accountByIdBefore4750=accountById;
    accountById=function(id){
      if(id===GIFT_CARD_ACCOUNT_ID_4750){
        return {id:GIFT_CARD_ACCOUNT_ID_4750,name:GIFT_CARD_NAME_4750,bank:'',accountType:'giftcard',initialBalance:0,virtual4750:true};
      }
      return accountByIdBefore4750(id);
    };
  }

  function ensureGiftCardOption4750(select){
    if(!select)return;
    if(!select.querySelector(`option[value="${GIFT_CARD_ACCOUNT_ID_4750}"]`)){
      const option=document.createElement('option');
      option.value=GIFT_CARD_ACCOUNT_ID_4750;
      option.textContent=GIFT_CARD_NAME_4750;
      select.appendChild(option);
    }
  }

  // 받을 돈/줄 돈 처리창의 '반영 통장' 목록 맨 아래에 상품권 추가
  if(typeof openDebtPaymentModal==='function'){
    const openDebtPaymentModalBefore4750=openDebtPaymentModal;
    openDebtPaymentModal=function(id){
      const result=openDebtPaymentModalBefore4750.apply(this,arguments);
      ensureGiftCardOption4750(document.getElementById('debtPaymentAccount'));
      return result;
    };
  }

  // 상품권으로 처리된 과거 정산건을 수정할 때도 선택값이 사라지지 않게 유지
  if(typeof editCashflow==='function'){
    const editCashflowBefore4750=editCashflow;
    editCashflow=function(id){
      const flow=(state.cashflows||[]).find(row=>row.id===id);
      const result=editCashflowBefore4750.apply(this,arguments);
      if(flow?.accountId===GIFT_CARD_ACCOUNT_ID_4750){
        const select=document.getElementById('cashflowAccount');
        ensureGiftCardOption4750(select);
        if(select)select.value=GIFT_CARD_ACCOUNT_ID_4750;
      }
      return result;
    };
  }

  // 상세보기에서 가상 상품권 정산은 실제 통장내역이 아니라는 점을 명확히 표시
  if(typeof debtPaymentsHtml449==='function'){
    const debtPaymentsHtmlBefore4750=debtPaymentsHtml449;
    debtPaymentsHtml449=function(debt){
      const html=debtPaymentsHtmlBefore4750.apply(this,arguments);
      if(!(debt?.payments||[]).some(p=>p.accountId===GIFT_CARD_ACCOUNT_ID_4750))return html;
      // accountById 패치로 표시명은 이미 상품권이므로 추가 변경 없이 반환
      return html;
    };
  }

  // 버전 표시는 한 값으로 고정
  function forceVersion4750(){
    const version='49';
    const target=`가계부 ${version}차`;
    if(document.title!==target)document.title=target;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${version}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){
      const badge=box.querySelector('.badge');if(badge)badge.textContent=`현재 버전 ${version}차`;
      const p=box.querySelector('p');if(p&&p.innerHTML.includes('가계부'))p.innerHTML=p.innerHTML.replace(/가계부\s*\d+\.\d+차/g,`가계부 ${version}차`);
    }
  }
  forceVersion4750();
  window.addEventListener('load',()=>setTimeout(forceVersion4750,0));
  [300,1000,2500,5000].forEach(ms=>setTimeout(forceVersion4750,ms));
})();
;

