/*! 가계부 스크립트: 03-cashflow-purpose-fund — 현금흐름 예측·마이너스통장·All 지출/목적자금·목적자금 수령(v280~v282, 29차) */
/* ---- [9] v280-cashflow-projection-script ---- */
// ===== 29차 카드값 포함 일별 통장잔액·마이너스통장 보충 =====
function isOverdraftAccount280(a){return !!a&&(a.accountType==='overdraft'||Number(a.initialBalance||0)<0)}
function overdraftLimit280(a){return Math.max(0,Number(a?.overdraftLimit||0))}
function pendingPriority280(r){return ({income:1,transferIn:2,savingsIn:2,topupIn:2,expense:5,savingsOut:6,transferOut:6,topupOut:6,cardDue:9})[r.type]||7}

// 계획 이체는 완료 전 실제 잔액에 반영하지 않습니다.
accountBalance=function(id){
  let total=Number(accountById(id)?.initialBalance||0);
  (state.cashflows||[]).forEach(f=>{
    if(f.plannedTopup){
      if(!f.plannedCompleted||(f.plannedCompletedDate||f.date||'')>today())return;
      const amt=Number(f.amount||0);if(f.accountId===id)total-=amt;if(f.targetAccountId===id)total+=amt;return;
    }
    if(f.recurringItemId&&!f.recurringOverride){if(!f.settled||(f.settledDate||'')>today())return;const amt=Number(f.settledAmount||f.amount||0),aid=f.settledAccountId||f.accountId;if(aid!==id)return;total+=f.type==='income'?amt:-amt;return}
    if((f.date||'')>today())return;const amt=Number(f.amount||0);if(f.type==='income'&&f.accountId===id)total+=amt;if(f.type==='expense'&&f.accountId===id)total-=amt;if(f.type==='transfer'){if(f.accountId===id)total-=amt;if(f.targetAccountId===id)total+=amt}
  });
  allSchedules().forEach(s=>{if(s.paid&&s.paidAccountId===id&&(s.paidDate||'')<=today())total-=Number(s.amount||0)});return total;
};

function pendingAccountItems280(accountId,month){
  const m=month||document.getElementById('mainMonth')?.value||currentMonth(),rows=[];
  (state.cashflows||[]).forEach(f=>{
    if(f.recurringSavings&&f.accountId&&f.accountId===f.targetAccountId)return;
    if(f.plannedTopup&&!f.plannedCompleted&&(f.date||'').slice(0,7)===m){
      const amt=Number(f.amount||0);if(f.accountId===accountId)rows.push({kind:'topup',flowId:f.id,date:f.date,title:f.description||'통장 잔액 보충 이체',amount:-amt,type:'topupOut',label:'보충 이체 출금'});if(f.targetAccountId===accountId)rows.push({kind:'topup',flowId:f.id,date:f.date,title:f.description||'통장 잔액 보충 이체',amount:amt,type:'topupIn',label:'보충 이체 입금'});return;
    }
    if(f.recurringItemId&&!f.recurringSavings&&!f.recurringOverride&&!f.settled&&f.recurringMonth===m&&(f.accountId||'')===accountId){const amt=Number(f.amount||0),sign=f.type==='income'?1:-1;rows.push({kind:'recurring',recurringId:f.recurringItemId,flowId:f.id,date:f.date||`${m}-01`,title:f.description||'고정항목',amount:sign*amt,type:f.type==='income'?'income':'expense',label:f.type==='income'?'고정수입':'고정지출'});return}
    if((f.date||'').slice(0,7)!==m||(f.date||'')<=today()||(f.recurringItemId&&!f.recurringOverride))return;
    const amt=Number(f.amount||0);
    if(f.type==='income'&&f.accountId===accountId)rows.push({kind:'cashflow',flowId:f.id,date:f.date,title:f.description||'예정 소득',amount:amt,type:'income',label:'예정 소득'});
    if(f.type==='expense'&&f.accountId===accountId)rows.push({kind:'cashflow',flowId:f.id,date:f.date,title:f.description||'예정 지출',amount:-amt,type:'expense',label:'예정 지출'});
    if(f.type==='transfer'){if(f.accountId===accountId)rows.push({kind:'cashflow',flowId:f.id,date:f.date,title:f.description||'예정 이체',amount:-amt,type:'transferOut',label:'예정 이체 출금'});if(f.targetAccountId===accountId)rows.push({kind:'cashflow',flowId:f.id,date:f.date,title:f.description||'예정 이체',amount:amt,type:'transferIn',label:'예정 이체 입금'})}
  });
  const completed=savingsRowsForMonth(m);
  (state.recurringItems||[]).filter(r=>r.type==='savings'&&r.active&&r.startMonth<=m&&(!r.endMonth||r.endMonth>=m)).forEach(r=>{if(completed.some(f=>f.recurringItemId===r.id))return;const date=`${m}-${String(clampDay(m,r.day)).padStart(2,'0')}`,amt=Number(r.amount||0);if(r.accountId===accountId&&r.accountId!==r.targetAccountId)rows.push({kind:'recurring',recurringId:r.id,date,title:r.description||'고정저축',amount:-amt,type:'savingsOut',label:'고정저축 출금'});if(r.targetAccountId===accountId&&r.targetAccountId!==r.accountId)rows.push({kind:'recurring',recurringId:r.id,date,title:r.description||'고정저축',amount:amt,type:'savingsIn',label:'고정저축 입금'})});
  const cardGroups=new Map();
  allSchedules().forEach(s=>{const c=s.card;if(!c||c.cardType==='debit'||s.paid||s.billingMonth!==m||c.accountId!==accountId)return;const date=cardPaymentDateForMonth4806(c,m),key=`${c.id}|${date}`;if(!cardGroups.has(key))cardGroups.set(key,{kind:'cardDue',cardId:c.id,date,title:`${c.name} 카드값`,amount:0,type:'cardDue',label:'카드 결제예정',count:0});const g=cardGroups.get(key);g.amount-=Number(s.amount||0);g.count++});
  rows.push(...cardGroups.values());
  return rows.sort((a,b)=>(a.date||'').localeCompare(b.date||'')||pendingPriority280(a)-pendingPriority280(b)||(a.title||'').localeCompare(b.title||'','ko'));
}
pendingAccountItems279=pendingAccountItems280;

function accountTimeline280(accountId,month){
  const a=accountById(accountId),current=accountBalance(accountId),pending=pendingAccountItems280(accountId,month),groups=[];let balance=current,minBalance=current;
  const map=new Map();pending.forEach(r=>{if(!map.has(r.date))map.set(r.date,[]);map.get(r.date).push(r)});
  [...map.entries()].sort((x,y)=>x[0].localeCompare(y[0])).forEach(([date,items])=>{items.sort((x,y)=>pendingPriority280(x)-pendingPriority280(y));const start=balance,net=items.reduce((s,r)=>s+Number(r.amount||0),0);balance+=net;minBalance=Math.min(minBalance,balance);const limit=overdraftLimit280(a),floor=isOverdraftAccount280(a)&&limit>0?-limit:0,shortage=Math.max(0,floor-balance),hasCard=items.some(r=>r.type==='cardDue');groups.push({date,items,start,net,balance,shortage,hasCard})});
  return {account:a,current,pending,days:groups,projected:balance,minBalance,firstShortage:groups.find(d=>d.shortage>0)||null};
}
function accountProjection279(accountId,month){const t=accountTimeline280(accountId,month),incoming=t.pending.filter(x=>x.amount>0).reduce((s,x)=>s+Number(x.amount||0),0),outgoing=t.pending.filter(x=>x.amount<0).reduce((s,x)=>s+Math.abs(Number(x.amount||0)),0),net=incoming-outgoing,a=t.account,limit=overdraftLimit280(a),projectedUsed=Math.abs(Math.min(0,t.projected)),remainingLimit=limit?Math.max(0,limit-projectedUsed):0;return {account:a,current:t.current,pending:t.pending,incoming,outgoing,net,projected:t.projected,minBalance:t.minBalance,days:t.days,firstShortage:t.firstShortage,overdraftLimit:limit,projectedUsed,remainingLimit}}
function projectionSummary279(p){const alertClass=p.firstShortage?' alert':'';return `<div class="projection-grid-279"><div class="projection-card-279"><span>현재 잔액</span><b class="${p.current<0?'negative':'positive'}">${signedWon279(p.current)}</b></div><div class="projection-card-279"><span>미반영 예정 ${p.pending.length}건</span><b class="${p.net<0?'negative':'positive'}">${signedWon279(p.net)}</b><div class="meta">들어올 돈 ${won(p.incoming)} · 나갈 돈 ${won(p.outgoing)}</div></div><div class="projection-card-279"><span>모두 반영 후 예상잔액</span><b class="${p.projected<0?'negative':'positive'}">${signedWon279(p.projected)}</b></div><div class="projection-card-279${alertClass}"><span>기간 중 최저 예상잔액</span><b class="${p.minBalance<0?'negative':'positive'}">${signedWon279(p.minBalance)}</b>${p.firstShortage?`<div class="meta">${p.firstShortage.date} 부족 ${won(p.firstShortage.shortage)}</div>`:''}</div></div>`}

