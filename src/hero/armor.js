import {tau,mix} from './surface.js'
const {sin,cos,PI,abs,sqrt}=Math
const sides=[-1,1]
const sample=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n))
const folds=(amt,count)=> (p,a,t)=>{
  const wave=amt*(.34*sin(7*a+t*6)+.21*sin(13*a-t*8)+.39*cos(count*t+2*sin(2*a)+a))
  return [p[0]+sin(a)*wave,p[1],p[2]+cos(a)*wave]
}
export function outfit(S){
  const {loft,patch,ball,path,line,rim}=S
  function stud(b,p,r=.006){
    ball(b,'brass',p,[r,r,r],7)
    ball(b,'light',[p[0],p[1]+r*.26,p[2]],[r*.79,r*.91,r*.79],6)
  }
  // Curved lames with turned edges, corner pins and thread passing through the holes.
  function plates(b,fn,count,columns=5){
    for(let j=0;j<count;j++){
      const p=(u,v,e=0)=>fn(u,(j+v)/count,e+.009*v)
      patch(b,j%2?'blue':'iron',18,4,(u,v)=>p(u,v))
      line(b,'black',u=>p(u,.98),.006,18)
      line(b,j===count-1?'light':'gold',u=>p(u,.976,.0035),j===count-1?.004:.0024,18)
      line(b,'brass',u=>p(u,.83,.001),.0014,18)
      for(const u of [0,1]){
        line(b,'gold',v=>p(u,v,.001),.003,6)
        stud(b,p(u?.948:.052,.52,.001),.0046)
      }
      for(let i=1;i<columns;i++){
        const u=i/columns
        for(const side of sides){
          const x=u+side*.013
          line(b,'dark',v=>p(x,.16+v*.58,.001),.004,4)
          line(b,(i===1||i===columns-1)?'brass':'black',v=>p(x+.006*side*sin(v*PI),.13+v*.62,.0031+.002*sin(v*PI)),.0027,5)
        }
      }
    }
  }
  function leg(root,side){
    const shin=root.getObjectByName('shin'),foot=shin.getObjectByName('foot')
    loft(root,'cloth',sample(40,t=>[-.436+t*.466,.077+.03*sin(t*2.39),.087+.036*sin(t*2.5),.006]),42,folds(.011,46))
    loft(shin,'dark',[[-.431,.057,.06],[-.27,.068,.073,-.008],[-.148,.080,.086,-.012],[-.047,.073,.081],[.042,.078,.074]])
    for(const [y,w,z] of [[-.31,.073,.078],[-.161,.088,.089],[-.38,.069,.079]]){
      loft(shin,'hide',[[y-.017,w,z,-.008],[y-.014,w+.002,z+.003,-.008],[y+.014,w+.002,z+.003,-.008],[y+.017,w,z,-.008]])
      for(const sign of sides)rim(shin,'brass',y+sign*.013,w+.002,z+.003,.0025,-.008)
    }
    // Raised fluting running down the fitted greave.
    const greave=(u,v,e=0)=>{
      const a=(u-.5)*2.83,t=sin(v*PI*.87)
      const w=.063+.032*t+e+.004*cos(6*a),d=.076+.022*t+e+.005*cos(4*a)
      return [w*sin(a),-.406+.308*v+.029*(v-.35)*cos(2*a),d*cos(a)+.003]
    }
    patch(shin,'blue',36,16,greave)
    for(const u of [0,.21,.5,.79,1])line(shin,u===.5?'light':'brass',v=>greave(u,v,.001),u===.5?.0038:.0025)
    for(const v of [0,.94,1])line(shin,'gold',u=>greave(u,v,.001),.0037)
    for(const u of [.09,.91])for(const v of [.1,.84])stud(shin,greave(u,v,.002))
    // Floating knee cap and a pointed central ridge.
    ball(shin,'black',[0,-.004,.037],[.086,.091,.084],22)
    const knee=(u,v)=>{
      const t=u*tau,r=.082*v*(1-.12*cos(t))
      return [r*sin(t),-.008+v*(.095*cos(t)-.008*cos(t*2)),.14-.058*v*v-.012*abs(sin(t))*v]
    }
    patch(shin,'iron',40,9,knee,true)
    for(const v of [.8,1])line(shin,v===1?'gold':'brass',u=>knee(u,v),v===1?.004:.002,36,true)
    path(shin,'gold',[knee(.5,.83),[0,-.037,.14],[0,.02,.14],knee(0,.8)],t=>.002+.003*sin(t*PI))
    // Boots are stepped from a broad welt to a narrow instep.
    loft(foot,'dark',[[-.097,.001,.001,.054],[-.096,.085,.155,.059],[-.089,.089,.161,.059],[-.069,.089,.161,.059],[-.059,.082,.151,.059]],40)
    rim(foot,'brass',-.07,.088,.161,.0035,.059)
    loft(foot,'hide',[[-.065,.086,.158,.058],[-.042,.085,.156,.057],[-.02,.082,.145,.054],[.008,.076,.11,.023],[.037,.067,.078],[.08,.062,.064]],36)
    const toe=(u,v)=>{
      const a=(u-.5)*2.95
      return [(.092-.009*v*v)*sin(a),-.066+.054*v+.009*v*cos(2*a),.088+(.137-.018*v*v)*cos(a)-v**3*.046]
    }
    patch(foot,'iron',30,10,toe)
    for(const v of [.06,1])line(foot,'gold',u=>toe(u,v),.003)
    for(const u of [.23,.77])line(foot,'brass',v=>toe(u,v),.002)
    for(let i=0;i<3;i++){
      const y=.014+i*.018
      loft(foot,'blue',[[y-.01,.081,.111-i*.011,.025-i*.01],[y+.011,.075,.099-i*.011,.017-i*.01]])
      rim(foot,'brass',y-.009,.081,.111-i*.011,.0025,.025-i*.01)
    }
    // Faulds are bound to each thigh, letting each side rise separately.
    for(const panel of [0,1,2]){
      const a0=[.05,1.17,2.38][panel]
      const fn=(u,v,e)=>{
        const a=a0+(u-.5)*(panel===0?1.06:1.11)
        const w=.132+.062*v+e,d=.181-.012*v+e
        return [side*(w*sin(a)+.008-.019*v),.001-v*(.254+(panel===1?.054:0))+.028*(2*u-1)**4*v,d*cos(a)-.022*v]
      }
      patch(root,'dark',20,6,(u,v)=>fn(u,v,-.004))
      plates(root,fn,4,4)
    }
  }
  function arm(root,s){
    const fore=root.getObjectByName('forearm'),hand=fore.getObjectByName('hand')
    loft(root,'cloth',sample(30,t=>[-.343+.394*t,.066+.025*sin(2.46*t),.067+.027*sin(2.46*t)]),30,folds(.007,32))
    ball(root,'black',[0,0,0],[.102,.099,.11],22)
    // Shaped top shell and an open inside for swinging the arms.
    const cap=(u,v)=>{
      const a=(u-.5)*4.48,r=.144*sin(v*1.39)
      return [s*(.009+r*sin(a+PI/2)),.111-.119*(1-cos(v*1.55))+.018*cos(a)*v,r*cos(a+PI/2)*1.09]
    }
    patch(root,'iron',40,10,cap)
    for(const v of [.84,1])line(root,v===1?'gold':'brass',u=>cap(u,v),v===1?.005:.002,36)
    for(const u of [0,.25,.5,.75,1])line(root,'brass',v=>cap(u,v),.0028,12)
    for(const u of [.19,.31,.69,.81])stud(root,cap(u,.68),.006)
    const plate=(u,v,e)=>{
      const a=(u-.5)*(3.54-.92*v)
      return [s*((.139-.009*v+e)*cos(a)+.009),.022-.238*v+.027*(2*u-1)**4*v,(.147-.031*v+e)*sin(a)]
    }
    patch(root,'dark',24,6,(u,v)=>plate(u,v,-.005))
    plates(root,plate,3,5)
    rim(root,'hide',-.25,.082,.082,.009)
    ball(fore,'blue',[0,0,0],[.071,.078,.078],18)
    for(const [x,r,c] of [[.054,.062,'brass'],[.061,.05,'iron'],[.067,.029,'gold']]){
      ball(fore,c,[s*x,0,0],[.018,r,r],16)
    }
    loft(fore,'dark',[[-.327,.047,.046],[-.215,.054,.053],[-.117,.064,.062],[0,.06,.061]])
    loft(fore,'iron',[[-.292,.053,.054],[-.208,.066,.063],[-.121,.079,.074],[-.087,.081,.072]],24,(p,a)=>[p[0]*(1+.043*cos(a*8)),p[1],p[2]*(1+.043*cos(a*8))])
    for(let i=0;i<8;i++){
      const a=i*PI/4
      path(fore,i%2?'brass':'gold',[[.055*sin(a),-.288,.056*cos(a)],[.07*sin(a),-.198,.066*cos(a)],[.085*sin(a),-.095,.078*cos(a)]],.0028)
    }
    for(const [y,w] of [[-.273,.062],[-.098,.087]]){
      loft(fore,'hide',[[y-.022,w,w*.94],[y,w+.003,w*.98],[y+.022,w,w*.94]])
      for(const a of sides)rim(fore,'gold',y+a*.019,w,w*.95,.004)
      for(let i=0;i<8;i++)stud(fore,[w*sin(i*PI/4),y,w*.96*cos(i*PI/4)],.0048)
    }
    ball(hand,'hide',[0,0,0],[.053,.071,.049],20)
    for(let j=0;j<4;j++){
      const y=.042-.027*j
      path(hand,'hide',[[s*.036,y,-.016],[s*.044,y,.037],[s*.017,y,.056],[-s*.018,y,.049],[-s*.029,y,.025]],.0138,false,13,9)
      ball(hand,'iron',[s*.041,y,.033],[.017,.012,.021],10)
      ball(hand,'brass',[s*.045,y,.04],[.014,.01,.014],8)
    }
    path(hand,'hide',[[-s*.03,.061,-.01],[-s*.053,.04,.03],[-s*.04,.014,.063],[-s*.019,0,.062]],.017)
    ball(hand,'blue',[s*.044,0,-.009],[.016,.062,.04],16)
    path(hand,'gold',[[s*.05,-.045,-.012],[s*.062,0,.004],[s*.051,.046,-.012]],.0027)
  }
  return {leg,arm,stud,plates}
}
