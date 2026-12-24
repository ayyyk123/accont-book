/*! 가계부 스크립트: 05-ui-refinement-purpose — 기능 다듬기·상호작용 수정·안정화·카드값 기간·목적자금 표시/필터(v312~v351) */
/* ---- [22] v312-feature-refinement ---- */
// ===== 35차 기능 개선 =====

// ── 모든 접기/펴기 버튼: + / -, 오른쪽 상단 ──
setCollapsed274=function(box,button,collapsed){
  box.classList.toggle('collapsed-274',collapsed);
  button.textContent=collapsed?'+':'−';
  button.setAttribute('aria-expanded',String(!collapsed));
  button.setAttribute('aria-label',`${box.dataset.collapseTitle||'항목'} ${collapsed?'펼치기':'접기'}`);
  button.title=collapsed?'펼치기':'접기';
};

applyRecurringCalendarCollapsed300=function(collapsed){
  const section=document.getElementById('recurringCalendarSection300');
  const button=document.getElementById('recurringCalendarToggle300');
  if(!section||!button)return;
  section.classList.toggle('collapsed-300',collapsed);
  button.textContent=collapsed?'+':'−';
  button.setAttribute('aria-expanded',String(!collapsed));
  button.setAttribute('aria-label',collapsed?'고정항목 달력 펼치기':'고정항목 달력 접기');
  button.title=collapsed?'펼치기':'접기';
};

function normalizeCollapseButtons312(){
  document.querySelectorAll('.collapsible-274').forEach(box=>{
    const button=box.querySelector(':scope > .section-head > .collapse-toggle-274, :scope > .settings-box-head > .collapse-toggle-274');
    if(button)setCollapsed274(box,button,box.classList.contains('collapsed-274'));
  });
  const recurring=document.getElementById('recurringCalendarSection300');
  if(recurring)applyRecurringCalendarCollapsed300(recurring.classList.contains('collapsed-300'));
}

// ── 설명은 노란 편지 아이콘 안에 기본 접힘 ──
function installInfoToggles312(){
  document.querySelectorAll('.panel .section:not(.legacy-compat-310)').forEach((section,index)=>{
    if(section.dataset.infoInstalled312==='1')return;
    const head=[...section.children].find(el=>el.classList?.contains('section-head'));
    if(!head)return;

    const descriptions=[
      ...head.querySelectorAll('.subtle')
    ].filter(el=>!['nextRecurringMonthLabel','recurringCalendarMonthLabel300'].includes(el.id));
    const notices=[...section.querySelectorAll(':scope > .collapse-body-320 > .notice, :scope > .collapse-body-274 > .notice, :scope > .notice')];

    const targets=[...descriptions,...notices].filter(el=>el.textContent.trim());
    if(!targets.length)return;

    targets.forEach(el=>el.classList.add('info-description-312'));
    const button=document.createElement('button');
    button.type='button';
    button.className='info-toggle-312';
    button.textContent='✉';
    button.title='설명 보기';
    button.setAttribute('aria-label','설명 펼치기');
    button.setAttribute('aria-expanded','false');
    button.addEventListener('click',event=>{
      event.stopPropagation();
      const open=!section.classList.contains('info-open-312');
      section.classList.toggle('info-open-312',open);
      button.classList.toggle('active-312',open);
      button.title=open?'설명 접기':'설명 보기';
      button.setAttribute('aria-label',open?'설명 접기':'설명 펼치기');
      button.setAttribute('aria-expanded',String(open));
    });
    head.appendChild(button);
    section.classList.add('has-info-312');
    section.dataset.infoInstalled312='1';
  });
}

// ── All 탭 통장 선택 필터 ──
function populatePurchaseAccountFilter312(){
  const select=document.getElementById('purchaseAccountFilter312');
  if(!select)return;
  const previous=select.value;
  select.innerHTML='<option value="">모든 통장</option>'+
    (state.accounts||[]).map(a=>`<option value="${a.id}">${esc(a.name)}</option>`).join('');
  if(previous&&[...select.options].some(o=>o.value===previous))select.value=previous;
}

allCommonFilter310=function(rows,{ignoreFlowType=false}={}){
  const flowType=ignoreFlowType?'':(document.getElementById('purchaseFlowTypeFilter310')?.value||'');
  const source=document.getElementById('purchaseSourceFilter275')?.value||'';
  const cardId=document.getElementById('purchaseCardFilter')?.value||'';
  const accountId=document.getElementById('purchaseAccountFilter312')?.value||'';
  const major=document.getElementById('purchaseMajorFilter')?.value||'';
  const sub=document.getElementById('purchaseSubFilter')?.value||'';
  const q=(document.getElementById('purchaseSearch')?.value||'').trim().toLowerCase();

  return rows.filter(r=>{
    if(flowType&&r.flowType!==flowType)return false;
    if(source==='card'&&r.kind!=='card')return false;
    if(source==='account'&&r.kind==='card')return false;
    if(cardId&&(r.kind!=='card'||r.sourceId!==cardId))return false;
    if(accountId&&(r.kind==='card'||r.sourceId!==accountId))return false;
    if(major&&r.majorId!==major)return false;
    if(sub&&r.subId!==sub)return false;
    if(q&&!`${r.title} ${r.sourceName} ${r.major} ${r.sub} ${r.memo} ${r.flowType==='income'?'소득':'지출 소비'}`.toLowerCase().includes(q))return false;
    return true;
  });
};

syncAllFilters310=function(changed=''){
  const type=document.getElementById('purchaseFlowTypeFilter310');
  const source=document.getElementById('purchaseSourceFilter275');
  const card=document.getElementById('purchaseCardFilter');
  const account=document.getElementById('purchaseAccountFilter312');
  if(!type||!source||!card||!account)return;

  if(changed==='type'&&type.value==='income'&&source.value==='card')source.value='account';
  if(changed==='source'&&source.value==='card'&&type.value==='income')type.value='expense';

  const cardMode=source.value==='card';
  const accountMode=source.value==='account';

  card.disabled=!cardMode;
  account.disabled=!accountMode;
  if(!cardMode)card.value='';
  if(!accountMode)account.value='';
};

const renderSelectorsBefore312=renderSelectors;
renderSelectors=function(){
  renderSelectorsBefore312();
  populatePurchaseAccountFilter312();
  syncAllFilters310();
};

