/* buyer-select.js — 把每条记录里的「采购人」输入框升级成下拉框
 * 选项来源：设置抽屉里的「采购人名单」(#peopleList)，名单一变下拉自动重建。
 * 选择结果仍写回原来的输入框并触发 input 事件，同步逻辑完全不变。
 */
(function(){
  "use strict";

  var listEl = document.getElementById("list");
  var peopleList = document.getElementById("peopleList");
  if(!listEl || !peopleList) return;

  var SEL_CSS = "font:inherit;font-size:11.5px;color:#7A7168;text-align:center;text-align-last:center;" +
    "background:#F6F1E9;border:0;border-radius:7px;padding:3px 2px;width:100%;outline:none;" +
    "appearance:none;-webkit-appearance:none;-moz-appearance:none;cursor:pointer";

  function names(){
    var out = [], os = peopleList.querySelectorAll("option");
    for(var i = 0; i < os.length; i++){
      var v = os[i].value;
      if(v && out.indexOf(v) === -1) out.push(v);
    }
    return out;
  }

  function fill(sel, input){
    var cur = (input.value || "").trim();
    sel.innerHTML = "";
    var blank = document.createElement("option");
    blank.value = ""; blank.textContent = "未定";
    sel.appendChild(blank);
    var ns = names();
    if(cur && ns.indexOf(cur) === -1) ns.push(cur);
    for(var i = 0; i < ns.length; i++){
      var o = document.createElement("option");
      o.value = ns[i]; o.textContent = ns[i];
      sel.appendChild(o);
    }
    sel.value = cur;
  }

  function upgrade(input){
    if(input._buyerSel) return;
    var sel = document.createElement("select");
    sel.className = "buyer-sel";
    sel.setAttribute("aria-label", "采购人");
    sel.style.cssText = SEL_CSS;
    fill(sel, input);

    sel.addEventListener("change", function(){
      input.value = sel.value;
      var ev;
      try { ev = new Event("input", {bubbles: true}); }
      catch(e){ ev = document.createEvent("HTMLEvents"); ev.initEvent("input", true, false); }
      input.dispatchEvent(ev);
      try { input.dispatchEvent(new Event("change", {bubbles: true})); } catch(e2){}
    });

    input.style.display = "none";
    input._buyerSel = sel;
    input.parentNode.appendChild(sel);
  }

  function upgradeAll(){
    var ins = listEl.querySelectorAll(".buyer input");
    for(var i = 0; i < ins.length; i++) upgrade(ins[i]);
  }

  /* 名单变化：拆掉旧下拉、重新生成 */
  function rebuildAll(){
    var sels = listEl.querySelectorAll(".buyer select");
    for(var i = 0; i < sels.length; i++){
      if(sels[i].parentNode) sels[i].parentNode.removeChild(sels[i]);
    }
    var ins = listEl.querySelectorAll(".buyer input");
    for(var j = 0; j < ins.length; j++){
      ins[j]._buyerSel = null;
      ins[j].style.display = "";
    }
    upgradeAll();
  }

  if(window.MutationObserver){
    new MutationObserver(function(){ upgradeAll(); })
      .observe(listEl, {childList: true, subtree: true});
    new MutationObserver(function(){ rebuildAll(); })
      .observe(peopleList, {childList: true});
  }

  upgradeAll();
})();
