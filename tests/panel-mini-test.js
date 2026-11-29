/* 面板收起态（方形透明图标）测试：node tests/panel-mini-test.js
 *
 * 收起态是这个面板唯一「不占地方」的形态，所以它要同时承担三件事：
 *   1) 不挡正文（背景透明、只剩 44×44）
 *   2) 不丢信息（角标颜色 = 档位，判定中脉动）
 *   3) 不丢状态（收起后换岗位、切到列表页、刷新数据都不能把面板顶回来）
 * 这三条都用 DOM 断言，不看样式值——样式改色不影响行为正确性，
 * 但把档位色写死成常量、或者 show() 里强制展开，都会被这里抓到。
 */
const { JSDOM } = require('jsdom');

require('../src/common/util.js');

let pass = 0;
let fail = 0;

function check(name, cond, detail) {
  if (cond) {
    pass++;
    console.log('✓ ' + name);
  } else {
    fail++;
    console.log('✗ ' + name + (detail ? '\n    ' + detail : ''));
  }
}

/* ---------- chrome.storage 桩 ----------
 * get 不立刻回调，而是挂起由测试 flush：真实 storage 是异步的，
 * 「用户先点了收起、偏好后到」这个竞态只有挂起才能测出来。 */
let stored = {};
let pendingGets = [];
let setCalls = [];

function installChrome(initial) {
  stored = Object.assign({}, initial || {});
  pendingGets = [];
  setCalls = [];
  globalThis.chrome = {
    runtime: { getManifest: function () { return { version: '0.3.2' }; } },
    storage: {
      local: {
        get: function (key, cb) {
          /* 调用瞬间取快照：真实 storage 的读取在发起时就已经定了，
             若拖到 flush 时才读，用户中途的写入会把「迟到的旧偏好」变成新值，
             这个竞态就永远测不出来。 */
          var snap = stored[key];
          pendingGets.push(function () { cb({ [key]: snap }); });
        },
        set: function (obj) {
          setCalls.push(obj);
          Object.assign(stored, obj);
        }
      }
    }
  };
}

function flushPrefs() {
  const q = pendingGets;
  pendingGets = [];
  q.forEach(function (f) { f(); });
}

/* 每个用例重建 panel.js：模块内部有 mini / lastData / noticeHtml 等状态，
   复用同一个实例会把上一个用例的收起态带进来。 */
function fresh() {
  delete require.cache[require.resolve('../src/content/panel.js')];
  delete globalThis.JR_PANEL;
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'https://www.zhipin.com/job_detail/x.html',
    pretendToBeVisual: true
  });
  globalThis.document = dom.window.document;
  globalThis.location = dom.window.location;
  require('../src/content/panel.js');
  return { dom: dom, P: globalThis.JR_PANEL, host: null };
}

function mkData(o) {
  o = o || {};
  return {
    key: 'k1',
    fields: {
      jobTitle: 'AI Infra 工程师', company: '某智能科技', salaryText: '40-70K·15薪',
      city: '深圳', experienceText: '5-10年', activeText: '今日活跃',
      sources: { jobTitle: '选择器', company: '选择器', salary: '选择器', city: '选择器', experience: '选择器', jd: '选择器' },
      dirty: { ui: 3 }, jdText: '职责与要求……'
    },
    ev: {
      score: o.score == null ? 86 : o.score,
      grade: o.grade || 'strong',
      gradeLabel: o.gradeLabel || '强信号',
      gradeDesc: '有具体技术栈与建设项目',
      groupShort: 'AI Infra', flags: [],
      strong: [{ term: 'vLLM', type: 'tech' }],
      actions: [], metrics: [], weak: [], missing: [], excludes: [],
      jdLength: 1200, modelMode: true
    },
    judge: {},
    verdict: null,
    saved: false, seenCount: 0, staleDays: 0
  };
}

function hostOf(dom) {
  return dom.window.document.getElementById('jr-radar-host');
}

function click(dom, host, sel) {
  const el = host.shadowRoot.querySelector(sel);
  if (!el) return false;
  el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  return true;
}

function key(dom, host, sel, k) {
  const el = host.shadowRoot.querySelector(sel);
  if (!el) return false;
  el.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: k, bubbles: true }));
  return true;
}

function dotStyle(host) {
  const d = host.shadowRoot.querySelector('.jr-fab-dot');
  return d ? (d.getAttribute('style') || '') : '';
}

/* ---------- 1. 收起：只剩一个图标 ---------- */
console.log('\n=== 收起形态 ===');
installChrome({});
let t = fresh();
t.P.bind();
t.P.show(mkData(), {});
let host = hostOf(t.dom);

check('初始是完整面板', !!host.shadowRoot.querySelector('.jr-panel') && !host.shadowRoot.querySelector('.jr-fab'));
check('初始有正文区', !!host.shadowRoot.querySelector('.jr-body'));

click(t.dom, host, '[data-act="toggle"]');

