/*! 가계부 스크립트: 10-profit-filter-budget42 — 투자 처리방식·시작화면·안정 런타임·42차 안전·투자 필터 할부 예산(v410~v414) */
/* ---- [73] v410-realized-profit-and-recurring-date-script ---- */
// ===== 41차: 투자원가 확정손익 반영 + 고정항목 실제일 반영 =====

const investmentRealizedProfitBefore410=investmentRealizedProfit388;
investmentRealizedProfit388=function(item,excludeFlowId=''){
  const original=Number(investmentRealizedProfitBefore410(item,excludeFlowId)||0);
  if(!item)return original;

  /*
    평가금액이 있는 진행 중 투자는 평가손익 계산에서 원가 지출이 이미 반영됩니다.
    평가금액이 없거나 회수 완료된 투자는 아직 회수 원금으로 보전되지 않은
    원가 추가지출만 확정손익에서 차감해 이중 차감 없이 실제 이익을 표시합니다.
  */
  if(item.status!=='closed'&&investmentHasValuation388(item))return original;

  const expense=Math.max(0,Number(investmentExpenseTotal388(item.id)||0));
  const remaining=Math.max(0,Number(investmentRemainingPrincipal388(item,excludeFlowId)||0));
  const unrecoveredExpense=Math.min(expense,remaining);
  return original-unrecoveredExpense;
};

function forceVersion410(){
  document.title='가계부 49차';
  document.querySelectorAll('.version-pill').forEach(element=>element.textContent='49차');
  const versionBox=[...document.querySelectorAll('.settings-box')]
    .find(box=>box.textContent.includes('현재 앱 버전'));
  if(versionBox){
    const paragraph=versionBox.querySelector('p');
    const badge=versionBox.querySelector('.badge');
    if(paragraph){
      paragraph.innerHTML='<b>가계부 49차</b>가 적용되어 있습니다. 투자원가의 확정손익 반영과 고정항목 실제 처리일 반영을 수정했습니다.';
    }
    if(badge)badge.textContent='현재 버전 49차';
  }
}

const buildBackupBefore410=buildBackup27;
buildBackup27=function(scope='all'){
  const data=buildBackupBefore410(scope);
  data.backupVersion='41.2';
  return data;
};

const renderAllBefore410=renderAll;
renderAll=function(){
  const result=renderAllBefore410();
  forceVersion410();
  return result;
};

function refreshInvestmentProfit410(){
  try{
    if(typeof renderInvestments353==='function')renderInvestments353();
  }catch(error){
    console.error('41차 투자손익 화면 갱신 오류',error);
  }
}

forceVersion410();
document.addEventListener('DOMContentLoaded',()=>{
  forceVersion410();
  setTimeout(refreshInvestmentProfit410,0);
});
window.addEventListener('load',()=>{
  forceVersion410();
  setTimeout(refreshInvestmentProfit410,0);
});
setTimeout(()=>{
  forceVersion410();
  refreshInvestmentProfit410();
},1200);
;

/* ---- [74] v411-recurring-history-all-status-cloud-safety-script ---- */
// ===== 42차: 고정항목 과거상태 보존 + All 확인상태 + 최신자료 보호 =====

function forceVersion411(){
  document.title='가계부 49차';
  document.querySelectorAll('.version-pill').forEach(element=>element.textContent='49차');
  const versionBox=[...document.querySelectorAll('.settings-box')].find(box=>box.textContent.includes('현재 앱 버전'));
  if(versionBox){
    const paragraph=versionBox.querySelector('p');
    const badge=versionBox.querySelector('.badge');
    if(paragraph)paragraph.innerHTML='<b>가계부 49차</b>가 적용되어 있습니다. 대여금은 통장·받을 돈에는 반영하고 생활비·소비통계에서는 제외하며, All 월 총내역의 중복 거래입력 버튼을 정리했습니다.';
    if(badge)badge.textContent='현재 버전 49차';
  }
}

function recurringRecordMonth411(record){
  return record?.recurringMonth||record?.recurringArchiveMonth411||record?.recurringScheduledDate410?.slice(0,7)||record?.date?.slice(0,7)||'';
}
function archiveRecurringRecord411(record,item,kind){
  const month=recurringRecordMonth411(record);
  record.recurringArchived411=true;
  record.recurringArchiveItemId411=item?.id||record.recurringItemId||'';
  record.recurringArchiveMonth411=month;
  record.recurringArchiveKind411=kind;
  record.recurringArchiveDescription411=item?.description||record.description||record.merchant||'';
  delete record.recurringItemId;
  delete record.generatedByRecurring;
  delete record.recurringOverride;
  return record;
}

deleteRecurring=function(id){
  const item=(state.recurringItems||[]).find(row=>row.id===id);
  if(!item)return;
  document.getElementById('recurringDeleteId').value=id;
  document.getElementById('recurringDeleteMessage').innerHTML=`<b>${esc(item.description)}</b> 고정${item.type==='income'?'수입':item.type==='savings'?'저축':'지출'}의 반복 등록을 삭제합니다.<br>‘이번 달까지 내역 유지’는 적용 시작월부터 실제 이번 달까지의 각 월 내역과 현재 확인 상태를 모두 보존합니다.`;
  openDialog('recurringDeleteModal');
};

detachRecurringRecord=function(record){
  const item=(state.recurringItems||[]).find(row=>row.id===record?.recurringItemId);
  return archiveRecurringRecord411(record,item,record?.type==='income'?'income':record?.recurringSavings?'savings':'account');
};

confirmDeleteRecurring=function(removeCurrentMonth){
  const id=document.getElementById('recurringDeleteId').value;
  const item=(state.recurringItems||[]).find(row=>row.id===id);
  if(!item)return;
  const cutoff=currentMonth();
  // 선택해 둔 조회월이 아니라 실제 현재월까지 반드시 생성·보존합니다.
  syncRecurringCashflows(cutoff);
  state.cashflows=(state.cashflows||[]).filter(flow=>{
    if(flow.recurringItemId!==id)return true;
    const month=recurringRecordMonth411(flow);
    if(month>cutoff)return false;
    if(removeCurrentMonth&&month===cutoff)return false;
    archiveRecurringRecord411(flow,item,flow.type==='income'?'income':flow.recurringSavings?'savings':'account');
    return true;
  });
  state.purchases=(state.purchases||[]).filter(purchase=>{
    if(purchase.recurringItemId!==id)return true;
    const month=recurringRecordMonth411(purchase);
    if(month>cutoff)return false;
    if(removeCurrentMonth&&month===cutoff)return false;
    archiveRecurringRecord411(purchase,item,'card');
    return true;
  });
  state.recurringItems=(state.recurringItems||[]).filter(row=>row.id!==id);
  state.recurringSkips=(state.recurringSkips||[]).filter(key=>!key.startsWith(id+'|'));
  (state.loans||[]).forEach(loan=>{if(loan.recurringItemId===id)loan.recurringItemId=''});
  (state.accounts||[]).forEach(account=>{if(account.overdraftInterestRecurringId===id)account.overdraftInterestRecurringId=''});
  closeDialog('recurringDeleteModal');
  saveState();
};

function recurringStatus411(row){
  const raw=row?.raw||{};
  const recurring=Boolean(raw.recurringItemId||raw.recurringArchived411||raw.generatedByRecurring);
  if(!recurring)return null;
  const archived=Boolean(raw.recurringArchived411&&!raw.recurringItemId);
  if(row.kind==='card'||raw.recurringArchiveKind411==='card'){
    const done=Boolean(raw.recurringSettled);
    return {label:done?'승인 확인':'승인 미확인',className:done?'paid':'unpaid',archived,note:archived?'고정항목 삭제 후 내역 유지':'매월 카드 고정지출 반영'};
  }
  if(row.flowType==='income'||raw.type==='income'||raw.recurringArchiveKind411==='income'){
    const done=Boolean(raw.settled);
    return {label:done?'입금 확인':'입금 미확인',className:done?'paid':'unpaid',archived,note:archived?'고정항목 삭제 후 내역 유지':'매월 고정수입 반영'};
  }
  if(raw.recurringArchiveKind411==='savings'||raw.recurringSavings){
    return {label:'이체 완료',className:'paid',archived,note:archived?'고정항목 삭제 후 내역 유지':'매월 고정저축 반영'};
  }
  const done=Boolean(raw.settled);
  return {label:done?'출금 확인':'출금 미확인',className:done?'paid':'unpaid',archived,note:archived?'고정항목 삭제 후 내역 유지':'매월 통장 고정지출 반영'};
}

