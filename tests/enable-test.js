/* 启用 / 停用测试：node tests/enable-test.js
 *
 * 三块：
 *   1. switch.js 的读写、缺省值与变更过滤
 *   2. 停用后内容脚本「什么都不做」——不建宿主、不发任何消息。
 *      这是"停用"的全部意义；只隐藏面板而继续在后台抽取/请求，等于没停用。
 *   3. 面板电源键 → 立即拆卸 → 再从外部打开开关能恢复到工作状态
 */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const SRC = path.join(__dirname, '..', 'src');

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

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

/* ---------- 1. switch.js 单元 ---------- */
require(path.join(SRC, 'common/switch.js'));
const SW = globalThis.JR_SWITCH;

check('KEY 固定为 jrEnabled', SW.KEY === 'jrEnabled', String(SW.KEY));
check('isOn：缺省 / null 视为启用', SW.isOn(undefined) === true && SW.isOn(null) === true);
check('isOn：只有显式 false 算停用', SW.isOn(false) === false && SW.isOn(0) === true && SW.isOn('false') === true);

function makeArea(store) {
  return {
    get(keys, cb) {
      const out = {};
      const list = typeof keys === 'string' ? [keys] : Array.isArray(keys) ? keys : Object.keys(store);
      list.forEach((k) => { if (k in store) out[k] = store[k]; });
      setImmediate(() => cb(out));
    },
    set(obj, cb) {
      Object.keys(obj).forEach((k) => { store[k] = obj[k]; });
      setImmediate(() => cb && cb());
    },
    remove(keys, cb) {
      const list = typeof keys === 'string' ? [keys] : keys;
      list.forEach((k) => { delete store[k]; });
      setImmediate(() => cb && cb());
    }
  };
}

/* 页面级夹具：jsdom 页面 + chrome 桩 + 按清单顺序 eval 内容脚本 */
const PAGE = `
<div class="job-banner">
  <div class="name"><h1>AI Infra 工程师-推理加速方向</h1></div>
  <div class="salary">40-70K·15薪</div>
  <div class="info-primary"><p>深圳·南山区 5-10年 本科</p></div>
  <div class="company-info"><a class="company-name">某智能科技股份有限公司</a></div>
</div>
<div class="job-sec-text">岗位职责：负责大模型推理引擎的性能优化，基于 vLLM 与 SGLang 做源码级二次开发，
改造 PD 分离架构，优化 KV Cache 与 Prefix Caching 命中率。需要围绕 TTFT 与 P99 延迟做系统性优化，
把单位 Token 成本降低 30%，并建立回归评测体系与监控告警。要求熟悉 CUDA 与 FlashAttention，
具备 NCCL 多机多卡调试经验，本科及以上，5 年以上相关经验。</div>
`;

/* 顺序必须与 manifest 的 content_scripts 一致：sites 在 adapters 之前，
   switch 在 main 之前。顺序错了 adapters 会抛错，测试也就不再证明任何东西。 */
const SCRIPTS = [
  'common/util.js',
  'common/switch.js',
  'common/rules.js',
  'common/sites.js',
  'content/adapters.js',
  'content/extract.js',
  'common/verdict.js',
  'content/panel.js',
  'content/main.js'
];

function makePage(initStore) {
  const dom = new JSDOM('<!doctype html><html><body>' + PAGE + '</body></html>', {
    url: 'https://www.zhipin.com/job_detail/abc123.html',
    runScripts: 'outside-only',
    pretendToBeVisual: true
  });
  const win = dom.window;
  win.document.title = 'AI Infra工程师_深圳_40-70K-某智能科技股份有限公司-BOSS直聘';

  const store = Object.assign({}, initStore);
  const sent = [];
  const changeHandlers = [];

  function replyTo(msg) {
    if (msg.type === 'SETTINGS_PUBLIC') {
      return {
        ok: true,
        settings: {
          model: 'deepseek-chat', hasKey: false, autoJudge: true, dailyLimit: 100,
          dailyUsed: 0, baseOrigin: '', disclosureAccepted: false, coolingUntil: 0
        },
        active: { id: 'p1', name: 'FDE', version: 1 },
        profiles: [{ id: 'p1', name: 'FDE', version: 1 }]
      };
    }
    if (msg.type === 'QUERY_ONE') return { ok: true, record: null };
    return { ok: true };
  }

  win.chrome = {
    runtime: {
      lastError: null,
      sendMessage(msg, cb) {
        sent.push(msg.type);
        setImmediate(() => cb(replyTo(msg)));
      },
      connect() {
        sent.push('CONNECT');
        return {
          postMessage() {},
          disconnect() {},
          onMessage: { addListener() {} },
          onDisconnect: { addListener() {} }
        };
      }
    },
    storage: {
      local: makeArea(store),
      onChanged: {
        addListener(fn) { changeHandlers.push(fn); },
        removeListener(fn) {
          const i = changeHandlers.indexOf(fn);
          if (i >= 0) changeHandlers.splice(i, 1);
        }
      }
    }
  };

  SCRIPTS.forEach((f) => {
    win.eval(fs.readFileSync(path.join(SRC, f), 'utf8'));
  });

  return {
    win,
    store,
    sent,
    host: () => win.document.getElementById('jr-radar-host'),
    /* 模拟另一个上下文（popup）改了开关：storage.onChanged 广播到本页 */
    fire(key, value) {
      store[key] = value;
      const changes = {};
      changes[key] = { newValue: value };
      changeHandlers.slice().forEach((fn) => fn(changes, 'local'));
    }
  };
}

