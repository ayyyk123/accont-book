/*! 가계부 스크립트: 04-recurring-calendar-all-tab — 고정수입/지출/저축 월 조정·취소·고정 달력·All 탭 재구성(v293~v310) */
/* ---- [14] v293-recurring-cancel-tab-month-sync ---- */
// ===== 29.3차: 통장 고정지출 이번 달 취소 + 탭/월 동기화 =====
function cancelRecurringAccountMonth293(flowId){
  const f=(state.cashflows||[]).find(x=>x.id===flowId);
  if(!f||!f.recurringItemId||!f.recurringMonth||f.type!=='expense')return;
  const month=f.recurringMonth;
  const settledText=f.settled?'\n\n이미 통장 잔액에 반영된 출금도 함께 취소되어 통장잔액과 예산이 복원됩니다.':'';
  if(!confirm(`${f.description||'고정지출'}을(를) ${Number(month.slice(5,7))}월에만 취소할까요?\n\n이 달 소비에서 제외되고 남은 예산이 다시 늘어납니다. 고정항목 자체는 다음 달부터 계속 유지됩니다.${settledText}`))return;
  const key=recurringSkipKey(f.recurringItemId,month);
  if(!state.recurringSkips.includes(key))state.recurringSkips.push(key);
  state.cashflows=state.cashflows.filter(x=>x.id!==flowId);
  saveState();
}
function restoreRecurringAccountMonth293(recurringId,month){
  const key=recurringSkipKey(recurringId,month);
  state.recurringSkips=state.recurringSkips.filter(x=>x!==key);
  saveState();
}


function setActiveTabWithoutScroll293(id){
  document.querySelectorAll('.panel').forEach(p=>p.classList.toggle('active',p.id===id));
  document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===id));
  const info=TAB_INFO[id]||[id,''];
  const title=document.getElementById('activeViewTitle'),desc=document.getElementById('activeViewDesc');
  if(title)title.textContent=info[0];
  if(desc)desc.textContent=info[1];
  if(id==='statistics')renderStatistics();
}

let activeTabBeforeMonthChange293='purchases';
const mainMonth293=document.getElementById('mainMonth');
mainMonth293?.addEventListener('change',()=>{
  activeTabBeforeMonthChange293=document.querySelector('.panel.active')?.id||'purchases';
  const m=mainMonth293.value||currentMonth();
  ['purchaseMonthFilter','billingMonthFilter','ledgerMonthFilter','statsMonth'].forEach(id=>{const el=document.getElementById(id);if(el)el.value=m});
},true);
mainMonth293?.addEventListener('change',()=>{
  setActiveTabWithoutScroll293(activeTabBeforeMonthChange293||'purchases');
  if(activeTabBeforeMonthChange293==='payments')renderPayments();
},false);

const switchTabBefore293=switchTab;
switchTab=function(id){
  if(id==='payments'){
    const m=document.getElementById('mainMonth')?.value||currentMonth();
    const billing=document.getElementById('billingMonthFilter');
    if(billing)billing.value=m;
  }
  switchTabBefore293(id);
  if(id==='payments')renderPayments();
};

renderAll();
;

/* ---- [15] v294-recurring-month-amount-adjustment ---- */
// ===== 29.4차: 고정수입·고정지출 이번 달 실제 금액 수정 =====
function recurringBaseAmount294(recurringId, fallback=0){
  const item=(state.recurringItems||[]).find(x=>x.id===recurringId);
  return Number(item?.amount ?? fallback ?? 0);
}

openRecurringSettleModal=function(id){
  if(!state.accounts.length){alert('통장을 먼저 등록해주세요.');openAccountModal();return}
  const f=(state.cashflows||[]).find(x=>x.id===id);if(!f)return;
  const base=recurringBaseAmount294(f.recurringItemId,f.amount),month=f.recurringMonth||f.date?.slice(0,7)||currentMonth();
  document.getElementById('recurringSettleFlowId').value=id;
  document.getElementById('recurringSettleDate').value=f.settledDate||f.date||today();
  const settleDateLabel=document.querySelector('label[for="recurringSettleDate"]')||document.getElementById('recurringSettleDate')?.previousElementSibling;
  if(settleDateLabel)settleDateLabel.textContent=f.type==='income'?'실제 입금일':'실제 출금일';
  document.getElementById('recurringSettleAmount').value=Number(f.amount||0).toLocaleString('ko-KR');
  document.getElementById('recurringSettleAccount').innerHTML=state.accounts.map(a=>`<option value="${a.id}">${esc(a.name)}</option>`).join('');
  document.getElementById('recurringSettleAccount').value=f.settledAccountId||f.accountId||state.accounts[0].id;
  const title=document.querySelector('#recurringSettleModal h2');
  if(title)title.textContent=f.type==='income'?'이번 달 고정수입 입금 확인':'이번 달 고정지출 납부 확인';
  const submit=document.querySelector('#recurringSettleForm .primary-btn');
  if(submit)submit.textContent=f.settled?'금액 수정 저장':(f.type==='income'?'입금 확인':'납부 확인');
  document.getElementById('recurringSettlePreview').innerHTML=
    `기본 고정금액 <b>${won(base)}</b> · 입력한 실제 금액은 <b>${esc(month)}</b>에만 반영됩니다.<br>`+
    `${f.type==='income'?'이번 달 소득·예산 기준과 통장 입금액':'이번 달 소비·남은 예산과 통장 출금액'}이 입력금액으로 함께 바뀝니다.`;
  installMoneyInputs();
  openDialog('recurringSettleModal');
};

document.getElementById('recurringSettleForm')?.addEventListener('submit',function(e){
  e.preventDefault();
  e.stopImmediatePropagation();
  const f=(state.cashflows||[]).find(x=>x.id===document.getElementById('recurringSettleFlowId').value);
  if(!f)return;
  const wasSettled427=Boolean(f.settled);
  const amount=parseMoney(document.getElementById('recurringSettleAmount').value);
  if(!Number.isFinite(amount)||amount<=0){alert('실제 금액을 1원 이상 입력해주세요.');return}
  const base=recurringBaseAmount294(f.recurringItemId,f.amount);
  const actualDate410=document.getElementById('recurringSettleDate').value;
  if(!actualDate410){alert('실제 처리일을 선택해주세요.');return}
  f.recurringScheduledDate410=f.recurringScheduledDate410||recurringDate((state.recurringItems||[]).find(item=>item.id===f.recurringItemId)||{day:Number((f.date||'').slice(8,10))||1},f.recurringMonth||actualDate410.slice(0,7));
  f.amount=amount;
  f.settled=true;
  f.settledDate=actualDate410;
  f.date=actualDate410;
  f.settledAmount=amount;
  f.settledAccountId=document.getElementById('recurringSettleAccount').value;
  const loanWrap4748=document.getElementById('recurringSettleLoanWrap4748'),loanSelect4748=document.getElementById('recurringSettleLoan4748');
  if(loanWrap4748&&!loanWrap4748.hidden&&loanSelect4748){if(((state.loans||[]).length||(state.accounts||[]).some(a=>a&&(a.accountType==='overdraft'||Number(a.overdraftLimit||0)>0||Number(a.initialBalance||0)<0)))&&!loanSelect4748.value){alert('어떤 대출의 이자인지 대출을 선택해주세요.');return}f.loanId=loanSelect4748.value||'';}
  if(!wasSettled427)f.settledProcessedDate425=today();
  f.recurringAmountAdjusted=amount!==base;
  f.recurringBaseAmount=base;
  closeDialog('recurringSettleModal');
  saveState();
},true);