// 달력 모드 선택 시 확실한 활성 색상
setAllCalendarMode310=function(mode){
  allCalendarMode310=['all','income','expense'].includes(mode)?mode:'all';
  document.querySelectorAll('[data-all-calendar-mode-310]').forEach(button=>{
    const active=button.dataset.allCalendarMode310===allCalendarMode310;
    button.classList.toggle('primary',active);
    button.classList.toggle('calendar-mode-active-312',active);
    button.setAttribute('aria-pressed',String(active));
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
};

// ── All 탭 모바일 간결 줄목록 ──
allTableHtml310=function(rows){
  if(!rows.length)return '<div class="empty">선택한 달의 소득·소비 내역이 없습니다.</div>';
  return `<div class="compact-list-312">${rows.map(r=>{
    const raw=r.raw||{};
    const isCard=r.kind==='card';
    const isIncome=r.flowType==='income';
    const editorKind=isCard?'purchase':'cashflow';
    const kindText=isIncome?'소득':isCard?'카드지출':'통장지출';
    const badgeClass=isIncome?'income':isCard?'card':'expense';
    const signed=`${isIncome?'+':'-'}${won(r.amount)}`;
    const recurring=raw.recurringItemId?' · 매월 고정반영':'';
    const category=categoryDisplay(r.major,r.sub,r.majorId);
    const meta=[r.sourceName,category,raw.memo||'',recurring].filter(Boolean).join(' · ');
    const actions=isCard
      ?`<button type="button" class="small-btn" onclick="event.stopPropagation();editPurchase('${r.id}')">수정</button><button type="button" class="small-btn danger" onclick="event.stopPropagation();deletePurchase('${r.id}')">삭제</button>`
      :`<button type="button" class="small-btn" onclick="event.stopPropagation();editCashflow('${r.id}')">수정</button><button type="button" class="small-btn danger" onclick="event.stopPropagation();deleteCashflow('${r.id}')">삭제</button>`;
    return `<div class="compact-all-row-312" role="button" tabindex="0"
      onclick='openDetailEditor277(${JSON.stringify(editorKind)},${JSON.stringify(r.id)})'
      onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click()}">
      <span class="compact-all-date-312">${esc(r.date.slice(5))}</span>
      <span class="compact-all-main-312"><span class="badge ${badgeClass}">${kindText}</span> ${esc(r.title)}</span>
      <span class="compact-all-amount-312 ${isIncome?'all-flow-positive-310':'all-flow-negative-310'}">${signed}</span>
      <span class="compact-all-meta-312">${esc(meta)}</span>
      <span class="compact-all-actions-312">${actions}</span>
    </div>`;
  }).join('')}</div>`;
};
monthlySpendingTableHtml275=allTableHtml310;

// ── 카드값 카드별 접기 ──
const paymentOpenState312={};
function togglePaymentGroup312(key){
  paymentOpenState312[key]=!paymentOpenState312[key];
  const box=document.querySelector(`[data-payment-key-312="${CSS.escape(key)}"]`);
  if(!box)return;
  box.classList.toggle('open-312',paymentOpenState312[key]);
  const button=box.querySelector('.payment-toggle-312');
  if(button){
    button.textContent=paymentOpenState312[key]?'−':'+';
    button.setAttribute('aria-expanded',String(paymentOpenState312[key]));
  }
}

renderPayments=function(){
  const bm=document.getElementById('billingMonthFilter').value||currentMonth();
  const groups=(state.cards||[]).map(card=>{
    const rows=allSchedules().filter(s=>s.card?.id===card.id&&s.billingMonth===bm);
    return {
      card,rows,
      total:rows.reduce((sum,row)=>sum+Number(row.amount||0),0),
      unpaid:rows.filter(row=>!row.paid).reduce((sum,row)=>sum+Number(row.amount||0),0)
    };
  }).filter(group=>group.rows.length);

  const el=document.getElementById('paymentGroups');
  if(!el)return;
  el.className='compact-list-312';

  el.innerHTML=groups.length?groups.map(group=>{
    const range=cycleRange(group.card,bm);
    const key=`${group.card.id}|${bm}`;
    const open=Boolean(paymentOpenState312[key]);
    const action=group.unpaid
      ?`<button type="button" class="small-btn primary" onclick="openPayModal('${group.card.id}','${bm}')">납부 완료</button>`
      :`<button type="button" class="small-btn" onclick="markGroupUnpaid('${group.card.id}','${bm}')">예정으로 되돌리기</button>`;

    return `<div class="payment-group-312${open?' open-312':''}" data-payment-key-312="${esc(key)}">
      <button type="button" class="payment-toggle-312" onclick='togglePaymentGroup312(${JSON.stringify(key)})'
        aria-expanded="${open}">${open?'−':'+'}</button>
      <div class="payment-summary-312">
        <strong><span class="color-dot" style="background:${safeColor(group.card.color,'#6b7280')}"></span> ${esc(group.card.name)}</strong>
        <span class="payment-total-312">${won(group.total)}</span>
        <span class="payment-meta-312">${bm} 결제 · 사용 ${range.start}~${range.end} · 미확인 ${won(group.unpaid)} · ${esc(accountById(group.card.accountId)?.name||'통장 미지정')}</span>
      </div>
      <div class="payment-detail-312">
        <div class="compact-row-actions-312" style="margin-bottom:5px">${action}</div>
        ${group.rows.map(row=>`<div class="payment-line-312"><span>${esc(row.purchase.date||'날짜 없음')} · ${esc(row.purchase.merchant)} · ${row.purchase.installmentMonths>1?(row.scheduleIndex+1)+'/'+row.purchase.installmentMonths+'회':'일시불'}</span><b>${won(row.amount)}</b></div>`).join('')}
      </div>
    </div>`;
  }).join(''):'<div class="empty">선택한 달에 결제예정인 카드값이 없습니다.</div>';
};

// ── 금전거래 줄목록 ──
renderDebts=function(){
  const type=document.getElementById('debtTypeFilter')?.value||'';
  const status=document.getElementById('debtStatusFilter')?.value||'';
  const all=state.debts||[];
  const recv=all.filter(d=>d.type==='receivable').reduce((sum,d)=>sum+debtRemaining(d),0);
  const pay=all.filter(d=>d.type==='payable').reduce((sum,d)=>sum+debtRemaining(d),0);
  document.getElementById('receivableTotal').textContent=won(recv);
  document.getElementById('payableTotal').textContent=won(pay);
  document.getElementById('debtOpenCount').textContent=`${all.filter(d=>debtRemaining(d)>0).length}건`;
  document.getElementById('debtDoneCount').textContent=`${all.filter(d=>debtRemaining(d)===0).length}건`;

  const rows=all.filter(d=>
    (!type||d.type===type)&&
    (!status||(status==='open'?debtRemaining(d)>0:debtRemaining(d)===0))
  ).sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999'));

  const el=document.getElementById('debtList');
  if(!el)return;
  el.className='compact-list-312';
  el.innerHTML=rows.length?rows.map(d=>{
    const remaining=debtRemaining(d);
    const processed=(d.payments||[]).reduce((sum,p)=>sum+Number(p.amount||0),0);
    const overdue=d.dueDate&&d.dueDate<today()&&remaining>0;
    const actions=(remaining>0
      ?`<button type="button" class="small-btn primary" onclick="openDebtPaymentModal('${d.id}')">${d.type==='receivable'?'입금':'상환'}</button><button type="button" class="small-btn" onclick="waiveDebt('${d.id}')">0원 완료</button>`
      :'')+
      (d.type==='receivable'&&(d.payments||[]).length?`<button type="button" class="small-btn debt-receipt-undo-4762" onclick="undoDebtReceipt4762('${d.id}')">받음 취소</button>`:'')+
      `<button type="button" class="small-btn" onclick="editDebt('${d.id}')">수정</button><button type="button" class="small-btn danger" onclick="deleteDebt('${d.id}')">삭제</button>`;
    const meta=[
      d.type==='receivable'?'받을 돈':'줄 돈',
      `처음 ${won(d.originalAmount??d.amount)}`,
      `처리 ${won(processed)}`,
      d.dueDate?`약속 ${d.dueDate}${overdue?' · 지남':''}`:'',
      d.memo||''
    ].filter(Boolean).join(' · ');
    return `<div class="compact-row-312 has-actions-312">
      <span class="compact-row-title-312"><span class="badge ${d.type==='receivable'?'income':'expense'}">${d.type==='receivable'?'받을 돈':'줄 돈'}</span> ${esc(d.person)} · ${esc(d.title)}</span>
      <span class="compact-row-value-312">남은 ${won(remaining)}</span>
      <span class="compact-row-meta-312">${esc(meta)}</span>
      <span class="compact-row-actions-312">${actions}</span>
    </div>`;
  }).join(''):'<div class="empty">조건에 맞는 항목이 없습니다.</div>';
};

// ── 카드목록 줄목록 ──
renderCards=function(){
  const el=document.getElementById('cardList');
  if(!el)return;
  el.className='compact-list-312';
  el.innerHTML=(state.cards||[]).length?state.cards.map(card=>{
    const debit=card.cardType==='debit';
    const remaining=debit
      ?state.purchases.filter(p=>p.cardId===card.id).reduce((sum,p)=>sum+Number(p.totalAmount||0),0)
      :allSchedules().filter(s=>s.card?.id===card.id&&!s.paid).reduce((sum,s)=>sum+Number(s.amount||0),0);
    const meta=[
      debit?'체크카드 · 사용 즉시 출금':`${cycleText(card)} · ${card.paymentDay}일 결제`,
      `연결 ${accountById(card.accountId)?.name||'통장 미지정'}`,
      debit?`누적 사용 ${won(remaining)}`:`남은 카드값 ${won(remaining)}`,
      Number(card.limit||0)?`한도 ${won(card.limit)}`:'',
      card.memo?`메모 ${card.memo}`:''
    ].filter(Boolean).join(' · ');
    return `<div class="compact-row-312 has-actions-312" style="border-left:4px solid ${safeColor(card.color,'#6b7280')}">
      <span class="compact-row-title-312">${esc(card.name)} <span class="badge card">${debit?'체크':'신용'}</span></span>
      <span class="compact-row-value-312">${debit?'즉시 출금':card.paymentDay+'일 결제'}</span>
      <span class="compact-row-meta-312">${esc(meta)}</span>
      <span class="compact-row-actions-312"><button type="button" class="small-btn" onclick="editCard('${card.id}')">수정</button><button type="button" class="small-btn danger" onclick="deleteCard('${card.id}')">삭제</button></span>
    </div>`;
  }).join(''):'<div class="empty">등록된 카드가 없습니다.</div>';
};

// ── 통계: 대분류 클릭 + 전체 상세 + 원형그래프 세그먼트 클릭 ──
let statsSelection312={scope:'all',type:'all',major:''};
let statsCache312=null;
const statsPalette312=['#5b6df6','#16855a','#d97706','#d9485f','#1d6bd1','#8b5cf6','#64748b','#0f766e','#e879f9','#14b8a6'];

function statsSelectionMatch312(type,major){
  return statsSelection312.scope==='major'&&statsSelection312.type===type&&statsSelection312.major===major;
}

chartHtml=function(groups,total,type){
  if(!groups.length)return '<div class="empty">이 기간의 내역이 없습니다.</div>';
  const mode=document.getElementById('statsChartType')?.value||'bar';

  if(mode==='pie'){
    const radius=58,circumference=2*Math.PI*radius;
    let offset=0;
    const circles=groups.map((group,index)=>{
      const fraction=total?group.amount/total:0;
      const length=fraction*circumference;
      const circle=`<circle class="stats-pie-segment-312${statsSelectionMatch312(type,group.name)?' selected-312':''}"
        cx="80" cy="80" r="${radius}" stroke="${statsPalette312[index%statsPalette312.length]}"
        stroke-dasharray="${length} ${Math.max(0,circumference-length)}"
        stroke-dashoffset="${-offset}"
        data-stats-type-312="${type}" data-stats-major-312="${esc(encodeURIComponent(group.name))}"></circle>`;
      offset+=length;
      return circle;
    }).join('');

    const legend=groups.map((group,index)=>`
      <button type="button" class="stats-legend-row-312${statsSelectionMatch312(type,group.name)?' selected-312':''}"
        data-stats-type-312="${type}" data-stats-major-312="${esc(encodeURIComponent(group.name))}">
        <span class="legend-dot" style="background:${statsPalette312[index%statsPalette312.length]}"></span>
        <span>${esc(group.icon)} ${esc(group.name)}</span>
        <b>${total?Math.round(group.amount/total*100):0}% · ${won(group.amount)}</b>
      </button>`).join('');

    return `<div class="stats-pie-wrap-312">
      <div class="stats-pie-container-312">
        <svg class="stats-pie-svg-312" viewBox="0 0 160 160" role="img" aria-label="${type==='income'?'소득':'소비'} 원형그래프">
          <circle class="stats-pie-bg-312" cx="80" cy="80" r="${radius}"></circle>${circles}
        </svg>
        <div class="stats-pie-center-312"><span>합계</span><b>${won(total)}</b></div>
      </div>
      <div class="stats-legend-312">${legend}</div>
    </div>`;
  }

  const max=Math.max(...groups.map(group=>group.amount),1);
  return groups.map(group=>`
    <button type="button" class="stats-major-button-312${statsSelectionMatch312(type,group.name)?' selected-312':''}"
      data-stats-type-312="${type}" data-stats-major-312="${esc(encodeURIComponent(group.name))}">
      <div class="bar-row">
        <div class="bar-label" title="${esc(group.name)}">${esc(group.icon)} ${esc(group.name)}</div>
        <div class="bar-track"><div class="bar-fill ${type==='income'?'income':''}" style="width:${Math.max(2,group.amount/max*100)}%"></div></div>
        <div class="bar-value">${won(group.amount)} · ${total?Math.round(group.amount/total*100):0}%</div>
      </div>
    </button>`).join('');
};

function statsDetailRows312(groups,type,total){
  return groups.flatMap(group=>group.subs.map(sub=>({
    type,icon:group.icon,major:group.name,sub:sub.name,
    count:sub.count,amount:sub.amount,rate:total?sub.amount/total*100:0
  })));
}

function statsDetailHtml312(rows){
  if(!rows.length)return '<div class="empty">선택한 조건의 상세 통계가 없습니다.</div>';
  return `<div class="stats-detail-list-312">${rows.map(row=>`
    <div class="stats-detail-row-312">
      <span class="stats-detail-title-312"><span class="badge ${row.type==='income'?'income':'expense'}">${row.type==='income'?'소득':'소비'}</span> ${esc(row.icon)} ${esc(row.major)} · ${esc(row.sub)}</span>
      <span class="stats-detail-amount-312">${won(row.amount)}</span>
      <span class="stats-detail-meta-312">${row.count}건 · 해당 ${row.type==='income'?'소득':'소비'} 비중 ${row.rate.toFixed(1)}%</span>
    </div>`).join('')}</div>`;
}

function renderSelectedStatsDetail312(){
  if(!statsCache312)return;
  const {expenseGroups,incomeGroups,expenseTotal,incomeTotal}=statsCache312;
  let rows=[],title='대분류·소분류 상세 통계';

  if(statsSelection312.scope==='major'){
    const groups=statsSelection312.type==='income'?incomeGroups:expenseGroups;
    const total=statsSelection312.type==='income'?incomeTotal:expenseTotal;
    const selected=groups.filter(group=>group.name===statsSelection312.major);
    rows=statsDetailRows312(selected,statsSelection312.type,total);
    title=`${statsSelection312.major} 상세 통계`;
  }else if(statsSelection312.scope==='type'){
    const groups=statsSelection312.type==='income'?incomeGroups:expenseGroups;
    const total=statsSelection312.type==='income'?incomeTotal:expenseTotal;
    rows=statsDetailRows312(groups,statsSelection312.type,total);
    title=`${statsSelection312.type==='income'?'소득':'소비'} 전체 상세 통계`;
  }else{
    rows=[
      ...statsDetailRows312(expenseGroups,'expense',expenseTotal),
      ...statsDetailRows312(incomeGroups,'income',incomeTotal)
    ];
  }

  const heading=document.getElementById('statsDetailTitle312');
  const detail=document.getElementById('statsDetail');
  if(heading)heading.textContent=title;
  if(detail)detail.innerHTML=statsDetailHtml312(rows);
}

function showStatsMajorDetail312(type,major){
  statsSelection312={scope:'major',type,major};
  renderStatistics();
  document.getElementById('statsDetail')?.scrollIntoView({behavior:'smooth',block:'start'});
}
function showStatsAllDetail312(type){
  statsSelection312={scope:'type',type,major:''};
  renderStatistics();
  document.getElementById('statsDetail')?.scrollIntoView({behavior:'smooth',block:'start'});
}

renderStatistics=function(){
  const range=getStatsRange();
  const incomeEntries=statsEntries('income',range.start,range.end);
  const expenseEntries=statsEntries('expense',range.start,range.end);
  const incomeTotal=incomeEntries.reduce((sum,e)=>sum+e.amount,0);
  const expenseTotal=expenseEntries.reduce((sum,e)=>sum+e.amount,0);
  const incomeGroups=groupStats(incomeEntries);
  const expenseGroups=groupStats(expenseEntries);
  const net=incomeTotal-expenseTotal;

  statsCache312={range,incomeEntries,expenseEntries,incomeTotal,expenseTotal,incomeGroups,expenseGroups};

  document.getElementById('statsPeriodLabel').textContent=`집계 기간: ${range.label}`;
  document.getElementById('statsIncome').textContent=won(incomeTotal);
  document.getElementById('statsExpense').textContent=won(expenseTotal);
  document.getElementById('statsNet').textContent=(net<0?'-':'')+won(Math.abs(net));
  document.getElementById('statsNet').className=net<0?'negative':'positive';
  document.getElementById('statsCount').textContent=expenseEntries.length+'건';
  document.getElementById('expenseChart').innerHTML=chartHtml(expenseGroups,expenseTotal,'expense');
  document.getElementById('incomeChart').innerHTML=chartHtml(incomeGroups,incomeTotal,'income');
  renderSelectedStatsDetail312();
};

document.getElementById('statistics')?.addEventListener('click',event=>{
  const target=event.target.closest('[data-stats-major-312]');
  if(!target)return;
  const type=target.dataset.statsType312;
  const major=decodeURIComponent(target.dataset.statsMajor312||'');
  if(type&&major)showStatsMajorDetail312(type,major);
});

// ── 고정항목 달력: 기본 전체 고정내용, 버튼으로 월별 보기 ──
let recurringCalendarMode312='all';
function setRecurringCalendarMode312(mode){
  recurringCalendarMode312=mode==='month'?'month':'all';
  document.querySelectorAll('[data-recurring-calendar-mode-312]').forEach(button=>{
    const active=button.dataset.recurringCalendarMode312===recurringCalendarMode312;
    button.classList.toggle('active-312',active);
    button.classList.toggle('primary',active);
    button.setAttribute('aria-pressed',String(active));
  });
  renderRecurringCalendar300();
}

function recurringCalendarAllItems312(){
  return (state.recurringItems||[]).map(item=>{
    let target='';
    if(item.type==='savings'){
      target=`${accountById(item.accountId)?.name||'출금통장 미지정'} → ${accountById(item.targetAccountId)?.name||'입금통장 미지정'}`;
    }else if(item.paymentMethod==='card'){
      target=cardById(item.cardId)?.name||'카드 미지정';
    }else{
      target=accountById(item.accountId)?.name||'통장 미지정';
    }
    return {
      id:item.id,day:Math.min(31,Math.max(1,Number(item.day||1))),
      description:item.description||'고정항목',amount:Number(item.amount||0),
      type:item.type,typeLabel:item.type==='income'?'고정수입':item.type==='savings'?'고정저축':item.paymentMethod==='card'?'카드 고정지출':'통장 고정지출',
      badgeClass:item.type==='income'?'income':item.type==='savings'?'transfer':'expense',
      target,status:item.active===false?'일시정지':'사용 중'
    };
  }).sort((a,b)=>a.day-b.day||a.description.localeCompare(b.description,'ko'));
}

function recurringCalendarDetailAll312(day,items){
  const title=document.getElementById('recurringCalendarSelectedTitle300');
  const detail=document.getElementById('recurringCalendarDetail300');
  if(!title||!detail)return;
  title.textContent=`매월 ${day}일 고정항목 · ${items.length}건`;
  detail.innerHTML=items.length?items.map(item=>`
    <div class="two-line-row">
      <div class="row-top"><span>${esc(item.description)} <span class="badge ${item.badgeClass}">${item.typeLabel}</span></span><span>${won(item.amount)}</span></div>
      <div class="row-sub"><span>${esc(item.target)} · ${esc(item.status)}</span><span><button type="button" class="small-btn" onclick='editRecurring(${JSON.stringify(item.id)})'>수정</button></span></div>
    </div>`).join(''):'<div class="recurring-calendar-empty-300">이 날짜에 등록된 고정항목이 없습니다.</div>';
}

renderRecurringCalendar300=function(){
  const grid=document.getElementById('recurringCalendarGrid300');
  const label=document.getElementById('recurringCalendarMonthLabel300');
  if(!grid||!label)return;

  applyRecurringCalendarCollapsed300(
    document.getElementById('recurringCalendarSection300')?.classList.contains('collapsed-300')??false
  );

  if(recurringCalendarMode312==='all'){
    const items=recurringCalendarAllItems312();
    const byDay=new Map();
    items.forEach(item=>{
      if(!byDay.has(item.day))byDay.set(item.day,[]);
      byDay.get(item.day).push(item);
    });
    label.textContent=`전체 고정항목 ${items.length}건 · 등록된 매월 날짜 기준`;
    let selectedDay=Number(String(recurringCalendarSelectedDate300||'').slice(-2))||items[0]?.day||1;
    selectedDay=Math.min(31,Math.max(1,selectedDay));
    recurringCalendarSelectedDate300=`all-${String(selectedDay).padStart(2,'0')}`;

    const cells=[];
    for(let day=1;day<=31;day++){
      const dayItems=byDay.get(day)||[];
      const types=[...new Set(dayItems.map(item=>item.type))].slice(0,3)
        .map(type=>`<span class="recurring-calendar-dot-300 ${type}"></span>`).join('');
      const selected=day===selectedDay?' selected-300':'';
      cells.push(`<button type="button" class="recurring-calendar-day-300${selected}"
        onclick="recurringCalendarSelectedDate300='all-${String(day).padStart(2,'0')}';renderRecurringCalendar300()">
        <span class="recurring-calendar-date-300">${day}</span>
        <span class="recurring-calendar-dots-300">${types}</span>
        <span class="recurring-calendar-count-300">${dayItems.length?dayItems.length+'건':''}</span>
      </button>`);
    }
    grid.innerHTML=cells.join('');
    recurringCalendarDetailAll312(selectedDay,byDay.get(selectedDay)||[]);
    return;
  }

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

  label.textContent=`${year}년 ${monthNumber}월 · 해당 월 고정항목 ${items.length}건`;
  if(!recurringCalendarSelectedDate300.startsWith(month+'-')){
    recurringCalendarSelectedDate300=items[0]?.date||`${month}-01`;
  }
  const cells=[];
  for(let blank=0;blank<firstWeekday;blank++)cells.push('<span class="recurring-calendar-day-300 empty-300"></span>');
  for(let day=1;day<=days;day++){
    const date=`${month}-${String(day).padStart(2,'0')}`;
    const dayItems=byDate.get(date)||[];
    const weekday=(firstWeekday+day-1)%7;
    const selected=date===recurringCalendarSelectedDate300?' selected-300':'';
    const weekdayClass=weekday===0?' sunday-300':weekday===6?' saturday-300':'';
    const dots=[...new Set(dayItems.map(item=>item.type))].slice(0,3)
      .map(type=>`<span class="recurring-calendar-dot-300 ${type}"></span>`).join('');
    cells.push(`<button type="button" class="recurring-calendar-day-300${weekdayClass}${selected}"
      onclick="selectRecurringCalendarDate300('${date}')">
      <span class="recurring-calendar-date-300">${day}</span>
      <span class="recurring-calendar-dots-300">${dots}</span>
      <span class="recurring-calendar-count-300">${dayItems.length?dayItems.length+'건':''}</span>
    </button>`);
  }
  grid.innerHTML=cells.join('');
  recurringCalendarDetailHtml300(recurringCalendarSelectedDate300,byDate.get(recurringCalendarSelectedDate300)||[]);
};

// ── 추가 이벤트 ──
document.getElementById('purchaseAccountFilter312')?.addEventListener('change',()=>{
  renderPurchases();
  renderPurchaseCalendar();
});

// 기존 설정 카드 관리 버튼은 통장,카드관리로 이동
document.querySelectorAll('#settings button').forEach(button=>{
  if(button.textContent.trim()==='카드 관리 열기'){
    button.textContent='카드 열기';
    button.setAttribute('onclick',"switchTab('payments')");
  }
});

const renderAllBefore312=renderAll;
renderAll=function(){
  renderAllBefore312();
  populatePurchaseAccountFilter312();
  syncAllFilters310();
  renderDebts();
  renderCards();
  renderPayments();
  renderStatistics();
  renderRecurringCalendar300();
  installInfoToggles312();
  normalizeCollapseButtons312();
};

const switchTabBefore312=switchTab;
switchTab=function(id){
  switchTabBefore312(id);
  if(id==='payments')renderPayments();
  if(id==='debts')renderDebts();
  if(id==='accounts')renderCards();
  if(id==='statistics')renderStatistics();
  if(id==='recurring')renderRecurringCalendar300();
  requestAnimationFrame(()=>{
    installInfoToggles312();
    normalizeCollapseButtons312();
  });
};

// 고정 달력은 전체 고정항목 모드가 기본이며 처음에는 펼쳐진 상태
const recurringCalendarSection312=document.getElementById('recurringCalendarSection300');
if(recurringCalendarSection312){
  recurringCalendarSection312.classList.remove('collapsed-300');
  applyRecurringCalendarCollapsed300(false);
}
setRecurringCalendarMode312('all');
setAllCalendarMode310(allCalendarMode310||'all');
installInfoToggles312();
normalizeCollapseButtons312();
renderAll();
;

/* ---- [23] v313-interaction-layout-fixes ---- */
// ===== 35차: 상호작용과 배열 재정의 =====

// ── 설명 아이콘: 작은 노란 확성기 ──
function normalizeInfoButtons313(){
  document.querySelectorAll('.info-toggle-312,.info-toggle-313').forEach(button=>{
    button.classList.add('info-toggle-313');
    button.textContent='📣';
    button.title=button.getAttribute('aria-expanded')==='true'?'설명 접기':'설명 보기';
  });
  document.querySelectorAll('.section.has-info-312').forEach(section=>section.classList.add('has-info-313'));
}

// ── 모드 버튼 색상 확실히 표시 ──
function applyModeButtons313(selector,activeValue,dataName){
  const attributeName=dataName==='allCalendarMode310'
    ?'data-all-calendar-mode-310'
    :'data-recurring-calendar-mode-312';
  document.querySelectorAll(selector).forEach(button=>{
    const active=(button.getAttribute(attributeName)||'')===activeValue;
    button.classList.toggle('mode-selected-313',active);
    button.classList.toggle('mode-unselected-313',!active);
    button.classList.toggle('primary',active);
    button.setAttribute('aria-pressed',String(active));
    if(active){
      button.style.setProperty('background','#5868f5','important');
      button.style.setProperty('border-color','#5868f5','important');
      button.style.setProperty('color','#fff','important');
      button.style.setProperty('font-weight','900','important');
    }else{
      button.style.removeProperty('background');
      button.style.removeProperty('border-color');
      button.style.removeProperty('color');
      button.style.removeProperty('font-weight');
    }
  });
}

setAllCalendarMode310=function(mode){
  allCalendarMode310=['all','income','expense'].includes(mode)?mode:'all';
  applyModeButtons313(
    '[data-all-calendar-mode-310]',
    allCalendarMode310,
    'allCalendarMode310'
  );
  const title=document.getElementById('allCalendarTitle310');
  const desc=document.getElementById('allCalendarDesc310');
  if(title)title.textContent=
    allCalendarMode310==='income'?'월 소득 달력':
    allCalendarMode310==='expense'?'월 소비 달력':'월 소득·소비 달력';
  if(desc)desc.textContent=
    allCalendarMode310==='income'?'날짜별 소득 합계와 건수를 확인합니다.':
    allCalendarMode310==='expense'?'날짜별 카드·통장 소비 합계와 건수를 확인합니다.':
    '날짜별 소득과 소비를 동시에 비교합니다.';
  renderPurchaseCalendar();
};

// ── 고정항목 달력: 월별 보기는 독립 월 선택 가능 ──
recurringCalendarMonth300=function(){
  const picker=document.getElementById('recurringCalendarMonth313');
  if(recurringCalendarMode312==='month'&&picker?.value)return picker.value;
  return document.getElementById('mainMonth')?.value||currentMonth();
};

setRecurringCalendarMode312=function(mode){
  recurringCalendarMode312=mode==='month'?'month':'all';
  const wrap=document.querySelector('.recurring-calendar-mode-312');
  if(wrap)wrap.classList.toggle('month-mode-313',recurringCalendarMode312==='month');

  const picker=document.getElementById('recurringCalendarMonth313');
  if(picker&&!picker.value){
    picker.value=document.getElementById('mainMonth')?.value||currentMonth();
  }
  applyModeButtons313(
    '[data-recurring-calendar-mode-312]',
    recurringCalendarMode312,
    'recurringCalendarMode312'
  );
  recurringCalendarSelectedDate300='';
  renderRecurringCalendar300();
};

document.getElementById('recurringCalendarMonth313')?.addEventListener('change',()=>{
  recurringCalendarSelectedDate300='';
  renderRecurringCalendar300();
});

document.getElementById('mainMonth')?.addEventListener('change',event=>{
  const picker=document.getElementById('recurringCalendarMonth313');
  if(picker)picker.value=event.target.value;
  if(recurringCalendarMode312==='month'){
    recurringCalendarSelectedDate300='';
    renderRecurringCalendar300();
  }
});

// ── 고정항목 목록 버튼을 짧은 한 줄로 다시 출력 ──
recurringItemHtml=function(r){
  const cat=r.type==='savings'?'저축 · 통장간 이동':categoryDisplay(r.majorCategory,r.subCategory,r.majorCategoryId);
  return `<div class="two-line-row">
    <div class="row-top">
      <span>${esc(r.description)} <span class="badge ${r.type==='income'?'income':r.type==='savings'?'transfer':'expense'}">${recurringKindLabel27(r)}</span></span>
      <span>${won(r.amount)}</span>
    </div>
    <div class="row-sub">
      <span>매월 ${r.day}일 · ${esc(recurringTargetText27(r))} · ${esc(cat)} · ${r.active?'사용 중':'일시정지'}</span>
      <span class="recurring-row-actions-313">
        <button class="small-btn ${r.active?'primary':''}" onclick="toggleRecurring('${r.id}')">${r.active?'ON':'OFF'}</button>
        <button class="small-btn" onclick="editRecurring('${r.id}')">수정</button>
        <button class="small-btn danger" onclick="deleteRecurring('${r.id}')">삭제</button>
      </span>
    </div>
  </div>`;
};
recurringSavingsHtml=recurringItemHtml;

// ── 통계 대분류 클릭: 인라인 onclick으로 확실히 동작 ──
function showStatsMajorDetail313(type,major){
  statsSelection312={scope:'major',type,major};
  renderStatistics();
  requestAnimationFrame(()=>{
    document.getElementById('statsDetail')?.scrollIntoView({behavior:'smooth',block:'start'});
  });
}
function showStatsAllDetail313(type){
  statsSelection312={scope:'type',type,major:''};
  renderStatistics();
  requestAnimationFrame(()=>{
    document.getElementById('statsDetail')?.scrollIntoView({behavior:'smooth',block:'start'});
  });
}
showStatsMajorDetail312=showStatsMajorDetail313;
showStatsAllDetail312=showStatsAllDetail313;

chartHtml=function(groups,total,type){
  if(!groups.length)return '<div class="empty">이 기간의 내역이 없습니다.</div>';
  const mode=document.getElementById('statsChartType')?.value||'bar';

  if(mode==='pie'){
    const radius=58;
    const circumference=2*Math.PI*radius;
    let offset=0;
    const circles=groups.map((group,index)=>{
      const fraction=total?group.amount/total:0;
      const length=fraction*circumference;
      const selected=statsSelectionMatch312(type,group.name)?' selected-313':'';
      const circle=`<circle
        class="stats-pie-segment-313${selected}"
        cx="80" cy="80" r="${radius}"
        stroke="${statsPalette312[index%statsPalette312.length]}"
        stroke-dasharray="${length} ${Math.max(0,circumference-length)}"
        stroke-dashoffset="${-offset}"
        tabindex="0"
        role="button"
        aria-label="${esc(group.name)} 상세 통계"
        onclick='showStatsMajorDetail313(${JSON.stringify(type)},${JSON.stringify(group.name)})'
        onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click()}"></circle>`;
      offset+=length;
      return circle;
    }).join('');

    const legend=groups.map((group,index)=>`
      <button type="button"
        class="stats-legend-row-313${statsSelectionMatch312(type,group.name)?' selected-313':''}"
        onclick='showStatsMajorDetail313(${JSON.stringify(type)},${JSON.stringify(group.name)})'>
        <span class="legend-dot" style="background:${statsPalette312[index%statsPalette312.length]}"></span>
        <span>${esc(group.icon)} ${esc(group.name)}</span>
        <b>${total?Math.round(group.amount/total*100):0}% · ${won(group.amount)}</b>
      </button>`).join('');

    return `<div class="stats-pie-wrap-312">
      <div class="stats-pie-container-312">
        <svg class="stats-pie-svg-312" viewBox="0 0 160 160" role="img" aria-label="${type==='income'?'소득':'소비'} 원형그래프">
          <circle class="stats-pie-bg-312" cx="80" cy="80" r="${radius}"></circle>
          ${circles}
        </svg>
        <div class="stats-pie-center-312"><span>합계</span><b>${won(total)}</b></div>
      </div>
      <div class="stats-legend-312">${legend}</div>
    </div>`;
  }

  const max=Math.max(...groups.map(group=>group.amount),1);
  return groups.map(group=>`
    <button type="button"
      class="stats-major-button-313${statsSelectionMatch312(type,group.name)?' selected-313':''}"
      onclick='showStatsMajorDetail313(${JSON.stringify(type)},${JSON.stringify(group.name)})'>
      <div class="bar-row">
        <div class="bar-label" title="${esc(group.name)}">${esc(group.icon)} ${esc(group.name)}</div>
        <div class="bar-track"><div class="bar-fill ${type==='income'?'income':''}" style="width:${Math.max(2,group.amount/max*100)}%"></div></div>
        <div class="bar-value">${won(group.amount)} · ${total?Math.round(group.amount/total*100):0}%</div>
      </div>
    </button>`).join('');
};

// HTML의 전체 상세 버튼도 새 함수로 연결
document.querySelectorAll('.chart-title-row-312 button').forEach(button=>{
  const text=button.closest('.chart-card')?.querySelector('h3')?.textContent||'';
  const type=text.includes('소득')?'income':'expense';
  button.setAttribute('onclick',`showStatsAllDetail313('${type}')`);
});

// ── 분류 항목 관리: 대분류 가로 탭, 선택 시 소분류 표시 ──
const selectedCategoryMajor313={expense:'',income:''};

function categoryManagerHtml313(type){
  const categories=categoriesOf(type);
  if(!categories.length){
    return `<div class="empty">${type==='expense'?'지출':'소득'} 분류가 없습니다.</div>`;
  }

  if(!categories.some(category=>category.id===selectedCategoryMajor313[type])){
    selectedCategoryMajor313[type]=categories[0].id;
  }
  const selected=categories.find(category=>category.id===selectedCategoryMajor313[type])||categories[0];

  const tabs=categories.map(category=>`
    <button type="button"
      class="category-major-tab-313${category.id===selected.id?' active-313':''}"
      onclick='selectCategoryMajor313(${JSON.stringify(type)},${JSON.stringify(category.id)})'>
      ${esc(category.icon||iconForCategory(type,category.name))} ${esc(category.name)}
    </button>`).join('');

  const children=(selected.children||[]).length
    ?selected.children.map(child=>`
      <span class="category-sub-item-313">
        ${esc(child.name)}
        <button type="button" class="chip-btn" title="수정"
          onclick="openCategoryModal('${type}','sub','${selected.id}','${child.id}')">✎</button>
        <button type="button" class="chip-btn" title="삭제"
          onclick="deleteSubCategory('${selected.id}','${child.id}')">×</button>
      </span>`).join('')
    :'<span class="subtle">소분류가 없습니다.</span>';

  return `
    <div class="category-tab-strip-313">${tabs}</div>
    <div class="category-selected-panel-313">
      <div class="category-selected-head-313">
        <span class="category-selected-name-313">${esc(selected.icon||iconForCategory(type,selected.name))} ${esc(selected.name)}</span>
        <span class="category-selected-actions-313">
          <button type="button" class="small-btn" onclick="openCategoryModal('${type}','major','${selected.id}')">이름 수정</button>
          <button type="button" class="small-btn primary" onclick="openCategoryModal('${type}','sub','${selected.id}')">+ 소분류</button>
          <button type="button" class="small-btn danger" onclick="deleteMajorCategory('${selected.id}')">삭제</button>
        </span>
      </div>
      <div class="category-sub-list-313">${children}</div>
    </div>`;
}

function selectCategoryMajor313(type,id){
  selectedCategoryMajor313[type]=id;
  renderCategoryManager();
}

renderCategoryManager=function(){
  const expense=document.getElementById('expenseCategoryList');
  const income=document.getElementById('incomeCategoryList');
  if(expense)expense.innerHTML=categoryManagerHtml313('expense');
  if(income)income.innerHTML=categoryManagerHtml313('income');
};

// ── 렌더 후 항상 보정 ──
function apply313VisualState(){
  normalizeInfoButtons313();
  applyModeButtons313(
    '[data-all-calendar-mode-310]',
    allCalendarMode310||'all',
    'allCalendarMode310'
  );
  applyModeButtons313(
    '[data-recurring-calendar-mode-312]',
    recurringCalendarMode312||'all',
    'recurringCalendarMode312'
  );
}

const renderAllBefore313=renderAll;
renderAll=function(){
  renderAllBefore313();
  renderCategoryManager();
  apply313VisualState();
};

const switchTabBefore313=switchTab;
switchTab=function(id){
  switchTabBefore313(id);
  if(id==='statistics'){
    renderCategoryManager();
    renderStatistics();
  }
  requestAnimationFrame(apply313VisualState);
};

setRecurringCalendarMode312(recurringCalendarMode312||'all');
setAllCalendarMode310(allCalendarMode310||'all');
renderCategoryManager();
apply313VisualState();
renderAll();
;

/* ---- [24] v320-stability-script ---- */
const COLLAPSE_STORAGE_KEY_320='mapa-household-book-collapse-v320';
const COLLAPSE_STORAGE_KEY_OLD='mapa-household-book-collapse-v274';
const RECURRING_CALENDAR_COLLAPSE_KEY_OLD='household-book-recurring-calendar-collapsed-300';


const collapseSession4824=Object.create(null);
function loadCollapseState320(){return {current:collapseSession4824,old:{}};}
function storedCollapsed320(box,states){
  const key=box.dataset.collapseKey320||'';
  return Object.prototype.hasOwnProperty.call(states.current,key)?Boolean(states.current[key]):true;
}
function saveCollapseState320(box,collapsed){
  const key=box.dataset.collapseKey320||'';
  if(key)collapseSession4824[key]=Boolean(collapsed);
}

function applyCollapsed320(box,collapsed,{save=false}={}){
  const button=box.querySelector(
    ':scope > .section-head > .collapse-toggle-320, '+
    ':scope > .settings-title-row-315 > .collapse-toggle-320'
  );

  box.classList.toggle('collapsed-320',collapsed);

  if(box.id==='recurringCalendarSection300'){
    box.classList.toggle('collapsed-300',collapsed);
  }

  if(button){
    button.textContent=collapsed?'+':'−';
    button.setAttribute('aria-expanded',String(!collapsed));
    const title=box.dataset.collapseTitle320||'항목';
    button.setAttribute(
      'aria-label',
      `${title} ${collapsed?'펼치기':'접기'}`
    );
    button.title=collapsed?'펼치기':'접기';
  }

  if(save)saveCollapseState320(box,collapsed);
}

function installCollapses320(){
  const states=loadCollapseState320();

  document
    .querySelectorAll('.collapsible-320[data-collapse-key320]')
    .forEach(box=>{
      const button=box.querySelector(
        ':scope > .section-head > .collapse-toggle-320, '+
        ':scope > .settings-title-row-315 > .collapse-toggle-320'
      );
      if(!button)return;

      applyCollapsed320(box,storedCollapsed320(box,states));

      if(button.dataset.collapseReady320==='1')return;

      button.addEventListener('click',event=>{
        event.stopPropagation();
        applyCollapsed320(
          box,
          !box.classList.contains('collapsed-320'),
          {save:true}
        );
      });

      button.dataset.collapseReady320='1';
    });
}

function changeMainMonth274(offset){
  const input=document.getElementById('mainMonth');
  if(!input)return;

  input.value=addMonths(
    input.value||currentMonth(),
    Number(offset)||0
  );
  input.dispatchEvent(new Event('change',{bubbles:true}));
}

// 이전 고정 달력 함수명을 사용하는 코드와 호환
applyRecurringCalendarCollapsed300=function(collapsed){
  const section=document.getElementById('recurringCalendarSection300');
  if(section)applyCollapsed320(section,Boolean(collapsed));
};


function normalizeStableUi320(){
  installCollapses320();

  document
    .querySelectorAll('.info-toggle-312,.info-toggle-313')
    .forEach(button=>{
      button.textContent='📣';
      button.style.setProperty('background','transparent','important');
      button.style.setProperty('border-color','transparent','important');
      button.style.setProperty('box-shadow','none','important');
    });

  if(typeof applyModeButtons313==='function'){
    applyModeButtons313(
      '[data-all-calendar-mode-310]',
      typeof allCalendarMode310==='string'?allCalendarMode310:'all',
      'allCalendarMode310'
    );
    applyModeButtons313(
      '[data-recurring-calendar-mode-312]',
      typeof recurringCalendarMode312==='string'
        ?recurringCalendarMode312
        :'all',
      'recurringCalendarMode312'
    );
  }
}

normalizeStableUi320();
document.addEventListener('DOMContentLoaded',normalizeStableUi320);
requestAnimationFrame(normalizeStableUi320);

const renderAllBefore320=renderAll;
renderAll=function(){
  renderAllBefore320();
  normalizeStableUi320();
};

const switchTabBefore320=switchTab;
switchTab=function(id){
  switchTabBefore320(id);
  requestAnimationFrame(normalizeStableUi320);
};
;

/* ---- [25] v340-card-range-script ---- */
// ===== 35차: 카드값 기간 조회·카드별 월별 상세 =====
const paymentCardOpenState340={};
const paymentMonthOpenState340={};
let lastMainMonth340=document.getElementById('mainMonth')?.value||currentMonth();

function paymentMonthsBetween340(start,end){
  const months=[];
  let cursor=start;
  let guard=0;
  while(cursor<=end&&guard++<240){
    months.push(cursor);
    cursor=addMonths(cursor,1);
  }
  return months;
}

function ensurePaymentRange340(){
  const start=document.getElementById('billingStartMonth340');
  const end=document.getElementById('billingEndMonth340');
  const legacy=document.getElementById('billingMonthFilter');
  const base=legacy?.value||document.getElementById('mainMonth')?.value||currentMonth();

  if(start&&!start.value)start.value=base;
  if(end&&!end.value)end.value=base;
  if(legacy&&end?.value)legacy.value=end.value;
}

function normalizedPaymentRange340({notify=false}={}){
  ensurePaymentRange340();

  const startEl=document.getElementById('billingStartMonth340');
  const endEl=document.getElementById('billingEndMonth340');
  let start=startEl?.value||currentMonth();
  let end=endEl?.value||start;

  if(start>end){
    if(notify){
      alert('시작월은 종료월보다 늦을 수 없습니다.');
      startEl?.focus();
      return null;
    }
    [start,end]=[end,start];
  }

  const months=paymentMonthsBetween340(start,end);
  if(months.length>120){
    if(notify)alert('조회 기간은 최대 10년까지 선택할 수 있습니다.');
    return null;
  }

  return {start,end,months};
}

function applyPaymentRange340(){
  const range=normalizedPaymentRange340({notify:true});
  if(!range)return;

  const legacy=document.getElementById('billingMonthFilter');
  if(legacy)legacy.value=range.end;

  renderAll();
}

function setCurrentPaymentMonth340(){
  const month=document.getElementById('mainMonth')?.value||currentMonth();
  const start=document.getElementById('billingStartMonth340');
  const end=document.getElementById('billingEndMonth340');
  const legacy=document.getElementById('billingMonthFilter');

  if(start)start.value=month;
  if(end)end.value=month;
  if(legacy)legacy.value=month;

  renderAll();
}

function togglePaymentCardRange340(cardId){
  paymentCardOpenState340[cardId]=!paymentCardOpenState340[cardId];
  const box=document.querySelector(
    `[data-payment-card340="${CSS.escape(cardId)}"]`
  );
  if(!box)return;

  box.classList.toggle('open-340',paymentCardOpenState340[cardId]);
  const button=box.querySelector('.payment-card-toggle-340');
  if(button){
    button.textContent=paymentCardOpenState340[cardId]?'−':'+';
    button.setAttribute(
      'aria-expanded',
      String(paymentCardOpenState340[cardId])
    );
  }
}

function togglePaymentMonthRange340(cardId,month){
  const key=`${cardId}|${month}`;
  paymentMonthOpenState340[key]=!paymentMonthOpenState340[key];

  const box=document.querySelector(
    `[data-payment-month340="${CSS.escape(key)}"]`
  );
  if(!box)return;

  box.classList.toggle('open-340',paymentMonthOpenState340[key]);
  const button=box.querySelector('.payment-month-name-340');
  if(button){
    button.setAttribute(
      'aria-expanded',
      String(paymentMonthOpenState340[key])
    );
  }
}

function paymentStatusText340(rows){
  const total=rows.reduce((sum,row)=>sum+Number(row.amount||0),0);
  const unpaid=rows
    .filter(row=>!row.paid)
    .reduce((sum,row)=>sum+Number(row.amount||0),0);

  if(!rows.length)return '내역 없음';
  if(unpaid===0)return '납부 완료';
  if(unpaid===total)return `미확인 ${won(unpaid)}`;
  return `일부 미확인 ${won(unpaid)}`;
}

function paymentRangeSummaryHtml340(range,groups){
  const total=groups.reduce((sum,group)=>sum+group.total,0);
  const unpaid=groups.reduce((sum,group)=>sum+group.unpaid,0);
  const monthCount=range.months.length;

  return `
    <div class="payment-range-summary-item-340">
      <span>조회 기간</span>
      <b>${range.start} ~ ${range.end}</b>
    </div>
    <div class="payment-range-summary-item-340">
      <span>기간 합계</span>
      <b>${won(total)}</b>
    </div>
    <div class="payment-range-summary-item-340">
      <span>미확인 금액</span>
      <b>${won(unpaid)}</b>
    </div>
    <div class="payment-range-summary-item-340">
      <span>조회 결과</span>
      <b>${groups.length}개 카드 · ${monthCount}개월</b>
    </div>`;
}

function paymentPurchaseLines340(rows){
  return rows.map(row=>{
    const installment=row.purchase.installmentMonths>1
      ?`${row.scheduleIndex+1}/${row.purchase.installmentMonths}회`
      :'일시불';
    const status=row.paid
      ?`납부 완료${row.paidDate?' · '+row.paidDate:''}`
      :'납부 확인 필요';

    return `
      <div class="payment-purchase-line-340">
        <span class="payment-purchase-main-340">
          ${esc(row.purchase.date||'날짜 없음')} · ${esc(row.purchase.merchant)} · ${installment}
        </span>
        <span class="payment-purchase-amount-340">${won(row.amount)}</span>
        <span class="payment-purchase-meta-340">${esc(status)}</span>
      </div>`;
  }).join('');
}

function paymentMonthHtml340(card,monthData){
  const key=`${card.id}|${monthData.month}`;
  const open=Boolean(paymentMonthOpenState340[key]);
  const paidAmount=monthData.total-monthData.unpaid;
  const range=cycleRange(card,monthData.month);

  let actions='';
  if(monthData.unpaid>0){
    actions+=`
      <button type="button" class="small-btn primary"
        onclick='openPayModal(${JSON.stringify(card.id)},${JSON.stringify(monthData.month)})'>
        ${paidAmount>0?'남은 금액 납부':'납부 완료'}
      </button>`;
  }
  if(paidAmount>0){
    actions+=`
      <button type="button" class="small-btn"
        onclick='markGroupUnpaid(${JSON.stringify(card.id)},${JSON.stringify(monthData.month)})'>
        예정으로 되돌리기
      </button>`;
  }

  return `
    <div class="payment-month-block-340${open?' open-340':''}"
      data-payment-month340="${esc(key)}">
      <div class="payment-month-head-340">
        <button type="button" class="payment-month-name-340"
          onclick='togglePaymentMonthRange340(${JSON.stringify(card.id)},${JSON.stringify(monthData.month)})'
          aria-expanded="${open}">
          ${monthData.month} 결제 ${open?'−':'+'}
        </button>
        <span class="payment-month-amount-340">${won(monthData.total)}</span>
        <span class="payment-month-status-340">${paymentStatusText340(monthData.rows)}</span>
      </div>
      <div class="payment-month-detail-340">
        <div class="payment-purchase-meta-340">
          사용기간 ${range.start} ~ ${range.end} · ${monthData.rows.length}건
        </div>
        ${actions?`<div class="payment-month-actions-340">${actions}</div>`:''}
        ${paymentPurchaseLines340(monthData.rows)}
      </div>
    </div>`;
}

renderPayments=function(){
  const range=normalizedPaymentRange340();
  const summary=document.getElementById('paymentRangeSummary340');
  const list=document.getElementById('paymentGroups');
  if(!range||!summary||!list)return;

  const schedules=allSchedules().filter(
    row=>row.billingMonth>=range.start&&row.billingMonth<=range.end
  );

  const groups=(state.cards||[]).map(card=>{
    const months=range.months.map(month=>{
      const rows=schedules.filter(
        row=>row.card?.id===card.id&&row.billingMonth===month
      );
      return {
        month,
        rows,
        total:rows.reduce(
          (sum,row)=>sum+Number(row.amount||0),
          0
        ),
        unpaid:rows
          .filter(row=>!row.paid)
          .reduce(
            (sum,row)=>sum+Number(row.amount||0),
            0
          )
      };
    }).filter(item=>item.rows.length);

    return {
      card,
      months,
      total:months.reduce((sum,item)=>sum+item.total,0),
      unpaid:months.reduce((sum,item)=>sum+item.unpaid,0)
    };
  }).filter(group=>group.months.length);

  summary.innerHTML=paymentRangeSummaryHtml340(range,groups);

  list.innerHTML=groups.length
    ?groups.map(group=>{
      const open=Boolean(paymentCardOpenState340[group.card.id]);
      const paid=group.total-group.unpaid;
      const status=group.unpaid===0
        ?'기간 내 모두 납부 완료'
        :paid>0
          ?`납부 ${won(paid)} · 미확인 ${won(group.unpaid)}`
          :`미확인 ${won(group.unpaid)}`;
      const account=accountById(group.card.accountId)?.name||'통장 미지정';

      return `
        <div class="payment-card-range-340${open?' open-340':''}"
          data-payment-card340="${esc(group.card.id)}">
          <div class="payment-card-head-340">
            <button type="button" class="payment-card-name-340"
              onclick='togglePaymentCardRange340(${JSON.stringify(group.card.id)})'>
              <span class="color-dot"
                style="background:${safeColor(group.card.color,'#6b7280')}"></span>
              ${esc(group.card.name)}
            </button>
            <span class="payment-card-total-340">${won(group.total)}</span>
            <span class="payment-card-meta-340">
              ${range.start} ~ ${range.end} · ${group.months.length}개월 ·
              ${esc(status)} · ${esc(account)}
            </span>
            <button type="button" class="payment-card-toggle-340"
              onclick='togglePaymentCardRange340(${JSON.stringify(group.card.id)})'
              aria-expanded="${open}"
              aria-label="${esc(group.card.name)} 월별 금액 ${open?'접기':'펼치기'}">
              ${open?'−':'+'}
            </button>
          </div>
          <div class="payment-card-months-340">
            ${group.months.map(
              monthData=>paymentMonthHtml340(group.card,monthData)
            ).join('')}
          </div>
        </div>`;
    }).join('')
    :'<div class="empty">선택한 기간에 결제예정인 카드값이 없습니다.</div>';
};

document.getElementById('paymentRangeForm340')?.addEventListener(
  'submit',
  event=>{
    event.preventDefault();
    applyPaymentRange340();
  }
);

document.getElementById('mainMonth')?.addEventListener(
  'change',
  event=>{
    const next=event.target.value||currentMonth();
    const start=document.getElementById('billingStartMonth340');
    const end=document.getElementById('billingEndMonth340');

    if(
      !start?.value||
      !end?.value||
      (
        start.value===lastMainMonth340&&
        end.value===lastMainMonth340
      )
    ){
      if(start)start.value=next;
      if(end)end.value=next;
    }

    lastMainMonth340=next;
  },
  true
);

const switchTabBefore340=switchTab;
switchTab=function(id){
  if(id==='payments')ensurePaymentRange340();
  switchTabBefore340(id);
  if(id==='payments')renderPayments();
};

ensurePaymentRange340();
renderPayments();
;

/* ---- [26] v350-purpose-font-script ---- */
// ===== 35차: All 목적자금 조회 =====
let lastPurposeStartMonth350=
  document.getElementById('purchaseMonthFilter')?.value||currentMonth();

function purposeMonthRange350(){
  const startEl=document.getElementById('purchaseMonthFilter');
  const endEl=document.getElementById('purchasePurposeEndMonth350');
  let start=startEl?.value||currentMonth();
  let end=endEl?.value||start;

  if(start>end)[start,end]=[end,start];

  const months=[];
  let cursor=start;
  let guard=0;
  while(cursor<=end&&guard++<121){
    months.push(cursor);
    cursor=addMonths(cursor,1);
  }
  return {start,end,months};
}

function isPurposeBudgetSource350(value){
  return Boolean(value&&value!=='personal');
}

function purposeReceiptAmount350(fundId,month){
  return (state.purposeFundingReceipts||[])
    .filter(row=>
      row.fundId===fundId&&
      String(row.date||'').slice(0,7)===month
    )
    .reduce((sum,row)=>sum+Number(row.amount||0),0);
}

function annotatePurposeRows350(rows){
  const annotated=rows.map(row=>{
    const source=row.raw?.budgetSource||row.budgetSource||'personal';
    const isPurpose=isPurposeBudgetSource350(source);
    const fund=isPurpose&&typeof purposeFundById==='function'
      ?purposeFundById(source)
      :null;
    return {
      ...row,
      budgetSource:source,
      purposeFundId:isPurpose?source:'',
      purposeFundName:isPurpose?(fund?.name||'삭제된 목적자금'):'',
      purposeReceivedAmount350:0,
      purposeUnreceivedAmount350:isPurpose?Number(row.amount||0):0,
      purposeReceiptStatus350:isPurpose?'unreceived':''
    };
  });

  const groups=new Map();
  annotated
    .filter(row=>row.purposeFundId&&row.flowType==='expense')
    .forEach(row=>{
      const month=String(row.date||'').slice(0,7);
      const key=`${row.purposeFundId}|${month}`;
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(row);
    });

  groups.forEach((group,key)=>{
    const splitIndex=key.lastIndexOf('|');
    const fundId=key.slice(0,splitIndex);
    const month=key.slice(splitIndex+1);
    let remaining=purposeReceiptAmount350(fundId,month);

    group
      .sort((a,b)=>
        String(a.date||'').localeCompare(String(b.date||''))||
        String(a.id||'').localeCompare(String(b.id||''))
      )
      .forEach(row=>{
        const amount=Math.max(0,Number(row.amount||0));
        const received=Math.min(amount,Math.max(0,remaining));
        remaining=Math.max(0,remaining-received);

        row.purposeReceivedAmount350=received;
        row.purposeUnreceivedAmount350=Math.max(0,amount-received);
        row.purposeReceiptStatus350=
          received>=amount
            ?'received'
            :received>0
              ?'partial'
              :'unreceived';
      });
  });

  return annotated;
}

const allMonthlyRowsBefore350=allMonthlyRows310;
allMonthlyRows310=function(month){
  return annotatePurposeRows350(allMonthlyRowsBefore350(month));
};

function purposeFundOptions350(){
  const ids=new Set();
  (state.purposeFunds||[]).forEach(fund=>ids.add(fund.id));
  (state.purchases||[]).forEach(row=>{
    if(isPurposeBudgetSource350(row.budgetSource))ids.add(row.budgetSource);
  });
  (state.cashflows||[]).forEach(row=>{
    if(
      row.type==='expense'&&
      isPurposeBudgetSource350(row.budgetSource)
    )ids.add(row.budgetSource);
  });

  return [...ids].map(id=>{
    const fund=typeof purposeFundById==='function'?purposeFundById(id):null;
    return {id,name:fund?.name||'삭제된 목적자금'};
  }).sort((a,b)=>a.name.localeCompare(b.name,'ko'));
}

function populatePurposeFundFilter350(){
  const select=document.getElementById('purchasePurposeFundFilter350');
  if(!select)return;

  const previous=select.value;
  select.innerHTML=
    '<option value="">모든 목적자금</option>'+
    purposeFundOptions350()
      .map(fund=>`<option value="${esc(fund.id)}">${esc(fund.name)}</option>`)
      .join('');

  if(
    previous&&
    [...select.options].some(option=>option.value===previous)
  ){
    select.value=previous;
  }
}

const allCommonFilterBefore350=allCommonFilter310;
allCommonFilter310=function(rows,{ignoreFlowType=false}={}){
  const source=document.getElementById('purchaseSourceFilter275')?.value||'';

  if(source!=='purpose'){
    return allCommonFilterBefore350(rows,{ignoreFlowType});
  }

  const fundId=
    document.getElementById('purchasePurposeFundFilter350')?.value||'';
  const receiptStatus=
    document.getElementById('purchasePurposeReceiptFilter350')?.value||'';
  const major=document.getElementById('purchaseMajorFilter')?.value||'';
  const sub=document.getElementById('purchaseSubFilter')?.value||'';
  const q=(document.getElementById('purchaseSearch')?.value||'')
    .trim()
    .toLowerCase();

  return rows.filter(row=>{
    if(row.flowType!=='expense'||!row.purposeFundId)return false;
    if(fundId&&row.purposeFundId!==fundId)return false;
    if(
      receiptStatus==='received'&&
      row.purposeReceiptStatus350!=='received'
    )return false;
    if(
      receiptStatus==='unreceived'&&
      row.purposeReceiptStatus350==='received'
    )return false;
    if(major&&row.majorId!==major)return false;
    if(sub&&row.subId!==sub)return false;

    const statusText=
      row.purposeReceiptStatus350==='received'
        ?'수령완료'
        :row.purposeReceiptStatus350==='partial'
          ?'일부 미수령'
          :'미수령';

    if(
      q&&
      !`${row.title} ${row.sourceName} ${row.major} ${row.sub} ${row.memo} ${row.purposeFundName} ${statusText}`
        .toLowerCase()
        .includes(q)
    )return false;

    return true;
  });
};

const syncAllFiltersBefore350=syncAllFilters310;
syncAllFilters310=function(changed=''){
  const source=document.getElementById('purchaseSourceFilter275');
  const type=document.getElementById('purchaseFlowTypeFilter310');
  const card=document.getElementById('purchaseCardFilter');
  const account=document.getElementById('purchaseAccountFilter312');
  const purposeMode=source?.value==='purpose';

  if(!purposeMode){
    syncAllFiltersBefore350(changed);
  }else{
    if(type){
      type.value='expense';
      type.disabled=true;
    }
    if(card){
      card.value='';
      card.disabled=true;
    }
    if(account){
      account.value='';
      account.disabled=true;
    }
  }

  if(!purposeMode&&type)type.disabled=false;

  document
    .querySelectorAll('.purpose-only-filter-350')
    .forEach(element=>{
      element.hidden=!purposeMode;
    });

  const monthLabel=document.getElementById('purchaseMonthLabel350');
  if(monthLabel)monthLabel.textContent=purposeMode?'시작월':'조회 월';

  if(purposeMode){
    const start=document.getElementById('purchaseMonthFilter');
    const end=document.getElementById('purchasePurposeEndMonth350');
    if(end&&!end.value)end.value=start?.value||currentMonth();
  }
};

const renderSelectorsBefore350=renderSelectors;
renderSelectors=function(){
  renderSelectorsBefore350();
  populatePurposeFundFilter350();
  syncAllFilters310();
};

function purposePeriodRows350(){
  const range=purposeMonthRange350();
  const rows=range.months.flatMap(month=>allMonthlyRows310(month));
  return {
    range,
    rows:allCommonFilter310(rows)
      .sort((a,b)=>
        String(b.date||'').localeCompare(String(a.date||''))||
        String(b.id||'').localeCompare(String(a.id||''))
      )
  };
}

function purposeStatusLabel350(row){
  if(row.purposeReceiptStatus350==='received'){
    return {
      label:'수령완료',
      cls:'received',
      detail:`실제 수령 반영 ${won(row.amount)}`
    };
  }
  if(row.purposeReceiptStatus350==='partial'){
    return {
      label:'일부 미수령',
      cls:'partial',
      detail:
        `수령 반영 ${won(row.purposeReceivedAmount350)} · `+
        `미수령 ${won(row.purposeUnreceivedAmount350)}`
    };
  }
  return {
    label:'미수령',
    cls:'unreceived',
    detail:`미수령 ${won(row.purposeUnreceivedAmount350)}`
  };
}

function purposeUsageTableHtml350(rows){
  if(!rows.length){
    return '<div class="empty">조건에 맞는 목적자금 사용내역이 없습니다.</div>';
  }

  return `<div class="table-wrap purpose-table-350"><table>
    <thead><tr>
      <th>날짜</th>
      <th>목적자금</th>
      <th>결제수단</th>
      <th>사용내역</th>
      <th>분류</th>
      <th>금액</th>
      <th>수령상태</th>
      <th>관리</th>
    </tr></thead>
    <tbody>${rows.map(row=>{
      const isCard=row.kind==='card';
      const editorKind=isCard?'purchase':'cashflow';
      const status=purposeStatusLabel350(row);
      const actions=isCard
        ?`<button type="button" class="small-btn"
             onclick="event.stopPropagation();editPurchase('${row.id}')">수정</button>
           <button type="button" class="small-btn danger"
             onclick="event.stopPropagation();deletePurchase('${row.id}')">삭제</button>`
        :`<button type="button" class="small-btn"
             onclick="event.stopPropagation();editCashflow('${row.id}')">수정</button>
           <button type="button" class="small-btn danger"
             onclick="event.stopPropagation();deleteCashflow('${row.id}')">삭제</button>`;

      return `<tr class="editable-row-277" tabindex="0" role="button"
        onclick='openDetailEditor277(${JSON.stringify(editorKind)},${JSON.stringify(row.id)})'
        onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click()}">
        <td data-label="날짜">${esc(row.date)}</td>
        <td data-label="목적자금"><b>${esc(row.purposeFundName)}</b></td>
        <td data-label="결제수단">
          <span class="badge ${isCard?'card':'transfer'}"
            style="border-left:4px solid ${row.sourceColor}">
            ${esc(row.sourceName)}
          </span>
        </td>
        <td data-label="사용내역">
          <b>${esc(row.title)}</b>
          ${row.memo?`<div class="spending-meta-275">${esc(row.memo)}</div>`:''}
        </td>
        <td data-label="분류">${esc(categoryDisplay(row.major,row.sub,row.majorId))}</td>
        <td data-label="금액" class="amount all-flow-negative-310">-${won(row.amount)}</td>
        <td data-label="수령상태" class="purpose-status-cell-350">
          <span class="purpose-status-badge-350 ${status.cls}">${status.label}</span>
          <div class="purpose-receipt-meta-350">${status.detail}</div>
        </td>
        <td data-label="관리">${actions}</td>
      </tr>`;
    }).join('')}</tbody>
  </table></div>`;
}