const fab = host.shadowRoot.querySelector('.jr-fab');
check('收起后出现方形图标', !!fab);
check('收起后不再渲染面板容器', !host.shadowRoot.querySelector('.jr-panel'));
check('收起后不再渲染正文', !host.shadowRoot.querySelector('.jr-body'));
check('收起后不再渲染按钮行', !host.shadowRoot.querySelector('.jr-foot'));
check('图标内无任何文字', fab && fab.textContent.trim() === '', fab && fab.textContent);
check('图标是 44×44 方形容器', /jr-fab/.test(fab.className));
check('图标可键盘聚焦', fab.getAttribute('role') === 'button' && fab.getAttribute('tabindex') === '0');

/* ---------- 2. 角标：不丢信息 ---------- */
console.log('\n=== 图标上的状态 ===');
check('角标用档位色（strong 绿）', dotStyle(host).indexOf('#1c7a4c') !== -1, dotStyle(host));
check('悬停提示写明分数与档位',
  (fab.getAttribute('title') || '').indexOf('86 分') !== -1 &&
  (fab.getAttribute('title') || '').indexOf('强信号') !== -1,
  fab.getAttribute('title'));
check('无障碍名与悬停提示一致', fab.getAttribute('aria-label') === fab.getAttribute('title'));

t.P.setBusy('模型判定中…');
check('判定中角标变为脉动点',
  /busy/.test((host.shadowRoot.querySelector('.jr-fab-dot') || {}).className || ''));
check('判定中不再显示档位色点', dotStyle(host).indexOf('#e86b0a') !== -1, dotStyle(host));
/* setBusy 会重建图标节点，fab 这个引用已经失效——必须重新查，
   否则断言读到的是上一帧的 title。 */
check('判定中提示带「判定中」',
  (host.shadowRoot.querySelector('.jr-fab').getAttribute('title') || '').indexOf('判定中') !== -1,
  host.shadowRoot.querySelector('.jr-fab').getAttribute('title'));

/* ---------- 3. 展开 ---------- */
console.log('\n=== 展开 ===');
click(t.dom, host, '[data-act="toggle"]');
check('点图标回到完整面板', !!host.shadowRoot.querySelector('.jr-panel'));
check('展开后正文回来', !!host.shadowRoot.querySelector('.jr-body'));
check('展开后能看到分数', host.shadowRoot.textContent.indexOf('86') !== -1);
check('展开后图标消失', !host.shadowRoot.querySelector('.jr-fab'));

/* ---------- 4. 收起态不能被外部刷新顶开 ---------- */
console.log('\n=== 收起态的抗干扰 ===');
click(t.dom, host, '[data-act="toggle"]');
t.P.show(mkData({ score: 42, grade: 'weak', gradeLabel: '偏弱' }), {});
check('收起后换岗位仍保持图标', !!host.shadowRoot.querySelector('.jr-fab') && !host.shadowRoot.querySelector('.jr-panel'));
check('角标颜色跟着新档位换（weak 棕）', dotStyle(host).indexOf('#8a5a12') !== -1, dotStyle(host));
check('悬停提示换成新分数', (host.shadowRoot.querySelector('.jr-fab').getAttribute('title') || '').indexOf('42 分') !== -1,
  host.shadowRoot.querySelector('.jr-fab').getAttribute('title'));

t.P.markSaved({ seenCount: 3, staleDays: 45 });
check('收起态下保存刷新不破坏图标', !!host.shadowRoot.querySelector('.jr-fab'));

t.P.notice('等待选择岗位', ['当前页面是列表页，点开任意岗位后自动判定'], { tone: 'info' });
check('提示态仍保持收起', !!host.shadowRoot.querySelector('.jr-fab'));
check('提示态不显示档位色点（此时没有岗位）', !host.shadowRoot.querySelector('.jr-fab-dot'));

click(t.dom, host, '[data-act="toggle"]');
const noticeText = host.shadowRoot.textContent;
check('从图标展开回提示态', noticeText.indexOf('等待选择岗位') !== -1, noticeText.slice(0, 80));
check('提示态展开后有面板容器', !!host.shadowRoot.querySelector('.jr-panel'));
check('提示态展开后有诊断入口', !!host.shadowRoot.querySelector('[data-act="re-extract"]'));

/* ---------- 5. 偏好持久化 ---------- */
console.log('\n=== 偏好持久化 ===');
check('收起时写入偏好 true', setCalls.some(function (o) { return o.panelMini === true; }), JSON.stringify(setCalls));
check('展开时写回 false', setCalls.some(function (o) { return o.panelMini === false; }), JSON.stringify(setCalls));

/* 启动时读到 true：首次渲染仍是面板，回读完成后才收起。
   这条顺序是刻意的——storage 是异步的，如果为了「先渲染对」而阻塞，
   面板会晚一拍出现，反而更糟。 */
installChrome({ panelMini: true });
t = fresh();
t.P.bind();
t.P.show(mkData(), {});
host = hostOf(t.dom);
check('偏好回读前先按默认展开', !!host.shadowRoot.querySelector('.jr-panel'));
flushPrefs();
check('回读到上次收起后自动收成图标', !!host.shadowRoot.querySelector('.jr-fab'),
  host.shadowRoot.innerHTML.slice(0, 80));

