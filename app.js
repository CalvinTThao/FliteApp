/* ---------- helpers ---------- */
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const avg=a=>a.reduce((x,y)=>x+y,0)/a.length;
const f1=n=>n==null?'—':n.toFixed(1);
const f0=n=>n==null?'—':Math.round(n);
const pct=n=>n==null?'—':Math.round(n)+'%';
const ft=n=>n==null?'—':Math.round(n)+' ft';
const par$=n=>n==null?'—':n===0?'E':n>0?'+'+n:'−'+Math.abs(n);
const fmtDate=iso=>{const [y,m,d]=iso.split('-');return `${m}/${d}/${y}`};
const shortDate=iso=>{const [,m,d]=iso.split('-');return `${m}/${d}`};
const WD=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const dObj=iso=>{const [y,m,d]=iso.split('-').map(Number);return new Date(y,m-1,d,12)};
const dayName=iso=>WD[dObj(iso).getDay()];
const longDay=iso=>{const d=dObj(iso);return `${WD[d.getDay()].slice(0,3)}, ${MON[d.getMonth()]} ${d.getDate()}`};
const clock=ms=>{const d=new Date(ms),h=d.getHours();return `${h%12||12}:${String(d.getMinutes()).padStart(2,'0')} ${h<12?'AM':'PM'}`};
const dayPart=ms=>{const h=new Date(ms).getHours();return h>=5&&h<12?'Morning':h>=12&&h<17?'Afternoon':h>=17&&h<21?'Evening':'Night'};
const durTxt=m=>m==null?'':m<60?`${m} min`:`${Math.floor(m/60)} hr${m%60?` ${m%60} min`:''}`;
const ago=n=>{const d=new Date();d.setDate(d.getDate()-n);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const uid=()=>Math.random().toString(36).slice(2,10);
const plural=(n,w)=>`${n} ${w}${n===1?'':'s'}`;
const parWords=n=>n==null?'—':n===0?'Even with par':n>0?`${n} over par`:`${-n} under par`;
const parShort=n=>n==null?'—':n===0?'Even':n>0?`${n} over`:`${-n} under`;
function holeResult(sc,par){
  const d=sc-par;
  if(sc===1)return{word:'Hole in one!',sub:'Incredible throw!',tone:'ace'};
  if(d<=-3)return{word:'Amazing!',sub:`${-d} under par`,tone:'under'};
  if(d===-2)return{word:'Eagle!',sub:'2 under par',tone:'under'};
  if(d===-1)return{word:'Birdie!',sub:'1 under par',tone:'under'};
  if(d===0)return{word:'Par',sub:'Right on target',tone:'even'};
  if(d===1)return{word:'Bogey',sub:'1 over par',tone:'over'};
  if(d===2)return{word:'Double bogey',sub:'2 over par',tone:'over'};
  return{word:'Hole done',sub:`${d} over par`,tone:'over'};
}
const miles=(a,b)=>{const t=x=>x*Math.PI/180,dl=t(b.lat-a.lat),dn=t(b.lon-a.lon),h=Math.sin(dl/2)**2+Math.cos(t(a.lat))*Math.cos(t(b.lat))*Math.sin(dn/2)**2;return 2*3958.8*Math.asin(Math.sqrt(h))};
const TILE=256;
const mx=(lon,z)=>(lon+180)/360*TILE*2**z;
const my=(lat,z)=>{const s=Math.sin(lat*Math.PI/180);return(0.5-Math.log((1+s)/(1-s))/(4*Math.PI))*TILE*2**z};
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function hstr(s){let x=2166136261;for(const c of s){x^=c.charCodeAt(0);x=Math.imul(x,16777619)}return x>>>0}
async function hashPw(s){try{const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('flite:'+s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}catch(e){let x=0;for(const c of 'flite:'+s)x=(x*31+c.charCodeAt(0))|0;return 'f'+x}}

/* ---------- course data ---------- */
/* Fallback courses (used when a live nearby search isn't available). Coordinates are approximate first-tee locations. */
const BUNDLED=[
  {id:'b-brown-deer',name:'Brown Deer Park',lat:43.1584,lon:-87.9576,holes:18},
  {id:'b-dretzka',name:'Dretzka Park',lat:43.1696,lon:-88.0622,holes:27},
  {id:'b-wales',name:'Wales Community Park',lat:42.9964,lon:-88.3783,holes:18}
];
const holeLen=(course,i)=>{const r=mulberry(hstr(course+'#'+i))();return Math.round((190+r*260)/5)*5};
const parOf=(course,i)=>holeLen(course,i)<=360?3:4;

/* ---------- state ---------- */
const KEY='flite.v1';
const fresh=()=>({user:null,session:false,discs:[],rounds:[],goals:[],active:null,read:[],level:'Beginner'});
function load(){try{
  const x=JSON.parse(localStorage.getItem(KEY));if(!x||typeof x!=='object')return null;
  const s=Object.assign(fresh(),x);
  const fix=r=>r&&r.holes&&r.holes.forEach(h=>{delete h.putts});
  s.rounds.forEach(fix);fix(s.active);
  if(s.goal&&!['avgPutt','longPutt'].includes(s.goal.metric))s.goal=null;
  return s}catch(e){return null}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
let S=load()||fresh();
let ui={screen:'home',auth:'welcome',form:{},err:'',sheet:null,sheetClosing:false,compare:false,sel:[],t:{phase:'idle'},openGuide:null,roundId:null,back:'home',toast:'',confirm:null,fresh:false,map:{status:'idle',courses:[],pos:null,sel:null,zoom:null,center:null,src:''}};

/* ---------- metrics ---------- */
const played=h=>h&&h.throws.length>0;
const zero=()=>({holes:0,score:0,par:0,long:0,drvSum:0,drvN:0,pn:0,pSum:0,pLong:0,c1:0,c2:0,c3:0,aces:0});
/* Hole score = number of throws. The last throw on a hole is treated as the putt. */
function sums(r){
  const o=zero();
  r.holes.forEach((h,i)=>{
    if(!played(h))return;
    const n=h.throws.length;
    o.holes++;o.score+=n;o.par+=parOf(r.course,i);
    h.throws.forEach((t,j)=>{o.long=Math.max(o.long,t.dist);if(j===0){o.drvSum+=t.dist;o.drvN++}});
    if(n>=2){const p=h.throws[n-1].dist;o.pn++;o.pSum+=p;o.pLong=Math.max(o.pLong,p);if(p<=33)o.c1++;else if(p<=66)o.c2++;else o.c3++}
    else o.aces++;
  });
  return o;
}
function derive(o){
  o.toPar=o.score-o.par;
  o.avgDrive=o.drvN?o.drvSum/o.drvN:null;
  o.avgPutt=o.pn?o.pSum/o.pn:null;
  o.c1Pct=o.pn?o.c1/o.pn*100:null;
  o.avgScore=o.holes?o.score/o.holes:null;
  return o;
}
const rm=r=>derive(sums(r));
function agg(rs){
  const t=zero();
  rs.forEach(r=>{const s=sums(r);for(const k in s){if(k==='long'||k==='pLong')t[k]=Math.max(t[k],s[k]);else t[k]+=s[k]}});
  t.rounds=rs.length;
  return derive(t);
}
const byDateDesc=(a,b)=>b.date.localeCompare(a.date)||0;
const byDateAsc=(a,b)=>a.date.localeCompare(b.date)||0;

const initials=n=>(n||'').trim().split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase()||'?';
function midAvg(rs){
  const d=[];rs.forEach(r=>r.holes.forEach(h=>{const t=h.throws;for(let k=1;k<t.length-1;k++)d.push(t[k].dist)}));
  return d.length?d.reduce((x,y)=>x+y,0)/d.length:null;
}
function workTips(kind,a,rs){
  const mid=midAvg(rs);
  if(kind==='driving')return {title:'Driving',num:a.avgDrive!=null?`Your first throws average ${Math.round(a.avgDrive)} ft`:'Play a round to see your driving number',tips:[
   {t:'Smooth beats strong',d:'A relaxed, level throw usually goes farther and straighter than a hard one.',g:'backhand'},
   {t:'Use a disc you can control',d:'Fairway or distance drivers are great, but a mid-range off the tee is fine while you build your form.',g:'discs'},
   {t:'Practice aiming',d:'Pick a tree or sign at the end of the fairway and throw at it.',g:'accuracy'}]};
  if(kind==='mid')return {title:'Mid-range',num:mid!=null?`Your middle throws average ${Math.round(mid)} ft`:'Throws between your first and last show up here',tips:[
   {t:'Get inside the circle',d:'Try to land within about 33 ft of the basket. It makes the next throw an easy putt.',g:'putting'},
   {t:'Pick a go-to mid-range',d:'Carry one mid-range you trust for approach throws and learn how it flies.',g:'discs'},
   {t:'Aim for control',d:'On approach throws, accurate beats far. Choose the safe landing spot.',g:'accuracy'}]};
  return {title:'Putting',num:a.avgPutt!=null?`Your putts average ${Math.round(a.avgPutt)} ft`:'Finish a hole to see your putting number',tips:[
   {t:'Build a routine',d:'Same stance, same breath, same follow-through every putt.',g:'putting'},
   {t:'Try the putting ladder',d:'Putt from 10, 15, 20 and 25 ft and move back after each make.',g:'ladder'},
   {t:'Track your progress',d:'Set a weekly goal in the Goals tab and watch your numbers improve.',g:'compare'}]};
}
function insights(a){
  if(!a.holes)return [{t:'Play a round to get tips',d:'Once you finish a few holes, Flite will show you what to practice.',g:'rules'}];
  const out=[];
  if(a.avgDrive!=null&&a.avgDrive<260)out.push({t:'Add distance to your first throw',d:`Your first throws average ${Math.round(a.avgDrive)} ft. A smooth, relaxed throw often goes farther.`,g:'backhand'});
  if(a.avgPutt!=null&&a.avgPutt<20)out.push({t:'Practice longer putts',d:`Your putts into the basket average ${Math.round(a.avgPutt)} ft. Try making putts from 20–33 ft.`,g:'putting'});
  if(a.avgScore!=null&&a.avgScore>3.5)out.push({t:'Save throws near the basket',d:`You use about ${f1(a.avgScore)} throws per hole. Getting close to the basket quickly saves the most throws.`,g:'putting'});
  if(!out.length)out.push({t:'Nice and steady',d:'Nothing stands out as a weak spot. Compare two of your rounds to spot small changes.',g:'compare'});
  return out.slice(0,2);
}

/* ---------- sample data ---------- */
const SAMPLE_DISCS=[
  {id:'d1',name:'Comet',type:'Distance Driver',nums:[12,5,-1,3]},
  {id:'d2',name:'Falcon',type:'Fairway Driver',nums:[9,5,-2,2]},
  {id:'d3',name:'Drift',type:'Midrange',nums:[5,5,-1,1]},
  {id:'d4',name:'Anchor',type:'Putter',nums:[2,3,0,1]}
];
function genRound(course,date,skill,seed,nHoles=18){
  const rnd=mulberry(seed),holes=[];
  for(let i=0;i<nHoles;i++){
    const len=holeLen(course,i),th=[];
    const tee=Math.round(len*Math.min(.97,.55+.3*skill+.15*rnd()));
    th.push({disc:rnd()<.5?'Comet':'Falcon',dist:tee,fair:null});
    const rem=len-tee;
    if(rem>50)th.push({disc:'Drift',dist:Math.round(rem*(.75+.25*rnd())),fair:null});
    let misses=0;while(misses<2&&rnd()<.5-.4*skill)misses++;
    for(let k=0;k<misses;k++)th.push({disc:'Anchor',dist:Math.round(8+rnd()*22),fair:null});
    th.push({disc:'Anchor',dist:Math.round(6+rnd()*(18+skill*14)),fair:null});
    holes.push({throws:th});
  }
  const hr=[8,10,13,17,18,19][Math.floor(rnd()*6)],mn=Math.floor(rnd()*4)*15;
  const start=new Date(+date.slice(0,4),+date.slice(5,7)-1,+date.slice(8,10),hr,mn).getTime();
  return {id:uid(),course,date,start,mins:Math.round(nHoles*(3.2+rnd()*1.6)),holes};
}
function loadSample(){
  const spec=[['Dretzka Park','2026-09-04',.25,11],['Brown Deer Park','2026-09-18',.35,12],['Dretzka Park','2026-10-02',.4,13],['Dretzka Park','2026-10-16',.55,14],['Dretzka Park','2026-10-30',.6,15],['Wales Community Park','2026-11-13',.7,16],['Dretzka Park',ago(4),.5,17,9],['Brown Deer Park',ago(1),.65,18]];
  S.rounds=spec.map(x=>genRound(...x));
  if(!S.discs.length)S.discs=JSON.parse(JSON.stringify(SAMPLE_DISCS));
  save();
}

/* ---------- guides ---------- */
const GUIDES=[
 {id:'rules',lvl:'Beginner',title:'Rules of the game',time:'3 min',body:[
  'Disc golf is played like golf: finish every hole in as few throws as you can, and the lowest total score wins.',
  '• Throw your first shot from the tee area.',
  '• Each next throw is made from where your previous disc came to rest (mark it with a mini disc).',
  '• A hole is finished when your disc comes to rest supported by the basket.',
  '• If a disc lands out of bounds, add one penalty throw and play from the last in-bounds spot (unless the course posts different rules).',
  '• Keep your balance behind your marker when putting. Do not step past it as you release.']},
 {id:'discs',lvl:'Beginner',title:'Know your discs',time:'3 min',body:[
  'Most bags hold four kinds of discs, from slowest to fastest:',
  '• Putters: for short throws and putting. Very stable and easy to control.',
  '• Midranges: accurate approach and mid-distance throws.',
  '• Fairway drivers: a step up in speed with controlled distance.',
  '• Distance drivers: fastest and farthest. Best once your form is consistent.',
  'Beginners usually do well with putters and mid-ranges. Add the discs you carry in the Bag tab.']},
 {id:'backhand',lvl:'Beginner',title:'The backhand throw',time:'4 min',body:[
  '• Grip: hold the rim with your thumb on top and fingers curled under the edge.',
  '• Stance: stand side-on to your target with your weight on your back foot.',
  '• Reach back, then pull the disc across your chest in a straight line toward your target.',
  '• Release flat and follow through. Snap your wrist at the end, not the start.',
  'Aim for smooth and level before you chase power. Distance follows good timing.']},
 {id:'putting',lvl:'Beginner',title:'Putting fundamentals',time:'3 min',body:[
  '• Circle 1 is within 10 m (about 33 ft) of the basket. Circle 2 is 10–20 m (about 33–66 ft).',
  '• Stay balanced, pick a spot on the chains, and keep your follow-through toward the target.',
  '• Use a consistent routine every time. Consistency matters more than power.',
  'In Flite, the last throw you log on each hole counts as your putt, so your putting stats come from those throws.']},
 {id:'etiquette',lvl:'Beginner',title:'Course etiquette',time:'2 min',body:[
  '• Let groups ahead clear before you throw.',
  '• Stay quiet and still while others throw, and stand out of their line.',
  '• Shout "fore" if your disc heads toward people.',
  '• Pack out what you pack in and leave the course tidy.']},
 {id:'accuracy',lvl:'Advanced',title:'Drill: fairway accuracy',time:'10 min',body:[
  'Pick a target about 200–250 ft away with a clear fairway line.',
  '• Throw 10 drives with the same disc and count how many finish in the fairway.',
  '• Record the number, then repeat with a slower disc and compare.',
  '• Retest every week and write down your number so you can see your progress.']},
 {id:'ladder',lvl:'Advanced',title:'Drill: putting ladder',time:'15 min',body:[
  'Stand at 10, 15, 20, 25 and 30 ft from the basket.',
  '• Throw 5 putts from each distance and count the makes.',
  '• Move back only when you hit 4 out of 5; step in if you hit 2 or fewer.',
  '• Set a putting goal in Flite to track your average putt distance or longest putt.']},
 {id:'compare',lvl:'Advanced',title:'Reading your trends',time:'4 min',body:[
  'Open Progress → History and use Compare rounds to put two rounds side by side.',
  '• Look for the metric that changed the most, not just the final score.',
  '• Compare similar courses when you can, since hole lengths change the numbers.',
  '• Pick one thing to improve for the next three rounds, then re-check.']}
];

/* ---------- icons ---------- */
const IC={
 home:'<path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"/>',
 bag:'<path d="M8 6a4 4 0 018 0"/><path d="M6 8h12a1 1 0 011 1v11H5V9a1 1 0 011-1z"/><path d="M9 14h6"/>',
 play:'<circle cx="12" cy="12" r="9"/><path d="M10 8l6 4-6 4z"/>',
 stats:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
 goals:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
 profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>'
};
const NAV=[['home','Home'],['bag','Bag'],['play','Play'],['goals','Goals'],['stats','Activity']];
const logo=(h=44)=>`<svg class="logo" viewBox="0 0 220 70" height="${h}" role="img" aria-label="Flite"><path d="M44 28C84 8 140 4 176 13" fill="none" stroke="#1DDDFD" stroke-width="3" stroke-linecap="round"/><ellipse cx="182" cy="13" rx="15" ry="5.5" fill="#1DDDFD" transform="rotate(-12 182 13)"/><text x="110" y="62" text-anchor="middle" font-family="Roboto,Arial,sans-serif" font-weight="900" font-style="italic" font-size="54" fill="#FAFBFD" letter-spacing="-1">Flite</text></svg>`;

/* ---------- views ---------- */
function vAuth(){
  const f=ui.form,err=ui.err?`<div class="err" role="alert">${esc(ui.err)}</div>`:'';
  if(ui.auth==='welcome')return `<div class="scroll"><div class="welcome">${logo(90)}<p style="font-size:22px;font-style:italic;margin:0 0 18px">Make every throw count.</p>
   <button class="btn" data-a="auth" data-v="create">Create Account</button>
   <button class="btn sec" data-a="auth" data-v="login">Log in</button>
   <button class="btn ghost" data-a="demo">Explore the demo as Alex</button></div></div>`;
  if(ui.auth==='create')return `<div class="scroll"><div style="text-align:center;margin-top:10px">${logo(70)}</div>
   <form data-submit="create" novalidate>
    <label for="name">Full Name</label><input id="name" name="name" autocomplete="name" placeholder="Enter your name" value="${esc(f.name||'')}">
    <label for="email">Email Address</label><input id="email" name="email" type="email" autocomplete="email" placeholder="Enter your email" value="${esc(f.email||'')}">
    <label for="pw">Password</label><input id="pw" name="pw" type="password" autocomplete="new-password" placeholder="Create a password (6+ characters)" value="${esc(f.pw||'')}">
    ${err}
    <div style="margin-top:28px"><button class="btn" type="submit">Create Account</button></div>
   </form>
   <p class="link">Already have an account? <button data-a="auth" data-v="login">Log in</button></p>
   ${S.user?'<p class="note" style="text-align:center">Creating a new account replaces the one saved on this device.</p>':''}</div>`;
  return `<div class="scroll"><div style="text-align:center;margin-top:10px">${logo(70)}</div>
   <form data-submit="login" novalidate>
    <label for="email">Email Address</label><input id="email" name="email" type="email" autocomplete="email" placeholder="Enter your email" value="${esc(f.email||'')}">
    <label for="pw">Password</label><input id="pw" name="pw" type="password" autocomplete="current-password" placeholder="Enter your password" value="${esc(f.pw||'')}">
    ${err}
    <div style="margin-top:28px"><button class="btn" type="submit">Log in</button></div>
   </form>
   <p class="link">New to Flite? <button data-a="auth" data-v="create">Create Account</button></p>
   <div style="text-align:center"><button class="btn ghost" data-a="demo">Explore the demo as Alex</button></div></div>`;
}

function recentItem(r){const m=rm(r);return `<button class="item" data-a="round" data-v="${r.id}"><div><div class="t">${fmtDate(r.date)} · ${esc(r.course)}</div><div class="d">${plural(m.holes,'hole')} · ${plural(m.score,'throw')}</div></div><span class="pill fill">${parShort(m.toPar)}</span></button>`}

function emptyRounds(){return `<div class="card"><h3>No rounds yet</h3><p class="sub" style="margin:0 0 12px">Start a round to see your activity here, or explore with sample rounds.</p><div class="stack"><button class="btn" data-a="go" data-v="play">Start New Round</button><button class="btn sec" data-a="sample">Load sample rounds</button></div></div>`}

const heroArt=()=>`<svg class="heroart" viewBox="0 0 360 560" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
 <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#001234"/><stop offset=".45" stop-color="#1B2A6B"/><stop offset=".72" stop-color="#C45A6E"/><stop offset="1" stop-color="#FF9F43"/></linearGradient><radialGradient id="glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFE3A8" stop-opacity=".95"/><stop offset="1" stop-color="#FFB86B" stop-opacity="0"/></radialGradient></defs>
 <rect width="360" height="560" fill="url(#sky)"/>
 <circle cx="250" cy="372" r="120" fill="url(#glow)"/><circle cx="250" cy="372" r="34" fill="#FFE9BA"/>
 <path d="M0 400 Q70 360 140 392 T290 380 T360 396 V560 H0Z" fill="#2A2F6B"/>
 <g fill="#16224F"><path d="M30 410l14-48 14 48z"/><path d="M52 410l12-38 12 38z"/><path d="M292 404l13-44 13 44z"/><path d="M318 406l11-34 11 34z"/></g>
 <path d="M0 418 Q120 396 240 414 T360 410 V560 H0Z" fill="#0B1A45"/>
 <g transform="translate(20 60) scale(.8)">
  <g stroke="#FAFBFD" stroke-width="3.5" stroke-linecap="round" fill="none"><line x1="300" y1="332" x2="300" y2="425"/><ellipse cx="300" cy="330" rx="28" ry="7"/></g>
  <g stroke="#CFE0FF" stroke-width="1.6" stroke-dasharray="2 4"><line x1="274" y1="332" x2="286" y2="372"/><line x1="288" y1="336" x2="294" y2="374"/><line x1="312" y1="336" x2="306" y2="374"/><line x1="326" y1="332" x2="314" y2="372"/></g>
  <ellipse cx="300" cy="374" rx="22" ry="6" fill="#0B1A45" stroke="#1DDDFD" stroke-width="3"/>
  <g stroke="#06102E" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke-width="9">
   <path d="M98 330 L100 372 L112 420"/><path d="M98 330 L72 366 L46 410"/>
   <path d="M98 330 L116 266"/>
   <path d="M116 270 L162 262 L204 238"/><path d="M116 274 L84 284 L64 304"/>
  </g>
  <circle cx="124" cy="246" r="12" fill="#06102E"/>
  <path d="M104 262 L134 262 L122 330 L92 330Z" fill="#06102E"/>
  <g transform="rotate(-14 236 224)"><ellipse cx="236" cy="224" rx="19" ry="6" fill="#1DDDFD"/><ellipse cx="236" cy="222" rx="12" ry="3" fill="#7FE9FB"/></g>
  <g stroke="#1DDDFD" stroke-linecap="round" opacity=".7"><line x1="206" y1="236" x2="170" y2="248" stroke-width="3"/><line x1="214" y1="226" x2="186" y2="232" stroke-width="2"/><line x1="206" y1="246" x2="184" y2="256" stroke-width="2"/></g>
 </g>
</svg>`;
const EVENTS=[
 {id:'e1',in:5,time:'9:00 AM',title:'Saturday Doubles League',where:'Dretzka Park',blurb:'Team up with a partner for a relaxed doubles round. All skill levels welcome.',a:['#0A1D47','#1DDDFD'],art:'discs'},
 {id:'e2',in:11,time:'5:30 PM',title:'Twilight Putting Night',where:'Brown Deer Park',blurb:'Sharpen your putting at sunset with fun challenges and prizes.',a:['#2A1B5C','#FF8A3D'],art:'basket'},
 {id:'e3',in:13,time:'11:00 AM',title:'Beginner Clinic',where:'Wales Community Park',blurb:'Learn grip, stance and the backhand throw from friendly local players.',a:['#0B3B3A','#7BE0A4'],art:'target'},
 {id:'e4',in:33,time:'6:00 PM',title:'Glow Disc Charity Round',where:'Dretzka Park',blurb:'A night round with glow discs. Come out, throw and support a good cause.',a:['#12002E','#C9A8FF'],art:'glow'}
];
function eventArt(e){
  const [bg,ac]=e.a,sh={
   discs:`<g transform="rotate(-12 180 250)"><ellipse cx="150" cy="250" rx="70" ry="22" fill="${ac}"/><ellipse cx="150" cy="244" rx="46" ry="10" fill="#fff" opacity=".35"/></g><g transform="rotate(10 250 330)"><ellipse cx="250" cy="330" rx="56" ry="18" fill="#FAFBFD" opacity=".9"/></g>`,
   basket:`<g stroke="#FAFBFD" stroke-width="5" stroke-linecap="round" fill="none"><line x1="180" y1="250" x2="180" y2="420"/><ellipse cx="180" cy="244" rx="52" ry="12"/></g><g stroke="#FFD9B0" stroke-width="2" stroke-dasharray="3 5"><line x1="130" y1="248" x2="156" y2="330"/><line x1="230" y1="248" x2="204" y2="330"/><line x1="180" y1="256" x2="180" y2="330"/></g><ellipse cx="180" cy="334" rx="30" ry="9" fill="#12002E" stroke="${ac}" stroke-width="4"/><circle cx="270" cy="120" r="44" fill="#FFE3A8" opacity=".9"/>`,
   target:`<g fill="none" stroke="${ac}" stroke-width="10"><circle cx="180" cy="290" r="92"/><circle cx="180" cy="290" r="56" opacity=".8"/></g><circle cx="180" cy="290" r="20" fill="#FAFBFD"/><g transform="rotate(-18 280 180)"><ellipse cx="280" cy="180" rx="44" ry="14" fill="#1DDDFD"/></g>`,
   glow:`<g filter="url(#blur)"><ellipse cx="130" cy="260" rx="64" ry="20" fill="#FF4FD8" transform="rotate(-10 130 260)"/><ellipse cx="240" cy="330" rx="56" ry="18" fill="#1DDDFD" transform="rotate(12 240 330)"/><ellipse cx="210" cy="190" rx="44" ry="14" fill="#7BFF8F" transform="rotate(-4 210 190)"/></g><g><ellipse cx="130" cy="260" rx="64" ry="20" fill="none" stroke="#FFB3F1" stroke-width="3" transform="rotate(-10 130 260)"/><ellipse cx="240" cy="330" rx="56" ry="18" fill="none" stroke="#B6F6FF" stroke-width="3" transform="rotate(12 240 330)"/><ellipse cx="210" cy="190" rx="44" ry="14" fill="none" stroke="#C9FFD0" stroke-width="3" transform="rotate(-4 210 190)"/></g>`}[e.art];
  return `<svg class="evart" viewBox="0 0 360 560" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="eg${e.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${bg}"/><stop offset="1" stop-color="#001234"/></linearGradient><filter id="blur"><feGaussianBlur stdDeviation="8"/></filter></defs><rect width="360" height="560" fill="url(#eg${e.id})"/>${sh}</svg>`;
}
function vHome(){
  const ev=EVENTS.map(e=>{const d=ago(-e.in),on=(S.interest||[]).includes(e.id);
    return `<section class="event" aria-label="${esc(e.title)}">${eventArt(e)}<div class="evshade"></div><div class="evbody"><span class="evtag">Sample event</span><div class="evdate">${longDay(d)} · ${e.time}</div><h2 class="evtitle">${esc(e.title)}</h2><div class="evwhere">${esc(e.where)}</div><p class="evblurb">${esc(e.blurb)}</p><button class="btn${on?' sec':''}" data-a="interest" data-v="${e.id}" aria-pressed="${on}">${on?'✓ You’re interested':'I’m interested'}</button></div></section>`}).join('');
  return `<div class="scroll home"><section class="hero">${heroArt()}<div class="hbody"><h1 class="motto">Never stop<br>throwing</h1></div><div class="hcta"><button class="btn" data-a="go" data-v="play">${S.active?'Resume playing':'Start playing'}</button><div class="hdown" aria-hidden="true">Events ↓</div></div></section>
  <div class="evhead">Events</div>${ev}
  <section class="learn"><h2>New to disc golf?</h2><p>Learn the rules, discs and your first throw.</p><button class="btn sec" data-a="guides" data-v="home">Open the guides</button></section></div>`;
}

/* ---------- weekly goals ---------- */
const GOAL_TYPES={
 rounds:{label:'Play rounds',hint:'Finish rounds this week',q:'How many rounds?',unit:'rounds',presets:[1,2,3],title:n=>`Play ${plural(n,'round')}`,val:a=>a.rounds},
 holes:{label:'Play holes',hint:'Total holes you throw',q:'How many holes?',unit:'holes',presets:[9,18,36],title:n=>`Play ${plural(n,'hole')}`,val:a=>a.holes},
 putt:{label:'Sink a long putt',hint:'Your farthest putt of the week',q:'How far? (feet)',unit:'ft',presets:[20,30,40],title:n=>`Sink a ${n} ft putt`,val:a=>a.pLong||0},
 throw:{label:'Throw far',hint:'Your farthest throw of the week',q:'How far? (feet)',unit:'ft',presets:[250,300,350],title:n=>`Throw ${n} ft or farther`,val:a=>a.long||0}
};
function weekRange(off){
  const dow=(new Date().getDay()+6)%7;           // Monday = 0
  const start=ago(dow+7*off),end=ago(dow+7*off-6);
  return {start,end,dow};
}
const weekRounds=off=>{const w=weekRange(off);return S.rounds.filter(r=>r.date>=w.start&&r.date<=w.end)};
function goalProg(g,off=0){
  const T=GOAL_TYPES[g.type],cur=T.val(agg(weekRounds(off)));
  return {cur,pct:Math.max(0,Math.min(100,cur/g.target*100)),done:cur>=g.target,T};
}

const DTYPES={
  'Putter':{label:'Putter',desc:'Short, gentle throws near the basket',color:'#1DDDFD'},
  'Midrange':{label:'Mid-range',desc:'Everyday throws with good control',color:'#8FA8FF'},
  'Fairway Driver':{label:'Fairway driver',desc:'Longer throws with control',color:'#FF8FB1'},
  'Distance Driver':{label:'Distance driver',desc:'Your farthest throws',color:'#FFD166'}
};
const discIcon=(c,size=44)=>`<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true" style="flex:none"><circle cx="24" cy="24" r="22" fill="${c}"/><circle cx="24" cy="24" r="14" fill="none" stroke="rgba(0,18,52,.35)" stroke-width="3"/><circle cx="24" cy="24" r="5" fill="rgba(0,18,52,.25)"/></svg>`;
function vBag(){
  const a=S.rounds.flatMap(r=>r.holes.flatMap(h=>h.throws));
  const use=n=>{const t=a.filter(x=>x.disc===n);return {n:t.length,avg:t.length?avg(t.map(x=>x.dist)):null}};
  const f=ui.form,sel=f.dtype||'Putter';
  const rows=S.discs.map(d=>{
    const T=DTYPES[d.type]||DTYPES.Putter,u=use(d.name);
    return `<div class="drow">${discIcon(T.color,40)}<div class="dmid"><div class="nm">${esc(d.name)}</div><div class="am">${T.label}${u.n?` · thrown ${plural(u.n,'time')} · about ${Math.round(u.avg)} ft`:' · not thrown yet'}</div></div><button class="dx" data-a="deldisc" data-v="${d.id}" aria-label="Remove ${esc(d.name)}">Remove</button></div>`}).join('');
  const kinds=Object.keys(DTYPES).map(k=>{const T=DTYPES[k],on=sel===k;return `<button type="button" class="kind${on?' on':''}" data-a="dtype" data-v="${k}" role="radio" aria-checked="${on}">${discIcon(T.color,30)}<div class="dmid"><div class="nm">${T.label}</div><div class="am">${T.desc}</div></div>${on?'<span class="kchk" aria-hidden="true">✓</span>':''}</button>`}).join('');
  return `<div class="scroll stats"><h1>Bag</h1><p class="sub" style="margin:0">The discs you carry</p>
  <h2 class="sech">Your discs</h2>
  ${S.discs.length?`<div class="alist">${rows}</div>`:`<p class="quiet" style="margin:6px 0 10px">Your bag is empty.</p><button class="btn ghost left" data-a="starter">+ Add a starter set</button>`}
  <h2 class="sech">Add a disc</h2>
  <form data-submit="adddisc" novalidate class="flatform">
   <label class="s" for="dname" style="margin-top:0">Name</label><input id="dname" name="dname" placeholder="For example: My blue putter" value="${esc(f.dname||'')}">
   <label class="s">Choose what kind of disc</label>
   <div class="kinds" role="radiogroup" aria-label="Choose what kind of disc">${kinds}</div>
   ${ui.err?`<div class="err" role="alert">${esc(ui.err)}</div>`:''}
   <div style="margin-top:22px"><button class="btn" type="submit">Add to bag</button></div>
  </form></div>`;
}

/* --- map --- */
const courseById=id=>ui.map.courses.find(c=>c.id===id);
const fmtMi=d=>d==null?'':(d<10?d.toFixed(1):Math.round(d))+' mi';
function ensureMap(){if(S.active||ui.map.status!=='idle')return;if(S.locOk)locate();else ui.map.status='ask'}
function locate(){
  ui.map.status='locating';
  let done=false;
  const finish=(pos,why)=>{if(done)return;done=true;clearTimeout(timer);ui.map.pos=pos;ui.map.locErr=pos?'':(why||'unavailable');if(pos){S.locOk=true;save()}else if(why==='denied'){S.locOk=false;save()}loadCourses()};
  const timer=setTimeout(()=>finish(null,'unavailable'),8000);
  if(typeof navigator==='undefined'||!navigator.geolocation){finish(null,'unavailable');return}
  try{navigator.geolocation.getCurrentPosition(p=>finish({lat:p.coords.latitude,lon:p.coords.longitude}),e=>finish(null,e&&e.code===1?'denied':'unavailable'),{timeout:7000,maximumAge:600000,enableHighAccuracy:false})}catch(e){finish(null,'unavailable')}
}
async function overpass(p){
  const q=`[out:json][timeout:20];(nwr["leisure"="disc_golf_course"](around:80000,${p.lat},${p.lon});nwr["sport"="disc_golf"](around:80000,${p.lat},${p.lon}););out center tags 120;`;
  const ctl=typeof AbortController!=='undefined'?new AbortController():null;
  const to=setTimeout(()=>ctl&&ctl.abort(),14000);
  const res=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',body:'data='+encodeURIComponent(q),headers:{'Content-Type':'application/x-www-form-urlencoded'},signal:ctl?ctl.signal:undefined});
  clearTimeout(to);
  if(!res.ok)throw new Error('overpass '+res.status);
  const j=await res.json(),out=[];
  (j.elements||[]).forEach(e=>{
    const lat=e.lat!=null?e.lat:e.center&&e.center.lat,lon=e.lon!=null?e.lon:e.center&&e.center.lon;
    if(lat==null||lon==null)return;
    const t=e.tags||{},h=parseInt(t.holes||t['golf:holes']||t['disc_golf:holes'],10);
    const c={id:e.type+e.id,name:t.name||t['name:en']||'Disc golf course',lat,lon,holes:h>=1&&h<=36?h:18};
    if(!out.some(o=>o.name===c.name&&miles(o,c)<.3))out.push(c);
  });
  return out;
}
async function loadCourses(){
  ui.map.status='loading';render();
  const pos=ui.map.pos;let list=null,src='bundled';
  if(pos){try{list=await overpass(pos);if(list&&list.length)src='live'}catch(e){list=null}}
  if(!list||!list.length){list=BUNDLED.map(c=>({...c}));src='bundled'}
  list.forEach(c=>{c.dist=pos?miles(pos,c):null});
  if(pos)list.sort((a,b)=>a.dist-b.dist);
  list=list.slice(0,25);
  ui.map=Object.assign(ui.map,{status:'ready',courses:list,src,sel:list[0].id,zoom:null,center:null});
  render();
}
function mapHtml(){
  return `<div class="map" id="map" role="group" aria-label="Map of nearby disc golf courses"><div class="mtiles"></div><div class="mpins"></div><div class="mctl"><button data-a="mapzoom" data-v="1" aria-label="Zoom in">+</button><button data-a="mapzoom" data-v="-1" aria-label="Zoom out">−</button></div><div class="mattr">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a></div></div>`;
}
/* Simplified offline basemap: roads, parks and water seeded per tile so neighbouring tiles line up.
   Real OpenStreetMap tiles are drawn on top when they can load. */
function rnd(a,b,c){let h=(a*374761393+b*668265263+c*2147483647)|0;h=(h^(h>>>13))*1274126177|0;h=h^(h>>>16);return (h>>>0)/4294967296}
function baseTile(tx,ty,x,y){
  const T=TILE,v=[],hz=[];
  for(let k=0;k<3;k++){v.push(Math.round(rnd(tx,k,1)*T));hz.push(Math.round(rnd(ty,k,2)*T))}
  let g='';
  if(rnd(tx,ty,3)>.45){const cx=rnd(tx,ty,4)*T,cy=rnd(tx,ty,5)*T,r=30+rnd(tx,ty,6)*50;g+=`<ellipse cx="${cx|0}" cy="${cy|0}" rx="${r|0}" ry="${(r*.7)|0}" fill="#12493f" opacity=".75"/>`}
  if(rnd(tx,ty,7)>.8){g+=`<path d="M0 ${(rnd(tx,ty,8)*T)|0} Q${T/2} ${(rnd(tx,ty,9)*T)|0} ${T} ${(rnd(tx,ty,10)*T)|0} L${T} ${T} L0 ${T}Z" fill="#17407a" opacity=".8"/>`}
  v.forEach((p,i)=>g+=`<line x1="${p}" y1="0" x2="${p}" y2="${T}" stroke="${i?'#1d3a7c':'#2b4b97'}" stroke-width="${i?2:4}"/>`);
  hz.forEach((p,i)=>g+=`<line x1="0" y1="${p}" x2="${T}" y2="${p}" stroke="${i?'#1d3a7c':'#2b4b97'}" stroke-width="${i?2:4}"/>`);
  return `<svg class="mbase" width="${T}" height="${T}" viewBox="0 0 ${T} ${T}" aria-hidden="true" style="left:${x}px;top:${y}px">${g}</svg>`;
}
function layoutMap(){
  const el=document.getElementById('map');
  if(!el||ui.map.status!=='ready')return;
  const m=ui.map,W=el.clientWidth||340,H=el.clientHeight||280;
  if(m.zoom==null){
    const pts=m.courses.slice(0,6).map(c=>({lat:c.lat,lon:c.lon}));if(m.pos)pts.push(m.pos);
    const la=pts.map(p=>p.lat),lo=pts.map(p=>p.lon);
    m.center={lat:(Math.min(...la)+Math.max(...la))/2,lon:(Math.min(...lo)+Math.max(...lo))/2};
    let z=14;
    for(;z>3;z--){const w=Math.abs(mx(Math.max(...lo),z)-mx(Math.min(...lo),z)),h=Math.abs(my(Math.min(...la),z)-my(Math.max(...la),z));if(w<=W-90&&h<=H-110)break}
    m.zoom=z;
  }
  const z=m.zoom,n=2**z,left=mx(m.center.lon,z)-W/2,top=my(m.center.lat,z)-H/2;
  let tiles='';
  for(let tx=Math.floor(left/TILE);tx<=Math.floor((left+W)/TILE);tx++){
    for(let ty=Math.floor(top/TILE);ty<=Math.floor((top+H)/TILE);ty++){
      if(ty<0||ty>=n)continue;
      const wx=((tx%n)+n)%n;
      tiles+=baseTile(tx,ty,Math.round(tx*TILE-left),Math.round(ty*TILE-top));
      tiles+=`<img alt="" src="https://tile.openstreetmap.org/${z}/${wx}/${ty}.png" style="left:${Math.round(tx*TILE-left)}px;top:${Math.round(ty*TILE-top)}px">`;
    }
  }
  const pin=c=>{const on=c.id===m.sel;return `<button class="pin${on?' sel':''}" style="left:${Math.round(mx(c.lon,z)-left)}px;top:${Math.round(my(c.lat,z)-top)}px" data-a="mapsel" data-v="${esc(c.id)}" aria-label="${esc(c.name)}${c.dist!=null?', '+fmtMi(c.dist)+' away':''}" aria-pressed="${on}"><svg viewBox="0 0 32 42" aria-hidden="true"><path d="M16 1C8 1 2 7 2 15c0 10 14 26 14 26s14-16 14-26C30 7 24 1 16 1z"/><circle cx="16" cy="15" r="5.5"/></svg></button>`};
  const sel=m.courses.find(c=>c.id===m.sel);
  let pins=m.courses.filter(c=>c.id!==m.sel).map(pin).join('')+(sel?pin(sel):'');
  if(m.pos&&!m.isSearch)pins+=`<span class="you" style="left:${Math.round(mx(m.pos.lon,z)-left)}px;top:${Math.round(my(m.pos.lat,z)-top)}px" role="img" aria-label="Your location"></span>`;
  el.querySelector('.mtiles').innerHTML=tiles;
  el.querySelector('.mpins').innerHTML=pins;
  el.querySelectorAll('.mtiles img').forEach(i=>i.addEventListener('error',()=>{i.remove();const a=el.querySelector('.mattr');if(a&&!a.dataset.basic){a.dataset.basic=1;a.textContent='Simplified map'}}));
}

/* --- play --- */
function activeTotals(){return rm(S.active)}
const curDisc=()=>{const n=S.curDisc;return S.discs.some(d=>d.name===n)?n:(S.discs[0]?S.discs[0].name:'Unspecified')};
let resTimer,walkTimer,finTimer;const WALK_MS=5000;
function doFinish(){
  const r=S.active;
  if(!r||!r.holes.some(played)){toast('Throw at least once before finishing');return false}
  const done={id:r.id,course:r.course,date:r.date,start:r.start,mins:r.start?Math.max(1,Math.round((Date.now()-r.start)/60000)):null,holes:r.holes};
  S.rounds.push(done);S.active=null;save();
  ui.t={phase:'idle'};ui.confirm=null;ui.screen='stats';ui.sheet=null;ui.sheetClosing=false;
  const m=rm(done),v=verdict(m);
  ui.fin={id:done.id,cheer:v.cheer,tone:v.tone,line:`${plural(m.score,'throw')} · ${parWords(m.toPar)}`,course:done.course};
  clearTimeout(finTimer);finTimer=setTimeout(()=>{endFin();render()},2400);
  return true;
}
function endFin(){
  if(!ui.fin)return;clearTimeout(finTimer);
  const id=ui.fin.id,r=S.rounds.find(x=>x.id===id);ui.fin=null;
  if(r){ui.screen='stats';ui.sheet=id;ui.sheetClosing=false;ui.form={note:r.note||''}}
  render();
}
function finishOverlay(){
  const f=ui.fin;
  const dots=['great','good'].includes(f.tone)?Array.from({length:16},(_,k)=>`<i style="--x:${(k-7.5)*18}px;--d:${(k%5)*.07}s;background:${['#1DDDFD','#FAFBFD','#FFD166'][k%3]}"></i>`).join(''):'';
  return `<div class="result fin" data-a="skipfin" role="button" tabindex="0" aria-label="Round over. ${esc(f.cheer)} Tap to see your scoreboard"><div class="rhole">Round over</div><div class="rscene" aria-hidden="true"><svg viewBox="0 0 200 170"><circle cx="100" cy="86" r="62" fill="none" stroke="#1DDDFD" stroke-width="6" class="finring"/><path d="M70 88l22 22 40-46" fill="none" stroke="#FAFBFD" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" class="fincheck"/></svg><span class="rconf">${dots}</span></div><div class="rword">${esc(f.cheer)}</div><div class="rsub">${esc(f.line)}</div><div class="rmeta">${esc(f.course)}</div><div class="rnext">Next: your scoreboard</div><div class="rbar"><i style="animation-duration:2.4s"></i></div></div>`;
}
function settleResult(){
  clearTimeout(resTimer);
  const r=ui.result;ui.result=null;
  if(!r||!S.active)return;
  if(r.last)doFinish();
  else{S.active.cur++;ui.t={phase:'idle'};ui.err='';save()}
}
function resultOverlay(){
  const r=ui.result;
  const dots=r.tone==='under'||r.tone==='ace'?Array.from({length:14},(_,k)=>`<i style="--x:${(k-6.5)*20}px;--d:${(k%5)*.07}s;background:${['#1DDDFD','#FAFBFD','#FFD166'][k%3]}"></i>`).join(''):'';
  return `<div class="result ${r.tone}" data-a="skipres" role="button" tabindex="0" aria-label="${esc(r.word)} Tap to continue">
   <div class="rhole">Hole ${r.hole}</div>
   <div class="rscene" aria-hidden="true">
    <svg viewBox="0 0 200 170"><g stroke="#FAFBFD" fill="none" stroke-width="3" stroke-linecap="round"><line x1="100" y1="98" x2="100" y2="160"/><line x1="70" y1="160" x2="130" y2="160"/></g><g class="rchains"><ellipse cx="100" cy="44" rx="30" ry="7" fill="none" stroke="#FAFBFD" stroke-width="2.5"/><g stroke="#9FB0D6" stroke-width="2" stroke-dasharray="2 4"><line x1="72" y1="46" x2="80" y2="96"/><line x1="86" y1="51" x2="90" y2="98"/><line x1="114" y1="51" x2="110" y2="98"/><line x1="128" y1="46" x2="120" y2="96"/></g><ellipse cx="100" cy="98" rx="34" ry="9" fill="#0A1D47" stroke="#1DDDFD" stroke-width="3"/></g></svg>
    <span class="rdisc"></span><span class="rconf">${dots}</span>
   </div>
   <div class="rword">${esc(r.word)}</div>
   <div class="rsub">${esc(r.sub)}</div>
   <div class="rmeta">${plural(r.throws,'throw')} · par ${r.par}</div>
   <div class="rmeta">${esc(r.round)}</div>
   <div class="rnext">${r.last?'Next: your scoreboard':'Next: Hole '+(r.hole+1)}</div>
   <div class="rbar"><i></i></div></div>`;
}
function vPlay(){
  if(!S.active){
    const m=ui.map,sel=courseById(m.sel);
    let top='',body='';
    if(m.status==='ask'){
      return `<div class="scroll"><h1>Start a Round</h1><div class="card" style="text-align:center;padding:26px 18px;margin-top:14px"><svg viewBox="0 0 32 42" width="56" height="72" aria-hidden="true" style="fill:var(--cyan)"><path d="M16 1C8 1 2 7 2 15c0 10 14 26 14 26s14-16 14-26C30 7 24 1 16 1z"/><circle cx="16" cy="15" r="5.5" fill="#001234"/></svg><h3 style="margin:12px 0 6px;font-size:22px">Find courses near you</h3><p class="sub" style="margin:0 0 18px">Flite uses your phone’s location once to find disc golf courses nearby. Your location stays on your device and isn’t saved to any account.</p><button class="btn" data-a="maploc">Allow location &amp; find courses</button><div style="margin-top:8px"><button class="btn ghost" data-a="mapskip">Not now, show sample courses</button></div></div></div>`;
    }
    if(m.status!=='ready'){
      body=`<div class="card" style="text-align:center" role="status"><div class="spin" aria-hidden="true"></div><h3>${m.status==='loading'?'Finding courses near you…':'Finding your location…'}</h3></div>`;
    }else{
      top=m.src==='live'?(m.isSearch?`Disc golf courses near ${esc(m.where||'that area')}`:'Disc golf courses near you'):m.pos?'We couldn’t load courses near you, so these are sample Milwaukee-area courses.':m.locErr==='denied'?'Location is turned off for this app. Allow it in your browser or phone settings, then tap Use my location. Showing sample courses for now.':m.locErr==='unavailable'?'We couldn’t get your location here, so these are sample Milwaukee-area courses.':'Showing sample Milwaukee-area courses. Tap Use my location to see courses near you.';
      const chips=m.courses.map(c=>`<button class="chip${c.id===m.sel?' on':''}" data-a="mapsel" data-v="${esc(c.id)}" aria-pressed="${c.id===m.sel}">${esc(c.name)}${c.dist!=null?' · '+fmtMi(c.dist):''}</button>`).join('');
      body=`${mapHtml()}<div class="chiprow" aria-label="Nearby courses">${chips}</div>
      ${sel?`<div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:10px"><div><div style="font-weight:700;font-size:18px">${esc(sel.name)}</div><div class="muted small">${[fmtMi(sel.dist),sel.holes+' holes'].filter(Boolean).join(' · ')}</div></div><a class="pill" href="https://www.google.com/maps/search/?api=1&query=${sel.lat},${sel.lon}" target="_blank" rel="noopener">Open in Maps</a></div>`:''}
      <form data-submit="mapsearch" novalidate class="flatform" style="margin-top:6px"><label class="s" for="mq" style="margin-top:0">Look in another area</label><div style="display:flex;gap:10px;align-items:flex-end"><input id="mq" name="mq" placeholder="City or ZIP code" value="${esc(ui.form.mq||'')}" style="flex:1"><button class="btn sm" type="submit">Search</button></div>${m.searchErr?`<div class="err" role="alert">${esc(m.searchErr)}</div>`:''}</form>
      ${m.pos&&!m.isSearch?'':'<button class="btn ghost" data-a="maploc">Use my location</button>'}`;
    }
    return `<div class="scroll"><h1>Start a Round</h1><p class="sub" style="margin-bottom:10px" aria-live="polite">${top||'Tap a pin to choose your course'}</p>
    ${body}
    <div style="margin-top:8px"><button class="btn" data-a="startround" ${sel?'':'disabled'}>Start Round</button></div>
    <p class="note" style="text-align:center">Tap a pin to choose a course. Hole lengths are simulated in this prototype.</p></div>`;
  }
  const r=S.active,nH=r.holes.length,i=r.cur,h=r.holes[i],len=holeLen(r.course,i),par=parOf(r.course,i);
  const cnt=h.throws.length,tot=activeTotals(),lastHole=i===nH-1,t=ui.t;
  const remain=Math.max(0,len-h.throws.reduce((s,x)=>s+x.dist,0));
  const hint=t.phase==='flight'?'Walk to your disc. Flite measures it for you.':t.phase==='failed'?'Couldn’t measure that one. Tap to try again, or type the distance below.':cnt?`Throw ${cnt+1} · about ${remain} ft to the basket`:`Throw 1 · ${len} ft to the basket`;
  const links=[];
  if(t.phase!=='manual'){
    if(cnt>0)links.push(`<button class="btn ghost mute" data-a="undo" data-v="${cnt-1}">Undo last throw</button>`);
    links.push(`<button class="btn ghost mute" data-a="tmanual">Type distance</button>`);
    if(cnt===0&&!lastHole)links.push(`<button class="btn ghost mute" data-a="next">Skip hole</button>`);
  }
  return `<div class="scroll"><p class="sub" style="margin:2px 0 0;text-align:center">${esc(r.course)} · ${tot.holes?`${plural(tot.score,'throw')} so far · ${parShort(tot.toPar)}`:'Round just started'}</p>
  <div style="text-align:center;margin-top:8px"><div style="font-size:36px;font-weight:900;line-height:1.1">Hole ${i+1}</div><div class="muted">of ${nH} · Par ${par} · ${len} ft</div></div>
  ${throwPanel(h)}
  <p class="hint" aria-live="polite">${hint}</p>
  ${cnt>0&&t.phase==='idle'?`<div style="margin-top:14px"><button class="btn" data-a="holeout">In the basket!</button></div>`:''}
  <div class="linkrow">${links.join('')}</div>
  ${ui.confirm==='finish'?`<div class="confirm" style="text-align:center"><p style="margin:0 0 12px">Finish the round now? Holes you haven’t played won’t be counted.</p><div class="row2"><button class="btn sm sec" data-a="finishno">Keep playing</button><button class="btn sm sec" data-a="finishyes">Finish</button></div></div>`:!lastHole?`<div style="text-align:center;margin-top:8px"><button class="btn ghost mute" data-a="finish">Finish round early</button></div>`:''}
  ${ui.confirm==='discard'?`<div class="confirm" style="text-align:center"><p style="margin:0 0 12px">Discard this round? Nothing will be saved.</p><div class="row2"><button class="btn sm sec" data-a="discardno">Keep playing</button><button class="btn sm sec" data-a="discardyes">Discard</button></div></div>`:`<div style="text-align:center"><button class="btn ghost mute" data-a="discard">Discard round</button></div>`}
  <p class="note" style="text-align:center">Your last throw on each hole counts as the putt. Prototype: distance measuring is simulated.</p>
  </div>`;
}
function throwPanel(h){
  const t=ui.t,n=h.throws.length+1;
  const disc=(a,b,cls,attr)=>`<button class="disc ${cls}" ${attr} aria-label="${a} ${b}"><span>${a}</span><span>${b}</span></button>`;
  if(t.phase==='measuring')return `<button class="disc" disabled role="status" aria-label="Measuring distance"><span class="spin" aria-hidden="true"></span></button>`;
  if(t.phase==='flight')return disc('Walk to','Disc','go walk','data-a="tland"');
  if(t.phase==='failed')return disc('Try','Again','','data-a="tland"');
  if(t.phase==='manual')return `<form class="card" data-submit="tsave" novalidate style="margin:14px 0 0"><label class="s" for="dist" style="margin:0 0 6px">How far was throw ${n}? (ft)</label><div style="display:flex;gap:10px"><input id="dist" name="dist" type="number" inputmode="numeric" min="1" max="1000" value="${esc(ui.form.dist||'')}" autofocus style="flex:1"><button class="btn sm" type="submit">Save</button><button type="button" class="btn sm sec" data-a="tcancel">Cancel</button></div>${ui.err?`<div class="err" role="alert">${esc(ui.err)}</div>`:''}</form>`;
  return disc('Start','Throw','','data-a="tstart"');
}

/* Scoreboard first, statistics below */
function roundDetail(r){
  const m=rm(r);
  const rows=r.holes.map((h,i)=>{
    if(!played(h))return '';
    const sc=h.throws.length,p=parOf(r.course,i),d=sc-p,res=holeResult(sc,p);
    const cls=sc===1?'ace':d<=-1?'under':d===0?'even':d===1?'over':'over2';
    return `<tr><td>${i+1}</td><td class="n">${p}</td><td class="n"><span class="sc ${cls}">${sc}</span></td><td>${esc(res.word.replace('!',''))}</td></tr>`;
  }).join('');
  return `<div class="scroll"><h1>${ui.fresh?'Round complete':'Round details'}</h1><p class="sub">${fmtDate(r.date)} · ${esc(r.course)} · ${plural(m.holes,'hole')}</p>
  <div class="card" style="padding:10px 14px 6px"><h3 style="margin-bottom:2px">Scoreboard</h3>
   <table><thead><tr><th>Hole</th><th class="n">Par</th><th class="n">Throws</th><th>Result</th></tr></thead>
   <tbody>${rows}<tr class="tot"><td>Total</td><td class="n">${m.par}</td><td class="n">${m.score}</td><td>${parWords(m.toPar)}</td></tr></tbody></table>
   <p class="note" style="margin-top:6px">Par is the number of throws a good player is expected to need. Fewer throws is better.</p></div>
  <h2 style="margin-top:6px">Round statistics</h2>
  <div class="tiles">
   ${tileH('Average first throw',ftv(m.avgDrive),'How far your first throw goes')}
   ${tileH('Farthest throw',ftv(m.long),'Your longest throw this round')}
   ${tileH('Average putt',ftv(m.avgPutt),'Your last throw on each hole')}
   ${tileH('Longest putt',ftv(m.pLong),'Your farthest putt')}
  </div>
  ${ui.fresh?`<div class="row2"><button class="btn sm sec" data-a="go" data-v="home">Home</button><button class="btn sm sec" data-a="go" data-v="stats">View Activity</button></div>`:''}</div>`;
}

/* --- stats --- */
const ftv=n=>n?`${Math.round(n)} <small>ft</small>`:'—';
const tileH=(k,v,h)=>`<div class="tile"><div class="k">${k}</div><div class="v">${v}</div>${h?`<div class="h">${h}</div>`:''}</div>`;
function verdict(m){
  const v=m.holes?m.toPar/m.holes:0;
  if(v<=-.3)return{cheer:'Great job!',w:'Great day',s:'You played well under par. Enjoy it!',tone:'great'};
  if(v<=.15)return{cheer:'Good job!',w:'Good day',s:'A solid round, right around par.',tone:'good'};
  if(v<=.6)return{cheer:'Nice effort!',w:'Okay day',s:'A little over par. Nice effort, keep at it.',tone:'okay'};
  if(v<=1.1)return{cheer:'Could be better',w:'Could’ve been better',s:'A few extra throws today. Every round teaches something.',tone:'meh'};
  return{cheer:'Keep practicing!',w:'Needs working',s:'A tough one. Pick one thing to practice next time.',tone:'low'};
}
const matchTitle=r=>`${dayName(r.date)}${r.start?' '+dayPart(r.start):''} Match`;
function actRow(r){
  const m=rm(r),d=dObj(r.date),meta=[r.start?clock(r.start):'',esc(r.course)].filter(Boolean).join(' · ');
  return `<button class="arow" data-a="sheet" data-v="${r.id}"><div class="adate"><b>${d.getDate()}</b><span>${MON[d.getMonth()]}</span></div><div class="amid"><div class="ad">${WD[d.getDay()]}</div><div class="am">${meta}</div><div class="am">${plural(m.holes,'hole')}${r.mins?' · '+durTxt(r.mins):''}</div></div><div class="ascore ${verdict(m).tone}">${parShort(m.toPar)}</div></button>`;
}
const kv=rows=>`<dl class="kv">${rows.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
function vGoals(){
  const w=weekRange(0),goals=S.goals||[],lw=weekRange(1),left=6-w.dow;
  const lastGoals=goals.filter(g=>g.created<=lw.end);
  const lastDone=lastGoals.filter(g=>goalProg(g,1).done).length;
  const rows=goals.map(g=>{const p=goalProg(g),T=p.T,cur=Math.round(p.cur);
    return `<div class="grow${p.done?' done':''}"><div class="gtop"><div class="gtitle">${esc(T.title(g.target))}</div>${p.done?'<span class="gok">✓ Reached</span>':''}</div><div class="gnum"><b>${Math.min(cur,9999)}</b> of ${g.target}${T.unit==='ft'?' ft':' '+T.unit}</div><div class="gbar" role="progressbar" aria-valuenow="${Math.round(p.pct)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p.pct}%"></i></div><div class="gfoot"><span class="muted small">${esc(T.hint)}</span><button class="dx" data-a="goaldel" data-v="${g.id}" aria-label="Remove goal ${esc(T.title(g.target))}">Remove</button></div></div>`}).join('');
  let add='';
  if(ui.gadd){
    const ty=ui.gtype||'rounds',T=GOAL_TYPES[ty],f=ui.form;
    const kinds=Object.keys(GOAL_TYPES).map(k=>{const on=ty===k;return `<button type="button" class="kind${on?' on':''}" data-a="gtype" data-v="${k}" role="radio" aria-checked="${on}"><div class="dmid"><div class="nm">${GOAL_TYPES[k].label}</div><div class="am">${GOAL_TYPES[k].hint}</div></div>${on?'<span class="kchk" aria-hidden="true">✓</span>':''}</button>`}).join('');
    const chips=T.presets.map(n=>{const on=(f.gt===undefined||f.gt==='')&&ui.gtarget===n;return `<button type="button" class="tchip${on?' on':''}" data-a="gpreset" data-v="${n}" aria-pressed="${on}">${n}${T.unit==='ft'?' ft':''}</button>`}).join('');
    add=`<form data-submit="goalsave" novalidate class="flatform" style="margin-top:8px"><h2 class="sech" style="margin-top:22px">1. Pick a goal</h2><div class="kinds" role="radiogroup">${kinds}</div>
    <h2 class="sech">2. ${T.q}</h2><div class="tchips">${chips}</div>
    <label class="s" for="gt">Or type your own</label><input id="gt" name="gt" type="number" inputmode="numeric" min="1" placeholder="For example: ${T.presets[1]}" value="${esc(f.gt||'')}">
    ${ui.err?`<div class="err" role="alert">${esc(ui.err)}</div>`:''}
    <div class="row2" style="margin-top:22px"><button class="btn sec" type="button" data-a="goalcancel">Cancel</button><button class="btn" type="submit">Save goal</button></div></form>`;
  }
  const starters=[['rounds:2','Play 2 rounds'],['holes:18','Play 18 holes'],['putt:25','Sink a 25 ft putt']];
  const empty=!goals.length&&!ui.gadd?`<div style="margin-top:10px"><p class="quiet" style="font-size:16px;margin:0 0 6px">Pick something small to aim for this week.</p>${starters.map(([v,l])=>`<button class="lrow" data-a="goalstart" data-v="${v}"><div><div class="nm">${l}</div><div class="am">Tap to add</div></div><span class="chev" aria-hidden="true">+</span></button>`).join('')}</div>`:'';
  return `<div class="scroll stats"><h1>Goals</h1><p class="sub" style="margin:0">This week · ${longDay(w.start)} – ${longDay(w.end)}</p>
  <div class="wkleft">${left===0?'Last day of the week':plural(left,'day')+' left this week'}</div>
  ${goals.length?`<div class="glist">${rows}</div>`:''}${empty}
  ${!ui.gadd&&goals.length&&goals.length<4?'<button class="btn ghost left" style="margin-top:12px" data-a="goaladd">+ Add a weekly goal</button>':''}
  ${!ui.gadd&&!goals.length?'<button class="btn ghost left" style="margin-top:8px" data-a="goaladd">+ Choose your own goal</button>':''}
  ${add}
  ${lastGoals.length?`<h2 class="sech">Last week</h2><p class="quiet" style="font-size:16px">${lastDone===lastGoals.length?'You reached every goal. Great week!':lastDone?`You reached ${lastDone} of ${lastGoals.length} goals. Nice work!`:`You reached 0 of ${lastGoals.length} goals. A new week, a fresh start.`}</p>`:''}
  <p class="note" style="margin-top:26px">Goals repeat every week (Monday to Sunday). Your progress comes from rounds you finish.</p></div>`;
}
function vStats(){
  if(!S.rounds.length)return `<div class="scroll"><h1>Activity</h1>${emptyRounds()}</div>`;
  const all=[...S.rounds].sort((x,y)=>(y.date+String(y.start||0).padStart(15,'0')).localeCompare(x.date+String(x.start||0).padStart(15,'0')));
  const a=agg(all);
  return `<div class="scroll stats"><h1>Activity</h1><p class="sub" style="margin:0">Your game, overall</p>
  <h2 class="sech">Overall</h2><div class="bignums">${[[a.rounds,'','Rounds played'],[a.holes,'','Holes thrown'],[f1(a.avgScore),'','Throws per hole'],[a.avgDrive!=null?Math.round(a.avgDrive):'—','ft','Average first throw'],[a.long?Math.round(a.long):'—','ft','Farthest throw'],[a.avgPutt!=null?Math.round(a.avgPutt):'—','ft','Average putt']].map(([n,u,l])=>`<div class="bn"><div class="n">${n}${u?`<small>${u}</small>`:''}</div><div class="l">${l}</div></div>`).join('')}</div>
  <h2 class="sech">Rounds</h2>
  <div class="alist">${all.map(actRow).join('')}</div>
  ${workOn(a)}
  <dl class="gloss" style="margin-top:28px"><dt>Par</dt><dd>The number of throws a good player is expected to need on a hole.</dd><dt>Putt</dt><dd>Your last short throw into the basket.</dd></dl></div>`;
}
function workOn(a){
  const kinds=[['driving','Driving','Long throws','Distance Driver'],['mid','Mid-range','Approach throws','Midrange'],['putting','Putting','Near the basket','Putter']];
  const k=ui.workTab||'driving',w=workTips(k,a,S.rounds);
  const tabs=kinds.map(([id,l,sub,av])=>{const on=k===id;return `<button class="wtab${on?' on':''}" role="tab" aria-selected="${on}" data-a="worktab" data-v="${id}">${on?'<span class="wchk" aria-hidden="true">✓</span>':''}${discIcon(DTYPES[av].color,38)}<b>${l}</b><span>${sub}</span></button>`}).join('');
  return `<h2 style="margin-top:6px">What do you want to work on?</h2>
  <div class="wtabs" role="tablist" aria-label="Choose what to work on">${tabs}</div>
  <div class="wpanel" role="tabpanel"><div class="wsel">Selected: <b>${w.title}</b></div><div class="wnum">${w.num}</div>
  ${w.tips.map(x=>`<div class="wtip"><div><h3>${esc(x.t)}</h3><p>${esc(x.d)}</p></div><button class="btn sm" data-a="guides" data-v="stats" data-g="${x.g}">Show me how</button></div>`).join('')}</div>`;
}
function sheetHtml(){
  const r=S.rounds.find(x=>x.id===ui.sheet);if(!r)return '';
  const m=rm(r),v=verdict(m);
  return `<div class="sheet${ui.sheetClosing?' out':''}" role="dialog" aria-modal="true" aria-label="${esc(matchTitle(r))}">
   <div class="shead"><div class="stime">${longDay(r.date)}${r.start?' · '+clock(r.start):''}</div><button class="sx" data-a="sheetclose" aria-label="Close">✕</button></div>
   <h1 class="stitle">${esc(matchTitle(r))}</h1>
   <div class="sloc">${[esc(r.course),plural(m.holes,'hole'),r.mins?durTxt(r.mins):''].filter(Boolean).join(' · ')}</div>
   <div class="verdict ${v.tone}"><b>${v.w}</b><span>${v.s}</span></div>
   ${kv([['Throws',m.score],['Score',parWords(m.toPar)],['Average first throw',m.avgDrive!=null?Math.round(m.avgDrive)+' ft':'—'],['Farthest throw',m.long?Math.round(m.long)+' ft':'—'],['Average putt',m.avgPutt!=null?Math.round(m.avgPutt)+' ft':'—']])}
   <h2 class="sech">Scoreboard</h2>
   <table class="sb"><thead><tr><th>Hole</th><th class="n">Par</th><th class="n">Throws</th><th>Result</th></tr></thead><tbody>${r.holes.map((h,i)=>{if(!played(h))return '';const sc=h.throws.length,p=parOf(r.course,i),d=sc-p,res=holeResult(sc,p),cls=sc===1?'ace':d<=-1?'under':d===0?'even':d===1?'over':'over2';return `<tr><td>${i+1}</td><td class="n">${p}</td><td class="n"><span class="sc ${cls}">${sc}</span></td><td>${esc(res.word.replace('!',''))}</td></tr>`}).join('')}<tr class="tot"><td>Total</td><td class="n">${m.par}</td><td class="n">${m.score}</td><td>${parWords(m.toPar)}</td></tr></tbody></table>
   <h2 class="sech">Notes</h2>
   <textarea name="note" rows="3" placeholder="How did it go? Add a note…" aria-label="Note about this round">${esc(ui.form.note||'')}</textarea>
   <div class="srow"><button class="btn sm" data-a="notesave">Save note</button><button class="btn ghost" data-a="sheetdisc">+ Add your disc</button></div>
  </div>`;
}

/* --- guides --- */
const GART={
 rules:{c:['#0A1D47','#1DDDFD'],d:'<g stroke="#FAFBFD" stroke-width="4" stroke-linecap="round" fill="none"><line x1="50" y1="40" x2="50" y2="92"/><ellipse cx="50" cy="38" rx="20" ry="5"/></g><ellipse cx="50" cy="66" rx="13" ry="4" fill="#0A1D47" stroke="#1DDDFD" stroke-width="3"/><path d="M50 14v18l16-6z" fill="#FFD166"/>'},
 discs:{c:['#2A1B5C','#C9A8FF'],d:'<ellipse cx="38" cy="38" rx="22" ry="7" fill="#1DDDFD"/><ellipse cx="62" cy="56" rx="24" ry="8" fill="#FF8FB1"/><ellipse cx="42" cy="74" rx="20" ry="6" fill="#FFD166"/>'},
 backhand:{c:['#001F3F','#1DDDFD'],d:'<path d="M10 78C30 30 62 20 90 30" fill="none" stroke="#1DDDFD" stroke-width="3" stroke-linecap="round" stroke-dasharray="2 6"/><ellipse cx="82" cy="28" rx="14" ry="5" fill="#FAFBFD" transform="rotate(-18 82 28)"/><circle cx="20" cy="62" r="7" fill="#FAFBFD"/><path d="M20 70v16M20 76l-10 6M20 76l16-14" stroke="#FAFBFD" stroke-width="4" stroke-linecap="round" fill="none"/>'},
 putting:{c:['#0B3B3A','#7BE0A4'],d:'<g stroke="#FAFBFD" stroke-width="4" stroke-linecap="round" fill="none"><line x1="62" y1="38" x2="62" y2="90"/><ellipse cx="62" cy="36" rx="20" ry="5"/></g><ellipse cx="62" cy="62" rx="13" ry="4" fill="#0B3B3A" stroke="#7BE0A4" stroke-width="3"/><ellipse cx="22" cy="86" rx="14" ry="4.5" fill="#1DDDFD"/><path d="M26 82C34 60 48 56 56 58" stroke="#7BE0A4" stroke-width="2.5" fill="none" stroke-dasharray="2 5"/>'},
 etiquette:{c:['#3B1D4F','#FF8FB1'],d:'<circle cx="34" cy="38" r="9" fill="#FAFBFD"/><path d="M18 78c0-14 7-22 16-22s16 8 16 22z" fill="#FAFBFD"/><circle cx="68" cy="42" r="8" fill="#1DDDFD"/><path d="M54 80c0-12 6-19 14-19s14 7 14 19z" fill="#1DDDFD"/><path d="M78 20l6 6m-2-12l6 2" stroke="#FFD166" stroke-width="3" stroke-linecap="round"/>'},
 accuracy:{c:['#12285C','#FFD166'],d:'<g fill="none" stroke="#FFD166" stroke-width="6"><circle cx="50" cy="52" r="34"/><circle cx="50" cy="52" r="18"/></g><circle cx="50" cy="52" r="6" fill="#FAFBFD"/>'},
 ladder:{c:['#0A2A55','#1DDDFD'],d:'<g stroke="#FAFBFD" stroke-width="5" stroke-linecap="round"><line x1="30" y1="86" x2="30" y2="24"/><line x1="70" y1="86" x2="70" y2="24"/><line x1="30" y1="38" x2="70" y2="38"/><line x1="30" y1="56" x2="70" y2="56"/><line x1="30" y1="74" x2="70" y2="74"/></g><ellipse cx="50" cy="16" rx="14" ry="4.5" fill="#1DDDFD"/>'},
 compare:{c:['#1B1B4F','#8FA8FF'],d:'<g fill="#8FA8FF"><rect x="18" y="56" width="16" height="30" rx="3"/><rect x="42" y="38" width="16" height="48" rx="3"/><rect x="66" y="22" width="16" height="64" rx="3" fill="#1DDDFD"/></g><path d="M16 46L42 30 66 16" stroke="#FFD166" stroke-width="3" fill="none" stroke-linecap="round"/>'}
};
const gartSvg=(id,cls='gart')=>{const a=GART[id]||GART.rules;return `<svg class="${cls}" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="gg${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a.c[0]}"/><stop offset="1" stop-color="#001234"/></linearGradient></defs><rect width="100" height="100" fill="url(#gg${id})"/><g opacity=".96">${a.d}</g></svg>`};
function vGuides(){
  const open=GUIDES.find(g=>g.id===ui.openGuide);
  if(open){
    return `<div class="scroll stats"><button class="lnk" data-a="guide" data-v="${open.id}">‹ All guides</button><div class="ghero">${gartSvg(open.id,'gart')}</div><h1>${esc(open.title)}</h1><p class="sub">${open.lvl} · ${open.time}</p><div class="gbody">${open.body.map(b=>b.startsWith('• ')?`<p style="padding-left:14px;text-indent:-14px">• ${esc(b.slice(2))}</p>`:`<p>${esc(b)}</p>`).join('')}</div></div>`;
  }
  const tiles=GUIDES.map(g=>`<button class="gtile" data-a="guide" data-v="${g.id}" aria-label="${esc(g.title)}">${gartSvg(g.id)}<span class="gshade"></span>${S.read.includes(g.id)?'<span class="gread" aria-label="Read">✓</span>':''}<span class="gname">${esc(g.title)}</span></button>`).join('');
  return `<div class="scroll stats"><h1>Guides</h1><p class="sub" style="margin:0">${S.read.length} of ${GUIDES.length} read</p><div class="ggrid">${tiles}</div></div>`;
}

/* --- profile --- */
const ICON_GEAR='<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
const lrow=(act,label,sub,v)=>`<button class="lrow" data-a="${act}"${v?` data-v="${v}"`:''}><div><div class="nm">${label}</div>${sub?`<div class="am">${sub}</div>`:''}</div><span class="chev" aria-hidden="true">›</span></button>`;
function vProfile(){
  const u=S.user;
  return `<div class="scroll stats"><div class="phead"><div class="avatar" aria-hidden="true">${esc(initials(u.name))}</div><button class="gear" data-a="go" data-v="settings" aria-label="Settings">${ICON_GEAR}</button></div>
  <h1 style="text-align:center">${esc(u.name)}</h1><p class="sub" style="text-align:center;margin:0">${esc(u.email)}</p>
  <div class="alist" style="margin-top:22px">
   ${lrow('go','My Bag',plural(S.discs.length,'disc')+' in your bag','bag')}
   ${lrow('guides','Guides',`${S.read.length} of ${GUIDES.length} read`,'profile')}
  </div>
  <h2 class="sech">About you</h2>
  <label class="s" for="level" style="margin-top:0">Experience level</label><select id="level" name="level">${['Beginner','Intermediate','Experienced','Competitor'].map(l=>`<option${S.level===l?' selected':''}>${l}</option>`).join('')}</select>
  <h2 class="sech">Your data</h2>
  <div class="alist">
   ${lrow('sample','Load sample rounds','Fill the app with example activity')}
   ${ui.confirm==='clear'?`<div class="confirm"><p style="margin:0 0 10px">Delete all rounds, discs and goals on this device?</p><div class="row2"><button class="btn sm sec" data-a="clearno">Cancel</button><button class="btn sm sec" data-a="clearyes">Delete</button></div></div>`:lrow('clear','Clear my data','Removes rounds, discs and goals')}
  </div>
  <p class="note">Flite is a design prototype. Everything is stored only in this browser. No server or real GPS tracking is connected.</p></div>`;
}
const REGIONS=['United States','Canada','United Kingdom','Australia','Other'],LANGS=['English','Español','Français','Deutsch'];
const SUPPORT_EMAIL='support@example.com';
function vSettings(){
  const u=S.user,opt=(a,v)=>a.map(x=>`<option${v===x?' selected':''}>${x}</option>`).join('');
  return `<div class="scroll stats"><h1>Settings</h1>
  <h2 class="sech">Account</h2>
  <dl class="kv"><div><dt>Email</dt><dd style="font-size:16px">${esc(u.email)}</dd></div></dl>
  <label class="s" for="phone">Phone</label><input id="phone" name="phone" type="tel" inputmode="tel" placeholder="Add a phone number" value="${esc(S.phone||'')}">
  <h2 class="sech">Preferences</h2>
  <label class="s" for="region" style="margin-top:0">Region</label><select id="region" name="region">${opt(REGIONS,S.region||'United States')}</select>
  <label class="s" for="lang">Language</label><select id="lang" name="lang">${opt(LANGS,S.lang||'English')}</select>
  <p class="note">In this prototype the app text is English only. Your choices are saved on this device.</p>
  <h2 class="sech">Help</h2>
  <div class="alist"><a class="lrow" href="mailto:${SUPPORT_EMAIL}?subject=Flite%20feedback"><div><div class="nm">Contact us</div><div class="am">${SUPPORT_EMAIL}</div></div><span class="chev" aria-hidden="true">›</span></a></div>
  <h2 class="sech">Account actions</h2>
  <div class="alist">
   ${lrow('logout','Log out','')}
   ${ui.confirm==='delacct'?`<div class="confirm"><p style="margin:0 0 10px">Delete your account and everything saved on this device? This can’t be undone.</p><div class="row2"><button class="btn sm sec" data-a="delno">Cancel</button><button class="btn sm sec" data-a="delyes">Delete account</button></div></div>`:`<button class="lrow danger" data-a="delacct"><div><div class="nm">Delete account</div></div><span class="chev" aria-hidden="true">›</span></button>`}
  </div></div>`;
}

/* ---------- render ---------- */
let lastKey='';
function render(){
  const app=document.getElementById('app');
  const sc=app.querySelector('.scroll');
  const key=ui.screen+''+(ui.screen==='play'&&S.active?'r'+S.active.cur:'')+ui.auth+(S.session?'1':'0');
  const keep=sc&&key===lastKey?sc.scrollTop:0;
  const authed=S.user&&S.session;
  let body,back=null;
  if(!authed){body=vAuth();if(ui.auth!=='welcome')back='welcome'}
  else if(ui.screen==='home')body=vHome();
  else if(ui.screen==='bag')body=vBag();
  else if(ui.screen==='play')body=vPlay();
  else if(ui.screen==='stats')body=vStats();
  else if(ui.screen==='goals')body=vGoals();
  else if(ui.screen==='profile')body=vProfile();
  else if(ui.screen==='settings'){body=vSettings();back='profile'}
  else if(ui.screen==='guides'){body=vGuides();back=ui.back}
  else if(ui.screen==='round'){const r=S.rounds.find(x=>x.id===ui.roundId);body=r?roundDetail(r):vHome();back=ui.fresh?null:ui.back}
  const navActive=['guides','round'].includes(ui.screen)?ui.back:ui.screen;
  const left=back?`<button class="back" data-a="${authed?'go':'auth'}" data-v="${back}" aria-label="Back">‹ Back</button>`:authed?`<button class="pcircle" data-a="go" data-v="profile" ${ui.screen==='profile'?'aria-current="page"':''} aria-label="Your profile">${esc(initials(S.user.name))}</button>`:'<span></span>';
  app.innerHTML=`<div class="top">${left}${logo(40)}</div>${body}${authed?`<nav class="tabs" aria-label="Main">${NAV.map(([k,l])=>`<button data-a="go" data-v="${k}" ${navActive===k?'aria-current="page"':''}><svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>${l}</button>`).join('')}</nav>`:''}${ui.toast?`<div class="toast" role="status">${esc(ui.toast)}</div>`:''}${ui.result&&ui.screen==='play'?resultOverlay():''}${ui.sheet&&ui.screen==='stats'?sheetHtml():''}${ui.fin?finishOverlay():''}${ui.splash?`<div class="splash" data-a="skipsplash" role="img" aria-label="Flite"><div class="spl">${logo(110)}</div><div class="spring"></div></div>`:''}`;
  const n=app.querySelector('.scroll');if(n)n.scrollTop=keep;
  layoutMap();
  lastKey=key;
}
let toastTimer;
function toast(m){ui.toast=m;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{ui.toast='';render()},2800)}
function go(s){ui.gadd=false;if(ui.result)settleResult();if(ui.fin){clearTimeout(finTimer);ui.fin=null}ui.sheet=null;ui.sheetClosing=false;ui.edit=null;ui.screen=s;ui.roundId=null;ui.err='';ui.confirm=null;ui.fresh=false;ui.form={};if(s==='play')ensureMap();render()}

/* ---------- actions ---------- */
const EMAIL=/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
async function act(a,v,el){
  const f=ui.form;
  switch(a){
  case 'go':go(v);break;
  case 'auth':ui.auth=v;ui.err='';ui.form={};render();break;
  case 'create':{
    const name=(f.name||'').trim(),email=(f.email||'').trim().toLowerCase(),pw=f.pw||'';
    if(name.length<2||!EMAIL.test(email)||pw.length<6){
      ui.err=name.length<2?'Enter your full name and try again.':!EMAIL.test(email)?'Enter a valid email address and try again.':'Your password needs at least 6 characters. Try again.';
      render();break}
    S=fresh();S.user={name,email,pw:await hashPw(pw)};S.session=true;save();
    ui.screen='home';ui.form={};ui.err='';toast('Account created. Welcome to Flite!');render();break}
  case 'login':{
    const email=(f.email||'').trim().toLowerCase();
    if(!S.user){ui.err='No account found on this device yet. Create one to get started.';render();break}
    if(S.user.email!==email||(S.user.pw&&S.user.pw!==await hashPw(f.pw||''))){ui.err='That email and password didn’t match. Try again.';render();break}
    S.session=true;save();ui.screen='play';ensureMap();ui.form={};ui.err='';render();break}
  case 'demo':
    S=fresh();S.user={name:'Alex',email:'alex@demo.flite',pw:''};S.session=true;S.level='Experienced';loadSample();
    ui.screen='home';ui.form={};toast('Demo loaded with sample rounds');render();break;
  case 'delacct':ui.confirm='delacct';render();break;
  case 'delno':ui.confirm=null;render();break;
  case 'delyes':clearTimeout(resTimer);S=fresh();save();ui.screen='home';ui.auth='welcome';ui.form={};ui.err='';ui.confirm=null;ui.map={status:'idle',courses:[],pos:null,sel:null,zoom:null,center:null,src:''};render();break;
  case 'logout':S.session=false;save();ui.auth='welcome';ui.form={};ui.err='';ui.confirm=null;render();break;
  case 'sample':loadSample();toast('Sample rounds loaded');render();break;
  case 'clear':ui.confirm='clear';render();break;
  case 'clearno':ui.confirm=null;render();break;
  case 'clearyes':S.rounds=[];S.discs=[];S.goals=[];S.active=null;S.read=[];save();ui.confirm=null;toast('Your data was cleared');render();break;
  case 'starter':S.discs=JSON.parse(JSON.stringify(SAMPLE_DISCS));save();render();break;
  case 'deldisc':S.discs=S.discs.filter(d=>d.id!==v);save();render();break;
  case 'adddisc':{
    const name=(f.dname||'').trim();
    if(!name){ui.err='Type a name for your disc.';render();break}
    S.discs.push({id:uid(),name,type:f.dtype||'Putter',nums:[]});save();ui.form={};ui.err='';toast(name+' added to your bag');render();break}
  case 'startround':{
    const c=courseById(ui.map.sel);if(!c)break;
    S.active={id:uid(),course:c.name,date:today(),start:Date.now(),cur:0,holes:Array.from({length:c.holes||18},()=>({throws:[]}))};
    save();ui.t={phase:'idle'};ui.form={};render();break}
  case 'mapsel':ui.map.sel=v;render();break;
  case 'mapzoom':ui.map.zoom=Math.max(3,Math.min(17,(ui.map.zoom||12)+Number(v)));render();break;
  case 'maploc':ui.map.isSearch=false;ui.map.searchErr='';locate();render();break;
  case 'mapsearch':{
    const q=(ui.form.mq||'').trim();if(!q){ui.map.searchErr='Type a city or ZIP code.';render();break}
    ui.map.searchErr='';ui.map.status='loading';render();
    try{
      const r=await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q='+encodeURIComponent(q));
      const j=await r.json();
      if(!j||!j.length){ui.map.status='ready';ui.map.searchErr='We couldn’t find that place. Try a city name or ZIP code.';render();break}
      ui.map.isSearch=true;ui.map.where=j[0].display_name.split(',').slice(0,2).join(',').trim();
      ui.map.pos={lat:+j[0].lat,lon:+j[0].lon};await loadCourses();
    }catch(e){ui.map.status='ready';ui.map.searchErr='Search isn’t available right now. Check your connection and try again.';render()}
    break}
  case 'mapskip':ui.map.pos=null;ui.map.locErr='';loadCourses();break;
  case 'tstart':ui.t={phase:'flight'};ui.edit=null;clearTimeout(walkTimer);walkTimer=setTimeout(()=>{if(ui.t.phase==='flight'&&S.active&&ui.screen==='play')act('tland')},WALK_MS);render();break;
  case 'tcancel':ui.t={phase:'idle'};ui.err='';render();break;
  case 'tmanual':ui.t={phase:'manual'};f.dist='';ui.err='';ui.edit=null;render();break;
  case 'tland':{
    clearTimeout(walkTimer);ui.t={phase:'measuring'};render();
    setTimeout(()=>{
      if(ui.t.phase!=='measuring'||!S.active||ui.screen!=='play')return;
      if(Math.random()<.15){ui.t={phase:'failed'};render();return}
      const r=S.active,h=r.holes[r.cur];
      const rem=Math.max(15,holeLen(r.course,r.cur)-h.throws.reduce((s,t)=>s+t.dist,0));
      const d=Math.round(Math.max(15,Math.min(420,rem*(.5+Math.random()*.45))));
      h.throws.push({disc:curDisc(),dist:d,fair:null});
      ui.t={phase:'idle'};save();render();
    },900);break}
  case 'tsave':{
    const d=Math.round(Number(f.dist));
    if(!f.dist||!(d>=1&&d<=1000)){ui.err='Enter a distance between 1 and 1000 ft.';render();break}
    const h=S.active.holes[S.active.cur];
    h.throws.push({disc:curDisc(),dist:d,fair:null});
    f.dist='';ui.t={phase:'idle'};ui.err='';save();render();break}
  case 'undo':S.active.holes[S.active.cur].throws.splice(Number(v),1);save();render();break;
  case 'hole':S.active.cur=Number(v);ui.edit=null;ui.t={phase:'idle'};ui.err='';save();render();break;
  case 'prev':if(S.active.cur>0){S.active.cur--;ui.edit=null;ui.t={phase:'idle'};ui.err='';save();render()}break;
  case 'next':if(S.active.cur<S.active.holes.length-1){S.active.cur++;ui.edit=null;ui.t={phase:'idle'};ui.err='';save();render()}break;
  case 'discard':ui.confirm='discard';render();break;
  case 'discardno':ui.confirm=null;render();break;
  case 'discardyes':clearTimeout(resTimer);ui.result=null;S.active=null;ui.confirm=null;ui.t={phase:'idle'};save();ensureMap();render();break;
  case 'finish':{if(!S.active.holes.some(played)){toast('Throw at least once before finishing');render();break}ui.confirm='finish';render();break}
  case 'finishno':ui.confirm=null;render();break;
  case 'finishyes':ui.confirm=null;doFinish();render();break;
  case 'skipfin':endFin();break;
  case 'holeout':{
    const r=S.active,h=r.holes[r.cur];if(!h.throws.length)break;
    const sc=h.throws.length,par=parOf(r.course,r.cur),res=holeResult(sc,par),tot=activeTotals();
    ui.result={hole:r.cur+1,throws:sc,par,last:r.cur===r.holes.length-1,word:res.word,sub:res.sub,tone:res.tone,round:`Round so far: ${plural(tot.score,'throw')} · ${parWords(tot.toPar)}`};
    clearTimeout(resTimer);resTimer=setTimeout(()=>{settleResult();render()},2600);render();break}
  case 'skipres':settleResult();render();break;
  case 'worktab':ui.workTab=v;render();break;
  case 'skipsplash':endSplash();break;
  case 'interest':{S.interest=S.interest||[];S.interest=S.interest.includes(v)?S.interest.filter(x=>x!==v):[...S.interest,v];save();render();break}
  case 'dtype':ui.form.dtype=v;render();break;
  case 'round':case 'sheet':{const r=S.rounds.find(x=>x.id===v);if(!r)break;ui.screen='stats';ui.sheet=v;ui.sheetClosing=false;ui.form={note:r.note||''};render();break}
  case 'sheetclose':ui.sheetClosing=true;render();setTimeout(()=>{ui.sheet=null;ui.sheetClosing=false;render()},220);break;
  case 'sheetdisc':ui.sheet=null;go('bag');break;
  case 'notesave':{const r=S.rounds.find(x=>x.id===ui.sheet);if(r){r.note=(ui.form.note||'').trim();save();toast('Note saved')}render();break}
  case 'statstab':ui.statsTab=v;ui.err='';ui.form={};render();break;
  case 'comparetoggle':ui.compare=!ui.compare;ui.sel=[];render();break;
  case 'pick':ui.sel=ui.sel.includes(v)?ui.sel.filter(x=>x!==v):[...ui.sel,v].slice(-2);render();break;
  case 'guides':ui.back=v;ui.screen='guides';ui.recGuide=el&&el.dataset.g||null;ui.openGuide=ui.recGuide;if(ui.openGuide&&!S.read.includes(ui.openGuide)){S.read.push(ui.openGuide);save()}render();break;
  case 'guide':ui.openGuide=ui.openGuide===v?null:v;if(ui.openGuide&&!S.read.includes(v)){S.read.push(v);save()}render();break;
  case 'goaladd':ui.gadd=true;ui.gtype='rounds';ui.gtarget=GOAL_TYPES.rounds.presets[1];ui.form={};ui.err='';render();break;
  case 'goalcancel':ui.gadd=false;ui.err='';ui.form={};render();break;
  case 'gtype':ui.gtype=v;ui.gtarget=GOAL_TYPES[v].presets[1];ui.form={};ui.err='';render();break;
  case 'gpreset':ui.gtarget=Number(v);ui.form={};ui.err='';render();break;
  case 'goalsave':{
    const T=GOAL_TYPES[ui.gtype||'rounds'],t=Math.round(Number(f.gt!==undefined&&f.gt!==''?f.gt:ui.gtarget));
    if(!(t>=1&&t<=1000)){ui.err='Pick a number between 1 and 1000.';render();break}
    S.goals=S.goals||[];
    if(S.goals.some(g=>g.type===ui.gtype&&g.target===t)){ui.err='You already have that goal.';render();break}
    S.goals.push({id:uid(),type:ui.gtype||'rounds',target:t,created:today()});save();ui.gadd=false;ui.form={};ui.err='';toast('Goal added for this week');render();break}
  case 'goalstart':{const [ty,n]=v.split(':');S.goals=S.goals||[];if(!S.goals.some(g=>g.type===ty&&g.target===+n)){S.goals.push({id:uid(),type:ty,target:+n,created:today()});save();toast('Goal added for this week')}render();break}
  case 'goaldel':S.goals=(S.goals||[]).filter(g=>g.id!==v);save();render();break;
  }
}
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(el)act(el.dataset.a,el.dataset.v,el)});
document.addEventListener('input',e=>{const n=e.target.name;if(!n)return;if(n==='level'){S.level=e.target.value;save();return}if(n==='phone'||n==='region'||n==='lang'){S[n]=e.target.value;save();return}ui.form[n]=e.target.value});
document.addEventListener('submit',e=>{e.preventDefault();act(e.target.dataset.submit,null,e.target)});
function endSplash(){if(!ui.splash)return;ui.splash=false;if(S.user&&S.session){ui.screen='play';ensureMap()}render()}
/* Every launch starts at sign-in: the saved session is not restored. */
function bootToSignIn(){
  S.session=false;save();
  ui.auth=S.user?'login':'welcome';ui.err='';
  ui.form=S.user?{email:S.user.email}:{};
}
function startSplash(ms){ui.splash=true;render();setTimeout(endSplash,ms)}
const IS_NODE=typeof process!=='undefined'&&!!(process.versions&&process.versions.node);
if(IS_NODE)render();else{bootToSignIn();startSplash(2000)}