function purposeMonthlyTotals350(rows){
  const groups=new Map();

  rows.forEach(row=>{
    const month=String(row.date||'').slice(0,7);
    if(!groups.has(month)){
      groups.set(month,{used:0,received:0,unreceived:0});
    }
    const group=groups.get(month);
    group.used+=Number(row.amount||0);
    group.received+=Number(row.purposeReceivedAmount350||0);
    group.unreceived+=Number(row.purposeUnreceivedAmount350||0);
  });

  return [...groups.entries()]
    .sort((a,b)=>a[0].localeCompare(b[0]))
    .map(([month,value])=>`
      <div class="purpose-month-total-350">
        <strong>${month}</strong>
        <span>사용 ${won(value.used)}</span>
        <span>수령 ${won(value.received)}</span>
        <span>미수령 ${won(value.unreceived)}</span>
      </div>`)
    .join('');
}

function renderPurposeSummary350(range,rows){
  const purposeSummary=document.getElementById('purposeUsageSummary350');
  const normalSummary=document.getElementById('purchaseListSummary275');
  if(!purposeSummary||!normalSummary)return;

  const used=rows.reduce(
    (sum,row)=>sum+Number(row.amount||0),
    0
  );
  const received=rows.reduce(
    (sum,row)=>sum+Number(row.purposeReceivedAmount350||0),
    0
  );
  const unreceived=rows.reduce(
    (sum,row)=>sum+Number(row.purposeUnreceivedAmount350||0),
    0
  );

  normalSummary.hidden=true;
  purposeSummary.hidden=false;
  purposeSummary.innerHTML=`
    <div class="purpose-summary-grid-350">
      <div class="purpose-summary-item-350">
        <span>조회 기간</span>
        <b>${range.start} ~ ${range.end}</b>
      </div>
      <div class="purpose-summary-item-350">
        <span>사용 건수</span>
        <b>${rows.length}건</b>
      </div>
      <div class="purpose-summary-item-350">
        <span>총 사용</span>
        <b>${won(used)}</b>
      </div>
      <div class="purpose-summary-item-350">
        <span>실제 받은 금액</span>
        <b>${won(received)}</b>
      </div>
      <div class="purpose-summary-item-350">
        <span>아직 받을 금액</span>
        <b>${won(unreceived)}</b>
      </div>
    </div>
    <div class="purpose-summary-note-350">
      수령상태는 같은 목적자금·같은 달의 실제 수령액을 사용일 순서로 배정해 계산합니다.
    </div>
    <div class="purpose-monthly-totals-350">
      ${purposeMonthlyTotals350(rows)}
    </div>`;
}

