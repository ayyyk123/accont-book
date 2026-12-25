/*! 가계부 스크립트: 06-investments — 투자 관리·통장/현금 연동·평가 필터·투자 탭(v353~v357) */
/* ---- [28] v353-investment-deposit-script ---- */
// ===== 35.3차: 투자 관리 + 소득 제외 통장 입금 =====

// ── 상태 확장 ──
function normalizeInvestment353(item={}){
  return {
    id:item.id||uid('investment'),
    investmentType:['auction','stock','other'].includes(item.investmentType)
      ?item.investmentType
      :'other',
    name:item.name||'투자',
    principal:Math.max(0,Number(item.principal||0)),
    currentValue:Math.max(0,Number(item.currentValue||0)),
    recoveredAmount:Math.max(0,Number(item.recoveredAmount||0)),
    startDate:item.startDate||'',
    status:item.status==='closed'?'closed':'active',
    memo:item.memo||''
  };
}

function ensure353State(){
  state.investments=Array.isArray(state.investments)
    ?state.investments.map(normalizeInvestment353)
    :[];
  state.cashflows=Array.isArray(state.cashflows)?state.cashflows:[];
}

const normalizeStateBefore353=normalizeState;
normalizeState=function(raw){
  const normalized=normalizeStateBefore353(raw);
  const rawCashflows=Array.isArray(raw?.cashflows)?raw.cashflows:[];
  const rawById=new Map(rawCashflows.map(item=>[item.id,item]));

  normalized.cashflows=(normalized.cashflows||[]).map(flow=>{
    const source=rawById.get(flow.id)||{};
    if(source.type!=='deposit')return flow;

    return {
      ...flow,
      type:'deposit',
      targetAccountId:'',
      majorCategory:'',
      subCategory:'',
      majorCategoryId:'',
      subCategoryId:'',
      budgetSource:'personal',
      excludeFromIncome:true
    };
  });

  normalized.investments=(Array.isArray(raw?.investments)
    ?raw.investments
    :[]
  ).map(normalizeInvestment353);

  return normalized;
};

// 이미 로딩된 현재 상태에도 새 필드를 복원
try{
  const raw353=JSON.parse(localStorage.getItem(STORE_KEY)||'null');
  if(raw353){
    const rawFlows=Array.isArray(raw353.cashflows)?raw353.cashflows:[];
    const rawById=new Map(rawFlows.map(item=>[item.id,item]));
    state.cashflows=(state.cashflows||[]).map(flow=>{
      const source=rawById.get(flow.id)||{};
      return source.type==='deposit'
        ?{
          ...flow,
          type:'deposit',
          targetAccountId:'',
          majorCategory:'',
          subCategory:'',
          majorCategoryId:'',
          subCategoryId:'',
          budgetSource:'personal',
          excludeFromIncome:true
        }
        :flow;
    });
    state.investments=(Array.isArray(raw353.investments)
      ?raw353.investments
      :[]
    ).map(normalizeInvestment353);
  }
}catch(error){
  console.warn('35.3 상태 확장 복원 실패',error);
}
ensure353State();

const sanitizeStateBefore353=sanitizeState27;
sanitizeState27=function(){
  sanitizeStateBefore353();
  ensure353State();
};

const saveStateBefore353=saveState;
saveState=function(){
  ensure353State();
  saveStateBefore353();
};

// ── 통장 입금: 통장잔액에는 반영하지만 소득에는 포함하지 않음 ──
const accountBalanceBefore353=accountBalance;
accountBalance=function(id){
  const base=accountBalanceBefore353(id);
  const deposits=(state.cashflows||[])
    .filter(flow=>
      flow.type==='deposit'&&
      flow.accountId===id&&
      (flow.date||'')<=today()
    )
    .reduce((sum,flow)=>sum+Number(flow.amount||0),0);
  return base+deposits;
};

const updateCashflowUIBefore353=updateCashflowUI;
updateCashflowUI=function(majorId='',subId=''){
  const type=document.getElementById('cashflowType')?.value||'income';

  if(type!=='deposit'){
    updateCashflowUIBefore353(majorId,subId);
    const description=document.getElementById('cashflowDescription');
    if(description){
      description.placeholder=
        type==='income'
          ?'예: 급여, 부수입'
          :type==='expense'
            ?'예: 관리비, 현금 지출'
            :'예: 생활비 통장 이동';
    }
    return;
  }

  const title=document.getElementById('cashflowModalTitle');
  const sourceLabel=document.getElementById('sourceAccountLabel');
  const targetWrap=document.getElementById('targetAccountWrap');
  const target=document.getElementById('cashflowTarget');
  const budgetWrap=document.getElementById('cashflowBudgetSourceWrap');
  const majorWrap=document.getElementById('cashflowMajorWrap');
  const subWrap=document.getElementById('cashflowSubWrap');
  const major=document.getElementById('cashflowMajor');
  const sub=document.getElementById('cashflowSub');
  const description=document.getElementById('cashflowDescription');

  if(title)title.textContent='통장 입금 입력';
  if(sourceLabel)sourceLabel.textContent='입금 통장';
  if(targetWrap)targetWrap.style.display='none';
  if(target)target.required=false;
  if(budgetWrap)budgetWrap.style.display='none';
  if(majorWrap)majorWrap.style.display='none';
  if(subWrap)subWrap.style.display='none';
  if(major)major.required=false;
  if(sub)sub.required=false;
  if(description)description.placeholder='예: 투자금 회수, 계좌 보충, 원금 반환';
};

const openCashflowModalBefore353=openCashflowModal;
openCashflowModal=function(type='income'){
  if(type!=='deposit')return openCashflowModalBefore353(type);

  if(!state.accounts.length){
    alert('입금받을 통장을 먼저 등록해주세요.');
    openAccountModal();
    return;
  }

  const form=document.getElementById('cashflowForm');
  form?.reset();
  document.getElementById('cashflowId').value='';
  document.getElementById('cashflowType').value='deposit';
  document.getElementById('cashflowDate').value=today();
  renderSelectors();
  updateCashflowUI();
  openDialog('cashflowModal');
  installMoneyInputs();
};

const editCashflowBefore353=editCashflow;
editCashflow=function(id){
  const flow=state.cashflows.find(item=>item.id===id);
  if(!flow||flow.type!=='deposit')return editCashflowBefore353(id);

  const form=document.getElementById('cashflowForm');
  form?.reset();
  renderSelectors();

  document.getElementById('cashflowId').value=flow.id;
  document.getElementById('cashflowType').value='deposit';
  document.getElementById('cashflowDate').value=flow.date||today();
  document.getElementById('cashflowAccount').value=flow.accountId||'';
  document.getElementById('cashflowDescription').value=flow.description||'';
  document.getElementById('cashflowAmount').value=
    Number(flow.amount||0).toLocaleString('ko-KR');
  document.getElementById('cashflowMemo').value=flow.memo||'';

  updateCashflowUI();
  openDialog('cashflowModal');
  installMoneyInputs();
};

// 기존 submit 리스너가 deposit을 지출로 변환하지 않도록 폼을 복제해 통합 저장
function installCashflowSubmit353(){
  const oldForm=document.getElementById('cashflowForm');
  if(!oldForm||oldForm.dataset.submit353==='1')return;

  const form=oldForm.cloneNode(true);
  form.dataset.submit353='1';

  form.querySelectorAll('[data-money-ready]').forEach(element=>{
    delete element.dataset.moneyReady;
  });

  oldForm.replaceWith(form);

  const typeSelect=form.querySelector('#cashflowType');
  const majorSelect=form.querySelector('#cashflowMajor');
  const subSelect=form.querySelector('#cashflowSub');

  typeSelect?.addEventListener('change',()=>{
    updateCashflowUI();
    setTimeout(updateLoanCategoryHint,0);
  });

  majorSelect?.addEventListener('change',()=>{
    const type=typeSelect?.value||'expense';
    if(type==='income'||type==='expense'){
      fillSubSelect(
        subSelect,
        type,
        majorSelect.value
      );
    }
    setTimeout(updateLoanCategoryHint,0);
  });

  subSelect?.addEventListener('change',updateLoanCategoryHint);

  form.addEventListener('submit',event=>{
    event.preventDefault();
    if(!form.reportValidity())return;

    const id=document.getElementById('cashflowId').value;
    const type=document.getElementById('cashflowType').value;
    const accountId=document.getElementById('cashflowAccount').value;
    const target=document.getElementById('cashflowTarget').value;

    if(type==='transfer'&&accountId===target){
      alert('보내는 통장과 받는 통장을 다르게 선택해주세요.');
      return;
    }

    const categoryType=type==='income'||type==='expense';
    const category=categoryType
      ?selectedCategory(
        document.getElementById('cashflowMajor'),
        document.getElementById('cashflowSub')
      )
      :{
        majorCategoryId:'',
        subCategoryId:'',
        majorCategory:'',
        subCategory:''
      };

    if(categoryType&&!category){
      alert('대분류와 소분류를 선택해주세요.');
      return;
    }

    const oldFlow=id
      ?state.cashflows.find(item=>item.id===id)
      :null;

    const keepRecurring=
      type!=='deposit'&&
      oldFlow?.recurringItemId;

    const recurringMeta=keepRecurring
      ?{
        recurringItemId:oldFlow.recurringItemId,
        recurringMonth:oldFlow.recurringMonth,
        generatedByRecurring:true,
        recurringOverride:true
      }
      :{};

    const flow={
      id:id||uid('flow'),
      type,
      date:document.getElementById('cashflowDate').value,
      accountId,
      targetAccountId:type==='transfer'?target:'',
      description:document.getElementById('cashflowDescription').value.trim(),
      amount:parseMoney(document.getElementById('cashflowAmount').value),
      ...category,
      memo:document.getElementById('cashflowMemo').value.trim(),
      ...recurringMeta,
      debtId:oldFlow?.debtId||'',
      budgetSource:type==='expense'
        ?(document.getElementById('cashflowBudgetSource').value||'personal')
        :'personal',
      purposeReceiptId:oldFlow?.purposeReceiptId||'',
      excludeFromIncome:type==='deposit'
        ?true
        :false
    };

    // 47.94: 대여금 자동 생성과 '나중에 받을 돈' 다건 생성을 동시에 실행하지 않습니다.
    const explicitReceivables481 = type==='expense' &&
      Boolean(document.getElementById('cashflowReimbursementEnabled4724')?.checked);
    const debtType=categoryType
      ?(explicitReceivables481 && linkedDebtType(type,category)==='receivable'
        ?'' : linkedDebtType(type,category))
      :'';

    if(debtType){
      let debt=flow.debtId
        ?state.debts.find(item=>item.id===flow.debtId)
        :null;
      const label=debtType==='receivable'?'대여금':'차입금';

      if(debt&&debt.type!==debtType){
        const processed=(debt.payments||[])
          .reduce((sum,payment)=>sum+Number(payment.amount||0),0)
          +Number(debt.waivedAmount||0);

        if(processed>0){
          alert('연결된 받을 돈·줄 돈에 처리내역이 있어 거래 종류를 바꿀 수 없습니다.');
          return;
        }

        state.debts=state.debts.filter(item=>item.id!==debt.id);
        debt=null;
        flow.debtId='';
      }

      if(!debt){
        debt={
          id:uid('debt'),
          type:debtType,
          person:flow.description,
          title:`${flow.description} ${label}`,
          amount:flow.amount,
          originalAmount:flow.amount,
          date:flow.date,
          dueDate:'',
          memo:flow.memo,
          payments:[],
          waivedAmount:0,
          closedReason:'',
          sourceCashflowId:flow.id
        };
        state.debts.push(debt);
        flow.debtId=debt.id;
      }else{
        const processed=(debt.payments||[])
          .reduce((sum,payment)=>sum+Number(payment.amount||0),0)
          +Number(debt.waivedAmount||0);

        if(flow.amount<processed){
          alert('이미 처리된 금액보다 원래 금액을 작게 수정할 수 없습니다.');
          return;
        }

        debt.type=debtType;
        debt.person=flow.description;
        debt.title=`${flow.description} ${label}`;
        debt.amount=flow.amount;
        debt.originalAmount=Math.max(
          Number(debt.originalAmount||0),
          flow.amount
        );
        debt.date=flow.date;
        debt.memo=flow.memo;
        debt.sourceCashflowId=flow.id;
      }
    }else if(oldFlow?.debtId){
      const debt=state.debts.find(item=>item.id===oldFlow.debtId);
      const processed=(debt?.payments||[]).length||
        Number(debt?.waivedAmount||0)>0;

      if(debt&&processed){
        alert('연결된 받을 돈·줄 돈에 처리내역이 있어 분류를 변경할 수 없습니다.');
        return;
      }

      state.debts=state.debts.filter(
        item=>item.id!==oldFlow.debtId
      );
      flow.debtId='';
    }

    state.cashflows=id
      ?state.cashflows.map(item=>item.id===id?flow:item)
      :[...state.cashflows,flow];

    closeDialog('cashflowModal');
    saveState();
  });

  installMoneyInputs();
}
installCashflowSubmit353();

// ── All 탭 통장입금 표시 ──
const allMonthlyRowsBefore353=allMonthlyRows310;
allMonthlyRows310=function(month){
  const baseRows=allMonthlyRowsBefore353(month);
  const depositRows=(state.cashflows||[])
    .filter(flow=>
      flow.type==='deposit'&&
      (!month||(flow.date||'').slice(0,7)===month)
    )
    .map(flow=>{
      const account=accountById(flow.accountId);
      return {
        kind:'deposit',
        flowType:'deposit',
        id:flow.id,
        date:flow.date||'',
        title:flow.description||'통장 입금',
        amount:Number(flow.amount||0),
        sourceId:flow.accountId||'',
        sourceName:account?.name||'통장 미지정',
        sourceColor:safeColor(account?.color,'#2767b2'),
        majorId:'',
        subId:'',
        major:'통장 입금',
        sub:'소득 제외',
        memo:flow.memo||'',
        raw:flow
      };
    });

  return [...baseRows,...depositRows]
    .sort((a,b)=>
      (b.date||'').localeCompare(a.date||'')||
      String(b.id).localeCompare(String(a.id))
    );
};

const syncAllFiltersBefore353=syncAllFilters310;
syncAllFilters310=function(changed=''){
  syncAllFiltersBefore353(changed);

  const type=document.getElementById('purchaseFlowTypeFilter310');
  const source=document.getElementById('purchaseSourceFilter275');
  const card=document.getElementById('purchaseCardFilter');
  const account=document.getElementById('purchaseAccountFilter312');
  const major=document.getElementById('purchaseMajorFilter');
  const sub=document.getElementById('purchaseSubFilter');

  const depositMode=type?.value==='deposit';
  const purposeMode=source?.value==='purpose';

  if(depositMode&&!purposeMode){
    if(source?.value==='card')source.value='account';
    if(source&&!source.value)source.value='account';
    if(card){
      card.value='';
      card.disabled=true;
    }
    if(account)account.disabled=false;
  }

  if(major){
    major.disabled=depositMode;
    if(depositMode)major.value='';
  }
  if(sub){
    sub.disabled=depositMode;
    if(depositMode)sub.value='';
  }
};

