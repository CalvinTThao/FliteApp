/* ---------- Flite A/B test: choosing a disc during a round ----------
   Version A: a small disc button under the throw button. Tap it to open your bag and pick a disc.
   Version B: swipe the throw disc left or right to switch discs.
   Everything else is the same in both versions.

   Preview a version with ?variant=a or ?variant=b at the end of the URL.
   Visitors without the parameter are assigned at random and keep the same version when they come back.

   Clarity:
     clarity("set", "variant", "A" | "B")          which version the visitor sees
     clarity("event", "completed")                 first throw of the round was made with the putter
     clarity("set", "time_to_complete", bucket)    0-10s, 10-30s, 30-60s or 60s+, timed from when the throw screen appears
     clarity("event", "wrong_disc")                first throw was made with a different disc

   This file is loaded after app.js and uses its globals (S, ui, act, throwPanel, save, render, DTYPES, discIcon, esc, curDisc). */
(function(){
  /* ---- variant ---- */
  const VKEY='flite.variant';
  function pickVariant(){
    let q=null,v=null;
    try{q=(new URLSearchParams(location.search).get('variant')||'').toLowerCase()}catch(e){}
    if(q==='a'||q==='b')v=q.toUpperCase();
    else{try{v=localStorage.getItem(VKEY)}catch(e){}if(v!=='A'&&v!=='B')v=Math.random()<.5?'A':'B'}
    try{localStorage.setItem(VKEY,v)}catch(e){}
    return v;
  }
  const V=pickVariant();
  window.FLITE_VARIANT=V;
  document.documentElement.classList.add('ab-'+V.toLowerCase());
  const cl=(...a)=>{try{if(typeof window.clarity==='function')window.clarity(...a)}catch(e){}};
  cl('set','variant',V);

  /* ---- styles ---- */
  const css=`
  .abpick{display:flex;flex-direction:column;align-items:center;margin-top:8px}
  .abpill{display:inline-flex;align-items:center;gap:8px;padding:5px 12px 5px 6px;border:1px solid var(--line);border-radius:99px;background:transparent;color:#DCE5FA;font-size:15px;font-weight:700;cursor:pointer}
  .abpill:hover{border-color:var(--cyan)}
  .abpill[aria-expanded=true]{border-color:var(--cyan)}
  .abk{color:var(--muted);font-weight:500}
  .abcar{color:var(--cyan);font-size:12px;margin-left:2px}
  .abhint{font-size:12px;color:var(--muted);margin-top:5px;text-align:center}
  .ablist{width:100%;max-width:300px;margin-top:10px;border-top:1px solid var(--line)}
  .abopt{display:flex;align-items:center;gap:12px;width:100%;padding:10px 4px;border-bottom:1px solid var(--line);text-align:left;color:#fff;font-size:16px;font-weight:700;cursor:pointer}
  .abopt .k{display:block;font-size:13px;color:var(--muted);font-weight:500}
  .abopt .mid{flex:1}
  .abopt[aria-selected=true] .nm{color:var(--cyan)}
  .abopt .chk{width:20px;height:20px;border-radius:50%;background:var(--cyan);color:var(--navy);font-size:12px;font-weight:900;display:flex;align-items:center;justify-content:center}
  .disc.abs{touch-action:pan-y;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;transition:transform .18s ease}
  .disc.abs.dragging{transition:none}
  .disc.abs.abin-l{animation:abinl .24s ease both}
  .disc.abs.abin-r{animation:abinr .24s ease both}
  @keyframes abinl{from{transform:translateX(46px) rotate(18deg);opacity:.35}to{transform:none;opacity:1}}
  @keyframes abinr{from{transform:translateX(-46px) rotate(-18deg);opacity:.35}to{transform:none;opacity:1}}
  .abswipe{display:flex;align-items:center;justify-content:center;gap:8px;margin-top:8px;color:#DCE5FA;font-size:15px;font-weight:700}
  .abarr{color:var(--cyan);font-size:22px;line-height:1;opacity:.8;padding:0 4px}
  @media (prefers-reduced-motion:reduce){.disc.abs,.disc.abs.abin-l,.disc.abs.abin-r{animation:none;transition:none}}`;
  const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);

  /* ---- disc helpers ---- */
  const discByName=n=>S.discs.find(d=>d.name===n);
  const typeOf=n=>{const d=discByName(n);return DTYPES[d&&d.type]||DTYPES.Putter};
  function setDisc(n){S.curDisc=n;save()}
  function cycle(step){
    const n=S.discs.length;if(n<2)return;
    const i=Math.max(0,S.discs.findIndex(d=>d.name===curDisc()));
    setDisc(S.discs[(i+step+n)%n].name);
    ui.abAnim=step>0?'l':'r';
    render();
    const d=document.querySelector('.disc.abs');if(d&&ui.abKeyFocus)d.focus();
    ui.abKeyFocus=false;
  }
  const label=n=>{const T=typeOf(n);return `${discIcon(T.color,22)}<span>${esc(n)}</span><span class="abk">· ${T.label}</span>`};

  /* ---- Version A: small button that opens the bag ---- */
  function pickerA(){
    const cur=curDisc();
    const list=ui.abOpen?`<div class="ablist" role="listbox" aria-label="Choose a disc">${S.discs.map(d=>{const on=d.name===cur,T=DTYPES[d.type]||DTYPES.Putter;return `<button class="abopt" role="option" aria-selected="${on}" data-a="abset" data-v="${esc(d.name)}">${discIcon(T.color,30)}<span class="mid"><span class="nm">${esc(d.name)}</span><span class="k">${T.label}</span></span>${on?'<span class="chk" aria-hidden="true">✓</span>':''}</button>`}).join('')}</div>`:'';
    return `<div class="abpick"><button class="abpill" data-a="abopen" aria-expanded="${!!ui.abOpen}" aria-label="Disc: ${esc(cur)}. Tap to change disc">${label(cur)}<span class="abcar" aria-hidden="true">▾</span></button>${ui.abOpen?'':'<div class="abhint">Tap to change disc</div>'}${list}</div>`;
  }

  /* ---- Version B: swipe the throw disc ---- */
  function wrapB(html){
    const cur=curDisc(),anim=ui.abAnim?' abin-'+ui.abAnim:'';ui.abAnim=null;
    html=html.replace('class="disc ',`class="disc abs${anim} `).replace('aria-label="Start Throw"',`aria-label="Start Throw with ${esc(cur)}. Swipe left or right, or use the arrow keys, to change disc"`);
    return html+`<div class="abswipe" aria-hidden="true"><span class="abarr">‹</span>${label(cur)}<span class="abarr">›</span></div><div class="abhint">Swipe the disc to change</div>`;
  }

  /* ---- hook into the throw panel ---- */
  const baseThrowPanel=throwPanel;
  throwPanel=function(h){
    const html=baseThrowPanel(h);
    if(S.active&&!track.t0)startTimer();
    if(!ui.t||ui.t.phase!=='idle'||!S.discs.length)return html;
    return V==='A'?html+pickerA():wrapB(html);
  };

  /* ---- hook into actions ---- */
  const baseAct=act;
  act=function(a,v,el){
    if(a==='abopen'){ui.abOpen=!ui.abOpen;render();return}
    if(a==='abset'){setDisc(v);ui.abOpen=false;render();return}
    if(a==='tstart'||a==='go'||a==='tmanual')ui.abOpen=false;
    return baseAct.apply(this,arguments);
  };

  /* ---- swipe (Version B) ---- */
  if(V==='B'){
    let sw=null,suppress=false;
    document.addEventListener('pointerdown',e=>{
      const d=e.target.closest&&e.target.closest('.disc.abs');if(!d)return;
      sw={x:e.clientX,y:e.clientY,id:e.pointerId,el:d,moved:false};
      try{d.setPointerCapture(e.pointerId)}catch(err){}
    });
    document.addEventListener('pointermove',e=>{
      if(!sw||e.pointerId!==sw.id)return;
      const dx=e.clientX-sw.x,dy=e.clientY-sw.y;
      if(!sw.moved&&Math.abs(dx)>8&&Math.abs(dx)>Math.abs(dy))sw.moved=true;
      if(sw.moved){sw.el.classList.add('dragging');sw.el.style.transform=`translateX(${dx*.45}px) rotate(${dx*.25}deg)`}
    });
    const end=e=>{
      if(!sw||e.pointerId!==sw.id)return;
      const dx=e.clientX-sw.x,dy=e.clientY-sw.y,moved=sw.moved,el=sw.el;sw=null;
      el.classList.remove('dragging');el.style.transform='';
      if(!moved)return;
      suppress=true;setTimeout(()=>{suppress=false},150);
      if(e.type==='pointerup'&&Math.abs(dx)>=40&&Math.abs(dx)>Math.abs(dy))cycle(dx<0?1:-1);
    };
    document.addEventListener('pointerup',end);
    document.addEventListener('pointercancel',end);
    /* a swipe should not also start a throw */
    document.addEventListener('click',e=>{
      if(suppress&&e.target.closest&&e.target.closest('.disc')){e.stopImmediatePropagation();e.preventDefault();suppress=false}
    },true);
    document.addEventListener('keydown',e=>{
      const d=document.activeElement;if(!d||!d.matches||!d.matches('.disc.abs'))return;
      if(e.key==='ArrowRight'){e.preventDefault();ui.abKeyFocus=true;cycle(1)}
      else if(e.key==='ArrowLeft'){e.preventDefault();ui.abKeyFocus=true;cycle(-1)}
    });
  }

  /* ---- task completion tracking ---- */
  const track={t0:0,base:0,done:false};
  const totalThrows=()=>S.active?S.active.holes.reduce((s,h)=>s+h.throws.length,0):0;
  function startTimer(){track.t0=Date.now();track.base=totalThrows();track.done=false}
  const bucket=s=>s<10?'0-10s':s<30?'10-30s':s<60?'30-60s':'60s+';
  function check(){
    if(!track.t0||track.done||!S.active)return;
    if(totalThrows()<=track.base)return;
    const h=S.active.holes[S.active.cur],t=h&&h.throws[h.throws.length-1];if(!t)return;
    track.done=true;
    const d=discByName(t.disc);
    if(d&&d.type==='Putter'){
      const secs=(Date.now()-track.t0)/1000;
      cl('event','completed');cl('set','time_to_complete',bucket(secs));
    }else cl('event','wrong_disc');
  }
  const baseSave=save;
  save=function(){const r=baseSave.apply(this,arguments);try{check()}catch(e){}return r};
  /* a new round restarts the timer */
  const baseAct2=act;
  act=function(a){if(a==='startround'){track.t0=0}return baseAct2.apply(this,arguments)};
})();