allTableHtml310=function(rows,{compact=false}={}){
  if(!rows.length)return '<div class="empty">선택한 달의 소득·통장 입출금·소비 내역이 없습니다.</div>';
  return `<div class="table-wrap"><table>
    <thead><tr><th>날짜</th><th>구분·확인</th><th>카드·통장</th><th>항목</th><th>분류·거래처</th><th>금액</th>${compact?'':'<th>관리</th>'}<th>메모</th></tr></thead>
    <tbody>${rows.map(sourceRow=>{
      const row=sourceRow.investmentExpense388?{...sourceRow,flowType:'expense'}:sourceRow;
      const raw=row.raw||{};
      const isCard=row.kind==='card';
      const isIncome=row.flowType==='income';
      const isDeposit=row.flowType==='deposit';
      const isWithdrawal=row.flowType==='withdrawal';
      const editorKind=isCard?'purchase':'cashflow';
      const badgeClass=isIncome?'income':isDeposit?'deposit-353':isWithdrawal?'withdrawal-354':isCard?'card':'expense';
      const kindText=isIncome?'소득':isDeposit?'통장입금':isWithdrawal?'통장출금':isCard?'카드지출':'통장지출';
      const sourceBadge=`<span class="badge ${isCard?'card':'transfer'}" style="border-left:4px solid ${row.sourceColor}">${esc(row.sourceName)}</span>`;
      const status=recurringStatus411(row);
      const recurring=status?`<div class="${status.archived?'recurring-archived-note-411':'generated-note'}">${esc(status.note)}</div>`:'';
      const cardMeta=isCard?`${Number(raw.installmentMonths||1)>1?Number(raw.installmentMonths)+'개월 할부':'일시불'}${(raw.schedules||[]).length?' · '+(raw.schedules||[]).map(schedule=>`${schedule.billingMonth} ${won(schedule.amount)}`).join(' / '):''}`:'';
      const settleMeta=!isCard&&raw.settled?`${isIncome||isDeposit?'입금':'출금'} 확인 ${esc(raw.settledDate||raw.date||'')}`:'';
      const cardSettleMeta=isCard&&raw.recurringSettled?`승인 확인 ${esc(raw.recurringSettledDate||raw.date||'')}`:'';
      const movementMeta=isDeposit||isWithdrawal?`${row.counterpartyName354||'거래처 미지정'} · ${isDeposit?'소득 제외':'지출 제외'}`:'';
      const sourceMeta=[cardMeta,settleMeta,cardSettleMeta].filter(Boolean).join(' · ');
      const bottomMeta=[movementMeta,row.movementBreakdown354,row.memo].filter(Boolean).join(' · ');
      const positive=isIncome||isDeposit;
      const amountClass=isIncome?'all-flow-positive-310':isDeposit?'all-flow-deposit-353':isWithdrawal?'all-flow-withdrawal-354':'all-flow-negative-310';
      const signedAmount=`${positive?'+':'-'}${won(row.amount)}`;
      const categoryText=isDeposit||isWithdrawal?`${raw.debtOrigin4848===true?'금전거래':raw.counterpartyType==='investment'?investmentTypeLabel353(raw.investmentType):raw.counterpartyType==='temporary'?'임시계정':raw.counterpartyType==='external'?'외부입금':raw.counterpartyType==='loan'?'대출 원금상환':'현금계좌'} · ${esc(row.counterpartyName354||'미지정')}`:categoryDisplay(row.major,row.sub,row.majorId);
      const actions=isCard?`<button type="button" class="small-btn" onclick="event.stopPropagation();editPurchase('${row.id}')">수정</button><button type="button" class="small-btn danger" onclick="event.stopPropagation();deletePurchase('${row.id}')">삭제</button>`:`<button type="button" class="small-btn" onclick="event.stopPropagation();editCashflow('${row.id}')">수정</button><button type="button" class="small-btn danger" onclick="event.stopPropagation();deleteCashflow('${row.id}')">삭제</button>`;
      return `<tr class="editable-row-277" tabindex="0" role="button" onclick='openDetailEditor277(${JSON.stringify(editorKind)},${JSON.stringify(row.id)})' onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click()}">
        <td data-label="날짜">${esc(row.date)}</td>
        <td data-label="구분·확인"><span class="badge ${badgeClass}">${kindText}</span>${status?` <span class="badge ${status.className} recurring-state-411">${esc(status.label)}</span>`:''}</td>
        <td data-label="카드·통장"><span class="all-source-main-380">${sourceBadge}</span>${sourceMeta?`<span class="all-source-meta-380">${esc(sourceMeta)}</span>`:''}</td>
        <td data-label="항목"><b>${esc(row.title)}</b>${recurring}</td>
        <td data-label="분류·거래처">${categoryText}</td>
        <td data-label="금액" class="amount ${amountClass}">${signedAmount}</td>
        ${compact?'':`<td data-label="관리">${actions}</td>`}
        <td data-label="메모">${bottomMeta?esc(bottomMeta):''}</td>
      </tr>`;
    }).join('')}</tbody></table></div>`;
};
monthlySpendingTableHtml275=allTableHtml310;

// 삭제 후 유지한 미확인 통장 고정항목은 일반거래처럼 잔액에 반영하지 않습니다.
const accountBalanceBefore411=accountBalance;
accountBalance=function(id){
  let total=Number(accountBalanceBefore411(id)||0);
  (state.cashflows||[]).filter(flow=>flow.recurringArchived411&&(flow.type==='income'||flow.type==='expense')).forEach(flow=>{
    const normalAmount=Number(flow.amount||0);
    if((flow.date||'')<=today()&&flow.accountId===id){
      total+=flow.type==='income'?-normalAmount:normalAmount;
    }
    const actualDate=flow.settledDate||flow.date||'';
    const actualAccount=flow.settledAccountId||flow.accountId;
    const actualAmount=Number(flow.settledAmount||flow.amount||0);
    if(flow.settled&&actualDate<=today()&&actualAccount===id){
      total+=flow.type==='income'?actualAmount:-actualAmount;
    }
  });
  return total;
};

function installSyncSafetyBox411(){
  const grid=document.querySelector('#settings .settings-grid');
  if(!grid)return;
  let box=document.getElementById('cloudSyncSafety411');
  if(!box){
    box=document.createElement('div');
    box.id='cloudSyncSafety411';
    box.className='settings-box cloud-sync-safety-411';
    grid.appendChild(box);
  }
  const backup=latestSyncBackup411();
  box.innerHTML=`<h3>최신자료 보호·동기화 안전백업</h3><p>이 기기와 클라우드의 수정시각을 비교하며, 수정시각이 명확하면 최신 자료를 적용하고, 불확실하면 현재 이 기기 자료를 유지한 채 클라우드 자료를 안전백업합니다.</p><div class="sync-backup-meta-411">${backup?`최근 안전백업: ${esc(new Date(backup.createdAt).toLocaleString('ko-KR'))} · ${esc(backup.source||'자료')}`:'저장된 동기화 안전백업이 없습니다.'}</div><div class="actions"><button type="button" class="small-btn" onclick="downloadSyncBackup411()" ${backup?'':'disabled'}>안전백업 다운로드</button><button type="button" class="small-btn" onclick="restoreSyncBackup411()" ${backup?'':'disabled'}>최근 안전백업 복원</button><button type="button" class="small-btn primary" onclick="recheckCloudSync411()">클라우드 자료 다시 비교</button></div>`;
}
function downloadSyncBackup411(){
  const backup=latestSyncBackup411();
  if(!backup){alert('저장된 동기화 안전백업이 없습니다.');return}
  download(`가계부_42차_동기화안전백업_${today()}.json`,JSON.stringify(backup,null,2));
}
function restoreSyncBackup411(){
  const backup=latestSyncBackup411();
  if(!backup?.state){alert('복원할 동기화 안전백업이 없습니다.');return}
  if(!confirm('최근 동기화 안전백업으로 현재 자료를 교체할까요? 현재 자료는 다시 안전백업으로 보관됩니다.'))return;
  storeSyncBackup411('안전백업 복원 전 현재 이 기기 자료',JSON.parse(JSON.stringify(state)));
  state=normalizeState(backup.state);
  safeStateLocalWrite476();
  setLocalUpdatedAt411(Date.now());
  renderAll();
  scheduleCloudSave();
  alert('동기화 안전백업을 복원했습니다.');
}
async function recheckCloudSync411(){
  if(!currentFirebaseUser){openAuthModal('login');return}
  await handleAuthState(currentFirebaseUser);
}

const saveStateBefore411=saveState;
saveState=function(){
  if(!cloudApplying)setLocalUpdatedAt411(Date.now());
  return saveStateBefore411();
};

const buildBackupBefore411=buildBackup27;
buildBackup27=function(scope='all'){
  const data=buildBackupBefore411(scope);
  data.backupVersion='41.2';
  return data;
};

const renderAllBefore411=renderAll;
renderAll=function(){
  const result=renderAllBefore411();
  forceVersion411();
  installSyncSafetyBox411();
  return result;
};

forceVersion411();
installSyncSafetyBox411();
try{renderPurchases()}catch(error){console.error('42차 All 확인상태 렌더링 오류',error)}
document.addEventListener('DOMContentLoaded',()=>{forceVersion411();installSyncSafetyBox411();setTimeout(()=>{forceVersion411();installSyncSafetyBox411();try{renderPurchases()}catch(error){}},400)});
window.addEventListener('load',()=>{forceVersion411();installSyncSafetyBox411();setTimeout(()=>{forceVersion411();try{renderPurchases()}catch(error){}},250)});
setTimeout(()=>{forceVersion411();installSyncSafetyBox411()},1400);
setTimeout(forceVersion411,2600);
;

