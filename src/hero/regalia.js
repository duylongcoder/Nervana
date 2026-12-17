import {tau,mix} from './surface.js'
const {sin,cos,PI,abs,sqrt}=Math
const sides=[-1,1]
const sample=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n))
export function regalia(S,rig,stud,game=false){
  const {loft,patch,ball,path,line,rim}=S
  const {hips,chest,cape,hand}=rig
  // Cuirass, articulated waist and collar. The curved chevrons follow the breast.
  loft(hips,'cloth',[[-.107,.133,.113],[-.062,.184,.145],[.052,.181,.137],[.272,.16,.129]])
  for(let j=0;j<4;j++){
    const h=.105+j*.054,w=.167+.009*j,d=.145+.008*j
    const slope=(p,a)=>[p[0],p[1]+.021*abs(sin(a))-.013*cos(2*a),p[2]]
    loft(hips,j%2?'blue':'iron',[[h,w-.006,d-.006],[h+.013,w,d],[h+.057,w+.007,d+.007],[h+.076,w-.005,d-.005]],36,slope)
    for(const [dy,c] of [[.007,'gold'],[.019,'black']])
      line(hips,c,u=>slope([(w+.001)*sin(u*tau),h+dy,(d+.001)*cos(u*tau)],u*tau),.003,48,true)
  }
  // Belt with an embossed diamond and a pair of saddlebags.
  loft(hips,'wine',[[.001,.195,.173],[.018,.209,.179],[.082,.193,.169],[.135,.181,.155]])
  loft(hips,'hide',[[.035,.211,.177],[.042,.213,.181],[.097,.196,.169],[.103,.19,.163]])
  for(const y of [.042,.096]){
    const w=y<.07?.213:.197,d=y<.07?.181:.17
    rim(hips,'strap',y,w,d,.005)
    rim(hips,'brass',y+.002,w+.002,d+.002,.0019)
  }
  for(let i=0;i<20;i++)stud(hips,[.207*sin(i*tau/20),.07,.177*cos(i*tau/20)],.005)
  for(const s of sides){
    const x=s*.188
    loft(hips,'hide',[[-.045,.043,.043,.093,x],[-.03,.054,.064,.095,x],[.063,.053,.061,.091,x],[.083,.046,.053,.093,x]],16)
    loft(hips,'strap',[[.009,.05,.067,.096,x],[.017,.058,.068,.096,x],[.075,.054,.068,.09,x],[.088,.042,.049,.087,x]],16)
    rim(hips,'brass',.015,.057,.068,.002,.097,x)
    stud(hips,[x,.029,.164],.009)
    for(const dx of [-.04,.04])path(hips,'brass',[[x+dx,-.03,.135],[x+dx,.036,.148],[x+dx,.075,.13]],.002)
  }
  function jewel(b,y,z,w,h){
    const D=(offset,scale)=>[[0,y+h*scale,z+offset],[w*scale,y,z+offset],[0,y-h*scale,z+offset],[-w*scale,y,z+offset]]
    function facets(c,a,d){
      for(let i=0;i<4;i++){
        const f=(v,k)=>mix(a[i][k],d[i][k],v)
        patch(b,c,1,1,(u,v)=>[0,1,2].map(k=>mix(f(v,k),mix(a[(i+1)%4][k],d[(i+1)%4][k],v),u)))
      }
    }
    facets('brass',D(-.03,.9),D(.003,1))
    facets('gold',D(.003,1),D(.013,.8))
    facets('light',D(.013,.8),D(.014,.73))
    facets('black',D(.014,.73),D(.005,.58))
    facets('amber',D(.005,.58),D(.022,.39))
    facets('ember',D(.022,.39),D(.029,0))
  }
  jewel(hips,.066,.189,.052,.061)
  const tab=(u,v)=>[(u-.5)*(.14+.014*v),.045-.373*v+.081*abs(2*u-1)*v**4,.19+.042*v+.012*sin(8*u+2*v)+.017*sin(PI*v)]
  patch(hips,'red',28,20,tab)
  for(const u of [.019,.073,.927,.981])line(hips,'gold',v=>tab(u,v),.0019)
  for(const v of [.912,.97])line(hips,'gold',u=>tab(u,v),.003)
  for(const s of sides)path(hips,'light',[tab(.5,.84),tab(.5+s*.23,.72),tab(.5,.54)],.0026)
  loft(chest,'black',[[-.129,.167,.113],[-.045,.184,.114],[.129,.209,.121],[.204,.195,.11],[.284,.122,.116]])
  const breast=(u,v,e=0)=>{
    const a=u*tau,w=.185+.066*sin(2.84*v), d=.164+.031*sin(2.89*v)
    const rise=.072*abs(sin(a))**1.37
    const peak=.012*cos(2*a)+.007*cos(4*a)+.009
    return [(w+e)*sin(a),-.135+rise*(1-v)+v*.391+.014*sin(PI*v)-.02*v*cos(2*a),
      (d+e+peak)*cos(a)+.01*cos(6*a)*sin(PI*v)]
  }
  patch(chest,'iron',80,24,breast,true)
  for(const [v,c,r] of [[0,'gold',.007],[.041,'brass',.003],[.076,'gold',.002],[.91,'gold',.005]]){
    line(chest,c,u=>breast(u,v,.002),r,84,true)
  }
  for(const s of sides){
    const curve=(t,offset)=>breast(s*(.008+.168*t),.17+.5*t+offset,.006)
    patch(chest,'blue',36,8,(u,v)=>curve(u,v*.2))
    for(const [v,c,r] of [[0,'gold',.008],[.039,'light',.002],[.19,'brass',.004],[.215,'gold',.002]])line(chest,c,t=>curve(t,v),r,36)
    for(let j=0;j<7;j++){
      const u=.16+j*.109
      line(chest,'gold',t=>curve(u+t*.093,.061+.082*sin(PI*t)),.0017,10)
    }
    line(chest,'brass',t=>breast(s*(.081+.05*t),.526+.377*t,.004),.003)
    for(let i=0;i<5;i++)stud(chest,breast(s*(.055+i*.024),.115,.002),.0048)
    // Embossed sun rays and mantle pins.
    for(let i=0;i<6;i++){
      const a=.44+i*.457
      const x=.084*sin(a),y=.032+.119*cos(a)
      path(chest,i%2?'brass':'gold',[[0,.03,.236],[s*x*.76,mix(.03,y,.73),.236-.006*i],[s*x,y,.201-.001*i]],t=>.009*(1-t)+.001)
    }
    const x=s*.173
    ball(chest,'brass',[x,.189,.128],[.048,.048,.02],24)
    ball(chest,'gold',[x,.189,.135],[.042,.042,.021],24)
    ball(chest,'blue',[x,.189,.142],[.032,.032,.018],22)
    for(let j=0;j<8;j++)stud(chest,[x+.034*cos(j*PI/4),.189+.034*sin(j*PI/4),.151],.004)
    ball(chest,'light',[x,.189,.157],[.014,.014,.009])
  }
  jewel(chest,.031,.234,.056,.112)
  loft(chest,[0xc48968,.02,.56],[[.215,.096,.085],[.359,.069,.077,.009],[.447,.078,.075,.013]],32)
  loft(chest,'wine',[[.209,.173,.149],[.281,.143,.137],[.313,.112,.103],[.329,.082,.081],[.318,.065,.062]],48)
  for(let j=0;j<4;j++){
    const y=.222+j*.023,w=.194-.019*j,d=.168-.011*j
    loft(chest,j%2?'red':'wine',sample(14,t=>[y+.016-.023*cos(t*tau),w+.017*sin(t*tau)-.011,d+.014*sin(t*tau)-.01]),52,
      ([x,y,z],a)=>[x,y+.012*sin(2*a+j*1.8)-.018*cos(a),z+.006*cos(5*a)])
  }
  // The cape carries a woven version of the game's antler and diamond crest.
  // Raised wrap over the shoulder seam keeps the cloth anchored while it trails.
  const shawl=(u,v)=>{
    const a=(u-.5)*2.9
    return [(.154+.082*v)*sin(a),.295-.126*v+.033*(1-cos(a))-.019*cos(a*4)*v,
      -(.128+.127*v)*cos(a)-.017-.008*sin(a*9)]
  }
  patch(chest,'wine',60,12,shawl)
  for(const v of [.8,.95])line(chest,'brass',u=>shawl(u,v),.0022,50)
  const silk=(u,v,bias=0)=>{
    const a=2*u-1,r=.167+.164*v+.041*sin(PI*v)
    const fold=sin(8*a+v*2.9)+.46*sin(18*a-3*v)+.19*cos(31*a+2*v)
    return [a*r+.018*sin(v*5),.005-v*((game?1.25:1.04)-.124*a*a+.023*sin(a*14)),.072*a*a*(1-v)**3+.092*Math.exp(-54*v)-.057-.046*v-(.006+.04*sqrt(v))*fold-.023*sin(PI*v)-bias]
  }
  if(game){
    cape.scale.x=1.36
    cape.scale.z=1.35
  }
  patch(cape,'red',108,42,silk)
  for(const u of [.01,.034,.966,.99])line(cape,'gold',v=>silk(u,v),.0024,52)
  for(const v of [.951,.98])line(cape,'gold',u=>silk(u,v),.0024,110)
  function embroidery(x1,y1,x2,y2,r){
    line(cape,'gold',t=>silk(.5+mix(x1,x2,t),mix(y1,y2,t),.002),r,32)
  }
  for(const s of sides){
    embroidery(0,.254,s*.101,.353,.006);embroidery(s*.101,.353,0,.466,.006)
    embroidery(s*.124,.372,s*.344,.265,.006)
    for(let j=0;j<3;j++)embroidery(s*(.18+.063*j),.344-j*.031,s*(.168+.079*j),.304-j*.037,.0038)
  }
  embroidery(0,.304,0,.408,t=>.012*sin(PI*t)+.001)
  // The blade shares the hand's animated pivot and the old centre ridge.
  loft(hand,'hide',[[-.194,.021,.023],[.128,.024,.024]],20)
  for(let i=0;i<19;i++)rim(hand,i%5?'strap':'brass',-.18+.016*i,.022,.023,.0036)
  ball(hand,'gold',[0,-.18,0],[.035,.042,.034],18)
  for(const s of sides){
    path(hand,'brass',[[0,.117,0],[s*.098,.132,0],[s*.167,.173,0],[s*.169,.122,0]],t=>.032*(1-t)+.004)
    path(hand,'light',[[0,.102,.012],[s*.11,.12,.013],[s*.165,.165,0]],t=>.006-.004*t)
    path(hand,'gold',[[s*.031,.126,0],[s*.064,.191,0],[s*.054,.278,0]],t=>.028*(1-t)+.001)
    for(const front of sides){
      const edge=(u,v)=>{
        const w=((game?.074:.05)-.021*v)*(v>.85?(1-v)/.15:1)
        return [s*w*u,.127+(game?1.233:1.026)*v,front*(.002+.014*(1-u))*(1-v*.48)]
      }
      patch(hand,'steel',1,40,edge)
      patch(hand,'edge',1,32,(u,v)=>edge(.16+.54*u,v*.94).map((x,i)=>i===2?x+front*.0006:x))
      line(hand,'gold',v=>edge(.17,.09+.78*v),.0017)
    }
  }
  jewel(hand,.128,.021,.043,.063)
}
