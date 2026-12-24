/* 49차(boot2): 잠금 확인·서버 최신자료 확인 오버레이가 떠 있는 동안에는 화면 그리기를 보류한다.
   - 47.83의 bootRenderers484와 같은 방식(오버레이가 보이는 동안 렌더 생략 → 서버 확인 후 safeFinalRender407이 전체를 한 번에 그림)을
     파싱 중 top-level renderAll() 호출과 직접 호출되는 render* 함수까지 넓힌 것.
   - 계산식·state 변경(ensure·repair·migrate·saveState·syncRecurringCashflows)·이벤트 로직은 건드리지 않는다.
   - 서버 확인이 끝나 releaseBoot483가 오버레이를 숨기려 할 때(hidden=true)는 safeFinalRender407의 전체 렌더가 끝난 직후로 숨김을 미뤄,
     빈 화면이 잠깐 보이는 일 없이 렌더가 끝난 화면과 함께 오버레이가 사라지게 합니다. (최대 3초 안전장치) */
(function(){
  'use strict';
  if(window.__bootHold4900Installed)return;
  window.__bootHold4900Installed=true;
  // 최종 부팅 렌더(safeFinalRender407 → renderAll 전체 체인 / performRender4805)에서 반드시 다시 호출되는
  // 화면 전용 렌더 함수만 보류 대상으로 둡니다.
  const NAMES=[
    'renderAll','safeFinalRender407',
    'renderSelectors','renderTop','renderPurchases','renderPayments','renderAccounts','renderRecurring',
    'renderDebts','renderCards','renderBudget','renderCategoryManager','renderStatistics',
    'renderGlobalSearch','renderFavorites','renderAssetAssistant','renderPurchaseCalendar','renderLoans',
    'renderRecurringMonthSummary27','renderBackupProof27','renderRecurringCalendar300','renderAccountHistory364',
    'renderTransferReminder365','renderInvestments353','renderInvestmentExpenses388','renderInvestmentExpenses404',
    'renderInvestmentExpenses405','renderInvestmentExpenses409','renderBudgetHistory402','renderSavings491',
    'renderCardPerformance464','renderRecurringTransfers4746','renderAutoFunding4734',
    'renderPlannedIncomeBudgetPreview437','renderFixedRecurringReminder422','renderBudgetRolloverReminder401',
    'refreshAll310'
  ];
  const hiddenDesc=Object.getOwnPropertyDescriptor(HTMLElement.prototype,'hidden');
  let ov=null;
  let released=false;       // releaseBoot483가 hidden=true를 요청한 뒤부터 렌더 허용
  let hidePending=false;    // 오버레이 숨김 요청됨(safeFinalRender407의 전체 렌더 뒤에 실제로 숨김)
  let hideApplied=false;    // 실제로 hidden=true 적용 완료
  let finalRenderActive=false;
  let forceTimer=null;
  let timer=null;
  function overlay(){return ov||document.getElementById('verifiedBoot483')}
  function holding(){
    const o=overlay();
    if(!o)return false;
    if(!released)return !o.hidden;
    if(hidePending&&!hideApplied)return !finalRenderActive;
    return false;
  }
  function hideNow(){
    if(hideApplied||!ov)return;
    hideApplied=true;
    if(forceTimer){clearTimeout(forceTimer);forceTimer=null}
    try{hiddenDesc.set.call(ov,true)}catch(_){ov.hidden=true}
    renderStatsOnce();
    // 47.76의 refresh4751(300/1200/3000ms)이 48.10의 '현금·상품권 접기' 장식을 되돌리는 타이머라서,
    // 부팅이 빨라지면 그 타이머가 마지막 렌더 뒤에 실행됩니다. 마지막 타이머 뒤에 통장 화면만 한 번 더 그려 장식을 유지합니다.(값 계산·저장 없음)
    setTimeout(function(){try{if(typeof window.renderAccounts==='function')window.renderAccounts()}catch(_){}},3100);
  }
  // 47.83 이후 부팅 중 renderStatistics는 '분류·통계' 탭이 열려 있을 때만 그려집니다.
  // 보류 전에는 파싱 중 레이어가 통계 패널을 한 번 그려 두었으므로, 그와 같은 초기 상태를 맞춰 둡니다.
  function renderStatsOnce(){
    try{
      const panel=document.getElementById('statistics');
      if(!panel)return;
      const wasActive=panel.classList.contains('active');
      if(!wasActive)panel.classList.add('active');
      try{if(typeof window.renderStatistics==='function')window.renderStatistics()}finally{if(!wasActive)panel.classList.remove('active')}
    }catch(_){}
  }
  function wrapAll(){
    for(let i=0;i<NAMES.length;i++){
      const name=NAMES[i],cur=window[name];
      if(typeof cur!=='function'||cur.__bootHold4900)continue;
      let wrapped;
      if(name==='safeFinalRender407'){
        wrapped=function(){
          const o=overlay();
          if(o&&!released&&!o.hidden){window.__bootHoldSkipped4900=(window.__bootHoldSkipped4900||0)+1;return}
          if(hidePending&&!hideApplied){
            finalRenderActive=true;
            try{return cur.apply(this,arguments)}
            finally{finalRenderActive=false;if(hidePending&&!hideApplied)hideNow()}
          }
          return cur.apply(this,arguments);
        };
      }else{
        wrapped=function(){
          if(holding()){
            window.__bootHoldSkipped4900=(window.__bootHoldSkipped4900||0)+1;
            return;
          }
          return cur.apply(this,arguments);
        };
      }
      wrapped.__bootHold4900=true;
      wrapped.__bootHoldOriginal4900=cur;
      try{window[name]=wrapped}catch(_){}
    }
  }
  function bindOverlay(){
    ov=document.getElementById('verifiedBoot483');
    if(!ov){timer=setTimeout(bindOverlay,0);return}
    if(ov.hidden){released=true;hideApplied=true;hidePending=true;tick();return}
    try{
      Object.defineProperty(ov,'hidden',{
        configurable:true,enumerable:true,
        get(){return hiddenDesc.get.call(this)},
        set(value){
          if(value&&!hideApplied){
            if(!hidePending){
              hidePending=true;released=true;
              // 어떤 이유로든 렌더가 끝나지 않아도 3초 뒤에는 오버레이를 숨깁니다.
              forceTimer=setTimeout(hideNow,3000);
            }
            return;
          }
          hiddenDesc.set.call(this,value);
        }
      });
    }catch(_){released=true}
    tick();
  }
  function tick(){
    timer=null;
    if(!ov)return;
    wrapAll();
    if(holding()||(hidePending&&!hideApplied))timer=setTimeout(tick,0);
    else if(!released&&ov.hidden){released=true}
  }
  bindOverlay();
})();
