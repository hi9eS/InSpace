(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const words = {
    en:['Latest flight','Previous flight','Watch replay','Mission details','Flight log','Flight editor','Starfield','Next launch'],
    ru:['Последний полёт','Прошлый полёт','Смотреть запись','О миссии','Журнал полётов','Редактор полётов','Звёздный фон','Ближайший запуск'],
    es:['Último vuelo','Vuelo anterior','Ver repetición','Detalles de misión','Vuelos','Editar vuelos','Estrellas','Próximo lanzamiento'],
    de:['Letzter Flug','Früherer Flug','Video ansehen','Missionsdetails','Flugbuch','Flüge bearbeiten','Sternenhimmel','Nächster Start'],
    fr:['Dernier vol','Vol précédent','Revoir le vol','Détails du vol','Journal de vol','Éditer les vols','Ciel étoilé','Prochain lancement'],
    zh:['最近飞行','上次飞行','观看回放','任务详情','飞行日志','编辑飞行','星空','下次发射'],
    pt:['Último voo','Voo anterior','Ver replay','Detalhes da missão','Voos','Editar voos','Estrelas','Próximo lançamento'],
    hi:['नवीनतम उड़ान','पिछली उड़ान','फिर देखें','मिशन विवरण','उड़ान सूची','उड़ान संपादक','तारे','अगला प्रक्षेपण'],
    pl:['Ostatni lot','Poprzedni lot','Obejrzyj ponownie','Szczegóły misji','Dziennik lotów','Edytuj loty','Gwiazdy','Następny start'],
    ja:['最新の飛行','過去の飛行','リプレイ','ミッション詳細','飛行記録','飛行編集','星空','次の打ち上げ'],
    af:['Laaste vlug','Vorige vlug','Kyk weer','Sendingbesonderhede','Vluglog','Wysig vlugte','Sterre','Volgende lansering'],
    hu:['Legutóbbi repülés','Korábbi repülés','Visszajátszás','Küldetés adatai','Repülési napló','Szerkesztő','Csillagok','Következő indítás']
  };
  const keys=['latestFlight','pastFlight','replay','missionDetails','flightLog','flightEditor','skyEffects','upcomingLaunch'];
  for(const [lang,labels] of Object.entries(words)) keys.forEach((key,i)=>TRANSLATIONS[lang][key]=labels[i]);
  Object.assign(TRANSLATIONS.en,{launchScheduleSub:'Launches and tests · Local time',navSchedule:'Launches',watchRecord:'Watch on YouTube'});
  Object.assign(TRANSLATIONS.ru,{launchScheduleSub:'Запуски и испытания · Местное время',navSchedule:'Запуски',watchRecord:'Открыть на YouTube',statusSuccess:'Успех',schedSuccess:'Успешные',landSuccess:'Успешно',fsRecov:'Возвращена',fsLost:'Потеряна',attemptFirst:'Без переносов',statusPlanned:'Запланирован',schedStaticBurn:'Прожиг',statusStaticBurn:'Прожиг'});

  const menu=byId('site-menu');

  byId('sky-effects').checked=skyEnabled;
  byId('sky-effects').onchange=e=>{
    lsSet('inspace-sky',e.target.checked?'on':'off');
    location.reload();
  };
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape') document.querySelector('.lang-picker')?.classList.remove('open');
    if((e.key===' ' || e.key==='Enter') && e.target.matches('[role=button][tabindex="0"]')){
      e.preventDefault();e.target.click();
    }
  });
  const mast=byId('masthead');
  const pin=()=>mast.classList.toggle('pinned',scrollY>35);
  pin();
  addEventListener('scroll',pin,{passive:true});
  byId('scroll-content').onclick=()=>byId('hero').scrollIntoView();
  document.querySelector('.lang-btn').insertAdjacentHTML('afterbegin','<svg class="globe" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.5" ry="10"/><path d="M2 12h20"/></svg>');

  const pad=n=>String(n).padStart(2,'0');
  const dateLabel=l=>l.dateObj.toLocaleDateString(currentLang,{day:'numeric',month:'long',year:'numeric'});
  const recent=()=>launches.filter(l=>OUTCOME_LAUNCHED[l.status]).sort((a,b)=>b.dateObj-a.dateObj);
  const upcoming=()=>launches.filter(l=>isUpcomingStatus(l.status) && (l.endObj>Date.now() || effectiveStatus(l)==='LIVE'))
    .sort((a,b)=>Number(effectiveStatus(b)==='LIVE')-Number(effectiveStatus(a)==='LIVE') || a.dateObj-b.dateObj);

  let selection=0, slides=[], current, signature;

  function showSlide(index){
    selection=(index+slides.length)%slides.length;
    current=slides[selection];
    const live=effectiveStatus(current)==='LIVE';
    const planned=isUpcomingStatus(current.status);
    const parts=current.rocket.match(/^(.+?)\s+(SN\d+.*)$/i);
    byId('feature-name').textContent=parts?.[1]||current.rocket;
    byId('feature-serial').textContent=parts?.[2]||current.versionSpecs?.label||'';
    byId('feature-kind').textContent=live?t('missionInProgress'):planned?
      (current.status==='Static Burn'?statusLabelPlain(current.status):t('upcomingLaunch')):
      OUTCOME_LAUNCHED[current.status]?t(current===lastLaunched()?'latestFlight':'pastFlight'):statusLabelPlain(current.status);
    byId('feature-time').textContent=dateLabel(current)+(planned?' · '+current.dateObj.toLocaleTimeString(currentLang,{hour:'2-digit',minute:'2-digit'}):'');
    byId('feature-time').dateTime=current.dateObj.toISOString();
    byId('feature-site').textContent=current.site;
    byId('feature-watch').hidden=!FlightLog.watchable(current);
    byId('feature-watch').querySelector('span').textContent=planned?t('watchLive'):t('replay');
    byId('feature-details').classList.toggle('solid',byId('feature-watch').hidden);
    byId('slides').hidden=slides.length===1;
    byId('slide-number').textContent=pad(selection+1);
    byId('slide-total').textContent=pad(slides.length);
    document.querySelector('.progress div').style.transform='translateX('+(100*selection)+'%)';
    document.querySelector('.progress div').style.width=100/slides.length+'%';
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)byId('feature-copy').animate([{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{duration:480,easing:'ease-out'});
    updateTimer();
  }

  function updateTimer(){
    const timer=byId('feature-timer');
    const diff=Math.ceil((current.dateObj-Date.now())/1000);
    timer.hidden=!isUpcomingStatus(current.status)||diff<0||effectiveStatus(current)==='LIVE';
    if (!timer.hidden) timer.textContent='T− '+[Math.floor(diff/86400),Math.floor(diff/3600)%24,Math.floor(diff/60)%60,diff%60].map(pad).join(' : ');
  }

  function populate(){
    const log=[...upcoming(),...recent()];
    slides=(log.length?log:launches).slice(0,3);
    showSlide(selection);
    const cards=log.slice(0,5).map(l=>{
      const b=document.createElement('button');
      b.className='flight-card';
      const num=document.createElement('small');
      num.textContent='#'+pad(l.seq);
      const time=document.createElement('time');
      time.textContent=dateLabel(l);
      time.dateTime=l.dateObj.toISOString();
      const title=document.createElement('strong');
      title.textContent=l.rocket;
      const meta=document.createElement('span');
      meta.textContent=statusLabelPlain(effectiveStatus(l));
      meta.style.setProperty('--status',statusColor(effectiveStatus(l)));
      const arrow=document.createElement('i');
      arrow.textContent='↗';arrow.setAttribute('aria-hidden','true');
      b.append(num,time,title,meta,arrow);
      b.onclick=()=>openLaunchModal(launches.indexOf(l));
      return b;
    });
    byId('recent').replaceChildren(...cards);
    byId('scroll-content').ariaLabel=t('secStats');
    byId('slide-next').ariaLabel=currentLang==='ru'?'Следующий полёт':'Next flight';
    byId('slide-prev').ariaLabel=currentLang==='ru'?'Предыдущий полёт':'Previous flight';
    byId('hide-menu').ariaLabel=t('back');
    byId('show-menu').ariaLabel=currentLang==='ru'?'Меню':'Menu';
  }

  byId('feature-watch').onclick=()=>openLaunchModal(launches.indexOf(current));
  byId('feature-details').onclick=()=>openSpec(launches.indexOf(current));
  byId('slide-next').onclick=()=>showSlide(selection+1);
  byId('slide-prev').onclick=()=>showSlide(selection-1);
  byId('feature').addEventListener('keydown',e=>{
    if (e.key==='ArrowRight') showSlide(selection+1);
    if (e.key==='ArrowLeft') showSlide(selection-1);
  });
  let touch;
  byId('feature').addEventListener('touchstart',e=>{touch=e.touches[0];},{passive:true});
  byId('feature').addEventListener('touchend',e=>{
    if (!touch) return;
    const dx=e.changedTouches[0].clientX-touch.clientX, dy=e.changedTouches[0].clientY-touch.clientY;
    if (Math.abs(dx)>60 && Math.abs(dx)>2*Math.abs(dy)) showSlide(selection-Math.sign(dx));
    touch=null;
  },{passive:true});

  const pending=launches.filter(l=>isUpcomingStatus(l.status));
  function state(){
    return pending.map(l=>[effectiveStatus(l),l.endObj>Date.now(),FlightLog.watchable(l)].join(':')).join('|');
  }
  window.refreshFeature=populate;
  rebuildNav();
  applyLang();window.__missionTick();rebuildHeroQuick();
  populate();
  signature=state();
  if(pending.length) setInterval(()=>{
    const next=state();
    if(signature!==next){
      signature=next;selection=0;
      populate();rebuildScheduleTabs();refreshLiveUI();
    } else updateTimer();
  },1000);
  if(FlightLog.preview){
    const link=document.createElement('a');
    link.href='editor.html';link.className='preview-flag';
    link.textContent=document.documentElement.dataset.previewError?'Нет черновика · Открыть редактор':'Черновик · В редактор';
    document.body.append(link);
  }
})();

