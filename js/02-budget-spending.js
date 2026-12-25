/*! 가계부 스크립트: 02-budget-spending — 예산 분할·월 소비·달력 상세·결제수단·통장 예상잔액(v273~v279) */
/* ---- [4] v273-budget-split-script ---- */
// ===== 29차 내 예산·목적자금 남은 금액 분리 표시 =====
function signedWon273(value){
  const n=Number(value||0);
  return `${n<0?'-':''}${won(Math.abs(n))}`;
}
function purposeBudgetSummary273(month){
  const details=(state.purposeFunds||[]).map(f=>({
    id:f.id,
    name:f.name||'목적자금',
    used:purposeSpent(f.id,month),
    available:purposeAvailable(f,month),
    monthlyAmount:Number(f.monthlyAmount||0),
    carryover:f.carryover==='carry'?'carry':'reset',
    startMonth:f.startMonth||'',
    active:f.active!==false
  })).filter(x=>!x.startMonth||x.startMonth<=month);
  return {
    details,
    usedTotal:details.reduce((s,x)=>s+Number(x.used||0),0),
    availableTotal:details.reduce((s,x)=>s+Number(x.available||0),0),
    monthlyFundingTotal:details.reduce((s,x)=>s+Number(x.monthlyAmount||0),0)
  };
}
const budgetMetrics273Base=budgetMetrics27;
budgetMetrics27=function(month){
  const base=budgetMetrics273Base(month),purpose=purposeBudgetSummary273(month);
  return {...base,purposeAvailableTotal:purpose.availableTotal,purposeFundDetails:purpose.details,purposeMonthlyFundingTotal:purpose.monthlyFundingTotal};
};

renderTop=function(){
  const m=document.getElementById('mainMonth').value||currentMonth(),s=budgetMetrics27(m),budget=document.getElementById('budgetStat'),monthLabel=`${Number(m.slice(5,7))}월`;
  document.getElementById('statBudgetLabel').textContent=`${monthLabel} 남은 예산`;
  document.getElementById('statIncomeLabel').textContent=`${monthLabel} 소득`;
  document.getElementById('statConsumptionLabel').textContent=`${monthLabel} 소비`;
  document.getElementById('statSavingsLabel').textContent=`${monthLabel} 저축`;
  document.getElementById('statCardDueLabel').textContent=`${monthLabel} 카드 결제예정`;
  document.getElementById('statBudget').textContent=signedWon273(s.remainingBudget);
  budget.classList.toggle('negative-budget',s.remainingBudget<0);
  document.getElementById('statBudgetSub').innerHTML=`
    <div class="budget-balance-split">
      <div class="budget-balance-chip"><span>내 예산 남음</span><b class="${s.remainingBudget<0?'negative':''}">${signedWon273(s.remainingBudget)}</b></div>
      <div class="budget-balance-chip"><span>목적자금(장부)</span><b class="${s.purposeAvailableTotal<0?'negative':''}">${signedWon273(s.purposeAvailableTotal)}</b></div>
    </div>
    <div class="budget-balance-note">내 예산 기준 ${won(s.budgetBase)} · 내 생활비 사용 ${won(s.personalSpent)} · 저축 예정 ${won(s.savingsPlanned)} · 목적자금 사용 ${won(s.purposeSpentTotal)} <button type="button" class="mini-link" onclick="setMonthlyBudget()">${s.hasBudget?'기준 수정':'기준 설정'}</button></div>`;
  document.getElementById('statIncome').textContent=won(s.income);
  document.getElementById('statConsumption').textContent=won(s.consumption);
  document.getElementById('statSavings').textContent=won(s.savingsCompleted);
  document.getElementById('statCardDue').textContent=won(s.cardDue);
  const savingsSub=document.querySelector('#savingsStat .sub');if(savingsSub)savingsSub.textContent=`완료 ${won(s.savingsCompleted)} · 예정 ${won(s.savingsPlanned)}`;
  bindSummaryClicks();
};

const renderBudget273Base=renderBudget;
renderBudget=function(){
  renderBudget273Base();
  const m=document.getElementById('mainMonth')?.value||currentMonth(),s=budgetMetrics27(m),el=document.getElementById('budgetPurposeSpent');
  if(el){el.textContent=signedWon273(s.purposeAvailableTotal);el.classList.toggle('negative',s.purposeAvailableTotal<0)}
};

const openMonthlyDetail273Base=openMonthlyDetail;
openMonthlyDetail=function(kind){
  if(kind!=='budget')return openMonthlyDetail273Base(kind);
  const m=document.getElementById('mainMonth').value||currentMonth(),s=budgetMetrics27(m),body=document.getElementById('monthlyDetailBody'),summary=document.getElementById('monthlyDetailSummary'),title=document.getElementById('monthlyDetailTitle');
  title.textContent=`${Number(m.slice(5,7))}월 예산 상세`;
  const rows=[
    detailRow27('내 예산 기준',s.budgetBase,s.hasBudget?'직접 설정한 월 예산':'별도 설정 전: 해당 월 소득 자동 적용'),
    detailRow27('내 생활비 사용',-s.personalSpent,'카드 구매금액과 직접 지출 중 내 생활비'),
    detailRow27('저축 배정(고정·일회성)',-s.savingsPlanned,'저축은 소비와 별도로 내 예산에서 차감'),
    detailRow27('내 예산 남음',s.remainingBudget,'내 예산 기준 - 생활비 사용 - 저축 배정'),
    detailRow27('목적자금 사용',-s.purposeSpentTotal,'목적자금별 이번 달 사용 합계'),
    detailRow27('목적자금(장부)',s.purposeAvailableTotal,'등록된 목적자금의 장부 기준 사용 가능 금액 합계'),
    ...(s.purposeFundDetails||[]).map(f=>detailRow27(`목적자금 · ${f.name}`,f.available,`${m} 사용 ${won(f.used)} · 매월 ${won(f.monthlyAmount)} · ${f.carryover==='carry'?'잔액 이월':'매월 초기화'}${f.active?'':' · 일시정지'}`))
  ];
  summary.innerHTML=`내 예산 남음 <b class="${s.remainingBudget<0?'negative':'positive'}">${signedWon273(s.remainingBudget)}</b> · 목적자금(장부) <b class="${s.purposeAvailableTotal<0?'negative':'positive'}">${signedWon273(s.purposeAvailableTotal)}</b>`;
  body.innerHTML=rows.join('');
  openDialog('monthlyDetailModal');
};
;

