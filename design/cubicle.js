const U=30;
const iso=(x,y,z=0)=>[(x-y)*U,(x+y)*U/2-z];
const {CSS,mascot,cubicle,tag,office}=(()=>{
const INK='#5c3722',CREAM='#fffaf0',DARK='#4a2614',PINK='#f9b9b2',CORAL='#d8453a';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const hex=(c,d)=>/^#[0-9a-f]{6}$/i.test(c)?c:d;
const n=v=>Math.round(v*10)/10;
const ln=(w=1.1,c=INK)=>`stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const P=(d,f='none',a='')=>`<path d="${d}" fill="${f}" ${a}/>`;
const E=(x,y,rx,ry,f,a='')=>`<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${f}" ${a}/>`;
const R=(x,y,w,h,r,f,a='')=>`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${r}" fill="${f}" ${a}/>`;
const G=(c,s,t='')=>`<g${c?` class="${c}"`:''}${t?` transform="${t}"`:''}>${s}</g>`;
const poly=(a,f,x='')=>`<polygon points="${a.map(p=>iso(...p).map(n).join()).join(' ')}" fill="${f}" ${x}/>`;
const flip=s=>s+G('',s,'scale(-1 1)');
const limb=(d,c,w=7)=>P(d,'none',ln(w+2.2))+P(d,'none',ln(w,c));
const print=(x,y,s,c)=>E(x,y+s*.4,s,s*.8,c)+[-1,-.36,.36,1].map(d=>E(x+d*s*1.05,y-s*(1-.45*Math.abs(d)),s*.36,s*.42,c)).join('');
const star=(x,y,r,c)=>P(`M${n(x)},${n(y-r)}q${n(r*.2)},${n(r*.8)} ${r},${r}q${n(-r*.8)},${n(r*.2)} ${-r},${r}q${n(-r*.2)},${n(-r*.8)} ${-r},${-r}q${n(r*.8)},${n(-r*.2)} ${r},${-r}Z`,c,ln(.9));
const random=seed=>{let h=2166136261;for(const c of String(seed))h=Math.imul(h^c.charCodeAt(0),16777619);return()=>{h=Math.imul(h^h>>>15,2246822507)+0x9e3779b9|0;return((h^h>>>13)>>>0)/4294967296}};

const FLUFF='M0,-53C12,-53.5 20.5,-48 22,-39.5Q23.2,-36.6 26,-34.6Q23.8,-33.8 25.6,-30Q23.4,-30 23.8,-26Q21.6,-26.4 20.8,-22.8Q18.6,-22.6 16.6,-19.6Q9,-15 0,-15';
const PLUME='M-9,-2C-22,2 -38,-3 -40,-15Q-42.4,-17 -41.6,-20Q-39.8,-19.6 -39.4,-22Q-40.4,-28 -36,-31.6Q-35,-29.6 -33,-30Q-30,-34 -26,-34Q-20,-27 -22,-20Q-20,-13 -9,-12Z';
const SPECIES={
cat:(a,b)=>({head:FLUFF,tail:P(PLUME,a,ln())+P('M-39,-22Q-39.8,-27.6 -36.2,-30.6Q-35,-28.6 -32.8,-29.4Q-30,-33 -26.4,-33.2Q-21,-27 -22.6,-21L-26,-24L-28.6,-19.6L-32,-23L-35.6,-18.6Z',b),
ear:P('M4,-50C9,-56 13,-60.6 17,-63Q20.4,-64.4 21.2,-60.4C22.6,-53 22.8,-46 22,-38Z',b,ln())+P('M10,-51C13,-55.6 15.6,-58 18,-59.4C19.4,-53 19.4,-48 18.6,-42Z',PINK)+P('M7,-50Q11,-51.4 14.6,-50Q13,-48.4 13.2,-47Q16.4,-46.6 18.2,-44.4Q16.4,-43.6 16.6,-41.6L21.6,-38L10,-40Z',a),
marks:P('M-8.6,-52Q-7.4,-45.6 -5,-47.4Q-4,-42 -1.8,-44.8Q0,-40 2,-44.8Q4.2,-42 5.2,-47.2Q7.8,-45.8 8.6,-52Q0,-53.2 -8.6,-52Z',b)}),
fox:(a,b)=>({head:'M0,-52.5C11,-53 19,-48 20.6,-39.6Q23,-34.6 30,-30.6Q26.4,-29.8 27.4,-26.8Q24,-27 23,-23.4Q20,-24 17.6,-20Q9,-14.6 0,-14.6',tail:P(PLUME,a,ln())+P('M-39,-22Q-39.8,-27.6 -36.2,-30.6Q-35,-28.6 -32.8,-29.4Q-30,-33 -26.4,-33.2Q-21,-27 -22.6,-21L-26,-24L-28.6,-19.6L-32,-23L-35.6,-18.6Z',b),
ear:P('M3.6,-49C9,-56 15,-61.6 19.4,-63.6Q23,-64.6 23.6,-60.4C24.6,-52 23.6,-44 21,-37Z',a,ln())+P('M14,-59.6Q17,-62.4 19.6,-63.1Q22.6,-64 23.1,-60.4L23.6,-52Q19.4,-53.6 18.8,-57.4Q16,-57.4 14,-59.6Z','#6b4230')+P('M9.6,-49C12,-52.4 14.6,-54.8 17,-56C19.4,-53 19.8,-47 18.4,-41Z',b),
marks:flip(P('M29,-30.4Q26,-29.4 26.9,-27.2Q23.6,-27.2 22.7,-23.9Q19.8,-24.4 17.3,-20.5Q9,-15.2 0,-15.2V-24Q5,-21.4 9,-25Q15,-34 29,-30.4Z',b)),nose:1}),
redpanda:(a,b)=>({head:FLUFF,tail:P(PLUME,a,ln())+P('M-19,-1.2L-18,-11.8L-12.6,-12V-1.8ZM-34.4,-7L-25.4,-14.6L-22,-12.6L-27.4,-2.8ZM-39.4,-21L-22.6,-20.4L-22.8,-26L-39,-26.6Z',b),
ear:P('M4,-49C8,-56 13,-60.4 18,-60.6Q24.6,-60.4 25.4,-54C25.6,-47 24,-42 21.6,-37Z',b,ln())+P('M10,-49.6C12.6,-53.8 15.4,-56 18.4,-56Q22,-55 21.6,-50.6C21,-46.6 20.4,-44 19,-41Z','#8a4a34'),
marks:flip(P('M25,-30.4Q23,-30 23.3,-26.4Q21.2,-26.6 20.4,-23.2Q18.4,-23 16.4,-20Q13,-18 10.6,-17.4Q9,-24 14.6,-28.6Q20,-32 25,-34Q23.4,-33.4 25,-30.4Z',b)+E(10.6,-41,4.6,2.6,b))+E(0,-22.6,8,5.4,b),nose:1}),
otter:(a,b)=>({head:'M0,-52.5C12,-52.5 20,-47.6 21.6,-39Q25.6,-33 24.8,-27Q22.6,-27.6 22.4,-23Q19.6,-23.4 17.6,-19.4Q9,-15 0,-15',tail:P('M-9,-1C-24,3 -40,-6 -42,-25Q-41,-28 -38,-26.6C-32,-20 -20,-14 -9,-11Z',a,ln()),
ear:E(19.6,-46,5,5,a,ln())+E(20,-45.6,2.7,2.7,PINK),
marks:P('M0,-15.6Q9,-15.6 17.2,-19.9Q17,-25 11,-28Q5,-30.4 0,-28.4Q-5,-30.4 -11,-28Q-17,-25 -17.2,-19.9Q-9,-15.6 0,-15.6Z',b)+flip(P('M18,-26.4L28,-28.6M18,-23.6L27.4,-23.4','none',ln(.7))),nose:1}),
axolotl:(a,b)=>({head:'M0,-51C14,-51 25,-45 25.4,-33.6C25.4,-23 14,-15 0,-15',tail:P('M-9,-2C-24,1 -37,-8 -39,-29C-33,-26 -29,-27 -25,-22C-21,-17 -16,-13 -9,-11Z',b,ln()),
ear:['M17,-43C17,-51 21,-58 28,-62Q31,-57 28.6,-53Q29.4,-48 24,-41Z','M22,-39C26,-45 33,-48 40,-47.4Q40.6,-43 36.6,-40.4Q34,-35.6 24,-33.6Z','M23,-32C29,-33 35,-31 39,-26Q36.6,-22.6 32.6,-23.4Q28,-22 21,-25.6Z'].map(d=>P(d,b,ln())).join(''),marks:'',wide:2})};
const bloom=(x,y,c)=>[0,72,144,216,288].map(d=>E(x+3*Math.sin(d/57.3),y-3*Math.cos(d/57.3),2.5,2.5,c,ln(.7))).join('')+E(x,y,1.7,1.7,'#f6cf6b');
const ITEMS={
chef:{hat:P('M-9.6,-46L-10.4,-53C-17,-54 -16,-62.4 -8.6,-61.6C-7,-67 -1,-67.4 1,-64C5,-67.4 10.8,-65 10,-60.6C17,-60.4 16.4,-53 10.6,-52.6L9.6,-46Q0,-43.4 -9.6,-46Z',CREAM,ln())+P('M-10,-49.6Q0,-47 10,-49.6M-4,-53L-5,-57.6M4,-53L5,-57.6','none',ln(.8,'#b9a08c'))},
hardhat:{hat:P('M-15,-48C-15,-65 15,-65 15,-48Z','#f8d568',ln())+P('M-3.6,-60.2Q0,-63 3.6,-60.2L4,-49H-4Z','#fbe293',ln(.9))+P('M-20,-46.4Q0,-53 20,-46.4Q20.6,-43.4 17,-43.6Q0,-48 -17,-43.6Q-20.6,-43.4 -20,-46.4Z','#efbf4d',ln())},
scarf:{neck:P('M8,-12Q15,-10 17.4,-2L13,0L11.6,-2L8.6,.6Q8,-6 4,-9Z','#3f8a80',ln())+P('M-15.6,-18Q0,-9 15.6,-18Q18,-13 14,-10Q0,-4 -14,-10Q-18,-13 -15.6,-18Z','#63aca1',ln())},
pearls:{neck:[-13,-9,-4.6,0,4.6,9,13].map(x=>E(x,-9.6-x*x/28,2.4,2.4,'#fffdf8',ln(.8))).join('')},
bucket:{hat:P('M-13,-48L-10.4,-60Q0,-64 10.4,-60L13,-48Z','#a9bd8c',ln())+P('M-21,-42.6Q-16,-51.6 0,-51.6T21,-42.6Q11,-47 0,-47T-21,-42.6Z','#c0d1a2',ln())},
leaf:{hat:P('M0,-52Q-1.5,-56 1,-59','none',ln(1.6))+P('M1,-59C5,-68 16,-66.6 18.6,-59C12,-53 4,-54 1,-59Z','#93b877',ln())},
flowers:{hat:bloom(-12,-49,'#f7b8b3')+bloom(-3.5,-52.5,CREAM)+bloom(5.5,-52,'#f7b8b3')+bloom(13.5,-48,'#cdb5dc')},
gradcap:{hat:P('M-12,-54V-48Q0,-44 12,-48V-54Z','#3e4a74',ln())+P('M0,-64L20,-56.5L0,-49L-20,-56.5Z','#53628f',ln())+P('M0,-56.5L15,-54V-46','none',ln(1.3,'#f1c65f'))}};
const POSES=['typing','think','hand','sleepy','worried','cheer','run'];
const MOTION={typing:'cb-bob',hand:'cb-bob',sleepy:'cb-nod',worried:'cb-shake',cheer:'cb-jump',run:'cb-hop'};
function mascot(m,pose='typing'){
const p=POSES.includes(pose)?pose:'typing',src=typeof m?.art==='string'?m.art:m?.art?.[p]||m?.art?.typing;
if(src)return G(`cb-m cb-m-${p}`,G(MOTION[p]||'',`<image href="${esc(src)}" x="-37" y="-68" width="74" height="74"/>`));
const a=hex(m?.c1,'#fff4e2'),b=hex(m?.c2,'#e2b48a'),k=(SPECIES[m?.species]||SPECIES.cat)(a,b),it=ITEMS[m?.item]||{};
const nap=p==='sleepy',sad=p==='worried',joy=p==='cheer'||p==='run',x=11+(k.wide||0),arc=d=>P(d,'none',ln(1.6,DARK));
const eye=nap?arc('M-4,-.6Q0,2.8 4,-.6'):joy?arc('M-4,1.6Q0,-3.6 4,1.6')
:E(0,0,sad?4.8:4,sad?5.4:4.6,DARK)+E(0,1.9,2.9,2.1,'#a2643a')+E(-1.3,-1.9,1.5,1.7,'#fff')+E(1.5,1.4,.8,.8,'#fff')+(sad?P('M-4.6,3.4Q-1,7.6 4.4,3.8Q3,8 -1,7.6T-4.6,3.4Z','#bfe4f4',ln(.6,'#7fb2c9')):'');
const eyes=[-1,1].map(s=>G('',G(nap||joy||sad?'':'cb-blink',eye),`translate(${s*x+(p==='think'?1.4:0)} ${p==='think'?-32:-30.6})`)).join('');
const brow=sad?flip(P(`M${x-4},-39.6Q${x},-39.4 ${x+3.6},-36.6`,'none',ln(1.2))):p==='think'?P(`M${x-3},-39Q${x+1.4},-41.4 ${x+5},-38.6`,'none',ln(1.2)):'';
const blush=E(x+5.4,-23.6,4.2,2.7,PINK)+P(`M${x+3},-22.6l1,-2.2m1.2,2.2l1,-2.2m1.2,2.2l1,-2.2`,'none',ln(.6,'#ea8a86'));
const mouth=joy||p==='hand'?P('M-3.6,-24.8Q0,-25.8 3.6,-24.8Q3.2,-18.6 0,-18.6Q-3.2,-18.6 -3.6,-24.8Z','#c9625c',ln(1)):sad?P('M-3.6,-21.6q1.2,-1.8 2.4,0t2.4,0t2.4,0','none',ln(1.2)):P('M-3,-25Q-1.6,-22.6 0,-24.6Q1.6,-22.6 3,-25','none',ln(1.2));
const ears=flip(G('',k.ear,sad?'translate(4 1) rotate(48 13 -48)':'')),head=flip(P(k.head,a,ln()))+E(0,-34,7,18.2,a);
const face=head+k.marks+flip(blush)+eyes+brow+(k.nose?P('M-2.2,-28.4Q0,-29.6 2.2,-28.4Q1.8,-26.2 0,-26Q-1.8,-26.2 -2.2,-28.4Z',DARK):'')+mouth+(it.hat||'')+(nap?G('cb-bubble',E(7,-22,3.6,3.6,'#dff1f7',ln(.8,'#7fa9b8'))):'');
const pawn=(x,y)=>E(x,y,5,4.4,a,ln())+P(`M${x-1.6},${y+1.4}v2M${x+1.6},${y+1.4}v2`,'none',ln(.8));
const up=P('M10,-12Q22,-13 27,-34','none',ln(12,CREAM))+limb('M9,-10Q24,-12 28.6,-32',a,8)+print(28.8,-32.6,2.2,PINK);
const feet=p==='run'?limb('M-5,-3L-12,4',a)+limb('M5,-3L13,1',a):flip(E(7,-.4,5.4,3.4,a,ln()));
const back=p==='typing'?G('cb-tapa',pawn(-18,-13.4))+G('cb-tapb',pawn(18,-13.4)):p==='think'||p==='hand'?pawn(-18,-13):'';
const front=p==='hand'?G('cb-wave',up):p==='cheer'?flip(up):p==='think'?limb('M13,-8Q16,-13 8.6,-16',a,6):sad?flip(pawn(5.4,-14)):p==='run'?limb('M-11,-11L-20,-15',a)+limb('M11,-11L20,-8',a):nap?flip(pawn(12,-13)):'';
const tilt=nap?'translate(0 4) rotate(-7 0 -18)':p==='think'?'rotate(5 0 -18)':sad?'translate(0 1.5)':'';
const body=P('M-13,-20C-15,-15 -16.6,-12 -18.6,-9.6L-16.2,-8.8C-17,-3 -13,1 -8,1H8C13,1 17,-3 16.2,-8.8L18.6,-9.6C16.6,-12 15,-15 13,-20Z',a,ln());
return G(`cb-m cb-m-${p}`,G(joy||sad?MOTION[p]:'',G('cb-halo',G('',ears+head,tilt)+k.tail)+k.tail+feet+body+(it.neck||'')+back+G(joy||sad?'':MOTION[p]||'',G('',ears+face,tilt))+front));
}

const FABRIC=[['#f6d0c5','#ebb8aa','#c98873'],['#f7e2b0','#ecce8c','#c39a52'],['#d3debd','#bccba1','#879a6b'],['#c0dcd2','#a3c8bc','#64968a'],['#cad6e2','#b0c1d3','#6d86a3'],['#e0d1e2','#cbb8cf','#957ba3']];
const NAMES=['blush','butter','sage','teal','sky','lilac'];
const fabric=h=>FABRIC[NAMES.includes(h)?NAMES.indexOf(h):+h<6?Math.max(0,Math.floor(+h)):Math.round((+h||0)/60)%6]||FABRIC[0];
const STATE={
working:{pose:'typing',lamp:1,screen:1,bar:'#f0a878',word:'Working'},
thinking:{pose:'think',lamp:1,screen:1,bar:'#f3c65c',word:'Thinking'},
needs:{pose:'hand',lamp:1,screen:1,bar:CORAL,word:'Needs you'},
quiet:{pose:'sleepy',bar:'#cdb8a2',word:'Quiet'},
failed:{pose:'worried',lamp:1,bar:'#b9554a',word:'Stopped'},
leaving:{pose:'cheer',bar:'#8fb97f',word:'Finished'},
empty:{bar:'#d9c6b0',word:'Free desk'}};
const st=o=>Object.hasOwn(STATE,o.state)?o.state:'empty';
const percent=v=>v==null||!isFinite(v)?null:Math.max(0,Math.min(100,Math.round(+v)));
const meter=(x,y,w,h,pct,S,edge,on)=>R(x,y,w,h,h/2,'#f1dfca',ln(1.1,edge))+(pct?R(x,y,Math.max(h,w*pct/100),h,h/2,on||S.bar,ln(1.1,edge))+R(x+h*.35,y+h*.2,Math.max(h*.3,w*pct/100-h*.7),h*.26,h*.13,'#fff','opacity=".55"'):'');

const T=.12,H=30,PITCH=4;
function walls(f,hot){
const pair=(z0,z1,c0,c1,x='')=>poly([[T,T,z0],[T,3,z0],[T,3,z1],[T,T,z1]],c1,x)+poly([[T,T,z0],[3,T,z0],[3,T,z1],[T,T,z1]],c0,x);
const run=(z,w,c,x='')=>P(`M${iso(3,T,z).map(n)}L${iso(T,T,z).map(n)}L${iso(T,3,z).map(n)}`,'none',ln(w,c)+x);
return pair(0,H,f[0],f[1])+pair(0,3.5,f[2],f[2],'opacity=".45"')+run(H-7,.9,f[2],' stroke-dasharray="3 2.6"')+run(6,.9,f[2],' stroke-dasharray="3 2.6"')
+pair(H-4,H,hot?CORAL:'#eac698',hot?'#b93a30':'#d9ad7c')+poly([[0,3,0],[T,3,0],[T,3,H],[0,3,H]],'#e3b987',ln())+poly([[3,0,0],[3,T,0],[3,T,H],[3,0,H]],'#c58f5e',ln())
+poly([[0,0,H],[3,0,H],[3,T,H],[T,T,H],[T,3,H],[0,3,H]],hot?'#f08a7c':'#f6dcb6',ln())+run(0,1,INK)+P(`M${iso(T,T).map(n)}V${n(iso(T,T,H)[1])}`,'none',ln(.9));
}
function board(s,pct){
const S=STATE[s],live=S.screen;
const dots=[0,1,2].map(i=>G(live?`cb-dot cb-d${i}`:'',E(53+i*11,-25.5,3.8,3.8,live?S.bar:CREAM,ln(1.1,live?INK:S.bar)))).join('');
const bar=pct==null?dots:meter(45,-31,37,11,pct,S,INK);
const face=s==='empty'?R(45,-31,37,11,4,'none',ln(1.1,'#d2bb9f')+' stroke-dasharray="3 3.4"'):s==='failed'?bar+E(79,-16,6.5,6.5,CREAM,ln())+P('M76,-19l6,6m0,-6l-6,6','none',ln(2.2,S.bar)):s!=='leaving'?bar:pct==null?star(51,-25.5,5,'#f8d568')+star(75,-25.5,5,'#f8d568')+star(63,-25.5,8,'#f8d568'):bar+star(79,-34,7,'#f8d568');
return G('cb-board',R(40,-37,46,23,4,s==='empty'?'#f8ecd9':CREAM,ln(1.2))+face,'matrix(1 .5 0 1 0 3.6)');
}
const DECOR=[
()=>[['#fbe08a',-80,-22],['#f9c3bb',-68,-26],['#b5dbd0',-57,-20]].map(([c,x,y])=>R(x,y,9.5,9.5,1,c,ln(.9))+P(`M${x+2},${y+3.5}h5.5M${x+2},${y+6}h3.5`,'none',ln(.7))).join(''),
()=>R(-76,-33,22,19,2.5,'#dba873',ln())+R(-73.5,-30.5,17,14,1.5,CREAM,ln(.8))+print(-65,-23.2,3.8,'#e2b48a'),
()=>[['#e59a86',4,10],['#f8d568',5,8],['#8cc0b2',4,11],['#fffaf0',3.5,9],['#7f8fb8',5,10]].reduce(([s,x],[c,w,h])=>[s+R(x,-18-h,w,h,1,c,ln(.9)),x+w+.6],['',-78])[0]+R(-82,-18,32,3,1.5,'#dba873',ln()),
()=>P('M-82,-32Q-66,-23 -50,-32','none',ln(1))+[['#f9c3bb',-77,-30],['#fbe08a',-69,-27.6],['#b5dbd0',-60,-28.2]].map(([c,x,y])=>P(`M${x},${y}h8l-4,8.5Z`,c,ln(.9))).join('')];
const DESK=[
(x,y)=>P(`M${x},${y-6}q-8,-2 -7,-9q6,0 7,7q-1,-10 2,-12q4,4 0,12q3,-6 7,-5q0,6 -7,7Z`,'#9cc48a',ln(1))+P(`M${x-5},${y-7}h10l-1.4,8h-7.2Z`,'#e08a58',ln()),
(x,y,c)=>P(`M${x+3},${y-6}q5,-.5 4,3q-1,2.6 -4,2`,'none',ln(1.6))+P(`M${x-4.4},${y-8}h8.8v6.4q-4.4,3 -8.8,0Z`,c,ln())+E(x,y-8,4.4,1.8,'#8a5a3e',ln(1)),
(x,y,c)=>R(x-8,y-3.5,16,4.4,1.4,c,ln())+R(x-6.5,y-7.6,14,4.2,1.4,'#f8d568',ln())+R(x-8,y-11.4,13,3.9,1.4,'#8cc0b2',ln()),
(x,y)=>P(`M${x-8},${y-4}l-4,-3.4v7Z`,'#e89a5e',ln())+P(`M${x-9},${y-4}q8,-8 17,0q-9,7 -17,0Z`,'#f3b57a',ln())+E(x+4.6,y-4.8,.9,.9,DARK)+P(`M${x-3},${y-6}v4M${x},${y-6.6}v5`,'none',ln(.8)),
(x,y,c)=>[[3.2,INK],[1.6,'#f8d568']].map(([w,k])=>P(`M${x-2},${y-6}l-2,-9M${x+1},${y-6}l0,-11M${x+3},${y-6}l3,-8`,'none',ln(w,k))).join('')+P(`M${x-4.5},${y-8}h9v7q-4.5,3 -9,0Z`,c,ln())];
const SIDE=[
()=>P('M64,36L66.5,49Q71,52 75.5,49L78,36Z','#ead7c0',ln())+E(71,36,7,3.2,'#b99a7a',ln())+P('M67,35.4l3,-5l4,2l2,3Z',CREAM,ln(1)),
()=>P('M60,42L71,47.5V58L60,52.5ZM82,42L71,47.5V58L82,52.5Z','#dba873',ln())+P('M60,42L71,36.5L82,42L71,47.5Z','#efc896',ln())+P('M65.5,39.2L76.5,44.8','none',ln(2.4,'#c98f58')),
()=>P('M71,42C61,38 60,28 64,25C69,28 70,34 71,38C72,30 76,26 81,26C83,34 78,39 71,42Z','#9cc48a',ln())+P('M64.4,40H77.6L76,50Q71,53 66,50Z','#e08a58',ln())];

function desk(s,rnd){
const S=STATE[s],em=s==='empty',[top,mid,lit,low]=em?['#f3e0c5','#e8d0ae','#eedabd','#dcc09a']:['#f2cb9c','#dfa671','#e9b887','#c68a57'];
const table=P('M-44,2V26A14,7 0 0 0 -30,33H30A14,7 0 0 0 44,26V2Z',mid,ln(1.2))+P('M-43.4,2V26A13.5,6.6 0 0 0 -30,32.4V8Z',lit)+P('M43.4,2V26A13.5,6.6 0 0 1 30,32.4V8Z',low)+P('M-30,-5H30A14,7 0 0 1 30,9H-30A14,7 0 0 1 -30,-5Z',top,ln(1.2))+P('M-31,7.4H28','none',ln(1.2,'#fbe3c2'));
const on=S.lamp,shade=['#e08a58','#7fb5a8','#f8d568','#7f8fb8'][Math.floor(rnd()*4)];
const lamp=(on?P('M-36,-12L-47,3Q-34,9 -18,4L-25,-11Z','#fff3bf','opacity=".65"'):'')+E(-37,2.5,5.8,2.6,'#8d6a50',ln())+P('M-37,1.5L-40,-9L-33,-17','none',ln(3.2))+P('M-37,1.5L-40,-9L-33,-17','none',ln(1.4,'#c9a077'))+G('',P('M-7,4.5Q-7,-5.6 0,-5.6T7,4.5Z',on?shade:'#c4b2a1',ln())+(on?E(0,4.5,5.2,1.8,'#fff3bf',ln(.8)):''),'translate(-31 -17) rotate(-14)');
const i=Math.floor(rnd()*5),j=(i+1+Math.floor(rnd()*4))%5,c=['#f9c3bb','#b5dbd0',CREAM,'#a9b6d6'][Math.floor(rnd()*4)];
const lap=s==='leaving'?P('M-16,1.4L-13,-3H13L16,1.4V4Q0,5.6 -16,4Z','#efe4d8',ln())
:(S.screen?G('cb-glow',P('M-14,-6L-19,-14H19L14,-6Z','#fff3bf','opacity=".8"')):'')+R(-15,-7,30,14.4,3.4,S.screen?CREAM:em?'#b8aa9f':'#6f6662',ln(1.2))+P('M-17.4,7H17.4L16.4,9.8Q0,10.8 -16.4,9.8Z',em?'#d3c6ba':'#cbbbad',ln())
+(s==='failed'?P('M-3.5,-3.4l7,7m0,-7l-7,7','none',ln(2.2,'#f3a79d')):print(0,.2,2.9,S.screen?'#e8a35c':em?'#d3c6ba':'#978d87'));
return table+lamp+DESK[i](24,1.5,c)+(em?'':DESK[j](34,6,c))+lap;
}
const zed=(x,y,s,c)=>G(`cb-z ${c}`,[[4.4,INK],[2.2,CREAM]].map(([w,k])=>P(`M${x},${y}h${s}l${-s},${n(s*1.1)}h${s}`,'none',ln(w,k))).join(''));
function slot(s,rnd){
if(s==='needs')return G('cb-flag',P('M31,-14V-70','none',ln(4.6))+P('M31,-14V-70','none',ln(2.4,'#eac698'))+P('M32,-69C41,-74 48,-64 58,-68Q65,-70 73,-68L67,-55L73,-41Q65,-43 58,-41C48,-37 41,-47 32,-42Z',CORAL,ln(1.3))+P('M32.6,-68.8Q36,-70.6 39,-70V-43.6Q36,-43.8 32.6,-42.8Z','#b7342b')+R(48.6,-62,5,11,2.5,'#fff')+E(51.1,-46.8,2.8,2.8,'#fff')+E(31,-72,3,3,'#f8d568',ln()));
if(s==='thinking')return E(29,-36,2,1.7,CREAM,ln())+E(33.4,-41.6,3,2.5,CREAM,ln())+P('M39,-46C31,-47 32,-57 39,-57C40,-65 52,-66 55,-60C63,-63 69,-54 63,-50C63,-44 54,-43 51,-46C48,-42 41,-42 39,-46Z',CREAM,ln(1.2))+[0,1,2].map(i=>G(`cb-dot cb-d${i}`,E(41.5+i*7.5,-53.4,2.6,2.6,'#f3b95c',ln(.7)))).join('');
if(s==='quiet')return zed(32,-42,6,'cb-d0')+zed(42,-54,8,'cb-d1')+zed(55,-68,10.5,'cb-d2');
if(s==='failed')return G('cb-rain',[[40,-41],[49,-38],[58,-41]].map(([x,y])=>P(`M${x},${y}q-3.4,5 0,6q3.4,-1 0,-6Z`,'#a9d8ee',ln(.9))).join(''))+P('M39,-45C30,-45 31,-56 39,-56C40,-65 53,-67 57,-59C66,-61 70,-46 60,-45Z','#b9aaa8',ln(1.2))+P('M52,-55l-6,7h5l-3,7l9,-9h-5l3,-5Z','#f8d568',ln());
if(s==='leaving')return [...Array(14)].map((_,i)=>{const x=-46+i*6.8+rnd()*4,y=-74+rnd()*32,c=['#f39c90','#f8d568','#8cc0b2','#cdb5dc'][i%4];return G(`cb-conf cb-d${i%3}`,i%3?R(x,y,5,3.4,1,c,`${ln(.7)} transform="rotate(${Math.floor(rnd()*180)} ${n(x)} ${n(y)})"`):star(x,y,4,c))}).join('');
return '';
}

const wide=(t,z)=>[...t].reduce((w,c)=>w+(/[\u2e80-\uffff]/.test(c)?1:/[mwMW@%]/.test(c)?.88:/[iljtfrI.,:;'|!() ]/.test(c)?.32:/[A-Z0-9]/.test(c)?.66:.56),0)*z;
const fit=(t,z,max)=>{let a=[...t];if(wide(t,z)<=max)return t;while(a.length&&wide(a.join('')+'…',z)>max)a.pop();return a.join('').trimEnd()+'…'};
function tag(o){
const s=st(o),S=STATE[s],pct=percent(o.pct),em=s==='empty',hot=s==='needs';
const num=em||pct==null?'':pct+'%',name=String(o.name||(em?S.word:'Agent')),step=String(o.step||(o.name||!em?S.word:''));
const [bg,edge,ink,soft,go]={needs:['#c93b31','#7d1f18','#fff','#fff','#fff'],failed:['#fbdcd5','#a8433a','#5c1d16','#8c2a20','#8c2a20'],leaving:['#e6f0dc','#5f8055','#33472c','#4c6a42','#3f6a2e'],quiet:['#eee1d1','#8d7767','#5a4034','#6f5a4b','#6f5a4b'],empty:['#fbf1e2','#b59a80','#76604f','#76604f','#76604f']}[s]||['#fff8ef','#4b362b','#3a281f','#6f5a4b','#a14f18'];
const text=(x,y,z,w,c,t,a='start',f='')=>`<text x="${n(x)}" y="${n(y)}" font-size="${z}" font-weight="${w}" fill="${c}" text-anchor="${a}" ${f}>${esc(t)}</text>`;
const nw=wide(num,12.5),nm=fit(name,12.5,102-nw),sp=fit(step,11,112),two=!!step&&step!==name,big=fit(name,16,100);
const w=Math.max(wide(nm,12.5)+(num?nw+8:0),two?wide(sp,11):0)+14,mw=Math.max(60,wide(big,16)+16),h=two?26:16,y=two?30:33;
const box=(w,h,y)=>R(-w/2,y,w,h,8,bg,ln(hot?1.8:1.3,edge)+(em?' stroke-dasharray="3 3"':''));
const small=(w,h,y)=>em||hot&&pct==null?'':pct==null?[-1,0,1].map(i=>E(i*h*2.2,y+h/2,h*.55,h*.55,S.bar,ln(1,edge))).join(''):meter(-w/2,y,w,h,pct,S,edge,hot?'#fff':'');
return `<g class="cb-tag" font-family="'M PLUS Rounded 1c',Nunito,system-ui,sans-serif">`+(hot?G('cb-ring',R(-w/2,y,w,h,8,'none',ln(3,CORAL))):'')
+G('cb-full',box(w,h,y)+(num?text(-w/2+7,y+11,11.5,800,ink,nm)+text(w/2-7,y+11,11.5,800,go,num,'end'):text(0,y+(two?11:12),11.5,800,ink,nm,'middle'))+(two?text(0,y+22.4,11,700,soft,sp,'middle','font-family="Nunito,system-ui,sans-serif"'):''))
+G('cb-mini',box(mw,em?22:29,30)+text(0,46,16,800,ink,big,'middle')+small(mw-16,5.4,50))+G('cb-dash',em?'':box(84,19,32)+small(70,10,36.5))+'</g>';
}
function cubicle(o){
const s=st(o),S=STATE[s],f=fabric(o.hue),rnd=random(o.seed??0),pct=percent(o.pct),a=Math.floor(rnd()*DECOR.length),b=Math.floor(rnd()*SIDE.length),hot=s==='needs';
const label=esc([o.name||S.word,S.word,pct==null?'':pct+'%',o.step].filter(Boolean).join(', '));
const chair=flip(P('M4,-20L15,-31Q17.6,-32.4 18,-29L19,-14Z',f[2],ln()))+P('M-20,12V-13Q-20,-22 -11,-22H11Q20,-22 20,-13V12Z',f[2],ln(1.2))+P('M-15,12V-11Q-15,-17 -9,-17H9Q15,-17 15,-11V12Z',f[1])+print(0,-10,3.4,f[2]);
const mark=slot(s,rnd),badge=mark&&G('cb-slot',mark);
return `<g class="cb cb-${s}" role="img" aria-label="${label}"><title>${label}</title>`+poly([[0,0],[3,0],[3,3],[0,3]],'#f9eedb')+walls(f,hot)+G('',DECOR[a](),'matrix(1 -.5 0 1 0 9.6)')+board(s,pct)+SIDE[b]()
+G('',chair+(hot?badge:'')+(S.pose?G('',mascot(o.mascot,S.pose),'translate(0 5)'):'')+desk(s,rnd)+(hot?'':badge),'translate(0 9)')+(o.tag===false?'':tag(o))+'</g>';
}
function office(list){
const N=Math.max(2,Math.ceil(Math.sqrt(list.length))),L=N*PITCH+1,W=96,cells=[],row=[...Array(N).keys()];
for(let i=0;i<N*N;i++)cells.push([i%N,Math.floor(i/N),list[i]||{state:'empty',seed:'free'+i}]);
cells.sort((p,q)=>p[0]+p[1]-q[0]-q[1]);
const pair=(z0,z1,c0,c1,x='')=>poly([[0,0,z0],[L,0,z0],[L,0,z1],[0,0,z1]],c0,x)+poly([[0,0,z0],[0,L,z0],[0,L,z1],[0,0,z1]],c1,x);
const pane=(u,v,a,b)=>[[u,0,a],[v,0,a],[v,0,b],[u,0,b]],turn=a=>a.map(([x,y,z])=>[y,x,z]);
const glass=row.map(i=>{const u=i*PITCH+1.4;return [[c=>c,'#d9ebee','#f0f8f8','#dba873'],[turn,'#c8dfe4','#dcedf0','#c98f58']].map(([t,c,d,e])=>poly(t(pane(u,u+2.2,40,82)),c,ln(5.4))+poly(t(pane(u,u+2.2,40,82)),c,ln(3.2,e))+poly(t([[u+.3,0,42],[u+.8,0,42],[u+1.5,0,80],[u+1,0,80]]),d)+poly(t(pane(u+1.1,u+1.1,40,82)),'none',ln(2,e))).join('')}).join('');
const slab=poly([[0,L,0],[L,L,0],[L,L,-9],[0,L,-9]],'#d9ad7c',ln(1.3))+poly([[L,0,0],[L,L,0],[L,L,-9],[L,0,-9]],'#c08a5a',ln(1.3));
const paws=[...Array(2*N+1)].map((_,i)=>[...Array(N+1)].map((_,j)=>[[i*2+.5,j*PITCH+.5],[j*PITCH+.5,i*2+.5]].map(q=>print(...iso(...q),3.6,'#e3c9a4')).join('')).join('')).join('');
const room=slab+poly([[0,0],[L,0],[L,L],[0,L]],'#efdcbf',ln(1.3))+paws+pair(0,W,'#fff6e8','#f6e6cf',ln(1.3))+pair(0,8,'#eac698','#d9ad7c',ln(.8))+pair(W-5,W,'#eac698','#d9ad7c',ln(.8))+glass;
const at=(i,j,s)=>G('',s,`translate(${iso(1+i*PITCH,1+j*PITCH).join(' ')})`),half=L*U+8;
return {n:N,viewBox:[-half,-W-8,half*2,L*U+W+26],svg:room+cells.map(([i,j,o])=>at(i,j,cubicle({...o,tag:false}))).join('')+cells.map(([i,j,o])=>at(i,j,tag(o))).join('')};
}

const CSS=`
.cb-halo *{fill:#fffdf6;stroke:#fffdf6;stroke-width:5}
.cb-slot,.cb-blink,.cb-nod,.cb-bubble,.cb-wave,.cb-hop,.cb-dot,.cb-flag,.cb-ring{transform-box:fill-box}
.cb-mini,.cb-dash,.cb-mid .cb-full,.cb-far .cb-full{display:none}
.cb-mid .cb-mini,.cb-far .cb-dash{display:block}
.cb-slot{transform-origin:0 100%}
.cb-far .cb-slot{transform:scale(1.3)}
.cb-tapa{animation:cb-tap .34s ease-in-out infinite}
.cb-tapb{animation:cb-tap .34s ease-in-out -.17s infinite}
.cb-bob{animation:cb-bob 1.4s ease-in-out infinite}
.cb-blink{transform-origin:50% 50%;animation:cb-blink 4.6s linear infinite}
.cb-nod{transform-origin:50% 100%;animation:cb-nod 4s ease-in-out infinite}
.cb-bubble{transform-origin:0 50%;animation:cb-puff 4s ease-in-out infinite}
.cb-wave,.cb-flag{transform-origin:0 100%;animation:cb-wave 1.1s ease-in-out infinite}
.cb-jump{animation:cb-jump .8s ease-in-out infinite}
.cb-hop{transform-origin:50% 100%;animation:cb-jump .42s ease-in-out infinite}
.cb-shake{animation:cb-shake 2.8s ease-in-out infinite}
.cb-glow{animation:cb-glow 2.2s ease-in-out infinite}
.cb-dot{transform-origin:50% 50%;animation:cb-dot 1.5s ease-in-out infinite}
.cb-ring{transform-origin:50% 50%;animation:cb-ring 1.6s ease-out infinite}
.cb-z{animation:cb-z 3.6s ease-in-out infinite}
.cb-rain{animation:cb-rain 1.3s ease-in infinite}
.cb-conf{animation:cb-conf 1.9s ease-in-out infinite}
.cb-d1{animation-delay:.25s}
.cb-d2{animation-delay:.5s}
@keyframes cb-tap{50%{transform:translateY(-3px)}}
@keyframes cb-bob{50%{transform:translateY(1px)}}
@keyframes cb-blink{0%,94%,100%{transform:scaleY(1)}97%{transform:scaleY(.1)}}
@keyframes cb-nod{50%{transform:translateY(2px) scale(1.02,.98)}}
@keyframes cb-puff{0%,100%{transform:scale(.5)}60%{transform:scale(1.25)}}
@keyframes cb-wave{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(5deg)}}
@keyframes cb-jump{50%{transform:translateY(-5px)}}
@keyframes cb-shake{0%,84%,100%{transform:translateX(0)}88%,96%{transform:translateX(-1px)}92%{transform:translateX(1px)}}
@keyframes cb-glow{50%{opacity:.45}}
@keyframes cb-dot{0%,60%,100%{transform:scale(.7);opacity:.5}30%{transform:scale(1.1);opacity:1}}
@keyframes cb-ring{0%{transform:scale(1);opacity:.9}80%,100%{transform:scale(1.16,1.5);opacity:0}}
@keyframes cb-z{0%{transform:translateY(4px);opacity:.2}40%,70%{opacity:1}100%{transform:translateY(-5px);opacity:.2}}
@keyframes cb-rain{0%{transform:translateY(-3px);opacity:0}40%{opacity:1}100%{transform:translateY(6px);opacity:0}}
@keyframes cb-conf{0%{transform:translateY(-8px);opacity:0}30%,70%{opacity:1}100%{transform:translateY(16px);opacity:0}}
.cb-far .cb *{animation:none!important}
@media (prefers-reduced-motion:reduce){.cb *,.cb-tag *,.cb-m *{animation:none!important}.cb-ring{opacity:0}}
`;
return {CSS,mascot,cubicle,tag,office};
})();
