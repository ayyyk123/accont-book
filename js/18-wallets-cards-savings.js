/*! 가계부 스크립트: 18-wallets-cards-savings — 상품권 지갑·명세서 변경이력·자동충전·카드취소·청구할인·예산 마감·고정저축(v4751~v4776) */
/* ---- [141] v4751-wallet-giftcard-script ---- */
/* ===== 47.76차: 현금·상품권 잔액 + 상품권 지출수단 ===== */
(function(){
  const VERSION4751='51';
  const GIFT_CARD_ACCOUNT_ID_4751='__giftcard__';
  const GIFT_CARD_NAME_4751='상품권';

  function giftCardAccount4751(){
    return {id:GIFT_CARD_ACCOUNT_ID_4751,name:GIFT_CARD_NAME_4751,bank:'',accountType:'giftcard',initialBalance:0,virtual4751:true};
  }

  // 다른 후속 코드에서 accountById가 다시 감싸져도 상품권 조회는 유지합니다.
  if(typeof accountById==='function'){
    const beforeAccountById4751=accountById;
    accountById=function(id){
      if(id===GIFT_CARD_ACCOUNT_ID_4751)return giftCardAccount4751();
      return beforeAccountById4751(id);
    };
  }

  function ensureGiftCardOption4751(select){
    if(!select)return;
    let option=select.querySelector(`option[value="${GIFT_CARD_ACCOUNT_ID_4751}"]`);
    if(!option){
      option=document.createElement('option');
      option.value=GIFT_CARD_ACCOUNT_ID_4751;
      option.textContent=GIFT_CARD_NAME_4751;
      select.appendChild(option);
    }
    return option;
  }

  function giftCardBalance4751(){
    try{
      if(typeof accountBalance==='function')return Number(accountBalance(GIFT_CARD_ACCOUNT_ID_4751)||0);
    }catch(error){console.warn('47.61 상품권 잔액 계산 오류',error)}
    let total=0;
    (state.cashflows||[]).forEach(flow=>{
      if((flow.date||'')>today())return;
      const amount=Number(flow.amount||0);
      if(flow.accountId!==GIFT_CARD_ACCOUNT_ID_4751)return;
      if(flow.type==='income'||flow.type==='deposit')total+=amount;
      if(flow.type==='expense'||flow.type==='withdrawal')total-=amount;
    });
    return total;
  }

  function cashBalance4751(){
    return activeAccounts4823()
      .filter(account=>account.accountType==='cash')
      .reduce((sum,account)=>sum+Number(accountBalance(account.id)||0),0);
  }

  function bankBalance4751(){
    return activeAccounts4823()
      .filter(account=>account.accountType!=='cash')
      .reduce((sum,account)=>sum+Number(accountBalance(account.id)||0),0);
  }

  function walletSummaryHtml4751(){
    const cash=cashBalance4751();
    const gift=giftCardBalance4751();
    const cashCount=activeAccounts4823().filter(account=>account.accountType==='cash').length;
    return `<div class="cash-gift-summary-4751" id="cashGiftSummary4751">
      <div class="cash-gift-summary-title-4751"><span>현금·상품권</span><span class="badge card">별도 자산</span></div>
      <div class="cash-gift-summary-grid-4751">
        <div class="cash-gift-item-4751">
          <div class="cash-gift-label-4751">현금 잔액</div>
          <div class="cash-gift-value-4751 ${cash<0?'negative':''}">${cash<0?'-':''}${won(Math.abs(cash))}</div>
          <div class="cash-gift-meta-4751">현금계좌 ${cashCount}개 합계</div>
        </div>
        <div class="cash-gift-item-4751">
          <div class="cash-gift-label-4751">상품권 잔액</div>
          <div class="cash-gift-value-4751 ${gift<0?'negative':''}">${gift<0?'-':''}${won(Math.abs(gift))}</div>
          <div class="cash-gift-meta-4751">상품권 수령·지출·정산 누적</div>
        </div>
      </div>
    </div>`;
  }

  function decorateAccountSummary4751(){
    const list=document.getElementById('accountCards');
    if(!list)return;
    list.querySelector('#cashGiftSummary4751')?.remove();
    const totalCard=list.querySelector('.total-card');
    if(!totalCard)return;
    const bankAccounts=activeAccounts4823().filter(account=>account.accountType!=='cash');
    const total=bankBalance4751();
    const money=totalCard.querySelector('.money');
    const meta=totalCard.querySelector('.meta');
    if(money)money.textContent=`${total<0?'-':''}${won(Math.abs(total))}`;
    if(meta)meta.textContent=`은행·저축 통장 ${bankAccounts.length}개 · 현금·상품권 제외`;
    totalCard.insertAdjacentHTML('afterend',walletSummaryHtml4751());
  }

  if(typeof renderAccounts==='function'){
    const renderAccountsBefore4751=renderAccounts;
    renderAccounts=function(...args){
      const result=renderAccountsBefore4751.apply(this,args);
      try{decorateAccountSummary4751()}catch(error){console.warn('47.61 현금·상품권 영역 표시 오류',error)}
      return result;
    };
  }

  function ensureGiftExpenseButton4751(){
    try{if(typeof ensureExpenseMethodModal390==='function')ensureExpenseMethodModal390()}catch(_){ }
    const grid=document.querySelector('#expenseMethodModal390 .expense-method-grid-390');
    if(!grid||grid.querySelector('.giftcard-expense-btn-4751'))return;
    const button=document.createElement('button');
    button.type='button';
    button.className='ghost-btn giftcard-expense-btn-4751';
    button.textContent='상품권 지출';
    button.setAttribute('onclick',"openExpenseMethod390('giftcard')");
    grid.appendChild(button);
    const note=document.querySelector('#expenseMethodModal390 .expense-method-note-390');
    if(note)note.textContent='카드·통장·현금·상품권 중 실제 지출수단을 선택합니다.';
  }

  function openGiftCardExpense4751(){
    if(!categoriesOf('expense').some(category=>category.children?.length)){
      alert('지출 대분류와 소분류를 먼저 등록해주세요.');
      switchTab('statistics');
      return;
    }
    // 기존 통장지출 폼을 그대로 사용하되, 지출수단만 가상 상품권으로 지정합니다.
    // 실제 통장이 하나도 없는 경우에도 상품권 지출은 입력할 수 있게 직접 초기화합니다.
    if(!(state.accounts||[]).length){
      document.getElementById('cashflowForm')?.reset();
      document.getElementById('cashflowId').value='';
      document.getElementById('cashflowType').value='expense';
      document.getElementById('cashflowDate').value=today();
      try{renderSelectors()}catch(_){ }
      updateCashflowUI();updateLoanCategoryHint();
      openDialog('cashflowModal');
    }else{
      openCashflowModal('expense');
    }
    const select=document.getElementById('cashflowAccount');
    ensureGiftCardOption4751(select);
    if(select)select.value=GIFT_CARD_ACCOUNT_ID_4751;
    const label=document.getElementById('sourceAccountLabel');
    if(label)label.textContent='지출수단';
    const title=document.getElementById('cashflowModalTitle');
    if(title)title.textContent='상품권 지출 입력';
  }
  window.openGiftCardExpense4751=openGiftCardExpense4751;

  if(typeof openExpenseMethod390==='function'){
    const openExpenseMethodBefore4751=openExpenseMethod390;
    openExpenseMethod390=function(method){
      if(method!=='giftcard')return openExpenseMethodBefore4751.apply(this,arguments);
      closeDialog('expenseMethodModal390');
      setTimeout(openGiftCardExpense4751,0);
    };
  }

  // 상품권 지출을 수정할 때 선택값과 제목을 복원합니다.
  if(typeof editCashflow==='function'){
    const editCashflowBefore4751=editCashflow;
    editCashflow=function(id){
      const flow=(state.cashflows||[]).find(row=>row.id===id);
      const result=editCashflowBefore4751.apply(this,arguments);
      if(flow?.accountId===GIFT_CARD_ACCOUNT_ID_4751){
        const select=document.getElementById('cashflowAccount');
        ensureGiftCardOption4751(select);
        if(select)select.value=GIFT_CARD_ACCOUNT_ID_4751;
        if(flow.type==='expense'){
          const label=document.getElementById('sourceAccountLabel');if(label)label.textContent='지출수단';
          const title=document.getElementById('cashflowModalTitle');if(title)title.textContent='상품권 지출 수정';
        }
      }
      return result;
    };
  }

  // 47.61의 금전거래 상품권 처리 선택도 계속 보장합니다.
  if(typeof openDebtPaymentModal==='function'){
    const openDebtPaymentModalBefore4751=openDebtPaymentModal;
    openDebtPaymentModal=function(id){
      const result=openDebtPaymentModalBefore4751.apply(this,arguments);
      ensureGiftCardOption4751(document.getElementById('debtPaymentAccount'));
      return result;
    };
  }

  // 통장 목록 셀렉터 재렌더 후에도 상품권 거래를 수정할 수 있도록 보존합니다.
  function refresh4751(){
    ensureGiftExpenseButton4751();
    decorateAccountSummary4751();
    const versionTarget=`가계부 ${VERSION4751}차`;
    if(document.title!==versionTarget)document.title=versionTarget;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4751}차`);
  }

  ensureGiftExpenseButton4751();
  try{decorateAccountSummary4751()}catch(_){ }
  window.addEventListener('pageshow',refresh4751);
  window.addEventListener('load',()=>setTimeout(refresh4751,0));
  [300,1200,3000].forEach(ms=>setTimeout(refresh4751,ms));
})();
;

/* ---- [142] v4754-statement-change-history-script ---- */
// ===== 47.76차: 카드 명세서 확인 시 건별 스냅샷 저장 + 변경내역 비교 =====
(function(){
  const VERSION4754='51';
  const esc4754=value=>typeof esc==='function'?esc(String(value??'')):String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const won4754=value=>typeof won==='function'?won(Number(value||0)):Math.round(Number(value||0)).toLocaleString('ko-KR')+'원';

  function rowKey4754(row){return `${row?.purchase?.id||row?.purchaseId||''}|${Number(row?.scheduleIndex||0)}`;}
  function statementSnapshotRows4754(cardId,month){
    if(typeof allSchedules!=='function')return [];
    return allSchedules().filter(row=>(row.card?.id||row.purchase?.cardId)===cardId&&row.billingMonth===month).map(row=>({
      key:rowKey4754(row),
      purchaseId:String(row.purchase?.id||''),
      scheduleIndex:Number(row.scheduleIndex||0),
      billingMonth:String(row.billingMonth||month||''),
      date:String(row.purchase?.date||''),
      merchant:String(row.purchase?.merchant||''),
      amount:Number(row.amount||0),
      installmentMonths:Number(row.purchase?.installmentMonths||1)
    })).sort((a,b)=>a.key.localeCompare(b.key));
  }
  function normalizeSnapshotRows4754(rows){
    if(!Array.isArray(rows))return [];
    return rows.filter(row=>row&&typeof row==='object').map(row=>({
      key:String(row.key||`${row.purchaseId||''}|${Number(row.scheduleIndex||0)}`),
      purchaseId:String(row.purchaseId||''),scheduleIndex:Number(row.scheduleIndex||0),
      billingMonth:String(row.billingMonth||''),date:String(row.date||''),merchant:String(row.merchant||''),
      amount:Number(row.amount||0),installmentMonths:Number(row.installmentMonths||1)
    })).sort((a,b)=>a.key.localeCompare(b.key));
  }
  function snapshotFingerprint4754(rows){
    return normalizeSnapshotRows4754(rows).map(row=>[row.key,row.billingMonth,row.date,row.merchant,row.amount,row.installmentMonths].join('¦')).join('¶');
  }
  function normalizeChecks4754(source){
    if(!source||typeof source!=='object'||Array.isArray(source))return {};
    const result={};
    Object.entries(source).forEach(([key,value])=>{
      if(!key||!value||typeof value!=='object'||Array.isArray(value))return;
      result[key]={confirmed:true,confirmedAt:String(value.confirmedAt||''),confirmedAtIso:String(value.confirmedAtIso||''),amount:Number(value.amount||0)};
      const rows=normalizeSnapshotRows4754(value.snapshotRows4754||value.snapshotRows||[]);
      if(rows.length)result[key].snapshotRows4754=rows;
    });
    return result;
  }

  // 이후 클라우드/백업 자료를 normalize할 때도 스냅샷을 보존합니다.
  if(typeof normalizeCardStatementChecks431==='function')normalizeCardStatementChecks431=normalizeChecks4754;
  if(typeof normalizeState==='function'){
    const beforeNormalize4754=normalizeState;
    normalizeState=function(raw){
      const normalized=beforeNormalize4754(raw);
      normalized.cardStatementChecks431=normalizeChecks4754(raw?.cardStatementChecks431||normalized.cardStatementChecks431);
      return normalized;
    };
  }
  if(!state.cardStatementChecks431||typeof state.cardStatementChecks431!=='object')state.cardStatementChecks431={};
  state.cardStatementChecks431=normalizeChecks4754(state.cardStatementChecks431);

  cardStatementCheckStatus431=function(cardId,month,total){
    const check=cardStatementCheck431(cardId,month);
    if(!check)return 'none';
    if(Array.isArray(check.snapshotRows4754)&&check.snapshotRows4754.length){
      return snapshotFingerprint4754(check.snapshotRows4754)===snapshotFingerprint4754(statementSnapshotRows4754(cardId,month))?'done':'stale';
    }
    return Number(check.amount||0)===Number(total||0)?'done':'stale';
  };

  toggleCardStatementCheck431=function(cardId,month,total){
    if(!state.cardStatementChecks431||typeof state.cardStatementChecks431!=='object')state.cardStatementChecks431={};
    const key=cardStatementKey431(cardId,month);
    const current=state.cardStatementChecks431[key];
    const status=cardStatementCheckStatus431(cardId,month,total);
    if(current&&status==='done'){
      if(!confirm(`${month} 카드사 명세서 확인완료 표시를 취소할까요?`))return;
      delete state.cardStatementChecks431[key];
    }else{
      state.cardStatementChecks431[key]={
        confirmed:true,
        confirmedAt:typeof today==='function'?today():new Date().toISOString().slice(0,10),
        confirmedAtIso:new Date().toISOString(),
        amount:Number(total||0),
        snapshotRows4754:statementSnapshotRows4754(cardId,month)
      };
    }
    saveState();
  };
  window.toggleCardStatementCheck431=toggleCardStatementCheck431;

  function findCurrentSchedule4754(cardId,key){
    if(typeof allSchedules!=='function')return null;
    return allSchedules().find(row=>(row.card?.id||row.purchase?.cardId)===cardId&&rowKey4754(row)===key)||null;
  }
  function statementChanges4754(cardId,month){
    const check=cardStatementCheck431(cardId,month);
    const current=statementSnapshotRows4754(cardId,month);
    const currentTotal=current.reduce((sum,row)=>sum+Number(row.amount||0),0);
    if(!check)return {legacy:false,oldTotal:0,currentTotal,changes:[]};
    const oldTotal=Number(check.amount||0);
    const oldRows=normalizeSnapshotRows4754(check.snapshotRows4754||[]);
    if(!oldRows.length)return {legacy:true,oldTotal,currentTotal,changes:[]};
    const oldMap=new Map(oldRows.map(row=>[row.key,row]));
    const nowMap=new Map(current.map(row=>[row.key,row]));
    const changes=[];
    oldRows.forEach(oldRow=>{
      const now=nowMap.get(oldRow.key);
      if(!now){
        const elsewhere=findCurrentSchedule4754(cardId,oldRow.key);
        if(elsewhere&&String(elsewhere.billingMonth||'')!==month){
          changes.push({type:'move',old:oldRow,new:{...oldRow,billingMonth:String(elsewhere.billingMonth||''),date:String(elsewhere.purchase?.date||oldRow.date),merchant:String(elsewhere.purchase?.merchant||oldRow.merchant),amount:Number(elsewhere.amount||0)}});
        }else changes.push({type:'remove',old:oldRow,new:null});
        return;
      }
      const fields=[];
      if(Number(oldRow.amount)!==Number(now.amount))fields.push('금액');
      if(String(oldRow.merchant)!==String(now.merchant))fields.push('사용처');
      if(String(oldRow.date)!==String(now.date))fields.push('사용일');
      if(Number(oldRow.installmentMonths||1)!==Number(now.installmentMonths||1))fields.push('할부');
      if(fields.length)changes.push({type:'change',old:oldRow,new:now,fields});
    });
    current.forEach(now=>{if(!oldMap.has(now.key))changes.push({type:'add',old:null,new:now});});
    return {legacy:false,oldTotal,currentTotal,changes};
  }

  function ensureChangeDialog4754(){
    if(document.getElementById('statementChangeDialog4754'))return;
    const dialog=document.createElement('dialog');dialog.id='statementChangeDialog4754';dialog.className='statement-change-dialog-4754';
    dialog.innerHTML=`<div class="statement-change-head-4754"><h3 id="statementChangeTitle4754">명세서 변경내역</h3><button type="button" class="dialog-close" aria-label="닫기" onclick="document.getElementById('statementChangeDialog4754').close()">×</button></div><div class="statement-change-body-4754" id="statementChangeBody4754"></div>`;
    document.body.appendChild(dialog);
  }
  function detailText4754(row){
    if(!row)return '';
    const installment=Number(row.installmentMonths||1)>1?`${Number(row.scheduleIndex||0)+1}/${Number(row.installmentMonths||1)}회`:'일시불';
    return `${row.date||'날짜 없음'} · ${installment}`;
  }
  window.openCardStatementChanges4754=function(cardId,month){
    ensureChangeDialog4754();
    const card=typeof cardById==='function'?cardById(cardId):null;
    const data=statementChanges4754(cardId,month);
    const diff=data.currentTotal-data.oldTotal;
    document.getElementById('statementChangeTitle4754').textContent=`${card?.name||'카드'} · ${month} 변경내역`;
    let html=`<div class="statement-change-summary-4754"><div><small>명세서 확인 당시</small><b>${won4754(data.oldTotal)}</b></div><div class="statement-change-arrow-4754">→</div><div><small>현재 카드값</small><b>${won4754(data.currentTotal)}</b></div></div><div class="statement-change-diff-4754">차이 ${diff>0?'+':diff<0?'-':''}${won4754(Math.abs(diff))}</div>`;
    if(data.legacy){
      html+=`<div class="statement-change-legacy-4754"><b>이 건은 상세 비교기록이 없어요.</b><br>47.76차 이전에는 명세서 확인 시 총액만 저장해서, 이미 발생한 과거 변경을 결제 건별로 역추적할 수 없습니다. 이번에 <b>명세서 다시 확인</b>을 누른 뒤부터는 다음 변경부터 추가·삭제·금액변경 등을 정확히 보여줍니다.</div>`;
    }else if(!data.changes.length){
      html+=`<div class="statement-change-empty-4754">확인 당시와 현재 결제내역이 같습니다.</div>`;
    }else{
      html+='<div class="statement-change-list-4754">'+data.changes.map(item=>{
        if(item.type==='add')return `<div class="statement-change-row-4754"><span class="statement-change-tag-4754 add">추가</span><span class="statement-change-main-4754"><b>${esc4754(item.new.merchant||'카드 결제')}</b><small>${esc4754(detailText4754(item.new))}</small></span><span class="statement-change-money-4754">+ ${won4754(item.new.amount)}</span></div>`;
        if(item.type==='remove')return `<div class="statement-change-row-4754"><span class="statement-change-tag-4754 remove">삭제</span><span class="statement-change-main-4754"><b>${esc4754(item.old.merchant||'카드 결제')}</b><small>${esc4754(detailText4754(item.old))}</small></span><span class="statement-change-money-4754">- ${won4754(item.old.amount)}</span></div>`;
        if(item.type==='move')return `<div class="statement-change-row-4754"><span class="statement-change-tag-4754 move">결제월</span><span class="statement-change-main-4754"><b>${esc4754(item.old.merchant||'카드 결제')}</b><small>${esc4754(item.old.billingMonth)} → ${esc4754(item.new.billingMonth)}</small></span><span class="statement-change-money-4754">${won4754(item.new.amount)}</span></div>`;
        const amountChanged=Number(item.old.amount)!==Number(item.new.amount);
        const detail=(item.fields||[]).filter(f=>f!=='금액').join('·');
        return `<div class="statement-change-row-4754"><span class="statement-change-tag-4754 change">변경</span><span class="statement-change-main-4754"><b>${esc4754(item.old.merchant||'카드 결제')}${item.old.merchant!==item.new.merchant?` → ${esc4754(item.new.merchant||'')}`:''}</b><small>${esc4754(detailText4754(item.new))}${detail?' · '+esc4754(detail)+' 변경':''}</small></span><span class="statement-change-money-4754">${amountChanged?`${won4754(item.old.amount)} → ${won4754(item.new.amount)}`:won4754(item.new.amount)}</span></div>`;
      }).join('')+'</div>';
    }
    document.getElementById('statementChangeBody4754').innerHTML=html;
    const dialog=document.getElementById('statementChangeDialog4754');
    if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
  };

  if(typeof paymentMonthHtml340==='function'){
    const beforePaymentMonthHtml4754=paymentMonthHtml340;
    paymentMonthHtml340=function(card,monthData){
      let html=beforePaymentMonthHtml4754(card,monthData);
      const status=cardStatementCheckStatus431(card.id,monthData.month,monthData.total);
      if(status==='stale'){
        const marker='<span class="statement-check-note-431 stale-431">확인 후 카드값이 변경됨</span>';
        const button=`<button type="button" class="small-btn statement-change-button-4754" onclick='openCardStatementChanges4754(${JSON.stringify(card.id)},${JSON.stringify(monthData.month)})'>변경내역 보기</button>`;
        if(html.includes(marker))html=html.replace(marker,marker+button);
        else html=html.replace('</div>\n        '+(typeof paymentPurchaseLines340==='function'?paymentPurchaseLines340(monthData.rows):''),button+'</div>');
      }
      return html;
    };
  }

  function forceVersion4754(){
    const target=`가계부 ${VERSION4754}차`;document.title=target;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4754}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){const badge=box.querySelector('.badge');if(badge)badge.textContent=`현재 버전 ${VERSION4754}차`;const p=box.querySelector('p');if(p)p.innerHTML=p.innerHTML.replace(/가계부\s*\d+\.\d+차/g,`가계부 ${VERSION4754}차`);}
  }
  ensureChangeDialog4754();forceVersion4754();
  window.addEventListener('pageshow',forceVersion4754);window.addEventListener('load',()=>setTimeout(forceVersion4754,0));
  [300,1200,3000].forEach(ms=>setTimeout(forceVersion4754,ms));
  try{if(typeof renderPayments==='function')renderPayments();}catch(error){console.warn('47.61 명세서 변경내역 초기화 오류',error)}
})();
;

/* ---- [143] v4756-auto-funding-date-allocation ---- */
(()=>{
  'use strict';
  const VERSION4756='51';

  function completedAutoEvents4756(accountId,month,earliestDate){
    if(!earliestDate)return {contribution:0,rows:[]};
    let contribution=0;
    const rows=[];
    (state.cashflows||[]).forEach(flow=>{
      if(!flow?.plannedTopup||!flow?.autoFunding4734||!flow?.plannedCompleted)return;
      const scheduled=String(flow.date||'');
      if(scheduled.slice(0,7)!==String(month||''))return;
      const reflectedDate=String(flow.plannedCompletedDate||scheduled);
      // accountBalance에 이미 들어가 있는 완료건만 되감았다가 예정일에 다시 배치합니다.
      if(reflectedDate&&reflectedDate>today())return;
      if(scheduled<earliestDate)return;
      const amount=Math.max(0,Number(flow.amount||0));
      let delta=0,type='',label='';
      if(flow.targetAccountId===accountId){delta+=amount;type='topupIn';label='자동보충 완료 입금';}
      if(flow.accountId===accountId){delta-=amount;type='topupOut';label='자동보충 완료 출금';}
      if(!delta)return;
      contribution+=delta;
      rows.push({
        kind:'completedAutoFunding4756',flowId:flow.id,date:scheduled,
        title:flow.description||'자동보충 이체',amount:delta,type,label,
        completedAutoFunding4756:true
      });
    });
    return {contribution,rows};
  }

  // 통장 예상내역: 현재 실제잔액에 이미 포함된 완료 자동보충을 이전 날짜의 돈으로 사용하지 않습니다.
  accountTimeline280=function(accountId,month){
    const a=accountById(accountId),current=Number(accountBalance(accountId)||0),pending=pendingAccountItems280(accountId,month);
    const earliest=pending.map(r=>String(r.date||'')).filter(Boolean).sort()[0]||'';
    const completed=completedAutoEvents4756(accountId,month,earliest);
    const timelineRows=[...pending,...completed.rows];
    const groups=[];
    let balance=current-Number(completed.contribution||0),minBalance=balance;
    const map=new Map();
    timelineRows.forEach(r=>{if(!map.has(r.date))map.set(r.date,[]);map.get(r.date).push(r)});
    [...map.entries()].sort((x,y)=>x[0].localeCompare(y[0])).forEach(([date,items])=>{
      items.sort((x,y)=>pendingPriority280(x)-pendingPriority280(y));
      const start=balance,net=items.reduce((sum,row)=>sum+Number(row.amount||0),0);
      balance+=net;minBalance=Math.min(minBalance,balance);
      const limit=overdraftLimit280(a),floor=isOverdraftAccount280(a)&&limit>0?-limit:0,shortage=Math.max(0,floor-balance),hasCard=items.some(r=>r.type==='cardDue');
      groups.push({date,items,start,net,balance,shortage,hasCard});
    });
    return {account:a,current,pending,days:groups,projected:balance,minBalance,firstShortage:groups.find(d=>d.shortage>0)||null};
  };

  // 자동보충 계산도 같은 날짜 귀속 규칙을 사용합니다.
  window.futureAutoFundingPlan4746=function(accountId,month){
    const m=String(month||'');
    const currentMonthValue=(typeof CURRENT4747==='function'?CURRENT4747():currentMonth());
    if(!/^\\d{4}-\\d{2}$/.test(m)||m<currentMonthValue)return null;
    const account=accountById(accountId);if(!account)return null;
    let startBalance=Number(accountBalance(accountId)||0);
    if(m>currentMonthValue){
      const prev=addMonths(m,-1);
      try{startBalance=Number(accountTimeline280(accountId,prev)?.projected ?? startBalance)}catch(_){ }
    }
    let events=pendingAccountItems280(accountId,m).filter(row=>{
      if(!row?.flowId)return true;
      const flow=(state.cashflows||[]).find(x=>x.id===row.flowId);
      return !(flow?.autoFunding4734&&flow.targetAccountId===accountId);
    });
    const earliest=events.map(r=>String(r.date||'')).filter(Boolean).sort()[0]||'';
    const completed=completedAutoEvents4756(accountId,m,earliest);
    if(m===currentMonthValue)startBalance-=Number(completed.contribution||0);
    // 미래월은 직전 월 projected에서 시작하므로 그 월 안에서 완료된 자동보충이 실제잔액에 중복 포함되지 않도록
    // 현재월에서만 되감고, 해당 월의 완료행은 날짜순 이벤트로 반영합니다.
    events=[...events,...completed.rows];
    const loanIds=new Set((state.loans||[]).map(l=>l?.recurringItemId).filter(Boolean));
    const triggers=events.filter(row=>row.kind==='cardDue'||(row.recurringId&&loanIds.has(row.recurringId)));
    const triggerDates=new Set(triggers.map(row=>row.date));
    const byDate=new Map();
    events.forEach(row=>{const d=row.date||`${m}-01`;if(!byDate.has(d))byDate.set(d,[]);byDate.get(d).push(row)});
    const keep=Math.max(0,Number(state.autoFundingReserve4734?.[accountId]||0)),plans=[];
    let balance=startBalance;
    [...byDate.keys()].sort().forEach(date=>{
      const rows=byDate.get(date)||[];
      rows.sort((a,b)=>pendingPriority280(a)-pendingPriority280(b));
      balance+=rows.reduce((sum,row)=>sum+Number(row.amount||0),0);
      const hasScheduledOutflow=rows.some(row=>Number(row.amount||0)<0);
      if(hasScheduledOutflow&&balance<keep){
        const amount=Math.max(0,Math.round(keep-balance));
        if(amount){plans.push({date,amount,balanceBeforeFunding:balance,balanceAfterFunding:balance+amount,reason:triggerDates.has(date)?'payment-reserve':'reserve-preserve'});balance+=amount;}
      }
    });
    return {account,month:m,reserve:keep,startBalance,events,triggers,plans,projectedAfter:balance,total:plans.reduce((sum,p)=>sum+Number(p.amount||0),0)};
  };

  // 기존 자동보충 예정 금액도 새 시간축으로 즉시 다시 계산합니다.
  try{if(typeof syncAutoFunding4734==='function'&&syncAutoFunding4734()){
    if(typeof safeStateLocalWrite476==='function')safeStateLocalWrite476();
    if(typeof scheduleCloudSave==='function')scheduleCloudSave();
  }}catch(error){console.warn('47.61 자동보충 날짜 재계산 오류',error)}

  function pendingRowHtml4756Original(r,accountId,month){
    if(r.kind==='completedAutoFunding4756'){
      return `<div class="two-line-row pending-topup-280"><div class="row-top"><span><span class="badge transfer">자동보충 완료</span> ${esc(r.title)}</span><span class="${r.amount<0?'negative':'positive'}">${signedWon279(r.amount)}</span></div><div class="row-sub"><span>${esc(r.date)} · ${esc(r.label)} · 이미 잔액 반영</span><span></span></div></div>`;
    }
    if(r.kind==='topup'){return `<div class="two-line-row pending-topup-280"><div class="row-top"><span><span class="badge transfer">보충 이체</span> ${esc(r.title)}</span><span class="${r.amount<0?'negative':'positive'}">${signedWon279(r.amount)}</span></div><div class="row-sub"><span>${esc(r.date)} · ${esc(r.label)} · 완료 전</span><span><button type="button" class="small-btn primary" onclick="completeTopup280('${r.flowId}')">이체 완료</button> <button type="button" class="small-btn danger" onclick="deleteTopup280('${r.flowId}')">삭제</button></span></div></div>`}
    // 47.46: 고정이체는 수정하면 고정이체 수정창(recurringTransferModal4746)을 바로 엽니다.
    // (18차 pendingRowHtml4756Original 이 17차 fixedTransfer4746 분기를 덮어쓰면 kind='recurring', id='' 로 가서 수정창이 안 열림)
    if(r.kind==='fixedTransfer4746'&&r.recurringTransferId4746){
      const transferBadge=`<span class="badge ${r.amount>=0?'income':'transfer'}">${esc(r.label||'고정이체')}</span>`;
      return detailActionRow277(r.title,r.amount,`${r.date} · ${r.label||'고정이체'} · 아직 잔액 미반영`,'fixedTransfer4746',r.recurringTransferId4746,transferBadge);
    }
    // 고정수입·고정지출 흐름은 recurringId와 flowId를 함께 가지므로 recurringId를 먼저 써야 합니다.
    const target=pendingRowActionTarget280(r);
    return detailActionRow277(r.title,r.amount,`${r.date} · ${r.label} · 아직 잔액 미반영`,target.kind,target.id,`<span class="badge ${r.type==='cardDue'?'card':r.amount>=0?'income':r.type==='savingsOut'?'transfer':'expense'}">${esc(r.label)}${r.count?` ${r.count}건`:''}</span>`);
  }
  pendingRowHtml280=pendingRowHtml4756Original;

  function forceVersion4756(){
    const target=`가계부 ${VERSION4756}차`;
    if(document.title!==target)document.title=target;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4756}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){const badge=box.querySelector('.badge');if(badge)badge.textContent=`현재 버전 ${VERSION4756}차`;const p=box.querySelector('p');if(p)p.innerHTML=p.innerHTML.replace(/가계부\s*\d+\.\d+차/g,`가계부 ${VERSION4756}차`);}
  }
  forceVersion4756();
  window.addEventListener('pageshow',forceVersion4756);
  window.addEventListener('load',()=>setTimeout(forceVersion4756,0));
})();
;

/* ---- [144] (초기) ---- */
(()=>{
  const VERSION4761='51';
  function visibleDebts4761(){
    const type=document.getElementById('debtTypeFilter')?.value||'';
    const status=document.getElementById('debtStatusFilter')?.value||'';
    return (state.debts||[])
      .filter(d=>(!type||d.type===type)&&(!status||(status==='open'?debtRemaining(d)>0:debtRemaining(d)===0)))
      .sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999'));
  }
  function applyReceiptUndoButtons4761(){
    const list=document.getElementById('debtList'); if(!list)return;
    const debts=visibleDebts4761();
    const rows=[...list.children].filter(el=>el.classList?.contains('card-box')||el.classList?.contains('compact-row-312'));
    rows.forEach((row,index)=>{
      const debt=debts[index];
      if(!debt||debt.type!=='receivable'||!(debt.payments||[]).length)return;
      const actions=row.querySelector('.actions,.compact-row-actions-312');
      if(!actions||actions.querySelector('.debt-receipt-undo-4760,.debt-receipt-undo-4761,.debt-receipt-undo-4762'))return;
      const button=document.createElement('button');
      button.type='button';
      button.className='small-btn debt-receipt-undo-4761';
      button.textContent='받음 취소';
      button.addEventListener('click',event=>{
        event.preventDefault(); event.stopPropagation();
        if(typeof undoDebtReceipt4760==='function')undoDebtReceipt4760(debt.id);
      });
      const edit=[...actions.querySelectorAll('button')].find(btn=>btn.textContent.trim()==='수정');
      if(edit)actions.insertBefore(button,edit); else actions.insertBefore(button,actions.firstChild);
    });
  }
  if(typeof renderDebts==='function'){
    const before4761=renderDebts;
    renderDebts=function(...args){
      const result=before4761.apply(this,args);
      applyReceiptUndoButtons4761();
      return result;
    };
  }
  document.addEventListener('DOMContentLoaded',()=>{try{applyReceiptUndoButtons4761()}catch(_){}});
  // 버전 표시 통일
  document.addEventListener('DOMContentLoaded',()=>{
    try{
      document.title='가계부 51차';
      document.querySelectorAll('[class*=version], .badge').forEach(el=>{
        const t=(el.textContent||'').trim();
        if(/^47\.\d+차$/.test(t))el.textContent='51차';
      });
    }catch(_){ }
  });
})();
;

/* ---- [145] v4763-cancel-visual-script ---- */
(()=>{
  'use strict';
  const VERSION4763='51';
  const generatedCancelNote4763=/\s*(?:·\s*)?결제취소\s*[\d,]+원(?:\s*·\s*(?:남은 승인\s*[\d,]+원|전액취소))?/g;

  // 취소기록별 환급 방식: 기존 데이터에 방식이 없으면 과거 동작(카드 차감)으로 해석합니다.
  function cancellationBreakdown4763(purchaseId){
    const breakdown={card:0,cash:0};
    (state.cardCancellations4760||[]).forEach(row=>{
      if(row?.purchaseId!==purchaseId)return;
      const amount=Math.max(0,Number(row.amount||0));
      if(row.refundMode4777==='cash')breakdown.cash+=amount;
      else breakdown.card+=amount;
    });
    return breakdown;
  }

  function cancellationTotal4763(purchaseId){
    const breakdown=cancellationBreakdown4763(purchaseId);
    return breakdown.card+breakdown.cash;
  }

  function cleanGeneratedCancelMemo4763(row){
    row.querySelectorAll('.meta,[data-label="메모"]').forEach(el=>{
      if(!el.textContent||!el.textContent.includes('결제취소'))return;
      const cleaned=el.textContent.replace(generatedCancelNote4763,'').replace(/^\s*·\s*|\s*·\s*$/g,'').trim();
      if(cleaned)el.textContent=cleaned;
      else if(el.classList.contains('meta'))el.remove();
      else el.textContent='';
    });
  }

  function cancellationAmountHtml4763(purchase,label){
    const original=Math.max(0,Number(purchase.totalAmount||0));
    const breakdown=cancellationBreakdown4763(purchase.id);
    const cancelled=Math.min(original,breakdown.card+breakdown.cash);
    if(cancelled<=0)return '';
    const remain=Math.max(0,original-cancelled);
    const isAll=remain<0.5;
    const negative=label==='금액';
    const originalText=(negative?'-':'')+won(original);
    const remainText=(negative?'-':'')+won(remain);
    const methodLabel=breakdown.card>0&&breakdown.cash>0?'카드+현금':breakdown.cash>0?'현금':'카드';
    const breakdownTitle=(breakdown.card>0?'카드대금 차감 '+won(breakdown.card):'')+
      (breakdown.card>0&&breakdown.cash>0?' / ':'')+
      (breakdown.cash>0?'현금 입금 '+won(breakdown.cash):'');
    if(isAll){
      return `<span class="card-cancel-amount-4763" title="전액 결제취소 · ${breakdownTitle}"><span class="card-cancel-status-4763">취소됨-${methodLabel}</span><span class="card-cancel-original-4763">${originalText}</span></span>`;
    }
    return `<span class="card-cancel-amount-4763" title="부분 결제취소 · ${breakdownTitle}"><span class="card-cancel-status-4763">부분취소-${methodLabel} ${won(cancelled)}</span><span class="card-cancel-original-4763">${originalText}</span><span class="card-cancel-arrow-4763">→</span><span class="card-cancel-remain-4763">${remainText}</span></span>`;
  }

  function decorateCancellationRows4763(root=document){
    if(!root?.querySelectorAll)return;
    root.querySelectorAll('#purchaseTable tr').forEach(row=>{
      const cancelButton=[...row.querySelectorAll('button')].find(btn=>String(btn.getAttribute('onclick')||'').includes('openCardCancel4760'));
      if(!cancelButton)return;
      const code=String(cancelButton.getAttribute('onclick')||'');
      const match=code.match(/openCardCancel4760\(['\"]([^'\"]+)['\"]\)/);
      if(!match)return;
      const purchase=purchaseById(match[1]);
      if(!purchase||cancellationTotal4763(purchase.id)<=0)return;
      const amountCell=row.querySelector('td[data-label="구매금액"],td[data-label="금액"]');
      if(amountCell){
        const label=amountCell.getAttribute('data-label')||'';
        const html=cancellationAmountHtml4763(purchase,label);
        if(html)amountCell.innerHTML=html;
      }
      cleanGeneratedCancelMemo4763(row);
    });
  }

  // 렌더링이 끝난 뒤 금액칸을 최종 표시형으로 바꿉니다.
  function scheduleDecorate4763(){
    requestAnimationFrame(()=>decorateCancellationRows4763(document));
  };window.scheduleDecorate4763=scheduleDecorate4763;

  if(typeof renderPurchases==='function'){
    const before=renderPurchases;
    renderPurchases=function(){const out=before.apply(this,arguments);scheduleDecorate4763();return out;};
  }
  if(typeof renderAll==='function'){
    const before=renderAll;
    renderAll=function(){const out=before.apply(this,arguments);scheduleDecorate4763();return out;};
  }
  if(typeof renderGlobalSearch==='function'){
    const before=renderGlobalSearch;
    renderGlobalSearch=function(){const out=before.apply(this,arguments);scheduleDecorate4763();return out;};
  }

  // 카드취소 저장/삭제 직후 현재 열린 표에도 즉시 반영합니다.
  if(typeof openCardCancel4760==='function'){
    const before=openCardCancel4760;
    openCardCancel4760=function(){const out=before.apply(this,arguments);scheduleDecorate4763();return out;};
  }

  function forceVersion4763(){
    document.title=`가계부 ${VERSION4763}차`;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4763}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){
      const badge=box.querySelector('.badge');
      if(badge)badge.textContent=`현재 버전 ${VERSION4763}차`;
      const p=box.querySelector('p');
      if(p)p.innerHTML=p.innerHTML.replace(/가계부\s*\d+\.\d+차/g,`가계부 ${VERSION4763}차`);
    }
  }
  forceVersion4763();
  scheduleDecorate4763();
  window.addEventListener('pageshow',()=>{forceVersion4763();scheduleDecorate4763();});
  window.addEventListener('load',()=>setTimeout(()=>{forceVersion4763();scheduleDecorate4763();},0));
})();
;

/* ---- [146] v4767-card-cancel-budget-month-lock ---- */
(()=>{
  'use strict';
  const VERSION4767='51';

  function cancelRows4767(purchaseId){
    return (state.cardCancellations4760||[]).filter(row=>row.purchaseId===purchaseId);
  }
  function adjustmentReduction4767(row){
    if(Array.isArray(row?.receivableAdjustments4764)){
      return row.receivableAdjustments4764.reduce((sum,item)=>sum+Math.max(0,Number(item?.reduction||0)),0);
    }
    if(Array.isArray(row?.receivablePlan4765)){
      return row.receivablePlan4765.reduce((sum,item)=>sum+Math.max(0,Number(item?.reduction||0)),0);
    }
    return Math.max(0,Number(row?.receivableAdjustmentTotal4764||0));
  }
  function currentPromisedWithoutLock4767(purchase){
    if(!purchase)return 0;
    // 47.23 다중 받을 돈을 우선 사용하되, 현재 남은 debt 기준으로만 계산합니다.
    const ids=[];
    if(Array.isArray(purchase.reimbursementDebtIds4723))purchase.reimbursementDebtIds4723.forEach(id=>{if(id&&!ids.includes(id))ids.push(id)});
    if(purchase.reimbursementDebtId&&!ids.includes(purchase.reimbursementDebtId))ids.unshift(purchase.reimbursementDebtId);
    const debts=(state.debts||[]).filter(d=>ids.includes(d.id)||(d.autoCardReceivable===true&&d.sourcePurchaseId===purchase.id));
    if(debts.length){
      return debts.reduce((sum,debt)=>sum+Math.max(0,Number(debt.amount||0)-Number(debt.waivedAmount||0)),0);
    }
    if(Array.isArray(purchase.reimbursements4723)&&purchase.reimbursements4723.length){
      return purchase.reimbursements4723.reduce((sum,item)=>sum+Math.max(0,Number(item.amount||0)-Number(item.waivedAmount||0)),0);
    }
    return purchase.reimbursementEnabled?Math.max(0,Number(purchase.reimbursementAmount||0)):0;
  }
  function establishBasis4767(purchase){
    if(!purchase)return false;
    const cancels=cancelRows4767(purchase.id);
    if(!cancels.length){
      if(Object.prototype.hasOwnProperty.call(purchase,'cardCancelBudgetBasis4767')){
        delete purchase.cardCancelBudgetBasis4767;
        return true;
      }
      return false;
    }
    if(Number.isFinite(Number(purchase.cardCancelBudgetBasis4767)))return false;
    const current=currentPromisedWithoutLock4767(purchase);
    // 47.64~47.67에서 이미 받을 돈이 감소된 취소도 원래 취소 전 받을 돈을 복원해 예산 기준으로 사용합니다.
    const reduced=cancels.reduce((sum,row)=>sum+adjustmentReduction4767(row),0);
    purchase.cardCancelBudgetBasis4767=Math.max(0,current+reduced);
    return true;
  }
  function ensureAllBases4767(){
    let changed=false;
    (state.purchases||[]).forEach(p=>{if(establishBasis4767(p))changed=true});
    return changed;
  }

  // 카드취소 저장 직후 받을 돈 자동조정이 실행되기 전에 원결제월 예산 기준을 먼저 고정합니다.
  if(typeof saveState==='function'){
    const saveBefore4767=saveState;
    saveState=function(){
      try{ensureAllBases4767()}catch(error){console.warn('47.67 카드취소 예산 기준 고정 실패',error)}
      return saveBefore4767.apply(this,arguments);
    };
  }

  // 원결제월의 예산 계산에서는 취소 전 받을 돈 기준을 계속 사용합니다.
  if(typeof cardReimbursementPromised465==='function'){
    const promisedBefore4767=cardReimbursementPromised465;
    cardReimbursementPromised465=function(purchase){
      if(purchase&&cancelRows4767(purchase.id).length&&Number.isFinite(Number(purchase.cardCancelBudgetBasis4767))){
        return Math.max(0,Number(purchase.cardCancelBudgetBasis4767));
      }
      return promisedBefore4767.apply(this,arguments);
    };
  }

  // 로드 시 47.60~47.67에서 이미 등록된 취소도 즉시 보정합니다.
  try{
    const migrated=ensureAllBases4767();
    if(migrated&&typeof saveState==='function')saveState();
  }catch(error){console.warn('47.67 기존 카드취소 예산 보정 실패',error)}

  function forceVersion4767(){
    document.title=`가계부 ${VERSION4767}차`;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${VERSION4767}차`);
    const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(box){const badge=box.querySelector('.badge');if(badge)badge.textContent=`현재 버전 ${VERSION4767}차`;}
  }
  forceVersion4767();
  window.addEventListener('load',forceVersion4767,{once:true});
})();
;

