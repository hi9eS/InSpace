window.Explore=(()=>{
  'use strict';
  const el=id=>document.getElementById(id);
  const esc=escAttr;
  const ru=()=>currentLang==='ru';
  const tr=(en,rus)=>ru()?rus:en;
  const family=id=>vehList().find(v=>v.id===id)?.name||id;
  const date=l=>l.dateObj.toLocaleDateString(currentLang,{day:'numeric',month:'short',year:'numeric'});
  const registry=Operations.passports(launches);
  const stageName=p=>tr('Stage ','Ступень ')+p.slot[1]+' / '+p.serial;
  const stageUrl=p=>'#stages/'+p.id;
  const flightUrl=l=>'#flight/'+FlightLog.flightId(l)+'/details';
  const rowLink=(href,main,meta,tag='')=>`<a class="result-row" href="${esc(href)}">
    <span>${tag?'<small>'+esc(tag)+'</small>':''}${esc(main)}</span><span>${esc(meta)}</span><i aria-hidden="true">↗</i></a>`;
  const options=(items,first)=>[new Option(first,''),...items.map(([id,label])=>new Option(label,id))];
  const versionOptions=(rows,id)=>Operations.versions(rows).filter(r=>!id||id===r.nameId).map(r=>
    [FlightLog.versionKey(r),(id?'':family(r.nameId)+' / ')+r.versionId]);
  const familyOptions=rows=>[...new Set(rows.map(r=>r.nameId))].map(id=>[id,family(id)]);
  const all=()=>t('schedAll');
  const label=(title,id,type)=>`<label>${esc(title)}${type?'<input type="'+type+'" id="'+id+'">':'<select id="'+id+'"></select>'}</label>`;
  const versionKey=FlightLog.versionKey;
  function translate(){
    TRANSLATIONS.en.passports='Stage passports';
    TRANSLATIONS.ru.passports='Паспорта ступеней';
    el('find-any').ariaLabel=tr('Search InSpace','Поиск по InSpace');
    el('find-any').title=el('find-any').ariaLabel+'  /';
    el('install').textContent=tr('Install InSpace','Установить InSpace');
  }
  translate();
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.target.matches('input,textarea,select,[contenteditable]'))return;
    if(e.key==='/'){e.preventDefault();Routes.go('#search');el('global-search')?.focus();}
  });

  // All filters, including the status tab, travel in the fragment. No
  // draft data or local saved-view names are copied into public links.
  let filters={};
  const keys=['q','from','to','family','version','site','landing'];
  const control=k=>el(k==='q'?'sch-search':'f-'+k);
  const savedKey='inspace.views.v1';
  function savedViews(){
    try{
      const data=JSON.parse(localStorage.getItem(savedKey)||'[]');
      return Array.isArray(data)?data.filter(v=>typeof v?.name==='string'&&typeof v.hash==='string'&&/^#schedule(?:[/?]|$)/.test(v.hash)):[];
    }catch{return [];}
  }
  function scheduleHash(tab=currentSchedTab){
    const params=new URLSearchParams();
    for(const k of keys)if(filters[k])params.set(k,filters[k]);
    return '#schedule'+(tab==='all'?'':'/'+tab)+(params.size?'?'+params:'');
  }
  function filtered(rows){
    return rows.filter(r=>Operations.matches(r,filters)&&(!filters.q||Number.isFinite(Operations.score(filters.q,
      [r.rocket,r.vehicle,r.nameId,r.versionId,r.site,r.target,r.type,r.date,r.status,statusLabelPlain(effectiveStatus(r)),
        '#'+r.seq,...Operations.parts(r).map(p=>p.serial)].join(' ')))));
  }
  function schedule(params){
    const host=el('refine');
    const keepOpen=el('advanced')?.open;
    host.innerHTML=`<div class="ops-bar">
        <button id="toggle-filter" aria-controls="conditions">${tr('Filters','Фильтры')}</button>
        <button id="reset-filter">${tr('Reset','Сбросить')}</button>
        <span class="ops-count" aria-live="polite"></span>
        <button id="view-save">${tr('Save view','Сохранить выборку')}</button>
        <button id="view-copy">${tr('Copy link','Ссылка')}</button>
      </div>
      <details id="advanced"><summary hidden></summary><div id="conditions" class="ops-fields">
        ${label(tr('From','С даты'),'f-from','date')}${label(tr('Through','По дату'),'f-to','date')}
        ${label(tr('Family','Семейство'),'f-family')}${label(t('lblVersion'),'f-version')}
        ${label(t('lblSite'),'f-site')}${label(t('lblLanding'),'f-landing')}
      </div></details>
      <div id="save-form" hidden class="ops-bar"><input maxlength="60" id="view-title" placeholder="${tr('Name this view','Название выборки')}" aria-label="${tr('View name','Название выборки')}">
        <button id="view-confirm">${tr('Save','Сохранить')}</button></div>
      <div id="views"></div><div role="status" id="filter-note"></div>`;
    const note=text=>el('filter-note').textContent=text;
    const saved=()=>{
      el('views').replaceChildren(...savedViews().map(({name,hash},i)=>{
        const wrap=document.createElement('span'),a=document.createElement('a'),b=document.createElement('button');
        a.textContent=name;a.href=hash;b.textContent='×';b.ariaLabel=tr('Remove ','Удалить ')+name;
        b.onclick=()=>write(savedViews().filter((_,j)=>j!==i));
        wrap.append(a,b);return wrap;
      }));
    };
    function write(list){
      try{localStorage.setItem(savedKey,JSON.stringify(list));saved();return true;}
      catch{note(tr('Local storage unavailable','Хранилище браузера недоступно'));return false;}
    }
    saved();
    control('family').replaceChildren(...options(familyOptions(launches),all()));
    control('site').replaceChildren(...options([...new Set(launches.map(r=>r.site).filter(Boolean))].sort().map(v=>[v,v]),all()));
    control('landing').replaceChildren(...options([['true',t('landSuccess')],['false',t('landFail')],['null',tr('Not recorded','Без результата')]],all()));
    const versions=()=>control('version').replaceChildren(...options(versionOptions(launches,control('family').value),all()));
    function read(){
      const old=JSON.stringify(filters);
      filters=Object.fromEntries(keys.map(k=>[k,control(k).value.trim()]).filter(([,v])=>v));
      if(old!==JSON.stringify(filters))schedShown=0;
      const n=Object.keys(filters).filter(k=>k!=='q').length;
      el('toggle-filter').textContent=tr('Filters','Фильтры')+(n?' · '+n:'')+(el('advanced').open?' −':' +');
      el('toggle-filter').setAttribute('aria-expanded',el('advanced').open);
      host.querySelector('.ops-count').textContent=schedFiltered().length+' / '+launches.length;
      note(filters.from&&filters.to&&filters.from>filters.to?tr('Start date is after end date','Дата начала позже даты окончания'):'');
    }
    function refresh(){
      read();Routes.replaceQuery(scheduleHash());rebuildScheduleTabs();renderScheduleRows(true);
    }
    for(const k of keys){
      if(k==='version')versions();
      const input=control(k);
      input.value=(params.get(k)||'').slice(0,k==='q'?120:320);
      if(input.selectedIndex===-1)input.selectedIndex=0;
      input.oninput=()=>{if(k==='family')versions();refresh();};
    }
    el('advanced').open=keepOpen||keys.slice(1).some(k=>control(k).value);
    el('toggle-filter').onclick=()=>{el('advanced').open=!el('advanced').open;read();};
    el('reset-filter').onclick=()=>Routes.go('#schedule');
    el('view-save').onclick=()=>{const f=el('save-form');f.hidden=!f.hidden;if(!f.hidden)el('view-title').focus();};
    el('view-title').onkeydown=e=>{if(e.key==='Enter')el('view-confirm').click();};
    el('view-confirm').onclick=()=>{
      const name=el('view-title').value.trim();
      if(!name)return el('view-title').focus();
      const list=savedViews();
      if(list.some(x=>x.name===name))return note(tr('Name already used','Это имя уже занято'));
      if(write([...list,{name,hash:scheduleHash()}])){
        el('view-title').value='';el('save-form').hidden=true;note(tr('Saved on this device','Сохранено в этом браузере'));
      }
    };
    el('view-copy').onclick=async()=>{
      const url=new URL(location.href);url.searchParams.delete('preview');url.hash=scheduleHash();
      try{await navigator.clipboard.writeText(url.href);note(tr('Link copied','Ссылка скопирована'));}
      catch{const input=document.createElement('input');input.readOnly=true;input.value=url.href;
        el('filter-note').replaceChildren(input);input.select();}
    };
    read();
  }

  function searchPage(host,params){
    host.oninput=null;
    const title=tr('Search InSpace','Поиск по InSpace');
    host.innerHTML=`<h1 class="op-hero-title">${title}</h1>
      <input id="global-search" type="search" maxlength="120" autocomplete="off" aria-label="${title}"
      placeholder="${tr('Flight, vehicle, version or news','Полёт, аппарат, версия или новость')}">
      <div class="ops-bar" id="categories"></div><div id="hits" aria-live="polite"></div>`;
    const docs=[];
    const add=(category,name,info,href,text='')=>docs.push({category,name,info,href,text});
    launches.slice().sort((a,b)=>b.seq-a.seq).forEach(l=>
      add(t('navSchedule'),l.rocket,date(l)+' · '+statusLabelPlain(effectiveStatus(l)),flightUrl(l),
        [l.vehicle,l.versionId,l.site,l.target,l.desc,l.type,l.date,'#'+l.seq,...Operations.parts(l).map(p=>p.serial)].join(' ')));
    vehicles.forEach(v=>add(t('navVehicles'),v.name,v.class,'#vehicles/'+v.id));
    familyList().forEach(v=>versionsForFamily(v.id).forEach((spec,i)=>
      add(t('lblVersion'),v.name+' / '+spec.label,spec.mass||'—','#vehicles/versions/'+v.id+'/'+i)));
    allRockets.forEach(n=>add(t('navNews'),n.name,n.date,'#news/'+Routes.articleId(n),n.description+' '+n.detail.replace(/<[^>]*>/g,' ')));
    registry.forEach(p=>add(t('passports'),stageName(p),family(p.nameId),stageUrl(p)));
    const input=el('global-search');input.value=(params.get('q')||'').slice(0,120);
    const groups=['',...new Set(docs.map(d=>d.category))];
    let group=groups[Number(params.get('group'))]||'';
    function show(){
      const query=input.value.trim(),url=new URLSearchParams();
      if(query)url.set('q',query);if(group)url.set('group',groups.indexOf(group));
      Routes.replaceQuery('#search'+(url.size?'?'+url:''));
      const hits=docs.map(d=>({...d,rank:Math.min(Operations.score(query,d.name),
        5+Operations.score(query,[d.name,d.info,d.text].join(' ')))})).filter(d=>Number.isFinite(d.rank)).sort((a,b)=>a.rank-b.rank);
      el('categories').replaceChildren(...groups.map(key=>{
        const button=document.createElement('button');button.textContent=(key||all())+' · '+hits.filter(d=>!key||key===d.category).length;
        button.setAttribute('aria-pressed',String(key===group));button.onclick=()=>{group=key;show();};return button;
      }));
      el('hits').innerHTML=hits.filter(d=>!group||group===d.category).map(d=>rowLink(d.href,d.name,d.info,d.category)).join('')||
        '<p>'+tr('No matches','Совпадений нет')+'</p>';
    }
    input.oninput=show;input.onkeydown=e=>{if(e.key==='Enter')el('hits').querySelector('a')?.click();};
    show();return title;
  }

  function links(row){
    el('part-links').innerHTML=Operations.parts(row).map(p=>rowLink(stageUrl(p),stageName(p),
      p.inferred?tr('Grouped by vehicle','По номеру аппарата'):t('passports'))).join('');
  }
  function page(which,id,params){
    const host=el('explore');
    if(which==='search')return searchPage(host,params);
    const p=registry.find(part=>part.id===id);
    const title=p?stageName(p):t('passports');
    const heading='<h1 class="op-hero-title">'+esc(title)+'</h1>';
    const hint=tr('Flights without a stage serial are grouped by vehicle number. This does not confirm stage reuse.',
      'Полёты без серийного номера ступени сгруппированы по номеру аппарата. Такая группировка не подтверждает повторное использование ступени.');
    if(!p){
      host.innerHTML=heading+`<p>${hint}</p><div class="ops-fields">${label(tr('Family','Семейство'),'part-family')}
        ${label(tr('Stage','Ступень'),'part-slot')}${label(tr('Serial','Номер'),'part-query','search')}</div><div id="parts"></div>`;
      el('part-family').replaceChildren(...options(familyOptions(launches),all()));
      el('part-slot').replaceChildren(...options([['s1','01'],['s2','02']],all()));
      const render=()=>{
        const rows=registry.filter(x=>(!el('part-family').value||el('part-family').value===x.nameId)&&
          (!el('part-slot').value||el('part-slot').value===x.slot)&&Number.isFinite(Operations.score(el('part-query').value,x.serial)));
        el('parts').innerHTML=rows.map(x=>rowLink(stageUrl(x),family(x.nameId)+' / '+stageName(x),
          tr('Flights','Полёты')+' '+x.flights+' · '+t('lblLanding')+' '+x.landings+'/'+x.attempts,
          x.inferred?tr('Vehicle SN','SN аппарата'):tr('Stage serial','Номер ступени'))).join('')||
          '<p>'+tr('No matches','Совпадений нет')+'</p>';
      };
      host.oninput=render;render();
    }else{
      host.oninput=null;
      const stats=[
        [tr('Flights','Полёты'),p.flights],[tr('Reuses','Повторные полёты'),p.inferred?'—':Math.max(0,p.flights-1)],
        [t('lblLanding'),p.landings+' / '+p.attempts],[tr('Repairs logged','Записей о ремонте'),p.repairs],
        [tr('Flights left / limit','Остаток / ресурс'),p.limit?Math.max(0,p.limit-p.flights)+' / '+p.limit:'—']];
      host.innerHTML=`<a class="ops-label" href="#stages">${t('passports')} ↗</a>${heading}
        <p>${esc(family(p.nameId))} · ${p.inferred?hint:tr('Stage serial','Номер ступени')}</p>
        <div class="stats-line">${stats.map(([label,value])=>'<div><small>'+esc(label)+'</small><b>'+value+'</b></div>').join('')}</div>
        ${p.events.slice().reverse().map(({row,part})=>rowLink(flightUrl(row),row.rocket,
          date(row)+' · '+statusLabelPlain(row.status)+(part.landed==null?'':' · '+t(part.landed?'landSuccess':'landFail')),
          part.repair?tr('Repair — ','Ремонт — ')+part.repair:'')).join('')}`;
    }
    return title;
  }

  function forecast(rows,scope=''){
    const {mission,landing}=Operations.reliability(rows);
    function metric(label,result){
      if(!result)return '<div><small>'+label+'</small><p>'+tr('No recorded outcomes','Нет результатов')+'</p></div>';
      const percent=x=>(100*x).toLocaleString(currentLang,{maximumFractionDigits:1})+'%';
      const {p,low,high,s,n}=result;
      return `<div><small>${label} · ${s}/${n}</small><b>${percent(p)}</b>
        <div class="interval"><i style="left:${100*low}%;width:${100*(high-low)}%"></i><em style="left:${100*p}%"></em></div>
        <span>95% · ${percent(low)} – ${percent(high)}</span></div>`;
    }
    return `<div class="ops model">${scope?'<h3>'+tr('Reliability','Надёжность')+' · '+esc(scope)+'</h3>':''}
      <div class="stats-line">${metric(tr('Mission success','Успех миссии'),mission)}${metric(tr('Stage 1 landing','Посадка первой ступени'),landing)}</div>
      <details><summary>${tr('How this estimate works','Как рассчитан прогноз')}</summary>
        <p>${tr('Historical estimate for the next similar flight. Successes / completed attempts, with a separate sample for known landings. Beta(1,1) prior, posterior mean (s + 1) / (n + 2) and central 95% credible interval. Small samples carry high uncertainty.',
          'Оценка для следующего похожего полёта. Указаны успехи / завершённые попытки. Для посадок учитываются только известные результаты. Начальное распределение Beta(1,1), оценка (успехи + 1) / (попытки + 2). Полоса показывает центральный 95%-й байесовский интервал. Малая выборка даёт высокую неопределённость.')}</p>
      </details></div>`;
  }
  let analyticsFamily='',analyticsVersion='';
  function analytics(rows){
    const host=el('reliability');
    host.innerHTML=`<div class="ops-bar"><h3>${tr('Reliability forecast','Прогноз надёжности')}</h3>
      ${label(tr('Family','Семейство'),'estimate-family')}${label(t('lblVersion'),'estimate-version')}</div><div id="estimate"></div>`;
    const f=el('estimate-family'),v=el('estimate-version');
    f.replaceChildren(...options(familyOptions(launches),all()));f.value=analyticsFamily;
    function calculate(){
      analyticsVersion=v.value;
      el('estimate').innerHTML=forecast(rows.filter(r=>(!f.value||r.nameId===f.value)&&(!v.value||versionKey(r)===v.value)));
    }
    function choose(){
      analyticsFamily=f.value;
      v.replaceChildren(...options(versionOptions(launches,f.value),all()));
      v.value=analyticsVersion;if(v.selectedIndex<0)v.selectedIndex=0;
      calculate();
    }
    f.onchange=choose;v.onchange=calculate;choose();
  }
  return {translate,page,links,forecast,analytics,scheduleHash,schedule,filtered};
})();
