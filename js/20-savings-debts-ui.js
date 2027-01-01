/*! 가계부 스크립트: 20-savings-debts-ui — 클라우드 수동저장·저축/상환·계좌 아카이브·행 접기·영수증·여행·목적자금 누적(v4787~v4825) */
/* ---- [198] v4787-cloud-manual-save-confirm ---- */
(function(){
  'use strict';
  let inProgress487=false;
  const SAVE_TIMEOUT487=16000;
  const READ_TIMEOUT487=28000;
  const verified487=window.__verifiedSyncCore484;
  function syncError487(message,code='SYNC_CONFIRM_487'){
    const error=new Error(message);
    error.code=code;
    return error;
  }
  function limited487(promise,ms,message){
    let timer;
    return Promise.race([
      Promise.resolve(promise),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(syncError487(message,'SYNC_TIMEOUT_487')),ms);})
    ]).finally(()=>clearTimeout(timer));
  }
  function hash487(value){return stateHash421(normalizeState(value||{}));}
  function dirty487(){return hash487(state)!==hash487(cloudBaseState475||{});}
  function ensureReady487(){
    if(!currentFirebaseUser||!firebaseDb||!cloudMasterReady458||!cloudBaseState475)
      throw syncError487('Firebase 서버의 최신 가계부를 확인하지 못했습니다. 저장하지 않았습니다.');
    if(!navigator.onLine)throw syncError487('인터넷 연결이 끊어져 Firebase 저장을 확인할 수 없습니다.');
    if(window.__ledgerSyncStatus484?.().blocked)
      throw syncError487('저장 충돌이 감지되었습니다. 먼저 현재 자료를 백업하고 동기화 문제를 해결해주세요.','SYNC_CONFLICT_483');
  }
  async function serverData487(){
    const snapshot=await limited487(window.__startupLedgerRead4839?window.__startupLedgerRead4839():serverSnapshot475(),READ_TIMEOUT487,
      'Firebase 서버 확인에 시간이 오래 걸려 저장 완료를 확인하지 못했습니다. 창을 닫기 전에 다시 확인해주세요.');
    if(!snapshot?.exists||!snapshot.data()?.state)throw syncError487('Firebase 서버 가계부 데이터를 확인하지 못했습니다.');
    if(snapshot.metadata?.fromCache||snapshot.metadata?.hasPendingWrites)
      throw syncError487('서버가 아닌 캐시 데이터가 반환되어 저장 완료로 처리하지 않았습니다.');
    const data=snapshot.data();
    verified487?.verify?.(data);
    return data;
  }
  async function once487(){
    ensureReady487();
    const uid=currentFirebaseUser.uid;
    // Manual and automatic saves must use the same queue. The queue itself
    // owns its private timer; never launch a second transaction from this button.
    if(dirty487()&&localEditSerial475<=savedEditSerial475){
      localEditSerial475=savedEditSerial475+1;markSyncDirty421();
    }
    await limited487(flushCloud475(),SAVE_TIMEOUT487,
      'Firebase 저장 응답이 지연되고 있습니다. 저장 완료 여부를 아직 확인하지 못했습니다.');
    ensureReady487();
    if(currentFirebaseUser.uid!==uid)throw syncError487('로그인 계정이 변경되었습니다.');
    if(dirty487()||isSyncDirty421()||localEditSerial475>savedEditSerial475||saveLoopRunning475||cloudMasterWriting458||cloudWriteInFlight421)
      throw syncError487('아직 서버에 반영되지 않은 변경사항이 있습니다. 현재 자료를 유지합니다.');
    const beforeReadSerial=localEditSerial475;
    const beforeReadRevision=cloudBaseRevision475;
    const data=await serverData487();
    ensureReady487();
    if(currentFirebaseUser.uid!==uid||beforeReadSerial!==localEditSerial475||isSyncDirty421()||saveLoopRunning475||cloudMasterWriting458||cloudWriteInFlight421||dirty487())
      throw syncError487('서버 확인 중 새로운 수정이 발생했습니다. 최신 수정 내용은 아직 저장 확인 전입니다.');
    const revision=cloudRevision475(data);
    if(revision<Math.max(beforeReadRevision,cloudBaseRevision475)||
       (revision===cloudBaseRevision475&&cloudBaseRawHash485&&stateHash421(data.state)!==cloudBaseRawHash485))
      throw syncError487('서버 저장 버전이 일치하지 않아 자동 반영하지 않았습니다.','SYNC_INTEGRITY_483');
    if(!statesEqual411(normalizeState(data.state),normalizeState(state))){
      // A newer server revision may be applied only when there is no local edit.
      if(revision<=cloudBaseRevision475)throw syncError487('서버 자료와 화면 자료가 일치하지 않습니다.','SYNC_CONFLICT_483');
      applyServer475(data,'최신자료 저장 후 서버 확인');
    }else{
      setCloudBase475(data);
      savedEditSerial475=Math.max(savedEditSerial475,localEditSerial475);
      clearSyncDirty421();
    }
    if(dirty487()||isSyncDirty421()||!statesEqual411(normalizeState(data.state),normalizeState(state)))
      throw syncError487('Firebase와 현재 화면을 동일한 최신 상태로 확인하지 못했습니다.');
    try{if(typeof importSharedActivity462==='function')importSharedActivity462(data,false);}catch(error){console.warn('서버 활동 표시 갱신 실패',error);}
    const serverTime=typeof cloudDataTime461==='function'?cloudDataTime461(data):0;
    const activity=typeof readLocalActivity461==='function'?readLocalActivity461():null;
    // 서버와 동일한 상태가 실제 확인됐을 때만 상단 반영 표시를 최신화합니다.
    const cloudSeenTime=Math.max(serverTime||0,Number(activity?.at||0));
    if(typeof writeCloudSeen461==='function'&&cloudSeenTime)writeCloudSeen461(cloudSeenTime,currentFirebaseUser);
    setCloudStatus('online','클라우드 저장 완료',currentFirebaseUser.email||'');
    return true;
  }
  saveLatestData412=async function(){
    if(inProgress487)return false;
    inProgress487=true;
    const button=document.getElementById('saveLatestButton412');
    const defaultText='최신자료 저장';
    if(button){button.disabled=true;button.textContent='저장 확인 중…';}
    try{
      await once487();
      if(button)button.textContent='반영 확인 완료';
      return true;
    }catch(error){
      console.error('47.94 최신자료 저장 확인 실패',error);
      if(button)button.textContent='확인 실패';
      setCloudStatus('','클라우드 반영 확인 실패',error?.message||'Firebase 서버 저장 확인이 필요합니다.');
      alert('Firebase 최신자료 저장을 확인하지 못했습니다.\n'+(error?.message||'네트워크 연결을 확인해주세요.')+'\n현재 화면을 닫거나 새로고침하기 전에 데이터를 백업해주세요.');
      return false;
    }finally{
      inProgress487=false;
      setTimeout(()=>{if(button){button.disabled=false;button.textContent=defaultText;}},1400);
    }
  };
  // 과거 버튼 래퍼가 동작해도 수동 확정은 반드시 검증된 저장 경로를 사용합니다.
})();
;

/* ---- [199] v4788-gift-cloud-activity-recovery ---- */
(function(){
  'use strict';
  if(typeof importSharedActivity462!=='function')return;
  const beforeImport488=importSharedActivity462;
  importSharedActivity462=function(data,shouldRender=true){
    const original=beforeImport488(data,false);
    let recovered=false;
    try{
      // 기기 데이터는 절대 보지 않습니다. 서버 응답의 실제 상품권 목록만 확인합니다.
      const gifts=Array.isArray(data?.state?.giftCards)?data.state.giftCards:[];
      const newest=gifts.map(gift=>({
        row:gift,
        at:Date.parse(gift?.updatedAt488||gift?.createdAt||'')||0,
        action:gift?.updatedAt488?'수정':'등록'
      })).filter(item=>item.row?.id&&item.at>0&&item.at<Date.now()+86400000)
        .sort((a,b)=>b.at-a.at)[0];
      const serverActivityAt=Math.max(Number(data?.lastUserActivity473?.at||0),Number(data?.lastActivity462?.at||0));
      if(newest&&newest.at>serverActivityAt){
        const current=typeof readLocalActivity461==='function'?readLocalActivity461():null;
        if(!current||newest.at>Number(current.at||0)){
          const name=String(newest.row.name||'상품권');
          const amount=Number(newest.row.lastEditedBalance4809??newest.row.openingBalance??0);
          const formatted=typeof won==='function'?won(amount):amount.toLocaleString('ko-KR')+'원';
          writeLocalActivity461({at:newest.at,label:`상품권 ${newest.action} · ${name} · ${formatted}`,source:'cloud-content-473'});
          recovered=true;
        }
      }
    }catch(error){console.warn('47.94 서버 상품권 최근 기록 확인 실패',error);}
    if(shouldRender&&typeof renderCloudSyncStatus461==='function'){
      try{renderCloudSyncStatus461('online','Firebase 최근 기록 확인',currentFirebaseUser?.email||'');}catch(_){}
    }
    return original||recovered;
  };
})();
;

/* ---- [200] v4789-recurring-savings-form ---- */
(function(){
  'use strict';
  const form=document.getElementById('recurringForm');
  const typeEl=document.getElementById('recurringType');
  const src=document.getElementById('recurringAccount');
  const dst=document.getElementById('recurringTargetAccount');
  const major=document.getElementById('recurringMajor');
  const sub=document.getElementById('recurringSub');
  const majorWrap=document.getElementById('recurringMajorWrap4789');
  const subWrap=document.getElementById('recurringSubWrap4789');
  const targetWrap=document.getElementById('recurringTargetAccountWrap');
  if(!form||!typeEl||!src||!dst||!major||!sub||!majorWrap||!subWrap||!targetWrap)return;

  // 고정저축은 소비가 아닌 저축/통장간 이동: 분류값은 기본 고정저축으로 별도 저장됩니다.
  // 다만 고정수입·고정지출에서는 기존 분류 입력이 계속 필수입니다.
  const note=document.createElement('div');
  note.id='recurringSavingsAccountsHint4789';
  note.className='hint';
  note.style.marginTop='6px';
  note.style.gridColumn='1/-1';
  targetWrap.appendChild(note);
  const sourceWrap=document.getElementById('recurringAccountWrap');
  const srcNote=document.createElement('div');
  srcNote.id='recurringSavingsSourceHint4789';
  srcNote.className='hint';
  srcNote.textContent='같은 통장에 저축해둘 경우 입금통장도 이 통장을 선택하세요.';
  if(sourceWrap)sourceWrap.appendChild(srcNote);

  let lastSource4790=src.value;
  function isSavings(){return typeEl.value==='savings'}
  function updateHint(){
    if(!isSavings()){note.style.display='none';srcNote.style.display='none';return;}
    srcNote.style.display='';
    note.style.display='';
    const a=src.value,b=dst.value;
    if(a&&b&&a===b){
      note.style.color='';
      note.textContent='같은 통장 안에서 저축금액만 따로 기록합니다. 실제 잔액은 변하지 않고, 고정저축 예정·완료 내역에 반영됩니다.';
    }else{
      note.style.color='';
      note.textContent='서로 다른 통장을 선택한 경우에만 저축 완료 시 출금통장에서 빠지고 입금통장에 들어옵니다. 소비·소득에는 포함되지 않아요.';
    }
  }
  function refresh(){
    const saving=isSavings();
    majorWrap.style.display=saving?'none':'';
    subWrap.style.display=saving?'none':'';
    major.required=!saving;
    sub.required=!saving;
    dst.required=saving;
    updateHint();
  }
  const original=updateRecurringPaymentUI;
  updateRecurringPaymentUI=function(){
    const result=original.apply(this,arguments);
    refresh();
    return result;
  };
  const oldOpen=openRecurringModal;
  openRecurringModal=function(type='income'){
    const ret=oldOpen.apply(this,arguments);
    // 신규 고정저축은 현재 선택된 한 통장 안에 적립해둘 수 있게 동일 통장 기본값.
    // 이미 저장한 항목의 수정 시에는 입금통장 값을 건드리지 않습니다.
    if(type==='savings'&&!document.getElementById('recurringId').value&&src.value){
      dst.value=src.value;
    }
    refresh();
    lastSource4790=src.value;
    return ret;
  };
  const oldEdit=editRecurring;
  editRecurring=function(){const ret=oldEdit.apply(this,arguments);refresh();lastSource4790=src.value;return ret;};
  src.addEventListener('change',()=>{
    if(isSavings()&&!document.getElementById('recurringId').value&&dst.value===lastSource4790)dst.value=src.value;
    lastSource4790=src.value;
    updateHint();
  });
  dst.addEventListener('change',updateHint);
  typeEl.addEventListener('change',refresh);
  refresh();
})();
;

/* ---- [201] v4791-one-time-savings ---- */
(function(){
  'use strict';
  // 저장 형식은 기존 state.cashflows의 ID별 거래로 통일합니다.
  // 출금/입금 통장 ID가 같으므로 실제 잔액은 0원 변동하며, 구버전 데이터도 그대로 보존됩니다.
  const FLAG='oneTimeSavings4791';
  const onlyRecords=()=>Array.isArray(state?.cashflows)?state.cashflows.filter(f=>f?.[FLAG]===true&&f.type==='transfer'):[];
  const n=x=>Math.max(0,Number(x||0));
  function reserved491(accountId){
    if(!accountId)return 0;
    return (state.cashflows||[]).reduce((sum,f)=>{
      if(!f||f.accountId!==accountId||f.targetAccountId!==accountId||(f.date||'')>today())return sum;
      if(f.type!=='transfer')return sum;
      if(f[FLAG]===true||f.recurringSavings===true)return sum+n(f.amount);
      return sum;
    },0);
  }
  window.reservedSavingsForAccount491=reserved491;
  // 기존 가계부의 월별 '저축 완료액' 계산식에 일회성 저축만 추가합니다.
  if(typeof completedSavingsForMonth==='function'){
    const previousCompleted491=completedSavingsForMonth;
    completedSavingsForMonth=function(month){
      const base=Number(previousCompleted491.apply(this,arguments)||0);
      const extra=onlyRecords().filter(f=>(f.date||'').slice(0,7)===month).reduce((sum,f)=>sum+n(f.amount),0);
      return base+extra;
    };
  }
  if(typeof accountCardHtml==='function'){
    const previousAccountCard491=accountCardHtml;
    accountCardHtml=function(account,manage=false){
      const markup=previousAccountCard491.apply(this,arguments);
      // 입출금용 일반통장 및 CMA에 저축금액을 작은 보조문구로 표시합니다.
      if(!['checking','cma'].includes(String(account?.accountType||'checking')))return markup;
      const amount=reserved491(account.id);
      if(!(amount>0))return markup;
      return markup.replace(/(<div class="line-row-value"[^>]*>)([\s\S]*?)(<\/div>)/,
        (_all,open,value,close)=>open+value+`<span class="account-reserved-4791">저축금액 ${won(amount)} <span style="font-weight:400">(잔액에 포함)</span></span>`+close);
    };
  }
  function renderSavings491(){
    const list=document.getElementById('oneTimeSavingsList491');
    if(!list)return;
    const month=document.getElementById('mainMonth')?.value||currentMonth();
    const rows=onlyRecords().filter(f=>String(f.date||'').slice(0,7)===month)
      .sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
    const total=rows.reduce((sum,r)=>sum+n(r.amount),0);
    const sum=document.getElementById('oneTimeSavingsSummary491');
    if(sum)sum.textContent=`${Number(month.slice(5,7))}월 일회성 저축 · ${rows.length}건 · ${won(total)}`;
    list.innerHTML=rows.length?rows.map(f=>`<div class="one-time-row-4791">
      <div class="saving-info-4791"><b>${esc(f.description||'일회성 저축')}</b><span class="saving-date-4791">${esc(f.date||'')} · ${esc(accountById(f.accountId)?.name||'삭제된 통장')}${f.memo?' · '+esc(f.memo):''} · ${f.savingsBudgetExcluded4821===true?'생활비 차감 없음':'생활비 차감'}</span></div>
      <strong>${won(f.amount)}</strong><div class="saving-actions-4791"><button type="button" class="small-btn" onclick='editOneTimeSavings491(${JSON.stringify(f.id)})'>수정</button><button type="button" class="small-btn danger" onclick='deleteOneTimeSavings491(${JSON.stringify(f.id)})'>삭제</button></div>
    </div>`).join(''):'<div class="empty">이 달에 등록한 일회성 저축이 없습니다.</div>';
  };window.renderSavings491=renderSavings491;
  window.renderOneTimeSavings491=renderSavings491;
  if(typeof renderAll==='function'){
    const previousRenderAll491=renderAll;
    renderAll=function(){const result=previousRenderAll491.apply(this,arguments);renderSavings491();return result;};
  }
  window.openOneTimeSavings491=function(id=''){
    if(!(state.accounts||[]).length){alert('저축금액을 구분해 둘 통장을 먼저 등록해주세요.');return;}
    const form=document.getElementById('oneTimeSavingsForm491');form.reset();
    const row=id?onlyRecords().find(f=>f.id===id):null;
    const select=document.getElementById('oneTimeSavingsAccount491');
    select.innerHTML=(state.accounts||[]).map(a=>`<option value="${esc(a.id)}">${esc(a.name)}${a.bank?' · '+esc(a.bank):''}</option>`).join('');
    const month=document.getElementById('mainMonth')?.value||currentMonth();
    const defaultDate=month===currentMonth()?today():`${month}-01`;
    document.getElementById('oneTimeSavingsId491').value=row?.id||'';
    document.getElementById('oneTimeSavingsDate491').value=row?.date||defaultDate;
    select.value=row?.accountId||state.accounts[0].id;
    document.getElementById('oneTimeSavingsName491').value=row?.description||'';
    document.getElementById('oneTimeSavingsAmount491').value=row?Number(row.amount).toLocaleString('ko-KR'):'';
    document.getElementById('oneTimeSavingsMemo491').value=row?.memo||'';
    document.getElementById('oneTimeSavingsBudget4821').checked=row?.savingsBudgetExcluded4821!==true;
    document.getElementById('oneTimeSavingsTitle491').textContent=row?'일회성 저축 수정':'이번 달만 저축';
    openDialog('oneTimeSavingsModal491');
  };
  window.editOneTimeSavings491=(id)=>openOneTimeSavings491(id);
  window.deleteOneTimeSavings491=function(id){
    const row=onlyRecords().find(f=>f.id===id);
    if(!row||!confirm(`'${row.description||'저축'}' ${won(row.amount)} 기록을 삭제할까요?\n통장잔액은 변하지 않습니다.`))return;
    state.cashflows=state.cashflows.filter(f=>f.id!==id);
    saveState();
    renderSavings491();
  };
  document.getElementById('oneTimeSavingsForm491')?.addEventListener('submit',function(e){
    e.preventDefault();if(!this.reportValidity())return;
    const id=document.getElementById('oneTimeSavingsId491').value;
    const date=document.getElementById('oneTimeSavingsDate491').value;
    const accountId=document.getElementById('oneTimeSavingsAccount491').value;
    const description=document.getElementById('oneTimeSavingsName491').value.trim();
    const amount=parseMoney(document.getElementById('oneTimeSavingsAmount491').value);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!accountById(accountId)||!description||!(amount>0)||!Number.isSafeInteger(amount)){
      alert('저축일, 통장, 저축명, 금액을 확인해주세요.');return;
    }
    const old=id?onlyRecords().find(f=>f.id===id):null;
    if(id&&!old){alert('수정할 저축내역이 없습니다. 다시 확인해주세요.');return;}
    const next={...(old||{}),id:id||uid('flow'),type:'transfer',date,accountId,targetAccountId:accountId,
      description,amount,majorCategory:'',subCategory:'',majorCategoryId:'',subCategoryId:'',memo:document.getElementById('oneTimeSavingsMemo491').value.trim(),
      [FLAG]:true,savingsBudgetExcluded4821:!document.getElementById('oneTimeSavingsBudget4821').checked,recurringSavings:false,recurringItemId:'',recurringMonth:'',recurringOverride:false};
    if(old)state.cashflows=state.cashflows.map(f=>f.id===id?next:f);
    else state.cashflows.push(next);
    closeDialog('oneTimeSavingsModal491');
    saveState();
    renderSavings491();
  });
  // 동적 삽입 버튼: 다른 고정저축/통장 기능의 버튼은 바꾸지 않습니다.
  const loansHeading=document.querySelector('#loans > .section .section-head .actions');
  if(loansHeading&&!loansHeading.querySelector('.one-time-add-4791'))loansHeading.insertAdjacentHTML('beforeend','<button class="small-btn one-time-add-4791" type="button" onclick="openOneTimeSavings491()">+ 이번 달 저축</button>');
  const accountsHeading=document.querySelector('#accounts > .section .section-head .actions');
  if(accountsHeading&&!accountsHeading.querySelector('.one-time-add-4791'))accountsHeading.insertAdjacentHTML('afterbegin','<button class="small-btn one-time-add-4791" type="button" onclick="openOneTimeSavings491()">+ 이번 달 저축</button>');
  const section=document.getElementById('fixedSavingsList')?.parentElement;
  if(section&&!document.getElementById('oneTimeSavingsList491'))section.insertAdjacentHTML('beforeend',`<div style="margin-top:16px;border-top:1px solid var(--border,#e5e7eb);padding-top:12px"><div class="row" style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>일회성 저축</b><button class="small-btn" type="button" onclick="openOneTimeSavings491()">+ 이번 달 저축</button></div><div class="one-time-month-heading-4791" id="oneTimeSavingsSummary491"></div><div id="oneTimeSavingsList491"></div></div>`);
  document.getElementById('mainMonth')?.addEventListener('change',()=>renderSavings491());
  try{renderSavings491();}catch(error){console.warn('47.94 일회성 저축 목록 초기화:',error)}
})();
;