function openRecurringCardSettleModal294(id){
  const p=(state.purchases||[]).find(x=>x.id===id);if(!p)return;
  const base=recurringBaseAmount294(p.recurringItemId,p.totalAmount),month=p.recurringMonth||p.date?.slice(0,7)||currentMonth();
  document.getElementById('recurringCardSettlePurchaseId294').value=id;
  document.getElementById('recurringCardSettleDate410').value=p.recurringSettledDate||p.date||today();
  document.getElementById('recurringCardSettleAmount294').value=Number(p.totalAmount||0).toLocaleString('ko-KR');
  document.getElementById('recurringCardSettleTitle294').textContent=p.recurringSettled?'이번 달 카드 승인금액 수정':'카드 고정지출 승인 확인';
  document.getElementById('recurringCardSettleSubmit294').textContent=p.recurringSettled?'금액 수정 저장':'승인 확인';
  document.getElementById('recurringCardSettlePreview294').innerHTML=
    `<b>${esc(p.merchant||'카드 고정지출')}</b> · ${esc(month)}<br>`+
    `기본 고정금액 ${won(base)} · 실제 승인금액으로 바꾸면 이번 달 소비·남은 예산·카드 결제예정액이 함께 수정됩니다.<br>`+
    `다음 달부터는 다시 기본 고정금액 ${won(base)}으로 자동 반영됩니다.`;
  installMoneyInputs();
  openDialog('recurringCardSettleModal294');
}

document.getElementById('recurringCardSettleForm294')?.addEventListener('submit',function(e){
  e.preventDefault();
  const p=(state.purchases||[]).find(x=>x.id===document.getElementById('recurringCardSettlePurchaseId294').value);
  if(!p)return;
  const wasSettledCard427=Boolean(p.recurringSettled);
  const amount=parseMoney(document.getElementById('recurringCardSettleAmount294').value);
  const performanceAmount471=parseMoney(document.getElementById('recurringCardSettlePerformanceAmount471')?.value||document.getElementById('recurringCardSettleAmount294').value);
  const actualDate410=document.getElementById('recurringCardSettleDate410').value;
  if(!actualDate410){alert('실제 승인일을 선택해주세요.');return}
  if(!Number.isFinite(amount)||amount<=0){alert('실제 청구금액을 1원 이상 입력해주세요.');return}
  if(!Number.isFinite(performanceAmount471)||performanceAmount471<0){alert('카드 실적 인정금액을 0원 이상 입력해주세요.');return}
  const oldAmount=Number(p.totalAmount||0),base=recurringBaseAmount294(p.recurringItemId,oldAmount),card=cardById(p.cardId);
  if(!card){alert('연결된 카드를 찾을 수 없습니다.');return}
  if(amount!==oldAmount&&(p.schedules||[]).some(s=>s.paid)&&!confirm('이미 카드값 납부 완료로 처리된 금액이 있습니다.\n이번 달 승인금액을 바꾸면 통장에 반영된 카드값도 함께 변경됩니다. 계속할까요?'))return;
  p.recurringScheduledDate410=p.recurringScheduledDate410||p.date;
  p.totalAmount=amount;
  p.date=actualDate410;
  p.schedules=makeSchedules(actualDate410,card,amount,1,p.schedules||[]);
  p.recurringSettled=true;
  p.recurringSettledDate=actualDate410;
  if(!wasSettledCard427)p.recurringSettledProcessedDate425=today();
  p.recurringAmountAdjusted=amount!==base;
  p.recurringBaseAmount=base;
  const recurringItem471=(state.recurringItems||[]).find(item=>item.id===p.recurringItemId);
  const defaultPerformance471=Math.max(0,Number(recurringItem471?.cardPerformanceAmount471??recurringItem471?.amount??amount));
  p.cardPerformanceAmount471=performanceAmount471;
  p.cardPerformanceAmountAdjusted471=performanceAmount471!==defaultPerformance471;
  closeDialog('recurringCardSettleModal294');
  saveState();
});

toggleRecurringCardSettlement=function(id,settled){
  const p=(state.purchases||[]).find(x=>x.id===id);if(!p)return;
  if(settled){openRecurringCardSettleModal294(id);return}
  p.recurringSettled=false;
  p.recurringSettledDate='';
  if(p.recurringScheduledDate410)p.date=p.recurringScheduledDate410;
  const card=cardById(p.cardId);
  if(card)p.schedules=makeSchedules(p.date,card,Number(p.totalAmount||0),1,p.schedules||[]);
  saveState();
};


renderAll();
;

/* ---- [16] v295-recurring-income-month-cancel ---- */
// ===== 35차: 고정수입 이번 달 취소 =====
function cancelRecurringIncomeMonth295(flowId){
  const f=(state.cashflows||[]).find(x=>x.id===flowId);
  if(!f||!f.recurringItemId||!f.recurringMonth||f.type!=='income')return;
  const month=f.recurringMonth;
  const settledText=f.settled
    ?'\n\n이미 통장 잔액에 반영된 입금도 함께 취소되어 통장잔액에서 다시 빠집니다.'
    :'';
  if(!confirm(
    `${f.description||'고정수입'}을(를) ${Number(month.slice(5,7))}월에만 취소할까요?\n\n`+
    `이 달 소득에서 제외됩니다. 월 예산을 소득 기준으로 사용 중이면 예산과 남은 금액도 함께 다시 계산됩니다. `+
    `고정항목 자체는 다음 달부터 계속 유지됩니다.${settledText}`
  ))return;
  const key=recurringSkipKey(f.recurringItemId,month);
  if(!state.recurringSkips.includes(key))state.recurringSkips.push(key);
  state.cashflows=state.cashflows.filter(x=>x.id!==flowId);
  saveState();
}
function restoreRecurringIncomeMonth295(recurringId,month){
  const key=recurringSkipKey(recurringId,month);
  state.recurringSkips=state.recurringSkips.filter(x=>x!==key);
  saveState();
}


renderAll();
;

/* ---- [17] v296-recurring-savings-month-cancel ---- */
// ===== 35차: 고정저축 이번 달 취소 =====
function recurringSavingsSkipped296(id, month){
  return (state.recurringSkips||[]).includes(recurringSkipKey(id,month));
}

const plannedSavingsForMonthBefore296=plannedSavingsForMonth;
plannedSavingsForMonth=function(month){
  return (state.recurringItems||[])
    .filter(r=>
      r.type==='savings'&&r.active&&
      r.startMonth<=month&&(!r.endMonth||r.endMonth>=month)&&
      !recurringSavingsSkipped296(r.id,month)
    )
    .reduce((sum,r)=>sum+Number(r.amount||0),0);
};

function cancelRecurringSavingsMonth296(recurringId,month){
  const r=(state.recurringItems||[]).find(x=>x.id===recurringId&&x.type==='savings');
  if(!r)return;
  const completed=(state.cashflows||[]).filter(f=>
    f.recurringSavings&&
    f.recurringItemId===recurringId&&
    (f.recurringMonth===month||(f.date||'').slice(0,7)===month)
  );
  const completedText=completed.length
    ?'\n\n이미 이체 완료된 내역도 함께 삭제되어 출금통장과 입금통장 잔액이 원상복구됩니다.'
    :'';
  if(!confirm(
    `${r.description||'고정저축'}을(를) ${Number(month.slice(5,7))}월에만 취소할까요?\n\n`+
    `이번 달 저축 예정액에서 제외되고, 남은 예산은 ${won(Number(r.amount||0))}만큼 다시 늘어납니다. `+
    `다음 달 이후 고정저축은 그대로 유지됩니다.${completedText}`
  ))return;

  const key=recurringSkipKey(recurringId,month);
  if(!state.recurringSkips.includes(key))state.recurringSkips.push(key);

  state.cashflows=(state.cashflows||[]).filter(f=>!(
    f.recurringSavings&&
    f.recurringItemId===recurringId&&
    (f.recurringMonth===month||(f.date||'').slice(0,7)===month)
  ));
  saveState();
}

function restoreRecurringSavingsMonth296(recurringId,month){
  const key=recurringSkipKey(recurringId,month);
  state.recurringSkips=(state.recurringSkips||[]).filter(x=>x!==key);
  saveState();
}

const completeSavingsBefore296=completeSavings;
completeSavings=function(id,month){
  if(recurringSavingsSkipped296(id,month)){
    alert('이번 달 취소된 고정저축입니다. 먼저 취소 해제를 눌러주세요.');
    return;
  }
  return completeSavingsBefore296(id,month);
};

