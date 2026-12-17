import {softboxes} from './hero/studio.js'
import * as THREE from 'three'
import {createActor} from './actors.js'
import {buildWorld} from './world.js'
import {Effects} from './fx.js'
import {distance,parry,rollCost} from './game.js'
import {coat} from './grid.js'

const flat=(geometry,color,alpha=1)=>{
  const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color,transparent:true,opacity:alpha,depthWrite:false,side:THREE.DoubleSide}))
  mesh.rotation.x=-Math.PI/2
  return mesh
}
const disk=(r,c,opacity=1)=>flat(new THREE.CircleGeometry(r,64),c,opacity)
const ring=(a,b,c,opacity=1)=>flat(new THREE.RingGeometry(a,b,64),c,opacity)
function clean(root){
  root.removeFromParent()
  const resources=new Set()
  root.traverse(o=>{
    if(o.geometry)resources.add(o.geometry)
    if(o.material)resources.add(o.material)
  })
  for(const r of resources)r.dispose()
}
function plant(){
  const root=new THREE.Group()
  const geo=new THREE.OctahedronGeometry(1)
  for(let i=0;i<7;i++){
    const leaf=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({color:i%2?0x81d873:0x24b689}))
    const a=i*2.4
    leaf.position.set(.16*Math.sin(a),.19,.16*Math.cos(a))
    leaf.scale.set(.087,.38,.055);leaf.rotation.order='YXZ';leaf.rotation.set(i%2?.87:.52,a,0)
    root.add(leaf)
  }
  const gem=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:0xffdf7c}))
  gem.scale.set(.097,.185,.097);gem.position.y=.72
  const glow=ring(.29,.324,0xffdf7c,.87);glow.position.y=.07
  root.add(gem,glow);return {root,gem}
}
function dodgeGuide(){
  const root=new THREE.Group()
  function arrow(offset,width,length,color,order){
    const shape=new THREE.Shape()
    shape.moveTo(0,-offset-length)
    shape.lineTo(width,-offset)
    shape.lineTo(0,-offset-length*.44)
    shape.lineTo(-width,-offset)
    shape.closePath()
    const mesh=flat(new THREE.ShapeGeometry(shape),color)
    mesh.position.y=order*.002
    mesh.material.depthTest=false
    mesh.renderOrder=order
    root.add(mesh)
  }
  arrow(.56,.38,.53,0x092024,6)
  arrow(.65,.266,.38,0xffe89d,7)
  arrow(.46,.21,.21,0xfff7ca,8)
  return root
}
function danger(atk){
  const g=new THREE.Group(), c=atk.wide?0xff3424:0xff9429
  const line=atk.width>0, sweep=!line&&!atk.wide
  const shape=(size,opacity)=>{
    const geo=line?new THREE.PlaneGeometry(atk.width,atk.range*size):
      new THREE.CircleGeometry(atk.range*size,64,sweep?Math.PI:0,sweep?Math.PI:Math.PI*2)
    const m=flat(geo,c,opacity)
    if(line)m.position.z=atk.range*size/2
    return m
  }
  const base=shape(1,.13),fill=shape(1,.26)
  g.add(base,fill)
  if(line){
    for(const s of [-1,1]){
      const border=flat(new THREE.PlaneGeometry(.06,atk.range),c)
      border.position.set(s*atk.width/2,0,atk.range*.5);g.add(border)
      const end=flat(new THREE.PlaneGeometry(atk.width,.06),c)
      end.position.z=(s+1)*.5*atk.range;g.add(end)
    }
  }else g.add(flat(new THREE.RingGeometry(atk.range-.065,atk.range,80,1,sweep?Math.PI:0,sweep?Math.PI:Math.PI*2),c))
  return {root:g,atk,fill,base}
}
export class Stage {
  constructor(){
    this.scene=new THREE.Scene()
    this.scene.environment=softboxes()
    this.fx=new Effects(this.scene)
    this.guide=dodgeGuide();this.scene.add(this.guide)
    this.space={counterSpace:{value:false},counterOrigin:{value:new THREE.Vector2()},counterAge:{value:0}}
    this.voidColor=new THREE.Color(0x101010)
    this.roster=new Map();this.plants=[];this.aims=new Map()
    this.reduced=false;this.shake=0;this.point=new THREE.Vector3()
    this.camera=new THREE.PerspectiveCamera(46,1,.15,75)
  }
  resetCamera(){
    this.yaw=0;this.pitch=.18;this.range=7.5
  }
  attach(container){
    if(!this.renderer){
      const renderer=this.renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
      renderer.shadowMap.type=THREE.PCFShadowMap
      container.appendChild(renderer.domElement)
    }
    this.resize()
  }
  resize(){
    const r=this.renderer
    if(!r)return
    r.shadowMap.enabled=!this.reduced
    r.setPixelRatio(this.reduced?Math.min(.85,1150/innerWidth):Math.min(devicePixelRatio,1.6,2150/innerWidth))
    r.setSize(innerWidth,innerHeight)
    this.camera.aspect=innerWidth/innerHeight
    this.camera.updateProjectionMatrix()
  }
  stop(){
    this.fx.clear()
    this.world?.dispose();this.world=null
    for(const collection of [this.roster,this.aims]){
      for(const item of collection.values())clean(item.root)
      collection.clear()
    }
    for(const f of this.plants)clean(f.root)
    this.plants=[];this.shake=0
  }
  load(game){
    this.stop()
    this.world=buildWorld(this.scene,game.map)
    this.background=this.scene.background
    this.space.counterSpace.value=false
    this.worldTime=game.worldTime
    coat(this.world.root,this.space)
    for(const h of game.map.herbs){
      const item=plant();coat(item.root,this.space)
      item.root.position.set(h.x,0,h.z);item.data=h
      this.plants.push(item);this.scene.add(item.root)
    }
    this.cx=game.player.x;this.cz=game.player.z
  }
  project(obj,y=1){
    const s=this.point.set(obj.x,y,obj.z).project(this.camera)
    return {x:(1+s.x)*innerWidth/2,y:(1-s.y)*innerHeight/2,inside:s.z<1&&s.z>-1&&Math.abs(s.x)<1&&Math.abs(s.y)<1}
  }
  draw(game,dt){
    const {player:p,map,mobs,focus}=game,cam=this.camera,t=game.totalTime
    const counter=game.frozen>0
    if(counter&&!this.space.counterSpace.value)this.space.counterOrigin.value.set(p.x,p.z)
    this.space.counterSpace.value=counter
    this.space.counterAge.value=parry.freeze-game.frozen
    this.scene.background=counter?this.voidColor:this.background
    this.guide.visible=!p.roll&&p.st>=rollCost&&!game.respawn&&!game.win
    this.guide.position.set(p.x,.13,p.z)
    this.guide.rotation.y=game.dodgeYaw
    // Keep the tip near the feet when the character stands between camera and arrow.
    const away=Math.max(0,-Math.cos(game.dodgeYaw-this.yaw))
    this.guide.scale.z=1-.3*away**4
    const range=this.range
    const close=Math.max(0,1-this.pitch/.75)
    const lock=focus?1-THREE.MathUtils.smoothstep(distance(p,focus),range*.6,range):0
    const smooth=1-Math.exp(-dt*12)
    this.cx+=(p.x-this.cx)*smooth;this.cz+=(p.z-this.cz)*smooth
    this.shake=Math.max(0,this.shake-dt*1.45)
    const j=this.shake*Math.sin(t*155)
    const sin=Math.sin(this.yaw),cos=Math.cos(this.yaw)
    const lead=Math.min(1.35,range*.12)*(1-lock)
    const shoulder=close*Math.min(1.42,range*.19)
    const x=this.cx+cos*shoulder-sin*lead+(lock?(focus.x-p.x)*.22*lock:0)
    const z=this.cz-sin*shoulder-cos*lead+(lock?(focus.z-p.z)*.22*lock:0)
    // Leave room for the dodge guide at short distances.
    const y=Math.min(.38+close*1.48,range*.26)
    const radius=range*Math.cos(this.pitch)
    cam.position.set(x+j+sin*radius,y+range*Math.sin(this.pitch),z+cos*radius)
    cam.lookAt(x+j*.55,y,z);cam.updateMatrixWorld()
    const actors=[p,...map.npcs,...mobs]
    for(const [item,actor] of this.roster)if(!actors.includes(item)){
      clean(actor.root);this.roster.delete(item)
    }
    for(const a of actors){
      let actor=this.roster.get(a)
      if(!actor){
        actor=createActor(a.kind)
        const contact=disk(a.r||.42,0x061a20,.4)
        contact.position.y=.064;actor.root.add(contact)
        if(a===p){
          const mark=ring(.54,.565,0xffecab,.9)
          mark.position.y=.07;actor.root.add(mark)
        }
        if(a!==p&&!a.boss)coat(actor.root,this.space)
        this.scene.add(actor.root);this.roster.set(a,actor)
      }
      if(a===p)actor.setGear(game.gear('sword'),game.gear('armor'))
      const {root}=actor
      root.visible=!(a.dead>1.5)&&distance(a,p)<19
      if(root.visible){
        root.position.set(a.x,.03-Math.max(0,(a.dead||0)-1)*1.95,a.z)
        root.rotation.y=a.yaw??Math.atan2(-a.x,4-a.z)
        actor.update({ready:a===p&&!!focus,time:a.time??game.worldTime,state:a.pose,progress:a.progress,combo:a.combo,rage:a.rage,flash:a.flash})
      }
      if(a===p)continue
      let zone=this.aims.get(a)
      const atk=a.attack
      if(zone&&(!atk||zone.atk!==atk||atk.landed)){
        clean(zone.root);this.aims.delete(a);zone=null
      }
      if(atk&&!atk.landed&&atk.type!=='summon'){
        if(!zone){zone=danger(atk);this.aims.set(a,zone);this.scene.add(zone.root)}
        zone.root.position.set(a.x,.088,a.z);zone.root.rotation.y=atk.yaw
        const progress=Math.min(1,1-atk.left/atk.duration)
        zone.base.material.opacity=.1+progress*.14
        if(atk.width){zone.fill.scale.y=progress;zone.fill.position.z=progress*atk.range/2}
        else zone.fill.scale.setScalar(progress)
      }
    }
    this.plants.forEach(({data,root,gem})=>{
      root.visible=!data.ready;gem.rotation.y=game.worldTime*2;gem.position.y=.76+.063*Math.sin(game.worldTime*3+data.x)
    })
    this.world.update(game.worldTime-this.worldTime,p.x,p.z);this.worldTime=game.worldTime
    this.fx.update(dt);this.renderer.render(this.scene,cam)
  }
}