const renderPurchasesBefore350=renderPurchases;
renderPurchases=function(){
  syncAllFilters310();

  const source=document.getElementById('purchaseSourceFilter275')?.value||'';
  const purposeSummary=document.getElementById('purposeUsageSummary350');
  const normalSummary=document.getElementById('purchaseListSummary275');

  if(source!=='purpose'){
    if(purposeSummary)purposeSummary.hidden=true;
    if(normalSummary)normalSummary.hidden=false;
    renderPurchasesBefore350();
    return;
  }

  const result=purposePeriodRows350();
  renderPurposeSummary350(result.range,result.rows);

  const table=document.getElementById('purchaseTable');
  if(table)table.innerHTML=purposeUsageTableHtml350(result.rows);
};

function refreshPurposeFilters350(){
  populatePurposeFundFilter350();
  syncAllFilters310();
  renderPurchases();
  renderPurchaseCalendar();
}

document.getElementById('purchasePurposeFundFilter350')
  ?.addEventListener('change',()=>{
    renderPurchases();
    renderPurchaseCalendar();
  });

document.getElementById('purchasePurposeReceiptFilter350')
  ?.addEventListener('change',()=>{
    renderPurchases();
    renderPurchaseCalendar();
  });

document.getElementById('purchasePurposeEndMonth350')
  ?.addEventListener('change',()=>{
    renderPurchases();
  });