// 취소된 고정저축은 통장별 예정 출금·입금과 예상잔액에서도 제외합니다.
const pendingAccountItems280Before296=pendingAccountItems280;
pendingAccountItems280=function(accountId,month){
  const m=month||document.getElementById('mainMonth')?.value||currentMonth();
  return pendingAccountItems280Before296(accountId,m).filter(row=>!(
    row.recurringId&&
    (row.type==='savingsOut'||row.type==='savingsIn')&&
    recurringSavingsSkipped296(row.recurringId,m)
  ));
};
pendingAccountItems279=pendingAccountItems280;

// 이번 달 고정항목 확인 화면에 고정저축 취소·취소 해제를 표시합니다.

renderAll();
;

/* ---- [18] v297-recurring-savings-month-amount ---- */
// ===== 35차: 고정저축 이번 달 실제 금액 수정 =====
function recurringSavingsFlow297(recurringId, month){
  return (state.cashflows||[]).find(f=>
    f.recurringSavings&&
    f.recurringItemId===recurringId&&
    (f.recurringMonth===month||(f.date||'').slice(0,7)===month)
  );
}

function recurringSavingsAmount297(recurringId, month, fallback=0){
  const done=recurringSavingsFlow297(recurringId,month);
  if(done)return Number(done.amount||0);
  const item=(state.recurringItems||[]).find(r=>r.id===recurringId&&r.type==='savings');
  return Number(item?.amount ?? fallback ?? 0);
}

function openRecurringSavingsSettleModal297(recurringId, month){
  const r=(state.recurringItems||[]).find(x=>x.id===recurringId&&x.type==='savings');
  if(!r)return;
  if(recurringSavingsSkipped296(recurringId,month)){
    alert('이번 달 취소된 고정저축입니다. 먼저 취소 해제를 눌러주세요.');
    return;
  }
  if(!accountById(r.accountId)||!accountById(r.targetAccountId)){
    alert('저축 통장 연결을 확인해주세요.');
    return;
  }

  const done=recurringSavingsFlow297(recurringId,month);
  const amount=done?Number(done.amount||0):Number(r.amount||0);

  document.getElementById('recurringSavingsId297').value=recurringId;
  document.getElementById('recurringSavingsMonth297').value=month;
  document.getElementById('recurringSavingsFlowId297').value=done?.id||'';
  document.getElementById('recurringSavingsAmount297').value=amount.toLocaleString('ko-KR');
  document.getElementById('recurringSavingsSettleTitle297').textContent=
    done?'이번 달 저축금액 수정':'고정저축 이체 완료';
  document.getElementById('recurringSavingsSubmit297').textContent=
    done?'금액 수정 저장':'이체 완료';
  document.getElementById('recurringSavingsPreview297').innerHTML=
    `<b>${esc(r.description||'고정저축')}</b> · ${esc(month)}<br>`+
    `${esc(accountById(r.accountId)?.name||'출금통장')} → ${esc(accountById(r.targetAccountId)?.name||'입금통장')}<br>`+
    (r.accountId===r.targetAccountId
      ?`기본 고정금액 <b>${won(Number(r.amount||0))}</b> · 같은 통장 저축: 완료액과 남은 예산에 반영되며 통장잔액은 변하지 않습니다.`
      :`기본 고정금액 <b>${won(Number(r.amount||0))}</b> · 완료 시 출금통장에서 감소하고 입금통장에서 증가합니다.`);

  installMoneyInputs();
  openDialog('recurringSavingsSettleModal297');
}

document.getElementById('recurringSavingsSettleForm297')?.addEventListener('submit',function(e){
  e.preventDefault();

  const recurringId=document.getElementById('recurringSavingsId297').value;
  const month=document.getElementById('recurringSavingsMonth297').value;
  const flowId=document.getElementById('recurringSavingsFlowId297').value;
  const r=(state.recurringItems||[]).find(x=>x.id===recurringId&&x.type==='savings');
  if(!r)return;

  const amount=parseMoney(document.getElementById('recurringSavingsAmount297').value);
  if(!Number.isFinite(amount)||amount<=0){
    alert('실제 저축금액을 1원 이상 입력해주세요.');
    return;
  }

  let flow=flowId?(state.cashflows||[]).find(f=>f.id===flowId):null;
  if(!flow)flow=recurringSavingsFlow297(recurringId,month);

  if(flow){
    flow.amount=amount;
    flow.recurringAmountAdjusted=amount!==Number(r.amount||0);
    flow.recurringBaseAmount=Number(r.amount||0);
  }else{
    state.cashflows.push({
      id:uid('flow'),
      type:'transfer',
      date:`${month}-${String(clampDay(month,r.day)).padStart(2,'0')}`,
      accountId:r.accountId,
      targetAccountId:r.targetAccountId,
      description:r.description,
      amount,
      majorCategory:'저축',
      subCategory:'고정저축',
      memo:r.memo||'',
      recurringItemId:r.id,
      recurringMonth:month,
      recurringSavings:true,
      recurringOverride:true,
      recurringAmountAdjusted:amount!==Number(r.amount||0),
      recurringBaseAmount:Number(r.amount||0),
      purposeFundId:r.purposeFundId||''
    });
  }

  closeDialog('recurringSavingsSettleModal297');
  saveState();
});

// 이체 완료 버튼은 금액 입력창을 먼저 엽니다.
completeSavings=function(id,month){
  if(recurringSavingsSkipped296(id,month)){
    alert('이번 달 취소된 고정저축입니다. 먼저 취소 해제를 눌러주세요.');
    return;
  }
  if(recurringSavingsFlow297(id,month)){
    alert('이미 이체 완료된 고정저축입니다.');
    return;
  }
  openRecurringSavingsSettleModal297(id,month);
};

// 이번 달 저축 예정액은 완료 전에는 기본금액, 완료 후에는 실제 수정금액을 사용합니다.
plannedSavingsForMonth=function(month){
  return (state.recurringItems||[])
    .filter(r=>
      r.type==='savings'&&r.active&&
      r.startMonth<=month&&(!r.endMonth||r.endMonth>=month)&&
      !recurringSavingsSkipped296(r.id,month)
    )
    .reduce((sum,r)=>{
      const done=recurringSavingsFlow297(r.id,month);
      return sum+Number(done?done.amount:r.amount||0);
    },0);
};

// 취소 안내도 수정된 실제 저축금액 기준으로 표시합니다.
cancelRecurringSavingsMonth296=function(recurringId,month){
  const r=(state.recurringItems||[]).find(x=>x.id===recurringId&&x.type==='savings');
  if(!r)return;

  const completed=(state.cashflows||[]).filter(f=>
    f.recurringSavings&&
    f.recurringItemId===recurringId&&
    (f.recurringMonth===month||(f.date||'').slice(0,7)===month)
  );
  const appliedAmount=completed.length
    ?completed.reduce((s,f)=>s+Number(f.amount||0),0)
    :Number(r.amount||0);
  const completedText=completed.length
    ?'\n\n이미 이체 완료된 내역도 함께 삭제되어 출금통장과 입금통장 잔액이 원상복구됩니다.'
    :'';

  if(!confirm(
    `${r.description||'고정저축'}을(를) ${Number(month.slice(5,7))}월에만 취소할까요?\n\n`+
    `이번 달 저축 예정액에서 제외되고, 남은 예산은 ${won(appliedAmount)}만큼 다시 늘어납니다. `+
    `다음 달 이후 고정저축은 그대로 유지됩니다.${completedText}`
  ))return;

  const key=recurringSkipKey(recurringId,month);
  if(!state.recurringSkips.includes(key))state.recurringSkips.push(key);

  state.cashflows=(state.cashflows||[]).filter(f=>!(
    f.recurringSavings&&
    f.recurringItemId===recurringId&&
    (f.recurringMonth===month||(f.date||'').slice(0,7)===month)
  ));
  saveState();
};