/* ---- [75] v412-requested-features-script ---- */
// ===== 42차: 최신자료 버튼 · 예산 상세 · 예산구분 필터 · All 금액 우선배치 =====
function setSyncButtonBusy412(button,busy){
  if(!button)return;
  button.disabled=Boolean(busy);
  button.classList.toggle('loading-412',Boolean(busy)&&button.id==='refreshLatestButton412');
}
async function saveLatestData412(){
  const button=document.getElementById('saveLatestButton412');
  const original=button?.textContent||'최신자료 저장';
  setSyncButtonBusy412(button,true);
  if(button)button.textContent='저장 중…';
  try{
    safeStateLocalWrite476();
    const stamp=setLocalUpdatedAt411(Date.now());
    clearTimeout(cloudSaveTimer);
    if(currentFirebaseUser&&firebaseDb){
      await uploadLocalState411(cloudDocRef(),currentFirebaseUser,stamp);
      cloudInitialized=true;
      cloudConflictHeld412=false;
      setCloudStatus('online','최신자료 저장 완료',currentFirebaseUser.email||'');
      if(button)button.textContent='저장 완료';
    }else{
      setCloudStatus('','이 기기에 저장 완료','로그인 상태가 아니어서 이 기기에만 저장했습니다.');
      if(button)button.textContent='기기 저장 완료';
    }
  }catch(error){
    console.error(error);
    setCloudStatus('','최신자료 저장 실패',error.message||'저장 중 오류가 발생했습니다.');
    if(button)button.textContent='저장 실패';
  }finally{
    setTimeout(()=>{if(button){button.textContent=original;setSyncButtonBusy412(button,false)}},1100);
  }
}
async function refreshLatestData412(){
  const button=document.getElementById('refreshLatestButton412');
  setSyncButtonBusy412(button,true);
  try{
    if(!currentFirebaseUser||!firebaseDb){openAuthModal('login');return}
    setCloudStatus('syncing','최신자료 확인 중',currentFirebaseUser.email||'');
    const ref=cloudDocRef();
    const snap=await ref.get();
    if(!snap.exists||!snap.data()?.state){
      await uploadLocalState411(ref,currentFirebaseUser,localUpdatedAt411()||Date.now());
      cloudInitialized=true;
      cloudConflictHeld412=false;
      setCloudStatus('online','현재 자료가 최신입니다',currentFirebaseUser.email||'');
      return;
    }
    const data=snap.data();
    const cloudState=normalizeState(data.state);
    const localState=JSON.parse(JSON.stringify(state));
    const localStamp=localUpdatedAt411();
    const cloudStamp=Math.max(cloudTimestampMillis411(data.clientUpdatedAt411),cloudTimestampMillis411(data.updatedAt));
    if(statesEqual411(localState,cloudState)){
      setLocalUpdatedAt411(Math.max(localStamp,cloudStamp)||Date.now());
      cloudInitialized=true;
      cloudConflictHeld412=false;
      setCloudStatus('online','현재 자료가 최신입니다',currentFirebaseUser.email||'');
      return;
    }
    if(cloudStamp&&(!localStamp||cloudStamp>localStamp)){
      storeSyncBackup411('최신 불러오기 전 이 기기 자료',localState);
      applyCloudState411(data);
      cloudInitialized=true;
      cloudConflictHeld412=false;
      setCloudStatus('online','다른 기기의 최신 변경사항 반영됨',currentFirebaseUser.email||'');
      return;
    }
    backupCloudOnce412(cloudState,'최신 불러오기 중 보관한 클라우드 자료');
    cloudInitialized=Boolean(localStamp&&cloudStamp&&localStamp>cloudStamp);
    cloudConflictHeld412=!cloudInitialized;
    setCloudStatus(cloudInitialized?'online':'','현재 이 기기 자료가 더 최신입니다',cloudInitialized?(currentFirebaseUser.email||''):'클라우드 자료는 안전백업했습니다. 현재 화면을 확인한 뒤 최신자료 저장을 누르세요.');
  }catch(error){
    console.error(error);
    setCloudStatus('','최신자료 불러오기 실패',error.message||'클라우드 확인 중 오류가 발생했습니다.');
  }finally{
    setSyncButtonBusy412(button,false);
  }
}
function persistLocalBeforeClose412(){
  try{
    safeStateLocalWrite476();
    setLocalUpdatedAt411(Date.now());
  }catch(error){console.warn('41.2 종료 전 로컬 저장 실패',error)}
}
window.addEventListener('pagehide',persistLocalBeforeClose412);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')persistLocalBeforeClose412()});

function budgetInfoType412(row){
  try{return spendingBudgetInfo278(row).type||'personal'}catch(error){return 'personal'}
}
function budgetImpactAmount412(row){
  const raw=row?.raw||{};
  if(row?.kind==='card'&&typeof cardBudgetSpend368==='function')return cardBudgetSpend368(raw);
  if(raw.excludeFromExpense388)return 0;
  return Number(row?.amount||0);
}
function budgetUsageRows412(month,type){
  return allMonthlySpendingRows275(month)
    .filter(row=>budgetInfoType412(row)===type)
    .map(row=>({...row,budgetImpact412:budgetImpactAmount412(row)}))
    .filter(row=>row.budgetImpact412>0)
    .sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
}
function budgetUsageTable412(rows){
  if(!rows.length)return '<div class="empty">조건에 맞는 사용내역이 없습니다.</div>';
  return `<div class="table-wrap budget-usage-table-412"><table><thead><tr><th>날짜</th><th>결제수단</th><th>항목</th><th>예산 구분</th><th>분류</th><th>예산 반영액</th></tr></thead><tbody>${rows.map(row=>{
    const info=spendingBudgetInfo278(row);
    const isCard=row.kind==='card';
    const raw=row.raw||{};
    const meta=isCard
      ?`${Number(raw.installmentMonths||1)>1?Number(raw.installmentMonths)+'개월 할부':'일시불'}${(raw.schedules||[]).length?' · '+(raw.schedules||[]).map(x=>`${x.billingMonth} ${won(x.amount)}`).join(' / '):''}`
      :(raw.settled?`${raw.type==='income'?'입금':'출금'} 확인 ${raw.settledDate||raw.date||''}`:'');
    const original=Number(row.amount||0);
    const impact=Number(row.budgetImpact412||0);
    const editor=isCard?'purchase':'cashflow';
    return `<tr class="editable-row-277" tabindex="0" role="button" onclick='openDetailEditor277(${JSON.stringify(editor)},${JSON.stringify(row.id)})'>
      <td data-label="날짜">${esc(row.date||'')}</td>
      <td data-label="결제수단"><span class="badge ${isCard?'card':'transfer'}" style="border-left:4px solid ${row.sourceColor}">${esc(row.sourceName||'')}</span>${meta?`<div class="all-source-meta-380">${esc(meta)}</div>`:''}</td>
      <td data-label="항목"><b>${esc(row.title||'')}</b>${row.memo?`<div class="spending-meta-275">${esc(row.memo)}</div>`:''}</td>
      <td data-label="예산 구분"><span class="budget-source-badge-278 ${info.type}">${esc(info.label)}</span></td>
      <td data-label="분류">${esc(categoryDisplay(row.major,row.sub,row.majorId))}</td>
      <td data-label="예산 반영액" class="amount all-flow-negative-310">-${won(impact)}${original!==impact?`<div class="budget-usage-impact-412">결제 ${won(original)}</div>`:''}</td>
    </tr>`;
  }).join('')}</tbody></table></div>`;
}
function showBudgetUsageDetail412(type='personal',month=''){
  const m=month||document.getElementById('mainMonth')?.value||currentMonth();
  const rows=budgetUsageRows412(m,type);
  const metrics=budgetMetrics27(m);
  const total=rows.reduce((sum,row)=>sum+Number(row.budgetImpact412||0),0);
  const body=document.getElementById('monthlyDetailBody');
  const summary=document.getElementById('monthlyDetailSummary');
  const title=document.getElementById('monthlyDetailTitle');
  if(type==='purpose'){
    title.textContent=`${Number(m.slice(5,7))}월 목적자금 사용내역`;
    summary.innerHTML=`목적자금 사용 <b>${won(total)}</b> · 목적자금(장부) <b class="${metrics.purposeAvailableTotal<0?'negative':'positive'}">${signedWon273(metrics.purposeAvailableTotal)}</b> · ${rows.length}건`;
  }else{
    title.textContent=`${Number(m.slice(5,7))}월 내 생활비 사용내역`;
    summary.innerHTML=`내 생활비 예산 <b>${won(metrics.budgetBase)}</b> · 사용 <b>${won(total)}</b> · 남음 <b class="${metrics.remainingBudget<0?'negative':'positive'}">${signedWon273(metrics.remainingBudget)}</b> · ${rows.length}건`;
  }
  body.innerHTML=budgetUsageTable412(rows);
  openDialog('monthlyDetailModal');
}
const openMonthlyDetailBefore412=openMonthlyDetail;
openMonthlyDetail=function(kind){
  if(kind==='budget')return showBudgetUsageDetail412('personal');
  return openMonthlyDetailBefore412(kind);
};
const openDetailEditorBefore412=openDetailEditor277;
openDetailEditor277=function(kind,id){
  if(kind==='spending'||kind==='personalUsage412'){closeDialog('monthlyDetailModal');return setTimeout(()=>showBudgetUsageDetail412('personal'),0)}
  if(kind==='purposeUsage412'){closeDialog('monthlyDetailModal');return setTimeout(()=>showBudgetUsageDetail412('purpose'),0)}
  return openDetailEditorBefore412(kind,id);
};
function installBudgetDetailClicks412(){
  const bind=(element,type)=>{
    if(!element||element.dataset.detail412)return;
    element.dataset.detail412='1';
    element.classList.add('detail-clickable-412');
    element.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();showBudgetUsageDetail412(type)});
  };
  bind(document.getElementById('budgetPersonalSpent')?.closest('.summary-item'),'personal');
  bind(document.getElementById('budgetPersonalRemaining')?.closest('.summary-item'),'personal');
  bind(document.getElementById('budgetPurposeSpent')?.closest('.summary-item'),'purpose');
  const chips=document.querySelectorAll('#statBudgetSub .budget-balance-chip');
  if(chips[0])bind(chips[0],'personal');
  if(chips[1])bind(chips[1],'purpose');
}

