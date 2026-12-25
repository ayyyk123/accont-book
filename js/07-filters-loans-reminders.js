/*! 가계부 스크립트: 07-filters-loans-reminders — 고정 필터·조회월/일·통장 이체·한글 IME·대출내역·이체 알림·카드 대신 결제·예산 이체(v360~v368) */
/* ---- [33] v360-fixed-filter-script ---- */
// ===== 36차: All 고정 필터·기간조회·통장목록 이체 =====
const ALL_TYPES_360=['income','expense','deposit','withdrawal'];
const ALL_TYPE_LABELS_360={
  income:'소득',
  expense:'지출',
  deposit:'통장입금',
  withdrawal:'통장출금'
};
const allFixedFilterState360={
  types:new Set(ALL_TYPES_360),
  paymentKind:'',
  cardId:'',
  accountId:'',
  majorId:'',
  subId:'',
  purposeFund:'',
  receiptStatus:''
};
let currentFixedFilterKey360='';
let lastMainMonth360=
  document.getElementById('mainMonth')?.value||
  currentMonth();

function monthRange360(){
  const startInput=
    document.getElementById('purchaseMonthFilter');
  const endInput=
    document.getElementById('purchasePurposeEndMonth350');

  let start=
    startInput?.value||
    document.getElementById('mainMonth')?.value||
    currentMonth();
  let end=endInput?.value||start;

  if(start>end)[start,end]=[end,start];

  const months=[];
  let cursor=start;
  let guard=0;
  while(cursor<=end&&guard++<121){
    months.push(cursor);
    cursor=addMonths(cursor,1);
  }

  return {
    start,
    end,
    months,
    hasEnd:Boolean(endInput?.value)
  };
}

function allRangeRows360(){
  const range=monthRange360();
  return {
    range,
    rows:range.months
      .flatMap(month=>allMonthlyRows310(month))
      .sort((a,b)=>
        String(b.date||'').localeCompare(String(a.date||''))||
        String(b.id||'').localeCompare(String(a.id||''))
      )
  };
}

function rowPaymentKind360(row){
  return row.kind==='card'?'card':'account';
}

function purposeMatches360(row,value){
  if(!value)return true;
  if(value==='__purpose__')return Boolean(row.purposeFundId);
  return row.purposeFundId===value;
}

function receiptMatches360(row,value){
  if(!value)return true;
  if(value==='received'){
    return row.purposeReceiptStatus350==='received';
  }
  if(value==='unreceived'){
    return Boolean(row.purposeFundId)&&
      row.purposeReceiptStatus350!=='received';
  }
  return true;
}

function searchMatches360(row){
  const query=(
    document.getElementById('purchaseSearch')?.value||''
  ).trim().toLowerCase();
  if(!query)return true;

  const status=row.purposeFundId
    ?purposeStatusLabel350(row).label
    :'';
  return (
    `${row.title||''} ${row.sourceName||''} `+
    `${row.major||''} ${row.sub||''} ${row.memo||''} `+
    `${row.counterpartyName354||''} `+
    `${row.movementBreakdown354||''} `+
    `${row.purposeFundName||''} ${status} `+
    `${allRowTypeLabel355(row)}`
  ).toLowerCase().includes(query);
}

function applyFixedFilters360(rows,skipKey=''){
  return rows.filter(row=>{
    if(
      skipKey!=='types'&&
      !allFixedFilterState360.types.has(row.flowType)
    )return false;

    if(
      skipKey!=='paymentKind'&&
      allFixedFilterState360.paymentKind&&
      rowPaymentKind360(row)!==
        allFixedFilterState360.paymentKind
    )return false;

    if(
      skipKey!=='cardId'&&
      allFixedFilterState360.cardId&&
      (
        row.kind!=='card'||
        row.sourceId!==allFixedFilterState360.cardId
      )
    )return false;

    if(
      skipKey!=='accountId'&&
      allFixedFilterState360.accountId&&
      (
        row.kind==='card'||
        row.sourceId!==allFixedFilterState360.accountId
      )
    )return false;

    if(
      skipKey!=='majorId'&&
      allFixedFilterState360.majorId&&
      row.majorId!==allFixedFilterState360.majorId
    )return false;

    if(
      skipKey!=='subId'&&
      allFixedFilterState360.subId&&
      row.subId!==allFixedFilterState360.subId
    )return false;

    if(
      skipKey!=='purposeFund'&&
      !purposeMatches360(
        row,
        allFixedFilterState360.purposeFund
      )
    )return false;

    if(
      skipKey!=='receiptStatus'&&
      !receiptMatches360(
        row,
        allFixedFilterState360.receiptStatus
      )
    )return false;

    return searchMatches360(row);
  });
}

function valueForFixedFilter360(row,key){
  if(key==='types')return row.flowType;
  if(key==='paymentKind')return rowPaymentKind360(row);
  if(key==='cardId')return row.kind==='card'?row.sourceId:'';
  if(key==='accountId')return row.kind!=='card'?row.sourceId:'';
  if(key==='majorId')return row.majorId||'';
  if(key==='subId')return row.subId||'';
  if(key==='purposeFund'){
    return row.purposeFundId||'';
  }
  if(key==='receiptStatus'){
    if(!row.purposeFundId)return '';
    return row.purposeReceiptStatus350==='received'
      ?'received'
      :'unreceived';
  }
  return '';
}

function availableCount360(rows,key,value){
  return applyFixedFilters360(rows,key)
    .filter(row=>{
      if(key==='purposeFund'&&value==='__purpose__'){
        return Boolean(row.purposeFundId);
      }
      return valueForFixedFilter360(row,key)===value;
    })
    .length;
}

function currentFixedValue360(key){
  return key==='types'
    ?allFixedFilterState360.types
    :allFixedFilterState360[key];
}

function fixedCandidates360(key,rows){
  if(key==='types'){
    return ALL_TYPES_360.map(value=>({
      value,
      label:ALL_TYPE_LABELS_360[value]
    }));
  }

  if(key==='paymentKind'){
    return [
      {value:'',label:'카드+통장 전체'},
      {value:'card',label:'카드만'},
      {value:'account',label:'통장만'}
    ];
  }

  if(key==='cardId'){
    return [
      {value:'',label:'모든 카드'},
      ...(state.cards||[])
        .map(card=>({
          value:card.id,
          label:card.name
        }))
        .sort((a,b)=>a.label.localeCompare(b.label,'ko'))
    ];
  }

  if(key==='accountId'){
    return [
      {value:'',label:'모든 통장'},
      ...(state.accounts||[])
        .map(account=>({
          value:account.id,
          label:account.name
        }))
        .sort((a,b)=>a.label.localeCompare(b.label,'ko'))
    ];
  }

  const rawRows=rows||[];

  if(key==='majorId'){
    const map=new Map();
    rawRows.forEach(row=>{
      if(row.majorId){
        map.set(row.majorId,row.major||'미분류');
      }
    });
    return [
      {value:'',label:'모든 대분류'},
      ...[...map.entries()]
        .map(([value,label])=>({value,label}))
        .sort((a,b)=>a.label.localeCompare(b.label,'ko'))
    ];
  }

  if(key==='subId'){
    const map=new Map();
    rawRows.forEach(row=>{
      if(row.subId){
        map.set(row.subId,row.sub||'미분류');
      }
    });
    return [
      {value:'',label:'모든 소분류'},
      ...[...map.entries()]
        .map(([value,label])=>({value,label}))
        .sort((a,b)=>a.label.localeCompare(b.label,'ko'))
    ];
  }

  if(key==='purposeFund'){
    return [
      {value:'',label:'목적자금 필터 없음'},
      {value:'__purpose__',label:'목적자금 사용만'},
      ...purposeFundOptions350()
        .map(fund=>({
          value:fund.id,
          label:fund.name
        }))
    ];
  }

  if(key==='receiptStatus'){
    return [
      {value:'',label:'수령상태 전체'},
      {value:'unreceived',label:'미수령 있음'},
      {value:'received',label:'수령완료'}
    ];
  }

  return [];
}

function filterTitle360(key){
  return {
    types:'거래유형',
    paymentKind:'결제구분',
    cardId:'카드',
    accountId:'통장',
    majorId:'대분류',
    subId:'소분류',
    purposeFund:'목적자금',
    receiptStatus:'수령상태'
  }[key]||'필터';
}

function filterButtonLabel360(key){
  if(key==='types'){
    const selected=[...allFixedFilterState360.types];
    if(selected.length===ALL_TYPES_360.length){
      return '거래유형 전체';
    }
    return selected.map(
      value=>ALL_TYPE_LABELS_360[value]
    ).join('+')||'거래유형 선택';
  }

  const value=allFixedFilterState360[key];
  const fallback={
    paymentKind:'결제구분 전체',
    cardId:'모든 카드',
    accountId:'모든 통장',
    majorId:'모든 대분류',
    subId:'모든 소분류',
    purposeFund:'목적자금 전체',
    receiptStatus:'수령상태 전체'
  }[key];

  if(!value)return fallback;

  if(key==='paymentKind'){
    return value==='card'?'카드만':'통장만';
  }
  if(key==='cardId'){
    return state.cards.find(card=>card.id===value)?.name||
      fallback;
  }
  if(key==='accountId'){
    return state.accounts.find(account=>account.id===value)?.name||
      fallback;
  }
  if(key==='purposeFund'){
    if(value==='__purpose__')return '목적자금 사용만';
    return purposeFundOptions350()
      .find(fund=>fund.id===value)?.name||
      fallback;
  }
  if(key==='receiptStatus'){
    return value==='received'?'수령완료':'미수령 있음';
  }

  const rangeRows=allRangeRows360().rows;
  const row=rangeRows.find(
    item=>valueForFixedFilter360(item,key)===value
  );
  if(key==='majorId')return row?.major||fallback;
  if(key==='subId')return row?.sub||fallback;
  return fallback;
}

function updateFixedFilterButtons360(){
  document
    .querySelectorAll('[data-fixed-filter360]')
    .forEach(button=>{
      const key=button.dataset.fixedFilter360;
      const label=button.querySelector(
        '.all-fixed-filter-label-360'
      );
      if(label)label.textContent=filterButtonLabel360(key);

      const active=key==='types'
        ?allFixedFilterState360.types.size!==
          ALL_TYPES_360.length
        :Boolean(allFixedFilterState360[key]);

      button.classList.toggle('active-360',active);
    });
}

function validateFixedFilters360(rows){
  let changed=true;
  let guard=0;

  while(changed&&guard++<4){
    changed=false;

    [
      'paymentKind',
      'cardId',
      'accountId',
      'majorId',
      'subId',
      'purposeFund',
      'receiptStatus'
    ].forEach(key=>{
      const value=allFixedFilterState360[key];
      if(!value)return;

      const available=availableCount360(rows,key,value)>0;
      const purposeRequired=
        key==='receiptStatus'&&
        !allFixedFilterState360.purposeFund;

      if(!available||purposeRequired){
        allFixedFilterState360[key]='';
        changed=true;
      }
    });
  }
}

function optionDisabled360(key,value,count){
  if(value==='')return false;

  if(
    key==='receiptStatus'&&
    !allFixedFilterState360.purposeFund
  )return true;

  if(
    key==='cardId'&&
    !allFixedFilterState360.types.has('expense')
  )return true;

  if(
    (key==='majorId'||key==='subId')&&
    !(
      allFixedFilterState360.types.has('income')||
      allFixedFilterState360.types.has('expense')
    )
  )return true;

  return count===0;
}

function openFixedFilterMenu360(key,button){
  const menu=document.getElementById(
    'allFixedFilterMenu360'
  );
  const title=document.getElementById(
    'allFixedFilterMenuTitle360'
  );
  const optionsElement=document.getElementById(
    'allFixedFilterOptions360'
  );
  if(!menu||!optionsElement)return;

  currentFixedFilterKey360=key;
  if(title)title.textContent=filterTitle360(key);

  const rows=allRangeRows360().rows;
  const candidates=fixedCandidates360(key,rows);
  const multi=key==='types';
  const selected=currentFixedValue360(key);

  optionsElement.innerHTML=candidates.length
    ?candidates.map(option=>{
      const count=option.value===''
        ?applyFixedFilters360(rows,key).length
        :availableCount360(rows,key,option.value);
      const isSelected=multi
        ?selected.has(option.value)
        :selected===option.value;
      const disabled=optionDisabled360(
        key,
        option.value,
        count
      );
      return `
        <button type="button"
          class="all-fixed-filter-option-360${isSelected?' selected-360':''}"
          data-fixed-option360="${esc(option.value)}"
          ${disabled?'disabled':''}>
          <span class="all-fixed-filter-check-360">
            ${isSelected?'✓':''}
          </span>
          <span>${esc(option.label)}</span>
          <span class="all-fixed-filter-count-360">
            ${count}건
          </span>
        </button>`;
    }).join('')
    :'<div class="all-filter-empty-note-360">선택 가능한 항목이 없습니다.</div>';

  menu.hidden=false;

  if(window.innerWidth>720&&button){
    const rect=button.getBoundingClientRect();
    const width=290;
    const left=Math.min(
      window.innerWidth-width-8,
      Math.max(8,rect.left)
    );
    const top=Math.min(
      window.innerHeight-300,
      rect.bottom+6
    );
    menu.style.left=`${left}px`;
    menu.style.top=`${Math.max(8,top)}px`;
    menu.style.right='auto';
    menu.style.bottom='auto';
  }
}

function closeFixedFilterMenu360(){
  const menu=document.getElementById(
    'allFixedFilterMenu360'
  );
  if(menu)menu.hidden=true;
  currentFixedFilterKey360='';
}

function resetColumnFilters360(){
  if(typeof allColumnFilters355==='object'){
    Object.keys(allColumnFilters355).forEach(key=>{
      allColumnFilters355[key]='';
    });
  }
}

function applyFixedOption360(value){
  const key=currentFixedFilterKey360;
  if(!key)return;

  if(key==='types'){
    const selected=allFixedFilterState360.types;
    if(selected.has(value)){
      if(selected.size<=1)return;
      selected.delete(value);
    }else{
      selected.add(value);
    }
  }else{
    allFixedFilterState360[key]=value;

    if(key==='paymentKind'){
      if(value==='card'){
        allFixedFilterState360.accountId='';
      }
      if(value==='account'){
        allFixedFilterState360.cardId='';
      }
    }

    if(key==='cardId'&&value){
      allFixedFilterState360.paymentKind='card';
      allFixedFilterState360.accountId='';
    }

    if(key==='accountId'&&value){
      allFixedFilterState360.paymentKind='account';
      allFixedFilterState360.cardId='';
    }

    if(key==='majorId'){
      allFixedFilterState360.subId='';
    }

    if(key==='purposeFund'&&!value){
      allFixedFilterState360.receiptStatus='';
    }
  }

  const rows=allRangeRows360().rows;
  validateFixedFilters360(rows);
  resetColumnFilters360();
  updateFixedFilterButtons360();
  renderPurchases();
  renderPurchaseCalendar();

  if(key==='types'){
    const button=document.querySelector(
      `[data-fixed-filter360="${key}"]`
    );
    openFixedFilterMenu360(key,button);
  }else{
    closeFixedFilterMenu360();
  }
}

function clearCurrentFixedFilter360(){
  const key=currentFixedFilterKey360;
  if(!key)return;

  if(key==='types'){
    allFixedFilterState360.types=
      new Set(ALL_TYPES_360);
  }else{
    allFixedFilterState360[key]='';
    if(key==='purposeFund'){
      allFixedFilterState360.receiptStatus='';
    }
  }

  resetColumnFilters360();
  closeFixedFilterMenu360();
  updateFixedFilterButtons360();
  renderPurchases();
  renderPurchaseCalendar();
}

document.addEventListener('click',event=>{
  const filterButton=event.target.closest(
    '[data-fixed-filter360]'
  );
  if(filterButton){
    event.preventDefault();
    event.stopPropagation();
    openFixedFilterMenu360(
      filterButton.dataset.fixedFilter360,
      filterButton
    );
    return;
  }

  const option=event.target.closest(
    '[data-fixed-option360]'
  );
  if(option&&!option.disabled){
    event.preventDefault();
    event.stopPropagation();
    applyFixedOption360(
      option.dataset.fixedOption360||''
    );
    return;
  }

  if(event.target.closest('[data-close-fixed-filter360]')){
    closeFixedFilterMenu360();
    return;
  }

  if(event.target.closest('[data-clear-fixed-filter360]')){
    clearCurrentFixedFilter360();
    return;
  }

  const menu=document.getElementById(
    'allFixedFilterMenu360'
  );
  if(
    menu&&
    !menu.hidden&&
    !menu.contains(event.target)
  ){
    closeFixedFilterMenu360();
  }
},true);

document.addEventListener('keydown',event=>{
  if(event.key==='Escape'){
    closeFixedFilterMenu360();
  }
});

function addRangeChip360(range){
  const summary=document.getElementById(
    'purchaseListSummary275'
  );
  if(!summary)return;

  summary.insertAdjacentHTML(
    'afterbegin',
    `<span class="summary-chip-275 all-range-chip-360">`+
    `조회 ${range.start}`+
    `${range.hasEnd?' ~ '+range.end:''}`+
    `</span>`
  );
}

renderPurchases=function(){
  const result=allRangeRows360();
  validateFixedFilters360(result.rows);
  updateFixedFilterButtons360();

  const topFiltered=applyFixedFilters360(result.rows);

  allColumnFilterMode355='normal';
  allColumnFilterRows355=topFiltered;
  validateAllColumnFilters355(topFiltered);

  const filtered=applyAllColumnFilters355(topFiltered);

  const purposeSummary=document.getElementById(
    'purposeUsageSummary350'
  );
  const normalSummary=document.getElementById(
    'purchaseListSummary275'
  );
  const table=document.getElementById('purchaseTable');

  if(purposeSummary)purposeSummary.hidden=true;
  if(normalSummary)normalSummary.hidden=false;

  renderAllSummary310(filtered);
  addRangeChip360(result.range);

  if(table){
    table.innerHTML=filtered.length
      ?decorateNormalAllTable355(
        allTableHtml310(filtered)
      )
      :emptyNormalTable355();
  }
};

