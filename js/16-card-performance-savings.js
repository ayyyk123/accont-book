/*! 가계부 스크립트: 16-card-performance-savings — 카드 실적 토글·상세·금액·받을 돈 다건·저장 일관성(v468~v476) */
/* ---- [124] v468-manual-card-performance-toggle-script ---- */
function ensurePurchasePerformanceToggle468(){
  const form=document.getElementById('purchaseForm');
  const grid=form?.querySelector('.form-grid');
  if(!grid)return null;
  let wrap=document.getElementById('purchaseCardPerformanceWrap468');
  if(wrap)return wrap;
  wrap=document.createElement('div');
  wrap.id='purchaseCardPerformanceWrap468';
  wrap.className='purchase-performance-toggle-468';
  wrap.innerHTML=`<label class="purchase-performance-check-468"><input id="purchaseCardPerformanceIncluded468" type="checkbox" checked><span>카드 실적에 포함</span></label>`;
  const installmentWrap=document.getElementById('purchaseInstallmentWrap');
  if(installmentWrap?.parentElement===grid)installmentWrap.insertAdjacentElement('afterend',wrap);
  else grid.insertBefore(wrap,grid.firstChild);
  return wrap;
}
function setPurchasePerformanceForm468(row=null){
  const wrap=ensurePurchasePerformanceToggle468();
  const check=document.getElementById('purchaseCardPerformanceIncluded468');
  if(!wrap||!check)return;
  const isFixed=Boolean(row?.recurringItemId);
  // 고정 카드지출은 고정지출 설정의 '카드 실적에 반영' 옵션을 사용하므로 여기서는 중복 표시하지 않습니다.
  wrap.hidden=isFixed;
  check.checked=row?row.cardPerformanceIncluded468!==false:true;
}

const openPurchaseModalBefore468=openPurchaseModal;
openPurchaseModal=function(...args){
  const result=openPurchaseModalBefore468.apply(this,args);
  setTimeout(()=>setPurchasePerformanceForm468(null),0);
  return result;
};
const editPurchaseBefore468=editPurchase;
editPurchase=function(id){
  const row=purchaseById(id);
  const result=editPurchaseBefore468.apply(this,arguments);
  setTimeout(()=>setPurchasePerformanceForm468(row||null),0);
  return result;
};

let pendingPurchasePerformance468=null;
document.getElementById('purchaseForm')?.addEventListener('submit',()=>{
  const id=document.getElementById('purchaseId')?.value||'';
  const old=id?purchaseById(id):null;
  pendingPurchasePerformance468={
    oldId:id,
    beforeIds:new Set((state.purchases||[]).map(row=>row.id)),
    date:document.getElementById('purchaseDate')?.value||'',
    merchant:document.getElementById('purchaseMerchant')?.value?.trim()||'',
    amount:parseMoney(document.getElementById('purchaseAmount')?.value||0),
    included:document.getElementById('purchaseCardPerformanceIncluded468')?.checked!==false,
    fixed:Boolean(old?.recurringItemId)
  };
},true);

document.getElementById('purchaseForm')?.addEventListener('submit',()=>{
  setTimeout(()=>{
    const pending=pendingPurchasePerformance468;
    pendingPurchasePerformance468=null;
    if(!pending||pending.fixed)return;
    let row=pending.oldId?(state.purchases||[]).find(item=>item.id===pending.oldId):null;
    if(!row){
      const fresh=(state.purchases||[]).filter(item=>!pending.beforeIds.has(item.id));
      row=fresh.find(item=>(item.date||'')===pending.date&&String(item.merchant||'')===pending.merchant&&cardPerformancePurchaseAmount467(item)===Number(pending.amount))||fresh[fresh.length-1];
    }
    if(!row||row.recurringItemId)return;
    row.cardPerformanceIncluded468=Boolean(pending.included);
    saveState();
    try{renderCardPerformance464()}catch(error){console.warn('46.8 카드 실적 갱신 오류',error)}
  },0);
});

// 46.8부터 기존 일반 카드지출도 명시적으로 '실적 포함'으로 마이그레이션합니다.
function migrateManualPurchasePerformance468(){
  let changed=false;
  (state.purchases||[]).forEach(row=>{
    if(row?.recurringItemId)return;
    if(row.cardPerformanceIncluded468===undefined){
      row.cardPerformanceIncluded468=true;
      changed=true;
    }
  });
  if(changed)saveState();
}

