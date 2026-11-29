/* 岗位雷达 · 站点身份表
 *
 * 这里是「这条数据来自哪个站点」的唯一真值：内容脚本的域名识别、弹窗的导出列、
 * 检查器的来源行全部读同一份，避免出现「面板写智联招聘、导出写 zhaopin」这类漂移。
 *
 * 选择器不在这张表里——它们只在 adapters.js，因为那是内容脚本专用的东西，
 * 弹窗与 service worker 都没有 DOM 可查。
 */
(function (global) {
  'use strict';

  var SITES = [
    {
      id: 'zhipin',
      name: 'BOSS 直聘',
      short: 'BOSS',
      hostPattern: /(^|\.)zhipin\.com$/i
    },
    {
      id: 'liepin',
      name: '猎聘',
      short: '猎聘',
      hostPattern: /(^|\.)liepin\.com$/i
    },
    {
      id: 'maimai',
      name: '脉脉',
      short: '脉脉',
      hostPattern: /(^|\.)maimai\.cn$/i
    },
    {
      id: 'iguopin',
      name: '国聘',
      short: '国聘',
      hostPattern: /(^|\.)iguopin\.com$/i
    },
    {
      /* 详情在 www.zhaopin.com/jobdetail/…，旧版在 jobs.zhaopin.com/<ID>.htm，
         搜索在 sou.zhaopin.com（只带 query，没有详情路径） */
      id: 'zhaopin',
      name: '智联招聘',
      short: '智联',
      hostPattern: /(^|\.)zhaopin\.com$/i
    },
    {
      /* 详情在 jobs.51job.com/<城市>/<ID>.html，新版在 we.51job.com/pc/jobdetail */
      id: 'job51',
      name: '前程无忧',
      short: '无忧',
      hostPattern: /(^|\.)51job\.com$/i
    }
  ];

  /* 名称比较要容忍空格与大小写差异：历史记录里存过「BOSS直聘」和「BOSS 直聘」两种。 */
  function norm(s) {
    return String(s == null ? '' : s).replace(/\s+/g, '').toLowerCase();
  }

  function byId(id) {
    var want = norm(id);
    if (!want) return null;
    for (var i = 0; i < SITES.length; i++) {
      if (SITES[i].id === id) return SITES[i];
    }
    for (var j = 0; j < SITES.length; j++) {
      if (norm(SITES[j].id) === want) return SITES[j];
    }
    return null;
  }

  function byName(name) {
    var want = norm(name);
    if (!want) return null;
    for (var i = 0; i < SITES.length; i++) {
      if (norm(SITES[i].name) === want) return SITES[i];
    }
    return null;
  }

  function byHost(hostname) {
    var host = String(hostname || '');
    if (!host) return null;
    for (var i = 0; i < SITES.length; i++) {
      if (SITES[i].hostPattern.test(host)) return SITES[i];
    }
    return null;
  }

  function nameOf(id) {
    var s = byId(id);
    return s ? s.name : '';
  }

  /* 列表里只放两三个字的短名：岗位库一屏七八行，全名会把职位名挤掉。 */
  function shortOf(id) {
    var s = byId(id);
    return s ? (s.short || s.name) : '';
  }

  function hostOf(id) {
    var s = byId(id);
    return s ? s.hostPattern : null;
  }

  function hostFromUrl(url) {
    try {
      return new URL(String(url || '')).hostname || '';
    } catch (e) {
      return '';
    }
  }

  /* 从一条岗位记录里还原「来源」三元组。
   *
   * 老记录（0.3.0 之前）可能只有 siteName 没有 platform，也可能两者都没有、
   * 只剩 url。三种情况都要能给出一个可读的来源，否则导出表里会出现空列，
   * 用户就无法回答「这条是从哪个站来的」——而这正是溯源的全部意义。
   * 拿不准时宁可留空，也不要按 url 猜一个可能错的站点名。 */
  function describe(job) {
    job = job || {};
    var site = byId(job.platform) || byName(job.siteName);
    var host = job.sourceHost || hostFromUrl(job.url);
    return {
      id: site ? site.id : (job.platform || ''),
      name: site ? site.name : (job.siteName || ''),
      short: site ? (site.short || site.name) : (job.siteName || ''),
      host: host
    };
  }

  /* 人类可读的一行，如「智联招聘 · www.zhaopin.com」；缺域名时只给站点名。 */
  function label(job) {
    var d = describe(job);
    if (d.name && d.host) return d.name + ' · ' + d.host;
    return d.name || d.host || '';
  }

  global.JR_SITES = {
    SITES: SITES,
    byId: byId,
    byName: byName,
    byHost: byHost,
    nameOf: nameOf,
    shortOf: shortOf,
    hostOf: hostOf,
    hostFromUrl: hostFromUrl,
    describe: describe,
    label: label
  };
})(typeof window !== 'undefined' ? window : globalThis);
