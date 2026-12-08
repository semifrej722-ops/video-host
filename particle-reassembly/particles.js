'use strict';
const editorial = "from dataclasses import dataclass\nfrom math import cos, sin, pi\nimport numpy as np\n\n# 让分散的粒子保持自己的速度与相位\nFRAME_RATE = 30\nPARTICLE_COUNT = 26000\nICE_LIGHT = (207, 237, 249)\nFLOOR_TINT = (124, 169, 247)\n\n\ndef heart_outline(theta):\n    # 爱心轮廓，保留顶部的凹口\n    x = 16 * sin(theta) ** 3\n    y = (13 * cos(theta) - 5 * cos(2 * theta)\n         - 2 * cos(3 * theta) - cos(4 * theta))\n    return x, y\n\n\ndef seed_positions(count, generator):\n    phase = generator.uniform(0, 2 * pi, count)\n    spread = np.sqrt(generator.random(count))\n    edge = heart_outline(phase)\n    positions = align_to_heart(edge, spread)\n    return positions, phase\n\n\ndef evolve(points, target, time, phase):\n    # 相位偏移：让颗粒不同时到达\n    fall = noise_field(points, time)\n    curl = rotate_in_plane(fall, phase)\n    offset = curl * (1.0 - target.strength)\n\n    pull = target.xyz - points.xyz\n    points.velocity += pull * target.stiffness\n    points.velocity += offset\n    points.velocity *= 0.91\n    points.xyz += points.velocity\n    return points.xyz\n\n\ndef split_clusters(points, energy):\n    # 细点先散开，碎片微微滞后\n    field = local_gradient(points.xyz)\n    mask = field > (0.66 - energy * 0.32)\n    shards = points.xyz[mask]\n    return shards, mask\n\n\n@dataclass\nclass ParticlePass:\n    position: np.ndarray\n    phase: np.ndarray\n    radius: np.ndarray\n    depth: np.ndarray\n\n    def draw(self, canvas, palette, exposure):\n        for z in depth_bins(self.depth):\n            paint_group(canvas, self.position[z],\n                        self.radius[z], palette[z], exposure)\n\n\ndef project_floor(x, z, fov):\n    # 低视角下，近处的碎屑更疏、更大\n    scale = 1.0 / (fov + z)\n    return x * scale, z * scale\n\n\nif __name__ == \"__main__\":\n    # 三层粒子共享同一条时间线\n    frame_times = np.arange(0.0, 10.4, 1 / FRAME_RATE)\n    pass_order = (\"floor\", \"current\", \"heart\")\n    render_sequence(frame_times, pass_order)\n";
const W=1360,H=765,LENGTH=10.4;
const canvas=document.querySelector('#scene'), ctx=canvas.getContext('2d',{alpha:false});
const $=s=>document.getElementById(s), play=$('play'),reset=$('reset'),seek=$('seek'),readout=$('time');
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
const heart=[], stream=[], bed=[];
const isMobile=matchMedia('(pointer: coarse)').matches||innerWidth<650;
for(let i=0;i<(isMobile?6400:10500);i++){
  let x,y;
  if(rand()<.13){[x,y]=outline[Math.floor(rand()*outline.length)];const s=.965+rand()*.04;x*=s;y*=s}
  else{do{x=rand()*2-1;y=rand()*1.7-.85}while(!inside(x,y))}
  heart.push({x,y,dx:norm(),dy:norm(),q:rand(),r:rand(),f:rand(),cl:rand(),color:Math.min(4,1+(rand()*4|0)),variant:rand()*3|0,phase:rand()*6.283});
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
  bed.push(item);draw(bg,rubble,item.c,item.p,x,y,item.r);
}
const keys=[
  [0,1.15,13,.66,.62],[.40,1.02,65,.43,.56],[1.04,.89,114,.045,.47],[1.53,1.03,101,.34,.66],
  [2.25,1.32,62,.81,.85],[3.24,1.46,52,1,.92],[4.34,1.39,70,.83,.93],[5.54,1.36,76,.92,.95],
  [6.48,1.23,90,.82,.88],[7.15,.97,84,.74,.83],[8.04,.98,100,.77,.87],[9.1,.95,94,.86,.85],[10.4,1.15,13,.66,.62]
];
function params(t){
  let i=0;while(i+1<keys.length-1&&t>keys[i+1][0])i++;
  const a=keys[i],b=keys[i+1],e=smooth((t-a[0])/(b[0]-a[0]));return a.slice(1).map((v,j)=>lerp(v,b[j+1],e));
}
function frame(t){
  let [size,cy,broken,strength]=params(t); const cx=850+11*Math.sin(t*.83);
  ctx.fillStyle=ink;ctx.fillRect(0,0,W,H);
  const scroll=Math.min(820,14+smooth((t-2.75)/1.18)*239+smooth((t-4.2)/1.45)*200+smooth((t-6.23)/.62)*410);
  ctx.drawImage(codeLayer,0,-scroll);
  ctx.fillStyle='#2c3136';ctx.fillRect(877,0,1,H);ctx.fillRect(5,4,W-10,1);
  ctx.fillStyle='#537eb6';ctx.fillRect(6,4,157,2);
  if(t>6.86){ctx.fillStyle='#282d34';ctx.fillRect(6,547,W-12,13);}
  ctx.globalAlpha=.84+.16*smooth((t-.74)/1.2);ctx.drawImage(bedLayer,cx-850,554);ctx.globalAlpha=1;
  for(const k of stream){
    const z=(k.k+t*k.speed)%1;
    if(k.q>strength*(.46+.54*smooth((t-1.8)/1.7))||z<.02||z>.99)continue;
    const theta=k.a+z*2.25+t*(.5+.56*k.depth);
    const belly=(70+30*Math.sin(z*Math.PI)**2+14*Math.cos(z*14-t*2.2)+44*z*z)*(Math.sqrt(k.depth)+.08);
    const spread=k.spread*(1-smooth(Math.abs(z-.66)/.5))*lerp(96,31,smooth((t-5.7)/1.2));
    const x=cx+Math.cos(theta)*(belly+spread)+17*Math.sin(z*7.5+t*1.7);
    const y=574-z*448+Math.sin(theta+3*z)*(5+17*k.depth);
    const r=(.73+4.1*k.r**4+.74*k.r**14);const c=Math.min(4,Math.floor((k.cl*.62+z*.48)*5));
    draw(ctx,k.flare?glows:t>2.03?falling:specks,c,k.variant,x,y,k.flare?r*2.4:r);
  }
  for(const k of heart){
    const hx=k.x,hy=k.y;
    const sh=Math.sin(18*hx+8*hy+1.1*t)*Math.sin(17*hy-9*hx-.83*t);
    const detail=Math.sin(42*hx+22*hy-1.55*t)*Math.cos(45*hy-8*hx+2.2*t);
    const tex=.55+.26*sh+.24*detail;
    const fracture=smooth((broken-.22)/.64), taper=1-smooth((hy-.40)/.63);
    const density=lerp(.30,.91,fracture)*(.40+.63*taper)+.20*tex;
    if(k.q>density) {
      if(k.q-density<.12&&fracture>.06){
        const pull=smooth((k.q-density)*8)*fracture;
        const x=cx+hx*199*size+pull*(k.dx*70+30*Math.sin(t*2+k.phase));
        const y=cy+hy*114*size+pull*(48+145*k.f);
        draw(ctx,specks,k.color,k.variant,x,y,.9+2.2*k.r);
      }
      continue;
    }
    const x=cx+hx*199*size*(1+.42*smooth((hy-.09)/.72))+k.dx*(2+15*fracture)*(.35+Math.abs(hy))+
      fracture*(12*Math.sin(hy*12+t*3+hx*3)+8*Math.sin(33*hx+28*hy+t*2.2));
    const y=cy+(hy-.28*smooth((hy-.35)/.73))*119*size+k.dy*(2+14*fracture)*(.34+Math.abs(hx))+
      6*Math.sin(t*2.8)*hx-fracture*9*Math.sin(hx*10+2*t);
    if(y<-9||y>H)continue;
    const r=(.85+2.13*k.r**1.9+3.27*fracture*clamp(tex*1.7-.33)*k.f);
    draw(ctx,k.cl<fracture*.72?flecks:dots,k.color,k.variant,x,y,r);
  }
}
let seconds=motion.matches?1.04:0, running=!motion.matches, prev=null, raf=0;
function display(t){frame(t);seek.value=String(t);readout.value=t.toFixed(1)+' / 10.4 s';}
function button(){play.textContent=running?'暂停':'播放';}
function step(now){
  raf=0;if(!running||document.hidden)return;
  if(prev!==null)seconds=(seconds+Math.min(.075,(now-prev)*.001))%LENGTH;
  prev=now;display(seconds);raf=requestAnimationFrame(step);
}
function toggle(active){running=active;button();prev=null;if(raf)cancelAnimationFrame(raf);raf=active&&!document.hidden?requestAnimationFrame(step):0;}
function resize(){
  const ratio=Math.min(1.55,devicePixelRatio||1);
  const w=Math.min(1920,Math.max(640,Math.round(canvas.clientWidth*ratio)));
  const h=Math.round(w*H/W);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  ctx.setTransform(w/W,0,0,h/H,0,0);display(seconds);
}
play.addEventListener('click',()=>toggle(!running));
reset.addEventListener('click',()=>{seconds=0;display(seconds);toggle(true);});
seek.addEventListener('input',()=>{toggle(false);seconds=+seek.value;display(seconds);});
document.addEventListener('visibilitychange',()=>toggle(running));
const watch=new ResizeObserver(resize);watch.observe(canvas);
resize();toggle(running);
