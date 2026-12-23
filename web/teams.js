// Football affiliations use original monogram badges.
const footballClubs=[
  ['psg','Paris Saint-Germain','France','#16366c','#d52336'],
  ['om','Olympique de Marseille','France','#54bde8','#ffffff'],
  ['ol','Olympique lyonnais','France','#18366b','#e33943'],
  ['monaco','AS Monaco','France','#d92332','#ffffff'],
  ['lille','Lille OSC','France','#d32134','#163365'],
  ['lens','RC Lens','France','#c92332','#f3ce32'],
  ['asse','AS Saint-Étienne','France','#16854a','#ffffff'],
  ['rennes','Stade rennais','France','#d42032','#20242a'],
  ['nantes','FC Nantes','France','#f3d529','#15844a'],
  ['bordeaux','Girondins de Bordeaux','France','#193d75','#ffffff'],
  ['real','Real Madrid','Espagne','#ffffff','#b6953c'],
  ['barca','FC Barcelone','Espagne','#183979','#a61b42'],
  ['atleti','Atlético de Madrid','Espagne','#d52838','#ffffff'],
  ['liverpool','Liverpool FC','Angleterre','#c9162b','#ffffff'],
  ['united','Manchester United','Angleterre','#d52030','#eab923'],
  ['city','Manchester City','Angleterre','#72bce7','#ffffff'],
  ['arsenal','Arsenal FC','Angleterre','#d52030','#ffffff'],
  ['chelsea','Chelsea FC','Angleterre','#17428b','#ffffff'],
  ['bayern','Bayern Munich','Allemagne','#d62035','#ffffff'],
  ['dortmund','Borussia Dortmund','Allemagne','#f4d328','#222222'],
  ['juve','Juventus','Italie','#20242a','#ffffff'],
  ['milan','AC Milan','Italie','#c92532','#20242a'],
  ['inter','Inter Milan','Italie','#164d9c','#20242a'],
  ['napoli','SSC Naples','Italie','#3d9bd5','#ffffff'],
  ['benfica','Benfica','Portugal','#d52132','#ffffff'],
  ['porto','FC Porto','Portugal','#2156a0','#ffffff'],
  ['m8','Gentle Mates','Esport','#ec69b2','#6945a5'],
  ...[
    ['angers','Angers SCO','#20242a','#ffffff'],
    ['auxerre','AJ Auxerre','#ffffff','#185ca4'],
    ['brest','Stade Brestois 29','#d52132','#ffffff'],
    ['lorient','FC Lorient','#f27922','#20242a'],
    ['havre','Le Havre AC','#7ac5ec','#18366b'],
    ['nice','OGC Nice','#d52132','#20242a'],
    ['parisfc','Paris FC','#18366b','#70b8df'],
    ['strasbourg','RC Strasbourg Alsace','#2764ad','#ffffff'],
    ['toulouse','Toulouse FC','#633d99','#ffffff'],
    ['lemans','Le Mans FC','#d52132','#f3d529'],
    ['troyes','ESTAC Troyes','#2156a0','#ffffff'],
    ['annecy','FC Annecy','#d52132','#ffffff'],
    ['boulogne','US Boulogne CO','#d52132','#20242a'],
    ['clermont','Clermont Foot 63','#d52132','#2156a0'],
    ['dijon','Dijon FCO','#d52132','#ffffff'],
    ['dunkerque','USL Dunkerque','#2057a5','#ffffff'],
    ['guingamp','EA Guingamp','#d52132','#20242a'],
    ['grenoble','Grenoble Foot 38','#2156a0','#ffffff'],
    ['laval','Stade Lavallois','#e87927','#20242a'],
    ['metz','FC Metz','#7e2446','#ffffff'],
    ['montpellier','Montpellier HSC','#e87927','#18366b'],
    ['nancy','AS Nancy Lorraine','#d52132','#ffffff'],
    ['pau','Pau FC','#f1ce32','#2156a0'],
    ['redstar','Red Star FC','#16854a','#ffffff'],
    ['reims','Stade de Reims','#d52132','#ffffff'],
    ['rodez','Rodez Aveyron Football','#d52132','#f3d529'],
    ['sochaux','FC Sochaux-Montbéliard','#f3d529','#2156a0'],
    ['amiens','Amiens SC','#20242a','#ffffff'],
    ['aubagne','SC Aubagne Air Bel','#d52132','#ffffff'],
    ['bastia','SC Bastia','#2156a0','#ffffff'],
    ['bourg','Football Bourg-en-Bresse Péronnas 01','#d52132','#20242a'],
    ['caen','SM Caen','#d52132','#2156a0'],
    ['cannes','AS Cannes','#d52132','#ffffff'],
    ['concarneau','US Concarneau','#2156a0','#ffffff'],
    ['fleury','FC Fleury 91','#d52132','#20242a'],
    ['laroche','VFC La Roche-sur-Yon','#2156a0','#ffffff'],
    ['lepuy','Le Puy-en-Velay FC','#17366b','#ffffff'],
    ['orleans','US Orléans','#d52132','#ffffff'],
    ['paris13','Paris 13 Atletico','#20242a','#ffffff'],
    ['qrm','Quevilly Rouen Métropole','#e6ce31','#d52132'],
    ['rouen','FC Rouen 1899','#d52132','#ffffff'],
    ['thionville','US Thionville Lusitanos','#d52132','#ffffff'],
    ['valenciennes','Valenciennes FC','#d52132','#ffffff'],
    ['versailles','FC Versailles','#18366b','#ffffff'],
    ['villefranche','FC Villefranche-Beaujolais','#2156a0','#ffffff']
  ].map(c=>[c[0],c[1],'France',c[2],c[3]])
];
let clubProfile={name:'',bio:'',club:'',custom:null,photo:''};
try {
  const saved=JSON.parse(localStorage.getItem('dartFootballProfile')||'{}');
  clubProfile={name:typeof saved.name==='string'?saved.name.slice(0,30):'',
    bio:typeof saved.bio==='string'?saved.bio.slice(0,240):'',
    club:footballClubs.some(c=>c[0]===saved.club)?saved.club:saved.club==='custom' && saved.custom?.name?'custom':'',
    custom:saved.custom?.name?{name:String(saved.custom.name).slice(0,50),a:saved.custom.a,b:saved.custom.b}:null,
    photo:typeof saved.photo==='string' && (/^https:\/\//i.test(saved.photo)||/^data:image\/(jpeg|png|webp);base64,/i.test(saved.photo))?saved.photo.slice(0,350000):''};
} catch (_) {}
function footballClub(id,custom=clubProfile.custom) {
  if(id==='custom' && custom?.name && /^#[0-9a-f]{6}$/i.test(custom.a) && /^#[0-9a-f]{6}$/i.test(custom.b))
    return ['custom',String(custom.name).slice(0,50),'France',custom.a,custom.b];
  return footballClubs.find(c=>c[0]===id);
}
function footballBadge(id,custom) {
  const c=footballClub(id,custom);
  if(!c) return '';
  const initials=id==='m8'?'M8':c[1].split(/[ -]+/).filter(w=>w.length>2).slice(0,3).map(w=>w[0]).join('');
  return '<span class="football-badge" style="--club-a:'+c[3]+';--club-b:'+c[4]+'" aria-label="'+esc(c[1])+'">'+esc(initials)+'</span>';
}
function footballOptions(selected='',profile=false) {
  const groups=[...new Set(footballClubs.map(c=>c[2]))];
  return '<option value="">Sans club</option>'+groups.map(country=>'<optgroup label="'+esc(country)+'">'+
    footballClubs.filter(c=>c[2]===country).map(c=>'<option value="'+c[0]+'" '+(selected===c[0]?'selected':'')+'>'+esc(c[1])+'</option>').join('')+
    '</optgroup>').join('')+(profile || clubProfile.custom?'<option value="custom" '+(selected==='custom'?'selected':'')+'>'+
      esc(clubProfile.custom?.name||'Autre club français…')+'</option>':'');
}
function footballLabel(id,custom) {
  const c=footballClub(id,custom);
  return c?'<span class="football-label">'+footballBadge(id,custom)+esc(c[1])+'</span>':'';
}
function footballProfilePage() {
  let records=[];
  try { records=JSON.parse(localStorage.getItem('dartScoreHistory')||'[]'); } catch (_) {}
  const personal=records.filter(g=>Array.isArray(g.names)&&g.names.some(n=>String(n).trim()===clubProfile.name));
  const wins=personal.filter(g=>g.names[g.winner]===clubProfile.name).length;
  const best=personal.reduce((max,g)=>Math.max(max,...(Array.isArray(g.scores)?g.scores.filter((_,i)=>g.names[i]===clubProfile.name).map(Number):[0])),0);
  const recent=personal.slice(0,5).map(g=>'<div class="history-item"><div><b>'+esc(g.mode||'Partie')+'</b><p class="muted">'+(g.date?new Date(g.date).toLocaleDateString('fr-FR'):'Date inconnue')+'</p></div><b>'+(g.names[g.winner]===clubProfile.name?'Victoire':'Partie jouée')+'</b></div>').join('');
  const photo=clubProfile.photo?'<img src="'+esc(clubProfile.photo)+'" alt="Photo de profil" style="width:76px;height:76px;border-radius:50%;object-fit:cover">':'<span class="football-badge">DS</span>';
  return title('PROFIL JOUEUR','Mon profil','Ton identité de joueur et tes performances sur cet appareil.')+
    '<section class="panel feature"><div>'+photo+'<h3>'+esc(clubProfile.name||'Ton pseudo')+'</h3>'+footballLabel(clubProfile.club)+(clubProfile.bio?'<p>'+esc(clubProfile.bio)+'</p>':'')+'</div></section>'+
    '<form class="panel form" id="football-profile">'+
    '<label>Ton pseudo<input name="name" maxlength="30" value="'+esc(clubProfile.name)+'" placeholder="Ton pseudo"></label>'+
    '<label>Présentation personnelle<textarea name="bio" maxlength="240" rows="3" placeholder="Quelques mots sur toi, ton niveau ou ton style de jeu…">'+esc(clubProfile.bio)+'</textarea><small class="muted">240 caractères maximum.</small></label>'+
    '<div class="profile-photo-editor"><label>Photo de profil</label><div id="profile-photo-preview">'+photo+'</div><input type="hidden" name="photo" value="'+esc(clubProfile.photo)+'"><label>Choisir une photo depuis ton appareil<input id="profile-photo-file" type="file" accept="image/*"></label><p class="muted">Choisis une image depuis ton téléphone ou ton ordinateur.</p></div>'+
    '<label>Rechercher un club<input type="search" id="football-search" placeholder="Exemple · Lille"></label>'+
    '<label>Club ou équipe<select name="club" id="football-select">'+footballOptions(clubProfile.club,true)+'</select></label>'+
    '<div id="football-custom" class="form" '+(clubProfile.club==='custom'?'':'hidden')+'>'+
    '<label>Nom du club local<input name="customName" maxlength="50" value="'+esc(clubProfile.custom?.name||'')+'"></label>'+
    '<div class="row"><label>Couleur principale<input type="color" name="customA" value="'+esc(clubProfile.custom?.a||'#2156a0')+'"></label>'+
    '<label>Deuxième couleur<input type="color" name="customB" value="'+esc(clubProfile.custom?.b||'#ffffff')+'"></label></div></div>'+
    '<button class="primary" type="submit">Enregistrer mon profil</button>'+
    '<p class="muted">Le pseudo, le club et la photo sont mémorisés sur cet appareil.</p></form>'+
    '<section class="panel"><h2>Mes performances</h2><div class="stat-grid">'+
    '<div class="stat"><strong>'+personal.length+'</strong><span>Parties</span></div>'+
    '<div class="stat"><strong>'+wins+'</strong><span>Victoires</span></div>'+
    '<div class="stat"><strong>'+best+'</strong><span>Meilleur score</span></div></div></section>'+
    '<div class="section-head"><h2>Mon historique récent</h2></div><section class="panel">'+(recent||'<p class="muted">Aucune partie locale enregistrée pour ce pseudo.</p>')+'</section>';
}
document.addEventListener('change',e=>{
 if(e.target.id==='club-player-photo-file'){
  const file=e.target.files?.[0];if(!file)return;
  if(!file.type.startsWith('image/')){alert('Choisis un fichier image.');e.target.value='';return;}
  if(file.size>8*1024*1024){alert('La photo doit faire moins de 8 Mo.');e.target.value='';return;}
  const reader=new FileReader();reader.onload=()=>{const img=new Image();img.onload=()=>{const scale=Math.min(1,512/Math.max(img.width,img.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);const data=canvas.toDataURL('image/jpeg',0.78),hidden=document.querySelector('#club-player-profile-form input[name="photo"]');if(hidden)hidden.value=data;const preview=document.getElementById('club-player-photo-preview');if(preview)preview.innerHTML='<img src="'+data+'" alt="Aperçu de la photo" style="width:88px;height:88px;border-radius:50%;object-fit:cover">';};img.onerror=()=>alert('Impossible de lire cette image.');img.src=String(reader.result||'');};reader.onerror=()=>alert('Impossible de charger cette photo.');reader.readAsDataURL(file);
 }
});
document.addEventListener('change',e=>{
  if(e.target.id==='profile-photo-file') {
    const file=e.target.files?.[0]; if(!file) return;
    if(!file.type.startsWith('image/')) { alert('Choisis un fichier image.'); e.target.value=''; return; }
    if(file.size>8*1024*1024) { alert('La photo doit faire moins de 8 Mo.'); e.target.value=''; return; }
    const reader=new FileReader();
    reader.onload=()=>{
      const img=new Image();
      img.onload=()=>{
        const scale=Math.min(1,512/Math.max(img.width,img.height));
        const canvas=document.createElement('canvas');
        canvas.width=Math.max(1,Math.round(img.width*scale));
        canvas.height=Math.max(1,Math.round(img.height*scale));
        canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
        const data=canvas.toDataURL('image/jpeg',0.78);
        const hidden=document.querySelector('#football-profile input[name="photo"]');
        if(hidden) hidden.value=data;
        const preview=document.getElementById('profile-photo-preview');
        if(preview) preview.innerHTML='<img src="'+data+'" alt="Aperçu de la photo" style="width:76px;height:76px;border-radius:50%;object-fit:cover">';
      };
      img.onerror=()=>alert('Impossible de lire cette image.');
      img.src=String(reader.result);
    };
    reader.readAsDataURL(file);
  } else if(e.target.id==='football-select') {
    const custom=document.getElementById('football-custom');
    if(custom) custom.hidden=e.target.value!=='custom';
    footballPreview();
  }
});
function footballPreview() {
  const form=document.getElementById('football-profile'), preview=document.getElementById('football-preview');
  if(!form || !preview) return;
  const f=new FormData(form), custom={name:String(f.get('customName')||'').trim(),a:f.get('customA'),b:f.get('customB')};
  preview.innerHTML=footballLabel(f.get('club'),custom)||'<span class="muted">Aucun club sélectionné</span>';
}
document.addEventListener('input',e=>{
  if(e.target.id==='football-search') {
    const select=document.getElementById('football-select');
    const normalize=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    const query=normalize(e.target.value.trim());
    if(select) for(const option of select.options)
      option.hidden=!!query && !!option.value && option.value!=='custom' && !normalize(option.text).includes(query);
  } else if(e.target.name==='customName' || e.target.name==='customA' || e.target.name==='customB') footballPreview();
});
