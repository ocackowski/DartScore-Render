// Parties locales : 1 à 8 joueurs ou équipes, manches, sets et saisie par volée.
const MATCH_TARGETS = [20,19,18,17,16,15,25];
const IMPOSSIBLE_TOTALS = [163,166,169,172,173,175,176,178,179];
const IMPOSSIBLE_DOUBLE_FINISH = [159,162,163,165,166,168,169];

/* Assistant Checkout : recherche de sorties réalisables en 1 à 3 fléchettes. */
const checkoutCache=new Map();
function checkoutDarts(doubleOut=true) {
  const darts=[];
  for(let n=1;n<=20;n++) darts.push({value:n,label:'S'+n,rank:40+(20-n)});
  for(let n=1;n<=20;n++) darts.push({value:n*2,label:'D'+n,rank:12+(20-n)});
  for(let n=1;n<=20;n++) darts.push({value:n*3,label:'T'+n,rank:20-n});
  darts.push({value:25,label:'25',rank:54});
  darts.push({value:50,label:'Bull',rank:8});
  if(doubleOut) return {all:darts,finishes:[...Array.from({length:20},(_,i)=>({value:(i+1)*2,label:'D'+(i+1),rank:12+(19-i)})),{value:50,label:'Bull',rank:8}]};
  return {all:darts,finishes:darts};
}
function checkoutSolutions(score,doubleOut=true) {
  const target=Number(score),key=(doubleOut?'d':'s')+':'+target;
  if(checkoutCache.has(key)) return checkoutCache.get(key);
  if(!Number.isInteger(target)||target<2||target>170) return [];
  const {all,finishes}=checkoutDarts(doubleOut),found=[];
  const add=(route)=>{if(route.reduce((sum,d)=>sum+d.value,0)===target) found.push(route);};
  for(const last of finishes) if(last.value===target) add([last]);
  for(const first of all) for(const last of finishes) if(first.value+last.value===target) add([first,last]);
  for(const first of all) for(const second of all) {
    const rest=target-first.value-second.value;
    if(rest<=0) continue;
    const last=finishes.find(d=>d.value===rest);
    if(last) add([first,second,last]);
  }
  const rank=route=>route.slice(0,-1).reduce((sum,d)=>sum+d.rank,0)*100+route.reduce((sum,d)=>sum+d.rank,0);
  const comfortableDoubles=['D20','D16','D18','D12','D10','D8','D tops','D14','D6','D4','D2','Bull'];
  const finishComfort=route=>{if(!doubleOut)return 0;const index=comfortableDoubles.indexOf(route[route.length-1].label);return index<0?50:index;};
  found.sort((a,b)=>a.length-b.length||finishComfort(a)-finishComfort(b)||rank(a)-rank(b)||a.map(d=>d.label).join(' ').localeCompare(b.map(d=>d.label).join(' ')));
  const unique=[],seen=new Set();
  for(const route of found) {
    const signature=route.map(d=>d.label).join(' ');
    if(!seen.has(signature)){seen.add(signature);unique.push(route);}
    if(unique.length===4) break;
  }
  checkoutCache.set(key,unique);
  return unique;
}
function checkoutAssistant(g) {
  if(!g||!g.match||['Cricket','Autour du monde','Killer','Shanghai'].includes(g.mode)||g.winner!=null) return '';
  const score=Number(g.scores?.[g.player]),doubleOut=g.doubleOut!==false;
  if(!Number.isInteger(score)||score>170||score<=0) return '';
  const solutions=checkoutSolutions(score,doubleOut);
  const title=doubleOut?'Sortie en double':'Sortie libre';
  if(!solutions.length) return '<section class="checkout-assistant"><div class="checkout-head"><span>🎯 ASSISTANT CHECKOUT</span><b>'+score+'</b></div><p class="checkout-unavailable">'+(doubleOut&&score===1?'Impossible de terminer sur 1 point.':'Aucune sortie possible en trois fléchettes.')+'</p></section>';
  const labels=solutions.map((route,i)=>'<div class="checkout-route '+(i===0?'recommended':'')+'"><span class="checkout-route-label">'+(i===0?'Conseillée':'Alternative '+i)+'</span><div class="checkout-darts">'+route.map((dart,j)=>'<span class="checkout-dart">'+dart.label+'</span>').join('<span class="checkout-arrow">›</span>')+'</div></div>').join('');
  const finish=solutions[0][solutions[0].length-1];
  const advice=doubleOut?'Conseil : termine sur '+finish.label+', un double de référence privilégié pour sa régularité.':'Conseil : vise la combinaison la plus simple à réaliser.';
  return '<section class="checkout-assistant"><div class="checkout-head"><span>🎯 ASSISTANT CHECKOUT</span><b>'+score+'</b></div><p class="checkout-rule">'+title+' · '+(solutions[0].length===1?'1 fléchette':solutions[0].length+' fléchettes')+'</p>'+labels+'<p class="checkout-advice">'+advice+'</p></section>';
}