/* ---- [202] v4792-projection-saving-audit ---- */
(()=>{
  'use strict';
  // Actual bank balance and earmarked savings are different quantities.
  // Neither monthly nor one-time same-account savings is a bank transfer.
  // Calculations read state only. Firebase and persistence are untouched.
  const FLAG='oneTimeSavings4791';
  const n=x=>Number.isFinite(Number(x))?Math.max(0,Number(x)):0;
  const isHeldSaving=f=>!!f&&f.type==='transfer'&&(f.recurringSavings===true||f[FLAG]===true);
  const activeFor=(r,m)=>r&&r.type==='savings'&&r.active!==false&&(!r.startMonth||r.startMonth<=m)&&(!r.endMonth||r.endMonth>=m);
  const isSkipped=(id,m)=>typeof recurringSavingsSkipped296==='function'?recurringSavingsSkipped296(id,m):false;
  function accountSavingBreakdown4792(accountId,month){
    const m=/^\d{4}-\d{2}$/.test(String(month||''))?String(month):currentMonth();
    const current=currentMonth();
    const cutoff=m+'-99',now=today();
    let saved=0,confirmedLater=0,planned=0;
    const flows=Array.isArray(state.cashflows)?state.cashflows:[];
    for(const f of flows){
      if(!isHeldSaving(f)||f.targetAccountId!==accountId||!f.date||f.date>cutoff)continue;
      if(f.date<=now)saved+=n(f.amount);
      else confirmedLater+=n(f.amount);
    }
    // Monthly plans not yet completed: count only one month once.
    // For previous months, do not treat overdue plans as scheduled savings.
    if(m>=current){
      let cursor=current,guard=0;
      while(cursor<=m&&guard++<121){
        for(const r of (state.recurringItems||[])){
          if(!activeFor(r,cursor)||r.targetAccountId!==accountId||isSkipped(r.id,cursor))continue;
          const already=flows.some(f=>f.recurringSavings===true&&f.recurringItemId===r.id&&
            ((f.recurringMonth||'')===cursor||(f.date||'').slice(0,7)===cursor));
          if(already)continue;
          planned+=n(r.amount);
        }
        if(typeof addMonths==='function')cursor=addMonths(cursor,1);
        else {const [y,mo]=cursor.split('-').map(Number),dt=new Date(y,mo,1);cursor=`${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}`;}
      }
    }
    return {saved,confirmedLater,planned,atMonthEnd:saved+confirmedLater+planned};
  }
  window.accountSavingBreakdown4792=accountSavingBreakdown4792;
  // A self-transfer used only to earmark savings must not create fake
  // '+income / -outgo' rows in upcoming transactions.
  if(typeof pendingAccountItems280==='function'){
    const previousPending4792=pendingAccountItems280;
    pendingAccountItems280=function(accountId,month){
      const rows=previousPending4792.apply(this,arguments)||[];
      const selfIds=new Set((state.cashflows||[]).filter(f=>f[FLAG]===true&&f.type==='transfer'&&f.accountId===f.targetAccountId).map(f=>f.id));
      if(!selfIds.size)return rows;
      return rows.filter(r=>!r?.flowId||!selfIds.has(r.flowId));
    };
    pendingAccountItems279=pendingAccountItems280;
  }
  function actualSavingsRow4792(account,month){
    const values=accountSavingBreakdown4792(account.id,month);
    // The entry below the actual balance shows only already-recorded savings.
    return values.saved>0?`<span class="account-reserved-4792">저축금액 ${won(values.saved)} <span style="font-weight:400">(실제 잔액에 포함)</span></span>`:'';
  }
  function available4792(account,month){
    if(!['checking','cma'].includes(String(account?.accountType||'checking')))return '';
    const s=accountSavingBreakdown4792(account.id,month);
    if(s.atMonthEnd<=0)return '';
    const p=accountProjection279(account.id,month);
    const amount=Number(p.projected||0)-s.atMonthEnd;
    const parts=[];
    if(s.saved>0)parts.push(`이미 구분 ${won(s.saved)}`);
    if(s.confirmedLater+s.planned>0)parts.push(`앞으로 구분 예정 ${won(s.confirmedLater+s.planned)}`);
    return `<div class="account-available-4792">저축 구분액 ${won(s.atMonthEnd)}${parts.length?' · '+parts.join(' / '):''} · <strong>저축 제외 가용 예상 ${signedWon279(amount)}</strong></div>`;
  }
  if(typeof accountCardHtml==='function'){
    const beforeAccountCard4792=accountCardHtml;
    accountCardHtml=function(account,manage=false){
      let markup=beforeAccountCard4792.apply(this,arguments);
      if(!['checking','cma'].includes(String(account?.accountType||'checking')))return markup;
      // Replace the 47.91 tag, which excluded savings received from OTHER accounts.
      markup=markup.replace(/<span class="account-reserved-4791">[\s\S]*?<\/span><\/span>/g,'');
      const month=document.getElementById('mainMonth')?.value||currentMonth();
      const small=actualSavingsRow4792(account,month);
      if(small)markup=markup.replace(/(<div class="line-row-value"[^>]*>)([\s\S]*?)(<\/div>)/,
        (_whole,begin,content,end)=>begin+content+small+end);
      const available=available4792(account,month);
      if(available)markup=markup.replace(/(<div class="line-row-meta"[^>]*>[\s\S]*?<\/div>)/, '$1'+available);
      return markup;
    };
  }
  if(typeof openAccountBalanceProjection279==='function'){
    const beforeOpenProjection4792=openAccountBalanceProjection279;
    openAccountBalanceProjection279=function(accountId,month=''){
      const result=beforeOpenProjection4792.apply(this,arguments);
      const account=accountById(accountId);
      if(!account)return result;
      const m=month||document.getElementById('mainMonth')?.value||currentMonth();
      const s=accountSavingBreakdown4792(accountId,m);
      const summary=document.getElementById('monthlyDetailSummary');
      if(!summary)return result;
      summary.querySelector('.savings-projection-explain-4792')?.remove();
      const p=accountProjection279(accountId,m);
      const related=p.pending.filter(r=>r.type==='savingsOut'||r.type==='savingsIn'||r.recurringSavings===true);
      const transferOut=related.filter(r=>Number(r.amount)<0).reduce((total,r)=>total+n(-r.amount),0);
      const transferIn=related.filter(r=>Number(r.amount)>0).reduce((total,r)=>total+n(r.amount),0);
      if(s.atMonthEnd>0||related.length){
        summary.insertAdjacentHTML('beforeend',`<div class="savings-projection-explain-4792">`+
          `<b>잔액 계산 확인</b> · 카드값과 실제 입출금이 반영된 예상잔액 <b>${signedWon279(p.projected)}</b>`+
          `${transferOut||transferIn?` · 예정 고정저축 실제 이체: 출금 ${won(transferOut)}, 입금 ${won(transferIn)}`:''}`+
          `${s.atMonthEnd>0?`<div>저축으로 구분한 금액 ${won(s.atMonthEnd)} (이미 구분 ${won(s.saved)} + 추가 예정 ${won(s.confirmedLater+s.planned)}) · <b>저축 제외 가용 예상 ${signedWon279(Number(p.projected||0)-s.atMonthEnd)}</b></div>`:''}`+
          `<div>같은 통장 안의 저축은 실제 입출금이 아니므로 위 예상잔액을 줄이지 않습니다.</div></div>`);
      }
      return result;
    };
  }
})();
;

/* ---- [203] v4793-virtual-autofunding-forecast-script ---- */
(()=>{
  'use strict';
  // 47.76's later timeline implementation accidentally replaced the earlier
  // 47.46 multi-account conditional funding projection. Restore the projection
  // ONLY when an explicit valid source/target mapping is configured.
  // No mutations of state, cashflows, Firebase or persisted transactions.
  const timelineBefore4793=accountTimeline280;
  function hasFundingSource4793(){
    const accounts=new Set((state.accounts||[]).map(a=>a.id));
    const matches=(target,source)=>Boolean(target&&source&&target!==source&&accounts.has(target)&&accounts.has(source));
    return Object.entries(state.autoFundingDefaultSources4746||{}).some(([target,source])=>matches(target,source))||
      Object.entries(state.autoFundingSources4734||{}).some(([monthAndTarget,source])=>matches(String(monthAndTarget).split('|').slice(1).join('|'),source));
  }
  function month4793(m){return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(m||''))?String(m):document.getElementById('mainMonth')?.value||currentMonth()}
  accountTimeline280=function(accountId,month){
    const m=month4793(month);
    if(m<currentMonth()||!hasFundingSource4793()||typeof window.ledgerAutoFundingPreview4793!=='function')return timelineBefore4793.apply(this,arguments);
    const account=accountById(accountId);
    if(!account)return timelineBefore4793.apply(this,arguments);
    let simulation;
    try{simulation=window.ledgerAutoFundingPreview4793(m)}catch(error){console.warn('47.94 자동보충 예상 계산 실패: 원래 계산식 사용',error);return timelineBefore4793.apply(this,arguments)}
    if(!simulation||!simulation.balances?.has(accountId))return timelineBefore4793.apply(this,arguments);
    const pending=(simulation.allItems.get(accountId)||[]).slice();
    const days=(simulation.allDays.get(accountId)||[]).slice();
    const current=Number(accountBalance(accountId)||0);
    const projected=Number(simulation.balances.get(accountId)||0);
    const minBalance=days.reduce((min,day)=>Math.min(min,Number(day.balance||0)),current);
    return {
      account,current,pending,days,projected,minBalance,
      firstShortage:days.find(d=>d.shortage>0)||null,
      firstTopupNeed:days.find(d=>Number(d.topupNeed||0)>0)||null,
      futureRange4746:true,rangeStart4746:currentMonth(),rangeEnd4746:m,
      autoFundingProjection4793:true
    };
  };
  // accountProjection279 uses accountTimeline280 and therefore picks up the
  // source (-) and destination (+) on the same date without double counting.
  // Virtual rows are read-only forecast records, not actual saved transfers.
  const pendingRowBefore4793=pendingRowHtml280;
  pendingRowHtml280=function(row,accountId,month){
    if(row?.kind==='autoFundingVirtual4746'){
      const source=row.sourceAccountId?accountById(row.sourceAccountId)?.name:'';
      const dest=row.targetAccountId?accountById(row.targetAccountId)?.name:'';
      return `<div class="two-line-row pending-topup-280"><div class="row-top"><span><span class="badge transfer">예상 자동보충</span> ${esc(row.title||'잔액 보충')}</span><span class="${Number(row.amount||0)<0?'negative':'positive'}">${signedWon279(row.amount)}</span></div><div class="row-sub"><span>${esc(row.date||'')} · ${esc(row.label||'자동보충')} ${dest?'· 받는 통장 '+esc(dest):''}${source?'· 보내는 통장 '+esc(source):''}</span><span>예상 잔액 계산만 반영 · 실제 이체 아님</span></div></div>`;
    }
    return pendingRowBefore4793.apply(this,arguments);
  };
  function fundingNet4793(accountId,month){
    const p=accountProjection279(accountId,month);
    let incoming=0,outgoing=0,count=0;
    for(const row of p.pending||[]){
      if(row.kind!=='autoFundingVirtual4746')continue;
      count++;
      if(Number(row.amount||0)>0)incoming+=Number(row.amount||0);
      else outgoing+=Math.abs(Number(row.amount||0));
    }
    return {incoming,outgoing,count};
  }
  const accountCardBefore4793=accountCardHtml;
  accountCardHtml=function(account,manage=false){
    let html=accountCardBefore4793.apply(this,arguments);
    const m=document.getElementById('mainMonth')?.value||currentMonth();
    const rows=fundingNet4793(account.id,m);
    if(!rows.count)return html;
    const parts=[];
    if(rows.incoming)parts.push(`입금 +${won(rows.incoming)}`);
    if(rows.outgoing)parts.push(`출금 -${won(rows.outgoing)}`);
    const note=`<div class="account-auto-forecast-4793">자동보충 예상 ${parts.join(' · ')} <strong>(반영 후 잔액에 포함)</strong></div>`;
    return html.replace(/(<div class="line-row-meta"[^>]*>[\s\S]*?<\/div>)/, '$1'+note);
  };
  const accountDetailBefore4793=openAccountBalanceProjection279;
  openAccountBalanceProjection279=function(accountId,month=''){
    const result=accountDetailBefore4793.apply(this,arguments);
    const m=month||document.getElementById('mainMonth')?.value||currentMonth();
    const sums=fundingNet4793(accountId,m);
    if(sums.count){
      const el=document.getElementById('monthlyDetailSummary');
      if(el){
        const inOut=`예상 입금 +${won(sums.incoming)} / 예상 출금 -${won(sums.outgoing)}`;
        el.insertAdjacentHTML('beforeend',`<div class="account-auto-projection-note-4793">자동보충 예상 ${inOut} · 반영 후 잔액에 포함. 실제 통장잔액·Firebase 거래에는 미반영되며, 이체 완료 전까지는 예상치입니다.</div>`);
      }
    }
    return result;
  };
})();
;

/* ---- [204] v4794-onetime-budget-allocation ---- */
(()=>{
  'use strict';
  // 47.91 created one-time savings as a self-transfer and added it to the
  // completed savings total, but omitted it from the monthly budget deduction.
  // Fixed savings are already included by plannedSavingsForMonth. Add ONLY
  // one-time entries, once, here, and keep actual bank balances unchanged.
  const FLAG='oneTimeSavings4791';
  const fixedPlannedBefore4794=plannedSavingsForMonth;
  function oneTimeBudgetSaving4794(month){
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(month||'')))return 0;
    const unique=new Set();
    return (Array.isArray(state?.cashflows)?state.cashflows:[]).reduce((sum,f)=>{
      if(!f||f[FLAG]!==true||f.type!=='transfer'||
         String(f.date||'').slice(0,7)!==month||
         f.savingsBudgetExcluded4821===true||
         !f.accountId||f.accountId!==f.targetAccountId||
         !f.id||unique.has(f.id))return sum;
      unique.add(f.id);
      const amount=Number(f.amount||0);
      return sum+(Number.isFinite(amount)&&amount>0?amount:0);
    },0);
  }
  window.oneTimeBudgetSaving4794=oneTimeBudgetSaving4794;
  plannedSavingsForMonth=function(month){
    return Number(fixedPlannedBefore4794.apply(this,arguments)||0)+oneTimeBudgetSaving4794(month);
  };
  // Uses existing render pathways: budgetMetrics27 / monthSummary / rollover,
  // which all read plannedSavingsForMonth dynamically. No writes to Firebase.
  function annotateBudget4794(){
    const m=document.getElementById('mainMonth')?.value||currentMonth();
    const amount=oneTimeBudgetSaving4794(m);
    const note=document.querySelector('#statBudgetSub .budget-balance-note');
    if(note){
      note.querySelector('.onetime-budget-note-4794')?.remove();
      if(amount>0){
        const el=document.createElement('span');
        el.className='onetime-budget-note-4794';
        el.innerHTML=`일회성 저축 <strong>-${won(amount)}</strong> 예산 차감에 포함`;
        note.appendChild(el);
      }
      // This number now includes fixed + one-time; do not mislabel it.
      for(const node of note.childNodes){
        if(node.nodeType===3&&node.textContent.includes('저축 예정'))node.textContent=node.textContent.replace('저축 예정','저축 배정');
      }
    }
  }
  if(typeof renderTop==='function'){
    const previousRenderTop4794=renderTop;
    renderTop=function(){
      const result=previousRenderTop4794.apply(this,arguments);
      annotateBudget4794();
      return result;
    };
  }
})();
;

/* ---- [205] v4795-savings-portfolio-calculation ---- */
(()=>{
  'use strict';
  // 48.10 display-only: savings assets are actual account balances, NOT
  // fixed/one-time saving contributions again. Never persist or mutate state.
  function currentSavingsAssets4795(){
    const accounts=activeAccounts4823();
    const rows=accounts.filter(a=>a && (a.accountType==='deposit'||a.accountType==='savings'))
      .map(a=>({a,balance:Number(accountBalance(a.id)||0)}));
    return {rows,total:rows.reduce((s,r)=>s+Math.max(0,Number.isFinite(r.balance)?r.balance:0),0)};
  }
  function historicalCompletedSavings4795(){
    const seen=new Set();
    return (Array.isArray(state?.cashflows)?state.cashflows:[]).reduce((s,f)=>{
      if(!f || f.type!=='transfer' || (f.recurringSavings!==true && f.oneTimeSavings4791!==true) ||
         !f.id || seen.has(f.id) || !f.date || f.date>today())return s;
      seen.add(f.id);
      const amt=Number(f.amount||0);
      return s+(Number.isFinite(amt)&&amt>0?amt:0);
    },0);
  }
  function update4795(){
    const actual=currentSavingsAssets4795();
    const a=document.getElementById('savingsAssetsTotal4795');
    if(a)a.textContent=won(actual.total);
    const h=document.getElementById('savingsRecordsTotal4795');
    if(h)h.textContent=won(historicalCompletedSavings4795());
    const breakdown=document.getElementById('savingsAssetsBreakdown4795');
    if(breakdown){
      breakdown.innerHTML=actual.rows.length?actual.rows.map(({a,balance})=>
        `<div class="savings-account-line-4795"><span>${esc(a.name)} <small>(${a.accountType==='deposit'?'예금':'적금·저축'})</small></span><b>${balance<0?'-':''}${won(Math.abs(balance))}</b></div>`
      ).join(''):'<div class="savings-account-line-4795">예금·적금 통장으로 등록된 계좌가 없습니다.</div>';
    }
  }
  window.renderSavingsPortfolio4795=update4795;
  if(typeof renderLoans==='function'){
    const before=renderLoans;
    renderLoans=function(...args){const result=before.apply(this,args);update4795();return result;};
  }
  try{update4795();}catch(e){console.warn('저축자산 화면 갱신 오류:',e)}
})();
;

/* ---- [206] v4796-debt-overpayment-integrity ---- */
(()=>{
  'use strict';
  // 48.10: a debt payment is principal only. Extra cash is a separate flow
  // so the monthly budget reflects only the explicitly selected surplus.
  function budgetExtra496(month,exact=''){
    return (state.cashflows||[]).filter(f=>f.debtOverpayment496===true&&f.debtOverpaymentBudget496===true&&f.type==='income'&&String(f.date||'').slice(0,7)===month&&(!exact||String(f.date||'')<=exact))
      .reduce((s,f)=>s+Math.max(0,Number(f.amount||0)),0);
  }
  // Explicit monthly budgets are otherwise fixed numbers. Honour the user's
  // explicit choice to add the surplus to the current month's usable budget.
  if(typeof budgetMetrics27==='function'){
    const before=budgetMetrics27;
    budgetMetrics27=function(month){
      const result=before.apply(this,arguments);
      if(!result?.hasBudget)return result;
      const extra=budgetExtra496(month);
      return {...result,budgetBase:Number(result.budgetBase||0)+extra,remainingBudget:Number(result.remainingBudget||0)+extra};
    };
  }
  if(typeof monthSummary==='function'){
    const before=monthSummary;
    monthSummary=function(month){
      const result=before.apply(this,arguments);
      if(!result?.hasBudget)return result;
      const extra=budgetExtra496(month);
      return {...result,budgetBase:Number(result.budgetBase||0)+extra,remainingBudget:Number(result.remainingBudget||0)+extra};
    };
  }
  if(typeof mainDateMetrics361==='function'){
    const before=mainDateMetrics361;
    mainDateMetrics361=function(){
      const result=before.apply(this,arguments);
      if(!result||!Object.prototype.hasOwnProperty.call(state.monthlyBudgets||{},result.month))return result;
      const extra=budgetExtra496(result.month,result.exact);
      return {...result,budgetBase:Number(result.budgetBase||0)+extra,remainingBudget:Number(result.remainingBudget||0)+extra};
    };
  }
  // If the principal transaction is deleted via ALL, remove its linked surplus.
  if(typeof deleteCashflow==='function'){
    const before=deleteCashflow;
    deleteCashflow=function(id){
      const flow=(state.cashflows||[]).find(f=>f.id===id);
      if(!flow?.debtPaymentId)return before.apply(this,arguments);
      const paymentId=flow.debtPaymentId;
      const result=before.apply(this,arguments);
      if(!(state.cashflows||[]).some(f=>f.id===id)){
        const count=(state.cashflows||[]).length;
        state.cashflows=state.cashflows.filter(f=>f.debtOverpaymentSourcePaymentId496!==paymentId);
        if(state.cashflows.length!==count)saveState();
      }
      return result;
    };
  }
  // Surplus amount/option is tied to its original debt payment. Edit by undoing
  // the receipt and re-entering, rather than silently breaking the link.
  if(typeof editCashflow==='function'){
    const before=editCashflow;
    editCashflow=function(id){
      if((state.cashflows||[]).some(f=>f.id===id&&f.debtOverpayment496)){
        alert('초과 입금은 원래 받을 돈 정산과 연결되어 있습니다. 받음 취소 후 금액과 예산 포함 여부를 다시 입력해주세요.');
        return;
      }
      return before.apply(this,arguments);
    };
  }
})();
;