allTableHtml310=function(rows,{compact=false}={}){
  if(!rows.length){
    return '<div class="empty">선택한 달의 소득·통장 입금·소비 내역이 없습니다.</div>';
  }

  return `<div class="table-wrap"><table>
    <thead><tr>
      <th>날짜</th>
      <th>구분</th>
      <th>카드·통장</th>
      <th>항목</th>
      <th>분류</th>
      <th>금액</th>
      ${compact?'':'<th>관리</th>'}
    </tr></thead>
    <tbody>${rows.map(row=>{
      const raw=row.raw||{};
      const isCard=row.kind==='card';
      const isIncome=row.flowType==='income';
      const isDeposit=row.flowType==='deposit';
      const editorKind=isCard?'purchase':'cashflow';

      const badgeClass=isIncome
        ?'income'
        :isDeposit
          ?'deposit-353'
          :isCard
            ?'card'
            :'expense';

      const kindText=isIncome
        ?'소득'
        :isDeposit
          ?'통장입금'
          :isCard
            ?'카드지출'
            :'통장지출';

      const source=`<span class="badge ${isCard?'card':'transfer'}"
        style="border-left:4px solid ${row.sourceColor}">
        ${esc(row.sourceName)}
      </span>`;

      const recurring=raw.recurringItemId
        ?`<div class="generated-note">매월 ${isIncome?'고정수입':isCard?'카드 고정지출':'통장 고정지출'} 반영</div>`
        :'';

      const cardMeta=isCard
        ?`${Number(raw.installmentMonths||1)>1
          ?Number(raw.installmentMonths)+'개월 할부'
          :'일시불'
        }${(raw.schedules||[]).length
          ?' · '+(raw.schedules||[])
            .map(schedule=>`${schedule.billingMonth} ${won(schedule.amount)}`)
            .join(' / ')
          :''
        }`
        :'';

      const settleMeta=!isCard&&raw.settled
        ?`${isIncome||isDeposit?'입금':'출금'} 확인 ${esc(raw.settledDate||raw.date||'')}`
        :'';

      const depositMeta=isDeposit?'월 소득·예산에서 제외':'';
      const meta=[cardMeta,settleMeta,depositMeta,row.memo]
        .filter(Boolean)
        .join(' · ');

      const positive=isIncome||isDeposit;
      const amountClass=isIncome
        ?'all-flow-positive-310'
        :isDeposit
          ?'all-flow-deposit-353'
          :'all-flow-negative-310';

      const signedAmount=`${positive?'+':'-'}${won(row.amount)}`;

      const actions=isCard
        ?`<button type="button" class="small-btn"
             onclick="event.stopPropagation();editPurchase('${row.id}')">수정</button>
           <button type="button" class="small-btn danger"
             onclick="event.stopPropagation();deletePurchase('${row.id}')">삭제</button>`
        :`<button type="button" class="small-btn"
             onclick="event.stopPropagation();editCashflow('${row.id}')">수정</button>
           <button type="button" class="small-btn danger"
             onclick="event.stopPropagation();deleteCashflow('${row.id}')">삭제</button>`;

      return `<tr class="editable-row-277"
        tabindex="0"
        role="button"
        onclick='openDetailEditor277(${JSON.stringify(editorKind)},${JSON.stringify(row.id)})'
        onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click()}">
        <td data-label="날짜">${esc(row.date)}</td>
        <td data-label="구분">
          <span class="badge ${badgeClass}">${kindText}</span>
        </td>
        <td data-label="카드·통장">${source}</td>
        <td data-label="항목">
          <b>${esc(row.title)}</b>
          ${recurring}
          ${meta?`<div class="spending-meta-275">${esc(meta)}</div>`:''}
        </td>
        <td data-label="분류">
          ${isDeposit?'입금 · 소득 제외':esc(categoryDisplay(row.major,row.sub,row.majorId))}
        </td>
        <td data-label="금액" class="amount ${amountClass}">
          ${signedAmount}
        </td>
        ${compact?'':`<td data-label="관리">${actions}</td>`}
      </tr>`;
    }).join('')}</tbody>
  </table></div>`;
};
monthlySpendingTableHtml275=allTableHtml310;

renderAllSummary310=function(rows){
  const element=document.getElementById('purchaseListSummary275');
  if(!element)return;

  const incomes=rows.filter(row=>row.flowType==='income');
  const deposits=rows.filter(row=>row.flowType==='deposit');
  const expenses=rows.filter(row=>row.flowType==='expense');
  const sum=list=>list.reduce(
    (total,row)=>total+Number(row.amount||0),
    0
  );

  const incomeTotal=sum(incomes);
  const depositTotal=sum(deposits);
  const expenseTotal=sum(expenses);
  const net=incomeTotal+depositTotal-expenseTotal;

  element.innerHTML=
    `<span class="summary-chip-275">전체 <b>${rows.length}건</b></span>`+
    `<span class="summary-chip-275">소득 <b class="all-flow-positive-310">${incomes.length}건 · ${won(incomeTotal)}</b></span>`+
    `<span class="summary-chip-275">통장입금 <b class="all-flow-deposit-353">${deposits.length}건 · ${won(depositTotal)}</b></span>`+
    `<span class="summary-chip-275">소비 <b class="all-flow-negative-310">${expenses.length}건 · ${won(expenseTotal)}</b></span>`+
    `<span class="summary-chip-275">통장 증감 <b class="${net>=0?'all-flow-positive-310':'all-flow-negative-310'}">${net>=0?'+':'-'}${won(Math.abs(net))}</b></span>`;
};


openAllDayDetail310=function(date){
  const rows=allCalendarRows310().filter(row=>row.date===date);
  const incomes=rows.filter(row=>row.flowType==='income');
  const deposits=rows.filter(row=>row.flowType==='deposit');
  const expenses=rows.filter(row=>row.flowType==='expense');
  const sum=list=>list.reduce(
    (total,row)=>total+Number(row.amount||0),
    0
  );

  const incomeTotal=sum(incomes);
  const depositTotal=sum(deposits);
  const expenseTotal=sum(expenses);
  const net=incomeTotal+depositTotal-expenseTotal;

  const body=document.getElementById('monthlyDetailBody');
  const summary=document.getElementById('monthlyDetailSummary');
  const title=document.getElementById('monthlyDetailTitle');

  if(title){
    title.textContent=
      `${Number(date.slice(5,7))}월 ${Number(date.slice(8))}일 소득·입금·소비`;
  }

  if(summary){
    summary.innerHTML=
      `소득 <b class="all-flow-positive-310">${won(incomeTotal)}</b> · `+
      `통장입금 <b class="all-flow-deposit-353">${won(depositTotal)}</b> · `+
      `소비 <b class="all-flow-negative-310">${won(expenseTotal)}</b> · `+
      `통장 증감 <b>${net>=0?'+':'-'}${won(Math.abs(net))}</b>`;
  }

  if(body){
    body.innerHTML=rows.length
      ?rows.map(row=>{
        const isIncome=row.flowType==='income';
        const isDeposit=row.flowType==='deposit';
        const signed=(isIncome||isDeposit)
          ?Number(row.amount||0)
          :-Number(row.amount||0);

        const label=isIncome
          ?'소득'
          :isDeposit
            ?'통장입금'
            :row.kind==='card'
              ?'카드지출'
              :'통장지출';

        const badge=isIncome
          ?'income'
          :isDeposit
            ?'deposit-353'
            :row.kind==='card'
              ?'card'
              :'expense';

        return detailActionRow277(
          row.title,
          signed,
          `${label} · ${row.sourceName} · ${isDeposit?'소득 제외':categoryDisplay(row.major,row.sub,row.majorId)}${row.memo?' · '+row.memo:''}`,
          row.kind==='card'?'purchase':'cashflow',
          row.id,
          `<span class="badge ${badge}">${label}</span>`
        );
      }).join('')
      :'<div class="empty">이 날짜의 내역이 없습니다.</div>';
  }

  openDialog('monthlyDetailModal');
};

renderPurchaseCalendar=function(){
  const element=document.getElementById('purchaseCalendar');
  if(!element)return;

  const month=document.getElementById('purchaseMonthFilter')?.value||currentMonth();
  const first=new Date(month+'-01T00:00:00');
  const start=(first.getDay()+6)%7;
  const days=daysInMonth(month);
  const map={};

  allCalendarRows310().forEach(row=>{
    if((row.date||'').slice(0,7)!==month)return;

    const day=Number((row.date||'').slice(8));
    map[day]=map[day]||{
      income:0,
      deposit:0,
      expense:0,
      incomeCount:0,
      depositCount:0,
      expenseCount:0
    };

    if(row.flowType==='income'){
      map[day].income+=Number(row.amount||0);
      map[day].incomeCount++;
    }else if(row.flowType==='deposit'){
      map[day].deposit+=Number(row.amount||0);
      map[day].depositCount++;
    }else{
      map[day].expense+=Number(row.amount||0);
      map[day].expenseCount++;
    }
  });

  const cells=Array.from(
    {length:start},
    ()=>'<div class="calendar-day empty-day"></div>'
  );

  for(let day=1;day<=days;day++){
    const value=map[day];
    const date=`${month}-${String(day).padStart(2,'0')}`;

    if(value){
      const net=value.income+value.deposit-value.expense;
      const incomeHtml=value.incomeCount
        ?`<div class="all-calendar-income-310">소득 +${won(value.income)} · ${value.incomeCount}건</div>`
        :'';
      const depositHtml=value.depositCount
        ?`<div class="all-calendar-income-310 all-flow-deposit-353">입금 +${won(value.deposit)} · ${value.depositCount}건</div>`
        :'';
      const expenseHtml=value.expenseCount
        ?`<div class="all-calendar-expense-310">소비 -${won(value.expense)} · ${value.expenseCount}건</div>`
        :'';
      const netHtml=
        allCalendarMode310==='all'&&
        (value.incomeCount+value.depositCount)>0&&
        value.expenseCount>0
          ?`<div class="all-calendar-net-310">증감 ${net>=0?'+':'-'}${won(Math.abs(net))}</div>`
          :'';

      cells.push(`
        <button type="button"
          class="calendar-day calendar-day-clickable-277"
          onclick='openAllDayDetail310(${JSON.stringify(date)})'
          aria-label="${day}일 소득, 입금과 소비 상세 보기">
          <div class="calendar-date">${day}</div>
          <div class="all-calendar-values-310">
            ${incomeHtml}${depositHtml}${expenseHtml}${netHtml}
          </div>
        </button>`);
    }else{
      cells.push(`
        <div class="calendar-day all-calendar-day-empty-310">
          <div class="calendar-date">${day}</div>
          <div class="calendar-count">내역 없음</div>
        </div>`);
    }
  }

  element.innerHTML=`
    <div class="calendar-grid">
      ${['월','화','수','목','금','토','일']
        .map(day=>`<div class="calendar-head">${day}</div>`)
        .join('')}
      ${cells.join('')}
    </div>`;
};

// 통장 장부에도 입금 표시
const accountLedgerBefore353=accountLedger;

// ── 투자 관리 ──
function investmentTypeLabel353(type){
  return {
    auction:'경매투자',
    stock:'주식투자',
    other:'기타투자'
  }[type]||'기타투자';
}

function investmentProfitValue353(item){
  return Number(item.currentValue||0)
    +Number(item.recoveredAmount||0)
    -Number(item.principal||0);
}

function updateInvestmentPreview353(){
  const principal=parseMoney(
    document.getElementById('investmentPrincipalInput353')?.value||0
  );
  const currentValue=parseMoney(
    document.getElementById('investmentCurrentInput353')?.value||0
  );
  const recovered=parseMoney(
    document.getElementById('investmentRecoveredInput353')?.value||0
  );
  const profit=currentValue+recovered-principal;
  const rate=principal>0?profit/principal*100:0;
  const preview=document.getElementById('investmentPreview353');

  if(preview){
    preview.innerHTML=
      `현재 평가금액 + 회수금 − 투자원금 = `+
      `<strong class="${profit>=0?'positive':'negative'}">`+
      `${profit>=0?'+':'-'}${won(Math.abs(profit))}`+
      `</strong>`+
      `${principal>0?` · 수익률 ${rate>=0?'+':''}${rate.toFixed(1)}%`:''}`;
  }
}

function openInvestmentModal353(id=''){
  ensure353State();

  const item=state.investments.find(investment=>investment.id===id);
  const form=document.getElementById('investmentForm353');
  form?.reset();

  document.getElementById('investmentId353').value=item?.id||'';
  document.getElementById('investmentType353').value=item?.investmentType||'auction';
  document.getElementById('investmentName353').value=item?.name||'';
  document.getElementById('investmentPrincipalInput353').value=
    item?Number(item.principal||0).toLocaleString('ko-KR'):'';
  document.getElementById('investmentCurrentInput353').value=
    Number(item?.currentValue||0).toLocaleString('ko-KR');
  document.getElementById('investmentRecoveredInput353').value=
    Number(item?.recoveredAmount||0).toLocaleString('ko-KR');
  document.getElementById('investmentStartDate353').value=item?.startDate||today();
  document.getElementById('investmentStatus353').value=item?.status||'active';
  document.getElementById('investmentMemo353').value=item?.memo||'';
  document.getElementById('investmentModalTitle353').textContent=
    item?'투자 수정':'투자 등록';

  updateInvestmentPreview353();
  openDialog('investmentModal353');
  installMoneyInputs();
}

function deleteInvestment353(id){
  const item=state.investments.find(investment=>investment.id===id);
  if(!item)return;
  if(!confirm(`${item.name} 투자기록을 삭제할까요?`))return;

  state.investments=state.investments.filter(
    investment=>investment.id!==id
  );
  saveState();
}

function renderInvestments353(){
  ensure353State();

  const typeFilter=
    document.getElementById('investmentTypeFilter353')?.value||'';
  const statusFilter=
    document.getElementById('investmentStatusFilter353')?.value||'';

  const all=state.investments;
  const filtered=all
    .filter(item=>
      (!typeFilter||item.investmentType===typeFilter)&&
      (!statusFilter||item.status===statusFilter)
    )
    .sort((a,b)=>
      (b.startDate||'').localeCompare(a.startDate||'')||
      a.name.localeCompare(b.name,'ko')
    );

  const sum=(rows,key)=>rows.reduce(
    (total,item)=>total+Number(item[key]||0),
    0
  );

  const principal=sum(all,'principal');
  const currentValue=sum(all,'currentValue');
  const recovered=sum(all,'recoveredAmount');
  const profit=currentValue+recovered-principal;

  const setText=(id,value)=>{
    const element=document.getElementById(id);
    if(element)element.textContent=
      `${value<0?'-':''}${won(Math.abs(value))}`;
  };

  setText('investmentPrincipal353',principal);
  setText('investmentCurrentValue353',currentValue);
  setText('investmentRecovered353',recovered);
  setText('investmentProfit353',profit);

  const profitElement=document.getElementById('investmentProfit353');
  if(profitElement){
    profitElement.className=profit>=0?'positive':'negative';
  }

  const auction=filtered.filter(item=>item.investmentType==='auction');
  const stock=filtered.filter(item=>item.investmentType==='stock');

  const filterSummary=document.getElementById('investmentFilterSummary353');
  if(filterSummary){
    filterSummary.innerHTML=
      `<span class="investment-summary-chip-353">검색 결과 <b>${filtered.length}건</b></span>`+
      `<span class="investment-summary-chip-353">경매 <b>${auction.length}건</b></span>`+
      `<span class="investment-summary-chip-353">주식 <b>${stock.length}건</b></span>`+
      `<span class="investment-summary-chip-353">평가+회수 <b>${won(sum(filtered,'currentValue')+sum(filtered,'recoveredAmount'))}</b></span>`;
  }

  const list=document.getElementById('investmentList353');
  if(!list)return;

  list.innerHTML=filtered.length
    ?filtered.map(item=>{
      const profitValue=investmentProfitValue353(item);
      const rate=Number(item.principal||0)>0
        ?profitValue/Number(item.principal||0)*100
        :0;
      const typeClass=
        item.investmentType==='auction'
          ?'investment-type-auction-353'
          :item.investmentType==='stock'
            ?'investment-type-stock-353'
            :'investment-type-other-353';

      return `
        <div class="two-line-row investment-row-353">
          <div class="row-top">
            <span>
              <b>${esc(item.name)}</b>
              <span class="badge ${typeClass}">
                ${investmentTypeLabel353(item.investmentType)}
              </span>
              <span class="badge ${item.status==='active'?'income':'fixed'}">
                ${item.status==='active'?'진행 중':'회수 완료'}
              </span>
            </span>
            <span class="${profitValue>=0?'investment-profit-positive-353':'investment-profit-negative-353'}">
              ${profitValue>=0?'+':'-'}${won(Math.abs(profitValue))}
            </span>
          </div>
          <div class="row-sub">
            <span class="investment-detail-353">
              투자원금 ${won(item.principal)} · 현재 평가 ${won(item.currentValue)} · 회수 ${won(item.recoveredAmount)}
              ${Number(item.principal||0)>0?` · 수익률 ${rate>=0?'+':''}${rate.toFixed(1)}%`:''}
              ${item.startDate?`<br>시작일 ${esc(item.startDate)}`:''}
              ${item.memo?`<br>${esc(item.memo)}`:''}
            </span>
            <span>
              <button type="button" class="small-btn"
                onclick="openInvestmentModal353('${item.id}')">수정</button>
              <button type="button" class="small-btn danger"
                onclick="deleteInvestment353('${item.id}')">삭제</button>
            </span>
          </div>
        </div>`;
    }).join('')
    :'<div class="empty">조건에 맞는 투자기록이 없습니다.</div>';
}

document.getElementById('investmentForm353')
  ?.addEventListener('submit',event=>{
    event.preventDefault();
    if(!event.currentTarget.reportValidity())return;

    const id=document.getElementById('investmentId353').value;
    const item=normalizeInvestment353({
      id:id||uid('investment'),
      investmentType:document.getElementById('investmentType353').value,
      name:document.getElementById('investmentName353').value.trim(),
      principal:parseMoney(
        document.getElementById('investmentPrincipalInput353').value
      ),
      currentValue:parseMoney(
        document.getElementById('investmentCurrentInput353').value
      ),
      recoveredAmount:parseMoney(
        document.getElementById('investmentRecoveredInput353').value
      ),
      startDate:document.getElementById('investmentStartDate353').value,
      status:document.getElementById('investmentStatus353').value,
      memo:document.getElementById('investmentMemo353').value.trim()
    });

    if(item.principal<=0){
      alert('투자원금은 0원보다 크게 입력해주세요.');
      return;
    }

    state.investments=id
      ?state.investments.map(investment=>
        investment.id===id?item:investment
      )
      :[...state.investments,item];

    closeDialog('investmentModal353');
    saveState();
  });

