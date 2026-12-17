import * as THREE from 'three';
import {smithy} from './hero/surface.js';
import {outfit} from './hero/armor.js';
import {regalia} from './hero/regalia.js';

// Authored in bone-local space. Panels sharing a joint are batched into one
// surface, plus a second unlit layer for eyes and glowing seams.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Q = () => new THREE.Quaternion();
const up = V(0, 1, 0), down = V(0, -1, 0);
const { sin, cos, PI, max, min, sqrt } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
function ease(a, b, t) {
  const u = clamp((t - a) / (b - a));
  return u * u * (3 - 2 * u);
}
function joint(parent, name, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

function sculpt() {
  const lit = new THREE.MeshPhongMaterial({vertexColors: true, specular: 0x918c82, shininess: 46});
  // Material masks travel with the joints, so worn edges stay on the moving armour.
  lit.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float polish; varying float sheen; varying vec3 localPt;\n'+shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nsheen=polish;localPt=position;')
    shader.fragmentShader='varying float sheen; varying vec3 localPt;\n'+shader.fragmentShader
      .replace('#include <specularmap_fragment>',`
        vec3 grain=fract(floor(localPt*280.)*.1031);
        grain+=dot(grain,grain.yzx+33.33);
        float fleck=fract((grain.x+grain.y)*grain.z)-.5;
        float specularStrength=sheen*(.93+.22*fleck);
        float marbling=sin(localPt.x*37.+sin(localPt.y*36.))*cos(localPt.z*43.+localPt.y*25.);
        float stone=1.-smoothstep(.1,.6,sheen);
        diffuseColor.rgb*=1.+.14*fleck+.115*marbling*stone;
        diffuseColor.rgb*=.86+.23*smoothstep(-.24,.14,localPt.y);`)
      .replace('#include <opaque_fragment>',`
        float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
        outgoingLight+=vec3(.56,.72,.86)*rim*(.06+.49*sheen);
        #include <opaque_fragment>`)
  }
  const light = new THREE.MeshBasicMaterial({vertexColors: true, toneMapped: false});
  const parts = new Map();
  const colors = new Map();
  function batch(g, c) {
    if (!parts.has(g)) parts.set(g, [null, null]);
    const groups = parts.get(g), layer = Number(typeof c === 'string' && c.startsWith('+'));
    const a = groups[layer] ??= {p: [], c: [], smooth: [], polish: []};
    if (!colors.has(c)) colors.set(c, new THREE.Color(layer ? '#' + c.slice(1) : c));
    const col = colors.get(c);
    const polish=[gold,bronze,steel,dark,silver].includes(c)?.86:.075;
    return (v1, v2, v3, tone = 1, normals = null) => {
      if (normals && !layer) a.smooth.push([a.p.length/3,normals]);
      for (const p of [v1,v2,v3]) {
        if(!layer)a.polish.push(polish);
        a.p.push(p.x, p.y, p.z);
        a.c.push(col.r * tone, col.g * tone, col.b * tone);
      }
    };
  }

  // Rings given from bottom to top as [height, width radius, depth radius, x, z].
  function hull(g, c, rows, n = 7, turn = 0, q = null, base = null) {
    if(n>=5&&n<10&&typeof c==='number')n=12
    const tri = batch(g,c);
    const rings = rows.map(([y,w,d=w,x=0,z=0]) =>
      Array.from({length:n}, (_,i) => {
        const ang = i * PI * 2 / n + turn;
        const v = V(x + w * sin(ang), y, z + d * cos(ang));
        if (q) v.applyQuaternion(q);
        if (base) v.add(base);
        return v;
      }));
    // Blend curved surfaces across each seam. Keep flat caps, carved stone,
    // ridges and the narrow decorative bevels sharp.
    const normals = n < 9 ? null : rings.map((ring,j) => ring.map((v,i) => {
      const across = V().subVectors(ring[(i+1)%n],ring[(i+n-1)%n]);
      const along = V().subVectors(rings[min(j+1,rings.length-1)][i],rings[max(j-1,0)][i]);
      return across.cross(along).normalize();
    }));
    rings.forEach((ring,j) => {
      const last = rings[j-1];
      if (last) {
        for (let i=0; i<n; i++) {
          const k = (i+1) % n;
          const tint = normals ? 1 : 1 - ((i*7+j*3)%5) * .026;
          tri(last[i],last[k],ring[i],tint,normals && [normals[j-1][i],normals[j-1][k],normals[j][i]]);
          tri(last[k],ring[k],ring[i],normals ? 1 : tint*1.025,normals && [normals[j-1][k],normals[j][k],normals[j][i]]);
        }
      }
      if (!last || j === rows.length-1) {
        for (let k=1; k<n-1; k++) {
          if (last) tri(ring[0],ring[k],ring[k+1],1.08);
          else tri(ring[0],ring[k+1],ring[k],.75);
        }
      }
    });
  }
  function stone(g,c,x,y,z,w,h,d=w,n=6) {
    hull(g,c,[[y-h,w*.28,d*.28,x,z],[y-h*.13,w,d,x,z],[y+h*.55,w*.83,d*.78,x,z],[y+h,w*.24,d*.27,x,z]],n);
  }
  function rod(g,c,a,b,r,s=r,n=6,flat=1) {
    const start = V(...a), axis = V(...b).sub(start), length = axis.length();
    hull(g,c,[[0,r,r*flat],[length,s,s*flat]],n,PI/n,Q().setFromUnitVectors(up,axis.normalize()),start);
  }
  function chain(g,c,r,points,n=6) {
    for(let i=1;i<points.length;i++) rod(g,c,points[i-1],points[i],r[i-1],r[i],n);
  }
  function finish() {
    for (const [bone, layers] of parts) layers.forEach((a,i) => {
      if (!a) return;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(a.p,3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(a.c,3));
      if (!i) {
        geo.setAttribute('polish',new THREE.Float32BufferAttribute(a.polish,1));
        geo.computeVertexNormals();
        const attr=geo.attributes.normal;
        for(const [start,normals] of a.smooth) {
          normals.forEach((v,j) => attr.setXYZ(start+j,v.x,v.y,v.z));
        }
      }
      const mesh = new THREE.Mesh(geo, i ? light : lit);
      mesh.castShadow = mesh.receiveShadow = !i;
      bone.add(mesh);
    });
    parts.clear();
    colors.clear();
  }
  return {lit,light,batch,hull,stone,rod,chain,finish};
}

const black = 0x151720, leather = 0x4b2e28, steel = 0x3a5069, dark = 0x202b40;
const silver = 0xb4c9d0, bone = 0xe2d5b4, gold = 0xe7af60, bronze = 0x986035;
const red = 0xb61d23, wine = 0x861931, jade = 0x3b8976, moss = 0x738936;
const flame = '+ff782d', sun = '+ffed97', ice = '+91ffff', violet = '+d4a2ff';
const basalt = 0x34454d, granite = 0x5c7170, bark = 0x503326, cedar = 0x986547;
const sides = [-1,1];

function antlers({rod,chain}, head, size, color, glow) {
  const rack = joint(head,'antlers',0,.08,0);
  rack.scale.set(size*(size>1?1.37:1.28),size*.85,size);
  for(const s of sides) {
    const p = (x,y,z) => [s*x,y,z];
    chain(rack,color,[.064,.05,.042,.03,.002],
      [p(.037,0,0),p(.21,.13,0),p(.38,.19,-.065),p(.48,.36,-.12),p(.534,.566,-.14)]);
    chain(rack,color,[.043,.031,.002],[p(.23,.13,0),p(.29,.3,-.059),p(.25,.46,-.123)]);
    rod(rack,color,p(.398,.22,-.078),p(.66,.43,-.2),.032,.001);
    rod(rack,color,p(.48,.36,-.12),p(.39,.5,-.13),.026,.001);
    if(size>1) {
      chain(rack,color,[.032,.022,.002],[p(.31,.165,-.031),p(.359,.315,-.096),p(.336,.484,-.196)]);
      rod(rack,color,p(.505,.358,-.127),p(.613,.536,-.214),.024,.001,5);
      rod(rack,gold,p(.334,.2,-.032),p(.476,.368,-.081),.019,.008,4);
      for(let i=0;i<3;i++) {
        const x = .32+i*.068, y = .18+i*.056;
        chain(rack,i%2 ? 0x7aa432 : 0x387436,[.013,.012,.001],
          [p(x,y,-.091),p(x+.03,y-.14,-.093),p(x+.045,y-.25+.053*i,-.082)],4);
      }
    }
    rod(rack,glow,p(.48,.36,-.12),p(.488,.40,-.104),.037,.03);
    rod(rack,glow,p(.26,.209,-.027),p(.27,.235,-.039),.042,.04);
  }
}

// Joint at the collar lets the cape stream behind the pelvis while running.
function cloak(b, chest, color, edge, w, length) {
  const {hull,rod}=b;
  const cape = joint(chest, 'cape',0,.263,-.176);
  const fragments = [];
  if(color===red)return {cape,fragments};
  for (const s of sides) {
    hull(cape,color,[
      [-length*.81,.022,.008,s*w*.85,-.212],
      [-length*.67,w*.54,.06,s*w*.5,-.206],
      [-length*.45,w*.46,.065,s*w*.45,-.113],
      [-.16,w*.4,.078,s*w*.38,-.01],
      [0,w*.27,.05,s*w*.29,.054]
    ],11);
    for(let i=0;i<2;i++) {
      const x=s*w*(.31+.376*i);
      hull(cape,color,[
        [-length*.661,.009,.007,x*1.21,-.252],
        [-length*.525,w*.126,.037,x*1.066,-.177],
        [-length*.341,w*.098,.034,x*.987,-.127],
        [-.162,w*.074,.037,x*.834,-.068],
        [-.023,.012,.014,x*.588,.017]
      ],9);
    }
    rod(cape,edge,[s*w*.63,-.04,.00],[s*w*.83,-length*.43,-.139],.015,.019,4);
    rod(cape,edge,[s*w*.83,-length*.43,-.139],[s*w*.93,-length*.67,-.237],.019,.011,4);
    const hem = joint(cape,'hem',s*w*.5,-length*.654,-.197);
    fragments.push(hem);
    for(let j=0;j<3;j++) {
      const x = s*w*(j-1)*.32;
      const drop = (.255 + .051*cos(j*5+s) + .063*sin(2*j+s))*length;
      hull(hem,color,[[-drop,w*.008,.002,x+w*.13,-.063],
        [-drop*.412,w*.146,.025,x+.027,-.053],
        [.041,w*.212,.047,x,.016]],5);
    }
    rod(hem,edge,[s*w*.42,.016,-.034],[s*w*.42+.027,-length*.179,-.074],.013,.006,4);
    rod(hem,edge,[s*w*.42+.027,-length*.123,-.064],[s*w*.11,-length*.062,-.083],.009,.011,4);
    rod(cape,edge,[0,-.14,-.086],[s*.115,-.31,-.149],.012,.014,4);
    rod(cape,edge,[s*.115,-.31,-.149],[0,-.54,-.194],.014,.005,4);
    rod(cape,edge,[s*.17,-.20,-.122],[0,-.34,-.161],.005,.013,4);
  }
  hull(cape,color,[[-length*.82,.023,.013,0,-.247],[-length*.53,w*.36,.047,0,-.14],[-.15,w*.38,.066,0,-.008],[0,w*.38,.046,0,.06]],10);
  return {cape,fragments};
}

