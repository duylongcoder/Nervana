// Facets are authored on a 64-unit grid. Glows use a local radial gradient
// instead of a blur filter, so the icons also scale well in the compact HUD.
const face = (fill, d, edge, w=1) =>
  `<path d="${d}" fill="#${fill}"${edge ? ` stroke="#${edge}" stroke-width="${w}"` : ''}/>`
const line = (color, d, w=1.3) =>
  `<path d="${d}" fill="none" stroke="#${color}" stroke-width="${w}"/>`
const group = (transform, body) => `<g transform="${transform}">${body}</g>`
const paired = body => body + group('translate(64 0) scale(-1 1)', body)
const sparkle = (x,y,r,c='fff7cf') => group(`translate(${x} ${y}) scale(${r})`,
  face(c,'M0-1 .19-.19 1 0 .19.19 0 1-.19.19-1 0-.19-.19Z'))
const diamond = (x,y,w,h,c,edge) => face(c,`M${x} ${y-h}l${w} ${h} -${w} ${h} -${w} -${h}Z`,edge)

function gold(){
  const flatCoin =
    face('a95c19','M4 24 11 19 28 16 42 22 42 29 37 33 28 36 13 35 5 31Z','64350e',1.4)+
    face('f6a32b','M5 26 18 29 27 30 27 35 14 34 6 31Z')+
    line('ffdc64','M10 29v3m5-2v3m5-2v3',1.6)+
    face('e89423','M4 24 8 20 19 17 31 17 39 20 42 24 38 28 26 31 13 30 6 27Z','ffde6a',1.6)+
    face('ffca40','M9 24 17 20 31 20 38 24 30 27 17 28Z')+
    face('a25714','M15 24 23 21 32 23 23 27Z')+
    line('fff4ae','M6 24 11 20 19 18 29 18',1.8)
  return group('translate(0 16)',flatCoin)+group('translate(2 8)',flatCoin)+flatCoin+
    face('b96413','M28 24 42 20 55 22 61 31 60 44 49 57 37 59 27 56 22 49 21 38Z','6d350c',1.6)+
    face('e59523','M22 38 32 29 35 45 31 55 25 51 22 46Z')+
    face('ffca4a','M36 24 46 21 55 23 61 31 60 43 55 51 46 57 37 58 29 53 26 44 29 33Z','ffdf78',1.5)+
    face('fff899','M36 24 46 21 55 23 58 28 47 26 36 31 29 46 26 44 29 33Z')+
    face('aa5711','M39 28 47 26 54 29 57 35 55 43 50 49 43 53 35 52 31 46 32 37Z')+
    face('f89b22','M37 33 47 28 54 30 56 36 54 43 49 49 41 52 35 50 32 44Z')+
    face('ffe574','M48 30 52 39 40 50 36 40Z','984f0c',1.3)+
    face('fffbc4','M48 30 44 40 36 40Z')+
    face('dd7811','M44 40 52 39 40 50Z')+
    sparkle(13,17,7)+sparkle(47,21,7,'ffffff')
}

