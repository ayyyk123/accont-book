/*! 가계부 스크립트: 09-investment-expense-budget — 투자지출·손익·투자 필터·예산 이월·월별 예산·최종 수정·시작화면(v388~v409) */
/* ---- [52] v388-investment-expense-balance-script ---- */
// ===== 39차: 투자 지출 + 부분 회수 잔금 + 회수 입력 안내 =====
function normalizeInvestmentExpense388(item={}){
  const method=['investment','card','account','cash'].includes(item.paymentMethod)
    ?item.paymentMethod:'investment';
  return {
    ...item,
    id:item.id||uid('invexp'),
    investmentId:item.investmentId||'',
    date:item.date||today(),
    description:item.description||'투자 지출',
    amount:Math.max(0,Number(item.amount||0)),
    paymentMethod:method,
    sourceId:item.sourceId||'',
    memo:item.memo||'',
    linkedPurchaseId:item.linkedPurchaseId||'',
    linkedCashflowId:item.linkedCashflowId||''
  };
}

function ensureInvestmentExpenseState388(target=state){
  target.investmentExpenses=(Array.isArray(target.investmentExpenses)
    ?target.investmentExpenses:[]).map(normalizeInvestmentExpense388);
  return target;
}

const normalizeStateBefore388=normalizeState;
normalizeState=function(raw){
  const normalized=normalizeStateBefore388(raw);
  normalized.investmentExpenses=(Array.isArray(raw?.investmentExpenses)
    ?raw.investmentExpenses:normalized.investmentExpenses||[])
    .map(normalizeInvestmentExpense388);
  return normalized;
};
ensureInvestmentExpenseState388();
try{
  const raw388=JSON.parse(localStorage.getItem(STORE_KEY)||'null');
  if(raw388&&Array.isArray(raw388.investmentExpenses)){
    state.investmentExpenses=raw388.investmentExpenses.map(normalizeInvestmentExpense388);
  }
}catch(error){console.warn('38.8 투자지출 복원 실패',error)}

const sanitizeStateBefore388=sanitizeState27;
sanitizeState27=function(){
  sanitizeStateBefore388();
  ensureInvestmentExpenseState388();
};

function investmentExpenseRows388(investmentId=''){
  ensureInvestmentExpenseState388();
  return state.investmentExpenses.filter(row=>!investmentId||row.investmentId===investmentId);
}
function investmentExpenseTotal388(investmentId){
  return investmentExpenseRows388(investmentId)
    .reduce((sum,row)=>sum+Number(row.amount||0),0);
}
function investmentPrincipalOutflow388(investmentId){
  return linkedInvestmentFlows354(investmentId,'withdrawal')
    .filter(flow=>!flow.investmentExpenseId388)
    .reduce((sum,flow)=>sum+Number(flow.amount||0),0);
}
investmentLinkedOutflow354=function(investmentId){
  return investmentPrincipalOutflow388(investmentId);
};
investmentPrincipalTotal354=function(item){
  return Number(item?.principal||0)
    +investmentPrincipalOutflow388(item?.id||'')
    +investmentExpenseTotal388(item?.id||'');
};
function investmentReturnedPrincipal388(item,excludeFlowId=''){
  const base=Math.min(
    Math.max(0,Number(item?.recoveredAmount||0)),
    Math.max(0,Number(item?.principal||0))
  );
  const linked=linkedInvestmentFlows354(item?.id||'','deposit')
    .filter(flow=>flow.id!==excludeFlowId)
    .reduce((sum,flow)=>sum+Number(flow.investmentPrincipalReturn||0),0);
  return base+linked;
}
function investmentRemainingPrincipal388(item,excludeFlowId=''){
  return Math.max(0,
    investmentPrincipalTotal354(item)-investmentReturnedPrincipal388(item,excludeFlowId)
  );
}
function investmentRealizedProfit388(item,excludeFlowId=''){
  const baseRecovered=Math.max(0,Number(item?.recoveredAmount||0));
  const basePrincipal=Math.max(0,Number(item?.principal||0));
  const baseProfit=Math.max(0,baseRecovered-basePrincipal);
  const linked=linkedInvestmentFlows354(item?.id||'','deposit')
    .filter(flow=>flow.id!==excludeFlowId);
  const profit=linked.reduce((sum,flow)=>sum+Number(flow.investmentProfit||0),0);
  const loss=linked.reduce((sum,flow)=>sum+Number(flow.investmentLoss||0),0);
  return baseProfit+profit-loss;
}
function investmentHasValuation388(item){
  return Number(item?.currentValue||0)>0;
}
function investmentValuationProfit388(item){
  return investmentHasValuation388(item)
    ?Number(item.currentValue||0)-investmentRemainingPrincipal388(item)
    :null;
}
investmentProfitValue354=function(item){
  const realized=investmentRealizedProfit388(item);
  const valuation=investmentValuationProfit388(item);
  return realized+(valuation===null?0:valuation);
};
investmentProfitValue353=function(item){return investmentProfitValue354(item)};

function investmentExpensePaymentLabel388(row){
  if(row.paymentMethod==='investment')return '투자금';
  if(row.paymentMethod==='card')return `카드 · ${cardById(row.sourceId)?.name||'삭제된 카드'}`;
  const account=accountById(row.sourceId);
  if(row.paymentMethod==='cash')return `현금 · ${account?.name||'삭제된 현금계좌'}`;
  return `통장 · ${account?.name||'삭제된 통장'}`;
}

function investmentExpenseCategory388(){
  let major=(state.categories||[]).find(c=>c.type==='expense'&&c.name==='기타');
  if(!major){
    major={id:uid('cat-expense'),type:'expense',icon:'📌',name:'기타',children:[]};
    state.categories.push(major);
  }
  let sub=(major.children||[]).find(s=>s.name==='미분류');
  if(!sub){
    sub={id:uid('sub'),name:'미분류'};
    major.children=[...(major.children||[]),sub];
  }
  return {
    majorCategoryId:major.id,subCategoryId:sub.id,
    majorCategory:major.name,subCategory:sub.name
  };
}

function removeInvestmentExpenseLinks388(row){
  if(!row)return;
  if(row.linkedPurchaseId){
    state.purchases=state.purchases.filter(item=>item.id!==row.linkedPurchaseId);
  }
  if(row.linkedCashflowId){
    state.cashflows=state.cashflows.filter(item=>item.id!==row.linkedCashflowId);
  }
}

function createInvestmentExpenseLinks388(row,oldRow=null,oldPurchase=null){
  const investment=state.investments.find(item=>item.id===row.investmentId);
  if(!investment)return row;
  if(row.paymentMethod==='card'){
    const card=cardById(row.sourceId);
    if(!card)throw new Error('선택한 카드를 찾을 수 없습니다.');
    const purchaseId=oldRow?.linkedPurchaseId||uid('pur');
    const category=investmentExpenseCategory388();
    const purchase={
      id:purchaseId,
      date:row.date,
      cardId:card.id,
      merchant:`${investment.name} · ${row.description}`,
      totalAmount:Number(row.amount||0),
      installmentMonths:1,
      ...category,
      memo:[row.memo,'투자 지출'].filter(Boolean).join(' · '),
      budgetSource:'personal',
      excludeFromExpense388:true,
      excludeFromBudget388:true,
      investmentExpenseId388:row.id,
      investmentId388:investment.id,
      schedules:makeSchedules(row.date,card,Number(row.amount||0),1,oldPurchase?.schedules||[])
    };
    if(card.cardType==='debit'){
      purchase.schedules.forEach(schedule=>{
        schedule.paid=true;
        schedule.paidDate=row.date;
        schedule.paidAccountId=card.accountId;
      });
    }
    state.purchases.push(purchase);
    row.linkedPurchaseId=purchase.id;
    row.linkedCashflowId='';
  }else if(row.paymentMethod==='account'||row.paymentMethod==='cash'){
    const account=accountById(row.sourceId);
    if(!account)throw new Error('선택한 통장 또는 현금계좌를 찾을 수 없습니다.');
    const flow={
      id:oldRow?.linkedCashflowId||uid('flow'),
      type:'withdrawal',
      date:row.date,
      accountId:account.id,
      targetAccountId:'',
      description:`${investment.name} · ${row.description}`,
      amount:Number(row.amount||0),
      majorCategory:'',subCategory:'',majorCategoryId:'',subCategoryId:'',
      memo:[row.memo,'투자 지출'].filter(Boolean).join(' · '),
      budgetSource:'personal',
      excludeFromIncome:true,
      counterpartyType:'investment',
      counterpartyAccountId:'',
      investmentId:investment.id,
      investmentType:investment.investmentType,
      investmentPrincipalReturn:0,investmentProfit:0,investmentLoss:0,
      investmentExpenseId388:row.id,
      investmentExpensePayment388:true
    };
    state.cashflows.push(flow);
    row.linkedCashflowId=flow.id;
    row.linkedPurchaseId='';
  }else{
    row.linkedPurchaseId='';
    row.linkedCashflowId='';
  }
  return row;
}

function ensureInvestmentExpenseUI388(){
  const outerHead=document.querySelector('#investments>.section>.section-head>.actions');
  if(outerHead&&!document.getElementById('openInvestmentExpense388')){
    const button=document.createElement('button');
    button.id='openInvestmentExpense388';
    button.type='button';
    button.className='small-btn';
    button.textContent='+ 투자 지출';
    button.onclick=()=>openInvestmentExpense388();
    outerHead.insertBefore(button,outerHead.firstChild);
  }

  const outerBody=document.querySelector('#investments>.section>.collapse-body-320');
  if(outerBody&&!document.getElementById('investmentExpenseSection388')){
    const section=document.createElement('div');
    section.id='investmentExpenseSection388';
    section.className='section collapsible-320 collapsed-320';
    section.style.margin='14px 0 0';
    section.dataset.collapseKey320='section:investments:2:투자 지출 내역';
    section.dataset.collapseTitle320='투자 지출 내역';
    section.innerHTML=`
      <div class="section-head">
        <div><h2>투자 지출 내역</h2><div class="subtle" style="margin-top:5px">투자금·카드·통장·현금으로 지급한 비용을 투자합계에 포함합니다.</div></div>
        <div class="actions"><button type="button" class="small-btn primary" onclick="openInvestmentExpense388()">+ 투자 지출</button></div>
        <button type="button" class="collapse-toggle-320" aria-expanded="false" title="펼치기">+</button>
      </div>
      <div class="collapse-body-320"><div class="investment-expense-total-388" id="investmentExpenseSummary388"></div><div id="investmentExpenseList388"></div></div>`;
    outerBody.appendChild(section);
    section.querySelector('.collapse-toggle-320')?.addEventListener('click',()=>{
      section.classList.toggle('collapsed-320');
      const collapsed=section.classList.contains('collapsed-320');
      const t=section.querySelector('.collapse-toggle-320');
      if(t){t.textContent=collapsed?'+':'−';t.setAttribute('aria-expanded',String(!collapsed));}
    });
  }

  if(!document.getElementById('investmentExpenseModal388')){
    const dialog=document.createElement('dialog');
    dialog.id='investmentExpenseModal388';
    dialog.innerHTML=`<form class="modal" id="investmentExpenseForm388">
      <div class="modal-head"><h2 id="investmentExpenseTitle388">투자 지출 등록</h2><button type="button" class="icon-btn" onclick="closeDialog('investmentExpenseModal388')">×</button></div>
      <input type="hidden" id="investmentExpenseId388">
      <div class="form-grid">
        <div><label>투자</label><select id="investmentExpenseInvestment388" required></select></div>
        <div><label>지출일</label><input type="date" id="investmentExpenseDate388" required></div>
        <div><label>지출 항목</label><input id="investmentExpenseDescription388" placeholder="예: 취득세, 수리비, 수수료" required></div>
        <div><label>지출금액</label><input class="money-input" id="investmentExpenseAmount388" inputmode="numeric" required></div>
        <div><label>지출수단</label><select id="investmentExpenseMethod388"><option value="investment">투자금</option><option value="card">카드</option><option value="account">통장</option><option value="cash">현금</option></select></div>
        <div id="investmentExpenseSourceWrap388" hidden><label id="investmentExpenseSourceLabel388">지출수단 선택</label><select id="investmentExpenseSource388"></select></div>
        <div class="full"><label>메모</label><textarea id="investmentExpenseMemo388" placeholder="필요한 내용을 입력하세요."></textarea></div>
        <div class="full preview" id="investmentExpensePreview388"></div>
      </div>
      <div class="form-actions"><button type="button" class="ghost-btn" onclick="closeDialog('investmentExpenseModal388')">취소</button><button type="submit" class="primary-btn">저장</button></div>
    </form>`;
    document.body.appendChild(dialog);
    dialog.querySelector('#investmentExpenseMethod388')?.addEventListener('change',updateInvestmentExpenseSource388);
    dialog.querySelector('#investmentExpenseInvestment388')?.addEventListener('change',updateInvestmentExpensePreview388);
    dialog.querySelector('#investmentExpenseAmount388')?.addEventListener('input',updateInvestmentExpensePreview388);
    dialog.querySelector('#investmentExpenseForm388')?.addEventListener('submit',saveInvestmentExpense388);
  }
}

function populateInvestmentExpenseInvestments388(selected=''){
  const select=document.getElementById('investmentExpenseInvestment388');
  if(!select)return;
  select.innerHTML='<option value="">투자 선택</option>'+state.investments
    .slice().sort((a,b)=>a.name.localeCompare(b.name,'ko'))
    .map(item=>`<option value="${esc(item.id)}">${esc(item.name)} · ${item.status==='active'?'진행 중':'회수 완료'}</option>`).join('');
  if(selected&&[...select.options].some(option=>option.value===selected))select.value=selected;
}
function updateInvestmentExpenseSource388(selected=''){
  const method=document.getElementById('investmentExpenseMethod388')?.value||'investment';
  const wrap=document.getElementById('investmentExpenseSourceWrap388');
  const select=document.getElementById('investmentExpenseSource388');
  const label=document.getElementById('investmentExpenseSourceLabel388');
  if(!wrap||!select||!label)return;
  wrap.hidden=method==='investment';
  select.required=method!=='investment';
  let rows=[];
  if(method==='card'){
    label.textContent='카드 선택'; rows=state.cards.map(item=>({id:item.id,label:item.name}));
  }else if(method==='account'){
    label.textContent='통장 선택'; rows=activeAccounts4823().filter(item=>item.accountType!=='cash').map(item=>({id:item.id,label:`${item.name} · ${won(accountBalance(item.id))}`}));
  }else if(method==='cash'){
    label.textContent='현금계좌 선택'; rows=activeAccounts4823().filter(item=>item.accountType==='cash').map(item=>({id:item.id,label:`${item.name} · ${won(accountBalance(item.id))}`}));
  }
  select.innerHTML='<option value="">선택</option>'+rows.map(item=>`<option value="${esc(item.id)}">${esc(item.label)}</option>`).join('');
  if(selected&&[...select.options].some(option=>option.value===selected))select.value=selected;
  updateInvestmentExpensePreview388();
}
function updateInvestmentExpensePreview388(){
  const investment=state.investments.find(item=>item.id===document.getElementById('investmentExpenseInvestment388')?.value);
  const amount=parseMoney(document.getElementById('investmentExpenseAmount388')?.value||0);
  const preview=document.getElementById('investmentExpensePreview388');
  if(!preview)return;
  if(!investment){preview.textContent='투자를 선택하면 반영 후 현재 투자금을 확인할 수 있습니다.';return;}
  const before=investmentPrincipalTotal354(investment);
  preview.innerHTML=`현재 투자금 <b>${won(typeof investmentCurrentAmount457==='function'?investmentCurrentAmount457(investment):investmentRemainingPrincipal388(investment))}</b> · 이번 지출 ${won(amount)} · 반영 후 <b>${won((typeof investmentCurrentAmount457==='function'?investmentCurrentAmount457(investment):investmentRemainingPrincipal388(investment))+amount)}</b>`;
}
function openInvestmentExpense388(investmentId='',expenseId=''){
  ensureInvestmentExpenseUI388();
  ensureInvestmentExpenseState388();
  if(!state.investments.length){alert('투자를 먼저 등록해주세요.');openInvestmentModal353();return;}
  const row=state.investmentExpenses.find(item=>item.id===expenseId);
  const form=document.getElementById('investmentExpenseForm388');
  form?.reset();
  document.getElementById('investmentExpenseId388').value=row?.id||'';
  populateInvestmentExpenseInvestments388(row?.investmentId||investmentId);
  document.getElementById('investmentExpenseDate388').value=row?.date||today();
  document.getElementById('investmentExpenseDescription388').value=row?.description||'';
  document.getElementById('investmentExpenseAmount388').value=Number(row?.amount||0).toLocaleString('ko-KR');
  document.getElementById('investmentExpenseMethod388').value=row?.paymentMethod||'investment';
  document.getElementById('investmentExpenseMemo388').value=row?.memo||'';
  document.getElementById('investmentExpenseTitle388').textContent=row?'투자 지출 수정':'투자 지출 등록';
  updateInvestmentExpenseSource388(row?.sourceId||'');
  updateInvestmentExpensePreview388();
  openDialog('investmentExpenseModal388');
  installMoneyInputs();
}
function saveInvestmentExpense388(event){
  event.preventDefault();
  const form=event.currentTarget;
  if(!form.reportValidity())return;
  const id=document.getElementById('investmentExpenseId388').value;
  const old=id?state.investmentExpenses.find(item=>item.id===id):null;
  const oldPurchaseRaw=old?.linkedPurchaseId?purchaseById(old.linkedPurchaseId):null;
  const row=normalizeInvestmentExpense388({
    id:id||uid('invexp'),
    investmentId:document.getElementById('investmentExpenseInvestment388').value,
    date:document.getElementById('investmentExpenseDate388').value,
    description:document.getElementById('investmentExpenseDescription388').value.trim(),
    amount:parseMoney(document.getElementById('investmentExpenseAmount388').value),
    paymentMethod:document.getElementById('investmentExpenseMethod388').value,
    sourceId:document.getElementById('investmentExpenseSource388').value,
    memo:document.getElementById('investmentExpenseMemo388').value.trim(),
    linkedPurchaseId:old?.linkedPurchaseId||'',linkedCashflowId:old?.linkedCashflowId||''
  });
  if(!row.investmentId){alert('투자를 선택해주세요.');return;}
  if(row.amount<=0){alert('지출금액은 0원보다 크게 입력해주세요.');return;}
  if(row.paymentMethod!=='investment'&&!row.sourceId){alert('지출수단을 선택해주세요.');return;}
  const oldPurchase=(old?.paymentMethod==='card'&&row.paymentMethod==='card'&&old.sourceId===row.sourceId&&old.date===row.date&&Number(old.amount||0)===Number(row.amount||0))?oldPurchaseRaw:null;
  removeInvestmentExpenseLinks388(old);
  try{createInvestmentExpenseLinks388(row,old,oldPurchase)}catch(error){
    if(old){createInvestmentExpenseLinks388(old,null,oldPurchaseRaw)}
    alert(error.message||'투자 지출 연결에 실패했습니다.');return;
  }
  state.investmentExpenses=id
    ?state.investmentExpenses.map(item=>item.id===id?row:item)
    :[...state.investmentExpenses,row];
  closeDialog('investmentExpenseModal388');
  saveState();
}
function deleteInvestmentExpense388(id){
  const row=state.investmentExpenses.find(item=>item.id===id);
  if(!row)return;
  const investment=state.investments.find(item=>item.id===row.investmentId);
  if(!confirm(`${investment?.name||'투자'}의 ${row.description} ${won(row.amount)} 지출을 삭제할까요?\n연결된 카드·통장·현금 내역도 함께 삭제됩니다.`))return;
  removeInvestmentExpenseLinks388(row);
  state.investmentExpenses=state.investmentExpenses.filter(item=>item.id!==id);
  saveState();
}

function renderInvestmentExpenses388(){
  ensureInvestmentExpenseUI388();
  const rows=investmentExpenseRows388().slice().sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  const summary=document.getElementById('investmentExpenseSummary388');
  const list=document.getElementById('investmentExpenseList388');
  if(summary)summary.innerHTML=`<span class="investment-summary-chip-353">투자지출 <b>${rows.length}건</b></span><span class="investment-summary-chip-353">합계 <b>${won(rows.reduce((s,r)=>s+Number(r.amount||0),0))}</b></span>`;
  if(!list)return;
  list.innerHTML=rows.length?rows.map(row=>{
    const investment=state.investments.find(item=>item.id===row.investmentId);
    return `<div class="two-line-row"><div class="row-top"><span><b>${esc(investment?.name||'삭제된 투자')}</b> · ${esc(row.description)}</span><span class="negative">-${won(row.amount)}</span></div><div class="row-sub"><span>${esc(row.date)} · <span class="investment-expense-source-388">${esc(investmentExpensePaymentLabel388(row))}</span>${row.memo?`<span class="investment-expense-linked-388">${esc(row.memo)}</span>`:''}</span><span><button type="button" class="small-btn" onclick="openInvestmentExpense388('${row.investmentId}','${row.id}')">수정</button><button type="button" class="small-btn danger" onclick="deleteInvestmentExpense388('${row.id}')">삭제</button></span></div></div>`;
  }).join(''):'<div class="empty">등록된 투자 지출이 없습니다.</div>';
}

function updateInvestmentSummary388(){
  const all=state.investments||[];
  const totalCost=all.reduce((sum,item)=>sum+investmentPrincipalTotal354(item),0);
  const current=all.reduce((sum,item)=>sum+Number(item.currentValue||0),0);
  const recovered=all.reduce((sum,item)=>sum+investmentRecoveredTotal354(item),0);
  const remaining=all.reduce((sum,item)=>sum+investmentRemainingPrincipal388(item),0);
  const realized=all.reduce((sum,item)=>sum+investmentRealizedProfit388(item),0);
  const summaryItems=document.querySelectorAll('#investments>.section>.collapse-body-320>.summary-strip>.summary-item');
  if(summaryItems[0])summaryItems[0].querySelector('span').textContent='총 투자액';
  if(summaryItems[3])summaryItems[3].querySelector('span').textContent='현재 투자금';
  const set=(id,value)=>{const el=document.getElementById(id);if(el)el.textContent=`${value<0?'-':''}${won(Math.abs(value))}`};
  set('investmentPrincipal353',totalCost);set('investmentCurrentValue353',current);set('investmentRecovered353',recovered);set('investmentProfit353',remaining);
  const balance=document.getElementById('investmentProfit353');if(balance)balance.className='investment-balance-388';
}

function enhanceInvestmentRows388(){
  const typeFilter=document.getElementById('investmentTypeFilter353')?.value||'';
  const statusFilter=document.getElementById('investmentStatusFilter353')?.value||'';
  const visible=(state.investments||[]).filter(item=>(!typeFilter||item.investmentType===typeFilter)&&(!statusFilter||item.status===statusFilter)).sort((a,b)=>(b.startDate||'').localeCompare(a.startDate||'')||a.name.localeCompare(b.name,'ko'));
  document.querySelectorAll('#investmentList353 .investment-row-353').forEach((row,index)=>{
    const item=visible[index];if(!item)return;
    const total=investmentPrincipalTotal354(item),expense=investmentExpenseTotal388(item.id),recovered=investmentRecoveredTotal354(item),remaining=investmentRemainingPrincipal388(item),realized=investmentRealizedProfit388(item),valuation=investmentValuationProfit388(item);
    const topValue=row.querySelector('.row-top>span:last-child');
    if(topValue){topValue.className='investment-balance-388';topValue.textContent=`잔금 ${won(remaining)}`;}
    const detail=row.querySelector('.investment-detail-353');
    if(detail){
      detail.innerHTML=`총 투자액 ${won(total)} · 투자지출 ${won(expense)} · 총 회수 ${won(recovered)} · 현재 투자금 <b>${won(remaining)}</b><br>확정 손익 <span class="${realized>=0?'positive':'negative'}">${realized>=0?'+':'-'}${won(Math.abs(realized))}</span> · 현재 평가 ${won(item.currentValue)} · ${valuation===null?'평가손익 미계산':`평가손익 ${valuation>=0?'+':'-'}${won(Math.abs(valuation))}`}${item.currentValueDate?`<br>현재 평가금액 기준일 ${esc(item.currentValueDate)}`:''}${item.startDate?`<br>시작일 ${esc(item.startDate)}`:''}${item.memo?`<br>${esc(item.memo)}`:''}`;
    }
    const actions=row.querySelector('.row-sub>span:last-child');
    if(actions&&!actions.querySelector('.investment-expense-open-388')){
      const button=document.createElement('button');button.type='button';button.className='small-btn primary investment-expense-open-388';button.textContent='지출';button.onclick=()=>openInvestmentExpense388(item.id);actions.insertBefore(button,actions.firstChild);
    }
  });
}

const renderInvestmentsBefore388=renderInvestments353;
renderInvestments353=function(){
  ensureInvestmentExpenseState388();
  renderInvestmentsBefore388();
  ensureInvestmentExpenseUI388();
  updateInvestmentSummary388();
  enhanceInvestmentRows388();
  renderInvestmentExpenses388();
};

// 회수 입력 화면: 실제 입금액 아래에 남은 투자원금 표시
function ensureInvestmentRecoveryHint388(){
  const amount=document.getElementById('cashflowAmount');
  const parent=amount?.parentElement;
  if(!parent)return null;
  let hint=document.getElementById('investmentRecoveryBalanceHint388');
  if(!hint){hint=document.createElement('div');hint.id='investmentRecoveryBalanceHint388';hint.className='investment-recovery-balance-hint-388';hint.hidden=true;parent.appendChild(hint);}
  return hint;
}
function updateInvestmentRecoveryBalanceHint388(){
  const hint=ensureInvestmentRecoveryHint388();if(!hint)return;
  const type=document.getElementById('cashflowType')?.value;
  const counterparty=document.getElementById('cashflowCounterpartyType354')?.value;
  const investment=state.investments.find(item=>item.id===document.getElementById('cashflowInvestment354')?.value);
  if(type!=='deposit'||counterparty!=='investment'||!investment){hint.hidden=true;return;}
  const editingId=document.getElementById('cashflowId')?.value||'';
  const before=investmentRemainingPrincipal388(investment,editingId);
  const principal=parseMoney(document.getElementById('cashflowPrincipalReturn354')?.value||0);
  const after=Math.max(0,before-principal);
  hint.hidden=false;hint.classList.toggle('warning',principal>before);
  hint.textContent=`회수 전 현재 투자금 ${won(before)} · 이번 회수 원금 반영 후 ${won(after)}`;
}
const updateCashflowMovementUIBefore388=updateCashflowMovementUI354;
updateCashflowMovementUI354=function(){updateCashflowMovementUIBefore388();updateInvestmentRecoveryBalanceHint388();};
document.addEventListener('input',event=>{if(['cashflowPrincipalReturn354','cashflowProfit354','cashflowLoss354'].includes(event.target?.id))updateInvestmentRecoveryBalanceHint388();});
document.addEventListener('change',event=>{if(['cashflowInvestment354','cashflowInvestmentType354','cashflowCounterpartyType354','cashflowType'].includes(event.target?.id))setTimeout(updateInvestmentRecoveryBalanceHint388,0);});
const cashflowForm388=document.getElementById('cashflowForm');
cashflowForm388?.addEventListener('submit',event=>{
  const type=document.getElementById('cashflowType')?.value;
  const counterparty=document.getElementById('cashflowCounterpartyType354')?.value;
  if(type!=='deposit'||counterparty!=='investment')return;
  const item=state.investments.find(row=>row.id===document.getElementById('cashflowInvestment354')?.value);
  if(!item)return;
  const editingId=document.getElementById('cashflowId')?.value||'';
  const before=investmentRemainingPrincipal388(item,editingId);
  const principal=parseMoney(document.getElementById('cashflowPrincipalReturn354')?.value||0);
  if(principal>before){event.preventDefault();event.stopImmediatePropagation();alert(`회수 원금은 남은 현재 투자금 ${won(before)}을 초과할 수 없습니다.`);}
},true);

// 투자지출 연결 거래는 투자지출 창으로 일관되게 수정·삭제
const editPurchaseBefore388=editPurchase;
editPurchase=function(id){const purchase=purchaseById(id);if(purchase?.investmentExpenseId388){const row=state.investmentExpenses.find(item=>item.id===purchase.investmentExpenseId388);if(row)return openInvestmentExpense388(row.investmentId,row.id);}return editPurchaseBefore388(id);};
const editCashflowBefore388=editCashflow;
editCashflow=function(id){const flow=state.cashflows.find(item=>item.id===id);if(flow?.investmentExpenseId388){const row=state.investmentExpenses.find(item=>item.id===flow.investmentExpenseId388);if(row)return openInvestmentExpense388(row.investmentId,row.id);}return editCashflowBefore388(id);};
const deletePurchaseBefore388=deletePurchase;
deletePurchase=function(id){const purchase=purchaseById(id);if(purchase?.investmentExpenseId388)return deleteInvestmentExpense388(purchase.investmentExpenseId388);return deletePurchaseBefore388(id);};
const deleteCashflowBefore388=deleteCashflow;
deleteCashflow=function(id){const flow=state.cashflows.find(item=>item.id===id);if(flow?.investmentExpenseId388)return deleteInvestmentExpense388(flow.investmentExpenseId388);return deleteCashflowBefore388(id);};
const deleteInvestmentBefore388=deleteInvestment353;
deleteInvestment353=function(id){const expenses=investmentExpenseRows388(id);if(expenses.length){alert(`이 투자에는 투자지출 ${expenses.length}건이 연결되어 있어 삭제할 수 없습니다. 투자지출을 먼저 삭제해주세요.`);return;}return deleteInvestmentBefore388(id);};

// 투자지출 카드 사용은 카드값에는 포함하되 생활비·소비 통계에서는 제외
const personalMonthExpenseBefore388=personalMonthExpense;
personalMonthExpense=function(month){
  const card=(state.purchases||[]).filter(p=>(p.date||'').slice(0,7)===month&&(p.budgetSource||'personal')==='personal'&&!p.excludeFromExpense388).reduce((sum,p)=>sum+cardBudgetSpend368(p),0);
  const account=(state.cashflows||[]).filter(f=>f.type==='expense'&&(f.date||'').slice(0,7)===month&&(f.budgetSource||'personal')==='personal'&&!f.excludeFromExpense388).reduce((sum,f)=>sum+Number(f.amount||0),0);
  return card+account;
};
const monthSummaryBefore388=monthSummary;
monthSummary=function(month){
  const base=monthSummaryBefore388(month);
  const cardConsumption=(state.purchases||[]).filter(p=>(p.date||'').startsWith(month)&&!p.excludeFromExpense388).reduce((sum,p)=>sum+Number(p.totalAmount||0),0);
  const direct=(state.cashflows||[]).filter(f=>f.type==='expense'&&(f.date||'').startsWith(month)&&!f.excludeFromExpense388).reduce((sum,f)=>sum+Number(f.amount||0),0);
  return {...base,direct,cardConsumption,consumption:direct+cardConsumption,remainingBudget:Number(base.budgetBase||0)-personalMonthExpense(month)-plannedSavingsForMonth(month)};
};
const statsEntriesBefore388=statsEntries;
statsEntries=function(type,start,end){
  if(type!=='expense')return statsEntriesBefore388(type,start,end);
  const purchases=(state.purchases||[]).filter(p=>!p.excludeFromExpense388&&p.date>=start&&p.date<=end).map(p=>({date:p.date,major:p.majorCategory||'미분류',sub:p.subCategory||'미분류',icon:categoryById(p.majorCategoryId)?.icon||iconForCategory('expense',p.majorCategory),amount:Number(p.totalAmount),title:p.merchant,kind:'purchase',id:p.id}));
  const direct=(state.cashflows||[]).filter(f=>f.type==='expense'&&!f.excludeFromExpense388&&f.date>=start&&f.date<=end).map(f=>({date:f.date,major:f.majorCategory||'미분류',sub:f.subCategory||'미분류',icon:categoryById(f.majorCategoryId)?.icon||iconForCategory('expense',f.majorCategory),amount:Number(f.amount),title:f.description,kind:'cashflow',id:f.id}));
  return [...purchases,...direct];
};
const mainDateMetricsBefore388=mainDateMetrics361;
mainDateMetrics361=function(){
  const base=mainDateMetricsBefore388();
  if(!base)return base;
  const rows=allMonthlyRows310(base.month).filter(row=>(row.date||'')<=base.exact&&row.flowType==='expense');
  const personalSpent=rows.filter(row=>(row.raw?.budgetSource||'personal')==='personal').reduce((sum,row)=>sum+Number(row.amount||0),0);
  const purposeSpentTotal=rows.filter(row=>(row.raw?.budgetSource||'personal')!=='personal').reduce((sum,row)=>sum+Number(row.amount||0),0);
  const consumption=rows.reduce((sum,row)=>sum+Number(row.amount||0),0);
  return {...base,personalSpent,purposeSpentTotal,consumption};
};
const allMonthlyRowsBefore388=allMonthlyRows310;
allMonthlyRows310=function(month){
  return allMonthlyRowsBefore388(month).map(row=>{
    if(row.kind!=='card')return row;
    const purchase=purchaseById(row.id);
    if(!purchase?.investmentExpenseId388)return row;
    const investment=state.investments.find(item=>item.id===purchase.investmentId388);
    return {...row,flowType:'withdrawal',investmentExpense388:true,memo:[row.memo,`투자지출 · ${investment?.name||'투자'}`].filter(Boolean).join(' · ')};
  });
};
const allTableHtmlBefore388=allTableHtml310;
allTableHtml310=function(rows,options={}){
  const displayRows=(rows||[]).map(row=>row.investmentExpense388?{...row,flowType:'expense'}:row);
  return allTableHtmlBefore388(displayRows,options);
};
monthlySpendingTableHtml275=allTableHtml310;

// 검색 표시도 손익 오인 대신 현재 투자금 중심으로 표시
const allSearchEntriesBefore388=allSearchEntries;
allSearchEntries=function(){
  return allSearchEntriesBefore388().map(row=>{
    if(row.type!=='investment')return row;
    const item=state.investments.find(inv=>inv.id===row.id);if(!item)return row;
    const remaining=investmentRemainingPrincipal388(item),realized=investmentRealizedProfit388(item);
    return {...row,amount:remaining,detail:`${investmentTypeLabel353(item.investmentType)} · 총 투자액 ${won(investmentPrincipalTotal354(item))} · 투자지출 ${won(investmentExpenseTotal388(item.id))} · 회수금 ${won(investmentRecoveredTotal354(item))} · 현재 투자금 ${won(remaining)} · 확정손익 ${realized>=0?'+':'-'}${won(Math.abs(realized))} · ${item.status==='active'?'진행 중':'회수 완료'} ${item.memo||''}`};
  });
};

const stateCountsBefore388=stateCounts27;
stateCounts27=function(value){return {...stateCountsBefore388(value),investmentExpenses:(value?.investmentExpenses||[]).length};};
const integrityIssuesBefore388=integrityIssues27;
integrityIssues27=function(value){
  const issues=integrityIssuesBefore388(value);const investmentIds=new Set((value?.investments||[]).map(item=>item.id));
  (value?.investmentExpenses||[]).forEach(row=>{if(!row.id)issues.push('투자지출: ID 없음');if(!investmentIds.has(row.investmentId))issues.push(`투자지출 ${row.description||''}: 투자 연결 없음`);if(Number(row.amount||0)<=0)issues.push(`투자지출 ${row.description||''}: 금액 오류`);});
  return issues;
};
const buildBackupBefore388=buildBackup27;
buildBackup27=function(scope='all'){
  const data=buildBackupBefore388(scope);
  if(scope==='transactions'){
    data.state.investments=JSON.parse(JSON.stringify(state.investments||[]));
    data.state.investmentExpenses=JSON.parse(JSON.stringify(state.investmentExpenses||[]));
    data.includedKeys=Object.keys(data.state);data.counts=stateCounts27(data.state);data.checksum=checksum27(stableStringify27(data.state));
  }
  data.backupVersion="42";return data;
};

const renderAllBefore388=renderAll;
renderAll=function(){
  ensureInvestmentExpenseState388();
  renderAllBefore388();
  ensureInvestmentExpenseUI388();
  updateInvestmentRecoveryBalanceHint388();
  renderInvestments353();
};

ensureInvestmentExpenseUI388();
ensureInvestmentRecoveryHint388();
renderInvestments353();
;

/* ---- [53] v389-transaction-investment-profit-script ---- */
// ===== 39차: 거래등록 통합 + 투자수익 사용 차감 + 투자목록 수익 표시 =====
const INVESTMENT_PROFIT_PREFIX389='investment-profit:';

function investmentProfitBudgetValue389(investmentId){
  return investmentId?INVESTMENT_PROFIT_PREFIX389+investmentId:'';
}
function investmentProfitBudgetId389(value){
  const text=String(value||'');
  return text.startsWith(INVESTMENT_PROFIT_PREFIX389)
    ?text.slice(INVESTMENT_PROFIT_PREFIX389.length)
    :'';
}
function isInvestmentProfitBudget389(value){
  return Boolean(investmentProfitBudgetId389(value));
}
function investmentProfitBudgetLabel389(value){
  const id=investmentProfitBudgetId389(value);
  const item=(state.investments||[]).find(row=>row.id===id);
  return item?`투자수익 · ${item.name}`:'투자수익 · 삭제된 투자';
}
function investmentProfitBudgetOptions389(){
  if(!(state.investments||[]).length)return '';
  return `<optgroup label="투자수익">`+
    state.investments.slice()
      .sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ko'))
      .map(item=>`<option value="${esc(investmentProfitBudgetValue389(item.id))}">투자수익 · ${esc(item.name)}${item.status==='closed'?' · 회수 완료':''}</option>`)
      .join('')+
    `</optgroup>`;
}