function treeCrown({stone,rod,chain,hull},head) {
  hull(head,bark,[[-.255,.09,.119],[-.101,.175,.198],[.112,.211,.167],[.229,.173,.177]],7);
  for(const s of sides) {
    rod(head,cedar,[s*.021,.031,.191],[s*.185,.155,.104],.066,.055,5);
    rod(head,ice,[s*.032,.011,.205],[s*.158,.036,.153],.019,.031,5);
    rod(head,cedar,[s*.084,-.071,.166],[s*.109,-.248,.197],.046,.002);
    chain(head,bark,[.1,.063,.036,.002],[[s*.109,.129,0],[s*.211,.317,-.011],
      [s*.364,.394,-.063],[s*.395,.528,-.099]]);
    rod(head,cedar,[s*.219,.318,0],[s*.213,.562,.001],.054,.004,5);
  }
  for(let i=-3;i<=3;i++) {
    const x=.117*i, y=.294+.135*cos(i*.911);
    stone(head,[0x577729,0x88ac2d,0x375831][(i+3)%3],x,y,-.087+.087*sin(i*1.46),.162,.124,.16,5);
  }
  stone(head,ice,0,.158,.172,.03,.056,.018,4);
}

function helmet(b, head, kind) {
  const {hull,stone,rod} = b;
  if(kind==='treant') return treeCrown(b,head);
  if(kind==='warden') {
    head.scale.set(1.06,1.06,1.07)
    head.position.z=.19
    head.position.y=.475
    stone(head,black,0,0,-.035,.2,.217,.185,10);
    hull(head,bone,[[-.235,.046,.04,0,.20],[-.174,.079,.06,0,.193],[-.105,.092,.087,0,.172],
      [-.034,.137,.122,0,.122],[.037,.185,.133,0,.086],[.139,.15,.145,0,.031],[.212,.048,.048]],12);
    hull(head,0x463130,[[-.224,.011,.008,0,.241],[-.177,.045,.021,0,.244],[-.135,.015,.008,0,.252]],6);
    for(const s of sides) {
      rod(head,black,[s*.036,.005,.232],[s*.16,.036,.163],.024,.028,5);
      rod(head,flame,[s*.045,.003,.254],[s*.145,.032,.198],.009,.014);
      rod(head,bronze,[s*.013,.053,.228],[s*.22,.14,.127],.033,.005);
      hull(head,bone,[[-.213,.003,.005,s*.16,.225],[-.135,.022,.026,s*.174,.179],
        [-.062,.046,.053,s*.146,.142],[.021,.031,.058,s*.124,.113]],9);
      rod(head,0x936647,[s*.098,-.031,.197],[s*.051,-.126,.245],.011,.004,5);
      rod(head,gold,[s*.026,.052,.229],[s*.078,.157,.149],.009,.003,5);
      rod(head,bronze,[s*.042,-.016,.241],[s*.121,-.093,.19],.014,.005);
      stone(head,sun,s*.061,.009,.248,.008,.021,.014);
      stone(head,basalt,s*.127,-.071,-.069,.121,.197,.16);
      rod(head,basalt,[s*.146,.026,0],[s*.37,.166,.029],.074,.002,5,.69);
      rod(head,bone,[s*.11,.085,.01],[s*.147,.25,.012],.052,.001);
    }
    antlers(b,head,1.25,0xdac59b,bone);
    stone(head,sun,0,.112,.208,.034,.063,.024,4);
    return;
  }
  if(kind==='golem') {
    for(const side of sides){
      hull(head,basalt,[[-.191,.052,.146,side*.124],[.129,.113,.197,side*.149],[.238,.049,.134,side*.137]],6)
      rod(head,flame,[side*.114,.028,.18],[side*.154,.17,.159],.014,.004)
    }
    stone(head,granite,0,0,0,.2,.21,.205,5);
    rod(head,black,[-.14,0,.172],[.14,0,.172],.053,.053);
    stone(head,flame,0,.006,.225,.038,.047,.026,5);
    return;
  }
  if(kind==='wraith') {
    hull(head,0x523a86,[[-.215,.23,.205],[0,.187,.209],[.178,.14,.158,0,-.07],[.26,.014,.01,0,-.165]]);
    stone(head,0x0a0b18,0,-.045,.135,.136,.15,.135);
    for(const s of sides) rod(head,violet,[s*.036,-.03,.257],[s*.091,0,.222],.009,.021);
    return;
  }
  if(kind==='hero'){
    hull(head,dark,[[-.156,.111,.112],[-.067,.132,.143],[.05,.14,.156],[.119,.108,.125],[.161,.045,.051],[.166,.004,.006]],24);
    hull(head,black,[[-.061,.132,.167],[.022,.138,.162]],20);
    hull(head,steel,[[.012,.146,.177],[.062,.14,.154],[.127,.099,.117],[.162,.039,.045],[.164,.01,.01]],24);
    hull(head,gold,[[.006,.147,.181],[.025,.146,.176]],24);
    hull(head,steel,[[-.161,.076,.103,0,.046],[-.117,.119,.156,0,.028],[-.042,.139,.187,0,.012],[-.029,.135,.18,0,.012]],16);
    b.chain(head,gold,[.012,.022,.015,.007],[[0,.011,.177],[0,.175,.037],[0,.196,-.091],[0,.044,-.158]],6);
    for(const s of sides){
      stone(head,bronze,s*.137,-.012,0,.018,.044,.044,10)
      stone(head,gold,s*.151,-.012,0,.011,.023,.025,10)
      for(let i=1;i<=3;i++){
        const x=s*.026*i,z=.202-i*i*.004
        rod(head,black,[x,-.052,z],[x*.82,-.124,z-.019],.006,.004,6)
      }
      rod(head,gold,[0,-.158,.15],[s*.128,-.09,.076],.007,.009)
    }
    return
  }
  const king = kind==='sovereign';
  const trim = king ? gold : silver;
  const plate = king ? 0x4d4367 : 0x42617e;
  hull(head,black,[[-.151,.089,.091,0,.01],[-.046,.123,.15],[.079,.122,.142],[.143,.06,.094]],9);
  hull(head,plate,[[.018,.137,.17],[.084,.132,.145],[.129,.096,.113],[.165,.023,.029]],12);
  hull(head,trim,[[.014,.14,.177],[.032,.142,.168]],12);
  for(const s of sides) {
    hull(head,plate,[[-.171,.016,.03,s*.097,-.014],[-.083,.048,.109,s*.099,-.027],[.019,.043,.114,s*.101,-.022]],5);
    rod(head,king?violet:flame,[s*.017,-.036,.15],[s*.098,-.019,.109],.008,.013);
    rod(head,trim,[s*.122,.029,-.035],[s*.157,.16,-.115],.031,.002,5);
    rod(head,plate,[s*.087,-.075,.096],[0,-.151,.125],.048,.026);
    rod(head,trim,[s*.111,-.041,.083],[s*.018,-.138,.151],.01,.006,5);
    for(let i=0;i<3;i++) {
      const y=-.064-.02*i,x=.077-.017*i;
      rod(head,steel,[s*.014,y-.028,.151],[s*x,y,.128+i*.009],.009,.008,5);
    }
  }
  rod(head,trim,[0,.069,.155],[0,-.103,.158],.018,.011,4);
  if(king) {
    for(let i=-3;i<=3;i++) {
      const x=sin(i*.86), z=cos(i*.86);
      const h=.395-.052*Math.abs(i);
      hull(head,gold,[[.042,.04,.04,x*.114,z*.127],[.11,.055,.055,x*.146,z*.132],
        [.197,.024,.024,x*.182,z*.168],[h,.001,.001,x*.226,z*.191]],6);
      stone(head,bronze,x*.178,.121,z*.164,.033,.069,.031,4);
      stone(head,violet,x*.195,.121,z*.184,.019,.046,.019,4);
    }
  }
}

