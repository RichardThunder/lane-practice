import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
createServer(async(req,res)=>{
 if(req.url.split('?')[0]!=='/'&&req.url!=='/index.html'){res.writeHead(404);res.end();return}
 try{const page=await readFile('dist/lane-practice.html').catch(()=>readFile('dist/index.html'));res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});res.end(page)}
 catch{res.writeHead(503);res.end('Build in progress')}
}).listen(4781,'127.0.0.1',()=>console.log('http://127.0.0.1:4781'))
