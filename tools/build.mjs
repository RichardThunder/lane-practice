import {build} from 'esbuild'
import {readFileSync as read,writeFileSync,mkdirSync,renameSync} from 'node:fs'
const {version}=JSON.parse(read('package.json'))
const {outputFiles:[out]}=await build({entryPoints:['src/main.js'],bundle:true,minify:true,format:'iife',target:'es2021',write:false,define:{VERSION:JSON.stringify(version),FOLEY:JSON.stringify(read('assets/foley.pcm').toString('base64'))}})
const html=read('src/index.html','utf8').replace('/*STYLE*/',()=>read('src/style.css','utf8').replace('SHEET','data:image/png;base64,'+read('assets/sheet.png').toString('base64'))).replace('/*GAME*/',()=>out.text.replaceAll('</script','<\\/script'))
mkdirSync('dist',{recursive:true})
writeFileSync('dist/next.html',html)
renameSync('dist/next.html','dist/index.html')
console.log('Built dist/index.html v'+version)