// All의 기존 목적자금 개별 필터를 예산 구분(내 생활비·목적자금·투자수익)으로 변경합니다.
purposeMatches360=function(row,value){
  if(!value)return true;
  const type=budgetInfoType412(row);
  if(value==='personal')return type==='personal';
  if(value==='__purpose__')return type==='purpose';
  if(value==='__investment__')return type==='investment';
  return true;
};
const valueForFixedFilterBefore412=valueForFixedFilter360;
valueForFixedFilter360=function(row,key){
  if(key!=='purposeFund')return valueForFixedFilterBefore412(row,key);
  const type=budgetInfoType412(row);
  return type==='purpose'?'__purpose__':type==='investment'?'__investment__':'personal';
};
const fixedCandidatesBefore412=fixedCandidates360;
fixedCandidates360=function(key,rows){
  if(key!=='purposeFund')return fixedCandidatesBefore412(key,rows);
  return [
    {value:'',label:'예산구분 전체'},
    {value:'personal',label:'내 생활비 예산'},
    {value:'__purpose__',label:'목적자금 사용'},
    {value:'__investment__',label:'투자수익 사용'}
  ];
};
const filterTitleBefore412=filterTitle360;
filterTitle360=function(key){return key==='purposeFund'?'예산 구분':filterTitleBefore412(key)};
const filterButtonLabelBefore412=filterButtonLabel360;
filterButtonLabel360=function(key){
  if(key!=='purposeFund')return filterButtonLabelBefore412(key);
  const value=allFixedFilterState360.purposeFund;
  if(!value)return '예산구분 전체';
  if(value==='personal')return '내 생활비 예산';
  if(value==='__purpose__')return '목적자금 사용';
  if(value==='__investment__')return '투자수익 사용';
  return '예산구분 전체';
};
const optionDisabledBefore412=optionDisabled360;
optionDisabled360=function(key,value,count){
  if(key==='receiptStatus'&&allFixedFilterState360.purposeFund!=='__purpose__')return true;
  return optionDisabledBefore412(key,value,count);
};
const validateFixedFiltersBefore412=validateFixedFilters360;
validateFixedFilters360=function(rows){
  validateFixedFiltersBefore412(rows);
  if(allFixedFilterState360.purposeFund!=='__purpose__')allFixedFilterState360.receiptStatus='';
};
const applyFixedOptionBefore412=applyFixedOption360;
applyFixedOption360=function(value){
  const key=currentFixedFilterKey360;
  applyFixedOptionBefore412(value);
  if(key==='purposeFund'&&value!=='__purpose__')allFixedFilterState360.receiptStatus='';
  updateBudgetSourceFilterUI412();
};
function updateBudgetSourceFilterUI412(){
  const purposeButton=document.getElementById('allPurposeFilterButton360');
  if(purposeButton)purposeButton.querySelector('.all-fixed-filter-label-360').textContent=filterButtonLabel360('purposeFund');
  const receipt=document.getElementById('allReceiptFilterButton360');
  if(receipt)receipt.style.display=allFixedFilterState360.purposeFund==='__purpose__'?'':'none';
}

// 금액을 분류보다 앞에 두고 카드 청구정보는 카드명 아래 작은 글씨로 표시합니다.
allTableHtml310=function(rows,{compact=false}={}){
  if(!rows.length)return '<div class="empty">선택한 달의 소득·통장 입출금·소비 내역이 없습니다.</div>';
  return `<div class="table-wrap"><table><thead><tr><th>날짜</th><th>구분·확인</th><th>카드·통장</th><th>항목</th><th>금액</th><th>분류·거래처</th>${compact?'':'<th>관리</th>'}<th>메모</th></tr></thead><tbody>${rows.map(sourceRow=>{
    const row=sourceRow.investmentExpense388?{...sourceRow,flowType:'expense'}:sourceRow;
    const raw=row.raw||{};
    const isCard=row.kind==='card';
    const isIncome=row.flowType==='income';
    const isDeposit=row.flowType==='deposit';
    const isWithdrawal=row.flowType==='withdrawal';
    const isCancel=Boolean(row.cardCancellationConsumption4870);
    const editorKind=isCard?'purchase':'cashflow';
    const badgeClass=isCancel?'transfer':isIncome?'income':isDeposit?'deposit-353':isWithdrawal?'withdrawal-354':isCard?'card':'expense';
    const kindText=isCancel?'카드취소':isIncome?'소득':isDeposit?'통장입금':isWithdrawal?'통장출금':isCard?'카드지출':'통장지출';
    const sourceBadge=`<span class="badge ${isCard?'card':'transfer'}" style="border-left:4px solid ${row.sourceColor}">${esc(row.sourceName)}</span>`;
    const status=recurringStatus411(row);
    const recurring=status?`<div class="${status.archived?'recurring-archived-note-411':'generated-note'}">${esc(status.note)}</div>`:'';
    const cardMeta=isCard?`${Number(raw.installmentMonths||1)>1?Number(raw.installmentMonths)+'개월 할부':'일시불'}${(raw.schedules||[]).length?' · '+(raw.schedules||[]).map(schedule=>`${schedule.billingMonth} ${won(schedule.amount)}`).join(' / '):''}`:'';
    const settleMeta=!isCard&&raw.settled?`${isIncome||isDeposit?'입금':'출금'} 확인 ${esc(raw.settledDate||raw.date||'')}`:'';
    const cardSettleMeta=isCard&&raw.recurringSettled?`승인 확인 ${esc(raw.recurringSettledDate||raw.date||'')}`:'';
    const movementMeta=isDeposit||isWithdrawal?`${row.counterpartyName354||'거래처 미지정'} · ${isDeposit?'소득 제외':'지출 제외'}`:'';
    const sourceMeta=[cardMeta,settleMeta,cardSettleMeta].filter(Boolean).join(' · ');
    const bottomMeta=[movementMeta,row.movementBreakdown354,row.memo].filter(Boolean).join(' · ');
    const positive=isCancel||isIncome||isDeposit;
    const amountClass=isCancel?'all-flow-positive-310':isIncome?'all-flow-positive-310':isDeposit?'all-flow-deposit-353':isWithdrawal?'all-flow-withdrawal-354':'all-flow-negative-310';
    const signedAmount=isCancel?`+${won(Math.abs(Number(row.amount||0)))}`:`${positive?'+':'-'}${won(row.amount)}`;
    const categoryText=isDeposit||isWithdrawal?`${raw.debtOrigin4848===true?'금전거래':raw.counterpartyType==='investment'?investmentTypeLabel353(raw.investmentType):raw.counterpartyType==='temporary'?'임시계정':raw.counterpartyType==='external'?'외부입금':raw.counterpartyType==='loan'?'대출 원금상환':'현금계좌'} · ${esc(row.counterpartyName354||'미지정')}`:categoryDisplay(row.major,row.sub,row.majorId);
    const actions=isCancel?`<button type="button" class="small-btn danger" onclick="event.stopPropagation();deleteCardCancellation4760('${row.cardCancellationId4870||''}')">취소 삭제</button>`:isCard?`<button type="button" class="small-btn" onclick="event.stopPropagation();editPurchase('${row.id}')">수정</button><button type="button" class="small-btn danger" onclick="event.stopPropagation();deletePurchase('${row.id}')">삭제</button>`:`<button type="button" class="small-btn" onclick="event.stopPropagation();editCashflow('${row.id}')">수정</button><button type="button" class="small-btn danger" onclick="event.stopPropagation();deleteCashflow('${row.id}')">삭제</button>`;
    return `<tr class="editable-row-277" tabindex="0" role="button"${isCancel?` data-card-cancel-credit-4870="1"`:''} onclick='openDetailEditor277(${JSON.stringify(editorKind)},${JSON.stringify(row.id)})' onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click()}">
      <td data-label="날짜">${esc(row.date)}</td>
      <td data-label="구분·확인"><span class="badge ${badgeClass}">${kindText}</span>${status?` <span class="badge ${status.className} recurring-state-411">${esc(status.label)}</span>`:''}</td>
      <td data-label="카드·통장"><span class="all-source-main-380">${sourceBadge}</span>${sourceMeta?`<span class="all-source-meta-380">${esc(sourceMeta)}</span>`:''}</td>
      <td data-label="항목"><b>${esc(row.title)}</b>${recurring}</td>
      <td data-label="금액" class="amount ${amountClass}">${signedAmount}</td>
      <td data-label="분류·거래처">${categoryText}</td>
      ${compact?'':`<td data-label="관리">${actions}</td>`}
      <td data-label="메모">${bottomMeta?esc(bottomMeta):''}</td>
    </tr>`;
  }).join('')}</tbody></table></div>`;
};
monthlySpendingTableHtml275=allTableHtml310;

const renderAllBefore412=renderAll;
renderAll=function(){
  const result=renderAllBefore412();
  installBudgetDetailClicks412();
  updateBudgetSourceFilterUI412();
  return result;
};
const renderTopBefore412=renderTop;
renderTop=function(){const result=renderTopBefore412();installBudgetDetailClicks412();return result};
const renderBudgetBefore412=renderBudget;
renderBudget=function(){const result=renderBudgetBefore412();installBudgetDetailClicks412();return result};

function forceVersion412(){
  document.title='가계부 49차';
  document.querySelectorAll('.version-pill').forEach(element=>element.textContent='49차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const paragraph=box.querySelector('p');
    const badge=box.querySelector('.badge');
    if(paragraph)paragraph.innerHTML='<b>가계부 49차</b>가 적용되어 있습니다. 대여금은 통장·받을 돈에는 반영하고 생활비·소비통계에서는 제외하며, All 월 총내역의 중복 거래입력 버튼을 정리했습니다.';
    if(badge)badge.textContent='현재 버전 49차';
  }
}
const buildBackupBefore412=buildBackup27;
buildBackup27=function(scope='all'){const data=buildBackupBefore412(scope);data.backupVersion='41.2';return data};
forceVersion412();
installBudgetDetailClicks412();
updateBudgetSourceFilterUI412();
try{renderPurchases()}catch(error){console.error('42차 All 렌더링 오류',error)}
setTimeout(()=>{forceVersion412();installBudgetDetailClicks412();updateBudgetSourceFilterUI412();},400);
;