function overdraftMetrics280(a,p){if(!isOverdraftAccount280(a))return '';const limit=overdraftLimit280(a),used=Math.abs(Math.min(0,p.current)),projected=Math.abs(Math.min(0,p.projected));return `<div class="overdraft-metrics-280"><div class="overdraft-metric-280"><span>한도액</span><b>${limit?won(limit):'미설정'}</b></div><div class="overdraft-metric-280"><span>현재 사용액</span><b>${won(used)}</b></div><div class="overdraft-metric-280"><span>예정 반영 후 남은 한도</span><b class="${limit&&projected>limit?'negative':'positive'}">${limit?won(Math.max(0,limit-projected)):'계산 불가'}</b></div></div>`}
function dailyTimelineHtml280(accountId,month,p){if(!p.days.length)return '<div class="empty">이 달에 예정된 입출금이 없습니다.</div>';return `<div class="daily-balance-list-280">${p.days.map(d=>`<button type="button" class="daily-balance-row-280 ${d.shortage?'shortage':''}" onclick='showTimelineDay280(${JSON.stringify(accountId)},${JSON.stringify(month)},${JSON.stringify(d.date)})'><div class="daily-balance-top-280"><span>${esc(d.date)} · ${d.items.length}건</span><span class="${d.balance<0?'negative':'positive'}">${signedWon279(d.balance)}</span></div><div class="daily-balance-sub-280"><span>당일 증감 ${signedWon279(d.net)} · ${d.items.map(x=>x.label).join(', ')}</span><span>${d.shortage?`부족 ${won(d.shortage)} ›`:'내역 ›'}</span></div></button>`).join('')}</div>`}
function topupSuggestions280(accountId,month,p){const sources=(state.accounts||[]).filter(a=>a.id!==accountId&&isOverdraftAccount280(a));if(!sources.length)return '';const days=p.days.filter(d=>d.hasCard&&d.shortage>0);if(!days.length)return '';return days.map(d=>`<div class="cash-warning-280"><b>${d.date} 카드값 결제 시 ${won(d.shortage)} 부족 예상</b><div class="meta">마이너스통장에서 카드결제 통장으로 보충 이체를 예정 등록할 수 있습니다.</div><div class="topup-actions-280"><button type="button" class="small-btn primary" onclick='openOverdraftTopup280(${JSON.stringify(accountId)},${JSON.stringify(d.date)},${Number(d.shortage)},${JSON.stringify(month)})'>마이너스통장에서 ${won(d.shortage)} 이체 예정</button></div></div>`).join('')}

function pendingRowHtml280(r,accountId,month){
  if(r.kind==='topup'){return `<div class="two-line-row pending-topup-280"><div class="row-top"><span><span class="badge transfer">보충 이체</span> ${esc(r.title)}</span><span class="${r.amount<0?'negative':'positive'}">${signedWon279(r.amount)}</span></div><div class="row-sub"><span>${esc(r.date)} · ${esc(r.label)} · 완료 전</span><span><button type="button" class="small-btn primary" onclick="completeTopup280('${r.flowId}')">이체 완료</button> <button type="button" class="small-btn danger" onclick="deleteTopup280('${r.flowId}')">삭제</button></span></div></div>`}
  const kind=r.kind==='cardDue'?'payments':r.kind==='cashflow'?'cashflow':'recurring',id=r.cardId||r.flowId||r.recurringId||'';return detailActionRow277(r.title,r.amount,`${r.date} · ${r.label} · 아직 잔액 미반영`,kind,id,`<span class="badge ${r.type==='cardDue'?'card':r.amount>=0?'income':r.type==='savingsOut'?'transfer':'expense'}">${esc(r.label)}${r.count?` ${r.count}건`:''}</span>`)
}
function showTimelineDay280(accountId,month,date){const a=accountById(accountId),p=accountProjection279(accountId,month),d=p.days.find(x=>x.date===date);if(!a||!d)return;const body=document.getElementById('monthlyDetailBody'),summary=document.getElementById('monthlyDetailSummary'),title=document.getElementById('monthlyDetailTitle');title.textContent=`${date} ${a.name} 예상내역`;summary.innerHTML=`당일 증감 <b class="${d.net<0?'negative':'positive'}">${signedWon279(d.net)}</b> · 반영 후 <b class="${d.balance<0?'negative':'positive'}">${signedWon279(d.balance)}</b> <button type="button" class="small-btn card-detail-back" onclick='openAccountBalanceProjection279(${JSON.stringify(accountId)},${JSON.stringify(month)})'>← 일별 잔액</button>`;body.innerHTML=d.items.map(r=>pendingRowHtml280(r,accountId,month)).join('');openDialog('monthlyDetailModal')}

function openAccountBalanceProjection279(accountId,month=''){const m=month||document.getElementById('mainMonth')?.value||currentMonth(),a=accountById(accountId);if(!a)return;const p=accountProjection279(accountId,m),body=document.getElementById('monthlyDetailBody'),summary=document.getElementById('monthlyDetailSummary'),title=document.getElementById('monthlyDetailTitle');title.textContent=`${Number(m.slice(5,7))}월 ${a.name} 잔액 예상`;summary.innerHTML=projectionSummary279(p)+overdraftMetrics280(a,p);const pending=`<button type="button" class="two-line-row detail-edit-row-277 pending-account-row-279" onclick='showPendingAccountItems279(${JSON.stringify(accountId)},${JSON.stringify(m)})'><div class="row-top"><span>잔액 미반영 예정항목 <span class="badge ${p.pending.length?'unpaid':'paid'}">${p.pending.length}건</span></span><span class="${p.net<0?'negative':'positive'}">${signedWon279(p.net)}</span></div><div class="row-sub"><span>들어올 돈 ${won(p.incoming)} · 나갈 돈 ${won(p.outgoing)} · 카드값 포함</span><span class="detail-edit-hint-277">목록 보기 ›</span></div></button>`;const applied=reflectedAccountRows279(accountId,m),appliedButton=`<button type="button" class="two-line-row detail-edit-row-277" onclick='showReflectedAccountItems279(${JSON.stringify(accountId)},${JSON.stringify(m)})'><div class="row-top"><span>${Number(m.slice(5,7))}월 잔액 반영 완료내역</span><span>${applied.length}건</span></div><div class="row-sub"><span>이미 통장 잔액에 들어간 입출금·이체·카드값</span><span class="detail-edit-hint-277">내역 보기 ›</span></div></button>`;body.innerHTML=topupSuggestions280(accountId,m,p)+pending+`<div class="section-head" style="margin-top:14px"><h3>일별 예상 통장잔액</h3></div>`+dailyTimelineHtml280(accountId,m,p)+appliedButton;openDialog('monthlyDetailModal')}
function showPendingAccountItems279(accountId,month){const a=accountById(accountId);if(!a)return;const p=accountProjection279(accountId,month),body=document.getElementById('monthlyDetailBody'),summary=document.getElementById('monthlyDetailSummary'),title=document.getElementById('monthlyDetailTitle');title.textContent=`${Number(month.slice(5,7))}월 ${a.name} 미반영 예정항목`;summary.innerHTML=`${p.pending.length}건 · 들어올 돈 <b>${won(p.incoming)}</b> · 나갈 돈 <b>${won(p.outgoing)}</b> · 반영 후 <b class="${p.projected<0?'negative':'positive'}">${signedWon279(p.projected)}</b> <button type="button" class="small-btn card-detail-back" onclick='openAccountBalanceProjection279(${JSON.stringify(accountId)},${JSON.stringify(month)})'>← 잔액 예상</button>`;body.innerHTML=p.pending.length?p.pending.map(r=>pendingRowHtml280(r,accountId,month)).join(''):'<div class="empty">잔액에 아직 반영되지 않은 항목이 없습니다.</div>';openDialog('monthlyDetailModal')}

function reflectedAccountRows279(accountId,month){const rows=[];(state.cashflows||[]).forEach(f=>{if(f.plannedTopup){if(!f.plannedCompleted||(f.plannedCompletedDate||'').slice(0,7)!==month)return;const date=f.plannedCompletedDate,amt=Number(f.amount||0);if(f.accountId===accountId)rows.push({date,type:'transfer',title:f.description||'통장 잔액 보충 이체',category:'보충 이체',account:`${accountById(f.accountId)?.name||''} → ${accountById(f.targetAccountId)?.name||''}`,amount:-amt,id:f.id,kind:'cashflow'});if(f.targetAccountId===accountId)rows.push({date,type:'transfer',title:f.description||'통장 잔액 보충 이체',category:'보충 이체',account:`${accountById(f.accountId)?.name||''} → ${accountById(f.targetAccountId)?.name||''}`,amount:amt,id:f.id,kind:'cashflow'});return}if(f.recurringItemId&&!f.recurringOverride){if(!f.settled)return;const date=f.settledDate||f.date||'';if(date.slice(0,7)!==month||date>today())return;const aid=f.settledAccountId||f.accountId;if(aid!==accountId)return;const amt=Number(f.settledAmount||f.amount||0);rows.push({date,type:f.type,title:f.description,category:categoryPath(f.majorCategory,f.subCategory),account:accountById(aid)?.name||'',amount:f.type==='income'?amt:-amt,id:f.id,kind:'cashflow'});return}const date=f.date||'';if(date.slice(0,7)!==month||date>today())return;const amt=Number(f.amount||0);if(f.type==='income'&&f.accountId===accountId)rows.push({date,type:'income',title:f.description,category:categoryPath(f.majorCategory,f.subCategory),account:accountById(f.accountId)?.name||'',amount:amt,id:f.id,kind:'cashflow'});if(f.type==='expense'&&f.accountId===accountId)rows.push({date,type:'expense',title:f.description,category:categoryPath(f.majorCategory,f.subCategory),account:accountById(f.accountId)?.name||'',amount:-amt,id:f.id,kind:'cashflow'});if(f.type==='transfer'){if(f.recurringSavings&&f.accountId===f.targetAccountId){if(f.accountId===accountId)rows.push({date,type:'savings',title:f.description||'고정저축',category:'같은 통장 내 저축',account:accountById(f.accountId)?.name||'',amount:0,id:f.id,kind:'cashflow'});return;}if(f.accountId===accountId)rows.push({date,type:'transfer',title:f.description||'통장 이체',category:'이체',account:`${accountById(f.accountId)?.name||''} → ${accountById(f.targetAccountId)?.name||''}`,amount:-amt,id:f.id,kind:'cashflow'});if(f.targetAccountId===accountId)rows.push({date,type:'transfer',title:f.description||'통장 이체 입금',category:'이체',account:`${accountById(f.accountId)?.name||''} → ${accountById(f.targetAccountId)?.name||''}`,amount:amt,id:f.id,kind:'cashflow'})}});allSchedules().forEach(s=>{const date=s.paidDate||'';if(!s.paid||s.paidAccountId!==accountId||date.slice(0,7)!==month||date>today())return;rows.push({date,type:'cardpay',title:`${s.card?.name||'카드'} 카드값 · ${s.purchase?.merchant||''}`,category:'카드값 출금',account:accountById(s.paidAccountId)?.name||'미지정',amount:-Number(s.amount||0),id:'',kind:'payments'})});return rows.sort((a,b)=>(b.date||'').localeCompare(a.date||''))}

