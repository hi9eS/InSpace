/* Chapters use the same presentation time as the vehicle poses. */
const ProfileView=(()=>{
  'use strict';
  const launch=[
    [.42,'Liftoff','Старт','All engines ignite. The stack clears the pad.','Двигатели выходят на тягу. Ракета отрывается от площадки.'],
    [1.32,'Pitch over','Наклон','The stack pitches downrange to build horizontal speed.','Ракета отклоняется от вертикали и набирает горизонтальную скорость.'],
    [1.95,'Max Q','Максимальный напор','Dynamic pressure peaks during the climb.','Ракета проходит участок максимального скоростного напора.'],
    [2.65,'Ascent','Разгон','Booster accelerates both stages above the dense atmosphere.','Booster разгоняет обе ступени в разреженных слоях атмосферы.'],
    [4.12,'MECO','Отсечка тяги','Booster shuts down its main engines before staging.','Booster отключает основные двигатели перед разделением.'],
    [4.4,'Separation','Разделение','Ship separates and ignites. Booster begins its turn.','Ship отделяется и запускает двигатели. Booster начинает разворот.'],
    [5.36,'Boostback','Возвратный импульс','Booster reverses its downrange velocity to return to the pad.','Booster гасит горизонтальную скорость и направляется к старту.'],
    [6.65,'Return','Возврат','Booster descends tail first while Ship continues its climb.','Booster снижается двигателями вниз. Ship продолжает набор высоты.'],
    [8.65,'Landing burn','Торможение Booster','Booster relights its engines and deploys its landing legs.','Booster запускает двигатели и раскрывает посадочные опоры.'],
    [10.2,'Booster landing','Посадка Booster','Booster touches down on its legs at the launch site.','Booster садится на собственные опоры на стартовой площадке.']
  ];
  const subEvents=[
    [7.85,'Ship cutoff','Отсечка Ship','Ship shuts down and coasts toward the top of its arc.','Ship завершает разгон и по инерции поднимается к апогею.'],
    [8.7,'Apogee','Апогей','Ship reaches 172 km. Booster begins its landing burn.','Ship достигает высоты 172 км. Booster начинает посадочное торможение.'],
    [9.25,'Descent','Снижение','The suborbital arc turns back toward the atmosphere.','Суборбитальная дуга переходит в снижение.'],
    [10.66,'Atmospheric entry','Вход в атмосферу','The heat shield faces the airflow as Ship slows down.','Ship разворачивается теплозащитой к потоку и теряет скорость.'],
    [11.9,'Belly-flop','Belly-flop','Ship falls broadside and controls its attitude with flaps.','Ship снижается плашмя и удерживает ориентацию закрылками.'],
    [13.6,'Landing flip','Разворот','Ship rotates upright and restarts its engines.','Ship переходит в вертикальное положение и запускает двигатели.'],
    [14.5,'Final braking','Торможение','Engine thrust reduces vertical speed just above the water.','Двигатели гасят вертикальную скорость над водой.'],
    [15,'Splashdown','Приводнение','Ship touches down at sea. Booster remains at the launch site.','Ship касается воды. Booster остаётся на стартовой площадке.']
  ];
  const insertion=[
    [11.1,'Gravity turn','Выход на горизонт','Ship builds the tangential speed needed for orbit.','Ship увеличивает горизонтальную скорость для выхода на орбиту.'],
    [12.57,'SECO','Отсечка Ship','The main engines shut down at the end of ascent.','Разгон завершён. Ship отключает основные двигатели.'],
    [13,'Parking orbit','Опорная орбита','Ship enters a circular orbit 260 km above Earth.','Ship выходит на круговую орбиту на высоте 260 км.']
  ];
  const home=[
    [15,'Orbital coast','Орбитальный полёт','Ship follows its orbit without engine thrust.','Ship движется по орбите с выключенными двигателями.'],
    [18.9,'Return window','Участок возврата','After a full revolution Ship approaches the burn point.','После полного витка Ship приближается к точке торможения.'],
    [21.72,'Retrograde turn','Разворот для схода','Ship points its engines along the direction of travel.','Ship разворачивается двигателями по направлению движения.'],
    [22.4,'Deorbit burn','Сход с орбиты','A 40-second retrograde burn reduces speed by 80 m/s.','За 40 секунд торможения Ship снижает скорость на 80 м/с.'],
    [23.25,'Descent coast','Спуск','The lowered trajectory intersects the atmosphere.','После отсечки Ship движется к границе атмосферы.'],
    [26.2,'Entry interface','Вход в атмосферу','Ship crosses 100 km and presents its heat shield.','На высоте 100 км Ship входит в атмосферу теплозащитой вперёд.'],
    [27.46,'Aerobraking','Аэродинамическое торможение','Atmospheric drag dissipates orbital energy.','Сопротивление воздуха гасит орбитальную скорость.'],
    [29.05,'Belly-flop','Belly-flop','Ship descends broadside over the launch site.','Ship снижается плашмя над районом старта.'],
    [30.85,'Landing flip','Разворот','Ship rotates to vertical under engine thrust.','Под тягой двигателей Ship разворачивается вертикально.'],
    [31.74,'Landing burn','Торможение Ship','Landing legs extend as the engines slow the descent.','Опоры раскрываются. Двигатели замедляют снижение.'],
    [32.45,'Touchdown','Посадка Ship','Ship lands on its legs at the original launch site.','Ship садится на собственные опоры на месте старта.']
  ];
  function chapters(mode){
    if(mode==='suborbital')return [...launch.filter(e=>e[0]!==8.65),...subEvents].sort((a,b)=>a[0]-b[0]);
    const start=[...launch,...insertion];
    if(mode==='orbital')return start.concat(home);
    const mars=mode==='mars';
    return start.concat([
      [15,'Departure alignment','Ориентация','Ship aligns with the calculated departure vector.','Ship ориентируется вдоль расчётного вектора разгона.'],
      [16,mars?'Trans-Mars injection':'Trans-lunar injection',mars?'Отлёт к Марсу':'Отлёт к Луне','The injection burn raises orbital energy for transfer.','Разгонный импульс переводит Ship с опорной орбиты на траекторию перелёта.'],
      [17,'Earth departure','Удаление от Земли','The camera follows Ship away from low Earth orbit.','Ship удаляется от Земли. Масштаб схемы меняется.'],
      [20,mars?'Solar transfer':'Lunar transfer',mars?'Гелиоцентрический перелёт':'Перелёт к Луне',mars?'Earth and Mars move along their solar orbits. Speed is relative to the Sun.':'Ship follows an elongated ellipse. The Moon moves toward the encounter point.',mars?'Земля и Марс движутся вокруг Солнца. Скорость указана относительно Солнца.':'Ship движется по вытянутому эллипсу. Луна приближается к точке встречи.'],
      [26,'Intercept','Сближение','The dotted circle marks the target’s sphere of influence.','Пунктирная окружность обозначает сферу влияния цели.'],
      [30,'Sphere of influence','Смена системы отсчёта','Speed and altitude now refer to the destination.','Теперь скорость и высота указаны относительно цели.'],
      [33.7,'Periapsis approach','Подход к перицентру','Ship gains speed as it approaches the lowest point of the flyby.','По мере приближения к нижней точке траектории скорость Ship растёт.'],
      [35.5,'Orbit insertion','Захват на орбиту','Retrograde thrust slows Ship to local circular speed.','Тормозной импульс снижает скорость Ship до местной круговой.'],
      [36.6,mars?'Mars orbit':'Lunar orbit',mars?'Орбита Марса':'Орбита Луны',mars?'Ship completes a circular revolution 300 km above Mars.':'Ship completes a circular revolution 100 km above the Moon.',mars?'Ship проходит полный виток на высоте 300 км над Марсом.':'Ship проходит полный виток на высоте 100 км над Луной.'],
      [43,'Orbit established','Орбита подтверждена','One orbit complete. Ship remains in space.','Полный виток завершён. Ship остаётся на орбите.']
    ]);
  }
  const {plan,earth,dir,norm,sub}=TransferOrbit;
  const pi=Math.PI;
  const clamp=x=>Math.max(0,Math.min(x,1));
  const pct=(t,a,b)=>clamp((t-a)/(b-a));
  const ease=x=>x*x*(3-2*x);
  const blend=(a,b,u)=>a+(b-a)*u;
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const number=x=>x.toFixed(2);
  const maps=new Map();
  function getPlan(mode){
    if(!maps.has(mode))maps.set(mode,plan(mode));
    return maps.get(mode);
  }
  const svg=`<g id="fp-space" display="none" mask="url(#fp-falloff)">
    <defs>
      <g id="trip-rock" clip-path="url(#fp-disk)">
        <image class="fp-photo" id="trip-image" x="-1" y="-1" width="2" height="2"/>
        <circle r="1" fill="url(#fp-shade)"/>
      </g>
    </defs>
    <g fill="none" stroke="#777" stroke-width=".85">
      <circle id="trip-ring"/><circle id="trip-inner"/><circle id="trip-outer" stroke-dasharray="2 4"/>
      <circle id="trip-soi" stroke="#bbb" stroke-dasharray="2 3"/>
      <path id="trip-guide" stroke-dasharray="4 5" stroke="#aaa"/>
      <path id="trip-line" stroke="white" stroke-width="1.55"/>
    </g>
    <use id="trip-center" href="#fp-map"/>
    <use id="trip-target" href="#trip-rock"/>
    <use id="trip-home" href="#fp-map"/>
    <circle id="trip-sun" r="9" fill="#fff"/>
    <g id="trip-vehicle"><g transform="translate(-11 0)"><use id="trip-fire" href="#fp-exhaust"/></g><use href="#fp-ship"/></g>
  </g>`;
  const tags=['primary','secondary','origin','frame'];
  const overlay='<div id="trip-tags" hidden>'+tags.map(name=>'<span id="trip-'+name+'" class="fp-caption middle"></span>').join('')+'</div>';
  function bind(mode,ru){
    const m=getPlan(mode),{mars,body,arrival,escape}=m;
    const target=mars?(ru?'Марс':'Mars'):(ru?'Луна':'Moon');
    const home=ru?'Земля':'Earth',sun=ru?'Солнце':'Sun';
    const km=ru?' км':' km',speedUnit=km+(ru?'/с':'/s');
    const el=name=>document.getElementById('trip-'+name);
    const group=document.getElementById('fp-space');
    const fields=['alt','speed','burn'].map(id=>[document.getElementById('fp-'+id+'-label'),document.getElementById('fp-'+id)]);
    const put=(element,value)=>{if(element.textContent!==value)element.textContent=value;};
    const show=(node,flag)=>node.style.display=flag?'':'none';
    const circle=(name,x,y,r)=>{
      const node=el(name);
      node.setAttribute('cx',x);node.setAttribute('cy',y);node.setAttribute('r',r);
    };
    const position=(name,x,y,scale)=>el(name).setAttribute('transform','translate('+x+' '+y+') scale('+scale+')');
    const mark=(name,label,x,y)=>{
      const node=el(name);
      put(node,label);node.style.left=Math.max(60,Math.min(580,x))/6.4+'%';node.style.top=Math.max(15,Math.min(294,y))/3.1+'%';
    };
    el('image').setAttribute('href',mars?'images/mars.jpg':'images/moon.jpg');
    const parkRadius=earth.radius+earth.alt,goal=body.radius+body.alt;
    const parkSpan=2.62*parkRadius/norm(m.park(0).v);
    const moonExit=5400;
    const handoff=mars?0:moonExit;
    const cruiseTime=t=>handoff+(m.dt-handoff)*pct(t,20,30);
    const outboundTime=u=>escape?escape.span*u**3:moonExit*u**2;
    const inboundTime=u=>-arrival.span*(1-u)**3;
    const parkTime=t=>parkSpan*ease(pct(t,13,16));
    // Patched conics use instantaneous velocity changes. The two short display
    // windows illustrate the impulse without adding cruise time to the orbit.
    function elapsed(t){
      if(t<16)return parkTime(t);
      const start=parkSpan;
      if(t<17)return start;
      if(t<20)return start+outboundTime(pct(t,17,20));
      if(t<30)return start+(escape?.span||0)+cruiseTime(t);
      if(t<36.6)return start+m.duration+inboundTime(pct(t,30,35.5));
      return start+m.duration+m.period*pct(t,36.6,43);
    }
    const wideX=mars?320:158,wideY=mars?155:239,wideScale=(mars?138:246)/body.orbit;
    const globalPoint=([a,b])=>[wideX-wideScale*a,wideY-wideScale*b];
    const departureCenter=globalPoint(m.origin(0).p),arrivalCenter=globalPoint(m.target(m.dt).p);
    const initialAngle=.435-pi/2-dir(m.park(-parkSpan).p);
    const sunHeading=dir(m.coast(m.dt).v);
    const outerOrigin=globalPoint(m.origin(0).p);
    const cruiseScale=mars?7:15;
    const shipHeading=dir(arrival.edge.v);
    const points=(fn,count=240)=>Array.from({length:count+1},(_,i)=>fn(i/count).p);
    const outbound=points(u=>escape?escape.at(escape.span*u**3):m.coast(moonExit*u**2));
    const inbound=points(u=>arrival.at(-arrival.span*(1-u)**3));
    const transit=points(u=>m.coast(u*m.dt));
    const orbit=points(u=>m.captured(u*m.period));
    const parking=points(u=>m.park((u-1)*parkSpan));
    const strip=(ps,project)=>ps.map(p=>project(p).map(number).join(' '));
    circle('outer',wideX,wideY,wideScale*body.orbit);
    circle('inner',mars?wideX:outerOrigin[0],mars?wideY:outerOrigin[1],mars?norm(m.origin(0).p)*wideScale:19);
    circle('sun',wideX,wideY,9);
    show(el('sun'),mars);
    let segment;
    function draw(t,chapter,still){
      const cruise=t>=20&&t<30,destination=t>=30,park=t<17,final=t>=36.6;
      const frame=cruise?'wide':destination?'destination':'earth';
      if(segment!==frame){
        segment=frame;
        show(el('center'),!cruise);
        show(el('ring'),!cruise);
        el('center').setAttribute('href',destination?'#trip-rock':'#fp-map');
        for(const key of tags)put(el(key),'');
      }
      group.removeAttribute('display');el('tags').hidden=false;
      // Keep the overview visible behind a continuous local zoom.
      const wide=ease(pct(t,18.75,20))*(1-ease(pct(t,30,31.25)));
      const local=1-wide;
      const seconds=cruiseTime(t);
      const targetState=m.target(seconds);
      if(wide>0){
        const [tx,ty]=globalPoint(targetState.p),[hx,hy]=globalPoint(m.origin(seconds).p);
        circle('soi',tx,ty,Math.max(14,norm(arrival.edge.p)*wideScale));
        position('target',tx,ty,9);
        position('home',hx,hy,cruiseScale);
        mark('secondary',target,tx+(mars?57:80),ty-16);
        mark('origin',home,hx-56,hy+10);
        if(mars)mark('frame',sun,wideX,wideY+23);
      }
      for(const key of ['soi','outer','inner','sun','secondary','origin','frame'])el(key).style.opacity=wide;
      el('home').style.opacity=t>=20?wide:0;
      el('target').style.opacity=t<30?wide:0;
      el('primary').style.opacity=local;
      const inv=1000;
      let state,track,u,project,orientation,throttle=0,distance,dv,ref;
      if(cruise){
        u=seconds/m.dt;state=m.coast(seconds);track=transit;
        project=globalPoint;
        ref=mars?sun:home;
        orientation=dir(state.v)+pi;
        distance=norm(sub(targetState.p,state.p))-body.radius;
      }else{
        const r=destination?goal:parkRadius,bodyRadius=destination?body.radius:earth.radius;
        ref=destination?target:home;
        if(park){
          u=parkTime(t)/parkSpan;
          state=m.park((u-1)*parkSpan);track=parking;
          if(t>=16)dv=norm(m.injection)*pct(t,16,17);
          orientation=dir(state.v)+ease(pct(t,15,16))*wrap(dir(m.injection)-dir(m.park(0).v));
          throttle=Math.sin(pi*pct(t,16,17));
        }else if(!destination){
          u=pct(t,17,20);track=outbound;
          state=escape?escape.at(escape.span*u**3):m.coast(moonExit*u**2);
          orientation=dir(state.v);
        }else if(!final){
          u=pct(t,30,35.5);track=inbound;
          state=arrival.at(-arrival.span*(1-u)**3);
          orientation=dir(state.v)+pi*ease(pct(t,34,35.5))+wrap(sunHeading-shipHeading)*(1-ease(pct(t,30,31)));
          throttle=Math.sin(pi*pct(t,35.5,36.6));
          if(u===1)dv=norm(m.brake)*pct(t,35.5,36.6);
        }else{
          u=pct(t,36.6,43);track=orbit;state=m.captured(u*m.period);
          orientation=dir(state.v)+pi*(1-ease(pct(t,36.6,37.7)));
        }
        // Project both sides of each sphere crossing into the same camera
        // basis before handing the ship to the next reference frame.
        const radius=norm(state.p);
        const zoom=destination?1-ease(pct(t,30,32)):ease(pct(t,18,20));
        const anchor=destination?arrivalCenter:departureCenter;
        const cx=blend(320,anchor[0],zoom),cy=blend(155,anchor[1],zoom);
        const localRadius=blend(130.56,123,ease(pct(t,13,15)));
        const scale=blend(localRadius/radius,wideScale,zoom);
        const angle=destination?pi:initialAngle+wrap(pi-initialAngle)*ease(pct(t,17,20));
        const c=Math.cos(angle),s=Math.sin(angle);
        project=([a,b])=>[cx+(a*c-b*s)*scale,cy+(a*s+b*c)*scale];
        orientation+=angle;
        if(!destination&&mars)orientation+=zoom*wrap(dir(m.coast(0).v)-dir(escape.edge.v));
        distance=radius-bodyRadius;
        const adjusted=blend(.75*parkRadius/earth.radius,.9,ease(pct(t,13,15)));
        const icon=destination?9:mars?7:15;
        position('center',cx,cy,blend(Math.max(6,bodyRadius*localRadius/radius*adjusted),icon,zoom));
        circle('ring',cx,cy,scale*r);
        mark('primary',ref,99,157);
      }
      const frameFade=cruise?1:1-.78*(1-local);
      el('ring').style.opacity=frameFade;
      const pathFade=still?1:Math.min(...[17,20,30,36.6].map(at=>ease(clamp(Math.abs(t-at)*2))));
      el('guide').style.opacity=el('line').style.opacity=frameFade*pathFade;
      const xy=project(state.p),line=strip(track,project);
      el('guide').setAttribute('d','M'+line.join('L'));
      el('line').setAttribute('d','M'+line.slice(0,1+Math.floor(u*(track.length-1))).join('L')+'L'+xy);
      const deg=orientation*180/pi;
      const size=.84+.26*ease(pct(t,13,14))-.33*ease(pct(t,18,20))+.33*ease(pct(t,30,32));
      el('vehicle').setAttribute('transform','translate('+xy+') rotate('+deg+') scale('+size+')');
      el('fire').setAttribute('transform','scale('+throttle+')');
      const v=norm(state.v)+(dv||0)*(destination?-1:1);
      const range=distance>=1e6?(distance/1e6).toFixed(2)+(ru?' млн':' M'):Math.round(distance).toLocaleString(ru?'ru':'en');
      const data=[
        [cruise?(ru?'До цели':'To target'):(ru?'Высота':'Altitude'),range+km],
        [(ru?'Скорость · ':'Speed · ')+ref,v.toFixed(3)+speedUnit],
        dv!==undefined?['Δv',Math.round(dv*inv)+(ru?' м/с':' m/s')]:
          final||park?[ru?'Период':'Period',FlightProfile.periodLabel(final?m.period:FlightProfile.period)]:
          [ru?'Перелёт':'Transfer',(m.duration/86400).toFixed(2)+(ru?' сут':' d')]
      ];
      fields.forEach(([label,value],i)=>{put(label,data[i][0]);put(value,data[i][1]);});
      put(document.getElementById('ship-phase'),chapter[ru?2:1]);
      put(document.getElementById('booster-phase'),ru?'Посадка':'Landed');
    }
    function hide(){group.setAttribute('display','none');el('tags').hidden=true;}
    return {draw,hide,elapsed};
  }
  return {chapters,svg,overlay,bind};
})();
