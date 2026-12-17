/* Schematic flight profiles. Distances and time are compressed for display.
   The path and both vehicle poses share a clock, including staging. */
const FlightProfile=(()=>{
  'use strict';
  const radians=Math.PI/180, tau=2*Math.PI;
  const R=960, orbitRadius=1280, insertion=.435;
  const sep=4.4, boost=6, recovered=10.2, coast=13, entry=26.2;
  const times={
    suborbital:{apex:8.7,belly:11.9,flip:13.6,land:15,end:16.5},
    orbital:{belly:29.05,flip:30.85,land:32.45,end:34.2}
  };
  const clamp=x=>Math.min(1,Math.max(0,x));
  const fraction=(t,a,b)=>clamp((t-a)/(b-a));
  function smooth(t,a,b){const u=fraction(t,a,b);return u*u*(3-2*u);}
  const mix=(a,b,u)=>a+(b-a)*u;
  const point=(a,b,u)=>[mix(a[0],b[0],u),mix(a[1],b[1],u)];
  const angle=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0])/radians;
  const offset=(p,d,a)=>[p[0]+d*Math.cos(a*radians),p[1]+d*Math.sin(a*radians)];
  function cubic([a,b,c,d],u){
    const ab=point(a,b,u),bc=point(b,c,u),cd=point(c,d,u);
    const left=point(ab,bc,u),right=point(bc,cd,u);
    return {p:point(left,right,u),a:angle(left,right)};
  }
  const onOrbit=a=>[orbitRadius*Math.sin(a),R-orbitRadius*Math.cos(a)];
  // Nominal, non-rotating Earth. Kilometres and seconds. Integrate the finite
  // retrograde burn and ballistic transfer once, stopping at entry interface.
  const earthRadius=6371,mu=398600,altitude=260,interfaceHeight=100;
  const r0=earthRadius+altitude,v0=Math.sqrt(mu/r0),omega=v0/r0;
  const burnStart=22.4,cutoff=23.25,duration=40,thrustAccel=.002,step=.5;
  const transfer=[];
  function integrate(){
    let x=r0,y=0,vx=0,vy=v0;
    for(let i=0;i<7200;i++){
      const r=Math.hypot(x,y),v=Math.hypot(vx,vy),sec=i*step;
      transfer.push({sec,h:r-earthRadius,v,arc:Math.atan2(y,x),dv:Math.min(sec,duration)*thrustAccel*1000});
      if(r<=earthRadius+interfaceHeight)return;
      // Gravity half-kick, opposite-velocity thrust, drift, gravity half-kick.
      const k=step*mu/(2*r**3);
      vx-=x*k;vy-=y*k;
      if(sec<duration){
        const ratio=1-thrustAccel*step/Math.hypot(vx,vy);
        vx*=ratio;vy*=ratio;
      }
      x+=vx*step;y+=vy*step;
      const endK=step*mu/(2*Math.hypot(x,y)**3);
      vx-=x*endK;vy-=y*endK;
    }
    throw Error('Entry interface unreachable');
  }
  integrate();
  const last=transfer.at(-1),startAngle=2*tau-insertion-last.arc;
  const period=tau/omega,coastSeconds=(startAngle-insertion)/omega;
  const angleOf=t=>insertion+(startAngle-insertion)*mix(t,smooth(t,0,1),.11);
  function transferAt(f){
    const i=clamp(f)*(transfer.length-1),lo=Math.floor(i),a=transfer[lo],b=transfer[Math.ceil(i)],u=i-lo;
    return {h:mix(a.h,b.h,u),v:mix(a.v,b.v,u),sec:i*step,arc:mix(a.arc,b.arc,u),dv:mix(a.dv,b.dv,u)};
  }
  function projected(s){
    const radius=R+(orbitRadius-R)*(s.h/altitude)**.45,angle=startAngle+s.arc;
    return [radius*Math.sin(angle),R-radius*Math.cos(angle)];
  }
  const transferPath=['M'+projected(transfer[0])];
  for(let i=1;i<=128;i++)transferPath.push('L'+projected(transferAt(i/128)));
  const entryTime=520+coastSeconds+last.sec;
  // Outside the orbital solution constrain the schematic readout to design
  // milestones [animation time, elapsed seconds, altitude km, speed km/s].
  // Ballistic coast about apogee, with eccentric anomaly measured from
  // apoapsis. Aerodynamic braking begins at the descending 100 km crossing.
  const peakRadius=earthRadius+172,peakSpeed=3.8;
  const e=1-peakSpeed**2*peakRadius/mu,a=peakRadius/(1+e),n=Math.sqrt(mu/a**3);
  const interfaceAngle=Math.acos(((earthRadius+interfaceHeight)/a-1)/e);
  const descentTime=(interfaceAngle+e*Math.sin(interfaceAngle))/n;
  const apexSeconds=384,shipCutoff=7.85,subEntry=10.6;
  function ballistic(sec){
    const M=(sec-apexSeconds)*n;
    let E=M;
    for(let i=0;i<5;i++)E-=(E+e*Math.sin(E)-M)/(1+e*Math.cos(E));
    const r=a*(1+e*Math.cos(E));
    return {sec,h:r-earthRadius,v:Math.sqrt(mu*(2/r-1/a)),dv:0};
  }
  const cutoffState=ballistic(341),entryState=ballistic(apexSeconds+descentTime);
  const liftoff=[[.5,0,0,0],[2.25,65,13,.4],[sep,162,70,1.67]];
  const recovery=[...liftoff,[6,221,104,1.08],[8,302,47,1.15],[9,347,5.2,.25],[9.8,382,.21,.03],[recovered,399,0,0]];
  const milestones={
    suborbital:[...liftoff,[6,246,116,2.4],[shipCutoff,341,cutoffState.h,cutoffState.v],
      [8.7,apexSeconds,172,peakSpeed],[subEntry,entryState.sec,interfaceHeight,entryState.v],
      [11.16,568,48,2.67],
      [11.9,610,16,.47],[13.6,724,1.1,.084],[14.5,735,.065,.016],[15,743,0,0]],
    orbital:[...liftoff,[7.8,310,149,4.7],[10.9,438,225,6.6],[coast,520,altitude,v0]],
    descent:[[entry,entryTime,last.h,last.v],[27.5,entryTime+230,57,5.3],[28.3,entryTime+365,32,1.68],
      [29.05,entryTime+458,15,.36],[30.85,entryTime+571,1.15,.087],
      [31.9,entryTime+585,.069,.016],[32.45,entryTime+593,0,0]]
  };
  function readings(rows,t){
    let i=1;
    while(i<rows.length-1&&t>rows[i][0])i++;
    const a=rows[i-1],b=rows[i],u=fraction(t,a[0],b[0]);
    const sec=mix(a[1],b[1],u),v=mix(a[3],b[3],u);
    if(rows===milestones.suborbital&&t>=shipCutoff&&t<=subEntry)return ballistic(sec);
    // Initial vertical acceleration and final braking have near-zero speed
    // at one end. Integrate the linear speed ramp over these intervals.
    const distance=a[3]===0?u*u:b[3]===0?u*(2-u):u;
    return {sec,h:mix(a[2],b[2],distance),v,dv:0};
  }
  const ascent=[[0,-28],[0,-91],[52,-104],[130,-141]];
  const staging=cubic(ascent,1);
  const lower=offset(staging.p,-14,staging.a),upper=offset(staging.p,11,staging.a);
  const turn=[lower,[144,-148],[114,-190],[66,-175]];
  const back=[turn[3],[18,-160],[0,-86],[0,-14]];
  const climb=[upper,[208,-178],[259,-189],[313,-189]];
  const fall=[climb[3],[388,-189],[456,-130],[464,-77]];
  const insertionPoint=onOrbit(insertion);
  const insert=[upper,[275,-209],offset(insertionPoint,-146,insertion/radians),insertionPoint];
  const reentry=[projected(last),[-362,-143],[-139,-157],[-36,-99]];
  const brake=[reentry[3],[-13,-83],[0,-76],[0,-54]];
  const paths={ascent,turn,back,climb,fall,insert,reentry,brake,
    splash:[fall[3],[470,-62],[470,-12],[470,-11]],vertical:[brake[3],[0,-39],[0,-12],[0,-11]]};
  function pathData(name,u=1){
    if(name==='transfer'){
      const limit=Math.floor(u*128);
      return transferPath.slice(0,limit+1).join('')+'L'+projected(transferAt(u));
    }
    if(name==='orbit'){
      const end=Math.min(angleOf(u),insertion+tau);
      const arc=' A'+orbitRadius+' '+orbitRadius+' 0 0 1 ';
      return 'M'+insert[3]+arc+onOrbit((insertion+end)/2)+arc+onOrbit(end);
    }
    const [a,b,c,d]=paths[name];
    const ab=point(a,b,u),bc=point(b,c,u),cd=point(c,d,u);
    const end=point(ab,bc,u);
    return 'M'+a+' C'+ab+' '+end+' '+point(end,point(bc,cd,u),u);
  }
  function geometry(mode){
    const orbital=mode==='orbital';
    const padX=orbital?162:84;
    const earthX=orbital?0:232, radius=orbital?R:3100;
    return {orbital,padX,earthX,radius,earthY:Math.sqrt(radius**2-earthX**2),
      tracks:orbital?['ascent','turn','back','insert','orbit','transfer','reentry','brake','terminal']:
        ['ascent','turn','back','climb','fall','terminal']};
  }
  function terminal(mode,u){
    return cubic(mode==='orbital'?paths.vertical:paths.splash,u).p;
  }
  function track(mode,name,u=1){
    return pathData(name==='terminal'?(mode==='orbital'?'vertical':'splash'):name,u);
  }
  function sample(mode,t){
    const phases=times[mode],{orbital,padX}=geometry(mode);
    const zoom=orbital?smooth(t,10.22,12.95)-smooth(t,26.25,29):0;
    const scale=Math.pow(.102,zoom);
    const x=orbital?mix(mix(padX,451,smooth(t,coast,entry)),320,zoom):padX;
    const y=mix(247,155-R*.102,zoom);
    const camera={x,y,scale,zoom};
    const progress={ascent:fraction(t,.5,sep)**1.72,turn:fraction(t,sep,boost),
      back:fraction(t,boost,recovered),insert:fraction(t,sep,coast),orbit:fraction(t,coast,burnStart),
      transfer:(fraction(t,burnStart,cutoff)*duration+fraction(t,cutoff,entry)*(last.sec-duration))/last.sec,
      climb:fraction(t,sep,times.suborbital.apex),fall:fraction(t,times.suborbital.apex,times.suborbital.belly),
      reentry:fraction(t,entry,phases.belly),brake:fraction(t,phases.belly,phases.flip),
      terminal:fraction(t,orbital?phases.flip:phases.belly,phases.land)};
    const core=cubic(ascent,progress.ascent);
    let data=readings(milestones[mode],t);
    const common=t<.5?'launch':'ascent';
    let booster={p:offset(core.p,-14,core.a),a:core.a,burn:smooth(t,.23,.5)-smooth(t,4.02,4.12),opacity:1,phase:common};
    let ship={p:offset(core.p,11,core.a),a:core.a,burn:0,phase:common};
    if(t>=sep){
      const leg=t<boost?'turn':'back';
      const u=progress[leg];
      if(leg==='back')progress.back=u+.97*u*u*(1-u);
      const b=cubic(paths[leg],progress[leg]);
      b.a=mix(staging.a,-174,smooth(t,sep,5.55))+84*smooth(t,6.45,8.35);
      b.burn=smooth(t,5.22,5.52)-smooth(t,6.18,6.6)+smooth(t,8.62,8.89)-smooth(t,9.95,recovered);
      b.opacity=orbital?1-smooth(t,10.45,11.4):1;
      b.phase=t<4.96?'separate':t<6.65?'boostback':t<8.65?'return':t<recovered?'burn':'landed';
      booster=b;
      booster.legs=smooth(t,8.96,9.87);
      if(orbital){
        if(t<coast)ship=cubic(insert,progress.insert);
        else if(t<entry){
          const s=transferAt(progress.transfer),cruise=t<burnStart;
          const theta=cruise?angleOf(progress.orbit):startAngle+s.arc;
          const retro=smooth(t,burnStart-.68,burnStart)-smooth(t,cutoff,cutoff+.77);
          ship={p:cruise?onOrbit(theta):projected(s),a:theta/radians+180*retro};
          data={...s,sec:520+(cruise?(theta-insertion)/omega:coastSeconds)+s.sec};
        }else if(t<phases.belly){
          ship=cubic(reentry,progress.reentry);
          ship.a=mix(-insertion/radians,0,smooth(t,entry,phases.belly));
        }else ship={p:cubic(brake,progress.brake).p,a:0};
      }else{
        ship=t<phases.apex?cubic(climb,progress.climb):cubic(fall,progress.fall);
        if(t>=phases.apex)ship.a*=1-smooth(t,phases.apex,phases.belly);
      }
      if(orbital&&t>=entry)data={...readings(milestones.descent,t),dv:last.dv};
      if(progress.terminal>0)ship.p=terminal(mode,progress.terminal);
      ship.a=mix(ship.a,-90,smooth(t,phases.flip,phases.flip+.92));
      if(orbital)ship.legs=smooth(t,phases.flip+.75,phases.land-.12);
      ship.burn=smooth(t,sep+.28,sep+.52)-smooth(t,orbital?12.38:7.69,orbital?12.57:shipCutoff)
        +(orbital?smooth(t,burnStart,burnStart+.055)-smooth(t,cutoff-.055,cutoff):0)
        +smooth(t,phases.flip+.18,phases.flip+.46)-smooth(t,phases.land-.27,phases.land);
      ship.phase=t<4.96?'separate':t>=phases.land?(orbital?'landed':'splash'):
        t>=phases.flip+.88?'burn':t>=phases.flip?'flip':t>=phases.belly?'belly':
        orbital?(t>=entry?'entry':t>=cutoff?'coast':t>=burnStart?'deorbit':t>=burnStart-.68?'retro':t>=coast?'orbit':'insert'):
        t>=subEntry?'entry':t>=phases.apex+.5?'coast':t>=phases.apex-.5?'apogee':'ascent';
    }
    if(orbital&&t<burnStart-.68&&data.sec>=520+period)ship.phase='approach';
    if(t>=1.95&&t<2.5)booster.phase=ship.phase='maxq';
    if(t>=sep-.28&&t<sep)booster.phase=ship.phase='meco';
    if(orbital?t>=12.57&&t<13:t>=shipCutoff&&t<8.2)ship.phase='seco';
    data.booster=readings(recovery,t).h;
    return {booster,ship,camera,progress,data};
  }
  // Independent of rendering frame rate. A full profile takes 49.5 / 102.6 seconds.
  function periodLabel(seconds){
    const t=Math.round(seconds);
    return [Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(n=>String(n).padStart(2,'0')).join(':');
  }
  return {times,geometry,track,sample,period,periodLabel,playbackScale:3};
})();
if(typeof module!=='undefined')module.exports=FlightProfile;