function civilian({stone,rod,hull,chain}, head, kind) {
  const smith=kind==='smith';
  const skin = smith ? 0xb87857:0xe4ad83, shadow=smith?0x804534:0xb07256;
  const hair = {elder:0xd3cdbc,smith:0x442827,herbalist:0x8c4029,trader:0x462a20}[kind];
  const brow=kind==='elder'?0x816857:hair;
  // Distinct chin, upper lip, cheekbones, eye sockets and brow planes.
  hull(head,skin,[[-.138,.028,.032,0,.073],[-.128,.047,.054,0,.061],
    [-.102,.082,.09,0,.024],[-.073,.094,.108,0,.014],[-.044,.103,.121,0,.004],
    [-.021,.112,.13],[.003,.108,.122],[.026,.113,.131],[.076,.113,.127],
    [.119,.099,.108],[.153,.06,.073]],20);
  hull(head,skin,[[-.056,.012,.009,0,.129],[-.047,.02,.016,0,.138],
    [-.035,.014,.016,0,.14],[.014,.011,.009,0,.127],[.028,.015,.005,0,.125]],10);
  stone(head,shadow,0,-.083,.116,.025,.006,.005,9);
  for(const s of sides) {
    const pt=(x,y,z)=>[x*s,y,z];
    stone(head,skin,s*.11,-.021,-.002,.023,.041,.024,9);
    stone(head,shadow,s*.12,-.021,.012,.011,.022,.012);
    stone(head,shadow,s*.014,-.048,.142,.006,.004,.006);
    rod(head,0x743835,pt(0,-.076,.124),pt(.033,-.077,.115),.003,.001);
    chain(head,0xe3c9ab,[.003,.009,.003],[pt(.023,.001,.12),pt(.044,.002,.111),pt(.068,.005,.096)],8);
    stone(head,0x39211b,s*.043,.002,.117,.009,.008,.006,9);
    stone(head,bone,s*.04,.005,.123,.002,.002,.002,4);
    chain(head,0x593029,[.002,.004,.002],[pt(.021,.001,.122),pt(.042,.009,.118),pt(.073,.005,.095)],5);
    chain(head,shadow,[.001,.002,.001],[pt(.023,-.003,.121),pt(.044,-.007,.115),pt(.068,.002,.096)],5);
    chain(head,brow,[.006,.007,.002],[pt(.019,.017,.13),pt(.054,.029,.118),pt(.086,.022,.086)]);
  }
  hull(head,hair,[[-.098,.081,.059,0,-.079],[-.029,.11,.102,0,-.061],
    [.055,.123,.128,0,-.04],[.099,.123,.147,0,-.013],[.158,.097,.112,0,-.009],[.18,.047,.049]],14);
  for(const s of sides) {
    hull(head,hair,[[-.049,.005,.005,s*.106,.044],[.005,.014,.037,s*.11,.044],
      [.062,.027,.084,s*.101,.044],[.12,.026,.086,s*.087,.012]],9);
  }
  if(kind==='trader' || kind==='herbalist') {
    hull(head,kind==='trader'?0x9b402d:0xd89c44,[[.076,.27,.256],[.101,.205,.20],[.122,.152,.149],[.202,.119,.123],[.236,.079,.081]],16);
    hull(head,kind==='trader'?bronze:jade,[[.102,.196,.191],[.121,.162,.158],[.151,.15,.145]],16);
    hull(head,kind==='trader'?gold:bone,[[.075,.267,.258],[.082,.265,.254]],16);
    stone(head,gold,-.094,.132,.132,.028,.029,.02,6);
    rod(head,kind==='trader'?wine:jade,[-.096,.131,.131],[-.223,.243,.008],.022,.001,5);
    if(kind==='herbalist') stone(head,hair,.02,-.155,-.122,.11,.221,.104);
  } else {
    const beard = kind==='elder' ? .288:.157;
    hull(head,hair,[[-beard,.019,.024,0,smith?.114:.191],[-.135,.069,.072,0,.063],
      [-.105,.086,.085,0,.049],[-.089,.094,.089,0,.038]],12);
    for(const s of sides) {
      hull(head,hair,[[-.128,.023,.028,s*.056,.091],[-.092,.037,.053,s*.063,.059],
        [-.054,.021,.039,s*.091,.022],[-.018,.012,.012,s*.111,.026]],9);
      rod(head,hair,[s*.006,-.062,.125],[s*.068,-.094,.112],.012,.017,9);
      if(!smith) {
        hull(head,hair,[[-.251,.004,.008,s*.032,.169],[-.141,.042,.046,s*.035,.106],
          [-.106,.043,.033,s*.036,.11],[-.089,.021,.024,s*.031,.105]],9);
        rod(head,hair,[s*.062,-.093,.118],[s*.081,-.155,.138],.019,.003,9);
      }
    }
    if(kind==='elder') {
      stone(head,hair,0,.197,-.048,.073,.07,.069,12);
      hull(head,bronze,[[.175,.072,.067,0,-.048],[.188,.075,.068,0,-.048]],12);
    }
  }
}

function sword({hull,stone,rod}, hand, kind) {
  const king = kind === 'sovereign', pole = kind === 'sentinel';
  const edge = king ? 0xc7acfa : silver, core = king ? violet : pole ? sun : 0xe6f2fa;
  const length = pole ? 1.45 : king ? 1.52 : 1.36, guard = pole ? 1 : .153;
  const w = king ? .16 : pole ? .11 : .075;
  rod(hand,leather,[0,pole?-.74:-.211,0],[0,guard,0],.032,.034);
  stone(hand,bronze,0,pole?-.743:-.204,0,.056,.08,.056);
  stone(hand,gold,0,guard,0,.073,.085,.073,5);
  for (const s of sides) {
    rod(hand,gold,[0,guard,0],[s*.185,guard+.05,0],.041,.022,5);
    rod(hand,bronze,[s*.15,guard+.043,0],[s*.211,guard-.041,0],.035,.003,4);
    stone(hand,core,0,guard,s*.066,.024,.04,.016,4);
    rod(hand,gold,[s*.071,guard+.024,0],[s*w*.6,guard+.235,0],.028,.003,4);
  }
  hull(hand,edge,[[guard,w*.83,.017],[guard+.122,w,.033],[length-.24,w*.65,.025],[length,.002,.002]],4);
  for (const s of sides) {
    rod(hand,core,[s*w*.89,guard+.113,0],[s*w*.607,length-.24,0],.013,.01,4);
    rod(hand,core,[s*w*.607,length-.24,0],[0,length,0],.01,.001,4);
  }
  rod(hand,king?0x482258:steel,[0,guard+.06,0],[0,length-.154,0],.048,.024,4);
  joint(hand,'tip',0,length,0);
  joint(hand,'guard',0,guard+.045,0);
}

// Each tier is fitted to the existing joints once. Equipping or unequipping
// toggles only the added pieces, preserving the base silhouette and animation.
function heroGear({hull,stone,rod,chain},arms,chest,cape) {
  const levels = [];
  for (const tier of [1,2]) {
    const ornate=tier===2, glow=ornate?ice:sun;
    const accent=ornate?0x136874:0x8e4d1d;
    function layer(parent,kind) {
      const g=joint(parent,kind+' +'+tier);
      g.visible=false;
      g.matrixAutoUpdate=false;
      levels.push({g,tier,kind});
      return g;
    }
    const blade=layer(arms[0].hand,'blade');
    const w=ornate ? .123 : .09;
    hull(blade,ornate?'+39dfdc':'+ffb529',[
      [.182,.051,.039],[.304,w,.055],[1.078,w*.637,.041],[1.36,.002,.002]
    ],4);
    rod(blade,glow,[0,.231,0],[0,1.233,0],.081,.019,4);
    const breast=layer(chest,'armor'), crest=layer(cape,'armor');
    for(const s of sides) {
      chain(blade,gold,[.039,.041,.004],[[s*.08,.157,0],[s*.232,.222,0],[s*.299,.323,0]],5);
      rod(blade,glow,[s*.222,.206,0],[s*.286,.301,0],.026,.009,4);
      stone(blade,glow,0,.172,s*.078,.044,.065,.024,4);
      if(ornate) {
        rod(blade,accent,[s*.023,.183,0],[s*.146,.491,0],.059,.002,4);
        rod(blade,gold,[s*.101,.289,0],[s*.147,.505,0],.021,.002,4);
        stone(blade,ice,s*.126,.521,0,.022,.045,.022,4);
      }
      chain(breast,glow,[.014,.022,.008],[[0,-.103,.245],[s*.156,.078,.209],[s*.229,.193,.139]],4);
      chain(crest,glow,[.023,.016,.004],[[0,-.393,-.172],[s*.166,-.303,-.157],[s*.223,-.182,-.119]],4);
      if(ornate) {
        chain(crest,sun,[.022,.017,.002],[[0,-.576,-.214],[s*.171,-.421,-.176],[s*.284,-.31,-.153]],4);
        chain(breast,sun,[.019,.016,.004],[[0,-.162,.207],[s*.198,.021,.175],[s*.223,.102,.154]],4);
      }
    }
    stone(breast,glow,0,.051,.291,.064,.102,.024,4);
    stone(crest,glow,0,-.304,-.159,.058,.094,.022,4);
    for(const {arm,side:s} of arms) {
      const shell=layer(arm,'armor');
      hull(shell,gold,[[-.056,.175,.18],[.024,.158,.161],[.096,.113,.112,s*.032],[.143,.042,.038,s*.064]],7);
      hull(shell,accent,[[-.087,.176,.184],[-.056,.179,.184]],7);
      hull(shell,glow,[[-.063,.182,.189],[-.045,.179,.184]],7);
      if(ornate) {
        for(let j=-1;j<=1;j++) {
          const z=j*.091;
          rod(shell,accent,[s*.057,.063,z],[s*.238,.259-.061*j*j,z*1.63],.072,.003,5);
          rod(shell,gold,[s*.083,.127,z],[s*.231,.264-.061*j*j,z*1.63],.037,.002,4);
        }
        stone(shell,glow,s*.146,.045,0,.061,.082,.072,4);
      }
    }
  }
  let oldSword=0,oldArmor=0;
  return (swordLevel=0,armorLevel=0) => {
    const sword=clamp(Math.floor(swordLevel),0,2), armor=clamp(Math.floor(armorLevel),0,2);
    if(sword===oldSword && armor===oldArmor) return;
    for(const {g,tier,kind} of levels) g.visible=tier===(kind==='blade'?sword:armor);
    oldSword=sword;
    oldArmor=armor;
  };
}

function accessory(b, hand, kind, side) {
  const {hull,stone,rod}=b;
  if(side===1) {
    if(kind==='sentinel') {
      rod(hand,dark,[.061,0,0],[.145,0,0],.344,.343,8);
      rod(hand,bronze,[.132,0,0],[.163,0,0],.352,.347,8);
      rod(hand,steel,[.163,0,0],[.206,0,0],.311,.104,8);
      stone(hand,flame,.206,0,0,.066,.066,.066,5);
    }
    return;
  }
  if(['hero','sentinel','sovereign'].includes(kind)) sword(b,hand,kind);
  if(kind==='elder'){
    rod(hand,cedar,[0,-.92,0],[0,.943,0],.033,.051);
    stone(hand,gold,0,.888,0,.089,.09,.088);
    stone(hand,ice,0,.99,0,.071,.137,.084);
  }
  if(kind==='smith'){
    rod(hand,cedar,[0,-.17,0],[0,.4,0],.041,.037);
    rod(hand,dark,[-.162,.33,0],[.162,.33,0],.111,.112,4);
    rod(hand,steel,[.137,.33,0],[.177,.33,0],.124,.124,4);
  }
  if(kind==='herbalist') {
    hull(hand,0x69f3b7,[[-.23,.068,.068],[-.132,.108,.108],[-.05,.045,.045]],7);
    stone(hand,ice,0,-.148,.077,.049,.028,.034,5);
  }
}

const people = {
  hero:       [1,    2,    dark,     gold,     red],
  elder:      [.955, 1.93, 0x574378, gold,     0x453267],
  smith:      [1.04, 2.04, leather,  bronze,   0x7d4940],
  herbalist:  [.931, 1.88, jade,     bone,     0x347866],
  trader:     [.97,  1.99, 0x95412a, gold,     0xae5028],
  treant:     [1.03, 2.45, bark,     cedar,    moss],
  wraith:     [1.02, 2.15, 0x4a3b79, 0x9276c6, 0x48346a],
  golem:      [1.19, 2.46, basalt,   granite,  0x655f58],
  sentinel:   [1.08, 2.24, dark,     silver,   0x135062],
  warden:     [1.83, 4.72, 0x867969, 0x604d39, 0x455637],
  sovereign:  [1.8,  4.04, 0x302e4e, gold,     0x6e234a]
};