// 이번 달 고정항목 화면에 실제 수정금액과 금액 수정 버튼을 표시합니다.
renderRecurringMonthlyStatus=function(){
  const el=document.getElementById('recurringMonthlyStatus');if(!el)return;
  const m=document.getElementById('mainMonth').value||currentMonth();

  const accountRows=(state.cashflows||[]).filter(f=>f.recurringItemId&&f.recurringMonth===m&&!f.recurringSavings);
  const cardRows=(state.purchases||[]).filter(p=>p.recurringItemId&&p.recurringMonth===m);

  const allSavingDefs=(state.recurringItems||[]).filter(r=>
    r.type==='savings'&&r.active&&
    r.startMonth<=m&&(!r.endMonth||r.endMonth>=m)
  );
  const savingDefs=allSavingDefs.filter(r=>!recurringSavingsSkipped296(r.id,m));
  const canceledSavingDefs=allSavingDefs.filter(r=>recurringSavingsSkipped296(r.id,m));
  const completed=savingsRowsForMonth(m);

  const canceledCardDefs=(state.recurringItems||[]).filter(r=>
    r.type==='expense'&&r.paymentMethod==='card'&&r.active&&
    r.startMonth<=m&&(!r.endMonth||r.endMonth>=m)&&
    state.recurringSkips.includes(recurringSkipKey(r.id,m))
  );
  const canceledAccountDefs=(state.recurringItems||[]).filter(r=>
    r.type==='expense'&&r.paymentMethod!=='card'&&r.active&&
    r.startMonth<=m&&(!r.endMonth||r.endMonth>=m)&&
    state.recurringSkips.includes(recurringSkipKey(r.id,m))
  );
  const canceledIncomeDefs=(state.recurringItems||[]).filter(r=>
    r.type==='income'&&r.active&&
    r.startMonth<=m&&(!r.endMonth||r.endMonth>=m)&&
    state.recurringSkips.includes(recurringSkipKey(r.id,m))
  );

  const rows=[
    ...accountRows.map(f=>({
      kind:'account',id:f.id,recurringId:f.recurringItemId,date:f.date,
      description:f.description,amount:Number(f.amount||0),
      baseAmount:recurringBaseAmount294(f.recurringItemId,f.amount),
      adjusted:Boolean(f.recurringAmountAdjusted),settled:Boolean(f.settled),
      type:f.type,target:accountById(f.accountId)?.name||'통장'
    })),
    ...cardRows.map(p=>({
      kind:'card',id:p.id,recurringId:p.recurringItemId,date:p.date,
      description:p.merchant,amount:Number(p.totalAmount||0),
      baseAmount:recurringBaseAmount294(p.recurringItemId,p.totalAmount),
      adjusted:Boolean(p.recurringAmountAdjusted),settled:Boolean(p.recurringSettled),
      type:'expense',target:cardById(p.cardId)?.name||'카드'
    })),
    ...canceledCardDefs.map(r=>({
      kind:'cardCanceled',id:r.id,recurringId:r.id,
      date:`${m}-${String(clampDay(m,r.day)).padStart(2,'0')}`,
      description:r.description,amount:r.amount,baseAmount:r.amount,
      adjusted:false,settled:false,type:'expense',
      target:cardById(r.cardId)?.name||'카드'
    })),
    ...canceledAccountDefs.map(r=>({
      kind:'accountCanceled',id:r.id,recurringId:r.id,
      date:`${m}-${String(clampDay(m,r.day)).padStart(2,'0')}`,
      description:r.description,amount:r.amount,baseAmount:r.amount,
      adjusted:false,settled:false,type:'expense',
      target:accountById(r.accountId)?.name||'통장'
    })),
    ...canceledIncomeDefs.map(r=>({
      kind:'incomeCanceled',id:r.id,recurringId:r.id,
      date:`${m}-${String(clampDay(m,r.day)).padStart(2,'0')}`,
      description:r.description,amount:r.amount,baseAmount:r.amount,
      adjusted:false,settled:false,type:'income',
      target:accountById(r.accountId)?.name||'통장'
    })),
    ...savingDefs.map(r=>{
      const done=completed.find(f=>f.recurringItemId===r.id);
      const actual=done?Number(done.amount||0):Number(r.amount||0);
      return {
        kind:'savings',id:r.id,flowId:done?.id||'',
        date:done?.date||`${m}-${String(clampDay(m,r.day)).padStart(2,'0')}`,
        description:r.description,amount:actual,baseAmount:Number(r.amount||0),
        adjusted:Boolean(done&&actual!==Number(r.amount||0)),
        settled:Boolean(done),type:'savings',
        target:recurringTargetText27(r)
      };
    }),
    ...canceledSavingDefs.map(r=>({
      kind:'savingsCanceled',id:r.id,recurringId:r.id,
      date:`${m}-${String(clampDay(m,r.day)).padStart(2,'0')}`,
      description:r.description,amount:Number(r.amount||0),baseAmount:Number(r.amount||0),
      adjusted:false,settled:false,type:'savings',
      target:recurringTargetText27(r)
    }))
  ].sort((a,b)=>a.date.localeCompare(b.date));

  el.innerHTML=rows.length?rows.map(r=>{
    let action='',status='';

    if(r.kind==='cardCanceled'){
      status='이번 달 취소';
      action=`<button class="small-btn" onclick='restoreRecurringCardMonth(${JSON.stringify(r.id)},${JSON.stringify(m)})'>취소 해제</button>`;
    }else if(r.kind==='accountCanceled'){
      status='이번 달 취소';
      action=`<button class="small-btn" onclick='restoreRecurringAccountMonth293(${JSON.stringify(r.id)},${JSON.stringify(m)})'>취소 해제</button>`;
    }else if(r.kind==='incomeCanceled'){
      status='이번 달 취소';
      action=`<button class="small-btn" onclick='restoreRecurringIncomeMonth295(${JSON.stringify(r.id)},${JSON.stringify(m)})'>취소 해제</button>`;
    }else if(r.kind==='savingsCanceled'){
      status='이번 달 취소';
      action=`<button class="small-btn" onclick='restoreRecurringSavingsMonth296(${JSON.stringify(r.id)},${JSON.stringify(m)})'>취소 해제</button>`;
    }else if(r.kind==='card'){
      status=r.settled?'승인 확인':'승인 대기';
      action=r.settled
        ?`<button class="small-btn" onclick='openRecurringCardSettleModal294(${JSON.stringify(r.id)})'>금액 수정</button> <button class="small-btn" onclick='toggleRecurringCardSettlement(${JSON.stringify(r.id)},false)'>확인 취소</button>`
        :`<button class="small-btn primary" onclick='openRecurringCardSettleModal294(${JSON.stringify(r.id)})'>승인 확인</button> <button class="small-btn danger" onclick='cancelRecurringCardMonth(${JSON.stringify(r.id)})'>이번 달 취소</button>`;
    }else if(r.kind==='savings'){
      status=r.settled?'이체 완료':'이체 대기';
      action=(r.settled
        ?`<button class="small-btn" onclick='openRecurringSavingsSettleModal297(${JSON.stringify(r.id)},${JSON.stringify(m)})'>금액 수정</button> <button class="small-btn" onclick='undoSavings(${JSON.stringify(r.flowId)})'>완료 취소</button>`
        :`<button class="small-btn primary" onclick='openRecurringSavingsSettleModal297(${JSON.stringify(r.id)},${JSON.stringify(m)})'>이체 완료</button>`)
        +` <button class="small-btn danger" onclick='cancelRecurringSavingsMonth296(${JSON.stringify(r.id)},${JSON.stringify(m)})'>이번 달 취소</button>`;
    }else{
      status=r.settled?(r.type==='income'?'입금 완료':'납부 완료'):'대기중';

      if(r.type==='income'){
        action=(r.settled
          ?`<button class="small-btn" onclick='openRecurringSettleModal(${JSON.stringify(r.id)})'>금액 수정</button> <button class="small-btn" onclick='undoRecurringSettlement(${JSON.stringify(r.id)})'>완료 취소</button>`
          :`<button class="small-btn primary" onclick='openRecurringSettleModal(${JSON.stringify(r.id)})'>입금 확인</button>`)
          +` <button class="small-btn danger" onclick='cancelRecurringIncomeMonth295(${JSON.stringify(r.id)})'>이번 달 취소</button>`;
      }else{
        action=(r.settled
          ?`<button class="small-btn" onclick='openRecurringSettleModal(${JSON.stringify(r.id)})'>금액 수정</button> <button class="small-btn" onclick='undoRecurringSettlement(${JSON.stringify(r.id)})'>완료 취소</button>`
          :`<button class="small-btn primary" onclick='openRecurringSettleModal(${JSON.stringify(r.id)})'>납부 확인</button>`)
          +` <button class="small-btn danger" onclick='cancelRecurringAccountMonth293(${JSON.stringify(r.id)})'>이번 달 취소</button>`;
      }
    }

    const amountNote=r.adjusted?` · 기본 ${won(r.baseAmount)} → 이번 달 ${won(r.amount)}`:'';
    const amountBadge=r.adjusted?' <span class="badge fixed">이번 달 금액 수정</span>':'';
    const isMonthCanceled=['cardCanceled','accountCanceled','incomeCanceled','savingsCanceled'].includes(r.kind);
    const descText=isMonthCanceled?`<span class="recurring-canceled-text">${esc(r.description)}</span>`:esc(r.description);
    const amountText=isMonthCanceled?`<span class="recurring-canceled-text">${won(r.amount)}</span>`:won(r.amount);
    const subText=isMonthCanceled?`<span class="recurring-canceled-text">${r.date} · ${esc(r.target)} · ${status}${amountNote}</span>`:`${r.date} · ${esc(r.target)} · ${status}${amountNote}`;

    return `<div class="two-line-row ${isMonthCanceled?'recurring-canceled-row':''}"><div class="row-top"><span>${descText} <span class="badge ${r.type==='income'?'income':r.type==='savings'?'transfer':'expense'}">${r.type==='income'?'수입':r.type==='savings'?'저축':'지출'}</span>${amountBadge}</span><span>${amountText}</span></div><div class="row-sub"><span>${subText}</span><span>${action}</span></div></div>`;
  }).join(''):'<div class="empty">이 달의 고정항목이 없습니다.</div>';
};