function openOverdraftTopup280(targetAccountId,date,amount,month){const sources=activeAccounts4823().filter(a=>a.id!==targetAccountId&&isOverdraftAccount280(a));if(!sources.length){alert('마이너스통장을 먼저 등록하고 한도액을 입력해주세요.');openAccountModal();return}const target=accountById(targetAccountId);document.getElementById('topupTargetAccount').value=targetAccountId;document.getElementById('topupBillingMonth').value=month||date.slice(0,7);document.getElementById('topupTargetName').value=target?.name||'';document.getElementById('topupDate').value=date;document.getElementById('topupAmount').value=Number(amount||0).toLocaleString('ko-KR');document.getElementById('topupMemo').value=`${target?.name||'카드결제 통장'} 카드대금 보충`;document.getElementById('topupSourceAccount').innerHTML=sources.map(a=>{const p=accountProjection279(a.id,month||date.slice(0,7)),limit=overdraftLimit280(a),remaining=limit?Math.max(0,limit-Math.abs(Math.min(0,p.projected))):0;return `<option value="${a.id}">${esc(a.name)} · 예상잔액 ${signedWon279(p.projected)} · 남은한도 ${limit?won(remaining):'미설정'}</option>`}).join('');document.getElementById('topupPreview').innerHTML=`<b>${esc(target?.name||'카드결제 통장')}에 ${won(amount)} 부족 예상</b><br>이 등록은 소비가 아니라 계좌 간 이체 예정이며, 실제 이체 완료 전에는 통장 실제 잔액에 반영되지 않습니다.`;installMoneyInputs();openDialog('overdraftTopupModal')}
document.getElementById('overdraftTopupForm')?.addEventListener('submit',e=>{e.preventDefault();const source=document.getElementById('topupSourceAccount').value,target=document.getElementById('topupTargetAccount').value,date=document.getElementById('topupDate').value,amount=Math.max(0,parseMoney(document.getElementById('topupAmount').value)),src=accountById(source);if(!source||!target||source===target||!date||!amount){alert('이체 정보를 확인해주세요.');return}const limit=overdraftLimit280(src),p=accountProjection279(source,date.slice(0,7)),after=p.projected-amount;if(limit&&after < -limit&&!confirm(`이체 예정 후 마이너스통장 한도를 ${won(Math.abs(after)-limit)} 초과합니다. 그래도 등록할까요?`))return;state.cashflows.push({id:uid('flow'),type:'transfer',date,accountId:source,targetAccountId:target,description:'통장 잔액 보충 이체',amount,majorCategoryId:'',subCategoryId:'',majorCategory:'',subCategory:'',memo:document.getElementById('topupMemo').value.trim(),plannedTopup:true,plannedCompleted:false,plannedCompletedDate:'',cardBillingMonth:document.getElementById('topupBillingMonth').value});closeDialog('overdraftTopupModal');saveState()})
function completeTopup280(id){const f=state.cashflows.find(x=>x.id===id&&x.plannedTopup);if(!f)return;if(!confirm(`${won(f.amount)} 이체를 실제로 완료했나요? 완료 처리하면 두 통장 실제 잔액에 반영됩니다.`))return;f.plannedCompleted=true;f.plannedCompletedDate=today();saveState();closeDialog('monthlyDetailModal')}
function deleteTopup280(id){if(!confirm('이 보충 이체 예정을 삭제할까요?'))return;state.cashflows=state.cashflows.filter(x=>x.id!==id);saveState();closeDialog('monthlyDetailModal')}

const openAccountModal280Base=openAccountModal;openAccountModal=function(){openAccountModal280Base();const el=document.getElementById('overdraftLimit');if(el)el.value='0';installMoneyInputs()};
const editAccount280Base=editAccount;editAccount=function(id){editAccount280Base(id);const a=accountById(id),el=document.getElementById('overdraftLimit');if(el)el.value=Number(a?.overdraftLimit||0).toLocaleString('ko-KR');installMoneyInputs()};

renderAll();
;

/* ---- [10] v281-overdraft-priority-script ---- */
// ===== 29차 카드결제통장 자체 마이너스한도는 마지막에 사용 =====
function isCardSettlementAccount281(accountId){
  return (state.cards||[]).some(c=>c.cardType!=='debit'&&c.accountId===accountId);
}
function topupSourceCapacity281(accountId,date,month){
  const a=accountById(accountId),limit=overdraftLimit280(a);
  if(!a||!isOverdraftAccount280(a)||limit<=0)return 0;
  const rows=pendingAccountItems280(accountId,month).slice().sort((x,y)=>(x.date||'').localeCompare(y.date||'')||pendingPriority280(x)-pendingPriority280(y));
  let balance=accountBalance(accountId),pointReached=false,minAfter=Infinity;
  for(const r of rows){
    const rDate=r.date||'',priority=pendingPriority280(r);
    if(!pointReached&&rDate===date&&priority>pendingPriority280({type:'topupOut'})){pointReached=true;minAfter=Math.min(minAfter,balance)}
    if(!pointReached&&rDate>date){pointReached=true;minAfter=Math.min(minAfter,balance)}
    balance+=Number(r.amount||0);
    if(pointReached)minAfter=Math.min(minAfter,balance);
  }
  if(!pointReached)minAfter=balance;
  return Math.max(0,minAfter+limit);
}
function availableTopupSources281(targetAccountId,date,month){
  return activeAccounts4823().filter(a=>a.id!==targetAccountId&&isOverdraftAccount280(a)&&overdraftLimit280(a)>0).map(a=>({account:a,capacity:topupSourceCapacity281(a.id,date,month)})).filter(x=>x.capacity>0);
}

accountTimeline280=function(accountId,month){
  const a=accountById(accountId),current=accountBalance(accountId),pending=pendingAccountItems280(accountId,month),groups=[];let balance=current,minBalance=current;
  const map=new Map();pending.forEach(r=>{if(!map.has(r.date))map.set(r.date,[]);map.get(r.date).push(r)});
  [...map.entries()].sort((x,y)=>x[0].localeCompare(y[0])).forEach(([date,items])=>{
    items.sort((x,y)=>pendingPriority280(x)-pendingPriority280(y));
    const start=balance,net=items.reduce((sum,r)=>sum+Number(r.amount||0),0);balance+=net;minBalance=Math.min(minBalance,balance);
    const limit=overdraftLimit280(a),floor=isOverdraftAccount280(a)&&limit>0?-limit:0,shortage=Math.max(0,floor-balance),hasCard=items.some(r=>r.type==='cardDue');
    // 카드결제통장은 자체 마이너스한도까지 내려간 뒤가 아니라, 0원 아래로 내려가는 순간부터 외부 보충 대상으로 봅니다.
    const topupNeed=hasCard?Math.max(0,-balance):0;
    const ownOverdraftUse=isOverdraftAccount280(a)?Math.min(topupNeed,limit):0;
    groups.push({date,items,start,net,balance,shortage,hasCard,topupNeed,ownOverdraftUse});
  });
  return {account:a,current,pending,days:groups,projected:balance,minBalance,firstShortage:groups.find(d=>d.shortage>0)||null,firstTopupNeed:groups.find(d=>d.topupNeed>0)||null};
};

const overdraftMetrics280Base281=overdraftMetrics280;
overdraftMetrics280=function(a,p){
  const base=overdraftMetrics280Base281(a,p);
  if(!base||!isCardSettlementAccount281(a.id))return base;
  return base+`<div class="overdraft-last-note-281">이 통장은 카드결제 통장이므로 카드값 결제 후 잔액이 0원 아래로 내려가기 전에 다른 마이너스통장의 사용 가능 한도를 먼저 안내합니다. 이 통장의 자체 한도는 마지막 수단으로 계산됩니다.</div>`;
};



function updateTopupSourcePreview281(){
  const form=document.getElementById('overdraftTopupForm'),select=document.getElementById('topupSourceAccount'),amountEl=document.getElementById('topupAmount'),preview=document.getElementById('topupPreview');
  if(!form||!select||!amountEl||!preview)return;
  const opt=select.options[select.selectedIndex],capacity=Number(opt?.dataset.capacity||0),need=Number(form.dataset.need||0),amount=Math.min(need,capacity),target=accountById(document.getElementById('topupTargetAccount').value);
  amountEl.value=amount.toLocaleString('ko-KR');
  preview.innerHTML=`<b>${esc(target?.name||'카드결제 통장')}의 0원 미만 예상액 ${won(need)}</b><br>선택한 ${esc(opt?.dataset.name||'마이너스통장')}에서 현재 이체 가능한 금액은 ${won(capacity)}입니다.<br>이번 이체 ${won(amount)} 등록 후 남는 보충 필요액은 ${won(Math.max(0,need-amount))}입니다.`;
}
openOverdraftTopup280=function(targetAccountId,date,amount,month){
  const m=month||date.slice(0,7),sources=availableTopupSources281(targetAccountId,date,m),target=accountById(targetAccountId);
  if(!sources.length){alert('현재 사용 가능한 다른 마이너스통장 한도가 없습니다. 카드결제 통장 자체 한도 또는 별도 입금이 필요합니다.');return}
  const form=document.getElementById('overdraftTopupForm');form.dataset.need=String(Math.max(0,Number(amount||0)));
  document.getElementById('topupTargetAccount').value=targetAccountId;document.getElementById('topupBillingMonth').value=m;document.getElementById('topupTargetName').value=target?.name||'';document.getElementById('topupDate').value=date;document.getElementById('topupMemo').value=`${target?.name||'카드결제 통장'} 카드대금 보충`;
  document.getElementById('topupSourceAccount').innerHTML=sources.map(x=>`<option value="${x.account.id}" data-capacity="${x.capacity}" data-name="${esc(x.account.name)}">${esc(x.account.name)} · 사용 가능 ${won(x.capacity)} · 한도 ${won(overdraftLimit280(x.account))}</option>`).join('');
  updateTopupSourcePreview281();installMoneyInputs();openDialog('overdraftTopupModal');
};
document.getElementById('topupSourceAccount')?.addEventListener('change',updateTopupSourcePreview281);
document.getElementById('overdraftTopupForm')?.addEventListener('submit',e=>{
  e.preventDefault();e.stopImmediatePropagation();
  const source=document.getElementById('topupSourceAccount').value,target=document.getElementById('topupTargetAccount').value,date=document.getElementById('topupDate').value,month=document.getElementById('topupBillingMonth').value||date.slice(0,7),amount=Math.max(0,parseMoney(document.getElementById('topupAmount').value));
  if(!source||!target||source===target||!date||!amount){alert('이체 정보를 확인해주세요.');return}
  const capacity=topupSourceCapacity281(source,date,month),need=Math.max(0,Number(e.currentTarget.dataset.need||0));
  if(amount>capacity){alert(`선택한 마이너스통장에서 현재 이체 가능한 금액은 ${won(capacity)}입니다.`);updateTopupSourcePreview281();return}
  if(amount>need&&!confirm(`현재 보충 필요액 ${won(need)}보다 ${won(amount-need)} 많이 등록됩니다. 계속할까요?`))return;
  state.cashflows.push({id:uid('flow'),type:'transfer',date,accountId:source,targetAccountId:target,description:'통장 잔액 보충 이체',amount,majorCategoryId:'',subCategoryId:'',majorCategory:'',subCategory:'',memo:document.getElementById('topupMemo').value.trim(),plannedTopup:true,plannedCompleted:false,plannedCompletedDate:'',cardBillingMonth:month,overdraftPriorityMode:'external-first'});
  closeDialog('overdraftTopupModal');saveState();
},true);