/* ---- [147] v4772-force-version ---- */
function forceVersion4772(){
  document.title='가계부 51차';
  document.querySelectorAll('.version-pill').forEach(el=>{el.textContent='51차'});
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const p=box.querySelector('p');
    const badge=box.querySelector('.badge');
    if(p)p.innerHTML='<b>가계부 51차</b>가 적용되어 있습니다. 사용자가 보낸 예시 기준으로 PC·모바일 입력창을 좁고 간결하게 재배치하고, 설명문을 제거해 입력 중 스크롤과 겹침을 줄였습니다.';
    if(badge)badge.textContent='현재 버전 51차';
  }
}
if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',forceVersion4772);}else{forceVersion4772();}
[0,600,1600,3600].forEach(delay=>setTimeout(forceVersion4772,delay));
;

/* ---- [148] v4773-compact-input-script ---- */
function setupInputModals4773(){
  document.querySelectorAll('dialog').forEach(dialog=>{
    const form=[...dialog.children].find(el=>el.matches?.('form.modal'));
    if(!form)return;
    dialog.classList.add('input-modal-4773');
    if(dialog.id==='purchaseModal')dialog.classList.add('purchase-input-modal-4773');
    const head=form.querySelector(':scope > .modal-head');
    const actions=form.querySelector(':scope > .form-actions');
    const submit=actions?.querySelector('button[type="submit"],input[type="submit"]');
    if(head&&submit&&!head.querySelector('.desktop-modal-actions-4773')){
      const box=document.createElement('div');
      box.className='desktop-modal-actions-4773';
      const cancel=document.createElement('button');
      cancel.type='button'; cancel.className='ghost-btn'; cancel.textContent='취소';
      cancel.addEventListener('click',()=>closeDialog(dialog.id));
      const save=document.createElement('button');
      save.type='button'; save.className='primary-btn'; save.textContent=(submit.textContent||submit.value||'저장').trim();
      save.addEventListener('click',()=>{if(typeof form.requestSubmit==='function')form.requestSubmit(submit);else submit.click();});
      box.append(cancel,save); head.appendChild(box);
    }
  });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setupInputModals4773);else setupInputModals4773();