/* ---- [5] v275-monthly-spending-script ---- */
// ===== 29차 선택 월 카드·통장 소비 통합 =====
TAB_INFO.purchases=['월 소비내역','선택한 달의 카드 사용과 통장 직접 지출을 한 화면에서 확인합니다.'];

function allMonthlySpendingRows275(month){
  const cardRows=(state.purchases||[]).filter(p=>!month||(p.date||'').slice(0,7)===month).map(p=>{
    const card=cardById(p.cardId);
    return {kind:'card',id:p.id,date:p.date||'',title:p.merchant||'사용처',amount:Number(p.totalAmount||0),sourceId:p.cardId||'',sourceName:card?.name||'삭제된 카드',sourceColor:safeColor(card?.color,'#6b7280'),majorId:p.majorCategoryId||'',subId:p.subCategoryId||'',major:p.majorCategory||'미분류',sub:p.subCategory||'미분류',memo:p.memo||'',raw:p};
  });
  const accountRows=(state.cashflows||[]).filter(f=>f.type==='expense'&&(!month||(f.date||'').slice(0,7)===month)).map(f=>{
    const account=accountById(f.accountId);
    return {kind:'account',id:f.id,date:f.date||'',title:f.description||'통장 지출',amount:Number(f.amount||0),sourceId:f.accountId||'',sourceName:account?.name||'통장 미지정',sourceColor:safeColor(account?.color,'#16855a'),majorId:f.majorCategoryId||'',subId:f.subCategoryId||'',major:f.majorCategory||'미분류',sub:f.subCategory||'미분류',memo:f.memo||'',raw:f};
  });
  return [...cardRows,...accountRows].sort((a,b)=>(b.date||'').localeCompare(a.date||'')||String(b.id).localeCompare(String(a.id)));
}
function filteredMonthlySpendingRows275(){
  const month=document.getElementById('purchaseMonthFilter')?.value||currentMonth();
  const source=document.getElementById('purchaseSourceFilter275')?.value||'';
  const cardId=document.getElementById('purchaseCardFilter')?.value||'';
  const major=document.getElementById('purchaseMajorFilter')?.value||'';
  const sub=document.getElementById('purchaseSubFilter')?.value||'';
  const q=(document.getElementById('purchaseSearch')?.value||'').trim().toLowerCase();
  return allMonthlySpendingRows275(month).filter(r=>{
    if(source&&r.kind!==source)return false;
    if(cardId&&(r.kind!=='card'||r.sourceId!==cardId))return false;
    if(major&&r.majorId!==major)return false;
    if(sub&&r.subId!==sub)return false;
    if(q&&!`${r.title} ${r.sourceName} ${r.major} ${r.sub} ${r.memo}`.toLowerCase().includes(q))return false;
    return true;
  });
}
function monthlySpendingTableHtml275(rows,{compact=false}={}){
  if(!rows.length)return '<div class="empty">선택한 달의 소비내역이 없습니다.</div>';
  return `<div class="table-wrap"><table><thead><tr><th>사용일</th><th>구분</th><th>결제수단</th><th>사용처·항목</th><th>분류</th><th>금액</th>${compact?'':'<th>관리</th>'}</tr></thead><tbody>${rows.map(r=>{
    const isCard=r.kind==='card',raw=r.raw||{};
    const source=`<span class="badge ${isCard?'card':'transfer'}" style="border-left:4px solid ${r.sourceColor}">${esc(r.sourceName)}</span>`;
    const recurring=raw.recurringItemId?`<div class="generated-note">매월 ${isCard?'카드':'통장'} 자동반영</div>`:'';
    const cardMeta=isCard?`${Number(raw.installmentMonths||1)>1?Number(raw.installmentMonths)+'개월 할부':'일시불'}${(raw.schedules||[]).length?' · '+(raw.schedules||[]).map(s=>`${s.billingMonth} ${won(s.amount)}`).join(' / '):''}`:'';
    const accountMeta=!isCard&&raw.settled?`출금 확인 ${esc(raw.settledDate||raw.date||'')}`:'';
    const meta=[cardMeta,accountMeta,r.memo].filter(Boolean).join(' · ');
    const actions=isCard?`<button type="button" class="small-btn" onclick="editPurchase('${r.id}')">수정</button> <button type="button" class="small-btn danger" onclick="deletePurchase('${r.id}')">삭제</button>`:`<button type="button" class="small-btn" onclick="editCashflow('${r.id}')">수정</button> <button type="button" class="small-btn danger" onclick="deleteCashflow('${r.id}')">삭제</button>`;
    return `<tr><td data-label="사용일">${esc(r.date)}</td><td data-label="구분"><span class="source-badge-275 ${isCard?'card-source':'account-source'}">${isCard?'카드':'통장'}</span></td><td data-label="결제수단">${source}</td><td data-label="사용처·항목"><b>${esc(r.title)}</b>${recurring}${meta?`<div class="spending-meta-275">${esc(meta)}</div>`:''}</td><td data-label="분류">${esc(categoryDisplay(r.major,r.sub,r.majorId))}</td><td data-label="금액" class="amount">${won(r.amount)}</td>${compact?'':`<td data-label="관리">${actions}</td>`}</tr>`;
  }).join('')}</tbody></table></div>`;
}
function syncSpendingSourceFilter275(){
  const source=document.getElementById('purchaseSourceFilter275')?.value||'';
  const card=document.getElementById('purchaseCardFilter');
  if(card)card.disabled=source==='account';
}
function renderMonthlySpendingSummary275(rows){
  const el=document.getElementById('purchaseListSummary275');if(!el)return;
  const cardRows=rows.filter(r=>r.kind==='card'),accountRows=rows.filter(r=>r.kind==='account');
  const sum=list=>list.reduce((x,r)=>x+Number(r.amount||0),0);
  el.innerHTML=`<span class="summary-chip-275">전체 <b>${rows.length}건 · ${won(sum(rows))}</b></span><span class="summary-chip-275">카드 <b>${cardRows.length}건 · ${won(sum(cardRows))}</b></span><span class="summary-chip-275">통장 <b>${accountRows.length}건 · ${won(sum(accountRows))}</b></span>`;
}
renderPurchases=function(){
  syncSpendingSourceFilter275();
  const rows=filteredMonthlySpendingRows275();
  renderMonthlySpendingSummary275(rows);
  document.getElementById('purchaseTable').innerHTML=monthlySpendingTableHtml275(rows);
};
renderPurchaseCalendar=function(){
  const el=document.getElementById('purchaseCalendar');if(!el)return;
  const month=document.getElementById('purchaseMonthFilter')?.value||currentMonth(),first=new Date(month+'-01T00:00:00'),start=(first.getDay()+6)%7,days=daysInMonth(month),map={};
  filteredMonthlySpendingRows275().forEach(r=>{if((r.date||'').slice(0,7)!==month)return;const d=Number((r.date||'').slice(8));map[d]=map[d]||{amount:0,count:0,card:0,account:0};map[d].amount+=Number(r.amount||0);map[d].count++;map[d][r.kind]++});
  let cells=Array.from({length:start},()=>'<div class="calendar-day empty-day"></div>');
  for(let d=1;d<=days;d++){const v=map[d];cells.push(`<div class="calendar-day"><div class="calendar-date">${d}</div>${v?`<div class="calendar-total">${won(v.amount)}</div><div class="calendar-count">${v.count}건 · 카드 ${v.card} · 통장 ${v.account}</div>`:'<div class="calendar-count">내역 없음</div>'}</div>`)}
  el.innerHTML=`<div class="calendar-grid">${['월','화','수','목','금','토','일'].map(x=>`<div class="calendar-head">${x}</div>`).join('')}${cells.join('')}</div>`;
};
function openMonthlySpending275(){
  const month=document.getElementById('mainMonth')?.value||currentMonth();
  const monthFilter=document.getElementById('purchaseMonthFilter');if(monthFilter)monthFilter.value=month;
  const source=document.getElementById('purchaseSourceFilter275');if(source)source.value='';
  const card=document.getElementById('purchaseCardFilter');if(card)card.value='';
  const major=document.getElementById('purchaseMajorFilter');if(major)major.value='';
  const sub=document.getElementById('purchaseSubFilter');if(sub)sub.value='';
  const search=document.getElementById('purchaseSearch');if(search)search.value='';
  switchTab('purchases');renderPurchases();renderPurchaseCalendar();
  document.getElementById('purchases')?.scrollIntoView({behavior:'smooth',block:'start'});
}
document.getElementById('purchaseSourceFilter275')?.addEventListener('change',()=>{renderPurchases();renderPurchaseCalendar()});
renderAll();
;

