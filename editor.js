(() => {
  'use strict';
  const byId=id=>document.getElementById(id);
  const form=byId('flight');
  const field=k=>form.elements.namedItem(k);
  const api=FlightLog;
  const statusLabels=['Запланирован','Прожиг','В эфире','Успешный','Авария (RUD)','Отложен (SCRUB)','Отменён'];
  const phaseLabels=['Макс. напор','Отключение двигателей','Разделение','Возврат','Вход в атмосферу','Посадка'];
  const specLabels=['Обозначение аппарата','Высота','Масса','Delta-V','TWR','Первый полёт'];
  const stageLabels=['Двигатели','Тяга','Время работы','Топливо','Возврат','Повторное использование'];
  const base=JSON.stringify(flightRecords);
  const dirtyMessage='В форме есть несохранённые изменения. Перейти без сохранения?';
  let rows=api.unpack(flightRecords), index=-1, dirty=false, snapshot=null, conflict=false;
  const history=[],redo=[],picked=new Set();
  let revisions={},visible=[];
  function message(text,error=false,where='result'){
    const el=byId(where);
    el.textContent=text;
    el.classList.toggle('error',error);
  }
  function inputs(host,keys,labels,prefix){
    keys.forEach((key,i)=>{
      const label=document.createElement('label');
      label.textContent=labels[i];
      const input=document.createElement('input');
      input.name=prefix+key;
      input.maxLength=90;
      if(prefix==='phase.')input.placeholder='М:СС';
      label.append(input);host.append(label);
    });
  }
  inputs(byId('phases'),api.phases,phaseLabels,'phase.');
  for(const key of ['spec','s1','s2']){
    const box=document.createElement('div');
    box.className='fields';
    if(key==='spec') inputs(box,api.fields,specLabels,'spec.');
    else{
      const h=document.createElement('h3');
      h.textContent='Ступень '+key[1];
      byId('specs').append(h);
      inputs(box,api.stage,stageLabels,key+'.');
    }
    byId('specs').append(box);
  }
  api.statuses.forEach((key,i)=>{
    field('status').add(new Option(statusLabels[i],key));
    byId('batch-status').add(new Option(statusLabels[i],key));
  });
  for(const s of ['s1','s2']){
    const box=document.createElement('div');
    box.className='fields';
    const title=document.createElement('h3');
    title.textContent='Ступень '+s[1];
    inputs(box,['serial','limit','repair'],['Серийный номер','Ресурс, полётов','Ремонт после полёта'],s+'.');
    const [serial,limit,repair]=box.querySelectorAll('input');
    serial.maxLength=64;
    limit.type='number';limit.min=1;
    repair.maxLength=240;repair.parentElement.className='wide';
    const list=document.createElement('datalist');
    list.id=s+'-numbers';serial.setAttribute('list',list.id);
    byId('hardware').append(title,box,list);
  }

  try{
    snapshot=localStorage.getItem(api.storageKey);
    if(snapshot){
      const draft=JSON.parse(snapshot);
      const saved=api.linked(draft.rows);
      if(JSON.stringify(api.pack(saved))===JSON.stringify(api.pack(rows))){
        revisions=draft.revisions||{};
        message('Последняя сохранённая версия совпадает с сайтом.',false,'notice');
      }else if(!api.sameBase(draft.base,flightRecords)){
        conflict=true;
        message('Файл сайта изменился. Предыдущий черновик можно скачать отдельно. Журнал открыт из новой версии сайта.',true,'notice');
        const b=document.createElement('button');
        b.textContent='Скачать предыдущий черновик';
        b.onclick=()=>download(api.serialize(draft.rows));
        byId('notice').append(' ',b);
      }else{
        rows=saved;revisions=draft.revisions||{};
        message('Открыт локальный черновик. Для публикации обновите flights.js в GitHub.',false,'notice');
      }
    }
  }catch{
    conflict=!!snapshot;
    message('Не удалось открыть хранилище браузера. Исходный журнал доступен для скачивания.',true,'notice');
  }

  function versionOptions(control,all=false){
    const family=field('nameId').value;
    const options=Operations.versions(rows).filter(r=>all||r.nameId===family).map(r=>
      new Option([all?r.nameId:'',r.versionId,r.versionSpecs.mass].filter(Boolean).join(' / '),api.versionKey(r)));
    control.replaceChildren(new Option(all?'Не менять':'Новая / отдельная',''),...options);
  }
  function versionInfo(){
    const key=byId('version').value;
    const count=rows.filter(r=>api.versionKey(r)===key).length;
    byId('linked').textContent=key?'Связано полётов — '+count+'. Для независимого варианта выберите «Новая / отдельная».':'Новый код создаст отдельный набор характеристик.';
    field('versionId').readOnly=!!key;
  }
  function loadSpec(spec){
    for(const k of api.fields)field('spec.'+k).value=spec?.[k]||'';
    for(const s of ['s1','s2'])for(const k of api.stage)field(s+'.'+k).value=spec?.[s][k]||'';
    field('current').checked=!!spec?.current;
  }
  byId('version').onchange=()=>{
    const source=rows.find(r=>api.versionKey(r)===byId('version').value);
    field('versionId').value=source?.versionId||'';
    if(source){
      const first=field('spec.firstFlight').value;
      const current=field('current').checked;
      loadSpec({...source.versionSpecs,label:source.versionId,firstFlight:first,current});
    }
    versionInfo();
  };
  field('nameId').oninput=()=>{versionOptions(byId('version'));versionInfo();};
  function showChecks(){
    const warnings=Operations.audit(rows);
    byId('audit-count').textContent='Проверка журнала · '+(warnings.length?'замечаний — '+warnings.length:'ошибок нет');
    byId('issues').replaceChildren(...warnings.map(w=>{
      const b=document.createElement('button');
      b.textContent=rows[w.i].rocket+' · '+rows[w.i].date+' — '+w.text;
      b.onclick=()=>select(w.i);return b;
    }));
  }
  function showRevisions(){
    const items=revisions[index]||[];
    byId('history').hidden=index<0;
    const names={rocket:'название',vehicle:'аппарат',date:'дата',nameId:'семейство',status:'статус',site:'площадка',
      landing:'посадка',phases:'этапы',hardware:'ступени',versionSpecs:'характеристики',versionId:'версия',desc:'описание',
      durationMin:'длительность',watchUrl:'запись',showWatchMin:'время трансляции',target:'цель',attempt:'попытка',type:'тип'};
    byId('revisions').replaceChildren(...items.map(({savedAt,row,nextReason},i)=>{
      const b=document.createElement('button');b.type='button';
      const next=items[i+1]?.row||rows[index];
      const changed=Object.keys(names).filter(k=>JSON.stringify(row[k])!==JSON.stringify(next[k])).map(k=>names[k]);
      b.textContent='До '+new Date(savedAt).toLocaleString('ru-RU')+' · '+nextReason+' · '+changed.join(', ')+' → Восстановить';
      const detail=document.createElement('small');
      detail.textContent=[row.rocket,row.date,row.site,statusLabels[api.statuses.indexOf(row.status)],row.versionId].filter(Boolean).join(' · ');
      b.append(detail);
      b.onclick=()=>{
        if(dirty&&!confirm(dirtyMessage))return;
        try{
          commit(Operations.restore(rows,index,row),'Восстановление');
          select(index,false,false);
          message('Версия восстановлена. Другие полёты не изменены.');
        }catch(e){failure(e);}
      };
      return b;
    }).reverse());
    if(!items.length)byId('revisions').textContent='Предыдущих версий пока нет.';
  }
  function selection(){
    byId('selected').textContent=picked.size;
    byId('apply-batch').disabled=!picked.size;
    const box=byId('select-visible'),n=visible.filter(i=>picked.has(i)).length;
    box.checked=!!n&&n===visible.length;box.indeterminate=!!n&&n<visible.length;
    box.disabled=!visible.length;
  }
  function render(){
    byId('count').textContent=rows.length;
    byId('undo').disabled=!history.length;
    byId('redo').disabled=!redo.length;
    for(const [id,key,values] of [['sites','site',[]],['families','nameId',['sunorbit','sunpower','planetsrockets']]]){
      const items=new Set(values.concat(rows.map(l=>l[key]).filter(Boolean)));
      byId(id).replaceChildren(...Array.from(items,v=>new Option(v,v)));
    }
    const query=byId('filter').value.toLowerCase().trim();
    const list=byId('rows');
    list.replaceChildren();visible=[];
    rows.map((row,i)=>({row,i})).sort((a,b)=>b.row.date.localeCompare(a.row.date)).forEach(({row,i})=>{
      const status=statusLabels[api.statuses.indexOf(row.status)];
      if(![row.rocket,row.vehicle,row.date,status,row.site,row.nameId,row.versionId,...Operations.parts(row).map(p=>p.serial)].join(' ').toLowerCase().includes(query))return;
      visible.push(i);
      const wrap=document.createElement('div'),check=document.createElement('input');
      check.type='checkbox';check.checked=picked.has(i);
      check.ariaLabel='Выбрать '+row.rocket+' '+row.date;
      check.onchange=()=>{
        if(check.checked)picked.add(i);else picked.delete(i);
        byId('batch').open=true;selection();
      };
      const button=document.createElement('button');
      button.setAttribute('aria-current',String(i===index));
      button.textContent=row.rocket;
      const info=document.createElement('small');
      info.textContent=row.date+' · '+status;
      button.append(info);
      button.onclick=()=>select(i);
      wrap.append(check,button);list.append(wrap);
    });
    if(!list.children.length)list.textContent='Нет совпадений';
    selection();
  }

  function select(i,copy=false,focus=true){
    if(dirty&&!confirm(dirtyMessage))return;
    form.reset();
    const record=structuredClone(rows[i]||{nameId:'sunorbit',status:'Planned',durationMin:3,showWatchMin:30});
    if(copy){
      Object.assign(record,{date:'',status:'Planned',watchUrl:'',attempt:'',landing:null,phases:{},desc:''});
      delete record.hardware;
    }
    index=copy?-1:i;
    for(const [key,value] of Object.entries(record)){
      if(field(key))field(key).value=key==='date'?value.replace(' ','T'):(value??'');
    }
    loadSpec(record.versionSpecs);
    versionOptions(byId('version'));
    byId('version').value=record.versionId?api.versionKey(record):'';
    versionInfo();
    for(const s of ['s1','s2']){
      const serials=new Set(rows.map(r=>r.hardware?.[s]?.serial).filter(Boolean));
      byId(s+'-numbers').replaceChildren(...Array.from(serials,v=>new Option(v,v)));
      for(const [k,v] of Object.entries(record.hardware?.[s]||{}))field(s+'.'+k).value=v;
    }
    showRevisions();showChecks();
    for(const [k,v] of Object.entries(record.phases||{}))field('phase.'+k).value=v===true?'S':v;
    byId('duplicate').hidden=index<0;
    byId('heading').textContent=copy?'Копия полёта':index<0?'Новый полёт':'Изменить полёт';
    byId('save').textContent=index<0?'Добавить в журнал':'Сохранить изменения';
    dirty=copy;
    message('');
    render();
    if(focus){
      form.scrollIntoView({block:'start'});
      field('rocket').focus({preventScroll:true});
    }
  }

  function collect(){
    const val=k=>field(k).value.trim();
    const row={rocket:val('rocket'),vehicle:val('vehicle')||val('rocket'),nameId:val('nameId'),
      date:val('date').replace('T',' '),status:val('status'),durationMin:+val('durationMin'),
      site:val('site'),target:val('target'),type:val('type'),desc:val('desc'),watchUrl:api.link(val('watchUrl')),
      showWatchMin:+val('showWatchMin'),landing:val('landing')===''?null:val('landing')==='true',attempt:val('attempt')};
    for(const k of api.phases){
      const v=val('phase.'+k).toUpperCase();
      if(v)(row.phases??={})[k]=v==='S'?true:/^\d+(\.\d+)?$/.test(v)?Number(v):v;
    }
    const anySpec=[...byId('specs').querySelectorAll('input')].some(e=>e.value.trim());
    if(anySpec||field('current').checked||val('versionId')){
      row.versionId=val('versionId')||val('spec.label');
      if(!row.versionId)throw Error('label');
      if(!byId('version').value&&rows.some(r=>api.versionKey(r)===api.versionKey(row)))throw Error('versionConflict');
      const spec={label:val('spec.label')||row.versionId};
      if(field('current').checked)spec.current=true;
      for(const key of api.fields.slice(1))spec[key]=val('spec.'+key)||'—';
      for(const s of ['s1','s2'])spec[s]=Object.fromEntries(api.stage.map(k=>[k,val(s+'.'+k)||'—']));
      row.versionSpecs=spec;
    }
    for(const s of ['s1','s2']){
      const serial=val(s+'.serial'),repair=val(s+'.repair'),limit=val(s+'.limit');
      const landed=s==='s2'?val('s2.landed'):'';
      if(!serial&&!repair&&!limit&&!landed)continue;
      if(!serial)throw Error('serial');
      const part=(row.hardware??={})[s]={serial};
      if(repair)part.repair=repair;
      if(limit)part.limit=+limit;
      if(landed)part.landed=landed==='true';
    }
    return row;
  }

  function persist(next,reason){
    api.linked(next);
    const issues=Operations.audit(next);
    const invalid=issues.find(w=>w.error);
    if(invalid)throw Error('!'+next[invalid.i].rocket+' — '+invalid.text);
    const timeline={...revisions};
    const time=Date.now();
    for(const {i,before,after} of Operations.changes(rows,next)){
      if(!after||!before){delete timeline[i];continue;}
      timeline[i]=[...(timeline[i]||[]),{row:before,savedAt:time,nextReason:reason}];
    }
    const data=JSON.stringify({base,rows:next,revisions:timeline});
    if(localStorage.getItem(api.storageKey)!==snapshot)throw Error('conflict');
    if(conflict){
      localStorage.setItem(api.storageKey+'.backup.'+Date.now(),snapshot);
      conflict=false;
    }
    localStorage.setItem(api.storageKey,data);
    snapshot=data;
    revisions=timeline;rows=next;
    for(const i of picked)if(!rows[i])picked.delete(i);
    const selectedVersion=byId('batch-version').value;
    versionOptions(byId('batch-version'),true);
    byId('batch-version').value=selectedVersion;
    dirty=false;
    message('Локальный черновик · Для публикации обновите flights.js в GitHub.',false,'notice');
  }
  function commit(next,reason){
    if(!Operations.changes(rows,next).length){dirty=false;return;}
    const previous=rows;
    persist(next,reason);
    history.push(previous);redo.length=0;
    if(history.length>30)history.shift();
  }
  function failure(e){
    const code=e.message;
    const target=field(code)||field('phase.'+code)||field('spec.'+code);
    const errors={duplicate:'Такой полёт на это время уже есть. Проверьте название и дату.',
      watchUrl:'Укажите HTTPS-ссылку на видео или вставьте код плеера YouTube.',
      nameId:'Укажите код семейства строчными латинскими буквами без пробелов.',
      conflict:'Журнал изменён в другой вкладке. Сохраните введённый текст и перезагрузите страницу.',
      versionConflict:'Код модификации уже занят. Выберите готовую версию в списке или введите новый код.',
      versionId:'Выберите модификацию того же семейства.',
      serial:'Для учёта ресурса, ремонта и посадки укажите номер ступени.',
      label:'Укажите обозначение версии для характеристик ракеты.',
      date:'Укажите действительную дату и время старта.',
      rocket:'Укажите название без угловых скобок.'};
    const detail=api.phases.includes(code)?'Проверьте время этапа. Пример — 1:35.':target?'Проверьте поле «'+target.parentElement.textContent.trim()+'». Угловые скобки недопустимы.':'Не удалось сохранить. Проверьте доступность хранилища браузера и введённые данные.';
    const quota=e.name==='QuotaExceededError';
    message(quota?'В браузере нет места для новой версии. Сохранённый журнал остался без изменений.':
      code.startsWith('!')?code.slice(1):errors[code]||detail,true);
    if(target) {
      const group=target.closest('details');if(group)group.open=true;
      target.focus();
    }
  }
  function save(){
    if(!form.reportValidity())return false;
    try{
      const position=index<0?rows.length:index;
      const next=Operations.update(rows,position,collect());
      const others=Operations.changes(rows,next).filter(c=>c.i!==position);
      if(others.length&&!confirm('Общие характеристики изменятся ещё у '+others.length+' полётов. Сохранить?'))return false;
      commit(next,'Правка');
      byId('filter').value='';
      select(position,false,false);
      const warning=Operations.audit(rows).find(w=>w.i===position);
      message('Сохранено в этом браузере. '+(warning?warning.text:'Запись доступна в предпросмотре.'));
      return true;
    }catch(e){failure(e);return false;}
  }
  function download(source){
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([source],{type:'text/javascript;charset=utf-8'}));
    a.download='flights.js';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  }
  form.addEventListener('input',()=>{dirty=true;message('Есть несохранённые изменения.');});
  form.onsubmit=e=>{e.preventDefault();save();};
  byId('filter').oninput=render;
  byId('new').onclick=()=>select(-1);
  byId('duplicate').onclick=()=>select(index,true);
  function step(from,to,reason){
    if(!from.length||(dirty&&!confirm(dirtyMessage)))return;
    try{
      const previous=rows;
      persist(from.at(-1),reason);to.push(previous);from.pop();
      select(rows[index]?index:-1,false,false);
      message(reason+' · сохранено локально.');
    }catch(e){failure(e);}
  }
  byId('undo').onclick=()=>step(history,redo,'Отмена');
  byId('redo').onclick=()=>step(redo,history,'Повтор');
  versionOptions(byId('batch-version'),true);
  byId('select-visible').onchange=e=>{
    for(const i of visible)if(e.target.checked)picked.add(i);else picked.delete(i);
    byId('batch').open=true;render();
  };
  byId('clear-batch').onclick=()=>{picked.clear();render();};
  byId('apply-batch').onclick=()=>{
    if(dirty)return message('Сначала сохраните открытую форму.',true,'batch-message');
    const input=key=>byId('batch-'+key).value.trim();
    if(!byId('batch-shift').reportValidity()||!byId('batch-duration').reportValidity())return;
    try{
      const source=rows.find(r=>api.versionKey(r)===input('version'));
      const next=rows.map((row,i)=>{
        if(!picked.has(i))return row;
        const r=source?Operations.setVersion(row,source):{...row};
        if(input('site'))r.site=input('site');
        if(input('status'))r.status=input('status');
        if(input('landing'))r.landing=JSON.parse(input('landing'));
        if(input('duration'))r.durationMin=+input('duration');
        if(input('shift'))r.date=new Date(+api.withDates(r).dateObj+(300+Number(input('shift')))*60000).toISOString().slice(0,16).replace('T',' ');
        return r;
      });
      const count=Operations.changes(rows,next).length;
      if(!count)return message('Нет изменений.',false,'batch-message');
      commit(next,'Групповая правка');
      for(const item of byId('batch').querySelectorAll('input,select'))item.value='';
      picked.clear();select(index,false,false);
      message('Обновлено полётов — '+count+'. Доступна отмена всей операции.',false,'batch-message');
    }catch(e){failure(e);message(byId('result').textContent,true,'batch-message');}
  };
  byId('preview').onclick=()=>{
    if(dirty&&!save())return;
    const draft=snapshot&&!conflict?'?preview=1':'';
    const slug=index<0?'':api.flightId(rows[index]);
    window.open('index.html'+draft+(slug?'#flight/'+slug+'/details':'#schedule'),'_blank','noopener');
  };
  byId('download').onclick=()=>{if(!dirty||save())download(api.serialize(rows));};
  byId('copy').onclick=async()=>{
    if(dirty&&!save())return;
    try{await navigator.clipboard.writeText(api.serialize(rows));message('Весь журнал скопирован. Откройте flights.js в GitHub.',false,'export-message');}
    catch{message('Буфер обмена недоступен. Скачайте flights.js.',true,'export-message');}
  };
  window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true;}});
  select(-1,false,false);
})();
