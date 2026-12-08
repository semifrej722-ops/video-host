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
let portrait=false, grainY=1;
function draw(g,img,c,variant,x,y,r){
  let ry=r;
  if(g===ctx&&portrait){
    const dx=x-850, ax=Math.abs(dx);
    x=859+Math.sign(dx)*(1.46*Math.min(162,ax)+.96*Math.max(0,ax-162));
    if(y<224)y=70+y*.49;
    else if(y<575)y=179.76+(y-224)*1.17;
    else y=590.43+(y-575)*.69;
    r*=1.34;ry=r*grainY;
  }
  g.drawImage(img,c*24,variant*24,24,24,x-r,y-ry,r*2,ry*2);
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
  const size=Math.min(4,1+(rand()*4|0)), turn=rand()*Math.PI*2;
  heart.push({
    x,y, arm,swirl,angle,far,cascade,flow,clump,phase, color:size,variant:rand()*3|0,
    dx:norm(),dy:norm(),q:rand(),r:rand(),f:rand(),cl:rand(),
    turn,endY:235+Math.pow(cascade,1.28)*370,
    spread: Math.pow(arm,.53)*(1+.13*clump),
    delay:clamp(.30*flow+.12*(1-y)+.145*Math.abs(x),0,.46)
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
function frame(t,burst,v=0){
  const cx=850+(motion.matches?0:6*Math.sin(t*.67));
  const bloom=Math.sin(Math.PI*burst);
  const strength=.62+.3*bloom+.10*burst;
  const kinetic=motion.matches?0:Math.min(1,Math.abs(v)*.55);
  ctx.fillStyle=ink;ctx.fillRect(0,0,W,H);
  const scroll=14+784*smooth((1-Math.cos(Math.PI*2*(t%29)/29))*.5);
  if(portrait){
    const fontScale=.64, srcW=(canvas.clientWidth*.40)/fontScale;
    const srcH=Math.min(codeLayer.height,canvas.clientHeight/fontScale);
    const y=Math.min(codeLayer.height-srcH,Math.floor(scroll*.41));
    const destW=srcW*fontScale*W/canvas.clientWidth;
    ctx.globalAlpha=.78;
    ctx.drawImage(codeLayer,0,y,srcW,srcH,0,0,destW,srcH*fontScale*H/canvas.clientHeight);
    ctx.globalAlpha=1;
    const fade=ctx.createLinearGradient(destW*.67,0,destW,0);
    fade.addColorStop(0,'#21252800');fade.addColorStop(1,ink);ctx.fillStyle=fade;
    ctx.fillRect(destW*.67,0,destW*.33+1,H);
  }else ctx.drawImage(codeLayer,0,-scroll);
  ctx.fillStyle='#2c3136';if(!portrait)ctx.fillRect(877,0,1,H);ctx.fillRect(5,4,W-10,1);
  ctx.fillStyle='#537eb6';ctx.fillRect(6,4,157,2);
  if(t>6.86&&!portrait){ctx.fillStyle='#282d34';ctx.fillRect(6,547,W-12,13);}
  ctx.globalAlpha=.90+.10*burst;if(portrait)ctx.drawImage(bedLayer,cx-850-20,578,1410,82);else ctx.drawImage(bedLayer,cx-850,554);ctx.globalAlpha=1;
  if(kinetic>.18){
    for(let i=0;i<9;i++){
      const phase=(t*(.55+(i%4)*.16)+i*.37)%1;
      const alpha=Math.max(0,Math.sin(phase*Math.PI*2))**4*.34*kinetic;
      if(alpha<.025)continue;
      ctx.globalAlpha=alpha;
      draw(ctx,glows,3,i%3,cx+(-221+i*54)+8*Math.sin(t*3+i),575+(i%3)*16,9+(i%3)*2.5);
    }
    ctx.globalAlpha=1;
  }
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
    // Frostlike facets, a thin bright rim, and dust retain individual paths.
    const face=.27+.22*smooth((hy+.10)/.83)+.15*k.cl;
    const arch=Math.sin(Math.PI*p);
    const reveal=face+.30*arch-k.q;
    if(reveal<.002)continue;
    const sx=cx+hx*199*s0*(1+.29*smooth((hy-.12)/.67));
    const sy=109+(hy-.245*smooth((hy-.35)/.72))*129*s0;
    const vortex=k.turn+p*(1.57+1.63*k.swirl)+.49*t*(.32+k.flow);
    const envelope=155+214*Math.exp(-((k.endY-330)/137)*((k.endY-330)/137));
    const tx=cx+k.spread*envelope*Math.sin(vortex)+k.clump*19;
    const ty=k.endY+Math.sin(vortex*.87+k.phase)*10;
    const ed=Math.abs(hx);
    const ox=k.angle*(61+134*k.swirl)*(.48+.52*ed);
    const oy=-(67+135*k.arm)+k.clump*24;
    const grainX=11*Math.sin(hy*28+hx*20-t*1.25)+6*Math.sin(hy*41+hx*30);
    const x=lerp(sx,tx,p)+arch*(ox+grainX);
    const y=lerp(sy,ty,p)+arch*(oy+10*Math.sin(hx*31+hy*19+t*.8));
    if(y<-9||y>H)continue;
    const smallness=(1-.24*p);
    const size=(.75+2.42*k.r**2.05+2.26*arch*k.f)*smallness;
    const ice=p>.51&&k.cascade>.46;
    if(reveal<.09)ctx.globalAlpha=.23+.77*smooth(reveal/.09);
    // Keep very short directional traces only on the quickest flakes.
    if(kinetic>.34&&arch>.34&&k.f>.988&&reveal>.10){
      ctx.globalAlpha=.17*kinetic;
      const direction=v<0?-1:1;
      draw(ctx,specks,k.color,k.variant,x-direction*(tx-sx)*.016,y-direction*(ty-sy)*.016,size*.84);
      ctx.globalAlpha=1;
    }
    draw(ctx,ice?falling:arch>.24&&k.cl<.68?flecks:dots,k.color,k.variant,x,y,size);
    if(reveal<.09)ctx.globalAlpha=1;
  }
}
let elapsed=0, progress=0, target=0, velocity=0, prev=null, raf=0;
function still(){return progress===target && velocity===0}
function integrate(dt){
  // Analytic critically damped spring. A reverse tap changes the destination,
  // never re-seeds the points or zeroes their midflight velocity.
  const w=motion.matches?27:target?4.1:3.75;
  const d=progress-target, m=velocity+w*d, decay=Math.exp(-w*dt);
  velocity=(velocity-w*m*dt)*decay;
  progress=clamp(target+(d+m*dt)*decay);
  if(Math.abs(progress-target)<.003&&Math.abs(velocity)<.012){progress=target;velocity=0}
}
function request(){if(!raf&&!document.hidden)raf=requestAnimationFrame(step)}
function step(now){
  raf=0;if(document.hidden)return;
  const dt=prev===null?0:Math.min(.06,(now-prev)/1000);prev=now;
  if(!motion.matches)elapsed+=dt;
  if(!still())integrate(dt);
  frame(elapsed,progress,velocity);
  if(still())canvas.dataset.phase=target?'scattered':'heart';
  if(!motion.matches||!still())request();else prev=null;
}
function interact(){
  target=1-target;
  canvas.dataset.phase=target?'scattering':'gathering';
  hit.setAttribute('aria-pressed',String(Boolean(target)));
  hint.classList.add('quiet');
  hint.textContent=target?'再点右侧粒子，让爱心聚回来':'点击右侧爱心，让粒子散开';
  request();
}
function resize(){
  const ratio=Math.min(1.55,devicePixelRatio||1);
  const width=Math.max(1,canvas.clientWidth),height=Math.max(1,canvas.clientHeight);
  const scale=Math.min(ratio,1920/Math.max(width,height));
  const w=Math.round(width*scale),h=Math.round(height*scale);
  portrait=width/height<1;grainY=clamp((w/W)/(h/H),.20,1);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  ctx.setTransform(w/W,0,0,h/H,0,0);frame(elapsed,progress);
}
hit.addEventListener('click',interact);
document.addEventListener('visibilitychange',()=>{prev=null;if(!document.hidden)request();});
motion.addEventListener('change',()=>{prev=null;request();});
const watch=new ResizeObserver(resize);watch.observe(canvas);
resize();canvas.dataset.phase='heart';if(!motion.matches)request();
setTimeout(()=>hint.classList.add('quiet'),4300);
