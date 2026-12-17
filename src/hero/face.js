import * as T from 'three'
import {V,tau,mix} from './surface.js'
const {sin,cos,PI,abs,sqrt,exp}=Math
const skin=[0xcf8962,.02,.56],cheek=[0xce8b6d,.01,.59],lid=[0x9a5b48,.01,.63]
const brow=[0x2a1819,.03,.61],mouth=[0x582e2b,.02,.62],hair=[0x2c1c20,.12,.47]
const lockColors=[hair,[0x392425,.14,.48],[0x25191d,.09,.44],[0x422a25,.07,.52]]
const bump=(v,w)=>exp(-((v/w)**2))
export function face(S,b){
  const {ball,path,patch,line,loft}=S
  // Height, half width, front depth and rear depth of each section.
  const skull=[[-.137,.005,.087,.064],[-.132,.036,.109,.037],[-.115,.062,.118,-.02],[-.096,.08,.115,-.049],
   [-.072,.092,.121,-.081],[-.045,.099,.122,-.103],[-.027,.104,.122,-.112],[.001,.105,.117,-.12],
   [.021,.105,.126,-.126],[.058,.103,.124,-.127],[.094,.097,.114,-.122],[.129,.073,.083,-.109],[.151,.002,.002,-.012]]
  const row=y=>{
    let j=0
    while(j<skull.length-2&&y>skull[j+1][0])j++
    const lo=skull[j],hi=skull[j+1],t=(y-lo[0])/(hi[0]-lo[0])
    return lo.map((q,i)=>{
      const a=skull[Math.max(j-1,0)],d=skull[Math.min(j+2,skull.length-1)]
      const tangent0=(hi[i]-a[i])*(hi[0]-lo[0])/(hi[0]-a[0])
      const tangent1=(d[i]-q)*(hi[0]-lo[0])/(d[0]-lo[0])
      return mix(q,hi[i],t*t*(3-2*t))+t*(1-t)*((1-t)*tangent0-t*tangent1)
    })
  }
  function surface(x,y){
    const [,w,z,rear]=row(y)
    const q=abs(x)
    const f=sqrt(Math.max(0,1-(x/w)**2))
    return (z+rear)*.5+(z-rear)*.5*f
      +.009*bump(q-.057,.029)*bump(y+.026,.025)
      -.006*bump(q-.041,.025)*bump(y,.013)
      +.008*bump(q-.046,.034)*bump(y-.021,.012)
      +.004*bump(q,.032)*bump(y+.077,.015)
      +(.015+.019*bump(y+.042,.011))*bump(q,.012)*bump(y+.02,.041)
      +.012*bump(q-.012,.0085)*bump(y+.049,.006)
      -.003*bump(q-.022,.006)*bump(y+.049,.007)
  }
  patch(b,skin,112,96,(u,v)=>{
    const a=u*tau,y=mix(-.137,.151,v),[,w,z,rear]=row(y),x=w*sin(a)
    return [x,y,cos(a)>0?surface(x,y):(z+rear)*.5+(z-rear)*.5*cos(a)]
  },true)
  for(const s of [-1,1]){
    line(b,mouth,t=>{
      const x=s*(.006+.009*t),y=-.054+.0016*sin(PI*t)
      return [x,y,surface(x,y)+.0008]
    },t=>.00035+.00091*sin(t*PI),10)
    ball(b,skin,[s*.103,-.018,-.004],[.019,.038,.021],20,[.23,0,-s*.22])
    ball(b,lid,[s*.114,-.015,.008],[.009,.021,.009],14)
    path(b,skin,[[s*.11,-.042,.01],[s*.126,-.002,.006],[s*.115,.014,.008],[s*.104,.005,.014]],.004)
    const eye=(u,v,offset=.001)=>{
      const x=s*(.018+.047*u),h=sin(PI*u)**.79
      const y=-.004+.006*u+h*(v*.015-.0065)
      return [x,y,surface(x,y)+offset+.006*h+.002*h*sin(v*PI)]
    }
    patch(b,[0xeee1ce,.03,.32],28,10,eye)
    for(const [r,c,offset] of [[.0074,brow,.0015],[.0062,[0x754221,.2,.24],.0019],[.0039,[0x110c12,.16,.21],.0023]]){
      patch(b,c,24,5,(u,v)=>{
        const x=r*v*cos(tau*u),y=r*v*sin(tau*u)
        return eye(.49+x/.047,Math.min(.99,Math.max(.01,.48+y/.015)),offset)
      },true)
    }
    ball(b,[0xfff4d2,.05,.15],eye(.49-s*.048,.69,.003),[.0013,.0013,.0014],8)
    line(b,brow,t=>eye(t,1,.0014),t=>.0006+.0011*sin(t*PI),22)
    line(b,lid,t=>eye(t,0,.0011),.00085,22)
    const arc=(u,d)=>{
      const x=s*(.015+.067*u),y=.013+.013*sin(2.45*u)-.004*u+d
      return [x,y,surface(x,y)+.0017]
    }
    patch(b,brow,24,6,(u,v)=>arc(u,(v-.5)*(.009-.008*u**1.6)*(.78+.22*sin(PI*u))))
    line(b,lid,t=>arc(t,-.009),.00053,16)
    for(let j=0;j<10;j++)line(b,brow,t=>arc((j+t*.76)/11,-.002+.004*t),.00043,5)
    const lip=(u,v)=>{
      const x=s*.032*u,y=-.077+.002*u-.0016*sin(PI*u)+v*(1-u)*.007
      return [x,y,surface(x,y)+.0012+.0028*(1-u)*(1-v*v)]
    }
    patch(b,[0xad6056,0,.54],16,4,(u,v)=>lip(u,v))
    patch(b,[0xd78b76,0,.5],16,4,(u,v)=>lip(u,-v))
    line(b,mouth,t=>lip(t,0),t=>.0014-.0007*t,18)
  }
  loft(b,hair,[[-.107,.041,.046,-.069],[-.07,.086,.067,-.066],[-.01,.11,.091,-.056],[.066,.117,.135,-.024],[.105,.11,.128,-.013],[.15,.081,.088,-.012],[.166,.007,.012]],48)
  // Swept locks have their own tapered oval sections and fine edge strands.
  let seed=0
  function lock(points,w,d,across){
    const c=new T.CatmullRomCurve3(points.map(p=>V(...p)))
    const ref=V(...across)
    const point=(u,t)=>{
      const pos=c.getPoint(t),tan=c.getTangent(t)
      const l=V().crossVectors(tan,ref).normalize(),a=V().crossVectors(l,tan).normalize()
      const gain=.014+sin(PI*t)**.71*(1.23-.42*t)
      return pos.addScaledVector(a,w*gain*cos(u*tau)).addScaledVector(l,d*gain*sin(u*tau)).toArray()
    }
    patch(b,lockColors[seed++%4],12,18,point,true)
    for(const a of [.19,.33,.7,.84])line(b,lockColors[(seed+2)%4],t=>point(a+.02*t,.12+.87*t),t=>.00061*sin(t*PI),18)
  }
  for(let i=-4;i<=4;i++){
    const k=i/4,x=k*.089,drop=k*k
    lock([[x-.026,-.018,-.153+.068*drop],[x-.024,.132-.04*drop,-.109],
      [x-.024,.168-.054*drop+.008*sin(3*i),.015],[x+.004+.011*cos(i*1.6),.134-.063*drop,.105-.046*drop],
      [x+.008-.022*drop+.021*sin(1.06*i+.3),.068-.061*drop+.021*sin(i*1.36),.132-.058*drop]],.03,.017,[1,0,0])
  }
  for(const s of [-1,1]){
    for(let i=0;i<9;i++){
      const a=i/8*1.68,x=s*.117*cos(a),z=-.141*sin(a)
      lock([[x*.67,.142,z*.72+.021],[x,.098,z-.014],[x*1.015,.012,z-.008],
        [x*.87+s*.016,-.05-.044*sin(a)-.022*sin(4*i),z-.019]],.027,.014,[s*sin(a),0,cos(a)])
    }
    lock([[s*.064,.132,.072],[s*.1,.083,.071],[s*.108,.034,.052],[s*.101,-.044,.041]],.035,.013,[0,0,1])
  }
  for(let i=-3;i<=3;i++){
    const x=i*.024,d=(i/4)**2
    lock([[x-.03,.12,-.098],[x-.032,.18-.036*d,-.004],[x+.002,.147-.043*d,.091],[x+.014,.111-.063*d,.124-.053*d],[x+.013+.008*cos(i),.068+.017*sin(i*2.5)-.045*d,.132-.045*d]],.009,.006,[1,0,0])
  }
  lock([[.051,.154,.023],[.079,.116,.075],[.047,.086,.127],[.016,.044,.129]],.013,.009,[1,0,0])
}
