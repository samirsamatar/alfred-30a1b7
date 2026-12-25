// Opens the two sealed files with the dashboard key (kept on this device only), then starts the app.
(async()=>{
  const $=i=>document.getElementById(i),b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),enc=new TextEncoder(),dec=new TextDecoder();
  const get=async f=>{const r=await fetch(f,{cache:'no-store'});if(!r.ok)throw Error(f);return r.json()};
  const passKey=async(pass,e)=>crypto.subtle.deriveKey({name:'PBKDF2',salt:b64(e.salt),iterations:e.iter||250000,hash:'SHA-256'},await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},false,['decrypt']);
  const open=async(key,e)=>crypto.subtle.decrypt({name:'AES-GCM',iv:b64(e.iv)},key,b64(e.ct));
  const keep=k=>{try{localStorage.setItem('alfred_key',k)}catch{}};
  let pass=null;const m=location.hash.match(/k=([^&]+)/);
  if(m){pass=decodeURIComponent(m[1]);history.replaceState(null,'',location.pathname+location.search)}else try{pass=localStorage.getItem('alfred_key')}catch{}
  const readData=async p=>{const d=await get('data.json');return d.enc?JSON.parse(dec.decode(await open(await passKey(p,d.enc),d.enc))):d};
  async function unlock(p){
    const [data,keys,sealed]=await Promise.all([readData(p),get('keys.json'),get('private.json')]);
    const raw=await open(await passKey(p,keys),keys),ck=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
    const token=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array([...enc.encode('alfred-sync-token|'),...new Uint8Array(raw)])))].map(b=>b.toString(16).padStart(2,'0')).join('');
    window.DATA=data;window.PRIV=JSON.parse(dec.decode(await open(ck,sealed)));window.PLACES=PRIV.places;window.VAULT={ck,token,reload:()=>readData(p)};keep(p);
  }
  const load=s=>new Promise((ok,no)=>{const e=document.createElement('script');e.src=s;e.onload=ok;e.onerror=no;document.body.append(e)});
  const start=async()=>{$('lock').hidden=true;document.body.classList.add('ready');for(const s of['store.js','map.js','app.js','money.js'])await load(s+'?v=4')};
  const ask=t=>{$('boot').remove();$('lock').hidden=false;$('lockMsg').textContent=t||'';$('lockKey').focus()};
  $('lockForm').onsubmit=async e=>{e.preventDefault();const p=$('lockKey').value.trim();if(!p)return;$('lockMsg').textContent='Opening';try{await unlock(p);start()}catch(x){$('lockMsg').textContent=x.name==='OperationError'?"That key didn't fit, sir.":'I could not load your data. Try again.'}};
  if(pass)try{await unlock(pass);return start()}catch(e){return ask(e.name==='OperationError'?"That key didn't fit, sir.":'I could not load your data. Check your connection and try again.')}
  ask();
})();
