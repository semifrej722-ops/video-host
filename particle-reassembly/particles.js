'use strict';
const editorial = "from dataclasses import dataclass\nfrom math import cos, sin, pi\nimport numpy as np\n\n# 让分散的粒子保持自己的速度与相位\nFRAME_RATE = 30\nPARTICLE_COUNT = 26000\nICE_LIGHT = (207, 237, 249)\nFLOOR_TINT = (124, 169, 247)\n\n\ndef heart_outline(theta):\n    # 爱心轮廓，保留顶部的凹口\n    x = 16 * sin(theta) ** 3\n    y = (13 * cos(theta) - 5 * cos(2 * theta)\n         - 2 * cos(3 * theta) - cos(4 * theta))\n    return x, y\n\n\ndef seed_positions(count, generator):\n    phase = generator.uniform(0, 2 * pi, count)\n    spread = np.sqrt(generator.random(count))\n    edge = heart_outline(phase)\n    positions = align_to_heart(edge, spread)\n    return positions, phase\n\n\ndef evolve(points, target, time, phase):\n    # 相位偏移：让颗粒不同时到达\n    fall = noise_field(points, time)\n    curl = rotate_in_plane(fall, phase)\n    offset = curl * (1.0 - target.strength)\n\n    pull = target.xyz - points.xyz\n    points.velocity += pull * target.stiffness\n    points.velocity += offset\n    points.velocity *= 0.91\n    points.xyz += points.velocity\n    return points.xyz\n\n\ndef split_clusters(points, energy):\n    # 细点先散开，碎片微微滞后\n    field = local_gradient(points.xyz)\n    mask = field > (0.66 - energy * 0.32)\n    shards = points.xyz[mask]\n    return shards, mask\n\n\n@dataclass\nclass ParticlePass:\n    position: np.ndarray\n    phase: np.ndarray\n    radius: np.ndarray\n    depth: np.ndarray\n\n    def draw(self, canvas, palette, exposure):\n        for z in depth_bins(self.depth):\n            paint_group(canvas, self.position[z],\n                        self.radius[z], palette[z], exposure)\n\n\ndef project_floor(x, z, fov):\n    # 低视角下，近处的碎屑更疏、更大\n    scale = 1.0 / (fov + z)\n    return x * scale, z * scale\n\n\nif __name__ == \"__main__\":\n    # 三层粒子共享同一条时间线\n    frame_times = np.arange(0.0, 10.4, 1 / FRAME_RATE)\n    pass_order = (\"floor\", \"current\", \"heart\")\n    render_sequence(frame_times, pass_order)\n";
const W=1360,H=765;
const canvas=document.querySelector('#scene'), ctx=canvas.getContext('2d',{alpha:false});
const hit=document.querySelector('#stage-hit'), hint=document.querySelector('#hint');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=(k,min=0,max=1)=>Math.min(max,Math.max(min,k));
const smooth=k=>{k=clamp(k);return k*k*(3-2*k)};
const lerp=(a,b,k)=>a+(b-a)*k;
let state=53917;
const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
const norm=()=>((rand()+rand()+rand()+rand())-2)*1.72;
function layer(w,h){const el=document.createElement('canvas');el.width=w;el.height=h;return el}
const ink='#212528';
const codeLayer=layer(850,1590);
function color(word){return /^(from|import|def|return|if|class|in|for|as)$/.test(word)?'#a58075':/^["']/.test(word)?'#8f9e80':/^\d|^[A-Z_]+$/.test(word)?'#81a49f':'#979d9c'}
{
  const c=codeLayer.getContext('2d'); c.fillStyle=ink;c.fillRect(0,0,850,1590);
  c.fillStyle='#1f2327';c.fillRect(0,0,64,1590);
  for(const x of [64,91,117,144,170]){c.fillStyle=x===64?'#292e31':'#252a2d';c.fillRect(x,0,1,1590)}
  const lines=editorial.split('\n');
  c.font='11px ui-monospace, monospace'; c.textBaseline='top';
  for(let i=0;i<lines.length;i++){
    const y=10+i*18; const trim=lines[i].trimStart();let x=69+(lines[i].length-trim.length)*6.62;
    c.fillStyle='#495055';c.fillText(String(i+13).padStart(3),16,y);
    if(trim.startsWith('#')){c.fillStyle='#737b76';c.fillText(trim,x,y);continue}
    for(const token of trim.match(/"[^"]*"|\w+|[^\w]/g)||[]){c.fillStyle=color(token);c.fillText(token,x,y);x+=c.measureText(token).width}
  }
  c.globalCompositeOperation='destination-in';
  const gradient=c.createLinearGradient(420,0,810,0);gradient.addColorStop(0,'#000');gradient.addColorStop(.68,'#0005');gradient.addColorStop(1,'#0000');c.fillStyle=gradient;c.fillRect(0,0,850,1590);
}
const floorPalette=['#638cde','#6e99e9','#78a4f2','#86b1fc','#9ac1fa'];
const funnelPalette=['#7292d0','#809ad0','#a4bcdf','#c6def3','#e4f6ff'];
const heartPalette=['#9dbac9','#b1d5e4','#c4e6f1','#d9f1fb','#e0f5fc'];
function atlas(palette,shape){
  const a=layer(120,72),g=a.getContext('2d');
  for(let color=0;color<5;color++)for(let design=0;design<3;design++){
    const x=12+24*color,y=12+24*design;
    const glow=shape==='spark'?g.createRadialGradient(x,y,0,x,y,11):null;
    if(glow){glow.addColorStop(0,'#fff');glow.addColorStop(.25,palette[color]);glow.addColorStop(1,'#7fbaff00');g.fillStyle=glow;g.fillRect(x-11,y-11,22,22)}
    g.fillStyle=palette[color];g.beginPath();
    if(shape==='dot'||shape==='spark'){g.ellipse(x,y,shape==='dot'?9:3,(shape==='dot'?8:3)-design*.43,0,0,6.284)}
    else{
      for(let j=0;j<7;j++){const a0=6.283*j/7, r=7.5+2.45*Math.sin(j*3.19+design*2.63);
        const vx=x+Math.cos(a0+design*.9)*r,vy=y+Math.sin(a0+design*.9)*r*(shape==='floor'?.65:1);
        j?g.lineTo(vx,vy):g.moveTo(vx,vy);
      }g.closePath();
    }
    g.fill();
  }return a
}
const dots=atlas(heartPalette,'dot'), flecks=atlas(heartPalette,'chip'), falling=atlas(funnelPalette,'chip'), specks=atlas(funnelPalette,'dot'), glows=atlas(funnelPalette,'spark'), rubble=atlas(floorPalette,'floor');
function draw(g,img,c,variant,x,y,r){
  g.drawImage(img,c*24,variant*24,24,24,x-r,y-r,r*2,r*2);
}
const outline=Array.from({length:500},(_,i)=>{
  const a=i*2*Math.PI/500;
  return [Math.sin(a)**3,-(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))/16];
});
function inside(x,y){
  let ok=false;
  for(let i=0,j=outline.length-1;i<outline.length;j=i++){
    const [a,b]=outline[i],[c,d]=outline[j];
    if((b>y)!=(d>y)&&x<(c-a)*(y-b)/(d-b)+a)ok=!ok;
  }return ok;
}
const heart=[], stream=[];
const isMobile=matchMedia('(pointer: coarse)').matches||innerWidth<650;
for(let i=0;i<(isMobile?6400:10500);i++){
  let x,y;
  if(rand()<.13){[x,y]=outline[Math.floor(rand()*outline.length)];const s=.965+rand()*.04;x*=s;y*=s}
  else{do{x=rand()*2-1;y=rand()*1.7-.85}while(!inside(x,y))}
  const arm=rand(), swirl=rand(), angle=x<0?-1:1;
  const far=rand(), cascade=rand(), flow=rand(), clump=norm(), phase=rand()*6.283;
  const size=Math.min(4,1+(rand()*4|0));
  heart.push({
    x,y, arm,swirl,angle,far,cascade,flow,clump,phase, color:size,variant:rand()*3|0,
    dx:norm(),dy:norm(),q:rand(),r:rand(),f:rand(),cl:rand(),
    endX:angle*(132+209*arm)+clump*30,
    endY:252+Math.pow(cascade,1.22)*353,
    delay:clamp(.30*flow+.15*(1-y)-.135*Math.abs(x),0,.46)
  });
}
for(let i=0;i<(isMobile?2200:3800);i++){
  stream.push({a:rand()*6.283,k:rand(),speed:.07+rand()*.15,depth:rand(),q:rand(),r:rand(),cl:rand(),flare:rand()>.991,variant:rand()*3|0,spread:Math.max(0,norm())})
}
const bedLayer=layer(W,150),bg=bedLayer.getContext('2d');
for(let i=0;i<(isMobile?7200:9800);i++){
  const u=rand()*2-1, v=rand();
  const gap=Math.exp(-1*((v-(.49-.23*Math.exp(-u*u*7)+.11*Math.sin(u*8)))/(.055+.071*(1-Math.abs(u))))**2)*Math.exp(-u*u*1.5);
  if(rand()<gap*.83)continue;
  const x=850+u*(305+108*v), y=21+105*v+5*Math.sin(u*4)+norm()*2.1;
  const item={x,y,r:1.05+rand()**1.32*(3.6+1.35*v),c:Math.min(4,rand()*4.38|0),p:rand()*3|0};
  draw(bg,rubble,item.c,item.p,x,y,item.r);
}
// Clock controls background animation only. The pointer owns the shape's state.
function frame(t,burst){
  const cx=850+(motion.matches?0:6*Math.sin(t*.67));
  const bloom=Math.sin(Math.PI*burst);
  const strength=.66+.3*bloom+.15*burst;
  ctx.fillStyle=ink;ctx.fillRect(0,0,W,H);
  const scroll=Math.min(820,14+820*smooth((t-1.4)/8));
  ctx.drawImage(codeLayer,0,-scroll);
  ctx.fillStyle='#2c3136';ctx.fillRect(877,0,1,H);ctx.fillRect(5,4,W-10,1);
  ctx.fillStyle='#537eb6';ctx.fillRect(6,4,157,2);
  if(t>6.86){ctx.fillStyle='#282d34';ctx.fillRect(6,547,W-12,13);}
  ctx.globalAlpha=.90+.10*burst;ctx.drawImage(bedLayer,cx-850,554);ctx.globalAlpha=1;
  for(const k of stream){
    const z=(k.k+t*k.speed)%1;
    if(k.q>strength*(.65+.3*bloom)||z<.02||z>.99)continue;
    const theta=k.a+z*2.25+t*(.5+.56*k.depth);
    const belly=(70+30*Math.sin(z*Math.PI)**2+14*Math.cos(z*14-t*2.2)+44*z*z)*(Math.sqrt(k.depth)+.08);
    const spread=k.spread*(1-smooth(Math.abs(z-.66)/.5))*lerp(59,115,bloom);
    const x=cx+Math.cos(theta)*(belly+spread)+17*Math.sin(z*7.5+t*1.7);
    const y=574-z*448+Math.sin(theta+3*z)*(5+17*k.depth);
    const r=(.73+4.1*k.r**4+.74*k.r**14);const c=Math.min(4,Math.floor((k.cl*.62+z*.48)*5));
    draw(ctx,k.flare?glows:burst>.14?falling:specks,c,k.variant,x,y,k.flare?r*2.4:r);
  }
  // Staggered curved paths. Each bright fleck keeps its identity when motion reverses.
  const s0=.885+(motion.matches?0:.013*Math.sin(t*2.15));
  for(const k of heart){
    const hx=k.x,hy=k.y;
    const p=smooth((burst-k.delay)/(1-k.delay));
    // The image is hollow when assembled, with a brighter lower rim and two distinct lobes.
    const face=.28+.24*smooth((hy+.10)/.83)+.16*k.cl;
    if(k.q>face+.21*Math.sin(p*Math.PI))continue;
    const sx=cx+hx*199*s0*(1+.33*smooth((hy-.12)/.67));
    const sy=109+(hy-.26*smooth((hy-.35)/.72))*119*s0;
    const arch=Math.sin(Math.PI*p), swirl=Math.sin(k.phase+t*.78)*p;
    const edge=1-Math.min(1,Math.abs(hx));
    const ox=k.angle*(46+119*k.swirl)*(1-.20*edge);
    const oy=-(33+113*k.arm)+k.clump*28;
    const tx=cx+k.endX+swirl*(8+19*k.swirl);
    const ty=k.endY+swirl*9;
    const x=lerp(sx,tx,p)+arch*ox
           +arch*(10*Math.sin(hy*28+hx*20-t*1.25)+6*Math.sin(hy*41+hx*30));
    const y=lerp(sy,ty,p)+arch*oy+arch*10*Math.sin(hx*31+hy*19+t*.8);
    if(y<-9||y>H)continue;
    const boundary=.6+.4*Math.sin(31*hx+26*hy+k.phase);
    const size=(.73+2.38*k.r**2.12+2.1*arch*boundary*k.f)*(1-.35*p);
    const ice=p>.68&&k.cascade>.48;
    draw(ctx,ice?falling:arch>.28&&k.cl<.69?flecks:dots,k.color,k.variant,x,y,size);
  }
}
let elapsed=0, progress=0, target=0, from=0, age=0, duration=0, prev=null, raf=0;
function request(){if(!raf&&!document.hidden)raf=requestAnimationFrame(step)}
function step(now){
  raf=0;if(document.hidden)return;
  const dt=prev===null?0:Math.min(.06,(now-prev)/1000);prev=now;
  if(!motion.matches)elapsed+=dt;
  if(age<duration){
    age=Math.min(duration,age+dt);
    progress=lerp(from,target,smooth(age/duration));
  }
  frame(elapsed,progress);
  if(age>=duration)canvas.dataset.phase=target?'scattered':'heart';
  if(!motion.matches||age<duration)request();else prev=null;
}
function interact(){
  target=1-target;from=progress;age=0;
  const full=target?1.95:2.25;
  duration=motion.matches?.23:(.26+(full-.26)*Math.abs(target-from));
  canvas.dataset.phase=target?'scattering':'gathering';
  hit.setAttribute('aria-pressed',String(Boolean(target)));
  hint.textContent=target?'再点右侧粒子，让爱心聚回来':'点击右侧爱心，让粒子散开';
  request();
}
function resize(){
  const ratio=Math.min(1.55,devicePixelRatio||1);
  const w=Math.min(1920,Math.max(640,Math.round(canvas.clientWidth*ratio)));
  const h=Math.round(w*H/W);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  ctx.setTransform(w/W,0,0,h/H,0,0);frame(elapsed,progress);
}
hit.addEventListener('click',interact);
document.addEventListener('visibilitychange',()=>{prev=null;if(!document.hidden)request();});
motion.addEventListener('change',()=>{prev=null;request();});
const watch=new ResizeObserver(resize);watch.observe(canvas);
resize();canvas.dataset.phase='heart';if(!motion.matches)request();
