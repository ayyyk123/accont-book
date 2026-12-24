/*! 가계부 스크립트: 15-card-performance-manual — 수기 카드사용 실적 누락 방지(v467) */
/* ---- [123] v467-card-performance-manual-purchase-fix ---- */
// 카드 실적은 "해당 월에 실제 입력된 모든 카드사용" + "승인 완료된 실적반영 고정지출"을 현재 실적으로 계산합니다.
// 아직 승인 전인 실적반영 고정지출만 예상 실적에 추가합니다.
function cardPerformanceMoney467(value){
  if(typeof value==='number')return Number.isFinite(value)?Math.max(0,value):0;
  if(typeof parseMoney==='function'){
    const parsed=parseMoney(value??0);
    return Number.isFinite(parsed)?Math.max(0,parsed):0;
  }
  const parsed=Number(String(value??'').replace(/[^0-9.-]/g,''));
  return Number.isFinite(parsed)?Math.max(0,parsed):0;
}
function cardPerformancePurchaseAmount467(purchase){
  const direct=cardPerformanceMoney467(purchase?.totalAmount);
  if(direct>0)return direct;
  return (purchase?.schedules||[]).reduce((sum,row)=>sum+cardPerformanceMoney467(row?.amount),0);
}
function cardPerformanceData464(month){
  const byCard=new Map((state.cards||[]).map(card=>[card.id,{
    card,
    current:0,
    pendingFixed:0,
    includedFixed:[],
    excludedFixed:[]
  }]));

  // 1) 실제 카드사용: 수기로 입력한 일반 카드사용은 승인 여부와 관계없이 사용일 기준으로 즉시 현재 실적에 포함.
  // 2) 카드 고정지출: 승인 확인 완료 + 실적반영 설정일 때만 현재 실적에 포함.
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
    }
    byCard.get(cardId).current+=amount;
  });

  // 아직 승인되지 않은 카드 고정지출 중 실적 반영 항목만 예상치에 추가.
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

// 카드 사용 입력/수정 직후와 클라우드 최신자료 적용 직후에도 실적 화면을 즉시 다시 그립니다.
document.getElementById('purchaseForm')?.addEventListener('submit',()=>{
  setTimeout(()=>{try{renderCardPerformance464()}catch(error){console.warn('46.7 카드 실적 갱신 오류',error)}},0);
});

const renderAllBefore467=renderAll;
renderAll=function(...args){
  const result=renderAllBefore467.apply(this,args);
  try{renderCardPerformance464()}catch(error){console.warn('46.7 카드 실적 렌더 오류',error)}
  return result;
};

if(typeof applyCloudMaster458==='function'){
  const applyCloudMasterBefore467=applyCloudMaster458;
  applyCloudMaster458=function(...args){
    const result=applyCloudMasterBefore467.apply(this,args);
    if(result)setTimeout(()=>{try{renderCardPerformance464()}catch(_){ }},0);
    return result;
  };
}

// 현재 백업 차수도 실제 앱 차수와 일치시킵니다.
if(typeof buildBackup27==='function'){
  const buildBackupBefore467=buildBackup27;
  buildBackup27=function(scope='all'){
    const data=buildBackupBefore467(scope);
    if(data&&typeof data==='object')data.backupVersion='47.16';
    return data;
  };
}

function forceVersion467(){
  document.title='가계부 48.52차';
  document.querySelectorAll('.version-pill').forEach(el=>el.textContent='48.52차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const p=box.querySelector('p'),b=box.querySelector('.badge');
    if(p)p.innerHTML='<b>가계부 48.52차</b>가 적용되어 있습니다. 카드별 실적현황에 수기로 입력한 실제 카드사용도 사용일 기준 현재 실적에 즉시 반영되고, 실적반영 고정지출은 승인완료/예정 상태에 따라 현재·예상 실적으로 구분됩니다.';
    if(b)b.textContent='현재 버전 48.52차';
  }
}
forceVersion467();
window.addEventListener('load',()=>setTimeout(()=>{forceVersion467();try{renderCardPerformance464()}catch(_){ }},0));
[800,1800,3600].forEach(delay=>setTimeout(forceVersion467,delay));
;

