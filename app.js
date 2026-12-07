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
const zero=()=>({holes:0,score:0,par:0,fh:0,ft:0,long:0,drvSum:0,drvN:0,pn:0,pSum:0,pLong:0,c1:0,c2:0,c3:0,aces:0});
/* Hole score = number of throws. The last throw on a hole is treated as the putt. */
function sums(r){
  const o=zero();
  r.holes.forEach((h,i)=>{
    if(!played(h))return;
    const n=h.throws.length;
    o.holes++;o.score+=n;o.par+=parOf(r.course,i);
    h.throws.forEach((t,j)=>{o.long=Math.max(o.long,t.dist);if(j===0){o.drvSum+=t.dist;o.drvN++;if(t.fair!=null){o.ft++;if(t.fair)o.fh++}}});
    if(n>=2){const p=h.throws[n-1].dist;o.pn++;o.pSum+=p;o.pLong=Math.max(o.pLong,p);if(p<=33)o.c1++;else if(p<=66)o.c2++;else o.c3++}
    else o.aces++;
  });
  return o;
}
function derive(o){
  o.toPar=o.score-o.par;
  o.fairPct=o.ft?o.fh/o.ft*100:null;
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

function insights(a){
  if(!a.holes)return [{t:'Play a round to unlock insights',d:'Once you log a few holes, Flite will point out where you can gain the most strokes.',g:'rules'}];
  const out=[];
  if(a.fairPct!=null&&a.fairPct<60)out.push({t:'Focus on fairway driving accuracy',d:`${Math.round(a.fairPct)}% of your tee shots have landed on the fairway.`,g:'accuracy'});
  if(a.avgPutt!=null&&a.avgPutt<20)out.push({t:'Build your putting range',d:`Your finishing putts average ${Math.round(a.avgPutt)} ft. Practice making putts from 20–33 ft (Circle 1).`,g:'putting'});
  if(a.avgDrive!=null&&a.avgDrive<260)out.push({t:'Add distance off the tee',d:`Your average tee shot is ${Math.round(a.avgDrive)} ft.`,g:'backhand'});
  if(!out.length)out.push({t:'Nice and consistent',d:'No big weak spot yet. Compare your last two rounds to find the small details.',g:'accuracy'});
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
    th.push({disc:rnd()<.5?'Comet':'Falcon',dist:tee,fair:rnd()<.3+.5*skill});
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
  'Flight numbers show how a disc flies: speed, glide, turn and fade (for example 9 | 5 | −2 | 2). Beginners usually do well with lower-speed discs.']},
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
  '• Retest every week. Flite tracks your fairway % so you can see the trend.']},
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

function recentItem(r){const m=rm(r);return `<button class="item" data-a="round" data-v="${r.id}"><div><div class="t">${fmtDate(r.date)} · ${esc(r.course)}</div><div class="d">${m.holes} holes · ${m.score} throws</div></div><span class="pill fill">${par$(m.toPar)}</span></button>`}

function emptyRounds(){return `<div class="card"><h3>No rounds yet</h3><p class="sub" style="margin:0 0 12px">Start a round to see your stats here, or explore with sample rounds.</p><div class="stack"><button class="btn" data-a="go" data-v="play">Start New Round</button><button class="btn sec" data-a="sample">Load sample rounds</button></div></div>`}

