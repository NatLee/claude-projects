/* @component yearmap 年曆格
 * @group 資料
 * @since 2026-12-30
 * @desc 一年攤成 12 列、每天一格，用來標出哪幾天發生過什麼。不給 days 就是一整年的空格；給 today 會把過去的日子調淡。格子大小跟著容器寬度走。
 * @use var y = PK.yearmap(el, 2027, {days:{'2027-01-04':'accent', '2027-02-01':{c:'var(--pk-ink)', t:'第二次'}}, today:'2027-01-02', label:'2027 年，兩天有記號'})；y.set(days, label) 換一批記號；y.cell('2027-01-04') 拿到那一格
 * @count PK\.yearmap\(
 * @demo <div id="y" style="max-width:460px"></div>
 * @js PK.yearmap($('y'),2027,{days:{'2027-01-04':'accent','2027-03-14':'ink'},label:'2027 年，兩天有記號'});
 */
PK.yearmap = function (box, year, opt) {
  'use strict';
  box = typeof box === 'string' ? document.getElementById(box) : box;
  opt = opt || {};
  var cells = {}, m, d, n, key;
  function two(v) { return (v < 10 ? '0' : '') + v; }
  box.textContent = ''; box.classList.add('pk-yearmap'); box.setAttribute('role', 'img');
  for (m = 1; m <= 12; m++) {
    box.appendChild(PK.el('b', { style: 'grid-row:' + m }, String(m)));
    n = new Date(year, m, 0).getDate();
    for (d = 1; d <= n; d++) {
      key = year + '-' + two(m) + '-' + two(d);
      cells[key] = box.appendChild(PK.el('i', { style: 'grid-area:' + m + '/' + (d + 1) }));
      if (opt.today && key < opt.today) cells[key].className = 'is-past';
    }
  }
  function set(days, label) {
    for (var k in cells) {
      var v = days && days[k], c = v && (v.c || v);
      cells[k].classList.toggle('is-on', !!v);
      if (v) cells[k].style.setProperty('--c', /^(accent|ink|dim|good|bad)$/.test(c) ? 'var(--pk-' + c + ')' : c);
      cells[k].title = (v && v.t) || '';
    }
    box.setAttribute('aria-label', label || year + ' 年的年曆格');
  }
  set(opt.days, opt.label);
  return { set: set, cell: function (k) { return cells[k] || null; }, days: Object.keys(cells).length };
};
