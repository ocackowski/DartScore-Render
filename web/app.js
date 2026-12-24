const app = document.getElementById('app');
const sectors = [20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
const cricket = [20,19,18,17,16,15,25];
const state = {
  page:'home', mode:'501', game:null, online:false, room:null, seat:null, token:null,
  socket:null, ready:false, busy:false, message:'', multiplier:1, undo:[], pending:false, tripleCelebration:0, tripleDartAnimation:0, tripleDartQueue:[], tripleDartBusy:false, tripleCelebrationPending:0, tripleDartsThisTurn:0
};
const ONLINE_SESSION_KEY = 'dartScoreOnlineSession';
let tripleAnimationsEnabled = true;
try { tripleAnimationsEnabled = localStorage.getItem('dartScoreTripleAnimations') !== 'off'; } catch (_) {}
try {
  const saved = JSON.parse(sessionStorage.getItem(ONLINE_SESSION_KEY) || 'null');
  if (saved && /^[A-Z0-9]{6}$/.test(saved.room) &&
      typeof saved.token === 'string' && saved.token.length === 24) {
    state.room = saved.room;
    state.token = saved.token;
    state.online = true;
    state.page = 'online';
    state.message = 'Session retrouvée. Reconnecte-toi pour reprendre la partie.';
  }
} catch (_) {}
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clone = value => JSON.parse(JSON.stringify(value));
function historyList() {
  try { return JSON.parse(localStorage.getItem('dartScoreHistory') || '[]'); } catch (_) { return []; }
}
function saveHistory(game) {
  try {
    const list = historyList();
    list.unshift({id:game.recordId,date:new Date().toISOString(),mode:game.mode,names:game.names,winner:game.winner,scores:game.scores});
    localStorage.setItem('dartScoreHistory',JSON.stringify(list.slice(0,100)));
  } catch (_) {}
}
function point(r,a) {
  const rad=a*Math.PI/180;
  return [200+r*Math.cos(rad),200+r*Math.sin(rad)];
}
function wedge(inner,outer,a,b) {
  const p=point(outer,a), q=point(outer,b), r=point(inner,b), s=point(inner,a);
  return 'M '+p.join(' ')+' A '+outer+' '+outer+' 0 0 1 '+q.join(' ')+' L '+r.join(' ') +
    (inner ? ' A '+inner+' '+inner+' 0 0 0 '+s.join(' ') : '')+' Z';
}
function board(interactive) {
  let svg='<svg class="board" viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg" aria-label="Cible de fléchettes">';
  svg+='<circle cx="200" cy="200" r="199" fill="#121d28" stroke="#50657b" stroke-width="2"/>';
  sectors.forEach((n,i) => {
    const a=-99+i*18, b=a+18, single=i%2 ? '#d9d4bb' : '#263344', ring=i%2 ? '#55bca9' : '#9ebc48';
    const attr=m => interactive ? ' data-hit="'+n+','+m+'"' : '';
    svg+='<path d="'+wedge(0,168,a,b)+'" fill="'+single+'" stroke="#111a24" stroke-width="1"'+attr(1)+'/>';
    svg+='<path d="'+wedge(98,106,a,b)+'" fill="'+ring+'" stroke="#111a24" stroke-width="1"'+attr(3)+'/>';
    svg+='<path d="'+wedge(159,168,a,b)+'" fill="'+ring+'" stroke="#111a24" stroke-width="1"'+attr(2)+'/>';
    const p=point(184,a+9);
    svg+='<text x="'+p[0]+'" y="'+(p[1]+4)+'" text-anchor="middle" fill="#e1e9ed" font-size="12" font-weight="800">'+n+'</text>';
  });
  svg+='<circle cx="200" cy="200" r="16" fill="#55bca9" stroke="#111a24"'+(interactive?' data-hit="25,1"':'')+'/>';
  svg+='<circle cx="200" cy="200" r="6.5" fill="#b9f34d" stroke="#111a24"'+(interactive?' data-hit="25,2"':'')+'/></svg>';
  return svg;
}
function hitLabel(n,m) {
  if (!n) return 'Raté';
  if (n===25) return m===2?'Double bull':'Bull';
  return (m===3?'T':m===2?'D':'S')+n;
}
function notice() {
  return state.message ? '<div class="notice" role="status">'+esc(state.message)+'</div>' : '';
}
function settingsPage() {
  return title('PRÉFÉRENCES','Réglages','Personnalise ton expérience de jeu.')+
    '<section class="panel form"><div class="feature"><div><h3>Animations des triples</h3><p class="muted">Afficher ou masquer les animations à chaque triple.</p></div>'+
    '<button class="'+(tripleAnimationsEnabled?'primary':'secondary')+'" data-action="toggle-triple-animations">'+(tripleAnimationsEnabled?'Activées':'Désactivées')+'</button></div>'+
    '<p class="muted">Ce réglage est enregistré sur cet appareil.</p></section>';
}
function home() {
  return '<section class="hero"><div><div class="eyebrow">DART SCORE CLUB</div><h1>À toi de jouer.</h1>'+
    '<p>Compte tes points, retrouve tes amis et garde le rythme du match.</p>'+
    '<button class="primary" data-nav="games">Choisir un jeu</button></div>'+
    '<div class="hero-art"><img src="/icon-512.png" alt="Emblème Dart Score Club"></div></section>'+
    '<section class="panel feature home-profile-card"><div><div class="eyebrow">TON IDENTITÉ DE JOUEUR</div><h3>Mon profil joueur</h3><p class="muted">'+esc(clubProfile.name||'Personnalise ton profil et ton équipe.')+'</p>'+footballLabel(clubProfile.club)+'</div>'+
    '<button class="secondary" data-nav="profile">Voir mon profil</button></section>'+
    '<section class="panel feature home-club-card"><div><div class="eyebrow">COMMUNAUTÉ</div><h3>Vie du club</h3><p class="muted">Classements, résultats et activité des joueurs.</p></div>'+
    '<button class="primary" data-nav="clubspace">Accéder au club</button></section>'+
    '<section class="panel feature training-home-card"><div><div class="eyebrow">PROGRESSER</div><h3>Mode entraînement</h3><p class="muted">Travaille ta précision, tes doubles et tes sorties à ton rythme.</p></div>'+
    '<button class="primary" data-nav="training">S’entraîner</button></section>'+
    '<section class="panel feature"><div><div class="eyebrow">TOURNOIS</div><h3>Organiser une compétition</h3><p class="muted">Créer un tournoi et inscrire les joueurs.</p></div><button class="primary" data-nav="tournaments">Ouvrir</button></section>'+
    '<section class="panel feature"><div><div class="eyebrow">MULTIJOUEUR</div><h3>Jouer avec un ami</h3><p class="muted">Crée un salon et partage le code.</p></div>'+
    '<button class="secondary" data-nav="online">En ligne</button></section>'+
    '<section class="panel feature"><div><div class="eyebrow">PERSONNALISATION</div><h3>Réglages</h3><p class="muted">Gérer les animations du jeu.</p></div><button class="secondary" data-nav="settings">Ouvrir</button></section>';
}
function gamesPage() {
  return title('JEU LOCAL','Choisir un mode de jeu','Sélectionne le format de ta partie.')+
    '<div class="section-head"><div><div class="eyebrow">JEUX X01</div><h2>Les classiques</h2></div></div>'+
    '<section class="cards game-modes-grid">'+['301','501','701','901'].map((m,i)=>
      '<button class="mode game-mode-card" data-action="setup" data-mode="'+m+'"><span class="badge">X01</span><h3>'+m+'</h3><p>'+
      ['Partie rapide','Le grand classique','Partie longue','Format endurance'][i]+'</p><span class="game-category-link">Jouer →</span></button>').join('')+'</section>'+
    '<div class="section-head"><div><div class="eyebrow">JEU À PART</div><h2>Cricket</h2></div></div>'+
    '<section class="panel feature game-cricket-card"><div><h3>Cricket</h3><p class="muted">Classique, Cut-Throat ou sans points. La variante se choisit au lancement.</p></div><button class="primary" data-action="setup" data-mode="Cricket">Jouer au Cricket</button></section>'+
    '<div class="section-head"><div><div class="eyebrow">JEU DE PRÉCISION</div><h2>Autour du monde</h2></div></div>'+
    '<section class="panel feature game-cricket-card"><div><h3>Autour du monde</h3><p class="muted">Touche les numéros de 1 à 20 dans l’ordre, puis le bull. Le premier à terminer gagne.</p></div><button class="primary" data-action="setup" data-mode="Autour du monde">Jouer</button></section>'+
    '<div class="section-head"><div><div class="eyebrow">JEU D’ÉLIMINATION</div><h2>Killer</h2></div></div>'+
    '<section class="panel feature game-cricket-card"><div><h3>Killer</h3><p class="muted">Trouve ton double, deviens Killer et élimine tes adversaires. 3 vies par joueur.</p></div><button class="primary" data-action="setup" data-mode="Killer">Jouer au Killer</button></section>'+
    '<div class="section-head"><div><div class="eyebrow">JEU DE SCORE</div><h2>Shanghai</h2></div></div>'+
    '<section class="panel feature game-cricket-card"><div><h3>Shanghai</h3><p class="muted">7 manches, une cible par manche. Réussis simple, double et triple sur le même numéro pour gagner immédiatement.</p></div><button class="primary" data-action="setup" data-mode="Shanghai">Jouer à Shanghai</button></section>';
}
function title(kicker,heading,detail) {
  return '<div class="page-title"><div class="eyebrow">'+kicker+'</div><h1>'+heading+'</h1><p class="muted">'+detail+'</p></div>';
}
function modeOptions(selected) {
  return ['501','301','701','901','Cricket'].map(m=>'<option '+(m===selected?'selected':'')+'>'+m+'</option>').join('');
}
function lobby() {
  if (state.room) {
    return title('EN LIGNE','Salon '+esc(state.room),'Partage ce code avec ton ami.')+notice()+
      '<section class="panel form"><div class="code">'+esc(state.room)+'</div>'+
      '<button class="primary" data-action="copy">Copier le code</button>'+
      (!state.socket?'<button class="secondary" data-action="resume">Se reconnecter</button>':'<p class="muted">En attente du second joueur…</p>')+
      '<button class="danger" data-action="leave">Quitter le salon</button></section>';
  }
  return title('MULTIJOUEUR','Jouer en ligne','Retrouve un ami avec un code de salon.')+notice()+
    '<form class="panel form" id="online-form"><label>Ton nom<input name="name" maxlength="30" placeholder="Ton pseudo" value="'+esc(clubProfile.name)+'" required></label>'+
    '<label>Ton club<select name="club">'+footballOptions(clubProfile.club)+'</select></label>'+
    '<label>Mode de jeu<select name="mode">'+modeOptions('501')+'</select></label>'+
    '<button class="primary" type="submit" name="action" value="create" '+(state.busy?'disabled':'')+'>Créer un salon</button>'+
    '<label>Code du salon<input name="code" maxlength="6" autocapitalize="characters" placeholder="ABC123"></label>'+
    '<button class="secondary" type="submit" name="action" value="join" '+(state.busy?'disabled':'')+'>Rejoindre</button></form>';
}
function historyPage() {
  const items=historyList();
  return title('STATISTIQUES','Historique','Tes dernières parties locales sur cet appareil.')+
    '<p class="space-bottom"><button class="primary" data-nav="stats">Statistiques détaillées</button> <button class="secondary" data-nav="leaderboard">Classement général</button></p>'+
    '<section class="panel">'+(items.length?items.map(g=>
      '<div class="history-item"><div><h3>'+esc(g.names[g.winner])+' gagne</h3><p class="muted">'+esc(g.names.join(' · '))+'</p></div>'+
      '<div><b>'+esc(g.mode)+'</b><p class="muted">'+new Date(g.date).toLocaleDateString('fr-FR')+'</p></div></div>').join(''):
      '<p class="muted">Aucune partie terminée pour le moment.</p>')+'</section>';
}
function showNextTripleDart() {
  if (state.tripleDartBusy || !state.tripleDartQueue.length) return;
  state.tripleDartBusy = true;
  state.tripleDartAnimation = state.tripleDartQueue.shift();
  render();
  setTimeout(() => {
    state.tripleDartBusy = false;
    state.tripleDartAnimation = 0;
    render();
    if (state.tripleDartQueue.length) showNextTripleDart();
    else if (state.tripleCelebrationPending) {
      const count = state.tripleCelebrationPending;
      state.tripleCelebrationPending = 0;
      showTripleCelebration(count);
    }
  }, 760);
}
function showTripleDartAnimation(index) {
  if (!tripleAnimationsEnabled) return;
  state.tripleDartQueue.push(Math.min(3, index));
  showNextTripleDart();
}
function showTripleCelebration(count) {
  if (!count || !tripleAnimationsEnabled) return;
  if (state.tripleDartBusy || state.tripleDartQueue.length) {
    state.tripleCelebrationPending = count;
    return;
  }
  state.tripleCelebration = count;
  render();
  setTimeout(() => { if (state.tripleCelebration === count) { state.tripleCelebration = 0; render(); } }, 2600);
}
function tripleCelebrationMarkup() {
  if (state.tripleDartBusy) return '<div class="triple-dart-impact triple-dart-' + state.tripleDartAnimation + '" role="status" aria-live="polite"><span class="triple-target">🎯</span><span class="triple-dart-flight">➤</span><strong>' + (state.tripleDartAnimation===1?'PREMIER TRIPLE !':state.tripleDartAnimation===2?'DEUXIÈME TRIPLE !':'TROISIÈME TRIPLE !') + '</strong></div>';
  const count=state.tripleCelebration;
  if (!count) return '';
  const labels=['','TRIPLE !','DOUBLE TRIPLE !','TRIPLE TRIPLE !'];
  const icons=count===3?'🎯 🎯 🎯':count===2?'🎯 🎯':'🎯';
  return '<div class="triple-celebration triple-level-'+count+'" role="status" aria-live="polite"><div class="triple-burst">'+icons+'</div><strong>'+labels[count]+'</strong><span>'+(count===3?'INCROYABLE !':count===2?'SUPERBE VOLÉE !':'BIEN JOUÉ !')+'</span></div>';
}
function gamePage() {
  const g=state.game;
  if (!g) return lobby();
  const canPlay=g.winner==null && !clubBotTurn(g) && (!state.online || (state.ready && state.seat===g.player && !state.pending));
  const turn=Array.isArray(g.turn)?g.turn:[];
  const status=g.winner===-1?'Égalité':g.winner!=null ? esc(g.names[g.winner])+' gagne !' :
    state.online && !state.ready ? 'En attente des deux joueurs' : 'Tour de '+esc(g.teams?matchThrower(g)+' · '+g.names[g.player]:g.names[g.player]);
  return tripleCelebrationMarkup()+'<div class="section-head"><div><div class="eyebrow">'+(state.online?'SALON '+esc(state.room):'JEU LOCAL')+'</div><h2>'+esc(g.mode==='Cricket'?({standard:'Cricket classique','cut-throat':'Cut-Throat Cricket','no-score':'Cricket sans points'}[g.cricketVariant||'standard']):g.mode)+'</h2></div>'+
    '<button class="secondary" data-action="leave">Quitter</button></div>'+notice()+
    '<div class="game-layout"><div class="board-wrap">'+checkoutAssistant(g)+board(canPlay)+'</div><div>'+
    scoreCards(g)+'<div class="turn">'+status+'</div>'+(g.mode==='Autour du monde'?'<div class="turn game-target-hint">Cible à toucher : '+(g.progress[g.player]>=20?'Bull':g.progress[g.player]+1)+'</div>':g.mode==='Killer'?'<div class="turn game-target-hint">'+(g.killerActive[g.player]?'Tu es Killer : vise les doubles des adversaires.':'Vise le double '+g.killerTargets[g.player]+' ('+g.killerMarks[g.player]+'/3) pour devenir Killer.')+'</div>':clubHint(g))+
    '<p class="muted">'+(turn.length?esc(turn.join(' · ')):'Sélectionne un secteur sur la cible.')+'</p>'+cricketTable(g)+
    '<div class="controls">'+totalEntry(g,canPlay)+'<div class="panel"><h3>Saisie rapide</h3><p class="muted">Choisis le multiplicateur puis le numéro.</p>'+
    '<div class="seg">'+[1,2,3].map(m=>'<button data-action="mult" data-value="'+m+'" class="'+(state.multiplier===m?'active':'')+'">'+
    ['Simple','Double','Triple'][m-1]+'</button>').join('')+'</div><div class="numbers">'+
    Array.from({length:20},(_,i)=>'<button data-action="hit" data-n="'+(i+1)+'" '+(!canPlay?'disabled':'')+'>'+(i+1)+'</button>').join('')+
    '<button data-action="bull" '+(!canPlay || state.multiplier===3?'disabled':'')+'>Bull</button>'+
    '<button data-action="miss" '+(!canPlay?'disabled':'')+'>Raté</button></div></div>'+
    '<button class="secondary" data-action="camera" '+(!canPlay?'disabled':'')+'>📷 Score par caméra</button>'+
    (!state.online?'<button class="secondary" data-action="undo" '+(!state.undo.length?'disabled':'')+'>Annuler le dernier coup</button>':'')+
    (state.online && !state.socket?'<button class="secondary" data-action="resume">Se reconnecter</button>':'')+
    (g.winner!=null && g.match?'<button class="primary" data-local="rematch">Revanche</button>':'')+
    (g.winner!=null?'<button class="secondary" data-action="leave">Terminer</button>':'')+'</div></div></div>';
}
function render() {
  app.innerHTML=state.page==='home'?home():state.page==='games'?gamesPage():state.page==='settings'?settingsPage():state.page==='setup'?setup():state.page==='history'?historyPage():
    state.page==='online'?lobby():state.page==='library'?clubLibrary():state.page==='training'?clubTrainingPage():state.page==='stats'?clubStats():state.page==='leaderboard'?clubLeaderboard():state.page==='clubspace'?clubClubSpace():state.page==='clubplayers'?clubPlayersPage():state.page==='playerdetail'?clubPlayerDetail():state.page==='tournaments'?clubTournamentPage():
    state.page==='profile'?footballProfilePage():gamePage();
  document.querySelectorAll('.bottom button').forEach(b=>b.classList.toggle('active',
    b.dataset.nav===(state.page==='game'?(state.online?'online':'home'):state.page)));
}
function localHit(n,m) {
  const g=state.game;
  if (!g || g.winner!=null) return;
  if(g.practice) {clubPracticeHit(n,m); return;}
  const before=clone(g), startScore=g.turn.length?g.startScore:g.scores[g.player];
  const thrown=g.player;
  pushUndo(g);
  if (m===3) {
    state.tripleDartsThisTurn = Math.min(3, state.tripleDartsThisTurn + 1);
    showTripleDartAnimation(state.tripleDartsThisTurn);
  }
  matchHit(g,n,m,hitLabel(n,m));
  if (g.tripleEvent && g.tripleEvent !== before.tripleEvent) {
    showTripleCelebration(g.lastTripleCount);
    state.tripleDartsThisTurn = 0;
  } else if (!g.turn.length) state.tripleDartsThisTurn = 0;
  g.startScoreSpoken=g.notice==='Tour annulé'?'Tour annulé':startScore-g.scores[thrown];
  afterLocalTurn(g,before);
}
function play(n,m) {
  if (state.page!=='game' || !state.game) return;
  if(clubBotTurn(state.game)) return;
  if (!state.online) {localHit(n,m); return;}
  if (!state.socket || !state.ready || state.game.player!==state.seat || state.game.winner!=null || state.pending) return;
  state.pending=true; state.socket.send(JSON.stringify({type:'hit',number:n,multiplier:m})); render();
}
function serverUrl() {
  if (location.host==='appassets.androidplatform.net') return 'wss://dartscore-render.onrender.com';
  if (location.protocol==='https:') return 'wss://'+location.host;
  if (location.protocol==='http:' && ['localhost','127.0.0.1'].includes(location.hostname)) return 'ws://'+location.host;
  return 'wss://dartscore-render.onrender.com';
}
function connect(action,details={}) {
  if (state.busy) return;
  state.busy=true; state.message='Connexion au serveur… Le premier démarrage peut prendre une minute.'; render();
  let socket;
  try { socket=new WebSocket(serverUrl()); } catch (_) { state.busy=false; state.message='Connexion impossible.'; render(); return; }
  state.socket=socket;
  const timer=setTimeout(()=>{if(state.socket===socket && state.busy) socket.close();},75000);
  socket.onopen=()=>socket.send(JSON.stringify({type:action,...details,code:action==='resume'?state.room:details.code,token:state.token}));
  socket.onmessage=event=>{
    if (state.socket!==socket) return;
    let m; try {m=JSON.parse(event.data);} catch (_) {return;}
    if (m.type==='welcome') {
      clearTimeout(timer); state.busy=false; state.room=m.code; state.seat=m.seat; state.token=m.token; state.message='';
      try { sessionStorage.setItem(ONLINE_SESSION_KEY,JSON.stringify({room:m.code,token:m.token})); } catch (_) {}
    } else if (m.type==='state') {
      const previousTripleEvent=state.game?.tripleEvent;
      state.game=m.match;
      if (m.match?.tripleEvent && m.match.tripleEvent !== previousTripleEvent) showTripleCelebration(m.match.lastTripleCount); state.ready=m.ready; state.online=true; state.pending=false;
      state.busy=false; state.message=m.match.notice||''; state.page=state.ready || state.page==='game' || state.game.winner!=null ? 'game' : 'online';
    } else if (m.type==='error') {
      state.message=m.message; state.pending=false;
      if (state.busy) {state.busy=false; state.socket=null; socket.close(); clearTimeout(timer);}
    } else if (m.type==='closed') {
      state.message=m.message; resetOnline();
    }
    render();
  };
  socket.onerror=()=>{};
  socket.onclose=()=>{
    clearTimeout(timer);
    if (state.socket!==socket) return;
    state.socket=null; state.busy=false; state.ready=false; state.pending=false;
    state.message='Connexion interrompue. Tu peux te reconnecter.'; render();
  };
}
function resetOnline() {
  const socket=state.socket; state.socket=null;
  if (socket) socket.close();
  state.room=null; state.seat=null; state.token=null; state.ready=false; state.busy=false; state.pending=false;
  try { sessionStorage.removeItem(ONLINE_SESSION_KEY); } catch (_) {}
  state.online=false; state.game=null; state.page='home'; state.undo=[];
}
function leave() {
  if (state.online && state.room) {
    if (state.game && state.game.winner==null && !confirm('Quitter ce salon pour les deux joueurs ?')) return false;
    if (state.socket && state.socket.readyState===WebSocket.OPEN) state.socket.send(JSON.stringify({type:'leave'}));
    const socket=state.socket; state.socket=null;
    if (socket) setTimeout(()=>socket.close(),250);
    resetOnline();
  } else {
    if (state.page==='game' && state.game && state.game.winner==null && !confirm('Quitter cette partie locale ?')) return false;
    state.game=null; state.undo=[]; state.page='home';
  }
  state.message=''; return true;
}
function navigate(page) {
  if (page===state.page) return;
  if (state.busy && state.socket) {
    const socket=state.socket; state.socket=null; state.busy=false; socket.close();
  }
  if ((state.page==='game' || state.room) && !leave()) return;
  state.page=page; state.message=''; render();
}
window.DartScoreNavigate = navigate;
document.addEventListener('submit',event=>{
  event.preventDefault();
  if (event.target.id==='local-form') startLocal(event.target);
  if(event.target.id==='club-player-profile-form') {
    const f=new FormData(event.target),player=String(event.target.dataset.player||'').trim();
    if(player){const key=player.toLocaleLowerCase('fr');let profiles={};try{profiles=JSON.parse(localStorage.getItem('dartClubPlayerProfiles')||'{}')||{};}catch(_){}
      const photo=String(f.get('photo')||'');
      profiles[key]={nickname:String(f.get('nickname')||'').trim().slice(0,30),bio:String(f.get('bio')||'').trim().slice(0,240),photo:photo.startsWith('data:image/jpeg;base64,')||photo.startsWith('data:image/png;base64,')||photo.startsWith('data:image/webp;base64,')?photo.slice(0,350000):''};
      try{localStorage.setItem('dartClubPlayerProfiles',JSON.stringify(profiles));}catch(_){alert('Espace de stockage insuffisant pour enregistrer la photo.');}render();}
  }
  if(event.target.id==='club-match-score-form') {
    const form=event.target, data=new FormData(form), id=form.dataset.match;
    const score1=Number(data.get('score1')), score2=Number(data.get('score2'));
    if(!Number.isInteger(score1)||!Number.isInteger(score2)||score1<0||score2<0||score1>999||score2>999) {alert('Entre deux scores valides entre 0 et 999.');return;}
    const match=clubTournamentMatches.find(x=>x.id===id);
    const client=window.DartScoreAuth?.getClient?.();
    if(!client||!match) {alert('Match introuvable ou connexion expirée.');return;}
    const winner=score1>score2?match.player1:score2>score1?match.player2:'Égalité';
    const button=form.querySelector('button[type="submit"]');if(button)button.disabled=true;
    client.from('club_tournament_matches').update({score1,score2,status:'completed',winner}).eq('id',id)
      .then(async({error})=>{
        if(error) throw error;
        if(match.player2!=='BYE') {
          const tournament=clubTournaments.find(t=>t.id===match.tournament_id);
          let winnerName='';
          if(tournament?.format==='Élimination directe' && Array.isArray(tournament.players) && tournament.players.length===2) {
            winnerName=winner;
          } else {
            const {data:allMatches,error:loadError}=await client.from('club_tournament_matches')
              .select('round_number,status,winner').eq('tournament_id',match.tournament_id);
            if(loadError) throw loadError;
            const latestRound=Math.max(...(allMatches||[]).map(x=>Number(x.round_number)||1));
            const finalRound=(allMatches||[]).filter(x=>Number(x.round_number)===latestRound);
            const winners=[...new Set(finalRound.map(x=>String(x.winner||'').trim()).filter(x=>x&&x!=='Égalité'))];
            if(finalRound.length && finalRound.every(x=>x.status==='completed') && winners.length===1) winnerName=winners[0];
          }
          if(winnerName) {
            const {data:finished,error:finishError}=await client.from('club_tournaments')
              .update({status:'completed',winner:winnerName}).eq('id',match.tournament_id).select('id,status,winner');
            if(finishError) throw finishError;
            if(!finished?.length) throw new Error('Le score est enregistré, mais le tournoi n’a pas pu être clôturé.');
          }
        }
        clubTournamentStatus='idle';clubLoadTournaments();
      })
      .catch(error=>{alert('Impossible de finaliser le match : '+(error.message||'erreur'));if(button)button.disabled=false;});
  }
  if(event.target.id==='club-tournament-form') {
    const form=event.target, data=new FormData(form);
    const name=String(data.get('name')||'').trim().slice(0,60);
    const date=String(data.get('date')||'');
    const format=String(data.get('format')||'Amical');
    const players=[...new Set(String(data.get('players')||'').split(/[\n,;]+/).map(x=>x.trim()).filter(Boolean).map(x=>x.slice(0,30)))].slice(0,64);
    if(!name || !date || !players.length) {alert('Indique le nom, la date et au moins un joueur.');return;}
    const client=window.DartScoreAuth?.getClient?.();
    const user=window.DartScoreAuth?.getUser?.();
    if(!client || !user) {alert('Connecte-toi pour créer un tournoi.');return;}
    const submit=form.querySelector('button[type="submit"]'); if(submit) submit.disabled=true;
    client.from('club_tournaments').insert({created_by:user.id,name,tournament_date:date,format,players,status:'planned'})
      .then(({error})=>{if(error) throw error; clubTournamentCreateOpen=false; clubTournamentSelectedId=''; clubTournamentStatus='idle'; clubLoadTournaments();})
      .catch(error=>{alert('Impossible de créer le tournoi : '+(error.message||'erreur'));if(submit)submit.disabled=false;});
  }
  if(event.target.id==='football-profile') {
    const f=new FormData(event.target);
    const custom={name:String(f.get('customName')||'').trim().slice(0,50),a:f.get('customA'),b:f.get('customB')};
    if(f.get('club')==='custom' && !custom.name) {alert('Indique le nom de ton club.'); return;}
    clubProfile={name:String(f.get('name')||'').trim().slice(0,30),
      bio:String(f.get('bio')||'').trim().slice(0,240),
      club:f.get('club')==='custom'?'custom':footballClub(f.get('club'))?f.get('club'):'',
      custom:f.get('club')==='custom'?custom:clubProfile.custom,
      photo:(/^https:\/\//i.test(String(f.get('photo')||'').trim())||/^data:image\/(jpeg|png|webp);base64,/i.test(String(f.get('photo')||'')))?String(f.get('photo')).slice(0,350000):''};
    try {localStorage.setItem('dartFootballProfile',JSON.stringify(clubProfile));} catch (_) {}
    state.page='home'; render();
  }
  if (event.target.id==='online-form') {
    const f=new FormData(event.target), action=event.submitter?.value||'create', name=String(f.get('name')).trim(),
      code=String(f.get('code')).trim().toUpperCase();
    if (!name || (action==='join' && code.length!==6)) {state.message='Indique ton nom et un code de six caractères pour rejoindre.'; render(); return;}
    connect(action,{name,mode:f.get('mode'),code,club:f.get('club'),
      clubDetails:f.get('club')==='custom'?clubProfile.custom:null});
  }
});
document.addEventListener('click',async event=>{
  const hit=event.target.closest('[data-hit]');
  if (hit) {const [n,m]=hit.dataset.hit.split(',').map(Number); play(n,m); return;}
  const nav=event.target.closest('[data-nav]');
  if (nav) {navigate(nav.dataset.nav); return;}
  if (event.target.closest('#brand')) {navigate('home'); return;}
  const b=event.target.closest('[data-action]'); if (!b || b.disabled) return;
  switch (b.dataset.action) {
    case 'tournament-create-toggle': clubTournamentCreateOpen=!clubTournamentCreateOpen; clubTournamentSelectedId=''; render(); break;
    case 'tournament-open': clubTournamentSelectedId=b.dataset.id||''; clubTournamentTab='overview'; render(); break;
    case 'tournament-back': clubTournamentSelectedId=''; render(); break;
    case 'tournament-tab': if(['overview','matches','ranking'].includes(b.dataset.tab)){clubTournamentTab=b.dataset.tab;render();} break;
    case 'toggle-triple-animations':
      tripleAnimationsEnabled = !tripleAnimationsEnabled;
      try { localStorage.setItem('dartScoreTripleAnimations', tripleAnimationsEnabled ? 'on' : 'off'); } catch (_) {}
      state.tripleDartQueue=[]; state.tripleDartBusy=false; state.tripleDartAnimation=0; state.tripleCelebration=0; state.tripleCelebrationPending=0;
      render(); break;
    case 'setup': state.mode=b.dataset.mode; setupData.opponent='human'; state.page='setup'; state.message=''; render(); break;
    case 'mult': state.multiplier=Number(b.dataset.value); render(); break;
    case 'hit': play(Number(b.dataset.n),state.multiplier); break;
    case 'bull': play(25,state.multiplier); break;
    case 'miss': play(0,1); break;
    case 'camera': openCamera(); break;
    case 'undo':
      if (state.undo.length) {
        if(state.game?.winner!=null) clubForget(state.game.recordId);
        state.game=state.undo.pop(); state.message=''; render(); clubScheduleBot();
      } break;
    case 'practice': clubStartPractice(b.dataset.mode); break;
    case 'bot': state.mode='501'; setupData.opponent='bot'; state.page='setup'; render(); break;
    case 'voice': clubToggleVoice(); render(); break;
    case 'leaderboard-refresh': clubCloudLeaderboardStatus='idle'; clubLoadCloudLeaderboard(); break;
    case 'clubspace-refresh': clubCloudLeaderboardStatus='idle'; clubLoadCloudLeaderboard(); break;
    case 'player-detail': clubSelectedPlayer=b.dataset.player||''; state.page='playerdetail'; render(); break;
    case 'tournament-generate': {
      const tournament=clubTournaments.find(t=>t.id===b.dataset.id);
      if(!tournament) break;
      const players=[...new Set((tournament.players||[]).map(x=>String(x).trim()).filter(Boolean))];
      if(players.length<2) {alert('Il faut au moins deux joueurs pour générer les matchs.');break;}
      if(clubTournamentMatches.some(m=>m.tournament_id===tournament.id)) {alert('Les matchs de ce tournoi sont déjà générés.');break;}
      const client=window.DartScoreAuth?.getClient?.();
      if(!client||!clubTournamentUserId) {alert('Connecte-toi pour générer les matchs.');break;}
      const fixtures=[];
      if(tournament.format==='Élimination directe') {
        for(let i=0;i<players.length;i+=2) {
          const p1=players[i],p2=players[i+1]||'BYE',bye=p2==='BYE';
          fixtures.push({tournament_id:tournament.id,created_by:clubTournamentUserId,round_number:1,match_number:fixtures.length+1,player1:p1,player2:p2,score1:0,score2:0,status:bye?'completed':'planned',winner:bye?p1:''});
        }
      } else {
        for(let i=0;i<players.length;i++) for(let j=i+1;j<players.length;j++)
          fixtures.push({tournament_id:tournament.id,created_by:clubTournamentUserId,round_number:1,match_number:fixtures.length+1,player1:players[i],player2:players[j],score1:0,score2:0,status:'planned',winner:''});
      }
      b.disabled=true;
      client.from('club_tournament_matches').insert(fixtures)
        .then(({error})=>{if(error)throw error;clubTournamentStatus='idle';clubLoadTournaments();})
        .catch(error=>{alert('Impossible de générer les matchs : '+(error.message||'erreur'));b.disabled=false;});
      break;
    }
    case 'tournament-next-round': {
      const tournament=clubTournaments.find(t=>t.id===b.dataset.id);
      if(!tournament || tournament.format!=='Élimination directe') {alert('Tournoi introuvable. Actualise la page.');break;}
      const all=clubTournamentMatches.filter(m=>m.tournament_id===tournament.id);
      const round=Math.max(...all.map(m=>Number(m.round_number)||1));
      const current=all.filter(m=>Number(m.round_number)===round);
      if(!current.length || current.some(m=>m.status!=='completed')) {alert('Termine tous les matchs du tour en cours.');break;}
      const winners=[...new Set(current.map(m=>String(m.winner||'').trim()).filter(w=>w && w!=='Égalité'))];
      const client=window.DartScoreAuth?.getClient?.();
      if(!client) {alert('Connexion expirée. Reconnecte-toi puis actualise le tournoi.');break;}
      b.disabled=true;
      if(winners.length===1) {
        let finished=false;
        const timeout=setTimeout(()=>{
          if(finished) return;
          finished=true;
          alert('La sauvegarde ne répond pas. Vérifie ta connexion internet puis réessaie.');
          b.disabled=false;
        },12000);
        client.from('club_tournaments').update({status:'completed',winner:winners[0]}).eq('id',tournament.id).select('id,status,winner')
          .then(({data,error})=>{
            if(finished) return;
            finished=true; clearTimeout(timeout);
            if(error) throw error;
            if(!data || !data.length) throw new Error('Aucun tournoi modifié. Vérifie les droits Supabase.');
            const saved=data[0];
            clubTournaments=clubTournaments.map(t=>t.id===saved.id?{...t,status:'completed',winner:saved.winner||winners[0]}:t);
            clubTournamentStatus='ready';
            render();
            clubLoadTournaments();
          })
          .catch(error=>{
            clearTimeout(timeout);
            alert('Impossible de terminer le tournoi : '+(error.message||'erreur'));
            b.disabled=false;
          });
        break;
      }
      if(winners.length<2) {alert('Aucun vainqueur valide trouvé dans le dernier tour.');b.disabled=false;break;}
      if(!clubTournamentUserId) {alert('Identifiant du créateur introuvable. Actualise le tournoi.');b.disabled=false;break;}
      const fixtures=[];
      for(let i=0;i<winners.length;i+=2) {
        const p1=winners[i],p2=winners[i+1]||'BYE',bye=p2==='BYE';
        fixtures.push({tournament_id:tournament.id,created_by:clubTournamentUserId,round_number:round+1,match_number:fixtures.length+1,player1:p1,player2:p2,score1:0,score2:0,status:bye?'completed':'planned',winner:bye?p1:''});
      }
      client.from('club_tournament_matches').insert(fixtures)
        .then(({error})=>{if(error)throw error;clubTournamentStatus='idle';clubLoadTournaments();})
        .catch(error=>{alert('Impossible de générer le tour suivant : '+(error.message||'erreur'));b.disabled=false;});
      break;
    }
    case 'tournament-refresh': clubTournamentStatus='idle'; clubLoadTournaments(); break;
    case 'tournament-status': {
      const client=window.DartScoreAuth?.getClient?.(), id=b.dataset.id, status=b.dataset.status;
      if(client && id && ['in_progress','completed'].includes(status)) {
        b.disabled=true;
        client.from('club_tournaments').update({status}).eq('id',id)
          .then(({error})=>{if(error) throw error;clubTournamentStatus='idle';clubLoadTournaments();})
          .catch(error=>alert('Impossible de modifier le tournoi : '+(error.message||'erreur')));
      }
      break;
    }
    case 'leaderboard-wins': clubLeaderboardSort='wins'; render(); break;
    case 'leaderboard-average': clubLeaderboardSort='average'; render(); break;
    case 'leaderboard-consistency': clubLeaderboardSort='consistency'; render(); break;
    case 'leave': if (leave()) render(); break;
    case 'resume': connect('resume'); break;
    case 'copy':
      try {await navigator.clipboard.writeText(state.room); state.message='Code copié.';}
      catch (_) {prompt('Code du salon',state.room);}
      render(); break;
  }
});
render();
if ('serviceWorker' in navigator && location.protocol==='https:' && location.host!=='appassets.androidplatform.net') {
  navigator.serviceWorker.register('/sw.js').catch(()=>{});
}