[
  'investmentPrincipalInput353',
  'investmentCurrentInput353',
  'investmentRecoveredInput353'
].forEach(id=>{
  document.getElementById(id)
    ?.addEventListener('input',updateInvestmentPreview353);
});

document.getElementById('investmentTypeFilter353')
  ?.addEventListener('change',renderInvestments353);
document.getElementById('investmentStatusFilter353')
  ?.addEventListener('change',renderInvestments353);

const renderLoansBefore353=renderLoans;
renderLoans=function(){
  renderLoansBefore353();
  renderInvestments353();
};

TAB_INFO.loans=[
  '대출,저축,투자',
  '마이너스통장·일반대출·고정저축과 경매·주식 투자를 관리합니다.'
];

// 검색에 투자 추가
const allSearchEntriesBefore353=allSearchEntries;
allSearchEntries=function(){
  ensure353State();
  const base=allSearchEntriesBefore353();
  const investments=state.investments.map(item=>({
    type:'investment',
    date:item.startDate||'',
    title:item.name,
    amount:Number(item.currentValue||0)+Number(item.recoveredAmount||0),
    detail:
      `${investmentTypeLabel353(item.investmentType)} · `+
      `투자원금 ${won(item.principal)} · `+
      `손익 ${investmentProfitValue353(item)>=0?'+':'-'}${won(Math.abs(investmentProfitValue353(item)))} · `+
      `${item.status==='active'?'진행 중':'회수 완료'} ${item.memo||''}`,
    id:item.id
  }));
  return [...base,...investments];
};

renderGlobalSearch=function(){
  const element=document.getElementById('globalSearchResults');
  if(!element)return;

  ensureV9State();
  ensure353State();

  const query=(document.getElementById('globalSearchInput')?.value||'')
    .trim()
    .toLowerCase();
  const type=document.getElementById('globalSearchType')?.value||'';

  state.preferences.lastSearch=query;

  const filteredRows=allSearchEntries()
    .filter(item=>
      (!type||item.type===type)&&
      (!query||`${item.title} ${item.detail} ${item.date}`
        .toLowerCase()
        .includes(query))
    )
    .sort((a,b)=>(b.date||'').localeCompare(a.date||''));

  const resultCount=filteredRows.length;
  const resultAmountTotal=filteredRows.reduce((sum,item)=>sum+Number(item.amount||0),0);
  const rows=filteredRows.slice(0,300);

  const labels={
    purchase:'카드 사용',
    cashflow:'통장 내역',
    debt:'받을·줄 돈',
    card:'카드',
    account:'통장',
    recurring:'고정항목',
    savings:'고정저축',
    loan:'대출',
    investment:'투자',
    budget:'예산',
    fund:'목적자금'
  };

  const summaryHtml=`
    <div class="global-search-summary-4757">
      <span>검색결과 <b>${resultCount.toLocaleString('ko-KR')}건</b></span>
      <span class="global-search-summary-amount-4757">금액 합계 <b>${won(resultAmountTotal)}</b></span>
    </div>`;

  element.innerHTML=rows.length
    ?summaryHtml+rows.map(item=>{
      const badgeClass=
        item.type==='purchase'||item.type==='card'
          ?'card'
          :item.type==='savings'||item.type==='account'
            ?'transfer'
            :item.type==='loan'
              ?'expense'
              :item.type==='investment'
                ?'fixed'
                :item.type==='cashflow'
                  ?item.flowType==='income'
                    ?'income'
                    :item.flowType==='expense'
                      ?'expense'
                      :item.flowType==='deposit'
                        ?'deposit-353'
                        :'transfer'
                  :item.type==='debt'
                    ?item.debtType==='receivable'
                      ?'income'
                      :'expense'
                    :item.type==='recurring'
                      ?'fixed'
                      :item.type==='budget'
                        ?'expense'
                        :'income';

      return `
        <div class="search-result">
          <div class="search-result-head">
            <div>
              <span class="badge ${badgeClass}">
                ${labels[item.type]||item.type}
              </span>
              <b>${esc(item.title)}</b>
            </div>
            <b>${won(item.amount)}</b>
          </div>
          <div class="global-search-meta-4847">
            <div class="meta">
              ${esc(item.date||'')}
              ${item.date?'·':''}
              ${esc(item.detail)}
            </div>
            <button type="button" class="small-btn global-search-edit-4847"
              data-search-edit-type="${esc(item.type)}" data-search-edit-id="${esc(item.id)}"
              aria-label="${esc(item.title)} 수정">수정</button>
          </div>
        </div>`;
    }).join('')
    :summaryHtml+'<div class="empty">검색 결과가 없습니다.</div>';

  safeStateLocalWrite476();
};

// 백업·진단에 투자 포함
const stateCountsBefore353=stateCounts27;
stateCounts27=function(value){
  return {
    ...stateCountsBefore353(value),
    investments:(value?.investments||[]).length
  };
};

const integrityIssuesBefore353=integrityIssues27;
integrityIssues27=function(value){
  const issues=integrityIssuesBefore353(value);
  const seen=new Set();

  (value?.investments||[]).forEach(item=>{
    if(!item.id){
      issues.push('투자: ID 없음');
    }else if(seen.has(item.id)){
      issues.push(`투자: 중복 ID ${item.id}`);
    }
    seen.add(item.id);

    if(!Number.isFinite(Number(item.principal))){
      issues.push(`투자 ${item.name||''}: 투자원금 오류`);
    }
    if(!Number.isFinite(Number(item.currentValue))){
      issues.push(`투자 ${item.name||''}: 평가금액 오류`);
    }
    if(!Number.isFinite(Number(item.recoveredAmount))){
      issues.push(`투자 ${item.name||''}: 회수금 오류`);
    }
  });

  return issues;
};

const buildBackupBefore353=buildBackup27;
buildBackup27=function(scope='all'){
  ensure353State();
  const data=buildBackupBefore353(scope);

  if(scope==='recurring'){
    data.state.investments=JSON.parse(
      JSON.stringify(state.investments||[])
    );
    data.includedKeys=Object.keys(data.state);
    data.counts=stateCounts27(data.state);
    data.checksum=checksum27(
      stableStringify27(data.state)
    );
  }

  data.backupVersion='37.8';
  return data;
};

// 마지막 렌더 체인
const renderAllBefore353=renderAll;
renderAll=function(){
  ensure353State();
  installCashflowSubmit353();
  renderAllBefore353();
  renderInvestments353();
  syncAllFilters310();
};

const switchTabBefore353=switchTab;
switchTab=function(id){
  switchTabBefore353(id);
  if(id==='loans')renderInvestments353();
};

renderAll();
;

/* ---- [29] v354-cash-investment-link-script ---- */
// ===== 35.4차: 통장 입출금·현금계좌·투자거래 연동 =====

function normalizeMoney354(value){
  return Math.max(0,Number(value||0));
}

function normalizeInvestment354(item={}){
  return {
    ...normalizeInvestment353(item),
    principal:normalizeMoney354(item.principal),
    recoveredAmount:normalizeMoney354(item.recoveredAmount)
  };
}

function normalizeMovement354(flow={}){
  const type=['deposit','withdrawal'].includes(flow.type)
    ?flow.type
    :flow.type;

  if(type!=='deposit'&&type!=='withdrawal')return flow;

  const counterpartyType=
    flow.debtOrigin4848===true&&flow.debtId&&!flow.debtPaymentId
      ?'debt'
      :flow.counterpartyType==='investment'
        ?'investment'
        :flow.counterpartyType==='temporary'
          ?'temporary'
          :'cash';

  return {
    ...flow,
    type,
    targetAccountId:'',
    majorCategory:'',
    subCategory:'',
    majorCategoryId:'',
    subCategoryId:'',
    budgetSource:'personal',
    excludeFromIncome:true,
    counterpartyType,
    counterpartyAccountId:
      counterpartyType==='cash'
        ?(flow.counterpartyAccountId||'')
        :'',
    investmentId:
      counterpartyType==='investment'
        ?(flow.investmentId||'')
        :'',
    investmentType:
      counterpartyType==='investment'
        ?(flow.investmentType||'')
        :'',
    investmentPrincipalReturn:
      type==='deposit'&&counterpartyType==='investment'
        ?normalizeMoney354(flow.investmentPrincipalReturn)
        :0,
    investmentProfit:
      type==='deposit'&&counterpartyType==='investment'
        ?normalizeMoney354(flow.investmentProfit)
        :0,
    investmentLoss:
      type==='deposit'&&counterpartyType==='investment'
        ?normalizeMoney354(flow.investmentLoss)
        :0
  };
}

function cashAccountOptions354(){
  return activeAccounts4823()
    .filter(account=>account.accountType==='cash')
    .sort((a,b)=>a.name.localeCompare(b.name,'ko'));
}

function linkedInvestmentFlows354(investmentId,type=''){
  return (state.cashflows||[]).filter(flow=>
    flow.investmentId===investmentId&&
    flow.counterpartyType==='investment'&&
    (!type||flow.type===type)
  );
}

function investmentLinkedOutflow354(investmentId){
  return linkedInvestmentFlows354(investmentId,'withdrawal')
    .reduce((sum,flow)=>sum+Number(flow.amount||0),0);
}

function investmentLinkedInflow354(investmentId){
  return linkedInvestmentFlows354(investmentId,'deposit')
    .reduce((sum,flow)=>sum+Number(flow.amount||0),0);
}

function investmentLinkedProfit354(investmentId){
  return linkedInvestmentFlows354(investmentId,'deposit')
    .reduce((sum,flow)=>sum+Number(flow.investmentProfit||0),0);
}

function investmentLinkedLoss354(investmentId){
  return linkedInvestmentFlows354(investmentId,'deposit')
    .reduce((sum,flow)=>sum+Number(flow.investmentLoss||0),0);
}

function investmentPrincipalTotal354(item){
  return Number(item?.principal||0)
    +investmentLinkedOutflow354(item?.id||'');
}

function investmentRecoveredTotal354(item){
  return Number(item?.recoveredAmount||0)
    +investmentLinkedInflow354(item?.id||'');
}

function investmentProfitValue354(item){
  return Number(item?.currentValue||0)
    +investmentRecoveredTotal354(item)
    -investmentPrincipalTotal354(item);
}

// ── 저장 데이터 호환 ──
const normalizeStateBefore354=normalizeState;
normalizeState=function(raw){
  const normalized=normalizeStateBefore354(raw);
  const rawAccounts=new Map(
    (Array.isArray(raw?.accounts)?raw.accounts:[])
      .map(account=>[account.id,account])
  );
  const rawFlows=new Map(
    (Array.isArray(raw?.cashflows)?raw.cashflows:[])
      .map(flow=>[flow.id,flow])
  );

  normalized.accounts=(normalized.accounts||[]).map(account=>{
    const source=rawAccounts.get(account.id)||{};
    return {
      ...account,
      accountType:source.accountType==='cash'
        ?'cash'
        :account.accountType
    };
  });

  normalized.cashflows=(normalized.cashflows||[]).map(flow=>{
    const source=rawFlows.get(flow.id)||flow;
    if(source.type==='deposit'||source.type==='withdrawal'){
      return normalizeMovement354({
        ...flow,
        ...source,
        amount:Number(source.amount||flow.amount||0)
      });
    }
    return flow;
  });

  normalized.investments=(Array.isArray(raw?.investments)
    ?raw.investments
    :normalized.investments||[]
  ).map(normalizeInvestment354);

  return normalized;
};

// 이미 열린 상태에도 현금계좌·입출금 필드를 복원
try{
  const raw354=JSON.parse(localStorage.getItem(STORE_KEY)||'null');
  if(raw354){
    const rawAccounts=new Map(
      (Array.isArray(raw354.accounts)?raw354.accounts:[])
        .map(account=>[account.id,account])
    );
    const rawFlows=new Map(
      (Array.isArray(raw354.cashflows)?raw354.cashflows:[])
        .map(flow=>[flow.id,flow])
    );

    state.accounts=(state.accounts||[]).map(account=>{
      const source=rawAccounts.get(account.id)||{};
      return {
        ...account,
        accountType:source.accountType==='cash'
          ?'cash'
          :account.accountType
      };
    });

    state.cashflows=(state.cashflows||[]).map(flow=>{
      const source=rawFlows.get(flow.id)||flow;
      return source.type==='deposit'||source.type==='withdrawal'
        ?normalizeMovement354({...flow,...source})
        :flow;
    });

    state.investments=(Array.isArray(raw354.investments)
      ?raw354.investments
      :state.investments||[]
    ).map(normalizeInvestment354);
  }
}catch(error){
  console.warn('35.4 상태 복원 실패',error);
}

const sanitizeStateBefore354=sanitizeState27;
sanitizeState27=function(){
  sanitizeStateBefore354();
  state.accounts=(state.accounts||[]).map(account=>({
    ...account,
    accountType:account.accountType==='cash'
      ?'cash'
      :account.accountType
  }));
  state.cashflows=(state.cashflows||[]).map(normalizeMovement354);
  state.investments=(state.investments||[]).map(normalizeInvestment354);
};

// ── 계좌 종류 표시 ──
const accountTypeLabelBefore354=accountTypeLabel;
accountTypeLabel=function(type){
  return type==='cash'
    ?'현금계좌'
    :accountTypeLabelBefore354(type);
};

// 현금계좌를 거래 상대에 사용한 경우 삭제 방지
const deleteAccountBefore354=deleteAccount;
deleteAccount=function(id){
  const usedAsCounterparty=(state.cashflows||[])
    .some(flow=>flow.counterpartyAccountId===id);

  if(usedAsCounterparty){
    alert('통장 입금·출금의 현금계좌로 연결된 계좌는 삭제할 수 없습니다.');
    return;
  }
  deleteAccountBefore354(id);
};

// ── 실제 계좌잔액: 소득·소비와 무관한 입출금도 정확히 반영 ──
accountBalance=function(id){
  let total=Number(accountById(id)?.initialBalance||0);

  (state.cashflows||[]).forEach(flow=>{
    if(flow.plannedTopup){
      if(
        !flow.plannedCompleted||
        (flow.plannedCompletedDate||flow.date||'')>today()
      )return;

      const amount=Number(flow.amount||0);
      if(flow.accountId===id)total-=amount;
      if(flow.targetAccountId===id)total+=amount;
      return;
    }

    if(flow.recurringItemId&&!flow.recurringOverride){
      if(
        !flow.settled||
        (flow.settledDate||'')>today()
      )return;

      const amount=Number(
        flow.settledAmount||flow.amount||0
      );
      const accountId=
        flow.settledAccountId||flow.accountId;

      if(accountId!==id)return;
      total+=flow.type==='income'?amount:-amount;
      return;
    }

    if((flow.date||'')>today())return;

    const amount=Number(flow.amount||0);

    if(flow.type==='income'&&flow.accountId===id){
      total+=amount;
    }

    if(flow.type==='expense'&&flow.accountId===id){
      total-=amount;
    }

    if(flow.type==='transfer'){
      if(flow.accountId===id)total-=amount;
      if(flow.targetAccountId===id)total+=amount;
    }

    if(flow.type==='deposit'){
      if(flow.accountId===id)total+=amount;
      if(
        flow.counterpartyType==='cash'&&
        flow.counterpartyAccountId===id
      ){
        total-=amount;
      }
    }

    if(flow.type==='withdrawal'){
      if(flow.accountId===id)total-=amount;
      if(
        flow.counterpartyType==='cash'&&
        flow.counterpartyAccountId===id
      ){
        total+=amount;
      }
    }
  });

  allSchedules().forEach(schedule=>{
    if(
      schedule.paid&&
      schedule.paidAccountId===id&&
      (schedule.paidDate||'')<=today()
    ){
      total-=Number(schedule.amount||0);
    }
  });

  return total;
};