renderPurchaseCalendar=function(){
  const element=document.getElementById(
    'purchaseCalendar'
  );
  if(!element)return;

  const range=monthRange360();
  const month=range.start;
  const first=new Date(month+'-01T00:00:00');
  const start=(first.getDay()+6)%7;
  const days=daysInMonth(month);
  const map={};

  let rows=applyFixedFilters360(
    allMonthlyRows310(month)
  );

  if(allCalendarMode310!=='all'){
    rows=rows.filter(
      row=>row.flowType===allCalendarMode310
    );
  }

  rows.forEach(row=>{
    const day=Number((row.date||'').slice(8));
    map[day]=map[day]||{
      income:0,
      deposit:0,
      withdrawal:0,
      expense:0,
      incomeCount:0,
      depositCount:0,
      withdrawalCount:0,
      expenseCount:0
    };

    if(row.flowType==='income'){
      map[day].income+=Number(row.amount||0);
      map[day].incomeCount++;
    }else if(row.flowType==='deposit'){
      map[day].deposit+=Number(row.amount||0);
      map[day].depositCount++;
    }else if(row.flowType==='withdrawal'){
      map[day].withdrawal+=Number(row.amount||0);
      map[day].withdrawalCount++;
    }else{
      map[day].expense+=Number(row.amount||0);
      map[day].expenseCount++;
    }
  });

  const cells=Array.from(
    {length:start},
    ()=>'<div class="calendar-day empty-day"></div>'
  );

  for(let day=1;day<=days;day++){
    const value=map[day];
    const date=`${month}-${String(day).padStart(2,'0')}`;

    if(value){
      const net=
        value.income+
        value.deposit-
        value.withdrawal-
        value.expense;

      const incomeHtml=value.incomeCount
        ?`<div class="all-calendar-income-310">소득 +${won(value.income)} · ${value.incomeCount}건</div>`
        :'';
      const depositHtml=value.depositCount
        ?`<div class="all-calendar-income-310 all-flow-deposit-353">입금 +${won(value.deposit)} · ${value.depositCount}건</div>`
        :'';
      const withdrawalHtml=value.withdrawalCount
        ?`<div class="all-calendar-expense-310 all-flow-withdrawal-354">출금 -${won(value.withdrawal)} · ${value.withdrawalCount}건</div>`
        :'';
      const expenseHtml=value.expenseCount
        ?`<div class="all-calendar-expense-310">소비 ${value.expense<0?'+':value.expense>0?'-':''}${won(Math.abs(value.expense))} · ${value.expenseCount}건</div>`
        :'';

      const positiveCount=
        value.incomeCount+value.depositCount;
      const negativeCount=
        value.withdrawalCount+value.expenseCount;
      const netHtml=
        allCalendarMode310==='all'&&
        positiveCount>0&&
        negativeCount>0
          ?`<div class="all-calendar-net-310">증감 ${net>=0?'+':'-'}${won(Math.abs(net))}</div>`
          :'';

      cells.push(`
        <button type="button"
          class="calendar-day calendar-day-clickable-277"
          onclick='openAllDayDetail310(${JSON.stringify(date)})'>
          <div class="calendar-date">${day}</div>
          <div class="all-calendar-values-310">
            ${incomeHtml}${depositHtml}${withdrawalHtml}${expenseHtml}${netHtml}
          </div>
        </button>`);
    }else{
      cells.push(`
        <div class="calendar-day all-calendar-day-empty-310">
          <div class="calendar-date">${day}</div>
          <div class="calendar-count">내역 없음</div>
        </div>`);
    }
  }

  element.innerHTML=`
    <div class="calendar-grid">
      ${['월','화','수','목','금','토','일']
        .map(day=>`<div class="calendar-head">${day}</div>`)
        .join('')}
      ${cells.join('')}
    </div>`;

  const description=document.getElementById(
    'allCalendarDesc310'
  );
  if(description){
    description.textContent=
      `${month} 시작월 기준 달력입니다. `+
      `종료월은 위 거래목록 기간조회에만 적용됩니다.`;
  }
};

function initializeFixedFilters360(){
  const mainMonth=
    document.getElementById('mainMonth')?.value||
    currentMonth();
  const start=
    document.getElementById('purchaseMonthFilter');
  const end=
    document.getElementById('purchasePurposeEndMonth350');

  if(start&&!start.value)start.value=mainMonth;

  if(
    end&&
    !end.dataset.optionalInitialized360
  ){
    end.value='';
    end.dataset.optionalInitialized360='1';
  }

  const legacyValues={
    purchaseFlowTypeFilter310:'',
    purchaseSourceFilter275:'',
    purchaseCardFilter:'',
    purchaseAccountFilter312:'',
    purchaseMajorFilter:'',
    purchaseSubFilter:'',
    purchasePurposeFundFilter350:'',
    purchasePurposeReceiptFilter350:''
  };

  Object.entries(legacyValues).forEach(([id,value])=>{
    const element=document.getElementById(id);
    if(element)element.value=value;
  });

  updateFixedFilterButtons360();
}

document.getElementById('mainMonth')
  ?.addEventListener('change',event=>{
    const next=event.target.value||currentMonth();
    const start=
      document.getElementById('purchaseMonthFilter');

    if(
      start&&
      (
        !start.value||
        start.value===lastMainMonth360
      )
    ){
      start.value=next;
    }

    lastMainMonth360=next;
    resetColumnFilters360();
    renderPurchases();
    renderPurchaseCalendar();
  },true);

document.getElementById('purchaseMonthFilter')
  ?.addEventListener('change',()=>{
    resetColumnFilters360();
    renderPurchases();
    renderPurchaseCalendar();
  },true);

document.getElementById('purchasePurposeEndMonth350')
  ?.addEventListener('change',()=>{
    resetColumnFilters360();
    renderPurchases();
  },true);

document.getElementById('purchaseSearch')
  ?.addEventListener('input',()=>{
    resetColumnFilters360();
    renderPurchases();
    renderPurchaseCalendar();
  },true);

// ── 통장목록 통장이체 버튼 ──
function openTransferForAccount360(accountId){
  const account=accountById(accountId);
  if(!account)return;

  openCashflowModal('transfer');

  requestAnimationFrame(()=>{
    const source=document.getElementById(
      'cashflowAccount'
    );
    const target=document.getElementById(
      'cashflowTarget'
    );

    if(source)source.value=accountId;

    if(target&&target.value===accountId){
      const alternative=[...target.options]
        .find(option=>
          option.value&&option.value!==accountId
        );
      target.value=alternative?.value||'';
    }

    updateCashflowUI();

    const title=document.getElementById(
      'cashflowModalTitle'
    );
    if(title){
      title.textContent=`${account.name}에서 통장 이체`;
    }
  });
}

const accountCardHtmlBefore360=accountCardHtml;
accountCardHtml=function(account,manage=false){
  const html=accountCardHtmlBefore360(
    account,
    manage
  );
  if(!manage)return html;

  const wrapper=document.createElement('div');
  wrapper.innerHTML=html;

  const group=wrapper.querySelector(
    '.account-quick-group-355'
  );
  if(
    group&&
    !group.querySelector('[data-account-transfer360]')
  ){
    const button=document.createElement('button');
    button.type='button';
    button.className='small-btn';
    button.dataset.accountTransfer360=account.id;
    button.textContent='이체';
    button.onclick=event=>{
      event.stopPropagation();
      openTransferForAccount360(account.id);
    };
    group.appendChild(button);
  }

  return wrapper.innerHTML;
};

const renderAllBefore360=renderAll;
renderAll=function(){
  initializeFixedFilters360();
  renderAllBefore360();
  initializeFixedFilters360();
  renderPurchases();
  renderPurchaseCalendar();
};

initializeFixedFilters360();
renderAll();
;

/* ---- [34] v361-month-day-script ---- */
// ===== 36.1차: 월 선택 후 선택적으로 일 선택 =====
const MONTH_DAY_STORAGE_361='mapa-month-day-selection-361';
const MONTH_DAY_FIELDS_361=[
  'mainMonth',
  'purchaseMonthFilter',
  'purchasePurposeEndMonth350',
  'billingStartMonth340',
  'billingEndMonth340',
  'ledgerMonthFilter',
  'recurringCalendarMonth313',
  'statsMonth'
];

let monthDayState361={};
let activeMonthDayInput361='';

try{
  monthDayState361=JSON.parse(
    localStorage.getItem(MONTH_DAY_STORAGE_361)||'{}'
  )||{};
}catch(_){
  monthDayState361={};
}

function saveMonthDayState361(){
  try{
    localStorage.setItem(
      MONTH_DAY_STORAGE_361,
      JSON.stringify(monthDayState361)
    );
  }catch(_){}
}

function validMonthDay361(inputId){
  const input=document.getElementById(inputId);
  const month=input?.value||'';
  const saved=monthDayState361[inputId]||{};
  if(!month||saved.month!==month)return 0;

  const max=daysInMonth(month);
  const day=Number(saved.day||0);
  return day>=1&&day<=max?day:0;
}

function setMonthDay361(inputId,day){
  const input=document.getElementById(inputId);
  if(!input?.value)return;

  const max=daysInMonth(input.value);
  monthDayState361[inputId]={
    month:input.value,
    day:Math.min(max,Math.max(0,Number(day||0)))
  };
  saveMonthDayState361();
  updateMonthDayButton361(inputId);
}

function clearMonthDayWhenMonthChanges361(inputId){
  const input=document.getElementById(inputId);
  if(!input)return;

  const saved=monthDayState361[inputId];
  if(saved&&saved.month!==input.value){
    monthDayState361[inputId]={
      month:input.value||'',
      day:0
    };
    saveMonthDayState361();
  }
  updateMonthDayButton361(inputId);
}

function monthDayButton361(inputId){
  return document.querySelector(
    `[data-month-day-target361="${CSS.escape(inputId)}"]`
  );
}

function updateMonthDayButton361(inputId){
  const input=document.getElementById(inputId);
  const button=monthDayButton361(inputId);
  if(!input||!button)return;

  const day=validMonthDay361(inputId);
  button.disabled=!input.value;
  button.textContent=day?`${day}일`:'일 선택';
  button.classList.toggle('selected-361',Boolean(day));
  button.setAttribute(
    'aria-label',
    day
      ?`${input.value} ${day}일 변경`
      :`${input.value||'월'}의 일 선택`
  );
}

function installMonthDayControl361(inputId){
  const input=document.getElementById(inputId);
  if(!input||input.dataset.monthDayReady361==='1')return;

  input.dataset.monthDayReady361='1';

  const button=document.createElement('button');
  button.type='button';
  button.className='month-day-button-361';
  button.dataset.monthDayTarget361=inputId;
  button.textContent='일 선택';

  if(inputId==='mainMonth'){
    const parent=input.closest('.month-picker-276');
    if(parent){
      parent.classList.add('month-day-ready-361');
      input.insertAdjacentElement('afterend',button);
    }
  }else{
    const wrapper=document.createElement('div');
    wrapper.className='month-day-control-361';
    input.parentNode.insertBefore(wrapper,input);
    wrapper.appendChild(input);
    wrapper.appendChild(button);
  }

  input.addEventListener('change',()=>{
    monthDayState361[inputId]={
      month:input.value||'',
      day:0
    };
    saveMonthDayState361();
    updateMonthDayButton361(inputId);
    requestAnimationFrame(
      ()=>refreshMonthDayView361(inputId)
    );
  });

  updateMonthDayButton361(inputId);
}

function installAllMonthDayControls361(){
  MONTH_DAY_FIELDS_361.forEach(inputId=>{
    installMonthDayControl361(inputId);
    clearMonthDayWhenMonthChanges361(inputId);
  });
}

function monthDate361(inputId,boundary='start'){
  const input=document.getElementById(inputId);
  const month=input?.value||'';
  if(!month)return '';

  const selected=validMonthDay361(inputId);
  const day=selected||
    (
      boundary==='end'
        ?daysInMonth(month)
        :1
    );

  return `${month}-${String(day).padStart(2,'0')}`;
}

function selectedExactDate361(inputId){
  const input=document.getElementById(inputId);
  const day=validMonthDay361(inputId);
  if(!input?.value||!day)return '';
  return `${input.value}-${String(day).padStart(2,'0')}`;
}

function formatDateRange361(startDate,endDate){
  return startDate===endDate
    ?startDate
    :`${startDate} ~ ${endDate}`;
}

function openMonthDayMenu361(inputId,button){
  const input=document.getElementById(inputId);
  const menu=document.getElementById('monthDayMenu361');
  const title=document.getElementById('monthDayMenuTitle361');
  const grid=document.getElementById('monthDayGrid361');
  const whole=menu?.querySelector(
    '[data-month-day-value361="0"]'
  );

  if(!input?.value||!menu||!grid)return;

  activeMonthDayInput361=inputId;
  const [year,month]=input.value.split('-');
  const selected=validMonthDay361(inputId);
  const max=daysInMonth(input.value);

  if(title){
    title.textContent=
      `${Number(year)}년 ${Number(month)}월 · 일 선택`;
  }

  if(whole){
    whole.classList.toggle(
      'selected-361',
      selected===0
    );
  }

  const firstWeekday439=new Date(
    Date.UTC(Number(year),Number(month)-1,1)
  ).getUTCDay();
  const blanks439=Array.from(
    {length:firstWeekday439},
    ()=>'<span class="month-day-blank-439" aria-hidden="true"></span>'
  );
  const days439=Array.from(
    {length:max},
    (_,index)=>{
      const day=index+1;
      return `
        <button type="button"
          class="month-day-option-361${day===selected?' selected-361':''}"
          data-month-day-value361="${day}">
          ${day}
        </button>`;
    }
  );
  grid.innerHTML=[...blanks439,...days439].join('');

  menu.hidden=false;

  if(window.innerWidth>720&&button){
    const rect=button.getBoundingClientRect();
    const width=286;
    const left=Math.min(
      window.innerWidth-width-8,
      Math.max(8,rect.left)
    );
    const top=Math.min(
      window.innerHeight-370,
      rect.bottom+6
    );

    menu.style.left=`${left}px`;
    menu.style.top=`${Math.max(8,top)}px`;
    menu.style.right='auto';
    menu.style.bottom='auto';
  }
}

function closeMonthDayMenu361(){
  const menu=document.getElementById('monthDayMenu361');
  if(menu)menu.hidden=true;
  activeMonthDayInput361='';
}

function refreshMonthDayView361(inputId){
  if(
    inputId==='purchaseMonthFilter'||
    inputId==='purchasePurposeEndMonth350'
  ){
    resetColumnFilters360();
    renderPurchases();
    renderPurchaseCalendar();
    return;
  }

  if(
    inputId==='billingStartMonth340'||
    inputId==='billingEndMonth340'
  ){
    renderPayments();
    return;
  }

  if(inputId==='ledgerMonthFilter'){
    renderAccounts();
    return;
  }

  if(inputId==='recurringCalendarMonth313'){
    const exact=selectedExactDate361(inputId);
    if(exact)recurringCalendarSelectedDate300=exact;
    renderRecurringCalendar300();
    return;
  }

  if(inputId==='statsMonth'){
    renderStatistics();
    return;
  }

  if(inputId==='mainMonth'){
    renderTop();
    renderBudget();
    renderRecurringMonthSummary27?.();
  }
}

document.addEventListener('click',event=>{
  const button=event.target.closest(
    '[data-month-day-target361]'
  );
  if(button){
    event.preventDefault();
    event.stopPropagation();
    openMonthDayMenu361(
      button.dataset.monthDayTarget361,
      button
    );
    return;
  }

  const option=event.target.closest(
    '[data-month-day-value361]'
  );
  if(option&&activeMonthDayInput361){
    event.preventDefault();
    event.stopPropagation();

    const inputId=activeMonthDayInput361;
    const day=Number(
      option.dataset.monthDayValue361||0
    );

    setMonthDay361(inputId,day);
    closeMonthDayMenu361();
    refreshMonthDayView361(inputId);
    return;
  }

  if(event.target.closest('[data-close-month-day361]')){
    closeMonthDayMenu361();
    return;
  }

  const menu=document.getElementById('monthDayMenu361');
  if(
    menu&&
    !menu.hidden&&
    !menu.contains(event.target)
  ){
    closeMonthDayMenu361();
  }
},true);

document.addEventListener('keydown',event=>{
  if(event.key==='Escape')closeMonthDayMenu361();
});

// ── All 탭 시작일·종료일 정밀 조회 ──
monthRange360=function(){
  const startInput=
    document.getElementById('purchaseMonthFilter');
  const endInput=
    document.getElementById(
      'purchasePurposeEndMonth350'
    );

  let startMonth=
    startInput?.value||
    document.getElementById('mainMonth')?.value||
    currentMonth();
  let endMonth=endInput?.value||startMonth;

  let startDate=monthDate361(
    'purchaseMonthFilter',
    'start'
  )||`${startMonth}-01`;

  let endDate='';
  if(endInput?.value){
    endDate=monthDate361(
      'purchasePurposeEndMonth350',
      'end'
    );
  }else{
    const exactStart=selectedExactDate361(
      'purchaseMonthFilter'
    );
    endDate=exactStart||
      `${startMonth}-${String(daysInMonth(startMonth)).padStart(2,'0')}`;
  }

  if(startDate>endDate){
    [startDate,endDate]=[endDate,startDate];
  }

  startMonth=startDate.slice(0,7);
  endMonth=endDate.slice(0,7);

  const months=[];
  let cursor=startMonth;
  let guard=0;
  while(cursor<=endMonth&&guard++<121){
    months.push(cursor);
    cursor=addMonths(cursor,1);
  }

  return {
    start:startMonth,
    end:endMonth,
    startDate,
    endDate,
    months,
    hasEnd:Boolean(endInput?.value),
    hasDay:Boolean(
      validMonthDay361('purchaseMonthFilter')||
      validMonthDay361('purchasePurposeEndMonth350')
    )
  };
};

allRangeRows360=function(){
  const range=monthRange360();
  return {
    range,
    rows:range.months
      .flatMap(month=>allMonthlyRows310(month))
      .filter(row=>
        (row.date||'')>=range.startDate&&
        (row.date||'')<=range.endDate
      )
      .sort((a,b)=>
        String(b.date||'').localeCompare(
          String(a.date||'')
        )||
        String(b.id||'').localeCompare(
          String(a.id||'')
        )
      )
  };
};