/* ---- [6] v277-calendar-detail-edit-script ---- */
// ===== 29차 월 소비달력 날짜 상세 + 상세행 수정 연결 =====
const openDialogBefore277=openDialog;
openDialog=function(id){const d=document.getElementById(id);if(d)d.style.removeProperty('display');return openDialogBefore277(id)};
function openDetailEditor277(kind,id){
  closeDialog('monthlyDetailModal');
  setTimeout(()=>{
    if(kind==='purchase')editPurchase(id);
    else if(kind==='cashflow')editCashflow(id);
    else if(kind==='recurring')editRecurring(id);
    else if(kind==='fixedTransfer4746'){if(typeof openRecurringTransfer4746==='function')openRecurringTransfer4746(id);}
    else if(kind==='debt')editDebt(id);
    else if(kind==='purpose')editPurposeFund(id);
    else if(kind==='account')editAccount(id);
    else if(kind==='card')editCard(id);
    else if(kind==='spending')openMonthlySpending275();
    else if(kind==='payments')switchTab('payments');
    else if(kind==='recurringTab')switchTab('recurring');
    else if(kind==='budgetTab')switchTab('budget');
    else if(kind==='setBudget')setMonthlyBudget();
  },0);
}
function detailActionRow277(title,amount,meta,kind,id,badge=''){
  const action=kind?`onclick='openDetailEditor277(${JSON.stringify(kind)},${JSON.stringify(id||'')})'`:'';
  const tag=kind?'button':'div';
  const cls=kind?'two-line-row detail-edit-row-277':'two-line-row';
  const hint=kind?'<span class="detail-edit-hint-277">수정·보기 ›</span>':'<span></span>';
  return `<${tag} type="${kind?'button':''}" class="${cls}" ${action}><div class="row-top"><span>${esc(title)}${badge?' '+badge:''}</span><span>${Number(amount)<0?'-':''}${won(Math.abs(Number(amount)||0))}</span></div><div class="row-sub"><span>${esc(meta||'')}</span>${hint}</div></${tag}>`;
}
function openSpendingDayDetail277(date){
  const rows=filteredMonthlySpendingRows275().filter(r=>r.date===date);
  const cardRows=rows.filter(r=>r.kind==='card'),accountRows=rows.filter(r=>r.kind==='account');
  const sum=list=>list.reduce((s,r)=>s+Number(r.amount||0),0);
  const body=document.getElementById('monthlyDetailBody'),summary=document.getElementById('monthlyDetailSummary'),title=document.getElementById('monthlyDetailTitle');
  title.textContent=`${Number(date.slice(5,7))}월 ${Number(date.slice(8))}일 소비내역`;
  summary.innerHTML=`전체 <b>${won(sum(rows))}</b> · 카드 ${cardRows.length}건 ${won(sum(cardRows))} · 통장 ${accountRows.length}건 ${won(sum(accountRows))}`;
  body.innerHTML=rows.length?rows.map(r=>detailActionRow277(r.title,r.amount,`${r.kind==='card'?'카드':'통장'} · ${r.sourceName} · ${categoryDisplay(r.major,r.sub,r.majorId)}${r.memo?' · '+r.memo:''}`,r.kind==='card'?'purchase':'cashflow',r.id,`<span class="badge ${r.kind==='card'?'card':'transfer'}">${r.kind==='card'?'카드':'통장'}</span>`)).join(''):'<div class="empty">이 날짜의 소비내역이 없습니다.</div>';
  openDialog('monthlyDetailModal');
}

