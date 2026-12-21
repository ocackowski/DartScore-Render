function openCamera() {
  const dialog=document.createElement('dialog');
  dialog.className='camera-dialog';
  dialog.innerHTML='<div class="row"><div><div class="eyebrow">ASSISTANCE PHOTO</div><h2>Score par caméra</h2></div>'+
    '<button class="secondary" data-camera="close" style="margin-left:auto">Fermer</button></div>'+
    '<p class="muted" id="camera-instruction"></p>'+
    '<video autoplay playsinline muted></video><canvas hidden></canvas>'+
    '<label id="camera-device-label" hidden>Caméra<select id="camera-device"></select></label>'+
    '<div class="notice" id="camera-message" role="status" hidden></div>'+
    '<div class="row"><button class="primary" data-camera="capture" disabled>Prendre la référence</button>'+
    '<button class="primary" data-camera="live" hidden>Démarrer l’autoscoring</button>'+
    '<button class="primary" data-camera="next" hidden>Cible vidée · reprendre</button>'+
    '<button class="primary" data-camera="confirm" hidden>Confirmer le score</button>'+
    '<button class="secondary" data-camera="reset" hidden>Recommencer</button></div>'+
    '<p class="muted" style="font-size:12px;margin-top:12px">Les photos restent sur cet appareil. Vérifie toujours le score proposé.</p>';
  document.body.appendChild(dialog);
  const video=dialog.querySelector('video'), canvas=dialog.querySelector('canvas'), ctx=canvas.getContext('2d'),
    instruction=dialog.querySelector('#camera-instruction'), message=dialog.querySelector('#camera-message'),
    capture=dialog.querySelector('[data-camera="capture"]'), confirmButton=dialog.querySelector('[data-camera="confirm"]'),
    liveButton=dialog.querySelector('[data-camera="live"]'), nextButton=dialog.querySelector('[data-camera="next"]'),
    reset=dialog.querySelector('[data-camera="reset"]'), device=dialog.querySelector('#camera-device');
  let stream=null, phase='reference', reference=null, anchors=[], proposed=null, generation=0;
  let liveTimer=null, baseline=null, turnEmpty=null, previous=null, stable=0, candidate='', repeats=0,
    livePlayer=0, liveCount=0, awaiting=null;
  const labels=['Touche le centre du bull sur la photo.','Touche le bord extérieur du double 20.','Touche le bord extérieur du double 6.'];
  function say(text) { message.textContent=text; message.hidden=!text; }
  function stop() {
    if (stream) {stream.getTracks().forEach(track=>track.stop()); stream=null;}
    video.srcObject=null;
  }
  function stopLive() {
    if (liveTimer!==null) clearInterval(liveTimer);
    liveTimer=null; baseline=null; turnEmpty=null; previous=null; stable=0; candidate=''; repeats=0; awaiting=null;
  }
  function resetCapture() {
    stopLive();
    phase='reference'; reference=null; anchors=[]; proposed=null;
    video.hidden=false; canvas.hidden=true; canvas.classList.remove('calibrating');
    capture.hidden=false; capture.textContent='Prendre la référence'; capture.disabled=!stream || !video.videoWidth;
    confirmButton.hidden=true; reset.hidden=true; liveButton.hidden=true; nextButton.hidden=true;
    instruction.textContent='Fixe la caméra face à la cible. Prends une photo avant le prochain lancer.';
    say('');
  }
  function frame() {
    if (!video.videoWidth || !video.videoHeight) return null;
    const w=400, h=Math.round(video.videoHeight*w/video.videoWidth);
    canvas.width=w; canvas.height=h;
    ctx.drawImage(video,0,0,w,h);
    return ctx.getImageData(0,0,w,h);
  }
  function showReference() {
    canvas.width=reference.width; canvas.height=reference.height;
    ctx.putImageData(reference,0,0);
    anchors.forEach(a=>{
      ctx.beginPath(); ctx.arc(a.x,a.y,5,0,Math.PI*2); ctx.fillStyle='#b9f34d'; ctx.fill();
      ctx.strokeStyle='#101522'; ctx.lineWidth=2; ctx.stroke();
    });
  }
  async function start(deviceId) {
    const current=++generation;
    stopLive();
    stop(); capture.disabled=true; say('Ouverture de la caméra…');
    if (!navigator.mediaDevices?.getUserMedia) {
      say('La caméra nécessite un navigateur compatible et une page HTTPS.'); return;
    }
    try {
      const videoOptions=deviceId ? {deviceId:{exact:deviceId}} : {facingMode:{ideal:'environment'}};
      const media=await navigator.mediaDevices.getUserMedia({video:videoOptions,audio:false});
      if (!dialog.isConnected || current!==generation) {media.getTracks().forEach(t=>t.stop()); return;}
      stream=media; video.srcObject=media;
      await video.play();
      if (!dialog.isConnected || current!==generation) return;
      resetCapture(); capture.disabled=false;
      const devices=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput');
      if (!dialog.isConnected || current!==generation) return;
      device.innerHTML='';
      devices.forEach((d,i)=>{
        const option=document.createElement('option'); option.value=d.deviceId; option.textContent=d.label||'Caméra '+(i+1);
        device.appendChild(option);
      });
      const id=media.getVideoTracks()[0]?.getSettings().deviceId;
      if (id) device.value=id;
      dialog.querySelector('#camera-device-label').hidden=devices.length<2;
    } catch (error) {
      if (!dialog.isConnected || current!==generation) return;
      stop();
      say(error.name==='NotAllowedError' ? 'Autorise l’accès à la caméra dans les réglages du navigateur.' :
        'Caméra indisponible. Vérifie qu’elle est connectée puis réessaie.');
      reset.hidden=false;
    }
  }
  canvas.addEventListener('click',event=>{
    if (phase!=='calibrate' || anchors.length>=3) return;
    const rect=canvas.getBoundingClientRect();
    anchors.push({x:(event.clientX-rect.left)*canvas.width/rect.width,y:(event.clientY-rect.top)*canvas.height/rect.height});
    showReference(); say('');
    if (anchors.length<3) instruction.textContent=labels[anchors.length];
    else {
      phase='detect'; canvas.classList.remove('calibrating'); canvas.hidden=true; video.hidden=false;
      instruction.textContent='Démarre le direct avant de lancer, ou utilise la détection par photo.';
      capture.hidden=false; capture.textContent='Détecter le lancer'; capture.disabled=false;
      liveButton.hidden=false;
    }
  });
  capture.addEventListener('click',()=>{
    const image=frame();
    if (!image) {say('La caméra n’est pas encore prête.'); return;}
    if (phase==='reference') {
      reference=image; anchors=[]; phase='calibrate'; video.hidden=true; canvas.hidden=false;
      canvas.classList.add('calibrating'); showReference(); capture.hidden=true; reset.hidden=false;
      instruction.textContent=labels[0]; say(''); return;
    }
    if (phase==='detect') {
      proposed=compareDartPhotos(reference,image,anchors);
      phase='review'; video.hidden=true; canvas.hidden=false; capture.hidden=true; reset.hidden=false;
      liveButton.hidden=true;
      ctx.putImageData(image,0,0);
      if (!proposed) {
        say('Détection incertaine. Recommence ou utilise la cible tactile.');
        confirmButton.hidden=true;
      } else {
        say('Proposition '+hitLabel(proposed.n,proposed.m)+' · '+(proposed.n*proposed.m)+' points');
        confirmButton.hidden=false;
      }
      instruction.textContent='Vérifie la proposition avant de la valider.';
    }
  });
  confirmButton.addEventListener('click',()=>{
    if (!proposed) return;
    const hit=proposed; dialog.close(); play(hit.n,hit.m);
  });
  function playable() {
    const game=state.game;
    return !!game && game.winner==null && !clubBotTurn(game) && (!state.online ||
      (state.ready && state.socket && !state.pending && game.player===state.seat));
  }
  function pauseLive(text) {
    stopLive(); phase='paused'; liveButton.hidden=true; nextButton.hidden=false;
    capture.hidden=true; reset.hidden=false; confirmButton.hidden=true;
    instruction.textContent='Autoscoring en pause.';
    say(text);
  }
  function tick() {
    if (phase!=='live' || !dialog.isConnected) return;
    if (state.online && state.pending) return;
    if (awaiting) {
      if (!state.game || (state.game.player===awaiting.player && state.game.turn.length===awaiting.turn)) {
        pauseLive('Le serveur n’a pas confirmé le coup. Vérifie le score avant de reprendre.'); return;
      }
      awaiting=null;
    }
    if (!playable() || state.game.player!==livePlayer || liveCount>=3) {
      pauseLive(state.game?.winner!=null?'Partie terminée.':'Tour terminé ou connexion en attente. Vide la cible avant de reprendre.');
      return;
    }
    const current=frame();
    if (!current) return;
    if (previous && photoChange(previous,current)<.0025) stable++; else stable=0;
    previous=current;
    if (stable<3) return;
    const change=photoChange(baseline,current);
    if (change>.14) {
      pauseLive('Image trop différente. Vérifie la position de la caméra et recalibre si nécessaire.'); return;
    }
    if (change<.0005) {candidate=''; repeats=0; return;}
    if (photoChange(turnEmpty,current)+.0004<photoChange(turnEmpty,baseline)) {
      pauseLive('Retrait possible d’une fléchette. Vérifie le score et reprends lorsque la cible est prête.'); return;
    }
    const hit=compareDartPhotos(baseline,current,anchors);
    if (!hit) {candidate=''; repeats=0; return;}
    const key=hit.n+','+hit.m;
    if (candidate===key) repeats++; else {candidate=key; repeats=1;}
    if (repeats<3) return;
    const before={player:state.game.player,turn:state.game.turn.length};
    baseline=current; previous=current; stable=0; candidate=''; repeats=0;
    liveCount++;
    if (state.online) awaiting=before;
    play(hit.n,hit.m);
    say((state.online?'Envoi du score · ':'Score enregistré · ')+hitLabel(hit.n,hit.m)+' · '+(hit.n*hit.m)+' points');
    if (!state.online && (liveCount>=3 || state.game.player!==livePlayer || state.game.winner!=null)) {
      pauseLive('Volée terminée. Retire les fléchettes puis reprends le direct. Dernier coup · '+hitLabel(hit.n,hit.m));
    }
  }
  function beginLive() {
    if (!playable()) {say('Attends ton tour ou vérifie la connexion.'); return;}
    const image=frame();
    if (!image) {say('Caméra indisponible.'); return;}
    stopLive(); baseline=image; turnEmpty=image; livePlayer=state.game.player; liveCount=state.game.turn.length;
    phase='live'; video.hidden=false; canvas.hidden=true; capture.hidden=true;
    liveButton.hidden=true; nextButton.hidden=true; reset.hidden=false; confirmButton.hidden=true;
    instruction.textContent='Direct actif. Lance une fléchette à la fois et garde la caméra fixe.';
    say('En attente d’un lancer…');
    liveTimer=setInterval(tick,600);
  }
  liveButton.addEventListener('click',beginLive);
  nextButton.addEventListener('click',beginLive);
  reset.addEventListener('click',()=>{if (!stream) start(device.value); else resetCapture();});
  device.addEventListener('change',()=>start(device.value));
  dialog.querySelector('[data-camera="close"]').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{generation++; stopLive(); stop(); dialog.remove();});
  dialog.showModal(); resetCapture(); start();
}

