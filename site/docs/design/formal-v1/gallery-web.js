'use strict';
(()=>{
 const gallery=PartnerGallery.create(GAME_CONTENT),$=id=>document.getElementById(id),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let kind='action',ready=false,loading=0,previous=performance.now(),lastFile='',failed=false;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const url=file=>'../../assets/'+file;
 function buttons(){
  if(!$('galleryCast').children.length)$('galleryCast').innerHTML=gallery.actors.map(a=>`<button data-actor="${a.id}" aria-pressed="false"><img src="${url(a.portrait)}" alt="" width="64" height="56">${esc(a.name)}</button>`).join('');
  $('galleryCast').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.actor===gallery.actor.id));
  const entries=kind==='action'?gallery.actor.clips:gallery.actor.stills;
  const indexKey=gallery.actor.id+kind;
  if($('galleryClips').dataset.key!==indexKey){$('galleryClips').innerHTML=entries.map(c=>`<button data-clip="${c.id}" aria-pressed="false">${esc(c.label)}<small>${c.type==='action'?c.frames.length+' 帧':'插画'}</small></button>`).join('');$('galleryClips').dataset.key=indexKey;}
  $('galleryClips').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.clip===gallery.clip.id));
  $('showActions').setAttribute('aria-pressed',kind==='action');$('showStills').setAttribute('aria-pressed',kind==='still');
  $('actorName').textContent=gallery.actor.name;$('clipName').textContent=gallery.clip.label;
  $('togglePlay').disabled=kind==='still'||!ready;$('slowPlay').disabled=kind==='still';$('slowPlay').setAttribute('aria-pressed',gallery.speed===.5);
  $('togglePlay').textContent=kind==='still'?'静态图':gallery.playing?'暂停':'播放';
 }
 function frame(){const f=gallery.frame();if(f.file!==lastFile){$('galleryArt').src=url(f.file);$('galleryArt').alt=gallery.actor.name+' · '+gallery.clip.label;lastFile=f.file;}if(ready)$('galleryStatus').textContent=kind==='still'?'':`${f.index+1} / ${gallery.clip.frames.length} 帧 · ${gallery.speed===.5?'半速':'1倍'}`;}
 async function load(){
  const token=++loading;ready=false;failed=false;lastFile='';$('galleryArt').hidden=true;$('galleryStatus').textContent='正在准备画面…';$('retryArt').hidden=true;buttons();
  try{await Promise.all(gallery.clip.frames.map(f=>new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>i.decode().then(resolve,reject);i.onerror=()=>reject(Error('image'));i.src=url(f.file);})));if(token!==loading)return;ready=true;previous=performance.now();$('galleryArt').hidden=false;buttons();frame();}
  catch{if(token!==loading)return;failed=true;$('galleryStatus').textContent='画面未加载完成';$('retryArt').hidden=false;}
 }
 function select(id){if(!gallery.select(id))return;if(reduced)gallery.pause();kind=gallery.clip.type;load();}
 $('galleryCast').onclick=e=>{const b=e.target.closest('[data-actor]');if(b){gallery.selectActor(b.dataset.actor);if(kind==='still')gallery.select(gallery.actor.stills[0].id);if(reduced)gallery.pause();load();}};
 $('galleryClips').onclick=e=>{const b=e.target.closest('[data-clip]');if(b)select(b.dataset.clip);};
 $('showActions').onclick=()=>select(gallery.actor.clips[0].id);$('showStills').onclick=()=>select(gallery.actor.stills[0].id);
 function move(n){const entries=kind==='action'?gallery.actor.clips:gallery.actor.stills,i=entries.findIndex(x=>x.id===gallery.clip.id);select(entries[(i+n+entries.length)%entries.length].id);}
 $('previousClip').onclick=()=>move(-1);$('nextClip').onclick=()=>move(1);$('togglePlay').onclick=()=>{gallery.toggle();buttons();};$('slowPlay').onclick=()=>{gallery.setSpeed(gallery.speed===1?.5:1);buttons();};$('retryArt').onclick=load;
 document.addEventListener('visibilitychange',()=>{previous=performance.now();});
 if(reduced)gallery.pause();load();
 function animate(now){const dt=now-previous;previous=now;if(ready&&!document.hidden){gallery.tick(dt);frame();}requestAnimationFrame(animate);}requestAnimationFrame(animate);
 window.GALLERY={get player(){return gallery;},get ready(){return ready;},get failed(){return failed;}};
})();
