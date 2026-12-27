/*! 가계부 스크립트: 01-core — 부팅 플래그·스플래시 타이머·앱 코어(상태·저장·기본 렌더 전체) */
/* ---- [1] (초기) ---- */window.__dirtyAtLoad483=false; // 47.94: 이전 기기 캐시는 실행 시 서버 최신본을 막지 않습니다.;

/* ---- [2] (초기) ---- */setTimeout(function(){var s=document.getElementById('appSplash');if(s){s.classList.add('hidden');s.style.pointerEvents='none';}},4000);;

/* ---- [3] (초기) ---- */
const FIREBASE_CONFIG={apiKey:'AIzaSyDfAoGNMR8KWEBrQQsX6rKzmjBY3pQeFnQ',authDomain:'account-book-ay.firebaseapp.com',projectId:'account-book-ay',storageBucket:'account-book-ay.firebasestorage.app',messagingSenderId:'271873224671',appId:'1:271873224671:web:79b2847737023a20fede6a',measurementId:'G-HDX2YS11Q0'};
const STORE_KEY='mapa-household-book-v2';
// ===== 47.16차: Firebase 우선 + 로컬 캐시 용량 초과가 저장을 막지 않도록 보호 =====
const LOCAL_CACHE_CLEANUP_MARK_476='household_book_local_cache_cleanup_476';
function isStorageQuota476(error){
  return Boolean(error)&&(
    error?.name==='QuotaExceededError'||
    error?.name==='NS_ERROR_DOM_QUOTA_REACHED'||
    Number(error?.code)===22||Number(error?.code)===1014||
    /quota|storage/i.test(String(error?.message||''))
  );
}
function pruneHeavyLocalBackups476(){
  const exactKeys=new Set([
    'household_book_sync_backup_411',
    'household_book_sync_backup_history_415',
    'household_book_repair_before_415',
    'household_book_repair_result_415',
    'household_book_before_investment_return_type_417'
  ]);
  let removed=0;
  try{
    const keys=[];
    for(let i=0;i<localStorage.length;i++)keys.push(localStorage.key(i)||'');
    keys.forEach(key=>{
      if(!key||key===STORE_KEY)return;
      if(exactKeys.has(key)||/^household_book_sync_backup/i.test(key)||/^household_book_repair_before/i.test(key)){
        try{localStorage.removeItem(key);removed+=1}catch(_){ }
      }
    });
    try{localStorage.setItem(LOCAL_CACHE_CLEANUP_MARK_476,String(Date.now()))}catch(_){ }
  }catch(_){ }
  return removed;
}
function safeStateLocalWrite476(value){
  bumpCalcEpoch4846();
  const target=value===undefined?state:value;
  let serialized='';
  try{serialized=JSON.stringify(target)}catch(error){console.warn('47.8 로컬 캐시 직렬화 실패',error);return false}
  try{
    Reflect.apply(Storage.prototype.setItem,localStorage,[STORE_KEY,serialized]);
    return true;
  }catch(error){
    if(!isStorageQuota476(error)){console.warn('47.8 로컬 캐시 저장 실패',error);return false}
    // 이전 차수의 전체-state 안전백업 이력이 localStorage를 반복 점유해 quota를 만들 수 있어 정리 후 1회 재시도합니다.
    pruneHeavyLocalBackups476();
    try{
      Reflect.apply(Storage.prototype.setItem,localStorage,[STORE_KEY,serialized]);
      return true;
    }catch(second){
      // Firebase가 기준자료이므로 로컬 캐시 실패는 사용자 입력/삭제/클라우드 저장을 막지 않습니다.
      console.warn('47.8 로컬 캐시 용량 부족 - Firebase 저장은 계속 진행합니다.',second);
      return false;
    }
  }
}

let firebaseAuth=null,firebaseDb=null,currentFirebaseUser=null,cloudUnsubscribe=null,cloudSaveTimer=null,cloudApplying=false,cloudInitialized=false,firebaseInitPromise=null;
const CLIENT_ID=sessionStorage.getItem('accountBookClientId')||('client_'+Math.random().toString(36).slice(2));sessionStorage.setItem('accountBookClientId',CLIENT_ID);
function cloudDocRef(){return currentFirebaseUser&&firebaseDb?firebaseDb.collection('users').doc(currentFirebaseUser.uid).collection('data').doc('accountBook'):null}
function setCloudStatus(mode,title,subtitle){const dot=document.getElementById('cloudDot'),t=document.getElementById('cloudTitle'),s=document.getElementById('cloudSubtitle');if(!dot||!t||!s)return;dot.className='cloud-dot'+(mode?' '+mode:'');t.textContent=title;s.textContent=subtitle||''}
function updateAuthUI(){const logged=Boolean(currentFirebaseUser);document.getElementById('loginButton').style.display=logged?'none':'';document.getElementById('signupButton').style.display=logged?'none':'';document.getElementById('logoutButton').style.display=logged?'':'none';const el=document.getElementById('firebaseSettingsText');if(el)el.textContent=logged?`${currentFirebaseUser.email} 계정으로 자동 동기화 중입니다.`:'로그인하면 변경사항이 자동 저장되고 다른 기기에 실시간 반영됩니다.'}
function loadFirebaseScript(src,id){return new Promise((resolve,reject)=>{const existing=document.getElementById(id);if(existing)existing.remove();const sc=document.createElement('script');sc.id=id;sc.src=src+(src.includes('?')?'&':'?')+'v13='+Date.now();sc.async=false;sc.onload=()=>resolve();sc.onerror=()=>reject(new Error('Firebase 라이브러리를 불러오지 못했습니다.'));document.head.appendChild(sc)})}
async function ensureFirebaseSdk(){if(window.firebase?.auth&&window.firebase?.firestore)return true;const base='https://www.gstatic.com/firebasejs/10.12.5/';for(let attempt=1;attempt<=3;attempt++){try{if(!window.firebase?.initializeApp)await loadFirebaseScript(base+'firebase-app-compat.js','firebase-app-retry');if(!window.firebase?.auth)await loadFirebaseScript(base+'firebase-auth-compat.js','firebase-auth-retry');if(!window.firebase?.firestore)await loadFirebaseScript(base+'firebase-firestore-compat.js','firebase-firestore-retry');if(window.firebase?.auth&&window.firebase?.firestore)return true}catch(err){console.warn('Firebase 재시도',attempt,err);await new Promise(r=>setTimeout(r,500*attempt))}}return false}

const LOCAL_UPDATED_KEY_411='household_book_local_updated_at_411';
const SYNC_BACKUP_KEY_411='household_book_sync_backup_411';
let cloudDecisionRunning411=false;

function cloudTimestampMillis411(value){
  if(!value)return 0;
  if(typeof value==='number')return Number(value)||0;
  if(typeof value.toMillis==='function')return Number(value.toMillis())||0;
  if(typeof value.seconds==='number')return Number(value.seconds)*1000;
  const parsed=Date.parse(value);
  return Number.isFinite(parsed)?parsed:0;
}
function localUpdatedAt411(){
  return Number(localStorage.getItem(LOCAL_UPDATED_KEY_411)||0)||0;
}
function setLocalUpdatedAt411(value=Date.now()){
  const stamp=Math.max(1,Number(value)||Date.now());
  localStorage.setItem(LOCAL_UPDATED_KEY_411,String(stamp));
  return stamp;
}
function stableSerialize411(value){
  if(value===null||typeof value!=='object')return JSON.stringify(value);
  if(Array.isArray(value))return '['+value.map(stableSerialize411).join(',')+']';
  return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+stableSerialize411(value[key])).join(',')+'}';
}
function statesEqual411(left,right){
  try{return stableSerialize411(left)===stableSerialize411(right)}catch(error){return false}
}
function stateWeight411(value){
  if(!value||typeof value!=='object')return 0;
  const arrayKeys=['accounts','cards','purchases','cashflows','recurringItems','debts','purposeFunds','loans','investments','investmentExpenses'];
  let total=arrayKeys.reduce((sum,key)=>sum+(Array.isArray(value[key])?value[key].length:0),0);
  total+=Object.keys(value.monthlyBudgets||{}).length;
  return total;
}
function formatSyncTime411(value){
  const stamp=Number(value||0);
  if(!stamp)return '수정시각 기록 없음';
  try{return new Date(stamp).toLocaleString('ko-KR')}catch(error){return String(stamp)}
}
function storeSyncBackup411(source,value){
  if(!value||typeof value!=='object')return false;
  try{
    localStorage.setItem(SYNC_BACKUP_KEY_411,JSON.stringify({
      backupVersion:'41.2',createdAt:new Date().toISOString(),source,state:value
    }));
    return true;
  }catch(error){
    console.warn('42차 동기화 안전백업 저장 실패',error);
    return false;
  }
}
function latestSyncBackup411(){
  try{return JSON.parse(localStorage.getItem(SYNC_BACKUP_KEY_411)||'null')}catch(error){return null}
}
function ensureCloudConflictDialog411(){
  let dialog=document.getElementById('cloudConflictModal411');
  if(dialog)return dialog;
  dialog=document.createElement('dialog');
  dialog.id='cloudConflictModal411';
  dialog.innerHTML=`<div class="modal">
    <div class="modal-head"><h2>최신 자료 선택</h2></div>
    <div class="notice" id="cloudConflictMessage411"></div>
    <div class="settings-box" style="margin-top:12px"><h3>이 기기 자료 유지</h3><p>현재 화면에 보이는 자료를 유지하고 클라우드에 저장합니다.</p><button type="button" class="primary-btn" data-cloud-choice411="local">이 기기 자료 유지</button></div>
    <div class="settings-box" style="margin-top:10px"><h3>클라우드 자료 불러오기</h3><p>클라우드 자료를 이 기기에 반영합니다. 교체 전 이 기기 자료는 안전백업으로 보관합니다.</p><button type="button" class="ghost-btn" data-cloud-choice411="cloud">클라우드 자료 불러오기</button></div>
    <div class="form-actions"><button type="button" class="ghost-btn" data-cloud-choice411="later">나중에 결정</button></div>
  </div>`;
  document.body.appendChild(dialog);
  return dialog;
}
function chooseCloudState411(localState,cloudState,localStamp,cloudStamp){
  return new Promise(resolve=>{
    const dialog=ensureCloudConflictDialog411();
    const message=dialog.querySelector('#cloudConflictMessage411');
    if(message){
      message.innerHTML=`새 파일 실행 후 자동으로 한쪽 자료를 덮어쓰지 않습니다.<br><br>`+
        `<b>이 기기</b> ${stateWeight411(localState)}개 항목 · ${esc(formatSyncTime411(localStamp))}<br>`+
        `<b>클라우드</b> ${stateWeight411(cloudState)}개 항목 · ${esc(formatSyncTime411(cloudStamp))}`;
    }
    let finished=false;
    const finish=choice=>{
      if(finished)return;
      finished=true;
      dialog.querySelectorAll('[data-cloud-choice411]').forEach(button=>button.onclick=null);
      try{dialog.close()}catch(error){}
      resolve(choice);
    };
    dialog.querySelectorAll('[data-cloud-choice411]').forEach(button=>{
      button.onclick=()=>finish(button.dataset.cloudChoice411||'later');
    });
    dialog.oncancel=event=>{event.preventDefault();finish('later')};
    try{dialog.showModal()}catch(error){resolve('later')}
  });
}
async function uploadLocalState411(ref,user,stamp=Date.now()){
  const localStamp=setLocalUpdatedAt411(stamp);
  await ref.set({
    state,
    updatedAt:firebase.firestore.FieldValue.serverTimestamp(),
    clientUpdatedAt411:localStamp,
    clientId:CLIENT_ID,
    email:user?.email||''
  },{merge:true});
  return localStamp;
}
function applyCloudState411(data){
  const stamp=Math.max(cloudTimestampMillis411(data?.clientUpdatedAt411),cloudTimestampMillis411(data?.updatedAt))||Date.now();
  cloudApplying=true;
  try{
    state=normalizeState(data.state);
    safeStateLocalWrite476();
    setLocalUpdatedAt411(stamp);
    renderAll();
  }finally{
    cloudApplying=false;
  }
  return stamp;
}
async function resolveCloudDifference411(ref,user,data,{initial=false}={}){
  const cloudState=normalizeState(data.state);
  const localState=JSON.parse(JSON.stringify(state));
  const localStamp=localUpdatedAt411();
  const cloudStamp=Math.max(cloudTimestampMillis411(data.clientUpdatedAt411),cloudTimestampMillis411(data.updatedAt));
  const equal=statesEqual411(localState,cloudState);
  if(equal){
    const stamp=Math.max(localStamp,cloudStamp)||Date.now();
    setLocalUpdatedAt411(stamp);
    if(!data.clientUpdatedAt411)await uploadLocalState411(ref,user,stamp);
    return 'same';
  }
  const localWeight=stateWeight411(localState);
  const cloudWeight=stateWeight411(cloudState);
  if(!localWeight&&cloudWeight){
    applyCloudState411(data);
    return 'cloud';
  }
  if(localWeight&&!cloudWeight){
    storeSyncBackup411('덮어쓰기 전 클라우드 자료',cloudState);
    await uploadLocalState411(ref,user,localStamp||Date.now());
    return 'local';
  }
  if(localStamp&&cloudStamp&&localStamp!==cloudStamp){
    if(localStamp>cloudStamp){
      storeSyncBackup411('덮어쓰기 전 클라우드 자료',cloudState);
      await uploadLocalState411(ref,user,localStamp);
      return 'local';
    }
    storeSyncBackup411('클라우드 반영 전 이 기기 자료',localState);
    applyCloudState411(data);
    return 'cloud';
  }
  if(cloudDecisionRunning411)return 'later';
  cloudDecisionRunning411=true;
  try{
    const choice=await chooseCloudState411(localState,cloudState,localStamp,cloudStamp);
    if(choice==='local'){
      storeSyncBackup411('덮어쓰기 전 클라우드 자료',cloudState);
      await uploadLocalState411(ref,user,Date.now());
      return 'local';
    }
    if(choice==='cloud'){
      storeSyncBackup411('클라우드 반영 전 이 기기 자료',localState);
      applyCloudState411(data);
      return 'cloud';
    }
    return 'later';
  }finally{
    cloudDecisionRunning411=false;
  }
}
async function processRemoteSnapshot411(ref,user,data){
  if(!data?.state||data.clientId===CLIENT_ID)return;
  try{
    const result=await resolveCloudDifference411(ref,user,data);
    if(result==='later'){
      cloudInitialized=false;
      setCloudStatus('','동기화 보류','이 기기와 클라우드 자료 중 사용할 자료를 선택하기 전에는 자동으로 덮어쓰지 않습니다.');
      return;
    }
    cloudInitialized=true;
    setCloudStatus('online',result==='cloud'?'다른 기기의 변경사항 반영됨':'이 기기의 최신 자료 유지됨',user.email||'');
  }catch(error){
    console.error(error);
    setCloudStatus('','동기화 비교 오류',error.message||'자료 비교 중 오류가 발생했습니다.');
  }
}
async function initFirebase(){if(document.readyState==='loading')await new Promise(resolve=>document.addEventListener('DOMContentLoaded',resolve,{once:true}));if(!window.__privacyReady4840)return false;if(firebaseAuth&&firebaseDb)return true;if(firebaseInitPromise)return firebaseInitPromise;firebaseInitPromise=(async()=>{try{setCloudStatus('syncing','Firebase 연결 준비 중','잠시만 기다려주세요.');const ready=await ensureFirebaseSdk();if(!ready)throw new Error('Firebase 서버 연결에 실패했습니다. 인터넷 연결 후 다시 시도해주세요.');if(!firebase.apps.length)firebase.initializeApp(FIREBASE_CONFIG);firebaseAuth=firebase.auth();firebaseDb=firebase.firestore();const keepLogin=localStorage.getItem('household_book_auto_login')!=='false';await firebaseAuth.setPersistence(keepLogin?firebase.auth.Auth.Persistence.LOCAL:firebase.auth.Auth.Persistence.SESSION).catch(()=>{});firebaseAuth.onAuthStateChanged(user=>handleAuthState(user));return true}catch(err){console.error(err);firebaseAuth=null;firebaseDb=null;firebaseInitPromise=null;setCloudStatus('','Firebase 연결 실패',err.message);return false}})();return firebaseInitPromise}
async function handleAuthState(user){
  currentFirebaseUser=user||null;
  updateAuthUI();
  if(cloudUnsubscribe){cloudUnsubscribe();cloudUnsubscribe=null}
  if(!user){
    cloudInitialized=false;
    setCloudStatus('','이 기기에만 저장 중','로그인하면 PC·휴대폰에서 같은 내용을 사용할 수 있어요.');
    return;
  }
  setCloudStatus('syncing','클라우드 자료 비교 중',user.email||'');
  const ref=cloudDocRef();
  try{
    const snap=await ref.get();
    if(snap.exists&&snap.data()?.state){
      const result=await resolveCloudDifference411(ref,user,snap.data(),{initial:true});
      if(result==='later'){
        cloudInitialized=false;
        setCloudStatus('','동기화 보류','자료 선택 전에는 어느 쪽도 자동으로 덮어쓰지 않습니다.');
        return;
      }
    }else{
      await uploadLocalState411(ref,user,localUpdatedAt411()||Date.now());
    }
    cloudInitialized=true;
    setCloudStatus('online','자동 동기화 중',user.email||'');
    cloudUnsubscribe=ref.onSnapshot(doc=>{
      if(!doc.exists)return;
      processRemoteSnapshot411(ref,user,doc.data());
    },error=>{
      console.error(error);
      setCloudStatus('','동기화 오류',error.message);
    });
  }catch(error){
    console.error(error);
    cloudApplying=false;
    setCloudStatus('','클라우드 연결 또는 화면 반영 실패',error.message);
  }
}
function scheduleCloudSave(){
  if(!currentFirebaseUser||!firebaseDb||cloudApplying||!cloudInitialized)return;
  clearTimeout(cloudSaveTimer);
  const localStamp=setLocalUpdatedAt411(Date.now());
  setCloudStatus('syncing','저장 중',currentFirebaseUser.email||'');
  cloudSaveTimer=setTimeout(async()=>{
    try{
      await cloudDocRef().set({
        state,
        updatedAt:firebase.firestore.FieldValue.serverTimestamp(),
        clientUpdatedAt411:localStamp,
        clientId:CLIENT_ID,
        email:currentFirebaseUser.email||''
      },{merge:true});
      setCloudStatus('online','자동 저장 완료',currentFirebaseUser.email||'');
    }catch(error){
      console.error(error);
      setCloudStatus('','자동 저장 실패',error.message);
    }
  },500);
}
const REMEMBERED_EMAIL_KEY='household_book_remembered_email',AUTO_LOGIN_KEY='household_book_auto_login';function openAuthModal(mode='login'){document.getElementById('authForm').reset();document.getElementById('authMode').value=mode;document.getElementById('authModalTitle').textContent=mode==='signup'?'회원가입':'로그인';document.getElementById('authSubmitButton').textContent=mode==='signup'?'회원가입':'로그인';document.getElementById('authHelp').textContent=mode==='signup'?'이메일과 6자 이상의 비밀번호로 계정을 만드세요. 현재 기기의 자료가 새 계정에 저장됩니다.':'가입했던 이메일과 비밀번호를 입력하세요. 아이폰에 저장된 암호를 선택하면 Face ID로 안전하게 입력할 수 있어요.';document.getElementById('authPassword').autocomplete=mode==='signup'?'new-password':'current-password';const row=document.getElementById('rememberEmailRow'),autoRow=document.getElementById('autoLoginRow'),check=document.getElementById('rememberEmail'),autoCheck=document.getElementById('autoLogin'),emailInput=document.getElementById('authEmail');if(mode==='login'){row.style.display='flex';autoRow.style.display='flex';const saved=localStorage.getItem(REMEMBERED_EMAIL_KEY)||'';emailInput.value=saved;check.checked=Boolean(saved);autoCheck.checked=localStorage.getItem(AUTO_LOGIN_KEY)!=='false'}else{row.style.display='none';autoRow.style.display='none';check.checked=false;autoCheck.checked=true}openDialog('authModal');initFirebase()}
document.getElementById('authForm').addEventListener('submit',async e=>{e.preventDefault();const btn=document.getElementById('authSubmitButton'),help=document.getElementById('authHelp');btn.disabled=true;btn.classList.add('firebase-loading');help.classList.add('status');help.textContent='Firebase 연결을 확인하고 있습니다…';try{if(!firebaseAuth){const ready=await initFirebase();if(!ready||!firebaseAuth)throw new Error('Firebase 연결을 준비하지 못했습니다. 잠시 후 다시 시도해주세요.')}const mode=document.getElementById('authMode').value,email=document.getElementById('authEmail').value.trim(),password=document.getElementById('authPassword').value;if(mode==='login'){const remember=document.getElementById('rememberEmail').checked,keepLogin=document.getElementById('autoLogin').checked;if(remember)localStorage.setItem(REMEMBERED_EMAIL_KEY,email);else localStorage.removeItem(REMEMBERED_EMAIL_KEY);localStorage.setItem(AUTO_LOGIN_KEY,String(keepLogin));await firebaseAuth.setPersistence(keepLogin?firebase.auth.Auth.Persistence.LOCAL:firebase.auth.Auth.Persistence.SESSION)}if(mode==='signup')await firebaseAuth.createUserWithEmailAndPassword(email,password);else await firebaseAuth.signInWithEmailAndPassword(email,password);closeDialog('authModal')}catch(err){console.error(err);const map={'auth/email-already-in-use':'이미 가입된 이메일입니다.','auth/invalid-email':'이메일 형식을 확인해주세요.','auth/weak-password':'비밀번호는 6자 이상이어야 합니다.','auth/invalid-credential':'이메일 또는 비밀번호가 맞지 않습니다.','auth/user-not-found':'가입되지 않은 이메일입니다.','auth/wrong-password':'비밀번호가 맞지 않습니다.','auth/network-request-failed':'네트워크 연결이 불안정합니다. 인터넷 연결을 확인한 뒤 다시 시도해주세요.'};alert(map[err.code]||err.message||'로그인 중 오류가 발생했습니다.')}finally{btn.disabled=false;btn.classList.remove('firebase-loading');help.classList.remove('status');help.textContent=document.getElementById('authMode').value==='signup'?'이메일과 6자 이상의 비밀번호로 계정을 만드세요. 현재 기기의 자료가 새 계정에 저장됩니다.':'가입했던 이메일과 비밀번호를 입력하세요. 아이폰에 저장된 암호를 선택하면 Face ID로 안전하게 입력할 수 있어요.'}})
async function logoutFirebase(){if(!firebaseAuth)return;if(confirm('로그아웃할까요? 이 기기에는 마지막 자료가 남아 있으며, 다시 로그인하면 동기화됩니다.'))await firebaseAuth.signOut()}
async function forceCloudUpload(){
  if(!currentFirebaseUser){openAuthModal('login');return}
  if(!confirm('현재 이 기기의 자료로 클라우드 자료를 덮어쓸까요? 교체 전 클라우드 자료는 이 기기의 동기화 안전백업에 보관됩니다.'))return;
  try{
    const ref=cloudDocRef();
    const snap=await ref.get();
    if(snap.exists&&snap.data()?.state)storeSyncBackup411('수동 업로드 전 클라우드 자료',normalizeState(snap.data().state));
    await uploadLocalState411(ref,currentFirebaseUser,Date.now());
    cloudInitialized=true;
    alert('현재 자료를 클라우드에 저장했습니다.');
  }catch(error){alert(`저장 실패: ${error.message}`)}
}


// ===== 42차: 시작 선택팝업 제거 + 최신자료 안전 동기화 =====
let cloudConflictHeld412=false;
let cloudHoldBackupHash412='';
function cloudStateHash412(value){
  try{return stableSerialize411(value)}catch(error){return ''}
}
function backupCloudOnce412(cloudState,source='최신 여부 불확실한 클라우드 자료'){
  const hash=cloudStateHash412(cloudState);
  if(hash&&hash===cloudHoldBackupHash412)return;
  if(storeSyncBackup411(source,cloudState))cloudHoldBackupHash412=hash;
}
resolveCloudDifference411=async function(ref,user,data,{initial=false,manualRefresh=false}={}){
  const cloudState=normalizeState(data.state);
  const localState=JSON.parse(JSON.stringify(state));
  const localStamp=localUpdatedAt411();
  const cloudStamp=Math.max(cloudTimestampMillis411(data.clientUpdatedAt411),cloudTimestampMillis411(data.updatedAt));
  if(statesEqual411(localState,cloudState)){
    const stamp=Math.max(localStamp,cloudStamp)||Date.now();
    setLocalUpdatedAt411(stamp);
    cloudConflictHeld412=false;
    if(!data.clientUpdatedAt411)await uploadLocalState411(ref,user,stamp);
    return 'same';
  }
  const localWeight=stateWeight411(localState);
  const cloudWeight=stateWeight411(cloudState);
  if(!localWeight&&cloudWeight){
    storeSyncBackup411('클라우드 반영 전 빈 이 기기 자료',localState);
    applyCloudState411(data);
    cloudConflictHeld412=false;
    return 'cloud';
  }
  if(localWeight&&!cloudWeight){
    storeSyncBackup411('덮어쓰기 전 빈 클라우드 자료',cloudState);
    await uploadLocalState411(ref,user,localStamp||Date.now());
    cloudConflictHeld412=false;
    return 'local';
  }
  if(localStamp&&cloudStamp&&localStamp!==cloudStamp){
    if(cloudStamp>localStamp){
      // 42차: 앱 시작 시 클라우드가 더 새로 보여도 현재 기기 자료를 자동 교체하지 않습니다.
      // 다른 기기 자료는 안전백업하고, 사용자가 '데이터 최신 불러오기'를 눌렀을 때만 반영합니다.
      backupCloudOnce412(cloudState,'자동 덮어쓰기 차단 · 클라우드 자료 보관');
      cloudConflictHeld412=true;
      return 'local-hold';
    }
    storeSyncBackup411('덮어쓰기 전 클라우드 자료',cloudState);
    await uploadLocalState411(ref,user,localStamp);
    cloudConflictHeld412=false;
    return 'local';
  }
  // 기존 자료처럼 수정시각이 없거나 같은 시각인데 내용이 다르면,
  // 내용을 볼 수 없는 선택창을 띄우지 않고 현재 화면의 이 기기 자료를 유지합니다.
  backupCloudOnce412(cloudState,manualRefresh?'수동 최신 불러오기 중 보관한 클라우드 자료':'최신 여부 불확실한 클라우드 자료');
  cloudConflictHeld412=true;
  return 'local-hold';
};
processRemoteSnapshot411=async function(ref,user,data){
  if(!data?.state||data.clientId===CLIENT_ID)return;
  try{
    if(cloudConflictHeld412){
      backupCloudOnce412(normalizeState(data.state));
      setCloudStatus('','이 기기 자료 사용 중','클라우드 자료는 안전백업했습니다. ↻ 버튼으로 다시 확인하거나 최신자료 저장을 눌러 확정하세요.');
      return;
    }
    const result=await resolveCloudDifference411(ref,user,data);
    if(result==='local-hold'){
      cloudInitialized=false;
      setCloudStatus('','이 기기 자료 사용 중','내용을 먼저 확인할 수 있도록 자동 덮어쓰기를 멈췄습니다.');
      return;
    }
    cloudInitialized=true;
    setCloudStatus('online',result==='cloud'?'다른 기기의 변경사항 반영됨':'이 기기의 최신 자료 유지됨',user.email||'');
  }catch(error){
    console.error(error);
    setCloudStatus('','동기화 비교 오류',error.message||'자료 비교 중 오류가 발생했습니다.');
  }
};
handleAuthState=async function(user){
  currentFirebaseUser=user||null;
  updateAuthUI();
  if(cloudUnsubscribe){cloudUnsubscribe();cloudUnsubscribe=null}
  if(!user){
    cloudInitialized=false;
    cloudConflictHeld412=false;
    setCloudStatus('','이 기기에만 저장 중','로그인하면 PC·휴대폰에서 같은 내용을 사용할 수 있어요.');
    return;
  }
  setCloudStatus('syncing','클라우드 자료 확인 중',user.email||'');
  const ref=cloudDocRef();
  try{
    const snap=await ref.get();
    let result='local';
    if(snap.exists&&snap.data()?.state){
      result=await resolveCloudDifference411(ref,user,snap.data(),{initial:true});
    }else{
      await uploadLocalState411(ref,user,localUpdatedAt411()||Date.now());
    }
    if(result==='local-hold'){
      cloudInitialized=false;
      setCloudStatus('','이 기기 자료 사용 중','클라우드 자료는 안전백업했습니다. 내용을 확인한 뒤 최신자료 저장을 누르면 됩니다.');
    }else{
      cloudInitialized=true;
      setCloudStatus('online','자동 동기화 중',user.email||'');
    }
    cloudUnsubscribe=ref.onSnapshot(doc=>{
      if(!doc.exists)return;
      processRemoteSnapshot411(ref,user,doc.data());
    },error=>{
      console.error(error);
      setCloudStatus('','동기화 오류',error.message);
    });
  }catch(error){
    console.error(error);
    cloudApplying=false;
    setCloudStatus('','클라우드 연결 또는 화면 반영 실패',error.message);
  }
};

const OLD_KEY='mapa-household-book-v1';

