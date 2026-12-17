import {art} from './art.js'
import {icon,key} from './icons.js'
import {items,recipe,meets,count,equipment} from './catalog.js'
import {attributes,skills,skillIds} from './skills.js'
import {villagers} from './maps.js'
import {Portrait} from './scene.js'

export const money=n=>`<span class="money" title="Vàng" aria-label="${n} vàng">${art('gold')}<span>${n.toLocaleString('vi-VN')}</span></span>`
const btn=(act,text,cls='',disabled=false)=>`<button data-do="${act}" class="${cls}" ${disabled?'disabled':''}>${text}</button>`
const label=(text,right='')=>`<div class="caption"><h3>${text}</h3>${right}</div>`
const gear=id=>equipment.includes(id)
const titleOf=(id,d)=>items[id].title+(gear(id)?(d[id]?' +'+d[id]:' cơ bản'):'')
const nodes=(list,f)=>list.map(f).join('')
const primary=(act,text,disabled=false)=>btn(act,text,'cta',disabled)
const tabNames={profile:['Nhân vật','C'],bag:['Ba lô','B'],skills:['Kỹ năng','K']}
const slot=(id,action,options={})=>{
  const {marker='',extra='',drag='',drop='',title='',state=''}=options
  const name=title||items[id]?.title||skills[id]?.name
  const size=`${marker!==''?'<span class="qty">'+marker+'</span>':''}${extra}`
  return `<button type="button" class="slot ${state}" title="${name}" aria-label="${name}"
    data-do="${action}" data-id="${id}" ${drag?`draggable="true" data-drag="${drag}"`:''} ${drop?`data-drop="${drop}"`:''}>
    ${art(id)}${size}</button>`
}
const itemIds=Object.keys(items)
const statColor={strength:'#ffb56d',vitality:'#ff8e83',endurance:'#6bdfb8'}
const thumb=(id,cls='')=>`<div class="thumb ${cls}">${art(id)}</div>`
const numbers=[1,2,3,4,5,6,7,8,9,0]
export class Panels{
  constructor(root,audio){
    this.root=root;this.audio=audio;this.portrait=new Portrait()
    root.addEventListener('click',event=>{
      const b=event.target.closest('[data-do]')
      if(!b||b.disabled)return
      this.act(b.dataset.do)
    })
    root.addEventListener('dragstart',e=>{
      const from=e.target.closest('[data-drag]')
      if(!from)return
      this.drag=from.dataset.drag
      e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',this.drag)
      root.classList.add('dragging')
      for(const slot of root.querySelectorAll('[data-drop]')){
        if(this.validDrop(this.drag,slot.dataset.drop))slot.classList.add('available')
      }
    })
    root.addEventListener('dragover',e=>{
      const target=e.target.closest('[data-drop]')
      if(!target||!this.drag)return
      e.preventDefault()
      e.dataTransfer.dropEffect='move'
      this.hover?.classList.remove('over');this.hover=target;target.classList.add('over')
    })
    root.addEventListener('dragleave',e=>e.target.closest('[data-drop]')?.classList.remove('over'))
    root.addEventListener('dragend',()=>this.clearDrag())
    root.addEventListener('drop',e=>{
      e.preventDefault()
      const target=e.target.closest('[data-drop]')?.dataset.drop,from=this.drag
      this.clearDrag()
      if(!target||!from)return
      if(!this.validDrop(from,target)){if(from!==target)this.render('Ô này cần vật phẩm khác.');return}
      const [type,id]=from.split('-')
      if(type==='order')this.act('swap-'+id+'-'+target.split('-')[1])
      else if(type==='item')this.act('insert-'+id)
    })
  }
  clearDrag(){
    this.root.classList.remove('dragging')
    this.root.querySelectorAll('.over,.available').forEach(el=>el.classList.remove('over','available'))
    this.drag=null;this.hover=null
  }
  validDrop(from,target){
    const [a,k]=from.split('-'),[b,l]=target.split('-')
    return a===b&&(a==='order'?k!==l:k===l||(gear(k)&&gear(l)))
  }
  show(name,game,shop){
    this.clearDrag()
    this.name=name;this.g=game;this.shop=shop
    this.item='sword';this.selectedSkill=game.layout.order[0]
    this.craft=shop==='herbalist'?'brew':'sword';this.placed=new Set()
    this.trade='buy';this.good='ore'
    this.plan={strength:0,vitality:0,endurance:0}
    this.render()
  }
  get free(){return this.g.data.points-Object.values(this.plan).reduce((n,v)=>n+v,0)}
  act(action){
    const [type,id,other]=action.split('-')
    const g=this.g,d=g.data
    this.audio.emit('select')
    let note=''
    switch(type){
      case 'inspect':
        if(this.name==='profile'){
          if(g.toggleGear(id))note=d.wearing[id]?'Đã trang bị '+titleOf(id,d):'Đã đổi về trang bị cơ bản.'
          else note='Đến thợ rèn để chế tạo '+items[id].title.toLowerCase()+' mới.'
          break
        }
        this.item=id
        if(this.name==='shop'&&['smith','herbalist'].includes(this.shop))return this.act('insert-'+id)
        if(this.name==='shop'&&this.shop==='trader'){
          if(!items[id].sell)note='Thương nhân chỉ mua nguyên liệu.'
          else{this.good=id;this.trade='sell'}
        }
        break
      case 'toggle':
        if(g.toggleGear(id))note=d.wearing[id]?'Đã trang bị '+titleOf(id,d):'Đã đổi về trang bị cơ bản.'
        break
      case 'use':
        if(g.player.hp<g.maxHP&&!g.respawn&&!g.win){
          const before=g.player.hp
          g.input('heal')
          note=g.player.hp>before?'Đã hồi '+(g.player.hp-before)+' máu.':'Kết thúc động tác trước khi uống thuốc.'
        }
        break
      case 'recipe':this.craft=id;this.placed.clear();this.item=id;break
      case 'insert':{
        this.item=id
        if(this.shop==='smith'&&gear(id)&&this.craft!==id){this.craft=id;this.placed.clear()}
        const need=recipe(d,this.craft).inputs[id]
        if(!need)note='Công thức này không dùng '+items[id].title.toLowerCase()+'.'
        else if(count(d,id)<need)note='Cần thêm '+(need-count(d,id))+' '+items[id].title.toLowerCase()+'.'
        else this.placed.add(id)
        break
      }
      case 'remove':this.placed.delete(id);break
      case 'craft':{
        const r=recipe(d,this.craft)
        if(Object.keys(r.inputs).every(k=>this.placed.has(k))&&g.transact(this.shop,this.craft)){
          this.placed.clear()
          note='Đã tạo '+titleOf(r.output,d)+(this.craft==='brew'?'.':' và trang bị ngay.')
        }
        break
      }
      case 'stock':this.good=id;this.trade='buy';break
      case 'side':this.trade=id;if(!items[this.good][id])this.good='ore';break
      case 'trade':{
        const t=items[this.good]
        if(g.transact('trader',this.trade+t.code))note=(this.trade==='buy'?'Đã mua ':'Đã bán ')+t.title.toLowerCase()+'.'
        break
      }
      case 'point':
        if(other==='plus'&&this.free>0)this.plan[id]++
        if(other==='minus'&&this.plan[id]>0)this.plan[id]--
        break
      case 'apply':
        if(g.allocate(this.plan)){this.plan={strength:0,vitality:0,endurance:0};note='Đã cập nhật chỉ số.'}
        break
      case 'select':this.selectedSkill=id;break
      case 'bind':g.bind(this.selectedSkill,Number(id));note='Đã gắn '+skills[this.selectedSkill].name+' vào phím '+id+'.';break
      case 'swap':g.swapSkills(id,other);this.selectedSkill=id;note='Đã lưu thứ tự mới.';break
    }
    this.render(note)
  }
  render(note=''){
    const shop=this.name==='shop',g=this.g
    const tabs=shop?`<h2>${villagers.find(v=>v.kind===this.shop).title}</h2>`:
      `<nav class="pages">${nodes(Object.keys(tabNames),k=>`<button class="${this.name===k?'active':''}" data-action="${k}">${icon(k)}${tabNames[k][0]}${key(tabNames[k][1])}</button>`)}</nav>`
    const body=shop?(this.shop==='elder'?this.elder():this.shop==='trader'?this.trader():this.workshop()):
      this.name==='skills'?this.skillPage():this.name==='bag'?this.bag():this.profile()
    const top=this.root.scrollTop
    this.root.className='book'
    this.root.innerHTML=`<header class="book-head">${tabs}${g.training?'<small>Đấu tập</small>':money(g.data.gold)}
      <button class="close" aria-label="Đóng" data-action="close">${icon('close')}</button></header>
      <div class="book-body ${this.name}">${body}</div>
      <footer class="book-foot"><span role="status">${note}</span><button data-action="close">${key('Esc')} Đóng</button></footer>`
    this.root.scrollTop=top
    const view=this.root.querySelector('.portrait')
    if(view)this.portrait.show(view,shop?this.shop:'hero',g)
  }
  inventory(subtitle){
    const g=this.g,d=g.data,list=itemIds.filter(id=>count(d,id)>0||g.training&&id==='potions')
    const bench=this.name==='shop'&&['herbalist','smith'].includes(this.shop)
    const cells=nodes(list,id=>{
      const rank=gear(id),marker=rank?'+'+d[id]:g.training?'∞':d[id]
      const selected=this.name==='shop'&&this.shop==='trader'?this.trade==='sell'&&id===this.good:this.item===id
      return slot(id,'inspect-'+id,{marker,drag:bench?'item-'+id:'',title:titleOf(id,d),
        extra:rank&&d.wearing[id]?'<i class="worn">'+icon('check')+'</i>':'',
        state:[selected?'chosen':'',bench&&this.placed.has(id)?'placed':''].join(' ')})
    })
    return `<section class="inventory">${label('Vật phẩm','<small>'+list.length+' / 15 ô</small>')}
      <div class="cells">${cells}${'<div class="slot vacant"></div>'.repeat(15-list.length)}</div>
      <div class="subtle">${subtitle||'Chọn một ô để xem công dụng. Dấu ✓ chỉ trang bị đang dùng.'}</div></section>`
  }
  bag(){
    const g=this.g,d=g.data,id=this.item,item=items[id],worn=d.wearing[id]
    let action=''
    if(gear(id)){
      action=`<div class="boost">+${item.value*d[id]} ${item.stat} · ${worn?'Đang trang bị':'Trong ba lô'}</div>`
      if(d[id])action+=primary('toggle-'+id,worn?'Đổi về đồ cơ bản':'Trang bị')
    }else if(id==='potions')action=primary('use',g.player.hp>=g.maxHP?'Máu đã đầy':'Uống thuốc',g.player.hp>=g.maxHP||!!g.respawn||!!g.win)
    else action=`<div class="boost">Giá bán ${money(item.sell)} / món</div>`
    return this.inventory()+`<section class="detail well">${thumb(id)}
      <small>${item.type}</small><h2>${titleOf(id,d)}</h2><p>${item.info}</p>${action}</section>`
  }
  workshop(){
    const d=this.g.data,smith=this.shop==='smith',r=recipe(d,this.craft),id=r.output
    const done=Object.keys(r.inputs).every(k=>this.placed.has(k))
    const tabs=smith?`<div class="duo">${nodes(equipment,k=>btn('recipe-'+k,art(k)+items[k].title,k===this.craft?'chosen':''))}</div>`:''
    const inputs=nodes(Object.keys(r.inputs),k=>{
      const have=count(d,k),need=r.inputs[k],placed=this.placed.has(k)
      return `<div class="ingredient ${have<need?'missing':''}">
        ${slot(k,(placed?'remove-':'insert-')+k,{title:(placed?'Lấy ra · ':'Đặt vào · ')+titleOf(k,d),state:placed?'placed':'ghost',drop:'item-'+k,extra:placed?'<i class="worn">'+icon('check')+'</i>':''})}
        <span>${items[k].title}</span><small>${gear(k)?'+'+d[k]:have+' / '+need}</small></div>`
    })
    const result=smith?items[id].title+' +'+(d[id]+1):items[id].title
    const bonus=smith?'+'+items[id].value+' '+items[id].stat+' mỗi bậc':'Hồi 55 máu'
    return this.inventory('Kéo vật phẩm vào ô cùng hình hoặc bấm để đặt đủ số lượng. Bấm ô đã đặt để lấy ra.')+
      `<section class="bench well">${tabs}
        <div class="result">${thumb(id,'mini')}<div><small>Thành phẩm</small><h3>${result}</h3><span>${bonus}</span></div></div>
        ${label('Nguyên liệu','<small>Có / Cần</small>')}<div class="ingredients">${inputs}</div>
        ${primary('craft',r.caption+(r.cost?' '+money(r.cost):''),!done||!meets(d,r))}
        <div class="subtle">${d.gold<r.cost?'Thiếu '+(r.cost-d.gold)+' vàng.':done?'Đã đủ nguyên liệu. Xác nhận để chế tạo.':'Vật phẩm chỉ bị trừ sau khi xác nhận.'}</div>
      </section>`
  }
  trader(){
    const d=this.g.data,buy=this.trade==='buy',id=this.good,price=items[id][this.trade]
    const stock=itemIds.filter(k=>items[k][this.trade])
    return this.inventory('Chọn nguyên liệu trong ba lô để bán hoặc chọn món bên quầy để mua.')+
      `<section class="bench well">
        <div class="duo">${btn('side-buy','Mua',buy?'chosen':'')}${btn('side-sell','Bán',buy?'':'chosen')}</div>
        <div class="ingredients">${nodes(stock,k=>`<div class="ingredient">${slot(k,(buy?'stock-':'inspect-')+k,{state:k===id?'chosen':''})}<span>${items[k].title}</span>${money(items[k][this.trade])}</div>`)}</div>
        <div class="result">${thumb(id,'mini')}<div><small>Đang có ${d[id]}</small><h3>${items[id].title}</h3><span>${buy?'Giá mua':'Giá bán'} mỗi món</span></div></div>
        ${primary('trade',(buy?'Mua 1':'Bán 1')+' '+money(price),buy?d.gold<price:!d[id])}</section>`
  }
  elder(){
    const g=this.g,d=g.data,ready=d.kills>=3,action=g.offers('elder')[0]
    return `<section class="portrait npc-view" title="Kéo để xoay"></section>
      <section class="mission">${label('Bảo vệ Ngọc Lâm')}
      <p>${d.quest===2?'Cảm ơn người đã giúp dân làng. Cổng mê cung nằm ở phía bắc khu rừng.':'Lũ quái đang áp sát đường vào làng. Hãy hạ ba con quái rồi quay về gặp ta.'}</p>
      <div class="mission-counter"><span>${d.quest===2?'Đã hoàn thành':'Hạ quái'}</span><b>${Math.min(d.kills,3)} / 3</b></div>
      <div class="xp-track"><i style="width:${Math.min(d.kills/3,1)*100}%"></i></div>
      ${label(d.quest===2?'Đã nhận':'Phần thưởng')}
      <div class="rewards">${money(25)}<span>${art('potions')} 1 thuốc hồi máu</span></div>
      ${action?`<button class="cta" data-action="trade-${action[0]}" ${!action[3]?'disabled':''}>${!d.quest?'Nhận nhiệm vụ':ready?'Nhận thưởng':'Đang thực hiện'}</button>`:''}</section>`
  }
  profile(){
    const g=this.g,d=g.data
    const actual={strength:g.power,vitality:g.maxHP,endurance:g.maxST}
    const points=nodes(Object.keys(attributes),id=>{
      const a=attributes[id],value=this.plan[id],stat=actual[id]+a.value*value
      return `<div class="attribute">
        ${art(id)}<div><h4>${a.name}</h4><small>+${a.value} ${a.unit} / điểm</small></div>
        <span style="color:${statColor[id]}">${stat} ${a.unit}</span>
        <div class="stepper">${btn('point-'+id+'-minus','−','',!value)}
        <span>${d[id]+value}</span>${btn('point-'+id+'-plus','+','',!this.free)}</div></div>`
    })
    const slots=nodes(equipment,id=>`<div>
      ${slot(id,'inspect-'+id,{marker:'+'+g.gear(id),state:'chosen',title:items[id].title+' đang dùng'})}
      <span>${items[id].title}</span></div>`)
    const stats=g.training?g.stats:d
    return `<section class="doll">
      <div class="portrait" title="Kéo để xoay nhân vật"></div>
      <div class="equip-slots">${slots}</div><small>Kéo để xoay · Chọn ô để đổi đồ</small>
      </section>
      <section class="build">
        <div class="caption"><h2>Kiếm sĩ <span>· Cấp ${d.level}</span></h2><small>${d.xp} / ${g.nextXP} XP</small></div>
        <div class="xp-track"><i style="width:${100*d.xp/g.nextXP}%"></i></div>
        ${label('Chỉ số','<span class="balance">'+this.free+' điểm còn lại</span>')}
        ${points}
        ${primary('apply','Xác nhận tăng điểm',this.free===d.points)}
        <section class="record">
        ${nodes([['Perfect',stats.perfect],['Good',stats.good],['Hụt',stats.miss],['Gục',d.deaths]],([k,n])=>`<span>${k} <b>${n}</b></span>`)}</section>
        <small>${g.training?'Đấu tập dùng nhân vật cơ bản. Không nhận XP hay tiêu hao đồ.':
          'Boss rừng · '+(d.forest?'Đã hạ':'Chưa hạ')+'　　 Boss mê cung · '+(d.wins?d.wins+' lần':'Chưa hạ')}</small>
      </section>`
  }
  skillPage(){
    const g=this.g,{order,keys}=g.layout,id=this.selectedSkill,s=skills[id]
    const tiles=nodes(skillIds,k=>`<button data-do="select-${k}" class="ability ${k===id?'chosen':''}">
       ${thumb(k,'small')}<span><h3>${skills[k].name}</h3><small>${skills[k].cost} thể lực · Hồi ${skills[k].cooldown}s</small></span>${key(keys[k])}</button>`)
    const chain=nodes(order,(k,i)=>`<div class="move">${slot(k,'select-'+k,{marker:keys[k],drag:'order-'+k,drop:'order-'+k,state:k===id?'chosen':''})}
      <span>${skills[k].name}</span></div>${i<2?btn('swap-'+k+'-'+order[i+1],icon('swap'),'swap'):''}`)
    return `<section class="abilities">
       ${label('Kỹ năng chủ động','<small>3 / 3</small>')}${tiles}
       ${label('Thứ tự combo')}<div class="sequence">${chain}</div>
       <div class="subtle">Kéo biểu tượng hoặc bấm ⇄ để đổi vị trí trong chuỗi.</div>
       </section>
       <section class="detail well" style="--skill:${s.color}">
       ${thumb(id)}<h2>${s.name}</h2>
       <div class="values"><span><b>${g.skillDamage(id)}</b>Sát thương</span><span><b>${s.cost}</b>Thể lực</span><span><b>${s.cooldown}s</b>Hồi chiêu</span></div>
       <p>${s.text}</p>
       ${label('Gắn phím số')}
       <div class="digits">${nodes(numbers,n=>btn('bind-'+n,n,keys[id]===n?'chosen':''))}</div>
       <div class="subtle">Nếu phím đã có kỹ năng, hai phím sẽ đổi chỗ. Bấm phím tiếp theo khi biểu tượng hiện lên, trước khi lớp phủ che kín.</div>
       </section>`
  }
}

