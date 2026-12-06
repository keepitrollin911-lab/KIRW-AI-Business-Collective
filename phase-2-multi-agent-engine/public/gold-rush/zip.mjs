const enc=new TextEncoder();
export function crc32(bytes){let c=0xffffffff;for(const x of bytes){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
export function zipFiles(files){
 if(!Array.isArray(files)||!files.length||files.length>100)throw Error("Invalid file list");
 const chunks=[],central=[],names=new Set();let offset=0,cs=0;
 for(const f of files){
 if(!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,100}$/.test(f.name)||names.has(f.name)||typeof f.content!=="string")throw Error("Invalid package file");names.add(f.name);
 const n=enc.encode(f.name),d=enc.encode(f.content),crc=crc32(d);if(d.length>10000000)throw Error("File too large");
 const h=new Uint8Array(30+n.length),v=new DataView(h.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(12,33,true);v.setUint32(14,crc,true);v.setUint32(18,d.length,true);v.setUint32(22,d.length,true);v.setUint16(26,n.length,true);h.set(n,30);
 const a=new Uint8Array(46+n.length),w=new DataView(a.buffer);w.setUint32(0,0x02014b50,true);w.setUint16(4,20,true);w.setUint16(6,20,true);w.setUint16(14,33,true);w.setUint32(16,crc,true);w.setUint32(20,d.length,true);w.setUint32(24,d.length,true);w.setUint16(28,n.length,true);w.setUint32(42,offset,true);a.set(n,46);central.push(a);cs+=a.length;chunks.push(h,d);offset+=h.length+d.length;
 }
 const e=new Uint8Array(22),v=new DataView(e.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,files.length,true);v.setUint16(10,files.length,true);v.setUint32(12,cs,true);v.setUint32(16,offset,true);
 const out=new Uint8Array(offset+cs+22);let p=0;for(const x of [...chunks,...central,e]){out.set(x,p);p+=x.length}return out;
}
