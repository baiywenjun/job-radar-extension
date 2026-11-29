/* 站点适配测试：node tests/adapters-test.js
 *
 * 智联招聘（zhaopin.com）与前程无忧（51job.com）是 0.3.1 新增的两站。
 *
 * 这里能验证三件事：
 *   1. 域名识别与「详情页 / 公司页 / 列表页」的边界——
 *      公司页被误判成详情页，会让插件在浏览公司主页时弹出岗位面板
 *   2. 选择器与抽取器对得上（用 jsdom 造结构，跑完整 extract）
 *   3. 来源字段对老记录的降级：0.3.0 之前没有 sourceHost，更早没有 platform，
 *      导出与检查器不能因此出现空列或瞎猜的站点名
 *
 * 不能验证的：选择器在真实登录页上是否命中。那必须在真站跑，
 * 清单见 docs/VERIFY-01-four-sites.md。两者不能互相替代——这一步只证明
 * 「假设结构成立时抽取链路是通的」。
 */
const { JSDOM } = require('jsdom');

require('../src/common/util.js');
require('../src/common/rules.js');
require('../src/common/sites.js');
require('../src/content/adapters.js');
require('../src/content/extract.js');

const S = globalThis.JR_SITES;
const A = globalThis.JR_ADAPTERS;
const E = globalThis.JR_EXTRACT;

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

function setup(html, url, title) {
  const dom = new JSDOM(html, { url, pretendToBeVisual: true });
  if (title) dom.window.document.title = title;
  global.document = dom.window.document;
  global.location = dom.window.location;
  return dom;
}

function adapterOf(url) {
  return A.getAdapter(new URL(url).hostname);
}

/* =================== 一、域名识别 =================== */
const HOST_CASES = [
  ['www.zhaopin.com', 'zhaopin'],
  ['jobs.zhaopin.com', 'zhaopin'],
  ['sou.zhaopin.com', 'zhaopin'],
  ['m.zhaopin.com', 'zhaopin'],
  ['jobs.51job.com', 'job51'],
  ['we.51job.com', 'job51'],
  ['www.51job.com', 'job51'],
  ['www.zhipin.com', 'zhipin'],
  ['www.liepin.com', 'liepin'],
  ['www.maimai.cn', 'maimai'],
  ['www.iguopin.com', 'iguopin']
];
HOST_CASES.forEach(function (c) {
  const got = S.byHost(c[0]);
  check('域名识别：' + c[0] + ' → ' + c[1], got && got.id === c[1], got && got.id);
});

check('域名识别：ezhaopin.com 这类仿冒域名不命中',
  S.byHost('ezhaopin.com') === null, String(S.byHost('ezhaopin.com')));
check('域名识别：51job.com.cn 不误命中',
  S.byHost('51job.com.cn') === null, String(S.byHost('51job.com.cn')));
check('域名识别：未知域名返回 null', S.byHost('example.com') === null);

/* =================== 二、详情页边界 =================== */
const ZP = adapterOf('https://www.zhaopin.com/');
const J51 = adapterOf('https://jobs.51job.com/');

const DETAIL_CASES = [
  /* [说明, adapter, url, 期望] */
  ['智联：/jobdetail/ 详情页', ZP, 'https://www.zhaopin.com/jobdetail/CCL1493312930J40521817516.htm', true],
  ['智联：旧版 /<ID>.htm', ZP, 'https://jobs.zhaopin.com/CC123456789J90250000000.htm', true],
  ['智联：公司主页不算详情', ZP, 'https://www.zhaopin.com/companydetail/CC123456789.htm', false],
  ['智联：城市列表页不算详情', ZP, 'https://www.zhaopin.com/shenzhen/', false],
  ['智联：首页不算详情', ZP, 'https://www.zhaopin.com/', false],
  ['51job：/城市/ID.html 是详情', J51, 'https://jobs.51job.com/shenzhen-nsq/123456789.html', true],
  ['51job：带跟踪参数仍是详情', J51, 'https://jobs.51job.com/shenzhen/123456789.html?s=sou_sou_soulb&t=0_0', true],
  ['51job：新版 SPA 详情', J51, 'https://we.51job.com/pc/jobdetail?jobId=123456789', true],
  ['51job：公司页不算详情', J51, 'https://jobs.51job.com/company/1234567.html', false],
  ['51job：/all/co 公司页不算详情', J51, 'https://jobs.51job.com/all/co1234567.html', false],
  ['51job：城市列表页不算详情', J51, 'https://jobs.51job.com/shenzhen/', false]
];
DETAIL_CASES.forEach(function (c) {
  check(c[0], A.isDetailPage(c[1], c[2]) === c[3], '实际 ' + A.isDetailPage(c[1], c[2]));
});

