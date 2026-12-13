/**
 * Página HTML que corre dentro del WebView: MapLibre GL JS con teselas vectoriales de OpenStreetMap
 * (OpenFreeMap), edificios extruidos en 3D, líneas de tráfico y columnas hexagonales H3.
 * Expo Go no admite módulos nativos de mapas 3D; MapLibre en un WebView sí funciona en Expo Go.
 */
export const MAPLIBRE_VERSION = '5.24.1';
export const DEFAULT_STYLE = 'https://tiles.openfreemap.org/styles/liberty';

export interface MapHtmlOptions {
  libJs?: string;
  libCss?: string;
  styleUrl?: string;
  center: [number, number];
}

export function buildMapHtml(o: MapHtmlOptions): string {
  // Variables opcionales para usar un MapLibre o un estilo propios (servidor institucional o sin conexión).
  const js = o.libJs ?? process.env.EXPO_PUBLIC_MAPLIBRE_JS ?? `https://unpkg.com/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.js`;
  const css = o.libCss ?? process.env.EXPO_PUBLIC_MAPLIBRE_CSS ?? `https://unpkg.com/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.css`;
  const style = o.styleUrl ?? process.env.EXPO_PUBLIC_MAP_STYLE ?? DEFAULT_STYLE;
  return `<!DOCTYPE html>
<html lang="es"><head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"/>
<link rel="stylesheet" href="${css}"/>
<style>
  html,body,#map{margin:0;padding:0;width:100%;height:100%;background:#F2F1EE;}
  .maplibregl-ctrl-attrib{font:11px/1.3 sans-serif;background:rgba(255,255,255,.75)!important;}
  .maplibregl-ctrl-bottom-right{bottom:6px;}
</style>
</head><body><div id="map"></div>
<script src="${js}"></script>
<script>
(function(){
  var RN = window.ReactNativeWebView;
  function send(m){ if(RN) RN.postMessage(JSON.stringify(m)); else window.__aya_out=(window.__aya_out||[]).concat([m]); }
  window.onerror=function(msg){ send({type:'error',msg:String(msg)}); };
  if(!window.maplibregl){ send({type:'error',msg:'No se pudo cargar MapLibre (sin conexión)'}); return; }

  // Paleta: tráfico estilo navegador (verde → rojo) y columnas H3 en la rampa de cochinilla del sistema de diseño.
  var TRAFFIC=['#1E9E5A','#9CC93B','#F2A900','#E8541E','#A3141B'];
  var HEAT=['#F6DCE5','#EBA3BC','#D45A87','#B01E57','#6E0B33'];
  var EMPTY={type:'FeatureCollection',features:[]};
  var network=null, pending=[];

  var map=new maplibregl.Map({container:'map',style:'${style}',center:[${o.center[0]},${o.center[1]}],zoom:15.4,pitch:58,bearing:-18,maxPitch:75,attributionControl:{compact:true},antialias:true});

  function recolor(){
    var layers=map.getStyle().layers||[];
    layers.forEach(function(l){
      var id=l.id;
      try{
        if(l.type==='background') map.setPaintProperty(id,'background-color','#F2F1EE');
        else if(l.type==='fill' && /water/.test(id)) map.setPaintProperty(id,'fill-color','#AAD3F2');
        else if(l.type==='fill' && /(park|grass|wood|forest|landcover|green|cemetery|pitch)/.test(id)) map.setPaintProperty(id,'fill-color','#CDE8C2');
        else if(l.type==='fill' && /(landuse|residential)/.test(id)) map.setPaintProperty(id,'fill-color','#EEECE7');
        else if(l.type==='line' && /casing/.test(id) && /(road|highway|street|minor|major|primary|secondary|tertiary|motorway|trunk)/.test(id)) map.setPaintProperty(id,'line-color','#D6D3CD');
        else if(l.type==='line' && /(motorway|trunk)/.test(id)) map.setPaintProperty(id,'line-color','#FBD976');
        else if(l.type==='line' && /(primary|secondary)/.test(id)) map.setPaintProperty(id,'line-color','#FFF6D6');
        else if(l.type==='line' && /(road|street|minor|tertiary|service|track)/.test(id) && !/(rail|path|cycle|ferry|boundary)/.test(id)) map.setPaintProperty(id,'line-color','#FFFFFF');
        else if(l.type==='fill' && /building/.test(id)) map.setPaintProperty(id,'fill-color','#E4E1DB');
      }catch(e){}
    });
  }

  function ensureBuildings3d(){
    var has=(map.getStyle().layers||[]).some(function(l){return l.type==='fill-extrusion';});
    var src=Object.keys(map.getStyle().sources).find(function(k){return map.getStyle().sources[k].type==='vector';});
    if(!has && src){
      map.addLayer({id:'aya-buildings-3d',type:'fill-extrusion',source:src,'source-layer':'building',minzoom:14,
        paint:{'fill-extrusion-color':'#E6E3DD','fill-extrusion-height':['coalesce',['get','render_height'],6],
               'fill-extrusion-base':['coalesce',['get','render_min_height'],0],'fill-extrusion-opacity':0.92}});
    } else {
      (map.getStyle().layers||[]).forEach(function(l){ if(l.type==='fill-extrusion'){ try{ map.setPaintProperty(l.id,'fill-extrusion-color','#E6E3DD'); map.setPaintProperty(l.id,'fill-extrusion-opacity',0.92);}catch(e){} } });
    }
  }

  function addOwnLayers(){
    map.addSource('traffic',{type:'geojson',data:EMPTY});
    map.addSource('hex',{type:'geojson',data:EMPTY});
    map.addSource('route-usual',{type:'geojson',data:EMPTY});
    map.addSource('route-dyn',{type:'geojson',data:EMPTY});
    map.addSource('signals',{type:'geojson',data:EMPTY});
    map.addSource('alerts',{type:'geojson',data:EMPTY});
    map.addSource('pins',{type:'geojson',data:EMPTY});
    var lvl=['coalesce',['feature-state','lvl'],-1];
    map.addLayer({id:'traffic',type:'line',source:'traffic',layout:{'line-cap':'round','line-join':'round'},
      paint:{'line-color':['match',lvl,0,TRAFFIC[0],1,TRAFFIC[1],2,TRAFFIC[2],3,TRAFFIC[3],4,TRAFFIC[4],'rgba(0,0,0,0)'],
             'line-width':['interpolate',['linear'],['zoom'],13,['match',['get','major'],1,2.5,1],17,['match',['get','major'],1,7,3.5]],
             'line-opacity':['case',['>=',lvl,0],0.95,0]}});
    map.addLayer({id:'hex',type:'fill-extrusion',source:'hex',
      paint:{'fill-extrusion-color':['match',['get','c'],0,HEAT[0],1,HEAT[1],2,HEAT[2],3,HEAT[3],HEAT[4]],
             'fill-extrusion-height':['get','h'],'fill-extrusion-base':0,'fill-extrusion-opacity':0.86}});
    map.addLayer({id:'route-usual',type:'line',source:'route-usual',layout:{'line-cap':'round','line-join':'round'},
      paint:{'line-color':'#5F6B85','line-width':5,'line-dasharray':[1.2,1.4],'line-opacity':0.9}});
    map.addLayer({id:'route-dyn-casing',type:'line',source:'route-dyn',layout:{'line-cap':'round','line-join':'round'},
      paint:{'line-color':'#14306E','line-width':11}});
    map.addLayer({id:'route-dyn',type:'line',source:'route-dyn',layout:{'line-cap':'round','line-join':'round'},
      paint:{'line-color':'#3D6BE0','line-width':7}});
    map.addLayer({id:'signals',type:'circle',source:'signals',minzoom:14.5,
      paint:{'circle-radius':['interpolate',['linear'],['zoom'],14.5,2.5,18,6],'circle-color':'#14213D','circle-stroke-color':'#FFFFFF','circle-stroke-width':1.5}});
    map.addLayer({id:'alerts-halo',type:'circle',source:'alerts',paint:{'circle-radius':18,'circle-color':'#B01E57','circle-opacity':0.18}});
    map.addLayer({id:'alerts',type:'circle',source:'alerts',paint:{'circle-radius':9,'circle-color':'#B01E57','circle-stroke-color':'#FFFFFF','circle-stroke-width':2.5}});
    map.addLayer({id:'pins',type:'circle',source:'pins',
      paint:{'circle-radius':['match',['get','k'],'origin',8,10],'circle-color':['match',['get','k'],'origin','#FFFFFF','#B01E57'],
             'circle-stroke-color':['match',['get','k'],'origin','#3D6BE0','#FFFFFF'],'circle-stroke-width':['match',['get','k'],'origin',4,3]}});
  }

  function fc(features){ return {type:'FeatureCollection',features:features}; }
  function line(coords,props){ return {type:'Feature',geometry:{type:'LineString',coordinates:coords},properties:props||{}}; }
  function pt(c,props){ return {type:'Feature',geometry:{type:'Point',coordinates:c},properties:props||{}}; }

  var api={
    setNetwork:function(m){ network=m; map.getSource('traffic').setData(fc(m.segments.map(function(s,i){ return {type:'Feature',id:i,geometry:{type:'LineString',coordinates:s.c},properties:{major:s.m}}; }))); },
    setLevels:function(m){ if(!network) return; for(var i=0;i<m.levels.length;i++){ map.setFeatureState({source:'traffic',id:i},{lvl:m.levels[i]}); } },
    setHex:function(m){ map.getSource('hex').setData(fc(m.cells.map(function(c){ return {type:'Feature',geometry:{type:'Polygon',coordinates:[c.b]},properties:{h:c.h,c:c.c}}; }))); },
    setSignals:function(m){ map.getSource('signals').setData(fc(m.points.map(function(p){return pt(p);}))); },
    setAlerts:function(m){ map.getSource('alerts').setData(fc(m.alerts.map(function(a){return pt(a.at,{t:a.title});}))); },
    setRoutes:function(m){
      map.getSource('route-usual').setData(m.usual?fc([line(m.usual)]):EMPTY);
      map.getSource('route-dyn').setData(m.dynamic?fc([line(m.dynamic)]):EMPTY);
      if(m.fit && m.dynamic && m.dynamic.length>1){
        var b=new maplibregl.LngLatBounds(m.dynamic[0],m.dynamic[0]);
        m.dynamic.concat(m.usual||[]).forEach(function(c){b.extend(c);});
        map.fitBounds(b,{padding:{top:170,bottom:m.bottom||320,left:50,right:70},pitch:map.getPitch(),bearing:map.getBearing(),duration:900});
      }
    },
    setPins:function(m){ var f=[]; if(m.origin) f.push(pt(m.origin,{k:'origin'})); if(m.dest) f.push(pt(m.dest,{k:'dest'})); map.getSource('pins').setData(fc(f)); },
    setLayers:function(m){ Object.keys(m).forEach(function(k){
      var ids={traffic:['traffic'],hex:['hex'],signals:['signals'],alerts:['alerts','alerts-halo']}[k]||[];
      ids.forEach(function(id){ if(map.getLayer(id)) map.setLayoutProperty(id,'visibility',m[k]?'visible':'none'); }); }); },
    set3D:function(m){ map.easeTo({pitch:m.on?58:0,bearing:m.on?-18:0,duration:800}); },
    resetNorth:function(){ map.easeTo({bearing:0,duration:500}); },
    flyTo:function(m){ map.flyTo({center:m.center,zoom:m.zoom||16,duration:900}); }
  };
  window.AyaRuta={handle:function(msg){ if(!api.ready){ pending.push(msg); return; } var f=api[msg.type]; if(f) f(msg); }};
  function flush(){ api.ready=true; var p=pending; pending=[]; p.forEach(function(m){ var f=api[m.type]; if(f) f(m); }); }

  map.on('load',function(){
    recolor(); ensureBuildings3d(); addOwnLayers(); flush();
    send({type:'ready'});
  });
  map.on('click',function(e){ send({type:'press',lngLat:[e.lngLat.lng,e.lngLat.lat]}); });
  map.on('rotateend',function(){ send({type:'camera',bearing:map.getBearing(),pitch:map.getPitch()}); });
  map.on('pitchend',function(){ send({type:'camera',bearing:map.getBearing(),pitch:map.getPitch()}); });
  map.on('moveend',function(){ send({type:'camera',bearing:map.getBearing(),pitch:map.getPitch()}); });
  map.on('error',function(e){ if(e && e.error && /Failed to fetch|NetworkError/.test(String(e.error.message))) send({type:'error',msg:'Sin conexión para descargar el mapa base'}); });
})();
</script></body></html>`;
}