/* ---------- Règles (sans affichage) ---------- */
function createMatch(config, starter=0) {
  const n=config.sides.length, x01=!['Cricket','Autour du monde','Killer','Shanghai'].includes(config.mode);
  const zero=()=>Array(n).fill(0);
  return {
    match:true, config, mode:config.mode, teams:!!config.teams, bot:config.bot||0,
    doubleOut:config.doubleOut!==false, cricketVariant:config.cricketVariant||'standard', legsToWin:config.legsToWin||1, setsToWin:config.setsToWin||1,
    names:config.sides.map(s=>s.name), members:config.sides.map(s=>[...s.members]),
    clubs:config.sides.map(s=>s.club||''), clubDetails:config.sides.map(s=>s.clubDetails||null),
    scores:config.sides.map(()=>x01?Number(config.mode):0),
    progress:zero(), round:1, shanghaiMarks:config.sides.map(()=>[false,false,false]),
    killerTargets:(()=>{const pool=Array.from({length:20},(_,i)=>i+1);for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}return pool.slice(0,n);})(),
    killerMarks:zero(), killerActive:zero().map(()=>false), lives:zero().map(()=>3),
    marks:config.sides.map(()=>Array(7).fill(0)),
    legs:zero(), sets:zero(), legNo:1, firstStarter:starter%n, legStarter:starter%n, player:starter%n,
    thrower:zero(), turn:[], last:[], startScore:0, notice:null, winner:null,
    hits:config.sides.map(s=>s.members.map(()=>[])),
    totals:config.sides.map(s=>s.members.map(()=>({points:0,darts:0})))
  };
}
function matchThrower(g,side=g.player) { return g.members[side][g.thrower[side]]; }
function matchEndTurn(g) {
  g.last=g.turn; g.turn=[];
  g.thrower[g.player]=(g.thrower[g.player]+1)%g.members[g.player].length;
  g.player=(g.player+1)%g.names.length;
  if(g.mode==='Shanghai' && g.player===g.firstStarter) {
    g.round++;
    if(g.round>7) {const best=Math.max(...g.scores);g.winner=g.scores.findIndex(v=>v===best);g.player=g.winner;g.notice=g.names[g.winner]+' remporte Shanghai avec '+best+' points !';g.round=7;return;}
    g.shanghaiMarks=g.names.map(()=>[false,false,false]);
    g.notice='Manche '+g.round+'/7 · cible '+g.round+'.';
  }
  if(g.mode==='Killer') { let checked=0;
    while(g.lives[g.player]<=0 && checked<g.names.length) {g.player=(g.player+1)%g.names.length;checked++;}
  }
}
function matchWinLeg(g,side) {
  g.legs[side]++;
  if(g.legs[side]>=g.legsToWin) {
    g.sets[side]++;
    if(g.sets[side]>=g.setsToWin) {g.winner=side; g.player=side; return;}
    g.notice=g.names[side]+' remporte le set';
    g.legs=g.legs.map(()=>0);
  } else g.notice=g.names[side]+' remporte la manche';
  // La rotation des équipiers continue d'une manche à l'autre.
  g.thrower[g.player]=(g.thrower[g.player]+1)%g.members[g.player].length;
  g.legNo++;
  g.legStarter=(g.legStarter+1)%g.names.length;
  g.player=g.legStarter;
  g.turn=[]; g.last=[];
  g.scores=g.scores.map(()=>g.mode==='Cricket'?0:Number(g.mode));
  g.marks=g.marks.map(()=>Array(7).fill(0));
}
function matchHit(g,n,m,label) {
  if(g.winner!=null) return;
  const p=g.player;
  if(!g.turn.length) { g.startScore=g.scores[p]; g.turnTriples=0; }
  g.notice=null;
  g.turn.push(label);
  g.hits[p][g.thrower[p]].push([n,m]);
  // Compte directement le multiplicateur de chaque fléchette.
  if(m===3) g.turnTriples=(g.turnTriples||0)+1;
  const finishTurn = () => {
    // La célébration est déclenchée uniquement après la 3e fléchette.
    if(g.turn.length===3) {
      g.lastTripleCount = g.turnTriples || 0;
      g.tripleEvent = (g.tripleEvent || 0) + 1;
    }
    g.turnTriples=0;
  };
  if(g.mode==='Killer') {
    if(m===2 && n===g.killerTargets[p] && !g.killerActive[p]) {
      g.killerMarks[p]=Math.min(3,g.killerMarks[p]+1);
      if(g.killerMarks[p]===3) {g.killerActive[p]=true;g.notice=g.names[p]+' devient Killer !';}
      else g.notice='Double '+n+' validé · '+g.killerMarks[p]+'/3 pour devenir Killer.';
    } else if(m===2 && g.killerActive[p]) {
      const target=g.killerTargets.indexOf(n);
      if(target>=0 && target!==p && g.lives[target]>0) {
        g.lives[target]--;
        g.notice=g.names[p]+' touche le double '+n+' : '+g.names[target]+' perd une vie.';
        if(g.lives[target]===0) {
          g.notice+= ' '+g.names[target]+' est éliminé.';
          const alive=g.lives.map((v,i)=>v>0?i:-1).filter(i=>i>=0);
          if(alive.length===1) {finishTurn();g.winner=alive[0];g.player=alive[0];g.notice=g.names[alive[0]]+' remporte la partie !';return;}
        }
      }
    }
  } else if(g.mode==='Autour du monde') {
    const target=g.progress[p]>=20?25:g.progress[p]+1;
    if(n===target) {
      g.progress[p]++;
      g.scores[p]=g.progress[p];
      g.notice=target===25?'Bull validé !':'Cible '+target+' validée.';
      if(g.progress[p]>=21) {
        finishTurn();
        g.winner=p; g.player=p;
        g.notice=g.names[p]+' a terminé le tour du monde !';
        return;
      }
    } else {
      g.notice='Cible attendue : '+(target===25?'Bull':target)+'.';
    }
    if(g.turn.length===3) {finishTurn(); matchEndTurn(g);}
  } else if(g.mode==='Shanghai') {
    if(n===g.round) {
      g.scores[p]+=n*m; g.shanghaiMarks[p][m-1]=true;
      g.notice='+'+(n*m)+' points · '+(m===1?'simple':m===2?'double':'triple')+' du '+n+'.';
      if(g.shanghaiMarks[p].every(Boolean)) {finishTurn();g.winner=p;g.player=p;g.notice=g.names[p]+' réalise un Shanghai ! Victoire immédiate.';return;}
    } else g.notice='Manche '+g.round+'/7 : cible '+g.round+'.';
  } else if(g.mode==='Cricket') {
    const i=MATCH_TARGETS.indexOf(n);
    if(i>=0) {
      const sum=g.marks[p][i]+m;
      g.marks[p][i]=Math.min(3,sum);
      if(sum>3 && g.cricketVariant!=='no-score') {
        const excess=(sum-3)*n;
        if(g.cricketVariant==='cut-throat') g.marks.forEach((marks,s)=>{if(s!==p && marks[i]<3) g.scores[s]+=excess;});
        else if(g.marks.some((marks,s)=>s!==p && marks[i]<3)) g.scores[p]+=(sum-3)*n;
      }
    }
    // Le Cricket se gagne en fermant les 7 cibles avec un score au
    // moins égal à celui de tous les adversaires. Si plusieurs joueurs
    // ont fermé, le meilleur score départage les joueurs.
    const order=[p,...g.names.map((_,s)=>s).filter(s=>s!==p)];
    const winner=order.find(s=>g.marks[s].every(v=>v===3) && (g.cricketVariant==='cut-throat'?g.scores[s]<=Math.min(...g.scores.filter((_,i)=>i!==s)):g.scores[s]>=Math.max(...g.scores)));
    if(winner!==undefined) {finishTurn(); matchWinLeg(g,winner); return;}
  } else {
    const left=g.scores[p]-n*m;
    if(left<0 || (g.doubleOut && (left===1 || (left===0 && m!==2)))) {
      g.scores[p]=g.startScore; g.notice='Tour annulé'; finishTurn(); matchEndTurn(g); return;
    }
    g.scores[p]=left;
    if(left===0) {finishTurn(); matchWinLeg(g,p); return;}
  }
  if(g.turn.length===3) {finishTurn(); matchEndTurn(g);}
}
// Renvoie un message d'erreur, ou null si la volée est enregistrée.
function matchTotal(g,total,finishedOnDouble=true) {
  if(g.winner!=null || ['Cricket','Autour du monde','Shanghai'].includes(g.mode)) return 'Saisie par volée indisponible.';
  if(g.turn.length) return 'Termine cette volée fléchette par fléchette.';
  if(!Number.isInteger(total) || total<0 || total>180 || IMPOSSIBLE_TOTALS.includes(total))
    return 'Ce total est impossible avec trois fléchettes.';
  const p=g.player, left=g.scores[p]-total, stat=g.totals[p][g.thrower[p]];
  if(left===0 && g.doubleOut && (total>170 || IMPOSSIBLE_DOUBLE_FINISH.includes(total)))
    return 'Impossible de finir '+total+' par un double.';
  g.notice=null; stat.darts+=3;
  g.turn=[String(total)];
  if(left<0 || (g.doubleOut && (left===1 || (left===0 && !finishedOnDouble)))) {
    g.notice='Tour annulé'; matchEndTurn(g); return null;
  }
  stat.points+=total; g.scores[p]=left;
  if(left===0) matchWinLeg(g,p); else matchEndTurn(g);
  return null;
}
// Une ligne de statistiques par personne, y compris en équipe.
function matchRecordRow(g) {
  const names=g.members.flat(), winners=[];
  let index=0;
  g.members.forEach((members,s)=>members.forEach(()=>{if(s===g.winner) winners.push(index); index++;}));
  return {mode:g.mode,names,winner:winners[0]??-1,winners,hits:g.hits.flat(1),totals:g.totals.flat(1),scores:g.scores};
}

