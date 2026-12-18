/* buyer-color.js — 采购人上用颜色区分
 * 兜兜=橙、普洱=蓝；名单里再增加的人按名字自动分到其他颜色。
 * 只改外观，不动数据与同步逻辑。
 */
(function(){
  "use strict";
  var listEl = document.getElementById("list");
  if(!listEl) return;

  var PALETTE = [
    {bg:"#FBE7DA", fg:"#B4553A", name:"橙"},
    {bg:"#E3ECFA", fg:"#2F63AE", name:"蓝"},
    {bg:"#E2F1E4", fg:"#3B7A46", name:"绿"},
    {bg:"#F0E6F7", fg:"#7A4B9E", name:"紫"},
    {bg:"#E0F0F1", fg:"#2C7A80", name:"青"},
    {bg:"#FBE6EE", fg:"#B04070", name:"粉"}
  ];
  var FIXED = {"兜兜": 0, "普洱": 1};

  function hashColor(name){
    var h = 0;
    for(var i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 997;
    return PALETTE[h % PALETTE.length];
  }
  function colorOf(name){
    name = (name || "").trim();
    if(!name) return null;
    if(Object.prototype.hasOwnProperty.call(FIXED, name)) return PALETTE[FIXED[name]];
    return hashColor(name);
  }

  function paint(sel){
    var c = colorOf(sel.value);
    var base = "font:inherit;font-size:11.5px;text-align:center;text-align-last:center;" +
      "border:0;border-radius:7px;padding:3px 2px;width:100%;outline:none;" +
      "appearance:none;-webkit-appearance:none;cursor:pointer;";
    if(!c){
      sel.style.cssText = base + "color:#7A7168;background:#F6F1E9;font-weight:400;";
    } else {
      sel.style.cssText = base + "color:" + c.fg + ";background:" + c.bg + ";font-weight:600;";
    }
  }

  function paintAll(){
    var sels = listEl.querySelectorAll("select.buyer-sel");
    for(var i = 0; i < sels.length; i++) paint(sels[i]);
  }

  listEl.addEventListener("change", function(e){
    var t = e.target;
    if(t && t.classList && t.classList.contains("buyer-sel")) paint(t);
  }, true);

  if(window.MutationObserver){
    new MutationObserver(function(){ paintAll(); })
      .observe(listEl, {childList: true, subtree: true});
  }
  paintAll();
})();
