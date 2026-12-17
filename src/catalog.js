// Rules shared by the inventory, workshops, trader and save migration.
export const items={
  sword:{title:'Kiếm',type:'Vũ khí',info:'Đến thợ rèn để tăng sức đánh. Mỗi bậc cộng 5 công.',stat:'công',value:5},
  armor:{title:'Giáp',type:'Phòng cụ',info:'Đến thợ rèn để tăng sinh lực. Mỗi bậc cộng 24 máu.',stat:'máu',value:24},
  potions:{title:'Thuốc hồi máu',type:'Tiêu hao',info:'Hồi ngay 55 máu. Nhấn R khi chiến đấu để dùng nhanh.'},
  ore:{title:'Mảnh đá',type:'Nguyên liệu',info:'Thu được khi hạ quái. Dùng để rèn và cường hóa trang bị.',buy:8,sell:4,code:'Ore'},
  fiber:{title:'Da',type:'Nguyên liệu',info:'Da thuộc dùng để gia cố kiếm và giáp tại lò rèn.',buy:10,sell:5,code:'Skin'},
  herbs:{title:'Thảo dược',type:'Nguyên liệu',info:'Hái chồi vàng ở làng và ngoài rừng. Dược sư dùng 2 cây để điều chế một bình thuốc.',buy:6,sell:3,code:'Leaf'},
  rare:{title:'Lõi hiếm',type:'Nguyên liệu hiếm',info:'Rơi từ boss. Cần có lõi để nâng trang bị từ bậc 3 trở lên.',sell:30,code:'Rare'}
}
export const equipment=['sword','armor']
export function recipe(d,action){
  if(action==='brew')return {cost:0,inputs:{herbs:2},output:'potions',caption:'Chế thuốc'}
  if(!equipment.includes(action))return null
  const lv=d[action]
  return {cost:5*(lv+1),inputs:{[action]:1,ore:lv+2,fiber:lv+1,...(lv>=2?{rare:1}:{})},
    output:action,caption:lv?'Cường hóa':'Rèn trang bị'}
}
export const count=(d,k)=>equipment.includes(k)?1:d[k]
export const meets=(d,r)=>d.gold>=r.cost&&Object.entries(r.inputs).every(([k,n])=>count(d,k)>=n)
export const trades=Object.fromEntries(Object.entries(items).flatMap(([k,item])=>
  ['buy','sell'].filter(dir=>item[dir]).map(dir=>[dir+item.code,{id:k,qty:dir==='buy'?1:-1,price:dir==='buy'?item.buy:-item.sell}])))
export const gearBonus=(d,k)=>d.wearing[k]?d[k]:0

