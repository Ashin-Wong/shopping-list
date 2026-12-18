(function(){
  "use strict";

  var LS_KEY = "party_shopping_v2_beefpot";

  var CATS = [
    {key:"soup",  name:"汤底",      emoji:"🍲", add:"添加汤底食材"},
    {key:"meat",  name:"肉类",      emoji:"🥩", add:"添加肉类"},
    {key:"veg",   name:"菜类",      emoji:"🥬", add:"添加蔬菜"},
    {key:"sea",   name:"海鲜类",    emoji:"🦐", add:"添加海鲜"},
    {key:"misc",  name:"材料 / 杂项", emoji:"🧂", add:"添加材料或杂项"},
    {key:"snack", name:"零食 / 其他", emoji:"🍿", add:"添加零食或其他"}
  ];

  var DEFAULT_ITEMS = [
    ["soup","牛杂"],
    ["soup","白萝卜"],
    ["soup","玉米"],
    ["soup","马蹄"],
    ["soup","牛骨"],
    ["soup","南姜"],
    ["soup","白胡椒粒"],

    ["meat","牛胸油"],
    ["meat","五花趾"],
    ["meat","吊龙"],
    ["meat","匙柄"],
    ["meat","嫩肉"],
    ["meat","牛肉丸"],

    ["veg","西洋菜"],
    ["veg","娃娃菜"],
    ["veg","生菜"],
    ["veg","响铃卷"],
    ["veg","金针菇"],

    ["sea","沙虾"],
    ["sea","虾滑"],
    ["sea","花甲"],
    ["sea","脆肉鲩鱼片"],

    ["misc","沙茶酱"],
    ["misc","普宁豆酱"],
    ["misc","芝麻酱"],
    ["misc","生抽"],
    ["misc","鱼露"],
    ["misc","蒜头"],
    ["misc","小米辣"],
    ["misc","香菜"],
    ["misc","食用油"],
    ["misc","盐"],
    ["misc","冰糖"],
    ["misc","电磁炉"],
    ["misc","火锅锅具"],
    ["misc","漏勺"],
    ["misc","汤勺"],
    ["misc","一次性碗筷"],
    ["misc","一次性手套"],
    ["misc","抽纸"],
    ["misc","垃圾袋"],
    ["misc","冰块"],

    ["snack","可乐"],
    ["snack","雪碧"],
    ["snack","啤酒"],
    ["snack","西瓜"],
    ["snack","葡萄"]
  ];

  function uid(){ return Math.random().toString(36).slice(2,9); }
  function catOk(k){ for(var i=0;i<CATS.length;i++){ if(CATS[i].key===k) return true; } return false; }

  function buildDefault(){
    return {
      date: "2026-12-20",
      people: ["兜兜","普洱"],
      settings: {people: 8, hideDone: false, showSpec: true, compact: false},
      items: DEFAULT_ITEMS.map(function(r){
        return {id:uid(), cat:r[0], name:r[1], buyer:"", done:false, doneAt:0};
      })
    };
  }

  var DEF_SETTINGS = {people: 8, hideDone: false, showSpec: true, compact: false};

  function normalize(d){
    var s = {date:(d&&d.date)||"2026-12-20", people:[], items:[], settings:{}, metaT:(d && +d.metaT) || 0};
    s.settings = {
      people: (d && d.settings && +d.settings.people > 0) ? Math.min(60, Math.round(+d.settings.people)) : DEF_SETTINGS.people,
      hideDone: !!(d && d.settings && d.settings.hideDone),
      showSpec: (d && d.settings && d.settings.showSpec === false) ? false : true,
      compact: !!(d && d.settings && d.settings.compact)
    };
    if(d && Array.isArray(d.people)) s.people = d.people.filter(function(p){return typeof p==="string" && p.trim();});
    if(!s.people.length) s.people = ["兜兜","普洱"];
    (d && Array.isArray(d.items) ? d.items : []).forEach(function(it){
      if(!it || !it.name) return;
      /* 汤底食材统一归入「汤底」分类（含旧数据迁移） */
      var cat = catOk(it.cat) ? it.cat : "misc";
      if(/^(牛杂|白萝卜|玉米|马蹄|牛骨|南姜|白胡椒)/.test(String(it.name))) cat = "soup";
      /* 饮料零食水果归入「零食 / 其他」 */
      if(/^(可乐|雪碧|啤酒|西瓜|葡萄|饮料|水果|零食)/.test(String(it.name))) cat = "snack";
      s.items.push({
        id: it.id || uid(),
        cat: cat,
        name: String(it.name),
        buyer: it.buyer ? String(it.buyer) : "",
        done: !!it.done,
        doneAt: it.done ? (+it.doneAt || 0) : 0
      });
    });
    return s;
  }

  /* ---- base64 编解码（支持中文） ---- */
  function toB64(str){
    var bytes = new TextEncoder().encode(str), bin = "";
    for(var i=0;i<bytes.length;i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  function fromB64(b64){
    var bin = atob(b64), bytes = new Uint8Array(bin.length);
    for(var i=0;i<bin.length;i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function readHash(){
    var m = location.hash.match(/^#d=(.+)$/);
    if(!m) return null;
    try { return JSON.parse(fromB64(decodeURIComponent(m[1]))); } catch(e){ return null; }
  }

  /* ---- 状态 ---- */
  var state;
  var hashData = readHash();
  if(hashData){ state = normalize(hashData); }
  else {
    var raw = null;
    try { raw = localStorage.getItem(LS_KEY); } catch(e){}
    if(raw){ try { state = normalize(JSON.parse(raw)); } catch(e){ state = buildDefault(); } }
    else { state = buildDefault(); }
  }

  var filter = "all", query = "";

  /* ================= 云端同步（Supabase REST） ================= */
  var CLOUD_KEY = "party_cloud_v1";
  var LIST_ID = "party";
  /* 预置的云端配置：清空浏览器数据后仍会自动连上 */
  var DEFAULT_CLOUD = {
    url: "https://lpadnvotvikynrysojbm.supabase.co",
    key: "sb_publishable_bEo8gp_H5Cn5z2P8ZVku8g_Z58HNmKX"
  };
  var cloud = {url:"", key:""};
  try {
    var cc = JSON.parse(localStorage.getItem(CLOUD_KEY) || "{}");
    if(cc.off){ cloud.url = ""; cloud.key = ""; }
    else {
      cloud.url = cc.url || DEFAULT_CLOUD.url;
      cloud.key = cc.key || DEFAULT_CLOUD.key;
    }
  } catch(e){
    cloud.url = DEFAULT_CLOUD.url;
    cloud.key = DEFAULT_CLOUD.key;
  }

  var syncedIds = {};
  var cloudSeeded = false;
  var pushTimers = {};
  var pendingIds = {};
  var pulling = false;

  /* 人数/日期/采购人名单也同步：存成一行特殊记录，id 固定 __meta */
  var META_ID = "__meta";
  var metaTimer = null;

  function cloudReady(){ return !!(cloud.url && cloud.key); }
  function sbUrl(p){ return cloud.url.replace(/\/+$/, "") + "/rest/v1/" + p; }
  function sbHeaders(extra){
    var h = {"apikey": cloud.key, "Authorization": "Bearer " + cloud.key, "Content-Type": "application/json"};
    if(extra){ for(var k in extra){ h[k] = extra[k]; } }
    return h;
  }
  function rowOf(it){
    return {
      id: it.id, list_id: LIST_ID, cat: it.cat, name: it.name,
      buyer: it.buyer || "", done: !!it.done, done_at: it.doneAt || 0,
      updated_at: new Date().toISOString()
    };
  }
  function metaOf(){
    return {date: state.date, people: state.people, settings: state.settings, t: state.metaT || 0};
  }
  function metaRow(){
    return {
      id: META_ID, list_id: LIST_ID, cat: "meta", name: JSON.stringify(metaOf()),
      buyer: "", done: false, done_at: 0, updated_at: new Date().toISOString()
    };
  }
  function pushMeta(){
    if(!cloudReady()) return Promise.resolve();
    return fetch(sbUrl("shopping_items"), {
      method: "POST",
      headers: sbHeaders({"Prefer": "resolution=merge-duplicates,return=minimal"}),
      body: JSON.stringify([metaRow()])
    }).then(function(r){ return r.text(); }).catch(function(e){ syncFail(e); });
  }
  function queueMeta(){
    if(!cloudReady()) return;
    state.metaT = Date.now();
    clearTimeout(metaTimer);
    metaTimer = setTimeout(pushMeta, 800);
  }
  function applyMeta(m){
    if(!m || !m.t) return;
    if(+m.t <= (state.metaT || 0)) return;
    state.metaT = +m.t;
    if(m.date) state.date = m.date;
    if(Array.isArray(m.people)){
      var ps = m.people.filter(function(p){ return typeof p === "string" && p.trim(); });
      if(ps.length) state.people = ps;
    }
    if(m.settings){
      state.settings = {
        people: +m.settings.people > 0 ? Math.min(60, Math.round(+m.settings.people)) : state.settings.people,
        hideDone: !!m.settings.hideDone,
        showSpec: true,
        compact: !!m.settings.compact
      };
    }
    dateInput.value = state.date || "";
    syncSettingsUI();
    render();
    save();
  }
  function hhmm(){
    var d = new Date();
    function p(n){ return (n < 10 ? "0" : "") + n; }
    return p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds());
  }
  function setCloudStatus(state, text){
    if(state === "ok") text = text + " · " + hhmm();
    var box = document.getElementById("cloudStatus");
    var dot = document.getElementById("syncDot");
    if(box){
      box.className = "cloud-status" + (state ? " " + state : "");
      box.querySelector("span").textContent = text;
    }
    if(dot){
      dot.className = (state === "ok" || state === "err") ? state : "";
      dot.textContent = cloudReady() ? (state === "ok" ? "☁ 已同步" : state === "err" ? "☁ 同步异常" : state === "busy" ? "☁ 同步中" : "☁ 未同步") : "";
    }
  }
  function syncFail(e){
    setCloudStatus("err", "同步失败 · " + (e && e.message ? e.message : "网络异常"));
  }

  /* 单条上行 */
  function queuePush(it){
    if(!cloudReady() || !it.name.trim()) return;
    pendingIds[it.id] = 1;
    clearTimeout(pushTimers[it.id]);
    pushTimers[it.id] = setTimeout(function(){ pushItem(it.id); }, 500);
  }
  function pushItem(id){
    var it = state.items.filter(function(x){ return x.id === id; })[0];
    if(!it || !cloudReady()){ delete pendingIds[id]; return; }
    setCloudStatus("busy", "同步中…");
    fetch(sbUrl("shopping_items"), {
      method: "POST",
      headers: sbHeaders({"Prefer": "resolution=merge-duplicates,return=minimal"}),
      body: JSON.stringify([rowOf(it)])
    }).then(function(r){
      if(!r.ok) throw new Error("HTTP " + r.status);
      delete pendingIds[id]; syncedIds[id] = 1;
      return r.text();
    }).then(function(){ setCloudStatus("ok", "已同步"); })
      .catch(function(e){ delete pendingIds[id]; syncFail(e); });
  }
  function pushAll(){
    var rows = liveItems().map(rowOf);
    if(!rows.length) return Promise.resolve();
    return fetch(sbUrl("shopping_items"), {
      method: "POST",
      headers: sbHeaders({"Prefer": "resolution=merge-duplicates,return=minimal"}),
      body: JSON.stringify(rows)
    }).then(function(r){
      if(!r.ok) throw new Error("HTTP " + r.status);
      rows.forEach(function(r2){ syncedIds[r2.id] = 1; });
      return r.text();
    });
  }
  function pushDelete(id){
    if(!cloudReady()) return;
    delete syncedIds[id]; delete pendingIds[id];
    fetch(sbUrl("shopping_items?id=eq." + encodeURIComponent(id)), {
      method: "DELETE", headers: sbHeaders()
    }).then(function(r){
      if(!r.ok) throw new Error("HTTP " + r.status);
      return r.text();
    }).then(function(){ setCloudStatus("ok", "已同步"); })
      .catch(syncFail);
  }
  function wipeCloud(){
    if(!cloudReady()) return Promise.resolve();
    return fetch(sbUrl("shopping_items?list_id=eq." + LIST_ID), {
      method: "DELETE", headers: sbHeaders()
    }).then(function(r){
      if(!r.ok) throw new Error("HTTP " + r.status);
      syncedIds = {};
      return r.text();
    });
  }

  /* 下拉合并 */
  function mergeRemote(rows){
    if(!cloudReady()) return;
    if(document.activeElement && listEl.contains(document.activeElement)) return;
    for(var pid in pendingIds){ if(pendingIds[pid]) return; }

    var remote = {}, changed = false;
    rows.forEach(function(r){
      if(!r.name) return;
      remote[r.id] = 1;
      var local = null;
      for(var i=0;i<state.items.length;i++){ if(state.items[i].id === r.id){ local = state.items[i]; break; } }
      var cat = catOk(r.cat) ? r.cat : "misc";
      if(!local){
        state.items.push({id:r.id, cat:cat, name:r.name, buyer:r.buyer||"", done:!!r.done, doneAt:+r.done_at||0});
        syncedIds[r.id] = 1;
        changed = true;
      } else if(local.name !== r.name || local.cat !== cat || (local.buyer||"") !== (r.buyer||"") || !!local.done !== !!r.done){
        local.name = r.name; local.cat = cat; local.buyer = r.buyer || "";
        local.done = !!r.done; local.doneAt = +r.done_at || 0;
        syncedIds[r.id] = 1;
        changed = true;
      } else {
        syncedIds[r.id] = 1;
      }
    });

    /* 别处删除的条目同步移除 */
    if(cloudSeeded){
      var drop = [];
      for(var id in syncedIds){
        if(!remote[id] && !pendingIds[id]) drop.push(id);
      }
      if(drop.length){
        state.items = state.items.filter(function(x){ return drop.indexOf(x.id) === -1; });
        drop.forEach(function(id){ delete syncedIds[id]; });
        changed = true;
      }
    }

    if(changed){
      render(); refresh(); save();
      toast("清单已自动同步更新");
    }
  }
  function syncPull(){
    if(!cloudReady() || pulling) return;
    pulling = true;
    fetch(sbUrl("shopping_items?list_id=eq." + LIST_ID + "&select=*"), {headers: sbHeaders()})
      .then(function(r){
        if(!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function(rows){
        pulling = false;
        cloudSeeded = true;
        var meta = null, list = [];
        rows.forEach(function(r){ if(r.id === META_ID){ meta = r; } else { list.push(r); } });
        if(meta){ try { applyMeta(JSON.parse(meta.name)); } catch(e){} }
        mergeRemote(list);
        setCloudStatus("ok", "已同步 · " + list.length + " 项");
      })
      .catch(function(e){ pulling = false; syncFail(e); });
  }
  function connectCloud(){
    if(!cloudReady()){ setCloudStatus("", "未连接 · 数据只在本机"); return; }
    setCloudStatus("busy", "连接中…");
    fetch(sbUrl("shopping_items?list_id=eq." + LIST_ID + "&select=*"), {headers: sbHeaders()})
      .then(function(r){
        if(r.ok) return r.json();
        return r.text().then(function(t){
          var msg = "HTTP " + r.status;
          if(r.status === 404) msg = "表 shopping_items 不存在，请先执行建表 SQL";
          else if(r.status === 401 || r.status === 403) msg = "密钥无权限，请检查 anon key 与建表策略";
          else if(t) msg = msg + " · " + t.slice(0, 60);
          throw new Error(msg);
        });
      })
      .then(function(rows){
        var meta = null, list = [];
        rows.forEach(function(r){ if(r.id === META_ID){ meta = r; } else { list.push(r); } });
        if(meta){ try { applyMeta(JSON.parse(meta.name)); } catch(e){} }
        if(list.length){
          state.items = list.filter(function(r){ return r.name; }).map(function(r){
            return {id:r.id, cat:catOk(r.cat)?r.cat:"misc", name:r.name, buyer:r.buyer||"", done:!!r.done, doneAt:+r.done_at||0};
          });
          list.forEach(function(r){ syncedIds[r.id] = 1; });
          cloudSeeded = true;
          render(); refresh(); save();
          setCloudStatus("ok", "已同步 · " + list.length + " 项");
          toast("已连接云端，加载 " + list.length + " 项");
          if(!meta){ state.metaT = Date.now(); pushMeta(); }
        } else {
          return pushAll().then(function(){
            if(!meta) return pushMeta();
          }).then(function(){
            cloudSeeded = true;
            setCloudStatus("ok", "已同步 · " + liveItems().length + " 项");
            toast("已连接云端，本机清单已上传");
          });
        }
      })
      .catch(function(e){ syncFail(e); toast("连接失败：" + e.message); });
  }

  var listEl   = document.getElementById("list");
  var barFill  = document.getElementById("barFill");
  var progNum  = document.getElementById("progNum");
  var buyerHint= document.getElementById("buyerHint");
  var dateInput= document.getElementById("dateInput");
  var peopleList = document.getElementById("peopleList");
  var peopleChips = document.getElementById("peopleChips");
  var peopleText = document.getElementById("peopleText");
  var toastEl  = document.getElementById("toast");

  var saveTimer = null;
  function snapshot(){
    return {date:state.date, people:state.people, settings:state.settings, metaT:state.metaT||0, items:liveItems()};
  }
  function save(){
    if(saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function(){
      try { localStorage.setItem(LS_KEY, JSON.stringify(snapshot())); } catch(e){}
    }, 250);
  }

  function liveItems(){ return state.items.filter(function(i){ return i.name.trim(); }); }

  /* 连了云端就只留短链接，不再把整份清单塞进地址栏 */
  function syncUrl(){
    if(cloudReady()){
      if(location.hash){ try { history.replaceState(null, "", location.pathname + location.search); } catch(e){} }
      return;
    }
    var url = location.origin + location.pathname + "#d=" + encodeURIComponent(toB64(JSON.stringify(snapshot())));
    try { history.replaceState(null, "", url); } catch(e){}
  }
  var urlTimer = null;
  function scheduleUrl(){
    if(urlTimer) clearTimeout(urlTimer);
    urlTimer = setTimeout(syncUrl, 600);
  }

  function toast(msg){
    toastEl.textContent = msg;
    toastEl.classList.add("on");
    clearTimeout(toast._t);
    toast._t = setTimeout(function(){ toastEl.classList.remove("on"); }, 2000);
  }

  /* ---- 采购人候选 ---- */
  function renderPeople(){
    peopleList.innerHTML = "";
    state.people.forEach(function(p){
      var o = document.createElement("option");
      o.value = p;
      peopleList.appendChild(o);
    });
    /* 设置里的名单 chip */
    peopleChips.innerHTML = "";
    if(!state.people.length){
      var e = document.createElement("span");
      e.className = "hint-line"; e.textContent = "还没有采购人，下面输入后添加";
      peopleChips.appendChild(e);
    }
    state.people.forEach(function(p){
      var chip = document.createElement("span");
      chip.className = "chip";
      var t = document.createElement("b");
      t.textContent = p;
      var x = document.createElement("i");
      x.textContent = "✕";
      x.title = "移出名单（不影响已填写的条目）";
      x.addEventListener("click", function(){
        state.people = state.people.filter(function(v){ return v !== p; });
        renderPeople(); save(); scheduleUrl(); queueMeta(); render();
        toast("已移出「" + p + "」");
      });
      chip.appendChild(t); chip.appendChild(x);
      peopleChips.appendChild(chip);
    });
  }
  function addPerson(name){
    name = (name||"").trim();
    if(!name) return;
    if(state.people.indexOf(name) > -1) return;
    state.people.push(name);
    renderPeople(); save(); scheduleUrl(); queueMeta(); render();
  }

  /* ---- 计数刷新 ---- */
  function refresh(){
    var items = liveItems();
    var total = items.length;
    var done  = items.filter(function(i){return i.done;}).length;

    barFill.style.width = total ? (done/total*100) + "%" : "0%";
    progNum.innerHTML = done + " <em>/ " + total + "</em>";

    peopleText.textContent = state.settings.people ? (state.settings.people + " 人") : "";

    CATS.forEach(function(c){
      var el = listEl.querySelector('[data-cat="' + c.key + '"] [data-cnt]');
      if(!el) return;
      var all = items.filter(function(i){return i.cat===c.key;});
      var d   = all.filter(function(i){return i.done;}).length;
      el.textContent = d + "/" + all.length;
    });

    var assigned = {};
    items.forEach(function(i){ if(i.buyer.trim()) assigned[i.buyer.trim()] = 1; });
    var names = Object.keys(assigned);
    buyerHint.textContent = names.length ? ("采购人：" + names.join("、")) : "未分配采购人";

    applyDisplay();
  }

  /* ---- 显示设置落到页面 ---- */
  function applyDisplay(){
    document.body.classList.toggle("compact", !!state.settings.compact);
  }

  /* ---- 排序：未购置在前，已购置沉底（新勾的排最后） ---- */
  function sortItems(arr){
    return arr.slice().sort(function(a,b){
      if(a.done !== b.done) return a.done ? 1 : -1;
      if(a.done && b.done) return (a.doneAt||0) - (b.doneAt||0);
      return 0;
    });
  }
  var pendingMove = {};

  /* ---- 单行 ---- */
  function makeRow(it){
    var li = document.createElement("li");
    li.className = "item" + (it.done ? " done" : "");
    li.dataset.id = it.id;

    var chk = document.createElement("button");
    chk.type = "button";
    chk.className = "check";
    chk.setAttribute("aria-label", "标记已购置");
    chk.addEventListener("click", function(){
      it.done = !it.done;
      it.doneAt = it.done ? Date.now() : 0;
      li.classList.toggle("done", it.done);
      refresh(); save(); scheduleUrl(); queuePush(it);

      if(pendingMove[it.id]){ clearTimeout(pendingMove[it.id]); delete pendingMove[it.id]; }
      li.classList.remove("settling", "leaving");

      if(it.done){
        li.classList.add("settling");
        /* 停留 3 秒给人确认，再滑到该框最下方 */
        pendingMove[it.id] = setTimeout(function(){
          delete pendingMove[it.id];
          if(!it.done) return;
          li.classList.remove("settling");
          li.classList.add("leaving");
          setTimeout(function(){ render(); refresh(); }, 220);
        }, 3000);
      }
    });

    var info = document.createElement("div");
    info.className = "info";

    var name = document.createElement("input");
    name.className = "name";
    name.value = it.name;
    name.placeholder = "名称";
    name.addEventListener("input", function(){ it.name = name.value; refresh(); save(); scheduleUrl(); queuePush(it); });

    info.appendChild(name);

    var buyerWrap = document.createElement("div");
    buyerWrap.className = "buyer";
    var buyer = document.createElement("select");
    buyer.className = "buyer-sel";
    buyer.setAttribute("aria-label", "采购人");
    buyer.style.cssText = "font:inherit;font-size:11.5px;color:#7A7168;text-align:center;text-align-last:center;background:#F6F1E9;border:0;border-radius:7px;padding:3px 2px;width:100%;outline:none;appearance:none;-webkit-appearance:none;cursor:pointer";
    (function fillBuyer(){
      buyer.innerHTML = "";
      var blank = document.createElement("option");
      blank.value = ""; blank.textContent = "未定";
      buyer.appendChild(blank);
      var names = state.people.slice();
      if(it.buyer && names.indexOf(it.buyer) === -1) names.push(it.buyer);
      names.forEach(function(p){
        var o = document.createElement("option");
        o.value = p; o.textContent = p;
        buyer.appendChild(o);
      });
      buyer.value = (it.buyer || "").trim();
    })();
    buyer.addEventListener("change", function(){
      it.buyer = buyer.value;
      refresh(); save(); scheduleUrl(); queuePush(it);
    });
    buyerWrap.appendChild(buyer);

    var del = document.createElement("button");
    del.type = "button";
    del.className = "del";
    del.textContent = "✕";
    del.setAttribute("aria-label", "删除");
    del.addEventListener("click", function(){
      state.items = state.items.filter(function(x){ return x.id !== it.id; });
      li.remove();
      refresh(); save(); scheduleUrl(); pushDelete(it.id);
    });

    li.appendChild(chk);
    li.appendChild(info);
    li.appendChild(buyerWrap);
    li.appendChild(del);
    return li;
  }

  /* ---- 整体渲染 ---- */
  function render(){
    listEl.innerHTML = "";
    var q = query.trim().toLowerCase();

    CATS.forEach(function(cat){
      var all = sortItems(state.items.filter(function(i){ return i.cat === cat.key; }));
      var shown = all.filter(function(i){
        if(filter === "todo" && i.done) return false;
        if(filter === "done" && !i.done) return false;
        if(state.settings.hideDone && i.done) return false;
        if(q){
          var hay = (i.name + " " + i.buyer).toLowerCase();
          if(hay.indexOf(q) === -1) return false;
        }
        return true;
      });

      var sec = document.createElement("section");
      sec.className = "card sec";
      sec.dataset.cat = cat.key;

      var head = document.createElement("div");
      head.className = "sec-head";
      var em = document.createElement("span");
      em.className = "emoji"; em.textContent = cat.emoji;
      var nm = document.createElement("span");
      nm.className = "sec-name"; nm.textContent = cat.name;
      var cnt = document.createElement("span");
      cnt.className = "sec-cnt"; cnt.setAttribute("data-cnt", "");
      head.appendChild(em); head.appendChild(nm); head.appendChild(cnt);

      var ul = document.createElement("ul");
      ul.className = "items";
      if(shown.length){
        shown.forEach(function(it){ ul.appendChild(makeRow(it)); });
      } else {
        var empty = document.createElement("li");
        empty.className = "empty";
        empty.textContent = all.length
          ? (state.settings.hideDone ? "已购置的已收起" : "当前筛选下没有条目")
          : "还没有条目，点下面添加";
        ul.appendChild(empty);
      }

      var add = document.createElement("button");
      add.type = "button";
      add.className = "add-row";
      add.textContent = "＋ " + cat.add;
      add.addEventListener("click", function(){
        var it = {id: uid(), cat: cat.key, name: "", buyer: "", done: false};
        state.items.push(it);
        if(filter !== "all"){ filter = "all"; syncSeg(); }
        query = ""; document.getElementById("search").value = "";
        render();
        var inp = listEl.querySelector('[data-id="' + it.id + '"] .name');
        if(inp) inp.focus();
        refresh();
      });

      sec.appendChild(head);
      sec.appendChild(ul);
      sec.appendChild(add);
      listEl.appendChild(sec);
    });

    refresh();
  }

  function syncSeg(){
    var btns = document.querySelectorAll("#seg button");
    for(var i=0;i<btns.length;i++){
      btns[i].classList.toggle("on", btns[i].dataset.f === filter);
    }
  }

  /* ---- 分类快捷导航（手机上一键跳转） ---- */
  var catbarEl = document.getElementById("catbar");
  function renderCatbar(){
    catbarEl.innerHTML = "";
    CATS.forEach(function(c){
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = c.emoji + " " + c.name;
      b.addEventListener("click", function(){
        var sec = listEl.querySelector('[data-cat="' + c.key + '"]');
        if(sec) sec.scrollIntoView({behavior:"smooth", block:"start"});
      });
      catbarEl.appendChild(b);
    });
  }
  function measureHeader(){
    var h = document.querySelector("header.top");
    if(h) document.documentElement.style.setProperty("--hh", h.offsetHeight + "px");
  }
  window.addEventListener("resize", measureHeader);
  window.addEventListener("orientationchange", function(){ setTimeout(measureHeader, 250); });

  /* ---- 交互绑定 ---- */
  document.getElementById("seg").addEventListener("click", function(e){
    var b = e.target.closest("button[data-f]");
    if(!b) return;
    filter = b.dataset.f;
    syncSeg();
    render();
  });

  document.getElementById("search").addEventListener("input", function(e){
    query = e.target.value;
    render();
  });

  dateInput.value = state.date || "";
  dateInput.addEventListener("change", function(){
    state.date = dateInput.value;
    save(); scheduleUrl(); queueMeta();
  });

  function copyLink(){
    syncUrl();
    var url = location.href;
    function fallback(){
      var ta = document.createElement("textarea");
      ta.value = url;
      ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch(e){}
      document.body.removeChild(ta);
      toast(ok ? "链接已复制，发给家人就能一起改" : "复制失败，请手动复制地址栏链接");
    }
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(url).then(function(){
        toast("链接已复制，发给家人就能一起改");
      }, fallback);
    } else { fallback(); }
  }

  document.getElementById("btnShare").addEventListener("click", copyLink);
  document.getElementById("btnShare2").addEventListener("click", copyLink);

  /* ---- 设置抽屉 ---- */
  var maskEl  = document.getElementById("mask");
  var sheetEl = document.getElementById("sheet");
  var pInput  = document.getElementById("pInput");
  var swHide  = document.getElementById("swHideDone");
  var swComp  = document.getElementById("swCompact");
  var fileInput = document.getElementById("fileInput");

  function syncSettingsUI(){
    pInput.value = state.settings.people;
    swHide.checked = !!state.settings.hideDone;
    swComp.checked = !!state.settings.compact;
    renderPeople();
  }

  function openSet(){
    syncSettingsUI();
    maskEl.classList.add("on");
    sheetEl.classList.add("on");
    document.body.style.overflow = "hidden";
  }
  function closeSet(){
    maskEl.classList.remove("on");
    sheetEl.classList.remove("on");
    document.body.style.overflow = "";
  }

  document.getElementById("btnSet").addEventListener("click", openSet);
  document.getElementById("btnCloseSet").addEventListener("click", closeSet);
  maskEl.addEventListener("click", closeSet);
  document.addEventListener("keydown", function(e){ if(e.key === "Escape") closeSet(); });

  /* ---- 云端同步连接设置 ---- */
  var cloudUrlEl = document.getElementById("cloudUrl");
  var cloudKeyEl = document.getElementById("cloudKey");
  cloudUrlEl.value = cloud.url || "";
  cloudKeyEl.value = cloud.key || "";

  document.getElementById("btnCloudSave").addEventListener("click", function(){
    var u = cloudUrlEl.value.trim().replace(/\/+$/, "");
    var k = cloudKeyEl.value.trim();
    if(!/^https?:\/\//.test(u) || !k){ toast("请填写完整的项目地址和 anon key"); return; }
    cloud.url = u; cloud.key = k;
    try { localStorage.setItem(CLOUD_KEY, JSON.stringify(cloud)); } catch(e){}
    cloudSeeded = false;
    syncedIds = {};
    connectCloud();
  });
  document.getElementById("btnCloudOff").addEventListener("click", function(){
    cloud.url = ""; cloud.key = "";
    try { localStorage.setItem(CLOUD_KEY, JSON.stringify({off:true})); } catch(e){}
    cloudSeeded = false; syncedIds = {};
    setCloudStatus("", "未连接 · 数据只在本机");
    toast("已断开云端，数据留在本机");
  });

  function setPeople(n){
    n = Math.min(60, Math.max(1, Math.round(+n || 1)));
    state.settings.people = n;
    pInput.value = n;
    refresh(); save(); scheduleUrl(); queueMeta();
  }
  document.getElementById("pMinus").addEventListener("click", function(){ setPeople(state.settings.people - 1); });
  document.getElementById("pPlus").addEventListener("click", function(){ setPeople(state.settings.people + 1); });
  pInput.addEventListener("change", function(){ setPeople(pInput.value); });

  document.getElementById("btnAddPerson").addEventListener("click", function(){
    var inp = document.getElementById("newPerson");
    var v = inp.value.trim();
    if(!v) return;
    if(state.people.indexOf(v) > -1){ toast("「" + v + "」已在名单里"); inp.value = ""; return; }
    addPerson(v);
    inp.value = "";
    toast("已添加采购人「" + v + "」");
  });
  document.getElementById("newPerson").addEventListener("keydown", function(e){
    if(e.key === "Enter") document.getElementById("btnAddPerson").click();
  });

  swHide.addEventListener("change", function(){
    state.settings.hideDone = swHide.checked;
    render(); save(); scheduleUrl(); queueMeta();
  });
  swComp.addEventListener("change", function(){
    state.settings.compact = swComp.checked;
    applyDisplay(); save(); scheduleUrl(); queueMeta();
  });

  /* 导出 / 导入 / 清空 / 重置 */
  document.getElementById("btnExport").addEventListener("click", function(){
    var data = snapshot();
    var blob = new Blob([JSON.stringify(data, null, 2)], {type:"application/json"});
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "聚餐采购清单备份_" + (state.date || "") + ".json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function(){ URL.revokeObjectURL(a.href); }, 1500);
    toast("备份已导出");
  });

  document.getElementById("btnImport").addEventListener("click", function(){ fileInput.value = ""; fileInput.click(); });
  fileInput.addEventListener("change", function(){
    var f = fileInput.files && fileInput.files[0];
    if(!f) return;
    var reader = new FileReader();
    reader.onload = function(){
      try {
        var obj = JSON.parse(reader.result);
        state = normalize(obj);
        if(!state.items.length) state = normalize(buildDefault());
        filter = "all"; query = "";
        document.getElementById("search").value = "";
        syncSeg();
        dateInput.value = state.date;
        syncSettingsUI();
        render();
        save(); scheduleUrl();
        wipeCloud().then(pushAll).then(function(){ state.metaT = Date.now(); return pushMeta(); }).then(function(){ setCloudStatus("ok", "已同步"); }).catch(syncFail);
        toast("备份已导入");
      } catch(e){ toast("文件解析失败，请确认是导出的 .json 备份"); }
    };
    reader.readAsText(f, "utf-8");
  });

  document.getElementById("btnClear").addEventListener("click", function(){
    if(!window.confirm("清空全部条目？清空后需手动重新添加（可先用「导出备份」留一份）。")) return;
    state.items = [];
    render(); save(); scheduleUrl();
    wipeCloud().catch(syncFail);
    toast("已清空全部条目");
  });

  function doReset(){
    if(!window.confirm("恢复默认清单？当前所有修改和勾选会被覆盖。")) return;
    var keepSet = state.settings;
    state = buildDefault();
    state.settings = keepSet || state.settings;
    filter = "all"; query = "";
    document.getElementById("search").value = "";
    syncSeg();
    dateInput.value = state.date;
    syncSettingsUI();
    render();
    save(); scheduleUrl();
    wipeCloud().then(pushAll).then(function(){ state.metaT = Date.now(); return pushMeta(); }).then(function(){ setCloudStatus("ok", "已同步"); }).catch(syncFail);
    toast("已恢复默认清单");
  }
  document.getElementById("btnReset").addEventListener("click", doReset);
  document.getElementById("btnReset2").addEventListener("click", doReset);

  syncSettingsUI();
  renderPeople();
  renderCatbar();
  render();
  measureHeader();
  setTimeout(measureHeader, 300);
  /* 首次载入若来自分享链接，清洗掉 hash 前后多余状态 */
  save();

  /* ---- 云端：启动即连接 + 每 10 秒自动同步 ---- */
  if(cloudReady()){
    if(location.hash){ try{ history.replaceState(null, "", location.pathname + location.search); }catch(e){} }
    connectCloud();
    setInterval(function(){
      if(document.hidden) return;
      syncPull();
    }, 10000);
    document.addEventListener("visibilitychange", function(){
      if(!document.hidden && cloudReady()) syncPull();
    });
  } else {
    setCloudStatus("", "未连接 · 数据只在本机");
  }
})();
