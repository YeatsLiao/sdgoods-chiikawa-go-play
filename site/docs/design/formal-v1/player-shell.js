/* Player-only presentation. Shared game/native state and saves remain unchanged. */
(function () {
  const caption = document.querySelector('#playCaption');
  const status = document.querySelector('#saveInfo');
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
})();