function uid(prefix){return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2,8)}`}
function defaultCategories(){
  const make=(type,icon,name,children)=>({id:uid(`cat-${type}`),type,icon,name,children:children.map(n=>({id:uid('sub'),name:n}))});
  return [
    make('expense','🍽️','식비',['장보기','외식','배달·간식']),make('expense','🏠','생활',['생필품','관리비','통신비']),make('expense','🧸','육아·교육',['육아용품','교육비','아이 활동']),
    make('expense','🚗','교통',['대중교통','주유·충전','택시·주차']),make('expense','🏥','의료·보험',['병원·약국','보험료','건강관리']),make('expense','🛍️','쇼핑',['의류','미용','온라인쇼핑']),make('expense','🎈','여가',['여행','문화·취미','모임']),make('expense','💸','금전거래',['대여금','차입금 상환']),make('expense','📌','기타',['미분류']),
    make('income','💼','근로소득',['급여','성과급','수당']),make('income','🧾','사업·부수입',['사업소득','블로그·부업','판매수입']),make('income','📈','금융소득',['이자','배당']),make('income','🎁','지원금·환급',['정부지원금','세금환급','보험금']),make('income','💰','기타소득',['용돈','중고판매','미분류'])
  ];
}
function emptyState(){return {version:13,cards:[],accounts:[],purchases:[],cashflows:[],categories:defaultCategories(),recurringItems:[],recurringSkips:[],monthlyBudgets:{},debts:[],purposeFunds:[],loans:[]}}
function today(){
  const d=new Date();
  const y=d.getFullYear();
  const m=String(d.getMonth()+1).padStart(2,'0');
  const day=String(d.getDate()).padStart(2,'0');
  return `${y}-${m}-${day}`;
}
function currentMonth(){return today().slice(0,7)}
let wonFormatter4846=null;
function won(n){return (wonFormatter4846||(wonFormatter4846=new Intl.NumberFormat('ko-KR'))).format(Number(n||0))+'원'}
// 48.46: 화면을 한 번 그리는 동안 같은 상태를 반복 재계산하지 않도록 하는 계산 세대입니다.
// 세대가 바뀌면 아래 메모(계산 캐시)는 모두 무효가 되고, 다시 계산한 값을 보여줍니다.
let calcEpoch4846=0;
function bumpCalcEpoch4846(){calcEpoch4846+=1;return calcEpoch4846}
function esc(s=''){return String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m]))}
function addMonths(ym,delta){const [y,m]=ym.split('-').map(Number);const d=new Date(y,m-1+delta,1);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`}
function daysInMonth(ym){const [y,m]=ym.split('-').map(Number);return new Date(y,m,0).getDate()}
function clampDay(ym,day){return Math.min(Math.max(1,Number(day||1)),daysInMonth(ym))}
function dateForRelation(billingMonth,relation,day){const ym=addMonths(billingMonth,Number(relation));return `${ym}-${String(clampDay(ym,day)).padStart(2,'0')}`}
function cycleRange(card,billingMonth){
  const change=card?.paymentChange4806;
  if(change?.firstBillingMonth && /^\d{4}-\d{2}$/.test(change.firstBillingMonth)){
    if(billingMonth<change.firstBillingMonth){
      const prior=change.old||card;
      return {start:dateForRelation(billingMonth,prior.cycleStartRelation??-1,prior.cycleStartDay??1),end:dateForRelation(billingMonth,prior.cycleEndRelation??-1,prior.cycleEndDay??31)};
    }
    if(billingMonth===change.firstBillingMonth){
      return {start:change.firstCycleStart,end:change.firstCycleEnd};
    }
  }
  return {start:dateForRelation(billingMonth,card.cycleStartRelation??-1,card.cycleStartDay??1),end:dateForRelation(billingMonth,card.cycleEndRelation??-1,card.cycleEndDay??31)};
}
function cardPaymentDayForMonth4806(card,billingMonth){
  const change=card?.paymentChange4806;
  return Number(change?.firstBillingMonth&&billingMonth<change.firstBillingMonth?change.old?.paymentDay:card?.paymentDay)||1;
}
function cardPaymentDateForMonth4806(card,billingMonth){
  if(!/^\d{4}-\d{2}$/.test(String(billingMonth||'')))return '';
  const change=card?.paymentChange4806;
  if(change?.firstBillingMonth===billingMonth&&/^\d{4}-\d{2}-\d{2}$/.test(change.firstDueDate||''))return change.firstDueDate;
  return `${billingMonth}-${String(clampDay(billingMonth,cardPaymentDayForMonth4806(card,billingMonth))).padStart(2,'0')}`;
}
function calcBillingMonth(date,card){const purchaseMonth=date.slice(0,7);for(let i=-1;i<=7;i++){const bm=addMonths(purchaseMonth,i),r=cycleRange(card,bm);if(date>=r.start&&date<=r.end)return bm}return addMonths(purchaseMonth,1)}
function splitAmounts(total,count){const n=Math.max(1,Number(count||1)),base=Math.floor(Number(total)/n),rem=Number(total)-base*n;return Array.from({length:n},(_,i)=>base+(i<rem?1:0))}
function makeSchedules(date,card,total,count,old=[]){const first=calcBillingMonth(date,card),parts=splitAmounts(total,count);return parts.map((amount,i)=>{const prev=old.find(x=>x.scheduleIndex===i)||old.find(x=>x.billingMonth===addMonths(first,i));return {scheduleIndex:i,billingMonth:addMonths(first,i),amount,paid:Boolean(prev?.paid),paidDate:prev?.paidDate||'',paidAccountId:prev?.paidAccountId||''}})}
function categoryPath(major,sub){return [major,sub].filter(Boolean).join(' › ')||'미분류'}
function safeColor(v,fallback='#5b6df6'){return /^#[0-9a-f]{6}$/i.test(String(v||''))?v:fallback}
function iconForCategory(type,name=''){const n=String(name);const pairs=[['식','🍽️'],['생활','🏠'],['육아','🧸'],['교육','📚'],['교통','🚗'],['의료','🏥'],['보험','🛡️'],['쇼핑','🛍️'],['여가','🎈'],['여행','✈️'],['근로','💼'],['급여','💼'],['사업','🧾'],['금융','📈'],['지원','🎁'],['환급','🎁']];return pairs.find(([k])=>n.includes(k))?.[1]||(type==='income'?'💰':'📌')}
function categoryDisplay(major,sub,majorId=''){const icon=categoryById(majorId)?.icon||iconForCategory('expense',major);return `${icon} ${categoryPath(major,sub)}`}
const ICON_OPTIONS=['🍽️','🏠','🧸','📚','🚗','🏥','🛡️','🛍️','🎈','✈️','💼','🧾','📈','🎁','💰','💳','📱','🏡','🐾','💡','📌'];
function relLabel(v){return Number(v)===-2?'전전월':Number(v)===-1?'전월':'결제월'}
function accountById(id){return state.accounts.find(a=>a.id===id)}
function activeAccounts4823(){return (state.accounts||[]).filter(a=>a.archived4823!==true)}
function cardById(id){return state.cards.find(c=>c.id===id)}
function purchaseById(id){return state.purchases.find(p=>p.id===id)}
function categoryById(id){return state.categories.find(c=>c.id===id)}
function subById(major,id){return major?.children?.find(s=>s.id===id)}

function legacyCategory(type,label){
  const name=String(label||'기타').trim();
  const expenseMap={식비:['식비','미분류'],생활비:['생활','미분류'],생활:['생활','미분류'],육아:['육아·교육','육아용품'],교육:['육아·교육','교육비'],교통:['교통','미분류'],의료:['의료·보험','병원·약국'],보험:['의료·보험','보험료'],쇼핑:['쇼핑','미분류'],여가:['여가','미분류'],주거:['생활','관리비'],기타:['기타','미분류']};
  const incomeMap={급여:['근로소득','급여'],성과급:['근로소득','성과급'],사업소득:['사업·부수입','사업소득'],용돈:['기타소득','용돈'],이자:['금융소득','이자'],배당:['금융소득','배당'],기타:['기타소득','미분류']};
  return (type==='income'?incomeMap[name]:expenseMap[name])||[type==='income'?'기타소득':'기타',name||'미분류'];
}
function findCategoryIds(categories,type,majorName,subName){const major=categories.find(c=>c.type===type&&c.name===majorName),sub=major?.children?.find(s=>s.name===subName);return {majorCategoryId:major?.id||'',subCategoryId:sub?.id||''}}
function normalizeState(raw){
  const categories=Array.isArray(raw?.categories)&&raw.categories.length?raw.categories.map(c=>({id:c.id||uid('cat'),type:c.type==='income'?'income':'expense',icon:c.icon||iconForCategory(c.type,c.name),name:c.name||'미분류',children:Array.isArray(c.children)?c.children.map(s=>({id:s.id||uid('sub'),name:s.name||'미분류'})):[]})):defaultCategories();
  if(!categories.some(c=>c.type==='expense'&&c.children?.some(x=>x.name==='대여금')))categories.push({id:uid('cat-expense'),type:'expense',icon:'💸',name:'금전거래',children:[{id:uid('sub'),name:'대여금'},{id:uid('sub'),name:'차입금 상환'}]});
  if(!categories.some(c=>c.type==='income'&&c.children?.some(x=>x.name==='차입금')))categories.push({id:uid('cat-income'),type:'income',icon:'🤝',name:'금전거래',children:[{id:uid('sub'),name:'차입금'},{id:uid('sub'),name:'대여금 회수'}]});
  const accounts=(Array.isArray(raw?.accounts)?raw.accounts:[]).map((a,i)=>({...a,id:a.id||uid('acc'),name:a.name||'통장',bank:a.bank||'',initialBalance:Number(a.initialBalance||0),accountType:['checking','savings','deposit','cma','overdraft'].includes(a.accountType)?a.accountType:'checking',overdraftLimit:Math.max(0,Number(a.overdraftLimit||0)),overdraftInterestAmount:Math.max(0,Number(a.overdraftInterestAmount||0)),overdraftInterestDay:Math.min(31,Math.max(1,Number(a.overdraftInterestDay||1))),overdraftInterestStartMonth:a.overdraftInterestStartMonth||'',overdraftInterestRecurringId:a.overdraftInterestRecurringId||'',memo:a.memo||'',color:safeColor(a.color,['#5b6df6','#16855a','#d97706','#8b5cf6'][i%4])}));
  const cards=(Array.isArray(raw?.cards)?raw.cards:[]).map((c,i)=>({...c,id:c.id||uid('card'),name:c.name||'카드',paymentDay:Number(c.paymentDay||14),accountId:c.accountId||'',color:safeColor(c.color,['#374151','#d9485f','#1d6bd1','#6842b7'][i%4]),cycleStartRelation:Number(c.cycleStartRelation??-1),cycleStartDay:Number(c.cycleStartDay||1),cycleEndRelation:Number(c.cycleEndRelation??-1),cycleEndDay:Number(c.cycleEndDay||31),cardType:c.cardType==='debit'?'debit':'credit'}));
  const purchases=(Array.isArray(raw?.purchases)?raw.purchases:[]).map(p=>{
    const [major,sub]=p.majorCategory?[p.majorCategory,p.subCategory||'미분류']:legacyCategory('expense',p.category);const ids=p.majorCategoryId?{majorCategoryId:p.majorCategoryId,subCategoryId:p.subCategoryId||''}:findCategoryIds(categories,'expense',major,sub);
    return {...p,id:p.id||uid('pur'),date:p.date||today(),merchant:p.merchant||'사용처',totalAmount:Number(p.totalAmount??p.amount??0),installmentMonths:Number(p.installmentMonths||1),majorCategory:major,subCategory:sub,...ids,memo:p.memo||'',schedules:Array.isArray(p.schedules)?p.schedules:[],recurringOverride:Boolean(p.recurringOverride),budgetSource:p.budgetSource||'personal'};
  });
  const cashflows=(Array.isArray(raw?.cashflows)?raw.cashflows:[]).map(f=>{
    if(f.type==='transfer')return {...f,id:f.id||uid('flow'),majorCategory:'',subCategory:'',majorCategoryId:'',subCategoryId:'',memo:f.memo||'',amount:Number(f.amount||0)};
    if(f.type==='deposit'||f.type==='withdrawal')return {...f,id:f.id||uid('flow'),type:f.type,memo:f.memo||'',amount:Number(f.amount||0)};
    // 예정소득은 실제 소득으로 확정되기 전까지 별도 타입을 그대로 보존합니다.
    // 이전 버전에서 normalizeState가 income 이외의 값을 expense로 강제해
    // planned_income이 지출로 되돌아가던 문제를 여기서 함께 복구합니다.
    const plannedIncome=
      f.type==='planned_income'||
      (f.plannedIncome436===true&&f.plannedIncomeCompleted436!==true);
    const categoryType=plannedIncome||f.type==='income'?'income':'expense';
    const type=plannedIncome?'planned_income':categoryType;
    const [major,sub]=f.majorCategory?[f.majorCategory,f.subCategory||'미분류']:legacyCategory(categoryType,f.category);
    const ids=f.majorCategoryId?{majorCategoryId:f.majorCategoryId,subCategoryId:f.subCategoryId||''}:findCategoryIds(categories,categoryType,major,sub);
    return {
      ...f,
      id:f.id||uid('flow'),
      type,
      majorCategory:major,
      subCategory:sub,
      ...ids,
      memo:f.memo||'',
      amount:Number(f.amount||0),
      ...(plannedIncome?{plannedIncome436:true,excludeFromIncome:true}:{})
    };
  });
  const recurringItems=(Array.isArray(raw?.recurringItems)?raw.recurringItems:[]).map(r=>({id:r.id||uid('rec'),type:['income','expense','savings'].includes(r.type)?r.type:'expense',paymentMethod:r.type==='income'?'account':(r.type==='savings'?'transfer':(r.paymentMethod==='card'?'card':'account')),accountId:r.accountId||'',targetAccountId:r.targetAccountId||'',purposeFundId:r.purposeFundId||'',cardId:r.cardId||'',description:r.description||'고정항목',amount:Number(r.amount||0),cardPerformanceAmount471:Math.max(0,Number(r.cardPerformanceAmount471??r.amount??0)),day:Math.min(31,Math.max(1,Number(r.day||1))),startMonth:r.startMonth||currentMonth(),endMonth:r.endMonth||'',active:r.active!==false,majorCategoryId:r.majorCategoryId||'',subCategoryId:r.subCategoryId||'',majorCategory:r.majorCategory||'',subCategory:r.subCategory||'',memo:r.memo||'',autoPausedByLoanClose4717:r.autoPausedByLoanClose4717===true,activeBeforeLoanClose4717:r.activeBeforeLoanClose4717!==false}));
  const recurringSkips=Array.isArray(raw?.recurringSkips)?raw.recurringSkips:[];const monthlyBudgets=raw?.monthlyBudgets&&typeof raw.monthlyBudgets==='object'?raw.monthlyBudgets:{};const purposeFunds=(Array.isArray(raw?.purposeFunds)?raw.purposeFunds:[]).map(f=>({id:f.id||uid('fund'),name:f.name||'목적자금',monthlyAmount:Number(f.monthlyAmount||0),targetAmount:Number(f.targetAmount||0),openingSaved:Number(f.openingSaved||0),startMonth:f.startMonth||currentMonth(),carryover:f.carryover==='reset'?'reset':'carry',provider:f.provider||'',memo:f.memo||'',active:f.active!==false}));
  const debts=(Array.isArray(raw?.debts)?raw.debts:[]).map(d=>({id:d.id||uid('debt'),type:d.type==='payable'?'payable':'receivable',person:d.person||'상대방',title:d.title||'금전거래',amount:Number(d.amount||0),originalAmount:Number(d.originalAmount??d.amount??0),date:d.date||today(),dueDate:d.dueDate||'',memo:d.memo||'',payments:Array.isArray(d.payments)?d.payments:[],waivedAmount:Number(d.waivedAmount||0),budgetWriteoffAmount478:Number(d.budgetWriteoffAmount478||0),budgetWriteoffDate478:d.budgetWriteoffDate478||'',closedReason:d.closedReason||'',closedDate:d.closedDate||'',sourceCashflowId:d.sourceCashflowId||'',purposeFundId:d.purposeFundId||'',purposeMonth:d.purposeMonth||'',autoPurposeReceivable:Boolean(d.autoPurposeReceivable),autoExpenseReceivable4724:Boolean(d.autoExpenseReceivable4724),sourceExpenseCashflowId4724:d.sourceExpenseCashflowId4724||''}));
  cashflows.forEach(f=>{if(f.recurringItemId&&f.settled===undefined)f.settled=false});
  const loans=(Array.isArray(raw?.loans)?raw.loans:[]).map(l=>({id:l.id||uid('loan'),name:l.name||'대출',loanType:l.loanType||'general',bank:l.bank||'',balance:Number(l.balance||0),interestAmount:Number(l.interestAmount||0),interestDay:Number(l.interestDay||1),interestStartMonth:l.interestStartMonth||l.startDate?.slice(0,7)||'',interestAccountId:l.interestAccountId||'',startDate:l.startDate||'',memo:l.memo||'',active:l.active!==false,recurringItemId:l.recurringItemId||'',autoClosedByRepayment4717:l.autoClosedByRepayment4717===true,activeBeforeAutoClose4717:l.activeBeforeAutoClose4717!==false}));
  const purposeFundingStatus=raw?.purposeFundingStatus&&typeof raw.purposeFundingStatus==='object'?{...raw.purposeFundingStatus}:{};
  // 49차(landmine): sanitizeState27이 version=13을 쓰므로 정규화 결과도 항상 13으로 맞춥니다.
  // 12로 돌려놓으면 statesEqual411(state, normalizeState(state))가 늘 false가 되어 저장 반영(에코)마다 전체 재렌더가 한 번씩 더 돌았습니다.
  return {...(raw&&typeof raw==='object'?raw:{}),version:13,categories,accounts,cards,purchases,cashflows,recurringItems,recurringSkips,monthlyBudgets,debts,purposeFunds,loans,purposeFundingStatus,
    favorites:Array.isArray(raw?.favorites)?raw.favorites:[],
    preferences:{darkMode:Boolean(raw?.preferences?.darkMode),lastSearch:raw?.preferences?.lastSearch||'',tabOrder:Array.isArray(raw?.preferences?.tabOrder)?raw.preferences.tabOrder:[]}
  };
}
function migrateV1(old){
  const base=emptyState();
  base.cards=(old.cards||[]).map(c=>({...c,accountId:'',cycleStartRelation:-1,cycleStartDay:1,cycleEndRelation:-1,cycleEndDay:31}));
  base.purchases=(old.transactions||[]).map(t=>{const card=base.cards.find(c=>c.id===t.cardId)||base.cards[0];const [major,sub]=legacyCategory('expense',t.category);const ids=findCategoryIds(base.categories,'expense',major,sub);const amount=Number(t.amount||0),n=Number(String(t.installment||'1').replace(/\D/g,''))||1;return {id:t.id||uid('pur'),date:t.date,cardId:t.cardId,merchant:t.merchant,totalAmount:amount,installmentMonths:n,majorCategory:major,subCategory:sub,...ids,memo:t.memo||'',schedules:card?makeSchedules(t.date,card,amount,n,[]):[]}});
  base.monthlyBudgets={};return base;
}
function loadState(){try{const v=JSON.parse(localStorage.getItem(STORE_KEY));if(v)return normalizeState(v)}catch(e){}try{const old=JSON.parse(localStorage.getItem(OLD_KEY));if(old)return migrateV1(old)}catch(e){}return emptyState()}
let state=loadState();
function maxMonth(a,b){return !a?b:!b?a:(a>b?a:b)}
function selectedTargetMonth(){let m=currentMonth();['mainMonth','purchaseMonthFilter','billingMonthFilter','ledgerMonthFilter','statsMonth'].forEach(id=>{const el=document.getElementById(id);if(el?.value)m=maxMonth(m,el.value)});const mode=document.getElementById('statsPeriodMode')?.value;if(mode==='year'){const y=document.getElementById('statsYear')?.value;if(y)m=maxMonth(m,`${y}-12`)}if(mode==='custom'){const e=document.getElementById('statsEnd')?.value;if(e)m=maxMonth(m,e.slice(0,7))}return m}
function recurringDate(item,month){return `${month}-${String(clampDay(month,item.day)).padStart(2,'0')}`}
function recurringSkipKey(itemId,month){return `${itemId}|${month}`}
function syncRecurringCashflows(targetMonth=currentMonth()){
  state.recurringItems=Array.isArray(state.recurringItems)?state.recurringItems:[];state.debts=Array.isArray(state.debts)?state.debts:[];state.recurringSkips=Array.isArray(state.recurringSkips)?state.recurringSkips:[];state.monthlyBudgets=state.monthlyBudgets||{};
  let changed=false;const itemMap=new Map(state.recurringItems.map(r=>[r.id,r]));
  state.cashflows=state.cashflows.filter(f=>{if(!f.recurringItemId||f.recurringOverride)return true;const item=itemMap.get(f.recurringItemId),month=f.recurringMonth||f.date?.slice(0,7);if(!item||item.paymentMethod==='card'){if(month<currentMonth())return true;changed=true;return false}const inRange=month>=item.startMonth&&(!item.endMonth||month<=item.endMonth);if(!inRange){if(month<currentMonth())return true;changed=true;return false}if(!item.active&&f.date>today()){changed=true;return false}return true});
  state.purchases=state.purchases.filter(p=>{if(!p.recurringItemId||p.recurringOverride)return true;const item=itemMap.get(p.recurringItemId),month=p.recurringMonth||p.date?.slice(0,7);if(!item||item.paymentMethod!=='card'){if(month<currentMonth())return true;changed=true;return false}const inRange=month>=item.startMonth&&(!item.endMonth||month<=item.endMonth);if(!inRange){if(month<currentMonth())return true;changed=true;return false}if(!item.active&&p.date>today()){changed=true;return false}return true});
  // 48.45: lookup recurring rows by exact item/month, rather than scanning all history for each month.
  const indexRecurring4843=rows=>{const index=new Map();for(const row of rows){let months=index.get(row.recurringItemId);if(!months){months=new Map();index.set(row.recurringItemId,months);}if(!months.has(row.recurringMonth))months.set(row.recurringMonth,row);}return index;};
  const purchaseIndex4843=indexRecurring4843(state.purchases),cashIndex4843=indexRecurring4843(state.cashflows),skipIndex4843=new Set(state.recurringSkips);
  const addRecurring4843=(index,row)=>{let months=index.get(row.recurringItemId);if(!months){months=new Map();index.set(row.recurringItemId,months);}if(!months.has(row.recurringMonth))months.set(row.recurringMonth,row);};
  for(const item of state.recurringItems){if(!item.active)continue;let month=item.startMonth||currentMonth();const limit=item.endMonth&&item.endMonth<targetMonth?item.endMonth:targetMonth;let guard=0;while(month<=limit&&guard++<600){const key=recurringSkipKey(item.id,month);if(!skipIndex4843.has(key)){const date=recurringDate(item,month);if(item.type==='expense'&&item.paymentMethod==='card'){const card=cardById(item.cardId);if(card){let p=purchaseIndex4843.get(item.id)?.get(month);const appliedAmount=p?.recurringAmountAdjusted?Number(p.totalAmount||0):Number(item.amount);const scheduledDate410=p?.recurringScheduledDate410||date;const effectiveDate410=p?.recurringSettled&&p?.recurringSettledDate?p.recurringSettledDate:date;const data={date:effectiveDate410,cardId:card.id,merchant:item.description,totalAmount:appliedAmount,installmentMonths:1,majorCategoryId:item.majorCategoryId,subCategoryId:item.subCategoryId,majorCategory:item.majorCategory,subCategory:item.subCategory,memo:item.memo||'',recurringItemId:item.id,recurringMonth:month,generatedByRecurring:true,recurringOverride:false,recurringScheduledDate410:scheduledDate410,cardPerformanceAmount471:(p?.cardPerformanceAmountAdjusted471===true)?Math.max(0,Number(p.cardPerformanceAmount471||0)):Math.max(0,Number(item.cardPerformanceAmount471??item.amount??appliedAmount)),cardPerformanceAmountAdjusted471:Boolean(p?.cardPerformanceAmountAdjusted471)};if(!p){const created={id:uid('pur'),...data,schedules:makeSchedules(effectiveDate410,card,appliedAmount,1,[])};state.purchases.push(created);addRecurring4843(purchaseIndex4843,created);changed=true}else if(!p.recurringOverride&&month>=currentMonth()){const before=JSON.stringify(p),oldSchedules=p.schedules||[];Object.assign(p,data);p.date=p.recurringSettled&&p.recurringSettledDate?p.recurringSettledDate:date;p.schedules=makeSchedules(p.date,card,appliedAmount,1,oldSchedules);if(JSON.stringify(p)!==before)changed=true}}}else{let f=cashIndex4843.get(item.id)?.get(month);const appliedAmount=f?.recurringAmountAdjusted?Number(f.amount||0):Number(item.amount);const scheduledDate410=f?.recurringScheduledDate410||date;const effectiveDate410=f?.settled&&f?.settledDate?f.settledDate:date;const data={type:item.type,date:effectiveDate410,accountId:item.accountId,targetAccountId:'',description:item.description,amount:appliedAmount,majorCategoryId:item.majorCategoryId,subCategoryId:item.subCategoryId,majorCategory:item.majorCategory,subCategory:item.subCategory,memo:item.memo||'',recurringItemId:item.id,recurringMonth:month,generatedByRecurring:true,recurringOverride:false,recurringScheduledDate410:scheduledDate410};if(!f){const created={id:uid('flow'),...data,settled:false,settledDate:'',settledAccountId:item.accountId||'',settledAmount:appliedAmount};state.cashflows.push(created);addRecurring4843(cashIndex4843,created);changed=true}else if(!f.recurringOverride&&month>=currentMonth()){const before=JSON.stringify(f);const keep={settled:Boolean(f.settled),settledDate:f.settledDate||'',settledAccountId:f.settledAccountId||f.accountId||'',settledAmount:Number(f.settledAmount||f.amount),recurringScheduledDate410:f.recurringScheduledDate410||date};Object.assign(f,data,keep);f.date=f.settled&&f.settledDate?f.settledDate:date;if(JSON.stringify(f)!==before)changed=true}}}month=addMonths(month,1)}}
  return changed
}
function saveState(){bumpCalcEpoch4846();syncRecurringCashflows(selectedTargetMonth());safeStateLocalWrite476();renderAll();scheduleCloudSave()}

function openDialog(id){const d=document.getElementById(id);if(!d)return;try{if(typeof d.showModal==='function'){if(!d.open)d.showModal()}else{d.setAttribute('open','');d.style.display='block'}}catch(err){console.error('dialog open failed',id,err);d.setAttribute('open','');d.style.display='block'}}
function closeDialog(id){const d=document.getElementById(id);if(!d)return;try{if(d.open&&typeof d.close==='function')d.close();else{d.removeAttribute('open');d.style.display='none'}}catch(err){d.removeAttribute('open');d.style.display='none'}}
function setupDialogBehavior(){
  document.querySelectorAll('dialog').forEach(d=>{d.addEventListener('click',e=>{if(e.target!==d)return;const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()})});
  // 49차(landmine): 페이지 로드 뒤에 동적으로 만들어진 모달(카드취소·회수불가·여행정산 등)에도
  // 바깥(배경)을 눌러 닫는 기존 동작이 똑같이 적용되도록 문서 전체에서 한 번만 위임합니다.
  if(!setupDialogBehavior.delegated){
    setupDialogBehavior.delegated=true;
    document.addEventListener('click',e=>{
      const d=e.target;
      if(!d||d.tagName!=='DIALOG'||!d.open||typeof d.close!=='function')return;
      const r=d.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom){try{d.close()}catch(error){}}
    });
  }
}
function openQuickMenu(){showQuickMenuRoot4741();openDialog('quickModal')}
function closeQuickAnd(fn){closeDialog('quickModal');setTimeout(fn,0)}
const TAB_INFO={dashboard:['홈','전체 현황을 확인하는 화면입니다.'],purchases:['카드 사용','카드 사용 내역을 입력하고 확인합니다.'],payments:['카드','카드목록과 결제예정액, 카드별 실적을 관리합니다.'],accounts:['통장','통장목록과 통장별 거래내역을 관리합니다.'],recurring:['고정수입·지출','반복되는 고정항목을 관리합니다.'],debts:['받을 돈·줄 돈','대여금과 차입금을 관리합니다.'],budget:['예산','생활비 예산과 목적자금을 관리합니다.'],statistics:['분류·통계','분류별 소비와 기간 통계를 확인합니다.'],cards:['카드 관리','신용카드와 체크카드를 관리합니다.'],smart:['검색·자산비서','전체 검색과 자산 분석을 확인합니다.'],settings:['백업·설정','백업과 앱 설정을 관리합니다.']};
function switchTab(id){document.querySelectorAll('.panel').forEach(p=>p.classList.toggle('active',p.id===id));document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===id));const info=TAB_INFO[id]||[id,''];const t=document.getElementById('activeViewTitle'),d=document.getElementById('activeViewDesc');if(t)t.textContent=info[0];if(d)d.textContent=info[1];const activeMobile=document.querySelector('.bottom-nav [data-tab="'+id+'"]');if(activeMobile)requestAnimationFrame(()=>activeMobile.scrollIntoView({behavior:'smooth',block:'nearest',inline:'center'}));window.scrollTo({top:0,behavior:'smooth'});if(id==='statistics')renderStatistics()}
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>switchTab(b.dataset.tab)));
function setCurrentMonth(){const m=currentMonth();['mainMonth','purchaseMonthFilter','billingMonthFilter','statsMonth'].forEach(id=>{const el=document.getElementById(id);if(el)el.value=m});renderAll()}
function setMonthlyBudget(month){const m=month||document.getElementById('mainMonth').value||currentMonth(),s=monthSummary(m),v=prompt(`${m} 예산 기준액을 입력하세요. 빈칸으로 저장하면 해당 월 소득을 자동 기준으로 사용합니다.`,s.hasBudget?String(state.monthlyBudgets[m]||0):String(s.income));if(v===null)return;if(String(v).trim()==='')delete state.monthlyBudgets[m];else{const n=Number(String(v).replace(/,/g,''));if(!Number.isFinite(n)||n<0){alert('0 이상의 숫자로 입력해주세요.');return}state.monthlyBudgets[m]=n}saveState()}

