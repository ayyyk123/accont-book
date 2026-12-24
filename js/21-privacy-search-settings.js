/*! 가계부 스크립트: 21-privacy-search-settings — 개인정보 잠금·입력 성능·전역 검색 수정·빚 출처·예산 미리쓰기(v4837~v4850) */
/* ---- [221] privacy-lock-4837-script ---- */
(function(){
// Account-wide PIN policy; platform credentials stay local to the device.
const enc=new TextEncoder(), dec=new TextDecoder();
const bytes=x=>new Uint8Array(x);
const b64=x=>btoa(String.fromCharCode(...bytes(x))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const un64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));
const random=n=>crypto.getRandomValues(new Uint8Array(n));
const digest=x=>crypto.subtle.digest('SHA-256',x);
const equal=(a,b)=>a.length===b.length&&a.reduce((r,v,i)=>r|(v^b[i]),0)===0;
const pinOK=s=>/^(?:\d{4}|\d{6})$/.test(s);
const rounds=600000;
async function pinHash(pin,salt,iterations=rounds){
  const key=await crypto.subtle.importKey('raw',enc.encode(pin),'PBKDF2',false,['deriveBits']);
  return b64(await crypto.subtle.deriveBits({name:'PBKDF2',salt:un64(salt),iterations,hash:'SHA-256'},key,256));
}
async function makePIN(pin){const salt=b64(random(16));return {salt,hash:await pinHash(pin,salt),length:pin.length,iterations:rounds};}
async function matchPIN(pin,p){return pinOK(pin)&&!!p&&pin.length===(p.length||6)&&equal(un64(await pinHash(pin,p.salt,p.iterations||rounds)),un64(p.hash));}
function checkClient(data,type,challenge){const c=JSON.parse(dec.decode(data));if(c.type!==type||c.challenge!==b64(challenge)||c.origin!==location.origin||c.crossOrigin===true)throw Error('인증 요청이 일치하지 않습니다.');}
async function checkAuthData(data){const a=bytes(data);if(a.length<37||!equal(a.slice(0,32),bytes(await digest(enc.encode(location.hostname))))||(a[32]&5)!==5)throw Error('기기 사용자 인증을 확인하지 못했습니다.');}
// WebAuthn ES256 signatures are ASN.1 DER; Web Crypto uses 64-byte r||s.
function derToRaw(signature){const a=bytes(signature);let i=0;if(a[i++]!==48||a[i++]!==a.length-2)throw Error('서명 형식 오류');const out=new Uint8Array(64);for(let j=0;j<2;j++){if(a[i++]!==2)throw Error('서명 형식 오류');let n=a[i++];if(n<1||n>33||i+n>a.length)throw Error('서명 길이 오류');let v=a.slice(i,i+n);i+=n;if(v.length===33){if(v[0]!==0)throw Error('서명 값 오류');v=v.slice(1);}out.set(v,j*32+32-v.length);}if(i!==a.length)throw Error('서명 형식 오류');return out;}
async function createPasskey(user){
  const challenge=random(32);
  const handle=random(32); // Distinct local registration; do not replace another browser's passkey.
  const c=await navigator.credentials.create({publicKey:{challenge,rp:{name:'My Account Book',id:location.hostname},user:{id:handle,name:user.email||user.uid,displayName:'My Account Book'},pubKeyCredParams:[{type:'public-key',alg:-7}],authenticatorSelection:{authenticatorAttachment:'platform',residentKey:'required',userVerification:'required'},attestation:'none',timeout:60000}});
  if(!c)throw Error('패스키 등록이 취소되었습니다.');
  checkClient(c.response.clientDataJSON,'webauthn.create',challenge);
  const publicKey=c.response.getPublicKey?.();
  if(!publicKey)throw Error('이 브라우저는 패스키 공개키 기능을 지원하지 않습니다. PIN을 사용해 주세요.');
  if(c.response.getAuthenticatorData)await checkAuthData(c.response.getAuthenticatorData());
  await crypto.subtle.importKey('spki',publicKey,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
  return {id:b64(c.rawId),publicKey:b64(publicKey)};
}
async function usePasskey(p){
  const challenge=random(32);
  const c=await navigator.credentials.get({publicKey:{challenge,rpId:location.hostname,allowCredentials:[{id:un64(p.id),type:'public-key',transports:['internal']}],userVerification:'required',timeout:60000}});
  if(!c||b64(c.rawId)!==p.id)throw Error('등록한 패스키를 확인하지 못했습니다.');
  const r=c.response;checkClient(r.clientDataJSON,'webauthn.get',challenge);await checkAuthData(r.authenticatorData);
  const data=bytes(r.authenticatorData), hash=bytes(await digest(r.clientDataJSON)), joined=new Uint8Array(data.length+hash.length);joined.set(data);joined.set(hash,data.length);
  const key=await crypto.subtle.importKey('spki',un64(p.publicKey),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
  if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,derToRaw(r.signature),joined))throw Error('패스키 서명이 올바르지 않습니다.');
}
// One weekly interval, in the device's local time. Overnight intervals belong to their start day.
function normalizeWorkHours(v){
  const time=x=>typeof x==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x);
  const days=[...new Set((Array.isArray(v?.days)?v.days:[]).filter(d=>Number.isInteger(d)&&d>=0&&d<=6))];
  const start=time(v?.start)?v.start:'09:00',end=time(v?.end)?v.end:'18:00';
  return {enabled:!!v?.enabled&&days.length>0&&start!==end,days:days.length?days:[1,2,3,4,5],start,end};
}
function workHoursState(v,now=new Date()){
  if(!v?.enabled)return {active:false,next:Infinity};
  const minutes=x=>{const [h,m]=x.split(':').map(Number);return h*60+m;};
  const start=minutes(v.start),end=minutes(v.end),t=now.getTime();let active=false,next=Infinity;
  for(let i=-1;i<=8;i++){
    const day=new Date(now.getFullYear(),now.getMonth(),now.getDate()+i);
    if(!v.days.includes(day.getDay()))continue;
    const a=new Date(day);a.setHours(0,start,0,0);const b=new Date(day);b.setHours(0,end+(end<start?1440:0),0,0);
    if(t>=+a&&t<+b)active=true;
    if(+a>t)next=Math.min(next,+a);if(+b>t)next=Math.min(next,+b);
  }
  return {active,next};
}
function initPrivacyLock({reauthenticate,shared,claimPip=()=>false}){
  const $=id=>document.getElementById(id), lock=$('privacyLockDlg'), settings=$('privacySettingsDlg'), root=document.documentElement;
  let user=null, config=null, locked=false, busy=false, settingsBusy=false, hiddenAt=0, lastActivity=Date.now(), timer=0, cooldownTimer=0, epoch=0, mode='pin';
  let revision=-1, unsubscribe=null, pendingMutation=null, generation=0, pipExempt=false, wasExempt=false, keepUnlocked=false;
  // Initial calendar loading waits for the policy and actual unlock, not just policy retrieval.
  const accessWaiters=new Set();
  const canLoad=uid=>!!user&&user.uid===uid&&revision>=0&&!locked;
  function settleAccess(cancel=false){
    for(const w of accessWaiters){
      if(cancel||canLoad(w.uid)){accessWaiters.delete(w);w.resolve(!cancel);}
    }
  }
  const key=()=>`accountBookPrivacy:v2:${user.uid}`;
  const faceKey=()=>`${key()}:face`;
  const attemptsKey=()=>`${key()}:attempts`;
  const readFace=()=>{try{return JSON.parse(localStorage.getItem(faceKey())||'null');}catch{return null;}};
  function saveFace(face){if(face)localStorage.setItem(faceKey(),JSON.stringify(face));else localStorage.removeItem(faceKey());if(config){config={...config};if(face)config.face=face;else delete config.face;}}
  function normalize(v){return v?.enabled&&v.pin?.hash&&v.pin?.salt?{pin:v.pin,delay:[0,1,5,10].includes(v.delay)?v.delay:0,workHours:normalizeWorkHours(v.workHours),...(readFace()?{face:readFace()}:{})}:null;}
  function applyPolicy(v,{initial=false,own=false}={}){if(v?.enabled===true&&(!v.pin||! /^[A-Za-z0-9_-]{22}$/.test(v.pin.salt||'')||! /^[A-Za-z0-9_-]{43}$/.test(v.pin.hash||'')||![4,6].includes(v.pin.length)||![150000,600000].includes(v.pin.iterations)))throw Error('서버 잠금 설정 형식 오류. 자동으로 잠금을 해제하지 않습니다.');
    const rev=Number(v?.revision)||0;if(!initial&&rev<=revision)return;
    if(config&&(!v?.enabled||v.pin?.hash!==config.pin.hash))saveFace(null);revision=rev;config=normalize(v);if(!config){wasExempt=false;keepUnlocked=false;}updateIndicator();
    if(!config){if(locked)unlock();clearTimeout(timer);settleAccess();return;}
    if(pipExempt){clearTimeout(timer);return;}
    if(initial||!own){if(locked){epoch++;busy=false;setMode(config.face&&canFace()?'face':'pin');updateCooldown();}else lockNow();}
    else if(!locked){lastActivity=Date.now();schedule();}
  }
  async function persist(v){
    const u=user,gen=generation,mutation=crypto.randomUUID?.()||b64(random(16));pendingMutation=mutation;
    try{const result=await shared.write(u,revision,v?{enabled:true,pin:v.pin,delay:v.delay,workHours:normalizeWorkHours(v.workHours)}:{enabled:false},mutation);
      if(gen!==generation||user?.uid!==u.uid)throw Error('계정이 변경되었습니다.');
      applyPolicy(result,{own:true});
    }finally{if(pendingMutation===mutation)pendingMutation=null;}
  }
  const getAttempts=()=>{try{return JSON.parse(localStorage.getItem(attemptsKey())||'{}')||{};}catch{return {};}};
  const resetAttempts=()=>{try{localStorage.removeItem(attemptsKey());}catch{}};
  const msg=(s='')=>{$('privacyLockMessage').textContent=s;};
  const settingMsg=(s='')=>{$('privacySettingsMessage').textContent=s;};
  const show=d=>{if(!d.open)d.showModal();};
  const close=d=>{if(d.open)d.close();};
  const visible=(id,yes)=>{$(id).hidden=!yes;};
  const canFace=()=>!!((/iPhone|iPad|iPod|Android/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1))&&window.isSecureContext&&window.PublicKeyCredential&&navigator.credentials&&crypto.subtle);
  function updateKeepUnlocked(){const b=$('privacyKeepUnlocked');visible('privacyKeepUnlocked',!!config&&!pipExempt);b.setAttribute('aria-pressed',String(keepUnlocked));b.title=keepUnlocked?'잠금 해제 유지 중 · 누르면 유지 해제':'잠금 해제 유지 · 자동 잠금 일시 중지';b.setAttribute('aria-label',b.title);}
  function updateIndicator(){visible('privacyQuickLock',!!config&&!pipExempt);updateKeepUnlocked();$('privacySettingsOpen').disabled=!user||revision<0;$('privacySettingsSummary').textContent=revision<0?'서버 확인 중':config?(config.face?'PIN · 패스키 사용 중':'PIN 사용 중'):'사용 안 함';}
  function renderDots(){const n=$('privacyPIN').value.length,len=config?.pin?.length||6; $('privacyPIN').maxLength=len; $('privacyPIN').setAttribute('aria-label',len+'자리 PIN'); document.querySelector('.privacyPINLabel').textContent=len+'자리 PIN을 입력해 주세요.';document.querySelectorAll('#privacyDots i').forEach((e,i)=>{e.hidden=i>=len;e.classList.toggle('filled',i<n);});}
  function clearPIN(){$('privacyPIN').value='';renderDots();}
  function setMode(next){mode=next;clearPIN();$('privacyRecoveryPassword').value='';visible('privacyPINForm',next==='pin');visible('privacyFacePanel',next==='face');visible('privacyRecoveryForm',next==='recovery');visible('privacyForgot',next!=='recovery');visible('privacyBack',next==='recovery');visible('privacyUseFace',next==='pin'&&!!config?.face&&canFace());msg();}
  function remaining(){return Math.max(0,Math.ceil(((getAttempts().until||0)-Date.now())/1000));}
  function updateCooldown(){clearTimeout(cooldownTimer);if(!locked)return;const s=remaining();$('privacyPIN').disabled=busy||s>0;$('privacyPINSubmit').disabled=busy||s>0;document.querySelectorAll('#privacyKeypad button').forEach(b=>b.disabled=busy||s>0);if(s){msg(`입력 제한 · ${s}초 후 다시 시도해 주세요.`);cooldownTimer=setTimeout(updateCooldown,1000);}else if($('privacyLockMessage').textContent.startsWith('입력 제한'))msg();}
  function lockNow(){if(!user||!config||locked||pipExempt)return;locked=true;keepUnlocked=false;updateKeepUnlocked();wasExempt=false;epoch++;busy=false;settingsBusy=false;clearTimeout(timer);close(settings);$('privacySettingsForm').reset();$('privacyRecoveryForm').reset();root.dataset.privacyLocked='true';setMode(config.face&&canFace()?'face':'pin');show(lock);updateCooldown();}
  function unlock(){locked=false;epoch++;busy=false;clearTimeout(cooldownTimer);resetAttempts();clearPIN();$('privacyRecoveryPassword').value='';close(lock);delete root.dataset.privacyLocked;lastActivity=Date.now();hiddenAt=document.hidden?Date.now():0;wasExempt=false;schedule();settleAccess();}
  function schedule({returning=false}={}){
    clearTimeout(timer);if(!config||locked||!user||settingsBusy||pipExempt||keepUnlocked)return;
    const now=Date.now(),work=workHoursState(config.workHours,new Date(now));
    if(work.active){wasExempt=true;timer=setTimeout(schedule,Math.max(10,work.next-now+10));return;}
    if(wasExempt){wasExempt=false;lastActivity=now;hiddenAt=document.hidden?now:0;returning=false;}
    const ms=config.delay*60000;
    if(returning&&hiddenAt&&now-hiddenAt>=ms){lockNow();return;}
    const left=document.hidden?ms-(now-(hiddenAt||now)):ms>0?ms-(now-lastActivity):Infinity;
    if(left<=0){lockNow();return;}
    const wait=Math.min(left,work.next-now+10);if(Number.isFinite(wait))timer=setTimeout(schedule,Math.max(10,wait));
  }
  function activity(){if(!locked&&config){lastActivity=Date.now();schedule();}}
  for(const ev of ['pointerdown','keydown','touchstart','wheel'])document.addEventListener(ev,activity,{passive:true,capture:true});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){hiddenAt=Date.now();schedule();}else{schedule({returning:true});hiddenAt=0;lastActivity=Date.now();schedule();}});
  window.addEventListener('pagehide',()=>{if(config&&!locked)lockNow();});
  window.addEventListener('pageshow',e=>{if(e.persisted&&config)lockNow();});
  // Any newly opened underlying modal must not cover the lock dialog.
  new MutationObserver(()=>{if(!locked)return;const dialogs=[...document.querySelectorAll('dialog[open]')];if(!lock.open){show(lock);return;}if(dialogs.some(d=>d!==lock&&!d.dataset.privacyUnder)){dialogs.filter(d=>d!==lock).forEach(d=>d.dataset.privacyUnder='1');close(lock);show(lock);}}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
  document.addEventListener('close',e=>{if(e.target instanceof HTMLDialogElement)delete e.target.dataset.privacyUnder;},true);
  lock.addEventListener('cancel',e=>e.preventDefault());
  $('privacyQuickLock').onclick=lockNow;
  $('privacyKeepUnlocked').onclick=()=>{
    if(!user||!config||locked||pipExempt||revision<0)return;
    keepUnlocked=!keepUnlocked;wasExempt=false;
    lastActivity=Date.now();hiddenAt=document.hidden?lastActivity:0;
    updateKeepUnlocked();schedule();
  };
  $('privacySettingsOpen').onclick=()=>{if(!user||revision<0||locked||pipExempt)return;$('privacySettingsForm').reset();settingMsg();renderSettings();show(settings);};
  function renderSettings(){if(!settingsBusy)settings.querySelectorAll('button,input,select').forEach(e=>e.disabled=false);visible('privacyCurrentPINWrap',!!config);visible('privacyDisable',!!config);visible('privacyFaceEnable',!!config&&!config.face&&canFace());visible('privacyFaceRemove',!!config?.face);$('privacyDelay').value=String(config?.delay??0);const w=normalizeWorkHours(config?.workHours);$('privacyWorkEnabled').checked=w.enabled;$('privacyWorkStart').value=w.start;$('privacyWorkEnd').value=w.end;settings.querySelectorAll('[name=privacyWorkDay]').forEach(e=>e.checked=w.days.includes(Number(e.value)));toggleHours();$('privacyPINSettingsTitle').textContent=config?'PIN 변경':'4자리 또는 6자리 PIN 설정';$('privacySettingsState').textContent=config?(config.face?'PIN 및 기기 인증 사용 중':'PIN 잠금 사용 중'):'잠금이 꺼져 있습니다.';}
  function toggleHours(){visible('privacyWorkFields',$('privacyWorkEnabled').checked);}
  $('privacyWorkEnabled').onchange=toggleHours;
  function settingBusy(value){settingsBusy=value;settings.querySelectorAll('button,input,select').forEach(e=>e.disabled=value);if(!value){lastActivity=Date.now();schedule({returning:!document.hidden});}}
  settings.addEventListener('cancel',e=>{if(settingsBusy)e.preventDefault();});
  settings.addEventListener('close',()=>{if(!settingsBusy&&!settings.open)$('privacySettingsForm').reset();});
  $('privacySettingsClose').onclick=()=>close(settings);
  async function checkCurrent(){if(config&&!await matchPIN($('privacyCurrentPIN').value,config.pin))throw Error('현재 PIN을 정확히 입력해 주세요.');}
  $('privacySettingsForm').onsubmit=async e=>{e.preventDefault();if(!user||locked||settingsBusy)return;const ticket=epoch;settingBusy(true);settingMsg();try{const newPIN=$('privacyNewPIN').value, confirmPIN=$('privacyConfirmPIN').value;await checkCurrent();let next=config?{...config}:{};if(newPIN||confirmPIN||!config){if(!pinOK(newPIN)||newPIN!==confirmPIN)throw Error('동일한 숫자 4자리 또는 6자리 PIN을 두 번 입력해 주세요.');next.pin=await makePIN(newPIN);}next.delay=Number($('privacyDelay').value);const workHours={enabled:$('privacyWorkEnabled').checked,days:[...settings.querySelectorAll('[name=privacyWorkDay]:checked')].map(e=>Number(e.value)),start:$('privacyWorkStart').value,end:$('privacyWorkEnd').value};next.workHours=normalizeWorkHours(workHours);if(workHours.enabled&&(!workHours.days.length||!next.workHours.enabled))throw Error('요일을 선택하고 시작·종료 시간을 다르게 설정해 주세요.');if(ticket!==epoch||locked)return;await persist(next);resetAttempts();updateIndicator();$('privacySettingsForm').reset();renderSettings();settingMsg('잠금 설정이 저장되었습니다.');}catch(e){settingMsg(e.message||'설정을 저장하지 못했습니다.');}finally{settingBusy(false);}};
  $('privacyDisable').onclick=async()=>{if(!config||settingsBusy||locked)return;const ticket=epoch;settingBusy(true);try{await checkCurrent();if(ticket!==epoch||locked)return;await persist(null);resetAttempts();updateIndicator();$('privacySettingsForm').reset();renderSettings();settingMsg('모든 기기의 잠금을 해제했습니다.');}catch(e){settingMsg(e.message);}finally{settingBusy(false);}};
  $('privacyFaceEnable').onclick=async()=>{if(!config||settingsBusy||locked)return;const ticket=epoch;settingBusy(true);try{const face=await createPasskey(user);if(ticket!==epoch||locked)return;saveFace(face);updateIndicator();renderSettings();settingMsg('기기 인증이 등록되었습니다.');}catch(e){settingMsg(e.name==='NotAllowedError'?'등록이 취소되었거나 기기 인증을 사용할 수 없습니다.':e.message||'패스키를 등록하지 못했습니다.');}finally{settingBusy(false);}};
  $('privacyFaceRemove').onclick=async()=>{if(!config||settingsBusy||locked)return;const ticket=epoch;settingBusy(true);try{await checkCurrent();if(ticket!==epoch||locked)return;saveFace(null);updateIndicator();renderSettings();settingMsg('패스키 연결을 해제했습니다.');}catch(e){settingMsg(e.message);}finally{settingBusy(false);}};
  $('privacyPIN').oninput=()=>{$('privacyPIN').value=$('privacyPIN').value.replace(/\D/g,'').slice(0,config?.pin?.length||6);renderDots();};
  $('privacyKeypad').onclick=e=>{const b=e.target.closest('button[data-key]');if(!b||busy||remaining())return;const input=$('privacyPIN');input.value=b.dataset.key==='delete'?input.value.slice(0,-1):(input.value+b.dataset.key).slice(0,config?.pin?.length||6);renderDots();};
  $('privacyPINForm').onsubmit=async e=>{e.preventDefault();if(!locked||busy||remaining())return;const pin=$('privacyPIN').value;if(!pinOK(pin)||pin.length!==(config?.pin?.length||6)){msg('설정한 자리수의 PIN을 입력해 주세요.');return;}const ticket=epoch;busy=true;updateCooldown();try{const ok=await matchPIN(pin,config.pin);if(ticket!==epoch||!locked)return;if(ok){unlock();return;}const a=getAttempts(),n=(a.count||0)+1;localStorage.setItem(attemptsKey(),JSON.stringify(n>=5?{count:0,until:Date.now()+60000}:{count:n,until:0}));clearPIN();msg(n>=5?'입력 제한 · 60초 후 다시 시도해 주세요.':`PIN이 일치하지 않습니다. (${n}/5회)`);}catch{msg('PIN 확인 중 오류가 발생했습니다.');}finally{busy=false;updateCooldown();}};
  $('privacyUsePIN').onclick=()=>{if(!busy){setMode('pin');updateCooldown();}};
  $('privacyUseFace').onclick=()=>{if(!busy)setMode('face');};
  $('privacyFaceUnlock').onclick=async()=>{if(!locked||busy||!config?.face)return;const ticket=epoch;busy=true;$('privacyFaceUnlock').disabled=true;msg();try{await usePasskey(config.face);if(ticket===epoch&&locked)unlock();}catch(e){if(ticket===epoch)msg('기기 인증을 완료하지 못했습니다. 다시 시도하거나 PIN을 사용해 주세요.');}finally{busy=false;$('privacyFaceUnlock').disabled=false;}};
  $('privacyForgot').onclick=()=>{if(!busy)setMode('recovery');};
  $('privacyBack').onclick=()=>{if(!busy){setMode(config?.face&&canFace()?'face':'pin');updateCooldown();}};
  $('privacyRecoveryForm').onsubmit=async e=>{e.preventDefault();if(!locked||busy||!user)return;const ticket=epoch;busy=true;$('privacyRecoverySubmit').disabled=true;try{await reauthenticate(user,$('privacyRecoveryPassword').value);if(ticket!==epoch||!locked)return;await persist(null);updateIndicator();if(locked)unlock();alert('모든 기기의 잠금을 초기화했습니다. 설정에서 새 PIN을 등록해 주세요.');}catch{if(ticket===epoch)msg('계정 비밀번호를 확인해 주세요. 인터넷 연결도 필요합니다.');}finally{busy=false;$('privacyRecoverySubmit').disabled=false;$('privacyRecoveryPassword').value='';}};
  window.addEventListener('storage',e=>{if(!user||e.key!==faceKey()||!config)return;const face=readFace();config={...config};if(face)config.face=face;else delete config.face;updateIndicator();if(locked){epoch++;busy=false;setMode(config.face&&canFace()?'face':'pin');updateCooldown();}});
  return {canLoad,confirmAccess(uid){if(!canLoad(uid))return false;updateIndicator();return true;},hasPolicy(uid){return !!user&&user.uid===uid&&revision>=0;},async refreshPolicy(u){const gen=generation;const latest=await shared.read(u);if(gen===generation&&user?.uid===u.uid)applyPolicy(latest);},waitForAccess(uid){
    if(!user||user.uid!==uid)return Promise.resolve(false);
    if(canLoad(uid))return Promise.resolve(true);
    return new Promise(resolve=>accessWaiters.add({uid,resolve}));
  },canOpenPip(uid){return !!user&&user.uid===uid&&!locked&&!pipExempt&&revision>=0&&!root.dataset.startupLoading;},async setUser(u){
    const gen=++generation;settleAccess(true);epoch++;if(unsubscribe){unsubscribe();unsubscribe=null;}clearTimeout(timer);clearTimeout(cooldownTimer);locked=false;busy=false;settingsBusy=false;pendingMutation=null;revision=-1;close(lock);close(settings);delete root.dataset.privacyLocked;user=u;config=null;wasExempt=false;keepUnlocked=false;pipExempt=!!u&&claimPip(u.uid);updateIndicator();if(!u)return;
    const legacy=null;
    const initial=await shared.read(u);
    if(gen!==generation)return;
    // Keep only the locally registered public credential after migration. Never overwrite an existing account policy with a local PIN.
    try{if(legacy?.face&&!readFace())saveFace(legacy.face);localStorage.removeItem(key());}catch{}
    applyPolicy(initial,{initial:true});
    unsubscribe=shared.watch(u,v=>{if(gen!==generation)return;applyPolicy(v,{own:!!pendingMutation&&v.mutation===pendingMutation});});
    settleAccess();
  }};
}

