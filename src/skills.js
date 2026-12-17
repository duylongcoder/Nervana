// The ordered chain and the keyboard layout are deliberately independent.
export const skills={
  crescent:{name:'Chém cung',cost:12,cooldown:4,duration:.62,multiplier:1.6,range:3.8,
    text:'Quét một cung rộng 180° phía trước, đánh trúng mọi mục tiêu trong tầm 3,8 m.',color:'#ffb642'},
  dash:{name:'Lướt đâm',cost:14,cooldown:6,duration:.58,multiplier:1.9,range:3,
    text:'Lướt tới 3 m rồi đâm thẳng. Gây sát thương dọc đường lướt và 1,8 m trước mũi kiếm.',color:'#50e6d4'},
  quake:{name:'Chấn địa',cost:18,cooldown:8,duration:.85,multiplier:2.4,range:4.6,
    text:'Nện xuống đất, đánh trúng mọi mục tiêu xung quanh trong bán kính 4,6 m.',color:'#c49bff'}
}
export const skillIds=Object.keys(skills)
export const linkAt=.64
export function loadout(saved){
  const order=saved?.order,keys=saved?.keys
  const digits=skillIds.map(id=>keys?.[id])
  return {
    order:Array.isArray(order)&&order.length===3&&skillIds.every(id=>order.includes(id))?[...order]:[...skillIds],
    keys:new Set(digits).size===3&&digits.every(k=>Number.isInteger(k)&&k>=0&&k<=9)?{...keys}:{crescent:1,dash:2,quake:3}
  }
}
export const attributes={
  strength:{name:'Sức mạnh',unit:'công',value:2},
  vitality:{name:'Sinh lực',unit:'máu',value:12},
  endurance:{name:'Thể lực',unit:'thể lực',value:8}
}
export const requiredXP=level=>(2+level)*10

