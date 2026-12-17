import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {Game} from '../src/game.js'
import {skills,skillIds,loadout} from '../src/skills.js'
const tick=(game,n)=>{for(let i=0;i<n;i++)game.step(.01)}

test('Skills link in any chosen order, never before the icon appears or with a different key',()=>{
  for(const first of skillIds)for(const second of skillIds){
    if(first===second)continue
    const last=skillIds.find(id=>id!==first&&id!==second)
    const order=[first,second,last]
    const fx=[]
    const g=new Game('story',null,e=>{if(e.type==='fx'&&e.sound.startsWith('combo-'))fx.push([e.sound,e.scale])},{order})
    g.input(first)
    for(let i=0;i<3;i++){
      const skill=order[i],duration=Math.round(skills[skill].duration*100)
      assert.equal(g.player.attack.skill,skill)
      assert.equal(g.player.attack.next,order[i+1])
      tick(g,Math.floor(.6*duration))
      if(i<2)g.input(order[i+1])
      assert.equal(g.player.attack.queued,null)
      tick(g,5)
      if(i<2){
        assert.equal(g.linkOpen,true)
        g.input(order[(i+2)%3])
        assert.equal(g.player.attack.queued,null)
        g.input(order[i+1]);g.input(order[i+1]);g.input('attack')
        assert.equal(g.player.attack.queued,order[i+1])
      }
      tick(g,duration-5-Math.floor(.6*duration))
    }
    assert.equal(g.player.attack,null);assert.equal(g.player.st,56)
    assert.deepEqual(fx,[['combo-'+second,1],['combo-'+last,1.3]])
  }
})
test('Independent cooldowns, insufficient stamina, canceled link and no early replay',()=>{
  for(const id of skillIds){
    const g=new Game('story')
    g.player.st=1;g.input(id)
    assert.equal(g.cooldowns[id],0);assert.equal(g.player.attack,null)
    g.player.st=100;g.input(id)
    assert.equal(g.cooldowns[id],skills[id].cooldown)
    tick(g,100*skills[id].cooldown-1)
    g.input(id);assert.equal(g.player.attack,null)
    tick(g,1);g.input(id);assert.equal(g.player.attack?.skill,id)
  }
  const g=new Game('story')
  g.input('crescent');tick(g,45);g.input('dash');g.input('guard')
  tick(g,25);assert.equal(g.cooldowns.dash,0);assert.equal(g.player.attack,null)
})
test('All three skills have distinct FX, deal damage once and bank under Perfect',()=>{
  const sounds=[],g=new Game('training',null,e=>{if(e.type==='fx')sounds.push(e.sound)})
  const boss=g.boss;boss.z=g.player.z-2.5
  g.windup(boss,'thrust');boss.attack.left=.01;g.input('guard')
  tick(g,25);g.input('crescent');tick(g,47);g.input('dash');tick(g,60);g.input('quake');tick(g,105)
  assert.equal(boss.hp,boss.max)
  assert.equal(boss.bank,26+30+38)
  for(const id of skillIds)assert.equal(sounds.filter(s=>s===id).length,1)
  tick(g,66);assert.equal(boss.hp,boss.max-94)
})
test('A wall stops a dash and blocks every skill',()=>{
  for(const id of skillIds){
    const g=new Game('story',{area:'dungeon',seed:1})
    const wall=g.map.blocks.find(w=>w.d>w.w)
    const m=g.mobs[0];g.mobs=[m]
    Object.assign(g.player,{x:wall.x-1,z:wall.z,yaw:Math.PI/2})
    Object.assign(m,{x:wall.x+1,z:wall.z,home:{x:wall.x+1,z:wall.z}})
    g.input(id);tick(g,90)
    assert.equal(m.hp,m.max);assert.ok(g.player.x<wall.x)
  }
})
test('Binding a used digit swaps keys, changing order keeps keys and a saved layout reloads',()=>{
  let layout
  const g=new Game('training',null,event=>{if(event.type==='layout')layout=event.layout})
  g.bind('dash',1);g.bind('quake',0);g.swapSkills('dash','quake')
  const restore=loadout(JSON.parse(JSON.stringify(layout)))
  assert.deepEqual(restore.keys,{crescent:2,dash:1,quake:0})
  assert.deepEqual(restore.order,['crescent','quake','dash'])
  assert.deepEqual(loadout({order:['dash','dash','quake'],keys:{dash:2,quake:2,crescent:1}}),loadout())
})
test('First 3 normal kills, then 4, award 2 points each. Minions and drills give no XP',()=>{
  const g=new Game('story',{area:'forest'})
  const b=g.boss
  g.windup(b,'summon');g.resolve(b)
  const summon=g.mobs.find(m=>m.minion)
  g.damage(summon,summon.hp);assert.equal(g.data.xp,0)
  const mobs=g.mobs.filter(m=>!m.minion&&!m.boss)
  for(const m of mobs.slice(0,3))g.damage(m,m.hp)
  assert.equal(g.data.level,2);assert.equal(g.nextXP,40);assert.equal(g.data.points,2)
  g.damage(b,b.hp);assert.equal(g.data.xp,30)
  g.damage(mobs[3],mobs[3].hp)
  assert.equal(g.data.level,3);assert.equal(g.data.points,4);assert.equal(g.nextXP,50)
  assert.equal(g.allocate({vitality:5}),false);assert.equal(g.allocate({strength:-1}),false)
  assert.equal(g.allocate({strength:2,vitality:1,endurance:1}),true)
  assert.equal(g.player.st,108);assert.equal(g.maxHP,132);assert.equal(g.power,20)
  const training=new Game('training')
  training.damage(training.boss,999);assert.equal(training.data.xp,0)
})
test('Old saves retain gear, money and boss progress. New stats and equipment state round-trip',()=>{
  let snapshot
  const old={kills:9,area:'village',forest:true,quest:2,gold:75,sword:2,armor:1}
  const g=new Game('continue',old,e=>{if(e.type==='save')snapshot=e.data})
  assert.equal(g.data.gold,75);assert.equal(g.power,26);assert.equal(g.player.hp,144)
  assert.equal(g.data.level,1);assert.equal(g.data.points,0)
  g.toggleGear('sword');g.toggleGear('armor')
  assert.equal(g.power,16);assert.equal(g.player.hp,120)
  g.gainXP(30);g.allocate({strength:1,endurance:1})
  const restored=new Game('continue',snapshot)
  assert.equal(restored.data.forest,true);assert.equal(restored.data.quest,2);assert.equal(restored.data.level,2)
  assert.equal(restored.power,18);assert.equal(restored.maxST,108);restored.toggleGear('sword');assert.equal(restored.power,28)
})
