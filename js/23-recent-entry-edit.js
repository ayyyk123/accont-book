/*! 가계부 스크립트: 23-recent-entry-edit — 상단 '최근 입력/수정'에 거래일·탭을 함께 표시하고 [수정]으로 바로 편집창을 엽니다.
   - 계산식·Firebase 경로·저장 키는 변경하지 않습니다.
   - 기존 최근 활동(localStorage 'household_book_last_user_activity_473', 클라우드 문서의 lastUserActivity473)에
     화면 표시용 target(kind·id·date·action)만 덧붙입니다. 예전 기록/예전 기기에서는 target이 없어도 그대로 동작합니다. */
(function(){
  'use strict';
  if(window.__recentEntryEdit4901)return;
  window.__recentEntryEdit4901=true;

  const TAB_LABEL={
    purchase:'All',cashflow:'All',recurring:'고정내역',debt:'금전거래',
    investment:'투자',investmentExpense:'투자',account:'통장',card:'카드',
    loan:'대출,저축',purposeFund:'예산',budget:'예산'
  };

  function pad2(n){return String(n).padStart(2,'0')}
  function shortFromYmd(value){
    const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value||''));
    if(!m)return '';
    return `${Number(m[2])}. ${Number(m[3])}.`;
  }
  function shortFromAt(at){
    const d=new Date(Number(at||0));
    if(Number.isNaN(d.getTime()))return '';
    return `${d.getMonth()+1}. ${d.getDate()}.`;
  }
  function sanitizeTarget4901(raw){
    if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
    const kind=String(raw.kind||'');
    if(!Object.prototype.hasOwnProperty.call(TAB_LABEL,kind))return null;
    const id=String(raw.id||'').slice(0,120);
    const date=/^\d{4}-\d{2}-\d{2}$/.test(String(raw.date||''))?String(raw.date):'';
    const action=['add','edit','delete'].includes(String(raw.action))?String(raw.action):'add';
    return {kind,id,date,action};
  }

  // ── 1) 최근 활동 기록에 target(어떤 거래인지)을 함께 보존 ──
  const normalizeBase4901=normalizeUserActivity473;
  normalizeUserActivity473=function(value){
    const base=normalizeBase4901?normalizeBase4901(value):null;
    if(!base)return null;
    const target=sanitizeTarget4901(value&&value.target);
    return target?Object.assign({},base,{target}):base;
  };

  // 클라우드 공유(같은 lastUserActivity473 필드)에도 target을 함께 담습니다.
  // 51차(PR #25): 예전에는 입력 직후 상태 저장(transaction)과 별개로 이 활동만 따로 ref.set을 보냈습니다.
  // 그 쓰기가 transaction 도중에 도착하면 Firestore가 transaction을 다시 시도하게 되어 저장이 몇 초씩 걸리고
  // 상단이 '확인 전'에 오래 머물렀습니다. 상태 저장은 이미 lastUserActivity473를 함께 싣기(js/19) 때문에,
  // 먼저 저장이 끝나기를 기다렸다가 이미 실렸으면 보내지 않고, 빠진 경우에만 따로 보냅니다.
  function cloudBusy4901(){
    try{
      if(typeof currentFirebaseUser==='undefined'||!currentFirebaseUser)return false;
      if(typeof localEditSerial475!=='undefined'&&typeof savedEditSerial475!=='undefined'&&localEditSerial475>savedEditSerial475)return true;
      if(typeof isSyncDirty421==='function'&&isSyncDirty421())return true;
      if(typeof saveLoopRunning475!=='undefined'&&saveLoopRunning475)return true;
      if(typeof cloudMasterWriting458!=='undefined'&&cloudMasterWriting458)return true;
      if(typeof cloudWriteInFlight421!=='undefined'&&cloudWriteInFlight421)return true;
      return false;
    }catch(_){return false}
  }
  function waitCloudIdle4901(timeoutMs=15000){
    return new Promise(resolve=>{
      const started=Date.now();
      const tick=()=>{
        if(!cloudBusy4901())return resolve(true);
        if(Date.now()-started>=timeoutMs)return resolve(false);
        setTimeout(tick,40);
      };
      tick();
    });
  }
  let lastCommit4901={start:0,end:0,ok:false};
  const commitBefore4901=commitLocalChanges475;
  commitLocalChanges475=async function(...args){
    const info={start:Date.now(),end:0,ok:false};
    const result=await commitBefore4901.apply(this,args);
    info.end=Date.now();info.ok=true;lastCommit4901=info;
    return result;
  };
  writeSharedActivity462=async function(activity){
    const normalized=normalizeUserActivity473(activity);
    if(!normalized||!currentFirebaseUser||!firebaseDb||!navigator.onLine)return false;
    try{if(window.__ledgerSyncStatus484?.().blocked)return false}catch(_){ }
    try{await waitCloudIdle4901()}catch(_){ }
    const latest=readLocalActivity461();
    if(!latest||Number(latest.at||0)!==Number(normalized.at||0))return false; // 더 새로운 활동이 이미 기록됨
    if(lastCommit4901.ok&&Number(lastCommit4901.start||0)>=Number(normalized.at||0))return true; // 방금 상태 저장에 이미 실려 클라우드에 반영됨
    const ref=cloudDocRef();
    if(!ref)return false;
    try{
      const payload={at:normalized.at,label:normalized.label,source:'user-action-473',
        clientId:typeof CLIENT_ID!=='undefined'?CLIENT_ID:'',email:currentFirebaseUser.email||''};
      if(normalized.target)payload.target=normalized.target;
      await ref.set({
        [CLOUD_USER_ACTIVITY_FIELD_473]:payload,
        lastUserActivityUpdatedAt473:firebase.firestore.FieldValue.serverTimestamp()
      },{merge:true});
      // 상태 저장이 끝난 뒤에 따로 보낸 활동이 서버에 반영됐으므로 확인 시각을 갱신합니다.
      try{if(typeof writeCloudSeen461==='function')writeCloudSeen461(Math.max(Date.now(),Number(normalized.at)||0),currentFirebaseUser)}catch(_){ }
      return true;
    }catch(error){console.warn('47.3 최근 사용자 활동 클라우드 저장 실패',error);return false}
  };

  // 같은 기기에서 클라우드 활동에 target이 빠진 채 돌아와도(예: 예전 형식으로 다시 쓰인 경우)
  // 같은 시각·같은 문구면 이 기기에 남아 있던 target을 이어 씁니다.
  const importActivityBefore4901=importSharedActivity462;
  importSharedActivity462=function(data,shouldRender=true){
    try{
      const incoming=data&&data[CLOUD_USER_ACTIVITY_FIELD_473];
      const current=readLocalActivity461();
      if(incoming&&typeof incoming==='object'&&current&&current.target&&!incoming.target&&
         Number(incoming.at)===Number(current.at)&&String(incoming.label||'')===String(current.label||'')){
        data=Object.assign({},data,{[CLOUD_USER_ACTIVITY_FIELD_473]:Object.assign({},incoming,{target:current.target})});
      }
    }catch(_){ }
    return importActivityBefore4901(data,shouldRender);
  };

  // describeActualUserChange473과 같은 우선순위로 '그 변경이 어느 거래인지'를 찾습니다.
  function targetFromChange4901(before,after,context){
    const formId=context.formId||'';
    const p=changeInfo473(before.purchases,after.purchases);
    const f=changeInfo473(before.cashflows,after.cashflows);
    const r=changeInfo473(before.recurringItems,after.recurringItems);
    const d=changeInfo473(before.debts,after.debts);
    const inv=changeInfo473(before.investments,after.investments);
    const invExp=changeInfo473(before.investmentExpenses,after.investmentExpenses);
    const acc=changeInfo473(before.accounts,after.accounts);
    const card=changeInfo473(before.cards,after.cards);
    const loan=changeInfo473(before.loans,after.loans);
    const fund=changeInfo473(before.purposeFunds,after.purposeFunds);
    const pick=(kind,change)=>change?{kind,change}:null;
    let hit=null;
    if(formId==='recurringCardSettleForm294'&&p)hit=pick('purchase',p);
    else if(formId==='recurringSettleForm'&&f)hit=pick('cashflow',f);
    else if(formId==='plannedTransferSettleForm453'&&f)hit=pick('cashflow',f);
    else if(formId==='investmentReturnForm454'&&(f||inv))hit=f?pick('cashflow',f):pick('investment',inv);
    else if(formId==='recurringForm'&&r)hit=pick('recurring',r);
    else if(formId==='purchaseForm'&&p)hit=pick('purchase',p);
    else if(formId==='cashflowForm'&&f)hit=pick('cashflow',f);
    else if(formId==='cardForm'&&card)hit=pick('card',card);
    else if(formId==='accountForm'&&acc)hit=pick('account',acc);
    else if(formId==='debtForm'&&d)hit=pick('debt',d);
    else if(formId==='debtPaymentForm'&&d)hit=pick('debt',d);
    else if(formId==='investmentForm353'&&inv)hit=pick('investment',inv);
    else if(formId==='investmentExpenseForm388'&&invExp)hit=pick('investmentExpense',invExp);
    else if(formId==='loanForm'&&loan)hit=pick('loan',loan);
    else if(formId==='purposeFundForm'&&fund)hit=pick('purposeFund',fund);
    else if(p)hit=pick('purchase',p);
    else if(f)hit=pick('cashflow',f);
    else if(r)hit=pick('recurring',r);
    else if(d)hit=pick('debt',d);
    else if(inv)hit=pick('investment',inv);
    else if(invExp)hit=pick('investmentExpense',invExp);
    else if(acc)hit=pick('account',acc);
    else if(card)hit=pick('card',card);
    else if(loan)hit=pick('loan',loan);
    else if(fund)hit=pick('purposeFund',fund);
    else if(JSON.stringify(before.monthlyBudgets)!==JSON.stringify(after.monthlyBudgets)){
      return {kind:'budget',id:'',date:'',action:'edit'};
    }
    if(!hit)return null;
    const row=hit.change.row||{};
    const date=/^\d{4}-\d{2}-\d{2}$/.test(String(row.date||''))?String(row.date):'';
    return sanitizeTarget4901({kind:hit.kind,id:String(row.id||''),date,action:hit.change.kind||'add'});
  }

  // 기존 기록 함수와 같은 순서(80ms 뒤 스냅샷 비교)로 기록하되 target을 덧붙입니다.
  window.recordActualUserActivity473=function(before,context){
    setTimeout(()=>{
      const after=activitySnapshot473();
      const label=describeActualUserChange473(before,after,context||{});
      if(!label)return;
      const activity={at:Date.now(),label,source:'user-action-473'};
      const target=targetFromChange4901(before,after,context||{});
      if(target)activity.target=target;
      writeLocalActivity461(activity);
      try{renderCloudSyncStatus461(currentFirebaseUser?'syncing':'',currentFirebaseUser?'최근 변경사항 저장 중':'',currentFirebaseUser?.email||'')}catch(_){ }
      if(currentFirebaseUser)writeSharedActivity462(activity).then(()=>{try{renderCloudSyncStatus461('online','최근 사용자 작업 기록됨',currentFirebaseUser?.email||'')}catch(_){ }});
    },80);
  };

  // ── 2) [수정] 클릭 → 해당 거래의 실제 편집 창 열기 ──
  function findTargetRow4901(target){
    if(!target)return null;
    const id=target.id;if(!id)return null;
    const list={
      purchase:state.purchases,cashflow:state.cashflows,recurring:state.recurringItems,
      debt:state.debts,investment:state.investments,investmentExpense:state.investmentExpenses,
      account:state.accounts,card:state.cards,loan:state.loans,purposeFund:state.purposeFunds
    }[target.kind];
    return Array.isArray(list)?(list.find(row=>row&&row.id===id)||null):null;
  }
  function openRecentEntryTarget4901(){
    const activity=readLocalActivity461();
    const target=activity&&activity.source==='user-action-473'?sanitizeTarget4901(activity.target):null;
    if(!target)return false;
    if(target.kind==='budget'){
      try{
        if(typeof switchTab==='function')switchTab('budget');
        if(typeof setMonthlyBudget==='function'){setMonthlyBudget();return true;}
      }catch(error){console.warn('최근 예산 수정 창 열기 실패',error)}
      alert('방금 바꾼 예산은 예산 탭에서 수정할 수 있어요.');
      return false;
    }
    const row=findTargetRow4901(target);
    if(!row){
      alert('방금 입력한 항목을 찾을 수 없어요.\n이미 삭제됐거나 다른 기기에서 정리된 항목이라 수정 창을 열 수 없어요.');
      return false;
    }
    try{
      if(target.kind==='purchase'&&typeof editPurchase==='function'){editPurchase(target.id);return true;}
      if(target.kind==='cashflow'&&typeof editCashflow==='function'){editCashflow(target.id);return true;}
      if(target.kind==='recurring'&&typeof editRecurring==='function'){editRecurring(target.id);return true;}
      if(target.kind==='debt'&&typeof editDebt==='function'){editDebt(target.id);return true;}
      if(target.kind==='investment'&&typeof openInvestmentModal353==='function'){openInvestmentModal353(target.id);return true;}
      if(target.kind==='investmentExpense'&&typeof openInvestmentExpense388==='function'){openInvestmentExpense388(row.investmentId||row.investmentId388||'',target.id);return true;}
      if(target.kind==='account'&&typeof editAccount==='function'){editAccount(target.id);return true;}
      if(target.kind==='card'&&typeof editCard==='function'){editCard(target.id);return true;}
      if(target.kind==='loan'&&typeof openLoanModal==='function'){openLoanModal(target.id);return true;}
      if(target.kind==='purposeFund'&&typeof editPurposeFund==='function'){editPurposeFund(target.id);return true;}
    }catch(error){console.warn('최근 입력 항목 수정 창 열기 실패',error)}
    alert('이 항목은 바로 수정 창을 열 수 없어요. 해당 탭에서 확인해 주세요.');
    return false;
  }
  window.openRecentEntryTarget4901=openRecentEntryTarget4901;

  // ── 3) 상단 저장 상태(1줄)와 분리된 '최근 입력/수정' 전용 2번째 줄 ──
  //    왼쪽: renderCloudSyncStatus461이 쓴 원래 저장 자막 그대로(시각·내용·'클라우드 반영 확인 완료' 문구 유지)
  //      예) "최근 입력/수정 12. 28. 오전 8:47 · 소득 수정 · 3의3구역 · 170,000원 · 클라우드 반영 확인 완료"
  //    오른쪽: 구분선 뒤에 바로 수정용 정보만 덧붙임 — 거래일 12. 21. (입력일과 다름) · All 탭 [수정]
  let lastBaseText4901='';
  let lastStructKey4901='';
  function ensureActivityRow4901(el){
    const bar=el&&el.closest?el.closest('.cloud-bar'):null;
    if(bar&&el.parentNode!==bar)bar.appendChild(el);
  }
  function sep4901(){
    const s=document.createElement('span');
    s.className='recent-entry-sep-4901';
    s.setAttribute('aria-hidden','true');
    s.textContent='·';
    return s;
  }
  function decorateRecentActivity4901(explicitBase){
    const el=document.getElementById('cloudActivity461');
    if(!el)return;
    ensureActivityRow4901(el);
    const activity=readLocalActivity461();
    const isUserActivity=activity&&activity.source==='user-action-473';
    const rawTarget=isUserActivity?sanitizeTarget4901(activity.target):null;
    // 원래 표시 함수(renderCloudSyncStatus461)가 방금 쓴 자막 문구를 그대로 읽습니다.
    const base=String(explicitBase!==undefined?explicitBase:(el.querySelector('.recent-entry-edit-group-4901')?lastBaseText4901:el.textContent)||'');
    if(!rawTarget){
      // target이 없는 예전 기록·삭제된 기록에서도 원래 저장 자막을 그대로 보여 줍니다.
      if(base)lastBaseText4901=base;
      lastStructKey4901='';
      el.classList.remove('recent-entry-editable-4901');
      el.classList.add('recent-entry-bar-4901');
      if(el.classList.contains('recent-entry-built-4901')||el.querySelector('.recent-entry-orig-4901,.recent-entry-edit-group-4901')){
        el.classList.remove('recent-entry-built-4901');
        const plain=base||lastBaseText4901||String(el.textContent||'');
        if(el.textContent!==plain)el.textContent=plain;
      }else if(base&&el.textContent!==base){
        el.textContent=base;
      }
      el.onclick=null;el.onkeydown=null;
      el.removeAttribute('role');el.removeAttribute('tabindex');el.removeAttribute('title');
      return;
    }
    lastBaseText4901=base;
    const target=rawTarget;
    const rowDateShort=shortFromYmd(target.date);
    const actDateShort=shortFromAt(activity.at);
    const dateDiff=Boolean(rowDateShort&&actDateShort&&rowDateShort!==actDateShort);
    const dateText=rowDateShort
      ?(dateDiff?`거래일 ${rowDateShort} (입력일과 다름)`:`거래일 ${rowDateShort}`)
      :'';
    const tabText=TAB_LABEL[target.kind]?`${TAB_LABEL[target.kind]} 탭`:'';
    // 51차(PR #25): 같은 줄이면 이미 만든 DOM을 그대로 둡니다(상태 함수가 여러 번 불려도 다시 만들지 않음).
    const structKey=[target.kind,target.id,target.date,target.action,dateText,tabText].join('|');
    const existingOrig=el.querySelector('.recent-entry-orig-4901');
    const existingGroup=el.querySelector('.recent-entry-edit-group-4901');
    if(existingOrig&&existingGroup&&lastStructKey4901===structKey){
      if(existingOrig.textContent!==base)existingOrig.textContent=base;
      el.classList.add('recent-entry-editable-4901','recent-entry-bar-4901','recent-entry-built-4901');
      return;
    }
    lastStructKey4901=structKey;
    el.classList.add('recent-entry-editable-4901','recent-entry-bar-4901','recent-entry-built-4901');
    el.textContent='';

    // 1) 원래 저장 자막 그대로 — 문구를 자르거나 바꿔 쓰지 않습니다.
    const orig=document.createElement('span');
    orig.className='recent-entry-orig-4901';
    orig.textContent=base;
    el.appendChild(orig);

    // 2) 구분선 뒤 바로 수정 묶음: 거래일 · 탭 · [수정]
    const group=document.createElement('span');
    group.className='recent-entry-edit-group-4901';
    if(dateText){
      const d=document.createElement('b');
      d.className='recent-entry-date-4901'+(dateDiff?' recent-entry-date-diff-4901':'');
      d.textContent=dateText;
      group.appendChild(d);
    }
    if(tabText){
      if(group.childNodes.length)group.appendChild(sep4901());
      const tb=document.createElement('b');
      tb.className='recent-entry-tab-4901';
      tb.textContent=tabText;
      group.appendChild(tb);
    }

    const btn=document.createElement('button');
    btn.type='button';
    btn.className='recent-entry-edit-4901';
    btn.textContent='수정';
    btn.setAttribute('aria-label','방금 입력·수정한 항목 바로 수정');
    btn.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();openRecentEntryTarget4901();});
    group.appendChild(btn);
    el.appendChild(group);

    el.setAttribute('role','button');
    el.setAttribute('tabindex','0');
    el.title='누르면 방금 입력·수정한 항목의 수정 창이 열립니다.';
    el.onclick=event=>{
      if(event.target&&event.target.closest&&event.target.closest('.recent-entry-edit-4901'))return;
      openRecentEntryTarget4901();
    };
    el.onkeydown=event=>{
      if(event.key==='Enter'||event.key===' '){event.preventDefault();openRecentEntryTarget4901();}
    };
  }

  const renderStatusBefore4901=renderCloudSyncStatus461;
  renderCloudSyncStatus461=function(kind='',title='',detail=''){
    const result=renderStatusBefore4901.apply(this,arguments);
    try{
      const el=document.getElementById('cloudActivity461');
      // 51차(PR #25): 원래 표시 함수(js/19)가 방금 계산한 자막 문구를 그대로 받아 씁니다.
      const reported=window.__cloudStatusText461;
      if(reported&&typeof reported.activityText==='string'&&reported.activityText)lastBaseText4901=reported.activityText;
      else if(el&&!el.querySelector('.recent-entry-edit-4901'))lastBaseText4901=String(el.textContent||'');
      decorateRecentActivity4901(lastBaseText4901);
    }catch(error){console.warn('최근 입력 바로 수정 표시 오류',error)}
    return result;
  };
  renderCloudSyncStatus42=renderCloudSyncStatus461;

  // 앱이 막 열렸을 때 이미 저장된 최근 활동이 있으면 즉시 한 번 표시합니다.
  try{const el=document.getElementById('cloudActivity461');if(el&&!el.querySelector('.recent-entry-edit-4901'))lastBaseText4901=String(el.textContent||'');decorateRecentActivity4901(lastBaseText4901)}catch(_){}
  window.addEventListener('load',()=>setTimeout(()=>{try{renderCloudSyncStatus461(currentFirebaseUser?'online':'',currentFirebaseUser?'자동 동기화 완료':'',currentFirebaseUser?.email||'')}catch(_){ }},0));
})();
;