function potions(){
  return face('66331b','M23 6 29 3 39 4 42 6 39 16 25 16Z','efc574')+
    face('c4843b','M23 6 34 7 32 14 26 14Z')+
    face('eead57','M23 6 29 3 39 4 42 6 33 8Z')+
    face('254758','M23 15H41V23L51 29 55 39 53 49 43 58 32 61 21 58 11 49 9 39 13 29 23 23Z','91e2e8',1.7)+
    face('6096aa','M23 19 32 18 28 26 17 33 12 41 14 30 23 23Z')+
    face('a3d8d4','M23 19 27 19 26 25 15 32 22 24Z')+
    face('7d1c38','M12 39 17 32 29 30 41 32 48 31 52 39 50 48 41 56 32 58 22 56 14 48Z')+
    face('ec2a43','M12 39 17 32 29 30 44 32 42 45 35 54 23 55 15 48Z')+
    face('ff6447','M17 32 29 30 41 32 48 31 45 35 31 37 20 35Z')+
    face('ff9e74','M17 32 28 30 38 31 29 33Z')+
    face('b71232','M26 56 39 48 48 31 52 39 48 50 36 57Z')+
    face('ff7951','M15 39 20 37 23 46 30 53 22 51Z')+
    face('ffedcf','M17 32 23 30 18 42 14 41Z')+
    line('ffb999','M36 57 45 53 49 48',1.8)+
    face('976023','M21 13 27 11 39 11 43 13 43 19 32 22 21 19Z','ffe191',1.2)+
    face('ffce61','M21 13 43 13 38 16 29 17 21 15Z')+
    face('f8ac36','M23 15 30 17 30 21 23 19Z')+
    line('ffcb5f','M22 19 32 26 42 19',1.5)+
    diamond(32,27,5,6,'a2632a','ffdf88')+diamond(32,27,2.25,3.5,'fff0a1')+
    sparkle(49,31,5,'fff5ec')
}

function ore(){
  return face('273f5a','M3 42 9 23 22 11 36 7 48 14 55 29 61 37 57 49 44 56 21 58 9 53Z','a1cada',1.25)+
    face('597691','M3 42 9 23 21 26 23 44 9 53Z')+
    face('d5faff','M9 23 22 11 36 7 21 26Z')+
    face('99bdd0','M9 23 21 19 36 7 22 26Z')+
    face('ceefed','M21 26 36 7 48 14 40 22 30 23Z')+
    face('74a6cb','M21 26 40 22 34 39 23 44Z')+
    face('48709c','M40 22 48 14 55 29 45 37 34 39Z')+
    face('335475','M9 53 23 44 34 39 39 55 21 58Z')+
    face('4d84a4','M3 42 14 34 23 44 9 53Z')+
    face('b5dfe5','M3 42 14 34 18 40 11 42Z')+
    face('7293b7','M25 51 32 40 45 29 56 30 61 37 57 49 43 55 34 55Z','2b425d')+
    face('d2f3ff','M32 40 45 29 56 30 47 35 44 42Z')+
    face('416387','M25 51 32 40 44 42 43 55 34 55Z')+
    face('293f5d','M44 42 61 37 57 49 43 55Z')+
    face('4e7498','M44 42 61 37 52 46 43 55Z')+
    line('a9eefb','M4 42 14 34 21 26 40 22M21 26 24 40M32 40 44 42 56 38')+
    sparkle(34,11,6,'ffffff')+sparkle(15,34,4,'e9ffff')
}

function fiber(){
  return face('773923','M4 18 11 8 21 12 31 10 41 5 55 13 52 23 55 33 61 38 54 50 45 48 36 51 29 59 14 55 9 45 13 32Z','f0b275',1.4)+
    face('a3522a','M4 18 11 8 20 13 30 11 41 5 51 16 46 23 49 32 55 38 47 44 36 43 24 53 13 48 13 32Z')+
    face('cb7840','M5 18 11 8 21 13 31 10 41 5 46 15 34 24 17 22 13 32Z')+
    face('ec9f5c','M11 8 21 13 31 10 41 5 36 12 20 17Z')+
    face('613323','M53 13 40 15 30 19 22 31 19 42 26 50 37 48 45 45 54 47 59 39 53 34 49 23Z')+
    face('bf6735','M53 13 43 17 37 26 37 34 46 40 54 42 61 38 55 33 52 23Z')+
    face('7c3721','M23 29 30 20 42 17 37 25 36 34 46 40 39 45 26 50 18 44Z')+
    face('df8c48','M14 27 28 18 42 13 48 14 43 18 29 23 19 31 16 40 9 45 12 34Z','f4ac62')+
    face('ffca7f','M10 44 14 28 28 18 19 28 16 39Z')+
    line('f4bc7f','M13 14 16 16M21 18 24 17M18 49 21 51M26 53 29 52M33 48 36 46M41 44 44 44M51 45 54 46M56 40 57 38',1.65)+
    face('a96236','M25 22 30 20 40 41 34 44Z','693b22',1.15)+
    line('f0b875','M25 23 34 44M30 20 40 41',1.4)+
    diamond(33,32,5,6,'a7662c','ffd879')+diamond(33,32,2,3,'542a1c')
}

