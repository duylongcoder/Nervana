import {icon,key} from './icons.js'
import {art} from './art.js'
import {skills,skillIds,linkAt} from './skills.js'
import {distance,parry,parryPhase,rollCost,names,chainTimeout} from './game.js'
import {areas} from './maps.js'

export const $=id=>document.getElementById(id)
const put=(el,html)=>{if(el.stored!==html){el.innerHTML=html;el.stored=html}}
const place=(el,p)=>el.style.transform=`translate3d(${Math.round(p.x)}px,${Math.round(p.y)}px,0) translate(-50%,-100%)`
const meter=(el,n,max,title)=>{
  el.firstElementChild.style.transform='scaleX('+Math.max(0,n/max)+')'
  if(title)el.lastElementChild.textContent=title+'  '+Math.ceil(n)+' / '+max
}
const bands=['#913e47','#45e1ce','#ffbd36','#45e1ce','#913e47']
const circle=`<svg class="dial" viewBox="0 0 180 180" fill="none">
  <circle cx="90" cy="90" r="60" stroke="#05141bb0" stroke-width="44"/>
  ${bands.map((color,i)=>`<circle cx="90" cy="90" r="${76-8*i}" stroke="${color}" opacity="${i===2?1:.78}" stroke-width="6.5"/>`).join('')}
  <path d="M85 1H95L90 9Z M85 179H95L90 171Z M1 85V95L9 90Z M179 85V95L171 90Z" fill="#ffeac5"/>
  <circle id="iris" cx="90" cy="90" r="80" stroke="white" stroke-width="3.4"/>
  </svg>`