renderAll();
;

/* ---- [11] v282-all-outflow-purpose-funding-script ---- */
// ===== 29차 모든 출금 보충 + 목적자금 미충전 대신 결제 =====
function ensurePurposeFunding282(){
  state.purposeFundingStatus=state.purposeFundingStatus&&typeof state.purposeFundingStatus==='object'?state.purposeFundingStatus:{};
  state.cashflows=(state.cashflows||[]).map(f=>({...f,budgetSource:f.budgetSource||'personal'}));
}
function purposeFundingKey282(fundId,month){return `${fundId}|${month}`}
function purposeFundingState282(fundId,month){ensurePurposeFunding282();return state.purposeFundingStatus[purposeFundingKey282(fundId,month)]||'unknown'}
function purposeMonthExpenseRows282(fundId,month){
  const rows=[];
  (state.purchases||[]).forEach(p=>{if((p.budgetSource||'personal')===fundId&&(p.date||'').slice(0,7)===month)rows.push({date:p.date||`${month}-01`,amount:Number(p.totalAmount||0),kind:'purchase',id:p.id,title:p.merchant||'카드 사용'})});
  (state.cashflows||[]).forEach(f=>{if(f.type==='expense'&&(f.budgetSource||'personal')===fundId&&(f.date||'').slice(0,7)===month)rows.push({date:f.date||`${month}-01`,amount:Number(f.amount||0),kind:'cashflow',id:f.id,title:f.description||'통장 지출'})});
  return rows.sort((a,b)=>(a.date||'').localeCompare(b.date||''));
}
function purposeSpent282(fundId,month){return purposeMonthExpenseRows282(fundId,month).reduce((s,r)=>s+Number(r.amount||0),0)}
function fundMonthSequence282(fund,endMonth){const out=[];let m=fund.startMonth||endMonth,guard=0;while(m<=endMonth&&guard<240){out.push(m);m=addMonths(m,1);guard++}return out}
function actualPurposeBalanceBefore282(fund,month){
  if(!fund||month<(fund.startMonth||month))return Number(fund?.openingSaved||0);
  if(fund.carryover!=='carry')return 0;
  let bal=Number(fund.openingSaved||0);
  for(const m of fundMonthSequence282(fund,addMonths(month,-1))){
    if(purposeFundingState282(fund.id,m)!=='unfunded')bal+=Number(fund.monthlyAmount||0);
    bal-=purposeSpent282(fund.id,m);
  }
  return bal;
}
function purposeUnfundedAdvance282(fund,month){
  if(!fund||purposeFundingState282(fund.id,month)!=='unfunded')return 0;
  const spent=purposeSpent282(fund.id,month);
  if(fund.carryover!=='carry')return Math.max(0,spent);
  const before=actualPurposeBalanceBefore282(fund,month),defBefore=Math.max(0,-before),after=before-spent,defAfter=Math.max(0,-after);
  return Math.max(0,defAfter-defBefore);
}
function purposeAutoDebt282(fundId,month){return (state.debts||[]).find(d=>d.autoPurposeReceivable&&d.purposeFundId===fundId&&d.purposeMonth===month)}
function syncPurposeReceivable282(fundId,month){
  ensurePurposeFunding282();const fund=purposeFundById(fundId),status=purposeFundingState282(fundId,month),existing=purposeAutoDebt282(fundId,month);if(!fund)return;
  const processed=existing?(existing.payments||[]).reduce((s,p)=>s+Number(p.amount||0),0)+Number(existing.waivedAmount||0):0;
  if(status!=='unfunded'){
    if(existing&&processed===0)state.debts=state.debts.filter(d=>d.id!==existing.id);
    return;
  }
  const rows=purposeMonthExpenseRows282(fundId,month),advance=purposeUnfundedAdvance282(fund,month);
  if(advance<=0){if(existing&&processed===0)state.debts=state.debts.filter(d=>d.id!==existing.id);return}
  const provider=(fund.provider||'목적자금 제공자').trim(),date=rows[0]?.date||`${month}-01`,memo=`${fund.name} ${month} 충전 미수령으로 내 돈 대신 결제 · 카드/통장 사용 ${won(purposeSpent282(fundId,month))}`;
  if(existing){existing.type='receivable';existing.person=provider;existing.title=`${month} ${fund.name} 미충전 대신 결제`;existing.amount=Math.max(advance,processed);existing.originalAmount=Math.max(Number(existing.originalAmount||0),advance,processed);existing.date=date;existing.memo=memo;existing.purposeFundId=fundId;existing.purposeMonth=month;existing.autoPurposeReceivable=true}
  else state.debts.push({id:uid('debt'),type:'receivable',person:provider,title:`${month} ${fund.name} 미충전 대신 결제`,amount:advance,originalAmount:advance,date,dueDate:'',memo,payments:[],waivedAmount:0,closedReason:'',sourceCashflowId:'',purposeFundId:fundId,purposeMonth:month,autoPurposeReceivable:true});
}
function syncAllPurposeReceivables282(){
  ensurePurposeFunding282();Object.entries(state.purposeFundingStatus||{}).forEach(([key,status])=>{if(status!=='unfunded')return;const i=key.lastIndexOf('|');if(i>0)syncPurposeReceivable282(key.slice(0,i),key.slice(i+1))});
}

// Preserve the new state fields during local/cloud restore.
const normalizeStateBefore282=normalizeState;
normalizeState=function(raw){
  const n=normalizeStateBefore282(raw),rawDebts=Array.isArray(raw?.debts)?raw.debts:[];
  n.purposeFundingStatus=raw?.purposeFundingStatus&&typeof raw.purposeFundingStatus==='object'?{...raw.purposeFundingStatus}:{};
  n.cashflows=(n.cashflows||[]).map(f=>({...f,budgetSource:f.budgetSource||'personal'}));
  n.debts=(n.debts||[]).map(d=>{const src=rawDebts.find(x=>x.id===d.id)||{};return {...d,purposeFundId:src.purposeFundId||'',purposeMonth:src.purposeMonth||'',autoPurposeReceivable:Boolean(src.autoPurposeReceivable)}});
  return n;
};
// The initial page state was loaded before this version's normalizer was installed, so restore the new top-level fields once from local storage.
try{const raw282=JSON.parse(localStorage.getItem(STORE_KEY)||'null');if(raw282){state.purposeFundingStatus=raw282.purposeFundingStatus&&typeof raw282.purposeFundingStatus==='object'?{...raw282.purposeFundingStatus}:{};const rawDebts282=Array.isArray(raw282.debts)?raw282.debts:[];state.debts=(state.debts||[]).map(d=>{const src=rawDebts282.find(x=>x.id===d.id)||{};return {...d,purposeFundId:src.purposeFundId||d.purposeFundId||'',purposeMonth:src.purposeMonth||d.purposeMonth||'',autoPurposeReceivable:Boolean(src.autoPurposeReceivable||d.autoPurposeReceivable)}})}}catch(err){console.warn('29 상태 확장 복원 실패',err)}
ensurePurposeFunding282();

// Direct account expenses can also use a purpose fund.
function fillCashflowBudgetSources282(selected='personal'){
  const el=document.getElementById('cashflowBudgetSource');if(!el)return;
  el.innerHTML='<option value="personal">내 생활비</option>'+(state.purposeFunds||[]).filter(f=>f.active!==false).map(f=>`<option value="${f.id}">목적자금 · ${esc(f.name)}</option>`).join('');
  el.value=[...el.options].some(o=>o.value===selected)?selected:'personal';
}
const renderSelectorsBefore282=renderSelectors;
renderSelectors=function(){renderSelectorsBefore282();fillCashflowBudgetSources282(document.getElementById('cashflowBudgetSource')?.value||'personal')};
const updateCashflowUIBefore282=updateCashflowUI;
updateCashflowUI=function(majorId='',subId=''){
  updateCashflowUIBefore282(majorId,subId);const type=document.getElementById('cashflowType')?.value||'income',wrap=document.getElementById('cashflowBudgetSourceWrap');if(wrap)wrap.style.display=type==='expense'?'block':'none';if(type!=='expense')fillCashflowBudgetSources282('personal');
};
const openCashflowModalBefore282=openCashflowModal;
openCashflowModal=function(type='income'){openCashflowModalBefore282(type);fillCashflowBudgetSources282('personal');updateCashflowUI()};
const editCashflowBefore282=editCashflow;
editCashflow=function(id){const f=state.cashflows.find(x=>x.id===id);editCashflowBefore282(id);fillCashflowBudgetSources282(f?.budgetSource||'personal');updateCashflowUI(f?.majorCategoryId||'',f?.subCategoryId||'');fillCashflowBudgetSources282(f?.budgetSource||'personal')};

