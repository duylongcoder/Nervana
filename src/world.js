import * as THREE from 'three'
import {randomSeed} from './maps.js'

const {PI,cos,sin,hypot,max,min,abs,floor,ceil}=Math
const tau=PI*2
const sides=[-1,1]
const polar=(x,y,z,r,a)=>[x+r*sin(a),y,z+r*cos(a)]

// Write the static geometry directly into a few batches. Small decorative
// objects share a draw call with their neighbors, including the glowing inlays.
function masonry() {
  const colors=new Map()
  const layers=new Map()
  let vertices,pigments
  function use(name) {
    if(!layers.has(name))layers.set(name,[[],[]])
    ;[vertices,pigments]=layers.get(name)
  }
  function vertex(p,c,f) {
    vertices.push(p[0],p[1],p[2])
    pigments.push(c.r*f,c.g*f,c.b*f)
  }
  function tri(a,b,c,col,f=1,g=f,h=f) {
    let color=colors.get(col)
    if(!color) {color=new THREE.Color(col);colors.set(col,color)}
    vertex(a,color,f);vertex(b,color,g);vertex(c,color,h)
  }
  function quad(a,b,c,d,col,f=1,g=f) {
    tri(a,b,c,col,f,f,g);tri(a,c,d,col,f,g,g)
  }
  function box(x,y,z,w,h,d,col,f=1) {
    const a=x-w/2,b=x+w/2,c=z-d/2,e=z+d/2
    const v=[[a,y,e],[b,y,e],[b,y,c],[a,y,c]]
    const u=v.map(p=>[p[0],y+h,p[2]])
    quad(...u,col,f)
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      quad(v[i],v[j],u[j],u[i],col,f*.73,f)
    }
  }
  // Y-up sweep around a polyline, radii are measured to the vertices.
  function rod(a,b,r,s,col,n=6,phase=PI/n) {
    const axis=new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a)).normalize()
    const u=new THREE.Vector3(abs(axis.z)>.97?1:0,0,abs(axis.z)>.97?0:1)
    const v=new THREE.Vector3().crossVectors(axis,u).normalize()
    u.crossVectors(v,axis)
    const end=(p,m,t)=>p.map((q,i)=>q+m*t[i])
    const low=[],high=[]
    for(let i=0;i<n;i++) {
      const t=phase+tau*i/n
      const offset=u.clone().multiplyScalar(cos(t)).addScaledVector(v,sin(t)).toArray()
      low.push(end(a,r,offset));high.push(end(b,s,offset))
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n
      if(s)quad(low[i],low[j],high[j],high[i],col,.81,1)
      else tri(low[i],low[j],b,col,.81,.81,1)
      if(s&&i>0&&i<n-1)tri(high[0],high[i],high[j],col)
    }
  }
  const post=(x,y,z,h,r,s,c,n,phase)=>rod([x,y,z],[x,y+h,z],r,s,c,n,phase)
  function finish(group,materials) {
    for(const [name,[p,c]] of layers) {
      const geo=new THREE.BufferGeometry()
      geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3))
      geo.setAttribute('color',new THREE.Float32BufferAttribute(c,3))
      if(name!=='light')geo.computeVertexNormals()
      const mesh=new THREE.Mesh(geo,materials[name])
      mesh.name='world/'+name
      mesh.castShadow=name==='solid'
      mesh.receiveShadow=name!=='light'
      group.add(mesh)
    }
    layers.clear();colors.clear()
    vertices=pigments=null
  }
  return {tri,quad,box,post,rod,use,finish}
}

// Flecks of pollen and soft aureoles use additive blending.
// Their sizes are specified in world units, independent of canvas resolution.
function atmosphere(group,lights,items,timer) {
  const geo=new THREE.BufferGeometry()
  const position=[],tint=[],params=[]
  const color=new THREE.Color()
  for(const [x,y,z,size,c,seed,mode] of [...lights,...items]) {
    position.push(x,y,z)
    params.push(size,seed,mode)
    tint.push(...color.set(c).toArray())
  }
  for(const [name,data] of Object.entries({position,tint,params}))
    geo.setAttribute(name,new THREE.Float32BufferAttribute(data,3))
  const material=new THREE.ShaderMaterial({
    uniforms:{t:timer,pixels:{value:500}},
    blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,
    vertexShader:`
      uniform float t,pixels;
      attribute vec3 tint,params;
      varying vec3 light;
      varying float mode;
      void main(){
        mode=params.z;
        vec3 p=position;
        float a=t*0.74+params.y;
        float gain=0.85+0.15*sin(8.*a);
        float s=params.x;
        if(mode>0.5){
          float h=fract(params.y+t*(mode>1.5?0.42:0.082));
          float amplitude=mode>1.5?0.12:0.75;
          p+=vec3(amplitude*cos(a),h*(mode>1.5?1.4:2.8),amplitude*sin(2.3*a));
          gain=sin(h*3.14159)*(0.7+0.3*cos(a*4.));
        }
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=max(1.,s*pixels*projectionMatrix[1][1]/-view.z);
        light=tint*gain*smoothstep(-28.,-12.,view.z);
      }`,
    fragmentShader:`
      varying vec3 light;
      varying float mode;
      void main(){
        float r=length(gl_PointCoord*2.-1.);
        float a=max(0.,1.-r);
        gl_FragColor=vec4(light,mode>0.5?a*a*2.:a*a*a*0.5);
        #include <colorspace_fragment>
      }`
  })
  const points=new THREE.Points(geo,material)
  points.name='world/motes'
  const size=new THREE.Vector2()
  points.onBeforeRender=renderer=>{material.uniforms.pixels.value=renderer.getDrawingBufferSize(size).y*.5}
  points.frustumCulled=false
  points.renderOrder=2
  group.add(points)
}