/* ---------- Réglages de partie ---------- */
function defaultSetup() {
  return {format:'solo',opponent:'human',level:2,doubleOut:true,cricketVariant:'standard',legs:1,sets:1,
    players:[{name:'',club:''},{name:'',club:''}],
    teams:[{name:'Équipe 1',club:'',members:['','']},{name:'Équipe 2',club:'',members:['','']}]};
}
let setupData=defaultSetup();
try {
  const saved=JSON.parse(localStorage.getItem('dartSetup17')||'null');
  if(saved && Array.isArray(saved.players) && saved.players.length && Array.isArray(saved.teams) && saved.teams.length>1)
    setupData={...defaultSetup(),...saved};
} catch (_) {}
function saveSetup() { try {localStorage.setItem('dartSetup17',JSON.stringify(setupData));} catch (_) {} }
// Deux personnes de même nom seraient confondues dans les statistiques.
function uniqueNames(list) {
  const seen=new Set();
  return list.map(name=>{
    let next=name, i=2;
    while(seen.has(next.toLowerCase())) next=name+' '+i++;
    seen.add(next.toLowerCase()); return next;
  });
}
function configFromSetup(data,mode) {
  const clean=(value,fallback)=>String(value||'').trim()||fallback;
  const details=club=>club==='custom'?clubProfile.custom:null;
  const bot=data.opponent==='bot'?Number(data.level):0;
  const teams=!bot && data.format==='team';
  let sides;
  if(teams) {
    let k=0;
    const everyone=uniqueNames(data.teams.flatMap(t=>t.members.map(name=>clean(name,'Joueur '+(++k)))));
    const teamNames=uniqueNames(data.teams.map((t,i)=>clean(t.name,'Équipe '+(i+1))));
    let at=0;
    sides=data.teams.map((t,i)=>({name:teamNames[i],members:everyone.slice(at,at+=t.members.length),
      club:t.club,clubDetails:details(t.club)}));
  } else {
    const players=bot?data.players.slice(0,1):data.players;
    const names=uniqueNames(players.map((p,i)=>clean(p.name,i===0 && clubProfile.name?clubProfile.name:'Joueur '+(i+1))));
    sides=players.map((p,i)=>({name:names[i],members:[names[i]],club:p.club,clubDetails:details(p.club)}));
    if(bot) sides.push({name:'Adversaire virtuel',members:['Adversaire virtuel'],club:''});
  }
  return {mode,teams,bot,sides,doubleOut:!!data.doubleOut,cricketVariant:data.cricketVariant||'standard',legsToWin:['Autour du monde','Killer','Shanghai'].includes(mode)?1:Number(data.legs),setsToWin:['Autour du monde','Killer','Shanghai'].includes(mode)?1:Number(data.sets)};
}