// 미래 예정잔액에도 입금·출금 반영
const pendingAccountItemsBefore354=pendingAccountItems280;
pendingAccountItems280=function(accountId,month){
  const selectedMonth=
    month||
    document.getElementById('mainMonth')?.value||
    currentMonth();

  const rows=pendingAccountItemsBefore354(
    accountId,
    selectedMonth
  );

  (state.cashflows||[]).forEach(flow=>{
    if(
      !['deposit','withdrawal'].includes(flow.type)||
      (flow.date||'').slice(0,7)!==selectedMonth||
      (flow.date||'')<=today()
    )return;

    const amount=Number(flow.amount||0);
    const investment=state.investments
      .find(item=>item.id===flow.investmentId);
    const cashAccount=accountById(
      flow.counterpartyAccountId
    );
    const counterparty=typeof movementCounterpartyName354==='function'
      ?movementCounterpartyName354(flow)
      :(flow.counterpartyType==='investment'
        ?investment?.name||'투자'
        :cashAccount?.name||'현금계좌');

    if(flow.type==='deposit'){
      if(flow.accountId===accountId){
        rows.push({
          kind:'cashflow',
          flowId:flow.id,
          date:flow.date,
          title:flow.description||`${counterparty} 입금`,
          amount,
          type:'depositIn',
          label:'예정 통장 입금'
        });
      }
      if(
        flow.counterpartyType==='cash'&&
        flow.counterpartyAccountId===accountId
      ){
        rows.push({
          kind:'cashflow',
          flowId:flow.id,
          date:flow.date,
          title:flow.description||'현금 입금',
          amount:-amount,
          type:'depositOut',
          label:'예정 현금 출금'
        });
      }
    }

    if(flow.type==='withdrawal'){
      if(flow.accountId===accountId){
        rows.push({
          kind:'cashflow',
          flowId:flow.id,
          date:flow.date,
          title:flow.description||`${counterparty} 출금`,
          amount:-amount,
          type:'withdrawalOut',
          label:'예정 통장 출금'
        });
      }
      if(
        flow.counterpartyType==='cash'&&
        flow.counterpartyAccountId===accountId
      ){
        rows.push({
          kind:'cashflow',
          flowId:flow.id,
          date:flow.date,
          title:flow.description||'현금 출금',
          amount,
          type:'withdrawalIn',
          label:'예정 현금 입금'
        });
      }
    }
  });

  return rows.sort((a,b)=>
    (a.date||'').localeCompare(b.date||'')||
    pendingPriority280(a)-pendingPriority280(b)||
    (a.title||'').localeCompare(b.title||'','ko')
  );
};
pendingAccountItems279=pendingAccountItems280;

// ── 통장 입출금 모달 UI ──
function populateCashCounterparties354(){
  const cashSelect=
    document.getElementById('cashflowCashAccount354');
  const investmentType=
    document.getElementById('cashflowInvestmentType354');
  const investmentSelect=
    document.getElementById('cashflowInvestment354');

  if(cashSelect){
    const previous=cashSelect.value;
    const accounts=cashAccountOptions354();
    cashSelect.innerHTML=
      '<option value="">현금계좌 선택</option>'+
      accounts.map(account=>
        `<option value="${esc(account.id)}">`+
        `${esc(account.name)} · ${won(accountBalance(account.id))}`+
        `</option>`
      ).join('');

    if(
      previous&&
      [...cashSelect.options]
        .some(option=>option.value===previous)
    ){
      cashSelect.value=previous;
    }
  }

  if(investmentSelect){
    const previous=investmentSelect.value;
    const type=investmentType?.value||'auction';
    const rows=(state.investments||[])
      .filter(item=>item.investmentType===type)
      .sort((a,b)=>a.name.localeCompare(b.name,'ko'));

    investmentSelect.innerHTML=
      '<option value="">투자 거래처 선택</option>'+
      rows.map(item=>
        `<option value="${esc(item.id)}">`+
        `${esc(item.name)} · ${item.status==='active'?'진행 중':'회수 완료'}`+
        `</option>`
      ).join('');

    if(
      previous&&
      [...investmentSelect.options]
        .some(option=>option.value===previous)
    ){
      investmentSelect.value=previous;
    }
  }
}

function movementType354(){
  return document.getElementById('cashflowType')?.value||'income';
}

function movementCounterparty354(){
  return document
    .getElementById('cashflowCounterpartyType354')
    ?.value||'cash';
}

function movementInvestmentAmount354(){
  const principal=parseMoney(
    document.getElementById('cashflowPrincipalReturn354')
      ?.value||0
  );
  const profit=parseMoney(
    document.getElementById('cashflowProfit354')
      ?.value||0
  );
  const loss=parseMoney(
    document.getElementById('cashflowLoss354')
      ?.value||0
  );
  return {
    principal,
    profit,
    loss,
    amount:principal+profit-loss
  };
}

function updateInvestmentReturnPreview354(){
  const values=movementInvestmentAmount354();
  const preview=document
    .getElementById('cashflowInvestmentReturnPreview354');
  const amountInput=document.getElementById('cashflowAmount');

  if(amountInput){
    amountInput.value=Math.max(0,values.amount)
      .toLocaleString('ko-KR');
  }

  if(preview){
    preview.classList.toggle(
      'negative',
      values.amount<=0
    );
    preview.innerHTML=
      `회수 원금 ${won(values.principal)} + `+
      `수익 ${won(values.profit)} − `+
      `손실 ${won(values.loss)} = `+
      `<b>실제 입금액 `+
      `${values.amount<0?'-':''}${won(Math.abs(values.amount))}`+
      `</b>`;
  }
}

function updateMovementDescription354(){
  const type=movementType354();
  if(!['deposit','withdrawal'].includes(type))return;

  const description=document
    .getElementById('cashflowDescription');
  if(!description||description.value.trim())return;

  const counterpartyType=movementCounterparty354();

  if(counterpartyType==='investment'){
    const investment=state.investments.find(
      item=>
        item.id===
        document.getElementById('cashflowInvestment354')?.value
    );
    if(investment){
      description.value=
        `${investment.name} `+
        `${type==='deposit'?'투자금 회수':'투자금 출금'}`;
    }
  }else if(counterpartyType==='temporary'){
    description.value=type==='deposit'?'통장 입금 · 임시계정 보관':'통장 출금 · 임시계정 차감';
  }else{
    const account=accountById(
      document.getElementById('cashflowCashAccount354')?.value
    );
    if(account){
      description.value=
        `${account.name} `+
        `${type==='deposit'?'현금 입금':'현금 출금'}`;
    }
  }
}

function updateCashflowMovementUI354(){
  const type=movementType354();
  const movement=
    type==='deposit'||type==='withdrawal';
  const counterpartyType=movementCounterparty354();
  const investment=
    movement&&counterpartyType==='investment';
  const investmentDeposit=
    type==='deposit'&&investment;

  const counterpartyWrap=document
    .getElementById('cashflowCounterpartyTypeWrap354');
  const cashWrap=document
    .getElementById('cashflowCashAccountWrap354');
  const investmentTypeWrap=document
    .getElementById('cashflowInvestmentTypeWrap354');
  const investmentWrap=document
    .getElementById('cashflowInvestmentWrap354');
  const returnWrap=document
    .getElementById('cashflowInvestmentReturnWrap354');
  const amountInput=document.getElementById('cashflowAmount');
  const amountLabel=document
    .getElementById('cashflowAmountLabel354');
  const cashLabel=document
    .getElementById('cashflowCashAccountLabel354');

  if(counterpartyWrap){
    counterpartyWrap.style.display=movement?'block':'none';
  }
  if(cashWrap){
    cashWrap.style.display=
      movement&&counterpartyType==='cash'
        ?'block'
        :'none';
  }
  if(investmentTypeWrap){
    investmentTypeWrap.style.display=
      investment?'block':'none';
  }
  if(investmentWrap){
    investmentWrap.style.display=
      investment?'block':'none';
  }
  if(returnWrap){
    returnWrap.style.display=
      investmentDeposit?'block':'none';
  }

  if(cashLabel){
    cashLabel.textContent=
      type==='deposit'
        ?'출금할 현금계좌'
        :'입금할 현금계좌';
  }

  if(amountInput){
    amountInput.readOnly=investmentDeposit;
    if(!investmentDeposit&&amountLabel){
      amountLabel.textContent=
        type==='deposit'
          ?'입금 금액'
          :type==='withdrawal'
            ?'출금 금액'
            :'금액';
    }
    if(investmentDeposit&&amountLabel){
      amountLabel.textContent='실제 입금액';
      updateInvestmentReturnPreview354();
    }
  }

  populateCashCounterparties354();
}

const updateCashflowUIBefore354=updateCashflowUI;
updateCashflowUI=function(majorId='',subId=''){
  const type=movementType354();

  if(!['deposit','withdrawal'].includes(type)){
    updateCashflowUIBefore354(majorId,subId);
    updateCashflowMovementUI354();
    return;
  }

  const title=document.getElementById('cashflowModalTitle');
  const sourceLabel=document.getElementById('sourceAccountLabel');
  const targetWrap=document.getElementById('targetAccountWrap');
  const target=document.getElementById('cashflowTarget');
  const budgetWrap=document.getElementById('cashflowBudgetSourceWrap');
  const majorWrap=document.getElementById('cashflowMajorWrap');
  const subWrap=document.getElementById('cashflowSubWrap');
  const major=document.getElementById('cashflowMajor');
  const sub=document.getElementById('cashflowSub');
  const description=document.getElementById('cashflowDescription');

  if(title){
    title.textContent=
      type==='deposit'
        ?'통장 입금 입력'
        :'통장 출금 입력';
  }
  if(sourceLabel){
    sourceLabel.textContent=
      type==='deposit'
        ?'입금받을 통장'
        :'출금할 통장';
  }
  if(targetWrap)targetWrap.style.display='none';
  if(target)target.required=false;
  if(budgetWrap)budgetWrap.style.display='none';
  if(majorWrap)majorWrap.style.display='none';
  if(subWrap)subWrap.style.display='none';
  if(major)major.required=false;
  if(sub)sub.required=false;
  if(description){
    description.placeholder=
      type==='deposit'
        ?'예: 투자금 회수, 현금 입금'
        :'예: 투자금 출금, 현금 인출';
  }

  updateCashflowMovementUI354();
};

const openCashflowModalBefore354=openCashflowModal;
openCashflowModal=function(type='income'){
  if(!['deposit','withdrawal'].includes(type)){
    return openCashflowModalBefore354(type);
  }

  const bankAccounts=activeAccounts4823()
    .filter(account=>account.accountType!=='cash');

  if(!bankAccounts.length){
    alert('입출금할 통장을 먼저 등록해주세요.');
    openAccountModal();
    return;
  }

  const form=document.getElementById('cashflowForm');
  form?.reset();

  document.getElementById('cashflowId').value='';
  document.getElementById('cashflowType').value=type;
  document.getElementById('cashflowDate').value=today();
  document.getElementById('cashflowCounterpartyType354').value='cash';
  document.getElementById('cashflowPrincipalReturn354').value='0';
  document.getElementById('cashflowProfit354').value='0';
  document.getElementById('cashflowLoss354').value='0';

  renderSelectors();
  populateCashCounterparties354();

  const accountSelect=document.getElementById('cashflowAccount');
  if(accountSelect){
    const preferred=bankAccounts[0]?.id||'';
    if(
      !accountSelect.value||
      accountById(accountSelect.value)?.accountType==='cash'
    ){
      accountSelect.value=preferred;
    }
  }

  updateCashflowUI();
  openDialog('cashflowModal');
  installMoneyInputs();
};

const editCashflowBefore354=editCashflow;
editCashflow=function(id){
  const flow=state.cashflows.find(item=>item.id===id);

  if(
    !flow||
    !['deposit','withdrawal'].includes(flow.type)
  ){
    return editCashflowBefore354(id);
  }

  const form=document.getElementById('cashflowForm');
  form?.reset();
  renderSelectors();

  document.getElementById('cashflowId').value=flow.id;
  document.getElementById('cashflowType').value=flow.type;
  document.getElementById('cashflowDate').value=flow.date||today();
  document.getElementById('cashflowAccount').value=
    flow.accountId||'';
  document.getElementById('cashflowDescription').value=
    flow.description||'';
  document.getElementById('cashflowAmount').value=
    Number(flow.amount||0).toLocaleString('ko-KR');
  document.getElementById('cashflowMemo').value=
    flow.memo||'';

  document.getElementById('cashflowCounterpartyType354').value=
    flow.counterpartyType||'cash';
  document.getElementById('cashflowInvestmentType354').value=
    flow.investmentType||'auction';

  populateCashCounterparties354();

  document.getElementById('cashflowCashAccount354').value=
    flow.counterpartyAccountId||'';
  document.getElementById('cashflowInvestment354').value=
    flow.investmentId||'';
  document.getElementById('cashflowPrincipalReturn354').value=
    Number(flow.investmentPrincipalReturn||0)
      .toLocaleString('ko-KR');
  document.getElementById('cashflowProfit354').value=
    Number(flow.investmentProfit||0)
      .toLocaleString('ko-KR');
  document.getElementById('cashflowLoss354').value=
    Number(flow.investmentLoss||0)
      .toLocaleString('ko-KR');

  updateCashflowUI();
  openDialog('cashflowModal');
  installMoneyInputs();
};

document.getElementById('cashflowCounterpartyType354')
  ?.addEventListener('change',()=>{
    updateCashflowMovementUI354();
    updateMovementDescription354();
  });

document.getElementById('cashflowInvestmentType354')
  ?.addEventListener('change',()=>{
    populateCashCounterparties354();
    updateMovementDescription354();
  });

document.getElementById('cashflowInvestment354')
  ?.addEventListener('change',updateMovementDescription354);

document.getElementById('cashflowCashAccount354')
  ?.addEventListener('change',updateMovementDescription354);

[
  'cashflowPrincipalReturn354',
  'cashflowProfit354',
  'cashflowLoss354'
].forEach(id=>{
  document.getElementById(id)
    ?.addEventListener(
      'input',
      updateInvestmentReturnPreview354
    );
});