function ensureTransactionRegisterModal389(){
  let dialog=document.getElementById('transactionRegisterModal389');
  if(dialog)return dialog;
  dialog=document.createElement('dialog');
  dialog.id='transactionRegisterModal389';
  dialog.innerHTML=`
    <div class="modal">
      <div class="modal-head">
        <h2>거래등록</h2>
        <button type="button" class="icon-btn" onclick="closeDialog('transactionRegisterModal389')" aria-label="닫기">×</button>
      </div>
      <div class="transaction-register-grid-389">
        <button type="button" class="ghost-btn" onclick="openTransactionType389('deposit')">입금</button>
        <button type="button" class="ghost-btn" onclick="openTransactionType389('withdrawal')">출금</button>
        <button type="button" class="primary-btn" onclick="openTransactionType389('expense')">지출</button>
        <button type="button" class="ghost-btn" onclick="openTransactionType389('income')">소득</button>
        <button type="button" class="ghost-btn" onclick="openTransactionType389('transfer')">이체</button>
      </div>
    </div>`;
  document.body.appendChild(dialog);
  return dialog;
}
function openTransactionType389(type){
  closeDialog('transactionRegisterModal389');
  setTimeout(()=>openCashflowModal(type),0);
}

// 통장 카드별 빠른 거래 버튼은 제거하고 거래내역·수정·삭제만 유지합니다.

ensureAccountTopQuickBar379=function(){
  const body=document.querySelector('#accounts [data-collapse-title320="통장목록"] .collapse-body-320');
  if(!body)return;
  let bar=document.getElementById('accountTopQuickBar379');
  if(!bar){
    bar=document.createElement('div');
    bar.id='accountTopQuickBar379';
    bar.className='account-top-quick-bar-379';
    body.insertBefore(bar,body.firstChild);
  }
  bar.innerHTML=`
    <div class="account-top-register-379">
      <button type="button" class="small-btn" onclick="openManualTransfer368()">+ 이체 예정 등록</button>
      <button type="button" class="small-btn primary" onclick="openAccountModal()">+ 통장 등록</button>
    </div>`;
};

// 예산 구분에 투자수익별 선택지를 추가합니다.
fillPurchaseBudgetSources=function(selected='personal'){
  const el=document.getElementById('purchaseBudgetSource');
  if(!el)return;
  el.innerHTML=
    '<option value="personal">내 생활비</option>'+
    (state.purposeFunds||[]).filter(f=>f.active!==false)
      .map(f=>`<option value="${esc(f.id)}">목적자금 · ${esc(f.name)}</option>`).join('')+
    investmentProfitBudgetOptions389();
  el.value=[...el.options].some(option=>option.value===selected)?selected:'personal';
  updateInvestmentBudgetHint389('purchase');
};

fillCashflowBudgetSources282=function(selected='personal'){
  const el=document.getElementById('cashflowBudgetSource');
  if(!el)return;
  el.innerHTML=
    '<option value="personal">내 생활비</option>'+
    (state.purposeFunds||[]).filter(f=>f.active!==false)
      .map(f=>`<option value="${esc(f.id)}">목적자금 · ${esc(f.name)}</option>`).join('')+
    investmentProfitBudgetOptions389();
  el.value=[...el.options].some(option=>option.value===selected)?selected:'personal';
  updateInvestmentBudgetHint389('cashflow');
};

function updateInvestmentBudgetHint389(kind){
  const select=document.getElementById(kind==='purchase'?'purchaseBudgetSource':'cashflowBudgetSource');
  const hint=select?.parentElement?.querySelector('.hint');
  if(!select||!hint)return;
  if(isInvestmentProfitBudget389(select.value)){
    hint.textContent='선택한 투자의 투자수익에서 차감되며 내 생활비 예산에서는 차감되지 않습니다.';
  }else if(select.value&&select.value!=='personal'){
    hint.textContent='목적자금을 선택하면 내 월 예산에서 차감되지 않습니다.';
  }else{
    hint.textContent=kind==='purchase'
      ?'내 생활비를 선택하면 월 예산에서 차감됩니다.'
      :'내 생활비 사용으로 지정하면 월 예산에서 차감됩니다.';
  }
}
document.getElementById('purchaseBudgetSource')?.addEventListener('change',()=>updateInvestmentBudgetHint389('purchase'));
document.getElementById('cashflowBudgetSource')?.addEventListener('change',()=>updateInvestmentBudgetHint389('cashflow'));

function investmentProfitExpenseRows389(investmentId){
  const value=investmentProfitBudgetValue389(investmentId);
  const card=(state.purchases||[])
    .filter(row=>(row.budgetSource||'personal')===value)
    .map(row=>({kind:'purchase',id:row.id,date:row.date,amount:Number(row.totalAmount||0)}));
  const account=(state.cashflows||[])
    .filter(row=>row.type==='expense'&&(row.budgetSource||'personal')===value)
    .map(row=>({kind:'cashflow',id:row.id,date:row.date,amount:Number(row.amount||0)}));
  return [...card,...account];
}
function investmentProfitExpenseTotal389(investmentId){
  return investmentProfitExpenseRows389(investmentId)
    .reduce((sum,row)=>sum+Number(row.amount||0),0);
}
function investmentDisplayProfit389(item){
  if(!investmentHasValuation388(item))return 0;
  return investmentProfitValue354(item)-investmentProfitExpenseTotal389(item.id);
}
function investmentProfitText389(value){
  if(value===0)return '0원';
  return `${value>0?'+':'-'}${won(Math.abs(value))}`;
}

// 투자수익 예산 구분은 목적자금과 분리합니다.
const spendingBudgetInfoBefore389=spendingBudgetInfo278;
spendingBudgetInfo278=function(row){
  const raw=row?.raw||{};
  const source=raw.budgetSource||row?.budgetSource||raw.purposeFundId||'personal';
  if(isInvestmentProfitBudget389(source)){
    return {
      id:source,
      investmentId:investmentProfitBudgetId389(source),
      label:investmentProfitBudgetLabel389(source),
      type:'investment'
    };
  }
  return spendingBudgetInfoBefore389(row);
};

isPurposeBudgetSource350=function(value){
  return Boolean(value&&value!=='personal'&&purposeFundById(value));
};

paymentMethodGroups278=function(month){
  const map=new Map();
  allMonthlySpendingRows275(month).forEach(row=>{
    const key=`${row.kind}:${row.sourceId||row.sourceName||'unknown'}`;
    if(!map.has(key))map.set(key,{
      kind:row.kind,sourceId:row.sourceId||'',sourceName:row.sourceName||((row.kind==='card')?'카드':'통장'),
      sourceColor:row.sourceColor,rows:[],amount:0,personal:0,purpose:0,investment:0
    });
    const group=map.get(key);
    const budget=spendingBudgetInfo278(row);
    group.rows.push(row);
    group.amount+=Number(row.amount||0);
    group[budget.type]=(Number(group[budget.type]||0)+Number(row.amount||0));
  });
  return [...map.values()].sort((a,b)=>{
    if(a.kind!==b.kind)return a.kind==='card'?-1:1;
    return String(a.sourceName).localeCompare(String(b.sourceName),'ko');
  });
};

showMonthlySpendingGroups278=function(month='',open=true){
  const m=month||document.getElementById('mainMonth')?.value||currentMonth();
  const groups=paymentMethodGroups278(m);
  const body=document.getElementById('monthlyDetailBody');
  const summary=document.getElementById('monthlyDetailSummary');
  const title=document.getElementById('monthlyDetailTitle');
  if(!body||!summary||!title)return;
  const total=groups.reduce((s,g)=>s+g.amount,0);
  const cardTotal=groups.filter(g=>g.kind==='card').reduce((s,g)=>s+g.amount,0);
  const accountTotal=groups.filter(g=>g.kind==='account').reduce((s,g)=>s+g.amount,0);
  title.textContent=`${Number(m.slice(5,7))}월 소비 · 결제수단별`;
  summary.innerHTML=`소비 합계 <b>${won(total)}</b> · 카드 <b>${won(cardTotal)}</b> · 통장 <b>${won(accountTotal)}</b> <button type="button" class="small-btn card-detail-back" onclick="closeDialog('monthlyDetailModal');openMonthlySpending275()">전체 소비 화면</button>`;
  body.innerHTML=groups.length?groups.map(g=>{
    const sourceBadge=`<span class="badge ${g.kind==='card'?'card':'transfer'}" style="border-left:4px solid ${safeColor(g.sourceColor,g.kind==='card'?'#6b7280':'#16855a')}">${g.kind==='card'?'카드':'통장'}</span>`;
    const budgetBits=[];
    if(g.personal)budgetBits.push(`내 예산 ${won(g.personal)}`);
    if(g.purpose)budgetBits.push(`목적자금 ${won(g.purpose)}`);
    if(g.investment)budgetBits.push(`투자수익 ${won(g.investment)}`);
    return `<button type="button" class="two-line-row detail-edit-row-277 payment-group-row-278" onclick='openMonthlySpendingSourceBreakdown278(${JSON.stringify(g.kind)},${JSON.stringify(g.sourceId)},${JSON.stringify(m)})'><div class="row-top"><span>${sourceBadge} ${esc(g.sourceName)}</span><span>${won(g.amount)}</span></div><div class="row-sub"><span>${g.rows.length}건${budgetBits.length?' · '+budgetBits.join(' · '):''}</span><span class="detail-edit-hint-277">내역 보기 ›</span></div></button>`;
  }).join(''):'<div class="empty">해당 월의 소비내역이 없습니다.</div>';
  if(open)openDialog('monthlyDetailModal');
};

openMonthlySpendingSourceBreakdown278=function(kind,sourceId,month){
  const rows=allMonthlySpendingRows275(month)
    .filter(row=>row.kind===kind&&String(row.sourceId||'')===String(sourceId||''));
  const sourceName=rows[0]?.sourceName||(kind==='card'?'카드':'통장');
  const body=document.getElementById('monthlyDetailBody');
  const summary=document.getElementById('monthlyDetailSummary');
  const title=document.getElementById('monthlyDetailTitle');
  if(!body||!summary||!title)return;
  const total=rows.reduce((s,row)=>s+Number(row.amount||0),0);
  const personal=rows.filter(row=>spendingBudgetInfo278(row).type==='personal').reduce((s,row)=>s+Number(row.amount||0),0);
  const purpose=rows.filter(row=>spendingBudgetInfo278(row).type==='purpose').reduce((s,row)=>s+Number(row.amount||0),0);
  const investment=rows.filter(row=>spendingBudgetInfo278(row).type==='investment').reduce((s,row)=>s+Number(row.amount||0),0);
  title.textContent=`${Number(month.slice(5,7))}월 ${sourceName} 소비내역`;
  summary.innerHTML=`합계 <b>${won(total)}</b> · ${rows.length}건 · 내 예산 <b>${won(personal)}</b> · 목적자금 <b>${won(purpose)}</b> · 투자수익 <b>${won(investment)}</b> <button type="button" class="small-btn card-detail-back" onclick='showMonthlySpendingGroups278(${JSON.stringify(month)},false)'>← 결제수단별 목록</button>`;
  body.innerHTML=rows.length?rows.sort((a,b)=>(b.date||'').localeCompare(a.date||'')).map(row=>{
    const budget=spendingBudgetInfo278(row);
    const meta=`${row.date} · ${categoryDisplay(row.major,row.sub,row.majorId)} · ${budget.label}${row.memo?' · '+row.memo:''}`;
    return detailActionRow277(row.title,row.amount,meta,row.kind==='card'?'purchase':'cashflow',row.id,`<span class="budget-source-badge-278 ${budget.type}">${esc(budget.label)}</span>`);
  }).join(''):'<div class="empty">세부내역이 없습니다.</div>';
};

function actualPurposeSpentMonth389(month){
  return (state.purchases||[])
    .filter(row=>(row.date||'').slice(0,7)===month&&purposeFundById(row.budgetSource||''))
    .reduce((sum,row)=>sum+Number(row.totalAmount||0),0)
    +(state.cashflows||[])
      .filter(row=>row.type==='expense'&&(row.date||'').slice(0,7)===month&&purposeFundById(row.budgetSource||''))
      .reduce((sum,row)=>sum+Number(row.amount||0),0);
}

const renderTopBefore389=renderTop;
renderTop=function(){
  renderTopBefore389();
  const month=document.getElementById('mainMonth')?.value||currentMonth();
  const summary=monthSummary(month);
  const personal=personalMonthExpense(month);
  const purpose=actualPurposeSpentMonth389(month);
  const sub=document.getElementById('statBudgetSub');
  if(sub){
    sub.innerHTML=`예산 기준 ${won(summary.budgetBase)} · 내 생활비 사용 ${won(personal)} · 목적자금 사용 ${won(purpose)} <button type="button" class="mini-link" onclick="setMonthlyBudget()">${summary.hasBudget?'기준 수정':'기준 설정'}</button>`;
  }
};

const renderBudgetBefore389=renderBudget;
renderBudget=function(){
  renderBudgetBefore389();
  const month=document.getElementById('mainMonth')?.value||currentMonth();
  const el=document.getElementById('budgetPurposeSpent');
  if(el)el.textContent=won(actualPurposeSpentMonth389(month));
};

const mainDateMetricsBefore389=mainDateMetrics361;
mainDateMetrics361=function(){
  const base=mainDateMetricsBefore389();
  if(!base)return base;
  const rows=allMonthlyRows310(base.month)
    .filter(row=>(row.date||'')<=base.exact&&row.flowType==='expense');
  const personalSpent=rows
    .filter(row=>(row.raw?.budgetSource||'personal')==='personal')
    .reduce((sum,row)=>sum+Number(row.amount||0),0);
  const purposeSpentTotal=rows
    .filter(row=>purposeFundById(row.raw?.budgetSource||''))
    .reduce((sum,row)=>sum+Number(row.amount||0),0);
  return {...base,personalSpent,purposeSpentTotal};
};

// 투자 현황의 현재 평가금액 요약을 제거하고, 건별 투자수익을 버튼 위에 표시합니다.
function hideInvestmentCurrentSummary389(){
  const current=document.getElementById('investmentCurrentValue353');
  const item=current?.closest('.summary-item');
  if(item)item.style.display='none';
}
function applyInvestmentProfitRows389(){
  const typeFilter=document.getElementById('investmentTypeFilter353')?.value||'';
  const statusFilter=document.getElementById('investmentStatusFilter353')?.value||'';
  const visible=(state.investments||[])
    .filter(item=>(!typeFilter||item.investmentType===typeFilter)&&(!statusFilter||item.status===statusFilter))
    .sort((a,b)=>(b.startDate||'').localeCompare(a.startDate||'')||String(a.name||'').localeCompare(String(b.name||''),'ko'));

  document.querySelectorAll('#investmentList353 .investment-row-353').forEach((row,index)=>{
    const item=visible[index];
    if(!item)return;

    const total=investmentPrincipalTotal354(item);
    const expense=investmentExpenseTotal388(item.id);
    const recovered=investmentRecoveredTotal354(item);
    const remaining=investmentRemainingPrincipal388(item);
    const profitUse=investmentProfitExpenseTotal389(item.id);
    const hasValuation=investmentHasValuation388(item);
    const displayProfit=investmentDisplayProfit389(item);

    const detail=row.querySelector('.investment-detail-353');
    if(detail){
      detail.innerHTML=
        `총 투자액 ${won(total)} · 투자지출 ${won(expense)} · 총 회수 ${won(recovered)} · 현재 투자금 <b>${won(remaining)}</b>`+
        `${hasValuation?` · 현재 평가 ${won(item.currentValue)}`:''}`+
        `${profitUse?` · <span class="investment-profit-use-389">투자수익 사용 ${won(profitUse)}</span>`:''}`+
        `${item.currentValueDate&&hasValuation?`<br>현재 평가금액 기준일 ${esc(item.currentValueDate)}`:''}`+
        `${item.startDate?`<br>시작일 ${esc(item.startDate)}`:''}`;
    }

    const actions=row.querySelector('.row-sub>span:last-child');
    if(!actions)return;
    actions.classList.add('investment-row-actions-389');

    let buttonLine=actions.querySelector('.investment-row-buttons-389');
    if(!buttonLine){
      buttonLine=document.createElement('span');
      buttonLine.className='investment-row-buttons-389';
      Array.from(actions.children)
        .filter(child=>child.tagName==='BUTTON')
        .forEach(button=>buttonLine.appendChild(button));
      actions.appendChild(buttonLine);
    }

    let profitLine=actions.querySelector('.investment-row-profit-389');
    if(!profitLine){
      profitLine=document.createElement('span');
      profitLine.className='investment-row-profit-389';
      actions.insertBefore(profitLine,buttonLine);
    }
    profitLine.className=`investment-row-profit-389 ${displayProfit>0?'positive':displayProfit<0?'negative':'zero'}`;
    profitLine.innerHTML=`투자수익 <b>${investmentProfitText389(displayProfit)}</b>`;
    profitLine.title=hasValuation
      ?`현재 평가금액 기준 수익에서 투자수익 사용액 ${won(profitUse)}을 차감한 금액입니다.`
      :'현재 평가금액을 입력하지 않아 투자수익을 0원으로 표시합니다.';
  });
}

const renderInvestmentsBefore389=renderInvestments353;
renderInvestments353=function(){
  renderInvestmentsBefore389();
  hideInvestmentCurrentSummary389();
  applyInvestmentProfitRows389();
};

const deleteInvestmentBefore389=deleteInvestment353;
deleteInvestment353=function(id){
  const source=investmentProfitBudgetValue389(id);
  const linked=(state.purchases||[]).filter(row=>(row.budgetSource||'')===source).length+
    (state.cashflows||[]).filter(row=>(row.budgetSource||'')===source).length;
  if(linked){
    alert(`이 투자수익으로 등록한 지출 ${linked}건이 있어 투자를 삭제할 수 없습니다. 해당 지출의 예산 구분을 먼저 변경하거나 삭제해주세요.`);
    return;
  }
  return deleteInvestmentBefore389(id);
};

// CSV에서도 투자수익 예산 구분을 정확히 표시합니다.

ensureTransactionRegisterModal389();
ensureAccountTopQuickBar379();
renderAll();
;

/* ---- [54] v390-expense-method-script ---- */
// ===== 39차: 거래등록 > 지출에서 카드/통장/대신결제 선택 =====
function ensureExpenseMethodModal390(){
  let dialog=document.getElementById('expenseMethodModal390');
  if(dialog)return dialog;
  dialog=document.createElement('dialog');
  dialog.id='expenseMethodModal390';
  dialog.innerHTML=`
    <div class="modal">
      <div class="modal-head">
        <h2>지출수단 선택</h2>
        <button type="button" class="icon-btn" onclick="closeDialog('expenseMethodModal390')" aria-label="닫기">×</button>
      </div>
      <div class="expense-method-grid-390">
        <button type="button" class="primary-btn" onclick="openExpenseMethod390('card')">카드 지출</button>
        <button type="button" class="ghost-btn" onclick="openExpenseMethod390('account')">통장·현금 지출</button>
        <button type="button" class="ghost-btn" onclick="openExpenseMethod390('reimbursable')">카드 대신 결제</button>
      </div>
      <div class="expense-method-note-390">카드 지출은 등록된 카드를 선택하고, 통장·현금 지출은 등록된 통장 또는 현금계좌를 선택합니다.</div>
    </div>`;
  document.body.appendChild(dialog);
  return dialog;
}
function openExpenseMethodModal390(){
  ensureExpenseMethodModal390();
  openDialog('expenseMethodModal390');
}
function openExpenseMethod390(method){
  closeDialog('expenseMethodModal390');
  setTimeout(()=>{
    if(method==='card'){
      openPurchaseModal();
      return;
    }
    if(method==='reimbursable'){
      openReimbursablePurchase367();
      return;
    }
    openCashflowModal('expense');
  },0);
}
openTransactionType389=function(type){
  closeDialog('transactionRegisterModal389');
  if(type==='expense'){
    setTimeout(()=>openExpenseMethodModal390(),0);
    return;
  }
  setTimeout(()=>openCashflowModal(type),0);
};
ensureExpenseMethodModal390();
;

/* ---- [55] v391-budget-balance-preview-script ---- */
// ===== 39.1차: 예산 구분을 선택하면 현재 잔액과 입력 반영 후 잔액 표시 =====
function ensureBudgetBalancePreview391(kind){
  const select=document.getElementById(
    kind==='purchase'?'purchaseBudgetSource':'cashflowBudgetSource'
  );
  const parent=select?.parentElement;
  if(!parent)return null;

  const id=kind==='purchase'
    ?'purchaseBudgetBalancePreview391'
    :'cashflowBudgetBalancePreview391';

  let preview=document.getElementById(id);
  if(!preview){
    preview=document.createElement('div');
    preview.id=id;
    preview.className='budget-balance-preview-391';
    if(kind==='purchase'){
      preview.classList.add('purchase-budget-preview-4773','full');
      const fields=document.getElementById('purchaseReimbursementFields367');
      const grid=select.closest('.form-grid');
      if(fields?.parentElement===grid)fields.insertAdjacentElement('afterend',preview);
      else grid?.appendChild(preview);
    }else{
      parent.appendChild(preview);
    }
  }
  return preview;
}

function budgetPreviewOldRow391(kind){
  if(kind==='purchase'){
    const id=document.getElementById('purchaseId')?.value||'';
    const row=id?purchaseById(id):null;
    if(!row)return null;
    const source=row.budgetSource||'personal';
    return {
      source,
      month:(row.date||'').slice(0,7),
      amount:isInvestmentProfitBudget389(source)
        ?Number(row.totalAmount||0)
        :cardBudgetSpend368(row)
    };
  }

  const id=document.getElementById('cashflowId')?.value||'';
  const row=id?(state.cashflows||[]).find(item=>item.id===id):null;
  if(!row||row.type!=='expense')return null;
  return {
    source:row.budgetSource||'personal',
    month:(row.date||'').slice(0,7),
    amount:Number(row.amount||0)
  };
}

function enteredBudgetDeduction391(kind,source){
  if(kind==='cashflow'){
    return Math.max(
      0,
      parseMoney(document.getElementById('cashflowAmount')?.value||0)
    );
  }

  const total=Math.max(
    0,
    parseMoney(document.getElementById('purchaseAmount')?.value||0)
  );

  // 투자수익은 현재 투자수익 차감 계산 방식에 맞춰 카드 총 사용금액을 반영합니다.
  if(isInvestmentProfitBudget389(source))return total;

  const enabled=Boolean(
    document.getElementById('purchaseReimbursementEnabled367')?.checked
  );
  const reimbursement=enabled
    ?Math.max(
        0,
        parseMoney(
          document.getElementById('purchaseReimbursementAmount367')?.value||0
        )
      )
    :0;

  return Math.max(0,total-Math.min(total,reimbursement));
}

function signedBudgetWon391(value){
  const number=Number(value||0);
  return `${number<0?'-':''}${won(Math.abs(number))}`;
}

function budgetBalanceData391(kind){
  const select=document.getElementById(
    kind==='purchase'?'purchaseBudgetSource':'cashflowBudgetSource'
  );
  if(!select)return null;

  const source=select.value||'personal';
  const date=document.getElementById(
    kind==='purchase'?'purchaseDate':'cashflowDate'
  )?.value||today();
  const month=(date||today()).slice(0,7);
  const entered=enteredBudgetDeduction391(kind,source);
  const old=budgetPreviewOldRow391(kind);

  let title='';
  let current=0;

  if(source==='personal'){
    title='내 생활비 예산';
    current=Number(monthSummary(month)?.remainingBudget||0);

    // 수정 중인 기존 거래를 먼저 되돌린 뒤 새 입력금액을 적용합니다.
    if(
      old&&
      old.source==='personal'&&
      old.month===month
    ){
      current+=Number(old.amount||0);
    }
  }else if(isInvestmentProfitBudget389(source)){
    const investmentId=investmentProfitBudgetId389(source);
    const item=(state.investments||[]).find(
      investment=>investment.id===investmentId
    );
    title=item?`투자수익 · ${item.name}`:'투자수익';
    current=item?Number(investmentDisplayProfit389(item)||0):0;

    if(old&&old.source===source){
      current+=Number(old.amount||0);
    }
  }else{
    const fund=purposeFundById(source);
    title=fund?`목적자금 · ${fund.name}`:'목적자금';
    current=fund?Number(purposeAvailable(fund,month)||0):0;

    if(
      old&&
      old.source===source&&
      old.month===month
    ){
      current+=Number(old.amount||0);
    }
  }

  return {
    title,
    current,
    entered,
    after:current-entered,
    month,
    type:source==='personal'
      ?'personal'
      :isInvestmentProfitBudget389(source)
        ?'investment'
        :'purpose'
  };
}

function updateBudgetBalancePreview391(kind){
  const preview=ensureBudgetBalancePreview391(kind);
  const data=budgetBalanceData391(kind);
  if(!preview||!data)return;

  const currentLabel=data.type==='investment'
    ?'현재 투자수익'
    :'현재 남은 금액';
  const afterLabel=data.type==='investment'
    ?'지출 반영 후 투자수익'
    :'지출 반영 후 남은 금액';

  preview.innerHTML=`
    <span class="budget-preview-title-391">${esc(data.title)} · ${esc(data.month)}</span>
    <span class="budget-preview-values-391">
      <span>${currentLabel} <b>${signedBudgetWon391(data.current)}</b></span>
      <span class="budget-preview-arrow-391">→</span>
      <span class="budget-preview-after-391 ${data.after<0?'negative':'positive'}">
        ${afterLabel} <b>${signedBudgetWon391(data.after)}</b>
      </span>
      ${data.entered>0?`<span>· 이번 차감 ${won(data.entered)}</span>`:''}
    </span>`;
}

function updateAllBudgetBalancePreviews391(){
  updateBudgetBalancePreview391('purchase');
  updateBudgetBalancePreview391('cashflow');
}

// 선택지 재구성 뒤에도 바로 금액을 표시합니다.
const fillPurchaseBudgetSourcesBefore391=fillPurchaseBudgetSources;
fillPurchaseBudgetSources=function(selected='personal'){
  const result=fillPurchaseBudgetSourcesBefore391(selected);
  requestAnimationFrame(()=>updateBudgetBalancePreview391('purchase'));
  return result;
};

const fillCashflowBudgetSourcesBefore391=fillCashflowBudgetSources282;
fillCashflowBudgetSources282=function(selected='personal'){
  const result=fillCashflowBudgetSourcesBefore391(selected);
  requestAnimationFrame(()=>updateBudgetBalancePreview391('cashflow'));
  return result;
};

// 신규 입력과 수정창을 열었을 때 기존 거래를 중복 차감하지 않도록 다시 계산합니다.
const openPurchaseModalBefore391=openPurchaseModal;
openPurchaseModal=function(...args){
  const result=openPurchaseModalBefore391(...args);
  setTimeout(()=>updateBudgetBalancePreview391('purchase'),0);
  return result;
};

const editPurchaseBefore391=editPurchase;
editPurchase=function(id){
  const result=editPurchaseBefore391(id);
  setTimeout(()=>updateBudgetBalancePreview391('purchase'),0);
  return result;
};

const openCashflowModalBefore391=openCashflowModal;
openCashflowModal=function(...args){
  const result=openCashflowModalBefore391(...args);
  setTimeout(()=>updateBudgetBalancePreview391('cashflow'),0);
  return result;
};

const editCashflowBefore391=editCashflow;
editCashflow=function(id){
  const result=editCashflowBefore391(id);
  setTimeout(()=>updateBudgetBalancePreview391('cashflow'),0);
  return result;
};

// 금액·날짜·예산 구분·대신 결제 금액이 바뀔 때 즉시 차감 후 금액을 갱신합니다.
document.addEventListener('input',event=>{
  const id=event.target?.id||'';
  if([
    'purchaseAmount',
    'purchaseReimbursementAmount367'
  ].includes(id)){
    updateBudgetBalancePreview391('purchase');
  }
  if(id==='cashflowAmount'){
    updateBudgetBalancePreview391('cashflow');
  }
});

document.addEventListener('change',event=>{
  const id=event.target?.id||'';
  if([
    'purchaseBudgetSource',
    'purchaseDate',
    'purchaseReimbursementEnabled367'
  ].includes(id)){
    updateBudgetBalancePreview391('purchase');
  }
  if([
    'cashflowBudgetSource',
    'cashflowDate',
    'cashflowType'
  ].includes(id)){
    updateBudgetBalancePreview391('cashflow');
  }
});

ensureBudgetBalancePreview391('purchase');
ensureBudgetBalancePreview391('cashflow');
updateAllBudgetBalancePreviews391();
;

/* ---- [56] v392-investment-expense-collapse-script ---- */
// ===== 39.2차: 투자지출 내역이 보이도록 하고 접기·펴기 중복 실행 방지 =====
const INVESTMENT_EXPENSE_COLLAPSE_KEY392='section:investments:2:투자 지출 내역';

function investmentExpenseRowsCount392(){
  return Array.isArray(state?.investmentExpenses)
    ?state.investmentExpenses.length
    :0;
}

function initializeInvestmentExpenseCollapse392(){
  ensureInvestmentExpenseUI388();
  const section=document.getElementById('investmentExpenseSection388');
  if(!section)return;
  section.dataset.collapseKey320=INVESTMENT_EXPENSE_COLLAPSE_KEY392;
  section.dataset.collapseTitle320='투자 지출 내역';
  applyCollapsed320(section,storedCollapsed320(section,loadCollapseState320()));
}

function expandInvestmentExpenseSection392(){
  const section=document.getElementById('investmentExpenseSection388');
  if(!section)return;
  if(typeof applyCollapsed320==='function'){
    applyCollapsed320(section,false,{save:true});
  }else{
    section.classList.remove('collapsed-320');
    const button=section.querySelector(':scope > .section-head > .collapse-toggle-320');
    if(button){
      button.textContent='−';
      button.setAttribute('aria-expanded','true');
      button.title='접기';
    }
  }
  section.scrollIntoView({behavior:'smooth',block:'nearest'});
}

// 기존 버튼에 수동 이벤트와 공통 이벤트가 동시에 걸려 두 번 토글되던 문제를 막습니다.
// 캡처 단계에서 한 번만 처리하므로 투자 탭뿐 아니라 전체 접기·펴기 버튼도 안정적으로 작동합니다.
if(!window.__collapseCaptureReady392){
  document.addEventListener('click',event=>{
    const button=event.target?.closest?.('.collapse-toggle-320');
    if(!button)return;

    const box=button.closest('.collapsible-320[data-collapse-key320]');
    if(!box)return;

    event.preventDefault();
    event.stopImmediatePropagation();

    if(typeof applyCollapsed320==='function'){
      applyCollapsed320(
        box,
        !box.classList.contains('collapsed-320'),
        {save:true}
      );
    }else{
      const collapsed=!box.classList.contains('collapsed-320');
      box.classList.toggle('collapsed-320',collapsed);
      button.textContent=collapsed?'+':'−';
      button.setAttribute('aria-expanded',String(!collapsed));
    }
  },true);
  window.__collapseCaptureReady392=true;
}

// 목록 렌더링 시 투자지출 목록을 반드시 다시 그리고 접기 상태를 정상화합니다.
const renderInvestmentExpensesBefore392=renderInvestmentExpenses388;
renderInvestmentExpenses388=function(){
  const result=renderInvestmentExpensesBefore392();
  initializeInvestmentExpenseCollapse392();

  const list=document.getElementById('investmentExpenseList388');
  const rows=(state.investmentExpenses||[])
    .slice()
    .sort((a,b)=>(b.date||'').localeCompare(a.date||''));

  // 이전 렌더 함수가 실행 중단되더라도 실제 데이터가 있으면 화면에 직접 복원합니다.
  if(list&&rows.length&&list.querySelector('.empty')){
    list.innerHTML=rows.map(row=>{
      const investment=(state.investments||[])
        .find(item=>item.id===row.investmentId);
      return `<div class="two-line-row">
        <div class="row-top">
          <span><b>${esc(investment?.name||'삭제된 투자')}</b> · ${esc(row.description||'투자지출')}</span>
          <span class="negative">-${won(row.amount)}</span>
        </div>
        <div class="row-sub">
          <span>
            ${esc(row.date||'')} ·
            <span class="investment-expense-source-388">${esc(investmentExpensePaymentLabel388(row))}</span>
            ${row.memo?`<span class="investment-expense-linked-388">${esc(row.memo)}</span>`:''}
          </span>
          <span>
            <button type="button" class="small-btn" onclick="openInvestmentExpense388('${row.investmentId}','${row.id}')">수정</button>
            <button type="button" class="small-btn danger" onclick="deleteInvestmentExpense388('${row.id}')">삭제</button>
          </span>
        </div>
      </div>`;
    }).join('');
  }

  return result;
};

// 새 투자지출 저장 후에는 목록을 다시 그린 뒤 자동으로 펼쳐서 방금 저장한 내역을 확인합니다.
const saveInvestmentExpenseBefore392=saveInvestmentExpense388;
saveInvestmentExpense388=function(event){
  const before=investmentExpenseRowsCount392();
  const result=saveInvestmentExpenseBefore392(event);

  setTimeout(()=>{
    renderInvestmentExpenses388();
    const after=investmentExpenseRowsCount392();
    if(after>0&&after>=before){
      expandInvestmentExpenseSection392();
    }
  },0);

  return result;
};

// 삭제 후에도 목록과 합계를 즉시 다시 표시합니다.
const deleteInvestmentExpenseBefore392=deleteInvestmentExpense388;
deleteInvestmentExpense388=function(id){
  const before=investmentExpenseRowsCount392();
  const result=deleteInvestmentExpenseBefore392(id);

  setTimeout(()=>{
    renderInvestmentExpenses388();
    const after=investmentExpenseRowsCount392();
    if(after>0&&after<before){
      expandInvestmentExpenseSection392();
    }
  },0);

  return result;
};

initializeInvestmentExpenseCollapse392();
renderInvestmentExpenses388();
;

/* ---- [57] v393-investment-profit-layout-script ---- */
// ===== 39.3차: 통장입금에서 입력한 수익을 평가금액 없이도 확정수익으로 반영 =====

// 이전 버전은 현재 평가금액이 없으면 투자수익을 무조건 0원으로 표시했습니다.
// 이제 통장 입금에서 입력한 수익·손실은 확정손익으로 항상 반영하고,
// 현재 평가금액이 있을 때만 평가손익을 추가합니다.
investmentDisplayProfit389=function(item){
  if(!item)return 0;

  const realized=Number(investmentRealizedProfit388(item)||0);
  const valuation=investmentValuationProfit388(item);
  const used=Number(investmentProfitExpenseTotal389(item.id)||0);

  return realized+(valuation===null?0:Number(valuation||0))-used;
};

// 투자 종류와 투자 거래처를 한 줄에 나란히 배치합니다.
function ensureInvestmentSelectionRow393(){
  const typeWrap=document.getElementById('cashflowInvestmentTypeWrap354');
  const investmentWrap=document.getElementById('cashflowInvestmentWrap354');
  if(!typeWrap||!investmentWrap)return null;

  let row=document.getElementById('investmentSelectionRow393');
  if(!row){
    row=document.createElement('div');
    row.id='investmentSelectionRow393';
    row.className='investment-selection-row-393';
    typeWrap.parentNode.insertBefore(row,typeWrap);
    row.appendChild(typeWrap);
    row.appendChild(investmentWrap);
  }
  return row;
}

function updateInvestmentSelectionRow393(){
  const row=ensureInvestmentSelectionRow393();
  const typeWrap=document.getElementById('cashflowInvestmentTypeWrap354');
  const investmentWrap=document.getElementById('cashflowInvestmentWrap354');
  if(!row||!typeWrap||!investmentWrap)return;

  const visible=
    typeWrap.style.display!=='none'||
    investmentWrap.style.display!=='none';

  row.style.display=visible?'grid':'none';
}

// 기존 투자 입출금 UI 실행 후 가로배치 묶음의 표시 상태를 동기화합니다.
const updateCashflowMovementUIBefore393=updateCashflowMovementUI354;
updateCashflowMovementUI354=function(){
  const result=updateCashflowMovementUIBefore393();
  updateInvestmentSelectionRow393();
  return result;
};

// 투자 목록의 수익 안내문도 실제 계산 기준에 맞게 수정합니다.
function refreshInvestmentProfitTooltip393(){
  const typeFilter=document.getElementById('investmentTypeFilter353')?.value||'';
  const statusFilter=document.getElementById('investmentStatusFilter353')?.value||'';
  const visible=(state.investments||[])
    .filter(item=>
      (!typeFilter||item.investmentType===typeFilter)&&
      (!statusFilter||item.status===statusFilter)
    )
    .sort((a,b)=>
      (b.startDate||'').localeCompare(a.startDate||'')||
      String(a.name||'').localeCompare(String(b.name||''),'ko')
    );

  document.querySelectorAll('#investmentList353 .investment-row-353')
    .forEach((row,index)=>{
      const item=visible[index];
      const line=row.querySelector('.investment-row-profit-389');
      if(!item||!line)return;

      const realized=Number(investmentRealizedProfit388(item)||0);
      const valuation=investmentValuationProfit388(item);
      const used=Number(investmentProfitExpenseTotal389(item.id)||0);
      const total=investmentDisplayProfit389(item);

      line.className=
        `investment-row-profit-389 ${
          total>0?'positive':total<0?'negative':'zero'
        }`;
      line.innerHTML=`투자수익 <b>${investmentProfitText389(total)}</b>`;

      line.title=valuation===null
        ?`통장 입금에서 입력한 확정손익 ${
            realized>=0?'+':'-'
          }${won(Math.abs(realized))}에서 투자수익 사용액 ${won(used)}을 차감한 금액입니다.`
        :`확정손익 ${
            realized>=0?'+':'-'
          }${won(Math.abs(realized))} + 평가손익 ${
            valuation>=0?'+':'-'
          }${won(Math.abs(valuation))} − 투자수익 사용 ${won(used)}입니다.`;

      let note=row.querySelector('.investment-realized-note-393');
      if(!note){
        note=document.createElement('span');
        note.className='investment-realized-note-393';
        line.insertAdjacentElement('afterend',note);
      }

      note.textContent=valuation===null
        ?`확정손익 ${realized>=0?'+':'-'}${won(Math.abs(realized))}`
        :`확정손익 ${realized>=0?'+':'-'}${won(Math.abs(realized))} · 평가손익 ${valuation>=0?'+':'-'}${won(Math.abs(valuation))}`;
    });
}

