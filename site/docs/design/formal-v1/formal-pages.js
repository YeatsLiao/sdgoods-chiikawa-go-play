/* Full visual page compositions, using generated raster assets and live text layers. */
'use strict';
const FormalPages=(()=>{
 const c=()=>window.GAME_CONTENT;
 const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
 const image=(file,cls='itemArt')=>file?`<img class="${cls}" src="../../assets/${file}" alt="">`:'';
 const row=(name,note,art,target)=>`<${target?'button':'div'} class="contentRow" ${target?`data-target="${target}"`:''}>${image(art)}<span><strong>${esc(name)}</strong><small>${esc(note)}</small></span></${target?'button':'div'}>`;
 const portrait=(id='hero')=>`partners/${id}/stills/portrait.png`;
 const card=(name,note,art)=>`<div class="featureCard">${image(art,'featureArt')}<div><h4>${esc(name)}</h4><p>${esc(note)}</p></div></div>`;
 const rows=items=>`<div class="contentList">${items.join('')}</div>`;
 const camp='chapter-1/backgrounds/camp-clearing.png';
 function render(id,state,ctx={}){
  const d=c(),p=DESIGN.pages.find(p=>p.id===id),n=d.nodes.find(n=>n.id===(ctx.node||'2-8')),hero=ctx.partner||'hero',ch=ctx.chapter||n.chapter;
  let title=p.title.replace(/正式版|主页|操作/g,''),top='小小讨伐队',body='',details='',status=state,primary=p.primary.label,secondary=p.secondary.label,background=camp;
  const blocked=/不足|未获得|未解锁|不可|未满足|失败/.test(state),done=/已领取|完成|成功/.test(state),working=/提交中|保存中|加载中/.test(state);
  const recipe=d.recipes.find(r=>r.id===(ctx.recipe||'plum-ball'));
  switch(id){
   case 'B01':top='Chiikawa GO';title='小小讨伐队';body=`<div class="welcomePair">${image(portrait('hero'))}${image(portrait('partner'))}</div><p class="centerCopy">一份小委托，一起慢慢完成。</p>`;status=state==='无存档'?'新的旅程，从草地出发':'小伙伴还在营地等你';break;
   case 'B02':title='准备出发啦';body=card('第一张委托单','先讨伐、再养成，慢慢认识每位伙伴。','chapter-1/props/quest-clip.png');status='中途离开，可以继续刚才的目标';break;
   case 'B03':title='等小伙伴准备一下';body=card(working?'正在打开手账':'手账还没有打开',working?'角色和场景正在准备':'可以重试，已经记好的旅程会保留。','chapter-1/props/patrol-bag.png');break;
   case 'B04':title='继续我们的旅程';body=card('草地之后，还有好多地方',blocked?'原记录已保留，请选择备份恢复。':'节点、伙伴和已经领取的谢礼都有记录。','post-game/collection/story-book.png');break;
   case 'N02':title='再一起走一小段';body=card('还没有开放哦','完成当前主目标，就能认识新的玩法。','chapter-1/effects/lock.png');status='入口一直在这里，不会换位置';break;
   case 'N03':title='游戏设置';body=rows([row('队伍技 · 自动','蓄力时自动保护伙伴','chapter-1/ui/protection.png','P04'),row('操作与存档','长按轮盘、备份与恢复','chapter-1/wheel/settings.png','B04')]);status='声音设置在最后接入';break;
   case 'N04':title='休息一下，马上回来';body=card('战斗已经暂停','控制中心关闭后继续；熄屏后首次触摸只唤醒。','chapter-1/props/cup.png');status=state;break;
   case 'C01':top=`第${ch}章 · 出发前`;title=n.title;body=`<div class="readyParty">${['hero','partner','usagi'].map(i=>image(portrait(i))).join('')}</div><div class="prepSummary"><span>队伍技 · 保护</span><span>便当 · 可配置</span></div><p class="centerCopy">${esc(blocked?'便当还缺食材，可以先去采集。':'看好敌人的特点，就一起出发吧。')}</p>`;status='免费重试保留已经确认的便当';break;
   case 'C02':title='选一条喜欢的路';body=rows([row('沿小路前进','短战 · 较快抵达','chapter-1/props/signpost.png','C03'),row('绕到草地边','采集 · 顺路找找材料','chapter-2/props/harvesting-tool.png','W01')]);status='两条路都会汇合，可以回来补玩';break;
   case 'C05':case 'F02':{
    const byState={'暴露':'lamp-blower','硬直':'rock-armor','阶段切换':'lanternroot','败退':'mushroom-boss'};
    const e=d.enemies.find(e=>e.id===(id==='F02'?'lanternroot':ctx.enemy||byState[state]||'exam-boss'));
    top=id==='F02'?'最终讨伐 · 两阶段':`第${e.chapter}章 · 首领讨伐`;title=e.name;background=d.nodes.find(n=>n.id===`${e.chapter}-8`).background;
    const mechanics={shield:'先看护盾，再找破绽',adds:'清掉跟班，首领就露出来啦',dark:'灯亮的时候，一起出手',charge:'前肢抬起，准备打断或保护',wet:'湿区会伤人，留意干燥窗口',final:'护盾、冲撞、破绽，大家都练过啦',basic:'慢慢来，看准再出手'};
    const poses={'护盾':'shield','护盾阶段':'shield','破盾':'hurt','蓄力':'charge','暴露':'weak','硬直':'weak','阶段切换':'transition','转阶段':'transition','冲撞':'attack','狂暴':'rage','破绽':'weak','败退':'defeat','最终败退':'defeat'};
    const pose=ctx.poseOverride||poses[state]||'idle',file=e.frames[pose]||e.art,shield=pose==='shield'&&e.shield_hp>0,dead=pose==='defeat',strike=['hurt','weak'].includes(pose),rect=e.frame_layouts[file+(shield?'|shield':'|normal')],contact=e.frame_contacts[file+(shield?'|shield':'|normal')].hero;
    const heroFeet=strike?[contact[0]-92+48,224]:[149,224],heroPose=dead?'win/01':strike?'attack/02':['charge','attack'].includes(pose)?'guard/01':'idle/00';
    details=`<div class="health ${shield?'threeRows':''}" data-zone="health"><div class="healthRow"><label>${esc(e.name)}<b>${dead?'0':'68'} / 100</b></label><div class="bar"><i style="width:${dead?0:68}%"></i></div></div>${shield?'<div class="healthRow"><label>护盾<b>52 / 100</b></label><div class="bar shield"><i style="width:52%"></i></div></div>':''}<div class="healthRow"><label>队伍生命<b>86 / 100</b></label><div class="bar team"><i style="width:86%"></i></div></div></div>`;
    details+=VisualScenes.shadow(149,228)+VisualScenes.shadow(250,229,60)+VisualScenes.actor('partner','partners/partner/'+(dead?'win/01':'idle/00')+'.png',[86,shield?222:211])+VisualScenes.actor('hero','partners/hero/'+heroPose+'.png',heroFeet,1,[96,84],[48,78],strike?[92,54]:null);
    details+=VisualScenes.actor('enemy',file,[rect.left+rect.width/2,rect.top+rect.height],rect.scale,rect.canvas,[rect.canvas[0]/2,rect.canvas[1]],[(contact[0]-rect.left)/rect.scale,(contact[1]-rect.top)/rect.scale]);
    if(strike)details+=VisualScenes.fx('chapter-1/effects/hit.png','weapon-hit',contact,[25,23],'hero',[92,54]);
    if(pose==='charge')details+='<div class="dangerArea" data-warning="party"></div>'+VisualScenes.fx('chapter-1/effects/charge.png','charge',[294,163],[22,20]);
    if(pose==='attack')details+=VisualScenes.fx('chapter-1/effects/shield.png','guard',[193,196],[27,34],'hero',[92,50]);
    const beatText={idle:'先看看敌人，再确认出发',charge:'预警出现，准备保护大家',attack:'这一刻，判定格挡或受伤',hurt:'格挡之后，反击自动命中',weak:'破绽露出来啦，抓住机会',defeat:'讨伐成功，伙伴一起庆祝',transition:'进入下一阶段，保持准备',rage:'压力上升，留意下一次破绽',shield:'护盾与生命分别显示'};
    status=ctx.poseOverride?beatText[pose]:dead?'首领已经退场，准备领取奖励':state==='破盾'?'护盾破开啦，伤害会进入生命':beatText[pose]||mechanics[e.mechanic];primary=dead?'领取奖励':'保护大家';secondary='战前策略';break;
   }
   case 'C06':title='大家辛苦啦';body=card(done?'谢礼已经收好':'这次的讨伐谢礼',`金币 +${n.reward.coins} · 伙伴回忆记入手账`,'chapter-1/ui/victory-ribbon.png');status=done?'不会重复领取，同样的开心可以重看':'先领取奖励，再一起去下一站';break;
   case 'C07':title='歇一歇，再试一次';body=card('这次没关系','看看受伤原因，调整后免费再来。','partners/hero/lose/01.png');status='保留队伍与已经确认的便当';break;
   case 'C08':title='战斗记录';body=rows([row('护盾吸收了较多输出','可试试乌萨奇的突破','chapter-2/effects/shield.png','P05'),row('保护减少了受伤','看准蓄力，反击会自动跟上','chapter-1/ui/protection.png','P04')]);status='战报根据实际战况生成';break;
   case 'P01':top='七位固定伙伴 · 左右滑动查看';title='每位伙伴，都有长处';body=card(d.partners.find(p=>p.id===hero).name,blocked?'见过面啦，完成伙伴委托后加入。':d.partners.find(p=>p.id===hero).role+' · 营地和旅途都能帮上忙',portrait(hero));status=blocked?'已见面 · 尚未加入':'已入队 · 可以查看详情';break;
   case 'P02':top='伙伴养成 · 金币 120';title=d.partners.find(p=>p.id===hero).name;body=card('等级 2 → 3',blocked?'还差15金币；可去巡逻或重战。':'升级花费35金币；力量和队伍生命提高。',portrait(hero));status=done?'更有精神啦！':'升级前先看费用，不会误扣金币';break;
   case 'P04':title='队伍技能设置';body=rows([row('保护','看到蓄力时释放','chapter-1/ui/protection.png','C01'),row('突破 / 应援','护盾或低血时释放','chapter-1/ui/attack.png','C01')]);status='自动和手动共用同一个冷却';break;
   case 'P05':title='选一种擅长的办法';body=rows([row('稳守特训','保护持续更久','chapter-2/props/lesson-book.png','P02'),row('破盾特训','盾前也能有力出手','chapter-2/props/training-pennant.png','P02')]);status=blocked?'先去练习地取得教材':'已解锁分支，在营地免费切换';break;
   case 'P06':title='小小装备，也很可靠';body=rows(d.equipment.slice(0,2).map(e=>row(e.name,blocked?'尚未获得 · 查看材料来源':e.effect==='guard'?'更稳地保护伙伴':'更容易打断冲锋',e.art,'E02')));status='改造影响属性，战斗武器外形保留';break;
   case 'H01':title='欢迎回营地';background=ctx.chapter>=6?'chapter-6/backgrounds/tasting-camp.png':camp;body=`<div class="campPicture">${image('chapter-1/props/picnic-blanket.png','campFurniture')}${image('partners/hero/camp/00.png','campFriend')}${image('partners/partner/camp/00.png','campFriend')}</div><p class="centerCopy">今天也有伙伴等你回来。</p>`;status='摸摸头、摆家具，或安排一次巡逻';break;
   case 'H02':title='给营地添一点心意';body=card('固定摆位 · 地垫',done?'野餐垫已经摆好啦':'先预览，再确认；取消保留原来摆位。','chapter-1/props/picnic-blanket.png');status='摆位有地垫、坐席、桌面与展示位';break;
   case 'H03':title='今天谁来做客？';body=rows(d.partners.slice(3,5).map(p=>row(p.name,blocked?'尚未入队 · 可以补看见面故事':'可以互动，也可以翻翻回忆',p.portrait,'H04')));status='七位伙伴都在名册里';break;
   case 'H04':title='伙伴互动';body=card('吉伊抬起头看着你',state.includes('不足')?'食物还不够，可以先摸摸头。':'轻点头部，或送一小份食物。','partners/hero/stills/dialogue-happy.png');status=done?'亲密 +1 · 小小的开心记住啦':'连续轻点有短暂间隔，不重复扣食物';break;
   case 'H05':title='换一件出门的心情';{
    const costume=d.costumes.find(x=>x.id===(ctx.costume||'scarf'));body=card(costume.name,'名册与营地展示；战斗保留原装持械动作。',costume.portrait||portrait(costume.partner));status=blocked?'完成对应委托后获得':'先预览，确认才会应用';break;
   }
   case 'H06':title='伙伴剧情';body=`<div class="storyCard">${image('partners/partner/stills/dialogue-happy.png','storyPortrait')}<div><strong>小八</strong><p>这盏灯搬好啦。<br>下次也一起回来看看吧。</p></div></div>`;status='可跳过、可补看；不重复发故事奖励';break;
   case 'H07':title='让安全小路热闹一点';body=card('草地巡逻 · 1-7','每10分钟20金币；最多累计8小时。','chapter-1/props/patrol-bag.png');status=done?'这次收益已经收好啦':'无可靠时间时，不补算关机收益';break;
   case 'W01':title='今天想清哪片草？';background='chapter-2/backgrounds/practice-field.png';body=rows([row('练习田','单格、整列与小片先预览','chapter-2/tiles/shallow.png','W02'),row('检定小路','清到出口就能通过','chapter-2/props/training-pennant.png','W03')]);status='隐藏物是额外惊喜，不挡主线';break;
   case 'W03':title='清出通往出口的路';body=card('初级 / 中级 / 高级',blocked?'行动用完也可以免费重试。':'硬草要两下；浅草一下，范围先看清。','chapter-2/props/training-pennant.png');status='先判断是否已通出口，再判断失败';break;
   case 'W04':title=blocked?'换条小路，再试试':'这片草地，清爽啦';body=card('基础通过 · 教材与嫩叶',done?'已经领取，不会重复发放。':'额外星星单独记入收藏。','chapter-2/effects/exam-pass.png');status='每次先完成操作，再结算';break;
   case 'W05':title='把熟悉的采集地托付好';body=card('安全采集地 · 报告','只在已通关地点解锁，完成报告后统一领取。','chapter-2/props/harvesting-tool.png');status=working?'正在采集，请稍等':'与讨伐巡逻分别记账';break;
   case 'K01':title='今天想做哪份心意？';background='chapter-3/backgrounds/rice-stall.png';body=rows(d.recipes.slice(0,2).map(r=>row(r.name,'米 1 · '+(r.id==='plum-ball'?'梅子':'海苔')+' 1',r.art,'K02')));status=blocked?'缺少食材，去采集后回到这张订单':'主线订单和重复订单分别领奖';break;
   case 'K02':title=recipe.name;body=card('用料看清楚',Object.entries(recipe.ingredients).map(([id,q])=>d.items.find(i=>i.id===id).name+' '+q).join(' · '),recipe.art);status=blocked?'材料还不够，来源页会保留这份配方':'开始制作时才扣除所需食材';break;
   case 'K04':title='小小饭团摊，慢慢开';body=rows([row('小八 · 稳定出餐','当前订单结束后再换店员',portrait('partner'),'P02'),row('乌萨奇 · 高峰提速','经营同时仍可参加讨伐',portrait('usagi'),'P02')]);status='店员分工不占用战斗上阵位';break;
   case 'K05':title='出发前，带一点安心';body=rows(d.recipes.slice(0,2).map(r=>row(r.name,r.effect==='heal'?'生命低时恢复':'首次出手清理跟班',r.art,'C01')));status='首次开战消耗；同一挑战重试复用';break;
   case 'K06':title='趁热送到客人手里';body=card(done?'谢礼已经收好':'饭团交付完成','交付会消耗成品，奖励只结算一次。',recipe.art);status=done?'可以接下一份订单啦':'确认条件齐备，再交单';break;
   case 'J01':title='下一步，一起做什么？';body=card(n.title,'只推荐一个主目标；完成后再显示下一件事。','chapter-1/props/quest-clip.png');status='从来源返回，会回到原来的委托';break;
   case 'J02':title='八章旅程，慢慢向前';body=rows([row('第1章 · 草地讨伐','8个节点 · 可以回访','chapter-1/props/meadow-sticker.png','C01'),row('第2章 · 检定小路','8个节点 · 教材与第三位伙伴','chapter-2/props/exam-sticker.png','W01')]);status='锁定、可进入、首通与重战分别记录';break;
   case 'J03':title='顺路帮一点小忙';body=rows(d.quests.slice(0,2).map(q=>row(q.title,q.goal,'chapter-1/props/quest-clip.png','H06')));status=done?'谢礼已经领取':'每章三条，主线外也有小故事';break;
   case 'J04':title='背包里装着小小收获';body=rows(d.items.slice(0,3).map(i=>row(i.name,blocked?'当前不足 · 去看看来源':'持有 3 · 查看用途与来源',i.art,'W01')));status='找到材料后，回到原来的操作';break;
   case 'J05':title='每份回忆，都有位置';body=rows([row('伙伴与故事','见面、心愿、庆功小结','post-game/collection/story-book.png','H06'),row('料理与家具','已发现与获得来源','post-game/collection/collection-reward.png','K02')]);status='普通、精英、首领与变体分开统计';break;
   case 'E01':title='把夜市的灯点亮';background='chapter-4/backgrounds/lantern-court.png';body=card(state.includes('暗')||state==='熄灯'?'灯还没有亮':'小灯照出一条路','灯芯有当前节点来源；亮起后敌人露出身形。',state.includes('暗')||state==='熄灯'?'chapter-4/props/lantern-off.png':'chapter-4/props/lantern-on.png');status='照明改变战斗状态，也推进居民委托';break;
   case 'E02':title='修一件顺手的装备';background='chapter-5/backgrounds/workshop.png';body=rows(d.equipment.slice(0,2).map(e=>row(e.name,e.effect==='guard'?'保护路线':'打断路线',e.art,'P06')));status='首次提供零件，分支可免费改回';break;
   case 'E03':title='沿着脚印，看看前面';background='chapter-5/backgrounds/cave-fork.png';body=rows([row('岩洞短路','遇到甲虫，取得武器材料','chapter-5/props/route-sign.png','C01'),row('采集绕路','清开草地，取得护符材料','chapter-5/props/footprints.png','W02')]);status='两路都有通路标记，可回访补玩';break;
   case 'E04':title='雨里也有温暖的路';background='chapter-6/backgrounds/'+(state==='送货完成'?'rain-shelter':'wetland')+'.png';{
    const states={'湿区':['留意脚下的小水洼','湿区会持续伤害，和直接攻击分别计数。','effects/puddle'],'干燥':['这里暂时是干爽的','干燥窗口不会受到湿区持续伤害。','effects/dry-patch'],'持续伤害':['雨水的伤害在累积','战报分别记录湿区伤害，便于调整准备。','effects/wet-zone-ripple'],'补给生效':['暖汤正在带来力量','持续恢复和护盾效果分别显示。','props/hot-soup'],'送货完成':['热乎乎地送到了','完成两份即可推进，第三份可回访。','props/delivery-parcel']};const item=states[state]||states['湿区'];body=card(item[0],item[1],'chapter-6/'+item[2]+'.png');status=state;break;
   }
   case 'E05':title='大家的祭典，快来啦';background='chapter-7/backgrounds/planning-canopy.png';body=rows([row('灯会 · 食物 · 山路','先完成任意两项，就能彩排','chapter-7/props/lantern-branch.png','J02'),row('战间支援','照明、恢复或破盾，选一项','chapter-7/props/festival-gift.png','E06')]);status='第三项不会消失，可随时回来补做';break;
   case 'E06':title='下一场前，先歇一歇';background='chapter-7/backgrounds/between-battles.png';body=rows([row('下一战 · 山甲兽','前肢蓄力，可打断或保护','chapter-7/ui/battle-preview.png','C08'),row('换阵与便当','准备好后，再确认继续','chapter-7/ui/swap-party.png','P03')]);status='不会自动开下一战；支援只用一次';break;
   case 'F01':title='最后一次，认真准备';background='chapter-8/backgrounds/predawn-camp.png';body=rows([row('稳守预设','保护与恢复，等破绽','chapter-8/props/party-readiness.png','P03'),row('速攻预设','破盾后留爆发给窗口','chapter-8/props/upgrade-parcel.png','P04')]);status='演练可以跳过，预设可再修改';break;
   case 'F03':title='七位伙伴，都回来啦';background='chapter-8/backgrounds/victory-feast.png';body=`<div class="feastPortraits">${d.partners.map(p=>image(`partners/${p.id}/stills/celebration.png`)).join('')}</div><p class="centerCopy">一起走过的小路，变成餐桌边的回忆。</p>`;status='胜利已经保存；跳过也能重看';break;
   case 'F04':title='谢谢今天，也谢谢大家';background='chapter-8/backgrounds/credits.png';body=`<div class="creditCopy">${d.credits.map(t=>`<p>${esc(t)}</p>`).join('')}</div>`;status='故事有结尾，营地的日子还会继续';break;
   case 'F05':title='用新的办法，再试试看';background='post-game/backgrounds/trail-lunch.png';body=rows(d.challenges.slice(0,2).map(x=>row(x.title,'独立规则 · 首通纪念品',x.art,'C01')));status='八项规则真的生效，重复重看不发首通';break;
   default:throw Error('No formal visual composition: '+id);
  }
  if(working)status='正在保存，请稍等一下';
  return {top,title,body,details,status,primary,secondary,background,disable:working||/已领取/.test(state)};
 }
 return {render,image,row,card,rows,esc};
})();