const bar=`<div id="track">${bands.map(c=>`<i style="background:${c}"></i>`).join('')}<b></b></div>`
const stages=['Phối hợp','Quật ngang','Đâm lao','Chấn động','Địa chấn']
export class Hud {
  constructor(stage){
    this.stage=stage;this.tags=new Map();this.notes={}
    this.hp=document.querySelector('.hp');this.st=document.querySelector('.st')
    this.seal=document.querySelector('.seal');this.seal.innerHTML='<span></span>'
    $('wallet').innerHTML=art('gold')+'<span></span>'
    $('potion').innerHTML=key('R')+art('potions')+'<span></span>'
    this.hotbar={}
    for(const id of skillIds){
      const el=document.createElement('div')
      el.className='hotkey';el.style.setProperty('--hue',skills[id].color)
      el.innerHTML=art(id)+'<i></i><b></b><kbd></kbd>'
      this.hotbar[id]=el
      $('hotbar').appendChild(el)
    }
    for(const button of document.querySelectorAll('.tools button')){button.innerHTML=icon(button.dataset.action);button.setAttribute('aria-label',button.title)}
    $('keys').innerHTML=[['WASD','Di chuyển'],['Tab','Trỏ chuột'],['left','Đánh'],['right','Parry'],['Space','Né'],['Q','Khóa'],['E','Tương tác'],['H','Hướng dẫn']].map(([k,s])=>
      '<span>'+(['left','right'].includes(k)?icon(k):key(k))+' '+s+'</span>').join('')
    this.radar=$('radar').getContext('2d')
  }
  reset(g){
    this.tags.clear();$('labels').replaceChildren()
    for(const id of ['toast','feedback','fallen','cue','evade','link','chain','context','freeze','target','levelup'])$(id).hidden=true
    this.notes={};this.nextRadar=0
    $('tracker').hidden=g.training
    $('zone').firstElementChild.textContent=g.training?'Đấu tập parry':areas[g.map.id]
    $('zone').classList.toggle('practice',g.training)
  }
  show(id,text,t,tone=''){
    const el=$(id);el.className=tone;el.textContent=text;el.hidden=false
    this.notes[id]=t
  }
  number(m,n,pending){
    const el=document.createElement('div')
    el.className='damage'+(pending?' held':n<0?' red':'')
    const pos=this.stage.project(m,(this.stage.roster.get(m)?.height||1.8)*.77)
    el.style.left=pos.x+42+'px';el.style.top=pos.y+'px';el.textContent=(pending?'+':'')+n
    $('labels').appendChild(el);el.onanimationend=()=>el.remove()
  }
  tag(item,html,elevation,style){
    let el=this.tags.get(item)
    if(!el){
      el=document.createElement('div');el.className='tag '+style;this.tags.set(item,el);$('labels').appendChild(el)
    }
    const pos=this.stage.project(item,elevation)
    el.hidden=!pos.inside||pos.y<35||pos.y>innerHeight-58
    if(!el.hidden){put(el,html);place(el,pos)}
  }
  map(g){
    const ctx=this.radar,m=g.map,w=300/(m.halfW*2+2),h=300/(m.halfH*2+2)
    ctx.clearRect(0,0,300,300);ctx.save();ctx.translate(150,150)
    for(const o of m.blocks){
      ctx.fillStyle=o.type==='wall'?'#c5c2b5':o.type==='tree'?'#3f917b':'#aaa17d'
      ctx.fillRect(w*(o.x-o.w/2),h*(o.z-o.d/2),o.w*w,o.d*h)
    }
    const dot=(o,c,r)=>{
      ctx.fillStyle=c;ctx.beginPath();ctx.arc(o.x*w,o.z*h,r,0,Math.PI*2);ctx.fill()
    }
    for(const o of m.npcs)dot(o,'#ffe38b',7)
    for(const o of m.gates)dot(o,'#68fff6',9)
    for(const o of m.herbs)if(!o.ready)dot(o,'#95e575',4.2)
    for(const o of g.mobs)if(o.hp)dot(o,o.boss?'#ff994c':'#fc6052',o.boss?11:5.4)
    const p=g.player
    ctx.translate(p.x*w,p.z*h);ctx.rotate(-p.yaw)
    ctx.beginPath();ctx.moveTo(0,15);ctx.lineTo(10,-11);ctx.lineTo(0,-7);ctx.lineTo(-10,-11);ctx.closePath()
    ctx.lineWidth=3;ctx.strokeStyle='#122729';ctx.stroke();ctx.fillStyle='#fff';ctx.fill();ctx.restore()
    $('tracker').lastElementChild.textContent=m.id==='village'?'Cổng rừng ở phía bắc':m.id==='forest'?'Mê cung phía bắc':'Lần vào '+g.data.seed
  }
  parry(g){
    const cue=$('cue'),evade=$('evade'),p=g.player
    const threats=g.frozen||g.respawn||g.win?[]:g.threats()
    const wide=threats.find(e=>e.attack.wide)?.attack
    const foot=this.stage.project(p,0)
    evade.hidden=!wide||!!p.roll
    if(!evade.hidden){
      evade.className=wide.left<.38?'urgent':''
      evade.style.left=foot.x+'px';evade.style.top=Math.min(innerHeight*.85,foot.y+innerHeight*.115)+'px'
      put(evade,(p.st<rollCost?'Thiếu thể lực':key('Space')+(wide.left<.38?' Né ngay':' Né · '+names[wide.type])))
    }
    const m=threats.find(e=>!e.attack.wide)||(!g.frozen&&!g.respawn&&g.mobs.find(e=>
      e.attack?.contact&&e.attack.landed&&e.attack.left>-parry.good/2-parry.follow))
    cue.hidden=!m
    if(!m)return
    const a=m.attack,slider=!!a.width,{zone,position,rating}=parryPhase(a)
    const from=this.stage.project(p,1.05),to=this.stage.project(m,this.stage.roster.get(m).height*.48)
    cue.style.left=Math.max(innerWidth*.18,Math.min(innerWidth*.82,(from.x+to.x)*.5))+'px'
    cue.style.top=Math.max(innerHeight*.31,Math.min(innerHeight*.68,(from.y+to.y)*.5))+'px'
    const label=zone===0?(slider?names[a.type]:'Parry'):zone===4?'Miss':zone===2?'Perfect':'Good'
    cue.className=(slider?'slider':'circle')+' '+rating+(a.left>parry.slow?' approach':'')
    put(cue,`<div class="indicator">${slider?bar:circle}</div><span>${icon('right')}${label}</span>`)
    if(slider)cue.querySelector('#track b').style.left=position*100+'%'
    else $('iris').setAttribute('r',80-40*position)
  }
  commands(g){
    const {player:p,data:d,layout}=g,a=p.attack
    const sig=layout.order.join()
    if(this.order!==sig){
      for(const id of layout.order)$('hotbar').appendChild(this.hotbar[id])
      this.order=sig
    }
    for(const id of skillIds){
      const el=this.hotbar[id],remaining=g.cooldowns[id]
      el.querySelector('kbd').textContent=layout.keys[id]
      el.querySelector('b').textContent=remaining>0?(Math.ceil(remaining*10)/10).toFixed(1):''
      el.querySelector('i').style.height=remaining/skills[id].cooldown*100+'%'
      el.classList.toggle('faded',p.st<skills[id].cost)
    }
    $('xp-mini').firstElementChild.style.width=100*d.xp/g.nextXP+'%'
    this.seal.firstElementChild.textContent=d.level
    document.querySelector('.tools [data-action="profile"]').classList.toggle('unspent',d.points>0)
    $('wallet').hidden=g.training
    $('wallet').lastElementChild.textContent=d.gold.toLocaleString('vi-VN')
    $('potion').lastElementChild.textContent='× '+(g.training?'∞':d.potions)
    const link=$('link'),chain=$('chain')
    const next=a?.next
    link.hidden=!g.linkOpen||g.cooldowns[next]>0||p.st<skills[next].cost||!!g.respawn||!!g.win
    if(!link.hidden){
      const s=skills[next]
      link.style.setProperty('--hue',s.color)
      put(link,`<div>${art(next)}<i></i>${key(layout.keys[next])}</div><strong>${s.name}</strong>`)
      link.querySelector('i').style.transform='scaleY('+(a.elapsed/a.duration-linkAt)/(1-linkAt)+')'
    }
    chain.hidden=!!a?.skill||(!a&&!p.chain)||!!g.respawn||!!g.win
    if(chain.hidden)return
    put($('gems'),beatsHTML(p.combo))
    chain.className='normal '+(a?'':'open')
    chain.querySelector('.timing i').style.width=(a?a.elapsed/a.duration:p.chain/chainTimeout)*100+'%'
    chain.lastElementChild.textContent=a?'Đòn '+p.combo+' / 5':'Nối đòn '+(p.combo+1)+' · '+(Math.ceil(10*p.chain)/10).toFixed(1)+'s'
  }
  draw(g,showKeys){
    const p=g.player,d=g.data,b=g.bossFight,t=g.totalTime
    for(const id in this.notes)if(t>=this.notes[id])$(id).hidden=true
    meter(this.hp,p.hp,g.maxHP,'HP');meter(this.st,p.st,g.maxST,'ST')
    this.st.classList.toggle('empty',p.st<parry.cost)
    $('keys').hidden=!showKeys
    $('boss').hidden=!b
    if(b){
      $('boss').firstElementChild.textContent=b.title+(b.stun?'  ·  Choáng':b.rage?'  ·  Cuồng bạo':'')
      $('boss').classList.toggle('rage',b.rage)
      meter($('boss').children[1],b.hp,b.max)
      $('boss').lastElementChild.textContent=b.hp+' / '+b.max
    }
    if(g.training){
      put($('info'),`${key('T')} Đổi đòn · ${stages[g.drill]} <br><b>${g.stats.perfect}</b> Perfect　<em>${g.stats.good}</em> Good　${g.stats.miss} Hụt`)
    }else{
      const message=d.quest===1?(d.kills>=3?'Gặp trưởng làng nhận thưởng':'Hạ quái  ·  '+d.kills+' / 3'):
        g.map.id==='village'?d.quest===2?'Khám phá khu rừng':'Gặp trưởng làng':g.map.id==='forest'?(d.forest?'Đã hạ Hộ Thần Rừng':'Khám phá khu rừng'):(d.dungeon?'Đã hạ Bạo Chúa Đá':'Tìm phòng boss')
      const task=d.quest===1
      put($('info'),icon('quest')+'<div><small>'+(task?'Bảo vệ Ngọc Lâm':'Hành trình')+'</small><span>'+message+'</span></div>')
      if(t>=this.nextRadar){this.map(g);this.nextRadar=t+.075}
    }
    this.commands(g)
    for(const [item,el] of this.tags) {
      el.hidden=true
      if(item.minion&&!g.mobs.includes(item)){this.tags.delete(item);el.remove()}
    }
    for(const npc of g.map.npcs)this.tag(npc,`<strong>${npc.title}</strong><small>${npc.action}</small>`,2.25,'npc')
    for(const gate of g.map.gates)this.tag(gate,'◇　'+gate.title,1.3,'gate')
    for(const m of g.mobs)if(m.hp&&!m.boss&&distance(m,p)<8&&g.clear(m,p)){
      this.tag(m,`${m.title}<i><b style="width:${m.hp/m.max*100}%"></b></i>`,this.stage.roster.get(m).height+.14,'mob')
    }
    $('target').hidden=!g.focus||!!g.respawn
    if(g.focus){
      const pos=this.stage.project(g.focus,this.stage.roster.get(g.focus).height*.52)
      if(pos.inside)place($('target'),pos)
      else $('target').hidden=true
    }
    const o=g.interaction
    $('context').hidden=!o||!!g.respawn
    if(o)put($('context'),key('E')+' '+(o.dest?'Đến '+o.title:o.action||'Hái thảo dược'))
    this.parry(g)
    $('aura').className=p.flash>.5?'hurt':g.frozen?'':g.enemySpeed<1?'slow':''
    $('freeze').hidden=!g.frozen
    if(g.frozen){
      const bank=g.mobs.reduce((s,m)=>s+m.bank,0)
      $('freeze').firstElementChild.textContent=`Phản công  ·  ${g.frozen.toFixed(1)}s  ·  Dồn ${bank}`
      $('freeze').lastElementChild.style.transform='scaleX('+g.frozen/parry.freeze+')'
    }
    $('fallen').hidden=!g.respawn
    if(g.respawn)$('fallen').textContent=p.hp?'Hoàn tất lượt tập':'Gục ngã'
  }
}
function beatsHTML(n){return Array.from({length:5},(_,i)=>'<b class="'+(i<n?'lit':'')+'"></b>').join('')}