renderAll();
;

/* ---- [19] v298-mobile-dialog-viewport ---- */
// ===== 35차: 모바일 키보드·입력 모달 높이 및 저장 버튼 보정 =====
function syncDialogViewport298(){
  const viewport=window.visualViewport;
  const height=Math.max(320,Math.round(viewport?.height||window.innerHeight||document.documentElement.clientHeight));
  document.documentElement.style.setProperty('--dialog-viewport-height',`${height}px`);
}

syncDialogViewport298();
window.addEventListener('resize',syncDialogViewport298,{passive:true});
window.addEventListener('orientationchange',()=>{
  setTimeout(syncDialogViewport298,80);
  setTimeout(syncDialogViewport298,300);
},{passive:true});

if(window.visualViewport){
  window.visualViewport.addEventListener('resize',syncDialogViewport298,{passive:true});
  window.visualViewport.addEventListener('scroll',syncDialogViewport298,{passive:true});
}

const openDialogBefore298=openDialog;
openDialog=function(id){
  syncDialogViewport298();
  openDialogBefore298(id);
  const dialog=document.getElementById(id);
  if(!dialog)return;
  requestAnimationFrame(()=>{
    dialog.scrollTop=0;
    syncDialogViewport298();
  });
};

document.addEventListener('focusin',event=>{
  const field=event.target;
  if(!field?.closest)return;
  const dialog=field.closest('dialog');
  if(!dialog||!field.matches('input,select,textarea'))return;

  setTimeout(()=>{
    syncDialogViewport298();
    const rect=field.getBoundingClientRect();
    const viewportHeight=window.visualViewport?.height||window.innerHeight;
    const upperLimit=72;
    const lowerLimit=viewportHeight-92;

    if(rect.top<upperLimit||rect.bottom>lowerLimit){
      field.scrollIntoView({block:'center',behavior:'smooth'});
    }
  },180);
},{passive:true});
;

/* ---- [20] v300-recurring-calendar ---- */
// ===== 35차: 고정항목 날짜별 달력 =====
const RECURRING_CALENDAR_COLLAPSED_KEY_300='household-book-recurring-calendar-collapsed-300';
let recurringCalendarSelectedDate300='';

function recurringCalendarMonth300(){
  return document.getElementById('mainMonth')?.value||currentMonth();
}

function recurringCalendarStoredCollapsed300(){return true;}

function applyRecurringCalendarCollapsed300(collapsed){
  const section=document.getElementById('recurringCalendarSection300');
  const button=document.getElementById('recurringCalendarToggle300');
  if(!section||!button)return;
  section.classList.toggle('collapsed-300',collapsed);
  button.textContent=collapsed?'달력 펼치기':'달력 접기';
  button.setAttribute('aria-expanded',String(!collapsed));
}


function recurringCalendarItemInfo300(item,month){
  const date=`${month}-${String(clampDay(month,item.day)).padStart(2,'0')}`;
  const skipped=(state.recurringSkips||[]).includes(recurringSkipKey(item.id,month));
  const paused=item.active===false;
  let amount=Number(item.amount||0);
  let target='';
  let status='';
  let typeLabel='';
  let badgeClass='expense';

  if(item.type==='income'){
    const flow=(state.cashflows||[]).find(f=>f.recurringItemId===item.id&&f.recurringMonth===month&&!f.recurringSavings);
    if(flow)amount=Number(flow.amount||amount);
    target=accountById(item.accountId)?.name||'통장 미지정';
    typeLabel='고정수입';
    badgeClass='income';
    status=paused?'일시정지':skipped?'이번 달 취소':flow?.settled?'입금 완료':'입금 대기';
  }else if(item.type==='savings'){
    const flow=(state.cashflows||[]).find(f=>
      f.recurringSavings&&f.recurringItemId===item.id&&
      (f.recurringMonth===month||(f.date||'').slice(0,7)===month)
    );
    if(flow)amount=Number(flow.amount||amount);
    const source=accountById(item.accountId)?.name||'출금통장 미지정';
    const destination=accountById(item.targetAccountId)?.name||'입금통장 미지정';
    target=`${source} → ${destination}`;
    typeLabel='고정저축';
    badgeClass='transfer';
    status=paused?'일시정지':skipped?'이번 달 취소':flow?'이체 완료':'이체 대기';
  }else if(item.paymentMethod==='card'){
    const purchase=(state.purchases||[]).find(p=>p.recurringItemId===item.id&&p.recurringMonth===month);
    if(purchase)amount=Number(purchase.totalAmount||amount);
    target=cardById(item.cardId)?.name||'카드 미지정';
    typeLabel='카드 고정지출';
    badgeClass='expense';
    status=paused?'일시정지':skipped?'이번 달 취소':purchase?.recurringSettled?'승인 확인':'승인 대기';
  }else{
    const flow=(state.cashflows||[]).find(f=>f.recurringItemId===item.id&&f.recurringMonth===month&&!f.recurringSavings);
    if(flow)amount=Number(flow.amount||amount);
    target=accountById(item.accountId)?.name||'통장 미지정';
    typeLabel='통장 고정지출';
    badgeClass='expense';
    status=paused?'일시정지':skipped?'이번 달 취소':flow?.settled?'납부 완료':'납부 대기';
  }

  return {
    id:item.id,date,day:Number(date.slice(8,10)),description:item.description||'고정항목',
    amount,target,status,type:item.type,typeLabel,badgeClass,paused,skipped
  };
}

function recurringCalendarItems300(month){
  return (state.recurringItems||[])
    .filter(item=>
      (!item.startMonth||item.startMonth<=month)&&
      (!item.endMonth||item.endMonth>=month)
    )
    .map(item=>recurringCalendarItemInfo300(item,month))
    .sort((a,b)=>a.date.localeCompare(b.date)||a.description.localeCompare(b.description,'ko'));
}

function selectRecurringCalendarDate300(date){
  recurringCalendarSelectedDate300=date;
  renderRecurringCalendar300();
}

