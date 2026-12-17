import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {Game,distance} from '../src/game.js'
import {bestiary,layoutFor} from '../src/maps.js'
const advance=(g,t,x=0,z=0)=>{for(let i=0;i<Math.round(t*100);i++)g.step(.01,x,z)}
function at(g,x,z){g.player.x=x;g.player.z=z}
function gate(g,index){
  const gate=g.map.gates[index]
  at(g,gate.x,gate.z);g.input('use')
}
test('All ten families are present and every dungeon can be solved',()=>{
  const forest=layoutFor('forest').mobs
  const layouts=new Set()
  for(let seed=1;seed<=100;seed++){
    const g=new Game('story',{area:'dungeon',seed})
    const enemies=new Set(forest.concat(g.mobs).map(m=>m.kind))
    assert.deepEqual(enemies,new Set(Object.keys(bestiary)))
    const chambers=Array.from({length:12},(_,i)=>({x:i%3*12-12,z:18-8*Math.floor(i/3)}))
    for(const x of [-12,0,12])chambers.push({x,z:-16})
    const visited=new Set([chambers[1]])
    for(const a of visited)for(const b of chambers)if(!visited.has(b)&&g.clear(a,b,g.player.r))visited.add(b)
    assert.equal(visited.size,15,'seed '+seed)
    layouts.add(JSON.stringify(g.map.blocks))
  }
  assert.ok(layouts.size>40)
})
test('Travel through the forest without hitting a boss or using a shortcut',()=>{
  const g=new Game('story')
  function go(x,z){
    let left=2000
    while(Math.hypot(g.player.x-x,g.player.z-z)>.12&&--left)
      g.step(.01,x-g.player.x,z-g.player.z)
    assert.ok(left>0,'stuck at '+g.player.x+', '+g.player.z)
  }
  go(0,-9);g.input('use');assert.equal(g.map.id,'forest')
  for(const [x,z] of [[0,17],[0,8],[0,1],[0,-10],[0,-17],[0,-23]])go(x,z)
  assert.ok(g.player.hp>0);assert.equal(g.boss.hp,g.boss.max)
  g.input('use');assert.equal(g.map.id,'dungeon');assert.equal(g.data.forest,false)
  assert.ok(g.boss);assert.equal(g.data.seed,1)
  gate(g,0);assert.equal(g.map.id,'forest');gate(g,1);assert.equal(g.data.seed,2)
})
test('Gather herbs, hunt, turn in a quest, sell, forge, heal and load from a checkpoint',()=>{
  let last
  const g=new Game('story',null,e=>{if(e.type==='save')last=e.data})
  const d=g.data
  assert.ok(g.transact('elder','accept'))
  assert.equal(g.transact('elder','quest'),false)
  assert.equal(g.transact('smith','sword'),false)
  for(const h of g.map.herbs){
    at(g,h.x,h.z);g.input('use');g.input('use')
  }
  assert.equal(d.herbs,2);assert.ok(g.transact('herbalist','brew'))
  assert.equal(d.potions,4)
  gate(g,0)
  for(const m of g.mobs.slice(0,3))g.damage(m,m.max)
  gate(g,0)
  assert.ok(g.transact('elder','quest'));assert.equal(g.transact('elder','quest'),false)
  assert.ok(g.transact('trader','sellSkin'));assert.ok(g.transact('smith','sword'))
  assert.ok(g.transact('trader','buyOre'));assert.ok(g.transact('smith','armor'))
  assert.equal(g.maxHP,144);assert.equal(g.power,21);assert.equal(d.ore,0)
  g.player.hp=10;g.input('heal');assert.equal(g.player.hp,65)
  const load=new Game('continue',last)
  assert.equal(load.data.potions,4);assert.equal(load.power,21);assert.equal(load.data.quest,2)
  assert.equal(load.maxHP,144);assert.equal(load.data.gold,31)
  const t=new Game('training',last,ev=>assert.notEqual(ev.type,'save'))
  advance(t,6);assert.equal(t.data.kills,0)
})
test('No hits or movement through maze walls',()=>{
  const g=new Game('story',{area:'dungeon',seed:1}),m=g.mobs[0]
  const wall=g.map.blocks.find(w=>w.d>w.w)
  at(g,wall.x-1,wall.z);m.x=wall.x+1;m.z=wall.z;m.yaw=-Math.PI/2
  g.windup(m,'area');g.resolve(m);assert.equal(g.player.hp,120)
  g.player.yaw=Math.PI/2;g.strike();assert.equal(m.hp,m.max)
  g.input('roll',1,0);advance(g,.6,1,0);assert.ok(g.player.x<wall.x)
})
test('Death returns to the same maze and restores a living boss, preserving gear',()=>{
  const g=new Game('story',{area:'dungeon',seed:8,sword:2,herbs:5})
  const b=g.boss;b.hp=40
  at(g,b.x,b.z+1.5);g.player.hp=1;g.windup(b,'attack');g.resolve(b)
  assert.equal(g.data.deaths,1);advance(g,2.1)
  assert.equal(g.data.herbs,5);assert.equal(g.power,26);assert.equal(g.boss.hp,g.boss.max)
  assert.equal(g.data.seed,8);assert.equal(g.player.z,g.map.spawn)
})
test('Both bosses enrage and summon, and another dungeon run keeps previous wins and loot',()=>{
  for(const id of ['forest','dungeon']){
    const events=[],g=new Game('story',{area:id,seed:5},ev=>events.push(ev.type)),m=g.boss
    g.windup(m,'summon');g.resolve(m)
    assert.equal(g.mobs.filter(o=>o.minion).length,2)
    g.windup(m,'line');const normal=m.attack.duration
    g.damage(m,m.hp-Math.ceil(.3*m.max));assert.equal(m.rage,false)
    g.damage(m,1);assert.ok(m.rage);g.windup(m,'line');assert.ok(m.attack.duration<normal)
    g.damage(m,m.hp);assert.equal(g.data.rare,1);assert.equal(g.data[id],true)
    if(id==='dungeon'){
      advance(g,2);assert.ok(events.includes('victory'))
      g.enter('dungeon');assert.equal(g.data.seed,6);assert.equal(g.data.wins,1)
      assert.equal(g.data.rare,1);assert.ok(g.boss)
    }
  }
})
test('A timed player can win a boss duel with starting equipment via only movement, parries, rolls and combos',()=>{
  const g=new Game('story',{area:'dungeon',seed:2})
  const m=g.boss
  at(g,0,-12);g.input('lock')
  for(let i=0;i<12000&&m.hp>0;i++){
    const p=g.player,d=distance(m,p),threat=g.prompt?.attack
    if(!g.frozen&&threat){
      if(threat.wide&&threat.left<.22&&!p.roll)g.input('roll',1,0)
      else if(!threat.wide&&threat.left<.02)g.input('guard')
    }
    if(g.frozen>0&&d<2.8&&!p.attack&&p.st>=24)g.input('attack')
    if(p.hp<60)g.input('heal')
    const move=d>2.2
    g.step(.01,move?m.x-p.x:0,move?m.z-p.z:0)
    assert.equal(g.data.deaths,0)
  }
  assert.equal(m.hp,0);assert.ok(g.stats.perfect>0);assert.equal(g.data.wins,1)
})