function bodyArmor(b, chest, hips, kind, width, plate, trim, cloth, massive, npc) {
  const {hull,stone,rod} = b;
  const mossy = kind==='warden' || kind==='treant';
  const hero = kind==='hero', king = kind==='sovereign', ghost = kind==='wraith';
  // The pelvic plates overlap the torso at full extension.
  if(kind==='warden'){
    for(const side of sides){
      for(let j=0;j<3;j++){
        const y=.065-.123*j,x=side*(.245-.037*j)
        hull(chest,j?0x807362:0xb0a08a,[[y-.148,.088,.189,x],[y-.055,.179,.245,x],[y+.068,.206,.219,x],[y+.113,.129,.171,x]],7)
      }
      stone(chest,0x9a8b76,side*.26,.132,-.174,.223,.209,.17,7)
    }
  }
  const waist = width*(massive?.73:.668);
  hull(hips,hero?dark:plate,[[-.127,waist,.136],[-.048,waist*1.12,.165],[.139,waist*.96,.151],[.27,waist,.162]],12);
  hull(hips,npc ? trim : leather,[[.047,waist*1.12,.175],[.134,waist*1.066,.169]],12);
  stone(hips,trim,0,.088,.173,.063,.054,.025,8);
  stone(hips,hero?wine:plate,0,.088,.189,.037,.033,.015,4);
  if(hero || king || kind==='sentinel') {
    // The lower overlapping lames slide under the breastplate as the spine bends.
    for(let i=0;i<3;i++){
      const y=.133+i*.061, w=waist*(1.04+.062*i), d=.164+.016*i;
      hull(hips,plate,[[y,w,d],[y+.027,w*1.019,d*1.047],[y+.084,w*.953,d*.952]],12);
      hull(hips,i?dark:bronze,[[y,w*1.01,d*1.01],[y+.014,w*1.02,d*1.04]],12);
    }
    hull(hips,hero?wine:cloth,[[-.334,.017,.012,0,.199],[-.242,.094,.017,0,.185],[.051,.089,.013,0,.163]],10);
    for(const s of sides) {
      rod(hips,trim,[s*.086,-.218,.193],[0,-.304,.214],.007,.006,4);
      rod(hips,bronze,[s*.089,.047,.158],[s*.087,.132,.155],.011,.012,5);
    }
  }
  for(const s of sides){
    hull(hips,npc ? cloth : plate,[[-.312,.026,.022,s*waist*1.13,.096],[-.21,.091,.136,s*waist*1.046],[.046,.071,.127,s*waist*.92]],6);
    rod(hips,trim,[s*waist*1.12,-.281,.099],[s*waist*1.44,-.156,0],.014,.012);
    if(hero || npc) {
      const x=s*waist*.938;
      stone(hips,leather,x,.028,.116,.062,.076,.059,9);
      hull(hips,0x764332,[[.018,.05,.045,x,.137],[.057,.064,.052,x,.131],[.083,.049,.041,x,.121]],9);
      stone(hips,trim,x,.029,.18,.012,.011,.007);
    }
  }
  if(npc || ghost || king) {
    hull(hips,cloth,[[-.701,.325,.237,0,-.078],[-.179,.248,.202],[.048,.193,.175]],9);
    hull(hips,trim,[[-.685,.329,.237,0,-.079],[-.641,.321,.237,0,-.074]],9);
    if(kind==='smith') hull(hips,0x873f25,[[-.417,.17,.03,0,.184],[.127,.144,.03,0,.161]]);
    if(kind==='trader') {
      hull(chest,0x74432b,[[-.273,.262,.124,0,-.267],[.198,.279,.149,0,-.278],
        [.348,.224,.141,0,-.267]],8);
      rod(chest,0xe2c68a,[-.337,.319,-.313],[.337,.319,-.313],.098,.098,7);
      for(const s of sides) {
        rod(chest,leather,[s*.21,.212,-.33],[s*.21,.409,-.275],.046,.034,5);
        rod(chest,leather,[s*.214,.2,.106],[s*.214,.26,-.221],.031,.042);
        stone(chest,gold,s*.214,.216,.105,.029,.041,.034,4);
      }
    }
    if(kind==='herbalist') {
      stone(hips,0x985226,.235,-.086,.12,.112,.124,.152);
      for(let j=0;j<5;j++) {
        const t=j*.971;
        rod(hips,j%2 ? moss : 0xa6cd4c,[.252,.002,.119],[.276+.086*cos(t),.167+.032*j,.127+.103*sin(t)],.035,.002,4);
      }
    }
  }

  if(npc || hero) hull(chest,hero?black:kind==='smith'?0xa56847:0xc58a63,[[.219,.107,.094],[.414,.076,.081,0,.009]],12);
  hull(chest,plate,[[-.203,width*.64,.141],[-.074,width*.803,.165],[.026,width*.976,.201],
    [.117,width*1.097,.214],[.187,width*1.058,.191],[.245,width*.86,.148],[.29,.097,.09]],14);
  hull(chest,hero ? wine : cloth,[[.219,width*.836,.166],[.254,width*.74,.182],[.309,.135,.122]],12);
  if(hero) {
    hull(chest,red,[[.171,.21,.129,0,-.128],[.218,.246,.129,0,-.14],[.269,.207,.113,0,-.12],[.301,.152,.104,0,-.089]],18)
    hull(chest,0xc32321,[[.232,.166,.179],[.259,.193,.181],[.294,.162,.157],[.326,.127,.14]],12);
    hull(chest,red,[[.259,.179,.18],[.268,.195,.184],[.293,.179,.157]],12);
    for(const s of sides) stone(chest,bronze,s*.181,.199,.144,.042,.043,.028,10);
  }
  for(const s of sides) {
    b.chain(chest,trim,[.013,.012,.009],[[s*width*.83,.174,.116],[s*width*.49,.056,.196],[0,-.075,.191]]);
    if(npc) {
      b.chain(chest,trim,[.009,.012,.008],[[s*width*.579,.242,.135],[s*width*.387,.168,.191],[0,.085,.222]]);
      stone(chest,trim,s*width*.744,.169,.146,.029,.03,.018,8);
    }
    if(!npc) {
      if(!massive) {
        hull(chest,plate,[[.007,.031,.013,s*width*.311,.208],[.113,width*.401,.054,s*width*.49,.164],
          [.18,width*.385,.047,s*width*.497,.148],[.219,width*.34,.021,s*width*.449,.121]],11);
        for(const offset of [.0,.036]) {
          rod(chest,offset?bronze:trim,[s*width*.819,.17-offset,.137],[s*.043,.111-offset,.237],.011,.005,4);
        }
      }
      rod(chest,trim,[s*width*.724,.032,.161],[0,-.149,.19],.016,.009);
      stone(chest,trim,s*width*.69,.202,.147,.04,.049,.044);
    }
    if(massive) {
      hull(chest,kind==='treant'?cedar:kind==='warden'?0xb3a38b:granite,[[-.093,.023,.037,s*width*.366,.216],[.14,width*.474,.123,s*width*.578,.144],[.236,width*.43,.096,s*width*.524,.128]],6);
      rod(chest,trim,[s*width*.335,-.083,.25],[s*width*.945,.15,.217],.011,.018,4);
    }
    if(mossy) {
      for(let j=0;j<4;j++) {
        stone(chest,j%2 ? moss : 0x376744,s*(width*.49+j*.04),.255+j*.013,-.108+j*.048,.125,.105,.126,5);
      }
    }
  }
  if(!npc) {
    const size = kind==='warden' ? .126 : massive || king ? .107 : .054;
    const z = kind==='warden' ? .308 : massive ? .272 : .235;
    if(kind==='warden'){
      for(const side of sides){
        rod(chest,gold,[0,.252,.318],[side*.171,.057,.326],.023,.022,4)
        rod(chest,bronze,[0,-.147,.304],[side*.171,.057,.326],.025,.023,4)
      }
    }
    stone(chest,trim,0,.056,z-.046,size*1.4,size*2.08,size*.776,4);
    stone(chest,black,0,.056,z-.022,size*1.16,size*1.928,size*.79,4);
    stone(chest,king || ghost ? violet : kind==='treant' ? ice : flame,0,.056,z+.006,size*.86,size*1.61,size*.678,4);
    stone(chest,king || ghost ? ice : sun,0,.056,z+size*.491,size*.39,size*.965,size*.39,4);
  } else {
    stone(chest,trim,0,.081,.219,.043,.059,.021,6);
    stone(chest,kind==='herbalist'?jade:cloth,0,.081,.235,.022,.033,.012,6);
  }
  if(massive) {
    for(let j=0;j<4;j++) stone(chest,plate,0,.28-j*.123,-.181,.117,.152,.138,5);
  }
}

function buildLeg(b, hips, side, plate, trim, massive, npc) {
  const root = joint(hips,'thigh',side*(massive ? .206:.118));
  const shin = joint(root,'shin',0,-.44,0), foot = joint(shin,'foot',0,-.436,0);
  if(!b)return {root,shin,foot,side};
  const {hull,stone,rod}=b;
  if(massive){
    hull(shin,trim,[[-.317,.204,.215],[-.282,.211,.217]],7)
    for(const s of sides)rod(shin,trim,[0,-.21,.214],[s*.137,-.092,.185],.018,.012,5)
    hull(root,plate,[[-.449,.18,.171],[-.21,.212,.214],[.032,.181,.173]],7)
    hull(shin,plate,[[-.42,.157,.175],[-.32,.194,.201],[-.115,.224,.216],[.038,.172,.16]],7)
    for(const [part,y,z,r] of [[shin,-.021,.235,.132],[root,-.196,.193,.115]]){
      hull(part,trim,[[y-r,.021,.023,0,z],[y,.167,.064,0,z],[y+r,.062,.018,0,z]],6)
      hull(part,0xb3a387,[[y-r,.017,.022,0,z+.02],[y,.151,.071,0,z+.014],[y+r,.041,.023,0,z+.01]],6)
      for(const s of sides)rod(part,0x564938,[0,y-.055,z+.083],[s*.072,y+.019,z+.078],.012,.009,4)
    }
    for(let j=0;j<3;j++){
      const y=-.11-.092*j
      hull(shin,plate,[[y-.06,.194,.2],[y-.051,.222,.227],[y+.012,.232,.242],[y+.048,.195,.196]],14)
      hull(shin,trim,[[y-.061,.197,.202],[y-.049,.222,.23]],14)
    }
    stone(shin,plate,0,0,.141,.193,.157,.131,6)
    for(let i=-1;i<=1;i++)hull(foot,plate,[[-.092,.086,.185,i*.14,.099],[-.025,.088,.192,i*.14,.1],[.098,.069,.131,i*.113,.045]],6)
  }
  const w = massive ? .17 : .101;
  const n=massive?9:11;
  hull(root,npc?leather:dark,[[-.45,w*.73,w*.74],[-.327,w*.821,w*.902],[-.175,w,w*1.104],[.017,w*1.044,w*1.105]],n);
  hull(shin,npc?leather:plate,[[-.448,w*.665,w*.748],[-.354,w*.672,w*.76],[-.234,w*.866,w*.987,0,-.012],
    [-.147,w*.984,w*1.074,0,-.009],[-.066,w*.846,w*.886],[.018,w*.76,w*.812]],n);
  stone(shin,npc?leather:plate,0,-.009,.051,w*.93,w*1.026,w*.769,n);
  hull(foot,black,[[-.097,w*.899,w*.923+.077,0,.057],[-.069,w*.936,w*.957+.081,0,.057]],n);
  hull(foot,npc?leather:dark,[[-.075,w*.942,w*.95+.081,0,.057],[-.027,w*.919,w*.936+.079,0,.051],[.014,w*.783,w*.997,0,.022],[.057,w*.692,w*.782]],n);
  if(!npc) {
    hull(shin,trim,[[-.137,w,w*1.071],[-.119,w*1.009,w*1.038]],n);
    hull(shin,trim,[[-.388,w*.716,w*.786],[-.371,w*.738,w*.821]],n);
    rod(shin,trim,[0,-.127,w*1.034],[0,-.351,w*.779],.011,.004,4);
    for(const s of sides) b.chain(shin,trim,[.006,.008,.009],[[0,-.064,.054+w*.701],[s*w*.411,-.029,.055+w*.708],[s*w*.796,.009,.048+w*.422]],5);
    stone(foot,plate,0,-.042,.126,w*.922,.049,w*1.061,n);
    hull(root,leather,[[-.296,w*.925,w],[-.262,w*.961,w*1.043]],n);
  }
  return {root,shin,foot,side};
}

