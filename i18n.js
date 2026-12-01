// 中英切換。靜態文字寫在 data-en；程式裡的文字用 I18N.t(中文, 英文)。
// 語言順序：網址 ?lang=en 或 ?lang=zh，再來是上次選的，最後看瀏覽器語言。
(function () {
  var q = /[?&]lang=(en|zh)\b/.exec(location.search), saved = null;
  try { saved = localStorage.getItem('lang'); } catch (e) {}
  var lang = q ? q[1] : (saved === 'en' || saved === 'zh') ? saved : (/^zh/i.test(navigator.language || 'zh') ? 'zh' : 'en');
  if (q) { try { localStorage.setItem('lang', lang); } catch (e) {} }
  var listeners = [];

  function apply() {
    document.documentElement.lang = lang === 'en' ? 'en' : 'zh-Hant';
    Array.prototype.forEach.call(document.querySelectorAll('[data-en]'), function (el) {
      if (el.getAttribute('data-zh') == null) el.setAttribute('data-zh', el.innerHTML);
      el.innerHTML = lang === 'en' ? el.getAttribute('data-en') : el.getAttribute('data-zh');
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-en-label]'), function (el) {
      if (el.getAttribute('data-zh-label') == null) el.setAttribute('data-zh-label', el.getAttribute('aria-label') || '');
      el.setAttribute('aria-label', lang === 'en' ? el.getAttribute('data-en-label') : el.getAttribute('data-zh-label'));
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-lang-toggle]'), function (b) {
      b.textContent = lang === 'en' ? '中文' : 'English';
      b.setAttribute('aria-label', lang === 'en' ? '切換成中文' : 'Switch to English');
    });
    if (document.documentElement.getAttribute('data-title-en')) {
      if (!document.documentElement.getAttribute('data-title-zh')) document.documentElement.setAttribute('data-title-zh', document.title);
      document.title = document.documentElement.getAttribute(lang === 'en' ? 'data-title-en' : 'data-title-zh');
    }
  }

  window.I18N = {
    get lang() { return lang; },
    t: function (zh, en) { return lang === 'en' ? en : zh; },
    pick: function (o) { return o == null ? o : (typeof o === 'object' && 'zh' in o) ? o[lang] : o; },
    onChange: function (fn) { listeners.push(fn); },
    set: function (l) {
      lang = l === 'en' ? 'en' : 'zh';
      try { localStorage.setItem('lang', lang); } catch (e) {}
      apply(); listeners.forEach(function (fn) { fn(lang); });
    }
  };
  function init() {
    apply();
    Array.prototype.forEach.call(document.querySelectorAll('[data-lang-toggle]'), function (b) {
      b.addEventListener('click', function () { window.I18N.set(lang === 'en' ? 'zh' : 'en'); });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