function vHome(){
  const first=esc(S.user.name.trim().split(/\s+/)[0]);
  const rs=[...S.rounds].sort(byDateDesc);
  const goal=S.goal?goalCard():'';
  const learned=S.read.length;
  return `<div class="scroll"><h1>Welcome back, ${first}!</h1><p class="sub">Ready for your next round?</p>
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

function vBag(){
  const a=S.rounds.flatMap(r=>r.holes.flatMap(h=>h.throws));
  const use=n=>{const t=a.filter(x=>x.disc===n);return {n:t.length,avg:t.length?avg(t.map(x=>x.dist)):null}};
  const f=ui.form;
  return `<div class="scroll"><h1>My Bag</h1><p class="sub">${S.discs.length} disc${S.discs.length===1?'':'s'} · pick one for each throw while you play</p>
  ${S.discs.length?`<div class="list">${S.discs.map(d=>{const u=use(d.name);return `<div class="item"><div><div class="t">${esc(d.name)} <span class="pill">${esc(d.type)}</span></div><div class="d">Flight ${d.nums.join(' | ')}${u.n?` · ${u.n} throw${u.n===1?'':'s'} · avg ${Math.round(u.avg)} ft`:' · not thrown yet'}</div></div><button class="btn sm sec" style="min-height:40px" data-a="deldisc" data-v="${d.id}" aria-label="Remove ${esc(d.name)}">Remove</button></div>`}).join('')}</div>`
  :`<div class="card"><h3>Your bag is empty</h3><p class="sub" style="margin:0 0 12px">Add the discs you carry, or start with a sample set.</p><button class="btn sec" data-a="starter">Add a starter set</button></div>`}
  <h2>Add a disc</h2>
  <form class="card" data-submit="adddisc" novalidate>
   <label class="s" for="dname" style="margin-top:0">Name</label><input id="dname" name="dname" placeholder="e.g. Comet" value="${esc(f.dname||'')}">
   <label class="s" for="dtype">Type</label><select id="dtype" name="dtype">${['Putter','Midrange','Fairway Driver','Distance Driver'].map(t=>`<option${(f.dtype||'Putter')===t?' selected':''}>${t}</option>`).join('')}</select>
   <label class="s">Flight numbers</label>
   <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">
    ${[['n1','Speed',f.n1||''],['n2','Glide',f.n2||''],['n3','Turn',f.n3||''],['n4','Fade',f.n4||'']].map(([k,l,v])=>`<div><input name="${k}" type="number" inputmode="decimal" step="1" aria-label="${l}" placeholder="${l}" value="${esc(v)}" style="padding:12px 8px;text-align:center"></div>`).join('')}
   </div>
   ${ui.err?`<div class="err" role="alert">${esc(ui.err)}</div>`:''}
   <div style="margin-top:16px"><button class="btn" type="submit">Add to bag</button></div>
  </form></div>`;
}

/* --- map --- */
const courseById=id=>ui.map.courses.find(c=>c.id===id);
const fmtMi=d=>d==null?'':(d<10?d.toFixed(1):Math.round(d))+' mi';
function ensureMap(){if(S.active||ui.map.status!=='idle')return;locate()}
function locate(){
  ui.map.status='locating';
  let done=false;
  const finish=pos=>{if(done)return;done=true;clearTimeout(timer);ui.map.pos=pos;loadCourses()};
  const timer=setTimeout(()=>finish(null),6000);
  if(typeof navigator==='undefined'||!navigator.geolocation){finish(null);return}
  try{navigator.geolocation.getCurrentPosition(p=>finish({lat:p.coords.latitude,lon:p.coords.longitude}),()=>finish(null),{timeout:5500,maximumAge:600000})}catch(e){finish(null)}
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
      tiles+=`<img alt="" src="https://tile.openstreetmap.org/${z}/${wx}/${ty}.png" style="left:${Math.round(tx*TILE-left)}px;top:${Math.round(ty*TILE-top)}px">`;
    }
  }
  const pin=c=>{const on=c.id===m.sel;return `<button class="pin${on?' sel':''}" style="left:${Math.round(mx(c.lon,z)-left)}px;top:${Math.round(my(c.lat,z)-top)}px" data-a="mapsel" data-v="${esc(c.id)}" aria-label="${esc(c.name)}${c.dist!=null?', '+fmtMi(c.dist)+' away':''}" aria-pressed="${on}"><svg viewBox="0 0 32 42" aria-hidden="true"><path d="M16 1C8 1 2 7 2 15c0 10 14 26 14 26s14-16 14-26C30 7 24 1 16 1z"/><circle cx="16" cy="15" r="5.5"/></svg></button>`};
  const sel=m.courses.find(c=>c.id===m.sel);
  let pins=m.courses.filter(c=>c.id!==m.sel).map(pin).join('')+(sel?pin(sel):'');
  if(m.pos)pins+=`<span class="you" style="left:${Math.round(mx(m.pos.lon,z)-left)}px;top:${Math.round(my(m.pos.lat,z)-top)}px" role="img" aria-label="Your location"></span>`;
  el.querySelector('.mtiles').innerHTML=tiles;
  el.querySelector('.mpins').innerHTML=pins;
  el.querySelectorAll('.mtiles img').forEach(i=>i.addEventListener('error',()=>i.remove()));
}

/* --- play --- */
function activeTotals(){return rm(S.active)}
function vPlay(){
  if(!S.active){
    const m=ui.map,sel=courseById(m.sel);
    let top='',body='';
    if(m.status!=='ready'){
      body=`<div class="card" style="text-align:center" role="status"><div class="spin" aria-hidden="true"></div><h3>${m.status==='loading'?'Finding courses near you…':'Finding your location…'}</h3></div>`;
    }else{
      top=m.src==='live'?'Disc golf courses near you':m.pos?'We couldn’t load courses near you, so these are sample Milwaukee-area courses.':'Showing Milwaukee-area courses. Turn on location to see courses near you.';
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
  const cnt=h.throws.length,tot=activeTotals();
  const remain=Math.max(0,len-h.throws.reduce((s,t)=>s+t.dist,0));
  const strip=r.holes.map((x,k)=>`<button data-a="hole" data-v="${k}" ${k===i?'aria-current="true"':''} class="${played(x)?'done':''}" aria-label="Hole ${k+1}${played(x)?', score '+x.throws.length:''}"><span>${k+1}</span><b>${played(x)?x.throws.length:'–'}</b></button>`).join('');
  const rows=h.throws.map((t,k)=>ui.edit===k?
    `<form class="item" data-submit="tupdate" style="flex-wrap:wrap" novalidate><input name="edist" type="number" inputmode="numeric" aria-label="Distance in feet" value="${esc(ui.form.edist||'')}" style="width:96px;padding:10px"><select name="edisc" aria-label="Disc" style="flex:1;min-width:110px;padding:10px">${discOpts(ui.form.edisc)}</select><button class="btn sm" type="submit" style="min-height:42px">Save</button><button type="button" class="btn sm sec" style="min-height:42px" data-a="tdel" data-v="${k}">Delete</button></form>`:
    `<div class="item" style="padding:8px 8px 8px 14px"><button data-a="tedit" data-v="${k}" style="text-align:left;flex:1;padding:4px 0" aria-label="Edit throw ${k+1}"><span class="t">${k+1}. ${t.dist} ft</span> <span class="d">${esc(t.disc)}${cnt>1&&k===cnt-1?' · putt':''} · edit</span></button>${k===0?`<button class="pill" data-a="faircycle" aria-label="Fairway landing, tap to change">Fairway: ${t.fair==null?'–':t.fair?'Yes':'No'}</button>`:''}</div>`).join('');
  const last=cnt?`≈ ${remain} ft to the basket${remain<=40?' · putting range':''}`:`${len} ft to the basket`;
  const lastHole=i===nH-1;
  const nextLbl=cnt?(lastHole?'Holed Out · Finish Round':'Holed Out · Next Hole'):(lastHole?'Finish Round':'Skip to Next Hole');
  return `<div class="scroll"><p class="sub" style="margin:2px 0 4px;text-align:center">${esc(r.course)} · Total ${tot.score} (${par$(tot.toPar)})</p>
  <div class="holes" role="group" aria-label="Scorecard">${strip}</div>
  <div style="display:flex;justify-content:space-between;align-items:flex-end;margin:4px 2px 8px"><div><div style="font-size:28px;font-weight:900">Hole ${i+1}</div><div class="muted">Par ${par} · ${len} ft</div></div><div style="text-align:right"><div class="muted small">Hole score</div><div class="big">${played(h)?cnt:'–'}</div></div></div>
  ${throwPanel(h)}
  <p class="hint" aria-live="polite">${last}</p>
  ${rows?`<div class="list" style="margin:12px 0">${rows}</div>`:''}
  <button class="btn sec" style="margin-top:10px" data-a="${lastHole?'finish':'next'}">${nextLbl}</button>
  ${!lastHole?`<div style="text-align:center"><button class="btn ghost" data-a="finish">Finish round early</button></div>`:''}
  ${ui.confirm==='discard'?`<div class="card" style="margin-top:6px"><p style="margin:0 0 10px">Discard this round? Nothing will be saved.</p><div class="row2"><button class="btn sm sec" data-a="discardno">Keep playing</button><button class="btn sm" data-a="discardyes">Discard</button></div></div>`:`<div style="text-align:center"><button class="btn ghost small" style="min-height:36px;font-size:14px;color:var(--muted)" data-a="discard">Discard round</button></div>`}
  <p class="note" style="text-align:center">Your last throw on each hole counts as the putt. Prototype: distance measuring is simulated.</p>
  </div>`;
}
function discOpts(sel){sel=sel||ui.form.disc||S.discs[0]?.name||'Unspecified';const names=S.discs.map(d=>d.name);if(!names.includes('Unspecified'))names.push('Unspecified');if(!names.includes(sel))names.push(sel);return names.map(n=>`<option${n===sel?' selected':''}>${esc(n)}</option>`).join('')}
function throwPanel(h){
  const t=ui.t,n=h.throws.length+1;
  const manualLink='<div style="text-align:center"><button class="btn ghost" style="min-height:40px;font-size:15px" data-a="tmanual">Enter distance manually</button></div>';
  if(t.phase==='measuring')return `<button class="giant" disabled role="status"><span class="spin" aria-hidden="true"></span>Measuring…</button>`;
  if(t.phase==='flight')return `<button class="giant go" data-a="tland">Mark Landing<small>Walk to your disc, then tap</small></button>${manualLink}`;
  if(t.phase==='failed')return `<button class="giant" data-a="tland">Try Again<small>Couldn't measure that one</small></button>${manualLink}`;
  if(t.phase==='manual')return `<form class="card" data-submit="tsave" novalidate style="margin:6px 0 0"><label class="s" for="dist" style="margin:0 0 6px">Distance of throw ${n} (ft)</label><div style="display:flex;gap:10px"><input id="dist" name="dist" type="number" inputmode="numeric" min="1" max="1000" value="${esc(ui.form.dist||'')}" autofocus style="flex:1"><button class="btn sm" type="submit">Save</button><button type="button" class="btn sm sec" data-a="tcancel">Cancel</button></div>${ui.err?`<div class="err" role="alert">${esc(ui.err)}</div>`:''}</form>`;
  return `<button class="giant" data-a="tstart">Start Throw<small>Throw ${n}</small></button>${manualLink}`;
}