/* ---------- Écrans ---------- */
function option(value,label,selected) {
  return '<option value="'+value+'" '+(String(value)===String(selected)?'selected':'')+'>'+label+'</option>';
}
function smallButton(action,label,attrs,aria) {
  return '<button type="button" class="secondary small" data-local="'+action+'" '+attrs+' aria-label="'+aria+'">'+label+'</button>';
}
function localModeOptions(selected) {
  return ['301','501','701','901','Cricket','Autour du monde','Killer','Shanghai'].map(m=>'<option '+(m===selected?'selected':'')+'>'+m+'</option>').join('');
}
function setup() {
  const d=setupData, bot=d.opponent==='bot', teams=!bot && d.format==='team';
  let people;
  if(teams) {
    people=d.teams.map((t,i)=>'<fieldset><legend>Équipe '+(i+1)+'</legend>'+
      '<label>Nom de l’équipe<input data-field="teamName" data-i="'+i+'" maxlength="30" value="'+esc(t.name)+'"></label>'+
      '<label>Club<select data-field="teamClub" data-i="'+i+'">'+footballOptions(t.club)+'</select></label>'+
      t.members.map((name,j)=>'<div class="line"><input data-field="member" data-i="'+i+'" data-j="'+j+'" maxlength="30" aria-label="Équipier '+(j+1)+'" placeholder="Équipier '+(j+1)+'" value="'+esc(name)+'">'+
        (t.members.length>2?smallButton('remove-member','✕','data-i="'+i+'" data-j="'+j+'"','Retirer cet équipier'):'')+'</div>').join('')+
      '<div class="line">'+(t.members.length<4?smallButton('add-member','+ Équipier','data-i="'+i+'"','Ajouter un équipier'):'')+
      (d.teams.length>2?smallButton('remove-team','Retirer l’équipe','data-i="'+i+'"','Retirer l’équipe '+(i+1)):'')+'</div></fieldset>').join('')+
      (d.teams.length<4?smallButton('add-team','+ Ajouter une équipe','','Ajouter une équipe'):'');
  } else {
    const players=bot?d.players.slice(0,1):d.players;
    people=players.map((p,i)=>'<fieldset><legend>Joueur '+(i+1)+'</legend><div class="line">'+
      '<input data-field="name" data-i="'+i+'" maxlength="30" aria-label="Nom du joueur '+(i+1)+'" placeholder="'+esc(i===0 && clubProfile.name?clubProfile.name:'Joueur '+(i+1))+'" value="'+esc(p.name)+'">'+
      (i>0?smallButton('up','↑','data-i="'+i+'"','Faire jouer plus tôt'):'')+
      (players.length>1?smallButton('remove-player','✕','data-i="'+i+'"','Retirer ce joueur'):'')+'</div>'+
      '<select data-field="club" data-i="'+i+'" aria-label="Club du joueur '+(i+1)+'">'+footballOptions(p.club)+'</select></fieldset>').join('')+
      (!bot && d.players.length<8?smallButton('add-player','+ Ajouter un joueur','','Ajouter un joueur'):'');
  }
  return title('JEU LOCAL','Nouvelle partie','Jusqu’à 8 joueurs ou 4 équipes sur cet appareil.')+
    '<form class="panel form setup-form" id="local-form">'+
    '<section class="setup-section setup-basics"><div class="setup-section-head"><span class="eyebrow">01 · CONFIGURATION</span><h3>Ta partie</h3><p class="muted">Choisis le jeu et le type d’adversaire.</p></div>'+
    '<div class="setup-fields"><label>Mode de jeu<select name="mode">'+localModeOptions(state.mode)+'</select></label>'+
    '<label>Adversaire<select data-field="opponent">'+option('human','Joueurs sur cet appareil',d.opponent)+option('bot','Adversaire virtuel',d.opponent)+'</select></label>'+
    (bot?'<label>Niveau du bot<select data-field="level">'+[1,2,3,4,5].map(n=>option(n,n,d.level)).join('')+'</select></label>':
      '<label>Format<select data-field="format">'+option('solo','Individuel',d.format)+option('team','Équipes',d.format)+'</select></label>')+'</div></section>'+
    '<section class="setup-section setup-players"><div class="setup-section-head"><span class="eyebrow">02 · PARTICIPANTS</span><h3>Qui joue ?</h3><p class="muted">Ajoute les joueurs et associe leur club.</p></div>'+
    '<div class="setup-player-list">'+people+'</div></section>'+
    '<section class="setup-section setup-rules"><div class="setup-section-head"><span class="eyebrow">03 · FORMAT DU MATCH</span><h3>Règles de la partie</h3><p class="muted">Définis les conditions de victoire.</p></div>'+
    '<div class="setup-fields setup-rules-fields">'+
    (state.mode==='Shanghai'?'<p class="muted">7 manches : vise le numéro de la manche. Simple, double et triple sur ce numéro dans la même manche donnent une victoire immédiate (Shanghai). Le meilleur score après 7 manches gagne.</p>':state.mode==='Killer'?'<p class="muted">Chaque joueur reçoit un numéro secret. Touche son double 3 fois pour devenir Killer, puis vise les doubles des adversaires. Chacun commence avec 3 vies.</p>':state.mode==='Cricket'?'<label>Variante Cricket<select data-field="cricketVariant">'+option('standard','Cricket classique',d.cricketVariant||'standard')+option('cut-throat','Cut-Throat Cricket',d.cricketVariant||'standard')+option('no-score','Cricket sans points',d.cricketVariant||'standard')+'</select></label>':state.mode==='Autour du monde'?'<p class="muted">Règle : touche les numéros de 1 à 20 dans l’ordre, puis le bull. Le premier à valider les 21 cibles gagne.</p>':'<label>Fin de manche<select data-field="doubleOut">'+option('true','Double sortie',String(d.doubleOut))+option('false','Sortie simple',String(d.doubleOut))+'</select></label>')+
    (['Autour du monde','Killer','Shanghai'].includes(state.mode)?'':'<label>Manches pour gagner<select data-field="legs">'+[1,2,3,5].map(n=>option(n,n,d.legs)).join('')+'</select></label><label>Sets pour gagner<select data-field="sets">'+[1,2,3].map(n=>option(n,n,d.sets)).join('')+'</select></label>')+'</div></section>'+
    '<div class="setup-actions"><button class="primary setup-start" type="submit">Commencer la partie</button><button class="secondary" type="button" data-nav="home">Retour</button></div></form>';
}
function startMatch(g) {
  state.game=g; state.online=false; state.undo=[]; state.message=''; state.page='game'; state.multiplier=1;
  render(); clubScheduleBot();
}
function startLocal(form) {
  state.mode=new FormData(form).get('mode');
  saveSetup();
  startMatch(createMatch(configFromSetup(setupData,state.mode)));
}
function matchAverage(g,side) {
  let points=0, darts=0;
  g.hits[side].forEach(list=>list.forEach(([n,m])=>{darts++; points+=n*m;}));
  g.totals[side].forEach(t=>{darts+=t.darts; points+=t.points;});
  return darts?(points*3/darts).toFixed(1):'—';
}
function scoreCards(g) {
  return '<div class="scores">'+g.names.map((name,i)=>{
    let detail='';
    if(g.match) {
      if(g.teams) detail+='<small>'+g.members[i].map((m,j)=>j===g.thrower[i] && g.player===i?'<b>▶ '+esc(m)+'</b>':esc(m)).join(' · ')+'</small>';
      if(g.setsToWin>1) detail+='<small>Sets '+g.sets[i]+' · manches '+g.legs[i]+'</small>';
      else if(g.legsToWin>1) detail+='<small>Manches '+g.legs[i]+' / '+g.legsToWin+'</small>';
      if(g.mode==='Shanghai') detail+='<small>Manche '+g.round+'/7 · cible '+g.round+'</small><small>'+g.shanghaiMarks[i].filter(Boolean).length+'/3 impacts distincts</small>';
      if(g.mode==='Killer') detail+='<small>'+(g.lives[i]<=0?'Éliminé':g.killerActive[i]?'Killer actif':'Double '+g.killerTargets[i]+' · '+g.killerMarks[i]+'/3')+'</small><small>Vies : '+('♥'.repeat(g.lives[i])||'0')+'</small>';
      else if(!['Cricket','Autour du monde'].includes(g.mode)) detail+='<small>Moyenne '+matchAverage(g,i)+'</small>';
    }
    return '<div class="score '+(g.player===i?'active':'')+'"><span>'+esc(name)+'</span><strong>'+esc(g.mode==='Autour du monde'?g.progress[i]+'/21':g.mode==='Shanghai'?g.scores[i]+' pts':g.mode==='Killer'?(g.killerActive[i]?'KILLER':'D'+g.killerTargets[i]):g.scores[i])+'</strong>'+
      detail+footballLabel(g.clubs?.[i],g.clubDetails?.[i]||null)+'</div>';
  }).join('')+'</div>';
}
function cricketTable(g) {
  if(g.mode!=='Cricket' || g.practice) return '';
  const symbol=['·','/','✕','⊗'];
  return '<div class="table-wrap"><table class="cricket-table"><tr><th></th>'+g.names.map((n,i)=>
    '<th class="'+(g.player===i?'active':'')+'">'+esc(n)+'</th>').join('')+'</tr>'+
    MATCH_TARGETS.map((t,row)=>'<tr><th>'+(t===25?'Bull':t)+'</th>'+g.marks.map((marks,i)=>
      '<td class="'+(g.player===i?'active':'')+'" aria-label="'+marks[row]+' sur 3">'+symbol[marks[row]]+'</td>').join('')+'</tr>').join('')+
    '</table></div>';
}
function totalEntry(g,canPlay) {
  if(!g.match || ['Cricket','Autour du monde','Killer'].includes(g.mode) || g.winner!=null) return '';
  const off=!canPlay || g.turn.length?'disabled':'';
  return '<form class="panel total" id="total-form"><label>Total de la volée (3 fléchettes)'+
    '<input name="total" type="number" inputmode="numeric" min="0" max="180" placeholder="ex. 60" required '+off+'></label>'+
    '<button class="primary" type="submit" '+off+'>Valider</button></form>';
}
// À appeler après chaque fléchette ou volée d'une partie locale.
function afterLocalTurn(g,before) {
  if(g.winner!=null) {
    if(!g.recordId) g.recordId=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
    saveMatchStats(g); saveHistory(g);
    if (window.DartScoreAuth?.saveCompletedMatch) {
      window.DartScoreAuth.saveCompletedMatch(g).then(result => {
        if (result?.error) {
          state.message = 'Partie terminée, sauvegarde en ligne impossible : ' + result.error;
          render();
        } else if (result?.saved) {
          window.DartScoreRefreshCloudStats?.();
          state.message = 'Partie sauvegardée dans ton compte.';
          render();
        }
      }).catch(error => {
        console.error('DartScore cloud save failed:', error);
        state.message = 'Partie terminée, mais la sauvegarde en ligne a échoué.';
        render();
      });
    }
    clubSpeak(g.names[g.winner]+' gagne la partie');
  } else if(!g.turn.length) {
    const next=g.teams?matchThrower(g)+', '+g.names[g.player]:g.names[g.player];
    let score='';
    if(g.legNo!==before.legNo) score=g.notice+'. ';
    else if(!['Cricket','Autour du monde'].includes(g.mode)) score=(g.startScoreSpoken??'')+'. ';
    clubSpeak(score+'Au tour de '+next);
  }
  state.message=g.notice||''; state.multiplier=1; render();
  clubScheduleBot();
}
function saveMatchStats(g) {
  try {
    const rows=JSON.parse(localStorage.getItem('dartClubPerformance')||'[]');
    const entry={id:g.recordId,date:new Date().toISOString(),...matchRecordRow(g)};
    localStorage.setItem('dartClubPerformance',JSON.stringify([entry,...rows.filter(r=>r.id!==g.recordId)].slice(0,200)));
  } catch (_) {}
}
function pushUndo(g) {
  state.undo.push(clone(g));
  if(state.undo.length>300) state.undo.shift();
}

