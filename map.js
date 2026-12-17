// Street map, pins and walking routes. Units: 1e-5 degree (about 1.11 m); X is squeezed by cos(latitude).
const KX=.6107, MPU=1.113, still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const MapView=(()=>{
  const cv=document.getElementById('map'),cx=cv.getContext('2d'),base=document.createElement('canvas'),bx=base.getContext('2d');
  let W=0,H=0,D=1,v={x:5540,y:-5560,z:.3},bv=null,paths=[],graph=null,fly=null,dirty=true,route=null,prog=0,walker=null,pings=[],filter=null,stops=[],done={},hover=-1,onTap=()=>{},onHover=()=>{},vis=false,moved=0,walkId=0;
  PLACES.forEach(p=>{p.X=p.x*KX;p.Y=-p.y});
  const scr=(X,Y)=>[(X-v.x)*v.z+W/2,(Y-v.y)*v.z+H/2], clampZ=z=>Math.max(.06,Math.min(2.2,z));
  // how much of the canvas the side panel covers
  const pad=()=>innerWidth>1000?374:0;

  async function load(){
    const R=await (await fetch('roads.json')).json();
    const id=new Map(),NX=[],NY=[],adj=[],ED=[];
    const node=(x,y)=>{const k=x*1e5+y;let i=id.get(k);if(i===undefined){i=NX.length;id.set(k,i);NX.push(x*KX);NY.push(-y);adj.push([])}return i};
    R.forEach((cls,c)=>{const p=new Path2D();
      for(const r of cls){let x=r[0],y=r[1],len=0;const pts=[x*KX,-y];p.moveTo(pts[0],pts[1]);const a=c&&node(x,y);
        for(let i=2;i<r.length;i+=2){const X0=x*KX,Y0=-y;x+=r[i];y+=r[i+1];const X=x*KX,Y=-y;len+=Math.hypot(X-X0,Y-Y0);pts.push(X,Y);p.lineTo(X,Y)}
        if(c){const b=node(x,y);adj[a].push([b,len,pts,0]);adj[b].push([a,len,pts,1]);ED.push([a,b,len,pts])}}
      paths[c]=p});
    // keep only the biggest connected piece for snapping
    const comp=new Int32Array(NX.length).fill(-1);let best=-1,bn=0,n=0;
    for(let s=0;s<NX.length;s++)if(comp[s]<0){let c=0,st=[s];comp[s]=n;while(st.length){const a=st.pop();c++;for(const e of adj[a])if(comp[e[0]]<0){comp[e[0]]=n;st.push(e[0])}}if(c>bn){bn=c;best=n}n++}
    graph={adj,ED:ED.filter(e=>comp[e[0]]===best)};dirty=true;
  }
  // nearest point on any street: which edge, where on it, and how far to both its ends
  function snap(p){if(p.at)return p.at;let m=1e18,o;for(const e of graph.ED){const q=e[3];for(let i=0;i<q.length-2;i+=2){const dx=q[i+2]-q[i],dy=q[i+3]-q[i+1],k=Math.max(0,Math.min(1,((p.X-q[i])*dx+(p.Y-q[i+1])*dy)/(dx*dx+dy*dy||1))),x=q[i]+dx*k,y=q[i+1]+dy*k,d=(x-p.X)**2+(y-p.Y)**2;if(d<m){m=d;o={e,i,x,y}}}}
    const q=o.e[3],A=[[o.x,o.y]],B=[[o.x,o.y]];for(let i=o.i;i>=0;i-=2)A.push([q[i],q[i+1]]);for(let i=o.i+2;i<q.length;i+=2)B.push([q[i],q[i+1]]);const L=l=>l.reduce((s,p,i)=>i?s+Math.hypot(p[0]-l[i-1][0],p[1]-l[i-1][1]):0,0);return p.at={e:o.e,a:o.e[0],b:o.e[1],A,B,la:L(A),lb:L(B),x:o.x,y:o.y}}
  function dijkstra(S,T){
    if(S.e===T.e)return{d:Math.hypot(S.x-T.x,S.y-T.y),pts:[[S.x,S.y],[T.x,T.y]]};
    const {adj}=graph,dist=new Map(),prev=new Map(),heap=[],left=new Set([T.a,T.b]),fin=new Set();
    const push=e=>{let i=heap.push(e)-1;while(i){const p=(i-1)>>1;if(heap[p][0]<=heap[i][0])break;[heap[p],heap[i]]=[heap[i],heap[p]];i=p}};
    const pop=()=>{const t=heap[0],l=heap.pop();if(heap.length){heap[0]=l;let i=0;for(;;){let c=2*i+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1][0]<heap[c][0])c++;if(heap[i][0]<=heap[c][0])break;[heap[c],heap[i]]=[heap[i],heap[c]];i=c}}return t};
    for(const [n,l] of [[S.a,S.la],[S.b,S.lb]])if(!(dist.get(n)<=l)){dist.set(n,l);push([l,n])}
    while(heap.length&&left.size){const [d,a]=pop();if(fin.has(a))continue;fin.add(a);left.delete(a);for(const e of adj[a]){const nd=d+e[1],o=dist.get(e[0]);if(o===undefined||nd<o){dist.set(e[0],nd);prev.set(e[0],[a,e]);push([nd,e[0]])}}}
    const da=(dist.get(T.a)??1e9)+T.la,db=(dist.get(T.b)??1e9)+T.lb,end=da<db?T.a:T.b,pts=[];let n=end;
    while(prev.has(n)){const [a,e]=prev.get(n),q=e[2],seg=[];for(let i=0;i<q.length;i+=2)seg.push([q[i],q[i+1]]);if(!e[3])seg.reverse();pts.push(...seg);n=a}
    pts.reverse();const tail=end===T.a?T.A:T.B;return{d:Math.min(da,db),pts:[...(n===S.a?S.A:S.B),...pts,...tail.slice().reverse()]}}
  // legs between every pair, shortest order by trying all (up to 8 stops) or nearest-next
  const legCache=new Map();
  function leg(a,b){const k=a+'>'+b;if(!legCache.has(k)){const A=PLACES[a],B=PLACES[b];let r;if(graph)r=dijkstra(snap(A),snap(B));else r={d:Math.hypot(A.X-B.X,A.Y-B.Y)*1.3,pts:[]};r.pts=[[A.X,A.Y],...r.pts,[B.X,B.Y]];if(!graph)return r;legCache.set(k,r)}return legCache.get(k)}
  // Best order: least walking, while arriving inside each place's good hours where that is possible.
  const win=p=>{if(p.w===undefined){const q=/(\d+):(\d\d) to (\d+):(\d\d)/.exec(p.t||'');p.w=q?[+q[1]*60+ +q[2],+q[3]*60+ +q[4]]:null}return p.w},STAY=15;
  const off=(i,t)=>{const w=win(PLACES[i]);return w?Math.max(0,w[0]-t,t-w[1]):0},mins=(a,b)=>Math.round(leg(a,b).d*MPU/80);
  function best(ids,start){const opts=start?[start]:[14*60,14*60+30,15*60,15*60+30,13*60+30,13*60];let m=1e9,o={ids,start:opts[0]};
    if(ids.length>8){const a=[ids[0]],l=ids.slice(1);while(l.length){l.sort((x,y)=>mins(a.at(-1),x)-mins(a.at(-1),y));a.push(l.shift())}return{ids:a,start:opts[0]}}
    for(const s of opts){const rec=(p,l,t,c)=>{if(c>=m)return;if(!l.length){m=c;o={ids:p,start:s};return}l.forEach((x,i)=>{const w=p.length?mins(p.at(-1),x):0,at=t+w;rec([...p,x],l.filter((_,j)=>j!==i),at+STAY,c+w+.035*w*l.length+.12*Math.min(90,off(x,at)))})};rec([],ids,s,opts.indexOf(s)*.01)}return o}
  function setRoute(ids,keep){stops=ids;const legs=ids.slice(1).map((b,i)=>leg(ids[i],b)),pts=[],marks=[0];let t=0,cum=[];
    legs.forEach(l=>{l.pts.forEach(p=>{if(pts.length)t+=Math.hypot(p[0]-pts.at(-1)[0],p[1]-pts.at(-1)[1]);pts.push(p);cum.push(t)});marks.push(t)});
    route={pts,cum,marks,total:t};if(!keep)prog=still?1:0;walker=walker&&Math.min(walker,t);
    return legs.map(l=>l.d*MPU)}
  function at(d){const {pts,cum}=route;if(!pts.length)return null;let lo=0,hi=cum.length-1;while(lo<hi){const m=(lo+hi)>>1;cum[m]<d?lo=m+1:hi=m}if(!lo)return pts[0];const f=(d-cum[lo-1])/((cum[lo]-cum[lo-1])||1);return[pts[lo-1][0]+(pts[lo][0]-pts[lo-1][0])*f,pts[lo-1][1]+(pts[lo][1]-pts[lo-1][1])*f]}

  const COL=['#2b2b30','#4a4a50','#3c3c42','#303035','#1f1f23'],BW=[1.4,1.5,1.1,.75,.5],ZW=[8,9,7.5,6.5,2.2];
  function drawBase(){const M=1.5,w=W*M,h=H*M;if(base.width!==Math.round(w*D)||base.height!==Math.round(h*D)){base.width=Math.round(w*D);base.height=Math.round(h*D)}
    bx.setTransform(1,0,0,1,0,0);bx.fillStyle='#0e0e10';bx.fillRect(0,0,base.width,base.height);
    bx.setTransform(D*v.z,0,0,D*v.z,D*(w/2-v.x*v.z),D*(h/2-v.y*v.z));bx.lineCap=bx.lineJoin='round';
    for(const c of [4,3,2,0,1]){if(!paths[c]||(c===4&&v.z<.24))continue;bx.strokeStyle=COL[c];bx.lineWidth=Math.max(BW[c],ZW[c]*v.z)/v.z;bx.stroke(paths[c])}
    bv={...v};dirty=false}
  const LBL=[['Centrum',489,737],['Jordaan',4881,3755],['De Pijp',4893,3535],['Oost',4925,3605],['West',4866,3745],['Zuid',4872,3475],['Noord',4915,3935],['Het IJ',4897,3845,1],['Amstel',4907,3570,1],['Bos en Lommer',4851,3775],['Vondelpark',4869,3580]].map(l=>l[0]==='Centrum'?['Centrum',4894,3722]:l);
  let last=0;
  function frame(t){requestAnimationFrame(frame);if(!vis||!W)return;const dt=Math.min(50,t-last);last=t;
    if(fly){const k=still?1:Math.min(1,(t-fly.t)/fly.ms),e=k<.5?4*k**3:1-(-2*k+2)**3/2;v.z=fly.a.z*(fly.b.z/fly.a.z)**e;v.x=fly.a.x+(fly.b.x-fly.a.x)*e;v.y=fly.a.y+(fly.b.y-fly.a.y)*e;if(k===1){fly=null;moved=0}else moved=t}
    const same=bv&&bv.x===v.x&&bv.y===v.y&&bv.z===v.z;
    if(dirty||!bv||(!same&&t-moved>110))drawBase();
    cx.setTransform(D,0,0,D,0,0);cx.fillStyle='#0e0e10';cx.fillRect(0,0,W,H);
    const s=v.z/bv.z,w=base.width/D*s,h=base.height/D*s;cx.drawImage(base,W/2+(bv.x-v.x)*v.z-w/2,H/2+(bv.y-v.y)*v.z-h/2,w,h);
    cx.textAlign='center';cx.textBaseline='middle';
    for(const [n,a,b,wtr] of LBL){const [x,y]=scr((a/1000-4.8)*1e5*KX,-(b/10000+52-52.3+ (0))*1e5);if(x<0||x>W||y<0||y>H)continue;cx.font=`${wtr?'italic ':''}500 ${wtr?14:15}px Geist,sans-serif`;cx.lineWidth=5;cx.strokeStyle='rgba(14,14,16,.85)';cx.strokeText(n,x,y);cx.fillStyle=wtr?'#6f7a86':'#85848a';cx.fillText(n,x,y)}
    if(route&&route.pts.length>1){prog=Math.min(1,prog+dt/1700);const end=route.total*(1-(1-prog)**3);cx.beginPath();for(let i=0;i<route.pts.length&&route.cum[i]<=end;i++)cx.lineTo(...scr(...route.pts[i]));const tip=at(end);cx.lineTo(...scr(...tip));cx.lineJoin=cx.lineCap='round';
      cx.strokeStyle='rgba(224,189,120,.14)';cx.lineWidth=16;cx.stroke();cx.strokeStyle='#e0bd78';cx.lineWidth=4;cx.stroke();
      if(prog===1){cx.fillStyle='#f3dcab';let nx=46;const L=route.total*v.z;for(let d=nx;d<L-24;d+=92){const p=at(d/v.z),q=at((d+3)/v.z);if(!p||!q)continue;const [x,y]=scr(...p);if(stops.some(i=>{const z=scr(PLACES[i].X,PLACES[i].Y);return Math.hypot(z[0]-x,z[1]-y)<26}))continue;cx.save();cx.translate(x,y);cx.rotate(Math.atan2(q[1]-p[1],q[0]-p[0]));cx.beginPath();cx.moveTo(9,0);cx.lineTo(-6,-7.5);cx.lineTo(-3,0);cx.lineTo(-6,7.5);cx.closePath();cx.lineWidth=3;cx.strokeStyle='#0e0e10';cx.stroke();cx.fill();cx.restore()}}
      if(prog===1&&!still&&walker===null){for(let k=0;k<3;k++){const p=at((t/14+k*route.total/3)%route.total);if(p){cx.beginPath();cx.arc(...scr(...p),3,0,7);cx.fillStyle='#fff';cx.fill()}}}}
    const r0=Math.max(3.5,Math.min(7,v.z*13));
    PLACES.forEach((p,i)=>{if(stops.includes(i))return;const dimmed=filter&&!filter(p);const [x,y]=scr(p.X,p.Y);if(x<-20||x>W+20||y<-20||y>H+20)return;
      cx.globalAlpha=dimmed?.16:1;cx.beginPath();cx.arc(x,y,hover===i?r0+3:r0,0,7);if(p.s==='F'&&!done[p.n]){cx.fillStyle='#0e0e10';cx.fill();cx.strokeStyle='#a9a8a5';cx.lineWidth=1.6;cx.stroke()}else{cx.fillStyle=done[p.n]==='booked'?'#e0bd78':'#f5f4f1';cx.fill()}cx.globalAlpha=1});
    stops.forEach((i,n)=>{const p=PLACES[i],[x,y]=scr(p.X,p.Y),o=done[p.n];if(!o&&!still){const k=(t/2400+n*.17)%1;cx.beginPath();cx.arc(x,y,14+k*20,0,7);cx.strokeStyle=`rgba(224,189,120,${.45*(1-k)})`;cx.lineWidth=1.5;cx.stroke()}
      cx.beginPath();cx.arc(x,y,hover===i?17:14,0,7);cx.fillStyle=o&&o!=='booked'?'#39393d':'#e0bd78';cx.fill();cx.lineWidth=3;cx.strokeStyle='#0e0e10';cx.stroke();cx.fillStyle=o&&o!=='booked'?'#f5f4f1':'#17130a';cx.font='600 14px Geist,sans-serif';cx.fillText(n+1,x,y+.5)});
    pings=pings.filter(q=>t-q.t<4200);for(const q of pings){const [x,y]=scr(q.p.X,q.p.Y);for(let k=0;k<3;k++){const e=(t-q.t)/1400-k*.35;if(e<0||e>1.6)continue;const f=Math.min(1,e);cx.beginPath();cx.arc(x,y,10+f*90,0,7);cx.strokeStyle=`rgba(255,255,255,${.8*(1-f)})`;cx.lineWidth=2;cx.stroke()}}
    if(walker!==null&&route){const p=at(walker);if(p){const [x,y]=scr(...p);cx.beginPath();cx.arc(x,y,19,0,7);cx.fillStyle='rgba(255,255,255,.18)';cx.fill();cx.beginPath();cx.arc(x,y,8,0,7);cx.fillStyle='#fff';cx.fill();cx.lineWidth=3;cx.strokeStyle='#0a0a0b';cx.stroke()}}
  }
  function size(){const r=cv.getBoundingClientRect();if(!r.width)return;W=r.width;H=r.height;D=Math.min(2,devicePixelRatio||1);cv.width=W*D;cv.height=H*D;dirty=true}
  new ResizeObserver(size).observe(cv);
  function to(x,y,z,ms=1100){z=clampZ(z);fly={t:performance.now(),ms,a:{...v},b:{x:x+pad()/2/z,y,z}}}
  function fit(list,ms){if(!list.length)return;const X=list.map(p=>p.X),Y=list.map(p=>p.Y),a=Math.min(...X),b=Math.max(...X),c=Math.min(...Y),d=Math.max(...Y);to((a+b)/2,(c+d)/2-20/v.z*0,Math.min((W-pad()-110)/Math.max(b-a,120),(H-190)/Math.max(d-c,120),1.3),ms)}
  const zoomAt=(x,y,f)=>{fly=null;const z=clampZ(v.z*f),X=(x-W/2)/v.z+v.x,Y=(y-H/2)/v.z+v.y;v={z,x:X-(x-W/2)/z,y:Y-(y-H/2)/z};moved=performance.now()};
  const hit=(x,y)=>{let b=-1,m=22;PLACES.forEach((p,i)=>{if(filter&&!filter(p)&&!stops.includes(i))return;const [a,c]=scr(p.X,p.Y),d=Math.hypot(a-x,c-y)-(stops.includes(i)?6:0);if(d<m){m=d;b=i}});return b};
  const ptr=new Map();let start=null,pinch=0;const xy=e=>{const r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
  cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);ptr.set(e.pointerId,xy(e));start=ptr.size===1?xy(e):null;pinch=0;fly=null});
  cv.addEventListener('pointermove',e=>{const p=xy(e),o=ptr.get(e.pointerId);if(!o){hover=hit(...p);cv.style.cursor=hover>=0?'pointer':'';onHover(hover,hover>=0?scr(PLACES[hover].X,PLACES[hover].Y):null);return}
    if(ptr.size===2){ptr.set(e.pointerId,p);const [a,b]=[...ptr.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)zoomAt((a[0]+b[0])/2,(a[1]+b[1])/2,d/pinch);pinch=d;return}
    if(start&&Math.hypot(p[0]-start[0],p[1]-start[1])<5)return;start=null;cv.classList.add('drag');onHover(-1);v.x-=(p[0]-o[0])/v.z;v.y-=(p[1]-o[1])/v.z;ptr.set(e.pointerId,p);moved=performance.now()});
  const up=e=>{ptr.delete(e.pointerId);cv.classList.remove('drag');if(start&&e.type==='pointerup'){const i=hit(...start);if(i>=0)onTap(i)}start=null};
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);cv.addEventListener('pointerleave',()=>{hover=-1;onHover(-1)});
  cv.addEventListener('wheel',e=>{e.preventDefault();zoomAt(...xy(e),Math.exp(-e.deltaY*(e.ctrlKey?.012:.0022)))},{passive:false});
  cv.addEventListener('keydown',e=>{const k={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(k){e.preventDefault();v.x+=k[0]*80/v.z;v.y+=k[1]*80/v.z;moved=performance.now()}else if(e.key==='+'||e.key==='=')zoomAt(W/2,H/2,1.4);else if(e.key==='-')zoomAt(W/2,H/2,.7)});
  requestAnimationFrame(frame);
  return{load,setRoute,best,off,fit,to,zoom:f=>zoomAt((W-pad())/2,H/2,f),ping:p=>pings.push({p,t:performance.now()}),show:b=>{vis=b;if(b)size()},
    set filter(f){filter=f},set done(d){done=d},set onTap(f){onTap=f},set onHover(f){onHover=f},
    walk(n){const run=walkId=(walkId||0)+1;if(n===null){walker=null;return}const a=walker??0,b=route.marks[n]??0,t0=performance.now(),ms=still?1:1500;const st=t=>{if(run!==walkId)return;const k=Math.min(1,(t-t0)/ms);walker=a+(b-a)*(k<.5?2*k*k:1-(-2*k+2)**2/2);if(k<1)requestAnimationFrame(st)};requestAnimationFrame(st)}}
})();
