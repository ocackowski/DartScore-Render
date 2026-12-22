const test=require('node:test'), assert=require('node:assert');
const {createMatch,matchHit,matchTotal,matchThrower,matchRecordRow}=require('../web/local.js');
const solo=(n,extra={})=>createMatch({mode:'501',sides:Array.from({length:n},(_,i)=>({name:'J'+i,members:['J'+i]})),...extra});
const hit=(g,n,m)=>matchHit(g,n,m,n+'x'+m);
test('8 joueurs se relaient puis reviennent au premier',()=>{
  const g=solo(8); for(let i=0;i<24;i++) hit(g,1,1);
  assert.equal(g.player,0); assert.deepEqual(g.scores,Array(8).fill(498));
});
test('les équipiers alternent avec un score commun',()=>{
  const g=createMatch({mode:'301',teams:true,sides:[{name:'A',members:['a1','a2']},{name:'B',members:['b1','b2','b3']}]});
  const order=[]; for(let i=0;i<8;i++) {order.push(matchThrower(g)); matchTotal(g,10);}
  assert.deepEqual(order,['a1','b1','a2','b2','a1','b3','a2','b1']);
  assert.deepEqual(g.scores,[261,261]);
});
test('double sortie : annulation puis victoire sur double',()=>{
  const g=solo(2,{}); g.scores[0]=40; hit(g,20,1); hit(g,20,1);
  assert.equal(g.scores[0],40); assert.equal(g.player,1);
  matchTotal(g,0); hit(g,20,2); assert.equal(g.winner,0);
});
test('sortie simple : finir sur un simple est permis',()=>{
  const g=solo(2,{doubleOut:false}); g.scores[0]=20; hit(g,20,1); assert.equal(g.winner,0);
});
test('manches et sets : départ tournant et scores remis à zéro',()=>{
  const g=solo(3,{legsToWin:2,setsToWin:2}); const starters=[];
  while(g.winner==null) {
    starters.push(g.player);
    while(g.player!==0) matchTotal(g,0);
    g.scores[0]=40; const leg=g.legNo; hit(g,20,2);
    if(g.winner==null) {assert.equal(g.legNo,leg+1); assert.deepEqual(g.scores,[501,501,501]);}
  }
  assert.deepEqual(starters,[0,1,2,0]); assert.equal(g.sets[0],2);
});
test('totaux impossibles refusés sans changer la partie',()=>{
  const g=solo(2);
  for(const t of [181,179,-1,1.5,NaN]) assert.ok(matchTotal(g,t));
  g.scores[0]=169; assert.ok(matchTotal(g,169)); assert.equal(g.player,0);
  g.scores[0]=40; assert.equal(matchTotal(g,40,false),null); assert.equal(g.scores[0],40); assert.equal(g.player,1);
});
test('cricket à 3 : points tant qu’un adversaire est ouvert',()=>{
  const g=createMatch({mode:'Cricket',sides:['a','b','c'].map(n=>({name:n,members:[n]}))});
  hit(g,20,3); hit(g,20,3); assert.equal(g.scores[0],60);
  g.marks[1][0]=3; g.marks[2][0]=3; hit(g,20,3); assert.equal(g.scores[0],60);
});
test('cricket : fermer tout avec le meilleur score gagne',()=>{
  const g=createMatch({mode:'Cricket',sides:['a','b'].map(n=>({name:n,members:[n]}))});
  g.marks[0]=[3,3,3,3,3,3,2]; hit(g,25,1); assert.equal(g.winner,0);
});
test('cricket : le joueur qui ferme derrière perd contre un adversaire déjà fermé',()=>{
  const g=createMatch({mode:'Cricket',sides:['a','b'].map(n=>({name:n,members:[n]}))});
  g.marks[1]=[3,3,3,3,3,3,3]; g.scores[1]=40;
  g.marks[0]=[3,3,3,3,3,3,2]; g.scores[0]=20;
  hit(g,25,1);
  assert.equal(g.winner,1);
});
test('cricket : le joueur qui ferme avec le meilleur score gagne même si l’adversaire est fermé',()=>{
  const g=createMatch({mode:'Cricket',sides:['a','b'].map(n=>({name:n,members:[n]}))});
  g.marks[1]=[3,3,3,3,3,3,3]; g.scores[1]=20;
  g.marks[0]=[3,3,3,3,3,3,2]; g.scores[0]=40;
  hit(g,25,1);
  assert.equal(g.winner,0);
});
test('statistiques : chaque équipier gagnant compte une victoire',()=>{
  const g=createMatch({mode:'301',teams:true,sides:[{name:'A',members:['a1','a2']},{name:'B',members:['b1','b2']}]});
  g.scores[0]=40; hit(g,20,2);
  assert.deepEqual(matchRecordRow(g).winners,[0,1]); assert.equal(matchRecordRow(g).names.length,4);
});
