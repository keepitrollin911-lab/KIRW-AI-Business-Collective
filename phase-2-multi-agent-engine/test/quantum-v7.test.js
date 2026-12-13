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

test('Graphics preferences use one allowlisted browser setting with safe defaults',async()=>{
 const {readGraphicsMode,saveGraphicsMode}=await import('../public/matrix-quantum-v7/graphics-preferences.mjs');
 const descriptor=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 const values=new Map();
 try{
   Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)}});
   assert.equal(readGraphicsMode(true),'Performance');
   assert.equal(readGraphicsMode(false),'Balanced');
   saveGraphicsMode('Ultra');
   saveGraphicsMode('some-other-value');
   assert.deepEqual([...values],[['kirw.graphicsMode','Ultra']]);
   assert.equal(readGraphicsMode(true),'Ultra');
   values.set('kirw.graphicsMode','invalid');
   assert.equal(readGraphicsMode(false),'Balanced');
   Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw new Error('Blocked');}});
   assert.equal(readGraphicsMode(true),'Performance');
   assert.doesNotThrow(()=>saveGraphicsMode('Balanced'));
 }finally{
   if(descriptor)Object.defineProperty(globalThis,'localStorage',descriptor);
   else delete globalThis.localStorage;
 }
 assert.doesNotMatch(read('graphics-preferences.mjs'),/\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|sessionStorage/);
});
