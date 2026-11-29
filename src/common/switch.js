/* 岗位雷达 · 启用 / 停用开关
 *
 * 为什么单独一个键、单独一个文件：
 *   1. 内容脚本要在页面加载的第一时间决定「要不要工作」，不能等消息往返；
 *   2. 内容脚本不能加载 settings.js（那里有 API Key 与完整配置），
 *      所以开关必须是独立的一个纯布尔键——内容脚本只读这一个键，不碰配置对象；
 *   3. popup、内容脚本、service worker 三处都要读它。键名写三遍必有一处写错，
 *      于是收敛到这里，谁也别再手写字符串。
 *
 * 缺省为「启用」：读失败（首次安装 / 权限异常 / preview 环境）一律当作要工作。
 * 反过来做的话，一次读取失败会让插件在所有站点上静默消失，用户无从排查。
 */
(function (global) {
  'use strict';

  var KEY = 'jrEnabled';

  function area() {
    try {
      if (global.chrome && global.chrome.storage && global.chrome.storage.local) {
        return global.chrome.storage.local;
      }
    } catch (e) { /* 非扩展环境 */ }
    return null;
  }

  function lastError() {
    try {
      return global.chrome && global.chrome.runtime && global.chrome.runtime.lastError;
    } catch (e) {
      return null;
    }
  }

  /* 只认显式的 false：undefined / null / 0 / 'false' 都不该被当成停用。
     这个函数是判定的唯一入口，别在别处写 `=== false`。 */
  function isOn(v) {
    return v !== false;
  }

  function get() {
    var a = area();
    if (!a) return Promise.resolve(true);
    return new Promise(function (resolve) {
      try {
        a.get(KEY, function (r) {
          if (lastError()) {
            resolve(true);
            return;
          }
          resolve(isOn(r && r[KEY]));
        });
      } catch (e) {
        resolve(true);
      }
    });
  }

  /* 失败必须 reject：调用方要能回滚界面上的开关位置。
     悄悄当作成功会让开关停在"已停用"而实际仍在跑，那是最坏的一种不一致。 */
  function set(on) {
    var v = isOn(on);
    var a = area();
    if (!a) return Promise.resolve(v);
    return new Promise(function (resolve, reject) {
      try {
        var o = {};
        o[KEY] = v;
        a.set(o, function () {
          var le = lastError();
          if (le) {
            reject(new Error(le.message || '写入开关失败'));
            return;
          }
          resolve(v);
        });
      } catch (e) {
        reject(e);
      }
    });
  }

  /* 跨上下文同步的唯一通道：popup 改了开关，已打开的招聘页面靠这个事件收起面板，
     不需要任何消息往返。返回取消函数，测试里用来拆桩。 */
  function onChange(fn) {
    if (typeof fn !== 'function') return function () {};
    var ev = null;
    try {
      if (global.chrome && global.chrome.storage && global.chrome.storage.onChanged) {
        ev = global.chrome.storage.onChanged;
      }
    } catch (e) { /* 非扩展环境 */ }
    if (!ev || !ev.addListener) return function () {};

    function handler(changes, areaName) {
      if (areaName && areaName !== 'local') return;
      if (!changes || !Object.prototype.hasOwnProperty.call(changes, KEY)) return;
      fn(isOn(changes[KEY] && changes[KEY].newValue));
    }

    ev.addListener(handler);
    return function () {
      try { ev.removeListener(handler); } catch (e) { /* 已卸载 */ }
    };
  }

  global.JR_SWITCH = {
    KEY: KEY,
    get: get,
    set: set,
    isOn: isOn,
    onChange: onChange
  };
})(typeof window !== 'undefined' ? window : globalThis);