/* ---- [207] v4798-account-wallet-ui-script ---- */
(function(){
  'use strict';
  // These preferences control display only: no state changes, Firebase writes, or ledger recomputation.
  const folded4798={all:true,cash:true,gift:true};
  function syncWalletFold4798(root){
    if(!root)return;
    const body=root.querySelector('.cash-gift-body-4798');
    const main=root.querySelector('.cash-gift-main-toggle-4798');
    if(body)body.hidden=folded4798.all;
    if(main){
      main.setAttribute('aria-expanded',String(!folded4798.all));
      const icon=main.querySelector('.cash-gift-toggle-icon-4798');
      if(icon)icon.textContent=folded4798.all?'▸':'▾';
    }
    [['cash',0],['gift',1]].forEach(([key,index])=>{
      const item=root.querySelectorAll('.cash-gift-item-4751')[index];
      if(!item)return;
      const details=item.querySelector('.cash-gift-details-4798');
      const toggle=item.querySelector('.cash-gift-item-toggle-4798');
      if(details)details.hidden=folded4798[key];
      if(toggle){
        toggle.setAttribute('aria-expanded',String(!folded4798[key]));
        const icon=toggle.querySelector('.cash-gift-toggle-icon-4798');
        if(icon)icon.textContent=folded4798[key]?'▸':'▾';
      }
    });
    ['.gift-register-inline-4753','.gift-wallet-list-4753'].forEach(selector=>{
      const target=root.querySelector(selector);
      if(target)target.hidden=folded4798.gift;
    });
  }
  function installWalletFold4798(){
    const root=document.getElementById('cashGiftSummary4751');
    if(!root)return;
    if(root.dataset.fold4798){syncWalletFold4798(root);return;}
    root.dataset.fold4798='1';
    const header=root.querySelector('.cash-gift-summary-title-4751');
    if(header){
      const label=header.querySelector('span');
      const btn=document.createElement('button');
      btn.type='button';btn.className='cash-gift-main-toggle-4798';
      btn.innerHTML='<span>현금·상품권</span><span class="cash-gift-toggle-icon-4798" aria-hidden="true">▾</span>';
      btn.setAttribute('aria-label','현금·상품권 접기 또는 펼치기');
      if(label)label.replaceWith(btn);else header.prepend(btn);
      btn.addEventListener('click',()=>{folded4798.all=!folded4798.all;syncWalletFold4798(root)});
      const body=document.createElement('div');body.className='cash-gift-body-4798';
      while(header.nextSibling)body.appendChild(header.nextSibling);
      root.appendChild(body);
    }
    const items=root.querySelectorAll('.cash-gift-item-4751');
    items.forEach((item,index)=>{
      if(index>1)return;
      const key=index===0?'cash':'gift';
      const label=item.querySelector('.cash-gift-label-4751');
      const details=document.createElement('div');details.className='cash-gift-details-4798';
      [...item.children].forEach(child=>{if(child!==label)details.appendChild(child)});
      const toggle=document.createElement('button');toggle.type='button';
      toggle.className='cash-gift-item-toggle-4798';
      const text=label?.textContent?.trim()||(key==='cash'?'현금':'상품권');
      const name=document.createElement('span');name.textContent=text;
      const icon=document.createElement('span');icon.className='cash-gift-toggle-icon-4798';icon.setAttribute('aria-hidden','true');
      toggle.append(name,icon);
      toggle.setAttribute('aria-label',`${text} 접기 또는 펼치기`);
      if(label)label.remove();
      item.prepend(toggle);item.appendChild(details);
      toggle.addEventListener('click',()=>{folded4798[key]=!folded4798[key];syncWalletFold4798(root)});
    });
    syncWalletFold4798(root);
  }
  function monthSelected4798(){
    return document.getElementById('mainMonth')?.value||
      (typeof currentMonth==='function'?currentMonth():'');
  }
  function moveAccountMonth4798(delta){
    if(typeof changeMainMonth274==='function')return changeMainMonth274(delta);
    const main=document.getElementById('mainMonth');
    if(!main||typeof addMonths!=='function')return;
    main.value=addMonths(monthSelected4798(),delta);
    main.dispatchEvent(new Event('change',{bubbles:true}));
  }
  function selectAccountMonth4798(month){
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month||''))return;
    const main=document.getElementById('mainMonth');
    if(!main||main.value===month)return;
    main.value=month;
    main.dispatchEvent(new Event('change',{bubbles:true}));
  }
  function ensureAccountMonthNav4798(){
    const body=document.querySelector('#accounts [data-collapse-title320="통장목록"] .collapse-body-320');
    if(!body)return;
    let nav=document.getElementById('accountMonthNav4798');
    if(!nav){
      nav=document.createElement('div');nav.id='accountMonthNav4798';
      nav.className='account-month-nav-4798';nav.setAttribute('aria-label','통장목록 조회 월 이동');
      const prev=document.createElement('button');prev.type='button';
      prev.className='account-month-btn-4798';prev.textContent='‹';
      prev.setAttribute('aria-label','이전 달');prev.title='이전 달';
      prev.addEventListener('click',()=>moveAccountMonth4798(-1));
      const picker=document.createElement('input');picker.type='month';
      picker.className='account-month-picker-4798';picker.id='accountMonthPicker4798';
      picker.setAttribute('aria-label','통장목록 조회 월 선택');
      picker.title='조회할 월을 선택하세요';
      picker.addEventListener('change',()=>selectAccountMonth4798(picker.value));
      const next=document.createElement('button');next.type='button';
      next.className='account-month-btn-4798';next.textContent='›';
      next.setAttribute('aria-label','다음 달');next.title='다음 달';
      next.addEventListener('click',()=>moveAccountMonth4798(1));
      nav.append(prev,picker,next);
      const quick=body.querySelector('#accountTopQuickBar379');
      const cards=body.querySelector('#accountCards');
      if(quick)quick.insertAdjacentElement('afterend',nav);
      else if(cards)cards.insertAdjacentElement('beforebegin',nav);
      else body.prepend(nav);
    }
    const picker=document.getElementById('accountMonthPicker4798');
    if(picker&&document.activeElement!==picker)picker.value=monthSelected4798();
  }
  function refresh4798(){
    try{ensureAccountMonthNav4798()}catch(e){console.warn('48.10 통장목록 월 이동 오류',e)}
    try{installWalletFold4798()}catch(e){console.warn('48.10 현금·상품권 접기 오류',e)}
  }
  if(typeof renderAccounts==='function'){
    const original=renderAccounts;
    renderAccounts=function(...args){
      const result=original.apply(this,args);
      refresh4798();
      return result;
    };
  }
  refresh4798();
  window.addEventListener('load',()=>setTimeout(refresh4798,0));
})();
;

/* ---- [208] v4802-statement-item-check-script ---- */
(function(){
  'use strict';
  const FIELD='cardStatementItemChecks4802';
  const plainObject=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
  function normalizeChecks4802(value){
    const result={};
    if(!plainObject(value))return result;
    for(const [group,items] of Object.entries(value)){
      if(!plainObject(items)||!group.includes('|'))continue;
      const clean={};
      for(const [key,signature] of Object.entries(items)){
        if(key&&typeof signature==='string'&&signature.length<=2000)clean[key]=signature;
      }
      if(Object.keys(clean).length)result[group]=clean;
    }
    return result;
  }
  // 클라우드 동기화·JSON 백업/복원에 체크 상태를 함께 보존합니다.
  const normalizePrevious4802=normalizeState;
  normalizeState=function(raw){
    const result=normalizePrevious4802(raw);
    result[FIELD]=normalizeChecks4802(raw?.[FIELD]);
    return result;
  };
  state[FIELD]=normalizeChecks4802(state[FIELD]);
  const groupKey=(cardId,month)=>`${cardId}|${month}`;
  const itemKey=row=>`${String(row?.purchase?.id||'')}|${Number(row?.scheduleIndex||0)}`;
  const rowCardId=row=>String(row?.card?.id||row?.purchase?.cardId||'');
  // 48.45: 대조 체크는 카드사의 "할인 전 원결제금액" 기준으로 비교합니다.
  // 할인 입력/수정 후 화면 row.amount는 할인 후 청구액이지만,
  // 체크 저장 시 row.amount는 원본 스케줄 금액이므로 둘을 그대로 비교하면
  // 화면을 다시 그릴 때 기존 체크가 해제된 것으로 표시되는 오류가 있었습니다.
  // 원거래/청구월 자체가 바뀌면 해당 건만 재확인하게 원본 항목은 계속 비교합니다.
  const signature=row=>{
    const scheduleIndex=Number(row?.scheduleIndex||0);
    const originalSchedule=row?.purchase?.schedules?.[scheduleIndex];
    const baseAmount=Number(originalSchedule?.amount??row?.statementBaseAmount4725??row?.amount??0);
    return JSON.stringify([
      String(row?.purchase?.date||''),String(row?.purchase?.merchant||''),
      baseAmount,Number(row?.purchase?.installmentMonths||1),
      String(row?.billingMonth||''),rowCardId(row)
    ]);
  };
  const isChecked=row=>{
    const group=state[FIELD]?.[groupKey(rowCardId(row),String(row.billingMonth||''))];
    return Boolean(group&&group[itemKey(row)]===signature(row));
  };
  // 48.45: 청구할인 저장 시 해당 거래 1건만 자동 체크. 수동 해제는 기존 체크박스로 가능.
  // 이 함수는 화면 렌더나 개별 Firebase 저장을 실행하지 않고 동일 거래 저장에 포함됩니다.
  window.__statementAutoCheckOnDiscount4812=function(purchaseId,scheduleIndex){
    const purchase=(state.purchases||[]).find(p=>String(p.id||'')===String(purchaseId||''));
    const idx=Number(scheduleIndex);
    const schedule=purchase?.schedules?.[idx];
    if(!purchase||!schedule||!purchase.cardId||!schedule.billingMonth)return false;
    const row={...schedule,purchase,scheduleIndex:idx,card:{id:purchase.cardId}};
    const group=groupKey(String(purchase.cardId),String(schedule.billingMonth));
    if(!plainObject(state[FIELD]))state[FIELD]={};
    if(!plainObject(state[FIELD][group]))state[FIELD][group]={};
    state[FIELD][group][itemKey(row)]=signature(row);
    return true;
  };
  const originalLines4802=paymentPurchaseLines340;
  paymentPurchaseLines340=function(rows){
    return (rows||[]).map(row=>{
      const inner=originalLines4802([row]);
      const cid=rowCardId(row),month=String(row.billingMonth||'');
      if(!row.purchase?.id||!cid||!month)return inner;
      const checked=isChecked(row);
      // Only insert an inline checkbox inside the ORIGINAL action row. Do not wrap the
      // purchase line: wrapping introduced an extra row and broke date grouping.
      const check=`<label class="statement-item-check-4802" title="명세서 확인" aria-label="명세서 확인">
        <input type="checkbox" class="statement-check-input-4802"
          data-card-id4802="${esc(cid)}" data-month4802="${esc(month)}"
          data-purchase-id4802="${esc(String(row.purchase.id))}"
          data-schedule-index4802="${Number(row.scheduleIndex||0)}"
          aria-label="${esc(`${row.purchase.merchant||'사용처'} ${row.purchase.date||''} ${won(row.amount)} 명세서 확인`)}"
          ${checked?'checked':''}></label>`;
      const actionAnchor='<span class="statement-line-actions-4725">';
      return inner.includes(actionAnchor)
        ?inner.replace(actionAnchor,actionAnchor+check)
        :inner;
    }).join('');
  };
  function colorPaidText4802(root){
    if(!root)return;
    const sel='.payment-month-status-340,.payment-card-meta-340';
    root.querySelectorAll(sel).forEach(el=>{
      const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
      const matches=[];let node;
      while((node=walker.nextNode())){
        if(node.nodeValue?.includes('납부 완료')&&!node.parentElement?.classList.contains('paid-status-blue-4802'))matches.push(node);
      }
      matches.forEach(textNode=>{
        const pieces=String(textNode.nodeValue).split('납부 완료');
        if(pieces.length<2)return;
        const frag=document.createDocumentFragment();
        pieces.forEach((piece,i)=>{
          if(i){const span=document.createElement('span');span.className='paid-status-blue-4802';span.textContent='납부 완료';frag.appendChild(span);}
          if(piece)frag.appendChild(document.createTextNode(piece));
        });
        textNode.parentNode?.replaceChild(frag,textNode);
      });
    });
  }
  const originalRenderPayments4802=renderPayments;
  renderPayments=function(){
    const result=originalRenderPayments4802.apply(this,arguments);
    colorPaidText4802(document.getElementById('paymentGroups'));
    // 48.10: 다시 그린 카드값 목록에 날짜 정렬 버튼·순서를 곧바로 되돌려 붙입니다.
    // 80ms 뒤 타이머가 붙기 전까지 월별 정렬 버튼(약 50px)만큼 목록이 잠깐 짧아져 화면이 튀던 현상을 막습니다.
    try{if(typeof installVisibleDateSort42==='function')installVisibleDateSort42();}catch(error){console.warn('48.10 카드값 날짜 정렬 즉시 복원 오류',error)}
    return result;
  };
  // 48.10: 단순 대조 체크에서 가계부 전체 재렌더(saveState)를 호출하지 않습니다.
  // 현재 체크박스는 브라우저가 즉시 갱신하고, 여러 번 연속 체크해도 저장 예약은 1회만 실행합니다.
  let statementSaveTimer4804=null;
  let statementPending4804=false;
  function flushStatementChecks4804(){
    if(statementSaveTimer4804!==null){clearTimeout(statementSaveTimer4804);statementSaveTimer4804=null;}
    if(!statementPending4804)return;
    statementPending4804=false;
    // 체크만 바뀐 저장이 끝난 뒤 돌아오는 전체 재렌더(에코)를 건너뛰도록 표시합니다. (파일 끝 48.10 가드)
    try{window.__statementCheckEchoGuard4810?.arm?.()}catch(_){ }
    // 기존 검증된 Firebase 최신본/충돌검사 경로를 그대로 사용합니다.
    try{scheduleCloudSave();}
    catch(error){
      statementPending4804=true;
      console.error('48.10 명세서 확인 상태 저장 예약 실패',error);
      try{setCloudStatus('','명세서 체크 저장 확인 필요','최신자료 저장 버튼으로 Firebase 반영을 확인해주세요.')}catch(_){}
    }
  }
  function scheduleStatementChecks4804(){
    // 대기시간 중 다른 기기의 변경이 들어와도 이 기기의 최신 체크를 잃지 않도록
    // 로컬 수정 일련번호와 pending 표시를 이벤트 시점에 먼저 갱신합니다.
    try{localEditSerial475+=1;markSyncDirty421();}catch(error){console.warn('48.10 대조 체크 변경 표시 실패',error)}
    statementPending4804=true;
    if(statementSaveTimer4804!==null)clearTimeout(statementSaveTimer4804);
    statementSaveTimer4804=setTimeout(flushStatementChecks4804,220);
  }
  function checkRow4804(cid,month,pid,idx){
    // 과거 방식의 allSchedules() 전체 생성과 find 반복을 피합니다.
    const purchase=(state.purchases||[]).find(p=>String(p.id||'')===pid);
    if(!purchase||String(purchase.cardId||'')!==cid)return null;
    const schedule=(purchase.schedules||[])[idx];
    if(!schedule||String(schedule.billingMonth||'')!==month)return null;
    return {...schedule,scheduleIndex:idx,purchase,card:cardById(cid)};
  }
  const root=document.getElementById('paymentGroups');
  root?.addEventListener('change',event=>{
    const input=event.target?.closest?.('.statement-check-input-4802');
    if(!input)return;
    const cid=input.dataset.cardId4802,month=input.dataset.month4802;
    const pid=input.dataset.purchaseId4802,idx=Number(input.dataset.scheduleIndex4802||0);
    const row=checkRow4804(cid,month,pid,idx);
    if(!row){
      // 등록 이후 원본 거래가 달라진 경우에만 해당 체크를 복구합니다.
      input.checked=!input.checked;
      return;
    }
    const group=groupKey(cid,month),key=itemKey(row);
    if(input.checked){
      if(!state[FIELD][group])state[FIELD][group]={};
      state[FIELD][group][key]=signature(row);
    }else{
      if(state[FIELD][group])delete state[FIELD][group][key];
      if(state[FIELD][group]&&!Object.keys(state[FIELD][group]).length)delete state[FIELD][group];
    }
    scheduleStatementChecks4804();
  });
  root?.addEventListener('click',event=>{
    const button=event.target?.closest?.('[data-statement-reset-card4802]');
    if(!button)return;
    const cid=button.dataset.statementResetCard4802,month=button.dataset.statementResetMonth4802;
    if(!confirm(`${month} 카드명세서 대조 체크를 전부 해제할까요?\n결제내역과 납부처리는 변경되지 않습니다.`))return;
    const group=groupKey(cid,month);
    if(state[FIELD]?.[group])delete state[FIELD][group];
    scheduleStatementChecks4804();
    renderPayments();
  });
  // 최신자료 저장을 바로 눌러도 아직 대기 중인 체크가 빠지지 않도록 먼저 예약합니다.
  const manualSave4804=document.getElementById('saveLatestButton412');
  manualSave4804?.addEventListener('click',flushStatementChecks4804,true);
  // 다른 입력 작업이 전체 saveState()를 실행하면 체크도 함께 저장되므로 중복 예약하지 않습니다.
  const saveBeforeStatement4804=saveState;
  saveState=function(...args){
    if(statementSaveTimer4804!==null){clearTimeout(statementSaveTimer4804);statementSaveTimer4804=null;}
    statementPending4804=false;
    return saveBeforeStatement4804.apply(this,args);
  };
  window.addEventListener('pagehide',()=>{
    if(statementPending4804)flushStatementChecks4804();
  });
  try{renderPayments();}catch(error){console.warn('48.10 카드 명세서 대조 UI 표시 실패',error);}
  window.__statementReconcile4802={isChecked,signature,normalizeChecks:normalizeChecks4802};
})();
;

