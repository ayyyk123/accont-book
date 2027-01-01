/*! 가계부 스크립트: 12-date-sort-filters-reminders — 목적자금 상세 정렬·통장 월 연동·기능 4종·필터 초기화·고정 알림·카드명세서·예정소득 무결성(v42~v442) */
/* ---- [86] v42-purpose-fund-excel-script ---- */
// ===== 42차 추가: 목적자금 월 사용내역 Excel 저장 =====
const PURPOSE_EXCEL_SORT_KEY42='household_book_purpose_excel_sort_42';

function purposeExcelSortDirection42(){
  try{return localStorage.getItem(PURPOSE_EXCEL_SORT_KEY42)==='desc'?'desc':'asc'}catch(error){return 'asc'}
}

function purposeExcelSortLabel42(){
  return purposeExcelSortDirection42()==='desc'?'최근순':'오래된순';
}

function togglePurposeExcelSort42(){
  const next=purposeExcelSortDirection42()==='asc'?'desc':'asc';
  try{localStorage.setItem(PURPOSE_EXCEL_SORT_KEY42,next)}catch(error){}
  document.querySelectorAll('[data-purpose-excel-sort42]').forEach(button=>{
    button.textContent=`⇅ 엑셀 ${next==='desc'?'최근순':'오래된순'}`;
    button.title=`엑셀 내역을 ${next==='desc'?'최근 날짜부터':'오래된 날짜부터'} 저장합니다.`;
  });
}