/* GitHub Pages routes are fragments, so every page can be bookmarked or refreshed. */
const Routes=(()=>{
  const el=id=>document.getElementById(id);
  const menu=el('site-menu');
  const rootTitle=document.title;
  const slug=text=>text.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const flightId=FlightLog.flightId;
  const articleId=n=>slug(n.name);
  const positions=new Map();
  let active='',rendering=false;
  const section=()=>document.querySelector('.overlay.active');
  function pageControls(page, sub, extra) {
    const route = page==='flight'?'schedule':page==='stages'?'vehicles':page;
    document.querySelectorAll('#header-nav .nav-btn').forEach((btn,i)=>{
      const selected=['vehicles','news','schedule','analytics'][i]===route;
      btn.classList.toggle('active',selected);
      if(selected)btn.setAttribute('aria-current','page');
      else btn.removeAttribute('aria-current');
    });
    const panel=section();
    if(panel){
      const inVehicles=page==='vehicles'&&vehicles.some(v=>v.id===sub);
      const inArticle=page==='news'&&sub;
      const back=panel.querySelector('.op-header .op-back');
      back.querySelector('span').textContent=inVehicles?t('navVehicles'):inArticle?t('navNews'):t('navHome');
      back.onclick=()=>go(inVehicles?'#vehicles':inArticle?'#news':'');
      if(page==='search'||page==='stages'){
        back.querySelector('span').textContent=t('back');
        back.onclick=()=>Routes.back(page==='stages'&&sub?'#stages':'');
      }
    }
    if(page!=='flight')return;
    const details=extra==='details';
    const container=el(details?'spec-panel':'modal');
    const current=launches.find(record=>flightId(record)===sub);
    if(!current)return;
    const bar=container.querySelector('.flight-navigation');
    const lineup=launches.slice().sort((a,b)=>a.seq-b.seq);
    const pos=lineup.indexOf(current);
    const heading=bar.querySelector('.counter');
    heading.dataset.number='#'+current.seq;
    heading.textContent='#'+String(current.seq).padStart(2,'0')+' / '+lineup.length;
    bar.querySelectorAll('[data-step]').forEach(button=>{
      const direction=Number(button.dataset.step);
      const flight=lineup[pos+direction];
      button.disabled=!flight;
      button.title=flight?flight.rocket:'';
      button.ariaLabel=currentLang==='ru'?(direction>0?'Следующий полёт':'Предыдущий полёт'):(direction>0?'Next flight':'Previous flight');
      button.onclick=()=>{if(flight)go('#flight/'+flightId(flight)+(details?'/details':''),true);};
    });
    const link=bar.querySelector('.to-launches');
    link.textContent=t('navSchedule');
    link.onclick=()=>go('#schedule');
    const family=vehicles.find(v=>v.id===current.nameId);
    const familyLink=container.querySelector('.family-link');
    familyLink.hidden=!family;
    if(family){
      familyLink.textContent=family.name+' ↗';
      familyLink.onclick=()=>go('#vehicles/'+family.id);
    }
  }
  function display(hash=location.hash){
    if (rendering) return;
    rendering=true;
    const prev=section();
    positions.set(active,window.scrollY);
    if(menu.open && hash!=='#menu') menu.close();
    if(el('modal-bd').classList.contains('active'))closeLaunchModal(null,true);
    if(el('spec-bd').classList.contains('active'))closeSpec(null,true);
    if(prev?.id==='ov-game') window.stopGame?.();
    prev?.classList.remove('visible','active');
    unlockScroll();
    active=hash;
    const [page,sub,extra,detail]=hash.slice(1).split('?')[0].split('/');
    const params=new URLSearchParams(hash.slice(hash.indexOf('?')<0?hash.length:hash.indexOf('?')+1));
    const name=page==='stages'?'explore':HASH_VIEW['#'+page];
    let title='';
    try {
      if(page==='menu'){
        menu.showModal();menu.scrollTop=0;title=t('quickAccess');
      }else if(page==='flight'){
        const i=launches.findIndex(l=>flightId(l)===sub);
        if(i<0) return go('#schedule',true);
        title=launches[i].rocket+' · '+(extra==='details'?t('missionDetails'):t('flightProfile'));
        if(extra==='details') openSpec(i);else openLaunchModal(i);
      }else if(name){
        if(name==='fleet') fleetView=['compare','versions'].includes(sub)?sub:'grid';
        if(name==='manifest'){
          const tab=SCHED_TABS.some(x=>x.id===sub)?sub:'all';
          if(tab!==currentSchedTab)schedShown=0;
          currentSchedTab=tab;
          Explore.schedule(params);
        }
        if(name==='analytics')analyticsRange=Object.hasOwn(RANGE_MS,sub)?sub:'all';
        openOverlay(name);
        title=t(({fleet:'ourVehicles',manifest:'launchSchedule',news:'latestNews',analytics:'analyticsTitle',game:'flyTitle'})[name]);
        if(name==='explore')title=Explore.page(page,sub,params);
        if(name==='fleet'&&sub){
          const v=vehicles.find(v=>v.id===sub);
          if(v){showVehicleDetail(sub);title=v.name;}
          if(sub==='versions'&&familyList().some(s=>s.id===extra)){
            setVersionsFamily(extra);
            if(detail&&/^\d+$/.test(detail)&&Number(detail)<versionsForFamily(extra).length){
              versionsPick=[Number(detail),null,null];renderVersionsView(el('fleet-grid-wrap'));
            }
          }
        }
        if(name==='news'&&sub){
          const i=allRockets.findIndex(n=>articleId(n)===sub);
          if(i>=0){showNewsDetail(i);title=allRockets[i].name;}
        }
        const target=section();
        target.tabIndex=-1;target.focus({preventScroll:true});
        if(page==='search')el('global-search')?.focus({preventScroll:true});
      }
      document.title=title?title+' · InSpace':rootTitle;
    }finally{
      const cover=!!section()||el('modal-bd').classList.contains('active')||el('spec-bd').classList.contains('active');
      document.body.classList.toggle('routed',cover);
      pageControls(page,sub,extra);
      window.scrollTo({top:positions.get(hash)||0,behavior:'instant'});
      rendering=false;
    }
  }
  function go(hash,replace=false){
    if(hash===active && location.hash===hash){window.scrollTo(0,0);return;}
    if(rendering){queueMicrotask(()=>go(hash,replace));return;}
    const same=replace||active==='#menu';
    const state=same?history.state:{parent:active};
    history[same?'replaceState':'pushState'](state,'',hash||location.pathname+location.search);
    display(hash);
  }
  function back(fallback=''){
    if(typeof history.state?.parent==='string') history.back();
    else go(fallback,true);
  }
  history.scrollRestoration='manual';
  menu.oncancel=e=>{e.preventDefault();back();};
  el('show-menu').onclick=()=>go('#menu');
  el('hide-menu').onclick=()=>back();
  window.addEventListener('hashchange',()=>display());
  function replaceQuery(hash){
    if(active!==hash){
      history.replaceState(history.state,'',hash);
      active=hash;
    }
  }
  return {go,back,display,replaceQuery,flightId,articleId,get rendering(){return rendering;}};
})();
Routes.display();
