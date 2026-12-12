import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {revenueStreams,groups,validateStreams} from '../public/matrix-quantum-v6/streams.mjs';

const base=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../public/matrix-quantum-v6');
const read=name=>fs.readFileSync(path.join(base,name),'utf8');

test('V6 revenue categories and example platforms are unique and complete',()=>{
 assert.equal(validateStreams(),true);
 assert.ok(revenueStreams.length>=16);
 assert.equal(revenueStreams.flatMap(s=>s.platforms).length,revenueStreams.length*3);
 assert.equal(new Set(revenueStreams.map(s=>s.id)).size,revenueStreams.length);
 assert.ok(groups.includes('All')&&groups.includes('Recurring'));
});
test('V6 preview is a new self-contained, read-only static route',()=>{
 const html=read('index.html'),js=read('network.mjs');
 assert.match(html,/DEMO \/ READ-ONLY PREVIEW/);
 assert.match(html,/<button id="go" disabled/);
 assert.match(html,/href="\/matrix-quantum-v5\/"/);
 assert.match(html,/href="\/"/);
 assert.match(html,/id="networkMap"/);
 assert.match(html,/id="selection"/);
 assert.match(html,/type="module" src="\.\/network\.mjs"/);
 assert.doesNotMatch(js,/\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|navigator\.credentials|localStorage|sessionStorage/);
 assert.doesNotMatch(html,/<form\b|<script(?![^>]*src)/i);
});
test('V6 includes touch, full screen, accessibility and safe motion options',()=>{
 const html=read('index.html'),js=read('network.mjs'),css=read('network.css');
 for(const id of ['zoomIn','zoomOut','fit','center','search','group','fullscreen','status'])assert.ok(html.includes('id="'+id+'"'));
 assert.match(js,/pointerdown/);assert.match(js,/pointermove/);assert.match(js,/requestFullscreen/);
 assert.match(css,/prefers-reduced-motion/);
 assert.match(css,/max-width:600px/);
 assert.match(html,/aria-label=/);
});
