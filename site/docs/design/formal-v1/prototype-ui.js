'use strict';
(()=>{
 const c=GAME_CONTENT,screen=document.querySelector('#screen'),F=FormalPages,esc=F.esc,img=F.image;
 let failNext=false;
 const persistent={getItem:k=>localStorage.getItem(k),setItem:(k,v)=>{if(failNext){failNext=false;throw Error('模拟保存失败');}localStorage.setItem(k,v);},removeItem:k=>localStorage.removeItem(k)};
 let activeKey='chiikawa-formal-03';try{activeKey=localStorage.getItem('chiikawa-formal-active-profile')||activeKey;}catch{}
 let g=new FormalGame(c,persistent,activeKey),view='B01',trail=[],source=null,selectedPartner='hero',selectedRecipe='plum-ball',selectedFurniture='picnic',selectedCostume='scarf',selectedQuest=c.quests[0].id;
 let chosenParty=[...g.s.party],pendingBento=null,pendingFurniture=null,pendingCostume=null,notice='',signature='',sleeping=false,gesture=null,held=null,menuFrom='J01',systemFrom='J01',suppressClick=0,speed=1,previous=performance.now();const scrolls={};let affection=null,lastGather=null,recoveryItem=null;
 const page=id=>DESIGN.pages.find(p=>p.id===id);
 const action=(label,act,arg='',disabled=false,cls='')=>`<button class="${cls}" data-action="${act}" data-arg="${esc(arg)}" ${disabled?'disabled':''}>${esc(label)}</button>`;
 const row=(label,note,art,act,arg='',disabled=false)=>`<button class="contentRow" data-action="${act}" data-arg="${esc(arg)}" ${disabled?'disabled':''}>${img(art)}<span><strong>${esc(label)}</strong><small>${esc(note)}</small></span></button>`;
 const list=xs=>`<div class="contentList">${xs.join('')}</div>`;
 const noticeCard=(title,text,art)=>F.card(title,text,art);
 // Shared scene-first controls are consumed by both the DOM and native adapter.
 const sceneText=(label,x,y,w,h=26,size=19)=>`<div class="sceneText" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;font-size:${size}px">${esc(label)}</div>`;
 const sceneImage=(file,x,y,w,h,attrs='',alt='')=>`<img class="sceneImage" src="../../assets/${file}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px" alt="${esc(alt)}" ${attrs}>`;
 const sceneButton=(label,act,arg,x,y,w,h=46,icon='',leaf=false)=>`<button class="sceneControl${leaf?' leaf':''}${icon?' iconControl':''}" data-action="${act}" data-arg="${esc(arg)}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px" aria-label="${esc(label)}">${icon?img(icon):''}<span>${esc(label)}</span></button>`;
 const partner=id=>c.partners.find(p=>p.id===id);
 const portrait=id=>{const outfit=c.costumes.find(x=>x.id===g.s.wearing[id]);return outfit?.portrait||partner(id).portrait;};
 const number=n=>{const v=Number(n)||0;return Number.isInteger(v)?String(v):v.toFixed(1);};
 let campPage=0;
 const reducedMotion=!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 const gallery=PartnerGallery.create(c);let galleryOpen=false,galleryMenu=false,galleryFrom=null;
 const inGallery=()=>galleryOpen&&view==='P02';
 const galleryWarmImages=()=>inGallery()&&!galleryMenu?{key:'gallery:'+gallery.actor.id+':'+gallery.clip.id,images:gallery.clip.frames.map(f=>({file:f.file,w:140,h:123}))}:null;
 // Ambient actions play once after a quiet hold, with different phases per buddy.
 function quietFrame(id,frames,now,hold=3400,triggerAt=null){
  if(reducedMotion)return frames[0].file;
  const spans=frames.map(f=>Math.max(180,f.ms*1.4)),duration=spans.reduce((a,b)=>a+b,0),offset=c.partners.findIndex(p=>p.id===id)*977;
  let t=triggerAt===null?(now+offset)%(hold+duration)-hold:now-triggerAt;
  if(t<0||t>=duration)return frames[0].file;
  for(let i=0;i<frames.length;i++){if(t<spans[i])return frames[i].file;t-=spans[i];}
  return frames[0].file;
 }
 const campFrame=id=>{const outfit=c.costumes.find(x=>x.id===g.s.wearing[id]);if(outfit)return outfit.portrait;const frames=partner(id).actions.camp||partner(id).actions.idle;if(affection?.id===id){if(g.now<affection.until)return quietFrame(id,frames,g.now,4200,affection.start);if(g.now<affection.until+4200)return frames[0].file;}return quietFrame(id,frames,g.now,4200);};
 const campResidents=()=>c.partners.filter(p=>g.s.partners[p.id]).map(p=>p.id);
 const motionStamp=()=>inGallery()?gallery.actor.id+gallery.clip.id+galleryMenu+gallery.frame().file:view==='H01'?campResidents().slice(campPage*3,campPage*3+3).map(campFrame).join(','):view==='H04'?campFrame(selectedPartner)+'|'+(affection&&g.now<affection.until):'';
 function turnCamp(direction){const pages=Math.ceil(campResidents().length/3);campPage=pages?(campPage+direction+pages)%pages:0;signature='';render();}
 function swipe(direction){
  if(inGallery()){if(!galleryMenu&&['left','right'].includes(direction))dispatch('gallery-step',direction==='left'?'1':'-1');return;}
  if(!['left','right'].includes(direction)||sleeping||g.storageError||notice||pendingFurniture||pendingBento||pendingCostume||['B01','B02','B03','B04','N01','N02','N04','W02','H06','F03','C06'].includes(view))return;
  if(view==='H01'&&campResidents().length>3){turnCamp(direction==='left'?1:-1);return;}
  const roots=['C01','P01',...(g.unlockedChapter()>=2?['W01']:[]),...(g.unlockedChapter()>=3?['K01']:[]),...(g.s.furniture.includes('picnic')?['H01']:[]),'J01'];
  const root=['C03','C04','C05','F02'].includes(view)?'C01':view,index=roots.indexOf(root);
  if(index>=0){g.resume('menu');nav(roots[(index+(direction==='left'?1:-1)+roots.length)%roots.length]);}
  else if(direction==='right')dispatch('return','');
 }
 const currentStep=()=>g.step();
 const stepView=st=>({story:'H06',route:'C02',branch:st?.arg==='orders'?'K01':'E01',battle:'C01',upgrade:'P02',formation:'P03',place:'H02',weed:'W02',training:'P05',staff:'K04',cook:'K03',deliver:'K06',bento:'K05',light:'E01',forge:'E02',investigate:'E03',gather:'W05',report:'W05',between:'E06',support:'E05',preset:'F01',rehearsal:'F01'})[st?.kind]||'J01';
 function nextNode(){return c.nodes.find(n=>g.canStart(n.id)&&!g.s.completed.includes(n.id));}
 // Button copy describes the destination or effect of the existing action.
 function stepDestinationLabel(st){return ({story:'继续剧情',battle:'战前准备',route:'选择路线',branch:'选择任务',upgrade:'前往升级',formation:'调整小队',place:'布置营地',weed:'前往除草',training:'选择特训',staff:'选择店员',cook:'前往料理',deliver:'查看交付',bento:'准备便当',light:'前往灯架',forge:'选择装备',investigate:'查看线索',gather:'前往采集',report:'查看报告',between:'战间准备',support:'选择支援',preset:'保存预设',rehearsal:'查看演练'})[st?.kind]||'查看奖励';}
 function sourceReturnLabel(){return ({K01:'返回料理',K02:'返回配方',K03:'返回制作',K04:'返回店员',K05:'返回便当',K06:'返回交付',P05:'返回特训',P06:'返回装备',H02:'返回布置',J04:'返回背包'})[source?.view]||'返回任务';}
 function battleContinueLabel(){
  if(g.battle?.challenge)return '返回挑战';
  const run=g.s.run;
  if(run&&run.index>=run.actions.length){
   if(run.track==='commission')return '查看奖励';
   const reward=g.pendingReward();
   return Object.keys(reward.items||{}).length||reward.coins>0?'领奖并继续':'完成关卡';
  }
  return currentStep()?.kind==='battle'?'下一场战斗':stepDestinationLabel(currentStep());
 }
 function nav(id,remember=true){
  if(galleryOpen&&!['P02','N01','N04'].includes(id)){galleryOpen=false;galleryMenu=false;galleryFrom=null;}
  // Battle screens are runtime views, never a static design fallback.
  if(['C03','C04','C05','F02'].includes(id)&&!g.battle){openCurrent();return;}
  scrolls[view]=screen.querySelector('.body')?.scrollTop||0;
  if(id!==view){if(view==='P03')chosenParty=[...g.s.party];if(view==='K05')pendingBento=null;if(view==='H02')pendingFurniture=null;if(view==='H05')pendingCostume=null;}
  if(remember&&id!==view)trail.push(view);if(id==='RETURN'){id=trail.pop()||'J01';}
  if((id.startsWith('W')&&g.unlockedChapter()<2)||(id.startsWith('K')&&g.unlockedChapter()<3)||(id==='H01'&&!g.s.furniture.includes('picnic'))||(id==='F05'&&!g.s.ending.won))id='N02';
  if(g.battle&&!g.battle.outcome){if(['C03','C04','C05','F02'].includes(id)){g.resume('page');g.resume('menu');}else g.pause('page');}
  view=id;notice='';signature='';render();
 }
 function result(r,successView){if(!r?.ok){recoveryItem=r?.item||null;notice=r?.error||'这次操作还没有完成';signature='';render();return false;}notice='';recoveryItem=null;if(successView)nav(successView);else{signature='';render();}return true;}
 function openCurrent(){if(g.battle){nav(g.battle.enemy.id==='lanternroot'?'F02':g.battle.enemy.kind==='normal'?'C03':'C05');return;}if(!g.s.run){const n=nextNode();if(!n){nav(g.s.ending.won?'F05':'J02');return;}if(!result(g.beginNode(n.id)))return;}
  const step=currentStep();if(step?.kind==='upgrade'&&partner(step.arg))selectedPartner=step.arg;
  nav(g.s.run.index>=g.s.run.actions.length?'C06':stepView(step));
 }
 function openBattle(start=false){if(!result(g.resumeMain()))return;openCurrent();if(start&&g.step()?.kind==='battle'&&!g.battle)dispatch('battle');}
 function layout(){
  const s=g.s,st=currentStep(),n=(s.run?g.node():nextNode())||g.node()||c.nodes[0],p=page(view),blockedSave=!!g.storageError;
  let L={...FormalPagesSafe(view,n),disable:false,primary:p?.primary.label||'继续',secondary:p?.secondary.label||'手账',main:['nav',p?.primary.target||'J01'],aux:['nav',p?.secondary.target||'J01'],status:'',top:`第${n.chapter}章 · 金币 ${s.coins}`};
  const missing=(recipe)=>Object.entries(recipe.ingredients).filter(([id,q])=>(s.inventory[id]||0)<q).map(([id,q])=>c.items.find(i=>i.id===id).name+'还差'+(q-(s.inventory[id]||0)));
  if(inGallery()){
   const actor=gallery.actor,clip=gallery.clip;
   if(galleryMenu)return {...L,title:actor.name+'的动作',body:list([row('播放速度',gallery.speed===1?'1倍':'半速','chapter-1/wheel/settings.png','gallery-speed'),...[...actor.clips,...actor.stills].map(a=>row(a.label+(a.id===clip.id?' · 已选':''),a.type==='still'?'静态图':a.frames.length+'帧',a.frames[0].file,'gallery-select',a.id))]),primary:'回到播放',main:['gallery-list'],secondary:'关闭画廊',aux:['gallery-close'],status:''};
   return {...L,immersive:true,top:'',title:'',body:'',status:'',background:'chapter-1/backgrounds/camp-clearing.png',details:sceneText(actor.name+'的动作画廊',64,43,232,28,19)+sceneImage(gallery.frame().file,110,89,140,123,'data-gallery-frame="true"',actor.name+' · '+clip.label)+sceneText(clip.label,80,214,200,25,17)+sceneButton('上一位','gallery-actor','-1',32,145,58,44)+sceneButton('下一位','gallery-actor','1',270,145,58,44)+sceneButton(clip.type==='still'?'静态图':gallery.playing?'暂停':'播放','gallery-play','',144,246,72,44)+sceneButton('上一段','gallery-step','-1',60,246,76,44)+sceneButton('下一段','gallery-step','1',224,246,76,44)+sceneButton('返回','gallery-close','',112,300,60,44)+sceneButton('目录','gallery-list','',188,300,60,44)};
  }
  if(view==='B01'){
   L={...L,immersive:true,title:'',top:'',body:'',status:'',background:'chapter-1/backgrounds/camp-clearing.png'};
   L.details=sceneText('小小讨伐队',55,58,250,45,33)+sceneImage('partners/partner/stills/dialogue-happy.png',22,124,164,143)+sceneImage('partners/hero/stills/dialogue-happy.png',173,124,164,143)+sceneButton(s.run||s.completed.length?'继续旅程':'开始旅程','continue','',103,281,154,46,'',true)+sceneButton('设置','nav','N03',265,268,46,46,'chapter-1/wheel/settings.png');
  }
  if(view==='B02'||view==='B03'){
   const recovery=view==='B03';L={...L,immersive:true,title:'',top:'',body:'',status:'',background:'chapter-1/backgrounds/camp-clearing.png'};
   L.details=sceneText(recovery?'旅程记录':n.title,55,64,250,30)+sceneImage('partners/hero/stills/'+(recovery?'dialogue-worried':'dialogue-happy')+'.png',56,134,116,102)+sceneImage('chapter-1/props/quest-clip.png',194,149,74,72)+sceneText(recovery?(g.storageError?'存档读取需要恢复':'旅程已保存在手账'):n.id,65,103,230,24,13)+sceneButton(recovery?'回到标题':'取消','nav','B01',67,274,109)+sceneButton(recovery?'检查记录':'接下委托',recovery?'nav':'continue',recovery?'B04':'',184,274,109,46,'',true);
  }
  if(view==='B04'){L.title='手账已经记到这里';L.body=noticeCard(`已完成 ${s.completed.length} / 64`,g.recovered?'已从上一份有效备份恢复。':`当前${s.run?.node||s.selectedNode} · 金币${s.coins}。可在圆屏外导出备份。`,'post-game/collection/story-book.png');L.primary='继续旅程';L.main=['continue'];L.aux=['nav','J01'];L.secondary='回手账';}
  if(view==='J01'){
   L.title=n.title;L.body=noticeCard(s.run?`步骤 ${s.run.index+1} / ${s.run.actions.length}`:'下一关',s.run?stepLabel(st)||'任务完成，可以领取奖励':c.stories.find(x=>x.id==='node:'+n.id).lines[0].text,'chapter-1/props/quest-clip.png');L.primary=s.run&&s.run.index>=s.run.actions.length?'查看奖励':'继续主线';L.main=['continue'];L.secondary='章节';L.aux=['nav','J02'];L.status='一次做一件事，慢慢走就好';
  }
  if(view==='J02'){L.title='八章的小小旅程';L.body=list(c.nodes.map(x=>row(`${x.id} ${x.title}`,s.completed.includes(x.id)?'已完成 · 可回访':g.canStart(x.id)?'可以出发':'还没到这里',x.background,'node',x.id,!g.canStart(x.id))));L.primary='返回主线';L.main=['continue'];L.secondary='支线';L.aux=['nav','J03'];L.status=s.returnRun?'回访领奖后返回 '+s.returnRun.node:'已通关的地点可以回访，当前进度会保留';}
  if(view==='J01'){L.primary=s.run&&s.run.index>=s.run.actions.length?'查看奖励':'继续主线';L.body+=list([row('可选委托','除草、料理与伙伴的小心愿','chapter-1/props/quest-clip.png','nav','J03'),row('材料与来源','查看持有物品','chapter-1/props/patrol-bag.png','nav','J04'),row('收藏与回忆','图鉴、服饰和规则重战','post-game/collection/story-book.png','nav','J05')]);}
  if(view==='C01'){
   const e=c.enemies.find(e=>e.id===st?.arg);L.title=e?.name||n.title;L.body=`<div class="readyParty">${s.party.map(id=>img(partner(id).actions.idle[0].file)).join('')}</div><p class="centerCopy">${s.party.map(id=>esc(partner(id).name)).join('、')}</p><p class="centerCopy">力量 ${g.partyPower()} · 生命 ${85+s.party.reduce((sum,id)=>sum+g.partnerStats(id).life,0)}<br>${{guard:'保护',break:'突破',cheer:'应援'}[s.settings.skill]} · ${s.settings.auto?'自动':'手动'} · 便当${s.bento?esc(g.recipe(s.bento).name):'不携带'}</p>`;L.status=n.recommended_level?'建议 Lv'+n.recommended_level+' · '+g.battleHint(e):'';L.primary=st?.kind==='battle'?'开始讨伐':'返回主线';L.main=st?.kind==='battle'?['battle']:['continue'];L.secondary='调整小队';L.aux=['nav','P03'];
  }
  if(view==='C01'&&g.battle&&!g.battle.outcome&&st?.kind==='battle')L.primary='继续战斗';
  if(['C03','C04','C05','F02'].includes(view)&&g.battle){if(g.pauses.has('stall')){L.title='讨伐已暂停';L.body=noticeCard('大家都在这里','画面停顿后，敌我都已暂停。',partner('hero').actions.idle[0].file);L.primary='继续战斗';L.main=['resume-battle'];L.secondary='调整小队';L.aux=['nav','P03'];L.status='';return L;}return battleLayout();}
  if(view==='C06'){const ready=s.run&&s.run.index>=s.run.actions.length,optional=s.run?.track==='commission',reward=g.pendingReward(),grants=[...(reward.coins>0?['金币 +'+Math.min(reward.coins,c.rules.coins_cap-s.coins)]:[]),...Object.entries(reward.items||{}).filter(([id,q])=>q>0).map(([id,q])=>c.items.find(i=>i.id===id).name+' ×'+q)],report=s.flags.lastBattleReport,battle=report?.node===s.run?.node&&s.run?.actions.some(x=>x.kind==='battle');L.title=optional?'委托完成':'讨伐完成';L.body=noticeCard(n.title,ready?(grants.join(' · ')||'目标已完成'):stepLabel(st),'chapter-1/ui/victory-ribbon.png');L.primary=ready?(grants.length?(optional?'领取委托奖励':'领奖并继续'):'完成关卡'):'查看下一步';L.disable=!!optional&&!grants.length;L.main=ready?[optional?'claim-commission':'claim-node']:['continue'];L.secondary=battle?'查看战报':'查看手账';L.aux=battle?['report']:['nav','J01'];L.status='';}
  if(view==='C07'){L.primary='免费重试';L.main=['battle'];L.secondary='调整小队';L.aux=['nav','P03'];L.status=g.battle?.stats.shieldDamage>g.battle?.stats.partyDamage?'护盾吸收偏多，试试突破特训':'受伤较多，可以升级或调整保护';}
  if(view==='C08'){
   const report=g.battleReport()||s.flags.lastBattleReport||(s.flags.lastReport?{stats:s.flags.lastReport,elapsed:s.flags.lastBattleMs,enemy:'上次战报',outcome:'legacy'}:null),v=report?.stats;
   L.title='战斗记录';L.top=report?`${report.enemy} · ${number((report.elapsed||0)/1000)}秒 · ${({win:'胜利',lose:'战败',ongoing:'进行中',legacy:'旧记录'})[report.outcome]||'待保存'}`:'还没有讨伐记录';
   L.body=v?list([row('我方造成的伤害',`本体 ${number(v.partyDamage)} · 破盾 ${number(v.shieldDamage)} · 跟班 ${v.addDamage===undefined?'未记录':number(v.addDamage)}`,'chapter-1/effects/hit.png','nav','P04'),row('队伍受到的伤害',`直接 ${number(v.directDamage)} · 湿区 ${number(v.wetDamage)}`,'chapter-1/ui/protection.png','nav','P04'),row('减免与恢复',`减免 ${number((v.guardAbsorbed||0)+(v.mealAbsorbed||0))} · 恢复 ${v.healed===undefined?'未记录':number(v.healed)}`,'chapter-2/effects/shield.png','nav','P05'),row('这场配合',report.guards===undefined?'旧记录未保存次数':`格挡 ${report.guards}次 · 打断 ${report.interrupts}次`,'chapter-1/props/quest-clip.png','nav','P03')]):noticeCard('还没有战报','完成或开始一次讨伐，就会显示真实伤害和配合记录。','chapter-1/props/quest-clip.png');
   L.primary=g.battle?'返回战斗':'返回主线';L.main=['battle-return'];L.secondary='技能策略';L.aux=['nav','P04'];L.status=!v?'开始战斗后会显示记录':!(v.directDamage||v.wetDamage)?'本场未受伤 · 上滑查看更多战报':'上滑查看减免、恢复与格挡记录';
  }
  if(view==='P01'||view==='H03'){
   L.title=view==='P01'?'七位伙伴的手账':'今天谁来做客？';L.body=list(c.partners.map(p=>row(p.name,s.partners[p.id]?`已入队 · 等级${s.partners[p.id].level}`:s.seen.includes(p.id)?'已见面 · '+p.join+'后加入':'还没见面',portrait(p.id),'partner',p.id)));L.primary='查看伙伴';L.main=['nav',view==='P01'?'P02':'H04'];L.secondary='编队';L.aux=['nav','P03'];L.status='见面、入队、上阵分别记录';
  }
  if(view==='P02'){
   const p=partner(selectedPartner),owned=s.partners[p.id],maxed=owned?.level>=20,cost=owned?c.rules.upgrade_costs[owned.level-1]:0,now=g.partnerStats(p.id),next=g.partnerStats(p.id,Math.min(20,(owned?.level||1)+1));
   L.title=p.name;L.body=noticeCard(owned?`等级 ${owned.level} / 20`:p.join+'入队',owned?`${maxed?'已经满级':`费用 ${cost}金币`}。力量 ${now.power}${maxed?'':' → '+next.power}；生命加成 ${now.life}${maxed?'':' → '+next.life}。`:'入队后可以查看成长数值，再决定如何养成。',portrait(p.id));if(owned)L.body=`<div class="featureCard growthCard">${img(portrait(p.id),'featureArt')}<div><h4>等级 ${owned.level} / 20</h4><p>${maxed?'已经满级':`费用 ${cost}金币`}</p><p>力量 ${now.power}${maxed?'':' → '+next.power}</p><p>生命加成 ${now.life}${maxed?'':' → '+next.life}</p><p>${esc(g.partnerTrait(p.id))}</p></div></div>`;L.primary=maxed?'已经满级':owned?'升级伙伴':'查看入队条件';L.main=owned?['upgrade',p.id]:['nav','J02'];L.disable=maxed||!!owned&&s.coins<cost;L.secondary='特训';L.aux=['nav','P05'];L.status=!owned?'入队后可以升级':s.coins<(cost||0)?`还差${cost-s.coins}金币，可重战或巡逻`:s.party.includes(p.id)?'队伍力量 +3 · 生命上限 +14':'上阵后才计入队伍力量与生命';
  }
  if(view==='P03'){
   L.title=`小队 ${chosenParty.length} / ${s.partners.usagi?3:2}`;L.body=`<div class="playRoster">${c.partners.map(p=>`<button class="friendChip ${chosenParty.includes(p.id)?'chosen':''}" data-action="toggle-party" data-arg="${p.id}" ${s.partners[p.id]?'':'disabled'}>${img(portrait(p.id))}${p.name}<small>${s.partners[p.id]?p.role:'尚未加入'}</small></button>`).join('')}</div>`;L.primary='保存小队';L.main=['save-party'];L.secondary='技能策略';L.aux=['nav','P04'];L.status=chosenParty.length?`小队力量 ${chosenParty.reduce((sum,id)=>sum+g.partnerStats(id).power,0)+(s.training==='break'?8:0)} · 生命上限 ${85+chosenParty.reduce((sum,id)=>sum+g.partnerStats(id).life,0)}`:'至少选一位伙伴，再保存小队';
  }
  if(view==='P04'){
   L.title='讨伐策略';L.body=`<div class="playRoster strategyRoster">${['guard','break','cheer'].map(k=>`<button class="friendChip ${s.settings.skill===k?'chosen':''}" data-action="skill-mode" data-arg="${k}" aria-label="${esc(g.skillAvailability(k)||({guard:'蓄力时保护并反击',break:'破盾与打断',cheer:'恢复队伍生命'})[k])}" ${g.skillAvailability(k)?'disabled':''}>${img('chapter-1/ui/'+(k==='guard'?'protection':'attack')+'.png')}${({guard:'保护',break:'突破',cheer:'应援'})[k]}<small>${g.skillAvailability(k)?(k==='break'?'乌萨奇加入':'小八加入'):({guard:'蓄力保护',break:'破盾打断',cheer:'恢复生命'})[k]}</small></button>`).join('')}</div>`;L.primary='自动 · '+(s.settings.auto?'开':'关');L.main=['toggle-auto'];L.secondary='返回主线';L.aux=['continue'];L.status='';
  }
  if(view==='N03'){L.title='游戏设置';L.body=list([row('讨伐策略','自动释放与队伍技选择','chapter-1/wheel/settings.png','nav','P04')]);L.primary='返回';L.main=['return'];L.secondary='返回主线';L.aux=['continue'];L.status='';}
  if(view==='P05'){const locked=!s.flags.trained&&!(s.inventory.book>0);L.body=list([row('稳守特训'+(s.training==='guard'?' · 已选':''),locked?'2-2讨伐首通取得教材':'保护时间延长；已解锁后免费切换','chapter-2/props/lesson-book.png','train','guard',locked),row('突破特训'+(s.training==='break'?' · 已选':''),locked?'需要1份教材':'对护盾造成更多伤害','chapter-2/props/training-pennant.png','train','break',locked)]);L.primary='返回主线';L.main=['continue'];L.secondary='教材来源';L.aux=['source','book'];L.status=s.flags.trained?'已经解锁，切换不重复扣教材':'教材 '+(s.inventory.book||0)+' / 1';}
  if(view==='P06'||view==='E02'){L.body=list(c.equipment.map(e=>{const reason=g.equipmentAvailability(e.id),active=s.equipment[e.kind]===e.id;return row(e.name,active?'已经装备':reason||'可以装备',e.art,'equip',e.id,!!reason);}));L.primary='返回主线';L.main=['continue'];L.secondary='材料来源';L.aux=['source','parts'];L.status=s.flags.forged?'分支已开放，免费改回':'零件 '+(s.inventory.parts||0)+' / 2';}
  if(view==='H01'){
   const props=Object.entries(s.placements).map(([slot,id])=>{const f=c.furniture.find(f=>f.id===id);return f?`<img src="../../assets/${f.art}" class="campProp prop-${slot}" alt="${esc(f.name)}">`:'';}).join('');
   L={...L,immersive:true,top:'',title:'',body:'',status:'',background:'chapter-1/backgrounds/camp-clearing.png'};
   const all=campResidents(),pages=Math.max(1,Math.ceil(all.length/3));campPage=Math.min(campPage,pages-1);const residents=all.slice(campPage*3,campPage*3+3);
   const propPositions={ground:[76,225,160,44],shelter:[68,90,224,102],seat:[35,212,50,42],table:[270,208,55,47],display:[40,115,44,49],light:[281,119,35,50],work:[154,222,45,39]};
   L.details=sceneText(`金币 ${s.coins} · ${n.id}`,78,42,204,24,13)+Object.entries(s.placements).map(([slot,id])=>{const f=c.furniture.find(f=>f.id===id),r=propPositions[slot];return f&&r?sceneImage(f.art,...r,`data-prop="${f.id}"`,f.name):'';}).join('')+residents.map((id,i)=>{const x=residents.length===1?125:residents.length===2?68+i*114:25+i*100,y=residents.length===3?(i===1?151:132):145;return `<button class="sceneBuddy" data-action="partner" data-arg="${id}" style="left:${x}px;top:${y}px;width:110px;height:96px" aria-label="${esc(partner(id).name)}">${img(campFrame(id))}</button>`;}).join('')+sceneButton('布置','nav','H02',49,80,54,44)+(pages>1?sceneButton('上一组','camp-page','-1',112,80,62,44)+sceneButton('下一组','camp-page','1',183,80,62,44)+sceneText(`${campPage+1} / ${pages}`,146,117,68,20,11):'')+sceneButton('菜单','menu','',270,80,46,44,'chapter-1/wheel/settings.png')+sceneButton('手账','nav','J01',63,260,58,59,'chapter-1/wheel/notebook.png')+sceneButton('继续讨伐','continue','',122,284,116,46,'',true)+sceneButton('伙伴','nav','H03',239,260,58,59,'chapter-1/wheel/party.png');
  }
  if(view==='H02'){L.body=list([...c.furniture.filter(f=>s.furniture.includes(f.id)).map(f=>row(f.name,s.placements[f.slot]===f.id?'已摆放，可撤下 · '+({ground:'地垫位',seat:'坐席',table:'桌面',display:'展示位',light:'灯位',work:'工作位',shelter:'遮雨位'})[f.slot]:'选择固定摆位',f.art,'place',f.id)),row('营地服饰','换装／换回原装','partners/hero/stills/portrait.png','nav','H05'),row('巡逻','安排地点／领取收益','chapter-1/props/patrol-bag.png','nav','H07')]);L.primary='返回主线';L.main=['continue'];L.secondary='回营地';L.aux=['nav','H01'];L.status='';}
  if(view==='H04'){const hint=affection?.id===selectedPartner&&g.now<affection.until;L.title=partner(selectedPartner).name;L.body=noticeCard('今天也辛苦啦',`亲密 ${s.partners[selectedPartner]?.friendship||0}。摸头 +1；送1份米可增加3点亲密。`,s.partners[selectedPartner]?campFrame(selectedPartner):portrait(selectedPartner));const gift=g.partnerGift(selectedPartner);if(gift){const items=Object.entries(gift.items).map(([id,q])=>c.items.find(i=>i.id===id).name+' ×'+q).join(' · ');if(gift.ready)L.body=noticeCard('给你的小小回礼',`金币 +${gift.coins} · ${items}`,campFrame(selectedPartner));else L.body+=row('伙伴回礼',`金币 +${gift.coins} · ${items} · 亲密 ${gift.friendship}${gift.after?' · '+gift.after+'通关后':''}`,'chapter-1/props/quest-clip.png','claim-gift',selectedPartner,!gift.ready);}else L.body+='<p class="centerCopy">回礼已经收齐啦</p>';L.primary='摸摸头';L.main=['pet',selectedPartner];L.secondary='送份食物';L.aux=['feed',selectedPartner];if(gift?.ready){L.primary='收下回礼';L.main=['claim-gift',selectedPartner];}L.status=hint?(affection.delta?`好开心！亲密 +${affection.delta}`:'刚刚摸过啦，歇一小会儿再来'):'轻点后会回应你；每半秒记一次';}
  if(view==='H05'){L.body=list([...Object.keys(s.wearing).map(id=>row(partner(id).name+' · 换回原装','收好服饰，不会丢失',partner(id).portrait,'clear-costume',id)),...c.costumes.map(x=>row(x.name,`${partner(x.partner).name} · ${x.unlock==='post'?'通关后':x.unlock}解锁`,x.portrait,'costume',x.id,!s.completed.includes(x.unlock)&&!(x.unlock==='post'&&s.ending.won)))]);L.primary='回营地';L.main=['nav','H01'];L.secondary='七人名册';L.aux=['nav','P01'];L.status='营地／名册服饰不替换战斗动作';}
  if(view==='H06'){
   const story=g.dialogue();if(story){const line=story.lines[s.run.storyLine]||story.lines[0],who=c.partners.find(p=>p.name===line.speaker);L.title=line.speaker;L.body=`<div class="storyCard">${img(who?who.portrait:partner('hero').portrait,'storyPortrait')}<div><p>${esc(line.text)}</p></div></div>`;const next=story.lines[s.run.storyLine+1];L.primary=next?next.speaker==='旁白'?'继续故事':next.speaker!==line.speaker&&next.speaker.length<=3?'听'+next.speaker+'说':'继续对话':stepDestinationLabel(s.run.actions[s.run.index+1]);L.main=['story'];L.secondary='跳过对话';L.aux=['skip-story'];L.status='';}
   else{L.title='我们的回忆册';L.body=list([...(s.ending.won?[row('七人庆功宴','从头重看，不重复发奖励','chapter-8/props/photo-frame.png','replay-ending')]:[]),...s.stories.map(id=>{const x=c.stories.find(x=>x.id===id);return row(x?.lines[0].speaker||id,x?.lines[0].text||'回忆已保存','post-game/collection/story-book.png','replay-story',id);})]);L.primary='回手账';L.main=['nav','J01'];L.secondary='伙伴故事';L.aux=['nav','H03'];L.status='补看不会再发奖励';}
   if(story?.id==='all-visitors'){L.body=`<div class="feastPortraits feastGroup">${c.partners.map(p=>`<div>${img(p.portrait)}<span>${p.name}</span></div>`).join('')}</div><p class="centerCopy">${esc(story.lines[s.run.storyLine]?.text||'大家都来啦，今晚一起坐坐。')}</p>`;}
  }
  if(view==='H07'){const reward=g.patrolReward();L.body=noticeCard(s.patrol?`正在巡逻 ${s.patrol.node}`:'还没安排巡逻',s.patrol?`当前可领取${reward}金币；最多8小时。`:'选择已经通关的节点，安全小路才可巡逻。','chapter-1/props/patrol-bag.png');L.primary=s.patrol?'领取收益':'开始巡逻';L.main=[s.patrol?'claim-patrol':'start-patrol'];L.secondary=s.patrol?'结束巡逻':'选择地点';L.aux=s.patrol?['stop-patrol']:['nav','J02'];L.status='仅在游戏运行时累计收益';}
  if(view==='W01'||view==='W03'){L.body=list([row('自由练习','按当前伙伴的范围清理','chapter-2/props/harvesting-tool.png','free-weed','practice'),row('最高级检定','通关后开放，8次行动','post-game/collection/grass-exam-master.png','free-weed','advanced',!s.ending.won)]);L.primary=st?.kind==='weed'?'开始当前目标':'自由练习';L.main=st?.kind==='weed'?['begin-weed']:['free-weed','practice'];L.secondary='返回主线';L.aux=['continue'];L.status=st?.kind==='weed'?'当前目标已经准备好':'隐藏物不阻断基础通过';}
  if(view==='W02'){
   const w=g.weeding,route=g.weedingRoute();L.title=route.ready?'小路通啦':'清出通往出口的小路';L.top=`除草 · 行动 ${w?.actions??'—'}`;
   L.body=w?`<div class="playGrid">${w.cells.map((hp,i)=>`<button class="playGrass ${w.selection.includes(i)?'selected':''} ${route.cells.includes(i)?'connected':''} ${i===3?'exitCell':i===13?'entryCell':''}" data-action="grass" data-arg="${i}" aria-label="第${Math.floor(i/5)+1}行第${i%5+1}列${i===3?'出口':i===13?'起点':''}">${img('chapter-2/tiles/'+(i===w.exit?'exit':hp===2?'hard':hp===1?(w.hardCells.includes(i)?'partly-cleared':'shallow'):'bare-soil')+'.png')}${i===3||i===13?`<small>${i===3?'出口':'起点'}</small>`:''}</button>`).join('')}</div>`:noticeCard('从起点清到出口','选草格，再清理；小路连通后带回收获。','chapter-2/tiles/exit.png');
   L.primary=!w?'开始除草':route.ready?'领取收获':!w.actions?'重新除草':w.selection.length?'清理·耗1次':'先选草格';L.main=[!w?'begin-weed':route.ready?'finish-weed':!w.actions?'retry-weed':'clear-grass'];L.disable=!!w&&!route.ready&&w.actions>0&&!w.selection.length;L.secondary='回手账';L.aux=['nav','J01'];L.status=w?(route.ready?'嫩叶 +2':`${{single:'单格',column:'整列',area:'小片'}[w.range]} · ${w.selection.length?'选中 '+w.selection.length+' 格':'从下方起点出发'}`):'';
  }
  if(view==='W04'){L.title='除草完成';L.body=noticeCard('嫩叶 +2','已放入背包','chapter-2/effects/exam-pass.png');L.primary='返回主线';L.main=['continue'];L.secondary='再练习';L.aux=['free-weed','practice'];L.status='';}
  if(view==='W05'){
   const job=s.gathering,target=job?.item||(st?.kind==='gather'?st.arg:source?.item),item=c.items.find(i=>i.id===target),done=!job&&lastGather&&((s.inventory[lastGather.item]||0)>lastGather.before),received=done?c.items.find(i=>i.id===lastGather.item):null;
   L.title=job?'正在采集':done?'采集完成':item?'采集'+item.name:'安全采集地';
   L.body=job||item?noticeCard((item||c.items.find(i=>i.id===job.item)).name,job?`采集中 · ${Math.max(0,Math.ceil((job.duration-(g.now-job.start))/1000))}秒`:`背包 ${s.inventory[item.id]||0} · 每次 +${['rice','root'].includes(item.id)?2:1}`,item.art):'';
   if(done)L.body=noticeCard(received.name+' +'+((s.inventory[received.id]||0)-lastGather.before),'已放入背包',received.art);
   L.body+=list(c.items.filter(i=>i.id!=='book'&&(i.chapter<=g.unlockedChapter()||i.chapter===9&&s.ending.won)).sort((a,b)=>(b.id===target)-(a.id===target)).map(i=>row('采集'+i.name,'背包 '+(s.inventory[i.id]||0),i.art,'gather',i.id,!!job)));
   L.primary=job?'采集中…':done?(source?sourceReturnLabel():'查看下一步'):st?.kind==='report'?'提交采集报告':item?'采集'+item.name:'回到委托';L.main=job?['continue']:done?(source?['source-return']:['carry-gather']):st?.kind==='report'?['simple','report']:item?['gather',item.id]:['continue'];L.disable=!!job;L.secondary=source?sourceReturnLabel():'回手账';L.aux=source?['source-return']:['nav','J01'];L.status='';
  }
  if(view==='K01'){
   L.title='今天做点什么？';L.body=st?.kind==='branch'&&st.arg==='orders'?list(g.branchOptions().map(id=>row(g.recipe(id).name,'选择这张雨天订单',g.recipe(id).art,'branch',id))):list(c.recipes.filter(r=>g.canRecipe(r.id)).map(r=>row(r.name,missing(r).join('、')||'材料齐备',r.art,'recipe',r.id)));L.primary='返回主线';L.main=['continue'];L.secondary='配方与食材';L.aux=['nav','K02'];L.status='自动制作，进入绿色区可加快';
  }
  if(view==='K02'){const r=g.recipe(selectedRecipe);L.title=r.name;L.body=noticeCard('所需食材',Object.entries(r.ingredients).map(([id,q])=>`${c.items.find(i=>i.id===id).name} ${s.inventory[id]||0}/${q}`).join(' · '),r.art);L.primary=s.cooking?'正在制作':'开始制作';L.disable=!!s.cooking||missing(r).length>0;L.main=['cook',r.id];L.secondary='去找食材';L.aux=['source',Object.keys(r.ingredients).find(id=>(s.inventory[id]||0)<r.ingredients[id])||Object.keys(r.ingredients)[0]];L.status=missing(r).join('、')||'食材在开始制作时扣除一次';}
  if(view==='K01'&&st?.kind!=='branch'){L.body+=list([row('战前便当','选择成品，开战时消耗','chapter-3/props/serving-tray.png','nav','K05'),row('掌勺伙伴','订单出餐后可以换班','partners/partner/stills/apron-portrait.png','nav','K04')]);L.primary='返回主线';L.main=['continue'];}
  if(view==='K03'){
   const job=s.cooking,r=g.recipe(job?.recipe)||g.recipe(st?.arg)||g.recipe(selectedRecipe),ratio=job?Math.min(1,(g.now-job.start)/job.duration):0,green=job&&ratio>=.3&&ratio<=.68&&!job.boosted;
   const finished=!job&&(st?.kind==='deliver'||(st?.kind!=='cook'&&(s.meals[r.id]||0)>0));L.title='小八的饭团摊';L.body=`<div class="card cookingCard"><small>${job?'自动出餐 · '+r.name:finished?'饭团做好啦':'食材备好就可以开始'}</small><div class="chefRow">${img('partners/partner/stills/apron-portrait.png','chef')}<div><h4>${job?'香味出来啦':r.name}</h4><small>${job?'错过火候也会做好':finished?'趁热送到客人手里':missing(r).join('、')||'材料齐备'}</small></div></div><div class="gauge"><i style="left:${finished?96:ratio*96}%"></i></div></div>`;L.primary=job?green?'加快制作':'自动制作中':finished?'查看交付':'开始制作';L.main=job?['boost']:finished?(st?.kind==='deliver'?['current']:['nav','K06']):['cook',r.id];L.disable=!!job&&!green;L.secondary='食材来源';L.aux=['source',Object.keys(r.ingredients).find(id=>(s.inventory[id]||0)<r.ingredients[id])||Object.keys(r.ingredients)[0]];L.status=job?green?'进入绿色区，可以加快制作':`${Math.max(0,Math.ceil((job.duration-(g.now-job.start))/1000))}秒后出餐`:'切页可以继续制作，完成后会有提示';
  }
  if(view==='K04'){L.body=list(c.partners.filter(p=>s.partners[p.id]).map(p=>row(p.name,s.staff===p.id?'当前店员':'订单结束后可切换',p.portrait,'staff',p.id,!!s.cooking)));L.primary='返回主线';L.main=['continue'];L.secondary='回订单';L.aux=['nav','K01'];L.status='店员仍可以同时在战斗编队中';}
  if(view==='K05'){L.body=list([row('不携带便当','也可以直接出发','chapter-3/props/serving-tray.png','bento',''),...c.recipes.filter(r=>g.canRecipe(r.id)).map(r=>row(r.name,`成品 ${s.meals[r.id]||0} · ${({heal:'恢复生命',sweep:'首次群攻',regen:'持续恢复',guard:'临时护盾',cheer:'鼓舞出手'})[r.effect]}`,r.art,'bento',r.id))]);L.primary='返回主线';L.main=['continue'];L.secondary='去做料理';L.aux=['nav','K01'];L.status=s.bento?'已选 '+g.recipe(s.bento).name:'开战时消耗，同挑战重试不重复扣';}
  if(view==='K06'){const id=st?.kind==='deliver'?st.arg:selectedRecipe,r=g.recipe(id),delivered=st?.kind!=='deliver'&&!!s.flags.lastDeliveries?.[id]&&s.flags.lastDeliveries[id].jobId===s.flags.deliveryOrders?.[id];L.body=noticeCard(delivered?'谢礼收好啦':id==='wick'?'灯芯已经备好':id==='festival-set'?'组合订单':r?.name||'交付料理',id==='wick'?`灯芯 ${s.inventory.wick||0}`:id==='festival-set'?'团子与接力饭盒都要准备好':`成品 ${s.meals[id]||0}份`,r?.art||'chapter-4/props/wick-spool.png');L.primary=delivered?'已经交付':'确认交付';L.main=['deliver',id];L.disable=delivered;L.secondary='查看订单';L.aux=['nav','K01'];L.status='';}
  if(view==='J03'){L.title='可选委托';L.body=list([...(s.run?.track==='commission'?[row('继续这份委托',stepLabel(st),'chapter-1/props/quest-clip.png','commission',s.run.node)]:[]),...c.nodes.filter(n=>n.optional_steps?.length&&(g.canStart(n.id)||s.completed.includes(n.id))).map(n=>row(n.id+' '+n.title,(s.commissionCompleted||[]).includes(n.id)?'奖励已领取':(s.commissions?.[n.id]?'进度已保留 · ':'')+n.optional_steps.length+'项目标 · '+n.commission_reward.coins+'金币','chapter-1/props/quest-clip.png','commission',n.id,(s.commissionCompleted||[]).includes(n.id))),...c.quests.map(q=>row(q.title,s.receipts[q.receipt]?'奖励已领取':g.questReady(q.id)?'领取 '+q.coins+'金币':s.quests?.[q.id]?.accepted?q.goal:'接下委托 · '+q.unlock+'后开放','chapter-1/props/quest-clip.png',g.questReady(q.id)?'claim-quest':'quest',q.id,!!s.receipts[q.receipt]||!s.completed.includes(q.unlock)))]);L.primary='返回主线';L.main=['continue'];L.secondary='章节';L.aux=['nav','J02'];L.status='';}
  if(view==='J04'){L.body=list(c.items.map(i=>row(i.name,`持有 ${s.inventory[i.id]||0} · 查看来源`,i.art,'source',i.id)));L.primary=sourceReturnLabel();L.main=['source-return'];L.secondary='去采集';L.aux=['nav','W05'];L.status='不会用金币买不到必需主线材料';}
  if(view==='J05'){L.body=list([row(`敌人 ${(s.flags.seenEnemies||[]).length} / ${c.enemies.length}`,'普通、精英和首领分开记','chapter-1/enemies/grass/idle.png','nav','C08'),row(`料理 ${s.recipes.length}/${c.recipes.length} · 家具 ${s.furniture.length}/${c.furniture.length}`,'逐项有获得来源','post-game/collection/collection-reward.png','nav','H02'),row('回忆 '+s.stories.length+' 段','见面、心愿与庆功小结','post-game/collection/story-book.png','nav','H06'),row('规则重战 '+s.challengeClears.length+' / 8','通关后继续生活与挑战','post-game/collection/challenge-complete.png','nav','F05')]);L.primary='领取里程碑';L.main=['claim-collection'];L.secondary='服饰';L.aux=['nav','H05'];L.status='配方齐全或挑战全通，收下纪念家具';}
  if(view==='E01'){
   if(st?.kind==='branch')L.body=list(g.branchOptions().map(x=>row(({left:'左侧摊灯',middle:'中间摊灯',right:'右侧摊灯'})[x],'亮灯、短战、交灯芯','chapter-4/props/lantern-on.png','branch',x)));
   else L.body=noticeCard('照亮眼前的小路',`灯芯 ${s.inventory.wick||0} · 已点亮${s.run?.lights.length||0}处`,'chapter-4/props/portable-lantern.png');
   L.primary=st?.kind==='light'?'点亮这盏灯':'返回主线';L.main=st?.kind==='light'?['simple','light']:['continue'];L.secondary='回手账';L.aux=['nav','J01'];L.status='先改变照明，再进入对应战斗';
  }
  if(view==='E03'){L.title=n.title;L.body=noticeCard('看清标记，再往前走',stepLabel(st)||'当前线索已记入手账。','chapter-5/props/footprints.png');L.primary=st?.kind==='investigate'?'调查这里':'继续讨伐';L.main=st?.kind==='investigate'?['simple','investigate']:['continue'];L.secondary='看路线';L.aux=['nav','C02'];L.status='调查完成才记线索，不会打开页面就完成';}
  if(view==='C02'){L.body=list([row('走较短路线','短战 · 较快抵达','chapter-1/props/signpost.png','route','bold'),row('顺路采集','收集材料 · 再与伙伴汇合','chapter-2/props/harvesting-tool.png','route','safe')]);L.primary='走较短路线';L.main=['route','bold'];L.secondary='顺路采集';L.aux=['route','safe'];L.status='当前选择会产生不同操作步骤';}
  if(view==='E04'){L.primary='返回主线';L.main=['continue'];L.secondary='去做暖汤';L.aux=['recipe','hot-soup'];L.status='湿区伤害与直接受伤分别记录';}
  if(view==='E05'){L.body=list(['heal','light','break'].map(k=>row(({heal:'恢复支援',light:'灯会支援',break:'破盾支援'})[k],'选定后，在战斗之间使用1次','chapter-7/ui/'+({heal:'heal-support',light:'light-support',break:'shield-break-support'})[k]+'.png','support',k)));L.primary='返回主线';L.main=['continue'];L.secondary='筹备分支';L.aux=['nav','J02'];L.status='三个筹备分支完成两个就可继续';}
  if(view==='E06'){const next=s.run?.actions[s.run.index+1],enemy=c.enemies.find(e=>e.id===next?.arg);L.body=noticeCard(enemy?'下一场 · '+enemy.name:'下一段小路','可以换阵、准备便当，再确认继续。筹备好的支援只用一次。',enemy?.art||'chapter-7/ui/battle-preview.png');L.primary='继续下一战';L.main=['simple','between'];L.secondary='调整小队';L.aux=['nav','P03'];L.status='战间停留，确认才开下一场';}
  if(view==='F01'){L.body=noticeCard('预设与机制演练',stepLabel(st)||'两套预设都已保存；演练可以跳过。','chapter-8/props/party-readiness.png');L.primary=st?.kind==='rehearsal'?'跳过演练':st?.kind==='preset'?'保存当前预设':'返回主线';L.main=st?.kind==='rehearsal'?['rehearse','skip']:st?.kind==='preset'?['simple','preset']:['continue'];L.secondary='调整小队';L.aux=['nav','P03'];L.status='确认准备好，才开放最终战';}
  if(view==='F03'){const p=c.partners[Math.min(s.ending.position,6)],story=c.stories.find(x=>x.id===p.id+':feast');L.body=s.ending.position===0?`<div class="feastPortraits feastGroup">${c.partners.map(p=>`<div>${img(`partners/${p.id}/stills/celebration.png`)}<span>${p.name}</span></div>`).join('')}</div><p class="centerCopy">哇…！今天，大家都回来了。</p>`:noticeCard(p.name,story.lines[0].text,`partners/${p.id}/stills/celebration.png`);L.primary=s.ending.seen||s.ending.position>=c.partners.length-1?'查看制作名单':'下一位伙伴';L.main=s.ending.seen?['nav','F04']:['ending'];L.secondary='跳过演出';L.aux=['ending-skip'];L.status=`${Math.min(s.ending.position+1,7)} / 7位 · 胜利已独立保存`;}
  if(view==='F04'){L.primary='回营地继续';L.main=['nav','H01'];L.secondary='规则重战';L.aux=['nav','F05'];L.status='结局结束，生活和收藏仍可继续';}
  if(view==='F05'){L.body=list(c.challenges.map(x=>row(x.title,s.challengeClears.includes(x.id)?'已领首通纪念品':`${({guard_limit:'保护最多两次',time_limit:'限时完成',party_limit:'最多两位伙伴',no_lamp:'不能使用照明',interrupt_goal:'成功打断两次',wet_multiplier:'湿区伤害增加',waves:'连续三波',phases:'完整两个阶段'})[x.rule]} · ${x.coins}金币`,x.art,'challenge',x.id,!s.ending.won)));L.primary='回到营地';L.main=['nav','H01'];L.secondary='查看收藏';L.aux=['nav','J05'];L.status=s.ending.won?'每项限制独立生效':'通关后开放八项规则重战';}
  if(view==='P02'&&s.partners[selectedPartner])L.body+=row('装备分支','查看装备与材料','chapter-2/props/training-pennant.png','nav','P06');
  if(view==='P02'){L.secondary='动作画廊';L.aux=['gallery-open',selectedPartner];if(s.partners[selectedPartner])L.body+=row('特训','', 'chapter-2/props/lesson-book.png','nav','P05');}
  if(['P01','H04'].includes(view))L.body+=row('动作画廊','',partner(selectedPartner).portrait,'gallery-open',selectedPartner);
  if(view==='N01'){L={...VisualScenes.render('N01',gesture?.chosen>=0?'拖选':'原地松手',true),primary:'',secondary:'',main:null,aux:null};}
  if(view==='N03')L.body+=row('旅程记录','查看存档与版本','post-game/collection/story-book.png','nav','B04');
  if(view==='N04'){L.title='设备面板覆盖演示';L.body=noticeCard('战斗与技能时钟暂停','关闭时回到同一瞬间；这只是设备衔接模拟，不替换实际控制中心。','chapter-1/wheel/settings.png');L.primary='关闭覆盖';L.main=['close-system'];L.secondary='回手账';L.aux=['close-system'];L.status='顶部下滑保留给设备';}
  // A primary action on the current step must commit a choice, never reopen itself.
  if(st&&stepView(st)===view&&L.main?.[0]==='continue'){
   const direct={staff:['staff',st.arg||s.staff],training:['train',s.training||'guard'],forge:['forge',s.equipment.weapon||'handguard'],place:['place',st.arg],support:['support','heal']};
   const names={staff:'确认店员',training:'确认特训',forge:'确认装备',place:'预览布置',support:'选择恢复'};
   if(direct[st.kind]){L.main=direct[st.kind];L.primary=names[st.kind];if(st.kind==='staff'){L.title='确认掌勺伙伴';L.disable=!!s.cooking;L.status=s.cooking?'当前订单出餐后可确认':'';}}
   if(st.kind==='bento'){const ready=(s.meals[st.arg]||0)>0;L.main=ready?['bento',st.arg]:['recipe',st.arg];L.primary=ready?'带上便当':'先做便当';L.status=g.recipe(st.arg).name+' · 成品 '+(s.meals[st.arg]||0)+'/1';}
   if(st.kind==='branch'){L.primary=st.arg==='orders'?'先选一张订单':'先选一条小路';L.disable=true;}
  }
  if(pendingBento){L.body=noticeCard('换一份便当吗？',`下次开战时，消耗1份${g.recipe(pendingBento).name}。同一便当配置免费重试，不再消耗。`,g.recipe(pendingBento).art);L.details='';L.primary='确认更换';L.main=['confirm-bento'];L.secondary='保留原配';L.aux=['cancel-bento'];L.disable=false;L.status='';}
  if(pendingFurniture){const f=c.furniture.find(x=>x.id===pendingFurniture),placed=s.placements[f.slot]===f.id,required=st?.kind==='place'&&st.arg===f.id;L.body=noticeCard(f.name,placed?'已经摆在营地。撤下后物品保留，可以随时再摆。':'这里只是预览，确认才保存摆位；取消保留原来的布置。',f.art);L.primary=placed&&!required?'撤下家具':placed?'确认布置':'确认摆放';L.main=[placed&&!required?'remove-furniture':'confirm-furniture'];L.secondary='取消预览';L.aux=['cancel-preview'];L.status='给营地留一个合适的位置';}
  if(pendingCostume){const x=c.costumes.find(x=>x.id===pendingCostume);L.body=noticeCard(x.name,'这里只是预览；名册与营地换装，战斗保留原装动作。',x.portrait);L.primary='确认换装';L.main=['confirm-costume'];L.secondary='保留原装';L.aux=['cancel-preview'];L.status='可爱的新心情，先看看再决定';}
  if(blockedSave||notice){const message=g.storageError||notice;L.body=`<div class="playNotice"><h4>操作提示</h4><p>${esc(message)}</p></div>`;L.details='';L.status=blockedSave?'准备好后，可以重试刚才的操作':'记录和已经完成的步骤都保留着';L.disable=false;if(!blockedSave){L.primary='好的';L.main=['dismiss-error'];}if(message.includes('金币')){L.secondary='去重战';L.aux=['nav','J02'];}else if(recoveryItem){L.secondary='查看来源';L.aux=['source',recoveryItem];}}
  if(blockedSave||notice||pendingBento||pendingFurniture||pendingCostume)L.immersive=false;
  // A permanent subtitle must convey a real condition, never explain the layout.
  const quietPages=['J01','J02','C01','C02','C06','P01','P02','H03','P04','N02','N03','H05','H06','H07','K01','J03','E03','E04','E06','F01','F04'];
  if(!blockedSave&&!notice&&!pendingBento&&!pendingFurniture&&!pendingCostume&&quietPages.includes(view))L.status='';
  if(!blockedSave&&!notice&&(pendingBento||pendingFurniture||pendingCostume))L.status='';
  return L;
 }
 function FormalPagesSafe(id,n){if(['C03','C04','P03','N01','W02','K03'].includes(id))return VisualScenes.render(id,({C03:'普攻',C04:'蓄力',P03:'替换已满槽',N01:'原地松手',W02:'未选',K03:'制作'})[id],true);return FormalPages.render(id,page(id)?.states[0].name||'',{node:n.id,partner:selectedPartner,recipe:selectedRecipe,costume:selectedCostume});}
 function stepLabel(st){if(!st)return '任务完成，可以领取奖励。';const names={story:'阅读伙伴剧情',battle:'完成讨伐',route:'选择一条小路',branch:'选择并完成两项',upgrade:'升级伙伴',formation:'保存小队',place:'摆放家具',weed:'清出通往出口的路',training:'选择一次特训',staff:'选择店员',cook:'制作料理',deliver:'交付成品',bento:'配置战前便当',light:'点亮灯架',forge:'选择装备分支',investigate:'调查线索',gather:'收集材料',report:'提交采集报告',between:'战间准备，确认继续',support:'选择一次支援',preset:'保存一套预设',rehearsal:'阅读或跳过演练'};const label=c.enemies.find(e=>e.id===st.arg)?.name||g.recipe(st.arg)?.name||partner(st.arg)?.name||c.furniture.find(f=>f.id===st.arg)?.name||c.items.find(i=>i.id===st.arg)?.name||'';return (names[st.kind]||st.kind)+(label?'：'+label:'');}
 function battlePoseFile(id,pose,elapsed=0){let [kind,index]=pose.split('/');const acts=partner(id).actions;if(!acts[kind])kind=kind==='attack'?'strike':kind==='counter'?(acts.assist?'assist':acts.attack?'attack':'strike'):kind==='guard'?'support':'idle';const group=acts[kind]||acts.idle;if(kind==='idle')return quietFrame(id,group,elapsed);return group[Math.min(+index||0,group.length-1)].file;}
 const battleBackground=e=>({1:e.kind==='boss'?'chapter-1/backgrounds/mushroom-clearing.png':'chapter-1/backgrounds/meadow-fork.png',2:'chapter-2/backgrounds/qualifier-clearing.png',3:'chapter-3/backgrounds/market-entrance.png',4:'chapter-4/backgrounds/lantern-stalls.png',5:'chapter-5/backgrounds/mountain-pass.png',6:'chapter-6/backgrounds/wetland.png',7:'chapter-7/backgrounds/night-ambush.png',8:'chapter-8/backgrounds/final-arena.png'})[e.chapter];
 let warmCache=null;
 function battleWarmImages(){
  if(!['C01','C03','C04','C05','F02'].includes(view))return null;
  const e=g.battle?.enemy||(view==='C01'?c.enemies.find(e=>e.id===g.step()?.arg):null);if(!e)return null;
  const key=e.id+'|'+g.s.party.join(',');if(warmCache?.key===key)return warmCache;
  const files=new Map(),add=(file,w,h)=>{w=Math.round(w);h=Math.round(h);files.set(file+'|'+w+'|'+h,{file,w,h,stretch:true});};
  add(battleBackground(e),360,360);
  g.s.party.forEach((id,i)=>{const size=[96,84];for(const f of partner(id).actions.idle)add(f.file,...size);const poses=i===0?['attack/00','attack/01','attack/02','attack/03','attack/04','guard/01','guard/02','counter/02','hurt/00','win/01','lose/01']:['guard/01','win/01','lose/01','counter/01'];for(const pose of poses)add(battlePoseFile(id,pose),...size);});
  for(const [key,r] of Object.entries(e.frame_layouts||{})){if(key.endsWith('|shield')&&!e.shield_hp)continue;add(key.split('|')[0],r.width,r.height);}
  if(!Object.keys(e.frame_layouts||{}).length)for(const f of new Set(Object.values(e.frames||{idle:e.art})))add(f,123,88);
  for(const [f,w,h] of [['charge',22,20],['shield',27,34],['hit',25,23],['hit',17,16],['hit',20,18],['heal',26,29]])add('chapter-1/effects/'+f+'.png',w,h);
  if(e.mechanic==='adds')for(const state of ['idle','hurt','defeated'])add('chapter-3/enemies/acorn/'+state+'.png',56,49);
  return warmCache={key,images:[...files.values()]};
 }
 function battleLayout(){
  const b=g.battle,e=b.enemy,hasShield=b.shield>0,charging=e.mechanic!=='basic'&&b.nextEnemy-b.elapsed<=1800&&b.nextEnemy>b.elapsed&&!b.outcome,hit=b.cue==='hit'||b.cue==='counter',guard=b.guardUntil>b.elapsed;
  const local=b.elapsed-b.lastAttackAt,until=b.nextHit-b.elapsed;let pose='idle/00';
  if(b.outcome==='win')pose='win/01';else if(b.outcome==='lose')pose='lose/01';else if(b.cue==='blocked')pose='guard/02';else if(b.cue==='hurt')pose='hurt/00';else if(b.cue==='counter')pose='counter/02';else if(guard)pose='guard/01';else if(local>=0&&local<70)pose='attack/02';else if(local>=70&&local<156)pose='attack/03';else if(local>=156&&local<266)pose='attack/04';else if(until<=80)pose='attack/01';else if(until<=180)pose='attack/00';
  const front=g.s.party[0]||'hero',back=g.s.party[1],third=g.s.party[2];
  const poseFile=(id,pose)=>battlePoseFile(id,pose,b.elapsed);
  const hittingAdd=hit&&b.lastDamage?.channel==='adds';
  const enemyArt=enemyFrame(e,b,charging,hit&&!hittingAdd),layoutKey=enemyArt+(hasShield?'|shield':'|normal'),rect=e.frame_layouts?.[layoutKey]||{left:188,top:141,width:123,height:88};
  // Sampled alpha-edge contacts for the 84px acorn drawn at (205,180), 56x49.
  const addContacts={hero:[214.33,200],partner:[217.67,197],usagi:[212.33,210],kurimanju:[214.33,200],momonga:[213.67,201],rakko:[213,202],shisa:[212.33,204]};
  const contact=hittingAdd?addContacts[front]:e.frame_contacts?.[layoutKey]?.[front]||e.contacts?.[front]||[214,200],tip=partner(front).contact,attackFeet=[contact[0]-tip[0]+48,224];
  const native=!!globalThis.NATIVE_DEVICE,parts=[];
  const place=(file,x,y,w,h)=>{if(native){parts.push({type:'image',file,x,y:y+17,w,h,stretch:true});return '';}return `<img class="actor" src="../../assets/${file}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px" alt="">`;};
  const actor=(id,file,feet,scale=1)=>native?place(file,feet[0]-48*scale,feet[1]-78*scale,96*scale,84*scale):VisualScenes.actor(id,file,feet,scale);
  const fx=(file,cue,p,size)=>native?place(file,p[0]-size[0]/2,p[1]-size[1]/2,...size):VisualScenes.fx(file,cue,p,size);
  const shadow=(x,y,w=50)=>{if(native){parts.push({type:'box',x:x-w/2,y:y-4+17,w,h:8,fill:'#6e854c',radius:8,opacity:61});return '';}return VisualScenes.shadow(x,y,w);};
  const damage=(value,x,y,kind='')=>{if(native){parts.push({type:'text',x,y:y+17,w:65,h:25,text:value,font:19,color:kind==='shield'?'#446e86':kind==='team'?'#a44756':'#9a4f2e'});return '';}return `<span class="damage ${kind==='shield'?'shieldDamage':kind==='team'?'teamDamage':''}" style="left:${x}px;top:${y}px">${value}</span>`;};
  const hp=(name,value,max,kind)=>`<div class="healthRow"><label>${esc(name)}<b>${Math.max(0,Math.ceil(value))} / ${max}</b></label><div class="bar ${kind}"><i style="width:${Math.max(0,value/max*100)}%"></i></div></div>`;
  let details=native?'':`<div class="health battleTeamHealth" data-zone="health">${hp('队伍生命',b.hp,b.maxHp,'team')}</div><div class="health battleEnemyHealth" data-zone="enemy-health">${hp(e.name,b.enemyHp,e.hp,'')}${hasShield?hp('护盾',b.shield,e.shield_hp,'shield'):''}</div><div class="battleStage">`;
  if(charging){if(native)parts.push({type:'box',x:104,y:231,w:94,h:16,fill:'#f1b17c',radius:8,opacity:80,border:'#ba6d4d'});else details+='<div class="dangerArea"></div>';}
  details+=shadow(151,228)+(back?shadow(86,hasShield?226:213):'')+(third?shadow(50,190):'')+shadow(254,228,64);
  const supportPose=b.outcome==='win'?'win/01':b.outcome==='lose'?'lose/01':guard?'guard/01':b.cue==='counter'?'counter/01':'idle/00';
  if(third)details+=actor('third',poseFile(third,supportPose),[50,186]);
  if(back)details+=actor('partner',poseFile(back,supportPose),[86,hasShield?222:211]);
  details+=actor('hero',poseFile(front,pose),pose.startsWith('attack')||pose.startsWith('counter')?attackFeet:[149,224]);
  const lunge=b.cue==='hurt'||b.cue==='blocked'?-26:0;details+=place(enemyArt,rect.left+lunge,rect.top,rect.width,rect.height);
  if(b.adds.length||hittingAdd)details+=Array.from({length:Math.max(b.adds.length,hittingAdd?1:0)},(_,i)=>place('chapter-3/enemies/acorn/'+(i===0&&hittingAdd?(b.adds.length?'hurt':'defeated'):'idle')+'.png',205+i*45,180,56,49)).join('');
  if(charging)details+=fx('chapter-1/effects/charge.png','charge',[295,163],[22,20]);
  if(guard)details+=fx('chapter-1/effects/shield.png','guard',[193,196],[27,34]);
  if(hit&&local<90)details+=fx('chapter-1/effects/hit.png','hit',contact,[25,23]);
  if(hit&&b.lastDamage)details+=damage((b.lastDamage.channel==='shield'?'盾':'')+'−'+b.lastDamage.value,hittingAdd?237:294,175,b.lastDamage.channel==='shield'?'shield':'');
  if(b.cue==='blocked')details+=fx('chapter-1/effects/hit.png','block',[205,196],[17,16]);
  if(b.cue==='hurt')details+=fx('chapter-1/effects/hit.png','hurt',[188,201],[20,18]);
  if(b.cue==='hurt')details+=damage('−'+Math.ceil(b.lastTaken||0),187,154,'team');
  if(b.cue==='heal')details+=fx('chapter-1/effects/heal.png','heal',[149,192],[26,29]);
  details+='</div>';
  const background={1:e.kind==='boss'?'chapter-1/backgrounds/mushroom-clearing.png':'chapter-1/backgrounds/meadow-fork.png',2:'chapter-2/backgrounds/qualifier-clearing.png',3:'chapter-3/backgrounds/market-entrance.png',4:'chapter-4/backgrounds/lantern-stalls.png',5:'chapter-5/backgrounds/mountain-pass.png',6:'chapter-6/backgrounds/wetland.png',7:'chapter-7/backgrounds/night-ambush.png',8:'chapter-8/backgrounds/final-arena.png'}[e.chapter];
  return {nativeBattle:native?{hp:b.hp,maxHp:b.maxHp,enemyHp:b.enemyHp,enemyMax:e.hp,shield:b.shield,shieldMax:e.shield_hp,parts}:null,top:`${b.challenge?'规则重战':g.s.run?.node||''} · ${Math.floor(b.elapsed/1000)}秒${b.stage===2?' · 第二阶段':''}`,title:e.name,details:native?'':details,background,status:g.pauses.size?'已经暂停':b.outcome==='save-failed'?'结果没保存成功，请重试保存':b.outcome==='win'?(g.s.run?.track==='commission'?'讨伐成功':g.s.run?.index>=g.s.run?.actions.length?g.pendingReward().coins>0?'胜利 · '+g.pendingReward().coins+'金币':'讨伐成功':'讨伐成功'):b.outcome==='lose'?'讨伐失败':'',primary:b.outcome==='win'?battleContinueLabel():b.outcome==='lose'?'免费重试':b.outcome==='save-failed'?'重试保存':b.cooldown>0?`冷却 ${Math.ceil(b.cooldown/1000)}秒`:({guard:'保护大家',break:'突破护盾',cheer:'应援伙伴'})[g.skillKind()],main:b.outcome==='win'?['battle-done']:b.outcome==='lose'?['battle']:b.outcome==='save-failed'?['retry-result']:['cast'],disable:!b.outcome&&b.cooldown>0,secondary:'战报与策略',aux:['report']};
 }
 function enemyFrame(e,b,charging,hit){
  const folders={grass:'chapter-1/enemies/grass/',pounce:'chapter-1/enemies/pounce/','mushroom-boss':'chapter-1/enemies/boss/','hard-bug':'chapter-2/enemies/hard-shell-bug/','exam-boss':'chapter-2/enemies/exam-boss/','market-boss':'chapter-3/enemies/market-boss/','lamp-blower':'chapter-4/enemies/lamp-blower/','rock-armor':'chapter-5/enemies/rock-armor/','puddle-beast':'chapter-6/enemies/puddle-beast/'};
  if(e.frames){let key=b.outcome==='win'?'defeat':b.cue==='hurt'||b.cue==='blocked'?'attack':b.shield>0?'shield':hit?'hurt':charging?'charge':b.cue==='phase'?'transition':e.mechanic==='final'&&b.stage===2?'rage':e.mechanic==='wet'&&b.elapsed%7000<1700?'weak':e.mechanic==='dark'&&(!g.s.flags.lamp||b.challenge?.rule==='no_lamp')&&b.elapsed%4800<3000?'dark':e.mechanic==='dark'?'weak':'idle';return e.frames[key]||e.frames.idle;}
  if(e.id==='lanternroot')return 'chapter-8/enemies/lanternroot-'+(b.outcome==='win'?'down':hit?'hurt':b.stage===2?'rage':charging?'charge-ready':'idle')+'.png';
  const folder=folders[e.id];if(!folder)return e.art;
  const hitName=['grass','pounce','mushroom-boss','hard-bug','exam-boss','market-boss','puddle-beast'].includes(e.id)?'hurt':e.id==='rock-armor'?'vulnerable':'recoil';
  const chargeName=e.id==='market-boss'?'summon':e.id==='puddle-beast'?'wet-windup':e.id==='hard-bug'?'attack':'charge';
  if(e.id==='lamp-blower')return folder+(hit?'recoil':charging?'dimming':'idle')+'.png';
  return folder+(hit?hitName:charging?chargeName:'idle')+'.png';
 }
 function render(){
  if(held)return;const stamp=[view,g.s.revision,g.storageError,notice,sleeping,g.battle?Math.floor(g.battle.elapsed/50):'',motionStamp(),g.s.cooking||g.s.gathering?Math.floor(g.now/100):'',g.weeding?JSON.stringify(g.weeding):'',g.s.patrol&&view==='H07'?Math.floor(g.now/1000):''].join('|');if(stamp===signature)return;signature=stamp;
  const oldScroll=screen.dataset.page===view?(screen.querySelector('.body')?.scrollTop||0):(scrolls[view]||0),L=layout(),isWheel=view==='N01',background=L.background||'chapter-1/backgrounds/meadow-fork.png';screen.dataset.page=view;
  const feedback=L.status?`<div class="stateLabel" data-zone="status">${esc(L.status)}</div>`:'';
  screen.classList.toggle('sceneFirst',!!L.immersive);
  screen.innerHTML=`<div class="scene" style="background-image:url('../../assets/${background}')"></div>${L.top?`<div class="topline" data-zone="meta">${esc(L.top)}</div>`:''}${L.title?`<div class="screenTitle" data-zone="title">${esc(L.title)}</div>`:''}${L.body?`<div class="body" data-zone="body">${L.body}</div>`:''}${L.details||''}${isWheel||L.immersive?'':`${feedback}<div class="screenActions" data-zone="actions">${action(L.secondary,L.aux?.[0]||'nav',L.aux?.[1]||'J01')}${action(L.primary,L.main?.[0]||'continue',L.main?.[1]||'',!!L.disable)}</div>`}${L.immersive?'':`<div class="bottomNav" data-zone="navigation">${action('返回','return')}${action('菜单','menu')}</div>`}${sleeping?'<div class="playSleep">小伙伴休息中<small>轻点一下，只唤醒</small></div>':''}`;
  const body=screen.querySelector('.body');if(body)body.scrollTop=oldScroll;
  if(isWheel&&gesture?.chosen>=0)screen.querySelectorAll('.wheelOption').forEach((e,i)=>e.classList.toggle('chosen',i===gesture.chosen));
  document.querySelector('#playCaption').textContent=notice||`${page(view)?.title||view} · ${g.s.run?g.s.run.node+' '+g.node().title:'手账已保存'}`;
  document.querySelector('#saveInfo').textContent=g.storageError||`本地存档修订 ${g.s.revision}${g.recovered?' · 使用备份恢复':''}`;
  document.querySelector('#progressInfo').textContent=`主线 ${g.s.completed.length}/64 · 入队 ${Object.keys(g.s.partners).length}/7 · 金币 ${g.s.coins}`;
 }
 function dispatch(act,arg){
  const st=currentStep();
  if(act==='gallery-open'){galleryFrom={view,partner:selectedPartner};gallery.selectActor(arg||selectedPartner);if(reducedMotion)gallery.pause();galleryOpen=true;galleryMenu=false;nav('P02',false);return;}
  if(act==='gallery-close'||act==='return'&&inGallery()&&!galleryMenu){const from=galleryFrom;galleryOpen=false;galleryMenu=false;if(from){selectedPartner=from.partner;nav(from.view,false);}else nav('P01',false);return;}
  if(inGallery()){
   if(act==='gallery-list'||act==='return'&&galleryMenu)galleryMenu=!galleryMenu;
   else if(act==='gallery-select'){gallery.select(arg);galleryMenu=false;}
   else if(act==='gallery-actor')gallery.moveActor(Number(arg)<0?-1:1);
   else if(act==='gallery-step')gallery.move(Number(arg)<0?-1:1);
   else if(act==='gallery-play')gallery.toggle();
   else if(act==='gallery-speed')gallery.setSpeed(gallery.speed===1?.5:1);
   if(act.startsWith('gallery-')||act==='return'){signature='';render();return;}
  }
  if(act==='swipe'){swipe(arg);return;}
  if(act==='camp-page'){turnCamp(Number(arg)<0?-1:1);return;}
  if(act==='nav'){nav(arg);return;}
  if(act==='current'||act==='carry-gather'){lastGather=null;openCurrent();return;}
  if(act==='equip'){result(g.equip(arg));return;}
  if(act==='resume-battle'){g.resume('stall');nav(g.battle?.enemy.kind==='normal'?'C03':'C05');return;}
  if(act==='dismiss-error'){notice='';signature='';render();return;}
  if(act==='return'){if(pendingFurniture||pendingCostume||pendingBento){pendingFurniture=null;pendingCostume=null;pendingBento=null;signature='';render();return;}if(view==='N01'){g.resume('menu');nav(menuFrom,false);}else nav(trail.pop()||'J01',false);return;}
  if(act==='menu'){if(view==='N01'){g.resume('menu');nav(menuFrom,false);}else{menuFrom=view;g.pause('menu');nav('N01');}return;}
  if(act==='continue'){lastGather=null;if(g.s.ending.won&&!g.s.ending.seen&&!g.s.run)nav('F03');else openBattle();return;}
  if(act==='commission'){if(result(g.beginCommission(arg)))openCurrent();return;}
  if(act==='claim-commission'){if(result(g.claimCommission()))nav('J03');return;}
  if(act==='node'){if(g.s.run?.track==='commission'&&!result(g.resumeMain()))return;if(!g.s.run||g.s.run.node===arg){if(result(g.beginNode(arg)))openCurrent();}else if(g.s.completed.includes(arg)){if(result(g.beginReplay(arg)))openCurrent();}else{notice='这段旅程尚未开放，先回到当前讨伐吧。';signature='';render();}return;}
  if(act==='story'||act==='skip-story'){if(result(g.storyNext(act==='skip-story')))openCurrent();return;}
  if(act==='route'){if(result(g.chooseRoute(arg)))openCurrent();return;}
  if(act==='branch'){if(result(g.chooseBranch(arg)))openCurrent();return;}
  if(act==='simple'){if(result(g.advanceSimple(arg)))openCurrent();return;}
  if(act==='upgrade'){if(result(g.upgrade(arg))&&st?.kind==='upgrade')openCurrent();return;}
  if(act==='partner'){selectedPartner=arg;nav(['H03','H01'].includes(view)?'H04':'P02');return;}
  if(act==='toggle-party'){chosenParty=chosenParty.includes(arg)?chosenParty.filter(i=>i!==arg):[...chosenParty,arg];signature='';render();return;}
  if(act==='save-party'){if(result(g.setParty(chosenParty)))openCurrent();return;}
  if(act==='toggle-auto'){result(g.settings({auto:!g.s.settings.auto}));return;}
  if(act==='skill-mode'){result(g.settings({skill:arg}));return;}
  if(act==='train'){if(result(g.train(arg)))openCurrent();return;}
  if(act==='forge'){if(result(g.forge(arg)))openCurrent();return;}
  if(act==='place'){selectedFurniture=arg;pendingFurniture=arg;signature='';render();return;}
  if(act==='confirm-furniture'){const r=g.place(pendingFurniture);if(!r.ok){result(r);return;}pendingFurniture=null;if(st?.kind==='place')openCurrent();else{signature='';render();}return;}
  if(act==='remove-furniture'){if(result(g.removeFurniture(pendingFurniture))){pendingFurniture=null;signature='';render();}return;}
  if(act==='clear-costume'){result(g.clearCostume(arg));return;}
  if(act==='cancel-preview'){pendingFurniture=null;pendingCostume=null;signature='';render();return;}
  if(act==='claim-gift'){const r=g.claimPartnerGift(arg);if(result(r)){notice=(r.coins?'金币 +'+r.coins:'金币已满')+' · '+Object.entries(r.items).map(([id,q])=>c.items.find(i=>i.id===id).name+' ×'+q).join(' · ');signature='';render();}return;}
  if(act==='pet'||act==='feed'){const before=g.s.partners[arg]?.friendship||0;if(result(g.interact(arg,act==='feed'))){affection={id:arg,start:g.now,until:g.now+1200,delta:(g.s.partners[arg]?.friendship||0)-before};signature='';render();}return;}
  if(act==='costume'){selectedCostume=arg;pendingCostume=arg;signature='';render();return;}
  if(act==='confirm-costume'){const id=pendingCostume,r=g.setCostume(id);if(!r.ok){result(r);return;}selectedPartner=c.costumes.find(x=>x.id===id).partner;pendingCostume=null;nav('P02');return;}
  if(act==='replay-story'){const story=c.stories.find(x=>x.id===arg);notice=story?.lines.map(x=>x.speaker+'：'+x.text).join(' ')||'这段回忆还没记好';signature='';render();return;}
  if(act==='replay-ending'){if(result(g.replayEnding()))nav('F03');return;}
  if(act==='start-patrol'){result(g.startPatrol(g.s.completed.at(-1)||'1-1'));return;}
  if(act==='claim-patrol'){result(g.claimPatrol());return;}
  if(act==='stop-patrol'){result(g.stopPatrol());return;}
  if(act==='begin-weed'){if(result(g.startWeeding()))nav('W02');return;}
  if(act==='retry-weed'){const w=g.weeding;if(w?.id===st?.id){if(result(g.startWeeding(undefined,true)))nav('W02');}else if(result(g.startFreeWeeding(w?.mode==='advanced')))nav('W02');return;}
  if(act==='free-weed'){if(result(g.startFreeWeeding(arg==='advanced')))nav('W02');return;}
  if(act==='grass'){result(g.selectGrass(+arg));return;}
  if(act==='clear-grass'){result(g.clearGrass());return;}
  if(act==='finish-weed'){const main=g.weeding?.id===st?.id;if(result(g.finishWeeding())){if(main)openCurrent();else nav('W04');}return;}
  if(act==='gather'){const before=g.s.inventory[arg]||0;if(result(g.startGather(arg)))lastGather={item:arg,before};return;}
  if(act==='recipe'){selectedRecipe=arg;nav('K02');return;}
  if(act==='cook'){selectedRecipe=arg;result(g.startCooking(arg),'K03');return;}
  if(act==='boost'){result(g.boostCooking());return;}
  if(act==='deliver'){if(result(g.deliver(arg))&&st?.kind==='deliver')openCurrent();return;}
  if(act==='staff'){if(st?.kind==='staff'){if(result(g.advanceSimple('staff',arg)))openCurrent();}else result(g.tx(null,s=>{if(s.cooking)return {error:'当前订单结束后再换店员'};s.staff=arg;}));return;}
  if(act==='bento'){const paid=g.s.paidChallenges[g.s.run?.challenge];if(arg&&paid&&paid!==arg){pendingBento=arg;signature='';render();return;}if(result(g.setBento(arg||null))&&st?.kind==='bento')openCurrent();return;}
  if(act==='confirm-bento'){const r=g.setBento(pendingBento);if(!r.ok){result(r);return;}pendingBento=null;signature='';render();return;}
  if(act==='cancel-bento'){pendingBento=null;signature='';render();return;}
  if(act==='source'){if(arg==='book'){nav('J02');return;}lastGather=null;source={view,recipe:selectedRecipe,partner:selectedPartner,item:arg};nav('W05');return;}
  if(act==='source-return'){const destination=source?.view;source=null;lastGather=null;if(destination)nav(destination);else openCurrent();return;}
  if(act==='battle'){if(g.battle&&!g.battle.outcome){nav(g.battle.enemy.id==='lanternroot'?'F02':g.battle.enemy.kind==='normal'?'C03':'C05');return;}const retry=g.battle?.outcome==='lose'?g.battle.challenge?.id:null;const r=g.startBattle(retry);if(result(r)){g.resume('page');g.resume('menu');nav(g.battle.enemy.id==='lanternroot'?'F02':g.battle.enemy.kind==='normal'?'C03':'C05');}return;}
  if(act==='cast'){result(g.castSkill());return;}
  if(act==='retry-result'){const b=g.battle;b.outcome=null;g.finishBattle(true);signature='';render();return;}
  if(act==='battle-done'){const optional=g.s.run?.track==='commission',end=g.s.run?.node==='8-8'&&!g.s.returnRun;g.battle=null;if(!optional&&g.s.run?.index>=g.s.run?.actions.length){if(!result(g.claimNode()))return;if(end){nav('F03');return;}openBattle(true);}else{openCurrent();if(!optional&&g.step()?.kind==='battle')dispatch('battle');}return;}
  if(act==='report'){g.reportViewed();nav('C08');return;}
  if(act==='battle-return'){g.battle?nav(g.battle.enemy.id==='lanternroot'?'F02':g.battle.enemy.kind==='normal'?'C03':'C05'):openCurrent();return;}
  if(act==='claim-node'){const end=g.s.run?.node==='8-8'&&!g.s.returnRun;if(result(g.claimNode())){g.battle=null;if(end)nav('F03');else openBattle(true);}return;}
  if(act==='quest'){selectedQuest=arg;if(result(g.acceptQuest(arg))){notice=c.quests.find(q=>q.id===arg)?.script[0].text||'';signature='';render();}return;}
  if(act==='claim-quest'){result(g.claimQuest(arg));return;}
  if(act==='claim-collection'){result(g.claimCollection());return;}
  if(act==='support'){if(result(g.advanceSimple('support',arg)))openCurrent();return;}
  if(act==='rehearse'){if(result(g.advanceSimple('rehearsal',arg)))openCurrent();return;}
  if(act==='ending'||act==='ending-skip'){if(result(g.endingNext(act==='ending-skip'))&&g.s.ending.seen)nav('F04');return;}
  if(act==='challenge'){if(result(g.startBattle(arg))){g.resume('page');nav('C05');}return;}
  if(act==='close-system'){g.resume('system');nav(systemFrom,false);return;}
 }
 screen.addEventListener('click',e=>{if(performance.now()<suppressClick||sleeping)return;const b=e.target.closest('button');if(!b||b.disabled)return;if(b.dataset.action)dispatch(b.dataset.action,b.dataset.arg);else if(b.dataset.target){g.resume('menu');if(view==='N01'){if(trail.at(-1)!==menuFrom)trail.push(menuFrom);nav(b.dataset.target,false);}else nav(b.dataset.target);}});
 const point=e=>{const r=screen.getBoundingClientRect();return [(e.clientX-r.left)*360/r.width,(e.clientY-r.top)*360/r.height];};
 screen.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||held)return;
  if(sleeping){sleeping=false;g.resume('sleep');suppressClick=performance.now()+500;signature='';render();return;}
  const pos=point(e);held={pos,start:performance.now(),moved:false,axis:0,button:!!e.target.closest('button'),top:pos[1]<26};
  if(view==='N01'){gesture={chosen:-1,moved:false,start:pos};return;}
  if(!e.target.closest('button')&&(!e.target.closest('.body')||['H01','C03','C04','C05','F02'].includes(view))&&!held.top){held.timer=setTimeout(()=>{menuFrom=view;g.pause('menu');gesture={chosen:-1,moved:false,start:pos};const temp=held;held=null;nav('N01');held=temp;},c.rules.long_press_ms);}
 });
 screen.addEventListener('pointermove',e=>{if(!held)return;const pos=point(e),dx=Math.abs(pos[0]-held.pos[0]),dy=Math.abs(pos[1]-held.pos[1]),dist=Math.hypot(dx,dy);if(dist>c.rules.press_move_cancel_px){held.moved=true;clearTimeout(held.timer);if(!held.axis){if(dx*100>=dy*c.rules.swipe_axis_percent)held.axis=1;else if(dy*100>=dx*c.rules.swipe_axis_percent)held.axis=2;}}
  if(view==='N01'&&gesture){gesture.moved=gesture.moved||dist>12;const dx=pos[0]-180,dy=pos[1]-172,r=Math.hypot(dx,dy);gesture.chosen=r<34||r>150?-1:Math.round((Math.atan2(dy,dx)*180/Math.PI+90+360)%360/60)%6;screen.querySelectorAll('.wheelOption').forEach((el,i)=>el.classList.toggle('chosen',i===gesture.chosen));}
  if(view==='W02'&&g.weeding&&held.moved){const el=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-action="grass"]');if(el)g.selectGrass(+el.dataset.arg);}
 });
 window.addEventListener('pointerup',e=>{if(!held)return;const h=held;clearTimeout(h.timer);held=null;
  if(h.top&&point(e)[1]-h.pos[1]>45){openSystem();suppressClick=performance.now()+350;return;}
  if(view==='N01'&&gesture?.moved){const picked=gesture.chosen;gesture=null;g.resume('menu');if(picked>=0&&trail.at(-1)!==menuFrom)trail.push(menuFrom);nav(picked<0?menuFrom:['C01','P01','W01','K01','H01','J01'][picked],false);suppressClick=performance.now()+350;return;}
  const end=point(e),dx=end[0]-h.pos[0],dy=end[1]-h.pos[1];
  if(!h.top&&h.axis===1&&Math.abs(dx)>=c.rules.swipe_distance_px&&Math.abs(dx)*100>=Math.abs(dy)*c.rules.swipe_axis_percent&&performance.now()-h.start<=c.rules.swipe_max_ms){suppressClick=performance.now()+350;swipe(dx<0?'left':'right');signature='';render();return;}
  if(h.moved)suppressClick=performance.now()+300;
  signature='';if(h.moved)render();
 });
 function cancelPointer(){if(held)clearTimeout(held.timer);held=null;if(gesture){gesture=null;g.resume('menu');nav(menuFrom,false);}suppressClick=performance.now()+300;}
 window.addEventListener('pointercancel',cancelPointer);
 window.addEventListener('blur',()=>{g.pause('blur');cancelPointer();});
 window.addEventListener('focus',()=>{previous=performance.now();g.resume('blur');});
 function resetTransient(){galleryOpen=false;galleryMenu=false;galleryFrom=null;if(held)clearTimeout(held.timer);held=null;gesture=null;sleeping=false;pendingBento=null;pendingFurniture=null;pendingCostume=null;source=null;lastGather=null;trail=[];menuFrom='J01';systemFrom='J01';suppressClick=0;previous=performance.now();g.pauses.clear();if(document.hidden)g.pause('hidden');}
 document.querySelector('#speed').onchange=e=>{speed=+e.target.value;};
 function openSystem(){if(view==='N04')return;systemFrom=view;g.pause('system');nav('N04');}
 document.querySelector('#systemDemo').onclick=openSystem;
 document.querySelector('#sleepDemo').onclick=()=>{sleeping=true;g.pause('sleep');signature='';render();};
 document.querySelector('#faultDemo').onclick=()=>{failNext=true;document.querySelector('#saveInfo').textContent='已设置：下一次保存会模拟失败；失败不会提交状态。';};
 function switchProfile(key){
  try{
   if(!key||localStorage.getItem(key+':head')===null)throw Error('这份旅程还没有保存好');
   const next=new FormalGame(c,persistent,key);if(next.loadFailed)throw Error(next.storageError);
   localStorage.setItem('chiikawa-formal-active-profile',key);activeKey=key;g=next;resetTransient();g.subscribe(render);chosenParty=[...g.s.party];view='B01';signature='';notice='';render();
  }catch(e){notice=e.message||'切换失败，当前旅程保留';signature='';render();}
 }
 window.CHIIKAWA_PROFILES={list:()=>Object.keys(localStorage).filter(k=>/^chiikawa-formal-03(?:-\d+)?\:head$/.test(k)).map(k=>{const key=k.slice(0,-5),game=new FormalGame(c,new FormalMemoryStore());const head=JSON.parse(localStorage.getItem(key+':head'));const slot=String(typeof head==='object'?head.slot:head);const state=game.decode(localStorage.getItem(key+':slot'+slot))||game.decode(localStorage.getItem(key+':slot'+(slot==='0'?'1':'0')));return {key,chapter:state?.completed.length||0,current:key===activeKey};}),switch:switchProfile};
 document.querySelector('#newJourney').onclick=()=>{if(confirm('另开一份新旅程？现有存档保留在原记录中。')){const key='chiikawa-formal-03-'+Date.now(),next=new FormalGame(c,persistent,key);const saved=next.tx('new-profile',()=>{});if(!saved.ok){result(saved);return;}try{localStorage.setItem('chiikawa-formal-active-profile',key);}catch{notice='新记录还没保存好，原记录保留着。';signature='';render();return;}activeKey=key;g=next;resetTransient();g.subscribe(render);chosenParty=[...g.s.party];view='B01';trail=[];notice='';signature='';render();}};
 document.querySelector('#exportSave').onclick=()=>{const blob=new Blob([g.exportSave()],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='chiikawa-prototype-save.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 document.querySelector('#importSave').onclick=()=>document.querySelector('#saveFile').click();
 document.querySelector('#saveFile').onchange=async e=>{const file=e.target.files[0];if(file&&confirm('用备份恢复当前原型记录？当前记录会保留为上一版快照。')){if(result(g.importSave(await file.text()))){resetTransient();view='J01';chosenParty=[...g.s.party];signature='';render();}}};
 document.addEventListener('visibilitychange',()=>{if(document.hidden){g.pause('hidden');cancelPointer();g.tx(null,()=>{});}else{previous=performance.now();g.resume('hidden');}});
 g.subscribe(render);setInterval(()=>{const now=performance.now(),dt=now-previous;previous=now;if(!window.PROTOTYPE?.manualClock){g.advanceWall(dt*speed);if(inGallery()&&!galleryMenu&&!g.pauses.has('blur')){gallery.tick(dt,document.visibilityState!=='hidden'&&Array.from(screen.querySelectorAll('[data-gallery-frame]')).every(i=>i.complete&&i.naturalWidth));render();}}},50);
 window.PROTOTYPE={get game(){return g;},show:id=>nav(id),dispatch,get page(){return view;},current:openCurrent,manualClock:false};render();
})();
