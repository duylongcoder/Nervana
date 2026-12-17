import {Game} from './game.js'
import {areas} from './maps.js'
import {Stage} from './scene.js'
import {Hud,$} from './hud.js'
import {icon,key} from './icons.js'
import {Panels,optionsPage} from './panels.js'
import {skillIds} from './skills.js'

const storage='nervana.v1.'
let fallback=false,errorTimer
function message(text){
  $('error').hidden=false;$('error').textContent=text;clearTimeout(errorTimer)
  errorTimer=setTimeout(()=>$('error').hidden=true,5500)
}
function read(k){
  try{return JSON.parse(localStorage.getItem(storage+k))}catch{return null}
}
function write(k,v){
  try{localStorage.setItem(storage+k,JSON.stringify(v))}catch{
    if(!fallback)message('Trình duyệt chặn lưu cục bộ. Tiến độ chỉ giữ trong lần mở này.')
    fallback=true
  }
}
const settings={parrySize:100,master:100,combat:85,ui:75,combatMuted:false,uiMuted:false,mute:false,light:false,shake:true,showKeys:true,...read('options')}
let save=read('progress'),game=null,panel='',selected=0,previous=0,needsScene=false,arrival=false,shop=''
const stage=new Stage(),hud=new Hud(stage),held=new Set()
const book=new Panels($('panel'),stage.fx)
const pages=['bag','profile','skills','shop']
const actions={KeyE:'use',KeyR:'heal',KeyQ:'lock',Space:'roll',KeyT:'drill'}
const pauseKeys={Escape:'pause',KeyH:'help',KeyB:'bag',KeyC:'profile',KeyK:'skills'}
function axis(){
  const x=Number(held.has('KeyD'))-Number(held.has('KeyA'))
  const z=Number(held.has('KeyS'))-Number(held.has('KeyW'))
  const sin=Math.sin(stage.yaw),cos=Math.cos(stage.yaw)
  return [x*cos+z*sin,z*cos-x*sin]
}
function mix(){
  stage.fx.setMix({master:settings.master/100,combat:settings.combatMuted?0:settings.combat/100,ui:settings.uiMuted?0:settings.ui/100})
  stage.fx.setMuted(settings.mute)
}
function apply(){
  mix()
  $('cue').style.setProperty('--size',settings.parrySize/100)
  stage.reduced=settings.light;stage.resize()
  const sound=document.querySelector('.utilities [data-action=sound]')
  sound.innerHTML=icon(settings.mute?'mute':'sound')
  sound.title=settings.mute?'Bật âm thanh':'Tắt âm thanh'
  sound.setAttribute('aria-label',sound.title)
  const full=document.querySelector('.utilities [data-action=fullscreen]')
  full.innerHTML=icon(document.fullscreenElement?'shrink':'fullscreen')
  full.title=document.fullscreenElement?'Thoát toàn màn hình':'Toàn màn hình'
}
function choose(index){
  const list=$('choices').children
  selected=(index+list.length)%list.length
  for(let i=0;i<list.length;i++)list[i].classList.toggle('active',i===selected)
}
function menu(){
  if(game){game.save();game=null;stage.stop()}
  close();$('title').hidden=false;$('play').hidden=true
  const choices=[[save?'continue':'journey',save?'Tiếp tục':'Bắt đầu hành trình'],['training','Đấu tập parry'],['help','Hướng dẫn'],['settings','Cài đặt']]
  $('choices').innerHTML=choices.map(([action,label])=>`<button class="choice" data-action="${action}">${icon(action)}${label}<i></i></button>`).join('')
  Array.from($('choices').children).forEach((el,i)=>{
    el.onpointerenter=el.onfocus=()=>choose(i)
  })
  choose(0);apply()
}
const row=(action,title,extra='',primary=false,disabled=false)=>`<button class="row ${primary?'primary':''}" data-action="${action}" ${disabled?'disabled':''}><span>${title}${extra?'<small>'+extra+'</small>':''}</span>${icon('arrow')}</button>`
const goods=(a,b)=>`<div class="goods">${a}<span>${b}</span></div>`
const grid=pairs=>'<div class="grid">'+pairs.map(([a,b])=>goods(a,b)).join('')+'</div>'
const buttons=(...items)=>'<div class="rows">'+items.join('')+'</div>'
function open(name){
  panel=name;held.clear()
  releaseMouse()
  $('overlay').hidden=false
  $('panel').className=''
  $('panel').scrollTop=0
  if(pages.includes(name))return book.show(name,game,shop)
  const d=game?.data
  let title,content
  if(name==='pause'){
    title='Tạm dừng'
    content='<p>'+areas[game.map.id]+(game.training?'  ·  Đấu tập':fallback?'  ·  Chưa lưu được trên máy':'  ·  Tự lưu trên máy')+'</p>'+
      buttons(row('close','Tiếp tục','',true),game.training?row('reset','Tập lại từ đầu'):row('profile','Nhân vật và trang bị'),row('skills','Kỹ năng'),row('help','Hướng dẫn'),row('settings','Cài đặt'),row('menu','Về màn hình chính'))
  }
  if(name==='settings'){
    title='Cài đặt'
    content=optionsPage(settings,!game&&!!save)
  }
  if(name==='confirm'){
    title='Bắt đầu lại?';content='<p>Bản lưu hiện tại ở '+areas[save.area]+' sẽ được thay bằng hành trình mới. Mọi trang bị và vật phẩm cũ sẽ mất.</p>'+buttons(row('settings','Giữ bản lưu','',true),row('journey','Bắt đầu lại'))
  }
  if(name==='help'){
    title='Hướng dẫn'
    content=`<div class="help">${grid([['Di chuyển','W A S D'],['Xoay / nghiêng','Di chuột'],['Hiện / ẩn trỏ chuột','Tab'],['Thu / phóng','Lăn chuột'],['Góc mặc định','Home'],['Đánh','Chuột trái'],['Parry','Chuột phải'],['Lăn né','Space'],['Khóa / bỏ khóa','Q'],['Tương tác','E'],['Uống thuốc','R'],['Ba lô','B'],['Nhân vật','C'],['Kỹ năng','K'],['Dùng kỹ năng','Phím số'],['Hướng dẫn','H'],['Đổi đòn tập','T'],['Tạm dừng','Esc']])}</div>
      <p><b>Parry cận chiến</b>　Đòn quật có vòng thu, đòn đâm có thanh trượt. Bấm chuột phải khi vạch trắng chạm vùng xanh ngọc để gạt đòn hoặc chờ đến vùng vàng để đạt Perfect. Tổng thời gian gạt là 260 ms, 90 ms ở giữa là Perfect. Tâm vùng vàng là lúc đòn chạm, bạn còn 130 ms để gạt sau mốc đó. Mỗi lần bấm tốn 18 thể lực.</p>
      <p><b>Perfect</b>　Trong 3 giây, thế giới chuyển sang lưới đen trắng và chậm còn 10%. Bạn vẫn đánh ở tốc độ thường. Địch nhận sát thương dồn khi hết giờ, boss bị gạt sẽ choáng thêm 0,75 giây sau khi nhận đòn. Với Good, địch có thể đánh tiếp ngay. Nếu gạt hụt, bạn vẫn có thể lăn né.</p>
      <p><b>Vùng đỏ</b>　Lăn khỏi vùng hoặc né đúng lúc đòn chạm. Đòn diện rộng và đường thẳng không thể parry.</p>
      <p><b>Đánh thường</b>　Mỗi lần bấm trái tung một đòn. Phải đợi động tác kết thúc, sau đó có 0,8 giây để bấm tiếp. Quá thời gian hoặc đánh hết 5 đòn, chuỗi trở lại từ đầu.</p>
      <p><b>Kỹ năng</b>　Dùng phím số để tung chiêu. Bấm phím của chiêu kế tiếp khi biểu tượng hiện lên, trước khi lớp phủ đen che kín. Nhấn K để đổi phím hoặc xếp lại thứ tự.</p>
      <p><b>Phát triển</b>　Mỗi quái thường cho 10 XP, boss cho 30 XP. Mỗi cấp nhận 2 điểm, mở C để phân bổ. Đến thợ rèn hoặc dược sư rồi kéo vật phẩm vào ô cùng hình để chế tạo.</p>
      <p><b>Hành trình</b>　Đến gần NPC, cổng xanh hoặc thảo dược rồi nhấn E. Hạ quái để lấy da, đá và vàng. Gặp thợ rèn hoặc dược sư ở làng để chế tạo. Bạn có thể vào mê cung trước khi đánh boss rừng. Khi gục, bạn giữ đồ và hồi sinh ở đầu khu.</p>`
  }
  if(name==='victory'){
    title='Đã hạ Bạo Chúa Đá'
    content='<p>Đã nhận lõi hiếm. Bạn có thể quay về làng tiếp tục rèn đồ hoặc thử một bố cục mê cung mới.</p>'+
      grid([['Thời gian',Math.floor(d.seconds/60)+' phút '+Math.floor(d.seconds%60)+' giây'],['Số lần gục',d.deaths],['Perfect',d.perfect],['Good',d.good]])+
      buttons(row('again','Chơi lại mê cung','Giữ trang bị, đổi lối đi và nhóm quái',true),row('village','Về làng'),row('menu','Về màn hình chính'))
  }
  $('overlay').hidden=false
  $('panel').innerHTML=`<button class="close" aria-label="Đóng" data-action="close">${icon('close')}</button><div class="eyebrow">NERVANA</div><h2>${title}</h2>${content}`
  $('panel').scrollTop=0
}
function close(){
  book.clearDrag()
  $('panel').replaceChildren()
  $('overlay').hidden=true;panel='';held.clear();previous=performance.now()
  if(game)captureMouse()
}
function handle(event){
  switch(event.type){
    case 'save': save=event.data;write('progress',save);break
    case 'level':hud.show('levelup','Cấp '+event.level+'  ·  +2 điểm chỉ số  [C]',game.totalTime+3);break
    case 'layout':settings.layout=event.layout;write('options',settings);break
    case 'map': needsScene=true;arrival=event.travel;held.clear();break
    case 'stun':stage.fx.emit('stun',event.m.x,event.m.z,event.m.yaw,stage.roster.get(event.m)?.height||3);break
    case 'fx':
      stage.fx.emit(event.sound,event.x,event.z,event.yaw,event.scale)
      if(settings.shake)stage.shake=Math.max(stage.shake,({hurt:.125,impact:.08,quake:.13,perfect:.145,release:.16})[event.sound]||0)
      break
    case 'shop':shop=event.kind;open('shop');break
    case 'toast':hud.show('toast',event.text,game.totalTime+2.1);break
    case 'feedback':hud.show('feedback',event.text,game.totalTime+.82,event.tone);break
    case 'number':hud.number(event.m,event.n,event.pending);break
    case 'victory':open('victory')
  }
}
function refresh(){
  if(!needsScene)return
  stage.load(game);if(arrival)game.fx('travel');hud.reset(game);needsScene=false;previous=performance.now()
}
function start(mode){
  try{
    stage.resetCamera()
    stage.attach($('view'))
    game=new Game(mode,mode==='continue'?save:null,handle,settings.layout)
    $('play').hidden=false;$('title').hidden=true;close()
    refresh();stage.draw(game,0);hud.draw(game,settings.showKeys);previous=performance.now()
  }catch(err){
    console.error(err);menu();message('Không khởi động được cảnh 3D. Hãy dùng trình duyệt có WebGL 2 và bật tăng tốc đồ họa.')
  }
}
function dispatch(act){
  stage.fx.unlock()
  if(act!=='sound')stage.fx.emit('select')
  if(act.startsWith('trade-')){
    if(game.transact(shop,act.slice(6)))book.render(game.data.quest===1?'Đã nhận nhiệm vụ.':'Đã nhận thưởng.')
    return
  }
  switch(act){
    case 'journey':case 'continue':case 'training':start(act);break
    case 'reset':start('training');break
    case 'menu':menu();break
    case 'close':close();break
    case 'village':game.enter('village');close();break
    case 'again':game.enter('dungeon');close();break
    case 'sound':case 'showKeys':case 'detail':case 'light':case 'shake':case 'combatMuted':case 'uiMuted':{
      const name=act==='sound'?'mute':act
      if(name==='detail'||name==='light')settings.light=name==='light'
      else settings[name]=!settings[name]
      apply();write('options',settings)
      if(panel)open(panel)
      if(name==='mute'&&!settings.mute)stage.fx.emit('select')
      break
    }
    case 'fullscreen':
      (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>message('Trình duyệt không cho phép toàn màn hình.'))
      break
    default:open(act)
  }
}
function frame(now){
  requestAnimationFrame(frame)
  if(!game)return
  if(panel){
    if(panel==='profile'||panel==='shop'&&shop==='elder')book.portrait.draw(Math.min(.08,(now-previous)/1000))
    previous=now;return
  }
  refresh()
  const dt=Math.min(.12,Math.max(0,(now-previous)/1000));previous=now
  const [x,z]=axis()
  for(let left=dt;left>0&&!panel&&!needsScene;left-=1/100)game.step(Math.min(.01,left),x,z)
  refresh();stage.draw(game,dt);hud.draw(game,settings.showKeys)
}
$('panel').addEventListener('input',e=>{
  const input=e.target,k=input.dataset.volume
  if(input.id==='parrySize'){
    settings.parrySize=input.valueAsNumber
    input.style.setProperty('--v',(settings.parrySize-80)/.7+'%')
    input.nextElementSibling.textContent=input.value+'%'
    $('cue').style.setProperty('--size',settings.parrySize/100)
    write('options',settings);return
  }
  if(!k)return
  settings[k]=input.valueAsNumber
  input.style.setProperty('--v',input.value+'%')
  input.nextElementSibling.textContent=input.value+'%'
  mix();write('options',settings)
})
$('panel').addEventListener('change',e=>{
  const k=e.target.dataset.volume
  if(k)stage.fx.emit(k==='combat'?'cue':'select')
})
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-action]')
  if(button&&!button.disabled)dispatch(button.dataset.action)
  else if(event.target===$('overlay'))close()
})
const view=$('view')
let looking=false,locking=false
function releaseMouse(){
  looking=false
  if(document.pointerLockElement===view)document.exitPointerLock()
}
function captureMouse(){
  looking=true
  // Without pointer lock the mouse still turns the view up to the window edge.
  if(!view.requestPointerLock||document.pointerLockElement||locking||!navigator.userActivation.isActive)return
  locking=true
  view.requestPointerLock()?.catch(()=>{locking=false})
}
document.addEventListener('pointerlockerror',()=>{locking=false})
document.addEventListener('pointerlockchange',()=>{
  locking=false
  if(document.pointerLockElement===view){
    if(!looking)document.exitPointerLock()
  }else if(looking&&game&&!panel)open('pause')
})
view.addEventListener('mousemove',e=>{
  if(!looking||locking||!game||panel)return
  stage.yaw-=e.movementX*.0035
  stage.pitch=Math.max(.07,Math.min(1.35,stage.pitch+e.movementY*.0035))
})
view.addEventListener('wheel',e=>{
  if(!game||panel||e.ctrlKey)return
  e.preventDefault()
  const delta=e.deltaMode?Math.sign(e.deltaY)*100:e.deltaY
  stage.range=Math.max(4.5,Math.min(20,stage.range*Math.exp(delta*.001)))
},{passive:false})
view.addEventListener('pointerdown',e=>{
  if(!game||panel||e.button!==0&&e.button!==2)return
  if(!document.pointerLockElement)captureMouse()
  e.preventDefault();stage.fx.unlock();game.input(e.button===0?'attack':'guard',...axis())
})
document.addEventListener('contextmenu',e=>e.preventDefault())
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return
  const c=e.code
  if(panel){
    if(e.repeat)return
    if(c==='Escape'||pauseKeys[c]===panel){e.preventDefault();close()}
    else if(game&&['bag','skills','profile'].includes(panel)&&['bag','skills','profile'].includes(pauseKeys[c]))open(pauseKeys[c])
    else if(panel==='skills'&&/^(Digit|Numpad)[0-9]$/.test(c))book.act('bind-'+c.at(-1))
    return
  }
  if(!game){
    if(c==='ArrowUp'||c==='ArrowDown'){e.preventDefault();choose(selected+(c==='ArrowDown'?1:-1))}
    if(c==='Enter'&&!e.repeat&&!document.activeElement.closest('.utilities')){
      e.preventDefault();$('choices').children[selected].click()
    }
    return
  }
  if(c==='Tab'||c==='Space'||c==='Escape'||c in actions)e.preventDefault()
  if(e.repeat)return
  stage.fx.unlock()
  if(pauseKeys[c])return open(pauseKeys[c])
  if(c==='Tab')return looking?releaseMouse():captureMouse()
  if(c==='Home'){e.preventDefault();return stage.resetCamera()}
  held.add(c)
  if(actions[c])game.input(actions[c],...axis())
  if(/^(Digit|Numpad)[0-9]$/.test(c)){
    const id=skillIds.find(k=>game.layout.keys[k]===Number(c.at(-1)))
    if(id)game.input(id,...axis())
  }
})
document.addEventListener('keyup',e=>held.delete(e.code))
window.addEventListener('blur',()=>{held.clear();if(game&&!panel)open('pause')})
window.addEventListener('pagehide',()=>game?.save())
window.addEventListener('resize',()=>stage.resize())
document.addEventListener('fullscreenchange',()=>{apply();if(panel==='settings')open('settings')})
for(let i=0;i<52;i++){
  const fire=document.createElement('i'),size=1+Math.random()*3
  fire.style.cssText=`top:${Math.random()*110}%;left:${Math.random()*100}%;width:${size}px;height:${size*1.3}px;animation-duration:${6+Math.random()*12}s;animation-delay:-${Math.random()*15}s`
  $('fireflies').appendChild(fire)
}
menu()
if(__TEST__)window.probe={stage,hud,get game(){return game},get panel(){return panel},render(){refresh();stage.draw(game,.016);hud.draw(game,true)},start,close,open}
requestAnimationFrame(frame)