// 기존 35.3 저장 리스너를 제거하고 입출금 연동형 저장으로 교체
function installCashflowSubmit354(){
  const oldForm=document.getElementById('cashflowForm');
  if(!oldForm||oldForm.dataset.submit354==='1')return;

  const form=oldForm.cloneNode(true);
  form.dataset.submit353='1';
  form.dataset.submit354='1';

  form.querySelectorAll('[data-money-ready]')
    .forEach(element=>{
      delete element.dataset.moneyReady;
    });

  oldForm.replaceWith(form);

  form.querySelector('#cashflowType')
    ?.addEventListener('change',()=>{
      updateCashflowUI();
      setTimeout(updateLoanCategoryHint,0);
    });

  form.querySelector('#cashflowMajor')
    ?.addEventListener('change',()=>{
      const type=
        document.getElementById('cashflowType')?.value||
        'expense';

      if(type==='income'||type==='expense'){
        fillSubSelect(
          document.getElementById('cashflowSub'),
          type,
          document.getElementById('cashflowMajor').value
        );
      }
      setTimeout(updateLoanCategoryHint,0);
    });

  form.querySelector('#cashflowSub')
    ?.addEventListener(
      'change',
      updateLoanCategoryHint
    );

  form.querySelector('#cashflowCounterpartyType354')
    ?.addEventListener('change',()=>{
      updateCashflowMovementUI354();
      updateMovementDescription354();
    });

  form.querySelector('#cashflowInvestmentType354')
    ?.addEventListener('change',()=>{
      populateCashCounterparties354();
      updateMovementDescription354();
    });

  form.querySelector('#cashflowInvestment354')
    ?.addEventListener(
      'change',
      updateMovementDescription354
    );

  form.querySelector('#cashflowCashAccount354')
    ?.addEventListener(
      'change',
      updateMovementDescription354
    );

  [
    'cashflowPrincipalReturn354',
    'cashflowProfit354',
    'cashflowLoss354'
  ].forEach(id=>{
    form.querySelector(`#${id}`)
      ?.addEventListener(
        'input',
        updateInvestmentReturnPreview354
      );
  });

  form.addEventListener('submit',event=>{
    event.preventDefault();
    if(!form.reportValidity())return;

    const id=document.getElementById('cashflowId').value;
    const type=document.getElementById('cashflowType').value;
    const accountId=
      document.getElementById('cashflowAccount').value;
    const target=
      document.getElementById('cashflowTarget').value;
    const movement=
      type==='deposit'||type==='withdrawal';

    if(type==='transfer'&&accountId===target){
      alert('보내는 통장과 받는 통장을 다르게 선택해주세요.');
      return;
    }

    let counterpartyType='';
    let counterpartyAccountId='';
    let investmentId='';
    let investmentType='';
    let investmentPrincipalReturn=0;
    let investmentProfit=0;
    let investmentLoss=0;
    let amount=parseMoney(
      document.getElementById('cashflowAmount').value
    );

    if(movement){
      counterpartyType=
        document
          .getElementById('cashflowCounterpartyType354')
          .value;

      if(counterpartyType==='cash'){
        counterpartyAccountId=
          document
            .getElementById('cashflowCashAccount354')
            .value;

        if(!counterpartyAccountId){
          alert('현금계좌를 선택해주세요.');
          return;
        }

        if(counterpartyAccountId===accountId){
          alert('통장과 현금계좌를 다르게 선택해주세요.');
          return;
        }
      }else if(counterpartyType==='investment'){
        investmentType=
          document
            .getElementById('cashflowInvestmentType354')
            .value;
        investmentId=
          document
            .getElementById('cashflowInvestment354')
            .value;

        if(!investmentId){
          alert('투자 거래처를 선택해주세요.');
          return;
        }

        if(type==='deposit'){
          const values=movementInvestmentAmount354();
          investmentPrincipalReturn=values.principal;
          investmentProfit=values.profit;
          investmentLoss=values.loss;
          amount=values.amount;

          if(amount<=0){
            alert('회수 원금 + 수익 − 손실의 결과가 0원보다 커야 합니다.');
            return;
          }
        }
      }

      if(amount<=0){
        alert('입출금 금액은 0원보다 크게 입력해주세요.');
        return;
      }
    }

    const categoryType=
      type==='income'||type==='expense';

    const category=categoryType
      ?selectedCategory(
        document.getElementById('cashflowMajor'),
        document.getElementById('cashflowSub')
      )
      :{
        majorCategoryId:'',
        subCategoryId:'',
        majorCategory:'',
        subCategory:''
      };

    if(categoryType&&!category){
      alert('대분류와 소분류를 선택해주세요.');
      return;
    }

    const oldFlow=id
      ?state.cashflows.find(item=>item.id===id)
      :null;

    const keepRecurring=
      !movement&&
      oldFlow?.recurringItemId;

    const recurringMeta=keepRecurring
      ?{
        recurringItemId:oldFlow.recurringItemId,
        recurringMonth:oldFlow.recurringMonth,
        generatedByRecurring:true,
        recurringOverride:true
      }
      :{};

    // 47.16차: 이체예정에서 완료된 거래를 통장 거래내역에서 수정해도
    // 예정/완료 표식과 완료일이 사라지지 않도록 보존합니다.
    const plannedTransferMeta=
      oldFlow?.plannedTopup&&type==='transfer'
        ?{
          plannedTopup:true,
          plannedCompleted:Boolean(oldFlow.plannedCompleted),
          plannedCompletedDate:oldFlow.plannedCompletedDate||'',
          cardBillingMonth:oldFlow.cardBillingMonth||'',
          overdraftPriorityMode:oldFlow.overdraftPriorityMode||'',
          manualScheduledTransfer368:Boolean(oldFlow.manualScheduledTransfer368)
        }
        :{};

    const flow={
      id:id||uid('flow'),
      type,
      date:document.getElementById('cashflowDate').value,
      accountId,
      targetAccountId:type==='transfer'?target:'',
      description:
        document
          .getElementById('cashflowDescription')
          .value
          .trim(),
      amount,
      ...category,
      memo:
        document
          .getElementById('cashflowMemo')
          .value
          .trim(),
      ...recurringMeta,
      ...plannedTransferMeta,
      debtId:oldFlow?.debtId||'',
      budgetSource:type==='expense'
        ?(
          document
            .getElementById('cashflowBudgetSource')
            .value||
          'personal'
        )
        :'personal',
      purposeReceiptId:
        oldFlow?.purposeReceiptId||'',
      excludeFromIncome:
        movement
          ?true
          :false,
      counterpartyType:movement
        ?counterpartyType
        :'',
      counterpartyAccountId:movement
        ?counterpartyAccountId
        :'',
      investmentId:movement
        ?investmentId
        :'',
      investmentType:movement
        ?investmentType
        :'',
      investmentPrincipalReturn,
      investmentProfit,
      investmentLoss,
      // 47.16차: 새 임시계정 거래는 '통장에 실제 입금/출금된 금액을 임시로 보관·차감' 의미로 저장합니다.
      // 기존 임시계정 거래는 예전 방향 의미를 그대로 보존합니다.
      temporarySemantics4715: movement&&counterpartyType==='temporary'
        ?(oldFlow?(oldFlow.temporarySemantics4715||'legacy'):'hold')
        :''
    };

    // 47.94: 대여금 자동 생성과 '나중에 받을 돈' 다건 생성을 동시에 실행하지 않습니다.
    const explicitReceivables481 = type==='expense' &&
      Boolean(document.getElementById('cashflowReimbursementEnabled4724')?.checked);
    const debtType=categoryType
      ?(explicitReceivables481 && linkedDebtType(type,category)==='receivable'
        ?'' : linkedDebtType(type,category))
      :'';

    if(debtType){
      let debt=flow.debtId
        ?state.debts.find(item=>item.id===flow.debtId)
        :null;
      const label=
        debtType==='receivable'
          ?'대여금'
          :'차입금';

      if(debt&&debt.type!==debtType){
        const processed=
          (debt.payments||[])
            .reduce(
              (sum,payment)=>
                sum+Number(payment.amount||0),
              0
            )
          +Number(debt.waivedAmount||0);

        if(processed>0){
          alert('연결된 받을 돈·줄 돈에 처리내역이 있어 거래 종류를 바꿀 수 없습니다.');
          return;
        }

        state.debts=state.debts
          .filter(item=>item.id!==debt.id);
        debt=null;
        flow.debtId='';
      }

      if(!debt){
        debt={
          id:uid('debt'),
          type:debtType,
          person:flow.description,
          title:`${flow.description} ${label}`,
          amount:flow.amount,
          originalAmount:flow.amount,
          date:flow.date,
          dueDate:'',
          memo:flow.memo,
          payments:[],
          waivedAmount:0,
          closedReason:'',
          sourceCashflowId:flow.id
        };
        state.debts.push(debt);
        flow.debtId=debt.id;
      }else{
        const processed=
          (debt.payments||[])
            .reduce(
              (sum,payment)=>
                sum+Number(payment.amount||0),
              0
            )
          +Number(debt.waivedAmount||0);

        if(flow.amount<processed){
          alert('이미 처리된 금액보다 원래 금액을 작게 수정할 수 없습니다.');
          return;
        }

        debt.type=debtType;
        debt.person=flow.description;
        debt.title=`${flow.description} ${label}`;
        debt.amount=flow.amount;
        debt.originalAmount=Math.max(
          Number(debt.originalAmount||0),
          flow.amount
        );
        debt.date=flow.date;
        debt.memo=flow.memo;
        debt.sourceCashflowId=flow.id;
      }
    }else if(oldFlow?.debtId){
      const debt=state.debts.find(
        item=>item.id===oldFlow.debtId
      );
      const processed=
        (debt?.payments||[]).length||
        Number(debt?.waivedAmount||0)>0;

      if(debt&&processed){
        alert('연결된 받을 돈·줄 돈에 처리내역이 있어 분류를 변경할 수 없습니다.');
        return;
      }

      state.debts=state.debts.filter(
        item=>item.id!==oldFlow.debtId
      );
      flow.debtId='';
    }

    state.cashflows=id
      ?state.cashflows.map(item=>
        item.id===id
          ?normalizeMovement354(flow)
          :item
      )
      :[
        ...state.cashflows,
        normalizeMovement354(flow)
      ];

    closeDialog('cashflowModal');
    saveState();
  });

  installMoneyInputs();
}

// ── All 탭 입출금 표시 ──
function movementCounterpartyName354(flow){
  if(flow.counterpartyType==='temporary'){
    return '임시계정';
  }
  if(flow.counterpartyType==='investment'){
    return state.investments.find(
      item=>item.id===flow.investmentId
    )?.name||'삭제된 투자처';
  }
  return accountById(
    flow.counterpartyAccountId
  )?.name||'현금계좌 미지정';
}

function movementBreakdownText354(flow){
  if(
    flow.type!=='deposit'||
    flow.counterpartyType!=='investment'
  )return '';

  return (
    `회수 원금 ${won(flow.investmentPrincipalReturn||0)} · `+
    `수익 ${won(flow.investmentProfit||0)} · `+
    `손실 ${won(flow.investmentLoss||0)}`
  );
}

const allMonthlyRowsBefore354=allMonthlyRows310;
allMonthlyRows310=function(month){
  const rows=allMonthlyRowsBefore354(month)
    .map(row=>{
      if(
        row.flowType==='deposit'&&
        row.raw
      ){
        const flow=normalizeMovement354(row.raw);
        return {
          ...row,
          counterpartyName354:
            movementCounterpartyName354(flow),
          movementBreakdown354:
            movementBreakdownText354(flow),
          raw:flow
        };
      }
      return row;
    });

  const withdrawals=(state.cashflows||[])
    .filter(flow=>
      flow.type==='withdrawal'&&
      (!month||(flow.date||'').slice(0,7)===month)
    )
    .map(flow=>{
      const account=accountById(flow.accountId);
      return {
        kind:'withdrawal',
        flowType:'withdrawal',
        id:flow.id,
        date:flow.date||'',
        title:flow.description||'통장 출금',
        amount:Number(flow.amount||0),
        sourceId:flow.accountId||'',
        sourceName:account?.name||'통장 미지정',
        sourceColor:safeColor(
          account?.color,
          '#b66a00'
        ),
        majorId:'',
        subId:'',
        major:'통장 출금',
        sub:'지출 제외',
        memo:flow.memo||'',
        counterpartyName354:
          movementCounterpartyName354(flow),
        movementBreakdown354:'',
        raw:normalizeMovement354(flow)
      };
    });

  return [...rows,...withdrawals]
    .sort((a,b)=>
      (b.date||'').localeCompare(a.date||'')||
      String(b.id).localeCompare(String(a.id))
    );
};

const allCommonFilterBefore354=allCommonFilter310;
allCommonFilter310=function(
  rows,
  {ignoreFlowType=false}={}
){
  const source=
    document
      .getElementById('purchaseSourceFilter275')
      ?.value||
    '';

  if(source==='purpose'){
    return allCommonFilterBefore354(
      rows,
      {ignoreFlowType}
    );
  }

  const flowType=ignoreFlowType
    ?''
    :(
      document
        .getElementById('purchaseFlowTypeFilter310')
        ?.value||
      ''
    );
  const cardId=
    document
      .getElementById('purchaseCardFilter')
      ?.value||
    '';
  const accountId=
    document
      .getElementById('purchaseAccountFilter312')
      ?.value||
    '';
  const major=
    document
      .getElementById('purchaseMajorFilter')
      ?.value||
    '';
  const sub=
    document
      .getElementById('purchaseSubFilter')
      ?.value||
    '';
  const query=(
    document
      .getElementById('purchaseSearch')
      ?.value||
    ''
  ).trim().toLowerCase();

  return rows.filter(row=>{
    if(flowType&&row.flowType!==flowType)return false;
    if(source==='card'&&row.kind!=='card')return false;
    if(source==='account'&&row.kind==='card')return false;
    if(
      cardId&&
      (row.kind!=='card'||row.sourceId!==cardId)
    )return false;
    if(
      accountId&&
      (row.kind==='card'||row.sourceId!==accountId)
    )return false;
    if(major&&row.majorId!==major)return false;
    if(sub&&row.subId!==sub)return false;

    const typeText=
      row.flowType==='income'
        ?'소득'
        :row.flowType==='deposit'
          ?'통장 입금 소득 제외'
          :row.flowType==='withdrawal'
            ?'통장 출금 지출 제외'
            :'지출 소비';

    if(
      query&&
      !(
        `${row.title} ${row.sourceName} `+
        `${row.major} ${row.sub} ${row.memo} `+
        `${row.counterpartyName354||''} `+
        `${row.movementBreakdown354||''} `+
        `${typeText}`
      ).toLowerCase().includes(query)
    )return false;

    return true;
  });
};

const allCategoryOptionsBefore354=allCategoryOptions310;
allCategoryOptions310=function(){
  const type=
    document
      .getElementById('purchaseFlowTypeFilter310')
      ?.value||
    '';

  if(type==='deposit'||type==='withdrawal'){
    return [];
  }
  return allCategoryOptionsBefore354();
};

const syncAllFiltersBefore354=syncAllFilters310;
syncAllFilters310=function(changed=''){
  syncAllFiltersBefore354(changed);

  const type=
    document.getElementById('purchaseFlowTypeFilter310');
  const source=
    document.getElementById('purchaseSourceFilter275');
  const card=
    document.getElementById('purchaseCardFilter');
  const account=
    document.getElementById('purchaseAccountFilter312');
  const major=
    document.getElementById('purchaseMajorFilter');
  const sub=
    document.getElementById('purchaseSubFilter');

  const movement=
    type?.value==='deposit'||
    type?.value==='withdrawal';
  const purpose=source?.value==='purpose';

  if(movement&&!purpose){
    if(source?.value==='card')source.value='account';
    if(source&&!source.value)source.value='account';

    if(card){
      card.value='';
      card.disabled=true;
    }
    if(account)account.disabled=false;
  }

  if(major){
    major.disabled=movement;
    if(movement)major.value='';
  }
  if(sub){
    sub.disabled=movement;
    if(movement)sub.value='';
  }
};

allTableHtml310=function(rows,{compact=false}={}){
  if(!rows.length){
    return '<div class="empty">선택한 달의 소득·통장 입출금·소비 내역이 없습니다.</div>';
  }

  return `<div class="table-wrap"><table>
    <thead><tr>
      <th>날짜</th>
      <th>구분</th>
      <th>카드·통장</th>
      <th>항목</th>
      <th>분류·거래처</th>
      <th>금액</th>
      ${compact?'':'<th>관리</th>'}
    </tr></thead>
    <tbody>${rows.map(row=>{
      const raw=row.raw||{};
      const isCard=row.kind==='card';
      const isIncome=row.flowType==='income';
      const isDeposit=row.flowType==='deposit';
      const isWithdrawal=
        row.flowType==='withdrawal';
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

      const sourceHtml=
        `<span class="badge ${isCard?'card':'transfer'}" `+
        `style="border-left:4px solid ${row.sourceColor}">`+
        `${esc(row.sourceName)}`+
        `</span>`;

      const recurring=raw.recurringItemId
        ?`<div class="generated-note">매월 ${
          isIncome
            ?'고정수입'
            :isCard
              ?'카드 고정지출'
              :'통장 고정지출'
        } 반영</div>`
        :'';

      const cardMeta=isCard
        ?`${Number(raw.installmentMonths||1)>1
          ?Number(raw.installmentMonths)+'개월 할부'
          :'일시불'
        }${(raw.schedules||[]).length
          ?' · '+(raw.schedules||[])
            .map(schedule=>
              `${schedule.billingMonth} ${won(schedule.amount)}`
            )
            .join(' / ')
          :''
        }`
        :'';

      const settleMeta=
        !isCard&&raw.settled
          ?`${isIncome||isDeposit
            ?'입금'
            :'출금'
          } 확인 ${esc(raw.settledDate||raw.date||'')}`
          :'';

      const movementMeta=
        isDeposit||isWithdrawal
          ?`${row.counterpartyName354||'거래처 미지정'} · `+
            `${isDeposit?'소득 제외':'지출 제외'}`
          :'';

      const meta=[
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

      const signedAmount=
        `${positive?'+':'-'}${won(row.amount)}`;

      const categoryText=
        isDeposit||isWithdrawal
          ?`${raw.counterpartyType==='investment'
            ?investmentTypeLabel353(raw.investmentType)
            :'현금계좌'
          } · ${esc(row.counterpartyName354||'미지정')}`
          :categoryDisplay(
            row.major,
            row.sub,
            row.majorId
          );

      const actions=isCard
        ?`<button type="button" class="small-btn"
             onclick="event.stopPropagation();editPurchase('${row.id}')">수정</button>
           <button type="button" class="small-btn danger"
             onclick="event.stopPropagation();deletePurchase('${row.id}')">삭제</button>`
        :`<button type="button" class="small-btn"
             onclick="event.stopPropagation();editCashflow('${row.id}')">수정</button>
           <button type="button" class="small-btn danger"
             onclick="event.stopPropagation();deleteCashflow('${row.id}')">삭제</button>`;

      return `<tr class="editable-row-277"
        tabindex="0"
        role="button"
        onclick='openDetailEditor277(${JSON.stringify(editorKind)},${JSON.stringify(row.id)})'
        onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click()}">
        <td data-label="날짜">${esc(row.date)}</td>
        <td data-label="구분">
          <span class="badge ${badgeClass}">
            ${kindText}
          </span>
        </td>
        <td data-label="카드·통장">${sourceHtml}</td>
        <td data-label="항목">
          <b>${esc(row.title)}</b>
          ${recurring}
          ${meta
            ?`<div class="spending-meta-275">${esc(meta)}</div>`
            :''
          }
        </td>
        <td data-label="분류·거래처">${categoryText}</td>
        <td data-label="금액"
          class="amount ${amountClass}">
          ${signedAmount}
        </td>
        ${compact?'':`<td data-label="관리">${actions}</td>`}
      </tr>`;
    }).join('')}</tbody>
  </table></div>`;
};
monthlySpendingTableHtml275=allTableHtml310;