// 투자 목록 렌더링 후 수익 표시를 다시 계산합니다.
const renderInvestmentsBefore393=renderInvestments353;
renderInvestments353=function(){
  const result=renderInvestmentsBefore393();
  refreshInvestmentProfitTooltip393();
  return result;
};

// 통장 입금 저장 직후에도 투자수익이 즉시 보이도록 투자 목록을 다시 렌더링합니다.
document.getElementById('cashflowForm')?.addEventListener('submit',()=>{
  const type=document.getElementById('cashflowType')?.value;
  const counterparty=document.getElementById('cashflowCounterpartyType354')?.value;

  if(type==='deposit'&&counterparty==='investment'){
    setTimeout(()=>{
      renderInvestments353();
      renderInvestmentExpenses388();
    },0);
  }
});

ensureInvestmentSelectionRow393();
updateInvestmentSelectionRow393();
renderInvestments353();
;

/* ---- [58] v394-investment-history-linked-account-script ---- */
// ===== 39.4차: 투자 목록 클릭 거래내역 + 카카오 세이프박스형 연결계좌 =====

// ─────────────────────────────────────────────
// 1. 투자건 클릭 시 거래내역
// ─────────────────────────────────────────────
function ensureInvestmentHistoryModal394(){
  let dialog=document.getElementById('investmentHistoryModal394');
  if(dialog)return dialog;

  dialog=document.createElement('dialog');
  dialog.id='investmentHistoryModal394';
  dialog.innerHTML=`
    <div class="modal">
      <div class="modal-head">
        <h2 id="investmentHistoryTitle394">투자 거래내역</h2>
        <button type="button" class="icon-btn"
          onclick="closeDialog('investmentHistoryModal394')" aria-label="닫기">×</button>
      </div>
      <div class="investment-history-summary-394" id="investmentHistorySummary394"></div>
      <div class="table-wrap" id="investmentHistoryBody394"></div>
      <div class="form-actions">
        <button type="button" class="ghost-btn"
          onclick="closeDialog('investmentHistoryModal394')">닫기</button>
      </div>
    </div>`;
  document.body.appendChild(dialog);
  return dialog;
}

function investmentHistoryRows394(item){
  const rows=[];

  if(Number(item?.principal||0)>0){
    rows.push({
      date:item.startDate||'',
      kind:'직접 입력',
      title:'등록 투자원금',
      detail:'투자 등록 화면에서 입력한 기본 투자원금',
      amount:-Number(item.principal||0),
      editKind:'investment',
      id:item.id
    });
  }

  if(Number(item?.recoveredAmount||0)>0){
    rows.push({
      date:item.startDate||'',
      kind:'직접 입력',
      title:'등록 회수금',
      detail:'투자 등록 화면에서 직접 입력한 회수금',
      amount:Number(item.recoveredAmount||0),
      editKind:'investment',
      id:item.id
    });
  }

  linkedInvestmentFlows354(item.id).forEach(flow=>{
    const account=accountById(flow.accountId);
    if(flow.type==='withdrawal'){
      rows.push({
        date:flow.date||'',
        kind:'투자금 출금',
        title:flow.description||'투자금 출금',
        detail:`${account?.name||'통장'}${flow.memo?` · ${flow.memo}`:''}`,
        amount:-Number(flow.amount||0),
        editKind:'cashflow',
        id:flow.id
      });
    }else if(flow.type==='deposit'){
      const principal=Number(flow.investmentPrincipalReturn||0);
      const profit=Number(flow.investmentProfit||0);
      const loss=Number(flow.investmentLoss||0);
      rows.push({
        date:flow.date||'',
        kind:'투자금 회수',
        title:flow.description||'투자금 회수',
        detail:
          `${account?.name||'통장'} · 회수 원금 ${won(principal)} · `+
          `수익 ${won(profit)} · 손실 ${won(loss)}`+
          `${flow.memo?` · ${flow.memo}`:''}`,
        amount:Number(flow.amount||0),
        editKind:'cashflow',
        id:flow.id
      });
    }
  });

  (state.investmentExpenses||[])
    .filter(row=>row.investmentId===item.id)
    .forEach(row=>{
      rows.push({
        date:row.date||'',
        kind:'투자지출',
        title:row.description||'투자지출',
        detail:
          `${investmentExpensePaymentLabel388(row)}`+
          `${row.memo?` · ${row.memo}`:''}`,
        amount:-Number(row.amount||0),
        editKind:'investmentExpense',
        id:row.id
      });
    });

  const profitSource=investmentProfitBudgetValue389(item.id);

  (state.purchases||[])
    .filter(row=>
      (row.budgetSource||'personal')===profitSource&&
      !row.investmentExpenseId388
    )
    .forEach(row=>{
      const card=cardById(row.cardId);
      rows.push({
        date:row.date||'',
        kind:'수익 사용',
        title:row.merchant||'카드 지출',
        detail:
          `카드 · ${card?.name||'미지정'}`+
          `${row.memo?` · ${row.memo}`:''}`,
        amount:-Number(row.totalAmount||0),
        editKind:'purchase',
        id:row.id
      });
    });

  (state.cashflows||[])
    .filter(row=>
      row.type==='expense'&&
      (row.budgetSource||'personal')===profitSource&&
      !row.investmentExpenseId388
    )
    .forEach(row=>{
      const account=accountById(row.accountId);
      rows.push({
        date:row.date||'',
        kind:'수익 사용',
        title:row.description||'통장 지출',
        detail:
          `통장 · ${account?.name||'미지정'}`+
          `${row.memo?` · ${row.memo}`:''}`,
        amount:-Number(row.amount||0),
        editKind:'cashflow',
        id:row.id
      });
    });

  return rows.sort((a,b)=>
    String(b.date||'').localeCompare(String(a.date||''))||
    String(b.id||'').localeCompare(String(a.id||''))
  );
}

function investmentHistoryBadgeClass394(kind){
  if(kind==='투자금 회수')return 'income';
  if(kind==='투자금 출금')return 'transfer';
  if(kind==='직접 입력')return 'fixed';
  return 'expense';
}

function editInvestmentHistoryRow394(investmentId,kind,id){
  closeDialog('investmentHistoryModal394');
  if(kind==='investment')return openInvestmentModal353(id);
  if(kind==='cashflow')return editCashflow(id);
  if(kind==='purchase')return editPurchase(id);
  if(kind==='investmentExpense'){
    return openInvestmentExpense388(investmentId,id);
  }
}

function deleteInvestmentHistoryRow394(investmentId,kind,id){
  if(kind==='cashflow')deleteCashflow(id);
  if(kind==='purchase')deletePurchase(id);
  if(kind==='investmentExpense')deleteInvestmentExpense388(id);

  setTimeout(()=>{
    if(state.investments?.some(item=>item.id===investmentId)){
      openInvestmentHistory394(investmentId,false);
    }else{
      closeDialog('investmentHistoryModal394');
    }
  },0);
}

function openInvestmentHistory394(investmentId,open=true){
  ensureInvestmentHistoryModal394();

  const item=(state.investments||[])
    .find(investment=>investment.id===investmentId);
  if(!item)return;

  const rows=investmentHistoryRows394(item);
  const total=investmentPrincipalTotal354(item);
  const recovered=investmentRecoveredTotal354(item);
  const remaining=investmentRemainingPrincipal388(item);
  const profit=investmentDisplayProfit389(item);

  document.getElementById('investmentHistoryTitle394').textContent=
    `${item.name} 거래내역`;

  document.getElementById('investmentHistorySummary394').innerHTML=`
    <span class="investment-summary-chip-353">총 투자액 <b>${won(total)}</b></span>
    <span class="investment-summary-chip-353">총 회수 <b>${won(recovered)}</b></span>
    <span class="investment-summary-chip-353">현재 투자금 <b>${won(remaining)}</b></span>
    <span class="investment-summary-chip-353">투자수익 <b>${investmentProfitText389(profit)}</b></span>`;

  const body=document.getElementById('investmentHistoryBody394');
  body.innerHTML=rows.length
    ?rows.map(row=>{
      const canDelete=row.editKind!=='investment';
      return `<div class="investment-history-row-394">
        <span class="investment-history-date-394">${esc(row.date||'-')}</span>
        <span class="investment-history-kind-394">
          <span class="badge ${investmentHistoryBadgeClass394(row.kind)}">${esc(row.kind)}</span>
        </span>
        <span class="investment-history-detail-394">
          <b>${esc(row.title)}</b>
          <small>${esc(row.detail||'')}</small>
        </span>
        <span class="investment-history-amount-394 ${row.amount>=0?'positive':'negative'}">
          ${row.amount>=0?'+':'-'}${won(Math.abs(row.amount))}
        </span>
        <span class="investment-history-actions-394">
          <button type="button" class="small-btn"
            onclick="editInvestmentHistoryRow394('${item.id}','${row.editKind}','${row.id}')">수정</button>
          ${canDelete?`<button type="button" class="small-btn danger"
            onclick="deleteInvestmentHistoryRow394('${item.id}','${row.editKind}','${row.id}')">삭제</button>`:''}
        </span>
      </div>`;
    }).join('')
    :'<div class="empty">연결된 투자 거래내역이 없습니다.</div>';

  if(open)openDialog('investmentHistoryModal394');
}

function bindInvestmentRows394(){
  const typeFilter=document.getElementById('investmentTypeFilter353')?.value||'';
  const statusFilter=document.getElementById('investmentStatusFilter353')?.value||'';

  const visible=(state.investments||[])
    .filter(item=>
      (!typeFilter||item.investmentType===typeFilter)&&
      (!statusFilter||item.status===statusFilter)
    )
    .sort((a,b)=>
      (b.startDate||'').localeCompare(a.startDate||'')||
      String(a.name||'').localeCompare(String(b.name||''),'ko')
    );

  document.querySelectorAll('#investmentList353 .investment-row-353')
    .forEach((row,index)=>{
      const item=visible[index];
      if(!item)return;

      row.dataset.investmentId394=item.id;
      row.classList.add('investment-history-clickable-394');
      row.setAttribute('role','button');
      row.setAttribute('tabindex','0');
      row.title='투자 거래내역 보기';

      row.onclick=event=>{
        if(event.target.closest('button,a,input,select,textarea'))return;
        openInvestmentHistory394(item.id);
      };
      row.onkeydown=event=>{
        if(event.key==='Enter'||event.key===' '){
          if(event.target.closest('button,a,input,select,textarea'))return;
          event.preventDefault();
          openInvestmentHistory394(item.id);
        }
      };
    });
}

const renderInvestmentsBefore394=renderInvestments353;
renderInvestments353=function(){
  const result=renderInvestmentsBefore394();
  bindInvestmentRows394();
  return result;
};


// ─────────────────────────────────────────────
// 2. 대표 통장 아래에 연결계좌 표시
// ─────────────────────────────────────────────
function ensureLinkedAccountField394(){
  let wrap=document.getElementById('accountLinkedParentWrap394');
  if(wrap)return wrap;

  const memo=document.getElementById('accountMemo')?.parentElement;
  if(!memo)return null;

  wrap=document.createElement('div');
  wrap.id='accountLinkedParentWrap394';
  wrap.className='linked-account-field-394';
  wrap.innerHTML=`
    <label>연결계좌</label>
    <select id="accountLinkedParent394">
      <option value="">독립계좌로 사용</option>
    </select>
    <div class="hint">
      카카오뱅크 세이프박스처럼 대표 통장 아래에 묶어서 표시합니다.
      잔액과 거래내역은 각각 따로 관리됩니다.
    </div>`;
  memo.parentElement.insertBefore(wrap,memo);
  return wrap;
}

function linkedAccountChildren394(parentId){
  return (state.accounts||[])
    .filter(account=>account.linkedParentAccountId394===parentId);
}

function validLinkedParentOptions394(currentId=''){
  return (state.accounts||[])
    .filter(account=>
      account.id!==currentId&&
      account.accountType!=='cash'&&
      !account.linkedParentAccountId394
    )
    .sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ko'));
}

function fillLinkedAccountOptions394(currentId='',selected=''){
  ensureLinkedAccountField394();
  const select=document.getElementById('accountLinkedParent394');
  if(!select)return;

  select.innerHTML=
    '<option value="">독립계좌로 사용</option>'+
    validLinkedParentOptions394(currentId)
      .map(account=>`<option value="${esc(account.id)}">${esc(account.name)} · ${esc(account.bank||'통장')}</option>`)
      .join('');

  if(selected&&[...select.options].some(option=>option.value===selected)){
    select.value=selected;
  }else{
    select.value='';
  }
}

function accountDisplayOrder394(){
  const accounts=state.accounts||[];
  const ids=new Set(accounts.map(account=>account.id));
  const parents=accounts.filter(account=>
    !account.linkedParentAccountId394||
    !ids.has(account.linkedParentAccountId394)
  );

  const result=[];
  const used=new Set();

  parents.forEach(parent=>{
    result.push(parent);
    used.add(parent.id);

    linkedAccountChildren394(parent.id)
      .sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ko'))
      .forEach(child=>{
        result.push(child);
        used.add(child.id);
      });
  });

  accounts.forEach(account=>{
    if(!used.has(account.id))result.push(account);
  });

  return result;
}

accountCardHtml=function(account,manage=false){
  const month=document.getElementById('mainMonth')?.value||currentMonth();
  const projection=accountProjection279(account.id,month);
  const limitText=isOverdraftAccount280(account)
    ?` · 한도 ${overdraftLimit280(account)?won(overdraftLimit280(account)):'미설정'}`
    :'';
  const parent=accountById(account.linkedParentAccountId394||'');
  const linked=Boolean(parent);

  const actions=manage?`
    <div class="line-row-actions account-manage-actions-379">
      <button type="button" class="small-btn"
        onclick="event.stopPropagation();openAccountHistory364('${account.id}')">거래내역</button>
      <button type="button" class="small-btn"
        onclick="event.stopPropagation();editAccount('${account.id}')">수정</button>
      <button type="button" class="small-btn danger"
        onclick="event.stopPropagation();deleteAccount('${account.id}')">삭제</button>
    </div>`:'<div class="line-row-actions"></div>';

  return `
    <div class="line-row account-projection-click-279 account-no-quick-389
      ${linked?'linked-account-card-394':''}"
      style="--item-color:${safeColor(account.color)}"
      role="button" tabindex="0"
      onclick='openAccountBalanceProjection279(${JSON.stringify(account.id)},${JSON.stringify(month)})'
      onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click()}">
      <div class="line-row-title">
        <span class="color-dot" style="background:${safeColor(account.color)}"></span>
        ${esc(account.name)}
        ${linked
          ?`<span class="badge linked-account-badge-394">연결계좌</span>
             <span class="linked-account-parent-name-394">${esc(parent.name)} 연결</span>`
          :`<span class="badge card">${esc(account.accountType==='cash'?'현금계좌':account.bank||'통장')}</span>`
        }
      </div>
      <div class="line-row-value">${signedWon279(projection.current)}</div>
      <div class="line-row-meta">
        ${linked?`${esc(parent.name)} 아래 연결 · `:''}
        미반영 ${projection.pending.length}건 · 카드값 포함 · 반영 후
        ${signedWon279(projection.projected)}${limitText}
        ${account.memo?` · ${esc(account.memo)}`:''}
      </div>
      ${actions}
    </div>`;
};

const renderAccountsBefore394=renderAccounts;
renderAccounts=function(){
  const result=renderAccountsBefore394();

  const list=document.getElementById('accountCards');
  if(list){
    const total=activeAccounts4823()
      .reduce((sum,account)=>sum+accountBalance(account.id),0);

    const totalCard=`
      <div class="card-box entity-card total-card" style="--item-color:#303744">
        <div class="top">
          <strong class="entity-title"><span class="color-dot"></span>전체 통장 잔액</strong>
          <span class="badge card">합계</span>
        </div>
        <div class="money">${won(total)}</div>
        <div class="meta">사용 중인 통장 ${activeAccounts4823().length}개 · 연결계좌 ${activeAccounts4823().filter(a=>a.linkedParentAccountId394).length}개</div>
      </div>`;

    list.innerHTML=
      totalCard+
      (activeAccounts4823().length
        ?accountDisplayOrder394().filter(a=>a.archived4823!==true)
          .map(account=>accountCardHtml(account,true))
          .join('')
        :'<div class="empty">통장을 등록해주세요.</div>');
  }

  ensureAccountTopQuickBar379();
  return result;
};

function installLinkedAccountForm394(){
  ensureLinkedAccountField394();

  const oldForm=document.getElementById('accountForm');
  if(!oldForm||oldForm.dataset.linkedSubmit394==='1')return;

  const form=oldForm.cloneNode(true);
  form.dataset.linkedSubmit394='1';
  oldForm.replaceWith(form);

  form.querySelector('#accountType')
    ?.addEventListener('change',updateOverdraftInterestFields272);
  form.querySelector('#accountInitial')
    ?.addEventListener('input',updateOverdraftInterestFields272);

  form.addEventListener('submit',event=>{
    event.preventDefault();
    if(!form.reportValidity())return;

    const id=document.getElementById('accountId').value;
    const old=(state.accounts||[]).find(account=>account.id===id);
    const accountId=id||uid('acc');
    const name=document.getElementById('accountName').value.trim();
    const accountType=document.getElementById('accountType').value;
    const initialBalance=parseMoney(
      document.getElementById('accountInitial').value
    );
    const linkedParentAccountId394=
      document.getElementById('accountLinkedParent394')?.value||'';

    if(linkedParentAccountId394===accountId){
      alert('자기 자신을 연결계좌로 선택할 수 없습니다.');
      return;
    }

    if(
      linkedParentAccountId394&&
      linkedAccountChildren394(accountId).length
    ){
      alert('다른 연결계좌를 가진 대표 통장은 또 다른 통장 아래에 연결할 수 없습니다.');
      return;
    }

    const parent=accountById(linkedParentAccountId394);
    if(linkedParentAccountId394&&!parent){
      alert('연결할 대표 통장을 다시 선택해주세요.');
      return;
    }

    const interest=Math.max(
      0,
      parseMoney(document.getElementById('overdraftInterestAmount')?.value||0)
    );
    const interestDay=Math.min(
      31,
      Math.max(1,Number(document.getElementById('overdraftInterestDay')?.value||1))
    );
    const interestStartMonth=
      document.getElementById('overdraftInterestStartMonth')?.value||
      currentMonth();
    const isOverdraft=accountType==='overdraft'||initialBalance<0;
    let recurringItemId=old?.overdraftInterestRecurringId||'';

    if(isOverdraft&&interest>0){
      const {major,sub}=expenseCategoryForLoan27();
      const recurring=(state.recurringItems||[])
        .find(item=>item.id===recurringItemId);
      const value={
        id:recurringItemId||uid('rec'),
        type:'expense',
        paymentMethod:'account',
        accountId,
        cardId:'',
        description:`대출이자_${name}`,
        amount:interest,
        day:interestDay,
        startMonth:interestStartMonth,
        endMonth:'',
        active:true,
        majorCategoryId:major.id,
        subCategoryId:sub.id,
        majorCategory:major.name,
        subCategory:sub.name,
        memo:'마이너스대출 통장에서 자동 생성'
      };
      if(recurring)Object.assign(recurring,value);
      else state.recurringItems.push(value);
      recurringItemId=value.id;
    }else if(recurringItemId){
      state.recurringItems=state.recurringItems
        .filter(item=>item.id!==recurringItemId);
      recurringItemId='';
    }

    const account={
      id:accountId,
      name,
      bank:document.getElementById('accountBank').value.trim()||
        parent?.bank||'',
      accountType,
      initialBalance,
      overdraftLimit:isOverdraft
        ?Math.max(0,parseMoney(document.getElementById('overdraftLimit')?.value||0))
        :0,
      overdraftInterestAmount:isOverdraft?interest:0,
      overdraftInterestDay:interestDay,
      overdraftInterestStartMonth:interestStartMonth,
      overdraftInterestRecurringId:recurringItemId,
      linkedParentAccountId394,
      archived4823:old?.archived4823===true,
      memo:document.getElementById('accountMemo').value.trim(),
      color:safeColor(document.getElementById('accountColor').value)
    };

    state.accounts=id
      ?state.accounts.map(item=>item.id===id?account:item)
      :[...state.accounts,account];

    closeDialog('accountModal');
    saveState();
  },true);
}

const openAccountModalBefore394=openAccountModal;
openAccountModal=function(){
  const result=openAccountModalBefore394();
  fillLinkedAccountOptions394('','');
  return result;
};

const editAccountBefore394=editAccount;
editAccount=function(id){
  const result=editAccountBefore394(id);
  const account=accountById(id);
  fillLinkedAccountOptions394(
    id,
    account?.linkedParentAccountId394||''
  );
  return result;
};

const deleteAccountBefore394=deleteAccount;
deleteAccount=function(id){
  const children=linkedAccountChildren394(id);
  if(children.length){
    alert(
      `이 통장에는 연결계좌 ${children.length}개가 있습니다. `+
      `연결계좌의 설정을 독립계좌로 변경한 뒤 삭제해주세요.`
    );
    return;
  }
  return deleteAccountBefore394(id);
};

installLinkedAccountForm394();
ensureInvestmentHistoryModal394();
renderAccounts();
renderInvestments353();
;

/* ---- [59] v395-investment-list-memo-script ---- */
// ===== 39.5차: 투자 목록 각 건의 메모를 시작일 아래 별도 줄에 표시 =====
function applyInvestmentListMemos395(){
  const typeFilter=document.getElementById('investmentTypeFilter353')?.value||'';
  const statusFilter=document.getElementById('investmentStatusFilter353')?.value||'';

  const visible=(state.investments||[])
    .filter(item=>
      (!typeFilter||item.investmentType===typeFilter)&&
      (!statusFilter||item.status===statusFilter)
    )
    .sort((a,b)=>
      (b.startDate||'').localeCompare(a.startDate||'')||
      String(a.name||'').localeCompare(String(b.name||''),'ko')
    );

  document.querySelectorAll('#investmentList353 .investment-row-353')
    .forEach((row,index)=>{
      row.querySelector('.investment-list-memo-395')?.remove();

      const item=visible[index];
      const memo=String(item?.memo||'').trim();
      if(!item||!memo)return;

      const memoBox=document.createElement('div');
      memoBox.className='investment-list-memo-395';
      memoBox.textContent=memo;

      const rowSub=row.querySelector('.row-sub');
      if(rowSub){
        rowSub.insertAdjacentElement('afterend',memoBox);
      }else{
        row.appendChild(memoBox);
      }
    });
}

const renderInvestmentsBefore395=renderInvestments353;
renderInvestments353=function(){
  const result=renderInvestmentsBefore395();
  applyInvestmentListMemos395();
  return result;
};

renderInvestments353();
;

/* ---- [60] v397-investment-closed-profit-script ---- */
// ===== 39.7차: 회수 완료일 저장·표시 + 완료 투자수익 합계 =====

// 기존 정규화 과정에서도 완료일을 보존합니다.
const normalizeInvestmentBefore397=normalizeInvestment355;
normalizeInvestment355=function(item={}){
  const normalized=normalizeInvestmentBefore397(item);
  const existing=(state?.investments||[])
    .find(row=>row.id===normalized.id);

  let closedDate397=
    item.closedDate397||
    item.closedDate||
    existing?.closedDate397||
    '';

  const dialog=document.getElementById('investmentModal353');
  const editingId=document.getElementById('investmentId353')?.value||'';
  const closedInput=document.getElementById('investmentClosedDate397');

  if(
    normalized.status==='closed'&&
    dialog?.open&&
    editingId===normalized.id&&
    closedInput
  ){
    closedDate397=closedInput.value||closedDate397;
  }

  if(normalized.status!=='closed'){
    closedDate397='';
  }

  return {
    ...normalized,
    closedDate397
  };
};
normalizeInvestment354=normalizeInvestment355;

// 로컬 저장 데이터에서 기존 완료일을 복원합니다.
try{
  const raw397=JSON.parse(localStorage.getItem(STORE_KEY)||'null');
  const rawMap397=new Map(
    (Array.isArray(raw397?.investments)?raw397.investments:[])
      .map(item=>[item.id,item])
  );

  state.investments=(state.investments||[]).map(item=>{
    const raw=rawMap397.get(item.id)||{};
    return normalizeInvestment355({
      ...item,
      closedDate397:
        raw.closedDate397||
        raw.closedDate||
        item.closedDate397||
        ''
    });
  });
}catch(error){
  console.warn('39.7 투자 완료일 복원 실패',error);
}

function ensureInvestmentClosedDateField397(){
  let wrap=document.getElementById('investmentClosedDateWrap397');
  if(wrap)return wrap;

  const status=document.getElementById('investmentStatus353');
  const statusWrap=status?.parentElement;
  if(!statusWrap)return null;

  wrap=document.createElement('div');
  wrap.id='investmentClosedDateWrap397';
  wrap.className='investment-closed-date-field-397';
  wrap.hidden=true;
  wrap.innerHTML=`
    <label>회수 완료일</label>
    <input id="investmentClosedDate397" type="date">
    <div class="hint">
      진행 중에서 회수 완료로 바꾸면 오늘 날짜가 자동 입력되며 직접 수정할 수 있습니다.
    </div>`;

  statusWrap.insertAdjacentElement('afterend',wrap);
  return wrap;
}

function syncInvestmentClosedDateField397(autoToday=false){
  const wrap=ensureInvestmentClosedDateField397();
  const status=document.getElementById('investmentStatus353');
  const input=document.getElementById('investmentClosedDate397');
  const form=document.getElementById('investmentForm353');
  if(!wrap||!status||!input)return;

  const closed=status.value==='closed';
  wrap.hidden=!closed;

  if(closed&&autoToday&&!input.value){
    input.value=
      form?.dataset.originalClosedDate397||
      today();
  }
}

function installInvestmentClosedDateEvents397(){
  ensureInvestmentClosedDateField397();

  const status=document.getElementById('investmentStatus353');
  if(status&&status.dataset.closedDate397!=='1'){
    status.dataset.closedDate397='1';
    status.addEventListener('change',()=>{
      syncInvestmentClosedDateField397(true);
    });
  }
}

const openInvestmentModalBefore397=openInvestmentModal353;
openInvestmentModal353=function(id=''){
  const result=openInvestmentModalBefore397(id);

  installInvestmentClosedDateEvents397();

  const item=(state.investments||[])
    .find(investment=>investment.id===id);
  const form=document.getElementById('investmentForm353');
  const input=document.getElementById('investmentClosedDate397');

  if(form){
    form.dataset.originalClosedDate397=
      item?.closedDate397||'';
  }
  if(input){
    input.value=item?.closedDate397||'';
  }

  syncInvestmentClosedDateField397(false);
  return result;
};

// 완료 투자의 수익은 평가금액이 아닌 확정손익 기준으로 합산합니다.
function completedInvestmentProfit397(item){
  if(!item||item.status!=='closed')return 0;
  return Number(investmentRealizedProfit388(item)||0)
    -Number(investmentProfitExpenseTotal389(item.id)||0);
}

function completedInvestments397(){
  return (state.investments||[])
    .filter(item=>item.status==='closed')
    .sort((a,b)=>
      String(b.closedDate397||b.startDate||'')
        .localeCompare(String(a.closedDate397||a.startDate||''))||
      String(a.name||'').localeCompare(String(b.name||''),'ko')
    );
}

function ensureCompletedInvestmentSummary397(){
  let box=document.getElementById('completedInvestmentSummary397');
  if(box)return box;

  const filterSummary=document.getElementById('investmentFilterSummary353');
  if(!filterSummary)return null;

  box=document.createElement('div');
  box.id='completedInvestmentSummary397';
  box.className='investment-closed-summary-397';
  filterSummary.insertAdjacentElement('afterend',box);
  return box;
}

function renderCompletedInvestmentSummary397(){
  const box=ensureCompletedInvestmentSummary397();
  if(!box)return;

  const rows=completedInvestments397();
  const profit=rows.reduce(
    (sum,item)=>sum+completedInvestmentProfit397(item),
    0
  );

  box.innerHTML=`
    <span class="summary-main-397">
      회수 완료 투자 <b>${rows.length}건</b>
    </span>
    <span class="summary-profit-397 ${profit>=0?'positive':'negative'}">
      완료 투자수익 ${investmentProfitText389(profit)}
    </span>
    <span class="summary-actions-397">
      <button type="button" class="small-btn"
        onclick="showOnlyClosedInvestments397()">완료 투자만 보기</button>
      <button type="button" class="small-btn primary"
        onclick="openCompletedInvestmentProfit397()">수익 모아보기</button>
    </span>`;
}

function showOnlyClosedInvestments397(){
  const filter=document.getElementById('investmentStatusFilter353');
  if(filter){
    filter.value='closed';
    filter.dispatchEvent(new Event('change',{bubbles:true}));
  }

  document.getElementById('investmentList353')
    ?.scrollIntoView({behavior:'smooth',block:'start'});
}

function ensureCompletedInvestmentProfitModal397(){
  let dialog=document.getElementById('completedInvestmentProfitModal397');
  if(dialog)return dialog;

  dialog=document.createElement('dialog');
  dialog.id='completedInvestmentProfitModal397';
  dialog.innerHTML=`
    <div class="modal">
      <div class="modal-head">
        <h2>완료된 투자수익 모아보기</h2>
        <button type="button" class="icon-btn"
          onclick="closeDialog('completedInvestmentProfitModal397')"
          aria-label="닫기">×</button>
      </div>
      <div class="investment-history-summary-394"
        id="completedInvestmentProfitSummary397"></div>
      <div class="completed-profit-list-397"
        id="completedInvestmentProfitList397"></div>
      <div class="form-actions">
        <button type="button" class="ghost-btn"
          onclick="closeDialog('completedInvestmentProfitModal397')">닫기</button>
      </div>
    </div>`;

  document.body.appendChild(dialog);
  return dialog;
}

function openCompletedInvestmentProfit397(){
  ensureCompletedInvestmentProfitModal397();

  const rows=completedInvestments397();
  const totalProfit=rows.reduce(
    (sum,item)=>sum+completedInvestmentProfit397(item),
    0
  );
  const totalInvestment=rows.reduce(
    (sum,item)=>sum+investmentPrincipalTotal354(item),
    0
  );
  const totalRecovered=rows.reduce(
    (sum,item)=>sum+investmentRecoveredTotal354(item),
    0
  );

  document.getElementById('completedInvestmentProfitSummary397').innerHTML=`
    <span class="investment-summary-chip-353">
      완료 투자 <b>${rows.length}건</b>
    </span>
    <span class="investment-summary-chip-353">
      총 투자액 <b>${won(totalInvestment)}</b>
    </span>
    <span class="investment-summary-chip-353">
      총 회수 <b>${won(totalRecovered)}</b>
    </span>
    <span class="investment-summary-chip-353">
      완료 투자수익
      <b class="${totalProfit>=0?'positive':'negative'}">
        ${investmentProfitText389(totalProfit)}
      </b>
    </span>`;

  const list=document.getElementById('completedInvestmentProfitList397');
  list.innerHTML=rows.length
    ?rows.map(item=>{
      const profit=completedInvestmentProfit397(item);
      const used=investmentProfitExpenseTotal389(item.id);
      return `<div class="completed-profit-row-397">
        <span class="completed-profit-title-397">
          <b>${esc(item.name)}</b>
          <small>
            ${esc(investmentTypeLabel353(item.investmentType))} ·
            완료일 ${esc(item.closedDate397||'미입력')}
          </small>
        </span>
        <span class="completed-profit-value-397 ${profit>=0?'positive':'negative'}">
          ${investmentProfitText389(profit)}
        </span>
        <span class="completed-profit-detail-397">
          총 투자액 ${won(investmentPrincipalTotal354(item))} ·
          총 회수 ${won(investmentRecoveredTotal354(item))} ·
          확정손익 ${investmentProfitText389(investmentRealizedProfit388(item))}
          ${used?` · 투자수익 사용 ${won(used)}`:''}
        </span>
        <span class="completed-profit-actions-397">
          <button type="button" class="small-btn"
            onclick="closeDialog('completedInvestmentProfitModal397');openInvestmentHistory394('${item.id}')">
            거래내역
          </button>
          <button type="button" class="small-btn"
            onclick="closeDialog('completedInvestmentProfitModal397');openInvestmentModal353('${item.id}')">
            수정
          </button>
        </span>
      </div>`;
    }).join('')
    :'<div class="empty">회수 완료된 투자건이 없습니다.</div>';

  openDialog('completedInvestmentProfitModal397');
}

function applyInvestmentClosedDates397(){
  const typeFilter=document.getElementById('investmentTypeFilter353')?.value||'';
  const statusFilter=document.getElementById('investmentStatusFilter353')?.value||'';

  const visible=(state.investments||[])
    .filter(item=>
      (!typeFilter||item.investmentType===typeFilter)&&
      (!statusFilter||item.status===statusFilter)
    )
    .sort((a,b)=>
      (b.startDate||'').localeCompare(a.startDate||'')||
      String(a.name||'').localeCompare(String(b.name||''),'ko')
    );

  document.querySelectorAll('#investmentList353 .investment-row-353')
    .forEach((row,index)=>{
      row.querySelector('.investment-closed-date-label-397')?.remove();

      const item=visible[index];
      if(!item||item.status!=='closed')return;

      const detail=row.querySelector('.investment-detail-353');
      if(!detail)return;

      const label=document.createElement('span');
      label.className='investment-closed-date-label-397';
      label.innerHTML=`<br>회수 완료일 ${esc(item.closedDate397||'미입력')}`;
      detail.appendChild(label);
    });
}

// 투자 거래내역 팝업에도 완료일을 표시합니다.
const openInvestmentHistoryBefore397=openInvestmentHistory394;
openInvestmentHistory394=function(investmentId,open=true){
  const result=openInvestmentHistoryBefore397(investmentId,open);
  const item=(state.investments||[])
    .find(investment=>investment.id===investmentId);
  const summary=document.getElementById('investmentHistorySummary394');

  if(item?.status==='closed'&&summary){
    const chip=document.createElement('span');
    chip.className='investment-summary-chip-353';
    chip.innerHTML=`회수 완료일 <b>${esc(item.closedDate397||'미입력')}</b>`;
    summary.appendChild(chip);
  }
  return result;
};

const renderInvestmentsBefore397=renderInvestments353;
renderInvestments353=function(){
  const result=renderInvestmentsBefore397();
  applyInvestmentClosedDates397();
  renderCompletedInvestmentSummary397();
  return result;
};

installInvestmentClosedDateEvents397();
ensureCompletedInvestmentProfitModal397();
renderInvestments353();
;

/* ---- [61] v398-investment-filter-layout-script ---- */
// ===== 39.8차: 투자 필터·완료일 저장·메모 위치·종류별 잔금 =====

const INVESTMENT_FILTER_ALL398='';

// ─────────────────────────────────────────────
// A. 투자 필터: 투자 종류·상태·개별 투자·손익을 조합해서 선택
// ─────────────────────────────────────────────
function ensureInvestmentFilters398(){
  const type=document.getElementById('investmentTypeFilter353');
  const status=document.getElementById('investmentStatusFilter353');
  const actions=type?.parentElement;
  if(!type||!status||!actions)return;

  actions.classList.add('investment-filter-grid-398');

  let item=document.getElementById('investmentItemFilter398');
  if(!item){
    item=document.createElement('select');
    item.id='investmentItemFilter398';
    item.setAttribute('aria-label','투자건 선택');
    status.insertAdjacentElement('afterend',item);
  }

  let profit=document.getElementById('investmentProfitFilter398');
  if(!profit){
    profit=document.createElement('select');
    profit.id='investmentProfitFilter398';
    profit.setAttribute('aria-label','투자수익 필터');
    profit.innerHTML=`
      <option value="">전체 손익</option>
      <option value="profit">수익 투자만</option>
      <option value="loss">손실 투자만</option>
      <option value="zero">손익 0원만</option>`;
    item.insertAdjacentElement('afterend',profit);
  }

  let reset=document.getElementById('investmentFilterReset398');
  if(!reset){
    reset=document.createElement('button');
    reset.type='button';
    reset.id='investmentFilterReset398';
    reset.className='small-btn';
    reset.textContent='필터 초기화';
    reset.onclick=resetInvestmentFilters398;
    const register=[...actions.querySelectorAll('button')]
      .find(button=>button.textContent.includes('투자 등록'));
    if(register)register.insertAdjacentElement('beforebegin',reset);
    else actions.appendChild(reset);
  }

  const selected=item.value;
  item.innerHTML=
    '<option value="">전체 투자건</option>'+
    (state.investments||[])
      .slice()
      .sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ko'))
      .map(row=>`<option value="${esc(row.id)}">${esc(row.name)}</option>`)
      .join('');
  if(selected&&[...item.options].some(option=>option.value===selected)){
    item.value=selected;
  }

  if(item.dataset.listener398!=='1'){
    item.dataset.listener398='1';
    item.addEventListener('change',renderInvestments353);
  }
  if(profit.dataset.listener398!=='1'){
    profit.dataset.listener398='1';
    profit.addEventListener('change',renderInvestments353);
  }
}

