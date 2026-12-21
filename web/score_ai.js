// Local, supervised nearest-neighbour classifier for calibrated dart positions.
const ScoreAI=(()=>{
  const key='dartScoreLearningV1', preference='dartScoreLearningEnabled';
  let samples=[], enabled=true;
  try {
    const saved=JSON.parse(localStorage.getItem(key)||'[]');
    if(Array.isArray(saved)) samples=saved.filter(validSample).slice(-300);
    enabled=localStorage.getItem(preference)!=='false';
  } catch (_) {}
  function validLabel(n,m) {
    return Number.isInteger(n) && Number.isInteger(m) &&
      ((n===0 && m===1) || (n>=1 && n<=20 && m>=1 && m<=3) || (n===25 && (m===1 || m===2)));
  }
  function validSample(s) {
    return s && Array.isArray(s.xy) && s.xy.length===2 && s.xy.every(v=>Number.isFinite(v) && Math.abs(v)<=1.1) &&
      validLabel(s.n,s.m);
  }
  function predict(hit) {
    if(!hit || !validSample({xy:hit.xy,n:hit.n,m:hit.m})) return hit;
    const fallback={...hit,learned:false,agreement:null};
    if(!enabled || samples.length<8) return fallback;
    const near=samples.map(s=>({s,d:Math.hypot(s.xy[0]-hit.xy[0],s.xy[1]-hit.xy[1])}))
      .filter(v=>v.d<.19).sort((a,b)=>a.d-b.d).slice(0,9);
    if(near.length<4) return fallback;
    const votes=new Map([[hit.n+','+hit.m,1.5]]);
    for(const {s,d} of near) {
      const label=s.n+','+s.m, weight=Math.exp(-(d*d)/(2*.075*.075));
      votes.set(label,(votes.get(label)||0)+weight);
    }
    const ordered=[...votes.entries()].sort((a,b)=>b[1]-a[1]);
    const total=ordered.reduce((sum,v)=>sum+v[1],0), agreement=ordered[0][1]/total;
    if(agreement<.72) return fallback;
    const [n,m]=ordered[0][0].split(',').map(Number);
    return {...hit,n,m,learned:true,agreement};
  }
  function remember(hit,n,m) {
    const sample={xy:hit?.xy,n,m};
    if(!enabled || !validSample(sample)) return;
    samples.push(sample); samples=samples.slice(-300);
    try {localStorage.setItem(key,JSON.stringify(samples));} catch (_) {}
  }
  return {
    predict,remember,validLabel,get enabled(){return enabled;},get count(){return samples.length;},
    setEnabled(value) {
      enabled=!!value;
      try {localStorage.setItem(preference,String(enabled));} catch (_) {}
    },
    clear() {samples=[]; try {localStorage.removeItem(key);} catch (_) {}}
  };
})();