/* 这两站都有「左侧列表 + 右侧详情」或「点卡片才出详情」的形态，
   列表页 URL 不能被当成详情，否则会在没选岗位时报错。 */
check('智联搜索页不算列表页详情',
  A.isDetailPage(ZP, 'https://sou.zhaopin.com/?jl=765&kw=java') === false);
check('51job 搜索页不算详情',
  A.isDetailPage(J51, 'https://we.51job.com/pc/search?jobArea=040000&keyword=java') === false);

/* looksLikeListPage 目前只被测试调用，但如果哪天接到主链路，
   智联/51job 的详情路径不能被判成列表页。 */
['https://www.zhaopin.com/jobdetail/CCL1493312930J40521817516.htm',
  'https://jobs.51job.com/shenzhen-nsq/123456789.html'
].forEach(function (u) {
  check('列表页特征不误伤详情：' + u.split('/')[2],
    A.looksLikeListPage(u) === false);
});

/* =================== 三、真值一致性 =================== */
check('适配器数量与站点表一致',
  A.SITE_ADAPTERS.length === S.SITES.length,
  A.SITE_ADAPTERS.length + ' vs ' + S.SITES.length);

A.SITE_ADAPTERS.forEach(function (ad) {
  const site = S.byId(ad.id);
  check('适配器 ' + ad.id + ' 的名称取自站点表', !!site && ad.name === site.name,
    ad.name + ' vs ' + (site && site.name));
  check('适配器 ' + ad.id + ' 的域名规则取自站点表',
    !!site && ad.hostPattern === site.hostPattern);
  /* 直接读 site.short，不经过 shortOf 的回退：短名配漏时 shortOf 会退回全名，
     断言仍然绿，等于没测。猎聘/脉脉/国聘 的短名本来就等于全名，允许相等。 */
  check('适配器 ' + ad.id + ' 配了短名',
    !!site && typeof site.short === 'string' && site.short.length > 0,
    site && String(site.short));
});

/* 智联线上类名就是 .describtion（拼写错误），「修正」成 .description 会取不到正文。
   51job 老版正文容器是 .job_msg（下划线）。这两条是真实的踩坑点，写死防回归。 */
const zhaopinAd = S.byId('zhaopin');
const job51Ad = S.byId('job51');
check('智联 JD 选择器保留 .describtion 拼写',
  A.SITE_ADAPTERS[0] && true &&
  A.SITE_ADAPTERS.filter(function (a) { return a.id === 'zhaopin'; })[0]
    .selectors.jd.indexOf('.describtion') !== -1 &&
  A.SITE_ADAPTERS.filter(function (a) { return a.id === 'zhaopin'; })[0]
    .selectors.jd.indexOf('.describtion__detail-content') !== -1);
check('51job JD 选择器保留 .job_msg',
  A.SITE_ADAPTERS.filter(function (a) { return a.id === 'job51'; })[0]
    .selectors.jd.indexOf('.job_msg') !== -1);

/* =================== 四、来源字段降级 =================== */
const full = { platform: 'zhaopin', siteName: '智联招聘', sourceHost: 'www.zhaopin.com', url: 'https://www.zhaopin.com/jobdetail/x.htm' };
const d1 = S.describe(full);
check('来源：完整记录原样给出',
  d1.id === 'zhaopin' && d1.name === '智联招聘' && d1.host === 'www.zhaopin.com',
  JSON.stringify(d1));
check('来源：短名可用', d1.short === '智联', d1.short);

/* 0.3.0 之前的记录没有 sourceHost，但 url 里有 */
const d2 = S.describe({ platform: 'job51', siteName: '前程无忧', url: 'https://jobs.51job.com/shenzhen/123456789.html' });
check('来源：缺 sourceHost 时从 url 反解域名', d2.host === 'jobs.51job.com', d2.host);

/* 更早的记录连 platform 都没有，只有中文名 */
const d3 = S.describe({ siteName: '智联招聘', url: 'https://www.zhaopin.com/jobdetail/y.htm' });
check('来源：缺 platform 时按名称补回 id', d3.id === 'zhaopin', d3.id);

