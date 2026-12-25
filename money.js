// Money tab. money.json holds totals only, locked with a code that lives on this device and on Samir's Mac, never online.
window.Money=(()=>{
const {$,esc,eur,ease,toast,iso,today,plus,ofIso,daysTo}=UI;
const num=v=>Number.isFinite(+v)?+v:0,cash=n=>(Math.round(n)<0?'\u2212':'')+eur(Math.abs(n)),WK=52/12,LK='alfred_money',b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),enc=new TextEncoder();
let D=null,wants=false,note='',raw='';
const code=()=>{try{return localStorage.getItem(LK)||''}catch{return''}},clean=s=>s.toUpperCase().replace(/[^0-9A-Z]/g,'').replace(/O/g,'0').replace(/[IL]/g,'1');
async function unlock(f,secret){
  const base=await crypto.subtle.importKey('raw',enc.encode(secret),'PBKDF2',false,['deriveBits']),k=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt:b64(f.salt),iterations:f.iter,hash:'SHA-256'},base,512)),iv=b64(f.iv),ct=b64(f.ct);
  const mk=await crypto.subtle.importKey('raw',k.slice(32),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  if(!await crypto.subtle.verify('HMAC',mk,b64(f.mac),new Uint8Array([...enc.encode('alfred-money-1'),...b64(f.salt),...iv,...ct])))return null;
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-CBC',iv},await crypto.subtle.importKey('raw',k.slice(0,32),'AES-CBC',false,['decrypt']),ct)))}
async function load(typed){
  try{const r=await fetch('money.json',{cache:'no-store'});if(r.status===404){note='Your Mac has not sent any totals yet.';return money()}if(!r.ok)throw 0;const t=await r.text(),c=typed||code();
    if(D&&t===raw)return true;
    if(!c){if(!wants){wants=true;note='Enter your money code once. This device remembers it.'}return money()}
    const d=await unlock(JSON.parse(t),c);
    if(!d){if(D)return;wants=true;note=typed?"That code didn't fit, sir.":'The code changed. Enter the new one.';return money()}
    raw=t;D=d;wants=false;try{localStorage.setItem(LK,c)}catch{}money();return true
  }catch{if(!D){note='I could not load your totals. Check your connection and try again.';money()}}}
// one clean picture of the numbers
function books(){const now=D||{},row=r=>({in:num(r?.in),out:num(r?.out),sav:num(r?.sav),inv:num(r?.inv)});
  const M=[];const ks=Object.keys(now.months||{}).filter(k=>/^\d{4}-\d{2}$/.test(k)).sort(),cur=today().slice(0,7);if(ks.length)for(let d=ofIso(ks[0]+'-01');iso(d).slice(0,7)<=cur;d=new Date(d.getFullYear(),d.getMonth()+1,1)){const k=iso(d).slice(0,7);M.push({k,d,cur:k===cur,...row(now.months[k])})}
  const W=[],ws=Object.keys(now.weeks||{}).filter(k=>/^\d{4}-\d{2}-\d{2}$/.test(k)).sort();if(ws.length)for(let d=ofIso(ws[0]);iso(d)<=today();d=plus(d,7))W.push({d,...row(now.weeks[iso(d)])});
  const full=M.filter(m=>!m.cur),l3=full.slice(-3),avg=f=>l3.length?l3.reduce((a,m)=>a+f(m),0)/l3.length:0;
  const sav=now.savBal!=null?num(now.savBal):null,inv=now.invBal!=null?num(now.invBal):null;
  return{linked:!!now.at,at:num(now.at),until:/^\d{4}-\d{2}-\d{2}$/.test(now.until||'')?now.until:'',bank:now.at?num(now.bank):null,sav,inv,fund:now.invBal!=null&&/^\d{4}-\d{2}-\d{2}$/.test(now.fund?.d||'')?{n:num(now.fund.n),p:num(now.fund.p),d:now.fund.d}:null,M:M.slice(-12),W:W.slice(-13),full,n:l3.length,in:avg(m=>m.in),out:avg(m=>m.out),moved:avg(m=>m.sav+m.inv),net:avg(m=>m.sav)}}
const tens=n=>Math.floor(n/10)*10;
// plain sums on the totals, most urgent first
function moves(b){const l=[],left=b.in-b.out,have=(b.bank||0)+(b.sav||0);if(!b.n||b.out<=0)return l;const per=b.n>1?`the last ${b.n} full months`:'last month';
  if(left<0)l.push([cash(-left),'Close the gap each month',`Over ${per}, ${cash(b.out)} a month went out and ${cash(b.in)} came in. That is ${cash(-left/WK)} a week to spend less or earn more.`]);
  if(b.net<=-20)l.push([cash(-b.net),'Stop savings paying the bills',`Over ${per}, this much a month came back out of savings on balance. It hides the gap until the savings run out.`]);
  const extra=tens((left-Math.max(0,b.moved))*.7);if(left>0&&extra>=20)l.push([cash(extra),'Move it the day after payday',`You keep about ${cash(left)} a month, but ${b.moved>=1?'only '+cash(b.moved):'nothing'} gets moved out of your current account. A standing order to savings takes it away before you can spend it.`]);
  if(b.bank!=null&&have<b.out*3){const gap=b.out*3-have;l.push([cash(gap),'Fill a three month buffer',`${b.sav==null?'Rabobank alone covers':'Rabobank and savings together cover'} ${(have/b.out).toFixed(1)} months of what goes out.${left>0?` At your pace the rest takes ${Math.ceil(gap/left)} month${Math.ceil(gap/left)===1?'':'s'}.`:' Closing the gap comes first.'}`])}
  const f=b.full,last=f[f.length-1],old=f.slice(-4,-1);if(old.length===3){const was=old.reduce((a,m)=>a+m.out,0)/3;if(was>0&&last.out>was*1.08)l.push([cash(last.out-was),'Bring spending back to normal',`${last.d.toLocaleDateString('en-GB',{month:'long'})} cost ${cash(last.out)}. The three months before it averaged ${cash(was)}.`])}
  l.push(['€700','Sell one more site',`One Dolcessi site pays for ${(700/(b.out/WK)).toFixed(1)} weeks of everything that goes out.`]);
  l.push([cash(b.out*.05*12),'Take 5% off what goes out',`That is ${cash(b.out*.05/WK)} a week less, and this much more after a year without earning anything extra.`]);
  return l.slice(0,3)}
const nice=m=>{const p=10**Math.floor(Math.log10(Math.max(m,1)));return[1,1.2,1.6,2,2.4,3,4,5,6,8,10].map(x=>x*p).find(x=>x>=m)};
const colm=(x,w,y0,y1,c)=>{const h=Math.abs(y1-y0),r=Math.min(4,h,w/2),s=y1<y0?1:-1;return h<.5?'':`<path fill="${c}" d="M${x} ${y0}V${y1+s*r}Q${x} ${y1} ${x+r} ${y1}H${x+w-r}Q${x+w} ${y1} ${x+w} ${y1+s*r}V${y0}Z"/>`};
// bars: one group per period. Every bar's numbers also sit in the tooltip.
function plot(svg,rows,ser,name,tip,skip){const w=svg.clientWidth,h=svg.clientHeight;if(!w||!rows.length)return;svg.setAttribute('viewBox',`0 0 ${w} ${h}`);const vals=rows.flatMap(r=>ser.map(s=>s[0](r))),top=nice(Math.max(...vals,1)),low=Math.min(...vals)<0?nice(-Math.min(...vals)):0,T=12,B=h-28,L=54,y=v=>T+(top-v)/(top+low)*(B-T),bw=(w-L)/rows.length,one=Math.min(24,(bw*.68-2*(ser.length-1))/ser.length),grid=[...new Set(low?[top,0,-low]:[top,top/2,0])];
  svg.innerHTML=grid.map(v=>`<line x1="${L}" x2="${w}" y1="${y(v)}" y2="${y(v)}" stroke="rgba(255,255,255,${v?.07:.22})"/><text x="0" y="${y(v)+4}">${cash(v)}</text>`).join('')+rows.map((r,i)=>{const x=L+i*bw,x0=x+(bw-one*ser.length-2*(ser.length-1))/2,t=tip(r);return`<rect class="hit" data-i="${i}" tabindex="0" role="img" aria-label="${esc(t.join(', '))}" x="${x}" y="0" width="${bw}" height="${h}" rx="10"/><g pointer-events="none">${ser.map((s,j)=>{const v=s[0](r);return colm(x0+j*(one+2),one,y(0),y(v),s[1](v))}).join('')}${(rows.length-1-i)%skip(bw)?'':`<text x="${x+bw/2}" y="${h-6}" text-anchor="middle">${name(r)}</text>`}</g>`}).join('');
  const box=svg.nextElementSibling,show=e=>{const i=e.target.dataset?.i;if(i==null)return box.classList.remove('on');const t=tip(rows[i]);box.innerHTML=t.map((q,j)=>j?`<span style="display:block">${esc(q)}</span>`:`<b>${esc(q)}</b>`).join('');box.style.left=Math.max(80,Math.min(w-80,L+(+i+.5)*bw))+'px';box.style.bottom=h-20+'px';box.classList.add('on')};svg.onpointermove=svg.onfocusin=show;svg.onpointerleave=svg.onfocusout=()=>box.classList.remove('on')}
const kDraw=()=>{const b=books(),mo=d=>d.toLocaleDateString('en-GB',{month:'short'});
  plot($('kMon'),b.M,[[r=>r.in,()=>'#e0bd78'],[r=>r.out,()=>'#8f8e93']],r=>mo(r.d),r=>[r.d.toLocaleDateString('en-GB',{month:'long',year:'numeric'})+(r.cur?', so far':''),`In ${cash(r.in)}`,`Out ${cash(r.out)}`,`Left ${cash(r.in-r.out)}`],w=>w<34?2:1);
  plot($('kWeek'),b.W,[[r=>r.in-r.out,v=>v<0?'#8f8e93':'#e0bd78']],r=>r.d.getDate()+' '+mo(r.d),r=>['Week of '+r.d.getDate()+' '+mo(r.d),`Left ${cash(r.in-r.out)}`,`In ${cash(r.in)}`,`Out ${cash(r.out)}`],w=>Math.ceil(52/w))};
function money(){const b=books(),left=b.in-b.out,cur=b.M.find(m=>m.cur),last=b.full[b.full.length-1],day=t=>new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'long'}),stale=b.linked&&Date.now()-b.at>3*864e5,end=b.until?daysTo(...b.until.split('-').map(Number)):99;
  $('kWhen').textContent=b.n?(b.n>1?`Average of the last ${b.n} full months`:'Last full month'):b.linked?'Rabobank is linked':'Your cashflow';document.querySelectorAll('#money [data-open]').forEach(e=>e.hidden=!b.linked);$('kForm').hidden=!wants;$('kNote').hidden=b.linked&&!stale&&end>14;
  $('kHead').textContent=b.n?(Math.round(left)>=0?`You keep about ${cash(left)} a month`:`${cash(-left)} more goes out than comes in, each month`):b.linked?'Your first full month is still filling up':wants?'Your totals are locked':'No totals yet';
  $('kFacts').innerHTML=[cur&&[cash(cur.in),'in this month'],cur&&[cash(cur.out),'out this month'],last&&[cash(last.out),'out last month']].filter(Boolean).map(f=>`<span><b>${f[0]}</b><small>${f[1]}</small></span>`).join('');
  $('kNoteT').textContent=!b.linked?(note||'Loading'):end<0?'The Rabobank approval ran out. Ask Claude to link it again.':end<=14?`The Rabobank approval runs out in ${end} day${end===1?'':'s'}. Ask Claude to link it again before then.`:`Last updated ${day(b.at)}. The daily update has not run since.`;
  $('kMonC').hidden=!b.M.length;$('kWeekC').hidden=!b.W.length;$('kWeekC').parentNode.classList.toggle('solo',!b.W.length);
  $('kTab').innerHTML='<tr><th>Month</th><th>In</th><th>Out</th><th>Left</th></tr>'+[...b.M].reverse().map(m=>`<tr><td>${m.d.toLocaleDateString('en-GB',{month:'short',year:'numeric'})}${m.cur?', so far':''}</td><td>${cash(m.in)}</td><td>${cash(m.out)}</td><td>${cash(m.in-m.out)}</td></tr>`).join('');
  const own=[['Rabobank',b.bank,'#e0bd78',b.bank==null?'':'Updated '+day(b.at)],['Savings',b.sav,'#f5f4f1',b.sav==null?'Tell Claude the balance':'Moves from Rabobank added'],['DEGIRO',b.inv,'#8f8e93',b.fund?`${b.fund.n} shares at €${b.fund.p.toFixed(2)}, ${ofIso(b.fund.d).toLocaleDateString('en-GB',{day:'numeric',month:'long'})}`:b.inv==null?'Tell Claude the value':'']],all=own.reduce((a,o)=>a+(o[1]||0),0),pos=own.reduce((a,o)=>a+Math.max(0,o[1]||0),0);
  ease($('kAll'),all,cash);$('kSeg').innerHTML=pos?own.filter(o=>o[1]>0).map(o=>`<i style="width:${o[1]/pos*100}%;background:${o[2]}"></i>`).join(''):'<i style="width:100%;background:rgba(255,255,255,.08)"></i>';
  $('kOwn').innerHTML=own.map(o=>`<div class="own"><i style="background:${o[2]}"></i><span>${o[0]}<small>${o[3]}</small></span><b>${o[1]==null?'':cash(o[1])}</b></div>`).join('');
  const mv=moves(b);$('kMvC').hidden=!mv.length;$('kMoves').innerHTML=mv.map(m=>`<div class="card mv"><div class="huge g">${m[0]}</div><h3>${m[1]}</h3><p class="s">${m[2]}</p></div>`).join('');kDraw()}
$('kForm').onsubmit=async e=>{e.preventDefault();const c=clean($('kCode').value);if(!c)return $('kCode').focus();if(c.length!==20){note='The code has 20 letters and numbers. This one has '+c.length+'.';return money()}note='Opening';money();if(await load(c)){$('kCode').value='';toast('Open. This device remembers the code')}};
const ro=new ResizeObserver(kDraw);ro.observe($('kMon'));ro.observe($('kWeek'));
money();load();addEventListener('visibilitychange',()=>document.visibilityState==='visible'&&load());setInterval(load,1800000,'');
return{load:()=>load()}})();
