'use strict';
// Browser acceptance against a temporary static mirror at the Pages subpath.
// A throwaway profile is needed for Chrome's installability check.
const http=require('node:http');
const fs=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const log=require('./flight-log');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webmanifest':'application/manifest+json',
  '.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp'};
const server=http.createServer(async(req,res)=>{
  const name=req.url.split('?')[0].replace(/^\/InSpace\//,'')||'index.html';
  const type=types[path.extname(name)];
  if(!type||!/^([a-z]+\/)?[A-Za-z0-9._-]+$/.test(name)){res.writeHead(404);return res.end();}
  try{
    const data=await fs.readFile(path.join(__dirname,name));
    res.writeHead(200,{'Content-Type':type});res.end(data);
  }catch{res.writeHead(404);res.end();}
});
async function run(){
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+server.address().port+'/InSpace/';
  const ctx=await chromium.launchPersistentContext('',{channel:'chrome',headless:true,
    viewport:{width:1280,height:840},reducedMotion:'reduce',locale:'ru-RU',timezoneId:'Asia/Yekaterinburg'});
  const errors=[];
  try{
    const p=await ctx.newPage();
    p.setDefaultTimeout(5000);
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
    p.on('dialog',d=>d.accept());
    await p.addInitScript(()=>localStorage.setItem('inspace_lang','ru'));
    const visit=async route=>{await p.goto(base+route,{waitUntil:'domcontentloaded'});};
    const draft=()=>p.evaluate(()=>JSON.parse(localStorage.getItem(FlightLog.storageKey))?.rows);
    const text=sel=>p.locator(sel).innerText();
    await visit('#schedule');
    await p.waitForFunction(()=>document.documentElement.dataset.offlineReady&&navigator.serviceWorker.controller);
    const cdp=await ctx.newCDPSession(p);
    assert.deepEqual((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors,[]);
    assert.equal(await p.evaluate(()=>navigator.serviceWorker.controller.scriptURL),base+'sw.js');
    assert.equal(await p.evaluate(()=>document.querySelector('#refine').offsetHeight<100),true);
    console.log('PASS manifest, installability and project scope');
    await p.click('#toggle-filter');
    await p.fill('#f-from','2026-03-19');await p.fill('#f-to','2026-03-21');
    await p.selectOption('#f-family','sunorbit');
    await p.selectOption('#f-version',JSON.stringify(['sunorbit','V2.2']));
    await p.selectOption('#f-site','Vandenberg (RSS)');
    await p.selectOption('#f-landing','true');
    await p.fill('#sch-search','SN7');
    assert.equal(await p.locator('.launch-row').count(),0); // SN7 has no recorded site
    await p.selectOption('#f-site','');
    await p.locator('#sch-tabs button').filter({hasText:'Успешные'}).click();
    assert.equal(await p.locator('.launch-row').count(),2);
    await p.click('#view-save');await p.fill('#view-title','SN7 / 03');await p.click('#view-confirm');
    const link=p.url();assert.match(link,/schedule\/success\?/);
    await p.evaluate(()=>{navigator.clipboard.writeText=async url=>window.copied=url;});
    await p.click('#view-copy');assert.equal(await p.evaluate(()=>window.copied),link);
    await p.click('#reset-filter');await p.reload();
    await p.click('#views a');await p.waitForURL(link);
    assert.equal(await p.locator('.launch-row').count(),2);
    await p.reload();assert.equal(await p.inputValue('#sch-search'),'SN7');
    await p.click('#views button');assert.equal(await p.locator('#views a').count(),0);
    console.log('PASS combined filters, saved views, clipboard, deep links');
    await p.click('#find-any');
    await p.fill('#global-search','sunoribt sn68');
    await p.locator('#hits a[href^="#flight"]').first().click();await p.waitForSelector('#spec-bd.active');
    await p.click('#part-links a');await p.waitForSelector('#explore .stats-line');
    assert.match(await text('#explore'),/SN68/);
    await p.goBack();await p.waitForSelector('#spec-bd.active');
    await visit('#search?q=SN63');await p.locator('#hits a[href^="#vehicles/versions"]').first().click();
    await p.waitForSelector('#ver-host');assert.match(await text('#ver-host'),/SN63/);
    await visit('#search?q=Precision');assert.ok(await p.locator('#hits a[href^="#news/"]').count());
    await visit('#analytics');await p.waitForSelector('#estimate b');
    assert.match(await text('#estimate'),/13\/13/);
    await p.selectOption('#estimate-family','sunpower');assert.equal(await p.locator('#estimate b').count(),0);
    await p.selectOption('#estimate-family','sunorbit');
    await p.selectOption('#estimate-version',JSON.stringify(['sunorbit','V8.0']));
    assert.match(await text('#estimate'),/1\/1/);
    console.log('PASS fuzzy search, version target, stage pages and reliability');
    await visit('editor.html');await p.waitForSelector('#rows button');
    assert.equal(await p.locator('#issues button').count(),2);
    await p.fill('#filter','SN7');
    await p.check('#select-visible');
    await p.fill('#batch-site','TEST PAD');
    await p.selectOption('#batch-status','Cancelled');
    await p.click('#apply-batch');assert.match(await text('#batch-message'),/посадки/);
    assert.equal(await draft(),undefined);
    await p.selectOption('#batch-status','');await p.fill('#batch-shift','15');
    await p.click('#apply-batch');
    assert.equal((await draft()).filter(x=>x.site==='TEST PAD').length,2);
    await p.click('#undo');assert.equal((await draft()).filter(x=>x.site==='TEST PAD').length,0);
    await p.click('#redo');await p.reload();
    await p.fill('#filter','SN7');await p.locator('#rows button').first().click();
    await p.click('#history summary');await p.locator('#revisions button').last().click();
    assert.equal((await draft()).filter(x=>x.site==='TEST PAD').length,1);
    console.log('PASS transactional batch, undo/redo and per-flight restore after reload');
    const open=sel=>p.locator(sel).evaluate(e=>e.closest('details').open=true);
    await open('#version');await p.fill('[name="spec.mass"]','2000 t');
    await open('#hardware');await p.fill('[name="s1.serial"]','B-101');
    await p.fill('[name="s1.limit"]','12');await p.fill('[name="s1.repair"]','Valve');
    await p.fill('[name="s2.serial"]','S-111');await p.selectOption('[name="s2.landed"]','false');
    await p.click('#save');
    const data=await draft();
    assert.ok(data.filter(x=>x.versionSpecs.mass==='2000 t').length>2);
    assert.equal(data.find(x=>x.hardware)?.hardware.s2.landed,false);
    const download=p.waitForEvent('download');await p.click('#download');
    const exported=log.parse(await fs.readFile(await (await download).path(),'utf8'));
    assert.deepEqual(exported,data);
    await visit('?preview=1#stages');
    await p.locator('#parts a').filter({hasText:'B-101'}).click();await p.waitForSelector('#explore .stats-line');
    assert.match(await text('#explore'),/11 \/ 12/);assert.match((await text('#explore')).toLowerCase(),/valve/);
    await visit('#stages');await p.waitForSelector('#parts a');
    assert.doesNotMatch(await text('#parts'),/B-101/);
    console.log('PASS shared specs, stage records, export and isolated preview');
    await visit('editor.html');
    const second=await ctx.newPage();
    await second.goto(base+'editor.html');
    await second.locator('#rows button').first().click();
    await second.fill('[name="site"]','CONFLICT');
    await p.fill('[name="rocket"]','Test vehicle SN900');
    await p.fill('[name="date"]','2035-09-10T07:00');
    await open('#version');
    await p.selectOption('#version',JSON.stringify(['sunorbit','V2.2']));
    assert.equal(await p.inputValue('[name="spec.mass"]'),'2000 t');
    await p.click('#save');
    const added=(await draft()).at(-1);
    assert.equal(added.rocket,'Test vehicle SN900');
    await second.click('#save');
    assert.match(await second.innerText('#result'),/другой вкладке/);
    await second.close({runBeforeUnload:false});
    await visit('index.html?preview=1#flight/'+log.flightId(added));
    await p.waitForSelector('#m-ai .model');
    assert.equal(await p.locator('#m-ai .model').count(),2);
    console.log('PASS new linked flight, concurrent draft protection and planned forecast');
    await p.setViewportSize({width:320,height:740});
    for(const route of ['#schedule?site=Vandenberg+%28RSS%29','#analytics','#search?q=SunOrbit','#stages','#vehicles','editor.html']){
      await visit(route);
      for(const lang of route==='editor.html'?['ru']:['ru','en','de','fr','zh','pt','es','hi','pl','ja','af','hu']){
        if(route!=='editor.html')await p.evaluate(code=>setLang(code),lang);
        const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
        assert.equal(overflow,0,'Horizontal overflow '+route+' '+lang+' '+overflow);
      }
    }
    console.log('PASS 320px layout across 12 locales and editor');
    await ctx.setOffline(true);
    for(const [route,selector] of [['','#feature-name'],['#schedule','.launch-row'],['#search?q=SN68','#hits a'],
      ['#analytics','#estimate b'],['editor.html','#rows button'],['index.html?preview=1#stages','#parts a']]){
      console.log('Offline /InSpace/'+route);
      await visit(route);await p.reload({waitUntil:'domcontentloaded'});await p.waitForSelector(selector);
    }
    assert.match(await text('#parts'),/B-101/);
    console.log('PASS offline reload of site, journal, analytics, search, editor and preview');
    assert.deepEqual(errors,[]);
  }finally{await ctx.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