renderAllSummary310=function(rows){
  const element=
    document.getElementById('purchaseListSummary275');
  if(!element)return;

  const incomes=rows.filter(
    row=>row.flowType==='income'
  );
  const deposits=rows.filter(
    row=>row.flowType==='deposit'
  );
  const withdrawals=rows.filter(
    row=>row.flowType==='withdrawal'
  );
  const expenses=rows.filter(
    row=>row.flowType==='expense'
  );

  const sum=list=>list.reduce(
    (total,row)=>total+Number(row.amount||0),
    0
  );

  const incomeTotal=sum(incomes);
  const depositTotal=sum(deposits);
  const withdrawalTotal=sum(withdrawals);
  const expenseTotal=sum(expenses);
  const net=
    incomeTotal+
    depositTotal-
    withdrawalTotal-
    expenseTotal;

  element.innerHTML=
    `<span class="summary-chip-275">전체 <b>${rows.length}건</b></span>`+
    `<span class="summary-chip-275">소득 <b class="all-flow-positive-310">${incomes.length}건 · ${won(incomeTotal)}</b></span>`+
    `<span class="summary-chip-275">통장입금 <b class="all-flow-deposit-353">${deposits.length}건 · ${won(depositTotal)}</b></span>`+
    `<span class="summary-chip-275">통장출금 <b class="all-flow-withdrawal-354">${withdrawals.length}건 · ${won(withdrawalTotal)}</b></span>`+
    `<span class="summary-chip-275">소비 <b class="all-flow-negative-310">${expenses.length}건 · ${won(expenseTotal)}</b></span>`+
    `<span class="summary-chip-275">통장 증감 <b class="${net>=0?'all-flow-positive-310':'all-flow-negative-310'}">${net>=0?'+':'-'}${won(Math.abs(net))}</b></span>`;
};

setAllCalendarMode310=function(mode){
  allCalendarMode310=[
    'all',
    'income',
    'deposit',
    'withdrawal',
    'expense'
  ].includes(mode)
    ?mode
    :'all';

  document
    .querySelectorAll('[data-all-calendar-mode-310]')
    .forEach(button=>{
      const active=
        button.dataset.allCalendarMode310===
        allCalendarMode310;
      button.classList.toggle('primary',active);
      button.classList.toggle(
        'mode-selected-313',
        active
      );
      button.classList.toggle(
        'mode-unselected-313',
        !active
      );
    });

  const title=
    document.getElementById('allCalendarTitle310');
  const description=
    document.getElementById('allCalendarDesc310');

  if(title){
    title.textContent=
      allCalendarMode310==='income'
        ?'월 소득 달력'
        :allCalendarMode310==='deposit'
          ?'월 통장 입금 달력'
          :allCalendarMode310==='withdrawal'
            ?'월 통장 출금 달력'
            :allCalendarMode310==='expense'
              ?'월 소비 달력'
              :'월 소득·입금·출금·소비 달력';
  }

  if(description){
    description.textContent=
      allCalendarMode310==='income'
        ?'날짜별 소득 합계와 건수를 확인합니다.'
        :allCalendarMode310==='deposit'
          ?'소득으로 잡히지 않는 통장 입금 합계와 건수를 확인합니다.'
          :allCalendarMode310==='withdrawal'
            ?'지출로 잡히지 않는 통장 출금 합계와 건수를 확인합니다.'
            :allCalendarMode310==='expense'
              ?'날짜별 카드·통장 소비 합계와 건수를 확인합니다.'
              :'날짜별 소득·통장 입출금과 소비를 동시에 비교합니다.';
  }

  renderPurchaseCalendar();
};

openAllDayDetail310=function(date){
  const rows=allCalendarRows310()
    .filter(row=>row.date===date);

  const incomes=rows.filter(
    row=>row.flowType==='income'
  );
  const deposits=rows.filter(
    row=>row.flowType==='deposit'
  );
  const withdrawals=rows.filter(
    row=>row.flowType==='withdrawal'
  );
  const expenses=rows.filter(
    row=>row.flowType==='expense'
  );

  const sum=list=>list.reduce(
    (total,row)=>total+Number(row.amount||0),
    0
  );

  const incomeTotal=sum(incomes);
  const depositTotal=sum(deposits);
  const withdrawalTotal=sum(withdrawals);
  const expenseTotal=sum(expenses);
  const net=
    incomeTotal+
    depositTotal-
    withdrawalTotal-
    expenseTotal;

  const body=document.getElementById('monthlyDetailBody');
  const summary=
    document.getElementById('monthlyDetailSummary');
  const title=
    document.getElementById('monthlyDetailTitle');

  if(title){
    title.textContent=
      `${Number(date.slice(5,7))}월 `+
      `${Number(date.slice(8))}일 소득·입출금·소비`;
  }

  if(summary){
    summary.innerHTML=
      `소득 <b class="all-flow-positive-310">${won(incomeTotal)}</b> · `+
      `입금 <b class="all-flow-deposit-353">${won(depositTotal)}</b> · `+
      `출금 <b class="all-flow-withdrawal-354">${won(withdrawalTotal)}</b> · `+
      `소비 <b class="all-flow-negative-310">${won(expenseTotal)}</b> · `+
      `통장 증감 <b>${net>=0?'+':'-'}${won(Math.abs(net))}</b>`;
  }

  if(body){
    body.innerHTML=rows.length
      ?rows.map(row=>{
        const isIncome=row.flowType==='income';
        const isDeposit=row.flowType==='deposit';
        const isWithdrawal=
          row.flowType==='withdrawal';
        const isCancel=Boolean(row.cardCancellationConsumption4870);

        const signed=
          isIncome||isDeposit
            ?Number(row.amount||0)
            :isCancel
              ?Number(row.amount||0)
              :-Number(row.amount||0);

        const label=isIncome
          ?'소득'
          :isDeposit
            ?'통장입금'
            :isWithdrawal
              ?'통장출금'
              :isCancel
                ?'카드취소'
                :row.kind==='card'
                  ?'카드지출'
                  :'통장지출';

        const badge=isIncome
          ?'income'
          :isDeposit
            ?'deposit-353'
            :isWithdrawal
              ?'withdrawal-354'
              :isCancel
                ?'transfer'
                :row.kind==='card'
                  ?'card'
                  :'expense';

        const detail=
          isDeposit||isWithdrawal
            ?`${label} · ${row.sourceName} · `+
              `${row.counterpartyName354||'거래처 미지정'} · `+
              `${isDeposit?'소득 제외':'지출 제외'}`+
              `${row.movementBreakdown354
                ?' · '+row.movementBreakdown354
                :''
              }`
            :`${label} · ${row.sourceName} · `+
              `${categoryDisplay(row.major,row.sub,row.majorId)}`+
              `${row.memo?' · '+row.memo:''}`;

        return detailActionRow277(
          row.title,
          signed,
          detail,
          row.kind==='card'?'purchase':'cashflow',
          row.id,
          `<span class="badge ${badge}">${label}</span>`
        );
      }).join('')
      :'<div class="empty">이 날짜의 내역이 없습니다.</div>';
  }

  openDialog('monthlyDetailModal');
};

renderPurchaseCalendar=function(){
  const element=
    document.getElementById('purchaseCalendar');
  if(!element)return;

  const month=
    document
      .getElementById('purchaseMonthFilter')
      ?.value||
    currentMonth();
  const first=new Date(month+'-01T00:00:00');
  const start=(first.getDay()+6)%7;
  const days=daysInMonth(month);
  const map={};

  allCalendarRows310().forEach(row=>{
    if((row.date||'').slice(0,7)!==month)return;

    const day=Number((row.date||'').slice(8));
    map[day]=map[day]||{
      income:0,
      deposit:0,
      withdrawal:0,
      expense:0,
      incomeCount:0,
      depositCount:0,
      withdrawalCount:0,
      expenseCount:0
    };

    if(row.flowType==='income'){
      map[day].income+=Number(row.amount||0);
      map[day].incomeCount++;
    }else if(row.flowType==='deposit'){
      map[day].deposit+=Number(row.amount||0);
      map[day].depositCount++;
    }else if(row.flowType==='withdrawal'){
      map[day].withdrawal+=Number(row.amount||0);
      map[day].withdrawalCount++;
    }else{
      map[day].expense+=Number(row.amount||0);
      map[day].expenseCount++;
    }
  });

  const cells=Array.from(
    {length:start},
    ()=>'<div class="calendar-day empty-day"></div>'
  );

  for(let day=1;day<=days;day++){
    const value=map[day];
    const date=
      `${month}-${String(day).padStart(2,'0')}`;

    if(value){
      const net=
        value.income+
        value.deposit-
        value.withdrawal-
        value.expense;

      const incomeHtml=value.incomeCount
        ?`<div class="all-calendar-income-310">소득 +${won(value.income)} · ${value.incomeCount}건</div>`
        :'';

      const depositHtml=value.depositCount
        ?`<div class="all-calendar-income-310 all-flow-deposit-353">입금 +${won(value.deposit)} · ${value.depositCount}건</div>`
        :'';

      const withdrawalHtml=value.withdrawalCount
        ?`<div class="all-calendar-expense-310 all-flow-withdrawal-354">출금 -${won(value.withdrawal)} · ${value.withdrawalCount}건</div>`
        :'';

      const expenseHtml=value.expenseCount
        ?`<div class="all-calendar-expense-310">소비 ${value.expense<0?'+':value.expense>0?'-':''}${won(Math.abs(value.expense))} · ${value.expenseCount}건</div>`
        :'';

      const positiveCount=
        value.incomeCount+value.depositCount;
      const negativeCount=
        value.withdrawalCount+value.expenseCount;

      const netHtml=
        allCalendarMode310==='all'&&
        positiveCount>0&&
        negativeCount>0
          ?`<div class="all-calendar-net-310">증감 ${net>=0?'+':'-'}${won(Math.abs(net))}</div>`
          :'';

      cells.push(`
        <button type="button"
          class="calendar-day calendar-day-clickable-277"
          onclick='openAllDayDetail310(${JSON.stringify(date)})'
          aria-label="${day}일 소득, 입출금과 소비 상세 보기">
          <div class="calendar-date">${day}</div>
          <div class="all-calendar-values-310">
            ${incomeHtml}${depositHtml}${withdrawalHtml}${expenseHtml}${netHtml}
          </div>
        </button>`);
    }else{
      cells.push(`
        <div class="calendar-day all-calendar-day-empty-310">
          <div class="calendar-date">${day}</div>
          <div class="calendar-count">내역 없음</div>
        </div>`);
    }
  }

  element.innerHTML=`
    <div class="calendar-grid">
      ${['월','화','수','목','금','토','일']
        .map(day=>
          `<div class="calendar-head">${day}</div>`
        )
        .join('')}
      ${cells.join('')}
    </div>`;
};

// 통장 장부: 주 통장과 현금계좌 양쪽 모두 표시
accountLedger=function(month,accountId=''){
  const rows=[];

  (state.cashflows||[]).forEach(flow=>{
    if((flow.date||'').slice(0,7)!==month)return;

    const amount=Number(flow.amount||0);

    if(flow.type==='income'&&
       (!accountId||flow.accountId===accountId)){
      rows.push({
        date:flow.date,
        type:'income',
        title:flow.description||'소득',
        category:categoryDisplay(
          flow.majorCategory,
          flow.subCategory,
          flow.majorCategoryId
        ),
        account:accountById(flow.accountId)?.name||'',
        amount,
        id:flow.id,
        editable:true,
        recurring:Boolean(flow.recurringItemId)
      });
    }

    if(flow.type==='expense'&&
       (!accountId||flow.accountId===accountId)){
      rows.push({
        date:flow.date,
        type:'expense',
        title:flow.description||'통장 지출',
        category:categoryDisplay(
          flow.majorCategory,
          flow.subCategory,
          flow.majorCategoryId
        ),
        account:accountById(flow.accountId)?.name||'',
        amount:-amount,
        id:flow.id,
        editable:true,
        recurring:Boolean(flow.recurringItemId)
      });
    }

    if(flow.type==='transfer'){
      if(flow.recurringSavings&&flow.accountId&&flow.accountId===flow.targetAccountId){
        if(!accountId||flow.accountId===accountId)rows.push({
          date:flow.date,type:'savings',title:flow.description||'고정저축',
          category:'같은 통장 내 저축 · 실제 잔액 변동 없음',
          account:accountById(flow.accountId)?.name||'',amount:0,id:flow.id,editable:true,recurring:true
        });
        return;
      }
      if(!accountId||flow.accountId===accountId){
        rows.push({
          date:flow.date,
          type:'transfer',
          title:flow.description||'통장 이체',
          category:`→ ${accountById(flow.targetAccountId)?.name||''}`,
          account:accountById(flow.accountId)?.name||'',
          amount:-amount,
          id:flow.id,
          editable:true,
          recurring:Boolean(flow.recurringItemId)
        });
      }
      if(
        flow.targetAccountId!==flow.accountId&&
        (!accountId||flow.targetAccountId===accountId)
      ){
        rows.push({
          date:flow.date,
          type:'transfer',
          title:flow.description||'통장 이체',
          category:`← ${accountById(flow.accountId)?.name||''}`,
          account:accountById(flow.targetAccountId)?.name||'',
          amount,
          id:flow.id,
          editable:true,
          recurring:Boolean(flow.recurringItemId)
        });
      }
    }

    if(flow.type==='deposit'){
      const counterparty=
        movementCounterpartyName354(flow);

      if(!accountId||flow.accountId===accountId){
        rows.push({
          date:flow.date,
          type:'deposit',
          title:flow.description||'통장 입금',
          category:`← ${counterparty} · 소득 제외`,
          account:accountById(flow.accountId)?.name||'',
          amount,
          id:flow.id,
          editable:true,
          recurring:false
        });
      }

      if(
        flow.counterpartyType==='cash'&&
        (!accountId||
         flow.counterpartyAccountId===accountId)
      ){
        rows.push({
          date:flow.date,
          type:'withdrawal',
          title:flow.description||'현금계좌 출금',
          category:`→ ${accountById(flow.accountId)?.name||''}`,
          account:accountById(flow.counterpartyAccountId)?.name||'',
          amount:-amount,
          id:flow.id,
          editable:true,
          recurring:false
        });
      }
    }

    if(flow.type==='withdrawal'){
      const counterparty=
        movementCounterpartyName354(flow);

      if(!accountId||flow.accountId===accountId){
        rows.push({
          date:flow.date,
          type:'withdrawal',
          title:flow.description||'통장 출금',
          category:`→ ${counterparty} · 지출 제외`,
          account:accountById(flow.accountId)?.name||'',
          amount:-amount,
          id:flow.id,
          editable:true,
          recurring:false
        });
      }

      if(
        flow.counterpartyType==='cash'&&
        (!accountId||
         flow.counterpartyAccountId===accountId)
      ){
        rows.push({
          date:flow.date,
          type:'deposit',
          title:flow.description||'현금계좌 입금',
          category:`← ${accountById(flow.accountId)?.name||''}`,
          account:accountById(flow.counterpartyAccountId)?.name||'',
          amount,
          id:flow.id,
          editable:true,
          recurring:false
        });
      }
    }
  });

  const ledgerCardGroups445=new Map();
  allSchedules().forEach(schedule=>{
    if(
      !schedule.paid||
      !(schedule.paidDate||'').startsWith(month)
    )return;

    if(
      accountId&&
      schedule.paidAccountId!==accountId
    )return;

    const billingMonth=schedule.billingMonth||month;
    const key=[schedule.paidDate||'',schedule.paidAccountId||'',schedule.card?.id||schedule.card?.name||'card',billingMonth].join('|');
    let group=ledgerCardGroups445.get(key);
    if(!group){
      group={
        date:schedule.paidDate,
        type:'cardpay',
        title:`${schedule.card?.name||'카드'} 카드값`,
        category:`${billingMonth} 청구`,
        account:accountById(schedule.paidAccountId)?.name||'',
        amount:0,
        id:'',
        editable:false,
        recurring:false,
        cardPaymentGroup445:true,
        cardDetails445:[]
      };
      ledgerCardGroups445.set(key,group);
    }
    const amount=Number(schedule.amount||0);
    group.amount-=amount;
    group.cardDetails445.push({
      merchant:schedule.purchase?.merchant||'카드 결제',
      purchaseDate:schedule.purchase?.date||'',
      amount,
      scheduleIndex:Number(schedule.scheduleIndex||0),
      installmentMonths:Number(schedule.purchase?.installmentMonths||1)
    });
  });
  ledgerCardGroups445.forEach(group=>{
    group.category+=` · ${group.cardDetails445.length}건`;
    rows.push(group);
  });

  return rows.sort((a,b)=>
    b.date.localeCompare(a.date)
  );
};

// ── 투자 합계: 연결된 통장 출금·입금 자동 반영 ──
investmentProfitValue353=function(item){
  return investmentProfitValue354(item);
};

