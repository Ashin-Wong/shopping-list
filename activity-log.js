/* activity-log.js — 折叠式「更新 / 同步日志」
 * 左下角一颗小胶囊，点开显示最近的改动记录：时间 · 谁 · 做了什么。
 * 数据存在 Supabase 里 list_id='log' 的独立行，不混进采购清单（不影响计数）。
 */
(function(){
  "use strict";
  if(document.getElementById("logPill")) return;

  var SB = "https://lpadnvotvikynrysojbm.supabase.co";
  var KEY = "sb_publishable_bEo8gp_H5Cn5z2P8ZVku8g_Z58HNmKX";
  var LS_KEY = "party_cloud_v1";
  var ACTOR_KEY = "party_actor";

  var cloud = {url: SB, key: KEY};
  try {
    var cc = JSON.parse(localStorage.getItem(LS_KEY) || "{}");
    if(cc.off){ cloud.url = ""; cloud.key = ""; }
    else { cloud.url = cc.url || SB; cloud.key = cc.key || KEY; }
  } catch(e){}
  function ready(){ return !!(cloud.url && cloud.key); }
  function url(p){ return cloud.url.replace(/\/+$/, "") + "/rest/v1/" + p; }
  function headers(extra){
    var h = {"apikey": cloud.key, "Authorization": "Bearer " + cloud.key, "Content-Type": "application/json"};
    if(extra){ for(var k in extra) h[k] = extra[k]; }
    return h;
  }

  var actor = "";
  try { actor = localStorage.getItem(ACTOR_KEY) || ""; } catch(e){}
  if(!actor) actor = "本机";

  var st = document.createElement("style");
  st.textContent =
    "#logPill{position:fixed;left:16px;bottom:calc(18px + env(safe-area-inset-bottom));z-index:35;" +
    "height:44px;padding:0 14px;border:0;border-radius:22px;cursor:pointer;display:flex;align-items:center;gap:6px;" +
    "background:rgba(255,252,247,.92);color:#8A6B57;font-family:inherit;font-size:12px;line-height:1;" +
    "box-shadow:0 4px 14px rgba(120,90,70,.18);border:1px solid rgba(180,140,115,.28);" +
    "-webkit-tap-highlight-color:transparent;backdrop-filter:blur(6px)}" +
    "#logPill b{font-weight:600}" +
    "body.sheet-open #logPill,body.sheet-open #logPanel{opacity:0;pointer-events:none}" +
    "#logPanel{position:fixed;left:12px;right:12px;bottom:calc(70px + env(safe-area-inset-bottom));z-index:34;" +
    "max-height:46vh;display:none;flex-direction:column;background:#FFFDFA;border:1px solid rgba(180,140,115,.3);" +
    "border-radius:14px;box-shadow:0 10px 30px rgba(110,80,60,.18);overflow:hidden;transition:opacity .15s}" +
    "#logPanel.on{display:flex}" +
    "#logPanel .lp-head{display:flex;align-items:center;gap:8px;padding:9px 12px;border-bottom:1px solid rgba(180,140,115,.2);" +
    "font-size:12px;color:#8A6B57;background:#FBF6EF}" +
    "#logPanel .lp-head b{font-weight:600;color:#6E5343}" +
    "#logPanel .lp-who{flex:1;display:flex;align-items:center;gap:4px;justify-content:flex-end}" +
    "#logPanel .lp-who input{width:66px;border:1px solid rgba(180,140,115,.35);border-radius:7px;background:#fff;" +
    "font:inherit;font-size:12px;color:#6E5343;padding:3px 6px;text-align:center;outline:none}" +
    "#logPanel .lp-body{overflow:auto;-webkit-overflow-scrolling:touch;padding:4px 0}" +
    "#logPanel .lp-row{display:flex;gap:8px;padding:7px 12px;font-size:12px;color:#6E5343;line-height:1.45;border-bottom:1px dashed rgba(180,140,115,.16)}" +
    "#logPanel .lp-row:last-child{border-bottom:0}" +
    "#logPanel .lp-time{color:#B0A093;flex:none;font-variant-numeric:tabular-nums}" +
    "#logPanel .lp-txt{flex:1;word-break:break-all}" +
    "#logPanel .lp-who-tag{flex:none;color:#B4553A;font-weight:600}" +
    "#logPanel .lp-empty{padding:14px 12px;font-size:12px;color:#B0A093}" +
    "#logPanel .lp-foot{padding:7px 12px;border-top:1px solid rgba(180,140,115,.2);background:#FBF6EF;font-size:11px;color:#B0A093;text-align:right}";
  document.head.appendChild(st);

  var pill = document.createElement("button");
  pill.type = "button";
  pill.id = "logPill";
  pill.innerHTML = '<span>📋</span><b>日志</b>';
  document.body.appendChild(pill);

  var panel = document.createElement("div");
  panel.id = "logPanel";
  panel.innerHTML =
    '<div class="lp-head"><b>更新 / 同步日志</b>' +
      '<span class="lp-who">我是 <input id="logWho" maxlength="8" placeholder="你的名字"></span>' +
    '</div><div class="lp-body" id="logBody"><div class="lp-empty">加载中…</div></div>' +
    '<div class="lp-foot" id="logFoot"></div>';
  document.body.appendChild(panel);

  var whoInput = panel.querySelector("#logWho");
  whoInput.value = actor;
  whoInput.addEventListener("change", function(){
    actor = (whoInput.value || "").trim() || "本机";
    whoInput.value = actor;
    try { localStorage.setItem(ACTOR_KEY, actor); } catch(e){}
  });

  var writeQueue = [];
  var writing = false;

  function writeLog(txt){
    if(!ready() || !txt) return;
    writeQueue.push({who: actor, txt: txt, t: Date.now()});
    flush();
  }
  function flush(){
    if(writing || !writeQueue.length) return;
    writing = true;
    var e = writeQueue.shift();
    var row = {
      id: "lg" + e.t.toString(36) + Math.random().toString(36).slice(2, 6),
      list_id: "log", cat: "log",
      name: JSON.stringify({who: e.who, txt: e.txt}),
      buyer: "", done: false, done_at: 0,
      updated_at: new Date(e.t).toISOString()
    };
    fetch(url("shopping_items"), {
      method: "POST",
      headers: headers({"Prefer": "resolution=ignore-duplicates,return=minimal"}),
      body: JSON.stringify([row])
    }).then(function(){ return fetchText(); }).catch(function(){}).then(function(){
      writing = false;
      flush();
    });
  }

  var bodyEl = panel.querySelector("#logBody");
  var footEl = panel.querySelector("#logFoot");
  var reading = false;

  function hhmmss(iso){
    var d = new Date(iso);
    if(isNaN(d.getTime())) return "--:--";
    function p(n){ return (n < 10 ? "0" : "") + n; }
    var now = new Date();
    var sameDay = d.toDateString() === now.toDateString();
    return (sameDay ? "" : (d.getMonth() + 1) + "/" + d.getDate() + " ") + p(d.getHours()) + ":" + p(d.getMinutes());
  }

  function esc(s){
    return String(s).replace(/[&<>"]/g, function(c){
      return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];
    });
  }

  function fetchText(){
    if(!ready()) return Promise.resolve(render([], "未连接云端，日志只在联网时可用"));
    if(reading) return Promise.resolve();
    reading = true;
    return fetch(url("shopping_items?list_id=eq.log&select=id,name,updated_at&order=updated_at.desc&limit=40"), {headers: headers()})
      .then(function(r){ if(!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function(rows){ reading = false; render(rows, ""); })
      .catch(function(e){ reading = false; render([], "读取失败：" + e.message); });
  }

  function render(rows, note){
    if(!rows.length){
      bodyEl.innerHTML = '<div class="lp-empty">' + esc(note || "还没有记录，改点东西试试") + "</div>";
    } else {
      bodyEl.innerHTML = rows.map(function(r){
        var m = {};
        try { m = JSON.parse(r.name); } catch(e){}
        var who = m.who || "某人";
        return '<div class="lp-row"><span class="lp-time">' + hhmmss(r.updated_at) + "</span>" +
          '<span class="lp-who-tag">' + esc(who) + "</span>" +
          '<span class="lp-txt">' + esc(m.txt || "") + "</span></div>";
      }).join("");
    }
    footEl.textContent = "更新于 " + hhmmss(new Date().toISOString()) + " · 只显示最近 40 条";
  }

  var timer = null;
  pill.addEventListener("click", function(){
    var on = panel.classList.toggle("on");
    if(on){
      fetchText();
      clearInterval(timer);
      timer = setInterval(function(){ if(panel.classList.contains("on") && !document.hidden) fetchText(); }, 15000);
    } else {
      clearInterval(timer);
    }
  });

  var listEl = document.getElementById("list");
  if(!listEl) return;

  function rowName(li){
    var inp = li && li.querySelector(".name");
    return inp ? (inp.value || "").trim() : "";
  }

  listEl.addEventListener("focusin", function(e){
    var inp = e.target;
    if(inp && inp.classList && inp.classList.contains("name")) inp.dataset.old = inp.value;
  }, true);

  listEl.addEventListener("change", function(e){
    var t = e.target;
    if(!t || !t.classList) return;
    var li = t.closest(".item");
    if(!li) return;

    if(t.classList.contains("name")){
      var oldV = (t.dataset.old || "").trim();
      var newV = (t.value || "").trim();
      if(oldV === newV) return;
      if(!newV){ writeLog("清空了「" + oldV + "」的名称"); return; }
      writeLog(oldV ? "把「" + oldV + "」改名「" + newV + "」" : "新增「" + newV + "」");
    } else if(t.classList.contains("buyer-sel")){
      var nm = rowName(li);
      if(!nm) return;
      writeLog(t.value ? "把「" + nm + "」的采购人改成 " + t.value : "把「" + nm + "」的采购人清空");
    }
  });

  listEl.addEventListener("click", function(e){
    var t = e.target.closest ? e.target.closest("button.check, button.del, button.add-row") : null;
    if(!t) return;

    if(t.classList.contains("add-row")){
      var sec = t.closest("section.sec");
      var cn = sec ? sec.querySelector(".sec-name") : null;
      writeLog("在「" + (cn ? cn.textContent.trim() : "") + "」新增了一条");
      return;
    }

    var li = t.closest(".item");
    if(!li) return;
    var name = rowName(li) || "未命名条目";

    if(t.classList.contains("del")){
      writeLog("删除了「" + name + "」");
      return;
    }
    setTimeout(function(){
      var done = li.classList.contains("done");
      writeLog((done ? "勾选买了「" : "取消勾选「") + name + "」");
    }, 60);
  }, true);

  var pInput = document.getElementById("pInput");
  if(pInput){
    var pOld = pInput.value;
    pInput.addEventListener("change", function(){
      if(pInput.value !== pOld){
        writeLog("把聚餐人数改成 " + pInput.value + " 人");
        pOld = pInput.value;
      }
    });
  }
  var btnAddPerson = document.getElementById("btnAddPerson");
  if(btnAddPerson){
    btnAddPerson.addEventListener("click", function(){
      var inp = document.getElementById("newPerson");
      var v = inp ? (inp.value || "").trim() : "";
      if(v) writeLog("新增采购人「" + v + "」");
    }, true);
  }
})();
