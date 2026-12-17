'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const test=require('node:test');
const log=require('./flight-log.js');
const source=fs.readFileSync(path.join(__dirname,'flights.js'),'utf8').replace(/\r\n/g,'\n');
const rows=log.parse(source);

test('editor exports all fields, preserving types and ordering',()=>{
  assert.deepEqual(log.parse(log.serialize(rows)),rows);
  assert.equal(new Set(rows.map(log.flightId)).size,rows.length);
  assert.ok(rows.every(l=>Number.isFinite(+log.withDates(l).endObj)));
});
test('UTC+5 dates, fractional minutes and broadcast window',()=>{
  const planned=log.withDates({...rows[0],date:'2026-03-07 02:15',durationMin:1.9,
    status:'Planned',showWatchMin:30,watchUrl:'https://example.org/'});
  assert.equal(planned.dateObj.toISOString(),'2026-03-06T21:15:00.000Z');
  assert.equal(planned.endObj-planned.dateObj,114000);
  assert.equal(log.watchable(planned,planned.dateObj-1800001),false);
  assert.equal(log.watchable(planned,planned.dateObj-1800000),true);
});
test('optional launch seconds survive round trips and respect the UTC+5 date boundary',()=>{
  const entry={...rows[0],date:'2027-01-01 00:01:37'};
  const [record]=log.parse(log.serialize([entry]));
  assert.equal(log.withDates(record).dateObj.toISOString(),'2026-12-31T19:01:37.000Z');
  for(const date of ['2027-01-01 00:01:60','2027-01-01 24:00:00','2027-01-01 00:01:3'])
    assert.throws(()=>log.validate([{...entry,date}]),/date/);
});
test('invalid input, duplicate flights and executable content are rejected',()=>{
  const row=rows[0];
  for(const delta of [{date:'2026-02-29 12:00'},{watchUrl:'javascript:void(0)'},{rocket:'<img>'},
    {phases:{land:'2:60'}},{nameId:'constructor'},{durationMin:0},{status:'Unknown'},{landing:1}]){
    assert.throws(()=>log.validate([{...row,...delta}]));
  }
  assert.throws(()=>log.validate([row,row]),/duplicate/);
  assert.throws(()=>log.parse(source+'console.log(123);'));
  assert.equal(log.link('<iframe src="https://youtube.com/embed/abcdefghijk"></iframe>'),'https://youtube.com/embed/abcdefghijk');
});
test('Russian mission names produce distinct URL components',()=>{
  const a=log.flightId({...rows[0],rocket:'Полёт 1'});
  const b=log.flightId({...rows[0],rocket:'Старт 1'});
  assert.notEqual(a,b);
  assert.equal(new URL('https://example.org/#flight/'+a).hash,'#flight/'+a);
});