/* ---- [209] v4805-faster-entry-confirmed-autosave ---- */
(function(){
  'use strict';
  // 거래 저장 중 전체 탭의 렌더링이 끝날 때까지 모달이 닫히지 않던 현상:
  // 실제 상태 변경과 Firebase 저장 예약은 즉시 처리하되,
  // 모달을 닫은 다음 프레임에 화면 전체를 *한 번만* 그립니다.
  // 기존 모든 금액 계산/렌더 함수를 그대로 호출하며 데이터를 생략하지 않습니다.
  let drainQueuedRender4902=null;
  if(typeof saveState==='function' && typeof renderAll==='function'){
    const baseRenderChain4805=window.__gateRenderAll4743||renderAll;
    function performRender4805(...args){
    /* v4747-future-income-autofunding-version-script */ migrateDefaults4747(state);
    /* v4746-future-balance-fixed-transfer-script */ clearProjection4746();
    /* v403-final-fixes-script */ repairInvestmentExpenses403();
    /* v402-monthly-budget-history-script */ ensureBudgetHistoryPanel402();
    /* v401-budget-rollover-script */ ensureBudgetRolloverState401();
    /* v388-investment-expense-balance-script */ ensureInvestmentExpenseState388();
    /* v364-loan-account-history-script */ installPlannedTransferSubmit364();
    /* v361-month-day-script */ installAllMonthDayControls361();
    /* v360-fixed-filter-script */ initializeFixedFilters360();
    /* v355-filter-valuation-account-script */ installInvestmentSubmit355();
    /* v354-cash-investment-link-script */ installCashflowSubmit354();
  installInvestmentSubmit354();
    /* v353-investment-deposit-script */ ensure353State();
  installCashflowSubmit353();
    /* layer4 */ sanitizeState27();
    /* layer3 */ ensure26State();
      const result=baseRenderChain4805.apply(this,args);
    /* layer2 */ ensureV9State();applyTheme();renderFavorites();renderAssetAssistant();const s=document.getElementById('globalSearchInput');if(s&&!s.value)s.value=state.preferences.lastSearch||'';renderGlobalSearch()
    /* layer4 */ renderRecurringMonthSummary27();renderBackupProof27();installMoneyInputs();bindSummaryClicks()
    /* v310-all-tab-rebuild */ refreshAll310();
    /* v312-feature-refinement */ populatePurchaseAccountFilter312();
  syncAllFilters310();

  renderCards();

  renderStatistics();
  renderRecurringCalendar300();
  installInfoToggles312();
  normalizeCollapseButtons312();
    /* v313-interaction-layout-fixes */ renderCategoryManager();
  apply313VisualState();
    /* v320-stability-script */ normalizeStableUi320();
    /* v350-purpose-font-script */ populatePurposeFundFilter350();
  syncAllFilters310();
    /* v353-investment-deposit-script */ syncAllFilters310();
    /* v354-cash-investment-link-script */ populateCashCounterparties354();

  syncAllFilters310();
    /* v360-fixed-filter-script */ initializeFixedFilters360();
  renderPurchases();
  renderPurchaseCalendar();
    /* v361-month-day-script */ installAllMonthDayControls361();
  MONTH_DAY_FIELDS_361.forEach(
    clearMonthDayWhenMonthChanges361
  );
    /* v364-loan-account-history-script */ fillAccountHistoryAccounts364();
  renderAccountHistory364();
  renderLoans();
    /* v365-transfer-reminder-script */ renderTransferReminder365();
    /* v379-mobile-layout-fix-script */ ensureAccountTopQuickBar379();
    /* v386-tab-order-script */ applyTabOrder386();
  installTabOrderSettings386();
    /* v388-investment-expense-balance-script */ ensureInvestmentExpenseUI388();
  updateInvestmentRecoveryBalanceHint388();
    /* v402-monthly-budget-history-script */ renderBudgetHistory402();
    /* v403-final-fixes-script */ forceVersion403();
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
    /* v404-investment-expense-budget-range-script */ forceVersion404();
  ensureInvestmentExpenseSection404();
  renderInvestmentExpenses404();
  ensureBudgetHistoryRange404();

  if(
    document.getElementById('budgetHistoryPanel402')
      ?.classList.contains('active')
  ){
    renderBudgetHistory402();
  }
    /* v405-investment-profit-expense-year-buttons-script */ forceVersion405();
  ensureInvestmentExpenseSection404();
  renderInvestmentExpenses405();
  ensureBudgetHistoryYearButtons405();
    /* v406-investment-expense-treatment-script */ forceVersion406();
  ensureAllInvestmentTreatmentFields406();
  clarifyInvestmentCostUI406();
    /* v408-stack-overflow-fix-script */ forceVersion408();
  ensureBudgetHistoryYearButtons408();
    /* v409-investment-expense-treatment-filter-script */ forceVersion409();
  ensureInvestmentExpenseKindFilter409();
  renderInvestmentExpenses409();
    /* v410-realized-profit-and-recurring-date-script */ forceVersion410();
    /* v411-recurring-history-all-status-cloud-safety-script */ forceVersion411();
  installSyncSafetyBox411();
    /* v412-requested-features-script */ installBudgetDetailClicks412();
  updateBudgetSourceFilterUI412();
    /* v413-corrections-script */ installBudgetOverviewClick413();
  updatePurposeDetailFilter413();
    /* v414-investment-filter-installment-budget-script */ ensurePurchaseBudgetInstallmentField414();
  updateInvestmentDetailFilter414();
    /* v42-safe-final-script */ forceVersion42();
  applyInvestmentDisplay42();
    /* v421-date-sort-complete-script */ forceVersion421();
    scheduleVisibleDateSort42();
    /* v422-account-month-recurring-reminder-script */ renderFixedRecurringReminder422();
    forceVersion422();
    /* v436-planned-income-script */ installPlannedIncome436();
    /* v437-planned-income-budget-preview-script */ renderPlannedIncomeBudgetPreview437();
    /* v448-card-payment-reminder-script */ scheduleCardPaymentReminder448(0);
    /* v467-card-performance-manual-purchase-fix */ try{renderCardPerformance464()}catch(error){console.warn('46.7 카드 실적 렌더 오류',error)}
    /* v4746-future-balance-fixed-transfer-script */ try{renderRecurringTransfers4746()}catch(error){console.warn('47.46 예정 이체 표시 오류',error)}
    /* v4763-cancel-visual-script */ scheduleDecorate4763();
    /* v4734-auto-funding-script */ try{renderAutoFunding4734()}catch(error){console.warn('47.37 자동 이체예정 화면 오류',error)}
    /* v4747-future-income-autofunding-version-script */ queueAutoFundingSync4747();
    /* v4791-one-time-savings */ renderSavings491();
      return result;
    }
    const beforeSave4805=saveState;
    let savingDepth4805=0;
    let queued4805=false;
    let scheduled4805=false;
    let lastArgs4805=[];
    function drain4805(){
      scheduled4805=false;
      if(!queued4805)return;
      queued4805=false;
      const args=lastArgs4805;
      lastArgs4805=[];
      try{performRender4805.apply(window,args)}
      catch(error){console.error('48.10 지연 화면 갱신 오류',error);}
    }
    renderAll=function(...args){
      if(savingDepth4805>0){
        queued4805=true;
        lastArgs4805=args;
        if(!scheduled4805){
          scheduled4805=true;
          // 한 프레임을 먼저 그릴 기회를 주어 입력창 닫힘이 즉시 보이게 합니다.
          if(typeof requestAnimationFrame==='function'){
            requestAnimationFrame(()=>setTimeout(drain4805,0));
          }else setTimeout(drain4805,0);
        }
        return;
      }
      // 다른 화면 조작이 이미 전체 갱신을 명시적으로 요구한 경우 이중 렌더 금지
      queued4805=false;
      return performRender4805.apply(this,args);
    };
    saveState=function(...args){
      savingDepth4805++;
      try{return beforeSave4805.apply(this,args)}
      finally{savingDepth4805--;}
    };
    // 50차: 저장이 끝난 시점에 아직 프레임(rAF)을 받지 못해 미뤄 둔 전체 그리기가 남아 있으면
    // '클라우드 반영 확인 완료'를 표시하기 전에 기존 지연 렌더를 그대로 한 번 실행합니다.
    // (탭이 가려져 rAF가 멈춘 사이 저장이 끝나 '헤더는 완료인데 All 목록은 저장 전 그대로'로 남던 경우를 막습니다.)
    drainQueuedRender4902=function(){
      if(!queued4805)return false;
      try{drain4805();return true}catch(error){console.warn('50차 저장 후 대기 렌더 오류',error);return false}
    };
  }

  // 자동 저장은 기존 47.5/47.84의 서버 revision 검증 + Firestore transaction을 그대로 사용.
  // 저장이 성공했는데 상단 최근 활동시각이 별도로 늦게 찍혀 '반영 확인 전'으로
  // 남는 경우만 서버 쓰기 승인 후에 보정합니다. 확인 전에는 절대 완료를 표시하지 않습니다.
  if(typeof flushCloud475==='function'){
    const priorFlush4805=flushCloud475;
    function confirmed4805(){
      if(!currentFirebaseUser||!firebaseDb||!cloudMasterReady458||!cloudBaseState475)return false;
      if(window.__ledgerSyncStatus484?.().blocked)return false;
      if(saveLoopRunning475||cloudMasterWriting458||cloudWriteInFlight421)return false;
      if(localEditSerial475>savedEditSerial475||isSyncDirty421())return false;
      try{return statesEqual411(normalizeState(state),normalizeState(cloudBaseState475));}
      catch(error){console.warn('48.10 자동저장 상태 확인 오류',error);return false;}
    }
    function stampConfirmed4805(){
      if(!confirmed4805())return false;
      const activity=typeof readLocalActivity461==='function'?readLocalActivity461():null;
      const recentAt=Number(activity?.at||0);
      // Firestore transaction Promise가 성공 반환된 *이후*의 시각만 기록합니다.
      const now=Date.now();
      if(typeof writeCloudSeen461==='function'){
        writeCloudSeen461(Math.max(now,recentAt),currentFirebaseUser);
      }
      setCloudStatus('online','클라우드 저장 완료',currentFirebaseUser.email||'');
      return true;
    }
    flushCloud475=async function(...args){
      const result=await priorFlush4805.apply(this,args);
      try{if(typeof drainQueuedRender4902==='function')drainQueuedRender4902()}catch(error){console.warn('50차 저장 후 대기 렌더 오류',error)}
      stampConfirmed4805();
      return result;
    };
    window.__ledgerAutoConfirm4805={isConfirmed:confirmed4805,stamp:stampConfirmed4805};
  }
})();
;

/* ---- [210] v4806-card-payment-change-script ---- */
function cardNextDay4806(iso){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(iso||''))return '';
  const date=new Date(`${iso}T00:00:00Z`);
  if(!Number.isFinite(date.getTime()))return '';
  date.setUTCDate(date.getUTCDate()+1);
  return date.toISOString().slice(0,10);
}
function cardSnapshot4806(card){
  const keys=['paymentDay','cycleStartRelation','cycleStartDay','cycleEndRelation','cycleEndDay'];
  return Object.fromEntries(keys.map(key=>[key,Number(card?.[key]??((key==='cycleStartRelation'||key==='cycleEndRelation')?-1:1))]));
}
function cardTransitionDraft4806(previous,newCard){
  const firstDueDate=document.getElementById('cardFirstDue4806').value;
  const base=previous?.paymentChange4806?.old||cardSnapshot4806(previous||newCard);
  return {
    old:{...base},
    firstDueDate,
    firstBillingMonth:firstDueDate.slice(0,7),
    firstCycleStart:document.getElementById('cardFirstCycleStart4806').value,
    firstCycleEnd:document.getElementById('cardFirstCycleEnd4806').value
  };
}
function cardTransitionValidate4806(previous,newCard,change){
  if(!previous)return '결제일 변경 이력은 기존에 등록된 카드의 수정 화면에서 설정해주세요.';
  if(newCard.cardType!=='credit')return '체크카드는 결제일 변경을 등록할 수 없습니다.';
  if(!/^\d{4}-\d{2}-\d{2}$/.test(change.firstDueDate||''))return '첫 변경 결제일을 입력해주세요.';
  if(![change.firstCycleStart,change.firstCycleEnd].every(s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'')))return '첫 청구 사용기간 시작일·종료일을 모두 입력해주세요.';
  if(change.firstCycleStart>change.firstCycleEnd)return '첫 청구 사용기간 시작일이 종료일보다 늦습니다.';
  const month=change.firstBillingMonth;
  const oldRange=cycleRange(change.old,addMonths(month,-1));
  const newRange=cycleRange({...newCard,paymentChange4806:null},month);
  const following=cycleRange({...newCard,paymentChange4806:null},addMonths(month,1));
  if(change.firstCycleStart<=oldRange.end)return `첫 청구 시작일이 기존 ${addMonths(month,-1)} 청구기간과 겹칩니다. 이전 결제월 종료일은 ${oldRange.end}입니다.`;
  if(change.firstCycleEnd>=following.start)return `첫 청구 종료일이 다음 결제월 사용기간과 겹칩니다. 다음 사용기간 시작일은 ${following.start}입니다.`;
  if(newRange.start>newRange.end)return '변경 후 기본 사용기간 시작·종료 설정을 확인해주세요.';
  const alreadyPaid=(state.purchases||[]).filter(p=>p.cardId===newCard.id).flatMap(p=>p.schedules||[]).filter(s=>s.paid);
  if(alreadyPaid.some(s=>String(s.billingMonth||'')>=month))return '첫 변경월 이후에 이미 납부 처리된 카드값이 있습니다. 해당 납부내역을 확인한 후 변경해주세요. 기존 납부 완료 기록은 자동 수정하지 않습니다.';
  if(alreadyPaid.some(s=>(s.paidDate||'')>=change.firstDueDate))return '첫 변경 결제일 이후에 이미 납부 처리된 기록이 있어요. 날짜를 확인해주세요.';
  return '';
}
function cardPlanUnpaidMoves4806(newCard,previous){
  const moves=[],firstMonth=newCard.paymentChange4806?.firstBillingMonth||'';
  if(!firstMonth)return {moves};
  for(const purchase of state.purchases||[]){
    if(purchase.cardId!==newCard.id||!Array.isArray(purchase.schedules))continue;
    const first=calcBillingMonth(purchase.date,newCard);
    const scheduled=new Map();
    for(const row of purchase.schedules){
      const index=Number(row.scheduleIndex||0),oldMonth=String(row.billingMonth||'');
      const target=addMonths(first,index);
      const pinned=Boolean(row.paid)||oldMonth<firstMonth;
      const resultMonth=pinned?oldMonth:target;
      if(scheduled.has(resultMonth)){
        return {moves:[],error:`${purchase.merchant||'카드 사용'}: 이미 완료된 할부 청구월과 새 예정월이 중복됩니다. 기존 청구내역을 확인해주세요.`};
      }
      scheduled.set(resultMonth,true);
      if(!pinned&&oldMonth!==target)moves.push({schedule:row,month:target,oldMonth,purchase});
    }
  }
  return {moves};
}
(function(){
  const modal=document.getElementById('cardModal'),form=document.getElementById('cardForm');
  const enabled=document.getElementById('cardChangeEnabled4806');
  const fields=document.getElementById('cardChangeFields4806');
  const panel=document.getElementById('cardChangePanel4806');
  const get=id=>document.getElementById(id);
  if(!modal||!form||!enabled||!fields||!panel)return;
  let initialCardId='';
  function updateDefaultFirstPeriod(force=false){
    const card=cardById(initialCardId);if(!card)return;
    const due=get('cardFirstDue4806').value;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(due))return;
    const newCard={...card,...cardDraft(),paymentDay:Number(get('cardPaymentDay').value||card.paymentDay),paymentChange4806:null};
    const month=due.slice(0,7);
    const base=card.paymentChange4806?.old||card;
    const oldEnd=cycleRange(base,addMonths(month,-1)).end;
    const start=cardNextDay4806(oldEnd);
    const end=cycleRange(newCard,month).end;
    if(force||!get('cardFirstCycleStart4806').value)get('cardFirstCycleStart4806').value=start;
    if(force||!get('cardFirstCycleEnd4806').value)get('cardFirstCycleEnd4806').value=end;
  }
  function showPreview(){
    const card=cardById(initialCardId),preview=get('cardChangePreview4806');
    if(!card||!enabled.checked){preview.textContent='';return;}
    const due=get('cardFirstDue4806').value;
    const start=get('cardFirstCycleStart4806').value,end=get('cardFirstCycleEnd4806').value;
    const day=get('cardPaymentDay').value;
    const old=card.paymentChange4806?.old||card;
    const prev=addMonths(due.slice(0,7)||currentMonth(),-1);
    const oldPayment=`${prev}-${String(clampDay(prev,old.paymentDay||1)).padStart(2,'0')}`;
    preview.textContent=`이전 결제: ${oldPayment} (${old.paymentDay}일) · 기존 납부기록 유지\n첫 변경 결제: ${due||'날짜 선택'} (${day}일 기준)\n첫 청구 사용기간: ${start||'?'} ~ ${end||'?'}\n이후 결제일: 매월 ${day||'?'}일`;
    if(!due||!start||!end)return;
    try{
      const draft={...card,...cardDraft(),paymentDay:Number(day),paymentChange4806:cardTransitionDraft4806(card,{...card,...cardDraft(),paymentDay:Number(day)})};
      const result=cardPlanUnpaidMoves4806(draft,card);
      preview.textContent+=result.error?`\n확인 필요: ${result.error}`:`\n미납 예정월 변경 대상: ${result.moves.length}건`;
    }catch(error){console.warn('48.10 변경 미리보기',error)}
  }
  function applyCardPanel(card){
    initialCardId=card?.id||'';
    panel.hidden=!(card&&card.cardType!=='debit');
    enabled.checked=Boolean(card?.paymentChange4806);
    fields.hidden=!enabled.checked;
    get('cardPreviousDay4806').value=card?`${card.paymentChange4806?.old?.paymentDay||card.paymentDay}일`:'';
    get('cardFirstDue4806').value=card?.paymentChange4806?.firstDueDate||'';
    get('cardFirstCycleStart4806').value=card?.paymentChange4806?.firstCycleStart||'';
    get('cardFirstCycleEnd4806').value=card?.paymentChange4806?.firstCycleEnd||'';
    showPreview();
  }
  const beforeOpen=openCardModal;
  openCardModal=function(...args){
    const result=beforeOpen.apply(this,args);
    applyCardPanel(null);
    return result;
  };
  const beforeEdit=editCard;
  editCard=function(id,...args){
    const result=beforeEdit.call(this,id,...args);
    applyCardPanel(cardById(id));
    return result;
  };
  enabled.addEventListener('change',()=>{
    const card=cardById(initialCardId);
    if(!card){enabled.checked=false;fields.hidden=true;return;}
    if(card.paymentChange4806&&!enabled.checked){
      enabled.checked=true;
      alert('이미 적용한 결제일 변경 이력을 삭제하면 과거 청구 기록에 영향을 줄 수 있어요. 이력은 유지해주세요.');
    }
    fields.hidden=!enabled.checked;
    if(enabled.checked&&!card.paymentChange4806){
      // 48.10: Checking this box only opens the form. Never silently change the payment day.
      if(Number(get('cardPaymentDay').value)!==Number(card.paymentDay)){
        updateNewPaymentDay4807(card);
      }else{
        get('cardFirstDue4806').value='';
        get('cardFirstCycleStart4806').value='';
        get('cardFirstCycleEnd4806').value='';
      }
    }
    showPreview();
  });
  function updateNewPaymentDay4807(card){
    if(!card||card.paymentChange4806)return;
    const day=Number(get('cardPaymentDay').value||0);
    if(!Number.isInteger(day)||day<1||day>31){
      get('cardFirstDue4806').value='';
      get('cardFirstCycleStart4806').value='';
      get('cardFirstCycleEnd4806').value='';
      return;
    }
    if(day===Number(card.paymentDay)){
      get('cardFirstDue4806').value='';
      get('cardFirstCycleStart4806').value='';
      get('cardFirstCycleEnd4806').value='';
      return;
    }
    // KB 18th -> 3rd: suggest the published regular billing cycle only after the user chooses 3.
    const name=(card.name||'')+' '+(card.bank||'');
    const cycleStillOld=['cycleStartRelation','cycleStartDay','cycleEndRelation','cycleEndDay']
      .every(key=>Number(get(key).value)===Number(card[key]));
    if(/국민|KB/i.test(name)&&Number(card.paymentDay)===18&&day===3&&cycleStillOld){
      get('cycleStartRelation').value='-2';get('cycleStartDay').value='20';
      get('cycleEndRelation').value='-1';get('cycleEndDay').value='19';
    }
    const firstDue=get('cardFirstDue4806');
    const existingMonth=/^\d{4}-\d{2}-\d{2}$/.test(firstDue.value)?firstDue.value.slice(0,7):addMonths(currentMonth(),1);
    firstDue.value=`${existingMonth}-${String(clampDay(existingMonth,day)).padStart(2,'0')}`;
    updateDefaultFirstPeriod(true);
    try{updateCyclePreview()}catch(_){}
  }
  get('cardFirstDue4806').addEventListener('change',()=>{updateDefaultFirstPeriod(true);showPreview()});
  ['cardFirstCycleStart4806','cardFirstCycleEnd4806'].forEach(id=>get(id).addEventListener('change',showPreview));
  ['cardPaymentDay','cycleStartRelation','cycleStartDay','cycleEndRelation','cycleEndDay'].forEach(id=>get(id).addEventListener('change',()=>{
    if(!enabled.checked)return;
    const card=cardById(initialCardId);
    if(id==='cardPaymentDay'&&card){updateNewPaymentDay4807(card);}
    else{updateDefaultFirstPeriod(false);}
    showPreview();
  }));
  get('cardType').addEventListener('change',()=>{
    panel.hidden=!(initialCardId&&get('cardType').value!=='debit');
    if(get('cardType').value==='debit')enabled.checked=false;
    fields.hidden=!enabled.checked;
  });
})();
;

/* ---- [211] v4810-recurring-monthly-canceled-visible ---- */
(function(){
  'use strict';
  const list=document.getElementById('recurringMonthlyStatus');
  if(!list)return;
  function markRows(){
    for(const row of list.querySelectorAll('.two-line-row')){
      const detail=row.querySelector('.row-sub > span:first-child');
      // Look at STATUS only; button label '이번 달 취소' must never mark a pending row canceled.
      const canceled=Boolean(detail && detail.textContent.includes('이번 달 취소'));
      if(row.classList.contains('recurring-month-skipped-4810')!==canceled){
        row.classList.toggle('recurring-month-skipped-4810',canceled);
      }
    }
  }
  // Covers redraws by all earlier version wrappers without modifying data or saving it.
  const observer=new MutationObserver(markRows);
  observer.observe(list,{childList:true,subtree:true});
  markRows();
  if(typeof window.renderRecurringMonthlyStatus==='function'){
    const prior=window.renderRecurringMonthlyStatus;
    window.renderRecurringMonthlyStatus=function(...args){
      const output=prior.apply(this,args);
      markRows();
      return output;
    };
  }
})();
;