if(typeof document!=='undefined') {
  const playerClubKey=name=>String(name||'').trim().toLocaleLowerCase('fr');
  const playerClubMemory=()=>{
    try { return JSON.parse(localStorage.getItem('dartPlayerClubs')||'{}')||{}; } catch(_) { return {}; }
  };
  const rememberPlayerClub=(name,club)=>{
    const key=playerClubKey(name); if(!key || !club) return;
    const memory=playerClubMemory(); memory[key]=club;
    try { localStorage.setItem('dartPlayerClubs',JSON.stringify(memory)); } catch(_) {}
  };
  const readField=el=>{
    const {field,i,j}=el.dataset, value=el.value;
    if(field==='name' || field==='club') setupData.players[i][field]=value;
    else if(field==='teamName') setupData.teams[i].name=value;
    else if(field==='teamClub') setupData.teams[i].club=value;
    else if(field==='member') setupData.teams[i].members[j]=value;
    else if(field==='doubleOut') setupData.doubleOut=value==='true';
    else if(field==='cricketVariant') setupData.cricketVariant=value;
    else setupData[field]=value;
    if(field==='club') rememberPlayerClub(setupData.players[i]?.name,value);
    saveSetup();
  };
  document.addEventListener('input',e=>{if(e.target.dataset?.field) readField(e.target);});
  document.addEventListener('change',e=>{
    const form=e.target.closest?.('#local-form');
    if(!form) return;
    if(e.target.name==='mode') {state.mode=e.target.value; render();}
    else if(e.target.dataset.field) {
      readField(e.target);
      if(e.target.dataset.field==='name') {
        const i=Number(e.target.dataset.i), name=setupData.players[i]?.name;
        const memory=playerClubMemory(), key=playerClubKey(name);
        const knownClub=memory[key] || (playerClubKey(clubProfile.name)===key?clubProfile.club:'');
        if(knownClub) {
          setupData.players[i].club=knownClub;
          const select=form.querySelector('select[data-field="club"][data-i="'+i+'"]');
          if(select) select.value=knownClub;
          saveSetup();
        }
      }
      if(['opponent','format'].includes(e.target.dataset.field)) render();
    }
  });
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-local]');
    if(!b || b.disabled) return;
    const action=b.dataset.local, i=Number(b.dataset.i), d=setupData;
    if(action==='rematch') {
      const g=state.game;
      startMatch(createMatch(g.config,g.firstStarter+1)); return;
    }
    if(action==='add-player' && d.players.length<8) d.players.push({name:'',club:''});
    if(action==='remove-player' && d.players.length>1) d.players.splice(i,1);
    if(action==='up' && i>0) [d.players[i-1],d.players[i]]=[d.players[i],d.players[i-1]];
    if(action==='add-team' && d.teams.length<4) d.teams.push({name:'Équipe '+(d.teams.length+1),club:'',members:['','']});
    if(action==='remove-team' && d.teams.length>2) d.teams.splice(i,1);
    if(action==='add-member' && d.teams[i].members.length<4) d.teams[i].members.push('');
    if(action==='remove-member' && d.teams[i].members.length>2) d.teams[i].members.splice(Number(b.dataset.j),1);
    saveSetup(); render();
  });
  document.addEventListener('submit',e=>{
    if(e.target.id!=='total-form') return;
    e.preventDefault();
    const g=state.game;
    if(!g?.match || clubBotTurn(g)) return;
    const raw=String(new FormData(e.target).get('total')).trim(), total=raw===''?NaN:Number(raw);
    let onDouble=true;
    if(g.doubleOut && total===g.scores[g.player] && total<=170 && !IMPOSSIBLE_DOUBLE_FINISH.includes(total))
      onDouble=confirm('La dernière fléchette était-elle un double ?');
    const before=clone(g), error=matchTotal(g,total,onDouble);
    if(error) {state.message=error; render(); return;}
    state.undo.push(before);
    g.startScoreSpoken=g.notice==='Tour annulé'?'Tour annulé':total;
    afterLocalTurn(g,before);
  });
}
if(typeof module!=='undefined') module.exports={createMatch,matchHit,matchTotal,matchThrower,matchRecordRow};