/* 名称带/不带空格都要能认 */
const d4 = S.describe({ siteName: 'BOSS直聘', url: 'https://www.zhipin.com/job_detail/a.html' });
check('来源：名称空格差异不影响识别', d4.id === 'zhipin', d4.id);

/* 只剩 url */
const d5 = S.describe({ url: 'https://we.51job.com/pc/jobdetail?jobId=1' });
check('来源：只有 url 也能给出域名', d5.host === 'we.51job.com', d5.host);

/* 什么都没有：不能抛错，也不能编一个站点名 */
let d6;
try {
  d6 = S.describe({});
} catch (e) {
  d6 = { id: 'THROW', name: '', host: '' };
}
check('来源：空记录不抛错且字段为空',
  d6.id === '' && d6.name === '' && d6.host === '', JSON.stringify(d6));

/* 未知站点：保留原值，不硬套到某个已知站 */
const d7 = S.describe({ platform: 'lagou', siteName: '拉勾', url: 'https://www.lagou.com/jobs/1.html' });
check('来源：未知站点保留原 id 与名称',
  d7.id === 'lagou' && d7.name === '拉勾' && d7.host === 'www.lagou.com',
  JSON.stringify(d7));

check('来源：label 拼接站点名与域名',
  S.label(full) === '智联招聘 · www.zhaopin.com', S.label(full));
check('来源：缺域名时 label 只给站点名',
  S.label({ platform: 'zhaopin' }) === '智联招聘', S.label({ platform: 'zhaopin' }));

/* =================== 五、智联抽取端到端 =================== */
const JD_BASE =
  '岗位职责：负责大模型应用在客户现场的端到端落地，包含需求调研、方案设计与验收交付。' +
  '基于 vLLM 与 SGLang 搭建私有化推理服务，完成 PD 分离与 KV Cache 优化，压降单位 Token 成本。' +
  '使用 LangGraph 编排多智能体流程，接入 MCP 工具调用与 RAG 检索链路，建设评测回归体系。' +
  '任职要求：3-5 年相关经验，本科及以上，熟悉 CUDA 与推理引擎二次开发，有从 0 到 1 上线经历。';

const zhaopinHtml = `
<div class="job-summary">
  <div class="summary-plane">
    <div class="summary-plane__title"><h1>AI 应用交付工程师</h1></div>
    <div class="summary-plane__salary">25-40K·14薪</div>
    <ul class="summary-plane__tags"><li>深圳</li><li>3-5年</li><li>本科</li></ul>
    <div class="company-info"><span class="company-info__name">深圳市智算科技有限公司</span></div>
  </div>
</div>
<div class="recruiter-info"><span class="active-time">今日活跃</span></div>
<div class="describtion">
  <div class="describtion__detail-content">
    <h3>岗位职责</h3>
    <p>${JD_BASE}</p>
  </div>
</div>`;

setup(zhaopinHtml, 'https://www.zhaopin.com/jobdetail/CCL1493312930J40521817516.htm',
  'AI应用交付工程师_深圳_25-40K-深圳市智算科技有限公司-智联招聘');
const fz = E.extract(adapterOf('https://www.zhaopin.com/jobdetail/CCL1493312930J40521817516.htm'));

check('智联：抽到记录', !!fz);
check('智联：职位名走选择器', fz && fz.jobTitle === 'AI 应用交付工程师', fz && fz.jobTitle);
check('智联：公司名走选择器', fz && /智算科技/.test(fz.company), fz && fz.company);
check('智联：薪资走选择器', fz && /25-40K/.test(fz.salaryText), fz && fz.salaryText);
check('智联：城市解析', fz && fz.city === '深圳', fz && fz.city);
check('智联：经验解析', fz && /3-5年/.test(fz.experienceText), fz && fz.experienceText);
check('智联：学历解析', fz && fz.educationText === '本科', fz && fz.educationText);
check('智联：JD 走选择器', fz && fz.sources.jd === '选择器', fz && fz.sources.jd);
check('智联：JD 长度足够判定', fz && fz.jdText.length > 200, fz && String(fz.jdText.length));
check('智联：平台 id 正确', fz && fz.platform === 'zhaopin', fz && fz.platform);
check('智联：站点名正确', fz && fz.siteName === '智联招聘', fz && fz.siteName);
check('智联：记下来源域名', fz && fz.sourceHost === 'www.zhaopin.com', fz && fz.sourceHost);
check('智联：正文不含页头字段', fz && fz.jdText.indexOf('25-40K') === -1, fz && fz.jdText.slice(0, 80));