/* Scoreboard first, statistics below */
function roundDetail(r){
  const m=rm(r);
  const rows=r.holes.map((h,i)=>{
    if(!played(h))return '';
    const sc=h.throws.length,p=parOf(r.course,i),d=sc-p;
    const cls=sc===1?'ace':d<=-1?'under':d===0?'even':d===1?'over':'over2';
    return `<tr><td>${i+1}</td><td class="n">${p}</td><td class="n"><span class="sc ${cls}">${sc}</span></td><td class="n">${par$(d)}</td></tr>`;
  }).join('');
  return `<div class="scroll"><h1>${ui.fresh?'Round complete':'Round details'}</h1><p class="sub">${fmtDate(r.date)} · ${esc(r.course)}</p>
  <div class="card" style="padding:10px 14px 6px"><h3 style="margin-bottom:2px">Scoreboard</h3>
   <table><thead><tr><th>Hole</th><th class="n">Par</th><th class="n">Score</th><th class="n">+/−</th></tr></thead>
   <tbody>${rows}<tr class="tot"><td>Total</td><td class="n">${m.par}</td><td class="n">${m.score}</td><td class="n">${par$(m.toPar)}</td></tr></tbody></table>
   <p class="note" style="margin-top:6px">Filled circle = under par · gold = hole in one.</p></div>
  <h2 style="margin-top:6px">Round statistics</h2>
  <div class="tiles">
   <div class="tile"><div class="k">Holes played</div><div class="v">${m.holes}</div></div>
   <div class="tile"><div class="k">Fairway accuracy</div><div class="v">${pct(m.fairPct)}</div></div>
   <div class="tile"><div class="k">Avg tee shot</div><div class="v">${m.avgDrive==null?'—':Math.round(m.avgDrive)} <small>ft</small></div></div>
   <div class="tile"><div class="k">Longest throw</div><div class="v">${m.long||'—'} <small>${m.long?'ft':''}</small></div></div>
   <div class="tile"><div class="k">Avg putt</div><div class="v">${m.avgPutt==null?'—':Math.round(m.avgPutt)} <small>${m.avgPutt==null?'':'ft'}</small></div></div>
   <div class="tile"><div class="k">Longest putt</div><div class="v">${m.pLong||'—'} <small>${m.pLong?'ft':''}</small></div></div>
  </div>
  ${ui.fresh?`<div class="row2"><button class="btn sm sec" data-a="go" data-v="home">Home</button><button class="btn sm" data-a="go" data-v="stats">View Stats</button></div>`:''}</div>`;
}

