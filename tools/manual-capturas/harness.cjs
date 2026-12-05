// Servidor estático + Supabase simulado con datos de demostración para capturar pantallas del manual.
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const http=require('http'),fs=require('fs'),path=require('path');
const D=path.resolve(__dirname,'../../dist-e2e');
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.json':'application/json','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2'};
const srv=http.createServer((q,r)=>{let p=path.join(D,decodeURIComponent(q.url.split('?')[0]));if(!fs.existsSync(p)||fs.statSync(p).isDirectory())p=path.join(D,'index.html');r.writeHead(200,{'Content-Type':T[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(r)});
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt=sub=>`${b64({alg:'HS256',typ:'JWT'})}.${b64({sub,exp:Math.floor(Date.now()/1000)+7200,role:'authenticated'})}.x`;
module.exports={chromium,srv,jwt,start:()=>new Promise(r=>srv.listen(0,'127.0.0.1',()=>r(`http://127.0.0.1:${srv.address().port}/#`)))};