setTimeout(setupInputModals4773,400);
;

/* ---- [149] v4774-form-layout-script ---- */
function syncCashflowLayout4774(){
  const modal=document.getElementById('cashflowModal');
  const type=document.getElementById('cashflowType')?.value||'';
  if(!modal)return;
  modal.classList.toggle('cashflow-expense-4774',type==='expense');
  const planned=document.getElementById('cashflowPlannedIncomeWrap436');
  if(planned){
    planned.classList.remove('full');
    const small=planned.querySelector('small');if(small)small.remove();
  }
  const toggle=document.getElementById('cashflowReimbursementToggle4724');
  if(toggle&&type==='expense')toggle.classList.remove('full');
  const grid=document.querySelector('#cashflowForm > .form-grid');
  const budgetWrap=document.getElementById('cashflowBudgetSourceWrap');
  const preview=document.getElementById('cashflowBudgetBalancePreview391');
  if(preview){
    if(type==='expense'&&grid){
      if(preview.parentElement!==grid)grid.appendChild(preview);
      preview.hidden=false; preview.classList.add('full');
    }else{
      preview.hidden=true;
      if(budgetWrap&&preview.parentElement!==budgetWrap)budgetWrap.appendChild(preview);
    }
  }
}
function cleanupInputHints4774(){
  document.querySelectorAll('dialog.input-modal-4773 .hint,dialog.input-modal-4773 [class*="hint-"]').forEach(el=>el.style.display='none');
  const small=document.querySelector('#cashflowPlannedIncomeWrap436 small');if(small)small.remove();
}
const _updateCashflowUI4774=window.updateCashflowUI;
if(typeof _updateCashflowUI4774==='function'){
  window.updateCashflowUI=function(...args){const r=_updateCashflowUI4774.apply(this,args);setTimeout(()=>{syncCashflowLayout4774();cleanupInputHints4774()},0);return r;};
}
document.getElementById('cashflowType')?.addEventListener('change',()=>setTimeout(syncCashflowLayout4774,0));
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{setTimeout(()=>{syncCashflowLayout4774();cleanupInputHints4774()},50)});else setTimeout(()=>{syncCashflowLayout4774();cleanupInputHints4774()},50);
[300,900,1800].forEach(ms=>setTimeout(()=>{syncCashflowLayout4774();cleanupInputHints4774()},ms));
;

