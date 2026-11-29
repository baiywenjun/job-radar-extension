/* 岗位雷达 · 站点适配层
 * 招聘平台的前端类名经常改版，所以这里的每条字段都配了多个候选选择器，
 * 全部失败时由 extract.js 走「页面标题解析 → 文本启发」两级兜底，
 * 并在面板上标出每个字段的抽取来源，便于人工校准。
 */
(function (global) {
  'use strict';

  /* 站点 id / 名称 / 域名识别统一从 JR_SITES 取，这里只负责「怎么从 DOM 里读」。
     两处各写一份的结果是导出写 zhaopin、面板写智联招聘，对不上账。 */
  var S = global.JR_SITES;
  if (!S) throw new Error('JR_SITES 未加载：sites.js 必须排在 adapters.js 之前');

  var SITE_ADAPTERS = [
    {
      id: 'zhipin',
      name: S.nameOf('zhipin'),
      hostPattern: S.hostOf('zhipin'),
      // 只认标准的 /job_detail/ 详情路径；/web/geek/jobs 是搜索结果页，不能算详情
      detailPattern: /\/job_detail\/|job_detail\.html/,
      selectors: {
        jobTitle: [
          '.job-detail-header .job-detail-info .job-name',
          '.job-banner .name h1',
          '.job-primary .name h1',
          '.job-banner h1',
          'h1.job-name',
          '.job-title .name',
          '.job-detail-box .name'
        ],
        company: [
          '.job-banner .company-info a.company-name',
          '.company-info .company-name',
          '.sider-company .company-name',
          '.job-banner .company-info',
          '.company-name'
        ],
        salary: [
          '.job-detail-header .job-detail-info .job-salary',
          '.job-banner .salary',
          '.job-primary .salary',
          '.job-detail-box .salary',
          '.salary'
        ],
        meta: [
          '.job-detail-header .tag-list',
          '.job-banner .info-primary p',
          '.job-primary .job-limit',
          '.job-banner .info-primary',
          '.job-primary .job-location'
        ],
        active: [
          '.job-boss-info .boss-active-time',
          '.boss-info .boss-active-time',
          '.job-boss-info .boss-name',
          '.job-boss-info'
        ],
        jd: [
          '.job-sec-text',
          '.job-detail-section .text',
          '.detail-content .job-sec-text',
          '.job-detail .job-sec-text',
          '.job-detail-section'
        ]
      }
    },
    {
      id: 'liepin',
      name: S.nameOf('liepin'),
      hostPattern: S.hostOf('liepin'),
      // /job/1234567.shtml 是详情；/zhaopin/ 是搜索列表页，不能算详情
      detailPattern: /\/job\/[a-z0-9]+|\/a\/[a-z0-9]+/i,
      selectors: {
        jobTitle: [
          '.job-title-box .name',
          '.name-box .name',
          '.job-detail-box .name',
          '.title-info h1',
          'h1'
        ],
        company: [
          '.company-info .name',
          '.company-name',
          '.company-box .name',
          '.job-company-name'
        ],
        salary: [
          '.job-salary',
          '.salary',
          '.job-title-box .salary',
          '.name-box .salary'
        ],
        meta: [
          '.job-qualifications',
          '.job-requirements',
          '.condition-list',
          '.job-title-box .condition'
        ],
        active: [
          '.recruiter-info .active-time',
          '.contact-info .active',
          '.recruiter-info'
        ],
        jd: [
          '.job-description',
          '.job-intro-container',
          '.paragraph',
          '.job-detail-content',
          '.detail-content'
        ]
      }
    },
    {
      id: 'maimai',
      name: S.nameOf('maimai'),
      hostPattern: S.hostOf('maimai'),
      detailPattern: /\/job\/[a-z0-9_-]{6,}|\/jobinfo\/|\/jobs\/[a-z0-9_-]{6,}/i,
      selectors: {
        jobTitle: [
          '.job-title',
          '.job-detail-title',
          '[class*="jobDetail"] h1',
          '[class*="job-detail"] h1',
          'h1'
        ],
        company: [
          '.company-name',
          '.job-company-name',
          '[class*="companyName"]',
          '[class*="company-name"]'
        ],
        salary: [
          '.job-salary',
          '.salary',
          '[class*="salary"]'
        ],
        meta: [
          '.job-tags',
          '.job-info',
          '[class*="jobTags"]',
          '[class*="job-info"]'
        ],
        active: [
          '.recruiter-active',
          '.active-time',
          '[class*="activeTime"]'
        ],
        jd: [
          '.job-description',
          '.job-desc',
          '[class*="jobDescription"]',
          '[class*="job-desc"]',
          '.detail-content'
        ]
      }
    },
    {
      id: 'iguopin',
      name: S.nameOf('iguopin'),
      hostPattern: S.hostOf('iguopin'),
      // 详情形如 /job/detail?id=xxx、/position/12345；/job/list 是列表页
      detailPattern: /\/job\/detail|\/position\/detail|\/job\/\d+|\/position\/\d+|\/recruit\/detail/i,
      selectors: {
        jobTitle: [
          '.job-name',
          '.position-name',
          '.job-title',
          '.detail-title',
          'h1'
        ],
        company: [
          '.company-name',
          '.unit-name',
          '.employer-name',
          '[class*="companyName"]'
        ],
        salary: [
          '.salary',
          '.job-salary',
          '.pay',
          '[class*="salary"]'
        ],
        meta: [
          '.job-require',
          '.job-condition',
          '.job-info',
          '.position-info'
        ],
        active: [
          '.publish-time',
          '.update-time',
          '.release-time'
        ],
        jd: [
          '.job-desc',
          '.job-description',
          '.position-desc',
          '.detail-content',
          '.content'
        ]
      }
    },
    {
      /* 智联招聘
       * 详情：https://www.zhaopin.com/jobdetail/CCL…J….htm
       * 旧版：https://jobs.zhaopin.com/<ID>.htm
       * 公司页：/companydetail/… 与 /company/… 必须排除，否则在公司主页也会弹面板。
       *
       * 类名注意 `.describtion` 不是笔误：智联线上就是这个名字（describe 的错误拼写），
       * 「修正」成 .description 会直接取不到 JD。
       */
      id: 'zhaopin',
      name: S.nameOf('zhaopin'),
      hostPattern: S.hostOf('zhaopin'),
      detailPattern: /\/jobdetail\/|^\/[A-Za-z0-9]{6,}\.htm/i,
      selectors: {
        jobTitle: [
          '.summary-plane__title h1',
          '.summary-plane__title',
          '.job-summary__title h1',
          '.job-summary__title',
          '.job-summary h1',
          '.job-detail-title h1',
          'h1.job-name',
          '.job-name',
          '.position-title',
          'h1'
        ],
        company: [
          '.company-info__name',
          '.company-info__title',
          '.company__title',
          '.company-info .company-name',
          '.company-name',
          '.company-title',
          '[class*="companyName"]',
          '[class*="company-name"]'
        ],
        salary: [
          '.summary-plane__salary',
          '.job-summary__salary',
          '.job-salary',
          '.salary',
          '[class*="salary"]'
        ],
        meta: [
          '.summary-plane__tags',
          '.job-summary__tags',
          '.job-tags',
          '.job-detail__tags',
          '[class*="summary-plane__tag"]'
        ],
        active: [
          '.recruiter-info__active',
          '.recruiter-info .active-time',
          '.recruiter-info',
          '.active-time',
          '[class*="activeTime"]'
        ],
        jd: [
          '.describtion__detail-content',
          '.describtion',
          '.job-detail-content',
          '.job-describtion',
          '.job-detail__content',
          '.detail-content',
          '[class*="detail-content"]'
        ]
      }
    },
    {
      /* 前程无忧（51job）
       * 详情：https://jobs.51job.com/<城市>/<ID>.html
       * 新版：https://we.51job.com/pc/jobdetail?jobId=<ID>
       * 公司页：/company/<ID>.html、/all/co<ID>.html 必须排除。
       *
       * 老版正文容器就叫 `.job_msg`（带下划线），新版是 BEM 风格，
       * 两套都留着：用户从搜索结果点进来可能落在任意一版。
       */
      id: 'job51',
      name: S.nameOf('job51'),
      hostPattern: S.hostOf('job51'),
      detailPattern: /\/(?!company\/)[a-z0-9_-]+\/\d{6,}\.html|\/jobdetail/i,
      selectors: {
        jobTitle: [
          '.tHeader .cn h1',
          '.cn h1',
          'h1[title]',
          '.job-title',
          '[class*="jobTitle"]',
          'h1'
        ],
        company: [
          '.cname a',
          '.cname',
          '.com_msg a',
          '.company-name',
          '.company-title',
          '[class*="companyName"]',
          '[class*="company-name"]'
        ],
        salary: [
          '.tHeader .cn strong',
          '.cn strong',
          '.job_msg .tobold',
          '.tobold',
          '.salary',
          '[class*="salary"]'
        ],
        meta: [
          '.jtag',
          '.tHeader .jtag',
          '.job-tags',
          '.job-tag',
          '.tag-list',
          '[class*="jtag"]'
        ],
        active: [
          '.job_human .ihu',
          '.job_human',
          '.push-time',
          '.active-time',
          '[class*="activeTime"]'
        ],
        jd: [
          '.bmsg.job_msg',
          '.job_msg',
          'div[class*="job_msg"]',
          '.job-desc',
          '.job-description',
          '[class*="jobDesc"]',
          '[class*="job-description"]',
          '.job-detail-content'
        ]
      }
    }
  ];

  function getAdapter(hostname) {
    for (var i = 0; i < SITE_ADAPTERS.length; i++) {
      if (SITE_ADAPTERS[i].hostPattern.test(hostname)) return SITE_ADAPTERS[i];
    }
    return null;
  }

  function isDetailPage(adapter, url) {
    if (!adapter) return false;
    try {
      var u = new URL(url);
      return adapter.detailPattern.test(u.pathname + u.search);
    } catch (e) {
      return false;
    }
  }

  /* 招聘平台列表页常见的「非详情页」特征，用于避免在搜索页误注入面板 */
  var LIST_PAGE_HINTS = /\/(web\/geek\/jobs|job\/list|jobslist|zhaopin|jobs|search|list)(\/|\?|$)/i;

  function looksLikeListPage(url) {
    try {
      var u = new URL(url);
      return LIST_PAGE_HINTS.test(u.pathname);
    } catch (e) {
      return false;
    }
  }

  global.JR_ADAPTERS = {
    SITE_ADAPTERS: SITE_ADAPTERS,
    getAdapter: getAdapter,
    isDetailPage: isDetailPage,
    looksLikeListPage: looksLikeListPage
  };
})(typeof window !== 'undefined' ? window : globalThis);
