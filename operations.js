/* Shared browser/Node domain logic. No DOM, network or persistent state. */
const Operations=(()=>{
  'use strict';
  const log=typeof module==='undefined'?FlightLog:require('./flight-log.js');
  const flew=l=>l.status==='Success'||l.status==='RUD';
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const versions=rows=>[...new Map(rows.filter(r=>r.versionId).map(r=>[log.versionKey(r),r])).values()];
  function setVersion(row,source) {
    if(source.nameId!==row.nameId||!source.versionId)throw Error('versionId');
    const old=row.versionSpecs;
    const label=row.versionId===source.versionId&&old?old.label:source.versionId;
    return {...row,versionId:source.versionId,versionSpecs:{
      label,firstFlight:old?.firstFlight||'—',...(old?.current?{current:true}:{}),...log.technical(source.versionSpecs)
    }};
  }
  function update(rows,index,row) {
    const next=rows.slice();
    next[index]=row;
    if(!row.versionId)return next;
    return next.map((r,i)=>i!==index&&log.versionKey(r)===log.versionKey(row)
      ?{...r,versionSpecs:{...r.versionSpecs,...log.technical(row.versionSpecs)}}:r);
  }
  function changes(before,after) {
    const result=[];
    for(let i=0;i<Math.max(before.length,after.length);i++){
      if(!same(before[i],after[i]))result.push({i,before:before[i]||null,after:after[i]||null});
    }
    return result;
  }
  function restore(rows,index,revision){
    const row=structuredClone(revision);
    // Restoring one flight must never rewind a whole shared revision.
    if(row.versionId){
      const peers=rows.filter((r,i)=>i!==index&&log.versionKey(r)===log.versionKey(row));
      if(peers.some(r=>!same(log.technical(r.versionSpecs),log.technical(row.versionSpecs)))){
        const ids=new Set(rows.filter(r=>r.nameId===row.nameId).map(r=>r.versionId));
        let n=1;
        do{row.versionId=revision.versionId.slice(0,75)+' · archive '+n++;}while(ids.has(row.versionId));
      }
    }
    const next=rows.slice();next[index]=row;return next;
  }
  function audit(rows,now=Date.now()){
    const messages=[];
    const occupied=new Map();
    rows.forEach((r,i)=>{
      const issue=(text,error=true)=>messages.push({i,text,error});
      const {dateObj,endObj}=log.withDates(r);
      if(flew(r)&&+dateObj>now)issue('Записан результат полёта с будущей датой.',false);
      if(['Planned','LIVE'].includes(r.status)&&+endObj<now)issue('Время полёта прошло. Проверьте статус.',false);
      const phase=r.phases||{};
      let last=0;
      for(const key of log.phases){
        const value=phase[key];
        if(value==null||value===true||['F','H'].includes(value))continue;
        const seconds=typeof value==='number'?value*60:value.split(':').reduce((n,x)=>60*n+Number(x),0);
        if(!Number.isFinite(seconds)||seconds<last)issue('Нарушена последовательность этапов ('+key+').');
        if(seconds>r.durationMin*60+1e-6)issue('Этап '+key+' позже окончания полёта.',false);
        last=seconds;
      }
      if(!flew(r)&&r.status!=='LIVE'&&(r.landing!=null||r.hardware?.s2?.landed!=null))
        issue('Результат посадки указан до полёта или при отмене.');
      if(r.status==='Success'&&['maxq','cutoff','sep'].some(k=>phase[k]==='F'))
        issue('Проверьте успешный результат при сбое этапа выведения.',false);
      if(['Cancelled','SCRUB'].includes(r.status)&&Object.values(phase).some(v=>v===true||v==='F'))
        issue('Этапы отмечены как выполненные или аварийные при отменённом старте.',false);
      if((r.landing===true&&phase.land==='F')||(r.landing===false&&phase.land===true))
        issue('Результат посадки противоречит этапу land.');
      if(r.attempt&&(!Number.isSafeInteger(+r.attempt)||+r.attempt<1))issue('Неверный номер попытки.');
      if(r.versionSpecs){
        const spec=r.versionSpecs;
        for(const [key,value] of Object.entries(log.technical(spec))){
          const values=typeof value==='string'?[[key,value]]:Object.entries(value).slice(0,4);
          for(const [k,v] of values){
            if(!v.trim()||v==='—')continue;
            const num=Number.parseFloat(v.replace('−','-').replace(/,(?=\d{3}\b)/g,'').replace(',','.'));
            if(!(num>0&&Number.isFinite(num))||(k==='engines'&&!Number.isInteger(num)))
              issue('Проверьте положительное значение '+key+(key===k?'':' / '+k)+'.');
          }
        }
      }
      if(!['Cancelled','SCRUB'].includes(r.status)){
        const key=JSON.stringify([r.date,r.site.trim().toLowerCase()]);
        if(r.site&&occupied.has(key))issue('Занятая площадка в это время — '+occupied.get(key)+'.',false);
        occupied.set(key,r.rocket);
      }
    });
    for(const entry of passports(rows)){
      if(!entry.limit||entry.flights<=entry.limit)continue;
      const event=entry.events.filter(e=>flew(e.row)).at(-1);
      messages.push({i:rows.indexOf(event.row),text:'Превышен ресурс ступени '+entry.serial+'.',error:false});
    }
    return messages;
  }

  function parts(row){
    const items=[];
    for(const slot of ['s1','s2']){
      const part=row.hardware?.[slot];
      // Old logs identify the vehicle, not individual physical stages.
      const serial=part?.serial||(slot==='s1'&&row.vehicle.match(/\bSN\d+\b/i)?.[0]);
      if(!serial)continue;
      const inferred=!part;
      const id=[row.nameId,slot,inferred?'vehicle':'stage',encodeURIComponent(serial.trim().toUpperCase())].join(':');
      items.push({...part,id,serial,slot,inferred,landed:slot==='s1'?row.landing:part.landed});
    }
    return items;
  }
  function passports(rows){
    const registry=new Map();
    for(const row of rows.slice().sort((a,b)=>a.date.localeCompare(b.date))){
      for(const part of parts(row)){
        if(!registry.has(part.id))registry.set(part.id,{...part,nameId:row.nameId,events:[],flights:0,landings:0,attempts:0,repairs:0});
        const entry=registry.get(part.id);
        entry.events.push({row,part});
        if(part.limit!=null)entry.limit=part.limit;
        if(!flew(row))continue;
        entry.flights++;
        if(part.landed!=null)entry.attempts++;
        if(part.landed)entry.landings++;
        if(part.repair)entry.repairs++;
      }
    }
    return [...registry.values()].reverse();
  }

  // Exact equal-tailed interval for Beta(successes+1, failures+1).
  // Integer beta CDF = binomial upper tail. Scale weights by the mode to
  // avoid factorials, underflow and cancellation for long success streaks.
  function betaQuantile(s,n,target){
    const N=n+1;
    let lo=0,hi=1;
    for(let iter=0;iter<38;iter++){
      const p=(lo+hi)/2, odds=p/(1-p), mode=Math.floor((N+1)*p);
      let total=1,tail=mode>s?1:0,w=1;
      for(let j=mode;j<N&&w>1e-16;j++){
        w*=odds*(N-j)/(j+1);total+=w;if(j+1>s)tail+=w;
      }
      w=1;
      for(let j=mode;j>0&&w>1e-16;j--){
        w*=j/((N-j+1)*odds);total+=w;if(j-1>s)tail+=w;
      }
      if(tail/total<target)lo=p;else hi=p;
    }
    return (lo+hi)/2;
  }
  function estimate(values){
    const n=values.length,s=values.filter(Boolean).length;
    return n?{n,s,p:(s+1)/(n+2),low:betaQuantile(s,n,.025),high:betaQuantile(s,n,.975)}:null;
  }
  function reliability(rows,now=Date.now()){
    const done=rows.filter(r=>flew(r)&&+(r.dateObj||log.withDates(r).dateObj)<=now);
    return {mission:estimate(done.map(r=>r.status==='Success')),
      landing:estimate(done.filter(r=>typeof r.landing==='boolean').map(r=>r.landing))};
  }
  const normalize=s=>String(s).normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'');
  const tokens=s=>normalize(s).match(/[\p{L}\d]+(?:\.\d+)*/gu)||[];
  function near(a,b){
    if(a.length<4||Math.abs(a.length-b.length)>1||/\d/.test(a+b))return false;
    let i=0;while(i<a.length&&a[i]===b[i])i++;
    if(a.length!==b.length)return a.slice(i+Number(a.length>b.length))===b.slice(i+Number(b.length>a.length));
    return a.slice(i+1)===b.slice(i+1)||(a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
  }
  function score(query,text){
    const words=tokens(text);
    let result=0;
    for(const q of tokens(query)){
      if(words.includes(q))continue;
      if(words.some(w=>w.includes(q))){result++;continue;}
      if(!words.some(w=>near(q,w)))return Infinity;
      result+=3;
    }
    return result;
  }
  function matches(l,f){
    const d=l.dateObj||log.withDates(l).dateObj;
    const date=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
    return (!f.from||date>=f.from)&&(!f.to||date<=f.to)&&
      (!f.family||l.nameId===f.family)&&(!f.site||l.site===f.site)&&
      (!f.version||f.version===log.versionKey(l))&&(!f.landing||String(l.landing)===f.landing);
  }
  return {versions,setVersion,update,changes,restore,audit,parts,passports,reliability,score,matches};
})();
if(typeof module!=='undefined')module.exports=Operations;
