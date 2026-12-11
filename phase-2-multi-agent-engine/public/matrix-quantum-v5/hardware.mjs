// V5 local-only physical scene. All lighting is decorative; no provider calls.
function box(T,parent,material,w,h,d,x,y,z,high=false){const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),material);mesh.position.set(x,y,z);mesh.castShadow=high&&h>.12;mesh.receiveShadow=high;parent.add(mesh);return mesh}
function surface(T){const c=document.createElement('canvas');c.width=c.height=512;const ctx=c.getContext('2d');if(!ctx)return null;ctx.fillStyle='#102523';ctx.fillRect(0,0,512,512);let state=431;for(let i=0;i<8500;i++){state=(state*1664525+1013904223)>>>0;const x=state%512;state=(state*1664525+1013904223)>>>0;const y=state%512;ctx.fillStyle=i%3===0?'#29403b66':'#07151555';ctx.fillRect(x,y,2,1)}ctx.strokeStyle='#51635a44';ctx.lineWidth=1;for(let i=0;i<512;i+=32){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,512);ctx.stroke()}const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;return texture}
export function buildChassis(T,board,{high,metal,base,gold,edge}){
 const enamel=new T.MeshStandardMaterial({color:0xa6c4ba,map:surface(T),metalness:.42,roughness:.65});
 const black=new T.MeshStandardMaterial({color:0x080e12,metalness:.68,roughness:.4});
 box(T,board,black,15.9,.30,15.9,0,-.52,0,high);box(T,board,metal,15.65,.34,15.65,0,-.28,0,high);box(T,board,enamel,15.25,.14,15.25,0,-.05,0,high);
 for(const side of [-1,1]){box(T,board,black,.42,.33,14.7,side*7.47,.12,0,high);box(T,board,black,14.7,.33,.42,0,.12,side*7.47,high);for(let i=0;i<12;i++){const v=-6.6+i*1.2;box(T,board,edge,.24,.17,.52,side*7.46,.37,v,high);box(T,board,edge,.52,.17,.24,v,.37,side*7.46,high)}}
 const screwGeo=new T.CylinderGeometry(.15,.15,.1,high?16:8);for(const x of [-7.3,7.3])for(const z of [-7.3,7.3]){const m=new T.Mesh(screwGeo,gold);m.position.set(x,.41,z);m.castShadow=high;board.add(m);box(T,board,black,.19,.015,.035,x,.468,z)}
 // Instanced etched vias and solder pads keep the draw-call count bounded.
 const via=new T.InstancedMesh(new T.CylinderGeometry(.045,.045,.014,6),gold,high?240:96),mat=new T.Matrix4();for(let i=0;i<via.count;i++){const col=i%12,row=Math.floor(i/12);const x=-6.9+col*1.25,z=-6.8+row*(13.6/Math.max(1,Math.ceil(via.count/12)-1));mat.makeTranslation(x,.035,z);via.setMatrixAt(i,mat)}via.instanceMatrix.needsUpdate=true;via.computeBoundingSphere();board.add(via);
 // Low-profile copper power bus, with insulating spacers.
 for(const side of [-1,1]){box(T,board,gold,.075,.025,12.9,side*6.28,.055,0);box(T,board,gold,.075,.025,12.9,side*6.42,.055,0)}
}
function nameplate(T,label){const c=document.createElement('canvas');c.width=512;c.height=128;const ctx=c.getContext('2d');if(!ctx)return null;const gr=ctx.createLinearGradient(0,0,0,128);gr.addColorStop(0,'#2d464a');gr.addColorStop(.42,'#10191c');gr.addColorStop(1,'#050b0d');ctx.fillStyle=gr;ctx.fillRect(0,0,512,128);ctx.strokeStyle='#75c2a6';ctx.lineWidth=4;ctx.strokeRect(5,5,502,118);ctx.font='bold 44px monospace';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#f0fff8';ctx.fillText(String(label).slice(0,20).toUpperCase(),256,65,478);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex}
export function decorateChip(T,g,size,index,button,{metal,gold,edge,high}){
 const dark=new T.MeshStandardMaterial({color:0x121a20,metalness:.72,roughness:.38});
 box(T,g,dark,size*.95,.10,size*.95,0,.39,0,high);const lid=box(T,g,metal,size*.82,.16,size*.82,0,.62,0,high);lid.material=metal.clone();lid.material.roughness=.23;const bevel=new T.EdgesGeometry(lid.geometry);const outline=new T.LineSegments(bevel,new T.LineBasicMaterial({color:0x91b9b0,transparent:true,opacity:.48}));lid.add(outline);
 for(const side of [-1,1]){for(let i=0;i<(high?7:4);i++){const n=(i-((high?7:4)-1)/2)*size*.105;box(T,g,gold,.15,.08,.065,side*size*.51,.20,n)}}
 const mark=button.querySelector('b')?.textContent||'Division '+(index+1);const tex=nameplate(T,mark);
 if(tex){const plaque=new T.Mesh(new T.PlaneGeometry(size*.88,size*.34),new T.MeshBasicMaterial({map:tex}));plaque.rotation.x=-Math.PI/2;plaque.position.set(0,.88,size*.25);g.add(plaque)}
 // Five physical package families, with three distinct accent finishes.
 const family=index%5,accent=[0x70e6b4,0x79bfff,0xe8b36c][Math.floor(index/5)%3];
 const signal=new T.MeshStandardMaterial({color:accent,emissive:accent,emissiveIntensity:.32,metalness:.45,roughness:.32});
 const count=high?6:3;
 if(family===0){for(let i=0;i<count;i++)box(T,g,edge,size*.065,.18,size*.32,(-.28+i*.56/(count-1))*size,.78,-size*.23,high)}
 else if(family===1){const ring=new T.Mesh(new T.TorusGeometry(size*.17,.035,6,high?32:16),signal);ring.rotation.x=-Math.PI/2;ring.position.set(0,.88,-size*.23);g.add(ring)}
 else if(family===2){for(const x of [-.22,.22])box(T,g,signal,size*.12,.08,size*.32,x*size,.77,-size*.22,high)}
 else if(family===3){for(let i=0;i<3;i++)box(T,g,metal,size*.52,.065,size*.07,0,.76+i*.07,(-.31+i*.08)*size,high)}
 else {const cap=new T.Mesh(new T.CylinderGeometry(size*.13,size*.17,.15,6),signal);cap.position.set(0,.81,-size*.23);g.add(cap)}
 for(const x of [-.36,.36])box(T,g,signal,size*.045,.035,size*.045,x*size,.73,size*.39);
 g.userData.packageFamily=family;g.userData.packageFinish=Math.floor(index/5)%3;
}
export function reactorAssembly(T,board,{metal,gold,edge,high}){const g=new T.Group();g.name='V5 turbine assembly';board.add(g);const ring=new T.Mesh(new T.TorusGeometry(2.05,.11,high?12:6,high?80:40),metal);ring.rotation.x=Math.PI/2;ring.position.y=.5;ring.castShadow=high;g.add(ring);const jade=new T.MeshBasicMaterial({color:0x5cf6bc});for(let i=0;i<12;i++){const a=i*Math.PI/6;const strut=box(T,g,edge,.33,.27,.62,2.02*Math.cos(a),.47,2.02*Math.sin(a),high);strut.rotation.y=-a;box(T,g,jade,.16,.035,.16,2.02*Math.cos(a),.63,2.02*Math.sin(a))}
 const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d');if(ctx){const r=ctx.createRadialGradient(64,64,3,64,64,64);r.addColorStop(0,'rgba(102,255,192,.42)');r.addColorStop(.35,'rgba(55,240,150,.12)');r.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=r;ctx.fillRect(0,0,128,128);const texture=new T.CanvasTexture(c),m=new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false,blending:T.AdditiveBlending});const sprite=new T.Sprite(m);sprite.position.y=1.6;sprite.scale.set(5,5,1);board.add(sprite)}return g}
export function disposeScene(scene){const geometry=new Set(),materials=new Set(),textures=new Set();scene.traverse(o=>{if(o.geometry)geometry.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){materials.add(m);for(const value of Object.values(m))if(value?.isTexture)textures.add(value)}if(o.isInstancedMesh)o.dispose()});geometry.forEach(x=>x.dispose());materials.forEach(x=>x.dispose());textures.forEach(x=>x.dispose())}