document.getElementById('purchaseMonthFilter')
  ?.addEventListener('change',event=>{
    const source=
      document.getElementById('purchaseSourceFilter275')?.value||'';
    const end=document.getElementById('purchasePurposeEndMonth350');
    const next=event.target.value||currentMonth();

    if(
      source==='purpose'&&
      end&&
      (
        !end.value||
        end.value===lastPurposeStartMonth350||
        end.value<next
      )
    ){
      end.value=next;
    }

    lastPurposeStartMonth350=next;
  },true);

const openMonthlySpendingBefore350=openMonthlySpending275;
openMonthlySpending275=function(){
  const fund=document.getElementById('purchasePurposeFundFilter350');
  const status=document.getElementById('purchasePurposeReceiptFilter350');
  const end=document.getElementById('purchasePurposeEndMonth350');
  if(fund)fund.value='';
  if(status)status.value='';
  if(end)end.value=document.getElementById('mainMonth')?.value||currentMonth();
  openMonthlySpendingBefore350();
};


const renderAllBefore350=renderAll;
renderAll=function(){
  renderAllBefore350();
  populatePurposeFundFilter350();
  syncAllFilters310();
  renderPurchases();
};

const switchTabBefore350=switchTab;
switchTab=function(id){
  switchTabBefore350(id);
  if(id==='purchases')requestAnimationFrame(refreshPurposeFilters350);
};

