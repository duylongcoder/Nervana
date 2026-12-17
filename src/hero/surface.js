import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

export const V=(...p)=>new T.Vector3(...p), tau=Math.PI*2
export const mix=(a,b,t)=>a+(b-a)*t
const {sin,cos}=Math
// Base colour, reflectivity class, polish and fabric relief are stored per vertex.
export const palette={
  iron:[0x496a8d,.57,.415], blue:[0x27456d,.56,.38], black:[0x151c29,.63,.33], edge:[0x87929a,.88,.28],
  gold:[0xeeb34e,.86,.29], light:[0xffd68c,.83,.25], brass:[0x926034,.83,.38], copper:[0xb2643f,.78,.36],
  dark:[0x11121b,.23,.64], hide:[0x452723,.07,.52], strap:[0x693932,.09,.5],
  cloth:[0x151e30,.01,.82,1], red:[0xb01d27,.03,.68,1], wine:[0x4b0f20,.02,.79,1],
  cream:[0xc9b490,.08,.62,1], steel:[0xc6d7df,.95,.2], gem:[0x158c85,.38,.13],
  amber:[0xff700e,.35,.19,-.55], ember:[0xffb63e,.2,.19,-1],
}
function surface(){
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide})
  mat.onBeforeCompile=shader=>{
    shader.vertexShader=`attribute vec3 finish; varying vec3 quality; varying vec3 localPt;
      `+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      localPt=position; quality=finish;`)
    shader.fragmentShader=`varying vec3 quality; varying vec3 localPt;
    float hashMetal(vec3 p){
      p=fract(p*.1031);
      p+=dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
    float grainMetal(vec3 p){
      vec3 i=floor(p), f=fract(p);
      f=f*f*(3.-2.*f);
      vec2 ab=mix(vec2(hashMetal(i),hashMetal(i+vec3(0,0,1))),
                  vec2(hashMetal(i+vec3(1,0,0)),hashMetal(i+vec3(1,0,1))),f.x);
      vec2 cd=mix(vec2(hashMetal(i+vec3(0,1,0)),hashMetal(i+vec3(0,1,1))),
                  vec2(hashMetal(i+vec3(1,1,0)),hashMetal(i+vec3(1,1,1))),f.x);
      vec2 r=mix(ab,cd,f.y);
      return mix(r.x,r.y,f.z);
    }
    `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float relief=quality.x>.04?.72:.21;
      float grain=(grainMetal(localPt*510.)-.5)*relief;
      float patina=(grainMetal(localPt*55.)-.5)*relief;
      float threads=sin((localPt.x+localPt.z)*1750.)*sin(localPt.y*2200.);
      float speckle=(hashMetal(floor(localPt*940.))-.5)*relief;
      float scar=smoothstep(.79,.97,grainMetal(localPt*vec3(58.,820.,108.)+localPt.x*267.));
      float weave=max(quality.z,0.)*threads;
      diffuseColor.rgb*=1.+.26*patina+.31*grain+.14*speckle+.16*weave;
      diffuseColor.rgb+=vec3(.034)*scar*quality.x;
      totalEmissiveRadiance+=max(-quality.z,0.)*diffuseColor.rgb*1.65;`)
    .replace('#include <roughnessmap_fragment>',`float roughnessFactor=clamp(quality.y+.1*grain+.14*patina+.03*weave+.054*speckle,.14,.98);`)
    .replace('#include <metalnessmap_fragment>',`float metalnessFactor=quality.x;`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      normal=normalize(normal+vec3(.016*grain,.024*speckle+.017*weave,.012*patina));`)
  }
  return mat
}

// Join the ornament and base on each moving part, retaining continuous normals.
export function smithy(){
  const parts=new Map(), mat=surface()
  function add(bone,name,geo){
    const [hex,m,r,w=0]=typeof name==='string'?palette[name]:name
    const color=new T.Color(hex),n=geo.attributes.position.count
    const a=new Float32Array(n*3),b=new Float32Array(n*3)
    for(let i=0;i<n;i++){
      color.toArray(a,3*i);b[3*i]=m;b[3*i+1]=r;b[3*i+2]=w
    }
    if(!geo.index)geo.setIndex(Array.from({length:n},(_,i)=>i))
    geo.deleteAttribute('uv')
    geo.setAttribute('color',new T.BufferAttribute(a,3))
    geo.setAttribute('finish',new T.BufferAttribute(b,3))
    if(!parts.has(bone))parts.set(bone,[])
    parts.get(bone).push(geo)
  }
  function finish(){
    for(const [bone,list] of parts){
      const geo=mergeGeometries(list)
      const mesh=new T.Mesh(geo,mat)
      mesh.castShadow=mesh.receiveShadow=true
      bone.add(mesh)
      list.forEach(g=>g.dispose())
    }
    parts.clear()
    return mat
  }
  function patch(b,c,n,h,f,loop=false){
    const pts=[],idx=[],k=loop?n:n+1
    for(let j=0;j<=h;j++)for(let i=0;i<k;i++){
      pts.push(...f(i/n,j/h))
      if(i<n&&j<h){
        const a=j*k+i,d=j*k+(i+1)%k
        idx.push(a,d,a+k,d,d+k,a+k)
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(idx)
    g.computeVertexNormals()
    add(b,c,g)
  }
  // A closed lathed section. Rows are y, x radius, z radius, centre z, centre x.
  function loft(b,c,rows,n=32,warp=p=>p){
    patch(b,c,n,rows.length-1,(u,v)=>{
      const [y,x,z=x,dz=0,dx=0]=rows[Math.round(v*(rows.length-1))],t=tau*u
      return warp([dx+x*sin(t),y,dz+z*cos(t)],t,v)
    },true)
  }
  function ball(b,c,p,scale,n=12,rot=[0,0,0]){
    const g=new T.SphereGeometry(1,n,Math.max(5,Math.floor(n*.65)))
    g.scale(...scale);g.rotateX(rot[0]);g.rotateY(rot[1]);g.rotateZ(rot[2]);g.translate(...p)
    add(b,c,g)
  }
  function path(b,c,points,r=.002,closed=false,segments=points.length*2,sides=6){
    const curve=new T.CatmullRomCurve3(points.map(a=>V(...a)),closed,'centripetal')
    const g=new T.TubeGeometry(curve,segments,1,sides,closed)
    const p=g.attributes.position,normal=g.attributes.normal
    for(let i=0;i<=segments;i++){
      const t=i/segments,ctr=curve.getPointAt(t),rad=typeof r==='function'?r(t):r
      for(let j=0;j<=sides;j++){
        const k=i*(sides+1)+j
        p.setXYZ(k,ctr.x+normal.getX(k)*rad,ctr.y+normal.getY(k)*rad,ctr.z+normal.getZ(k)*rad)
      }
    }
    add(b,c,g)
  }
  function line(b,c,f,r=.002,n=24,closed=false){
    path(b,c,Array.from({length:n+(closed?0:1)},(_,i)=>f(i/n)),r,closed,n)
  }
  function rim(b,c,y,x,z,r=.003,dz=0,dx=0){
    line(b,c,u=>[dx+x*sin(u*tau),y,dz+z*cos(u*tau)],r,40,true)
  }
  return {patch,loft,ball,path,line,rim,finish,add}
}
