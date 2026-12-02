'use strict';
const fs=require('node:fs');
const candidate=fs.readFileSync('dist/app.js','utf8');
const results=(function(){

const Utf8Encoder=TextEncoder;
const Params=URLSearchParams;
const makeHarness=(source)=> {
 const els=new Map(),handlers=new Map(); const el=(s)=>{if(!els.has(s))els.set(s,{value:'',textContent:'',innerHTML:'',hidden:false,addEventListener(t,h){handlers.set(s+':'+t,h)},insertAdjacentHTML(){},querySelector(){return {disabled:false}},reset(){},showModal(){},close(){}});return els.get(s)};
 el('#timezone').value='Europe/London';el('#period').value='all';
 const win={},loc={hostname:'localhost',search:'',pathname:'/',hash:'',href:'http://localhost/'};
 const src=source.replace('  load();','  window.test={when,ics,render,match,icEsc,download,dataBase,setEvents:es=>{events=es;}};');
 new Function('window','document','location','navigator','history','fetch','FormData','setTimeout','URL','Blob','TextEncoder','URLSearchParams',src)(win,{querySelector:el,querySelectorAll:()=>[],addEventListener(){}},loc,{}, {replaceState(){}},async()=>({ok:true,json:async()=>({})}),class {},()=>{},class {},class {},Utf8Encoder,Params);
 return {test:win.test,el};
};
const next=makeHarness(candidate);
const event={id:'synthetic',title:'A workshop, and a café',organiser:'Example society',organisationIds:['example'],description:'',start:'2027-06-01T00:30:00+02:00',end:'2027-06-01T02:00:00+02:00',timezone:'Europe/Berlin',format:'online',country:'',location:'Online',audienceCountries:[],audienceRegions:[],language:'English',topics:['systems'],notes:[],calendarEligible:true,allDay:false,updatedAt:'2026-12-01T12:00:00Z',sequence:2,url:'https://example.org/event',access:'All welcome'};
let checks=[];const check=(name,pass,evidence)=>{checks.push({name,pass:!!pass,evidence});if(!pass)throw Error(name)};
check('Selected-zone midnight displays end date',next.test.when(event).includes('1 Jun'),next.test.when(event));
next.el('#timezone').value='America/New_York';
const sameDate={...event,start:'2027-06-01T23:30:00Z',end:'2027-06-02T00:30:00Z'};
check('Same selected-zone date avoids false extra day',!next.test.when(sameDate).includes('2 Jun'),next.test.when(sameDate));
next.el('#timezone').value='source';
check('Source zone retains published dates',next.test.when(event).startsWith('1 Jun 2027'),next.test.when(event));
const unfolded=next.test.ics([event]).replace(/\r\n /g,'');
check('Hand-converted UTC start',unfolded.includes('DTSTART:20270531T223000Z'),unfolded.match(/DTSTART:.*/)?.[0]);
check('Hand-converted UTC end',unfolded.includes('DTEND:20270601T000000Z'),unfolded.match(/DTEND:.*/)?.[0]);
check('Stable UID and update tracking',unfolded.includes('UID:synthetic@systemsmap.antlerboy.com')&&unfolded.includes('LAST-MODIFIED:20261201T120000Z')&&unfolded.includes('SEQUENCE:2'));
const allDay={...event,allDay:true,start:'2027-06-01',end:'2027-06-03'};
check('All-day exclusive calendar end preserved',next.test.ics([allDay]).includes('DTEND;VALUE=DATE:20270603'));
check('All-day label shows inclusive final day',next.test.when(allDay).includes('2 Jun'),next.test.when(allDay));
check('Cancelled event retained as cancellation',next.test.ics([{...event,status:'cancelled'}]).includes('STATUS:CANCELLED'));
check('Unknown time zone omitted',!next.test.ics([{...event,calendarEligible:false}]).includes('BEGIN:VEVENT'));
check('Carriage return cannot create calendar property',next.test.icEsc('title\rATTENDEE:bad')==='title\\nATTENDEE:bad');
const unicode=next.test.ics([{...event,title:'Ž🙂'.repeat(80)}]);
check('Calendar wire lines bounded in UTF-8',unicode.split('\r\n').every(l=>new Utf8Encoder().encode(l).length<=75));
next.test.setEvents([event,{...event,id:'unknown',calendarEligible:false}]);next.test.render();
check('Mixed selection exclusions visible',next.el('#export-status').textContent==='1 of 2 events can be downloaded. 1 excluded because their time zone is not published.',next.el('#export-status').textContent);
next.test.setEvents([{...event,calendarEligible:false}]);next.test.render();check('Unavailable download disabled and explained',next.el('#export').disabled&&next.el('#export-status').textContent.startsWith('0 of 1'));
next.test.setEvents([]);next.test.render();check('Empty selection explained',next.el('#export').disabled&&next.el('#export-status').textContent==='No events to download.');
check('Local demo uses its own data',next.test.dataBase==='./');
check('Blocked browser download gives recovery text',(next.test.download([event]),next.el('#export-status').textContent.includes('calendar subscription')));
check('No eligible events do not trigger a download',(next.test.download([{...event,calendarEligible:false}]),next.el('#export-status').textContent==='No events with published time zones to download.'));
next.el('#detail').open=true;next.test.download([event]);
check('Blocked single-event download is explained in the dialog',next.el('#detail-export-status').textContent.includes('calendar subscription'));
return {checks,event};

})();
console.log(JSON.stringify({passed:results.checks.length,checks:results.checks},null,2));