/* ---- [76] v413-corrections-script ---- */
// ===== 42차: 예산 상세 2단계 · 목적자금 개별 선택 · 모바일/PC All 안정화 =====
function purposeBudgetRows413(month,fundId=''){
  return budgetUsageRows412(month,'purpose').filter(row=>!fundId||row.purposeFundId===fundId);
}
function showBudgetUsageDetail413(type='personal',month='',fundId=''){
  const m=month||document.getElementById('mainMonth')?.value||currentMonth();
  const rows=type==='purpose'?purposeBudgetRows413(m,fundId):budgetUsageRows412(m,'personal');
  const metrics=budgetMetrics27(m);
  const total=rows.reduce((sum,row)=>sum+Number(row.budgetImpact412||0),0);
  const body=document.getElementById('monthlyDetailBody');
  const summary=document.getElementById('monthlyDetailSummary');
  const title=document.getElementById('monthlyDetailTitle');
  if(type==='purpose'){
    const fund=fundId&&typeof purposeFundById==='function'?purposeFundById(fundId):null;
    title.textContent=`${Number(m.slice(5,7))}월 ${fund?.name||'목적자금'} 사용내역`;
    const available=fundId
      ?Number((metrics.purposeFundDetails||[]).find(item=>item.id===fundId)?.available||0)
      :Number(metrics.purposeAvailableTotal||0);
    summary.innerHTML=`사용 <b>${won(total)}</b> · 목적자금(장부) <b class="${available<0?'negative':'positive'}">${signedWon273(available)}</b> · ${rows.length}건`;
  }else{
    title.textContent=`${Number(m.slice(5,7))}월 내 생활비 사용내역`;
    summary.innerHTML=`예산 <b>${won(metrics.budgetBase)}</b> · 사용 <b>${won(total)}</b> · 남음 <b class="${metrics.remainingBudget<0?'negative':'positive'}">${signedWon273(metrics.remainingBudget)}</b> · ${rows.length}건`;
  }
  body.innerHTML=budgetUsageTable412(rows);
  openDialog('monthlyDetailModal');
}
function showBudgetOverview413(month=''){
  const m=month||document.getElementById('mainMonth')?.value||currentMonth();
  const s=budgetMetrics27(m);
  const body=document.getElementById('monthlyDetailBody');
  const summary=document.getElementById('monthlyDetailSummary');
  const title=document.getElementById('monthlyDetailTitle');
  title.textContent=`${Number(m.slice(5,7))}월 예산 상세`;
  const rows=[
    detailActionRow277('내 예산 기준',s.budgetBase,s.hasBudget?'직접 설정한 월 예산':'별도 설정 전: 해당 월 소득 자동 적용','setBudget',''),
    detailActionRow277('내 생활비 사용',-s.personalSpent,'카드·통장 지출 중 내 생활비 예산에 반영된 거래','personalUsage413',''),
    detailActionRow277('저축 배정(고정·일회성)',-s.savingsPlanned,'저축은 소비와 별도로 내 예산에서 차감','recurringTab',''),
    detailActionRow277('내 생활비 남음',s.remainingBudget,'내 예산 기준 - 생활비 사용 - 저축 배정','personalUsage413',''),
    detailActionRow277('목적자금 사용',-s.purposeSpentTotal,'등록된 모든 목적자금의 이번 달 사용 합계','purposeUsage413',''),
    detailActionRow277('목적자금(장부)',s.purposeAvailableTotal,'등록된 목적자금의 장부 기준 사용 가능 금액 합계','purposeUsage413',''),
    ...(s.purposeFundDetails||[]).map(fund=>detailActionRow277(
      `목적자금 · ${fund.name}`,
      fund.available,
      `${m} 사용 ${won(fund.used)} · 매월 ${won(fund.monthlyAmount)} · ${fund.carryover==='carry'?'잔액 이월':'매월 초기화'}${fund.active?'':' · 일시정지'}`,
      'purposeFundUsage413',fund.id
    ))
  ];
  summary.innerHTML=`내 생활비 남음 <b class="${s.remainingBudget<0?'negative':'positive'}">${signedWon273(s.remainingBudget)}</b> · 목적자금(장부) <b class="${s.purposeAvailableTotal<0?'negative':'positive'}">${signedWon273(s.purposeAvailableTotal)}</b>`;
  body.innerHTML=rows.join('');
  openDialog('monthlyDetailModal');
}
const openMonthlyDetailBefore413=openMonthlyDetail;
openMonthlyDetail=function(kind){
  if(kind==='budget')return showBudgetOverview413();
  return openMonthlyDetailBefore413(kind);
};
const openDetailEditorBefore413=openDetailEditor277;
openDetailEditor277=function(kind,id){
  if(kind==='personalUsage413'){
    closeDialog('monthlyDetailModal');
    return setTimeout(()=>showBudgetUsageDetail413('personal'),0);
  }
  if(kind==='purposeUsage413'){
    closeDialog('monthlyDetailModal');
    return setTimeout(()=>showBudgetUsageDetail413('purpose'),0);
  }
  if(kind==='purposeFundUsage413'){
    closeDialog('monthlyDetailModal');
    return setTimeout(()=>showBudgetUsageDetail413('purpose','',id),0);
  }
  return openDetailEditorBefore413(kind,id);
};
function installBudgetOverviewClick413(){
  const card=document.getElementById('budgetStat');
  if(!card||card.dataset.overview413)return;
  card.dataset.overview413='1';
  card.addEventListener('click',event=>{
    if(event.target.closest('.budget-advance-link-4852'))return;
    event.preventDefault();
    event.stopImmediatePropagation();
    showBudgetOverview413();
  },true);
}

// 예산구분이 목적자금일 때 개별 목적자금을 다시 선택합니다.
if(!Object.prototype.hasOwnProperty.call(allFixedFilterState360,'purposeFundDetail413')){
  allFixedFilterState360.purposeFundDetail413='';
}
function installPurposeDetailFilter413(){
  const base=document.getElementById('allPurposeFilterButton360');
  if(!base||document.getElementById('allPurposeDetailFilterButton413'))return;
  const button=document.createElement('button');
  button.type='button';
  button.id='allPurposeDetailFilterButton413';
  button.className='all-fixed-filter-button-360';
  button.dataset.fixedFilter360='purposeFundDetail413';
  button.hidden=true;
  button.innerHTML='<span class="all-fixed-filter-label-360">목적자금 전체</span><span class="all-fixed-filter-arrow-360">▼</span>';
  base.insertAdjacentElement('afterend',button);
}
const purposeMatchesBefore413=purposeMatches360;
purposeMatches360=function(row,value){
  if(!purposeMatchesBefore413(row,value))return false;
  if(value==='__purpose__'&&allFixedFilterState360.purposeFundDetail413){
    return row.purposeFundId===allFixedFilterState360.purposeFundDetail413;
  }
  return true;
};
const valueForFixedFilterBefore413=valueForFixedFilter360;
valueForFixedFilter360=function(row,key){
  if(key==='purposeFundDetail413')return row.purposeFundId||'';
  return valueForFixedFilterBefore413(row,key);
};
const fixedCandidatesBefore413=fixedCandidates360;
fixedCandidates360=function(key,rows){
  if(key!=='purposeFundDetail413')return fixedCandidatesBefore413(key,rows);
  const map=new Map();
  (rows||[]).forEach(row=>{
    if(budgetInfoType412(row)==='purpose'&&row.purposeFundId){
      map.set(row.purposeFundId,row.purposeFundName||purposeFundById(row.purposeFundId)?.name||'삭제된 목적자금');
    }
  });
  return [
    {value:'',label:'목적자금 전체'},
    ...[...map.entries()].map(([value,label])=>({value,label})).sort((a,b)=>a.label.localeCompare(b.label,'ko'))
  ];
};
const filterTitleBefore413=filterTitle360;
filterTitle360=function(key){return key==='purposeFundDetail413'?'목적자금 선택':filterTitleBefore413(key)};
const filterButtonLabelBefore413=filterButtonLabel360;
filterButtonLabel360=function(key){
  if(key!=='purposeFundDetail413')return filterButtonLabelBefore413(key);
  const id=allFixedFilterState360.purposeFundDetail413;
  if(!id)return '목적자금 전체';
  return purposeFundById(id)?.name||purposeFundOptions350().find(item=>item.id===id)?.name||'목적자금 전체';
};
const validateFixedFiltersBefore413=validateFixedFilters360;
validateFixedFilters360=function(rows){
  validateFixedFiltersBefore413(rows);
  if(allFixedFilterState360.purposeFund!=='__purpose__'){
    allFixedFilterState360.purposeFundDetail413='';
    return;
  }
  const id=allFixedFilterState360.purposeFundDetail413;
  if(id&&!availableCount360(rows,'purposeFundDetail413',id))allFixedFilterState360.purposeFundDetail413='';
};
const applyFixedOptionBefore413=applyFixedOption360;
applyFixedOption360=function(value){
  const key=currentFixedFilterKey360;
  if(key==='purposeFund'&&value!=='__purpose__')allFixedFilterState360.purposeFundDetail413='';
  applyFixedOptionBefore413(value);
  updatePurposeDetailFilter413();
};
const clearCurrentFixedFilterBefore413=clearCurrentFixedFilter360;
clearCurrentFixedFilter360=function(){
  const key=currentFixedFilterKey360;
  clearCurrentFixedFilterBefore413();
  if(key==='purposeFund')allFixedFilterState360.purposeFundDetail413='';
  updatePurposeDetailFilter413();
};
function updatePurposeDetailFilter413(){
  installPurposeDetailFilter413();
  const button=document.getElementById('allPurposeDetailFilterButton413');
  if(!button)return;
  const show=allFixedFilterState360.purposeFund==='__purpose__';
  button.hidden=!show;
  const label=button.querySelector('.all-fixed-filter-label-360');
  if(label)label.textContent=filterButtonLabel360('purposeFundDetail413');
  button.classList.toggle('active-360',Boolean(allFixedFilterState360.purposeFundDetail413));
}

