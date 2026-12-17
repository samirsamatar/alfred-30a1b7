// Alfred: a sphere of points. Idle it breathes, speaking it ripples, listening it carries light electric shocks.
const Orb={loud:0,speak:0,listen:0,think:0,zap:0,mode:'idle',shock(n=1){this.zap=Math.min(1,this.zap+n)},ripple(){this.loud=1}};
function makeOrb(cv,n,gold,sp,main){
  const c=cv.getContext('2d'),still=matchMedia('(prefers-reduced-motion:reduce)').matches,P=[...Array(n)].map((_,i)=>{const y=1-2*(i+.5)/n,r=Math.sqrt(1-y*y),a=i*2.39996;return[Math.cos(a)*r,y,Math.sin(a)*r,i%gold===0,Math.random()*6.3]});
  let w=0,h=0,arcs=[],next=0,spin=0,last=0;
  const size=()=>{const D=Math.min(2,devicePixelRatio||1);w=cv.clientWidth;h=cv.clientHeight;cv.width=w*D;cv.height=h*D;c.setTransform(D,0,0,D,0,0)};
  const rnd=(a=1)=>(Math.random()-.5)*2*a;
  // an arc follows the surface between two points on the side facing us
  function arc(){const a=Math.random()*6.283,q=.15+Math.random()*.75,A=[Math.cos(a)*q,Math.sin(a)*q],b=a+rnd(1.3),q2=.2+Math.random()*.75,B=[Math.cos(b)*q2,Math.sin(b)*q2],pts=[],m=11;for(let i=0;i<=m;i++){const t=i/m,j=Math.sin(t*Math.PI)*.085,x=A[0]+(B[0]-A[0])*t+rnd(j),y=A[1]+(B[1]-A[1])*t+rnd(j),z=Math.sqrt(Math.max(0,1-x*x-y*y));pts.push([x*(1+z*.04),y*(1+z*.04)])}return pts}
  return t=>{if(!cv.offsetParent)return;if(cv.clientWidth!==w||cv.clientHeight!==h)size();const dt=Math.min(60,t-last);last=t;
    c.clearRect(0,0,w,h);const R=Math.min(w,h)*(main?.385:.36),O=main?Orb:{loud:0,speak:0,listen:0,think:0,zap:0};spin+=dt*sp*(1+O.think*7);
    const env=main&&O.level!=null?.18+1.15*O.level:.5+.5*Math.abs(Math.sin(t*.0057)*Math.sin(t*.0171+1)),k=still?0:Math.max(main?O.loud:.12,O.speak*env),el=O.listen*(.22+.78*O.zap),cs=Math.cos(spin),sn=Math.sin(spin),ct=Math.cos(.35),st=Math.sin(.35);
    if(!still&&el>.02&&t>next){arcs=[...Array(el>.55?3:el>.3?2:1)].map(arc);next=t+45+Math.random()*(el>.5?55:190)}else if(el<=.02)arcs=[];
    for(const [x,y,z,g,s] of P){const X=x*cs+z*sn,Z=z*cs-x*sn,Y=y*ct-Z*st,Q=Z*ct+y*st,f=(Q+1)/2,p=.75+.35*f;
      let r=R*(1+.03*Math.sin(t*.0011+y*5+x*3)+k*.11*Math.sin(t*.012+y*9)),a=.1+.9*f*f,e=0;
      if(el>.02&&!still){r*=1+el*.012*Math.sin(t*.06+s*9);if(Q>0)for(const q of arcs)for(let i=1;i<q.length;i+=2){const d=(q[i][0]-X)**2+(q[i][1]-Y)**2;if(d<.016)e=Math.max(e,1-d/.016)}}
      c.globalAlpha=Math.min(1,a+e*.5);c.fillStyle=g?(O.think>.3?`hsl(40 ${62}% ${62+14*Math.sin(t*.008+s)}%)`:'#e0bd78'):'#f5f4f1';c.beginPath();c.arc(w/2+X*r*p,h/2+Y*r*p,((main?.7:.5)+f*(main?Math.max(1.1,R/105):.9))*(1+e*.7*el+(g?O.think*.5:0)),0,7);c.fill()}
    if(arcs.length){c.lineJoin=c.lineCap='round';for(const q of arcs){c.beginPath();q.forEach(p=>c.lineTo(w/2+p[0]*R*1.08,h/2+p[1]*R*1.08));c.globalAlpha=.07+.1*el;c.strokeStyle='#dfe9ff';c.lineWidth=7;c.stroke();c.globalAlpha=.25+.5*el;c.strokeStyle='#fff';c.lineWidth=1.1;c.stroke()}}
    c.globalAlpha=1}
}