function resetInvestmentFilters398(){
  const ids=[
    'investmentTypeFilter353',
    'investmentStatusFilter353',
    'investmentItemFilter398',
    'investmentProfitFilter398'
  ];
  ids.forEach(id=>{
    const element=document.getElementById(id);
    if(element)element.value='';
  });
  renderInvestments353();
}

function investmentMatchesExtraFilters398(item){
  const itemId=document.getElementById('investmentItemFilter398')?.value||'';
  const profitFilter=document.getElementById('investmentProfitFilter398')?.value||'';
  const profit=Number(investmentDisplayProfit389(item)||0);

  if(itemId&&item.id!==itemId)return false;
  if(profitFilter==='profit'&&profit<=0)return false;
  if(profitFilter==='loss'&&profit>=0)return false;
  if(profitFilter==='zero'&&profit!==0)return false;
  return true;
}

function currentBaseVisibleInvestments398(){
  const type=document.getElementById('investmentTypeFilter353')?.value||'';
  const status=document.getElementById('investmentStatusFilter353')?.value||'';

  return (state.investments||[])
    .filter(item=>
      (!type||item.investmentType===type)&&
      (!status||item.status===status)
    )
    .sort((a,b)=>
      (b.startDate||'').localeCompare(a.startDate||'')||
      String(a.name||'').localeCompare(String(b.name||''),'ko')
    );
}

function applyInvestmentExtraFilters398(){
  const base=currentBaseVisibleInvestments398();
  const rows=[...document.querySelectorAll('#investmentList353 .investment-row-353')];
  const finalItems=[];

  rows.forEach((row,index)=>{
    const item=base[index];
    const show=Boolean(item&&investmentMatchesExtraFilters398(item));
    row.hidden=!show;
    if(show)finalItems.push(item);
  });

  const empty=document.querySelector('#investmentList353 > .investment-filter-empty-398');
  empty?.remove();

  if(!finalItems.length&&rows.length){
    const message=document.createElement('div');
    message.className='empty investment-filter-empty-398';
    message.textContent='선택한 필터에 맞는 투자건이 없습니다.';
    document.getElementById('investmentList353')?.appendChild(message);
  }

  const summary=document.getElementById('investmentFilterSummary353');
  if(summary){
    const totalBalance=finalItems.reduce(
      (sum,item)=>sum+investmentRemainingPrincipal388(item),0
    );
    const totalProfit=finalItems.reduce(
      (sum,item)=>sum+investmentDisplayProfit389(item),0
    );
    const active=finalItems.filter(item=>item.status==='active').length;
    const closed=finalItems.filter(item=>item.status==='closed').length;

    summary.innerHTML=`
      <div class="investment-filter-result-398">
        <span class="investment-summary-chip-353">검색 결과 <b>${finalItems.length}건</b></span>
        <span class="investment-summary-chip-353">진행 중 <b>${active}건</b></span>
        <span class="investment-summary-chip-353">회수 완료 <b>${closed}건</b></span>
        <span class="investment-summary-chip-353">잔금 <b>${won(totalBalance)}</b></span>
        <span class="investment-summary-chip-353">
          손익 <b class="${totalProfit>=0?'positive':'negative'}">${investmentProfitText389(totalProfit)}</b>
        </span>
      </div>`;
  }
}

// ─────────────────────────────────────────────
// B. 투자 현황: 현재 투자금 아래에 종류별 잔금 표시
// ─────────────────────────────────────────────
function updateInvestmentBalanceByType398(){
  const balance=document.getElementById('investmentProfit353');
  const item=balance?.closest('.summary-item');
  if(!item)return;

  let detail=document.getElementById('investmentBalanceByType398');
  if(!detail){
    detail=document.createElement('small');
    detail.id='investmentBalanceByType398';
    detail.className='investment-balance-types-398';
    item.appendChild(detail);
  }

  const value=type=>(state.investments||[])
    .filter(row=>row.investmentType===type)
    .reduce((sum,row)=>sum+investmentRemainingPrincipal388(row),0);

  detail.textContent=
    `경매 ${won(value('auction'))} · `+
    `주식 ${won(value('stock'))} · `+
    `기타 ${won(value('other'))}`;
}

// ─────────────────────────────────────────────
// C. 완료일을 실제 저장하고 상태 배지 옆에 표시
// ─────────────────────────────────────────────

function installInvestmentSubmit398(){
  if(typeof ensureInvestmentClosedDateField397==='function'){
    ensureInvestmentClosedDateField397();
  }

  const oldForm=document.getElementById('investmentForm353');
  if(!oldForm||oldForm.dataset.submit398==='1')return;

  const form=oldForm.cloneNode(true);
  form.dataset.submit398='1';
  form.querySelectorAll('[data-money-ready]').forEach(element=>{
    delete element.dataset.moneyReady;
  });
  oldForm.replaceWith(form);

  const status=form.querySelector('#investmentStatus353');
  const closedInput=form.querySelector('#investmentClosedDate397');
  const currentInput=form.querySelector('#investmentCurrentInput353');

  delete status?.dataset.closedDate397;

  status?.addEventListener('change',()=>{
    const wrap=form.querySelector('#investmentClosedDateWrap397');
    const closed=status.value==='closed';
    if(wrap)wrap.hidden=!closed;
    if(closed&&closedInput&&!closedInput.value){
      closedInput.value=today();
    }
    if(!closed&&closedInput){
      closedInput.value='';
    }
  });

  currentInput?.addEventListener('input',()=>{
    if(typeof markInvestmentValuationToday355==='function'){
      markInvestmentValuationToday355();
    }
  });

  [
    'investmentPrincipalInput353',
    'investmentCurrentInput353',
    'investmentRecoveredInput353'
  ].forEach(id=>{
    form.querySelector(`#${id}`)?.addEventListener(
      'input',
      updateInvestmentPreview353
    );
  });

  form.addEventListener('submit',event=>{
    event.preventDefault();
    if(!form.reportValidity())return;

    const id=form.querySelector('#investmentId353').value;
    const existing=(state.investments||[]).find(row=>row.id===id);
    const statusValue=form.querySelector('#investmentStatus353').value;
    const currentValue=parseMoney(
      form.querySelector('#investmentCurrentInput353').value
    );
    const currentValueDate=
      form.querySelector('#investmentCurrentDate355')?.value||
      (currentValue>0?today():'');
    const closedDate397=statusValue==='closed'
      ?(
        form.querySelector('#investmentClosedDate397')?.value||
        existing?.closedDate397||
        today()
      )
      :'';

    const item=normalizeInvestment355({
      id:id||uid('investment'),
      investmentType:form.querySelector('#investmentType353').value,
      name:form.querySelector('#investmentName353').value.trim(),
      principal:parseMoney(
        form.querySelector('#investmentPrincipalInput353').value
      ),
      currentValue,
      currentValueDate,
      recoveredAmount:parseMoney(
        form.querySelector('#investmentRecoveredInput353').value
      ),
      startDate:form.querySelector('#investmentStartDate353').value,
      status:statusValue,
      closedDate397,
      memo:form.querySelector('#investmentMemo353').value.trim()
    });

    // 정규화 과정에서 누락되지 않도록 명시적으로 한 번 더 보존
    item.closedDate397=closedDate397;

    state.investments=id
      ?state.investments.map(row=>row.id===id?item:row)
      :[...state.investments,item];

    closeDialog('investmentModal353');
    saveState();
  });

  installMoneyInputs();
}

const openInvestmentModalBefore398=openInvestmentModal353;
openInvestmentModal353=function(id=''){
  const result=openInvestmentModalBefore398(id);
  installInvestmentSubmit398();

  const item=(state.investments||[]).find(row=>row.id===id);
  const input=document.getElementById('investmentClosedDate397');
  const wrap=document.getElementById('investmentClosedDateWrap397');
  const status=document.getElementById('investmentStatus353');

  if(status)status.value=item?.status||'active';
  if(input)input.value=item?.closedDate397||'';
  if(wrap)wrap.hidden=(item?.status||'active')!=='closed';

  if(item?.status==='closed'&&input&&!input.value){
    input.value=today();
  }

  return result;
};

function applyInvestmentClosedDateInline398(){
  const base=currentBaseVisibleInvestments398();

  document.querySelectorAll('#investmentList353 .investment-row-353')
    .forEach((row,index)=>{
      row.querySelectorAll(
        '.investment-closed-date-label-397,.investment-closed-inline-398'
      ).forEach(element=>element.remove());

      const item=base[index];
      if(!item||item.status!=='closed')return;

      const badges=row.querySelectorAll('.row-top>span:first-child .badge');
      const statusBadge=badges[badges.length-1];
      if(!statusBadge)return;

      const date=document.createElement('span');
      date.className='investment-closed-inline-398';
      date.textContent=`완료일 ${item.closedDate397||'미입력'}`;
      statusBadge.insertAdjacentElement('afterend',date);
    });
}

// ─────────────────────────────────────────────
// D. 메모를 빈 공간이 생기지 않게 시작일 아래 정보 영역 안으로 이동
// ─────────────────────────────────────────────
function moveInvestmentMemosIntoDetail398(){
  const base=currentBaseVisibleInvestments398();

  document.querySelectorAll('#investmentList353 .investment-row-353')
    .forEach((row,index)=>{
      const item=base[index];

      // 행 바깥에 만들어졌던 기존 메모 제거
      row.querySelectorAll(':scope > .investment-list-memo-395')
        .forEach(element=>element.remove());

      const detail=row.querySelector('.investment-detail-353');
      if(!detail)return;

      detail.querySelectorAll('.investment-list-memo-395')
        .forEach(element=>element.remove());

      const memo=String(item?.memo||'').trim();
      if(!memo)return;

      const box=document.createElement('span');
      box.className='investment-list-memo-395';
      box.textContent=memo;
      detail.appendChild(box);
    });
}

// ─────────────────────────────────────────────
// E. 마지막 렌더 체인
// ─────────────────────────────────────────────
const renderInvestmentsBefore398=renderInvestments353;
renderInvestments353=function(){
  ensureInvestmentFilters398();
  const result=renderInvestmentsBefore398();

  // 39.7차 버튼식 완료 요약은 필터 방식으로 대체
  document.getElementById('completedInvestmentSummary397')?.remove();

  ensureInvestmentFilters398();
  updateInvestmentBalanceByType398();
  applyInvestmentClosedDateInline398();
  moveInvestmentMemosIntoDetail398();
  applyInvestmentExtraFilters398();

  return result;
};

installInvestmentSubmit398();
ensureInvestmentFilters398();
renderInvestments353();
;

/* ---- [62] v399-investment-final-script ---- */
// ===== 39.9차: 투자 현황은 전체 고정, 목록만 필터링 =====
const INVESTMENT_STATUS_FILTER399='investmentStatusFilter353';

function forceVersion399(){
  document.title='가계부 52차';
  document.querySelectorAll('.version-pill')
    .forEach(element=>element.textContent='52차');

  const versionBox=[...document.querySelectorAll('.settings-box')]
    .find(box=>box.textContent.includes('현재 앱 버전'));
  if(versionBox){
    const paragraph=versionBox.querySelector('p');
    const badge=versionBox.querySelector('.badge');
    if(paragraph){
      paragraph.innerHTML=
        '<b>가계부 52차</b>가 적용되어 있습니다. '+
        '제목 옆의 차수와 이 표시가 같으면 최신 파일이 정상 적용된 상태입니다.';
    }
    if(badge)badge.textContent='현재 버전 52차';
  }
}

// ─────────────────────────────────────────────
// 완료일 보존 및 기존 완료건 날짜 추정
// ─────────────────────────────────────────────
function investmentClosedFallback399(item){
  const direct=
    item?.closedDate397||
    item?.closedDate||
    '';
  if(direct)return direct;

  if(item?.status!=='closed')return '';

  try{
    const dates=linkedInvestmentFlows354(item.id)
      .filter(flow=>flow.type==='deposit'&&flow.date)
      .map(flow=>flow.date)
      .sort()
      .reverse();
    if(dates[0])return dates[0];
  }catch(error){}

  return '';
}

const normalizeInvestmentBefore399=normalizeInvestment355;
normalizeInvestment355=function(item={}){
  const normalized=normalizeInvestmentBefore399(item);
  const closedDate399=
    normalized.status==='closed'
      ?investmentClosedFallback399({
          ...item,
          ...normalized,
          closedDate397:
            item.closedDate397||
            item.closedDate||
            normalized.closedDate397||
            normalized.closedDate||
            ''
        })
      :'';

  return {
    ...normalized,
    closedDate397:closedDate399,
    closedDate:closedDate399
  };
};
normalizeInvestment354=normalizeInvestment355;

function ensureInvestmentClosedDate399(){
  let wrap=document.getElementById('investmentClosedDateWrap397');
  if(wrap)return wrap;

  const status=document.getElementById('investmentStatus353');
  const statusWrap=status?.parentElement;
  if(!statusWrap)return null;

  wrap=document.createElement('div');
  wrap.id='investmentClosedDateWrap397';
  wrap.className='investment-closed-date-field-397';
  wrap.hidden=true;
  wrap.innerHTML=`
    <label>회수 완료일</label>
    <input id="investmentClosedDate397" type="date">
    <div class="hint">
      회수 완료로 변경하면 오늘 날짜가 자동 입력되며 직접 수정할 수 있습니다.
    </div>`;
  statusWrap.insertAdjacentElement('afterend',wrap);
  return wrap;
}

function installInvestmentSubmit399(){
  ensureInvestmentClosedDate399();

  const oldForm=document.getElementById('investmentForm353');
  if(!oldForm||oldForm.dataset.submit399==='1')return oldForm;

  const form=oldForm.cloneNode(true);
  form.dataset.submit399='1';
  form.querySelectorAll('[data-money-ready]')
    .forEach(element=>delete element.dataset.moneyReady);
  oldForm.replaceWith(form);

  const status=form.querySelector('#investmentStatus353');
  const dateWrap=form.querySelector('#investmentClosedDateWrap397');
  const dateInput=form.querySelector('#investmentClosedDate397');
  const currentInput=form.querySelector('#investmentCurrentInput353');

  status?.addEventListener('change',()=>{
    const closed=status.value==='closed';
    if(dateWrap)dateWrap.hidden=!closed;
    if(closed&&dateInput&&!dateInput.value)dateInput.value=today();
    if(!closed&&dateInput)dateInput.value='';
  });

  currentInput?.addEventListener('input',()=>{
    const date=form.querySelector('#investmentCurrentDate355');
    if(date)date.value=today();
  });

  [
    'investmentPrincipalInput353',
    'investmentCurrentInput353',
    'investmentRecoveredInput353'
  ].forEach(id=>{
    form.querySelector(`#${id}`)
      ?.addEventListener('input',updateInvestmentPreview353);
  });

  form.addEventListener('submit',event=>{
    event.preventDefault();
    event.stopImmediatePropagation();
    if(!form.reportValidity())return;

    const id=form.querySelector('#investmentId353').value;
    const existing=(state.investments||[])
      .find(item=>item.id===id)||{};
    const statusValue=form.querySelector('#investmentStatus353').value;
    const currentValue=parseMoney(
      form.querySelector('#investmentCurrentInput353').value
    );
    const closedDate399=statusValue==='closed'
      ?(
        form.querySelector('#investmentClosedDate397')?.value||
        existing.closedDate397||
        existing.closedDate||
        today()
      )
      :'';

    const item=normalizeInvestment355({
      ...existing,
      id:id||uid('investment'),
      investmentType:form.querySelector('#investmentType353').value,
      name:form.querySelector('#investmentName353').value.trim(),
      principal:parseMoney(
        form.querySelector('#investmentPrincipalInput353').value
      ),
      currentValue,
      currentValueDate:
        form.querySelector('#investmentCurrentDate355')?.value||
        (currentValue>0?today():''),
      recoveredAmount:parseMoney(
        form.querySelector('#investmentRecoveredInput353').value
      ),
      startDate:form.querySelector('#investmentStartDate353').value,
      status:statusValue,
      closedDate397:closedDate399,
      closedDate:closedDate399,
      memo:form.querySelector('#investmentMemo353').value.trim()
    });

    item.closedDate397=closedDate399;
    item.closedDate=closedDate399;

    state.investments=id
      ?state.investments.map(row=>row.id===id?item:row)
      :[...state.investments,item];

    closeDialog('investmentModal353');
    saveState();
  });

  installMoneyInputs();
  return form;
}

const openInvestmentModalBefore399=openInvestmentModal353;
openInvestmentModal353=function(id=''){
  openInvestmentModalBefore399(id);
  const form=installInvestmentSubmit399();
  const item=(state.investments||[]).find(row=>row.id===id);

  if(!form)return;

  const set=(selector,value)=>{
    const element=form.querySelector(selector);
    if(element)element.value=value??'';
  };

  set('#investmentId353',item?.id||'');
  set('#investmentType353',item?.investmentType||'auction');
  set('#investmentName353',item?.name||'');
  set('#investmentPrincipalInput353',item?.principal||0);
  set('#investmentCurrentInput353',item?.currentValue||0);
  set('#investmentCurrentDate355',item?.currentValueDate||'');
  set('#investmentRecoveredInput353',item?.recoveredAmount||0);
  set('#investmentStartDate353',item?.startDate||today());
  set('#investmentStatus353',item?.status||'active');
  set('#investmentClosedDate397',
    item?.status==='closed'
      ?investmentClosedFallback399(item)
      :''
  );
  set('#investmentMemo353',item?.memo||'');

  const dateWrap=form.querySelector('#investmentClosedDateWrap397');
  if(dateWrap)dateWrap.hidden=(item?.status||'active')!=='closed';

  document.getElementById('investmentModalTitle353').textContent=
    item?'투자 수정':'투자 등록';

  updateInvestmentPreview353();
  installMoneyInputs();
};

// ─────────────────────────────────────────────
// 필터 UI
// ─────────────────────────────────────────────
function investmentStatus399(){
  return document.getElementById(INVESTMENT_STATUS_FILTER399)?.value||'';
}

function ensureInvestmentFilterUI399(){
  const section=document.querySelector(
    '#investments [data-collapse-title320="투자 목록"]'
  );
  if(!section)return;

  const head=section.querySelector(':scope > .section-head');
  const titleArea=head?.querySelector(':scope > div:first-child');
  const title=titleArea?.querySelector('h2');
  const actions=head?.querySelector(':scope > .actions');
  const type=document.getElementById('investmentTypeFilter353');
  const status=document.getElementById('investmentStatusFilter353');
  if(!head||!titleArea||!title||!actions||!type||!status)return;

  let titleRow=document.getElementById('investmentTitleStatusRow399');
  if(!titleRow){
    titleRow=document.createElement('div');
    titleRow.id='investmentTitleStatusRow399';
    titleRow.className='investment-title-status-row-399';
    title.insertAdjacentElement('beforebegin',titleRow);
    titleRow.appendChild(title);

    const quick=document.createElement('div');
    quick.id='investmentStatusQuick399';
    quick.className='investment-status-quick-399';
    quick.innerHTML=`
      <button type="button" class="small-btn" data-investment-status399="">전체</button>
      <button type="button" class="small-btn" data-investment-status399="active">진행 중</button>
      <button type="button" class="small-btn" data-investment-status399="closed">회수 완료</button>`;
    titleRow.appendChild(quick);

    quick.addEventListener('click',event=>{
      const button=event.target.closest('[data-investment-status399]');
      if(!button)return;
      status.value=button.dataset.investmentStatus399||'';
      refillInvestmentItemOptions399(true);
      renderInvestments353();
    });
  }

  let itemSelect=document.getElementById('investmentItemFilter398');
  if(!itemSelect){
    itemSelect=document.createElement('select');
    itemSelect.id='investmentItemFilter398';
    itemSelect.setAttribute('aria-label','투자건 선택');
    type.insertAdjacentElement('afterend',itemSelect);
  }

  let profitSelect=document.getElementById('investmentProfitFilter398');
  if(!profitSelect){
    profitSelect=document.createElement('select');
    profitSelect.id='investmentProfitFilter398';
    profitSelect.setAttribute('aria-label','손익 선택');
    itemSelect.insertAdjacentElement('afterend',profitSelect);
  }
  profitSelect.innerHTML=`
    <option value="">전체 손익</option>
    <option value="profit">수익 투자만</option>
    <option value="loss">손실 투자만</option>
    <option value="zero">손익 0원만</option>`;

  let reset=document.getElementById('investmentFilterReset398');
  if(!reset){
    reset=document.createElement('button');
    reset.id='investmentFilterReset398';
    reset.type='button';
    reset.className='small-btn';
    reset.textContent='필터 초기화';
  }

  const register=[...actions.querySelectorAll('button')]
    .find(button=>button.textContent.includes('투자 등록'));

  if(register){
    actions.insertBefore(reset,register);
  }else{
    actions.appendChild(reset);
  }

  // 최종 순서: 종류 / 투자건 / 손익 / 초기화 / 등록
  actions.insertBefore(type,actions.firstChild);
  type.insertAdjacentElement('afterend',itemSelect);
  itemSelect.insertAdjacentElement('afterend',profitSelect);
  profitSelect.insertAdjacentElement('afterend',reset);
  if(register)reset.insertAdjacentElement('afterend',register);

  if(type.dataset.listener399!=='1'){
    type.dataset.listener399='1';
    type.addEventListener('change',()=>{
      refillInvestmentItemOptions399(true);
      renderInvestments353();
    });
  }
  if(itemSelect.dataset.listener399!=='1'){
    itemSelect.dataset.listener399='1';
    itemSelect.addEventListener('change',renderInvestments353);
  }
  if(profitSelect.dataset.listener399!=='1'){
    profitSelect.dataset.listener399='1';
    profitSelect.addEventListener('change',renderInvestments353);
  }
  if(reset.dataset.listener399!=='1'){
    reset.dataset.listener399='1';
    reset.addEventListener('click',()=>{
      type.value='';
      status.value='';
      itemSelect.value='';
      profitSelect.value='';
      refillInvestmentItemOptions399(true);
      renderInvestments353();
    });
  }

  refillInvestmentItemOptions399(false);
  updateInvestmentStatusButtons399();
}

function investmentBaseForItemOptions399(){
  const type=document.getElementById('investmentTypeFilter353')?.value||'';
  const status=investmentStatus399();

  return (state.investments||[])
    .filter(item=>
      (!type||item.investmentType===type)&&
      (!status||item.status===status)
    )
    .sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ko'));
}

function refillInvestmentItemOptions399(resetInvalid=false){
  const select=document.getElementById('investmentItemFilter398');
  if(!select)return;

  const selected=select.value;
  const rows=investmentBaseForItemOptions399();

  select.innerHTML=
    '<option value="">전체 투자건</option>'+
    rows.map(item=>
      `<option value="${esc(item.id)}">${esc(item.name)}</option>`
    ).join('');

  if(
    selected&&
    [...select.options].some(option=>option.value===selected)
  ){
    select.value=selected;
  }else{
    select.value='';
  }
}

function updateInvestmentStatusButtons399(){
  const status=investmentStatus399();
  document.querySelectorAll('[data-investment-status399]')
    .forEach(button=>{
      button.classList.toggle(
        'active-399',
        (button.dataset.investmentStatus399||'')===status
      );
    });
}

function filteredInvestments399(){
  const type=document.getElementById('investmentTypeFilter353')?.value||'';
  const status=investmentStatus399();
  const itemId=document.getElementById('investmentItemFilter398')?.value||'';
  const profitFilter=document.getElementById('investmentProfitFilter398')?.value||'';

  return (state.investments||[])
    .filter(item=>{
      if(type&&item.investmentType!==type)return false;
      if(status&&item.status!==status)return false;
      if(itemId&&item.id!==itemId)return false;

      const profit=Number(investmentDisplayProfit389(item)||0);
      if(profitFilter==='profit'&&profit<=0)return false;
      if(profitFilter==='loss'&&profit>=0)return false;
      if(profitFilter==='zero'&&profit!==0)return false;
      return true;
    })
    .sort((a,b)=>
      String(b.startDate||'').localeCompare(String(a.startDate||''))||
      String(a.name||'').localeCompare(String(b.name||''),'ko')
    );
}

// ─────────────────────────────────────────────
// 투자 현황: 필터와 무관하게 전체 투자로만 계산
// ─────────────────────────────────────────────
function updateInvestmentOverview399(){
  const all=state.investments||[];
  const total=all.reduce(
    (sum,item)=>sum+investmentPrincipalTotal354(item),0
  );
  const recovered=all.reduce(
    (sum,item)=>sum+investmentRecoveredTotal354(item),0
  );
  const remaining=all.reduce(
    (sum,item)=>sum+investmentRemainingPrincipal388(item),0
  );

  const summaryItems=document.querySelectorAll(
    '#investments > .section > .collapse-body-320 > .summary-strip > .summary-item'
  );
  if(summaryItems[0]){
    summaryItems[0].style.display='';
    summaryItems[0].querySelector('span').textContent='총 투자액';
  }
  if(summaryItems[1]){
    summaryItems[1].style.display='none';
  }
  if(summaryItems[2]){
    summaryItems[2].style.display='';
    summaryItems[2].querySelector('span').textContent='회수금';
  }
  if(summaryItems[3]){
    summaryItems[3].style.display='';
    summaryItems[3].querySelector('span').textContent='현재 투자금';
  }

  const set=(id,value)=>{
    const element=document.getElementById(id);
    if(element)element.textContent=
      `${value<0?'-':''}${won(Math.abs(value))}`;
  };

  set('investmentPrincipal353',total);
  set('investmentRecovered353',recovered);
  set('investmentProfit353',remaining);

  const balance=document.getElementById('investmentProfit353');
  if(balance)balance.className='investment-balance-388';

  const balanceItem=balance?.closest('.summary-item');
  if(balanceItem){
    let breakdown=document.getElementById('investmentBalanceByType399');
    if(!breakdown){
      breakdown=document.createElement('small');
      breakdown.id='investmentBalanceByType399';
      balance.insertAdjacentElement('afterend',breakdown);
    }

    const typeBalance=type=>all
      .filter(item=>item.investmentType===type)
      .reduce((sum,item)=>sum+investmentRemainingPrincipal388(item),0);

    breakdown.textContent=
      `경매 ${won(typeBalance('auction'))} · `+
      `주식 ${won(typeBalance('stock'))} · `+
      `기타 ${won(typeBalance('other'))}`;
  }

  document.getElementById('investmentBalanceByType398')?.remove();
}

// ─────────────────────────────────────────────
// 투자 목록 최종 렌더링
// ─────────────────────────────────────────────
function investmentTypeClass399(type){
  return type==='auction'
    ?'investment-type-auction-353'
    :type==='stock'
      ?'investment-type-stock-353'
      :'investment-type-other-353';
}

function investmentRowHtml399(item){
  const total=investmentPrincipalTotal354(item);
  const expense=investmentExpenseTotal388(item.id);
  const recovered=investmentRecoveredTotal354(item);
  const remaining=investmentRemainingPrincipal388(item);
  const profitUse=investmentProfitExpenseTotal389(item.id);
  const profit=Number(investmentDisplayProfit389(item)||0);
  const hasValuation=investmentHasValuation388(item);
  const closedDate=item.status==='closed'
    ?investmentClosedFallback399(item)
    :'';

  return `
    <div class="two-line-row investment-row-353 investment-history-clickable-394"
      role="button" tabindex="0"
      onclick="if(!event.target.closest('button,a,input,select,textarea'))openInvestmentHistory394('${item.id}')"
      onkeydown="if((event.key==='Enter'||event.key===' ')&&!event.target.closest('button,a,input,select,textarea')){event.preventDefault();openInvestmentHistory394('${item.id}')}">
      <div class="row-top">
        <span>
          <b>${esc(item.name)}</b>
          <span class="badge ${investmentTypeClass399(item.investmentType)}">
            ${esc(investmentTypeLabel353(item.investmentType))}
          </span>
          <span class="badge ${item.status==='active'?'income':'fixed'}">
            ${item.status==='active'?'진행 중':'회수 완료'}
          </span>
          ${item.status==='closed'
            ?`<span class="investment-closed-inline-399">완료일 ${esc(closedDate||'설정 필요')}</span>`
            :''
          }
        </span>
        <span class="investment-balance-388">잔금 ${won(remaining)}</span>
      </div>

      <div class="row-sub">
        <span class="investment-detail-353">
          총 투자액 ${won(total)} ·
          투자지출 ${won(expense)} ·
          총 회수 ${won(recovered)} ·
          현재 투자금 <b>${won(remaining)}</b>
          ${hasValuation?` · 현재 평가 ${won(item.currentValue)}`:''}
          ${profitUse
            ?` · <span class="investment-profit-use-389">투자수익 사용 ${won(profitUse)}</span>`
            :''
          }
          ${item.currentValueDate&&hasValuation
            ?`<br>현재 평가금액 기준일 ${esc(item.currentValueDate)}`
            :''
          }
          ${item.startDate?`<br>시작일 ${esc(item.startDate)}`:''}
          ${String(item.memo||'').trim()
            ?`<span class="investment-list-memo-399">${esc(String(item.memo).trim())}</span>`
            :''
          }
        </span>

        <span class="investment-row-actions-399">
          <span class="investment-row-profit-399 ${profit>0?'positive':profit<0?'negative':'zero'}">
            투자수익 <b>${investmentProfitText389(profit)}</b>
          </span>
          <span class="investment-row-buttons-399">
            <button type="button" class="small-btn primary"
              onclick="event.stopPropagation();openInvestmentExpense388('${item.id}')">지출</button>
            <button type="button" class="small-btn"
              onclick="event.stopPropagation();openInvestmentModal353('${item.id}')">수정</button>
            <button type="button" class="small-btn danger"
              onclick="event.stopPropagation();deleteInvestment353('${item.id}')">삭제</button>
          </span>
        </span>
      </div>
    </div>`;
}

function updateInvestmentListSummary399(rows){
  const summary=document.getElementById('investmentFilterSummary353');
  if(!summary)return;

  const active=rows.filter(item=>item.status==='active').length;
  const closed=rows.filter(item=>item.status==='closed').length;
  const balance=rows.reduce(
    (sum,item)=>sum+investmentRemainingPrincipal388(item),0
  );
  const profit=rows.reduce(
    (sum,item)=>sum+Number(investmentDisplayProfit389(item)||0),0
  );

  summary.innerHTML=`
    <span class="investment-summary-chip-353">검색 결과 <b>${rows.length}건</b></span>
    <span class="investment-summary-chip-353">진행 중 <b>${active}건</b></span>
    <span class="investment-summary-chip-353">회수 완료 <b>${closed}건</b></span>
    <span class="investment-summary-chip-353">잔금 <b>${won(balance)}</b></span>
    <span class="investment-summary-chip-353">
      손익 <b class="${profit>=0?'positive':'negative'}">${investmentProfitText389(profit)}</b>
    </span>`;
}

renderInvestments353=function(){
  state.investments=(state.investments||[])
    .map(normalizeInvestment355);

  ensureInvestmentFilterUI399();
  updateInvestmentStatusButtons399();

  // 투자 현황은 반드시 전체 투자 수치로 유지
  updateInvestmentOverview399();

  // 목록만 선택한 필터대로 표시
  const rows=filteredInvestments399();
  updateInvestmentListSummary399(rows);

  const list=document.getElementById('investmentList353');
  if(list){
    list.innerHTML=rows.length
      ?rows.map(investmentRowHtml399).join('')
      :'<div class="empty">선택한 필터에 맞는 투자건이 없습니다.</div>';
  }

  document.getElementById('completedInvestmentSummary397')?.remove();
};

installInvestmentSubmit399();
ensureInvestmentFilterUI399();
forceVersion399();
renderInvestments353();

window.addEventListener('load',()=>{
  forceVersion399();
  renderInvestments353();
  navigator.serviceWorker?.getRegistrations?.()
    .then(registrations=>registrations.forEach(registration=>registration.update()))
    .catch(()=>{});
});
;

/* ---- [63] v400-investment-filter-expense-script ---- */
// ===== 40차: 세 번째 손익 필터 유지 + 투자지출 상태 무관 검색 =====

// 39.9차는 렌더링할 때 손익 선택창의 option을 다시 만들면서
// 선택값이 전체 손익으로 초기화됐습니다. 선택값을 별도 보존합니다.
let investmentProfitFilterValue400='';

function forceVersion400(){
  document.title='가계부 52차';
  document.querySelectorAll('.version-pill')
    .forEach(element=>element.textContent='52차');

  const versionBox=[...document.querySelectorAll('.settings-box')]
    .find(box=>box.textContent.includes('현재 앱 버전'));
  if(versionBox){
    const paragraph=versionBox.querySelector('p');
    const badge=versionBox.querySelector('.badge');
    if(paragraph){
      paragraph.innerHTML=
        '<b>가계부 52차</b>가 적용되어 있습니다. '+
        '제목 옆의 차수와 이 표시가 같으면 최신 파일이 정상 적용된 상태입니다.';
    }
    if(badge)badge.textContent='현재 버전 52차';
  }
}

function preserveInvestmentProfitFilter400(){
  const select=document.getElementById('investmentProfitFilter398');
  if(!select)return;

  if(!investmentProfitFilterValue400){
    investmentProfitFilterValue400=select.value||'';
  }

  if(select.dataset.listener400!=='1'){
    select.dataset.listener400='1';
    select.addEventListener('change',()=>{
      investmentProfitFilterValue400=select.value||'';
      renderInvestments353();
    });
  }

  if(
    [...select.options].some(
      option=>option.value===investmentProfitFilterValue400
    )
  ){
    select.value=investmentProfitFilterValue400;
  }
}

// 39.9차 필터 UI를 실행한 뒤 손익 선택값을 복원합니다.
const ensureInvestmentFilterUIBefore400=ensureInvestmentFilterUI399;
ensureInvestmentFilterUI399=function(){
  const oldValue=
    document.getElementById('investmentProfitFilter398')?.value||
    investmentProfitFilterValue400||
    '';

  const result=ensureInvestmentFilterUIBefore400();

  investmentProfitFilterValue400=oldValue;
  preserveInvestmentProfitFilter400();
  return result;
};

// 초기화 버튼을 눌렀을 때만 손익 필터를 실제로 초기화합니다.
document.addEventListener('click',event=>{
  if(event.target?.id!=='investmentFilterReset398')return;
  investmentProfitFilterValue400='';
},true);

// 손익 필터는 DOM이 다시 만들어져도 보존된 값을 사용합니다.
const filteredInvestmentsBefore400=filteredInvestments399;
filteredInvestments399=function(){
  const select=document.getElementById('investmentProfitFilter398');
  if(select?.value!==undefined&&select.value!==investmentProfitFilterValue400){
    investmentProfitFilterValue400=select.value||'';
  }

  const type=document.getElementById('investmentTypeFilter353')?.value||'';
  const status=investmentStatus399();
  const itemId=document.getElementById('investmentItemFilter398')?.value||'';
  const profitFilter=investmentProfitFilterValue400||'';

  return (state.investments||[])
    .filter(item=>{
      if(type&&item.investmentType!==type)return false;
      if(status&&item.status!==status)return false;
      if(itemId&&item.id!==itemId)return false;

      const profit=Number(investmentDisplayProfit389(item)||0);
      if(profitFilter==='profit'&&profit<=0)return false;
      if(profitFilter==='loss'&&profit>=0)return false;
      if(profitFilter==='zero'&&profit!==0)return false;
      return true;
    })
    .sort((a,b)=>
      String(b.startDate||'').localeCompare(String(a.startDate||''))||
      String(a.name||'').localeCompare(String(b.name||''),'ko')
    );
};


// ─────────────────────────────────────────────
// 투자지출 검색: 투자 상태와 무관하게 전체 지출 표시
// ─────────────────────────────────────────────
function ensureInvestmentExpenseFilters400(){
  ensureInvestmentExpenseUI388();

  const section=document.getElementById('investmentExpenseSection388');
  const body=section?.querySelector(':scope > .collapse-body-320');
  const summary=document.getElementById('investmentExpenseSummary388');
  if(!section||!body||!summary)return;

  const subtitle=section.querySelector('.section-head .subtle');
  if(subtitle){
    subtitle.textContent=
      '진행 중·회수 완료 여부와 상관없이 모든 투자지출을 투자건과 날짜별로 검색합니다.';
  }

  let filters=document.getElementById('investmentExpenseFilters400');
  if(!filters){
    filters=document.createElement('div');
    filters.id='investmentExpenseFilters400';
    filters.className='investment-expense-filters-400';
    filters.innerHTML=`
      <div>
        <label>투자건</label>
        <select id="investmentExpenseInvestmentFilter400"></select>
      </div>
      <div>
        <label>시작일</label>
        <input id="investmentExpenseStart400" type="date">
      </div>
      <div>
        <label>종료일</label>
        <input id="investmentExpenseEnd400" type="date">
      </div>
      <div class="investment-expense-reset-400">
        <label>&nbsp;</label>
        <button type="button" class="small-btn"
          id="investmentExpenseReset400">검색 초기화</button>
      </div>`;
    body.insertBefore(filters,summary);
  }

  let filterSummary=document.getElementById(
    'investmentExpenseFilterSummary400'
  );
  if(!filterSummary){
    filterSummary=document.createElement('div');
    filterSummary.id='investmentExpenseFilterSummary400';
    filterSummary.className='investment-expense-summary-400';
    summary.insertAdjacentElement('afterend',filterSummary);
  }

  const select=document.getElementById(
    'investmentExpenseInvestmentFilter400'
  );
  const selected=select?.value||'';

  if(select){
    select.innerHTML=
      '<option value="">전체 투자건</option>'+
      (state.investments||[])
        .slice()
        .sort((a,b)=>
          String(a.name||'').localeCompare(String(b.name||''),'ko')
        )
        .map(item=>
          `<option value="${esc(item.id)}">`+
          `${esc(item.name)} · `+
          `${item.status==='closed'?'회수 완료':'진행 중'}`+
          `</option>`
        ).join('');

    if(
      selected&&
      [...select.options].some(option=>option.value===selected)
    ){
      select.value=selected;
    }
  }

  [
    'investmentExpenseInvestmentFilter400',
    'investmentExpenseStart400',
    'investmentExpenseEnd400'
  ].forEach(id=>{
    const element=document.getElementById(id);
    if(element&&element.dataset.listener400!=='1'){
      element.dataset.listener400='1';
      element.addEventListener('change',renderInvestmentExpenses388);
    }
  });

  const reset=document.getElementById('investmentExpenseReset400');
  if(reset&&reset.dataset.listener400!=='1'){
    reset.dataset.listener400='1';
    reset.addEventListener('click',()=>{
      document.getElementById(
        'investmentExpenseInvestmentFilter400'
      ).value='';
      document.getElementById('investmentExpenseStart400').value='';
      document.getElementById('investmentExpenseEnd400').value='';
      renderInvestmentExpenses388();
    });
  }
}

