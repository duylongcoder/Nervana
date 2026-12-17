import * as T from 'three'
import {V,tau} from './surface.js'

// Linear HDR soft boxes give a continuous reflection as the model turns.
export function softboxes(){
  const W=384,H=192,buf=new Uint16Array(W*H*4)
  const spots=[
    [V(-.85,.73,1).normalize(),.23,.47,[6,5.1,4.1]],
    [V(1,.25,.63).normalize(),.19,.47,[2.3,3.3,4.5]],
    [V(.64,.5,-.85).normalize(),.12,.55,[8,6.2,4.5]],
    [V(-.7,.39,-.9).normalize(),.17,.52,[3.6,5,6.8]],
    [V(.02,1,0).normalize(),.43,.3,[3,3,3.1]],
    [V(.08,-.64,1).normalize(),.42,.081,[1,.75,.54]]
  ]
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const a=(x/W-.5)*tau,b=(y/H-.5)*Math.PI
    const n=V(Math.cos(a)*Math.cos(b),Math.sin(b),Math.sin(a)*Math.cos(b))
    const c=[.095,.105,.13]
    for(const [v,w,h,rgb] of spots){
      if(n.dot(v)<.12)continue
      const dx=(n.x-v.x)/w,dz=(n.z-v.z)/w,dy=(n.y-v.y)/h
      const f=Math.exp(-((dx*dx+dz*dz)**2+dy**4))
      for(let i=0;i<3;i++)c[i]+=f*rgb[i]
    }
    c.push(1)
    c.forEach((v,i)=>buf[4*(y*W+x)+i]=T.DataUtils.toHalfFloat(v))
  }
  const env=new T.DataTexture(buf,W,H,T.RGBAFormat,T.HalfFloatType)
  env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true
  return env
}
export function studio(canvas){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.02
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(29,1,.025,35)
  scene.environment=softboxes()
  const key=new T.DirectionalLight(0xffeed2,1.94)
  key.position.set(-3,5,4);key.target.position.set(0,1,0)
  key.castShadow=true
  key.shadow.mapSize.set(1536,1536)
  Object.assign(key.shadow.camera,{left:-1.8,right:1.8,bottom:-1.95,top:1.95,near:2,far:12})
  key.shadow.normalBias=.006;key.shadow.bias=-.00014
  const fill=new T.DirectionalLight(0xa9cbff,.72);fill.position.set(3,1,2)
  const rim=new T.DirectionalLight(0xffcf84,2.6);rim.position.set(3,4,-5)
  const sky=new T.HemisphereLight(0xdbe6ff,0xffbea5,.53)
  scene.add(key,key.target,fill,rim,sky)
  const floor=new T.Mesh(new T.PlaneGeometry(40,40),new T.ShadowMaterial({opacity:.32}))
  floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;floor.position.y=-.015
  scene.add(floor)
  const shadow=new T.Mesh(new T.PlaneGeometry(2.2,1.27),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:'varying vec2 p;void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 p;void main(){gl_FragColor=vec4(.006,.009,.012,.9*exp(-dot(p,p)*21.));}'
  }))
  shadow.rotation.x=-Math.PI/2;shadow.position.y=-.011;scene.add(shadow)
  return {camera,scene,renderer,floor,shadow,light(i){
    key.color.set([0xffeed2,0xffce96,0xeaf5ff][i])
    key.position.x=[-3,3,-1.4][i]
    rim.color.set([0xffcf84,0xff8b3e,0x98dcff][i])
    fill.intensity=[.72,.49,1.23][i];sky.intensity=[.53,.23,.86][i]
    renderer.toneMappingExposure=[1.02,.975,1.18][i]
  }}
}
