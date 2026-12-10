// Small, same-origin Blender mesh reader. No arbitrary URLs or executable asset content.
const palette=Object.freeze({
 Titanium:{color:0x24393f,metalness:.85,roughness:.26},
 Copper:{color:0xd4a55c,metalness:.8,roughness:.3},
 Jade:{color:0x63f6b6,metalness:.45,roughness:.3,emissive:0x17875c,emissiveIntensity:.45}
});
export function validateProcessor(data){
 if(!data||data.version!==1||data.source!=='Blender evaluated mesh'||!Array.isArray(data.groups)||data.groups.length!==3)throw Error('Invalid model');
 const names=new Set();let vertices=0;
 for(const g of data.groups){
  if(!g||!Object.hasOwn(palette,g.material)||names.has(g.material)||!Array.isArray(g.positions)||g.positions.length<9||g.positions.length%9!==0||g.positions.length>90000)throw Error('Invalid group');
  names.add(g.material);vertices+=g.positions.length/3;
  if(g.positions.some(v=>typeof v!=='number'||!Number.isFinite(v)||Math.abs(v)>3))throw Error('Invalid coordinates');
 }
 if(vertices>30000)throw Error('Mesh exceeds vertex budget');
 return data.groups;
}
export async function loadProcessor(T){
 const url=new URL('./models/master-processor.json',import.meta.url);
 const response=await fetch(url,{credentials:'omit',mode:'same-origin',redirect:'error',signal:AbortSignal.timeout(5000)});
 if(!response.ok||!response.headers.get('content-type')?.includes('application/json'))throw Error('Model not available');
 const raw=await response.text();if(raw.length>400000)throw Error('Asset exceeds budget');
 const groups=validateProcessor(JSON.parse(raw)),model=new T.Group();
 try{
  for(const g of groups){
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(g.positions,3));geo.computeVertexNormals();
   model.add(new T.Mesh(geo,new T.MeshStandardMaterial(palette[g.material])));
  }
  return model;
 }catch(error){model.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});throw error}
}
