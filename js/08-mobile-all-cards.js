/*! 가계부 스크립트: 08-mobile-all-cards — 통장 빠른버튼·소득 무결성·모바일 레이아웃·All 카드 행·PC 표·탭 순서·통장내역 삭제(v372~v387) */
/* ---- [43] v372-account-quick-placement-script ---- */
// ===== 37.8차: 통장 카드 구조를 최종 재구성 =====
accountCardHtml=function(account,manage=false){
  const month=document.getElementById('mainMonth')?.value||currentMonth();
  const projection=accountProjection279(account.id,month);
  const limitText=isOverdraftAccount280(account)
    ?` · 한도 ${overdraftLimit280(account)?won(overdraftLimit280(account)):'미설정'}`
    :'';

  const quick=manage?`
    <span class="account-quick-group-355 account-quick-top-372">
      <button type="button" class="small-btn" onclick="event.stopPropagation();openCashflowForAccount355('deposit','${account.id}')">입금</button>
      <button type="button" class="small-btn" onclick="event.stopPropagation();openCashflowForAccount355('withdrawal','${account.id}')">출금</button>
      <button type="button" class="small-btn" onclick="event.stopPropagation();openCashflowForAccount355('expense','${account.id}')">지출</button>
      <button type="button" class="small-btn" onclick="event.stopPropagation();openCashflowForAccount355('income','${account.id}')">소득</button>
      <button type="button" class="small-btn" onclick="event.stopPropagation();openTransferForAccount360('${account.id}')">이체</button>
    </span>`:'';

  const actions=manage?`
    <div class="line-row-actions account-quick-actions-355">
      <button type="button" class="small-btn" onclick="event.stopPropagation();openAccountHistory364('${account.id}')">거래내역</button>
      <button type="button" class="small-btn" onclick="event.stopPropagation();editAccount('${account.id}')">수정</button>
      <button type="button" class="small-btn danger" onclick="event.stopPropagation();deleteAccount('${account.id}')">삭제</button>
    </div>`:'<div class="line-row-actions"></div>';

  return `
    <div class="line-row account-projection-click-279"
      role="button" tabindex="0"
      onclick='openAccountBalanceProjection279(${JSON.stringify(account.id)},${JSON.stringify(month)})'
      onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click()}">
      <div class="line-row-title">
        <span class="color-dot" style="background:${safeColor(account.color)}"></span>
        ${esc(account.name)}
        <span class="badge card">${esc(account.accountType==='cash'?'현금계좌':account.bank||'통장')}</span>
      </div>
      <div class="line-row-value">${signedWon279(projection.current)}</div>
      <div class="line-row-meta">
        미반영 ${projection.pending.length}건 · 카드값 포함 · 반영 후 ${signedWon279(projection.projected)}${limitText}${account.memo?` · ${esc(account.memo)}`:''}
      </div>
      ${quick}
      ${actions}
    </div>`;
};
;

/* ---- [44] v378-income-integrity-audit-script ---- */
// ===== 37.8차: 받을 돈 정산의 소득 오집계 방지 + 기존 데이터 자동 교정 =====
function normalizeGeneratedCashflows378(targetState){
  const target=targetState||state;
  const debts=new Map(
    (Array.isArray(target.debts)?target.debts:[])
      .map(debt=>[debt.id,debt])
  );
  let changed=0;

  (Array.isArray(target.cashflows)?target.cashflows:[])
    .forEach(flow=>{
      const debt=flow.debtId?debts.get(flow.debtId):null;
      let desiredType='';
      let settlementKind='';

      if(flow.debtPaymentId&&debt){
        desiredType=debt.type==='payable'?'withdrawal':'deposit';
        settlementKind=debt.type==='payable'?'payable':'receivable';
      }else if(
        flow.cardReimbursementReceipt||
        flow.purposeReceiptId||
        (flow.type==='income'&&flow.excludeFromIncome)
      ){
        desiredType='deposit';
      }

      if(!desiredType)return;

      const set=(key,value)=>{
        if(flow[key]!==value){
          flow[key]=value;
          changed+=1;
        }
      };

      set('type',desiredType);
      set('excludeFromIncome',desiredType==='deposit');

      if(settlementKind){
        set('debtSettlementKind378',settlementKind);
        set('debtSettlementPerson378',debt?.person||'상대방');
      }

      if(
        settlementKind||
        flow.cardReimbursementReceipt||
        flow.purposeReceiptId
      ){
        set('majorCategoryId','');
        set('subCategoryId','');
        set('majorCategory','');
        set('subCategory','');
      }
    });

  return changed;
}

