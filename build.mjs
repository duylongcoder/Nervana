import {build} from 'esbuild'
import {readFileSync as read,writeFileSync as write} from 'node:fs'
const file=path=>read(path,'utf8')
const js=await build({entryPoints:['src/main.js'],bundle:true,write:false,minify:true,target:'es2020',format:'iife',legalComments:'none',define:{__TEST__:String(process.argv.includes('--test'))}})
const css=file('src/ui.css')+file('src/panels.css')
const fonts=[['cinzel',500],['lora',500],['be-vietnam-pro',400],['be-vietnam-pro',600]]
const fontCSS=fonts.flatMap(([family,weight])=>(family==='cinzel'?['latin']:['latin','vietnamese']).map(sub=>{
  const data=read('node_modules/@fontsource/'+family+'/files/'+family+'-'+sub+'-'+weight+'-normal.woff2').toString('base64')
  return '@font-face{font-family:'+family+';font-weight:'+weight+';src:url(data:font/woff2;base64,'+data+') format("woff2");'+(sub==='vietnamese'?'unicode-range:U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01B0,U+0300-0301,U+0303-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB;':'')+'}'
})).join('')
const art=read('assets/forest.png').toString('base64')
const licenses=['three',...new Set(fonts.map(f=>'@fontsource/'+f[0]))].map(pkg=>file('node_modules/'+pkg+'/LICENSE')).join('\n')
const html=file('src/shell.html').replace('/* CSS */',()=>fontCSS+css.replace('forest.png','data:image/png;base64,'+art)).replace('/* JS */',()=>js.outputFiles[0].text.replaceAll('</script','<\\/script'))+'\n<!--\n'+licenses+'\n-->'
const name=process.argv.includes('--test')?'test-output/Test.html':'Nervana.html'
write(name,html)
console.log(name, (Buffer.byteLength(html)/1048576).toFixed(2)+' MiB')