function recurringCalendarDetailHtml300(date,items){
  const title=document.getElementById('recurringCalendarSelectedTitle300');
  const detail=document.getElementById('recurringCalendarDetail300');
  if(!title||!detail)return;
  const day=Number(date.slice(8,10));
  title.textContent=`${Number(date.slice(5,7))}월 ${day}일 고정항목 · ${items.length}건`;

  if(!items.length){
    detail.innerHTML='<div class="recurring-calendar-empty-300">이 날짜에 등록된 고정항목이 없습니다.</div>';
    return;
  }

  detail.innerHTML=items.map(item=>`
    <div class="two-line-row">
      <div class="row-top">
        <span>${esc(item.description)} <span class="badge ${item.badgeClass}">${item.typeLabel}</span></span>
        <span>${won(item.amount)}</span>
      </div>
      <div class="row-sub">
        <span>${esc(item.target)} · ${esc(item.status)}</span>
        <span><button type="button" class="small-btn" onclick='editRecurring(${JSON.stringify(item.id)})'>수정</button></span>
      </div>
    </div>
  `).join('');
}

function renderRecurringCalendar300(){
  const grid=document.getElementById('recurringCalendarGrid300');
  const label=document.getElementById('recurringCalendarMonthLabel300');
  if(!grid||!label)return;

  applyRecurringCalendarCollapsed300(
    document.getElementById('recurringCalendarSection300')?.classList.contains('collapsed-300') ?? true
  );

  const month=recurringCalendarMonth300();
  const [year,monthNumber]=month.split('-').map(Number);
  const days=daysInMonth(month);
  const firstWeekday=new Date(year,monthNumber-1,1).getDay();
  const items=recurringCalendarItems300(month);
  const byDate=new Map();

  items.forEach(item=>{
    if(!byDate.has(item.date))byDate.set(item.date,[]);
    byDate.get(item.date).push(item);
  });

  label.textContent=`${year}년 ${monthNumber}월 · 등록된 고정항목 ${items.length}건`;

  if(!recurringCalendarSelectedDate300.startsWith(month+'-')){
    const todayDate=today();
    if(todayDate.startsWith(month+'-')){
      recurringCalendarSelectedDate300=todayDate;
    }else{
      recurringCalendarSelectedDate300=items[0]?.date||`${month}-01`;
    }
  }

  const cells=[];
  for(let blank=0;blank<firstWeekday;blank++){
    cells.push('<span class="recurring-calendar-day-300 empty-300" aria-hidden="true"></span>');
  }

  for(let day=1;day<=days;day++){
    const date=`${month}-${String(day).padStart(2,'0')}`;
    const dayItems=byDate.get(date)||[];
    const weekday=(firstWeekday+day-1)%7;
    const typeDots=[...new Set(dayItems.map(x=>x.type))].slice(0,3)
      .map(type=>`<span class="recurring-calendar-dot-300 ${type}"></span>`).join('');
    const weekdayClass=weekday===0?' sunday-300':weekday===6?' saturday-300':'';
    const selected=date===recurringCalendarSelectedDate300?' selected-300':'';
    const countText=dayItems.length?`${dayItems.length}건`:'';

    cells.push(`
      <button type="button" class="recurring-calendar-day-300${weekdayClass}${selected}"
        data-recurring-date-300="${date}" onclick="selectRecurringCalendarDate300('${date}')"
        aria-label="${monthNumber}월 ${day}일, 고정항목 ${dayItems.length}건">
        <span class="recurring-calendar-date-300">${day}</span>
        <span class="recurring-calendar-dots-300">${typeDots}</span>
        <span class="recurring-calendar-count-300">${countText}</span>
      </button>
    `);
  }

  grid.innerHTML=cells.join('');
  recurringCalendarDetailHtml300(
    recurringCalendarSelectedDate300,
    byDate.get(recurringCalendarSelectedDate300)||[]
  );
}

const renderAllBefore300=renderAll;
renderAll=function(){
  renderAllBefore300();
  renderRecurringCalendar300();
};

const switchTabBefore300=switchTab;
switchTab=function(id){
  switchTabBefore300(id);
  if(id==='recurring')renderRecurringCalendar300();
};

applyRecurringCalendarCollapsed300(recurringCalendarStoredCollapsed300());
renderAll();
;

/* ---- [21] v310-all-tab-rebuild ---- */
// ===== 35차: 홈 제거·All 통합·탭 이름/순서 개편 =====
TAB_INFO.purchases=['All','선택한 달의 소득과 소비를 한 화면에서 검색하고 확인합니다.'];
TAB_INFO.recurring=['고정내역','매월 반복되는 고정수입·고정지출·고정저축을 관리합니다.'];
TAB_INFO.payments=['카드','카드목록과 결제예정액, 카드별 실적을 관리합니다.'];
TAB_INFO.loans=['대출,저축','마이너스통장과 일반대출, 고정저축을 관리합니다.'];
TAB_INFO.debts=['금전거래','받을 돈과 줄 돈을 관리합니다.'];
TAB_INFO.budget=['예산','생활비 예산과 목적자금을 관리합니다.'];
TAB_INFO.statistics=['분류,통계','소득·지출 분류와 기간별 통계를 확인합니다.'];
TAB_INFO.smart=['검색,자산비서','전체 검색과 자산 분석을 확인합니다.'];
TAB_INFO.settings=['백업,설정','백업과 앱 설정을 관리합니다.'];
TAB_INFO.accounts=['통장','통장목록과 통장별 거래내역을 관리합니다.'];

let allCalendarMode310='all';

function allMonthlyRows310(month){
  const cardRows=(state.purchases||[])
    .filter(p=>!month||(p.date||'').slice(0,7)===month)
    .map(p=>{
      const card=cardById(p.cardId);
      return {
        kind:'card',flowType:'expense',id:p.id,date:p.date||'',
        title:p.merchant||'카드 사용',amount:Number(p.totalAmount||0),
        sourceId:p.cardId||'',sourceName:card?.name||'삭제된 카드',
        sourceColor:safeColor(card?.color,'#6b7280'),
        majorId:p.majorCategoryId||'',subId:p.subCategoryId||'',
        major:p.majorCategory||'미분류',sub:p.subCategory||'미분류',
        memo:p.memo||'',raw:p
      };
    });

  const accountExpenseRows=(state.cashflows||[])
    .filter(f=>f.type==='expense'&&(!month||(f.date||'').slice(0,7)===month))
    .map(f=>{
      const account=accountById(f.accountId);
      return {
        kind:'account',flowType:'expense',id:f.id,date:f.date||'',
        title:f.description||'통장 지출',amount:Number(f.amount||0),
        sourceId:f.accountId||'',sourceName:account?.name||'통장 미지정',
        sourceColor:safeColor(account?.color,'#16855a'),
        majorId:f.majorCategoryId||'',subId:f.subCategoryId||'',
        major:f.majorCategory||'미분류',sub:f.subCategory||'미분류',
        memo:f.memo||'',raw:f
      };
    });

  const incomeRows=(state.cashflows||[])
    .filter(f=>f.type==='income'&&(!month||(f.date||'').slice(0,7)===month))
    .map(f=>{
      const account=accountById(f.accountId);
      return {
        kind:'income',flowType:'income',id:f.id,date:f.date||'',
        title:f.description||'소득',amount:Number(f.amount||0),
        sourceId:f.accountId||'',sourceName:account?.name||'통장 미지정',
        sourceColor:safeColor(account?.color,'#16855a'),
        majorId:f.majorCategoryId||'',subId:f.subCategoryId||'',
        major:f.majorCategory||'미분류',sub:f.subCategory||'미분류',
        memo:f.memo||'',raw:f
      };
    });

  return [...cardRows,...accountExpenseRows,...incomeRows]
    .sort((a,b)=>(b.date||'').localeCompare(a.date||'')||String(b.id).localeCompare(String(a.id)));
}

allMonthlySpendingRows275=allMonthlyRows310;

