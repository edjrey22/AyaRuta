import sys, os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
OUT=sys.argv[1]; os.makedirs(OUT,exist_ok=True)
F=TTFont('/tmp/font/package/700Bold/AtkinsonHyperlegible_700Bold.ttf')
gs=F.getGlyphSet(); cm=F.getBestCmap()
# Paleta tomada del Arco del Triunfo de Ayacucho y su entorno
C=dict(rojo='#B83A2E',rojoL='#E0604F',blanco='#F4F0EA',amarillo='#E2AE34',verde='#3F6B4A',cielo='#3D7CB0',ink='#14213D',white='#FFFFFF')

def glyphs(text,x,fill,cls=False):
    s=''
    for i,ch in enumerate(text):
        p=SVGPathPen(gs); g=cm[ord(ch)]; gs[g].draw(p)
        c=f' class="l l{i}"' if cls else ''
        s+=f'<g{c}><path d="{p.getCommands()}" fill="{fill}" transform="translate({x} 0) scale(1 -1)"/></g>'; x+=gs[g].width
    return s,x

def arco(body,trim,road,dash,detail=True,cls=False,pin=None):
    """A con forma del Arco del Triunfo: cuerpo rojo, archivolta y cornisa blancas, reloj y pináculos.
    Origen en la línea base; ancho de avance 690."""
    k=lambda n: f' class="{n}"' if cls else ''
    s=(f'<g{k("arch")}>'
       f'<path d="M30 0 L30 -365 A315 315 0 0 1 660 -365 L660 0 L510 0 L510 -365 A165 165 0 0 0 180 -365 L180 0 Z" fill="{body}"/>'
       f'<rect x="180" y="-262" width="330" height="96" fill="{body}"/>')
    if detail:
        # moldura blanca embutida en el cuerpo rojo, como la archivolta del arco
        s+=(f'<path d="M142 -206 L142 -365 A203 203 0 0 1 548 -365 L548 -206 L526 -206 L526 -365 A181 181 0 0 0 164 -365 L164 -206 Z" fill="{trim}"/>'
            f'<rect x="142" y="-228" width="406" height="22" fill="{trim}"/>')
    s+='</g>'
    pc=pin or (trim if detail else body)
    s+=(f'<g{k("espa")}>'
        f'<path d="M222 -640 L222 -728 L268 -728 L268 -790 L422 -790 L422 -728 L468 -728 L468 -640 Z" fill="{body}"/>')
    if detail:
        s+=(f'<rect x="205" y="-664" width="280" height="26" fill="{trim}"/>'
            f'<circle cx="345" cy="-728" r="34" fill="{trim}"/>'
            f'<path d="M345 -750 L345 -728 L361 -716" stroke="{body}" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"{k("hands")}/>')
    s+=(f'<path d="M230 -726 L247 -782 L264 -726 Z" fill="{pc}"/><path d="M426 -726 L443 -782 L460 -726 Z" fill="{pc}"/>'
        f'<path d="M322 -788 L345 -870 L368 -788 Z" fill="{pc}"/><circle cx="345" cy="-884" r="15" fill="{pc}"/>'
        '</g>')
    s+=f'<g{k("road")}><path d="M318 -166 L372 -166 L482 0 L208 0 Z" fill="{road}"/>'
    if dash: s+=f'<path d="M345 -150 L345 0" stroke="{dash}" stroke-width="14" stroke-dasharray="32 22"{k("dash")}/>'
    return s+'</g>'

def logotipo(dark=False,cls=False,bg=True):
    ink=C['blanco'] if dark else C['ink']; back=C['ink'] if dark else C['white']
    body=C['rojoL'] if dark else C['rojo']
    s=arco(body,C['blanco'],C['amarillo'],back,True,cls,pin=None if dark else body)
    t,x=glyphs('yaRuta',720,ink,cls); s+=t
    x0,y0,w,h=-60,-960,x+120,1220
    r=f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="{back}"/>' if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="{x0} {y0} {w} {h}">{r}{s}</svg>'

def mark(scale,cx,base,body,trim,road,dash,detail=True):
    return f'<g transform="translate({cx} {base}) scale({scale}) translate(-345 0)">{arco(body,trim,road,dash,detail)}</g>'
SC=f'<rect width="1024" height="1024" fill="{C["cielo"]}"/><path d="M0 720 C 160 610, 300 650, 430 600 S 780 560, 1024 680 L1024 1024 L0 1024 Z" fill="{C["verde"]}"/>'
M_ICON=mark(0.80,512,912,C['rojo'],C['blanco'],C['amarillo'],C['rojo'])
M_FG=mark(0.50,512,752,C['rojo'],C['blanco'],C['amarillo'],C['rojo'])
def wrap(x): return f'<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">{x}</svg>'
files={
 'ayaruta_logotipo.svg':logotipo(),
 'ayaruta_logotipo_oscuro.svg':logotipo(True),
 'ayaruta_logotipo_transparente.svg':logotipo(bg=False),
 'ayaruta_icono.svg':wrap(f'<clipPath id="r"><rect width="1024" height="1024" rx="224"/></clipPath><g clip-path="url(#r)">{SC}{M_ICON}</g>'),
 'ayaruta_icono_cuadrado.svg':wrap(SC+M_ICON),
 'android_fg.svg':wrap(M_FG),
 'android_bg.svg':wrap(SC.replace('720 C 160 610, 300 650, 430 600 S 780 560, 1024 680','700 C 160 640, 300 660, 430 630 S 780 610, 1024 690')),
 'android_mono.svg':wrap(mark(0.50,512,752,'#FFFFFF','#FFFFFF','#FFFFFF',None,False)),
 'splash.svg':wrap(mark(0.62,512,700,C['rojo'],C['blanco'],C['amarillo'],C['white'])),
}
for n,c in files.items(): open(f'{OUT}/{n}','w').write(c)
open(f'{OUT}/_anim_logotipo.svg','w').write(logotipo(cls=True))