function herbs(){
  return face('18684e','M24 45 19 30 21 14 33 3 41 16 38 30Z','5ed886',1.4)+
    face('7bdb54','M24 45 19 30 21 14 33 3 30 24Z')+
    face('c7ec6b','M21 14 33 3 25 20 19 30Z')+
    face('2fa962','M24 45 30 24 41 16 38 30Z')+
    face('32905b','M26 47 15 45 7 35 3 19 18 24 27 35Z','76d974',1.3)+
    face('86d64e','M26 47 7 35 3 19 14 31Z')+
    face('c4eb60','M7 35 3 19 19 40Z')+
    face('157055','M27 44 31 28 43 17 60 12 56 28 46 40Z','6ae888',1.5)+
    face('5ac362','M27 44 31 28 43 17 60 12 44 28Z')+
    face('bde75d','M31 28 43 17 60 12 45 21Z')+
    face('42a359','M39 31 56 28 46 40 27 44Z')+
    face('2c9159','M22 49 40 39 53 38 60 43 47 49 35 51Z','5fcf74')+
    face('7bdc62','M22 49 40 39 53 38 60 43 44 43Z')+
    line('ddf793','M19 58 27 44 49 23M43 29 51 29M36 36 37 27M23 39 11 27M27 37 31 14',1.6)+
    line('4c8441','M15 58 25 46 31 56M18 60 27 47 46 44',2.8)+
    face('ba7623','M15 44 19 40 32 49 28 54Z','f7c259')+
    line('ffdc77','M18 42 31 51M18 49 28 44',2)+
    sparkle(44,12,5,'f0ff96')
}

function rare(){
  return paired(
    face('6632be','M4 26 14 30 22 49 10 43Z','bd8dff')+
    face('ecbdff','M4 26 14 30 11 35Z')+
    diamond(13,17,2,5,'ddbaff')+
    line('ffce78','M12 24 14 21M15 40 8 35 12 44 23 50',1.7)
  )+
    face('4b258f','M32 3 46 20 45 39 32 60 18 39 17 20Z','dda9ff',1.7)+
    face('c394ff','M32 3 32 16 23 26 17 20Z')+
    face('7846e8','M32 3 46 20 41 26 32 16Z')+
    face('ae64ff','M17 20 23 26 27 41 32 60 18 39Z')+
    face('d88cff','M41 26 46 20 45 39 32 60 37 41Z')+
    face('8a40ee','M23 26 32 16 41 26 37 41 32 60 27 41Z')+
    face('6328c1','M27 41 37 41 32 60Z')+
    face('efabff','M23 26 32 16 41 26 32 43Z')+
    face('fff3ff','M32 17 36 28 32 38 28 28Z')+
    line('ffe2ff','M18 20 32 3 46 20M18 21 23 26 27 41M45 39 37 41 32 59',1.25)+
    paired(face('e8ad54','M9 39 21 44 29 53 17 48Z','ffdf8d'))+
    sparkle(40,16,7,'fff9ff')+sparkle(23,33,4,'fffbff')
}

