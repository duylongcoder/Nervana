export const areas={village:'Thành Ngọc Lâm',forest:'Rừng Ngàn Sương',dungeon:'Mê cung Vọng Thạch',training:'Võ đài cổ'}
export const bestiary={
  // name, health, walking speed in combat, base damage, preferred reach, body radius
  wolf:      ['Sói tro',       52,3.05,12,2.1,.48],
  boar:      ['Nanh sắt',      76,2.25,15,2.1,.62],
  stag:      ['Hươu gai',      80,2.5, 15,2.5,.58],
  mantis:    ['Bọ ngọc',       66,2.85,14,2.3,.52],
  treant:    ['Mộc linh',     104,1.8, 19,2.6,.72],
  wraith:    ['U hồn',         85,2.8, 16,2.3,.48],
  golem:     ['Tượng đá',     125,1.85,19,2.5,.76],
  sentinel:  ['Vệ binh cổ',    99,2.55,17,2.5,.55],
  warden:    ['Hộ Thần Rừng', 390,2.05,22,3.3,.94],
  sovereign: ['Bạo Chúa Đá',  590,2.25,25,3.4,.95]
}
export const villagers=[
  {kind:'elder',x:-5.8,z:-2.65,title:'Trưởng làng',action:'Nhiệm vụ'},
  {kind:'smith',x:5.8,z:-2.65,title:'Thợ rèn',action:'Trang bị'},
  {kind:'herbalist',x:-6.7,z:5.25,title:'Dược sư',action:'Chế thuốc'},
  {kind:'trader',x:6.7,z:5.25,title:'Thương nhân',action:'Mua bán'}
]
export function randomSeed(n) {
  return ()=>{ n=(Math.imul(1664525,n)+1013904223)>>>0; return n/4294967296 }
}
export function layoutFor(id, seed=1) {
  const rnd=randomSeed(Math.imul(seed,0x9e3779b9))
  const [halfW,halfH,spawn]=({village:[14,12,4],forest:[19,25,20],dungeon:[18,24,20],training:[10,9,3.25]})[id]
  const blocks=[], gates=[], herbs=[], mobs=[]
  const obj=(type,x,z,w,d=w)=>blocks.push({x,z,w,d,type})
  const gate=(z,dest)=>gates.push({x:0,z,dest,title:areas[dest]})
  const mob=(kind,x,z)=>mobs.push({kind,x,z})
  const herb=(x,z)=>herbs.push({x,z,ready:0})
  if(id==='village'){
    for(const s of [-1,1]){
      obj('house',s*7.9,-6,6,4.6)
      obj('house',s*9.85,1.9,6,4.6)
      obj('tree',s*12,8,2.1)
      obj('rock',s*11.9,-2,1.75)
      herb(s*3.5,7.6)
    }
    gate(-10,'forest')
  }
  if(id==='training') mob('warden',0,-2.3)
  if(id==='forest'){
    gate(23,'village'); gate(-23,'dungeon')
    for (const s of [-1,1]){
      for(const [x,z,w] of [[15,21,3],[8,16,3],[16,9,2.5],[9,4,3],[15,-4,3],[12,-16,3],[7,-22,2.5]])obj('tree',s*x,z+(s>0?1:0),w)
      for(const [x,z] of [[4,11],[12,12],[15,0],[5,-5],[15,-12]])obj('rock',s*x,z+(s>0?1:0),1.8)
      for(const [x,z] of [[4,17],[7,6],[14,10],[12,-3],[8,-12],[4,-20]])herb(s*x,z)
    }
    mob('wolf',-1,12);mob('boar',10.5,8);mob('stag',-11,5);mob('mantis',2,2);mob('treant',-7,-4);mob('wolf',13,-9)
    mob('warden',0,-14)
  }
  if(id==='dungeon'){
    gate(23,'forest')
    // A spanning tree keeps every chamber accessible. North is the boss hall.
    const seen=new Set([1]), stack=[1], open=new Set()
    const edge=(a,b)=>Math.min(a,b)*16+Math.max(a,b)
    while(stack.length) {
      const a=stack.at(-1), options=[a+3,a-3]
      if(a%3!==0) options.push(a-1)
      if(a%3!==2) options.push(a+1)
      const next=options.filter(n=>n>=0&&n<12&&!seen.has(n))
      if(!next.length) { stack.pop(); continue }
      const b=next[Math.floor(rnd()*next.length)]
      seen.add(b);stack.push(b);open.add(edge(a,b))
    }
    const exit=Math.floor(rnd()*3)
    for(let a=0;a<12;a++){
      const col=a%3,row=Math.floor(a/3),x=(col-1)*12,z=18-row*8
      if(col<2&&!open.has(edge(a,a+1)))obj('wall',x+6,z,.8,8.6)
      if(row<3&&!open.has(edge(a,a+3)))obj('wall',x,z-4,12.6,.8)
      if(row===3){
        if(col!==exit)obj('wall',x,z-4,12.6,.8)
        else for(const s of [-1,1])obj('wall',x+s*4.25,z-4,4,.8)
      }
      if(a!==1) {
        if(a%4===0)herb(x+2,z+1.8)
        else mob(['wraith','golem','sentinel'][(a+seed)%3],x,z)
      }
    }
    mob('sovereign',0,-16)
  }
  return {id,halfW,halfH,blocks,gates,spawn,mobs,herbs,npcs:id==='village'?villagers:[]}
}
