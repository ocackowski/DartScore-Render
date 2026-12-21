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
  ['porto','FC Porto','Portugal','#2156a0','#ffffff']
];
let clubProfile={name:'',club:''};
try {
  const saved=JSON.parse(localStorage.getItem('dartFootballProfile')||'{}');
  clubProfile={name:typeof saved.name==='string'?saved.name.slice(0,30):'',
    club:footballClubs.some(c=>c[0]===saved.club)?saved.club:''};
} catch (_) {}
function footballClub(id) { return footballClubs.find(c=>c[0]===id); }
function footballBadge(id) {
  const c=footballClub(id);
  if(!c) return '';
  const initials=c[1].split(/[ -]+/).filter(w=>w.length>2).slice(0,3).map(w=>w[0]).join('');
  return '<span class="football-badge" style="--club-a:'+c[3]+';--club-b:'+c[4]+'" aria-label="'+esc(c[1])+'">'+esc(initials)+'</span>';
}
function footballOptions(selected='') {
  const groups=[...new Set(footballClubs.map(c=>c[2]))];
  return '<option value="">Sans club</option>'+groups.map(country=>'<optgroup label="'+esc(country)+'">'+
    footballClubs.filter(c=>c[2]===country).map(c=>'<option value="'+c[0]+'" '+(selected===c[0]?'selected':'')+'>'+esc(c[1])+'</option>').join('')+
    '</optgroup>').join('');
}
function footballLabel(id) {
  const c=footballClub(id);
  return c?'<span class="football-label">'+footballBadge(id)+esc(c[1])+'</span>':'';
}
function footballProfilePage() {
  return title('PROFIL JOUEUR','Mon club','Choisis le club de football que tu soutiens.')+
    '<form class="panel form" id="football-profile"><div class="profile-preview" id="football-preview">'+
    (footballLabel(clubProfile.club)||'<span class="muted">Aucun club sélectionné</span>')+'</div>'+
    '<label>Ton pseudo<input name="name" maxlength="30" value="'+esc(clubProfile.name)+'" placeholder="Ton pseudo"></label>'+
    '<label>Club de football<select name="club" id="football-select">'+footballOptions(clubProfile.club)+'</select></label>'+
    '<button class="primary" type="submit">Enregistrer mon profil</button>'+
    '<p class="muted">Ton choix est mémorisé sur cet appareil. Les écussons sont des illustrations stylisées.</p></form>';
}
document.addEventListener('change',e=>{
  if(e.target.id==='football-select') {
    const preview=document.getElementById('football-preview');
    if(preview) preview.innerHTML=footballLabel(e.target.value)||'<span class="muted">Aucun club sélectionné</span>';
  }
});