function buildArm(b, chest, side, kind, width, plate, trim, cloth, massive, npc) {
  const {hull,stone,rod} = b;
  const arm = joint(chest,'upper arm',side*width,.177);
  const a = massive ? .413 : .333, bLen = massive ? .426 : .327;
  const forearm = joint(arm,'forearm',0,-a,0);
  const hand = joint(forearm,'hand',0,-bLen,0);
  if(kind==='hero'){
    if(side<0){
      joint(hand,'tip',0,1.36,0)
      joint(hand,'guard',0,.198,0)
    }
    return {arm,forearm,hand,a,bLen,side}
  }
  const wood = kind==='treant', warden = kind==='warden', ghost=kind==='wraith';
  const w = massive ? .179 : .079, n=massive?9:11;
  hull(arm,npc?cloth:dark,[[-a-.021,w*.708,w*.776],[-a*.772,w*.859,w*.957],[-a*.483,w*1.11,w*1.161],[.028,w*1.224,w*1.193]],n);
  hull(forearm,npc?cloth:plate,[[-bLen*.857,w*.729,w*.656],[-bLen*.542,w*.949,w*.986],
    [-bLen*.369,w*1.097,w*1.021],[-.066,w,w],[.024,w*.81,w*.741]],n);
  hull(forearm,trim,[[-bLen*.847,w*.799,w*.757],[-bLen*.787,w*.895,w*.841]],n);
  hull(forearm,npc?0xb97851:leather,[[-bLen,w*.644,w*.689],[-bLen*.828,w*.702,w*.726]],n);
  if(npc) {
    stone(arm,cloth,0,-.023,0,w*1.369,w*1.377,w*1.411,11);
    stone(forearm,cloth,0,-.019,0,w*.894,w*.992,w*.895,10);
    hull(arm,trim,[[-.137,w*1.163,w*1.184],[-.122,w*1.184,w*1.241]],11);
    hull(arm,plate,[[-.122,w*1.184,w*1.241],[-.08,w*1.283,w*1.306],[-.046,w*1.388,w*1.435]],11);
  } else {
    for(let i=0;i<2;i++){
      const r = w*(1.509+i*.346), y=-.152+i*.101;
      hull(arm,trim,[[y-.017,r*.995,r],[y,r*1.022,r*1.024],[y+.008,r,r]],n);
      hull(arm,wood ? cedar : warden ? 0xa69984 : massive ? granite : plate,[[y,r,r],[y+.064,r*.91,r*.96],[y+.118,r*.648,r*.776,side*.02],[y+.153,r*.163,r*.214,side*.032]],n);
      if(!massive && !ghost) {
        hull(arm,dark,[[y+.008,r*1.008,r*1.014],[y+.019,r*.999,r*1.006]],n);
        for(const s of sides) stone(arm,trim,side*r*.703,y+.039,s*r*.613,.011,.011,.011);
      }
    }
    rod(forearm,trim,[side*w*.896,-bLen*.69,0],[side*w*1.061,-bLen*.24,0],.012,.022,5);
    rod(arm,trim,[side*w*1.683,.016,0],[side*w*.759,.096,-.039],.014,.009,4);
    if(!massive) {
      hull(forearm,dark,[[-.101,w*1.129,w*1.119],[-.072,w*1.092,w*1.089]],n);
      hull(forearm,trim,[[-.106,w*1.136,w*1.132],[-.094,w*1.134,w*1.12]],n);
    }
    if(warden){
      for(let j=0;j<9;j++){
        const a=j*2.4,x=.32*sin(a),z=.32*cos(a)
        const p=(k)=>[x*(1+.09*sin(k)),.112-k*.078,z*(1+.08*cos(k))]
        for(let k=0;k<3+j%4;k++){
          rod(arm,0x495e28,p(k),p(k+1),.012,.009,5)
          const [u,y,v]=p(k)
          stone(arm,k%2?0x8d9c35:0x59762d,u+.033*cos(a)*(k%2?1:-1),y-.043,v,.042,.069,.036,9)
        }
      }
      for(let j=0;j<3;j++){
        const y=-.32+j*.118
        hull(forearm,0x584633,[[y-.067,.245,.239],[y-.033,.257,.251]],8)
        hull(forearm,j===2?0xae9a7d:0x93816b,[[y-.052,.254,.245],[y-.027,.274,.266],[y+.04,.264,.258],[y+.063,.221,.208]],8)
      }
      for(const s of sides){
        rod(forearm,bronze,[0,-.321,.271],[s*.113,-.194,.247],.016,.014,5)
        rod(forearm,gold,[s*.113,-.194,.247],[0,-.07,.268],.014,.011,5)
      }
      hull(arm,plate,[[-.29,.224,.221],[-.159,.261,.264],[-.053,.245,.247]],7)
      hull(forearm,plate,[[-.431,.174,.198],[-.354,.249,.226],[-.149,.258,.234],[-.048,.195,.212]],7)
      for(let i=0;i<8;i++){
        const x=.248*sin(i*PI/4),z=.257*cos(i*PI/4)
        stone(arm,i%2?0x789039:0x647e35,x,.092,z,.129,.081,.123,7)
        if(i%3===0)for(let j=0;j<5;j++){
          const a=j*2*PI/5
          stone(arm,bone,x+.038*sin(a),.168,z+.038*cos(a),.026,.026,.026,5)
        }
      }
    }
    if(warden || wood) {
      for(let j=0;j<8;j++) {
        const t = j*PI*.25;
        const x = .211*sin(t), z=.206*cos(t);
        stone(arm,[0x518537,0x1c603f,0x84a636][j%3],x,.057+.05*cos(2*t),z,.111,.097,.129,9);
        hull(arm,j%2?0x77983b:0x388751,[[.042,.007,.011,x*.887,z*.887],[.131,.063,.046,x,z],
          [.198,.038,.026,x*1.212,z*1.24],[.242,.002,.003,x*1.446,z*1.433]],5,t);
        if(j%2) rod(arm,0x336543,[x,.041,z],[x*1.51,-.21-.06*sin(t*4),z*1.683],.066,.006,5);
      }
      if(wood)for(let j=0;j<4;j++) rod(arm,bark,[side*.107,.041,0],[side*(.245-j*.046),.34-.042*j,j*.076-.165],.076,.001);
    }
    if(warden || kind==='golem') {
      stone(forearm,granite,0,-.17,.126,.144,.173,.095,7);
      for(const s of sides) {
        rod(forearm,basalt,[0,-.276,.201],[s*.144,-.134,.161],.032,.024,5);
        rod(forearm,gold,[0,-.242,.214],[s*.076,-.156,.203],.007,.011,5);
      }
    }
    if(kind==='sovereign'||ghost||kind==='sentinel'){
      const king=kind==='sovereign',scale=king?1.6:1
      for(let j=0;j<3;j++){
        const x=side*(.149+j*.041)*scale,y=(.225-j*.073)*scale
        const z=(j-1)*.101
        const color=ghost?0x795bae:king?0x554366:steel
        hull(arm,color,[[-.14,.054,.081,x*.51,z],[.007,.091,.083,x*.67,z],[y,.004,.006,x,z-.074]],6)
        rod(arm,ghost?violet:trim,[x*.67,.012,z+.071],[x,y,z-.074],.012,.002,5)
        if(ghost)rod(arm,0x735395,[x*.65,-.01,z],[x*1.54,-.46-j*.087,z-.18],.073,.002,6)
      }
    }
    if(kind==='sovereign' || ghost) {
      rod(arm,trim,[side*.084,-.043,0],[side*.229,.202,-.055],.079,.001,5);
      stone(arm,violet,side*.154,-.019,.048,.03,.056,.051,4);
    }
  }
  const glove = massive ? plate : npc?(kind==='smith'?0xb87857:0xe4ad83):leather;
  const size = massive ? .165 : .068;
  stone(hand,glove,0,0,0,size*.949,size*1.119,size,n);
  if(warden){
    stone(hand,plate,0,-.028,0,.239,.188,.175,7)
    for(let i=0;i<4;i++){
      const x=(i-1.5)*.115
      hull(hand,0xa9967c,[[-.232,.044,.051,x,.054],[-.192,.062,.094,x,.052],[-.052,.068,.098,x,.089],[.014,.05,.062,x,.086]],6)
    }
    rod(hand,plate,[-side*.205,.026,.061],[-side*.125,-.124,.175],.097,.082,7)
  }else if(massive || ghost) {
    for(let j=-1;j<=1;j++) {
      const x=j*size*.611;
      rod(hand,glove,[x,0,size*.376],[x,-.141,.13],size*.416,size*.321,5);
      rod(hand,wood?cedar:ghost?violet:bone,[x,-.141,.13],[x,-.199,.25],size*.321,.001,4);
    }
  } else {
    for(let j=0;j<4;j++){
      const y=.042-j*.027;
      rod(hand,glove,[side*.04,y,.035],[-side*.027,y-.009,.057],.019,.016,9);
      if(!npc) stone(hand,plate,side*.042,y,.036,.022,.017,.02,7);
    }
    rod(hand,glove,[-side*.048,.039,.006],[-side*.039,-.023,.059],.027,.018,9);
    if(!npc) stone(hand,plate,side*.054,.001,-.007,.021,.062,.051,9);
  }
  accessory(b,hand,kind,side);
  return {arm,forearm,hand,a,bLen,side};
}

