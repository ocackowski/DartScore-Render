const app = document.getElementById('app');
const sectors = [20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
const cricket = [20,19,18,17,16,15,25];
const state = {
  page:'home', mode:'501', game:null, online:false, room:null, seat:null, token:null,
  socket:null, ready:false, busy:false, message:'', multiplier:1, undo:[], pending:false
};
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
function home() {
  return '<section class="hero"><div><div class="eyebrow">DART SCORE CLUB</div><h1>À toi de jouer.</h1>'+
    '<p>Compte tes points, retrouve tes amis et garde le rythme du match.</p>'+
    '<button class="primary" data-action="setup" data-mode="501">Nouvelle partie</button></div>'+
    '<div class="hero-art">'+board(false)+'</div></section>'+
    '<section class="panel feature"><div><div class="eyebrow">PROFIL JOUEUR</div><h3>'+esc(clubProfile.name||'Mon profil')+'</h3>'+
    (footballLabel(clubProfile.club)||'<p class="muted">Choisis ton club de football.</p>')+'</div>'+
    '<button class="secondary" data-nav="profile">Mon club</button></section>'+
    '<div class="section-head"><div><div class="eyebrow">JEU LOCAL</div><h2>Choisir un mode</h2></div></div>'+
    '<section class="cards">'+['501','301','Cricket'].map((m,i)=>
      '<button class="mode" data-action="setup" data-mode="'+m+'"><span class="badge">'+['01','02','C'][i]+'</span><h3>'+m+'</h3><p>'+
      ['Le grand classique','Une partie rapide','Ferme les secteurs'][i]+'</p></button>').join('')+'</section>'+
    '<section class="panel feature"><div><div class="eyebrow">BIBLIOTHÈQUE</div><h3>Jeux et entraînements</h3><p class="muted">Modes supplémentaires, bot et voix.</p></div>'+
    '<button class="primary" data-nav="library">Explorer</button></section>'+
    '<section class="panel feature"><div><div class="eyebrow">MULTIJOUEUR</div><h3>Jouer avec un ami</h3><p class="muted">Crée un salon et partage le code.</p></div>'+
    '<button class="secondary" data-nav="online">En ligne</button></section>';
}
function title(kicker,heading,detail) {
  return '<div class="page-title"><div class="eyebrow">'+kicker+'</div><h1>'+heading+'</h1><p class="muted">'+detail+'</p></div>';
}
function modeOptions(selected) {
  return ['501','301','701','Cricket'].map(m=>'<option '+(m===selected?'selected':'')+'>'+m+'</option>').join('');
}
function setup() {
  return title('JEU LOCAL','Nouvelle partie','Configure les deux joueurs.')+
    '<form class="panel form" id="local-form"><label>Mode de jeu<select name="mode">'+modeOptions(state.mode)+'</select></label>'+
    '<label>Premier joueur<input name="first" maxlength="30" value="'+esc(clubProfile.name||'Joueur 1')+'" required></label>'+
    '<label>Club du premier joueur<select name="firstClub">'+footballOptions(clubProfile.club)+'</select></label>'+
    '<label>Second joueur<input name="second" maxlength="30" value="Joueur 2" required></label>'+
    '<label>Club du second joueur<select name="secondClub">'+footballOptions()+'</select></label>'+
    '<label>Adversaire<select name="opponent"><option value="human" '+(!state.setupBot?'selected':'')+'>Joueur sur cet appareil</option><option value="bot" '+(state.setupBot?'selected':'')+'>Adversaire virtuel</option></select></label>'+
    '<label>Niveau du bot<select name="level">'+[1,2,3,4,5].map(n=>'<option '+(n===2?'selected':'')+'>'+n+'</option>').join('')+'</select></label>'+
    '<button class="primary" type="submit">Commencer</button><button class="secondary" type="button" data-nav="home">Retour</button></form>';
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
    '<p class="space-bottom"><button class="primary" data-nav="stats">Statistiques détaillées</button></p>'+
    '<section class="panel">'+(items.length?items.map(g=>
      '<div class="history-item"><div><h3>'+esc(g.names[g.winner])+' gagne</h3><p class="muted">'+esc(g.names.join(' · '))+'</p></div>'+
      '<div><b>'+esc(g.mode)+'</b><p class="muted">'+new Date(g.date).toLocaleDateString('fr-FR')+'</p></div></div>').join(''):
      '<p class="muted">Aucune partie terminée pour le moment.</p>')+'</section>';
}
function gamePage() {
  const g=state.game;
  if (!g) return lobby();
  const canPlay=g.winner==null && !clubBotTurn(g) && (!state.online || (state.ready && state.seat===g.player && !state.pending));
  const turn=Array.isArray(g.turn)?g.turn:[];
  const status=g.winner===-1?'Égalité':g.winner!=null ? esc(g.names[g.winner])+' gagne !' :
    state.online && !state.ready ? 'En attente des deux joueurs' : 'Tour de '+esc(g.names[g.player]);
  const scores=g.names.map((n,i)=>'<div class="score '+(g.player===i?'active':'')+'"><span>'+esc(n)+'</span>'+
    '<strong>'+esc(g.scores[i])+'</strong>'+footballLabel(g.clubs?.[i],g.clubDetails?.[i]||null)+'</div>').join('');
  const marks=g.mode==='Cricket' ? '<div class="cricket">'+cricket.map((n,i)=>
    '<div><b>'+n+'</b><br>'+esc(g.marks[0][i])+' / '+esc(g.marks[1][i])+'</div>').join('')+'</div>' : '';
  return '<div class="section-head"><div><div class="eyebrow">'+(state.online?'SALON '+esc(state.room):'JEU LOCAL')+'</div><h2>'+esc(g.mode)+'</h2></div>'+
    '<button class="secondary" data-action="leave">Quitter</button></div>'+notice()+
    '<div class="game-layout"><div class="board-wrap">'+board(canPlay)+'</div><div>'+
    '<div class="scores">'+scores+'</div><div class="turn">'+status+'</div>'+clubHint(g)+
    '<p class="muted">'+(turn.length?esc(turn.join(' · ')):'Sélectionne un secteur sur la cible.')+'</p>'+marks+
    '<div class="controls"><div class="panel"><h3>Saisie rapide</h3><p class="muted">Choisis le multiplicateur puis le numéro.</p>'+
    '<div class="seg">'+[1,2,3].map(m=>'<button data-action="mult" data-value="'+m+'" class="'+(state.multiplier===m?'active':'')+'">'+
    ['Simple','Double','Triple'][m-1]+'</button>').join('')+'</div><div class="numbers">'+
    Array.from({length:20},(_,i)=>'<button data-action="hit" data-n="'+(i+1)+'" '+(!canPlay?'disabled':'')+'>'+(i+1)+'</button>').join('')+
    '<button data-action="bull" '+(!canPlay || state.multiplier===3?'disabled':'')+'>Bull</button>'+
    '<button data-action="miss" '+(!canPlay?'disabled':'')+'>Raté</button></div></div>'+
    '<button class="secondary" data-action="camera" '+(!canPlay?'disabled':'')+'>📷 Score par caméra</button>'+
    (!state.online?'<button class="secondary" data-action="undo" '+(!state.undo.length?'disabled':'')+'>Annuler le dernier coup</button>':'')+
    (state.online && !state.socket?'<button class="secondary" data-action="resume">Se reconnecter</button>':'')+
    (g.winner!=null?'<button class="primary" data-action="leave">Terminer</button>':'')+'</div></div></div>';
}
function render() {
  app.innerHTML=state.page==='home'?home():state.page==='setup'?setup():state.page==='history'?historyPage():
    state.page==='online'?lobby():state.page==='library'?clubLibrary():state.page==='stats'?clubStats():
    state.page==='profile'?footballProfilePage():gamePage();
  document.querySelectorAll('.bottom button').forEach(b=>b.classList.toggle('active',
    b.dataset.nav===(state.page==='game'?(state.online?'online':'home'):state.page)));
}
function startLocal(form) {
  const data=new FormData(form), mode=data.get('mode');
  state.game={mode,names:[String(data.get('first')).trim()||'Joueur 1',String(data.get('second')).trim()||'Joueur 2'],
    scores:mode==='Cricket'?[0,0]:[Number(mode),Number(mode)],marks:[Array(7).fill(0),Array(7).fill(0)],
    player:0,winner:null,turn:[],last:[],notice:null,startScore:0};
  state.game.bot=data.get('opponent')==='bot'?Number(data.get('level')):0;
  state.game.clubs=[data.get('firstClub')||'',state.game.bot?'':data.get('secondClub')||''];
  state.game.clubDetails=state.game.clubs.map(id=>id==='custom'?clubProfile.custom:null);
  state.setupBot=false;
  if(state.game.bot) state.game.names[1]='Adversaire virtuel';
  state.game.hits=[[],[]];
  state.online=false; state.undo=[]; state.message=''; state.page='game'; state.multiplier=1; render();
}
function localHit(n,m) {
  const g=state.game;
  if (!g || g.winner!=null) return;
  if(g.practice) {clubPracticeHit(n,m); return;}
  state.undo.push(clone(g));
  if(g.hits) g.hits[g.player].push([n,m]);
  if (!g.turn.length) g.startScore=g.scores[g.player];
  g.notice=null; g.turn.push(hitLabel(n,m));
  const end=()=>{g.last=g.turn; g.turn=[]; g.player=1-g.player;};
  if (g.mode==='Cricket') {
    const i=cricket.indexOf(n), p=g.player;
    if (i>=0) {
      const sum=g.marks[p][i]+m;
      g.marks[p][i]=Math.min(3,sum);
      if (g.marks[1-p][i]<3 && sum>3) g.scores[p]+=(sum-3)*n;
    }
    if (g.marks[p].every(v=>v===3) && (g.scores[p]>=g.scores[1-p] || g.marks[1-p].every(v=>v===3)))
      g.winner=g.scores[p]>=g.scores[1-p]?p:1-p;
  } else {
    const left=g.scores[g.player]-n*m;
    if (left<0 || left===1 || (left===0 && m!==2)) {
      g.scores[g.player]=g.startScore; g.notice='Tour annulé'; end();
    } else {
      g.scores[g.player]=left;
      if (left===0) g.winner=g.player;
    }
  }
  if (g.winner==null && g.turn.length===3) end();
  if (g.winner!=null) {clubRecord(g); saveHistory(g); clubSpeak(g.names[g.winner]+' gagne');}
  else if(!g.turn.length) clubSpeak('Tour de '+g.names[g.player]);
  state.message=g.notice||''; state.multiplier=1; render();
  clubScheduleBot();
}
function play(n,m) {
  if (state.page!=='game' || !state.game) return;
  if(clubBotTurn(state.game)) return;
  if (!state.online) {localHit(n,m); return;}
  if (!state.socket || !state.ready || state.game.player!==state.seat || state.game.winner!=null || state.pending) return;
  state.pending=true; state.socket.send(JSON.stringify({type:'hit',number:n,multiplier:m})); render();
}
function serverUrl() {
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
    } else if (m.type==='state') {
      state.game=m.match; state.ready=m.ready; state.online=true; state.pending=false;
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
document.addEventListener('submit',event=>{
  event.preventDefault();
  if (event.target.id==='local-form') startLocal(event.target);
  if(event.target.id==='football-profile') {
    const f=new FormData(event.target);
    const custom={name:String(f.get('customName')||'').trim().slice(0,50),a:f.get('customA'),b:f.get('customB')};
    if(f.get('club')==='custom' && !custom.name) {alert('Indique le nom de ton club.'); return;}
    clubProfile={name:String(f.get('name')||'').trim().slice(0,30),
      club:f.get('club')==='custom'?'custom':footballClub(f.get('club'))?f.get('club'):'',
      custom:f.get('club')==='custom'?custom:clubProfile.custom};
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
    case 'setup': state.mode=b.dataset.mode; state.setupBot=false; state.page='setup'; state.message=''; render(); break;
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
    case 'bot': state.mode='501'; state.setupBot=true; state.page='setup'; render(); break;
    case 'voice': clubToggleVoice(); render(); break;
    case 'leave': if (leave()) render(); break;
    case 'resume': connect('resume'); break;
    case 'copy':
      try {await navigator.clipboard.writeText(state.room); state.message='Code copié.';}
      catch (_) {prompt('Code du salon',state.room);}
      render(); break;
  }
});
render();
if ('serviceWorker' in navigator && location.protocol==='https:') {
  navigator.serviceWorker.register('/sw.js').catch(()=>{});
}