function sword(){
  return face('81431b','M3 55 9 48 13 49 24 37 28 42 15 55 15 58 9 62Z','ffd782',1.6)+
    face('83362b','M9 50 21 37 27 43 15 55Z')+
    line('f2b754','M10 49 17 52M14 45 21 48M18 41 25 44',1.6)+
    face('e1f4fb','M16 34 43 8 61 3 56 21 30 48Z','e9faff',1.6)+
    face('76adcf','M23 40 61 3 56 21 30 48Z')+
    face('436099','M24 41 61 3 51 22 29 44Z')+
    face('ffffff','M17 35 43 8 61 3 45 12 20 38Z')+
    face('b7e2ee','M20 37 45 13 40 22 23 41Z')+
    line('eefaff','M23 41 55 9',1.2)+
    face('995121','M7 24 17 29 24 34 30 33 32 40 40 46 42 57 34 53 31 46 21 43 18 36 11 32Z','4b3431',2)+
    face('ffca58','M7 24 17 29 24 34 30 33 32 40 40 46 42 57 34 49 29 44 21 43 18 36 11 32Z','ffe29b',1.2)+
    face('fff6bc','M7 24 17 29 23 34 18 36Z')+
    face('a46924','M31 40 40 46 42 57 36 47Z')+
    diamond(25,39,7,7,'9d5926','ffe387')+diamond(25,39,4,4,'e63329','ff963c')+
    face('fff6c2','M21 39 25 35 25 39Z')+
    diamond(9,55,5,5,'f7b347','ffed99')+diamond(9,55,2,2,'7d3332')+
    sparkle(46,10,6,'ffffff')
}

function armor(){
  return face('152438','M10 13 19 6 26 11 38 11 45 6 54 13 60 26 52 33 46 49 46 55 32 61 18 55 18 49 12 33 4 26Z','a2d0dc',1.25)+
    paired(
      face('36547a','M20 6 25 13 32 17 32 41 17 36 12 26Z')+
      face('658bab','M21 12 32 21 32 30 15 27Z')+
      face('92afc4','M19 18 32 24 21 23 14 28Z')+
      face('2c4366','M14 28 32 30 32 40 18 35Z')+
      face('567697','M18 36 32 41 32 47 19 42Z')+
      face('3b5878','M19 44 32 49 32 53 18 50Z')+
      face('c28a3a','M18 50 32 54 32 59 18 54Z')+
      line('ffdf8c','M18 51 32 55',1.65)+
      face('f3bd62','M18 6 23 9 25 14 32 17 32 22 20 16Z','ffdc94')+
      face('2d4762','M3 22 9 10 18 7 20 14 14 27 3 31Z','ffce6e',1.35)+
      face('8ea8ba','M3 22 9 10 18 7 13 15Z')+
      face('6081a4','M3 22 13 15 20 14 14 21Z')+
      face('d39139','M3 26 14 22 20 14 15 26 3 31Z','ffe190')+
      face('a46523','M15 27 32 32 32 39 21 34Z','ffe49c')+
      face('ffe6a3','M15 27 27 31 31 35Z')
    )+
    face('8bb5d0','M21 12 32 15 43 12 39 17 32 19 25 17Z')+
    diamond(32,32,7,11,'a16c33','ffe28e')+diamond(32,32,4.5,7.5,'ea441d','763f23')+
    face('ffce51','M32 25 36 32 32 36 28 32Z')+
    face('fff4cb','M32 25 32 32 28 32Z')+
    diamond(32,53,4,5,'7a5023','ffe393')+sparkle(13,12,5)
}

function crescent(){
  return face('a83912','M58 5Q15 7 4 44L11 40 7 56 16 51 13 61Q31 36 59 37L44 33 55 28Q32 27 21 40 25 17 58 5Z')+
    face('ff6c13','M59 4Q26 6 9 32L14 30 4 53 13 46 11 60Q28 35 59 36L44 33 53 29Q32 29 18 42 26 17 59 4Z')+
    face('ffbb31','M59 4Q19 11 6 52L13 45 11 60Q23 40 46 35L36 34 47 30 27 36 16 45Q24 20 59 4Z')+
    face('fff4a3','M59 4Q22 13 8 49L15 43 13 55 18 46 32 35 15 44Q28 16 59 4Z')+
    face('ffffff','M51 7Q24 19 12 46L17 41Q21 27 51 7Z')+
    face('ff9131','M3 36Q5 18 30 7L16 18 21 17Z')+
    face('ffde63','M3 36Q7 21 20 15Z')+
    face('ffab24','M27 31 41 16 40 21 61 14 44 24Z')+
    face('fff89b','M27 31 38 21 36 25 57 16Z')+
    face('ff8213','M22 57 30 47 43 44 37 49 50 46 33 55 36 51Z')+
    sparkle(44,18,6)+sparkle(26,39,5,'ffffff')+
    diamond(55,42,2,3,'ffde51')+diamond(13,11,1.5,3,'ff9818')
}