function filteredInvestmentExpenses400(){
  const investmentId=document.getElementById(
    'investmentExpenseInvestmentFilter400'
  )?.value||'';

  let start=document.getElementById('investmentExpenseStart400')?.value||'';
  let end=document.getElementById('investmentExpenseEnd400')?.value||'';

  if(start&&end&&start>end)[start,end]=[end,start];

  return (state.investmentExpenses||[])
    .filter(row=>{
      // 투자 상태는 필터 조건에 절대 포함하지 않습니다.
      if(investmentId&&row.investmentId!==investmentId)return false;
      if(start&&(row.date||'')<start)return false;
      if(end&&(row.date||'')>end)return false;
      return true;
    })
    .sort((a,b)=>
      String(b.date||'').localeCompare(String(a.date||''))||
      String(b.id||'').localeCompare(String(a.id||''))
    );
}

renderInvestmentExpenses388=function(){
  ensureInvestmentExpenseState388();
  ensureInvestmentExpenseFilters400();

  const rows=filteredInvestmentExpenses400();
  const summary=document.getElementById('investmentExpenseSummary388');
  const filterSummary=document.getElementById(
    'investmentExpenseFilterSummary400'
  );
  const list=document.getElementById('investmentExpenseList388');
  if(!summary||!filterSummary||!list)return;

  const allRows=state.investmentExpenses||[];
  const total=rows.reduce(
    (sum,row)=>sum+Number(row.amount||0),0
  );
  const allTotal=allRows.reduce(
    (sum,row)=>sum+Number(row.amount||0),0
  );
  const closedCount=rows.filter(row=>
    state.investments
      .find(item=>item.id===row.investmentId)
      ?.status==='closed'
  ).length;

  summary.innerHTML=
    `전체 투자지출 <b>${won(allTotal)}</b> · ${allRows.length}건`;

  filterSummary.innerHTML=`
    <span class="investment-expense-summary-chip-400">
      검색 결과 <b>${rows.length}건</b>
    </span>
    <span class="investment-expense-summary-chip-400">
      검색 합계 <b>${won(total)}</b>
    </span>
    <span class="investment-expense-summary-chip-400">
      회수 완료 투자 지출 <b>${closedCount}건</b>
    </span>`;

  list.innerHTML=rows.length
    ?rows.map(row=>{
      const investment=(state.investments||[])
        .find(item=>item.id===row.investmentId);
      const statusText=investment?.status==='closed'
        ?'회수 완료'
        :'진행 중';
      const statusClass=investment?.status==='closed'
        ?'fixed'
        :'income';

      return `<div class="two-line-row investment-expense-row-400">
        <div class="row-top">
          <span>
            <b>${esc(investment?.name||'삭제된 투자')}</b>
            <span class="badge ${statusClass}">${statusText}</span>
            · ${esc(row.description||'투자지출')}
          </span>
          <span class="negative">-${won(row.amount)}</span>
        </div>
        <div class="row-sub">
          <span>
            ${esc(row.date||'')} ·
            <span class="investment-expense-source-388">
              ${esc(investmentExpensePaymentLabel388(row))}
            </span>
            ${row.memo
              ?`<span class="investment-expense-linked-388">${esc(row.memo)}</span>`
              :''
            }
          </span>
          <span>
            <button type="button" class="small-btn"
              onclick="openInvestmentExpense388('${row.investmentId}','${row.id}')">
              수정
            </button>
            <button type="button" class="small-btn danger"
              onclick="deleteInvestmentExpense388('${row.id}')">
              삭제
            </button>
          </span>
        </div>
      </div>`;
    }).join('')
    :'<div class="investment-expense-empty-400">선택한 조건의 투자지출이 없습니다.</div>';

};

// 투자지출 저장·삭제 후 검색목록도 즉시 갱신
const saveInvestmentExpenseBefore400=saveInvestmentExpense388;
saveInvestmentExpense388=function(event){
  const result=saveInvestmentExpenseBefore400(event);
  setTimeout(()=>{
    renderInvestmentExpenses388();
  },0);
  return result;
};

const deleteInvestmentExpenseBefore400=deleteInvestmentExpense388;
deleteInvestmentExpense388=function(id){
  const result=deleteInvestmentExpenseBefore400(id);
  setTimeout(renderInvestmentExpenses388,0);
  return result;
};

// 투자 목록 렌더 후 손익 선택값을 다시 적용
const renderInvestmentsBefore400=renderInvestments353;
renderInvestments353=function(){
  const selectedProfit=
    document.getElementById('investmentProfitFilter398')?.value||
    investmentProfitFilterValue400||
    '';

  investmentProfitFilterValue400=selectedProfit;
  const result=renderInvestmentsBefore400();

  preserveInvestmentProfitFilter400();
  const select=document.getElementById('investmentProfitFilter398');
  if(select)select.value=investmentProfitFilterValue400;

  return result;
};

forceVersion400();
ensureInvestmentExpenseFilters400();
preserveInvestmentProfitFilter400();
renderInvestments353();
renderInvestmentExpenses388();

window.addEventListener('load',()=>{
  forceVersion400();
  ensureInvestmentExpenseFilters400();
  preserveInvestmentProfitFilter400();
  renderInvestments353();
  renderInvestmentExpenses388();
});
;

/* ---- [64] v401-budget-rollover-script ---- */
// ===== 40.1차: 월말 예산 이월 선택 =====

function forceVersion401(){
  document.title='가계부 52차';
  document.querySelectorAll('.version-pill')
    .forEach(element=>element.textContent='52차');

  const versionBox=[...document.querySelectorAll('.settings-box')]
    .find(box=>box.textContent.includes('현재 앱 버전'));
  if(versionBox){
    const paragraph=versionBox.querySelector('p');
    const badge=versionBox.querySelector('.badge');
    if(paragraph){
      paragraph.innerHTML=
        '<b>가계부 52차</b>가 적용되어 있습니다. '+
        '제목 옆의 차수와 이 표시가 같으면 최신 파일이 정상 적용된 상태입니다.';
    }
    if(badge)badge.textContent='현재 버전 52차';
  }
}

function firstBudgetRolloverMonth401(){
  const current=currentMonth();
  const day=Number(today().slice(8))||1;
  return day<=5?addMonths(current,-1):current;
}

function ensureBudgetRolloverState401(){
  state.monthlyBudgetCarryovers401=
    state.monthlyBudgetCarryovers401&&
    typeof state.monthlyBudgetCarryovers401==='object'
      ?state.monthlyBudgetCarryovers401
      :{};

  state.monthlyBudgetRolloverDecisions401=
    state.monthlyBudgetRolloverDecisions401&&
    typeof state.monthlyBudgetRolloverDecisions401==='object'
      ?state.monthlyBudgetRolloverDecisions401
      :{};

  state.budgetRolloverStartMonth401=
    state.budgetRolloverStartMonth401||
    firstBudgetRolloverMonth401();
}

// 다음 실행에서도 새 필드를 잃지 않도록 정규화 과정에 포함합니다.
const normalizeStateBefore401=normalizeState;
normalizeState=function(raw){
  const normalized=normalizeStateBefore401(raw);
  normalized.monthlyBudgetCarryovers401=
    raw?.monthlyBudgetCarryovers401&&
    typeof raw.monthlyBudgetCarryovers401==='object'
      ?{...raw.monthlyBudgetCarryovers401}
      :{};
  normalized.monthlyBudgetRolloverDecisions401=
    raw?.monthlyBudgetRolloverDecisions401&&
    typeof raw.monthlyBudgetRolloverDecisions401==='object'
      ?{...raw.monthlyBudgetRolloverDecisions401}
      :{};
  normalized.budgetRolloverStartMonth401=
    raw?.budgetRolloverStartMonth401||
    firstBudgetRolloverMonth401();
  return normalized;
};

// 페이지 초기에 이미 정규화되어 사라진 값을 로컬 저장본에서 다시 복원합니다.
try{
  const raw401=JSON.parse(localStorage.getItem(STORE_KEY)||'null');
  if(raw401){
    state.monthlyBudgetCarryovers401=
      raw401.monthlyBudgetCarryovers401&&
      typeof raw401.monthlyBudgetCarryovers401==='object'
        ?{...raw401.monthlyBudgetCarryovers401}
        :{};
    state.monthlyBudgetRolloverDecisions401=
      raw401.monthlyBudgetRolloverDecisions401&&
      typeof raw401.monthlyBudgetRolloverDecisions401==='object'
        ?{...raw401.monthlyBudgetRolloverDecisions401}
        :{};
    state.budgetRolloverStartMonth401=
      raw401.budgetRolloverStartMonth401||
      firstBudgetRolloverMonth401();
  }
}catch(error){
  console.warn('월말 예산 이월 복원 실패',error);
}

ensureBudgetRolloverState401();

function budgetCarryoverInto401(month){
  ensureBudgetRolloverState401();
  return Number(state.monthlyBudgetCarryovers401[month]||0);
}

function withBudgetCarryover401(base,month){
  if(!base||base.budgetCarryoverApplied401)return base;
  const carryover=budgetCarryoverInto401(month);
  return {
    ...base,
    budgetCarryoverApplied401:true,
    budgetCarryover401:carryover,
    budgetBase:Number(base.budgetBase||0)+carryover,
    remainingBudget:Number(base.remainingBudget||0)+carryover
  };
}

// 월 요약·예산 상세·상단 날짜 기준 모두 동일하게 이월액 반영
const monthSummaryBefore401=monthSummary;
monthSummary=function(month){
  return withBudgetCarryover401(
    monthSummaryBefore401(month),
    month
  );
};

const budgetMetricsBefore401=budgetMetrics27;
budgetMetrics27=function(month){
  return withBudgetCarryover401(
    budgetMetricsBefore401(month),
    month
  );
};

const mainDateMetricsBefore401=mainDateMetrics361;
mainDateMetrics361=function(){
  const base=mainDateMetricsBefore401();
  return base
    ?withBudgetCarryover401(base,base.month)
    :base;
};

// 상단 예산 설명에 실제 이월 반영액 표시
const renderTopBefore401=renderTop;
renderTop=function(){
  const result=renderTopBefore401();
  const month=document.getElementById('mainMonth')?.value||currentMonth();
  const carryover=budgetCarryoverInto401(month);
  const note=document.getElementById('statBudgetSub');

  note?.querySelector('.budget-rollover-note-401')?.remove();

  if(carryover&&note){
    const badge=document.createElement('span');
    badge.className='budget-rollover-note-401';
    badge.textContent=
      `전월 이월 ${carryover>0?'+':'-'}${won(Math.abs(carryover))}`;
    note.appendChild(badge);
  }
  return result;
};

function monthEndDate401(month){
  const [year,number]=String(month).split('-').map(Number);
  const day=new Date(year,number,0).getDate();
  return `${month}-${String(day).padStart(2,'0')}`;
}

function monthLabel401(month){
  return `${Number(month.slice(5,7))}월`;
}

function pendingBudgetRollover401(){
  ensureBudgetRolloverState401();

  const start=state.budgetRolloverStartMonth401;
  const current=currentMonth();
  const todayText=today();
  let month=start;
  let guard=0;

  while(month<=current&&guard++<240){
    const decided=state.monthlyBudgetRolloverDecisions401[month];
    const eligible=todayText>=monthEndDate401(month);

    if(!decided&&eligible){
      const metrics=budgetMetrics27(month);
      const amount=Number(metrics?.remainingBudget||0);

      // 남음 또는 초과가 있을 때만 선택 알림을 표시합니다.
      if(amount!==0){
        return {
          sourceMonth:month,
          targetMonth:addMonths(month,1),
          amount
        };
      }
    }

    month=addMonths(month,1);
  }

  return null;
}

function ensureBudgetRolloverReminder401(){
  let section=document.getElementById('budgetRolloverReminder401');
  if(section)return section;

  section=document.createElement('section');
  section.id='budgetRolloverReminder401';
  section.className='budget-rollover-reminder-401';
  section.hidden=true;
  section.setAttribute('aria-live','assertive');

  const transfer=document.getElementById('transferReminder365');
  if(transfer){
    transfer.insertAdjacentElement('beforebegin',section);
  }else{
    document.querySelector('.app-shell')?.prepend(section);
  }

  return section;
}

function renderBudgetRolloverReminder401(){
  const section=ensureBudgetRolloverReminder401();
  if(!section)return;

  const pending=pendingBudgetRollover401();
  if(!pending){
    section.hidden=true;
    section.innerHTML='';
    return;
  }

  const dismissed=sessionStorage.getItem(
    `budgetRolloverDismissed401:${pending.sourceMonth}`
  )==='1';

  if(dismissed){
    section.hidden=true;
    return;
  }

  const positive=pending.amount>0;
  const amountText=
    `${positive?'남은 예산':'초과 예산'} ${won(Math.abs(pending.amount))}`;
  const targetEffect=
    `${pending.targetMonth.slice(0,4)}년 `+
    `${Number(pending.targetMonth.slice(5,7))}월 예산에 `+
    `${pending.amount>0?'+':'-'}${won(Math.abs(pending.amount))}`;

  section.hidden=false;
  section.dataset.sourceMonth401=pending.sourceMonth;
  section.innerHTML=`
    <div class="budget-rollover-head-401">
      <span class="budget-rollover-icon-401" aria-hidden="true">🔔</span>
      <div class="budget-rollover-copy-401">
        <b>${monthLabel401(pending.sourceMonth)} 예산을 마감할까요?</b>
        <p>
          전액 이월하면 ${targetEffect}이 반영됩니다.
          말일의 최종 거래를 입력한 뒤 선택해주세요.
        </p>
      </div>
      <span class="budget-rollover-amount-401">${amountText}</span>
    </div>
    <div class="budget-rollover-actions-401">
      <button type="button" class="small-btn carry-401"
        onclick="decideBudgetRollover401('${pending.sourceMonth}',true)">
        전액 이월
      </button>
      <button type="button" class="small-btn"
        onclick="decideBudgetRollover401('${pending.sourceMonth}',false)">
        이월 안 함
      </button>
      <button type="button" class="small-btn"
        onclick="dismissBudgetRollover401('${pending.sourceMonth}')">
        나중에
      </button>
    </div>`;
}

function decideBudgetRollover401(sourceMonth,carry){
  ensureBudgetRolloverState401();

  const metrics=budgetMetrics27(sourceMonth);
  const amount=Number(metrics?.remainingBudget||0);
  const targetMonth=addMonths(sourceMonth,1);

  state.monthlyBudgetRolloverDecisions401[sourceMonth]={
    decision:carry?'carry':'reset',
    amount,
    targetMonth,
    decidedAt:today()
  };

  if(carry){
    state.monthlyBudgetCarryovers401[targetMonth]=amount;
  }else{
    delete state.monthlyBudgetCarryovers401[targetMonth];
  }

  sessionStorage.removeItem(
    `budgetRolloverDismissed401:${sourceMonth}`
  );

  saveState();
}

function dismissBudgetRollover401(sourceMonth){
  sessionStorage.setItem(
    `budgetRolloverDismissed401:${sourceMonth}`,
    '1'
  );
  renderBudgetRolloverReminder401();
}

// 백업에도 월말 이월 선택을 포함합니다.
const buildBackupBefore401=buildBackup27;
buildBackup27=function(scope='all'){
  ensureBudgetRolloverState401();
  const data=buildBackupBefore401(scope);

  if(scope==='all'||scope==='budget'){
    data.state=data.state||{};
    data.state.monthlyBudgetCarryovers401=
      JSON.parse(JSON.stringify(state.monthlyBudgetCarryovers401));
    data.state.monthlyBudgetRolloverDecisions401=
      JSON.parse(JSON.stringify(state.monthlyBudgetRolloverDecisions401));
    data.state.budgetRolloverStartMonth401=
      state.budgetRolloverStartMonth401;
    data.includedKeys=Object.keys(data.state);

    if(typeof stateCounts27==='function'){
      data.counts=stateCounts27(data.state);
    }
    if(
      typeof checksum27==='function'&&
      typeof stableStringify27==='function'
    ){
      data.checksum=checksum27(stableStringify27(data.state));
    }
  }

  data.backupVersion="42";
  return data;
};

const saveStateBefore401=saveState;
saveState=function(){
  ensureBudgetRolloverState401();
  return saveStateBefore401();
};

const renderAllBefore401=renderAll;
renderAll=function(){
  ensureBudgetRolloverState401();
  const result=renderAllBefore401();
  renderBudgetRolloverReminder401();
  return result;
};

// 앱 시작 시 중간 계산값을 보여주지 않고 최종 로딩 후 한 번에 표시
function releaseBudgetSplash401(){
  const splash=document.getElementById('appSplash');
  if(!splash)return;
  splash.classList.add('budget-ready-401');
  requestAnimationFrame(()=>{
    splash.classList.add('hidden');
  });
}

function waitForStableBudget401(){
  const started=Date.now();
  const timer=setInterval(()=>{
    const localOnlyReady=
      Boolean(firebaseAuth)&&
      !currentFirebaseUser;
    const cloudReady=Boolean(cloudInitialized);
    const timeout=Date.now()-started>=3500;

    if(cloudReady||localOnlyReady||timeout){
      clearInterval(timer);
      renderAll();
      releaseBudgetSplash401();
    }
  },100);
}

forceVersion401();
ensureBudgetRolloverReminder401();
renderBudgetRolloverReminder401();

window.addEventListener('load',()=>{
  forceVersion401();
  waitForStableBudget401();
});

document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='visible'){
    renderBudgetRolloverReminder401();
  }
});
;

/* ---- [65] v402-monthly-budget-history-script ---- */
// ===== 40.2차: 월별 예산 내역 + 원하는 월로 이월 =====

function forceVersion402(){
  document.title='가계부 52차';
  document.querySelectorAll('.version-pill')
    .forEach(element=>element.textContent='52차');

  const versionBox=[...document.querySelectorAll('.settings-box')]
    .find(box=>box.textContent.includes('현재 앱 버전'));
  if(versionBox){
    const paragraph=versionBox.querySelector('p');
    const badge=versionBox.querySelector('.badge');
    if(paragraph){
      paragraph.innerHTML=
        '<b>가계부 52차</b>가 적용되어 있습니다. '+
        '제목 옆의 차수와 이 표시가 같으면 최신 파일이 정상 적용된 상태입니다.';
    }
    if(badge)badge.textContent='현재 버전 52차';
  }
}

function signedBudgetWon402(value){
  const amount=Number(value||0);
  return `${amount<0?'-':''}${won(Math.abs(amount))}`;
}

function budgetDecision402(month){
  ensureBudgetRolloverState401();
  return state.monthlyBudgetRolloverDecisions401?.[month]||null;
}

function normalizedBudgetDecision402(month){
  const decision=budgetDecision402(month);
  if(!decision)return null;

  const type=
    decision.decision==='carry'
      ?'carry'
      :'reset';

  return {
    ...decision,
    decision:type,
    targetMonth:
      decision.targetMonth||
      addMonths(month,1),
    amount:Number(decision.amount||0)
  };
}

// 이월액은 저장된 단일 값이 아니라 월별 처리기록을 합산해 계산합니다.
// 여러 달의 잔액을 같은 달로 이월해도 모두 합산됩니다.
budgetCarryoverInto401=function(month){
  ensureBudgetRolloverState401();

  const decisions=state.monthlyBudgetRolloverDecisions401||{};
  const derived=Object.entries(decisions)
    .reduce((sum,[source,raw])=>{
      const decision=normalizedBudgetDecision402(source);
      if(
        decision?.decision==='carry'&&
        decision.targetMonth===month
      ){
        return sum+Number(decision.amount||0);
      }
      return sum;
    },0);

  // 이전 40.1차에서 결정정보 없이 이월액만 저장된 자료도 보존합니다.
  const hasDerived=Object.entries(decisions).some(([source])=>{
    const decision=normalizedBudgetDecision402(source);
    return decision?.decision==='carry'&&decision.targetMonth===month;
  });

  return hasDerived
    ?derived
    :Number(state.monthlyBudgetCarryovers401?.[month]||0);
};

function incomingBudgetSources402(month){
  const rows=[];

  Object.entries(state.monthlyBudgetRolloverDecisions401||{})
    .forEach(([source])=>{
      const decision=normalizedBudgetDecision402(source);
      if(
        decision?.decision==='carry'&&
        decision.targetMonth===month
      ){
        rows.push({
          sourceMonth:source,
          amount:Number(decision.amount||0)
        });
      }
    });

  return rows.sort((a,b)=>a.sourceMonth.localeCompare(b.sourceMonth));
}

function budgetMonthSnapshot402(month){
  const metrics=budgetMetrics27(month);
  const incoming=budgetCarryoverInto401(month);
  const opening=Number(metrics?.budgetBase||0);
  const baseBeforeCarry=opening-incoming;
  const ending=Number(metrics?.remainingBudget||0);
  const decision=normalizedBudgetDecision402(month);
  const endReached=today()>=monthEndDate401(month);

  let status='미처리';
  let tone='expense';

  if(ending===0){
    status='처리 불필요';
    tone='fixed';
  }else if(decision?.decision==='carry'){
    status=`${decision.targetMonth}로 ${signedBudgetWon402(decision.amount)} 이월`;
    tone='income';
  }else if(decision?.decision==='reset'){
    status='이월 안 함으로 마감';
    tone='fixed';
  }else if(!endReached){
    status='월말 전 · 미처리';
    tone='card';
  }

  return {
    month,
    metrics,
    incoming,
    opening,
    baseBeforeCarry,
    ending,
    decision,
    status,
    tone,
    endReached
  };
}

function budgetHistoryMonths402(){
  const months=new Set([currentMonth()]);

  Object.keys(state.monthlyBudgets||{}).forEach(month=>months.add(month));
  Object.keys(state.monthlyBudgetRolloverDecisions401||{})
    .forEach(month=>months.add(month));

  Object.values(state.monthlyBudgetRolloverDecisions401||{})
    .forEach(decision=>{
      if(decision?.targetMonth)months.add(decision.targetMonth);
    });

  (state.purchases||[]).forEach(row=>{
    if(row.date)months.add(row.date.slice(0,7));
  });
  (state.cashflows||[]).forEach(row=>{
    if(row.date)months.add(row.date.slice(0,7));
  });
  (state.recurringItems||[]).forEach(row=>{
    if(row.startMonth)months.add(row.startMonth);
  });

  let cursor=currentMonth();
  for(let index=0;index<11;index++){
    months.add(cursor);
    cursor=addMonths(cursor,-1);
  }

  return [...months]
    .filter(month=>/^\d{4}-\d{2}$/.test(month))
    .sort()
    .reverse();
}

function budgetTargetMonthOptions402(sourceMonth,selected=''){
  let month=addMonths(sourceMonth,1);
  const options=[];

  for(let index=0;index<24;index++){
    options.push(
      `<option value="${month}" ${month===selected?'selected':''}>`+
      `${month.slice(0,4)}년 ${Number(month.slice(5,7))}월`+
      `</option>`
    );
    month=addMonths(month,1);
  }

  return options.join('');
}


// ─────────────────────────────────────────────
// 예산 탭에 '월별 예산' 메뉴 추가
// ─────────────────────────────────────────────
function ensureBudgetHistoryPanel402(){
  const subtabs=document.querySelector('#budget .subtabs');
  const purposePanel=document.getElementById('budgetPurposePanel');
  if(!subtabs||!purposePanel)return null;

  let button=document.querySelector('[data-budget-tab="history"]');
  if(!button){
    button=document.createElement('button');
    button.type='button';
    button.className='subtab';
    button.dataset.budgetTab='history';
    button.textContent='월별 예산';
    button.onclick=()=>switchBudgetTab('history');
    subtabs.appendChild(button);
  }

  let panel=document.getElementById('budgetHistoryPanel402');
  if(!panel){
    panel=document.createElement('div');
    panel.id='budgetHistoryPanel402';
    panel.className='budget-subpanel';
    panel.innerHTML=`
      <div class="budget-history-toolbar-402">
        <div>
          <h2>월별 예산 내역</h2>
          <div class="subtle" style="margin-top:5px">
            월초예산, 월말잔액, 이월 처리상태를 확인하고 원하는 달로 이월할 수 있습니다.
          </div>
        </div>
        <button type="button" class="small-btn"
          onclick="renderBudgetHistory402()">새로고침</button>
      </div>
      <div class="budget-history-list-402" id="budgetHistoryList402"></div>`;
    purposePanel.insertAdjacentElement('afterend',panel);
  }

  return panel;
}

const switchBudgetTabBefore402=switchBudgetTab;
switchBudgetTab=function(id){
  if(id!=='history'){
    switchBudgetTabBefore402(id);
  }

  document.querySelectorAll('[data-budget-tab]')
    .forEach(button=>{
      button.classList.toggle(
        'active',
        button.dataset.budgetTab===id
      );
    });

  document.getElementById('budgetPersonalPanel')
    ?.classList.toggle('active',id==='personal');
  document.getElementById('budgetPurposePanel')
    ?.classList.toggle('active',id==='purpose');
  document.getElementById('budgetHistoryPanel402')
    ?.classList.toggle('active',id==='history');

  if(id==='history')renderBudgetHistory402();
};

function budgetHistoryRow402(snapshot){
  const decision=snapshot.decision;
  const changedAfterDecision=
    decision&&
    Number(decision.amount||0)!==Number(snapshot.ending||0);

  return `
    <button type="button" class="budget-history-row-402"
      onclick="openBudgetMonthDetail402('${snapshot.month}')">
      <span class="budget-history-month-402">
        ${snapshot.month.slice(0,4)}년 ${Number(snapshot.month.slice(5,7))}월
      </span>

      <span class="budget-history-value-402 budget-history-start-402">
        <small>월초예산</small>
        <b>${signedBudgetWon402(snapshot.opening)}</b>
      </span>

      <span class="budget-history-value-402 budget-history-end-402">
        <small>월말잔액</small>
        <b class="${snapshot.ending<0?'negative':'positive'}">
          ${signedBudgetWon402(snapshot.ending)}
        </b>
      </span>

      <span class="budget-history-status-402">
        <span class="badge ${snapshot.tone}">${esc(snapshot.status)}</span>
        ${changedAfterDecision
          ?'<span class="negative">처리 후 예산내역 변경됨</span>'
          :''
        }
      </span>

      <span class="budget-history-open-402">›</span>
    </button>`;
}

function renderBudgetHistory402(){
  ensureBudgetHistoryPanel402();

  const list=document.getElementById('budgetHistoryList402');
  if(!list)return;

  const months=budgetHistoryMonths402();
  list.innerHTML=months.length
    ?months.map(month=>budgetHistoryRow402(
        budgetMonthSnapshot402(month)
      )).join('')
    :'<div class="empty">표시할 월별 예산 내역이 없습니다.</div>';
}


// ─────────────────────────────────────────────
// 월별 예산 세부내역
// ─────────────────────────────────────────────
function ensureBudgetMonthDetailModal402(){
  let dialog=document.getElementById('budgetMonthDetailModal402');
  if(dialog)return dialog;

  dialog=document.createElement('dialog');
  dialog.id='budgetMonthDetailModal402';
  dialog.innerHTML=`
    <div class="modal">
      <div class="modal-head">
        <h2 id="budgetMonthDetailTitle402">월별 예산 세부내역</h2>
        <button type="button" class="icon-btn"
          onclick="closeDialog('budgetMonthDetailModal402')"
          aria-label="닫기">×</button>
      </div>

      <div class="budget-detail-summary-402"
        id="budgetMonthDetailSummary402"></div>

      <div class="budget-processing-box-402"
        id="budgetMonthProcessing402"></div>

      <div class="budget-detail-section-title-402">예산 반영 세부내역</div>
      <div class="budget-detail-list-402"
        id="budgetMonthDetailList402"></div>

      <div class="form-actions">
        <button type="button" class="ghost-btn"
          onclick="closeDialog('budgetMonthDetailModal402')">닫기</button>
      </div>
    </div>`;
  document.body.appendChild(dialog);
  return dialog;
}

function budgetDetailRows402(month){
  const rows=[];

  incomingBudgetSources402(month).forEach(source=>{
    rows.push({
      date:`${month}-01`,
      kind:'이월',
      title:`${source.sourceMonth} 예산 이월`,
      detail:'월초예산에 반영',
      amount:Number(source.amount||0),
      editKind:'',
      id:''
    });
  });

  (state.purchases||[])
    .filter(row=>
      (row.date||'').slice(0,7)===month&&
      (row.budgetSource||'personal')==='personal'&&
      !row.excludeFromExpense388
    )
    .forEach(row=>{
      const amount=cardBudgetSpend368(row);
      if(!amount)return;

      rows.push({
        date:row.date||`${month}-01`,
        kind:'카드지출',
        title:row.merchant||'카드 사용',
        detail:
          `${cardById(row.cardId)?.name||'카드'} · `+
          `${categoryDisplay(
            row.majorCategory,
            row.subCategory,
            row.majorCategoryId
          )}`+
          `${row.memo?` · ${row.memo}`:''}`,
        amount:-amount,
        editKind:'purchase',
        id:row.id
      });
    });

  (state.cashflows||[])
    .filter(row=>
      row.type==='expense'&&
      (row.date||'').slice(0,7)===month&&
      (row.budgetSource||'personal')==='personal'&&
      !row.excludeFromExpense388
    )
    .forEach(row=>{
      rows.push({
        date:row.date||`${month}-01`,
        kind:'통장지출',
        title:row.description||'통장 지출',
        detail:
          `${accountById(row.accountId)?.name||'통장'} · `+
          `${categoryDisplay(
            row.majorCategory,
            row.subCategory,
            row.majorCategoryId
          )}`+
          `${row.memo?` · ${row.memo}`:''}`,
        amount:-Number(row.amount||0),
        editKind:'cashflow',
        id:row.id
      });
    });

  (state.recurringItems||[])
    .filter(row=>
      row.type==='savings'&&
      row.active!==false&&
      (!row.startMonth||row.startMonth<=month)&&
      (!row.endMonth||row.endMonth>=month)
    )
    .forEach(row=>{
      rows.push({
        date:`${month}-${String(
          Math.min(
            Number(row.day||1),
            daysInMonth(month)
          )
        ).padStart(2,'0')}`,
        kind:'저축예정',
        title:row.description||'고정저축',
        detail:
          `${accountById(row.accountId)?.name||'출금통장'} → `+
          `${accountById(row.targetAccountId)?.name||'입금통장'}`,
        amount:-Number(row.amount||0),
        editKind:'recurring',
        id:row.id
      });
    });

  return rows.sort((a,b)=>
    String(a.date||'').localeCompare(String(b.date||''))||
    String(a.title||'').localeCompare(String(b.title||''),'ko')
  );
}

function editBudgetDetailRow402(kind,id){
  closeDialog('budgetMonthDetailModal402');
  if(kind==='purchase')editPurchase(id);
  if(kind==='cashflow')editCashflow(id);
  if(kind==='recurring')editRecurring(id);
}

function renderBudgetProcessing402(snapshot){
  const decision=snapshot.decision;
  const selectedTarget=
    decision?.targetMonth||
    addMonths(snapshot.month,1);
  const changedAfterDecision=
    decision&&
    Number(decision.amount||0)!==Number(snapshot.ending||0);

  return `
    <div class="budget-processing-title-402">
      <b>월말잔액 처리</b>
      <span class="badge ${snapshot.tone}">${esc(snapshot.status)}</span>
    </div>

    <div class="budget-processing-fields-402">
      <select id="budgetDetailTargetMonth402"
        aria-label="이월할 월"
        ${snapshot.ending===0?'disabled':''}>
        ${budgetTargetMonthOptions402(
          snapshot.month,
          selectedTarget
        )}
      </select>

      <button type="button" class="small-btn primary"
        ${snapshot.ending===0?'disabled':''}
        onclick="decideBudgetRollover402('${snapshot.month}',true,'budgetDetailTargetMonth402')">
        전액 이월
      </button>

      <button type="button" class="small-btn"
        ${snapshot.ending===0?'disabled':''}
        onclick="decideBudgetRollover402('${snapshot.month}',false)">
        이월 안 함
      </button>

      <button type="button" class="small-btn danger"
        ${decision?'':'disabled'}
        onclick="clearBudgetRolloverDecision402('${snapshot.month}')">
        미처리로 변경
      </button>
    </div>

    ${changedAfterDecision
      ?`<div class="budget-decision-warning-402">
          처리 당시 금액 ${signedBudgetWon402(decision.amount)}과
          현재 월말잔액 ${signedBudgetWon402(snapshot.ending)}이 다릅니다.
          다시 전액 이월 또는 이월 안 함을 선택하면 최신 금액으로 갱신됩니다.
        </div>`
      :''
    }`;
}

function openBudgetMonthDetail402(month){
  ensureBudgetMonthDetailModal402();

  const snapshot=budgetMonthSnapshot402(month);
  const metrics=snapshot.metrics;
  const rows=budgetDetailRows402(month);

  document.getElementById('budgetMonthDetailTitle402').textContent=
    `${month.slice(0,4)}년 ${Number(month.slice(5,7))}월 예산 세부내역`;

  document.getElementById('budgetMonthDetailSummary402').innerHTML=`
    <div class="budget-detail-card-402">
      <span>기본 월 예산</span>
      <b>${signedBudgetWon402(snapshot.baseBeforeCarry)}</b>
    </div>
    <div class="budget-detail-card-402">
      <span>받은 이월액</span>
      <b class="${snapshot.incoming<0?'negative':'positive'}">
        ${signedBudgetWon402(snapshot.incoming)}
      </b>
    </div>
    <div class="budget-detail-card-402">
      <span>월초예산</span>
      <b>${signedBudgetWon402(snapshot.opening)}</b>
    </div>
    <div class="budget-detail-card-402">
      <span>생활비 사용</span>
      <b>${won(metrics.personalSpent)}</b>
    </div>
    <div class="budget-detail-card-402">
      <span>저축 배정(고정·일회성)</span>
      <b>${won(metrics.savingsPlanned)}</b>
    </div>
    <div class="budget-detail-card-402">
      <span>월말잔액</span>
      <b class="${snapshot.ending<0?'negative':'positive'}">
        ${signedBudgetWon402(snapshot.ending)}
      </b>
    </div>`;

  document.getElementById('budgetMonthProcessing402').innerHTML=
    renderBudgetProcessing402(snapshot);

  const list=document.getElementById('budgetMonthDetailList402');
  list.innerHTML=rows.length
    ?rows.map(row=>`
      <div class="budget-detail-row-402">
        <span class="detail-date-402">${esc(row.date||'')}</span>
        <span class="detail-title-402">
          <b>
            <span class="badge ${row.amount>=0?'income':'expense'}">
              ${esc(row.kind)}
            </span>
            ${esc(row.title)}
          </b>
          <small>${esc(row.detail||'')}</small>
        </span>
        <span class="detail-amount-402 ${row.amount<0?'negative':'positive'}">
          ${signedBudgetWon402(row.amount)}
        </span>
        <span class="detail-actions-402">
          ${row.editKind
            ?`<button type="button" class="small-btn"
                onclick="editBudgetDetailRow402('${row.editKind}','${row.id}')">
                수정
              </button>`
            :''
          }
        </span>
      </div>`
    ).join('')
    :'<div class="empty">이 월에 예산에 반영된 세부내역이 없습니다.</div>';

  openDialog('budgetMonthDetailModal402');
}


// ─────────────────────────────────────────────
// 처리 저장·변경
// ─────────────────────────────────────────────
function syncLegacyBudgetCarryovers402(){
  ensureBudgetRolloverState401();

  const next={};
  Object.keys(state.monthlyBudgetCarryovers401||{})
    .forEach(month=>next[month]=0);

  Object.entries(state.monthlyBudgetRolloverDecisions401||{})
    .forEach(([source])=>{
      const decision=normalizedBudgetDecision402(source);
      if(decision?.decision!=='carry')return;

      next[decision.targetMonth]=
        Number(next[decision.targetMonth]||0)+
        Number(decision.amount||0);
    });

  state.monthlyBudgetCarryovers401=Object.fromEntries(
    Object.entries(next)
      .filter(([,amount])=>Number(amount||0)!==0)
  );
}

