import {skills,skillIds,linkAt,loadout,attributes,requiredXP} from './skills.js'
import {recipe,meets,trades,equipment,items,gearBonus} from './catalog.js'
import {bestiary,layoutFor} from './maps.js'

export const beats=[.45,.50,.54,.60,.75]
export const chainTimeout=.8
export const rollCost=22
// Enemy animation advances at half speed near impact. Input windows use real seconds.
const slowRate=.5
export const parry={slow:.25,follow:.11,rate:slowRate,good:.260*slowRate,perfect:.090*slowRate,cost:18,freeze:3,worldRate:.1,stun:.75}
// Positive time is before contact. The middle three bands are symmetric around zero.
// The last band is a visual follow-through after damage has been decided.
export function parryPhase(a){
  const t=a.left,g=parry.good/2,p=parry.perfect/2
  const eps=1e-9
  const zone=t>g+eps?0:t>p+eps?1:t>=-p-eps?2:t>-g+eps?3:4
  const edge=[a.duration,g,p,-p,-g,-g-parry.follow]
  let local=clamp((edge[zone]-t)/(edge[zone]-edge[zone+1]),0,1)
  if(zone===0){
    // Ease into the first Good band instead of suddenly speeding up at its edge.
    const approach=clamp((parry.slow-t)/(parry.slow-g),0,1)
    local=.18*local+.82*approach**5
  }
  return {zone,position:(zone+local)/5,rating:['miss','good','perfect','good','miss'][zone]}
}
const melee=a=>a.type==='attack'||a.type==='thrust'
const rollAngle=(p,x,z)=>x||z?Math.atan2(x,z):p.yaw
export const names={attack:'Quật ngang',thrust:'Đâm lao',heavy:'Trọng kích',area:'Chấn động',line:'Địa chấn',summon:'Triệu hồi'}
export const drills=['mixed','attack','thrust','area','line']
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const aim=(from,to)=>Math.atan2(to.x-from.x,to.z-from.z)
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
const axis=(yaw)=>({x:Math.sin(yaw),z:Math.cos(yaw)})
const initial=()=>({level:1,xp:0,points:0,strength:0,vitality:0,endurance:0,wearing:{sword:true,armor:true},gold:10,fiber:0,ore:0,rare:0,herbs:0,potions:3,sword:0,armor:0,kills:0,quest:0,
  forest:false,dungeon:false,seed:0,deaths:0,wins:0,area:'village',seconds:0,perfect:0,good:0,miss:0})