populatePurposeFundFilter350();
syncAllFilters310();
renderPurchases();
;

/* ---- [27] v351-purpose-header-filter-script ---- */
// ===== 35.1차: 목적자금 결과표 분류필터 + All 전용 월 요약 =====
let purposeResultMajor351='';
let purposeResultSub351='';

function applyActiveTab351(id){
  const active=id||document.querySelector('.panel.active')?.id||'purchases';
  document.body.dataset.activeTab351=active;
}

function purposeCategoryKey351(row,type){
  if(type==='major'){
    return String(row.majorId||row.major||'');
  }
  return String(row.subId||row.sub||'');
}

function purposeCategoryLabel351(row,type){
  if(type==='major'){
    return String(row.major||'미분류');
  }
  return String(row.sub||'미분류');
}

function purposeResultCategoryData351(rows){
  const majorMap=new Map();

  rows.forEach(row=>{
    const majorKey=purposeCategoryKey351(row,'major');
    const majorLabel=purposeCategoryLabel351(row,'major');

    if(!majorMap.has(majorKey)){
      majorMap.set(majorKey,{
        key:majorKey,
        label:majorLabel,
        subs:new Map()
      });
    }

    const subKey=purposeCategoryKey351(row,'sub');
    const subLabel=purposeCategoryLabel351(row,'sub');
    majorMap.get(majorKey).subs.set(subKey,{
      key:subKey,
      label:subLabel
    });
  });

  const majors=[...majorMap.values()]
    .sort((a,b)=>a.label.localeCompare(b.label,'ko'));

  if(
    purposeResultMajor351&&
    !majorMap.has(purposeResultMajor351)
  ){
    purposeResultMajor351='';
    purposeResultSub351='';
  }

  const visibleSubs=new Map();
  const sourceMajors=purposeResultMajor351
    ?majors.filter(item=>item.key===purposeResultMajor351)
    :majors;

  sourceMajors.forEach(major=>{
    major.subs.forEach((value,key)=>{
      if(!visibleSubs.has(key))visibleSubs.set(key,value);
    });
  });

  const subs=[...visibleSubs.values()]
    .sort((a,b)=>a.label.localeCompare(b.label,'ko'));

  if(
    purposeResultSub351&&
    !visibleSubs.has(purposeResultSub351)
  ){
    purposeResultSub351='';
  }

  return {majors,subs};
}