// 카드 실적 계산: 일반 카드지출은 거래별 체크값을 따르고, 과거 데이터(값 없음)는 기본 포함입니다.
function cardPerformanceData464(month){
  const byCard=new Map((state.cards||[]).map(card=>[card.id,{
    card,current:0,pendingFixed:0,includedFixed:[],excludedFixed:[]
  }]));

  (state.purchases||[]).forEach(purchase=>{
    const cardId=String(purchase?.cardId||'');
    if(!cardId||!byCard.has(cardId))return;
    const purchaseMonth=String(purchase?.date||'').slice(0,7);
    if(purchaseMonth!==month)return;
    const amount=cardPerformancePurchaseAmount467(purchase);
    if(amount<=0)return;

    const isFixed=Boolean(purchase?.recurringItemId);
    if(isFixed){
      if(!purchase.recurringSettled)return;
      if(!cardPerformanceIncluded464(purchase.recurringItemId))return;
    }else if(purchase.cardPerformanceIncluded468===false){
      return;
    }
    byCard.get(cardId).current+=amount;
  });

  (state.recurringItems||[]).forEach(item=>{
    if(item?.type!=='expense'||item?.paymentMethod!=='card')return;
    if(!recurringActiveInMonth464(item,month))return;
    const generated=(state.purchases||[]).find(p=>p?.recurringItemId===item.id&&p?.recurringMonth===month);
    const cardId=String(generated?.cardId||item.cardId||'');
    if(!cardId||!byCard.has(cardId))return;
    const amount=cardPerformancePurchaseAmount467(generated||{totalAmount:item.amount});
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

if(typeof buildBackup27==='function'){
  const buildBackupBefore468=buildBackup27;
  buildBackup27=function(scope='all'){
    const data=buildBackupBefore468(scope);
    if(data&&typeof data==='object')data.backupVersion='47.16';
    return data;
  };
}

function forceVersion468(){
  document.title='가계부 50차';
  document.querySelectorAll('.version-pill').forEach(el=>el.textContent='50차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const p=box.querySelector('p'),b=box.querySelector('.badge');
    if(p)p.innerHTML='<b>가계부 50차</b>가 적용되어 있습니다. 일반 카드지출을 입력·수정할 때 카드 실적 포함 여부를 거래별로 선택할 수 있으며 새 거래는 기본 포함입니다. 기존 일반 카드지출도 기본 포함으로 유지됩니다.';
    if(b)b.textContent='현재 버전 50차';
  }
}
// 앞선 차수의 예약된 버전 표시도 46.8로 통일합니다.
try{forceVersion465=forceVersion468}catch(_){ }
try{forceVersion467=forceVersion468}catch(_){ }
forceVersion468();
setTimeout(()=>{ensurePurchasePerformanceToggle468();migrateManualPurchasePerformance468();try{renderCardPerformance464()}catch(_){ }forceVersion468();},0);
window.addEventListener('load',()=>setTimeout(()=>{ensurePurchasePerformanceToggle468();migrateManualPurchasePerformance468();try{renderCardPerformance464()}catch(_){ }forceVersion468();},0));
[900,1900,3700,6500].forEach(delay=>setTimeout(forceVersion468,delay));
;

/* ---- [125] v469-recurring-card-performance-history-script ---- */
// 고정 카드지출의 실적 포함 여부는 월별 변경 이력으로 관리합니다.
// 현재 달에 설정을 바꾸더라도 과거 달 실적은 당시 값으로 유지됩니다.
function normalizeCardPerformanceHistory469(value){
  const result={};
  if(value&&typeof value==='object'&&!Array.isArray(value)){
    Object.entries(value).forEach(([month,included])=>{
      if(/^\d{4}-\d{2}$/.test(month))result[month]=included!==false;
    });
  }
  return result;
}
function recurringPerformanceBase469(item){
  if(!item)return true;
  if(typeof item.cardPerformanceBaseIncluded469==='boolean')return item.cardPerformanceBaseIncluded469;
  return item.cardPerformanceIncluded464!==false;
}
function cardPerformanceIncluded469(itemOrId,month=currentMonth()){
  const item=typeof itemOrId==='string'
    ?(state.recurringItems||[]).find(row=>row.id===itemOrId)
    :itemOrId;
  if(!item)return true;
  const history=normalizeCardPerformanceHistory469(item.cardPerformanceHistory469);
  const base=recurringPerformanceBase469(item);
  const target=/^\d{4}-\d{2}$/.test(String(month||''))?String(month):currentMonth();
  const keys=Object.keys(history).filter(key=>key<=target).sort();
  return keys.length?history[keys[keys.length-1]]:base;
}
// 기존 코드가 호출하는 함수명은 유지하되 조회월을 받을 수 있게 확장합니다.
cardPerformanceIncluded464=function(recurringId,month=currentMonth()){
  return cardPerformanceIncluded469(recurringId,month);
};

// 정규화 과정에서도 고정지출 실적 설정과 월별 이력을 잃지 않게 보존합니다.
const normalizeStateBefore469=normalizeState;
normalizeState=function(raw){
  const normalized=normalizeStateBefore469(raw);
  const rawMap=new Map((Array.isArray(raw?.recurringItems)?raw.recurringItems:[]).map(item=>[item.id,item]));
  normalized.recurringItems=(normalized.recurringItems||[]).map(item=>{
    const source=rawMap.get(item.id)||{};
    const hasBase=typeof source.cardPerformanceBaseIncluded469==='boolean';
    const rawIncluded=source.cardPerformanceIncluded464!==false;
    return {
      ...item,
      cardPerformanceIncluded464:rawIncluded,
      cardPerformanceBaseIncluded469:hasBase?source.cardPerformanceBaseIncluded469:rawIncluded,
      cardPerformanceHistory469:normalizeCardPerformanceHistory469(source.cardPerformanceHistory469)
    };
  });
  return normalized;
};

// 이 스크립트보다 먼저 초기 state가 만들어졌으므로, 로컬 원본에 남은 설정을 한 번 복원합니다.
function restoreRecurringPerformanceFromRaw469(){
  try{
    const raw=JSON.parse(localStorage.getItem(STORE_KEY)||'null');
    if(!raw||!Array.isArray(raw.recurringItems))return false;
    const rawMap=new Map(raw.recurringItems.map(item=>[item.id,item]));
    let changed=false;
    state.recurringItems=(state.recurringItems||[]).map(item=>{
      const source=rawMap.get(item.id);
      if(!source)return item;
      const next={...item};
      if(source.cardPerformanceIncluded464!==undefined){
        next.cardPerformanceIncluded464=source.cardPerformanceIncluded464!==false;
        changed=true;
      }
      if(typeof source.cardPerformanceBaseIncluded469==='boolean'){
        next.cardPerformanceBaseIncluded469=source.cardPerformanceBaseIncluded469;
        changed=true;
      }
      if(source.cardPerformanceHistory469&&typeof source.cardPerformanceHistory469==='object'){
        next.cardPerformanceHistory469=normalizeCardPerformanceHistory469(source.cardPerformanceHistory469);
        changed=true;
      }
      return next;
    });
    return changed;
  }catch(error){
    console.warn('46.9 고정지출 실적설정 복원 실패',error);
    return false;
  }
}

function buildRecurringPerformanceMeta469(oldItem,method,newIncluded){
  if(!oldItem){
    return method==='card'
      ?{cardPerformanceBaseIncluded469:Boolean(newIncluded),cardPerformanceHistory469:{}}
      :{};
  }
  const base=recurringPerformanceBase469(oldItem);
  const history=normalizeCardPerformanceHistory469(oldItem.cardPerformanceHistory469);
  if(method==='card')history[currentMonth()]=Boolean(newIncluded);
  return {
    cardPerformanceBaseIncluded469:base,
    cardPerformanceHistory469:history
  };
}

// 46.9 설치 시점의 기존 설정을 '과거 기준값'으로 한 번 고정합니다.
// 이후 변경분만 월별 이력에 쌓이므로 이전 월 조회가 뒤집히지 않습니다.
function migrateRecurringPerformanceHistory469(){
  let changed=false;
  (state.recurringItems||[]).forEach(item=>{
    if(item?.type!=='expense'||item?.paymentMethod!=='card')return;
    if(typeof item.cardPerformanceBaseIncluded469!=='boolean'){
      item.cardPerformanceBaseIncluded469=item.cardPerformanceIncluded464!==false;
      changed=true;
    }
    if(!item.cardPerformanceHistory469||typeof item.cardPerformanceHistory469!=='object'||Array.isArray(item.cardPerformanceHistory469)){
      item.cardPerformanceHistory469={};
      changed=true;
    }
  });
  if(changed)saveState();
}

function updateRecurringPerformanceHint469(isEdit=false){
  const wrap=document.getElementById('recurringCardPerformanceWrap464');
  if(!wrap)return;
  const hint=wrap.querySelector('.hint');
  if(!hint)return;
  hint.textContent=isEdit
    ?`변경하면 ${currentMonth()} 실적부터 적용됩니다. 이전 월의 실적 반영 여부는 그대로 유지됩니다.`
    :'새 고정지출은 선택한 실적 반영 여부가 시작월부터 적용됩니다.';
}

const editRecurringBefore469=editRecurring;
editRecurring=function(id){
  const item=(state.recurringItems||[]).find(row=>row.id===id);
  const result=editRecurringBefore469.apply(this,arguments);
  const check=document.getElementById('recurringCardPerformanceIncluded464');
  if(check&&item)check.checked=cardPerformanceIncluded469(item,currentMonth());
  updateRecurringPerformanceHint469(true);
  return result;
};
const openRecurringModalBefore469=openRecurringModal;
openRecurringModal=function(type='income'){
  const result=openRecurringModalBefore469.apply(this,arguments);
  const isEdit=Boolean(document.getElementById('recurringId')?.value);
  updateRecurringPerformanceHint469(isEdit);
  return result;
};

// 카드 실적 계산은 조회하는 월에 유효했던 고정지출 설정을 사용합니다.

if(typeof buildBackup27==='function'){
  const buildBackupBefore469=buildBackup27;
  buildBackup27=function(scope='all'){
    const data=buildBackupBefore469(scope);
    if(data&&typeof data==='object')data.backupVersion='47.16';
    return data;
  };
}
function forceVersion469(){
  document.title='가계부 50차';
  document.querySelectorAll('.version-pill').forEach(el=>el.textContent='50차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const p=box.querySelector('p'),b=box.querySelector('.badge');
    if(p)p.innerHTML='<b>가계부 50차</b>가 적용되어 있습니다. 카드 연결 고정지출의 실적 반영 여부를 수정하면 수정한 달부터 앞으로 적용되고, 이전 월 실적은 당시 설정 그대로 유지됩니다.';
    if(b)b.textContent='현재 버전 50차';
  }
}
// 과거 버전 강제표시 함수와 감시가 46.9만 가리키도록 통일합니다.
try{forceVersion454=forceVersion469}catch(_){ }
try{forceVersion464=forceVersion469}catch(_){ }
try{forceVersion465=forceVersion469}catch(_){ }
try{forceVersion467=forceVersion469}catch(_){ }
try{forceVersion468=forceVersion469}catch(_){ }

setTimeout(()=>{
  restoreRecurringPerformanceFromRaw469();
  migrateRecurringPerformanceHistory469();
  try{renderCardPerformance464()}catch(_){ }
  forceVersion469();
},0);
window.addEventListener('load',()=>setTimeout(()=>{
  restoreRecurringPerformanceFromRaw469();
  migrateRecurringPerformanceHistory469();
  try{renderCardPerformance464()}catch(_){ }
  forceVersion469();
},0));
[950,2000,3900,6800,10400].forEach(delay=>setTimeout(forceVersion469,delay));
;

/* ---- [126] v470-card-performance-detail-script ---- */
const cardPerformanceDetailOpen470=new Set();
function cardPerformanceDateLabel470(value){
  const text=String(value||'');
  if(/^\d{4}-\d{2}-\d{2}$/.test(text))return `${Number(text.slice(5,7))}/${Number(text.slice(8,10))}`;
  return text||'-';
}
function cardPerformanceSortLines470(lines){
  return [...(lines||[])].sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.description||'').localeCompare(String(b.description||'')));
}
function recurringExpectedDate470(item,generated,month){
  const direct=generated?.recurringScheduledDate410||generated?.date||'';
  if(direct)return direct;
  const day=Math.max(1,Math.min(31,Number(item?.day||1)));
  const [y,m]=month.split('-').map(Number);
  const last=new Date(y,m,0).getDate();
  return `${month}-${String(Math.min(day,last)).padStart(2,'0')}`;
}
// 47.0에서는 카드 실적 계산값과 함께 실제 인정 내역도 카드별로 보존합니다.
cardPerformanceData464=function(month){
  const byCard=new Map((state.cards||[]).map(card=>[card.id,{
    card,current:0,pendingFixed:0,currentLines:[],pendingLines:[],excludedFixed:[]
  }]));

  (state.purchases||[]).forEach(purchase=>{
    const cardId=String(purchase?.cardId||'');
    if(!cardId||!byCard.has(cardId))return;
    if(String(purchase?.date||'').slice(0,7)!==month)return;
    const amount=cardPerformancePurchaseAmount467(purchase);
    if(amount<=0)return;
    const isFixed=Boolean(purchase?.recurringItemId);
    if(isFixed){
      if(!purchase.recurringSettled)return;
      if(!cardPerformanceIncluded469(purchase.recurringItemId,month))return;
    }else if(purchase.cardPerformanceIncluded468===false){
      return;
    }
    const bucket=byCard.get(cardId);
    bucket.current+=amount;
    bucket.currentLines.push({
      id:purchase.id||'',
      date:purchase.date||purchase.recurringSettledDate||'',
      description:purchase.merchant||((state.recurringItems||[]).find(r=>r.id===purchase.recurringItemId)?.description)||'카드지출',
      amount,
      kind:isFixed?'고정지출':'카드사용',
      pending:false
    });
  });

  (state.recurringItems||[]).forEach(item=>{
    if(item?.type!=='expense'||item?.paymentMethod!=='card')return;
    if(!recurringActiveInMonth464(item,month))return;
    const generated=(state.purchases||[]).find(p=>p?.recurringItemId===item.id&&p?.recurringMonth===month);
    const cardId=String(generated?.cardId||item.cardId||'');
    if(!cardId||!byCard.has(cardId))return;
    const amount=cardPerformancePurchaseAmount467(generated||{totalAmount:item.amount});
    const included=cardPerformanceIncluded469(item,month);
    const settled=Boolean(generated?.recurringSettled);
    const description=item.description||generated?.merchant||'고정지출';
    if(included){
      if(!settled){
        const bucket=byCard.get(cardId);
        bucket.pendingFixed+=amount;
        bucket.pendingLines.push({
          id:item.id||'',date:recurringExpectedDate470(item,generated,month),description,amount,kind:'고정지출',pending:true
        });
      }
    }else{
      byCard.get(cardId).excludedFixed.push({id:item.id,description,amount,settled});
    }
  });
  return [...byCard.values()];
};
function cardPerformanceDetailHtml470(title,lines,total){
  const sorted=cardPerformanceSortLines470(lines);
  return `<div class="card-performance-detail-470">
    <div class="card-performance-detail-head-470"><span>${esc(title)} · ${sorted.length}건</span><span>${won(total)}</span></div>
    ${sorted.length?`<div class="card-performance-detail-list-470">${sorted.map(row=>`<div class="card-performance-detail-row-470">
      <div class="card-performance-detail-main-470">
        <div class="card-performance-detail-title-470"><span class="card-performance-detail-badge-470${row.pending?' pending':''}">${row.pending?'예정':esc(row.kind||'실적')}</span><strong>${esc(row.description||'내역')}</strong></div>
        <div class="card-performance-detail-meta-470">${esc(cardPerformanceDateLabel470(row.date))}</div>
      </div><div class="card-performance-detail-amount-470">${won(row.amount)}</div>
    </div>`).join('')}</div>`:'<div class="empty" style="margin:8px">해당 내역이 없습니다.</div>'}
  </div>`;
}
renderCardPerformance464=function(){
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

  list.innerHTML=rows.length?rows.map(({card,current,pendingFixed,currentLines,pendingLines,excludedFixed})=>{
    const forecast=current+pendingFixed;
    const keys={current:`${card.id}|current`,pending:`${card.id}|pending`,forecast:`${card.id}|forecast`};
    const currentOpen=cardPerformanceDetailOpen470.has(keys.current);
    const pendingOpen=cardPerformanceDetailOpen470.has(keys.pending);
    const forecastOpen=cardPerformanceDetailOpen470.has(keys.forecast);
    const forecastLines=[...(currentLines||[]),...(pendingLines||[])];
    const excludedLines=(excludedFixed||[]).map(row=>`<div class="card-performance-fixed-line-464 excluded-464"><span>실적 제외 · ${esc(row.description)}</span><b>${won(row.amount)}</b></div>`).join('');
    return `<div class="card-performance-card-464" style="--item-color:${safeColor(card.color,'#6b7280')}">
      <div class="card-performance-head-464">
        <div class="card-performance-name-464"><span class="color-dot" style="background:${safeColor(card.color,'#6b7280')}"></span>${esc(card.name)}</div>
        <span class="badge card">${Number(card.paymentDay||0)?`결제일 ${card.paymentDay}일`:'카드'}</span>
      </div>
      <div class="card-performance-metrics-464">
        <button type="button" class="card-performance-metric-button-470${currentOpen?' open-470':''}" data-card-performance-detail470="${esc(keys.current)}" aria-expanded="${currentOpen?'true':'false'}"><span>현재 실적</span><b>${won(current)}</b></button>
        <button type="button" class="card-performance-metric-button-470${pendingOpen?' open-470':''}" data-card-performance-detail470="${esc(keys.pending)}" aria-expanded="${pendingOpen?'true':'false'}"><span>남은 실적반영 고정지출</span><b>${won(pendingFixed)}</b></button>
        <button type="button" class="card-performance-metric-button-470 card-performance-forecast-464${forecastOpen?' open-470':''}" data-card-performance-detail470="${esc(keys.forecast)}" aria-expanded="${forecastOpen?'true':'false'}"><span>고정지출 반영 후 예상</span><b>${won(forecast)}</b></button>
      </div>
      ${currentOpen?cardPerformanceDetailHtml470('현재 실적 인정 내역',currentLines,current):''}
      ${pendingOpen?cardPerformanceDetailHtml470('남은 실적반영 고정지출 내역',pendingLines,pendingFixed):''}
      ${forecastOpen?cardPerformanceDetailHtml470('반영 후 예상 구성 내역',forecastLines,forecast):''}
      ${excludedLines?`<div class="card-performance-excluded-title-470">실적 제외 고정지출</div><div class="card-performance-fixed-464" style="margin-top:5px;border-top:0;padding-top:0">${excludedLines}</div>`:''}
    </div>`;
  }).join(''):'<div class="empty">등록된 카드가 없습니다.</div>';
};

document.addEventListener('click',event=>{
  const button=event.target.closest('[data-card-performance-detail470]');
  if(!button)return;
  event.preventDefault();
  const key=button.getAttribute('data-card-performance-detail470')||'';
  if(!key)return;
  if(cardPerformanceDetailOpen470.has(key))cardPerformanceDetailOpen470.delete(key);
  else cardPerformanceDetailOpen470.add(key);
  renderCardPerformance464();
});

// 현재 버전/백업 표시를 47.0으로 유지합니다.
if(typeof buildBackup27==='function'){
  const buildBackupBefore470=buildBackup27;
  buildBackup27=function(scope='all'){
    const data=buildBackupBefore470(scope);
    if(data&&typeof data==='object')data.backupVersion='47.16';
    return data;
  };
}
function forceVersion470(){
  document.title='가계부 50차';
  document.querySelectorAll('.version-pill').forEach(el=>el.textContent='50차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const p=box.querySelector('p'),b=box.querySelector('.badge');
    if(p)p.innerHTML='<b>가계부 50차</b>가 적용되어 있습니다. 카드별 실적현황에서 현재 실적·남은 실적반영 고정지출·반영 후 예상 금액을 누르면 인정 내역이 펼쳐지고, 다시 누르면 접힙니다.';
    if(b)b.textContent='현재 버전 50차';
  }
}
try{forceVersion454=forceVersion470}catch(_){ }
try{forceVersion464=forceVersion470}catch(_){ }
try{forceVersion465=forceVersion470}catch(_){ }
try{forceVersion467=forceVersion470}catch(_){ }
try{forceVersion468=forceVersion470}catch(_){ }
try{forceVersion469=forceVersion470}catch(_){ }
forceVersion470();
setTimeout(()=>{try{renderCardPerformance464()}catch(error){console.warn('47.0 카드 실적 상세 렌더 오류',error)}forceVersion470()},0);
window.addEventListener('load',()=>setTimeout(()=>{try{renderCardPerformance464()}catch(error){console.warn('47.0 카드 실적 상세 로드 오류',error)}forceVersion470()},0));
;

/* ---- [127] v471-card-performance-amount-script ---- */
function recurringPerformanceAmount471(item){
  if(!item)return 0;
  const raw=item.cardPerformanceAmount471;
  const value=raw===undefined||raw===null||raw===''?item.amount:raw;
  return cardPerformanceMoney467(value);
}
const cardPerformancePurchaseAmountBefore471=cardPerformancePurchaseAmount467;
cardPerformancePurchaseAmount467=function(purchase){
  if(purchase?.recurringItemId&&purchase.cardPerformanceAmount471!==undefined&&purchase.cardPerformanceAmount471!==null){
    return cardPerformanceMoney467(purchase.cardPerformanceAmount471);
  }
  return cardPerformancePurchaseAmountBefore471(purchase);
};

function refreshRecurringPerformanceAmountUI471(){
  const type=document.getElementById('recurringType')?.value||'';
  const method=type==='income'?'account':(document.getElementById('recurringPaymentMethod')?.value||'account');
  const cardMode=type==='expense'&&method==='card';
  const check=document.getElementById('recurringCardPerformanceIncluded464');
  const amountWrap=document.getElementById('recurringCardPerformanceAmountWrap471');
  const perfInput=document.getElementById('recurringCardPerformanceAmount471');
  if(amountWrap)amountWrap.hidden=!cardMode;
  if(perfInput)perfInput.disabled=!cardMode||check?.checked===false;
  const amountInput=document.getElementById('recurringAmount');
  const amountLabel=amountInput?.parentElement?.querySelector(':scope > label');
  if(amountLabel)amountLabel.textContent=cardMode?'실제 청구금액':'금액';
}
function setRecurringPerformanceAmount471(value,manual=false){
  const input=document.getElementById('recurringCardPerformanceAmount471');
  if(!input)return;
  input.value=cardPerformanceMoney467(value).toLocaleString('ko-KR');
  input.dataset.manual471=manual?'1':'0';
}
const updateRecurringPaymentUIBefore471=updateRecurringPaymentUI;
updateRecurringPaymentUI=function(){
  const result=updateRecurringPaymentUIBefore471.apply(this,arguments);
  refreshRecurringPerformanceAmountUI471();
  return result;
};
const openRecurringModalBefore471=openRecurringModal;
openRecurringModal=function(type='income'){
  const result=openRecurringModalBefore471.apply(this,arguments);
  const amount=parseMoney(document.getElementById('recurringAmount')?.value||0);
  setRecurringPerformanceAmount471(amount,false);
  refreshRecurringPerformanceAmountUI471();
  return result;
};
const editRecurringBefore471=editRecurring;
editRecurring=function(id){
  const item=(state.recurringItems||[]).find(row=>row.id===id);
  const result=editRecurringBefore471.apply(this,arguments);
  if(item){
    const perf=recurringPerformanceAmount471(item);
    setRecurringPerformanceAmount471(perf,perf!==cardPerformanceMoney467(item.amount));
  }
  refreshRecurringPerformanceAmountUI471();
  return result;
};
document.getElementById('recurringAmount')?.addEventListener('input',()=>{
  const perf=document.getElementById('recurringCardPerformanceAmount471');
  if(!perf||perf.dataset.manual471==='1')return;
  const amount=parseMoney(document.getElementById('recurringAmount')?.value||0);
  perf.value=cardPerformanceMoney467(amount).toLocaleString('ko-KR');
});
document.getElementById('recurringCardPerformanceAmount471')?.addEventListener('input',event=>{event.currentTarget.dataset.manual471='1'});
document.getElementById('recurringCardPerformanceIncluded464')?.addEventListener('change',refreshRecurringPerformanceAmountUI471);
['recurringType','recurringPaymentMethod'].forEach(id=>document.getElementById(id)?.addEventListener('change',refreshRecurringPerformanceAmountUI471));

const openRecurringCardSettleModalBefore471=openRecurringCardSettleModal294;
openRecurringCardSettleModal294=function(id){
  const result=openRecurringCardSettleModalBefore471.apply(this,arguments);
  const purchase=(state.purchases||[]).find(row=>row.id===id);
  const item=(state.recurringItems||[]).find(row=>row.id===purchase?.recurringItemId);
  const performance=purchase?.cardPerformanceAmount471!==undefined&&purchase?.cardPerformanceAmount471!==null
    ?cardPerformanceMoney467(purchase.cardPerformanceAmount471)
    :recurringPerformanceAmount471(item)||cardPerformanceMoney467(purchase?.totalAmount);
  const input=document.getElementById('recurringCardSettlePerformanceAmount471');
  if(input)input.value=performance.toLocaleString('ko-KR');
  const included=item?cardPerformanceIncluded469(item,purchase?.recurringMonth||purchase?.date?.slice(0,7)||currentMonth()):true;
  const wrap=document.getElementById('recurringCardSettlePerformanceWrap471');
  if(wrap)wrap.hidden=!included;
  const preview=document.getElementById('recurringCardSettlePreview294');
  if(preview&&purchase){
    const billed=cardPerformanceMoney467(purchase.totalAmount);
    preview.innerHTML+=`<div class="card-performance-amount-note-471">카드값·예산 ${won(billed)} / 실적 인정 ${won(performance)}${billed!==performance?' · 청구금액과 실적금액 분리':''}</div>`;
  }
  installMoneyInputs();
  return result;
};

function migrateRecurringPerformanceAmount471(){
  let changed=false;
  (state.recurringItems||[]).forEach(item=>{
    if(item?.type!=='expense'||item?.paymentMethod!=='card')return;
    if(item.cardPerformanceAmount471===undefined||item.cardPerformanceAmount471===null){
      item.cardPerformanceAmount471=cardPerformanceMoney467(item.amount);
      changed=true;
    }
  });
  (state.purchases||[]).forEach(purchase=>{
    if(!purchase?.recurringItemId)return;
    if(purchase.cardPerformanceAmount471===undefined||purchase.cardPerformanceAmount471===null){
      purchase.cardPerformanceAmount471=cardPerformanceMoney467(purchase.totalAmount);
      purchase.cardPerformanceAmountAdjusted471=false;
      changed=true;
    }else if(purchase.cardPerformanceAmountAdjusted471===undefined){
      purchase.cardPerformanceAmountAdjusted471=false;
      changed=true;
    }
  });
  if(changed)saveState();
}

// 고정지출 카드에는 실제 청구금액과 실적 인정금액을 함께 보여줘 구분을 분명히 합니다.
const recurringItemHtmlBefore471=recurringItemHtml;
recurringItemHtml=function(r){
  let html=recurringItemHtmlBefore471(r);
  if(r?.type==='expense'&&r?.paymentMethod==='card'&&cardPerformanceIncluded469(r,currentMonth())){
    const perf=recurringPerformanceAmount471(r);
    const billed=cardPerformanceMoney467(r.amount);
    if(perf!==billed){
      html=html.replace(`<div class="money">${won(r.amount)}</div>`,`<div class="money">${won(r.amount)}</div><div class="generated-note">카드 실적 인정 ${won(perf)}</div>`);
    }
  }
  return html;
};

if(typeof buildBackup27==='function'){
  const buildBackupBefore471=buildBackup27;
  buildBackup27=function(scope='all'){
    const data=buildBackupBefore471(scope);
    if(data&&typeof data==='object')data.backupVersion='47.16';
    return data;
  };
}
function forceVersion471(){
  document.title='가계부 50차';
  document.querySelectorAll('.version-pill').forEach(el=>el.textContent='50차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const p=box.querySelector('p'),b=box.querySelector('.badge');
    if(p)p.innerHTML='<b>가계부 50차</b>가 적용되어 있습니다. 카드 고정지출에서 실제 청구금액과 카드 실적 인정금액을 따로 관리할 수 있고, 승인 확인 시 이번 달의 두 금액을 각각 수정할 수 있습니다.';
    if(b)b.textContent='현재 버전 50차';
  }
}

setTimeout(()=>{migrateRecurringPerformanceAmount471();refreshRecurringPerformanceAmountUI471();try{renderCardPerformance464()}catch(_){ }forceVersion471()},0);
window.addEventListener('load',()=>setTimeout(()=>{migrateRecurringPerformanceAmount471();refreshRecurringPerformanceAmountUI471();try{renderCardPerformance464()}catch(_){ }forceVersion471()},0));
[1000,2500,5000,8500].forEach(delay=>setTimeout(forceVersion471,delay));
;

/* ---- [128] v472-any-account-topup-script ---- */
// ===== 47.16차: 자동 보충 안내에서 마이너스통장만 강제하지 않고 전체 통장을 선택 =====
function allTopupSourceAccounts472(targetAccountId){
  return activeAccounts4823().filter(account=>account.id!==targetAccountId);
}

function topupSourceOption472(account,date,month){
  const current=Number(accountBalance(account.id)||0);
  let projected=current;
  try{projected=Number(accountProjection279(account.id,month||date.slice(0,7))?.projected ?? current)}catch(_){ }
  return `<option value="${esc(account.id)}" data-name="${esc(account.name)}">${esc(account.name)} · 현재 ${signedWon279(current)} · 반영 후 ${signedWon279(projected)}</option>`;
}

function updateAnyTopupPreview472(){
  const form=document.getElementById('overdraftTopupForm');
  const select=document.getElementById('topupSourceAccount');
  const preview=document.getElementById('topupPreview');
  const amountEl=document.getElementById('topupAmount');
  if(!form||!select||!preview||!amountEl)return;
  const target=accountById(document.getElementById('topupTargetAccount')?.value||'');
  const source=accountById(select.value||'');
  const need=Math.max(0,Number(form.dataset.need||0));
  const amount=Math.max(0,parseMoney(amountEl.value||0));
  preview.innerHTML=`<b>${esc(target?.name||'받는 통장')}에 ${won(need||amount)} 보충 예정</b><br>`+
    `보내는 통장은 <strong>${esc(source?.name||'선택 안 됨')}</strong>입니다. `+
    `마이너스통장뿐 아니라 등록된 모든 통장에서 선택할 수 있으며, 완료 처리 전에는 실제 잔액에 반영되지 않습니다.`;
}

openOverdraftTopup280=function(targetAccountId,date,amount,month){
  installPlannedTransferSubmit364();
  const target=accountById(targetAccountId);
  const sources=allTopupSourceAccounts472(targetAccountId);
  if(!target)return;
  if(!sources.length){
    alert('이체 예정의 보내는 통장으로 사용할 다른 통장을 먼저 등록해주세요.');
    return;
  }
  const m=month||date.slice(0,7);
  const form=document.getElementById('overdraftTopupForm');
  if(!form)return;
  // 일반 통장도 허용하므로 기존 마이너스통장 한도 검사를 타지 않는 수기 이체예정 모드로 저장합니다.
  form.dataset.manual364='1';
  form.dataset.need=String(Math.max(0,Number(amount||0)));
  document.getElementById('topupTargetAccount').value=targetAccountId;
  document.getElementById('topupBillingMonth').value=m;
  document.getElementById('topupTargetName').value=target.name||'';
  document.getElementById('topupDate').value=date;
  document.getElementById('topupAmount').value=Number(amount||0).toLocaleString('ko-KR');
  document.getElementById('topupMemo').value=`${target.name||'통장'} 예정 출금 잔액 보충`;
  const sourceSelect=document.getElementById('topupSourceAccount');
  sourceSelect.innerHTML=sources.map(account=>topupSourceOption472(account,date,m)).join('');
  sourceSelect.onchange=updateAnyTopupPreview472;
  const amountInput=document.getElementById('topupAmount');
  amountInput.oninput=updateAnyTopupPreview472;
  updateAnyTopupPreview472();
  installMoneyInputs();
  openDialog('overdraftTopupModal');
};

// 카드값·고정지출·기타 예정출금의 부족 안내를 모두 같은 표현과 같은 전체통장 이체예정으로 통일합니다.
topupSuggestions280=function(accountId,month,p){
  const days=(p?.days||[]).filter(day=>Number(day.topupNeed||0)>0);
  if(!days.length)return '';
  const hasOther=allTopupSourceAccounts472(accountId).length>0;
  return days.map(day=>{
    const reason=(day.outflowLabels||[]).join('·')||(day.hasCard?'카드값':'예정 출금');
    const need=Math.max(0,Number(day.topupNeed||0));
    return `<div class="cash-warning-280 general-topup-282">`+
      `<b>${esc(day.date)} ${esc(reason)} 전에 다른 통장에서 ${won(need)} 추가 보충 필요</b>`+
      `<div class="source-note-281">마이너스통장뿐 아니라 등록된 다른 통장 전체에서 보내는 통장을 선택할 수 있습니다.</div>`+
      (hasOther?`<div class="topup-actions-280"><button type="button" class="small-btn primary" onclick='openOverdraftTopup280(${JSON.stringify(accountId)},${JSON.stringify(day.date)},${need},${JSON.stringify(month)})'>다른 통장에서 ${won(need)} 이체 예정 등록</button></div>`:`<div class="source-note-281">이체 예정에 사용할 다른 통장을 먼저 등록해주세요.</div>`)+
      `</div>`;
  }).join('');
};

// 기존 설명 문구 중 현재 화면에 남는 '다른 마이너스통장' 표현만 일반 통장 기준으로 정리합니다.
const overdraftMetricsBefore472=overdraftMetrics280;
overdraftMetrics280=function(account,projection){
  const html=overdraftMetricsBefore472(account,projection);
  return String(html||'')
    .replaceAll('다른 마이너스통장에서','다른 통장에서')
    .replaceAll('다른 마이너스통장의','다른 통장의')
    .replaceAll('다른 마이너스통장','다른 통장');
};

function forceVersion472(){
  document.title='가계부 50차';
  document.querySelectorAll('.version-pill').forEach(el=>el.textContent='50차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const p=box.querySelector('p');
    const b=box.querySelector('.badge');
    if(p)p.innerHTML='<b>가계부 50차</b>가 적용되어 있습니다. 예정 출금 잔액 보충 알림에서 마이너스통장만 제한하지 않고 등록된 전체 통장 중 보내는 통장을 선택해 이체예정을 등록할 수 있습니다.';
    if(b)b.textContent='현재 버전 50차';
  }
}

// 백업 내부 버전도 현재 차수로 맞춥니다.
if(typeof buildBackup27==='function'){
  const buildBackupBefore472=buildBackup27;
  buildBackup27=function(scope='all'){
    const data=buildBackupBefore472(scope);
    if(data&&typeof data==='object')data.backupVersion='47.16';
    return data;
  };
}
forceVersion472();
window.addEventListener('load',()=>setTimeout(()=>{forceVersion472();try{renderAll()}catch(_){ }},0));
;

/* ---- [129] v476-storage-cloud-budget-consistency-fix ---- */
// ===== 47.16차: 저장 즉시 반영 · 로컬 quota 무해화 · Firebase 저장 검증 · 예산 카드/상세 일치 =====

// 이전 차수에서 누적된 전체-state 안전백업 이력은 localStorage quota의 주원인이 될 수 있으므로 47.8에서 한 번 정리합니다.
try{pruneHeavyLocalBackups476()}catch(error){console.warn('47.8 로컬 저장공간 정리 실패',error)}

// 앞으로 자동 동기화 안전백업은 localStorage에 전체 state 복제본을 쌓지 않고 작은 메타정보만 남깁니다.
// 실제 기준자료는 Firebase, 사용자가 직접 저장한 JSON 백업은 파일로 유지합니다.
storeSyncBackup411=function(source,value){
  try{
    const counts=typeof stateCounts27==='function'?stateCounts27(value||state):{};
    localStorage.setItem('household_book_sync_backup_411',JSON.stringify({
      backupVersion:'47.8',createdAt:new Date().toISOString(),source:String(source||'동기화 전 자료'),counts
    }));
    return true;
  }catch(error){
    console.warn('47.8 동기화 메타 저장 실패',error);
    return false;
  }
};

// saveState의 핵심 순서: 메모리 state 변경 -> 화면 즉시 갱신 -> Firebase 저장 예약.
// 로컬 캐시는 보조수단이므로 용량부족이 생겨도 이 흐름을 절대 중단하지 않습니다.
const saveStateBefore476=saveState;
saveState=function(...args){
  try{
    return saveStateBefore476(...args);
  }catch(error){
    if(!isStorageQuota476(error))throw error;
    console.warn('47.8 saveState 로컬 quota 우회',error);
    try{renderAll()}catch(renderError){console.warn('47.8 quota 후 화면 갱신 오류',renderError)}
    try{scheduleCloudSave()}catch(saveError){console.warn('47.8 quota 후 Firebase 저장 예약 오류',saveError)}
    return false;
  }
};

// Firebase 서버에 "실제로 들어간 값"을 다시 읽어 검증한 뒤에만 최신자료 저장 완료로 표시합니다.

// 명시적인 전체/선택 백업 복원은 "복원한 파일"이 기준입니다.
// localStorage가 꽉 차도 화면 반영과 Firebase 복원을 계속하고, 로그인 중이면 서버 저장까지 확인합니다.
async function replaceCloudState476(candidate){
  if(!currentFirebaseUser||!firebaseDb)return null;
  const ref=cloudDocRef();if(!ref)throw new Error('Firebase 저장 위치를 찾지 못했습니다.');
  const normalized=normalizeState(candidate);
  const clientStamp=Date.now();
  let committed=null;
  cloudMasterWriting458=true;cloudWriteInFlight421=true;
  try{
    await firebaseDb.runTransaction(async transaction=>{
      const snap=await transaction.get(ref);
      const data=snap.exists?snap.data():{};
      const nextRevision=cloudRevision475(data)+1;
      const hash=stateHash421(normalized);
      const activity=typeof readLocalActivity461==='function'?readLocalActivity461():null;
      const payload={
        state:normalized,
        updatedAt:firebase.firestore.FieldValue.serverTimestamp(),
        clientUpdatedAt411:clientStamp,
        clientId:CLIENT_ID,
        email:currentFirebaseUser.email||'',
        [SYNC_REV_FIELD_421]:nextRevision,
        [SYNC_HASH_FIELD_421]:hash,
        [SYNC_WRITER_FIELD_421]:CLIENT_ID,
        [SYNC_GUARD_TIME_FIELD_421]:firebase.firestore.FieldValue.serverTimestamp()
      };
      if(activity?.at&&activity?.label){
        payload[CLOUD_ACTIVITY_FIELD_462]={at:Number(activity.at),label:String(activity.label),source:String(activity.source||''),clientId:CLIENT_ID,email:currentFirebaseUser.email||''};
        payload.lastActivityUpdatedAt462=firebase.firestore.FieldValue.serverTimestamp();
        if(typeof CLOUD_USER_ACTIVITY_FIELD_473!=='undefined')payload[CLOUD_USER_ACTIVITY_FIELD_473]={at:Number(activity.at),label:String(activity.label),source:String(activity.source||'user-action-473'),clientId:CLIENT_ID,email:currentFirebaseUser.email||'',...(activity.target?{target:activity.target}:{})};
      }
      transaction.set(ref,payload);
      committed={state:normalized,revision:nextRevision,hash,clientStamp};
    });
    setCloudBase475(committed.state,committed.revision,committed.hash);
    setLocalUpdatedAt411(clientStamp);
    localEditSerial475=Math.max(localEditSerial475+1,savedEditSerial475+1);
    savedEditSerial475=localEditSerial475;
    clearSyncDirty421();remoteWaiting475=null;
    try{markCloudSyncSuccess42(currentFirebaseUser)}catch(_){ }
    return committed;
  }finally{
    cloudWriteInFlight421=false;cloudMasterWriting458=false;
  }
}

importBackup=function(event){
  const file=event?.target?.files?.[0];if(!file)return;
  const reader=new FileReader();
  reader.onload=async()=>{
    try{
      const parsed=JSON.parse(reader.result);
      const wrapped=parsed?.backupFormat==='mapa-household-book';
      const payload=wrapped?parsed.state:parsed;
      const scope=wrapped?(parsed.backupScope||'all'):(parsed.backupScope||'all');
      if(!payload||typeof payload!=='object')throw new Error('백업 데이터가 비어 있습니다.');
      if(wrapped&&parsed.checksum!==checksum27(stableStringify27(payload)))throw new Error('검증코드가 맞지 않습니다. 파일이 손상되었을 수 있습니다.');

      // 복원 직전 현재 자료를 파일로 자동 보관합니다(localStorage를 더 점유하지 않음).
      const before=buildBackup27('all');
      download(`가계부_50차_복원전_자동백업_${today()}.json`,JSON.stringify(before,null,2));

      let candidate;
      if(scope==='all')candidate=normalizeState(payload);
      else{
        const merged=JSON.parse(JSON.stringify(state));
        Object.keys(payload).forEach(key=>merged[key]=payload[key]);
        candidate=normalizeState(merged);
      }
      const included=wrapped?(parsed.includedKeys||Object.keys(payload)):Object.keys(payload);
      for(const key of included){
        if(Array.isArray(payload[key])&&payload[key].length!==(candidate[key]||[]).length)throw new Error(`${key} 개수 검증 실패 (${payload[key].length} → ${(candidate[key]||[]).length})`);
        if(key==='monthlyBudgets'&&Object.keys(payload[key]||{}).length!==Object.keys(candidate[key]||{}).length)throw new Error('monthlyBudgets 개수 검증 실패');
      }

      state=candidate;
      sanitizeState27();
      safeStateLocalWrite476();
      renderAll();
      const actual=stateCounts27(state);

      if(currentFirebaseUser&&firebaseDb){
        setCloudStatus('syncing','백업 복원자료 Firebase 저장 중',currentFirebaseUser.email||'');
        await replaceCloudState476(state);
        const snap=await serverSnapshot475();
        if(!snap?.exists||stateHash421(normalizeState(snap.data()?.state||{}))!==stateHash421(normalizeState(state)))throw new Error('Firebase 복원값 검증에 실패했습니다.');
        applyServer475(snap.data(),'백업 복원 Firebase 검증');
        setCloudStatus('online','백업 복원 완료 · Firebase 저장 확인',currentFirebaseUser.email||'');
      }else{
        scheduleCloudSave();
      }

      alert(`백업 복원 완료 (${scope==='all'?'전체 교체':'선택 영역 병합'})\n복원 전 자료는 자동 백업 파일로 저장했습니다.\n통장 ${actual.accounts}개 · 카드 ${actual.cards}개 · 거래 ${actual.purchases+actual.cashflows}건`);
    }catch(error){
      console.error('47.8 백업 복원 오류',error);
      alert('백업을 불러오지 못했습니다: '+(error.message||'알 수 없는 오류'));
    }finally{
      if(event?.target)event.target.value='';
    }
  };
  reader.readAsText(file,'utf-8');
};

// 상단 "n월 n일까지 남은 예산"과 클릭 후 상세가 서로 다른 범위를 계산하던 문제를 통일합니다.
function budgetContext476(month=''){
  const m=month||document.getElementById('mainMonth')?.value||currentMonth();
  const exact=typeof selectedExactDate361==='function'?selectedExactDate361('mainMonth'):'';
  const dateBound=Boolean(exact&&String(exact).slice(0,7)===m);
  const metrics=dateBound?(mainDateMetrics361()||budgetMetrics27(m)):budgetMetrics27(m);
  return {month:m,exact:dateBound?exact:'',metrics};
}
function budgetRowsForContext476(type,month,fundId='',exact=''){
  let rows=type==='purpose'?(typeof purposeBudgetRows413==='function'?purposeBudgetRows413(month,fundId):budgetUsageRows412(month,'purpose')):budgetUsageRows412(month,'personal');
  if(exact)rows=rows.filter(row=>String(row.date||'')<=exact);
  return rows;
}
showBudgetUsageDetail413=function(type='personal',month='',fundId=''){
  const ctx=budgetContext476(month);
  const m=ctx.month,metrics=ctx.metrics,exact=ctx.exact;
  const rows=budgetRowsForContext476(type,m,fundId,exact);
  const total=rows.reduce((sum,row)=>sum+Number(row.budgetImpact412||0),0);
  const body=document.getElementById('monthlyDetailBody');
  const summary=document.getElementById('monthlyDetailSummary');
  const title=document.getElementById('monthlyDetailTitle');
  const prefix=exact?`${Number(m.slice(5,7))}월 ${Number(exact.slice(8))}일까지`:`${Number(m.slice(5,7))}월`;
  if(type==='purpose'){
    const fund=fundId&&typeof purposeFundById==='function'?purposeFundById(fundId):null;
    const details=metrics.purposeFundDetails||metrics.purposeDetails||[];
    const available=fundId?Number(details.find(item=>item.id===fundId)?.available||0):Number(metrics.purposeAvailableTotal||0);
    title.textContent=`${prefix} ${fund?.name||'목적자금'} 사용내역`;
    summary.innerHTML=`사용 <b>${won(total)}</b> · 목적자금(장부) <b class="${available<0?'negative':'positive'}">${signedWon273(available)}</b> · ${rows.length}건`;
  }else{
    title.textContent=`${prefix} 내 생활비 사용내역`;
    summary.innerHTML=`예산 <b>${won(metrics.budgetBase)}</b> · 사용 <b>${won(total)}</b> · 남음 <b class="${metrics.remainingBudget<0?'negative':'positive'}">${signedWon273(metrics.remainingBudget)}</b> · ${rows.length}건`;
  }
  body.innerHTML=budgetUsageTable412(rows);
  openDialog('monthlyDetailModal');
};

showBudgetOverview413=function(month=''){
  const ctx=budgetContext476(month);
  const m=ctx.month,s=ctx.metrics,exact=ctx.exact;
  const body=document.getElementById('monthlyDetailBody');
  const summary=document.getElementById('monthlyDetailSummary');
  const title=document.getElementById('monthlyDetailTitle');
  const prefix=exact?`${Number(m.slice(5,7))}월 ${Number(exact.slice(8))}일까지`:`${Number(m.slice(5,7))}월`;
  title.textContent=`${prefix} 예산 상세`;
  const details=s.purposeFundDetails||s.purposeDetails||[];
  const rows=[
    detailActionRow277('내 예산 기준',s.budgetBase,s.hasBudget?'직접 설정한 월 예산':'별도 설정 전: 해당 월 소득 자동 적용','setBudget',''),
    detailActionRow277('내 생활비 사용',-s.personalSpent,exact?'선택일까지 예산에 반영된 카드·통장 지출':'카드·통장 지출 중 내 생활비 예산에 반영된 거래','personalUsage413',''),
    detailActionRow277('저축 배정(고정·일회성)',-s.savingsPlanned,exact?'선택일까지 예정된 고정저축':'저축은 소비와 별도로 내 예산에서 차감','recurringTab',''),
    detailActionRow277('내 생활비 남음',s.remainingBudget,'내 예산 기준 - 생활비 사용 - 저축 배정','personalUsage413',''),
    detailActionRow277('목적자금 사용',-s.purposeSpentTotal,exact?'선택일까지 목적자금 사용 합계':'등록된 모든 목적자금의 이번 달 사용 합계','purposeUsage413',''),
    detailActionRow277('목적자금(장부)',s.purposeAvailableTotal,'등록된 목적자금의 장부 기준 사용 가능 금액 합계','purposeUsage413',''),
    ...details.map(fund=>detailActionRow277(`목적자금 · ${fund.name}`,fund.available,`${prefix} 사용 ${won(fund.used)} · 매월 ${won(fund.monthlyAmount)} · ${fund.carryover==='carry'?'잔액 이월':'매월 초기화'}${fund.active?'':' · 일시정지'}`,'purposeFundUsage413',fund.id))
  ];
  summary.innerHTML=`내 생활비 남음 <b style="white-space:nowrap" class="${s.remainingBudget<0?'negative':'positive'}">${signedWon273(s.remainingBudget)}</b> · 목적자금(장부) <b style="white-space:nowrap" class="${s.purposeAvailableTotal<0?'negative':'positive'}">${signedWon273(s.purposeAvailableTotal)}</b>`;
  body.innerHTML=rows.join('');
  openDialog('monthlyDetailModal');
};

// 설정 문구/버전 최종 고정
function forceVersion476(){
  document.title='가계부 50차';
  document.querySelectorAll('.version-pill').forEach(el=>el.textContent='50차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const p=box.querySelector('p'),b=box.querySelector('.badge');
    if(p)p.innerHTML='<b>가계부 50차</b>가 적용되어 있습니다. Firebase를 기준자료로 사용하며 로컬 저장공간이 부족해도 입력·수정·삭제와 화면 갱신, 클라우드 저장이 중단되지 않습니다.';
    if(b)b.textContent='현재 버전 50차';
  }
}
forceVersion476();
window.addEventListener('load',()=>setTimeout(forceVersion476,0));
[250,700,1500,3200,7000,13000,22000].forEach(delay=>setTimeout(forceVersion476,delay));
;

