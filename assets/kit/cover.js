/* @component cover 封面
 * @group 畫面
 * @since 2026-12-25
 * @desc 用作品自己的配色、材質和第一屏版面長出來的封面，不用圖檔。首頁書牆、元件館和「接著看」都用它。
 * @use PK.cover(作品, 封面資料, 根目錄前綴) → <a>
 * @count PK\.cover\(
 */
PK.cover = function (p, look, root) {
  'use strict';
  look = look || ['#e9e4da', '#1d1c1a', '#b8402c', '', 'corner'];
  var n = Array.from(p.title).length;
  return PK.el('a.pk-cover.pk-theme', {
    href: (root || '') + p.dir.split('/').map(encodeURIComponent).join('/') + '/index.html',
    'data-skin': look[3] || null, 'data-look': look[4] === 'tool' ? 'split' : look[4] || 'corner', 'data-len': n <= 5 ? 's' : n <= 9 ? 'm' : n <= 14 ? 'l' : 'x',
    style: '--pk-bg:' + look[0] + ';--pk-ink:' + look[1] + ';--pk-accent:' + look[2]
  }, PK.el('span.pk-cover-e', { 'aria-hidden': 'true' }, p.emoji), PK.el('span.pk-cover-t', null, p.title));
};
