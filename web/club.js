// Local practice games and club preferences.
const clubModes = {
  'Count Up':'8 tours pour atteindre le plus grand total.',
  'Horloge':'Atteins les simples de 1 à 20, puis le bull.',
  'Tour du monde':'Atteins les nombres de 1 à 20 dans l’ordre.',
  'Segments':'10 tours de trois fléchettes.',
  'Bob’s 27':'Commence à 27 et vise les doubles de 1 à 20.',
  '121 Checkout':'Termine chaque cible en double en trois tours maximum.',
  'Shanghai':'7 tours, simples, doubles et triples.',
  'Bermuda':'12 cibles, trois fléchettes par cible.',
  'Gotcha':'Atteins 301 exactement et remets ton adversaire à zéro.',
  'Killer':'Deux joueurs visent leurs doubles et éliminent les vies adverses.'
};
let clubVoice=false;
try { clubVoice=localStorage.getItem('dartClubVoice')==='true'; } catch (_) {}
function clubSpeak(text) {
  if(clubVoice && window.DartClubVoice) { window.DartClubVoice.speak(String(text)); return; }
  if(!clubVoice || !('speechSynthesis' in window)) return;
  try {
    const speech=new SpeechSynthesisUtterance(text);
    speech.lang='fr-FR'; speechSynthesis.cancel(); speechSynthesis.speak(speech);
  } catch (_) {}
}
function clubToggleVoice() {
  clubVoice=!clubVoice;
  try {localStorage.setItem('dartClubVoice',String(clubVoice));} catch (_) {}
  if(clubVoice) clubSpeak('Annonces vocales activées');
}
function clubTrainingPage() {
  const groups=[
    {title:'Précision',detail:'Enchaîne les secteurs dans l’ordre.',modes:['Horloge','Tour du monde','Segments']},
    {title:'Doubles et sorties',detail:'Travaille les doubles et les fins de partie.',modes:['Bob’s 27','121 Checkout']},
    {title:'Scoring',detail:'Améliore ton total et ta régularité.',modes:['Count Up','Shanghai','Bermuda']},
    {title:'Défis',detail:'Mets tes réflexes à l’épreuve.',modes:['Gotcha','Killer']}
  ];
  return title('PROGRESSER','Mode entraînement','Choisis un exercice et joue à ton rythme.')+
    '<p class="muted training-intro">Les exercices se jouent en local. Tes résultats restent sur cet appareil.</p>'+
    groups.map(group=>'<section class="training-group"><div class="training-group-head"><h2>'+group.title+'</h2><p class="muted">'+group.detail+'</p></div><div class="training-mode-grid">'+
      group.modes.map(mode=>'<button class="mode training-mode" data-action="practice" data-mode="'+esc(mode)+'"><span class="badge">◎</span><h3>'+esc(mode)+'</h3><p>'+esc(clubModes[mode])+'</p><span class="training-launch">Lancer l’exercice →</span></button>').join('')+
      '</div></section>').join('');
}
function clubLibrary() {
  return title('DART SCORE CLUB','Jeux et entraînements','Choisis une activité locale ou un adversaire virtuel.')+
    '<section class="panel feature"><div><h3>Annonces vocales</h3><p class="muted">Voix française du navigateur.</p></div>'+
    '<button class="secondary" data-action="voice" aria-pressed="'+clubVoice+'">'+(clubVoice?'Activées':'Désactivées')+'</button></section>'+
    '<section class="panel feature"><div><h3>Adversaire virtuel</h3><p class="muted">X01 ou Cricket, cinq niveaux.</p></div>'+
    '<button class="primary" data-action="bot">Configurer</button></section>'+
    '<div class="section-head"><h2>Modes disponibles</h2></div><section class="club-grid">'+
    Object.entries(clubModes).map(([m,d])=>'<button class="mode" data-action="practice" data-mode="'+esc(m)+'">'+
      '<span class="badge">◎</span><h3>'+esc(m)+'</h3><p>'+esc(d)+'</p></button>').join('')+'</section>';
}
function clubBotTurn(g) { return !!g && !!g.bot && g.player===1 && g.winner==null && !state.online; }
function clubCheckout(score,darts) {
  if(score<2 || score>170 || darts<1) return null;
  const hits=[];
  for(let n=20;n>=1;n--) hits.push([n,3]);
  hits.push([25,2]);
  for(let n=20;n>=1;n--) hits.push([n,2]);
  hits.push([25,1]);
  for(let n=20;n>=1;n--) hits.push([n,1]);
  const memo=new Map();
  function find(left,k) {
    const key=left+','+k;
    if(memo.has(key)) return memo.get(key);
    for(const [n,m] of hits) {
      const rest=left-n*m;
      if(k===1) {if(rest===0 && m===2) return [[n,m]]; continue;}
      if(rest<2 || rest>60*(k-1)) continue;
      const tail=find(rest,k-1);
      if(tail) {const route=[[n,m],...tail]; memo.set(key,route); return route;}
    }
    memo.set(key,null); return null;
  }
  for(let k=1;k<=darts;k++) {const result=find(score,k); if(result) return result;}
  return null;
}
function clubScheduleBot() {
  const g=state.game;
  if(!clubBotTurn(g) || g.botPending) return;
  g.botPending=true;
  setTimeout(()=>{
    g.botPending=false;
    if(state.game!==g || state.page!=='game' || !clubBotTurn(g)) return;
    let aim=[20,3];
    if(g.mode==='Autour du monde') {
      aim=[g.progress[1]>=20?25:g.progress[1]+1,1];
    } else if(g.mode==='Shanghai') {
      const target=g.round, marks=g.shanghaiMarks[1], missing=marks.findIndex(v=>!v);
      aim=[target,missing<0?1:missing+1];
    } else if(g.mode==='Killer') {
      if(!g.killerActive[1]) aim=[g.killerTargets[1],2];
      else {
        const victim=g.lives.map((v,i)=>i!==1&&v>0?i:-1).filter(i=>i>=0).sort((x,y)=>g.lives[x]-g.lives[y])[0];
        if(victim!=null) aim=[g.killerTargets[victim],2];
      }
    } else if(g.mode==='Cricket') {
      const i=g.marks[1].findIndex(x=>x<3);
      if(i>=0) aim=[cricket[i],cricket[i]===25?2:3];
    } else {
      const route=clubCheckout(g.scores[1],3-g.turn.length);
      if(route) aim=route[0];
      const left=g.scores[1];
      if(g.doubleOut===false && left<=60)
        aim=left<=20?[left,1]:left===25?[25,1]:left===50?[25,2]:left<=40 && left%2===0?[left/2,2]:left%3===0?[left/3,3]:[20,1];
    }
    if(Math.random()>[.20,.33,.47,.62,.78][g.bot-1]) {
      const i=sectors.indexOf(aim[0]);
      aim=[i<0?20:sectors[(i+(Math.random()<.5?1:19))%20],1];
    }
    localHit(aim[0],aim[1]);
  },700);
}
function clubHint(g) {
  if(state.online || g.winner!=null || g.doubleOut===false) return '';
  if(g.practice) return '<div class="turn">'+esc(clubInstruction(g))+'</div>';
  if(g.mode==='Cricket' || g.mode==='Autour du monde' || g.mode==='Killer' || g.mode==='Shanghai' || g.scores[g.player]>170) return '';
  const route=clubCheckout(g.scores[g.player],3-g.turn.length);
  return '<p class="checkout">Sortie suggérée · '+(route?route.map(h=>hitLabel(...h)).join(' → '):'Impossible sur les fléchettes restantes')+'</p>';
}
function clubStartPractice(mode) {
  if(!Object.prototype.hasOwnProperty.call(clubModes,mode)) return;
  const count=['Gotcha','Killer'].includes(mode)?2:1;
  const fill=v=>Array(count).fill(v);
  state.game={mode,practice:true,names:count===1?['Toi']:['Joueur 1','Joueur 2'],
    scores:fill(mode==='Bob’s 27'?27:0),progress:fill(0),rounds:fill(0),remaining:fill(mode==='121 Checkout'?121:301),
    levels:fill(121),lives:fill(3),start:fill(mode==='121 Checkout'?121:0),
    hits:Array.from({length:count},()=>[]),player:0,winner:null,turn:[],last:[],turnHits:[]};
  state.online=false; state.undo=[]; state.message=''; state.page='game'; state.multiplier=1; render();
}
function clubTarget(g) {
  const p=g.player,r=g.rounds[p];
  switch(g.mode) {
    case 'Horloge': case 'Tour du monde': return g.progress[p]>=20?25:g.progress[p]+1;
    case 'Segments': return [20,19,18,17,16,15,14,13,12,25][Math.min(9,r)];
    case 'Bob’s 27': return Math.min(20,r+1);
    case 'Shanghai': return Math.min(7,r+1);
    case 'Bermuda': return [12,13,14,-1,15,16,17,-2,18,19,20,25][Math.min(11,r)];
    case 'Killer': return p===0?20:19;
    default: return 0;
  }
}
function clubInstruction(g) {
  const p=g.player,t=clubTarget(g);
  if(g.mode==='Count Up') return 'Tour '+(g.rounds[p]+1)+' / 8';
  if(g.mode==='121 Checkout') return 'Reste '+g.remaining[p]+' · cible '+g.levels[p];
  if(g.mode==='Gotcha') return 'Reste '+(301-g.scores[p]);
  if(g.mode==='Killer') return 'Doubles '+(p===0?'20':'19')+' · vies '+g.lives.join(' / ');
  return 'Cible '+(t===25?'Bull':t===-1?'Doubles':t===-2?'Triples':t);
}
function clubPracticeHit(n,m) {
  const g=state.game,p=g.player,t=clubTarget(g),pts=n*m;
  state.undo.push(clone(g));
  if(!g.turn.length) g.start[p]=g.mode==='121 Checkout'?g.remaining[p]:g.scores[p];
  g.hits[p].push([n,m]); g.turn.push(hitLabel(n,m)); g.turnHits.push([n,m]);
  const end=()=>{
    g.rounds[p]++; g.last=g.turn; g.turn=[]; g.turnHits=[];
    g.player=(p+1)%g.names.length;
    const limit={'Count Up':8,'Segments':10,'Bob’s 27':20,'Shanghai':7,'Bermuda':12}[g.mode];
    if(limit && g.rounds.every(r=>r>=limit)) {
      const max=Math.max(...g.scores), leaders=g.scores.map((s,i)=>s===max?i:-1).filter(i=>i>=0);
      g.winner=leaders.length===1?leaders[0]:-1;
    }
  };
  const matches=(a,b)=>t===-1?a>=1 && a<=20 && b===2:t===-2?a>=1 && a<=20 && b===3:a===t;
  const all=g.turnHits;
  switch(g.mode) {
    case 'Count Up': g.scores[p]+=pts; break;
    case 'Horloge': case 'Tour du monde':
      if(n===t && (g.mode!=='Horloge' || t===25 || m===1)) {
        g.progress[p]++; g.scores[p]++;
        if(g.progress[p]>=(g.mode==='Horloge'?21:20)) g.winner=p;
      } break;
    case 'Segments': if(n===t) g.scores[p]+=m; break;
    case 'Bob’s 27': if(n===t && m===2) g.scores[p]+=2*t; break;
    case 'Shanghai': if(n===t) g.scores[p]+=pts; break;
    case 'Bermuda': if(matches(n,m)) g.scores[p]+=pts; break;
    case 'Gotcha':
      if(g.scores[p]+pts>301) {g.scores[p]=g.start[p]; end();}
      else {g.scores[p]+=pts; if(g.scores[p]===301) g.winner=p;
        else if(g.scores[p]===g.scores[1-p]) g.scores[1-p]=0;}
      break;
    case '121 Checkout': {
      const r=g.remaining[p]-pts;
      if(r===0 && m===2) {
        g.scores[p]++;
        if(g.levels[p]>=170) g.winner=p;
        else {g.levels[p]++; g.remaining[p]=g.levels[p]; g.progress[p]=0; end();}
      } else if(r<2) {
        g.remaining[p]=g.start[p]; g.progress[p]++;
        if(g.progress[p]>=3) {g.progress[p]=0; g.remaining[p]=g.levels[p];}
        end();
      } else g.remaining[p]=r;
      break;
    }
    case 'Killer':
      if(m===2 && n===t) g.scores[p]++;
      if(m===2 && n===(p===0?19:20) && --g.lives[1-p]<=0) g.winner=p;
      break;
  }
  if(g.winner==null && g.turn.length===3) {
    if(g.mode==='Bob’s 27') {
      if(!all.some(([a,b])=>a===t && b===2)) g.scores[p]-=2*t;
      if(g.scores[p]<=0) g.winner=p;
    }
    if(g.mode==='Bermuda' && !all.some(([a,b])=>matches(a,b))) g.scores[p]=Math.floor(g.scores[p]/2);
    if(g.mode==='Shanghai' && [1,2,3].every(k=>all.some(([a,b])=>a===t && b===k))) g.winner=p;
    if(g.mode==='121 Checkout') {
      g.progress[p]++;
      if(g.progress[p]>=3) {g.progress[p]=0; g.remaining[p]=g.levels[p];}
    }
    if(g.winner==null) end();
  }
  if(g.winner!=null) {clubRecord(g); if(g.names.length>1 && g.winner>=0) saveHistory(g); clubSpeak('Partie terminée');}
  else if(!g.turn.length) clubSpeak('Tour terminé');
  state.multiplier=1; state.message=''; render();
}
function clubRecord(g) {
  if(!g.recordId) g.recordId=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  try {
    const rows=JSON.parse(localStorage.getItem('dartClubPerformance')||'[]');
    const entry={id:g.recordId,date:new Date().toISOString(),mode:g.mode,names:g.names,
      winner:g.winner,hits:g.hits,scores:g.scores};
    localStorage.setItem('dartClubPerformance',JSON.stringify([entry,...rows.filter(r=>r.id!==g.recordId)].slice(0,200)));
  } catch (_) {}
}
function clubForget(id) {
  if(!id) return;
  try {
    const rows=JSON.parse(localStorage.getItem('dartClubPerformance')||'[]');
    localStorage.setItem('dartClubPerformance',JSON.stringify(rows.filter(r=>r.id!==id)));
    localStorage.setItem('dartScoreHistory',JSON.stringify(historyList().filter(r=>r.id!==id)));
  } catch (_) {}
}
let clubCloudLeaderboard=null;
let clubCloudMatches=[];
let clubCloudProfiles={};
let clubLeaderboardMonth='';
let clubProgressPlayer='';
let clubCloudLeaderboardStatus='idle';
async function clubLoadCloudLeaderboard() {
  if(clubCloudLeaderboardStatus==='loading') return;
  clubCloudLeaderboardStatus='loading';
  clubCloudLeaderboard=null;
  render();
  try {
    const auth=window.DartScoreAuth;
    const client=auth?.getClient?.();
    if(!client) {clubCloudLeaderboardStatus='login'; render(); return;}
    const {data:userData,error:userError}=await client.auth.getUser();
    if(userError || !userData?.user) {clubCloudLeaderboardStatus='login'; render(); return;}
    const {data,error}=await client.from('match_history')
      .select('id, completed_at, extra, match_players(seat, player_name, is_winner, three_dart_average, darts_thrown)')
      .eq('created_by',userData.user.id).eq('status','completed')
      .order('completed_at',{ascending:false}).limit(500);
    if(error) throw error;
    clubCloudMatches=data||[];
    clubCloudProfiles={};
    try {
      const {data:profileRows,error:profileError}=await client.from('player_profiles')
        .select('user_id, display_name, nickname, bio, photo_data');
      if(!profileError) for(const profile of profileRows||[]) {
        const key=String(profile.display_name||'').trim().toLocaleLowerCase('fr');
        if(key) clubCloudProfiles[key]=profile;
      }
    } catch(_) {}
    const players=new Map();
    for(const match of clubCloudMatches) {
      for(const player of match.match_players||[]) {
        const name=String(player.player_name||'').trim();
        if(!name) continue;
        const item=players.get(name)||{name,games:0,wins:0,darts:0,points:0};
        item.games++;
        if(player.is_winner) item.wins++;
        const darts=Number(player.darts_thrown||0), average=Number(player.three_dart_average||0);
        if(darts>0 && Number.isFinite(average)) {item.darts+=darts; item.points+=average*darts/3;}
        players.set(name,item);
      }
    }
    clubCloudLeaderboard=[...players.values()].map(p=>({...p,rate:p.games?100*p.wins/p.games:0,
      average:p.darts?3*p.points/p.darts:0})).sort((a,b)=>
      b.wins-a.wins || b.rate-a.rate || b.average-a.average || a.name.localeCompare(b.name,'fr'));
    clubCloudLeaderboardStatus='ready';
  } catch(error) {
    clubCloudLeaderboardStatus='error';
    clubCloudLeaderboardError=String(error?.message||'Erreur de chargement');
  }
  render();
}
// Rafraîchit les statistiques après l'enregistrement cloud d'une partie.
window.DartScoreRefreshCloudStats = function() {
  if (clubCloudLeaderboardStatus === 'loading') return;
  clubCloudLeaderboardStatus = 'idle';
  clubCloudLeaderboardError = '';
  return clubLoadCloudLeaderboard();
};

