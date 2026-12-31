{const M=new Map(),L=new Set(),S=d=>({id:d[0].split('/').pop(),exists:d[1]!==undefined,data:()=>d[1],metadata:{fromCache:false}});
const haber=()=>L.forEach(f=>f());window._M=M;window._kayit=[];
const db={doc:p=>{if(p.split('/').length%2)throw TypeError(p);return{set:async d=>{M.set(p,JSON.parse(JSON.stringify(d)));haber()},delete:async()=>{M.delete(p);haber()},onSnapshot:f=>{const g=()=>f(S([p,M.get(p)]));L.add(g);setTimeout(g,20)}}},
collection:c=>{if(!(c.split('/').length%2))throw TypeError(c);return{onSnapshot:f=>{const g=()=>f({docs:[...M].filter(x=>x[0].slice(0,x[0].lastIndexOf('/'))===c).map(S),metadata:{fromCache:false}});L.add(g);setTimeout(g,20)}}}};
window.claude={use:async n=>n==='db'?db:n==='downloads'?{save:async x=>{_kayit.push(x);return{status:'saved'}}}:null}}