function xmlEscape42(value){
  return String(value??'')
    .replace(/&/g,'&amp;')
    .replace(/</g,'&lt;')
    .replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;')
    .replace(/'/g,'&apos;');
}

function safeExcelFilePart42(value){
  return String(value||'목적자금')
    .replace(/[\\/:*?"<>|]/g,'_')
    .replace(/\s+/g,' ')
    .trim()
    .slice(0,60)||'목적자금';
}

function excelColumn42(index){
  let n=index+1,result='';
  while(n>0){n--;result=String.fromCharCode(65+n%26)+result;n=Math.floor(n/26)}
  return result;
}

function excelCell42(column,row,value,style=0,kind='text'){
  const ref=`${excelColumn42(column)}${row}`;
  if(kind==='number'){
    const number=Number(value||0);
    return `<c r="${ref}" s="${style}"><v>${Number.isFinite(number)?number:0}</v></c>`;
  }
  const text=xmlEscape42(value);
  return `<c r="${ref}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${text}</t></is></c>`;
}

function excelRow42(row,cells,height=0){
  return `<row r="${row}"${height?` ht="${height}" customHeight="1"`:''}>${cells.join('')}</row>`;
}

function purposeExcelUsageRows42(fundId,month){
  const direction=purposeExcelSortDirection42();
  const rows=(typeof purposeMonthExpenseRows282==='function'
    ?purposeMonthExpenseRows282(fundId,month)
    :[]).map(item=>{
      if(item.kind==='purchase'){
        const purchase=(state.purchases||[]).find(row=>row.id===item.id)||{};
        const card=cardById(purchase.cardId);
        const allocation=item.budgetAllocation414||{};
        const excluded=typeof cardReimbursementBudgetExcluded368==='function'
          ?Number(cardReimbursementBudgetExcluded368(purchase)||0)
          :0;
        const installment=allocation.mode==='schedule'
          ?`${Number(allocation.scheduleIndex||0)+1}/${Number(allocation.count||1)}회 · 청구월별 반영`
          :'사용월 전체 반영';
        const note=[purchase.memo||'',excluded>0?`대신 받을 금액 ${won(excluded)} 제외`:'' ]
          .filter(Boolean).join(' · ');
        return {
          sortDate:item.date||purchase.date||'',
          reflectedDate:item.date||purchase.date||'',
          actualDate:purchase.date||item.date||'',
          paymentType:'카드',
          source:card?.name||'삭제된 카드',
          title:purchase.merchant||item.title||'카드 사용',
          major:purchase.majorCategory||'',
          sub:purchase.subCategory||'',
          amount:Number(item.amount||0),
          memo:note,
          installment
        };
      }
      const flow=(state.cashflows||[]).find(row=>row.id===item.id)||{};
      return {
        sortDate:item.date||flow.date||'',
        reflectedDate:item.date||flow.date||'',
        actualDate:flow.date||item.date||'',
        paymentType:'통장',
        source:accountById(flow.accountId)?.name||'삭제된 통장',
        title:flow.description||item.title||'통장 지출',
        major:flow.majorCategory||'',
        sub:flow.subCategory||'',
        amount:Number(item.amount||flow.amount||0),
        memo:flow.memo||'',
        installment:'직접 지출'
      };
    });
  rows.sort((a,b)=>{
    const date=(a.sortDate||'').localeCompare(b.sortDate||'');
    if(date!==0)return direction==='desc'?-date:date;
    const title=String(a.title||'').localeCompare(String(b.title||''),'ko');
    return direction==='desc'?-title:title;
  });
  return rows;
}

function purposeExcelReceiptRows42(fundId,month){
  const direction=purposeExcelSortDirection42();
  const rows=(Array.isArray(state.purposeFundingReceipts)?state.purposeFundingReceipts:[])
    .filter(row=>row.fundId===fundId&&(row.date||'').slice(0,7)===month)
    .sort((a,b)=>(a.date||'').localeCompare(b.date||''))
    .map(row=>({
      date:row.date||'',
      amount:Number(row.amount||0),
      account:accountById(row.accountId)?.name||'통장 미반영',
      memo:row.memo||''
    }));
  if(direction==='desc')rows.reverse();
  return rows;
}

function purposeExcelWorkbookFiles42(fund,month,usageRows,receiptRows){
  const planned=Number(fund.monthlyAmount||0);
  const received=receiptRows.reduce((sum,row)=>sum+Number(row.amount||0),0);
  const used=usageRows.reduce((sum,row)=>sum+Number(row.amount||0),0);
  const unreceived=Math.max(0,planned-received);
  const ledger=typeof purposeLedgerBalance291==='function'
    ?Number(purposeLedgerBalance291(fund,month)||0)
    :planned-used;
  const current=currentMonth();
  const receivable=month>current
    ?0
    :month===current
      ?Math.max(0,planned-received)
      :Math.max(0,used-received);
  const monthLabel=`${month.slice(0,4)}년 ${Number(month.slice(5,7))}월`;
  const rows=[];
  rows.push(excelRow42(1,[excelCell42(0,1,`${fund.name} ${monthLabel} 사용내역`,1)],28));
  rows.push(excelRow42(2,[excelCell42(0,2,'조회기간',2),excelCell42(1,2,`${month}-01 ~ ${month}-${String(daysInMonth(month)).padStart(2,'0')}`,5),excelCell42(3,2,'정렬',2),excelCell42(4,2,purposeExcelSortDirection42()==='desc'?'최근 날짜부터':'오래된 날짜부터',5)]));
  rows.push(excelRow42(3,[excelCell42(0,3,'목적자금',2),excelCell42(1,3,fund.name,5),excelCell42(3,3,'월 예정금액',2),excelCell42(4,3,planned,6,'number'),excelCell42(6,3,'이월 방식',2),excelCell42(7,3,fund.carryover==='carry'?'잔액 이월':'매월 초기화',5)]));
  rows.push(excelRow42(4,[excelCell42(0,4,'실제 받은 금액',2),excelCell42(1,4,received,6,'number'),excelCell42(3,4,'미수령 금액',2),excelCell42(4,4,unreceived,6,'number'),excelCell42(6,4,'총 사용액',2),excelCell42(7,4,used,6,'number')]));
  rows.push(excelRow42(5,[excelCell42(0,5,'장부 잔액',2),excelCell42(1,5,ledger,6,'number'),excelCell42(3,5,'현재 받을 돈',2),excelCell42(4,5,receivable,6,'number'),excelCell42(6,5,'제공자',2),excelCell42(7,5,fund.provider||'',5)]));
  const usageHeaderRow=7;
  const headers=['번호','반영일','실제 사용일','결제구분','카드·통장','사용처·항목','대분류','소분류','목적자금 반영금액','메모','반영방식'];
  rows.push(excelRow42(usageHeaderRow,headers.map((value,index)=>excelCell42(index,usageHeaderRow,value,3)),24));
  if(usageRows.length){
    usageRows.forEach((item,index)=>{
      const row=usageHeaderRow+1+index;
      rows.push(excelRow42(row,[
        excelCell42(0,row,index+1,4,'number'),
        excelCell42(1,row,item.reflectedDate,7),
        excelCell42(2,row,item.actualDate,7),
        excelCell42(3,row,item.paymentType,5),
        excelCell42(4,row,item.source,5),
        excelCell42(5,row,item.title,8),
        excelCell42(6,row,item.major,5),
        excelCell42(7,row,item.sub,5),
        excelCell42(8,row,item.amount,4,'number'),
        excelCell42(9,row,item.memo,8),
        excelCell42(10,row,item.installment,8)
      ]));
    });
  }else{
    rows.push(excelRow42(usageHeaderRow+1,[excelCell42(0,usageHeaderRow+1,'해당 월의 목적자금 사용내역이 없습니다.',8)]));
  }
  const usageEnd=usageHeaderRow+Math.max(1,usageRows.length);
  const receiptTitleRow=usageEnd+3;
  rows.push(excelRow42(receiptTitleRow,[excelCell42(0,receiptTitleRow,'실제 받은 내역',1)],24));
  const receiptHeaderRow=receiptTitleRow+1;
  ['번호','받은 날짜','받은 금액','입금 통장','메모'].forEach(()=>{});
  rows.push(excelRow42(receiptHeaderRow,['번호','받은 날짜','받은 금액','입금 통장','메모'].map((value,index)=>excelCell42(index,receiptHeaderRow,value,3)),24));
  if(receiptRows.length){
    receiptRows.forEach((item,index)=>{
      const row=receiptHeaderRow+1+index;
      rows.push(excelRow42(row,[
        excelCell42(0,row,index+1,4,'number'),
        excelCell42(1,row,item.date,7),
        excelCell42(2,row,item.amount,4,'number'),
        excelCell42(3,row,item.account,5),
        excelCell42(4,row,item.memo,8)
      ]));
    });
  }else{
    rows.push(excelRow42(receiptHeaderRow+1,[excelCell42(0,receiptHeaderRow+1,'해당 월의 실제 받은 내역이 없습니다.',8)]));
  }
  const sheetXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews><sheetView workbookViewId="0"><pane ySplit="7" topLeftCell="A8" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
  <cols>
    <col min="1" max="1" width="14" customWidth="1"/><col min="2" max="3" width="14" customWidth="1"/>
    <col min="4" max="4" width="12" customWidth="1"/><col min="5" max="5" width="19" customWidth="1"/>
    <col min="6" max="6" width="28" customWidth="1"/><col min="7" max="8" width="15" customWidth="1"/>
    <col min="9" max="9" width="18" customWidth="1"/><col min="10" max="10" width="30" customWidth="1"/>
    <col min="11" max="11" width="20" customWidth="1"/>
  </cols>
  <sheetData>${rows.join('')}</sheetData>
  <mergeCells count="2"><mergeCell ref="A1:K1"/><mergeCell ref="A${receiptTitleRow}:E${receiptTitleRow}"/></mergeCells>
  <autoFilter ref="A${usageHeaderRow}:K${usageEnd}"/>
</worksheet>`;
  const stylesXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0;[Red]-#,##0"/></numFmts>
  <fonts count="4">
    <font><sz val="11"/><name val="Calibri"/><family val="2"/></font>
    <font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font>
    <font><b/><color rgb="FF374151"/><sz val="11"/><name val="Calibri"/></font>
    <font><b/><color rgb="FF1F2937"/><sz val="16"/><name val="Calibri"/></font>
  </fonts>
  <fills count="4">
    <fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF5B6DF6"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFFF7D6"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2"><border/><border><left style="thin"><color rgb="FFD1D5DB"/></left><right style="thin"><color rgb="FFD1D5DB"/></right><top style="thin"><color rgb="FFD1D5DB"/></top><bottom style="thin"><color rgb="FFD1D5DB"/></bottom><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="9">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"><alignment vertical="center"/></xf>
    <xf numFmtId="164" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyNumberFormat="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"><alignment vertical="top" wrapText="1"/></xf>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
  const now=new Date().toISOString();
  return {
    '[Content_Types].xml':`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`,
    '_rels/.rels':`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`,
    'xl/workbook.xml':`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="20000" windowHeight="12000"/></bookViews><sheets><sheet name="목적자금 사용내역" sheetId="1" r:id="rId1"/></sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`,
    'xl/_rels/workbook.xml.rels':`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    'xl/worksheets/sheet1.xml':sheetXml,
    'xl/styles.xml':stylesXml,
    'docProps/core.xml':`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xmlEscape42(fund.name)} ${xmlEscape42(monthLabel)} 사용내역</dc:title><dc:creator>가계부 42차</dc:creator><cp:lastModifiedBy>가계부 42차</cp:lastModifiedBy><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`,
    'docProps/app.xml':`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>가계부 42차</Application><DocSecurity>0</DocSecurity><ScaleCrop>false</ScaleCrop><HeadingPairs><vt:vector size="2" baseType="variant"><vt:variant><vt:lpstr>Worksheets</vt:lpstr></vt:variant><vt:variant><vt:i4>1</vt:i4></vt:variant></vt:vector></HeadingPairs><TitlesOfParts><vt:vector size="1" baseType="lpstr"><vt:lpstr>목적자금 사용내역</vt:lpstr></vt:vector></TitlesOfParts><Company></Company><LinksUpToDate>false</LinksUpToDate><SharedDoc>false</SharedDoc><HyperlinksChanged>false</HyperlinksChanged><AppVersion>16.0300</AppVersion></Properties>`
  };
}

async function exportPurposeFundExcel42(fundId){
  const fund=purposeFundById(fundId);
  if(!fund){alert('목적자금을 찾을 수 없습니다.');return}
  const month=document.getElementById('mainMonth')?.value||currentMonth();
  if(typeof JSZip==='undefined'){
    alert('엑셀 저장 기능을 불러오지 못했습니다. 앱을 새로고침한 뒤 다시 시도해주세요.');
    return;
  }
  const usageRows=purposeExcelUsageRows42(fundId,month);
  const receiptRows=purposeExcelReceiptRows42(fundId,month);
  const files=purposeExcelWorkbookFiles42(fund,month,usageRows,receiptRows);
  const zip=new JSZip();
  Object.entries(files).forEach(([path,content])=>zip.file(path,content));
  try{
    const blob=await zip.generateAsync({
      type:'blob',
      compression:'DEFLATE',
      compressionOptions:{level:6},
      mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    const url=URL.createObjectURL(blob);
    const link=document.createElement('a');
    link.href=url;
    link.download=`${safeExcelFilePart42(fund.name)}_${month.replace('-','년')}월_사용내역.xlsx`;
    link.style.display='none';
    document.body.appendChild(link);
    link.click();
    setTimeout(()=>{link.remove();URL.revokeObjectURL(url)},30000);
  }catch(error){
    console.error('목적자금 Excel 저장 실패',error);
    alert('엑셀 파일 저장에 실패했습니다. 잠시 후 다시 시도해주세요.');
  }
}

function installPurposeExcelButtons42(){
  const list=document.getElementById('purposeFundList');
  if(!list)return;
  const month=document.getElementById('mainMonth')?.value||currentMonth();
  const funds=(state.purposeFunds||[]).filter(fund=>!fund.startMonth||fund.startMonth<=month);
  const rows=[...list.children].filter(element=>element.classList?.contains('two-line-row'));
  rows.forEach((row,index)=>{
    const fund=funds[index];
    if(!fund)return;
    const actions=row.querySelector('.row-sub>span:last-child');
    if(!actions)return;
    actions.classList.add('purpose-excel-actions-42');
    if(!actions.querySelector('[data-purpose-excel-sort42]')){
      const sortButton=document.createElement('button');
      sortButton.type='button';
      sortButton.className='small-btn purpose-excel-sort-42';
      sortButton.dataset.purposeExcelSort42='1';
      sortButton.textContent=`⇅ 엑셀 ${purposeExcelSortLabel42()}`;
      sortButton.title=`엑셀 내역을 ${purposeExcelSortDirection42()==='desc'?'최근 날짜부터':'오래된 날짜부터'} 저장합니다.`;
      sortButton.addEventListener('click',event=>{
        event.preventDefault();event.stopPropagation();togglePurposeExcelSort42();
      });
      actions.prepend(sortButton);
    }
    if(!actions.querySelector('[data-purpose-excel-export42]')){
      const exportButton=document.createElement('button');
      exportButton.type='button';
      exportButton.className='small-btn';
      exportButton.dataset.purposeExcelExport42=fund.id;
      exportButton.textContent='엑셀 저장';
      exportButton.title=`${fund.name}의 선택 월 사용내역을 엑셀로 저장합니다.`;
      exportButton.addEventListener('click',event=>{
        event.preventDefault();event.stopPropagation();exportPurposeFundExcel42(fund.id);
      });
      const sortButton=actions.querySelector('[data-purpose-excel-sort42]');
      sortButton?.insertAdjacentElement('afterend',exportButton);
    }
  });
}

const renderBudgetBeforePurposeExcel42=renderBudget;
renderBudget=function(){
  const result=renderBudgetBeforePurposeExcel42();
  installPurposeExcelButtons42();
  return result;
};

installPurposeExcelButtons42();
window.addEventListener('load',()=>setTimeout(installPurposeExcelButtons42,0));
;

/* ---- [87] v42-purpose-detail-sort-script ---- */
// 데이터 배열과 저장 구조는 변경하지 않고, 표시 순서와 내보내기만 확장합니다.
const DATE_SORT_KEY_42='household_book_date_sort_direction_42';
let purposeDetailContext42={fundId:'',month:''};
let dateSortInstallTimer42=0;

function dateSortDirection42(){
  try{
    const saved=localStorage.getItem(DATE_SORT_KEY_42);
    if(saved==='asc'||saved==='desc')return saved;
  }catch(error){}
  return 'asc';
}
function dateSortLabel42(direction=dateSortDirection42()){
  return direction==='desc'?'최근순':'오래된순';
}
function setDateSortDirection42(direction,{refreshPurpose=true}={}){
  const next=direction==='desc'?'desc':'asc';
  try{localStorage.setItem(DATE_SORT_KEY_42,next)}catch(error){}
  document.querySelectorAll('[data-date-sort-button42]').forEach(button=>{
    button.textContent=`⇅ ${dateSortLabel42(next)}`;
    button.title=next==='desc'?'최근 날짜부터 표시합니다.':'오래된 날짜부터 표시합니다.';
  });
  applyVisibleDateSort42();
  if(refreshPurpose&&purposeDetailContext42.fundId&&document.getElementById('monthlyDetailModal')?.classList.contains('show')){
    showPurposeFundDetail42(purposeDetailContext42.fundId,purposeDetailContext42.month,false);
  }
}
function toggleDateSort42(options={}){
  setDateSortDirection42(dateSortDirection42()==='asc'?'desc':'asc',options);
}
function fullDateFromText42(value){
  const match=String(value||'').match(/(?:19|20)\d{2}[-./]\d{1,2}[-./]\d{1,2}/);
  if(!match)return '';
  const parts=match[0].replace(/[./]/g,'-').split('-');
  return `${parts[0]}-${String(Number(parts[1])).padStart(2,'0')}-${String(Number(parts[2])).padStart(2,'0')}`;
}
function rowDate42(row){
  if(!row)return '';
  const preferred=[
    ...row.querySelectorAll('[data-label*="날짜"],[data-label*="일자"],[data-label*="반영일"],[data-label*="사용일"]')
  ];
  for(const element of preferred){
    const date=fullDateFromText42(element.textContent);
    if(date)return date;
  }
  return fullDateFromText42(row.textContent);
}
function sortTableBody42(tbody){
  if(!tbody)return false;
  const rows=[...tbody.children].filter(row=>row.tagName==='TR');
  if(rows.length<2)return false;
  const dated=rows.map((row,index)=>{
    if(!row.dataset.dateSortOriginal42)row.dataset.dateSortOriginal42=String(index);
    return {row,date:rowDate42(row),original:Number(row.dataset.dateSortOriginal42||index)};
  });
  if(dated.some(item=>!item.date))return false;
  const direction=dateSortDirection42();
  dated.sort((a,b)=>{
    const compared=a.date.localeCompare(b.date);
    if(compared!==0)return direction==='desc'?-compared:compared;
    return a.original-b.original;
  });
  const changed=dated.some((item,index)=>rows[index]!==item.row);
  if(changed)dated.forEach(item=>tbody.appendChild(item.row));
  return true;
}
function ensureTableSortToolbar42(table){
  if(!table||!table.getClientRects().length)return;
  if(table.closest('#monthlyDetailBody')&&purposeDetailContext42.fundId){
    table.dataset.dateSortInstalled42='1';
    table.querySelectorAll('tbody').forEach(sortTableBody42);
    return;
  }
  if(table.dataset.dateSortInstalled42==='1'){
    table?.querySelectorAll('tbody').forEach(sortTableBody42);
    return;
  }
  const body=[...table.tBodies].find(tbody=>{
    const rows=[...tbody.rows];
    return rows.length>=2&&rows.every(row=>Boolean(rowDate42(row)));
  });
  if(!body)return;
  const host=table.closest('.table-wrap')||table;
  let toolbar=host.previousElementSibling;
  if(!toolbar?.matches?.('[data-date-sort-toolbar42]')){
    toolbar=document.createElement('div');
    toolbar.className='date-sort-toolbar-42';
    toolbar.dataset.dateSortToolbar42='1';
    toolbar.innerHTML=`<button type="button" class="small-btn date-sort-button-42" data-date-sort-button42="1" title="날짜 정렬을 바꿉니다.">⇅ ${dateSortLabel42()}</button>`;
    toolbar.querySelector('button')?.addEventListener('click',event=>{
      event.preventDefault();event.stopPropagation();toggleDateSort42({refreshPurpose:false});
    });
    host.insertAdjacentElement('beforebegin',toolbar);
  }else{
    const button=toolbar.querySelector('[data-date-sort-button42]');
    if(button){button.textContent=`⇅ ${dateSortLabel42()}`;button.title='날짜 정렬을 바꿉니다.'}
  }
  table.dataset.dateSortInstalled42='1';
  sortTableBody42(body);
}
function applyVisibleDateSort42(){
  document.querySelectorAll('table[data-date-sort-installed42="1"] tbody').forEach(sortTableBody42);
}
function installVisibleDateSort42(){
  document.querySelectorAll('table').forEach(table=>{
    const style=getComputedStyle(table);
    if(style.display==='none'||table.closest('[hidden]')||!table.getClientRects().length)return;
    ensureTableSortToolbar42(table);
  });
  applyVisibleDateSort42();
}
function scheduleVisibleDateSort42(){
  clearTimeout(dateSortInstallTimer42);
  dateSortInstallTimer42=setTimeout(installVisibleDateSort42,80);
}

function purposeRowsForFund42(month,fundId){
  const rows=typeof budgetUsageRows412==='function'
    ?budgetUsageRows412(month,'purpose')
    :[];
  return rows.filter(row=>{
    const source=row?.purposeFundId||row?.budgetSource||row?.raw?.budgetSource||'';
    return source===fundId;
  });
}
function sortedPurposeRows42(month,fundId){
  const direction=dateSortDirection42();
  return purposeRowsForFund42(month,fundId)
    .map((row,index)=>({row,index}))
    .sort((a,b)=>{
      const compared=String(a.row?.date||'').localeCompare(String(b.row?.date||''));
      if(compared!==0)return direction==='desc'?-compared:compared;
      return a.index-b.index;
    })
    .map(item=>item.row);
}
function purposeAvailableForDetail42(fund,month){
  try{
    const metrics=budgetMetrics27(month);
    const detail=(metrics?.purposeFundDetails||metrics?.purposeDetails||[]).find(item=>item.id===fund.id);
    if(detail)return Number(detail.available||0);
  }catch(error){}
  try{return Number(purposeAvailable(fund,month)||0)}catch(error){return 0}
}
function showPurposeFundDetail42(fundId,month='',open=true){
  const fund=typeof purposeFundById==='function'?purposeFundById(fundId):null;
  if(!fund){alert('목적자금을 찾을 수 없습니다.');return}
  const selectedMonth=month||document.getElementById('mainMonth')?.value||currentMonth();
  const rows=sortedPurposeRows42(selectedMonth,fundId);
  const used=rows.reduce((sum,row)=>sum+Number(row.budgetImpact412??row.amount??0),0);
  const available=purposeAvailableForDetail42(fund,selectedMonth);
  const title=document.getElementById('monthlyDetailTitle');
  const summary=document.getElementById('monthlyDetailSummary');
  const body=document.getElementById('monthlyDetailBody');
  if(!title||!summary||!body)return;
  purposeDetailContext42={fundId,month:selectedMonth};
  title.textContent=`${Number(selectedMonth.slice(5,7))}월 ${fund.name} 사용내역`;
  summary.innerHTML=`
    <span class="purpose-detail-summary-main-42">
      사용 <b>${won(used)}</b> · 남음
      <b class="${available<0?'negative':'positive'}">${signedWon273(available)}</b> · ${rows.length}건
    </span>
    <span class="purpose-detail-controls-42">
      <button type="button" class="small-btn date-sort-button-42" data-date-sort-button42="1"
        onclick="toggleDateSort42()">⇅ ${dateSortLabel42()}</button>
      <button type="button" class="small-btn purpose-detail-action-42"
        onclick="exportPurposeFundExcel42('${fund.id}')">엑셀 저장</button>
    </span>`;
  body.innerHTML=typeof budgetUsageTable412==='function'
    ?budgetUsageTable412(rows)
    :'<div class="empty">사용내역을 표시할 수 없습니다.</div>';
  body.querySelectorAll('[data-date-sort-toolbar42]').forEach(element=>element.remove());
  if(open)openDialog('monthlyDetailModal');
  scheduleVisibleDateSort42();
}

function installPurposeFundDetailRows42(){
  const list=document.getElementById('purposeFundList');
  if(!list)return;
  // 이전 버전에서 목록에 직접 붙였던 엑셀 버튼은 제거합니다.
  list.querySelectorAll('[data-purpose-excel-sort42],[data-purpose-excel-export42]').forEach(button=>button.remove());
  const month=document.getElementById('mainMonth')?.value||currentMonth();
  let funds=[];
  try{
    const metrics=typeof mainDateMetrics361==='function'?mainDateMetrics361():null;
    funds=(metrics?.purposeDetails||metrics?.purposeFundDetails||[]).map(item=>purposeFundById(item.id)||item);
  }catch(error){}
  if(!funds.length){
    funds=(state.purposeFunds||[]).filter(fund=>!fund.startMonth||fund.startMonth<=month);
  }
  const rows=[...list.children].filter(element=>element.classList?.contains('two-line-row'));
  rows.forEach((row,index)=>{
    const fund=funds[index];
    if(!fund)return;
    row.classList.add('purpose-fund-detail-row-42');
    row.dataset.purposeFundDetail42=fund.id;
    row.tabIndex=0;
    row.setAttribute('role','button');
    row.title=`${fund.name} 사용내역 보기`;
    const actions=row.querySelector('.row-sub>span:last-child');
    if(actions&&!actions.querySelector('[data-purpose-detail-open42]')){
      const button=document.createElement('button');
      button.type='button';
      button.className='small-btn purpose-detail-action-42';
      button.dataset.purposeDetailOpen42=fund.id;
      button.textContent='내역 보기';
      button.addEventListener('click',event=>{
        event.preventDefault();event.stopPropagation();showPurposeFundDetail42(fund.id,month);
      });
      actions.prepend(button);
    }
  });
  if(list.dataset.purposeDetailBound42!=='1'){
    list.dataset.purposeDetailBound42='1';
    list.addEventListener('click',event=>{
      if(event.target.closest('button,a,input,select,textarea,label'))return;
      const row=event.target.closest('[data-purpose-fund-detail42]');
      if(row)showPurposeFundDetail42(row.dataset.purposeFundDetail42,document.getElementById('mainMonth')?.value||currentMonth());
    });
    list.addEventListener('keydown',event=>{
      if(event.key!=='Enter'&&event.key!==' ')return;
      if(event.target.closest('button,a,input,select,textarea,label'))return;
      const row=event.target.closest('[data-purpose-fund-detail42]');
      if(!row)return;
      event.preventDefault();
      showPurposeFundDetail42(row.dataset.purposeFundDetail42,document.getElementById('mainMonth')?.value||currentMonth());
    });
  }
}

// 기존 renderBudget 래퍼가 이 함수를 호출하므로, 목록 버튼 대신 상세 연결만 설치하도록 교체합니다.
installPurposeExcelButtons42=function(){
  installPurposeFundDetailRows42();
  scheduleVisibleDateSort42();
};

// 화면과 엑셀의 날짜 순서를 같은 설정으로 사용합니다.
purposeExcelSortDirection42=function(){return dateSortDirection42()};
purposeExcelSortLabel42=function(){return dateSortLabel42()};
togglePurposeExcelSort42=function(){toggleDateSort42()};

// 목적자금 상세화면과 동일한 거래 원본을 엑셀에도 사용합니다.
purposeExcelUsageRows42=function(fundId,month){
  return sortedPurposeRows42(month,fundId).map(row=>{
    const raw=row?.raw||{};
    const isCard=row?.kind==='card';
    const allocation=row?.budgetAllocation414||{};
    const impact=Number(row?.budgetImpact412??row?.amount??0);
    const excluded=isCard&&typeof cardReimbursementBudgetExcluded368==='function'
      ?Number(cardReimbursementBudgetExcluded368(raw)||0)
      :0;
    const installment=isCard
      ?(allocation.mode==='schedule'
        ?`${Number(allocation.scheduleIndex||0)+1}/${Number(allocation.count||1)}회 · 청구월별 반영`
        :'사용월 전체 반영')
      :'직접 지출';
    const memo=[row?.memo||raw.memo||'',excluded>0?`대신 받을 금액 ${won(excluded)} 제외`:'' ]
      .filter(Boolean).join(' · ');
    return {
      sortDate:row?.date||raw.date||'',
      reflectedDate:row?.date||raw.date||'',
      actualDate:raw.date||row?.date||'',
      paymentType:isCard?'카드':'통장',
      source:row?.sourceName||(isCard?(cardById(raw.cardId)?.name||'삭제된 카드'):(accountById(raw.accountId)?.name||'삭제된 통장')),
      title:row?.title||(isCard?(raw.merchant||'카드 사용'):(raw.description||'통장 지출')),
      major:row?.major||raw.majorCategory||'',
      sub:row?.sub||raw.subCategory||'',
      amount:impact,
      memo,
      installment
    };
  });
};

// 모바일 미리보기에서도 빈 문서로 보이지 않도록 워크시트 XML 순서와 사용범위를 보완합니다.
const purposeExcelWorkbookFilesBeforeStable42=purposeExcelWorkbookFiles42;
purposeExcelWorkbookFiles42=function(fund,month,usageRows,receiptRows){
  const files=purposeExcelWorkbookFilesBeforeStable42(fund,month,usageRows,receiptRows);
  const key='xl/worksheets/sheet1.xml';
  let xml=String(files[key]||'');
  if(!xml)return files;
  const rowNumbers=[...xml.matchAll(/<row\s+r="(\d+)"/g)].map(match=>Number(match[1]||0));
  const lastRow=Math.max(1,...rowNumbers);
  if(!/<dimension\s+ref=/.test(xml)){
    xml=xml.replace(
      /(<worksheet[^>]*>)/,
      `$1\n  <dimension ref="A1:K${lastRow}"/>`
    );
  }
  if(!/<sheetFormatPr\b/.test(xml)){
    xml=xml.replace('</sheetViews>','</sheetViews>\n  <sheetFormatPr defaultRowHeight="15"/>');
  }
  const auto=(xml.match(/\s*<autoFilter\b[^>]*\/>/)||[])[0]||'';
  const merges=(xml.match(/\s*<mergeCells\b[\s\S]*?<\/mergeCells>/)||[])[0]||'';
  xml=xml.replace(/\s*<autoFilter\b[^>]*\/>/,'').replace(/\s*<mergeCells\b[\s\S]*?<\/mergeCells>/,'');
  const tail=`${auto?`\n  ${auto.trim()}`:''}${merges?`\n  ${merges.trim()}`:''}\n  <pageMargins left="0.3" right="0.3" top="0.5" bottom="0.5" header="0.2" footer="0.2"/>\n`;
  xml=xml.replace(/\s*<\/worksheet>\s*$/,`${tail}</worksheet>`);
  files[key]=xml;
  return files;
};

// 모달을 닫으면 목적자금 상세 문맥만 해제합니다.
const closeDialogBeforePurposeDetail42=closeDialog;
closeDialog=function(id){
  const result=closeDialogBeforePurposeDetail42(id);
  if(id==='monthlyDetailModal')purposeDetailContext42={fundId:'',month:''};
  return result;
};

installPurposeFundDetailRows42();
scheduleVisibleDateSort42();
window.addEventListener('load',()=>{
  setTimeout(()=>{
    installPurposeFundDetailRows42();
    installVisibleDateSort42();
  },0);
});
document.addEventListener('click',()=>scheduleVisibleDateSort42(),true);
document.addEventListener('change',()=>scheduleVisibleDateSort42(),true);
;

/* ---- [88] v421-date-sort-complete-script ---- */
// 42.1차는 저장 데이터와 계산식은 바꾸지 않고 화면의 날짜 정렬만 보완합니다.
let dateSortOwnerCounter421=0;
let investmentDetailContext421='';

function timestampFromValue421(value){
  const matches=String(value||'').match(/(?:^|\D)(\d{13})(?=\D|$)/g)||[];
  for(const item of matches){
    const match=item.match(/\d{13}/);
    const valueNumber=Number(match?.[0]||0);
    if(Number.isFinite(valueNumber)&&valueNumber>0)return valueNumber;
  }
  return 0;
}
function dataSequence421(record,fallback=0){
  if(record&&Number.isFinite(Number(record.order)))return Number(record.order);
  const raw=record?.raw||record?.purchase||record?.flow||{};
  const candidates=[record?.id,record?.sourceId,raw?.id,record?.purchaseId,record?.cashflowId];
  for(const value of candidates){
    const found=timestampFromValue421(value);
    if(found)return found;
  }
  return Number(fallback)||0;
}
function elementSequence421(element,fallback=0){
  const explicit=Number(element?.dataset?.dateSortSequence421||element?.dataset?.dateSortOrder421);
  if(Number.isFinite(explicit)&&explicit!==0)return explicit;
  const found=timestampFromValue421(element?.outerHTML||'');
  return found||Number(fallback)||0;
}
function compareDateSequence421(a,b,direction=dateSortDirection42()){
  const dateCompared=String(a.date||'').localeCompare(String(b.date||''));
  if(dateCompared!==0)return direction==='desc'?-dateCompared:dateCompared;
  const sequenceA=Number(a.sequence||0),sequenceB=Number(b.sequence||0);
  if(sequenceA!==sequenceB)return direction==='desc'?sequenceB-sequenceA:sequenceA-sequenceB;
  const originalA=Number(a.original||0),originalB=Number(b.original||0);
  return direction==='desc'?originalB-originalA:originalA-originalB;
}

sortTableBody42=function(tbody){
  if(!tbody)return false;
  const rows=[...tbody.children].filter(row=>row.tagName==='TR');
  if(!rows.length)return false;
  const dated=rows.map((row,index)=>{
    if(row.dataset.dateSortOriginal42===undefined)row.dataset.dateSortOriginal42=String(index);
    return {
      row,
      date:rowDate42(row),
      sequence:elementSequence421(row,index),
      original:Number(row.dataset.dateSortOriginal42||index)
    };
  });
  if(dated.some(item=>!item.date))return false;
  dated.sort((a,b)=>compareDateSequence421(a,b));
  const changed=dated.some((item,index)=>rows[index]!==item.row);
  if(changed)dated.forEach(item=>tbody.appendChild(item.row));
  return true;
};

function tableContainsDate421(table){
  const headerHasDate=[...table.querySelectorAll('thead th')].some(th=>/(날짜|일자|사용일|반영일|결제일|완료일)/.test(th.textContent||''));
  if(headerHasDate)return true;
  return [...table.querySelectorAll('tbody tr')].some(row=>Boolean(rowDate42(row)));
}
function toolbarForHost421(host){
  if(!host)return null;
  let owner=host.dataset.dateSortOwner421;
  if(!owner){
    owner=`date-sort-${++dateSortOwnerCounter421}`;
    host.dataset.dateSortOwner421=owner;
  }
  const parent=host.parentElement;
  if(!parent)return null;
  let toolbar=parent.querySelector(`[data-date-sort-toolbar42="1"][data-date-sort-owner421="${owner}"]`);
  if(!toolbar){
    toolbar=document.createElement('div');
    toolbar.className='date-sort-toolbar-42';
    toolbar.dataset.dateSortToolbar42='1';
    toolbar.dataset.dateSortOwner421=owner;
    toolbar.innerHTML=`<button type="button" class="small-btn date-sort-button-42" data-date-sort-button42="1" title="날짜 정렬을 바꿉니다.">⇅ ${dateSortLabel42()}</button>`;
    toolbar.querySelector('button')?.addEventListener('click',event=>{
      event.preventDefault();event.stopPropagation();toggleDateSort42({refreshPurpose:false});
    });
    if(host.matches?.('.payment-detail-312,.payment-month-detail-340')){
      host.insertBefore(toolbar,host.firstChild);
    }else if(host.closest('#purchaseTable')){
      const topScroll=parent.querySelector('.all-table-top-scroll-385');
      parent.insertBefore(toolbar,topScroll||host);
    }else parent.insertBefore(toolbar,host);
  }
  const button=toolbar.querySelector('[data-date-sort-button42]');
  if(button){
    button.textContent=`⇅ ${dateSortLabel42()}`;
    button.title=dateSortDirection42()==='desc'?'최근 날짜부터 표시합니다.':'오래된 날짜부터 표시합니다.';
  }
  return toolbar;
}

ensureTableSortToolbar42=function(table){
  if(!table||!tableContainsDate421(table))return;
  const body=[...table.tBodies].find(tbody=>[...tbody.rows].some(row=>Boolean(rowDate42(row))));
  if(!body)return;
  // 목적자금 상세 상단에는 전용 정렬 버튼이 이미 있으므로 표 위에 중복 버튼을 만들지 않습니다.
  if(table.closest('#monthlyDetailBody')&&purposeDetailContext42.fundId){
    table.dataset.dateSortInstalled42='1';
    sortTableBody42(body);
    return;
  }
  const host=table.closest('.table-wrap')||table;
  toolbarForHost421(host);
  table.dataset.dateSortInstalled42='1';
  sortTableBody42(body);
};

function directDatedChildren421(container,selector=':scope > *'){
  if(!container)return [];
  let children=[];
  try{children=[...container.querySelectorAll(selector)]}catch(error){children=[...container.children]}
  return children.filter(element=>Boolean(fullDateFromText42(element.textContent||'')));
}
function sortDatedContainer421(container,selector=':scope > *'){
  const children=directDatedChildren421(container,selector);
  if(children.length<2)return false;
  const items=children.map((element,index)=>{
    if(element.dataset.dateSortOriginal421===undefined)element.dataset.dateSortOriginal421=String(index);
    return {
      element,
      date:fullDateFromText42(element.textContent||''),
      sequence:elementSequence421(element,index),
      original:Number(element.dataset.dateSortOriginal421||index)
    };
  });
  items.sort((a,b)=>compareDateSequence421(a,b));
  const changed=items.some((item,index)=>children[index]!==item.element);
  if(changed)items.forEach(item=>container.appendChild(item.element));
  return true;
}
function installDatedContainer421(container,selector=':scope > *'){
  if(!container)return;
  const children=directDatedChildren421(container,selector);
  if(!children.length)return;
  toolbarForHost421(container);
  container.dataset.dateSortList421='1';
  container.dataset.dateSortSelector421=selector;
  sortDatedContainer421(container,selector);
}

function installAccountHistorySort421(){
  const result=document.getElementById('accountHistoryResult364');
  if(!result)return;
  const groups=[...result.querySelectorAll('.account-history-group-364')];
  if(!groups.some(group=>group.querySelector('.account-history-row-364')))return;
  toolbarForHost421(result);
  groups.forEach(group=>{
    const rows=[...group.querySelectorAll(':scope > .account-history-row-364')];
    if(rows.length<2)return;
    const items=rows.map((row,index)=>({
      element:row,
      date:row.dataset.dateSortDate421||fullDateFromText42(row.textContent||''),
      sequence:Number(row.dataset.dateSortOrder421||index),
      original:index
    }));
    items.sort((a,b)=>compareDateSequence421(a,b));
    const changed=items.some((item,index)=>rows[index]!==item.element);
    if(changed)items.forEach(item=>group.appendChild(item.element));
  });
}

if(typeof accountHistoryRowHtml364==='function'&&!accountHistoryRowHtml364.__v421){
  const accountHistoryRowHtmlBefore421=accountHistoryRowHtml364;
  accountHistoryRowHtml364=function(row){
    const html=accountHistoryRowHtmlBefore421(row);
    return html.replace('<div',`<div data-date-sort-date421="${esc(row?.date||'')}" data-date-sort-order421="${Number(row?.order||0)}"`);
  };
  accountHistoryRowHtml364.__v421=true;
}
if(typeof renderAccountHistory364==='function'&&!renderAccountHistory364.__v421){
  const renderAccountHistoryBefore421=renderAccountHistory364;
  renderAccountHistory364=function(){
    const result=renderAccountHistoryBefore421();
    installAccountHistorySort421();
    return result;
  };
  renderAccountHistory364.__v421=true;
}

// 목적자금 화면과 Excel은 날짜가 같으면 입력 순서까지 함께 뒤집습니다.
sortedPurposeRows42=function(month,fundId){
  const direction=dateSortDirection42();
  return purposeRowsForFund42(month,fundId)
    .map((row,index)=>({row,index,sequence:dataSequence421(row,index)}))
    .sort((a,b)=>compareDateSequence421({date:a.row?.date||'',sequence:a.sequence,original:a.index},{date:b.row?.date||'',sequence:b.sequence,original:b.index},direction))
    .map(item=>item.row);
};
purposeExcelReceiptRows42=function(fundId,month){
  const direction=dateSortDirection42();
  return (Array.isArray(state.purposeFundingReceipts)?state.purposeFundingReceipts:[])
    .filter(row=>row.fundId===fundId&&(row.date||'').slice(0,7)===month)
    .map((row,index)=>({row,index,sequence:dataSequence421(row,index)}))
    .sort((a,b)=>compareDateSequence421({date:a.row.date||'',sequence:a.sequence,original:a.index},{date:b.row.date||'',sequence:b.sequence,original:b.index},direction))
    .map(({row})=>({date:row.date||'',amount:Number(row.amount||0),account:accountById(row.accountId)?.name||'통장 미반영',memo:row.memo||''}));
};

// 투자 거래내역도 같은 정렬 버튼을 사용합니다.
if(typeof investmentHistoryRows394==='function'&&!investmentHistoryRows394.__v421){
  const investmentHistoryRowsBefore421=investmentHistoryRows394;
  investmentHistoryRows394=function(item){
    const rows=investmentHistoryRowsBefore421(item)||[];
    return rows.map((row,index)=>({row,index,sequence:dataSequence421(row,index)}))
      .sort((a,b)=>compareDateSequence421({date:a.row.date||'',sequence:a.sequence,original:a.index},{date:b.row.date||'',sequence:b.sequence,original:b.index}))
      .map(item=>item.row);
  };
  investmentHistoryRows394.__v421=true;
}
if(typeof openInvestmentHistory394==='function'&&!openInvestmentHistory394.__v421){
  const openInvestmentHistoryBefore421=openInvestmentHistory394;
  openInvestmentHistory394=function(investmentId,open=true){
    investmentDetailContext421=investmentId||'';
    const result=openInvestmentHistoryBefore421(investmentId,open);
    installDatedContainer421(document.getElementById('investmentHistoryBody394'),':scope > .investment-history-row-394');
    return result;
  };
  openInvestmentHistory394.__v421=true;
}

function installExtraDateLists421(){
  installAccountHistorySort421();
  document.querySelectorAll('#paymentGroups .payment-detail-312').forEach(container=>installDatedContainer421(container,':scope > .payment-line-312'));
  document.querySelectorAll('#paymentGroups .payment-month-detail-340').forEach(container=>installDatedContainer421(container,':scope > .payment-purchase-line-340'));
  installDatedContainer421(document.getElementById('globalSearchResults'),':scope > .search-result');
  document.querySelectorAll('.purpose-receipt-list-290').forEach(container=>installDatedContainer421(container,':scope > .purpose-receipt-row-290'));
  const monthlyBody=document.getElementById('monthlyDetailBody');
  if(monthlyBody&&!purposeDetailContext42.fundId&&!monthlyBody.querySelector('table'))installDatedContainer421(monthlyBody,':scope > *');
  const investmentBody=document.getElementById('investmentHistoryBody394');
  if(investmentBody)installDatedContainer421(investmentBody,':scope > .investment-history-row-394');
}

applyVisibleDateSort42=function(){
  document.querySelectorAll('table[data-date-sort-installed42="1"] tbody').forEach(sortTableBody42);
  document.querySelectorAll('[data-date-sort-list421="1"]').forEach(container=>sortDatedContainer421(container,container.dataset.dateSortSelector421||':scope > *'));
  installAccountHistorySort421();
};
installVisibleDateSort42=function(){
  document.querySelectorAll('table').forEach(ensureTableSortToolbar42);
  installExtraDateLists421();
  applyVisibleDateSort42();
};

const setDateSortDirectionBefore421=setDateSortDirection42;
setDateSortDirection42=function(direction,{refreshPurpose=true}={}){
  const next=direction==='desc'?'desc':'asc';
  try{localStorage.setItem(DATE_SORT_KEY_42,next)}catch(error){}
  document.querySelectorAll('[data-date-sort-button42]').forEach(button=>{
    button.textContent=`⇅ ${dateSortLabel42(next)}`;
    button.title=next==='desc'?'최근 날짜부터 표시합니다.':'오래된 날짜부터 표시합니다.';
  });
  applyVisibleDateSort42();
  if(refreshPurpose&&purposeDetailContext42.fundId&&document.getElementById('monthlyDetailModal')?.classList.contains('show')){
    showPurposeFundDetail42(purposeDetailContext42.fundId,purposeDetailContext42.month,false);
  }
  if(investmentDetailContext421&&document.getElementById('investmentHistoryModal394')?.open){
    openInvestmentHistory394(investmentDetailContext421,false);
  }
  installVisibleDateSort42();
};

function forceVersion421(){
  document.title='가계부 51차';
  document.querySelectorAll('.version-pill').forEach(element=>element.textContent='51차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const paragraph=box.querySelector('p');
    const badge=box.querySelector('.badge');
    if(paragraph)paragraph.innerHTML='<b>가계부 51차</b>가 적용되어 있습니다. 대여금은 통장·받을 돈에는 반영하고 생활비·소비통계에서는 제외하며, All 월 총내역의 중복 거래입력 버튼을 정리했습니다.';
    if(badge)badge.textContent='현재 버전 51차';
  }
}
if(typeof renderAll==='function'&&!renderAll.__v421){
  const renderAllBefore421=renderAll;
  renderAll=function(){
    const result=renderAllBefore421();
    forceVersion421();
    scheduleVisibleDateSort42();
    return result;
  };
  renderAll.__v421=true;
}

forceVersion421();
installVisibleDateSort42();
window.addEventListener('load',()=>setTimeout(()=>{forceVersion421();installVisibleDateSort42()},0));
;

/* ---- [89] v422-account-month-recurring-reminder-script ---- */
// ===== 42.4차: 통장 거래 조회월 연동 + 고정수입·지출 당일 알림 =====
function monthRange422(month){
  const safe=/^\d{4}-\d{2}$/.test(month||'')?month:currentMonth();
  return {
    start:`${safe}-01`,
    end:`${safe}-${String(daysInMonth(safe)).padStart(2,'0')}`
  };
}

function syncAccountHistoryToMainMonth422({render=false}={}){
  const month=document.getElementById('mainMonth')?.value||currentMonth();
  const range=monthRange422(month);
  const start=document.getElementById('accountHistoryStart364');
  const end=document.getElementById('accountHistoryEnd364');
  if(start)start.value=range.start;
  if(end)end.value=range.end;
  if(render&&typeof renderAccountHistory364==='function')renderAccountHistory364();
}

if(typeof openAccountHistory364==='function'&&!openAccountHistory364.__v422){
  const openAccountHistoryBefore422=openAccountHistory364;
  openAccountHistory364=function(accountId=''){
    syncAccountHistoryToMainMonth422({render:false});
    return openAccountHistoryBefore422(accountId);
  };
  openAccountHistory364.__v422=true;
}

if(typeof setAccountHistoryCurrentMonth364==='function'){
  setAccountHistoryCurrentMonth364=function(){
    syncAccountHistoryToMainMonth422({render:true});
  };
}

document.getElementById('mainMonth')?.addEventListener('change',()=>{
  syncAccountHistoryToMainMonth422({render:true});
});

function recurringDefinition422(recurringItemId){
  return (state.recurringItems||[]).find(item=>item.id===recurringItemId)||null;
}

function recurringScheduledDate422(record){
  const definition=recurringDefinition422(record?.recurringItemId);
  const month=record?.recurringMonth||currentMonth();
  return record?.recurringScheduledDate410||
    (definition?recurringDate(definition,month):record?.date||'');
}

function recurringDefinitionActive422(record){
  const definition=recurringDefinition422(record?.recurringItemId);
  if(!definition||definition.active===false)return false;
  const month=record?.recurringMonth||'';
  if(month&&definition.startMonth&&month<definition.startMonth)return false;
  if(month&&definition.endMonth&&month>definition.endMonth)return false;
  if(month&&state.recurringSkips?.includes(recurringSkipKey(definition.id,month)))return false;
  return true;
}

function dueFixedRecurring422(){
  const now=today();
  const rows=[];
  let order=0;

  // PR #26: 예전에는 '이번 달(currentMonth) 것만' 보여서, 달이 바뀌면 지난달 미완료 고정항목이
  // 알림에서 사라졌습니다. 이제 각 항목의 예정일이 오늘 이전이면 지난달(과거 달) 미완료도 계속 보여줍니다.
  // (미래 달 항목은 date>now 에서 제외되므로 지금과 동일합니다. 완료 목록·이체 알림과 같은 기준입니다.)
  (state.cashflows||[]).forEach(flow=>{
    if(!flow?.recurringItemId||flow.recurringSavings)return;
    if(!flow.recurringMonth)return;
    if(flow.type!=='income'&&flow.type!=='expense')return;
    if(flow.settled||!recurringDefinitionActive422(flow))return;
    const date=recurringScheduledDate422(flow);
    if(!date||date>now)return;
    rows.push({
      kind:'account',
      id:flow.id,
      // PR #27: '고정내역 보기'가 그 항목의 해당 달로 이동할 수 있도록 항목 ID·해당 월을 함께 넘깁니다.
      recurringItemId:flow.recurringItemId,
      recurringMonth:flow.recurringMonth,
      date,
      type:flow.type,
      description:flow.description||recurringDefinition422(flow.recurringItemId)?.description||'고정항목',
      amount:Number(flow.amount||0),
      target:accountById(flow.accountId)?.name||'통장',
      order:order++
    });
  });

  (state.purchases||[]).forEach(purchase=>{
    if(!purchase?.recurringItemId||!purchase.recurringMonth)return;
    if(purchase.recurringSettled||!recurringDefinitionActive422(purchase))return;
    const date=recurringScheduledDate422(purchase);
    if(!date||date>now)return;
    rows.push({
      kind:'card',
      id:purchase.id,
      recurringItemId:purchase.recurringItemId,
      recurringMonth:purchase.recurringMonth,
      date,
      type:'expense',
      description:purchase.merchant||recurringDefinition422(purchase.recurringItemId)?.description||'카드 고정지출',
      amount:Number(purchase.totalAmount||0),
      target:cardById(purchase.cardId)?.name||'카드',
      order:order++
    });
  });

  return rows.sort((a,b)=>a.date.localeCompare(b.date)||a.order-b.order);
}

function ensureFixedRecurringReminder422(){
  let box=document.getElementById('fixedRecurringReminder422');
  if(box)return box;
  const transfer=document.getElementById('transferReminder365');
  if(!transfer?.parentElement)return null;
  box=document.createElement('section');
  box.id='fixedRecurringReminder422';
  box.className='fixed-recurring-reminder-422';
  box.hidden=true;
  box.setAttribute('aria-label','오늘 고정수입·지출 알림');
  box.setAttribute('aria-live','polite');
  box.innerHTML=`
    <div class="fixed-recurring-reminder-head-422">
      <div class="fixed-recurring-reminder-title-422">
        <span class="fixed-recurring-reminder-icon-422" aria-hidden="true">📌</span>
        <div><b>고정수입·지출 알림</b><span>오늘까지 확인하지 않은 고정항목입니다.</span></div>
      </div>
      <span class="fixed-recurring-reminder-count-422" id="fixedRecurringReminderCount422">0건</span>
    </div>
    <div class="fixed-recurring-reminder-rows-422" id="fixedRecurringReminderRows422"></div>`;
  transfer.parentElement.insertBefore(box,transfer);
  return box;
}

function openFixedRecurringSettlement422(kind,id){
  if(kind==='card'){
    if(typeof openRecurringCardSettleModal294==='function')openRecurringCardSettleModal294(id);
    else if(typeof toggleRecurringCardSettlement==='function')toggleRecurringCardSettlement(id,true);
    return;
  }
  if(typeof openRecurringSettleModal==='function')openRecurringSettleModal(id);
}

function renderFixedRecurringReminder422(){
  const box=ensureFixedRecurringReminder422();
  if(!box)return;
  const rows=dueFixedRecurring422();
  const list=document.getElementById('fixedRecurringReminderRows422');
  const count=document.getElementById('fixedRecurringReminderCount422');
  box.hidden=rows.length===0;
  if(count)count.textContent=`${rows.length}건`;
  if(!list)return;
  list.innerHTML=rows.map(row=>{
    const overdue=row.date<today();
    const typeText=row.type==='income'?'고정수입':'고정지출';
    const actionText=row.type==='income'?'입금 확인':row.kind==='card'?'승인 확인':'납부 확인';
    return `<div class="fixed-recurring-reminder-row-422 ${overdue?'overdue-422':''}">
      <div class="fixed-recurring-main-422">
        <div class="fixed-recurring-name-422">
          <span class="badge ${row.type==='income'?'income':'expense'}">${typeText}</span>
          <strong>${esc(row.description)}</strong>
        </div>
        <div class="fixed-recurring-meta-422">
          <span class="fixed-recurring-date-422 ${overdue?'overdue-422':'today-422'}">${overdue?'미확인 ': '오늘 '}${esc(row.date)}</span>
          <span>${row.kind==='card'?'카드':'통장'} · ${esc(row.target)}</span>
        </div>
        <div class="fixed-recurring-amount-422">${won(row.amount)}</div>
      </div>
      <div class="fixed-recurring-actions-422">
        <button type="button" class="small-btn primary" onclick='openFixedRecurringSettlement422(${JSON.stringify(row.kind)},${JSON.stringify(row.id)})'>${actionText}</button>
        <button type="button" class="small-btn" data-recurring-jump-item27="${esc(row.recurringItemId||'')}" data-recurring-jump-month27="${esc(row.recurringMonth||String(row.date||'').slice(0,7))}">고정내역 보기</button>
      </div>
    </div>`;
  }).join('');
}

function forceVersion422(){
  document.title='가계부 51차';
  document.querySelectorAll('.version-pill').forEach(element=>element.textContent='51차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const paragraph=box.querySelector('p');
    const badge=box.querySelector('.badge');
    if(paragraph)paragraph.innerHTML='<b>가계부 51차</b>가 적용되어 있습니다. 대여금은 통장·받을 돈에는 반영하고 생활비·소비통계에서는 제외하며, All 월 총내역의 중복 거래입력 버튼을 정리했습니다.';
    if(badge)badge.textContent='현재 버전 51차';
  }
}

// 42.1차의 기존 버전 표시 호출도 42.4차 문구를 사용하도록 연결합니다.
forceVersion421=forceVersion422;

if(typeof renderAll==='function'&&!renderAll.__v422){
  const renderAllBefore422=renderAll;
  renderAll=function(){
    const result=renderAllBefore422();
    renderFixedRecurringReminder422();
    forceVersion422();
    return result;
  };
  renderAll.__v422=true;
}

syncAccountHistoryToMainMonth422({render:false});
renderFixedRecurringReminder422();
forceVersion422();
window.addEventListener('load',()=>setTimeout(()=>{
  syncAccountHistoryToMainMonth422({render:false});
  renderFixedRecurringReminder422();
  forceVersion422();
},0));
[900,1900,2800,4200,6500].forEach(delay=>setTimeout(forceVersion422,delay));
const versionTitle422=document.querySelector('title');
if(versionTitle422){
  new MutationObserver(()=>{
    if(false)forceVersion422();
  }).observe(versionTitle422,{childList:true,characterData:true,subtree:true});
}
;

/* ---- [90] v424-date-sort-render-hooks ---- */
let dateSortRenderTimer424=0;
function scheduleDateSortRender424(delay=0){
  clearTimeout(dateSortRenderTimer424);
  dateSortRenderTimer424=setTimeout(()=>{
    try{installVisibleDateSort42()}catch(error){console.error('42.4 날짜 정렬 버튼 표시 오류',error)}
  },Math.max(0,Number(delay)||0));
}
function wrapDateSortRender424(name){
  const original=window[name];
  if(typeof original!=='function'||original.__v424SortHook)return;
  const wrapped=function(...args){
    const result=original.apply(this,args);
    scheduleDateSortRender424(0);
    return result;
  };
  try{Object.defineProperty(wrapped,'__v424SortHook',{value:true})}catch(error){wrapped.__v424SortHook=true}
  window[name]=wrapped;
}
[
  'renderAll','renderPurchases','renderPayments','renderAccounts','renderBudget',
  'renderGlobalSearch','renderAccountHistory364','openAccountHistory364',
  'showPurposeFundDetail42','openInvestmentHistory394','renderInvestments353',
  'showCardMonthlyGroups272','openCardMonthlyBreakdown272','openMonthlyDetail',
  'switchTab','switchBudgetTab'
].forEach(wrapDateSortRender424);
window.addEventListener('load',()=>scheduleDateSortRender424(0));
window.addEventListener('pageshow',()=>scheduleDateSortRender424(0));
scheduleDateSortRender424(0);
;

/* ---- [91] v425-focused-features-script ---- */
// ===== 42.8차: 카드 고정지출 완료알림 · 저축내역 · 목적자금 받을돈 연동 · 정산입금 삭제 =====

// 1) 카드 고정지출 승인완료를 오늘 완료한 고정항목으로 남깁니다.
function completedFixedRecurringToday425(){
  const day=today();
  const month=currentMonth();
  const rows=[];
  let order=0;

  (state.purchases||[]).forEach(purchase=>{
    if(!purchase?.recurringItemId||purchase.recurringMonth!==month)return;
    if(!purchase.recurringSettled)return;
    const processedDate=purchase.recurringSettledProcessedDate425||purchase.recurringSettledDate||'';
    if(processedDate!==day)return;
    rows.push({
      kind:'card',
      id:purchase.id,
      recurringItemId:purchase.recurringItemId,
      recurringMonth:purchase.recurringMonth||month,
      date:purchase.recurringSettledDate||purchase.date||day,
      type:'expense',
      description:purchase.merchant||recurringDefinition422(purchase.recurringItemId)?.description||'카드 고정지출',
      amount:Number(purchase.totalAmount||0),
      target:cardById(purchase.cardId)?.name||'카드',
      order:order++
    });
  });

  (state.cashflows||[]).forEach(flow=>{
    if(!flow?.recurringItemId||flow.recurringSavings||flow.recurringMonth!==month)return;
    if(!flow.settled)return;
    const processedDate=flow.settledProcessedDate425||flow.settledDate||'';
    if(processedDate!==day)return;
    rows.push({
      kind:'account',
      id:flow.id,
      recurringItemId:flow.recurringItemId,
      recurringMonth:flow.recurringMonth||month,
      date:flow.settledDate||flow.date||day,
      type:flow.type,
      description:flow.description||recurringDefinition422(flow.recurringItemId)?.description||'고정항목',
      amount:Number(flow.settledAmount||flow.amount||0),
      target:accountById(flow.settledAccountId||flow.accountId)?.name||'통장',
      order:order++
    });
  });

  return rows.sort((a,b)=>
    String(b.date||'').localeCompare(String(a.date||''))||
    b.order-a.order
  );
}

function fixedRecurringPendingRow425(row){
  const overdue=row.date<today();
  const typeText=row.type==='income'?'고정수입':'고정지출';
  const actionText=row.type==='income'?'입금 확인':row.kind==='card'?'승인 확인':'납부 확인';
  return `<div class="fixed-recurring-reminder-row-422 ${overdue?'overdue-422':''}">
    <div class="fixed-recurring-main-422">
      <div class="fixed-recurring-name-422">
        <span class="badge ${row.type==='income'?'income':'expense'}">${typeText}</span>
        <strong>${esc(row.description)}</strong>
      </div>
      <div class="fixed-recurring-meta-422">
        <span class="fixed-recurring-date-422 ${overdue?'overdue-422':'today-422'}">${overdue?'미확인 ':'오늘 '}${esc(row.date)}</span>
        <span>${row.kind==='card'?'카드':'통장'} · ${esc(row.target)}</span>
      </div>
      <div class="fixed-recurring-amount-422">${won(row.amount)}</div>
    </div>
    <div class="fixed-recurring-actions-422">
      <button type="button" class="small-btn primary" onclick='openFixedRecurringSettlement422(${JSON.stringify(row.kind)},${JSON.stringify(row.id)})'>${actionText}</button>
      <button type="button" class="small-btn" data-recurring-jump-item27="${esc(row.recurringItemId||'')}" data-recurring-jump-month27="${esc(row.recurringMonth||String(row.date||'').slice(0,7))}">고정내역 보기</button>
    </div>
  </div>`;
}

function fixedRecurringCompletedRow425(row){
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
      <button type="button" class="small-btn" data-recurring-jump-item27="${esc(row.recurringItemId||'')}" data-recurring-jump-month27="${esc(row.recurringMonth||String(row.date||'').slice(0,7))}">고정내역 보기</button>
    </div>
  </div>`;
}

renderFixedRecurringReminder422=function(){
  const box=ensureFixedRecurringReminder422();
  if(!box)return;
  const pending=dueFixedRecurring422();
  const completed=completedFixedRecurringToday425();
  const total=pending.length+completed.length;

  box.hidden=total===0;
  if(!total){box.innerHTML='';return}

  const countText=pending.length&&completed.length
    ?`미완료 ${pending.length} · 완료 ${completed.length}`
    :pending.length?`미완료 ${pending.length}`:`완료 ${completed.length}`;

  box.innerHTML=`
    <div class="fixed-recurring-reminder-head-422">
      <div class="fixed-recurring-reminder-title-422">
        <span class="fixed-recurring-reminder-icon-422" aria-hidden="true">📌</span>
        <div><b>고정수입·지출 알림</b><span>${pending.length?'확인할 항목과 오늘 완료한 내역입니다.':'오늘 완료한 내역입니다.'}</span></div>
      </div>
      <span class="fixed-recurring-reminder-count-422">${countText}</span>
    </div>
    <div class="fixed-recurring-groups-425">
      ${pending.length?`<section class="fixed-recurring-group-425">
        <div class="fixed-recurring-group-head-425"><b>미완료 고정항목</b><span>${pending.length}건</span></div>
        <div class="fixed-recurring-reminder-rows-422">${pending.map(fixedRecurringPendingRow425).join('')}</div>
      </section>`:''}
      ${completed.length?`<section class="fixed-recurring-group-425">
        <div class="fixed-recurring-group-head-425"><b>오늘 완료한 고정항목</b><span>${completed.length}건</span></div>
        <div class="fixed-recurring-reminder-rows-422">${completed.map(fixedRecurringCompletedRow425).join('')}</div>
      </section>`:''}
    </div>`;
};

const recurringCardSettleForm425=document.getElementById('recurringCardSettleForm294');
// 47.33: 완료 처리일은 최초 승인 확인 시 메인 submit 로직에서만 기록합니다.
// 금액 수정 저장으로 이미 완료된 항목의 완료 처리일이 오늘로 바뀌지 않게 합니다.

const toggleRecurringCardSettlementBefore425=toggleRecurringCardSettlement;
toggleRecurringCardSettlement=function(id,settled){
  const result=toggleRecurringCardSettlementBefore425(id,settled);
  if(!settled){
    const purchase=(state.purchases||[]).find(item=>item.id===id);
    if(purchase){
      purchase.recurringSettledProcessedDate425='';
      saveState();
    }
  }
  return result;
};

// 2) 고정저축 목록을 누르면 그 저축의 완료 거래만 모아서 보여줍니다.
let activeSavingsHistoryId425='';
function savingsHistoryRows425(recurringId){
  return (state.cashflows||[])
    .filter(flow=>
      flow?.recurringSavings&&
      (
        flow.recurringItemId===recurringId||
        flow.recurringArchiveItemId411===recurringId||
        flow.recurringArchiveItemId425===recurringId
      )
    )
    .sort((a,b)=>
      String(b.date||'').localeCompare(String(a.date||''))||
      String(b.id||'').localeCompare(String(a.id||''))
    );
}

function renderSavingsHistory425(){
  const item=(state.recurringItems||[]).find(row=>row.id===activeSavingsHistoryId425);
  const title=document.getElementById('savingsHistoryTitle425');
  const sub=document.getElementById('savingsHistorySub425');
  const summary=document.getElementById('savingsHistorySummary425');
  const list=document.getElementById('savingsHistoryRows425');
  if(!title||!sub||!summary||!list)return;
  const rows=savingsHistoryRows425(activeSavingsHistoryId425);
  const total=rows.reduce((sum,row)=>sum+Number(row.amount||0),0);
  title.textContent=`${item?.description||'고정저축'} 저축내역`;
  sub.textContent=item?`${accountById(item.accountId)?.name||'출금통장'} → ${accountById(item.targetAccountId)?.name||'입금통장'}`:'해당 고정저축 완료내역';
  summary.innerHTML=`<span class="savings-history-chip-425">완료 ${rows.length}건</span><span class="savings-history-chip-425">누계 ${won(total)}</span>`;
  list.innerHTML=rows.length?rows.map(row=>{
    const source=accountById(row.accountId)?.name||'출금통장';
    const target=accountById(row.targetAccountId)?.name||'입금통장';
    return `<div class="savings-history-row-425">
      <div class="savings-history-top-425"><strong>${esc(row.date||'')}</strong><strong>${won(row.amount)}</strong></div>
      <div class="savings-history-sub-425"><span class="savings-history-route-425">${esc(source)} → ${esc(target)}</span><span>${row.memo?esc(row.memo):'고정저축 이체 완료'}</span></div>
    </div>`;
  }).join(''):'<div class="empty">아직 완료된 저축내역이 없습니다.</div>';
}

function openSavingsHistory425(recurringId){
  activeSavingsHistoryId425=recurringId;
  renderSavingsHistory425();
  openDialog('savingsHistoryModal425');
}

const recurringItemHtmlBefore425=recurringItemHtml;
recurringItemHtml=function(r){
  if(r.type!=='savings')return recurringItemHtmlBefore425(r);
  const cat='저축 · 통장간 이동';
  return `<div class="two-line-row savings-row-clickable-425" role="button" tabindex="0"
    onclick='openSavingsHistory425(${JSON.stringify(r.id)})'
    onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click()}">
    <div class="row-top">
      <span>${esc(r.description)} <span class="badge transfer">고정저축</span></span>
      <span>${won(r.amount)}</span>
    </div>
    <div class="row-sub">
      <span>매월 ${r.day}일 · ${esc(recurringTargetText27(r))} · ${esc(cat)} · ${r.active?'사용 중':'일시정지'} · 내역 보기 ›</span>
      <span class="recurring-row-actions-313">
        <button class="small-btn ${r.active?'primary':''}" onclick='event.stopPropagation();toggleRecurring(${JSON.stringify(r.id)})'>${r.active?'ON':'OFF'}</button>
        <button class="small-btn" onclick='event.stopPropagation();editRecurring(${JSON.stringify(r.id)})'>수정</button>
        <button class="small-btn danger" onclick='event.stopPropagation();deleteRecurring(${JSON.stringify(r.id)})'>삭제</button>
      </span>
    </div>
  </div>`;
};
recurringSavingsHtml=recurringItemHtml;

// 3) 목적자금 자동 받을 돈의 입금처리를 목적자금 실제 수령과 함께 연결합니다.
function purposeDebtReceiptByPayment425(paymentId){
  return (state.purposeFundingReceipts||[]).find(receipt=>
    receipt.autoPurposeDebtReceipt425&&
    receipt.sourceDebtPaymentId425===paymentId
  )||null;
}

function syncPurposeDebtPaymentReceipt425(debt,payment){
  if(!debt?.autoPurposeReceivable||!debt.purposeFundId||!payment)return null;
  if(typeof ensurePurposeReceipts290==='function')ensurePurposeReceipts290();
  let receipt=purposeDebtReceiptByPayment425(payment.id);
  const data={
    id:receipt?.id||uid('pr'),
    fundId:debt.purposeFundId,
    date:payment.date||today(),
    amount:Number(payment.amount||0),
    accountId:'',
    memo:payment.memo||`${debt.title||'목적자금 받을 돈'} 입금 처리`,
    autoPurposeDebtReceipt425:true,
    sourceDebtId425:debt.id,
    sourceDebtPaymentId425:payment.id
  };
  if(receipt)Object.assign(receipt,data);
  else{
    receipt=data;
    state.purposeFundingReceipts=[...(state.purposeFundingReceipts||[]),receipt];
  }
  // 통장 반영은 이미 금전거래 입금내역이 담당하므로 목적자금 수령에서는 통장내역을 추가 생성하지 않습니다.
  state.cashflows=(state.cashflows||[]).filter(flow=>flow.purposeReceiptId!==receipt.id);
  const settlement=(state.cashflows||[]).find(flow=>flow.debtPaymentId===payment.id);
  if(settlement){
    settlement.purposeDebtReceiptId425=receipt.id;
    settlement.autoPurposeDebtSettlement425=true;
  }
  return receipt;
}

function syncAllPaymentsForPurposeDebt425(debt){
  if(!debt?.autoPurposeReceivable)return;
  const validIds=new Set((debt.payments||[]).map(payment=>payment.id));
  (debt.payments||[]).forEach(payment=>syncPurposeDebtPaymentReceipt425(debt,payment));
  const removeIds=(state.purposeFundingReceipts||[])
    .filter(receipt=>receipt.autoPurposeDebtReceipt425&&receipt.sourceDebtId425===debt.id&&!validIds.has(receipt.sourceDebtPaymentId425))
    .map(receipt=>receipt.id);
  if(removeIds.length){
    const removeSet=new Set(removeIds);
    state.purposeFundingReceipts=(state.purposeFundingReceipts||[]).filter(receipt=>!removeSet.has(receipt.id));
    state.cashflows=(state.cashflows||[]).filter(flow=>!removeSet.has(flow.purposeReceiptId));
  }
}

const openDebtPaymentModalBefore425=openDebtPaymentModal;
openDebtPaymentModal=function(id){
  const debt=(state.debts||[]).find(item=>item.id===id);
  const form=document.getElementById('debtPaymentForm');
  if(form){
    form._purposeDebtSnapshot425={
      debtId:id,
      enabled:Boolean(debt?.autoPurposeReceivable&&debt.purposeFundId),
      beforePaymentIds:new Set((debt?.payments||[]).map(payment=>payment.id))
    };
  }
  return openDebtPaymentModalBefore425(id);
};

document.getElementById('debtPaymentForm')?.addEventListener('submit',()=>{
  const form=document.getElementById('debtPaymentForm');
  const snapshot=form?._purposeDebtSnapshot425;
  if(form)delete form._purposeDebtSnapshot425;
  if(!snapshot?.enabled)return;
  const debt=(state.debts||[]).find(item=>item.id===snapshot.debtId);
  if(!debt)return;
  const payment=(debt.payments||[]).find(item=>!snapshot.beforePaymentIds.has(item.id));
  if(!payment)return;
  syncPurposeDebtPaymentReceipt425(debt,payment);
  saveState();
});

// 4) 받을 돈·줄 돈의 통장 정산내역을 삭제하면 연결된 처리기록도 함께 되돌립니다.
const deleteCashflowBefore425=deleteCashflow;
deleteCashflow=function(id){
  const flow=(state.cashflows||[]).find(item=>item.id===id);
  if(!flow?.debtId||!flow.debtPaymentId){
    return deleteCashflowBefore425(id);
  }
  const debt=(state.debts||[]).find(item=>item.id===flow.debtId);
  const payment=debt?.payments?.find(item=>item.id===flow.debtPaymentId);
  if(!debt||!payment)return deleteCashflowBefore425(id);
  const label=debt.type==='receivable'?'입금 처리':'상환 처리';
  if(!confirm(`${label} ${won(payment.amount)} 1건을 삭제할까요?\n\n통장 잔액과 ${debt.type==='receivable'?'받을 돈':'줄 돈'} 처리금액이 함께 원래대로 돌아갑니다.`))return;

  debt.payments=(debt.payments||[]).filter(item=>item.id!==payment.id);
  state.cashflows=(state.cashflows||[]).filter(item=>item.id!==id);

  const linkedReceipts=(state.purposeFundingReceipts||[]).filter(receipt=>
    receipt.sourceDebtPaymentId425===payment.id||
    receipt.id===flow.purposeDebtReceiptId425
  );
  const linkedIds=new Set(linkedReceipts.map(receipt=>receipt.id));
  if(linkedIds.size){
    state.purposeFundingReceipts=(state.purposeFundingReceipts||[]).filter(receipt=>!linkedIds.has(receipt.id));
    state.cashflows=(state.cashflows||[]).filter(item=>!linkedIds.has(item.purposeReceiptId));
  }

  if(debt.autoPurposeReceivable)syncAllPaymentsForPurposeDebt425(debt);
  saveState();
};

function forceVersion425(){
  document.title='가계부 51차';
  document.querySelectorAll('.version-pill').forEach(element=>element.textContent='51차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const paragraph=box.querySelector('p');
    const badge=box.querySelector('.badge');
    if(paragraph)paragraph.innerHTML='<b>가계부 51차</b>가 적용되어 있습니다. 대여금은 통장·받을 돈에는 반영하고 생활비·소비통계에서는 제외하며, All 월 총내역의 중복 거래입력 버튼을 정리했습니다.';
    if(badge)badge.textContent='현재 버전 51차';
  }
}
forceVersion422=forceVersion425;
forceVersion421=forceVersion425;
forceVersion42=forceVersion425;

try{renderRecurring();}catch(error){console.error('42.6 고정저축 목록 갱신 오류',error)}
try{renderFixedRecurringReminder422();}catch(error){console.error('42.6 고정알림 갱신 오류',error)}
forceVersion425();
window.addEventListener('load',()=>setTimeout(()=>{
  try{renderRecurring();}catch(error){console.error('42.6 고정저축 목록 로드 오류',error)}
  try{renderFixedRecurringReminder422();}catch(error){console.error('42.6 고정알림 로드 오류',error)}
  forceVersion425();
},0));
[700,1600,3200].forEach(delay=>setTimeout(forceVersion425,delay));


/* ===== 42.8차: 지난달 목적자금 받을 돈 입금 월 연결 수정 =====
   - 통장 입금일은 실제 날짜로 유지합니다.
   - 목적자금 수령 실적은 자동 받을 돈이 발생한 목적자금 월에 귀속합니다.
   - 반복 입금 시 커졌던 자동 받을 돈의 originalAmount를 현재 실제 총액으로 정상화합니다.
*/
function purposeReceiptAttributedMonth426(receipt){
  return receipt?.purposeMonth425||(receipt?.date||'').slice(0,7);
}

const purposeReceiptRowsBefore426=purposeReceiptRows290;
purposeReceiptRows290=function(fundId,month=''){
  ensurePurposeReceipts290();
  return (state.purposeFundingReceipts||[])
    .filter(receipt=>receipt.fundId===fundId&&(!month||purposeReceiptAttributedMonth426(receipt)===month))
    .sort((a,b)=>
      String(a.date||'').localeCompare(String(b.date||''))||
      String(a.id||'').localeCompare(String(b.id||''))
    );
};

const syncPurposeDebtPaymentReceiptBefore426=syncPurposeDebtPaymentReceipt425;
syncPurposeDebtPaymentReceipt425=function(debt,payment){
  const receipt=syncPurposeDebtPaymentReceiptBefore426(debt,payment);
  if(receipt&&debt?.autoPurposeReceivable){
    receipt.purposeMonth425=debt.purposeMonth||(debt.date||payment?.date||today()).slice(0,7);
    receipt.actualReceivedDate425=payment?.date||receipt.date||today();
    // 화면과 통장 거래일은 실제 입금일을 그대로 사용합니다.
    receipt.date=payment?.date||receipt.date||today();
  }
  return receipt;
};

const syncPurposeReceivableBefore426=syncPurposeReceivable290;
syncPurposeReceivable290=function(fundId,month){
  // 47.11: '처음 금액'은 최초 생성 당시 금액입니다. 목적자금 자동계산이 다시 돌아도 덮어쓰지 않습니다.
  const beforeDebt=purposeAutoDebt290(fundId,month);
  const firstAmount=beforeDebt&&Number.isFinite(Number(beforeDebt.originalAmount))
    ?Number(beforeDebt.originalAmount)
    :(beforeDebt?Number(beforeDebt.amount||0):null);
  syncPurposeReceivableBefore426(fundId,month);
  const debt=purposeAutoDebt290(fundId,month);
  if(debt?.autoPurposeReceivable){
    if(firstAmount!==null&&Number.isFinite(firstAmount))debt.originalAmount=firstAmount;
    else if(!Number.isFinite(Number(debt.originalAmount)))debt.originalAmount=Number(debt.amount||0);

    // '남은 금액 내 생활비 부담'으로 종료한 금액은 목적자금 부족분에서 다시 받을 돈으로 만들지 않습니다.
    const writeoff=Math.max(0,Number(debt.budgetWriteoffAmount478||0));
    if(writeoff>0){
      const processed=(debt.payments||[]).reduce((sum,row)=>sum+Number(row.amount||0),0)+Number(debt.waivedAmount||0);
      const rawNeed=Math.max(0,Number(purposeReceivableNeed290(purposeFundById(fundId),month)||0));
      debt.amount=processed+Math.max(0,rawNeed-writeoff);
    }
  }
};
syncAllPurposeReceivables282=function(){syncAllPurposeReceivables290()};

function repairPurposeDebtLinks426(){
  const before=JSON.stringify({
    receipts:(state.purposeFundingReceipts||[]).filter(receipt=>receipt.autoPurposeDebtReceipt425),
    debts:(state.debts||[]).filter(debt=>debt.autoPurposeReceivable).map(debt=>({
      id:debt.id,amount:debt.amount,originalAmount:debt.originalAmount,
      payments:debt.payments,waivedAmount:debt.waivedAmount
    }))
  });

  (state.purposeFundingReceipts||[]).forEach(receipt=>{
    if(!receipt.autoPurposeDebtReceipt425)return;
    const debt=(state.debts||[]).find(item=>item.id===receipt.sourceDebtId425);
    if(!debt?.autoPurposeReceivable)return;
    receipt.purposeMonth425=debt.purposeMonth||(debt.date||receipt.date||today()).slice(0,7);
    receipt.actualReceivedDate425=receipt.actualReceivedDate425||receipt.date||today();
  });

  // 42.5차에서 입금은 기록됐지만 목적자금 수령 연결이 빠진 건도 함께 복구합니다.
  (state.debts||[]).filter(debt=>debt.autoPurposeReceivable).forEach(debt=>{
    (debt.payments||[]).forEach(payment=>{
      const linked=purposeDebtReceiptByPayment425(payment.id);
      const settlement=(state.cashflows||[]).find(flow=>flow.debtId===debt.id&&flow.debtPaymentId===payment.id);
      if(!linked&&settlement)syncPurposeDebtPaymentReceipt425(debt,payment);
    });
  });

  syncAllPurposeReceivables290();

  const after=JSON.stringify({
    receipts:(state.purposeFundingReceipts||[]).filter(receipt=>receipt.autoPurposeDebtReceipt425),
    debts:(state.debts||[]).filter(debt=>debt.autoPurposeReceivable).map(debt=>({
      id:debt.id,amount:debt.amount,originalAmount:debt.originalAmount,
      payments:debt.payments,waivedAmount:debt.waivedAmount
    }))
  });
  return before!==after;
}

function forceVersion426(){
  document.title='가계부 51차';
  document.querySelectorAll('.version-pill').forEach(element=>element.textContent='51차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const paragraph=box.querySelector('p');
    const badge=box.querySelector('.badge');
    if(paragraph)paragraph.innerHTML='<b>가계부 51차</b>가 적용되어 있습니다. 대여금은 통장·받을 돈에는 반영하고 생활비·소비통계에서는 제외하며, All 월 총내역의 중복 거래입력 버튼을 정리했습니다.';
    if(badge)badge.textContent='현재 버전 51차';
  }
}
forceVersion425=forceVersion426;
forceVersion422=forceVersion426;
forceVersion421=forceVersion426;
forceVersion42=forceVersion426;

try{
  if(repairPurposeDebtLinks426())saveState();
  else{
    try{renderAll()}catch(error){console.error('42.6 화면 갱신 오류',error)}
  }
}catch(error){console.error('42.6 목적자금 받을 돈 연결 복구 오류',error)}
forceVersion426();
[800,1700,3300,5000].forEach(delay=>setTimeout(forceVersion426,delay));

;

/* ---- [92] v427-all-filter-reset-script ---- */
// ===== 42.8차: All 필터 초기화 — 월 유지, All 일 선택 해제 =====
function resetAllFilters427(){
  // 상단 월과 All 조회월/종료월 값은 유지합니다.
  const preservedDates427={
    mainMonth:document.getElementById('mainMonth')?.value||'',
    startMonth:document.getElementById('purchaseMonthFilter')?.value||'',
    endMonth:document.getElementById('purchasePurposeEndMonth350')?.value||''
  };

  // 현재 사용 중인 All 다중필터 초기화.
  if(typeof multiSet415==='function'&&Array.isArray(MULTI_KEYS_415)){
    MULTI_KEYS_415.forEach(key=>{
      const selected=multiSet415(key);
      selected.clear();
      if(key==='types')ALL_TYPES_360.forEach(value=>selected.add(value));
    });
  }

  // 구버전 필터 상태도 함께 비워 두어 숨은 조건이 남지 않게 합니다.
  if(typeof allFixedFilterState360==='object'&&allFixedFilterState360){
    allFixedFilterState360.types=new Set(ALL_TYPES_360);
    ['paymentKind','cardId','accountId','majorId','subId','purposeFund','receiptStatus']
      .forEach(key=>{allFixedFilterState360[key]=''});
  }

  const legacyIds427=[
    'purchaseFlowTypeFilter310','purchaseSourceFilter275','purchaseCardFilter',
    'purchaseAccountFilter312','purchaseMajorFilter','purchaseSubFilter',
    'purchasePurposeFundFilter350','purchasePurposeReceiptFilter350'
  ];
  legacyIds427.forEach(id=>{
    const element=document.getElementById(id);
    if(element)element.value='';
  });

  const search=document.getElementById('purchaseSearch');
  if(search)search.value='';

  if(typeof resetColumnFilters360==='function')resetColumnFilters360();
  else if(typeof allColumnFilters355==='object'&&allColumnFilters355){
    Object.keys(allColumnFilters355).forEach(key=>{allColumnFilters355[key]=''});
  }

  if(typeof closeFixedFilterMenu360==='function')closeFixedFilterMenu360();
  if(typeof closeAllColumnFilter355==='function')closeAllColumnFilter355();

  // 혹시 다른 초기화 코드가 날짜를 건드리더라도 원래 선택값을 복원합니다.
  const mainMonth=document.getElementById('mainMonth');
  const startMonth=document.getElementById('purchaseMonthFilter');
  const endMonth=document.getElementById('purchasePurposeEndMonth350');
  if(mainMonth&&preservedDates427.mainMonth)mainMonth.value=preservedDates427.mainMonth;
  if(startMonth)startMonth.value=preservedDates427.startMonth;
  if(endMonth)endMonth.value=preservedDates427.endMonth;

  // 월은 유지하되 All 필터에서 선택한 '일'은 필터 조건이므로 해제합니다.
  // 상단 mainMonth의 월/일 선택 상태는 건드리지 않습니다.
  if(typeof monthDayState361==='object'&&monthDayState361){
    monthDayState361.purchaseMonthFilter={
      month:preservedDates427.startMonth||'',
      day:0
    };
    monthDayState361.purchasePurposeEndMonth350={
      month:preservedDates427.endMonth||'',
      day:0
    };
    if(typeof saveMonthDayState361==='function')saveMonthDayState361();
    if(typeof updateMonthDayButton361==='function'){
      updateMonthDayButton361('purchaseMonthFilter');
      updateMonthDayButton361('purchasePurposeEndMonth350');
    }
  }

  if(typeof updateBudgetSourceFilterUI412==='function')updateBudgetSourceFilterUI412();
  if(typeof updateFixedFilterButtons360==='function')updateFixedFilterButtons360();
  if(typeof renderPurchases==='function')renderPurchases();
  if(typeof renderPurchaseCalendar==='function')renderPurchaseCalendar();
}
;

/* ---- [93] v429-month-day-today-script ---- */
// ===== 42.9차: 일 선택 메뉴에서 오늘 날짜 바로 선택 =====
function selectTodayMonthDay429(){
  const inputId=activeMonthDayInput361;
  const input=document.getElementById(inputId);
  if(!input)return;

  const todayDate=today();
  const todayMonth=todayDate.slice(0,7);
  const todayDay=Number(todayDate.slice(8,10));

  // 월까지 오늘과 다르면 오늘의 월로 이동합니다. 기존 change 연동은 그대로 실행합니다.
  if(input.value!==todayMonth){
    input.value=todayMonth;
    input.dispatchEvent(new Event('change',{bubbles:true}));
  }

  // change 이벤트에서 일 선택이 초기화된 뒤 오늘의 일을 최종 선택합니다.
  setMonthDay361(inputId,todayDay);
  closeMonthDayMenu361();
  refreshMonthDayView361(inputId);
}

document.addEventListener('click',event=>{
  const todayButton=event.target.closest('[data-month-day-today429]');
  if(!todayButton)return;
  event.preventDefault();
  event.stopPropagation();
  selectTodayMonthDay429();
},true);
;

/* ---- [94] v430-fixed-recurring-collapse-script ---- */
// ===== 43.0차: 고정수입·지출 알림의 미완료/오늘 완료 그룹 접기·펴기 =====
const fixedRecurringGroupCollapsed430={pending:true,completed:true};

function toggleFixedRecurringGroup430(group){
  if(group!=='pending'&&group!=='completed')return;
  fixedRecurringGroupCollapsed430[group]=!fixedRecurringGroupCollapsed430[group];
  renderFixedRecurringReminder422();
}

renderFixedRecurringReminder422=function(){
  const box=ensureFixedRecurringReminder422();
  if(!box)return;
  const pending=dueFixedRecurring422();
  const completed=completedFixedRecurringToday425();
  const total=pending.length+completed.length;

  box.hidden=total===0;
  if(!total){box.innerHTML='';return}

  const countText=pending.length&&completed.length
    ?`미완료 ${pending.length} · 완료 ${completed.length}`
    :pending.length?`미완료 ${pending.length}`:`완료 ${completed.length}`;

  const group430=(key,title,rows,rowRenderer)=>{
    if(!rows.length)return '';
    const collapsed=Boolean(fixedRecurringGroupCollapsed430[key]);
    return `<section class="fixed-recurring-group-425">
      <button type="button" class="fixed-recurring-group-toggle-430" aria-expanded="${collapsed?'false':'true'}" onclick="toggleFixedRecurringGroup430('${key}')">
        <span class="fixed-recurring-group-head-425"><b>${title}</b><span>${rows.length}건</span></span>
        <span class="fixed-recurring-group-arrow-430" aria-hidden="true">${collapsed?'+':'−'}</span>
      </button>
      <div class="fixed-recurring-group-body-430" ${collapsed?'hidden':''}>
        <div class="fixed-recurring-reminder-rows-422">${rows.map(rowRenderer).join('')}</div>
      </div>
    </section>`;
  };

  box.innerHTML=`
    <div class="fixed-recurring-reminder-head-422">
      <div class="fixed-recurring-reminder-title-422">
        <span class="fixed-recurring-reminder-icon-422" aria-hidden="true">📌</span>
        <div><b>고정수입·지출 알림</b><span>${pending.length?'확인할 항목과 오늘 완료한 내역입니다.':'오늘 완료한 내역입니다.'}</span></div>
      </div>
      <span class="fixed-recurring-reminder-count-422">${countText}</span>
    </div>
    <div class="fixed-recurring-groups-425">
      ${group430('pending','미완료 고정항목',pending,fixedRecurringPendingRow425)}
      ${group430('completed','오늘 완료한 고정항목',completed,fixedRecurringCompletedRow425)}
    </div>`;
};

function forceVersion430(){
  document.title='가계부 51차';
  document.querySelectorAll('.version-pill').forEach(element=>element.textContent='51차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const paragraph=box.querySelector('p');
    const badge=box.querySelector('.badge');
    if(paragraph)paragraph.innerHTML='<b>가계부 51차</b>가 적용되어 있습니다. 대여금은 통장·받을 돈에는 반영하고 생활비·소비통계에서는 제외하며, All 월 총내역의 중복 거래입력 버튼을 정리했습니다.';
    if(badge)badge.textContent='현재 버전 51차';
  }
}
forceVersion426=forceVersion430;
forceVersion425=forceVersion430;
forceVersion422=forceVersion430;
forceVersion421=forceVersion430;
forceVersion42=forceVersion430;

try{renderFixedRecurringReminder422();}catch(error){console.error('43.0 고정알림 접기/펴기 초기화 오류',error)}
forceVersion430();
window.addEventListener('load',()=>setTimeout(()=>{
  try{renderFixedRecurringReminder422();}catch(error){console.error('43.0 고정알림 접기/펴기 로드 오류',error)}
  forceVersion430();
},0));
[800,1800,3600,5600,7600].forEach(delay=>setTimeout(forceVersion430,delay));
;

/* ---- [95] v431-card-statement-check-script ---- */
// ===== 43.1차: 카드사 명세서 대조 확인완료 =====
function normalizeCardStatementChecks431(source){
  if(!source||typeof source!=='object'||Array.isArray(source))return {};
  const result={};
  Object.entries(source).forEach(([key,value])=>{
    if(!key||!value||typeof value!=='object'||Array.isArray(value))return;
    result[key]={
      confirmed:true,
      confirmedAt:String(value.confirmedAt||''),
      amount:Number(value.amount||0)
    };
  });
  return result;
}

const normalizeStateBefore431=normalizeState;
normalizeState=function(raw){
  const normalized=normalizeStateBefore431(raw);
  normalized.cardStatementChecks431=normalizeCardStatementChecks431(raw?.cardStatementChecks431);
  return normalized;
};

// state는 이 스크립트보다 먼저 로드되므로 기존 43.1 저장자료가 있으면 원본 로컬 자료에서 확인표시만 복원합니다.
try{
  const raw431=JSON.parse(localStorage.getItem(STORE_KEY)||'null');
  state.cardStatementChecks431=normalizeCardStatementChecks431(raw431?.cardStatementChecks431);
}catch(error){
  state.cardStatementChecks431={};
}
if(!state.cardStatementChecks431||typeof state.cardStatementChecks431!=='object')state.cardStatementChecks431={};

function cardStatementKey431(cardId,month){return `${cardId}|${month}`}
function cardStatementCheck431(cardId,month){
  return state.cardStatementChecks431?.[cardStatementKey431(cardId,month)]||null;
}
function cardStatementCheckStatus431(cardId,month,total){
  const check=cardStatementCheck431(cardId,month);
  if(!check)return 'none';
  return Number(check.amount||0)===Number(total||0)?'done':'stale';
}
function toggleCardStatementCheck431(cardId,month,total){
  if(!state.cardStatementChecks431||typeof state.cardStatementChecks431!=='object')state.cardStatementChecks431={};
  const key=cardStatementKey431(cardId,month);
  const current=state.cardStatementChecks431[key];
  if(current&&Number(current.amount||0)===Number(total||0)){
    if(!confirm(`${month} 카드사 명세서 확인완료 표시를 취소할까요?`))return;
    delete state.cardStatementChecks431[key];
  }else{
    state.cardStatementChecks431[key]={confirmed:true,confirmedAt:today(),amount:Number(total||0)};
  }
  saveState();
}

paymentMonthHtml340=function(card,monthData){
  const key=`${card.id}|${monthData.month}`;
  const open=Boolean(paymentMonthOpenState340[key]);
  const paidAmount=monthData.total-monthData.unpaid;
  const range=cycleRange(card,monthData.month);
  const statementStatus=cardStatementCheckStatus431(card.id,monthData.month,monthData.total);

  let actions='';
  if(monthData.unpaid>0){
    actions+=`
      <button type="button" class="small-btn primary"
        onclick='openPayModal(${JSON.stringify(card.id)},${JSON.stringify(monthData.month)})'>
        ${paidAmount>0?'남은 금액 납부':'납부 완료'}
      </button>`;
  }
  if(paidAmount>0){
    actions+=`
      <button type="button" class="small-btn"
        onclick='markGroupUnpaid(${JSON.stringify(card.id)},${JSON.stringify(monthData.month)})'>
        예정으로 되돌리기
      </button>`;
  }

  if(statementStatus==='done'){
    actions+=`
      <button type="button" class="small-btn"
        onclick='toggleCardStatementCheck431(${JSON.stringify(card.id)},${JSON.stringify(monthData.month)},${Number(monthData.total||0)})'>
        ✓ 명세서 확인완료
      </button>
      <span class="statement-check-note-431 done-431">카드사 명세서와 금액 확인 완료</span>`;
  }else if(statementStatus==='stale'){
    actions+=`
      <button type="button" class="small-btn primary"
        onclick='toggleCardStatementCheck431(${JSON.stringify(card.id)},${JSON.stringify(monthData.month)},${Number(monthData.total||0)})'>
        명세서 다시 확인
      </button>
      <span class="statement-check-note-431 stale-431">확인 후 카드값이 변경됨</span>`;
  }else{
    actions+=`
      <button type="button" class="small-btn"
        onclick='toggleCardStatementCheck431(${JSON.stringify(card.id)},${JSON.stringify(monthData.month)},${Number(monthData.total||0)})'>
        명세서 확인완료
      </button>`;
  }

  const statementText=statementStatus==='done'
    ?' · 명세서 확인완료'
    :statementStatus==='stale'
      ?' · 명세서 재확인 필요'
      :'';

  return `
    <div class="payment-month-block-340${open?' open-340':''}"
      data-payment-month340="${esc(key)}">
      <div class="payment-month-head-340">
        <button type="button" class="payment-month-name-340"
          onclick='togglePaymentMonthRange340(${JSON.stringify(card.id)},${JSON.stringify(monthData.month)})'
          aria-expanded="${open}">
          ${monthData.month} 결제 ${open?'−':'+'}
        </button>
        <span class="payment-month-amount-340">${won(monthData.total)}</span>
        <span class="payment-month-status-340">${paymentStatusText340(monthData.rows)}${statementText}</span>
      </div>
      <div class="payment-month-detail-340">
        <div class="payment-purchase-meta-340">
          사용기간 ${range.start} ~ ${range.end} · ${monthData.rows.length}건
        </div>
        <div class="payment-month-actions-340">${actions}</div>
        ${paymentPurchaseLines340(monthData.rows)}
      </div>
    </div>`;
};

function forceVersion431(){
  document.title='가계부 51차';
  document.querySelectorAll('.version-pill').forEach(element=>element.textContent='51차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const paragraph=box.querySelector('p');
    const badge=box.querySelector('.badge');
    if(paragraph)paragraph.innerHTML='<b>가계부 51차</b>가 적용되어 있습니다. 대여금은 통장·받을 돈에는 반영하고 생활비·소비통계에서는 제외하며, All 월 총내역의 중복 거래입력 버튼을 정리했습니다.';
    if(badge)badge.textContent='현재 버전 51차';
  }
}
forceVersion430=forceVersion431;
forceVersion426=forceVersion431;
forceVersion425=forceVersion431;
forceVersion422=forceVersion431;
forceVersion421=forceVersion431;
forceVersion42=forceVersion431;

try{renderPayments();}catch(error){console.error('43.1 카드 명세서 확인 화면 초기화 오류',error)}
forceVersion431();
window.addEventListener('load',()=>setTimeout(()=>{
  try{renderPayments();}catch(error){console.error('43.1 카드 명세서 확인 화면 로드 오류',error)}
  forceVersion431();
},0));
[900,1900,3400,5100,6800,8200].forEach(delay=>setTimeout(forceVersion431,delay));
;

/* ---- [96] v432-payment-header-and-fixed-count-script ---- */
// ===== 43.2차: 카드값 상단 명세서 상태 표시 · 납부 미확인 문구 명확화 · 고정알림 건수표시 통일 =====
function cardStatementRangeStatus432(card,months){
  const statuses=(months||[]).map(monthData=>
    cardStatementCheckStatus431(card.id,monthData.month,monthData.total)
  );
  if(!statuses.length)return 'none';
  if(statuses.some(status=>status==='stale'))return 'stale';
  if(statuses.every(status=>status==='done'))return 'done';
  if(statuses.some(status=>status==='done'))return 'partial';
  return 'none';
}
function cardStatementRangeText432(status){
  if(status==='done')return '<span class="statement-card-text-432 done-432">명세서 확인완료</span>';
  if(status==='stale')return '<span class="statement-card-text-432 stale-432">명세서 재확인 필요</span>';
  if(status==='partial')return '<span class="statement-card-text-432 partial-432">명세서 일부 확인</span>';
  return '';
}

paymentStatusText340=function(rows){
  const total=(rows||[]).reduce((sum,row)=>sum+Number(row.amount||0),0);
  const unpaid=(rows||[]).filter(row=>!row.paid).reduce((sum,row)=>sum+Number(row.amount||0),0);
  if(!rows?.length)return '내역 없음';
  if(unpaid===0)return '납부 완료';
  if(unpaid===total)return `납부 미확인 ${won(unpaid)}`;
  return `일부 납부 미확인 ${won(unpaid)}`;
};

paymentRangeSummaryHtml340=function(range,groups){
  const total=(groups||[]).reduce((sum,group)=>sum+Number(group.total||0),0);
  const unpaid=(groups||[]).reduce((sum,group)=>sum+Number(group.unpaid||0),0);
  const monthCount=range.months.length;
  return `
    <div class="payment-range-summary-item-340">
      <span>조회 기간</span><b>${range.start} ~ ${range.end}</b>
    </div>
    <div class="payment-range-summary-item-340">
      <span>기간 합계</span><b>${won(total)}</b>
    </div>
    <div class="payment-range-summary-item-340">
      <span>납부 미확인 금액</span><b>${won(unpaid)}</b>
    </div>
    <div class="payment-range-summary-item-340">
      <span>조회 결과</span><b>${groups.length}개 카드 · ${monthCount}개월</b>
    </div>`;
};

renderPayments=function(){
  const range=normalizedPaymentRange340();
  const summary=document.getElementById('paymentRangeSummary340');
  const list=document.getElementById('paymentGroups');
  if(!range||!summary||!list)return;

  const schedules=allSchedules().filter(
    row=>row.billingMonth>=range.start&&row.billingMonth<=range.end
  );

  const groups=(state.cards||[]).map(card=>{
    const months=range.months.map(month=>{
      const rows=schedules.filter(row=>row.card?.id===card.id&&row.billingMonth===month);
      return {
        month,rows,
        total:rows.reduce((sum,row)=>sum+Number(row.amount||0),0),
        unpaid:rows.filter(row=>!row.paid).reduce((sum,row)=>sum+Number(row.amount||0),0)
      };
    }).filter(item=>item.rows.length);
    return {
      card,months,
      total:months.reduce((sum,item)=>sum+item.total,0),
      unpaid:months.reduce((sum,item)=>sum+item.unpaid,0)
    };
  }).filter(group=>group.months.length);

  summary.innerHTML=paymentRangeSummaryHtml340(range,groups);

  list.innerHTML=groups.length?groups.map(group=>{
    const open=Boolean(paymentCardOpenState340[group.card.id]);
    const paid=group.total-group.unpaid;
    const paymentStatus=group.unpaid===0
      ?'기간 내 모두 납부 완료'
      :paid>0
        ?`납부 ${won(paid)} · 납부 미확인 ${won(group.unpaid)}`
        :`납부 미확인 ${won(group.unpaid)}`;
    const statementStatus=cardStatementRangeStatus432(group.card,group.months);
    const statementText=cardStatementRangeText432(statementStatus);
    const account=accountById(group.card.accountId)?.name||'통장 미지정';
    return `
      <div class="payment-card-range-340${open?' open-340':''}"
        data-payment-card340="${esc(group.card.id)}">
        <div class="payment-card-head-340">
          <button type="button" class="payment-card-name-340"
            onclick='togglePaymentCardRange340(${JSON.stringify(group.card.id)})'>
            <span class="color-dot" style="background:${safeColor(group.card.color,'#6b7280')}"></span>
            ${esc(group.card.name)}
          </button>
          <span class="payment-card-total-340">${won(group.total)}</span>
          <span class="payment-card-meta-340">
            ${range.start} ~ ${range.end} · ${group.months.length}개월 ·
            ${esc(paymentStatus)}${statementText?` · ${statementText}`:''} · ${esc(account)}
          </span>
          <button type="button" class="payment-card-toggle-340"
            onclick='togglePaymentCardRange340(${JSON.stringify(group.card.id)})'
            aria-expanded="${open}"
            aria-label="${esc(group.card.name)} 월별 금액 ${open?'접기':'펼치기'}">
            ${open?'−':'+'}
          </button>
        </div>
        <div class="payment-card-months-340">
          ${group.months.map(monthData=>paymentMonthHtml340(group.card,monthData)).join('')}
        </div>
      </div>`;
  }).join(''):'<div class="empty">선택한 기간에 결제예정인 카드값이 없습니다.</div>';
};

renderFixedRecurringReminder422=function(){
  const box=ensureFixedRecurringReminder422();
  if(!box)return;
  const pending=dueFixedRecurring422();
  const completed=completedFixedRecurringToday425();
  const total=pending.length+completed.length;
  box.hidden=total===0;
  if(!total){box.innerHTML='';return}

  const countText=pending.length&&completed.length
    ?`미완료 ${pending.length} · 완료 ${completed.length}`
    :pending.length?`미완료 ${pending.length}`:`완료 ${completed.length}`;

  const group432=(key,title,rows,rowRenderer)=>{
    if(!rows.length)return '';
    const collapsed=Boolean(fixedRecurringGroupCollapsed430[key]);
    const countClass=key==='completed'?' completed-432':'';
    return `<section class="fixed-recurring-group-425">
      <button type="button" class="fixed-recurring-group-toggle-430" aria-expanded="${collapsed?'false':'true'}" onclick="toggleFixedRecurringGroup430('${key}')">
        <span class="fixed-recurring-group-head-425"><b>${title}</b><span class="fixed-recurring-group-count-432${countClass}">${rows.length}건</span></span>
        <span class="fixed-recurring-group-arrow-430" aria-hidden="true">${collapsed?'+':'−'}</span>
      </button>
      <div class="fixed-recurring-group-body-430" ${collapsed?'hidden':''}>
        <div class="fixed-recurring-reminder-rows-422">${rows.map(rowRenderer).join('')}</div>
      </div>
    </section>`;
  };

  box.innerHTML=`
    <div class="fixed-recurring-reminder-head-422">
      <div class="fixed-recurring-reminder-title-422">
        <span class="fixed-recurring-reminder-icon-422" aria-hidden="true">📌</span>
        <div><b>고정수입·지출 알림</b><span>${pending.length?'확인할 항목과 오늘 완료한 내역입니다.':'오늘 완료한 내역입니다.'}</span></div>
      </div>
      <span class="fixed-recurring-reminder-count-422">${countText}</span>
    </div>
    <div class="fixed-recurring-groups-425">
      ${group432('pending','미완료 고정항목',pending,fixedRecurringPendingRow425)}
      ${group432('completed','오늘 완료한 고정항목',completed,fixedRecurringCompletedRow425)}
    </div>`;
};

function forceVersion433(){
  document.title='가계부 51차';
  document.querySelectorAll('.version-pill').forEach(element=>element.textContent='51차');
  const box=[...document.querySelectorAll('#settings .settings-box')].find(item=>item.querySelector('h3')?.textContent.trim()==='현재 앱 버전');
  if(box){
    const paragraph=box.querySelector('p');
    const badge=box.querySelector('.badge');
    if(paragraph)paragraph.innerHTML='<b>가계부 51차</b>가 적용되어 있습니다. 대여금은 통장·받을 돈에는 반영하고 생활비·소비통계에서는 제외하며, All 월 총내역의 중복 거래입력 버튼을 정리했습니다.';
    if(badge)badge.textContent='현재 버전 51차';
  }
}
forceVersion431=forceVersion433;
forceVersion430=forceVersion433;
forceVersion426=forceVersion433;
forceVersion425=forceVersion433;
forceVersion422=forceVersion433;
forceVersion421=forceVersion433;
forceVersion42=forceVersion433;

try{renderPayments();renderFixedRecurringReminder422();}catch(error){console.error('43.2 화면 초기화 오류',error)}
forceVersion433();
window.addEventListener('load',()=>setTimeout(()=>{
  try{renderPayments();renderFixedRecurringReminder422();}catch(error){console.error('43.2 화면 로드 오류',error)}
  forceVersion433();
},0));
[900,1900,3400,5100,6800,8200].forEach(delay=>setTimeout(forceVersion433,delay));
;

/* ---- [97] v434-savings-total-transfer-route-script ---- */
// ===== 44.4차: 대출·저축 탭 누적 저축액 표시 + 이체예정 상대 통장 표시 =====

function savingsAccumulatedTotal434(recurringId){
  if(typeof savingsHistoryRows425==='function'){
    return savingsHistoryRows425(recurringId)
      .reduce((sum,row)=>sum+Number(row.amount||0),0);
  }
  return (state.cashflows||[])
    .filter(flow=>flow?.recurringSavings&&flow.recurringItemId===recurringId)
    .reduce((sum,row)=>sum+Number(row.amount||0),0);
}

function fixedSavingsPortfolioRow434(item){
  const total=savingsAccumulatedTotal434(item.id);
  const source=accountById(item.accountId)?.name||'출금통장';
  const target=accountById(item.targetAccountId)?.name||'입금통장';
  return `<div class="two-line-row savings-row-clickable-425" role="button" tabindex="0"
    onclick='openSavingsHistory425(${JSON.stringify(item.id)})'
    onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click()}">
    <div class="row-top">
      <span>${esc(item.description)} <span class="badge transfer">고정저축</span></span>
      <span>${won(total)}</span>
    </div>
    <div class="row-sub">
      <span>매월 ${item.day}일 · ${esc(source)} → ${esc(target)} · 지금까지 완료한 저축 누계 · 내역 보기 ›</span>
      <span class="recurring-row-actions-313">
        <button class="small-btn ${item.active?'primary':''}" onclick='event.stopPropagation();toggleRecurring(${JSON.stringify(item.id)})'>${item.active?'ON':'OFF'}</button>
        <button class="small-btn" onclick='event.stopPropagation();editRecurring(${JSON.stringify(item.id)})'>수정</button>
        <button class="small-btn danger" onclick='event.stopPropagation();deleteRecurring(${JSON.stringify(item.id)})'>삭제</button>
      </span>
    </div>
  </div>`;
}

function renderFixedSavingsPortfolio434(){
  const element=document.getElementById('fixedSavingsList');
  if(!element)return;
  const savings=(state.recurringItems||[])
    .filter(item=>item.type==='savings')
    .sort((a,b)=>Number(a.day||0)-Number(b.day||0));
  element.innerHTML=savings.length
    ?savings.map(fixedSavingsPortfolioRow434).join('')
    :'<div class="empty">등록된 고정저축이 없습니다.</div>';
}

const renderRecurringBefore434=renderRecurring;
renderRecurring=function(){
  const result=renderRecurringBefore434.apply(this,arguments);
  renderFixedSavingsPortfolio434();
  return result;
};

const renderLoansBefore434=renderLoans;
renderLoans=function(){
  const result=renderLoansBefore434.apply(this,arguments);
  renderFixedSavingsPortfolio434();
  return result;
};

function pendingTransferRoute434(row){
  if(row?.flowId){
    const flow=(state.cashflows||[]).find(item=>item.id===row.flowId);
    if(flow?.type==='transfer'&&flow.accountId&&flow.targetAccountId){
      const source=accountById(flow.accountId)?.name||'출금통장';
      const target=accountById(flow.targetAccountId)?.name||'입금통장';
      return `${source} → ${target}`;
    }
  }
  if(row?.recurringId&&(row.type==='savingsOut'||row.type==='savingsIn')){
    const item=(state.recurringItems||[]).find(entry=>entry.id===row.recurringId);
    if(item?.accountId&&item?.targetAccountId){
      const source=accountById(item.accountId)?.name||'출금통장';
      const target=accountById(item.targetAccountId)?.name||'입금통장';
      return `${source} → ${target}`;
    }
  }
  return '';
}

const pendingRowHtmlBefore434=pendingRowHtml280;
pendingRowHtml280=function(row,accountId,month){
  const route=pendingTransferRoute434(row);
  if(!route)return pendingRowHtmlBefore434(row,accountId,month);

  if(row.kind==='topup'){
    return `<div class="two-line-row pending-topup-280">
      <div class="row-top">
        <span><span class="badge transfer">보충 이체</span> ${esc(row.title)}</span>
        <span class="${row.amount<0?'negative':'positive'}">${signedWon279(row.amount)}</span>
      </div>
      <div class="row-sub">
        <span>${esc(row.date)} · ${esc(row.label)} · ${esc(route)} · 완료 전</span>
        <span><button type="button" class="small-btn primary" onclick="completeTopup280('${row.flowId}')">이체 완료</button> <button type="button" class="small-btn danger" onclick="deleteTopup280('${row.flowId}')">삭제</button></span>
      </div>
    </div>`;
  }

  const target=pendingRowActionTarget280(row);
  const badge=`<span class="badge ${row.type==='cardDue'?'card':row.amount>=0?'income':row.type==='savingsOut'?'transfer':'expense'}">${esc(row.label)}${row.count?` ${row.count}건`:''}</span>`;
  return detailActionRow277(
    row.title,
    row.amount,
    `${row.date} · ${row.label} · ${route} · 아직 잔액 미반영`,
    target.kind,
    target.id,
    badge
  );
};

// 현재 화면에도 즉시 반영합니다. 데이터는 읽기만 하며 저장값은 변경하지 않습니다.
try{renderFixedSavingsPortfolio434();}catch(error){console.error('저축 누계 표시 초기화 오류',error)}
;

/* ---- [98] v436-planned-income-script ---- */
// ===== 44.4차: 예정소득 입력 + 예정일 입금확인 알림 =====
const PLANNED_INCOME_TYPE436='planned_income';

function isPlannedIncome436(flow){
  return Boolean(flow&&flow.type===PLANNED_INCOME_TYPE436);
}

function ensurePlannedIncomeInput436(){
  const form=document.getElementById('cashflowForm');
  const type=document.getElementById('cashflowType');
  const date=document.getElementById('cashflowDate');
  if(!form||!type||!date)return null;

  let wrap=document.getElementById('cashflowPlannedIncomeWrap436');
  if(!wrap){
    wrap=document.createElement('div');
    wrap.id='cashflowPlannedIncomeWrap436';
    wrap.className='full planned-income-option-436';
    wrap.innerHTML=`
      <label class="planned-income-toggle-436">
        <input id="cashflowPlannedIncome436" type="checkbox"/>
        <span><b>예정소득으로 등록</b><small>예정일 전에는 통장잔액·실제 소득에 반영되지 않고, 예정일이 되면 상단 알림에서 입금 여부를 확인합니다.</small></span>
      </label>`;
    const dateWrap=date.closest('div');
    if(dateWrap?.parentElement)dateWrap.insertAdjacentElement('afterend',wrap);
    else form.querySelector('.form-grid')?.prepend(wrap);
  }

  if(type.dataset.plannedIncome436!=='1'){
    type.dataset.plannedIncome436='1';
    type.addEventListener('change',syncPlannedIncomeInput436);
  }
  return wrap;
}

function syncPlannedIncomeInput436(){
  const wrap=ensurePlannedIncomeInput436();
  const type=document.getElementById('cashflowType');
  const check=document.getElementById('cashflowPlannedIncome436');
  if(!wrap||!type||!check)return;
  const income=type.value==='income';
  wrap.style.display=income?'block':'none';
  if(!income)check.checked=false;
}

const openCashflowModalBefore436=openCashflowModal;
openCashflowModal=function(type='income'){
  const result=openCashflowModalBefore436.apply(this,arguments);
  ensurePlannedIncomeInput436();
  const check=document.getElementById('cashflowPlannedIncome436');
  if(check)check.checked=false;
  syncPlannedIncomeInput436();
  return result;
};

function editPlannedIncome436(id){
  const flow=(state.cashflows||[]).find(item=>item.id===id);
  if(!isPlannedIncome436(flow))return;
  ensurePlannedIncomeInput436();
  renderSelectors();
  const form=document.getElementById('cashflowForm');
  form?.reset();
  document.getElementById('cashflowId').value=flow.id;
  document.getElementById('cashflowType').value='income';
  document.getElementById('cashflowDate').value=flow.date||today();
  document.getElementById('cashflowAccount').value=flow.accountId||'';
  document.getElementById('cashflowDescription').value=flow.description||'';
  document.getElementById('cashflowAmount').value=Number(flow.amount||0).toLocaleString('ko-KR');
  document.getElementById('cashflowMemo').value=flow.memo||'';
  updateCashflowUI(flow.majorCategoryId||'',flow.subCategoryId||'');
  const check=document.getElementById('cashflowPlannedIncome436');
  if(check)check.checked=true;
  syncPlannedIncomeInput436();
  updateLoanCategoryHint();
  openDialog('cashflowModal');
  installMoneyInputs();
}

const editCashflowBefore436=editCashflow;
editCashflow=function(id){
  const flow=(state.cashflows||[]).find(item=>item.id===id);
  if(isPlannedIncome436(flow))return editPlannedIncome436(id);
  return editCashflowBefore436.apply(this,arguments);
};

const deleteCashflowBefore436=deleteCashflow;
deleteCashflow=function(id){
  const flow=(state.cashflows||[]).find(item=>item.id===id);
  if(!isPlannedIncome436(flow))return deleteCashflowBefore436.apply(this,arguments);
  if(!confirm(`예정소득 ${esc(flow.description||'')} ${won(flow.amount||0)}을(를) 삭제할까요?\n\n통장 잔액과 실제 소득에는 아직 반영되지 않은 항목입니다.`))return;
  state.cashflows=(state.cashflows||[]).filter(item=>item.id!==id);
  saveState();
};

function installPlannedIncomeSubmit436(){
  const form=document.getElementById('cashflowForm');
  if(!form||form.dataset.plannedIncomeSubmit436==='1')return;
  form.dataset.plannedIncomeSubmit436='1';
  ensurePlannedIncomeInput436();

  form.addEventListener('submit',event=>{
    const type=document.getElementById('cashflowType')?.value||'';
    const planned=document.getElementById('cashflowPlannedIncome436')?.checked;
    if(type!=='income'||!planned)return;

    event.preventDefault();
    event.stopImmediatePropagation();
    if(!form.reportValidity())return;

    const category=selectedCategory(
      document.getElementById('cashflowMajor'),
      document.getElementById('cashflowSub')
    );
    if(!category){
      alert('대분류와 소분류를 선택해주세요.');
      return;
    }
    if(linkedDebtType('income',category)){
      alert('차입금은 예정소득으로 등록할 수 없습니다. 실제 입금된 날 소득으로 등록해주세요.');
      return;
    }

    const amount=parseMoney(document.getElementById('cashflowAmount').value);
    if(amount<=0){
      alert('예정소득 금액은 0원보다 크게 입력해주세요.');
      return;
    }

    const id=document.getElementById('cashflowId').value||uid('flow');
    const oldFlow=(state.cashflows||[]).find(item=>item.id===id);
    const flow={
      id,
      type:PLANNED_INCOME_TYPE436,
      date:document.getElementById('cashflowDate').value,
      accountId:document.getElementById('cashflowAccount').value,
      targetAccountId:'',
      description:document.getElementById('cashflowDescription').value.trim(),
      amount,
      ...category,
      memo:document.getElementById('cashflowMemo').value.trim(),
      debtId:'',
      budgetSource:'personal',
      excludeFromIncome:true,
      plannedIncome436:true,
      plannedCreatedAt436:oldFlow?.plannedCreatedAt436||new Date().toISOString()
    };

    state.cashflows=(state.cashflows||[]).some(item=>item.id===id)
      ?state.cashflows.map(item=>item.id===id?flow:item)
      :[...state.cashflows,flow];

    closeDialog('cashflowModal');
    saveState();
  },true);
}

function duePlannedIncomes436(){
  const now=today();
  return (state.cashflows||[])
    .filter(flow=>isPlannedIncome436(flow)&&(flow.date||'')&&flow.date<=now)
    .sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.id).localeCompare(String(b.id)));
}

function ensurePlannedIncomeReminder436(){
  let box=document.getElementById('plannedIncomeReminder436');
  if(box)return box;
  const fixed=document.getElementById('fixedRecurringReminder422');
  const transfer=document.getElementById('transferReminder365');
  const anchor=fixed||transfer;
  if(!anchor?.parentElement)return null;
  box=document.createElement('section');
  box.id='plannedIncomeReminder436';
  box.className='fixed-recurring-reminder-422 planned-income-reminder-436';
  box.hidden=true;
  box.setAttribute('aria-label','예정소득 입금 확인');
  box.setAttribute('aria-live','polite');
  box.innerHTML=`
    <div class="fixed-recurring-reminder-head-422">
      <div class="fixed-recurring-reminder-title-422">
        <span class="fixed-recurring-reminder-icon-422 planned-income-icon-436" aria-hidden="true">💰</span>
        <div><b>예정소득 입금 확인</b><span>예정일이 된 소득이 실제로 들어왔는지 확인해주세요.</span></div>
      </div>
      <span class="fixed-recurring-reminder-count-422" id="plannedIncomeReminderCount436">0건</span>
    </div>
    <div class="fixed-recurring-reminder-rows-422" id="plannedIncomeReminderRows436"></div>`;
  anchor.parentElement.insertBefore(box,anchor);
  return box;
}

function renderPlannedIncomeReminder436(){
  ensureFixedRecurringReminder422?.();
  const box=ensurePlannedIncomeReminder436();
  if(!box)return;
  const rows=duePlannedIncomes436();
  const count=document.getElementById('plannedIncomeReminderCount436');
  const list=document.getElementById('plannedIncomeReminderRows436');
  box.hidden=rows.length===0;
  if(count)count.textContent=`${rows.length}건`;
  if(!list)return;
  list.innerHTML=rows.map(flow=>{
    const overdue=(flow.date||'')<today();
    const account=accountById(flow.accountId)?.name||'통장 미지정';
    return `<div class="fixed-recurring-reminder-row-422 ${overdue?'overdue-422':''}">
      <div class="fixed-recurring-main-422">
        <div class="fixed-recurring-name-422">
          <span class="badge income">예정소득</span>
          <strong>${esc(flow.description||'소득')}</strong>
        </div>
        <div class="fixed-recurring-meta-422">
          <span class="fixed-recurring-date-422 ${overdue?'overdue-422':'today-422'}">${overdue?'미확인 ':'오늘 '}${esc(flow.date||'')}</span>
          <span>예정 통장 · ${esc(account)}</span>
        </div>
        <div class="fixed-recurring-amount-422">${won(flow.amount||0)}</div>
      </div>
      <div class="fixed-recurring-actions-422">
        <button type="button" class="small-btn primary" onclick="openPlannedIncomeSettle436('${flow.id}')">입금 확인</button>
        <button type="button" class="small-btn" onclick="editPlannedIncome436('${flow.id}')">수정</button>
      </div>
    </div>`;
  }).join('');
}

function ensurePlannedIncomeSettleDialog436(){
  let dialog=document.getElementById('plannedIncomeSettleModal436');
  if(dialog)return dialog;
  dialog=document.createElement('dialog');
  dialog.id='plannedIncomeSettleModal436';
  dialog.innerHTML=`
    <form class="modal" id="plannedIncomeSettleForm436">
      <div class="modal-head">
        <h2 id="plannedIncomeSettleTitle436">예정소득 입금 확인</h2>
        <button type="button" class="icon-btn" onclick="closeDialog('plannedIncomeSettleModal436')" aria-label="닫기">×</button>
      </div>
      <input id="plannedIncomeSettleId436" type="hidden"/>
      <div class="form-grid">
        <div><label>실제 입금일</label><input id="plannedIncomeSettleDate436" type="date" required/></div>
        <div><label>실제 입금 통장</label><select id="plannedIncomeSettleAccount436" required></select></div>
        <div class="full"><label>실제 입금액</label><input class="money-input" id="plannedIncomeSettleAmount436" type="text" inputmode="numeric" required/></div>
        <div class="full planned-income-settle-hint-436" id="plannedIncomeSettleHint436"></div>
      </div>
      <div class="form-actions">
        <button type="button" class="ghost-btn" onclick="closeDialog('plannedIncomeSettleModal436')">취소</button>
        <button type="submit" class="primary-btn">실제소득으로 반영</button>
      </div>
    </form>`;
  document.body.appendChild(dialog);

  dialog.querySelector('#plannedIncomeSettleForm436')?.addEventListener('submit',event=>{
    event.preventDefault();
    if(!event.currentTarget.reportValidity())return;
    const id=document.getElementById('plannedIncomeSettleId436').value;
    const flow=(state.cashflows||[]).find(item=>item.id===id);
    if(!isPlannedIncome436(flow)){
      closeDialog('plannedIncomeSettleModal436');
      return;
    }
    const amount=parseMoney(document.getElementById('plannedIncomeSettleAmount436').value);
    if(amount<=0){
      alert('실제 입금액은 0원보다 크게 입력해주세요.');
      return;
    }
    const actual={
      ...flow,
      type:'income',
      date:document.getElementById('plannedIncomeSettleDate436').value,
      accountId:document.getElementById('plannedIncomeSettleAccount436').value,
      amount,
      excludeFromIncome:false,
      plannedIncome436:false,
      plannedIncomeCompleted436:true,
      plannedIncomeExpectedDate436:flow.date||'',
      plannedIncomeExpectedAmount436:Number(flow.amount||0),
      plannedIncomeProcessedAt436:new Date().toISOString()
    };
    state.cashflows=(state.cashflows||[]).map(item=>item.id===id?actual:item);
    closeDialog('plannedIncomeSettleModal436');
    saveState();
  });
  installMoneyInputs();
  return dialog;
}

function openPlannedIncomeSettle436(id){
  const flow=(state.cashflows||[]).find(item=>item.id===id);
  if(!isPlannedIncome436(flow))return;
  ensurePlannedIncomeSettleDialog436();
  const accountSelect=document.getElementById('plannedIncomeSettleAccount436');
  accountSelect.innerHTML=(state.accounts||[]).map(account=>`<option value="${esc(account.id)}">${esc(account.name)}${account.bank?' · '+esc(account.bank):''}</option>`).join('');
  if(flow.accountId&&[...accountSelect.options].some(option=>option.value===flow.accountId))accountSelect.value=flow.accountId;
  document.getElementById('plannedIncomeSettleId436').value=flow.id;
  document.getElementById('plannedIncomeSettleDate436').value=today();
  document.getElementById('plannedIncomeSettleAmount436').value=Number(flow.amount||0).toLocaleString('ko-KR');
  document.getElementById('plannedIncomeSettleTitle436').textContent=`${flow.description||'예정소득'} 입금 확인`;
  document.getElementById('plannedIncomeSettleHint436').innerHTML=`예정일 <b>${esc(flow.date||'')}</b> · 예정금액 <b>${won(flow.amount||0)}</b><br>확인 후에만 실제 소득과 통장 잔액에 반영됩니다.`;
  openDialog('plannedIncomeSettleModal436');
  installMoneyInputs();
}

function ensurePlannedIncomeList436(){
  let section=document.getElementById('plannedIncomeListSection436');
  if(section)return section;
  const anchor=document.getElementById('purchaseTable')?.closest('.section');
  if(!anchor?.parentElement)return null;
  section=document.createElement('div');
  section.id='plannedIncomeListSection436';
  section.className='section collapsible-320 collapsed-320 planned-income-list-section-436';
  section.dataset.collapseKey320='section:purchases:planned-income-436';
  section.dataset.collapseTitle320='예정소득';
  section.innerHTML=`
    <div class="section-head">
      <div><h2>예정소득</h2><div class="subtle" style="margin-top:5px">선택한 달에 실제 입금 확인을 기다리는 예정소득입니다.</div></div>
      <span class="badge income" id="plannedIncomeListCount436">0건</span>
      <button aria-expanded="false" aria-label="예정소득 펼치기" class="collapse-toggle-320" title="펼치기" type="button">+</button>
    </div>
    <div class="collapse-body-320"><div class="line-list" id="plannedIncomeList436"></div></div>`;
  anchor.insertAdjacentElement('afterend',section);
  try{initializeCollapseStates320?.()}catch(error){}
  return section;
}

function renderPlannedIncomeList436(){
  const section=ensurePlannedIncomeList436();
  if(!section)return;
  const month=document.getElementById('purchaseMonthFilter')?.value||document.getElementById('mainMonth')?.value||currentMonth();
  const rows=(state.cashflows||[])
    .filter(flow=>isPlannedIncome436(flow)&&(flow.date||'').slice(0,7)===month)
    .sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.id).localeCompare(String(b.id)));
  section.style.display=rows.length?'block':'none';
  const count=document.getElementById('plannedIncomeListCount436');
  const list=document.getElementById('plannedIncomeList436');
  if(count)count.textContent=`${rows.length}건`;
  if(!list)return;
  list.innerHTML=rows.map(flow=>{
    const account=accountById(flow.accountId)?.name||'통장 미지정';
    return `<div class="two-line-row planned-income-row-436">
      <div class="row-top"><span><span class="badge income">예정소득</span> <b>${esc(flow.description||'소득')}</b></span><span class="positive">+${won(flow.amount||0)}</span></div>
      <div class="row-sub"><span>${esc(flow.date||'')} · ${esc(account)} · ${esc(categoryDisplay(flow.majorCategory,flow.subCategory,flow.majorCategoryId))}${flow.memo?' · '+esc(flow.memo):''}</span><span><button type="button" class="small-btn" onclick="editPlannedIncome436('${flow.id}')">수정</button> <button type="button" class="small-btn danger" onclick="deleteCashflow('${flow.id}')">삭제</button></span></div>
    </div>`;
  }).join('');
}

function installPlannedIncome436(){
  ensurePlannedIncomeInput436();
  syncPlannedIncomeInput436();
  installPlannedIncomeSubmit436();
  ensurePlannedIncomeSettleDialog436();
  renderPlannedIncomeReminder436();
  renderPlannedIncomeList436();
}

const renderAllBefore436=renderAll;
renderAll=function(){
  const result=renderAllBefore436.apply(this,arguments);
  installPlannedIncome436();
  return result;
};

const purchaseMonth436=document.getElementById('purchaseMonthFilter');
if(purchaseMonth436&&purchaseMonth436.dataset.plannedIncome436!=='1'){
  purchaseMonth436.dataset.plannedIncome436='1';
  purchaseMonth436.addEventListener('change',renderPlannedIncomeList436);
}

installPlannedIncome436();
window.addEventListener('load',()=>setTimeout(installPlannedIncome436,0));
;

/* ---- [99] v437-planned-income-budget-preview-script ---- */
// ===== 44.4차: 예정소득을 실제소득으로 확정하기 전 예산 변화를 All 상단에서 미리 표시 =====
function plannedIncomeRowsForBudget437(month){
  const exact=(typeof selectedExactDate361==='function')?selectedExactDate361('mainMonth'):'';
  return (state.cashflows||[]).filter(flow=>
    typeof isPlannedIncome436==='function'&&
    isPlannedIncome436(flow)&&
    String(flow.date||'').slice(0,7)===month&&
    (!exact||String(flow.date||'')<=exact)
  );
}

function plannedIncomeBudgetPreview437(month){
  const rows=plannedIncomeRowsForBudget437(month);
  const pending=rows.reduce((sum,flow)=>sum+Number(flow.amount||0),0);
  const exact=(typeof selectedExactDate361==='function')?selectedExactDate361('mainMonth'):'';
  const dateMetrics=(exact&&typeof mainDateMetrics361==='function')?mainDateMetrics361():null;
  const metrics=dateMetrics||budgetMetrics27(month);
  const currentRemaining=Number(metrics?.remainingBudget||0);
  const hasBudget=Boolean(metrics?.hasBudget);
  // 직접 설정한 예산은 실제소득이 늘어도 예산 기준이 바뀌지 않으므로 남은 예산도 그대로 유지합니다.
  // 소득 기준 자동 예산은 예정소득이 실제소득으로 확정되면 그만큼 남은 예산이 늘어납니다.
  const afterRemaining=hasBudget?currentRemaining:currentRemaining+pending;
  return {rows,pending,currentRemaining,afterRemaining,hasBudget};
}

function renderPlannedIncomeBudgetPreview437(){
  const sub=document.getElementById('statBudgetSub');
  if(!sub)return;
  sub.querySelector('.planned-income-budget-preview-437')?.remove();

  const month=document.getElementById('mainMonth')?.value||currentMonth();
  const preview=plannedIncomeBudgetPreview437(month);
  if(preview.pending<=0)return;

  const block=document.createElement('div');
  block.className='planned-income-budget-preview-437';
  block.innerHTML=`
    <span>미반영 예정소득 <b class="planned-income-plus-437">+${won(preview.pending)}</b></span>
    <span>소득 반영 후 남은 예산 <b>${won(preview.afterRemaining)}</b>${preview.hasBudget?' <small>· 직접 설정 예산 유지</small>':''}</span>`;
  sub.appendChild(block);
}

const renderTopBefore437=renderTop;
renderTop=function(){
  const result=renderTopBefore437.apply(this,arguments);
  renderPlannedIncomeBudgetPreview437();
  return result;
};

// 예정소득 추가·수정·삭제·입금확인 후 renderAll 경로에서도 표시를 한 번 더 맞춥니다.
const renderAllBefore437=renderAll;
renderAll=function(){
  const result=renderAllBefore437.apply(this,arguments);
  renderPlannedIncomeBudgetPreview437();
  return result;
};

renderPlannedIncomeBudgetPreview437();
window.addEventListener('load',()=>setTimeout(renderPlannedIncomeBudgetPreview437,0));
;

/* ---- [100] v442-planned-income-completion-integrity ---- */
// ===== 44.4차: 예정소득 확정 후 '통장입금(소득제외)' 회귀 방지 =====
function repairPlannedIncomeIntegrity442(targetState){
  const target=targetState||state;
  let changed=0;
  (Array.isArray(target?.cashflows)?target.cashflows:[]).forEach(flow=>{
    const completed=Boolean(
      flow?.plannedIncomeCompleted436===true||
      flow?.plannedIncomeProcessedAt436||
      flow?.plannedIncomeExpectedDate436
    );
    const pending=!completed&&Boolean(
      flow?.type==='planned_income'||
      flow?.plannedIncome436===true
    );

    const set=(key,value)=>{
      if(flow[key]!==value){flow[key]=value;changed+=1;}
    };

    if(completed){
      set('type','income');
      set('excludeFromIncome',false);
      set('plannedIncome436',false);
      // 예정소득 확정건은 금전정산/목적자금/투자 회수용 입금이 아닙니다.
      // 과거 잘못된 타입 변환 흔적이 남아 있어도 일반 실제소득으로 복구합니다.
      set('cardReimbursementReceipt',false);
      set('purposeReceiptId','');
      set('debtPaymentId','');
      set('debtId','');
      set('counterpartyType','');
      set('counterpartyAccountId','');
      set('targetAccountId','');
      return;
    }

    if(pending){
      set('type','planned_income');
      set('excludeFromIncome',true);
      set('plannedIncome436',true);
      set('targetAccountId','');
    }
  });
  return changed;
}

// 클라우드/백업/로컬 자료를 불러온 뒤 최종 타입을 한 번 더 보정합니다.
const normalizeStateBefore442=normalizeState;
normalizeState=function(raw){
  const normalized=normalizeStateBefore442(raw);
  repairPlannedIncomeIntegrity442(normalized);
  return normalized;
};

// 저장 직전에도 확정 예정소득이 소득제외 입금으로 되돌아가지 않게 보호합니다.
const saveStateBefore442=saveState;
saveState=function(){
  repairPlannedIncomeIntegrity442(state);
  return saveStateBefore442.apply(this,arguments);
};

// 현재 열려 있는 자료에도 즉시 적용. 데이터 값 자체는 바꾸지 않고 타입/연결 플래그만 바로잡습니다.
const repairedPlannedIncome442=repairPlannedIncomeIntegrity442(state);
if(repairedPlannedIncome442>0){
  try{
    safeStateLocalWrite476();
    setLocalUpdatedAt411?.(Date.now());
  }catch(error){
    console.warn('44.4 예정소득 타입 복구 로컬 저장 실패',error);
  }
  try{renderAll();}catch(error){}
}
;

