/*! 가계부 스크립트: 24-stats-detail-expand — 분류,통계 탭 '상세 통계'의 소분류 요약 줄을 눌러 개별 거래 내역을 펼쳐 보고,
   거래 줄을 누르면 해당 거래의 실제 수정 창을 바로 엽니다.
   - 집계·계산식·Firebase 경로·저장 키는 변경하지 않습니다.
   - 상세 통계가 합산에 쓴 바로 그 항목 배열(groupStats의 sub.items)을 그대로 펼쳐 보여 금액·건수 0원 오차를 보장합니다.
   - 기존 01-core의 기간/그래프 변경 리스너는 옛 표 렌더러를 직접 가리키고 있어, 변경 뒤 최신 312 상세 렌더를 한 번 더 그립니다. */
(function(){
  'use strict';
  if(window.__statsDetailExpand4902)return;
  window.__statsDetailExpand4902=true;

  var expandedKeys=new Set();
  var lastContext4902='';

  function attr4902(value){
    return String(value||'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }
  function range4902(){
    try{ if(typeof statsCache312!=='undefined'&&statsCache312&&statsCache312.range)return statsCache312.range; }catch(_){}
    try{ return typeof getStatsRange==='function'?getStatsRange():null; }catch(_){ return null; }
  }
  function dateLabel4902(ymd){
    var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd||''));
    if(!m)return String(ymd||'');
    var range=range4902();
    var multiYear=Boolean(range&&range.start&&range.end&&String(range.start).slice(0,4)!==String(range.end).slice(0,4));
    return multiYear?(m[1]+'. '+Number(m[2])+'. '+Number(m[3])+'.'):(Number(m[2])+'. '+Number(m[3])+'.');
  }
  function sourceRow4902(item){
    if(!item||!item.id)return {kind:'',id:'',row:null};
    var kind=item.kind==='purchase'?'purchase':item.kind==='cashflow'?'cashflow':'';
    if(!kind)return {kind:'',id:'',row:null};
    var list=kind==='purchase'?(state.purchases||[]):(state.cashflows||[]);
    var row=list.find(function(x){return x&&x.id===item.id;})||null;
    return {kind:kind,id:item.id,row:row};
  }
  function txView4902(item){
    var src=sourceRow4902(item);
    var row=src.row;
    var title=String((row?(row.merchant||row.description):'')||item.title||'').trim()||'내역';
    var method='';
    if(src.kind==='purchase'){
      var card=row&&typeof cardById==='function'?cardById(row.cardId):null;
      method='카드 · '+(card&&card.name?card.name:'카드 미지정');
    }else if(src.kind==='cashflow'){
      var acc=row&&typeof accountById==='function'?accountById(row.accountId):null;
      method='통장 · '+(acc&&acc.name?acc.name:'통장 미지정');
    }
    var memo=String((row&&row.memo)||'').trim();
    var editable=Boolean(src.kind&&src.id&&row);
    return {kind:src.kind,id:src.id,title:title,method:method,memo:memo,editable:editable,date:item.date||'',amount:Number(item.amount||0)};
  }

  // ── 1) 상세 통계 행에 '합산에 쓴 그 항목들(items)'을 그대로 붙입니다. ──
  function statsDetailRows4902(groups,type,total){
    var byKey=new Map();
    (groups||[]).forEach(function(group){
      (group.subs||[]).forEach(function(sub){
        byKey.set(group.name+'\u0000'+sub.name,Array.isArray(sub.items)?sub.items:[]);
      });
    });
    return (groups||[]).flatMap(function(group){
      return (group.subs||[]).map(function(sub){
        return {
          type:type,icon:group.icon,major:group.name,sub:sub.name,
          count:sub.count,amount:sub.amount,rate:total?sub.amount/total*100:0,
          items:byKey.get(group.name+'\u0000'+sub.name)||[]
        };
      });
    });
  }
  window.statsDetailRows312=statsDetailRows4902;

  function txRowHtml4902(item){
    var tx=txView4902(item);
    var memoHtml=tx.memo?'<span class="stats-tx-memo-4902" title="'+attr4902(tx.memo)+'">메모 · '+esc(tx.memo)+'</span>':'';
    var stateLabel=tx.editable?'누르면 수정 창이 열립니다.':'바로 수정할 수 없는 내역입니다.';
    return '<div class="stats-tx-4902'+(tx.editable?'':' is-static-4902')+'" role="button" tabindex="0"'
      +' data-stats-tx-4902="1" data-stats-tx-kind-4902="'+attr4902(tx.kind)+'" data-stats-tx-id-4902="'+attr4902(tx.id)+'"'
      +' title="'+stateLabel+'">'
      +'<span class="stats-tx-date-4902">'+esc(dateLabel4902(tx.date))+'</span>'
      +'<span class="stats-tx-main-4902">'
        +'<span class="stats-tx-line-4902"><b class="stats-tx-title-4902">'+esc(tx.title)+'</b>'
        +(tx.method?'<i class="stats-tx-method-4902">'+esc(tx.method)+'</i>':'')+'</span>'
        +memoHtml
      +'</span>'
      +'<span class="stats-tx-amount-4902">'+won(tx.amount)+'</span>'
      +'<button type="button" class="stats-tx-edit-4902" tabindex="-1" aria-label="'+attr4902(tx.title+' '+won(tx.amount)+' 수정')+'">수정</button>'
      +'</div>';
  }

  function statsDetailHtml4902(rows){
    if(!rows.length)return '<div class="empty">선택한 조건의 상세 통계가 없습니다.</div>';
    var range=range4902();
    var selection='';
    try{ selection=typeof statsSelection312!=='undefined'?JSON.stringify(statsSelection312):''; }catch(_){}
    var ctx=String(range&&range.start||'')+'|'+String(range&&range.end||'')+'|'+selection;
    if(ctx!==lastContext4902){lastContext4902=ctx;expandedKeys.clear();}

    return '<div class="stats-detail-list-312 stats-acc-list-4902">'+rows.map(function(row){
      var key=encodeURIComponent(row.type+'|'+row.major+'|'+row.sub);
      var open=expandedKeys.has(key);
      var items=Array.isArray(row.items)?row.items:[];
      var sorted=items.slice().sort(function(a,b){return String(b&&b.date||'').localeCompare(String(a&&a.date||''));});
      var body='';
      if(open){
        body='<div class="stats-acc-body-4902">'
          +'<div class="stats-acc-note-4902"><span>개별 내역 '+items.length+'건 · 합계 '+won(row.amount)+'</span><span class="stats-acc-hint-4902">거래 줄을 누르면 수정 창이 열립니다</span></div>'
          +(items.length?'<div class="stats-tx-list-4902">'+sorted.map(txRowHtml4902).join('')+'</div>'
            :'<div class="stats-tx-empty-4902">표시할 개별 내역이 없습니다.</div>')
          +'</div>';
      }
      return '<div class="stats-acc-item-4902'+(open?' is-open-4902':'')+'">'
        +'<button type="button" class="stats-acc-head-4902" data-stats-acc-head-4902="'+attr4902(key)+'" aria-expanded="'+(open?'true':'false')+'"'
        +' title="'+(open?'접기':'개별 내역 펼쳐 보기')+'">'
          +'<span class="stats-acc-chev-4902" aria-hidden="true">▸</span>'
          +'<span class="stats-detail-title-312"><span class="badge '+(row.type==='income'?'income':'expense')+'">'+(row.type==='income'?'소득':'소비')+'</span> '+esc(row.icon)+' '+esc(row.major)+' · '+esc(row.sub)+'</span>'
          +'<span class="stats-detail-meta-312">'+row.count+'건 · 해당 '+(row.type==='income'?'소득':'소비')+' 비중 '+row.rate.toFixed(1)+'%</span>'
          +'<span class="stats-detail-amount-312">'+won(row.amount)+'</span>'
        +'</button>'
        +body
      +'</div>';
    }).join('')+'</div>';
  }
  window.statsDetailHtml312=statsDetailHtml4902;

  // ── 2) 펼치기/접기 + 거래 줄 클릭 → 실제 수정 창 ──
  function rerenderDetail4902(){
    try{ if(typeof renderSelectedStatsDetail312==='function')renderSelectedStatsDetail312(); }catch(error){ console.warn('상세 통계 다시 그리기 실패',error); }
  }
  function toggleStatsAcc4902(key){
    if(!key)return;
    if(expandedKeys.has(key))expandedKeys.delete(key);else expandedKeys.add(key);
    rerenderDetail4902();
  }
  window.toggleStatsAcc4902=toggleStatsAcc4902;

  function openStatsTxEdit4902(kind,id){
    if(!kind||!id){
      alert('이 항목은 자동으로 집계된 내역이라 바로 수정할 수 없어요.');
      return false;
    }
    var list=kind==='purchase'?(state.purchases||[]):kind==='cashflow'?(state.cashflows||[]):null;
    var row=list?(list.find(function(x){return x&&x.id===id;})||null):null;
    if(!row){
      alert('이 거래를 찾을 수 없어요.\n이미 삭제됐거나 다른 기기에서 정리된 항목이라 수정 창을 열 수 없어요.');
      return false;
    }
    try{
      if(kind==='purchase'&&typeof editPurchase==='function')editPurchase(id);
      else if(kind==='cashflow'&&typeof editCashflow==='function')editCashflow(id);
      else{alert('이 항목은 바로 수정 창을 열 수 없어요. 해당 내역에서 확인해 주세요.');return false;}
    }catch(error){
      console.warn('상세 통계 거래 수정 창 열기 실패',error);
      alert('이 항목은 바로 수정 창을 열 수 없어요. 해당 내역에서 확인해 주세요.');
      return false;
    }
    // 수정 창이 실제로 열리지 않는 특수 행이면 오류 없이 안전하게 안내만 합니다.
    setTimeout(function(){
      try{
        if(!document.querySelector('dialog[open]'))alert('이 항목은 바로 수정 창을 열 수 없어요. 해당 내역에서 확인해 주세요.');
      }catch(_){ }
    },60);
    return true;
  }
  window.openStatsTxEdit4902=openStatsTxEdit4902;

  var detailEl=document.getElementById('statsDetail');
  if(detailEl){
    detailEl.addEventListener('click',function(event){
      var target=event.target;
      if(!target||!target.closest)return;
      var head=target.closest('[data-stats-acc-head-4902]');
      if(head&&detailEl.contains(head)){event.preventDefault();toggleStatsAcc4902(head.getAttribute('data-stats-acc-head-4902')||'');return;}
      var tx=target.closest('[data-stats-tx-4902]');
      if(tx&&detailEl.contains(tx)){
        event.preventDefault();
        openStatsTxEdit4902(tx.getAttribute('data-stats-tx-kind-4902')||'',tx.getAttribute('data-stats-tx-id-4902')||'');
      }
    });
    detailEl.addEventListener('keydown',function(event){
      if(event.key!=='Enter'&&event.key!==' ')return;
      var target=event.target;
      if(!target||!target.closest)return;
      if(target.closest('button'))return; // 기본 버튼 클릭 동작에 맡김
      var tx=target.closest('[data-stats-tx-4902]');
      if(tx&&detailEl.contains(tx)){
        event.preventDefault();
        openStatsTxEdit4902(tx.getAttribute('data-stats-tx-kind-4902')||'',tx.getAttribute('data-stats-tx-id-4902')||'');
      }
    });
  }

  // ── 3) 기간/그래프 변경 뒤 최신 상세 렌더러로 한 번 더 그리기 ──
  // 01-core의 change 리스너는 옛 표(statsDetailHtml)를 직접 가리켜, 월·연도·기간·그래프를 바꾸면
  // 상세 통계가 예전 표로 돌아갔습니다. 나중에 등록된 이 리스너가 최신 312 상세(펼쳐 보기)로 마무리합니다.
  ['statsMonth','statsYear','statsStart','statsEnd','statsChartType'].forEach(function(id){
    var el=document.getElementById(id);
    if(!el)return;
    el.addEventListener('change',function(){
      try{ if(typeof renderStatistics==='function')renderStatistics(); }catch(error){ console.warn('통계 기간 변경 다시 그리기 실패',error); }
    });
  });
  // ── 4) 대분류·전체 상세를 고르면 '대분류·소분류 상세 통계' 접힌 구역을 펼쳐 보여 줍니다 ──
  function expandStatsDetailSection4902(){
    try{
      var detail=document.getElementById('statsDetail');
      var box=detail&&detail.closest?detail.closest('.collapsible-320'):null;
      if(box&&box.classList.contains('collapsed-320')&&typeof applyCollapsed320==='function')applyCollapsed320(box,false,{save:false});
    }catch(error){ console.warn('상세 통계 구역 펼치기 실패',error); }
  }
  ['showStatsMajorDetail312','showStatsMajorDetail313','showStatsAllDetail312','showStatsAllDetail313'].forEach(function(name){
    var before=window[name];
    if(typeof before!=='function'||before.__statsExpandWrap4902)return;
    var wrapped=function(){ expandStatsDetailSection4902(); return before.apply(this,arguments); };
    wrapped.__statsExpandWrap4902=true;
    window[name]=wrapped;
  });
})();
;