function photoChange(before,after) {
  if (!before || !after || before.width!==after.width || before.height!==after.height) return 1;
  const a=before.data,b=after.data;
  let changed=0,total=0;
  for (let i=0;i<a.length;i+=16) {
    const d=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
    if (d>100) changed++;
    total++;
  }
  return changed/total;
}

function compareDartPhotos(before,after,anchors) {
  if (!before || anchors.length!==3 || before.width!==after.width || before.height!==after.height) return null;
  const w=before.width,h=before.height,c=anchors[0],u={x:anchors[1].x-c.x,y:anchors[1].y-c.y},
    v={x:anchors[2].x-c.x,y:anchors[2].y-c.y},det=u.x*v.y-u.y*v.x;
  if (Math.abs(det)<100) return null;
  function project(x,y) {
    const dx=x-c.x,dy=y-c.y;
    return {x:(u.x*dy-u.y*dx)/det,y:-(dx*v.y-dy*v.x)/det};
  }
  const mask=new Uint8Array(w*h),a=before.data,b=after.data;
  let changes=0,area=0;
  for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
    const p=project(x,y);
    if (p.x*p.x+p.y*p.y>1.04) continue;
    area++;
    const i=y*w+x,k=i*4,d=Math.abs(a[k]-b[k])+Math.abs(a[k+1]-b[k+1])+Math.abs(a[k+2]-b[k+2]);
    if (d>120) {mask[i]=1; changes++;}
  }
  if (changes<8 || changes>area*.18) return null;
  const queue=new Int32Array(w*h);
  let largestSize=0,tip=null;
  for (let i=0;i<mask.length;i++) {
    if (!mask[i]) continue;
    let head=0,tail=1,best=null,bestDist=Infinity;
    queue[0]=i; mask[i]=0;
    while (head<tail) {
      const k=queue[head++],x=k%w,y=Math.floor(k/w),p=project(x,y),dist=p.x*p.x+p.y*p.y;
      if (dist<bestDist) {bestDist=dist; best=p;}
      for (let dy=-1;dy<=1;dy++) for (let dx=-1;dx<=1;dx++) {
        const nx=x+dx,ny=y+dy;
        if (nx<0 || nx>=w || ny<0 || ny>=h) continue;
        const n=ny*w+nx;
        if (mask[n]) {mask[n]=0; queue[tail++]=n;}
      }
    }
    if (tail>largestSize) {largestSize=tail; tip=best;}
  }
  if (largestSize<8 || !tip) return null;
  const r=Math.hypot(tip.x,tip.y);
  if (r>1) return null;
  if (r<.0374) return {n:25,m:2};
  if (r<.0935) return {n:25,m:1};
  const angle=(Math.atan2(tip.x,-tip.y)+Math.PI/20+2*Math.PI)%(2*Math.PI);
  const n=sectors[Math.floor(angle/(Math.PI/10))%20];
  return {n,m:r>=.953?2:r>=.582 && r<=.629?3:1};
}
