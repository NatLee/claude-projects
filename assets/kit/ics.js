/* @component ics 加進行事曆
 * @group 回饋
 * @since 2026-12-30
 * @desc 按下就下載一個 .ics 檔，手機和電腦的行事曆都打得開。時間照使用者當地的鐘；可以帶地點、備註和提前幾分鐘的提醒。
 * @use PK.ics(btn, () => ({title:'走十分鐘', start:new Date(2027,0,4,7,10), min:30 長度, place:'河堤', note:'…', alarm:10 提前幾分鐘}), '檔名')；要一次好幾件就回傳陣列；回傳 null 不下載。只要文字：PK.ics.text(事件陣列)
 * @count PK\.ics\(
 * @demo <button class="pk-btn is-small" id="b">加進行事曆</button>
 * @js PK.ics($('b'),function(){return {title:'走十分鐘',start:new Date(2027,0,4,7,10),place:'河堤'};},'走十分鐘');
 */
PK.ics = function (btn, get, name) {
  'use strict';
  btn = typeof btn === 'string' ? document.getElementById(btn) : btn;
  btn.addEventListener('click', function () {
    var ev = get(); if (!ev) return;
    var url = URL.createObjectURL(new Blob([PK.ics.text([].concat(ev))], { type: 'text/calendar;charset=utf-8' }));
    var a = PK.el('a', { href: url, download: (name || '行事曆') + '.ics', hidden: true });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    PK.announce('行事曆檔案已下載');
  });
};
PK.ics.text = function (list) {
  'use strict';
  function two(v) { return (v < 10 ? '0' : '') + v; }
  function at(d) { return d.getFullYear() + two(d.getMonth() + 1) + two(d.getDate()) + 'T' + two(d.getHours()) + two(d.getMinutes()) + '00'; }
  function esc(s) { return String(s).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[,;]/g, '\\$&'); }
  function fold(s) {                                        /* 規格：一行最多 75 個位元組，續行以空白開頭 */
    var out = '', n = 0;
    Array.from(s).forEach(function (c) {
      var p = c.codePointAt(0), b = p < 128 ? 1 : p < 2048 ? 2 : p < 65536 ? 3 : 4;
      if (n + b > 74) { out += '\r\n '; n = 1; }
      out += c; n += b;
    });
    return out;
  }
  var stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, ''), L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//claude-projects//kit//ZH', 'CALSCALE:GREGORIAN'];
  list.forEach(function (e, i) {
    L.push('BEGIN:VEVENT', 'UID:' + at(e.start) + '-' + i + '-' + PK.hash32(e.title) + '@claude-projects', 'DTSTAMP:' + stamp,
      'DTSTART:' + at(e.start), 'DTEND:' + at(new Date(e.start.getTime() + (e.min || 30) * 6e4)), 'SUMMARY:' + esc(e.title));
    if (e.place) L.push('LOCATION:' + esc(e.place));
    if (e.note) L.push('DESCRIPTION:' + esc(e.note));
    if (e.alarm !== undefined) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(e.title), 'TRIGGER:-PT' + e.alarm + 'M', 'END:VALARM');
    L.push('END:VEVENT');
  });
  L.push('END:VCALENDAR');
  return L.map(fold).join('\r\n') + '\r\n';
};
