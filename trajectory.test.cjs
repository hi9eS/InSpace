'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {times,sample}=require('./trajectory');
for(const [mode,profile] of Object.entries(times)){
  test(mode+' stays in frame and has continuous staging, camera and elapsed time',()=>{
    let last=null;
    for(let i=0;i<profile.end*100;i++){
      const state=sample(mode,i/100);
      const {x,y,scale}=state.camera;
      const [px,py]=state.ship.p;
      const sx=x+px*scale,sy=y+py*scale;
      assert.ok(sx>12&&sx<628&&sy>12&&sy<298);
      if(last){
        assert.ok(Math.hypot(sx-last.sx,sy-last.sy)<3,'jump at '+i);
        assert.ok(state.data.sec>=last.sec,'clock moved backwards at '+i);
      }
      last={sx,sy,sec:state.data.sec};
    }
  });
  test(mode+' booster returns to the launch pad on legs',()=>{
    const initial=sample(mode,0).booster;
    const final=sample(mode,10.3).booster;
    assert.ok(Math.hypot(final.p[0]-initial.p[0],final.p[1]-initial.p[1])<1e-10);
    assert.equal(final.a,-90);
    assert.equal(final.legs,1);
    assert.equal(final.burn,0);
    const ship=sample(mode,profile.land).ship;
    assert.equal(ship.a,-90);
    assert.equal(ship.burn,0);
    if(mode==='orbital'){
      assert.equal(ship.legs,1);
      assert.equal(ship.p[0],final.p[0]);
    }else{
      assert.equal(ship.phase,'splash');
      assert.equal(ship.p[0],470);
      assert.equal(sample(mode,0).camera.x,sample(mode,profile.land).camera.x);
    }
  });
}
test('retrograde thrust reduces speed before the coast, atmospheric entry and flip',()=>{
  const at=t=>sample('orbital',t);
  const a=at(22.4),b=at(23.25),c=at(26.2);
  const period=require('./trajectory').period;
  assert.equal(Math.round(period),5374);
  assert.ok(a.data.sec-at(13).data.sec>period);
  assert.equal(at(21).ship.phase,'approach');
  assert.equal(at(22.8).ship.phase,'deorbit');
  assert.equal(at(22.8).ship.burn,1);
  assert.equal(b.data.dv,80);
  assert.equal(b.data.sec-a.data.sec,40);
  assert.ok(Math.abs((a.data.v-b.data.v)*1000-80)<.1);
  assert.ok(b.data.h<a.data.h&&Math.abs(c.data.h-100)<.1);
  assert.equal(c.ship.phase,'entry');
  assert.equal(at(29.6).ship.a,0);
  assert.equal(at(29.6).ship.phase,'belly');
  assert.ok(at(31.4).ship.burn>0);
});

test('ballistic coast conserves energy and reaches the interface without thrust',()=>{
  let baseline;
  for(let i=785;i<=1060;i++){
    const {data,ship}=sample('suborbital',i/100);
    const energy=data.v**2/2-398600/(6371+data.h);
    baseline??=energy;
    assert.ok(Math.abs(energy-baseline)<1e-8);
    assert.equal(ship.burn,0);
  }
  assert.equal(sample('suborbital',8.7).data.h,172);
  assert.equal(sample('suborbital',10.6).data.h,100);
});

const transfer=require('./transfer');
for(const destination of ['moon','mars']){
  test(destination+' sphere crossings match velocity and position',()=>{
    const m=transfer.plan(destination),{norm,sub}=transfer;
    const match=(t,center,edge)=>{
      const s=m.coast(t);
      assert.ok(norm(sub(sub(s.p,center.p),edge.p))<1e-4);
      assert.ok(norm(sub(sub(s.v,center.v),edge.v))<1e-8);
    };
    if(m.escape)match(0,m.origin(0),m.escape.edge);
    match(m.dt,m.target(m.dt),m.arrival.edge);
    const energy=s=>norm(s.v)**2/2-m.parent.mu/norm(s.p);
    const baseline=energy(m.coast(0));
    for(let i=0;i<=200;i++)assert.ok(Math.abs(energy(m.coast(m.dt*i/200))-baseline)<1e-8);
  });
  test(destination+' departure and insertion close at the requested orbital radii',()=>{
    const m=transfer.plan(destination),{norm,sub}=transfer;
    const start=m.escape?m.escape.at(0):m.coast(0),park=m.park(0);
    assert.ok(norm(sub(start.p,park.p))<1e-6);
    assert.ok(norm(m.injection)>3&&norm(m.injection)<4);
    const peri=m.arrival.at(0),circle=m.captured(0);
    assert.ok(norm(sub(peri.p,circle.p))<1e-6);
    assert.ok(norm(peri.v)>norm(circle.v));
    assert.ok(norm(sub(m.captured(m.period).p,circle.p))<1e-6);
    assert.ok(Math.abs(norm(circle.p)-m.body.radius-(m.mars?300:100))<1e-6);
  });
}
