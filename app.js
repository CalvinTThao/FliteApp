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
const fresh=()=>({user:null,session:false,discs:[],rounds:[],goal:null,active:null,read:[],level:'Beginner'});
function load(){try{
  const x=JSON.parse(localStorage.getItem(KEY));if(!x||typeof x!=='object')return null;
  const s=Object.assign(fresh(),x);
  const fix=r=>r&&r.holes&&r.holes.forEach(h=>{delete h.putts});
  s.rounds.forEach(fix);fix(s.active);
  if(s.goal&&!['avgPutt','longPutt'].includes(s.goal.metric))s.goal=null;
  return s}catch(e){return null}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
let S=load()||fresh();
let ui={screen:'home',auth:'welcome',form:{},err:'',statsTab:'overview',compare:false,sel:[],t:{phase:'idle'},openGuide:null,roundId:null,back:'home',toast:'',confirm:null,fresh:false,map:{status:'idle',courses:[],pos:null,sel:null,zoom:null,center:null,src:''}};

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

const PLAYERS=[
 {skin:'#F1C9A5',hair:'#3B2A20',style:'short',shirt:'#1DDDFD'},
 {skin:'#8D5A3C',hair:'#1A1210',style:'long',shirt:'#FF8FB1'},
 {skin:'#C98E64',hair:'#6B3E1F',style:'cap',shirt:'#FFD166'},
 {skin:'#F7DCC4',hair:'#C9A24B',style:'bun',shirt:'#8FA8FF'},
 {skin:'#5C3A26',hair:'#0E0A08',style:'short',shirt:'#7BE0A4'},
 {skin:'#E0AC82',hair:'#2A1B14',style:'cap',shirt:'#FF8A3D'},
 {skin:'#A8714B',hair:'#2A1B14',style:'bun',shirt:'#C9A8FF'},
 {skin:'#F1C9A5',hair:'#B5482B',style:'long',shirt:'#FAFBFD'}
];
function avatar(i,size=56){
  const p=PLAYERS[((i||0)%PLAYERS.length+PLAYERS.length)%PLAYERS.length];
  const hair={short:`<path d="M17 24c0-9 6-13 11-13s11 4 11 13c-4-5-18-5-22 0z" fill="${p.hair}"/>`,
   long:`<path d="M16 26c-1-11 5-16 12-16s13 5 12 16v10c-2 0-3-2-3-5v-6c-3-3-15-3-18 0v6c0 3-1 5-3 5z" fill="${p.hair}"/>`,
   cap:`<path d="M17 23c0-9 5-12 11-12s11 3 11 12z" fill="${p.shirt}"/><path d="M26 23h17c0 2-3 3-6 3h-11z" fill="${p.shirt}"/>`,
   bun:`<circle cx="28" cy="9" r="5" fill="${p.hair}"/><path d="M17 24c0-9 6-13 11-13s11 4 11 13c-4-5-18-5-22 0z" fill="${p.hair}"/>`}[p.style];
  return `<svg viewBox="0 0 56 56" width="${size}" height="${size}" role="img" aria-label="Player icon" style="flex:none"><circle cx="28" cy="28" r="28" fill="#1B3270"/><clipPath id="av${i}"><circle cx="28" cy="28" r="28"/></clipPath><g clip-path="url(#av${i})"><path d="M6 60c0-14 10-20 22-20s22 6 22 20z" fill="${p.shirt}"/><rect x="24" y="32" width="8" height="8" rx="3" fill="${p.skin}"/><ellipse cx="28" cy="25" rx="10" ry="11" fill="${p.skin}"/>${hair}<circle cx="24.5" cy="26" r="1.3" fill="#001234"/><circle cx="31.5" cy="26" r="1.3" fill="#001234"/><path d="M25 31q3 2.4 6 0" stroke="#001234" stroke-width="1.4" fill="none" stroke-linecap="round"/></g></svg>`;
}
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
   {t:'Track your progress',d:'Set a putting goal on the Putting tab and watch your numbers improve.',g:'compare'}]};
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
  return {id:uid(),course,date,holes};
}
function loadSample(){
  const spec=[['Dretzka Park','2026-09-04',.25,11],['Brown Deer Park','2026-09-18',.35,12],['Dretzka Park','2026-10-02',.4,13],['Dretzka Park','2026-10-16',.55,14],['Dretzka Park','2026-10-30',.6,15],['Wales Community Park','2026-11-13',.7,16]];
  S.rounds=spec.map(s=>genRound(...s));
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
 profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>'
};
const NAV=[['home','Home'],['bag','Bag'],['play','Play'],['stats','Stats'],['profile','Profile']];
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
   <p class="link">New to Flite? <button data-a="auth" data-v="create">Create Account</button></p></div>`;
}

function recentItem(r){const m=rm(r);return `<button class="item" data-a="round" data-v="${r.id}"><div><div class="t">${fmtDate(r.date)} · ${esc(r.course)}</div><div class="d">${plural(m.holes,'hole')} · ${plural(m.score,'throw')}</div></div><span class="pill fill">${parShort(m.toPar)}</span></button>`}

function emptyRounds(){return `<div class="card"><h3>No rounds yet</h3><p class="sub" style="margin:0 0 12px">Start a round to see your stats here, or explore with sample rounds.</p><div class="stack"><button class="btn" data-a="go" data-v="play">Start New Round</button><button class="btn sec" data-a="sample">Load sample rounds</button></div></div>`}

function vHome(){
  const first=esc(S.user.name.trim().split(/\s+/)[0]);
  const rs=[...S.rounds].sort(byDateDesc);
  const goal=S.goal?goalCard():'';
  const learned=S.read.length;
  return `<div class="scroll"><div style="display:flex;align-items:center;gap:12px">${avatar(S.avatar,52)}<div><h1 style="margin:0">Welcome back, ${first}!</h1><p class="sub" style="margin:2px 0 0">Ready for your next round?</p></div></div>
  <div style="margin:22px 0 18px"><button class="btn" style="min-height:72px;font-size:26px" data-a="go" data-v="play">${S.active?'Resume Round':'Start New Round'}</button></div>
  ${goal}
  <h2 style="margin-top:20px">Recent Activity</h2>
  ${rs.length?`<div class="list">${rs.slice(0,3).map(recentItem).join('')}</div>`:emptyRounds()}
  <h2>Learn</h2>
  <button class="item" data-a="guides" data-v="home"><div><div class="t">Learn the rules &amp; basics</div><div class="d">${learned} of ${GUIDES.length} guides read</div></div><span class="pill">Guides</span></button></div>`;
}

function goalCard(){
  const g=S.goal,gp=goalProgress();
  const label=g.metric==='avgPutt'?'Avg putt distance':'Longest putt';
  const cur=gp.cur==null?'—':Math.round(gp.cur)+' ft';
  return `<div class="card"><div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">Putting goal</h3><span class="pill${gp.pct>=100?' fill':''}">${gp.pct>=100?'Reached':Math.round(gp.pct)+'%'}</span></div><p class="sub" style="margin:6px 0 0">${label}: ${cur} now · target ≥ ${Math.round(g.target)} ft</p><div class="bar"><i style="width:${gp.pct}%"></i></div></div>`;
}
function metricVal(o,m){return m==='avgPutt'?o.avgPutt:(o.pLong||null)}
function goalProgress(){
  const g=S.goal;
  const last=[...S.rounds].sort(byDateDesc).slice(0,3);
  const cur=last.length?metricVal(agg(last),g.metric):null;
  let p=0;
  if(cur!=null){
    if(cur>=g.target)p=100;
    else if(g.baseline!=null&&g.baseline<g.target)p=Math.max(0,Math.min(100,(cur-g.baseline)/(g.target-g.baseline)*100));
    else p=Math.max(0,Math.min(100,cur/g.target*100));
  }
  return {cur,pct:p};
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
  const cards=S.discs.map(d=>{
    const T=DTYPES[d.type]||DTYPES.Putter,u=use(d.name);
    return `<div class="dcard">${discIcon(T.color)}<div style="flex:1;min-width:0"><div class="nm">${esc(d.name)}</div><div class="muted small">${T.label}</div><div class="small" style="margin-top:2px">${u.n?`Thrown ${plural(u.n,'time')} · about ${Math.round(u.avg)} ft on average`:'Not thrown yet'}</div></div><button class="btn ghost" style="width:auto;min-height:40px;font-size:14px;color:var(--muted)" data-a="deldisc" data-v="${d.id}" aria-label="Remove ${esc(d.name)}">Remove</button></div>`}).join('');
  const tiles=Object.keys(DTYPES).map(k=>{const T=DTYPES[k];return `<button type="button" class="dtile" data-a="dtype" data-v="${k}" aria-pressed="${sel===k}">${discIcon(T.color,36)}<b>${T.label}</b><span class="dd">${T.desc}</span></button>`}).join('');
  return `<div class="scroll"><h1>My Bag</h1><p class="sub">The discs you carry. Choose which one you’re throwing on the Play screen.</p>
  ${S.discs.length?`<div class="list">${cards}</div>`:`<div class="card"><h3>Your bag is empty</h3><p class="sub" style="margin:0 0 12px">Add the discs you carry, or start with a sample set.</p><button class="btn sec" data-a="starter">Add a starter set</button></div>`}
  <h2>Add a disc</h2>
  <form class="card" data-submit="adddisc" novalidate>
   <label class="s" for="dname" style="margin-top:0">What do you call it?</label><input id="dname" name="dname" placeholder="For example: My blue putter" value="${esc(f.dname||'')}">
   <label class="s">What kind of disc is it?</label>
   <div class="dtiles">${tiles}</div>
   ${ui.err?`<div class="err" role="alert">${esc(ui.err)}</div>`:''}
   <div style="margin-top:16px"><button class="btn" type="submit">Add to bag</button></div>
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
  const q=`[out:json][timeout:12];(nwr["leisure"="disc_golf_course"](around:50000,${p.lat},${p.lon});nwr["sport"="disc_golf"](around:50000,${p.lat},${p.lon}););out center tags 60;`;
  const ctl=typeof AbortController!=='undefined'?new AbortController():null;
  const to=setTimeout(()=>ctl&&ctl.abort(),9000);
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
  list=list.slice(0,12);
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
  if(m.pos)pins+=`<span class="you" style="left:${Math.round(mx(m.pos.lon,z)-left)}px;top:${Math.round(my(m.pos.lat,z)-top)}px" role="img" aria-label="Your location"></span>`;
  el.querySelector('.mtiles').innerHTML=tiles;
  el.querySelector('.mpins').innerHTML=pins;
  el.querySelectorAll('.mtiles img').forEach(i=>i.addEventListener('error',()=>{i.remove();const a=el.querySelector('.mattr');if(a&&!a.dataset.basic){a.dataset.basic=1;a.textContent='Simplified map'}}));
}

/* --- play --- */
function activeTotals(){return rm(S.active)}
const curDisc=()=>{const n=S.curDisc;return S.discs.some(d=>d.name===n)?n:(S.discs[0]?S.discs[0].name:'Unspecified')};
let resTimer,walkTimer;const WALK_MS=5000;
function doFinish(){
  const r=S.active;
  if(!r||!r.holes.some(played)){toast('Throw at least once before finishing');return false}
  const done={id:r.id,course:r.course,date:r.date,holes:r.holes};
  S.rounds.push(done);S.active=null;save();
  ui.t={phase:'idle'};ui.screen='round';ui.roundId=done.id;ui.fresh=true;ui.back='home';
  return true;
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
      top=m.src==='live'?'Disc golf courses near you':m.pos?'We couldn’t load courses near you, so these are sample Milwaukee-area courses.':m.locErr==='denied'?'Location is turned off for this app. Allow it in your browser or phone settings, then tap Use my location. Showing sample courses for now.':m.locErr==='unavailable'?'We couldn’t get your location here, so these are sample Milwaukee-area courses.':'Showing sample Milwaukee-area courses. Tap Use my location to see courses near you.';
      const chips=m.courses.map(c=>`<button class="chip${c.id===m.sel?' on':''}" data-a="mapsel" data-v="${esc(c.id)}" aria-pressed="${c.id===m.sel}">${esc(c.name)}${c.dist!=null?' · '+fmtMi(c.dist):''}</button>`).join('');
      body=`${mapHtml()}<div class="chiprow" aria-label="Nearby courses">${chips}</div>
      ${sel?`<div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:10px"><div><div style="font-weight:700;font-size:18px">${esc(sel.name)}</div><div class="muted small">${[fmtMi(sel.dist),sel.holes+' holes'].filter(Boolean).join(' · ')}</div></div><a class="pill" href="https://www.google.com/maps/search/?api=1&query=${sel.lat},${sel.lon}" target="_blank" rel="noopener">Open in Maps</a></div>`:''}
      ${m.pos?'':'<button class="btn ghost" data-a="maploc">Use my location</button>'}`;
    }
    return `<div class="scroll"><h1>Start a Round</h1><p class="sub" style="margin-bottom:10px" aria-live="polite">${top||'Tap a pin to choose your course'}</p>
    ${body}
    <div style="margin-top:8px"><button class="btn" style="min-height:64px;font-size:22px" data-a="startround" ${sel?'':'disabled'}>Start Round</button></div>
    <p class="note" style="text-align:center">Tap a pin to choose a course. Hole lengths are simulated in this prototype.</p></div>`;
  }
  const r=S.active,nH=r.holes.length,i=r.cur,h=r.holes[i],len=holeLen(r.course,i),par=parOf(r.course,i);
  const cnt=h.throws.length,tot=activeTotals(),lastHole=i===nH-1,t=ui.t;
  const remain=Math.max(0,len-h.throws.reduce((s,x)=>s+x.dist,0));
  const hint=t.phase==='flight'?'Walk to your disc. Flite measures it for you.':t.phase==='failed'?'Couldn’t measure that one. Tap to try again, or type the distance below.':cnt?`Throw ${cnt+1} · about ${remain} ft to the basket`:`Throw 1 · ${len} ft to the basket`;
  const dn=curDisc(),dd=S.discs.find(d=>d.name===dn),dcol=(DTYPES[dd&&dd.type]||DTYPES.Putter).color;
  const discPill=S.discs.length?(S.discs.length>1?`<button class="pill discpill" data-a="discnext" aria-label="Disc in use: ${esc(dn)}. Tap to switch.">${discIcon(dcol,18)} ${esc(dn)} <span aria-hidden="true">⟳</span></button>`:`<span class="pill discpill">${discIcon(dcol,18)} ${esc(dn)}</span>`):'';
  const links=[];
  if(t.phase!=='manual'){
    if(cnt>0)links.push(`<button class="btn ghost" data-a="undo" data-v="${cnt-1}">Undo last throw</button>`);
    links.push(`<button class="btn ghost" data-a="tmanual">Type distance</button>`);
    if(cnt===0&&!lastHole)links.push(`<button class="btn ghost" data-a="next">Skip hole</button>`);
  }
  return `<div class="scroll"><p class="sub" style="margin:2px 0 0;text-align:center">${esc(r.course)} · ${tot.holes?`${plural(tot.score,'throw')} so far · ${parShort(tot.toPar)}`:'Round just started'}</p>
  <div style="text-align:center;margin-top:8px"><div style="font-size:36px;font-weight:900;line-height:1.1">Hole ${i+1}</div><div class="muted">of ${nH} · Par ${par} · ${len} ft</div></div>
  ${throwPanel(h)}
  <p class="hint" aria-live="polite">${hint}</p>
  <div style="text-align:center">${discPill}</div>
  ${cnt>0&&t.phase==='idle'?`<div style="margin-top:14px"><button class="btn sec" style="border-color:var(--cyan)" data-a="holeout">In the basket!</button></div>`:''}
  <div class="linkrow">${links.join('')}</div>
  <div style="text-align:center;margin-top:8px">${!lastHole?`<button class="btn ghost small" style="min-height:40px;font-size:14px" data-a="finish">Finish round early</button>`:''}</div>
  ${ui.confirm==='discard'?`<div class="card" style="margin-top:6px"><p style="margin:0 0 10px">Discard this round? Nothing will be saved.</p><div class="row2"><button class="btn sm sec" data-a="discardno">Keep playing</button><button class="btn sm" data-a="discardyes">Discard</button></div></div>`:`<div style="text-align:center"><button class="btn ghost small" style="min-height:36px;font-size:14px;color:var(--muted)" data-a="discard">Discard round</button></div>`}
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
  ${ui.fresh?`<div class="row2"><button class="btn sm sec" data-a="go" data-v="home">Home</button><button class="btn sm" data-a="go" data-v="stats">View Stats</button></div>`:''}</div>`;
}

/* --- stats --- */
const ftv=n=>n?`${Math.round(n)} <small>ft</small>`:'—';
const tileH=(k,v,h)=>`<div class="tile"><div class="k">${k}</div><div class="v">${v}</div>${h?`<div class="h">${h}</div>`:''}</div>`;
function barsChart(rs){
  const vals=rs.map(r=>rm(r).score),max=Math.max(...vals,1);
  return `<div role="list" aria-label="Throws per round">${rs.map((r,i)=>`<div class="brow${i===rs.length-1?' now':''}" role="listitem"><div class="bl">${shortDate(r.date)}</div><div class="bt"><i style="width:${Math.max(4,vals[i]/max*100)}%"></i></div><div class="bv">${vals[i]}</div></div>`).join('')}</div>`;
}
function vStats(){
  const tabs=[['overview','Summary'],['history','My rounds'],['putting','Putting']];
  const seg=`<div class="seg" role="tablist" aria-label="Stats sections">${tabs.map(([k,l])=>`<button role="tab" aria-selected="${ui.statsTab===k}" data-a="statstab" data-v="${k}">${l}</button>`).join('')}</div>`;
  let body='';
  if(!S.rounds.length)body=emptyRounds();
  else if(ui.statsTab==='overview')body=statsOverview();
  else if(ui.statsTab==='history')body=statsHistory();
  else body=statsPutting();
  return `<div class="scroll"><h1>My Stats</h1><p class="sub" style="margin-bottom:0">See how your game is improving</p>${seg}${body}</div>`;
}
function statsOverview(){
  const a=agg(S.rounds),asc=[...S.rounds].sort(byDateAsc),latest=asc[asc.length-1],prev=asc[asc.length-2];
  const lm=rm(latest),pm=prev?rm(prev):null;
  let msg='Play a few more rounds and Flite will show how you are improving.';
  if(pm&&lm.holes===pm.holes){const d=lm.score-pm.score;msg=d<0?`That is ${plural(-d,'throw')} fewer than the round before. Nice work!`:d>0?`That is ${plural(d,'throw')} more than the round before. Keep practicing!`:'Exactly the same as the round before. Nice and steady!'}
  const best=S.rounds.filter(r=>rm(r).holes>=9).map(r=>({r,m:rm(r)})).sort((x,y)=>x.m.toPar-y.m.toPar)[0];
  return `<div class="card accent"><div class="small" style="font-weight:700">Your latest round</div><div class="big" style="margin:4px 0">${lm.score} <span style="font-size:22px">throws</span></div><div style="font-weight:700">${parWords(lm.toPar)} · ${esc(latest.course)}</div><p style="margin:8px 0 0">${msg}</p></div>
  <h2 style="margin-top:6px">Your numbers</h2>
  <div class="tiles">
   ${tileH('Rounds played',a.rounds,'')}
   ${tileH('Holes played',a.holes,'')}
   ${tileH('Throws per hole',f1(a.avgScore),'Fewer is better')}
   ${tileH('Best round',best?`${best.m.score} <small>throws</small>`:'—',best?parWords(best.m.toPar):'')}
   ${tileH('Farthest throw',ftv(a.long),'')}
   ${tileH('Average first throw',ftv(a.avgDrive),'How far your first throw goes')}
  </div>
  <div class="card"><h3>Throws in your last rounds</h3><p class="sub small" style="margin-bottom:8px">A shorter bar means fewer throws, which is better.</p>${barsChart(asc.slice(-6))}</div>
  ${workOn(a)}
  <div class="card"><h3>New to the words?</h3>
   <dl class="gloss"><dt>Par</dt><dd>The number of throws a good player is expected to need on a hole.</dd><dt>Birdie</dt><dd>One throw fewer than par.</dd><dt>Bogey</dt><dd>One throw more than par.</dd><dt>Putt</dt><dd>Your last short throw into the basket.</dd></dl></div>`;
}
function workOn(a){
  const kinds=[['driving','Driving','Long throws',0],['mid','Mid-range','Approach throws',3],['putting','Putting','Near the basket',5]];
  const k=ui.workTab||'driving',w=workTips(k,a,S.rounds);
  const tabs=kinds.map(([id,l,sub,av])=>{const on=k===id;return `<button class="wtab${on?' on':''}" role="tab" aria-selected="${on}" data-a="worktab" data-v="${id}">${on?'<span class="wchk" aria-hidden="true">✓</span>':''}${avatar(av,40)}<b>${l}</b><span>${sub}</span></button>`}).join('');
  return `<h2 style="margin-top:6px">What do you want to work on?</h2>
  <div class="wtabs" role="tablist" aria-label="Choose what to work on">${tabs}</div>
  <div class="card wpanel" role="tabpanel"><div class="wsel">Selected: <b>${w.title}</b></div><div class="wnum">${w.num}</div>
  ${w.tips.map(x=>`<div class="wtip"><div><h3>${esc(x.t)}</h3><p>${esc(x.d)}</p></div><button class="btn sm" data-a="guides" data-v="stats" data-g="${x.g}">Show me how</button></div>`).join('')}</div>`;
}
function statsHistory(){
  const rs=[...S.rounds].sort(byDateDesc);
  const picked=ui.sel.map(id=>S.rounds.find(r=>r.id===id)).filter(Boolean).sort(byDateAsc);
  let cmp='';
  if(ui.compare&&picked.length===2){
    const [A,B]=picked,a=rm(A),b=rm(B);
    const rows=[['Total throws',m=>m.score,x=>String(x),true],['Holes played',m=>m.holes,x=>String(x),null],['Average first throw',m=>m.avgDrive,ft,false],['Farthest throw',m=>m.long||null,ft,false],['Average putt',m=>m.avgPutt,ft,false],['Longest putt',m=>m.pLong||null,ft,false]];
    cmp=`<div class="card" style="padding:8px 12px"><table><thead><tr><th>&nbsp;</th><th class="n">${shortDate(A.date)}</th><th class="n">${shortDate(B.date)}</th></tr></thead><tbody>${rows.map(([l,fn,fm,low])=>{const x=fn(a),y=fn(b);let cx='',cy='',mx_='',my_='';if(low!==null&&x!=null&&y!=null&&x!==y){const bw=low?y<x:y>x;if(bw){cy='win';my_='✓ '}else{cx='win';mx_='✓ '}}return `<tr><td>${l}</td><td class="n ${cx}">${mx_}${fm(x)}</td><td class="n ${cy}">${my_}${fm(y)}</td></tr>`}).join('')}</tbody></table><p class="note">A ✓ marks the better round for that row. Fewer throws is better; longer distances are better.</p></div>`;
  }
  return `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px"><h3 style="margin:0">My rounds</h3><button class="btn sm ${ui.compare?'':'sec'}" style="min-height:40px" data-a="comparetoggle" aria-pressed="${ui.compare}">Compare two rounds</button></div>
  ${ui.compare?`<p class="sub small">Tap two rounds to compare them${ui.sel.length?` (${Math.min(ui.sel.length,2)} of 2 picked)`:''}.</p>`:''}
  ${cmp}
  <div class="list">${rs.map(r=>{const m=rm(r),on=ui.sel.includes(r.id);return `<button class="item${on?' sel':''}" data-a="${ui.compare?'pick':'round'}" data-v="${r.id}" ${ui.compare?`aria-pressed="${on}"`:''}><div><div class="t">${fmtDate(r.date)} · ${esc(r.course)}</div><div class="d">${plural(m.holes,'hole')} · ${plural(m.score,'throw')}</div></div><span class="pill fill">${parShort(m.toPar)}</span></button>`}).join('')}</div>`;
}
function statsPutting(){
  const a=agg(S.rounds),n=a.pn||1;
  const seg=[[a.c1,'Close (under 33 ft)','#1DDDFD'],[a.c2,'Medium (33–66 ft)','#7FE9FB'],[a.c3,'Long (over 66 ft)','#FFD166']];
  const g=S.goal,f=ui.form;
  const bars=a.pn?`<div class="dist" role="img" aria-label="${a.c1} close putts, ${a.c2} medium putts, ${a.c3} long putts">${seg.map(([c,l,col])=>c?`<span style="flex:${c};background:${col}">${Math.round(c/n*100)}%</span>`:'').join('')}</div><div class="small muted" style="display:flex;gap:14px;flex-wrap:wrap">${seg.map(([c,l,col])=>`<span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${col};margin-right:5px"></i>${l}: ${c}</span>`).join('')}</div>`:'<p class="sub">No putts yet.</p>';
  const goalBlock=g?`${goalCard()}<button class="btn sec" data-a="goaldel">Remove goal</button>`:
  `<form class="card" data-submit="goal" novalidate><h3>Want a putting goal?</h3><p class="sub small">Pick a distance to aim for. Flite checks it against your last three rounds.</p>
   <label class="s" for="gm" style="margin-top:0">I want to improve my…</label><select id="gm" name="gm"><option value="avgPutt"${f.gm!=='longPutt'?' selected':''}>Typical putt distance</option><option value="longPutt"${f.gm==='longPutt'?' selected':''}>Longest putt</option></select>
   <label class="s" for="gt">Goal distance (ft)</label><input id="gt" name="gt" type="number" step="1" inputmode="numeric" placeholder="For example: 25" value="${esc(f.gt||'')}">
   ${ui.err?`<div class="err" role="alert">${esc(ui.err)}</div>`:''}
   <div class="row2" style="margin-top:14px"><button class="btn sm" type="submit">Set goal</button><button type="button" class="btn sm sec" data-a="statstab" data-v="history">No thanks</button></div></form>`;
  return `<h3 style="margin-top:6px">Putting</h3>
  <p class="sub small">A putt is your last throw on a hole, the one that goes into the basket.</p>
  <div class="tiles">
   ${tileH('Typical putt',ftv(a.avgPutt),'Average distance')}
   ${tileH('Longest putt',ftv(a.pLong),'')}
   ${tileH('Putts made',a.pn,'')}
   ${tileH('Close putts',pct(a.c1Pct),'Putts from under 33 ft')}
  </div>
  <div class="card"><h3>How far were your putts?</h3>${bars}</div>
  <h2 style="margin-top:6px">Goal</h2>${goalBlock}`;
}

/* --- guides --- */
function vGuides(){
  const rec=ui.recGuide;
  const list=GUIDES.map(g=>{
    const open=ui.openGuide===g.id,read=S.read.includes(g.id);
    return `<div class="acc"><button data-a="guide" data-v="${g.id}" aria-expanded="${open}"><span><span class="pill${g.lvl==='Beginner'?'':' fill'}">${g.lvl}</span> ${esc(g.title)}${rec===g.id?' <span class="pill fill">Recommended</span>':''}<br><span class="muted small" style="font-weight:400">${g.time}${read?' · ✓ read':''}</span></span><span aria-hidden="true">${open?'−':'+'}</span></button>${open?`<div class="body">${g.body.map(b=>b.startsWith('• ')?`<p style="padding-left:14px;text-indent:-14px">• ${esc(b.slice(2))}</p>`:`<p>${esc(b)}</p>`).join('')}</div>`:''}</div>`}).join('');
  return `<div class="scroll"><h1>Guides</h1><p class="sub">Mastering the basics · ${S.read.length} of ${GUIDES.length} read</p><div class="bar"><i style="width:${S.read.length/GUIDES.length*100}%"></i></div><div style="margin-top:14px">${list}</div></div>`;
}

/* --- profile --- */
function vProfile(){
  const u=S.user;
  return `<div class="scroll"><div style="display:flex;justify-content:center;margin:8px 0 10px">${avatar(S.avatar,84)}</div><h1 style="text-align:center">${esc(u.name)}</h1><p class="sub" style="text-align:center">${esc(u.email)}</p>
  <div class="card"><h3 style="margin-bottom:8px">Pick your player</h3><div class="avgrid" role="radiogroup" aria-label="Player icon">${PLAYERS.map((p,n)=>`<button class="avbtn${(S.avatar||0)===n?' on':''}" role="radio" aria-checked="${(S.avatar||0)===n}" data-a="avatar" data-v="${n}" aria-label="Player ${n+1}">${avatar(n,52)}</button>`).join('')}</div></div>
  <div class="card"><label class="s" for="level" style="margin-top:0">Experience level</label><select id="level" name="level">${['Beginner','Intermediate','Experienced','Competitor'].map(l=>`<option${S.level===l?' selected':''}>${l}</option>`).join('')}</select></div>
  <div class="tiles"><div class="tile"><div class="k">Rounds</div><div class="v">${S.rounds.length}</div></div><div class="tile"><div class="k">Discs in bag</div><div class="v">${S.discs.length}</div></div></div>
  <div class="stack">
   <button class="btn sec" data-a="guides" data-v="profile">Guides</button>
   <button class="btn sec" data-a="sample">Load sample rounds</button>
   ${ui.confirm==='clear'?`<div class="card"><p style="margin:0 0 10px">Delete all rounds, discs and goals on this device?</p><div class="row2"><button class="btn sm sec" data-a="clearno">Cancel</button><button class="btn sm" data-a="clearyes">Delete</button></div></div>`:`<button class="btn sec" data-a="clear">Clear my data</button>`}
   <button class="btn" data-a="logout">Log out</button>
  </div>
  <p class="note">Flite is a design prototype. Everything is stored only in this browser. No server or real GPS tracking is connected.</p></div>`;
}

/* ---------- render ---------- */
let lastKey='';
function render(){
  const app=document.getElementById('app');
  const sc=app.querySelector('.scroll');
  const key=ui.screen+(ui.screen==='stats'?ui.statsTab:'')+(ui.screen==='play'&&S.active?'r'+S.active.cur:'')+ui.auth+(S.session?'1':'0');
  const keep=sc&&key===lastKey?sc.scrollTop:0;
  const authed=S.user&&S.session;
  let body,back=null;
  if(!authed){body=vAuth();if(ui.auth!=='welcome')back='welcome'}
  else if(ui.screen==='home')body=vHome();
  else if(ui.screen==='bag')body=vBag();
  else if(ui.screen==='play')body=vPlay();
  else if(ui.screen==='stats')body=vStats();
  else if(ui.screen==='profile')body=vProfile();
  else if(ui.screen==='guides'){body=vGuides();back=ui.back}
  else if(ui.screen==='round'){const r=S.rounds.find(x=>x.id===ui.roundId);body=r?roundDetail(r):vHome();back=ui.fresh?null:ui.back}
  const navActive=['guides','round'].includes(ui.screen)?ui.back:ui.screen;
  app.innerHTML=`<div class="top">${back?`<button class="back" data-a="${authed?'go':'auth'}" data-v="${back}" aria-label="Back">‹ Back</button>`:''}${logo(40)}</div>${body}${authed?`<nav class="tabs" aria-label="Main">${NAV.map(([k,l])=>`<button data-a="go" data-v="${k}" ${navActive===k?'aria-current="page"':''}><svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>${l}</button>`).join('')}</nav>`:''}${ui.toast?`<div class="toast" role="status">${esc(ui.toast)}</div>`:''}${ui.result&&ui.screen==='play'?resultOverlay():''}`;
  const n=app.querySelector('.scroll');if(n)n.scrollTop=keep;
  layoutMap();
  lastKey=key;
}
let toastTimer;
function toast(m){ui.toast=m;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{ui.toast='';render()},2800)}
function go(s){if(ui.result)settleResult();ui.edit=null;ui.screen=s;ui.roundId=null;ui.err='';ui.confirm=null;ui.fresh=false;ui.form={};if(s==='play')ensureMap();render()}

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
    S.session=true;save();ui.screen='home';ui.form={};ui.err='';render();break}
  case 'demo':
    S=fresh();S.user={name:'Alex',email:'alex@demo.flite',pw:''};S.session=true;S.level='Experienced';loadSample();
    ui.screen='home';ui.form={};toast('Demo loaded with sample rounds');render();break;
  case 'logout':S.session=false;save();ui.auth='welcome';ui.form={};ui.err='';ui.confirm=null;render();break;
  case 'sample':loadSample();toast('Sample rounds loaded');render();break;
  case 'clear':ui.confirm='clear';render();break;
  case 'clearno':ui.confirm=null;render();break;
  case 'clearyes':S.rounds=[];S.discs=[];S.goal=null;S.active=null;S.read=[];save();ui.confirm=null;toast('Your data was cleared');render();break;
  case 'starter':S.discs=JSON.parse(JSON.stringify(SAMPLE_DISCS));save();render();break;
  case 'deldisc':S.discs=S.discs.filter(d=>d.id!==v);save();render();break;
  case 'adddisc':{
    const name=(f.dname||'').trim();
    if(!name){ui.err='Type a name for your disc.';render();break}
    S.discs.push({id:uid(),name,type:f.dtype||'Putter',nums:[]});save();ui.form={};ui.err='';toast(name+' added to your bag');render();break}
  case 'startround':{
    const c=courseById(ui.map.sel);if(!c)break;
    S.active={id:uid(),course:c.name,date:today(),cur:0,holes:Array.from({length:c.holes||18},()=>({throws:[]}))};
    save();ui.t={phase:'idle'};ui.form={};render();break}
  case 'mapsel':ui.map.sel=v;render();break;
  case 'mapzoom':ui.map.zoom=Math.max(3,Math.min(17,(ui.map.zoom||12)+Number(v)));render();break;
  case 'maploc':locate();render();break;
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
  case 'finish':{if(doFinish())render();else render();break}
  case 'holeout':{
    const r=S.active,h=r.holes[r.cur];if(!h.throws.length)break;
    const sc=h.throws.length,par=parOf(r.course,r.cur),res=holeResult(sc,par),tot=activeTotals();
    ui.result={hole:r.cur+1,throws:sc,par,last:r.cur===r.holes.length-1,word:res.word,sub:res.sub,tone:res.tone,round:`Round so far: ${plural(tot.score,'throw')} · ${parWords(tot.toPar)}`};
    clearTimeout(resTimer);resTimer=setTimeout(()=>{settleResult();render()},2600);render();break}
  case 'skipres':settleResult();render();break;
  case 'discnext':{const names=S.discs.map(d=>d.name);if(names.length>1){S.curDisc=names[(names.indexOf(curDisc())+1)%names.length];save();render()}break}
  case 'worktab':ui.workTab=v;render();break;
  case 'avatar':S.avatar=Number(v);save();render();break;
  case 'dtype':ui.form.dtype=v;render();break;
  case 'round':ui.back=ui.screen;ui.screen='round';ui.roundId=v;ui.fresh=false;render();break;
  case 'statstab':ui.statsTab=v;ui.err='';ui.form={};render();break;
  case 'comparetoggle':ui.compare=!ui.compare;ui.sel=[];render();break;
  case 'pick':ui.sel=ui.sel.includes(v)?ui.sel.filter(x=>x!==v):[...ui.sel,v].slice(-2);render();break;
  case 'guides':ui.back=v;ui.screen='guides';ui.recGuide=el&&el.dataset.g||null;ui.openGuide=ui.recGuide;if(ui.openGuide&&!S.read.includes(ui.openGuide)){S.read.push(ui.openGuide);save()}render();break;
  case 'guide':ui.openGuide=ui.openGuide===v?null:v;if(ui.openGuide&&!S.read.includes(v)){S.read.push(v);save()}render();break;
  case 'goal':{
    const t=Number(f.gt),m=f.gm==='longPutt'?'longPutt':'avgPutt';
    if(!f.gt||Number.isNaN(t)||t<1||t>300){ui.err='Enter a distance between 1 and 300 ft.';render();break}
    const b=S.rounds.length?metricVal(agg(S.rounds),m):null;
    S.goal={metric:m,target:t,baseline:b,created:today()};save();ui.form={};ui.err='';toast('Goal created. Track your progress here.');render();break}
  case 'goaldel':S.goal=null;save();render();break;
  }
}
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(el)act(el.dataset.a,el.dataset.v,el)});
document.addEventListener('input',e=>{const n=e.target.name;if(!n)return;if(n==='level'){S.level=e.target.value;save();return}ui.form[n]=e.target.value});
document.addEventListener('submit',e=>{e.preventDefault();act(e.target.dataset.submit,null,e.target)});
render();