/* ---- [150] v4774-force-version ---- */
function forceVersion4774(){
  document.title='가계부 51차';
  document.querySelectorAll('.version-pill').forEach(el=>el.textContent='51차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const p=box.querySelector('p'),b=box.querySelector('.badge');
    if(p)p.innerHTML='<b>가계부 51차</b>가 적용되어 있습니다. 모바일 입력칸 겹침을 정리하고 사진 1·2·3 기준으로 직접지출·고정내역·예정소득 입력 UI를 재배치했습니다.';
    if(b)b.textContent='현재 버전 51차';
  }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',forceVersion4774);else forceVersion4774();
[0,500,1500,3500].forEach(ms=>setTimeout(forceVersion4774,ms));
;

/* ---- [151] v4776-recurring-ended-script ---- */
function recurringEnded4776(row,month=currentMonth()){
  return Boolean(row?.endMonth && row.endMonth < month);
}
function recurringEndsThisMonth4776(row,month=currentMonth()){
  return Boolean(row?.endMonth && row.endMonth === month);
}
function recurringStatusText4776(row){
  if(recurringEnded4776(row))return `종료됨 · ${row.endMonth}`;
  if(recurringEndsThisMonth4776(row))return `이번 달 종료 · ${row.endMonth}`;
  if(!row.active)return '일시정지';
  if(row.endMonth)return `${row.endMonth}까지 사용 중`;
  return '사용 중';
}
function recurringItemHtml4776(row){
  const ended=recurringEnded4776(row),ending=recurringEndsThisMonth4776(row);
  const cat=row.type==='savings'?'저축 · 통장간 이동':categoryDisplay(row.majorCategory,row.subCategory,row.majorCategoryId);
  const badgeClass=row.type==='income'?'income':row.type==='savings'?'transfer':'expense';
  const statusBadge=ended?` <span class="badge recurring-ended-badge-4776">종료됨 · ${esc(row.endMonth)}</span>`:ending?` <span class="badge recurring-ending-badge-4776">이번 달 종료</span>`:'';
  let extra='';
  try{
    if(row.type==='expense'&&row.paymentMethod==='card'&&typeof cardPerformanceIncluded469==='function'&&cardPerformanceIncluded469(row,currentMonth())){
      const perf=typeof recurringPerformanceAmount471==='function'?recurringPerformanceAmount471(row):Number(row.cardPerformanceAmount471||row.amount||0);
      const billed=Number(row.amount||0);
      if(perf!==billed)extra=` · 실적 인정 ${won(perf)}`;
    }
  }catch(_){ }
  const status=recurringStatusText4776(row);
  const actions=ended
    ? `<button class="small-btn" onclick="event.stopPropagation();editRecurring('${row.id}')">수정</button><button class="small-btn danger" onclick="event.stopPropagation();deleteRecurring('${row.id}')">삭제</button>`
    : `<button class="small-btn ${row.active?'primary':''}" onclick="event.stopPropagation();toggleRecurring('${row.id}')">${row.active?'ON':'OFF'}</button><button class="small-btn" onclick="event.stopPropagation();editRecurring('${row.id}')">수정</button><button class="small-btn danger" onclick="event.stopPropagation();deleteRecurring('${row.id}')">삭제</button>`;
  const clickAttrs=row.type==='savings'?` role="button" tabindex="0" onclick='openSavingsHistory425(${JSON.stringify(row.id)})' onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click()}"`:'';
  return `<div class="two-line-row${row.type==='savings'?' savings-row-clickable-425':''}${ended?' recurring-ended-4776':''}" data-recurring-item-id27="${esc(row.id)}"${clickAttrs}>
    <div class="row-top"><span>${esc(row.description)} <span class="badge ${badgeClass}">${recurringKindLabel27(row)}</span>${statusBadge}</span><span>${won(row.amount)}</span></div>
    <div class="row-sub"><span>매월 ${row.day}일 · ${esc(recurringTargetText27(row))} · ${esc(cat)} · <span class="recurring-period-4776">${esc(status)}</span>${extra}${row.type==='savings'?' · 내역 보기 ›':''}</span><span class="recurring-row-actions-313">${actions}</span></div>
  </div>`;
}
recurringItemHtml=recurringItemHtml4776;
recurringSavingsHtml=recurringItemHtml4776;

renderRecurring=function(){
  populateRecurringFilters();
  const type=document.getElementById('recurringTypeFilter')?.value||'',status=document.getElementById('recurringStatusFilter')?.value||'',method=document.getElementById('recurringMethodFilter')?.value||'',target=document.getElementById('recurringTargetFilter')?.value||'',major=document.getElementById('recurringMajorFilter')?.value||'',sub=document.getElementById('recurringSubFilter')?.value||'',q=(document.getElementById('recurringSearch')?.value||'').trim().toLowerCase();
  const filtered=(state.recurringItems||[]).filter(r=>{
    const rm=r.type==='savings'?'transfer':r.type==='income'?'account':(r.paymentMethod||'account');
    const rt=rm==='card'?'card:'+r.cardId:'account:'+r.accountId;
    const ended=recurringEnded4776(r);
    const statusOk=!status||(status==='active'?(r.active&&!ended):status==='paused'?(!r.active&&!ended):status==='ended'?ended:true);
    return(!type||r.type===type)&&statusOk&&(!method||rm===method)&&(!target||rt===target)&&(!major||r.majorCategoryId===major)&&(!sub||r.subCategoryId===sub)&&(!q||`${r.description} ${r.memo||''} ${r.majorCategory||''} ${r.subCategory||''} ${recurringTargetText27(r)} ${r.endMonth||''}`.toLowerCase().includes(q));
  }).sort((a,b)=>{
    const ae=recurringEnded4776(a)?1:0,be=recurringEnded4776(b)?1:0;
    if(ae!==be)return ae-be;
    if(ae&&be&&a.endMonth!==b.endMonth)return String(b.endMonth||'').localeCompare(String(a.endMonth||''));
    return Number(a.day||0)-Number(b.day||0)||String(a.description||'').localeCompare(String(b.description||''));
  });
  const incomes=filtered.filter(r=>r.type==='income'),expenses=filtered.filter(r=>r.type==='expense'),savings=filtered.filter(r=>r.type==='savings');
  const put=(id,rows,empty)=>{const e=document.getElementById(id);if(e)e.innerHTML=rows.length?rows.map(recurringItemHtml4776).join(''):`<div class="empty">${empty}</div>`};
  put('recurringIncomeList',incomes,'조건에 맞는 고정수입이 없습니다.');
  put('recurringExpenseList',expenses,'조건에 맞는 고정지출이 없습니다.');
  put('recurringSavingsList',savings,'조건에 맞는 고정저축이 없습니다.');
  const allSavings=(state.recurringItems||[]).filter(r=>r.type==='savings').sort((a,b)=>(recurringEnded4776(a)?1:0)-(recurringEnded4776(b)?1:0)||Number(a.day||0)-Number(b.day||0));
  put('fixedSavingsList',allSavings,'등록된 고정저축이 없습니다.');
  const incSec=document.getElementById('recurringIncomeSection'),expSec=document.getElementById('recurringExpenseSection'),savSec=document.getElementById('recurringSavingsSection');
  if(incSec)incSec.style.display=type&&type!=='income'?'none':'block';if(expSec)expSec.style.display=type&&type!=='expense'?'none':'block';if(savSec)savSec.style.display=type&&type!=='savings'?'none':'block';
  const inc=incomes.reduce((x,r)=>x+Number(r.amount||0),0),exp=expenses.reduce((x,r)=>x+Number(r.amount||0),0),sav=savings.reduce((x,r)=>x+Number(r.amount||0),0),net=inc-exp-sav;
  const set=(id,val)=>{const e=document.getElementById(id);if(e)e.textContent=val};
  set('recurringIncomeCount',`${incomes.length}건`);set('recurringExpenseCount',`${expenses.length}건`);set('recurringSavingsCount',`${savings.length}건`);set('recurringFilteredCount',`${filtered.length}건`);set('recurringFilteredIncome',won(inc));set('recurringFilteredExpense',won(exp));set('recurringFilteredSavings',won(sav));
  const netEl=document.getElementById('recurringFilteredNet');if(netEl){netEl.textContent=(net<0?'-':'')+won(Math.abs(net));netEl.className=net<0?'negative':'positive'}
  try{renderRecurringMonthSummary27()}catch(_){ }
  try{renderRecurringMonthlyStatus()}catch(_){ }
  try{renderNextRecurringSchedule()}catch(_){ }
  try{renderFixedSavingsPortfolio434()}catch(_){ }
  try{renderCardPerformance464()}catch(_){ }
};

function forceVersion4776(){
  document.title='가계부 51차';
  document.querySelectorAll('.version-pill').forEach(el=>el.textContent='51차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){const p=box.querySelector('p'),b=box.querySelector('.badge');if(p)p.innerHTML='<b>가계부 51차</b>가 적용되어 있습니다. 고정수입·지출·저축의 종료월이 지나면 목록에서 종료됨으로 구분되고 이후 월에는 자동반영되지 않습니다.';if(b)b.textContent='현재 버전 51차'}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{forceVersion4776();try{renderRecurring()}catch(_){ }});else{forceVersion4776();try{renderRecurring()}catch(_){ }}
[500,1500,3500].forEach(delay=>setTimeout(()=>{forceVersion4776();try{renderRecurring()}catch(_){ }},delay));
;

