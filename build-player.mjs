import {build} from 'esbuild'
import {readFileSync as read,writeFileSync as write} from 'node:fs'
const source=path=>read(path,'utf8')
const file='Nervana-Player.html'
const bundle=await build({entryPoints:['src/hero/view.js'],bundle:true,write:false,minify:true,target:'es2020',format:'iife',legalComments:'none'})
const crest=source('src/shell.html').match(/<svg class="crest"[\s\S]*?<\/svg>/)[0]
const fonts=['cinzel','be-vietnam-pro']
const css=fonts.flatMap(f=>(f==='cinzel'?['latin']:['latin','vietnamese']).map(lang=>{
  const data=read('node_modules/@fontsource/'+f+'/files/'+f+'-'+lang+'-'+(f==='cinzel'?500:400)+'-normal.woff2').toString('base64')
  return `@font-face{font-family:'${f}';src:url(data:font/woff2;base64,${data}) format('woff2');${lang==='vietnamese'?'unicode-range:U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9;':''}}`
})).join('')
const licenses=['three',...fonts.map(n=>'@fontsource/'+n)].map(pkg=>source('node_modules/'+pkg+'/LICENSE')).join('\n')
write(file,source('src/hero/view.html').replace('/* fonts */',()=>css).replace('<!-- crest -->',()=>crest)
  .replace('/* JS */',()=>bundle.outputFiles[0].text.replaceAll('</script','<\\/script'))+'\n<!--\n'+licenses+'\n-->')
console.log(file)
