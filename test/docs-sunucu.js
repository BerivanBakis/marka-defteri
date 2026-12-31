// Yalnızca test için: docs klasörünü olduğu gibi sunar.
const http=require('http'),fs=require('fs'),p=require('path'),k=p.join(__dirname,'..','docs');
const T={'.js':'text/javascript','.html':'text/html','.png':'image/png','.json':'application/json','.webmanifest':'application/manifest+json'};
http.createServer((q,r)=>{const u=q.url.split('?')[0],f=p.join(k,u==='/'?'index.html':p.basename(u));if(!fs.existsSync(f)){r.statusCode=404;return r.end()}
r.setHeader('content-type',T[p.extname(f)]+(f.endsWith('.png')?'':'; charset=utf-8'));r.setHeader('cache-control','no-store');r.end(fs.readFileSync(f))}).listen(4174);
