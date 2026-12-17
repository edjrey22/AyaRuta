import type { LngLat } from '../domain/geo';
import type { MapPalette } from '../domain/theme';
import { buildStyle, DEFAULT_TILES_URL, MAPLIBRE_VERSION, paletteUpdates, routePaint } from './mapStyle';

export interface MapHtmlOptions {
  center: LngLat;
  palette: MapPalette;
  libJs?: string;
  libCss?: string;
  tilesUrl?: string;
}

/**
 * Página del WebView: MapLibre GL JS con el estilo propio y las capas de la ruta.
 * Todas las capas de la ruta van después de los edificios para que nunca queden tapadas.
 */
export function buildMapHtml(o: MapHtmlOptions): string {
  const js = o.libJs ?? process.env.EXPO_PUBLIC_MAPLIBRE_JS ?? `https://unpkg.com/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.js`;
  const css = o.libCss ?? process.env.EXPO_PUBLIC_MAPLIBRE_CSS ?? `https://unpkg.com/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.css`;
  const style = buildStyle(o.palette, o.tilesUrl ?? process.env.EXPO_PUBLIC_TILES_URL ?? DEFAULT_TILES_URL);
  const rp = routePaint(o.palette);
  const boot = { style, center: o.center, route: rp, updates: paletteUpdates(o.palette) };
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"/>
<link rel="stylesheet" href="${css}"/>
<style>
html,body,#map{margin:0;padding:0;width:100%;height:100%;background:${o.palette.background};}
.maplibregl-ctrl-attrib{font:10px/1.3 sans-serif;opacity:.7}
.puck{width:46px;height:46px}
.veh{width:56px;height:50px;pointer-events:none}
.veh .pill{width:56px;height:40px;border-radius:14px;background:#fff;box-shadow:0 3px 8px rgba(20,33,61,.28);display:flex;align-items:center;justify-content:center;transform-origin:50% 100%}
.veh .pill svg{width:44px;height:29px}
.veh .tip{width:0;height:0;margin:-1px auto 0;border-left:7px solid transparent;border-right:7px solid transparent;border-top:9px solid #fff}
.veh.pop .pill{animation:pop .45s cubic-bezier(.3,1.6,.5,1)}
.veh.bob .pill{animation:bob 1.6s ease-in-out infinite}
@keyframes pop{from{transform:scale(.3);opacity:0}to{transform:scale(1);opacity:1}}
@keyframes bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
</style></head><body><div id="map"></div>
<script src="${js}"></script>
<script>
(function(){
  var BOOT=${JSON.stringify(boot)};
  var RN=window.ReactNativeWebView;
  function send(m){ if(RN) RN.postMessage(JSON.stringify(m)); else (window.__out=window.__out||[]).push(m); }
  window.onerror=function(msg){ send({type:'error',message:String(msg)}); };
  if(!window.maplibregl){ send({type:'error',message:'No se pudo cargar el mapa 3D (sin conexión)'}); return; }
  var EMPTY={type:'FeatureCollection',features:[]};
  var color=BOOT.route, pending=[], ready=false, puck=null, badge=null, drawRaf=0;
  var map=new maplibregl.Map({container:'map',style:BOOT.style,center:BOOT.center,zoom:15.5,pitch:0,
    maxPitch:70,attributionControl:{compact:true},antialias:true,fadeDuration:0});
  map.setLight && map.on('style.load',function(){ map.setLight({anchor:'map',position:[1.4,200,35],intensity:.4}); });
  function line(c){ return {type:'Feature',geometry:{type:'LineString',coordinates:c},properties:{}}; }
  function src(id){ return map.getSource(id); }
  function gradientUntil(t){
    if(t>=1) return color.gradient;
    var a=Math.max(0.0001,t);
    return ['interpolate',['linear'],['line-progress'],0,color.gradient[4],a,color.gradient[6],Math.min(1,a+0.0001),'rgba(0,0,0,0)',1,'rgba(0,0,0,0)'];
  }
  function addLayers(){
    map.addSource('ruta',{type:'geojson',data:EMPTY,lineMetrics:true});
    map.addSource('ruta-hecha',{type:'geojson',data:EMPTY});
    map.addSource('destino',{type:'geojson',data:EMPTY});
    var w=function(a,b){return ['interpolate',['exponential',2],['zoom'],13,a,18,b];};
    // La calle completa por donde va la ruta, resaltada con el ancho de la vía.
    map.addLayer({id:'ruta-calle',type:'line',source:'ruta',layout:{'line-cap':'round','line-join':'round'},
      paint:{'line-color':color.gradient[4],'line-width':w(8,44),'line-opacity':.22}});
    map.addLayer({id:'ruta-halo',type:'line',source:'ruta',layout:{'line-cap':'round','line-join':'round'},
      paint:{'line-color':color.gradient[4],'line-width':w(10,60),'line-blur':w(6,30),'line-opacity':color.glowOpacity}});
    map.addLayer({id:'ruta-hecha',type:'line',source:'ruta-hecha',layout:{'line-cap':'round','line-join':'round'},
      paint:{'line-color':color.done,'line-width':w(4,16)}});
    map.addLayer({id:'ruta',type:'line',source:'ruta',layout:{'line-cap':'round','line-join':'round'},
      paint:{'line-width':w(5,18),'line-gradient':color.gradient}});
    map.addLayer({id:'destino-halo',type:'circle',source:'destino',paint:{'circle-radius':20,'circle-color':color.destination,'circle-opacity':.22}});
    map.addLayer({id:'destino',type:'circle',source:'destino',paint:{'circle-radius':10,'circle-color':color.destination,'circle-stroke-color':'#FFFFFF','circle-stroke-width':3}});
  }
  function ensurePuck(){
    if(puck) return puck;
    var el=document.createElement('div'); el.className='puck';
    el.innerHTML='<svg viewBox="0 0 46 46"><circle cx="23" cy="23" r="21" fill="#3D6BE0" fill-opacity=".18"/><path d="M23 7 L35 36 L23 29 L11 36 Z" fill="#fff" stroke="#2B50AA" stroke-width="3" stroke-linejoin="round"/></svg>';
    puck=new maplibregl.Marker({element:el,rotationAlignment:'map',pitchAlignment:'map'}).setLngLat(BOOT.center).addTo(map);
    return puck;
  }
  // Mini imagen del vehículo elegido (spec 011): flota sobre la flecha, siempre de frente a la pantalla.
  function placePuck(p,rot){ ensurePuck().setLngLat(p); if(rot!=null) puck.setRotation(rot); if(badge) badge.setLngLat(p); }
  function setVehicle(m){
    if(!badge){ var el=document.createElement('div'); el.className='veh';
      el.innerHTML='<div class="pill"></div><div class="tip"></div>';
      badge=new maplibregl.Marker({element:el,anchor:'bottom',offset:[0,-20],rotationAlignment:'viewport',pitchAlignment:'viewport'})
        .setLngLat(puck?puck.getLngLat():BOOT.center).addTo(map); }
    var root=badge.getElement(); root.querySelector('.pill').innerHTML=m.svg;
    root.setAttribute('aria-label',m.label||'');
    root.className='veh'; void root.offsetWidth; root.className='veh'+(m.animate?' pop':'');
    if(m.animate) setTimeout(function(){ root.className='veh bob'; },460);
  }
  // ---- Seguimiento continuo: la flecha, la cámara y el trazo avanzan en cada cuadro ----
  var R=null, F={shown:0,from:0,to:0,t0:0,dur:0,bearing:null,flying:false,raf:0,last:0,cam:null,drawn:-1};
  window.__ayaFollow=F; // inspección en pruebas de suavidad
  var RAD=Math.PI/180;
  function hav(a,b){ var dLa=(b[1]-a[1])*RAD, dLo=(b[0]-a[0])*RAD; var h=Math.sin(dLa/2)*Math.sin(dLa/2)+Math.cos(a[1]*RAD)*Math.cos(b[1]*RAD)*Math.sin(dLo/2)*Math.sin(dLo/2); return 12742000*Math.asin(Math.min(1,Math.sqrt(h))); }
  function brg(a,b){ var y=Math.sin((b[0]-a[0])*RAD)*Math.cos(b[1]*RAD); var x=Math.cos(a[1]*RAD)*Math.sin(b[1]*RAD)-Math.sin(a[1]*RAD)*Math.cos(b[1]*RAD)*Math.cos((b[0]-a[0])*RAD); return (Math.atan2(y,x)/RAD+360)%360; }
  function setGeometry(c){ var cum=[0]; for(var i=1;i<c.length;i++) cum.push(cum[i-1]+hav(c[i-1],c[i])); R={c:c,cum:cum,len:cum[cum.length-1]}; }
  function at(s){ var c=R.c, cum=R.cum, n=c.length; if(n<2) return {p:c[0],i:0}; s=Math.max(0,Math.min(R.len,s)); var i=0; while(i<n-2 && cum[i+1]<s) i++; var L=cum[i+1]-cum[i], t=L?(s-cum[i])/L:0; return {p:[c[i][0]+(c[i+1][0]-c[i][0])*t, c[i][1]+(c[i+1][1]-c[i][1])*t], i:i}; }
  function turn(a,b){ return ((b-a+540)%360)-180; }
  function stopFollow(){ cancelAnimationFrame(F.raf); F.raf=0; }
  // Posición mostrada en el instante now (no la del último cuadro, que puede ser vieja).
  function alongAt(now){ var k=F.dur>0?Math.min(1,(now-F.t0)/F.dur):1; return F.from+(F.to-F.from)*k; }
  function frame(now){
    F.raf=requestAnimationFrame(frame);
    if(!R || F.flying) return;
    var s=alongAt(now); F.shown=s;
    var here=at(s), ahead=at(Math.min(R.len,s+25));
    var target=hav(here.p,ahead.p)>1?brg(here.p,ahead.p):(F.bearing||0);
    var dt=F.last?Math.min(100,now-F.last):16; F.last=now;
    // El rumbo gira de forma suave en las esquinas (suavizado exponencial, ~0,4 s).
    F.bearing=F.bearing==null?target:(F.bearing+turn(F.bearing,target)*Math.min(1,dt/400)+360)%360;
    placePuck(here.p,F.bearing);
    var cam=F.cam; map.jumpTo({center:here.p,bearing:F.bearing,pitch:cam.pitch,zoom:cam.zoom,padding:{top:cam.offsetTop||0,bottom:0,left:0,right:0}});
    if(Math.abs(s-F.drawn)>0.5){ F.drawn=s; src('ruta-hecha').setData(line(R.c.slice(0,here.i+1).concat([here.p]))); src('ruta').setData(line([here.p].concat(R.c.slice(here.i+1)))); }
  }
  function follow(m){
    if(!R) return;
    F.cam=m.camera;
    if(m.first){
      var s0=at(m.along), a0=at(Math.min(R.len,m.along+25));
      F.shown=F.from=F.to=m.along; F.bearing=brg(s0.p,a0.p); F.dur=0;
      if(m.flyMs>0){ F.flying=true; map.easeTo({center:s0.p,bearing:F.bearing,pitch:m.camera.pitch,zoom:m.camera.zoom,padding:{top:m.camera.offsetTop||0,bottom:0,left:0,right:0},duration:m.flyMs});
        setTimeout(function(){ F.flying=false; F.t0=performance.now(); F.last=0; }, m.flyMs); }
    } else {
      // Parte de lo que se ve ahora: nunca salta ni retrocede.
      var now=performance.now(), cur=F.flying?F.shown:alongAt(now);
      F.from=cur; F.to=Math.max(cur,m.along); F.t0=now; F.dur=m.durationMs;
    }
    if(!F.raf) F.raf=requestAnimationFrame(frame);
  }

  var api={
    setPalette:function(m){
      color=m.route; document.body.style.background=m.background;
      m.updates.forEach(function(u){ try{ if(map.getLayer(u[0])) map.setPaintProperty(u[0],u[1],u[2]); }catch(e){} });
    },
    setRoute:function(m){
      cancelAnimationFrame(drawRaf);
      stopFollow(); setGeometry(m.coords); F.bearing=null;
      src('ruta').setData(line(m.coords)); src('ruta-hecha').setData(EMPTY);
      src('destino').setData({type:'Feature',geometry:{type:'Point',coordinates:m.coords[m.coords.length-1]},properties:{}});
      var b=new maplibregl.LngLatBounds(m.coords[0],m.coords[0]); m.coords.forEach(function(c){b.extend(c);});
      var cam=map.cameraForBounds(b,{padding:{top:90,bottom:m.fit.bottom,left:40,right:40},pitch:m.fit.pitch,bearing:m.fit.bearing||0});
      map.easeTo({center:cam.center,zoom:Math.min(17,cam.zoom+0.4),padding:{top:0,bottom:0,left:0,right:0},pitch:m.fit.pitch,bearing:m.fit.bearing||0,duration:m.fit.durationMs});
      placePuck(m.coords[0],null);
      if(m.drawMs>0){
        var t0=performance.now();
        (function step(now){ var t=Math.min(1,(now-t0)/m.drawMs); t=1-Math.pow(1-t,3);
          map.setPaintProperty('ruta','line-gradient',gradientUntil(t)); if(t<1) drawRaf=requestAnimationFrame(step); })(t0);
      } else map.setPaintProperty('ruta','line-gradient',color.gradient);
    },
    setProgress:function(m){ src('ruta-hecha').setData(line(m.done)); src('ruta').setData(line(m.rest)); },
    setPuck:function(m){ stopFollow(); placePuck(m.at,m.heading); },
    setVehicle:function(m){ setVehicle(m); },
    camera:function(m){ var t=m.target; map.easeTo({center:t.center,bearing:t.bearing,pitch:t.pitch,zoom:t.zoom,padding:{top:t.offsetTop||0,bottom:0,left:0,right:0},duration:t.duration,easing:function(x){return x;}}); },
    follow:function(m){ follow(m); },
    arrive:function(m){
      stopFollow(); if(R){ src('ruta-hecha').setData(line(R.c)); src('ruta').setData(EMPTY); }
      if(m.pulseMs<=0) return; var t0=performance.now();
      (function step(now){ var t=Math.min(1,(now-t0)/m.pulseMs);
        map.setPaintProperty('destino-halo','circle-radius',20+40*t); map.setPaintProperty('destino-halo','circle-opacity',.35*(1-t));
        if(t<1) requestAnimationFrame(step); })(t0);
    }
  };
  // Se cuenta con el builder de la paleta en la app: aquí solo se aplican los valores recibidos.
  window.AyaNav={handle:function(m){ if(!ready){ pending.push(m); return; } var f=api[m.type]; if(f) f(m); }};
  map.on('load',function(){
    addLayers(); ready=true;
    var p=pending; pending=[]; p.forEach(function(m){ var f=api[m.type]; if(f) f(m); });
    send({type:'ready'});
  });
  map.on('error',function(e){ var msg=e&&e.error&&e.error.message; if(msg && /fetch|Network/i.test(msg)) send({type:'error',message:'Sin conexión para descargar el mapa 3D'}); });
})();
</script></body></html>`;
}