function allSchedules(){const rows=[];state.purchases.forEach(p=>p.schedules.forEach((s,i)=>rows.push({...s,scheduleIndex:i,purchase:p,card:cardById(p.cardId)})));return rows}
function accountBalance(id){let total=Number(accountById(id)?.initialBalance||0);state.cashflows.forEach(f=>{if(f.recurringItemId&&!f.recurringOverride){if(!f.settled||(f.settledDate||'')>today())return;const amt=Number(f.settledAmount||f.amount||0),aid=f.settledAccountId||f.accountId;if(aid!==id)return;total+=f.type==='income'?amt:-amt;return}if((f.date||'')>today())return;const amt=Number(f.amount||0);if(f.type==='income'&&f.accountId===id)total+=amt;if(f.type==='expense'&&f.accountId===id)total-=amt;if(f.type==='transfer'){if(f.accountId===id)total-=amt;if(f.targetAccountId===id)total+=amt}});allSchedules().forEach(s=>{if(s.paid&&s.paidAccountId===id&&(s.paidDate||'')<=today())total-=Number(s.amount)});return total}
function monthSummary(month){const income=state.cashflows.filter(f=>f.type==='income'&&f.date.startsWith(month)).reduce((x,f)=>x+Number(f.amount),0);const direct=state.cashflows.filter(f=>f.type==='expense'&&f.date.startsWith(month)).reduce((x,f)=>x+Number(f.amount),0);const cardConsumption=state.purchases.filter(p=>p.date.startsWith(month)).reduce((x,p)=>x+Number(p.totalAmount),0);const cardDue=allSchedules().filter(s=>s.billingMonth===month).reduce((x,s)=>x+Number(s.amount),0);const cardPaid=allSchedules().filter(s=>s.paid&&(s.paidDate||'').startsWith(month)).reduce((x,s)=>x+Number(s.amount),0);const hasBudget=Object.prototype.hasOwnProperty.call(state.monthlyBudgets||{},month),budgetBase=hasBudget?Number(state.monthlyBudgets[month]||0):income,remainingBudget=budgetBase-direct-cardDue;return {income,direct,cardConsumption,consumption:direct+cardConsumption,cardDue,cardPaid,net:income-direct-cardPaid,hasBudget,budgetBase,remainingBudget}}

function categoriesOf(type){return state.categories.filter(c=>c.type===type)}
function fillMajorSelect(el,type,selected='',includeAll=false){const old=selected||el.value;el.innerHTML=(includeAll?'<option value="">모든 대분류</option>':'')+categoriesOf(type).map(c=>`<option value="${c.id}">${esc(c.icon||iconForCategory(c.type,c.name))} ${esc(c.name)}</option>`).join('');if(old&&[...el.options].some(o=>o.value===old))el.value=old}
function fillSubSelect(el,type,majorId,selected='',includeAll=false){const major=categoryById(majorId);const old=selected||el.value;el.innerHTML=(includeAll?'<option value="">모든 소분류</option>':'')+(major?.children||[]).map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('');if(old&&[...el.options].some(o=>o.value===old))el.value=old}
function selectedCategory(majorEl,subEl){const major=categoryById(majorEl.value),sub=subById(major,subEl.value);if(!major||!sub)return null;return {majorCategoryId:major.id,subCategoryId:sub.id,majorCategory:major.name,subCategory:sub.name}}
function renderSelectors(){const cardOptions='<option value="">모든 카드</option>'+state.cards.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('');const pcf=document.getElementById('purchaseCardFilter'),pcKeep=pcf.value;pcf.innerHTML=cardOptions;pcf.value=pcKeep;const purchaseCard=document.getElementById('purchaseCard'),purchaseKeep=purchaseCard.value;purchaseCard.innerHTML=state.cards.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('');if(purchaseKeep)purchaseCard.value=purchaseKeep;const recurringCard=document.getElementById('recurringCard'),rcKeep=recurringCard?.value;if(recurringCard){recurringCard.innerHTML=state.cards.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('');if(rcKeep)recurringCard.value=rcKeep}const accountOptions=state.accounts.map(a=>`<option value="${a.id}">${esc(a.name)}${a.bank?' · '+esc(a.bank):''}</option>`).join('');['cardAccount','cashflowAccount','cashflowTarget','payAccount','recurringAccount'].forEach(id=>{const el=document.getElementById(id);if(!el)return;const keep=el.value;el.innerHTML=(id==='cardAccount'?'<option value="">출금 통장 미지정</option>':'')+accountOptions;if(keep)el.value=keep});const laf=document.getElementById('ledgerAccountFilter');if(laf){const lak=laf.value;laf.innerHTML='<option value="">모든 통장</option>'+accountOptions;if(lak)laf.value=lak}const pmf=document.getElementById('purchaseMajorFilter'),pmk=pmf.value;fillMajorSelect(pmf,'expense',pmk,true);fillSubSelect(document.getElementById('purchaseSubFilter'),'expense',pmf.value,document.getElementById('purchaseSubFilter').value,true)}

function renderAll(){if(syncRecurringCashflows(selectedTargetMonth()))safeStateLocalWrite476();renderSelectors();renderTop();renderPurchases();renderPayments();renderAccounts();renderRecurring();renderDebts();renderCards();renderBudget();renderCategoryManager();renderStatistics()}

// ===== 47.45차: 초기 로딩 전체렌더 1회로 통합 =====
// 과거 차수 스크립트가 파싱 중 renderAll()을 여러 번 호출하더라도
// DOM 구성이 끝날 때까지 기본 전체렌더는 보류하고 마지막 래퍼 체인으로 한 번만 실행합니다.
(function(){
  const baseRenderAll4743=renderAll;
  let bootReady4743=false;
  renderAll=function(){
    if(!bootReady4743){
      window.__bootRenderRequested4743=true;
      return;
    }
    return baseRenderAll4743();
  };
  window.__gateRenderAll4743=renderAll;
  window.__allowInitialRender4743=function(){
    if(bootReady4743)return;
    bootReady4743=true;
    setTimeout(()=>{
      try{
        if(typeof safeFinalRender407==='function')safeFinalRender407();
        else if(typeof renderAll==='function')renderAll();
      }catch(error){
        console.error('47.45 초기 렌더 오류',error);
        try{baseRenderAll4743()}catch(_){ }
        const splash=document.getElementById('appSplash');
        if(splash){splash.classList.add('hidden');splash.style.pointerEvents='none';}
      }
    },0);
  };
  document.addEventListener('DOMContentLoaded',()=>window.__allowInitialRender4743(),{once:true});
})();
function renderTop(){const m=document.getElementById('mainMonth').value||currentMonth(),s=monthSummary(m),personal=personalMonthExpense(m),budget=document.getElementById('budgetStat');const monthNumber=Number(m.split('-')[1])||new Date().getMonth()+1;const monthLabel=`${monthNumber}월`;document.getElementById('statBudgetLabel').textContent=`${monthLabel} 남은 예산`;document.getElementById('statIncomeLabel').textContent=`${monthLabel} 소득`;document.getElementById('statConsumptionLabel').textContent=`${monthLabel} 소비`;document.getElementById('statCardDueLabel').textContent=`${monthLabel} 카드 결제예정`;const personalRemaining=s.budgetBase-personal;document.getElementById('statBudget').textContent=(personalRemaining<0?'-':'')+won(Math.abs(personalRemaining));budget.classList.toggle('negative-budget',personalRemaining<0);document.getElementById('statBudgetSub').innerHTML=`예산 기준 ${won(s.budgetBase)} · 내 생활비 사용 ${won(personal)} · 목적자금 사용 ${won(state.purchases.filter(p=>p.date?.slice(0,7)===m&&(p.budgetSource||'personal')!=='personal').reduce((x,p)=>x+Number(p.totalAmount||0),0))} <button type="button" class="mini-link" onclick="setMonthlyBudget()">${s.hasBudget?'기준 수정':'기준 설정'}</button>`;document.getElementById('statIncome').textContent=won(s.income);document.getElementById('statConsumption').textContent=won(s.consumption);document.getElementById('statCardDue').textContent=won(s.cardDue)}
function accountCardHtml(a,manage=false){return `<div class="line-row"><div class="line-row-title"><span class="color-dot" style="background:${safeColor(a.color)}"></span>${esc(a.name)} <span class="badge card">${esc(a.bank||'통장')}</span></div><div class="line-row-value">${won(accountBalance(a.id))}</div><div class="line-row-meta">시작잔액 ${won(a.initialBalance)}${a.memo?` · ${esc(a.memo)}`:''}</div>${manage?`<div class="line-row-actions"><button type="button" class="small-btn" onclick="editAccount('${a.id}')">수정</button><button type="button" class="small-btn danger" onclick="deleteAccount('${a.id}')">삭제</button></div>`:'<div class="line-row-actions"></div>'}</div>`}
function filteredPurchases(){const m=document.getElementById('purchaseMonthFilter').value,card=document.getElementById('purchaseCardFilter').value,major=document.getElementById('purchaseMajorFilter').value,sub=document.getElementById('purchaseSubFilter').value,q=document.getElementById('purchaseSearch').value.trim().toLowerCase();return [...state.purchases].filter(p=>(!m||p.date.startsWith(m))&&(!card||p.cardId===card)&&(!major||p.majorCategoryId===major)&&(!sub||p.subCategoryId===sub)&&(!q||(p.merchant||'').toLowerCase().includes(q))).sort((a,b)=>b.date.localeCompare(a.date))}
function purchaseTableHtml(list){return `<div class="table-wrap"><table><thead><tr><th>사용일</th><th>카드</th><th>사용처</th><th>분류</th><th>구매금액</th><th>할부</th><th>결제예정</th><th>관리</th></tr></thead><tbody>${list.map(p=>{const card=cardById(p.cardId);return `<tr><td data-label="사용일">${p.date}</td><td data-label="카드"><span class="badge card" style="border-left:4px solid ${safeColor(card?.color,'#6b7280')}">${esc(card?.name||'삭제된 카드')}</span></td><td data-label="사용처"><b>${esc(p.merchant)}</b>${p.recurringItemId?'<div class="generated-note">매월 카드 자동반영</div>':''}${p.memo?`<div class="meta">${esc(p.memo)}</div>`:''}</td><td data-label="분류">${esc(categoryDisplay(p.majorCategory,p.subCategory,p.majorCategoryId))}</td><td data-label="구매금액" class="amount">${won(p.totalAmount)}</td><td data-label="할부">${p.installmentMonths>1?p.installmentMonths+'개월':'일시불'}</td><td data-label="결제예정"><div class="meta">${p.schedules.map((s,i)=>`${s.billingMonth} ${won(s.amount)}${s.paid?' ✓':''}`).join('<br>')}</div></td><td data-label="관리"><button type="button" class="small-btn" onclick="editPurchase('${p.id}')">수정</button> <button type="button" class="small-btn danger" onclick="deletePurchase('${p.id}')">삭제</button></td></tr>`}).join('')}</tbody></table></div>`}
function renderPurchases(){const rows=filteredPurchases();document.getElementById('purchaseTable').innerHTML=rows.length?purchaseTableHtml(rows):'<div class="empty">조건에 맞는 카드 사용기록이 없습니다.</div>'}
function renderPayments(){const bm=document.getElementById('billingMonthFilter').value||currentMonth();const groups=state.cards.map(card=>{const rows=allSchedules().filter(s=>s.card?.id===card.id&&s.billingMonth===bm);return {card,rows,total:rows.reduce((x,s)=>x+Number(s.amount),0),unpaid:rows.filter(s=>!s.paid).reduce((x,s)=>x+Number(s.amount),0)}}).filter(g=>g.rows.length);document.getElementById('paymentGroups').innerHTML=groups.length?groups.map(g=>{const r=cycleRange(g.card,bm);return `<div class="card-box entity-card" style="--item-color:${safeColor(g.card.color,'#6b7280')}"><div class="top"><strong class="entity-title"><span class="color-dot"></span>${esc(g.card.name)}</strong>${g.unpaid?'<span class="badge unpaid">출금 확인 필요</span>':'<span class="badge paid">납부 완료</span>'}</div><div class="money">${won(g.total)}</div><div class="meta">사용기간 ${r.start} ~ ${r.end}<br>결제일 매월 ${g.card.paymentDay}일 · 미확인 ${won(g.unpaid)}<br>출금통장 ${esc(accountById(g.card.accountId)?.name||'미지정')}</div><div class="actions" style="margin-top:12px">${g.unpaid?`<button type="button" class="small-btn primary" onclick="openPayModal('${g.card.id}','${bm}')">이 카드값 납부 완료</button>`:`<button type="button" class="small-btn" onclick="markGroupUnpaid('${g.card.id}','${bm}')">예정으로 되돌리기</button>`}</div><div style="margin-top:12px">${g.rows.map(s=>`<div class="meta" style="display:flex;justify-content:space-between;border-top:1px solid var(--line);padding:8px 0"><span>${esc(s.purchase.merchant)} · ${s.purchase.installmentMonths>1?(s.scheduleIndex+1)+'/'+s.purchase.installmentMonths+'회':'일시불'}</span><b>${won(s.amount)}</b></div>`).join('')}</div></div>`}).join(''):'<div class="empty">선택한 달에 결제예정인 카드값이 없습니다.</div>'}
function accountLedger(month,accountId=''){let rows=[];state.cashflows.forEach(f=>{if(!f.date.startsWith(month))return;if(accountId&&f.accountId!==accountId&&f.targetAccountId!==accountId)return;if(f.type==='income')rows.push({date:f.date,type:'income',title:f.description,category:categoryPath(f.majorCategory,f.subCategory),account:accountById(f.accountId)?.name||'',amount:Number(f.amount),id:f.id,editable:true,recurring:Boolean(f.recurringItemId)});if(f.type==='expense')rows.push({date:f.date,type:'expense',title:f.description,category:categoryPath(f.majorCategory,f.subCategory),account:accountById(f.accountId)?.name||'',amount:-Number(f.amount),id:f.id,editable:true,recurring:Boolean(f.recurringItemId)});if(f.type==='transfer'){if(!accountId||f.accountId===accountId)rows.push({date:f.date,type:'transfer',title:f.description||'통장 이체',category:'이체',account:`${accountById(f.accountId)?.name||''} → ${accountById(f.targetAccountId)?.name||''}`,amount:-Number(f.amount),id:f.id,editable:true});if(accountId&&f.targetAccountId===accountId)rows.push({date:f.date,type:'transfer',title:f.description||'통장 이체 입금',category:'이체',account:`${accountById(f.accountId)?.name||''} → ${accountById(f.targetAccountId)?.name||''}`,amount:Number(f.amount),id:f.id,editable:false})}});allSchedules().forEach(s=>{if(!s.paid||!(s.paidDate||'').startsWith(month))return;if(accountId&&s.paidAccountId!==accountId)return;rows.push({date:s.paidDate,type:'cardpay',title:`${s.card?.name||'카드'} 카드값 · ${s.purchase.merchant}`,category:'카드값 출금',account:accountById(s.paidAccountId)?.name||'미지정',amount:-Number(s.amount),editable:false})});return rows.sort((a,b)=>b.date.localeCompare(a.date))}
function renderAccounts(){const total=activeAccounts4823().reduce((x,a)=>x+accountBalance(a.id),0),totalCard=`<div class="card-box entity-card total-card" style="--item-color:#303744"><div class="top"><strong class="entity-title"><span class="color-dot"></span>전체 통장 잔액</strong><span class="badge card">합계</span></div><div class="money">${won(total)}</div><div class="meta">등록된 통장 ${state.accounts.length}개</div></div>`;document.getElementById('accountCards').innerHTML=totalCard+(state.accounts.length?state.accounts.map(a=>accountCardHtml(a,true)).join(''):'<div class="empty">통장을 등록해주세요.</div>');}
function cycleText(c){return `${relLabel(c.cycleStartRelation)} ${c.cycleStartDay}일 ~ ${relLabel(c.cycleEndRelation)} ${c.cycleEndDay}일 사용분`}
function recurringItemHtml(r){const method=r.type==='income'?'account':(r.paymentMethod||'account'),target=method==='card'?cardById(r.cardId):accountById(r.accountId),targetText=method==='card'?`카드 · ${target?.name||'미지정'}`:`통장 · ${target?.name||'미지정'}`;return `<div class="card-box entity-card" style="--item-color:${safeColor(target?.color,method==='card'?'#6b7280':'#5b6df6')}"><div class="top"><strong class="entity-title"><span class="color-dot"></span>${esc(r.description)}</strong><span class="badge ${r.type==='income'?'income':'expense'}">${r.type==='income'?'고정수입':'고정지출'}</span></div><div class="money">${won(r.amount)}</div><div class="meta">매월 ${r.day}일 · ${esc(targetText)}<br>${esc(categoryDisplay(r.majorCategory,r.subCategory,r.majorCategoryId))}<br>적용 ${r.startMonth} ~ ${r.endMonth||'종료 없음'}</div>${r.memo?`<div class="account-note">${esc(r.memo)}</div>`:''}<div class="recurring-status"><button type="button" class="small-btn ${r.active?'primary':''}" onclick="toggleRecurring('${r.id}')">${r.active?'ON · 자동반영 중':'OFF · 일시정지'}</button></div><div class="actions" style="margin-top:12px"><button type="button" class="small-btn" onclick="editRecurring('${r.id}')">수정</button><button type="button" class="small-btn danger" onclick="deleteRecurring('${r.id}')">삭제</button></div></div>`}
function populateRecurringFilters(){const target=document.getElementById('recurringTargetFilter'),major=document.getElementById('recurringMajorFilter'),sub=document.getElementById('recurringSubFilter');if(!target||!major||!sub)return;const tv=target.value,mv=major.value,sv=sub.value;const targets=[];state.accounts.forEach(a=>targets.push({id:'account:'+a.id,label:'통장 · '+a.name}));state.cards.forEach(c=>targets.push({id:'card:'+c.id,label:'카드 · '+c.name}));target.innerHTML='<option value="">모든 카드·통장</option>'+targets.map(x=>`<option value="${x.id}">${esc(x.label)}</option>`).join('');if([...target.options].some(o=>o.value===tv))target.value=tv;const cats=[...state.categories];major.innerHTML='<option value="">모든 대분류</option>'+cats.map(c=>`<option value="${c.id}">${esc(c.type==='income'?'소득 · ':'지출 · ')}${esc(c.name)}</option>`).join('');if([...major.options].some(o=>o.value===mv))major.value=mv;const selected=major.value?cats.find(c=>c.id===major.value):null;const subs=selected?selected.children:cats.flatMap(c=>c.children.map(ch=>({...ch,parent:c})));sub.innerHTML='<option value="">모든 소분류</option>'+subs.map(ch=>`<option value="${ch.id}">${selected?'':esc(ch.parent.type==='income'?'소득 · ':'지출 · ')+esc(ch.parent.name)+' · '}${esc(ch.name)}</option>`).join('');if([...sub.options].some(o=>o.value===sv))sub.value=sv}
function resetRecurringFilters(){['recurringTypeFilter','recurringStatusFilter','recurringMethodFilter','recurringTargetFilter','recurringMajorFilter','recurringSubFilter','recurringSearch'].forEach(id=>{const e=document.getElementById(id);if(e)e.value=''});populateRecurringFilters();renderRecurring()}
function renderNextRecurringSchedule(){const el=document.getElementById('nextRecurringSchedule'),label=document.getElementById('nextRecurringMonthLabel');if(!el)return;const base=document.getElementById('mainMonth')?.value||currentMonth(),m=addMonths(base,1);if(label)label.textContent=`${m}에 자동 등록될 사용 중 항목입니다.`;const rows=state.recurringItems.filter(r=>r.active&&r.startMonth<=m&&(!r.endMonth||r.endMonth>=m)).sort((a,b)=>a.day-b.day||a.description.localeCompare(b.description));el.innerHTML=rows.length?`<div class="table-wrap"><table><thead><tr><th>예정일</th><th>구분</th><th>항목</th><th>카드·통장</th><th>분류</th><th>금액</th></tr></thead><tbody>${rows.map(r=>{const method=r.type==='income'?'account':(r.paymentMethod||'account'),target=method==='card'?cardById(r.cardId):accountById(r.accountId);return `<tr><td>${m}-${String(Math.min(r.day,daysInMonth(m))).padStart(2,'0')}</td><td><span class="badge ${r.type==='income'?'income':'expense'}">${r.type==='income'?'수입':'지출'}</span></td><td>${esc(r.description)}</td><td>${method==='card'?'💳':'💰'} ${esc(target?.name||'미지정')}</td><td>${esc(categoryDisplay(r.majorCategory,r.subCategory,r.majorCategoryId))}</td><td class="amount">${won(r.amount)}</td></tr>`}).join('')}</tbody></table></div>`:'<div class="empty">다음 달에 자동 등록될 고정항목이 없습니다.</div>'}
function renderRecurring(){populateRecurringFilters();const type=document.getElementById('recurringTypeFilter')?.value||'',status=document.getElementById('recurringStatusFilter')?.value||'',method=document.getElementById('recurringMethodFilter')?.value||'',target=document.getElementById('recurringTargetFilter')?.value||'',major=document.getElementById('recurringMajorFilter')?.value||'',sub=document.getElementById('recurringSubFilter')?.value||'',q=(document.getElementById('recurringSearch')?.value||'').trim().toLowerCase();const filtered=state.recurringItems.filter(r=>{const rm=r.type==='income'?'account':(r.paymentMethod||'account');const rt=rm==='card'?'card:'+r.cardId:'account:'+r.accountId;return(!type||r.type===type)&&(!status||(status==='active'?r.active:!r.active))&&(!method||rm===method)&&(!target||rt===target)&&(!major||r.majorCategoryId===major)&&(!sub||r.subCategoryId===sub)&&(!q||`${r.description} ${r.memo||''} ${r.majorCategory||''} ${r.subCategory||''}`.toLowerCase().includes(q))}).sort((a,b)=>a.day-b.day||a.description.localeCompare(b.description));const incomes=filtered.filter(r=>r.type==='income'),expenses=filtered.filter(r=>r.type==='expense');const incomeEl=document.getElementById('recurringIncomeList'),expenseEl=document.getElementById('recurringExpenseList');if(incomeEl)incomeEl.innerHTML=incomes.length?incomes.map(recurringItemHtml).join(''):'<div class="empty">조건에 맞는 고정수입이 없습니다.</div>';if(expenseEl)expenseEl.innerHTML=expenses.length?expenses.map(recurringItemHtml).join(''):'<div class="empty">조건에 맞는 고정지출이 없습니다.</div>';document.getElementById('recurringIncomeSection').style.display=type==='expense'?'none':'block';document.getElementById('recurringExpenseSection').style.display=type==='income'?'none':'block';const inc=incomes.reduce((x,r)=>x+Number(r.amount||0),0),exp=expenses.reduce((x,r)=>x+Number(r.amount||0),0),net=inc-exp;document.getElementById('recurringIncomeCount').textContent=`${incomes.length}건`;document.getElementById('recurringExpenseCount').textContent=`${expenses.length}건`;document.getElementById('recurringFilteredCount').textContent=`${filtered.length}건`;document.getElementById('recurringFilteredIncome').textContent=won(inc);document.getElementById('recurringFilteredExpense').textContent=won(exp);document.getElementById('recurringFilteredNet').textContent=(net<0?'-':'')+won(Math.abs(net));document.getElementById('recurringFilteredNet').className=net<0?'negative':'positive';renderRecurringMonthlyStatus();renderNextRecurringSchedule()}
function setRecurringCategories(type,majorId='',subId=''){const major=document.getElementById('recurringMajor'),sub=document.getElementById('recurringSub');fillMajorSelect(major,type,majorId);fillSubSelect(sub,type,major.value,subId)}
function updateRecurringPreview(){const type=document.getElementById('recurringType').value,method=type==='income'?'account':document.getElementById('recurringPaymentMethod').value,day=document.getElementById('recurringDay').value||1,start=document.getElementById('recurringStartMonth').value||currentMonth(),end=document.getElementById('recurringEndMonth').value,active=document.getElementById('recurringActive').checked,target=method==='card'?cardById(document.getElementById('recurringCard').value):accountById(document.getElementById('recurringAccount').value);document.getElementById('recurringPreview').innerHTML=`<b>${type==='income'?'고정수입':'고정지출'}</b> · ${target?esc(target.name):method==='card'?'카드 미선택':'통장 미선택'} · ${start}부터 매월 ${day}일 자동반영${end?' · '+end+'까지':''}${active?'':' · 현재 일시정지'}`}
function updateRecurringPaymentUI(){const type=document.getElementById('recurringType').value,methodEl=document.getElementById('recurringPaymentMethod');if(type==='income'){methodEl.value='account';methodEl.disabled=true}else methodEl.disabled=false;const method=type==='income'?'account':methodEl.value,cardMode=method==='card';document.getElementById('recurringAccountWrap').style.display=cardMode?'none':'block';document.getElementById('recurringCardWrap').style.display=cardMode?'block':'none';document.getElementById('recurringAccount').required=!cardMode;document.getElementById('recurringCard').required=cardMode;updateRecurringPreview()}
function openRecurringModal(type='income'){if(type==='income'&&!state.accounts.length){alert('고정수입이 들어올 통장을 먼저 등록해주세요.');openAccountModal();return}if(type==='expense'&&!state.accounts.length&&!state.cards.length){alert('고정지출에 사용할 통장이나 카드를 먼저 등록해주세요.');return}if(!categoriesOf(type).some(c=>c.children.length)){alert(`${type==='income'?'소득':'지출'} 대분류와 소분류를 먼저 등록해주세요.`);switchTab('statistics');return}document.getElementById('recurringForm').reset();document.getElementById('recurringId').value='';document.getElementById('recurringType').value=type;document.getElementById('recurringPaymentMethod').value=state.accounts.length?'account':'card';document.getElementById('recurringDay').value=1;document.getElementById('recurringStartMonth').value=currentMonth();document.getElementById('recurringEndMonth').value='';document.getElementById('recurringActive').checked=true;document.getElementById('recurringCardPerformanceIncluded464').checked=true;renderSelectors();setRecurringCategories(type);document.getElementById('recurringModalTitle').textContent=type==='income'?'고정수입 등록':'고정지출 등록';updateRecurringPaymentUI();openDialog('recurringModal')}
function editRecurring(id){const r=state.recurringItems.find(x=>x.id===id);if(!r)return;document.getElementById('recurringForm').reset();document.getElementById('recurringId').value=r.id;document.getElementById('recurringType').value=r.type;document.getElementById('recurringPaymentMethod').value=r.type==='income'?'account':(r.paymentMethod||'account');document.getElementById('recurringDay').value=r.day;document.getElementById('recurringDescription').value=r.description;document.getElementById('recurringAmount').value=r.amount;document.getElementById('recurringStartMonth').value=r.startMonth;document.getElementById('recurringEndMonth').value=r.endMonth||'';document.getElementById('recurringActive').checked=r.active;document.getElementById('recurringCardPerformanceIncluded464').checked=r.cardPerformanceIncluded464!==false;document.getElementById('recurringMemo').value=r.memo||'';renderSelectors();document.getElementById('recurringAccount').value=r.accountId||'';document.getElementById('recurringCard').value=r.cardId||'';setRecurringCategories(r.type,r.majorCategoryId,r.subCategoryId);document.getElementById('recurringModalTitle').textContent=r.type==='income'?'고정수입 수정':'고정지출 수정';updateRecurringPaymentUI();openDialog('recurringModal')}
function toggleRecurring(id){const r=state.recurringItems.find(x=>x.id===id);if(!r)return;r.active=!r.active;saveState()}
function deleteRecurring(id){const r=state.recurringItems.find(x=>x.id===id);if(!r)return;document.getElementById('recurringDeleteId').value=id;document.getElementById('recurringDeleteMessage').innerHTML=`<b>${esc(r.description)}</b> 고정${r.type==='income'?'수입':'지출'}을 삭제할 때 이번 달 자동 반영분을 어떻게 처리할지 선택해주세요.`;openDialog('recurringDeleteModal')}
function detachRecurringRecord(record){delete record.recurringItemId;delete record.recurringMonth;delete record.generatedByRecurring;delete record.recurringOverride}
function confirmDeleteRecurring(removeCurrentMonth){const id=document.getElementById('recurringDeleteId').value,r=state.recurringItems.find(x=>x.id===id);if(!r)return;const month=document.getElementById('mainMonth')?.value||currentMonth();state.cashflows=state.cashflows.filter(f=>{if(f.recurringItemId!==id)return true;if(f.recurringMonth===month&&removeCurrentMonth)return false;if((f.recurringMonth||f.date.slice(0,7))>month)return false;detachRecurringRecord(f);return true});state.purchases=state.purchases.filter(p=>{if(p.recurringItemId!==id)return true;if(p.recurringMonth===month&&removeCurrentMonth)return false;if((p.recurringMonth||p.date.slice(0,7))>month)return false;detachRecurringRecord(p);return true});state.recurringItems=state.recurringItems.filter(x=>x.id!==id);state.recurringSkips=state.recurringSkips.filter(k=>!k.startsWith(id+'|'));closeDialog('recurringDeleteModal');saveState()}