// All artwork is inline SVG. The camera moves through one continuous scene.
if(typeof document!=='undefined')(()=>{
  'use strict';
  const get=id=>document.getElementById(id);
  const host=get('traj-svg-wrap'),card=host.closest('.traj-card');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const names=['suborbital','orbital','launch','ascent','separate','boostback','return','burn','landed','insert',
    'orbit','entry','belly','flip','apogee','splash','pad','orbitPath','subPath','retro','deorbit','coast','maxq','meco','seco','alt','speed','dv','pause','play','burnMark','boosterAlt','approach'];
  const labels={
    en:['Suborbital','Orbital','Liftoff','Ascent','Separation','Boostback','Return','Landing burn','Landed','Orbit insertion',
      'Orbit','Reentry','Belly-flop','Flip','Apogee','Splashdown','Launch site',
      'Booster returns to the launch site. Ship orbits Earth, reenters belly first, flips and lands at the same site.',
      'Booster returns to the launch site. Ship follows a suborbital arc and splashes down.',
      'Retrograde turn','Deorbit burn','Descent coast','Max Q','MECO','SECO','Ship altitude','Ship speed','Deorbit Δv','Pause','Play','Deorbit burn','Booster altitude','Approach to burn'],
    ru:['Суборбитальный','Орбитальный','Старт','Набор высоты','Разделение','Возвратный импульс','Возврат','Торможение','Посадка','Выход на орбиту',
      'Орбита','Вход в атмосферу','Belly-flop','Разворот','Апогей','Приводнение','Место старта',
      'Booster возвращается к старту. Ship облетает Землю, входит в атмосферу, снижается плашмя, разворачивается и садится там же.',
      'Booster возвращается к старту. Ship проходит апогей и приводняется вдали от старта.',
      'Против скорости','Сход с орбиты · импульс','Снижение','Макс. напор','Отключение ДУ','Отключение ДУ','Высота Ship','Скорость Ship','Сход · Δv','Пауза','Пуск','Сход с орбиты','Высота Booster','Выход к точке импульса']
  };
  const modes={
    de:['Suborbital','Orbital'],es:['Suborbital','Orbital'],fr:['Suborbital','Orbital'],zh:['亚轨道','轨道'],
    ja:['弾道飛行','軌道飛行'],pl:['Suborbitalny','Orbitalny'],hi:['उपकक्षीय','कक्षीय'],hu:['Szuborbitális','Orbitális'],
    pt:['Suborbital','Orbital'],af:['Suborbitaal','Orbitaal']
  };
  function text(key){
    const i=names.indexOf(key);
    return modes[currentLang]?.[i]||labels[currentLang]?.[i]||labels.en[i];
  }
  const art=`
    <defs>
      <linearGradient id="fp-metal" x2="0" y2="1">
        <stop stop-color="#777"/><stop offset=".18" stop-color="#eee"/><stop offset=".42" stop-color="#fff"/>
        <stop offset=".75" stop-color="#a9a9a9"/><stop offset="1" stop-color="#4f4f4f"/>
      </linearGradient>
      <linearGradient id="fp-fire"><stop stop-color="white" stop-opacity="0"/><stop offset="1" stop-color="white"/></linearGradient>
      <linearGradient id="fp-edge">
        <stop stop-color="#fff" stop-opacity="0"/>
        <stop offset=".14" stop-color="#fff"/>
        <stop offset=".86" stop-color="#fff"/>
        <stop offset="1" stop-color="#fff" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="fp-bottom" x2="0" y2="1">
        <stop offset=".84" stop-color="#fff"/>
        <stop offset="1" stop-color="#fff" stop-opacity="0"/>
      </linearGradient>
      <mask id="fp-sides" maskUnits="userSpaceOnUse" x="0" y="0" width="640" height="310">
        <rect width="640" height="310" fill="url(#fp-edge)"/>
      </mask>
      <mask id="fp-falloff" maskUnits="userSpaceOnUse" x="0" y="0" width="640" height="310">
        <rect width="640" height="310" fill="url(#fp-bottom)" mask="url(#fp-sides)"/>
      </mask>
      <radialGradient id="fp-shade" cx=".23" cy=".24" r=".82">
        <stop stop-color="#000" stop-opacity="0"/>
        <stop offset=".54" stop-color="#000" stop-opacity=".1"/>
        <stop offset=".9" stop-color="#000" stop-opacity=".55"/>
        <stop offset="1" stop-color="#000" stop-opacity=".88"/>
      </radialGradient>
      <clipPath id="fp-disk"><circle r="1"/></clipPath>
      <g id="fp-booster" fill="url(#fp-metal)" stroke="#ddd" stroke-width=".21">
        <path d="M-13 -2.95H13.8V2.95H-13Z"/>
        <path d="M-8 -3V3M-6 -3V3M-4 -3V3M-2 -3V3M0 -3V3M2 -3V3M4 -3V3M6 -3V3M8 -3V3" stroke="#484848" stroke-width=".13"/>
        <path d="M-11 -.5H8M10 -2V2" stroke="#fff" stroke-width=".32"/>
        <path d="M-14 -3H-12V3H-14ZM9 -3V-5.8H10.6L11 -3M9 3V5.8H10.6L11 3"/>
        <path d="M12 -3V3M-10 -3V3M5 -3V3M-13 1.8H13" stroke="#333" stroke-width=".6"/>
      </g>
      <g id="fp-ship" fill="url(#fp-metal)" stroke="#ddd" stroke-width=".21">
        <path d="M-11 -2.88H1C5 -2.88 9 -1.6 10.83 -.23Q11.28 0 10.83 .23C9 1.6 5 2.88 1 2.88H-11Z"/>
        <path d="M-9.8 -2.6L-9.6 -5.5Q-9.6 -5.9 -9 -5.9H-7Q-6 -5.9 -5.45 -5.3L-2.3 -2.6M-9.8 2.6L-9.6 5.5Q-9.6 5.9 -9 5.9H-7Q-6 5.9 -5.45 5.3L-2.3 2.6M3 -2L3.4 -4.1Q3.5 -4.5 4 -4.1L7 -2M3 2L3.4 4.1Q3.5 4.5 4 4.1L7 2"/>
        <path d="M-11 1L4 .9Q9 .7 11 0Q7 3 2 3H-11Z" fill="#222" stroke-width=".16"/>
        <path d="M-9 -2.6V2.6M-5 -2.6V2.6M1 -2.7V2.8" stroke="#393939" stroke-width=".24"/>
        <path d="M-9 -5H-6L-3 -2.6M-9 5H-6L-3 2.6M4 -3.4L6 -2.4" stroke="#111" stroke-width=".34"/>
        <path d="M-8 -.65H2" stroke="#fff" stroke-width=".4"/>
        <path d="M-8 -2.8V.9M-7 -2.8V.9M-6 -2.8V.9M-4 -2.8V.9M-3 -2.8V.9M-2 -2.8V.9M-1 -2.8V.9M0 -2.8V.9M2 -2.7V.9M3 -2.7V.9" stroke="#333" stroke-width=".06"/>
        <path d="M-10.2 1.66H7M-10.2 2.3H5" stroke="#777" stroke-width=".12"/>
        <path d="M-11 -3H-10V3H-11Z" fill="#666" stroke-width=".2"/>
      </g>
      <g id="fp-heat" fill="none" stroke="#fff">
        <path d="M-22 8Q18 7 11 -1" stroke-width=".8"/>
        <path d="M-27 10Q18 9 12 -2" stroke-width=".4" opacity=".66"/>
        <path d="M-18 5L-9 6M-24 13L-4 11" stroke-width=".35"/>
      </g>
      <g id="fp-exhaust">
        <path d="M0 -2.5L-28 0L0 2.5Z" fill="url(#fp-fire)"/>
        <path d="M0 -1.3L-14 0L0 1.3Z" fill="white"/>
      </g>
      <g id="fp-pad" fill="none">
        <path d="M-21 0H21" stroke="#eee" stroke-width="1.6"/>
        <path d="M-17 1L-14 4H14L17 1M-10 2H10" stroke="#888"/>
      </g>
    </defs>`;
  function earth(g){
    return `<g transform="translate(${g.earthX} ${g.earthY}) scale(${g.radius})">
      <defs>
        <radialGradient id="fp-atmosphere">
          <stop offset="${(g.radius-52)/(g.radius+16)}" stop-color="#aaa" stop-opacity="0"/>
          <stop offset="${(g.radius-13)/(g.radius+16)}" stop-color="#bbb" stop-opacity=".05"/>
          <stop offset="${(g.radius-2)/(g.radius+16)}" stop-color="#ddd" stop-opacity=".18"/>
          <stop offset="${g.radius/(g.radius+16)}" stop-color="#fff" stop-opacity=".44"/>
          <stop offset="${(g.radius+2)/(g.radius+16)}" stop-color="#fff" stop-opacity=".07"/>
          <stop offset="1" stop-color="#fff" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <circle r="${1+16/g.radius}" fill="url(#fp-atmosphere)"/>
      <circle r="1" fill="none" stroke="#ddd" vector-effect="non-scaling-stroke" stroke-width=".75"/>
      <g id="fp-map" clip-path="url(#fp-disk)">
        <image class="fp-photo" href="images/earth.jpg" x="-1.525" y="-1.545" width="3.04" height="3.04"/>
        <circle r="1" fill="url(#fp-shade)"/>
      </g>
    </g>`;
  }
  const vehicle=(key,tail)=>`<g id="fp-${key}-actor">
    <g transform="translate(${tail} 0)"><use id="fp-${key}-burn" href="#fp-exhaust"/></g>
    <g id="fp-${key}-body">
      ${key==='ship'?'<use id="fp-entry" href="#fp-heat"/>':''}
    <g transform="translate(${tail} 0)" stroke="#eee" fill="none" stroke-width="1.2">
      <path id="fp-${key}-legs"/>
    </g><use href="#fp-${key}"/></g></g>`;
  let mode='suborbital',time=.42,visible=false,raf=0,previous=null;
  const profiles=['suborbital','orbital','moon','mars'];
  const buttons=profiles.map(get),play=get('traj-play');
  const next=get('fp-next'),prev=get('fp-prev'),chapter=get('fp-chapter'),note=get('fp-note');
  let events,trip,chapterIndex,profile,end,finish;
  function seek(step){
    const target=events[chapterIndex+step];
    if(!target)return;
    time=target[0];draw();sync();
  }
  prev.onclick=()=>seek(-1);next.onclick=()=>seek(1);
  const speed=get('traj-speed'),rates=[1,0,2,4];
  let rate=2;
  try{
    const saved=Number(localStorage.getItem('inspace.profile.rate')??2);
    if(rates.includes(saved))rate=saved;
  }catch{}
  function showRate(){
    speed.textContent=rate===0?'1:1':rate+'×';
    speed.title=(currentLang==='ru'?'Скорость показа ':'Playback speed ')+speed.textContent;
    if(!rate)speed.title=currentLang==='ru'?'Реальное время 1:1':'Real time 1:1';
    speed.setAttribute('aria-label',speed.title);
  }
  speed.addEventListener('click',()=>{
    rate=rates[(rates.indexOf(rate)+1)%rates.length];
    showRate();
    try{localStorage.setItem('inspace.profile.rate',String(rate));}catch{}
  });
  const rail=card.querySelector('.traj-rail div');
  const readouts=['alt','speed','burn'].map(key=>get('fp-'+key));
  let scene,paused=reduced.matches;
  const pad=n=>String(Math.floor(n)).padStart(2,'0');
  function telemetry(d){
    const ru=currentLang==='ru',km=ru?' км':' km',m=ru?' м':' m',s=ru?'/с':'/s';
    const orbitalDV=mode==='orbital'&&time>=21.72;
    const showPeriod=mode==='orbital'&&time>=13&&!orbitalDV;
    const label=showPeriod?(ru?'Период орбиты':'Orbit period'):text(orbitalDV?'dv':'boosterAlt');
    if(scene.burnLabel.textContent!==label)scene.burnLabel.textContent=label;
    const height=h=>h>=1?h.toFixed(1)+km:Math.round(h*1000)+m;
    const values=[height(d.h),
      d.v>=1?d.v.toFixed(3)+km+s:Math.round(d.v*1000)+m+s,
      showPeriod?FlightProfile.periodLabel(FlightProfile.period):orbitalDV?d.dv.toFixed(1)+m+s:height(d.booster)];
    readouts.forEach((node,i)=>{if(node.textContent!==values[i])node.textContent=values[i];});
  }
  function build(){
    const deep=mode==='moon'||mode==='mars',ru=currentLang==='ru';
    const target=mode==='moon'?(ru?'Луна':'Moon'):(ru?'Марс':'Mars');
    profile=deep?'orbital':mode;
    const g=FlightProfile.geometry(profile),x=g.padX;
    end=deep?44.5:FlightProfile.times[profile].end;
    finish=deep?43:FlightProfile.times[profile].land;
    events=ProfileView.chapters(mode);chapterIndex=-1;
    prev.ariaLabel=ru?'Предыдущий этап':'Previous phase';
    next.ariaLabel=ru?'Следующий этап':'Next phase';
    showRate();
    buttons.forEach(b=>{b.textContent=b.id==='moon'?(ru?'Луна':'Moon'):b.id==='mars'?(ru?'Марс':'Mars'):text(b.id);b.setAttribute('aria-pressed',String(mode===b.id));});
    ['alt','speed'].forEach(key=>get('fp-'+key+'-label').textContent=text(key));
    if(deep)g.tracks=['ascent','turn','back','insert'];
    const tracks=g.tracks.map(name=>`<path class="fp-guide" d="${FlightProfile.track(profile,name)}"/>`).join('');
    const traces=g.tracks.map(name=>`<path class="fp-trace ${name}" id="fp-path-${name}"/>`).join('');
    // Keep type at native CSS resolution as the SVG changes scale.
    const captions=[];
    function marker(x,y,label,dx,dy,anchor='middle'){
      const tx=x+dx+(dy===0?Math.sign(dx)*7:0);
      captions.push(`<span class="fp-caption ${anchor}" style="left:${tx/6.4}%;top:${(y+dy)/3.1}%">${label}</span>`);
      return `<g class="fp-mark" transform="translate(${x} ${y})">
        <path d="M0 0L${dx} ${dy===0?0:dy-Math.sign(dy)*11}"/>
        <circle r="2.65"/></g>`;
    }
    const initial=marker(x,247,text('pad'),0,33)+marker(x+130,106,text('separate'),25,29,'start')+
      marker(x+66,72,'Boostback',-20,-24)+
      (g.orbital?marker(x+355,30,text('insert'),-13,56,'middle'):
        marker(x+313,58,text('apogee'),0,-24)+marker(x+470,247,text('splash'),0,33));
    const earlyText=captions.splice(0).join('');
    const overview=marker(320,57,text('pad'),-153,43,'end')+
      marker(375,36,text('orbit'),72,0,'start')+marker(270,47,text('entry'),-75,0,'end')+
      marker(215,231,text('burnMark'),-55,0,'end');
    const wideText=captions.splice(0).join('');
    const returning=marker(451,247,text('pad'),0,33)+marker(415,148,'Belly-flop',-48,28,'end')+
      marker(451,193,text('flip'),39,-15,'start');
    host.innerHTML=`<svg viewBox="0 0 640 310" role="img" aria-label="${deep?target:text(g.orbital?'orbitPath':'subPath')}">
      ${art}
      <g id="fp-primary">
      <g mask="url(#fp-falloff)"><g id="fp-world">
        ${earth(g)}
        <g id="fp-ground">
          <use href="#fp-pad"/>
          ${g.orbital?'':'<path d="M435 1l8 -2l8 2l8 -2l8 2l8 -2l8 2l8 -2l8 2" fill="none" stroke="#bbb"/>'}
        </g>
        <g class="fp-routes">
          <path class="fp-guide" d="M0 0V-28M130 -141l10 -4.7${g.orbital?'':'M470 -11V0'}"/>
          ${tracks}
          <path class="fp-trace" id="fp-origin" d="M0 0V-28"/>
          <path class="fp-trace" id="fp-separation" d="M130 -141l10 -4.7"/>
          ${traces}
        </g>
      </g></g>
      <g id="fp-early">${initial}</g>
      ${g.orbital?'<g id="fp-wide">'+overview+'</g><g id="fp-late">'+returning+'</g>':''}
      ${vehicle('booster',-14)}${vehicle('ship',-11)}
      <g id="fp-detail" transform="translate(550 160)">
        <circle r="62" stroke="#777" stroke-opacity=".56" stroke-width=".7" fill="none" stroke-dasharray="1 4"/>
        <path d="M-66 0h8M66 0h-8M0 -66v8M0 66v-8" stroke="#bbb" stroke-width=".85"/>
        <clipPath id="fp-detail-clip"><circle r="60"/></clipPath>
        <g clip-path="url(#fp-detail-clip)"><g id="fp-pose"><use id="fp-detail-burn" href="#fp-exhaust"/><use id="fp-detail-hull" href="#fp-ship-body"/></g></g>

      </g>
      </g>${deep?ProfileView.svg:''}
    </svg>${deep?ProfileView.overlay:''}<div id="fp-local-tags" aria-hidden="true">
      <div id="fp-early-text">${earlyText}</div>
      ${g.orbital?'<div id="fp-wide-text">'+wideText+'</div><div id="fp-late-text">'+captions.join('')+'</div>':''}
      <span class="fp-caption middle" id="fp-detail-label"></span>
    </div>`;
    trip=deep?ProfileView.bind(mode,ru):null;
    scene={routes:host.querySelector('.fp-routes'),primary:get('fp-primary'),localTags:get('fp-local-tags'),plume:get('fp-detail-burn'),detail:get('fp-detail'),pose:get('fp-pose'),burnLabel:get('fp-burn-label'),hull:get('fp-detail-hull'),
      caption:get('fp-detail-label'),heat:get('fp-entry'),world:get('fp-world'),surface:get('fp-ground'),map:get('fp-map'),origin:get('fp-origin'),join:get('fp-separation'),
      earlyText:get('fp-early-text'),wideText:get('fp-wide-text'),lateText:get('fp-late-text'),
      early:get('fp-early'),wide:get('fp-wide'),late:get('fp-late'),
      lines:g.tracks.map(name=>[name,get('fp-path-'+name)]),
      actors:['booster','ship'].map(key=>({key,el:get('fp-'+key+'-actor'),legs:get('fp-'+key+'-legs'),
        burn:get('fp-'+key+'-burn'),label:get(key+'-phase')}))};
    draw();sync();
  }
  function draw(){
    const i=events.findLastIndex(e=>time>=e[0]);
    const index=Math.max(0,i);
    if(index!==chapterIndex){
      chapterIndex=index;
      const ru=currentLang==='ru';
      chapter.textContent=pad(index+1)+' / '+events.length+'   '+events[index][ru?2:1];
      note.textContent=events[index][ru?4:3];
      prev.disabled=index===0;next.disabled=index===events.length-1;
    }
    const away=trip&&time>=13;
    if(trip&&scene.away!==away){
      scene.away=away;
      scene.primary.style.opacity=away?0:1;
      scene.localTags.hidden=!!away;
      if(away){
        scene.map.style.display='';scene.map.style.opacity=1;
      }else{
        trip.hide();
        for(const actor of scene.actors)actor.phase=null;
        for(const key of ['alt','speed'])get('fp-'+key+'-label').textContent=text(key);
        scene.tick=-1;
      }
    }
    rail.style.transform='scaleX('+Math.min(1,time/finish)+')';
    host.style.opacity=paused?1:Math.min(1,time/.42,(end-time)/.5);
    if(away){trip.draw(time,events[index],paused||rate===0);return;}
    if(trip){
      const blend=Math.max(0,Math.min(1,(time-11.65)/1.35));
      scene.routes.style.opacity=1-blend;
    }
    const state=FlightProfile.sample(profile,time),{x,y,scale,zoom}=state.camera;
    const orbital=profile==='orbital',s=state.ship;
    const heat=orbital?27.46:11.2;
    scene.heat.style.opacity=Math.max(0,1-Math.abs(time-heat)/(orbital?1.18:.6));
    // In the widest view show the ship's attitude relative to the local horizon.
    const wide=!trip&&orbital&&zoom>.8,boost=time>7.5&&time<10.77;
    const touchdown=orbital?time>28.95:time>11.88;
    const inset=wide||boost||touchdown;
    const fade=wide?(zoom-.8)*5:boost?Math.min(time-7.5,10.77-time)*4:(time-(orbital?28.95:11.88))*3;
    scene.caption.style.opacity=scene.detail.style.opacity=inset?Math.min(1,fade):0;
    if(inset){
      const actor=boost?state.booster:s;
      const theta=wide?Math.atan2(s.p[0],960-s.p[1])*180/Math.PI:0;
      const source=boost?'booster':'ship';
      if(scene.source!==source){
        scene.source=source;
        scene.hull.setAttribute('href','#fp-'+source+'-body');
      }
      const cx=wide?550:boost?(orbital?474:410):orbital?162:410;
      const cy=wide?160:boost&&orbital?174:168;
      scene.detail.setAttribute('transform','translate('+cx+' '+cy+')');
      scene.caption.style.left=cx/6.4+'%';scene.caption.style.top=(cy+80)/3.1+'%';
      scene.pose.setAttribute('transform','rotate('+(actor.a-theta)+') scale('+(boost?2.92:3.72)+')');
      scene.plume.setAttribute('transform','translate('+(boost?-14:-11)+' 0) scale('+(actor.burn*.17)+' '+actor.burn+')');
      const caption=wide?(s.phase==='approach'?'Ship':text(s.phase)):boost?'Booster':'Ship';
      if(scene.caption.textContent!==caption)scene.caption.textContent=caption;
    }
    const tick=Math.floor(time*30);
    if(scene.tick!==tick||scene.phase!==s.phase||scene.lower!==state.booster.phase){
      telemetry(state.data);scene.tick=tick;scene.phase=s.phase;scene.lower=state.booster.phase;
    }
    scene.world.setAttribute('transform','translate('+x+' '+y+') scale('+scale+')');
    scene.map.style.display=zoom>.1?'':'none';
    scene.map.style.opacity=zoom*zoom;
    scene.surface.style.opacity=1-zoom;
    scene.origin.style.opacity=Math.min(1,state.progress.ascent*10);
    scene.join.style.opacity=state.progress.ascent===1?1:0;
    scene.earlyText.style.opacity=scene.early.style.opacity=time<=13?Math.max(0,1-zoom*7):Number(mode==='suborbital');
    if(scene.wide){
      scene.wideText.style.opacity=scene.wide.style.opacity=trip?0:Math.max(0,zoom*6-5);
      scene.lateText.style.opacity=scene.late.style.opacity=time>13?Math.max(0,1-zoom*7):0;
    }
    for(const [name,path] of scene.lines){
      const u=state.progress[name];
      if(path.done===u)continue;
      path.done=u;
      path.setAttribute('d',u?FlightProfile.track(profile,name,u):'');
    }
    for(const actor of scene.actors){
      const {p,a,phase,burn,legs=0,opacity=1}=state[actor.key];
      if(actor.extension!==legs){
        actor.extension=legs;
        const foot=3+6*legs;
        actor.legs.setAttribute('d',legs?`M7 -2.7L0 -${foot}m0 -1.5v3M7 2.7L0 ${foot}m0 -1.5v3`:'');
      }
      actor.el.setAttribute('transform','translate('+(x+p[0]*scale)+' '+(y+p[1]*scale)+') rotate('+a+') scale('+(1-.16*zoom)+')');
      actor.el.style.opacity=opacity;
      actor.burn.setAttribute('transform','scale('+(burn*(.94+.06*Math.sin(time*47)))+' '+burn+')');
      if(actor.phase!==phase){
        actor.phase=phase;actor.label.textContent=text(phase);
      }
    }
  }
  function elapsed(t){
    if(trip&&t>=13)return 520+trip.elapsed(t);
    return FlightProfile.sample(profile,t).data.sec;
  }
  // Invert the monotone mission clock rather than scaling a timeline with
  // different levels of time compression for ascent, coast and landing.
  function realTime(t,dt){
    if(t<.5||t>=finish)return t+dt;
    const goal=elapsed(t)+dt;
    let lo=t,hi=finish;
    for(let i=0;i<42;i++){
      const mid=(lo+hi)/2;
      if(elapsed(mid)<goal)lo=mid;
      else hi=mid;
    }
    return hi;
  }
  function frame(now){
    if(previous!==null){
      const seconds=(now-previous)/1000;
      time=rate===0?realTime(time,seconds):time+Math.min(.1,seconds)*rate/FlightProfile.playbackScale;
    }
    previous=now;
    if(time>=end){
      time=0;
      mode=profiles[(profiles.indexOf(mode)+1)%profiles.length];
      build();
      return;
    }
    draw();
    raf=requestAnimationFrame(frame);
  }
  function sync(){
    cancelAnimationFrame(raf);previous=null;
    play.setAttribute('aria-label',text(paused?'play':'pause'));
    play.querySelector('path').setAttribute('d',paused?'M4 3L13 8L4 13Z':'M5 2V14M11 2V14');
    if(!paused&&visible&&!document.hidden)raf=requestAnimationFrame(frame);
  }
  function select(button){
    mode=button.id;time=.42;build();
  }
  buttons.forEach((button,i)=>{
    button.addEventListener('click',()=>select(button));
    button.addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
      e.preventDefault();
      const target=buttons[(i+(e.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length];
      target.focus();select(target);
    });
  });
  play.addEventListener('click',()=>{paused=!paused;draw();sync();});
  reduced.addEventListener('change',()=>{paused=reduced.matches;draw();sync();});
  document.addEventListener('visibilitychange',sync);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(card);
  new MutationObserver(build).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  build();
})();
