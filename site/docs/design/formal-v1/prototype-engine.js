/* Deterministic offline design simulator. No firmware or network dependency.
 * Only committed snapshots become visible. Battle frames are deliberately not saved.
 */
'use strict';
(function(root){
 const clone=x=>JSON.parse(JSON.stringify(x));
 const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(16);};
 class MemoryStore{constructor(){this.data={};}getItem(k){return this.data[k]??null;}setItem(k,v){this.data[k]=v;}removeItem(k){delete this.data[k];}}
 class FormalGame{
  constructor(content,storage=new MemoryStore(),key='chiikawa-formal-03'){
   this.c=content;this.storage=storage;this.key=key;this.recovered=false;this.storageError='';this.listeners=[];this.pauses=new Set();this.battle=null;
   this.s=this.load()||this.fresh();this.now=this.s.clockMs;this.lastCue=null;
   // The opening party is the established duo. Upgrade early alpha saves through
   // the same transactional writer; never reset progress, coins or chosen teams.
   if(!this.loadFailed&&!this.s.partners.partner)this.tx('migration:opening-duo',s=>this.join(s,'partner'));
   if(!this.loadFailed&&this.c.rules.battle_flow===1&&this.s.flags.battleFlowVersion!==1)this.migrateBattleFlow();
   if(!this.loadFailed&&this.c.rules.battle_flow===1&&this.c.rules.progression&&this.s.flags.balanceRevision!==2)this.tx('migration:progression:2',s=>this.applyProgression(s));
  }
  applyProgression(s){const scale=this.c.rules.progression.reward_scale,credit=s.completed.reduce((sum,id)=>sum+Math.round(this.node(id).reward.coins*(scale-1)/scale),0);const actual=Math.min(credit,this.c.rules.coins_cap-s.coins);s.coins+=actual;s.flags.balanceCatchupCoins=actual;s.flags.balanceRevision=2;}
  fresh(){return {schema:3,contentVersion:this.c.version,revision:0,clockMs:0,coins:0,completed:[],repeats:{},run:null,receipts:{},
   partners:{hero:{level:1,friendship:0},partner:{level:1,friendship:0}},seen:['hero','partner'],party:['hero','partner'],inventory:{},meals:{},recipes:[],quests:{},furniture:[],placements:{},costumes:[],wearing:{},equipment:{},training:null,
   settings:{auto:true,skill:'guard',priority:'front'},flags:{},counters:{},stories:[],patrol:null,cooking:null,gathering:null,staff:'partner',nextJob:1,bento:null,paidChallenges:{},
   ending:{won:false,position:0,seen:false},presets:{},challengeClears:[],challengeRun:null,selectedNode:'1-1',saveNotice:''};}
  validate(s){
   if(s.schema!==3||s.contentVersion!==this.c.version)throw Error('存档版本需要迁移，请保留备份');
   if(!Number.isInteger(s.coins)||s.coins<0||s.coins>this.c.rules.coins_cap)throw Error('金币状态无效');
   if(!Number.isFinite(s.clockMs)||s.clockMs<0)throw Error('时钟状态无效');
   for(const [id,p] of Object.entries(s.partners))if(!this.c.partners.some(x=>x.id===id)||!Number.isInteger(p.level)||p.level<1||p.level>20||!Number.isInteger(p.friendship)||p.friendship<0||p.friendship>9999)throw Error('伙伴状态无效');
   for(const group of [s.inventory,s.meals])for(const v of Object.values(group))if(!Number.isInteger(v)||v<0||v>9999)throw Error('库存状态无效');
   if(!s.party.length||new Set(s.party).size!==s.party.length||s.party.some(id=>!s.partners[id]))throw Error('编队无效');
   if(s.party.length>(s.partners.usagi?3:2))throw Error('上阵位尚未开放');
   if(s.completed.some(id=>!this.c.nodes.some(n=>n.id===id)))throw Error('节点记录无效');
   return true;
  }
  decode(text){if(!text)return null;try{const e=JSON.parse(text);if(hash(JSON.stringify(e.data))!==e.checksum)return null;this.validate(e.data);return e.data;}catch{return null;}}
  load(){
   try{const rawHead=this.storage.getItem(this.key+':head');if(rawHead===null)return null;
    const head=JSON.parse(rawHead),slot=typeof head==='object'?head.slot:String(head),revision=typeof head==='object'?head.revision:Infinity;
    const state=this.decode(this.storage.getItem(this.key+':slot'+slot));if(state&&state.revision<=revision)return state;
    const backup=this.decode(this.storage.getItem(this.key+':slot'+(slot==='0'?'1':'0')));if(backup&&backup.revision<revision){this.recovered=true;return backup;}
    this.loadFailed=true;this.storageError='存档无法读取，原记录已保留；请导出后再决定是否开新旅程。';return null;
   }catch{this.loadFailed=true;this.storageError='浏览器未允许保存，请开启本地存储后重试。';return null;}
  }
  subscribe(fn){this.listeners.push(fn);return()=>{this.listeners=this.listeners.filter(x=>x!==fn);};}
  emit(){this.listeners.forEach(fn=>fn(this));}
  tx(id,mutate){
   if(this.loadFailed)return {ok:false,error:this.storageError};
   if(id&&this.s.receipts[id])return {ok:true,repeated:true};
   const draft=clone(this.s);
   try{const result=mutate(draft)||{};if(result.error)return {ok:false,...result};
    draft.clockMs=this.now;draft.revision++;if(id)draft.receipts[id]={revision:draft.revision};this.validate(draft);
    const slot=String(draft.revision%2),json=JSON.stringify(draft),envelope=JSON.stringify({checksum:hash(json),data:draft});
    this.storage.setItem(this.key+':slot'+slot,envelope);
    if(this.storage.getItem(this.key+':slot'+slot)!==envelope)throw Error('保存校验失败');
    this.storage.setItem(this.key+':head',JSON.stringify({slot,revision:draft.revision}));this.s=draft;this.storageError='';this.emit();return {ok:true,...result};
   }catch(e){this.debugStorageError=e.message;this.storageError='还没有保存成功，已保留上次记录。';this.emit();return {ok:false,error:this.storageError};}
  }
  bump(s,key,n=1){s.counters[key]=(s.counters[key]||0)+n;}
  add(group,id,n){group[id]=Math.min(9999,(group[id]||0)+n);}
  node(id=this.s.run?.node||this.s.selectedNode){return this.c.nodes.find(n=>n.id===id);}
  step(){return this.s.run?.actions[this.s.run.index]||null;}
  canStart(id){const n=this.node(id);return !!n&&(this.c.rules.battle_flow===1?n.battle_prerequisites:n.prerequisites).every(x=>this.s.completed.includes(x))&&(this.c.rules.battle_flow===1||!n.any_two_of.length||n.any_two_of.filter(x=>this.s.completed.includes(x)).length>=2);}
  availableNodes(){return this.c.nodes.filter(n=>this.canStart(n.id));}
  currentChapter(){const id=this.s.run?.node||this.s.selectedNode;return +(id||'1-1').split('-')[0];}
  unlockedChapter(){return Math.min(8,1+this.s.completed.filter(id=>id.endsWith('-8')).length);}
  completeStep(s){const step=s.run.actions[s.run.index];s.receipts['step:'+step.id]={revision:s.revision+1};s.run.index++;s.run.storyLine=0;this.bump(s,'steps');
   if(step.kind==='weed')delete s.run.weeding;
   while(s.run.actions[s.run.index]?.kind==='branch-end'){const marker=s.run.actions[s.run.index],key='branch-history:'+marker.arg;const history=s.flags[key]||(s.flags[key]=[]);if(!history.includes(marker.choice)){history.push(marker.choice);this.bump(s,'branch:'+marker.arg);}s.run.index++;}
  }
  migrateBattleFlow(){return this.tx('migration:battle-flow:1',s=>this.applyBattleFlow(s));}
  applyBattleFlow(s){
   s.commissions=s.commissions||{};s.commissionCompleted=s.commissionCompleted||[];
   const old=s.run;
   if(old){const n=this.node(old.node),life=n.optional_steps;
    const st=old.actions[old.index];for(const [key,kind,item]of [['cooking','cook','recipe'],['gathering','gather','item']])if(s[key]&&st?.kind===kind&&st.arg===s[key][item])s[key].owner={node:old.node,stepId:st.id,track:'commission'};
    if(life.length){const retained=old.actions.filter(a=>!['story','battle','between'].includes(a.kind)),index=old.actions.slice(0,old.index).filter(a=>!['story','battle','between'].includes(a.kind)).length;s.commissions[n.id]={...clone(old),track:'commission',actions:clone(retained),index,challenge:'commission:'+n.id};}
    s.run={...old,track:'battle',actions:clone(n.main_steps),index:0};
    while(s.run.index<s.run.actions.length&&s.receipts['step:'+s.run.actions[s.run.index].id])s.run.index++;
   }
   s.flags.battleFlowVersion=1;
  }
  beginCommission(id){const n=this.node(id);if(!n?.optional_steps?.length||(!this.canStart(id)&&!this.s.completed.includes(id)))return {ok:false,error:'这份委托尚未开放'};
   if(this.s.commissionCompleted?.includes(id))return {ok:false,error:'这份委托的谢礼已收下'};
   const fromMain=this.s.run?.track!=='commission';
   const r=this.tx(null,s=>{if(s.run?.track==='commission')s.commissions[s.run.node]=clone(s.run);else s.mainRun=s.run;
    s.run=clone(s.commissions[id]||{node:id,track:'commission',index:0,actions:clone(n.optional_steps),storyLine:0,route:null,attempt:0,challenge:'commission:'+id,lights:[],branchChoices:{},teamHpRatio:1});
    const receipt='supplies:'+id;if(!s.receipts[receipt]){for(const [item,q] of Object.entries(n.supplies))this.add(s.inventory,item,q);s.receipts[receipt]={revision:s.revision+1};}
    for(const f of this.c.furniture)if(f.unlock===id&&n.optional_steps.some(a=>a.kind==='place'&&a.arg===f.id)&&!s.furniture.includes(f.id))s.furniture.push(f.id);
   });
   if(r.ok){if(fromMain&&this.battle)this.parkedBattle=this.battle;this.battle=null;this.weeding=null;}return r;
  }
  resumeMain(){if(this.s.run?.track==='replay')return this.returnFromReplay();if(this.s.run?.track!=='commission')return {ok:true};const r=this.tx(null,s=>{s.commissions[s.run.node]=clone(s.run);s.run=s.mainRun||null;delete s.mainRun;});if(r.ok){this.battle=this.parkedBattle||null;this.parkedBattle=null;this.weeding=null;}return r;}
  claimCommission(){const run=this.s.run;if(run?.track!=='commission'||run.index<run.actions.length)return {ok:false,error:'委托还有目标未完成'};
   if(this.s.coins>=this.c.rules.coins_cap)return {ok:false,error:'金币已满，使用后再收下谢礼'};
   const reward=this.node(run.node).commission_reward,r=this.tx('commission:'+run.node+':first',s=>{s.coins=Math.min(this.c.rules.coins_cap,s.coins+reward.coins);s.commissionCompleted.push(run.node);delete s.commissions[run.node];s.run=s.mainRun||null;delete s.mainRun;});
   if(r.ok){this.battle=this.parkedBattle||null;this.parkedBattle=null;this.weeding=null;}return r;
  }
  beginReplay(id){
   if(!this.s.completed.includes(id))return {ok:false,error:'只能回访已经通关的地点'};
   if(!this.s.run)return this.beginNode(id);
   if(this.s.run.track==='commission')return {ok:false,error:'先返回讨伐，再回访旧关'};
   if(this.s.returnRun)return {ok:false,error:'先完成本次回访，或返回当前讨伐'};
   const n=this.node(id),r=this.tx(null,s=>{
    s.returnRun=clone(s.run);s.returnBento=s.bento;s.bento=null;
    s.run=clone(s.replays?.[id]||{node:id,track:'replay',index:0,actions:clone(n.main_steps),storyLine:0,route:null,attempt:s.repeats[id]||0,challenge:id+':'+(s.repeats[id]||0),lights:[],branchChoices:{},teamHpRatio:1});
   });
   if(r.ok){this.battle=null;this.weeding=null;}return r;
  }
  returnFromReplay(){
   if(!this.s.returnRun)return {ok:true};
   const r=this.tx(null,s=>{(s.replays||(s.replays={}))[s.run.node]=clone(s.run);s.run=s.returnRun;s.bento=s.returnBento||null;delete s.returnRun;delete s.returnBento;});
   if(r.ok){this.battle=null;this.weeding=null;}return r;
  }
  beginNode(id){
   if(!this.canStart(id))return {ok:false,error:'前面的委托还没有完成'};
   if(this.s.run&&this.s.run.node!==id)return {ok:false,error:'先完成或暂存当前委托，再选择另一个节点'};
   if(this.s.run)return {ok:true,resumed:true};
   if(this.s.replays?.[id])return this.tx(null,s=>{s.selectedNode=id;s.run=clone(s.replays[id]);});
   const n=this.node(id),attempt=this.s.repeats[id]||0;
   return this.tx(null,s=>{s.selectedNode=id;s.run={node:id,track:'battle',index:0,actions:clone(this.c.rules.battle_flow===1?n.main_steps:n.steps),storyLine:0,route:null,attempt,challenge:`${id}:${attempt}`,lights:[],branchChoices:{},teamHpRatio:1};s.flags.supportUsed=false;
    const receipt='supplies:'+id;if(!s.receipts[receipt]){for(const [item,q] of Object.entries(n.supplies))this.add(s.inventory,item,q);s.receipts[receipt]={revision:s.revision+1};}
    for(const f of this.c.furniture)if(f.unlock===id&&n.steps.some(a=>a.kind==='place'&&a.arg===f.id)&&!s.furniture.includes(f.id))s.furniture.push(f.id);
   });
  }
  abandonNode(){if(!this.s.run)return {ok:true};this.battle=null;return this.tx(null,s=>{s.run=null;});}
  join(s,id){if(!s.partners[id]){const p=this.c.partners.find(p=>p.id===id);s.partners[id]={level:p.level_on_join,friendship:0};if(s.party.length<(id==='usagi'?3:2))s.party.push(id);}if(!s.seen.includes(id))s.seen.push(id);}
  dialogue(){const st=this.step();return st?.kind==='story'?this.c.stories.find(s=>s.id===st.arg):null;}
  storyNext(skip=false){const st=this.step();if(st?.kind!=='story')return {ok:false,error:'当前没有可继续的剧情'};const story=this.dialogue();
   return this.tx(null,s=>{if(!skip&&s.run.storyLine+1<(story?.lines.length||1)){s.run.storyLine++;return;}
    if(!s.stories.includes(st.arg))s.stories.push(st.arg);if(this.c.partners.some(p=>p.id===st.arg))this.join(s,st.arg);
    if(st.arg==='all-visitors')s.seen=this.c.partners.map(p=>p.id);this.completeStep(s);});
  }
  chooseRoute(choice){const st=this.step();if(st?.kind!=='route')return {ok:false,error:'当前没有路线选择'};
   return this.tx(null,s=>{s.run.route=choice;this.bump(s,'route:'+s.run.node+':'+choice);this.bump(s,'investigate');this.bump(s,'investigate:'+s.run.node);
    const paths={patrol:choice==='safe'?[['report','gathering']]:[['battle','hard-bug']],
     'night-supply':choice==='safe'?[['cook','hot-stew'],['deliver','hot-stew']]:[['battle','lantern-wisp']],
     cave:choice==='safe'?[['weed','hard']]:[['battle','ridge-beetle']],
     delivery:choice==='safe'?[['weed','single']]:[['battle','puddle-newt']],relay:choice==='safe'?[['weed','column']]:[['battle','stone-shell']]};
    const inserted=(paths[st.arg]||[]).map(([kind,arg],i)=>({kind,arg,id:st.id+':'+choice+':'+i}));this.completeStep(s);s.run.actions.splice(s.run.index,0,...inserted);
   });
  }
  branchOptions(){const st=this.step();if(st?.kind!=='branch')return [];const options=st.arg==='lanterns'?['left','middle','right']:['hot-soup','rice-dessert','amber-tea'];return options.filter(x=>!(this.s.run.branchChoices[st.arg]||[]).includes(x));}
  chooseBranch(choice){const st=this.step();if(!this.branchOptions().includes(choice))return {ok:false,error:'这项已完成或暂不可选'};
   return this.tx(null,s=>{const done=s.run.branchChoices[st.arg]||(s.run.branchChoices[st.arg]=[]);done.push(choice);
    const tasks=st.arg==='lanterns'?[['light',choice],['battle','lantern-wisp'],['deliver','wick']]:[['cook',choice],['deliver',choice]];
    const steps=tasks.map(([kind,arg],i)=>({kind,arg,id:st.id+':'+choice+':'+i}));steps.push({kind:'branch-end',arg:st.arg,choice,id:st.id+':'+choice+':done'});
    if(done.length<2)steps.push(clone(st));s.run.actions.splice(s.run.index,1,...steps);});
  }
  advanceSimple(kind,arg){const st=this.step();if(!st||st.kind!==kind)return {ok:false,error:'请按手账完成当前操作'};
   return this.tx(null,s=>{
    if(kind==='gather'){this.add(s.inventory,st.arg,['rice','root'].includes(st.arg)?2:1);this.bump(s,'gather:'+st.arg);}
    else if(kind==='light'){if((s.inventory.oil||0)>0)s.inventory.oil--;else if((s.inventory.wick||0)>0)s.inventory.wick--;s.flags.lamp=true;s.run.lights.push(st.arg);this.bump(s,'light');}
    else if(kind==='investigate'){this.bump(s,'investigate');this.bump(s,'investigate:'+st.arg);this.bump(s,'investigate:'+s.run.node);this.add(s.inventory,st.arg==='source'?'flower':'parts',1);}
    else if(kind==='staff'){if(s.cooking)return {error:'当前订单出餐后，再换店员吧'};s.staff=arg||st.arg;}
    else if(kind==='report'){this.add(s.inventory,'leaf',2);this.bump(s,'report');}
    else if(kind==='between'){const heal=s.flags.support==='heal'&&!s.flags.supportUsed?.5:0;s.run.teamHpRatio=Math.min(1,(s.run.teamHpRatio||1)+.15+(s.equipment.charm==='recovery'?.25:0)+heal);if(s.flags.support&&!s.flags.supportUsed){s.flags.supportUsed=true;s.run.nextSupport=s.flags.support;}this.bump(s,'between');}
    else if(kind==='support'){s.flags.support=arg||'heal';s.flags.pendingSupport=s.flags.support;}
    else if(kind==='preset'){s.presets[st.arg]={party:clone(s.party),settings:clone(s.settings),bento:s.bento};}
    else if(kind==='rehearsal'){s.flags.rehearsal=arg==='skip'?'skipped':'read';}
    else return {error:'请在当前任务页面完成操作'};
    this.completeStep(s);
   });
  }
  upgrade(id){const p=this.s.partners[id];if(!p)return {ok:false,error:'这位伙伴还没入队'};if(p.level>=20)return {ok:false,error:'已经满级啦'};
   const cost=this.c.rules.upgrade_costs[p.level-1];return this.tx(null,s=>{if(s.coins<cost)return {error:`还差${cost-s.coins}金币，可去已通关节点巡逻或重战`};s.coins-=cost;s.partners[id].level++;this.bump(s,'upgrade');if(this.step()?.kind==='upgrade'&&this.step().arg===id)this.completeStep(s);});
  }
  setParty(ids){return this.tx(null,s=>{if(!ids.length||ids.length>(s.partners.usagi?3:2)||ids.some(id=>!s.partners[id]))return {error:'请选择已入队伙伴，并保留至少一人'};s.party=[...new Set(ids)];if(this.step()?.kind==='formation'&&s.party.length>=+this.step().arg)this.completeStep(s);});}
  skillAvailability(kind){if(!['guard','break','cheer'].includes(kind))return '这项策略尚未开放';if(kind==='break'&&!this.s.partners.usagi)return '乌萨奇加入后开放';if(kind==='cheer'&&!this.s.partners.partner)return '小八加入后开放';return '';}
  settings(change){return this.tx(null,s=>{if(change.skill&&this.skillAvailability(change.skill))return {error:this.skillAvailability(change.skill)};Object.assign(s.settings,change);});}
  train(branch){if(!['guard','break'].includes(branch))return {ok:false,error:'这项特训尚未开放'};return this.tx(null,s=>{if(!s.flags.trained){if(!(s.inventory.book>0))return {error:'教材由2-2讨伐首通取得'};s.inventory.book--;s.flags.trained=true;}s.training=branch;if(this.step()?.kind==='training')this.completeStep(s);});}
  equipmentAvailability(id){const e=this.c.equipment.find(e=>e.id===id);if(!e)return '这件装备尚未开放';const unlock=e.kind==='weapon'?'5-1':e.unlock;if(!this.s.completed.includes(unlock))return unlock+'讨伐完成后取得';if(e.kind==='weapon'&&!this.s.flags.forged&&(this.s.inventory.parts||0)<2)return '需要2份修理零件';return '';}
  forge(branch){const e=this.c.equipment.find(e=>e.id===branch&&e.kind==='weapon'),error=this.equipmentAvailability(branch);if(!e||error)return {ok:false,error:error||'请选择一种武器改造',item:error?.includes('零件')?'parts':undefined};return this.tx(null,s=>{if(!s.flags.forged){s.inventory.parts-=2;s.flags.forged=true;}s.equipment.weapon=branch;if(this.step()?.kind==='forge')this.completeStep(s);});}
  equip(id){const e=this.c.equipment.find(e=>e.id===id),error=this.equipmentAvailability(id);if(error)return {ok:false,error,item:error.includes('零件')?'parts':undefined};if(e.kind==='weapon')return this.forge(id);return this.tx(null,s=>{s.equipment[e.kind]=id;if(id==='lantern')s.flags.lamp=true;});}
  place(id){const f=this.c.furniture.find(f=>f.id===id);return this.tx(null,s=>{if(!f||!s.furniture.includes(id))return {error:'还没有获得这件家具'};s.placements[f.slot]=id;this.bump(s,'place:'+id);if(this.step()?.kind==='place'&&this.step().arg===id)this.completeStep(s);});}
  removeFurniture(id){const f=this.c.furniture.find(f=>f.id===id);if(!f||this.s.placements[f.slot]!==id)return {ok:true,repeated:true};return this.tx(null,s=>{delete s.placements[f.slot];});}
  partnerGift(id){const p=this.s.partners[id];if(!p)return null;const tiers=this.c.rules.partner_gifts||[];const tier=tiers.find(t=>!this.s.receipts['partner-gift:'+id+':'+t.friendship]);return tier?{...tier,ready:p.friendship>=tier.friendship&&(!tier.after||this.s.completed.includes(tier.after))}:null;}
  claimPartnerGift(id){const gift=this.partnerGift(id);if(!gift)return {ok:false,error:'这位伙伴的回礼已经收齐'};if(!gift.ready)return {ok:false,error:'亲密度或章节进度尚未达到要求'};return this.tx('partner-gift:'+id+':'+gift.friendship,s=>{const coins=Math.min(gift.coins,this.c.rules.coins_cap-s.coins);s.coins+=coins;const items={};for(const [item,q] of Object.entries(gift.items)){const actual=Math.min(q,9999-(s.inventory[item]||0));if(actual){this.add(s.inventory,item,actual);items[item]=actual;}}if(!coins&&!Object.keys(items).length)return {error:'金币和回礼物品都已满，整理后再来领取'};return {coins,items};});}
  interact(id,feed=false){if(!this.s.partners[id])return {ok:false,error:'伙伴还没入队'};
   return this.tx('pet:'+id+':'+Math.floor(this.now/500),s=>{if(feed){if(!(s.inventory.rice>0))return {error:'米不够，可以去采集'};s.inventory.rice--;}s.partners[id].friendship=Math.min(9999,s.partners[id].friendship+(feed?3:1));if(s.partners[id].friendship>=3&&!s.stories.includes(id+':wish'))s.stories.push(id+':wish');this.bump(s,'interact');});}
  setCostume(id){const c=this.c.costumes.find(c=>c.id===id);return this.tx(null,s=>{if(!c||(!s.completed.includes(c.unlock)&&!(c.unlock==='post'&&s.ending.won)))return {error:'还没有解锁这套服饰'};s.wearing[c.partner]=id;});}
  clearCostume(id){if(!this.s.wearing[id])return {ok:true,repeated:true};return this.tx(null,s=>{delete s.wearing[id];});}
  recipe(id){return this.c.recipes.find(r=>r.id===id);}
  canRecipe(id){const r=this.recipe(id);return r&&((r.chapter<=this.unlockedChapter()&&r.chapter<9)||(r.chapter===9&&this.s.ending.won));}
  startCooking(id){const r=this.recipe(id);if(!this.canRecipe(id))return {ok:false,error:'配方还没解锁'};
   return this.tx(null,s=>{if(s.cooking)return {error:'先等当前订单出餐吧'};for(const [item,q] of Object.entries(r.ingredients))if((s.inventory[item]||0)<q)return {error:`${this.c.items.find(i=>i.id===item).name}还差${q-(s.inventory[item]||0)}份`,item};
    for(const [item,q] of Object.entries(r.ingredients))s.inventory[item]-=q;
    s.cooking={id:'cook-'+s.nextJob++,recipe:id,start:this.now,duration:r.seconds*1000*(s.staff==='usagi'?.9:s.staff==='partner'?1:1.05),boosted:false,owner:this.jobOwner('cook',id)};});
  }
  boostCooking(){const job=this.s.cooking;if(!job)return {ok:false,error:'还没有开始制作'};const ratio=(this.now-job.start)/job.duration;
   if(job.boosted)return {ok:true,repeated:true};
   if(ratio<.3||ratio>.68)return {ok:false,error:'指针还没到绿色，错过也会自动做好'};
   return this.tx('boost:'+job.id,s=>{s.cooking.duration*=s.staff==='usagi'?.55:this.recipe(job.recipe).boost_factor;s.cooking.boosted=true;this.bump(s,'cook-boost');});
  }
  finishCooking(){const job=this.s.cooking;if(!job||this.now-job.start<job.duration)return {ok:false,error:'还在制作中'};
   return this.tx('cook-result:'+job.id,s=>{this.add(s.meals,job.recipe,1);s.cooking=null;if(!s.recipes.includes(job.recipe))s.recipes.push(job.recipe);(s.flags.deliveryOrders||(s.flags.deliveryOrders={}))[job.recipe]=job.id;this.bump(s,'cook:'+job.recipe);this.completeJobStep(s,job,'cook',job.recipe);});
  }
  jobOwner(kind,arg){const st=this.step();return st?.kind===kind&&st.arg===arg?{node:this.s.run.node,stepId:st.id,track:this.s.run.track}:null;}
  completeJobStep(s,job,kind,arg){const active=s.run,owner=job.owner,run=owner?(active?.node===owner.node&&active.actions[active.index]?.id===owner.stepId?active:s.commissions?.[owner.node]):active,st=run?.actions[run.index];if(st?.kind===kind&&st.arg===arg&&(!owner||st.id===owner.stepId)){s.run=run;this.completeStep(s);s.run=active;}}
  startGather(id){const item=this.c.items.find(i=>i.id===id);if(!item||id==='book')return {ok:false,error:'教材由2-2讨伐首通取得'};if(item.chapter>this.unlockedChapter()&&!(item.chapter===9&&this.s.ending.won))return {ok:false,error:'先走到对应地区，再来采集这份材料'};return this.tx(null,s=>{if(s.gathering)return {error:'正在采集，请稍等'};s.gathering={id:'gather-'+s.nextJob++,item:id,start:this.now,duration:2500,owner:this.jobOwner('gather',id)};});}
  finishGather(){const job=this.s.gathering;if(!job||this.now-job.start<job.duration)return {ok:false};return this.tx('gather-result:'+job.id,s=>{this.add(s.inventory,job.item,['rice','root'].includes(job.item)?2:1);this.bump(s,'gather:'+job.item);this.bump(s,'free-gather');s.gathering=null;this.completeJobStep(s,job,'gather',job.item);});}
  deliver(id){const st=this.step(),main=st?.kind==='deliver'&&st.arg===id,jobId=this.s.flags.deliveryOrders?.[id]||id;
   if(!main&&this.s.flags.lastDeliveries?.[id]?.jobId===jobId)return {ok:true,repeated:true};
   return this.tx('delivery:'+(main?this.s.run.challenge+':'+st.id:jobId),s=>{const recipes=id==='festival-set'?['festival-dumplings','relay-bento']:[id];
    if(id==='wick'){if(!(s.inventory.wick>0))return {error:'灯芯还没备好'};s.inventory.wick--;}
    else{for(const r of recipes)if(!(s.meals[r]>0))return {error:'先把料理做好再交付'};for(const r of recipes)s.meals[r]--;}
    (s.flags.lastDeliveries||(s.flags.lastDeliveries={}))[id]={jobId,stepId:main?st.id:null};this.bump(s,'deliver');this.bump(s,'deliver:'+id);if(main)this.completeStep(s);else s.coins=Math.min(999999,s.coins+(this.recipe(id)?.repeat_reward||10));});
  }
  setBento(id){return this.tx(null,s=>{if(id&&!this.canRecipe(id))return {error:'这份便当还没解锁'};s.bento=id;if(this.step()?.kind==='bento'&&this.step().arg===id)this.completeStep(s);});}
  startWeeding(mode,reset=false){const st=this.step();if(st?.kind!=='weed')return {ok:false,error:'先从手账选择除草目标'};
   if(!reset&&this.s.run.weeding?.id===st.id){this.weeding=clone(this.s.run.weeding);this.emit();return {ok:true,resumed:true};}
   const range=['single','column','area'].includes(st.arg)?st.arg:this.c.partners.find(p=>p.id===this.s.party[0]).weed;
   const w={id:st.id,mode:mode||st.arg,range,cells:Array.from({length:15},(_,i)=>i===3?0:i===12||(st.arg==='hard'&&[8,13].includes(i))?2:1),cleared:[],selection:[],actions:st.arg==='hard'?8:10,exit:3,hidden:11};w.hardCells=w.cells.map((v,i)=>v===2?i:-1).filter(i=>i>=0);const r=this.tx(null,s=>{s.run.weeding=clone(w);});if(r.ok){this.weeding=w;this.emit();}return r;
  }
  startFreeWeeding(advanced=false){if(advanced&&!this.s.ending.won)return {ok:false,error:'通关后再挑战最高级检定'};if(this.unlockedChapter()<2)return {ok:false,error:'先读到检定公告，再来练习'};const range=this.c.partners.find(p=>p.id===this.s.party[0]).weed;
   this.weeding={id:'free-weed:'+this.now,mode:advanced?'advanced':'practice',range,cells:Array.from({length:15},(_,i)=>i===3?0:advanced&&[2,6,7,8,11,12,13].includes(i)?2:1),hardCells:advanced?[2,6,7,8,11,12,13]:[],cleared:[],selection:[],actions:advanced?8:10,exit:3,hidden:11};this.emit();return {ok:true};}
  selectGrass(index,range){const w=this.weeding;if(!w||index<0||index>14)return {ok:false};const kind=range||w.range;if(kind!==w.range)return {ok:false,error:'本次清理范围已选定'};
   w.selection=kind==='column'?Array.from({length:3},(_,r)=>r*5+index%5):kind==='area'?[index,index+1,index+5,index+6].filter(i=>i<15&&i%5>=index%5&&i%5<=index%5+1):[index];this.emit();return {ok:true};}
  clearGrass(){const w=this.weeding;if(!w||!w.selection.length)return {ok:false,error:'先选择清理范围'};if(!w.actions)return {ok:false,error:'行动用完了，可以免费重试'};
   if(!w.selection.some(i=>w.cells[i]>0))return {ok:false,error:'这格已清理，无需重复操作'};
   const next=clone(w);next.actions--;for(const i of next.selection)if(next.cells[i]>0){next.cells[i]--;if(next.cells[i]===0&&!next.cleared.includes(i))next.cleared.push(i);}next.selection=[];
   const r=this.step()?.id===w.id?this.tx(null,s=>{s.run.weeding=clone(next);}):{ok:true};if(r.ok){this.weeding=next;this.emit();}return r;}
  weedingRoute(){const w=this.weeding;if(!w)return {cells:[],ready:false};
   const seen=new Set(),queue=[10,11,12,13,14].filter(i=>w.cells[i]===0);while(queue.length){const i=queue.shift();if(seen.has(i))continue;seen.add(i);for(const j of [i-5,i+5,i%5?i-1:-1,i%5<4?i+1:-1])if(j>=0&&j<15&&w.cells[j]===0&&!seen.has(j))queue.push(j);}
   return {cells:[...seen],ready:seen.has(w.exit)};
  }
  finishWeeding(){const w=this.weeding;if(!w)return {ok:false,error:'还没有开始除草'};
   // The exit is top row column 4. A continuous cleared route starts at row 3.
   if(!this.weedingRoute().ready)return {ok:false,error:w.actions?'先清出连到出口的路':'行动已用完，请重新除草'};
   const result=this.tx(null,s=>{const node=this.step()?.id===w.id?s.run.node:'free';this.add(s.inventory,'leaf',2);this.bump(s,'weed');if(w.cleared.includes(w.hidden)){this.bump(s,'hidden-grass');this.bump(s,'hidden-grass:'+node);}this.bump(s,'weed:'+w.mode);this.bump(s,'weed:'+w.mode+':'+node);if(w.mode==='advanced'&&!s.receipts['exam:advanced:first']){s.receipts['exam:advanced:first']={revision:s.revision+1};s.coins=Math.min(999999,s.coins+80);}if(this.step()?.id===w.id)this.completeStep(s);});if(result.ok)this.weeding=null;return result;
  }
  startPatrol(node){if(!this.s.completed.includes(node))return {ok:false,error:'先通关这里，再安排巡逻'};return this.tx(null,s=>{if(s.patrol)return {error:'已有巡逻，先领取或结束'};s.patrol={node,start:this.now,claimedPeriods:0};});}
  patrolReward(){const p=this.s.patrol;if(!p)return 0;const periods=Math.min(48,Math.floor((this.now-p.start)/600000));return Math.max(0,periods-p.claimedPeriods)*(+p.node.split('-')[0]*10+10);}
  claimPatrol(){const p=this.s.patrol,amount=this.patrolReward();if(!amount)return {ok:false,error:'暂无可领取的收益'};const periods=Math.min(48,Math.floor((this.now-p.start)/600000));return this.tx(`patrol:${p.node}:${p.start}:${periods}`,s=>{s.coins=Math.min(999999,s.coins+amount);s.patrol.claimedPeriods=periods;});}
  stopPatrol(){if(this.patrolReward())return {ok:false,error:'先领取已完成的巡逻收益'};return this.tx(null,s=>{s.patrol=null;});}
  pendingReward(){const run=this.s.run;if(!run)return {coins:0,items:{}};const n=this.node(run.node),reward=run.track==='commission'?n.commission_reward:this.s.completed.includes(n.id)?{coins:n.repeat_reward,items:{}}:n.reward;return {coins:Math.min(reward.coins,this.c.rules.coins_cap-this.s.coins),items:Object.fromEntries(Object.entries(reward.items||{}).map(([id,q])=>[id,Math.min(q,9999-(this.s.inventory[id]||0))]).filter(([id,q])=>q>0))};}
  claimNode(){const run=this.s.run;if(!run||run.index<run.actions.length)return {ok:false,error:'还有操作没完成，看看手账吧'};const n=this.node(run.node),first=!this.s.completed.includes(n.id),receipt=first?n.first_receipt:`node:${n.id}:repeat:${run.attempt}`;
   if(run.track==='commission')return {ok:false,error:'请到委托页面领取奖励'};
   return this.tx(receipt,s=>{s.coins=Math.min(999999,s.coins+(first?n.reward.coins:n.repeat_reward));if(first){s.completed.push(n.id);for(const [id,q] of Object.entries(n.reward.items))this.add(s.inventory,id,q);for(const f of this.c.furniture)if(f.unlock===n.id&&!s.furniture.includes(f.id))s.furniture.push(f.id);}
    s.repeats[n.id]=(s.repeats[n.id]||0)+1;if(!s.stories.includes('node:'+n.id))s.stories.push('node:'+n.id);if(n.id==='5-4')s.equipment.charm='recovery';if(n.id==='8-8')s.ending.won=true;
    for(const outfit of this.c.costumes)if((s.completed.includes(outfit.unlock)||(outfit.unlock==='post'&&s.ending.won))&&!s.costumes.includes(outfit.id))s.costumes.push(outfit.id);
    if(s.replays)delete s.replays[n.id];s.run=s.returnRun||null;s.bento=s.returnRun?s.returnBento||null:null;delete s.returnRun;delete s.returnBento;this.bump(s,'claims');
   });
  }
  acceptQuest(id){const q=this.c.quests.find(q=>q.id===id);if(!q||!this.s.completed.includes(q.unlock))return {ok:false,error:'先完成这段主线，再来接委托吧'};return this.tx('quest:accept:'+id,s=>{const baseline=Object.fromEntries(q.conditions.filter(r=>r.type==='counter'&&r.after_accept).map(r=>[r.key,s.counters[r.key]||0]));(s.quests||(s.quests={}))[id]={accepted:true,baseline};});}
  questReady(id){const q=this.c.quests.find(q=>q.id===id),entry=this.s.quests?.[id];if(!q||!entry?.accepted||this.s.receipts[q.receipt])return false;
   return q.conditions.every(rule=>{if(rule.type==='counter')return (this.s.counters[rule.key]||0)-(rule.after_accept?(entry.baseline[rule.key]||0):0)>=rule.goal;
    if(rule.type==='placement')return Object.values(this.s.placements).includes(rule.id)||(this.s.counters['place:'+rule.id]||0)>0;
    if(rule.type==='all_nodes')return rule.ids.every(id=>this.s.completed.includes(id));
    if(rule.type==='unique_history')return (this.s.flags[rule.key]||[]).length>=rule.goal;return false;});
  }
  claimQuest(id){const q=this.c.quests.find(q=>q.id===id);if(this.s.receipts[q?.receipt])return {ok:true,repeated:true};if(!this.questReady(id))return {ok:false,error:'这条委托还没完成'};return this.tx(q.receipt,s=>{s.coins=Math.min(999999,s.coins+q.coins);});}
  pause(reason){this.pauses.add(reason);this.emit();}
  resume(reason){this.pauses.delete(reason);this.emit();}
  reportViewed(){return this.tx(null,s=>{this.bump(s,'view-report');});}
  skillKind(){return this.s.settings.skill||'guard';}
  battleHint(enemy){return ({dark:'暗处请带手提灯',shield:'突破更易破盾',wet:'狮萨擅长雨地续航',charge:'蓄力时使用保护',final:'留意蓄力与第二阶段',adds:'便当可协助清理小怪'})[enemy?.mechanic]||'先培养上阵伙伴';}
  partnerTrait(id){return ({hero:'全队受伤减少8%',partner:'每5秒恢复少量生命',usagi:'普通攻击破盾提高40%',momonga:'延缓敌人出手',kurimanju:'每5秒持续恢复',rakko:'队伍技冷却缩短15%',shisa:'减少湿区伤害并恢复'})[id]||'';}
  partnerStats(id,level=this.s.partners[id]?.level||1){return {power:6+level*3,life:level*14};}
  enemyDamage(amount){const b=this.battle,floor=b.challenge?.rule==='interrupt_goal'&&b.interrupts<b.challenge.value?1:0,actual=Math.min(amount,Math.max(0,b.enemyHp-floor));b.enemyHp-=actual;b.stats.partyDamage+=actual;return actual;}
  heal(amount){const b=this.battle,actual=Math.min(amount,b.maxHp-b.hp);b.hp+=actual;b.stats.healed=(b.stats.healed||0)+actual;return actual;}
  battleReport(){const b=this.battle;return b?{schema:2,enemy:b.enemy.name,node:this.s.run?.node||null,challenge:b.challenge?.id||null,elapsed:b.elapsed,outcome:b.outcome||'ongoing',stats:clone(b.stats),casts:b.casts,guards:b.guards,interrupts:b.interrupts}:null;}
  startBattle(challenge=null){
   if(this.battle&&!this.battle.outcome){if(this.battle.challengeKey!==(challenge||this.s.run?.challenge))return {ok:false,error:'先完成当前讨伐，再开始另一场'};return {ok:true,resumed:true};}
   const st=this.step();if(!challenge&&st?.kind!=='battle')return {ok:false,error:'当前没有待开始的战斗'};
   const challengeDef=challenge?this.c.challenges.find(x=>x.id===challenge):null;if(challenge&&(!this.s.ending.won||!challengeDef))return {ok:false,error:'通关后再来挑战吧'};
   if(challengeDef?.rule==='party_limit'&&this.s.party.length>challengeDef.value)return {ok:false,error:'这项挑战最多上阵两位伙伴'};
   let enemy=clone(this.c.enemies.find(e=>e.id===(challengeDef?.enemy||st.arg)));const challengeKey=challenge||this.s.run.challenge;
   if(this.c.rules.battle_flow===1&&this.c.rules.progression&&challenge){enemy.hp*=2;enemy.attack*=2;enemy.shield_hp*=2;}
   if(this.c.rules.battle_flow===1&&this.c.rules.progression&&!challenge){const rule=this.c.rules.progression,ch=this.node().chapter;enemy.hp=Math.round(enemy.hp*(rule.hp_base+ch*rule.hp_per_chapter));enemy.attack=Math.round(enemy.attack*(rule.attack_base+ch*rule.attack_per_chapter));enemy.shield_hp=Math.round(enemy.shield_hp*(1+ch*.15));}
   const paid=this.tx(null,s=>{if(s.bento&&s.paidChallenges[challengeKey]!==s.bento){if(!(s.meals[s.bento]>0))return {error:'便当还没有做好，也可以先取消便当出发'};s.meals[s.bento]--;s.paidChallenges[challengeKey]=s.bento;if(s.run)s.run.bentoHealed=false;}if(s.run&&s.flags.pendingSupport){s.run.nextSupport=s.flags.pendingSupport;delete s.flags.pendingSupport;}s.flags.lastCheckpoint='before-battle';const seen=s.flags.seenEnemies||(s.flags.seenEnemies=[]);if(!seen.includes(enemy.id))seen.push(enemy.id);});if(!paid.ok)return paid;
   const levelSum=this.s.party.reduce((a,id)=>a+this.s.partners[id].level,0),maxHp=85+levelSum*14;
   const bento=this.s.bento&&this.s.paidChallenges[challengeKey]===this.s.bento?this.s.bento:null,mealEffect=this.recipe(bento)?.effect,support=this.s.run?.nextSupport;
   this.battle={enemy:clone(enemy),elapsed:0,hp:maxHp*(this.s.run?.teamHpRatio??1),maxHp,enemyHp:enemy.hp,shield:enemy.shield_hp,nextHit:1050,nextEnemy:4800,guardUntil:0,cooldown:this.s.run?.skillCooldown||0,casts:0,guards:0,interrupts:0,stage:1,wave:1,cycleIndex:0,adds:enemy.mechanic==='adds'?[35,35]:[],counterAt:0,lastAttackAt:-1000,cue:null,cueUntil:0,outcome:null,challenge:challengeDef,challengeKey,stepId:st?.id,stats:{partyDamage:0,shieldDamage:0,addDamage:0,directDamage:0,wetDamage:0,guardAbsorbed:0,mealAbsorbed:0,healed:0},bento,mealEffect,mealShield:mealEffect==='guard'?maxHp*.2:0,healUsed:this.s.run?.bentoHealed||false,interruptCycle:-1,support};
   if(support==='light')this.battle.lightSupport=true;if(support==='heal')this.heal(this.battle.maxHp*.5);if(support==='break'){const actual=Math.min(this.battle.shield,this.partyPower()*2);this.battle.shield-=actual;this.battle.stats.shieldDamage+=actual;}
   this.emit();return {ok:true};
  }
  castSkill(){const b=this.battle;if(!b||b.outcome||this.pauses.size)return {ok:false,error:'现在不能释放队伍技'};if(b.cooldown>0)return {ok:false,error:'技能还在冷却'};
   if(b.challenge?.rule==='guard_limit'&&this.skillKind()==='guard'&&b.guardCasts>=b.challenge.value)return {ok:false,error:'本次挑战的保护次数用完了'};
   b.cooldown=Math.round(this.c.rules.skill_cooldown_ms*(this.s.party.includes('rakko')?.85:1));b.casts++;
   if(this.skillKind()==='guard'){b.guardCasts=(b.guardCasts||0)+1;b.guardUntil=b.elapsed+this.c.rules.guard_ms+(this.s.training==='guard'?900:0);this.cue('guard');}
   else if(this.skillKind()==='break'){const amount=this.partyPower()*2*(this.s.equipment.weapon==='weight'?1.25:1);if(b.shield){const actual=Math.min(b.shield,amount*3);b.shield-=actual;b.stats.shieldDamage+=actual;if(!b.shield){b.interrupts++;b.interruptCycle=b.cycleIndex;}}else{this.enemyDamage(amount);if(['charge','final'].includes(b.enemy.mechanic)&&b.nextEnemy>b.elapsed&&b.nextEnemy-b.elapsed<=1800&&b.interruptCycle!==b.cycleIndex){b.interrupts++;b.interruptCycle=b.cycleIndex;}}this.cue('counter');}
   else{this.heal(Math.round(b.maxHp*.3));this.cue('heal');}this.emit();return {ok:true};
  }
  partyPower(){return this.s.party.reduce((sum,id)=>sum+this.partnerStats(id).power,0)+(this.s.training==='break'?8:0);}
  cue(name){if(this.battle){this.battle.cue=name;this.battle.cueUntil=this.battle.elapsed+260;}}
  battleHit(mult=1,counter=false){const b=this.battle;if(!b||b.outcome)return;let damage=Math.round(this.partyPower()*mult);const cycle=b.elapsed%4800;
   if(b.enemy.mechanic==='dark'&&((!this.s.flags.lamp&&!b.lightSupport)||b.challenge?.rule==='no_lamp')&&cycle<3000)damage=Math.max(1,Math.round(damage*.3));
   if(b.mealEffect==='cheer')damage=Math.round(damage*1.15);
   if((b.enemy.mechanic==='final'||b.enemy.mechanic==='charge')&&cycle>3900)damage=Math.round(damage*1.4);
   const channel=b.adds.length?'adds':b.shield>0?'shield':'hp';let shownDamage=damage;
   if(b.adds.length){if(b.mealEffect==='sweep'&&b.lastAttackAt<0){shownDamage=b.adds.reduce((sum,h)=>sum+Math.min(h,damage*1.5),0);b.adds=b.adds.map(h=>h-damage*1.5).filter(h=>h>0);}else{shownDamage=Math.min(b.adds[0],damage);b.adds[0]-=damage;if(b.adds[0]<=0)b.adds.shift();}b.stats.addDamage+=shownDamage;}
   else if(b.shield>0){const shieldDamage=Math.min(b.shield,damage*(this.s.training==='break'?4:this.s.party.includes('usagi')?1.4:1));shownDamage=shieldDamage;b.shield=Math.max(0,b.shield-shieldDamage);b.stats.shieldDamage+=shieldDamage;if(!b.shield&&['shield','final'].includes(b.enemy.mechanic)){b.interruptCycle=b.cycleIndex;b.interrupts++;}}
   else{shownDamage=this.enemyDamage(damage);}
   b.lastDamage={value:shownDamage,channel};
   b.lastAttackAt=b.elapsed;this.cue(counter?'counter':'hit');
   if(b.enemyHp<=b.enemy.hp*.5&&b.enemy.mechanic==='final'&&b.stage===1){b.stage=2;b.nextEnemy=b.elapsed+3800;this.cue('phase');}
   if(b.enemyHp<=0){if(b.challenge?.rule==='interrupt_goal'&&b.interrupts<b.challenge.value)b.enemyHp=1;else if(b.challenge?.rule==='waves'&&b.wave<b.challenge.value){b.wave++;b.enemyHp=b.enemy.hp;b.nextEnemy=b.elapsed+4800;}else this.finishBattle(true);}
  }
  finishBattle(won){const b=this.battle;if(!b||b.outcome)return;b.outcome=won?'win':'lose';
   if(won){const result=this.tx(b.challenge?null:'battle:'+b.challengeKey+':'+(b.stepId||'challenge'),s=>{this.bump(s,'guards',b.guards);this.bump(s,'interrupts',b.interrupts);if(s.run){this.bump(s,'guards:'+s.run.node,b.guards);this.bump(s,'interrupts:'+s.run.node,b.interrupts);}s.flags.lastReport=clone(b.stats);s.flags.lastBattleMs=b.elapsed;s.flags.lastBattleReport=this.battleReport();
     if(b.challenge){if(!s.challengeClears.includes(b.challenge.id)){s.challengeClears.push(b.challenge.id);s.coins=Math.min(999999,s.coins+b.challenge.coins);}}
     else if(this.step()?.id===b.stepId){s.run.teamHpRatio=Math.max(.01,b.hp/b.maxHp);s.run.skillCooldown=b.cooldown;s.run.bentoHealed=b.healUsed;s.run.nextSupport=null;this.completeStep(s);if(this.c.rules.battle_flow===1&&this.c.rules.progression&&s.run.actions.slice(s.run.index).some(a=>a.kind==='battle'))s.run.teamHpRatio=Math.min(1,s.run.teamHpRatio+.10+(s.equipment.charm==='recovery'?.25:0));}});if(!result.ok)b.outcome='save-failed';}
   else this.tx(null,s=>{if(s.run&&this.c.rules.progression)s.run.teamHpRatio=1;s.flags.lastReport=clone(b.stats);s.flags.lastBattleMs=b.elapsed;s.flags.lastBattleReport=this.battleReport();});
  }
  tickBattle(dt){const b=this.battle;if(!b||b.outcome||this.pauses.size)return;b.elapsed+=dt;b.cooldown=Math.max(0,b.cooldown-dt);
   if(b.cue&&b.elapsed>b.cueUntil)b.cue=null;
   const charged=['charge','shield','dark','wet','final','adds'].includes(b.enemy.mechanic),window=charged&&b.nextEnemy-b.elapsed<=1800&&b.nextEnemy>b.elapsed;
   if(this.s.settings.auto&&b.cooldown===0){if((this.skillKind()==='guard'&&window)||(this.skillKind()==='break'&&(b.shield>0||window))||(this.skillKind()==='cheer'&&b.hp<b.maxHp*.6))this.castSkill();}
   if(b.elapsed>=b.nextHit){b.nextHit+=1050;this.battleHit();if(b.outcome)return;}
   if(b.counterAt&&b.elapsed>=b.counterAt){b.counterAt=0;this.battleHit(1.6,true);if(b.outcome)return;}
   if(b.enemy.mechanic==='wet'&&Math.floor((b.elapsed-dt)/1000)<Math.floor(b.elapsed/1000)&&b.elapsed%7000>1700){const wet=(b.stage===2?3:2)*(b.challenge?.rule==='wet_multiplier'?b.challenge.value:1)*(this.s.party.includes('shisa')?.6:1);const actual=Math.min(b.hp,wet);b.hp-=actual;b.stats.wetDamage+=actual;}
   if(b.mealEffect==='heal'&&b.hp<b.maxHp*.55&&!b.healUsed){this.heal(b.maxHp*.3);b.healUsed=true;this.cue('heal');}
   if(Math.floor((b.elapsed-dt)/5000)<Math.floor(b.elapsed/5000)){const regen=(b.mealEffect==='regen'?.04:0)+(this.s.party.includes('kurimanju')?.025:0)+(this.s.party.includes('shisa')?.015:0)+(this.s.party.includes('partner')?.012:0);this.heal(b.maxHp*regen);}
   if(b.elapsed>=b.nextEnemy){const cycle=b.cycleIndex++;b.nextEnemy+=(b.stage===2?3800:4800)*(this.s.party.includes('momonga')?1.12:1);
    if(b.interruptCycle!==cycle){const raw=b.enemy.attack*(b.stage===2?1.35:1)*(this.s.party.includes('hero')?.92:1),protectedNow=b.guardUntil>=b.elapsed;let damage=Math.round(raw*(protectedNow?(this.s.equipment.weapon==='handguard'?.1:.2):1));const guarded=protectedNow?raw-damage:0;if(b.mealShield>0){const absorbed=Math.min(damage,b.mealShield);b.mealShield-=absorbed;damage-=absorbed;b.stats.mealAbsorbed+=absorbed;}damage=Math.min(b.hp,damage);b.hp-=damage;b.lastTaken=damage;b.stats.directDamage+=damage;if(protectedNow){b.guards++;b.stats.guardAbsorbed+=guarded;b.counterAt=b.elapsed+300;this.cue('blocked');}else this.cue('hurt');}
   }
   if(b.hp<=0||b.challenge?.rule==='time_limit'&&b.elapsed>b.challenge.value*1000)this.finishBattle(false);
  }
  advanceWall(ms,ready=true){
   if(['device','system','sleep','hidden','blur'].some(r=>this.pauses.has(r)))return;
   const b=this.battle,wasPresented=!!b?.presented;
   if(b&&ready)b.presented=true;
   if(b&&!b.outcome&&wasPresented&&!this.pauses.size&&ms>1000)this.pauses.add('stall');
   this.advance(ms,!b||!!b.presented);
  }
  advance(ms,battleReady=true){if(!Number.isFinite(ms)||ms<0||ms>28800000)throw Error('无效的模拟时间跨度');let left=ms;while(left>0){const ticking=battleReady&&this.battle&&!this.battle.outcome&&!this.pauses.size,dt=ticking?Math.min(50,left):left;this.now+=dt;if(ticking)this.tickBattle(dt);if(this.s.cooking&&this.now-this.s.cooking.start>=this.s.cooking.duration)this.finishCooking();if(this.s.gathering&&this.now-this.s.gathering.start>=this.s.gathering.duration)this.finishGather();left-=dt;}this.emit();}
  endingNext(skip=false){if(!this.s.ending.won)return {ok:false,error:'旅程还没到庆功的时候'};return this.tx(null,s=>{const p=this.c.partners[Math.min(s.ending.position,6)];if(!s.stories.includes(p.id+':feast'))s.stories.push(p.id+':feast');s.ending.position=skip?this.c.partners.length:Math.min(this.c.partners.length,s.ending.position+1);s.ending.seen=s.ending.position>=this.c.partners.length;});}
  replayEnding(){if(!this.s.ending.won)return {ok:false,error:'还没有到庆功的时候'};return this.tx(null,s=>{s.ending.position=0;s.ending.seen=false;});}
  claimCollection(){if(this.s.recipes.length<16&&this.s.challengeClears.length<8)return {ok:false,error:'完成全部配方或八项规则重战后，再来领取里程碑'};return this.tx('collection:first',s=>{s.coins=Math.min(999999,s.coins+200);if(!s.furniture.includes('bookcase'))s.furniture.push('bookcase');});}
  exportSave(){if(this.loadFailed)return JSON.stringify({unreadable:true,head:this.storage.getItem(this.key+':head'),slot0:this.storage.getItem(this.key+':slot0'),slot1:this.storage.getItem(this.key+':slot1')},null,2);return JSON.stringify({checksum:hash(JSON.stringify(this.s)),data:this.s},null,2);}
  importSave(text){if(text.length>1048576)return {ok:false,error:'备份文件过大，请选择本游戏导出的存档'};const s=this.decode(text);if(!s)return {ok:false,error:'备份格式或版本不正确，原存档未改动'};
   if(this.loadFailed){try{this.storage.setItem(this.key+':unreadable-backup',this.exportSave());this.loadFailed=false;}catch{return {ok:false,error:'原记录备份失败，没有覆盖存档'};}}
   const previous=this.s,previousNow=this.now;this.s=s;this.now=s.clockMs;const r=this.tx(null,draft=>{if(this.c.rules.battle_flow===1&&draft.flags.battleFlowVersion!==1){this.applyBattleFlow(draft);draft.receipts['migration:battle-flow:1']={revision:draft.revision+1};}if(this.c.rules.battle_flow===1&&this.c.rules.progression&&draft.flags.balanceRevision!==2){this.applyProgression(draft);draft.receipts['migration:progression:2']={revision:draft.revision+1};}});if(!r.ok){this.s=previous;this.now=previousNow;}else{this.battle=null;this.parkedBattle=null;this.weeding=null;}return r;}
 }
 root.FormalGame=FormalGame;root.FormalMemoryStore=MemoryStore;
 if(typeof module!=='undefined')module.exports={FormalGame,MemoryStore};
})(typeof window!=='undefined'?window:globalThis);