// Replace the original cashflow submit path so the budget source is saved reliably.
document.getElementById('cashflowForm')?.addEventListener('submit',e=>{
  e.preventDefault();e.stopImmediatePropagation();if(!e.currentTarget.reportValidity())return;
  const id=document.getElementById('cashflowId').value,type=document.getElementById('cashflowType').value,accountId=document.getElementById('cashflowAccount').value,target=document.getElementById('cashflowTarget').value;
  if(type==='transfer'&&accountId===target){alert('보내는 통장과 받는 통장을 다르게 선택해주세요.');return}
  const cat=type==='transfer'?{majorCategoryId:'',subCategoryId:'',majorCategory:'',subCategory:''}:selectedCategory(document.getElementById('cashflowMajor'),document.getElementById('cashflowSub'));
  if(!cat){alert('대분류와 소분류를 선택해주세요.');return}
  const oldFlow=id?state.cashflows.find(x=>x.id===id):null,recurringMeta=oldFlow?.recurringItemId?{recurringItemId:oldFlow.recurringItemId,recurringMonth:oldFlow.recurringMonth,generatedByRecurring:true,recurringOverride:true}:{};
  const loanSelected4748=(type==='expense'&&String(cat?.subCategory||'').trim()==='대출이자')?(document.getElementById('cashflowLoan4748')?.value||''):'';if(type==='expense'&&String(cat?.subCategory||'').trim()==='대출이자'&&((state.loans||[]).length||(state.accounts||[]).some(a=>a&&(a.accountType==='overdraft'||Number(a.overdraftLimit||0)>0||Number(a.initialBalance||0)<0)))&&!loanSelected4748){alert('어떤 대출의 이자인지 대출을 선택해주세요.');return}const f={id:id||uid('flow'),type,date:document.getElementById('cashflowDate').value,accountId,targetAccountId:type==='transfer'?target:'',description:document.getElementById('cashflowDescription').value.trim(),amount:parseMoney(document.getElementById('cashflowAmount').value),...cat,memo:document.getElementById('cashflowMemo').value.trim(),...recurringMeta,debtId:oldFlow?.debtId||'',loanId:loanSelected4748,budgetSource:type==='expense'?(document.getElementById('cashflowBudgetSource').value||'personal'):'personal'};
  const debtType=linkedDebtType(type,cat);
  if(debtType){let debt=f.debtId?state.debts.find(d=>d.id===f.debtId):null;const label=debtType==='receivable'?'대여금':'차입금';if(debt&&debt.type!==debtType){const processed=(debt.payments||[]).reduce((x,p)=>x+Number(p.amount||0),0)+Number(debt.waivedAmount||0);if(processed>0){alert('연결된 받을 돈·줄 돈에 처리내역이 있어 거래 종류를 바꿀 수 없습니다.');return}state.debts=state.debts.filter(d=>d.id!==debt.id);debt=null;f.debtId=''}if(!debt){debt={id:uid('debt'),type:debtType,person:f.description,title:`${f.description} ${label}`,amount:f.amount,originalAmount:f.amount,date:f.date,dueDate:'',memo:f.memo,payments:[],waivedAmount:0,closedReason:'',sourceCashflowId:f.id};state.debts.push(debt);f.debtId=debt.id}else{const processed=(debt.payments||[]).reduce((x,p)=>x+Number(p.amount||0),0)+Number(debt.waivedAmount||0);if(f.amount<processed){alert('이미 처리된 금액보다 원래 금액을 작게 수정할 수 없습니다.');return}debt.type=debtType;debt.person=f.description;debt.title=`${f.description} ${label}`;debt.amount=f.amount;debt.originalAmount=Math.max(Number(debt.originalAmount||0),f.amount);debt.date=f.date;debt.memo=f.memo;debt.sourceCashflowId=f.id}}else if(oldFlow?.debtId){const debt=state.debts.find(d=>d.id===oldFlow.debtId);if(debt&&((debt.payments||[]).length||Number(debt.waivedAmount||0)>0)){alert('연결된 받을 돈·줄 돈에 처리내역이 있어 분류를 변경할 수 없습니다.');return}state.debts=state.debts.filter(d=>d.id!==oldFlow.debtId);f.debtId=''}
  state.cashflows=id?state.cashflows.map(x=>x.id===id?f:x):[...state.cashflows,f];closeDialog('cashflowModal');saveState();
},true);

// Purpose-fund spending includes both card purchases and direct account expenses.
purposeSpent=function(fundId,month){return purposeSpent282(fundId,month)};
purposeAvailable=function(f,month){
  if(month<f.startMonth)return 0;const funded=f.carryover==='carry'?monthsBetween(f.startMonth,month)*Number(f.monthlyAmount||0):Number(f.monthlyAmount||0);
  let spent=0;if(f.carryover==='carry'){for(const m of fundMonthSequence282(f,month))spent+=purposeSpent282(f.id,m)}else spent=purposeSpent282(f.id,month);return funded-spent;
};
personalMonthExpense=function(m){return (state.purchases||[]).filter(p=>(p.date||'').slice(0,7)===m&&(p.budgetSource||'personal')==='personal').reduce((s,p)=>s+Number(p.totalAmount||0),0)+(state.cashflows||[]).filter(f=>f.type==='expense'&&(f.date||'').slice(0,7)===m&&(f.budgetSource||'personal')==='personal').reduce((s,f)=>s+Number(f.amount||0),0)};
const monthSummaryBefore282=monthSummary;
monthSummary=function(month){
  const s=monthSummaryBefore282(month),excluded=(state.cashflows||[]).filter(f=>f.type==='income'&&(f.date||'').slice(0,7)===month&&f.debtId&&state.debts.some(d=>d.id===f.debtId&&d.autoPurposeReceivable)).reduce((sum,f)=>sum+Number(f.amount||0),0),income=Math.max(0,Number(s.income||0)-excluded),budgetBase=s.hasBudget?Number(s.budgetBase||0):income,remainingBudget=budgetBase-personalMonthExpense(month)-plannedSavingsForMonth(month);return {...s,income,budgetBase,remainingBudget};
};
const budgetMetricsBefore282=budgetMetrics27;
budgetMetrics27=function(month){const base=budgetMetricsBefore282(month),purpose=purposeBudgetSummary273(month),personalSpent=personalMonthExpense(month);return {...base,personalSpent,purposeSpentTotal:purpose.usedTotal,purposeAvailableTotal:purpose.availableTotal,purposeFundDetails:purpose.details,purposeMonthlyFundingTotal:purpose.monthlyFundingTotal,remainingBudget:Number(base.budgetBase||0)-personalSpent-Number(base.savingsPlanned||0)}};

function purposeFundingStatusHtml282(fund,month){
  const status=purposeFundingState282(fund.id,month),debt=purposeAutoDebt282(fund.id,month),remaining=debt?debtRemaining(debt):0,advance=purposeUnfundedAdvance282(fund,month),spent=purposeSpent282(fund.id,month);
  let cls='unknown',label='충전 여부 미확인';if(status==='received'){cls='received';label='충전 받음'}else if(status==='unfunded'&&debt&&remaining===0){cls='settled';label='미충전분 정산 완료'}else if(status==='unfunded'){cls='unfunded';label='아직 못 받음'}
  const note=status==='unfunded'?`이달 카드·통장 사용 ${won(spent)} · 실제 대신 낸 금액 ${won(advance)}${remaining?` · 받을 돈 <strong>${won(remaining)}</strong>`:''}`:status==='received'?`이달 충전금 ${won(fund.monthlyAmount||0)}을 받은 것으로 관리합니다.`:`충전받지 못했다면 사용액 중 실제 대신 낸 금액을 받을 돈으로 자동 기록합니다.`;
  return `<div class="purpose-funding-box-282"><div class="purpose-funding-head-282"><span>${Number(month.slice(5,7))}월 충전 상태</span><span class="funding-status-282 ${cls}">${label}</span></div><div class="purpose-receivable-note-282">${note}</div><div class="purpose-funding-actions-282"><button type="button" class="small-btn" onclick='markPurposeFundingReceived282(${JSON.stringify(fund.id)},${JSON.stringify(month)})'>충전 받음</button><button type="button" class="small-btn" onclick='markPurposeFundingUnfunded282(${JSON.stringify(fund.id)},${JSON.stringify(month)})'>아직 못 받음</button>${debt&&remaining?`<button type="button" class="small-btn primary" onclick='openDebtPaymentModal(${JSON.stringify(debt.id)})'>받을 돈 입금 처리</button>`:''}</div></div>`;
}
function markPurposeFundingUnfunded282(fundId,month){
  const fund=purposeFundById(fundId);if(!fund)return;if(!fund.provider){const name=prompt('받을 돈의 상대방 이름을 입력해주세요.',fund.provider||'');if(name===null||!name.trim())return;fund.provider=name.trim()}
  state.purposeFundingStatus[purposeFundingKey282(fundId,month)]='unfunded';saveState();
}
function markPurposeFundingReceived282(fundId,month){
  const debt=purposeAutoDebt282(fundId,month);if(debt&&debtRemaining(debt)>0){if(confirm(`이미 ${won(debtRemaining(debt))}의 받을 돈이 있습니다. 지금 입금 받은 금액을 통장에 반영할까요?`))openDebtPaymentModal(debt.id);return}
  state.purposeFundingStatus[purposeFundingKey282(fundId,month)]='received';saveState();
}
const renderBudgetBefore282=renderBudget;
renderBudget=function(){
  renderBudgetBefore282();const m=document.getElementById('mainMonth')?.value||currentMonth(),list=document.getElementById('purposeFundList');if(!list)return;
  list.innerHTML=(state.purposeFunds||[]).length?(state.purposeFunds||[]).map(f=>{const used=purposeSpent(f.id,m),available=purposeAvailable(f,m),saved=Number(f.openingSaved||0)+linkedFundSavings27(f.id,m),target=Number(f.targetAmount||0),pct=target>0?Math.min(100,saved/target*100):0;return `<div class="two-line-row"><div class="row-top"><span>${esc(f.name)} <span class="badge ${f.active?'income':'fixed'}">${f.active?'사용 중':'일시정지'}</span></span><span>${available<0?'-':''}${won(Math.abs(available))}</span></div><div class="row-sub"><span>지출용: 매월 ${won(f.monthlyAmount)} · ${m} 사용 ${won(used)} · ${f.carryover==='carry'?'잔액 이월':'매월 초기화'}${target>0?`<br>저축목표: ${won(saved)} / ${won(target)} (${pct.toFixed(1)}%)`:saved>0?`<br>연결 저축 누계: ${won(saved)}`:''}</span><span><button class="small-btn" onclick="editPurposeFund('${f.id}')">수정</button><button class="small-btn danger" onclick="deletePurposeFund('${f.id}')">삭제</button></span></div>${purposeFundingStatusHtml282(f,m)}</div>`}).join(''):'<div class="empty">등록된 목적자금이 없습니다.</div>';
};
const deletePurposeFundBefore282=deletePurposeFund;
deletePurposeFund=function(id){
  const f=purposeFundById(id);if(!f)return;const used=(state.purchases||[]).some(p=>(p.budgetSource||'personal')===id)||(state.cashflows||[]).some(x=>x.type==='expense'&&(x.budgetSource||'personal')===id);
  if(used){if(!confirm('이 목적자금을 사용한 카드·통장 지출이 있습니다. 삭제하면 해당 내역은 내 생활비로 변경됩니다. 계속할까요?'))return;(state.purchases||[]).forEach(p=>{if((p.budgetSource||'personal')===id)p.budgetSource='personal'});(state.cashflows||[]).forEach(x=>{if(x.type==='expense'&&(x.budgetSource||'personal')===id)x.budgetSource='personal'})}else if(!confirm('이 목적자금을 삭제할까요?'))return;
  state.purposeFunds=state.purposeFunds.filter(x=>x.id!==id);Object.keys(state.purposeFundingStatus||{}).forEach(k=>{if(k.startsWith(id+'|'))delete state.purposeFundingStatus[k]});state.debts=state.debts.filter(d=>!(d.autoPurposeReceivable&&d.purposeFundId===id&&!(d.payments||[]).length&&!Number(d.waivedAmount||0)));saveState();
};