// The elbow bends towards a pole outside the rib cage. Only the wrist
// orientation is controlled independently, so the blade follows the hand.
const target = V(), elbow = V(), lower = V(), axis = V(), inverse = Q(), wrist = Q();
function reach({arm,forearm,hand,side,a,bLen}, x,y,z, yaw,pitch,roll) {
  target.set(x,y,z);
  const d = clamp(target.length(),.115,a+bLen-.001);
  axis.copy(target).normalize();
  target.copy(axis).multiplyScalar(d);
  const projection = (d*d+a*a-bLen*bLen) / (2*d);
  elbow.set(side*.77,-.71,-.92);
  elbow.addScaledVector(axis,-elbow.dot(axis)).normalize().multiplyScalar(sqrt(max(0,a*a-projection*projection)));
  elbow.addScaledVector(axis,projection);
  lower.copy(target).sub(elbow);
  arm.quaternion.setFromUnitVectors(down, elbow.normalize());
  inverse.copy(arm.quaternion).invert();
  forearm.quaternion.setFromUnitVectors(down,lower.normalize()).premultiply(inverse);
  inverse.multiplyQuaternions(arm.quaternion,forearm.quaternion).invert();
  wrist.setFromEuler(orientation.set(pitch,yaw,roll,'YXZ'));
  hand.quaternion.multiplyQuaternions(inverse,wrist);
}
const orientation = new THREE.Euler();

function movement(p, hero=false, phase=0) {
  const {state,progress:t,time,combo=1} = p;
  const walk = state==='walk', run=state==='run';
  const moving=walk||run, attack=state==='attack', thrust=state==='thrust'||state==='line'||(hero && attack && combo===3);
  const heavy=state==='heavy'||state==='area'||(hero && attack && combo===5);
  const striking=attack||thrust||heavy;
  const targetTime = hero ? .45 : .75;
  const wind = striking ? ease(0,targetTime*.646,t) * (1-ease(targetTime-.19,targetTime+.026,t)) : 0;
  // Enemy melee reaches the target at .75. Briefly hold contact through
  // the late parry window before following through.
  const melee=!hero && (attack || state==='thrust');
  const strike = striking ? ease(targetTime-.158,targetTime+(melee?0:.014),t)*(1-ease(targetTime+(melee?.079:.049),1,t)):0;
  const release = !striking ? 0 : melee ?
    .5*(ease(.593,.75,t)+ease(.829,.958,t)) : ease(targetTime-.157,targetTime+(heavy ? .065:.157),t);
  const blend = striking ? ease(0,.166,t)*(1-ease(targetTime+.114,1,t)):0;
  const summon = state==='summon' ? ease(0,.54,t)*(1-ease(.771,1,t)) : 0;
  const guard = (state==='parry'||state==='deflect') ? ease(0,.17,t)*(1-ease(.536,1,t)) : 0;
  const hit = state==='hit' ? ease(0,.19,t)*(1-ease(.212,1,t)):0;
  const stun = state==='stun' ? ease(0,.183,t)*(1-ease(.729,1,t))*(1+.063*sin(PI*4*t)):0;
  const fall = state==='dead'?ease(.017,.937,t):0;
  const roll = state==='roll'? sin(PI*t) : 0;
  const turn = combo % 2 === 0 ? -1 : 1;
  const pulse = sin(time*(p.rage?4.9:2.42)+phase);
  const step = time*(run?13.8:8.3);
  return {walk,run,moving,thrust,heavy,wind,strike,release,blend,summon,guard,hit,stun,fall,roll,turn,pulse,step};
}

// Hero skills share a normalized contact time. Pelvis offsets are local
// weight shifts only. Game movement remains responsible for the dash.
function performSkill({hips,chest,head,arms,legs,mantle},state,t,pulse) {
  const crescent=state==='crescent', dash=state==='dash', quake=state==='quake';
  const braced=ease(0,.209,t)*(1-ease(.584,.987,t));
  const wind=ease(0,.179,t)*(1-ease(.226,.45,t));
  const impact=ease(.251,.45,t)*(1-ease(.497,.877,t));
  const through=ease(.25,.65,t)*2-1;
  const turn=crescent ? through*braced : 0;
  const leap=quake ? .193*ease(.124,.297,t)*(1-ease(.297,.45,t)) : 0;
  const recoil=quake ? .046*ease(.45,.51,t)*(1-ease(.51,.639,t)) : 0;
  const drop = crescent ? .112*braced+.042*impact :
    dash ? .16*wind+.256*impact : .079*wind+.275*impact;
  hips.position.y+=leap-drop+recoil;
  hips.rotation.y+=.513*turn;
  chest.rotation.x += crescent ? .079*braced : dash ? .23*wind+.553*impact : -.264*wind+.511*impact;
  chest.rotation.y += .894*turn + (dash ? -.393*wind+.299*impact : 0);
  chest.rotation.z += .163*turn + (dash ? -.081*impact : 0);
  head.rotation.x-=chest.rotation.x*.665;
  head.rotation.y-=chest.rotation.y*.704;
  const {cape}=mantle;
  cape.rotation.x+=dash ? .171*wind+.67*impact : quake ? .51*impact : .494*braced;
  cape.rotation.y-=.56*turn;
  cape.rotation.z+=.406*impact-.662*turn;

  for(const {root,shin,foot,side} of legs) {
    const stride=crescent ? .16*braced : dash ? .468*impact : .196*braced;
    const travel=-side*(.081+stride);
    const lift=leap*(side===1 ? .721 : .382);
    const y=hips.position.y-.099-leap-lift;
    const knee=Math.acos(clamp(Math.hypot(y,travel)/.876));
    const alpha=Math.atan2(-travel,y);
    root.rotation.set(alpha-knee,-side*.089-.313*turn,side*(.083+.117*braced));
    shin.rotation.x=knee*2;
    foot.rotation.x=-alpha-knee+lift*2.3;
  }

  for(const arm of arms) {
    const s=arm.side, right=s===-1;
    let x,y,z,yaw=0,pitch=0;
    if(crescent) {
      // Horizontal sweep, with the free arm opening as a counterweight.
      x=right ? .179+.344*through : .334;
      y=right ? -.218 : -.292;
      z=right ? .628-.274*through*through : -.349*through;
      yaw=1.293*through+.072;
      pitch=1.484-.09*through+.382*through*through;
    } else if(dash) {
      x=right ? -.101+.19*impact : .29;
      y=right ? -.139+.174*impact : -.253;
      z=right ? .113+.566*impact : .31-.841*impact;
      yaw=-.146-.174*impact;
      pitch=.976+.055*impact;
    } else {
      // The second hand closes on the pommel before the downward stroke.
      const swing=ease(.24,.45,t);
      x=-s*.251;
      y=.494-.48*swing-(right ? 0 : .086*(1-swing));
      z=.272+.247*swing-(right ? 0 : .118*swing);
      yaw=0;
      pitch=-.546+(2.309-.011*pulse)*swing-.41*recoil;
    }
    // Bring the blade back over the shoulder instead of sweeping through
    // the target again during recovery.
    const recover=crescent && t>.61 ? ease(.61,.79,t)*(1-ease(.8,.974,t)) : 0;
    reach(arm,mix(s*.147,x,braced),mix(-.531,y,braced),mix(.213+.033*pulse,z,braced),
      right ? mix(-1.643,yaw,braced) : 0,right ? mix(mix(2.067,pitch,braced),.106,recover) : 0,0);
  }
}