function renderCards(){document.getElementById('cardList').innerHTML=state.cards.length?state.cards.map(c=>{const debit=c.cardType==='debit';return `<div class="card-box entity-card" style="--item-color:${safeColor(c.color,'#6b7280')}"><div class="top"><strong class="entity-title"><span class="color-dot"></span>${esc(c.name)}</strong><span class="badge card">${debit?'체크카드':c.paymentDay+'일 결제'}</span></div><div class="meta" style="margin-top:11px">${debit?'사용 즉시 통장 출금':cycleText(c)}<br>연결 통장: ${esc(accountById(c.accountId)?.name||'미지정')}<br>${Number(c.limit||0)?'월 한도: '+won(c.limit)+'<br>':''}${debit?'체크카드 누적 사용 '+won(state.purchases.filter(p=>p.cardId===c.id).reduce((x,p)=>x+Number(p.totalAmount),0)):'앞으로 남은 카드값: '+won(allSchedules().filter(s=>s.card?.id===c.id&&!s.paid).reduce((x,s)=>x+Number(s.amount),0))}${c.memo?'<br>메모: '+esc(c.memo):''}</div><div class="actions" style="margin-top:12px"><button type="button" class="small-btn" onclick="editCard('${c.id}')">수정</button><button type="button" class="small-btn danger" onclick="deleteCard('${c.id}')">삭제</button></div></div>`}).join(''):'<div class="empty">등록된 카드가 없습니다.</div>'}
function getStatsRange(){const mode=document.getElementById('statsPeriodMode').value;if(mode==='year'){const y=Number(document.getElementById('statsYear').value)||new Date().getFullYear();return {start:`${y}-01-01`,end:`${y}-12-31`,label:`${y}년`}}if(mode==='custom'){let start=document.getElementById('statsStart').value||today(),end=document.getElementById('statsEnd').value||today();if(start>end)[start,end]=[end,start];return {start,end,label:`${start} ~ ${end}`}}const ym=document.getElementById('statsMonth').value||currentMonth();return {start:`${ym}-01`,end:`${ym}-${String(daysInMonth(ym)).padStart(2,'0')}`,label:`${ym}`}}
function statsEntries(type,start,end){if(type==='income')return state.cashflows.filter(f=>f.type==='income'&&f.date>=start&&f.date<=end).map(f=>({date:f.date,major:f.majorCategory||'미분류',sub:f.subCategory||'미분류',icon:categoryById(f.majorCategoryId)?.icon||iconForCategory('income',f.majorCategory),amount:Number(f.amount),title:f.description,kind:'cashflow',id:f.id}));const purchases=state.purchases.filter(p=>p.date>=start&&p.date<=end).map(p=>({date:p.date,major:p.majorCategory||'미분류',sub:p.subCategory||'미분류',icon:categoryById(p.majorCategoryId)?.icon||iconForCategory('expense',p.majorCategory),amount:Number(p.totalAmount),title:p.merchant,kind:'purchase',id:p.id}));const direct=state.cashflows.filter(f=>f.type==='expense'&&f.date>=start&&f.date<=end).map(f=>({date:f.date,major:f.majorCategory||'미분류',sub:f.subCategory||'미분류',icon:categoryById(f.majorCategoryId)?.icon||iconForCategory('expense',f.majorCategory),amount:Number(f.amount),title:f.description,kind:'cashflow',id:f.id}));return [...purchases,...direct]}
function groupStats(entries){const majorMap=new Map();entries.forEach(e=>{if(!majorMap.has(e.major))majorMap.set(e.major,{name:e.major,icon:e.icon||'📌',amount:0,count:0,subs:new Map()});const m=majorMap.get(e.major);m.amount+=e.amount;m.count++;if(!m.subs.has(e.sub))m.subs.set(e.sub,{name:e.sub,amount:0,count:0,items:[]});const s=m.subs.get(e.sub);s.amount+=e.amount;s.count++;s.items.push(e)});return [...majorMap.values()].map(m=>({...m,subs:[...m.subs.values()].sort((a,b)=>b.amount-a.amount)})).sort((a,b)=>b.amount-a.amount)}
function chartHtml(groups,total,type){if(!groups.length)return '<div class="empty">이 기간의 내역이 없습니다.</div>';const mode=document.getElementById('statsChartType')?.value||'bar',palette=['#5b6df6','#16855a','#d97706','#d9485f','#1d6bd1','#8b5cf6','#64748b','#0f766e'];if(mode==='pie'){let angle=0;const segments=groups.map((g,i)=>{const start=angle,end=angle+(total?g.amount/total*360:0);angle=end;return `${palette[i%palette.length]} ${start}deg ${end}deg`}).join(',');return `<div class="donut-layout"><div class="donut" style="background:conic-gradient(${segments||'#eef0f5 0 360deg'})"><div class="donut-center"><span>합계</span><b>${won(total)}</b></div></div><div class="legend-list">${groups.map((g,i)=>`<div class="legend-row"><span class="legend-dot" style="background:${palette[i%palette.length]}"></span><span>${esc(g.icon)} ${esc(g.name)}</span><b>${total?Math.round(g.amount/total*100):0}% · ${won(g.amount)}</b></div>`).join('')}</div></div>`}const max=Math.max(...groups.map(g=>g.amount),1);return groups.map(g=>`<div class="bar-row"><div class="bar-label" title="${esc(g.name)}">${esc(g.icon)} ${esc(g.name)}</div><div class="bar-track"><div class="bar-fill ${type==='income'?'income':''}" style="width:${Math.max(2,g.amount/max*100)}%"></div></div><div class="bar-value">${won(g.amount)} · ${total?Math.round(g.amount/total*100):0}%</div></div>`).join('')}
function statsDetailHtml(expenseGroups,incomeGroups,expenseTotal,incomeTotal){const rows=[];expenseGroups.forEach(g=>g.subs.forEach(s=>rows.push({type:'소비',icon:g.icon,major:g.name,sub:s.name,count:s.count,amount:s.amount,rate:expenseTotal?s.amount/expenseTotal*100:0})));incomeGroups.forEach(g=>g.subs.forEach(s=>rows.push({type:'소득',icon:g.icon,major:g.name,sub:s.name,count:s.count,amount:s.amount,rate:incomeTotal?s.amount/incomeTotal*100:0})));if(!rows.length)return '<div class="empty">이 기간의 분류 통계가 없습니다.</div>';return `<div class="table-wrap"><table><thead><tr><th>구분</th><th>대분류</th><th>소분류</th><th>건수</th><th>금액</th><th>해당 구분 비중</th></tr></thead><tbody>${rows.map(r=>`<tr><td data-label="구분"><span class="badge ${r.type==='소득'?'income':'expense'}">${r.type}</span></td><td data-label="대분류">${esc(r.icon)} ${esc(r.major)}</td><td data-label="소분류">${esc(r.sub)}</td><td data-label="건수">${r.count}건</td><td data-label="금액" class="amount">${won(r.amount)}</td><td data-label="비중">${r.rate.toFixed(1)}%</td></tr>`).join('')}</tbody></table></div>`}
function updateStatsPeriodUI(){const mode=document.getElementById('statsPeriodMode').value;document.getElementById('statsMonth').style.display=mode==='month'?'block':'none';document.getElementById('statsYear').style.display=mode==='year'?'block':'none';document.getElementById('statsStart').style.display=mode==='custom'?'block':'none';document.getElementById('statsEnd').style.display=mode==='custom'?'block':'none';renderStatistics()}
function renderStatistics(){const r=getStatsRange(),incomeEntries=statsEntries('income',r.start,r.end),expenseEntries=statsEntries('expense',r.start,r.end),incomeTotal=incomeEntries.reduce((x,e)=>x+e.amount,0),expenseTotal=expenseEntries.reduce((x,e)=>x+e.amount,0),incomeGroups=groupStats(incomeEntries),expenseGroups=groupStats(expenseEntries),net=incomeTotal-expenseTotal;document.getElementById('statsPeriodLabel').textContent=`집계 기간: ${r.label}`;document.getElementById('statsIncome').textContent=won(incomeTotal);document.getElementById('statsExpense').textContent=won(expenseTotal);document.getElementById('statsNet').textContent=(net<0?'-':'')+won(Math.abs(net));document.getElementById('statsNet').className=net<0?'negative':'positive';document.getElementById('statsCount').textContent=expenseEntries.length+'건';document.getElementById('expenseChart').innerHTML=chartHtml(expenseGroups,expenseTotal,'expense');document.getElementById('incomeChart').innerHTML=chartHtml(incomeGroups,incomeTotal,'income');document.getElementById('statsDetail').innerHTML=statsDetailHtml(expenseGroups,incomeGroups,expenseTotal,incomeTotal)}
function categoryGroupHtml(c){return `<div class="category-group"><div class="category-group-head"><strong><span class="category-icon">${esc(c.icon||iconForCategory(c.type,c.name))}</span>${esc(c.name)}</strong><div class="actions"><button type="button" class="small-btn" onclick="openCategoryModal('${c.type}','major','${c.id}')">아이콘·이름 수정</button><button type="button" class="small-btn" onclick="openCategoryModal('${c.type}','sub','${c.id}')">+ 소분류</button><button type="button" class="small-btn danger" onclick="deleteMajorCategory('${c.id}')">삭제</button></div></div><div class="category-children">${c.children.length?c.children.map(s=>`<span class="category-chip">${esc(s.name)} <button type="button" class="chip-btn" title="수정" onclick="openCategoryModal('${c.type}','sub','${c.id}','${s.id}')">✎</button><button type="button" class="chip-btn" title="삭제" onclick="deleteSubCategory('${c.id}','${s.id}')">×</button></span>`).join(''):'<span class="subtle">소분류가 없습니다.</span>'}</div></div>`}
function renderCategoryManager(){document.getElementById('expenseCategoryList').innerHTML=categoriesOf('expense').length?categoriesOf('expense').map(categoryGroupHtml).join(''):'<div class="empty">지출 분류가 없습니다.</div>';document.getElementById('incomeCategoryList').innerHTML=categoriesOf('income').length?categoriesOf('income').map(categoryGroupHtml).join(''):'<div class="empty">소득 분류가 없습니다.</div>'}

function openAccountModal(){document.getElementById('accountForm').reset();document.getElementById('accountId').value='';document.getElementById('accountInitial').value=0;document.getElementById('accountMemo').value='';document.getElementById('accountColor').value='#5b6df6';document.getElementById('accountModalTitle').textContent='통장 등록';openDialog('accountModal')}
function editAccount(id){const a=accountById(id);if(!a)return;document.getElementById('accountId').value=a.id;document.getElementById('accountName').value=a.name;document.getElementById('accountBank').value=a.bank||'';document.getElementById('accountInitial').value=a.initialBalance||0;document.getElementById('accountMemo').value=a.memo||'';document.getElementById('accountColor').value=safeColor(a.color);document.getElementById('accountModalTitle').textContent='통장 수정';openDialog('accountModal')}
document.getElementById('accountForm').addEventListener('submit',e=>{e.preventDefault();if(!e.currentTarget.reportValidity())return;const id=document.getElementById('accountId').value,a={id:id||uid('acc'),name:document.getElementById('accountName').value.trim(),bank:document.getElementById('accountBank').value.trim(),initialBalance:Number(document.getElementById('accountInitial').value),memo:document.getElementById('accountMemo').value.trim(),color:safeColor(document.getElementById('accountColor').value)};state.accounts=id?state.accounts.map(x=>x.id===id?a:x):[...state.accounts,a];closeDialog('accountModal');saveState()})
function deleteAccount(id){const used=state.cashflows.some(f=>f.accountId===id||f.targetAccountId===id)||state.cards.some(c=>c.accountId===id)||state.recurringItems.some(r=>r.accountId===id)||allSchedules().some(s=>s.paidAccountId===id);if(used){alert('카드 또는 통장내역에 연결된 통장은 삭제할 수 없습니다. 먼저 연결을 변경해주세요.');return}if(confirm('이 통장을 삭제할까요?')){state.accounts=state.accounts.filter(a=>a.id!==id);saveState()}}

function cardDraft(){return {cycleStartRelation:Number(document.getElementById('cycleStartRelation').value),cycleStartDay:Number(document.getElementById('cycleStartDay').value),cycleEndRelation:Number(document.getElementById('cycleEndRelation').value),cycleEndDay:Number(document.getElementById('cycleEndDay').value)}}
function updateCyclePreview(){if(document.getElementById('cardType').value==='debit'){document.getElementById('cyclePreview').innerHTML='체크카드는 사용 즉시 연결 통장에서 출금되며 결제일과 할부가 없습니다.';return}const c=cardDraft(),bm=addMonths(currentMonth(),1),r=cycleRange(c,bm);document.getElementById('cyclePreview').innerHTML=`예시: <b>${bm} 결제분</b>에는 <b>${r.start} ~ ${r.end}</b> 사용내역이 들어갑니다.<br>31일은 해당 월의 실제 말일로 자동 조정됩니다.`}
function updateCardTypeUI(){const debit=document.getElementById('cardType').value==='debit';document.getElementById('cardPaymentDayWrap').style.display=debit?'none':'block';document.getElementById('cardPaymentDay').required=!debit;document.querySelectorAll('.credit-card-field').forEach(el=>el.style.display=debit?'none':'block');document.getElementById('cyclePreview').innerHTML=debit?'체크카드는 사용 즉시 연결 통장에서 출금되며 결제일과 할부가 없습니다.':''}
document.getElementById('cardType').addEventListener('change',()=>{updateCardTypeUI();updateCyclePreview()});
function openCardModal(){document.getElementById('cardForm').reset();document.getElementById('cardId').value='';document.getElementById('cardType').value='credit';document.getElementById('cardPaymentDay').value=14;document.getElementById('cardColor').value='#6b7280';document.getElementById('cardLimit').value=0;document.getElementById('cardMemo').value='';document.getElementById('cycleStartRelation').value='-1';document.getElementById('cycleStartDay').value=1;document.getElementById('cycleEndRelation').value='-1';document.getElementById('cycleEndDay').value=31;document.getElementById('cardModalTitle').textContent='카드 등록';renderSelectors();updateCardTypeUI();updateCyclePreview();openDialog('cardModal')}
function editCard(id){const c=cardById(id);if(!c)return;renderSelectors();document.getElementById('cardId').value=c.id;document.getElementById('cardName').value=c.name;document.getElementById('cardType').value=c.cardType||'credit';document.getElementById('cardPaymentDay').value=c.paymentDay;document.getElementById('cardColor').value=safeColor(c.color,'#6b7280');document.getElementById('cardAccount').value=c.accountId||'';document.getElementById('cardLimit').value=Number(c.limit||0);document.getElementById('cardMemo').value=c.memo||'';document.getElementById('cycleStartRelation').value=String(c.cycleStartRelation??-1);document.getElementById('cycleStartDay').value=c.cycleStartDay||1;document.getElementById('cycleEndRelation').value=String(c.cycleEndRelation??-1);document.getElementById('cycleEndDay').value=c.cycleEndDay||31;document.getElementById('cardModalTitle').textContent='카드 수정';updateCardTypeUI();updateCyclePreview();openDialog('cardModal')}
['cycleStartRelation','cycleStartDay','cycleEndRelation','cycleEndDay'].forEach(id=>document.getElementById(id).addEventListener('input',updateCyclePreview));
document.getElementById('cardForm').addEventListener('submit',e=>{
  e.preventDefault();if(!e.currentTarget.reportValidity())return;
  const id=document.getElementById('cardId').value,prior=id?cardById(id):null,cardType=document.getElementById('cardType').value;
  const c={...prior,id:id||uid('card'),name:document.getElementById('cardName').value.trim(),cardType,paymentDay:cardType==='debit'?1:Number(document.getElementById('cardPaymentDay').value),accountId:document.getElementById('cardAccount').value,limit:Number(document.getElementById('cardLimit').value||0),memo:document.getElementById('cardMemo').value.trim(),color:safeColor(document.getElementById('cardColor').value,'#6b7280'),...cardDraft()};
  const changedSettings4806=!!prior&&cardType==='credit'&&[
    'paymentDay','cycleStartRelation','cycleStartDay','cycleEndRelation','cycleEndDay'
  ].some(key=>Number(c[key])!==Number(prior[key]));
  const enabled4806=!!document.getElementById('cardChangeEnabled4806')?.checked;
  if(prior?.paymentChange4806&&!enabled4806){alert('기존 결제일 변경 이력을 해제하면 과거 청구기록이 달라질 수 있어요. 변경 이력을 유지해주세요.');return;}
  if(changedSettings4806&&!enabled4806&&state.purchases.some(p=>p.cardId===id)){
    alert('기존 카드의 결제일·사용기간을 변경하려면 「결제일 변경 이력 등록」을 선택해주세요. 과거 납부내역을 보호하기 위한 설정입니다.');return;
  }
  if(enabled4806){
    const change4806=cardTransitionDraft4806(prior,c);
    const problem4806=cardTransitionValidate4806(prior,c,change4806);
    if(problem4806){alert(problem4806);return;}
    c.paymentChange4806=change4806;
  }
  const test=cycleRange(c,addMonths(currentMonth(),1));
  if(cardType==='credit'&&test.start>test.end){alert('사용기간 시작일이 종료일보다 늦습니다. 전월/결제월 선택을 다시 확인해주세요.');return;}
  // 카드 변경 이력까지 Firebase에 한 번에 저장해야 이전 설정과 새 청구월이 불일치하지 않습니다.
  let pendingMoves4806=[];
  if(prior&&enabled4806&&(changedSettings4806||JSON.stringify(prior.paymentChange4806||null)!==JSON.stringify(c.paymentChange4806))){
    const result4806=cardPlanUnpaidMoves4806(c,prior);
    if(result4806.error){alert(result4806.error);return;}
    pendingMoves4806=result4806.moves;
    if(pendingMoves4806.length&&!confirm(`미납 카드 청구 ${pendingMoves4806.length}건의 예정월이 변경됩니다.\n\n기존 납부 완료된 카드값은 그대로 유지합니다.\n새 예정월로 옮기시겠어요?`))return;
  }
  state.cards=id?state.cards.map(x=>x.id===id?c:x):[...state.cards,c];
  pendingMoves4806.forEach(({schedule,month})=>{schedule.billingMonth=month;});
  closeDialog('cardModal');saveState();
})
function deleteCard(id){if(state.purchases.some(p=>p.cardId===id)||state.recurringItems.some(r=>r.paymentMethod==='card'&&r.cardId===id)){alert('카드 사용기록 또는 고정지출에 연결된 카드는 삭제할 수 없습니다.');return}if(confirm('이 카드를 삭제할까요?')){state.cards=state.cards.filter(c=>c.id!==id);saveState()}}

function setPurchaseCategories(majorId='',subId=''){fillMajorSelect(document.getElementById('purchaseMajor'),'expense',majorId);fillSubSelect(document.getElementById('purchaseSub'),'expense',document.getElementById('purchaseMajor').value,subId)}
function updateInstallmentPreview(){const el=document.getElementById('installmentPreview'),date=document.getElementById('purchaseDate').value,c=cardById(document.getElementById('purchaseCard').value),amt=Number(document.getElementById('purchaseAmount').value),n=Number(document.getElementById('purchaseInstallments').value||1);if(!date||!c||!amt){el.textContent='카드·사용일·금액을 입력하면 자동 반영방식을 계산합니다.';return}if(c.cardType==='debit'){el.innerHTML=`체크카드 사용액 <b>${won(amt)}</b>이 ${esc(accountById(c.accountId)?.name||'연결 통장')}에서 즉시 출금됩니다.`;return}const first=calcBillingMonth(date,c),amts=splitAmounts(amt,n);const detail=n===1?`일시불 ${won(amt)}`:`${n}개월 할부: ${amts.map((x,i)=>`${addMonths(first,i)} ${won(x)}`).join(' · ')}`;el.innerHTML=`첫 결제예정월은 <b>${first}</b>입니다.<br>${detail}`}
function fillPurchaseBudgetSources(selected='personal'){const el=document.getElementById('purchaseBudgetSource');if(!el)return;el.innerHTML='<option value="personal">내 생활비</option>'+state.purposeFunds.filter(f=>f.active).map(f=>`<option value="${f.id}">목적자금 · ${esc(f.name)}</option>`).join('');el.value=selected||'personal'}
function updatePurchaseCardUI(){const c=cardById(document.getElementById('purchaseCard').value),debit=c?.cardType==='debit';document.getElementById('purchaseInstallmentWrap').style.display=debit?'none':'block';document.getElementById('purchaseInstallments').value=debit?1:(document.getElementById('purchaseInstallments').value||1);document.getElementById('purchaseInstallments').required=!debit;updateInstallmentPreview()}
document.getElementById('purchaseCard').addEventListener('change',updatePurchaseCardUI);
function openPurchaseModal(){if(!state.cards.length){alert('카드를 먼저 등록해주세요.');openCardModal();return}if(!categoriesOf('expense').some(c=>c.children.length)){alert('지출 대분류와 소분류를 먼저 등록해주세요.');switchTab('statistics');return}document.getElementById('purchaseForm').reset();document.getElementById('purchaseId').value='';document.getElementById('purchaseDate').value=today();document.getElementById('purchaseInstallments').value=1;renderSelectors();fillPurchaseBudgetSources('personal');setPurchaseCategories();document.getElementById('purchaseModalTitle').textContent='카드 사용 입력';updatePurchaseCardUI();openDialog('purchaseModal')}
function editPurchase(id){const p=purchaseById(id);if(!p)return;renderSelectors();document.getElementById('purchaseId').value=p.id;document.getElementById('purchaseDate').value=p.date;document.getElementById('purchaseCard').value=p.cardId;document.getElementById('purchaseMerchant').value=p.merchant;document.getElementById('purchaseAmount').value=p.totalAmount;document.getElementById('purchaseInstallments').value=p.installmentMonths;document.getElementById('purchaseMemo').value=p.memo||'';fillPurchaseBudgetSources(p.budgetSource||'personal');setPurchaseCategories(p.majorCategoryId,p.subCategoryId);document.getElementById('purchaseModalTitle').textContent='카드 사용 수정';updatePurchaseCardUI();openDialog('purchaseModal')}
document.getElementById('purchaseMajor').addEventListener('change',()=>fillSubSelect(document.getElementById('purchaseSub'),'expense',document.getElementById('purchaseMajor').value));['purchaseDate','purchaseCard','purchaseAmount','purchaseInstallments'].forEach(id=>document.getElementById(id).addEventListener('input',updateInstallmentPreview));
document.getElementById('purchaseForm').addEventListener('submit',e=>{e.preventDefault();if(!e.currentTarget.reportValidity())return;const cat=selectedCategory(document.getElementById('purchaseMajor'),document.getElementById('purchaseSub'));if(!cat){alert('대분류와 소분류를 선택해주세요.');return}const id=document.getElementById('purchaseId').value,old=id?purchaseById(id):null,card=cardById(document.getElementById('purchaseCard').value),recurringMeta=old?.recurringItemId?{recurringItemId:old.recurringItemId,recurringMonth:old.recurringMonth,generatedByRecurring:true,recurringOverride:true}:{},p={id:id||uid('pur'),date:document.getElementById('purchaseDate').value,cardId:card.id,merchant:document.getElementById('purchaseMerchant').value.trim(),totalAmount:Number(document.getElementById('purchaseAmount').value),installmentMonths:Number(document.getElementById('purchaseInstallments').value),...cat,memo:document.getElementById('purchaseMemo').value.trim(),budgetSource:document.getElementById('purchaseBudgetSource').value||'personal',...recurringMeta,receiptPhoto4817:typeof photoMetaForSubmit4817==='function'?photoMetaForSubmit4817('purchase',old):old?.receiptPhoto4817||null};p.schedules=makeSchedules(p.date,card,p.totalAmount,p.installmentMonths,old?.schedules||[]);if(card.cardType==='debit')p.schedules.forEach(x=>{x.paid=true;x.paidDate=p.date;x.paidAccountId=card.accountId});state.purchases=id?state.purchases.map(x=>x.id===id?p:x):[...state.purchases,p];closeDialog('purchaseModal');saveState()})
function deletePurchase(id){const p=purchaseById(id);if(!p)return;const base=p.recurringItemId?'이 달의 카드 자동반영 내역만 제외할까요? 고정항목 자체는 유지됩니다.':p.schedules.some(s=>s.paid)?'이미 납부 완료된 할부내역이 있습니다. 구매기록을 삭제하면 통장 잔액 계산에서도 사라집니다. 삭제할까요?':'이 카드 사용기록을 삭제할까요?';if(!confirm(base))return;if(p.recurringItemId&&p.recurringMonth){const key=recurringSkipKey(p.recurringItemId,p.recurringMonth);if(!state.recurringSkips.includes(key))state.recurringSkips.push(key)}state.purchases=state.purchases.filter(x=>x.id!==id);saveState()}

function setCashflowCategories(type,majorId='',subId=''){fillMajorSelect(document.getElementById('cashflowMajor'),type,majorId);fillSubSelect(document.getElementById('cashflowSub'),type,document.getElementById('cashflowMajor').value,subId)}
function updateCashflowUI(majorId='',subId=''){const t=document.getElementById('cashflowType').value,isTransfer=t==='transfer';document.getElementById('cashflowModalTitle').textContent=t==='income'?'소득 입력':t==='expense'?'직접 지출 입력':'통장 이체';document.getElementById('sourceAccountLabel').textContent=isTransfer?'보내는 통장':'통장';document.getElementById('targetAccountWrap').style.display=isTransfer?'block':'none';document.getElementById('cashflowTarget').required=isTransfer;document.getElementById('cashflowMajorWrap').style.display=isTransfer?'none':'block';document.getElementById('cashflowSubWrap').style.display=isTransfer?'none':'block';document.getElementById('cashflowMajor').required=!isTransfer;document.getElementById('cashflowSub').required=!isTransfer;if(!isTransfer)setCashflowCategories(t,majorId,subId)}

function linkedDebtType(type,cat){if(type==='expense'&&(cat?.subCategory==='대여금'||cat?.majorCategory==='대여금'))return 'receivable';if(type==='income'&&(cat?.subCategory==='차입금'||cat?.majorCategory==='차입금'))return 'payable';return ''}
function isLoanCategory(cat){return Boolean(cat&&(cat.subCategory==='대여금'||cat.majorCategory==='대여금'))}
function updateLoanCategoryHint(){const hint=document.getElementById('loanCategoryHint');if(!hint)return;const type=document.getElementById('cashflowType').value,cat=type==='transfer'?null:selectedCategory(document.getElementById('cashflowMajor'),document.getElementById('cashflowSub'));hint.style.display=type==='expense'&&isLoanCategory(cat)?'block':'none'}
function openCashflowModal(type='income'){if(!state.accounts.length){alert('통장을 먼저 등록해주세요.');openAccountModal();return}if(type!=='transfer'&&!categoriesOf(type).some(c=>c.children.length)){alert(`${type==='income'?'소득':'지출'} 대분류와 소분류를 먼저 등록해주세요.`);switchTab('statistics');return}document.getElementById('cashflowForm').reset();document.getElementById('cashflowId').value='';document.getElementById('cashflowType').value=type;document.getElementById('cashflowDate').value=today();renderSelectors();updateCashflowUI();updateLoanCategoryHint();openDialog('cashflowModal')}
function editCashflow(id){const f=state.cashflows.find(x=>x.id===id);if(!f)return;renderSelectors();document.getElementById('cashflowId').value=f.id;document.getElementById('cashflowType').value=f.type;document.getElementById('cashflowDate').value=f.date;document.getElementById('cashflowAccount').value=f.accountId;document.getElementById('cashflowTarget').value=f.targetAccountId||'';document.getElementById('cashflowDescription').value=f.description;document.getElementById('cashflowAmount').value=f.amount;document.getElementById('cashflowMemo').value=f.memo||'';updateCashflowUI(f.majorCategoryId,f.subCategoryId);updateLoanCategoryHint();openDialog('cashflowModal')}
document.getElementById('cashflowType').addEventListener('change',()=>updateCashflowUI());document.getElementById('cashflowMajor').addEventListener('change',()=>fillSubSelect(document.getElementById('cashflowSub'),document.getElementById('cashflowType').value,document.getElementById('cashflowMajor').value));
document.getElementById('cashflowForm').addEventListener('submit',e=>{e.preventDefault();if(!e.currentTarget.reportValidity())return;const id=document.getElementById('cashflowId').value,type=document.getElementById('cashflowType').value,accountId=document.getElementById('cashflowAccount').value,target=document.getElementById('cashflowTarget').value;if(type==='transfer'&&accountId===target){alert('보내는 통장과 받는 통장을 다르게 선택해주세요.');return}const cat=type==='transfer'?{majorCategoryId:'',subCategoryId:'',majorCategory:'',subCategory:''}:selectedCategory(document.getElementById('cashflowMajor'),document.getElementById('cashflowSub'));if(!cat){alert('대분류와 소분류를 선택해주세요.');return}const oldFlow=id?state.cashflows.find(x=>x.id===id):null;const recurringMeta=oldFlow?.recurringItemId?{recurringItemId:oldFlow.recurringItemId,recurringMonth:oldFlow.recurringMonth,generatedByRecurring:true,recurringOverride:true}:{};const f={id:id||uid('flow'),type,date:document.getElementById('cashflowDate').value,accountId,targetAccountId:type==='transfer'?target:'',description:document.getElementById('cashflowDescription').value.trim(),amount:Number(document.getElementById('cashflowAmount').value),...cat,memo:document.getElementById('cashflowMemo').value.trim(),...recurringMeta,debtId:oldFlow?.debtId||'',receiptPhoto4817:typeof photoMetaForSubmit4817==='function'?photoMetaForSubmit4817('cashflow',oldFlow):oldFlow?.receiptPhoto4817||null};const debtType=linkedDebtType(type,cat);if(debtType){let debt=f.debtId?state.debts.find(d=>d.id===f.debtId):null;const label=debtType==='receivable'?'대여금':'차입금';if(debt&&debt.type!==debtType){const processed=(debt.payments||[]).reduce((x,p)=>x+Number(p.amount||0),0)+Number(debt.waivedAmount||0);if(processed>0){alert('연결된 받을 돈·줄 돈에 처리내역이 있어 거래 종류를 바꿀 수 없습니다.');return}state.debts=state.debts.filter(d=>d.id!==debt.id);debt=null;f.debtId=''}if(!debt){debt={id:uid('debt'),type:debtType,person:f.description,title:`${f.description} ${label}`,amount:f.amount,originalAmount:f.amount,date:f.date,dueDate:'',memo:f.memo,payments:[],waivedAmount:0,closedReason:'',sourceCashflowId:f.id};state.debts.push(debt);f.debtId=debt.id}else{const processed=(debt.payments||[]).reduce((x,p)=>x+Number(p.amount||0),0)+Number(debt.waivedAmount||0);if(f.amount<processed){alert('이미 처리된 금액보다 원래 금액을 작게 수정할 수 없습니다.');return}debt.type=debtType;debt.person=f.description;debt.title=`${f.description} ${label}`;debt.amount=f.amount;debt.originalAmount=Math.max(Number(debt.originalAmount||0),f.amount);debt.date=f.date;debt.memo=f.memo;debt.sourceCashflowId=f.id}}else if(oldFlow?.debtId){const debt=state.debts.find(d=>d.id===oldFlow.debtId);if(debt&&((debt.payments||[]).length||Number(debt.waivedAmount||0)>0)){alert('연결된 받을 돈·줄 돈에 처리내역이 있어 분류를 변경할 수 없습니다.');return}state.debts=state.debts.filter(d=>d.id!==oldFlow.debtId);f.debtId=''}state.cashflows=id?state.cashflows.map(x=>x.id===id?f:x):[...state.cashflows,f];closeDialog('cashflowModal');saveState()})
function deleteCashflow(id){const f=state.cashflows.find(x=>x.id===id);if(!f)return;if(f.debtId){const d=state.debts.find(x=>x.id===f.debtId);if(d&&((d.payments||[]).length||Number(d.waivedAmount||0)>0)){alert('연결된 받을 돈·줄 돈에 이미 처리내역이 있어 통장내역을 삭제할 수 없습니다.');return}}const msg=f.recurringItemId?'이 달의 자동반영 내역만 제외할까요? 고정항목 자체는 유지됩니다.':f.debtId?'이 통장내역과 연결된 받을 돈·줄 돈을 함께 삭제할까요?':'이 통장내역을 삭제할까요?';if(confirm(msg)){if(f.recurringItemId&&f.recurringMonth){const key=recurringSkipKey(f.recurringItemId,f.recurringMonth);if(!state.recurringSkips.includes(key))state.recurringSkips.push(key)}if(f.debtId)state.debts=state.debts.filter(d=>d.id!==f.debtId);state.cashflows=state.cashflows.filter(x=>x.id!==id);saveState()}}