export function buildWorld(scene,layout) {
  const {id,halfW:W,halfH:H,blocks,gates}=layout
  const village=id==='village', cave=id==='dungeon', training=id==='training', forest=id==='forest'
  const group=new THREE.Group()
  group.name='world/'+id
  const {tri,quad,box,post,rod,use,finish}=masonry()
  const rng=randomSeed(38721+W)
  const rand=(a=0,b=1)=>a+(b-a)*rng()
  const pick=a=>a[floor(a.length*rng())]
  const timer={value:0},player={value:new THREE.Vector3(0,1,layout.spawn||0)}
  const lights=[],motes=[]
  const glow=(x,y,z,size,col)=>lights.push([x,y,z,size,col,rand(0,9),0])
  const ember=(x,y,z,size,col)=>motes.push([x,y,z,size,col,rand(0,10),2])
  const oldBackground=scene.background,oldFog=scene.fog
  const haze=cave?0x1f203f:village?0xb9d9d9:0x98c8e2
  scene.background=new THREE.Color(haze)
  scene.fog=new THREE.Fog(haze,11,cave?35:42)
  group.add(new THREE.HemisphereLight(cave?0xc6d7ff:0xe1eeff,cave?0x7b5988:0xb39b90,cave?1.62:1.93))
  const sun=new THREE.DirectionalLight(cave?0xb0bbff:0xffdfab,cave?2.05:3.34)
  sun.castShadow=true
  sun.shadow.mapSize.set(1024,1024)
  Object.assign(sun.shadow.camera,{left:-16,right:16,bottom:-16,top:16,near:1,far:62})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias=.026
  sun.shadow.bias=-.00035
  sun.shadow.radius=2
  group.add(sun,sun.target)
  const rim=new THREE.DirectionalLight(cave?0x8eefff:0xffe5c8,cave?1.05:1.18)
  rim.position.set(6,5,8)
  group.add(rim)

  // Open a small sightline through a roof or a foreground tree. Keep the
  // shadow cast by the full object, so passing behind it doesn't flash.
  const solid=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})
  const ground=solid.clone()
  solid.onBeforeCompile=shader=>{
    shader.uniforms.hero=player
    shader.vertexShader='varying vec3 sight; uniform vec3 hero;\n'+shader.vertexShader
      .replace('#include <project_vertex>',`#include <project_vertex>
        vec3 h=(viewMatrix*vec4(hero,1.)).xyz;
        sight=vec3(mvPosition.xy-h.xy*mvPosition.z/h.z,mvPosition.z-h.z);`)
    shader.fragmentShader='varying vec3 sight;\n'+shader.fragmentShader
      .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
        if (sight.z > 0.35) {
          float a=smoothstep(1.14,2.15,length(sight.xy));
          a*=smoothstep(.6,2.6,1./gl_FragCoord.w);
          float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(0.06711,0.00584))));
          if(grain>a) discard;
        }`)
  }
  // Broad cool pools of leaf shadow contrast with pockets of amber sunlight.
  ground.onBeforeCompile=shader=>{
    shader.vertexShader='varying float sunlit;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vec2 s=position.xz;
        sunlit=0.5+0.23*sin(s.x*0.95+s.y*.5)+0.21*sin(s.y*1.3-s.x*.56)
          +0.13*cos(s.x*1.6+s.y*2.6)+0.14*cos(s.y*4.4-s.x*3.1);`)
    shader.fragmentShader='varying float sunlit;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',cave?`#include <color_fragment>
        diffuseColor.rgb*=mix(vec3(0.58,0.54,0.87),vec3(.84,1.27,1.32),smoothstep(.1,.76,sunlit));`:
        `#include <color_fragment>
        diffuseColor.rgb*=mix(vec3(0.54,0.72,0.78),vec3(1.14,1.085,0.98),smoothstep(.22,.68,sunlit));`)
  }
  const noiseRng=randomSeed(955)
  const grainMap=new THREE.DataTexture(Uint8Array.from({length:256*256},()=>noiseRng()*256),256,256,THREE.RedFormat)
  grainMap.wrapS=grainMap.wrapT=THREE.RepeatWrapping
  grainMap.magFilter=THREE.LinearFilter
  grainMap.minFilter=THREE.LinearMipmapLinearFilter
  grainMap.generateMipmaps=grainMap.needsUpdate=true
  // Stone grain stays in world space across slab and wall seams.
  for(const surface of [solid,ground]){
    const base=surface.onBeforeCompile
    surface.customProgramCacheKey=()=>surface===solid?'scenery':'paving'
    surface.onBeforeCompile=shader=>{
      base(shader)
      shader.uniforms.grainMap={value:grainMap}
      shader.uniforms.isTrail={value:forest&&surface===ground}
      shader.vertexShader='varying vec3 surfacePt;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        surfacePt=position;`)
      shader.fragmentShader='uniform bool isTrail; uniform sampler2D grainMap; varying vec3 surfacePt;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        vec3 p=surfacePt;
        vec2 st=(p.xz+p.y*vec2(.53,.82))/256.;
        float wash=texture2D(grainMap,st*2.).r-.5;
        float chips=texture2D(grainMap,st*17.).r-.5;
        float dust=texture2D(grainMap,st*80.).r-.5;
        float leaves=texture2D(grainMap,st*5.).r-.5;
        if(p.y<-.021&&p.y>-.061&&diffuseColor.g>.13&&diffuseColor.b<.26){
          float lane=abs(p.x-.85*sin(p.z*.46));
          float road=1.-smoothstep(.88,1.91,lane+.85*wash+.53*leaves+.34*chips);
          vec3 meadow=mix(vec3(.056,.165,.075),vec3(.226,.358,.095),.52+.48*sin(p.z*1.2+p.x*.53+wash));
          if(isTrail)diffuseColor.rgb=mix(meadow,vec3(.49,.293,.119),road);
        }
        diffuseColor.rgb*=1.+.23*wash+.27*chips+.29*dust+.16*leaves;
        vec2 shaft=(p.xz+vec2(.62,.43)*p.y)/256.;
        float sunpatch=texture2D(grainMap,shaft*.34).r+.28*texture2D(grainMap,shaft*1.3).r+.1*leaves;
        diffuseColor.rgb*=mix(vec3(.65,.76,.89),vec3(1.34,1.17,.97),smoothstep(.39,.88,sunpatch));`)
    }
  }
  const light=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false})
  light.onBeforeCompile=solid.onBeforeCompile

  const stone=cave?0x49516d:0x667976
  const trim=cave?0x72809a:0x98a596
  const coal=cave?0x262437:0x354849
  const gold=cave?0xb57343:0xd49b4b
  const metal=cave?0x624044:0x836441
  const glowColor=cave?0x6ae7ff:0xffce66
  const wood=0x613b29,oak=0x96623c
  const rocks=[0x767471,0x575e62,0x938c79,0x756c5f]
  const leaves=[0x739132,0x49723a,0xa5b73e,0x307052,0x82a24a]
  const blossoms=[0xffb428,0xffdc77,0xfff2cc,0xfa7650,0xa79aee]
  const center=forest?-14:cave?-16:0
  const radius=training?7.15:forest?6:cave?5.95:4.9
  const distance=(x,z)=>hypot(x,z-center)
  const path=(x,z)=>village?min(abs(x)*.82,abs(z-5.45),abs(z+2.3)):abs(x-.85*sin(z*.46))
  const blocked=(x,z)=>blocks.some(b=>abs(x-b.x)<b.w*.5&&abs(z-b.z)<b.d*.5)
  function gem(x,y,z,w,h,c) {
    const p=[[x,y,z+w],[x+w,y,z],[x,y,z-w],[x-w,y,z]]
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      tri(p[i],p[j],[x,y+h,z],c,1-i*.09)
      tri(p[j],p[i],[x,y-h,z],c,.7-i*.055)
    }
  }
  function boulder(x,z,w,h,d=w,co=pick(rocks),moss=false,y=-.08,n=6) {
    const a=rand(0,tau)
    const lower=[],upper=[],offset=rand(-.24,.24)
    for(let i=0;i<n;i++) {
      const t=a+tau*i/n,r=rand(.87,1.09),s=rand(.38,.79)
      lower.push([x+sin(t)*w*r,y,z+cos(t)*d*r])
      upper.push([x+(sin(t)*s+offset)*w,y+h*rand(.68,.97),z+cos(t)*d*s])
    }
    const cap=moss?pick(leaves):co
    for(let i=0;i<n;i++) {
      const j=(i+1)%n
      const ledge=k=>[lower[k][0]*.41+upper[k][0]*.59,upper[k][1]-.185*h,lower[k][2]*.41+upper[k][2]*.59]
      quad(lower[i],lower[j],ledge(j),ledge(i),co,.48,.91)
      quad(ledge(i),ledge(j),upper[j],upper[i],co,.91,1.14)
      if(moss&&w>.6){
        const [u,v,b]=upper[i]
        for(let k=0;k<5;k++){
          const a=k*1.26+i
          const tip=polar(u,v-.21-.15*sin(a),b,.26,a)
          tri(polar(u,v,b,.13,a-.7),polar(u,v+.073,b,.13,a+.7),tip,cap,1.31,1,.55)
        }
      }
      tri(upper[i],upper[j],[x+offset*w,y+h,z],cap,rand(.86,1.07))
    }
  }
  function fern(x,z,s,y=-.05,col=pick(leaves),n=7) {
    for(let i=0;i<n;i++) {
      const a=i*tau/n+rand(-.24,.24),r=s*rand(.56,1.15)
      const p=polar(x,y+r*rand(.4,.75),z,r*.51,a)
      const tip=polar(x,y+r*rand(.3,.8),z,r,a)
      const q=polar(...p,s*.14,a+PI*.5),b=polar(...p,s*.14,a-PI*.5)
      const mid=[p[0],p[1]+.087*s,p[2]]
      for(const end of [q,b]){
        tri([x,y,z],end,mid,col,.24,.83,1.25)
        tri(mid,end,tip,col,1.25,.81,1.02)
      }
    }
  }
  function flowers(x,z,s,col,y=-.04,n=5) {
    for(let j=0;j<n;j++) {
      const [a,,b]=polar(x,y,z,s*rand(0,.92),rand(0,tau))
      const h=s*rand(.41,.97),r=s*rand(.08,.2)
      tri([a-.024,y,b],[a+.024,y,b],[a,y+h,b],0x5d8930)
      const p=[a,y+h,b]
      const q=[a-r,y+h+r*.8,b],u=[a+r,y+h+r,b]
      tri(p,q,[a,y+h+r,b+r],col);tri(p,u,[a,y+h+r,b+r],col)
      tri(p,q,[a,y+h+r,b-r],col,.78);tri(p,u,[a,y+h+r,b-r],col,.78)
    }
  }
  function grass(x,z,h,c,y=-.065) {
    for(let k=0;k<4;k++) {
      const a=k*1.57+rand(0,1.1),w=rand(.08,.26)*h
      const t=polar(x,y,z,h*.28,a)
      const tip=polar(x,y+h*rand(.58,1.55),z,h*rand(.35,1),a)
      const m=polar(x,(y+tip[1])*.5,z,h*.29,a)
      const left=polar(...m,w*.49,a-1.57),right=polar(...m,w*.49,a+1.57)
      quad(polar(...t,w*.63,a-1.57),polar(...t,w*.63,a+1.57),right,left,c,.36,.89)
      tri(left,right,tip,c,.89,.89,1.49)
    }
  }
  function field() {
    use('ground')
    const turf=village?[0x69a457,0x7caf52,0x73a251]:[0x38875b,0x428a5c,0x539759,0x67a559]
    const step=1.1
    let row
    for(let z=-H-2;z<H+3;z+=step) {
      const next=[]
      for(let x=-W-2,i=0;x<W+3;x+=step,i++) {
        const xx=x+rand(-.28,.28),zz=z+rand(-.28,.28)
        next.push([xx,rand(-.06,-.022),zz])
        if(!i||!row)continue
        const lane=path(x-.5,z-.5)
        const sand=!training&&lane<rand(.85,1.78)
        const c=sand?pick([0xb89460,0xb79764,0xc19f6f]):pick(turf)
        const f=(1+.16*cos(x*.8+z*.8)+.13*sin(z*1.13))*rand(.88,1.05)
        tri(next[i-1],next[i],row[i],c,f*.956,f*1.011,f)
        tri(next[i-1],row[i],row[i-1],c,f*rand(.92,1.07))
      }
      row=next
    }
    for(let i=0;i<W*H*13;i++) {
      const x=rand(-W-1,W+1),z=rand(-H-1,H+1)
      const gap=distance(x,z)-radius
      if(gap<-.24||blocked(x,z))continue
      const lane=!training&&path(x,z)<1.6
      const lush=gap<.84||abs(x)>W-1||abs(z)>H-1||sin(.97*x+.96*z)+sin(z*2.26-.36*x)>.83
      if(lane||!lush&&rng()<.26) {
        if(rng()<.15)boulder(x,z,rand(.08,.26),rand(.08,.16),rand(.07,.19),pick(rocks),false,-.072,4)
        continue
      }
      const size=rand(.48,1)
      if(rng()<.089&&lush) {
        fern(x,z,size*rand(.36,.8))
        if(rng()<.48)flowers(x,z,size*.59,pick(blossoms))
      } else if(rng()<.033)flowers(x,z,size*.41,pick(blossoms))
      else grass(x,z,size*(lush?.42:.226),pick(leaves))
    }
    for(let i=0;i<(village?11:training?0:54);i++) {
      const z=rand(-H,H)
      if(distance(0,z)<radius+.28)continue
      const x=rand(-1.08,1.08)+(village?0:.86*sin(z*.46))
      post(x,-.069,z,rand(.07,.083),rand(.27,.59),rand(.24,.49),pick([0xafa884,0xa4a189,0x99977f]),6,rand(0,tau))
    }
    for(let i=0;i<W*H*.19;i++) {
      const x=rand(-W,W),z=rand(-H,H)
      if(distance(x,z)<radius+.25||!training&&path(x,z)<1.58||blocked(x,z))continue
      const c=pick(blossoms)
      for(let j=0;j<3;j++) {
        const [a,,b]=polar(x,0,z,rand(0,.54),j*2.1)
        fern(a,b,.37)
        flowers(a,b,rand(.32,.59),c,0,4)
      }
    }
  }
  function hall() {
    use('ground')
    box(0,-.36,0,2*W+2,.27,2*H+2,0x222337)
    for(let x=-W+.75;x<W;x+=1.5)for(let z=-H+.75;z<H;z+=1.5){
      if(distance(x,z)<radius-1)continue
      const c=pick([0x4c5568,0x4e546b,0x545e74,0x515772])
      const d=(abs(x)%6>.76&&abs(z)%8>1)?.94:.82
      box(x,-.11,z,1.48,rand(.072,.096),1.48,c,d)
      if(rng()<.2)for(const s of sides) {
        const a=[x+s*.738,-.007,z+.717],b=[x+s*.431,-.007,z+.717]
        tri(a,b,[x+s*.738,-.007,z+.4],0x373947)
      }
    }
    for(let i=0;i<W*H;i++){
      const x=rand(-W,W),z=rand(-H,H)
      if(distance(x,z)>radius&&rng()<.42)
        boulder(x,z,rand(.05,.19),rand(.06,.18),rand(.06,.22),pick([stone,trim]),false,-.06,4)
    }
    // Obsidian thresholds and a small compass in each chamber.
    for(const x of [-12,0,12])for(const z of [-6,2,10,18]){
      const mark=(a,b,y=.001)=>[x+a,y,z+b]
      const glyph=(r,s,y,c)=>quad(mark(0,r,y),mark(s,0,y),mark(0,-r,y),mark(-s,0,y),c)
      glyph(1.29,1.29,.001,0x343247)
      glyph(1.18,1.18,.003,0x68524a)
      glyph(1.11,1.11,.005,0x34334a)
      ring(x,z,.72,.037,.006,0x5e646e,24)
      glyph(.81,.38,.008,0x6d6b70)
      glyph(.62,.23,.01,0x393548)
      glyph(.19,.082,.012,0x73a0b7)
      for(const s of sides) {
        for(const t of sides) {
          const a=mark(4.88*s,2.78*t)
          for(const [u,v] of [[3,2.78],[4.88,1.12]])
            tri(a,mark(u*s,v*t),mark(4.67*s,2.56*t),0x70615c)
          tri(mark(4.195*s,2.092*t),mark(4.592*s,2.074*t),mark(4.179*s,2.46*t),0x647e94)
        }
      }
    }
  }
  function ring(x,z,r,w,h,c,n=96) {
    const p=(s,i)=>polar(x,h,z,s,tau*i/n)
    for(let i=0;i<n;i++)quad(p(r,i),p(r,i+1),p(r-w,i+1),p(r-w,i),c)
  }
  function plaza() {
    use('ground')
    const R=radius,Z=center
    const slabs=village?[0xbaac8e,0xbbb397,0xb6ac93,0xb9ac8d,0xa9a38a]
      :cave?[0x42495f,0x494e65,0x4f596f,0x50546c]
      :[0x9b8f80,0x958e84,0xb5a78e,0xa49b8a,0xa59884]
    const seam=village?0x7b715c:cave?0x29263a:0x524d42
    const border=village?0x97856a:cave?0x35374d:0x796854
    const inlay=cave?0x699aab:village?0xd5aa5b:0xc1a368
    const p=(r,a,h=.015)=>polar(0,h,Z,r*R,a)
    post(0,-.11,Z,.104,R+.02,R+.02,seam,80,0)
    const rows=[0,.18,.32,.49,.64,.77,.875,.915,1]
    const sectors=[8,12,20,24,28,32,40,40]
    for(let j=0;j<sectors.length;j++) {
      const n=sectors[j],phase=j%2===1?.5:0
      for(let k=0;k<n;k++){
        const a=tau*(k+phase)/n,b=a+tau/n
        const c=j===6?border:j===7?pick([border,trim,stone]):pick(slabs)
        const y=rand(-.003,.0008)
        const m=rows[j]+.0015,r=rows[j+1]-.0015
        const u=.002/max(.2,r)
        const tone=rand(.92,1.04)
        for(let t=0;t<3;t++) {
          const a0=a+u+(b-a-2*u)*t/3,a1=a+u+(b-a-2*u)*(t+1)/3
          const v=p(r,a0,y),w=p(r,a1,y)
          const bevel=.003
          const edge0=p(r-bevel,a0,y+.01),edge1=p(r-bevel,a1,y+.01)
          quad(v,w,edge1,edge0,c,tone*.54,tone*1.15)
          quad(edge0,edge1,p(m,a1,y),p(m,a0,y),c,tone*1.04,tone*.92)
          if(j===7)quad(p(r,a0,-.067),p(r,a1,-.067),w,v,c,.54,.95)
        }
        if(j<7&&rng()<.26) {
          const a0=a+rand(.12,.83)*(b-a)
          tri(p(r,a0,.008),p(r,a0+.008,.008),p(r-.048,a0-.022,.008),seam)
        }
      }
    }
    // Inlaid compass rose. Repeating diamonds echo the portal and torch finials.
    ring(0,Z,R*.915,.033,.011,inlay)
    ring(0,Z,R*.878,.027,.011,inlay)
    ring(0,Z,R*.77,.055,.011,border)
    ring(0,Z,R*.758,.02,.011,inlay)
    ring(0,Z,R*.326,.042,.011,border)
    ring(0,Z,R*.316,.021,.011,inlay)
    for(let i=0;i<32;i++) {
      const a=tau*i/32
      const t=i%4===0?.045:.016
      quad(p(.868,a),p(.895,a-t),p(.923,a),p(.895,a+t),inlay)
      if(i%4===0) {
        quad(p(.642,a),p(.77,a-.047),p(.845,a),p(.77,a+.047),border)
        quad(p(.676,a,.018),p(.767,a-.023,.018),p(.81,a,.018),p(.767,a+.023,.018),inlay)
      }
      if(i%2)continue
      const end=i%4===0?(i%8===0?.51:.395):.24
      tri(p(.115,a-.233),p(end,a),p(.144,a),border)
      tri(p(.115,a+.233),p(end,a),p(.144,a),inlay)
    }
    ring(0,Z,R*.149,.054,.017,border,16)
    ring(0,Z,R*.136,.032,.017,inlay,16)
    quad(p(.119,0),p(.082,PI/2),p(.119,PI),p(.082,-PI/2),border)
    quad(p(.09,0,.02),p(.051,PI/2,.02),p(.09,PI,.02),p(.051,-PI/2,.02),inlay)
    if(!cave) {
      for(let i=0;i<132;i++) {
        const a=rand(0,tau),r=rand(.28,1),s=rand(.028,.114)
        const [x,,z]=p(r,a),c=pick([0xe8b34d,0xd58422,0xb2b34a,0xa6ba56])
        tri([x-s,.022,z],[x+s,.022,z+s],[x+s*.42,.029,z-s*.37],c,1.18)
      }
      for(let i=0;i<54;i++){
        const [x,,z]=p(rand(.94,1.06),rand(0,tau))
        if(!training&&path(x,z)<1)continue
        grass(x,z,rand(.08,.33),pick(leaves),-.02)
      }
    } else {
      use('light')
      ring(0,Z,R*.896,.017,.022,glowColor)
      use('ground')
    }
  }
  function tree(x,z,width,h,conifer) {
    const bark=pick([0x533f32,0x52392c,0x614630])
    const r=width*.23
    post(x,-.1,z,h*.23,r*1.52,r*.83,bark,15)
    post(x,h*.23-.112,z,h*.68,r*.841,r*.2,bark,15)
    for(let j=0;j<5;j++) {
      const a=j*tau/5
      const v=polar(x,.03,z,width*rand(.38,.57),a)
      rod(polar(x,h*.12,z,r*.61,a),v,r*.51,r*.065,bark,5)
    }
    if(conifer){
      const greens=[0x163f43,0x1c5654,0x226763,0x39836b]
      for(let j=0;j<4;j++) {
        const y=h*(.25+j*.151),w=width*(.65-.1*j)
        const n=9
        const top=[x,y+h*.32,z]
        const ends=Array.from({length:n},(_,i)=>polar(x,y+h*rand(-.054,.01),z,w*rand(.86,1.25),i*tau/n+j))
        for(let i=0;i<n;i++){
          const u=ends[i],v=ends[(i+1)%n],m=[(u[0]+v[0])*.5,y+h*.045,(u[2]+v[2])*.5]
          tri(u,m,top,greens[j],.69,1,1.24)
          tri(m,v,top,greens[j],.76,.52,.88)
          const a=(i+.5)*tau/n+j
          const tip=polar(x,y-h*.037,z,w*1.19,a)
          const ridge=polar(x,y+h*.083,z,w*.828,a)
          const stem=polar(x,y+h*.18,z,w*.37,a)
          for(const side of sides){
            const end=polar(x,y+h*.017,z,w*.88,a+side*.32)
            tri(stem,end,ridge,greens[j],1.27,.79,1.2)
            tri(ridge,end,tip,greens[j],1.16,.76,.69)
            if(abs(x)<W+5&&abs(z)<H+5)for(let k=0;k<6;k++){
              const f=k/6,angle=a+side*(.31-.24*f)
              const b=polar(x,y+h*(.107-f*.132),z,w*(.64+f*.49),a)
              const v=polar(x,b[1]-.04*h,z,w*(.86+f*.34),angle-side*.09)
              const e=polar(x,b[1]-.073*h,z,w*(.93+f*.36),angle)
              tri(b,v,e,greens[j],1.52,.87,.68)
              tri(b,e,polar(x,b[1]-.04*h,z,w*(.81+f*.46),a),greens[j],1.47,.86,1.16)
            }
          }
        }
      }
    } else {
      const autumn=rng()<(village?.44:.2)
      const crown=autumn?[0xa04d23,0xce761e,0xeb9b2c,0xf6bd49]:[0x14614f,0x177951,0x3c8b4d,0x75a748]
      for(let j=0;j<4;j++) {
        const a=j*tau/3
        const v=polar(x,h*(.49+.096*j),z,j===3?0:width*.45,a)
        rod([x,h*(.28+.09*j),z],v,r*.7,r*.4,bark,6)
        boulder(v[0],v[2],width*.62,h*.32,width*.59,crown[j],false,v[1],8)
        for(let k=0;k<54;k++){
          const a=k*2.4,t=(k%9)/9
          const leaf=polar(v[0],v[1]+t*h*.26,v[2],width*(.64-.23*t),a)
          for(const s of sides){
            const base=polar(...leaf,width*.21,a+s*1.61)
            const end=polar(leaf[0],leaf[1]-.16*width,leaf[2],.18*width,a+s*.61)
            tri([v[0],leaf[1]+.25,v[2]],base,end,crown[j],.73,.97,1.31)
            tri(base,leaf,end,crown[min(3,j+1)],.66,.98,1.16)
          }
        }
        for(const s of sides) {
          const [u,,w]=polar(v[0],0,v[2],width*.46,a+s*.95)
          boulder(u,w,width*.38,h*.189,width*.33,crown[j],false,v[1]+s*.18)
          for(let k=0;k<7;k++){
            const angle=a+s*.95+k*.9
            const tip=polar(u,v[1]+s*.18,w,width*.29,angle)
            const low=polar(u,tip[1]-.28-.18*cos(k),w,width*.37,angle)
            tri(tip,low,polar(u,tip[1]+.17,w,width*.32,angle+.54),crown[min(3,j+1)],1,.6,1.12)
          }
        }
      }
    }
    for(let i=0;i<4;i++) {
      const [a,,b]=polar(x,0,z,width*.39,i*1.57+rand(-.2,.2))
      fern(a,b,rand(.45,.74))
    }
  }
  function flame(x,y,z,s=1) {
    use('solid')
    post(x,y,z,.18*s,.16*s,.33*s,metal,7)
    post(x,y+.18*s,z,.056*s,.342*s,.33*s,gold,7)
    use('light')
    const hot=cave?0x4998ff:0xff7c20,core=cave?0x96faff:0xffe65a
    for(let i=0;i<4;i++){
      const p=polar(x,y+.25*s,z,.1*s,i*1.57)
      rod(p,[p[0]+s*rand(-.13,.13),y+s*rand(.5,.88),p[2]],s*.135,0,hot,5)
    }
    rod([x,y+.2*s,z+s*.109],[x-s*.044,y+.67*s,z+s*.15],s*.128,0,core,5)
    glow(x,y+.52*s,z+.2*s,2.8*s,hot)
    for(let i=0;i<5;i++)ember(x,y+.45*s,z,.078*s,core)
    use('solid')
  }
  function column(x,z,h,r,broken=false) {
    post(x,-.08,z,.31,r*1.58,r*1.52,coal,8)
    post(x,.23,z,.16,r*1.55,r*1.35,trim,8)
    post(x,.39,z,.26,r*1.2,r*1.12,stone,8)
    post(x,.65,z,.067,r*1.15,r*1.15,gold,8)
    const tiers=ceil((h-.717)/.56)
    for(let i=0;i<tiers;i++){
      const y=.717+i*(h-.717)/tiers,w=r*(1-.18*i/tiers)
      post(x,y,z,.032,w*.953,w,trim,14)
      post(x,y+.032,z,(h-.717)/tiers-.04,w,w*.978,stone,14)
    }
    if(!broken) {
      post(x,h-.32,z,.08,r*.95,r*.98,gold,8)
      post(x,h-.24,z,.21,r,r*1.36,coal,8)
      post(x,h-.03,z,.13,r*1.36,r*1.36,trim,8)
    }
    if(h>2.4) {
      for(const s of sides)box(x+s*r*.38,.82,z+r*.789,r*.09,h-1.28,.08,coal)
      const y=h-.91
      use('light')
      quad([x,y-.32,z+r],[x+.157,y,z+r],[x,y+.32,z+r],[x-.157,y,z+r],glowColor)
      use('solid')
    }
    if(!cave&&broken) {
      fern(x,z,r*1.26,h)
      for(let i=0;i<6;i++){
        const [a,,b]=polar(x,h,z,r*.8,rand(-1.32,1.32)),size=rand(.15,.59)
        tri([a-.16,h,b],[a+.16,h,b],[a,h-size,b+.21],pick(leaves))
      }
    }
  }
  function arch({x,z,dest}) {
    const tall=z<0,energy=dest==='dungeon'?0xad9aff:0x6bfbe4
    const h=tall?3.5:1.38
    use('solid')
    for(const s of sides) {
      const a=x+s*1.95
      column(a,z,h,.48)
      if(tall) {
        post(a,h+.09,z,.27,.48,.3,stone,4,PI/4)
        post(a,h+.36,z,.69,.26,0,gold,4)
        rod([a,h-.18,z],[x,h+.69,z],.45,.48,stone,4)
        rod([a,h+.05,z+.31],[x,h+.93,z+.31],.12,.15,trim,4)
        rod([a,h-.43,z+.315],[x,h+.43,z+.315],.055,.078,gold,5)
        rod([a+s*.25,h-.85,z],[a+s*1.09,h+.23,z],.24,.046,trim,5)
      }
      flame(a+s*.56,tall?1.05:.7,z+.18)
      post(a+s*.56,-.06,z+.18,tall?1.12:.77,.17,.14,coal,5)
    }
    if(tall)gem(x,h+.39,z+.39,.49,.71,metal)
    use('light')
    if(tall)gem(x,h+.39,z+.54,.341,.535,energy)
    ring(x,z,1.56,.044,.026,energy,44)
    ring(x,z,1.36,.018,.026,energy,44)
    for(let i=0;i<64;i++) {
      const [a,,b]=polar(x,.028,z,rand(.15,1.45),rand(0,tau))
      ember(a,rand(.03,tall?1.96:.48),b,rand(.048,.11),energy)
      if(i%6===0)post(a,0,b,rand(.1,.64),.017,0,energy,3)
    }
    glow(x,.45,z,4.6,energy)
    if(tall)glow(x,h+.39,z+.77,2,energy)
    use('solid')
  }
  function wall({x,z,w,d},height=1.25,ornate=true) {
    const cross=w>d
    const len=max(w,d),depth=min(w,d)
    const p=t=>[x+(cross?t:0),z+(cross?0:t)]
    const brick=(pos,y,width,h,thick,col)=>{
      const [a,b]=p(pos)
      box(a,y,b,cross?width:thick,h,cross?thick:width,col)
    }
    const n=ceil(len/1.85)
    const lift=rand(0,.029)
    brick(0,-.01,len,height-.1,depth*.89,coal)
    for(let j=0;j<n;j++) {
      const mid=(j+.5)*len/n-len/2
      const width=len/n-.028
      brick(mid,.05,width,height*.34,depth,stone)
      brick(mid,height*.405,width,height*.412,depth,pick([0x393950,stone,0x454560]))
      brick(mid,height*.834+lift,width,height*.14,depth+.089,pick([0x61637a,0x565772]))
    }
    if(ornate) {
      const top=height*.974+lift
      brick(0,top,len-.68,.019,.14,coal)
      brick(0,top+.019,len-.68,.012,.044,metal)
      for(let j=1;j<n;j++) {
        const mid=(j/n-.5)*len
        brick(mid,top,.102,.037,depth+.085,metal)
        brick(mid,top+.037,.108,.016,.264,trim)
      }
      for(const s of sides) {
        const [a,b]=p(s*(len/2-.38))
        post(a,0,b,height+.12,.632,.62,coal,4)
        post(a,height+.12,b,.09,.626,.6,metal,4)
        post(a,height+.21,b,.124,.58,.43,trim,4)
        use('light')
        gem(a,height+.41,b,.157,.213,glowColor)
        glow(a,height+.53,b,1.65,0x48c8ff)
        use('solid')
      }
      const [u,v]=p(0)
      post(u,top+.025,v,.158,.343,.292,coal,8)
      flame(u,top+.18,v,.895)
      for(const s of sides) {
        const [a,b]=p(s*.44)
        post(a,top+.026,b,.053,.098,.096,gold,4)
      }
    }
  }
  function house({x,z,w,d}) {
    const smith=z<0&&x>0,elder=z<0&&x<0,herbal=z>0&&x<0
    const tiles=elder?[0x205552,0x286362,0x2c7067,0x2e776d]:
      smith?[0x7a3127,0x993c27,0xbb4c2a,0xae4725]:
      herbal?[0x275666,0x37616b,0x347675,0x3d697a]:
      [0x903d28,0xb9562b,0xcc6631,0xc05b29]
    const textile=smith?0xb4341c:elder?0x228679:herbal?0x627540:0xe58428
    const front=z+d/2, plaster=elder?0xe3cf9c:herbal?0xe8d19e:0xd0ae7d
    const side=Math.sign(x)
    const door=x+side*.18
    use('solid')
    // Stone foundation, plaster panels, half-timber frame, amber-lit windows.
    box(x,-.09,z,w,.53,d,stone)
    box(x,.44,z,w-.16,1.78,d-.13,plaster)
    for(const h of [.41,1.83,2.07])box(x,h,z,w+.11,.139,d+.11,wood)
    for(const s of sides) {
      for(const t of sides) {
        const a=x+s*(w*.5-.115),b=z+t*(d*.5-.11)
        box(a,.28,b,.22,1.95,.225,wood)
        box(a,.32,b,.271,.25,.278,oak)
        rod([a,1.34,b],[a-s*.72,2.13,b],.074,.091,wood,4)
        rod([a,1.34,b],[a,2.13,b-t*.72],.074,.091,wood,4)
      }
      const px=x+s*(w/2-.064)
      box(px,.39,z,.144,1.68,.18,wood)
      for(const t of sides) {
        const wz=z+t*1.03
        box(px,.88,wz,.107,.925,1.08,oak)
        use('light')
        box(px,.966,wz,.146,.73,.86,0xffbf58)
        use('solid')
        box(px,.925,wz,.175,.82,.062,wood)
        box(px,1.42,wz,.175,.061,.94,wood)
        box(px,.804,wz,.23,.09,1.18,wood)
      }
      const wx=x+s*1.85
      box(wx,.819,front,1.38,1.05,.161,wood)
      use('light')
      box(wx,.966,front+.082,1.16,.803,.061,0xffb740)
      use('solid')
      for(const m of [-1,0,1])box(wx+m*.371,.92,front+.127,.045,.866,.06,oak)
      box(wx,1.38,front+.129,1.26,.052,.07,oak)
      box(wx,.793,front+.163,1.62,.127,.421,wood)
      box(door+s*.712,.07,front,.17,1.93,.22,wood)
      if(herbal||elder) {
        box(wx,.84,front+.25,1.31,.224,.28,oak)
        for(const t of sides) {
          fern(wx+t*.318,front+.25,.34,1.04)
          flowers(wx+t*.318,front+.25,.37,herbal?0xac8ffa:0xffb548,1.06)
        }
      }
    }
    box(door,.025,front,1.35,1.91,.126,0x301e21)
    for(let i=-3;i<=3;i++)box(door+i*.169,.17,front+.081,.159,1.57,.08,oak)
    for(const y of [.37,1.46])box(door,y,front+.13,1.22,.106,.079,wood)
    gem(door+.37,.948,front+.205,.072,.092,gold)
    box(door,.002,front+.191,1.73,.145,.54,trim)
    // Curved roof with swept ridge caps and individually colored courses.
    const eave=w/2+.445
    const roof=(a,t,s,lift=0)=>[x+a,2.12+1.68*(1-t)**1.42+.32*(abs(a)/eave)**4+lift,z+s*t*(d*.5+.27)]
    box(x,2.04,z,w+.64,.111,d+.41,wood)
    for(const s of sides) {
      for(let row=0;row<6;row++){
        const t0=row/6,t1=(row+1)/6
        for(let k=0;k<13;k++) {
          const a=eave*(k*2/13-1),b=eave*((k+1)*2/13-1)
          const p=roof(a,t1,s,.055),q=roof(b,t1,s,.055)
          quad(roof(a,t0,s),roof(b,t0,s),q,p,pick(tiles),.85,1.13)
          quad(roof(a,t1,s),roof(b,t1,s),q,p,tiles[0],.57,.76)
        }
        for(const t of sides){
          rod(roof(t*eave,t0,s),roof(t*eave,t1,s),.11,.111,wood,5)
          const a=roof(t*w*.5,t0,s),b=roof(t*w*.5,t1,s)
          quad([a[0],2.11,a[2]],[b[0],2.11,b[2]],b,a,plaster,.9,.58)
          rod(a,b,.083,.083,wood,5)
          if(row===0||row===3)box(a[0],2.11,a[2],.105,a[1]-2.11,.116,wood)
        }
      }
      rod(roof(-eave,1,s),roof(eave,1,s),.12,.12,oak,5)
      const p=roof(s*eave,0,1,.12)
      rod(roof(s*eave*.7,0,1,.066),p,.154,.146,wood,6)
      rod(p,[p[0]+s*.285,p[1]+.372,p[2]],.154,.021,gold,5)
    }
    rod(roof(-eave*.7,0,1,.082),roof(eave*.7,0,1,.082),.143,.149,wood,6)
    for(const a of [-eave*.7,0,eave*.7])box(x+a,3.76+(a===0?0:.076),z,.135,.267,.321,gold)
    const chimney=x+side*1.96
    box(chimney,2.3,z+.87,.654,1.97,.626,stone)
    box(chimney,4.14,z+.87,.796,.173,.769,trim)
    box(chimney,4.316,z+.87,.484,.013,.489,coal)
    // Timber entrance and striped market awning.
    for(let i=0;i<9;i++) {
      const a=door+(i-4.5)*.282,b=a+.282
      const c=i%2===1&&!elder?0xffdaa0:textile
      quad([a,2.46,front-.45],[b,2.46,front-.45],[b,2.08,front+.61],[a,2.08,front+.61],c)
      tri([a,2.08,front+.61],[b,2.08,front+.61],[(a+b)/2,1.885,front+.62],c,.88)
    }
    for(const s of sides){
      const a=door+s*1.26
      rod([a,1.66,front],[a,2.066,front+.6],.045,.063,oak,5)
      rod([a,2.45,front-.45],[a,2.07,front+.615],.05,.058,gold,5)
    }
    const urn=x+side*2.45
    if(smith) {
      post(urn,-.1,front+.23,.737,.548,.563,coal,8)
      flame(urn,.63,front+.23,1.47)
    } else {
      post(urn,-.12,front+.243,.66,.281,.371,oak,8)
      for(const y of [.14,.437])post(urn,y,front+.243,.068,.383,.383,coal,8)
      if(herbal)fern(urn,front+.243,.65,.56)
    }
    for(let i=0;i<8;i++){
      const [a,,b]=polar(x-side*w/2,0,z,.44,rand(0,tau))
      fern(a,b+rand(-d*.423,d*.423),rand(.29,.67))
    }
    // Tiny brass medallions at the eaves, and a short climbing vine
    // on the two houses next to the gate.
    for(const t of [-.84,-.42,0,.42,.84]) {
      const a=x+eave*t
      const y=2.129+.32*abs(t)**4
      gem(a,y,front+.377,.082,.129,gold)
    }
    if(z<0)for(let i=0;i<6;i++){
      const a=x-side*(w*.5+.026)
      fern(a,front-.46-i*.124,.31,.42+i*.326,pick(leaves),5)
    }
    for(const s of sides) {
      const a=x+s*(w*.5-.173)
      box(a,1.9,front+.1,.08,.08,.624,wood)
      box(a,1.642,front+.347,.245,.272,.24,gold)
      use('light')
      box(a,1.682,front+.347,.249,.182,.245,0xffdb69)
      glow(a,1.77,front+.52,1.63,0xff9828)
      use('solid')
    }
  }
  function flags(x,z,x2,z2,y,hue) {
    const n=ceil(hypot(x-x2,z-z2)/.61)
    const at=t=>[x+(x2-x)*t,y-.66*sin(PI*t),z+(z2-z)*t]
    for(let i=0;i<n;i++) {
      rod(at(i/n),at((i+1)/n),.017,.017,wood,3)
      const p=at((i+.5)/n)
      tri(at((i+.04)/n),at((i+.96)/n),[p[0]+.16,p[1]-rand(.43,.61),p[2]+.1],i%3===0?0xf2bb63:hue)
    }
  }
  function arcade(x,z){
    for(const side of sides)column(x+side*1.86,z,3.48,.46)
    const point=(a,r,d)=>[x+cos(a)*r,3.48+sin(a)*r,z+d]
    for(let i=0;i<13;i++){
      const a=i*PI/13,b=a+PI/13-.008,r=i===6?2.39:2.23
      const c=pick(rocks)
      for(const d of [-.39,.39])quad(point(a,1.52,d),point(b,1.52,d),point(b,r,d),point(a,r,d),c,.72,1.08)
      for(const k of [1.52,r])quad(point(a,k,-.39),point(a,k,.39),point(b,k,.39),point(b,k,-.39),c)
      if(i%3===1){
        const u=x+cos(a)*r,y=3.48+sin(a)*r
        fern(u,z,.73,y-.12)
        for(let j=0;j<8;j++){
          const drop=y-.164*j,v=u+.084*sin(j*.76)
          rod([v,drop,z+.4],[u+.084*sin((j+1)*.76),drop-.164,z+.4],.024,.019,0x476531,5)
          tri([v-.03,drop,z+.423],[v+.03,drop,z+.423],[v+.172*(j%2?1:-1),drop-.231,z+.48],pick(leaves))
        }
      }
    }
    const flag=(u,v)=>[x+u*.71+.11*sin(v*5),4.77-v*(3.06-.61*abs(u)),z+.56+.093*sin(6*u+v*2)]
    rod([x-.92,4.79,z+.57],[x+.92,4.79,z+.57],.054,.054,gold)
    for(let j=0;j<14;j++)for(let i=0;i<16;i++){
      const u=i/8-1,v=j/14
      quad(flag(u,v),flag(u+.125,v),flag(u+.125,v+1/14),flag(u,v+1/14),i===1||i===14||j===12?gold:0xa32722,.93,1)
    }
    for(const side of sides){
      const mark=(u,v)=>[x+u*side,4.77-v,z+.71]
      rod(mark(0,.51),mark(.27,.98),.053,.038,gold,4)
      rod(mark(.27,.98),mark(0,1.61),.038,.059,gold,4)
      rod(mark(0,1.24),mark(.48,.83),.061,.012,gold,4)
    }
  }
  function cascade(){
    for(let j=0;j<2;j++){
      const z=-H-2.1-j*3.3,y=3.48*j,w=2.63-.89*j
      for(const side of sides){
        boulder(side*(w+1.39),z-1,2.43,4.52,1.55,0x566776,true,y-.49,9)
        fern(side*(w+.43),z-.48,1.29,y+3.17)
        tree(side*(w+1.9),z-2,2.1,8.6+j*3,true)
      }
      box(0,y-.56,z-2,w*2+.7,4,3.83,0x486368)
      for(const side of sides)for(let i=0;i<5;i++){
        const x=side*(w+.38+.34*sin(i*4)),h=rand(.75,2.39)
        boulder(x,z+.69,.68,h,.66,0x526361,true,y-.26,7)
        fern(x,z+.73,.54,y+h-.31)
      }
      use('water')
      for(let i=0;i<48;i++){
        const x=w*(i/24-1),d=.16+.09*sin(i*.52)
        const a=[x,y+3.54,z+d],b=[x+w/24,y+3.54,z+.16+.09*sin((i+1)*.52)]
        quad([x*1.16,y-.31,z+1],[b[0]*1.16,y-.31,z+1],b,a,0x8fc7e4,1.18,.83)
        if(i%4===0)glow(x,y+.09,z+1.08,rand(1.15,2.17),0x83c4e6)
        if(i%3===0)motes.push([x,y,z+1.17,.13,0xc8efff,i*.371,1])
      }
      use('solid')
      for(let i=-2;i<=2;i++){
        const x=i*.84
        boulder(x,z+.89,.6,rand(.31,.85),.56,0x5f7272,true,y-.26)
      }
    }
    for(let i=-3;i<=3;i++)boulder(i*4.1,-H-13,5.7,rand(10,17),5.1,0x49617b,false,-1,8)
  }
  function perimeter(){
    use('solid')
    if(cave) {
      for(const s of sides) {
        wall({x:s*(W+.45),z:0,w:1,d:2*H+1},2.32,false)
        wall({x:0,z:s*(H+.42),w:W*2,d:.91},s<0?3.7:1.01,false)
        for(let z=-H+2;z<H;z+=6) {
          column(s*(W+.156),z,2.414,.574)
          flame(s*(W-.15),2.48,z)
        }
      }
      for(const side of sides)for(let x=-16;x<=16;x+=4){
        const z=side*(H+3)
        const h=rand(5.5,10)
        post(x,-.2,z,h,2.08,1.41,0x242338,7)
        post(x,h-.64,z,.58,1.63,1.91,0x353453,7)
        rod([x,h-.69,z],[x+2,h+2.51,z],.86,.43,0x282942,6)
        rod([x,h-.69,z],[x-2,h+2.51,z],.86,.43,0x282942,6)
      }
      for(const side of sides)for(let z=-H+3;z<H;z+=6){
        const x=side*(W-.24)
        for(let i=-2;i<=2;i++){
          const tip=[x-side*.53,2.7+1.5*cos(i*.94),z+i*.47]
          rod([x,1.7,z+i*.24],tip,.36,.023,0x5265a4,5)
          glow(...tip,1.48,0x7569ff)
        }
      }
      for(let x=-16;x<=16;x+=4) {
        column(x,-H,4.45,.66)
        flame(x,2.13,-H+.75)
        post(x,0,-H+.75,2.134,.24,.174,stone)
      }
      return
    }
    // Dense forest silhouette beyond a bright shallow stream.
    use('ground')
    box(0,-.46,0,2*W+32,.23,2*H+32,0x277b78)
    for(let i=0;i<(W+H)*11;i++){
      const t=pick(sides)
      const r=rand(1.75,6.35)
      const [x,z]=rng()<.5?[t*(W+r),rand(-H,H)]:[rand(-W,W),t*(H+r)]
      const w=rand(.1,1.087)
      tri([x-w,-.221,z],[x+w,-.221,z],[x+w*.36,-.221,z+.077],pick([0x59a89b,0x84cebd]))
    }
    use('solid')
    function edge(x,z,s,t) {
      if((training||forest)&&z<-H&&abs(x)<4.6)return
      const south=z>H-.1
      const scale=rand(.77,1.36)
      const dx=rand(.38,.91)*s,dz=rand(.38,.91)*t
      boulder(x+dx,z+dz,1.41*scale,south?rand(.38,.88):rand(.65,1.8),1.38*scale,pick(rocks),true,-.24)
      if(rng()<.58)fern(x,z,scale*.87)
      if(rng()<.45)flowers(x,z,scale*.53,pick(blossoms))

      if(rng()<.63)tree(x+s*rand(1.65,3.2),z+t*rand(1.65,3.2),2.96*scale,7.46*scale,rng()<.68)
      const ax=x+s*7,az=z+t*7
      boulder(ax,az,3.4,south?1:rand(1.45,4.735),3.33,0x395b60,true,-.41)
      if(rng()<.71)tree(ax,az,4.34*scale,rand(7,13),true)
    }
    for(const sign of sides) {
      for(let x=-W;x<=W;x+=2.17)edge(x,sign*(H+.53),0,sign)
      for(let z=-H+1.11;z<H;z+=2.18)edge(sign*(W+.52),z,sign,0)
    }
    // A second tree line closes the horizon when looking away from the arena.
    for(const side of sides){
      for(let x=-W;x<=W;x+=3.21){
        if(side<0&&!village&&abs(x)<4)continue
        tree(x,side*(H+rand(5,9)),rand(2.2,4.6),rand(6.8,14.5),true)
      }
      for(let z=-H;z<=H;z+=4.56)tree(side*(W+6),z,3.75,rand(7.5,15),true)
    }
    if(training||forest){
      cascade()
      for(const side of sides)arcade(side*5.9,-H-.55)
    }
    if(training) {
      for(const s of sides) {
        for(const z of [-7.6,-2,4,8.3]) {
          column(s*10.39,z,rand(1.74,4.23),.682,true)
          flame(s*10.1,1.065,z+.57,1.36)
        }
      }
    }
    if(village) {
      for(const s of sides) {
        flags(1.97*s,-9.84,7.9*s,-6,3.43,s>0?0xc34d2e:0x338e7e)
        for(let z=-8;z<=10;z+=3.7) {
          post(s*(W+.3),-.1,z,1.8,.159,.142,wood)
          flame(s*(W+.3),1.71,z,.9)
        }
      }
    }
  }

  if(cave)hall()
  else field()
  plaza()
  perimeter()
  for(const block of blocks) {
    const {x,z,w,d,type}=block
    use('solid')
    if(type==='tree'){
      tree(x,z,w,rand(5.2,8.17),rng()<.55)
      if(forest){
        const side=Math.sign(x)
        for(let i=0;i<3;i++){
          const a=x+side*rand(.2,1.3),b=z+rand(-1.23,1.23)
          boulder(a,b,.72,.85,.75,pick(leaves),true)
          fern(a,b,.97,.49)
        }
      }
    }
    if(type==='rock') {
      boulder(x,z,w*.59,rand(1.09,1.55),d*.6,pick(rocks),true)
      fern(x-w*.39,z+d*.33,.77)
      boulder(x+w*.34,z+d*.31,w*.29,.53,d*.31)
    }
    if(type==='wall')wall(block)
    if(type==='house')house(block)
  }
  for(const g of gates)arch(g)
  for(let j=0;j<(training?55:village?130:258);j++){
    motes.push([rand(-W,W),rand(.12,.98),rand(-H,H),rand(.029,.093),cave?0x6dd7ff:0xffdf76,rand(0,10),1])
  }
  const water=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide})
  water.onBeforeCompile=shader=>{
    shader.uniforms.flow=timer
    shader.vertexShader='varying vec3 falls;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfalls=position;')
    shader.fragmentShader='varying vec3 falls; uniform float flow;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float run=falls.y+flow*3.;
      float x=falls.x+.061*sin(run*2.+falls.x*5.)+.019*sin(run*7.);
      float foam=sin(x*79.+sin(run*3.))+sin(x*19.+run*3.);
      float veil=.5+.5*sin(falls.x*7.+sin(run*1.5+falls.x*3.));
      diffuseColor.rgb*=.69+.09*foam+.48*veil;
      diffuseColor.rgb+=vec3(.32,.39,.42)*(1.-smoothstep(0.,.61,mod(falls.y+.12,3.48)));`)
  }
  finish(group,{solid,ground,light,water})
  atmosphere(group,lights,motes,timer)
  scene.add(group)
  function update(dt,x,z) {
    timer.value+=dt
    player.value.set(x,1,z)
    const a=Math.round(x*8)/8,b=Math.round(z*8)/8
    sun.position.set(a-13,21,b-9)
    sun.target.position.set(a,0,b)
  }
  update(0,0,layout.spawn||0)
  return {
    root:group,update,
    dispose(){
      scene.remove(group)
      scene.background=oldBackground;scene.fog=oldFog
      group.traverse(obj=>{
        obj.geometry?.dispose()
        obj.material?.dispose()
      })
      grainMap.dispose()
      sun.dispose()
    }
  }
}