function humanoid(b, frame, kind, preview) {
  const [scale,height,plate,trim,cloth]=people[kind];
  const npc = ['elder','herbalist','trader','smith'].includes(kind);
  const massive = ['treant','warden','golem'].includes(kind);
  const hero = kind==='hero', king=kind==='sovereign', ghost=kind==='wraith';
  const guardian=kind==='warden'
  const width = guardian ? .501 : massive ? .437 : king||kind==='smith' ? .309 : .267;
  frame.scale.setScalar(scale);
  const hips = joint(frame,'hips',0,.945);
  const chest = joint(hips,'chest',0,.337);
  const head = joint(chest,'head',0,.472+(npc||hero?.034:0),.032);
  if(hero){
    head.scale.setScalar(.91)
    head.position.y=.459
  }else bodyArmor(b,chest,hips,kind,width,plate,trim,cloth,massive,npc)
  if(npc) civilian(b,head,kind); else helmet(b,head,kind);
  const mantle = hero||king||ghost||kind==='sentinel'
    ? cloak(b,chest,cloth,trim,hero ? .403:.475,hero?1.21:1.3) : null;
  const arms = sides.map(side=>buildArm(b,chest,side,kind,width,plate,trim,cloth,massive,npc));
  const legs = ghost ? [] : sides.map(side=>buildLeg(hero?null:b,hips,side,plate,trim,massive,npc));
  if(hero&&!preview){
    const S=smithy(),kit=outfit(S)
    for(const {arm,side} of arms){
      arm.position.x*=.91
      kit.arm(arm,side)
    }
    for(const {root,side} of legs)kit.leg(root,side)
    regalia(S,{hips,chest,cape:mantle.cape,hand:arms[0].hand},kit.stud,true)
    b.armor=S.finish()
    b.armor.envMapIntensity=.68
    mantle.cape.position.z=-.196
  }
  const setGear=hero ? heroGear(b,arms,chest,mantle.cape) : undefined;
  if(king||kind==='sentinel'||ghost){
    for(const side of sides)for(let j=0;j<4;j++){
      const x=side*(width*.76+j*.04),y=.176-j*.076
      b.hull(chest,plate,[[y-.212,.013,.037,x,.1],[y-.043,.075,.171,x*.88,.018],[y+.052,.091,.139,x*.73,.04]],14)
      b.rod(chest,ghost?violet:bronze,[x,y-.21,.118],[x*.97,y-.067,.201],.006,.015,6)
      b.rod(chest,trim,[x,y-.21,.117],[x*.8,y+.017,.168],.006,.016,6)
    }
  }
  const rig = {hips,chest,head,arms,legs,mantle};
  const anim = p => {
    const {time,progress:t,state,combo} = p;
    const {run,moving,thrust,heavy,wind,strike,release,blend,summon,guard,hit,stun,fall,roll,turn,pulse,step}=movement(p,hero,width*4);
    const gait = moving ? sin(step) : 0;
    const elevated = ghost ? .17+.079*pulse : 0;
    const bob = moving ? .056*gait*gait-(run ? .071:.035) : .009*pulse;
    const braced=guardian&&!moving ? .074*(1-fall):0
    const stand = .947 - braced + elevated + bob - .063*wind - .119*strike - .068*guard - .139*stun - .294*roll;
    // Raise the pelvis as the roll crosses the shoulders, tuck the chin,
    // then compress the knees again as the boots return to the ground.
    const tuck=state==='roll' ? ease(.107,.369,t)*(1-ease(.741,.956,t)) : 0;
    const arc=state==='roll' ?
      .052*ease(0,.041,t)*(1-ease(.068,.117,t))+
      .34*ease(.229,.379,t)*(1-ease(.402,.595,t))-
      .289*ease(.624,.773,t)*(1-ease(.794,.964,t))-
      .202*ease(.588,.666,t)*(1-ease(.782,.923,t)) : 0;
    const channel=state==='line', slam=state==='area' || state==='heavy';
    const charge=state==='thrust' && massive;
    const lowering=slam ? .226*strike : charge ? .126*wind : 0;
    hips.position.set(.026*gait,mix(stand+arc-lowering,.203,fall),
      (charge ? .497:.263)*strike-.121*wind-.127*hit-.052*stun);
    hips.rotation.set(state==='roll' ? t*2*PI : -1.576*fall, .08*gait, -.044*gait-.214*hit);
    const swing = !thrust&&!heavy ? turn*(release-.5)*1.319*blend:0;
    chest.rotation.set((run ? .253:massive ? .135:.026)+.013*pulse+.294*strike-.171*wind-.293*hit-.202*summon+.51*stun+.289*roll+.544*tuck+
      (charge ? .505*wind+.298*strike:slam ? .316*strike:0),
      swing-.225*gait+.338*guard-.382*hit+(charge||channel?0:.305*thrust*strike),
      -.074*gait+.104*blend*turn-.127*guard-.12*stun);
    head.rotation.set((massive?-.102:0)-.029*pulse-.105*strike-.168*hit+.366*stun+.723*tuck,
      -.386*chest.rotation.y+.06*sin(time*.81), -.06*pulse);
    if(mantle) {
      const {cape,fragments}=mantle;
      cape.scale.y=1-.493*tuck;
      const trail=state==='roll' ? 1.138*ease(.457,.727,t)*(1-ease(.773,.98,t)) : 0;
      cape.rotation.set(.169+.068*pulse+(run ? .627:moving ? .29:0)+.255*blend-.804*fall-trail,.081*gait-.17*swing,
        (hero ? .367:.081) + .094*sin(time*3.015)+.16*gait-.233*swing);
      fragments.forEach((f,i)=>{
        f.rotation.set(.183*sin(time*5+i*1.15)+.211*gait+.115*wind,.176*swing,
          .118*cos(time*4.88+i*1.17)+.105*gait);
      });
    }

    if(hero && (state==='crescent'||state==='dash'||state==='quake')) {
      performSkill(rig,state,t,pulse);
      return;
    }
    for(const {root,shin,foot,side} of legs) {
      const travel=side*gait*(run ? .384:.219) + side*(hero?-.081:.049+braced*2.5) - side*.269*strike;
      const lift = moving ? max(0,side*cos(step))*(run ? .226:.106) : 0;
      const y = max(.428,stand-.099-lift-lowering);
      const knee = Math.acos(clamp(Math.hypot(y,travel)/.876));
      const alpha = Math.atan2(-travel,y);
      root.rotation.set(mix(alpha-knee,-1.515,roll)+.15*fall,-side*.089,side*(.083+braced*1.62+.079*strike));
      shin.rotation.x=mix(knee*2,2.17,roll)-.221*fall;
      foot.rotation.x=-alpha-knee+lift*2.482+.528*roll;
    }

    for(const arm of arms) {
      const {side:s} = arm;
      const main=s<0, armed=main && (hero||king||kind==='sentinel');
      const strength=massive?1.25:1;
      const stride=moving ? -s*gait*(run ? .299:.205):0;
      let x=s*(massive ? .204:.147), y=massive?-.675:-.531;
      let z=(massive ? .229:hero ? .213:npc ? .142:.265)+stride+.033*pulse;
      let yaw = armed ? (hero?-1.643:-1.309) : 0;
      let pitch = armed ? (hero?2.067:1.231) : 0;
      if(hero&&p.ready&&!moving){
        x=main?.112:-.302;y=main?-.176:-.241;z=main?.54:.473
        if(main){yaw=-.64;pitch=.72+.026*pulse}
      }
      if(hero && armed && state==='portrait'){yaw=-.83;pitch=1.96}
      if(guardian&&!moving){
        x=s*.28;y=main?-.43:-.65;z=main?.497:.239
      }
      if(run) { pitch=armed?1.892:0; yaw=armed?-2.236:0; y+=.086; }
      if(npc && main) {
        if(kind==='elder') { z=.347; x=-.188; y=-.48; }
        if(kind==='smith') { pitch=1.021; yaw=-1.6; }
      }
      const extend=main || (massive && heavy) || channel || ghost;
      if(blend>0) {
        let ax,ay,az,ayaw,apitch;
        if(channel) {
          // Gather at the heart, then project both hands along the line.
          ax=-s*(.258-.207*strike); ay=.246-.352*strike; az=.327+.365*strike;
          ayaw=s*.193; apitch=.194+1.216*strike;
        } else if(charge) {
          ax=-s*.195; ay=-.251; az=.041+.708*strike;
        } else if(thrust) {
          ax = s*.14*(1-strike); ay=-.176+.116*strike; az=.154+.541*strike;
          ayaw = s*(.53-.245*strike); apitch=1.012+.362*strike;
        } else if(heavy) {
          ax=s*.118; ay=.568-(massive?1.271:.976)*release; az=.145+.495*strike+.211*release;
          ayaw=-s*.19; apitch=-.91+3.023*release;
        } else {
          const arc = turn*(release-.5)*2.829;
          ax = sin(arc)*.479 - s*.115;
          ay = combo===4?-.41+.618*release:.142-.475*release;
          az = .316+.322*cos(arc);
          ayaw = arc*1.366;
          apitch=combo===4?2.274-1.586*release:.982+.916*release;
        }
        x=mix(x,(extend?ax:s*.351)*strength,blend);
        y=mix(y,(extend?ay:-.268)*strength,blend);
        z=mix(z,(extend?az:charge?-.432:-.163)*strength,blend);
        if(armed) {
          yaw=mix(yaw,ayaw,blend);
          pitch=mix(pitch,apitch,blend);
        }
      }
      if(guard>0) {
        const sweep = state==='deflect';
        x=mix(x,main?(sweep ? .322:.122):.199,guard);
        y=mix(y,main?(sweep?-.186:.072):-.24,guard);
        z=mix(z,main ? .519:.294,guard);
        yaw=mix(yaw,sweep?-.821+t*2.486:1.327,guard);
        pitch=mix(pitch,sweep ? .454:1.576-t*.751,guard);
      }
      if(summon>0) {
        x=mix(x,s*.388,summon); y=mix(y,.511,summon); z=mix(z,.194,summon);
        pitch=mix(pitch,.25,summon);
      }
      x+=s*(.283*hit+.215*fall-.093*stun);
      y+=.237*hit+.229*roll-.071*stun;
      z+=-.278*hit-.31*fall+.243*roll+.144*stun;
      if(armed) pitch=mix(pitch,1.839,stun);
      pitch=mix(pitch,1.553,roll);
      yaw=mix(yaw,-1.59,roll);
      reach(arm,x,y,z,yaw,pitch,0);
    }
  };
  return {height,anim,setGear};
}