function dash(){
  return face('128c92','M2 56 29 28 17 30 61 6 49 46 45 32 14 61 23 44Z')+
    face('19d4b2','M5 50 34 25 18 29 61 6 50 42 46 29 13 60 23 42Z')+
    face('73ffe1','M2 56 39 23 18 29 61 6 49 39 47 24 17 55 29 36Z')+
    face('d7fff6','M8 50 43 20 27 25 61 6 44 24 39 26Z')+
    face('ffffff','M21 43 61 6 37 30Z')+
    face('209aab','M61 6 49 39 47 24Z')+
    face('a1fff1','M61 6 49 39 51 28Z')+
    face('13dca7','M1 40 23 19 18 21 37 7 26 21 19 23Z')+
    face('58f4e1','M2 34 16 19 11 27Z')+
    face('33ffe6','M28 60 44 37 43 46 53 44 37 55 39 50Z')+
    face('addcff','M23 60 38 44 30 55Z')+
    face('8bfff9','M3 45 12 36 24 31Z')+
    sparkle(46,13,6,'eaffff')+sparkle(40,33,4,'ffffff')+
    diamond(55,48,1.6,3,'79ffdc')+diamond(14,12,1.5,3,'35eece')
}

function quake(){
  return face('5625b9','M2 42 20 32 32 8 44 32 62 42 50 55 32 61 13 56Z')+
    paired(
      face('41335f','M2 42 19 33 32 38 32 61 14 57 6 51Z','bb8bff')+
      face('7854b5','M2 42 19 33 32 38 32 55 16 51Z')+
      face('260f5c','M4 44 16 49 19 55 10 52Z')+
      face('ca6bff','M32 39 12 34 20 42 11 45 23 45 17 52 32 47Z')+
      face('faf1ff','M32 40 13 35 24 42 15 44 24 44 19 50 32 44Z')+
      face('803afd','M32 43 5 19 18 26 15 13 25 25 24 7 32 20Z')+
      face('c07aff','M32 41 7 21 22 30 17 16 29 30Z')+
      face('f5c2ff','M32 41 14 26 26 33 23 24Z')+
      face('9069c7','M5 29 11 30 12 35 6 33Z','edbcff')+
      face('c396ff','M8 11 12 9 15 14 10 16Z')
    )+
    face('bb51ff','M32 1 38 26 33 50 26 28Z')+
    face('f3c6ff','M32 1 35 30 32 44 29 27Z')+
    face('ffffff','M32 10 34 35 43 32 35 40 32 54 30 40 21 32 30 35Z')+
    line('f8d8ff','M4 38 12 36M60 38 52 36',1.7)+
    sparkle(38,16,4,'ffffff')
}