let clubCloudLeaderboardError='';
let clubLeaderboardSort='wins';
let clubLeaderboardPeriod='month';

function clubProgressChart() {
  const names=[...new Set(clubCloudMatches.flatMap(m=>(m.match_players||[]).map(p=>String(p.player_name||'').trim()).filter(Boolean)))].sort((a,b)=>a.localeCompare(b,'fr'));
  if(!clubProgressPlayer || !names.includes(clubProgressPlayer)) clubProgressPlayer=names[0]||'';
  const byMonth=new Map();
  for(const match of clubCloudMatches) {
    const month=String(match.completed_at||'').slice(0,7);
    if(!/^\d{4}-\d{2}$/.test(month)) continue;
    for(const p of match.match_players||[]) {
      if(String(p.player_name||'').trim()!==clubProgressPlayer) continue;
      const darts=Number(p.darts_thrown||0), avg=Number(p.three_dart_average||0);
      if(darts<=0 || !Number.isFinite(avg)) continue;
      const v=byMonth.get(month)||{darts:0,points:0,games:0};
      v.darts+=darts; v.points+=avg*darts/3; v.games++; byMonth.set(month,v);
    }
  }
  const data=[...byMonth.entries()].sort((a,b)=>a[0].localeCompare(b[0])).map(([month,v])=>({month,avg:3*v.points/v.darts}));
  if(!data.length) return '<section class="panel"><h2>Progression de la moyenne</h2><p class="muted">Pas encore de résultats enregistrés pour ce joueur.</p></section>';
  const w=600,h=210,l=42,r=18,t=22,b=42, values=data.map(x=>x.avg);
  const low=Math.max(0,Math.floor(Math.min(...values)/5)*5), high=Math.max(low+5,Math.ceil(Math.max(...values)/5)*5);
  const x=i=>data.length===1?(l+w-r)/2:l+i*(w-l-r)/Math.max(1,data.length-1);
  const y=v=>t+(high-v)*(h-t-b)/(high-low);
  const points=data.map((v,i)=>x(i).toFixed(1)+','+y(v.avg).toFixed(1)).join(' ');
  const svg='<svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="Progression de la moyenne sur trois fléchettes"><line x1="'+l+'" y1="'+(h-b)+'" x2="'+(w-r)+'" y2="'+(h-b)+'" stroke="currentColor" opacity=".25"/><polyline points="'+points+'" fill="none" stroke="#55dec6" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'+data.map((v,i)=>'<circle cx="'+x(i)+'" cy="'+y(v.avg)+'" r="5" fill="#55dec6"/><text x="'+x(i)+'" y="'+(y(v.avg)-10)+'" text-anchor="middle" fill="currentColor" font-size="12">'+v.avg.toFixed(1)+'</text><text x="'+x(i)+'" y="'+(h-12)+'" text-anchor="middle" fill="currentColor" font-size="12">'+v.month.slice(5,7)+'/'+v.month.slice(2,4)+'</text>').join('')+'</svg>';
  return '<section class="panel"><h2>Progression de la moyenne</h2><label>Joueur<select id="club-progress-player">'+names.map(n=>'<option value="'+esc(n)+'" '+(n===clubProgressPlayer?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select></label><div style="width:100%;overflow:hidden">'+svg+'</div></section>';
}
function clubPlayersCompareChart(matches) {
  const totals=new Map();
  for(const match of matches||[]) for(const p of match.match_players||[]) {
    const name=String(p.player_name||'').trim(), darts=Number(p.darts_thrown||0), avg=Number(p.three_dart_average||0);
    if(!name||darts<=0||!Number.isFinite(avg)) continue;
    const v=totals.get(name)||{name,darts:0,points:0,games:0};
    v.darts+=darts; v.points+=avg*darts/3; v.games++; totals.set(name,v);
  }
  const ranked=[...totals.values()].map(p=>({...p,average:3*p.points/p.darts}))
    .sort((a,b)=>b.average-a.average).slice(0,8);
  if(!ranked.length) return '<section class="panel"><h2>Comparaison des joueurs</h2><p class="muted">Pas encore assez de moyennes enregistrées pour comparer les joueurs.</p></section>';
  const max=Math.max(1,...ranked.map(p=>p.average)), labelWidth=130, barWidth=390, rowHeight=38, height=ranked.length*rowHeight+12;
  const bars=ranked.map((p,i)=>{
    const y=8+i*rowHeight, width=Math.max(2,p.average/max*barWidth);
    return '<text x="'+(labelWidth-10)+'" y="'+(y+19)+'" text-anchor="end" fill="currentColor" font-size="12">'+esc(p.name.slice(0,18))+'</text>'+
      '<rect x="'+labelWidth+'" y="'+(y+5)+'" width="'+width.toFixed(1)+'" height="18" rx="5" fill="#55dec6" opacity=".85"/>'+
      '<text x="'+(labelWidth+width+7)+'" y="'+(y+19)+'" fill="currentColor" font-size="12">'+p.average.toFixed(2)+'</text>';
  }).join('');
  return '<section class="panel"><h2>Comparaison des joueurs</h2><p class="muted">Moyenne sur 3 fléchettes · meilleurs 8 joueurs de la période</p><div style="width:100%;overflow-x:auto"><svg viewBox="0 0 '+(labelWidth+barWidth+65)+' '+height+'" role="img" aria-label="Comparaison des moyennes des joueurs" style="min-width:320px;width:100%">'+bars+'</svg></div></section>';
}
function clubClubSpace() {
  if(clubCloudLeaderboardStatus==='idle') {
    setTimeout(clubLoadCloudLeaderboard,0);
    return title('ESPACE CLUB','Vue d’ensemble','Activité issue des parties sauvegardées dans ton compte.')+
      '<section class="panel"><p class="muted">Chargement des données…</p></section>';
  }
  if(clubCloudLeaderboardStatus==='loading')
    return title('ESPACE CLUB','Vue d’ensemble','Chargement des résultats…')+
      '<section class="panel"><p class="muted">Chargement des données…</p></section>';
  if(clubCloudLeaderboardStatus==='login')
    return title('ESPACE CLUB','Vue d’ensemble','Connecte-toi pour consulter les résultats de ton compte.')+
      '<section class="panel"><p class="muted">Ouvre « Connexion » en haut de l’écran, puis reviens ici.</p></section>';
  if(clubCloudLeaderboardStatus==='error')
    return title('ESPACE CLUB','Vue d’ensemble','Les données ne sont pas disponibles pour le moment.')+
      '<section class="panel"><p class="muted">'+esc(clubCloudLeaderboardError)+'</p><button class="secondary" data-action="clubspace-refresh">Réessayer</button></section>';
  const players=clubCloudLeaderboard||[];
  const playerCount=players.length;
  const wins=players.reduce((sum,p)=>sum+Number(p.wins||0),0);
  const top=players.slice(0,5);
  return title('ESPACE CLUB','Vue d’ensemble','Bilan des parties enregistrées dans ton compte.')+
    '<section class="panel"><div class="stat-grid">'+
    [['Parties',clubCloudMatches.length],['Joueurs',playerCount],['Victoires',wins]].map(([label,value])=>
      '<div class="stat"><strong>'+value+'</strong><span>'+label+'</span></div>').join('')+
    '</div></section>'+
    '<div class="section-head"><h2>Joueurs les plus actifs</h2></div>'+
    '<section class="panel">'+(top.length?top.map((p,i)=>
      '<div class="history-item"><div><b>'+(i+1)+'. '+esc(p.name)+'</b><p class="muted">'+p.games+' partie(s) · '+p.rate.toFixed(0)+' % de victoires</p></div>'+
      '<b>'+p.wins+' victoire(s)</b></div>').join(''):'<p class="muted">Aucun joueur enregistré pour le moment.</p>')+
    '</section>'+
    '<p class="space-bottom"><button class="secondary" data-nav="clubplayers">Voir tous les joueurs</button> <button class="secondary" data-nav="leaderboard">Voir le classement complet</button> <button class="secondary" data-action="clubspace-refresh">Actualiser</button></p>'+
    '<p class="muted" style="font-size:12px">Cette première version est en consultation uniquement : elle affiche les parties sauvegardées par ton compte. La gestion des membres et des tournois nécessitera ensuite des droits administrateur de club.</p>';
}

let clubSelectedPlayer='';
function clubPlayerProfiles(){try{return JSON.parse(localStorage.getItem('dartClubPlayerProfiles')||'{}')||{};}catch(_){return {};}}
function clubPlayerDetail(){
 const name=clubSelectedPlayer;
 if(!name)return '<button class="secondary" data-nav="clubplayers">Retour aux joueurs</button>';
 const rows=[];let games=0,wins=0,darts=0,points=0;
 for(const match of clubCloudMatches){
  const p=(match.match_players||[]).find(x=>String(x.player_name||'').trim()===name);
  if(!p)continue;
  games++;
  if(p.is_winner)wins++;
  const thrown=Number(p.darts_thrown||0),avg=Number(p.three_dart_average||0);
  if(thrown>0&&Number.isFinite(avg)){darts+=thrown;points+=avg*thrown/3;}
  rows.push({date:match.completed_at,average:avg,darts:thrown,winner:!!p.is_winner});
 }
 const average=darts?3*points/darts:0;
 const chartRows=rows.filter(m=>m.darts>0&&Number.isFinite(m.average)).reverse();
 let chart='';
 if(chartRows.length){
  const w=600,h=220,l=42,r=18,t=22,b=44,values=chartRows.map(m=>m.average);
  const low=Math.max(0,Math.floor(Math.min(...values)/5)*5),high=Math.max(low+5,Math.ceil(Math.max(...values)/5)*5);
  const x=i=>chartRows.length===1?(l+w-r)/2:l+i*(w-l-r)/Math.max(1,chartRows.length-1);
  const y=v=>t+(high-v)*(h-t-b)/(high-low);
  const pointsLine=chartRows.map((m,i)=>x(i).toFixed(1)+','+y(m.average).toFixed(1)).join(' ');
  const marks=chartRows.map((m,i)=>'<circle cx="'+x(i)+'" cy="'+y(m.average)+'" r="4" fill="#55dec6"/><text x="'+x(i)+'" y="'+(y(m.average)-9)+'" text-anchor="middle" fill="currentColor" font-size="11">'+m.average.toFixed(1)+'</text><text x="'+x(i)+'" y="'+(h-12)+'" text-anchor="middle" fill="currentColor" font-size="10">'+(i===0||i===chartRows.length-1||i%Math.max(1,Math.ceil(chartRows.length/6))===0?new Date(m.date).toLocaleDateString('fr-FR',{day:'2-digit',month:'2-digit'}):'')+'</text>').join('');
  chart='<section class="panel"><h2>Évolution match après match</h2><p class="muted">Moyenne sur 3 fléchettes · du plus ancien au plus récent</p><div style="width:100%;overflow-x:auto"><svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="Évolution de la moyenne à chaque match" style="min-width:320px;width:100%"><line x1="'+l+'" y1="'+(h-b)+'" x2="'+(w-r)+'" y2="'+(h-b)+'" stroke="currentColor" opacity=".25"/><polyline points="'+pointsLine+'" fill="none" stroke="#55dec6" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'+marks+'</svg></div></section>';
 }
 const history=rows.map(m=>'<div class="history-item"><div><b>'+new Date(m.date).toLocaleDateString('fr-FR')+'</b><p class="muted">'+m.darts+' fléchette(s)</p></div><div style="text-align:right"><b>'+m.average.toFixed(2)+'</b><p class="muted">'+(m.winner?'Victoire':'Partie jouée')+'</p></div></div>').join('');
 const profile=clubCloudProfiles[name.trim().toLocaleLowerCase('fr')]||{};
 const photo=profile.photo_data?'<img src="'+esc(profile.photo_data)+'" alt="Photo de '+esc(name)+'" style="width:88px;height:88px;border-radius:50%;object-fit:cover">':'<div class="football-badge" style="width:88px;height:88px;display:grid;place-items:center;font-size:26px">DS</div>';
 return title('ESPACE CLUB','Fiche joueur',esc(name))+'<section class="panel"><div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap">'+photo+'<div><h2 style="margin:0">'+esc(profile.nickname||profile.display_name||name)+'</h2>'+(profile.bio?'<p class="muted">'+esc(profile.bio)+'</p>':'<p class="muted">Ce joueur n’a pas encore complété son profil.</p>')+'</div></div></section>'+
 '<section class="panel"><div class="stat-grid">'+[['Parties',games],['Victoires',wins],['Taux de victoire',games?(100*wins/games).toFixed(0)+' %':'—'],['Moyenne sur 3',darts?average.toFixed(2):'—'],['Fléchettes',darts]].map(([label,value])=>'<div class="stat"><strong>'+value+'</strong><span>'+label+'</span></div>').join('')+'</div></section>'+
 chart+'<div class="section-head"><h2>Historique complet des parties ('+rows.length+')</h2></div><section class="panel">'+(history||'<p class="muted">Aucune partie détaillée.</p>')+'</section><p class="muted">Pour modifier ton profil, ouvre « Mon compte » en haut de l’écran.</p><button class="secondary" data-nav="clubplayers">Retour à la liste</button>';
}
function clubPlayersPage() {
  if(clubCloudLeaderboardStatus==='idle') {
    setTimeout(clubLoadCloudLeaderboard,0);
    return title('ESPACE CLUB','Joueurs','Chargement des profils…')+
      '<section class="panel"><p class="muted">Chargement des données…</p></section>';
  }
  if(clubCloudLeaderboardStatus==='loading')
    return title('ESPACE CLUB','Joueurs','Chargement des profils…')+
      '<section class="panel"><p class="muted">Chargement des données…</p></section>';
  if(clubCloudLeaderboardStatus==='login')
    return title('ESPACE CLUB','Joueurs','Connecte-toi pour consulter les profils.')+
      '<section class="panel"><p class="muted">Ouvre « Connexion » en haut de l’écran, puis reviens ici.</p></section>';
  if(clubCloudLeaderboardStatus==='error')
    return title('ESPACE CLUB','Joueurs','Impossible de récupérer les profils.')+
      '<section class="panel"><p class="muted">'+esc(clubCloudLeaderboardError)+'</p><button class="secondary" data-action="clubspace-refresh">Réessayer</button></section>';
  const byName=new Map();
  for(const p of clubCloudLeaderboard||[]) byName.set(p.name.trim().toLocaleLowerCase('fr'),{...p});
  for(const profile of Object.values(clubCloudProfiles||{})) {
    const key=String(profile.display_name||'').trim().toLocaleLowerCase('fr');
    if(!key) continue;
    const existing=byName.get(key)||{name:profile.display_name,games:0,darts:0,wins:0,average:0};
    existing.profile=profile;
    byName.set(key,existing);
  }
  const players=[...byName.values()].sort((a,b)=>a.name.localeCompare(b.name,'fr'));
  return title('ESPACE CLUB','Joueurs','Tous les profils joueurs créés, ainsi que les joueurs de tes parties.')+
    '<section class="panel"><div class="stat"><strong>'+players.length+'</strong><span>Profils et joueurs trouvés</span></div></section>'+
    '<section class="panel">'+(players.length?players.map(p=>{
      const profile=p.profile||clubCloudProfiles[p.name.trim().toLocaleLowerCase('fr')]||{};
      const photo=profile.photo_data
        ? '<img src="'+esc(profile.photo_data)+'" alt="" style="width:48px;height:48px;border-radius:50%;object-fit:cover">'
        : '<div class="football-badge" style="width:48px;height:48px;border-radius:50%;display:grid;place-items:center">DS</div>';
      return '<div class="history-item" style="display:flex;align-items:center;gap:12px">'+photo+
        '<div style="flex:1;min-width:0"><b>'+esc(profile.nickname||profile.display_name||p.name)+'</b>'+
        '<p class="muted">'+esc(p.name)+(p.games?' · '+p.games+' partie(s)':' · Profil joueur')+'</p></div>'+
        '<button class="secondary small" data-action="player-detail" data-player="'+esc(p.name)+'">Voir la fiche</button></div>';
    }).join(''):
      '<p class="muted">Aucun profil joueur pour le moment. Chaque joueur doit créer son compte et enregistrer son profil.</p>')+'</section>'+
    '<p class="muted" style="font-size:12px">Les profils sont partagés entre les comptes. Les statistiques apparaissent lorsqu’un joueur participe à des parties enregistrées accessibles à ton compte.</p>'+
    '<button class="secondary" data-nav="clubspace">Retour à l’espace club</button> <button class="secondary" data-action="clubspace-refresh">Actualiser</button>';
}
function clubLeaderboard() {
  if(clubCloudLeaderboardStatus==='idle') {
    setTimeout(clubLoadCloudLeaderboard,0);
    return title('DART SCORE CLUB','Classement général','Classement de tes parties sauvegardées en ligne.')+
      '<section class="panel"><p class="muted">Chargement du classement…</p></section>';
  }
  if(clubCloudLeaderboardStatus==='loading')
    return title('DART SCORE CLUB','Classement général','Chargement des résultats sauvegardés en ligne…')+
      '<section class="panel"><p class="muted">Chargement du classement…</p></section>';
  if(clubCloudLeaderboardStatus==='login')
    return title('DART SCORE CLUB','Classement général','Connecte-toi pour afficher les résultats sauvegardés dans ton compte.')+
      '<section class="panel"><p class="muted">Ouvre « Connexion » en haut de l’écran, puis reviens ici.</p></section>'+
      '<button class="secondary" data-nav="history">Retour à l’historique</button>';
  if(clubCloudLeaderboardStatus==='error')
    return title('DART SCORE CLUB','Classement général','Impossible de récupérer les résultats en ligne.')+
      '<section class="panel"><p class="muted">'+esc(clubCloudLeaderboardError)+'</p>'+
      '<button class="secondary" data-action="leaderboard-refresh">Réessayer</button></section>';
  const periods=[{value:'month',label:'Ce mois'},{value:'3months',label:'3 derniers mois'},{value:'12months',label:'12 derniers mois'},{value:'all',label:'Depuis le début'}];
  if(!clubLeaderboardPeriod) clubLeaderboardPeriod='month';
  const datedMatches=clubCloudMatches.filter(m=>Number.isFinite(new Date(m.completed_at||0).getTime()));
  const latestDate=datedMatches.length?Math.max(...datedMatches.map(m=>new Date(m.completed_at).getTime())):Date.now();
  const periodStart=clubLeaderboardPeriod==='all'?0:clubLeaderboardPeriod==='month'?
    new Date(new Date(latestDate).getFullYear(),new Date(latestDate).getMonth(),1).getTime():
    latestDate-(clubLeaderboardPeriod==='3months'?90:365)*86400000;
  const filtered=datedMatches.filter(m=>new Date(m.completed_at).getTime()>=periodStart);
  const monthly=new Map();
  for(const match of filtered) for(const player of match.match_players||[]) {
    const name=String(player.player_name||'').trim();
    if(!name) continue;
    const item=monthly.get(name)||{name,games:0,wins:0,darts:0,points:0};
    item.games++; if(player.is_winner) item.wins++;
    const darts=Number(player.darts_thrown||0), average=Number(player.three_dart_average||0);
    if(darts>0 && Number.isFinite(average)) {item.darts+=darts; item.points+=average*darts/3;}
    monthly.set(name,item);
  }
  const ranked=[...monthly.values()].map(p=>{
    const averages=filtered.flatMap(match=>(match.match_players||[])
      .filter(row=>String(row.player_name||'').trim()===p.name && Number(row.darts_thrown||0)>0)
      .map(row=>Number(row.three_dart_average||0)).filter(v=>Number.isFinite(v)));
    const mean=averages.length?averages.reduce((sum,v)=>sum+v,0)/averages.length:0;
    const deviation=averages.length>=2?Math.sqrt(averages.reduce((sum,v)=>sum+(v-mean)**2,0)/averages.length):null;
    return {...p,rate:p.games?100*p.wins/p.games:0,average:p.darts?3*p.points/p.darts:0,
      consistency:deviation};
  }).sort((a,b)=>clubLeaderboardSort==='average' ?
    b.average-a.average || b.wins-a.wins || a.name.localeCompare(b.name,'fr') :
    clubLeaderboardSort==='consistency' ?
    (a.consistency??Infinity)-(b.consistency??Infinity) || b.wins-a.wins || a.name.localeCompare(b.name,'fr') :
    b.wins-a.wins || b.rate-a.rate || b.average-a.average || a.name.localeCompare(b.name,'fr'));
  const bestWins=[...(clubCloudLeaderboard||[])].sort((a,b)=>b.wins-a.wins || b.rate-a.rate || a.name.localeCompare(b.name,'fr'))[0];
  const bestAverage=[...(clubCloudLeaderboard||[])].filter(p=>p.darts>0).sort((a,b)=>b.average-a.average || b.wins-a.wins || a.name.localeCompare(b.name,'fr'))[0];
  const monthlyChampion=[...monthly.values()].map(p=>({...p,average:p.darts?3*p.points/p.darts:0})).sort((a,b)=>b.wins-a.wins || b.average-a.average || a.name.localeCompare(b.name,'fr'))[0];
  const trophy=(emoji,label,player,detail)=>'<div class="stat"><strong>'+emoji+'</strong><span><b>'+label+'</b><br>'+(player?esc(player.name)+'<br>'+detail:'Pas encore attribué')+'</span></div>';
  const palmares='<section class="panel"><h2>🏆 Palmarès des joueurs</h2><div class="stat-grid">'+
    trophy('🏆','Plus de victoires',bestWins,bestWins?bestWins.wins+' victoire(s)':'')+
    trophy('🎯','Meilleure moyenne',bestAverage,bestAverage?bestAverage.average.toFixed(2)+' / 3 fléchettes':'')+
    trophy('🔥','Meilleure série',null,'')+
    trophy('⭐','Joueur du mois',monthlyChampion,monthlyChampion?monthlyChampion.wins+' victoire(s) · '+monthlyChampion.average.toFixed(2)+' de moyenne':'')+
    '</div><p class="muted" style="font-size:12px;margin-top:10px">La meilleure série sera disponible lorsque les scores de chaque volée seront enregistrés dans l’historique en ligne.</p></section>';
  const periodLabel=periods.find(p=>p.value===clubLeaderboardPeriod)?.label||'Ce mois';
  return title('DART SCORE CLUB','Classement des joueurs','Compare les victoires, les moyennes et la régularité sur une période choisie.')+
    '<section class="panel"><label>Période<select id="club-leaderboard-period">'+
    periods.map(p=>'<option value="'+p.value+'" '+(p.value===clubLeaderboardPeriod?'selected':'')+'>'+p.label+'</option>').join('')+
    '</select></label><p class="muted">'+esc(periodLabel)+'</p></section>'+
    clubPlayersCompareChart(filtered)+
    clubProgressChart()+
    palmares+
    '<div class="section-head"><button class="'+(clubLeaderboardSort==='wins'?'primary':'secondary')+'" data-action="leaderboard-wins">Victoires</button> <button class="'+(clubLeaderboardSort==='average'?'primary':'secondary')+'" data-action="leaderboard-average">Moyenne</button> <button class="'+(clubLeaderboardSort==='consistency'?'primary':'secondary')+'" data-action="leaderboard-consistency">Régularité</button></div>'+
    '<section class="panel">'+(ranked.length?'<div class="history-item"><b>Joueur</b><b>Victoires</b><b>Moy. / 3</b></div>'+
      ranked.map((p,i)=>'<div class="history-item"><div><b>'+(i+1)+'. '+esc(p.name)+'</b><p class="muted">'+p.games+' partie(s) · '+p.rate.toFixed(0)+' % de victoires</p></div>'+
        '<b>'+p.wins+'</b><b>'+p.average.toFixed(2)+'</b></div><p class="muted" style="font-size:12px;margin:-8px 0 10px 0">Régularité : '+(p.consistency===null?'Données insuffisantes':'± '+p.consistency.toFixed(2)+' (écart-type)')+'</p>').join(''):
      '<p class="muted">Aucune partie sauvegardée pour ce mois.</p>')+'</section>'+
    '<button class="secondary" data-action="leaderboard-refresh">Actualiser le classement</button> '+
    '<button class="secondary" data-nav="history">Retour à l’historique</button>';
}
let clubSelected='Tous';
function clubStats() {
  if(clubCloudLeaderboardStatus==='idle') {
    setTimeout(clubLoadCloudLeaderboard,0);
    return title('STATISTIQUES','Tableau de bord','Chargement des statistiques sauvegardées dans ton compte.')+
      '<section class="panel"><p class="muted">Chargement de tes statistiques…</p></section>';
  }
  if(clubCloudLeaderboardStatus==='loading')
    return title('STATISTIQUES','Tableau de bord','Chargement…')+
      '<section class="panel"><p class="muted">Chargement de tes statistiques…</p></section>';
  if(clubCloudLeaderboardStatus==='login')
    return title('STATISTIQUES','Tableau de bord','Connecte-toi pour retrouver tes statistiques sur tous tes appareils.')+
      '<section class="panel"><p class="muted">Ouvre « Mon compte », connecte-toi, puis reviens ici.</p></section>';
  if(clubCloudLeaderboardStatus==='error')
    return title('STATISTIQUES','Tableau de bord','Les statistiques ne sont pas disponibles pour le moment.')+
      '<section class="panel"><p class="muted">'+esc(clubCloudLeaderboardError||'Erreur de chargement')+'</p><button class="secondary" data-action="leaderboard-refresh">Réessayer</button></section>';

  const rows=clubCloudMatches||[];
  const names=[...new Set(rows.flatMap(match=>(match.match_players||[])
    .map(player=>String(player.player_name||'').trim()).filter(Boolean)))].sort((a,b)=>a.localeCompare(b,'fr'));
  if(clubSelected!=='Tous' && !names.includes(clubSelected)) clubSelected='Tous';
  let darts=0,points=0,wins=0,games=0,successfulDarts=0,individualDarts=0,bestSeries=0;
  const sectors=Array(26).fill(0);
  for(const match of rows) {
    const players=match.match_players||[];
    const selected=players.filter(player=>clubSelected==='Tous' ||
      String(player.player_name||'').trim()===clubSelected);
    if(!selected.length) continue;
    games++;
    for(const player of selected) {
      if(player.is_winner) wins++;
      const seat=Number(player.seat||0);
      const detail=match.extra?.player_throws?.[seat]||{};
      const manualDarts=Number(detail.manual_darts||0);
      const manualPoints=Number(detail.manual_points||0);
      darts+=manualDarts; points+=manualPoints;
      const throws=Array.isArray(detail.darts)?detail.darts:[];
      let volley=0;
      throws.forEach((hit,index)=>{
        const n=Number(hit?.[0]||0), multiplier=Number(hit?.[1]||1);
        darts++; individualDarts++; points+=n*multiplier;
        if(n>0) successfulDarts++;
        if(n>=0 && n<=25) sectors[n]++;
        volley+=n*multiplier;
        if((index+1)%3===0) {bestSeries=Math.max(bestSeries,volley);volley=0;}
      });
      if(volley) bestSeries=Math.max(bestSeries,volley);
    }
  }
  const max=Math.max(1,...sectors);
  const accuracy=individualDarts?(successfulDarts*100/individualDarts).toFixed(1)+' %':'—';
  return title('STATISTIQUES','Tableau de bord','Statistiques synchronisées depuis les parties sauvegardées dans ton compte.')+
    '<section class="panel"><label>Joueur<select id="club-player">'+['Tous',...names].map(n=>
      '<option '+(n===clubSelected?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select></label>'+
    '<div class="stat-grid">'+[['Parties',games],['Victoires',wins],['Fléchettes',darts],
      ['Moyenne sur 3',darts?(points*3/darts).toFixed(2):'—'],['Meilleure série',bestSeries],
      ['Précision (saisies individuelles)',accuracy]].map(([label,v])=>
      '<div class="stat"><strong>'+v+'</strong><span>'+label+'</span></div>').join('')+'</div>'+
    '<p class="muted" style="font-size:12px;margin-top:10px">Les statistiques proviennent de ton compte et sont disponibles sur tes appareils connectés. La précision ne compte que les fléchettes saisies individuellement.</p></section>'+
    '<div class="section-head"><h2>Impacts par secteur</h2></div><section class="panel"><div class="heat-grid">'+
    [...Array.from({length:20},(_,i)=>i+1),25].map(n=>'<div style="background:rgba(85,222,198,'+
      (.06+.65*sectors[n]/max)+')"><b>'+(n===25?'Bull':n)+'</b><span>'+sectors[n]+'</span></div>').join('')+
    '</div></section>'+
    '<button class="secondary" data-action="leaderboard-refresh">Actualiser les statistiques</button>';
}
document.addEventListener('change',event=>{
  if(event.target.id==='club-player') {clubSelected=event.target.value; render();}
  if(event.target.id==='club-leaderboard-period') {clubLeaderboardPeriod=event.target.value; render();}
  if(event.target.id==='club-progress-player') {clubProgressPlayer=event.target.value; render();}
});


// Shared club tournaments (Supabase).
let clubTournaments=[];
let clubTournamentMatches=[];
let clubTournamentUserId='';
let clubTournamentStatus='idle';
let clubTournamentError='';
let clubTournamentSelectedId='';
let clubTournamentTab='overview';
let clubTournamentCreateOpen=false;
async function clubLoadTournaments() {
  if(clubTournamentStatus==='loading') return;
  clubTournamentStatus='loading'; render();
  try {
    const client=window.DartScoreAuth?.getClient?.();
    if(!client) {clubTournamentStatus='login'; render(); return;}
    const {data:userData,error:userError}=await client.auth.getUser();
    if(userError || !userData?.user) {clubTournamentStatus='login'; render(); return;}
    clubTournamentUserId=userData.user.id;
    const [{data,error},{data:matches,error:matchError}]=await Promise.all([
      client.from('club_tournaments').select('id, name, tournament_date, format, players, status, winner, created_at').order('tournament_date',{ascending:true}).limit(100),
      client.from('club_tournament_matches').select('id, tournament_id, round_number, match_number, player1, player2, score1, score2, status, winner').order('round_number').order('match_number')
    ]);
    if(error) throw error;
    if(matchError) throw matchError;
    clubTournaments=data||[];
    clubTournamentMatches=matches||[];
    clubTournamentStatus='ready';
  } catch(error) {
    clubTournamentError=String(error?.message||'Erreur de chargement');
    clubTournamentStatus='error';
  }
  render();
}
function clubTournamentStandings(tournamentId,players) {
  const rows=new Map(players.map(name=>[name,{name,played:0,wins:0,draws:0,losses:0,for:0,against:0,points:0}]));
  for(const m of clubTournamentMatches.filter(x=>x.tournament_id===tournamentId && x.status==='completed')) {
    const p1=rows.get(m.player1),p2=rows.get(m.player2);
    if(!p1||!p2) continue;
    const s1=Number(m.score1)||0,s2=Number(m.score2)||0;
    p1.played++;p2.played++;p1.for+=s1;p1.against+=s2;p2.for+=s2;p2.against+=s1;
    if(s1>s2){p1.wins++;p1.points+=3;p2.losses++;}
    else if(s2>s1){p2.wins++;p2.points+=3;p1.losses++;}
    else {p1.draws++;p2.draws++;p1.points++;p2.points++;}
  }
  return [...rows.values()].sort((a,b)=>b.points-a.points||((b.for-b.against)-(a.for-a.against))||b.for-a.for||a.name.localeCompare(b.name,'fr'));
}
function clubTournamentPage() {
  if(clubTournamentStatus==='idle') {setTimeout(clubLoadTournaments,0); return title('DART SCORE CLUB','Tournois','Retrouve et organise les compétitions du club.')+'<section class="panel"><p class="muted">Chargement des tournois…</p></section>';}
  if(clubTournamentStatus==='loading') return title('DART SCORE CLUB','Tournois','Chargement…')+'<section class="panel"><p class="muted">Chargement des tournois…</p></section>';
  if(clubTournamentStatus==='login') return title('DART SCORE CLUB','Tournois','Connecte-toi pour créer et consulter les compétitions.')+'<section class="panel"><p class="muted">Ouvre « Mon compte » puis reviens ici.</p></section>';
  const selected=clubTournaments.find(t=>t.id===clubTournamentSelectedId);
  const createForm=clubTournamentCreateOpen?'<form class="panel form tournament-create-form" id="club-tournament-form"><div class="section-head"><h2>Nouveau tournoi</h2><button class="secondary small" type="button" data-action="tournament-create-toggle">Fermer</button></div><label>Nom du tournoi<input name="name" maxlength="60" required placeholder="Ex. Tournoi du club"></label><label>Date<input name="date" type="date" required></label><label>Format<select name="format"><option value="Élimination directe">Élimination directe</option><option value="Championnat">Championnat</option><option value="Amical">Amical</option></select></label><label>Joueurs inscrits<textarea name="players" rows="4" maxlength="2000" placeholder="Un joueur par ligne" required></textarea></label><button class="primary" type="submit">Créer le tournoi</button></form>':'';
  const list=clubTournaments.map(t=>{
    const players=Array.isArray(t.players)?t.players:[];
    const matches=clubTournamentMatches.filter(m=>m.tournament_id===t.id);
    const played=matches.filter(m=>m.status==='completed').length;
    const label=t.status==='completed'?'Terminé':t.status==='in_progress'?'En cours':'À venir';
    const date=t.tournament_date?new Date(t.tournament_date+'T12:00:00').toLocaleDateString('fr-FR'):'Date à définir';
    return '<button type="button" class="tournament-list-card" data-action="tournament-open" data-id="'+esc(t.id)+'"><span class="tournament-card-main"><b>'+esc(t.name)+'</b><span class="muted">'+date+' · '+esc(t.format)+'</span><span class="muted">'+players.length+' joueur'+(players.length>1?'s':'')+' · '+played+'/'+matches.length+' matchs joués</span></span><span class="tournament-card-side"><span class="tournament-status '+(t.status==='completed'?'is-done':t.status==='in_progress'?'is-live':'')+'">'+label+'</span><span class="tournament-arrow">›</span></span></button>';
  }).join('');
  if(!selected) return title('DART SCORE CLUB','Tournois','Toutes tes compétitions au même endroit.')+
    (clubTournamentStatus==='error'?'<section class="panel"><p class="muted">'+esc(clubTournamentError)+'</p><button class="secondary" data-action="tournament-refresh">Réessayer</button></section>':'')+
    '<div class="tournament-toolbar"><div><h2>Mes tournois</h2><p class="muted">Consulte les compétitions ou crée-en une nouvelle.</p></div><button class="primary" data-action="tournament-create-toggle">'+(clubTournamentCreateOpen?'Fermer':'＋ Créer un tournoi')+'</button></div>'+createForm+
    '<section class="panel tournament-list">'+(list||'<div class="tournament-empty"><b>Aucun tournoi pour le moment</b><p class="muted">Crée ton premier tournoi pour commencer.</p></div>')+'</section>';
  const t=selected, players=Array.isArray(t.players)?t.players:[], matches=clubTournamentMatches.filter(m=>m.tournament_id===t.id);
  const label=t.status==='completed'?'Terminé':t.status==='in_progress'?'En cours':'À venir';
  const currentRound=matches.length?Math.max(...matches.map(m=>Number(m.round_number)||1)):0;
  const roundMatches=matches.filter(m=>Number(m.round_number)===currentRound);
  const roundWinners=new Set(roundMatches.map(m=>String(m.winner||'').trim()).filter(w=>w&&w!=='Égalité'));
  const canAdvance=t.status!=='completed'&&t.format==='Élimination directe'&&matches.length>0&&roundMatches.length>0&&roundMatches.every(m=>m.status==='completed')&&roundWinners.size>=1;
  const generate=matches.length?'':'<button class="secondary" data-action="tournament-generate" data-id="'+esc(t.id)+'">Générer les matchs</button>';
  const advance=canAdvance?'<button class="primary" data-action="tournament-next-round" data-id="'+esc(t.id)+'">'+(roundWinners.size===1?'Terminer le tournoi':'Générer le tour suivant')+'</button>':'';
  const tabs='<div class="tournament-tabs"><button data-action="tournament-tab" data-tab="overview" class="'+(clubTournamentTab==='overview'?'active':'')+'">Vue d’ensemble</button><button data-action="tournament-tab" data-tab="matches" class="'+(clubTournamentTab==='matches'?'active':'')+'">Matchs <span>'+matches.length+'</span></button><button data-action="tournament-tab" data-tab="ranking" class="'+(clubTournamentTab==='ranking'?'active':'')+'">Classement</button></div>';
  let content='';
  if(clubTournamentTab==='overview') {
    const played=matches.filter(m=>m.status==='completed').length;
    content='<section class="panel tournament-overview"><div class="tournament-overview-grid"><div><span class="muted">Statut</span><b>'+label+'</b></div><div><span class="muted">Joueurs</span><b>'+players.length+'</b></div><div><span class="muted">Matchs joués</span><b>'+played+' / '+matches.length+'</b></div></div><h3>Participants</h3><div class="tournament-player-chips">'+players.map(p=>'<span>'+esc(p)+'</span>').join('')+'</div>'+(t.winner?'<p class="tournament-winner">🏆 Vainqueur : <b>'+esc(t.winner)+'</b></p>':'')+'<div class="tournament-actions">'+generate+(t.status!=='completed'?'<button class="secondary" data-action="tournament-status" data-id="'+esc(t.id)+'" data-status="'+(t.status==='planned'?'in_progress':'completed')+'">'+(t.status==='planned'?'Démarrer le tournoi':'Terminer le tournoi')+'</button>':'')+'</div></section>';
  } else if(clubTournamentTab==='matches') {
    const matchList=matches.map(m=>{
      const done=m.status==='completed';
      const winner=m.winner&&m.winner!=='Égalité'?m.winner:'';
      return '<form class="history-item tournament-match '+(done?'is-completed':'is-pending')+'" id="club-match-score-form" data-match="'+esc(m.id)+'"><div class="tournament-match-info"><div class="tournament-match-title"><b>'+esc(m.player1)+' <span class="tournament-vs">contre</span> '+esc(m.player2)+'</b><span class="tournament-match-state '+(done?'is-completed':'is-pending')+'">'+(done?'Terminé':'À jouer')+'</span></div><p class="muted">Tour '+(Number(m.round_number)||1)+'</p>'+(done?'<p class="tournament-match-winner">'+(winner?'Vainqueur : <b>'+esc(winner)+'</b>':'Match nul')+'</p>':'')+'</div><div class="tournament-score-fields"><input aria-label="Score de '+esc(m.player1)+'" name="score1" type="number" min="0" max="999" value="'+Number(m.score1||0)+'" required><span>–</span><input aria-label="Score de '+esc(m.player2)+'" name="score2" type="number" min="0" max="999" value="'+Number(m.score2||0)+'" required><button class="secondary small" type="submit">'+(done?'Corriger':'Valider')+'</button></div></form>';
    }).join('');
    content='<section class="panel tournament-match-list">'+(matchList||'<p class="muted">Aucun match généré pour le moment.</p>')+advance+'</section>';
  } else {
    const standings=clubTournamentStandings(t.id,players);
    const ranking=standings.some(p=>p.played)?standings.map((p,i)=>'<div class="tournament-ranking-row"><b class="tournament-rank">'+(i+1)+'</b><b class="tournament-rank-name">'+esc(p.name)+'</b><span>'+p.points+' pts</span><span class="muted">'+p.wins+' V · '+p.draws+' N · '+p.losses+' D</span><span class="muted">Diff. '+(p.for-p.against)+'</span></div>').join(''):'<p class="muted">Le classement apparaîtra après les premiers matchs.</p>';
    content='<section class="panel tournament-ranking">'+ranking+'</section>';
  }
  return title('DART SCORE CLUB','Tournois','Gère cette compétition sans encombrer l’écran.')+'<button class="tournament-back" data-action="tournament-back">‹ Tous les tournois</button><section class="tournament-detail-head"><div><h2>'+esc(t.name)+'</h2><p class="muted">'+(t.tournament_date?new Date(t.tournament_date+'T12:00:00').toLocaleDateString('fr-FR'):'Date à définir')+' · '+esc(t.format)+'</p></div><span class="tournament-status '+(t.status==='completed'?'is-done':t.status==='in_progress'?'is-live':'')+'">'+label+'</span></section>'+(t.winner?'<section class="tournament-champion"><span class="tournament-champion-cup">🏆</span><div><span>Vainqueur du tournoi</span><b>'+esc(t.winner)+'</b></div></section>':'')+tabs+content;
}