/* ---- [212] v4813-travel-simple-logic ---- */
(()=>{
  'use strict';
  // Additional records are saved with the existing state, never via a second cloud writer.
  function settlements(){
    if(!state.travelSettlements4813||typeof state.travelSettlements4813!=='object'||Array.isArray(state.travelSettlements4813))state.travelSettlements4813={};
    return state.travelSettlements4813;
  }
  function n(value){const v=Number(value);return Number.isFinite(v)?v:0;}
  function fmt(value){return (n(value)<0?'-':'')+won(Math.abs(n(value)));}
  function currentSettlement(fundId){return settlements()[fundId]||null;}
  // Use the already established end-of-file expense calculations, preserving all statement discounts,
  // cancellations, installments and cashflow reimbursement behavior.
  const beforePurposeSpent=typeof purposeSpent282==='function'?purposeSpent282:null;
  function rawSpent(fundId,month){return beforePurposeSpent? n(beforePurposeSpent(fundId,month)):0;}
  function grossThrough(fund,month){
    if(!fund||!month||month<(fund.startMonth||month))return 0;
    let cursor=fund.startMonth||month,total=0,guard=0;
    while(cursor<=month&&guard++<240){total+=rawSpent(fund.id,cursor);cursor=addMonths(cursor,1);}
    return Math.max(0,Math.round(total));
  }
  function ownShare(settlement){return Math.max(0,n(settlement.gross)-n(settlement.support4821)-n(settlement.refund));}
  function receivedSupportThrough4821(fund,month){
    if(!fund)return 0;
    const rows=typeof purposeReceiptRows290==='function'?purposeReceiptRows290(fund.id):[];
    return Math.max(0,rows.reduce((sum,r)=>{
      const rm=typeof purposeReceiptAttributedMonth426==='function'?purposeReceiptAttributedMonth426(r):String(r.date||'').slice(0,7);
      return rm<=month&&rm>=(fund.startMonth||month)?sum+Math.max(0,n(r.amount)):sum;
    },0));
  }
  function reduction(settlement){return settlement.mode==='personal'?n(settlement.gross):n(settlement.refund);}
  function linkedDebt(settlement){return settlement?.debtId?(state.debts||[]).find(d=>d.id===settlement.debtId):null;}
  function debtProcessed(debt){return (debt?.payments||[]).reduce((t,p)=>t+Math.max(0,n(p.amount)),0)+Math.max(0,n(debt?.waivedAmount));}
  function debtStillDue(debt){return debt?Math.max(0,typeof debtRemaining==='function'?n(debtRemaining(debt)):n(debt.amount)-debtProcessed(debt)):0;}
  function existingPurchaseReimbursements(fundId,month){
    return (state.purchases||[]).filter(p=>(p.budgetSource||'personal')===fundId&&(p.date||'').slice(0,7)<=month&&(
      p.reimbursementEnabled||p.reimbursementDebtId||(p.reimbursementDebtIds4723||[]).length||n(p.reimbursementTotalAmount4723)>0
    ));
  }
  function oldPurposeAutoDebts(fundId){return (state.debts||[]).filter(d=>d.autoPurposeReceivable===true&&d.purposeFundId===fundId);}
  function isSettledFund(fundId){return Boolean(currentSettlement(fundId));}
  function closedTravel(fund,month){const rec=fund&&currentSettlement(fund.id);return rec&&String(fund.name||'').includes('여행')&&month>=rec.month?rec:null;}
  window.closedTravel4822=closedTravel;
  // Do not fabricate a second automatic purpose receivable for a fund already managed by a single travel settlement.
  if(typeof purposeReceivableNeed291==='function'){
    const original=purposeReceivableNeed291;
    purposeReceivableNeed291=function(fund,month){if(fund&&isSettledFund(fund.id))return 0;return original.apply(this,arguments);};
  }
  if(typeof purposeReceivableNeed290==='function'){
    const original=purposeReceivableNeed290;
    purposeReceivableNeed290=function(fund,month){if(fund&&isSettledFund(fund.id))return 0;return original.apply(this,arguments);};
  }
  if(typeof purposeSpent282==='function'){
    purposeSpent282=function(fundId,month){
      let amount=rawSpent(fundId,month);
      const rec=currentSettlement(fundId);
      if(rec?.month===month)amount-=reduction(rec);
      return amount;
    };
    purposeSpent=function(fundId,month){return purposeSpent282(fundId,month);};
  }
  // The pre-existing 47.30 ledger uses a closed-over raw-spend function;
  // adjust its displayed balance too, without altering any past transactions.
  if(typeof purposeLedgerBalance291==='function'){
    const original=purposeLedgerBalance291;
    purposeLedgerBalance291=function(fund,month){
      const base=n(original.apply(this,arguments));
      if(!fund)return base;
      const rec=currentSettlement(fund.id);
      if(!rec||month<rec.month)return base;
      if(fund.carryover!=='carry'&&month!==rec.month)return base;
      return base+reduction(rec);
    };
  }
  if(typeof personalMonthExpense==='function'){
    const original=personalMonthExpense;
    personalMonthExpense=function(month){
      const base=n(original.apply(this,arguments));
      return base+Object.entries(settlements()).reduce((sum,[fundId,rec])=>sum+(purposeFundById(fundId)&&rec?.month===month&&rec.mode==='personal'?ownShare(rec):0),0);
    };
  }
  // 48.45: one read-only calculation supplies both the main travel balance and its breakdown.
  // It does not change the budget ledger, credit-card charges, cashflow records or Firebase data.
  function actualPurposeFigures4815(fund,month){
    if(!fund||!month||month<(fund.startMonth||month))return {received:0,spent:0,remaining:0,monthlyReceived:0,monthlySpent:0};
    const carry=fund.carryover==='carry';
    const rows=typeof purposeReceiptRows290==='function'?purposeReceiptRows290(fund.id):[];
    let received=0,monthlyReceived=0;
    rows.forEach(row=>{
      // A late auto-receivable payment belongs to its original purpose month (42.8 rule).
      const receiptMonth=typeof purposeReceiptAttributedMonth426==='function'
        ?purposeReceiptAttributedMonth426(row):String(row.date||'').slice(0,7);
      const amount=n(row.amount);
      if(receiptMonth===month)monthlyReceived+=amount;
      if(receiptMonth<=month&&(carry?receiptMonth>=(fund.startMonth||month):receiptMonth===month))received+=amount;
    });
    // Original recorded spend, unaffected by how a travel settlement distributes the budget.
    const monthlySpent=rawSpent(fund.id,month);
    const spent=carry?grossThrough(fund,month):monthlySpent;
    return {received,spent,remaining:received-spent,monthlyReceived,monthlySpent};
  }
  // 48.45 uses the exact same read-only totals as the upper travel-fund balance.
  window.purposeActualFigures4818=actualPurposeFigures4815;
  if(typeof purposeReceiptHtml290==='function'){
    const original=purposeReceiptHtml290;
    purposeReceiptHtml290=function(fund,month){
      let html=original.apply(this,arguments);
      if(!fund||!month||typeof html!=='string'||html.includes('purpose-excluded-4730'))return html;
      const closed=closedTravel(fund,month);
      if(closed){
        const debt=linkedDebt(closed),due=debtStillDue(debt);
        const action=`<button class="small-btn" type="button" onclick='openTravelSettlement4813(${JSON.stringify(fund.id)},${JSON.stringify(month)})'>여행 정산 수정</button>`;
        const pay=debt&&due>0?`<button class="small-btn primary" type="button" onclick='openDebtPaymentModal(${JSON.stringify(debt.id)})'>입금 처리</button>`:'';
        const field=(label,value,sub='')=>`<div class="travel-closed-field-4822"><span>${label}</span><strong>${fmt(value)}</strong>${sub?`<small>${sub}</small>`:''}</div>`;
        const actual=actualPurposeFigures4815(fund,closed.month);
        const changed=actual.spent!==n(closed.gross)?'<div class="travel-closed-note-4822">정산 이후 사용 내역이 변경되었어요. 여행 정산 수정에서 다시 확인해주세요.</div>':'';
        const missing=closed.refund>0&&!debt;
        return `<div class="purpose-receipt-box-290 travel-closed-4822"><div class="travel-closed-grid-4822">${field('총 여행 지출',closed.gross)}${field('받은 지원금',closed.support4821||0)}${field(esc(closed.person||'일행')+'에게 받을 금액',closed.refund,missing?'연결된 금전거래 확인 필요':due>0?'미입금 '+fmt(due)+' · 금전거래 연동':'입금 처리 완료')}${field('내 부담금',ownShare(closed),closed.mode==='personal'?'생활비 예산 차감':'여행 목적자금 부담')}</div><div class="travel-closed-total-4822"><span>정산 후 여행경비 잔액</span><strong>0원</strong></div>${changed}<div class="travel-settlement-row-4813"><span>정산월 ${esc(closed.month)}${missing?' · 연결된 받을 돈 확인 필요':due>0?' · 남은 받을 돈 '+fmt(due):''}</span><span>${action} ${pay}</span></div></div>`;
      }
      const {remaining:actualRemaining}=actualPurposeFigures4815(fund,month);
      const ledgerLabel=/<span>장부 잔액\s*<strong>[^<]*<\/strong><\/span>/;
      const trip=String(fund.name||'').includes('여행');
      const remainderLabel=trip?'실제 남은 여행경비':'실제 남은 목적자금';
      if(ledgerLabel.test(html))html=html.replace(ledgerLabel,matched=>{
        // Planned-budget ledger is informative, but must not be mistaken for actual received cash.
        const budgetLedger=trip?matched.replace('장부 잔액','예산 기준 잔액'):matched;
        return budgetLedger+`<span class="purpose-gap-4813" title="실제 수령금에서 실제 카드·통장 사용금액을 뺀 잔액입니다. ${fund.carryover==='carry'?'시작월부터 선택월까지 누계':'선택월 기준'}이며 예정 충전액과 여행 정산의 예산 분류 변경은 포함하지 않습니다.">${remainderLabel}(수령 − 사용) <strong>${fmt(actualRemaining)}</strong></span>`;
      });
      // 50차(landmine): 여행 정산은 이름에 '여행'이 든 목적자금 전용입니다.
      // 경조사·아이 교육 같은 일반 목적자금 상세에 '여행 정산' 버튼/문구가 붙지 않게 여기서 멈춥니다.
      if(!trip)return html;
      const rec=currentSettlement(fund.id),debt=linkedDebt(rec);
      const remaining=rec?debtStillDue(debt):0;
      const settlementInfo=rec?`<div class="travel-summary-4813">총 지출 <strong>${fmt(rec.gross)}</strong> · 지원금 <strong>${fmt(rec.support4821||0)}</strong> · 일행에게 받을 금액 <strong>${fmt(rec.refund)}</strong> · 내 부담 <strong>${fmt(ownShare(rec))}</strong> (${rec.mode==='personal'?'생활비 예산 차감':'여행 목적자금 부담'})<br>정산월 ${esc(rec.month)}${rec.refund>0?` · 남은 받을 돈 <strong>${fmt(remaining)}</strong>`:''}</div>`:`<span class="travel-summary-4813">여행 후 한 번에 정산할 수 있어요.</span>`;
      const action=`<button class="small-btn" type="button" onclick='openTravelSettlement4813(${JSON.stringify(fund.id)},${JSON.stringify(month)})'>${rec?'여행 정산 수정':'여행 정산'}</button>`;
      const paid=debt&&remaining>0?`<button class="small-btn primary" type="button" onclick='openDebtPaymentModal(${JSON.stringify(debt.id)})'>입금 처리</button>`:'';
      return html+`<div class="travel-settlement-row-4813">${settlementInfo}<span>${action} ${paid}</span></div>`;
    };
  }
  // The original main fund list uses planned monthly funding, whereas travel funds must
  // show the same actual remaining amount shown inside the expanded receipt details.
  // Only travel-named funds are affected; other purpose-fund budgets remain unchanged.
  if(typeof renderBudget==='function'){
    const beforeTravelBalanceRender4815=renderBudget;
    renderBudget=function(){
      const result=beforeTravelBalanceRender4815.apply(this,arguments);
      const month=document.getElementById('mainMonth')?.value||currentMonth();
      const list=document.getElementById('purposeFundList');
      if(!list)return result;
      const rows=[...list.children].filter(row=>row.classList?.contains('two-line-row'));
      (state.purposeFunds||[]).forEach((fund,index)=>{
        if(!String(fund?.name||'').includes('여행'))return;
        if(typeof isPurposeMonthExcluded4730==='function'&&isPurposeMonthExcluded4730(fund.id,month))return;
        const row=rows.find(node=>node.dataset.purposeFundDetail42===fund.id)||rows[index];
        if(!row)return;
        const amountEl=row.querySelector('.row-top > span:last-child');
        const descriptionEl=row.querySelector('.row-sub > span:first-child');
        const figures=actualPurposeFigures4815(fund,month);
        const closed=closedTravel(fund,month);
        if(closed){
          const badge=row.querySelector('.row-top .badge');
          if(badge){badge.textContent='정산 완료';badge.classList.remove('fixed');badge.classList.add('income');}
          if(amountEl){amountEl.textContent=fmt(0);amountEl.classList.remove('negative');amountEl.title='정산 후 여행경비 잔액';}
          if(descriptionEl)descriptionEl.textContent=`총 지출 ${fmt(closed.gross)} · 지원금 ${fmt(closed.support4821||0)} · 정산월 ${closed.month}`;
          return;
        }
        if(amountEl){
          amountEl.textContent=fmt(figures.remaining);
          amountEl.classList.toggle('negative',figures.remaining<0);
          amountEl.title='실제 받은 여행경비 − 실제 사용금액';
        }
        if(descriptionEl){
          // Keep any connected savings-goal details after the original first line.
          const previous=descriptionEl.innerHTML;
          const extra=previous.includes('<br>')?previous.slice(previous.indexOf('<br>')):'';
          descriptionEl.innerHTML=`${fund.carryover==='carry'?'누적 실제 수령':'이달 실제 수령'} ${fmt(figures.received)} · ${fund.carryover==='carry'?'누적 실제 사용':'이달 실제 사용'} ${fmt(figures.spent)} · ${fund.carryover==='carry'?'잔액 이월':'매월 초기화'}`+extra;
        }
      });
      return result;
    };
  }
  let activeGross=0;
  function preview(){
    const id=document.getElementById('travelFundId4813')?.value||'';
    const fund=purposeFundById(id),month=document.getElementById('travelMonth4813')?.value||currentMonth();
    activeGross=grossThrough(fund,month);
    const requested=Math.max(0,parseMoney(document.getElementById('travelRefund4813')?.value||''));
    const support=Math.max(0,parseMoney(document.getElementById('travelSupport4821')?.value||''));
    const refund=Math.min(activeGross,requested),own=Math.max(0,activeGross-refund-support);
    const mode=document.getElementById('travelMode4813')?.value||'purpose';
    const old=currentSettlement(id);
    const changed=old&&n(old.gross)!==activeGross?' · 거래금액이 지난 정산 이후 변경됐어요. 다시 저장하면 현재 금액으로 반영됩니다.':'';
    const available=receivedSupportThrough4821(fund,month);
    const warning=requested+support>activeGross||support>available
      ?`<div style="color:#bb4141">${support>available?'실제 등록된 수령액 '+fmt(available)+'보다 지원금이 클 수 없어요.':'지원금과 돌려받을 금액의 합계가 총 지출을 초과할 수 없어요.'}</div>`:'';
    document.getElementById('travelPreview4813').innerHTML=`여행경비 카드·통장 지출 <strong>${fmt(activeGross)}</strong><br>이미 수령한 여행 지원금 <strong>${fmt(support)}</strong><br>일행에게 받을 금액 <strong>${fmt(refund)}</strong><br>내 부담액 <strong>${fmt(own)}</strong><br>내 부담액은 <strong>${mode==='personal'?'정산월 생활비 예산에서 차감':'여행 목적자금에서 차감'}</strong>${warning}${changed?`<div class="travel-hint-4813">${changed}</div>`:''}`;
  }
  window.openTravelSettlement4813=function(fundId,month){
    const fund=purposeFundById(fundId);if(!fund)return;
    if(!String(fund.name||'').includes('여행'))return;
    const rec=currentSettlement(fundId);
    document.getElementById('travelFundId4813').value=fundId;
    document.getElementById('travelFundName4813').textContent=`${fund.name} · 결제한 금액을 자동으로 모아 정산합니다.`;
    document.getElementById('travelMonth4813').value=rec?.month||month||currentMonth();
    document.getElementById('travelRefund4813').value=rec?String(n(rec.refund).toLocaleString('ko-KR')):'';
    document.getElementById('travelSupport4821').value=rec?String(n(rec.support4821).toLocaleString('ko-KR')):String(Math.min(grossThrough(fund,month||currentMonth()),receivedSupportThrough4821(fund,month||currentMonth())).toLocaleString('ko-KR'));
    document.getElementById('travelPerson4813').value=rec?.person||'일행';
    document.getElementById('travelMode4813').value=rec?.mode==='personal'?'personal':'purpose';
    document.getElementById('travelRemove4813').hidden=!rec;
    preview();
    if(typeof installMoneyInputs==='function')installMoneyInputs();
    openDialog('travelSettlementModal4813');
  };
  for(const id of ['travelMonth4813','travelRefund4813','travelSupport4821','travelMode4813']){
    document.getElementById(id)?.addEventListener(id==='travelRefund4813'?'input':'change',preview);
  }
  document.getElementById('travelRemove4813')?.addEventListener('click',()=>{
    const id=document.getElementById('travelFundId4813').value;
    const rec=currentSettlement(id),debt=linkedDebt(rec);
    if(!rec)return;
    if(debt&&debtProcessed(debt)>0){alert('이미 정산금을 입금 처리했어요. 입금 기록을 먼저 확인한 뒤 정산을 삭제해주세요.');return;}
    if(!confirm('여행 정산만 삭제할까요? 카드지출과 목적자금 거래는 그대로 유지되고, 연결된 미수령 받을 돈만 정리됩니다.'))return;
    if(debt)state.debts=state.debts.filter(row=>row.id!==debt.id);
    delete settlements()[id];
    closeDialog('travelSettlementModal4813');saveState();
  });
  document.getElementById('travelSettlementForm4813')?.addEventListener('submit',event=>{
    event.preventDefault();event.stopPropagation();
    const fundId=document.getElementById('travelFundId4813').value;
    const fund=purposeFundById(fundId),month=document.getElementById('travelMonth4813').value;
    if(!fund||!String(fund.name||'').includes('여행')||!/^\d{4}-\d{2}$/.test(month)){alert('정산월을 확인해주세요.');return;}
    if(month<(fund.startMonth||month)){alert('목적자금 시작월보다 이전에는 정산할 수 없어요.');return;}
    const gross=grossThrough(fund,month);
    const refund=parseMoney(document.getElementById('travelRefund4813').value||'');
    const support4821=parseMoney(document.getElementById('travelSupport4821').value||'');
    const person=document.getElementById('travelPerson4813').value.trim()||'일행';
    const mode=document.getElementById('travelMode4813').value;
    if(gross<=0){alert('먼저 이 목적자금으로 여행 카드지출을 입력해주세요.');return;}
    if(!Number.isFinite(refund)||refund<0||refund>gross){alert('돌려받을 금액은 0원부터 총 지출액 이하로 입력해주세요.');return;}
    if(!Number.isFinite(support4821)||support4821<0||support4821>receivedSupportThrough4821(fund,month)){alert('여행 지원금은 이미 등록된 실제 수령금 이하로 입력해주세요.');return;}
    if(refund+support4821>gross){alert('지원금과 돌려받을 금액이 총 지출액보다 많아요. 입력금액을 확인해주세요.');return;}
    if(existingPurchaseReimbursements(fundId,month).length){
      alert('이 여행의 카드지출에 이미 개별 ‘받을 돈’이 연결되어 있어요. 중복 정산을 막기 위해 기존 카드별 받을 돈을 먼저 정리한 후 여행 정산을 저장해주세요.');return;
    }
    const previous=currentSettlement(fundId);
    const priorDebt=linkedDebt(previous);
    const alreadyPaid=debtProcessed(priorDebt);
    if(refund<alreadyPaid){alert(`이미 받은 금액 ${fmt(alreadyPaid)}보다 돌려받을 금액을 작게 수정할 수 없어요.`);return;}
    const legacy=oldPurposeAutoDebts(fundId);
    const activeLegacy=legacy.filter(d=>debtProcessed(d)>0);
    if(activeLegacy.length){alert('이 목적자금에 이미 입금 처리한 자동 받을 돈이 있습니다. 중복되지 않도록 해당 기록을 먼저 확인해주세요.');return;}
    if(previous?.debtId&&!priorDebt&&n(previous.refund)>0&&!confirm('기존에 연결된 받을 돈 기록이 보이지 않습니다. 새 정산을 저장하면서 받을 돈을 다시 생성할까요?'))return;
    // Automatic unprocessed purpose-fund debts from earlier versions are duplicate promises.
    const legacyIds=new Set(legacy.map(d=>d.id));
    if(legacyIds.size)state.debts=(state.debts||[]).filter(d=>!legacyIds.has(d.id));
    const debtId=refund>0?(priorDebt?.id||uid('debt')):'';
    if(refund>0){
      const base=priorDebt||{id:debtId,type:'receivable',payments:[],waivedAmount:0,closedReason:'',sourceCashflowId:'',date:`${month}-01`};
      const updated={...base,person,title:`${fund.name} 여행 정산`,amount:refund,originalAmount:Math.max(n(base.originalAmount),refund),memo:'여행경비 목적자금의 일행 정산 · 입금은 받을 돈에서 처리',date:base.date||`${month}-01`};
      state.debts=priorDebt?state.debts.map(d=>d.id===priorDebt.id?updated:d):[...(state.debts||[]),updated];
    }else if(priorDebt&&alreadyPaid===0){
      state.debts=state.debts.filter(d=>d.id!==priorDebt.id);
    }
    settlements()[fundId]={month,gross,refund,support4821,person,mode:mode==='personal'?'personal':'purpose',debtId};
    closeDialog('travelSettlementModal4813');
    saveState();
  });
  try{renderBudget();}catch(error){console.warn('48.45 정산 화면 갱신 실패',error)}
})();
;