updateInvestmentPreview353=function(){
  const id=
    document.getElementById('investmentId353')?.value||
    '';
  const principal=parseMoney(
    document.getElementById('investmentPrincipalInput353')
      ?.value||0
  );
  const currentValue=parseMoney(
    document.getElementById('investmentCurrentInput353')
      ?.value||0
  );
  const recovered=parseMoney(
    document.getElementById('investmentRecoveredInput353')
      ?.value||0
  );
  const linkedOut=id
    ?investmentLinkedOutflow354(id)
    :0;
  const linkedIn=id
    ?investmentLinkedInflow354(id)
    :0;
  const totalPrincipal=principal+linkedOut;
  const totalRecovered=recovered+linkedIn;
  const profit=
    currentValue+totalRecovered-totalPrincipal;
  const rate=totalPrincipal>0
    ?profit/totalPrincipal*100
    :0;
  const preview=
    document.getElementById('investmentPreview353');

  if(preview){
    preview.innerHTML=
      `총 투자원금 ${won(totalPrincipal)} · `+
      `총 회수금 ${won(totalRecovered)} · `+
      `현재 평가 ${won(currentValue)} · `+
      `손익 <strong class="${profit>=0?'positive':'negative'}">`+
      `${profit>=0?'+':'-'}${won(Math.abs(profit))}`+
      `</strong>`+
      `${totalPrincipal>0
        ?` · 수익률 ${rate>=0?'+':''}${rate.toFixed(1)}%`
        :''
      }`;
  }
};

// 기존 투자 저장 리스너를 제거해 기초금액 0원도 허용
function installInvestmentSubmit354(){
  const oldForm=
    document.getElementById('investmentForm353');
  if(!oldForm||oldForm.dataset.submit354==='1')return;

  const form=oldForm.cloneNode(true);
  form.dataset.submit354='1';

  form.querySelectorAll('[data-money-ready]')
    .forEach(element=>{
      delete element.dataset.moneyReady;
    });

  oldForm.replaceWith(form);

  [
    'investmentPrincipalInput353',
    'investmentCurrentInput353',
    'investmentRecoveredInput353'
  ].forEach(id=>{
    form.querySelector(`#${id}`)
      ?.addEventListener(
        'input',
        updateInvestmentPreview353
      );
  });

  form.addEventListener('submit',event=>{
    event.preventDefault();
    if(!form.reportValidity())return;

    const id=
      document.getElementById('investmentId353').value;
    const item=normalizeInvestment354({
      id:id||uid('investment'),
      investmentType:
        document.getElementById('investmentType353')
          .value,
      name:
        document.getElementById('investmentName353')
          .value
          .trim(),
      principal:parseMoney(
        document
          .getElementById('investmentPrincipalInput353')
          .value
      ),
      currentValue:parseMoney(
        document
          .getElementById('investmentCurrentInput353')
          .value
      ),
      recoveredAmount:parseMoney(
        document
          .getElementById('investmentRecoveredInput353')
          .value
      ),
      startDate:
        document.getElementById('investmentStartDate353')
          .value,
      status:
        document.getElementById('investmentStatus353')
          .value,
      memo:
        document.getElementById('investmentMemo353')
          .value
          .trim()
    });

    state.investments=id
      ?state.investments.map(investment=>
        investment.id===id?item:investment
      )
      :[...state.investments,item];

    closeDialog('investmentModal353');
    saveState();
  });

  installMoneyInputs();
}

renderInvestments353=function(){
  state.investments=(state.investments||[])
    .map(normalizeInvestment354);

  const typeFilter=
    document
      .getElementById('investmentTypeFilter353')
      ?.value||
    '';
  const statusFilter=
    document
      .getElementById('investmentStatusFilter353')
      ?.value||
    '';

  const all=state.investments;
  const filtered=all
    .filter(item=>
      (!typeFilter||
       item.investmentType===typeFilter)&&
      (!statusFilter||
       item.status===statusFilter)
    )
    .sort((a,b)=>
      (b.startDate||'').localeCompare(a.startDate||'')||
      a.name.localeCompare(b.name,'ko')
    );

  const total=(rows,fn)=>rows.reduce(
    (sum,item)=>sum+Number(fn(item)||0),
    0
  );

  const principal=total(
    all,
    investmentPrincipalTotal354
  );
  const currentValue=total(
    all,
    item=>item.currentValue
  );
  const recovered=total(
    all,
    investmentRecoveredTotal354
  );
  const profit=
    currentValue+recovered-principal;

  const setText=(id,value)=>{
    const element=document.getElementById(id);
    if(element){
      element.textContent=
        `${value<0?'-':''}${won(Math.abs(value))}`;
    }
  };

  setText('investmentPrincipal353',principal);
  setText('investmentCurrentValue353',currentValue);
  setText('investmentRecovered353',recovered);
  setText('investmentProfit353',profit);

  const profitElement=
    document.getElementById('investmentProfit353');
  if(profitElement){
    profitElement.className=
      profit>=0?'positive':'negative';
  }

  const auction=filtered.filter(
    item=>item.investmentType==='auction'
  );
  const stock=filtered.filter(
    item=>item.investmentType==='stock'
  );

  const summary=
    document.getElementById('investmentFilterSummary353');
  if(summary){
    summary.innerHTML=
      `<span class="investment-summary-chip-353">검색 결과 <b>${filtered.length}건</b></span>`+
      `<span class="investment-summary-chip-353">경매 <b>${auction.length}건</b></span>`+
      `<span class="investment-summary-chip-353">주식 <b>${stock.length}건</b></span>`+
      `<span class="investment-summary-chip-353">평가+회수 <b>${won(total(filtered,item=>Number(item.currentValue||0)+investmentRecoveredTotal354(item)))}</b></span>`;
  }

  const list=document.getElementById('investmentList353');
  if(!list)return;

  list.innerHTML=filtered.length
    ?filtered.map(item=>{
      const principalTotal=
        investmentPrincipalTotal354(item);
      const recoveredTotal=
        investmentRecoveredTotal354(item);
      const profitValue=
        investmentProfitValue354(item);
      const rate=principalTotal>0
        ?profitValue/principalTotal*100
        :0;
      const linkedOut=
        linkedInvestmentFlows354(
          item.id,
          'withdrawal'
        );
      const linkedIn=
        linkedInvestmentFlows354(
          item.id,
          'deposit'
        );
      const realizedProfit=
        investmentLinkedProfit354(item.id);
      const realizedLoss=
        investmentLinkedLoss354(item.id);

      const typeClass=
        item.investmentType==='auction'
          ?'investment-type-auction-353'
          :item.investmentType==='stock'
            ?'investment-type-stock-353'
            :'investment-type-other-353';

      return `
        <div class="two-line-row investment-row-353">
          <div class="row-top">
            <span>
              <b>${esc(item.name)}</b>
              <span class="badge ${typeClass}">
                ${investmentTypeLabel353(item.investmentType)}
              </span>
              <span class="badge ${item.status==='active'?'income':'fixed'}">
                ${item.status==='active'?'진행 중':'회수 완료'}
              </span>
            </span>
            <span class="${profitValue>=0?'investment-profit-positive-353':'investment-profit-negative-353'}">
              ${profitValue>=0?'+':'-'}${won(Math.abs(profitValue))}
            </span>
          </div>
          <div class="row-sub">
            <span class="investment-detail-353">
              총 투자원금 ${won(principalTotal)} ·
              현재 평가 ${won(item.currentValue)} ·
              총 회수 ${won(recoveredTotal)}
              ${principalTotal>0
                ?` · 수익률 ${rate>=0?'+':''}${rate.toFixed(1)}%`
                :''
              }
              <span class="investment-linked-note-354">
                기존 입력: 원금 ${won(item.principal)} ·
                회수 ${won(item.recoveredAmount)}<br>
                연결 거래: 출금 ${linkedOut.length}건
                ${won(investmentLinkedOutflow354(item.id))} ·
                입금 ${linkedIn.length}건
                ${won(investmentLinkedInflow354(item.id))}
              </span>
              <span class="investment-breakdown-354">
                <span>연결 수익 ${won(realizedProfit)}</span>
                <span>연결 손실 ${won(realizedLoss)}</span>
              </span>
              ${item.startDate
                ?`<br>시작일 ${esc(item.startDate)}`
                :''
              }
              ${item.memo
                ?`<br>${esc(item.memo)}`
                :''
              }
            </span>
            <span>
              <button type="button" class="small-btn"
                onclick="openInvestmentModal353('${item.id}')">수정</button>
              <button type="button" class="small-btn danger"
                onclick="deleteInvestment353('${item.id}')">삭제</button>
            </span>
          </div>
        </div>`;
    }).join('')
    :'<div class="empty">조건에 맞는 투자기록이 없습니다.</div>';
};

// 삭제할 때 연결 거래가 있으면 보호
deleteInvestment353=function(id){
  const item=state.investments.find(
    investment=>investment.id===id
  );
  if(!item)return;

  const linked=linkedInvestmentFlows354(id);
  if(linked.length){
    alert(
      `이 투자처에는 통장 입출금 ${linked.length}건이 연결되어 있어 삭제할 수 없습니다. `+
      `연결 거래를 먼저 수정하거나 삭제해주세요.`
    );
    return;
  }

  if(!confirm(`${item.name} 투자기록을 삭제할까요?`))return;

  state.investments=state.investments.filter(
    investment=>investment.id!==id
  );
  saveState();
};

// 검색의 투자 합계도 연결 거래 포함
const allSearchEntriesBefore354=allSearchEntries;
allSearchEntries=function(){
  const rows=allSearchEntriesBefore354();

  return rows.map(row=>{
    if(row.type!=='investment')return row;

    const item=state.investments.find(
      investment=>investment.id===row.id
    );
    if(!item)return row;

    const profit=investmentProfitValue354(item);
    return {
      ...row,
      amount:
        Number(item.currentValue||0)+
        investmentRecoveredTotal354(item),
      detail:
        `${investmentTypeLabel353(item.investmentType)} · `+
        `총 투자원금 ${won(investmentPrincipalTotal354(item))} · `+
        `총 회수금 ${won(investmentRecoveredTotal354(item))} · `+
        `손익 ${profit>=0?'+':'-'}${won(Math.abs(profit))} · `+
        `${item.status==='active'?'진행 중':'회수 완료'} `+
        `${item.memo||''}`
    };
  });
};

// 마지막 설치·렌더 체인
const renderAllBefore354=renderAll;
renderAll=function(){
  installCashflowSubmit354();
  installInvestmentSubmit354();
  renderAllBefore354();
  populateCashCounterparties354();
  renderInvestments353();
  syncAllFilters310();
};

installCashflowSubmit354();
installInvestmentSubmit354();
renderAll();
;

/* ---- [30] v355-filter-valuation-account-script ---- */
// ===== 35.5차: All 열 필터·평가기준일·통장 빠른입력 =====

// ── All 결과표 열 필터 ──
const allColumnFilters355={
  date:'',
  type:'',
  source:'',
  title:'',
  category:'',
  amount:'',
  purposeFund:'',
  receiptStatus:''
};
let allColumnFilterRows355=[];
let allColumnFilterMode355='normal';
let activeAllColumnFilterKey355='';

function allRowTypeLabel355(row){
  return row.flowType==='income'
    ?'소득'
    :row.flowType==='deposit'
      ?'통장입금'
      :row.flowType==='withdrawal'
        ?'통장출금'
        :row.kind==='card'
          ?'카드지출'
          :'통장지출';
}

function allRowCategoryLabel355(row){
  if(
    row.flowType==='deposit'||
    row.flowType==='withdrawal'
  ){
    const raw=row.raw||{};
    const group=raw.counterpartyType==='investment'
      ?investmentTypeLabel353(raw.investmentType)
      :'현금계좌';
    return `${group} · ${row.counterpartyName354||'미지정'}`;
  }
  return categoryDisplay(
    row.major,
    row.sub,
    row.majorId
  );
}

function allRowReceiptStatus355(row){
  if(!row.purposeFundId)return '';
  return purposeStatusLabel350(row).label;
}

function allColumnValue355(row,key){
  if(key==='date')return String(row.date||'');
  if(key==='type')return allRowTypeLabel355(row);
  if(key==='source')return String(row.sourceName||'');
  if(key==='title')return String(row.title||'');
  if(key==='category')return allRowCategoryLabel355(row);
  if(key==='amount')return String(Number(row.amount||0));
  if(key==='purposeFund')return String(row.purposeFundName||'');
  if(key==='receiptStatus')return allRowReceiptStatus355(row);
  return '';
}

function allColumnOptionLabel355(key,value){
  if(key==='amount'){
    return won(Number(value||0));
  }
  return value||'미지정';
}

function applyAllColumnFilters355(rows,ignoreKey=''){
  return rows.filter(row=>
    Object.entries(allColumnFilters355)
      .every(([key,value])=>
        !value||
        key===ignoreKey||
        allColumnValue355(row,key)===value
      )
  );
}

function validateAllColumnFilters355(rows){
  Object.keys(allColumnFilters355).forEach(key=>{
    const selected=allColumnFilters355[key];
    if(!selected)return;

    const possible=new Set(
      applyAllColumnFilters355(rows,key)
        .map(row=>allColumnValue355(row,key))
    );

    if(!possible.has(selected)){
      allColumnFilters355[key]='';
    }
  });
}

function allColumnOptions355(key){
  const rows=applyAllColumnFilters355(
    allColumnFilterRows355,
    key
  );
  const values=[...new Set(
    rows
      .map(row=>allColumnValue355(row,key))
      .filter(value=>value!=='')
  )];

  if(key==='date'){
    values.sort((a,b)=>b.localeCompare(a));
  }else if(key==='amount'){
    values.sort((a,b)=>Number(b)-Number(a));
  }else{
    values.sort((a,b)=>a.localeCompare(b,'ko'));
  }
  return values;
}

function allFilterHeading355(key,label){
  const active=Boolean(allColumnFilters355[key]);
  return `
    <span class="all-filter-heading-355">
      <span>${esc(label)}</span>
      <button type="button"
        class="all-filter-arrow-355${active?' active-355':''}"
        onclick="event.stopPropagation();openAllColumnFilter355('${key}',${JSON.stringify(label)},this)"
        aria-label="${esc(label)} 필터 ${active?'변경':'열기'}"
        title="${active?'필터 적용 중':'필터 선택'}">▼</button>
    </span>`;
}

function openAllColumnFilter355(key,label,button){
  activeAllColumnFilterKey355=key;

  const popover=document
    .getElementById('allColumnFilterPopover355');
  const title=document
    .getElementById('allColumnFilterTitle355');
  const select=document
    .getElementById('allColumnFilterSelect355');

  if(!popover||!select)return;

  if(title)title.textContent=`${label} 필터`;

  const options=allColumnOptions355(key);
  select.innerHTML=
    `<option value="">전체 보기</option>`+
    options.map(value=>
      `<option value="${esc(value)}" `+
      `${allColumnFilters355[key]===value?'selected':''}>`+
      `${esc(allColumnOptionLabel355(key,value))}`+
      `</option>`
    ).join('');

  select.onchange=()=>{
    allColumnFilters355[key]=select.value||'';
    closeAllColumnFilter355();
    renderPurchases();
  };

  popover.hidden=false;

  if(window.innerWidth>640&&button){
    const rect=button.getBoundingClientRect();
    const width=250;
    const left=Math.min(
      window.innerWidth-width-8,
      Math.max(8,rect.left)
    );
    const top=Math.min(
      window.innerHeight-190,
      rect.bottom+6
    );
    popover.style.left=`${left}px`;
    popover.style.top=`${top}px`;
    popover.style.right='auto';
    popover.style.bottom='auto';
  }

  requestAnimationFrame(()=>select.focus());
}

function closeAllColumnFilter355(){
  const popover=document
    .getElementById('allColumnFilterPopover355');
  if(popover)popover.hidden=true;
  activeAllColumnFilterKey355='';
}

function clearCurrentAllColumnFilter355(){
  if(activeAllColumnFilterKey355){
    allColumnFilters355[activeAllColumnFilterKey355]='';
  }
  closeAllColumnFilter355();
  renderPurchases();
}

function clearAllColumnFilters355(){
  Object.keys(allColumnFilters355).forEach(key=>{
    allColumnFilters355[key]='';
  });
  closeAllColumnFilter355();
  renderPurchases();
}

document.addEventListener('click',event=>{
  const popover=document
    .getElementById('allColumnFilterPopover355');
  if(
    popover&&
    !popover.hidden&&
    !popover.contains(event.target)&&
    !event.target.closest('.all-filter-arrow-355')
  ){
    closeAllColumnFilter355();
  }
});

document.addEventListener('keydown',event=>{
  if(event.key==='Escape')closeAllColumnFilter355();
});

function decorateNormalAllTable355(html){
  return html
    .replace('<th>날짜</th>',`<th>${allFilterHeading355('date','날짜')}</th>`)
    .replace('<th>구분</th>',`<th>${allFilterHeading355('type','구분')}</th>`)
    .replace('<th>카드·통장</th>',`<th>${allFilterHeading355('source','결제수단')}</th>`)
    .replace('<th>항목</th>',`<th>${allFilterHeading355('title','항목')}</th>`)
    .replace('<th>분류·거래처</th>',`<th>${allFilterHeading355('category','분류·거래처')}</th>`)
    .replace('<th>분류</th>',`<th>${allFilterHeading355('category','분류')}</th>`)
    .replace('<th>금액</th>',`<th>${allFilterHeading355('amount','금액')}</th>`);
}

