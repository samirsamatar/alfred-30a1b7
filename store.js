// What Samir ticks and types. Saved on this device at once; synced through a small sealed mailbox when PRIV.sync is set.
// The mailbox only ever holds encrypted text. Newest change wins, item by item.
const Store=(()=>{
  const COLS=['goals','days','notes','fund','doors','checks','tdone'],LK='alfred-store-1',subs=[];
  let all={},rev=0,mode=PRIV.sync?'wait':'local',busy=false,dirty=false,timer;
  const b64=u=>{let s='';new Uint8Array(u).forEach(b=>s+=String.fromCharCode(b));return btoa(s)},un=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),clone=o=>JSON.parse(JSON.stringify(o));
  const tell=c=>subs.forEach(f=>f(c)),state=m=>{if(m!==mode){mode=m;tell('status')}},keep=()=>{try{localStorage.setItem(LK,JSON.stringify({all,rev}))}catch{}};
  const deep=(a,b)=>{for(const k in b)a[k]=b[k]&&typeof b[k]==='object'&&!Array.isArray(b[k])?deep({...(a[k]||{})},b[k]):b[k];return a};
  function merge(other){const hit=new Set();for(const c of COLS){all[c]=all[c]||{};for(const [id,o] of Object.entries(other[c]||{})){const m=all[c][id];
      if(!m){all[c][id]=o;hit.add(c)}else if(o.t!==m.t){const [old,neu]=o.t>m.t?[m,o]:[o,m],v=c==='days'&&old.v&&neu.v?{...neu.v,done:{...old.v.done,...neu.v.done}}:neu.v;all[c][id]={...neu,v};hit.add(c)}}}
    return hit}
  async function call(body){const r=await fetch(PRIV.sync,{method:body?'PUT':'GET',cache:'no-store',headers:{Authorization:'Bearer '+VAULT.token,...(body?{'Content-Type':'application/json'}:{})},body:body&&JSON.stringify(body)});if(!r.ok&&r.status!==409)throw Error(r.status);return{clash:r.status===409,...await r.json()}}
  async function take(box){if(!box.blob||box.rev===rev)return;const e=JSON.parse(box.blob),o=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:un(e.iv)},VAULT.ck,un(e.ct))));rev=box.rev;const before=JSON.stringify(o);merge(o).forEach(tell);if(JSON.stringify(all)!==before)dirty=dirty||COLS.some(c=>Object.entries(all[c]||{}).some(([id,m])=>!(o[c]?.[id]?.t>=m.t)));keep()}
  async function sync(){if(!PRIV.sync||busy)return;busy=true;try{await take(await call());for(let n=0;dirty&&n<4;n++){dirty=false;const iv=crypto.getRandomValues(new Uint8Array(12)),ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},VAULT.ck,new TextEncoder().encode(JSON.stringify(all))),r=await call({rev,blob:JSON.stringify({iv:b64(iv),ct:b64(ct)})});if(r.clash){dirty=true;await take(r);dirty=true}else rev=r.rev}keep();state('sync')}catch{dirty=true;state('off')}busy=false;if(dirty&&mode==='sync')soon()}
  const soon=()=>{clearTimeout(timer);timer=setTimeout(sync,500)};
  function write(c,id,v){all[c]=all[c]||{};all[c][id]={v,t:Math.max(Date.now(),(all[c][id]?.t||0)+1)};dirty=true;keep();tell(c);soon()}
  function start(){try{const s=JSON.parse(localStorage.getItem(LK)||'{}');all=s.all||{};rev=0}catch{}
    COLS.forEach(c=>all[c]=all[c]||{});for(const [c,o] of Object.entries(PRIV.seed))for(const [id,v] of Object.entries(o))if(!all[c][id])all[c][id]={v,t:1};
    tell('status');COLS.forEach(tell);sync();addEventListener('visibilitychange',()=>document.visibilityState==='visible'?sync():dirty&&sync());addEventListener('online',sync);setInterval(()=>document.visibilityState==='visible'&&sync(),15000)}
  const get=c=>{const o={};for(const [id,m] of Object.entries(all[c]||{}))if(m.v)o[id]=m.v;return o};
  return{start,put:(c,id,patch)=>write(c,id,deep(clone(all[c]?.[id]?.v||{}),patch)),del:(c,id)=>write(c,id,null),id:()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6),on:f=>subs.push(f),get,list:(c,s)=>Object.entries(get(c)).map(([id,v])=>({id,...v})).sort(s||((a,b)=>(a.at||a.o||0)-(b.at||b.o||0))),get mode(){return mode}}
})();