function applyPurposeResultCategory351(rows){
  return rows.filter(row=>{
    if(
      purposeResultMajor351&&
      purposeCategoryKey351(row,'major')!==purposeResultMajor351
    )return false;

    if(
      purposeResultSub351&&
      purposeCategoryKey351(row,'sub')!==purposeResultSub351
    )return false;

    return true;
  });
}

function setPurposeResultCategory351(type,value){
  if(type==='major'){
    purposeResultMajor351=value||'';
    purposeResultSub351='';
  }else{
    purposeResultSub351=value||'';
  }
  renderPurchases();
}

function clearPurposeResultCategory351(type='all'){
  if(type==='major'||type==='all'){
    purposeResultMajor351='';
  }
  if(type==='sub'||type==='all'){
    purposeResultSub351='';
  }
  renderPurchases();
}

function purposeCategoryHeader351(baseRows){
  const data=purposeResultCategoryData351(baseRows);

  const majorOptions=[
    '<option value="">결과 대분류 전체</option>',
    ...data.majors.map(item=>`
      <option value="${esc(item.key)}"
        ${item.key===purposeResultMajor351?'selected':''}>
        ${esc(item.label)}
      </option>`)
  ].join('');

  const subOptions=[
    '<option value="">결과 소분류 전체</option>',
    ...data.subs.map(item=>`
      <option value="${esc(item.key)}"
        ${item.key===purposeResultSub351?'selected':''}>
        ${esc(item.label)}
      </option>`)
  ].join('');

  return `
    <span class="purpose-category-head-title-351">분류</span>
    <div class="purpose-category-head-filters-351">
      <select aria-label="현재 결과의 대분류 필터"
        onchange="setPurposeResultCategory351('major',this.value)">
        ${majorOptions}
      </select>
      <select aria-label="현재 결과의 소분류 필터"
        onchange="setPurposeResultCategory351('sub',this.value)">
        ${subOptions}
      </select>
    </div>
    <span class="purpose-category-filter-note-351">
      현재 검색 결과에 포함된 분류만 표시
    </span>`;
}

