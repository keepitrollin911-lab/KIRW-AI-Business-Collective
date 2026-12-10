import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {validProfile,lightingPreset} from '../public/matrix-quantum-v3/cockpit.mjs';
import {validateProcessor} from '../public/matrix-quantum-v3/processor-model.mjs';
const profile={quality:'auto',lighting:'jade',battery:false,angle:0,zoom:23,expanded:false,chart:'bar'};
test('visual profile allowlist and camera bounds',()=>{
 assert.ok(validProfile(profile));
 for(const p of [null,{...profile,quality:'external'},{...profile,lighting:'__proto__'},{...profile,battery:1},{...profile,angle:181},{...profile,zoom:13},{...profile,chart:'pie'}])assert.equal(!!validProfile(p),false);
 assert.deepEqual(lightingPreset('unrecognized'),lightingPreset('jade'));
});
const triangle={positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,2],instances:[[0,0,0]]};
const model=()=>({version:2,source:'Blender evaluated mesh',groups:['Titanium','Copper','Jade'].map(material=>({material,...structuredClone(triangle)}))});
test('bounded model input rejects malformed or oversized geometry',()=>{
 assert.equal(validateProcessor(model()).length,3);
 for(const change of [x=>x.version=1,x=>x.groups[0].material='__proto__',x=>x.groups[0].positions[0]=Infinity,x=>x.groups[0].indices[0]=99,x=>x.groups[0].instances[0]=[4,0,0],x=>x.groups[0].instances=Array.from({length:41},()=>[0,0,0]),x=>x.groups[0].material='Jade']){const m=model();change(m);assert.throws(()=>validateProcessor(m))}
});

test('checked-in Blender model is valid and matches exported digest',()=>{const raw=readFileSync(new URL('../public/matrix-quantum-v3/models/master-processor.json',import.meta.url));assert.equal(createHash('sha256').update(raw).digest('hex'),'e273194ee87ead328e597c40a7cdd8c1942f85be3bb9f43f16df66a1dcdcdfe7');const groups=validateProcessor(JSON.parse(raw));assert.equal(groups.reduce((n,g)=>n+g.instances.length,0),35)});