document.getElementById('recurringType').addEventListener('change',()=>{setRecurringCategories(document.getElementById('recurringType').value);updateRecurringPaymentUI()});document.getElementById('recurringPaymentMethod').addEventListener('change',updateRecurringPaymentUI);document.getElementById('recurringAccount').addEventListener('change',updateRecurringPreview);document.getElementById('recurringCard').addEventListener('change',updateRecurringPreview);document.getElementById('recurringMajor').addEventListener('change',()=>fillSubSelect(document.getElementById('recurringSub'),document.getElementById('recurringType').value,document.getElementById('recurringMajor').value));['recurringDay','recurringStartMonth','recurringEndMonth','recurringActive'].forEach(id=>document.getElementById(id).addEventListener('change',updateRecurringPreview));
document.getElementById('recurringForm').addEventListener('submit',e=>{e.preventDefault();updateRecurringPaymentUI();if(!e.currentTarget.reportValidity())return;const id=document.getElementById('recurringId').value,type=document.getElementById('recurringType').value,method=type==='income'?'account':document.getElementById('recurringPaymentMethod').value,start=document.getElementById('recurringStartMonth').value,end=document.getElementById('recurringEndMonth').value;if(end&&end<start){alert('종료월은 시작월보다 빠를 수 없습니다.');return}if(method==='card'&&!document.getElementById('recurringCard').value){alert('카드를 선택해주세요.');return}if(method==='account'&&!document.getElementById('recurringAccount').value){alert('통장을 선택해주세요.');return}const cat=selectedCategory(document.getElementById('recurringMajor'),document.getElementById('recurringSub'));if(!cat){alert('대분류와 소분류를 선택해주세요.');return}const oldRecurring469=id?(state.recurringItems||[]).find(x=>x.id===id):null,newPerfIncluded469=method==='card'?document.getElementById('recurringCardPerformanceIncluded464').checked:false,perfMeta469=typeof buildRecurringPerformanceMeta469==='function'?buildRecurringPerformanceMeta469(oldRecurring469,method,newPerfIncluded469):{};const r={id:id||uid('rec'),type,paymentMethod:method,accountId:method==='account'?document.getElementById('recurringAccount').value:'',cardId:method==='card'?document.getElementById('recurringCard').value:'',description:document.getElementById('recurringDescription').value.trim(),amount:Number(document.getElementById('recurringAmount').value),day:Number(document.getElementById('recurringDay').value),startMonth:start,endMonth:end,active:document.getElementById('recurringActive').checked,cardPerformanceIncluded464:newPerfIncluded469,cardPerformanceAmount471:method==='card'?Math.max(0,parseMoney(document.getElementById('recurringCardPerformanceAmount471')?.value||document.getElementById('recurringAmount').value)):0,...perfMeta469,...cat,memo:document.getElementById('recurringMemo').value.trim()};state.recurringItems=id?state.recurringItems.map(x=>x.id===id?r:x):[...state.recurringItems,r];closeDialog('recurringModal');saveState()});


