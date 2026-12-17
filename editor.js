(() => {
  'use strict';
  const byId=id=>document.getElementById(id);
  const form=byId('flight');
  const field=k=>form.elements.namedItem(k);
  const api=FlightLog;
  const statusLabels=['Запланирован','Прожиг','В эфире','Успешный','Авария (RUD)','Отложен (SCRUB)','Отменён'];
  const phaseLabels=['Макс. напор','Отключение двигателей','Разделение','Возврат','Вход в атмосферу','Посадка'];
  const specLabels=['Обозначение версии','Высота','Масса','Delta-V','TWR','Первый полёт'];
  const stageLabels=['Двигатели','Тяга','Время работы','Топливо','Возврат','Повторное использование'];
  const base=JSON.stringify(flightRecords);
  const dirtyMessage='В форме есть несохранённые изменения. Перейти без сохранения?';
  let rows=api.validate(flightRecords).slice(), index=-1, dirty=false, snapshot=null, conflict=false;
  const history=[];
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
  api.statuses.forEach((key,i)=>field('status').add(new Option(statusLabels[i],key)));

  try{
    snapshot=localStorage.getItem(api.storageKey);
    if(snapshot){
      const draft=JSON.parse(snapshot);
      if(JSON.stringify(draft.rows)===base){
        message('Последняя сохранённая версия совпадает с сайтом.',false,'notice');
      }else if(draft.base!==base){
        conflict=true;
        message('Файл сайта изменился. Предыдущий черновик можно скачать отдельно. Журнал открыт из новой версии сайта.',true,'notice');
        const b=document.createElement('button');
        b.textContent='Скачать предыдущий черновик';
        b.onclick=()=>download(api.serialize(draft.rows));
        byId('notice').append(' ',b);
      }else{
        rows=api.validate(draft.rows);
        message('Открыт локальный черновик. Для публикации обновите flights.js в GitHub.',false,'notice');
      }
    }
  }catch{
    message('Не удалось открыть хранилище браузера. Исходный журнал доступен для скачивания.',true,'notice');
  }

  function render(){
    byId('count').textContent=rows.length;
    byId('undo').disabled=!history.length;
    for(const [id,key,values] of [['sites','site',[]],['families','nameId',['sunorbit','sunpower','planetsrockets']]]){
      const items=new Set(values.concat(rows.map(l=>l[key]).filter(Boolean)));
      byId(id).replaceChildren(...Array.from(items,v=>new Option(v,v)));
    }
    const query=byId('filter').value.toLowerCase().trim();
    const list=byId('rows');
    list.replaceChildren();
    rows.map((row,i)=>({row,i})).sort((a,b)=>b.row.date.localeCompare(a.row.date)).forEach(({row,i})=>{
      const status=statusLabels[api.statuses.indexOf(row.status)];
      if(![row.rocket,row.vehicle,row.date,status,row.site,row.nameId].join(' ').toLowerCase().includes(query))return;
      const button=document.createElement('button');
      button.setAttribute('aria-current',String(i===index));
      button.textContent=row.rocket;
      const info=document.createElement('small');
      info.textContent=row.date+' · '+status;
      button.append(info);
      button.onclick=()=>select(i);
      list.append(button);
    });
    if(!list.children.length)list.textContent='Нет совпадений';
  }

  function select(i,copy=false,focus=true){
    if(dirty&&!confirm(dirtyMessage))return;
    form.reset();
    const record=structuredClone(rows[i]||{nameId:'sunorbit',status:'Planned',durationMin:3,showWatchMin:30});
    if(copy){
      Object.assign(record,{date:'',status:'Planned',watchUrl:'',attempt:'',landing:null,phases:{},desc:''});
    }
    index=copy?-1:i;
    for(const [key,value] of Object.entries(record)){
      if(field(key))field(key).value=key==='date'?value.replace(' ','T'):(value??'');
    }
    const vs=record.versionSpecs;
    if(vs){
      for(const k of api.fields)field('spec.'+k).value=vs[k];
      for(const s of ['s1','s2'])for(const k of api.stage)field(s+'.'+k).value=vs[s][k];
      field('current').checked=!!vs.current;
    }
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
    if(anySpec||field('current').checked){
      if(!val('spec.label'))throw Error('label');
      const spec={label:val('spec.label')};
      if(field('current').checked)spec.current=true;
      for(const key of api.fields.slice(1))spec[key]=val('spec.'+key)||'—';
      for(const s of ['s1','s2'])spec[s]=Object.fromEntries(api.stage.map(k=>[k,val(s+'.'+k)||'—']));
      row.versionSpecs=spec;
    }
    return row;
  }

  function persist(next){
    const data=JSON.stringify({base,rows:api.validate(next)});
    if(localStorage.getItem(api.storageKey)!==snapshot)throw Error('conflict');
    if(conflict){
      localStorage.setItem(api.storageKey+'.backup.'+Date.now(),snapshot);
      conflict=false;
    }
    localStorage.setItem(api.storageKey,data);
    snapshot=data;
    rows=next;
    dirty=false;
    message('Локальный черновик · Для публикации обновите flights.js в GitHub.',false,'notice');
  }
  function failure(e){
    const code=e.message;
    const target=field(code)||field('phase.'+code)||field('spec.'+code);
    const errors={duplicate:'Такой полёт на это время уже есть. Проверьте название и дату.',
      watchUrl:'Укажите HTTPS-ссылку на видео или вставьте код плеера YouTube.',
      nameId:'Укажите код семейства строчными латинскими буквами без пробелов.',
      conflict:'Журнал изменён в другой вкладке. Сохраните введённый текст и перезагрузите страницу.',
      label:'Укажите обозначение версии для характеристик ракеты.',
      date:'Укажите действительную дату и время старта.',
      rocket:'Укажите название без угловых скобок.'};
    const detail=api.phases.includes(code)?'Проверьте время этапа. Пример — 1:35.':target?'Проверьте поле «'+target.parentElement.textContent.trim()+'». Угловые скобки недопустимы.':'Не удалось сохранить. Проверьте доступность хранилища браузера и введённые данные.';
    message(errors[code]||detail,true);
    if(target) {
      const group=target.closest('details');if(group)group.open=true;
      target.focus();
    }
  }
  function save(){
    if(!form.reportValidity())return false;
    try{
      const next=rows.slice(),previous=rows;
      const position=index<0?rows.length:index;
      next[position]=collect();
      persist(next);
      history.push(previous);
      if(history.length>30)history.shift();
      byId('filter').value='';
      select(position,false,false);
      message('Сохранено в этом браузере. Запись доступна в предпросмотре.');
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
  byId('undo').onclick=()=>{
    if(!history.length||(dirty&&!confirm(dirtyMessage)))return;
    try{
      persist(history.at(-1));history.pop();select(-1,false,false);
      message('Последнее изменение отменено.');
    }catch(e){failure(e);}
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
