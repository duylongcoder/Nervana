import {createPreview} from './player.js'
import {studio} from './studio.js'
import {beats} from '../game.js'
import {skills} from '../skills.js'
const $=id=>document.getElementById(id)
const paths={
 light:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5 M17 12a5 5 0 1 1-10 0a5 5 0 0 1 10 0',
 full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 head:'M3 21c2-8 16-8 18 0M7 8a5 5 0 1 0 10 0A5 5 0 1 0 7 8',
 chest:'M2 5l6-3q4 6 8 0l6 3-4 6v8l-6 3-6-3v-8zM7 10l5 4 5-4',
 plus:'M4 12h16m-8-8v16',minus:'M4 12h16',
 reset:'M3 4v6h6M3 10a9 9 0 1 1 1 7',
 spin:'M12 5C6 5 2 8 2 11s4 6 10 6h3m-4-4 4 4-4 4M16 5.5c8 2 8 8 3 10',
 pause:'M7 5h3v14H7zM14 5h3v14h-3z',play:'M6 4l14 8-14 8z'
}
const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[k]}"/></svg>`
for(const el of document.querySelectorAll('i[data-icon]'))el.outerHTML=icon(el.dataset.icon)
function start(){
  const canvas=document.querySelector('canvas')
  const {renderer,scene,camera,floor,shadow,light}=studio(canvas)
  const hero=createPreview()
  scene.add(hero.root)
  let state='portrait',time=0,elapsed=0,last=performance.now(),paused=false,spin=false,lighting=0,dirty=true
  const view={},target={}
  function reset(){Object.assign(target,{yaw:.24,pitch:.095,x:0,y:.947,zoom:1});setSpin(false);dirty=true}
  function size(){
    renderer.setPixelRatio(Math.min(devicePixelRatio,2,2600/innerWidth))
    renderer.setSize(innerWidth,innerHeight)
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
    dirty=true
  }
  function setSpin(v){spin=v;$('spin').setAttribute('aria-pressed',spin)}
  function pause(){
    paused=!paused;$('pause').innerHTML=icon(paused?'play':'pause')
    $('pause').title=(paused?'Tiếp tục':'Tạm dừng')+' (Space)'
  }
  function zoom(k){target.zoom=Math.max(.54,Math.min(5.8,target.zoom*k))}
  reset();Object.assign(view,target);size()
  addEventListener('resize',size)
  const pointers=new Map()
  const gap=()=>{const [a,b]=[...pointers.values()];return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)}
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e);setSpin(false)}
  canvas.onlostpointercapture=e=>pointers.delete(e.pointerId)
  canvas.onpointermove=e=>{
    const prev=pointers.get(e.pointerId)
    if(!prev)return
    const dist=pointers.size===2?gap():0
    pointers.set(e.pointerId,e)
    const dx=e.clientX-prev.clientX,dy=e.clientY-prev.clientY
    if(dist){zoom(gap()/dist);return}
    if(e.shiftKey||e.buttons===2){
      target.y=Math.min(2.12,Math.max(-.2,target.y+dy*2.52/innerHeight/view.zoom))
      target.x=Math.min(.95,Math.max(-.95,target.x-dx*2.52/innerHeight/view.zoom))
    }else{
      target.yaw+=dx*.009
      target.pitch=Math.min(1.3,Math.max(-.85,target.pitch+dy*.007))
    }
  }
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0016))}
  canvas.ondblclick=reset
  $('plus').onclick=()=>zoom(1.25);$('minus').onclick=()=>zoom(.8)
  $('reset').onclick=reset
  $('spin').onclick=()=>setSpin(!spin)
  $('pause').onclick=pause
  $('head').onclick=()=>{reset();Object.assign(target,{yaw:.16,pitch:.02,y:1.717,zoom:4.36})}
  $('chest').onclick=()=>{reset();Object.assign(target,{yaw:.23,pitch:.09,y:1.244,zoom:2.16})}
  $('light').onclick=()=>{
    lighting=(lighting+1)%3;light(lighting)
    $('light').lastElementChild.textContent=['Trung tính','Nắng chiều','Ánh sáng lạnh'][lighting]
    document.body.className=['','warm','bright'][lighting];dirty=true
  }
  $('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
  document.onkeydown=e=>{
    if(e.code==='Space'&&!e.repeat){e.preventDefault();pause()}
    if(e.key==='Home')reset()
  }
  for(const btn of $('poses').children)btn.onclick=()=>{
    state=btn.dataset.state;elapsed=0
    if(paused)pause()
    for(const other of $('poses').children)other.setAttribute('aria-pressed',other===btn)
    if(target.zoom>1.3)reset()
    target.zoom=state==='attack'||state==='crescent'?.745:state==='parry'?.85:1
  }
  function pose(){
    let action=state,progress=0,combo=1
    if(state==='attack'){
      let t=elapsed%(beats.reduce((a,b)=>a+b,0)+.72)
      for(const len of beats){
        if(t<len){progress=t/len;break}
        combo++;t-=len
      }
      if(combo>5)action='portrait'
    }else if(state==='parry'||state==='crescent'){
      const t=elapsed%1.65
      if(state==='parry'){
        if(t<.23)progress=t/.23
        else if(t>=.8&&t<1.03){action='deflect';progress=(t-.8)/.23}
        else action='portrait'
      }else if(t<skills.crescent.duration)progress=t/skills.crescent.duration
      else action='portrait'
    }
    hero.update({time,state:action,progress,combo})
    hero.root.position.y=.012
  }
  function frame(now){
    const dt=Math.min(.09,(now-last)*.001);last=now
    if(!paused){time+=dt;elapsed+=dt;pose();dirty=true}
    if(spin)target.yaw+=.48*dt
    for(const k in target){
      if(Math.abs(target[k]-view[k])>.00001)dirty=true
      view[k]+=(target[k]-view[k])*(dt>.07?1:1-Math.exp(-dt*19))
    }
    if(dirty){
      const {yaw,pitch,x,y,zoom:z}=view
      hero.root.rotation.y=yaw
      const d=5.04/z*Math.max(1,.66/camera.aspect)
      camera.position.set(x,y+d*Math.sin(pitch),d*Math.cos(pitch))
      camera.lookAt(x,y,0)
      floor.visible=shadow.visible=camera.position.y>.012
      renderer.render(scene,camera)
      dirty=false
    }
    requestAnimationFrame(frame)
  }
  frame(performance.now());$('notice').hidden=true
}
try{start()}catch(e){$('notice').textContent='Không dựng được mô hình. Hãy mở bằng trình duyệt hỗ trợ WebGL 2.';console.error(e)}