const beforeNormalizePrivacy37=normalizeState;
normalizeState=function(raw){const result=beforeNormalizePrivacy37.apply(this,arguments);if(raw?.privacyLock4834&&typeof raw.privacyLock4834==='object')result.privacyLock4834=clone475(raw.privacyLock4834);return result};

const privacyRow=document.createElement('div');privacyRow.className='settings-box';privacyRow.id='privacySettings4834';privacyRow.innerHTML='<div class="privacySettingsLine"><span>보안 및 잠금<small id="privacySettingsSummary">서버 확인 중</small></span><button id="privacySettingsOpen" type="button" class="small-btn" disabled>잠금 설정</button></div>';
document.querySelector('#settings .settings-grid')?.prepend(privacyRow);
const quick=document.createElement('button');quick.id='privacyQuickLock';quick.type='button';quick.hidden=true;quick.title='즉시 잠금';quick.setAttribute('aria-label','즉시 잠금');quick.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>';document.querySelector('.auth-actions')?.prepend(quick);
const keep=document.createElement('button');keep.id='privacyKeepUnlocked';keep.type='button';keep.hidden=true;keep.title='잠금 해제 유지 · 자동 잠금 일시 중지';keep.setAttribute('aria-label',keep.title);keep.setAttribute('aria-pressed','false');keep.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 7.7-1.5M12 14v3"/></svg>';quick.after(keep);
const privacyRef=u=>firebaseDb.collection('users').doc(u.uid).collection('security').doc('accountBookPrivacyLock');
const privacyDefault={enabled:false,revision:0};
function deadline(p,ms=25000){let t;return Promise.race([p,new Promise((_,reject)=>{t=setTimeout(()=>{const e=Error('서버 응답이 늦어 확인을 마치지 못했어요. 인터넷 연결 후 다시 확인해 주세요.');e.code='deadline-exceeded';reject(e)},ms)})]).finally(()=>clearTimeout(t));}
function checkedSnapshot(s){if(s.metadata?.fromCache||s.metadata?.hasPendingWrites)throw Error('서버에서 확인한 자료가 아닙니다.');return s;}
// Firestore SDK stream delays on some networks: try a direct authenticated HTTPS document read
// only when the SDK is slow or fails. Both paths read the same server document under the same rules.
function decodeFirestore4839(v){
  if(!v||typeof v!=='object')throw Error('서버 응답 형식 오류');
  if('nullValue' in v)return null;
  if('booleanValue' in v)return v.booleanValue;
  if('stringValue' in v)return v.stringValue;
  if('integerValue' in v){const n=Number(v.integerValue);if(!Number.isSafeInteger(n))throw Error('서버 정수 범위 오류');return n;}
  if('doubleValue' in v){const n=Number(v.doubleValue);if(!Number.isFinite(n))throw Error('서버 숫자 형식 오류');return n;}
  if('timestampValue' in v){const iso=v.timestampValue;const m=/^(.*?)(?:\.(\d{1,9}))?Z$/.exec(iso);if(!m||!firebase.firestore.Timestamp)throw Error('서버 시간 형식 오류');const sec=Date.parse(m[1]+'Z')/1000;return new firebase.firestore.Timestamp(sec,Number((m[2]||'').padEnd(9,'0')));}
  if('arrayValue' in v)return (v.arrayValue.values||[]).map(decodeFirestore4839);
  if('mapValue' in v)return decodeFields4839(v.mapValue.fields||{});
  throw Error('지원하지 않는 서버 자료 형식입니다.');
}
function decodeFields4839(fields){return Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,decodeFirestore4839(v)]));}
async function directServerRead4839(u,path,signal){
  const token=await u.getIdToken();
  const url='https://firestore.googleapis.com/v1/projects/'+encodeURIComponent(FIREBASE_CONFIG.projectId)+'/databases/(default)/documents/'+path.split('/').map(encodeURIComponent).join('/');
  const res=await fetch(url,{headers:{Authorization:'Bearer '+token},cache:'no-store',signal});
  if(res.status===404){const e=await res.json();if(e?.error?.status!=='NOT_FOUND')throw Error('서버 문서 경로 확인 실패');return {exists:false,data:()=>undefined,metadata:{fromCache:false,hasPendingWrites:false}};}
  if(!res.ok){const e=Error('Firebase HTTPS 조회 실패 (HTTP '+res.status+')');e.code=res.status===403?'permission-denied':res.status===401?'unauthenticated':'unavailable';throw e;}
  const doc=await res.json();if(!doc.name||!doc.name.endsWith('/documents/'+path))throw Error('서버 문서 경로가 일치하지 않습니다.');
  const data=decodeFields4839(doc.fields||{});return {exists:true,data:()=>data,metadata:{fromCache:false,hasPendingWrites:false}};
}
function readServer4839(u,ref,path){
  let timer,started=false,done=false;const abort=new AbortController();
  const sdk=Promise.resolve().then(()=>ref.get({source:'server'})).then(checkedSnapshot);
  const rest=new Promise((resolve,reject)=>{const start=()=>{if(started||done)return;started=true;clearTimeout(timer);directServerRead4839(u,path,abort.signal).then(resolve,reject);};timer=setTimeout(start,2500);sdk.catch(start);});
  return deadline(Promise.any([sdk,rest]).catch(e=>{const list=e.errors||[];throw list.find(x=>x?.code==='permission-denied')||list[0]||e;})).finally(()=>{done=true;clearTimeout(timer);abort.abort();});
}
window.__startupLedgerRead4839=()=>{const u=currentFirebaseUser;if(!u)throw Error('Firebase 로그인을 확인하지 못했습니다.');return readServer4839(u,cloudDocRef(),'users/'+u.uid+'/data/accountBook');};
async function readLegacyPolicy(u){
  const token=await u.getIdToken();const url=new URL('https://firestore.googleapis.com/v1/projects/'+encodeURIComponent(FIREBASE_CONFIG.projectId)+'/databases/(default)/documents/users/'+encodeURIComponent(u.uid)+'/data/accountBook');url.searchParams.set('mask.fieldPaths','state.privacyLock4834');
  const response=await deadline(fetch(url.toString(),{headers:{Authorization:'Bearer '+token},cache:'no-store'}),12000);
  if(response.status===404)return null;if(!response.ok)throw Error('기존 PIN 설정을 확인하지 못했어요.');const result=await response.json();const f=result.fields?.state?.mapValue?.fields?.privacyLock4834?.mapValue?.fields;
  if(!f||f.enabled?.booleanValue===false)return null;const pin={salt:f.salt?.stringValue,hash:f.hash?.stringValue,length:Number(f.length?.integerValue??f.length?.doubleValue),iterations:150000};if(f.enabled?.booleanValue!==true||!pin.salt||!pin.hash||![4,6].includes(pin.length))throw Error('기존 PIN 설정을 확인하지 못했어요.');return {enabled:true,pin,delay:Number(f.minutes?.integerValue??f.minutes?.doubleValue)||0,workHours:normalizeWorkHours(null)};
}
const shared={
  async read(u){const ref=privacyRef(u);let snap;try{snap=await readServer4839(u,ref,'users/'+u.uid+'/security/accountBookPrivacyLock');}catch(e){if(e.code==='permission-denied'){const err=Error('공통 잠금 설정 읽기 권한이 거부되었어요. 현재 Firebase 계정과 게시된 규칙을 확인해 주세요.');err.code=e.code;throw err;}throw e;}if(snap.exists)return snap.data();const legacy=await readLegacyPolicy(u);if(!legacy)return privacyDefault;return deadline(firebaseDb.runTransaction(async tx=>{const s=await tx.get(ref);if(s.exists)return s.data();const next={...legacy,revision:1};tx.set(ref,{...next,updatedAt:firebase.firestore.FieldValue.serverTimestamp()});return next;}));},
  async write(u,expected,policy,mutation){const ref=privacyRef(u);const next=await deadline(firebaseDb.runTransaction(async tx=>{const snap=await tx.get(ref);const rev=snap.exists?Number(snap.data().revision)||0:0;if(rev!==expected)throw Error('다른 기기에서 잠금 설정을 변경했습니다. 다시 열어 확인해 주세요.');const result={...policy,revision:rev+1,mutation};tx.set(ref,{...result,updatedAt:firebase.firestore.FieldValue.serverTimestamp()});return result;}));return next;},
  watch(u,receive){return privacyRef(u).onSnapshot({includeMetadataChanges:true},s=>{if(s.metadata?.fromCache||s.metadata?.hasPendingWrites)return;try{receive(s.exists?s.data():privacyDefault)}catch(e){console.error('잠금 설정 확인 오류',e);document.getElementById('privacyQuickLock')?.click();}},e=>console.error('잠금 설정 연결 오류',e));}
};
const privacy=initPrivacyLock({shared,reauthenticate:(user,password)=>user.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(user.email,password))});
let authRun=null,authUid='',bootAuthorized=false;
window.__privacyBackupAllowed4836=()=>bootAuthorized&&privacy.canLoad(currentFirebaseUser?.uid);
window.__privacyBoot4836=async function(load,stillCurrent,showLoading){
  bootAuthorized=false;const u=currentFirebaseUser;window.__privacyBootStage4839='policy';
  if(privacy.hasPolicy(u.uid))await privacy.refreshPolicy(u);else await privacy.setUser(u);
  if(!stillCurrent())return null;
  while(!privacy.canLoad(u.uid)){if(!await privacy.waitForAccess(u.uid)||!stillCurrent())return null;}
  bootAuthorized=true;window.__privacyBootStage4839='ledger';showLoading();
  const data=await deadline(load(),35000);if(!stillCurrent())return null;
  while(!privacy.canLoad(u.uid)){if(!await privacy.waitForAccess(u.uid)||!stillCurrent())return null;}
  bootAuthorized=true;return data;
};
window.__privacyAuthRunning4839=()=>!!authRun;
window.__privacyConfirmAccess4840=uid=>bootAuthorized&&privacy.confirmAccess(uid);
const beforeAuth=handleAuthState;
handleAuthState=function(user){const uid=user?.uid||'';if(authRun&&uid===authUid)return authRun;authUid=uid;const task=Promise.resolve().then(async()=>{if(!user){bootAuthorized=false;await privacy.setUser(null);}return beforeAuth.call(this,user)});authRun=task;task.then(()=>{if(authRun===task)authRun=null},()=>{if(authRun===task)authRun=null});return task;};
window.__privacyReady4840=true;
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>initFirebase(),{once:true});else initFirebase();

})();
;

