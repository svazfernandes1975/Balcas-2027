/* Balcãs 2027 · mapa real da rota na página inicial (Leaflet + OpenStreetMap).
   Substitui o antigo desenho esquemático em SVG. O dias.js chama ROTAMAP.paint(diaDaViagem, STOPS)
   para marcar o que já foi visitado, a etapa atual e o que falta. As linhas ligam as etapas em ordem e são
   aproximadas (seguem o corredor das estradas, não o trajeto exato do GPS). */
(function(){
'use strict';
var box=document.getElementById('rotamap');
if(!box)return;
if(!window.L){box.innerHTML='<p style="padding:16px;margin:0;color:var(--muted)">O mapa não carregou (sem internet?). As etapas continuam listadas logo abaixo.</p>';return}

/* ---------- estilos ---------- */
var CSS=
'#rotamap{width:100%;height:clamp(420px,72vw,600px);border:1px solid var(--line);border-radius:12px;background:var(--land);overflow:hidden;position:relative;z-index:0}'+
'#rotamap.rm-dark .leaflet-tile-pane{filter:invert(1) hue-rotate(180deg) brightness(.9) contrast(.88) saturate(.75)}'+
'#rotamap .leaflet-control-attribution{font-size:11px}'+
'.rm-pin{box-sizing:border-box;width:24px;height:24px;border-radius:50%;display:flex;align-items:center;justify-content:center;font:700 12px "JetBrains Mono",monospace;line-height:1;position:relative;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.35)}'+
'.rm-pin.rm-f{background:var(--surface);color:var(--accent);border:2px solid var(--accent)}'+
'.rm-pin.rm-c{background:var(--accent);color:var(--accent-ink);border:2px solid var(--surface)}'+
'.rm-pin.rm-d{background:var(--c-tip);color:#fff;border:2px solid var(--surface)}'+
'.rm-pin.rm-c::after{content:"";position:absolute;inset:-2px;border-radius:50%;background:var(--accent);opacity:.5;z-index:-1;animation:rmpulse 2s ease-out infinite}'+
'@keyframes rmpulse{0%{transform:scale(1);opacity:.55}100%{transform:scale(1.9);opacity:0}}'+
'@media (prefers-reduced-motion:reduce){.rm-pin.rm-c::after{animation:none;transform:scale(1.5);opacity:.25}}'+
'.leaflet-tooltip.rm-lbl{background:none;border:0;box-shadow:none;padding:0;margin:0;color:var(--ink);font:600 12.5px "Public Sans",sans-serif;white-space:nowrap;text-shadow:0 0 3px var(--bg),0 0 3px var(--bg),0 0 2px var(--bg),0 0 2px var(--bg)}'+
'.leaflet-tooltip.rm-lbl::before{display:none}'+
'.leaflet-tooltip.rm-lbl.rm-sm{font:400 11px "Public Sans",sans-serif;color:var(--muted)}'+
'#rotamap.rm-zlow .leaflet-tooltip.rm-sm{display:none}'+
'.leaflet-tooltip.rm-lbl.rm-ti{font:600 11.5px "Public Sans",sans-serif;color:var(--ink)}'+
'path.rm-case{stroke:var(--bg);stroke-opacity:.6;stroke-width:6;fill:none}'+
'path.rm-seg{stroke:var(--route);stroke-width:2.6;stroke-dasharray:7 7;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:.85;fill:none}'+
'path.rm-seg.rm-done{stroke:var(--c-tip);stroke-dasharray:none;stroke-opacity:1}'+
'path.rm-bv{fill:var(--muted);fill-opacity:1;stroke:var(--surface);stroke-width:1.5}'+
'path.rm-bv.rm-tri{fill:var(--surface);stroke:var(--accent);stroke-width:2.5;cursor:pointer}'+
'path.rm-bv.rm-tri.rm-d{fill:var(--c-tip);stroke:var(--c-tip)}'+
'path.rm-bv.rm-tri.rm-c{fill:var(--accent);stroke:var(--accent)}'+
'#rotamap .leaflet-popup-content-wrapper,#rotamap .leaflet-popup-tip{background:var(--surface);color:var(--ink)}'+
'#rotamap .leaflet-popup-content{margin:10px 14px;font:14px "Public Sans",sans-serif;line-height:1.4}'+
'#rotamap .leaflet-popup-content a{color:var(--accent);font-weight:600}'+
'#rotamap .leaflet-popup-content b{font-family:"Bricolage Grotesque","Public Sans",sans-serif}';
var st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);

/* ---------- dados ---------- */
/* ll = [lat, lon]; dx/dy = pequeno deslocamento em pixels do pino (só para não sobrepor etapas vizinhas);
   lado = onde fica o nome */
var S=[
 {k:'zagreb',      num:1,n:'Zagreb',            ll:[45.8130,15.9780],href:'zagreb.html',      dx:-13,dy:0, lado:'top'},
 {k:'ljubljana',   num:2,n:'Ljubljana',         ll:[46.0510,14.5060],href:'ljubljana.html',   dx:0,  dy:0, lado:'top'},
 {k:'plitvice',    num:3,n:'Plitvice',          ll:[44.8800,15.6200],href:'plitvice.html',    dx:-5, dy:7, lado:'left'},
 {k:'split',       num:4,n:'Split',             ll:[43.5081,16.4402],href:'split.html',       dx:0,  dy:0, lado:'left'},
 {k:'dubrovnik',   num:5,n:'Dubrovnik',         ll:[42.6420,18.1100],href:'dubrovnik.html',   dx:0,  dy:0, lado:'left'},
 {k:'kotor',       num:6,n:'Kotor',             ll:[42.4247,18.7712],href:'kotor.html',       dx:0,  dy:0, lado:'bottom'},
 {k:'sibenik',     num:7,n:'Šibenik · Vodice',  ll:[43.7600,15.7800],href:'sibenik.html',     dx:0,  dy:0, lado:'left'},
 {k:'rastoke',     num:8,n:'Rastoke',           ll:[45.1197,15.5822],href:'rastoke.html',     dx:5,  dy:-7,lado:'right'},
 {k:'zagreb-final',num:9,n:'Zagreb final',      ll:[45.8130,15.9780],href:'zagreb-final.html',dx:13, dy:0, lado:'right'}
];
/* pontos de passagem para a linha acompanhar o corredor das estradas (ordem = trechos 1→2, 2→3, ...) */
var VIA=[
 [],                                                         /* Zagreb → Ljubljana */
 [[45.4870,15.5470]],                                        /* Ljubljana → Plitvice (via Karlovac) */
 [[44.5460,15.3740],[44.2980,15.8380],[43.5167,16.2514]],    /* Plitvice → Split (Gospić, Gračac, Trogir) */
 [[43.2960,17.0180],[43.0560,17.4320],[42.8400,17.6970]],    /* Split → Dubrovnik (Makarska, Ploče, Ston) */
 [[42.5786,18.2178],[42.4530,18.5310]],                      /* Dubrovnik → Kotor (Cavtat, Herceg Novi) */
 [[42.4530,18.5310],[42.5786,18.2178],[42.8400,17.6970],[43.0560,17.4320],[43.2960,17.0180],[43.5167,16.2514]], /* Kotor → Šibenik */
 [[44.2980,15.8380],[44.7560,15.7060]],                      /* Šibenik → Rastoke (Gračac, Korenica) */
 [[45.4870,15.5470]]                                         /* Rastoke → Zagreb (via Karlovac) */
];
/* bate e voltas (cinza); Trieste tem página própria */
var BV=[
 {n:'Bled',    ll:[46.3683,14.1146],lado:'right'},
 {n:'Postojna',ll:[45.7740,14.2150],lado:'right'},
 {n:'Trieste', ll:[45.6495,13.7768],lado:'bottom',href:'trieste.html'}
];

/* ---------- mapa ---------- */
var map=L.map(box,{zoomControl:true,attributionControl:true,scrollWheelZoom:false,zoomSnap:0.25,worldCopyJump:false});
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
/* a roda do mouse só dá zoom depois de clicar no mapa (para não travar a rolagem da página) */
map.on('click',function(){map.scrollWheelZoom.enable()});
box.addEventListener('mouseleave',function(){map.scrollWheelZoom.disable()});

var OFF={left:[-15,0],right:[15,0],top:[0,-15],bottom:[0,15]};
function tip(layer,txt,lado,cls){layer.bindTooltip(txt,{permanent:true,direction:lado,offset:OFF[lado]||[0,0],className:'rm-lbl '+(cls||''),opacity:1})}

/* trechos: uma "moldura" clara por baixo + a linha tracejada */
var segs=[];
for(var i=0;i<S.length-1;i++){
 var pts=[S[i].ll].concat(VIA[i]||[],[S[i+1].ll]);
 if(i===5){pts=pts.map(function(p,j){return(j===0||j===pts.length-1)?p:[p[0]+0.018,p[1]+0.018]})} /* volta pelo mesmo corredor: leve afastamento para as duas linhas não se esconderem */
 L.polyline(pts,{className:'rm-case',interactive:false,smoothFactor:1}).addTo(map);
 segs.push(L.polyline(pts,{className:'rm-seg',interactive:false,smoothFactor:1}).addTo(map));
}

/* bate e voltas */
var tri=null;
BV.forEach(function(b){
 var c=L.circleMarker(b.ll,{radius:b.href?6:4.5,className:'rm-bv'+(b.href?' rm-tri':''),weight:1.5}).addTo(map);
 tip(c,b.n,b.lado,b.href?'rm-ti':'rm-sm');
 if(b.href){tri=c;c.bindPopup('<b>Trieste</b><br>Bate e volta de Ljubljana<br><a href="'+b.href+'#top">Abrir o passeio →</a>')}
});

/* etapas */
var pins=[];
S.forEach(function(s){
 var ico=L.divIcon({className:'',html:'<div class="rm-pin rm-f">'+s.num+'</div>',iconSize:[24,24],iconAnchor:[12-s.dx,12-s.dy],popupAnchor:[s.dx,-14+s.dy],tooltipAnchor:[s.dx,s.dy]});
 var m=L.marker(s.ll,{icon:ico,title:s.num+' · '+s.n,riseOnHover:true,keyboard:true}).addTo(map);
 m.bindPopup('<b>'+s.num+' · '+s.n+'</b><br><a href="'+s.href+'#top">Abrir a etapa →</a>');
 tip(m,s.n,s.lado);
 pins.push(m);
});

/* enquadra tudo */
var all=S.map(function(s){return s.ll}).concat(BV.map(function(b){return b.ll}));
var bounds=L.latLngBounds(all);
function fit(){map.invalidateSize();map.fitBounds(bounds,{paddingTopLeft:[36,34],paddingBottomRight:[36,40],animate:false})}
function zl(){box.classList.toggle('rm-zlow',map.getZoom()<6.75)}
map.on('zoomend',zl);
fit();zl();
window.addEventListener('resize',function(){clearTimeout(fit.t);fit.t=setTimeout(fit,200)});

/* ---------- tema claro/escuro: no escuro o mapa de base também escurece ---------- */
function lum(c){c=(c||'').trim();var r,g,b,m;
 if((m=c.match(/^#([0-9a-f]{3})$/i))){r=parseInt(m[1][0]+m[1][0],16);g=parseInt(m[1][1]+m[1][1],16);b=parseInt(m[1][2]+m[1][2],16)}
 else if((m=c.match(/^#([0-9a-f]{6})$/i))){r=parseInt(m[1].slice(0,2),16);g=parseInt(m[1].slice(2,4),16);b=parseInt(m[1].slice(4,6),16)}
 else if((m=c.match(/rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/))){r=+m[1];g=+m[2];b=+m[3]}
 else return 1;
 return(0.2126*r+0.7152*g+0.0722*b)/255}
function theme(){var bg=getComputedStyle(document.documentElement).getPropertyValue('--bg');box.classList.toggle('rm-dark',lum(bg)<0.4)}
theme();
try{new MutationObserver(theme).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','class']})}catch(e){}
try{window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change',theme)}catch(e){}

/* ---------- estados (chamado pelo dias.js) ---------- */
function cls(dayIdx,s,e){return dayIdx>=e?'d':dayIdx>=s?'c':'f'}
window.ROTAMAP={map:map,paint:function(dayIdx,STOPS){
 STOPS.forEach(function(x,i){
  var el=pins[i]&&pins[i].getElement();if(!el)return;var p=el.firstChild;if(!p)return;
  var k=cls(dayIdx,x[1],x[2]);
  p.className='rm-pin rm-'+k;p.textContent=k==='d'?'✓':String(i+1);
  pins[i].setZIndexOffset(k==='c'?1000:0)});
 if(tri){var te=tri.getElement();if(te){var k=dayIdx>=6?'d':dayIdx===5?'c':'f';te.classList.toggle('rm-d',k==='d');te.classList.toggle('rm-c',k==='c')}}
 segs.forEach(function(l,i){var el=l.getElement();if(el)el.classList.toggle('rm-done',dayIdx>=STOPS[i+1][1])})
}};
})();