/* --- stats --- */
function chart(rs){
  if(!rs.length)return '';
  const W=320,H=160,p={l:30,r:14,t:16,b:26};
  const vals=rs.map(r=>rm(r).toPar);
  const mn=Math.min(0,...vals)-1,mx=Math.max(0,...vals)+1;
  const x=i=>p.l+(rs.length===1?(W-p.l-p.r)/2:i*(W-p.l-p.r)/(rs.length-1));
  const y=v=>p.t+(v-mn)/(mx-mn)*(H-p.t-p.b);
  const pts=vals.map((v,i)=>`${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Score versus par for your last ${rs.length} rounds. ${vals.map((v,i)=>shortDate(rs[i].date)+': '+par$(v)).join(', ')}">
   <line x1="${p.l}" x2="${W-p.r}" y1="${y(0)}" y2="${y(0)}" stroke="#4B63A3" stroke-dasharray="4 4"/><text x="4" y="${y(0)+3}">Par</text>
   ${rs.length>1?`<polyline points="${pts}" fill="none" stroke="#1DDDFD" stroke-width="2.5" stroke-linejoin="round"/>`:''}
   ${vals.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v)}" r="4.5" fill="#1DDDFD"/><text x="${x(i)}" y="${y(v)-9}" text-anchor="middle" style="fill:#FAFBFD;font-weight:700">${par$(v)}</text><text x="${x(i)}" y="${H-8}" text-anchor="middle">${shortDate(rs[i].date)}</text>`).join('')}
  </svg>`;
}

function vStats(){
  const tabs=[['overview','Overview'],['history','History'],['putting','Putting']];
  const seg=`<div class="seg" role="tablist" aria-label="Progress">${tabs.map(([k,l])=>`<button role="tab" aria-selected="${ui.statsTab===k}" data-a="statstab" data-v="${k}">${l}</button>`).join('')}</div>`;
  let body='';
  if(!S.rounds.length)body=emptyRounds();
  else if(ui.statsTab==='overview')body=statsOverview();
  else if(ui.statsTab==='history')body=statsHistory();
  else body=statsPutting();
  return `<div class="scroll"><h1>My Statistics</h1><p class="sub" style="margin-bottom:0">Track your improvement over time</p>${seg}${body}</div>`;
}
function statsOverview(){
  const a=agg(S.rounds);
  const withHoles=S.rounds.filter(r=>rm(r).holes>=9);
  const best=withHoles.length?withHoles.map(r=>({r,m:rm(r)})).sort((x,y)=>x.m.toPar-y.m.toPar)[0]:null;
  const recent=[...S.rounds].sort(byDateAsc).slice(-8);
  return `<h3 style="margin-top:6px">Overall Performance</h3>
  <div class="tiles">
   <div class="tile"><div class="k">Rounds</div><div class="v">${a.rounds}</div></div>
   <div class="tile"><div class="k">Holes played</div><div class="v">${a.holes}</div></div>
   <div class="tile"><div class="k">Fairway accuracy</div><div class="v">${pct(a.fairPct)}</div></div>
   <div class="tile"><div class="k">Average score / hole</div><div class="v">${f1(a.avgScore)}</div></div>
   <div class="tile"><div class="k">Best round</div><div class="v">${best?par$(best.m.toPar):'—'} <small>${best?best.m.score:''}</small></div></div>
   <div class="tile"><div class="k">Longest throw</div><div class="v">${a.long||'—'} <small>${a.long?'ft':''}</small></div></div>
  </div>
  <div class="card"><h3>Performance Over Time</h3><p class="sub small" style="margin-bottom:6px">Score vs par per round. A rising line means fewer strokes over par.</p>${chart(recent)}</div>
  <h2 style="margin-top:6px">Areas to improve</h2>
  ${insights(a).map(x=>`<div class="card accent"><h3>${esc(x.t)}</h3><p style="margin:0 0 12px">${esc(x.d)}</p><button class="btn sm" style="background:var(--navy);color:var(--white)" data-a="guides" data-v="stats" data-g="${x.g}">View guide</button></div>`).join('')}
  <button class="btn sec" data-a="guides" data-v="stats">View all guides</button>`;
}
function statsHistory(){
  const rs=[...S.rounds].sort(byDateDesc);
  const picked=ui.sel.map(id=>S.rounds.find(r=>r.id===id)).filter(Boolean).sort(byDateAsc);
  let cmp='';
  if(ui.compare&&picked.length===2){
    const [A,B]=picked,a=rm(A),b=rm(B);
    const rows=[['Score vs par',m=>m.toPar,par$,true],['Holes played',m=>m.holes,f0,null],['Fairway accuracy',m=>m.fairPct,pct,false],['Avg tee shot',m=>m.avgDrive,ft,false],['Longest throw',m=>m.long||null,ft,false],['Avg putt',m=>m.avgPutt,ft,false],['Longest putt',m=>m.pLong||null,ft,false]];
    cmp=`<div class="card" style="padding:8px 12px"><table><thead><tr><th>Metric</th><th class="n">${shortDate(A.date)}</th><th class="n">${shortDate(B.date)}</th></tr></thead><tbody>${rows.map(([l,fn,fm,low])=>{const x=fn(a),y=fn(b);let cx='',cy='';if(low!==null&&x!=null&&y!=null&&x!==y){const bw=low?y<x:y>x;if(bw)cy='win';else cx='win'}return `<tr><td>${l}</td><td class="n ${cx}">${fm(x)}</td><td class="n ${cy}">${fm(y)}</td></tr>`}).join('')}</tbody></table><p class="note">Highlighted values are the better result. Compare rounds from similar courses for the fairest read.</p></div>`;
  }
  return `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><h3 style="margin:0">Round History</h3><button class="btn sm ${ui.compare?'':'sec'}" style="min-height:40px" data-a="comparetoggle" aria-pressed="${ui.compare}">Compare rounds</button></div>
  ${ui.compare?`<p class="sub small">Select two rounds to compare${ui.sel.length?` (${Math.min(ui.sel.length,2)} of 2 selected)`:''}.</p>`:''}
  ${cmp}
  <div class="list">${rs.map(r=>{const m=rm(r),on=ui.sel.includes(r.id);return `<button class="item${on?' sel':''}" data-a="${ui.compare?'pick':'round'}" data-v="${r.id}" ${ui.compare?`aria-pressed="${on}"`:''}><div><div class="t">${fmtDate(r.date)} · ${esc(r.course)}</div><div class="d">${m.holes} holes · ${m.score} throws · ${pct(m.fairPct)} fairway</div></div><span class="pill fill">${par$(m.toPar)}</span></button>`}).join('')}</div>`;
}
function statsPutting(){
  const a=agg(S.rounds),n=a.pn||1;
  const seg=[[a.c1,'Within 33 ft','#1DDDFD'],[a.c2,'33–66 ft','#7FE9FB'],[a.c3,'Over 66 ft','#FFD166']];
  const g=S.goal,f=ui.form;
  const bars=a.pn?`<div class="dist" role="img" aria-label="${a.c1} putts within 33 feet, ${a.c2} from 33 to 66 feet, ${a.c3} from over 66 feet">${seg.map(([c,l,col])=>c?`<span style="flex:${c};background:${col}">${Math.round(c/n*100)}%</span>`:'').join('')}</div><div class="small muted" style="display:flex;gap:14px;flex-wrap:wrap">${seg.map(([c,l,col])=>`<span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${col};margin-right:5px"></i>${l} · ${c}</span>`).join('')}</div>`:'<p class="sub">No putts logged yet.</p>';
  const goalBlock=g?`${goalCard()}<button class="btn sec" data-a="goaldel">Remove goal</button>`:
  `<form class="card" data-submit="goal" novalidate><h3>Set a putting goal?</h3><p class="sub small">Pick a target distance. Flite compares it with your last three rounds.</p>
   <label class="s" for="gm" style="margin-top:0">Goal type</label><select id="gm" name="gm"><option value="avgPutt"${f.gm!=='longPutt'?' selected':''}>Average putt distance</option><option value="longPutt"${f.gm==='longPutt'?' selected':''}>Longest putt</option></select>
   <label class="s" for="gt">Target (ft)</label><input id="gt" name="gt" type="number" step="1" inputmode="numeric" placeholder="e.g. 25" value="${esc(f.gt||'')}">
   ${ui.err?`<div class="err" role="alert">${esc(ui.err)}</div>`:''}
   <div class="row2" style="margin-top:14px"><button class="btn sm" type="submit">Create goal</button><button type="button" class="btn sm sec" data-a="statstab" data-v="history">No, view history</button></div></form>`;
  return `<h3 style="margin-top:6px">Putting Stats</h3>
  <div class="tiles">
   <div class="tile"><div class="k">Avg putt distance</div><div class="v">${a.avgPutt==null?'—':Math.round(a.avgPutt)} <small>${a.avgPutt==null?'':'ft'}</small></div></div>
   <div class="tile"><div class="k">Longest putt</div><div class="v">${a.pLong||'—'} <small>${a.pLong?'ft':''}</small></div></div>
   <div class="tile"><div class="k">Putts logged</div><div class="v">${a.pn}</div></div>
   <div class="tile"><div class="k">Within 33 ft</div><div class="v">${pct(a.c1Pct)}</div></div>
  </div>
  <div class="card"><h3>Putt distances</h3>${bars}<p class="note">Flite treats the last throw on each hole as your putt. Holes finished in one throw (aces) aren't counted as putts.</p></div>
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
  return `<div class="scroll"><div class="avatar" aria-hidden="true">${esc(u.name.trim()[0]?.toUpperCase()||'?')}</div><h1 style="text-align:center">${esc(u.name)}</h1><p class="sub" style="text-align:center">${esc(u.email)}</p>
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
  app.innerHTML=`<div class="top">${back?`<button class="back" data-a="${authed?'go':'auth'}" data-v="${back}" aria-label="Back">‹ Back</button>`:''}${logo(40)}</div>${body}${authed?`<nav class="tabs" aria-label="Main">${NAV.map(([k,l])=>`<button data-a="go" data-v="${k}" ${navActive===k?'aria-current="page"':''}><svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>${l}</button>`).join('')}</nav>`:''}${ui.toast?`<div class="toast" role="status">${esc(ui.toast)}</div>`:''}`;
  const n=app.querySelector('.scroll');if(n)n.scrollTop=keep;
  layoutMap();
  lastKey=key;
}
let toastTimer;
function toast(m){ui.toast=m;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{ui.toast='';render()},2800)}
function go(s){ui.edit=null;ui.screen=s;ui.roundId=null;ui.err='';ui.confirm=null;ui.fresh=false;ui.form={};if(s==='play')ensureMap();render()}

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
    if(!name){ui.err='Give your disc a name.';render();break}
    const nums=[f.n1,f.n2,f.n3,f.n4].map(x=>x===undefined||x===''?0:Number(x));
    if(nums.some(Number.isNaN)){ui.err='Flight numbers must be numbers.';render();break}
    S.discs.push({id:uid(),name,type:f.dtype||'Putter',nums});save();ui.form={};ui.err='';toast(name+' added to your bag');render();break}
  case 'startround':{
    const c=courseById(ui.map.sel);if(!c)break;
    S.active={id:uid(),course:c.name,date:today(),cur:0,holes:Array.from({length:c.holes||18},()=>({throws:[]}))};
    save();ui.t={phase:'idle'};ui.form={};render();break}
  case 'mapsel':ui.map.sel=v;render();break;
  case 'mapzoom':ui.map.zoom=Math.max(3,Math.min(17,(ui.map.zoom||12)+Number(v)));render();break;
  case 'maploc':locate();render();break;
  case 'tstart':ui.t={phase:'flight'};ui.edit=null;render();break;
  case 'tcancel':ui.t={phase:'idle'};ui.err='';render();break;
  case 'tmanual':ui.t={phase:'manual'};f.dist='';ui.err='';ui.edit=null;render();break;
  case 'tland':{
    ui.t={phase:'measuring'};render();
    setTimeout(()=>{
      if(ui.t.phase!=='measuring'||!S.active||ui.screen!=='play')return;
      if(Math.random()<.15){ui.t={phase:'failed'};render();return}
      const r=S.active,h=r.holes[r.cur];
      const rem=Math.max(15,holeLen(r.course,r.cur)-h.throws.reduce((s,t)=>s+t.dist,0));
      const d=Math.round(Math.max(15,Math.min(420,rem*(.5+Math.random()*.45))));
      h.throws.push({disc:ui.form.disc||S.discs[0]?.name||'Unspecified',dist:d,fair:null});
      ui.t={phase:'idle'};save();render();
    },900);break}
  case 'tsave':{
    const d=Math.round(Number(f.dist));
    if(!f.dist||!(d>=1&&d<=1000)){ui.err='Enter a distance between 1 and 1000 ft.';render();break}
    const h=S.active.holes[S.active.cur];
    h.throws.push({disc:f.disc||S.discs[0]?.name||'Unspecified',dist:d,fair:null});
    f.dist='';ui.t={phase:'idle'};ui.err='';save();render();break}
  case 'tedit':{const t=S.active.holes[S.active.cur].throws[Number(v)];ui.edit=Number(v);f.edist=String(t.dist);f.edisc=t.disc;render();break}
  case 'tupdate':{
    const h=S.active.holes[S.active.cur],t=h.throws[ui.edit],d=Math.round(Number(f.edist));
    if(t&&d>=1&&d<=1000){t.dist=d;t.disc=f.edisc||t.disc;f.disc=t.disc;save()}else{toast('Enter a distance between 1 and 1000 ft')}
    ui.edit=null;render();break}
  case 'tdel':S.active.holes[S.active.cur].throws.splice(Number(v),1);ui.edit=null;save();render();break;
  case 'faircycle':{const t=S.active.holes[S.active.cur].throws[0];if(t){t.fair=t.fair==null?true:t.fair===true?false:null;save();render()}break}
  case 'undo':S.active.holes[S.active.cur].throws.splice(Number(v),1);save();render();break;
  case 'hole':S.active.cur=Number(v);ui.edit=null;ui.t={phase:'idle'};ui.err='';save();render();break;
  case 'prev':if(S.active.cur>0){S.active.cur--;ui.edit=null;ui.t={phase:'idle'};ui.err='';save();render()}break;
  case 'next':if(S.active.cur<S.active.holes.length-1){S.active.cur++;ui.edit=null;ui.t={phase:'idle'};ui.err='';save();render()}break;
  case 'discard':ui.confirm='discard';render();break;
  case 'discardno':ui.confirm=null;render();break;
  case 'discardyes':S.active=null;ui.confirm=null;ui.t={phase:'idle'};save();ensureMap();render();break;
  case 'finish':{
    const r=S.active;
    if(!r.holes.some(played)){toast('Log at least one hole before finishing');render();break}
    const done={id:r.id,course:r.course,date:r.date,holes:r.holes};
    S.rounds.push(done);S.active=null;save();
    ui.t={phase:'idle'};ui.screen='round';ui.roundId=done.id;ui.fresh=true;ui.back='home';render();break}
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
