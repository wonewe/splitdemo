// player.js - Standalone HTML Export
// Generates a self-contained HTML file with embedded player

window.SplitDemoExport = function (demo) {
  'use strict';

  // Escape </script> in embedded JSON
  const demoJSON = JSON.stringify(demo).replace(/<\/script>/gi, '<\\/script>');

  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHTML(demo.title || 'SplitDemo')}</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#F7F7F8;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:20px;-webkit-font-smoothing:antialiased}
.sd-container{max-width:1600px;width:100%}
.sd-browser{background:#fff;border-radius:14px;box-shadow:0 20px 60px rgba(0,0,0,.15),0 4px 16px rgba(0,0,0,.08);overflow:hidden;border:1px solid #E4E4E7}
.sd-chrome{display:flex;align-items:center;gap:10px;height:44px;padding:0 16px;background:#FAFAFA;border-bottom:1px solid #E4E4E7}
.sd-dots{display:flex;gap:7px}
.sd-dot{width:11px;height:11px;border-radius:50%}
.sd-dot-r{background:#FF5F57}.sd-dot-y{background:#FEBC2E}.sd-dot-g{background:#28C840}
.sd-addr{flex:1;height:28px;padding:0 12px;background:#fff;border:1px solid #E4E4E7;border-radius:7px;font-size:12px;color:#A1A1AA;display:flex;align-items:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sd-content{position:relative;overflow:hidden}
.sd-content iframe{border:none;display:block;transform-origin:top left}
.sd-overlay{position:absolute;top:0;left:0;pointer-events:none;transform-origin:top left}
.sd-nav{display:flex;align-items:center;justify-content:center;gap:12px;padding:18px 0 6px;user-select:none}
.sd-nav-arrow{width:36px;height:36px;border:1.5px solid #E4E4E7;border-radius:10px;background:#fff;color:#71717A;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all .15s;box-shadow:0 1px 2px rgba(0,0,0,.05)}
.sd-nav-arrow:hover:not(:disabled){border-color:#7C5CFC;color:#7C5CFC}
.sd-nav-arrow:disabled{opacity:.3;cursor:not-allowed}
.sd-dots-row{display:flex;align-items:center;gap:6px}
.sd-step-dot{width:10px;height:10px;border-radius:50%;background:#D4D4D8;border:none;cursor:pointer;padding:0;transition:all .25s}
.sd-step-dot:hover{background:#A1A1AA;transform:scale(1.2)}
.sd-step-dot.active{background:#7C5CFC;width:28px;border-radius:5px;box-shadow:0 2px 8px rgba(124,92,252,.35)}
.sd-indicator{font-size:12px;color:#A1A1AA;font-weight:600;min-width:40px;text-align:center;margin-left:4px}
.sd-title{text-align:center;font-size:14px;color:#A1A1AA;margin-bottom:16px}

/* Annotations */
.sd-ann{position:absolute;pointer-events:auto;opacity:0;animation:sd-ann-enter .4s ease-out forwards}
@keyframes sd-ann-enter{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
.sd-tooltip{background:#fff;border-radius:8px;padding:12px 16px;box-shadow:0 4px 16px rgba(0,0,0,.15);font-size:13px;line-height:1.5;color:#1a1a2e;min-width:120px;max-width:300px;animation:sd-ann-enter .4s ease-out forwards,sd-tooltip-glow 2.5s ease-in-out .5s}
@keyframes sd-tooltip-glow{0%{box-shadow:0 4px 16px rgba(0,0,0,.15)}40%{box-shadow:0 4px 16px rgba(0,0,0,.15),0 0 16px rgba(124,92,252,.15)}100%{box-shadow:0 4px 16px rgba(0,0,0,.15)}}
.sd-tooltip .sd-arrow{position:absolute;width:0;height:0}
.sd-tooltip[data-arrow=top] .sd-arrow{top:-8px;left:20px;border-left:8px solid transparent;border-right:8px solid transparent;border-bottom:8px solid #fff}
.sd-tooltip[data-arrow=bottom] .sd-arrow{bottom:-8px;left:20px;border-left:8px solid transparent;border-right:8px solid transparent;border-top:8px solid #fff}
.sd-tooltip[data-arrow=left] .sd-arrow{left:-8px;top:12px;border-top:8px solid transparent;border-bottom:8px solid transparent;border-right:8px solid #fff}
.sd-tooltip[data-arrow=right] .sd-arrow{right:-8px;top:12px;border-top:8px solid transparent;border-bottom:8px solid transparent;border-left:8px solid #fff}
.sd-highlight{border:2px solid #7C5CFC;border-radius:8px;background:rgba(124,92,252,.08);box-shadow:0 0 0 4px rgba(124,92,252,.06)}
.sd-hotspot{width:28px;height:28px;border-radius:50%;background:#7C5CFC;display:flex;align-items:center;justify-content:center;color:#fff;font-size:14px;font-weight:700;animation:sd-ann-enter .4s ease-out forwards,sd-pulse 2s ease-in-out infinite;box-shadow:0 2px 8px rgba(74,144,217,.4);position:relative}
.sd-hotspot .sd-ring{position:absolute;width:44px;height:44px;border-radius:50%;border:2px solid #7C5CFC;top:50%;left:50%;transform:translate(-50%,-50%);animation:sd-ring 2s ease-in-out infinite}
.sd-hotspot .sd-tip{position:absolute;top:calc(100% + 12px);left:50%;transform:translateX(-50%);background:#fff;border-radius:6px;padding:8px 12px;box-shadow:0 4px 12px rgba(0,0,0,.15);font-size:12px;color:#1a1a2e;white-space:nowrap;display:none;pointer-events:none}
.sd-hotspot:hover .sd-tip{display:block}
.sd-ann-nav{position:absolute;bottom:-40px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:6px;background:#fff;padding:4px 10px;border-radius:20px;box-shadow:0 2px 12px rgba(0,0,0,.1);pointer-events:auto;z-index:10;white-space:nowrap}
.sd-ann-btn{width:26px;height:26px;border:1.5px solid #E4E4E7;border-radius:50%;background:#fff;color:#71717A;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;font-size:16px;transition:all .15s;line-height:1}
.sd-ann-btn:hover:not(:disabled){border-color:#7C5CFC;color:#7C5CFC;background:rgba(124,92,252,.1)}
.sd-ann-btn:disabled{opacity:.3;cursor:not-allowed}
.sd-ann-ind{font-size:11px;font-weight:600;color:#A1A1AA;min-width:28px;text-align:center}
@keyframes sd-pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.1)}}
@keyframes sd-ring{0%,100%{opacity:.6;transform:translate(-50%,-50%) scale(1)}50%{opacity:.2;transform:translate(-50%,-50%) scale(1.3)}}
.sd-powered{text-align:center;padding:8px;font-size:11px;color:#c0c4cc}
</style>
</head>
<body>
<div class="sd-container">
  <div class="sd-title" id="sd-title"></div>
  <div class="sd-browser">
    <div class="sd-chrome">
      <div class="sd-dots"><span class="sd-dot sd-dot-r"></span><span class="sd-dot sd-dot-y"></span><span class="sd-dot sd-dot-g"></span></div>
      <div class="sd-addr" id="sd-addr"></div>
    </div>
    <div class="sd-content" id="sd-content">
      <iframe id="sd-iframe" sandbox="allow-same-origin"></iframe>
      <div class="sd-overlay" id="sd-overlay"></div>
    </div>
  </div>
  <div class="sd-nav">
    <button class="sd-nav-arrow" id="sd-prev"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="15 18 9 12 15 6"/></svg></button>
    <div class="sd-dots-row" id="sd-dots"></div>
    <button class="sd-nav-arrow" id="sd-next"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 18 15 12 9 6"/></svg></button>
    <span class="sd-indicator" id="sd-ind"></span>
  </div>
  <div class="sd-powered">Built with SplitDemo</div>
</div>
<script>
(function(){
var demo=${demoJSON};
var idx=0;
var annIdx=0;
var iframe=document.getElementById('sd-iframe');
var overlay=document.getElementById('sd-overlay');
var content=document.getElementById('sd-content');
var addr=document.getElementById('sd-addr');
var ind=document.getElementById('sd-ind');
var dots=document.getElementById('sd-dots');
var title=document.getElementById('sd-title');
var prev=document.getElementById('sd-prev');
var next=document.getElementById('sd-next');

title.textContent=demo.title||'';

function renderDots(){
  dots.innerHTML='';
  for(var i=0;i<demo.steps.length;i++){
    var d=document.createElement('button');
    d.className='sd-step-dot'+(i===idx?' active':'');
    d.dataset.i=i;
    d.onclick=(function(j){return function(){annIdx=0;idx=j;render()}})(i);
    dots.appendChild(d);
  }
}

function render(){
  var step=demo.steps[idx];
  if(!step)return;
  addr.textContent=demo.title||'';
  ind.textContent=(idx+1)+' / '+demo.steps.length;
  prev.disabled=idx===0;
  next.disabled=idx===demo.steps.length-1;

  var vw=step.viewport.width,vh=step.viewport.height;
  var maxW=Math.min(1600,window.innerWidth-80);
  var s=Math.min(1,maxW/vw);

  content.style.width=Math.round(vw*s)+'px';
  content.style.height=Math.round(vh*s)+'px';
  iframe.style.width=vw+'px';
  iframe.style.height=vh+'px';
  iframe.style.transform='scale('+s+')';
  overlay.style.width=vw+'px';
  overlay.style.height=vh+'px';
  overlay.style.transform='scale('+s+')';

  iframe.srcdoc=step.html;
  renderDots();
  annIdx=0;
  renderAnn();
}

function renderAnn(){
  overlay.innerHTML='';
  var step=demo.steps[idx];
  var anns=step.annotations||[];
  if(anns.length===0)return;
  if(annIdx<0)annIdx=0;
  if(annIdx>=anns.length)annIdx=anns.length-1;
  var ann=anns[annIdx];
  var el=document.createElement('div');
  el.className='sd-ann';
  el.style.left=ann.x+'px';
  el.style.top=ann.y+'px';
  var c=ann.style&&ann.style.color||'#7C5CFC';
  if(ann.type==='tooltip'){
    el.classList.add('sd-tooltip');
    el.style.width=(ann.width||220)+'px';
    el.setAttribute('data-arrow',ann.style&&ann.style.arrowDirection||'top');
    el.innerHTML='<div class="sd-arrow"></div><div>'+esc(ann.text||'')+'</div>';
  }else if(ann.type==='highlight'){
    el.classList.add('sd-highlight');
    el.style.width=(ann.width||200)+'px';
    el.style.height=(ann.height||60)+'px';
    el.style.borderColor=c;
    el.style.background=hexA(c,.12);
  }else if(ann.type==='hotspot'){
    el.classList.add('sd-hotspot');
    el.style.background=c;
    el.innerHTML='<div class="sd-ring" style="border-color:'+c+'"></div><span>?</span>'+(ann.text?'<div class="sd-tip">'+esc(ann.text)+'</div>':'');
  }
  if(anns.length>1){
    var nav=document.createElement('div');
    nav.className='sd-ann-nav';
    nav.innerHTML='<button class="sd-ann-btn"'+(annIdx===0?' disabled':'')+'><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="15 18 9 12 15 6"/></svg></button><span class="sd-ann-ind">'+(annIdx+1)+' / '+anns.length+'</span><button class="sd-ann-btn"'+(annIdx===anns.length-1?' disabled':'')+'><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 18 15 12 9 6"/></svg></button>';
    el.appendChild(nav);
    var btns=nav.querySelectorAll('.sd-ann-btn');
    btns[0].onclick=function(e){e.stopPropagation();if(annIdx>0){annIdx--;renderAnn()}};
    btns[1].onclick=function(e){e.stopPropagation();if(annIdx<anns.length-1){annIdx++;renderAnn()}};
  }
  overlay.appendChild(el);
}

prev.onclick=function(){if(idx>0){idx--;annIdx=0;render()}};
next.onclick=function(){if(idx<demo.steps.length-1){idx++;annIdx=0;render()}};
document.addEventListener('keydown',function(e){
  var anns=demo.steps[idx].annotations||[];
  if(e.key==='ArrowRight'){
    if(anns.length>0&&annIdx<anns.length-1){annIdx++;renderAnn()}
    else if(idx<demo.steps.length-1){idx++;annIdx=0;render()}
  }
  if(e.key==='ArrowLeft'){
    if(anns.length>0&&annIdx>0){annIdx--;renderAnn()}
    else if(idx>0){idx--;var pa=demo.steps[idx].annotations||[];annIdx=Math.max(0,pa.length-1);render()}
  }
});
window.addEventListener('resize',render);

function esc(s){var d=document.createElement('div');d.textContent=s;return d.innerHTML}
function hexA(h,a){var r=parseInt(h.slice(1,3),16),g=parseInt(h.slice(3,5),16),b=parseInt(h.slice(5,7),16);return'rgba('+r+','+g+','+b+','+a+')'}

render();
})();
${'<'}\/script>
</body>
</html>`;

  function escapeHTML(str) {
    return (str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
};
