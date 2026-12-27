// Minimal self-contained triangular mesh for import tests, no external resources.
export function glb(uri){
 const spec={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],
 meshes:[{primitives:[{attributes:{POSITION:0},material:0}]}],materials:[{doubleSided:true,pbrMetallicRoughness:{baseColorFactor:[1,.8,.1,1],metallicFactor:0}}],
 buffers:[{byteLength:36}],bufferViews:[{buffer:0,byteLength:36}],accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3',min:[-1,0,0],max:[1,2,0]}]}
 if(uri)spec.images=[{uri}]
 const json=JSON.stringify(spec),len=Math.ceil(json.length/4)*4
 const buf=Buffer.alloc(28+len+36,32)
 ;[0x46546c67,2,buf.length,len,0x4e4f534a].forEach((n,i)=>buf.writeUInt32LE(n,4*i))
 buf.write(json,20)
 buf.writeUInt32LE(36,20+len);buf.writeUInt32LE(0x004e4942,24+len)
 ;[-1,0,0,1,0,0,0,2,0].forEach((f,i)=>buf.writeFloatLE(f,28+len+4*i))
 return buf
}
