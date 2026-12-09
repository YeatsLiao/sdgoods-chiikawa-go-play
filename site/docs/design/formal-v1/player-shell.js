/* Player-only presentation. Shared game/native state and saves remain unchanged. */
(function () {
  const caption = document.querySelector('#playCaption');
  const status = document.querySelector('#saveInfo');
  const screen = document.querySelector('#screen');
  const frame = document.querySelector('.screenFrame');
  function fitScreen() {
    const r = frame.getBoundingClientRect();
    frame.style.setProperty('--screen-scale', Math.max(.1, Math.min(1, (r.width-8)/360, (r.height-8)/360)));
  }
  new ResizeObserver(fitScreen).observe(frame);
  function guideStory() {
    const game = window.PROTOTYPE && PROTOTYPE.game;
    const button = screen.querySelector('[data-action="story"]');
    if (!button || !game) return;
    const story = game.dialogue();
    const next = story && story.lines[game.s.run.storyLine + 1];
    const current = story && story.lines[game.s.run.storyLine];
    let label;
    if (next) label = next.speaker === '旁白' ? '继续故事' : next.speaker !== current.speaker && next.speaker.length <= 3 ? '听' + next.speaker + '说' : '继续对话';
    else label = ({'战前准备':'前往讨伐','继续剧情':'继续冒险'})[button.textContent] || button.textContent;
    if (button.textContent !== label) button.textContent = label;
    const status = screen.querySelector('.stateLabel');
    if (status && /句 · 可以补看/.test(status.textContent)) status.remove();
    const skip = screen.querySelector('[data-action="skip-story"]');
    if (skip && skip.textContent === '跳过剧情') skip.textContent = '跳过对话';
  }
  new MutationObserver(guideStory).observe(screen, {childList:true,subtree:true});
  function tidy() {
    // Page IDs and save revision counters belong to the developer entry.
    const notice = window.PROTOTYPE && PROTOTYPE.game.storageError;
    const message = notice || (window.PROTOTYPE && PROTOTYPE.game.recovered ? '已从备份恢复存档' : '');
    if (status.textContent.startsWith('本地存档修订') && status.textContent !== message) status.textContent = message;
    // The game itself carries the current location; preserve explicit feedback.
    const game = window.PROTOTYPE && PROTOTYPE.game;
    const suffix = game && game.s.run ? ' · ' + game.s.run.node + ' ' + game.node().title : ' · 手账已保存';
    if (caption.textContent.endsWith(suffix)) caption.textContent = '';
  }
  new MutationObserver(tidy).observe(status, {childList:true,subtree:true,characterData:true});
  new MutationObserver(tidy).observe(caption, {childList:true,subtree:true,characterData:true});
  tidy();
  guideStory();
  fitScreen();
})();
