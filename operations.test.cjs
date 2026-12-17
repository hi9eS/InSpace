'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const test=require('node:test');
const log=require('./flight-log');
const ops=require('./operations');
const rows=log.parse(fs.readFileSync(path.join(__dirname,'flights.js'),'utf8'));
const r=rows.find(x=>x.versionSpecs&&x.status==='Success');
const flight=(delta={})=>({...r,status:'Success',landing:true,date:'2020-05-01 10:00',...delta});

test('export is canonical, linked by family, and never collapses different revisions',()=>{
  const base=flight({versionId:'V1'});
  const other=flight({rocket:'Other',versionId:'V1',nameId:'newfamily'});
  const list=[base,other,flight({rocket:'Copy',versionId:'V1'})];
  const pack=log.pack(list);
  assert.equal(pack.versions.length,2);
  assert.ok(!pack.rows[0].versionSpecs.mass);
  assert.deepEqual(log.unpack(JSON.parse(JSON.stringify(pack))),list);
  const updated=ops.update(list,0,{...base,versionSpecs:{...base.versionSpecs,mass:'100 t'}});
  assert.equal(updated[2].versionSpecs.mass,'100 t');
  assert.equal(updated[1].versionSpecs.mass,other.versionSpecs.mass);
  const restored=ops.restore(updated,0,base);
  assert.notEqual(restored[0].versionId,restored[2].versionId);
  assert.equal(restored[0].versionSpecs.mass,base.versionSpecs.mass);
  assert.equal(restored[2].versionSpecs.mass,'100 t');
  assert.equal(ops.changes(updated,restored).length,1);
  assert.throws(()=>ops.setVersion(base,other),/versionId/);
  pack.versions.pop();assert.throws(()=>log.unpack(pack),/versionId/);
  const old=list.map(({versionId,...row})=>row);
  old[2].versionSpecs={...old[2].versionSpecs,mass:'200 t'};
  const normalized=log.linked(old);
  assert.ok(log.sameBase(JSON.stringify(old),log.pack(normalized)));
  assert.ok(!log.sameBase(JSON.stringify(old.slice(1)),log.pack(normalized)));
  assert.notEqual(normalized[0].versionId,normalized[2].versionId);
  assert.deepEqual(log.parse(log.serialize(normalized)),normalized);
});

test('shape, invalid dates, impossible phases and conflicting outcomes',()=>{
  assert.throws(()=>log.validate([flight({date:'2026-02-30 11:00'})]));
  assert.throws(()=>log.validate([flight({hardware:{s1:{serial:'<script>'}}})]));
  assert.throws(()=>log.validate([flight({hardware:{s1:{serial:'B',limit:-1}}})]));
  for(const delta of [{status:'Cancelled'},{phases:{land:'F'}},{phases:{maxq:'1:25',sep:'0:59'}},
    {versionSpecs:{...r.versionSpecs,mass:'-45 t'}}]){
    assert.ok(ops.audit([flight(delta)]).some(issue=>issue.error));
  }
  assert.ok(ops.audit([flight({durationMin:2,phases:{land:'2:01'}})]).some(issue=>!issue.error));
  assert.ok(ops.audit([flight({date:'2035-01-01 10:00'})],Date.parse('2026-01-01')).some(issue=>issue.text.includes('будущей')));
});

test('separate stage histories count flown attempts, repairs and limits',()=>{
  const hardware={s1:{serial:'B08',limit:8,repair:'Pump'},s2:{serial:'B08',landed:false}};
  const list=[flight({hardware}),flight({date:'2020-05-02 10:00',landing:null,hardware:{s1:{serial:'b08'}}}),
    flight({date:'2020-05-03 10:00',status:'Cancelled',landing:null,hardware:{s1:{serial:'B08'}}}),flight({nameId:'other',hardware})];
  const parts=ops.passports(list),first=parts.find(p=>p.nameId===r.nameId&&p.slot==='s1');
  assert.equal(parts.length,4);
  assert.deepEqual([first.flights,first.landings,first.attempts,first.repairs,first.limit],[2,1,1,1,8]);
  assert.equal(parts.find(p=>p.slot==='s2').landings,0);
  assert.ok(ops.parts(flight({vehicle:'A SN45'}))[0].inferred);
  assert.deepEqual(log.parse(log.serialize(list)),list);
});

test('Bayesian interval, unknown landings, future missions and zero data',()=>{
  const now=Date.parse('2021-01-01');
  const list=[flight(),flight({landing:null,status:'RUD'}),flight({date:'2030-01-01 00:00'}),
    flight({status:'SCRUB'}),flight({status:'Cancelled'}),flight({status:'Planned'})];
  const {mission,landing}=ops.reliability(list,now);
  assert.equal(mission.p,.5);assert.equal(mission.n,2);
  assert.equal(landing.n,1);assert.equal(landing.p,2/3);
  assert.ok(Math.abs(landing.low-Math.sqrt(.025))<1e-9);
  assert.ok(Math.abs(landing.high-Math.sqrt(.975))<1e-9);
  assert.deepEqual(ops.reliability([],now),{landing:null,mission:null});
  const large=ops.reliability(Array(10000).fill(flight()),now);
  assert.ok(large.mission.low>.999&&large.mission.high<1);
});

test('search accepts a transposition or missing character but no serial substitution',()=>{
  for(const q of ['sunoribt','sunorit','sunorbitt','sunorbat sn68'])assert.ok(Number.isFinite(ops.score(q,'SunOrbit SN68')));
  assert.equal(ops.score('sn69','SN68'),Infinity);
  assert.equal(ops.score('v2.2','v2.4'),Infinity);
});
test('date bounds use the displayed local day and filters compose',()=>{
  const dateObj=new Date(2026,1,28,23,59);
  const row=flight({dateObj,site:'A'});
  const f={family:row.nameId,from:'2026-02-28',to:'2026-02-28',version:log.versionKey(row),site:'A',landing:'true'};
  assert.ok(ops.matches(row,f));
  for(const change of [{family:'none'},{version:'none'},{from:'2026-03-01'},{to:'2026-02-27'},{site:'B'},{landing:'false'}])
    assert.equal(ops.matches(row,{...f,...change}),false);
});