const stats=()=>({perfect:0,good:0,miss:0})
const actor=(kind,x,z)=>({kind,x,z,yaw:0,time:0,pose:'idle',progress:0,flash:0,hit:0,combo:0,dead:0,rage:false})
const spawn=(kind,x,z)=>{
  const [title,hp,speed,damage,reach,r]=bestiary[kind]
  const boss=kind==='warden'||kind==='sovereign'
  return {...actor(kind,x,z),home:{x,z},title,boss,hp,max:hp,speed,damage,reach,r,attack:null,wait:.7,step:0,bank:0,active:false}
}
// Segment versus an expanded rectangle. Used for both walls and trees.
function overlapsRay(a,b,o,margin) {
  let near=0,far=1
  for(const key of ['x','z']){
    const extent=(key==='x'?o.w:o.d)/2+margin, offset=o[key]-a[key], v=b[key]-a[key]
    if(Math.abs(v)<.000001){if(Math.abs(offset)>extent)return false; continue}
    const t1=(offset-extent)/v,t2=(offset+extent)/v
    near=Math.max(near,Math.min(t1,t2));far=Math.min(far,Math.max(t1,t2))
    if(near>far)return false
  }
  return true
}
export function touches(enemy,hero,attack=enemy.attack) {
  if(!attack||attack.type==='summon')return false
  const dx=hero.x-enemy.x,dz=hero.z-enemy.z
  const front=dx*Math.sin(attack.yaw)+dz*Math.cos(attack.yaw)
  const side=dx*Math.cos(attack.yaw)-dz*Math.sin(attack.yaw)
  if(attack.width) return Math.abs(side)<attack.width/2+.15&&front>-.2&&front<attack.range+.15
  return Math.hypot(dx,dz)<attack.range+.15 && (attack.wide||front>=-.1)
}
export class Game {
  constructor(mode,save,send=()=>{},layout){
    this.send=send; this.training=mode==='training'
    this.data={...initial(),...(!this.training&&save?structuredClone(save):{})}
    this.layout=loadout(layout)
    this.cooldowns=Object.fromEntries(skillIds.map(id=>[id,0]))
    this.stats=stats();this.drill=0;this.worldTime=0;this.totalTime=0;this.checkpoint=0
    this.enter(this.training?'training':this.data.area,true)
  }
  gear(id){return gearBonus(this.data,id)}
  get maxHP(){return 120+this.data.vitality*attributes.vitality.value+this.gear('armor')*24}
  get power(){return 16+this.data.strength*attributes.strength.value+this.gear('sword')*5}
  get maxST(){return 100+this.data.endurance*attributes.endurance.value}
  get nextXP(){return requiredXP(this.data.level)}
  allocate(plan){
    const d=this.data,values=Object.entries(plan)
    if(values.some(([k,v])=>!Object.hasOwn(attributes,k)||!Number.isInteger(v)||v<0))return false
    const total=values.reduce((sum,[,n])=>sum+n,0)
    if(!total||total>d.points)return false
    const hp=this.maxHP,st=this.maxST
    for(const [k,v] of values)d[k]+=v
    d.points-=total
    this.player.hp+=this.maxHP-hp;this.player.st+=this.maxST-st
    this.save();return true
  }
  gainXP(amount){
    if(this.training)return
    const d=this.data
    d.xp+=amount
    while(d.xp>=this.nextXP){
      d.xp-=this.nextXP;d.level++;d.points+=2
      this.fx('levelup');this.event('level',{level:d.level})
    }
  }
  toggleGear(id){
    if(!equipment.includes(id)||!this.data[id])return false
    this.data.wearing[id]=!this.data.wearing[id]
    this.player.hp=Math.min(this.player.hp,this.maxHP)
    this.save();return true
  }
  get linkOpen(){
    const a=this.player.attack
    return !!a?.next&&!a.queued&&a.elapsed>=a.duration*linkAt&&a.elapsed<a.duration
  }
  bind(id,digit){
    if(!skillIds.includes(id)||!Number.isInteger(digit)||digit<0||digit>9)return
    const keys=this.layout.keys,other=skillIds.find(k=>keys[k]===digit)
    if(other)keys[other]=keys[id]
    keys[id]=digit
    this.event('layout',{layout:this.layout})
  }
  swapSkills(a,b){
    const list=this.layout.order,i=list.indexOf(a),j=list.indexOf(b)
    if(i<0||j<0||i===j)return
    list[i]=b;list[j]=a
    this.event('layout',{layout:this.layout})
  }
  get boss(){return this.mobs.find(m=>m.boss&&m.hp>0)}
  get bossFight(){const b=this.boss; return b&&(b.active||this.training||distance(b,this.player)<9)?b:null}
  event(type,detail={}){this.send({type,...detail})}
  toast(text){this.event('toast',{text})}
  fx(sound,at=this.player,scale=1){this.event('fx',{sound,x:at.x,z:at.z,yaw:at.yaw||0,scale})}
  save(){if(!this.training)this.event('save',{data:structuredClone(this.data)})}
  enter(id,reload=false){
    const before=this.data.area
    if(id==='dungeon'&&(!reload||!this.data.seed)){
      this.data.seed++
      this.data.dungeon=false
    }
    this.data.area=id
    this.map=layoutFor(id,this.data.seed)
    let z=this.map.spawn
    if(!reload&&before==='dungeon'&&id==='forest')z=-21
    if(!reload&&before==='forest'&&id==='village')z=-7.6
    this.player={...actor('hero',0,z),r:.36,hp:this.maxHP,st:this.maxST,rest:0,chain:0,yaw:z<0?0:Math.PI,guard:0,attack:null,roll:0,inv:0}
    this.mobs=this.map.mobs.filter(m=>this.training||!(this.data[id]&&['warden','sovereign'].includes(m.kind))).map(m=>spawn(m.kind,m.x,m.z))
    if(reload||this.training)for(const id of skillIds)this.cooldowns[id]=0
    this.dodgeYaw=this.player.yaw;this.frozen=0; this.victim=null;this.focus=this.training?this.boss:null;this.enemySpeed=1;this.respawn=0;this.win=0
    this.event('map',{travel:!reload});this.save()
  }
  clear(a,b,margin=0){return !this.map.blocks.some(o=>overlapsRay(a,b,o,margin))}
  move(a,dx,dz){
    const {halfW,halfH,blocks}=this.map
    for(const k of ['x','z']){
      const limit=(k==='x'?halfW:halfH)-a.r
      let v=clamp(a[k]+(k==='x'?dx:dz),-limit,limit)
      const alt=k==='x'?'z':'x'
      for(const o of blocks){
        const r=(k==='x'?o.w:o.d)/2+a.r,r2=(k==='x'?o.d:o.w)/2+a.r
        if(Math.abs(a[alt]-o[alt])<r2-.00001&&Math.abs(v-o[k])<r)v=o[k]+(a[k]<o[k]?-r:r)
      }
      a[k]=clamp(v,-limit,limit)
    }
  }
  nearby(range=10){
    const p=this.player
    return this.mobs.filter(m=>m.hp>0&&distance(m,p)<range&&this.clear(m,p)).sort((a,b)=>distance(a,p)-distance(b,p))
  }
  get interaction(){
    const p=this.player
    return [...this.map.gates,...this.map.npcs,...this.map.herbs.filter(h=>!h.ready)]
      .filter(o=>distance(o,p)<(o.dest?2.5:2.05)&&this.clear(p,o)).sort((a,b)=>distance(a,p)-distance(b,p))[0]
  }
  use(){
    const o=this.interaction
    if(!o){this.toast('Đến gần người, cổng hoặc thảo dược để tương tác');return}
    if(o.dest){this.enter(o.dest);return}
    if(o.kind){this.event('shop',{kind:o.kind});return}
    o.ready=50;this.data.herbs++;this.fx('loot',o);this.toast('+1 Thảo dược');this.save()
  }
  offers(kind){
    const d=this.data
    if(kind==='elder'){
      if(!d.quest)return [['accept','Nhận nhiệm vụ','Hạ 3 quái bất kỳ',true]]
      if(d.quest===1)return [['quest','Nhận 25 vàng và 1 thuốc',Math.min(d.kills,3)+' / 3 quái đã hạ',d.kills>=3]]
      return []
    }
    if(kind==='smith'||kind==='herbalist')return (kind==='smith'?equipment:['brew']).map(action=>{
      const r=recipe(d,action)
      return [action,r.caption,items[r.output].title,meets(d,r)]
    })
    if(kind==='trader')return Object.entries(trades).map(([action,t])=>[
      action,items[t.id].title,Math.abs(t.price),d.gold>=t.price&&d[t.id]+t.qty>=0])
    return []
  }
  transact(kind,action){
    if(!this.offers(kind).find(o=>o[0]===action)?.[3])return false
    const d=this.data
    if(action==='accept')d.quest=1
    else if(action==='quest'){d.quest=2;d.gold+=25;d.potions++}
    else if(kind==='trader'){
      const t=trades[action]
      d[t.id]+=t.qty;d.gold-=t.price
    }else{
      const r=recipe(d,action),hp=this.maxHP
      d.gold-=r.cost
      for(const [k,n] of Object.entries(r.inputs))if(!equipment.includes(k))d[k]-=n
      d[r.output]++
      if(equipment.includes(action))d.wearing[action]=true
      this.player.hp+=this.maxHP-hp
    }
    this.fx('craft');this.save();return true
  }
  spend(cost){
    const p=this.player
    if(p.st<cost){this.event('feedback',{text:'Thiếu thể lực',tone:'miss'});return false}
    p.st-=cost;p.rest=.38;return true
  }
  input(key,dx=0,dz=0){
    const p=this.player
    if(this.respawn||this.win)return
    if(key==='lock'){
      this.focus=this.focus?null:this.nearby(12)[0]
      this.toast(this.focus?'Đã khóa  ·  '+this.focus.title:'Không khóa mục tiêu')
    }
    if(key==='drill'&&this.training){
      this.drill=(this.drill+1)%drills.length;this.enter('training');return
    }
    if(p.roll>0)return
    if(key==='guard')return this.guard()
    if(key==='roll'&&this.spend(rollCost)){
      const angle=rollAngle(p,dx,dz)
      this.interrupt();p.guard=0;p.hit=0;p.roll=.52;p.inv=.395;p.yaw=angle;this.fx('roll')
    }
    // Ordinary clicks are never buffered. Only skill links can be queued.
    if(key==='attack'&&!p.guard&&!p.hit&&!p.attack)this.swing(p.chain>0?p.combo+1:1)
    if(skillIds.includes(key)&&!p.guard&&!p.hit)this.trySkill(key)
    if(key==='use'&&!p.attack)this.use()
    if(key==='heal'){
      if(!this.training&&!this.data.potions)return this.toast('Đã hết thuốc')
      if(p.hp>=this.maxHP)return this.toast('Máu đã đầy')
      if(!this.training)this.data.potions--
      p.hp=Math.min(this.maxHP,p.hp+55);this.fx('heal');this.save()
    }
  }
  swing(index){
    const p=this.player
    if(!this.spend(7))return
    p.combo=index;p.chain=0
    const m=this.focus||this.nearby(3.6)[0]
    if(m)p.yaw=aim(p,m)
    p.attack={elapsed:0,duration:beats[index-1],dealt:false}
  }
  interrupt(){
    const p=this.player
    p.attack=null;p.chain=0;p.combo=0
  }
  trySkill(id){
    const a=this.player.attack
    if(a&&(!this.linkOpen||a.next!==id))return
    if(this.cooldowns[id]>0){
      this.toast(skills[id].name+' · Hồi sau '+(Math.ceil(this.cooldowns[id]*10)/10).toFixed(1)+'s')
      return
    }
    if(a){
      if(this.player.st>=skills[id].cost)a.queued=id
      else this.event('feedback',{text:'Thiếu thể lực',tone:'miss'})
    }else this.cast(id)
  }
  cast(id,depth=1){
    const p=this.player,s=skills[id],order=this.layout.order
    if(this.cooldowns[id]>0||!this.spend(s.cost))return
    const m=this.focus||this.nearby(s.range+1.8)[0]
    if(m)p.yaw=aim(p,m)
    this.cooldowns[id]=s.cooldown
    p.chain=0;p.combo=0
    p.attack={skill:id,depth,elapsed:0,duration:s.duration,dealt:false,queued:null,
      next:order[order.indexOf(id)+1],origin:{x:p.x,z:p.z,yaw:p.yaw}}
    if(id==='dash')this.skillFx(p.attack)
  }
  skillFx({skill,depth}){
    this.fx(skill)
    if(depth>1)this.fx('combo-'+skill,this.player,depth===3?1.3:1)
  }
  skillDamage(id){return Math.round(this.power*skills[id].multiplier)}
  inSkill(m,a){
    const p=this.player,skill=skills[a.skill]
    if(a.skill==='quake')return distance(m,p)<=skill.range+m.r
    if(a.skill==='crescent')return distance(m,p)<=skill.range+m.r&&Math.cos(aim(p,m)-p.yaw)>=0
    const base=a.origin,dx=m.x-base.x,dz=m.z-base.z
    const forward=axis(base.yaw)
    const before=dx*forward.x+dz*forward.z,side=dx*forward.z-dz*forward.x
    return before>=-.05&&before<=distance(p,base)+1.8+m.r&&Math.abs(side)<=.65+m.r&&this.clear(base,m)
  }
  strike(){
    const p=this.player,a=p.attack,id=a?.skill
    if(id&&id!=='dash')this.skillFx(a)
    else if(!id)this.fx(p.combo===3?'thrust':p.combo%2?'swing':'backhand')
    const n=id?this.skillDamage(id):Math.round(this.power*[1,1.06,1.23,1.27,1.85][Math.max(0,p.combo-1)])
    for(const m of this.mobs){
      if(m.hp<=0||!this.clear(p,m))continue
      const hit=id?this.inSkill(m,a):distance(m,p)<=2.5+m.r&&Math.cos(aim(p,m)-p.yaw)>=.15
      if(!hit)continue
      this.fx('hit',m);m.flash=1
      if(this.frozen){m.flash=.42;m.bank+=n;this.event('number',{m,n,pending:true})}
      else this.damage(m,n)
    }
  }
  damage(m,n){
    this.event('number',{m,n})
    m.hp=Math.max(0,m.hp-n);m.flash=1
    if(!m.hp){
      m.attack=null;m.dead=.001;m.pose='dead'
      if(this.focus===m)this.focus=null
      this.fx('death',m,m.boss?1.6:1)
      if(this.training){this.respawn=1.6;return}
      if(m.minion)return
      const d=this.data
      this.gainXP(m.boss?30:10)
      d.kills++;d.fiber++;d.ore+=m.boss?4:1;d.gold+=m.boss?20:3
      if(m.boss){
        d.rare++;d[this.map.id]=true
        this.fx('victory');this.toast(m.title+'  ·  +1 lõi hiếm  ·  +30 XP')
        if(this.map.id==='dungeon'){d.wins++;this.win=1.6}
      }else this.toast('+1 da   ·   +1 mảnh đá   ·   +3 vàng   ·   +10 XP')
      this.save()
    }else if(!m.attack&&!m.stun&&!m.stunPending)m.hit=.18
    if(m.boss&&m.hp>0&&m.hp<m.max*.3&&!m.rage){m.rage=true;this.fx('rage',m,1.5);m.wait*=.5}
  }
  threats(){
    const p=this.player
    return this.mobs.filter(m=>m.hp&&m.attack&&!m.attack.landed&&(m.attack.contact??(touches(m,p)&&this.clear(m,p))))
      .sort((a,b)=>a.attack.left-b.attack.left)
  }
  get prompt(){return this.threats()[0]}
  guard(){
    if(!this.spend(parry.cost))return
    const p=this.player,m=this.threats().find(e=>!e.attack.wide)
    const a=m?.attack
    this.interrupt();p.guard=.23;p.hit=0;p.deflect=a?.type==='thrust'
    if(m)p.yaw=aim(p,m)
    // A failed gesture changes only stamina and pose. Only resolve() can injure the hero.
    const phase=a&&parryPhase(a)
    if(this.frozen||!a||phase.rating==='miss'){
      this.fx('guard');this.record('miss',a&&phase.zone===0?'Quá sớm':this.prompt?.attack.wide?'Phải né':'Hụt');return
    }
    m.attack=null;m.wait=0
    if(phase.rating==='good'){this.fx('good');this.record('good','Good');return}
    this.frozen=parry.freeze;this.victim=m;this.enemySpeed=parry.worldRate
    m.wait=parry.freeze*parry.worldRate;m.hit=.18;m.pose='hit';m.progress=0
    const vec=axis(m.yaw)
    this.move(m,-vec.x*.26,-vec.z*.26)
    m.yaw+=p.deflect?-.62:.45
    this.fx('perfect',p,1.3);this.record('perfect','Perfect')
  }
  record(tone,text){
    this.stats[tone]++;this.data[tone]++
    this.event('feedback',{tone,text})
  }
  release(){
    const victim=this.victim
    this.frozen=0;this.victim=null;this.enemySpeed=1
    victim.attack=null;victim.wait=0
    for(const m of this.mobs)if(m.bank){
      const n=m.bank;m.bank=0;this.fx('release',m,1.5);this.damage(m,n)
    }
    if(victim.hp>0&&victim.boss){
      victim.stunPending=true
      if(victim.hit){victim.pose='hit';victim.progress=0}
      else this.startStun(victim)
    }
  }
  startStun(m){
    m.stunPending=false;m.stun=parry.stun;m.pose='stun';m.progress=0
    this.event('stun',{m})
  }
  windup(m,type){
    const wide=['heavy','line','area'].includes(type)
    const duration=({attack:.84,thrust:.92,area:1.32,heavy:1.18,line:1.08,summon:1.4}[type])*(m.rage?.78:1)
    const width=type==='line'?2.7:type==='thrust'?1.65:0
    const range=({attack:m.reach+.55,thrust:m.reach+1.35,area:5.3,heavy:m.reach+1.1,line:10,summon:0})[type]
    m.attack={type,yaw:m.yaw,left:duration,duration,range,width,wide,landed:false,cue:false}
  }
  resolve(m){
    const a=m.attack,p=this.player
    a.landed=true
    if(a.type==='summon'){
      for(const dir of [-1,1]){
        if(this.mobs.filter(o=>o.minion&&o.hp>0).length>=2)break
        const child=spawn(m.kind==='warden'?'wolf':'wraith',m.x,m.z)
        child.minion=true;child.hp=child.max=35;this.move(child,dir*2.2,1.35)
        this.mobs.push(child);this.fx('summon',child)
      }
      return
    }
    this.fx(a.wide?'impact':a.type==='thrust'?'thrust':'enemy',m,m.boss?1.55:1)
    if(a.type==='line')for(let i=2;i<=10;i+=2)this.fx('impact',{x:m.x+Math.sin(a.yaw)*i,z:m.z+Math.cos(a.yaw)*i},.7)
    if(this.frozen||p.hp<=0||p.inv>0||!(a.contact??(touches(m,p,a)&&this.clear(p,m))))return
    const n=Math.round(m.damage*(a.wide?1.35:1))
    p.hp=Math.max(0,p.hp-n);p.hit=.21;p.flash=1;this.interrupt();p.inv=.34
    this.fx('hurt');this.event('number',{m:p,n:-n})
    if(!p.hp){
      this.respawn=2;p.dead=.001;p.pose='dead'
      this.data.deaths++;this.save()
    }
  }
  enemy(m,dt){
    const p=this.player
    m.time+=dt
    if(m.stun){
      m.stun=Math.max(0,m.stun-dt)
      m.pose='stun';m.progress=1-m.stun/parry.stun
      if(m.stun>1e-9)return
      m.stun=0
    }
    m.hit=Math.max(0,m.hit-dt)
    if(m.stunPending){
      if(m.hit>1e-9){m.pose='hit';m.progress=1-m.hit/.18}
      else {m.hit=0;this.startStun(m)}
      return
    }
    const d=distance(p,m),visible=this.clear(p,m)
    if(m.attack){
      const a=m.attack
      a.left-=dt;m.pose=a.type;m.progress=Math.min(1,.75*(1-a.left/a.duration))
      // Snapshot collision at contact. Keep parry available through the late Good band.
      if(!a.landed&&a.left<=1e-9){
        if(melee(a)&&a.contact===undefined)a.contact=visible&&touches(m,p,a)&&p.inv<=0
        if(!melee(a)||!a.contact||a.left<=-parry.good/2+1e-9)this.resolve(m)
      }
      if(a.left<-a.duration/3){
        m.attack=null;m.wait=(m.boss&&m.step%7===1?.07:m.boss?.77:.96)*(m.rage?.52:1)
      }
      return
    }
    m.active=(this.training||d<(m.active?12:m.boss?8:6.2))&&visible
    m.wait=Math.max(0,m.wait-dt)
    const target=m.active?p:{x:m.home.x+Math.sin(m.time*.53)*1.25,z:m.home.z+Math.sin(m.time*.76)*.72}
    m.pose='idle';m.progress=0
    if(m.hit>0){m.pose='hit';m.progress=1-m.hit/.18;return}
    if(m.active||distance(target,m)>.35)m.yaw=aim(m,target)
    if((m.active&&d>m.reach-.16)||(!m.active&&distance(target,m)>.35)){
      const fast=m.active&&d>m.reach+.35
      const speed=(fast?m.speed*(m.rage?1.45:1.15):m.active?m.speed:.6)*dt
      this.move(m,Math.sin(m.yaw)*speed,Math.cos(m.yaw)*speed)
      m.pose=fast?'run':'walk'
    }else if(m.active&&!m.wait){
      const pattern=this.training?['attack','thrust','attack','area','thrust','line']:
        m.boss?['attack','thrust','area','attack','line','summon','thrust']:
        ['boar','stag','sentinel','wolf'].includes(m.kind)?['thrust','attack','heavy']:['attack','heavy','thrust']
      const type=this.training&&this.drill?drills[this.drill]:pattern[m.step%pattern.length]
      this.windup(m,type);m.combo=m.step%3+1;m.step++
    }
  }
  hero(dt,dx,dz){
    const p=this.player
    for(const id of skillIds){
      const left=this.cooldowns[id]-dt
      this.cooldowns[id]=left<1e-9?0:left
    }
    if(p.chain>0){
      p.chain=Math.max(0,p.chain-dt)
      if(p.chain<1e-9){p.chain=0;p.combo=0}
    }
    p.time+=dt;p.hit=Math.max(0,p.hit-dt);p.inv=Math.max(0,p.inv-dt);p.rest=Math.max(0,p.rest-dt);p.guard=Math.max(0,p.guard-dt)
    if(this.focus&&(!this.focus.hp||distance(p,this.focus)>14||!this.clear(p,this.focus)))this.focus=null
    if(p.roll){
      p.roll=Math.max(0,p.roll-dt);p.pose='roll';p.progress=1-p.roll/.52
      const speed=dt*(3.3+5.7*Math.sin(Math.PI*p.progress))
      this.move(p,Math.sin(p.yaw)*speed,Math.cos(p.yaw)*speed);return
    }
    if(this.focus&&!p.attack&&!p.guard)p.yaw=aim(p,this.focus)
    const a=p.attack
    if(a){
      const prev=a.elapsed/a.duration
      a.elapsed+=dt
      p.pose=a.skill||(p.combo===3?'thrust':'attack');p.progress=Math.min(1,a.elapsed/a.duration)
      if(a.skill==='dash'&&prev<.45){
        const step=(Math.min(.45,p.progress)-prev)*skills.dash.range/.45
        const dir=axis(p.yaw)
        this.move(p,dir.x*step,dir.z*step)
      }
      if(!a.dealt&&p.progress>=.45){a.dealt=true;this.strike()}
      if(a.elapsed>=a.duration-1e-9){
        p.attack=null
        if(a.queued)this.cast(a.queued,a.depth+1)
        else if(!a.skill&&p.combo<5)p.chain=chainTimeout
        else p.combo=0
      }
    }else if(p.hit){p.pose='hit';p.progress=1-p.hit/.21}
    else if(p.guard){p.pose=p.deflect?'deflect':'parry';p.progress=1-p.guard/.23}
    else{
      p.pose=dx||dz?'run':'idle';p.progress=0
      if(!p.rest)p.st=Math.min(this.maxST,p.st+26*dt)
    }
    if((dx||dz)&&!a?.skill){
      const angle=Math.atan2(dx,dz)
      if(!this.focus&&!a&&!p.guard)p.yaw=angle
      const speed=(a?1.8:p.guard||p.hit?.85:5.5)*dt
      this.move(p,Math.sin(angle)*speed,Math.cos(angle)*speed)
    }
  }
  step(dt,dx=0,dz=0){
    const p=this.player
    this.totalTime+=dt
    const danger=!this.frozen&&this.threats().find(m=>melee(m.attack)&&m.attack.left<=parry.slow+1e-9)
    this.enemySpeed=this.frozen?parry.worldRate:danger?parry.rate:1
    const worldDt=dt*this.enemySpeed
    this.worldTime+=worldDt
    for(const m of [p,...this.mobs]){
      if(m.dead){m.dead+=worldDt;m.progress=Math.min(1,m.dead/.9)}
      m.flash=Math.max(0,m.flash-dt*7)
    }
    if(this.win){
      this.win=Math.max(0,this.win-dt);if(!this.win)this.event('victory')
      return
    }
    if(this.respawn){
      this.respawn=Math.max(0,this.respawn-dt)
      if(!this.respawn)this.enter(this.map.id,true)
      return
    }
    this.data.seconds+=dt;this.checkpoint+=dt
    if(this.checkpoint>=5){this.save();this.checkpoint=0}
    this.map.herbs.forEach(h=>h.ready=Math.max(0,h.ready-worldDt))
    this.mobs=this.mobs.filter(m=>!m.minion||m.dead<1.2)
    this.hero(dt,dx,dz)
    this.dodgeYaw=rollAngle(p,dx,dz)
    if(danger&&!danger.attack.cue){danger.attack.cue=true;this.fx('cue')}
    for(const m of this.mobs)if(m.hp>0&&!this.respawn)this.enemy(m,!this.frozen&&(m.stun||m.stunPending)?dt:worldDt)
    if(this.frozen){
      this.frozen-=dt
      if(this.frozen<=1e-9)this.release()
    }
    for(const m of this.mobs)if(m.hp>0){
      const d=distance(p,m),radius=p.r+m.r
      if(d<radius){
        const dir=axis(aim(m,p))
        this.move(p,dir.x*(radius-d),dir.z*(radius-d))
      }
    }
  }
}