function decideBudgetRollover402(sourceMonth,carry,targetSelectId=''){
  ensureBudgetRolloverState401();

  const snapshot=budgetMonthSnapshot402(sourceMonth);
  const amount=Number(snapshot.ending||0);
  const select=targetSelectId
    ?document.getElementById(targetSelectId)
    :document.getElementById(
        `budgetRolloverTarget401_${sourceMonth}`
      );
  const targetMonth=
    select?.value||
    addMonths(sourceMonth,1);

  if(carry&&targetMonth<=sourceMonth){
    alert('이월 대상 월은 처리할 월보다 이후여야 합니다.');
    return;
  }

  state.monthlyBudgetRolloverDecisions401[sourceMonth]={
    decision:carry?'carry':'reset',
    amount,
    targetMonth:carry?targetMonth:'',
    decidedAt:today()
  };

  syncLegacyBudgetCarryovers402();

  sessionStorage.removeItem(
    `budgetRolloverDismissed401:${sourceMonth}`
  );

  saveState();

  if(document.getElementById('budgetMonthDetailModal402')?.open){
    openBudgetMonthDetail402(sourceMonth);
  }
}


function clearBudgetRolloverDecision402(sourceMonth){
  if(!confirm(`${sourceMonth} 예산 처리상태를 미처리로 변경할까요?`))return;

  delete state.monthlyBudgetRolloverDecisions401[sourceMonth];
  syncLegacyBudgetCarryovers402();
  saveState();

  if(document.getElementById('budgetMonthDetailModal402')?.open){
    openBudgetMonthDetail402(sourceMonth);
  }
}


// ─────────────────────────────────────────────
// 말일 알림에도 이월 대상 월 선택 추가
// ─────────────────────────────────────────────
renderBudgetRolloverReminder401=function(){
  const section=ensureBudgetRolloverReminder401();
  if(!section)return;

  const pending=pendingBudgetRollover401();
  if(!pending){
    section.hidden=true;
    section.innerHTML='';
    return;
  }

  const dismissed=sessionStorage.getItem(
    `budgetRolloverDismissed401:${pending.sourceMonth}`
  )==='1';

  if(dismissed){
    section.hidden=true;
    return;
  }

  const positive=pending.amount>0;
  const amountText=
    `${positive?'남은 예산':'초과 예산'} ${won(Math.abs(pending.amount))}`;
  const selectId=`budgetRolloverTarget401_${pending.sourceMonth}`;

  section.hidden=false;
  section.dataset.sourceMonth401=pending.sourceMonth;
  section.innerHTML=`
    <div class="budget-rollover-head-401">
      <span class="budget-rollover-icon-401" aria-hidden="true">🔔</span>
      <div class="budget-rollover-copy-401">
        <b>${monthLabel401(pending.sourceMonth)} 예산을 마감할까요?</b>
        <p>
          남은 예산은 선택한 월에 더하고,
          초과 예산은 선택한 월 예산에서 차감합니다.
        </p>
        <label class="budget-rollover-target-402">
          <span>이월할 월</span>
          <select id="${selectId}">
            ${budgetTargetMonthOptions402(
              pending.sourceMonth,
              pending.targetMonth
            )}
          </select>
        </label>
      </div>
      <span class="budget-rollover-amount-401">${amountText}</span>
    </div>

    <div class="budget-rollover-actions-401">
      <button type="button" class="small-btn carry-401"
        onclick="decideBudgetRollover402('${pending.sourceMonth}',true,'${selectId}')">
        전액 이월
      </button>
      <button type="button" class="small-btn"
        onclick="decideBudgetRollover402('${pending.sourceMonth}',false)">
        이월 안 함
      </button>
      <button type="button" class="small-btn"
        onclick="dismissBudgetRollover401('${pending.sourceMonth}')">
        나중에
      </button>
    </div>`;
};


// ─────────────────────────────────────────────
// 백업·렌더 연결
// ─────────────────────────────────────────────
const buildBackupBefore402=buildBackup27;
buildBackup27=function(scope='all'){
  const data=buildBackupBefore402(scope);
  data.backupVersion="42";
  return data;
};

const renderBudgetBefore402=renderBudget;
renderBudget=function(){
  const result=renderBudgetBefore402();
  ensureBudgetHistoryPanel402();

  if(
    document.getElementById('budgetHistoryPanel402')
      ?.classList.contains('active')
  ){
    renderBudgetHistory402();
  }
  return result;
};

const renderAllBefore402=renderAll;
renderAll=function(){
  ensureBudgetHistoryPanel402();
  const result=renderAllBefore402();
  renderBudgetHistory402();
  renderBudgetRolloverReminder401();
  return result;
};

forceVersion402();
ensureBudgetHistoryPanel402();
ensureBudgetMonthDetailModal402();
syncLegacyBudgetCarryovers402();
renderBudgetHistory402();
renderBudgetRolloverReminder401();

window.addEventListener('load',()=>{
  forceVersion402();
  ensureBudgetHistoryPanel402();
  renderBudgetHistory402();
  renderBudgetRolloverReminder401();
});
;

/* ---- [66] v403-final-fixes-script ---- */
// ===== 40.3차 최종 수정 =====

function forceVersion403(){
  document.title='가계부 52차';
  document.querySelectorAll('.version-pill')
    .forEach(element=>element.textContent='52차');

  const versionBox=[...document.querySelectorAll('.settings-box')]
    .find(box=>box.textContent.includes('현재 앱 버전'));

  if(versionBox){
    const paragraph=versionBox.querySelector('p');
    const badge=versionBox.querySelector('.badge');

    if(paragraph){
      paragraph.innerHTML=
        '<b>가계부 52차</b>가 적용되어 있습니다. '+
        '제목 옆의 차수와 이 표시가 같으면 최신 파일이 정상 적용된 상태입니다.';
    }
    if(badge)badge.textContent='현재 버전 52차';
  }
}


// ─────────────────────────────────────────────
// 1. 투자 목록 손익 필터를 DOM의 현재 선택값으로 직접 처리
// ─────────────────────────────────────────────
function ensureInvestmentFilterFinal403(){
  if(
    !document.getElementById('investmentProfitFilter398')||
    !document.getElementById('investmentItemFilter398')
  ){
    ensureInvestmentFilterUI399();
  }

  let profit=document.getElementById('investmentProfitFilter398');
  if(profit&&profit.dataset.final403!=='1'){
    const value=profit.value||'';
    const clone=profit.cloneNode(true);
    clone.dataset.final403='1';
    profit.replaceWith(clone);
    profit=clone;

    if(![...profit.options].some(option=>option.value===value)){
      profit.innerHTML=`
        <option value="">전체 손익</option>
        <option value="profit">수익 투자만</option>
        <option value="loss">손실 투자만</option>
        <option value="zero">손익 0원만</option>`;
    }
    profit.value=value;

    profit.addEventListener('change',()=>{
      renderInvestments353();
    });
  }

  const reset=document.getElementById('investmentFilterReset398');
  if(reset&&reset.dataset.final403!=='1'){
    reset.dataset.final403='1';
    reset.addEventListener('click',()=>{
      const profitSelect=document.getElementById('investmentProfitFilter398');
      if(profitSelect)profitSelect.value='';
      setTimeout(renderInvestments353,0);
    });
  }
}

function filteredInvestments403(){
  const type=document.getElementById('investmentTypeFilter353')?.value||'';
  const status=document.getElementById('investmentStatusFilter353')?.value||'';
  const itemId=document.getElementById('investmentItemFilter398')?.value||'';
  const profitFilter=document.getElementById('investmentProfitFilter398')?.value||'';

  return (state.investments||[])
    .filter(item=>{
      if(type&&item.investmentType!==type)return false;
      if(status&&item.status!==status)return false;
      if(itemId&&item.id!==itemId)return false;

      const profit=Number(investmentDisplayProfit389(item)||0);

      if(profitFilter==='profit'&&profit<=0)return false;
      if(profitFilter==='loss'&&profit>=0)return false;
      if(profitFilter==='zero'&&profit!==0)return false;

      return true;
    })
    .sort((a,b)=>
      String(b.startDate||'').localeCompare(String(a.startDate||''))||
      String(a.name||'').localeCompare(String(b.name||''),'ko')
    );
}

renderInvestments353=function(){
  state.investments=(state.investments||[])
    .map(normalizeInvestment355);

  ensureInvestmentFilterFinal403();
  updateInvestmentStatusButtons399();
  updateInvestmentOverview399();

  const rows=filteredInvestments403();
  updateInvestmentListSummary399(rows);

  const list=document.getElementById('investmentList353');
  if(list){
    list.innerHTML=rows.length
      ?rows.map(investmentRowHtml399).join('')
      :'<div class="empty">선택한 필터에 맞는 투자건이 없습니다.</div>';
  }

  document.getElementById('completedInvestmentSummary397')?.remove();
};


// ─────────────────────────────────────────────
// 2. 투자지출을 연결된 카드·통장 기록에서도 복구
// ─────────────────────────────────────────────
const localInvestmentExpensesBackup403=(()=>{
  try{
    const raw=JSON.parse(localStorage.getItem(STORE_KEY)||'null');
    return Array.isArray(raw?.investmentExpenses)
      ?raw.investmentExpenses.map(normalizeInvestmentExpense388)
      :[];
  }catch(error){
    return [];
  }
})();
function cleanInvestmentExpenseMemo403(value=''){
  return String(value||'')
    .replace(/(?:\s*·\s*)?투자 지출\s*$/,'')
    .trim();
}

function cleanInvestmentExpenseDescription403(value='',investmentName=''){
  let text=String(value||'').trim();
  const prefix=`${investmentName} · `;
  if(investmentName&&text.startsWith(prefix)){
    text=text.slice(prefix.length);
  }
  return text||'투자 지출';
}

function repairInvestmentExpenses403(){
  ensureInvestmentExpenseState388();

  const currentRows=(state.investmentExpenses||[])
    .map(normalizeInvestmentExpense388);
  const seedRows=currentRows.length
    ?currentRows
    :localInvestmentExpensesBackup403;

  const existing=new Map(
    seedRows.map(row=>[row.id,row])
  );

  let changed=
    !currentRows.length&&
    localInvestmentExpensesBackup403.length>0;

  (state.purchases||[])
    .filter(row=>row.investmentExpenseId388&&row.investmentId388)
    .forEach(purchase=>{
      const id=purchase.investmentExpenseId388;
      const investment=state.investments
        .find(item=>item.id===purchase.investmentId388);
      const old=existing.get(id);

      const restored=normalizeInvestmentExpense388({
        ...(old||{}),
        id,
        investmentId:purchase.investmentId388,
        date:purchase.date||old?.date||today(),
        description:old?.description||
          cleanInvestmentExpenseDescription403(
            purchase.merchant,
            investment?.name||''
          ),
        amount:Number(old?.amount||purchase.totalAmount||0),
        paymentMethod:'card',
        sourceId:purchase.cardId||old?.sourceId||'',
        memo:old?.memo||cleanInvestmentExpenseMemo403(purchase.memo),
        linkedPurchaseId:purchase.id,
        linkedCashflowId:''
      });

      if(!old)changed=true;
      existing.set(id,restored);
    });

  (state.cashflows||[])
    .filter(row=>
      row.investmentId&&
      (row.investmentExpenseId388||row.investmentExpensePayment388)
    )
    .forEach(flow=>{
      const id=flow.investmentExpenseId388||`invexp-restored-${flow.id}`;
      const investment=state.investments
        .find(item=>item.id===flow.investmentId);
      const account=accountById(flow.accountId);
      const old=existing.get(id);

      const restored=normalizeInvestmentExpense388({
        ...(old||{}),
        id,
        investmentId:flow.investmentId,
        date:flow.date||old?.date||today(),
        description:old?.description||
          cleanInvestmentExpenseDescription403(
            flow.description,
            investment?.name||''
          ),
        amount:Number(old?.amount||flow.amount||0),
        paymentMethod:account?.accountType==='cash'?'cash':'account',
        sourceId:flow.accountId||old?.sourceId||'',
        memo:old?.memo||cleanInvestmentExpenseMemo403(flow.memo),
        linkedPurchaseId:'',
        linkedCashflowId:flow.id
      });

      if(!old)changed=true;
      existing.set(id,restored);
    });

  const repaired=[...existing.values()]
    .filter(row=>row.investmentId&&Number(row.amount||0)>0);

  if(
    repaired.length!==(state.investmentExpenses||[]).length||
    repaired.some((row,index)=>row.id!==state.investmentExpenses[index]?.id)
  ){
    changed=true;
  }

  state.investmentExpenses=repaired;

  if(changed){
    try{
      safeStateLocalWrite476();
      if(typeof scheduleCloudSave==='function')scheduleCloudSave();
    }catch(error){
      console.warn('투자지출 복구 저장 실패',error);
    }
  }

  return changed;
}

function ensureInvestmentExpenseFiltersFinal403(){
  ensureInvestmentExpenseFilters400();

  const subtitle=document.querySelector(
    '#investmentExpenseSection388 .section-head .subtle'
  );
  if(subtitle){
    subtitle.textContent=
      '진행 중·회수 완료 여부와 상관없이 모든 투자지출을 투자건과 날짜별로 검색합니다.';
  }
}

renderInvestmentExpenses388=function(){
  repairInvestmentExpenses403();
  ensureInvestmentExpenseFiltersFinal403();

  const rows=filteredInvestmentExpenses400();
  const allRows=state.investmentExpenses||[];
  const summary=document.getElementById('investmentExpenseSummary388');
  const filterSummary=document.getElementById('investmentExpenseFilterSummary400');
  const list=document.getElementById('investmentExpenseList388');

  if(!summary||!filterSummary||!list)return;

  const total=rows.reduce(
    (sum,row)=>sum+Number(row.amount||0),0
  );
  const allTotal=allRows.reduce(
    (sum,row)=>sum+Number(row.amount||0),0
  );

  summary.innerHTML=
    `전체 투자지출 <b>${won(allTotal)}</b> · ${allRows.length}건`;

  filterSummary.innerHTML=`
    <span class="investment-expense-summary-chip-400">
      검색 결과 <b>${rows.length}건</b>
    </span>
    <span class="investment-expense-summary-chip-400">
      검색 합계 <b>${won(total)}</b>
    </span>`;

  list.innerHTML=rows.length
    ?rows.map(row=>{
      const investment=(state.investments||[])
        .find(item=>item.id===row.investmentId);
      const statusText=investment?.status==='closed'
        ?'회수 완료'
        :'진행 중';
      const statusClass=investment?.status==='closed'
        ?'fixed'
        :'income';
      const restored=
        String(row.id||'').startsWith('invexp-restored-');

      return `<div class="two-line-row investment-expense-row-400">
        <div class="row-top">
          <span>
            <b>${esc(investment?.name||'삭제된 투자')}</b>
            <span class="badge ${statusClass}">${statusText}</span>
            ${restored
              ?'<span class="investment-expense-restored-403">연결기록 복구</span>'
              :''
            }
            · ${esc(row.description||'투자지출')}
          </span>
          <span class="negative">-${won(row.amount)}</span>
        </div>
        <div class="row-sub">
          <span>
            ${esc(row.date||'')} ·
            <span class="investment-expense-source-388">
              ${esc(investmentExpensePaymentLabel388(row))}
            </span>
            ${row.memo
              ?`<span class="investment-expense-linked-388">${esc(row.memo)}</span>`
              :''
            }
          </span>
          <span>
            <button type="button" class="small-btn"
              onclick="openInvestmentExpense388('${row.investmentId}','${row.id}')">
              수정
            </button>
            <button type="button" class="small-btn danger"
              onclick="deleteInvestmentExpense388('${row.id}')">
              삭제
            </button>
          </span>
        </div>
      </div>`;
    }).join('')
    :'<div class="investment-expense-empty-400">선택한 조건의 투자지출이 없습니다.</div>';


};


// ─────────────────────────────────────────────
// 3. 앱 시작 중간값(-30,000,000원) 노출 차단
// ─────────────────────────────────────────────
let budgetStable403=false;
const releaseBudgetSplashBefore403=releaseBudgetSplash401;

releaseBudgetSplash401=function(){
  if(!budgetStable403)return;
  releaseBudgetSplashBefore403();
};

function waitUntil403(check,timeout=7000,interval=100){
  return new Promise(resolve=>{
    const started=Date.now();
    const timer=setInterval(()=>{
      let result=false;

      try{
        result=Boolean(check());
      }catch(error){}

      if(result||Date.now()-started>=timeout){
        clearInterval(timer);
        resolve(result);
      }
    },interval);
  });
}

async function releaseAfterFinalData403(){
  await waitUntil403(()=>Boolean(firebaseAuth),6000,100);

  if(firebaseAuth){
    await new Promise(resolve=>{
      let finished=false;
      let unsubscribe=null;

      const finish=()=>{
        if(finished)return;
        finished=true;
        try{unsubscribe?.()}catch(error){}
        resolve();
      };

      const timer=setTimeout(finish,9000);

      try{
        unsubscribe=firebaseAuth.onAuthStateChanged(async user=>{
          if(user){
            await waitUntil403(
              ()=>Boolean(cloudInitialized),
              8000,
              100
            );
          }
          clearTimeout(timer);
          finish();
        },()=>{
          clearTimeout(timer);
          finish();
        });
      }catch(error){
        clearTimeout(timer);
        finish();
      }
    });
  }

  repairInvestmentExpenses403();
  renderAll();

  budgetStable403=true;
  releaseBudgetSplash401();
}


// ─────────────────────────────────────────────
// 4. 월별 예산은 올해 1월부터 현재 달까지 기본 표시
// ─────────────────────────────────────────────
function ensureBudgetHistoryYear403(){
  ensureBudgetHistoryPanel402();

  const toolbar=document.querySelector(
    '#budgetHistoryPanel402 .budget-history-toolbar-402'
  );
  if(!toolbar)return null;

  let wrap=document.getElementById('budgetHistoryYearWrap403');

  if(!wrap){
    wrap=document.createElement('div');
    wrap.id='budgetHistoryYearWrap403';
    wrap.className='budget-history-year-403';
    wrap.innerHTML=`
      <label for="budgetHistoryYear403">조회연도</label>
      <select id="budgetHistoryYear403"></select>`;
    toolbar.appendChild(wrap);
  }

  const select=document.getElementById('budgetHistoryYear403');
  const currentYear=Number(currentMonth().slice(0,4));
  const selected=Number(select.value||currentYear);

  const years=new Set([currentYear]);

  Object.keys(state.monthlyBudgets||{})
    .forEach(month=>years.add(Number(month.slice(0,4))));
  Object.keys(state.monthlyBudgetRolloverDecisions401||{})
    .forEach(month=>years.add(Number(month.slice(0,4))));
  Object.values(state.monthlyBudgetRolloverDecisions401||{})
    .forEach(decision=>{
      (decision?.allocations||[]).forEach(allocation=>{
        if(allocation?.targetMonth){
          years.add(Number(allocation.targetMonth.slice(0,4)));
        }
      });
      if(decision?.targetMonth){
        years.add(Number(decision.targetMonth.slice(0,4)));
      }
    });

  select.innerHTML=[...years]
    .filter(Number.isFinite)
    .sort((a,b)=>b-a)
    .map(year=>
      `<option value="${year}">${year}년</option>`
    ).join('');

  select.value=String(
    [...select.options].some(option=>Number(option.value)===selected)
      ?selected
      :currentYear
  );

  if(select.dataset.listener403!=='1'){
    select.dataset.listener403='1';
    select.addEventListener('change',renderBudgetHistory402);
  }

  return select;
}

budgetHistoryMonths402=function(){
  const current=currentMonth();
  const currentYear=Number(current.slice(0,4));
  const selectedYear=Number(
    document.getElementById('budgetHistoryYear403')?.value||
    currentYear
  );
  const lastMonth=selectedYear===currentYear
    ?Number(current.slice(5,7))
    :12;

  return Array.from(
    {length:lastMonth},
    (_,index)=>
      `${selectedYear}-${String(index+1).padStart(2,'0')}`
  );
};


// ─────────────────────────────────────────────
// 5. 여러 달로 나눠 이월
// ─────────────────────────────────────────────
function decisionAllocations403(month){
  const decision=state.monthlyBudgetRolloverDecisions401?.[month];

  if(!decision||decision.decision==='reset')return [];

  if(Array.isArray(decision.allocations)){
    return decision.allocations
      .map(row=>({
        targetMonth:row.targetMonth||'',
        amount:Number(row.amount||0)
      }))
      .filter(row=>row.targetMonth&&row.amount!==0);
  }

  if(
    decision.decision==='carry'&&
    decision.targetMonth&&
    Number(decision.amount||0)!==0
  ){
    return [{
      targetMonth:decision.targetMonth,
      amount:Number(decision.amount||0)
    }];
  }

  return [];
}

budgetCarryoverInto401=function(month){
  ensureBudgetRolloverState401();

  return Object.keys(state.monthlyBudgetRolloverDecisions401||{})
    .reduce((sum,sourceMonth)=>{
      return sum+decisionAllocations403(sourceMonth)
        .filter(row=>row.targetMonth===month)
        .reduce((subtotal,row)=>subtotal+Number(row.amount||0),0);
    },0);
};

incomingBudgetSources402=function(month){
  const rows=[];

  Object.keys(state.monthlyBudgetRolloverDecisions401||{})
    .forEach(sourceMonth=>{
      decisionAllocations403(sourceMonth)
        .filter(row=>row.targetMonth===month)
        .forEach(row=>{
          rows.push({
            sourceMonth,
            amount:Number(row.amount||0)
          });
        });
    });

  return rows.sort((a,b)=>a.sourceMonth.localeCompare(b.sourceMonth));
};

budgetMonthSnapshot402=function(month){
  const metrics=budgetMetrics27(month);
  const incoming=budgetCarryoverInto401(month);
  const opening=Number(metrics?.budgetBase||0);
  const baseBeforeCarry=opening-incoming;
  const ending=Number(metrics?.remainingBudget||0);
  const decision=state.monthlyBudgetRolloverDecisions401?.[month]||null;
  const allocations=decisionAllocations403(month);
  const allocated=allocations.reduce(
    (sum,row)=>sum+Number(row.amount||0),0
  );
  const remaining=decision?.decision==='reset'
    ?0
    :ending-allocated;
  const endReached=today()>=monthEndDate401(month);

  let status='미처리';
  let tone='expense';

  if(ending===0){
    status='처리 불필요';
    tone='fixed';
  }else if(decision?.decision==='reset'){
    status='이월 안 함으로 마감';
    tone='fixed';
  }else if(allocations.length&&Math.abs(remaining)<1){
    status=allocations.length===1
      ?`${allocations[0].targetMonth}로 ${signedBudgetWon402(allocated)} 이월`
      :`${allocations.length}개 월로 분할 이월 완료`;
    tone='income';
  }else if(allocations.length){
    status=
      `부분 이월 · ${signedBudgetWon402(remaining)} 미처리`;
    tone='card';
  }else if(!endReached){
    status='월말 전 · 미처리';
    tone='card';
  }

  return {
    month,
    metrics,
    incoming,
    opening,
    baseBeforeCarry,
    ending,
    decision,
    allocations,
    allocated,
    remaining,
    status,
    tone,
    endReached
  };
};

pendingBudgetRollover401=function(){
  ensureBudgetRolloverState401();

  const start=state.budgetRolloverStartMonth401;
  const current=currentMonth();
  const todayText=today();
  let month=start;
  let guard=0;

  while(month<=current&&guard++<240){
    const eligible=todayText>=monthEndDate401(month);
    const snapshot=budgetMonthSnapshot402(month);

    if(
      eligible&&
      snapshot.ending!==0&&
      snapshot.decision?.decision!=='reset'&&
      Math.abs(snapshot.remaining)>0
    ){
      return {
        sourceMonth:month,
        targetMonth:addMonths(month,1),
        amount:snapshot.remaining,
        fullAmount:snapshot.ending,
        allocations:snapshot.allocations
      };
    }

    month=addMonths(month,1);
  }

  return null;
};

function allocationRowsHtml403(
  sourceMonth,
  ending,
  allocations=[],
  containerId
){
  const sign=ending<0?-1:1;
  const rows=allocations.length
    ?allocations
    :[{
        targetMonth:addMonths(sourceMonth,1),
        amount:ending
      }];

  return `
    <div class="budget-allocation-editor-403">
      <div class="budget-allocation-title-403">
        <b>이월 월별 배분</b>
        <button type="button" class="small-btn"
          onclick="addBudgetAllocationRow403('${containerId}','${sourceMonth}')">
          분할 추가
        </button>
      </div>

      <div class="budget-allocation-list-403" id="${containerId}">
        ${rows.map(row=>
          budgetAllocationRowHtml403(
            sourceMonth,
            row.targetMonth,
            Math.abs(Number(row.amount||0))
          )
        ).join('')}
      </div>

      <div class="budget-allocation-summary-403"
        id="${containerId}Summary">
        <span>처리할 금액 <b>${signedBudgetWon402(ending)}</b></span>
        <span>입력 합계 <b>계산 중</b></span>
        <span>남은 미처리 <b>계산 중</b></span>
      </div>
    </div>`;
}

function budgetAllocationRowHtml403(
  sourceMonth,
  targetMonth='',
  amount=''
){
  return `
    <div class="budget-allocation-row-403"
      data-budget-allocation-row403>
      <select data-budget-target403>
        ${budgetTargetMonthOptions402(
          sourceMonth,
          targetMonth||addMonths(sourceMonth,1)
        )}
      </select>
      <input type="text" inputmode="numeric"
        data-budget-amount403
        value="${amount?Number(amount).toLocaleString('ko-KR'):''}"
        placeholder="이월 금액">
      <div class="budget-allocation-preview-403" data-budget-preview403 aria-live="polite"></div>
      <button type="button" class="small-btn danger"
        onclick="removeBudgetAllocationRow403(this)">삭제</button>
    </div>`;
}

function addBudgetAllocationRow403(containerId,sourceMonth){
  const container=document.getElementById(containerId);
  if(!container)return;

  container.insertAdjacentHTML(
    'beforeend',
    budgetAllocationRowHtml403(
      sourceMonth,
      addMonths(sourceMonth,1),
      ''
    )
  );

  installMoneyInputs();
  updateBudgetAllocationSummary403(containerId,sourceMonth);
}

function removeBudgetAllocationRow403(button){
  const row=button.closest('[data-budget-allocation-row403]');
  const container=row?.parentElement;
  if(!row||!container)return;

  if(container.children.length<=1){
    const amount=row.querySelector('[data-budget-amount403]');
    if(amount)amount.value='';
  }else{
    row.remove();
  }

  const sourceMonth=container.dataset.sourceMonth403;
  updateBudgetAllocationSummary403(container.id,sourceMonth);
}

function readBudgetAllocations403(containerId,sourceMonth,ending){
  const container=document.getElementById(containerId);
  if(!container)return [];

  const sign=ending<0?-1:1;

  return [...container.querySelectorAll('[data-budget-allocation-row403]')]
    .map(row=>({
      targetMonth:row.querySelector('[data-budget-target403]')?.value||'',
      amount:Math.abs(parseMoney(
        row.querySelector('[data-budget-amount403]')?.value||0
      ))*sign
    }))
    .filter(row=>row.targetMonth&&row.amount!==0);
}

// 52차 PR #28(C): 이월 월별 배분 입력값이 대상 달 예산을 얼마로 바꾸는지 실시간 미리보기(표시 전용 · 계산/저장 변경 없음)
function updateBudgetAllocationPreview403(container,sourceMonth,snapshot){
  if(!container||!snapshot)return;
  const sign=Number(snapshot.ending||0)<0?-1:1;
  const savedByTarget={};
  (typeof decisionAllocations403==='function'?decisionAllocations403(sourceMonth):[])
    .forEach(row=>{
      if(!row||!row.targetMonth)return;
      savedByTarget[row.targetMonth]=Number(savedByTarget[row.targetMonth]||0)+Number(row.amount||0);
    });
  const rows=[...container.querySelectorAll('[data-budget-allocation-row403]')];
  const inputByTarget={};
  rows.forEach(row=>{
    const target=row.querySelector('[data-budget-target403]')?.value||'';
    if(!target)return;
    const amount=Math.abs(parseMoney(row.querySelector('[data-budget-amount403]')?.value||0));
    inputByTarget[target]=Number(inputByTarget[target]||0)+amount*sign;
  });
  rows.forEach(row=>{
    const slot=row.querySelector('[data-budget-preview403]');
    if(!slot)return;
    const target=row.querySelector('[data-budget-target403]')?.value||'';
    if(!target){slot.innerHTML='';slot.removeAttribute('data-sign403');return;}
    const metrics=typeof budgetMetrics27==='function'?budgetMetrics27(target):null;
    if(!metrics){slot.innerHTML='';return;}
    // PR #29: 미리보기를 '월 예산(전체)'이 아니라 상단 'N월 남은 예산'(remainingBudget) 기준으로 표시
    const current=Number(metrics.remainingBudget||0);
    const before=current-Number(savedByTarget[target]||0);
    const after=before+Number(inputByTarget[target]||0);
    const delta=after-before;
    const cls=delta>0?'positive':(delta<0?'negative':'');
    if(slot.dataset.sign403!==cls)slot.dataset.sign403=cls;
    const label=`${target.slice(0,4)}년 ${Number(target.slice(5,7))}월 남은 예산`;
    const deltaText=delta!==0
      ?`<span class="budget-allocation-preview-delta-403 ${cls}">(${delta>0?'+':'-'}${won(Math.abs(delta))})</span>`
      :'';
    slot.innerHTML=`<span class="budget-allocation-preview-label-403">${label}</span> <b class="budget-allocation-preview-before-403">${signedBudgetWon402(before)}</b> <span class="budget-allocation-preview-arrow-403" aria-hidden="true">→</span> <b class="budget-allocation-preview-after-403 ${cls}">${signedBudgetWon402(after)}</b> ${deltaText}`;
  });
}

function updateBudgetAllocationSummary403(containerId,sourceMonth){
  const container=document.getElementById(containerId);
  const summary=document.getElementById(`${containerId}Summary`);
  if(!container||!summary)return;

  container.dataset.sourceMonth403=sourceMonth;

  const snapshot=budgetMonthSnapshot402(sourceMonth);
  const allocations=readBudgetAllocations403(
    containerId,
    sourceMonth,
    snapshot.ending
  );
  const allocated=allocations.reduce(
    (sum,row)=>sum+Number(row.amount||0),0
  );
  const remaining=snapshot.ending-allocated;
  const over=
    Math.abs(allocated)>Math.abs(snapshot.ending)+0.5;

  summary.innerHTML=`
    <span>처리할 금액 <b>${signedBudgetWon402(snapshot.ending)}</b></span>
    <span>입력 합계 <b>${signedBudgetWon402(allocated)}</b></span>
    <span>남은 미처리
      <b class="${remaining<0?'negative':'positive'}">
        ${signedBudgetWon402(remaining)}
      </b>
    </span>
    ${over
      ?'<span class="budget-overallocated-403">처리할 금액보다 많이 입력했습니다.</span>'
      :''
    }`;

  try{
    updateBudgetAllocationPreview403(container,sourceMonth,snapshot);
  }catch(error){
    console.warn('이월 예산 미리보기 계산 실패',error);
  }
}

function installBudgetAllocationListeners403(containerId,sourceMonth){
  const container=document.getElementById(containerId);
  if(!container)return;

  container.dataset.sourceMonth403=sourceMonth;

  if(container.dataset.listener403!=='1'){
    container.dataset.listener403='1';

    container.addEventListener('input',()=>{
      updateBudgetAllocationSummary403(containerId,sourceMonth);
    });
    container.addEventListener('change',()=>{
      updateBudgetAllocationSummary403(containerId,sourceMonth);
    });
  }

  updateBudgetAllocationSummary403(containerId,sourceMonth);
  installMoneyInputs();
}

renderBudgetProcessing402=function(snapshot){
  const containerId=`budgetDetailAllocations403_${snapshot.month}`;
  const decision=snapshot.decision;
  const overAllocated=
    Math.abs(snapshot.allocated)>Math.abs(snapshot.ending)+0.5;

  setTimeout(
    ()=>installBudgetAllocationListeners403(
      containerId,
      snapshot.month
    ),
    0
  );

  return `
    <div class="budget-processing-title-402">
      <b>월말잔액 처리</b>
      <span class="badge ${snapshot.tone}">
        ${esc(snapshot.status)}
      </span>
    </div>

    ${allocationRowsHtml403(
      snapshot.month,
      snapshot.ending,
      snapshot.allocations,
      containerId
    )}

    <div class="budget-processing-fields-403">
      <button type="button" class="small-btn primary"
        ${snapshot.ending===0?'disabled':''}
        onclick="saveBudgetAllocations403('${snapshot.month}','${containerId}')">
        이월 저장
      </button>

      <button type="button" class="small-btn"
        ${snapshot.ending===0?'disabled':''}
        onclick="decideBudgetRollover403('${snapshot.month}',false)">
        이월 안 함
      </button>

      <button type="button" class="small-btn danger"
        ${decision?'':'disabled'}
        onclick="clearBudgetRolloverDecision402('${snapshot.month}')">
        미처리로 변경
      </button>
    </div>

    ${overAllocated
      ?'<div class="budget-overallocated-403">현재 월말잔액보다 더 많이 이월 처리되어 있습니다. 다시 저장해주세요.</div>'
      :''
    }`;
};

function syncLegacyBudgetCarryovers403(){
  ensureBudgetRolloverState401();

  const next={};

  Object.keys(state.monthlyBudgetRolloverDecisions401||{})
    .forEach(sourceMonth=>{
      decisionAllocations403(sourceMonth)
        .forEach(row=>{
          next[row.targetMonth]=
            Number(next[row.targetMonth]||0)+
            Number(row.amount||0);
        });
    });

  state.monthlyBudgetCarryovers401=Object.fromEntries(
    Object.entries(next)
      .filter(([,amount])=>Number(amount||0)!==0)
  );
}

// 40.2차의 미처리 변경 기능도 분할 이월 계산을 사용하도록 연결합니다.
syncLegacyBudgetCarryovers402=syncLegacyBudgetCarryovers403;

function saveBudgetAllocations403(sourceMonth,containerId){
  const snapshot=budgetMonthSnapshot402(sourceMonth);
  const allocations=readBudgetAllocations403(
    containerId,
    sourceMonth,
    snapshot.ending
  );

  if(!allocations.length){
    alert('이월할 월과 금액을 입력해주세요.');
    return;
  }

  if(allocations.some(row=>row.targetMonth<=sourceMonth)){
    alert('이월 대상 월은 처리할 월보다 이후여야 합니다.');
    return;
  }

  const allocated=allocations.reduce(
    (sum,row)=>sum+Number(row.amount||0),0
  );

  if(Math.abs(allocated)>Math.abs(snapshot.ending)+0.5){
    alert('월말잔액보다 많은 금액을 이월할 수 없습니다.');
    return;
  }

  state.monthlyBudgetRolloverDecisions401[sourceMonth]={
    decision:'carry',
    amount:Number(snapshot.ending||0),
    allocatedAmount:allocated,
    remainingAmount:Number(snapshot.ending||0)-allocated,
    allocations,
    targetMonth:allocations[0]?.targetMonth||'',
    decidedAt:today()
  };

  syncLegacyBudgetCarryovers403();
  sessionStorage.removeItem(
    `budgetRolloverDismissed401:${sourceMonth}`
  );

  saveState();

  if(document.getElementById('budgetMonthDetailModal402')?.open){
    openBudgetMonthDetail402(sourceMonth);
  }
}

function decideBudgetRollover403(sourceMonth,carry){
  if(carry){
    const containerId=
      `budgetReminderAllocations403_${sourceMonth}`;
    saveBudgetAllocations403(sourceMonth,containerId);
    return;
  }

  const snapshot=budgetMonthSnapshot402(sourceMonth);

  state.monthlyBudgetRolloverDecisions401[sourceMonth]={
    decision:'reset',
    amount:Number(snapshot.ending||0),
    allocations:[],
    targetMonth:'',
    decidedAt:today()
  };

  syncLegacyBudgetCarryovers403();
  sessionStorage.removeItem(
    `budgetRolloverDismissed401:${sourceMonth}`
  );

  saveState();

  if(document.getElementById('budgetMonthDetailModal402')?.open){
    openBudgetMonthDetail402(sourceMonth);
  }
}

decideBudgetRollover402=function(sourceMonth,carry){
  decideBudgetRollover403(sourceMonth,carry);
};
decideBudgetRollover401=function(sourceMonth,carry){
  decideBudgetRollover403(sourceMonth,carry);
};

renderBudgetRolloverReminder401=function(){
  const section=ensureBudgetRolloverReminder401();
  if(!section)return;

  const pending=pendingBudgetRollover401();

  if(!pending){
    section.hidden=true;
    section.innerHTML='';
    return;
  }

  const dismissed=sessionStorage.getItem(
    `budgetRolloverDismissed401:${pending.sourceMonth}`
  )==='1';

  if(dismissed){
    section.hidden=true;
    return;
  }

  const amountText=
    `${pending.amount>0?'남은 예산':'초과 예산'} `+
    `${won(Math.abs(pending.amount))}`;
  const containerId=
    `budgetReminderAllocations403_${pending.sourceMonth}`;

  section.hidden=false;
  section.dataset.sourceMonth401=pending.sourceMonth;
  section.innerHTML=`
    <div class="budget-rollover-head-401">
      <span class="budget-rollover-icon-401" aria-hidden="true">🔔</span>
      <div class="budget-rollover-copy-401">
        <b>${monthLabel401(pending.sourceMonth)} 예산을 마감할까요?</b>
        <p>
          한 달로 전액 이월하거나 여러 달로 나눠 이월할 수 있습니다.
          일부만 입력하면 나머지는 미처리로 남아 다시 알림이 표시됩니다.
        </p>

        ${allocationRowsHtml403(
          pending.sourceMonth,
          pending.fullAmount,
          pending.allocations,
          containerId
        )}
      </div>
      <span class="budget-rollover-amount-401">${amountText}</span>
    </div>

    <div class="budget-rollover-actions-401">
      <button type="button" class="small-btn carry-401"
        onclick="saveBudgetAllocations403('${pending.sourceMonth}','${containerId}')">
        이월 저장
      </button>
      <button type="button" class="small-btn"
        onclick="decideBudgetRollover403('${pending.sourceMonth}',false)">
        이월 안 함
      </button>
      <button type="button" class="small-btn"
        onclick="dismissBudgetRollover401('${pending.sourceMonth}')">
        나중에
      </button>
    </div>`;

  setTimeout(
    ()=>installBudgetAllocationListeners403(
      containerId,
      pending.sourceMonth
    ),
    0
  );
};


