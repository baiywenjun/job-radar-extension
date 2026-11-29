/* 岗位雷达 · 侧栏面板（Shadow DOM 隔离，不受站点样式影响） */
(function (global) {
  'use strict';

  var U = global.JR_UTIL;

  var HOST_ID = 'jr-radar-host';

  /* 版本号优先取 manifest，避免出现「清单 0.2.0、面板 0.1.5」这种不一致。
     preview.html 不跑在扩展里，退回构建时常量；preview-smoke 会校验它与清单同步。 */
  var VERSION = (function () {
    try {
      if (global.chrome && global.chrome.runtime && global.chrome.runtime.getManifest) {
        return global.chrome.runtime.getManifest().version;
      }
    } catch (e) { /* 非扩展环境 */ }
    return '0.3.3';
  })();

  function brand() {
    return '<div class="jr-brand"><span class="jr-dot"></span>岗位雷达' +
      '<span class="jr-version">白橙版 v' + VERSION + '</span></div>';
  }

  /* 电源键：停用岗位雷达。title 里必须写清去哪儿再打开，
     否则面板一消失，用户就只剩"工具坏了"这一个解释。 */
  function powerBtn() {
    return '<button class="jr-icon power" data-act="power" title="停用岗位雷达（网页上的面板不再出现，可在扩展弹窗重新启用）" ' +
      'aria-label="停用岗位雷达">' +
      '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">' +
      '<path d="M6 1.4v4.1" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>' +
      '<path d="M3.15 3.2a4.15 4.15 0 1 0 5.7 0" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>' +
      '</svg></button>';
  }

  var CSS = `
:host{all:initial}
*{box-sizing:border-box}
.jr-panel{
  --ink:#38291e;--ink2:#68503b;--ink3:#8b755f;--line:#f1dac1;--soft:#faecdc;
  --good:#1c7a4c;--goodbg:#eaf6ee;--goodline:#c6e6d2;
  --bad:#a3362f;--badbg:#fcecea;--badline:#f0cdc8;
  --accent:#e86b0a;--accentbg:#fff0df;--accentline:#ffc88c;
  --warn:#8a5a12;--warnbg:#fdf3e2;--warnline:#eeddb8;
  font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;
  font-size:13px;line-height:1.55;color:var(--ink);
  width:344px;max-height:calc(100vh - 96px);
  display:flex;flex-direction:column;
  background:#fff;border:1px solid #edb36f;border-top:4px solid var(--accent);border-radius:12px;
  box-shadow:0 8px 32px rgba(112,55,9,.18),0 2px 6px rgba(112,55,9,.08);
  overflow:hidden;
}
.jr-head{display:flex;align-items:center;gap:8px;padding:10px 13px;background:linear-gradient(90deg,#fff2e3,#fffaf5);border-bottom:1px solid var(--line);flex:0 0 auto}
.jr-brand{display:flex;align-items:center;gap:7px;font-weight:700;font-size:13px;letter-spacing:.2px;color:#ab4600;white-space:nowrap}
.jr-version{font-size:10px;font-weight:700;letter-spacing:0;color:#a34400;background:#ffe2bd;border:1px solid #f9b56d;border-radius:999px;padding:1px 6px}
.jr-busy{font-size:10.5px;color:var(--accent);background:var(--accentbg);border:1px solid var(--accentline);
  padding:1px 6px;border-radius:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:80px}
.jr-dot{width:7px;height:7px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 3px var(--accentbg)}
.jr-head .jr-spacer{flex:1}
.jr-icon{border:1px solid var(--line);background:#fff;color:var(--ink3);width:24px;height:24px;
  border-radius:6px;cursor:pointer;font-size:13px;line-height:1;display:grid;place-items:center;padding:0}
.jr-icon:hover{border-color:var(--accent);color:var(--accent)}
/* 电源键是"让工具停下"的动作，悬停时用红色和右边的展开/收起区分开。
   图标用内联 SVG 而不是 ⏻ 字符：那个字形并非所有平台都有，
   缺字时会变成一个方块，反而比没有按钮更让人困惑。 */
.jr-icon.power:hover{border-color:var(--bad);color:var(--bad)}
.jr-icon svg{display:block}
.jr-body{overflow-y:auto;padding:13px;flex:1 1 auto;background:#fffdfb}
.jr-body::-webkit-scrollbar{width:7px}
.jr-body::-webkit-scrollbar-thumb{background:#edc79f;border-radius:4px}

.jr-score{display:flex;align-items:center;gap:13px;margin-bottom:11px}
.jr-ring{position:relative;width:64px;height:64px;border-radius:50%;flex:0 0 64px;
  background:conic-gradient(var(--c) calc(var(--p)*1%),#f6e7d6 0);display:grid;place-items:center}
.jr-ring::before{content:"";position:absolute;inset:6px;background:#fff;border-radius:50%}
.jr-ring b{position:relative;font-size:19px;font-weight:700;color:var(--c);font-variant-numeric:tabular-nums}
.jr-grade{font-size:15px;font-weight:700;margin-bottom:2px}
.jr-gdesc{font-size:11.5px;color:var(--ink3);line-height:1.45}

.jr-tags{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:12px}
.jr-tag{font-size:11px;padding:2px 7px;border-radius:5px;border:1px solid var(--line);
  background:#fff8ef;color:var(--ink2);white-space:nowrap}
.jr-tag.g{background:var(--goodbg);border-color:var(--goodline);color:var(--good)}
.jr-tag.b{background:var(--badbg);border-color:var(--badline);color:var(--bad)}
.jr-tag.w{background:var(--warnbg);border-color:var(--warnline);color:var(--warn)}
.jr-tag.n{background:var(--accentbg);border-color:var(--accentline);color:var(--accent)}

.jr-fields{border:1px solid var(--soft);border-radius:8px;overflow:hidden;margin-bottom:12px}
.jr-f{display:flex;gap:8px;padding:6px 9px;border-bottom:1px solid var(--soft);align-items:baseline}
.jr-f:nth-child(even){background:#fffaf4}
.jr-f:last-child{border-bottom:none}
.jr-f .k{flex:0 0 46px;color:var(--ink3);font-size:11px}
.jr-f .v{flex:1;min-width:0;font-size:12px;word-break:break-word}
.jr-f .s{flex:0 0 auto;font-size:10px;color:#9aa5b6;border:1px solid var(--soft);
  padding:0 4px;border-radius:3px;white-space:nowrap}
.jr-f .s.miss{color:var(--bad);border-color:var(--badline);background:var(--badbg)}
.jr-f .s.warn{color:var(--warn);border-color:var(--warnline);background:var(--warnbg)}
.jr-f .v.miss{color:#aab3c2}

.jr-sec{margin-bottom:11px}
.jr-sec h4{margin:0 0 5px;font-size:11.5px;color:var(--ink3);font-weight:600;letter-spacing:.2px}
.jr-chips{display:flex;flex-wrap:wrap;gap:4px}
.jr-chip{font-size:11px;padding:2px 6px;border-radius:4px;border:1px solid var(--line);
  background:#fff8ef;color:var(--ink2);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.jr-chip.g{background:var(--goodbg);border-color:var(--goodline);color:var(--good)}
.jr-chip.n{background:var(--accentbg);border-color:var(--accentline);color:var(--accent)}
.jr-chip.b{background:var(--badbg);border-color:var(--badline);color:var(--bad)}
.jr-chip.miss{background:#fbfbfd;border-color:#e5e9f2;color:#9aa5b6;border-style:dashed}
/* 未能核实的证据：标灰 + 虚线。不能用删除线——那看起来像"已排除"，
   而实际情况是"模型说了，但在 JD 里找不到依据"，两者含义差别很大。 */
.jr-chip.unv{background:#fbfbfd;border-color:#e5e9f2;color:#9aa5b6;border-style:dashed}
.jr-empty{font-size:11.5px;color:#aab3c2}

/* 流式进度：字符数除以经验值 600 封顶 92%，剩下的 8% 留给解析与落库。
   目的是让用户看到"在动"，不是精确进度条。 */
.jr-prog{height:3px;background:#f6e7d6;overflow:hidden}
.jr-prog i{display:block;height:100%;background:linear-gradient(90deg,#ffc88c,#e86b0a);transition:width .35s ease}

.jr-note{font-size:11px;color:var(--ink3);background:#fff8ef;border:1px solid var(--soft);
  border-radius:6px;padding:7px 9px;margin-bottom:11px;line-height:1.5}
.jr-note b{color:var(--ink2)}
.jr-note.warn{background:var(--warnbg);border-color:var(--warnline);color:var(--warn)}
.jr-note.bad{background:var(--badbg);border-color:var(--badline);color:var(--bad)}
/* 卡片内的按钮不吃 footer 的 flex:1，否则会被压成一条细线 */
.jr-note .jr-btn{display:block;width:100%;flex:none;margin-top:7px}
.jr-note code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:10.5px;
  background:rgba(0,0,0,.05);padding:0 3px;border-radius:3px}

.jr-std{display:flex;align-items:center;gap:7px;padding:6px 13px;background:#fff8ef;
  border-bottom:1px solid var(--line);font-size:11px;color:var(--ink3);flex:0 0 auto}
.jr-std .k{white-space:nowrap}
.jr-std select{flex:1;min-width:0;font-family:inherit;font-size:11.5px;color:var(--ink2);
  border:1px solid var(--line);background:#fff;border-radius:5px;padding:2px 4px;cursor:pointer}
.jr-std select:focus{outline:none;border-color:var(--accent)}
.jr-std .v{font-size:10px;color:#9aa5b6;white-space:nowrap}

.jr-foot{display:flex;gap:7px;padding:11px 13px;border-top:1px solid var(--soft);background:#fff6eb;flex:0 0 auto}
.jr-btn{flex:1;padding:8px 10px;border-radius:7px;border:1px solid var(--line);background:#fff;
  color:var(--ink2);font-size:12.5px;font-family:inherit;cursor:pointer;white-space:nowrap;transition:.12s}
.jr-btn:hover{border-color:var(--accent);color:var(--accent)}
.jr-btn.primary{background:var(--accent);border-color:var(--accent);color:#fff;font-weight:600}
.jr-btn.primary:hover{background:#bb5200;color:#fff}
.jr-btn:disabled{opacity:.65;cursor:default}
.jr-btn.done{background:var(--goodbg);border-color:var(--goodline);color:var(--good);font-weight:600}
.jr-mini{font-size:11px;color:var(--ink3);padding:0 13px 10px;background:#fff6eb}

/* 收起态：44×44 的方形图标，背景透明。
   用户收起的唯一动机是「别挡着我看正文」，所以这里不留白底、不留阴影，
   只在悬停时浮出一层浅底——否则收起后不过是换了一块新的遮挡物。
   图标本身带橙色描边与投影，保证在深色/浅色页面上都看得见。 */
.jr-fab{position:relative;width:44px;height:44px;border-radius:12px;display:grid;place-items:center;
  cursor:pointer;background:transparent;border:1px solid transparent;user-select:none;
  transition:background .16s,border-color .16s,box-shadow .16s,transform .12s}
.jr-fab:hover{background:rgba(255,255,255,.92);border-color:#f9c98f;
  box-shadow:0 4px 16px rgba(112,55,9,.16)}
/* 图标态不套 .jr-panel，拿不到那层 CSS 变量，所以焦点色写死成同一个橙。 */
.jr-fab:focus-visible{outline:2px solid #e86b0a;outline-offset:2px}
.jr-fab:active{transform:scale(.94)}
.jr-fab svg{display:block;filter:drop-shadow(0 1px 2px rgba(90,42,4,.42))}
/* 角标：判定中用脉动橙点表示「还在跑」，跑完换成档位色——
   收起状态下这是唯一还能传达结果的通道，所以颜色必须跟档位一致。
   11px 是下限：再小在白底/缩放页面上就分不出绿与棕了。 */
.jr-fab-dot{position:absolute;top:4px;right:4px;width:11px;height:11px;border-radius:50%;
  border:2px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.06)}
.jr-fab-dot.busy{animation:jrPulse 1.05s ease-in-out infinite}
/* 待处理（待确认外发 / 已达上限）：换成带「!」的琥珀点。
   这两个状态会静默卡住后续判定，收起时若不给信号，用户会以为工具坏了。 */
.jr-fab-dot.act{width:15px;height:15px;top:3px;right:3px;background:#e67700;color:#fff;
  font:700 10px/11px -apple-system,"PingFang SC",sans-serif;text-align:center;
  animation:jrPulse 1.6s ease-in-out infinite}
@keyframes jrPulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.4;transform:scale(.78)}}
`;

  var host = null;
  var shadow = null;
  var root = null;
  var mini = false;          // 收起为 44×44 方形图标
  var lastData = null;
  var handlers = {};
  var bound = false;
  var busyText = '';
  var noticeKey = '';   // 提示内容指纹：内容未变则不重绘，避免 DOM 监听抖动导致闪烁
  var noticeHtml = '';  // 提示态完整版 HTML：从图标展开时直接回填，不重跑指纹判断
  var userTouched = false;   // 用户手动切过收起态后，异步读到的旧偏好不再覆盖
  var prefLoaded = false;
  var MINI_KEY = 'panelMini';

  /* 收起后的图标：信号弧 + 圆点，用品牌橙描边，配 drop-shadow 保证在深色页面上也可见。
     图形占 30/44：再小会在 44 的方框里显得空，再大就贴边、失去「小方块」的分寸。 */
  var MINI_SVG =
    '<svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">' +
    '<circle cx="15" cy="15" r="2.7" fill="#e86b0a"/>' +
    '<path d="M15 3.4a11.6 11.6 0 0 1 11.6 11.6" fill="none" stroke="#e86b0a" stroke-width="2.6" stroke-linecap="round"/>' +
    '<path d="M15 8.6a6.4 6.4 0 0 1 6.4 6.4" fill="none" stroke="#f08a2c" stroke-width="2.4" stroke-linecap="round"/>' +
    '<path d="M15 26.6A11.6 11.6 0 0 1 3.4 15" fill="none" stroke="#f5b073" stroke-width="2.4" stroke-linecap="round" opacity=".72"/>' +
    '</svg>';

  function miniHtml() {
    var busy = false;
    var color = '';
    var needAct = '';
    var tip = '岗位雷达 · 点击展开';

    if (lastData) {
      var ev = lastData.ev || {};
      var j = lastData.judge || {};
      busy = !!busyText || j.status === 'running';
      color = gradeColor(ev.grade);

      /* 收起态会掩盖「等你操作」的状态，而这两个状态会卡住之后所有自动判定：
         不提示的话，用户只会看到面板不再出结论，以为工具坏了。 */
      if (j.status === 'disclosure') needAct = '待确认外发';
      else if (j.status === 'limited') needAct = (j.reason === 'cooldown' ? '限流冷却中' : '已达今日上限');

      tip = '岗位雷达 · ' + (ev.score != null ? ev.score + ' 分 ' : '') +
        (ev.gradeLabel || '') + (busy ? ' · 判定中…' : (needAct ? ' · ' + needAct : '')) +
        '（点击展开）';
    }

    /* 优先级：判定中 > 待处理 > 档位色。
       判定中只给脉动橙点，不叠档位色点——两个角标同时出现会让人
       误以为「结论已经到了，只是还在跑」。 */
    var dot;
    if (busy) {
      dot = '<span class="jr-fab-dot busy" style="background:#e86b0a"></span>';
    } else if (needAct) {
      dot = '<span class="jr-fab-dot act">!</span>';
    } else {
      dot = color ? '<span class="jr-fab-dot" style="background:' + color + '"></span>' : '';
    }

    return '<div class="jr-fab" data-act="toggle" role="button" tabindex="0" title="' +
      esc(tip) + '" aria-label="' + esc(tip) + '">' + MINI_SVG + dot + '</div>';
  }

  /* 三个入口（点按钮、偏好异步回读、外部 update）都走这里，
     避免任何一条渲染路径漏掉 mini 判断。 */
  function paint() {
    if (!root) return;
    if (mini) {
      root.innerHTML = miniHtml();
      return;
    }
    if (lastData) {
      render();
      return;
    }
    if (noticeHtml) root.innerHTML = noticeHtml;
  }

  function setMini(v) {
    mini = !!v;
    userTouched = true;
    saveMiniPref();
    paint();
  }

  /* 只是一个布尔值的界面偏好，直接落 storage.local，不为它开消息通道。
     这里不含岗位数据、不碰 Key——业务数据仍然一律交给 service worker。 */
  function saveMiniPref() {
    try {
      if (!global.chrome || !global.chrome.storage || !global.chrome.storage.local) return;
      var o = {};
      o[MINI_KEY] = mini;
      global.chrome.storage.local.set(o);
    } catch (e) { /* preview / 测试环境没有 storage */ }
  }

  function loadMiniPref() {
    if (prefLoaded) return;
    prefLoaded = true;
    try {
      if (!global.chrome || !global.chrome.storage || !global.chrome.storage.local) return;
      global.chrome.storage.local.get(MINI_KEY, function (r) {
        if (userTouched) return;       // 用户已经手动切过，不用旧值覆盖他的选择
        if (r && r[MINI_KEY] === true && !mini) {
          mini = true;
          paint();
        }
      });
    } catch (e) { /* 同上 */ }
  }

  function mount() {
    if (host && document.documentElement.contains(host)) return;
    // 宿主可能被页面 SPA 整体重绘移除。重建后 shadow 是新对象，
    // 必须重新绑定事件，否则所有按钮点击都会失效。
    if (host) bound = false;
    host = document.createElement('div');
    host.id = HOST_ID;
    host.style.cssText =
      'all:initial;position:fixed;top:88px;right:16px;z-index:2147483600;pointer-events:auto;display:none;';
    document.documentElement.appendChild(host);
    shadow = host.attachShadow({ mode: 'open' });
    var style = document.createElement('style');
    style.textContent = CSS;
    shadow.appendChild(style);
    root = document.createElement('div');
    shadow.appendChild(root);
    loadMiniPref();
  }

  function hide() {
    if (host) host.style.display = 'none';
  }

  /* 停用：把宿主整块摘掉，而不是 display:none。
     只隐藏的话，面板里的下拉、按钮、绑在 shadow 上的监听都还挂在页面里；
     用户点「停用」的意思是这一页别再管它，留着等于骗他。
     之后 show()/notice() 会重新 mount()，所以这里必须把引用一起清空。 */
  function unmount() {
    if (host && host.parentNode) {
      try { host.parentNode.removeChild(host); } catch (e) { /* 已被页面 SPA 移除 */ }
    }
    host = null;
    shadow = null;
    root = null;
    bound = false;
    lastData = null;
    busyText = '';
    noticeKey = '';
    noticeHtml = '';
    /* mini / prefLoaded 刻意不清：收起与否是界面偏好，与"是否启用"是两件事，
       停用再启用不该顺手抹掉用户之前的选择。 */
  }

  function show(data, h) {
    mount();
    handlers = h || handlers;
    lastData = data;
    busyText = '';
    noticeKey = '';
    host.style.display = 'block';
    render();
  }

  /* 切换岗位时的等待态：保留旧面板内容、只加一个小标签。
     SPA 详情替换存在「旧详情已清空、新详情未到」的空窗，
     此时隐藏面板会让用户以为插件失效。 */
  function setBusy(text) {
    busyText = text || '';
    if (!lastData) return;
    render();
  }

  /* 非岗位面板的两种状态：
     - tone = 'bad'：已展开详情但字段全部抽不到，多半是站点改版，需要诊断信息；
     - tone = 'info'：列表页 / 未选中岗位，属正常状态，只做轻提示，不摆出报错语气。
     内容未变时直接返回：列表页的 DOM 抖动很频繁，反复重绘会闪烁且清掉用户的折叠状态。 */
  function notice(title, lines, opts) {
    mount();
    opts = opts || {};
    if (opts.handlers) handlers = opts.handlers;
    var tone = opts.tone === 'info' ? 'info' : 'bad';
    var key = tone + '|' + title + '|' + (lines || []).join('|') + '|' + (opts.foot || '');
    if (key === noticeKey && lastData === null && host.style.display === 'block') return;
    noticeKey = key;

    host.style.display = 'block';
    lastData = null;
    busyText = '';
    var body = (lines || []).map(function (l) {
      return '<div class="jr-f"><span class="v">' + esc(l) + '</span></div>';
    }).join('');
    var head = tone === 'bad'
      ? '<div class="jr-note bad"><b>' + esc(title) + '</b></div>'
      : '<div class="jr-note"><b>' + esc(title) + '</b></div>';
    var foot = opts.foot
      ? '<div class="jr-note">' + esc(opts.foot) + '</div>'
      : '';

    /* 站点会拦截 F12，用户拿不到 class。所以把诊断做成一个按钮：
       点一下就把「插件看到了什么」复制到剪贴板，直接粘给维护者即可。 */
    var acts = tone === 'bad'
      ? '<button class="jr-btn primary" data-act="diag">复制诊断信息</button>' +
        '<button class="jr-btn" data-act="re-extract">重新抽取</button>'
      : '<button class="jr-btn" data-act="re-extract">重新抽取</button>' +
        '<button class="jr-btn" data-act="diag">复制诊断</button>';

    /* 提示态也要能从图标展开回来：这里把完整版存下来，
       展开时直接回填，不重跑上面的指纹判断（否则会被 early return 挡住）。 */
    noticeHtml =
      '<div class="jr-panel">' +
      '<div class="jr-head">' +
      brand() +
      '<div class="jr-spacer"></div>' +
      '<button class="jr-icon" data-act="re-extract" title="重新抽取">↻</button>' +
      '<button class="jr-icon" data-act="toggle" title="收起为图标">－</button>' +
      powerBtn() +
      '<button class="jr-icon" data-act="dismiss" title="关闭">×</button>' +
      '</div>' +
      '<div class="jr-body">' +
      head +
      '<div class="jr-sec"><h4>' + (tone === 'bad' ? '诊断信息' : '当前状态') +
      '</h4><div class="jr-fields">' + body + '</div></div>' +
      foot +
      '</div>' +
      '<div class="jr-foot">' + acts + '</div>' +
      '</div>';

    root.innerHTML = mini ? miniHtml() : noticeHtml;
  }

  function gradeColor(grade) {
    switch (grade) {
      case 'strong': return '#1c7a4c';
      case 'neutral': return '#e86b0a';
      case 'weak': return '#8a5a12';
      case 'poor': return '#a3362f';
      default: return '#77839a';
    }
  }

  function esc(s) {
    return U.escapeHtml(s);
  }

  function fieldRow(label, value, source, mono) {
    var miss = !value;
    var cls = source === '未取到' ? ' miss' : (source === '字形混淆' ? ' warn' : '');
    var srcBadge = source
      ? '<span class="s' + cls + '"' +
        (source === '字形混淆' ? ' title="站点用私有字符替换了数字，未能解码；已置空，不发给模型"' : '') +
        '>' + esc(source) + '</span>'
      : '';
    return (
      '<div class="jr-f">' +
      '<span class="k">' + esc(label) + '</span>' +
      '<span class="v' + (miss ? ' miss' : '') + '">' + (miss ? '未取到' : esc(value)) + '</span>' +
      srcBadge +
      '</div>'
    );
  }

  function fmtTokens(n) {
    var v = Number(n) || 0;
    return v >= 1000 ? (v / 1000).toFixed(1) + 'k' : String(v);
  }

  /* 单价没填时 cost 恒为 0，这里返回空串而不是「¥0.0000」：
     显示一个假的 0 元会让人以为真的不花钱。 */
  function fmtCost(v) {
    var n = Number(v);
    if (!isFinite(n) || n <= 0) return '';
    return n < 0.01 ? '¥' + n.toFixed(4) : '¥' + n.toFixed(3);
  }

  function fmtAgo(ms) {
    var m = Math.round((Number(ms) || 0) / 60000);
    if (m < 1) return '刚刚';
    if (m < 60) return m + ' 分钟前';
    var h = Math.round(m / 60);
    if (h < 24) return h + ' 小时前';
    return Math.round(h / 24) + ' 天前';
  }

  function fmtLeft(ms) {
    var m = Math.ceil((Number(ms) || 0) / 60000);
    return Math.max(1, m) + ' 分';
  }

  /* 底部必须说清"现在看到的结论是谁给的"。任何降级都要写明原因，
     否则用户会把本地词库的分数当成模型判断——这是本工具最容易误导人的地方。
     缓存命中要显式标「缓存」，否则用户会以为又花了一次钱。 */
  function judgeLabel(d) {
    var j = d.judge || {};
    if (j.status === 'running') {
      return '模型判定中…' + (j.chars ? ' 已收 ' + j.chars + ' 字' : '');
    }
    if (j.status === 'done') {
      if (j.cached) return '缓存 · ' + fmtAgo(j.cacheAgeMs);
      var parts = ['模型 ' + (j.model || '')];
      if (j.usage && j.usage.total) parts.push(fmtTokens(j.usage.total) + ' tokens');
      var c = fmtCost(j.cost);
      if (c) parts.push(c);
      if (j.ms) parts.push((j.ms / 1000).toFixed(1) + 's');
      return parts.join(' · ');
    }
    if (j.status === 'limited') {
      if (j.reason === 'cooldown') return '本地规则（限流冷却中，剩 ' + fmtLeft(j.remainMs) + '）';
      return '本地规则（今日已达上限 ' + (j.used || 0) + '/' + (j.limit || 0) + '）';
    }
    if (j.status === 'disclosure') return '本地规则（等待确认外发）';
    if (j.status === 'failed') {
      /* 底部是一行小字，失败原因可能带重试说明（很长）。
         截断到能看懂成因，细节留给「复制诊断」。 */
      var why = String(j.error || j.code || '未知');
      if (why.length > 42) why = why.slice(0, 42) + '…';
      return '本地规则（模型失败：' + why + '）';
    }
    if (j.status === 'off') return '本地规则（' + (j.error || '未配置模型 API') + '）';
    if (j.status === 'manual') return '本地规则（自动判定已关闭）';
    if (j.status === 'no-profile') return '本地规则（未设置判定标准）';
    return '本地规则';
  }

  /* 标准切换条：只有 ≥2 条标准时才出现，单标准用户不该看见一个只有一个选项的下拉 */
  function stdBar(d) {
    if (!d.profiles || d.profiles.length < 2) return '';
    var opts = d.profiles.map(function (p) {
      return '<option value="' + esc(p.id) + '"' +
        (p.id === d.activeProfileId ? ' selected' : '') + '>' +
        esc(p.name) + '</option>';
    }).join('');
    return '<div class="jr-std">' +
      '<span class="k">判定标准</span>' +
      '<select data-act="profile" title="切换后会自动重新判定">' + opts + '</select>' +
      (d.activeVersion ? '<span class="v">v' + esc(d.activeVersion) + '</span>' : '') +
      '</div>';
  }

  function render() {
    if (!lastData) return;
    var d = lastData;
    var f = d.fields;
    var ev = d.ev;
    var src = f.sources || {};
    var color = gradeColor(ev.grade);
    var modelMode = !!ev.modelMode;
    var j = d.judge || {};

    /* 模型给了 oneLine 就用它替换套话描述；没给（规则模式）保持原样 */
    var gdesc = (d.verdict && d.verdict.oneLine) ? d.verdict.oneLine : ev.gradeDesc;

    var tags = [];

    tags.push('<span class="jr-tag n">' + esc(ev.groupShort || '未归类') + '</span>');
    if (ev.flags.indexOf('outsourcing') >= 0) tags.push('<span class="jr-tag b">外包 / 派遣</span>');
    if (ev.flags.indexOf('training') >= 0) tags.push('<span class="jr-tag b">培训招生</span>');
    if (ev.flags.indexOf('shrinking') >= 0) tags.push('<span class="jr-tag b">收缩岗位</span>');
    if (ev.flags.indexOf('salaryMismatch') >= 0) tags.push('<span class="jr-tag w">薪资倒挂</span>');
    if (ev.flags.indexOf('modelPile') >= 0) tags.push('<span class="jr-tag w">模型名堆砌</span>');
    if (ev.flags.indexOf('participateOnly') >= 0) tags.push('<span class="jr-tag w">职责模糊</span>');
    if (d.staleDays >= 30) tags.push('<span class="jr-tag w">已挂牌 ' + d.staleDays + ' 天</span>');

    /* 模型模式下 chip 的 title 是原文引用，方便一眼核对是否真在 JD 里 */
    var strongChips = ev.strong.length
      ? ev.strong.map(function (x) {
          var cls = (x.type === 'nice' ? 'n' : 'g') + (x.unverified ? ' unv' : '');
          return '<span class="jr-chip ' + cls + '"' +
            (x.note ? ' title="' + esc(x.note) + '"' : '') + '>' + esc(x.term) + '</span>';
        }).join('')
      : '<span class="jr-empty">' + (modelMode ? '模型未给出支持证据' : '未命中具体技术栈词') + '</span>';

    var actionChips;
    if (modelMode) {
      /* 模型不产出「建设动作 / 工程指标」，这个区块改放它点出的未提及项 */
      actionChips = (ev.missing && ev.missing.length)
        ? ev.missing.map(function (m) {
            return '<span class="jr-chip miss" title="判定标准里有要求，但岗位原文没提">未提及 · ' +
              esc(m) + '</span>';
          }).join('')
        : '<span class="jr-empty">模型未指出遗漏项</span>';
    } else {
      actionChips = ''
        .concat(ev.actions.length ? ev.actions.map(function (x) { return '<span class="jr-chip n">' + esc(x.term) + '</span>'; }).join('') : '')
        .concat(ev.metrics.length ? ev.metrics.map(function (x) { return '<span class="jr-chip n">' + esc(x.term) + '</span>'; }).join('') : '');
      if (!actionChips) actionChips = '<span class="jr-empty">未命中建设动作或工程指标</span>';
    }

    /* 规则模式带权重数字，模型模式没有权重——空权重不能拼出两个空格 */
    var weakChips = ev.weak.length
      ? ev.weak.map(function (x) {
          var w = (typeof x.w === 'number' && x.w !== 0) ? ' ' + x.w : '';
          var cls = 'b' + (x.unverified ? ' unv' : '');
          return '<span class="jr-chip ' + cls + '"' +
            (x.note ? ' title="' + esc(x.note) + '"' : '') + '>' + esc(x.term) + w + '</span>';
        }).join('')
      : '<span class="jr-empty">' + (modelMode ? '模型未指出减分项' : '无减分项') + '</span>';

    if (ev.excludes && ev.excludes.length) {
      weakChips += ev.excludes.map(function (x) {
        return '<span class="jr-chip b">' + esc(x.term) + '（排除词）</span>';
      }).join('');
    }

    var notes = '';

    /* 外发确认：没同意过就不发请求，卡片直接摆在正文顶部。
       必须写明目标域名与「不脱敏」，否则用户不知道自己发出去的是什么。 */
    if (j.status === 'disclosure') {
      notes += '<div class="jr-note warn"><b>首次把岗位内容发给模型</b><br>' +
        '目标：<code>' + esc(j.origin || '未配置 baseURL') + '</code><br>' +
        '将发送：职位、公司、薪资、城市、经验，以及 JD 全文（' + (j.jdChars || 0) + ' 字）。<br>' +
        '<b>不脱敏</b>：原文里若有电话、邮箱等联系方式会一并发出。只发当前这一个岗位，不批量。<br>' +
        '<button class="jr-btn primary" data-act="accept-disclosure">同意并开始判定</button></div>';
    }

    if (j.status === 'limited') {
      notes += '<div class="jr-note warn"><b>' +
        (j.reason === 'cooldown' ? '刚触发限流，暂停自动判定' : '今日调用已达上限') + '</b>：' +
        (j.reason === 'cooldown'
          ? '约 ' + fmtLeft(j.remainMs) + ' 后恢复，期间不再自动请求，避免继续撞 429。'
          : '已调用 ' + (j.used || 0) + ' / ' + (j.limit || 0) + ' 次，可在设置里调高上限。') +
        '下面显示的是本地词库结果。</div>';
    }

    /* 证据核对失败要显眼：这是「模型可能编了原文」的唯一信号，
       藏在小字里等于没有。 */
    var ec = ev.evidenceCheck || d.evidenceCheck;
    if (ec && ec.checked > 0 && ec.rate < 0.5) {
      notes += '<div class="jr-note bad"><b>证据未能核实</b>：模型引用的 ' + ec.checked +
        ' 段原文里有 ' + (ec.checked - ec.passed) + ' 段在 JD 中找不到，置信度已下调。' +
        '灰色标签就是未能核实的条目，别只看分数。</div>';
    }

    if (ev.grade === 'insufficient') {
      notes += modelMode
        ? '<div class="jr-note warn"><b>模型判定为信息不足</b>：' +
          esc((d.verdict && d.verdict.oneLine) || '证据不足以支撑结论') +
          '。可以换一条判定标准，或确认 JD 是否完整。</div>'
        : '<div class="jr-note warn"><b>JD 仅 ' + ev.jdLength + ' 字</b>，抽取可能失败或岗位描述过短。证据不足不下结论，请确认页面是否加载完整，或点「重新抽取」。</div>';
    }
    if (ev.grade === 'irrelevant') {
      notes += '<div class="jr-note"><b>未命中任何目标族群词。</b>这可能是别类岗位（如通用后端、销售），本工具只对五类热门/紧缺岗位打分。</div>';
    }
    if (d.divergence) {
      notes += '<div class="jr-note warn"><b>规则与模型分歧</b>：本地词库判为「' +
        esc(d.divergence.rulesLabel) + '」，模型判为「' + esc(d.divergence.modelLabel) +
        '」，相差 ' + Math.abs(d.divergence.delta) + ' 级。别只看分数，翻证据再决定。</div>';
    }
    if (d.staleDays >= 30) {
      notes += '<div class="jr-note warn"><b>已连续挂牌 ' + d.staleDays + ' 天。</b>可能是高流动岗位持续招聘，也可能是僵尸岗；本项不扣分，仅供参考。</div>';
    }

    var savedLabel = d.saved
      ? '更新记录 · 第 ' + d.seenCount + ' 次'
      : '保存到本地库';

    /* 超限时把主按钮换成「手动放行一次」：这是用户唯一的出路，
       藏在正文里的链接不如直接放到手边。 */
    var mainBtn = j.status === 'limited'
      ? '<button class="jr-btn primary" data-act="force-judge">手动放行一次</button>'
      : '<button class="jr-btn ' + (d.saved ? 'done' : 'primary') + '" data-act="save">' +
        esc(savedLabel) + '</button>';

    /* 流式进度：按已收字符估算，封顶 92%，剩下留给解析与落库。
       关掉流式时没有字符数，给一个 8% 的起始宽度表示"已经发出去了"。 */
    var prog = j.status === 'running'
      ? '<div class="jr-prog"><i style="width:' +
        Math.max(8, Math.min(92, Math.round((j.chars || 0) / 6))) + '%"></i></div>'
      : '';

    var tStrong = modelMode
      ? '支持证据 · 模型给出「' + ev.strong.length + '」条'
      : '强信号 · 有预算的建设项目（' + ev.strong.length + '）';
    var tAction = modelMode ? '标准要求但原文未提及' : '建设动作 / 工程指标';
    var tWeak = modelMode ? '减分项 / 风险' : '减分项';

    var full =
      '<div class="jr-panel">' +
      '<div class="jr-head">' +
      brand() +
      (busyText ? '<span class="jr-busy">' + esc(busyText) + '</span>' : '') +
      '<div class="jr-spacer"></div>' +
      '<button class="jr-icon" data-act="re-extract" title="重新抽取">↻</button>' +
      '<button class="jr-icon" data-act="toggle" title="收起为方形图标">－</button>' +
      powerBtn() +
      '</div>' +
      stdBar(d) +
      prog +
      '<div class="jr-body">' +
      '<div class="jr-score">' +
      '<div class="jr-ring" style="--p:' + ev.score + ';--c:' + color + '"><b>' + ev.score + '</b></div>' +
      '<div><div class="jr-grade" style="color:' + color + '">' + esc(ev.gradeLabel) + '</div>' +
      '<div class="jr-gdesc">' + esc(gdesc) + '</div></div>' +
      '</div>' +
      '<div class="jr-tags">' + tags.join('') + '</div>' +
      '<div class="jr-fields">' +
      fieldRow('职位', f.jobTitle, src.jobTitle) +
      fieldRow('公司', f.company, src.company) +
      fieldRow('薪资', f.salaryText, src.salary) +
      fieldRow('城市', f.city, src.city) +
      fieldRow('经验', f.experienceText,
        f.experienceText ? (src.experience && src.experience !== '未取到' ? src.experience : '页面') : '未取到') +
      fieldRow('活跃', f.activeText, f.activeText ? '页面' : '未取到') +
      '</div>' +
      notes +
      '<div class="jr-sec"><h4>' + esc(tStrong) + '</h4><div class="jr-chips">' + strongChips + '</div></div>' +
      '<div class="jr-sec"><h4>' + esc(tAction) + '</h4><div class="jr-chips">' + actionChips + '</div></div>' +
      '<div class="jr-sec"><h4>' + esc(tWeak) + '</h4><div class="jr-chips">' + weakChips + '</div></div>' +
      '</div>' +
      '<div class="jr-foot">' +
      mainBtn +
      '<button class="jr-btn" data-act="copy">复制摘要</button>' +
      '<button class="jr-btn" data-act="diag">复制诊断</button>' +
      '</div>' +
      '<div class="jr-mini">JD 来源：' + esc(src.jd || '未取到') + ' · 共 ' + ev.jdLength +
      ' 字' + (f.dirty && f.dirty.ui ? '（已清理 ' + f.dirty.ui + ' 处页面控件）' : '') +
      ' · 判定：' + esc(judgeLabel(d)) + ' · 仅个人使用，不采集他人信息</div>' +
      '</div>';

    root.innerHTML = mini ? miniHtml() : full;
  }

  function bind() {
    // shadow 指向旧节点时（宿主被移除过）也要重建，不能只判断 !shadow
    if (!shadow || !host || !document.documentElement.contains(host)) mount();
    if (bound) return;
    bound = true;
    shadow.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
      if (!btn) return;
      var act = btn.getAttribute('data-act');
      if (act === 'toggle') {
        setMini(!mini);
      } else if (act === 'dismiss') {
        hide();
      } else if (act === 'power' && handlers.onPower) {
        handlers.onPower();
      } else if (act === 'save' && handlers.onSave) {
        handlers.onSave(lastData);
      } else if (act === 'copy' && handlers.onCopy) {
        handlers.onCopy(lastData, btn);
      } else if (act === 're-extract' && handlers.onReextract) {
        handlers.onReextract();
      } else if (act === 'force-judge' && handlers.onForceJudge) {
        handlers.onForceJudge(lastData);
      } else if (act === 'accept-disclosure' && handlers.onAcceptDisclosure) {
        handlers.onAcceptDisclosure(lastData);
      } else if (act === 'diag' && handlers.onDiag) {
        handlers.onDiag(btn);
      }
    });

    /* 标准下拉用 change 而不是 click：click 阶段拿不到用户最终选中的值 */
    shadow.addEventListener('change', function (e) {
      var el = e.target;
      if (!el || !el.getAttribute) return;
      if (el.getAttribute('data-act') !== 'profile') return;
      if (handlers.onSwitchProfile) handlers.onSwitchProfile(el.value);
    });

    /* 图标是 role=button + tabindex=0，键盘要能开；只处理 toggle，
       免得把下拉框的空格键吃掉。 */
    shadow.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var el = e.target;
      if (!el || !el.getAttribute || el.getAttribute('data-act') !== 'toggle') return;
      e.preventDefault();
      setMini(!mini);
    });
  }

  /* 只改数据再重绘，不重建宿主：切岗位时宿主被换掉会让面板闪一下，
     也会丢掉折叠状态。 */
  function update(mutator) {
    if (!lastData) return;
    if (typeof mutator === 'function') mutator(lastData);
    render();
  }

  function markSaved(record) {
    if (!lastData) return;
    lastData.saved = true;
    lastData.seenCount = record.seenCount || 1;
    lastData.staleDays = record.staleDays || 0;
    render();
  }

  global.JR_PANEL = {
    show: show,
    notice: notice,
    hide: hide,
    unmount: unmount,
    setBusy: setBusy,
    markSaved: markSaved,
    update: update,
    bind: bind,
    getData: function () { return lastData; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