// 달력 날짜를 누르면 그날 카드+통장 소비를 합쳐서 보여줍니다.
renderPurchaseCalendar=function(){
  const el=document.getElementById('purchaseCalendar');if(!el)return;
  const month=document.getElementById('purchaseMonthFilter')?.value||currentMonth(),first=new Date(month+'-01T00:00:00'),start=(first.getDay()+6)%7,days=daysInMonth(month),map={};
  filteredMonthlySpendingRows275().forEach(r=>{if((r.date||'').slice(0,7)!==month)return;const d=Number((r.date||'').slice(8));map[d]=map[d]||{amount:0,count:0,card:0,account:0};map[d].amount+=Number(r.amount||0);map[d].count++;map[d][r.kind]++});
  let cells=Array.from({length:start},()=>'<div class="calendar-day empty-day"></div>');
  for(let d=1;d<=days;d++){
    const v=map[d],date=`${month}-${String(d).padStart(2,'0')}`;
    if(v)cells.push(`<button type="button" class="calendar-day calendar-day-clickable-277" onclick='openSpendingDayDetail277(${JSON.stringify(date)})' aria-label="${d}일 소비내역 ${v.count}건 상세 보기"><div class="calendar-date">${d}</div><div class="calendar-total">${won(v.amount)}</div><div class="calendar-count">${v.count}건 · 카드 ${v.card} · 통장 ${v.account}</div></button>`);
    else cells.push(`<div class="calendar-day"><div class="calendar-date">${d}</div><div class="calendar-count">내역 없음</div></div>`);
  }
  el.innerHTML=`<div class="calendar-grid">${['월','화','수','목','금','토','일'].map(x=>`<div class="calendar-head">${x}</div>`).join('')}${cells.join('')}</div>`;
};

// 소비목록은 행을 눌러도 바로 해당 수정화면으로 이어집니다.

// 카드 월 상세의 개별 청구 건도 눌러 카드사용 수정화면으로 이어집니다.
openCardMonthlyBreakdown272=function(cardId,month){
  const group=cardMonthlyGroups272(month).find(g=>g.cardId===cardId),body=document.getElementById('monthlyDetailBody'),summary=document.getElementById('monthlyDetailSummary'),title=document.getElementById('monthlyDetailTitle');if(!group){showCardMonthlyGroups272(month,false);return}
  title.textContent=`${Number(month.slice(5,7))}월 ${group.cardName} 상세내역`;
  summary.innerHTML=`카드 청구액 <b>${won(group.amount)}</b> · ${group.rows.length}건 <button type="button" class="small-btn card-detail-back" onclick='showCardMonthlyGroups272(${JSON.stringify(month)},false)'>← 카드별 목록</button>`;
  body.innerHTML=group.rows.sort((a,b)=>(a.purchase?.date||'').localeCompare(b.purchase?.date||'')).map(x=>detailActionRow277(x.purchase?.merchant||'사용처',Number(x.amount||0),`${x.purchase?.date||''} · ${Number(x.scheduleIndex)+1}/${x.purchase?.installmentMonths||1}회 · ${x.paid?'납부 완료':'결제 예정'}`,'purchase',x.purchase?.id||'')).join('')||'<div class="empty">세부내역이 없습니다.</div>';
};

// 상단 월 요약 상세도 실제 원본 수정화면까지 연결합니다.
const openMonthlyDetailBefore277=openMonthlyDetail;
openMonthlyDetail=function(kind){
  const m=document.getElementById('mainMonth').value||currentMonth(),s=budgetMetrics27(m),body=document.getElementById('monthlyDetailBody'),summary=document.getElementById('monthlyDetailSummary'),title=document.getElementById('monthlyDetailTitle');
  if(kind==='card')return openMonthlyDetailBefore277(kind);
  let rows=[];
  if(kind==='income'){
    title.textContent=`${Number(m.slice(5,7))}월 소득 내역`;
    rows=state.cashflows.filter(f=>f.type==='income'&&f.date?.slice(0,7)===m).sort((a,b)=>a.date.localeCompare(b.date)).map(f=>detailActionRow277(f.description,Number(f.amount),`${f.date} · ${accountById(f.accountId)?.name||'통장'} · ${categoryPath(f.majorCategory,f.subCategory)}`,'cashflow',f.id));
    summary.innerHTML=`합계 <b>${won(s.income)}</b>`;
  }else if(kind==='expense'){
    title.textContent=`${Number(m.slice(5,7))}월 소비 내역`;
    const p=state.purchases.filter(x=>x.date?.slice(0,7)===m).map(x=>({date:x.date,html:detailActionRow277(x.merchant,Number(x.totalAmount),`${x.date} · ${cardById(x.cardId)?.name||'카드'} · ${categoryPath(x.majorCategory,x.subCategory)}`,'purchase',x.id)}));
    const f=state.cashflows.filter(x=>x.type==='expense'&&x.date?.slice(0,7)===m).map(x=>({date:x.date,html:detailActionRow277(x.description,Number(x.amount),`${x.date} · ${accountById(x.accountId)?.name||'통장'} · ${categoryPath(x.majorCategory,x.subCategory)}`,'cashflow',x.id)}));
    rows=[...p,...f].sort((a,b)=>a.date.localeCompare(b.date)).map(x=>x.html);
    summary.innerHTML=`소비 합계 <b>${won(s.consumption)}</b> · 내 생활비 사용 <b>${won(s.personalSpent)}</b>`;
  }else if(kind==='savings'){
    title.textContent=`${Number(m.slice(5,7))}월 저축 내역`;
    const completed=savingsRowsForMonth(m);
    rows=state.recurringItems.filter(r=>r.type==='savings'&&r.active&&r.startMonth<=m&&(!r.endMonth||r.endMonth>=m)).sort((a,b)=>a.day-b.day).map(r=>{const done=completed.find(f=>f.recurringItemId===r.id);return detailActionRow277(r.description,Number(r.amount),`${recurringTargetText27(r)} · ${done?'이체 완료':'이체 예정'}`,'recurring',r.id)});
    summary.innerHTML=`예정 <b>${won(s.savingsPlanned)}</b> · 완료 <b>${won(s.savingsCompleted)}</b>`;
  }else if(kind==='budget'){
    title.textContent=`${Number(m.slice(5,7))}월 예산 상세`;
    rows=[
      detailActionRow277('내 예산 기준',s.budgetBase,s.hasBudget?'직접 설정한 월 예산':'별도 설정 전: 해당 월 소득 자동 적용','setBudget',''),
      detailActionRow277('내 생활비 사용',-s.personalSpent,'카드 구매금액과 직접 지출 중 내 생활비','spending',''),
      detailActionRow277('저축 배정(고정·일회성)',-s.savingsPlanned,'저축은 소비와 별도로 내 예산에서 차감','recurringTab',''),
      detailActionRow277('내 예산 남음',s.remainingBudget,'내 예산 기준 - 생활비 사용 - 저축 배정','budgetTab',''),
      detailActionRow277('목적자금 사용',-s.purposeSpentTotal,'목적자금별 이번 달 사용 합계','budgetTab',''),
      detailActionRow277('목적자금(장부)',s.purposeAvailableTotal,'등록된 목적자금의 장부 기준 사용 가능 금액 합계','budgetTab',''),
      ...(s.purposeFundDetails||[]).map(f=>detailActionRow277(`목적자금 · ${f.name}`,f.available,`${m} 사용 ${won(f.used)} · 매월 ${won(f.monthlyAmount)} · ${f.carryover==='carry'?'잔액 이월':'매월 초기화'}${f.active?'':' · 일시정지'}`,'purpose',f.id))
    ];
    summary.innerHTML=`내 예산 남음 <b class="${s.remainingBudget<0?'negative':'positive'}">${signedWon273(s.remainingBudget)}</b> · 목적자금(장부) <b class="${s.purposeAvailableTotal<0?'negative':'positive'}">${signedWon273(s.purposeAvailableTotal)}</b>`;
  }else return openMonthlyDetailBefore277(kind);
  body.innerHTML=rows.length?rows.join(''):'<div class="empty">해당 월 내역이 없습니다.</div>';
  openDialog('monthlyDetailModal');
};