function debtRemaining(d){return Math.max(0,Number(d.amount||0)-(d.payments||[]).reduce((x,p)=>x+Number(p.amount||0),0)-Number(d.waivedAmount||0))}
function renderDebts(){const all=state.debts||[],type=document.getElementById('debtTypeFilter')?.value||'',status=document.getElementById('debtStatusFilter')?.value??'open';const recv=all.filter(d=>d.type==='receivable').reduce((x,d)=>x+debtRemaining(d),0),pay=all.filter(d=>d.type==='payable').reduce((x,d)=>x+debtRemaining(d),0);document.getElementById('receivableTotal').textContent=won(recv);document.getElementById('payableTotal').textContent=won(pay);document.getElementById('debtOpenCount').textContent=`${all.filter(d=>debtRemaining(d)>0).length}건`;document.getElementById('debtDoneCount').textContent=`${all.filter(d=>debtRemaining(d)===0).length}건`;const rows=all.filter(d=>(!type||d.type===type)&&(!status||(status==='open'?debtRemaining(d)>0:debtRemaining(d)===0))).sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999'));document.getElementById('debtList').innerHTML=rows.length?rows.map(d=>{const received=(d.payments||[]).reduce((x,p)=>x+Number(p.amount||0),0),waived=Number(d.waivedAmount||0),over=d.dueDate&&d.dueDate<today()&&debtRemaining(d)>0;return `<div class="card-box"><div class="top"><strong>${esc(d.person)} · ${esc(d.title)}</strong><span class="badge ${d.type==='receivable'?'income':'expense'}">${d.type==='receivable'?'받을 돈':'줄 돈'}</span></div><div class="money">남은 ${won(debtRemaining(d))}</div><div class="meta">처음 금액 ${won(d.originalAmount??d.amount)}${Number(d.originalAmount??d.amount)!==Number(d.amount)?` · 현재 총액 ${won(d.amount)}`:''} · 실제 처리 ${won(received)}${waived?` · ${d.type==='receivable'?'받지 않음':'상환 면제'} ${won(waived)}`:''}<br>발생 ${d.date}${d.dueDate?` · 약속 ${d.dueDate}${over?' (지남)':''}`:''}${d.closedReason?`<br>완료 사유: ${esc(d.closedReason)}`:''}</div>${(d.payments||[]).length?`<div class="subtle" style="margin-top:9px">${d.payments.map(p=>`${p.date} ${won(p.amount)} · ${esc(accountById(p.accountId)?.name||'통장')}`).join('<br>')}</div>`:''}<div class="actions" style="margin-top:12px">${debtRemaining(d)>0?`<button type="button" class="small-btn primary" onclick="openDebtPaymentModal('${d.id}')">${d.type==='receivable'?'입금 받기':'상환하기'}</button><button type="button" class="small-btn" onclick="waiveDebt('${d.id}')">0원으로 완료</button>`:''}${d.type==='receivable'&&(d.payments||[]).length?`<button type="button" class="small-btn debt-receipt-undo-4762" onclick="undoDebtReceipt4762('${d.id}')">받음 취소</button>`:''}<button type="button" class="small-btn" onclick="editDebt('${d.id}')">수정</button><button type="button" class="small-btn danger" onclick="deleteDebt('${d.id}')">삭제</button></div></div>`}).join(''):'<div class="empty">조건에 맞는 항목이 없습니다.</div>'}
function waiveDebt(id){const d=state.debts.find(x=>x.id===id);if(!d||debtRemaining(d)<=0)return;const remaining=debtRemaining(d),isRecv=d.type==='receivable',verb=isRecv?'받지 않기로':'갚지 않아도 되기로',original=isRecv?'처음 빌려준 금액':'처음 빌린 금액';if(!confirm(`남은 ${won(remaining)}을 ${verb} 하고 0원 완료 처리할까요? ${original} ${won(d.originalAmount??d.amount)}은 기록에 그대로 남습니다.`))return;d.waivedAmount=Number(d.waivedAmount||0)+remaining;d.closedReason=isRecv?'받지 않기로 함':'상환 의무 면제';d.closedDate=today();saveState()}
function openDebtModal(type='receivable'){document.getElementById('debtForm').reset();document.getElementById('debtId').value='';document.getElementById('debtType').value=type;document.getElementById('debtDate').value=today();document.getElementById('debtModalTitle').textContent=type==='receivable'?'받을 돈 등록':'줄 돈 등록';openDialog('debtModal')}
function editDebt(id){const d=(state.debts||[]).find(x=>x.id===id);if(!d)return;document.getElementById('debtId').value=d.id;document.getElementById('debtType').value=d.type;document.getElementById('debtPerson').value=d.person;document.getElementById('debtAmount').value=d.amount;document.getElementById('debtDate').value=d.date;document.getElementById('debtDueDate').value=d.dueDate||'';document.getElementById('debtTitle').value=d.title;document.getElementById('debtMemo').value=d.memo||'';document.getElementById('debtModalTitle').textContent='받을 돈·줄 돈 수정';openDialog('debtModal')}
document.getElementById('debtForm').addEventListener('submit',e=>{e.preventDefault();if(!e.currentTarget.reportValidity())return;if(window.__saveDebtWithOrigin4848?.())return;const id=document.getElementById('debtId').value,old=(state.debts||[]).find(x=>x.id===id),amount=Number(document.getElementById('debtAmount').value),processed=(old?.payments||[]).reduce((x,p)=>x+Number(p.amount||0),0)+Number(old?.waivedAmount||0);if(amount<processed){alert('총금액은 이미 처리했거나 받지 않기로 한 금액보다 작게 바꿀 수 없습니다.');return}const d={id:id||uid('debt'),type:document.getElementById('debtType').value,person:document.getElementById('debtPerson').value.trim(),title:document.getElementById('debtTitle').value.trim(),amount,originalAmount:old?.originalAmount??amount,date:document.getElementById('debtDate').value,dueDate:document.getElementById('debtDueDate').value,memo:document.getElementById('debtMemo').value.trim(),payments:old?.payments||[],waivedAmount:Number(old?.waivedAmount||0),closedReason:old?.closedReason||'',sourceCashflowId:old?.sourceCashflowId||''};state.debts=id?state.debts.map(x=>x.id===id?d:x):[...state.debts,d];if(d.sourceCashflowId){const f=state.cashflows.find(x=>x.id===d.sourceCashflowId);if(f){f.description=d.person;f.amount=d.amount;f.date=d.date;f.memo=d.memo}}closeDialog('debtModal');saveState()})
function openDebtPaymentModal(id){if(!state.accounts.length){alert('반영할 통장을 먼저 등록해주세요.');openAccountModal();return}const d=state.debts.find(x=>x.id===id);if(!d)return;renderSelectors();document.getElementById('debtPaymentDebtId').value=id;document.getElementById('debtPaymentDate').value=today();document.getElementById('debtPaymentAmount').value=debtRemaining(d);document.getElementById('debtPaymentAmount').max=debtRemaining(d);document.getElementById('debtPaymentAccount').innerHTML=state.accounts.map(a=>`<option value="${a.id}">${esc(a.name)}</option>`).join('');document.getElementById('debtPaymentTitle').textContent=d.type==='receivable'?'입금 받은 금액':'갚은 금액';document.getElementById('debtPaymentPreview').innerHTML=`남은 금액 ${won(debtRemaining(d))}`;openDialog('debtPaymentModal')}
document.getElementById('debtPaymentForm').addEventListener('submit',e=>{e.preventDefault();if(!e.currentTarget.reportValidity())return;const d=state.debts.find(x=>x.id===document.getElementById('debtPaymentDebtId').value),amount=Number(document.getElementById('debtPaymentAmount').value);if(!d||amount>debtRemaining(d)){alert('남은 금액 이하로 입력해주세요.');return}const payment={id:uid('dp'),date:document.getElementById('debtPaymentDate').value,amount,accountId:document.getElementById('debtPaymentAccount').value,memo:document.getElementById('debtPaymentMemo').value.trim()};d.payments=[...(d.payments||[]),payment];state.cashflows.push({id:uid('flow'),type:d.type==='receivable'?'income':'expense',date:payment.date,accountId:payment.accountId,targetAccountId:'',description:`${d.person} ${d.type==='receivable'?'받은 돈':'갚은 돈'}`,amount,majorCategoryId:'',subCategoryId:'',majorCategory:d.type==='receivable'?'기타소득':'기타',subCategory:'금전 정산',memo:payment.memo,debtId:d.id,debtPaymentId:payment.id});closeDialog('debtPaymentModal');saveState()})
function deleteDebt(id){const d=state.debts.find(x=>x.id===id);if(!d)return;if((d.payments||[]).length){alert('이미 통장에 반영된 처리내역이 있어 삭제할 수 없습니다.');return}if(confirm('이 항목을 삭제할까요?')){state.debts=state.debts.filter(x=>x.id!==id);saveState()}}
function renderRecurringMonthlyStatus(){const el=document.getElementById('recurringMonthlyStatus');if(!el)return;const m=document.getElementById('mainMonth').value||currentMonth(),accountRows=state.cashflows.filter(f=>f.recurringItemId&&f.recurringMonth===m),cardRows=state.purchases.filter(p=>p.recurringItemId&&p.recurringMonth===m),rows=[...accountRows.map(f=>({kind:'account',id:f.id,date:f.date,description:f.description,amount:f.amount,settled:Boolean(f.settled),type:f.type,target:accountById(f.accountId)?.name||'통장'})),...cardRows.map(p=>({kind:'card',id:p.id,date:p.date,description:p.merchant,amount:p.totalAmount,settled:Boolean(p.recurringSettled),type:'expense',target:cardById(p.cardId)?.name||'카드'}))].sort((a,b)=>a.date.localeCompare(b.date));el.innerHTML=rows.length?`<div class="table-wrap"><table><thead><tr><th>예정일</th><th>항목</th><th>결제수단</th><th>예정금액</th><th>상태</th><th></th></tr></thead><tbody>${rows.map(r=>`<tr><td>${r.date}</td><td>${esc(r.description)}</td><td>${r.kind==='card'?'💳 ':'💰 '}${esc(r.target)}</td><td class="amount">${won(r.amount)}</td><td><span class="badge ${r.settled?'paid':'unpaid'}">${r.settled?'완료':'대기중'}</span></td><td>${r.kind==='card'?(r.settled?`<button type="button" class="small-btn" onclick="toggleRecurringCardSettlement('${r.id}',false)">완료 취소</button>`:`<button type="button" class="small-btn primary" onclick="toggleRecurringCardSettlement('${r.id}',true)">납부 확인</button>`):(r.settled?`<button type="button" class="small-btn" onclick="undoRecurringSettlement('${r.id}')">완료 취소</button>`:`<button type="button" class="small-btn primary" onclick="openRecurringSettleModal('${r.id}')">${r.type==='income'?'입금 확인':'납부 확인'}</button>`)}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">이 달의 고정항목이 없습니다.</div>'}
function toggleRecurringCardSettlement(id,settled){const p=state.purchases.find(x=>x.id===id);if(!p)return;p.recurringSettled=settled;p.recurringSettledDate=settled?today():'';saveState()}
function openRecurringSettleModal(id){if(!state.accounts.length){alert('통장을 먼저 등록해주세요.');openAccountModal();return}const f=state.cashflows.find(x=>x.id===id);if(!f)return;document.getElementById('recurringSettleFlowId').value=id;document.getElementById('recurringSettleDate').value=today();document.getElementById('recurringSettleAmount').value=f.amount;document.getElementById('recurringSettleAccount').innerHTML=state.accounts.map(a=>`<option value="${a.id}">${esc(a.name)}</option>`).join('');document.getElementById('recurringSettleAccount').value=f.accountId||state.accounts[0].id;document.getElementById('recurringSettlePreview').innerHTML=`예정 ${won(f.amount)} · 완료 처리 시 통장 잔액에만 반영되고 예산은 중복 차감되지 않습니다.`;openDialog('recurringSettleModal')}
document.getElementById('recurringSettleForm').addEventListener('submit',e=>{e.preventDefault();const f=state.cashflows.find(x=>x.id===document.getElementById('recurringSettleFlowId').value);if(!f)return;f.settled=true;f.settledDate=document.getElementById('recurringSettleDate').value;f.settledAmount=Number(document.getElementById('recurringSettleAmount').value);f.settledAccountId=document.getElementById('recurringSettleAccount').value;closeDialog('recurringSettleModal');saveState()})
function undoRecurringSettlement(id){const f=state.cashflows.find(x=>x.id===id);if(!f||!confirm('완료 처리를 취소하고 통장 잔액을 복원할까요?'))return;f.settled=false;f.settledDate='';f.settledProcessedDate425='';f.settledAccountId='';f.settledAmount=f.amount;saveState()}

function openPayModal(cardId,bm){if(!state.accounts.length){alert('카드값이 빠져나갈 통장을 먼저 등록해주세요.');openAccountModal();return}const c=cardById(cardId),rows=allSchedules().filter(s=>s.card?.id===cardId&&s.billingMonth===bm&&!s.paid);renderSelectors();document.getElementById('payCardId').value=cardId;document.getElementById('payBillingMonth').value=bm;document.getElementById('payDate').value=today();document.getElementById('payAccount').value=c.accountId||state.accounts[0].id;document.getElementById('payPreview').innerHTML=`<b>${esc(c.name)} ${bm} 카드값 ${won(rows.reduce((x,s)=>x+Number(s.amount),0))}</b><br>${rows.length}건을 납부 완료로 바꾸고 선택한 통장 잔액에서 차감합니다.`;openDialog('payModal')}
document.getElementById('payForm').addEventListener('submit',e=>{e.preventDefault();if(!e.currentTarget.reportValidity())return;const cardId=document.getElementById('payCardId').value,bm=document.getElementById('payBillingMonth').value,date=document.getElementById('payDate').value,aid=document.getElementById('payAccount').value;state.purchases.forEach(p=>{if(p.cardId===cardId)p.schedules.forEach(s=>{if(s.billingMonth===bm&&!s.paid){s.paid=true;s.paidDate=date;s.paidAccountId=aid}})});closeDialog('payModal');saveState()})
function markGroupUnpaid(cardId,bm){if(!confirm('해당 카드의 이달 카드값을 모두 결제 예정으로 되돌릴까요? 통장 잔액도 다시 복원됩니다.'))return;state.purchases.forEach(p=>{if(p.cardId===cardId)p.schedules.forEach(s=>{if(s.billingMonth===bm){s.paid=false;s.paidDate='';s.paidAccountId=''}})});saveState()}

function openCategoryModal(type,level,majorId='',subId=''){const major=categoryById(majorId),sub=subById(major,subId),editing=Boolean(level==='major'?major:sub);document.getElementById('categoryForm').reset();document.getElementById('categoryType').value=type;document.getElementById('categoryLevel').value=level;document.getElementById('categoryMajorId').value=majorId;document.getElementById('categorySubId').value=subId;document.getElementById('categoryModalTitle').textContent=`${type==='income'?'소득':'지출'} ${level==='major'?'대분류':'소분류'} ${editing?'수정':'추가'}`;document.getElementById('categoryParentWrap').style.display=level==='sub'?'block':'none';document.getElementById('categoryIconWrap').style.display=level==='major'?'block':'none';const icon=document.getElementById('categoryIcon');icon.innerHTML=ICON_OPTIONS.map(x=>`<option value="${x}">${x}</option>`).join('');icon.value=major?.icon||iconForCategory(type,major?.name||'');const parent=document.getElementById('categoryParent');parent.innerHTML=categoriesOf(type).map(c=>`<option value="${c.id}">${esc(c.icon||'📌')} ${esc(c.name)}</option>`).join('');if(majorId)parent.value=majorId;document.getElementById('categoryName').value=level==='major'?(major?.name||''):(sub?.name||'');openDialog('categoryModal')}
document.getElementById('categoryForm').addEventListener('submit',e=>{e.preventDefault();if(!e.currentTarget.reportValidity())return;const type=document.getElementById('categoryType').value,level=document.getElementById('categoryLevel').value,majorId=document.getElementById('categoryMajorId').value,subId=document.getElementById('categorySubId').value,name=document.getElementById('categoryName').value.trim(),icon=document.getElementById('categoryIcon').value||iconForCategory(type,name);if(level==='major'){if(majorId){const major=categoryById(majorId);major.name=name;major.icon=icon;state.purchases.forEach(p=>{if(p.majorCategoryId===majorId)p.majorCategory=name});state.cashflows.forEach(f=>{if(f.majorCategoryId===majorId)f.majorCategory=name});state.recurringItems.forEach(r=>{if(r.majorCategoryId===majorId)r.majorCategory=name})}else state.categories.push({id:uid('cat'),type,name,icon,children:[]})}else{const parentId=document.getElementById('categoryParent').value,major=categoryById(parentId);if(!major){alert('대분류를 선택해주세요.');return}if(subId){const oldMajor=categoryById(majorId),sub=subById(oldMajor,subId);if(parentId!==majorId){oldMajor.children=oldMajor.children.filter(s=>s.id!==subId);major.children.push({...sub,name});state.purchases.forEach(p=>{if(p.subCategoryId===subId){p.majorCategoryId=major.id;p.majorCategory=major.name;p.subCategory=name}});state.cashflows.forEach(f=>{if(f.subCategoryId===subId){f.majorCategoryId=major.id;f.majorCategory=major.name;f.subCategory=name}});state.recurringItems.forEach(r=>{if(r.subCategoryId===subId){r.majorCategoryId=major.id;r.majorCategory=major.name;r.subCategory=name}})}else{sub.name=name;state.purchases.forEach(p=>{if(p.subCategoryId===subId)p.subCategory=name});state.cashflows.forEach(f=>{if(f.subCategoryId===subId)f.subCategory=name});state.recurringItems.forEach(r=>{if(r.subCategoryId===subId)r.subCategory=name})}}else major.children.push({id:uid('sub'),name})}closeDialog('categoryModal');saveState()})
function deleteMajorCategory(id){const c=categoryById(id);if(!c)return;if(!confirm(`대분류 '${c.name}'와 현재 소분류를 목록에서 삭제할까요? 과거 기록은 그대로 유지됩니다.`))return;state.categories=state.categories.filter(x=>x.id!==id);saveState()}
function deleteSubCategory(majorId,subId){const major=categoryById(majorId),sub=subById(major,subId);if(!sub)return;if(!confirm(`소분류 '${sub.name}'을 목록에서 삭제할까요? 과거 기록은 그대로 유지됩니다.`))return;major.children=major.children.filter(s=>s.id!==subId);saveState()}

function download(name,content,type='application/json'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function csv(rows){return '\ufeff'+rows.map(r=>r.map(v=>`"${String(v??'').replace(/"/g,'""')}"`).join(',')).join('\n')}
function exportBackup(){const scope=document.getElementById('backupScope')?.value||'all';let data;if(scope==='all'){data=JSON.parse(JSON.stringify(state));data.backupVersion="42";data.backupScope='all';data.backupCreatedAt=new Date().toISOString();data.backupCounts={cards:(state.cards||[]).length,accounts:(state.accounts||[]).length,purchases:(state.purchases||[]).length,cashflows:(state.cashflows||[]).length,categories:(state.categories||[]).length,recurringItems:(state.recurringItems||[]).length,recurringSkips:(state.recurringSkips||[]).length,debts:(state.debts||[]).length,purposeFunds:(state.purposeFunds||[]).length,loans:(state.loans||[]).length,monthlyBudgets:Object.keys(state.monthlyBudgets||{}).length}}else{data={backupVersion:"41.5",backupScope:scope,backupCreatedAt:new Date().toISOString(),categories:state.categories||[]};if(scope==='transactions'){data.purchases=state.purchases||[];data.cashflows=state.cashflows||[];data.debts=state.debts||[]}if(scope==='cards')data.cards=state.cards||[];if(scope==='accounts')data.accounts=state.accounts||[];if(scope==='recurring'){data.recurringItems=state.recurringItems||[];data.recurringSkips=state.recurringSkips||[]}if(scope==='budget'){data.monthlyBudgets=state.monthlyBudgets||{};data.purposeFunds=state.purposeFunds||[]}}download(`가계부_42차_${scope}_백업_${today()}.json`,JSON.stringify(data,null,2));if(scope==='all')alert(`전체 백업 완료\n카드 ${data.backupCounts.cards}개 · 통장 ${data.backupCounts.accounts}개 · 카드사용 ${data.backupCounts.purchases}건 · 통장내역 ${data.backupCounts.cashflows}건 · 고정항목 ${data.backupCounts.recurringItems}건 · 받을/줄 돈 ${data.backupCounts.debts}건 · 목적자금 ${data.backupCounts.purposeFunds}개`)}
function importBackup(e){const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{state=normalizeState(JSON.parse(r.result));saveState();alert('백업을 불러왔습니다.')}catch(err){console.error(err);alert('올바른 백업 파일이 아닙니다.')}};r.readAsText(f,'utf-8')}
function exportPurchaseCSV(){const rows=[['사용일','카드','카드종류','예산구분','사용처','대분류','소분류','총 구매금액','할부개월','청구월별 금액','메모']];state.purchases.forEach(p=>rows.push([p.date,cardById(p.cardId)?.name||'',cardById(p.cardId)?.cardType==='debit'?'체크카드':'신용카드',(p.budgetSource&&p.budgetSource!=='personal')?(purposeFundById(p.budgetSource)?.name||'목적자금'):'내 생활비',p.merchant,p.majorCategory,p.subCategory,p.totalAmount,p.installmentMonths,p.schedules.map(s=>`${s.billingMonth}:${s.amount}:${s.paid?'납부완료':'예정'}`).join(' / '),p.memo||'']));download(`마파가계부_카드사용_${today()}.csv`,csv(rows),'text/csv;charset=utf-8')}
function exportLedgerCSV(){const rows=[['날짜','구분','항목','대분류','소분류','통장','금액','메모','자동반영']];state.cashflows.forEach(f=>rows.push([f.date,f.type,f.description,f.majorCategory||'',f.subCategory||'',accountById(f.accountId)?.name||'',f.amount,f.memo||'',f.recurringItemId?'매월 자동':'']));allSchedules().filter(s=>s.paid).forEach(s=>rows.push([s.paidDate,'카드값 출금',`${s.card?.name||''} ${s.purchase.merchant}`,'카드값','',accountById(s.paidAccountId)?.name||'',-s.amount,'']));download(`마파가계부_통장내역_${today()}.csv`,csv(rows),'text/csv;charset=utf-8')}
function exportStatsCSV(){const r=getStatsRange(),expense=groupStats(statsEntries('expense',r.start,r.end)),income=groupStats(statsEntries('income',r.start,r.end)),rows=[['기간','구분','대분류','소분류','건수','금액']];expense.forEach(g=>g.subs.forEach(s=>rows.push([r.label,'소비',g.name,s.name,s.count,s.amount])));income.forEach(g=>g.subs.forEach(s=>rows.push([r.label,'소득',g.name,s.name,s.count,s.amount])));download(`마파가계부_분류통계_${today()}.csv`,csv(rows),'text/csv;charset=utf-8')}
function resetAll(){if(confirm('정말 모든 가계부 데이터를 삭제할까요? 되돌릴 수 없습니다.')){state=emptyState();saveState()}}

['mainMonth','purchaseMonthFilter','purchaseCardFilter','purchaseSearch','billingMonthFilter'].forEach(id=>document.getElementById(id).addEventListener(id==='purchaseSearch'?'input':'change',renderAll));
document.getElementById('cashflowSub').addEventListener('change',updateLoanCategoryHint);document.getElementById('cashflowMajor').addEventListener('change',()=>setTimeout(updateLoanCategoryHint,0));document.getElementById('cashflowType').addEventListener('change',()=>setTimeout(updateLoanCategoryHint,0));
document.getElementById('purchaseMajorFilter').addEventListener('change',()=>{fillSubSelect(document.getElementById('purchaseSubFilter'),'expense',document.getElementById('purchaseMajorFilter').value,'',true);renderPurchases()});
document.getElementById('purchaseSubFilter').addEventListener('change',renderPurchases);['recurringTypeFilter','recurringStatusFilter','recurringMethodFilter','recurringTargetFilter','recurringSubFilter'].forEach(id=>document.getElementById(id)?.addEventListener('change',renderRecurring));document.getElementById('recurringMajorFilter')?.addEventListener('change',()=>{document.getElementById('recurringSubFilter').value='';populateRecurringFilters();renderRecurring()});document.getElementById('recurringSearch')?.addEventListener('input',renderRecurring);['debtTypeFilter','debtStatusFilter'].forEach(id=>document.getElementById(id).addEventListener('change',renderDebts));
document.getElementById('statsPeriodMode').addEventListener('change',updateStatsPeriodUI);document.getElementById('statsChartType').addEventListener('change',renderStatistics);['statsMonth','statsYear','statsStart','statsEnd'].forEach(id=>document.getElementById(id).addEventListener('change',renderStatistics));

const thisYear=new Date().getFullYear();document.getElementById('mainMonth').value=currentMonth();document.getElementById('purchaseMonthFilter').value=currentMonth();document.getElementById('billingMonthFilter').value=currentMonth();document.getElementById('statsMonth').value=currentMonth();document.getElementById('statsYear').value=thisYear;document.getElementById('statsStart').value=`${thisYear}-01-01`;document.getElementById('statsEnd').value=today();setupDialogBehavior();syncRecurringCashflows(currentMonth());/* 42차: 확장 데이터와 거래유형 복원이 모두 끝난 뒤 Firebase 시작 */renderAll();updateStatsPeriodUI();



// ===== 9차 확장 기능 =====
function ensureV9State(){state.favorites=Array.isArray(state.favorites)?state.favorites:[];state.preferences=state.preferences||{darkMode:false,lastSearch:'',tabOrder:[]};state.preferences.tabOrder=Array.isArray(state.preferences.tabOrder)?state.preferences.tabOrder:[]}
function applyTheme(){ensureV9State();document.body.classList.toggle('dark',Boolean(state.preferences.darkMode));const b=document.getElementById('darkModeButton');if(b)b.textContent=state.preferences.darkMode?'라이트모드로 바꾸기':'다크모드 켜기';document.querySelector('meta[name="theme-color"]')?.setAttribute('content',state.preferences.darkMode?'#11131a':'#5b6df6')}
function toggleDarkMode(){ensureV9State();state.preferences.darkMode=!state.preferences.darkMode;safeStateLocalWrite476();applyTheme();scheduleCloudSave()}
function historicalAccountBalance(accountId,endDate){let total=Number(accountById(accountId)?.initialBalance||0);state.cashflows.forEach(f=>{const date=(f.recurringItemId&&!f.recurringOverride)?(f.settledDate||''):f.date;if(!date||date>endDate)return;let amt=Number((f.recurringItemId&&!f.recurringOverride)?(f.settledAmount||f.amount||0):f.amount||0);if(f.recurringItemId&&!f.recurringOverride&&!f.settled)return;const aid=(f.recurringItemId&&!f.recurringOverride)?(f.settledAccountId||f.accountId):f.accountId;if(f.type==='income'&&aid===accountId)total+=amt;if(f.type==='expense'&&aid===accountId)total-=amt;if(f.type==='transfer'){if(f.accountId===accountId)total-=amt;if(f.targetAccountId===accountId)total+=amt}});allSchedules().forEach(s=>{if(s.paid&&s.paidAccountId===accountId&&(s.paidDate||'')<=endDate)total-=Number(s.amount||0)});return total}
function renderPurchaseCalendar(){const el=document.getElementById('purchaseCalendar');if(!el)return;const month=document.getElementById('purchaseMonthFilter')?.value||currentMonth(),first=new Date(month+'-01T00:00:00'),start=(first.getDay()+6)%7,days=daysInMonth(month),map={};filteredPurchases().forEach(p=>{if(p.date.slice(0,7)!==month)return;const d=Number(p.date.slice(8));map[d]=map[d]||{amount:0,count:0};map[d].amount+=Number(p.totalAmount);map[d].count++});let cells=Array.from({length:start},()=>'<div class="calendar-day empty-day"></div>');for(let d=1;d<=days;d++){const v=map[d];cells.push(`<div class="calendar-day"><div class="calendar-date">${d}</div>${v?`<div class="calendar-total">${won(v.amount)}</div><div class="calendar-count">${v.count}건</div>`:'<div class="calendar-count">내역 없음</div>'}</div>`)}el.innerHTML=`<div class="calendar-grid">${['월','화','수','목','금','토','일'].map(x=>`<div class="calendar-head">${x}</div>`).join('')}${cells.join('')}</div>`}
function allSearchEntries(){const p=state.purchases.map(x=>({type:'purchase',date:x.date,title:x.merchant,amount:x.totalAmount,detail:`${cardById(x.cardId)?.name||''} ${x.majorCategory||''} ${x.subCategory||''} ${x.memo||''}`,id:x.id}));const f=state.cashflows.map(x=>({type:'cashflow',date:x.date,title:x.description,amount:x.amount,detail:`${accountById(x.accountId)?.name||''} ${x.majorCategory||''} ${x.subCategory||''} ${x.memo||''}`,id:x.id,flowType:x.type}));const d=state.debts.map(x=>({type:'debt',date:x.date,title:`${x.person} · ${x.title}`,amount:debtRemaining(x),detail:x.memo||'',id:x.id,debtType:x.type}));const cards=state.cards.map(x=>({type:'card',date:'',title:x.name,amount:Number(x.limit||0),detail:`${x.cardType==='debit'?'체크카드':'신용카드'} ${accountById(x.accountId)?.name||''} ${x.memo||''}`,id:x.id}));const accounts=state.accounts.map(x=>({type:'account',date:'',title:x.name,amount:accountBalance(x.id),detail:`${x.bank||''} ${x.memo||''}`,id:x.id}));const recurring=state.recurringItems.map(x=>({type:'recurring',date:x.startMonth||'',title:x.description,amount:x.amount,detail:`${x.type==='income'?'고정수입':'고정지출'} ${x.majorCategory||''} ${x.subCategory||''} ${x.memo||''}`,id:x.id}));const budgets=Object.entries(state.monthlyBudgets||{}).map(([m,v])=>({type:'budget',date:m,title:`${m} 생활비 예산`,amount:Number(v||0),detail:'내 생활비 월 예산',id:m}));const funds=(state.purposeFunds||[]).map(x=>({type:'fund',date:x.startMonth||'',title:x.name,amount:Number(x.monthlyAmount||0),detail:`${x.provider||''} ${x.memo||''} ${x.carryover==='carry'?'이월':'초기화'}`,id:x.id}));return [...p,...f,...d,...cards,...accounts,...recurring,...budgets,...funds]}
function renderGlobalSearch(){const el=document.getElementById('globalSearchResults');if(!el)return;ensureV9State();const q=(document.getElementById('globalSearchInput')?.value||'').trim().toLowerCase(),type=document.getElementById('globalSearchType')?.value||'';state.preferences.lastSearch=q;const rows=allSearchEntries().filter(x=>(!type||x.type===type)&&(!q||`${x.title} ${x.detail} ${x.date}`.toLowerCase().includes(q))).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,200);const label=x=>x.type==='purchase'?'카드 사용':x.type==='cashflow'?(x.flowType==='income'?'소득':x.flowType==='expense'?'직접 지출':'통장 이체'):x.type==='debt'?(x.debtType==='receivable'?'받을 돈':'줄 돈'):x.type==='card'?'카드':x.type==='account'?'통장':x.type==='recurring'?'고정항목':x.type==='budget'?'예산':'목적자금';el.innerHTML=rows.length?rows.map(x=>`<div class="search-result"><div class="search-result-head"><div><span class="badge ${x.type==='purchase'||x.type==='card'?'card':x.type==='cashflow'?(x.flowType==='income'?'income':x.flowType==='expense'?'expense':'transfer'):x.type==='debt'?(x.debtType==='receivable'?'income':'expense'):x.type==='account'?'transfer':x.type==='recurring'?'fixed':x.type==='budget'?'expense':'income'}">${label(x)}</span> <b>${esc(x.title)}</b></div><b>${won(x.amount)}</b></div><div class="meta">${x.date} · ${esc(x.detail)}</div></div>`).join(''):'<div class="empty">검색 결과가 없습니다.</div>';safeStateLocalWrite476()}
function switchBudgetTab(id){document.querySelectorAll('[data-budget-tab]').forEach(b=>b.classList.toggle('active',b.dataset.budgetTab===id));document.getElementById('budgetPersonalPanel')?.classList.toggle('active',id==='personal');document.getElementById('budgetPurposePanel')?.classList.toggle('active',id==='purpose')}
function purposeFundById(id){return state.purposeFunds.find(f=>f.id===id)}
function monthsBetween(start,end){if(!start||!end||end<start)return 0;const [sy,sm]=start.split('-').map(Number),[ey,em]=end.split('-').map(Number);return (ey-sy)*12+(em-sm)+1}
function purposeSpent(fundId,month){return state.purchases.filter(p=>p.budgetSource===fundId&&p.date?.slice(0,7)===month).reduce((s,p)=>s+Number(p.totalAmount||0),0)}
function purposeAvailable(f,month){if(month<f.startMonth)return 0;const funded=f.carryover==='carry'?monthsBetween(f.startMonth,month)*Number(f.monthlyAmount||0):Number(f.monthlyAmount||0);const spent=f.carryover==='carry'?state.purchases.filter(p=>p.budgetSource===f.id&&p.date?.slice(0,7)>=f.startMonth&&p.date?.slice(0,7)<=month).reduce((s,p)=>s+Number(p.totalAmount||0),0):purposeSpent(f.id,month);return funded-spent}
function personalMonthExpense(m){return state.purchases.filter(p=>p.date?.slice(0,7)===m&&(p.budgetSource||'personal')==='personal').reduce((s,p)=>s+Number(p.totalAmount||0),0)+state.cashflows.filter(f=>f.type==='expense'&&f.date?.slice(0,7)===m).reduce((s,f)=>s+Number(f.amount||0),0)}
function renderBudget(){const m=document.getElementById('mainMonth')?.value||currentMonth(),summary=monthSummary(m),base=summary.budgetBase,spent=personalMonthExpense(m),purpose=state.purchases.filter(p=>p.date?.slice(0,7)===m&&(p.budgetSource||'personal')!=='personal').reduce((s,p)=>s+Number(p.totalAmount||0),0);const rem=base-spent;['budgetPersonalBase','budgetPersonalSpent','budgetPurposeSpent'].forEach(()=>{});const set=(id,v)=>{const el=document.getElementById(id);if(el)el.textContent=won(v)};set('budgetPersonalBase',base);set('budgetPersonalSpent',spent);const r=document.getElementById('budgetPersonalRemaining');if(r){r.textContent=(rem<0?'-':'')+won(Math.abs(rem));r.classList.toggle('negative',rem<0)}set('budgetPurposeSpent',purpose);const list=document.getElementById('purposeFundList');if(!list)return;list.innerHTML=state.purposeFunds.length?state.purposeFunds.map(f=>{const used=purposeSpent(f.id,m),available=purposeAvailable(f,m);return `<div class="card-box"><div class="top"><strong>${esc(f.name)}</strong><span class="badge ${f.active?'income':'fixed'}">${f.active?'사용 중':'일시정지'}</span></div><div class="meta" style="margin-top:10px">매월 ${won(f.monthlyAmount)} · ${f.carryover==='carry'?'잔액 이월':'매월 초기화'}${f.provider?`<br>제공자: ${esc(f.provider)}`:''}<br>${m} 사용 ${won(used)} · 남은 금액 <b>${available<0?'-':''}${won(Math.abs(available))}</b></div><div class="actions" style="margin-top:12px"><button type="button" class="small-btn" onclick="editPurposeFund('${f.id}')">수정</button><button type="button" class="small-btn danger" onclick="deletePurposeFund('${f.id}')">삭제</button></div></div>`}).join(''):'<div class="empty">등록된 목적자금이 없습니다. 데이트비처럼 별도로 관리할 돈을 추가해보세요.</div>'}
function openPurposeFundModal(){document.getElementById('purposeFundForm').reset();document.getElementById('purposeFundId').value='';document.getElementById('purposeFundStartMonth').value=currentMonth();document.getElementById('purposeFundMonthlyAmount').value=600000;document.getElementById('purposeFundActive').checked=true;document.getElementById('purposeFundModalTitle').textContent='목적자금 등록';openDialog('purposeFundModal')}
function editPurposeFund(id){const f=purposeFundById(id);if(!f)return;document.getElementById('purposeFundId').value=f.id;document.getElementById('purposeFundName').value=f.name;document.getElementById('purposeFundMonthlyAmount').value=f.monthlyAmount;document.getElementById('purposeFundStartMonth').value=f.startMonth;document.getElementById('purposeFundCarryover').value=f.carryover;document.getElementById('purposeFundProvider').value=f.provider||'';document.getElementById('purposeFundActive').checked=f.active!==false;document.getElementById('purposeFundMemo').value=f.memo||'';document.getElementById('purposeFundModalTitle').textContent='목적자금 수정';openDialog('purposeFundModal')}
document.getElementById('purposeFundForm').addEventListener('submit',e=>{e.preventDefault();if(!e.currentTarget.reportValidity())return;const id=document.getElementById('purposeFundId').value,f={id:id||uid('fund'),name:document.getElementById('purposeFundName').value.trim(),monthlyAmount:Number(document.getElementById('purposeFundMonthlyAmount').value||0),startMonth:document.getElementById('purposeFundStartMonth').value,carryover:document.getElementById('purposeFundCarryover').value,provider:document.getElementById('purposeFundProvider').value.trim(),active:document.getElementById('purposeFundActive').checked,memo:document.getElementById('purposeFundMemo').value.trim()};state.purposeFunds=id?state.purposeFunds.map(x=>x.id===id?f:x):[...state.purposeFunds,f];closeDialog('purposeFundModal');saveState()})
function deletePurposeFund(id){const f=purposeFundById(id);if(!f)return;const used=state.purchases.some(p=>p.budgetSource===id);if(used){if(!confirm('이 목적자금을 사용한 카드내역이 있습니다. 목적자금만 삭제하면 해당 내역은 내 생활비로 변경됩니다. 계속할까요?'))return;state.purchases.forEach(p=>{if(p.budgetSource===id)p.budgetSource='personal'})}else if(!confirm('이 목적자금을 삭제할까요?'))return;state.purposeFunds=state.purposeFunds.filter(x=>x.id!==id);saveState()}
function monthExpense(m){const r={start:`${m}-01`,end:`${m}-${String(daysInMonth(m)).padStart(2,'0')}`};return statsEntries('expense',r.start,r.end).reduce((s,x)=>s+x.amount,0)}
function monthIncome(m){const r={start:`${m}-01`,end:`${m}-${String(daysInMonth(m)).padStart(2,'0')}`};return statsEntries('income',r.start,r.end).reduce((s,x)=>s+x.amount,0)}
function renderAssetAssistant(){const el=document.getElementById('assetAssistant');if(!el)return;const m=document.getElementById('mainMonth')?.value||currentMonth(),prev=addMonths(m,-1),exp=monthExpense(m),prevExp=monthExpense(prev),inc=monthIncome(m),budget=Number(state.monthlyBudgets?.[m]||0),remaining=budget?budget-exp:null;const totalNow=state.accounts.reduce((s,a)=>s+accountBalance(a.id),0),endPrev=`${prev}-${String(daysInMonth(prev)).padStart(2,'0')}`,totalPrev=state.accounts.reduce((s,a)=>s+historicalAccountBalance(a.id,endPrev),0),delta=totalNow-totalPrev;const recurringUpcoming=state.recurringItems.filter(r=>r.active&&r.type==='expense'&&recurringDate(r,m)>=today()&&recurringDate(r,m).slice(0,7)===m).length;const msgs=[];if(prevExp>0){const rate=(exp-prevExp)/prevExp*100;msgs.push({tone:rate>15?'warn':rate<-10?'good':'info',title:'소비 변화',text:`이번 달 소비는 지난달보다 ${Math.abs(rate).toFixed(1)}% ${rate>=0?'늘었습니다':'줄었습니다'}.`})}else msgs.push({tone:'info',title:'소비 변화',text:'지난달 비교 데이터가 아직 충분하지 않습니다.'});msgs.push({tone:delta>=0?'good':'danger',title:'순자산 변화',text:`현재 통장 자산은 지난달 말보다 ${delta>=0?'증가':'감소'}했습니다. 변화액은 ${won(Math.abs(delta))}입니다.`});if(budget)msgs.push({tone:remaining>=0?'good':'danger',title:'예산 상태',text:remaining>=0?`이번 달 예산이 ${won(remaining)} 남았습니다.`:`이번 달 예산을 ${won(Math.abs(remaining))} 초과했습니다.`});else msgs.push({tone:'info',title:'예산 제안',text:'월 예산을 설정하면 초과 가능성을 자동으로 알려드릴 수 있습니다.'});msgs.push({tone:recurringUpcoming?'warn':'good',title:'앞으로의 고정지출',text:recurringUpcoming?`이번 달 남은 고정지출이 ${recurringUpcoming}건 예정되어 있습니다.`:'이번 달 앞으로 예정된 고정지출이 없습니다.'});const saving=inc-exp;msgs.push({tone:saving>=0?'good':'danger',title:'이번 달 수지',text:`소득에서 소비를 뺀 금액은 ${saving<0?'-':''}${won(Math.abs(saving))}입니다.`});el.innerHTML=msgs.map(x=>`<div class="assistant-card ${x.tone}"><b>${x.title}</b><span>${x.text}</span></div>`).join('')}
function favoriteTypeLabel(t){return t==='purchase'?'카드 사용':t==='income'?'소득':'직접 지출'}
function renderFavorites(){ensureV9State();const card=f=>`<div class="favorite-card"><div class="favorite-icon">${f.type==='purchase'?'💳':f.type==='income'?'💰':'🧾'}</div><b>${esc(f.name)}</b><div class="meta">${favoriteTypeLabel(f.type)} · ${esc(f.description)}${Number(f.amount)?` · ${won(f.amount)}`:''}</div><div class="actions"><button type="button" class="small-btn primary" onclick="useFavorite('${f.id}')">불러오기</button><button type="button" class="small-btn" onclick="openFavoriteModal('${f.id}')">수정</button><button type="button" class="small-btn danger" onclick="deleteFavorite('${f.id}')">삭제</button></div></div>`;const html=state.favorites.length?state.favorites.map(card).join(''):'<div class="empty">즐겨찾기를 만들면 자주 쓰는 거래를 빠르게 입력할 수 있어요.</div>';const q=document.getElementById('favoriteQuickList'),m=document.getElementById('favoriteManager');if(q)q.innerHTML=html;if(m)m.innerHTML=html}
function openFavoriteModal(id=''){ensureV9State();renderSelectors();const f=state.favorites.find(x=>x.id===id);document.getElementById('favoriteForm').reset();document.getElementById('favoriteId').value=id;document.getElementById('favoriteType').value=f?.type||'purchase';document.getElementById('favoriteName').value=f?.name||'';document.getElementById('favoriteAmount').value=f?.amount||0;document.getElementById('favoriteDescription').value=f?.description||'';document.getElementById('favoriteMemo').value=f?.memo||'';syncFavoriteSelectors(f);openDialog('favoriteModal')}
function syncFavoriteSelectors(f=null){const type=document.getElementById('favoriteType').value,catType=type==='income'?'income':'expense';document.getElementById('favoriteCardWrap').style.display=type==='purchase'?'block':'none';document.getElementById('favoriteAccountWrap').style.display=type==='purchase'?'none':'block';document.getElementById('favoriteCard').innerHTML=state.cards.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('');document.getElementById('favoriteAccount').innerHTML=state.accounts.map(a=>`<option value="${a.id}">${esc(a.name)}</option>`).join('');fillCategorySelectors('favoriteMajor','favoriteSub',catType,f?.majorCategoryId||'',f?.subCategoryId||'');if(f){document.getElementById('favoriteCard').value=f.cardId||'';document.getElementById('favoriteAccount').value=f.accountId||''}}
document.getElementById('favoriteType')?.addEventListener('change',()=>syncFavoriteSelectors());document.getElementById('favoriteMajor')?.addEventListener('change',()=>fillSubSelector('favoriteMajor','favoriteSub'));
document.getElementById('favoriteForm')?.addEventListener('submit',e=>{e.preventDefault();const id=document.getElementById('favoriteId').value,type=document.getElementById('favoriteType').value,majorId=document.getElementById('favoriteMajor').value,major=categoryById(majorId),subId=document.getElementById('favoriteSub').value,sub=subById(major,subId);const f={id:id||uid('fav'),type,name:document.getElementById('favoriteName').value.trim(),amount:Number(document.getElementById('favoriteAmount').value||0),description:document.getElementById('favoriteDescription').value.trim(),cardId:document.getElementById('favoriteCard').value||'',accountId:document.getElementById('favoriteAccount').value||'',majorCategoryId:majorId,subCategoryId:subId,majorCategory:major?.name||'',subCategory:sub?.name||'',memo:document.getElementById('favoriteMemo').value.trim()};state.favorites=id?state.favorites.map(x=>x.id===id?f:x):[...state.favorites,f];closeDialog('favoriteModal');saveState()});
function deleteFavorite(id){if(confirm('이 즐겨찾기를 삭제할까요?')){state.favorites=state.favorites.filter(x=>x.id!==id);saveState()}}
function useFavorite(id){const f=state.favorites.find(x=>x.id===id);if(!f)return;if(f.type==='purchase'){openPurchaseModal();setTimeout(()=>{document.getElementById('purchaseCard').value=f.cardId||'';document.getElementById('purchaseMerchant').value=f.description;document.getElementById('purchaseAmount').value=f.amount||'';document.getElementById('purchaseMajor').value=f.majorCategoryId||'';fillSubSelector('purchaseMajor','purchaseSub',f.subCategoryId||'');document.getElementById('purchaseMemo').value=f.memo||'';updateInstallmentPreview()},0)}else{openCashflowModal(f.type);setTimeout(()=>{document.getElementById('cashflowAccount').value=f.accountId||'';document.getElementById('cashflowDescription').value=f.description;document.getElementById('cashflowAmount').value=f.amount||'';document.getElementById('cashflowMajor').value=f.majorCategoryId||'';fillSubSelector('cashflowMajor','cashflowSub',f.subCategoryId||'');document.getElementById('cashflowMemo').value=f.memo||''},0)}}
const renderAllV8=renderAll;renderAll=function(){renderAllV8();ensureV9State();applyTheme();renderPurchaseCalendar();renderFavorites();renderAssetAssistant();const s=document.getElementById('globalSearchInput');if(s&&!s.value)s.value=state.preferences.lastSearch||'';renderGlobalSearch()}
const switchTabV8=switchTab;switchTab=function(id){switchTabV8(id);if(id==='smart'){renderGlobalSearch();renderAssetAssistant();renderFavorites()}if(id==='purchases')renderPurchaseCalendar()}
document.getElementById('purchaseMonthFilter')?.addEventListener('change',renderPurchaseCalendar);document.getElementById('purchaseCardFilter')?.addEventListener('change',renderPurchaseCalendar);document.getElementById('purchaseMajorFilter')?.addEventListener('change',renderPurchaseCalendar);document.getElementById('purchaseSubFilter')?.addEventListener('change',renderPurchaseCalendar);document.getElementById('purchaseSearch')?.addEventListener('input',renderPurchaseCalendar);document.getElementById('globalSearchInput')?.addEventListener('keydown',e=>{if(e.key==='Enter')renderGlobalSearch()});



// ===== 26차 기반 기능 =====
const parseMoney=v=>Number(String(v??'').replace(/,/g,'').trim()||0);
function formatMoneyInput(el){if(!el)return;const raw=String(el.value||'').replace(/,/g,'');if(raw===''||raw==='-')return;const neg=raw.startsWith('-'),digits=raw.replace(/\D/g,'');el.value=(neg?'-':'')+(digits?Number(digits).toLocaleString('ko-KR'):'');}
function installMoneyInputs(){document.querySelectorAll('.money-input').forEach(el=>{if(el.dataset.moneyReady)return;el.dataset.moneyReady='1';el.addEventListener('input',()=>formatMoneyInput(el));el.addEventListener('focus',()=>el.select())})}
function accountTypeLabel(t){return ({checking:'입출금',savings:'적금·저축',deposit:'예금',cma:'CMA',overdraft:'마이너스통장'})[t]||'입출금'}
function ensure26State(){state.loans=Array.isArray(state.loans)?state.loans:[];state.accounts.forEach(a=>{if(!a.accountType)a.accountType='checking'});state.recurringItems.forEach(r=>{if(r.type==='savings'){r.paymentMethod='transfer';r.targetAccountId=r.targetAccountId||'';r.purposeFundId=r.purposeFundId||''}})}
const oldRenderSelectors26=renderSelectors;renderSelectors=function(){oldRenderSelectors26();ensure26State();const rt=document.getElementById('recurringTargetAccount');if(rt)rt.innerHTML=state.accounts.map(a=>`<option value="${a.id}">${esc(a.name)}</option>`).join('');const pf=document.getElementById('recurringPurposeFund');if(pf)pf.innerHTML='<option value="">연결 안 함</option>'+state.purposeFunds.filter(f=>f.active!==false).map(f=>`<option value="${f.id}">${esc(f.name)}</option>`).join('');const la=document.getElementById('loanInterestAccount');if(la)la.innerHTML='<option value="">선택 안 함</option>'+state.accounts.map(a=>`<option value="${a.id}">${esc(a.name)}</option>`).join('')}
const oldUpdateRecurringPaymentUI26=updateRecurringPaymentUI;updateRecurringPaymentUI=function(){const type=document.getElementById('recurringType')?.value;if(type!=='savings'){oldUpdateRecurringPaymentUI26();document.getElementById('recurringTargetAccountWrap').style.display='none';document.getElementById('recurringPurposeWrap').style.display='none';document.getElementById('recurringPaymentMethodWrap').style.display='';document.getElementById('recurringCardWrap').style.display=document.getElementById('recurringPaymentMethod').value==='card'?'':'none';document.getElementById('recurringAccountLabel').textContent='통장';return}document.getElementById('recurringPaymentMethodWrap').style.display='none';document.getElementById('recurringCardWrap').style.display='none';document.getElementById('recurringAccountWrap').style.display='';document.getElementById('recurringTargetAccountWrap').style.display='';document.getElementById('recurringPurposeWrap').style.display='';document.getElementById('recurringAccountLabel').textContent='출금 통장';document.getElementById('recurringPreview').innerHTML='같은 통장을 선택하면 잔액 변동 없이 저축액만 기록합니다. 다른 통장이면 완료 시 실제 이체로 반영됩니다. 소비에는 포함되지 않아요.'}
document.getElementById('recurringType')?.addEventListener('change',()=>{updateRecurringPaymentUI();setRecurringCategories(document.getElementById('recurringType').value==='savings'?'expense':document.getElementById('recurringType').value)});
const oldOpenRecurringModal26=openRecurringModal;openRecurringModal=function(type='income'){if(type!=='savings')return oldOpenRecurringModal26(type);if(!state.accounts.length){alert('고정저축을 관리할 통장을 먼저 등록해주세요.');return}document.getElementById('recurringForm').reset();document.getElementById('recurringId').value='';document.getElementById('recurringType').value='savings';document.getElementById('recurringDay').value=1;document.getElementById('recurringStartMonth').value=currentMonth();document.getElementById('recurringActive').checked=true;renderSelectors();setRecurringCategories('expense');document.getElementById('recurringModalTitle').textContent='고정저축 등록';updateRecurringPaymentUI();openDialog('recurringModal')}
const oldEditRecurring26=editRecurring;editRecurring=function(id){const r=state.recurringItems.find(x=>x.id===id);if(!r||r.type!=='savings')return oldEditRecurring26(id);document.getElementById('recurringForm').reset();document.getElementById('recurringId').value=r.id;document.getElementById('recurringType').value='savings';document.getElementById('recurringDay').value=r.day;document.getElementById('recurringDescription').value=r.description;document.getElementById('recurringAmount').value=Number(r.amount).toLocaleString('ko-KR');document.getElementById('recurringStartMonth').value=r.startMonth;document.getElementById('recurringEndMonth').value=r.endMonth||'';document.getElementById('recurringActive').checked=r.active;document.getElementById('recurringMemo').value=r.memo||'';renderSelectors();document.getElementById('recurringAccount').value=r.accountId||'';document.getElementById('recurringTargetAccount').value=r.targetAccountId||'';document.getElementById('recurringPurposeFund').value=r.purposeFundId||'';setRecurringCategories('expense',r.majorCategoryId,r.subCategoryId);document.getElementById('recurringModalTitle').textContent='고정저축 수정';updateRecurringPaymentUI();openDialog('recurringModal')}
// 쉼표가 들어간 일반 금액 입력은 기존 저장 로직 전에 숫자로 정리합니다.
;['cashflowForm','debtForm','debtPaymentForm','recurringSettleForm'].forEach(fid=>document.getElementById(fid)?.addEventListener('submit',()=>{document.querySelectorAll('#'+fid+' .money-input').forEach(el=>el.value=String(parseMoney(el.value)))},true));
document.getElementById('recurringForm')?.addEventListener('submit',()=>{if(document.getElementById('recurringType').value!=='savings')document.getElementById('recurringAmount').value=String(parseMoney(document.getElementById('recurringAmount').value))},true);
// 기존 submit보다 먼저 savings를 별도 처리
const recurringForm=document.getElementById('recurringForm');recurringForm?.addEventListener('submit',e=>{if(document.getElementById('recurringType').value!=='savings')return;e.preventDefault();e.stopImmediatePropagation();const source=document.getElementById('recurringAccount').value,target=document.getElementById('recurringTargetAccount').value;if(!accountById(source)||!accountById(target)){alert('저축을 관리할 통장을 선택해주세요.');return}const start=document.getElementById('recurringStartMonth').value,end=document.getElementById('recurringEndMonth').value;if(end&&end<start){alert('종료월은 시작월보다 빠를 수 없습니다.');return}const id=document.getElementById('recurringId').value;const r={id:id||uid('rec'),type:'savings',paymentMethod:'transfer',accountId:source,targetAccountId:target,purposeFundId:document.getElementById('recurringPurposeFund').value||'',cardId:'',description:document.getElementById('recurringDescription').value.trim(),amount:parseMoney(document.getElementById('recurringAmount').value),day:Number(document.getElementById('recurringDay').value),startMonth:start,endMonth:end,active:document.getElementById('recurringActive').checked,majorCategoryId:'',subCategoryId:'',majorCategory:'저축',subCategory:'고정저축',memo:document.getElementById('recurringMemo').value.trim()};state.recurringItems=id?state.recurringItems.map(x=>x.id===id?r:x):[...state.recurringItems,r];closeDialog('recurringModal');saveState()},true);
function savingsRowsForMonth(m){return state.cashflows.filter(f=>f.type==='transfer'&&f.recurringSavings&&f.date?.slice(0,7)===m)}
function plannedSavingsForMonth(m){return state.recurringItems.filter(r=>r.type==='savings'&&r.active&&r.startMonth<=m&&(!r.endMonth||r.endMonth>=m)).reduce((s,r)=>s+Number(r.amount||0),0)}
function completedSavingsForMonth(m){return savingsRowsForMonth(m).reduce((s,f)=>s+Number(f.amount||0),0)}
function recurringSavingsHtml(r){const src=accountById(r.accountId)?.name||'출금통장',dst=accountById(r.targetAccountId)?.name||'입금통장';return `<div class="two-line-row"><div class="row-top"><span>${esc(r.description)}</span><span>${won(r.amount)}</span></div><div class="row-sub"><span>매월 ${r.day}일 · ${esc(src)} → ${esc(dst)}${r.purposeFundId?' · '+esc(purposeFundById(r.purposeFundId)?.name||'목적자금'):''}</span><span><button class="small-btn" onclick="editRecurring('${r.id}')">수정</button> <button class="small-btn danger" onclick="deleteRecurring('${r.id}')">삭제</button></span></div></div>`}
const oldRenderRecurring26=renderRecurring;
// savings는 기존 자동 cashflow 생성에서 제외하고 월 상태에 직접 표시
const oldSyncRecurringCashflows26=syncRecurringCashflows;syncRecurringCashflows=function(targetMonth){const savings=state.recurringItems.filter(r=>r.type==='savings');state.recurringItems=state.recurringItems.filter(r=>r.type!=='savings');const changed=oldSyncRecurringCashflows26(targetMonth);state.recurringItems=[...state.recurringItems,...savings];return changed}
const oldRenderRecurringMonthlyStatus26=renderRecurringMonthlyStatus;renderRecurringMonthlyStatus=function(){oldRenderRecurringMonthlyStatus26();const el=document.getElementById('recurringMonthlyStatus');if(!el)return;const m=document.getElementById('mainMonth').value||currentMonth();const savings=state.recurringItems.filter(r=>r.type==='savings'&&r.active&&r.startMonth<=m&&(!r.endMonth||r.endMonth>=m));if(!savings.length)return;const completed=savingsRowsForMonth(m);const html=`<div style="margin-top:12px"><h3>고정저축</h3>${savings.map(r=>{const done=completed.find(f=>f.recurringItemId===r.id);return `<div class="two-line-row"><div class="row-top"><span>${esc(r.description)}</span><span>${won(r.amount)}</span></div><div class="row-sub"><span>${esc(accountById(r.accountId)?.name||'')} → ${esc(accountById(r.targetAccountId)?.name||'')}</span><span>${done?'<span class="badge paid">완료</span> <button class="small-btn" onclick="undoSavings(\''+done.id+'\')">완료 취소</button>':'<button class="small-btn primary" onclick="completeSavings(\''+r.id+'\',\''+m+'\')">이체 완료</button>'}</span></div></div>`}).join('')}</div>`;el.insertAdjacentHTML('beforeend',html)}
function completeSavings(id,m){const r=state.recurringItems.find(x=>x.id===id);if(!r)return;state.cashflows.push({id:uid('flow'),type:'transfer',date:`${m}-${String(clampDay(m,r.day)).padStart(2,'0')}`,accountId:r.accountId,targetAccountId:r.targetAccountId,description:r.description,amount:Number(r.amount),majorCategory:'저축',subCategory:'고정저축',memo:r.memo||'',recurringItemId:r.id,recurringMonth:m,recurringSavings:true,recurringOverride:true,purposeFundId:r.purposeFundId||''});saveState()}
function undoSavings(flowId){if(!confirm('저축 이체 완료를 취소할까요?'))return;state.cashflows=state.cashflows.filter(f=>f.id!==flowId);saveState()}
// account modal/save supports type and negative values
const oldOpenAccountModal26=openAccountModal;openAccountModal=function(){oldOpenAccountModal26();document.getElementById('accountType').value='checking';document.getElementById('accountInitial').type='text';installMoneyInputs()}
const oldEditAccount26=editAccount;editAccount=function(id){oldEditAccount26(id);const a=accountById(id);document.getElementById('accountType').value=a?.accountType||'checking';document.getElementById('accountInitial').type='text';document.getElementById('accountInitial').value=Number(a?.initialBalance||0).toLocaleString('ko-KR');installMoneyInputs()}
document.getElementById('accountForm')?.addEventListener('submit',e=>{e.preventDefault();e.stopImmediatePropagation();if(!e.currentTarget.reportValidity())return;const id=document.getElementById('accountId').value,old=state.accounts.find(x=>x.id===id),accountId=id||uid('acc'),name=document.getElementById('accountName').value.trim(),accountType=document.getElementById('accountType').value,initialBalance=parseMoney(document.getElementById('accountInitial').value),interest=Math.max(0,parseMoney(document.getElementById('overdraftInterestAmount')?.value||0)),interestDay=Math.min(31,Math.max(1,Number(document.getElementById('overdraftInterestDay')?.value||1))),interestStartMonth=document.getElementById('overdraftInterestStartMonth')?.value||currentMonth(),isOverdraft=accountType==='overdraft'||initialBalance<0;let recurringItemId=old?.overdraftInterestRecurringId||'';if(isOverdraft&&interest>0){const {major,sub}=expenseCategoryForLoan27();let r=state.recurringItems.find(x=>x.id===recurringItemId);const val={id:recurringItemId||uid('rec'),type:'expense',paymentMethod:'account',accountId,cardId:'',description:`대출이자_${name}`,amount:interest,day:interestDay,startMonth:interestStartMonth,endMonth:'',active:true,majorCategoryId:major.id,subCategoryId:sub.id,majorCategory:major.name,subCategory:sub.name,memo:'마이너스대출 통장에서 자동 생성'};if(r)Object.assign(r,val);else state.recurringItems.push(val);recurringItemId=val.id}else if(recurringItemId){state.recurringItems=state.recurringItems.filter(x=>x.id!==recurringItemId);recurringItemId=''}const a={id:accountId,name,bank:document.getElementById('accountBank').value.trim(),accountType,initialBalance,overdraftLimit:isOverdraft?Math.max(0,parseMoney(document.getElementById('overdraftLimit')?.value||0)):0,overdraftInterestAmount:isOverdraft?interest:0,overdraftInterestDay:interestDay,overdraftInterestStartMonth:interestStartMonth,overdraftInterestRecurringId:recurringItemId,memo:document.getElementById('accountMemo').value.trim(),color:safeColor(document.getElementById('accountColor').value)};state.accounts=id?state.accounts.map(x=>x.id===id?a:x):[...state.accounts,a];closeDialog('accountModal');saveState()},true)
// loans
function openLoanModal(id=''){ensure26State();renderSelectors();const l=state.loans.find(x=>x.id===id);document.getElementById('loanForm').reset();document.getElementById('loanId').value=id;document.getElementById('loanName').value=l?.name||'';document.getElementById('loanBank').value=l?.bank||'';document.getElementById('loanBalance').value=l?Number(l.balance).toLocaleString('ko-KR'):'';document.getElementById('loanStartDate').value=l?.startDate||'';document.getElementById('loanInterestAmount').value=l?Number(l.interestAmount||0).toLocaleString('ko-KR'):'0';document.getElementById('loanInterestDay').value=l?.interestDay||1;document.getElementById('loanInterestAccount').value=l?.interestAccountId||'';document.getElementById('loanActive').checked=l?.active!==false;document.getElementById('loanMemo').value=l?.memo||'';document.getElementById('loanModalTitle').textContent=id?'일반대출 수정':'일반대출 등록';installMoneyInputs();openDialog('loanModal')}
document.getElementById('loanForm')?.addEventListener('submit',e=>{e.preventDefault();const id=document.getElementById('loanId').value,old=state.loans.find(x=>x.id===id);let recurringItemId=old?.recurringItemId||'';const interest=parseMoney(document.getElementById('loanInterestAmount').value),accountId=document.getElementById('loanInterestAccount').value,name=document.getElementById('loanName').value.trim();if(interest>0&&accountId){let r=state.recurringItems.find(x=>x.id===recurringItemId);const cat=categoriesOf('expense')[0],sub=cat?.children?.[0];const val={id:recurringItemId||uid('rec'),type:'expense',paymentMethod:'account',accountId,cardId:'',description:`${name} 대출이자`,amount:interest,day:Number(document.getElementById('loanInterestDay').value||1),startMonth:currentMonth(),endMonth:'',active:true,majorCategoryId:cat?.id||'',subCategoryId:sub?.id||'',majorCategory:cat?.name||'기타',subCategory:sub?.name||'미분류',memo:'대출관리에서 자동 생성'};if(r)Object.assign(r,val);else state.recurringItems.push(val);recurringItemId=val.id}else if(recurringItemId){state.recurringItems=state.recurringItems.filter(x=>x.id!==recurringItemId);recurringItemId=''}const l={id:id||uid('loan'),name,bank:document.getElementById('loanBank').value.trim(),loanType:'general',balance:parseMoney(document.getElementById('loanBalance').value),interestAmount:interest,interestDay:Number(document.getElementById('loanInterestDay').value||1),interestAccountId:accountId,startDate:document.getElementById('loanStartDate').value,memo:document.getElementById('loanMemo').value.trim(),active:document.getElementById('loanActive').checked,recurringItemId};state.loans=id?state.loans.map(x=>x.id===id?l:x):[...state.loans,l];closeDialog('loanModal');saveState()})
function deleteLoan(id){const l=state.loans.find(x=>x.id===id);if(!l||!confirm('이 대출을 삭제할까요? 연결된 대출이자 고정지출도 삭제됩니다.'))return;if(l.recurringItemId)state.recurringItems=state.recurringItems.filter(r=>r.id!==l.recurringItemId);state.loans=state.loans.filter(x=>x.id!==id);saveState()}
function renderLoans(){ensure26State();const overdrafts=activeAccounts4823().map(a=>({a,b:accountBalance(a.id)})).filter(x=>x.b<0),overdraftTotal=overdrafts.reduce((s,x)=>s+Math.abs(x.b),0),general=state.loans.filter(l=>l.active!==false),generalTotal=general.reduce((s,l)=>s+Number(l.balance||0),0),m=document.getElementById('mainMonth')?.value||currentMonth();const set=(id,v)=>{const e=document.getElementById(id);if(e)e.textContent=won(v)};set('overdraftTotal',overdraftTotal);set('generalLoanTotal',generalTotal);set('allLoanTotal',overdraftTotal+generalTotal);set('monthlySavingsTotal',completedSavingsForMonth(m));const rows=[...overdrafts.map(x=>`<div class="two-line-row"><div class="row-top"><span>${esc(x.a.name)} <span class="badge expense">마이너스통장</span></span><span class="loan-negative">${won(Math.abs(x.b))}</span></div><div class="row-sub"><span>${esc(x.a.bank||'')} · 통장잔액에서 자동 계산</span><span></span></div></div>`),...general.map(l=>`<div class="two-line-row"><div class="row-top"><span>${esc(l.name)}</span><span>${won(l.balance)}</span></div><div class="row-sub"><span>${esc(l.bank||'')} · 월 이자 ${won(l.interestAmount||0)}</span><span><button class="small-btn" onclick="openLoanModal('${l.id}')">수정</button> <button class="small-btn danger" onclick="deleteLoan('${l.id}')">삭제</button></span></div></div>`)];const el=document.getElementById('loanList');if(el)el.innerHTML=rows.length?rows.join(''):'<div class="empty">등록되거나 자동 감지된 대출이 없습니다.</div>'}
// compact recurring card html override
// top summary details and savings
function openMonthlyDetail(kind){const m=document.getElementById('mainMonth').value||currentMonth();if(kind==='income'||kind==='expense')switchTab(kind==='income'?'accounts':'purchases');else if(kind==='card')switchTab('payments');else if(kind==='budget')switchTab('budget');else if(kind==='savings')switchTab('loans')}
function bindSummaryClicks(){[['budgetStat','budget'],['statIncome','income'],['statConsumption','expense'],['statCardDue','card'],['savingsStat','savings']].forEach(([id,k])=>{const el=document.getElementById(id)?.closest('.stat')||document.getElementById(id);if(el&&!el.dataset.clickReady){el.dataset.clickReady='1';el.classList.add('clickable-stat');el.addEventListener('click',()=>openMonthlyDetail(k))}})}
function runDataDiagnostics(){ensure26State();const issues=[];state.cards.forEach(c=>{if(c.accountId&&!accountById(c.accountId))issues.push(`카드 ${c.name}: 연결 통장 없음`)});state.recurringItems.forEach(r=>{if(r.type==='savings'&&(!accountById(r.accountId)||!accountById(r.targetAccountId)))issues.push(`고정저축 ${r.description}: 통장 연결 오류`)});const el=document.getElementById('diagnosticResult');if(el)el.innerHTML=`<b>${issues.length?'확인 필요':'정상'}</b><br>통장 ${state.accounts.length}개 · 카드 ${state.cards.length}개 · 거래 ${state.purchases.length+state.cashflows.length}건 · 고정항목 ${state.recurringItems.length}개 · 대출 ${state.loans.length}개<br>${issues.length?issues.map(esc).join('<br>'):'연결 오류가 발견되지 않았습니다.'}`}
const oldRenderTop26=renderTop;
const oldRenderAll26=renderAll;renderAll=function(){ensure26State();oldRenderAll26();renderLoans();installMoneyInputs();bindSummaryClicks()}
const oldSwitchTab26=switchTab;switchTab=function(id){oldSwitchTab26(id);if(id==='loans')renderLoans()}
TAB_INFO.loans=['대출·저축','마이너스통장과 일반대출, 고정저축을 관리합니다.'];TAB_INFO.recurring=['고정수입·지출·저축','매월 반복되는 돈의 흐름을 관리합니다.'];


// ===== 27차 실제 안정화·검증 레이어 =====
const APP_VERSION_27='41.2';
const BACKUP_META_KEY_27='mapa-household-book-last-backup-v27-4';

function expenseCategoryForLoan27(){
  let major=state.categories.find(c=>c.type==='expense'&&c.name==='금융·대출');
  if(!major){major={id:uid('cat'),type:'expense',icon:'🏦',name:'금융·대출',children:[]};state.categories.push(major)}
  let sub=major.children.find(x=>x.name==='대출이자');
  if(!sub){sub={id:uid('sub'),name:'대출이자'};major.children.push(sub)}
  return {major,sub};
}
function sanitizeState27(){
  ensure26State();
  expenseCategoryForLoan27();
  const savingsIds=new Set(state.recurringItems.filter(r=>r.type==='savings').map(r=>r.id));
  state.cashflows=state.cashflows.filter(f=>!(savingsIds.has(f.recurringItemId)&&f.generatedByRecurring&&!f.recurringSavings));
  const seenSavings=new Set();
  state.cashflows=state.cashflows.filter(f=>{
    if(!(f.type==='transfer'&&f.recurringSavings))return true;f.recurringOverride=true;
    const k=`${f.recurringItemId||''}|${f.recurringMonth||f.date?.slice(0,7)||''}`;
    if(seenSavings.has(k))return false;seenSavings.add(k);return true;
  });
  state.loans=state.loans.map(l=>({...l,balance:Math.abs(Number(l.balance||0)),interestAmount:Math.max(0,Number(l.interestAmount||0)),active:l.active!==false}));
  state.version=13;
}

// 고정저축은 예정 거래를 자동으로 지출 생성하지 않습니다.
const syncRecurringCashflowsBefore27=syncRecurringCashflows;

function budgetMetrics27(month){
  const baseSummary=monthSummaryBase27(month);
  const personalSpent=personalMonthExpense(month);
  const purposeSpentTotal=state.purchases.filter(p=>p.date?.slice(0,7)===month&&(p.budgetSource||'personal')!=='personal').reduce((s,p)=>s+Number(p.totalAmount||0),0);
  const savingsPlanned=plannedSavingsForMonth(month);
  const savingsCompleted=completedSavingsForMonth(month);
  return {...baseSummary,personalSpent,purposeSpentTotal,savingsPlanned,savingsCompleted,remainingBudget:baseSummary.budgetBase-personalSpent-savingsPlanned};
}
const monthSummaryBase27=monthSummary;
monthSummary=function(month){
  const s=monthSummaryBase27(month);
  const personalSpent=personalMonthExpense(month),savingsPlanned=plannedSavingsForMonth(month),savingsCompleted=completedSavingsForMonth(month);
  return {...s,savingsPlanned,savingsCompleted,remainingBudget:s.budgetBase-personalSpent-savingsPlanned};
};


renderBudget=function(){
  const m=document.getElementById('mainMonth')?.value||currentMonth(),s=budgetMetrics27(m);
  const set=(id,v)=>{const el=document.getElementById(id);if(el)el.textContent=won(v)};
  set('budgetPersonalBase',s.budgetBase);set('budgetPersonalSpent',s.personalSpent);set('budgetSavingsPlanned',s.savingsPlanned);set('budgetSavingsCompleted',s.savingsCompleted);set('budgetPurposeSpent',s.purposeSpentTotal);
  const r=document.getElementById('budgetPersonalRemaining');if(r){r.textContent=(s.remainingBudget<0?'-':'')+won(Math.abs(s.remainingBudget));r.classList.toggle('negative',s.remainingBudget<0)}
  const list=document.getElementById('purposeFundList');if(!list)return;
  list.innerHTML=state.purposeFunds.length?state.purposeFunds.map(f=>{const used=purposeSpent(f.id,m),available=purposeAvailable(f,m);return `<div class="two-line-row"><div class="row-top"><span>${esc(f.name)} <span class="badge ${f.active?'income':'fixed'}">${f.active?'사용 중':'일시정지'}</span></span><span>${available<0?'-':''}${won(Math.abs(available))}</span></div><div class="row-sub"><span>매월 ${won(f.monthlyAmount)} · ${m} 사용 ${won(used)} · ${f.carryover==='carry'?'잔액 이월':'매월 초기화'}${f.provider?' · '+esc(f.provider):''}</span><span><button class="small-btn" onclick="editPurposeFund('${f.id}')">수정</button><button class="small-btn danger" onclick="deletePurposeFund('${f.id}')">삭제</button></span></div></div>`}).join(''):'<div class="empty">등록된 목적자금이 없습니다.</div>';
};

function recurringKindLabel27(r){return r.type==='income'?'고정수입':r.type==='savings'?'고정저축':'고정지출'}
function recurringTargetText27(r){if(r.type==='savings')return `${accountById(r.accountId)?.name||'출금통장'} → ${accountById(r.targetAccountId)?.name||'입금통장'}`;if(r.type==='expense'&&r.paymentMethod==='card')return cardById(r.cardId)?.name||'카드 미지정';return accountById(r.accountId)?.name||'통장 미지정'}
recurringItemHtml=function(r){
  const cat=r.type==='savings'?'저축 · 통장간 이동':categoryDisplay(r.majorCategory,r.subCategory,r.majorCategoryId);
  return `<div class="two-line-row"><div class="row-top"><span>${esc(r.description)} <span class="badge ${r.type==='income'?'income':r.type==='savings'?'transfer':'expense'}">${recurringKindLabel27(r)}</span></span><span>${won(r.amount)}</span></div><div class="row-sub"><span>매월 ${r.day}일 · ${esc(recurringTargetText27(r))} · ${esc(cat)} · ${r.active?'사용 중':'일시정지'}</span><span><button class="small-btn ${r.active?'primary':''}" onclick="toggleRecurring('${r.id}')">${r.active?'ON':'OFF'}</button><button class="small-btn" onclick="editRecurring('${r.id}')">수정</button><button class="small-btn danger" onclick="deleteRecurring('${r.id}')">삭제</button></span></div></div>`;
};
recurringSavingsHtml=recurringItemHtml;

function renderRecurringMonthSummary27(){
  const m=document.getElementById('mainMonth')?.value||currentMonth(),s=budgetMetrics27(m),ml=`${Number(m.slice(5,7))}월`;
  const values={recurringBudgetValue:s.remainingBudget,recurringIncomeValue:s.income,recurringExpenseValue:s.consumption,recurringSavingsValue:s.savingsCompleted,recurringCardValue:s.cardDue};
  const labels={recurringBudgetLabel:`${ml} 남은 예산`,recurringIncomeLabel:`${ml} 소득`,recurringExpenseLabel:`${ml} 소비`,recurringSavingsLabel:`${ml} 저축`,recurringCardLabel:`${ml} 카드 결제예정`};
  Object.entries(labels).forEach(([id,v])=>{const e=document.getElementById(id);if(e)e.textContent=v});
  Object.entries(values).forEach(([id,v])=>{const e=document.getElementById(id);if(e){e.textContent=(v<0?'-':'')+won(Math.abs(v));e.classList.toggle('negative',v<0)}});
}

renderRecurring=function(){
  populateRecurringFilters();
  const type=document.getElementById('recurringTypeFilter')?.value||'',status=document.getElementById('recurringStatusFilter')?.value||'',method=document.getElementById('recurringMethodFilter')?.value||'',target=document.getElementById('recurringTargetFilter')?.value||'',major=document.getElementById('recurringMajorFilter')?.value||'',sub=document.getElementById('recurringSubFilter')?.value||'',q=(document.getElementById('recurringSearch')?.value||'').trim().toLowerCase();
  const filtered=state.recurringItems.filter(r=>{const rm=r.type==='savings'?'transfer':r.type==='income'?'account':(r.paymentMethod||'account');const rt=rm==='card'?'card:'+r.cardId:'account:'+r.accountId;return(!type||r.type===type)&&(!status||(status==='active'?r.active:!r.active))&&(!method||rm===method)&&(!target||rt===target)&&(!major||r.majorCategoryId===major)&&(!sub||r.subCategoryId===sub)&&(!q||`${r.description} ${r.memo||''} ${r.majorCategory||''} ${r.subCategory||''} ${recurringTargetText27(r)}`.toLowerCase().includes(q))}).sort((a,b)=>a.day-b.day||a.description.localeCompare(b.description));
  const incomes=filtered.filter(r=>r.type==='income'),expenses=filtered.filter(r=>r.type==='expense'),savings=filtered.filter(r=>r.type==='savings');
  const put=(id,rows,empty)=>{const e=document.getElementById(id);if(e)e.innerHTML=rows.length?rows.map(recurringItemHtml).join(''):`<div class="empty">${empty}</div>`};
  put('recurringIncomeList',incomes,'조건에 맞는 고정수입이 없습니다.');put('recurringExpenseList',expenses,'조건에 맞는 고정지출이 없습니다.');put('recurringSavingsList',savings,'조건에 맞는 고정저축이 없습니다.');put('fixedSavingsList',state.recurringItems.filter(r=>r.type==='savings').sort((a,b)=>a.day-b.day),'등록된 고정저축이 없습니다.');
  document.getElementById('recurringIncomeSection').style.display=type&&type!=='income'?'none':'block';document.getElementById('recurringExpenseSection').style.display=type&&type!=='expense'?'none':'block';document.getElementById('recurringSavingsSection').style.display=type&&type!=='savings'?'none':'block';
  const inc=incomes.reduce((x,r)=>x+Number(r.amount||0),0),exp=expenses.reduce((x,r)=>x+Number(r.amount||0),0),sav=savings.reduce((x,r)=>x+Number(r.amount||0),0),net=inc-exp-sav;
  document.getElementById('recurringIncomeCount').textContent=`${incomes.length}건`;document.getElementById('recurringExpenseCount').textContent=`${expenses.length}건`;document.getElementById('recurringSavingsCount').textContent=`${savings.length}건`;document.getElementById('recurringFilteredCount').textContent=`${filtered.length}건`;document.getElementById('recurringFilteredIncome').textContent=won(inc);document.getElementById('recurringFilteredExpense').textContent=won(exp);document.getElementById('recurringFilteredSavings').textContent=won(sav);document.getElementById('recurringFilteredNet').textContent=(net<0?'-':'')+won(Math.abs(net));document.getElementById('recurringFilteredNet').className=net<0?'negative':'positive';
  renderRecurringMonthSummary27();renderRecurringMonthlyStatus();renderNextRecurringSchedule();
};


function cancelRecurringCardMonth(purchaseId){
  const p=state.purchases.find(x=>x.id===purchaseId);if(!p||!p.recurringItemId||!p.recurringMonth)return;
  if(!confirm(`${p.merchant}을(를) ${Number(p.recurringMonth.slice(5,7))}월에만 취소할까요?\n\n이 달 소비·남은 예산·카드 결제예정에서 제외되고, 고정항목 자체는 다음 달부터 계속 유지됩니다.`))return;
  const key=recurringSkipKey(p.recurringItemId,p.recurringMonth);if(!state.recurringSkips.includes(key))state.recurringSkips.push(key);
  state.purchases=state.purchases.filter(x=>x.id!==purchaseId);saveState();
}
function restoreRecurringCardMonth(recurringId,month){
  const key=recurringSkipKey(recurringId,month);state.recurringSkips=state.recurringSkips.filter(x=>x!==key);saveState();
}


function detailRow27(title,amount,meta,badge=''){return `<div class="two-line-row"><div class="row-top"><span>${esc(title)}${badge?' '+badge:''}</span><span>${amount<0?'-':''}${won(Math.abs(amount))}</span></div><div class="row-sub"><span>${esc(meta||'')}</span><span></span></div></div>`}
openMonthlyDetail=function(kind){
  const m=document.getElementById('mainMonth').value||currentMonth(),s=budgetMetrics27(m),body=document.getElementById('monthlyDetailBody'),summary=document.getElementById('monthlyDetailSummary'),title=document.getElementById('monthlyDetailTitle');let rows=[];
  if(kind==='income'){title.textContent=`${Number(m.slice(5,7))}월 소득 내역`;rows=state.cashflows.filter(f=>f.type==='income'&&f.date?.slice(0,7)===m).sort((a,b)=>a.date.localeCompare(b.date)).map(f=>detailRow27(f.description,Number(f.amount),`${f.date} · ${accountById(f.accountId)?.name||'통장'} · ${categoryPath(f.majorCategory,f.subCategory)}`));summary.innerHTML=`합계 <b>${won(s.income)}</b>`}
  else if(kind==='expense'){title.textContent=`${Number(m.slice(5,7))}월 소비 내역`;const p=state.purchases.filter(x=>x.date?.slice(0,7)===m).map(x=>({date:x.date,html:detailRow27(x.merchant,Number(x.totalAmount),`${x.date} · ${cardById(x.cardId)?.name||'카드'} · ${categoryPath(x.majorCategory,x.subCategory)}`)})),f=state.cashflows.filter(x=>x.type==='expense'&&x.date?.slice(0,7)===m).map(x=>({date:x.date,html:detailRow27(x.description,Number(x.amount),`${x.date} · ${accountById(x.accountId)?.name||'통장'} · ${categoryPath(x.majorCategory,x.subCategory)}`)}));rows=[...p,...f].sort((a,b)=>a.date.localeCompare(b.date)).map(x=>x.html);summary.innerHTML=`소비 합계 <b>${won(s.consumption)}</b> · 내 생활비 사용 <b>${won(s.personalSpent)}</b>`}
  else if(kind==='card'){title.textContent=`${Number(m.slice(5,7))}월 카드 결제예정`;rows=allSchedules().filter(x=>x.billingMonth===m).sort((a,b)=>(a.card?.name||'').localeCompare(b.card?.name||'')).map(x=>detailRow27(x.purchase.merchant,Number(x.amount),`${x.card?.name||'카드'} · ${Number(x.scheduleIndex)+1}/${x.purchase.installmentMonths||1}회 · ${x.paid?'납부 완료':'결제 예정'}`));summary.innerHTML=`청구 합계 <b>${won(s.cardDue)}</b>`}
  else if(kind==='savings'){title.textContent=`${Number(m.slice(5,7))}월 저축 내역`;const completed=savingsRowsForMonth(m);rows=state.recurringItems.filter(r=>r.type==='savings'&&r.active&&r.startMonth<=m&&(!r.endMonth||r.endMonth>=m)).sort((a,b)=>a.day-b.day).map(r=>{const done=completed.find(f=>f.recurringItemId===r.id);return detailRow27(r.description,Number(r.amount),`${recurringTargetText27(r)} · ${done?'이체 완료':'이체 예정'}`)});summary.innerHTML=`예정 <b>${won(s.savingsPlanned)}</b> · 완료 <b>${won(s.savingsCompleted)}</b>`}
  else {title.textContent=`${Number(m.slice(5,7))}월 예산 상세`;rows=[detailRow27('예산 기준',s.budgetBase,s.hasBudget?'직접 설정한 월 예산':'별도 설정 전: 해당 월 소득 자동 적용'),detailRow27('내 생활비 사용',-s.personalSpent,'카드 구매금액과 직접 지출 중 내 생활비'),detailRow27('저축 배정(고정·일회성)',-s.savingsPlanned,'저축은 소비와 별도로 차감'),detailRow27('목적자금 사용',-s.purposeSpentTotal,'내 생활비 예산에서는 제외'),detailRow27('남은 예산',s.remainingBudget,'상단과 예산 탭에 동일하게 표시')];summary.innerHTML=`남은 예산 <b class="${s.remainingBudget<0?'negative':'positive'}">${s.remainingBudget<0?'-':''}${won(Math.abs(s.remainingBudget))}</b>`}
  body.innerHTML=rows.length?rows.join(''):'<div class="empty">해당 월 내역이 없습니다.</div>';openDialog('monthlyDetailModal');
};

// 모든 주요 금액 입력칸 쉼표 처리 및 저장 전 숫자화
['cardForm','purchaseForm','purposeFundForm','favoriteForm'].forEach(fid=>document.getElementById(fid)?.addEventListener('submit',()=>{document.querySelectorAll('#'+fid+' .money-input').forEach(el=>el.value=String(parseMoney(el.value)))},true));
const openPurchaseModalBefore27=openPurchaseModal;openPurchaseModal=function(id=''){openPurchaseModalBefore27(id);const p=id?purchaseById(id):null;if(p)document.getElementById('purchaseAmount').value=Number(p.totalAmount||0).toLocaleString('ko-KR');installMoneyInputs()};
const editPurposeFundBefore27=editPurposeFund;editPurposeFund=function(id){editPurposeFundBefore27(id);const f=purposeFundById(id);if(f)document.getElementById('purposeFundMonthlyAmount').value=Number(f.monthlyAmount||0).toLocaleString('ko-KR');installMoneyInputs()};
const openPurposeFundModalBefore27=openPurposeFundModal;openPurposeFundModal=function(){openPurposeFundModalBefore27();document.getElementById('purposeFundMonthlyAmount').value='600,000';installMoneyInputs()};

// 대출 저장: 이자 고정지출의 시작월·활성상태·분류를 안정적으로 유지
const loanForm27=document.getElementById('loanForm');loanForm27?.addEventListener('submit',e=>{
  e.preventDefault();e.stopImmediatePropagation();
  const id=document.getElementById('loanId').value,old=state.loans.find(x=>x.id===id),name=document.getElementById('loanName').value.trim(),interest=Math.max(0,parseMoney(document.getElementById('loanInterestAmount').value)),accountId=document.getElementById('loanInterestAccount').value,active=document.getElementById('loanActive').checked,interestStartMonth=document.getElementById('loanInterestStartMonth').value||currentMonth();let recurringItemId=old?.recurringItemId||'';
  if(interest>0&&accountId){const {major,sub}=expenseCategoryForLoan27();let r=state.recurringItems.find(x=>x.id===recurringItemId);const val={id:recurringItemId||uid('rec'),type:'expense',paymentMethod:'account',accountId,cardId:'',description:`대출이자_${name}`,amount:interest,day:Number(document.getElementById('loanInterestDay').value||1),startMonth:interestStartMonth,endMonth:'',active,majorCategoryId:major.id,subCategoryId:sub.id,majorCategory:major.name,subCategory:sub.name,memo:'대출관리에서 자동 생성'};if(r)Object.assign(r,val);else state.recurringItems.push(val);recurringItemId=val.id}
  else if(recurringItemId){state.recurringItems=state.recurringItems.filter(x=>x.id!==recurringItemId);recurringItemId=''}
  const l={id:id||uid('loan'),name,bank:document.getElementById('loanBank').value.trim(),loanType:'general',balance:Math.abs(parseMoney(document.getElementById('loanBalance').value)),interestAmount:interest,interestDay:Number(document.getElementById('loanInterestDay').value||1),interestStartMonth,interestAccountId:accountId,startDate:document.getElementById('loanStartDate').value,memo:document.getElementById('loanMemo').value.trim(),active,recurringItemId};state.loans=id?state.loans.map(x=>x.id===id?l:x):[...state.loans,l];closeDialog('loanModal');saveState();
},true);

function stateCounts27(st){return {accounts:(st.accounts||[]).length,cards:(st.cards||[]).length,purchases:(st.purchases||[]).length,cashflows:(st.cashflows||[]).length,categories:(st.categories||[]).length,recurringItems:(st.recurringItems||[]).length,recurringSkips:(st.recurringSkips||[]).length,monthlyBudgets:Object.keys(st.monthlyBudgets||{}).length,debts:(st.debts||[]).length,purposeFunds:(st.purposeFunds||[]).length,loans:(st.loans||[]).length,favorites:(st.favorites||[]).length};}
function stableObject27(v){if(Array.isArray(v))return v.map(stableObject27);if(v&&typeof v==='object')return Object.keys(v).sort().reduce((o,k)=>(o[k]=stableObject27(v[k]),o),{});return v}
function stableStringify27(v){return JSON.stringify(stableObject27(v))}
function checksum27(text){let h=2166136261;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(16).padStart(8,'0')}
function buildBackup27(scope='all'){
  sanitizeState27();const full=JSON.parse(JSON.stringify(state));let payload;
  if(scope==='all')payload=full;else{payload={categories:full.categories};if(scope==='transactions')Object.assign(payload,{purchases:full.purchases,cashflows:full.cashflows,debts:full.debts});if(scope==='cards')payload.cards=full.cards;if(scope==='accounts')payload.accounts=full.accounts;if(scope==='recurring')Object.assign(payload,{recurringItems:full.recurringItems,recurringSkips:full.recurringSkips,loans:full.loans});if(scope==='budget')Object.assign(payload,{monthlyBudgets:full.monthlyBudgets,purposeFunds:full.purposeFunds})}
  const canonical=stableStringify27(payload);return {backupFormat:'mapa-household-book',backupVersion:APP_VERSION_27,backupScope:scope,backupCreatedAt:new Date().toISOString(),counts:stateCounts27(payload),checksum:checksum27(canonical),state:payload};
}
exportBackup=function(){const scope=document.getElementById('backupScope')?.value||'all',data=buildBackup27(scope),text=JSON.stringify(data,null,2);if(!text||text.length<50){alert('백업 생성에 실패했습니다.');return}download(`가계부_42차_${scope}_백업_${today()}.json`,text);localStorage.setItem(BACKUP_META_KEY_27,JSON.stringify({createdAt:data.backupCreatedAt,scope,counts:data.counts,checksum:data.checksum,size:text.length}));renderBackupProof27();alert(`${scope==='all'?'전체':'선택'} 백업 완료\n검증코드 ${data.checksum}\n통장 ${data.counts.accounts||0}개 · 카드 ${data.counts.cards||0}개 · 카드사용 ${data.counts.purchases||0}건 · 통장내역 ${data.counts.cashflows||0}건 · 고정항목 ${data.counts.recurringItems||0}건 · 대출 ${data.counts.loans||0}개`)};
function renderBackupProof27(){const el=document.getElementById('lastBackupProof');if(!el)return;try{const m=JSON.parse(localStorage.getItem(BACKUP_META_KEY_27)||'null');el.textContent=m?`최근 백업: ${new Date(m.createdAt).toLocaleString('ko-KR')} · ${m.scope==='all'?'전체':'선택'} · 검증코드 ${m.checksum} · ${(m.size/1024).toFixed(1)}KB`:'이 기기에서 저장한 백업 기록이 아직 없습니다.'}catch{el.textContent='백업 기록을 읽을 수 없습니다.'}}

function integrityIssues27(st){const issues=[],checkIds=(name,arr)=>{const seen=new Set();(arr||[]).forEach(x=>{if(!x.id)issues.push(`${name}: ID 없음`);else if(seen.has(x.id))issues.push(`${name}: 중복 ID ${x.id}`);seen.add(x.id)})};[['통장',st.accounts],['카드',st.cards],['카드사용',st.purchases],['통장내역',st.cashflows],['고정항목',st.recurringItems],['대출',st.loans],['받을·줄 돈',st.debts],['목적자금',st.purposeFunds]].forEach(x=>checkIds(...x));
  (st.cards||[]).forEach(c=>{if(c.accountId&&!st.accounts.some(a=>a.id===c.accountId))issues.push(`카드 ${c.name}: 출금통장 연결 오류`)});(st.purchases||[]).forEach(p=>{if(!st.cards.some(c=>c.id===p.cardId))issues.push(`카드사용 ${p.merchant}: 카드 연결 오류`);if(!Number.isFinite(Number(p.totalAmount)))issues.push(`카드사용 ${p.merchant}: 금액 오류`)});(st.cashflows||[]).forEach(f=>{if(f.accountId&&!st.accounts.some(a=>a.id===f.accountId))issues.push(`통장내역 ${f.description}: 출금·입금통장 오류`);if(f.type==='transfer'&&f.targetAccountId&&!st.accounts.some(a=>a.id===f.targetAccountId))issues.push(`이체 ${f.description}: 대상통장 오류`);if(!Number.isFinite(Number(f.amount)))issues.push(`통장내역 ${f.description}: 금액 오류`)});(st.recurringItems||[]).forEach(r=>{if(r.type==='savings'){if(!st.accounts.some(a=>a.id===r.accountId)||!st.accounts.some(a=>a.id===r.targetAccountId))issues.push(`고정저축 ${r.description}: 통장 연결 오류`);/* 같은 통장 저축은 정상: 통장 내부 적립 기록이며 실제 이체가 아님 */}else if(r.paymentMethod==='card'&&!st.cards.some(c=>c.id===r.cardId))issues.push(`고정항목 ${r.description}: 카드 연결 오류`);else if(r.accountId&&!st.accounts.some(a=>a.id===r.accountId))issues.push(`고정항목 ${r.description}: 통장 연결 오류`)});(st.loans||[]).forEach(l=>{if(l.interestAccountId&&!st.accounts.some(a=>a.id===l.interestAccountId))issues.push(`대출 ${l.name}: 이자 출금통장 연결 오류`);if(l.recurringItemId&&!st.recurringItems.some(r=>r.id===l.recurringItemId))issues.push(`대출 ${l.name}: 이자 고정지출 연결 오류`)});return issues;
}
runDataDiagnostics=async function(){sanitizeState27();const el=document.getElementById('diagnosticResult');if(!el)return;el.innerHTML='진단 중입니다…';const issues=integrityIssues27(state),counts=stateCounts27(state);let roundTrip='정상',cloud='로그인 안 됨';try{const raw=JSON.stringify(state),restored=normalizeState(JSON.parse(raw)),a=stateCounts27(restored);for(const k of Object.keys(counts))if(counts[k]!==a[k])throw new Error(`${k} 개수 불일치`)}catch(err){roundTrip='오류: '+err.message;issues.push('로컬 백업·복원 시험 실패')}
  if(currentFirebaseUser&&firebaseDb){try{const snap=await cloudDocRef().get();cloud=snap.exists&&snap.data()?.state?'연결 정상 · 클라우드 데이터 확인':'연결 정상 · 클라우드 데이터 없음'}catch(err){cloud='연결 오류: '+err.message;issues.push('Firebase 읽기 실패')}}
  const last=JSON.parse(localStorage.getItem(BACKUP_META_KEY_27)||'null');el.innerHTML=`<b class="${issues.length?'diagnostic-bad':'diagnostic-good'}">${issues.length?'확인 필요':'정상'}</b><br>Firebase: ${esc(cloud)}<br>로컬 백업·복원 시험: ${esc(roundTrip)}<br>통장 ${counts.accounts}개 · 카드 ${counts.cards}개 · 카드사용 ${counts.purchases}건 · 통장내역 ${counts.cashflows}건 · 고정항목 ${counts.recurringItems}개 · 대출 ${counts.loans}개 · 받을/줄 돈 ${counts.debts}건 · 목적자금 ${counts.purposeFunds}개<br>최근 전체백업: ${last?`${esc(new Date(last.createdAt).toLocaleString('ko-KR'))} · ${esc(last.checksum)}`:'기록 없음'}${issues.length?'<br><br>'+issues.slice(0,30).map(x=>'• '+esc(x)).join('<br>'):'<br>참조 오류·중복 ID·금액 오류가 발견되지 않았습니다.'}`;
};

// 렌더·저장 시 항상 27차 구조 정리
const saveStateBefore27=saveState;saveState=function(){sanitizeState27();saveStateBefore27()};
const renderAllBefore27=renderAll;renderAll=function(){sanitizeState27();renderAllBefore27();renderRecurringMonthSummary27();renderBackupProof27();installMoneyInputs();bindSummaryClicks()};
const switchTabBefore27=switchTab;switchTab=function(id){switchTabBefore27(id);if(id==='recurring'){renderRecurringMonthSummary27();renderRecurring()}if(id==='loans')renderLoans();if(id==='settings')renderBackupProof27()};
TAB_INFO.recurring=['고정수입·지출·저축','선택 월 요약과 반복되는 수입·지출·저축을 관리합니다.'];


// ===== 27차 목적저축·검색·선택복원 보강 =====
const normalizeStateBefore27Goals=normalizeState;
normalizeState=function(raw){
  const n=normalizeStateBefore27Goals(raw),src=Array.isArray(raw?.purposeFunds)?raw.purposeFunds:[];
  n.purposeFunds=n.purposeFunds.map(f=>{const o=src.find(x=>x.id===f.id)||{};return {...f,targetAmount:Number(o.targetAmount??f.targetAmount??0),openingSaved:Number(o.openingSaved??f.openingSaved??0)}});
  return n;
};
function linkedFundSavings27(fundId,month='9999-12'){
  return state.cashflows.filter(f=>f.type==='transfer'&&f.recurringSavings&&f.purposeFundId===fundId&&(f.date?.slice(0,7)||'')<=month).reduce((s,f)=>s+Number(f.amount||0),0);
}
const openPurposeFundModal27Base=openPurposeFundModal;
openPurposeFundModal=function(){openPurposeFundModal27Base();document.getElementById('purposeFundTargetAmount').value='0';document.getElementById('purposeFundOpeningSaved').value='0';installMoneyInputs()};
const editPurposeFund27Base=editPurposeFund;
editPurposeFund=function(id){editPurposeFund27Base(id);const f=purposeFundById(id);if(f){document.getElementById('purposeFundTargetAmount').value=Number(f.targetAmount||0).toLocaleString('ko-KR');document.getElementById('purposeFundOpeningSaved').value=Number(f.openingSaved||0).toLocaleString('ko-KR')}installMoneyInputs()};
document.getElementById('purposeFundForm')?.addEventListener('submit',e=>{
  e.preventDefault();e.stopImmediatePropagation();if(!e.currentTarget.reportValidity())return;
  const id=document.getElementById('purposeFundId').value,f={id:id||uid('fund'),name:document.getElementById('purposeFundName').value.trim(),monthlyAmount:Math.max(0,parseMoney(document.getElementById('purposeFundMonthlyAmount').value)),targetAmount:Math.max(0,parseMoney(document.getElementById('purposeFundTargetAmount').value)),openingSaved:Math.max(0,parseMoney(document.getElementById('purposeFundOpeningSaved').value)),startMonth:document.getElementById('purposeFundStartMonth').value,carryover:document.getElementById('purposeFundCarryover').value,provider:document.getElementById('purposeFundProvider').value.trim(),active:document.getElementById('purposeFundActive').checked,memo:document.getElementById('purposeFundMemo').value.trim()};
  state.purposeFunds=id?state.purposeFunds.map(x=>x.id===id?f:x):[...state.purposeFunds,f];closeDialog('purposeFundModal');saveState();
},true);

// 목적자금 화면에 지출 예산과 연결 저축 진행률을 함께 표시
const renderBudget27Base=renderBudget;
renderBudget=function(){renderBudget27Base();const m=document.getElementById('mainMonth')?.value||currentMonth(),list=document.getElementById('purposeFundList');if(!list)return;list.innerHTML=state.purposeFunds.length?state.purposeFunds.map(f=>{const used=purposeSpent(f.id,m),available=purposeAvailable(f,m),saved=Number(f.openingSaved||0)+linkedFundSavings27(f.id,m),target=Number(f.targetAmount||0),pct=target>0?Math.min(100,saved/target*100):0;return `<div class="two-line-row"><div class="row-top"><span>${esc(f.name)} <span class="badge ${f.active?'income':'fixed'}">${f.active?'사용 중':'일시정지'}</span></span><span>${available<0?'-':''}${won(Math.abs(available))}</span></div><div class="row-sub"><span>지출용: 매월 ${won(f.monthlyAmount)} · ${m} 사용 ${won(used)} · ${f.carryover==='carry'?'잔액 이월':'매월 초기화'}${target>0?`<br>저축목표: ${won(saved)} / ${won(target)} (${pct.toFixed(1)}%)`:saved>0?`<br>연결 저축 누계: ${won(saved)}`:''}</span><span><button class="small-btn" onclick="editPurposeFund('${f.id}')">수정</button><button class="small-btn danger" onclick="deletePurposeFund('${f.id}')">삭제</button></span></div></div>`}).join(''):'<div class="empty">등록된 목적자금이 없습니다.</div>'};

// 고정저축 완료 이체가 자동 고정항목 동기화 과정에서 삭제되지 않도록 별도 보존합니다.
syncRecurringCashflows=function(targetMonth){sanitizeState27();const savingsDefs=state.recurringItems.filter(r=>r.type==='savings'),savingsFlows=state.cashflows.filter(f=>f.recurringSavings);state.recurringItems=state.recurringItems.filter(r=>r.type!=='savings');state.cashflows=state.cashflows.filter(f=>!f.recurringSavings);const changed=oldSyncRecurringCashflows26(targetMonth);state.recurringItems=[...state.recurringItems,...savingsDefs];state.cashflows=[...state.cashflows,...savingsFlows];return changed};

// 완료 중복 방지 및 통장 유효성 확인
completeSavings=function(id,m){const r=state.recurringItems.find(x=>x.id===id);if(!r)return;if(savingsRowsForMonth(m).some(f=>f.recurringItemId===id)){alert('이미 이체 완료된 고정저축입니다.');return}if(!accountById(r.accountId)||!accountById(r.targetAccountId)){alert('저축 통장 연결을 확인해주세요.');return}state.cashflows.push({id:uid('flow'),type:'transfer',date:`${m}-${String(clampDay(m,r.day)).padStart(2,'0')}`,accountId:r.accountId,targetAccountId:r.targetAccountId,description:r.description,amount:Number(r.amount),majorCategory:'저축',subCategory:'고정저축',memo:r.memo||'',recurringItemId:r.id,recurringMonth:m,recurringSavings:true,recurringOverride:true,purposeFundId:r.purposeFundId||''});saveState()};

allSearchEntries=function(){
  const p=state.purchases.map(x=>({type:'purchase',date:x.date,title:x.merchant,amount:x.totalAmount,detail:`${cardById(x.cardId)?.name||''} ${x.majorCategory||''} ${x.subCategory||''} ${x.memo||''}`,id:x.id}));
  const f=state.cashflows.map(x=>({type:'cashflow',date:x.date,title:x.description,amount:x.amount,detail:`${accountById(x.accountId)?.name||''} ${x.targetAccountId?accountById(x.targetAccountId)?.name||'':''} ${x.majorCategory||''} ${x.subCategory||''} ${x.memo||''}`,id:x.id,flowType:x.type}));
  const d=state.debts.map(x=>({type:'debt',date:x.date,title:`${x.person} · ${x.title}`,amount:debtRemaining(x),detail:x.memo||'',id:x.id,debtType:x.type}));
  const cards=state.cards.map(x=>({type:'card',date:'',title:x.name,amount:Number(x.limit||0),detail:`${x.cardType==='debit'?'체크카드':'신용카드'} ${accountById(x.accountId)?.name||''}`,id:x.id}));
  const accounts=state.accounts.map(x=>({type:'account',date:'',title:x.name,amount:accountBalance(x.id),detail:`${accountTypeLabel(x.accountType)} ${x.bank||''} ${x.memo||''}`,id:x.id}));
  const recurring=state.recurringItems.filter(x=>x.type!=='savings').map(x=>({type:'recurring',date:x.startMonth||'',title:x.description,amount:x.amount,detail:`${x.type==='income'?'고정수입':'고정지출'} ${recurringTargetText27(x)} ${x.majorCategory||''} ${x.subCategory||''} ${x.memo||''}`,id:x.id}));
  const savings=state.recurringItems.filter(x=>x.type==='savings').map(x=>({type:'savings',date:x.startMonth||'',title:x.description,amount:x.amount,detail:`고정저축 ${recurringTargetText27(x)} ${purposeFundById(x.purposeFundId)?.name||''} ${x.memo||''}`,id:x.id}));
  const loans=state.loans.map(x=>({type:'loan',date:x.startDate||'',title:x.name,amount:x.balance,detail:`${x.bank||''} 월이자 ${won(x.interestAmount||0)} ${x.memo||''}`,id:x.id}));
  const budgets=Object.entries(state.monthlyBudgets||{}).map(([m,v])=>({type:'budget',date:m,title:`${m} 생활비 예산`,amount:Number(v||0),detail:'내 생활비 월 예산',id:m}));
  const funds=(state.purposeFunds||[]).map(x=>({type:'fund',date:x.startMonth||'',title:x.name,amount:Number(x.targetAmount||x.monthlyAmount||0),detail:`${x.provider||''} ${x.memo||''} ${x.carryover==='carry'?'이월':'초기화'} 저축목표 ${x.targetAmount||0}`,id:x.id}));
  return [...p,...f,...d,...cards,...accounts,...recurring,...savings,...loans,...budgets,...funds]
};
renderGlobalSearch=function(){const el=document.getElementById('globalSearchResults');if(!el)return;ensureV9State();const q=(document.getElementById('globalSearchInput')?.value||'').trim().toLowerCase(),type=document.getElementById('globalSearchType')?.value||'';state.preferences.lastSearch=q;const rows=allSearchEntries().filter(x=>(!type||x.type===type)&&(!q||`${x.title} ${x.detail} ${x.date}`.toLowerCase().includes(q))).sort((a,b)=>(b.date||'').localeCompare(a.date||'')).slice(0,300);const labels={purchase:'카드 사용',cashflow:'통장 내역',debt:'받을·줄 돈',card:'카드',account:'통장',recurring:'고정항목',savings:'고정저축',loan:'대출',budget:'예산',fund:'목적자금'};el.innerHTML=rows.length?rows.map(x=>`<div class="search-result"><div class="search-result-head"><div><span class="badge ${x.type==='purchase'||x.type==='card'?'card':x.type==='savings'||x.type==='account'?'transfer':x.type==='loan'?'expense':x.type==='cashflow'?(x.flowType==='income'?'income':x.flowType==='expense'?'expense':'transfer'):x.type==='debt'?(x.debtType==='receivable'?'income':'expense'):x.type==='recurring'?'fixed':x.type==='budget'?'expense':'income'}">${labels[x.type]||x.type}</span> <b>${esc(x.title)}</b></div><b>${won(x.amount)}</b></div><div class="meta">${esc(x.date||'')} ${x.date?'·':''} ${esc(x.detail)}</div></div>`).join(''):'<div class="empty">검색 결과가 없습니다.</div>';safeStateLocalWrite476()};

// 선택 백업은 해당 영역만 병합 복원하며, 전체 백업만 현재 전체 상태를 교체합니다.
buildBackup27=function(scope='all'){
  sanitizeState27();const full=JSON.parse(JSON.stringify(state));let payload={};
  if(scope==='all')payload=full;
  if(scope==='transactions')Object.assign(payload,{categories:full.categories,purchases:full.purchases,cashflows:full.cashflows,debts:full.debts});
  if(scope==='cards')payload.cards=full.cards;
  if(scope==='accounts')payload.accounts=full.accounts;
  if(scope==='recurring')Object.assign(payload,{categories:full.categories,recurringItems:full.recurringItems,recurringSkips:full.recurringSkips,loans:full.loans});
  if(scope==='budget')Object.assign(payload,{monthlyBudgets:full.monthlyBudgets,purposeFunds:full.purposeFunds});
  const canonical=stableStringify27(payload);return {backupFormat:'mapa-household-book',backupVersion:APP_VERSION_27,backupScope:scope,backupCreatedAt:new Date().toISOString(),includedKeys:Object.keys(payload),counts:stateCounts27(payload),checksum:checksum27(canonical),state:payload};
};
importBackup=function(e){const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{const parsed=JSON.parse(r.result),wrapped=parsed?.backupFormat==='mapa-household-book',payload=wrapped?parsed.state:parsed,scope=wrapped?parsed.backupScope:(parsed.backupScope||'all');if(!payload||typeof payload!=='object')throw new Error('백업 데이터가 비어 있습니다.');if(wrapped&&parsed.checksum!==checksum27(stableStringify27(payload)))throw new Error('검증코드가 맞지 않습니다. 파일이 손상되었을 수 있습니다.');const before=buildBackup27('all');download(`가계부_42차_복원전_자동백업_${today()}.json`,JSON.stringify(before,null,2));let candidate;if(scope==='all'){candidate=normalizeState(payload)}else{const merged=JSON.parse(JSON.stringify(state));Object.keys(payload).forEach(k=>merged[k]=payload[k]);candidate=normalizeState(merged)}const included=wrapped?(parsed.includedKeys||Object.keys(payload)):Object.keys(payload);for(const k of included){if(Array.isArray(payload[k])&&payload[k].length!==(candidate[k]||[]).length)throw new Error(`${k} 개수 검증 실패 (${payload[k].length} → ${(candidate[k]||[]).length})`);if(k==='monthlyBudgets'&&Object.keys(payload[k]||{}).length!==Object.keys(candidate[k]||{}).length)throw new Error('monthlyBudgets 개수 검증 실패')}state=candidate;sanitizeState27();safeStateLocalWrite476();renderAll();scheduleCloudSave();const actual=stateCounts27(state);alert(`백업 복원 완료 (${scope==='all'?'전체 교체':'선택 영역 병합'})\n복원 전 현재 데이터는 자동 백업 파일로 함께 저장했습니다.\n통장 ${actual.accounts}개 · 카드 ${actual.cards}개 · 거래 ${actual.purchases+actual.cashflows}건`)}catch(err){console.error(err);alert('백업을 불러오지 못했습니다: '+err.message)}finally{e.target.value=''}};r.readAsText(f,'utf-8')};

