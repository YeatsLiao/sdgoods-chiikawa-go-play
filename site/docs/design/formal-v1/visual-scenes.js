/* Offline visual stories. Coordinates refer to the 360px round display.
 * Actors use original PNG canvases + feet anchors; effects use contact anchors.
 * These are design snapshots, not a battle engine or transaction simulator. */
'use strict';
const VisualScenes=(()=>{
 const base='../../assets/';
 const img=(file,cls='',style='',attrs='')=>`<img src="${base+file}" alt="" class="${cls}" style="${style}" ${attrs}>`;
 function actor(id,file,feet,scale=1,size=[96,84],localFeet=[48,78],contact=null){
  const left=feet[0]-localFeet[0]*scale,top=feet[1]-localFeet[1]*scale;
  return img(file,'actor',`left:${left}px;top:${top}px;width:${size[0]*scale}px;height:${size[1]*scale}px`,
   `data-actor="${id}" data-local-feet="${localFeet}" data-scale="${scale}" ${contact?`data-contact="${contact}"`:''}`);
 }
 function fx(file,cue,point,size,owner='',local=null){
  return img(file,'battleEffect',`left:${point[0]-size[0]/2}px;top:${point[1]-size[1]/2}px;width:${size[0]}px;height:${size[1]}px`,
   `data-effect="${cue}" data-owner="${owner}" ${local?`data-local-anchor="${local}"`:''}`);
 }
 const shadow=(x,y,w=50)=>`<div class="ground" style="left:${x-w/2}px;top:${y-4}px;width:${w}px"></div>`;
 const damage=(n,x,y,team=false)=>`<span class="damage ${team?'teamDamage':''}" style="left:${x}px;top:${y}px">−${n}</span>`;
 function health(enemy,enemyHp,teamHp){
  return `<div class="health" data-zone="health"><div class="healthRow"><label>${enemy}<b>${enemyHp} / 100</b></label><div class="bar"><i style="width:${enemyHp}%"></i></div></div><div class="healthRow"><label>队伍生命<b>${teamHp} / 100</b></label><div class="bar team ${teamHp<25?'low':''}"><i style="width:${teamHp}%"></i></div></div></div>`;
 }
 function battle(s,boss){
  const hit=s==='命中',hurt=s==='受击'||s==='未格挡',low=s==='低血',win=s==='胜利',lose=s==='失败';
  const charge=boss&&(s==='蓄力'||s==='保护已安排'),prepared=s==='保护已安排',blocked=s==='格挡成功',counter=s==='自动反击',settled=boss&&s==='窗口结束';
  const heroFeet=hit?[170,224]:counter?[170,224]:[149,224];
  let heroPose=hit?'attack/02':counter?'counter/02':blocked?'guard/02':prepared?'guard/01':hurt?'hurt/00':win?'win/01':lose?'lose/01':'idle/00';
  const partnerPose=blocked?'guard/02':prepared?'guard/01':win?'win/01':lose?'lose/01':'idle/00';
  let details=health(boss?'蘑菇首领':'草团',win?0:hit?52:counter||settled?58:s==='换波次'?100:76,lose?0:low?18:hurt?(boss?62:54):blocked||counter||settled?94:boss?100:86);
  details+=`<div class="arena" data-zone="arena">`;
  if(charge)details+=`<div class="dangerArea" data-warning="party" aria-label="我方即将受击区域"></div>`;
  details+=shadow(87,213)+shadow(heroFeet[0]-8,227)+shadow(boss?251:237,229,boss?67:42);
  details+=actor('partner','partners/partner/'+partnerPose+'.png',[87,211]);
  details+=actor('hero','partners/hero/'+heroPose+'.png',heroFeet,1,[96,84],[48,78],hit?[92,54]:counter?[92,54]:null);
  if(boss){
   const pose=counter?'hurt':blocked||hurt?'slam':charge?'charge':'idle';
   details+=actor('enemy','chapter-1/enemies/boss/'+pose+'.png',[252,229],1,[128,103],[64,100],counter?[26,71]:null);
   if(charge)details+=fx('chapter-1/effects/charge.png','charge',[293,161],[24,21],'enemy');
  }else{
   details+=actor('enemy','chapter-1/enemies/grass/'+(win?'defeat':hit?'hurt':hurt?'attack':'idle')+'.png',[238,227],1.2,[76,72],[38,70],hit?[18,48]:null);
  }
  // The old block.png depicts an electric rock: it is intentionally not a guard cue.
  if(prepared||blocked){
   details+=fx('chapter-1/effects/shield.png','guard',[193,196],[27,34],'hero',[92,50]);
   if(blocked)details+=fx('chapter-1/effects/hit.png','guard-contact',[205,196],[17,16],'hero',[104,50]);
  }
  if(hit||counter){
   details+=fx('chapter-1/effects/hit.png','weapon-hit',[214,200],[25,23],'hero',[92,54]);
   details+=damage(counter?18:24,boss?276:257,180);
  }
  if(hurt){details+=fx('chapter-1/effects/hit.png','party-hurt',[188,201],[20,18],'hero',[87,55]);details+=damage(boss?38:32,184,158,true);}
  if(win)details+=fx('chapter-1/effects/victory-confetti.png','victory',[225,169],[38,31],'party');
  details+='</div>';
  const status=boss?({'蓄力':'要扑过来啦，准备保护！','保护已安排':'已经准备好，一起挡住！','格挡成功':'挡住啦！马上自动反击','未格挡':'受伤啦，下次看准提示','自动反击':'抓住机会，自动反击！','窗口结束':'危险过去啦，继续讨伐'})[s]:({'普攻':'自动讨伐中，伙伴会自己出手','命中':'打中了！','受击':'有点疼，要照顾好伙伴','低血':'生命不多啦，快保护大家','换波次':'向前走，下一波要来啦','胜利':'大家一起，讨伐成功！','失败':'歇一歇，再试一次吧'})[s];
  return {top:boss?'蘑菇守路 · 首领讨伐':`草地讨伐 1-1 · 第 ${s==='换波次'?'2':'1'} / 2 波`,title:boss?'看准时机，保护大家':'和小八一起出发',details,status,
   primary:win?'收下奖励':lose?'再试一次':blocked||counter||settled?'保护 · 冷却中':prepared?'已经准备好':'保护大家',
   primaryTarget:win?'C06':lose?'C01':boss?'C04':'C03',secondary:lose?'调整小队':'自动策略',secondaryTarget:lose?'P03':'P04',disable:blocked||counter||settled||prepared||s==='换波次'};
 }
 function formation(s){
  const empty=s==='选中空槽'||s==='不可上阵';
  const members=[['hero','吉伊','保护'],['partner','小八','支援'],...(empty?[]:[['usagi','乌萨奇','突破']])];
  const slots=members.map(([id,name,role])=>`<button class="slot" data-target="P01">${img('partners/'+id+'/stills/portrait.png')}<strong>${name}</strong><span>${role}</span></button>`).join('');
  const vacant=empty?`<button class="slot emptySlot" data-target="P01"><span class="emptyArt">${s==='不可上阵'?'还未入队':'留个位置'}</span><strong>选个伙伴</strong><span>一起出发</span></button>`:'';
  return {top:`伙伴小队 · 已上阵 ${empty?'2':'3'} / 3`,title:'各有所长，一起讨伐',body:`<div class="formationRow">${slots+vacant}</div><p class="formationHint">队伍技：保护 · 自动释放</p>`,
   status:({'选中空槽':'点选空位，邀请一位小伙伴','替换已满槽':'点选伙伴，看看谁来替换','不可上阵':'先去营地认识这位伙伴吧','取消修改':'已经保留原来的小队','保存完成':'小队记好啦，一起出发！'})[s],
   primary:'保存小队',secondary:'技能策略',disable:s==='不可上阵'};
 }
 function wheel(s,visual){
  const labels=['讨伐','伙伴','除草','料理','营地','手账'],ids=['C01','P01','W01','K01','H01','J01'],icons=['battle','party','weeding','cooking','camp','notebook'];
  return {top:'',title:'',status:'',details:`<div class="roundWheel">${labels.map((t,i)=>{const a=(i*60-90)*Math.PI/180;return `<button class="wheelOption ${s==='拖选'&&i===1?'chosen':''}" data-target="${ids[i]}" style="left:${114+100*Math.cos(a)}px;top:${114+100*Math.sin(a)}px">${visual?img('chapter-1/wheel/'+icons[i]+'.png'):''}<span>${t}</span></button>`;}).join('')}<button class="wheelCenter" data-target="N03">${visual?img('chapter-1/wheel/settings.png'):'设置'}</button></div>`};
 }
 function weeding(s){
  const col=s==='列预览',area=s==='小片预览',none=s==='未选'||s==='行动耗尽';
  const body=`<div class="grassgrid">${Array.from({length:15},(_,i)=>{
   const selected=!none&&(col?i%5===2:area?[6,7,11,12].includes(i):i===(s==='硬草半清'?12:7));
   const tile=i===3?'exit':i===12?(s==='硬草半清'?'partly-cleared':'hard'):i===8?'partly-cleared':'shallow';
   return `<button class="grassTile ${selected?'selected':''}" data-target="W02" aria-label="第${Math.floor(i/5)+1}行第${i%5+1}列${i===12?'硬草':''}">${img('chapter-2/tiles/'+tile+'.png')}${i===12?'<span>硬</span>':''}</button>`;
  }).join('')}</div>`;
  return {top:`除草练习 · 剩余行动 ${s==='行动耗尽'?'0':'6'}`,title:'先看范围，再动手',body,
   status:({'未选':'点一下草格，先看看范围','单格预览':'这次只清理一小格','列预览':'亮起的整列，一起清理','小片预览':'这四格，会一起清理哦','硬草半清':'硬草还要再清理一次','行动耗尽':'今天辛苦啦，去收下成果'})[s],
   primary:s==='行动耗尽'?'收下成果':'清理 · 1行动',secondary:'取消选择',primaryTarget:s==='行动耗尽'?'W04':'W02',disable:none&&s!=='行动耗尽'};
 }
 function cooking(s){
  const done=s==='出餐完成',green=s==='绿色窗口',boost=s==='提速成功',prep=s==='备料';
  const heading=done?'饭团做好啦':boost?'快做好啦':'香味出来啦';
  const body=`<div class="card cookingCard"><small>${prep?'食材备好啦':done?'这份心意，热乎乎':'自动出餐 · 放心等一等'}</small><div class="chefRow">${img('partners/partner/stills/apron-portrait.png','chef')}<div><h4>${heading}</h4><small>${done?'带给等候的客人吧':'错过火候也能做好'}</small></div></div><div class="gauge ${green?'activeGauge':''}" aria-label="绿色为可提速区域"><i style="left:${done?'96':s==='错过继续'?'85':boost?'65':green?'49':'18'}%"></i></div></div>`;
  return {top:'梅子饭团 · 米 1 / 梅子 1',title:'小八的饭团摊',body,
   status:({'备料':'准备好啦，一起来做饭团','制作':'慢慢等，饭团正在变好吃','绿色窗口':'指针到绿色啦，点一下提速','提速成功':'提速成功，香味更浓啦','错过继续':'没关系，继续等就会做好','出餐完成':'做好啦，趁热送给客人吧'})[s],
   primary:done?'前往交付':green?'现在提速':prep?'开始制作':'自动制作中',secondary:'订单详情',primaryTarget:done?'K06':'K03',disable:!done&&!green&&!prep};
 }
 return {actor,fx,shadow,render:(id,state,visual=true)=>id==='N01'?wheel(state,visual):id==='C03'?battle(state,false):id==='C04'?battle(state,true):id==='P03'?formation(state):id==='W02'?weeding(state):id==='K03'?cooking(state):null};
})();