// Every new negative step in a card-settlement account gets its own top-up suggestion.
accountTimeline280=function(accountId,month){
  const a=accountById(accountId),current=accountBalance(accountId),pending=pendingAccountItems280(accountId,month),groups=[];let balance=current,minBalance=current,episodeMaxNeed=0;
  const map=new Map();pending.forEach(r=>{if(!map.has(r.date))map.set(r.date,[]);map.get(r.date).push(r)});
  [...map.entries()].sort((x,y)=>x[0].localeCompare(y[0])).forEach(([date,items])=>{
    items.sort((x,y)=>pendingPriority280(x)-pendingPriority280(y));const start=balance,net=items.reduce((sum,r)=>sum+Number(r.amount||0),0);balance+=net;minBalance=Math.min(minBalance,balance);
    const limit=overdraftLimit280(a),floor=isOverdraftAccount280(a)&&limit>0?-limit:0,shortage=Math.max(0,floor-balance),hasCard=items.some(r=>r.type==='cardDue'),cumulativeNeed=isCardSettlementAccount281(accountId)?Math.max(0,-balance):0;
    if(cumulativeNeed===0)episodeMaxNeed=0;const topupNeed=Math.max(0,cumulativeNeed-episodeMaxNeed);episodeMaxNeed=Math.max(episodeMaxNeed,cumulativeNeed);
    const outflowLabels=items.filter(r=>Number(r.amount||0)<0).map(r=>r.label);
    groups.push({date,items,start,net,balance,shortage,hasCard,cumulativeNeed,topupNeed,outflowLabels});
  });
  return {account:a,current,pending,days:groups,projected:balance,minBalance,firstShortage:groups.find(d=>d.shortage>0)||null,firstTopupNeed:groups.find(d=>d.topupNeed>0)||null};
};
accountProjection279=function(accountId,month){const t=accountTimeline280(accountId,month),incoming=t.pending.filter(x=>x.amount>0).reduce((s,x)=>s+Number(x.amount||0),0),outgoing=t.pending.filter(x=>x.amount<0).reduce((s,x)=>s+Math.abs(Number(x.amount||0)),0),net=incoming-outgoing,a=t.account,limit=overdraftLimit280(a),projectedUsed=Math.abs(Math.min(0,t.projected)),remainingLimit=limit?Math.max(0,limit-projectedUsed):0;return {account:a,current:t.current,pending:t.pending,incoming,outgoing,net,projected:t.projected,minBalance:t.minBalance,days:t.days,firstShortage:t.firstShortage,firstTopupNeed:t.firstTopupNeed,overdraftLimit:limit,projectedUsed,remainingLimit}};
dailyTimelineHtml280=function(accountId,month,p){
  if(!p.days.length)return '<div class="empty">이 달에 예정된 입출금이 없습니다.</div>';
  return `<div class="daily-balance-list-280">${p.days.map(d=>{const cls=d.shortage?'shortage':d.topupNeed?'additional-topup-282':'';const end=d.shortage?`한도 초과 부족 ${won(d.shortage)} ›`:d.topupNeed?`외부 보충 추가 ${won(d.topupNeed)} ›`:'내역 ›';return `<button type="button" class="daily-balance-row-280 ${cls}" onclick='showTimelineDay280(${JSON.stringify(accountId)},${JSON.stringify(month)},${JSON.stringify(d.date)})'><div class="daily-balance-top-280"><span>${esc(d.date)} · ${d.items.length}건</span><span class="${d.balance<0?'negative':'positive'}">${signedWon279(d.balance)}</span></div><div class="daily-balance-sub-280"><span>당일 증감 ${signedWon279(d.net)} · ${d.items.map(x=>x.label).join(', ')}</span><span>${end}</span></div></button>`}).join('')}</div>`;
};
openOverdraftTopup280=function(targetAccountId,date,amount,month){
  const m=month||date.slice(0,7),sources=availableTopupSources281(targetAccountId,date,m),target=accountById(targetAccountId);if(!sources.length){alert('현재 사용 가능한 다른 마이너스통장 한도가 없습니다.');return}
  const form=document.getElementById('overdraftTopupForm');form.dataset.need=String(Math.max(0,Number(amount||0)));document.getElementById('topupTargetAccount').value=targetAccountId;document.getElementById('topupBillingMonth').value=m;document.getElementById('topupTargetName').value=target?.name||'';document.getElementById('topupDate').value=date;document.getElementById('topupMemo').value=`${target?.name||'통장'} 예정 출금 잔액 보충`;document.getElementById('topupSourceAccount').innerHTML=sources.map(x=>`<option value="${x.account.id}" data-capacity="${x.capacity}" data-name="${esc(x.account.name)}">${esc(x.account.name)} · 사용 가능 ${won(x.capacity)} · 한도 ${won(overdraftLimit280(x.account))}</option>`).join('');updateTopupSourcePreview281();installMoneyInputs();openDialog('overdraftTopupModal');
};

// Save-time synchronization keeps auto receivables in step with edits and deletions.
const saveStateBefore282=saveState;
saveState=function(){ensurePurposeFunding282();syncAllPurposeReceivables282();saveStateBefore282()};

// Include monthly funding status in selective budget backups.
const buildBackupBefore282=buildBackup27;
buildBackup27=function(scope='all'){const data=buildBackupBefore282(scope);if(scope==='budget'){data.state.purposeFundingStatus=JSON.parse(JSON.stringify(state.purposeFundingStatus||{}));data.includedKeys=Object.keys(data.state);data.counts=stateCounts27(data.state);data.checksum=checksum27(stableStringify27(data.state))}data.backupVersion='37.8';return data};

renderAll();
;

/* ---- [12] (초기) ---- */
// ===== 29차: 목적자금 실제 수령 내역(날짜·금액·분할수령) =====
function ensurePurposeReceipts290(){
  state.purposeFundingReceipts=Array.isArray(state.purposeFundingReceipts)?state.purposeFundingReceipts:[];
  state.purposeReceiptMigration=state.purposeReceiptMigration&&typeof state.purposeReceiptMigration==='object'?state.purposeReceiptMigration:{};
  const migrationMonth=currentMonth();
  (state.purposeFunds||[]).forEach(f=>{
    if(!state.purposeReceiptMigration[f.id]){
      let opening=0;
      try{opening=Number(actualPurposeBalanceBefore282(f,migrationMonth)||0)}catch(e){
        try{const prev=addMonths(migrationMonth,-1);opening=Math.max(0,Number(purposeAvailable(f,prev)||0))}catch(_){opening=0}
      }
      state.purposeReceiptMigration[f.id]={month:migrationMonth,openingBalance:opening};
    }
  });
}
ensurePurposeReceipts290();

