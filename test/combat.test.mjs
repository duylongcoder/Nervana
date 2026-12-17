import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game,parry,parryPhase,beats} from '../src/game.js'
const advance=(g,seconds,x=0,z=0)=>{for(let i=0;i<Math.round(seconds*600);i++)g.step(1/600,x,z)}
const ready=(type='attack',left=.01)=>{
  const g=new Game('training')
  const m=g.boss;m.z=g.player.z-2;m.yaw=0;g.windup(m,type);m.attack.left=left
  return g
}
test('Miss never subtracts HP, including a miss followed by moving out of range',()=>{
  const g=ready('attack',.68),p=g.player
  g.input('guard');assert.equal(p.st,82);assert.equal(p.hp,120)
  advance(g,1,0,1);assert.equal(p.hp,120)
  const h=ready('attack',.35);h.input('guard');advance(h,.3);assert.equal(h.player.hp,120)
  advance(h,.5);assert.equal(h.player.hp,98)
})
test('No parry cooldown or action at insufficient stamina',()=>{
  const g=ready('thrust',.21)
  for(let i=0;i<5;i++)g.input('guard')
  assert.equal(g.player.st,10);advance(g,.38);g.input('guard');assert.equal(g.player.st,10)
  advance(g,.25);assert.equal(g.player.hp,98)
})
test('Good cancels that attack but leaves next attack available immediately',()=>{
  const g=ready('thrust',.045);g.input('guard')
  assert.equal(g.stats.good,1);assert.equal(g.frozen,0);assert.equal(g.boss.wait,0)
  g.step(.01);assert.ok(g.boss.attack);assert.equal(g.player.hp,120)
})
test('Perfect slows all enemies and world to 10%, then releases hits and stuns after recoil',()=>{
  const g=ready(),m=g.boss
  const other={...m,x:m.x+5,attack:null,home:{x:10,z:0}}
  g.mobs.push(other)
  g.input('guard')
  assert.equal(g.frozen,3)
  advance(g,.25);g.input('attack');advance(g,2.73)
  assert.ok(Math.abs(m.time-.298)<1e-6&&Math.abs(other.time-.298)<1e-6)
  assert.ok(Math.abs(g.worldTime-.298)<1e-6&&Math.abs(g.player.time-2.98)<1e-6)
  assert.equal(m.hp,m.max);assert.equal(m.bank,16)
  advance(g,.03);assert.equal(g.frozen,0);assert.equal(m.hp,m.max-16);assert.equal(m.bank,0)
  assert.equal(m.pose,'hit');advance(g,.16);assert.equal(m.pose,'hit')
  advance(g,.01);assert.equal(m.pose,'stun');assert.equal(m.stun,.75)
  advance(g,.74);assert.equal(m.pose,'stun');assert.equal(m.attack,null)
  advance(g,.02);assert.notEqual(m.pose,'stun')
})
for(const name of ['line','area','heavy'])test(name+' cannot be parried, but roll has i-frames',()=>{
  const g=ready(name);g.input('guard');advance(g,.1)
  assert.ok(g.player.hp<120);assert.equal(g.stats.perfect,0)
  const h=ready(name);h.input('roll');advance(h,.1);assert.equal(h.player.hp,120)
})
test('Normal clicks during animations are discarded, then continue until 800 ms',()=>{
  const g=new Game('story'),p=g.player
  for(const [idx,len] of beats.entries()){
    g.input('attack')
    assert.equal(p.combo,idx+1)
    const cost=p.st
    advance(g,len-.01)
    for(let i=0;i<12;i++)g.input('attack')
    assert.equal(p.st,cost)
    advance(g,.015)
    assert.equal(p.attack,null)
    advance(g,.78)
  }
  g.input('attack');assert.equal(p.combo,1)
  advance(g,beats[0]+.801)
  g.input('attack');assert.equal(p.combo,1)
})
for(const kind of ['attack','thrust'])test(kind+' has a 260 ms window and 90 ms Perfect centered on contact',()=>{
  for(const [ms,zone] of [[-132,0],[-128,1],[-46,1],[-44,2],[0,2],[44,2],[46,3],[128,3],[132,4]]){
    const g=ready(kind,.25)
    for(let i=0;i<500+ms;i++)g.step(.001)
    const phase=parryPhase(g.boss.attack)
    assert.equal(phase.zone,zone)
    if(!ms)assert.ok(Math.abs(phase.position-.5)<.0001)
    g.input('guard')
    assert.equal(g.stats[['miss','good','perfect','good','miss'][zone]],1)
    if(ms>130)assert.equal(g.player.hp,98)
    else assert.equal(g.player.hp,120)
  }
})
test('Only melee damage waits 130 ms past contact, never damaging twice',()=>{
  const g=ready('attack',parry.slow);advance(g,.625)
  assert.equal(g.player.hp,120);advance(g,.005);assert.equal(g.player.hp,98)
  advance(g,.3);assert.equal(g.player.hp,98)
})
test('Dodge guide follows input even under lock-on, and matches the actual roll',()=>{
  for(const [dx,dz] of [[0,0],[1,0],[-1,1],[1,-1],[0,-1]]){
    const g=ready('heavy',.6);g.step(.01,dx,dz)
    const dir=g.dodgeYaw;g.input('roll',dx,dz)
    assert.equal(dir,g.player.yaw)
  }
})
test('Lethal banked damage is resolved once and never stuns a defeated boss',()=>{
  const g=ready('thrust',0),m=g.boss
  m.hp=10;g.input('guard');advance(g,.25);g.input('attack')
  advance(g,2.74);assert.equal(m.hp,10)
  advance(g,.02);assert.equal(m.hp,0);assert.equal(m.pose,'dead')
  assert.ok(!m.stun&&!m.stunPending);assert.equal(m.bank,0)
})
test('Walking into an attack after contact cannot create a late hit',()=>{
  const g=ready('thrust',.01)
  g.player.x=1.1;advance(g,.1,-1,0);advance(g,.4)
  assert.equal(g.player.hp,120)
})