/* ---- [222] v4843-entry-performance ---- */
(function(){
  const section=document.getElementById('accountHistorySection364'),panel=document.getElementById('accounts');
  if(!section||!panel)return;
  const visible=()=>panel.classList.contains('active')&&!section.classList.contains('collapsed-320');
  let wasVisible=visible();
  const observer=new MutationObserver(()=>{
    const now=visible(),becameVisible=now&&!wasVisible;wasVisible=now;
    if(becameVisible)try{renderAccountHistory364();}catch(error){console.warn('통장 거래내역 표시 오류',error);}
  });
  observer.observe(section,{attributes:true,attributeFilter:['class']});
  observer.observe(panel,{attributes:true,attributeFilter:['class']});
})();
;

/* ---- [223] v4847-global-search-edit ---- */
(function(){
  const results=document.getElementById('globalSearchResults');
  if(!results)return;
  results.addEventListener('click',event=>{
    const button=event.target.closest('button[data-search-edit-type][data-search-edit-id]');
    if(!button||!results.contains(button))return;
    const type=button.dataset.searchEditType,id=button.dataset.searchEditId;
    if(!id)return;
    // Same editors as the original lists. Never create a new record if a search result is stale.
    const editors={
      purchase:['purchases',editPurchase],
      cashflow:['cashflows',editCashflow],
      debt:['debts',editDebt],
      card:['cards',editCard],
      account:['accounts',editAccount],
      recurring:['recurringItems',editRecurring],
      savings:['recurringItems',editRecurring],
      loan:['loans',openLoanModal],
      investment:['investments',openInvestmentModal353],
      fund:['purposeFunds',editPurposeFund]
    };
    if(type==='budget'){
      if(/^\d{4}-(0[1-9]|1[0-2])$/.test(id)&&Object.prototype.hasOwnProperty.call(state.monthlyBudgets||{},id)){
        setMonthlyBudget(id);
        return;
      }
    }else if(Object.prototype.hasOwnProperty.call(editors,type)){
      const [key,edit]=editors[type];
      if((state[key]||[]).some(item=>String(item.id)===id)){
        edit(id);
        return;
      }
    }
    alert('해당 항목이 변경되었거나 삭제되었습니다. 검색 결과를 새로 확인해주세요.');
    renderGlobalSearch();
  });
})();
;