/* ---- [213] v4821-account-delete-help ---- */
(()=>{
  const oldDeleteAccount4821=deleteAccount;
  deleteAccount=function(id){
    const account=accountById(id);
    if(!account)return;
    const cards=(state.cards||[]).filter(c=>c.accountId===id);
    const flows=(state.cashflows||[]).filter(f=>f.accountId===id||f.targetAccountId===id);
    const recurring=(state.recurringItems||[]).filter(r=>r.accountId===id||r.targetAccountId===id);
    const schedules=(typeof allSchedules==='function'?allSchedules():[]).filter(s=>s.paidAccountId===id);
    if(!cards.length&&!flows.length&&!recurring.length&&!schedules.length)return oldDeleteAccount4821(id);
    const detail=[];
    if(cards.length)detail.push('연결 카드 '+cards.length+'개: '+cards.slice(0,3).map(c=>c.name).join(', '));
    if(flows.length)detail.push('통장 거래 '+flows.length+'건 (이 통장이 출금/입금 통장으로 연결됨)');
    if(recurring.length)detail.push('고정항목 '+recurring.length+'건: '+recurring.slice(0,3).map(r=>r.description).join(', '));
    if(schedules.length)detail.push('카드대금 납부 '+schedules.length+'건');
    alert('「'+account.name+'」 삭제 전 연결 확인이 필요해요.\n\n'+detail.join('\n')+'\n\n연결된 카드의 결제통장과 고정항목을 다른 통장으로 바꾸고, 기존 통장 거래는 거래 수정에서 확인해 주세요. 거래 기록을 자동 삭제하거나 다른 통장으로 옮기지는 않습니다.');
  };
})();
;

/* ---- [214] v4813-version-final ---- */
(()=>{
  const V='50';
  function setVersion(){
    document.title=`가계부 ${V}차`;
    document.querySelectorAll('.version-pill').forEach(el=>el.textContent=`${V}차`);
    const label=[...document.querySelectorAll('.settings-box')].find(box=>box.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
    if(label){const badge=label.querySelector('.badge');if(badge)badge.textContent=`현재 버전 ${V}차`;const p=label.querySelector('p');if(p)p.innerHTML=`<b>가계부 ${V}차</b>가 적용되어 있습니다. 첫 화면 로딩과 화면 다시 그리기를 빠르게 하는 성능 개선이 적용되어 화면 전체 다시 그리기는 약 8배, 첫 화면은 약 3배 빨라졌습니다. 계산 결과와 저장 방식은 이전과 같습니다.`;}
  }
  setVersion();
  window.addEventListener('pageshow',setVersion);
  [350,1400,3500].forEach(delay=>setTimeout(setVersion,delay));
})();
;

/* ---- [215] v4817-receipt-photo ---- */
(()=>{
  'use strict';
  const K='receiptPhoto4817', DBNAME='household-book-receipt-images-4817', MAX_DATA_LENGTH=290000;
  const CLOUD_COLLECTION='receipts';
  const forms={purchase:document.getElementById('purchaseForm'),cashflow:document.getElementById('cashflowForm')};
  let idbPromise=null, syncBusy=false, warnedPermission=false;
  const byId=id=>document.getElementById(id);
  const uidPhoto=()=>`rcpt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,12)}`;
  const getRows=kind=>kind==='purchase'?(state.purchases||[]):(state.cashflows||[]);
  const getRow=(kind,id)=>getRows(kind).find(row=>row.id===id);
  const isMeta=meta=>Boolean(meta&&typeof meta.id==='string'&&/^rcpt_[a-z0-9_]+$/i.test(meta.id));
  window.photoMetaForSubmit4817=function(kind,old){
    const form=forms[kind];
    const value=form?.__receiptMeta4817;
    return value===undefined?(isMeta(old?.[K])?old[K]:null):(isMeta(value)?value:null);
  };

  function idb(){
    if(!window.indexedDB)return Promise.reject(new Error('이 브라우저는 이미지 보관소를 지원하지 않아요.'));
    if(idbPromise)return idbPromise;
    idbPromise=new Promise((resolve,reject)=>{
      const req=indexedDB.open(DBNAME,1);
      req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains('images'))db.createObjectStore('images',{keyPath:'id'});};
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error||new Error('이미지 보관소를 열지 못했어요.'));
    }).catch(err=>{idbPromise=null;throw err});
    return idbPromise;
  }
  async function dbGet(id){
    const db=await idb();return new Promise((resolve,reject)=>{
      const req=db.transaction('images','readonly').objectStore('images').get(id);
      req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);
    });
  }
  async function dbPut(obj){
    const db=await idb();return new Promise((resolve,reject)=>{
      const tx=db.transaction('images','readwrite');
      tx.objectStore('images').put(obj);
      tx.oncomplete=()=>resolve();
      tx.onabort=()=>reject(tx.error||new Error('영수증 사진 저장이 취소됐어요.'));
      tx.onerror=()=>reject(tx.error||new Error('영수증 사진 저장에 실패했어요.'));
    });
  }
  async function dbAll(){
    const db=await idb();return new Promise((resolve,reject)=>{
      const req=db.transaction('images','readonly').objectStore('images').getAll();
      req.onsuccess=()=>resolve(req.result||[]);req.onerror=()=>reject(req.error);
    });
  }
  function cloudRef(id){
    if(!currentFirebaseUser||!firebaseDb)return null;
    return firebaseDb.collection('users').doc(currentFirebaseUser.uid).collection(CLOUD_COLLECTION).doc(id);
  }
  async function loadImage(meta){
    if(!isMeta(meta))return null;
    try{const local=await dbGet(meta.id);if(local?.dataUrl?.startsWith('data:image/jpeg;base64,')&&(!local.ownerUid||!currentFirebaseUser||local.ownerUid===currentFirebaseUser.uid))return local.dataUrl;}catch(error){console.warn('영수증 로컬 읽기 실패',error);}
    const ref=cloudRef(meta.id);
    if(!ref)return null;
    const snap=await ref.get();if(!snap.exists)return null;
    const data=snap.data()||{},url=data.imageData;
    if(typeof url!=='string'||!url.startsWith('data:image/jpeg;base64,')||url.length>MAX_DATA_LENGTH+120)return null;
    try{await dbPut({id:meta.id,dataUrl:url,name:meta.name||data.name||'',ownerUid:currentFirebaseUser.uid,uploadedUid:currentFirebaseUser.uid});}catch(error){}
    return url;
  }
  function loadFileImage(file){
    return new Promise((resolve,reject)=>{
      const url=URL.createObjectURL(file),img=new Image();
      img.onload=()=>{URL.revokeObjectURL(url);resolve(img)};
      img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('이미지 파일을 열 수 없어요.'))};
      img.src=url;
    });
  }
  async function compress(file){
    if(!/^image\//.test(file.type))throw new Error('사진 파일만 첨부할 수 있어요.');
    if(file.size>30*1024*1024)throw new Error('사진은 30MB 이하로 선택해 주세요.');
    const img=await loadFileImage(file);
    if(!img.naturalWidth||!img.naturalHeight)throw new Error('사진 크기를 확인할 수 없어요.');
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});
    if(!ctx)throw new Error('사진을 처리할 수 없어요.');
    let result='';
    // 길쭉한 영수증은 긴 쪽만 1600px로 줄이면 글씨가 흐려집니다.
    // 가로 폭과 총 픽셀수를 우선 보호하고, 목표 용량을 넘을 때 단계적으로 축소합니다.
    const baseScale=Math.min(1,1600/img.naturalWidth,4500/img.naturalHeight,
      Math.sqrt(4000000/(img.naturalWidth*img.naturalHeight)));
    for(const sizeFactor of [1,0.9,0.8,0.7,0.6,0.5,0.4]){
      const scale=baseScale*sizeFactor;
      canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
      canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
      ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
      for(const quality of [0.82,0.72,0.6,0.48]){
        result=canvas.toDataURL('image/jpeg',quality);
        if(result.startsWith('data:image/jpeg;base64,')&&result.length<=MAX_DATA_LENGTH)return result;
      }
    }
    throw new Error('사진 용량을 줄이지 못했어요. 더 작은 사진으로 다시 선택해 주세요.');
  }
  function setStatus(kind,message){const el=byId(`receiptStatus4817-${kind}`);if(el)el.textContent=message;}
  function setPreview(kind,url){
    const box=byId(`receiptPreview4817-${kind}`),img=byId(`receiptImage4817-${kind}`);
    if(!box||!img)return;
    if(url){img.src=url;box.hidden=false;}
    else {img.removeAttribute('src');box.hidden=true;}
    const remove=byId(`receiptRemove4817-${kind}`);if(remove)remove.hidden=!isMeta(forms[kind]?.__receiptMeta4817);
  }
  function ensureFields(kind){
    const form=forms[kind];if(!form||byId(`receiptFile4817-${kind}`))return;
    const grid=form.querySelector('.form-grid');if(!grid)return;
    const wrap=document.createElement('div');wrap.className='receipt-uploader-4817 full';
    wrap.innerHTML=`<div class="receipt-header-4817"><strong>영수증 사진 (선택)</strong><div class="receipt-actions-4817"><button type="button" class="small-btn" id="receiptChoose4817-${kind}">사진 첨부</button><button type="button" class="small-btn danger" id="receiptRemove4817-${kind}" hidden>첨부 해제</button></div></div><input type="file" id="receiptFile4817-${kind}" accept="image/*" hidden><div class="receipt-hint-4817">사진 1장 · 저장 후 거래 수정창에서 바로 확인 · 선명도를 유지하며 용량 자동 축소</div><div class="receipt-status-4817" id="receiptStatus4817-${kind}">첨부된 사진이 없어요.</div><div class="receipt-preview-4817" id="receiptPreview4817-${kind}" hidden><img id="receiptImage4817-${kind}" alt="첨부된 영수증 사진"></div>`;
    const memo=form.querySelector(kind==='purchase'?'#purchaseMemo':'#cashflowMemo')?.parentElement;
    if(memo)grid.insertBefore(wrap,memo);else grid.appendChild(wrap);
    const input=byId(`receiptFile4817-${kind}`);
    byId(`receiptChoose4817-${kind}`).addEventListener('click',()=>input.click());
    byId(`receiptRemove4817-${kind}`).addEventListener('click',()=>{
      form.__receiptToken4817=(form.__receiptToken4817||0)+1;
      form.__receiptMeta4817=null;form.__receiptPending4817=null;form.__receiptProcessing4817=false;
      input.value='';setPreview(kind,null);setStatus(kind,'저장하면 이 거래에서 영수증 연결이 해제돼요.');
    });
    input.addEventListener('change',async()=>{
      const file=input.files?.[0];if(!file)return;
      const token=form.__receiptToken4817=(form.__receiptToken4817||0)+1;
      form.__receiptProcessing4817=true;setStatus(kind,'사진을 준비하고 있어요…');
      try{
        const dataUrl=await compress(file);if(form.__receiptToken4817!==token)return;
        const meta={id:uidPhoto(),name:String(file.name||'영수증.jpg').slice(0,90),sizeBytes:Math.round((dataUrl.length-23)*0.75)};
        await dbPut({id:meta.id,dataUrl,name:meta.name,ownerUid:currentFirebaseUser?.uid||'',uploadedUid:''});
        if(form.__receiptToken4817!==token)return;
        form.__receiptMeta4817=meta;form.__receiptPending4817=meta;
        setPreview(kind,dataUrl);setStatus(kind,'사진 준비 완료 · 거래를 저장하면 함께 첨부돼요.');
      }catch(error){
        if(form.__receiptToken4817===token){form.__receiptPending4817=null;input.value='';setStatus(kind,error?.message||'사진 첨부에 실패했어요.');alert(error?.message||'영수증 사진을 처리하지 못했어요.');}
      }finally{if(form.__receiptToken4817===token)form.__receiptProcessing4817=false;}
    });
    byId(`receiptImage4817-${kind}`).addEventListener('click',()=>{
      const meta=form.__receiptMeta4817;
      if(isMeta(meta))window.openReceiptViewer4817(meta);
    });
  }
  async function prepareForm(kind,row){
    const form=forms[kind];if(!form)return;
    ensureFields(kind);
    const token=form.__receiptToken4817=(form.__receiptToken4817||0)+1;
    form.__receiptProcessing4817=false;form.__receiptPending4817=null;
    form.__receiptMeta4817=isMeta(row?.[K])?row[K]:null;
    const file=byId(`receiptFile4817-${kind}`);if(file)file.value='';
    setPreview(kind,null);
    const meta=form.__receiptMeta4817;
    if(!isMeta(meta)){setStatus(kind,'첨부된 사진이 없어요.');return;}
    setStatus(kind,'영수증 사진을 불러오고 있어요…');
    try{
      const dataUrl=await loadImage(meta);
      if(form.__receiptToken4817!==token)return;
      if(dataUrl){
        setPreview(kind,dataUrl);
        let syncNote='';
        try{
          const local=await dbGet(meta.id);
          if(form.__receiptToken4817!==token)return;
          syncNote=currentFirebaseUser
            ?(local?.uploadedUid===currentFirebaseUser.uid?' · 사진 클라우드 저장됨':' · 사진 클라우드 동기화 대기')
            :' · 이 기기 저장 (로그인 후 클라우드 동기화)';
        }catch(error){}
        setStatus(kind,'첨부된 영수증 · 사진을 누르면 크게 볼 수 있어요.'+syncNote);
      }
      else setStatus(kind,currentFirebaseUser?'사진을 찾지 못했어요. 다른 기기에서 아직 동기화되지 않았을 수 있어요.':'이 기기에 사진 원본이 없어요. 로그인하면 클라우드 사진을 확인할 수 있어요.');
    }catch(error){if(form.__receiptToken4817===token)setStatus(kind,'사진을 불러올 수 없어요. 클라우드 사진 보관 설정을 확인해 주세요.');}
  }
  async function uploadPhoto(id){
    if(!currentFirebaseUser||!firebaseDb||!navigator.onLine)return false;
    const record=await dbGet(id);if(!record?.dataUrl)return false;
    const uid=currentFirebaseUser.uid;
    if(record.ownerUid&&record.ownerUid!==uid)return false;
    if(record.uploadedUid===uid)return true;
    const ref=cloudRef(id);if(!ref)return false;
    try{
      await ref.set({imageData:record.dataUrl,mime:'image/jpeg',name:String(record.name||'영수증').slice(0,90),sizeBytes:Math.round((record.dataUrl.length-23)*0.75),updatedAt:firebase.firestore.FieldValue.serverTimestamp()});
      record.uploadedUid=uid;record.ownerUid=uid;
      await dbPut(record);
      return true;
    }catch(error){
      console.warn('영수증 Firebase 저장 실패',error);
      if(!warnedPermission&&/permission|denied/i.test(error.code||error.message||'')){
        warnedPermission=true;
        alert('거래와 영수증은 현재 이 기기에 보관됐지만, 영수증 사진의 클라우드 저장은 아직 허용되지 않았어요. ZIP에 포함된 firestore-rules.txt를 Firebase 콘솔의 Firestore Database → 규칙에 적용해야 다른 기기에서도 사진을 볼 수 있어요.');
      }
      return false;
    }
  }
  async function retryUploads(){
    if(syncBusy||!currentFirebaseUser||!firebaseDb||!navigator.onLine)return;
    syncBusy=true;
    try{
      const rows=await dbAll();const usedIds=new Set([...(state.purchases||[]),...(state.cashflows||[])].map(row=>row[K]?.id).filter(Boolean));
      for(const row of rows){
        if(!usedIds.has(row.id)||row.uploadedUid===currentFirebaseUser.uid||(row.ownerUid&&row.ownerUid!==currentFirebaseUser.uid))continue;
        await uploadPhoto(row.id);
      }
    }catch(error){console.warn('영수증 사진 동기화 확인 오류',error);}finally{syncBusy=false;}
  }
  function ensureViewer(){
    if(byId('receiptViewer4817'))return;
    const dialog=document.createElement('dialog');dialog.id='receiptViewer4817';
    dialog.innerHTML='<div class="modal"><div class="modal-head"><h2>영수증 사진</h2><button type="button" class="icon-btn" id="receiptViewerClose4817" aria-label="닫기">×</button></div><div id="receiptViewerStatus4817" class="hint">영수증을 불러오고 있어요…</div><div class="receipt-large-wrap-4817"><img id="receiptViewerImage4817" class="receipt-view-image-4817" alt="거래에 첨부된 영수증" hidden></div></div>';
    document.body.appendChild(dialog);
    byId('receiptViewerClose4817').addEventListener('click',()=>closeDialog('receiptViewer4817'));
  }
  let viewToken=0;
  window.openReceiptViewer4817=async function(meta){
    if(!isMeta(meta))return;
    ensureViewer();const token=++viewToken;
    const img=byId('receiptViewerImage4817'),status=byId('receiptViewerStatus4817');
    img.hidden=true;img.removeAttribute('src');status.textContent='영수증 사진을 불러오고 있어요…';
    openDialog('receiptViewer4817');
    try{
      const url=await loadImage(meta);if(token!==viewToken)return;
      if(!url){status.textContent='이 기기에 사진이 없어요. 클라우드 연결 또는 영수증 보안 규칙을 확인해 주세요.';return;}
      img.src=url;img.hidden=false;status.textContent=meta.name||'첨부된 영수증';
    }catch(error){if(token===viewToken)status.textContent='사진을 불러오지 못했어요. 네트워크 및 Firebase 보안 규칙을 확인해 주세요.';}
  };
  function addViewerButtons(root){
    if(!root)return;
    root.querySelectorAll('button[onclick*="editPurchase("],button[onclick*="editCashflow("]').forEach(btn=>{
      if(btn.dataset.receiptScanned4817)return;
      btn.dataset.receiptScanned4817='1';
      const code=btn.getAttribute('onclick')||'';
      const match=code.match(/\b(editPurchase|editCashflow)\(\s*['"]([^'"]+)['"]/);
      if(!match)return;
      const kind=match[1]==='editPurchase'?'purchase':'cashflow',row=getRow(kind,match[2]);
      if(!isMeta(row?.[K]))return;
      const show=document.createElement('button');show.type='button';show.className='small-btn receipt-list-btn-4817';show.textContent='영수증 보기';
      show.title='다운로드 없이 영수증 사진 바로 보기';
      show.addEventListener('click',event=>{event.stopPropagation();event.preventDefault();window.openReceiptViewer4817(row[K]);});
      btn.insertAdjacentElement('afterend',show);
    });
  }
  let decorateScheduled=false;
  function decorate(){
    if(decorateScheduled)return;
    decorateScheduled=true;
    requestAnimationFrame(()=>{
      decorateScheduled=false;
      for(const id of ['purchaseTable','accountHistoryResult364','payments','accountCards'])addViewerButtons(byId(id));
    });
  }
  // 기존 앱은 통장 거래 저장 시 document 캡처 리스너에서 이벤트 전파를 중지합니다.
  // 그러므로 window 캡처에서 대상 거래를 기억하고 saveState 직전에 사진 메타데이터를 연결합니다.
  let receiptSubmit4817=null;
  window.addEventListener('submit',event=>{
    const kind=event.target?.id==='purchaseForm'?'purchase':event.target?.id==='cashflowForm'?'cashflow':'';
    if(!kind)return;
    const form=forms[kind];
    if(form.__receiptProcessing4817){
      event.preventDefault();event.stopImmediatePropagation();
      alert('사진 준비가 완료된 뒤 거래를 저장해 주세요.');return;
    }
    const isPur=kind==='purchase',rows=getRows(kind);
    const ctx={
      kind,oldId:byId(isPur?'purchaseId':'cashflowId')?.value||'',
      beforeIds:new Set(rows.map(row=>row.id)),
      name:byId(isPur?'purchaseMerchant':'cashflowDescription')?.value?.trim()||'',
      date:byId(isPur?'purchaseDate':'cashflowDate')?.value||'',
      amount:Number(String(byId(isPur?'purchaseAmount':'cashflowAmount')?.value||0).replace(/,/g,''))||0,
      meta:form.__receiptMeta4817,
      pending:form.__receiptPending4817,
      done:false
    };
    receiptSubmit4817=ctx;
    setTimeout(()=>{if(receiptSubmit4817===ctx)receiptSubmit4817=null;},0);
  },true);
  const saveStateBefore4817=window.saveState;
  window.saveState=function(...args){
    const ctx=receiptSubmit4817;
    if(ctx&&!ctx.done){
      const rows=getRows(ctx.kind);
      let row=ctx.oldId?rows.find(item=>item.id===ctx.oldId):null;
      if(!row){
        const fresh=rows.filter(item=>!ctx.beforeIds.has(item.id));
        row=fresh.find(item=>
          String((ctx.kind==='purchase'?item.merchant:item.description)||'').trim()===ctx.name&&
          (!ctx.date||item.date===ctx.date)&&
          Math.abs(Number((ctx.kind==='purchase'?item.totalAmount:item.amount)||0)-ctx.amount)<0.5
        )||fresh.find(item=>String((ctx.kind==='purchase'?item.merchant:item.description)||'').trim()===ctx.name)||null;
      }
      if(row){
        // 사진 자체가 없으면 데이터 행에 불필요한 null 속성을 넣지 않습니다.
        if(isMeta(ctx.meta)||isMeta(row[K])||row[K]!==undefined)row[K]=isMeta(ctx.meta)?ctx.meta:null;
        ctx.done=true;
        if(isMeta(ctx.pending)&&row[K]?.id===ctx.pending.id){
          forms[ctx.kind].__receiptPending4817=null;
          setTimeout(()=>uploadPhoto(ctx.pending.id).catch(error=>console.warn('영수증 업로드 예약 오류',error)),0);
        }
      }
    }
    return saveStateBefore4817.apply(this,args);
  };
  for(const kind of Object.keys(forms))ensureFields(kind);
  const oldOpenPurchase=window.openPurchaseModal,oldEditPurchase=window.editPurchase;
  const oldOpenCashflow=window.openCashflowModal,oldEditCashflow=window.editCashflow;
  window.openPurchaseModal=function(...args){const out=oldOpenPurchase.apply(this,args);prepareForm('purchase',null);return out;};
  window.editPurchase=function(id,...args){const out=oldEditPurchase.call(this,id,...args);if(byId('purchaseModal')?.open)prepareForm('purchase',getRow('purchase',id));return out;};
  window.openCashflowModal=function(...args){const out=oldOpenCashflow.apply(this,args);prepareForm('cashflow',null);return out;};
  window.editCashflow=function(id,...args){const out=oldEditCashflow.call(this,id,...args);if(byId('cashflowModal')?.open)prepareForm('cashflow',getRow('cashflow',id));return out;};
  for(const id of ['purchaseTable','accountHistoryResult364','payments','accountCards']){
    const root=byId(id);if(root)new MutationObserver(decorate).observe(root,{childList:true,subtree:true});
  }
  decorate();
  const oldAuthUI=window.updateAuthUI;
  if(typeof oldAuthUI==='function')window.updateAuthUI=function(...args){const out=oldAuthUI.apply(this,args);if(currentFirebaseUser)setTimeout(retryUploads,1100);return out;};
  window.addEventListener('online',retryUploads);
  window.addEventListener('pageshow',()=>setTimeout(retryUploads,1500));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)retryUploads();});
  setTimeout(retryUploads,1700);
})();
;

