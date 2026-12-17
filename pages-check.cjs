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
  '.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp'};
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
    p.setDefaultNavigationTimeout(30000);
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
    p.on('dialog',d=>d.accept());
    await p.addInitScript(()=>localStorage.setItem('inspace_lang','ru'));
    const visit=async route=>{await p.goto(base+route,{waitUntil:'domcontentloaded'});};
    const text=sel=>p.locator(sel).innerText();
    await visit('flights.js');
    const oldCache='inspace:'+base+':v1';
    await p.evaluate(async ({base,oldCache})=>{
      const legacy=await caches.open(oldCache);
      await legacy.put(base+'editor.html',new Response('old page'));
      await caches.open('other-app');
    },{base,oldCache});
    await visit('#schedule');
    await p.waitForFunction(()=>document.documentElement.dataset.offlineReady&&navigator.serviceWorker.controller,null,{timeout:30000});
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
    await p.waitForFunction(()=>document.querySelector('#sch-search')?.value==='SN7');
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
    await visit('');
    await p.waitForSelector('#traj-svg-wrap svg');
    async function resize(width,height){
      await p.setViewportSize({width,height});
      // Chrome updates innerWidth before recomputing viewport units in a persistent context.
      await p.waitForFunction(([w,h])=>innerWidth===w&&innerHeight===h&&
        parseFloat(getComputedStyle(document.querySelector('#feature')).minHeight)===(w>880?Math.min(h,960):0),[width,height]);
    }
    for(const [width,height] of [[960,660],[1366,768],[2560,1080]]){
      await resize(width,height);
      const bounds=await p.evaluate(()=>{
        const rect=selector=>document.querySelector(selector).getBoundingClientRect();
        return [rect('#feature').height,rect('.feature-body').right,rect('.traj-card').left,rect('.traj-card').width];
      });
      assert.ok(bounds[0]<=height+1 && bounds[1]<bounds[2] && bounds[3]<900,'Home layout '+width+' '+bounds);
    }
    await resize(320,740);
    const clocks=await p.evaluate(()=>{
      const sample={...launches[0],status:'Planned',watchUrl:'',dateObj:new Date(Date.now()+98130000)};
      sample.endObj=new Date(+sample.dateObj+600000);
      launches.push(sample);
      window.refreshFeature();
      window.__missionTick();
      const digits=selector=>Array.from(document.querySelectorAll(selector+' .cd-num'),node=>node.textContent);
      const result=[digits('#feature-timer'),digits('#cd-timer'),document.documentElement.scrollWidth];
      renderMissionClock(document.querySelector('#feature-timer'),59);
      result.push(digits('#feature-timer'));
      launches.pop();
      window.refreshFeature();
      window.__missionTick();
      return result;
    });
    assert.deepEqual(clocks,[['01','03','15','30'],['01','03','15','30'],320,['00','00','00','59']]);
    await resize(1280,840);
    console.log('PASS responsive home, shared countdown, minute rollover');
    assert.equal(await p.locator('.traj-card input,#fp-tower').count(),0);
    assert.equal(await p.locator('.traj-data strong').count(),3);
    assert.equal(await text('#traj-speed'),'2×');
    await p.click('#traj-speed');
    assert.equal(await text('#traj-speed'),'4×');
    await p.reload();
    assert.equal(await text('#traj-speed'),'4×');
    await p.click('#traj-speed');
    assert.equal(await text('#traj-speed'),'1×');
    await p.click('#traj-speed');
    assert.equal(await text('#traj-speed'),'1:1');
    await p.click('#traj-speed');
    for(const [id,count] of [['suborbital',17],['orbital',24],['moon',23],['mars',23]]){
      await p.click('#'+id);
      const result=await p.evaluate(()=>{
        const seen=new Set(),next=document.getElementById('fp-next'),prev=document.getElementById('fp-prev');
        for(let i=0;i<30;i++){
          const host=document.getElementById('traj-svg-wrap');
          if(/NaN|Infinity/.test(host.innerHTML))throw Error('Non-finite trajectory');
          seen.add(document.getElementById('fp-chapter').textContent);
          if(next.disabled)break;
          next.click();
        }
        const altitude=document.getElementById('fp-alt').textContent;
        for(let i=0;i<30&&!prev.disabled;i++)prev.click();
        return [seen.size,altitude,prev.disabled];
      });
      assert.equal(result[0],count,id);
      assert.equal(result[2],true);
      if(id==='moon'||id==='mars')assert.equal(parseInt(result[1]),id==='moon'?100:300);
    }
    console.log('PASS forward and back through all 87 chapters and 1:1 mode');
    await p.click('#orbital');
    await p.waitForSelector('#fp-path-transfer',{state:'attached'});
    assert.equal(await p.getAttribute('#orbital','aria-pressed'),'true');
    await p.keyboard.press('ArrowLeft');
    assert.equal(await p.getAttribute('#suborbital','aria-pressed'),'true');
    await p.hover('#mp-meta');
    assert.ok(await p.locator('.mp-mc').evaluateAll(nodes=>nodes.every(n=>getComputedStyle(n).backgroundColor==='rgba(0, 0, 0, 0)')));
    await p.click('#feature-details');
    await p.waitForSelector('#spec-bd.active');
    await p.click('.spec-stages summary');
    const top=()=>p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
    const bottom=()=>p.waitForFunction(()=>scrollY>0&&document.querySelector('#spec-stages').getBoundingClientRect().bottom<=innerHeight+1);
    await top();await p.mouse.move(640,590);await p.mouse.wheel(0,1200);await bottom();
    await top();await p.keyboard.press('End');await bottom();
    const latest=await text('#spec-name');
    await p.click('#spec-panel [data-step="-1"]');
    await p.waitForFunction(name=>document.getElementById('spec-name').textContent!==name,latest);
    await p.click('#spec-panel [data-step="1"]');
    await p.waitForFunction(name=>document.getElementById('spec-name').textContent===name,latest);
    await p.setViewportSize({width:390,height:700});
    if(!await p.locator('.spec-stages').evaluate(n=>n.open))await p.click('.spec-stages summary');
    await top();
    await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
    for(const y of [630,520,390,260,150,90,0]){
      const type=y===630?'touchStart':y?'touchMove':'touchEnd';
      await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:y?[{x:210,y}]:[]});
    }
    await p.waitForFunction(()=>scrollY>100);
    await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:false});
    await p.setViewportSize({width:1280,height:840});
    console.log('PASS profile selection, hover, wheel, End, touch and adjacent flights');
    const cacheKeys=await p.evaluate(()=>caches.keys());
    assert.ok(!cacheKeys.includes(oldCache)&&cacheKeys.includes('other-app'));
    const cached=await p.evaluate(async()=>Promise.all((await caches.keys()).map(async key=>
      (await (await caches.open(key)).keys()).map(r=>r.url))));
    assert.doesNotMatch(cached.flat().join(' '),/editor\./i);
    for(const image of ['moon','earth','mars'])assert.ok(cached.flat().includes(base+'images/'+image+'.jpg'));
    for(const file of ['editor.html','editor.js','editor.css']){
      assert.equal((await p.request.get(base+file)).status(),404);
    }
    const manifest=await (await p.request.get(base+'app.webmanifest')).json();
    assert.doesNotMatch(JSON.stringify(manifest),/editor/i);
    await p.evaluate(()=>{
      const rows=FlightLog.unpack(flightRecords);
      rows[0].rocket='PRIVATE TEST';
      localStorage.setItem('inspace.flight-editor.v1',JSON.stringify({base:JSON.stringify(flightRecords),rows}));
    });
    await visit('?preview=1#schedule');
    assert.equal(await p.evaluate(()=>launches.some(l=>l.rocket==='PRIVATE TEST')),false);
    assert.equal(await p.locator('a[href*="editor"],[data-i="flightEditor"],.preview-flag').count(),0);
    await visit('#menu');
    await p.waitForSelector('#site-menu[open]');
    assert.doesNotMatch(await text('#site-menu'),/editor|редактор/i);
    console.log('PASS public-only links, direct paths, draft isolation and cache upgrade');
    await p.setViewportSize({width:320,height:740});
    for(const route of ['','#schedule?site=Vandenberg+%28RSS%29','#analytics','#search?q=SunOrbit','#stages','#vehicles']){
      await visit(route);
      for(const lang of ['ru','en','de','fr','zh','pt','es','hi','pl','ja','af','hu']){
        await p.evaluate(code=>setLang(code),lang);
        const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
        assert.equal(overflow,0,'Horizontal overflow '+route+' '+lang+' '+overflow);
      }
    }
    console.log('PASS 320px layout across 12 locales');
    await ctx.setOffline(true);
    for(const [route,selector] of [['','#feature-name'],['#schedule','.launch-row'],['#search?q=SN68','#hits a'],
      ['#analytics','#estimate b'],['index.html?preview=1#stages','#parts a']]){
      console.log('Offline /InSpace/'+route);
      await visit(route);await p.reload({waitUntil:'domcontentloaded'});await p.waitForSelector(selector);
    }
    await visit('');await p.waitForSelector('#traj-svg-wrap svg');
    assert.equal(await p.locator('a[href*="editor"],.preview-flag').count(),0);
    console.log('PASS offline reload of public pages');
    assert.deepEqual(errors,[]);
  }finally{await ctx.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