/* ---- [224] v4848-debt-origin ---- */
(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const form=$('debtForm'),dialog=$('debtModal');
  const group=$('debtOriginGroup4848'),enabled=$('debtOriginEnabled4848'),
    account=$('debtOriginAccount4848'),fields=$('debtOriginFields4848'),hint=$('debtOriginHint4848'),preview=$('debtOriginPreview4848');
  if(!form||!group||!enabled||!account)return;

  // The original principal is one ordinary, non-income/non-consumption bank movement.
  // A payment has its own debtPaymentId and is never mistaken for that principal.
  const isOrigin=flow=>Boolean(flow?.debtOrigin4848===true&&flow.debtId&&!flow.debtPaymentId);
  const debtById=id=>(state.debts||[]).find(d=>d.id===id);
  const linkedOrigins=debt=>(state.cashflows||[]).filter(f=>isOrigin(f)&&f.debtId===debt?.id);
  function originFor(debt){
    if(!debt)return null;
    const rows=linkedOrigins(debt);
    return rows.length===1&&rows[0].id===debt.sourceCashflowId?rows[0]:null;
  }
  function protectedDebt(debt){
    return Boolean(debt&&((debt.payments||[]).length||Number(debt.waivedAmount||0)>0||
      debt.closedDate||debt.closedReason||debt.uncollectible4729));
  }
  function otherSource(debt){
    if(!debt)return false;
    if(originFor(debt))return false;
    return Boolean(debt.sourceCashflowId||debt.sourcePurchaseId||debt.autoCardReceivable||
      debt.autoExpenseReceivable4724||debt.sourceExpenseCashflowId4724||
      debt.autoPurposeReceivable||debt.purposeFundId||debt.uncollectible4729||
      (state.cashflows||[]).some(f=>f.debtId===debt.id&&!f.debtPaymentId));
  }
  function label(type){return type==='payable'?'차입금':'대여금';}
  function populateAccounts(selected=''){
    const accounts=(state.accounts||[]).filter(a=>a.archived4823!==true||a.id===selected);
    account.innerHTML='<option value="">통장 선택</option>'+accounts.map(a=>
      '<option value="'+esc(a.id)+'">'+esc(a.name+(a.archived4823?' (사용 안 함)':''))+'</option>').join('');
    account.value=selected;
  }
  function updatePreview(){
    fields.hidden=!enabled.checked;
    const type=$('debtType').value,amount=parseMoney($('debtAmount').value);
    const debt=debtById($('debtId').value),origin=originFor(debt);
    const actual=origin&&protectedDebt(debt)?Number(origin.amount||0):amount;
    const direction=type==='payable'?'입금':'출금';
    const chosen=accountById(account.value);
    preview.textContent=enabled.checked
      ?(chosen?chosen.name+' · ':'')+direction+' '+(type==='payable'?'+':'-')+won(actual)+' (소득·소비·생활비 예산 제외)'
      :'';
    account.required=enabled.checked&&!enabled.disabled;
    account.disabled=!enabled.checked||enabled.disabled;
  }
  function setup(debt=null){
    const origin=originFor(debt);
    const locked=protectedDebt(debt);
    group.hidden=otherSource(debt);
    enabled.checked=Boolean(origin);
    enabled.disabled=group.hidden||locked;
    populateAccounts(origin?.accountId||'');
    // Once receipts, repayments or write-off exist, keep original principal intact.
    $('debtAmount').disabled=Boolean(origin&&locked);
    $('debtDate').disabled=Boolean(origin&&locked);
    if(origin)$('debtType').disabled=locked;
    hint.textContent=locked
      ?'이미 입금·상환 또는 완료 처리된 항목이라 최초 통장 반영 설정은 변경할 수 없습니다.'
      :'실제 입출금이 있었고 아직 통장에 따로 기록하지 않은 경우만 체크하세요.';
    updatePreview();
  }

  enabled.addEventListener('change',updatePreview);
  account.addEventListener('change',updatePreview);
  $('debtType').addEventListener('change',updatePreview);
  $('debtAmount').addEventListener('input',updatePreview);

  const previousOpen=openDebtModal;
  openDebtModal=function(...args){
    const result=previousOpen.apply(this,args);
    if(dialog.open)setup();
    return result;
  };
  const previousEdit=editDebt;
  editDebt=function(id,...args){
    const result=previousEdit.call(this,id,...args);
    const debt=debtById(id);
    if(dialog.open&&$('debtId').value===id&&debt)setup(debt);
    return result;
  };

  // Only the new, opt-in manual debt path uses this handler. The existing
  // unlinked/automatic card, account-expense and purpose-fund forms keep their original logic.
  window.__saveDebtWithOrigin4848=function(){
    const id=$('debtId').value,old=debtById(id),origin=originFor(old);
    if(id&&!old){alert('수정할 금전거래가 없습니다. 목록을 다시 확인해주세요.');return true;}
    if(!origin&&!enabled.checked){
      // Avoid accidentally entering the old editor when the new origin link is inconsistent.
      if(old&&linkedOrigins(old).length){alert('최초 통장 거래 연결을 확인해주세요. 현재 자료를 변경하지 않았습니다.');return true;}
      return false;
    }
    if(!dialog.open)return true;
    if(otherSource(old)){alert('이미 다른 원거래와 연결된 항목입니다. 통장 잔액을 중복 반영하지 않습니다.');return true;}
    const locked=protectedDebt(old);
    if(locked&&!origin){alert('이미 처리된 항목에는 최초 입출금을 새로 연결할 수 없습니다.');return true;}
    const type=locked?old.type:$('debtType').value;
    const amount=locked?Number(old.amount):parseMoney($('debtAmount').value);
    const date=locked?old.date:$('debtDate').value;
    const person=$('debtPerson').value.trim(),title=$('debtTitle').value.trim();
    const dueDate=$('debtDueDate').value,memo=$('debtMemo').value.trim();
    const apply=locked?true:enabled.checked;
    const accountId=locked?origin.accountId:account.value;
    if(!['receivable','payable'].includes(type)||!Number.isFinite(amount)||amount<=0||!date||!person||!title){
      alert('상대방, 내용, 발생일과 0원보다 큰 금액을 입력해주세요.');return true;
    }
    if(apply&&!locked){
      const a=accountById(accountId);
      if(!a||(a.archived4823&&origin?.accountId!==accountId)){
        alert('실제 입출금이 이루어진 통장을 선택해주세요.');return true;
      }
      if(date>today()){alert('통장 잔액 반영은 실제 입출금이 이루어진 날짜로 등록해주세요.');return true;}
    }
    if(origin&&!apply&&!confirm('연결된 최초 통장 입출금만 삭제하여 잔액을 되돌릴까요? 받을 돈·줄 돈 기록은 유지됩니다.'))return true;
    const debt={...(old||{}),id:id||uid('debt'),type,person,title,amount,
      originalAmount:locked?Number(old.originalAmount??old.amount):amount,date,dueDate,memo,
      payments:old?.payments||[],waivedAmount:Number(old?.waivedAmount||0),
      closedReason:old?.closedReason||'',closedDate:old?.closedDate||'',sourceCashflowId:''};
    // With a settled debt, corrected claim total and the original principal may differ.
    // Never use the corrected total to overwrite the actual historical disbursement.
    let flow=null;
    if(apply){
      const principal=locked?Number(origin.amount):amount;
      flow={...(origin||{}),id:origin?.id||uid('flow'),
        type:type==='payable'?'deposit':'withdrawal',
        date:locked?origin.date:date,accountId,targetAccountId:'',
        description:person+' · '+label(type)+' · '+title,amount:principal,memo,
        debtId:debt.id,debtOrigin4848:true,counterpartyType:'debt',counterpartyAccountId:'',
        majorCategory:'',subCategory:'',majorCategoryId:'',subCategoryId:'',
        budgetSource:'personal',excludeFromIncome:true};
      debt.sourceCashflowId=flow.id;
    }
    // Apply both records before invoking the existing save pipeline exactly once.
    state.debts=old?state.debts.map(d=>d.id===debt.id?debt:d):[...state.debts,debt];
    if(origin)state.cashflows=flow?state.cashflows.map(f=>f.id===origin.id?flow:f):state.cashflows.filter(f=>f.id!==origin.id);
    else if(flow)state.cashflows=[...state.cashflows,flow];
    closeDialog('debtModal');
    saveState();
    return true;
  };

  const previousEditFlow=editCashflow;
  editCashflow=function(id,...args){
    const flow=(state.cashflows||[]).find(f=>f.id===id);
    if(!isOrigin(flow))return previousEditFlow.call(this,id,...args);
    const debt=debtById(flow.debtId);
    if(!debt||originFor(debt)?.id!==id){alert('연결된 최초 금전거래를 찾을 수 없습니다. 자료를 변경하지 않았습니다.');return;}
    return editDebt(debt.id);
  };
  const previousDeleteDebt=deleteDebt;
  deleteDebt=function(id,...args){
    const debt=debtById(id),origin=originFor(debt);
    if(!origin){
      if(debt&&linkedOrigins(debt).length){alert('연결된 최초 통장 거래를 확인해주세요. 삭제하지 않았습니다.');return;}
      return previousDeleteDebt.call(this,id,...args);
    }
    if(protectedDebt(debt)){alert('이미 입금·상환 또는 완료 처리된 금전거래는 삭제할 수 없습니다. 처리내역을 먼저 정리해주세요.');return;}
    if(!confirm('이 금전거래와 연결된 최초 통장 입출금을 함께 삭제할까요? 통장 잔액도 원래대로 돌아갑니다.'))return;
    state.debts=state.debts.filter(d=>d.id!==id);
    state.cashflows=state.cashflows.filter(f=>f.id!==origin.id);
    saveState();
  };
  const previousDeleteFlow=deleteCashflow;
  deleteCashflow=function(id,...args){
    const flow=(state.cashflows||[]).find(f=>f.id===id);
    if(!isOrigin(flow))return previousDeleteFlow.call(this,id,...args);
    const debt=debtById(flow.debtId);
    if(!debt||originFor(debt)?.id!==id){alert('연결된 금전거래를 찾을 수 없어 삭제하지 않았습니다.');return;}
    return deleteDebt(debt.id);
  };
  const previousCounterparty=movementCounterpartyName354;
  movementCounterpartyName354=function(flow){
    if(isOrigin(flow))return '금전거래 · '+(debtById(flow.debtId)?.person||'상대방');
    return previousCounterparty.apply(this,arguments);
  };
  // The legacy asset trend uses a historical balance function that omits movement types.
  // Include only principal and related settlements created by this feature; leave unrelated history unchanged.
  const previousHistorical=historicalAccountBalance;
  historicalAccountBalance=function(accountId,endDate){
    const linkedIds=new Set((state.cashflows||[]).filter(isOrigin).map(f=>f.debtId));
    const movementTotal=(state.cashflows||[]).reduce((sum,f)=>{
      if(f.accountId!==accountId||!f.date||f.date>endDate||!['deposit','withdrawal'].includes(f.type))return sum;
      if(!isOrigin(f)&&!(f.debtPaymentId&&linkedIds.has(f.debtId))&&!(f.debtOverpayment496&&linkedIds.has(f.debtOverpaymentSourceDebtId496)))return sum;
      return sum+(f.type==='deposit'?1:-1)*Number(f.amount||0);
    },0);
    return previousHistorical.apply(this,arguments)+movementTotal;
  };
  const previousCategory=allRowCategoryLabel355;
  allRowCategoryLabel355=function(row){
    if(isOrigin(row?.raw))return '금전거래 · '+(row.raw.type==='deposit'?'차입금':'대여금');
    return previousCategory.apply(this,arguments);
  };
})();
;