const renderAllBefore413=renderAll;
renderAll=function(){
  const result=renderAllBefore413();
  installBudgetOverviewClick413();
  updatePurposeDetailFilter413();
  return result;
};
const renderTopBefore413=renderTop;
renderTop=function(){const result=renderTopBefore413();installBudgetOverviewClick413();return result};
const renderSelectorsBefore413=renderSelectors;
renderSelectors=function(){const result=renderSelectorsBefore413();updatePurposeDetailFilter413();return result};

function forceVersion413(){
  document.title='가계부 49차';
  document.querySelectorAll('.version-pill').forEach(element=>element.textContent='49차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const paragraph=box.querySelector('p');
    const badge=box.querySelector('.badge');
    if(paragraph)paragraph.innerHTML='<b>가계부 49차</b>가 적용되어 있습니다. 대여금은 통장·받을 돈에는 반영하고 생활비·소비통계에서는 제외하며, All 월 총내역의 중복 거래입력 버튼을 정리했습니다.';
    if(badge)badge.textContent='현재 버전 49차';
  }
}
const buildBackupBefore413=buildBackup27;
buildBackup27=function(scope='all'){const data=buildBackupBefore413(scope);data.backupVersion='41.4';return data};
forceVersion413();
installBudgetOverviewClick413();
updatePurposeDetailFilter413();
try{renderPurchases()}catch(error){console.error('42차 All 렌더링 오류',error)}
setTimeout(()=>{forceVersion413();installBudgetOverviewClick413();updatePurposeDetailFilter413();try{renderPurchases()}catch(error){}},500);
;

/* ---- [77] v413-filter-count-fix ---- */
const availableCountBefore413=availableCount360;
availableCount360=function(rows,key,value){
  if(key!=='purposeFundDetail413')return availableCountBefore413(rows,key,value);
  const previous=allFixedFilterState360.purposeFundDetail413;
  allFixedFilterState360.purposeFundDetail413='';
  try{
    return applyFixedFilters360(rows,key).filter(row=>valueForFixedFilter360(row,key)===value).length;
  }finally{
    allFixedFilterState360.purposeFundDetail413=previous;
  }
};
;

/* ---- [78] v414-investment-filter-installment-budget-script ---- */
// ===== 42차: 투자수익 개별 필터 + 카드 할부 예산 차감방식 =====

// ─────────────────────────────────────────────
// 1. All 예산구분에서 투자수익 선택 시 개별 투자 선택
// ─────────────────────────────────────────────
if(!Object.prototype.hasOwnProperty.call(allFixedFilterState360,'investmentDetail414')){
  allFixedFilterState360.investmentDetail414='';
}
function rowInvestmentId414(row){
  const source=row?.raw?.budgetSource||row?.budgetSource||'';
  return typeof investmentProfitBudgetId389==='function'
    ?investmentProfitBudgetId389(source)
    :'';
}
function installInvestmentDetailFilter414(){
  const base=document.getElementById('allPurposeFilterButton360');
  if(!base||document.getElementById('allInvestmentDetailFilterButton414'))return;
  const purpose=document.getElementById('allPurposeDetailFilterButton413');
  const button=document.createElement('button');
  button.type='button';
  button.id='allInvestmentDetailFilterButton414';
  button.className='all-fixed-filter-button-360';
  button.dataset.fixedFilter360='investmentDetail414';
  button.hidden=true;
  button.innerHTML='<span class="all-fixed-filter-label-360">투자 전체</span><span class="all-fixed-filter-arrow-360">▼</span>';
  (purpose||base).insertAdjacentElement('afterend',button);
}
const purposeMatchesBefore414=purposeMatches360;
purposeMatches360=function(row,value){
  if(!purposeMatchesBefore414(row,value))return false;
  if(value==='__investment__'&&allFixedFilterState360.investmentDetail414){
    return rowInvestmentId414(row)===allFixedFilterState360.investmentDetail414;
  }
  return true;
};
const valueForFixedFilterBefore414=valueForFixedFilter360;
valueForFixedFilter360=function(row,key){
  if(key==='investmentDetail414')return rowInvestmentId414(row);
  return valueForFixedFilterBefore414(row,key);
};
const fixedCandidatesBefore414=fixedCandidates360;
fixedCandidates360=function(key,rows){
  if(key!=='investmentDetail414')return fixedCandidatesBefore414(key,rows);
  const map=new Map();
  (state.investments||[]).forEach(item=>map.set(item.id,item.name||'이름 없는 투자'));
  (rows||[]).forEach(row=>{
    const id=rowInvestmentId414(row);
    if(!id)return;
    const item=(state.investments||[]).find(investment=>investment.id===id);
    map.set(id,item?.name||'삭제된 투자');
  });
  return [
    {value:'',label:'투자 전체'},
    ...[...map.entries()]
      .map(([value,label])=>({value,label}))
      .sort((a,b)=>a.label.localeCompare(b.label,'ko'))
  ];
};
const filterTitleBefore414=filterTitle360;
filterTitle360=function(key){
  return key==='investmentDetail414'?'투자 선택':filterTitleBefore414(key);
};
const filterButtonLabelBefore414=filterButtonLabel360;
filterButtonLabel360=function(key){
  if(key!=='investmentDetail414')return filterButtonLabelBefore414(key);
  const id=allFixedFilterState360.investmentDetail414;
  if(!id)return '투자 전체';
  return (state.investments||[]).find(item=>item.id===id)?.name||'삭제된 투자';
};
const validateFixedFiltersBefore414=validateFixedFilters360;
validateFixedFilters360=function(rows){
  validateFixedFiltersBefore414(rows);
  if(allFixedFilterState360.purposeFund!=='__investment__'){
    allFixedFilterState360.investmentDetail414='';
    return;
  }
  const id=allFixedFilterState360.investmentDetail414;
  if(id&&!availableCount360(rows,'investmentDetail414',id)){
    allFixedFilterState360.investmentDetail414='';
  }
};
const availableCountBefore414=availableCount360;
const applyFixedOptionBefore414=applyFixedOption360;
const clearCurrentFixedFilterBefore414=clearCurrentFixedFilter360;
function updateInvestmentDetailFilter414(){
  installInvestmentDetailFilter414();
  const button=document.getElementById('allInvestmentDetailFilterButton414');
  if(!button)return;
  const show=allFixedFilterState360.purposeFund==='__investment__';
  button.hidden=!show;
  const label=button.querySelector('.all-fixed-filter-label-360');
  if(label)label.textContent=filterButtonLabel360('investmentDetail414');
  button.classList.toggle('active-360',Boolean(allFixedFilterState360.investmentDetail414));
}