const normalizeStateBefore378=normalizeState;
normalizeState=function(raw){
  const normalized=normalizeStateBefore378(raw);
  normalizeGeneratedCashflows378(normalized);
  return normalized;
};

const saveStateBefore378=saveState;
saveState=function(){
  normalizeGeneratedCashflows378(state);
  return saveStateBefore378();
};

const movementCounterpartyNameBefore378=movementCounterpartyName354;
movementCounterpartyName354=function(flow){
  if(flow?.debtSettlementKind378){
    return `금전 정산 · ${flow.debtSettlementPerson378||'상대방'}`;
  }
  if(flow?.purposeReceiptId){
    return '목적자금 충전';
  }
  return movementCounterpartyNameBefore378(flow);
};

const statsEntriesBefore378=statsEntries;
statsEntries=function(type,start,end){
  if(type!=='income'){
    return statsEntriesBefore378(type,start,end);
  }
  return (state.cashflows||[])
    .filter(flow=>
      flow.type==='income'&&
      !flow.excludeFromIncome&&
      flow.date>=start&&
      flow.date<=end
    )
    .map(flow=>({
      date:flow.date,
      major:flow.majorCategory||'미분류',
      sub:flow.subCategory||'미분류',
      icon:categoryById(flow.majorCategoryId)?.icon||
        iconForCategory('income',flow.majorCategory),
      amount:Number(flow.amount||0),
      title:flow.description,
      kind:'cashflow',
      id:flow.id
    }));
};

function dataIntegrityAudit378(){
  const issues=[];
  const debts=new Map((state.debts||[]).map(debt=>[debt.id,debt]));
  (state.cashflows||[]).forEach(flow=>{
    const debt=flow.debtId?debts.get(flow.debtId):null;
    if(flow.debtPaymentId&&debt){
      const expected=debt.type==='payable'?'withdrawal':'deposit';
      if(flow.type!==expected){
        issues.push({
          code:'DEBT_SETTLEMENT_TYPE',
          flowId:flow.id,
          expected,
          actual:flow.type
        });
      }
    }
    if(flow.excludeFromIncome&&flow.type==='income'){
      issues.push({
        code:'EXCLUDED_INCOME_STILL_INCOME',
        flowId:flow.id
      });
    }
  });
  return issues;
}
window.dataIntegrityAudit378=dataIntegrityAudit378;

const corrected378=normalizeGeneratedCashflows378(state);
if(corrected378>0){
  saveStateBefore378();
}
;

/* ---- [45] v379-mobile-layout-fix-script ---- */
// ===== 37.9차: 모바일 통장 상단 공용 버튼 + All 카드 상단 관리버튼 + 검색 유형 단독 검색 =====
function openAccountQuickAction379(type){
  openCashflowModal(type);
  requestAnimationFrame(()=>{
    if(typeof updateCashflowUI==='function'){
      updateCashflowUI();
    }
    const title=document.getElementById('cashflowModalTitle');
    const labelMap={
      deposit:'통장 입금 입력',
      withdrawal:'통장 출금 입력',
      expense:'직접 지출 입력',
      income:'소득 입력',
      transfer:'통장 이체 입력'
    };
    if(title&&labelMap[type]){
      title.textContent=labelMap[type];
    }
    const accountSelect=document.getElementById('cashflowAccount');
    if(accountSelect&&!accountSelect.value){
      accountSelect.focus();
    }
  });
}