const runDataDiagnostics27Base=runDataDiagnostics;
runDataDiagnostics=async function(){await runDataDiagnostics27Base();const el=document.getElementById('diagnosticResult'),last=JSON.parse(localStorage.getItem(BACKUP_META_KEY_27)||'null');if(el&&last)el.innerHTML=el.innerHTML.replace('최근 전체백업:',`최근 백업(${last.scope==='all'?'전체':'선택'}):`)};

// ===== 29차 카드별 결제예정 상세·대출이자 시작월 보강 =====
function updateOverdraftInterestFields272(){
  const box=document.getElementById('overdraftInterestFields'),type=document.getElementById('accountType')?.value,balance=parseMoney(document.getElementById('accountInitial')?.value||0),show=type==='overdraft'||balance<0;
  if(box)box.hidden=!show;
  const start=document.getElementById('overdraftInterestStartMonth');if(start&&!start.value)start.value=currentMonth();
}
const openAccountModal272Base=openAccountModal;
openAccountModal=function(){openAccountModal272Base();document.getElementById('overdraftInterestAmount').value='0';document.getElementById('overdraftInterestDay').value='1';document.getElementById('overdraftInterestStartMonth').value=currentMonth();updateOverdraftInterestFields272();installMoneyInputs()};
const editAccount272Base=editAccount;
editAccount=function(id){editAccount272Base(id);const a=accountById(id);document.getElementById('overdraftInterestAmount').value=Number(a?.overdraftInterestAmount||0).toLocaleString('ko-KR');document.getElementById('overdraftInterestDay').value=a?.overdraftInterestDay||1;document.getElementById('overdraftInterestStartMonth').value=a?.overdraftInterestStartMonth||currentMonth();updateOverdraftInterestFields272();installMoneyInputs()};
document.getElementById('accountType')?.addEventListener('change',updateOverdraftInterestFields272);
document.getElementById('accountInitial')?.addEventListener('input',updateOverdraftInterestFields272);