/* ---- [216] v4818-purpose-running-summary ---- */
(()=>{
  'use strict';
  const prior=window.purposeReceiptHtml290;
  if(typeof prior!=='function'||typeof window.purposeActualFigures4818!=='function')return;
  const fmt=amount=>`${Number(amount)<0?'-':''}${won(Math.abs(Number(amount)||0))}`;
  function field(label,value,final=false){
    return `<span class="purpose-figure-4818${final?' purpose-figure-final-4818':''}"><span class="purpose-figure-caption-4818">${label}</span><strong class="${final&&value<0?'is-negative-4818':''}">${fmt(value)}</strong></span>`;
  }
  window.purposeReceiptHtml290=function(fund,month){
    let html=prior.apply(this,arguments);
    // Existing monthly-budget funds, paused/excluded purpose months and unstarted funds are unchanged.
    if(!fund||!month||!String(fund.name||'').includes('여행')||fund.carryover!=='carry'||
        month<(fund.startMonth||month)||typeof html!=='string'||html.includes('purpose-excluded-4730'))return html;
    const data=window.purposeActualFigures4818(fund,month);
    const selected=Number(month.slice(5,7));
    const summary=`<div class="purpose-receipt-summary-290 purpose-cumulative-panel-4818" aria-label="여행경비 누적 및 월별 금액">`
      +field('누적 실제 수령',data.received)
      +field('누적 실제 사용',data.spent)
      +field(`${selected}월 추가 수령`,data.monthlyReceived)
      +field(`${selected}월 추가 사용`,data.monthlySpent)
      +field('실제 남은 여행경비',data.remaining,true)
      +`</div>`;
    // Replace only the first summary, leaving receipt rows, buttons and settlement controls intact.
    const summaryPattern=/<div class="purpose-receipt-summary-290">[\s\S]*?<\/div>/;
    if(!summaryPattern.test(html))return html;
    html=html.replace(summaryPattern,summary);
    // Automatic budget-shortfall receivables are not the same as a confirmed shared-trip settlement.
    html=html.replace('받을 돈 기준 <strong>','자동 산정 기준 <strong>')
      .replace('현재 받을 돈 <strong>','자동 계산 받을 돈 <strong>')
      .replace('월말 미수령 시 확정 예상','월말 자동 산정 예상')
      .replace('현재 받을 돈 <strong>','자동 계산 받을 돈 <strong>');
    if(html.includes('자동 기록되어 있습니다.')){
      html=html.replace('이 자동 기록되어 있습니다.','이 자동 기록되어 있습니다. 실제 일행 정산금과는 다를 수 있어요.');
    }
    return html;
  };
  try{renderBudget()}catch(error){console.warn('48.45 목적자금 누적 요약 갱신 실패',error)}
})();
;