function decoratePurposeTable355(html){
  return html
    .replace('<th>날짜</th>',`<th>${allFilterHeading355('date','날짜')}</th>`)
    .replace('<th>목적자금</th>',`<th>${allFilterHeading355('purposeFund','목적자금')}</th>`)
    .replace('<th>결제수단</th>',`<th>${allFilterHeading355('source','결제수단')}</th>`)
    .replace('<th>사용내역</th>',`<th>${allFilterHeading355('title','항목')}</th>`)
    .replace('<th>분류</th>',`<th>${allFilterHeading355('category','분류')}</th>`)
    .replace('<th>금액</th>',`<th>${allFilterHeading355('amount','금액')}</th>`)
    .replace('<th>수령상태</th>',`<th>${allFilterHeading355('receiptStatus','수령상태')}</th>`);
}

function emptyNormalTable355(){
  return `
    <div class="table-wrap"><table>
      <thead><tr>
        <th>${allFilterHeading355('date','날짜')}</th>
        <th>${allFilterHeading355('type','구분')}</th>
        <th>${allFilterHeading355('source','결제수단')}</th>
        <th>${allFilterHeading355('title','항목')}</th>
        <th>${allFilterHeading355('category','분류·거래처')}</th>
        <th>${allFilterHeading355('amount','금액')}</th>
        <th>관리</th>
      </tr></thead>
    </table></div>
    <div class="empty">적용한 필터에 맞는 내역이 없습니다.</div>`;
}

function emptyPurposeTable355(){
  return `
    <div class="table-wrap purpose-table-350"><table>
      <thead><tr>
        <th>${allFilterHeading355('date','날짜')}</th>
        <th>${allFilterHeading355('purposeFund','목적자금')}</th>
        <th>${allFilterHeading355('source','결제수단')}</th>
        <th>${allFilterHeading355('title','항목')}</th>
        <th>${allFilterHeading355('category','분류')}</th>
        <th>${allFilterHeading355('amount','금액')}</th>
        <th>${allFilterHeading355('receiptStatus','수령상태')}</th>
        <th>관리</th>
      </tr></thead>
    </table></div>
    <div class="empty">적용한 필터에 맞는 목적자금 내역이 없습니다.</div>`;
}

renderPurchases=function(){
  syncAllFilters310();

  const source=
    document
      .getElementById('purchaseSourceFilter275')
      ?.value||
    '';
  const purposeSummary=
    document.getElementById('purposeUsageSummary350');
  const normalSummary=
    document.getElementById('purchaseListSummary275');
  const table=document.getElementById('purchaseTable');

  if(source==='purpose'){
    const result=purposePeriodRows350();
    allColumnFilterMode355='purpose';
    allColumnFilterRows355=result.rows;
    validateAllColumnFilters355(result.rows);

    const filtered=applyAllColumnFilters355(
      result.rows
    );

    if(normalSummary)normalSummary.hidden=true;
    if(purposeSummary)purposeSummary.hidden=false;

    renderPurposeSummary350(
      result.range,
      filtered
    );

    if(table){
      table.innerHTML=filtered.length
        ?decoratePurposeTable355(
          purposeUsageTableHtml350(filtered)
        )
        :emptyPurposeTable355();
    }
    return;
  }

  const rows=filteredMonthlySpendingRows275();
  allColumnFilterMode355='normal';
  allColumnFilterRows355=rows;
  validateAllColumnFilters355(rows);

  const filtered=applyAllColumnFilters355(rows);

  if(purposeSummary)purposeSummary.hidden=true;
  if(normalSummary)normalSummary.hidden=false;

  renderAllSummary310(filtered);

  if(table){
    table.innerHTML=filtered.length
      ?decorateNormalAllTable355(
        allTableHtml310(filtered)
      )
      :emptyNormalTable355();
  }
};

// 상단 검색 조건이 바뀌면 열 필터 초기화
[
  'purchaseMonthFilter',
  'purchasePurposeEndMonth350',
  'purchaseSourceFilter275',
  'purchasePurposeFundFilter350',
  'purchasePurposeReceiptFilter350',
  'purchaseFlowTypeFilter310',
  'purchaseCardFilter',
  'purchaseAccountFilter312',
  'purchaseMajorFilter',
  'purchaseSubFilter'
].forEach(id=>{
  document.getElementById(id)
    ?.addEventListener('change',()=>{
      Object.keys(allColumnFilters355)
        .forEach(key=>{
          allColumnFilters355[key]='';
        });
    },true);
});

document.getElementById('purchaseSearch')
  ?.addEventListener('input',()=>{
    Object.keys(allColumnFilters355)
      .forEach(key=>{
        allColumnFilters355[key]='';
      });
  },true);

// ── 투자 평가 기준일 ──
const normalizeInvestmentBefore355=normalizeInvestment354;
function normalizeInvestment355(item={}){
  const normalized=normalizeInvestmentBefore355(item);
  return {
    ...normalized,
    currentValueDate:
      item.currentValueDate||
      normalized.currentValueDate||
      ''
  };
}

normalizeInvestment354=normalizeInvestment355;

try{
  const raw355=JSON.parse(
    localStorage.getItem(STORE_KEY)||'null'
  );
  const rawMap=new Map(
    (Array.isArray(raw355?.investments)
      ?raw355.investments
      :[]
    ).map(item=>[item.id,item])
  );

  state.investments=(state.investments||[])
    .map(item=>{
      const raw=rawMap.get(item.id)||{};
      return normalizeInvestment355({
        ...item,
        currentValueDate:
          raw.currentValueDate||
          item.currentValueDate||
          ''
      });
    });
}catch(error){
  console.warn('35.5 평가기준일 복원 실패',error);
}

const openInvestmentModalBefore355=
  openInvestmentModal353;

openInvestmentModal353=function(id=''){
  openInvestmentModalBefore355(id);

  const item=(state.investments||[])
    .find(investment=>investment.id===id);
  const dateInput=
    document.getElementById('investmentCurrentDate355');
  const currentInput=
    document.getElementById('investmentCurrentInput353');
  const form=
    document.getElementById('investmentForm353');

  if(dateInput){
    dateInput.value=
      item?.currentValueDate||
      (
        Number(item?.currentValue||0)>0
          ?today()
          :''
      );
  }

  if(form){
    form.dataset.originalCurrentValue355=
      String(Number(item?.currentValue||0));
  }

  currentInput?.addEventListener(
    'input',
    markInvestmentValuationToday355,
    {once:true}
  );
};

function markInvestmentValuationToday355(){
  const dateInput=
    document.getElementById('investmentCurrentDate355');
  if(dateInput)dateInput.value=today();
}

function installInvestmentSubmit355(){
  const oldForm=
    document.getElementById('investmentForm353');
  if(!oldForm||oldForm.dataset.submit355==='1')return;

  const form=oldForm.cloneNode(true);
  form.dataset.submit354='1';
  form.dataset.submit355='1';

  form.querySelectorAll('[data-money-ready]')
    .forEach(element=>{
      delete element.dataset.moneyReady;
    });

  oldForm.replaceWith(form);

  const currentInput=
    form.querySelector('#investmentCurrentInput353');
  currentInput?.addEventListener(
    'input',
    markInvestmentValuationToday355
  );

  [
    'investmentPrincipalInput353',
    'investmentCurrentInput353',
    'investmentRecoveredInput353'
  ].forEach(id=>{
    form.querySelector(`#${id}`)
      ?.addEventListener(
        'input',
        updateInvestmentPreview353
      );
  });

  form.addEventListener('submit',event=>{
    event.preventDefault();
    if(!form.reportValidity())return;

    const id=
      document.getElementById('investmentId353').value;
    const currentValue=parseMoney(
      document
        .getElementById('investmentCurrentInput353')
        .value
    );
    const currentValueDate=
      document
        .getElementById('investmentCurrentDate355')
        .value||
      (currentValue>0?today():'');

    const item=normalizeInvestment355({
      id:id||uid('investment'),
      investmentType:
        document.getElementById('investmentType353')
          .value,
      name:
        document.getElementById('investmentName353')
          .value
          .trim(),
      principal:parseMoney(
        document
          .getElementById('investmentPrincipalInput353')
          .value
      ),
      currentValue,
      currentValueDate,
      recoveredAmount:parseMoney(
        document
          .getElementById('investmentRecoveredInput353')
          .value
      ),
      startDate:
        document.getElementById('investmentStartDate353')
          .value,
      status:
        document.getElementById('investmentStatus353')
          .value,
      memo:
        document.getElementById('investmentMemo353')
          .value
          .trim()
    });

    state.investments=id
      ?state.investments.map(investment=>
        investment.id===id?item:investment
      )
      :[...state.investments,item];

    closeDialog('investmentModal353');
    saveState();
  });

  installMoneyInputs();
}

const renderInvestmentsBefore355=
  renderInvestments353;

renderInvestments353=function(){
  renderInvestmentsBefore355();

  const typeFilter=
    document
      .getElementById('investmentTypeFilter353')
      ?.value||
    '';
  const statusFilter=
    document
      .getElementById('investmentStatusFilter353')
      ?.value||
    '';

  const visible=(state.investments||[])
    .filter(item=>
      (!typeFilter||
       item.investmentType===typeFilter)&&
      (!statusFilter||
       item.status===statusFilter)
    )
    .sort((a,b)=>
      (b.startDate||'').localeCompare(a.startDate||'')||
      a.name.localeCompare(b.name,'ko')
    );

  document
    .querySelectorAll(
      '#investmentList353 .investment-row-353'
    )
    .forEach((row,index)=>{
      const item=visible[index];
      const detail=
        row.querySelector('.investment-detail-353');
      if(!item||!detail)return;

      const old=
        detail.querySelector(
          '.investment-valuation-date-355'
        );
      old?.remove();

      const line=document.createElement('span');
      line.className=
        'investment-valuation-date-355'+
        (item.currentValueDate?'':' no-date');
      line.textContent=
        item.currentValueDate
          ?`현재 평가금액 기준일 ${item.currentValueDate}`
          :'현재 평가금액 기준일 미기록';

      detail.appendChild(line);
    });
};

// ── 통장목록 빠른 입력 ──
function openCashflowForAccount355(type,accountId){
  const account=accountById(accountId);
  if(!account)return;

  const isCash=account.accountType==='cash';

  if(
    isCash&&
    (type==='deposit'||type==='withdrawal')
  ){
    const underlying=
      type==='deposit'
        ?'withdrawal'
        :'deposit';

    openCashflowModal(underlying);

    requestAnimationFrame(()=>{
      const counterpartyType=
        document.getElementById(
          'cashflowCounterpartyType354'
        );
      const cashSelect=
        document.getElementById(
          'cashflowCashAccount354'
        );

      if(counterpartyType){
        counterpartyType.value='cash';
      }
      updateCashflowMovementUI354();

      if(cashSelect){
        cashSelect.value=accountId;
      }

      const title=
        document.getElementById(
          'cashflowModalTitle'
        );
      if(title){
        title.textContent=
          type==='deposit'
            ?`${account.name} 입금`
            :`${account.name} 출금`;
      }
    });
    return;
  }

  openCashflowModal(type);

  requestAnimationFrame(()=>{
    const accountSelect=
      document.getElementById('cashflowAccount');
    if(accountSelect){
      accountSelect.value=accountId;
    }
    updateCashflowUI();
  });
}

accountCardHtml=function(a,manage=false){
  const month=
    document.getElementById('mainMonth')?.value||
    currentMonth();
  const projection=
    accountProjection279(a.id,month);
  const limitText=isOverdraftAccount280(a)
    ?` · 한도 ${
      overdraftLimit280(a)
        ?won(overdraftLimit280(a))
        :'미설정'
    }`
    :'';

  const quickButtons=manage
    ?`<span class="account-quick-group-355">
        <button type="button" class="small-btn"
          onclick="event.stopPropagation();openCashflowForAccount355('deposit','${a.id}')">입금</button>
        <button type="button" class="small-btn"
          onclick="event.stopPropagation();openCashflowForAccount355('withdrawal','${a.id}')">출금</button>
        <button type="button" class="small-btn"
          onclick="event.stopPropagation();openCashflowForAccount355('expense','${a.id}')">지출</button>
        <button type="button" class="small-btn"
          onclick="event.stopPropagation();openCashflowForAccount355('income','${a.id}')">소득</button>
        <button type="button" class="small-btn"
          onclick="event.stopPropagation();openCashflowForAccount355('transfer','${a.id}')">이체</button>
      </span>`
    :'';

  const manageButtons=manage
    ?`<span class="account-manage-group-372"><button type="button" class="small-btn"
        onclick="event.stopPropagation();editAccount('${a.id}')">수정</button>
      <button type="button" class="small-btn danger"
        onclick="event.stopPropagation();deleteAccount('${a.id}')">삭제</button></span>`
    :'';

  return `
    <div class="line-row account-projection-click-279"
      role="button"
      tabindex="0"
      onclick='openAccountBalanceProjection279(${JSON.stringify(a.id)},${JSON.stringify(month)})'
      onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click()}">
      <div class="line-row-title">
        <span class="color-dot"
          style="background:${safeColor(a.color)}"></span>
        ${esc(a.name)}
        <span class="badge card">
          ${esc(a.accountType==='cash'?'현금계좌':a.bank||'통장')}
        </span>
      </div>
      <div class="line-row-value">
        ${signedWon279(projection.current)}
      </div>
      <div class="line-row-meta">
        미반영 ${projection.pending.length}건 ·
        카드값 포함 ·
        반영 후 ${signedWon279(projection.projected)}
        ${limitText}
        ${a.memo?` · ${esc(a.memo)}`:''}
      </div>
      <div class="line-row-actions account-quick-actions-355">
        ${quickButtons}${manageButtons}
      </div>
    </div>`;
};

// 마지막 설치·렌더 체인
const renderAllBefore355=renderAll;
renderAll=function(){
  installInvestmentSubmit355();
  renderAllBefore355();
  renderPurchases();
  renderInvestments353();
};

installInvestmentSubmit355();
renderAll();
;

/* ---- [31] v356-investment-tab-script ---- */
// ===== 35.6차: 투자 독립 탭 =====
TAB_INFO.loans=[
  '대출,저축',
  '마이너스통장·일반대출과 고정저축을 관리합니다.'
];
TAB_INFO.investments=[
  '투자',
  '경매·주식·기타 투자의 총 투자액, 회수금, 현재 투자금과 투자수익을 관리합니다.'
];

const switchTabBefore356=switchTab;
switchTab=function(id){
  switchTabBefore356(id);
  if(id==='investments'){
    renderInvestments353();
  }
};
;

/* ---- [32] v357-filter-click-fix-script ---- */
// ===== 35.7차: All 열 필터 클릭 수정 =====

// 35.5차에서는 한글 라벨의 큰따옴표가 onclick 속성을 끊어
// 화살표가 보이지만 클릭되지 않았다.
// 인라인 onclick을 없애고 data 속성 + 이벤트 위임 방식으로 교체한다.
allFilterHeading355=function(key,label){
  const active=Boolean(allColumnFilters355[key]);

  return `
    <span class="all-filter-heading-355">
      <span>${esc(label)}</span>
      <button type="button"
        class="all-filter-arrow-355${active?' active-355':''}"
        data-all-filter-key="${esc(key)}"
        data-all-filter-label="${esc(label)}"
        aria-label="${esc(label)} 필터 ${active?'변경':'열기'}"
        title="${active?'필터 적용 중':'필터 선택'}">▼</button>
    </span>`;
};

function handleAllFilterArrow357(event){
  const button=event.target.closest(
    'button[data-all-filter-key]'
  );
  if(!button)return;

  event.preventDefault();
  event.stopPropagation();

  const key=button.getAttribute(
    'data-all-filter-key'
  )||'';
  const label=button.getAttribute(
    'data-all-filter-label'
  )||'필터';

  if(!key)return;

  openAllColumnFilter355(
    key,
    label,
    button
  );
}

document.addEventListener(
  'click',
  handleAllFilterArrow357,
  true
);

// Safari의 터치 환경에서도 첫 터치에 확실히 열리도록 처리
document.addEventListener(
  'touchend',
  event=>{
    const button=event.target.closest(
      'button[data-all-filter-key]'
    );
    if(!button)return;

    event.preventDefault();
    event.stopPropagation();

    openAllColumnFilter355(
      button.getAttribute('data-all-filter-key')||'',
      button.getAttribute('data-all-filter-label')||'필터',
      button
    );
  },
  {capture:true,passive:false}
);

// 새 방식의 화살표로 표를 즉시 다시 렌더링
requestAnimationFrame(()=>{
  renderPurchases();
});
;

