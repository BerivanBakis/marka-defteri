// Yalnızca test için: uygulamayı bellekteki sahte veritabanıyla açar.
const http=require('http'),fs=require('fs'),p=require('path'),k=p.join(__dirname,'..','marka-defteri');
http.createServer((q,r)=>{const u=q.url.split('?')[0];
 if(u==='/sahte.js'){r.setHeader('content-type','text/javascript; charset=utf-8');return r.end(fs.readFileSync(p.join(__dirname,'sahte.js')))}
 const f=p.join(k,u==='/'?'index.html':p.basename(u)); if(!fs.existsSync(f)){r.statusCode=404;return r.end()}
 let t=fs.readFileSync(f,'utf8'); if(u==='/')t=t.replace('<script src="hesap.js">','<script src="/sahte.js"></script><script src="hesap.js">');
 r.setHeader('content-type',(f.endsWith('.js')?'text/javascript':'text/html')+'; charset=utf-8');r.setHeader('cache-control','no-store');r.end(t)}).listen(4173);
