// Validated, self-contained Blender mesh templates. Never accepts an external URL.
const palette=Object.freeze({Titanium:{color:0x24393f,metalness:.85,roughness:.26},Copper:{color:0xd4a55c,metalness:.8,roughness:.3},Jade:{color:0x63f6b6,metalness:.45,roughness:.3,emissive:0x17875c,emissiveIntensity:.45}});
const coord=v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=3;
export function validateProcessor(data){
 if(!data||data.version!==2||data.source!=='Blender evaluated mesh'||!Array.isArray(data.groups)||data.groups.length<3||data.groups.length>12)throw Error('Invalid model');
 const names=new Set();let vertices=0,objects=0;
 for(const g of data.groups){
  if(!g||!Object.hasOwn(palette,g.material)||!Array.isArray(g.positions)||g.positions.length<9||g.positions.length%3||g.positions.length>15000||!g.positions.every(coord))throw Error('Invalid geometry');
  if(!Array.isArray(g.indices)||g.indices.length<3||g.indices.length%3||g.indices.length>30000||!g.indices.every(i=>Number.isInteger(i)&&i>=0&&i<g.positions.length/3))throw Error('Invalid indices');
  if(!Array.isArray(g.instances)||!g.instances.length||g.instances.length>40||!g.instances.every(p=>Array.isArray(p)&&p.length===3&&p.every(coord)))throw Error('Invalid instances');
  names.add(g.material);vertices+=g.indices.length*g.instances.length;objects+=g.instances.length;
 }
 if(names.size!==3||vertices>30000||objects>40)throw Error('Mesh exceeds budget');return data.groups;
}
export async function loadProcessor(T){
 const response=await fetch(new URL('./models/master-processor.json',import.meta.url),{credentials:'omit',mode:'same-origin',redirect:'error',signal:AbortSignal.timeout(5000)});
 if(!response.ok||!response.headers.get('content-type')?.includes('application/json'))throw Error('Model unavailable');
 const raw=await response.text();if(raw.length>120000)throw Error('Asset exceeds budget');
 const groups=validateProcessor(JSON.parse(raw)),model=new T.Group();
 try{for(const g of groups){const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(g.positions,3));geo.setIndex(g.indices);geo.computeVertexNormals();const mat=new T.MeshStandardMaterial(palette[g.material]);const mesh=new T.InstancedMesh(geo,mat,g.instances.length),matrix=new T.Matrix4();g.instances.forEach((pos,i)=>mesh.setMatrixAt(i,matrix.makeTranslation(...pos)));mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();model.add(mesh)}return model}catch(error){model.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});throw error}
}