const applyFixedFiltersBefore361=
  applyFixedFilters360;

applyFixedFilters360=function(rows,skipKey=''){
  const range=monthRange360();
  return applyFixedFiltersBefore361(
    rows,
    skipKey
  ).filter(row=>
    !row.date||
    (
      row.date>=range.startDate&&
      row.date<=range.endDate
    )
  );
};

addRangeChip360=function(range){
  const summary=document.getElementById(
    'purchaseListSummary275'
  );
  if(!summary)return;

  summary.insertAdjacentHTML(
    'afterbegin',
    `<span class="summary-chip-275 all-range-chip-360">`+
    `조회 ${esc(formatDateRange361(
      range.startDate,
      range.endDate
    ))}`+
    `</span>`
  );
};

const renderPurchaseCalendarBefore361=
  renderPurchaseCalendar;

renderPurchaseCalendar=function(){
  renderPurchaseCalendarBefore361();

  const range=monthRange360();
  const description=document.getElementById(
    'allCalendarDesc310'
  );

  if(description){
    description.textContent=
      `달력은 ${range.start}을 표시하며, `+
      `거래목록 조회기간은 `+
      `${formatDateRange361(
        range.startDate,
        range.endDate
      )}입니다.`;
  }
};

// ── 카드값: 카드 결제일 기준 일자 범위 적용 ──
const normalizedPaymentRangeBefore361=
  normalizedPaymentRange340;

normalizedPaymentRange340=function(
  {notify=false}={}
){
  const base=normalizedPaymentRangeBefore361(
    {notify}
  );
  if(!base)return null;

  let startDate=monthDate361(
    'billingStartMonth340',
    'start'
  )||`${base.start}-01`;

  let endDate=monthDate361(
    'billingEndMonth340',
    'end'
  )||
    `${base.end}-${String(daysInMonth(base.end)).padStart(2,'0')}`;

  if(startDate>endDate){
    if(notify){
      alert('시작일은 종료일보다 늦을 수 없습니다.');
      return null;
    }
    [startDate,endDate]=[endDate,startDate];
  }

  return {
    ...base,
    startDate,
    endDate
  };
};

function schedulePaymentDate361(schedule){
  const month=schedule.billingMonth;
  const day=clampDay(
    month,
    cardPaymentDayForMonth4806(schedule.card,month)
  );
  return cardPaymentDateForMonth4806(schedule.card,month);
}

const paymentRangeSummaryBefore361=
  paymentRangeSummaryHtml340;