const openLoanModal272Base=openLoanModal;
openLoanModal=function(id=''){openLoanModal272Base(id);const l=state.loans.find(x=>x.id===id),r=l?.recurringItemId?state.recurringItems.find(x=>x.id===l.recurringItemId):null;document.getElementById('loanInterestStartMonth').value=l?.interestStartMonth||r?.startMonth||l?.startDate?.slice(0,7)||currentMonth();installMoneyInputs()};

// 계정 삭제 시 그 계정이 자동 생성한 마이너스대출 이자 항목은 함께 정리합니다.
deleteAccount=function(id){const a=accountById(id);if(!a)return;const ownInterestId=a.overdraftInterestRecurringId||'';const used=state.cashflows.some(f=>f.accountId===id||f.targetAccountId===id)||state.cards.some(c=>c.accountId===id)||state.recurringItems.some(r=>r.accountId===id&&r.id!==ownInterestId)||allSchedules().some(s=>s.paidAccountId===id);if(used){alert('카드 또는 다른 통장내역에 연결된 통장은 삭제할 수 없습니다. 먼저 연결을 변경해주세요.');return}if(confirm('이 통장을 삭제할까요? 연결된 마이너스대출 이자 고정지출도 함께 삭제됩니다.')){if(ownInterestId)state.recurringItems=state.recurringItems.filter(r=>r.id!==ownInterestId);state.accounts=state.accounts.filter(x=>x.id!==id);saveState()}};

function cardMonthlyGroups272(month){
  const map=new Map();
  allSchedules().filter(x=>x.billingMonth===month).forEach(x=>{const cardId=x.card?.id||x.purchase?.cardId||'unknown',cardName=x.card?.name||'카드 미지정';if(!map.has(cardId))map.set(cardId,{cardId,cardName,rows:[],amount:0,paid:0});const g=map.get(cardId);g.rows.push(x);g.amount+=Number(x.amount||0);if(x.paid)g.paid+=Number(x.amount||0)});
  return [...map.values()].sort((a,b)=>a.cardName.localeCompare(b.cardName,'ko'));
}
function cardGroupRow272(group,month){
  const pending=group.amount-group.paid,status=group.paid>=group.amount?'납부 완료':group.paid>0?`일부 납부 · 남은 금액 ${won(pending)}`:'결제 예정';
  return `<button type="button" class="two-line-row card-group-row" onclick='openCardMonthlyBreakdown272(${JSON.stringify(group.cardId)},${JSON.stringify(month)})'><div class="row-top"><span>${esc(group.cardName)}</span><span>${won(group.amount)}</span></div><div class="row-sub"><span>${group.rows.length}건 · ${esc(status)}</span><span>세부내역 보기 ›</span></div></button>`;
}
function showCardMonthlyGroups272(month,open=true){
  const groups=cardMonthlyGroups272(month),total=groups.reduce((s,g)=>s+g.amount,0),body=document.getElementById('monthlyDetailBody'),summary=document.getElementById('monthlyDetailSummary'),title=document.getElementById('monthlyDetailTitle');
  title.textContent=`${Number(month.slice(5,7))}월 카드 결제예정`;
  summary.innerHTML=`전체 청구 합계 <b>${won(total)}</b> · 카드 ${groups.length}개`;
  body.innerHTML=groups.length?groups.map(g=>cardGroupRow272(g,month)).join(''):'<div class="empty">해당 월 카드 결제예정 내역이 없습니다.</div>';
  if(open)openDialog('monthlyDetailModal');
}
function openCardMonthlyBreakdown272(cardId,month){
  const group=cardMonthlyGroups272(month).find(g=>g.cardId===cardId),body=document.getElementById('monthlyDetailBody'),summary=document.getElementById('monthlyDetailSummary'),title=document.getElementById('monthlyDetailTitle');if(!group){showCardMonthlyGroups272(month,false);return}
  title.textContent=`${Number(month.slice(5,7))}월 ${group.cardName} 상세내역`;
  summary.innerHTML=`카드 청구액 <b>${won(group.amount)}</b> · ${group.rows.length}건 <button type="button" class="small-btn card-detail-back" onclick='showCardMonthlyGroups272(${JSON.stringify(month)},false)'>← 카드별 목록</button>`;
  body.innerHTML=group.rows.sort((a,b)=>(a.purchase?.date||'').localeCompare(b.purchase?.date||'')).map(x=>detailRow27(x.purchase?.merchant||'사용처',Number(x.amount||0),`${x.purchase?.date||''} · ${Number(x.scheduleIndex)+1}/${x.purchase?.installmentMonths||1}회 · ${x.paid?'납부 완료':'결제 예정'}`)).join('')||'<div class="empty">세부내역이 없습니다.</div>';
}
const openMonthlyDetail272Base=openMonthlyDetail;
openMonthlyDetail=function(kind){if(kind==='card'){const m=document.getElementById('mainMonth').value||currentMonth();showCardMonthlyGroups272(m,true);return}return openMonthlyDetail272Base(kind)};

window.addEventListener('load',async()=>{
  const splash=document.getElementById('appSplash');
  setTimeout(()=>splash?.classList.add('hidden'),1000);
  if('serviceWorker' in navigator){
    try{const reg=await navigator.serviceWorker.register('./sw.js?v=49',{updateViaCache:'none'});await reg.update()}catch(err){console.warn('서비스워커 등록 실패',err)}
  }
});

;