/* =================== 六、51job 抽取端到端 =================== */
const job51Html = `
<div class="tHeader">
  <div class="cn">
    <h1 title="大模型应用工程师">大模型应用工程师</h1>
    <strong>30-50K·15薪</strong>
  </div>
  <div class="jtag"><span class="sp4">深圳</span><span class="sp4">3-5年</span><span class="sp4">本科</span></div>
</div>
<div class="cname"><a href="#">深圳市云智数据有限公司</a></div>
<div class="job_human"><span class="ihu">今日活跃</span></div>
<div class="bmsg job_msg">
  <h3>岗位职责</h3>
  <p>${JD_BASE}</p>
</div>`;

setup(job51Html, 'https://jobs.51job.com/shenzhen-nsq/123456789.html?s=sou_sou_soulb&t=0_0',
  '大模型应用工程师_深圳_30-50K-深圳市云智数据有限公司-前程无忧');
const f5 = E.extract(adapterOf('https://jobs.51job.com/shenzhen-nsq/123456789.html'));

check('51job：抽到记录', !!f5);
check('51job：职位名走选择器', f5 && f5.jobTitle === '大模型应用工程师', f5 && f5.jobTitle);
check('51job：公司名走选择器', f5 && /云智数据/.test(f5.company), f5 && f5.company);
check('51job：薪资走选择器', f5 && /30-50K/.test(f5.salaryText), f5 && f5.salaryText);
check('51job：城市解析', f5 && f5.city === '深圳', f5 && f5.city);
check('51job：经验解析', f5 && /3-5年/.test(f5.experienceText), f5 && f5.experienceText);
check('51job：JD 走选择器', f5 && f5.sources.jd === '选择器', f5 && f5.sources.jd);
check('51job：JD 长度足够判定', f5 && f5.jdText.length > 200, f5 && String(f5.jdText.length));
check('51job：平台 id 正确', f5 && f5.platform === 'job51', f5 && f5.platform);
check('51job：站点名正确', f5 && f5.siteName === '前程无忧', f5 && f5.siteName);
check('51job：记下子域而非主域', f5 && f5.sourceHost === 'jobs.51job.com', f5 && f5.sourceHost);

/* 两个站点的 key 不能撞：makeKey 含 platform，同名同薪也要区分 */
const R = globalThis.JR_RULES;
const k1 = R.makeKey('zhaopin', '某公司', '大模型工程师', '20-30K');
const k2 = R.makeKey('job51', '某公司', '大模型工程师', '20-30K');
check('不同站点的同岗位 key 不同', k1 !== k2, k1 + ' / ' + k2);

/* =================== 七、选择器失效时的降级 =================== */
/* 只保留语义结构，类名全换成不会命中的：应靠 JD 锚点 + 启发式拿到正文，
   而不是整条记录变空。 */
const brokenHtml = `
<div class="unknown-wrap">
  <h1>FDE 交付工程师</h1>
  <div class="xx-salary">18-28K</div>
  <div class="xx-tags">深圳 3-5年 本科</div>
  <div class="xx-company">某某技术有限公司</div>
  <div class="xx-body">
    <h3>岗位职责</h3>
    <p>${JD_BASE}</p>
  </div>
</div>`;
setup(brokenHtml, 'https://www.zhaopin.com/jobdetail/CCL0000000000J00000000001.htm',
  'FDE 交付工程师_深圳_18-28K-某某技术有限公司-智联招聘');
const fb = E.extract(adapterOf('https://www.zhaopin.com/jobdetail/CCL0000000000J00000000001.htm'));
check('选择器失效：仍能通过启发式拿到正文',
  fb && fb.jdText.length > 200 && fb.sources.jd !== '选择器',
  fb && (fb.sources.jd + ' / ' + fb.jdText.length));
check('选择器失效：仍标记来源为 zhaopin', fb && fb.platform === 'zhaopin', fb && fb.platform);

console.log('\n结果：通过 ' + pass + ' / 失败 ' + fail);
process.exit(fail ? 1 : 0);