/* ---- [225] v4850-budget-advance ---- */
(()=>{
  'use strict';
  // A single positive amount per receiving month. Both months derive their
  // adjustment from the same record; no income, spending, or bank flow is created.
  const KEY='monthlyBudgetAdvances4850';
  const validMonth=m=>typeof m==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(m);
  const selected=()=>document.getElementById('mainMonth')?.value||currentMonth();
  const byId=id=>document.getElementById(id);
  function amountFor(month,source=state){
    const value=source?.[KEY]?.[month];
    return Number.isSafeInteger(value)&&value>0?value:0;
  }
  function netFor(month){
    return validMonth(month)?amountFor(month)-amountFor(addMonths(month,-1)):0;
  }
  function apply(base,month){
    if(!base||!validMonth(month))return base;
    const net=netFor(month);
    const previous=Number(base.budgetAdvance4850||0);
    // Some older calculation paths can call each other. Only apply the
    // difference when a wrapped calculation already contains the advance.
    const diff=net-previous;
    return {...base,budgetAdvance4850:net,budgetBase:Number(base.budgetBase||0)+diff,remainingBudget:Number(base.remainingBudget||0)+diff};
  }
  const priorMetrics=budgetMetrics27;
  budgetMetrics27=function(month){return apply(priorMetrics.apply(this,arguments),month)};
  const priorSummary=monthSummary;
  monthSummary=function(month){return apply(priorSummary.apply(this,arguments),month)};
  const priorDateMetrics=mainDateMetrics361;
  mainDateMetrics361=function(){const base=priorDateMetrics.apply(this,arguments);return apply(base,base?.month)};

  // The base state normalizer preserves extra fields; explicitly validate
  // this optional map without altering old snapshots where it is absent.
  const priorNormalize=normalizeState;
  normalizeState=function(raw){
    const result=priorNormalize.apply(this,arguments);
    if(raw&&Object.prototype.hasOwnProperty.call(raw,KEY)){
      const data=raw[KEY];
      result[KEY]=Object.fromEntries(Object.entries(data&&typeof data==='object'&&!Array.isArray(data)?data:{}).filter(([m,v])=>validMonth(m)&&Number.isSafeInteger(v)&&v>0));
    }
    return result;
  };
  const priorBackup=buildBackup27;
  buildBackup27=function(scope='all'){
    const data=priorBackup.apply(this,arguments);
    if(data?.state&&(scope==='budget'||scope==='all')&&(scope==='budget'||state[KEY])){
      data.state[KEY]=JSON.parse(JSON.stringify(state[KEY]||{}));
      data.includedKeys=Object.keys(data.state);
      data.counts=stateCounts27(data.state);
      data.checksum=checksum27(stableStringify27(data.state));
    }
    return data;
  };

  const signed=n=>n>0?'+'+won(n):n<0?'-'+won(-n):won(0);
  function lines(month){
    const rows=[];
    const incoming=amountFor(month),outgoing=amountFor(addMonths(month,-1));
    if(incoming)rows.push({text:addMonths(month,1)+' 예산 당겨옴',amount:incoming});
    if(outgoing)rows.push({text:addMonths(month,-1)+' 예산으로 당겨씀',amount:-outgoing});
    return rows;
  }
  function infoHtml(month){
    return lines(month).map(row=>'<span>'+esc(row.text)+' <b class="'+(row.amount<0?'negative':'positive')+'">'+signed(row.amount)+'</b></span>').join('');
  }
  function updateInfo(){
    const month=selected();
    const info=byId('budgetAdvance4850Info');
    if(info)info.innerHTML=infoHtml(month);
    const button=byId('budgetAdvance4850Button');
    if(button)button.textContent=amountFor(month)?'당겨쓴 예산 수정':'다음 달 예산 당겨쓰기';
  }
  function updateTop(){
    const sub=byId('statBudgetSub');if(!sub)return;
    sub.querySelector('.budget-advance-top-4850')?.remove();
    sub.querySelector('.budget-advance-link-4852')?.remove();
    const month=selected();
    const button=document.createElement('button');
    button.type='button';button.className='mini-link budget-advance-link-4852';
    button.textContent=amountFor(month)?'당겨쓰기 수정':'당겨쓰기';
    button.title=amountFor(month)?'당겨쓴 예산 수정 및 취소':'다음 달 예산 당겨쓰기';
    button.setAttribute('aria-label',button.title);
    button.addEventListener('click',event=>{event.stopPropagation();openAdvance(month)});
    const note=sub.querySelector('.budget-balance-note');
    const setting=note?.querySelector('button.mini-link');
    if(setting)setting.insertAdjacentElement('afterend',button);
    else (note||sub).appendChild(button);
    const details=infoHtml(month);
    if(details){
      const wrap=document.createElement('div');
      wrap.className='budget-advance-top-4850';
      wrap.innerHTML=details;sub.appendChild(wrap);
    }
  }
  const beforeTop=renderMonthlyBudgetCard477;
  renderMonthlyBudgetCard477=function(){const result=beforeTop.apply(this,arguments);updateTop();return result};
  const beforeFields=renderMonthlyBudgetFields477;
  renderMonthlyBudgetFields477=function(){const result=beforeFields.apply(this,arguments);updateInfo();return result};

  // Explicitly display the adjustment in monthly detail; it is not a rollover.
  const priorSnapshot=budgetMonthSnapshot402;
  budgetMonthSnapshot402=function(month){
    const result=priorSnapshot.apply(this,arguments);
    return {...result,baseBeforeCarry:Number(result.baseBeforeCarry||0)-netFor(month)};
  };
  const priorRows=budgetDetailRows402;
  budgetDetailRows402=function(month){
    return [...lines(month).map(row=>({date:month+'-01',kind:'예산 당겨쓰기',title:row.text,detail:'생활비 예산만 조정',amount:row.amount,editKind:'',id:''})),...priorRows.apply(this,arguments)];
  };
  const priorDetail=openBudgetMonthDetail402;
  openBudgetMonthDetail402=function(month){
    const result=priorDetail.apply(this,arguments);
    const summary=byId('budgetMonthDetailSummary402');
    if(summary&&lines(month).length){
      const card=document.createElement('div');card.className='budget-detail-card-402';
      card.innerHTML='<span>예산 당겨쓰기 순반영</span><b>'+signed(netFor(month))+'</b>';
      summary.insertBefore(card,summary.children[2]||null);
    }
    return result;
  };
  const priorOverview=showBudgetOverview413;
  showBudgetOverview413=function(month=''){
    const m=month||selected();
    const result=priorOverview.apply(this,arguments);
    const body=byId('monthlyDetailBody');
    if(body&&lines(m).length){
      body.insertAdjacentHTML('afterbegin','<div class="two-line-row"><div class="row-top"><span>예산 당겨쓰기 (예산 기준에 포함)</span><span>'+signed(netFor(m))+'</span></div><div class="row-sub"><span>'+infoHtml(m)+'</span></div></div>');
    }
    return result;
  };

  let editingMonth='',openedAmount=0;
  function isClosed(month){
    return !!state.monthlyBudgetRolloverDecisions401?.[month];
  }
  function editable(month){
    return validMonth(month)&&!isClosed(month)&&!isClosed(addMonths(month,1));
  }
  function ensureDialog(){
    if(byId('budgetAdvanceModal4850'))return;
    const dialog=document.createElement('dialog');dialog.id='budgetAdvanceModal4850';
    dialog.innerHTML=`
      <form class="modal" id="budgetAdvanceForm4850">
        <div class="modal-head"><h2>다음 달 예산 당겨쓰기</h2><button type="button" class="icon-btn" aria-label="닫기" onclick="closeDialog('budgetAdvanceModal4850')">×</button></div>
        <div class="advance-hint-4850" id="budgetAdvanceMonths4850"></div>
        <label for="budgetAdvanceAmount4850">당겨쓸 금액</label>
        <input id="budgetAdvanceAmount4850" type="text" inputmode="numeric" autocomplete="off" class="money-input" placeholder="0" required>
        <div class="advance-preview-4850">
          <div><span id="budgetAdvanceReceiving4850"></span><b id="budgetAdvanceReceivingRemaining4850"></b></div>
          <div><span id="budgetAdvanceSending4850"></span><b id="budgetAdvanceSendingRemaining4850"></b></div>
        </div>
        <div id="budgetAdvanceWarning4850" class="advance-hint-4850"></div>
        <div class="advance-hint-4850">예산만 이동합니다. 실제 통장 잔액, 소득·지출, 목적자금은 변하지 않습니다.</div>
        <div class="form-actions">
          <button type="button" class="small-btn danger" id="budgetAdvanceCancel4850" hidden>당겨쓰기 취소</button>
          <button type="button" class="ghost-btn" onclick="closeDialog('budgetAdvanceModal4850')">닫기</button>
          <button type="submit" class="primary-btn">저장</button>
        </div>
      </form>`;
    document.body.appendChild(dialog);
    byId('budgetAdvanceAmount4850').addEventListener('input',preview);
    byId('budgetAdvanceForm4850').addEventListener('submit',event=>{
      event.preventDefault();
      const amount=readAmount();
      if(amount===null||amount<=0){alert('0원보다 큰 정수 금액을 입력해주세요.');return;}
      persist(amount);
    });
    byId('budgetAdvanceCancel4850').addEventListener('click',()=>{
      if(confirm('당겨쓴 예산을 취소하고 두 달의 예산을 원래대로 되돌릴까요?'))persist(0);
    });
  }
  function readAmount(){
    const raw=byId('budgetAdvanceAmount4850').value.replace(/,/g,'').trim();
    if(!/^\d+$/.test(raw))return null;
    const n=Number(raw);return Number.isSafeInteger(n)&&n>=0?n:null;
  }
  function preview(){
    const month=editingMonth,next=addMonths(month,1);
    const amount=readAmount(),value=amount??0,old=amountFor(month);
    const currentRemaining=Number(budgetMetrics27(month).remainingBudget||0)-old+value;
    const nextRemaining=Number(budgetMetrics27(next).remainingBudget||0)+old-value;
    const set=(id,n)=>{const el=byId(id);el.textContent=signed(n);el.classList.toggle('negative',n<0)};
    set('budgetAdvanceReceivingRemaining4850',currentRemaining);
    set('budgetAdvanceSendingRemaining4850',nextRemaining);
    const warning=byId('budgetAdvanceWarning4850');
    warning.textContent=nextRemaining<0?'다음 달에 설정된 예산과 예정 내역 기준으로 남은 예산이 부족합니다. 다음 달 소득·예산을 확인해주세요.':'';
    warning.classList.toggle('negative',nextRemaining<0);
  }
  function openAdvance(month=selected()){
    if(!editable(month)){alert('이미 마감된 월의 예산은 여기서 당겨쓰거나 수정할 수 없습니다.');return;}
    ensureDialog();editingMonth=month;openedAmount=amountFor(month);
    const next=addMonths(month,1);
    byId('budgetAdvanceMonths4850').textContent=next+' 예산 → '+month+' 예산';
    byId('budgetAdvanceReceiving4850').textContent=month+' 남은 예산';
    byId('budgetAdvanceSending4850').textContent=next+' 남은 예산';
    byId('budgetAdvanceAmount4850').value=openedAmount?openedAmount.toLocaleString('ko-KR'):'';
    byId('budgetAdvanceCancel4850').hidden=!openedAmount;
    preview();openDialog('budgetAdvanceModal4850');
  }
  function persist(amount){
    const month=editingMonth;
    if(!editable(month)){alert('마감 상태가 변경되었습니다. 다시 확인해주세요.');return;}
    if(amountFor(month)!==openedAmount){alert('다른 곳에서 금액이 변경되었습니다. 다시 확인해주세요.');openAdvance(month);return;}
    if(amount===openedAmount){closeDialog('budgetAdvanceModal4850');return;}
    const old=amountFor(month),next=addMonths(month,1);
    const nextRemaining=Number(budgetMetrics27(next).remainingBudget||0)+old-amount;
    if(amount>old&&nextRemaining<0&&!confirm(next+' 남은 예산이 '+signed(nextRemaining)+'이 됩니다. 그래도 당겨쓸까요?'))return;
    const map={...(state[KEY]||{})};
    if(amount>0)map[month]=amount;else delete map[month];
    state[KEY]=map;
    closeDialog('budgetAdvanceModal4850');
    saveState();
  }
  window.openBudgetAdvance4850=openAdvance;
  byId('budgetAdvance4850Button')?.addEventListener('click',()=>openAdvance());
  updateInfo();
  updateTop();
  // On reload, initial rendering ran before these wrappers were installed.
  if(state[KEY]&&Object.keys(state[KEY]).length){
    try{renderMonthlyBudgetCard477();renderMonthlyBudgetFields477();renderBudgetHistory402()}catch(error){console.warn('예산 당겨쓰기 초기 표시',error)}
  }
})();
;

