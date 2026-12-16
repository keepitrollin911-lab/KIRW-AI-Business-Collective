import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const dir=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../public/matrix-quantum-v7');const read=n=>fs.readFileSync(path.join(dir,n),'utf8');
test('Cinematic Matrix cockpit is landscape-first and respects reduced motion',()=>{const m=JSON.parse(read('manifest.webmanifest'));assert.equal(m.orientation,'landscape');assert.equal(m.display,'standalone');assert.equal(m.name,'KIRW AI Business Collective');assert.equal(m.icons?.[0]?.src,'./icon.svg');assert.match(read('icon.svg'),/KIRW/);const css=read('cockpit.css');assert.match(css,/orientation:portrait/);assert.match(css,/max-height:500px/);assert.match(css,/prefers-reduced-motion/);assert.match(css,/overflow:hidden/);assert.match(css,/crown-svg/);});
test('Crown-centered revenue engine matches KIRW design request',()=>{const html=read('index.html'),js=read('cockpit.mjs'),catalog=read('catalog.mjs');for(const title of ['KIRW AI BUSINESS COLLECTIVE','COMMANDER','LIVE OPERATIONS','SYSTEM STATUS','PLATFORM NETWORK','REVENUE','GO'])assert.ok(html.includes(title),title);assert.match(html,/class="crown-svg"/);assert.match(html,/id="platformGrid"/);assert.match(html,/id="network"/);assert.match(html,/id="go" class="go"/);assert.doesNotMatch(html,/QUANTUM V7.0/);for(const name of ['E-Commerce','SEO','Digital Products','Affiliate Marketing','Print on Demand','Video Clipping','Prompt Marketplace'])assert.ok(catalog.includes(name),name);});
test('Demo GO approval and no third-party or paid side effects',()=>{const html=read('index.html'),js=read('cockpit.mjs');assert.match(html,/NOT CONNECTED/);assert.match(html,/UNVERIFIED/);assert.match(html,/goModal/);assert.match(js,/goDryRun/);assert.match(js,/No jobs started/);assert.doesNotMatch(js,/\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage/);assert.match(js,/screen.orientation.lock/);assert.match(js,/requestFullscreen/);assert.match(js,/textContent=/);});

test('Approved cockpit connects only to sanitized same-origin GET API and existing local modules',()=>{
 const html=read('index.html'),live=read('cockpit-live.mjs'),main=read('cockpit.mjs');
 assert.match(html,/cockpit-live\.mjs/);assert.match(html,/id="liveEngineState"/);assert.match(html,/id="detailWorkspace"/);
 assert.match(live,/\/api\/cockpit\/overview/);assert.match(live,/method:"GET"/);assert.match(live,/credentials:"omit"/);
 assert.doesNotMatch(live,/\bpost\s*\(|method:\s*["'](?:POST|PUT|PATCH|DELETE)/i);
 assert.doesNotMatch(live,/localStorage|sessionStorage|Authorization|\.onrender\.com/);
 assert.match(live,/\/content/);assert.match(live,/\/automation\//);assert.match(main,/kirw:detail-open/);
});

test('Owner-approved revenue and platform catalogs can expand without changing cockpit layout',async()=>{
 const {revenueStreams,accounts}=await import('../public/matrix-quantum-v7/catalog.mjs');
 assert.equal(revenueStreams.length,24);assert.equal(accounts.length,45);
 assert.equal(new Set(revenueStreams.map(s=>s.name)).size,revenueStreams.length);
 assert.equal(new Set(accounts.map(s=>s.name)).size,accounts.length);
 assert.ok(revenueStreams.every(s=>typeof s.description==='string'&&s.platforms.length>0));
 assert.match(read('cockpit.mjs'),/import \{revenueStreams,accounts\} from '\.\/catalog\.mjs'/);
});

test('Graphics preferences use allowlisted browser settings with safe defaults',async()=>{
 const {readGraphicsMode,saveGraphicsMode}=await import('../public/matrix-quantum-v7/graphics-preferences.mjs');
 const descriptor=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 const values=new Map();
 try{
   Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)}});
   assert.equal(readGraphicsMode(true),'Automatic');
   assert.equal(readGraphicsMode(false),'Automatic');
   saveGraphicsMode('Ultra');
   saveGraphicsMode('some-other-value');
   assert.deepEqual([...values],[['kirw.graphicsMode','Ultra']]);
   assert.equal(readGraphicsMode(true),'Ultra');
   values.set('kirw.graphicsMode','invalid');
   assert.equal(readGraphicsMode(false),'Automatic');
   Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw new Error('Blocked');}});
   assert.equal(readGraphicsMode(true),'Automatic');
   assert.doesNotThrow(()=>saveGraphicsMode('Balanced'));
 }finally{
   if(descriptor)Object.defineProperty(globalThis,'localStorage',descriptor);
   else delete globalThis.localStorage;
 }
 assert.doesNotMatch(read('graphics-preferences.mjs'),/\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|sessionStorage/);
});


