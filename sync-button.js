/* sync-button.js — 右下角悬浮「同步」按钮
 * 点一下立刻从云端拉一次最新清单（本机待上传的改动本就随改随传）。
 * 不改 app.js：利用页面已有的 visibilitychange 监听来触发 syncPull。
 */
(function(){
  "use strict";
  if(document.getElementById("btnSyncNow")) return;

  var st = document.createElement("style");
  st.textContent =
    "#btnSyncNow{position:fixed;right:16px;bottom:calc(18px + env(safe-area-inset-bottom));z-index:35;" +
    "width:56px;height:56px;border:0;border-radius:50%;cursor:pointer;" +
    "display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;" +
    "background:#B4553A;color:#fff;font-family:inherit;font-size:11px;line-height:1;" +
    "box-shadow:0 6px 18px rgba(120,80,60,.35);transition:transform .15s,opacity .15s;" +
    "-webkit-tap-highlight-color:transparent}" +
    "#btnSyncNow:active{transform:scale(.92)}" +
    "#btnSyncNow .ico{font-size:18px;display:block;line-height:1}" +
    "#btnSyncNow.spin .ico{animation:syncspin .8s linear infinite}" +
    "#btnSyncNow.busy{background:#8E6A54}" +
    "@keyframes syncspin{to{transform:rotate(360deg)}}" +
    "body.sheet-open #btnSyncNow{opacity:0;pointer-events:none}";
  document.head.appendChild(st);

  var btn = document.createElement("button");
  btn.type = "button";
  btn.id = "btnSyncNow";
  btn.setAttribute("aria-label", "立即同步");
  btn.title = "立即同步";
  btn.innerHTML = '<span class="ico">⟳</span><span class="txt">同步</span>';
  document.body.appendChild(btn);

  var txt = btn.querySelector(".txt");
  var timer = null;

  function label(s){ txt.textContent = s; }

  btn.addEventListener("click", function(){
    var box = document.getElementById("cloudStatus");
    var off = box && /未连接/.test(box.innerText || "");
    if(off){ label("未连接"); } else { label("同步中"); }
    btn.classList.add("spin", "busy");

    if(!off){
      /* app.js 里的 visibilitychange 监听会立即执行一次 syncPull */
      try { document.dispatchEvent(new Event("visibilitychange")); } catch(e){}
    }

    clearTimeout(timer);
    timer = setTimeout(function(){
      btn.classList.remove("spin", "busy");
      var b = document.getElementById("cloudStatus");
      var t = b && b.innerText ? b.innerText.replace(/\s+/g, " ") : "";
      if(off || /未连接/.test(t)){ label("未连接"); }
      else if(/失败|异常/.test(t)){ label("失败"); }
      else { label("已同步"); }
      setTimeout(function(){ label("同步"); }, 1400);
    }, 1200);
  });

  /* 设置抽屉打开时按钮让位 */
  var sheetEl = document.getElementById("sheet");
  if(sheetEl && window.MutationObserver){
    new MutationObserver(function(){
      document.body.classList.toggle("sheet-open", sheetEl.classList.contains("on"));
    }).observe(sheetEl, {attributes: true, attributeFilter: ["class"]});
  }
})();
