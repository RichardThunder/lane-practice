import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {validateGLB} from './pack.js'
export function disposeActor(obj){
 if(!obj)return
 let seen=new Set()
 obj.traverse(o=>{
  if(!o.isMesh)return
  o.geometry.dispose()
  for(let m of Array.isArray(o.material)?o.material:[o.material]){
   for(let t of Object.values(m))if(t?.isTexture&&!seen.has(t)){seen.add(t);t.image?.close?.();t.dispose()}
   m.dispose()
  }
 })
}
export async function actorFrom(entry){
 const buffer=await entry.file.arrayBuffer()
 validateGLB(buffer)
 let manager=new T.LoadingManager()
 manager.setURLModifier(url=>{
  if(url.startsWith('blob:')||url.startsWith('data:'))return url
  throw Error('已阻止外部模型资源')
 })
 const {scene,animations}=await new GLTFLoader(manager).parseAsync(buffer,'')
 let wrapper=new T.Group()
 scene.rotation.y+=entry.yaw*Math.PI/180
 const box=new T.Box3().setFromObject(scene,true),size=box.getSize(new T.Vector3())
 const mid=box.getCenter(new T.Vector3())
 if(!(size.y>0)||!Number.isFinite(size.length())){disposeActor(scene);throw Error('模型尺寸异常')}
 scene.position.sub(new T.Vector3(mid.x,box.min.y,mid.z))
 wrapper.add(scene);wrapper.scale.setScalar(Math.min(3.65/size.y,5.8/Math.max(size.x,size.z)))
 scene.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true})
 if(animations.length){
  const mixer=new T.AnimationMixer(scene)
  const clips=[/idle|stand|待机/i,/walk|run|move|行走|奔跑/i,/attack|swing|strike|攻击/i].map(re=>animations.find(c=>re.test(c.name)))
  let current
  wrapper.userData.update=(u,dt)=>{
   const act=mixer.clipAction(clips[u.swing>.08||u.windup||u.channel?2:u.walking?1:0]||clips[0]||animations[0])
   if(current!==act){current?.fadeOut(.12);act.reset().fadeIn(.12).play();current=act}
   mixer.update(dt)
  }
 }
 return wrapper
}
