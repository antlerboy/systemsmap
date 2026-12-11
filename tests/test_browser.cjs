'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve('dist'),out=path.resolve('test-results/calendar');
const base={organiser:'Synthetic organiser',organisationIds:['example'],description:'Synthetic fixture, not a real event.',format:'online',country:'',location:'Online',audienceCountries:[],audienceRegions:[],language:'English',topics:['systems'],notes:[],updatedAt:'2026-12-01T12:00:00Z',lastSeen:'2026-12-01T12:00:00Z',sequence:2,url:'https://example.org/event',access:'Fixture only',price:'Not applicable',sources:[{name:'Synthetic fixture',url:'https://example.org/'}]};
const events=[
 {...base,id:'synthetic-midnight',title:'Synthetic midnight workshop',start:'2027-06-01T00:30:00+02:00',end:'2027-06-01T02:00:00+02:00',timezone:'Europe/Berlin',calendarEligible:true,allDay:false},
 {...base,id:'synthetic-unknown',title:'Synthetic unknown time zone',start:'2027-06-02T10:00:00',end:'2027-06-02T11:00:00',timezone:null,calendarEligible:false,allDay:false},
 {...base,id:'synthetic-all-day',title:'Synthetic two-day meeting',start:'2027-06-01',end:'2027-06-03',timezone:null,calendarEligible:true,allDay:true}
];
const fixtures={
 '/data/events.json':{generatedAt:new Date().toISOString(),events},
 '/data/sources.json':{sources:[{id:'example',name:'Synthetic organiser',url:'https://example.org/',status:'ok',message:'Synthetic fixture only',events:3,region:'Synthetic',errors:[]}]},
 '/data/feeds.json':[{id:'all',name:'All synthetic events',events:2}]
};
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.geojson':'application/json','.svg':'image/svg+xml'};
const server=http.createServer(async(req,res)=>{
 try{
  const pathname=new URL(req.url,'http://localhost').pathname;
  if(fixtures[pathname]){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(fixtures[pathname]));return;}
  const requested=pathname==='/events/analytics.js'?'/analytics.js':pathname;
  const file=path.resolve(root,'.'+(requested.endsWith('/')?requested+'index.html':requested));
  if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
  const data=await fs.readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});res.end(data);
 }catch{res.writeHead(404);res.end('Not found');}
});
(async()=>{
 await fs.mkdir(out,{recursive:true});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch();
 const evidence=[];
 try{
  for(const width of [1365,390]){
   const context=await browser.newContext({viewport:{width,height:900},timezoneId:'Europe/London',acceptDownloads:true});
   await context.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(origin+'/?period=all');
   await page.waitForFunction(()=>document.querySelector('#count').textContent==='3 events');
   await page.selectOption('#period','all');
   assert.match(await page.locator('#export-status').textContent(),/^2 of 3 events can be downloaded\. 1 excluded/);
   assert.equal(await page.locator('#export').getAttribute('aria-describedby'),'export-status');
   assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'),'https://transduction.systems/events/');
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No horizontal overflow at '+width);
   await page.screenshot({path:path.join(out,'events-'+width+'.png'),fullPage:true});
   await page.locator('#q').fill('Synthetic midnight');
   await page.waitForFunction(()=>document.querySelector('#count').textContent==='1 event');
   assert.match(await page.locator('.event-card .event-meta').first().textContent(),/31 May 2027.*1 Jun.*01:00/);
   await page.locator('#q').focus();await page.keyboard.press('Tab');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'period');
   await page.locator('#export').focus();
   const downloadPromise=page.waitForEvent('download');await page.keyboard.press('Enter');
   const download=await downloadPromise;
   const calendar=(await fs.readFile(await download.path(),'utf8')).replace(/\r\n /g,'');
   assert(calendar.includes('DTSTART:20270531T223000Z'));
   assert(calendar.includes('DTEND:20270601T000000Z'));
   assert(calendar.includes('LAST-MODIFIED:20261201T120000Z'));
   assert(calendar.includes('UID:synthetic-midnight@systemsmap.antlerboy.com'));
   await page.locator('#q').fill('Synthetic unknown');
   assert(await page.locator('#export').isDisabled());
   assert.match(await page.locator('#export-status').textContent(),/^0 of 1/);
   await page.locator('#q').fill('Synthetic two-day');
   assert.match(await page.locator('.event-card .event-meta').first().textContent(),/1 Jun 2027.*2 Jun 2027/);
   const d2=page.waitForEvent('download');await page.locator('#export').click();
   const allDay=await fs.readFile(await (await d2).path(),'utf8');
   assert(allDay.includes('DTEND;VALUE=DATE:20270603'));
   assert.deepEqual(errors,[]);
   evidence.push({width,passed:true,flow:'Open, filter, read dates, keyboard-download, check exclusion, and export an all-day event.'});
   await context.close();
  }
  const blocked=await browser.newContext({timezoneId:'Europe/London'});
  await blocked.addInitScript(()=>{URL.createObjectURL=()=>{throw Error('Synthetic blocked download');};});
  await blocked.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
  const blockedPage=await blocked.newPage();await blockedPage.goto(origin+'/?period=all');
  await blockedPage.waitForFunction(()=>document.querySelector('#count').textContent==='3 events');
  await blockedPage.locator('[data-event="synthetic-midnight"]').click();
  await blockedPage.locator('[data-download="synthetic-midnight"]').click();
  assert.match(await blockedPage.locator('#detail-export-status').textContent(),/could not start/);
  assert(await blockedPage.locator('#detail').evaluate(node=>node.open));
  evidence.push({passed:true,flow:'Blocked single-event download explains failure inside the open dialog.'});
  await blocked.close();
  const context=await browser.newContext();
  await context.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.hostname!=='127.0.0.1')return route.abort();
   if(url.pathname==='/data/events.json')return route.fulfill({status:503,body:'Unavailable'});
   return route.continue();
  });
  const page=await context.newPage();await page.goto(origin);
  await page.waitForFunction(()=>document.querySelector('#count').textContent==='Couldn’t load events');
  assert.match(await page.locator('#results').textContent(),/temporarily unavailable/);
  evidence.push({passed:true,flow:'Unavailable event data gives recovery guidance.'});
  await context.close();
  await fs.writeFile(path.join(out,'browser.json'),JSON.stringify(evidence,null,2)+'\n');
  console.log(JSON.stringify(evidence,null,2));
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