// 다음 달 고정항목은 행을 누르면 고정항목 수정화면으로 이어집니다.
renderNextRecurringSchedule=function(){
  const el=document.getElementById('nextRecurringSchedule'),label=document.getElementById('nextRecurringMonthLabel');if(!el)return;
  const base=document.getElementById('mainMonth')?.value||currentMonth(),m=addMonths(base,1);if(label)label.textContent=`${Number(m.slice(5,7))}월에 자동 반영될 사용 중 항목입니다.`;
  const rows=state.recurringItems.filter(r=>r.active&&r.startMonth<=m&&(!r.endMonth||r.endMonth>=m)).sort((a,b)=>a.day-b.day||a.description.localeCompare(b.description));
  el.innerHTML=rows.length?rows.map(r=>`<button type="button" class="two-line-row next-recurring-click-277" onclick='editRecurring(${JSON.stringify(r.id)})'><div class="row-top"><span>${esc(r.description)} <span class="badge ${r.type==='income'?'income':r.type==='savings'?'transfer':'expense'}">${recurringKindLabel27(r)}</span></span><span>${won(r.amount)}</span></div><div class="row-sub"><span>${Number(m.slice(5,7))}월 ${Math.min(r.day,daysInMonth(m))}일 · ${esc(recurringTargetText27(r))}${r.type==='savings'?' · 소비 제외':''}</span><span class="detail-edit-hint-277">수정 ›</span></div></button>`).join(''):'<div class="empty">다음 달에 자동 반영될 고정항목이 없습니다.</div>';
};

renderAll();
;

/* ---- [7] v278-payment-method-budget-source-script ---- */
// ===== 29차 월 소비 결제수단별 1차 목록 + 예산 구분 표시 =====
function spendingBudgetInfo278(row){
  const raw=row?.raw||{};
  const source=raw.budgetSource||raw.purposeFundId||'personal';
  if(!source||source==='personal')return {id:'personal',label:'내 예산',type:'personal'};
  const fund=purposeFundById(source);
  return {id:source,label:fund?`목적자금 · ${fund.name}`:'목적자금',type:'purpose'};
}
function spendingBudgetBadge278(row){
  const b=spendingBudgetInfo278(row);
  return `<span class="budget-source-badge-278 ${b.type}">${esc(b.label)}</span>`;
}
function paymentMethodGroups278(month){
  const map=new Map();
  allMonthlySpendingRows275(month).forEach(row=>{
    const key=`${row.kind}:${row.sourceId||row.sourceName||'unknown'}`;
    if(!map.has(key))map.set(key,{kind:row.kind,sourceId:row.sourceId||'',sourceName:row.sourceName||((row.kind==='card')?'카드':'통장'),sourceColor:row.sourceColor,rows:[],amount:0,personal:0,purpose:0});
    const group=map.get(key),budget=spendingBudgetInfo278(row);
    group.rows.push(row);group.amount+=Number(row.amount||0);group[budget.type]+=Number(row.amount||0);
  });
  return [...map.values()].sort((a,b)=>{
    if(a.kind!==b.kind)return a.kind==='card'?-1:1;
    return String(a.sourceName).localeCompare(String(b.sourceName),'ko');
  });
}
function showMonthlySpendingGroups278(month='',open=true){
  const m=month||document.getElementById('mainMonth')?.value||currentMonth();
  const groups=paymentMethodGroups278(m);
  const body=document.getElementById('monthlyDetailBody'),summary=document.getElementById('monthlyDetailSummary'),title=document.getElementById('monthlyDetailTitle');
  const total=groups.reduce((s,g)=>s+g.amount,0),cardTotal=groups.filter(g=>g.kind==='card').reduce((s,g)=>s+g.amount,0),accountTotal=groups.filter(g=>g.kind==='account').reduce((s,g)=>s+g.amount,0);
  title.textContent=`${Number(m.slice(5,7))}월 소비 · 결제수단별`;
  summary.innerHTML=`소비 합계 <b>${won(total)}</b> · 카드 <b>${won(cardTotal)}</b> · 통장 <b>${won(accountTotal)}</b> <button type="button" class="small-btn card-detail-back" onclick="closeDialog('monthlyDetailModal');openMonthlySpending275()">전체 소비 화면</button>`;
  body.innerHTML=groups.length?groups.map(g=>{
    const sourceBadge=`<span class="badge ${g.kind==='card'?'card':'transfer'}" style="border-left:4px solid ${safeColor(g.sourceColor,g.kind==='card'?'#6b7280':'#16855a')}">${g.kind==='card'?'카드':'통장'}</span>`;
    const budgetBits=[];
    if(g.personal)budgetBits.push(`내 예산 ${won(g.personal)}`);
    if(g.purpose)budgetBits.push(`목적자금 ${won(g.purpose)}`);
    return `<button type="button" class="two-line-row detail-edit-row-277 payment-group-row-278" onclick='openMonthlySpendingSourceBreakdown278(${JSON.stringify(g.kind)},${JSON.stringify(g.sourceId)},${JSON.stringify(m)})'><div class="row-top"><span>${sourceBadge} ${esc(g.sourceName)}</span><span>${won(g.amount)}</span></div><div class="row-sub"><span>${g.rows.length}건${budgetBits.length?' · '+budgetBits.join(' · '):''}</span><span class="detail-edit-hint-277">내역 보기 ›</span></div></button>`;
  }).join(''):'<div class="empty">해당 월의 소비내역이 없습니다.</div>';
  if(open)openDialog('monthlyDetailModal');
}
function openMonthlySpendingSourceBreakdown278(kind,sourceId,month){
  const rows=allMonthlySpendingRows275(month).filter(r=>r.kind===kind&&String(r.sourceId||'')===String(sourceId||''));
  const sourceName=rows[0]?.sourceName||(kind==='card'?'카드':'통장');
  const body=document.getElementById('monthlyDetailBody'),summary=document.getElementById('monthlyDetailSummary'),title=document.getElementById('monthlyDetailTitle');
  const total=rows.reduce((s,r)=>s+Number(r.amount||0),0);
  const personal=rows.filter(r=>spendingBudgetInfo278(r).type==='personal').reduce((s,r)=>s+Number(r.amount||0),0);
  const purpose=rows.filter(r=>spendingBudgetInfo278(r).type==='purpose').reduce((s,r)=>s+Number(r.amount||0),0);
  title.textContent=`${Number(month.slice(5,7))}월 ${sourceName} 소비내역`;
  summary.innerHTML=`합계 <b>${won(total)}</b> · ${rows.length}건 · 내 예산 <b>${won(personal)}</b> · 목적자금 <b>${won(purpose)}</b> <button type="button" class="small-btn card-detail-back" onclick='showMonthlySpendingGroups278(${JSON.stringify(month)},false)'>← 결제수단별 목록</button>`;
  body.innerHTML=rows.length?rows.sort((a,b)=>(b.date||'').localeCompare(a.date||'')).map(r=>{
    const budget=spendingBudgetInfo278(r);
    const meta=`${r.date} · ${categoryDisplay(r.major,r.sub,r.majorId)} · ${budget.label}${r.memo?' · '+r.memo:''}`;
    return detailActionRow277(r.title,r.amount,meta,r.kind==='card'?'purchase':'cashflow',r.id,`<span class="budget-source-badge-278 ${budget.type}">${esc(budget.label)}</span>`);
  }).join(''):'<div class="empty">세부내역이 없습니다.</div>';
}

