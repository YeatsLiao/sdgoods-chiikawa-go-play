/* Read-only animation catalogue shared by the device and the standalone gallery. */
'use strict';
var PartnerGallery=(()=>{
 const names={idle:'待机',ready:'准备出发',attack:'普通攻击',strike:'持械出手',guard:'保护伙伴',counter:'反击',hurt:'受击',win:'胜利',lose:'败退',camp:'营地休息',join:'初次见面',assist:'搭档支援',signature:'招牌动作',support:'支援伙伴','weed-single':'单格除草','weed-column':'整列除草','weed-area':'范围除草',picnic:'野餐时光',serve:'料理出餐','rush-serve':'快速出餐','feast-toast':'庆功举杯','light-camp':'点亮营地',forage:'收集物资',demonstrate:'师傅示范','raise-shelter':'撑起雨棚'};
 const stills={portrait:'角色立绘','dialogue-happy':'开心','dialogue-worried':'担心','dialogue-surprised':'惊讶',celebration:'庆祝'};
 function catalog(content){return content.partners.map(p=>({id:p.id,name:p.name,portrait:p.portrait,clips:Object.entries(p.actions).map(([id,frames])=>({id:'action:'+id,label:names[id]||id,type:'action',frames})),stills:Object.entries({...stills,...(p.id==='partner'?{'apron-portrait':'围裙装'}:p.id==='shisa'?{'raincoat-portrait':'雨衣装'}:{})}).map(([id,label])=>({id:'still:'+id,label,type:'still',frames:[{file:`partners/${p.id}/stills/${id}.png`,ms:1000}]}))}));}
 function create(content){
  const actors=catalog(content);let actor=actors[0],clip=actor.clips[0],elapsed=0,playing=true,speed=1;
  const select=id=>{const entry=[...actor.clips,...actor.stills].find(x=>x.id===id);if(!entry)return false;clip=entry;elapsed=0;playing=entry.type==='action';return true;};
  return {actors,get actor(){return actor;},get clip(){return clip;},get playing(){return playing&&clip.type==='action';},get speed(){return speed;},
   selectActor:id=>{const next=actors.find(x=>x.id===id);if(!next)return false;actor=next;select(actor.clips[0].id);return true;},select,
   moveActor:n=>{const i=actors.indexOf(actor);actor=actors[(i+n+actors.length)%actors.length];select(actor.clips[0].id);},
   move:n=>{const items=[...actor.clips,...actor.stills],i=items.indexOf(clip);select(items[(i+n+items.length)%items.length].id);},
   toggle:()=>{if(clip.type==='action')playing=!playing;},pause:()=>{playing=false;},setSpeed:n=>{if([.5,1].includes(n))speed=n;},
   tick:(ms,ready=true)=>{if(playing&&ready&&Number.isFinite(ms)&&ms>0)elapsed+=Math.min(ms,250)*speed;},
   frame:()=>{let t=elapsed%(clip.frames.reduce((n,f)=>n+f.ms,0)+700);for(let i=0;i<clip.frames.length;i++){if(t<clip.frames[i].ms)return {...clip.frames[i],index:i};t-=clip.frames[i].ms;}return {...clip.frames.at(-1),index:clip.frames.length-1};}
  };
 }
 return {catalog,create};
})();
if(typeof module!=='undefined')module.exports=PartnerGallery;
