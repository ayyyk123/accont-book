/* 52차(boot2): 재방문 즉시 로딩 — 로컬 CSS·JS·아이콘·매니페스트를 설치할 때 미리 캐시(Cache-First)합니다.
   배포할 때는 CACHE 이름과 index.html의 ?v= 쿼리를 함께 올려 주세요. */
const CACHE='household-book-v52-label-fix-20270102';
const APP_ASSETS=[
  './index.html','./apple-touch-icon.png?v=pig2','./icon-192.png?v=pig2',
  './manifest.json?v=pig2','./css/01-base.css?v=pr9','./css/02-household-layout.css?v=suit1',
  './css/03-purpose-fund.css?v=suit1','./css/04-recurring-filters.css?v=pr9','./css/05-mobile-density.css?v=pr9',
  './css/06-investments-budget.css?v=pr9','./css/07-entry-forms-boot.css?v=pr9','./css/08-all-filters-runtime42.css?v=pr9',
  './css/09-card-performance-cancel.css?v=p52','./css/10-savings-debt-typography.css?v=suit1','./css/11-toss-ui.css?v=p52',
  './css/12-recent-entry-edit.css?v=p52','./css/13-stats-detail-expand.css?v=p52','./css/14-budget-bar-iphone.css?v=p52',
  './css/15-recurring-jump.css?v=rj1','./css/16-five-tabs-travel-rollover.css?v=p52','./css/17-budget-row-details-20270101.css?v=p52',
  './css/18-travel-budget-tabs-category-bulk-20270101.css?v=p52','./js/00-boot-hold.js?v=p52','./js/01-core.js?v=p52','./js/02-budget-spending.js?v=lm3',
  './js/03-cashflow-purpose-fund.js?v=lm3','./js/04-recurring-calendar-all-tab.js?v=rj1','./js/05-ui-refinement-purpose.js?v=pr9',
  './js/06-investments.js?v=lm2','./js/07-filters-loans-reminders.js?v=lm2','./js/08-mobile-all-cards.js?v=sde1',
  './js/09-investment-expense-budget.js?v=p52','./js/10-profit-filter-budget42.js?v=p52','./js/11-recovery-budget-filter.js?v=p52',
  './js/12-date-sort-filters-reminders.js?v=p52','./js/13-loans-debts-reminders.js?v=p52','./js/14-cloud-sync-card-performance.js?v=p52',
  './js/15-card-performance-manual.js?v=p52','./js/16-card-performance-savings.js?v=p52','./js/17-debts-loans-recurring.js?v=p52',
  './js/18-wallets-cards-savings.js?v=p52','./js/19-card-cancel-sync.js?v=p52','./js/20-savings-debts-ui.js?v=p52',
  './js/21-privacy-search-settings.js?v=pr9','./js/22-toss-ui.js?v=p52','./js/23-recent-entry-edit.js?v=p52',
  './js/24-stats-detail-expand.js?v=sde1',
  './js/25-month-year-picker.js?v=mpy1',
  './js/26-recurring-view-jump.js?v=rj1','./js/27-five-tabs-travel-rollover-20270101.js?v=p31','./js/28-budget-row-details-20270101.js?v=p31',
  './js/29-travel-budget-tabs-category-bulk-20270101.js?v=p52',
  './css/19-quick-alert-52.css?v=p52','./js/30-quick-alert-parser-52.js?v=p52','./js/31-quick-alert-shortcut-52.js?v=p52',
  './favicon.ico',
  './favicon-32.png','./favicon.svg','./icon-180.png',
  './icon-192.svg','./icon-512.svg','./icon-heart.svg',
  './icons/gold-pig.svg?v=pig3','./icons/calendar-squirrel.svg?v=pig3',
];
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await Promise.all(APP_ASSETS.map(url=>cache.add(url).catch(()=>{})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin!==self.location.origin){event.respondWith(fetch(req));return}
  if(req.mode==='navigate'){
    event.respondWith(fetch(req,{cache:'no-store'}).then(response=>{
      // 52차(landmine): 404·500 같은 오류 응답을 index.html로 덮어 캐시하면
      // 오프라인일 때 고장난 화면이 계속 열립니다. 정상 응답(2xx)만 캐시합니다.
      if(response&&response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put('./index.html',copy));}
      return response;
    }).catch(()=>caches.match('./index.html')));
    return;
  }
  event.respondWith(caches.match(req).then(cached=>cached||fetch(req).then(response=>{
    if(response&&response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(req,copy))}
    return response;
  })));
});
