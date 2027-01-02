/*! 가계부 스크립트: 14-cloud-sync-card-performance — 완료 알림 취소·투자 현재만·클라우드 동기화·카드 실적·예산 차액(v456~v465) */
/* ---- [113] v456-completed-alert-undo ---- */
function undoCompletedTransfer456(id){
  const flow=(state.cashflows||[]).find(item=>item.id===id&&item.plannedTopup&&item.plannedCompleted);
  if(!flow)return;
  if(!confirm('이체 완료 처리를 취소할까요?\n\n통장 잔액 반영이 취소되고, 이체예정 알림으로 다시 돌아갑니다.'))return;
  flow.plannedCompleted=false;
  flow.plannedCompletedDate='';
  saveState();
  try{renderTransferReminder365()}catch(error){}
}

function undoFixedRecurringCompleted456(kind,id){
  if(kind==='card'){
    const purchase=(state.purchases||[]).find(item=>item.id===id&&item.recurringSettled);
    if(!purchase)return;
    if(!confirm('이 카드 고정지출의 승인 완료를 취소할까요?\n\n완료 상태가 해제되고 다시 승인 확인 알림으로 돌아갑니다.'))return;
    toggleRecurringCardSettlement(id,false);
    try{renderFixedRecurringReminder422()}catch(error){}
    return;
  }
  if(kind==='account'){
    const flow=(state.cashflows||[]).find(item=>item.id===id&&item.settled);
    if(!flow)return;
    if(typeof undoRecurringSettlement==='function')undoRecurringSettlement(id);
    try{renderFixedRecurringReminder422()}catch(error){}
  }
}

fixedRecurringCompletedRow425=function(row){
  const typeText=row.type==='income'?'고정수입':'고정지출';
  const doneText=row.type==='income'?'입금 완료':row.kind==='card'?'승인 완료':'납부 완료';
  return `<div class="fixed-recurring-reminder-row-422 fixed-recurring-completed-row-425">
    <div class="fixed-recurring-main-422">
      <div class="fixed-recurring-name-422">
        <span class="badge ${row.type==='income'?'income':'expense'}">${typeText}</span>
        <strong>${esc(row.description)}</strong>
      </div>
      <div class="fixed-recurring-meta-422">
        <span class="fixed-recurring-completed-badge-425">✓ ${doneText}</span>
        <span>실제일 ${esc(row.date)} · ${row.kind==='card'?'카드':'통장'} · ${esc(row.target)}</span>
      </div>
      <div class="fixed-recurring-amount-422">${won(row.amount)}</div>
    </div>
    <div class="fixed-recurring-actions-422">
      <button type="button" class="small-btn" onclick='undoFixedRecurringCompleted456(${JSON.stringify(row.kind)},${JSON.stringify(row.id)})'>완료 취소</button>
      <button type="button" class="small-btn" data-recurring-jump-item27="${esc(row.recurringItemId||'')}" data-recurring-jump-month27="${esc(row.recurringMonth||String(row.date||'').slice(0,7))}">고정내역 보기</button>
    </div>
  </div>`;
};