(async function () {
  /* ---------- 1（续）. switch.js 读写 ---------- */
  const s1 = {};
  globalThis.chrome = {
    runtime: { lastError: null },
    storage: { local: makeArea(s1) }
  };
  check('空存储时默认启用', (await SW.get()) === true);
  await SW.set(false);
  check('set(false) 写入 jrEnabled', s1.jrEnabled === false, JSON.stringify(s1));
  check('写入后 get 读到停用', (await SW.get()) === false);
  await SW.set(true);
  check('set(true) 恢复', s1.jrEnabled === true && (await SW.get()) === true);

  let changeSeen = null;
  const off = SW.onChange(function (v) { changeSeen = v; });
  const handlers = globalThis.chrome.storage.onChanged;
  check('onChange 在无 onChanged 时安全降级', typeof off === 'function' && handlers === undefined);

  /* ---------- 2. 启用态：正常工作 ---------- */
  const p1 = makePage({});
  await wait(60);
  check('启用态：宿主已挂载', !!p1.host());

  await wait(1100);   // 首屏 run 由 ensureConfig().then → 900ms 防抖触发
  const sr = p1.host() && p1.host().shadowRoot;
  check('启用态：面板已渲染出岗位',
    !!(sr && sr.querySelector('.jr-panel')),
    sr ? sr.textContent.slice(0, 60) : '无 shadow');
  check('启用态：面板里是当前岗位',
    !!(sr && sr.textContent.indexOf('AI Infra') !== -1));
  check('启用态：抽到了 JD 正文并算出分数',
    !!(sr && /JD 来源/.test(sr.textContent)));

  const power = sr && sr.querySelector('[data-act="power"]');
  check('面板头部有电源键', !!power);

  /* ---------- 3. 点电源键：整块卸掉 ---------- */
  const before = p1.sent.length;
  power.dispatchEvent(new p1.win.MouseEvent('click', { bubbles: true }));

  await wait(30);
  check('点电源键：宿主从页面移除', p1.host() === null);
  check('点电源键：开关已写为停用', p1.store.jrEnabled === false, JSON.stringify(p1.store));

  await wait(600);
  check('停用后不再发出任何消息（含定时轮询与抽取）',
    p1.sent.length === before,
    '新增：' + p1.sent.slice(before).join(','));

  /* ---------- 4. 从外部重新启用 ---------- */
  p1.fire('jrEnabled', true);
  await wait(60);
  check('重新启用：宿主回来了', !!p1.host());
  check('重新启用：开关值同步', p1.store.jrEnabled === true);

  await wait(1100);
  const sr2 = p1.host() && p1.host().shadowRoot;
  check('重新启用：面板重新抽取并渲染（内部状态已归零）',
    !!(sr2 && sr2.querySelector('.jr-panel') && sr2.textContent.indexOf('AI Infra') !== -1),
    sr2 ? sr2.textContent.slice(0, 60) : '无 shadow');

  /* ---------- 5. 初始就是停用：零动作 ---------- */
  const p2 = makePage({ jrEnabled: false });
  await wait(400);
  check('初始停用：不在页面上建任何节点', p2.host() === null);
  check('初始停用：一条消息都不发（连配置都不取）',
    p2.sent.length === 0,
    p2.sent.join(','));

  /* 跨页同步：另一个标签页打开开关，这一页应当开始工作 */
  p2.fire('jrEnabled', true);
  await wait(60);
  check('停用中的页面收到启用广播后开始工作', !!p2.host());

  console.log('\n' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
})().catch((e) => {
  console.error('测试异常：', e);
  process.exit(1);
});