export function optionsPage(settings,canReset){
  const sw=(label,action,on)=>`<button data-action="${action}" role="switch" aria-label="${label}" aria-checked="${on}" class="switch"><span>${on?'Bật':'Tắt'}</span><i></i></button>`
  const channels=[['master','Tổng','sound'],['combat','Chiến đấu','training'],['ui','Giao diện','bag']]
  const sound=nodes(channels,([k,name,glyph])=>{
    const on=k==='master'?!settings.mute:!settings[k+'Muted']
    const volume=settings[k]
    return `<div class="mixer ${on?'':'muted'}">
      <label for="vol-${k}">${icon(on?glyph:'mute')}${name}</label>
      <input type="range" min="0" max="100" step="5" value="${volume}" style="--v:${volume}%" data-volume="${k}" id="vol-${k}">
      <output for="vol-${k}">${volume}%</output>
      ${sw('Âm lượng '+name,k==='master'?'sound':k+'Muted',on)}</div>`
  })
  const toggle=(label,id,active)=>`<div class="toggle-line"><span>${label}</span>${sw(label,id,active)}</div>`
  return `<div class="options">
    ${label('Âm thanh',settings.mute?'<small>Đã tắt âm tổng</small>':'')}
    ${sound}
    ${label('Hiển thị')}
    <div class="mixer parry-size"><label for="parrySize">Cỡ parry</label>
      <input id="parrySize" type="range" min="80" max="150" step="10" value="${settings.parrySize}" style="--v:${(settings.parrySize-80)/.7}%"><output for="parrySize">${settings.parrySize}%</output>
    </div>
    <div class="toggle-line"><span>Đồ họa</span><div class="duo">
    <button data-action="detail" class="${settings.light?'':'chosen'}">Chi tiết</button>
    <button data-action="light" class="${settings.light?'chosen':''}">Tiết kiệm</button></div></div>
    ${toggle('Toàn màn hình','fullscreen',!!document.fullscreenElement)}
    ${toggle('Rung khi va chạm','shake',settings.shake)}
    ${toggle('Gợi ý phím','showKeys',settings.showKeys)}
    ${canReset?'<button class="newgame" data-action="confirm">Bắt đầu hành trình mới '+icon('arrow')+'</button>':''}
    </div>`
}