// ─────────────────────────────────────────────
// 월별 예산 렌더 및 전체 렌더 최종 연결
// ─────────────────────────────────────────────
const renderBudgetHistoryBefore403=renderBudgetHistory402;
renderBudgetHistory402=function(){
  ensureBudgetHistoryYear403();
  renderBudgetHistoryBefore403();
};

const buildBackupBefore403=buildBackup27;
buildBackup27=function(scope='all'){
  const data=buildBackupBefore403(scope);
  data.backupVersion="42";
  return data;
};

const renderAllBefore403=renderAll;
renderAll=function(){
  repairInvestmentExpenses403();
  const result=renderAllBefore403();

  forceVersion403();
  ensureInvestmentFilterFinal403();
  renderInvestments353();
  renderInvestmentExpenses388();
  ensureBudgetHistoryYear403();

  if(
    document.getElementById('budgetHistoryPanel402')
      ?.classList.contains('active')
  ){
    renderBudgetHistory402();
  }

  renderBudgetRolloverReminder401();
  return result;
};


// ─────────────────────────────────────────────
// 초기 실행
// ─────────────────────────────────────────────
forceVersion403();
repairInvestmentExpenses403();
ensureInvestmentFilterFinal403();
ensureBudgetHistoryYear403();
syncLegacyBudgetCarryovers403();
renderInvestments353();
renderInvestmentExpenses388();
renderBudgetHistory402();
renderBudgetRolloverReminder401();

window.addEventListener('load',()=>{
  forceVersion403();
  releaseAfterFinalData403();
});

setTimeout(forceVersion403,500);
;

/* ---- [67] v404-investment-expense-budget-range-script ---- */
// ===== 40.4차: 투자지출 독립 표시 + 월별예산 기간 조회 =====

function forceVersion404(){
  document.title='가계부 52차';
  document.querySelectorAll('.version-pill')
    .forEach(element=>element.textContent='52차');

  const versionBox=[...document.querySelectorAll('.settings-box')]
    .find(box=>box.textContent.includes('현재 앱 버전'));

  if(versionBox){
    const paragraph=versionBox.querySelector('p');
    const badge=versionBox.querySelector('.badge');

    if(paragraph){
      paragraph.innerHTML=
        '<b>가계부 52차</b>가 적용되어 있습니다. '+
        '제목 옆의 차수와 이 표시가 같으면 최신 파일이 정상 적용된 상태입니다.';
    }
    if(badge)badge.textContent='현재 버전 52차';
  }
}


// ─────────────────────────────────────────────
// 1. 투자지출 자료를 가능한 모든 저장 위치에서 수집
// ─────────────────────────────────────────────
const investmentExpenseSnapshots404=(()=>{
  const rows=[];

  try{
    for(let index=0;index<localStorage.length;index++){
      const key=localStorage.key(index);
      if(!key)continue;

      let parsed=null;
      try{
        parsed=JSON.parse(localStorage.getItem(key)||'null');
      }catch(error){
        continue;
      }

      const candidates=[
        parsed?.investmentExpenses,
        parsed?.state?.investmentExpenses
      ];

      candidates.forEach(list=>{
        if(Array.isArray(list)){
          list.forEach(row=>rows.push(row));
        }
      });
    }
  }catch(error){
    console.warn('투자지출 로컬 자료 검색 실패',error);
  }

  return rows;
})();

function investmentByText404(text=''){
  const value=String(text||'').trim();
  if(!value)return null;

  return (state.investments||[])
    .slice()
    .sort((a,b)=>String(b.name||'').length-String(a.name||'').length)
    .find(item=>
      value===item.name||
      value.startsWith(`${item.name} ·`)||
      value.includes(item.name)
    )||null;
}

function normalizeRecoveredExpense404(row={}){
  return normalizeInvestmentExpense388({
    ...row,
    id:row.id||uid('invexp'),
    investmentId:row.investmentId||'',
    date:row.date||today(),
    description:row.description||'투자 지출',
    amount:Math.max(0,Number(row.amount||0)),
    paymentMethod:row.paymentMethod||'investment',
    sourceId:row.sourceId||'',
    memo:row.memo||'',
    linkedPurchaseId:row.linkedPurchaseId||'',
    linkedCashflowId:row.linkedCashflowId||''
  });
}

function collectInvestmentExpenses404(){
  const map=new Map();

  const add=(row,key='')=>{
    if(!row)return;

    const normalized=normalizeRecoveredExpense404(row);
    if(!normalized.investmentId||normalized.amount<=0)return;

    const mapKey=
      key||
      normalized.id||
      `${normalized.investmentId}|${normalized.date}|${normalized.description}|${normalized.amount}|${normalized.paymentMethod}`;

    const old=map.get(mapKey);

    map.set(mapKey,old
      ?normalizeRecoveredExpense404({
          ...normalized,
          ...old,
          investmentId:old.investmentId||normalized.investmentId,
          amount:Number(old.amount||normalized.amount),
          linkedPurchaseId:old.linkedPurchaseId||normalized.linkedPurchaseId,
          linkedCashflowId:old.linkedCashflowId||normalized.linkedCashflowId
        })
      :normalized
    );
  };

  // 현재 state
  (state.investmentExpenses||[]).forEach(row=>add(row));

  // 브라우저에 남은 이전 저장자료
  investmentExpenseSnapshots404.forEach(row=>add(row));

  // 투자 객체 안에 남은 구형 배열까지 확인
  (state.investments||[]).forEach(investment=>{
    [
      investment.investmentExpenses,
      investment.expenses,
      investment.costs
    ].forEach(list=>{
      if(!Array.isArray(list))return;

      list.forEach(row=>add({
        ...row,
        investmentId:row.investmentId||investment.id,
        paymentMethod:row.paymentMethod||'investment'
      }));
    });
  });

  // 카드 사용 연결기록
  (state.purchases||[]).forEach(purchase=>{
    const marked=
      purchase.investmentExpenseId388||
      purchase.investmentId388||
      (
        purchase.excludeFromExpense388&&
        (
          String(purchase.memo||'').includes('투자 지출')||
          String(purchase.merchant||'').includes('투자')
        )
      );

    if(!marked)return;

    const investment=
      (state.investments||[])
        .find(item=>item.id===purchase.investmentId388)||
      investmentByText404(purchase.merchant)||null;

    if(!investment)return;

    const id=
      purchase.investmentExpenseId388||
      `invexp-purchase-${purchase.id}`;

    add({
      id,
      investmentId:investment.id,
      date:purchase.date,
      description:String(purchase.merchant||'')
        .replace(`${investment.name} ·`,'')
        .trim()||'투자 지출',
      amount:Number(purchase.totalAmount||0),
      paymentMethod:'card',
      sourceId:purchase.cardId||'',
      memo:String(purchase.memo||'')
        .replace(/(?:\s*·\s*)?투자 지출\s*$/,'')
        .trim(),
      linkedPurchaseId:purchase.id,
      linkedCashflowId:''
    },id);
  });

  // 통장·현금 연결기록
  (state.cashflows||[]).forEach(flow=>{
    const markerText=
      `${flow.description||''} ${flow.memo||''}`;

    const marked=
      flow.investmentExpenseId388||
      flow.investmentExpensePayment388||
      (
        flow.type==='withdrawal'&&
        String(markerText).includes('투자 지출')
      );

    if(!marked)return;

    const investment=
      (state.investments||[])
        .find(item=>item.id===flow.investmentId)||
      investmentByText404(flow.description)||null;

    if(!investment)return;

    const account=accountById(flow.accountId);
    const id=
      flow.investmentExpenseId388||
      `invexp-flow-${flow.id}`;

    add({
      id,
      investmentId:investment.id,
      date:flow.date,
      description:String(flow.description||'')
        .replace(`${investment.name} ·`,'')
        .trim()||'투자 지출',
      amount:Number(flow.amount||0),
      paymentMethod:account?.accountType==='cash'?'cash':'account',
      sourceId:flow.accountId||'',
      memo:String(flow.memo||'')
        .replace(/(?:\s*·\s*)?투자 지출\s*$/,'')
        .trim(),
      linkedPurchaseId:'',
      linkedCashflowId:flow.id
    },id);
  });

  return [...map.values()]
    .filter(row=>row.investmentId&&Number(row.amount||0)>0)
    .sort((a,b)=>
      String(b.date||'').localeCompare(String(a.date||''))||
      String(b.id||'').localeCompare(String(a.id||''))
    );
}

function syncInvestmentExpenses404(){
  const collected=collectInvestmentExpenses404();
  const before=JSON.stringify(state.investmentExpenses||[]);
  const after=JSON.stringify(collected);

  state.investmentExpenses=collected;

  if(before!==after){
    try{
      safeStateLocalWrite476();
      if(typeof scheduleCloudSave==='function')scheduleCloudSave();
    }catch(error){
      console.warn('투자지출 복구 저장 실패',error);
    }
  }

  return collected;
}


// ─────────────────────────────────────────────
// 2. 투자지출 섹션을 투자 현황 밖으로 이동
// ─────────────────────────────────────────────
function ensureInvestmentExpenseSection404(){
  ensureInvestmentExpenseUI388();

  const investments=document.getElementById('investments');
  const section=document.getElementById('investmentExpenseSection388');
  const firstSection=investments?.querySelector(':scope > .section');

  if(!investments||!section||!firstSection)return null;

  if(section.parentElement!==investments){
    firstSection.insertAdjacentElement('afterend',section);
  }

  applyCollapsed320(section,storedCollapsed320(section,loadCollapseState320()));
  const body=section.querySelector(':scope > .collapse-body-320');
  if(body)body.style.removeProperty('display');

  const subtitle=section.querySelector('.section-head .subtle');
  if(subtitle){
    subtitle.textContent=
      '진행 중·회수 완료 여부와 관계없이 모든 투자지출을 표시합니다.';
  }

  const title=section.querySelector('.section-head h2');
  if(title&&!title.querySelector('.investment-expense-count-404')){
    const count=document.createElement('span');
    count.className='investment-expense-count-404';
    count.id='investmentExpenseCount404';
    count.textContent='0';
    title.appendChild(count);
  }

  let note=section.querySelector('.investment-expense-source-note-404');
  if(!note&&subtitle){
    note=document.createElement('div');
    note.className='investment-expense-source-note-404';
    note.textContent=
      '기존 투자지출 자료와 연결된 카드·통장·현금 기록을 함께 불러옵니다.';
    subtitle.insertAdjacentElement('afterend',note);
  }

  return section;
}

function renderInvestmentExpenses404(){
  const rows=syncInvestmentExpenses404();

  ensureInvestmentExpenseSection404();
  ensureInvestmentExpenseFilters400();

  const investmentId=document.getElementById(
    'investmentExpenseInvestmentFilter400'
  )?.value||'';
  let start=document.getElementById('investmentExpenseStart400')?.value||'';
  let end=document.getElementById('investmentExpenseEnd400')?.value||'';

  if(start&&end&&start>end)[start,end]=[end,start];

  const filtered=rows.filter(row=>{
    if(investmentId&&row.investmentId!==investmentId)return false;
    if(start&&String(row.date||'')<start)return false;
    if(end&&String(row.date||'')>end)return false;
    return true;
  });

  const summary=document.getElementById('investmentExpenseSummary388');
  const filterSummary=document.getElementById(
    'investmentExpenseFilterSummary400'
  );
  const list=document.getElementById('investmentExpenseList388');
  const count=document.getElementById('investmentExpenseCount404');

  if(count)count.textContent=String(rows.length);

  const allTotal=rows.reduce(
    (sum,row)=>sum+Number(row.amount||0),0
  );
  const filteredTotal=filtered.reduce(
    (sum,row)=>sum+Number(row.amount||0),0
  );

  if(summary){
    summary.innerHTML=
      `전체 투자지출 <b>${won(allTotal)}</b> · ${rows.length}건`;
  }

  if(filterSummary){
    filterSummary.innerHTML=`
      <span class="investment-expense-summary-chip-400">
        검색 결과 <b>${filtered.length}건</b>
      </span>
      <span class="investment-expense-summary-chip-400">
        검색 합계 <b>${won(filteredTotal)}</b>
      </span>`;
  }

  if(!list)return;

  if(!rows.length){
    list.innerHTML=`
      <div class="investment-expense-warning-404">
        저장된 투자지출 자료와 연결된 카드·통장 기록을 모두 확인했지만
        표시할 투자지출을 찾지 못했습니다.
      </div>`;
    return;
  }

  if(!filtered.length){
    list.innerHTML=`
      <div class="investment-expense-warning-404">
        투자지출은 ${rows.length}건 있지만 현재 검색조건에 맞는 내역이 없습니다.
        검색 초기화를 누르면 전체가 표시됩니다.
      </div>`;
    return;
  }

  list.innerHTML=filtered.map(row=>{
    const investment=(state.investments||[])
      .find(item=>item.id===row.investmentId);
    const statusText=investment?.status==='closed'
      ?'회수 완료'
      :'진행 중';
    const statusClass=investment?.status==='closed'
      ?'fixed'
      :'income';
    const restored=
      String(row.id||'').startsWith('invexp-purchase-')||
      String(row.id||'').startsWith('invexp-flow-')||
      String(row.id||'').startsWith('invexp-restored-');

    return `<div class="two-line-row investment-expense-row-400">
      <div class="row-top">
        <span>
          <b>${esc(investment?.name||'삭제된 투자')}</b>
          <span class="badge ${statusClass}">${statusText}</span>
          ${restored
            ?'<span class="investment-expense-recovered-404">연결기록 복구</span>'
            :''
          }
          · ${esc(row.description||'투자지출')}
        </span>
        <span class="negative">-${won(row.amount)}</span>
      </div>

      <div class="row-sub">
        <span>
          ${esc(row.date||'')} ·
          <span class="investment-expense-source-388">
            ${esc(investmentExpensePaymentLabel388(row))}
          </span>
          ${row.memo
            ?`<span class="investment-expense-linked-388">${esc(row.memo)}</span>`
            :''
          }
        </span>

        <span>
          <button type="button" class="small-btn"
            onclick="openInvestmentExpense388('${row.investmentId}','${row.id}')">
            수정
          </button>
          <button type="button" class="small-btn danger"
            onclick="deleteInvestmentExpense388('${row.id}')">
            삭제
          </button>
        </span>
      </div>
    </div>`;
  }).join('');
}

renderInvestmentExpenses388=renderInvestmentExpenses404;


// ─────────────────────────────────────────────
// 3. 월별 예산: 기본 2026년 1월~12월 + 원하는 기간 조회
// ─────────────────────────────────────────────
function currentYearRange404(){
  const year=currentMonth().slice(0,4);
  return {
    start:`${year}-01`,
    end:`${year}-12`
  };
}

function ensureBudgetHistoryRange404(){
  ensureBudgetHistoryPanel402();

  const toolbar=document.querySelector(
    '#budgetHistoryPanel402 .budget-history-toolbar-402'
  );
  if(!toolbar)return null;

  document.getElementById('budgetHistoryYearWrap403')?.remove();

  let wrap=document.getElementById('budgetHistoryRange404');

  if(!wrap){
    const range=currentYearRange404();

    wrap=document.createElement('div');
    wrap.id='budgetHistoryRange404';
    wrap.className='budget-history-range-404';
    wrap.innerHTML=`
      <label for="budgetHistoryStart404">시작월</label>
      <input id="budgetHistoryStart404" type="month"
        value="${range.start}">

      <label for="budgetHistoryEnd404">종료월</label>
      <input id="budgetHistoryEnd404" type="month"
        value="${range.end}">

      <button type="button" class="small-btn range-search-404"
        id="budgetHistorySearch404">조회</button>

      <button type="button" class="small-btn range-year-404"
        id="budgetHistoryCurrentYear404">올해 전체</button>`;

    toolbar.appendChild(wrap);
  }

  const search=document.getElementById('budgetHistorySearch404');
  const year=document.getElementById('budgetHistoryCurrentYear404');

  if(search&&search.dataset.listener404!=='1'){
    search.dataset.listener404='1';
    search.addEventListener('click',renderBudgetHistory402);
  }

  if(year&&year.dataset.listener404!=='1'){
    year.dataset.listener404='1';
    year.addEventListener('click',()=>{
      const range=currentYearRange404();
      document.getElementById('budgetHistoryStart404').value=range.start;
      document.getElementById('budgetHistoryEnd404').value=range.end;
      renderBudgetHistory402();
    });
  }

  return wrap;
}

// 40.3차에서 호출하는 연도선택 함수를 기간선택으로 교체
ensureBudgetHistoryYear403=function(){
  return ensureBudgetHistoryRange404();
};

function selectedBudgetHistoryRange404(){
  const fallback=currentYearRange404();
  let start=document.getElementById('budgetHistoryStart404')?.value||fallback.start;
  let end=document.getElementById('budgetHistoryEnd404')?.value||fallback.end;

  if(start>end)[start,end]=[end,start];

  return {start,end};
}

budgetHistoryMonths402=function(){
  const {start,end}=selectedBudgetHistoryRange404();
  const months=[];
  let cursor=start;
  let guard=0;

  while(cursor<=end&&guard++<240){
    months.push(cursor);
    cursor=addMonths(cursor,1);
  }

  return months;
};

const renderBudgetHistoryBefore404=renderBudgetHistory402;
renderBudgetHistory402=function(){
  ensureBudgetHistoryRange404();
  renderBudgetHistoryBefore404();

  const panel=document.getElementById('budgetHistoryPanel402');
  const list=document.getElementById('budgetHistoryList402');
  if(!panel||!list)return;

  let summary=document.getElementById('budgetHistoryRangeSummary404');
  if(!summary){
    summary=document.createElement('div');
    summary.id='budgetHistoryRangeSummary404';
    summary.className='budget-history-range-summary-404';
    list.insertAdjacentElement('beforebegin',summary);
  }

  const {start,end}=selectedBudgetHistoryRange404();
  summary.textContent=
    `${start.slice(0,4)}년 ${Number(start.slice(5,7))}월부터 `+
    `${end.slice(0,4)}년 ${Number(end.slice(5,7))}월까지`;
};


// ─────────────────────────────────────────────
// 4. 전체 렌더 연결
// ─────────────────────────────────────────────
const renderAllBefore404=renderAll;
renderAll=function(){
  const result=renderAllBefore404();

  forceVersion404();
  ensureInvestmentExpenseSection404();
  renderInvestmentExpenses404();
  ensureBudgetHistoryRange404();

  if(
    document.getElementById('budgetHistoryPanel402')
      ?.classList.contains('active')
  ){
    renderBudgetHistory402();
  }

  return result;
};

const buildBackupBefore404=buildBackup27;
buildBackup27=function(scope='all'){
  const data=buildBackupBefore404(scope);
  data.backupVersion="42";
  return data;
};

forceVersion404();
ensureInvestmentExpenseSection404();
renderInvestmentExpenses404();
ensureBudgetHistoryRange404();
renderBudgetHistory402();

window.addEventListener('load',()=>{
  forceVersion404();
  ensureInvestmentExpenseSection404();
  renderInvestmentExpenses404();
  ensureBudgetHistoryRange404();
  renderBudgetHistory402();
});

setTimeout(()=>{
  forceVersion404();
  ensureInvestmentExpenseSection404();
  renderInvestmentExpenses404();
},800);
;

/* ---- [68] v405-investment-profit-expense-year-buttons-script ---- */
// ===== 40.5차: 직접 지출의 투자수익 사용도 투자지출 내역에 표시 =====

function forceVersion405(){
  document.title='가계부 52차';
  document.querySelectorAll('.version-pill')
    .forEach(element=>element.textContent='52차');

  const versionBox=[...document.querySelectorAll('.settings-box')]
    .find(box=>box.textContent.includes('현재 앱 버전'));

  if(versionBox){
    const paragraph=versionBox.querySelector('p');
    const badge=versionBox.querySelector('.badge');

    if(paragraph){
      paragraph.innerHTML=
        '<b>가계부 52차</b>가 적용되어 있습니다. '+
        '제목 옆의 차수와 이 표시가 같으면 최신 파일이 정상 적용된 상태입니다.';
    }
    if(badge)badge.textContent='현재 버전 52차';
  }
}

// 직접 지출·카드 지출에서 예산 구분을 특정 투자수익으로 선택한 거래.
// 실제 투자원금을 늘리는 투자지출과는 별도이므로 state.investmentExpenses에는 저장하지 않고
// 투자지출 내역 화면에만 합쳐서 보여줍니다.
function investmentProfitUsageRows405(){
  const rows=[];

  (state.cashflows||[])
    .filter(flow=>
      flow.type==='expense'&&
      isInvestmentProfitBudget389(flow.budgetSource)&&
      !flow.investmentExpenseId388
    )
    .forEach(flow=>{
      const investmentId=investmentProfitBudgetId389(flow.budgetSource);
      const account=accountById(flow.accountId);

      rows.push({
        id:`profit-use-cashflow-${flow.id}`,
        sourceKind405:'cashflow',
        sourceId405:flow.id,
        investmentId,
        date:flow.date||'',
        description:flow.description||'직접 지출',
        amount:Number(flow.amount||0),
        paymentMethod:account?.accountType==='cash'?'cash':'account',
        sourceId:flow.accountId||'',
        memo:flow.memo||'',
        displayKind405:'투자수익 사용'
      });
    });

  (state.purchases||[])
    .filter(purchase=>
      isInvestmentProfitBudget389(purchase.budgetSource)&&
      !purchase.investmentExpenseId388
    )
    .forEach(purchase=>{
      const investmentId=investmentProfitBudgetId389(purchase.budgetSource);

      rows.push({
        id:`profit-use-purchase-${purchase.id}`,
        sourceKind405:'purchase',
        sourceId405:purchase.id,
        investmentId,
        date:purchase.date||'',
        description:purchase.merchant||'카드 지출',
        amount:Number(purchase.totalAmount||0),
        paymentMethod:'card',
        sourceId:purchase.cardId||'',
        memo:purchase.memo||'',
        displayKind405:'투자수익 사용'
      });
    });

  return rows;
}

function combinedInvestmentExpenseRows405(){
  const actual=syncInvestmentExpenses404()
    .map(row=>({
      ...row,
      sourceKind405:'investmentExpense',
      sourceId405:row.id,
      displayKind405:'투자지출'
    }));

  const virtual=investmentProfitUsageRows405();

  return [...actual,...virtual]
    .filter(row=>row.investmentId&&Number(row.amount||0)>0)
    .sort((a,b)=>
      String(b.date||'').localeCompare(String(a.date||''))||
      String(b.id||'').localeCompare(String(a.id||''))
    );
}

function editInvestmentExpenseRow405(row){
  if(row.sourceKind405==='cashflow'){
    editCashflow(row.sourceId405);
    return;
  }
  if(row.sourceKind405==='purchase'){
    editPurchase(row.sourceId405);
    return;
  }
  openInvestmentExpense388(row.investmentId,row.id);
}

function deleteInvestmentExpenseRow405(row){
  if(row.sourceKind405==='cashflow'){
    deleteCashflow(row.sourceId405);
    return;
  }
  if(row.sourceKind405==='purchase'){
    deletePurchase(row.sourceId405);
    return;
  }
  deleteInvestmentExpense388(row.id);
}

function renderInvestmentExpenses405(){
  ensureInvestmentExpenseSection404();
  ensureInvestmentExpenseFilters400();

  const rows=combinedInvestmentExpenseRows405();
  const investmentId=document.getElementById(
    'investmentExpenseInvestmentFilter400'
  )?.value||'';

  let start=document.getElementById('investmentExpenseStart400')?.value||'';
  let end=document.getElementById('investmentExpenseEnd400')?.value||'';

  if(start&&end&&start>end)[start,end]=[end,start];

  const filtered=rows.filter(row=>{
    if(investmentId&&row.investmentId!==investmentId)return false;
    if(start&&String(row.date||'')<start)return false;
    if(end&&String(row.date||'')>end)return false;
    return true;
  });

  const summary=document.getElementById('investmentExpenseSummary388');
  const filterSummary=document.getElementById(
    'investmentExpenseFilterSummary400'
  );
  const list=document.getElementById('investmentExpenseList388');
  const count=document.getElementById('investmentExpenseCount404');

  if(count)count.textContent=String(rows.length);

  const allTotal=rows.reduce(
    (sum,row)=>sum+Number(row.amount||0),0
  );
  const filteredTotal=filtered.reduce(
    (sum,row)=>sum+Number(row.amount||0),0
  );

  if(summary){
    summary.innerHTML=
      `투자 관련 지출 <b>${won(allTotal)}</b> · ${rows.length}건`;
  }

  if(filterSummary){
    filterSummary.innerHTML=`
      <span class="investment-expense-summary-chip-400">
        검색 결과 <b>${filtered.length}건</b>
      </span>
      <span class="investment-expense-summary-chip-400">
        검색 합계 <b>${won(filteredTotal)}</b>
      </span>`;
  }

  if(!list)return;

  if(!rows.length){
    list.innerHTML=`
      <div class="investment-expense-warning-404">
        투자지출과 투자수익을 예산 구분으로 사용한 지출을 모두 확인했지만
        표시할 내역이 없습니다.
      </div>`;
    return;
  }

  if(!filtered.length){
    list.innerHTML=`
      <div class="investment-expense-warning-404">
        투자 관련 지출은 ${rows.length}건 있지만 현재 검색조건에 맞는 내역이 없습니다.
        검색 초기화를 누르면 전체가 표시됩니다.
      </div>`;
    return;
  }

  list.innerHTML=filtered.map(row=>{
    const investment=(state.investments||[])
      .find(item=>item.id===row.investmentId);
    const statusText=investment?.status==='closed'
      ?'회수 완료'
      :'진행 중';
    const statusClass=investment?.status==='closed'
      ?'fixed'
      :'income';
    const profitUse=row.sourceKind405!=='investmentExpense';

    return `<div class="two-line-row investment-expense-row-400">
      <div class="row-top">
        <span>
          <b>${esc(investment?.name||'삭제된 투자')}</b>
          <span class="badge ${statusClass}">${statusText}</span>
          <span class="${profitUse?'investment-profit-use-badge-405':'investment-expense-recovered-404'}">
            ${esc(row.displayKind405)}
          </span>
          · ${esc(row.description||'투자 관련 지출')}
        </span>
        <span class="negative">-${won(row.amount)}</span>
      </div>

      <div class="row-sub">
        <span>
          ${esc(row.date||'')} ·
          <span class="investment-expense-source-388">
            ${esc(investmentExpensePaymentLabel388(row))}
          </span>
          ${row.memo
            ?`<span class="investment-expense-linked-388">${esc(row.memo)}</span>`
            :''
          }
        </span>

        <span>
          <button type="button" class="small-btn"
            data-expense-edit405="${esc(row.id)}">수정</button>
          <button type="button" class="small-btn danger"
            data-expense-delete405="${esc(row.id)}">삭제</button>
        </span>
      </div>
    </div>`;
  }).join('');

  const rowMap=new Map(filtered.map(row=>[row.id,row]));

  list.querySelectorAll('[data-expense-edit405]')
    .forEach(button=>{
      button.addEventListener('click',()=>{
        const row=rowMap.get(button.dataset.expenseEdit405);
        if(row)editInvestmentExpenseRow405(row);
      });
    });

  list.querySelectorAll('[data-expense-delete405]')
    .forEach(button=>{
      button.addEventListener('click',()=>{
        const row=rowMap.get(button.dataset.expenseDelete405);
        if(row)deleteInvestmentExpenseRow405(row);
      });
    });
}

renderInvestmentExpenses404=renderInvestmentExpenses405;
renderInvestmentExpenses388=renderInvestmentExpenses405;


// ─────────────────────────────────────────────
// 월별 예산 기간검색 옆 지난해·올해·다음해
// ─────────────────────────────────────────────
function setBudgetHistoryYear405(year){
  const numeric=Number(year);
  if(!Number.isFinite(numeric))return;

  const start=document.getElementById('budgetHistoryStart404');
  const end=document.getElementById('budgetHistoryEnd404');

  if(start)start.value=`${numeric}-01`;
  if(end)end.value=`${numeric}-12`;

  renderBudgetHistory402();
}

function ensureBudgetHistoryYearButtons405(){
  let existingWrap=document.getElementById('budgetHistoryRange404');
  if(!existingWrap&&typeof ensureBudgetHistoryRangeBefore405==='function')ensureBudgetHistoryRangeBefore405();

  const wrap=document.getElementById('budgetHistoryRange404');
  if(!wrap)return null;

  document.getElementById('budgetHistoryCurrentYear404')?.remove();

  let buttons=document.getElementById('budgetHistoryYearButtons405');

  if(!buttons){
    const currentYear=Number(currentMonth().slice(0,4));

    buttons=document.createElement('div');
    buttons.id='budgetHistoryYearButtons405';
    buttons.className='budget-history-year-buttons-405';
    buttons.innerHTML=`
      <button type="button" class="small-btn"
        onclick="setBudgetHistoryYear405(${currentYear-1})">지난해</button>
      <button type="button" class="small-btn"
        onclick="setBudgetHistoryYear405(${currentYear})">올해</button>
      <button type="button" class="small-btn"
        onclick="setBudgetHistoryYear405(${currentYear+1})">다음해</button>`;

    wrap.appendChild(buttons);
  }

  return buttons;
}

const ensureBudgetHistoryRangeBefore405=ensureBudgetHistoryRange404;
ensureBudgetHistoryRange404=function(){
  const result=ensureBudgetHistoryRangeBefore405();
  ensureBudgetHistoryYearButtons405();
  return result;
};

const renderBudgetHistoryBefore405=renderBudgetHistory402;
renderBudgetHistory402=function(){
  ensureBudgetHistoryRange404();
  const result=renderBudgetHistoryBefore405();
  ensureBudgetHistoryYearButtons405();
  return result;
};

const renderAllBefore405=renderAll;
renderAll=function(){
  const result=renderAllBefore405();

  forceVersion405();
  ensureInvestmentExpenseSection404();
  renderInvestmentExpenses405();
  ensureBudgetHistoryYearButtons405();

  return result;
};

const buildBackupBefore405=buildBackup27;
buildBackup27=function(scope='all'){
  const data=buildBackupBefore405(scope);
  data.backupVersion="42";
  return data;
};

forceVersion405();
ensureInvestmentExpenseSection404();
renderInvestmentExpenses405();
ensureBudgetHistoryYearButtons405();

window.addEventListener('load',()=>{
  forceVersion405();
  ensureInvestmentExpenseSection404();
  renderInvestmentExpenses405();
  ensureBudgetHistoryYearButtons405();
});

setTimeout(()=>{
  forceVersion405();
  renderInvestmentExpenses405();
  ensureBudgetHistoryYearButtons405();
},900);
;

/* ---- [69] v406-investment-expense-treatment-script ---- */
// ===== 40.6차: 투자수익으로 결제할 때 처리방식 선택 =====

function forceVersion406(){
  document.title='가계부 52차';
  document.querySelectorAll('.version-pill')
    .forEach(element=>element.textContent='52차');

  const versionBox=[...document.querySelectorAll('.settings-box')]
    .find(box=>box.textContent.includes('현재 앱 버전'));

  if(versionBox){
    const paragraph=versionBox.querySelector('p');
    const badge=versionBox.querySelector('.badge');

    if(paragraph){
      paragraph.innerHTML=
        '<b>가계부 52차</b>가 적용되어 있습니다. '+
        '제목 옆의 차수와 이 표시가 같으면 최신 파일이 정상 적용된 상태입니다.';
    }
    if(badge)badge.textContent='현재 버전 52차';
  }
}


// ─────────────────────────────────────────────
// 1. 처리방식 선택 UI
// ─────────────────────────────────────────────
function investmentTreatmentFieldHtml406(kind){
  const id=kind==='purchase'
    ?'purchaseInvestmentTreatment406'
    :'cashflowInvestmentTreatment406';

  return `
    <label>투자수익 사용 처리방식</label>
    <select id="${id}">
      <option value="">처리방식을 선택해주세요</option>
      <option value="cost">투자원가에 포함</option>
      <option value="profitUse">투자 외 개인소비로 처리</option>
    </select>
    <div class="investment-treatment-preview-406"
      id="${id}Preview">
      투자수익을 선택하면 처리방식을 반드시 선택해야 합니다.
    </div>`;
}

function ensureInvestmentTreatmentField406(kind){
  const budgetSelect=document.getElementById(
    kind==='purchase'
      ?'purchaseBudgetSource'
      :'cashflowBudgetSource'
  );
  if(!budgetSelect)return null;

  const budgetWrap=budgetSelect.parentElement;
  const wrapId=kind==='purchase'
    ?'purchaseInvestmentTreatmentWrap406'
    :'cashflowInvestmentTreatmentWrap406';

  let wrap=document.getElementById(wrapId);

  if(!wrap){
    wrap=document.createElement('div');
    wrap.id=wrapId;
    wrap.className='investment-treatment-wrap-406';
    wrap.hidden=true;
    wrap.innerHTML=investmentTreatmentFieldHtml406(kind);
    budgetWrap.insertAdjacentElement('afterend',wrap);
  }

  const select=wrap.querySelector('select');

  if(select&&select.dataset.listener406!=='1'){
    select.dataset.listener406='1';
    select.addEventListener('change',()=>{
      updateInvestmentTreatmentUI406(kind);
    });
  }

  return wrap;
}

function treatmentSelect406(kind){
  return document.getElementById(
    kind==='purchase'
      ?'purchaseInvestmentTreatment406'
      :'cashflowInvestmentTreatment406'
  );
}

function updateInvestmentTreatmentUI406(kind,preferredValue){
  const wrap=ensureInvestmentTreatmentField406(kind);
  const budgetSelect=document.getElementById(
    kind==='purchase'
      ?'purchaseBudgetSource'
      :'cashflowBudgetSource'
  );
  const treatment=treatmentSelect406(kind);

  if(!wrap||!budgetSelect||!treatment)return;

  const isInvestment=isInvestmentProfitBudget389(budgetSelect.value);
  wrap.hidden=!isInvestment;
  treatment.required=isInvestment;

  if(!isInvestment){
    treatment.value='';
  }else if(
    preferredValue!==undefined&&
    [...treatment.options].some(option=>option.value===preferredValue)
  ){
    treatment.value=preferredValue;
  }

  const preview=document.getElementById(`${treatment.id}Preview`);
  if(!preview)return;

  preview.classList.remove('cost-406','profit-use-406');

  if(treatment.value==='cost'){
    preview.classList.add('cost-406');
    preview.innerHTML=
      '<b>투자원가로 반영:</b> 현재 투자금에 반영되고 투자수익 계산 원가에 포함됩니다. '+
      '생활비 예산에서는 차감되지 않으며 투자수익에서 이중 차감되지 않습니다.';
  }else if(treatment.value==='profitUse'){
    preview.classList.add('profit-use-406');
    preview.innerHTML=
      '<b>투자 외 개인소비:</b> 현재 투자금은 그대로이고 남은 투자수익에서만 차감합니다. '+
      '생활비 예산에서는 차감되지 않습니다.';
  }else{
    preview.textContent=
      '투자수익을 선택하면 투자원가 지출인지 개인소비인지 반드시 선택해야 합니다.';
  }
}

function existingTreatment406(row){
  if(!row)return '';
  if(row.investmentTreatment406)return row.investmentTreatment406;
  if(row.investmentExpenseId388)return 'cost';
  if(isInvestmentProfitBudget389(row.budgetSource))return 'profitUse';
  return '';
}

function ensureAllInvestmentTreatmentFields406(){
  ensureInvestmentTreatmentField406('cashflow');
  ensureInvestmentTreatmentField406('purchase');
  updateInvestmentTreatmentUI406('cashflow');
  updateInvestmentTreatmentUI406('purchase');
}

document.addEventListener('change',event=>{
  if(event.target?.id==='cashflowBudgetSource'){
    updateInvestmentTreatmentUI406('cashflow');
  }
  if(event.target?.id==='purchaseBudgetSource'){
    updateInvestmentTreatmentUI406('purchase');
  }
});


// ─────────────────────────────────────────────
// 2. 신규 입력·수정 시 처리방식 표시
// ─────────────────────────────────────────────
const openCashflowModalBefore406=openCashflowModal;
openCashflowModal=function(type='income'){
  const result=openCashflowModalBefore406(type);

  setTimeout(()=>{
    ensureInvestmentTreatmentField406('cashflow');
    const treatment=treatmentSelect406('cashflow');
    if(treatment)treatment.value='';
    updateInvestmentTreatmentUI406('cashflow');
  },0);

  return result;
};

const openPurchaseModalBefore406=openPurchaseModal;
openPurchaseModal=function(...args){
  const result=openPurchaseModalBefore406(...args);

  setTimeout(()=>{
    ensureInvestmentTreatmentField406('purchase');
    const treatment=treatmentSelect406('purchase');
    if(treatment)treatment.value='';
    updateInvestmentTreatmentUI406('purchase');
  },0);

  return result;
};