paymentRangeSummaryHtml340=function(range,groups){
  const total=groups.reduce(
    (sum,group)=>sum+group.total,
    0
  );
  const unpaid=groups.reduce(
    (sum,group)=>sum+group.unpaid,
    0
  );
  const monthCount=range.months.length;

  return `
    <div class="payment-range-summary-item-340">
      <span>조회 기간</span>
      <b>${formatDateRange361(
        range.startDate,
        range.endDate
      )}</b>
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
};

const renderPaymentsBefore361=renderPayments;

renderPayments=function(){
  const range=normalizedPaymentRange340();
  if(!range)return;

  const originalAllSchedules=allSchedules;

  allSchedules=function(){
    return originalAllSchedules().filter(schedule=>{
      const date=schedulePaymentDate361(schedule);
      return date>=range.startDate&&date<=range.endDate;
    });
  };

  try{
    renderPaymentsBefore361();
  }finally{
    allSchedules=originalAllSchedules;
  }

  document
    .querySelectorAll('.payment-card-meta-340')
    .forEach(element=>{
      element.innerHTML=element.innerHTML.replace(
        /^\d{4}-\d{2}\s*~\s*\d{4}-\d{2}/,
        formatDateRange361(
          range.startDate,
          range.endDate
        )
      );
    });
};

const setCurrentPaymentMonthBefore361=
  setCurrentPaymentMonth340;

setCurrentPaymentMonth340=function(){
  setCurrentPaymentMonthBefore361();
  setMonthDay361('billingStartMonth340',0);
  setMonthDay361('billingEndMonth340',0);
  renderPayments();
};

// ── 통장내역: 일이 선택되면 해당 날짜만 ──
const renderAccountsBefore361=renderAccounts;

renderAccounts=function(){
  renderAccountsBefore361();

  const date=selectedExactDate361(
    'ledgerMonthFilter'
  );
  const summaryItems=[
    ['accountIncome','월 소득'],
    ['accountExpense','월 직접 지출'],
    ['accountCardOut','월 카드값 출금'],
    ['accountNet','월 실제 순증감']
  ];

  if(!date){
    summaryItems.forEach(([id,label])=>{
      const span=document
        .getElementById(id)
        ?.parentElement
        ?.querySelector('span');
      if(span)span.textContent=label;
    });
    return;
  }

  const month=date.slice(0,7);
  const accountId=
    document.getElementById('ledgerAccountFilter')
      ?.value||
    '';
  const rows=accountLedger(month,accountId)
    .filter(row=>row.date===date);

  const income=rows
    .filter(row=>row.type==='income')
    .reduce(
      (sum,row)=>sum+Math.max(0,Number(row.amount||0)),
      0
    );
  const expense=rows
    .filter(row=>row.type==='expense')
    .reduce(
      (sum,row)=>sum+Math.abs(Number(row.amount||0)),
      0
    );
  const cardOut=rows
    .filter(row=>
      row.type==='card'||
      row.type==='cardpay'
    )
    .reduce(
      (sum,row)=>sum+Math.abs(Number(row.amount||0)),
      0
    );
  const net=rows.reduce(
    (sum,row)=>sum+Number(row.amount||0),
    0
  );

  const set=(id,value,label)=>{
    const element=document.getElementById(id);
    if(element){
      element.textContent=
        `${value<0?'-':''}${won(Math.abs(value))}`;
    }
    const span=element?.parentElement?.querySelector('span');
    if(span)span.textContent=label;
  };

  set('accountIncome',income,'선택일 소득');
  set('accountExpense',expense,'선택일 직접 지출');
  set('accountCardOut',cardOut,'선택일 카드값 출금');
  set('accountNet',net,'선택일 실제 순증감');

  const ledger=document.getElementById('ledgerTable');
  if(!ledger)return;

  const typeLabel={
    income:'소득',
    expense:'직접 지출',
    transfer:'이체',
    card:'카드값',
    cardpay:'카드값',
    deposit:'통장입금',
    withdrawal:'통장출금'
  };

  ledger.innerHTML=rows.length
    ?`<div class="table-wrap"><table>
      <thead><tr>
        <th>날짜</th><th>구분</th><th>항목</th>
        <th>분류</th><th>통장</th><th>증감</th><th>관리</th>
      </tr></thead>
      <tbody>${rows.map(row=>`
        <tr>
          <td data-label="날짜">${esc(row.date)}</td>
          <td data-label="구분">
            <span class="badge ${
              row.type==='income'||row.type==='deposit'
                ?'income'
                :row.type==='transfer'
                  ?'transfer'
                  :row.type==='card'||row.type==='cardpay'
                    ?'card'
                    :'expense'
            }">
              ${typeLabel[row.type]||row.type}
            </span>
          </td>
          <td data-label="항목">
            <b>${esc(row.title)}</b>
            ${row.recurring
              ?'<div class="generated-note">매월 자동반영</div>'
              :''
            }
          </td>
          <td data-label="분류">${esc(row.category||'')}</td>
          <td data-label="통장">${esc(row.account||'')}</td>
          <td data-label="증감"
            class="amount ${Number(row.amount||0)>=0?'positive':'negative'}">
            ${Number(row.amount||0)>=0?'+':'-'}${won(Math.abs(Number(row.amount||0)))}
          </td>
          <td data-label="관리">
            ${row.editable
              ?`<button type="button" class="small-btn"
                  onclick="editCashflow('${row.id}')">수정</button>
                <button type="button" class="small-btn danger"
                  onclick="deleteCashflow('${row.id}')">삭제</button>`
              :'-'
            }
          </td>
        </tr>`
      ).join('')}</tbody>
    </table></div>`
    :`<div class="empty">${date}의 통장내역이 없습니다.</div>`;
};

// ── 고정항목 달력: 선택한 일을 바로 선택 ──
const renderRecurringCalendarBefore361=
  renderRecurringCalendar300;

renderRecurringCalendar300=function(){
  const exact=selectedExactDate361(
    'recurringCalendarMonth313'
  );

  if(
    recurringCalendarMode312==='month'&&
    exact
  ){
    recurringCalendarSelectedDate300=exact;
  }

  renderRecurringCalendarBefore361();
};

// ── 통계: 월별 모드에서 일이 선택되면 해당 하루 ──
const getStatsRangeBefore361=getStatsRange;

getStatsRange=function(){
  const mode=
    document.getElementById('statsPeriodMode')
      ?.value||
    'month';

  if(mode==='month'){
    const exact=selectedExactDate361('statsMonth');
    if(exact){
      return {
        start:exact,
        end:exact,
        label:exact
      };
    }
  }

  return getStatsRangeBefore361();
};

// ── 상단 조회월: 일이 선택되면 해당 날짜까지 누적 ──
function mainDateMetrics361(){
  const month=
    document.getElementById('mainMonth')?.value||
    currentMonth();
  const exact=selectedExactDate361('mainMonth');
  if(!exact)return null;

  const day=Number(exact.slice(8));
  const rows=allMonthlyRows310(month)
    .filter(row=>(row.date||'')<=exact);

  const income=rows
    .filter(row=>row.flowType==='income')
    .reduce(
      (sum,row)=>sum+Number(row.amount||0),
      0
    );
  const expenseRows=rows.filter(
    row=>row.flowType==='expense'
  );
  const consumption=expenseRows.reduce(
    (sum,row)=>sum+Number(row.amount||0),
    0
  );
  const personalSpent=expenseRows
    .filter(row=>
      (row.raw?.budgetSource||'personal')==='personal'
    )
    .reduce(
      (sum,row)=>sum+Number(row.amount||0),
      0
    );
  const purposeSpentTotal=expenseRows
    .filter(row=>
      (row.raw?.budgetSource||'personal')!=='personal'
    )
    .reduce(
      (sum,row)=>sum+Number(row.amount||0),
      0
    );

  const savingsRows=
    typeof savingsRowsForMonth==='function'
      ?savingsRowsForMonth(month)
          .filter(row=>(row.date||'')<=exact)
      :[];

  const savingsCompleted=savingsRows.reduce(
    (sum,row)=>sum+Number(row.amount||0),
    0
  );

  const savingsPlanned=(state.recurringItems||[])
    .filter(item=>
      item.type==='savings'&&
      item.active!==false&&
      (!item.startMonth||item.startMonth<=month)&&
      (!item.endMonth||item.endMonth>=month)&&
      clampDay(month,item.day||1)<=day
    )
    .reduce(
      (sum,item)=>sum+Number(item.amount||0),
      0
    );

  const cardDue=allSchedules()
    .filter(schedule=>
      schedule.billingMonth===month&&
      schedulePaymentDate361(schedule)<=exact
    )
    .reduce(
      (sum,schedule)=>sum+Number(schedule.amount||0),
      0
    );

  const hasBudget=Object.prototype.hasOwnProperty.call(
    state.monthlyBudgets||{},
    month
  );
  const budgetBase=hasBudget
    ?Number(state.monthlyBudgets[month]||0)
    :income;

  const purposeDetails=(state.purposeFunds||[])
    .filter(fund=>
      !fund.startMonth||
      fund.startMonth<=month
    )
    .map(fund=>{
      const fullUsed=purposeSpent(fund.id,month);
      const used=expenseRows
        .filter(row=>
          row.raw?.budgetSource===fund.id
        )
        .reduce(
          (sum,row)=>sum+Number(row.amount||0),
          0
        );

      return {
        ...fund,
        used,
        available:
          purposeAvailable(fund.id,month)+
          (fullUsed-used)
      };
    });

  return {
    month,
    exact,
    income,
    consumption,
    personalSpent,
    purposeSpentTotal,
    savingsPlanned,
    savingsCompleted,
    cardDue,
    hasBudget,
    budgetBase,
    remainingBudget:
      budgetBase-
      personalSpent-
      savingsPlanned,
    purposeAvailableTotal:purposeDetails.reduce(
      (sum,item)=>sum+Number(item.available||0),
      0
    ),
    purposeDetails
  };
}

const renderTopBefore361=renderTop;

renderTop=function(){
  const metrics=mainDateMetrics361();
  if(!metrics){
    renderTopBefore361();
    return;
  }

  const {
    month,
    exact,
    income,
    consumption,
    personalSpent,
    purposeSpentTotal,
    savingsPlanned,
    savingsCompleted,
    cardDue,
    hasBudget,
    budgetBase,
    remainingBudget,
    purposeAvailableTotal
  }=metrics;

  const label=
    `${Number(month.slice(5,7))}월 ${Number(exact.slice(8))}일까지`;

  document.getElementById('statBudgetLabel').textContent=
    `${label} 남은 예산`;
  document.getElementById('statIncomeLabel').textContent=
    `${label} 소득`;
  document.getElementById('statConsumptionLabel').textContent=
    `${label} 소비`;
  document.getElementById('statSavingsLabel').textContent=
    `${label} 저축`;
  document.getElementById('statCardDueLabel').textContent=
    `${label} 카드 결제예정`;

  document.getElementById('statBudget').textContent=
    signedWon273(remainingBudget);

  document
    .getElementById('budgetStat')
    ?.classList
    .toggle(
      'negative-budget',
      remainingBudget<0
    );

  document.getElementById('statBudgetSub').innerHTML=`
    <div class="budget-balance-split">
      <div class="budget-balance-chip">
        <span>내 예산 남음</span>
        <b class="${remainingBudget<0?'negative':''}">
          ${signedWon273(remainingBudget)}
        </b>
      </div>
      <div class="budget-balance-chip">
        <span>목적자금(장부)</span>
        <b class="${purposeAvailableTotal<0?'negative':''}">
          ${signedWon273(purposeAvailableTotal)}
        </b>
      </div>
    </div>
    <div class="budget-balance-note">
      예산 기준 ${won(budgetBase)} ·
      ${Number(exact.slice(8))}일까지 생활비 ${won(personalSpent)} ·
      저축 예정 ${won(savingsPlanned)} ·
      목적자금 사용 ${won(purposeSpentTotal)}
      <button type="button" class="mini-link"
        onclick="setMonthlyBudget()">
        ${hasBudget?'기준 수정':'기준 설정'}
      </button>
    </div>`;

  document.getElementById('statIncome').textContent=
    won(income);
  document.getElementById('statConsumption').textContent=
    won(consumption);
  document.getElementById('statSavings').textContent=
    won(savingsCompleted);
  document.getElementById('statCardDue').textContent=
    won(cardDue);

  const savingsSub=document.querySelector(
    '#savingsStat .sub'
  );
  if(savingsSub){
    savingsSub.textContent=
      `완료 ${won(savingsCompleted)} · 예정 ${won(savingsPlanned)}`;
  }

  bindSummaryClicks();
};

const renderBudgetBefore361=renderBudget;

renderBudget=function(){
  renderBudgetBefore361();

  const metrics=mainDateMetrics361();
  if(!metrics)return;

  const set=(id,value)=>{
    const element=document.getElementById(id);
    if(element)element.textContent=won(value);
  };

  set('budgetPersonalBase',metrics.budgetBase);
  set('budgetPersonalSpent',metrics.personalSpent);
  set('budgetSavingsPlanned',metrics.savingsPlanned);
  set('budgetSavingsCompleted',metrics.savingsCompleted);
  set('budgetPurposeSpent',metrics.purposeSpentTotal);

  const remaining=document.getElementById(
    'budgetPersonalRemaining'
  );
  if(remaining){
    remaining.textContent=
      signedWon273(metrics.remainingBudget);
    remaining.classList.toggle(
      'negative',
      metrics.remainingBudget<0
    );
  }

  const list=document.getElementById(
    'purposeFundList'
  );
  if(list){
    list.innerHTML=metrics.purposeDetails.length
      ?metrics.purposeDetails.map(fund=>`
        <div class="two-line-row">
          <div class="row-top">
            <span>
              ${esc(fund.name||'목적자금')}
              <span class="badge ${fund.active!==false?'income':'fixed'}">
                ${fund.active!==false?'사용 중':'일시정지'}
              </span>
            </span>
            <span>
              ${fund.available<0?'-':''}${won(Math.abs(fund.available))}
            </span>
          </div>
          <div class="row-sub">
            <span>
              매월 ${won(fund.monthlyAmount)} ·
              ${metrics.exact}까지 사용 ${won(fund.used)} ·
              ${fund.carryover==='carry'?'잔액 이월':'매월 초기화'}
            </span>
            <span>
              <button class="small-btn"
                onclick="editPurposeFund('${fund.id}')">수정</button>
              <button class="small-btn danger"
                onclick="deletePurposeFund('${fund.id}')">삭제</button>
            </span>
          </div>
        </div>`
      ).join('')
      :'<div class="empty">등록된 목적자금이 없습니다.</div>';
  }
};

// 월별 통계 UI가 바뀔 때 일 버튼 표시상태도 동기화
const updateStatsPeriodUIBefore361=
  updateStatsPeriodUI;

updateStatsPeriodUI=function(){
  updateStatsPeriodUIBefore361();
  installAllMonthDayControls361();

  const wrapper=document
    .getElementById('statsMonth')
    ?.closest('.month-day-control-361');

  if(wrapper){
    wrapper.style.display=
      document.getElementById('statsPeriodMode')?.value==='month'
        ?'grid'
        :'none';
  }
};

const setRecurringCalendarModeBefore361=
  setRecurringCalendarMode312;

setRecurringCalendarMode312=function(mode){
  setRecurringCalendarModeBefore361(mode);
  installAllMonthDayControls361();
};

// 마지막 설치와 동기화
const renderAllBefore361=renderAll;

renderAll=function(){
  installAllMonthDayControls361();
  renderAllBefore361();
  installAllMonthDayControls361();
  MONTH_DAY_FIELDS_361.forEach(
    clearMonthDayWhenMonthChanges361
  );
};

installAllMonthDayControls361();
renderAll();
;

/* ---- [35] v362-account-transfer-fix-script ---- */
// ===== 36.2차: 통장목록 이체 버튼 실제 클릭 수정 =====

// 36차에서는 button.onclick 프로퍼티가 HTML 문자열 변환 과정에서 사라졌다.
// 문서 이벤트 위임으로 현재 버튼과 이후 다시 생성되는 버튼을 모두 처리한다.
function handleAccountTransferClick362(event){
  const button=event.target.closest(
    'button[data-account-transfer360]'
  );
  if(!button)return;

  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();

  const accountId=
    button.getAttribute('data-account-transfer360')||'';

  if(!accountId)return;

  openTransferForAccount360(accountId);
}

document.addEventListener(
  'click',
  handleAccountTransferClick362,
  true
);

// 새로 그려지는 통장 카드에는 실제 onclick 속성도 넣어 이중 보호한다.
const accountCardHtmlBefore362=accountCardHtml;

accountCardHtml=function(account,manage=false){
  const html=accountCardHtmlBefore362(
    account,
    manage
  );

  if(!manage)return html;

  const wrapper=document.createElement('div');
  wrapper.innerHTML=html;

  const button=wrapper.querySelector(
    'button[data-account-transfer360]'
  );

  if(button){
    button.type='button';
    button.setAttribute(
      'aria-label',
      `${account.name}에서 통장 이체`
    );
    button.setAttribute(
      'onclick',
      `event.preventDefault();event.stopPropagation();openTransferForAccount360(${JSON.stringify(account.id)})`
    );
  }

  return wrapper.innerHTML;
};
;

/* ---- [36] v363-korean-ime-script ---- */
// ===== 36.3차: 현금계좌·통장이체 항목/메모 한글 조합 입력 수정 =====
function prepareCashflowKoreanInputs363({resetEditState=false}={}){
  const fields=[
    document.getElementById('cashflowDescription'),
    document.getElementById('cashflowMemo')
  ].filter(Boolean);

  fields.forEach(field=>{
    field.setAttribute('inputmode','text');
    field.setAttribute('lang','ko');
    field.setAttribute('autocomplete','off');
    field.setAttribute('autocapitalize','sentences');
    field.setAttribute('spellcheck','true');

    if(field.tagName==='INPUT'){
      field.setAttribute('type','text');
    }

    if(resetEditState){
      delete field.dataset.userEditing363;
      delete field.dataset.composing363;
    }

    if(field.dataset.koreanImeReady363==='1')return;
    field.dataset.koreanImeReady363='1';

    field.addEventListener('compositionstart',()=>{
      field.dataset.composing363='1';
      field.dataset.userEditing363='1';
    });

    field.addEventListener('compositionupdate',()=>{
      field.dataset.composing363='1';
      field.dataset.userEditing363='1';
    });

    field.addEventListener('compositionend',()=>{
      delete field.dataset.composing363;
      field.dataset.userEditing363='1';
    });

    field.addEventListener('beforeinput',event=>{
      if(
        event.isComposing||
        String(event.inputType||'').includes('Composition')
      ){
        field.dataset.composing363='1';
        field.dataset.userEditing363='1';
      }
    });

    field.addEventListener('input',event=>{
      if(event.isComposing){
        field.dataset.composing363='1';
      }
      field.dataset.userEditing363='1';
    });
  });
}

// 현금계좌·투자 거래처를 바꿀 때 자동으로 항목을 채우는 기능이
// 한글 조합 중이거나 사용자가 직접 입력한 값을 덮어쓰지 않도록 한다.
const updateMovementDescriptionBefore363=
  updateMovementDescription354;

updateMovementDescription354=function(){
  const description=
    document.getElementById('cashflowDescription');

  if(
    description?.dataset.composing363==='1'||
    description?.dataset.userEditing363==='1'
  ){
    return;
  }

  updateMovementDescriptionBefore363();
};

const openCashflowModalBefore363=openCashflowModal;
openCashflowModal=function(type='income'){
  const result=openCashflowModalBefore363(type);

  requestAnimationFrame(()=>{
    prepareCashflowKoreanInputs363({
      resetEditState:true
    });
  });

  return result;
};

const editCashflowBefore363=editCashflow;
editCashflow=function(id){
  const result=editCashflowBefore363(id);

  requestAnimationFrame(()=>{
    prepareCashflowKoreanInputs363({
      resetEditState:false
    });

    const description=
      document.getElementById('cashflowDescription');
    const memo=
      document.getElementById('cashflowMemo');

    if(description?.value){
      description.dataset.userEditing363='1';
    }
    if(memo?.value){
      memo.dataset.userEditing363='1';
    }
  });

  return result;
};

// 내부 코드에서 통장거래 폼을 복제해도 한국어 입력 설정을 다시 설치한다.
const cashflowFormObserver363=new MutationObserver(()=>{
  prepareCashflowKoreanInputs363();
});

cashflowFormObserver363.observe(
  document.body,
  {
    childList:true,
    subtree:true
  }
);

prepareCashflowKoreanInputs363();
;

/* ---- [37] v364-loan-account-history-script ---- */
// ===== 36.4차: 대출내역·통장 전체장부·항상 이체예정 =====

function dateInRange364(date,start,end){
  return Boolean(date)&&
    (!start||date>=start)&&
    (!end||date<=end);
}

function actualFlowDate364(flow){
  if(flow.plannedTopup){
    return flow.plannedCompleted
      ?(flow.plannedCompletedDate||flow.date||'')
      :'';
  }
  if(flow.recurringItemId&&!flow.recurringOverride){
    return flow.settled
      ?(flow.settledDate||flow.date||'')
      :'';
  }
  return flow.date||'';
}

function actualFlowAmount364(flow){
  if(flow.recurringItemId&&!flow.recurringOverride){
    return Number(flow.settledAmount||flow.amount||0);
  }
  return Number(flow.amount||0);
}

function actualFlowAccount364(flow){
  if(flow.recurringItemId&&!flow.recurringOverride){
    return flow.settledAccountId||flow.accountId||'';
  }
  return flow.accountId||'';
}

function accountTypeBadge364(type){
  return {
    income:'소득',
    expense:'지출',
    transfer:'이체',
    deposit:'입금',
    withdrawal:'출금',
    card:'카드값'
  }[type]||type;
}

function accountAppliedEvents364(accountId=''){
  const rows=[];
  let order=0;

  function push(row){
    if(!row.accountId)return;
    if(accountId&&row.accountId!==accountId)return;
    rows.push({
      ...row,
      order:order++
    });
  }

  (state.cashflows||[]).forEach(flow=>{
    const date=actualFlowDate364(flow);
    if(!date||date>today())return;

    const amount=actualFlowAmount364(flow);
    const mainAccount=actualFlowAccount364(flow);

    if(flow.plannedTopup){
      push({
        date,
        accountId:flow.accountId,
        type:'transfer',
        title:flow.description||'이체 예정 완료',
        detail:`→ ${accountById(flow.targetAccountId)?.name||'받는 통장'}`,
        amount:-amount,
        id:flow.id,
        editable:true
      });
      push({
        date,
        accountId:flow.targetAccountId,
        type:'transfer',
        title:flow.description||'이체 예정 완료',
        detail:`← ${accountById(flow.accountId)?.name||'보내는 통장'}`,
        amount,
        id:flow.id,
        editable:true
      });
      return;
    }

    if(flow.recurringItemId&&!flow.recurringOverride){
      push({
        date,
        accountId:mainAccount,
        type:flow.type==='income'?'income':'expense',
        title:flow.description||'고정항목',
        detail:categoryDisplay(
          flow.majorCategory,
          flow.subCategory,
          flow.majorCategoryId
        ),
        amount:flow.type==='income'?amount:-amount,
        id:flow.id,
        editable:true,
        recurring:true
      });
      return;
    }

    if(flow.type==='income'){
      push({
        date,
        accountId:flow.accountId,
        type:'income',
        title:flow.description||'소득',
        detail:categoryDisplay(
          flow.majorCategory,
          flow.subCategory,
          flow.majorCategoryId
        ),
        amount,
        id:flow.id,
        editable:true
      });
      return;
    }

    if(flow.type==='expense'){
      push({
        date,
        accountId:flow.accountId,
        type:'expense',
        title:flow.description||'통장 지출',
        detail:categoryDisplay(
          flow.majorCategory,
          flow.subCategory,
          flow.majorCategoryId
        ),
        amount:-amount,
        id:flow.id,
        editable:true
      });
      return;
    }

    if(flow.type==='transfer'){
      if(flow.recurringSavings&&flow.accountId&&flow.accountId===flow.targetAccountId){
        push({date,accountId:flow.accountId,type:'savings',title:flow.description||'고정저축',
          detail:`같은 통장 안 저축 기록 ${won(amount)} · 통장잔액 변동 없음`,amount:0,id:flow.id,editable:true});
        return;
      }
      push({
        date,
        accountId:flow.accountId,
        type:'transfer',
        title:flow.description||'통장 이체',
        detail:`→ ${accountById(flow.targetAccountId)?.name||'받는 통장'}`,
        amount:-amount,
        id:flow.id,
        editable:true
      });
      if(flow.targetAccountId!==flow.accountId){
        push({
          date,
          accountId:flow.targetAccountId,
          type:'transfer',
          title:flow.description||'통장 이체',
          detail:`← ${accountById(flow.accountId)?.name||'보내는 통장'}`,
          amount,
          id:flow.id,
          editable:true
        });
      }
      return;
    }

    if(flow.type==='deposit'){
      push({
        date,
        accountId:flow.accountId,
        type:'deposit',
        title:flow.description||'통장 입금',
        detail:`← ${movementCounterpartyName354(flow)} · 소득 제외`,
        amount,
        id:flow.id,
        editable:true
      });
      if(
        flow.counterpartyType==='cash'&&
        flow.counterpartyAccountId
      ){
        push({
          date,
          accountId:flow.counterpartyAccountId,
          type:'withdrawal',
          title:flow.description||'현금계좌 출금',
          detail:`→ ${accountById(flow.accountId)?.name||'통장'}`,
          amount:-amount,
          id:flow.id,
          editable:true
        });
      }
      return;
    }

    if(flow.type==='withdrawal'){
      push({
        date,
        accountId:flow.accountId,
        type:'withdrawal',
        title:flow.description||'통장 출금',
        detail:`→ ${movementCounterpartyName354(flow)} · 지출 제외`,
        amount:-amount,
        id:flow.id,
        editable:true
      });
      if(
        flow.counterpartyType==='cash'&&
        flow.counterpartyAccountId
      ){
        push({
          date,
          accountId:flow.counterpartyAccountId,
          type:'deposit',
          title:flow.description||'현금계좌 입금',
          detail:`← ${accountById(flow.accountId)?.name||'통장'}`,
          amount,
          id:flow.id,
          editable:true
        });
      }
    }
  });

  const cardPaymentGroups445=new Map();
  allSchedules().forEach(schedule=>{
    const date=schedule.paidDate||'';
    if(
      !schedule.paid||
      !date||
      date>today()
    )return;

    const cardId=schedule.card?.id||schedule.card?.name||'card';
    const billingMonth=schedule.billingMonth||date.slice(0,7);
    const key=[date,schedule.paidAccountId||'',cardId,billingMonth].join('|');
    let group=cardPaymentGroups445.get(key);
    if(!group){
      group={
        date,
        accountId:schedule.paidAccountId,
        type:'card',
        title:`${schedule.card?.name||'카드'} 카드값`,
        detail:'',
        amount:0,
        id:'',
        editable:false,
        cardPaymentGroup445:true,
        cardPaymentKey445:key,
        cardId445:schedule.card?.id||'',
        billingMonth445:billingMonth,
        cardDetails445:[]
      };
      cardPaymentGroups445.set(key,group);
    }
    const amount=Number(schedule.amount||0);
    group.amount-=amount;
    group.cardDetails445.push({
      purchaseId:schedule.purchase?.id||'',
      merchant:schedule.purchase?.merchant||'카드 결제',
      purchaseDate:schedule.purchase?.date||'',
      amount,
      scheduleIndex:Number(schedule.scheduleIndex||0),
      installmentMonths:Number(schedule.purchase?.installmentMonths||1),
      billingMonth
    });
  });
  cardPaymentGroups445.forEach(group=>{
    group.detail=`${group.billingMonth445} 청구 · ${group.cardDetails445.length}건 · 눌러서 세부내역`;
    push(group);
  });

  const byAccount=new Map();

  (state.accounts||[]).forEach(account=>{
    byAccount.set(account.id,{
      account,
      balance:Number(account.initialBalance||0),
      events:[]
    });
  });

  [...rows]
    .sort((a,b)=>
      a.date.localeCompare(b.date)||
      a.order-b.order
    )
    .forEach(row=>{
      const group=byAccount.get(row.accountId);
      if(!group)return;
      group.balance+=Number(row.amount||0);
      group.events.push({
        ...row,
        balanceAfter:group.balance
      });
    });

  return [...byAccount.values()]
    .flatMap(group=>group.events);
}

function accountBalanceBeforeDate364(accountId,startDate){
  const account=accountById(accountId);
  let balance=Number(account?.initialBalance||0);

  accountAppliedEvents364(accountId)
    .filter(row=>row.date<startDate)
    .forEach(row=>{
      balance=Number(row.balanceAfter||balance);
    });

  return balance;
}

function accountHistoryRange364(){
  let start=
    document.getElementById('accountHistoryStart364')
      ?.value||
    `${currentMonth()}-01`;
  let end=
    document.getElementById('accountHistoryEnd364')
      ?.value||
    today();

  if(start>end)[start,end]=[end,start];

  return {start,end};
}

function fillAccountHistoryAccounts364(){
  const select=document.getElementById(
    'accountHistoryAccount364'
  );
  if(!select)return;

  const selected=select.value;
  select.innerHTML=
    '<option value="">모든 통장</option>'+
    (state.accounts||[])
      .map(account=>
        `<option value="${esc(account.id)}">`+
        `${esc(account.name)}`+
        `</option>`
      )
      .join('');

  if([...select.options].some(o=>o.value===selected)){
    select.value=selected;
  }
}

function accountHistoryRowHtml364(row){
  return `
    <div class="account-history-row-364">
      <span>${esc(row.date)}</span>
      <span class="badge ${
        row.amount>=0
          ?'income'
          :row.type==='transfer'
            ?'transfer'
            :row.type==='card'
              ?'card'
              :'expense'
      }">${esc(accountTypeBadge364(row.type))}</span>
      <span class="account-history-title-364">
        <b>${esc(row.title||'거래')}</b>
        <small>${esc(row.detail||'')}</small>
      </span>
      <span class="account-history-change-364 ${
        row.amount>=0?'positive':'negative'
      }">
        ${row.amount>=0?'+':'-'}${won(Math.abs(row.amount))}
      </span>
      <span class="account-history-balance-364">
        잔액 ${signedWon279(row.balanceAfter)}
      </span>
    </div>`;
}

function renderAccountHistory364(){
  const historySection4843=document.getElementById('accountHistorySection364');
  if(historySection4843&&(historySection4843.classList.contains('collapsed-320')||!document.getElementById('accounts')?.classList.contains('active')))return;
  const result=document.getElementById(
    'accountHistoryResult364'
  );
  const summary=document.getElementById(
    'accountHistorySummary364'
  );
  if(!result||!summary)return;

  fillAccountHistoryAccounts364();

  const selectedAccount=
    document.getElementById('accountHistoryAccount364')
      ?.value||
    '';
  const query=(
    document.getElementById('accountHistorySearch364')
      ?.value||
    ''
  ).trim().toLowerCase();
  const {start,end}=accountHistoryRange364();

  let rows=accountAppliedEvents364(selectedAccount)
    .filter(row=>
      dateInRange364(row.date,start,end)
    );

  if(query){
    rows=rows.filter(row=>{
      const account=accountById(row.accountId);
      return (
        `${account?.name||''} ${row.title||''} `+
        `${row.detail||''} ${row.date||''} `+
        `${(row.cardDetails445||[]).map(item=>item.merchant||'').join(' ')} `+
        `${accountTypeBadge364(row.type)}`
      ).toLowerCase().includes(query);
    });
  }

  const accountIds=selectedAccount
    ?[selectedAccount]
    :(state.accounts||[]).map(account=>account.id);

  const groups=accountIds
    .map(accountId=>{
      const account=accountById(accountId);
      if(!account)return null;

      const allRows=accountAppliedEvents364(accountId);
      const visible=rows
        .filter(row=>row.accountId===accountId)
        .sort((a,b)=>
          b.date.localeCompare(a.date)||
          b.order-a.order
        );

      const startBalance=accountBalanceBeforeDate364(
        accountId,
        start
      );
      const periodNet=visible.reduce(
        (sum,row)=>sum+Number(row.amount||0),
        0
      );
      const endRows=allRows
        .filter(row=>row.date<=end)
        .sort((a,b)=>
          a.date.localeCompare(b.date)||
          a.order-b.order
        );
      const endBalance=endRows.length
        ?endRows[endRows.length-1].balanceAfter
        :Number(account.initialBalance||0);

      return {
        account,
        visible,
        startBalance,
        periodNet,
        endBalance
      };
    })
    .filter(Boolean)
    .filter(group=>
      selectedAccount||
      group.visible.length
    );

  const count=groups.reduce(
    (sum,group)=>sum+group.visible.length,
    0
  );
  const net=groups.reduce(
    (sum,group)=>sum+group.periodNet,
    0
  );

  summary.innerHTML=`
    <span class="account-history-chip-364">
      기간 <b>${esc(start)} ~ ${esc(end)}</b>
    </span>
    <span class="account-history-chip-364">
      거래 <b>${count}건</b>
    </span>
    <span class="account-history-chip-364">
      순증감 <b class="${net<0?'negative':'positive'}">
        ${signedWon279(net)}
      </b>
    </span>`;

  result.innerHTML=groups.length
    ?groups.map(group=>`
      <div class="account-history-group-364">
        <div class="account-history-group-head-364">
          <strong>
            <span class="color-dot"
              style="background:${safeColor(group.account.color)}"></span>
            ${esc(group.account.name)}
          </strong>
          <span class="account-history-group-meta-364">
            시작 ${signedWon279(group.startBalance)} ·
            증감 ${signedWon279(group.periodNet)} ·
            종료 ${signedWon279(group.endBalance)}
          </span>
        </div>
        ${group.visible.length
          ?group.visible.map(accountHistoryRowHtml364).join('')
          :'<div class="account-history-empty-364">선택한 기간의 거래가 없습니다.</div>'
        }
      </div>`
    ).join('')
    :'<div class="empty">선택한 기간의 통장 거래내역이 없습니다.</div>';
}

function setAccountHistoryCurrentMonth364(){
  document.getElementById('accountHistoryStart364')
    .value=`${currentMonth()}-01`;
  document.getElementById('accountHistoryEnd364')
    .value=today();
  renderAccountHistory364();
}

function openAccountHistory364(accountId=''){
  const section=document.getElementById(
    'accountHistorySection364'
  );
  if(!section)return;

  applyCollapsed320(section,false,{save:true});
  const toggle=section.querySelector(
    '.collapse-toggle-320'
  );
  if(toggle){
    toggle.textContent='−';
    toggle.setAttribute('aria-expanded','true');
    toggle.title='접기';
  }

  const select=document.getElementById(
    'accountHistoryAccount364'
  );
  fillAccountHistoryAccounts364();
  if(select)select.value=accountId||'';

  renderAccountHistory364();
  section.scrollIntoView({
    behavior:'smooth',
    block:'start'
  });
}

// ── 모든 통장에 '다른 통장에서 이체 예정' ──
function openPlannedTransferForAccount364(targetAccountId){
  const target=accountById(targetAccountId);
  const sources=(state.accounts||[])
    .filter(account=>account.id!==targetAccountId);

  if(!target)return;
  if(!sources.length){
    alert('이체 예정의 보내는 통장으로 사용할 다른 통장을 먼저 등록해주세요.');
    return;
  }

  const form=document.getElementById(
    'overdraftTopupForm'
  );
  if(!form)return;

  form.dataset.manual364='1';
  form.dataset.need='0';

  document.getElementById('topupTargetAccount')
    .value=targetAccountId;
  document.getElementById('topupBillingMonth')
    .value=currentMonth();
  document.getElementById('topupTargetName')
    .value=target.name;
  document.getElementById('topupDate')
    .value=today();
  document.getElementById('topupAmount')
    .value='';
  document.getElementById('topupMemo')
    .value=`${target.name}으로 이체 예정`;

  document.getElementById('topupSourceAccount')
    .innerHTML=sources.map(account=>{
      const projection=accountProjection279(
        account.id,
        currentMonth()
      );
      return `
        <option value="${esc(account.id)}"
          data-capacity="0"
          data-name="${esc(account.name)}">
          ${esc(account.name)} ·
          현재 ${signedWon279(projection.current)} ·
          반영 후 ${signedWon279(projection.projected)}
        </option>`;
    }).join('');

  document.getElementById('topupPreview')
    .innerHTML=
      `<b>${esc(target.name)}으로 받을 이체 예정</b><br>`+
      `소비나 소득이 아닌 계좌 간 이동으로 기록되며, `+
      `완료 처리 전에는 실제 잔액에 반영되지 않습니다.`;

  installMoneyInputs();
  openDialog('overdraftTopupModal');
}

function installPlannedTransferSubmit364(){
  const oldForm=document.getElementById(
    'overdraftTopupForm'
  );
  if(!oldForm||oldForm.dataset.submit364==='1')return;

  const form=oldForm.cloneNode(true);
  form.dataset.submit364='1';
  oldForm.replaceWith(form);

  form.addEventListener('submit',event=>{
    event.preventDefault();
    event.stopImmediatePropagation();

    const source=document.getElementById(
      'topupSourceAccount'
    ).value;
    const target=document.getElementById(
      'topupTargetAccount'
    ).value;
    const date=document.getElementById(
      'topupDate'
    ).value;
    const month=document.getElementById(
      'topupBillingMonth'
    ).value||date.slice(0,7);
    const amount=Math.max(
      0,
      parseMoney(
        document.getElementById('topupAmount').value
      )
    );

    if(
      !source||
      !target||
      source===target||
      !date||
      !amount
    ){
      alert('이체 정보를 확인해주세요.');
      return;
    }

    const manual=form.dataset.manual364==='1';

    if(!manual){
      const capacity=topupSourceCapacity281(
        source,
        date,
        month
      );
      const need=Math.max(
        0,
        Number(form.dataset.need||0)
      );

      if(amount>capacity){
        alert(
          `선택한 마이너스통장에서 현재 이체 가능한 금액은 `+
          `${won(capacity)}입니다.`
        );
        updateTopupSourcePreview281();
        return;
      }

      if(
        amount>need&&
        !confirm(
          `현재 보충 필요액 ${won(need)}보다 `+
          `${won(amount-need)} 많이 등록됩니다. 계속할까요?`
        )
      )return;
    }

    state.cashflows.push({
      id:uid('flow'),
      type:'transfer',
      date,
      accountId:source,
      targetAccountId:target,
      description:manual
        ?'다른 통장에서 이체 예정'
        :'통장 잔액 보충 이체',
      amount,
      majorCategoryId:'',
      subCategoryId:'',
      majorCategory:'',
      subCategory:'',
      memo:document
        .getElementById('topupMemo')
        .value
        .trim(),
      plannedTopup:true,
      plannedCompleted:false,
      plannedCompletedDate:'',
      cardBillingMonth:month,
      overdraftPriorityMode:manual
        ?'manual'
        :'external-first'
    });

    delete form.dataset.manual364;
    closeDialog('overdraftTopupModal');
    saveState();
  },true);

  form.querySelector('#topupSourceAccount')
    ?.addEventListener('change',()=>{
      if(form.dataset.manual364==='1')return;
      updateTopupSourcePreview281();
    });
}

const openOverdraftTopupBefore364=
  openOverdraftTopup280;


// 통장 카드에 예약 이체와 전체 거래내역 버튼 추가
const accountCardHtmlBefore364=accountCardHtml;

accountCardHtml=function(account,manage=false){
  const html=accountCardHtmlBefore364(
    account,
    manage
  );
  if(!manage)return html;

  const wrapper=document.createElement('div');
  wrapper.innerHTML=html;

  const group=wrapper.querySelector(
    '.account-quick-group-355'
  );
  const actions=wrapper.querySelector(
    '.account-quick-actions-355'
  );

  if(group&&!group.querySelector(
    '[data-planned-transfer364]'
  )){
    const planned=document.createElement('button');
    planned.type='button';
    planned.className=
      'small-btn planned-transfer-button-364';
    planned.dataset.plannedTransfer364=account.id;
    planned.textContent='이체 예정';
    group.appendChild(planned);
  }

  if(actions&&!actions.querySelector(
    '[data-account-history364]'
  )){
    const history=document.createElement('button');
    history.type='button';
    history.className='small-btn';
    history.dataset.accountHistory364=account.id;
    history.textContent='거래내역';
    const editButton364=actions.querySelector('button[onclick*="editAccount"]');
    if(editButton364&&editButton364.parentNode===actions)actions.insertBefore(history,editButton364);
    else actions.appendChild(history);
  }

  return wrapper.innerHTML;
};

document.addEventListener('click',event=>{
  const planned=event.target.closest(
    '[data-planned-transfer364]'
  );
  if(planned){
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    openPlannedTransferForAccount364(
      planned.dataset.plannedTransfer364
    );
    return;
  }

  const history=event.target.closest(
    '[data-account-history364]'
  );
  if(history){
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    openAccountHistory364(
      history.dataset.accountHistory364
    );
  }
},true);

// ── 대출별 상세내역 ──
function loanHistoryRange364(){
  let start=
    document.getElementById('loanHistoryStart364')
      ?.value||
    `${new Date().getFullYear()}-01-01`;
  let end=
    document.getElementById('loanHistoryEnd364')
      ?.value||
    today();

  if(start>end)[start,end]=[end,start];
  return {start,end};
}

function generalLoanInterestRows364(loan){
  const exactNames=new Set([
    `대출이자_${loan.name}`,
    `${loan.name} 대출이자`
  ]);

  return (state.cashflows||[])
    .filter(flow=>{
      const date=actualFlowDate364(flow);
      if(!date||date>today())return false;

      const linked=Boolean(
        flow.loanId===loan.id||
        (loan.recurringItemId&&flow.recurringItemId===loan.recurringItemId)
      );
      const legacy=exactNames.has(
        String(flow.description||'').trim()
      );

      return (linked||legacy)&&
        flow.type==='expense'&&
        (
          !flow.recurringItemId||
          flow.recurringOverride||
          flow.settled
        );
    })
    .map(flow=>({
      date:actualFlowDate364(flow),
      amount:actualFlowAmount364(flow),
      accountId:actualFlowAccount364(flow),
      title:flow.description||`${loan.name} 대출이자`,
      memo:flow.memo||'',
      id:flow.id
    }))
    .sort((a,b)=>b.date.localeCompare(a.date));
}

function openLoanHistory364(type,id){
  const start=document.getElementById(
    'loanHistoryStart364'
  );
  const end=document.getElementById(
    'loanHistoryEnd364'
  );

  document.getElementById(
    'loanHistoryType364'
  ).value=type;
  document.getElementById(
    'loanHistoryId364'
  ).value=id;

  if(start&&!start.value){
    start.value=`${new Date().getFullYear()}-01-01`;
  }
  if(end&&!end.value){
    end.value=today();
  }

  renderLoanHistory364();
  openDialog('loanHistoryModal364');
}


function renderLoanHistory364(){
  const type=document.getElementById(
    'loanHistoryType364'
  )?.value;
  const id=document.getElementById(
    'loanHistoryId364'
  )?.value;
  const title=document.getElementById(
    'loanHistoryTitle364'
  );
  const summary=document.getElementById(
    'loanHistorySummary364'
  );
  const result=document.getElementById(
    'loanHistoryResult364'
  );
  if(!title||!summary||!result)return;

  const {start,end}=loanHistoryRange364();

  if(type==='overdraft'){
    const account=accountById(id);
    if(!account)return;

    const rows=accountAppliedEvents364(id)
      .filter(row=>
        dateInRange364(row.date,start,end)
      )
      .sort((a,b)=>
        b.date.localeCompare(a.date)||
        b.order-a.order
      );

    const startBalance=accountBalanceBeforeDate364(
      id,
      start
    );
    const net=rows.reduce(
      (sum,row)=>sum+Number(row.amount||0),
      0
    );
    const endBalance=startBalance+net;

    title.textContent=`${account.name} 잔액 변화내역`;
    summary.innerHTML=
      `기간 ${esc(start)} ~ ${esc(end)} · `+
      `${rows.length}건 · `+
      `시작잔액 <b>${signedWon279(startBalance)}</b> · `+
      `순증감 <b class="${net<0?'negative':'positive'}">`+
      `${signedWon279(net)}</b> · `+
      `종료잔액 <b>${signedWon279(endBalance)}</b>`;

    result.innerHTML=rows.length
      ?rows.map(row=>`
        <div class="loan-history-row-364">
          <span>${esc(row.date)}</span>
          <span class="account-history-title-364">
            <b>${esc(row.title)}</b>
            <small>
              ${esc(row.detail||'')} ·
              마이너스 사용액
              ${won(Math.abs(Math.min(0,row.balanceAfter)))}
            </small>
          </span>
          <span class="account-history-change-364 ${
            row.amount>=0?'positive':'negative'
          }">
            ${row.amount>=0?'+':'-'}${won(Math.abs(row.amount))}
          </span>
          <span class="account-history-balance-364">
            잔액 ${signedWon279(row.balanceAfter)}
          </span>
        </div>`
      ).join('')
      :'<div class="empty">선택한 기간의 잔액 변화내역이 없습니다.</div>';
    return;
  }

  const loan=(state.loans||[])
    .find(item=>item.id===id);
  if(!loan)return;

  const rows=generalLoanInterestRows364(loan)
    .filter(row=>
      dateInRange364(row.date,start,end)
    );
  const total=rows.reduce(
    (sum,row)=>sum+Number(row.amount||0),
    0
  );

  title.textContent=`${loan.name} 이자 상환내역`;
  summary.innerHTML=
    `기간 ${esc(start)} ~ ${esc(end)} · `+
    `${rows.length}건 · `+
    `납부한 이자 <b>${won(total)}</b> · `+
    `현재 대출잔액 <b>${won(loan.balance||0)}</b>`;

  result.innerHTML=rows.length
    ?rows.map(row=>`
      <div class="loan-history-row-364">
        <span>${esc(row.date)}</span>
        <span class="account-history-title-364">
          <b>${esc(row.title)}</b>
          <small>
            ${esc(accountById(row.accountId)?.name||'출금통장 미지정')}
            ${row.memo?` · ${esc(row.memo)}`:''}
          </small>
        </span>
        <span class="account-history-change-364 negative">
          -${won(row.amount)}
        </span>
        <span class="account-history-balance-364">
          이자 납부
        </span>
      </div>`
    ).join('')
    :'<div class="empty">선택한 기간에 완료 처리된 이자 납부내역이 없습니다.</div>';
}

[
  'loanHistoryStart364',
  'loanHistoryEnd364'
].forEach(id=>{
  document.getElementById(id)
    ?.addEventListener('change',renderLoanHistory364);
});

[
  'accountHistoryAccount364',
  'accountHistoryStart364',
  'accountHistoryEnd364'
].forEach(id=>{
  document.getElementById(id)
    ?.addEventListener('change',renderAccountHistory364);
});

document.getElementById('accountHistorySearch364')
  ?.addEventListener('input',renderAccountHistory364);

// 기존 대출 렌더를 상세내역 클릭형으로 교체
const renderLoansBefore364=renderLoans;

renderLoans=function(){
  ensure26State();

  const overdrafts=activeAccounts4823()
    .filter(account=>
      account.accountType==='overdraft'||
      Number(account.overdraftLimit||0)>0||
      Number(account.initialBalance||0)<0
    )
    .map(account=>({
      account,
      balance:accountBalance(account.id)
    }));

  const overdraftTotal=overdrafts.reduce(
    (sum,item)=>
      sum+Math.abs(Math.min(0,item.balance)),
    0
  );

  const general=(state.loans||[])
    .filter(loan=>loan.active!==false);
  const generalTotal=general.reduce(
    (sum,loan)=>sum+Number(loan.balance||0),
    0
  );
  const month=
    document.getElementById('mainMonth')?.value||
    currentMonth();

  const set=(id,value)=>{
    const element=document.getElementById(id);
    if(element)element.textContent=won(value);
  };

  set('overdraftTotal',overdraftTotal);
  set('generalLoanTotal',generalTotal);
  set('allLoanTotal',overdraftTotal+generalTotal);
  set('monthlySavingsTotal',completedSavingsForMonth(month));

  const rows=[
    ...overdrafts.map(item=>`
      <div class="two-line-row loan-list-clickable-364"
        role="button"
        tabindex="0"
        onclick='openLoanHistory364("overdraft",${JSON.stringify(item.account.id)})'
        onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click()}">
        <div class="row-top">
          <span>
            ${esc(item.account.name)}
            <span class="badge expense">마이너스통장</span>
          </span>
          <span class="${item.balance<0?'loan-negative':''}">
            ${won(Math.abs(Math.min(0,item.balance)))}
          </span>
        </div>
        <div class="row-sub">
          <span>
            ${esc(item.account.bank||'')} ·
            현재잔액 ${signedWon279(item.balance)} ·
            한도 ${Number(item.account.overdraftLimit||0)
              ?won(item.account.overdraftLimit)
              :'미설정'
            }
          </span>
          <span class="loan-history-hint-364">
            잔액 변화내역 ›
          </span>
        </div>
      </div>`),
    ...general.map(loan=>`
      <div class="two-line-row loan-list-clickable-364"
        role="button"
        tabindex="0"
        onclick='openLoanHistory364("general",${JSON.stringify(loan.id)})'
        onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click()}">
        <div class="row-top">
          <span>${esc(loan.name)}</span>
          <span>${won(loan.balance)}</span>
        </div>
        <div class="row-sub">
          <span>
            ${esc(loan.bank||'')} ·
            월 이자 ${won(loan.interestAmount||0)}
          </span>
          <span>
            <span class="loan-history-hint-364">이자내역 ›</span>
            <button class="small-btn"
              onclick="event.stopPropagation();openLoanModal('${loan.id}')">
              수정
            </button>
            <button class="small-btn danger"
              onclick="event.stopPropagation();deleteLoan('${loan.id}')">
              삭제
            </button>
          </span>
        </div>
      </div>`)
  ];

  const element=document.getElementById('loanList');
  if(element){
    element.innerHTML=rows.length
      ?rows.join('')
      :'<div class="empty">등록된 대출이 없습니다.</div>';
  }

  renderInvestments353();
};

const renderAccountsBefore364=renderAccounts;

renderAccounts=function(){
  installPlannedTransferSubmit364();
  renderAccountsBefore364();
  fillAccountHistoryAccounts364();
  renderAccountHistory364();
};

const renderAllBefore364=renderAll;

renderAll=function(){
  installPlannedTransferSubmit364();
  renderAllBefore364();
  fillAccountHistoryAccounts364();
  renderAccountHistory364();
  renderLoans();
};

installPlannedTransferSubmit364();
setAccountHistoryCurrentMonth364();
renderAll();
;

/* ---- [38] v365-transfer-reminder-script ---- */
// ===== 36.5차: 앱 실행·복귀 시 미완료 이체 예정 알림 =====
function duePlannedTransfers365(){
  const todayDate=today();

  return (state.cashflows||[])
    .filter(flow=>
      flow.plannedTopup&&
      !flow.plannedCompleted&&
      Boolean(flow.date)&&
      flow.date<=todayDate
    )
    .sort((a,b)=>
      a.date.localeCompare(b.date)||
      String(a.id||'').localeCompare(String(b.id||''))
    );
}

function overdueDays365(date){
  const target=new Date(`${date}T00:00:00`);
  const current=new Date(`${today()}T00:00:00`);
  return Math.max(
    0,
    Math.round(
      (current-target)/(24*60*60*1000)
    )
  );
}

function plannedTransferDateLabel365(flow){
  const late=overdueDays365(flow.date);

  if(late>0){
    return {
      label:`${flow.date} · ${late}일 지남`,
      overdue:true
    };
  }

  return {
    label:`오늘 ${flow.date}`,
    overdue:false
  };
}

function renderTransferReminder365(){
  const box=document.getElementById(
    'transferReminder365'
  );
  const title=document.getElementById(
    'transferReminderTitle365'
  );
  const sub=document.getElementById(
    'transferReminderSub365'
  );
  const count=document.getElementById(
    'transferReminderCount365'
  );
  const rows=document.getElementById(
    'transferReminderRows365'
  );

  if(!box||!rows)return;

  const due=duePlannedTransfers365();

  if(!due.length){
    box.hidden=true;
    box.classList.remove('overdue-365');
    rows.innerHTML='';
    return;
  }

  const overdueCount=due.filter(
    flow=>flow.date<today()
  ).length;
  const todayCount=due.length-overdueCount;

  box.hidden=false;
  box.classList.toggle(
    'overdue-365',
    overdueCount>0
  );

  if(title){
    title.textContent=overdueCount
      ?'완료하지 않은 이체가 있어요'
      :'오늘 이체할 내역이 있어요';
  }

  if(sub){
    const parts=[];
    if(overdueCount)parts.push(`지난 이체 ${overdueCount}건`);
    if(todayCount)parts.push(`오늘 이체 ${todayCount}건`);
    sub.textContent=
      `${parts.join(' · ')}입니다. 실제 이체 후 완료 처리해주세요.`;
  }

  if(count){
    count.textContent=`${due.length}건`;
  }

  rows.innerHTML=due.map(flow=>{
    const source=accountById(flow.accountId);
    const target=accountById(flow.targetAccountId);
    const dateInfo=plannedTransferDateLabel365(flow);
    const memo=String(flow.memo||'').trim();

    return `
      <div class="transfer-reminder-row-365 ${
        dateInfo.overdue?'overdue-row-365':''
      }">
        <div class="transfer-reminder-main-365">
          <div class="transfer-reminder-route-365">
            <span>${esc(source?.name||'보내는 통장')}</span>
            <span class="transfer-reminder-arrow-365">→</span>
            <span>${esc(target?.name||'받는 통장')}</span>
          </div>
          <div class="transfer-reminder-meta-365">
            <span class="transfer-reminder-date-365 ${
              dateInfo.overdue?'overdue-365':'today-365'
            }">${esc(dateInfo.label)}</span>
            ${memo
              ?`<span class="transfer-reminder-memo-365">${esc(memo)}</span>`
              :''
            }
          </div>
          <div class="transfer-reminder-amount-365">
            ${won(flow.amount)}
          </div>
        </div>
        <div class="transfer-reminder-actions-365">
          <button type="button"
            class="small-btn transfer-reminder-view-365"
            data-view-planned-transfer365="${esc(flow.id)}">
            내역 보기
          </button>
          <button type="button"
            class="small-btn transfer-reminder-complete-365"
            data-complete-planned-transfer365="${esc(flow.id)}">
            이체 완료
          </button>
        </div>
      </div>`;
  }).join('');
}

function completePlannedTransfer365(id){
  const flow=(state.cashflows||[])
    .find(item=>
      item.id===id&&
      item.plannedTopup&&
      !item.plannedCompleted
    );

  if(!flow)return;

  const source=accountById(flow.accountId);
  const target=accountById(flow.targetAccountId);

  if(!confirm(
    `${source?.name||'보내는 통장'}에서 `+
    `${target?.name||'받는 통장'}으로 `+
    `${won(flow.amount)}을 실제로 이체했나요?\n\n`+
    `완료 처리하면 오늘 날짜로 두 통장 잔액에 반영됩니다.`
  ))return;

  flow.plannedCompleted=true;
  flow.plannedCompletedDate=today();

  saveState();
  renderTransferReminder365();
}

function viewPlannedTransfer365(id){
  const flow=(state.cashflows||[])
    .find(item=>
      item.id===id&&
      item.plannedTopup
    );

  if(!flow)return;

  switchTab('accounts');

  requestAnimationFrame(()=>{
    const accountId=
      flow.targetAccountId||
      flow.accountId;
    const month=(flow.date||today()).slice(0,7);

    if(
      accountId&&
      typeof openAccountBalanceProjection279==='function'
    ){
      openAccountBalanceProjection279(
        accountId,
        month
      );
      return;
    }

    if(
      accountId&&
      typeof openAccountHistory364==='function'
    ){
      openAccountHistory364(accountId);
    }
  });
}

document.addEventListener('click',event=>{
  const completeButton=event.target.closest(
    '[data-complete-planned-transfer365]'
  );

  if(completeButton){
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();

    completePlannedTransfer365(
      completeButton.dataset.completePlannedTransfer365
    );
    return;
  }

  const viewButton=event.target.closest(
    '[data-view-planned-transfer365]'
  );

  if(viewButton){
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();

    viewPlannedTransfer365(
      viewButton.dataset.viewPlannedTransfer365
    );
  }
},true);

// 데이터가 저장되거나 화면이 다시 그려질 때 알림도 즉시 갱신
const renderAllBefore365=renderAll;

renderAll=function(){
  renderAllBefore365();
  renderTransferReminder365();
};

// 다른 앱을 보다가 가계부로 돌아오거나 홈 화면 앱을 다시 열 때 재확인
window.addEventListener(
  'pageshow',
  renderTransferReminder365
);

window.addEventListener(
  'focus',
  renderTransferReminder365
);

document.addEventListener(
  'visibilitychange',
  ()=>{
    if(document.visibilityState==='visible'){
      renderTransferReminder365();
    }
  }
);

renderTransferReminder365();
;

/* ---- [39] v366-transfer-reminder-groups-script ---- */
// ===== 36.6차: 미완료·오늘 완료 알림 분리 및 접기/펴기 =====
const TRANSFER_GROUP_STATE_366=
  'mapa-transfer-reminder-group-state-366';

let transferGroupState366={pendingExpanded:false,completedExpanded:false};
function saveTransferGroupState366(){ /* display preference stays in this page only */ }

function completedTodayTransfers366(){
  return (state.cashflows||[])
    .filter(flow=>
      flow.plannedTopup&&
      flow.plannedCompleted&&
      flow.plannedCompletedDate===today()
    )
    .sort((a,b)=>
      String(b.plannedCompletedDate||'')
        .localeCompare(String(a.plannedCompletedDate||''))||
      String(a.date||'').localeCompare(String(b.date||''))||
      String(a.id||'').localeCompare(String(b.id||''))
    );
}

function applyTransferGroupState366(){
  [
    ['pending','pendingExpanded'],
    ['completed','completedExpanded']
  ].forEach(([key,stateKey])=>{
    const group=document.getElementById(
      `transferReminder${key[0].toUpperCase()+key.slice(1)}Group366`
    );
    const toggle=group?.querySelector(
      '[data-toggle-transfer-group366]'
    );
    const arrow=group?.querySelector(
      '.transfer-reminder-group-arrow-366'
    );
    const expanded=Boolean(
      transferGroupState366[stateKey]
    );

    group?.classList.toggle(
      'collapsed-366',
      !expanded
    );
    toggle?.setAttribute(
      'aria-expanded',
      expanded?'true':'false'
    );
    if(arrow)arrow.textContent=expanded?'−':'+';
  });
}

function toggleTransferGroup366(key){
  if(key==='pending'){
    transferGroupState366.pendingExpanded=
      !transferGroupState366.pendingExpanded;
  }else if(key==='completed'){
    transferGroupState366.completedExpanded=
      !transferGroupState366.completedExpanded;
  }else{
    return;
  }

  saveTransferGroupState366();
  applyTransferGroupState366();
}

function pendingTransferRowHtml366(flow){
  const source=accountById(flow.accountId);
  const target=accountById(flow.targetAccountId);
  const dateInfo=plannedTransferDateLabel365(flow);
  const memo=String(flow.memo||'').trim();

  return `
    <div class="transfer-reminder-row-365 ${
      dateInfo.overdue?'overdue-row-365':''
    }">
      <div class="transfer-reminder-main-365">
        <div class="transfer-reminder-route-365">
          <span>${esc(source?.name||'보내는 통장')}</span>
          <span class="transfer-reminder-arrow-365">→</span>
          <span>${esc(target?.name||'받는 통장')}</span>
        </div>
        <div class="transfer-reminder-meta-365">
          <span class="transfer-reminder-date-365 ${
            dateInfo.overdue?'overdue-365':'today-365'
          }">${esc(dateInfo.label)}</span>
          ${memo
            ?`<span class="transfer-reminder-memo-365">${esc(memo)}</span>`
            :''
          }
        </div>
        <div class="transfer-reminder-amount-365">
          ${won(flow.amount)}
        </div>
      </div>
      <div class="transfer-reminder-actions-365">
        <button type="button"
          class="small-btn transfer-reminder-view-365"
          data-view-planned-transfer365="${esc(flow.id)}">
          내역 보기
        </button>
        <button type="button"
          class="small-btn transfer-reminder-complete-365"
          data-complete-planned-transfer365="${esc(flow.id)}">
          이체 완료
        </button>
      </div>
    </div>`;
}

function completedTransferRowHtml366(flow){
  const source=accountById(flow.accountId);
  const target=accountById(flow.targetAccountId);
  const memo=String(flow.memo||'').trim();
  const plannedDate=flow.date||'';
  const late=plannedDate&&plannedDate<today();

  return `
    <div class="transfer-reminder-row-365 transfer-reminder-completed-row-366">
      <div class="transfer-reminder-main-365">
        <div class="transfer-reminder-route-365">
          <span>${esc(source?.name||'보내는 통장')}</span>
          <span class="transfer-reminder-arrow-365">→</span>
          <span>${esc(target?.name||'받는 통장')}</span>
        </div>
        <div class="transfer-reminder-meta-365">
          <span class="transfer-reminder-completed-date-366">
            오늘 완료
          </span>
          ${plannedDate
            ?`<span>예정일 ${esc(plannedDate)}${late?' · 지연 완료':''}</span>`
            :''
          }
          ${memo
            ?`<span class="transfer-reminder-memo-365">${esc(memo)}</span>`
            :''
          }
        </div>
        <div class="transfer-reminder-amount-365">
          ${won(flow.amount)}
        </div>
      </div>
      <div class="transfer-reminder-actions-365">
        <span class="transfer-reminder-completed-status-366">
          ✓ 완료됨
        </span>
        <button type="button"
          class="small-btn transfer-reminder-view-365"
          data-view-planned-transfer365="${esc(flow.id)}">
          내역 보기
        </button>
      </div>
    </div>`;
}

renderTransferReminder365=function(){
  const box=document.getElementById(
    'transferReminder365'
  );
  const title=document.getElementById(
    'transferReminderTitle365'
  );
  const sub=document.getElementById(
    'transferReminderSub365'
  );
  const totalCount=document.getElementById(
    'transferReminderCount365'
  );

  const pendingGroup=document.getElementById(
    'transferReminderPendingGroup366'
  );
  const completedGroup=document.getElementById(
    'transferReminderCompletedGroup366'
  );
  const pendingCount=document.getElementById(
    'transferReminderPendingCount366'
  );
  const completedCount=document.getElementById(
    'transferReminderCompletedCount366'
  );
  const pendingRows=document.getElementById(
    'transferReminderPendingRows366'
  );
  const completedRows=document.getElementById(
    'transferReminderCompletedRows366'
  );

  if(
    !box||
    !pendingGroup||
    !completedGroup||
    !pendingRows||
    !completedRows
  )return;

  const pending=duePlannedTransfers365();
  const completed=completedTodayTransfers366();

  if(!pending.length&&!completed.length){
    box.hidden=true;
    box.classList.remove(
      'overdue-365',
      'completed-only-366'
    );
    pendingRows.innerHTML='';
    completedRows.innerHTML='';
    return;
  }

  const overdueCount=pending.filter(
    flow=>flow.date<today()
  ).length;
  const todayPendingCount=
    pending.length-overdueCount;

  box.hidden=false;
  box.classList.toggle(
    'overdue-365',
    overdueCount>0
  );
  box.classList.toggle(
    'completed-only-366',
    pending.length===0&&completed.length>0
  );

  if(title){
    if(overdueCount>0){
      title.textContent='완료하지 않은 이체가 있어요';
    }else if(pending.length>0){
      title.textContent='오늘 이체할 내역이 있어요';
    }else{
      title.textContent='오늘 이체를 모두 완료했어요';
    }
  }

  if(sub){
    const parts=[];
    if(overdueCount){
      parts.push(`지난 이체 ${overdueCount}건`);
    }
    if(todayPendingCount){
      parts.push(`오늘 미완료 ${todayPendingCount}건`);
    }
    if(completed.length){
      parts.push(`오늘 완료 ${completed.length}건`);
    }

    sub.textContent=pending.length
      ?`${parts.join(' · ')}입니다. 실제 이체 후 완료 처리해주세요.`
      :`${parts.join(' · ')}입니다. 오늘 동안 완료내역을 확인할 수 있어요.`;
  }

  if(totalCount){
    totalCount.textContent=
      pending.length&&completed.length
        ?`미완료 ${pending.length} · 완료 ${completed.length}`
        :pending.length
          ?`미완료 ${pending.length}`
          :`완료 ${completed.length}`;
  }

  if(pendingCount){
    pendingCount.textContent=`${pending.length}건`;
  }
  if(completedCount){
    completedCount.textContent=`${completed.length}건`;
  }

  pendingGroup.hidden=pending.length===0;
  completedGroup.hidden=completed.length===0;

  pendingRows.innerHTML=pending.length
    ?pending.map(pendingTransferRowHtml366).join('')
    :'<div class="transfer-reminder-empty-366">미완료 이체가 없습니다.</div>';

  completedRows.innerHTML=completed.length
    ?completed.map(completedTransferRowHtml366).join('')
    :'<div class="transfer-reminder-empty-366">오늘 완료한 이체가 없습니다.</div>';

  applyTransferGroupState366();
};

document.addEventListener('click',event=>{
  const toggle=event.target.closest(
    '[data-toggle-transfer-group366]'
  );
  if(!toggle)return;

  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();

  toggleTransferGroup366(
    toggle.dataset.toggleTransferGroup366
  );
},true);

// 36.5차 완료 처리 함수는 완료일을 오늘로 저장한다.
// 새 렌더 함수가 미완료 목록에서 오늘 완료 목록으로 즉시 이동시킨다.
renderTransferReminder365();
;

/* ---- [40] v3661-final-verification-fix-script ---- */
// ===== 36.6.1차: 최종점검 - 투자 평가기준일 보존 =====
// 35.3차의 상태 정리 함수가 투자 객체를 예전 형식으로 다시 만들면서
// currentValueDate를 제외하던 문제를 보완한다.
const ensure353StateBefore3661=ensure353State;
ensure353State=function(){
  const valuationDates=new Map(
    (state.investments||[]).map(item=>[
      item.id,
      item.currentValueDate||''
    ])
  );

  ensure353StateBefore3661();

  state.investments=(state.investments||[]).map(item=>({
    ...item,
    currentValueDate:
      item.currentValueDate||
      valuationDates.get(item.id)||
      ''
  }));
};

// 이미 메모리에 올라온 투자 데이터도 즉시 보존 형식으로 정리한다.
ensure353State();
renderInvestments353();
;

/* ---- [41] v367-card-reimbursement-script ---- */
// ===== 36.7차: 카드 대신 결제·받을 돈 자동 연동 =====
function cardReceivableDebt367(purchaseOrId){
  const purchase=typeof purchaseOrId==='string'
    ?purchaseById(purchaseOrId)
    :purchaseOrId;

  if(!purchase)return null;

  return (state.debts||[]).find(debt=>
    debt.id===purchase.reimbursementDebtId||
    (
      debt.autoCardReceivable&&
      debt.sourcePurchaseId===purchase.id
    )
  )||null;
}

function cardReceivableProcessed367(debt){
  if(!debt)return 0;

  return (debt.payments||[]).reduce(
    (sum,payment)=>sum+Number(payment.amount||0),
    0
  )+Number(debt.waivedAmount||0);
}

function cardReimbursementLabel367(purchase){
  const debt=cardReceivableDebt367(purchase);
  if(!debt)return '';

  const remaining=debtRemaining(debt);
  const total=Number(debt.amount||0);

  return remaining>0
    ?`받을 돈 · ${debt.person} · 남은 ${won(remaining)} / 총 ${won(total)}`
    :`돌려받기 완료 · ${debt.person} · ${won(total)}`;
}

function updatePurchaseReimbursementUI367({
  autofillAmount=false
}={}){
  const enabled=document.getElementById(
    'purchaseReimbursementEnabled367'
  );
  const fields=document.getElementById(
    'purchaseReimbursementFields367'
  );
  const person=document.getElementById(
    'purchaseReimbursementPerson367'
  );
  const amount=document.getElementById(
    'purchaseReimbursementAmount367'
  );
  const dueDate=document.getElementById(
    'purchaseReimbursementDueDate367'
  );
  const totalInput=document.getElementById(
    'purchaseAmount'
  );
  const preview=document.getElementById(
    'purchaseReimbursementPreview367'
  );

  if(!enabled||!fields)return;

  fields.hidden=!enabled.checked;

  [person,amount].forEach(input=>{
    if(input)input.required=enabled.checked;
  });

  if(!enabled.checked)return;

  const total=typeof parseMoney==='function'
    ?parseMoney(totalInput?.value||0)
    :Number(totalInput?.value||0);

  const currentAmount=typeof parseMoney==='function'
    ?parseMoney(amount?.value||0)
    :Number(amount?.value||0);

  if(
    amount&&
    autofillAmount&&
    total>0&&
    (!currentAmount||amount.dataset.auto367==='1')
  ){
    amount.value=String(total);
    amount.dataset.auto367='1';
  }

  const receiveAmount=typeof parseMoney==='function'
    ?parseMoney(amount?.value||0)
    :Number(amount?.value||0);
  const personName=person?.value.trim()||'상대방';
  const due=dueDate?.value||'약속일 미정';

  if(preview){
    preview.innerHTML=
      `카드값에는 <strong>${won(total)}</strong> 전체가 잡히고, `+
      `<strong>${esc(personName)}</strong>에게 받을 `+
      `<strong>${won(receiveAmount)}</strong>은 받을 돈에 자동 등록됩니다.<br>`+
      `받기로 한 날: ${esc(due)} · 입금받을 때 월 소득에서는 제외됩니다.`;
  }
}

function resetPurchaseReimbursement367(){
  const enabled=document.getElementById(
    'purchaseReimbursementEnabled367'
  );
  const person=document.getElementById(
    'purchaseReimbursementPerson367'
  );
  const amount=document.getElementById(
    'purchaseReimbursementAmount367'
  );
  const dueDate=document.getElementById(
    'purchaseReimbursementDueDate367'
  );

  if(enabled)enabled.checked=false;
  if(person)person.value='';
  if(amount){
    amount.value='';
    delete amount.dataset.auto367;
  }
  if(dueDate)dueDate.value='';

  updatePurchaseReimbursementUI367();
}

const openPurchaseModalBefore367=openPurchaseModal;

openPurchaseModal=function(){
  const result=openPurchaseModalBefore367();
  resetPurchaseReimbursement367();
  return result;
};

function openReimbursablePurchase367(){
  openPurchaseModal();

  requestAnimationFrame(()=>{
    const enabled=document.getElementById(
      'purchaseReimbursementEnabled367'
    );
    if(enabled)enabled.checked=true;

    updatePurchaseReimbursementUI367({
      autofillAmount:true
    });

    document.getElementById(
      'purchaseReimbursementPerson367'
    )?.focus();
  });
}

const editPurchaseBefore367=editPurchase;

editPurchase=function(id){
  const purchase=purchaseById(id);
  const debt=cardReceivableDebt367(purchase);

  editPurchaseBefore367(id);

  const enabled=document.getElementById(
    'purchaseReimbursementEnabled367'
  );
  const person=document.getElementById(
    'purchaseReimbursementPerson367'
  );
  const amount=document.getElementById(
    'purchaseReimbursementAmount367'
  );
  const dueDate=document.getElementById(
    'purchaseReimbursementDueDate367'
  );

  const active=Boolean(
    purchase?.reimbursementEnabled||
    debt
  );

  if(enabled)enabled.checked=active;
  if(person){
    person.value=
      debt?.person||
      purchase?.reimbursementPerson||
      '';
  }
  if(amount){
    amount.value=String(
      debt?.amount||
      purchase?.reimbursementAmount||
      ''
    );
    delete amount.dataset.auto367;
  }
  if(dueDate){
    dueDate.value=
      debt?.dueDate||
      purchase?.reimbursementDueDate||
      '';
  }

  updatePurchaseReimbursementUI367();
};

document.getElementById(
  'purchaseReimbursementEnabled367'
)?.addEventListener('change',()=>{
  updatePurchaseReimbursementUI367({
    autofillAmount:true
  });
});

document.getElementById(
  'purchaseReimbursementPerson367'
)?.addEventListener(
  'input',
  ()=>updatePurchaseReimbursementUI367()
);

document.getElementById(
  'purchaseReimbursementDueDate367'
)?.addEventListener(
  'change',
  ()=>updatePurchaseReimbursementUI367()
);

document.getElementById(
  'purchaseReimbursementAmount367'
)?.addEventListener('input',event=>{
  delete event.currentTarget.dataset.auto367;
  updatePurchaseReimbursementUI367();
});

document.getElementById(
  'purchaseAmount'
)?.addEventListener('input',()=>{
  updatePurchaseReimbursementUI367({
    autofillAmount:true
  });
});

function syncPurchaseReceivable367(
  purchase,
  data,
  oldDebtId=''
){
  if(!purchase)return;

  const existing=(state.debts||[]).find(debt=>
    debt.id===oldDebtId||
    debt.id===purchase.reimbursementDebtId||
    (
      debt.autoCardReceivable&&
      debt.sourcePurchaseId===purchase.id
    )
  )||null;

  if(!data.enabled){
    if(
      existing&&
      cardReceivableProcessed367(existing)===0
    ){
      state.debts=state.debts.filter(
        debt=>debt.id!==existing.id
      );
    }

    purchase.reimbursementEnabled=false;
    purchase.reimbursementPerson='';
    purchase.reimbursementAmount=0;
    purchase.reimbursementDueDate='';
    purchase.reimbursementDebtId='';
    return;
  }

  const card=cardById(purchase.cardId);
  const title=
    `${purchase.merchant} 카드 대신 결제`;
  const memo=[
    `${card?.name||'카드'}로 먼저 결제`,
    purchase.memo||''
  ].filter(Boolean).join(' · ');

  let debt=existing;

  if(debt){
    const processed=cardReceivableProcessed367(debt);

    debt.type='receivable';
    debt.person=data.person;
    debt.title=title;
    debt.amount=data.amount;

    if(processed===0){
      debt.originalAmount=data.amount;
    }

    debt.date=purchase.date;
    debt.dueDate=data.dueDate;
    debt.memo=memo;
    debt.sourcePurchaseId=purchase.id;
    debt.autoCardReceivable=true;
  }else{
    debt={
      id:uid('debt'),
      type:'receivable',
      person:data.person,
      title,
      amount:data.amount,
      originalAmount:data.amount,
      date:purchase.date,
      dueDate:data.dueDate,
      memo,
      payments:[],
      waivedAmount:0,
      closedReason:'',
      sourceCashflowId:'',
      sourcePurchaseId:purchase.id,
      autoCardReceivable:true,
      purposeFundId:'',
      purposeMonth:'',
      autoPurposeReceivable:false
    };

    state.debts=[
      ...(state.debts||[]),
      debt
    ];
  }

  purchase.reimbursementEnabled=true;
  purchase.reimbursementPerson=data.person;
  purchase.reimbursementAmount=data.amount;
  purchase.reimbursementDueDate=data.dueDate;
  purchase.reimbursementDebtId=debt.id;
}

const purchaseForm367=document.getElementById(
  'purchaseForm'
);

purchaseForm367?.addEventListener(
  'submit',
  event=>{
    const enabled=document.getElementById(
      'purchaseReimbursementEnabled367'
    )?.checked===true;

    const person=document.getElementById(
      'purchaseReimbursementPerson367'
    )?.value.trim()||'';

    const total=typeof parseMoney==='function'
      ?parseMoney(
        document.getElementById('purchaseAmount')
          ?.value||0
      )
      :Number(
        document.getElementById('purchaseAmount')
          ?.value||0
      );

    const amount=typeof parseMoney==='function'
      ?parseMoney(
        document.getElementById(
          'purchaseReimbursementAmount367'
        )?.value||0
      )
      :Number(
        document.getElementById(
          'purchaseReimbursementAmount367'
        )?.value||0
      );

    const dueDate=document.getElementById(
      'purchaseReimbursementDueDate367'
    )?.value||'';

    const purchaseId=document.getElementById(
      'purchaseId'
    )?.value||'';

    const oldPurchase=purchaseId
      ?purchaseById(purchaseId)
      :null;
    const oldDebt=cardReceivableDebt367(
      oldPurchase
    );

    if(enabled&&!person){
      event.preventDefault();
      event.stopImmediatePropagation();
      alert('받을 사람이나 기관을 입력해주세요.');
      return;
    }

    if(enabled&&amount<=0){
      event.preventDefault();
      event.stopImmediatePropagation();
      alert('받을 금액을 입력해주세요.');
      return;
    }

    if(
      enabled&&
      oldDebt&&
      amount<cardReceivableProcessed367(oldDebt)
    ){
      event.preventDefault();
      event.stopImmediatePropagation();
      alert(
        '받을 금액은 이미 입금 처리하거나 받지 않기로 한 금액보다 작게 변경할 수 없습니다.'
      );
      return;
    }

    if(
      !enabled&&
      oldDebt&&
      cardReceivableProcessed367(oldDebt)>0
    ){
      event.preventDefault();
      event.stopImmediatePropagation();
      alert(
        '이미 입금 처리된 내역이 있어 받을 돈 연결을 해제할 수 없습니다. 완료 기록은 그대로 보관해주세요.'
      );
      return;
    }

    purchaseForm367._reimbursementSnapshot367={
      enabled,
      person,
      amount,
      dueDate,
      purchaseId,
      oldDebtId:oldDebt?.id||'',
      beforeLength:(state.purchases||[]).length
    };
  },
  true
);

purchaseForm367?.addEventListener(
  'submit',
  ()=>{
    const snapshot=
      purchaseForm367._reimbursementSnapshot367;

    delete purchaseForm367._reimbursementSnapshot367;

    if(!snapshot)return;

    const purchase=snapshot.purchaseId
      ?purchaseById(snapshot.purchaseId)
      :(state.purchases||[])[snapshot.beforeLength];

    if(!purchase)return;

    syncPurchaseReceivable367(
      purchase,
      snapshot,
      snapshot.oldDebtId
    );

    saveState();
  }
);

// ── 받을 돈 수정 시 카드 사용과 연결 유지 ──
const openDebtModalBefore367=openDebtModal;

openDebtModal=function(type='receivable'){
  const result=openDebtModalBefore367(type);
  const typeInput=document.getElementById(
    'debtType'
  );
  if(typeInput)typeInput.disabled=false;
  return result;
};

const editDebtBefore367=editDebt;

editDebt=function(id){
  const debt=(state.debts||[]).find(
    item=>item.id===id
  );

  editDebtBefore367(id);

  const typeInput=document.getElementById(
    'debtType'
  );

  if(debt?.autoCardReceivable){
    if(typeInput)typeInput.disabled=true;

    const title=document.getElementById(
      'debtModalTitle'
    );
    if(title){
      title.textContent=
        '카드 대신 결제 받을 돈 수정';
    }
  }else if(typeInput){
    typeInput.disabled=false;
  }
};

const debtForm367=document.getElementById(
  'debtForm'
);

debtForm367?.addEventListener(
  'submit',
  event=>{
    const id=document.getElementById(
      'debtId'
    )?.value||'';

    const debt=(state.debts||[]).find(
      item=>item.id===id
    );

    if(!debt?.autoCardReceivable){
      debtForm367._autoCardSnapshot367=null;
      return;
    }

    const purchase=purchaseById(
      debt.sourcePurchaseId
    );

    const amount=typeof parseMoney==='function'
      ?parseMoney(
        document.getElementById('debtAmount')
          ?.value||0
      )
      :Number(
        document.getElementById('debtAmount')
          ?.value||0
      );

    debtForm367._autoCardSnapshot367={
      id,
      sourcePurchaseId:debt.sourcePurchaseId,
      autoCardReceivable:true
    };
  },
  true
);

debtForm367?.addEventListener(
  'submit',
  ()=>{
    const snapshot=
      debtForm367._autoCardSnapshot367;

    delete debtForm367._autoCardSnapshot367;

    if(!snapshot)return;

    const debt=(state.debts||[]).find(
      item=>item.id===snapshot.id
    );
    if(!debt)return;

    debt.sourcePurchaseId=
      snapshot.sourcePurchaseId;
    debt.autoCardReceivable=true;
    debt.type='receivable';

    const purchase=purchaseById(
      snapshot.sourcePurchaseId
    );

    if(purchase){
      purchase.reimbursementEnabled=true;
      purchase.reimbursementPerson=debt.person;
      purchase.reimbursementAmount=
        Number(debt.amount||0);
      purchase.reimbursementDueDate=
        debt.dueDate||'';
      purchase.reimbursementDebtId=debt.id;
    }

    const typeInput=document.getElementById(
      'debtType'
    );
    if(typeInput)typeInput.disabled=false;

    saveState();
  }
);

// ── 카드 대신 결제금을 받으면 통장 입금으로 기록하되 소득에서는 제외 ──
const openDebtPaymentModalBefore367=
  openDebtPaymentModal;

openDebtPaymentModal=function(id){
  const debt=(state.debts||[]).find(
    item=>item.id===id
  );

  const result=openDebtPaymentModalBefore367(
    id
  );

  const memo=document.getElementById(
    'debtPaymentMemo'
  );
  if(memo)memo.value='';

  if(debt?.autoCardReceivable){
    const title=document.getElementById(
      'debtPaymentTitle'
    );
    const preview=document.getElementById(
      'debtPaymentPreview'
    );

    if(title){
      title.textContent=
        '카드 대신 결제금 받기';
    }

    if(preview){
      preview.innerHTML=
        `남은 금액 <b>${won(debtRemaining(debt))}</b><br>`+
        `입금받은 금액은 선택한 통장 잔액에 반영되지만 월 소득에는 포함되지 않습니다.`;
    }
  }

  return result;
};

const debtPaymentForm367=document.getElementById(
  'debtPaymentForm'
);

debtPaymentForm367?.addEventListener(
  'submit',
  ()=>{
    const debtId=document.getElementById(
      'debtPaymentDebtId'
    )?.value||'';

    const debt=(state.debts||[]).find(
      item=>item.id===debtId
    );

    debtPaymentForm367._receiptSnapshot367={
      debtId,
      autoCardReceivable:
        Boolean(debt?.autoCardReceivable),
      beforePaymentIds:new Set(
        (debt?.payments||[]).map(
          payment=>payment.id
        )
      )
    };
  },
  true
);

debtPaymentForm367?.addEventListener(
  'submit',
  ()=>{
    const snapshot=
      debtPaymentForm367._receiptSnapshot367;

    delete debtPaymentForm367._receiptSnapshot367;

    if(!snapshot?.autoCardReceivable)return;

    const debt=(state.debts||[]).find(
      item=>item.id===snapshot.debtId
    );
    if(!debt)return;

    const payment=(debt.payments||[]).find(
      item=>!snapshot.beforePaymentIds.has(item.id)
    );
    if(!payment)return;

    const flow=(state.cashflows||[]).find(
      item=>item.debtPaymentId===payment.id
    );
    if(!flow)return;

    flow.type='deposit';
    flow.description=
      `${debt.person} 카드 대신 결제 정산`;
    flow.majorCategory='';
    flow.subCategory='';
    flow.majorCategoryId='';
    flow.subCategoryId='';
    flow.excludeFromIncome=true;
    flow.counterpartyType='cash';
    flow.counterpartyAccountId='';
    flow.cardReimbursementReceipt=true;
    flow.sourcePurchaseId=
      debt.sourcePurchaseId||'';
    flow.reimbursementPerson=
      debt.person||'상대방';
    flow.memo=
      payment.memo||
      `${debt.title} 입금`;

    saveState();
  }
);

const movementCounterpartyNameBefore367=
  movementCounterpartyName354;

movementCounterpartyName354=function(flow){
  if(flow?.cardReimbursementReceipt){
    return (
      `카드 정산 · `+
      `${flow.reimbursementPerson||'상대방'}`
    );
  }

  return movementCounterpartyNameBefore367(
    flow
  );
};

// ── 카드 사용 및 All 표에 받을 돈 상태 표시 ──
const purchaseTableHtmlBefore367=
  purchaseTableHtml;

purchaseTableHtml=function(list){
  return purchaseTableHtmlBefore367(
    (list||[]).map(purchase=>{
      const label=cardReimbursementLabel367(
        purchase
      );

      if(!label)return purchase;

      return {
        ...purchase,
        memo:[
          purchase.memo||'',
          label
        ].filter(Boolean).join(' · ')
      };
    })
  );
};

const allMonthlyRowsBefore367=
  allMonthlyRows310;

allMonthlyRows310=function(month){
  return allMonthlyRowsBefore367(month)
    .map(row=>{
      if(row.kind!=='card')return row;

      const purchase=purchaseById(row.id);
      const label=cardReimbursementLabel367(
        purchase
      );

      if(!label)return row;

      return {
        ...row,
        memo:[
          row.memo||'',
          label
        ].filter(Boolean).join(' · '),
        reimbursementMeta367:label
      };
    });
};

// ── 연결된 카드 사용·받을 돈 삭제 동기화 ──
const deletePurchaseBefore367=deletePurchase;

deletePurchase=function(id){
  const purchase=purchaseById(id);
  const debt=cardReceivableDebt367(
    purchase
  );

  deletePurchaseBefore367(id);

  if(purchaseById(id)||!debt)return;

  if(cardReceivableProcessed367(debt)>0){
    debt.autoCardReceivable=false;
    debt.sourcePurchaseId='';
    debt.memo=[
      debt.memo||'',
      '연결된 카드 사용내역 삭제됨'
    ].filter(Boolean).join(' · ');
  }else{
    state.debts=state.debts.filter(
      item=>item.id!==debt.id
    );
  }

  saveState();
};

const deleteDebtBefore367=deleteDebt;

deleteDebt=function(id){
  const debt=(state.debts||[]).find(
    item=>item.id===id
  );

  if(!debt?.autoCardReceivable){
    return deleteDebtBefore367(id);
  }

  if(cardReceivableProcessed367(debt)>0){
    alert(
      '이미 입금 처리하거나 완료 처리된 내역이 있어 삭제할 수 없습니다.'
    );
    return;
  }

  if(!confirm(
    '이 카드 대신 결제 받을 돈을 삭제할까요? 카드 사용기록은 그대로 유지됩니다.'
  ))return;

  const purchase=purchaseById(
    debt.sourcePurchaseId
  );

  if(purchase){
    purchase.reimbursementEnabled=false;
    purchase.reimbursementPerson='';
    purchase.reimbursementAmount=0;
    purchase.reimbursementDueDate='';
    purchase.reimbursementDebtId='';
  }

  state.debts=state.debts.filter(
    item=>item.id!==id
  );

  saveState();
};

// ── 자동 받을 돈 배지 표시 ──
const renderDebtsBefore367=renderDebts;

renderDebts=function(){
  renderDebtsBefore367();

  document.querySelectorAll(
    '#debtList .card-box'
  ).forEach(card=>{
    const strong=card.querySelector(
      '.top strong'
    );
    if(!strong)return;

    const text=strong.textContent||'';
    const debt=(state.debts||[]).find(item=>
      item.autoCardReceivable&&
      text.includes(item.person)&&
      text.includes(item.title)
    );

    if(
      debt&&
      !strong.querySelector(
        '.debt-card-reimbursement-badge-367'
      )
    ){
      const badge=document.createElement(
        'span'
      );
      badge.className=
        'debt-card-reimbursement-badge-367';
      badge.textContent='카드 대신 결제';
      strong.appendChild(badge);
    }
  });
};

// ── 저장 데이터 호환 ──
const normalizeStateBefore367=normalizeState;

normalizeState=function(raw){
  const normalized=normalizeStateBefore367(
    raw
  );

  const rawPurchases=new Map(
    (Array.isArray(raw?.purchases)
      ?raw.purchases
      :[]
    ).map(item=>[item.id,item])
  );

  const rawDebts=new Map(
    (Array.isArray(raw?.debts)
      ?raw.debts
      :[]
    ).map(item=>[item.id,item])
  );

  const rawFlows=new Map(
    (Array.isArray(raw?.cashflows)
      ?raw.cashflows
      :[]
    ).map(item=>[item.id,item])
  );

  normalized.purchases=(
    normalized.purchases||[]
  ).map(purchase=>{
    const source=rawPurchases.get(
      purchase.id
    )||{};

    return {
      ...purchase,
      reimbursementEnabled:
        Boolean(source.reimbursementEnabled),
      reimbursementPerson:
        source.reimbursementPerson||'',
      reimbursementAmount:
        Number(source.reimbursementAmount||0),
      reimbursementDueDate:
        source.reimbursementDueDate||'',
      reimbursementDebtId:
        source.reimbursementDebtId||''
    };
  });

  normalized.debts=(
    normalized.debts||[]
  ).map(debt=>{
    const source=rawDebts.get(
      debt.id
    )||{};

    return {
      ...debt,
      sourcePurchaseId:
        source.sourcePurchaseId||'',
      autoCardReceivable:
        Boolean(source.autoCardReceivable)
    };
  });

  normalized.cashflows=(
    normalized.cashflows||[]
  ).map(flow=>{
    const source=rawFlows.get(
      flow.id
    )||{};

    if(!source.cardReimbursementReceipt){
      return flow;
    }

    return normalizeMovement354({
      ...flow,
      ...source,
      type:'deposit',
      excludeFromIncome:true,
      counterpartyType:'cash',
      counterpartyAccountId:''
    });
  });

  return normalized;
};

// 초기 상태는 이 스크립트보다 먼저 로드되므로 로컬 저장값에서 한 번 복원
try{
  const raw367=JSON.parse(
    localStorage.getItem(STORE_KEY)||'null'
  );

  if(raw367){
    const rawPurchases=new Map(
      (Array.isArray(raw367.purchases)
        ?raw367.purchases
        :[]
      ).map(item=>[item.id,item])
    );

    const rawDebts=new Map(
      (Array.isArray(raw367.debts)
        ?raw367.debts
        :[]
      ).map(item=>[item.id,item])
    );

    const rawFlows=new Map(
      (Array.isArray(raw367.cashflows)
        ?raw367.cashflows
        :[]
      ).map(item=>[item.id,item])
    );

    state.purchases=(state.purchases||[])
      .map(purchase=>{
        const source=rawPurchases.get(
          purchase.id
        )||{};

        return {
          ...purchase,
          reimbursementEnabled:
            Boolean(source.reimbursementEnabled),
          reimbursementPerson:
            source.reimbursementPerson||'',
          reimbursementAmount:
            Number(source.reimbursementAmount||0),
          reimbursementDueDate:
            source.reimbursementDueDate||'',
          reimbursementDebtId:
            source.reimbursementDebtId||''
        };
      });

    state.debts=(state.debts||[])
      .map(debt=>{
        const source=rawDebts.get(
          debt.id
        )||{};

        return {
          ...debt,
          sourcePurchaseId:
            source.sourcePurchaseId||'',
          autoCardReceivable:
            Boolean(source.autoCardReceivable)
        };
      });

    state.cashflows=(state.cashflows||[])
      .map(flow=>{
        const source=rawFlows.get(
          flow.id
        )||{};

        if(!source.cardReimbursementReceipt){
          return flow;
        }

        return normalizeMovement354({
          ...flow,
          ...source,
          type:'deposit',
          excludeFromIncome:true,
          counterpartyType:'cash',
          counterpartyAccountId:''
        });
      });
  }
}catch(error){
  console.warn(
    '36.7차 카드 대신 결제 데이터 복원 실패',
    error
  );
}

updatePurchaseReimbursementUI367();
renderAll();
;

/* ---- [42] v368-budget-transfer-layout-script ---- */
// ===== 36.8차: 예산 차감·수기 이체 예정·통장 배열·빈 알림 =====

// ── 카드 대신 결제: 받을 금액은 예산 사용액에서 제외 ──
function cardReimbursementBudgetExcluded368(purchase){
  if(!purchase)return 0;

  const total=Math.max(
    0,
    Number(purchase.totalAmount||0)
  );

  const debt=typeof cardReceivableDebt367==='function'
    ?cardReceivableDebt367(purchase)
    :null;

  const promised=debt
    ?Math.max(
        0,
        Number(debt.amount||0)-
        Number(debt.waivedAmount||0)
      )
    :purchase.reimbursementEnabled
      ?Math.max(
          0,
          Number(purchase.reimbursementAmount||0)
        )
      :0;

  return Math.min(total,promised);
}

function cardBudgetSpend368(purchase){
  return Math.max(
    0,
    Number(purchase?.totalAmount||0)-
    cardReimbursementBudgetExcluded368(purchase)
  );
}

// 목적자금 장부에도 카드 대신 결제의 순수 부담액만 반영
purposeMonthExpenseRows282=function(fundId,month){
  const rows=[];

  (state.purchases||[]).forEach(purchase=>{
    if(
      (purchase.budgetSource||'personal')===fundId&&
      (purchase.date||'').slice(0,7)===month
    ){
      rows.push({
        date:purchase.date||`${month}-01`,
        amount:cardBudgetSpend368(purchase),
        kind:'purchase',
        id:purchase.id,
        title:purchase.merchant||'카드 사용'
      });
    }
  });

  (state.cashflows||[]).forEach(flow=>{
    if(
      flow.type==='expense'&&
      (flow.budgetSource||'personal')===fundId&&
      (flow.date||'').slice(0,7)===month
    ){
      rows.push({
        date:flow.date||`${month}-01`,
        amount:Number(flow.amount||0),
        kind:'cashflow',
        id:flow.id,
        title:flow.description||'통장 지출'
      });
    }
  });

  return rows.sort((a,b)=>
    (a.date||'').localeCompare(b.date||'')
  );
};

purposeSpent282=function(fundId,month){
  return purposeMonthExpenseRows282(
    fundId,
    month
  ).reduce(
    (sum,row)=>sum+Number(row.amount||0),
    0
  );
};

purposeSpent=function(fundId,month){
  return purposeSpent282(fundId,month);
};

personalMonthExpense=function(month){
  const cardSpend=(state.purchases||[])
    .filter(purchase=>
      (purchase.date||'').slice(0,7)===month&&
      (purchase.budgetSource||'personal')==='personal'
    )
    .reduce(
      (sum,purchase)=>
        sum+cardBudgetSpend368(purchase),
      0
    );

  const accountSpend=(state.cashflows||[])
    .filter(flow=>
      flow.type==='expense'&&
      (flow.date||'').slice(0,7)===month&&
      (flow.budgetSource||'personal')==='personal'
    )
    .reduce(
      (sum,flow)=>sum+Number(flow.amount||0),
      0
    );

  return cardSpend+accountSpend;
};

// 일 단위 조회에서도 예산만 순수 부담액으로 다시 계산.
// 소비·카드값은 실제 결제액 전체를 그대로 유지한다.
const mainDateMetricsBefore368=mainDateMetrics361;

mainDateMetrics361=function(){
  const base=mainDateMetricsBefore368();
  if(!base)return base;

  const {month,exact}=base;

  const datedPurchases=(state.purchases||[])
    .filter(purchase=>
      (purchase.date||'').slice(0,7)===month&&
      (purchase.date||'')<=exact
    );

  const datedExpenses=(state.cashflows||[])
    .filter(flow=>
      flow.type==='expense'&&
      (flow.date||'').slice(0,7)===month&&
      (flow.date||'')<=exact
    );

  const personalSpent=
    datedPurchases
      .filter(purchase=>
        (purchase.budgetSource||'personal')==='personal'
      )
      .reduce(
        (sum,purchase)=>
          sum+cardBudgetSpend368(purchase),
        0
      )+
    datedExpenses
      .filter(flow=>
        (flow.budgetSource||'personal')==='personal'
      )
      .reduce(
        (sum,flow)=>sum+Number(flow.amount||0),
        0
      );

  const purposeSpentTotal=
    datedPurchases
      .filter(purchase=>
        (purchase.budgetSource||'personal')!=='personal'
      )
      .reduce(
        (sum,purchase)=>
          sum+cardBudgetSpend368(purchase),
        0
      )+
    datedExpenses
      .filter(flow=>
        (flow.budgetSource||'personal')!=='personal'
      )
      .reduce(
        (sum,flow)=>sum+Number(flow.amount||0),
        0
      );

  const purposeDetails=(state.purposeFunds||[])
    .filter(fund=>
      !fund.startMonth||
      fund.startMonth<=month
    )
    .map(fund=>{
      const fullUsed=purposeSpent(
        fund.id,
        month
      );

      const used=
        datedPurchases
          .filter(purchase=>
            purchase.budgetSource===fund.id
          )
          .reduce(
            (sum,purchase)=>
              sum+cardBudgetSpend368(purchase),
            0
          )+
        datedExpenses
          .filter(flow=>
            flow.budgetSource===fund.id
          )
          .reduce(
            (sum,flow)=>
              sum+Number(flow.amount||0),
            0
          );

      return {
        ...fund,
        used,
        available:
          purposeAvailable(fund,month)+
          (fullUsed-used)
      };
    });

  return {
    ...base,
    personalSpent,
    purposeSpentTotal,
    remainingBudget:
      Number(base.budgetBase||0)-
      personalSpent-
      Number(base.savingsPlanned||0),
    purposeAvailableTotal:purposeDetails.reduce(
      (sum,item)=>sum+Number(item.available||0),
      0
    ),
    purposeDetails
  };
};

// 카드 사용내역 안내에 예산 제외액 표시
const cardReimbursementLabelBefore368=
  cardReimbursementLabel367;

cardReimbursementLabel367=function(purchase){
  const original=
    cardReimbursementLabelBefore368(purchase);

  if(!original)return '';

  const excluded=
    cardReimbursementBudgetExcluded368(purchase);

  return `${original} · 예산 제외 ${won(excluded)}`;
};

// ── 통장 카드마다 잘못 추가된 '이체 예정' 버튼 제거 ──
const accountCardHtmlBefore368=accountCardHtml;


// ── 모든 통장의 잔액 예상에서 음수가 되면 자동 보충 안내 ──
// 카드 결제통장 여부에 한정하지 않아 카카오 마이너스통장도 동일하게 표시한다.
const accountTimelineBefore368=
  accountTimeline280;

accountTimeline280=function(accountId,month){
  const timeline=accountTimelineBefore368(
    accountId,
    month
  );

  let episodeMaxNeed=0;

  (timeline.days||[]).forEach(day=>{
    const cumulativeNeed=Math.max(
      0,
      -Number(day.balance||0)
    );

    if(cumulativeNeed===0){
      episodeMaxNeed=0;
    }

    day.cumulativeNeed=cumulativeNeed;
    day.topupNeed=Math.max(
      0,
      cumulativeNeed-episodeMaxNeed
    );
    episodeMaxNeed=Math.max(
      episodeMaxNeed,
      cumulativeNeed
    );

    if(!Array.isArray(day.outflowLabels)){
      day.outflowLabels=(day.items||[])
        .filter(item=>
          Number(item.amount||0)<0
        )
        .map(item=>item.label);
    }
  });

  timeline.firstTopupNeed=
    (timeline.days||[])
      .find(day=>day.topupNeed>0)||
    null;

  return timeline;
};

// ── 수기 이체 예정 직접 등록 ──
function manualTransferAccountOptions368(
  selected=''
){
  return (state.accounts||[])
    .map(account=>`
      <option value="${esc(account.id)}"
        ${account.id===selected?'selected':''}>
        ${esc(account.name)} ·
        ${signedWon279(accountBalance(account.id))}
      </option>
    `)
    .join('');
}

function fillManualTransferAccounts368(){
  const source=document.getElementById(
    'manualTransferSource368'
  );
  const target=document.getElementById(
    'manualTransferTarget368'
  );

  if(!source||!target)return;

  const oldSource=source.value;
  const oldTarget=target.value;

  source.innerHTML=
    manualTransferAccountOptions368(
      oldSource
    );

  const sourceId=
    source.value||
    state.accounts?.[0]?.id||
    '';

  const targets=(state.accounts||[])
    .filter(account=>account.id!==sourceId);

  target.innerHTML=targets
    .map(account=>`
      <option value="${esc(account.id)}"
        ${account.id===oldTarget?'selected':''}>
        ${esc(account.name)} ·
        ${signedWon279(accountBalance(account.id))}
      </option>
    `)
    .join('');

  if(
    oldTarget&&
    targets.some(account=>
      account.id===oldTarget
    )
  ){
    target.value=oldTarget;
  }
}

function updateManualTransferPreview368(){
  const source=accountById(
    document.getElementById(
      'manualTransferSource368'
    )?.value
  );
  const target=accountById(
    document.getElementById(
      'manualTransferTarget368'
    )?.value
  );
  const date=document.getElementById(
    'manualTransferDate368'
  )?.value||'예정일 미정';
  const amount=parseMoney(
    document.getElementById(
      'manualTransferAmount368'
    )?.value||0
  );
  const preview=document.getElementById(
    'manualTransferPreview368'
  );

  if(!preview)return;

  preview.innerHTML=
    `<b>${esc(source?.name||'보내는 통장')} → `+
    `${esc(target?.name||'받는 통장')}</b><br>`+
    `${esc(String(date))} · ${won(amount)}<br>`+
    `완료 처리 전에는 실제 잔액에 반영되지 않고, `+
    `예정일이 되면 최상단 이체 알림에 표시됩니다.`;
}

function openManualTransfer368(){
  if((state.accounts||[]).length<2){
    alert(
      '이체 예정을 등록하려면 통장을 두 개 이상 등록해주세요.'
    );
    return;
  }

  const form=document.getElementById(
    'manualTransferForm368'
  );
  form?.reset();

  fillManualTransferAccounts368();

  const date=document.getElementById(
    'manualTransferDate368'
  );
  if(date)date.value=today();

  const amount=document.getElementById(
    'manualTransferAmount368'
  );
  if(amount)amount.value='';

  const memo=document.getElementById(
    'manualTransferMemo368'
  );
  if(memo)memo.value='';

  installMoneyInputs();
  updateManualTransferPreview368();
  openDialog('manualTransferModal368');
}

document.getElementById(
  'manualTransferSource368'
)?.addEventListener('change',()=>{
  fillManualTransferAccounts368();
  updateManualTransferPreview368();
});

[
  'manualTransferTarget368',
  'manualTransferDate368'
].forEach(id=>{
  document.getElementById(id)
    ?.addEventListener(
      'change',
      updateManualTransferPreview368
    );
});

document.getElementById(
  'manualTransferAmount368'
)?.addEventListener(
  'input',
  updateManualTransferPreview368
);

document.getElementById(
  'manualTransferMemo368'
)?.addEventListener(
  'input',
  updateManualTransferPreview368
);

document.getElementById(
  'manualTransferForm368'
)?.addEventListener(
  'submit',
  event=>{
    event.preventDefault();
    event.stopImmediatePropagation();

    const source=document.getElementById(
      'manualTransferSource368'
    )?.value||'';
    const target=document.getElementById(
      'manualTransferTarget368'
    )?.value||'';
    const date=document.getElementById(
      'manualTransferDate368'
    )?.value||'';
    const amount=Math.max(
      0,
      parseMoney(
        document.getElementById(
          'manualTransferAmount368'
        )?.value||0
      )
    );
    const memo=document.getElementById(
      'manualTransferMemo368'
    )?.value.trim()||'';

    if(
      !source||
      !target||
      source===target||
      !date||
      amount<=0
    ){
      alert(
        '보내는 통장·받는 통장·예정일·금액을 확인해주세요.'
      );
      return;
    }

    state.cashflows.push({
      id:uid('flow'),
      type:'transfer',
      date,
      accountId:source,
      targetAccountId:target,
      description:'수기 이체 예정',
      amount,
      majorCategoryId:'',
      subCategoryId:'',
      majorCategory:'',
      subCategory:'',
      memo:
        memo||
        `${accountById(source)?.name||'통장'}에서 `+
        `${accountById(target)?.name||'통장'}으로 이체`,
      plannedTopup:true,
      plannedCompleted:false,
      plannedCompletedDate:'',
      cardBillingMonth:date.slice(0,7),
      overdraftPriorityMode:'manual',
      manualScheduledTransfer368:true
    });

    closeDialog('manualTransferModal368');
    saveState();
  },
  true
);

// ── 이체가 없는 날에도 최상단에 알림 없음 표시 ──
const renderTransferReminderBefore368=
  renderTransferReminder365;

renderTransferReminder365=function(){
  renderTransferReminderBefore368();

  const box=document.getElementById(
    'transferReminder365'
  );
  const title=document.getElementById(
    'transferReminderTitle365'
  );
  const sub=document.getElementById(
    'transferReminderSub365'
  );
  const count=document.getElementById(
    'transferReminderCount365'
  );
  const pendingGroup=document.getElementById(
    'transferReminderPendingGroup366'
  );
  const completedGroup=document.getElementById(
    'transferReminderCompletedGroup366'
  );

  if(!box)return;

  const pending=duePlannedTransfers365();
  const completed=completedTodayTransfers366();

  const none=
    pending.length===0&&
    completed.length===0;

  box.classList.toggle(
    'no-transfer-alert-368',
    none
  );

  if(!none)return;

  box.hidden=false;
  box.classList.remove(
    'overdue-365',
    'completed-only-366'
  );

  if(title){
    title.textContent='이체 알림 없음';
  }
  if(sub){
    sub.textContent=
      '오늘 예정되거나 오늘 완료한 이체가 없습니다.';
  }
  if(count){
    count.textContent='0건';
  }
  if(pendingGroup){
    pendingGroup.hidden=true;
  }
  if(completedGroup){
    completedGroup.hidden=true;
  }
};

renderAll();
;

