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
  var color=BOOT.route, pending=[], ready=false, puck=null, drawRaf=0;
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
  var api={
    setPalette:function(m){
      color=m.route; document.body.style.background=m.background;
      m.updates.forEach(function(u){ try{ if(map.getLayer(u[0])) map.setPaintProperty(u[0],u[1],u[2]); }catch(e){} });
    },
    setRoute:function(m){
      cancelAnimationFrame(drawRaf);
      src('ruta').setData(line(m.coords)); src('ruta-hecha').setData(EMPTY);
      src('destino').setData({type:'Feature',geometry:{type:'Point',coordinates:m.coords[m.coords.length-1]},properties:{}});
      var b=new maplibregl.LngLatBounds(m.coords[0],m.coords[0]); m.coords.forEach(function(c){b.extend(c);});
      var cam=map.cameraForBounds(b,{padding:{top:90,bottom:m.fit.bottom,left:40,right:40},pitch:m.fit.pitch,bearing:m.fit.bearing||0});
      map.easeTo({center:cam.center,zoom:Math.min(17,cam.zoom+0.4),padding:{top:0,bottom:0,left:0,right:0},pitch:m.fit.pitch,bearing:m.fit.bearing||0,duration:m.fit.durationMs});
      ensurePuck().setLngLat(m.coords[0]);
      if(m.drawMs>0){
        var t0=performance.now();
        (function step(now){ var t=Math.min(1,(now-t0)/m.drawMs); t=1-Math.pow(1-t,3);
          map.setPaintProperty('ruta','line-gradient',gradientUntil(t)); if(t<1) drawRaf=requestAnimationFrame(step); })(t0);
      } else map.setPaintProperty('ruta','line-gradient',color.gradient);
    },
    setProgress:function(m){ src('ruta-hecha').setData(line(m.done)); src('ruta').setData(line(m.rest)); },
    setPuck:function(m){ ensurePuck().setLngLat(m.at).setRotation(m.heading); },
    camera:function(m){ var t=m.target; map.easeTo({center:t.center,bearing:t.bearing,pitch:t.pitch,zoom:t.zoom,padding:{top:t.offsetTop||0,bottom:0,left:0,right:0},duration:t.duration,easing:function(x){return x;}}); },
    arrive:function(m){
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
