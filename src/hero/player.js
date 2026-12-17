import * as T from 'three'
import {createActor} from '../actors.js'
import {smithy} from './surface.js'
import {outfit} from './armor.js'
import {face} from './face.js'
import {regalia} from './regalia.js'

export function createPreview(){
  // Keep the production animation and hierarchy, replacing only this instance's surfaces.
  const player=createActor('hero',true),root=player.root,meshes=[]
  root.traverse(o=>{if(o.isMesh)meshes.push(o)})
  for(const m of meshes){m.removeFromParent();m.geometry.dispose();m.material.dispose()}
  const S=smithy(),{leg,arm,stud}=outfit(S)
  const hips=root.getObjectByName('hips'),chest=root.getObjectByName('chest'),head=root.getObjectByName('head'),cape=root.getObjectByName('cape')
  const arms=chest.children.filter(o=>o.name==='upper arm')
  const legs=hips.children.filter(o=>o.name==='thigh')
  const hand=arms[0].getObjectByName('hand')
  for(const a of arms){a.position.x*=.91;arm(a,Math.sign(a.position.x))}
  for(const l of legs)leg(l,Math.sign(l.position.x))
  face(S,head);regalia(S,{hips,chest,cape,hand},stud)
  const material=S.finish()
  const inverse=new T.Quaternion(),wrist=new T.Quaternion()
  function update(p){
    player.update(p)
    head.position.y=.469
    head.scale.setScalar(.907)
    cape.position.z=-.199
    cape.rotation.z*=.32
    if(p.state==='portrait'){
      const t=p.time
      // Resting pose keeps the sword in frame at a three-quarter angle.
      chest.rotation.y=-.093
      head.rotation.y=.132+.028*Math.sin(t*.8)
      head.rotation.x=.021+.016*Math.sin(t*1.8)
      for(const a of arms){
        const s=Math.sign(a.position.x),fore=a.getObjectByName('forearm'),h=fore.getObjectByName('hand')
        a.rotation.set(.147,0,s*(.235+.009*Math.sin(2*t)))
        fore.rotation.set(s<0?-.535:-.869,0,-s*(s<0?.093:.391))
        inverse.multiplyQuaternions(a.quaternion,fore.quaternion).invert()
        wrist.setFromEuler(new T.Euler(s<0?2.025:.13,s<0?-.85:-.43,s<0?-.04:.05,'YXZ'))
        h.quaternion.multiplyQuaternions(inverse,wrist)
      }
    }
  }
  update({state:'portrait',time:0})
  return {root,update,material}
}