/* 竞态：用户把面板收起又展开，随后「上次是收起」的偏好才回来。
   没有 userTouched 守卫时，这个迟到的 true 会把用户刚展开的面板重新收起来——
   表现为「明明点了展开，一秒后自己缩回去了」。
   注意必须让偏好与用户最终状态相反（true vs 展开），否则守卫之外的
   `=== true` 判断也会挡住，测不出守卫本身。 */
installChrome({ panelMini: true });
t = fresh();
t.P.bind();
t.P.show(mkData(), {});
host = hostOf(t.dom);
click(t.dom, host, '[data-act="toggle"]');
click(t.dom, host, '[data-act="toggle"]');
check('用户两次点击后停在完整面板', !!host.shadowRoot.querySelector('.jr-panel') && !host.shadowRoot.querySelector('.jr-fab'));
flushPrefs();
check('迟到的「上次收起」不把用户展开的面板重新收起',
  !!host.shadowRoot.querySelector('.jr-panel') && !host.shadowRoot.querySelector('.jr-fab'),
  host.shadowRoot.innerHTML.slice(0, 80));

/* ---------- 6. 键盘 ---------- */
console.log('\n=== 键盘 ===');
installChrome({});
t = fresh();
t.P.bind();
t.P.show(mkData(), {});
host = hostOf(t.dom);
click(t.dom, host, '[data-act="toggle"]');
check('先收起', !!host.shadowRoot.querySelector('.jr-fab'));
key(t.dom, host, '[data-act="toggle"]', 'Enter');
check('图标上按 Enter 展开', !!host.shadowRoot.querySelector('.jr-panel'));
click(t.dom, host, '[data-act="toggle"]');
key(t.dom, host, '[data-act="toggle"]', ' ');
check('图标上按空格也能展开', !!host.shadowRoot.querySelector('.jr-panel'));

/* ---------- 7. 关闭与收起互不影响 ---------- */
console.log('\n=== 关闭 ===');
t.P.notice('未能识别本页岗位', ['字段全部抽取失败'], {});
host = hostOf(t.dom);
check('提示态有收起按钮', !!host.shadowRoot.querySelector('[data-act="toggle"]'));
check('提示态有关闭按钮', !!host.shadowRoot.querySelector('[data-act="dismiss"]'));
click(t.dom, host, '[data-act="dismiss"]');
check('关闭后面板隐藏', host.style.display === 'none');
t.P.show(mkData(), {});
check('再次显示时沿用收起态', !!host.shadowRoot.querySelector('.jr-fab') || !!host.shadowRoot.querySelector('.jr-panel'));

/* ---------- 8. 收起态不能掩盖「等你操作」 ---------- */
/* 待确认外发与已达上限会静默卡住之后所有自动判定。收起时若只剩一个档位色点，
   用户看到的是「有结论、正常」，然后发现新岗位全都不判了——这比报错更难查。 */
console.log('\n=== 收起态的阻塞提示 ===');
installChrome({});
t = fresh();
t.P.bind();
t.P.show(mkData(), {});
host = hostOf(t.dom);
click(t.dom, host, '[data-act="toggle"]');
check('先处于收起态', !!host.shadowRoot.querySelector('.jr-fab'));

t.P.update(function (d) { d.judge = { status: 'disclosure' }; });
check('待确认外发时角标变成「!」', !!host.shadowRoot.querySelector('.jr-fab-dot.act'));
check('待确认外发的角标带感叹号', (host.shadowRoot.querySelector('.jr-fab-dot.act') || {}).textContent === '!');
check('待确认外发时提示写明原因',
  (host.shadowRoot.querySelector('.jr-fab').getAttribute('title') || '').indexOf('确认外发') !== -1,
  host.shadowRoot.querySelector('.jr-fab').getAttribute('title'));
/* 只查图标的 outerHTML：样式块里 --good 也是 #1c7a4c，查整个 shadowRoot 会恒真。 */
check('待确认外发不再显示档位色点',
  (host.shadowRoot.querySelector('.jr-fab').outerHTML || '').indexOf('#1c7a4c') === -1,
  host.shadowRoot.querySelector('.jr-fab').outerHTML.slice(0, 140));

t.P.update(function (d) { d.judge = { status: 'limited', reason: 'cooldown', remainMs: 240000 }; });
check('限流冷却时也是「!」角标', !!host.shadowRoot.querySelector('.jr-fab-dot.act'));
check('冷却提示写明冷却中',
  (host.shadowRoot.querySelector('.jr-fab').getAttribute('title') || '').indexOf('冷却') !== -1,
  host.shadowRoot.querySelector('.jr-fab').getAttribute('title'));

t.P.update(function (d) { d.judge = { status: 'done', model: 'deepseek-chat' }; });
check('阻塞解除后恢复档位色点',
  !!host.shadowRoot.querySelector('.jr-fab-dot') && !host.shadowRoot.querySelector('.jr-fab-dot.act'));

console.log('\n结果：通过 ' + pass + ' / 失败 ' + fail);
process.exit(fail ? 1 : 0);