function purposeReceiptRows290(fundId,month=''){
  ensurePurposeReceipts290();return (state.purposeFundingReceipts||[]).filter(r=>r.fundId===fundId&&(!month||(r.date||'').slice(0,7)===month)).sort((a,b)=>(a.date||'').localeCompare(b.date||''));
}
function purposeReceiptTotal290(fundId,month=''){return purposeReceiptRows290(fundId,month).reduce((s,r)=>s+Number(r.amount||0),0)}
function purposeActualBalance290(fund,month){
  if(!fund||month<fund.startMonth)return 0;ensurePurposeReceipts290();const mig=state.purposeReceiptMigration[fund.id]||{month:currentMonth(),openingBalance:0};
  if(month<mig.month){
    // 과거 월은 기존 계획기준 표시를 유지한다.
    const funded=fund.carryover==='carry'?monthsBetween(fund.startMonth,month)*Number(fund.monthlyAmount||0):Number(fund.monthlyAmount||0);
    let spent=0;if(fund.carryover==='carry'){for(const m of fundMonthSequence282(fund,month))spent+=purposeSpent282(fund.id,m)}else spent=purposeSpent282(fund.id,month);return funded-spent;
  }
  if(fund.carryover!=='carry')return purposeReceiptTotal290(fund.id,month)-purposeSpent282(fund.id,month);
  let balance=Number(mig.openingBalance||0),cursor=mig.month;
  while(cursor<=month){balance+=purposeReceiptTotal290(fund.id,cursor)-purposeSpent282(fund.id,cursor);cursor=addMonths(cursor,1)}
  return balance;
}
function purposeReceivableNeed290(fund,month){return Math.max(0,-purposeActualBalance290(fund,month))}
function purposeAutoDebt290(fundId,month){return (state.debts||[]).find(d=>d.autoPurposeReceivable&&d.purposeFundId===fundId&&d.purposeMonth===month)}
function syncPurposeReceivable290(fundId,month){
  const fund=purposeFundById(fundId),existing=purposeAutoDebt290(fundId,month);if(!fund)return;
  const need=purposeReceivableNeed290(fund,month),processed=existing?(existing.payments||[]).reduce((s,p)=>s+Number(p.amount||0),0)+Number(existing.waivedAmount||0):0;
  if(need<=0){if(existing&&processed===0)state.debts=state.debts.filter(d=>d.id!==existing.id);else if(existing)existing.amount=processed;return}
  const amount=processed+need,provider=(fund.provider||'목적자금 제공자').trim(),rows=purposeMonthExpenseRows282(fundId,month),date=rows[0]?.date||`${month}-01`,memo=`${fund.name} 실제 수령액보다 사용액이 많아 내 돈으로 대신 낸 금액`;
  if(existing){Object.assign(existing,{type:'receivable',person:provider,title:`${month} ${fund.name} 대신 결제`,amount,originalAmount:Math.max(Number(existing.originalAmount||0),amount),date,memo,purposeFundId:fundId,purposeMonth:month,autoPurposeReceivable:true})}
  else state.debts.push({id:uid('debt'),type:'receivable',person:provider,title:`${month} ${fund.name} 대신 결제`,amount,originalAmount:amount,date,dueDate:'',memo,payments:[],waivedAmount:0,closedReason:'',sourceCashflowId:'',purposeFundId:fundId,purposeMonth:month,autoPurposeReceivable:true});
}
function syncAllPurposeReceivables290(){
  ensurePurposeReceipts290();(state.purposeFunds||[]).forEach(f=>{
    const mig=state.purposeReceiptMigration[f.id]||{month:currentMonth()};let end=currentMonth();
    for(const r of purposeReceiptRows290(f.id))if((r.date||'').slice(0,7)>end)end=(r.date||'').slice(0,7);
    for(const p of (state.purchases||[]))if((p.budgetSource||'personal')===f.id&&(p.date||'').slice(0,7)>end)end=(p.date||'').slice(0,7);
    for(const x of (state.cashflows||[]))if(x.type==='expense'&&(x.budgetSource||'personal')===f.id&&(x.date||'').slice(0,7)>end)end=(x.date||'').slice(0,7);
    let m=mig.month;while(m<=end){syncPurposeReceivable290(f.id,m);m=addMonths(m,1)}
  });
}

// 기존 충전 상태 버튼 대신 실제 수령액으로 가용액을 계산한다.
purposeAvailable=function(f,month){return purposeActualBalance290(f,month)};
syncAllPurposeReceivables282=function(){syncAllPurposeReceivables290()};

function purposeReceiptCashflow290(receipt){return (state.cashflows||[]).find(f=>f.purposeReceiptId===receipt.id)}
function upsertPurposeReceiptCashflow290(receipt){
  const old=purposeReceiptCashflow290(receipt),fund=purposeFundById(receipt.fundId);
  if(!receipt.accountId){if(old)state.cashflows=state.cashflows.filter(f=>f.id!==old.id);return}
  const row={id:old?.id||uid('flow'),type:'income',date:receipt.date,accountId:receipt.accountId,targetAccountId:'',description:`${fund?.name||'목적자금'} 실제 수령`,amount:Number(receipt.amount||0),majorCategoryId:'',subCategoryId:'',majorCategory:'기타',subCategory:'목적자금 수령',memo:receipt.memo||'',debtId:'',budgetSource:'personal',purposeReceiptId:receipt.id,excludeFromIncome:true};
  state.cashflows=old?state.cashflows.map(f=>f.id===old.id?row:f):[...(state.cashflows||[]),row];
}
function fillPurposeReceiptAccounts290(selected=''){
  const el=document.getElementById('purposeReceiptAccount');if(!el)return;el.innerHTML='<option value="">통장 반영 안 함</option>'+(state.accounts||[]).map(a=>`<option value="${a.id}">${esc(a.name)}</option>`).join('');el.value=selected||'';
}
function openPurposeReceipt290(fundId,month,id=''){
  const fund=purposeFundById(fundId);if(!fund)return;const r=id?(state.purposeFundingReceipts||[]).find(x=>x.id===id):null;
  document.getElementById('purposeReceiptId').value=r?.id||'';document.getElementById('purposeReceiptFundId').value=fundId;document.getElementById('purposeReceiptModalTitle').textContent=r?'실제 받은 내역 수정':'실제 받은 금액 추가';document.getElementById('purposeReceiptFundName').textContent=`${fund.name} · ${month}`;document.getElementById('purposeReceiptDate').value=r?.date||`${month}-${String(new Date().getDate()).padStart(2,'0')}`;document.getElementById('purposeReceiptAmount').value=r?Number(r.amount||0).toLocaleString('ko-KR'):'';document.getElementById('purposeReceiptMemo').value=r?.memo||'';fillPurposeReceiptAccounts290(r?.accountId||'');installMoneyInputs();openDialog('purposeReceiptModal');
}
function deletePurposeReceipt290(id){
  const r=(state.purposeFundingReceipts||[]).find(x=>x.id===id);if(!r||!confirm('이 실제 수령 내역을 삭제할까요?'))return;state.purposeFundingReceipts=state.purposeFundingReceipts.filter(x=>x.id!==id);state.cashflows=(state.cashflows||[]).filter(f=>f.purposeReceiptId!==id);saveState();
}
document.getElementById('purposeReceiptForm')?.addEventListener('submit',e=>{
  e.preventDefault();e.stopImmediatePropagation();const id=document.getElementById('purposeReceiptId').value,fundId=document.getElementById('purposeReceiptFundId').value,date=document.getElementById('purposeReceiptDate').value,amount=Math.max(0,parseMoney(document.getElementById('purposeReceiptAmount').value));if(!fundId||!date||amount<=0){alert('받은 날짜와 금액을 입력해주세요.');return}
  const old=id?(state.purposeFundingReceipts||[]).find(x=>x.id===id):null,r={id:id||uid('pr'),fundId,date,amount,accountId:document.getElementById('purposeReceiptAccount').value||'',memo:document.getElementById('purposeReceiptMemo').value.trim()};state.purposeFundingReceipts=old?state.purposeFundingReceipts.map(x=>x.id===id?r:x):[...(state.purposeFundingReceipts||[]),r];upsertPurposeReceiptCashflow290(r);closeDialog('purposeReceiptModal');saveState();
},true);

function purposeReceiptHtml290(fund,month){
  const rows=purposeReceiptRows290(fund.id,month),received=purposeReceiptTotal290(fund.id,month),planned=Number(fund.monthlyAmount||0),unreceived=Math.max(0,planned-received),spent=purposeSpent282(fund.id,month),available=purposeActualBalance290(fund,month),debt=purposeAutoDebt290(fund.id,month),remaining=debt?debtRemaining(debt):0;
  return `<div class="purpose-receipt-box-290"><div class="purpose-receipt-head-290"><span>${Number(month.slice(5,7))}월 실제 충전</span><button type="button" class="small-btn primary" onclick='openPurposeReceipt290(${JSON.stringify(fund.id)},${JSON.stringify(month)})'>+ 받은 금액 추가</button></div><div class="purpose-receipt-summary-290"><span>예정 ${won(planned)}</span><span>실제 수령 ${won(received)}</span><span>미수령 ${won(unreceived)}</span><span>이달 사용 ${won(spent)}</span><span>실제 가용잔액 <strong>${available<0?'-':''}${won(Math.abs(available))}</strong></span></div>${rows.length?`<div class="purpose-receipt-list-290">${rows.map(r=>`<div class="purpose-receipt-row-290"><div class="receipt-main"><strong>${esc(r.date)}</strong><span>${won(r.amount)}</span><span class="subtle">${esc(accountById(r.accountId)?.name||'통장 미반영')}${r.memo?` · ${esc(r.memo)}`:''}</span></div><div class="receipt-actions"><button type="button" class="small-btn" onclick='openPurposeReceipt290(${JSON.stringify(fund.id)},${JSON.stringify(month)},${JSON.stringify(r.id)})'>수정</button><button type="button" class="small-btn danger" onclick='deletePurposeReceipt290(${JSON.stringify(r.id)})'>삭제</button></div></div>`).join('')}</div>`:'<div class="empty" style="margin-top:8px">이달 실제 받은 내역이 없습니다.</div>'}${remaining?`<div class="purpose-receipt-alert-290">내 돈으로 대신 낸 금액 <strong>${won(remaining)}</strong>이 받을 돈에 자동 기록되어 있습니다. <button type="button" class="small-btn" onclick='openDebtPaymentModal(${JSON.stringify(debt.id)})'>입금 처리</button></div>`:`<div class="purpose-receipt-alert-290 purpose-receipt-ok-290">현재 자동 받을 돈은 없습니다.</div>`}</div>`;
}

const renderBudgetBefore290=renderBudget;
renderBudget=function(){
  renderBudgetBefore290();const m=document.getElementById('mainMonth')?.value||currentMonth(),list=document.getElementById('purposeFundList');if(!list)return;
  list.innerHTML=(state.purposeFunds||[]).length?(state.purposeFunds||[]).map(f=>{const used=purposeSpent(f.id,m),available=purposeActualBalance290(f,m),saved=Number(f.openingSaved||0)+linkedFundSavings27(f.id,m),target=Number(f.targetAmount||0),pct=target>0?Math.min(100,saved/target*100):0;return `<div class="two-line-row"><div class="row-top"><span>${esc(f.name)} <span class="badge ${f.active?'income':'fixed'}">${f.active?'사용 중':'일시정지'}</span></span><span>${available<0?'-':''}${won(Math.abs(available))}</span></div><div class="row-sub"><span>지출용: 매월 예정 ${won(f.monthlyAmount)} · ${m} 사용 ${won(used)} · ${f.carryover==='carry'?'실제 잔액 이월':'매월 초기화'}${target>0?`<br>저축목표: ${won(saved)} / ${won(target)} (${pct.toFixed(1)}%)`:saved>0?`<br>연결 저축 누계: ${won(saved)}`:''}</span><span><button class="small-btn" onclick="editPurposeFund('${f.id}')">수정</button><button class="small-btn danger" onclick="deletePurposeFund('${f.id}')">삭제</button></span></div>${purposeReceiptHtml290(f,m)}</div>`}).join(''):'<div class="empty">등록된 목적자금이 없습니다.</div>';
};