/* ---- [217] v4819-purpose-cumulative-history ---- */
(()=>{
  'use strict';
  // Read-only display: no changes to expenses, receipts, debt records or Firebase saving.
  const modal=document.getElementById('purposeHistoryModal4819');
  const list=document.getElementById('purposeFundList');
  if(!modal||!list||typeof window.purposeActualFigures4818!=='function')return;
  const byId=id=>document.getElementById(id);
  const amount=n=>(Number(n)<0?'-':'')+won(Math.abs(Number(n)||0));
  const safe=s=>esc(String(s==null?'':s));
  const validMonth=s=>/^\d{4}-(?:0[1-9]|1[0-2])$/.test(String(s||''));
  const travelFund=fund=>Boolean(fund&&String(fund.name||'').includes('여행')&&fund.carryover==='carry');
  let context=null;
  let order='desc';
  const modeNames={all:'전체 내역',received:'받은 돈 내역',spent:'사용 내역'};
  function months(fund,end){
    const start=validMonth(fund.startMonth)?fund.startMonth:end;
    if(start>end)return [];
    const result=[];let value=start,guard=0;
    while(value<=end&&guard++<240){result.push(value);value=addMonths(value,1);}
    return result;
  }
  function receiptMonth(row){
    return typeof purposeReceiptAttributedMonth426==='function'
      ?purposeReceiptAttributedMonth426(row)
      :String(row.date||'').slice(0,7);
  }
  function receiptItems(fund,allMonths){
    const selected=new Set(allMonths);
    const raw=typeof purposeReceiptRows290==='function'?purposeReceiptRows290(fund.id):[];
    return raw.filter(row=>selected.has(receiptMonth(row))).map(row=>({
      month:receiptMonth(row),date:String(row.date||''),kind:'received',amount:Number(row.amount||0),
      title:row.memo||'실제 받은 금액',source:accountById(row.accountId)?.name||'통장 미반영',
      memo:row.memo||'',extra:receiptMonth(row)!==String(row.date||'').slice(0,7)?'입금일과 목적자금 귀속월이 다름':'',id:row.id,
      editType:row.autoPurposeDebtReceipt425?'linkedReceipt':'receipt'
    }));
  }
  function spendItems(fund,allMonths){
    const items=[];
    allMonths.forEach(month=>{
      const raw=typeof purposeMonthExpenseRows282==='function'?purposeMonthExpenseRows282(fund.id,month):[];
      let lineTotal=0;
      raw.forEach(row=>{
        const value=Number(row.amount||0);lineTotal+=value;
        const original=row.kind==='purchase'
          ?(state.purchases||[]).find(item=>item.id===row.id)
          :(state.cashflows||[]).find(item=>item.id===row.id);
        const isCard=row.kind==='purchase';
        const source=isCard?cardById(original?.cardId)?.name:accountById(original?.accountId)?.name;
        const actualDate=String(original?.date||'');
        items.push({month,date:String(row.date||`${month}-01`),kind:'spent',amount:value,
          title:row.title||(isCard?'카드 사용':'통장 지출'),source:source||(isCard?'카드':'통장'),
          extra:actualDate&&actualDate!==row.date?`실제 결제일 ${actualDate}`:'',
          memo:original?.memo||'',id:row.id,editType:original?(isCard?'purchase':'cashflow'):''});
      });
      // Same net use total as the cumulative summary: any card statement discount,
      // cancellation or other budget correction appears as a separate adjustment line.
      const total=Number(window.purposeActualFigures4818(fund,month).monthlySpent||0);
      const difference=Math.round(total-lineTotal);
      if(Math.abs(difference)>=1){
        const lastDay=new Date(Number(month.slice(0,4)),Number(month.slice(5,7)),0).getDate();
        items.push({month,date:`${month}-${String(lastDay).padStart(2,'0')}`,kind:'spent',amount:difference,
          title:'사용액 조정',source:'청구할인·결제취소 등 반영',memo:'누적 사용금액과 동일한 기준의 조정',extra:'',id:`adjust-${month}`});
      }
    });
    return items;
  }
  function draw(){
    if(!context)return;
    const {fundId,month,period,kind}=context;
    const fund=purposeFundById(fundId);if(!fund){closeDialog('purposeHistoryModal4819');return;}
    const monthList=period==='month'?[month]:months(fund,month);
    const start=monthList[0]||month;
    const end=month;
    const receipts=receiptItems(fund,monthList);
    const spend=spendItems(fund,monthList);
    const data=window.purposeActualFigures4818(fund,month);
    const received=period==='month'?Number(data.monthlyReceived||0):Number(data.received||0);
    const used=period==='month'?Number(data.monthlySpent||0):Number(data.spent||0);
    const remaining=received-used;
    byId('purposeHistoryTitle4819').textContent=`${fund.name} · ${period==='month'?Number(month.slice(5,7))+'월':'누적'} ${modeNames[kind]}`;
    byId('purposeHistoryPeriod4819').textContent=period==='month'
      ?`${month.slice(0,4)}년 ${Number(month.slice(5,7))}월 발생 내역 · ${kind==='all'?'수령과 사용을 함께 표시해요.':''}`
      :`${start} ~ ${end}까지의 모든 기록 · ${Number(month.slice(5,7))}월에 새로 받은 돈이 없어도 지난달 수령내역을 볼 수 있어요.`;
    byId('purposeHistoryTotals4819').innerHTML=`<div class="purpose-history-total-4819"><span>${period==='month'?'이번 달':'누적'} 받은 돈</span><strong>${amount(received)}</strong></div>`+
      `<div class="purpose-history-total-4819"><span>${period==='month'?'이번 달':'누적'} 사용금액</span><strong>${amount(used)}</strong></div>`+
      `<div class="purpose-history-total-4819"><span>${period==='month'?'이번 달 차액':window.closedTravel4822?.(fund,month)?'실제 수령 − 사용 (정산 전)':'실제 남은 여행경비'}</span><strong class="${remaining<0?'negative':''}">${amount(remaining)}</strong></div>`;
    modal.querySelectorAll('[data-history-tab4819]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.historyTab4819===kind)));
    let rows=kind==='received'?receipts:kind==='spent'?spend:[...receipts,...spend];
    rows=rows.sort((a,b)=>{
      const dateCompare=a.month.localeCompare(b.month)||a.date.localeCompare(b.date);
      if(dateCompare)return order==='desc'?-dateCompare:dateCompare;
      return String(a.id||'').localeCompare(String(b.id||''));
    });
    const wrap=byId('purposeHistoryItems4819');
    if(!rows.length){wrap.innerHTML=`<div class="purpose-history-empty-4819">${period==='month'?'선택한 달':'선택한 기간'}의 ${kind==='received'?'수령':kind==='spent'?'사용':'수령·사용'} 내역이 없어요.</div>`;return;}
    let html='',group='';
    rows.forEach(row=>{
      if(row.month!==group){group=row.month;html+=`<div class="purpose-history-group-4819">${safe(group.slice(0,4))}년 ${Number(group.slice(5,7))}월</div>`;}
      const details=[row.date,row.source,row.extra,row.memo&&row.memo!==row.title?row.memo:''].filter(Boolean).map(safe).join(' · ');
      const signed=row.kind==='received'?Number(row.amount):-Number(row.amount);
      const displayAmount=(signed>0?'+':signed<0?'-':'')+won(Math.abs(signed));
      const canEdit=Boolean(row.editType&&row.id&&row.editType!=='adjust');
      const editProps=canEdit?` data-purpose-entry-kind4820="${safe(row.editType)}" data-purpose-entry-id4820="${safe(row.id)}" role="button" tabindex="0" title="눌러서 거래 수정" aria-label="${safe(row.title)} · ${displayAmount} 수정"`:'';
      html+=`<div class="purpose-history-line-4819"${editProps}><div class="purpose-history-info-4819">`+
        `<div class="purpose-history-name-4819">${row.kind==='received'?'수령':'사용'} · ${safe(row.title)}</div>`+
        `<div class="purpose-history-meta-4819">${details}</div>`+
        `${row.id?.startsWith('adjust-')?'<div class="purpose-history-adjustment-note-4820">자동 계산된 조정액 · 원본 거래에서 수정</div>':''}</div>`+
        `<div class="purpose-history-value-4819 ${row.kind==='received'?'income':''}">${displayAmount}${canEdit?'<span class="purpose-history-edit-hint-4820">수정</span>':''}</div></div>`;
    });
    wrap.innerHTML=html;
  }
  function openHistory(fundId,month,kind='all',period='cumulative'){
    const fund=typeof purposeFundById==='function'?purposeFundById(fundId):null;
    if(!travelFund(fund))return false;
    const selected=validMonth(month)?month:(byId('mainMonth')?.value||currentMonth());
    if(!validMonth(selected)||selected<(fund.startMonth||selected))return false;
    context={fundId,month:selected,kind:['all','received','spent'].includes(kind)?kind:'all',period:period==='month'?'month':'cumulative'};
    draw();openDialog('purposeHistoryModal4819');return true;
  }
  // 48.45: The history entries reference original transaction IDs. Always open
  // the existing editor to preserve card statements, receipts, loans and sync rules.
  function editHistoryEntry(entry){
    if(!entry||!context)return;
    const id=entry.dataset.purposeEntryId4820;
    const kind=entry.dataset.purposeEntryKind4820;
    if(!id)return;
    if(kind==='receipt'||kind==='linkedReceipt'){
      const receipt=(state.purposeFundingReceipts||[]).find(r=>r.id===id&&r.fundId===context.fundId);
      if(!receipt){alert('원본 수령 내역을 찾을 수 없어요.');draw();return;}
      if(kind==='linkedReceipt'||receipt.autoPurposeDebtReceipt425){
        // Purpose receipts generated by '받을 돈 입금 처리' must be edited through
        // the linked cashflow form; direct receipt edits would desynchronize debts.
        const flow=(state.cashflows||[]).find(f=>f.debtPaymentId===receipt.sourceDebtPaymentId425);
        if(flow&&typeof window.editCashflow==='function')window.editCashflow(flow.id);
        else alert('이 수령액은 받을 돈의 입금 처리에서 자동 생성됐어요. 금전거래에서 해당 입금을 확인해 수정하거나 받음 취소 후 다시 입력해주세요.');
        return;
      }
      if(typeof window.openPurposeReceipt290==='function'){
        const m=typeof receiptMonth==='function'?receiptMonth(receipt):String(receipt.date||'').slice(0,7);
        window.openPurposeReceipt290(context.fundId,m||context.month,id);
      }
      return;
    }
    if(kind==='purchase'){
      if(!(state.purchases||[]).some(row=>row.id===id)){alert('원본 카드거래가 없어요.');draw();return;}
      if(typeof window.editPurchase==='function')window.editPurchase(id);
    }else if(kind==='cashflow'){
      if(!(state.cashflows||[]).some(row=>row.id===id)){alert('원본 통장거래가 없어요.');draw();return;}
      if(typeof window.editCashflow==='function')window.editCashflow(id);
    }
  }
  const historyItems=byId('purposeHistoryItems4819');
  historyItems.addEventListener('click',event=>{
    const entry=event.target.closest('.purpose-history-line-4819[data-purpose-entry-kind4820]');
    if(!entry||!historyItems.contains(entry))return;
    event.preventDefault();editHistoryEntry(entry);
  });
  historyItems.addEventListener('keydown',event=>{
    if(event.key!=='Enter'&&event.key!==' ')return;
    const entry=event.target.closest('.purpose-history-line-4819[data-purpose-entry-kind4820]');
    if(!entry||!historyItems.contains(entry))return;
    event.preventDefault();editHistoryEntry(entry);
  });
  // Keep the cumulative history open behind the editor. On save the existing
  // saveState logic persists as usual; redraw the history without another save.
  if(typeof window.saveState==='function'){
    const previousSave4820=window.saveState;
    window.saveState=function(...args){
      const result=previousSave4820.apply(this,args);
      if(modal.open&&context){
        try{draw()}catch(error){console.warn('48.45 누적 내역 새로고침 오류',error)}
      }
      return result;
    };
  }
  window.openPurposeHistory4819=openHistory;
  // The historical "내역 보기" handler only showed the selected month.
  // Redirect travel-carryover funds to the corresponding cumulative receipt + use history.
  if(typeof window.showPurposeFundDetail42==='function'){
    const before=window.showPurposeFundDetail42;
    window.showPurposeFundDetail42=function(fundId,month='',open=true){
      const selected=month||byId('mainMonth')?.value||currentMonth();
      if(openHistory(fundId,selected,'all','cumulative'))return;
      return before.apply(this,arguments);
    };
  }
  function decorate(){
    const selected=byId('mainMonth')?.value||currentMonth();
    const rows=[...list.children].filter(el=>el.classList?.contains('two-line-row'));
    (state.purposeFunds||[]).forEach((fund,i)=>{
      const row=rows.find(el=>el.dataset.purposeFundDetail42===fund.id)||rows[i];
      if(!row||!travelFund(fund))return;
      row.dataset.purposeHistoryFund4819=fund.id;
      row.title=`${fund.name} · ${selected}까지의 누적 수령·사용 내역`;
      const cards=[...row.querySelectorAll('.purpose-cumulative-panel-4818 > .purpose-figure-4818')];
      cards.forEach((card,index)=>{
        const kind=index===0||index===2?'received':index===1||index===3?'spent':'all';
        const period=index===2||index===3?'month':'cumulative';
        card.dataset.purposeHistoryKind4819=kind;
        card.dataset.purposeHistoryPeriod4819=period;
        card.setAttribute('role','button');card.setAttribute('tabindex','0');
        card.setAttribute('aria-label',`${card.innerText||card.textContent} 내역 보기`);
        if(!card.querySelector('.purpose-history-hint-4819')){
          const hint=document.createElement('span');hint.className='purpose-history-hint-4819';
          hint.textContent=period==='month'?'이번 달 내역 보기':'누적 내역 보기';card.appendChild(hint);
        }
      });
    });
  }
  list.addEventListener('click',event=>{
    const card=event.target.closest('.purpose-figure-4818[data-purpose-history-kind4819]');
    if(!card||!list.contains(card))return;
    const row=card.closest('[data-purpose-history-fund4819]');if(!row)return;
    event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
    openHistory(row.dataset.purposeHistoryFund4819,byId('mainMonth')?.value||currentMonth(),card.dataset.purposeHistoryKind4819,card.dataset.purposeHistoryPeriod4819);
  },true);
  list.addEventListener('keydown',event=>{
    if(event.key!=='Enter'&&event.key!==' ')return;
    const card=event.target.closest('.purpose-figure-4818[data-purpose-history-kind4819]');
    if(!card||!list.contains(card))return;
    const row=card.closest('[data-purpose-history-fund4819]');if(!row)return;
    event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
    openHistory(row.dataset.purposeHistoryFund4819,byId('mainMonth')?.value||currentMonth(),card.dataset.purposeHistoryKind4819,card.dataset.purposeHistoryPeriod4819);
  },true);
  modal.querySelectorAll('[data-history-tab4819]').forEach(button=>button.addEventListener('click',()=>{
    if(!context)return;context.kind=button.dataset.historyTab4819;draw();
  }));
  byId('purposeHistoryClose4819').addEventListener('click',()=>closeDialog('purposeHistoryModal4819'));
  const beforeRender=window.renderBudget;
  if(typeof beforeRender==='function'){
    window.renderBudget=function(...args){const result=beforeRender.apply(this,args);decorate();return result;};
  }
  decorate();
})();
;

/* ---- [218] v4823-account-archive ---- */
(()=>{
  'use strict';
  const archived=id=>accountById(id)?.archived4823===true;
  const related=(row,id)=>row&&(row.accountId===id||row.targetAccountId===id||row.sourceAccountId===id||row.interestAccountId===id||row.settledAccountId===id||row.paidAccountId===id);
  function blockers(id){
    const rows=[];
    const cards=(state.cards||[]).filter(c=>c.accountId===id);
    if(cards.length)rows.push('결제통장으로 연결된 카드 '+cards.length+'개');
    const fixed=(state.recurringItems||[]).filter(r=>r.active!==false&&(!r.endMonth||r.endMonth>=currentMonth())&&related(r,id));
    if(fixed.length)rows.push('사용 중인 고정항목 '+fixed.length+'개');
    const loans=(state.loans||[]).filter(l=>l.active!==false&&related(l,id));
    if(loans.length)rows.push('연결된 대출 '+loans.length+'개');
    const children=(state.accounts||[]).filter(a=>a.archived4823!==true&&a.linkedParentAccountId394===id);
    if(children.length)rows.push('사용 중인 연결계좌 '+children.length+'개');
    const pending=(state.cashflows||[]).filter(f=>related(f,id)&&((f.plannedTopup&&!f.plannedCompleted)||(f.type==='planned_income'&&f.plannedIncomeCompleted436!==true)||(f.recurringItemId&&!f.recurringOverride&&!f.settled&&(f.date||'')>=today())||((f.date||'')>today()&&!f.plannedCompleted)));
    if(pending.length)rows.push('미완료 또는 미래 거래 '+pending.length+'건');
    const defaults=state.autoFundingDefaultSources4746||{}, months=state.autoFundingSources4734||{};
    if(Object.entries(defaults).some(([k,v])=>k===id||v===id)||Object.entries(months).some(([k,v])=>k.split('|')[0]>=currentMonth()&&(k.split('|')[1]===id||v===id)))rows.push('자동보충 연결 설정');
    return rows;
  }
  function archive(id){
    const a=accountById(id);if(!a||archived(id))return;
    const blocked=blockers(id);
    if(blocked.length){alert('「'+a.name+'」 사용 안 함 처리 전 다음 연결을 정리해주세요.\n\n'+blocked.join('\n')+'\n\n과거 완료 거래는 변경할 필요 없어요.');return;}
    const balance=Number(accountBalance(id)||0);
    const warn=balance!==0?'\n\n현재 잔액 '+won(balance)+'은 사용 중인 계좌 합계에서 제외됩니다. 실제 잔액이 남아 있다면 먼저 이체·정리하는 것을 권장해요.':'';
    if(!confirm('「'+a.name+'」을 사용 안 함으로 변경할까요?\n기존 거래·이름·계좌 ID는 그대로 보관하고 신규 거래 선택에서는 제외해요.'+warn))return;
    a.archived4823=true;a.archivedDate4823=today();saveState();
  }
  function restore(id){const a=accountById(id);if(!a||!archived(id))return;if(!confirm('「'+a.name+'」을 다시 사용할까요?'))return;a.archived4823=false;delete a.archivedDate4823;saveState();}
  window.archiveAccount4823=archive;window.restoreAccount4823=restore;
  const previousDelete=deleteAccount;
  deleteAccount=function(id){
    const a=accountById(id);if(!a)return;
    // Keep deletion for unreferenced accounts only. A linked account should instead be archived.
    const references=(state.cashflows||[]).some(f=>related(f,id))||(state.cards||[]).some(c=>related(c,id))||(state.recurringItems||[]).some(r=>related(r,id))||(state.loans||[]).some(l=>related(l,id))||(state.purposeFundingReceipts||[]).some(r=>related(r,id))||(state.favorites||[]).some(r=>related(r,id))||(state.accounts||[]).some(r=>r.linkedParentAccountId394===id)||(state.debts||[]).some(d=>related(d,id)||(d.payments||[]).some(r=>related(r,id)))||(typeof allSchedules==='function'&&allSchedules().some(r=>related(r,id)))||blockers(id).length;
    if(references){if(archived(id)){alert('과거 기록에 연결된 계좌는 삭제하지 않고 보관합니다.');return;}archive(id);return;}
    return previousDelete.apply(this,arguments);
  };
  const previousCard=accountCardHtml;
  accountCardHtml=function(a,manage=false){
    const html=previousCard.apply(this,arguments);if(!manage||archived(a.id))return html;
    return html.replace(/(<button\b[^>]*onclick="[^"]*deleteAccount\([^\"]*\)[^"]*"[^>]*>)/,`<button type="button" class="small-btn" data-archive-account-4823="${esc(a.id)}">사용 안 함</button>$1`);
  };
  let archivedGroupOpen4824=false;
  function drawArchived(){
    const list=document.getElementById('accountCards');if(!list)return;
    const old=list.querySelector('.account-archive-4823');if(old)archivedGroupOpen4824=old.open;old?.remove();
    const rows=(state.accounts||[]).filter(a=>a.archived4823===true);if(!rows.length)return;
    const section=document.createElement('details');section.className='account-archive-4823';section.open=archivedGroupOpen4824;
    section.addEventListener('toggle',()=>{if(section.isConnected)archivedGroupOpen4824=section.open;});
    section.innerHTML=`<summary>사용하지 않는 계좌 (${rows.length})</summary>`+rows.map(a=>`<div class="account-archive-row-4823"><div>${esc(a.name)} <span class="badge">사용 안 함</span><small>과거 기록 유지 · 현재 합계 제외</small></div><div class="account-archive-actions-4823"><button type="button" class="small-btn" data-history-account-4823="${esc(a.id)}">거래내역</button><button type="button" class="small-btn" data-restore-account-4823="${esc(a.id)}">다시 사용</button></div></div>`).join('');list.appendChild(section);
  }
  const previousRender=renderAccounts;renderAccounts=function(...args){const result=previousRender.apply(this,args);drawArchived();return result;};
  document.addEventListener('click',event=>{
    const button=event.target.closest?.('[data-archive-account-4823],[data-restore-account-4823],[data-history-account-4823]');if(!button)return;
    event.preventDefault();event.stopImmediatePropagation();
    const archiveId=button.getAttribute('data-archive-account-4823');
    const restoreId=button.getAttribute('data-restore-account-4823');
    const historyId=button.getAttribute('data-history-account-4823');
    if(archiveId!==null)archive(archiveId);
    else if(restoreId!==null)restore(restoreId);
    else if(historyId!==null)openAccountHistory364(historyId);
  },true);
  // Archived options remain present in existing transaction editors and history filters,
  // so the original IDs are still resolvable. New transaction selectors hide them.
  function historicalSelector(select){return /filter|history|search/i.test(select.id||'')||!!select.closest('#accountHistoryModal364');}
  function originalAccounts(select){
    const form=select.closest('form');if(!form)return new Set();
    const result=new Set();
    const collections=[state.cashflows,state.purchases,state.debts,state.purposeFundingReceipts];
    const ids=[...form.querySelectorAll('input[type="hidden"]')].map(x=>x.value).filter(Boolean);
    for(const collection of collections)for(const row of (collection||[]))if(ids.includes(row.id)){
      for(const key of ['accountId','targetAccountId','sourceAccountId','settledAccountId','paidAccountId','cashAccountId'])if(row[key])result.add(row[key]);
    }
    return result;
  }
  function cleanSelect(select){
    if(!(select instanceof HTMLSelectElement)||historicalSelector(select))return;
    const opts=[...select.options];if(!opts.some(o=>archived(o.value)||o.dataset.archiveHidden4823))return;
    const originals=originalAccounts(select);const chosen=select.value;
    for(const opt of opts){
      const hide=archived(opt.value)&&!originals.has(opt.value);
      if(hide){if(!opt.dataset.archiveHidden4823){opt.dataset.archiveHidden4823='1';opt.dataset.archiveWasDisabled4823=String(opt.disabled);opt.dataset.archiveWasHidden4823=String(opt.hidden);}opt.hidden=true;opt.disabled=true;}
      else if(opt.dataset.archiveHidden4823){opt.disabled=opt.dataset.archiveWasDisabled4823==='true';opt.hidden=opt.dataset.archiveWasHidden4823==='true';delete opt.dataset.archiveHidden4823;delete opt.dataset.archiveWasDisabled4823;delete opt.dataset.archiveWasHidden4823;}
    }
    if(archived(chosen)&&!originals.has(chosen)){
      const usable=opts.find(o=>!o.disabled&&!o.hidden&&o.value==='')||opts.find(o=>!o.disabled&&!o.hidden);
      select.value=usable?.value||'';if(!usable)select.selectedIndex=-1;
    }
  }
  function cleanAll(root=document){root.querySelectorAll('select').forEach(cleanSelect);}
  const oldOpen=openDialog;openDialog=function(id){const result=oldOpen.apply(this,arguments);const dlg=document.getElementById(id);if(dlg)cleanAll(dlg);return result;};
  const oldSelectors=renderSelectors;renderSelectors=function(...args){const result=oldSelectors.apply(this,args);cleanAll();return result;};
  document.addEventListener('submit',event=>{
    const form=event.target;if(!form?.querySelectorAll)return;
    for(const select of form.querySelectorAll('select')){
      if(historicalSelector(select)||select.disabled)continue;
      if(archived(select.value)&&!originalAccounts(select).has(select.value)){event.preventDefault();event.stopImmediatePropagation();alert('사용하지 않는 계좌입니다. 다시 사용하거나 다른 계좌를 선택해주세요.');return;}
    }
  },true);
  const observer=new MutationObserver(records=>{
    const selects=new Set();for(const r of records){
      if(r.target instanceof Element){const parent=r.target.closest('select');if(parent)selects.add(parent);}
      for(const node of r.addedNodes)if(node instanceof Element){if(node.matches('select'))selects.add(node);node.querySelectorAll('select').forEach(el=>selects.add(el));}
    }selects.forEach(cleanSelect);
  });observer.observe(document.body,{childList:true,subtree:true});
  cleanAll();try{renderAccounts();}catch(e){console.warn('48.45 계좌 표시 갱신',e);}
})();
;

/* ---- [219] v4824-fold-install ---- */
(()=>{
  const selector='.collapsible-320[data-collapse-key320]';
  const observer=new MutationObserver(records=>{
    const boxes=new Set();
    for(const record of records)for(const node of record.addedNodes){
      if(!(node instanceof Element))continue;
      if(node.matches(selector))boxes.add(node);
      node.querySelectorAll(selector).forEach(box=>boxes.add(box));
    }
    for(const box of boxes)if(box.isConnected)applyCollapsed320(box,storedCollapsed320(box,loadCollapseState320()));
  });
  observer.observe(document.body,{childList:true,subtree:true});
  installCollapses320();
})();
;

/* ---- [220] v4825-row-detail-script ---- */
(()=>{
  // Session-only state: fresh page starts closed, rerenders keep the user's choices.
  const expanded=new Set(), entries=new WeakMap();
  const rows='.line-row,.compact-row-312,.compact-all-row-312,.two-line-row,.account-archive-row-4823,.one-time-row-4791,.gift-wallet-row-4753,.card-box.entity-card';
  const interactive='button,a,input,select,textarea,summary,[contenteditable=true]';
  const get=(r,s)=>r.querySelector(':scope > '+s);
  function config(row){
    let title,details=[],sub=null,actions=null,value=null;
    if(row.matches('.line-row')){
      title=get(row,'.line-row-title');value=get(row,'.line-row-value');actions=get(row,'.line-row-actions');
      details=[get(row,'.line-row-meta'),get(row,'.account-auto-forecast-4793'),get(row,'.account-available-4792'),...row.querySelectorAll(':scope > .line-row-value > .account-reserved-4791,:scope > .line-row-value > .account-reserved-4792,:scope > .line-row-title > .linked-account-parent-name-394')];
    }else if(row.matches('.compact-row-312')){
      title=get(row,'.compact-row-title-312');value=get(row,'.compact-row-value-312');actions=get(row,'.compact-row-actions-312');details=[get(row,'.compact-row-meta-312')];
    }else if(row.matches('.compact-all-row-312')){
      title=get(row,'.compact-all-main-312');value=get(row,'.compact-all-amount-312');actions=get(row,'.compact-all-actions-312');details=[get(row,'.compact-all-meta-312')];
    }else if(row.matches('.two-line-row')){
      const top=get(row,'.row-top');sub=get(row,'.row-sub');title=top?.firstElementChild;value=top?.lastElementChild;
      if(title===value)return null;
      if(sub){details=[sub.firstElementChild];actions=sub.lastElementChild!==sub.firstElementChild?sub.lastElementChild:null;}
    }else if(row.matches('.account-archive-row-4823')){
      title=row.firstElementChild;details=[title?.querySelector(':scope > small')];actions=get(row,'.account-archive-actions-4823');
    }else if(row.matches('.one-time-row-4791')){
      title=row.querySelector(':scope > .saving-info-4791 > b');details=[row.querySelector(':scope > .saving-info-4791 > .saving-date-4791')];actions=get(row,'.saving-actions-4791');
    }else if(row.matches('.gift-wallet-row-4753')){
      title=row.querySelector(':scope > .gift-wallet-main-4753 > .gift-wallet-name-4753');details=[row.querySelector(':scope > .gift-wallet-main-4753 > .gift-wallet-meta-4753')];actions=row.querySelector('.gift-wallet-actions-4753');
    }else{
      title=row.querySelector(':scope > .top > .entity-title');details=[get(row,'.meta')];actions=get(row,'.actions');
    }
    // Do not hide existing links, forms, or controls. Non-description panels stay intact.
    details=details.filter(el=>el&&el.textContent.trim()&&!el.matches(interactive)&&!el.querySelector(interactive));
    if(!title||!details.length||title.matches(interactive)||title.querySelector(interactive))return null;
    return {title,details,sub,actions,value};
  }
  function keyFor(row,c){
    const scope=row.parentElement?.closest('[id]')?.id||row.parentElement?.className||'';
    const controls=[...(c.actions?.querySelectorAll('button')||[])];
    const idButton=controls.find(b=>b.hasAttribute('data-archive-account-4823')||b.hasAttribute('data-restore-account-4823'));
    const edit=controls.find(b=>/수정/.test(b.textContent));
    const title=c.title.cloneNode(true);title.querySelectorAll('small,.badge,.linked-account-parent-name-394,.debt-detail-hint-449').forEach(e=>e.remove());
    const id=idButton?.getAttribute('data-archive-account-4823')||idButton?.getAttribute('data-restore-account-4823')||edit?.getAttribute('onclick')||row.getAttribute('onclick')||c.title.getAttribute('onclick')||'';
    const datasetId=Object.entries(row.dataset).find(([k,v])=>/id|funddetail/i.test(k)&&v)?.[1];
    const name=title.textContent.replace(/\s+/g,' ').trim();
    return scope+'|'+(datasetId||id||(row.matches('.line-row,.card-box.entity-card')?name:name+'|'+c.details[0].textContent.trim()));
  }
  function apply(row,e){
    const open=expanded.has(e.key);
    row.classList.toggle('row-fold-open-4825',open);
    e.details.forEach(el=>el.classList.toggle('row-fold-hidden-4825',!open));
    if(e.sub)e.sub.classList.toggle('row-fold-hidden-4825',!open&&e.sub.classList.contains('row-fold-empty-sub-4825'));
    e.title.setAttribute('aria-expanded',String(open));
    if(row.tagName==='BUTTON')row.setAttribute('aria-expanded',String(open));
    e.title.title=open?'설명 접기':'설명 펼치기';
  }
  function install(row){
    if(!row.isConnected)return;
    const c=config(row);if(!c)return;
    const old=entries.get(row);
    const key=old&&old.title===c.title?old.key:keyFor(row,c);
    row.classList.add('row-fold-4825');
    row.classList.toggle('row-fold-has-actions-4825',Boolean(c.actions&&(c.actions.textContent.trim()||c.actions.children.length)));
    c.title.classList.add('row-fold-title-4825');
    // A native button row cannot contain another focusable button. Its Up/Down
    // keys toggle the explanation; Enter/Space keep the original detail action.
    if(row.tagName!=='BUTTON'){c.title.setAttribute('role','button');c.title.tabIndex=0;}
    else row.setAttribute('aria-keyshortcuts','ArrowDown ArrowUp');
    c.details.forEach(el=>el.classList.add('row-fold-detail-4825'));
    if(c.sub){const empty=[...c.sub.children].every(el=>c.details.includes(el)||(!el.textContent.trim()&&!el.children.length));c.sub.classList.toggle('row-fold-empty-sub-4825',empty);}
    const e={...c,key};entries.set(row,e);apply(row,e);
  }
  function toggle(row){const e=entries.get(row);if(!e)return;if(expanded.has(e.key))expanded.delete(e.key);else expanded.add(e.key);apply(row,e);}
  // Capture title clicks before older row-level handlers can open dialogs. The
  // balance, rest of the row, and existing action buttons keep their old actions.
  document.addEventListener('click',event=>{
    const title=event.target.closest?.('.row-fold-title-4825');if(!title)return;
    const row=title.closest(rows);if(!row||entries.get(row)?.title!==title)return;
    const control=event.target.closest(interactive);if(control&&control!==row&&control!==title)return;
    event.preventDefault();event.stopImmediatePropagation();toggle(row);
  },true);
  document.addEventListener('keydown',event=>{
    const target=event.target,row=target.closest?.(rows);if(!row)return;
    const e=entries.get(row);if(!e)return;
    if(target===e.title&&(event.key==='Enter'||event.key===' ')){
      event.preventDefault();event.stopImmediatePropagation();toggle(row);
    }else if(target===row&&row.tagName==='BUTTON'&&['ArrowDown','ArrowUp'].includes(event.key)){
      event.preventDefault();event.stopImmediatePropagation();if(event.key==='ArrowDown')expanded.add(e.key);else expanded.delete(e.key);apply(row,e);
    }
  },true);
  const observer=new MutationObserver(records=>{
    const found=new Set();
    for(const record of records){
      const parent=record.target instanceof Element?record.target:record.target.parentElement;
      const own=parent?.closest(rows);if(own)found.add(own);
      for(const node of record.addedNodes){if(!(node instanceof Element))continue;if(node.matches(rows))found.add(node);node.querySelectorAll(rows).forEach(r=>found.add(r));}
    }
    found.forEach(install);
  });
  observer.observe(document.body,{childList:true,subtree:true});
  document.querySelectorAll(rows).forEach(install);
})();
;


/* ---- [227] v4810-statement-check-echo-render-guard ---- */
// 48.10: 명세서 확인 체크를 누르면 약 0.5초 뒤 구름 저장이 끝나며, 저장 결과를 비교하는
// 과정에서 version 표시값(12↔13)이 늘 달라 renderAll()이 한 번 더 실행되고 카드값 목록이
// 통째로 다시 그려졌습니다. 다시 그리는 동안 날짜 정렬 버튼(월별 약 50px)이 잠깐 사라져
// 체크할 때마다 화면이 위아래로 튀었습니다.
// 체크 상태만 바뀐 저장의 되돌아온 반영(에코)일 때는 화면을 다시 그리지 않습니다.
// (체크 표시는 브라우저가 이미 반영했고, 금액·건수는 체크와 무관합니다.)
// 다른 기기 변경 등 체크 외의 변화가 함께 반영되면 평소처럼 전체를 다시 그립니다.
(function(){
  'use strict';
  if(typeof renderAll!=='function')return;
  const FIELD='cardStatementItemChecks4802';
  function withoutGuardNoise(value){
    if(!value||typeof value!=='object')return value;
    const copy={...value};
    delete copy[FIELD];
    delete copy.version;
    return copy;
  }
  function fingerprint(value){
    try{
      const normalized=typeof normalizeState==='function'?normalizeState(value):value;
      const plain=withoutGuardNoise(normalized);
      if(typeof stateHash421==='function')return stateHash421(plain);
      if(typeof stableSerialize411==='function')return stableSerialize411(plain);
      return null;
    }catch(error){return null}
  }
  let armedFingerprint=null;
  let disarmTimer=null;
  function disarm(){if(disarmTimer!==null){clearTimeout(disarmTimer);disarmTimer=null;}armedFingerprint=null;}
  function arm(){
    disarm();
    armedFingerprint=fingerprint(state);
    if(armedFingerprint!==null)disarmTimer=setTimeout(disarm,8000);
  }
  window.__statementCheckEchoGuard4810={arm,disarm,armed:()=>armedFingerprint!==null};
  const renderAllBeforeEchoGuard4810=renderAll;
  renderAll=function(...args){
    if(armedFingerprint!==null){
      const current=fingerprint(state);
      const echo=current!==null&&current===armedFingerprint;
      disarm();
      if(echo)return;
    }
    return renderAllBeforeEchoGuard4810.apply(this,args);
  };
})();
;