// ─────────────────────────────────────────────
// 2. 카드 할부 입력 시 월 예산 차감방식 선택
// ─────────────────────────────────────────────
function ensurePurchaseBudgetInstallmentField414(){
  const installmentWrap=document.getElementById('purchaseInstallmentWrap');
  if(!installmentWrap)return null;
  let wrap=document.getElementById('purchaseBudgetInstallmentWrap414');
  if(wrap)return wrap;
  wrap=document.createElement('div');
  wrap.id='purchaseBudgetInstallmentWrap414';
  wrap.hidden=true;
  wrap.innerHTML=`
    <label for="purchaseBudgetInstallmentMode414">할부 예산 차감 방식</label>
    <select id="purchaseBudgetInstallmentMode414">
      <option value="full">사용월 예산에서 전체금액 한 번에 차감</option>
      <option value="schedule">카드 청구월마다 할부금만큼 차감</option>
    </select>
    <div class="installment-budget-hint-414" id="purchaseBudgetInstallmentHint414"></div>`;
  installmentWrap.insertAdjacentElement('afterend',wrap);
  document.getElementById('purchaseBudgetInstallmentMode414')
    ?.addEventListener('change',()=>{
      updatePurchaseBudgetInstallmentUI414();
      if(typeof updateBudgetBalancePreview391==='function')updateBudgetBalancePreview391('purchase');
    });
  return wrap;
}
function purchaseFormBudgetMode414(){
  return document.getElementById('purchaseBudgetInstallmentMode414')?.value==='schedule'
    ?'schedule'
    :'full';
}
function purchaseUsesScheduledBudget414(purchase){
  if(!purchase||purchase.budgetInstallmentMode414!=='schedule')return false;
  if(Number(purchase.installmentMonths||1)<=1)return false;
  const card=cardById(purchase.cardId);
  return card?.cardType!=='debit';
}
function purchaseBudgetAllocations414(purchase){
  if(!purchase)return [];
  const total=Math.max(0,Number(cardBudgetSpend368(purchase)||0));
  const purchaseMonth=(purchase.date||today()).slice(0,7);
  if(!purchaseUsesScheduledBudget414(purchase)){
    return [{
      month:purchaseMonth,
      date:purchase.date||`${purchaseMonth}-01`,
      amount:total,
      scheduleIndex:0,
      count:1,
      billingMonth:purchaseMonth,
      mode:'full'
    }];
  }
  const card=cardById(purchase.cardId);
  let schedules=Array.isArray(purchase.schedules)?purchase.schedules.slice():[];
  if(!schedules.length&&card){
    schedules=makeSchedules(
      purchase.date||today(),card,
      Number(purchase.totalAmount||0),
      Number(purchase.installmentMonths||1),[]
    );
  }
  schedules.sort((a,b)=>Number(a.scheduleIndex||0)-Number(b.scheduleIndex||0));
  const parts=splitAmounts(total,Math.max(1,schedules.length));
  return schedules.map((schedule,index)=>{
    const month=schedule.billingMonth||addMonths(purchaseMonth,index);
    const day=cardPaymentDayForMonth4806(card,month);
    return {
      month,
      date:cardPaymentDateForMonth4806(card,month),
      amount:Number(parts[index]||0),
      scheduleIndex:index,
      count:schedules.length,
      billingMonth:month,
      mode:'schedule'
    };
  });
}
function purchaseBudgetAmountForMonth414(purchase,month){
  return purchaseBudgetAllocations414(purchase)
    .filter(item=>item.month===month)
    .reduce((sum,item)=>sum+Number(item.amount||0),0);
}
function purchaseBudgetModeLabel414(purchase){
  return purchaseUsesScheduledBudget414(purchase)
    ?'청구월별 할부금 차감'
    :'사용월 전체금액 차감';
}
function draftPurchaseForBudget414(){
  const card=cardById(document.getElementById('purchaseCard')?.value||'');
  const date=document.getElementById('purchaseDate')?.value||today();
  const total=parseMoney(document.getElementById('purchaseAmount')?.value||0);
  const installments=Math.max(1,Number(document.getElementById('purchaseInstallments')?.value||1));
  const enabled=Boolean(document.getElementById('purchaseReimbursementEnabled367')?.checked);
  const reimbursement=enabled?parseMoney(document.getElementById('purchaseReimbursementAmount367')?.value||0):0;
  return {
    date,
    cardId:card?.id||'',
    totalAmount:total,
    installmentMonths:installments,
    budgetInstallmentMode414:purchaseFormBudgetMode414(),
    reimbursementAmount:Math.min(total,Math.max(0,reimbursement)),
    reimbursementEnabled:enabled,
    schedules:card?makeSchedules(date,card,total,installments,[]):[]
  };
}
function updatePurchaseBudgetInstallmentUI414(preferred){
  const wrap=ensurePurchaseBudgetInstallmentField414();
  const select=document.getElementById('purchaseBudgetInstallmentMode414');
  const hint=document.getElementById('purchaseBudgetInstallmentHint414');
  if(!wrap||!select||!hint)return;
  if(preferred==='full'||preferred==='schedule')select.value=preferred;
  const card=cardById(document.getElementById('purchaseCard')?.value||'');
  const count=Math.max(1,Number(document.getElementById('purchaseInstallments')?.value||1));
  const show=Boolean(card&&card.cardType!=='debit'&&count>1);
  wrap.hidden=!show;
  select.required=show;
  if(!show){select.value='full';hint.textContent='';return}
  const draft=draftPurchaseForBudget414();
  const allocations=purchaseBudgetAllocations414(draft);
  if(select.value==='schedule'){
    hint.innerHTML=`예산에는 ${allocations.map((item,index)=>`${item.month} ${index+1}/${item.count}회 ${won(item.amount)}`).join(' · ')}로 나누어 반영됩니다.`;
  }else{
    hint.innerHTML=`${draft.date.slice(0,7)} 예산에서 ${won(cardBudgetSpend368(draft))}을 한 번에 차감합니다.`;
  }
}
const updatePurchaseCardUIBefore414=updatePurchaseCardUI;
updatePurchaseCardUI=function(){
  const result=updatePurchaseCardUIBefore414();
  updatePurchaseBudgetInstallmentUI414();
  return result;
};
const updateInstallmentPreviewBefore414=updateInstallmentPreview;
updateInstallmentPreview=function(){
  const result=updateInstallmentPreviewBefore414();
  updatePurchaseBudgetInstallmentUI414();
  return result;
};
const openPurchaseModalBefore414=openPurchaseModal;
openPurchaseModal=function(...args){
  const result=openPurchaseModalBefore414(...args);
  setTimeout(()=>{
    ensurePurchaseBudgetInstallmentField414();
    const select=document.getElementById('purchaseBudgetInstallmentMode414');
    if(select)select.value='full';
    updatePurchaseBudgetInstallmentUI414('full');
  },0);
  return result;
};
const editPurchaseBefore414=editPurchase;
editPurchase=function(id){
  const row=purchaseById(id);
  const result=editPurchaseBefore414(id);
  setTimeout(()=>{
    ensurePurchaseBudgetInstallmentField414();
    updatePurchaseBudgetInstallmentUI414(row?.budgetInstallmentMode414||'full');
  },0);
  return result;
};
['purchaseCard','purchaseInstallments','purchaseDate','purchaseAmount','purchaseReimbursementAmount367','purchaseReimbursementEnabled367']
  .forEach(id=>{
    document.getElementById(id)?.addEventListener(id==='purchaseReimbursementEnabled367'?'change':'input',()=>updatePurchaseBudgetInstallmentUI414());
    if(id==='purchaseCard'||id==='purchaseInstallments')document.getElementById(id)?.addEventListener('change',()=>updatePurchaseBudgetInstallmentUI414());
  });

let pendingPurchaseBudgetMode414=null;
document.addEventListener('submit',event=>{
  if(event.target?.id!=='purchaseForm')return;
  const id=document.getElementById('purchaseId')?.value||'';
  pendingPurchaseBudgetMode414={
    oldId:id,
    beforeIds:new Set((state.purchases||[]).map(row=>row.id)),
    date:document.getElementById('purchaseDate')?.value||'',
    merchant:document.getElementById('purchaseMerchant')?.value?.trim()||'',
    amount:parseMoney(document.getElementById('purchaseAmount')?.value||0),
    mode:purchaseFormBudgetMode414()
  };
},true);
function reconcilePurchaseBudgetMode414(){
  const pending=pendingPurchaseBudgetMode414;
  pendingPurchaseBudgetMode414=null;
  if(!pending)return;
  let row=pending.oldId
    ?(state.purchases||[]).find(item=>item.id===pending.oldId)
    :null;
  if(!row){
    const fresh=(state.purchases||[]).filter(item=>!pending.beforeIds.has(item.id));
    row=fresh.find(item=>(item.date||'')===pending.date&&String(item.merchant||'')===pending.merchant&&Number(item.totalAmount||0)===Number(pending.amount))||fresh[fresh.length-1];
  }
  if(!row)return;
  row.budgetInstallmentMode414=
    pending.mode==='schedule'&&Number(row.installmentMonths||1)>1&&cardById(row.cardId)?.cardType!=='debit'
      ?'schedule'
      :'full';
}
const saveStateBefore414=saveState;
saveState=function(){
  reconcilePurchaseBudgetMode414();
  return saveStateBefore414();
};
const normalizeStateBefore414=normalizeState;
normalizeState=function(raw){
  const normalized=normalizeStateBefore414(raw);
  const rawMap=new Map((Array.isArray(raw?.purchases)?raw.purchases:[]).map(item=>[item.id,item]));
  normalized.purchases=(normalized.purchases||[]).map(item=>{
    const original=rawMap.get(item.id)||item;
    return {
      ...item,
      budgetInstallmentMode414:original.budgetInstallmentMode414==='schedule'?'schedule':'full'
    };
  });
  return normalized;
};
try{
  const raw414=JSON.parse(localStorage.getItem(STORE_KEY)||'null');
  const rawMap414=new Map((Array.isArray(raw414?.purchases)?raw414.purchases:[]).map(item=>[item.id,item]));
  state.purchases=(state.purchases||[]).map(item=>({
    ...item,
    budgetInstallmentMode414:(rawMap414.get(item.id)?.budgetInstallmentMode414||item.budgetInstallmentMode414)==='schedule'?'schedule':'full'
  }));
}catch(error){console.warn('42차 할부 예산 방식 복원 실패',error)}

// ─────────────────────────────────────────────
// 3. 월별 생활비·목적자금 계산에 선택한 차감방식 반영
// ─────────────────────────────────────────────
personalMonthExpense=function(month){
  const card=(state.purchases||[])
    .filter(row=>(row.budgetSource||'personal')==='personal'&&!row.excludeFromExpense388)
    .reduce((sum,row)=>sum+purchaseBudgetAmountForMonth414(row,month),0);
  const account=(state.cashflows||[])
    .filter(row=>row.type==='expense'&&(row.date||'').slice(0,7)===month&&(row.budgetSource||'personal')==='personal'&&!row.excludeFromExpense388)
    .reduce((sum,row)=>sum+Number(row.amount||0),0);
  return card+account;
};
purposeMonthExpenseRows282=function(fundId,month){
  const rows=[];
  (state.purchases||[]).forEach(purchase=>{
    if((purchase.budgetSource||'personal')!==fundId)return;
    purchaseBudgetAllocations414(purchase)
      .filter(item=>item.month===month&&item.amount>0)
      .forEach(item=>rows.push({
        date:item.date,
        amount:Number(item.amount||0),
        kind:'purchase',
        id:purchase.id,
        title:purchase.merchant||'카드 사용',
        budgetAllocation414:item
      }));
  });
  (state.cashflows||[]).forEach(flow=>{
    if(flow.type==='expense'&&(flow.budgetSource||'personal')===fundId&&(flow.date||'').slice(0,7)===month){
      rows.push({date:flow.date||`${month}-01`,amount:Number(flow.amount||0),kind:'cashflow',id:flow.id,title:flow.description||'통장 지출'});
    }
  });
  return rows.sort((a,b)=>(a.date||'').localeCompare(b.date||''));
};
purposeSpent282=function(fundId,month){
  return purposeMonthExpenseRows282(fundId,month).reduce((sum,row)=>sum+Number(row.amount||0),0);
};
purposeSpent=function(fundId,month){return purposeSpent282(fundId,month)};
actualPurposeSpentMonth389=function(month){
  const card=(state.purchases||[])
    .filter(row=>purposeFundById(row.budgetSource||''))
    .reduce((sum,row)=>sum+purchaseBudgetAmountForMonth414(row,month),0);
  const account=(state.cashflows||[])
    .filter(row=>row.type==='expense'&&(row.date||'').slice(0,7)===month&&purposeFundById(row.budgetSource||''))
    .reduce((sum,row)=>sum+Number(row.amount||0),0);
  return card+account;
};