test('Crown owner bridge uses allowlisted same-origin routes and session write guard',async()=>{
 const {createOwnerClient}=await import('../public/matrix-quantum-v7/cockpit-owner.mjs');
 const calls=[];const api=createOwnerClient(async(url,options)=>{calls.push({url,...options});return {ok:true,json:async()=>({ok:true})}});
 await api('status');await api('login',{token:'test-only'});await api('go',{body:{key:'test-key',confirmLocal:true,topic:'test'}});await api('pause',{body:{paused:true}});await api('logout');
 assert.deepEqual(calls.map(c=>[c.method,c.url]),[['GET','/api/automation/status'],['POST','/api/automation/session'],['POST','/api/automation/master-go'],['POST','/api/automation/pause'],['DELETE','/api/automation/session']]);
 assert.ok(calls.every(c=>c.credentials==='same-origin'&&c.cache==='no-store'&&c.redirect==='error'));
 assert.equal(calls[1].headers.Authorization,'Bearer test-only');
 assert.ok(calls.filter((c,i)=>i!==1).every(c=>!c.headers.Authorization));
 assert.ok(calls.slice(1).every(c=>c.headers['X-KIRW-Session']==='1'));
 assert.deepEqual(JSON.parse(calls[2].body),{key:'test-key',confirmLocal:true,topic:'test'});
 await assert.rejects(api('unknown'));assert.equal(calls.length,5);
 const denied=createOwnerClient(async()=>({ok:false,status:401}));
 await assert.rejects(denied('status'),e=>e.status===401);
});
test('Owner cockpit reports configured roles, retained data and fails closed on malformed status',async()=>{
 const {ownerSnapshot}=await import('../public/matrix-quantum-v7/cockpit-owner.mjs');
 const d={paused:true,runs:[],workforce:{totalRoles:30},integrationCommand:{master:{enabledCount:15,canRunLocal:true}},divisions:Array(15).fill({}),externalActionsEnabled:false,persistence:'memory-only'};
 assert.deepEqual(ownerSnapshot(d),{paused:true,roles:30,enabled:15,total:15,runs:0,tasks:null,persistence:'memory-only',canGo:true});
 assert.throws(()=>ownerSnapshot({}));assert.throws(()=>ownerSnapshot({...d,externalActionsEnabled:true}));
 const html=read('index.html');for(const id of ['ownerLoginForm','ownerGo','ownerPause','ownerConfirm','ownerState','ownerLogout'])assert.ok(html.includes('id="'+id+'"'));
 assert.match(html,/id="ownerGo" type="button" disabled/);assert.match(html,/id="ownerPause" type="button" disabled/);
});

test('Automatic graphics scale with cores, memory, data saver and pixel load',async()=>{
 const {resolveProfile}=await import('../public/matrix-quantum-v7/graphics-preferences.mjs');
 const device={deviceMemory:8,hardwareConcurrency:8};
 assert.equal(resolveProfile('Automatic',{},1),'Balanced');
 assert.equal(resolveProfile('Automatic',device,2000000),'Ultra');
 assert.equal(resolveProfile('Automatic',device,8000000),'High');
 assert.equal(resolveProfile('Automatic',device,12000000),'Balanced');
 for(const change of [{deviceMemory:2},{hardwareConcurrency:2},{connection:{saveData:true}}])
   assert.equal(resolveProfile('Automatic',{...device,...change},1),'Performance');
 assert.equal(resolveProfile('High',{},1),'High');
});