function strength(){
  const knuckle = (x,y) => group(`translate(${x} ${y})`,
    face('cf5325','M0 5 3 0 10 1 11 13 8 19 1 16Z','793327',1.4)+
    face('ffa848','M0 5 3 0 10 1 7 6 1 13Z')+
    face('ffe499','M0 5 3 0 10 1 5 4Z'))
  return face('9d3728','M9 18 18 10 40 7 53 13 56 27 46 43 49 55 21 60 18 45 10 34Z','ffc365',2)+
    face('d65c21','M18 39 43 23 50 28 43 42 43 52 23 53Z')+
    face('ff9942','M18 39 35 35 30 48 23 52Z')+
    knuckle(11,12)+knuckle(21,6)+knuckle(32,5)+knuckle(43,10)+
    face('c04d21','M8 22 15 17 35 23 33 29 22 31 27 39 17 45 9 35Z','67252a',1.6)+
    face('ff9c43','M8 22 15 17 35 23 31 28 17 26 9 35Z')+
    face('ffe193','M8 22 15 17 35 23 17 21Z')+
    face('5d3542','M15 47 48 40 51 53 18 61Z','ffca5c',1.8)+
    face('926242','M16 48 36 44 32 57 18 60Z')+
    line('ffe69c','M17 50 48 43M19 58 49 51',1.6)+
    diamond(33,50,6,7,'ff8121','ffcb55')+diamond(33,50,3,4,'fff0a4')
}

function vitality(){
  return face('892348','M32 57 8 34 5 21 12 11 22 9 32 16 42 9 52 11 59 21 56 34Z','ff967c',1.8)+
    paired(
      face('fe4852','M6 21 12 11 22 10 32 17 32 29 18 35Z')+
      face('ff7771','M6 21 12 11 22 10 32 17 19 17Z')+
      face('ce2544','M6 21 19 17 15 29Z')+
      face('fa3144','M8 34 15 29 32 38 32 56Z')+
      face('992346','M8 34 15 29 32 56Z')+
      face('f2aa50','M3 31 12 40 18 42 26 54 12 49 7 43 13 45Z','ffda89')
    )+
    face('c5193e','M32 17 45 17 32 38 19 17Z')+
    face('ffede0','M32 15 35 26 47 29 35 33 32 46 29 33 17 29 29 26Z')+
    sparkle(17,15,5,'ffffff')
}

function endurance(){
  return paired(
    face('318357','M13 18 8 35 16 47 12 36 24 47 26 57 12 51 4 39 8 40 4 30Z','82cf72')+
    face('bdd962','M4 39 12 46 26 57 12 51Z')+
    line('aff891','M13 20 8 32 16 46 24 54')
  )+
    face('139478','M33 4 49 4 35 25 49 23 21 60 28 36 15 38Z','bdffd8',1.8)+
    face('68e766','M33 4 49 4 28 29 15 38Z')+
    face('d8ff81','M33 4 39 4 15 38Z')+
    face('77f48c','M28 29 49 23 21 60Z')+
    face('edffbe','M28 29 49 23 33 33 21 60 28 36 15 38Z')+
    sparkle(39,7,6,'ffffff')
}

const palette = {
  gold:[gold(),'ffae15'], potions:[potions(),'f1243a'], ore:[ore(),'7caadd'],
  fiber:[fiber(),'c1642b'], herbs:[herbs(),'75c72b'], rare:[rare(),'af4bff',.64],
  sword:[sword(),'81ceff'], armor:[armor(),'a2d2ff'],
  crescent:[crescent(),'ff7507',.76], dash:[dash(),'0ae3da',.69], quake:[quake(),'b019ff',.77],
  strength:[strength(),'f66111',.43], vitality:[vitality(),'ef2949',.47], endurance:[endurance(),'4fef88',.43]
}
let serial=0
export function art(id){
  if(!Object.hasOwn(palette,id))return ''
  const [shape,hue,intensity=.3]=palette[id]
  const gid='nervana-art-'+(++serial)
  return `<svg class="art" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="none" stroke-linejoin="round" stroke-linecap="round">
<defs><radialGradient id="${gid}"><stop stop-color="#${hue}" stop-opacity="${intensity}"/><stop offset=".55" stop-color="#${hue}" stop-opacity="${intensity*.47}"/><stop offset="1" stop-color="#${hue}" stop-opacity="0"/></radialGradient></defs>
<circle cx="32" cy="32" r="32" fill="url(#${gid})"/>${shape}</svg>`
}