function allCommonFilter310(rows,{ignoreFlowType=false}={}){
  const flowType=ignoreFlowType?'':(document.getElementById('purchaseFlowTypeFilter310')?.value||'');
  const source=document.getElementById('purchaseSourceFilter275')?.value||'';
  const cardId=document.getElementById('purchaseCardFilter')?.value||'';
  const major=document.getElementById('purchaseMajorFilter')?.value||'';
  const sub=document.getElementById('purchaseSubFilter')?.value||'';
  const q=(document.getElementById('purchaseSearch')?.value||'').trim().toLowerCase();

  return rows.filter(r=>{
    if(flowType&&r.flowType!==flowType)return false;
    if(source==='card'&&r.kind!=='card')return false;
    if(source==='account'&&r.kind==='card')return false;
    if(cardId&&(r.kind!=='card'||r.sourceId!==cardId))return false;
    if(major&&r.majorId!==major)return false;
    if(sub&&r.subId!==sub)return false;
    if(q&&!`${r.title} ${r.sourceName} ${r.major} ${r.sub} ${r.memo} ${r.flowType==='income'?'소득':'지출 소비'}`.toLowerCase().includes(q))return false;
    return true;
  });
}

filteredMonthlySpendingRows275=function(){
  const month=document.getElementById('purchaseMonthFilter')?.value||currentMonth();
  return allCommonFilter310(allMonthlyRows310(month));
};

function allCategoryOptions310(){
  const type=document.getElementById('purchaseFlowTypeFilter310')?.value||'';
  return (state.categories||[]).filter(c=>!type||c.type===type);
}

function populateAllCategoryFilters310(){
  const major=document.getElementById('purchaseMajorFilter');
  const sub=document.getElementById('purchaseSubFilter');
  if(!major||!sub)return;

  const previousMajor=major.value;
  const previousSub=sub.value;
  const categories=allCategoryOptions310();

  major.innerHTML='<option value="">모든 대분류</option>'+
    categories.map(c=>`<option value="${c.id}">${c.type==='income'?'소득':'지출'} · ${esc(c.icon||'')} ${esc(c.name)}</option>`).join('');

  if(previousMajor&&[...major.options].some(o=>o.value===previousMajor))major.value=previousMajor;
  else major.value='';

  const selected=major.value?categoryById(major.value):null;
  const subRows=selected
    ?(selected.children||[]).map(s=>({...s,parent:selected}))
    :categories.flatMap(c=>(c.children||[]).map(s=>({...s,parent:c})));

  sub.innerHTML='<option value="">모든 소분류</option>'+
    subRows.map(s=>`<option value="${s.id}">${selected?'':(s.parent.type==='income'?'소득':'지출')+' · '+esc(s.parent.name)+' · '}${esc(s.name)}</option>`).join('');

  if(previousSub&&[...sub.options].some(o=>o.value===previousSub))sub.value=previousSub;
  else sub.value='';
}

function syncAllFilters310(changed=''){
  const type=document.getElementById('purchaseFlowTypeFilter310');
  const source=document.getElementById('purchaseSourceFilter275');
  const card=document.getElementById('purchaseCardFilter');
  if(!type||!source||!card)return;

  if(changed==='type'&&type.value==='income'&&source.value==='card')source.value='account';
  if(changed==='source'&&source.value==='card'&&type.value==='income')type.value='expense';

  card.disabled=source.value==='account'||type.value==='income';
  if(card.disabled)card.value='';
}

const renderSelectorsBefore310=renderSelectors;
renderSelectors=function(){
  renderSelectorsBefore310();
  populateAllCategoryFilters310();
  syncAllFilters310();
};

