// Scene factories close over their own DOM. Only the player controls time.
const sceneFactories = new Map();
function registerScene(name, factory) {
  if (sceneFactories.has(name)) throw new Error('重复场景类型 '+name);
  sceneFactories.set(name, factory);
}
document.addEventListener('DOMContentLoaded', () => {
  const $ = id => document.getElementById(id), deck = $('stage'), dialog = $('proof');
  const options = new URLSearchParams(location.search), reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = x => Math.max(0, Math.min(1,x)), pad = n => String(n).padStart(2,'0');
  const pages = [...deck.querySelectorAll(':scope > .scene')];
  if (!pages.length) throw new Error('缺少场景');
  const list = pages.map((root,i) => {
    const title = root.dataset.title || '', no = pad(i+1);
    $('jump').add(new Option(no+'  '+title, i));
    const kicker = document.createElement('div'), source = document.createElement('div');
    kicker.className='kicker'; kicker.textContent=no+'   '+title;
    source.className='source';
    [root.dataset.source ?? deck.dataset.footer, no+' / '+pad(pages.length)].forEach(str=>{
      const item=document.createElement('span');item.textContent=str;source.append(item);
    });
    if (!root.hasAttribute('data-clean')) root.append(kicker,source);
    const group = [...root.querySelectorAll('[data-in],[data-at],[data-count]')].map(el=>{
      const d=el.dataset, final=el.textContent;
      const owner=el.closest('[data-at]'), after=owner!==el&&owner ? +(owner.dataset.in||0) : 0;
      return {el, at:+(owner?.dataset.at||0), delay:after+(+(d.in||0)), count:d.count==null?null:+d.count,
        precision:+(d.dec||0), final, duration:+(d.duration||(d.count==null?520:900)), anim:d.anim};
    });
    const max=Math.max(+(root.dataset.steps||0),...group.map(g=>g.at));
    const factory=[...root.classList].find(k=>sceneFactories.has(k));
    const paint=factory?sceneFactories.get(factory)(root):null;
    root.addEventListener('sceneinput',()=>{
      if(root===current().root&&!printing){fixed=false;paused=false;sync()}
    });
    function draw(state) {
      const {step,elapsed,still}=state;
      for (const g of group) {
        const a=step<g.at?0:still||step>g.at?1:clamp((elapsed-g.delay)/Math.max(1,g.duration));
        const u=1-(1-a)**3;
        if (g.value===u) continue;
        g.value=u;
        g.el.style.opacity=u;
        if (g.anim==='up') g.el.style.translate='0 '+(16*(1-u))+'px';
        if (g.anim==='wipe') g.el.style.clipPath='inset(0 '+((1-u)*100)+'% 0 0)';
        if (g.count!==null) g.el.textContent=a===1?g.final:(u*g.count).toFixed(g.precision);
        g.el.inert=!u;
      }
      if (paint) paint(state);
    }
    const holds=(root.dataset.hold||'0').split(',').map(Number);
    const duration=step=>Math.max(step?(holds[step-1]??holds[holds.length-1]):0,
      ...group.filter(g=>g.at===step).map(g=>g.delay+g.duration));
    return {root,max,duration,draw,live:!!paint};
  });
  let idx=0,step=0,time=0,elapsed=0,prevTime=0,raf=0,paused=false,fixed=false,printing=false;
  let snapshot=options.has('still'),show=options.has('present'),speech=false;
  const current=()=>list[idx], still=()=>snapshot||reduced.matches||fixed;
  function paint(){
    current().draw({time,step,elapsed,still:still()});
    const ready=still()||elapsed>=current().duration(step);
    const last=idx===list.length-1 && step===current().max;
    const label=!ready?'完成本拍':last?'已结束':step<current().max?'下一拍 →':'下一页 →';
    if ($('forward').textContent!==label) $('forward').textContent=label;
    $('forward').disabled=last && ready;
  }
  function frame(now){
    raf=0;
    if (prevTime) {const dt=Math.max(0,now-prevTime);time+=dt;elapsed+=dt}
    prevTime=now;paint();schedule();
  }
  function schedule(){
    if (!raf && !printing && !document.hidden && !dialog.open && !paused && !still() &&
        (current().live || elapsed<current().duration(step))) raf=requestAnimationFrame(frame);
  }
  function stop(){
    cancelAnimationFrame(raf);raf=0;prevTime=0;
  }
  function fit(){
    document.body.classList.toggle('show',show);
    $('speech').hidden=!speech||show;
    const h=innerHeight-(show?0:$('controls').offsetHeight+$('speech').offsetHeight);
    const ratio=Math.max(.01,Math.min(innerWidth/1600,h/900));
    deck.style.transform='translate('+((innerWidth-1600*ratio)/2)+'px,'+((h-900*ratio)/2)+'px) scale('+ratio+')';
  }
  function sync(){
    stop();
    pages.forEach((p,i)=>{
      p.classList.toggle('active',i===idx);p.inert=i!==idx;p.setAttribute('aria-hidden',String(i!==idx));
    });
    $('jump').value=idx;
    $('marker').textContent=current().max?step+' / '+current().max:'';
    $('back').disabled=idx===0&&(step===0||snapshot);
    $('pause').disabled=snapshot||reduced.matches||fixed;
    $('pause').textContent=paused?'继续 P':'暂停 P';
    $('static').setAttribute('aria-pressed',snapshot);
    $('notes').setAttribute('aria-pressed',speech);
    $('speech').textContent=current().root.querySelector('.notes')?.textContent.trim()||'本页无讲稿';
    const hash='#'+(idx+1)+(step?'.'+step:'');
    if (location.hash!==hash) history.replaceState(null,'',hash);
    fit();paint();schedule();
  }
  function go(i,s=0,settle=false) {
    idx=Math.min(list.length-1,Math.max(0,i));
    step=snapshot?current().max:Math.max(0,Math.min(current().max,s));
    time=elapsed=0;fixed=settle&&step>0;paused=false;
    current().root.dispatchEvent(new Event('sceneenter'));
    sync();$('speech').scrollTop=0;
  }
  function seek(){
    const m=location.hash.match(/^#(\d+)(?:\.(\d+))?$/);
    go(m?+m[1]-1:0,m?+(m[2]||0):0,!!m?.[2]);
  }
  function forward(){
    const duration=current().duration(step);
    if (!still()&&elapsed<duration){
      time+=duration-elapsed;elapsed=duration;paused=false;sync();return;
    }
    if (step<current().max) { step++;elapsed=0;paused=fixed=false;sync() }
    else if (idx<list.length-1) go(idx+1);
  }
  function back(){
    if (step>0&&!snapshot) {step--;fixed=true;paused=false;elapsed=0;sync()}
    else if (idx>0) go(idx-1,list[idx-1].max,true);
  }
  function present(on){
    show=on;fit();
    if (on&&!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(()=>{});
    else if (!on&&document.fullscreenElement) document.exitFullscreen().catch(()=>{});
  }
  const actions={
    forward,back,
    replay:()=>{snapshot=false;go(idx)},
    notes:()=>{if (!show){speech=!speech;sync()}},
    pause:()=>{if (!$('pause').disabled){paused=!paused;sync()}},
    static:()=>{snapshot=!snapshot;go(idx)},
    show:()=>present(!show)
  };
  for (const [id,fn] of Object.entries(actions)) $(id).onclick=()=>{$(id).blur();fn()};
  $('jump').onchange=e=>{go(+e.target.value);e.target.blur()};
  const keys={ArrowRight:forward,ArrowDown:forward,PageDown:forward,' ':forward,Enter:forward,
    ArrowLeft:back,ArrowUp:back,PageUp:back,Backspace:back,Home:()=>go(0),End:()=>go(list.length-1,Infinity,true),
    f:actions.show,n:actions.notes,p:actions.pause,s:actions.static,r:actions.replay,Escape:()=>{if(show)present(false)}};
  document.addEventListener('keydown',e=>{
    if (dialog.open||e.altKey||e.metaKey||e.ctrlKey||e.target.closest('select,input,textarea,[contenteditable]')) return;
    if (e.target.closest('button,a')&&[' ','Enter'].includes(e.key)) return;
    const fn=keys[e.key.length===1?e.key.toLowerCase():e.key];
    if (typeof fn==='function') {e.preventDefault();if(!e.repeat)fn()}
  });
  deck.onclick=e=>{
    const trigger=e.target.closest('[data-zoom]');
    if(trigger){
      const target=trigger.dataset.zoom?current().root.querySelector(trigger.dataset.zoom):trigger;
      if (!target) throw new Error('找不到证据内容');
      const item=(target.content||target).cloneNode(true);
      if(item.nodeType===1){item.removeAttribute('style'); item.removeAttribute('id');item.removeAttribute('hidden')}
      dialog.querySelector('div').replaceChildren(item);stop();dialog.showModal();return;
    }
    if(e.target.closest('a,button,input,select,video,audio,summary,[data-control]'))return;
    if(show&&e.clientX<innerWidth*.22)back();else forward();
  };
  dialog.onclick=e=>{
    if(e.target.tagName==='IMG')e.target.classList.toggle('full');
    if(e.target===dialog||e.target.closest('button'))dialog.close();
  };
  dialog.onclose=()=>{prevTime=0;schedule()};
  document.addEventListener('fullscreenchange',()=>{show=!!document.fullscreenElement;fit()});
  window.addEventListener('resize',()=>{fit();if(!printing)paint()});
  window.addEventListener('hashchange',seek);
  document.addEventListener('visibilitychange',()=>{stop();schedule()});
  reduced.addEventListener('change',sync);
  window.addEventListener('beforeprint',()=>{
    printing=true;stop();
    list.forEach(p=>p.draw({time:0,step:p.max,elapsed:0,still:true}));
  });
  window.addEventListener('afterprint',()=>{printing=false;sync()});
  seek();
  document.fonts.ready.then(()=>{if(!printing){fit();paint()}});
});