// 실제 수령 입금은 월 소득/생활비 예산에서 제외한다.
const monthSummaryBefore290=monthSummary;
monthSummary=function(month){const s=monthSummaryBefore290(month),excluded=(state.cashflows||[]).filter(f=>f.type==='income'&&(f.date||'').slice(0,7)===month&&f.excludeFromIncome).reduce((sum,f)=>sum+Number(f.amount||0),0);const income=Math.max(0,Number(s.income||0)-excluded),budgetBase=s.hasBudget?Number(s.budgetBase||0):income;return {...s,income,budgetBase,remainingBudget:budgetBase-personalMonthExpense(month)-plannedSavingsForMonth(month)}};

// 복원/백업 및 저장 동기화
const normalizeStateBefore290=normalizeState;
normalizeState=function(raw){const n=normalizeStateBefore290(raw);n.purposeFundingReceipts=Array.isArray(raw?.purposeFundingReceipts)?raw.purposeFundingReceipts.map(x=>({...x})):[];n.purposeReceiptMigration=raw?.purposeReceiptMigration&&typeof raw.purposeReceiptMigration==='object'?{...raw.purposeReceiptMigration}:{};n.cashflows=(n.cashflows||[]).map(f=>{const src=(raw?.cashflows||[]).find(x=>x.id===f.id)||{};return {...f,purposeReceiptId:src.purposeReceiptId||'',excludeFromIncome:Boolean(src.excludeFromIncome)}});return n};
try{const raw290=JSON.parse(localStorage.getItem(STORE_KEY)||'null');if(raw290){state.purposeFundingReceipts=Array.isArray(raw290.purposeFundingReceipts)?raw290.purposeFundingReceipts.map(x=>({...x})):[];state.purposeReceiptMigration=raw290.purposeReceiptMigration&&typeof raw290.purposeReceiptMigration==='object'?{...raw290.purposeReceiptMigration}:{};state.cashflows=(state.cashflows||[]).map(f=>{const src=(raw290.cashflows||[]).find(x=>x.id===f.id)||{};return {...f,purposeReceiptId:src.purposeReceiptId||f.purposeReceiptId||'',excludeFromIncome:Boolean(src.excludeFromIncome||f.excludeFromIncome)}})}}catch(e){console.warn('29차 목적자금 수령내역 복원 실패',e)}
ensurePurposeReceipts290();
const saveStateBefore290=saveState;
saveState=function(){ensurePurposeReceipts290();syncAllPurposeReceivables290();saveStateBefore290()};
const buildBackupBefore290=buildBackup27;
buildBackup27=function(scope='all'){const data=buildBackupBefore290(scope);if(scope==='budget'){data.state.purposeFundingReceipts=JSON.parse(JSON.stringify(state.purposeFundingReceipts||[]));data.state.purposeReceiptMigration=JSON.parse(JSON.stringify(state.purposeReceiptMigration||{}));data.includedKeys=Object.keys(data.state);data.counts=stateCounts27(data.state);data.checksum=checksum27(stableStringify27(data.state))}data.backupVersion='37.8';return data};

renderAll();
;

/* ---- [13] (초기) ---- */
// ===== 29.3차: 목적자금 장부잔액과 실수령/받을돈 분리 =====
function purposeLedgerBalance291(fund,month){
  if(!fund||!month||month<fund.startMonth)return 0;
  const monthly=Number(fund.monthlyAmount||0),opening=Number(fund.openingSaved||0);
  if(fund.carryover!=='carry'){
    const base=(month===fund.startMonth?opening:0)+monthly;
    return base-purposeSpent282(fund.id,month);
  }
  let spent=0;for(const m of fundMonthSequence282(fund,month))spent+=purposeSpent282(fund.id,m);
  return opening+monthsBetween(fund.startMonth,month)*monthly-spent;
}
function purposeReceivableNeed291(fund,month){
  if(!fund||!month||month<fund.startMonth)return 0;
  const planned=Number(fund.monthlyAmount||0),received=purposeReceiptTotal290(fund.id,month),spent=purposeSpent282(fund.id,month),now=currentMonth();
  if(month>now)return 0;
  if(month===now)return Math.max(0,planned-received);
  return Math.max(0,spent-received);
}
purposeActualBalance290=function(fund,month){return purposeLedgerBalance291(fund,month)};
purposeReceivableNeed290=function(fund,month){return purposeReceivableNeed291(fund,month)};
purposeAvailable=function(fund,month){return purposeLedgerBalance291(fund,month)};
purposeUnfundedAdvance282=function(fund,month){return purposeReceivableNeed291(fund,month)};

purposeReceiptHtml290=function(fund,month){
  const rows=purposeReceiptRows290(fund.id,month),received=purposeReceiptTotal290(fund.id,month),planned=Number(fund.monthlyAmount||0),unreceived=Math.max(0,planned-received),spent=purposeSpent282(fund.id,month),ledger=purposeLedgerBalance291(fund,month),need=purposeReceivableNeed291(fund,month),debt=purposeAutoDebt290(fund.id,month),remaining=debt?debtRemaining(debt):0,now=currentMonth(),status=month<now?'월말 확정':(month===now?'월중':'예정');
  const monthEndNeed=Math.max(0,spent-received);
  return `<div class="purpose-receipt-box-290"><div class="purpose-receipt-head-290"><span>${Number(month.slice(5,7))}월 실제 충전</span><button type="button" class="small-btn primary" onclick='openPurposeReceipt290(${JSON.stringify(fund.id)},${JSON.stringify(month)})'>+ 받은 금액 추가</button></div><div class="purpose-receipt-summary-290"><span>예정 ${won(planned)}</span><span>실제 수령 ${won(received)}</span><span>미수령 ${won(unreceived)}</span><span>이달 사용 ${won(spent)}</span><span>장부 잔액 <strong>${ledger<0?'-':''}${won(Math.abs(ledger))}</strong></span></div><div class="purpose-receipt-summary-290" style="margin-top:7px"><span>받을 돈 기준 <strong>${status}</strong></span><span>현재 받을 돈 <strong>${won(need)}</strong></span>${month===now?`<span>월말 미수령 시 확정 예상 ${won(monthEndNeed)}</span>`:''}</div>${rows.length?`<div class="purpose-receipt-list-290">${rows.map(r=>`<div class="purpose-receipt-row-290"><div class="receipt-main"><strong>${esc(r.date)}</strong><span>${won(r.amount)}</span><span class="subtle">${esc(accountById(r.accountId)?.name||'통장 미반영')}${r.memo?` · ${esc(r.memo)}`:''}</span></div><div class="receipt-actions"><button type="button" class="small-btn" onclick='openPurposeReceipt290(${JSON.stringify(fund.id)},${JSON.stringify(month)},${JSON.stringify(r.id)})'>수정</button><button type="button" class="small-btn danger" onclick='deletePurposeReceipt290(${JSON.stringify(r.id)})'>삭제</button></div></div>`).join('')}</div>`:'<div class="empty" style="margin-top:8px">이달 실제 받은 내역이 없습니다.</div>'}${remaining?`<div class="purpose-receipt-alert-290">현재 받을 돈 <strong>${won(remaining)}</strong>이 자동 기록되어 있습니다. <button type="button" class="small-btn" onclick='openDebtPaymentModal(${JSON.stringify(debt.id)})'>입금 처리</button></div>`:`<div class="purpose-receipt-alert-290 purpose-receipt-ok-290">현재 자동 받을 돈은 없습니다.</div>`}</div>`;
};

// 기존 29차 마이그레이션 잔액은 장부잔액에 사용하지 않고, 사용자가 입력한 시작금액과 월 충전예정액만 사용한다.
const renderBudgetBefore291=renderBudget;
renderBudget=function(){
  renderBudgetBefore291();
  const m=document.getElementById('mainMonth')?.value||currentMonth(),list=document.getElementById('purposeFundList');if(!list)return;
  list.innerHTML=(state.purposeFunds||[]).length?(state.purposeFunds||[]).map(f=>{const used=purposeSpent(f.id,m),ledger=purposeLedgerBalance291(f,m),saved=Number(f.openingSaved||0)+linkedFundSavings27(f.id,m),target=Number(f.targetAmount||0),pct=target>0?Math.min(100,saved/target*100):0;return `<div class="two-line-row"><div class="row-top"><span>${esc(f.name)} <span class="badge ${f.active?'income':'fixed'}">${f.active?'사용 중':'일시정지'}</span></span><span>${ledger<0?'-':''}${won(Math.abs(ledger))}</span></div><div class="row-sub"><span>전월 이월 + 매월 예정 ${won(f.monthlyAmount)} - ${m} 사용 ${won(used)} · ${f.carryover==='carry'?'잔액 이월':'매월 초기화'}${target>0?`<br>저축목표: ${won(saved)} / ${won(target)} (${pct.toFixed(1)}%)`:saved>0?`<br>연결 저축 누계: ${won(saved)}`:''}</span><span><button class="small-btn" onclick="editPurposeFund('${f.id}')">수정</button><button class="small-btn danger" onclick="deletePurposeFund('${f.id}')">삭제</button></span></div>${purposeReceiptHtml290(f,m)}</div>`}).join(''):'<div class="empty">등록된 목적자금이 없습니다.</div>';
};

// 현재/과거월 기준으로 자동 받을 돈을 다시 맞춘다.
syncAllPurposeReceivables290();
renderAll();
;