// Reuse one transparent viewport across character and NPC panels.
// The paused battle camera and its depth buffer remain untouched.
export class Portrait {
  constructor(){
    this.room=new THREE.Scene()
    this.room.environment=softboxes()
    this.camera=new THREE.PerspectiveCamera(32,1,.1,20)
    this.room.add(new THREE.HemisphereLight(0xeaffff,0x978879,1.9))
    const key=new THREE.DirectionalLight(0xffebc5,2.7)
    key.position.set(-3,4,5);this.room.add(key)
    const rim=new THREE.DirectionalLight(0x91eaff,2.8)
    rim.position.set(2,3,-2);this.room.add(rim)
    this.angle=.24;this.time=0
  }
  show(container,kind,game){
    if(!this.renderer){
      this.renderer=new THREE.WebGLRenderer({alpha:true,antialias:true})
      const c=this.renderer.domElement
      c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);this.grab={x:e.clientX,a:this.angle}}
      c.onpointermove=e=>{if(this.grab)this.angle=this.grab.a+(e.clientX-this.grab.x)*.019}
      c.onlostpointercapture=()=>{this.grab=null}
    }
    if(this.kind!==kind){
      if(this.actor)clean(this.actor.root)
      this.kind=kind;this.actor=createActor(kind);this.room.add(this.actor.root)
      this.angle=kind==='hero'?.55:.36
    }
    this.actor.setGear?.(game.gear('sword'),game.gear('armor'))
    container.appendChild(this.renderer.domElement)
    this.draw(0)
  }
  draw(dt){
    const r=this.renderer
    if(!r||!r.domElement.isConnected)return
    const node=r.domElement.parentElement
    const w=node.clientWidth,h=node.clientHeight
    if(!w||!h)return
    if(w!==this.w||h!==this.h){
      this.w=w;this.h=h
      r.setPixelRatio(Math.min(window.devicePixelRatio*1.5,2))
      r.setSize(w,h,false)
      this.camera.aspect=w/h;this.camera.updateProjectionMatrix()
    }
    const npc=this.kind!=='hero'
    const y=npc?1.49:1.04
    this.camera.position.set(0,y+.22,npc?2.43:4.55)
    this.camera.lookAt(0,y,0)
    this.time+=dt;this.actor.root.rotation.y=this.angle
    this.actor.update({state:npc?'idle':'portrait',time:this.time})
    r.render(this.room,this.camera)
  }
}