function quadruped(b, frame, kind) {
  const {stone,rod,chain,hull}=b;
  const stag = kind==='stag', pig = kind==='boar';
  const fur = pig?0x743932:stag?0xab653e:0x475978;
  const mane = pig?0x442528:stag?0xe5cc9f:0x202c47;
  const footColor = pig?0x211e28:stag?0x4d362f:0x2a384f;
  const crest = pig?0xc46129:stag?bone:0x93b1bd;
  const h=stag?1.037:pig ? .646:.731, w = pig ? .392:stag ? .249:.267;
  const torso = joint(frame,'body',0,h,0);
  // Longitudinal rings define the haunches, flank tuck and ribcage.
  hull(torso,fur,[[-.731,w*.329,.103,0,-.041],[-.574,w*.879,.254,0,-.021],
    [-.394,w,.308,0,-.01],[-.15,w*.868,.278,0,-.043],[.138,w,.327],
    [.393,w*1.073,.364],[.591,w*.84,.287,0,.03],[.741,w*.473,.163,0,.023]],12,0,Q().setFromUnitVectors(up,V(0,0,1)));
  stone(torso,mane,0,.096,.412,w*1.143,pig ? .427:.37,.471,12);
  stone(torso,crest,0,-.094,.524,w*.871,.241,.286,10);
  // Overlapping hackles follow the rib cage, leaving the leg joints clear.
  for(const side of sides){
    for(let i=0;i<8;i++){
      const y=.294-i*.062,x=side*w*(.82+.21*sin(i*.78))
      const tint=pig?i%2?steel:dark:stag?i%2?bone:0xbd9462:i%2?0x617b90:0x38465c
      for(let k=0;k<3;k++){
        const z=.49-k*.082
        rod(torso,k===0?tint:mane,[x*.88,y+.041,z],[x*(1.46-.05*k),y-.133-.021*k,z-.193],.063,.002,8,.54)
      }
      rod(torso,tint,[x*.73,y,.526],[x*1.32,y-.143,.172-.026*i],.128,.009,7,.64)
    }
    if(stag)for(let j=0;j<6;j++)stone(torso,bone,side*w*.927,.137+.05*sin(j*2),.086-j*.105,.024,.032,.042,6)
  }
  const neck = joint(torso,'neck',0,.119,.41);
  const neckHeight = stag ? .588:pig ? .025:.179;
  rod(neck,mane,[0,0,0],[0,neckHeight,.353],w*.944,w*.649,10);
  if(stag) {
    rod(neck,fur,[0,.106,.025],[0,.573,.238],.189,.157,7);
    for(let i=0;i<5;i++) rod(neck,bone,[0,.165+i*.069,.22+i*.038],[0,.107+i*.07,.402+i*.039],.091,.002,6);
  } else {
    for(let j=0;j<8;j++){
      const z = .575 - j*.136, y=.304+.119*cos(j*.58);
      rod(torso,j%2?crest:mane,[0,y,z],[0,y+(pig ? .284:.18),z-.151],.1,.001,5);
    }
  }
  const head = joint(neck,'head',0,neckHeight,.423);
  stone(head,fur,0,0,0,w*.826,pig ? .277:.205,.261,12);
  stone(head,crest,0,-.078,.184,w*.533,.119,.224,11);
  stone(head,pig?0xb96047:black,0,-.075,.363,w*.334,pig ? .089:.055,.066,10);
  const jaw = joint(head,'jaw',0,-.111,.056);
  rod(jaw,footColor,[0,0,0],[0,-.048,.289],.103,.061);
  if(stag) antlers(b,head,.866,0x986237,ice);
  const legs=[];
  for(const s of sides) {
    const x = s*w*.589;
    rod(head,mane,[x,.069,-.042],[s*(stag ? .342:.241),pig ? .217:stag ? .177:.327,-.1],.116,.002,5,.666);
    rod(head,pig?0x904143:crest,[x,.106,.006],[s*(stag ? .308:.227),pig ? .193:stag ? .163:.302,-.08],.061,.002,5,.497);
    rod(head,mane,[s*.037,.048,.229],[x,.081,.124],.039,.066,5);
    rod(head,stag?ice:flame,[s*w*.266,.029,.229],[x,.059,.183],.023,.039);
    if(pig) {
      chain(head,bone,[.068,.05,.003],[[x*.64,-.159,.21],[x*1.211,-.058,.354],[x*1.492,.165,.374]]);
      stone(head,black,s*.062,-.063,.421,.029,.032,.014,4);
    } else if(!stag) {
      rod(head,bone,[s*.069,-.127,.297],[s*.079,-.232,.311],.022,.001,5);
      for(let j=0;j<3;j++) rod(head,crest,[x,.047-.05*j,.013],[x*(1.833-j*.106),-.042-.081*j,-.183],.093,.001,5);
    }
    for(const end of sides) {
      const leg = joint(torso,'haunch',s*w*.642,-.025,end*.449);
      const dz = -end*(pig ? .072:.113), thick = pig ? .149:.109;
      hull(leg,fur,[[-h*.461,thick*.619,thick*.887,0,dz],[-h*.293,thick*.91,thick*1.228,0,dz*.8],
        [-.049,thick*1.326,thick*1.807],[.138,thick*1.129,thick*1.527],[.228,thick*.571,thick*.654]],9);
      const shin=joint(leg,'hock',0,-h*.44,dz);
      hull(shin,footColor,[[.064-h*.56,thick*.52,thick*.589,0,-dz],
        [.125-h*.56,thick*.462,thick*.506,0,-dz-.032],[-h*.262,thick*.607,thick*.756,0,-dz*.663-.064],
        [-.045,thick*.773,thick*.854],[.034,thick*.674,thick*.761]],9);
      stone(shin,footColor,0,.091-h*.56,-dz+.035,thick*.721,.077,thick*1.104,9);
      for(const j of sides) stone(shin,footColor,thick*.31*j,.068-h*.56,-dz+.101,thick*.423,.046,thick*.638,6);
      legs.push({leg,shin,end,s});
    }
  }
  const tail=joint(torso,'tail',0,.096,-.589);
  if(pig) {
    chain(tail,footColor,[.033,.026,.023,.017],[[0,0,0],[0,.106,-.261],[.072,.171,-.215],[.067,.105,-.188]]);
  } else {
    rod(tail,fur,[0,0,0],[0,-.164,stag?-.144:-.459],.096,.147);
    rod(tail,crest,[0,-.164,stag?-.144:-.459],[0,-.295,stag?-.201:-.764],.147,.002);
  }

  return {
    height: stag?2.296:pig?1.338:1.409,
    anim(p) {
      const {moving,run,wind,strike,hit,stun,fall,pulse,step,heavy,thrust}=movement(p);
      const flight = moving ? sin(step) : 0;
      torso.position.set(0,mix(h+.021*pulse+.079*flight**2-.102*wind-.115*stun+.072*strike,.263,fall),
        .357*strike-.159*wind-.21*hit);
      torso.rotation.set(wind*(heavy?-.29:.171)+.178*strike-.202*hit+.068*flight,.11*flight,1.593*fall+.178*hit);
      neck.rotation.x=.063*pulse+wind*(heavy?-.317:.292)+strike*(thrust ? .353:.12)-hit*.397+.394*stun;
      head.rotation.set(-.13+.05*pulse-.22*wind+.091*strike,.091*sin(p.time*2)+.306*hit,.052*pulse);
      jaw.rotation.x = .04+.394*wind+.19*strike;
      tail.rotation.set(.115*pulse+.327*wind-.229*stun,.336*sin(p.time*4.03),0);
      for(const {leg,shin,end,s} of legs) {
        const gait=s*end*flight;
        const flex=moving?max(0,cos(step)*s*end)*.492:0;
        leg.rotation.x=(run ? .717:.379)*gait+.241*wind*end-.516*strike*end-.3*fall;
        shin.rotation.x=flex+.2*fall+.157*wind;
      }
    }
  };
}

function insect(b,frame) {
  const {stone,rod,chain}=b;
  const shell=0x38634a,leaf=0x77b335,belly=0xe3c952;
  const body=joint(frame,'abdomen',0,.541);
  stone(body,shell,0,.079,-.411,.245,.21,.673,11);
  for(const side of sides)for(let j=0;j<4;j++){
    const z=-j*.192
    rod(body,j%2?0x18958b:0x257568,[side*.119,.164,z],[side*.282,.246,z-.395],.13,.008,7,.48)
    rod(body,0xb8e7ad,[side*.181,.215,z],[side*.279,.25,z-.38],.012,.002,5)
  }
  const spine=joint(body,'thorax',0,0,.135);
  rod(spine,shell,[0,0,0],[0,.791,.154],.113,.192,11);
  rod(spine,belly,[0,.075,.087],[0,.619,.236],.065,.096,5);
  const head = joint(spine,'head',0,.814,.185);
  stone(head,leaf,0,0,0,.242,.172,.181,10);
  rod(head,shell,[0,-.031,.074],[0,-.19,.145],.126,.01);
  const legs=[], claws=[];
  for(const s of sides){
    rod(body,leaf,[s*.125,.234,.014],[s*.136,.134,-1.028],.138,.009,6,.63);
    for(let j=0;j<4;j++) rod(body,belly,[s*.139,.258-j*.022,-.087-j*.164],
      [s*.178,.194-j*.021,-.271-j*.159],.011,.005,5);
    stone(head,flame,s*.18,.021,.111,.083,.105,.067,10);
    stone(head,sun,s*.17,.049,.164,.04,.036,.017,8);
    rod(head,bone,[s*.063,-.083,.125],[s*.029,-.207,.199],.026,.001,5);
    chain(head,shell,[.021,.011,.002],[[s*.068,.124,.081],[s*.121,.329,.026],[s*.322,.481,.131]],4);
    const arm = joint(spine,'claw shoulder',s*.123,.608,.121);
    rod(arm,shell,[0,0,0],[s*.287,-.308,.252],.106,.071);
    const blade=joint(arm,'scythe',s*.287,-.308,.252);
    chain(blade,leaf,[.095,.144,.047],[[0,0,0],[s*.084,.239,.228],[0,.511,.43]],5);
    rod(blade,bone,[0,.511,.43],[s*.024,.014,.547],.064,.002,5);
    for(let i=0;i<3;i++) rod(blade,belly,[0,.344-i*.076,.333-i*.066],[0,.259-i*.091,.43-i*.033],.037,.002,4);
    claws.push({arm,blade,s});
    for(const j of sides) {
      const leg=joint(body,'leg',s*.139,0,j*.244-.162);
      chain(leg,shell,[.074,.05,.015],[[0,0,0],[s*.393,.244,j*.154],[s*.616,-.562,j*.343]],5);
      stone(leg,leaf,s*.393,.244,j*.154,.09,.076,.088,5);
      legs.push({leg,j,s});
    }
  }
  return {
    height:1.874,
    anim(p) {
      const {moving,wind,strike,hit,stun,fall,pulse,step,thrust}=movement(p);
      const gait=moving?sin(step):0;
      body.position.set(0,mix(.541+.016*pulse+.041*Math.abs(gait)-.11*stun,.206,fall),.334*strike-.074*wind);
      body.rotation.z=1.57*fall+.188*hit;
      spine.rotation.x=.057*pulse-.141*wind+.383*strike+.461*stun-.513*hit;
      head.rotation.y=.204*pulse;
      for(const {leg,j,s} of legs) leg.rotation.y=.393*gait*j*s;
      for(const {arm,blade,s} of claws) {
        arm.rotation.set(-.09*pulse-.735*wind+.024*strike,s*(.628*wind-.485*strike),0);
        blade.rotation.x=.179*pulse-.789*wind+(thrust ? .705:1.476)*strike;
      }
    }
  };
}

export function createActor(kind,preview=false) {
  const root = new THREE.Group();
  root.name=kind;
  const frame=joint(root,'rig');
  const b=sculpt();
  const {height,anim,setGear} = people[kind] ? humanoid(b,frame,kind,preview)
    : kind==='mantis' ? insect(b,frame)
    : quadruped(b,frame,kind);
  b.finish();
  // Only ease into locomotion. Defensive actions and impact frames are
  // evaluated directly from the combat clock, even on slow machines.
  const rest = [];
  frame.traverse(g => {
    if(g.isGroup && g.matrixAutoUpdate) rest.push({g,position:V(),rotation:Q(),scale:V()});
  });
  let previous, previousTime, entered = -1;
  function update(pose) {
    const {time=0, state='idle', progress=0, combo=1, rage=false, flash=0, frozen=false} = pose;
    if(state!==previous) {
      const locomotion = state==='idle' || state==='walk' || state==='run';
      entered = locomotion && time>previousTime ? previousTime : -1;
      if(entered>=0) for(const {g,position,rotation,scale} of rest) {
        position.copy(g.position);
        rotation.copy(g.quaternion);
        scale.copy(g.scale);
      }
    }
    previous=state;
    previousTime=time;
    const blink=clamp(flash);
    const glow=rage ? .096+.063*sin(time*8.5):0;
    b.lit.emissive.setRGB(blink*.924+glow,blink*.386+glow*.13,blink*.159);
    if(b.armor)b.armor.emissive.copy(b.lit.emissive);
    if(frozen) b.lit.emissive.addScalar(.031);
    b.light.color.setRGB(1, rage ? .44:1, rage ? .172:1);
    anim({time,state,progress:clamp(progress),combo,rage,ready:pose.ready});
    if(entered>=0 && time-entered<.082) {
      const weight=1-ease(0,.082,time-entered);
      for(const {g,position,rotation,scale} of rest) {
        g.position.lerp(position,weight);
        g.quaternion.slerp(rotation,weight);
        g.scale.lerp(scale,weight);
      }
    }
  }
  update({});
  return setGear ? {root,height,update,setGear} : {root,height,update};
}