completedTransferRowHtml366=function(flow){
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
          <span class="transfer-reminder-completed-date-366">오늘 완료</span>
          ${plannedDate?`<span>예정일 ${esc(plannedDate)}${late?' · 지연 완료':''}</span>`:''}
          ${memo?`<span class="transfer-reminder-memo-365">${esc(memo)}</span>`:''}
        </div>
        <div class="transfer-reminder-amount-365">${won(flow.amount)}</div>
      </div>
      <div class="transfer-reminder-actions-365">
        <span class="transfer-reminder-completed-status-366">✓ 완료됨</span>
        <button type="button" class="small-btn" onclick='undoCompletedTransfer456(${JSON.stringify(flow.id)})'>완료 취소</button>
        <button type="button" class="small-btn transfer-reminder-view-365" data-view-planned-transfer365="${esc(flow.id)}">내역 보기</button>
      </div>
    </div>`;
};

try{renderTransferReminder365()}catch(error){}
try{renderFixedRecurringReminder422()}catch(error){}
;

/* ---- [114] v457-investment-current-only ---- */
function investmentCurrentAmount457(item){
  try{
    if(typeof investmentDisplayRemaining42==='function'){
      return Math.max(0,Number(investmentDisplayRemaining42(item)||0));
    }
  }catch(_){ }
  return Math.max(0,Number(investmentRemainingPrincipal388(item)||0));
}

// 상단 투자현황에서는 누적 투입/회수 합계를 숨기고, 지금 실제로 묶여 있는 투자금만 표시합니다.
updateInvestmentOverview399=function(){
  const all=state.investments||[];
  const current=all.reduce((sum,item)=>sum+investmentCurrentAmount457(item),0);
  const summaryItems=document.querySelectorAll(
    '#investments > .section > .collapse-body-320 > .summary-strip > .summary-item'
  );
  [0,1,2].forEach(index=>{
    if(summaryItems[index])summaryItems[index].style.display='none';
  });
  if(summaryItems[3]){
    summaryItems[3].style.display='';
    summaryItems[3].style.gridColumn='1 / -1';
    const label=summaryItems[3].querySelector('span');
    if(label)label.textContent='현재 투자금';
  }
  const balance=document.getElementById('investmentProfit353');
  if(balance){
    balance.textContent=won(current);
    balance.className='investment-balance-388';
  }
  const balanceItem=balance?.closest('.summary-item');
  if(balanceItem){
    let breakdown=document.getElementById('investmentBalanceByType399');
    if(!breakdown){
      breakdown=document.createElement('small');
      breakdown.id='investmentBalanceByType399';
      balance.insertAdjacentElement('afterend',breakdown);
    }
    const typeAmount=type=>(state.investments||[])
      .filter(item=>item.investmentType===type)
      .reduce((sum,item)=>sum+investmentCurrentAmount457(item),0);
    breakdown.textContent=`경매 ${won(typeAmount('auction'))} · 주식 ${won(typeAmount('stock'))} · 기타 ${won(typeAmount('other'))}`;
  }
  document.getElementById('investmentBalanceByType398')?.remove();
};

// 목록 카드에서도 누적 투자액/총 회수를 보여주지 않습니다. 출금·반환 기록은 카드를 눌러 거래내역에서 확인합니다.
investmentRowHtml399=function(item){
  const current=investmentCurrentAmount457(item);
  const profitUse=typeof investmentProfitExpenseTotal389==='function'?investmentProfitExpenseTotal389(item.id):0;
  const profit=Number(investmentDisplayProfit389(item)||0);
  const hasValuation=investmentHasValuation388(item);
  const closedDate=item.status==='closed'&&typeof investmentClosedFallback399==='function'
    ?investmentClosedFallback399(item):'';
  return `
    <div class="two-line-row investment-row-353 investment-history-clickable-394"
      role="button" tabindex="0"
      onclick="if(!event.target.closest('button,a,input,select,textarea'))openInvestmentHistory394('${item.id}')"
      onkeydown="if((event.key==='Enter'||event.key===' ')&&!event.target.closest('button,a,input,select,textarea')){event.preventDefault();openInvestmentHistory394('${item.id}')}">
      <div class="row-top">
        <span>
          <b>${esc(item.name)}</b>
          <span class="badge ${investmentTypeClass399(item.investmentType)}">${esc(investmentTypeLabel353(item.investmentType))}</span>
          <span class="badge ${item.status==='active'?'income':'fixed'}">${item.status==='active'?'진행 중':'회수 완료'}</span>
          ${item.status==='closed'?`<span class="investment-closed-inline-399">완료일 ${esc(closedDate||'설정 필요')}</span>`:''}
        </span>
        <span class="investment-balance-388">현재 투자금 ${won(current)}</span>
      </div>
      <div class="row-sub">
        <span class="investment-detail-353">
          ${hasValuation?`현재 평가 ${won(item.currentValue)}`:''}
          ${profitUse?`${hasValuation?' · ':''}<span class="investment-profit-use-389">투자수익 사용 ${won(profitUse)}</span>`:''}
          ${item.currentValueDate&&hasValuation?`<br>현재 평가금액 기준일 ${esc(item.currentValueDate)}`:''}
          ${item.startDate?`${hasValuation||profitUse?'<br>':''}시작일 ${esc(item.startDate)}`:''}
          ${String(item.memo||'').trim()?`<span class="investment-list-memo-399">${esc(String(item.memo).trim())}</span>`:''}
        </span>
        <span class="investment-row-actions-399">
          <span class="investment-row-profit-399 ${profit>0?'positive':profit<0?'negative':'zero'}">투자수익 <b>${investmentProfitText389(profit)}</b></span>
          <span class="investment-row-buttons-399">
            <button type="button" class="small-btn primary investment-cost-button-406" title="현재 투자금에 반영되어 투자수익 계산 원가가 되는 비용을 등록합니다." onclick="event.stopPropagation();openInvestmentExpense388('${item.id}')">원가 지출</button>
            <button type="button" class="small-btn" onclick="event.stopPropagation();openInvestmentReturn454('${item.id}')">투자금 반환</button>
            <button type="button" class="small-btn" onclick="event.stopPropagation();openInvestmentModal353('${item.id}')">수정</button>
            <button type="button" class="small-btn danger" onclick="event.stopPropagation();deleteInvestment353('${item.id}')">삭제</button>
          </span>
          <small class="investment-cost-button-hint-406">원가 지출은 현재 투자금에 반영</small>
        </span>
      </div>
    </div>`;
};

updateInvestmentListSummary399=function(rows){
  const summary=document.getElementById('investmentFilterSummary353');
  if(!summary)return;
  const active=rows.filter(item=>item.status==='active').length;
  const closed=rows.filter(item=>item.status==='closed').length;
  const current=rows.reduce((sum,item)=>sum+investmentCurrentAmount457(item),0);
  const profit=rows.reduce((sum,item)=>sum+Number(investmentDisplayProfit389(item)||0),0);
  summary.innerHTML=`
    <span class="investment-summary-chip-353">검색 결과 <b>${rows.length}건</b></span>
    <span class="investment-summary-chip-353">진행 중 <b>${active}건</b></span>
    <span class="investment-summary-chip-353">회수 완료 <b>${closed}건</b></span>
    <span class="investment-summary-chip-353">현재 투자금 <b>${won(current)}</b></span>
    <span class="investment-summary-chip-353">손익 <b class="${profit>=0?'positive':'negative'}">${investmentProfitText389(profit)}</b></span>`;
};

// 42차 표시 보정이 다시 '잔금' 문구를 덮어쓰지 않도록 현재 투자금 기준으로 통일합니다.
applyInvestmentDisplay42=function(){
  const all=state.investments||[];
  const total=all.reduce((sum,item)=>sum+investmentCurrentAmount457(item),0);
  const balance=document.getElementById('investmentProfit353');
  if(balance)balance.textContent=won(total);
  const breakdown=document.getElementById('investmentBalanceByType399');
  if(breakdown){
    const typeAmount=type=>all.filter(item=>item.investmentType===type)
      .reduce((sum,item)=>sum+investmentCurrentAmount457(item),0);
    breakdown.textContent=`경매 ${won(typeAmount('auction'))} · 주식 ${won(typeAmount('stock'))} · 기타 ${won(typeAmount('other'))}`;
  }
  const filtered=typeof filteredInvestments399==='function'?filteredInvestments399():all;
  const rowEls=[...document.querySelectorAll('#investmentList353 > .investment-row-353')];
  rowEls.forEach((row,index)=>{
    const item=filtered[index];
    if(!item)return;
    const value=investmentCurrentAmount457(item);
    const top=row.querySelector('.row-top > .investment-balance-388');
    if(top)top.textContent=`현재 투자금 ${won(value)}`;
  });
  const summary=document.getElementById('investmentFilterSummary353');
  if(summary){
    const chip=[...summary.querySelectorAll('.investment-summary-chip-353')]
      .find(el=>el.textContent.trim().startsWith('현재 투자금'));
    const value=chip?.querySelector('b');
    if(value)value.textContent=won(filtered.reduce((sum,item)=>sum+investmentCurrentAmount457(item),0));
  }
};

// 거래내역 모달에는 출금/반환 기록을 그대로 모두 남기되, 상단 요약은 현재 투자금과 손익만 보여줍니다.
const openInvestmentHistoryBefore457=openInvestmentHistory394;
openInvestmentHistory394=function(investmentId,open=true){
  const result=openInvestmentHistoryBefore457(investmentId,open);
  const item=(state.investments||[]).find(row=>row.id===investmentId);
  const summary=document.getElementById('investmentHistorySummary394');
  if(item&&summary){
    const current=investmentCurrentAmount457(item);
    const profit=Number(investmentDisplayProfit389(item)||0);
    summary.innerHTML=`
      <span class="investment-summary-chip-353">현재 투자금 <b>${won(current)}</b></span>
      <span class="investment-summary-chip-353">투자수익 <b>${investmentProfitText389(profit)}</b></span>`;
  }
  return result;
};

// All 검색 결과도 누적 투입/회수 대신 현재 투자금만 표시합니다.
const allSearchEntriesBefore457=allSearchEntries;
allSearchEntries=function(){
  return allSearchEntriesBefore457().map(row=>{
    if(row.type!=='investment')return row;
    const item=(state.investments||[]).find(inv=>inv.id===row.id);
    if(!item)return row;
    const current=investmentCurrentAmount457(item);
    const realized=investmentRealizedProfit388(item);
    return {...row,amount:current,detail:`${investmentTypeLabel353(item.investmentType)} · 현재 투자금 ${won(current)} · 확정손익 ${realized>=0?'+':'-'}${won(Math.abs(realized))} · ${item.status==='active'?'진행 중':'회수 완료'} ${item.memo||''}`};
  });
};

function normalizeInvestmentCopy457(){
  const overview=document.querySelector('#investments > .section > .section-head .subtle');
  if(overview)overview.textContent='현재 실제로 들어가 있는 투자금과 투자수익을 관리합니다. 반환·회수된 원금은 현재 투자금에서 빠지고 거래기록에만 남습니다.';
  const listDesc=document.querySelector('#investments .section[data-collapse-title320="투자 목록"] > .section-head .subtle');
  if(listDesc)listDesc.textContent='투자금 출금·반환은 거래내역에 그대로 남고, 목록에는 지금 실제로 들어가 있는 투자금만 표시됩니다.';
}

const renderInvestmentsBefore457=renderInvestments353;
renderInvestments353=function(){
  const result=renderInvestmentsBefore457();
  normalizeInvestmentCopy457();
  updateInvestmentOverview399();
  const rows=typeof filteredInvestments399==='function'?filteredInvestments399():(state.investments||[]);
  updateInvestmentListSummary399(rows);
  const list=document.getElementById('investmentList353');
  if(list)list.innerHTML=rows.length?rows.map(investmentRowHtml399).join(''):'<div class="empty">선택한 필터에 맞는 투자건이 없습니다.</div>';
  applyInvestmentDisplay42();
  return result;
};

// 반환 팝업 문구도 '잔금' 대신 현재 투자금으로 통일합니다.
const openInvestmentReturnBefore457=openInvestmentReturn454;
openInvestmentReturn454=function(id){
  const result=openInvestmentReturnBefore457(id);
  const summary=document.getElementById('investmentReturnSummary454');
  if(summary)summary.innerHTML=summary.innerHTML.replaceAll('투자잔금','현재 투자금');
  return result;
};



const openCompletedInvestmentProfitBefore457=openCompletedInvestmentProfit397;
openCompletedInvestmentProfit397=function(){
  ensureCompletedInvestmentProfitModal397();
  const rows=completedInvestments397();
  const totalProfit=rows.reduce((sum,item)=>sum+completedInvestmentProfit397(item),0);
  const summary=document.getElementById('completedInvestmentProfitSummary397');
  if(summary){
    summary.innerHTML=`
      <span class="investment-summary-chip-353">완료 투자 <b>${rows.length}건</b></span>
      <span class="investment-summary-chip-353">완료 투자수익 <b class="${totalProfit>=0?'positive':'negative'}">${investmentProfitText389(totalProfit)}</b></span>`;
  }
  const list=document.getElementById('completedInvestmentProfitList397');
  if(list){
    list.innerHTML=rows.length?rows.map(item=>{
      const profit=completedInvestmentProfit397(item);
      const used=investmentProfitExpenseTotal389(item.id);
      return `<div class="completed-profit-row-397">
        <span class="completed-profit-title-397"><b>${esc(item.name)}</b><small>${esc(investmentTypeLabel353(item.investmentType))} · 완료일 ${esc(item.closedDate397||'미입력')}</small></span>
        <span class="completed-profit-value-397 ${profit>=0?'positive':'negative'}">${investmentProfitText389(profit)}</span>
        <span class="completed-profit-detail-397">확정손익 ${investmentProfitText389(investmentRealizedProfit388(item))}${used?` · 투자수익 사용 ${won(used)}`:''}</span>
        <span class="completed-profit-actions-397">
          <button type="button" class="small-btn" onclick="closeDialog('completedInvestmentProfitModal397');openInvestmentHistory394('${item.id}')">거래내역</button>
          <button type="button" class="small-btn" onclick="closeDialog('completedInvestmentProfitModal397');openInvestmentModal353('${item.id}')">수정</button>
        </span>
      </div>`;
    }).join(''):'<div class="empty">회수 완료된 투자건이 없습니다.</div>';
  }
  openDialog('completedInvestmentProfitModal397');
};

normalizeInvestmentCopy457();
try{renderInvestments353()}catch(error){console.error('45.8 현재 투자금 표시 초기화 오류',error)}
;

/* ---- [115] v458-cloud-master-sync-script ---- */
// ===== 47.16차: 로그인 상태에서는 Firebase의 최신 저장본을 단일 기준자료로 사용 =====
// 로컬스토리지는 화면 캐시/안전백업 용도만 사용하며, 클라우드와 다를 때 사용자 비교를 요구하지 않습니다.
const CLOUD_MASTER_VERSION_458='46.4';
let cloudMasterReady458=false;
let cloudMasterWriting458=false;
let cloudMasterReconnect458=false;

function cloudMasterClone458(value=state){
  try{return JSON.parse(JSON.stringify(value))}catch(error){return value}
}

function cloudMasterGuard458(data={}){
  try{
    const info=cloudGuardInfo421(data);
    return info?.valid?info:null;
  }catch(error){return null}
}

async function cloudMasterServerGet458(ref){
  // 가능하면 Firestore 로컬 캐시가 아니라 서버의 최신 문서를 직접 확인합니다.
  try{return await ref.get({source:'server'})}
  catch(error){
    console.warn('45.8 서버 직접 조회 실패, 일반 조회로 재시도',error);
    return await ref.get();
  }
}

function applyCloudMaster458(data,source='클라우드 최신자료'){
  if(!data?.state)return false;
  const cloudState=normalizeState(data.state);
  const localState=cloudMasterClone458(state);
  if(!statesEqual411(localState,cloudState)){
    storeSyncBackup411(`${source} 반영 전 이 기기 자료`,localState);
    applyCloudState411(data);
  }else{
    const stamp=Math.max(
      cloudTimestampMillis411(data.clientUpdatedAt411),
      cloudTimestampMillis411(data.updatedAt)
    )||Date.now();
    setLocalUpdatedAt411(stamp);
  }
  const guard=cloudMasterGuard458(data);
  if(guard)writeSyncBase421(guard.revision,guard.guardHash,currentFirebaseUser);
  clearSyncDirty421();
  clearRestorePending421();
  syncConflictBlocked421=false;
  cloudInitialized=true;
  cloudMasterReady458=true;
  return true;
}

async function writeCloudMaster458(snapshot,{reason='자동 저장'}={}){
  if(!currentFirebaseUser||!firebaseDb)throw new Error('Firebase 로그인이 필요합니다.');
  if(!navigator.onLine)throw new Error('인터넷 연결 후 클라우드에 저장됩니다.');
  const ref=cloudDocRef();
  if(!ref)throw new Error('클라우드 저장 위치를 찾지 못했습니다.');
  const desiredState=cloudMasterClone458(snapshot);
  const desiredHash=stateHash421(desiredState);
  const clientStamp=Date.now();
  let committed=null;
  cloudMasterWriting458=true;
  cloudWriteInFlight421=true;
  try{
    // 비교창/충돌 중지 없이, 현재 클라우드 revision 다음 번호로 저장합니다.
    await firebaseDb.runTransaction(async transaction=>{
      const snap=await transaction.get(ref);
      const data=snap.exists?snap.data():{};
      const currentRevision=Math.max(0,Number(data?.[SYNC_REV_FIELD_421])||0);
      const nextRevision=currentRevision+1;
      transaction.set(ref,{
        state:desiredState,
        updatedAt:firebase.firestore.FieldValue.serverTimestamp(),
        clientUpdatedAt411:clientStamp,
        clientId:CLIENT_ID,
        email:currentFirebaseUser.email||'',
        [SYNC_REV_FIELD_421]:nextRevision,
        [SYNC_HASH_FIELD_421]:desiredHash,
        [SYNC_WRITER_FIELD_421]:CLIENT_ID,
        [SYNC_GUARD_TIME_FIELD_421]:firebase.firestore.FieldValue.serverTimestamp()
      },{merge:true});
      committed={revision:nextRevision,hash:desiredHash};
    });
    if(committed)writeSyncBase421(committed.revision,committed.hash,currentFirebaseUser);
    setLocalUpdatedAt411(clientStamp);
    clearSyncDirty421();
    clearRestorePending421();
    syncConflictBlocked421=false;
    cloudInitialized=true;
    cloudMasterReady458=true;
    try{markCloudSyncSuccess42(currentFirebaseUser)}catch(error){}
    return clientStamp;
  }finally{
    cloudWriteInFlight421=false;
    cloudMasterWriting458=false;
  }
}

// 기존 충돌검사 저장 경로가 호출되더라도 45.8에서는 동일한 클라우드 기준 저장으로 연결합니다.


async function processCloudMasterSnapshot458(data){
  if(!data?.state||cloudMasterWriting458)return;
  try{
    const cloudState=normalizeState(data.state);
    const localState=cloudMasterClone458(state);
    const same=statesEqual411(localState,cloudState);
    // 내 저장 결과라도 기준번호는 갱신합니다.
    const guard=cloudMasterGuard458(data);
    if(guard)writeSyncBase421(guard.revision,guard.guardHash,currentFirebaseUser);
    if(!same){
      applyCloudMaster458(data,'다른 기기의 클라우드 최신자료');
      setCloudStatus('online','클라우드 최신 변경사항 반영됨',currentFirebaseUser?.email||'');
    }else{
      clearSyncDirty421();
      cloudMasterReady458=true;
      cloudInitialized=true;
      setCloudStatus('online','자동 동기화 중',currentFirebaseUser?.email||'');
    }
  }catch(error){
    console.error(error);
    setCloudStatus('','클라우드 반영 실패',error.message||'최신 자료를 반영하지 못했습니다.');
  }
}

handleAuthState=async function(user){
  currentFirebaseUser=user||null;
  updateAuthUI();
  if(cloudUnsubscribe){try{cloudUnsubscribe()}catch(error){}cloudUnsubscribe=null}
  if(!user){
    cloudMasterReady458=false;
    cloudInitialized=false;
    syncConflictBlocked421=false;
    setCloudStatus('','이 기기에 저장 중','로그인하면 클라우드 최신자료를 기준으로 사용합니다.');
    return;
  }
  cloudMasterReady458=false;
  syncConflictBlocked421=false;
  setCloudStatus('syncing','클라우드 최신자료 불러오는 중',user.email||'');
  const ref=cloudDocRef();
  try{
    const snap=await cloudMasterServerGet458(ref);
    if(snap.exists&&snap.data()?.state){
      applyCloudMaster458(snap.data(),'앱 시작 시 클라우드 최신자료');
    }else{
      // 클라우드에 자료가 전혀 없는 계정만 현재 기기 자료로 최초 생성합니다.
      await writeCloudMaster458(cloudMasterClone458(state),{reason:'최초 클라우드 생성'});
    }
    cloudMasterReady458=true;
    cloudInitialized=true;
    setCloudStatus('online','클라우드 최신자료 사용 중',user.email||'');
    cloudUnsubscribe=ref.onSnapshot(doc=>{
      if(doc.exists)processCloudMasterSnapshot458(doc.data());
    },error=>{
      console.error(error);
      setCloudStatus('','동기화 연결 오류',error.message||'클라우드 연결 오류');
    });
  }catch(error){
    console.error(error);
    cloudMasterReady458=false;
    cloudInitialized=false;
    setCloudStatus('','클라우드 최신자료 확인 실패','현재 화면은 임시 로컬 자료입니다. 인터넷 연결 후 자동으로 다시 확인합니다.');
  }
};

// 더 이상 자료 비교가 필요하지 않습니다. 호출되면 최신 클라우드만 다시 불러옵니다.
recheckCloudSync411=async function(){
  if(!currentFirebaseUser){openAuthModal('login');return}
  await handleAuthState(currentFirebaseUser);
};
refreshLatestData412=recheckCloudSync411;


// 오프라인에서 오래된 로컬 자료가 바로 업로드되지 않도록, 재연결 시 서버 자료를 먼저 다시 읽습니다.
window.addEventListener('offline',()=>{
  cloudMasterReady458=false;
  cloudMasterReconnect458=true;
  if(currentFirebaseUser)setCloudStatus('','오프라인 · 로컬 임시 저장','다시 연결되면 클라우드 최신자료를 먼저 불러옵니다.');
});
window.addEventListener('online',()=>{
  if(!currentFirebaseUser)return;
  cloudMasterReady458=false;
  cloudMasterReconnect458=false;
  setTimeout(()=>handleAuthState(currentFirebaseUser),50);
});


installSyncSafetyBox411=function(){
  const grid=document.querySelector('#settings .settings-grid');if(!grid)return;
  let box=document.getElementById('cloudSyncSafety411');
  if(!box){box=document.createElement('div');box.id='cloudSyncSafety411';box.className='settings-box cloud-sync-safety-411';grid.appendChild(box)}
  const backup=latestSyncBackup411();
  box.innerHTML=`<h3>클라우드 기준 자동 동기화</h3><p>로그인 상태에서는 앱을 열 때 Firebase에 마지막으로 저장된 자료를 먼저 불러오고, 다른 기기의 변경사항도 자동 반영합니다. 로컬 자료와 비교해서 선택하는 단계는 사용하지 않습니다.</p><div class="sync-backup-meta-411">${backup?`최근 안전백업: ${esc(new Date(backup.createdAt).toLocaleString('ko-KR'))} · ${esc(backup.source||'자료')}`:'저장된 동기화 안전백업이 없습니다.'}</div><div class="actions"><button type="button" class="small-btn" onclick="downloadSyncBackup411()" ${backup?'':'disabled'}>안전백업 다운로드</button><button type="button" class="small-btn" onclick="restoreSyncBackup411()" ${backup?'':'disabled'}>최근 안전백업 복원</button></div>`;
};

function forceVersion458(){
  document.title='가계부 52차';
  document.querySelectorAll('.version-pill').forEach(el=>el.textContent='52차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const p=box.querySelector('p'),b=box.querySelector('.badge');
    if(p)p.innerHTML='<b>가계부 52차</b>가 적용되어 있습니다. 로그인 상태에서는 로컬 자료 비교 없이 Firebase의 최신 저장본을 기준으로 자동 불러오기·자동 동기화합니다.';
    if(b)b.textContent='현재 버전 52차';
  }
  installSyncSafetyBox411();
}

// 백업 파일/내부 버전도 현재 차수로 유지합니다.
const buildBackupBefore458=buildBackup27;
buildBackup27=function(scope='all'){
  const data=buildBackupBefore458(scope);
  data.backupVersion='46.4';
  return data;
};

forceVersion458();
setTimeout(forceVersion458,0);
setTimeout(forceVersion458,800);
setTimeout(forceVersion458,1800);
;

/* ---- [116] v459-investment-completed-principal-restore ---- */
// 45.7/45.8에서 모든 회수완료 투자에 대해 과거 원금을 숨긴 것이 과도했습니다.
// 실제로 끝난 투자(예: 매도까지 끝난 경매)는 원금/회수/손익을 다시 보여주되,
// 패찰·미낙찰처럼 보증금만 그대로 돌려받은 건은 현재 투자금 0원 + 거래이력만 남깁니다.
function investmentIsBidDepositOnly459(item){
  if(!item || item.investmentType!=='auction' || item.status!=='closed') return false;
  const total=Math.max(0,Number(investmentPrincipalTotal354(item)||0));
  if(total<=0) return false;
  const expense=Math.max(0,Number(investmentExpenseTotal388(item.id)||0));
  const baseRecovered=Math.max(0,Number(item.recoveredAmount||0));
  if(expense>0 || baseRecovered>0) return false;

  const deposits=linkedInvestmentFlows354(item.id,'deposit');
  const marked=deposits.filter(flow=>flow.investmentReturn454===true);
  if(!marked.length) return false;

  const returnedPrincipal=marked.reduce((sum,flow)=>sum+Math.max(0,Number(flow.investmentPrincipalReturn||0)),0);
  const profit=marked.reduce((sum,flow)=>sum+Math.max(0,Number(flow.investmentProfit||0)),0);
  const loss=marked.reduce((sum,flow)=>sum+Math.max(0,Number(flow.investmentLoss||0)),0);
  const otherInvestmentDeposits=deposits.filter(flow=>flow.investmentReturn454!==true && (
    Number(flow.investmentPrincipalReturn||0)!==0 ||
    Number(flow.investmentProfit||0)!==0 ||
    Number(flow.investmentLoss||0)!==0 ||
    Number(flow.amount||0)!==0
  ));

  return returnedPrincipal>=total && profit===0 && loss===0 && otherInvestmentDeposits.length===0;
}

function investmentCompletedPrincipal459(item){
  return Math.max(0,Number(investmentPrincipalTotal354(item)||0));
}
function investmentCompletedRecovered459(item){
  return Math.max(0,Number(investmentRecoveredTotal354(item)||0));
}

// 목록: 진행중은 현재 투자금만, 실제 회수완료 투자는 원금/회수/손익을 보존,
// 패찰 보증금 반환 건은 원금을 투자실적으로 보이지 않게 합니다.
investmentRowHtml399=function(item){
  const current=investmentCurrentAmount457(item);
  const profitUse=typeof investmentProfitExpenseTotal389==='function'?investmentProfitExpenseTotal389(item.id):0;
  const profit=Number(investmentDisplayProfit389(item)||0);
  const hasValuation=investmentHasValuation388(item);
  const closedDate=item.status==='closed'&&typeof investmentClosedFallback399==='function'
    ?investmentClosedFallback399(item):'';
  const bidDepositOnly=investmentIsBidDepositOnly459(item);
  const principal=investmentCompletedPrincipal459(item);
  const recovered=investmentCompletedRecovered459(item);

  let detail='';
  if(item.status==='closed'){
    if(bidDepositOnly){
      detail=`입찰보증금 반환 완료 · 현재 투자금 <b>${won(current)}</b>`;
    }else{
      detail=`투자원금 <b>${won(principal)}</b> · 회수금 ${won(recovered)} · 현재 투자금 <b>${won(current)}</b>`;
    }
  }else{
    detail=`현재 투자금 <b>${won(current)}</b>`;
  }
  if(hasValuation) detail+=` · 현재 평가 ${won(item.currentValue)}`;
  if(profitUse) detail+=` · <span class="investment-profit-use-389">투자수익 사용 ${won(profitUse)}</span>`;
  if(item.currentValueDate&&hasValuation) detail+=`<br>현재 평가금액 기준일 ${esc(item.currentValueDate)}`;
  if(item.startDate) detail+=`<br>시작일 ${esc(item.startDate)}`;
  if(String(item.memo||'').trim()) detail+=`<span class="investment-list-memo-399">${esc(String(item.memo).trim())}</span>`;

  return `
    <div class="two-line-row investment-row-353 investment-history-clickable-394"
      role="button" tabindex="0"
      onclick="if(!event.target.closest('button,a,input,select,textarea'))openInvestmentHistory394('${item.id}')"
      onkeydown="if((event.key==='Enter'||event.key===' ')&&!event.target.closest('button,a,input,select,textarea')){event.preventDefault();openInvestmentHistory394('${item.id}')}" >
      <div class="row-top">
        <span>
          <b>${esc(item.name)}</b>
          <span class="badge ${investmentTypeClass399(item.investmentType)}">${esc(investmentTypeLabel353(item.investmentType))}</span>
          <span class="badge ${item.status==='active'?'income':'fixed'}">${item.status==='active'?'진행 중':'회수 완료'}</span>
          ${item.status==='closed'?`<span class="investment-closed-inline-399">완료일 ${esc(closedDate||'설정 필요')}</span>`:''}
        </span>
        <span class="investment-balance-388">현재 투자금 ${won(current)}</span>
      </div>
      <div class="row-sub">
        <span class="investment-detail-353">${detail}</span>
        <span class="investment-row-actions-399">
          <span class="investment-row-profit-399 ${profit>0?'positive':profit<0?'negative':'zero'}">투자수익 <b>${investmentProfitText389(profit)}</b></span>
          <span class="investment-row-buttons-399">
            <button type="button" class="small-btn primary investment-cost-button-406" title="현재 투자금에 반영되어 투자수익 계산 원가가 되는 비용을 등록합니다." onclick="event.stopPropagation();openInvestmentExpense388('${item.id}')">원가 지출</button>
            <button type="button" class="small-btn" onclick="event.stopPropagation();openInvestmentReturn454('${item.id}')">투자금 반환</button>
            <button type="button" class="small-btn" onclick="event.stopPropagation();openInvestmentModal353('${item.id}')">수정</button>
            <button type="button" class="small-btn danger" onclick="event.stopPropagation();deleteInvestment353('${item.id}')">삭제</button>
          </span>
          <small class="investment-cost-button-hint-406">원가 지출은 현재 투자금에 반영</small>
        </span>
      </div>
    </div>`;
};

// 거래내역: 완료된 실제 투자에는 투자원금/회수금이 반드시 남아 보이게 합니다.
const openInvestmentHistoryBefore459=openInvestmentHistory394;
openInvestmentHistory394=function(investmentId,open=true){
  const result=openInvestmentHistoryBefore459(investmentId,open);
  const item=(state.investments||[]).find(row=>row.id===investmentId);
  const summary=document.getElementById('investmentHistorySummary394');
  if(!item||!summary) return result;

  const current=investmentCurrentAmount457(item);
  const profit=Number(investmentDisplayProfit389(item)||0);
  const bidDepositOnly=investmentIsBidDepositOnly459(item);
  if(item.status==='closed'&&!bidDepositOnly){
    summary.innerHTML=`
      <span class="investment-summary-chip-353">투자원금 <b>${won(investmentCompletedPrincipal459(item))}</b></span>
      <span class="investment-summary-chip-353">회수금 <b>${won(investmentCompletedRecovered459(item))}</b></span>
      <span class="investment-summary-chip-353">현재 투자금 <b>${won(current)}</b></span>
      <span class="investment-summary-chip-353">투자수익 <b>${investmentProfitText389(profit)}</b></span>`;
  }else if(bidDepositOnly){
    summary.innerHTML=`
      <span class="investment-summary-chip-353">입찰보증금 반환 <b>완료</b></span>
      <span class="investment-summary-chip-353">현재 투자금 <b>${won(current)}</b></span>
      <span class="investment-summary-chip-353">투자수익 <b>${investmentProfitText389(profit)}</b></span>`;
  }else{
    summary.innerHTML=`
      <span class="investment-summary-chip-353">현재 투자금 <b>${won(current)}</b></span>
      <span class="investment-summary-chip-353">투자수익 <b>${investmentProfitText389(profit)}</b></span>`;
  }
  return result;
};

// 45.8의 후처리가 목록의 "현재 투자금"만 덮어쓰도록 두되 원금/회수 상세는 건드리지 않습니다.
normalizeInvestmentCopy457();
try{renderInvestments353();}catch(error){console.error('45.9 완료투자 원금 표시 복원 오류',error)}
;

/* ---- [117] v460-cloud-local-edit-protection-script ---- */
// 카드/통장 등 로컬 수정 직후 Firestore listener가 아직 저장 전의 이전 클라우드 스냅샷을
// 먼저 전달해 수정값을 되돌리는 현상을 막습니다. 로컬 변경이 저장 대기/저장 중일 때는
// 원격 스냅샷을 화면에 적용하지 않고, 저장 완료 뒤 revision이 더 높은 새 스냅샷만 반영합니다.
let localEditSerial460=0;
let latestSavedSerial460=0;
let cloudSavePending460=false;
let deferredRemote460=null;

const writeCloudMasterBefore460=writeCloudMaster458;
writeCloudMaster458=async function(snapshot,options={}){
  const serialAtStart=localEditSerial460;
  try{
    const result=await writeCloudMasterBefore460(snapshot,options);
    // 저장 중에 사용자가 다시 수정했다면 이전 저장 완료가 dirty 상태를 지우지 못하게 합니다.
    if(localEditSerial460>serialAtStart){
      markSyncDirty421();
    }
    return result;
  }finally{
    if(localEditSerial460>serialAtStart){
      markSyncDirty421();
    }
  }
};

function remoteRevision460(data={}){
  try{
    const info=cloudMasterGuard458(data);
    return info?Number(info.revision||0):0;
  }catch(error){return 0}
}

function baseRevision460(){
  try{return Number(readSyncBase421(currentFirebaseUser)?.revision||0)}catch(error){return 0}
}

scheduleCloudSave=function(){
  try{safeStateLocalWrite476()}catch(error){}
  markSyncDirty421();
  localEditSerial460+=1;
  const serial=localEditSerial460;

  if(!currentFirebaseUser||!firebaseDb)return;
  if(!navigator.onLine||!cloudMasterReady458){
    setCloudStatus('','클라우드 연결 대기','인터넷 연결 시 최근 클라우드 자료를 먼저 확인한 뒤 저장합니다.');
    return;
  }

  clearTimeout(cloudSaveTimer);
  const snapshot=cloudMasterClone458(state);
  cloudSavePending460=true;
  setCloudStatus('syncing','클라우드 저장 중',currentFirebaseUser.email||'');

  cloudSaveTimer=setTimeout(async()=>{
    cloudSavePending460=false;
    try{
      await writeCloudMaster458(snapshot,{reason:'자동 저장'});
      if(serial===localEditSerial460){
        latestSavedSerial460=serial;
        clearSyncDirty421();
        deferredRemote460=null;
        setCloudStatus('online','자동 동기화 완료',currentFirebaseUser.email||'');
      }else{
        // 더 최근 수정이 이미 있으므로 이 저장은 중간 단계입니다.
        markSyncDirty421();
        setCloudStatus('syncing','최근 수정사항 저장 대기',currentFirebaseUser.email||'');
      }
    }catch(error){
      console.error(error);
      markSyncDirty421();
      setCloudStatus('','자동 저장 실패',error.message||'인터넷 연결을 확인해주세요.');
    }
  },500);
};

processCloudMasterSnapshot458=async function(data){
  if(!data?.state)return;

  try{
    const incomingRevision=remoteRevision460(data);
    const currentBaseRevision=baseRevision460();

    // 현재 기기에서 수정값이 아직 클라우드에 확정되지 않았다면 이전 원격값을 절대 덮어쓰지 않습니다.
    if(cloudMasterWriting458||cloudSavePending460||isSyncDirty421()){
      deferredRemote460=data;
      return;
    }

    // 이미 이 기기가 확인/저장한 revision보다 같거나 오래된 listener 이벤트는 무시합니다.
    if(incomingRevision&&currentBaseRevision&&incomingRevision<=currentBaseRevision){
      return;
    }

    const cloudState=normalizeState(data.state);
    const localState=cloudMasterClone458(state);
    const same=statesEqual411(localState,cloudState);
    const guard=cloudMasterGuard458(data);

    if(guard)writeSyncBase421(guard.revision,guard.guardHash,currentFirebaseUser);

    if(!same){
      applyCloudMaster458(data,'다른 기기의 클라우드 최신자료');
      setCloudStatus('online','클라우드 최신 변경사항 반영됨',currentFirebaseUser?.email||'');
    }else{
      clearSyncDirty421();
      cloudMasterReady458=true;
      cloudInitialized=true;
      setCloudStatus('online','자동 동기화 중',currentFirebaseUser?.email||'');
    }
  }catch(error){
    console.error(error);
    setCloudStatus('','클라우드 반영 실패',error.message||'최신 자료를 반영하지 못했습니다.');
  }
};

// 앱 시작 후 최초 클라우드 반영은 기존 45.8 방식 그대로 유지합니다.
// 이후 사용자가 실제로 수정한 순간부터만 위 저장 보호가 동작합니다.
function forceVersion460(){
  document.title='가계부 52차';
  document.querySelectorAll('.version-pill').forEach(el=>el.textContent='52차');
  const box=[...document.querySelectorAll('#settings .settings-box')]
    .find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const p=box.querySelector('p'),b=box.querySelector('.badge');
    if(p)p.innerHTML='<b>가계부 52차</b>가 적용되어 있습니다. 카드·통장 등 수정 직후 저장 전의 이전 클라우드 스냅샷이 수정값을 되돌리지 않도록 저장 대기/저장 중 원격 롤백을 차단합니다.';
    if(b)b.textContent='현재 버전 52차';
  }
}

const buildBackupBefore460=buildBackup27;
buildBackup27=function(scope='all'){
  const data=buildBackupBefore460(scope);
  data.backupVersion='46.4';
  return data;
};

forceVersion460();
window.addEventListener('load',()=>setTimeout(forceVersion460,0));
setTimeout(forceVersion460,900);
setTimeout(forceVersion460,2200);
;

/* ---- [118] v461-cloud-activity-script ---- */
// ===== 47.16차: "최근 동기화"를 실제 클라우드 기준시각과 최근 입력/수정 내역으로 분리 =====
const LAST_LOCAL_ACTIVITY_KEY_461='household_book_last_local_activity_461';
const LAST_CLOUD_SEEN_KEY_461='household_book_last_cloud_seen_461';

function cloneForActivity461(value){
  try{return JSON.parse(JSON.stringify(value||{}))}catch(error){return {}}
}
function readLocalActivity461(){
  try{
    const value=JSON.parse(localStorage.getItem(LAST_LOCAL_ACTIVITY_KEY_461)||'null');
    const at=Number(value?.at||0);
    return value&&Number.isFinite(at)&&at>0?{...value,at}:null;
  }catch(error){return null}
}
function writeLocalActivity461(activity){
  if(!activity)return;
  try{localStorage.setItem(LAST_LOCAL_ACTIVITY_KEY_461,JSON.stringify(activity))}catch(error){}
}
function readCloudSeen461(){
  try{
    const value=JSON.parse(localStorage.getItem(LAST_CLOUD_SEEN_KEY_461)||'null');
    const at=Number(value?.at||0);
    if(value&&Number.isFinite(at)&&at>0)return {...value,at};
  }catch(error){}
  try{
    const old=readLastCloudSync42?.();
    if(old?.at)return {at:Number(old.at),id:String(old.id||'')};
  }catch(error){}
  return null;
}
function writeCloudSeen461(at,user=currentFirebaseUser){
  at=Number(at||0);
  if(!Number.isFinite(at)||at<=0)return;
  const item={at,id:String(user?.email||user?.uid||'').trim()};
  try{localStorage.setItem(LAST_CLOUD_SEEN_KEY_461,JSON.stringify(item))}catch(error){}
}
function cloudDataTime461(data={}){
  try{
    return Math.max(
      Number(cloudTimestampMillis411?.(data.updatedAt)||0),
      Number(cloudTimestampMillis411?.(data.clientUpdatedAt411)||0)
    )||0;
  }catch(error){return 0}
}
const formatterCloud4843=new Intl.DateTimeFormat('ko-KR',{year:'numeric',month:'numeric',day:'numeric',
    hour:'numeric',minute:'2-digit',second:'2-digit',hour12:true});
function formatCloudTime461(value){
  const date=new Date(Number(value||0));
  if(Number.isNaN(date.getTime()))return '';
  return formatterCloud4843.format(date);
}
const formatterActivity4843=new Intl.DateTimeFormat('ko-KR',{month:'numeric',day:'numeric',
    hour:'numeric',minute:'2-digit',hour12:true});
function formatActivityTime461(value){
  const date=new Date(Number(value||0));
  if(Number.isNaN(date.getTime()))return '';
  return formatterActivity4843.format(date);
}
function normalizedRowForCompare461(row={}){
  const copy={...row};
  delete copy.schedules;
  return copy;
}
function changedRow461(beforeRows=[],afterRows=[]){
  const beforeMap=new Map((Array.isArray(beforeRows)?beforeRows:[]).map(row=>[row?.id,row]));
  const after=Array.isArray(afterRows)?afterRows:[];
  const added=after.filter(row=>row?.id&&!beforeMap.has(row.id));
  if(added.length)return {kind:'add',row:added[added.length-1],before:null};
  const changed=after.filter(row=>{
    const old=beforeMap.get(row?.id);
    if(!old)return false;
    try{
      return JSON.stringify(normalizedRowForCompare461(old))!==JSON.stringify(normalizedRowForCompare461(row));
    }catch(error){return false}
  });
  if(changed.length){
    const row=changed[changed.length-1];
    return {kind:'edit',row,before:beforeMap.get(row.id)||null};
  }
  const afterIds=new Set(after.map(row=>row?.id));
  const deleted=(Array.isArray(beforeRows)?beforeRows:[]).filter(row=>row?.id&&!afterIds.has(row.id));
  if(deleted.length)return {kind:'delete',row:deleted[deleted.length-1],before:deleted[deleted.length-1]};
  return null;
}
function activityLabel461(before={},after={}){
  // 카드지출을 먼저 확인해 고정항목 자동생성보다 실제 사용자의 카드 입력/수정을 우선 표시합니다.
  const purchaseChange=changedRow461(before?.purchases,after?.purchases);
  if(purchaseChange){
    const row=purchaseChange.row||{};
    const action=purchaseChange.kind==='add'?'카드지출 입력':purchaseChange.kind==='edit'?'카드지출 수정':'카드지출 삭제';
    return `${action} · ${String(row.merchant||'사용처')} · ${won(Number(row.totalAmount||0))}`;
  }

  const cashBefore=(Array.isArray(before?.cashflows)?before.cashflows:[]).filter(row=>!row?.generatedByRecurring);
  const cashAfter=(Array.isArray(after?.cashflows)?after.cashflows:[]).filter(row=>!row?.generatedByRecurring);
  const cashChange=changedRow461(cashBefore,cashAfter);
  if(cashChange){
    const row=cashChange.row||{};
    const typeName={
      income:'소득',expense:'직접지출',deposit:'통장입금',withdrawal:'통장출금',
      transfer:'통장이체',planned_income:'예정소득'
    }[row.type]||'통장거래';
    const action=cashChange.kind==='add'?'입력':cashChange.kind==='edit'?'수정':'삭제';
    const description=String(row.description||row.memo||typeName).trim()||typeName;
    return `${typeName} ${action} · ${description} · ${won(Number(row.amount||0))}`;
  }

  const debtChange=changedRow461(before?.debts,after?.debts);
  if(debtChange){
    const row=debtChange.row||{};
    const typeName=row.type==='payable'?'줄 돈':'받을 돈';
    const action=debtChange.kind==='add'?'입력':debtChange.kind==='edit'?'수정':'삭제';
    return `${typeName} ${action} · ${String(row.title||row.person||typeName)} · ${won(Number(row.amount||0))}`;
  }

  return '';
}
function markLocalActivityFromState461(before,after){
  const label=activityLabel461(before,after);
  if(!label)return null;
  const item={at:Date.now(),label};
  writeLocalActivity461(item);
  return item;
}
function ensureCloudActivity461(){
  const info=document.querySelector('.cloud-info');
  if(!info)return null;
  let line=document.getElementById('cloudActivity461');
  if(!line){
    line=document.createElement('span');
    line.id='cloudActivity461';
    info.appendChild(line);
  }
  return line;
}
function cloudPending461(kind='',title=''){
  try{
    return Boolean(
      currentFirebaseUser&&(
        kind==='syncing'||
        /저장 중|동기화 중|저장 대기/.test(String(title||''))||
        (typeof cloudSavePending460!=='undefined'&&cloudSavePending460)||
        (typeof cloudMasterWriting458!=='undefined'&&cloudMasterWriting458)||
        (typeof isSyncDirty421==='function'&&isSyncDirty421())
      )
    );
  }catch(error){return kind==='syncing'}
}
function renderCloudSyncStatus461(kind='',title='',detail=''){
  const titleEl=document.getElementById('cloudTitle');
  const subtitleEl=document.getElementById('cloudSubtitle');
  const activityEl=ensureCloudActivity461();
  if(!titleEl||!subtitleEl)return;

  const id=String(currentFirebaseUser?.email||currentFirebaseUser?.uid||detail||'').trim();
  const activity=readLocalActivity461();
  const cloud=readCloudSeen461();
  const cloudTime=formatCloudTime461(cloud?.at);
  const activityTime=formatActivityTime461(activity?.at);
  const pending=cloudPending461(kind,title);
  const activityNewer=Boolean(activity?.at&&(!cloud?.at||activity.at>cloud.at));

  if(!currentFirebaseUser){
    titleEl.textContent='이 기기에 저장 중';
    subtitleEl.textContent='로그인하면 클라우드 최신자료와 자동 동기화합니다.';
    if(activityEl){
      activityEl.className='';
      activityEl.textContent=activity
        ?`최근 입력/수정 ${activityTime} · ${activity.label}`
        :'최근 입력/수정 기록 없음';
    }
    return;
  }

  const failed=/실패|오프라인|연결 대기|확인 실패|오류/.test(String(title||''));
  if(failed){
    titleEl.textContent=cloudTime
      ?`${String(title||'클라우드 저장 확인 필요')} · 최근 클라우드 저장 ${cloudTime}`
      :String(title||'클라우드 저장 확인 필요');
  }else if(pending){
    titleEl.textContent=cloudTime
      ?`클라우드 저장 중… · 최근 저장 ${cloudTime}`
      :'클라우드 저장 중…';
  }else if(activityNewer){
    // 화면 데이터는 남아 있어도 마지막 클라우드 기준시각보다 새 로컬 입력이 있으면
    // "동기화 완료"라고 단정하지 않고 사용자가 즉시 알아볼 수 있게 표시합니다.
    titleEl.textContent=cloudTime
      ?`클라우드 저장 확인 필요 · 최근 저장 ${cloudTime}`
      :'클라우드 저장 확인 필요';
  }else{
    titleEl.textContent=cloudTime
      ?`클라우드 저장 완료 · 최근 저장 ${cloudTime}`
      :'클라우드 연결됨 · 저장 기록 없음';
  }

  subtitleEl.textContent=`ID: ${id||'-'}`;

  if(activityEl){
    const reflected=Boolean(activity?.at&&cloud?.at&&cloud.at>=activity.at&&!pending);
    activityEl.className=reflected?'saved-461':activity?'pending-461':'';
    activityEl.textContent=activity
      ?`최근 입력/수정 ${activityTime} · ${activity.label}${reflected?' · 클라우드 반영 확인 완료':' · 클라우드 반영 확인 전'}`
      :'최근 입력/수정 기록 없음';
  }
}

// 기존 "최근 동기화" 표시 함수를 대체합니다.
renderCloudSyncStatus42=renderCloudSyncStatus461;

// 이 기기에서 Firebase 쓰기가 성공하면 클라우드 기준시각도 함께 갱신합니다.
const markCloudSyncSuccessBefore461=markCloudSyncSuccess42;
markCloudSyncSuccess42=function(user=currentFirebaseUser){
  const at=markCloudSyncSuccessBefore461(user);
  writeCloudSeen461(at,user);
  renderCloudSyncStatus461('online','자동 저장 완료',user?.email||'');
  return at;
};

// 앱 시작/다른 기기 변경으로 클라우드 자료를 실제 적용했을 때도
// "최근 저장" 시각을 클라우드 문서의 최신 시각으로 갱신합니다.
const applyCloudMasterBefore461=applyCloudMaster458;
applyCloudMaster458=function(data,source='클라우드 최신자료'){
  const result=applyCloudMasterBefore461(data,source);
  if(result){
    const at=cloudDataTime461(data)||Date.now();
    writeCloudSeen461(at,currentFirebaseUser);
    renderCloudSyncStatus461('online','클라우드 최신자료 반영됨',currentFirebaseUser?.email||'');
  }
  return result;
};

// 실제 거래 입력/수정 직전의 로컬 저장본과 현재 state를 비교해서
// 어떤 거래를 마지막으로 입력/수정했는지 기록합니다.
const saveStateBefore461=saveState;
saveState=function(...args){
  let before={};
  try{before=JSON.parse(localStorage.getItem(STORE_KEY)||'{}')||{}}catch(error){}
  const after=cloneForActivity461(state);
  const activity=markLocalActivityFromState461(before,after);
  if(activity&&currentFirebaseUser){
    renderCloudSyncStatus461('syncing','최근 변경사항 저장 대기',currentFirebaseUser.email||'');
  }
  const result=saveStateBefore461(...args);
  renderCloudSyncStatus461(
    cloudPending461()?'syncing':'online',
    cloudPending461()?'최근 변경사항 저장 대기':'자동 동기화 완료',
    currentFirebaseUser?.email||''
  );
  return result;
};

function forceVersion461(){
  document.title='가계부 52차';
  document.querySelectorAll('.version-pill').forEach(el=>el.textContent='52차');
  const box=[...document.querySelectorAll('#settings .settings-box')]
    .find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const p=box.querySelector('p'),b=box.querySelector('.badge');
    if(p)p.innerHTML='<b>가계부 52차</b>가 적용되어 있습니다. 상단에 실제 클라우드 기준 저장시각과 최근 입력·수정 거래를 따로 표시하여 저장 여부를 헷갈리지 않게 확인할 수 있습니다.';
    if(b)b.textContent='현재 버전 52차';
  }
}

const buildBackupBefore461=buildBackup27;
buildBackup27=function(scope='all'){
  const data=buildBackupBefore461(scope);
  data.backupVersion='46.4';
  return data;
};

forceVersion461();
ensureCloudActivity461();
renderCloudSyncStatus461(
  currentFirebaseUser?'online':'',
  currentFirebaseUser?'자동 동기화 완료':'',
  currentFirebaseUser?.email||''
);
window.addEventListener('load',()=>setTimeout(()=>{
  forceVersion461();
  ensureCloudActivity461();
  renderCloudSyncStatus461(
    currentFirebaseUser?'online':'',
    currentFirebaseUser?'자동 동기화 완료':'',
    currentFirebaseUser?.email||''
  );
},0));
setTimeout(forceVersion461,900);
setTimeout(forceVersion461,2200);
;

/* ---- [119] v462-cloud-activity-shared-script ---- */
// 46.1에서는 최근 입력/수정 문구가 각 기기의 localStorage에만 있어
// PC에서 기록한 삭제/수정 내역을 모바일이 알 수 없었습니다.
// 46.3부터는 상태 저장 성공 시 동일한 최근 활동 메타데이터를 Firebase 문서에도 보관하고,
// 앱 시작/실시간 스냅샷 수신 시 해당 값을 로컬 표시용 저장소로 복원합니다.
const CLOUD_ACTIVITY_FIELD_462='lastActivity462';

function normalizeSharedActivity462(value){
  if(!value||typeof value!=='object'||Array.isArray(value))return null;
  const at=Number(value.at||0);
  const label=String(value.label||'').trim();
  if(!Number.isFinite(at)||at<=0||!label)return null;
  return {at,label};
}

function importSharedActivity462(data,shouldRender=true){
  const activity=normalizeSharedActivity462(data?.[CLOUD_ACTIVITY_FIELD_462]);
  if(!activity)return false;
  const current=readLocalActivity461();
  // 다른 기기에서 더 최근에 저장한 활동만 덮어씁니다.
  if(!current||activity.at>=Number(current.at||0)){
    writeLocalActivity461(activity);
    if(shouldRender){
      try{renderCloudSyncStatus461('online','클라우드 최근 활동 반영',currentFirebaseUser?.email||'')}catch(error){}
    }
    return true;
  }
  return false;
}

async function writeSharedActivity462(activity){
  const normalized=normalizeSharedActivity462(activity);
  if(!normalized||!currentFirebaseUser||!firebaseDb||!navigator.onLine)return false;
  const ref=cloudDocRef();
  if(!ref)return false;
  try{
    await ref.set({
      [CLOUD_ACTIVITY_FIELD_462]:{
        ...normalized,
        clientId:typeof CLIENT_ID!=='undefined'?CLIENT_ID:'',
        email:currentFirebaseUser.email||''
      },
      lastActivityUpdatedAt462:firebase.firestore.FieldValue.serverTimestamp()
    },{merge:true});
    return true;
  }catch(error){
    console.warn('46.3 최근 입력/수정 클라우드 메타데이터 저장 실패',error);
    return false;
  }
}

// 상태 본문이 정상 저장된 다음, 그 저장과 함께 보이던 최근 입력/수정 설명도 공유합니다.
const writeCloudMasterBefore462=writeCloudMaster458;

// 앱을 처음 열어 클라우드 기준자료를 적용할 때 최근 활동도 함께 가져옵니다.
const applyCloudMasterBefore462=applyCloudMaster458;
applyCloudMaster458=function(data,source='클라우드 최신자료'){
  importSharedActivity462(data,false);
  const result=applyCloudMasterBefore462(data,source);
  try{renderCloudSyncStatus461('online','클라우드 최신자료 반영됨',currentFirebaseUser?.email||'')}catch(error){}
  return result;
};

// 이미 화면이 열린 상태에서 다른 기기의 메타데이터만 바뀌어도 즉시 표시를 갱신합니다.
const processCloudMasterSnapshotBefore462=processCloudMasterSnapshot458;

// 서버 직접 조회 결과가 동일한 state라서 apply가 생략되는 경로도 대비해
// 인증 직후 문서 스냅샷에서 활동 메타데이터를 읽을 수 있도록 서버 조회를 감쌉니다.
const cloudMasterServerGetBefore462=cloudMasterServerGet458;
cloudMasterServerGet458=async function(ref){
  const snap=await cloudMasterServerGetBefore462(ref);
  try{if(snap?.exists)importSharedActivity462(snap.data(),false)}catch(error){}
  return snap;
};

function forceVersion462(){
  document.title='가계부 52차';
  document.querySelectorAll('.version-pill').forEach(el=>el.textContent='52차');
  const box=[...document.querySelectorAll('#settings .settings-box')]
    .find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const p=box.querySelector('p'),b=box.querySelector('.badge');
    if(p)p.innerHTML='<b>가계부 52차</b>가 적용되어 있습니다. 최근 입력·수정·삭제 내역도 클라우드 메타데이터로 함께 저장하여 PC와 모바일에서 동일한 최근 활동을 표시합니다.';
    if(b)b.textContent='현재 버전 52차';
  }
}

const buildBackupBefore462=buildBackup27;
buildBackup27=function(scope='all'){
  const data=buildBackupBefore462(scope);
  data.backupVersion='46.4';
  return data;
};

forceVersion462();
try{renderCloudSyncStatus461(currentFirebaseUser?'online':'',currentFirebaseUser?'자동 동기화 완료':'',currentFirebaseUser?.email||'')}catch(error){}
window.addEventListener('load',()=>setTimeout(forceVersion462,0));
setTimeout(forceVersion462,900);
setTimeout(forceVersion462,2200);
;

/* ---- [120] v463-investment-current-vs-history-script ---- */
// 현재 투자금이 다시 생겼다면 과거에 '회수 완료'였더라도 현재 상태는 진행 중이어야 합니다.
// 과거 회수 이력은 거래내역에 남아 있으므로 예전 완료일을 현재 상태에 계속 표시하지 않습니다.
function normalizeInvestmentCurrentStatus463(){
  let changed=false;
  (state.investments||[]).forEach(item=>{
    const current=Math.max(0,Number(investmentCurrentAmount457(item)||0));
    if(current>0 && item.status==='closed'){
      item.status='active';
      item.closedDate397='';
      item.closedDate='';
      changed=true;
    }
  });
  return changed;
}

function investmentCurrentStatus463(item){
  return Math.max(0,Number(investmentCurrentAmount457(item)||0))>0
    ?'active'
    :(item.status||'active');
}

// 목록은 누적 숫자를 섞지 않고 "지금 상태"만 보여줍니다.
investmentRowHtml399=function(item){
  const current=Math.max(0,Number(investmentCurrentAmount457(item)||0));
  const status=investmentCurrentStatus463(item);
  const profitUse=typeof investmentProfitExpenseTotal389==='function'?investmentProfitExpenseTotal389(item.id):0;
  const profit=Number(investmentDisplayProfit389(item)||0);
  const hasValuation=investmentHasValuation388(item);
  const closedDate=status==='closed'&&typeof investmentClosedFallback399==='function'
    ?investmentClosedFallback399(item):'';

  let detail=`현재 투자금 <b>${won(current)}</b>`;
  if(hasValuation) detail+=` · 현재 평가 ${won(item.currentValue)}`;
  if(profitUse) detail+=` · <span class="investment-profit-use-389">투자수익 사용 ${won(profitUse)}</span>`;
  if(item.currentValueDate&&hasValuation) detail+=`<br>현재 평가금액 기준일 ${esc(item.currentValueDate)}`;
  if(item.startDate) detail+=`<br>시작일 ${esc(item.startDate)}`;
  if(String(item.memo||'').trim()) detail+=`<span class="investment-list-memo-399">${esc(String(item.memo).trim())}</span>`;

  return `
    <div class="two-line-row investment-row-353 investment-history-clickable-394"
      role="button" tabindex="0"
      onclick="if(!event.target.closest('button,a,input,select,textarea'))openInvestmentHistory394('${item.id}')"
      onkeydown="if((event.key==='Enter'||event.key===' ')&&!event.target.closest('button,a,input,select,textarea')){event.preventDefault();openInvestmentHistory394('${item.id}')}" >
      <div class="row-top">
        <span>
          <b>${esc(item.name)}</b>
          <span class="badge ${investmentTypeClass399(item.investmentType)}">${esc(investmentTypeLabel353(item.investmentType))}</span>
          <span class="badge ${status==='active'?'income':'fixed'}">${status==='active'?'진행 중':'회수 완료'}</span>
          ${status==='closed'?`<span class="investment-closed-inline-399">완료일 ${esc(closedDate||'설정 필요')}</span>`:''}
        </span>
        <span class="investment-balance-388">현재 투자금 ${won(current)}</span>
      </div>
      <div class="row-sub">
        <span class="investment-detail-353">${detail}</span>
        <span class="investment-row-actions-399">
          <span class="investment-row-profit-399 ${profit>0?'positive':profit<0?'negative':'zero'}">투자수익 <b>${investmentProfitText389(profit)}</b></span>
          <span class="investment-row-buttons-399">
            <button type="button" class="small-btn primary investment-cost-button-406" title="현재 투자금에 반영되어 투자수익 계산 원가가 되는 비용을 등록합니다." onclick="event.stopPropagation();openInvestmentExpense388('${item.id}')">원가 지출</button>
            <button type="button" class="small-btn" onclick="event.stopPropagation();openInvestmentReturn454('${item.id}')">투자금 반환</button>
            <button type="button" class="small-btn" onclick="event.stopPropagation();openInvestmentModal353('${item.id}')">수정</button>
            <button type="button" class="small-btn danger" onclick="event.stopPropagation();deleteInvestment353('${item.id}')">삭제</button>
          </span>
          <small class="investment-cost-button-hint-406">원가 지출은 현재 투자금에 반영</small>
        </span>
      </div>
    </div>`;
};

// 목록 상단 요약도 저장된 과거 status가 아니라 현재 투자금 기준 상태로 집계합니다.
updateInvestmentListSummary399=function(rows){
  const summary=document.getElementById('investmentFilterSummary353');
  if(!summary)return;
  const active=rows.filter(item=>investmentCurrentStatus463(item)==='active').length;
  const closed=rows.filter(item=>investmentCurrentStatus463(item)==='closed').length;
  const current=rows.reduce((sum,item)=>sum+Math.max(0,Number(investmentCurrentAmount457(item)||0)),0);
  const profit=rows.reduce((sum,item)=>sum+Number(investmentDisplayProfit389(item)||0),0);
  summary.innerHTML=`
    <span class="investment-summary-chip-353">검색 결과 <b>${rows.length}건</b></span>
    <span class="investment-summary-chip-353">진행 중 <b>${active}건</b></span>
    <span class="investment-summary-chip-353">회수 완료 <b>${closed}건</b></span>
    <span class="investment-summary-chip-353">현재 투자금 <b>${won(current)}</b></span>
    <span class="investment-summary-chip-353">손익 <b class="${profit>=0?'positive':'negative'}">${investmentProfitText389(profit)}</b></span>`;
};

// 거래내역 팝업에서는 과거 흐름을 확인할 수 있도록 누적 투자/회수와 현재 투자금을 함께 표시합니다.
const openInvestmentHistoryBefore463=openInvestmentHistory394;
openInvestmentHistory394=function(investmentId,open=true){
  const result=openInvestmentHistoryBefore463(investmentId,open);
  const item=(state.investments||[]).find(row=>row.id===investmentId);
  const summary=document.getElementById('investmentHistorySummary394');
  if(!item||!summary)return result;

  const cumulativeInvestment=Math.max(0,Number(investmentPrincipalTotal354(item)||0));
  const cumulativeRecovered=Math.max(0,Number(investmentRecoveredTotal354(item)||0));
  const current=Math.max(0,Number(investmentCurrentAmount457(item)||0));
  const profit=Number(investmentDisplayProfit389(item)||0);
  summary.innerHTML=`
    <span class="investment-summary-chip-353">누적 투자금 <b>${won(cumulativeInvestment)}</b></span>
    <span class="investment-summary-chip-353">누적 회수금 <b>${won(cumulativeRecovered)}</b></span>
    <span class="investment-summary-chip-353">현재 투자금 <b>${won(current)}</b></span>
    <span class="investment-summary-chip-353">투자수익 <b>${investmentProfitText389(profit)}</b></span>`;
  return result;
};

// 렌더링 전에 현재 투자금이 있는 회수완료 건을 진행중으로 정상화합니다.
const renderInvestmentsBefore463=renderInvestments353;
let investmentStatusSaveTimer463=null;
renderInvestments353=function(){
  const changed=normalizeInvestmentCurrentStatus463();
  const result=renderInvestmentsBefore463();
  // 어떤 경로(새 투자금 출금, 회수 수정/삭제 등)에서 상태가 바뀌더라도
  // 화면뿐 아니라 로컬/클라우드에도 한 번 더 저장해 현재 상태를 일치시킵니다.
  if(changed){
    clearTimeout(investmentStatusSaveTimer463);
    investmentStatusSaveTimer463=setTimeout(()=>{
      try{saveState()}catch(error){console.warn('46.3 투자 상태 저장 오류',error)}
    },0);
  }
  return result;
};

// 새 투자금 출금/수정 직후에도 상태를 즉시 바로잡고 저장합니다.
document.getElementById('cashflowForm')?.addEventListener('submit',()=>{
  setTimeout(()=>{
    if(normalizeInvestmentCurrentStatus463()){
      saveState();
    }else{
      try{renderInvestments353()}catch(_){ }
    }
  },0);
});

// 기존 데이터에도 즉시 적용합니다. 다음 저장 시 클라우드에도 정상 상태가 반영됩니다.
setTimeout(()=>{
  const changed=normalizeInvestmentCurrentStatus463();
  try{renderInvestments353()}catch(_){ }
  if(changed){
    try{saveState()}catch(_){ }
  }
},0);

function forceVersion463(){
  document.title='가계부 52차';
  document.querySelectorAll('.version-pill').forEach(el=>el.textContent='52차');
  const box=[...document.querySelectorAll('#settings .settings-box')]
    .find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const p=box.querySelector('p'),b=box.querySelector('.badge');
    if(p)p.innerHTML='<b>가계부 52차</b>가 적용되어 있습니다. 투자 목록은 현재 투자금과 현재 상태만 표시하고, 거래내역 팝업에서는 누적 투자금·누적 회수금·현재 투자금을 함께 확인합니다. 회수 완료 뒤 새 투자금이 다시 들어오면 자동으로 진행 중 상태로 돌아갑니다.';
    if(b)b.textContent='현재 버전 52차';
  }
}
forceVersion463();
window.addEventListener('load',()=>setTimeout(forceVersion463,0));
setTimeout(forceVersion463,900);
setTimeout(forceVersion463,2200);
;

/* ---- [121] v464-card-performance-script ---- */
// 기존 카드 연결 고정지출은 새 옵션이 없더라도 기본적으로 실적 반영으로 해석합니다.
function cardPerformanceIncluded464(recurringId){
  const item=(state.recurringItems||[]).find(row=>row.id===recurringId);
  if(!item)return true;
  return item.cardPerformanceIncluded464!==false;
}
function recurringActiveInMonth464(item,month){
  if(!item||item.type!=='expense'||item.paymentMethod!=='card'||!item.active)return false;
  if(item.startMonth&&item.startMonth>month)return false;
  if(item.endMonth&&item.endMonth<month)return false;
  if((state.recurringSkips||[]).includes(`${item.id}|${month}`))return false;
  return true;
}
function cardPerformanceData464(month){
  const byCard=new Map((state.cards||[]).map(card=>[card.id,{card,current:0,pendingFixed:0,includedFixed:[],excludedFixed:[]} ]));

  // 현재 실적: 일반 카드사용은 승인일(사용일) 기준으로 모두 반영.
  // 고정 카드지출은 승인 확인이 끝난 건만 현재 실적에 반영하며, '실적 반영' 옵션을 따릅니다.
  (state.purchases||[]).forEach(purchase=>{
    if(!purchase?.cardId||!byCard.has(purchase.cardId))return;
    const purchaseMonth=String(purchase.date||'').slice(0,7);
    if(purchaseMonth!==month)return;
    const amount=Math.max(0,Number(purchase.totalAmount||0));
    if(!amount)return;
    if(purchase.recurringItemId){
      if(!purchase.recurringSettled||!cardPerformanceIncluded464(purchase.recurringItemId))return;
    }
    byCard.get(purchase.cardId).current+=amount;
  });

  // 남은 고정지출: 실적 반영으로 설정된 카드 고정지출 중 아직 승인되지 않은 이번 달 금액.
  (state.recurringItems||[]).forEach(item=>{
    if(item.type!=='expense'||item.paymentMethod!=='card')return;
    if(!recurringActiveInMonth464(item,month))return;
    const generated=(state.purchases||[]).find(p=>p.recurringItemId===item.id&&p.recurringMonth===month);
    const cardId=generated?.cardId||item.cardId||'';
    if(!cardId||!byCard.has(cardId))return;
    const amount=Math.max(0,Number(generated?.totalAmount??item.amount??0));
    const included=cardPerformanceIncluded464(item.id);
    const settled=Boolean(generated?.recurringSettled);
    const line={id:item.id,description:item.description||generated?.merchant||'고정지출',amount,settled,included};
    if(included){
      byCard.get(cardId).includedFixed.push(line);
      if(!settled)byCard.get(cardId).pendingFixed+=amount;
    }else{
      byCard.get(cardId).excludedFixed.push(line);
    }
  });
  return [...byCard.values()];
}
function renderCardPerformance464(){
  const monthInput=document.getElementById('cardPerformanceMonth464');
  const list=document.getElementById('cardPerformanceList464');
  const summary=document.getElementById('cardPerformanceSummary464');
  if(!monthInput||!list||!summary)return;
  if(!monthInput.value)monthInput.value=currentMonth();
  const month=monthInput.value||currentMonth();
  const rows=cardPerformanceData464(month);
  const totalCurrent=rows.reduce((sum,row)=>sum+row.current,0);
  const totalPending=rows.reduce((sum,row)=>sum+row.pendingFixed,0);
  summary.innerHTML=`
    <span class="card-performance-summary-chip-464">${esc(month)} 현재 실적 <b>${won(totalCurrent)}</b></span>
    <span class="card-performance-summary-chip-464">남은 실적반영 고정지출 <b>${won(totalPending)}</b></span>
    <span class="card-performance-summary-chip-464">반영 후 예상 <b>${won(totalCurrent+totalPending)}</b></span>`;
  list.innerHTML=rows.length?rows.map(({card,current,pendingFixed,includedFixed,excludedFixed})=>{
    const forecast=current+pendingFixed;
    const fixedLines=[
      ...includedFixed.map(row=>`<div class="card-performance-fixed-line-464"><span>${row.settled?'✓ 승인완료':'예정'} · ${esc(row.description)}</span><b>${won(row.amount)}</b></div>`),
      ...excludedFixed.map(row=>`<div class="card-performance-fixed-line-464 excluded-464"><span>실적 제외 · ${esc(row.description)}</span><b>${won(row.amount)}</b></div>`)
    ].join('');
    return `<div class="card-performance-card-464" style="--item-color:${safeColor(card.color,'#6b7280')}">
      <div class="card-performance-head-464">
        <div class="card-performance-name-464"><span class="color-dot" style="background:${safeColor(card.color,'#6b7280')}"></span>${esc(card.name)}</div>
        <span class="badge card">${Number(card.paymentDay||0)?`결제일 ${card.paymentDay}일`:'카드'}</span>
      </div>
      <div class="card-performance-metrics-464">
        <div class="card-performance-metric-464"><span>현재 실적</span><b>${won(current)}</b></div>
        <div class="card-performance-metric-464"><span>남은 실적반영 고정지출</span><b>${won(pendingFixed)}</b></div>
        <div class="card-performance-metric-464 card-performance-forecast-464"><span>고정지출 반영 후 예상</span><b>${won(forecast)}</b></div>
      </div>
      ${fixedLines?`<div class="card-performance-fixed-464">${fixedLines}</div>`:'<div class="subtle" style="margin-top:9px">이 달에 연결된 카드 고정지출이 없습니다.</div>'}
    </div>`;
  }).join(''):'<div class="empty">등록된 카드가 없습니다.</div>';
}

// 고정지출 등록/수정창에서 카드 결제일 때만 실적 반영 옵션을 표시합니다.
const updateRecurringPaymentUIBefore464=updateRecurringPaymentUI;
updateRecurringPaymentUI=function(){
  const result=updateRecurringPaymentUIBefore464.apply(this,arguments);
  const wrap=document.getElementById('recurringCardPerformanceWrap464');
  if(wrap){
    const type=document.getElementById('recurringType')?.value||'';
    const method=type==='income'?'account':(document.getElementById('recurringPaymentMethod')?.value||'account');
    wrap.style.display=(type==='expense'&&method==='card')?'block':'none';
  }
  return result;
};

// 새 등록은 기본 '실적 반영', 기존 항목은 저장된 선택값(과거 데이터는 기본 반영)을 보여줍니다.
const openRecurringModalBefore464=openRecurringModal;
openRecurringModal=function(type='income'){
  const result=openRecurringModalBefore464.apply(this,arguments);
  const check=document.getElementById('recurringCardPerformanceIncluded464');
  if(check&&!document.getElementById('recurringId')?.value)check.checked=true;
  updateRecurringPaymentUI();
  return result;
};
const editRecurringBefore464=editRecurring;
editRecurring=function(id){
  const item=(state.recurringItems||[]).find(row=>row.id===id);
  const result=editRecurringBefore464.apply(this,arguments);
  const check=document.getElementById('recurringCardPerformanceIncluded464');
  if(check&&item)check.checked=item.cardPerformanceIncluded464!==false;
  updateRecurringPaymentUI();
  return result;
};

// 기존 기본 submit은 새 필드를 저장하도록 본문에서 확장했고, 렌더 후 실적현황도 즉시 갱신합니다.
const renderPaymentsBefore464=renderPayments;
renderPayments=function(){
  const result=renderPaymentsBefore464.apply(this,arguments);
  renderCardPerformance464();
  return result;
};
const renderRecurringBefore464=renderRecurring;

document.getElementById('cardPerformanceMonth464')?.addEventListener('change',renderCardPerformance464);
document.getElementById('cardPerformanceCurrent464')?.addEventListener('click',()=>{
  const input=document.getElementById('cardPerformanceMonth464');
  if(input)input.value=currentMonth();
  renderCardPerformance464();
});
['recurringType','recurringPaymentMethod'].forEach(id=>document.getElementById(id)?.addEventListener('change',()=>updateRecurringPaymentUI()));

function forceVersion464(){
  document.title='가계부 52차';
  document.querySelectorAll('.version-pill').forEach(el=>el.textContent='52차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const p=box.querySelector('p'),b=box.querySelector('.badge');
    if(p)p.innerHTML='<b>가계부 52차</b>가 적용되어 있습니다. 카드값 메뉴에서 카드별 현재 실적과 실적 반영 고정지출 포함 후 예상 실적을 확인할 수 있고, 카드 연결 고정지출마다 실적 반영 여부를 선택할 수 있습니다.';
    if(b)b.textContent='현재 버전 52차';
  }
}
const buildBackupBefore464=buildBackup27;
buildBackup27=function(scope='all'){
  const data=buildBackupBefore464(scope);
  data.backupVersion='46.4';
  return data;
};
forceVersion464();
try{renderCardPerformance464()}catch(error){console.error('46.4 카드 실적현황 초기 렌더 오류',error)}
window.addEventListener('load',()=>setTimeout(()=>{forceVersion464();try{renderCardPerformance464()}catch(_){ }},0));
setTimeout(forceVersion464,900);
setTimeout(forceVersion464,2200);
;

/* ---- [122] v465-reimbursement-budget-difference-script ---- */
// 카드 사용금액과 받을 돈이 다를 때 차액을 이번 달 예산에 반영할지 거래별로 선택합니다.
function ensureReimbursementBudgetDifference465(){
  const grid=document.querySelector('#purchaseReimbursementFields367 .purchase-reimbursement-grid-367');
  if(!grid)return null;
  let wrap=document.getElementById('purchaseReimbursementBudgetDifference465');
  if(wrap)return wrap;
  wrap=document.createElement('div');
  wrap.id='purchaseReimbursementBudgetDifference465';
  wrap.className='reimbursement-budget-diff-465';
  wrap.hidden=true;
  wrap.innerHTML=`
    <label class="reimbursement-budget-diff-check-465">
      <input type="checkbox" id="purchaseReimbursementBudgetDifferenceInclude465">
      <span>카드금액과 받을 돈의 차액을 이번 달 예산에 반영</span>
    </label>
    <div class="reimbursement-budget-diff-hint-465">체크하면 카드 사용금액 − 받을 돈의 차액만큼 이번 달 예산이 줄거나 늘어납니다. 체크하지 않으면 이 대신결제 건의 차액은 예산에 반영하지 않습니다.</div>
    <div class="reimbursement-budget-diff-preview-465" id="purchaseReimbursementBudgetDifferencePreview465"></div>`;
  const previewWrap=grid.querySelector('.purchase-reimbursement-preview-wrap-367');
  if(previewWrap)grid.insertBefore(wrap,previewWrap);
  else grid.appendChild(wrap);
  document.getElementById('purchaseReimbursementBudgetDifferenceInclude465')?.addEventListener('change',event=>{
    event.currentTarget.dataset.userSet465='1';
    updateReimbursementBudgetDifference465();
    if(typeof updatePurchaseBudgetInstallmentUI414==='function')updatePurchaseBudgetInstallmentUI414();
    if(typeof updateBudgetBalancePreview391==='function')updateBudgetBalancePreview391('purchase');
  });
  return wrap;
}
function reimbursementFormAmounts465(){
  const enabled=Boolean(document.getElementById('purchaseReimbursementEnabled367')?.checked);
  const total=Math.max(0,parseMoney(document.getElementById('purchaseAmount')?.value||0));
  const receive=Math.max(0,parseMoney(document.getElementById('purchaseReimbursementAmount367')?.value||0));
  return {enabled,total,receive,difference:receive-total};
}
function legacyDifferenceMode465(total,receive){
  if(receive===total)return 'none';
  // 46.4까지의 계산을 그대로 유지하는 기본값:
  // 받을 돈이 더 적으면 부족분은 예산 반영, 더 많으면 초과분은 예산 미반영.
  return receive<total?'include':'exclude';
}
function reimbursementDifferenceModeFromForm465(){
  const {enabled,total,receive}=reimbursementFormAmounts465();
  if(!enabled||total===receive)return 'none';
  return document.getElementById('purchaseReimbursementBudgetDifferenceInclude465')?.checked?'include':'exclude';
}
function updateReimbursementBudgetDifference465(preferredMode){
  const wrap=ensureReimbursementBudgetDifference465();
  const checkbox=document.getElementById('purchaseReimbursementBudgetDifferenceInclude465');
  const preview=document.getElementById('purchaseReimbursementBudgetDifferencePreview465');
  if(!wrap||!checkbox||!preview)return;
  const {enabled,total,receive,difference}=reimbursementFormAmounts465();
  const show=enabled&&total>0&&receive>0&&total!==receive;
  wrap.hidden=!show;
  if(!show){
    preview.textContent='';
    checkbox.checked=false;
    delete checkbox.dataset.userSet465;
    return;
  }
  if(preferredMode==='include'||preferredMode==='exclude'){
    checkbox.checked=preferredMode==='include';
    checkbox.dataset.userSet465='1';
  }else if(checkbox.dataset.userSet465!=='1'){
    checkbox.checked=legacyDifferenceMode465(total,receive)==='include';
  }
  const gap=Math.abs(difference);
  preview.classList.remove('plus-465','minus-465');
  if(!checkbox.checked){
    preview.textContent=`차액 ${won(gap)}은 이번 달 예산에 반영하지 않습니다.`;
    return;
  }
  if(difference>0){
    preview.classList.add('plus-465');
    preview.textContent=`받을 돈이 카드금액보다 ${won(gap)} 많아 이번 달 남은 예산이 ${won(gap)} 늘어납니다.`;
  }else{
    preview.classList.add('minus-465');
    preview.textContent=`카드금액이 받을 돈보다 ${won(gap)} 많아 이번 달 예산에서 ${won(gap)} 사용한 것으로 반영됩니다.`;
  }
}

// 기존 받을 돈 UI와 함께 새 선택 영역도 항상 갱신합니다.
const updatePurchaseReimbursementUIBefore465=updatePurchaseReimbursementUI367;
updatePurchaseReimbursementUI367=function(...args){
  const result=updatePurchaseReimbursementUIBefore465(...args);
  updateReimbursementBudgetDifference465();
  return result;
};

// 새 입력은 기존 동작을 기본값으로 시작하고, 수정 시 저장된 선택을 복원합니다.
const openPurchaseModalBefore465=openPurchaseModal;
openPurchaseModal=function(...args){
  const result=openPurchaseModalBefore465(...args);
  setTimeout(()=>{
    ensureReimbursementBudgetDifference465();
    const checkbox=document.getElementById('purchaseReimbursementBudgetDifferenceInclude465');
    if(checkbox){checkbox.checked=false;delete checkbox.dataset.userSet465;}
    updateReimbursementBudgetDifference465();
  },0);
  return result;
};
const editPurchaseBefore465=editPurchase;
editPurchase=function(id){
  const row=purchaseById(id);
  const result=editPurchaseBefore465(id);
  setTimeout(()=>{
    ensureReimbursementBudgetDifference465();
    const stored=row?.reimbursementBudgetDifferenceMode465;
    updateReimbursementBudgetDifference465(stored==='include'||stored==='exclude'?stored:undefined);
  },0);
  return result;
};

// 저장 시 거래별 선택값을 카드사용 데이터에 보존합니다.
let pendingReimbursementDifference465=null;
document.getElementById('purchaseForm')?.addEventListener('submit',()=>{
  const id=document.getElementById('purchaseId')?.value||'';
  pendingReimbursementDifference465={
    oldId:id,
    beforeIds:new Set((state.purchases||[]).map(row=>row.id)),
    date:document.getElementById('purchaseDate')?.value||'',
    merchant:document.getElementById('purchaseMerchant')?.value?.trim()||'',
    amount:parseMoney(document.getElementById('purchaseAmount')?.value||0),
    enabled:Boolean(document.getElementById('purchaseReimbursementEnabled367')?.checked),
    mode:reimbursementDifferenceModeFromForm465()
  };
},true);
document.getElementById('purchaseForm')?.addEventListener('submit',()=>{
  const pending=pendingReimbursementDifference465;
  pendingReimbursementDifference465=null;
  if(!pending)return;
  let row=pending.oldId?(state.purchases||[]).find(item=>item.id===pending.oldId):null;
  if(!row){
    const fresh=(state.purchases||[]).filter(item=>!pending.beforeIds.has(item.id));
    row=fresh.find(item=>(item.date||'')===pending.date&&String(item.merchant||'')===pending.merchant&&Number(item.totalAmount||0)===Number(pending.amount))||fresh[fresh.length-1];
  }
  if(!row)return;
  if(!pending.enabled||pending.mode==='none')delete row.reimbursementBudgetDifferenceMode465;
  else row.reimbursementBudgetDifferenceMode465=pending.mode;
  saveState();
});

function cardReimbursementPromised465(purchase){
  if(!purchase)return 0;
  const debt=typeof cardReceivableDebt367==='function'?cardReceivableDebt367(purchase):null;
  if(debt)return Math.max(0,Number(debt.amount||0)-Number(debt.waivedAmount||0));
  return purchase.reimbursementEnabled?Math.max(0,Number(purchase.reimbursementAmount||0)):0;
}
function reimbursementDifferenceMode465(purchase,total,promised){
  const stored=purchase?.reimbursementBudgetDifferenceMode465;
  if(stored==='include'||stored==='exclude')return stored;
  return legacyDifferenceMode465(total,promised);
}

// 예산 반영액: 차액 반영을 선택하면 카드금액-받을돈을 그대로 반영해 음수(예산 증가)도 허용합니다.
const cardBudgetSpendBefore465=cardBudgetSpend368;
cardBudgetSpend368=function(purchase){
  if(!purchase)return 0;
  const total=Math.max(0,Number(purchase.totalAmount||0));
  if(!purchase.reimbursementEnabled&&!cardReceivableDebt367(purchase))return total;
  const promised=cardReimbursementPromised465(purchase);
  if(total===promised)return 0;
  const mode=reimbursementDifferenceMode465(purchase,total,promised);
  if(mode==='exclude')return 0;
  if(mode==='include')return total-promised;
  return cardBudgetSpendBefore465(purchase);
};

// 할부 예산 배분도 음수 차액을 0으로 잘라내지 않도록 보완합니다.
purchaseBudgetAllocations414=function(purchase){
  if(!purchase)return [];
  const total=Number(cardBudgetSpend368(purchase)||0);
  const purchaseMonth=(purchase.date||today()).slice(0,7);
  if(!purchaseUsesScheduledBudget414(purchase)){
    return [{month:purchaseMonth,date:purchase.date||`${purchaseMonth}-01`,amount:total,scheduleIndex:0,count:1,billingMonth:purchaseMonth,mode:'full'}];
  }
  const card=cardById(purchase.cardId);
  let schedules=Array.isArray(purchase.schedules)?purchase.schedules.slice():[];
  if(!schedules.length&&card){
    schedules=makeSchedules(purchase.date||today(),card,Number(purchase.totalAmount||0),Number(purchase.installmentMonths||1),[]);
  }
  schedules.sort((a,b)=>Number(a.scheduleIndex||0)-Number(b.scheduleIndex||0));
  const parts=splitAmounts(total,Math.max(1,schedules.length));
  return schedules.map((schedule,index)=>{
    const month=schedule.billingMonth||addMonths(purchaseMonth,index);
    const day=cardPaymentDayForMonth4806(card,month);
    return {month,date:cardPaymentDateForMonth4806(card,month),amount:Number(parts[index]||0),scheduleIndex:index,count:schedules.length,billingMonth:month,mode:'schedule'};
  });
};

// 입력 중 예산 미리보기에도 실제 받을 돈과 차액 선택을 그대로 사용합니다.
draftPurchaseForBudget414=function(){
  const card=cardById(document.getElementById('purchaseCard')?.value||'');
  const date=document.getElementById('purchaseDate')?.value||today();
  const total=parseMoney(document.getElementById('purchaseAmount')?.value||0);
  const installments=Math.max(1,Number(document.getElementById('purchaseInstallments')?.value||1));
  const enabled=Boolean(document.getElementById('purchaseReimbursementEnabled367')?.checked);
  const reimbursement=enabled?Math.max(0,parseMoney(document.getElementById('purchaseReimbursementAmount367')?.value||0)):0;
  const mode=reimbursementDifferenceModeFromForm465();
  return {
    date,
    cardId:card?.id||'',
    totalAmount:total,
    installmentMonths:installments,
    budgetInstallmentMode414:purchaseFormBudgetMode414(),
    reimbursementAmount:reimbursement,
    reimbursementEnabled:enabled,
    ...(mode==='include'||mode==='exclude'?{reimbursementBudgetDifferenceMode465:mode}:{}),
    schedules:card?makeSchedules(date,card,total,installments,[]):[]
  };
};

// 받을 돈 금액을 받을 돈 메뉴에서 수정해도 저장된 예산 차액 선택은 유지합니다.
const saveStateBefore465=saveState;
saveState=function(){
  const result=saveStateBefore465();
  return result;
};

// 현재 버전 표시와 백업 파일명을 47.16차로 통일합니다.
function forceVersion465(){
  document.title='가계부 52차';
  document.querySelectorAll('.version-pill').forEach(el=>el.textContent='52차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const p=box.querySelector('p');
    const b=box.querySelector('.badge');
    if(p)p.innerHTML='<b>가계부 52차</b>가 적용되어 있습니다. 카드 대신 결제에서 카드 사용금액과 받을 돈이 다를 때 차액을 이번 달 예산에 반영할지 거래별로 선택할 수 있습니다.';
    if(b)b.textContent='현재 버전 52차';
  }
}
forceVersion465();
window.addEventListener('load',()=>setTimeout(()=>{ensureReimbursementBudgetDifference465();updateReimbursementBudgetDifference465();forceVersion465();},0));
[700,1600,3200].forEach(delay=>setTimeout(forceVersion465,delay));
;

