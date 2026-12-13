// Script de verificación: genera la página del mapa con MapLibre local para revisarla en un navegador de escritorio.
import { writeFileSync } from 'fs';
import { buildMapHtml } from '../src/map/mapHtml';
writeFileSync(process.argv[2], buildMapHtml({ center: [-74.22584, -13.16027], libJs: 'maplibre-gl.js', libCss: 'maplibre-gl.css', styleUrl: process.argv[3] }));