// 월 소비내역 표에서 결제수단 바로 옆에 내 예산/목적자금을 표시합니다.
monthlySpendingTableHtml275=function(rows,{compact=false}={}){
  if(!rows.length)return '<div class="empty">선택한 달의 소비내역이 없습니다.</div>';
  const budgetHead=compact?'':'<th>예산 구분</th>';
  return `<div class="table-wrap monthly-spending-table-278"><table><thead><tr><th>사용일</th><th>구분</th><th>결제수단</th>${budgetHead}<th>사용처·항목</th><th>분류</th><th>금액</th>${compact?'':'<th>관리</th>'}</tr></thead><tbody>${rows.map(r=>{
    const isCard=r.kind==='card',raw=r.raw||{},kind=isCard?'purchase':'cashflow';
    const source=`<span class="badge ${isCard?'card':'transfer'}" style="border-left:4px solid ${r.sourceColor}">${esc(r.sourceName)}</span>`;
    const recurring=raw.recurringItemId?`<div class="generated-note">매월 ${isCard?'카드':'통장'} 자동반영</div>`:'';
    const cardMeta=isCard?`${Number(raw.installmentMonths||1)>1?Number(raw.installmentMonths)+'개월 할부':'일시불'}${(raw.schedules||[]).length?' · '+(raw.schedules||[]).map(s=>`${s.billingMonth} ${won(s.amount)}`).join(' / '):''}`:'';
    const accountMeta=!isCard&&raw.settled?`출금 확인 ${esc(raw.settledDate||raw.date||'')}`:'';
    const meta=[cardMeta,accountMeta,r.memo].filter(Boolean).join(' · ');
    const actions=isCard?`<button type="button" class="small-btn" onclick="event.stopPropagation();editPurchase('${r.id}')">수정</button> <button type="button" class="small-btn danger" onclick="event.stopPropagation();deletePurchase('${r.id}')">삭제</button>`:`<button type="button" class="small-btn" onclick="event.stopPropagation();editCashflow('${r.id}')">수정</button> <button type="button" class="small-btn danger" onclick="event.stopPropagation();deleteCashflow('${r.id}')">삭제</button>`;
    const budgetCell=compact?'':`<td data-label="예산 구분">${spendingBudgetBadge278(r)}</td>`;
    return `<tr class="editable-row-277" tabindex="0" role="button" onclick='openDetailEditor277(${JSON.stringify(kind)},${JSON.stringify(r.id)})' onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click()}"><td data-label="사용일">${esc(r.date)}</td><td data-label="구분"><span class="source-badge-275 ${isCard?'card-source':'account-source'}">${isCard?'카드':'통장'}</span></td><td data-label="결제수단">${source}</td>${budgetCell}<td data-label="사용처·항목"><b>${esc(r.title)}</b>${recurring}${meta?`<div class="spending-meta-275">${esc(meta)}</div>`:''}</td><td data-label="분류">${esc(categoryDisplay(r.major,r.sub,r.majorId))}</td><td data-label="금액" class="amount">${won(r.amount)}</td>${compact?'':`<td data-label="관리">${actions}</td>`}</tr>`;
  }).join('')}</tbody></table></div>`;
};

// 날짜 상세에서도 예산 구분을 함께 보여줍니다.
openSpendingDayDetail277=function(date){
  const rows=filteredMonthlySpendingRows275().filter(r=>r.date===date);
  const cardRows=rows.filter(r=>r.kind==='card'),accountRows=rows.filter(r=>r.kind==='account');
  const sum=list=>list.reduce((s,r)=>s+Number(r.amount||0),0);
  const body=document.getElementById('monthlyDetailBody'),summary=document.getElementById('monthlyDetailSummary'),title=document.getElementById('monthlyDetailTitle');
  title.textContent=`${Number(date.slice(5,7))}월 ${Number(date.slice(8))}일 소비내역`;
  summary.innerHTML=`전체 <b>${won(sum(rows))}</b> · 카드 ${cardRows.length}건 ${won(sum(cardRows))} · 통장 ${accountRows.length}건 ${won(sum(accountRows))}`;
  body.innerHTML=rows.length?rows.map(r=>{const budget=spendingBudgetInfo278(r);return detailActionRow277(r.title,r.amount,`${r.kind==='card'?'카드':'통장'} · ${r.sourceName} · ${budget.label} · ${categoryDisplay(r.major,r.sub,r.majorId)}${r.memo?' · '+r.memo:''}`,r.kind==='card'?'purchase':'cashflow',r.id,`<span class="budget-source-badge-278 ${budget.type}">${esc(budget.label)}</span>`)}).join(''):'<div class="empty">이 날짜의 소비내역이 없습니다.</div>';
  openDialog('monthlyDetailModal');
};

// 홈 상단 월 소비를 누르면 상세거래보다 결제수단별 합계가 먼저 나옵니다.
const openMonthlyDetailBefore278=openMonthlyDetail;
openMonthlyDetail=function(kind){
  if(kind==='expense')return showMonthlySpendingGroups278(document.getElementById('mainMonth')?.value||currentMonth(),true);
  return openMonthlyDetailBefore278(kind);
};

renderAll();
;

/* ---- [8] v279-account-pending-projection-script ---- */
// ===== 29차 통장별 미반영 고정항목·반영 후 예상잔액 =====
function pendingAccountItems279(accountId,month){
  const m=month||document.getElementById('mainMonth')?.value||currentMonth();
  const rows=[];
  (state.cashflows||[]).forEach(f=>{
    if(!f.recurringItemId||f.recurringSavings||f.recurringOverride||f.settled||f.recurringMonth!==m)return;
    if((f.accountId||'')!==accountId)return;
    const amt=Number(f.amount||0),sign=f.type==='income'?1:-1;
    rows.push({kind:'recurring',recurringId:f.recurringItemId,flowId:f.id,date:f.date||`${m}-01`,title:f.description||'고정항목',amount:sign*amt,type:f.type==='income'?'income':'expense',label:f.type==='income'?'고정수입':'고정지출'});
  });
  const completed=savingsRowsForMonth(m);
  (state.recurringItems||[]).filter(r=>r.type==='savings'&&r.active&&r.startMonth<=m&&(!r.endMonth||r.endMonth>=m)).forEach(r=>{
    if(completed.some(f=>f.recurringItemId===r.id))return;
    const date=`${m}-${String(clampDay(m,r.day)).padStart(2,'0')}`,amt=Number(r.amount||0);
    if(r.accountId===accountId&&r.accountId!==r.targetAccountId)rows.push({kind:'recurring',recurringId:r.id,date,title:r.description||'고정저축',amount:-amt,type:'savingsOut',label:'고정저축 출금'});
    if(r.targetAccountId===accountId&&r.targetAccountId!==r.accountId)rows.push({kind:'recurring',recurringId:r.id,date,title:r.description||'고정저축',amount:amt,type:'savingsIn',label:'고정저축 입금'});
  });
  return rows.sort((a,b)=>(a.date||'').localeCompare(b.date||'')||(a.title||'').localeCompare(b.title||'','ko'));
}
function accountProjection279(accountId,month){
  const current=accountBalance(accountId),pending=pendingAccountItems279(accountId,month);
  const incoming=pending.filter(x=>x.amount>0).reduce((s,x)=>s+Number(x.amount||0),0);
  const outgoing=pending.filter(x=>x.amount<0).reduce((s,x)=>s+Math.abs(Number(x.amount||0)),0);
  const net=incoming-outgoing;
  return {current,pending,incoming,outgoing,net,projected:current+net};
}
function signedWon279(v){return `${Number(v)<0?'-':Number(v)>0?'+':''}${won(Math.abs(Number(v)||0))}`}
function projectionSummary279(p){
  return `<div class="projection-grid-279"><div class="projection-card-279"><span>현재 잔액</span><b class="${p.current<0?'negative':'positive'}">${signedWon279(p.current)}</b></div><div class="projection-card-279"><span>미반영 예정 ${p.pending.length}건</span><b class="${p.net<0?'negative':'positive'}">${signedWon279(p.net)}</b><div class="meta">들어올 돈 ${won(p.incoming)} · 나갈 돈 ${won(p.outgoing)}</div></div><div class="projection-card-279"><span>모두 반영 후 예상잔액</span><b class="${p.projected<0?'negative':'positive'}">${signedWon279(p.projected)}</b></div></div>`;
}
function reflectedAccountRows279(accountId,month){
  const rows=[];
  (state.cashflows||[]).forEach(f=>{
    if(f.recurringItemId&&!f.recurringOverride){
      if(!f.settled)return;
      const date=f.settledDate||f.date||'';if(date.slice(0,7)!==month||date>today())return;
      const aid=f.settledAccountId||f.accountId;if(aid!==accountId)return;
      const amt=Number(f.settledAmount||f.amount||0);
      rows.push({date,type:f.type,title:f.description,category:categoryPath(f.majorCategory,f.subCategory),account:accountById(aid)?.name||'',amount:f.type==='income'?amt:-amt,id:f.id,kind:'cashflow'});
      return;
    }
    const date=f.date||'';if(date.slice(0,7)!==month||date>today())return;
    const amt=Number(f.amount||0);
    if(f.type==='income'&&f.accountId===accountId)rows.push({date,type:'income',title:f.description,category:categoryPath(f.majorCategory,f.subCategory),account:accountById(f.accountId)?.name||'',amount:amt,id:f.id,kind:'cashflow'});
    if(f.type==='expense'&&f.accountId===accountId)rows.push({date,type:'expense',title:f.description,category:categoryPath(f.majorCategory,f.subCategory),account:accountById(f.accountId)?.name||'',amount:-amt,id:f.id,kind:'cashflow'});
    if(f.type==='transfer'){
      if(f.recurringSavings&&f.accountId===f.targetAccountId){
        if(f.accountId===accountId)rows.push({date,type:'savings',title:f.description||'고정저축',category:'같은 통장 내 저축',account:accountById(f.accountId)?.name||'',amount:0,id:f.id,kind:'cashflow'});
        return;
      }
      if(f.accountId===accountId)rows.push({date,type:'transfer',title:f.description||'통장 이체',category:'이체',account:`${accountById(f.accountId)?.name||''} → ${accountById(f.targetAccountId)?.name||''}`,amount:-amt,id:f.id,kind:'cashflow'});
      if(f.targetAccountId===accountId)rows.push({date,type:'transfer',title:f.description||'통장 이체 입금',category:'이체',account:`${accountById(f.accountId)?.name||''} → ${accountById(f.targetAccountId)?.name||''}`,amount:amt,id:f.id,kind:'cashflow'});
    }
  });
  allSchedules().forEach(s=>{
    const date=s.paidDate||'';if(!s.paid||s.paidAccountId!==accountId||date.slice(0,7)!==month||date>today())return;
    rows.push({date,type:'cardpay',title:`${s.card?.name||'카드'} 카드값 · ${s.purchase?.merchant||''}`,category:'카드값 출금',account:accountById(s.paidAccountId)?.name||'미지정',amount:-Number(s.amount||0),id:'',kind:'payments'});
  });
  return rows.sort((a,b)=>(b.date||'').localeCompare(a.date||''));
}
function openAccountBalanceProjection279(accountId,month=''){
  const m=month||document.getElementById('mainMonth')?.value||currentMonth(),a=accountById(accountId);if(!a)return;
  const p=accountProjection279(accountId,m),body=document.getElementById('monthlyDetailBody'),summary=document.getElementById('monthlyDetailSummary'),title=document.getElementById('monthlyDetailTitle');
  title.textContent=`${Number(m.slice(5,7))}월 ${a.name} 잔액 예상`;summary.innerHTML=projectionSummary279(p);
  const pending=`<button type="button" class="two-line-row detail-edit-row-277 pending-account-row-279" onclick='showPendingAccountItems279(${JSON.stringify(accountId)},${JSON.stringify(m)})'><div class="row-top"><span>잔액 미반영 예정항목 <span class="badge ${p.pending.length?'unpaid':'paid'}">${p.pending.length}건</span></span><span class="${p.net<0?'negative':'positive'}">${signedWon279(p.net)}</span></div><div class="row-sub"><span>들어올 돈 ${won(p.incoming)} · 나갈 돈 ${won(p.outgoing)}</span><span class="detail-edit-hint-277">목록 보기 ›</span></div></button>`;
  const applied=reflectedAccountRows279(accountId,m);
  const appliedButton=`<button type="button" class="two-line-row detail-edit-row-277" onclick='showReflectedAccountItems279(${JSON.stringify(accountId)},${JSON.stringify(m)})'><div class="row-top"><span>${Number(m.slice(5,7))}월 잔액 반영 완료내역</span><span>${applied.length}건</span></div><div class="row-sub"><span>이미 통장 잔액에 들어간 입출금·이체·카드값</span><span class="detail-edit-hint-277">내역 보기 ›</span></div></button>`;
  body.innerHTML=pending+appliedButton;openDialog('monthlyDetailModal');
}
function showPendingAccountItems279(accountId,month){
  const a=accountById(accountId);if(!a)return;const p=accountProjection279(accountId,month);
  const body=document.getElementById('monthlyDetailBody'),summary=document.getElementById('monthlyDetailSummary'),title=document.getElementById('monthlyDetailTitle');
  title.textContent=`${Number(month.slice(5,7))}월 ${a.name} 미반영 예정항목`;
  summary.innerHTML=`${p.pending.length}건 · 들어올 돈 <b>${won(p.incoming)}</b> · 나갈 돈 <b>${won(p.outgoing)}</b> · 반영 후 <b class="${p.projected<0?'negative':'positive'}">${signedWon279(p.projected)}</b> <button type="button" class="small-btn card-detail-back" onclick='openAccountBalanceProjection279(${JSON.stringify(accountId)},${JSON.stringify(month)})'>← 잔액 예상</button>`;
  body.innerHTML=p.pending.length?p.pending.map(r=>{const target=pendingRowActionTarget280(r);return detailActionRow277(r.title,r.amount,`${r.date} · ${r.label} · 아직 잔액 미반영`,target.kind,target.id,`<span class="badge ${r.amount>=0?'income':r.type==='savingsOut'?'transfer':'expense'}">${esc(r.label)}</span>`)}).join(''):'<div class="empty">잔액에 아직 반영되지 않은 고정항목이 없습니다.</div>';
  openDialog('monthlyDetailModal');
}
function showReflectedAccountItems279(accountId,month){
  const a=accountById(accountId);if(!a)return;const rows=reflectedAccountRows279(accountId,month);
  const body=document.getElementById('monthlyDetailBody'),summary=document.getElementById('monthlyDetailSummary'),title=document.getElementById('monthlyDetailTitle');
  const net=rows.reduce((s,r)=>s+Number(r.amount||0),0);title.textContent=`${Number(month.slice(5,7))}월 ${a.name} 반영 완료내역`;
  summary.innerHTML=`${rows.length}건 · 순증감 <b class="${net<0?'negative':'positive'}">${signedWon279(net)}</b> <button type="button" class="small-btn card-detail-back" onclick='openAccountBalanceProjection279(${JSON.stringify(accountId)},${JSON.stringify(month)})'>← 잔액 예상</button>`;
  body.innerHTML=rows.length?rows.map(r=>detailActionRow277(r.title,r.amount,`${r.date} · ${r.type==='income'?'소득':r.type==='expense'?'지출':r.type==='transfer'?'이체':'카드값'} · ${r.account}${r.category?' · '+r.category:''}`,r.kind==='payments'?'payments':'cashflow',r.id||'')).join(''):'<div class="empty">선택한 달에 잔액 반영이 완료된 내역이 없습니다.</div>';
  openDialog('monthlyDetailModal');
}
renderAll();
;