function budgetUsageCardRows414(month){
  const rows=[];
  (state.purchases||[]).forEach(purchase=>{
    if(purchase.excludeFromExpense388)return;
    const card=cardById(purchase.cardId);
    purchaseBudgetAllocations414(purchase)
      .filter(item=>item.month===month&&item.amount>0)
      .forEach(item=>rows.push({
        kind:'card',
        id:purchase.id,
        date:item.date,
        sourceId:purchase.cardId,
        sourceName:card?.name||'삭제된 카드',
        sourceColor:safeColor(card?.color,'#6b7280'),
        title:purchase.merchant||'카드 사용',
        major:purchase.majorCategory||'',
        sub:purchase.subCategory||'',
        majorId:purchase.majorCategoryId||'',
        subId:purchase.subCategoryId||'',
        memo:purchase.memo||'',
        amount:Number(purchase.totalAmount||0),
        raw:purchase,
        budgetImpact412:Number(item.amount||0),
        budgetAllocation414:item
      }));
  });
  return rows;
}
budgetUsageTable412=function(rows){
  if(!rows.length)return '<div class="empty">조건에 맞는 사용내역이 없습니다.</div>';
  return `<div class="table-wrap budget-usage-table-412"><table><thead><tr><th>예산 반영일</th><th>결제수단</th><th>항목</th><th>예산 구분</th><th>분류</th><th>예산 반영액</th></tr></thead><tbody>${rows.map(row=>{
    const info=spendingBudgetInfo278(row);
    const isCard=row.kind==='card';
    const raw=row.raw||{};
    const allocation=row.budgetAllocation414;
    const installmentMeta=isCard&&allocation?.mode==='schedule'
      ?`예산 ${Number(allocation.scheduleIndex||0)+1}/${allocation.count}회 · ${allocation.billingMonth} 청구분`
      :isCard?purchaseBudgetModeLabel414(raw):'';
    const cardMeta=isCard
      ?`${Number(raw.installmentMonths||1)>1?Number(raw.installmentMonths)+'개월 할부':'일시불'}${installmentMeta?' · '+installmentMeta:''}`
      :(raw.settled?`${raw.type==='income'?'입금':'출금'} 확인 ${raw.settledDate||raw.date||''}`:'');
    const original=Number(row.amount||0);
    const impact=Number(row.budgetImpact412||0);
    const editor=isCard?'purchase':'cashflow';
    return `<tr class="editable-row-277" tabindex="0" role="button" onclick='openDetailEditor277(${JSON.stringify(editor)},${JSON.stringify(row.id)})'>
      <td data-label="예산 반영일">${esc(row.date||'')}</td>
      <td data-label="결제수단"><span class="badge ${isCard?'card':'transfer'}" style="border-left:4px solid ${row.sourceColor}">${esc(row.sourceName||'')}</span>${cardMeta?`<div class="all-source-meta-380">${esc(cardMeta)}</div>`:''}</td>
      <td data-label="항목"><b>${esc(row.title||'')}</b>${row.memo?`<div class="spending-meta-275">${esc(row.memo)}</div>`:''}</td>
      <td data-label="예산 구분"><span class="budget-source-badge-278 ${info.type}">${esc(info.label)}</span></td>
      <td data-label="분류">${esc(categoryDisplay(row.major,row.sub,row.majorId))}</td>
      <td data-label="예산 반영액" class="amount all-flow-negative-310">-${won(impact)}${original!==impact?`<div class="budget-usage-impact-412">구매 총액 ${won(original)}</div>`:''}</td>
    </tr>`;
  }).join('')}</tbody></table></div>`;
};

const mainDateMetricsBefore414=mainDateMetrics361;
mainDateMetrics361=function(){
  const base=mainDateMetricsBefore414();
  if(!base)return base;
  const {month,exact}=base;
  const personalCards=(state.purchases||[])
    .filter(row=>(row.budgetSource||'personal')==='personal'&&!row.excludeFromExpense388)
    .reduce((sum,row)=>sum+purchaseBudgetAllocations414(row).filter(item=>item.month===month&&(item.date||'')<=exact).reduce((s,item)=>s+Number(item.amount||0),0),0);
  const personalDirect=(state.cashflows||[])
    .filter(row=>row.type==='expense'&&(row.budgetSource||'personal')==='personal'&&!row.excludeFromExpense388&&(row.date||'').slice(0,7)===month&&(row.date||'')<=exact)
    .reduce((sum,row)=>sum+Number(row.amount||0),0);
  const purposeCards=(state.purchases||[])
    .filter(row=>purposeFundById(row.budgetSource||''))
    .reduce((sum,row)=>sum+purchaseBudgetAllocations414(row).filter(item=>item.month===month&&(item.date||'')<=exact).reduce((s,item)=>s+Number(item.amount||0),0),0);
  const purposeDirect=(state.cashflows||[])
    .filter(row=>row.type==='expense'&&purposeFundById(row.budgetSource||'')&&(row.date||'').slice(0,7)===month&&(row.date||'')<=exact)
    .reduce((sum,row)=>sum+Number(row.amount||0),0);
  const personalSpent=personalCards+personalDirect;
  const purposeSpentTotal=purposeCards+purposeDirect;
  const purposeDetails=(state.purposeFunds||[])
    .filter(fund=>!fund.startMonth||fund.startMonth<=month)
    .map(fund=>{
      const fullUsed=purposeSpent(fund.id,month);
      const used=purposeMonthExpenseRows282(fund.id,month)
        .filter(row=>(row.date||'')<=exact)
        .reduce((sum,row)=>sum+Number(row.amount||0),0);
      return {...fund,used,available:Number(purposeAvailable(fund,month)||0)+(fullUsed-used)};
    });
  return {
    ...base,
    personalSpent,
    purposeSpentTotal,
    remainingBudget:Number(base.budgetBase||0)-personalSpent-Number(base.savingsPlanned||0),
    purposeDetails,
    purposeAvailableTotal:purposeDetails.reduce((sum,item)=>sum+Number(item.available||0),0)
  };
};

// 입력창 예산 미리보기: 분할 선택 시 잘못된 전체 차감 안내 대신 월별 배분을 표시
const updateBudgetBalancePreviewBefore414=updateBudgetBalancePreview391;
updateBudgetBalancePreview391=function(kind){
  updateBudgetBalancePreviewBefore414(kind);
  if(kind!=='purchase')return;
  const preview=document.getElementById('purchaseBudgetBalancePreview391');
  const draft=draftPurchaseForBudget414();
  if(!preview||!purchaseUsesScheduledBudget414(draft))return;
  const allocations=purchaseBudgetAllocations414(draft);
  const total=allocations.reduce((sum,item)=>sum+Number(item.amount||0),0);
  preview.innerHTML=`<span class="budget-preview-title-391">청구월별 예산 차감</span><span class="budget-preview-values-391"><span>총 예산 반영 <b>${won(total)}</b></span><span>·</span><span>${allocations.map((item,index)=>`${item.month} ${index+1}/${item.count}회 ${won(item.amount)}`).join(' · ')}</span></span>`;
};

// CSV에도 예산 차감방식 표시
exportPurchaseCSV=function(){
  const rows=[['사용일','카드','카드종류','예산구분','예산차감방식','사용처','대분류','소분류','총 구매금액','할부개월','청구월별 금액','메모']];
  (state.purchases||[]).forEach(p=>{
    let budget='내 생활비';
    if(isInvestmentProfitBudget389(p.budgetSource))budget=investmentProfitBudgetLabel389(p.budgetSource);
    else if(p.budgetSource&&p.budgetSource!=='personal')budget=purposeFundById(p.budgetSource)?.name||'목적자금';
    rows.push([
      p.date,cardById(p.cardId)?.name||'',cardById(p.cardId)?.cardType==='debit'?'체크카드':'신용카드',
      budget,purchaseBudgetModeLabel414(p),p.merchant,p.majorCategory,p.subCategory,p.totalAmount,p.installmentMonths,
      (p.schedules||[]).map(s=>`${s.billingMonth}:${s.amount}:${s.paid?'납부완료':'예정'}`).join(' / '),p.memo||''
    ]);
  });
  download(`가계부_42차_카드사용_${today()}.csv`,csv(rows),'text/csv;charset=utf-8');
};

// ─────────────────────────────────────────────
// 4. 렌더·버전
// ─────────────────────────────────────────────
const renderAllBefore414=renderAll;
renderAll=function(){
  const result=renderAllBefore414();
  ensurePurchaseBudgetInstallmentField414();
  updateInvestmentDetailFilter414();
  return result;
};
const renderSelectorsBefore414=renderSelectors;
renderSelectors=function(){
  const result=renderSelectorsBefore414();
  updateInvestmentDetailFilter414();
  return result;
};
function forceVersion414(){
  document.title='가계부 49차';
  document.querySelectorAll('.version-pill').forEach(element=>element.textContent='49차');
  const box=[...document.querySelectorAll('#settings .settings-box')]
    .find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const paragraph=box.querySelector('p');
    const badge=box.querySelector('.badge');
    if(paragraph)paragraph.innerHTML='<b>가계부 49차</b>가 적용되어 있습니다. 대여금은 통장·받을 돈에는 반영하고 생활비·소비통계에서는 제외하며, All 월 총내역의 중복 거래입력 버튼을 정리했습니다.';
    if(badge)badge.textContent='현재 버전 49차';
  }
}
const buildBackupBefore414=buildBackup27;
buildBackup27=function(scope='all'){
  const data=buildBackupBefore414(scope);
  data.backupVersion='41.4';
  return data;
};
ensurePurchaseBudgetInstallmentField414();
updateInvestmentDetailFilter414();
forceVersion414();
try{renderPurchases()}catch(error){console.error('42차 All 렌더링 오류',error)}
[300,700,1600,3200].forEach(delay=>setTimeout(()=>{
  forceVersion414();
  updateInvestmentDetailFilter414();
  ensurePurchaseBudgetInstallmentField414();
},delay));
;