// 투자원가로 연결된 직접 지출도 투자원가 전용창이 아니라 원래 직접 지출창에서 수정
const editCashflowBefore406=editCashflow;
editCashflow=function(id){
  const row=(state.cashflows||[]).find(item=>item.id===id);

  if(row?.investmentTreatment406){
    const expenseId=row.investmentExpenseId388;
    row.investmentExpenseId388='';
    let result;

    try{
      result=editCashflowBefore406(id);
    }finally{
      row.investmentExpenseId388=expenseId;
    }

    setTimeout(()=>{
      ensureInvestmentTreatmentField406('cashflow');
      updateInvestmentTreatmentUI406(
        'cashflow',
        existingTreatment406(row)
      );
    },0);

    return result;
  }

  const result=editCashflowBefore406(id);

  setTimeout(()=>{
    ensureInvestmentTreatmentField406('cashflow');
    updateInvestmentTreatmentUI406(
      'cashflow',
      existingTreatment406(row)
    );
  },0);

  return result;
};

const editPurchaseBefore406=editPurchase;
editPurchase=function(id){
  const row=purchaseById(id);

  if(row?.investmentTreatment406){
    const expenseId=row.investmentExpenseId388;
    row.investmentExpenseId388='';
    let result;

    try{
      result=editPurchaseBefore406(id);
    }finally{
      row.investmentExpenseId388=expenseId;
    }

    setTimeout(()=>{
      ensureInvestmentTreatmentField406('purchase');
      updateInvestmentTreatmentUI406(
        'purchase',
        existingTreatment406(row)
      );
    },0);

    return result;
  }

  const result=editPurchaseBefore406(id);

  setTimeout(()=>{
    ensureInvestmentTreatmentField406('purchase');
    updateInvestmentTreatmentUI406(
      'purchase',
      existingTreatment406(row)
    );
  },0);

  return result;
};


// ─────────────────────────────────────────────
// 3. 저장 직전에 선택값을 보존하고 저장 시 원가·개인소비로 분리
// ─────────────────────────────────────────────
let pendingInvestmentTreatment406=null;

function captureInvestmentTreatment406(kind){
  const form=document.getElementById(
    kind==='purchase'
      ?'purchaseForm'
      :'cashflowForm'
  );
  if(!form)return null;

  const budgetSource=document.getElementById(
    kind==='purchase'
      ?'purchaseBudgetSource'
      :'cashflowBudgetSource'
  )?.value||'personal';

  const oldId=document.getElementById(
    kind==='purchase'
      ?'purchaseId'
      :'cashflowId'
  )?.value||'';

  const rows=kind==='purchase'
    ?(state.purchases||[])
    :(state.cashflows||[]);

  const oldRow=oldId
    ?rows.find(row=>row.id===oldId)
    :null;

  return {
    kind,
    oldId,
    beforeIds:new Set(rows.map(row=>row.id)),
    budgetSource,
    treatment:isInvestmentProfitBudget389(budgetSource)
      ?(treatmentSelect406(kind)?.value||'')
      :'',
    oldExpenseId:oldRow?.investmentExpenseId388||'',
    oldTreatment:existingTreatment406(oldRow),
    date:document.getElementById(
      kind==='purchase'
        ?'purchaseDate'
        :'cashflowDate'
    )?.value||'',
    description:document.getElementById(
      kind==='purchase'
        ?'purchaseMerchant'
        :'cashflowDescription'
    )?.value?.trim()||'',
    amount:parseMoney(
      document.getElementById(
        kind==='purchase'
          ?'purchaseAmount'
          :'cashflowAmount'
      )?.value||0
    ),
    sourceId:document.getElementById(
      kind==='purchase'
        ?'purchaseCard'
        :'cashflowAccount'
    )?.value||'',
    memo:document.getElementById(
      kind==='purchase'
        ?'purchaseMemo'
        :'cashflowMemo'
    )?.value?.trim()||''
  };
}

document.addEventListener('submit',event=>{
  if(event.target?.id==='cashflowForm'){
    const type=document.getElementById('cashflowType')?.value;
    if(type!=='expense')return;

    const pending=captureInvestmentTreatment406('cashflow');

    if(
      isInvestmentProfitBudget389(pending?.budgetSource)&&
      !pending?.treatment
    ){
      event.preventDefault();
      event.stopImmediatePropagation();
      alert('투자수익 사용 처리방식을 선택해주세요.');
      treatmentSelect406('cashflow')?.focus();
      return;
    }

    pendingInvestmentTreatment406=pending;
  }

  if(event.target?.id==='purchaseForm'){
    const pending=captureInvestmentTreatment406('purchase');

    if(
      isInvestmentProfitBudget389(pending?.budgetSource)&&
      !pending?.treatment
    ){
      event.preventDefault();
      event.stopImmediatePropagation();
      alert('투자수익 사용 처리방식을 선택해주세요.');
      treatmentSelect406('purchase')?.focus();
      return;
    }

    pendingInvestmentTreatment406=pending;
  }
},true);

function findSavedTreatmentRow406(pending){
  if(!pending)return null;

  const rows=pending.kind==='purchase'
    ?(state.purchases||[])
    :(state.cashflows||[]);

  if(pending.oldId){
    return rows.find(row=>row.id===pending.oldId)||null;
  }

  const fresh=rows.filter(row=>!pending.beforeIds.has(row.id));

  return fresh.find(row=>
    (row.date||'')===pending.date&&
    Number(
      pending.kind==='purchase'
        ?row.totalAmount
        :row.amount
    )===Number(pending.amount)&&
    (
      pending.kind==='purchase'
        ?String(row.merchant||'')===pending.description
        :String(row.description||'')===pending.description
    )
  )||fresh[fresh.length-1]||null;
}

function investmentExpenseTombstones406(){
  state.investmentExpenseTombstones406=
    Array.isArray(state.investmentExpenseTombstones406)
      ?state.investmentExpenseTombstones406
      :[];

  return state.investmentExpenseTombstones406;
}

function addExpenseTombstone406(id){
  if(!id)return;
  const list=investmentExpenseTombstones406();
  if(!list.includes(id))list.push(id);
}

function removeExpenseTombstone406(id){
  if(!id)return;
  state.investmentExpenseTombstones406=
    investmentExpenseTombstones406()
      .filter(value=>value!==id);
}

function removeLinkedInvestmentExpense406(expenseId){
  if(!expenseId)return;

  addExpenseTombstone406(expenseId);
  state.investmentExpenses=(state.investmentExpenses||[])
    .filter(row=>row.id!==expenseId);
}

function upsertLinkedInvestmentExpense406(row,pending){
  const investmentId=investmentProfitBudgetId389(row.budgetSource);
  const investment=(state.investments||[])
    .find(item=>item.id===investmentId);

  if(!investment)return;

  const expenseId=
    row.investmentExpenseId388||
    pending.oldExpenseId||
    uid('invexp');

  removeExpenseTombstone406(expenseId);

  const account=pending.kind==='cashflow'
    ?accountById(row.accountId)
    :null;

  const expense=normalizeInvestmentExpense388({
    id:expenseId,
    investmentId,
    date:row.date||pending.date||today(),
    description:
      (
        pending.kind==='purchase'
          ?row.merchant
          :row.description
      )||'투자원가 지출',
    amount:Number(
      pending.kind==='purchase'
        ?row.totalAmount
        :row.amount
    )||0,
    paymentMethod:
      pending.kind==='purchase'
        ?'card'
        :account?.accountType==='cash'
          ?'cash'
          :'account',
    sourceId:
      pending.kind==='purchase'
        ?row.cardId||''
        :row.accountId||'',
    memo:row.memo||'',
    linkedPurchaseId:
      pending.kind==='purchase'
        ?row.id
        :'',
    linkedCashflowId:
      pending.kind==='cashflow'
        ?row.id
        :''
  });

  state.investmentExpenses=[
    ...(state.investmentExpenses||[])
      .filter(item=>item.id!==expenseId),
    expense
  ];

  row.investmentTreatment406='cost';
  row.investmentExpenseId388=expenseId;
  row.investmentExpensePayment388=true;
  row.excludeFromExpense388=true;
}

function reconcileInvestmentTreatment406(){
  const pending=pendingInvestmentTreatment406;
  pendingInvestmentTreatment406=null;

  if(!pending)return;

  const row=findSavedTreatmentRow406(pending);
  if(!row)return;

  const isInvestment=isInvestmentProfitBudget389(row.budgetSource);

  if(!isInvestment){
    removeLinkedInvestmentExpense406(
      pending.oldExpenseId||row.investmentExpenseId388
    );
    delete row.investmentTreatment406;
    delete row.investmentExpenseId388;
    delete row.investmentExpensePayment388;
    delete row.excludeFromExpense388;
    return;
  }

  if(pending.treatment==='cost'){
    upsertLinkedInvestmentExpense406(row,pending);
    return;
  }

  removeLinkedInvestmentExpense406(
    pending.oldExpenseId||row.investmentExpenseId388
  );

  row.investmentTreatment406='profitUse';
  delete row.investmentExpenseId388;
  delete row.investmentExpensePayment388;
  delete row.excludeFromExpense388;
}

const saveStateBefore406=saveState;
saveState=function(){
  reconcileInvestmentTreatment406();
  return saveStateBefore406();
};


// ─────────────────────────────────────────────
// 4. 투자수익 이중 차감 방지
// ─────────────────────────────────────────────
investmentProfitExpenseRows389=function(investmentId){
  const value=investmentProfitBudgetValue389(investmentId);

  const card=(state.purchases||[])
    .filter(row=>
      (row.budgetSource||'personal')===value&&
      row.investmentTreatment406!=='cost'&&
      !row.investmentExpenseId388
    )
    .map(row=>({
      kind:'purchase',
      id:row.id,
      date:row.date,
      amount:Number(row.totalAmount||0)
    }));

  const account=(state.cashflows||[])
    .filter(row=>
      row.type==='expense'&&
      (row.budgetSource||'personal')===value&&
      row.investmentTreatment406!=='cost'&&
      !row.investmentExpenseId388
    )
    .map(row=>({
      kind:'cashflow',
      id:row.id,
      date:row.date,
      amount:Number(row.amount||0)
    }));

  return [...card,...account];
};


// ─────────────────────────────────────────────
// 5. 삭제된 원가 연결자료가 이전 브라우저 스냅샷에서 되살아나지 않도록 차단
// ─────────────────────────────────────────────
const normalizeStateBefore406=normalizeState;
normalizeState=function(raw){
  const normalized=normalizeStateBefore406(raw);

  normalized.investmentExpenseTombstones406=
    Array.isArray(raw?.investmentExpenseTombstones406)
      ?[...raw.investmentExpenseTombstones406]
      :[];

  return normalized;
};

try{
  const raw406=JSON.parse(localStorage.getItem(STORE_KEY)||'null');

  if(Array.isArray(raw406?.investmentExpenseTombstones406)){
    state.investmentExpenseTombstones406=[
      ...raw406.investmentExpenseTombstones406
    ];
  }
}catch(error){}

const collectInvestmentExpensesBefore406=collectInvestmentExpenses404;
collectInvestmentExpenses404=function(){
  const blocked=new Set(investmentExpenseTombstones406());

  return collectInvestmentExpensesBefore406()
    .filter(row=>!blocked.has(row.id));
};

const deleteInvestmentExpenseBefore406=deleteInvestmentExpense388;
deleteInvestmentExpense388=function(id){
  addExpenseTombstone406(id);
  return deleteInvestmentExpenseBefore406(id);
};


// ─────────────────────────────────────────────
// 6. 투자 목록·투자원가 전용창에 의미를 명확히 표시
// ─────────────────────────────────────────────
function clarifyInvestmentCostUI406(){
  document.querySelectorAll(
    '#investmentList353 .investment-row-buttons-399 button'
  ).forEach(button=>{
    const click=button.getAttribute('onclick')||'';

    if(!click.includes('openInvestmentExpense388'))return;

    button.textContent='원가 지출';
    button.classList.add('investment-cost-button-406');
    button.title=
      '현재 투자금에 반영되어 투자수익 계산 원가가 되는 비용을 등록합니다.';

    const actions=button.closest('.investment-row-actions-399');
    if(
      actions&&
      !actions.querySelector('.investment-cost-button-hint-406')
    ){
      const hint=document.createElement('small');
      hint.className='investment-cost-button-hint-406';
      hint.textContent='현재 투자금에 반영';
      actions.appendChild(hint);
    }
  });

  document.querySelectorAll(
    '#openInvestmentExpense388,'+
    '#investmentExpenseSection388 .section-head .actions button'
  ).forEach(button=>{
    button.textContent='+ 원가 지출';
    button.title=
      '현재 투자금에 반영되어 투자수익 계산 원가가 되는 비용을 등록합니다.';
  });

  const sectionSubtitle=document.querySelector(
    '#investmentExpenseSection388 .section-head .subtle'
  );

  if(sectionSubtitle){
    sectionSubtitle.textContent=
      '원가 지출은 현재 투자금과 투자수익 계산 원가에 반영되고, 개인소비는 투자수익에서만 차감됩니다.';
  }

  const form=document.getElementById('investmentExpenseForm388');
  if(form&&!form.querySelector('.investment-cost-explanation-406')){
    const head=form.querySelector('.modal-head');
    const explanation=document.createElement('div');
    explanation.className='investment-cost-explanation-406';
    explanation.innerHTML=
      '<b>이 창은 투자원가 전용입니다.</b> '+
      '여기서 입력한 금액은 현재 투자금과 투자수익 계산 원가에 반영됩니다. '+
      '투자수익으로 개인소비한 내역은 일반 지출창에서 처리방식을 '+
      '‘투자 외 개인소비’로 선택해주세요.';
    head?.insertAdjacentElement('afterend',explanation);
  }

  const title=document.getElementById('investmentExpenseTitle388');
  if(title&&title.textContent==='투자 지출 등록'){
    title.textContent='투자 원가 지출 등록';
  }
}

const renderInvestmentsBefore406=renderInvestments353;
renderInvestments353=function(){
  const result=renderInvestmentsBefore406();
  clarifyInvestmentCostUI406();
  return result;
};

const renderInvestmentExpensesBefore406=renderInvestmentExpenses388;
renderInvestmentExpenses388=function(){
  const result=renderInvestmentExpensesBefore406();
  clarifyInvestmentCostUI406();
  return result;
};

const openInvestmentExpenseBefore406=openInvestmentExpense388;
openInvestmentExpense388=function(...args){
  const result=openInvestmentExpenseBefore406(...args);

  setTimeout(()=>{
    clarifyInvestmentCostUI406();

    const title=document.getElementById('investmentExpenseTitle388');
    if(title){
      title.textContent=args[1]
        ?'투자 원가 지출 수정'
        :'투자 원가 지출 등록';
    }
  },0);

  return result;
};


// ─────────────────────────────────────────────
// 7. 투자 관련 지출 목록의 배지를 처리방식에 맞게 표시
// ─────────────────────────────────────────────
const investmentProfitUsageRowsBefore406=investmentProfitUsageRows405;
investmentProfitUsageRows405=function(){
  return investmentProfitUsageRowsBefore406()
    .filter(row=>{
      if(row.sourceKind405==='cashflow'){
        const source=(state.cashflows||[])
          .find(item=>item.id===row.sourceId405);
        return source?.investmentTreatment406!=='cost';
      }

      if(row.sourceKind405==='purchase'){
        const source=(state.purchases||[])
          .find(item=>item.id===row.sourceId405);
        return source?.investmentTreatment406!=='cost';
      }

      return true;
    });
};



// ─────────────────────────────────────────────
// 8. 백업·초기 실행
// ─────────────────────────────────────────────
const buildBackupBefore406=buildBackup27;
buildBackup27=function(scope='all'){
  const data=buildBackupBefore406(scope);
  data.backupVersion="42";
  return data;
};

const renderAllBefore406=renderAll;
renderAll=function(){
  const result=renderAllBefore406();

  forceVersion406();
  ensureAllInvestmentTreatmentFields406();
  clarifyInvestmentCostUI406();

  return result;
};

forceVersion406();
ensureAllInvestmentTreatmentFields406();
clarifyInvestmentCostUI406();
renderInvestments353();
renderInvestmentExpenses388();

window.addEventListener('load',()=>{
  forceVersion406();
  ensureAllInvestmentTreatmentFields406();
  clarifyInvestmentCostUI406();
});

setTimeout(()=>{
  forceVersion406();
  ensureAllInvestmentTreatmentFields406();
  clarifyInvestmentCostUI406();
},800);
;

/* ---- [70] v407-splash-unlock-script ---- */
// ===== 40.7차: 투자 처리기능 유지 + 시작화면 반드시 해제 =====

function forceVersion407(){
  document.title='가계부 52차';

  document.querySelectorAll('.version-pill')
    .forEach(element=>element.textContent='52차');

  const versionBox=[...document.querySelectorAll('.settings-box')]
    .find(box=>box.textContent.includes('현재 앱 버전'));

  if(versionBox){
    const paragraph=versionBox.querySelector('p');
    const badge=versionBox.querySelector('.badge');

    if(paragraph){
      paragraph.innerHTML=
        '<b>가계부 52차</b>가 적용되어 있습니다. '+
        '투자지출 처리방식 선택 기능을 유지하면서 시작화면 멈춤을 수정했습니다.';
    }

    if(badge){
      badge.textContent='현재 버전 52차';
    }
  }
}

let splashUnlocked407=false;

function unlockSplash407(){
  if(splashUnlocked407)return;
  splashUnlocked407=true;

  const splash=document.getElementById('appSplash');
  if(!splash)return;

  /*
    예산 로딩용 클래스와 일반 숨김 클래스를 모두 적용하고,
    인라인 속성까지 지정해 이전 CSS나 함수가 다시 덮지 못하게 합니다.
  */
  splash.classList.add(
    'budget-ready-401',
    'hidden',
    'splash-unlocked-407'
  );

  splash.style.setProperty('opacity','0','important');
  splash.style.setProperty('visibility','hidden','important');
  splash.style.setProperty('pointer-events','none','important');
  splash.setAttribute('aria-hidden','true');

  setTimeout(()=>{
    splash.style.display='none';
  },350);
}

function safeFinalRender407(){
  /*
    어느 한 렌더 함수가 실패해도 시작화면 해제는 finally에서 반드시 실행됩니다.
    투자지출 처리방식과 기존 데이터는 건드리지 않습니다.
  */
  try{
    if(typeof forceVersion407==='function'){
      forceVersion407();
    }

    if(typeof renderAll==='function'){
      renderAll();
    }
  }catch(error){
    console.error('40.7차 최종 화면 렌더링 오류',error);

    try{
      if(typeof renderTop==='function')renderTop();
    }catch(renderTopError){}

    try{
      if(typeof renderInvestments353==='function'){
        renderInvestments353();
      }
    }catch(investmentError){}

    try{
      if(typeof renderInvestmentExpenses388==='function'){
        renderInvestmentExpenses388();
      }
    }catch(expenseError){}
  }finally{
    forceVersion407();
    unlockSplash407();
  }
}

/*
  기존 40.3차의 Firebase 대기 함수가 렌더 오류로 중간 종료되더라도
  무조건 finally에서 시작화면을 해제하도록 최종 함수를 교체합니다.
*/
releaseBudgetSplash401=unlockSplash407;

waitForStableBudget401=function(){
  const started=Date.now();
  const timer=setInterval(()=>{
    const cloudReady=
      typeof cloudInitialized!=='undefined'&&
      Boolean(cloudInitialized);
    const authReady=
      typeof firebaseAuth!=='undefined'&&
      Boolean(firebaseAuth);
    const timeout=Date.now()-started>=2500;

    if(cloudReady||authReady||timeout){
      clearInterval(timer);
      safeFinalRender407();
    }
  },100);
};

releaseAfterFinalData403=async function(){
  try{
    const started=Date.now();

    while(Date.now()-started<2500){
      const cloudReady=
        typeof cloudInitialized!=='undefined'&&
        Boolean(cloudInitialized);

      if(cloudReady)break;

      await new Promise(resolve=>setTimeout(resolve,100));
    }
  }catch(error){
    console.warn('40.7차 데이터 대기 중 오류',error);
  }finally{
    /*
      budgetStable403 값과 상관없이 화면을 열도록 설정합니다.
      이것이 40.6차에서 시작화면이 영구 정지한 핵심 수정입니다.
    */
    if(typeof budgetStable403!=='undefined'){
      budgetStable403=true;
    }

    safeFinalRender407();
  }
};

/* 정상 경로 */
document.addEventListener('DOMContentLoaded',()=>{
  forceVersion407();

  setTimeout(()=>{
    safeFinalRender407();
  },1200);
});

window.addEventListener('load',()=>{
  forceVersion407();

  setTimeout(()=>{
    safeFinalRender407();
  },300);
});

/*
  최종 안전장치:
  Firebase·렌더 함수·서비스워커 중 무엇이 실패해도 3초 후에는 반드시 앱을 엽니다.
*/
setTimeout(()=>{
  safeFinalRender407();
},3000);

setTimeout(forceVersion407,500);
setTimeout(forceVersion407,2000);
;

/* ---- [71] v408-stack-overflow-fix-script ---- */
// ===== 40.8차: 월별 예산 함수 상호 재귀 차단 =====

function forceVersion408(){
  document.title='가계부 52차';

  document.querySelectorAll('.version-pill')
    .forEach(element=>element.textContent='52차');

  const versionBox=[...document.querySelectorAll('.settings-box')]
    .find(box=>box.textContent.includes('현재 앱 버전'));

  if(versionBox){
    const paragraph=versionBox.querySelector('p');
    const badge=versionBox.querySelector('.badge');

    if(paragraph){
      paragraph.innerHTML=
        '<b>가계부 52차</b>가 적용되어 있습니다. '+
        '투자지출 처리방식은 유지하고 클라우드 불러오기 재귀호출 오류를 수정했습니다.';
    }

    if(badge){
      badge.textContent='현재 버전 52차';
    }
  }
}

/*
  40.5차에서 생성된 상호호출:
  ensureBudgetHistoryRange404()
    → ensureBudgetHistoryYearButtons405()
    → ensureBudgetHistoryRange404()
    → 반복

  클라우드 자료를 받은 뒤 renderAll()이 실행될 때
  Maximum call stack size exceeded가 발생했습니다.
*/
function ensureBudgetHistoryYearButtons408(){
  let wrap=document.getElementById('budgetHistoryRange404');

  // 기간영역이 아직 없을 때만 40.4차 원본 생성함수를 한 번 실행
  if(!wrap&&typeof ensureBudgetHistoryRangeBefore405==='function'){
    ensureBudgetHistoryRangeBefore405();
    wrap=document.getElementById('budgetHistoryRange404');
  }

  if(!wrap)return null;

  document.getElementById('budgetHistoryCurrentYear404')?.remove();

  let buttons=document.getElementById('budgetHistoryYearButtons405');

  if(!buttons){
    const currentYear=Number(currentMonth().slice(0,4));

    buttons=document.createElement('div');
    buttons.id='budgetHistoryYearButtons405';
    buttons.className='budget-history-year-buttons-405';
    buttons.innerHTML=`
      <button type="button" class="small-btn"
        onclick="setBudgetHistoryYear405(${currentYear-1})">지난해</button>
      <button type="button" class="small-btn"
        onclick="setBudgetHistoryYear405(${currentYear})">올해</button>
      <button type="button" class="small-btn"
        onclick="setBudgetHistoryYear405(${currentYear+1})">다음해</button>`;

    wrap.appendChild(buttons);
  }

  return buttons;
}

// 기존 40.5차 함수를 재귀 없는 함수로 교체
ensureBudgetHistoryYearButtons405=ensureBudgetHistoryYearButtons408;

// 기간영역은 40.4차 원본을 한 번만 실행하고 버튼을 붙임
ensureBudgetHistoryRange404=function(){
  const result=
    typeof ensureBudgetHistoryRangeBefore405==='function'
      ?ensureBudgetHistoryRangeBefore405()
      :document.getElementById('budgetHistoryRange404');

  ensureBudgetHistoryYearButtons408();
  return result;
};


// ─────────────────────────────────────────────
// 시작화면 최종 해제와 중복 전체렌더 방지
// ─────────────────────────────────────────────
let renderAllRunning408=false;

function unlockSplash408(){
  const splash=document.getElementById('appSplash');
  if(!splash)return;

  splash.classList.add(
    'budget-ready-401',
    'hidden',
    'splash-unlocked-407',
    'splash-unlocked-408'
  );

  splash.style.setProperty('opacity','0','important');
  splash.style.setProperty('visibility','hidden','important');
  splash.style.setProperty('pointer-events','none','important');
  splash.setAttribute('aria-hidden','true');

  setTimeout(()=>{
    splash.style.display='none';
  },250);
}

releaseBudgetSplash401=unlockSplash408;

safeFinalRender407=function(){
  if(renderAllRunning408){
    unlockSplash408();
    return;
  }

  renderAllRunning408=true;

  try{
    forceVersion408();

    if(typeof renderAll==='function'){
      renderAll();
    }
  }catch(error){
    console.error('40.8차 최종 화면 렌더링 오류',error);
  }finally{
    renderAllRunning408=false;
    forceVersion408();
    unlockSplash408();
  }
};


// ─────────────────────────────────────────────
// 클라우드 상태 문구 보정
// ─────────────────────────────────────────────
const setCloudStatusBefore408=setCloudStatus;
setCloudStatus=function(kind,title,detail){
  if(
    title==='클라우드 불러오기 실패'&&
    String(detail||'').includes('Maximum call stack size exceeded')
  ){
    return setCloudStatusBefore408(
      '',
      '화면 처리 오류',
      '월별 예산 화면의 반복 호출이 감지되었습니다. 40.8차에서 수정되었습니다.'
    );
  }

  return setCloudStatusBefore408(kind,title,detail);
};


// ─────────────────────────────────────────────
// 백업 버전·초기 실행
// ─────────────────────────────────────────────
const buildBackupBefore408=buildBackup27;
buildBackup27=function(scope='all'){
  const data=buildBackupBefore408(scope);
  data.backupVersion="42";
  return data;
};

const renderAllBefore408=renderAll;
renderAll=function(){
  const result=renderAllBefore408();

  forceVersion408();
  ensureBudgetHistoryYearButtons408();

  return result;
};

forceVersion408();

document.addEventListener('DOMContentLoaded',()=>{
  forceVersion408();

  setTimeout(()=>{
    try{
      ensureBudgetHistoryRange404();
    }catch(error){
      console.error('40.8차 월별 예산 초기화 오류',error);
    }finally{
      unlockSplash408();
    }
  },500);
});

window.addEventListener('load',()=>{
  forceVersion408();

  setTimeout(()=>{
    safeFinalRender407();
  },150);
});

// Firebase 지연 또는 일부 렌더 오류가 있어도 화면은 반드시 열림
setTimeout(unlockSplash408,2500);
setTimeout(forceVersion408,800);
setTimeout(forceVersion408,2200);
;

/* ---- [72] v409-investment-expense-treatment-filter-script ---- */
// ===== 41차: 원가 추가지출 / 개인소비 지출 구분조회 =====

function forceVersion409(){
  document.title='가계부 52차';

  document.querySelectorAll('.version-pill')
    .forEach(element=>element.textContent='52차');

  const versionBox=[...document.querySelectorAll('.settings-box')]
    .find(box=>box.textContent.includes('현재 앱 버전'));

  if(versionBox){
    const paragraph=versionBox.querySelector('p');
    const badge=versionBox.querySelector('.badge');

    if(paragraph){
      paragraph.innerHTML=
        '<b>가계부 52차</b>가 적용되어 있습니다. '+
        '투자 관련 지출을 원가 추가지출과 개인소비 지출로 구분해 조회할 수 있습니다.';
    }

    if(badge){
      badge.textContent='현재 버전 52차';
    }
  }
}


// ─────────────────────────────────────────────
// 1. 지출 구분 판정
// ─────────────────────────────────────────────
function investmentExpenseKind409(row){
  /*
    state.investmentExpenses에 저장된 행은 총 투자원가에 포함되는 지출입니다.
    일반 직접 지출·카드 지출에서 투자수익을 사용한 가상 행은 개인소비입니다.
  */
  return row?.sourceKind405==='investmentExpense'
    ?'cost'
    :'personal';
}

function investmentExpenseKindLabel409(kind){
  return kind==='cost'
    ?'원가 추가지출'
    :'개인소비 지출';
}


// ─────────────────────────────────────────────
// 2. 기존 투자지출 검색영역에 구분 필터 추가
// ─────────────────────────────────────────────
function ensureInvestmentExpenseKindFilter409(){
  ensureInvestmentExpenseSection404();
  ensureInvestmentExpenseFilters400();

  const filters=document.getElementById('investmentExpenseFilters400');
  if(!filters)return null;

  let wrap=document.getElementById('investmentExpenseKindWrap409');

  if(!wrap){
    wrap=document.createElement('div');
    wrap.id='investmentExpenseKindWrap409';
    wrap.innerHTML=`
      <label>지출 구분</label>
      <select id="investmentExpenseKindFilter409">
        <option value="">전체 지출</option>
        <option value="cost">원가 추가지출</option>
        <option value="personal">개인소비 지출</option>
      </select>`;

    const startWrap=document.getElementById(
      'investmentExpenseStart400'
    )?.parentElement;

    if(startWrap){
      filters.insertBefore(wrap,startWrap);
    }else{
      filters.appendChild(wrap);
    }
  }

  const select=document.getElementById('investmentExpenseKindFilter409');

  if(select&&select.dataset.listener409!=='1'){
    select.dataset.listener409='1';
    select.addEventListener('change',renderInvestmentExpenses409);
  }

  const reset=document.getElementById('investmentExpenseReset400');

  if(reset&&reset.dataset.listener409!=='1'){
    reset.dataset.listener409='1';

    reset.addEventListener('click',()=>{
      const kind=document.getElementById(
        'investmentExpenseKindFilter409'
      );

      if(kind)kind.value='';

      // 기존 초기화 리스너 뒤에도 구분값이 반영된 화면을 다시 그림
      setTimeout(renderInvestmentExpenses409,0);
    });
  }

  const section=document.getElementById('investmentExpenseSection388');
  const subtitle=section?.querySelector('.section-head .subtle');

  if(subtitle){
    subtitle.textContent=
      '원가 추가지출과 투자 외 개인소비 지출을 구분해 투자건·기간별로 조회합니다.';
  }

  let note=section?.querySelector('.investment-expense-kind-note-409');

  if(!note&&subtitle){
    note=document.createElement('div');
    note.className='investment-expense-kind-note-409';
    note.textContent=
      '원가 추가지출은 총 투자원가에 포함되고, 개인소비 지출은 남은 투자수익에서만 차감됩니다.';
    subtitle.insertAdjacentElement('afterend',note);
  }

  return select;
}


// ─────────────────────────────────────────────
// 3. 구분 필터를 적용한 최종 투자 관련 지출 렌더러
// ─────────────────────────────────────────────
function renderInvestmentExpenses409(){
  ensureInvestmentExpenseSection404();
  ensureInvestmentExpenseFilters400();
  ensureInvestmentExpenseKindFilter409();

  const rows=combinedInvestmentExpenseRows405();
  const investmentId=document.getElementById(
    'investmentExpenseInvestmentFilter400'
  )?.value||'';
  const kindFilter=document.getElementById(
    'investmentExpenseKindFilter409'
  )?.value||'';

  let start=document.getElementById('investmentExpenseStart400')?.value||'';
  let end=document.getElementById('investmentExpenseEnd400')?.value||'';

  if(start&&end&&start>end){
    [start,end]=[end,start];
  }

  const filtered=rows.filter(row=>{
    const kind=investmentExpenseKind409(row);

    if(investmentId&&row.investmentId!==investmentId)return false;
    if(kindFilter&&kind!==kindFilter)return false;
    if(start&&String(row.date||'')<start)return false;
    if(end&&String(row.date||'')>end)return false;

    return true;
  });

  const allCostRows=rows.filter(
    row=>investmentExpenseKind409(row)==='cost'
  );
  const allPersonalRows=rows.filter(
    row=>investmentExpenseKind409(row)==='personal'
  );

  const filteredCostRows=filtered.filter(
    row=>investmentExpenseKind409(row)==='cost'
  );
  const filteredPersonalRows=filtered.filter(
    row=>investmentExpenseKind409(row)==='personal'
  );

  const totalOf=list=>list.reduce(
    (sum,row)=>sum+Number(row.amount||0),
    0
  );

  const summary=document.getElementById('investmentExpenseSummary388');
  const filterSummary=document.getElementById(
    'investmentExpenseFilterSummary400'
  );
  const list=document.getElementById('investmentExpenseList388');
  const count=document.getElementById('investmentExpenseCount404');

  if(count){
    count.textContent=String(rows.length);
  }

  if(summary){
    summary.innerHTML=
      `투자 관련 지출 <b>${won(totalOf(rows))}</b> · ${rows.length}건`;
  }

  if(filterSummary){
    filterSummary.innerHTML=`
      <span class="investment-expense-summary-chip-400">
        검색 결과 <b>${filtered.length}건</b>
      </span>
      <span class="investment-expense-summary-chip-400">
        검색 합계 <b>${won(totalOf(filtered))}</b>
      </span>
      <span class="investment-expense-breakdown-409 cost-409">
        원가 추가 <b>${filteredCostRows.length}건 · ${won(totalOf(filteredCostRows))}</b>
      </span>
      <span class="investment-expense-breakdown-409 personal-409">
        개인소비 <b>${filteredPersonalRows.length}건 · ${won(totalOf(filteredPersonalRows))}</b>
      </span>`;
  }

  if(!list)return;

  if(!rows.length){
    list.innerHTML=`
      <div class="investment-expense-warning-404">
        저장된 원가 추가지출과 투자수익 개인소비 내역을 모두 확인했지만
        표시할 자료가 없습니다.
      </div>`;
    return;
  }

  if(!filtered.length){
    const selectedLabel=
      kindFilter
        ?investmentExpenseKindLabel409(kindFilter)
        :'현재 검색조건';

    list.innerHTML=`
      <div class="investment-expense-warning-404">
        전체 투자 관련 지출은 ${rows.length}건이지만
        ${esc(selectedLabel)}에 맞는 내역이 없습니다.
        검색 초기화를 누르면 전체가 표시됩니다.
      </div>`;
    return;
  }

  list.innerHTML=filtered.map(row=>{
    const investment=(state.investments||[])
      .find(item=>item.id===row.investmentId);

    const statusText=investment?.status==='closed'
      ?'회수 완료'
      :'진행 중';

    const statusClass=investment?.status==='closed'
      ?'fixed'
      :'income';

    const kind=investmentExpenseKind409(row);
    const kindLabel=investmentExpenseKindLabel409(kind);

    const restored=
      kind==='cost'&&(
        String(row.id||'').startsWith('invexp-purchase-')||
        String(row.id||'').startsWith('invexp-flow-')||
        String(row.id||'').startsWith('invexp-restored-')
      );

    return `<div class="two-line-row investment-expense-row-400">
      <div class="row-top">
        <span>
          <b>${esc(investment?.name||'삭제된 투자')}</b>
          <span class="badge ${statusClass}">${statusText}</span>
          <span class="investment-expense-treatment-badge-409 ${
            kind==='cost'?'cost-409':'personal-409'
          }">${esc(kindLabel)}</span>
          ${restored
            ?'<span class="investment-expense-recovered-404">연결기록 복구</span>'
            :''
          }
          · ${esc(row.description||'투자 관련 지출')}
        </span>

        <span class="negative">-${won(row.amount)}</span>
      </div>

      <div class="row-sub">
        <span>
          ${esc(row.date||'')} ·
          <span class="investment-expense-source-388">
            ${esc(investmentExpensePaymentLabel388(row))}
          </span>
          ${row.memo
            ?`<span class="investment-expense-linked-388">${esc(row.memo)}</span>`
            :''
          }
        </span>

        <span>
          <button type="button" class="small-btn"
            data-expense-edit409="${esc(row.id)}">수정</button>
          <button type="button" class="small-btn danger"
            data-expense-delete409="${esc(row.id)}">삭제</button>
        </span>
      </div>
    </div>`;
  }).join('');

  const rowMap=new Map(filtered.map(row=>[String(row.id),row]));

  list.querySelectorAll('[data-expense-edit409]')
    .forEach(button=>{
      button.addEventListener('click',()=>{
        const row=rowMap.get(button.dataset.expenseEdit409);
        if(row)editInvestmentExpenseRow405(row);
      });
    });

  list.querySelectorAll('[data-expense-delete409]')
    .forEach(button=>{
      button.addEventListener('click',()=>{
        const row=rowMap.get(button.dataset.expenseDelete409);
        if(row)deleteInvestmentExpenseRow405(row);
      });
    });
}


// 모든 과거 호출 경로가 41차 최종 렌더러를 사용하도록 통일
renderInvestmentExpenses404=renderInvestmentExpenses409;
renderInvestmentExpenses405=renderInvestmentExpenses409;
renderInvestmentExpenses388=renderInvestmentExpenses409;


// ─────────────────────────────────────────────
// 4. 전체 렌더·백업 버전
// ─────────────────────────────────────────────
const buildBackupBefore409=buildBackup27;

buildBackup27=function(scope='all'){
  const data=buildBackupBefore409(scope);
  data.backupVersion='41.2';
  return data;
};

const renderAllBefore409=renderAll;

renderAll=function(){
  const result=renderAllBefore409();

  forceVersion409();
  ensureInvestmentExpenseKindFilter409();
  renderInvestmentExpenses409();

  return result;
};

forceVersion409();

document.addEventListener('DOMContentLoaded',()=>{
  forceVersion409();

  setTimeout(()=>{
    ensureInvestmentExpenseKindFilter409();
    renderInvestmentExpenses409();
  },650);
});

window.addEventListener('load',()=>{
  forceVersion409();

  setTimeout(()=>{
    ensureInvestmentExpenseKindFilter409();
    renderInvestmentExpenses409();
  },250);
});

setTimeout(forceVersion409,1200);
;