function purposeActiveCategoryFilters351(baseRows){
  const data=purposeResultCategoryData351(baseRows);
  const chips=[];

  if(purposeResultMajor351){
    const major=data.majors.find(
      item=>item.key===purposeResultMajor351
    );
    if(major){
      chips.push(`
        <span class="purpose-active-category-filter-351">
          대분류 · ${esc(major.label)}
          <button type="button"
            onclick="clearPurposeResultCategory351('major')"
            aria-label="대분류 결과 필터 해제">×</button>
        </span>`);
    }
  }

  if(purposeResultSub351){
    const sub=data.subs.find(
      item=>item.key===purposeResultSub351
    );
    if(sub){
      chips.push(`
        <span class="purpose-active-category-filter-351">
          소분류 · ${esc(sub.label)}
          <button type="button"
            onclick="clearPurposeResultCategory351('sub')"
            aria-label="소분류 결과 필터 해제">×</button>
        </span>`);
    }
  }

  return chips.length
    ?`<div class="purpose-result-filter-line-351">${chips.join('')}</div>`
    :'';
}

function purposeUsageTable351(rows,baseRows){
  if(!rows.length){
    return `
      ${purposeActiveCategoryFilters351(baseRows)}
      <div class="table-wrap purpose-table-350">
        <table>
          <thead><tr>
            <th>날짜</th>
            <th>목적자금</th>
            <th>결제수단</th>
            <th>사용내역</th>
            <th class="purpose-category-head-351">
              ${purposeCategoryHeader351(baseRows)}
            </th>
            <th>금액</th>
            <th>수령상태</th>
            <th>관리</th>
          </tr></thead>
        </table>
      </div>
      <div class="empty">조건에 맞는 목적자금 사용내역이 없습니다.</div>`;
  }

  return `
    ${purposeActiveCategoryFilters351(baseRows)}
    <div class="table-wrap purpose-table-350"><table>
      <thead><tr>
        <th>날짜</th>
        <th>목적자금</th>
        <th>결제수단</th>
        <th>사용내역</th>
        <th class="purpose-category-head-351">
          ${purposeCategoryHeader351(baseRows)}
        </th>
        <th>금액</th>
        <th>수령상태</th>
        <th>관리</th>
      </tr></thead>
      <tbody>${rows.map(row=>{
        const isCard=row.kind==='card';
        const editorKind=isCard?'purchase':'cashflow';
        const status=purposeStatusLabel350(row);
        const actions=isCard
          ?`<button type="button" class="small-btn"
               onclick="event.stopPropagation();editPurchase('${row.id}')">수정</button>
             <button type="button" class="small-btn danger"
               onclick="event.stopPropagation();deletePurchase('${row.id}')">삭제</button>`
          :`<button type="button" class="small-btn"
               onclick="event.stopPropagation();editCashflow('${row.id}')">수정</button>
             <button type="button" class="small-btn danger"
               onclick="event.stopPropagation();deleteCashflow('${row.id}')">삭제</button>`;

        return `<tr class="editable-row-277" tabindex="0" role="button"
          onclick='openDetailEditor277(${JSON.stringify(editorKind)},${JSON.stringify(row.id)})'
          onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click()}">
          <td data-label="날짜">${esc(row.date)}</td>
          <td data-label="목적자금"><b>${esc(row.purposeFundName)}</b></td>
          <td data-label="결제수단">
            <span class="badge ${isCard?'card':'transfer'}"
              style="border-left:4px solid ${row.sourceColor}">
              ${esc(row.sourceName)}
            </span>
          </td>
          <td data-label="사용내역">
            <b>${esc(row.title)}</b>
            ${row.memo?`<div class="spending-meta-275">${esc(row.memo)}</div>`:''}
          </td>
          <td data-label="분류">${esc(categoryDisplay(row.major,row.sub,row.majorId))}</td>
          <td data-label="금액" class="amount all-flow-negative-310">-${won(row.amount)}</td>
          <td data-label="수령상태" class="purpose-status-cell-350">
            <span class="purpose-status-badge-350 ${status.cls}">${status.label}</span>
            <div class="purpose-receipt-meta-350">${status.detail}</div>
          </td>
          <td data-label="관리">${actions}</td>
        </tr>`;
      }).join('')}</tbody>
    </table></div>`;
}

const renderPurchasesBefore351=renderPurchases;
renderPurchases=function(){
  syncAllFilters310();

  const source=
    document.getElementById('purchaseSourceFilter275')?.value||'';

  if(source!=='purpose'){
    renderPurchasesBefore351();
    return;
  }

  const result=purposePeriodRows350();
  const filteredRows=applyPurposeResultCategory351(result.rows);

  renderPurposeSummary350(result.range,filteredRows);

  const table=document.getElementById('purchaseTable');
  if(table){
    table.innerHTML=purposeUsageTable351(
      filteredRows,
      result.rows
    );
  }
};

// 상위 검색 조건을 바꾸면 결과표 내부 분류 필터는 새 결과 기준으로 초기화
[
  'purchaseMonthFilter',
  'purchasePurposeEndMonth350',
  'purchaseSourceFilter275',
  'purchasePurposeFundFilter350',
  'purchasePurposeReceiptFilter350',
  'purchaseCardFilter',
  'purchaseAccountFilter312',
  'purchaseMajorFilter',
  'purchaseSubFilter',
  'purchaseFlowTypeFilter310'
].forEach(id=>{
  document.getElementById(id)?.addEventListener('change',()=>{
    purposeResultMajor351='';
    purposeResultSub351='';
  },true);
});

document.getElementById('purchaseSearch')
  ?.addEventListener('input',()=>{
    purposeResultMajor351='';
    purposeResultSub351='';
  },true);

// 기존 탭 전환 체인을 유지하면서 요약 표시 상태만 기록
const switchTabBefore351=switchTab;
switchTab=function(id){
  switchTabBefore351(id);
  applyActiveTab351(id);
};

document.addEventListener('click',event=>{
  const tab=event.target.closest('[data-tab]');
  if(tab?.dataset.tab){
    requestAnimationFrame(
      ()=>applyActiveTab351(tab.dataset.tab)
    );
  }
});

document.addEventListener('DOMContentLoaded',()=>{
  applyActiveTab351();
});


applyActiveTab351();
;

