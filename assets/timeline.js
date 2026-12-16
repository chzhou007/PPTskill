/* Direct an ordered set of scenes without retaining animation state in the DOM. */
function createTimeline(scenes, paint, changed = ()=>{}, reduced = matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let i = 0, j = 0, elapsed = 0, start = 0, raf = 0, paused = false, still = false, local = {}, duration = 0;
  const last = n=>scenes[n].beats.length - 1;
  const clamp = (v,hi)=>Math.min(hi, Math.max(0,Math.trunc(Number(v)||0)));
  function state() {
    const scene = scenes[i], beat = scene.beats[j];
    return {i,j,scene,beat,local,ms:elapsed,duration,p:duration ? Math.min(1,elapsed/duration) : 1,
            still, paused, reduced, first:i===0 && j===0, last:i===scenes.length-1 && j===last(i)};
  }
  function draw() { paint(state()); }
  function frame(t) {
    raf = 0;
    elapsed = Math.min(duration,Math.max(0,t-start));
    draw();
    if (!paused && elapsed<duration) raf=requestAnimationFrame(frame);
    else changed(state());
  }
  function begin(ms,instant) {
    cancelAnimationFrame(raf); raf=0;
    duration=Number(ms)||0; elapsed=(instant||still||reduced) ? duration : 0;
    changed(state()); draw();
    if (!paused && elapsed<duration) { start=performance.now(); raf=requestAnimationFrame(frame); }
  }
  function go(scene, beat=0, instant=false, options={}) {
    i=clamp(scene,scenes.length-1);
    j=still ? last(i) : clamp(beat,last(i)); local=options; paused=false;
    begin(scenes[i].beats[j].ms,instant);
  }
  function finish(){cancelAnimationFrame(raf);raf=0;elapsed=duration;paused=false;draw();changed(state());}
  function seek(ratio){
    cancelAnimationFrame(raf);raf=0; paused=true;
    elapsed=duration*Math.max(0,Math.min(1,Number(ratio)||0));draw();changed(state());
  }
  function next(){
    if(elapsed<duration)finish();
    else if(!still && j<last(i)) go(i,j+1,false,scenes[i].retainLocal?local:{});
    else if(i<scenes.length-1) go(i+1);
  }
  function prev(){
    if(!still && j>0) go(i,j-1,true,scenes[i].retainLocal?local:{});
    else if(i>0) go(i-1,last(i-1),true);
    else go(0,0,true);
  }
  function pause(flag=!paused){
    paused=flag; cancelAnimationFrame(raf); raf=0;
    if(!paused && elapsed<duration){start=performance.now()-elapsed;raf=requestAnimationFrame(frame);}
    changed(state());
  }
  return {seek,setReduced(value){reduced=!!value;},state,go,next,prev,finish,pause,draw,
    choose(options,ms=0) {paused=false;local=options;begin(ms,false);},
    still(on=!still) {still=on; go(i,0);},
    replay() {still=false; go(i);},
    last, destroy(){cancelAnimationFrame(raf);raf=0;}
  };
}