function ensureAccountTopQuickBar379(){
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
    </div>
    <div class="account-top-quick-actions-379">
      <button type="button" class="small-btn" onclick="openAccountQuickAction379('deposit')">입금</button>
      <button type="button" class="small-btn" onclick="openAccountQuickAction379('withdrawal')">출금</button>
      <button type="button" class="small-btn" onclick="openAccountQuickAction379('expense')">지출</button>
      <button type="button" class="small-btn" onclick="openAccountQuickAction379('income')">소득</button>
      <button type="button" class="small-btn" onclick="openAccountQuickAction379('transfer')">이체</button>
    </div>`;
}

const accountCardHtmlBefore379=accountCardHtml;

const renderAccountsBefore379=renderAccounts;
renderAccounts=function(){
  renderAccountsBefore379();
  ensureAccountTopQuickBar379();
};

const renderAllBefore379=renderAll;
renderAll=function(){
  renderAllBefore379();
  ensureAccountTopQuickBar379();
};

function enableGlobalSearchTypeOnly379(){
  const typeSelect=document.getElementById('globalSearchType');
  if(typeSelect&&!typeSelect.dataset.typeOnly379){
    typeSelect.dataset.typeOnly379='1';
    typeSelect.addEventListener('change',()=>{
      renderGlobalSearch();
    });
  }
}

enableGlobalSearchTypeOnly379();
renderAll();
;

/* ---- [46] v380-all-card-row-layout-script ---- */
// ===== 38차: 카드·통장 행에 결제정보를 함께 배치해 빈 공간 제거 =====
allTableHtml310=function(rows,{compact=false}={}){
  if(!rows.length){
    return '<div class="empty">선택한 달의 소득·통장 입출금·소비 내역이 없습니다.</div>';
  }

  return `<div class="table-wrap"><table>
    <thead><tr>
      <th>날짜</th><th>구분</th><th>카드·통장</th><th>항목</th>
      <th>분류·거래처</th><th>금액</th>${compact?'':'<th>관리</th>'}<th>메모</th><th>상세</th>
    </tr></thead>
    <tbody>${rows.map(row=>{
      const raw=row.raw||{};
      const isCard=row.kind==='card';
      const isIncome=row.flowType==='income';
      const isDeposit=row.flowType==='deposit';
      const isWithdrawal=row.flowType==='withdrawal';
      const editorKind=isCard?'purchase':'cashflow';

      const badgeClass=isIncome
        ?'income'
        :isDeposit
          ?'deposit-353'
          :isWithdrawal
            ?'withdrawal-354'
            :isCard
              ?'card'
              :'expense';

      const kindText=isIncome
        ?'소득'
        :isDeposit
          ?'통장입금'
          :isWithdrawal
            ?'통장출금'
            :isCard
              ?'카드지출'
              :'통장지출';

      const sourceBadge=`<span class="badge ${isCard?'card':'transfer'}" style="border-left:4px solid ${row.sourceColor}">${esc(row.sourceName)}</span>`;

      const recurring=raw.recurringItemId
        ?`<div class="generated-note">매월 ${isIncome?'고정수입':isCard?'카드 고정지출':'통장 고정지출'} 반영</div>`
        :'';

      const cardMeta=isCard
        ?`${Number(raw.installmentMonths||1)>1?Number(raw.installmentMonths)+'개월 할부':'일시불'}${(raw.schedules||[]).length?' · '+(raw.schedules||[]).map(schedule=>`${schedule.billingMonth} ${won(schedule.amount)}`).join(' / '):''}`
        :'';

      const settleMeta=!isCard&&raw.settled
        ?`${isIncome||isDeposit?'입금':'출금'} 확인 ${esc(raw.settledDate||raw.date||'')}`
        :'';

      const movementMeta=isDeposit||isWithdrawal
        ?`${row.counterpartyName354||'거래처 미지정'} · ${isDeposit?'소득 제외':'지출 제외'}`
        :'';

      const sourceMeta=[
        cardMeta,
        settleMeta,
        movementMeta,
        row.movementBreakdown354,
        row.memo
      ].filter(Boolean).join(' · ');

      const positive=isIncome||isDeposit;
      const amountClass=isIncome
        ?'all-flow-positive-310'
        :isDeposit
          ?'all-flow-deposit-353'
          :isWithdrawal
            ?'all-flow-withdrawal-354'
            :'all-flow-negative-310';
      const signedAmount=`${positive?'+':'-'}${won(row.amount)}`;

      const categoryText=isDeposit||isWithdrawal
        ?`${raw.debtOrigin4848===true?'금전거래':raw.counterpartyType==='investment'?investmentTypeLabel353(raw.investmentType):raw.counterpartyType==='temporary'?'임시계정':raw.counterpartyType==='external'?'외부입금':raw.counterpartyType==='loan'?'대출 원금상환':'현금계좌'} · ${esc(row.counterpartyName354||'미지정')}`
        :categoryDisplay(row.major,row.sub,row.majorId);

      const actions=isCard
        ?`<button type="button" class="small-btn" onclick="event.stopPropagation();editPurchase('${row.id}')">수정</button><button type="button" class="small-btn danger" onclick="event.stopPropagation();deletePurchase('${row.id}')">삭제</button>`
        :`<button type="button" class="small-btn" onclick="event.stopPropagation();editCashflow('${row.id}')">수정</button><button type="button" class="small-btn danger" onclick="event.stopPropagation();deleteCashflow('${row.id}')">삭제</button>`;

      return `<tr class="editable-row-277" tabindex="0" role="button"
        onclick='openDetailEditor277(${JSON.stringify(editorKind)},${JSON.stringify(row.id)})'
        onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click()}">
        <td data-label="날짜">${esc(row.date)}</td>
        <td data-label="구분"><span class="badge ${badgeClass}">${kindText}</span></td>
        <td data-label="카드·통장">
          <span class="all-source-main-380">${sourceBadge}</span>
          ${sourceMeta?`<span class="all-source-meta-380">${esc(sourceMeta)}</span>`:''}
        </td>
        <td data-label="항목"><b>${esc(row.title)}</b>${recurring}</td>
        <td data-label="분류·거래처">${categoryText}</td>
        <td data-label="금액" class="amount ${amountClass}">${signedAmount}</td>
        ${compact?'':`<td data-label="관리">${actions}</td>`}
      </tr>`;
    }).join('')}</tbody>
  </table></div>`;
};
monthlySpendingTableHtml275=allTableHtml310;
renderPurchases();
;

/* ---- [47] v381-all-card-inline-item-script ---- */
// ===== 38.1차: 항목은 라벨 옆에, 긴 설명은 맨아랫줄 =====
allTableHtml310=function(rows,{compact=false}={}){
  if(!rows.length){
    return '<div class="empty">선택한 달의 소득·통장 입출금·소비 내역이 없습니다.</div>';
  }

  return `<div class="table-wrap"><table>
    <thead><tr>
      <th>날짜</th><th>구분</th><th>카드·통장</th><th>항목</th>
      <th>분류·거래처</th><th>금액</th>${compact?'':'<th>관리</th>'}<th>메모</th>
    </tr></thead>
    <tbody>${rows.map(row=>{
      const raw=row.raw||{};
      const isCard=row.kind==='card';
      const isIncome=row.flowType==='income';
      const isDeposit=row.flowType==='deposit';
      const isWithdrawal=row.flowType==='withdrawal';
      const editorKind=isCard?'purchase':'cashflow';

      const badgeClass=isIncome
        ?'income'
        :isDeposit
          ?'deposit-353'
          :isWithdrawal
            ?'withdrawal-354'
            :isCard
              ?'card'
              :'expense';

      const kindText=isIncome
        ?'소득'
        :isDeposit
          ?'통장입금'
          :isWithdrawal
            ?'통장출금'
            :isCard
              ?'카드지출'
              :'통장지출';

      const sourceBadge=`<span class="badge ${isCard?'card':'transfer'}" style="border-left:4px solid ${row.sourceColor}">${esc(row.sourceName)}</span>`;

      const recurring=raw.recurringItemId
        ?`<div class="generated-note">매월 ${isIncome?'고정수입':isCard?'카드 고정지출':'통장 고정지출'} 반영</div>`
        :'';

      const cardMeta=isCard
        ?`${Number(raw.installmentMonths||1)>1?Number(raw.installmentMonths)+'개월 할부':'일시불'}${(raw.schedules||[]).length?' · '+(raw.schedules||[]).map(schedule=>`${schedule.billingMonth} ${won(schedule.amount)}`).join(' / '):''}`
        :'';

      const settleMeta=!isCard&&raw.settled
        ?`${isIncome||isDeposit?'입금':'출금'} 확인 ${esc(raw.settledDate||raw.date||'')}`
        :'';

      const movementMeta=isDeposit||isWithdrawal
        ?`${row.counterpartyName354||'거래처 미지정'} · ${isDeposit?'소득 제외':'지출 제외'}`
        :'';

      const sourceMeta=[cardMeta, settleMeta].filter(Boolean).join(' · ');
      const bottomMeta=[movementMeta, row.movementBreakdown354, row.memo].filter(Boolean).join(' · ');

      const positive=isIncome||isDeposit;
      const amountClass=isIncome
        ?'all-flow-positive-310'
        :isDeposit
          ?'all-flow-deposit-353'
          :isWithdrawal
            ?'all-flow-withdrawal-354'
            :'all-flow-negative-310';
      const signedAmount=`${positive?'+':'-'}${won(row.amount)}`;

      const categoryText=isDeposit||isWithdrawal
        ?`${raw.debtOrigin4848===true?'금전거래':raw.counterpartyType==='investment'?investmentTypeLabel353(raw.investmentType):raw.counterpartyType==='temporary'?'임시계정':raw.counterpartyType==='external'?'외부입금':raw.counterpartyType==='loan'?'대출 원금상환':'현금계좌'} · ${esc(row.counterpartyName354||'미지정')}`
        :categoryDisplay(row.major,row.sub,row.majorId);

      const actions=isCard
        ?`<button type="button" class="small-btn" onclick="event.stopPropagation();editPurchase('${row.id}')">수정</button><button type="button" class="small-btn danger" onclick="event.stopPropagation();deletePurchase('${row.id}')">삭제</button>`
        :`<button type="button" class="small-btn" onclick="event.stopPropagation();editCashflow('${row.id}')">수정</button><button type="button" class="small-btn danger" onclick="event.stopPropagation();deleteCashflow('${row.id}')">삭제</button>`;

      return `<tr class="editable-row-277" tabindex="0" role="button"
        onclick='openDetailEditor277(${JSON.stringify(editorKind)},${JSON.stringify(row.id)})'
        onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click()}">
        <td data-label="날짜">${esc(row.date)}</td>
        <td data-label="구분"><span class="badge ${badgeClass}">${kindText}</span></td>
        <td data-label="카드·통장">
          <span class="all-source-main-380">${sourceBadge}</span>
          ${sourceMeta?`<span class="all-source-meta-380">${esc(sourceMeta)}</span>`:''}
        </td>
        <td data-label="항목"><b>${esc(row.title)}</b>${recurring}</td>
        <td data-label="분류·거래처">${categoryText}</td>
        <td data-label="금액" class="amount ${amountClass}">${signedAmount}</td>
        ${compact?'':`<td data-label="관리">${actions}</td>`}
        ${bottomMeta?`<td data-label="메모">${esc(bottomMeta)}</td>`:`<td data-label="메모"></td>`}
      </tr>`;
    }).join('')}</tbody>
  </table></div>`;
};
monthlySpendingTableHtml275=allTableHtml310;
renderPurchases();
;

/* ---- [48] v382-account-history-edit-script ---- */
// ===== 38.2차: 통장 거래내역에서 수정 가능한 내역은 클릭해 수정 =====
renderAccountHistory364();
;

/* ---- [49] v385-desktop-horizontal-scroll-script ---- */
// ===== 38.5차: PC All 표 상단 가로 스크롤바 동기화 =====
function installAllTableTopScroll385(){
  const host=document.getElementById('purchaseTable');
  const wrap=host?.querySelector('.table-wrap');
  const table=wrap?.querySelector('table');
  if(!host||!wrap||!table)return;

  let topScroll=host.querySelector('.all-table-top-scroll-385');
  if(!topScroll){
    topScroll=document.createElement('div');
    topScroll.className='all-table-top-scroll-385';
    topScroll.setAttribute('aria-label','All 표 좌우 이동');
    topScroll.innerHTML='<div class="all-table-top-scroll-inner-385"></div>';
    host.insertBefore(topScroll,wrap);
  }

  const inner=topScroll.querySelector('.all-table-top-scroll-inner-385');
  const syncWidth=()=>{
    if(inner){
      inner.style.width=`${Math.max(table.scrollWidth,wrap.clientWidth)}px`;
    }
    if(topScroll.scrollLeft!==wrap.scrollLeft){
      topScroll.scrollLeft=wrap.scrollLeft;
    }
  };

  if(topScroll.dataset.bound385!=='1'){
    topScroll.dataset.bound385='1';
    let syncing=false;
    topScroll.addEventListener('scroll',()=>{
      if(syncing)return;
      syncing=true;
      wrap.scrollLeft=topScroll.scrollLeft;
      syncing=false;
    },{passive:true});
    wrap.addEventListener('scroll',()=>{
      if(syncing)return;
      syncing=true;
      topScroll.scrollLeft=wrap.scrollLeft;
      syncing=false;
    },{passive:true});
  }

  requestAnimationFrame(syncWidth);
  setTimeout(syncWidth,80);
}

const renderPurchasesBefore385=renderPurchases;
renderPurchases=function(){
  const result=renderPurchasesBefore385();
  installAllTableTopScroll385();
  return result;
};

window.addEventListener('resize',()=>{
  installAllTableTopScroll385();
});

installAllTableTopScroll385();
;

/* ---- [50] v386-tab-order-script ---- */
// ===== 38.6차: 탭 순서를 설정 화면에서 직접 변경 =====
const TAB_ORDER_DEFAULT_386=[
  'purchases','accounts','recurring','payments','loans','investments',
  'debts','budget','statistics','smart','settings'
];
const TAB_ORDER_LABELS_386={
  purchases:'All',
  accounts:'통장',
  recurring:'고정내역',
  payments:'카드',
  loans:'대출,저축',
  investments:'투자',
  debts:'금전거래',
  budget:'예산',
  statistics:'분류,통계',
  smart:'검색,자산비서',
  settings:'백업,설정'
};

function normalizedTabOrder386(order){
  const valid=new Set(TAB_ORDER_DEFAULT_386);
  const clean=[];
  (Array.isArray(order)?order:[]).forEach(id=>{
    if(valid.has(id)&&!clean.includes(id))clean.push(id);
  });
  TAB_ORDER_DEFAULT_386.forEach(id=>{
    if(!clean.includes(id))clean.push(id);
  });
  return clean;
}

function getTabOrder386(){
  ensureV9State();
  const current=normalizedTabOrder386(state.preferences.tabOrder);
  if(!Array.isArray(state.preferences.tabOrder)||
     current.join('|')!==state.preferences.tabOrder.join('|')){
    state.preferences.tabOrder=current;
  }
  return current;
}

function applyTabOrder386(){
  const order=getTabOrder386();
  const desktop=document.querySelector('nav.tabs');
  const mobile=document.querySelector('nav.bottom-nav');
  order.forEach(id=>{
    const desktopButton=desktop?.querySelector(`[data-tab="${id}"]`);
    const mobileButton=mobile?.querySelector(`[data-tab="${id}"]`);
    if(desktopButton)desktop.appendChild(desktopButton);
    if(mobileButton)mobile.appendChild(mobileButton);
  });
}

function saveTabOrder386(order){
  ensureV9State();
  state.preferences.tabOrder=normalizedTabOrder386(order);
  safeStateLocalWrite476();
  if(typeof scheduleCloudSave==='function')scheduleCloudSave();
  applyTabOrder386();
  renderTabOrderSettings386();
}

function moveTabOrder386(id,direction){
  const order=[...getTabOrder386()];
  const index=order.indexOf(id);
  const target=index+direction;
  if(index<0||target<0||target>=order.length)return;
  [order[index],order[target]]=[order[target],order[index]];
  saveTabOrder386(order);
}

function resetTabOrder386(){
  saveTabOrder386(TAB_ORDER_DEFAULT_386);
}

function putAccountsNextToAll386(){
  const order=[...getTabOrder386()].filter(id=>id!=='accounts');
  const allIndex=order.indexOf('purchases');
  order.splice(allIndex>=0?allIndex+1:0,0,'accounts');
  saveTabOrder386(order);
}

let draggedTab386='';
function startTabDrag386(event,id){
  draggedTab386=id;
  event.currentTarget.classList.add('dragging-386');
  event.dataTransfer.effectAllowed='move';
  event.dataTransfer.setData('text/plain',id);
}
function endTabDrag386(event){
  event.currentTarget.classList.remove('dragging-386');
  draggedTab386='';
}
function dropTabOrder386(event,targetId){
  event.preventDefault();
  const sourceId=draggedTab386||event.dataTransfer.getData('text/plain');
  if(!sourceId||sourceId===targetId)return;
  const order=[...getTabOrder386()];
  const sourceIndex=order.indexOf(sourceId);
  const targetIndex=order.indexOf(targetId);
  if(sourceIndex<0||targetIndex<0)return;
  order.splice(sourceIndex,1);
  order.splice(targetIndex,0,sourceId);
  saveTabOrder386(order);
}

function renderTabOrderSettings386(){
  const box=document.getElementById('tabOrderSettings386');
  if(!box)return;
  const order=getTabOrder386();
  const list=box.querySelector('#tabOrderList386');
  if(!list)return;
  list.innerHTML=order.map((id,index)=>`
    <div class="tab-order-row-386" draggable="true"
      ondragstart="startTabDrag386(event,'${id}')"
      ondragend="endTabDrag386(event)"
      ondragover="event.preventDefault()"
      ondrop="dropTabOrder386(event,'${id}')">
      <span class="tab-order-number-386" title="PC에서는 끌어서 이동">${index+1}</span>
      <span class="tab-order-label-386">${TAB_ORDER_LABELS_386[id]||id}</span>
      <span class="tab-order-actions-386">
        <button type="button" class="small-btn" aria-label="위로 이동"
          onclick="moveTabOrder386('${id}',-1)" ${index===0?'disabled':''}>↑</button>
        <button type="button" class="small-btn" aria-label="아래로 이동"
          onclick="moveTabOrder386('${id}',1)" ${index===order.length-1?'disabled':''}>↓</button>
      </span>
    </div>`).join('');
}

function installTabOrderSettings386(){
  const grid=document.querySelector('#settings .settings-grid');
  if(!grid)return;
  let box=document.getElementById('tabOrderSettings386');
  if(!box){
    box=document.createElement('div');
    box.id='tabOrderSettings386';
    box.className='settings-box';
    box.innerHTML=`
      <h3>탭 순서 설정</h3>
      <div class="tab-order-note-386">
        위·아래 버튼으로 순서를 바꾸면 PC 상단 탭과 모바일 하단 메뉴에 바로 적용됩니다.
        PC에서는 번호를 끌어서 이동할 수도 있습니다.
      </div>
      <div class="tab-order-list-386" id="tabOrderList386"></div>
      <div class="tab-order-footer-386">
        <button type="button" class="small-btn primary" onclick="putAccountsNextToAll386()">통장 All 옆으로</button>
        <button type="button" class="small-btn" onclick="resetTabOrder386()">기본 순서로 초기화</button>
      </div>`;
    grid.insertBefore(box,grid.firstChild);
  }
  renderTabOrderSettings386();
}

const renderAllBefore386=renderAll;
renderAll=function(){
  renderAllBefore386();
  applyTabOrder386();
  installTabOrderSettings386();
};

// 38.6차의 최초 기본값은 통장,카드관리를 All 바로 옆에 둡니다.
ensureV9State();
if(!Array.isArray(state.preferences.tabOrder)||!state.preferences.tabOrder.length){
  state.preferences.tabOrder=[...TAB_ORDER_DEFAULT_386];
  safeStateLocalWrite476();
  if(typeof scheduleCloudSave==='function')scheduleCloudSave();
}
applyTabOrder386();
installTabOrderSettings386();
renderAll();
;

/* ---- [51] v387-account-history-delete-script ---- */
// ===== 38.7차: 통장 거래내역 클릭 수정 + 개별 삭제 버튼 =====
accountHistoryRowHtml364=function(row){
  const editable=Boolean(row&&row.editable&&row.id);
  const clickAttrs=editable
    ?` role="button" tabindex="0" class="account-history-row-364 account-history-editable-382"
        onclick="editCashflow('${row.id}')"
        onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();editCashflow('${row.id}')}"
        title="행을 누르면 수정할 수 있습니다."`
    :' class="account-history-row-364"';

  const deleteButton=editable
    ?`<button type="button"
        class="small-btn danger account-history-delete-387"
        onclick="event.stopPropagation();deleteCashflow('${row.id}')"
        title="이 거래 삭제">삭제</button>`
    :'';

  return `
    <div${clickAttrs}>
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
      <span class="account-history-change-364 ${row.amount>=0?'positive':'negative'}">
        ${row.amount>=0?'+':'-'}${won(Math.abs(row.amount))}
      </span>
      <span class="account-history-balance-364">
        잔액 ${signedWon279(row.balanceAfter)}
      </span>
      ${deleteButton}
    </div>`;
};
renderAccountHistory364();
;