function allTableHtml310(rows,{compact=false}={}){
  if(!rows.length)return '<div class="empty">선택한 달의 소득·소비 내역이 없습니다.</div>';

  return `<div class="table-wrap"><table><thead><tr><th>날짜</th><th>구분</th><th>카드·통장</th><th>항목</th><th>분류</th><th>금액</th>${compact?'':'<th>관리</th>'}</tr></thead><tbody>${rows.map(r=>{
    const raw=r.raw||{};
    const isCard=r.kind==='card';
    const isIncome=r.flowType==='income';
    const editorKind=isCard?'purchase':'cashflow';
    const badgeClass=isIncome?'income':isCard?'card':'expense';
    const kindText=isIncome?'소득':isCard?'카드지출':'통장지출';
    const source=`<span class="badge ${isCard?'card':'transfer'}" style="border-left:4px solid ${r.sourceColor}">${esc(r.sourceName)}</span>`;
    const recurring=raw.recurringItemId?`<div class="generated-note">매월 ${isIncome?'고정수입':isCard?'카드 고정지출':'통장 고정지출'} 반영</div>`:'';
    const cardMeta=isCard
      ?`${Number(raw.installmentMonths||1)>1?Number(raw.installmentMonths)+'개월 할부':'일시불'}${(raw.schedules||[]).length?' · '+(raw.schedules||[]).map(s=>`${s.billingMonth} ${won(s.amount)}`).join(' / '):''}`
      :'';
    const settleMeta=!isCard&&raw.settled
      ?`${isIncome?'입금':'출금'} 확인 ${esc(raw.settledDate||raw.date||'')}`
      :'';
    const meta=[cardMeta,settleMeta,r.memo].filter(Boolean).join(' · ');
    const amountClass=isIncome?'all-flow-positive-310':'all-flow-negative-310';
    const signedAmount=`${isIncome?'+':'-'}${won(r.amount)}`;
    const actions=isCard
      ?`<button type="button" class="small-btn" onclick="event.stopPropagation();editPurchase('${r.id}')">수정</button> <button type="button" class="small-btn danger" onclick="event.stopPropagation();deletePurchase('${r.id}')">삭제</button>`
      :`<button type="button" class="small-btn" onclick="event.stopPropagation();editCashflow('${r.id}')">수정</button> <button type="button" class="small-btn danger" onclick="event.stopPropagation();deleteCashflow('${r.id}')">삭제</button>`;

    return `<tr class="editable-row-277" tabindex="0" role="button" onclick='openDetailEditor277(${JSON.stringify(editorKind)},${JSON.stringify(r.id)})' onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click()}"><td data-label="날짜">${esc(r.date)}</td><td data-label="구분"><span class="badge ${badgeClass}">${kindText}</span></td><td data-label="카드·통장">${source}</td><td data-label="항목"><b>${esc(r.title)}</b>${recurring}${meta?`<div class="spending-meta-275">${esc(meta)}</div>`:''}</td><td data-label="분류">${esc(categoryDisplay(r.major,r.sub,r.majorId))}</td><td data-label="금액" class="amount ${amountClass}">${signedAmount}</td>${compact?'':`<td data-label="관리">${actions}</td>`}</tr>`;
  }).join('')}</tbody></table></div>`;
}

monthlySpendingTableHtml275=allTableHtml310;

function renderAllSummary310(rows){
  const el=document.getElementById('purchaseListSummary275');
  if(!el)return;
  const income=rows.filter(r=>r.flowType==='income');
  const expense=rows.filter(r=>r.flowType==='expense');
  const sum=list=>list.reduce((total,row)=>total+Number(row.amount||0),0);
  const incomeTotal=sum(income),expenseTotal=sum(expense),net=incomeTotal-expenseTotal;

  el.innerHTML=
    `<span class="summary-chip-275">전체 <b>${rows.length}건</b></span>`+
    `<span class="summary-chip-275">소득 <b class="all-flow-positive-310">${income.length}건 · ${won(incomeTotal)}</b></span>`+
    `<span class="summary-chip-275">소비 <b class="all-flow-negative-310">${expense.length}건 · ${won(expenseTotal)}</b></span>`+
    `<span class="summary-chip-275">차액 <b class="${net>=0?'all-flow-positive-310':'all-flow-negative-310'}">${net>=0?'+':'-'}${won(Math.abs(net))}</b></span>`;
}

renderPurchases=function(){
  syncAllFilters310();
  const rows=filteredMonthlySpendingRows275();
  renderAllSummary310(rows);
  const table=document.getElementById('purchaseTable');
  if(table)table.innerHTML=allTableHtml310(rows);
};

function allCalendarRows310(){
  const month=document.getElementById('purchaseMonthFilter')?.value||currentMonth();
  let rows=allCommonFilter310(allMonthlyRows310(month),{ignoreFlowType:true});
  if(allCalendarMode310!=='all')rows=rows.filter(r=>r.flowType===allCalendarMode310);
  return rows;
}

function setAllCalendarMode310(mode){
  allCalendarMode310=['all','income','expense'].includes(mode)?mode:'all';
  document.querySelectorAll('[data-all-calendar-mode-310]').forEach(button=>{
    button.classList.toggle('primary',button.dataset.allCalendarMode310===allCalendarMode310);
  });
  const title=document.getElementById('allCalendarTitle310');
  const desc=document.getElementById('allCalendarDesc310');
  if(title)title.textContent=allCalendarMode310==='income'?'월 소득 달력':allCalendarMode310==='expense'?'월 소비 달력':'월 소득·소비 달력';
  if(desc)desc.textContent=allCalendarMode310==='income'
    ?'날짜별 소득 합계와 건수를 확인합니다.'
    :allCalendarMode310==='expense'
      ?'날짜별 카드·통장 소비 합계와 건수를 확인합니다.'
      :'날짜별 소득과 소비를 동시에 비교합니다.';
  renderPurchaseCalendar();
}

function openAllDayDetail310(date){
  const rows=allCalendarRows310().filter(r=>r.date===date);
  const income=rows.filter(r=>r.flowType==='income');
  const expense=rows.filter(r=>r.flowType==='expense');
  const sum=list=>list.reduce((total,row)=>total+Number(row.amount||0),0);
  const incomeTotal=sum(income),expenseTotal=sum(expense);
  const body=document.getElementById('monthlyDetailBody');
  const summary=document.getElementById('monthlyDetailSummary');
  const title=document.getElementById('monthlyDetailTitle');

  title.textContent=`${Number(date.slice(5,7))}월 ${Number(date.slice(8))}일 소득·소비`;
  summary.innerHTML=`소득 <b class="all-flow-positive-310">${won(incomeTotal)}</b> · 소비 <b class="all-flow-negative-310">${won(expenseTotal)}</b> · 차액 <b>${incomeTotal-expenseTotal>=0?'+':'-'}${won(Math.abs(incomeTotal-expenseTotal))}</b>`;
  body.innerHTML=rows.length
    ?rows.map(r=>detailActionRow277(
      r.title,
      r.flowType==='income'?Number(r.amount||0):-Number(r.amount||0),
      `${r.flowType==='income'?'소득':r.kind==='card'?'카드지출':'통장지출'} · ${r.sourceName} · ${categoryDisplay(r.major,r.sub,r.majorId)}${r.memo?' · '+r.memo:''}`,
      r.kind==='card'?'purchase':'cashflow',
      r.id,
      `<span class="badge ${r.flowType==='income'?'income':r.kind==='card'?'card':'expense'}">${r.flowType==='income'?'소득':r.kind==='card'?'카드':'통장'}</span>`
    )).join('')
    :'<div class="empty">이 날짜의 내역이 없습니다.</div>';
  openDialog('monthlyDetailModal');
}

renderPurchaseCalendar=function(){
  const el=document.getElementById('purchaseCalendar');
  if(!el)return;
  const month=document.getElementById('purchaseMonthFilter')?.value||currentMonth();
  const first=new Date(month+'-01T00:00:00');
  const start=(first.getDay()+6)%7;
  const days=daysInMonth(month);
  const map={};

  allCalendarRows310().forEach(r=>{
    if((r.date||'').slice(0,7)!==month)return;
    const day=Number((r.date||'').slice(8));
    map[day]=map[day]||{income:0,expense:0,incomeCount:0,expenseCount:0};
    if(r.flowType==='income'){
      map[day].income+=Number(r.amount||0);
      map[day].incomeCount++;
    }else{
      map[day].expense+=Number(r.amount||0);
      map[day].expenseCount++;
    }
  });

  const cells=Array.from({length:start},()=>'<div class="calendar-day empty-day"></div>');
  for(let day=1;day<=days;day++){
    const value=map[day];
    const date=`${month}-${String(day).padStart(2,'0')}`;
    if(value){
      const net=value.income-value.expense;
      const incomeHtml=value.incomeCount?`<div class="all-calendar-income-310">소득 +${won(value.income)} · ${value.incomeCount}건</div>`:'';
      const expenseHtml=value.expenseCount?`<div class="all-calendar-expense-310">소비 -${won(value.expense)} · ${value.expenseCount}건</div>`:'';
      const netHtml=allCalendarMode310==='all'&&value.incomeCount&&value.expenseCount
        ?`<div class="all-calendar-net-310">차액 ${net>=0?'+':'-'}${won(Math.abs(net))}</div>`
        :'';
      cells.push(`<button type="button" class="calendar-day calendar-day-clickable-277" onclick='openAllDayDetail310(${JSON.stringify(date)})' aria-label="${day}일 소득과 소비 상세 보기"><div class="calendar-date">${day}</div><div class="all-calendar-values-310">${incomeHtml}${expenseHtml}${netHtml}</div></button>`);
    }else{
      cells.push(`<div class="calendar-day all-calendar-day-empty-310"><div class="calendar-date">${day}</div><div class="calendar-count">내역 없음</div></div>`);
    }
  }

  el.innerHTML=`<div class="calendar-grid">${['월','화','수','목','금','토','일'].map(day=>`<div class="calendar-head">${day}</div>`).join('')}${cells.join('')}</div>`;
};

function refreshAll310(){
  populateAllCategoryFilters310();
  syncAllFilters310();
  renderPurchases();
  renderPurchaseCalendar();
}

const openMonthlySpendingBefore310=openMonthlySpending275;
openMonthlySpending275=function(){
  const month=document.getElementById('mainMonth')?.value||currentMonth();
  const monthFilter=document.getElementById('purchaseMonthFilter');if(monthFilter)monthFilter.value=month;
  const flow=document.getElementById('purchaseFlowTypeFilter310');if(flow)flow.value='';
  const source=document.getElementById('purchaseSourceFilter275');if(source)source.value='';
  const card=document.getElementById('purchaseCardFilter');if(card)card.value='';
  const major=document.getElementById('purchaseMajorFilter');if(major)major.value='';
  const sub=document.getElementById('purchaseSubFilter');if(sub)sub.value='';
  const search=document.getElementById('purchaseSearch');if(search)search.value='';
  setAllCalendarMode310('all');
  switchTab('purchases');
  refreshAll310();
  document.getElementById('purchases')?.scrollIntoView({behavior:'smooth',block:'start'});
};

document.getElementById('purchaseFlowTypeFilter310')?.addEventListener('change',()=>{
  syncAllFilters310('type');
  populateAllCategoryFilters310();
  renderPurchases();
  renderPurchaseCalendar();
});
document.getElementById('purchaseSourceFilter275')?.addEventListener('change',()=>{
  syncAllFilters310('source');
  renderPurchases();
  renderPurchaseCalendar();
});
document.getElementById('purchaseMajorFilter')?.addEventListener('change',()=>{
  populateAllCategoryFilters310();
  renderPurchases();
  renderPurchaseCalendar();
});
document.getElementById('purchaseSubFilter')?.addEventListener('change',()=>{renderPurchases();renderPurchaseCalendar()});
document.getElementById('purchaseSearch')?.addEventListener('input',()=>{renderPurchases();renderPurchaseCalendar()});
document.getElementById('purchaseCardFilter')?.addEventListener('change',()=>{renderPurchases();renderPurchaseCalendar()});
document.getElementById('purchaseMonthFilter')?.addEventListener('change',()=>{renderPurchases();renderPurchaseCalendar()});

const switchTabBefore310=switchTab;
switchTab=function(id){
  if(id==='dashboard'||id==='cards')id=id==='dashboard'?'purchases':'accounts';
  switchTabBefore310(id);
  if(id==='purchases')refreshAll310();
  if(id==='accounts'){renderAccounts();renderCards();}
};

const renderAllBefore310=renderAll;
renderAll=function(){
  renderAllBefore310();
  refreshAll310();
  renderCards();
};

// 첫 화면은 항상 All
setActiveTabWithoutScroll293('purchases');
allCalendarMode310='all';
renderAll();
;

