# -*- coding: utf-8 -*-
"""Genera docs/manual-usuario/fuente/manual-v4.html (manual de AmiOriente organizado por el flujo real del pedido)."""
import sys, json, os
PAGS = json.load(open(sys.argv[2])) if len(sys.argv) > 2 and os.path.exists(sys.argv[2]) else {}

VERSION = 'Diciembre 2026 · v5'
# Logo de la marca: se incrusta el SVG de la app (public/logo.svg) para que cada manual quede autocontenido.
import base64
_RAIZ = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(sys.argv[0])), '..', '..'))
LOGO_URI = 'data:image/svg+xml;base64,' + base64.b64encode(open(os.path.join(_RAIZ, 'public', 'logo.svg'), 'rb').read()).decode()
CSS = r'''
@page { size: A4; margin: 20mm 15mm 18mm;
  @top-left { content: "AMIORIENTE · MANUAL DE OPERACIÓN Y DE USUARIO"; font: 600 6.5pt Arial, sans-serif; letter-spacing:.08em; color:#6b7280; }
  @top-right { content: "VERSIÓN DICIEMBRE 2026 · V5"; font: 600 6.5pt Arial, sans-serif; letter-spacing:.08em; color:#6b7280; }
  @bottom-right { content: counter(page); font: 7.5pt Arial, sans-serif; color:#6b7280; } }
@page portada { margin:0; @top-left{content:none} @top-right{content:none} @bottom-right{content:none} }
@page parte { margin:0; @top-left{content:none} @top-right{content:none} @bottom-right{content:none} }
:root { --verde:#166534; --verde-claro:#dcfce7; --texto:#1f2937; --gris:#6b7280; --borde:#e5e7eb; --negocio:#b45309; --dom:#6d28d9; --admin:#1e3a8a; --plat:#475569; }
* { box-sizing:border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin:0; font-family: Arial, Helvetica, sans-serif; color:var(--texto); font-size:9.6pt; line-height:1.45; }
h1 { font-size:19pt; margin:0 0 3mm; line-height:1.2; }
h2 { font-size:13pt; margin:5.5mm 0 2mm; line-height:1.25; break-after:avoid; }
h3 { font-size:10.6pt; margin:3.8mm 0 1.3mm; color:var(--verde); break-after:avoid; }
p { margin:0 0 2.2mm; }
.kicker { font-size:7.5pt; font-weight:bold; letter-spacing:.12em; text-transform:uppercase; color:var(--verde); margin:0 0 1.5mm; }
.cap { break-before:page; }
.lead { font-size:10.4pt; color:#374151; margin-bottom:3mm; }
.portada { page:portada; width:210mm; height:297mm; padding:14mm; break-after:page; }
.portada .caja { height:100%; border-radius:7mm; background:linear-gradient(#f7eee1,#efe1cf); display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; padding:0 16mm; }
.logo { width:24mm; height:24mm; background:#fff; border-radius:5mm; padding:2.4mm; margin-bottom:8mm; box-shadow:0 1mm 3mm rgba(0,0,0,.12); }
.portada h1 { font-size:36pt; margin:0 0 5mm; }
.portada .sub { color:#4b5563; font-size:12.5pt; margin-bottom:8mm; line-height:1.45; }
.chips { display:flex; flex-wrap:wrap; justify-content:center; gap:2.4mm; margin-bottom:9mm; }
.chips span { background:#fff; border:1px solid var(--borde); border-radius:99px; padding:1.2mm 4mm; font-size:8.5pt; }
.panel { background:#fff; border:1px solid var(--borde); border-radius:3mm; padding:4mm 6mm; font-size:9.2pt; margin-bottom:6mm; text-align:left; }
.version { color:#4b5563; font-size:9.5pt; }
.parte { page:parte; width:210mm; height:297mm; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; padding:0 22mm; break-before:page; color:#111827; }
.parte .letra { font-size:8.5pt; font-weight:bold; letter-spacing:.2em; text-transform:uppercase; margin-bottom:5mm; }
.parte h1 { font-size:34pt; margin-bottom:6mm; }
.parte p { font-size:12.5pt; color:#374151; max-width:140mm; }
.parte .lista { margin-top:9mm; text-align:left; font-size:10.5pt; background:rgba(255,255,255,.75); border-radius:3mm; padding:5mm 8mm; }
.parte .lista div { margin:1.4mm 0; }
.tabla { width:100%; border-collapse:collapse; margin:1.5mm 0 3.5mm; font-size:8.7pt; }
.tabla th, .tabla td { border:1px solid var(--borde); padding:1.4mm 2.3mm; text-align:left; vertical-align:top; }
.tabla th { background:#f3f4f6; font-size:8.5pt; }
.tabla tr { break-inside:avoid; }
.tabla.verde th { background:var(--verde); color:#fff; border-color:var(--verde); }
.pill { display:inline-block; font-size:7.2pt; font-weight:bold; border-radius:99px; padding:.5mm 2.4mm; white-space:nowrap; }
.nota, .aviso, .clave { margin:3mm 0; padding:2.5mm 3.5mm; border-left:4px solid var(--verde); background:#f0fdf4; border-radius:2px; break-inside:avoid; }
.aviso { border-color:#d97706; background:#fef3c7; }
.clave { border-color:#1d4ed8; background:#eff6ff; }
.nota b.t, .aviso b.t, .clave b.t { display:block; margin-bottom:.8mm; }
ol.pasos { list-style:none; counter-reset:p; padding:0; margin:0 0 3mm; }
ol.pasos li { counter-increment:p; position:relative; padding-left:9mm; margin-bottom:1.7mm; min-height:6mm; break-inside:avoid; }
ol.pasos li::before { content:counter(p); position:absolute; left:0; top:.3mm; width:6mm; height:6mm; border-radius:50%; background:var(--verde); color:#fff; font-weight:bold; font-size:8.5pt; text-align:center; line-height:6mm; }
ul.checks { list-style:none; padding:0; margin:0 0 3mm; }
ul.checks li { padding-left:5.5mm; position:relative; margin-bottom:1.4mm; }
ul.checks li::before { content:"✓"; position:absolute; left:0; color:var(--verde); font-weight:bold; }
figure { margin:2.5mm 0 3mm; text-align:center; break-inside:avoid; }
figure img { max-width:100%; border:1px solid var(--borde); border-radius:2mm; }
figcaption { font-size:8pt; color:var(--gris); margin-top:1.2mm; }
.telefonos { display:flex; gap:5mm; justify-content:center; align-items:flex-start; margin:3mm 0 4mm; break-inside:avoid; }
.telefonos figure { margin:0; flex:1; max-width:46mm; }
.telefonos img { width:100%; border:1.5px solid #9ca3af; border-radius:5mm; }
.dos { display:grid; grid-template-columns:1fr 1fr; gap:5mm; align-items:start; }
.tarjeta { border:1px solid var(--borde); border-radius:2.5mm; padding:3mm 4mm; break-inside:avoid; margin-bottom:3mm; background:#fff; }
.tarjeta h3 { margin:0 0 1.5mm; }
.rol { display:inline-block; font-size:7.5pt; font-weight:bold; letter-spacing:.06em; text-transform:uppercase; color:#fff; border-radius:99px; padding:.6mm 3mm; margin-right:1.5mm; }
.r-cliente { background:var(--verde); } .r-negocio { background:var(--negocio); } .r-dom { background:var(--dom); } .r-admin { background:var(--admin); } .r-plat { background:var(--plat); }
.estados { display:flex; flex-wrap:wrap; align-items:center; gap:1.5mm; margin:3mm 0 4mm; }
.estados .e { border-radius:2mm; padding:1.6mm 3mm; font-size:8.5pt; font-weight:bold; border:1px solid; }
.estados .f { color:#9ca3af; font-size:10pt; }
.indice .sec { font-size:7.5pt; font-weight:bold; letter-spacing:.1em; text-transform:uppercase; color:#fff; padding:1.3mm 3mm; margin:3.5mm 0 1.5mm; border-radius:1mm; }
.indice .it { display:flex; gap:3mm; padding:.9mm 0; border-bottom:1px solid var(--borde); font-size:9.5pt; }
.indice .it b { width:8mm; color:var(--verde); }
.indice .it { align-items:baseline; } .indice .it i { margin-left:auto; font-style:normal; color:var(--gris); font-size:8.5pt; }
svg text { font-family: Arial, Helvetica, sans-serif; }
'''

# ---------------------------------------------------------------- ayudas
def fig(img, cap, w=None):
    st = f' style="max-width:{w}"' if w else ''
    return f'<figure><img src="img/{img}.jpg" alt="{cap}"{st}><figcaption>{cap}</figcaption></figure>'

def tel(*items):
    return '<div class="telefonos">' + ''.join(f'<figure><img src="img/{i}.jpg" alt="{c}"><figcaption>{c}</figcaption></figure>' for i, c in items) + '</div>'

def box(titulo, texto, tipo='nota'):
    return f'<div class="{tipo}"><b class="t">{titulo}</b>{texto}</div>'

def pasos(items):
    return '<ol class="pasos">' + ''.join(f'<li>{i}</li>' for i in items) + '</ol>'

def checks(items):
    return '<ul class="checks">' + ''.join(f'<li>{i}</li>' for i in items) + '</ul>'

def tabla(head, rows, widths=None, cls=''):
    ths = ''.join(f'<th{(" style=width:"+widths[i]) if widths else ""}>{h}</th>' for i, h in enumerate(head))
    trs = ''.join('<tr>' + ''.join(f'<td>{c}</td>' for c in r) + '</tr>' for r in rows)
    return f'<table class="tabla {cls}"><tr>{ths}</tr>{trs}</table>'

def rol(nombre, cls): return f'<span class="rol {cls}">{nombre}</span>'
R_CLI, R_NEG, R_DOM, R_ADM, R_PLAT = rol('Cliente', 'r-cliente'), rol('Negocio', 'r-negocio'), rol('Domiciliario', 'r-dom'), rol('Administrador', 'r-admin'), rol('Plataforma', 'r-plat')

def cap(num, kicker, titulo, lead=''):
    l = f'<p class="lead">{lead}</p>' if lead else ''
    return f'<section class="cap"><div class="kicker">{num} · {kicker}</div><h1>{titulo}</h1>{l}'
def fin(): return '</section>'

def parte(letra, titulo, texto, color, bg, items):
    lista = ''.join(f'<div>{i}</div>' for i in items)
    return f'<section class="parte" style="background:{bg}"><div class="letra" style="color:{color}">Parte {letra}</div><h1 style="color:{color}">{titulo}</h1><p>{texto}</p><div class="lista">{lista}</div></section>'

# ---------------------------------------------------------------- diagramas
def svg_flujo():
    lanes = [('Cliente', '#166534', '#dcfce7'), ('Plataforma', '#475569', '#f1f5f9'), ('Negocio', '#b45309', '#ffedd5'), ('Domiciliario', '#6d28d9', '#ede9fe')]
    W, H = 1000, 358
    LH, LW = 84, 96
    cw = (W - LW - 10) / 7
    bw, bh = 122, 66
    def cx(c): return LW + 10 + cw * c + cw / 2
    def cy(l): return 14 + LH * l + LH / 2 - 2
    out = [f'<svg viewBox="0 0 {W} {H}" width="100%" xmlns="http://www.w3.org/2000/svg">',
           '<defs><marker id="fl" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#374151"/></marker></defs>']
    for i, (n, col, bg) in enumerate(lanes):
        y = 14 + LH * i
        out.append(f'<rect x="4" y="{y}" width="{W-8}" height="{LH-4}" rx="6" fill="{bg}"/>')
        out.append(f'<rect x="4" y="{y}" width="{LW-8}" height="{LH-4}" rx="6" fill="{col}"/>')
        out.append(f'<text x="{4+(LW-8)/2}" y="{y+(LH-4)/2+4}" fill="#fff" font-size="13.5" font-weight="bold" text-anchor="middle">{n}</text>')
    boxes = {
        'C1': (0, 0, '1 · Elige productos', 'y confirma el pedido'),
        'P1': (1, 1, 'Crea el pedido,', 'calcula el total', 'y avisa al negocio'),
        'N1': (2, 2, '2 · Confirma', 'el pedido'),
        'N2': (3, 2, 'Lo prepara y', 'marca «Listo para', 'recogida»'),
        'P2': (4, 1, 'Lo muestra a los', 'domiciliarios', 'conectados'),
        'D1': (4, 3, '3 · Acepta', 'el pedido'),
        'P3': (5, 1, 'Pedido «En curso»:', 'el cliente ve al', 'domiciliario y el mapa'),
        'D2': (5, 3, '4 · Recoge y', 'entrega (cobra', 'en efectivo)'),
        'D3': (6, 3, 'Pulsa', '«Completar»'),
        'P4': (6, 1, '5 · «Entregado»:', 'guarda historial', 'y liquidación'),
        'C2': (6, 0, 'Recibe', 'y paga'),
        'N3': (6, 2, 'Paga al domiciliario', 'y marca la', 'liquidación'),
    }
    colores = {0: ('#166534', '#ffffff'), 1: ('#475569', '#ffffff'), 2: ('#b45309', '#ffffff'), 3: ('#6d28d9', '#ffffff')}
    for k, (c, l, *lines) in boxes.items():
        x, y = cx(c) - bw / 2, cy(l) - bh / 2
        col = colores[l][0]
        out.append(f'<rect x="{x:.1f}" y="{y:.1f}" width="{bw}" height="{bh}" rx="8" fill="#fff" stroke="{col}" stroke-width="2"/>')
        n = len(lines)
        for j, t in enumerate(lines):
            ty = cy(l) - (n - 1) * 8.2 + j * 16.4 + 4.5
            wt = 'bold' if j == 0 and t[0].isdigit() else 'normal'
            out.append(f'<text x="{cx(c):.1f}" y="{ty:.1f}" font-size="12.4" font-weight="{wt}" text-anchor="middle" fill="#111827">{t}</text>')
    def pt(k, side):
        c, l, *_ = boxes[k]
        x, y = cx(c), cy(l)
        return {'r': (x + bw / 2, y), 'l': (x - bw / 2, y), 't': (x, y - bh / 2), 'b': (x, y + bh / 2)}[side]
    def arrow(pts):
        d = 'M' + ' L'.join(f'{x:.1f},{y:.1f}' for x, y in pts)
        out.append(f'<path d="{d}" fill="none" stroke="#374151" stroke-width="1.6" marker-end="url(#fl)"/>')
    def elbow(a, sa, b, sb):
        (x1, y1), (x2, y2) = pt(a, sa), pt(b, sb)
        if sa in 'rl' and sb in 'tb':
            arrow([(x1, y1), (x2, y1), (x2, y2)])
        elif sa in 'tb' and sb in 'rl':
            arrow([(x1, y1), (x1, y2), (x2, y2)])
        else:
            arrow([(x1, y1), (x2, y2)])
    elbow('C1', 'b', 'P1', 'l')       # cliente -> plataforma
    elbow('P1', 'b', 'N1', 'l')       # plataforma -> negocio
    arrow([pt('N1', 'r'), pt('N2', 'l')])
    elbow('N2', 't', 'P2', 'l')
    arrow([pt('P2', 'b')[0:2], (pt('P2', 'b')[0], pt('D1', 't')[1])])
    elbow('D1', 't', 'P3', 'b') if False else None
    arrow([pt('D1', 'r'), pt('D2', 'l')])
    arrow([pt('D2', 'r'), pt('D3', 'l')])
    arrow([pt('D2', 't'), pt('P3', 'b')])
    arrow([pt('D3', 't'), (pt('D3', 't')[0], pt('N3', 'b')[1])])
    # P4 conecta con cliente (arriba) y negocio (abajo)
    arrow([pt('P4', 't'), pt('C2', 'b')])
    arrow([pt('P4', 'b'), pt('N3', 't')])
    out.append('</svg>')
    return ''.join(out)

def svg_arquitectura():
    return '''<svg viewBox="0 0 1000 430" width="100%" xmlns="http://www.w3.org/2000/svg">
<defs><marker id="ar" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#374151"/></marker></defs>
<g font-size="13" text-anchor="middle">
<rect x="10" y="30" width="200" height="60" rx="10" fill="#dcfce7" stroke="#166534" stroke-width="2"/><text x="110" y="56" font-weight="bold">Clientes</text><text x="110" y="75" font-size="11" fill="#374151">celular o computador</text>
<rect x="10" y="115" width="200" height="60" rx="10" fill="#ffedd5" stroke="#b45309" stroke-width="2"/><text x="110" y="141" font-weight="bold">Negocios</text><text x="110" y="160" font-size="11" fill="#374151">panel de control</text>
<rect x="10" y="200" width="200" height="60" rx="10" fill="#ede9fe" stroke="#6d28d9" stroke-width="2"/><text x="110" y="226" font-weight="bold">Domiciliarios</text><text x="110" y="245" font-size="11" fill="#374151">panel de entregas</text>
<rect x="10" y="285" width="200" height="60" rx="10" fill="#dbeafe" stroke="#1e3a8a" stroke-width="2"/><text x="110" y="311" font-weight="bold">Administración</text><text x="110" y="330" font-size="11" fill="#374151">equipo del operador</text>
<rect x="300" y="30" width="190" height="315" rx="12" fill="#f0fdf4" stroke="#166534" stroke-width="2.5"/>
<text x="395" y="62" font-weight="bold" font-size="15">App AmiOriente</text><text x="395" y="82" font-size="11" fill="#374151">web instalable (PWA)</text>
<rect x="318" y="100" width="154" height="44" rx="8" fill="#fff" stroke="#9ca3af"/><text x="395" y="127" font-size="11.5">Se abre desde el navegador</text>
<rect x="318" y="156" width="154" height="44" rx="8" fill="#fff" stroke="#9ca3af"/><text x="395" y="183" font-size="11.5">Se instala como una app</text>
<rect x="318" y="212" width="154" height="44" rx="8" fill="#fff" stroke="#9ca3af"/><text x="395" y="239" font-size="11.5">Una pantalla por perfil</text>
<rect x="318" y="268" width="154" height="44" rx="8" fill="#fff" stroke="#9ca3af"/><text x="395" y="295" font-size="11.5">Se actualiza sola</text>
<rect x="580" y="30" width="410" height="315" rx="12" fill="#f1f5f9" stroke="#475569" stroke-width="2.5"/>
<text x="785" y="62" font-weight="bold" font-size="15">Plataforma en el servidor</text><text x="785" y="82" font-size="11" fill="#374151">administrada por SYNFLOW IA</text>
<rect x="598" y="100" width="180" height="56" rx="8" fill="#fff" stroke="#9ca3af"/><text x="688" y="124" font-size="12" font-weight="bold">Cuentas y acceso</text><text x="688" y="142" font-size="10.5" fill="#374151">quién es quién y qué ve</text>
<rect x="792" y="100" width="180" height="56" rx="8" fill="#fff" stroke="#9ca3af"/><text x="882" y="124" font-size="12" font-weight="bold">Pedidos y estados</text><text x="882" y="142" font-size="10.5" fill="#374151">reglas y totales seguros</text>
<rect x="598" y="170" width="180" height="56" rx="8" fill="#fff" stroke="#9ca3af"/><text x="688" y="194" font-size="12" font-weight="bold">Avisos en vivo</text><text x="688" y="212" font-size="10.5" fill="#374151">pedidos, estados, mensajes</text>
<rect x="792" y="170" width="180" height="56" rx="8" fill="#fff" stroke="#9ca3af"/><text x="882" y="194" font-size="12" font-weight="bold">Mensajes y ubicación</text><text x="882" y="212" font-size="10.5" fill="#374151">solo durante la entrega</text>
<rect x="598" y="240" width="374" height="90" rx="8" fill="#fff" stroke="#475569" stroke-width="2"/><text x="785" y="268" font-size="13" font-weight="bold">Base de datos</text><text x="785" y="288" font-size="10.5" fill="#374151">negocios, productos, pedidos, entregas, mensajes, liquidaciones,</text><text x="785" y="304" font-size="10.5" fill="#374151">consentimientos · respaldos diarios cifrados fuera del servidor</text>
<rect x="580" y="365" width="195" height="50" rx="8" fill="#fff" stroke="#9ca3af" stroke-dasharray="5 4"/><text x="677" y="388" font-size="12" font-weight="bold">Mapas</text><text x="677" y="404" font-size="10.5" fill="#374151">servicio externo</text>
<rect x="795" y="365" width="195" height="50" rx="8" fill="#fff" stroke="#9ca3af" stroke-dasharray="5 4"/><text x="892" y="388" font-size="12" font-weight="bold">Correo</text><text x="892" y="404" font-size="10.5" fill="#374151">confirmar cuenta y recuperar clave</text>
</g>
<path d="M212,60 L296,150" stroke="#374151" stroke-width="1.6" fill="none" marker-end="url(#ar)"/>
<path d="M212,145 L296,170" stroke="#374151" stroke-width="1.6" fill="none" marker-end="url(#ar)"/>
<path d="M212,230 L296,210" stroke="#374151" stroke-width="1.6" fill="none" marker-end="url(#ar)"/>
<path d="M212,315 L296,260" stroke="#374151" stroke-width="1.6" fill="none" marker-end="url(#ar)"/>
<path d="M492,187 L576,187" stroke="#374151" stroke-width="2.2" fill="none" marker-start="url(#ar)" marker-end="url(#ar)"/>
<path d="M677,347 L677,362" stroke="#374151" stroke-width="1.6" fill="none" marker-end="url(#ar)"/>
<path d="M892,347 L892,362" stroke="#374151" stroke-width="1.6" fill="none" marker-end="url(#ar)"/>
</svg>'''

def estados_cadena():
    def e(t, bg, fg): return f'<span class="e" style="background:{bg};color:{fg};border-color:{fg}">{t}</span>'
    f = '<span class="f">→</span>'
    return ('<div class="estados">' + e('Pendiente de pago en efectivo', '#fef9c3', '#854d0e') + f + e('Confirmado', '#dbeafe', '#1e40af') + f +
            e('En preparación', '#f3e8ff', '#6b21a8') + f + e('Listo para recogida', '#e0e7ff', '#3730a3') + f + e('En curso', '#cffafe', '#155e75') + f +
            e('Entregado', '#dcfce7', '#166534') + '</div>')

# ---------------------------------------------------------------- contenido
P = []
add = P.append

# ---- Portada
add(f'''<section class="portada"><div class="caja">
<img class="logo" src="{LOGO_URI}" alt="AmiOriente"><h1>AmiOriente</h1>
<div class="sub">Manual de operación y de usuario<br><b>El flujo completo del pedido, de la compra a la entrega, en el mercado digital del Oriente Antioqueño.</b></div>
<div class="chips"><span>Restaurantes</span><span>Farmacias</span><span>Mercados</span><span>Tiendas de ropa</span><span>Agro y cultivos</span><span>Hoteles y turismo</span><span>Papelerías</span><span>Panaderías</span><span>Variedades</span><span>Veterinarias</span><span>Comercio general</span></div>
<div class="panel"><b>Para quién es:</b> el agente o representante legal que opera AmiOriente en la región, su equipo de administración y los negocios, clientes y domiciliarios que la usan.<br><br><b>Qué encuentras:</b> cómo funciona todo el ecosistema, el recorrido real de un pedido paso a paso, la guía de cada pantalla y cómo operar el día a día.</div>
<div class="version">{VERSION} · reemplaza a la v4 (diciembre 2026)<br>Plataforma: SYNFLOW IA S.A.S.</div>
</div></section>''')

# ---- Cómo usar + índice
add('<section class="cap">' + '''
<div class="kicker">Antes de empezar</div><h1>Cómo usar este manual</h1>
<p class="lead">AmiOriente reúne cuatro tipos de personas que se pasan el trabajo unas a otras: el <b>cliente</b> pide, el <b>negocio</b> aprueba y prepara, el <b>domiciliario</b> entrega y el <b>administrador</b> cuida que todo fluya. Por eso este manual sigue el recorrido de un pedido, en el orden en que realmente ocurre.</p>
''' + tabla(['Si eres…', 'Empieza por…', 'Y consulta…'], [
    [R_ADM + ' o representante legal que opera', 'Parte A (el ecosistema) y Parte B (el pedido paso a paso)', 'Parte D (operar el ecosistema) y el capítulo 15'],
    [R_NEG, 'Pasos 0, 2 y 5 de la Parte B', 'Capítulo 13 (tu panel completo)'],
    [R_CLI, 'Pasos 1, 4 y 5 de la Parte B', 'Capítulo 12 (tu cuenta)'],
    [R_DOM, 'Pasos 0, 3, 4 y 5 de la Parte B', 'Capítulo 14 (tu panel de entregas)'],
], ['26%', '40%', '34%']) + '''
<div class="nota"><b class="t">Sobre las capturas</b>Las pantallas de este manual usan datos de demostración (un restaurante, un cliente y un domiciliario inventados). Los nombres, direcciones, teléfonos y valores no corresponden a personas ni negocios reales.</div>
''' + fin() + '''<section class="cap"><div class="kicker">Contenido</div><h1>Índice</h1>
<div class="indice">
<div class="sec" style="background:#166534">Parte A · El ecosistema</div>
<div class="it"><b>01</b>¿Qué es AmiOriente y quién participa?<i data-n="01"></i></div>
<div class="it"><b>02</b>Cómo está construido, sin tecnicismos<i data-n="02"></i></div>
<div class="it"><b>03</b>Mapa de pantallas y accesos<i data-n="03"></i></div>
<div class="sec" style="background:#b45309">Parte B · El pedido paso a paso</div>
<div class="it"><b>04</b>Visión general: el recorrido y los estados del pedido<i data-n="04"></i></div>
<div class="it"><b>05</b>Paso 0 · Antes de que llegue el primer pedido<i data-n="05"></i></div>
<div class="it"><b>06</b>Paso 1 · El cliente compra<i data-n="06"></i></div>
<div class="it"><b>07</b>Paso 2 · El negocio recibe y aprueba<i data-n="07"></i></div>
<div class="it"><b>08</b>Paso 3 · El domiciliario ve y toma el pedido<i data-n="08"></i></div>
<div class="it"><b>09</b>Paso 4 · Recogida, entrega y cobro<i data-n="09"></i></div>
<div class="it"><b>10</b>Paso 5 · Cierre y liquidación<i data-n="10"></i></div>
<div class="it"><b>11</b>Cuando algo se sale del camino<i data-n="11"></i></div>
<div class="sec" style="background:#6d28d9">Parte C · Guía de cada pantalla</div>
<div class="it"><b>12</b>Cliente<i data-n="12"></i></div><div class="it"><b>13</b>Negocio<i data-n="13"></i></div><div class="it"><b>14</b>Domiciliario<i data-n="14"></i></div><div class="it"><b>15</b>Administrador<i data-n="15"></i></div>
<div class="sec" style="background:#1e3a8a">Parte D · Operar el ecosistema</div>
<div class="it"><b>16</b>Rutina de operación<i data-n="16"></i></div><div class="it"><b>17</b>Incorporar negocios y domiciliarios<i data-n="17"></i></div>
<div class="it"><b>18</b>El dinero en el ecosistema<i data-n="18"></i></div><div class="it"><b>19</b>Cumplimiento y datos personales<i data-n="19"></i></div>
<div class="it"><b>20</b>Soporte y continuidad<i data-n="20"></i></div><div class="it"><b>21</b>Preguntas frecuentes y glosario<i data-n="21"></i></div>
<div class="it"><b>▸</b>Hoja de referencia rápida<i data-n="▸"></i></div>
</div>''' + fin())

# =========================================================== PARTE A
add(parte('A', 'El ecosistema', 'Qué es AmiOriente, quién participa, cómo está construido y por dónde entra cada persona.', '#166534', '#e8f5ec',
          ['<b>01</b> ¿Qué es AmiOriente y quién participa?', '<b>02</b> Cómo está construido, sin tecnicismos', '<b>03</b> Mapa de pantallas y accesos']))

add(cap('01', 'Parte A · El ecosistema', '¿Qué es AmiOriente y quién participa?',
        'AmiOriente es una plataforma digital que conecta a los negocios del Oriente Antioqueño con sus clientes y con domiciliarios independientes. Todo ocurre desde el celular o el computador, sin instalar nada difícil.') + '''
<div class="dos">
<div class="tarjeta"><h3>El problema que resuelve</h3>''' + checks([
    'Los negocios locales no tienen vitrina digital propia ni forma ordenada de recibir pedidos.',
    'Los pedidos por mensajes sueltos se pierden o se confunden.',
    'Los clientes no saben qué hay cerca ni cuándo llega su pedido.',
    'Los domiciliarios no tienen un lugar donde ver entregas disponibles.']) + '''</div>
<div class="tarjeta"><h3>Lo que gana cada perfil</h3>''' + checks([
    '<b>Negocio:</b> panel de control, aviso inmediato de cada pedido, inventario, ventas y equipo.',
    '<b>Cliente:</b> compra desde cualquier lugar, sigue su pedido y sabe quién se lo lleva.',
    '<b>Domiciliario:</b> entregas disponibles y registro de sus ganancias.',
    '<b>Operador:</b> visibilidad de todo el ecosistema y control de la calidad del servicio.']) + '''</div></div>
<h2>Las cinco figuras del ecosistema</h2>''' + tabla(['Quién', 'Qué hace', 'Cómo entra'], [
    [R_CLI, 'Explora negocios y productos, hace el pedido, lo paga al recibir y lo sigue hasta su puerta.', 'Se registra con su correo. Puede mirar sin cuenta; la necesita para comprar.'],
    [R_NEG, 'Carga su catálogo, recibe cada pedido al instante, lo confirma, lo prepara y lo deja listo para recoger. Maneja su equipo y sus ventas.', 'Se registra desde «Para Negocios» y elige su tipo de negocio.'],
    [R_DOM, 'Trabajador independiente que ve los pedidos listos, acepta uno, lo recoge y lo entrega. Cobra el 70 % del valor del domicilio.', 'Se registra, firma su declaración y se toma una fotografía.'],
    [R_ADM, 'Equipo del operador: supervisa negocios, atiende soporte, revisa reportes del chat y las declaraciones de domiciliarios.', 'Cuenta creada y asignada por SYNFLOW IA (no existe registro público).'],
    [R_PLAT, 'El sistema: calcula totales, controla los estados, avisa en vivo, guarda todo y protege los datos.', 'Siempre activa, administrada por SYNFLOW IA.'],
], ['16%', '56%', '28%']) + '''
<h2>Operador y proveedor técnico</h2>
<div class="dos">
<div class="tarjeta"><h3>El operador (licenciatario)</h3><p>Es quien distribuye AmiOriente entre los comercios, domiciliarios y clientes de la región. Atiende comercialmente a los usuarios, define las reglas del servicio, administra las cuentas y es <b>responsable ante los usuarios</b> y de los datos personales de ellos.</p></div>
<div class="tarjeta"><h3>El proveedor técnico (SYNFLOW IA S.A.S.)</h3><p>Instala, opera y mantiene la plataforma: servidor, respaldos, seguridad, actualizaciones y soporte técnico. No es empleador de los domiciliarios ni intermediario de los negocios.</p></div></div>''' + fin())

add(cap('02', 'Parte A · El ecosistema', 'Cómo está construido, sin tecnicismos',
        'No necesitas saber de tecnología para operar AmiOriente, pero sí conviene entender qué piezas hay y quién se encarga de cada una.') + f'''
<figure>{svg_arquitectura()}<figcaption>Las cuatro pantallas hablan con la plataforma a través de la misma app; la plataforma guarda todo en una base de datos protegida.</figcaption></figure>''' + tabla(['Pieza', 'Qué hace', 'Qué significa para ti'], [
    ['App AmiOriente (web instalable)', 'Es lo que ven los usuarios. Se abre desde el navegador y se puede «instalar» en la pantalla de inicio del celular o del computador. Se adapta a cualquier tamaño de pantalla.', 'No hay que pasar por tiendas de aplicaciones. Cuando se publica una mejora, todos la reciben sola.'],
    ['Plataforma (servidor)', 'Aplica las reglas: quién puede ver qué, cómo cambia un pedido de estado, cuánto cuesta, cuándo se abre o se cierra el chat.', 'Las reglas importantes viven en el servidor, no en el celular: nadie puede alterar un precio ni saltarse un estado desde su teléfono.'],
    ['Base de datos', 'Guarda cuentas, negocios, productos, pedidos, entregas, mensajes, liquidaciones y consentimientos.', 'SYNFLOW IA hace una copia diaria cifrada fuera del servidor y prueba cada trimestre que se puede restaurar.'],
    ['Avisos en vivo', 'Cuando algo cambia (un pedido nuevo, un estado, un mensaje) la pantalla se actualiza sola, sin recargar.', 'El negocio no tiene que estar mirando la pantalla: la app le avisa.'],
    ['Mapas y correo', 'Servicios externos: el mapa muestra el recorrido; el correo envía la confirmación de cuenta y la recuperación de contraseña.', 'Se contratan a nombre del operador; SYNFLOW IA los configura.'],
], ['22%', '42%', '36%']) + box('Seguridad en una línea', 'Cada persona ve solamente lo suyo: el cliente, sus pedidos; el negocio, los de su tienda; el domiciliario, los pedidos listos y sus propias entregas. El total de cada pedido lo calcula el servidor con los precios reales.', 'clave') + fin())

add(cap('03', 'Parte A · El ecosistema', 'Mapa de pantallas y accesos',
        'Cada perfil tiene su propia puerta de entrada y su propio panel. Las direcciones usan «/#/» después del dominio (por ejemplo, tudominio.co/#/tienda/login).') + tabla(['Perfil', 'Registro', 'Iniciar sesión', 'Panel principal'], [
    [R_CLI, '/#/cliente/registro', '/#/cliente/login', '/#/cliente/dashboard'],
    [R_NEG, '/#/tienda/registro (botón «Para Negocios»)', '/#/tienda/login', '/#/tienda/dashboard'],
    [R_DOM, '/#/domiciliario/registro', '/#/domiciliario/login', '/#/domiciliario/dashboard'],
    [R_ADM, 'No hay registro público', 'Con su cuenta de administrador', '/#/admin'],
], ['16%', '32%', '24%', '28%']) + '''
<h2>Páginas públicas (sin cuenta)</h2>''' + tabla(['Página', 'Dirección', 'Para qué sirve'], [
    ['Inicio', '/#/', 'Buscador y categorías de negocios.'],
    ['Productos', '/#/productos', 'Todos los productos, con buscador y carrito.'],
    ['Servicios', '/#/servicios', 'Directorio de negocios con filtros por tipo.'],
    ['Turismo', '/#/turismo', 'Lugares de Marinilla y alrededores.'],
    ['Tarifas', '/#/precios', 'Cómo cobra AmiOriente: todo por comisión (12 % por venta, sin mensualidad).'],
    ['Centro de ayuda y Contacto', '/#/centro-de-ayuda · /#/contacto', 'Preguntas frecuentes y datos de contacto.'],
    ['Términos y Privacidad', '/#/terminos · /#/privacidad', 'Condiciones de uso y tratamiento de datos.'],
    ['Mis datos personales', '/#/datos-personales', 'Solicitudes de consulta, corrección o eliminación de datos.'],
], ['24%', '36%', '40%']) + '''
<div class="nota"><b class="t">Recorrido de bienvenida</b>La primera vez que una persona entra (sin cuenta) o la primera vez que abre su panel, la app le ofrece un recorrido corto. Se muestra una sola vez; después se puede repetir con el botón «Ver recorrido».</div>''' + fin())

# =========================================================== PARTE B
add(parte('B', 'El pedido paso a paso', 'La secuencia real de AmiOriente: el cliente compra, el negocio aprueba, el domiciliario toma el pedido, lo entrega y todos quedan al día.', '#b45309', '#fdf1e3',
          ['<b>04</b> Visión general: recorrido y estados', '<b>05</b> Paso 0 · Antes del primer pedido', '<b>06</b> Paso 1 · El cliente compra', '<b>07</b> Paso 2 · El negocio recibe y aprueba', '<b>08</b> Paso 3 · El domiciliario toma el pedido', '<b>09</b> Paso 4 · Recogida, entrega y cobro', '<b>10</b> Paso 5 · Cierre y liquidación', '<b>11</b> Cuando algo se sale del camino']))

add(cap('04', 'Parte B · El pedido paso a paso', 'Visión general: el recorrido y los estados del pedido',
        'Un pedido pasa por cinco momentos. En cada uno hay una sola persona a cargo; las demás esperan o miran.') + f'''
<figure>{svg_flujo()}<figcaption>Recorrido completo de un pedido. Cada carril es una persona o el sistema; las flechas muestran quién le pasa el trabajo a quién.</figcaption></figure>
<h2>Los estados del pedido</h2>
<p>El estado es lo que todos ven y lo que ordena el trabajo. Avanza siempre hacia adelante y solo lo mueve quien corresponde:</p>''' + estados_cadena() + tabla(['Estado', 'Qué significa', 'Quién lo mueve', 'Qué sigue'], [
    ['Esperando pago <i>(solo pago en línea)</i>', 'El cliente eligió pagar en línea y aún no se aprueba el pago. <b>El negocio y los domiciliarios todavía no lo ven.</b> Si no se paga en 30 minutos se cancela solo.', 'Lo crea el cliente; lo aprueba la pasarela', 'Con el pago aprobado pasa a «Pendiente»'],
    ['Pendiente de pago en efectivo', 'El pedido llegó y espera respuesta del negocio. El cliente pagará al recibir (o ya pagó en línea).', 'Lo crea el cliente', 'El negocio lo confirma (o se cancela)'],
    ['Confirmado', 'El negocio aceptó el pedido.', 'Negocio', 'Empieza a prepararlo'],
    ['En preparación', 'El negocio lo está alistando.', 'Negocio', 'Lo marca «Listo»'],
    ['Listo para recogida', 'Está listo y espera un domiciliario.', 'Negocio', 'Un domiciliario lo acepta'],
    ['En curso', 'Un domiciliario lo aceptó y va en camino.', 'Domiciliario (al aceptar)', 'Lo entrega y pulsa «Completar»'],
    ['Entregado', 'El cliente lo recibió. Cierra el pedido.', 'Domiciliario (al completar)', 'Liquidación y historial'],
    ['Cancelado', 'El pedido se canceló; los productos vuelven al inventario.', 'Cliente o negocio', '—'],
], ['25%', '33%', '20%', '22%']) + box('Reglas de oro', 'El estado solo avanza (no se vuelve atrás); «En curso» ya no se cancela desde la app (el domiciliario puede devolverlo al negocio con «No puedo entregar»); y cada cambio se ve en vivo en la pantalla de todos los involucrados. En un pedido a domicilio <b>solo el domiciliario</b> lo marca «Entregado»; las ventas del mostrador se registran como «Venta en mostrador».', 'clave') + fin())

add(cap('05', 'Parte B · Paso 0', 'Antes de que llegue el primer pedido',
        'Un pedido solo fluye si cada perfil está listo. Esta es la lista de verificación de cada uno; sirve también para un pedido de prueba antes de abrir al público.') + '<div class="dos"><div>' +
    '<div class="tarjeta"><h3>' + R_CLI + '</h3>' + checks(['Cuenta creada y confirmada con el enlace que llega al correo.', 'Dirección y teléfono en «Mi perfil» (se completan al comprar).', 'Permiso de ubicación del navegador (opcional): ayuda a ver negocios cercanos.', 'Opcional: activar los avisos con pantalla apagada (iPhone: iOS 16.4 o superior y la app agregada a la pantalla de inicio).']) + '</div>' +
    '<div class="tarjeta"><h3>' + R_NEG + '</h3>' + checks(['Configuración completa: nombre, logo, dirección, horario de atención, teléfono y WhatsApp.', 'Productos cargados con nombre, precio, existencias, foto y descripción corta.', 'Envíos e Impuestos configurados, si aplica (solo el dueño los ve).', '«Sonido activado» y, en el computador, «Activar avisos del navegador».', 'Equipo invitado, si trabaja con más personas.', 'Módulos revisados con el administrador: en el menú aparecen solo los que él habilitó para tu negocio.']) + '</div></div><div>' +
    '<div class="tarjeta"><h3>' + R_DOM + '</h3>' + checks(['Cuenta creada y confirmada.', '<b>Declaración de domiciliario independiente firmada</b> (documentos al día y afiliación a seguridad social).', '<b>Fotografía</b> tomada con la cámara de la app: el cliente la verá junto a su nombre y placa.', 'Estar «Conectado» para poder aceptar pedidos.', 'Celular con datos, batería y la app abierta durante la entrega.', 'Avisos de pedidos nuevos activados (menú: «Activar avisos»).']) + '</div>' +
    '<div class="tarjeta"><h3>' + R_ADM + '</h3>' + checks(['Cuenta de administrador activa (se asigna por SYNFLOW IA).', 'Canal de soporte definido y conocido por negocios y domiciliarios.', 'Acuerdos de operación definidos (ver capítulo 18: dinero y caja).']) + '</div></div></div>' + '''
<h2>Pedido de prueba (15 minutos)</h2>''' + pasos(['Con una cuenta de <b>cliente</b> de prueba, compra dos productos de tu negocio de prueba.', 'Con la cuenta del <b>negocio</b>, comprueba que suena el aviso; pulsa Confirmar, Preparar y Listo.', 'Con la cuenta de un <b>domiciliario</b> de prueba, conéctate, abre «Disponibles», acepta el pedido y pulsa Completar.', 'Revisa en cada cuenta cómo cambió el estado, y en <b>Finanzas</b> del negocio la liquidación generada.']) + fin())

add(cap('06', 'Parte B · Paso 1', 'El cliente compra',
        'El cliente explora, arma su carrito y confirma. Todo el recorrido toma menos de dos minutos.') + R_CLI + '''
<h3>Explorar (sin necesidad de cuenta)</h3>
<p>En <b>Inicio</b> el cliente escribe lo que necesita («hamburguesa», «droguería») o toca una categoría. También puede ver el <b>directorio de Servicios</b>, todos los <b>Productos</b> o el <b>Turismo</b> de la región.</p>''' + fig('home', 'Inicio: buscador, categorías de negocios (con su foto) y la imagen de Marinilla como fondo.', '150mm') + '''
<h3>Armar el carrito y finalizar la compra</h3>''' + pasos([
    'Añade productos con el botón verde de cada uno. El carrito flotante muestra cuántos llevas. Puedes mezclar productos de varios negocios.',
    'Abre el carrito y pulsa <b>finalizar compra</b>. Si aún no tienes cuenta, la app te lleva a <b>crearla (registro)</b> y, al terminar, vuelves directo al pago con tu carrito intacto.',
    'Escribe la <b>dirección y barrio de entrega</b> y, si quieres, instrucciones («portería, torre 2»).',
    'Si tienes un <b>código de descuento</b>, aplícalo; si el negocio tiene varias tarifas de envío, elige la tuya.',
    'Elige cómo pagar: <b>Efectivo al recibir</b> o, cuando el administrador lo active, <b>Pago en línea</b> (ver «Pago en línea» más abajo).',
    'Revisa el resumen y pulsa <b>Confirmar pedido</b>.']) + fig('checkout', 'Finalizar compra: dirección, productos por negocio, código de descuento y resumen de pago.', '165mm') + fin())

add('<section class="cap" style="break-before:auto">' + '''
<h3>Cómo se calcula lo que paga el cliente</h3>''' + tabla(['Concepto', 'Cómo se calcula', 'Ejemplo'], [
    ['Subtotal de productos', 'Precios reales del negocio × cantidades (el servidor los toma de la base de datos).', '$74.000'],
    ['Servicio', 'Tarifa fija de la plataforma por cada pedido (negocio).', '$2.000'],
    ['Domicilio', 'La tarifa que el cliente elige entre las del negocio (zonas de Envíos); si el negocio no configuró ninguna, el domicilio base de la plataforma.', '$4.000'],
    ['Impuestos', 'Los que el dueño configuró en «Impuestos», como porcentaje del subtotal.', 'según el negocio'],
    ['Descuento', 'Código de descuento válido, vigente y con usos disponibles.', '− según el código'],
    ['<b>Total</b>', 'Subtotal + servicio + domicilio + impuestos − descuento.', '<b>$80.000</b>'],
], ['24%', '54%', '22%']) + '''
<h3>Qué pasa al confirmar</h3>''' + checks([
    '<b>Un pedido por negocio.</b> Si el carrito tiene productos de dos negocios, se crean dos pedidos y cada uno sigue su propio camino.',
    '<b>Pago en efectivo al recibir.</b> El pedido queda «Pendiente de pago en efectivo» y se paga al domiciliario al entregar.',
    '<b>Pago en línea (próximamente, lo habilita el administrador).</b> El pedido queda «Esperando pago» y la app te lleva a la pasarela de pagos Wompi (tarjeta, PSE, Nequi). Solo cuando el pago se aprueba el negocio recibe el pedido; si no pagas en 30 minutos se cancela solo y los productos vuelven al inventario. Se paga de a un negocio por vez.',
    '<b>El inventario se descuenta al crear el pedido</b> y vuelve solo si el pedido se cancela. Si un producto se agotó, la app lo avisa y no deja confirmar.',
    '<b>El negocio recibe el aviso al instante</b> y el cliente ve la confirmación con el número del pedido.']) + fig('confirmacion', 'Confirmación: número de pedido, negocio, estado y desglose del total.', '140mm') + '''
<h3>Seguimiento desde «Mis pedidos»</h3>
<p>El pedido aparece en <b>Mis pedidos → En curso</b> y su estado se actualiza solo. Mientras el negocio no haya empezado a prepararlo (estados «Pendiente» y «Confirmado») el cliente puede <b>cancelarlo</b> con el botón <b>Cancelar pedido</b>.</p>''' + tel(('c-pendiente', 'Pedido recién hecho: espera la respuesta del negocio y todavía se puede cancelar.')) + fin())

add(cap('07', 'Parte B · Paso 2', 'El negocio recibe y aprueba',
        'Cuando entra un pedido el negocio no tiene que estar mirando la pantalla: el panel le avisa en cualquier sección en la que esté.') + R_NEG + '''
<h3>Cómo avisa la app</h3>''' + checks([
    '<b>Mensaje en pantalla</b> con el número y el valor del pedido.',
    '<b>Sonido de aviso</b> (botón «Sonido activado» para apagarlo o encenderlo).',
    '<b>Notificación del navegador</b>, si se pulsa «Activar avisos del navegador» y se permite.',
    '<b>Contador en el menú:</b> el número junto a «Pedidos» o «Comandas» indica cuántos esperan respuesta.',
    '<b>Aviso de cancelación</b> cuando un cliente cancela.',
    '<b>Pedidos pagados en línea</b> (cuando esté activo): llegan ya pagados, con la etiqueta «Pagado en línea». No hay que cobrar nada al entregar.']) + fig('t-pendientes', 'Gestión de pedidos (en un restaurante se llama «Comandas»): dos pedidos nuevos esperan que el negocio los confirme.', '170mm') + '''
<h3>Aprobar y avanzar el pedido</h3>''' + pasos([
    'Cuando suene el aviso, abre <b>Pedidos</b> (o <b>Comandas</b>). Puedes pulsar <b>Ver</b> para revisar productos, cantidades, notas y dirección.',
    'Pulsa <b>Confirmar</b> para aceptar el pedido. Desde ese momento el cliente ya no puede cancelarlo por su cuenta si pasa a preparación.',
    'Pulsa <b>Preparar</b> cuando empieces a alistarlo.',
    'Pulsa <b>Listo</b> cuando esté para recoger. <b>En ese instante el pedido queda visible para los domiciliarios.</b>']) + fig('t-flujo', 'Cada pedido muestra el botón del siguiente paso: Preparar, Listo… y Cancelar mientras se pueda.', '170mm') + fin())

add('<section class="cap" style="break-before:auto">' + '''
<h3>Cancelar un pedido</h3>
<p>El negocio puede cancelar un pedido <b>hasta que el domiciliario lo recoja</b> (es decir, mientras esté Pendiente, Confirmado, En preparación o Listo para recogida). Pulsa <b>Cancelar</b>, escribe el motivo (opcional) y confirma. Los productos vuelven solos al inventario y el cliente ve el pedido como «Cancelado» con el motivo.</p>''' + box('Importante', 'Usa siempre «Cancelar» y no el botón de papelera: la papelera elimina el registro y no devuelve el inventario. Si el pedido ya va «En curso» o fue entregado, el sistema impide cancelarlo.', 'aviso') + '''
<h3>Buenas prácticas del negocio</h3>''' + checks([
    '<b>Responde rápido.</b> Un cliente que espera mucho puede cancelar mientras el pedido siga Pendiente o Confirmado. Se recomienda confirmar en pocos minutos.',
    '<b>Marca «Listo» solo cuando esté listo de verdad</b>, para que el domiciliario no espere en la puerta.',
    '<b>Mantén tu inventario al día.</b> Un producto agotado se bloquea al comprar y evita pedidos que no puedes cumplir.',
    '<b>Ten a mano el contacto del cliente:</b> el teléfono aparece en el detalle del pedido.']) + fin())

add(cap('08', 'Parte B · Paso 3', 'El domiciliario ve y toma el pedido',
        'En su panel de entregas el domiciliario ve los pedidos que esperan ser recogidos, elige uno y lo acepta. Quien lo acepte primero se lo queda.') + R_DOM + '''
<h3>Antes de aceptar</h3>''' + checks([
    '<b>Declaración firmada y fotografía:</b> sin ellas la app no deja aceptar y lleva al domiciliario a completarlas en el momento.',
    '<b>Estar «Conectado»:</b> el botón «Conectarme» aparece arriba de la lista. Conectarse no comparte la ubicación; solo habilita aceptar pedidos.']) + tel(('d-disponibles', 'Pestaña «Disponibles»: negocio, cliente y valor de cada pedido, con «Ver Detalles» y «Aceptar Pedido».'), ('d-encurso', 'Tras aceptar, el pedido pasa a «En curso» con las direcciones, el mapa y los botones de entrega.')) + '''
<h3>Aceptar el pedido</h3>''' + pasos([
    'Abre la pestaña <b>Disponibles</b> (el número indica cuántos hay).',
    'Pulsa <b>Ver Detalles</b> para revisar el negocio, la dirección de entrega, los productos y el valor.',
    'Pulsa <b>Aceptar Pedido</b>. El sistema confirma que nadie más lo tomó, crea la entrega y pone el pedido «En curso» en un solo paso.',
    'Si otro domiciliario fue más rápido, la app avisa «Este pedido ya fue tomado por otro domiciliario» y el pedido desaparece de la lista.']) + fin())

add('<section class="cap" style="break-before:auto">' + box('Qué pedidos aparecen en «Disponibles»', 'La lista muestra <b>solo los pedidos en estado «Listo para recogida»</b>, es decir, los que el negocio ya confirmó, preparó y dejó listos. Mientras el pedido esté «Pendiente», «Confirmado» o «En preparación», ningún domiciliario lo ve ni puede aceptarlo (el sistema lo impide). Por eso, el negocio que marca «Listo» a tiempo consigue domiciliario más rápido. <b>Antes de aceptar solo se ve el negocio, la zona, la tarifa y lo que ganarás</b>: el nombre, la dirección y el teléfono del cliente aparecen únicamente cuando aceptas. La lista se actualiza sola y la app avisa cuando entra un pedido nuevo.', 'clave') + '''
<h3>Qué le pasa a cada perfil cuando el domiciliario acepta</h3>''' + tabla(['Perfil', 'Qué ve', 'Qué puede hacer'], [
    [R_DOM, 'El pedido en la pestaña «En curso» con «Recoger en» y «Entregar a», el mapa y los botones.', 'Navegar, escribir, llamar y completar.'],
    [R_CLI, 'Su pedido pasa a «Tu pedido va en camino». Aparecen la fotografía, el nombre, el documento parcial, la placa y el vehículo del domiciliario, y el mapa de rastreo.', 'Escribir al domiciliario (Mensajes) y seguirlo en el mapa. Ya no puede cancelar.'],
    [R_NEG, 'El pedido figura «En curso» y el nombre del domiciliario asignado.', 'Entregarle el pedido. Ya no puede cancelar.'],
    [R_PLAT, 'Crea la entrega, registra el domiciliario y activa el chat y la ubicación de este pedido.', '—'],
], ['14%', '52%', '34%']) + fin())

add(cap('09', 'Parte B · Paso 4', 'Recogida, entrega y cobro',
        'Con el pedido «En curso» el domiciliario va por él, lo lleva y lo entrega. El cliente lo sigue en el mapa y puede escribirle.') + '''
<div class="dos"><div>''' + R_DOM + '''
<h3>En la pestaña «En curso»</h3>''' + checks([
    '<b>Recoger en / Entregar a:</b> las dos direcciones del recorrido.',
    '<b>Mapa</b> con el punto de entrega.',
    '<b>Navegar:</b> abre Google Maps con la ruta de recogida a entrega.',
    '<b>Mensajes:</b> chat con el cliente, con respuestas rápidas de un toque («Ya llegué», «Estoy afuera»).',
    '<b>Llamar:</b> llama al cliente. El teléfono lo entrega el servidor solo al domiciliario asignado y solo mientras el pedido va en curso.',
    '<b>Completar:</b> se pulsa al entregar. Cierra el pedido.']) + '''</div><div>''' + R_CLI + '''
<h3>En «Mis pedidos»</h3>''' + checks([
    '<b>Tu domiciliario:</b> foto, nombre completo, documento parcialmente oculto, placa y tipo de vehículo.',
    '<b>Rastreo en tiempo real</b> en el mapa.',
    '<b>Mensajes</b> con su domiciliario, sin compartir el teléfono.',
    'Un número rojo en «Mensajes» indica mensajes sin leer.']) + '''</div></div>''' + tel(('c-encurso', 'El cliente ve quién le lleva el pedido y dónde va.'), ('c-chat', 'Conversación entre cliente y domiciliario, con respuestas rápidas y la opción de reportar.'), ('d-encurso', 'El domiciliario, con Navegar, Mensajes, Llamar y Completar.')) + fin())

add('<section class="cap" style="break-before:auto">' + '''
<h3>Reglas del chat</h3>''' + tabla(['Regla', 'Qué significa'], [
    ['Quién participa', 'Solo el cliente del pedido y el domiciliario que lo aceptó. El negocio no ve la conversación.'],
    ['Cuándo se escribe', 'Solo mientras el pedido está «En curso». Al entregarse o cancelarse queda de solo lectura.'],
    ['Largo y ritmo', 'Hasta 500 caracteres por mensaje y 5 mensajes cada 10 segundos.'],
    ['Cuánto se guarda', 'Se puede leer hasta 30 días después de cerrado el pedido y luego se elimina automáticamente.'],
    ['Reportar', '«Reportar esta conversación» cuenta qué pasó. Solo entonces el equipo de administración puede leerla, y no se borra hasta resolver el reporte.'],
], ['26%', '74%']) + '''
<h3>La ubicación del domiciliario</h3>
<p>Estar «Conectado» <b>no</b> comparte la ubicación. La app la envía únicamente mientras el domiciliario tiene una entrega en curso (se actualiza cada 30 segundos) para que el cliente lo siga en el mapa. Al completar la entrega se deja de compartir y la ubicación se borra. Sin pedido asignado, nadie recibe su posición.</p>''' + box('Tenlo en cuenta', 'AmiOriente funciona desde el navegador. Si el domiciliario deja la app en segundo plano o apaga la pantalla, el celular puede pausar el envío de la ubicación y el cliente dejará de verlo en el mapa. Durante la entrega conviene <b>mantener la app abierta y la pantalla encendida</b>.', 'aviso') + '''
<h3>El cobro al recibir</h3>
<p><b>Pedido en efectivo:</b> el domiciliario cobra al entregar (botón «Cobrar en Efectivo»). <b>Pedido pagado en línea:</b> la app muestra «Ya está pagado: no cobres» y no se recibe dinero. La plataforma no mueve el efectivo: la forma en que llega hasta el negocio la define el operador (ver capítulo 18).</p><h3>Foto de la entrega y avisos</h3><p>Al completar, el domiciliario puede <b>adjuntar una foto</b> del pedido entregado (opcional): <b>aparece en el chat del pedido</b> (la ven el cliente y el domiciliario) y queda guardada de forma privada como respaldo. En el historial, al tocar una entrega, el domiciliario ve todo lo que se realizó: productos, tiempos, ganancia, la foto y la conversación (mientras el chat no se haya eliminado). Con «Activar avisos» el celular notifica mensajes y pedidos nuevos aunque la pantalla esté apagada.</p>
<div class="nota"><b class="t">No compartas datos sensibles</b>Ni contraseñas, ni códigos de verificación, ni datos bancarios por el chat. AmiOriente nunca los pide.</div>''' + fin())

add(cap('10', 'Parte B · Paso 5', 'Cierre y liquidación',
        'Al pulsar «Completar» el pedido queda entregado y el sistema deja listo todo lo que viene después.') + '''
<h3>Qué ocurre al completar la entrega</h3>''' + tabla(['Quién', 'Qué pasa'], [
    [R_CLI, 'El pedido pasa a <b>Historial</b> como «Entregado». El chat queda de solo lectura. Puede calificar en <b>Reseñas</b>.'],
    [R_DOM, 'La entrega aparece en <b>Historial</b> y su ganancia se suma en <b>Ganancias</b> como «Pendiente de pago».'],
    [R_NEG, 'El pedido queda «Entregado» en su lista. En <b>Finanzas</b> aparece la liquidación del domicilio por pagar al domiciliario.'],
    [R_PLAT, 'Cierra la entrega, genera la liquidación, deja de compartir la ubicación y programa el borrado del chat a los 30 días.'],
], ['14%', '86%']) + '''
<h3>Cómo se reparte el valor del domicilio</h3>
<p>Por cada pedido entregado, el <b>70 %</b> del valor del domicilio es del domiciliario y el <b>30 %</b> queda para la plataforma. Ejemplo con un domicilio de $4.000: $2.800 para el domiciliario y $1.200 para la plataforma.</p>''' + tel(('d-ganancias', 'Ganancias del domiciliario: total, pendiente de pago, entregas y promedio.')) + '''
<h3>Pagar la liquidación</h3>''' + pasos([
    'El negocio abre <b>Finanzas → Liquidaciones a Domiciliarios</b>: ve cada liquidación pendiente con el nombre del domiciliario y el valor.',
    'Le paga al domiciliario <b>en efectivo o por transferencia, por fuera de la plataforma</b>.',
    'Pulsa <b>Marcar pagado</b>. La liquidación pasa a «Pagado» y el domiciliario la ve como «Ya pagado» en Ganancias.']) + fig('t-finanzas', 'Finanzas del negocio: balance, ventas, comisión de AmiOriente y liquidaciones a domiciliarios.', '160mm') + fin())

add(cap('11', 'Parte B · Excepciones', 'Cuando algo se sale del camino',
        'No todos los pedidos son perfectos. Esta tabla dice qué pasa y quién actúa en las situaciones más comunes. Recuerda: cuando el pedido ya está «En curso», el domiciliario puede devolverlo al negocio; los demás problemas los resuelve Soporte (capítulo 20).') + tabla(['Situación', 'Qué pasa en la app', 'Quién actúa y cómo'], [
    ['El cliente se arrepiente', 'Mientras el pedido esté Pendiente o Confirmado, el botón «Cancelar pedido» está disponible. Desde «En preparación» desaparece.', '<b>Cliente:</b> cancela con el botón. Si ya se prepara, llama al negocio (su teléfono está en la ficha). <b>Negocio:</b> puede cancelar hasta que el domiciliario recoja.'],
    ['El negocio no puede cumplir (se acabó un producto, cerró)', 'El negocio puede cancelar hasta «Listo para recogida». El cliente ve «Cancelado» y el motivo; el inventario vuelve.', '<b>Negocio:</b> pulsa Cancelar con el motivo y avisa al cliente si es necesario.'],
    ['Nadie toma un pedido «Listo»', 'El pedido sigue en «Listo para recogida» y visible en «Disponibles».', '<b>Operador:</b> avisa a los domiciliarios conectados. <b>Negocio:</b> si tarda demasiado, puede cancelarlo (aún no está en curso).'],
    ['El domiciliario no puede entregar un pedido «En curso»', 'El domiciliario pulsa «No puedo entregar», elige el motivo e indica si ya recogió el pedido. El pedido vuelve al negocio: a «Listo para recogida» (si no lo había recogido) o a «En preparación» (si ya lo tenía). Todos ven el cambio de estado.', '<b>Domiciliario:</b> devuelve el pedido desde su panel. <b>Negocio:</b> recibe un aviso con el motivo; si quedó «En preparación», lo marca «Listo» cuando tenga el producto de vuelta. <b>Cliente:</b> espera el nuevo domiciliario o llama al negocio. Si la app falla, avisan a Soporte.'],
    ['El cliente no está o no contesta', 'El domiciliario puede usar Mensajes y Llamar.', '<b>Domiciliario:</b> intenta por chat y por llamada. El operador define cuánto esperar y qué hacer con el pedido.'],
    ['Un mensaje del chat es abusivo o hay un conflicto', 'El botón «Reportar esta conversación» la envía al equipo de administración y la conserva hasta que se resuelva.', '<b>Administración:</b> revisa el reporte en su panel, lo atiende y lo marca como resuelto.'],
    ['Pago en línea rechazado o abandonado', 'El pedido queda «Esperando pago» y el cliente puede pulsar «Pagar ahora» de nuevo o cancelarlo. Si no se paga en 30 minutos se cancela solo y el inventario se repone.', '<b>Cliente:</b> reintenta con otro medio o elige efectivo creando un pedido nuevo. El negocio no ve nada hasta que el pago se aprueba.'],
    ['Pago aprobado después de cancelar', 'El pedido queda marcado para devolución.', '<b>Operador:</b> reembolsa desde el panel de Wompi (ver capítulo 18).'],
    ['No llegan los avisos', 'Sin «Activar avisos» el celular puede no notificar con la pantalla apagada.', '<b>Usuario:</b> activa los avisos en el menú; en iPhone, instala la app en la pantalla de inicio (iOS 16.4 o superior).'],
    ['La app no responde o falla una pantalla', 'La app muestra «Algo salió mal» con el botón «Recargar página».', '<b>Usuario:</b> recarga e inténtalo de nuevo. Si sigue, reporta en Soporte con una captura y la hora.'],
    ['Documentos del domiciliario vencidos', 'La declaración que firmó dice que no presta el servicio con documentos vencidos y que debe informar cualquier cambio. La app no bloquea automáticamente por vencimiento.', '<b>Operador:</b> verifica los documentos cuando los renueve y, si corresponde, pide una nueva declaración.'],
], ['24%', '38%', '38%']) + fin())

# =========================================================== PARTE C
add(parte('C', 'Guía de cada pantalla', 'Referencia detallada de cada perfil: qué hay en cada menú y para qué sirve.', '#6d28d9', '#f1ecfb',
          ['<b>12</b> Cliente', '<b>13</b> Negocio', '<b>14</b> Domiciliario', '<b>15</b> Administrador']))

add(cap('12', 'Parte C · Guía de cada pantalla', 'Cliente', 'Lo que necesitas para descubrir los negocios del Oriente, comprar con pocos toques y seguir tu pedido hasta tu puerta.') + '''
<h3>Explorar sin cuenta</h3>
<p>Cualquier persona puede mirar la plataforma sin registrarse. Solo se necesita cuenta para finalizar una compra.</p>
<div class="dos"><div class="tarjeta"><h3>Inicio</h3><p>Un buscador y las categorías de negocios. Escribe lo que necesitas o toca una categoría.</p></div><div class="tarjeta"><h3>Servicios</h3><p>Directorio de negocios con filtros por tipo (Restaurante, Hotel, Ropa, Farmacia, Papelería…).</p></div>
<div class="tarjeta"><h3>Productos</h3><p>Todos los productos de la región con buscador. Se pueden añadir al carrito o guardar con el corazón.</p></div><div class="tarjeta"><h3>Turismo</h3><p>Lugares de Marinilla y alrededores por categorías: hoteles, comida y sitios para visitar.</p></div></div>''' + fig('productos', 'Todos los productos, con búsqueda y botón de añadir al carrito.', '140mm') + '''
<h3>Crear la cuenta e instalar la app</h3>''' + pasos(['Entra a la app y elige <b>Cliente → Registro</b>.', 'Completa nombre, correo y una contraseña segura (la app te dice qué le falta).', 'Marca la autorización de <b>Términos y Política de Privacidad</b>; sin ella no se crea la cuenta.', 'Confirma tu correo con el enlace que te llega e inicia sesión: llegas a tu panel.']) + box('Instalarla como app', 'Desde el navegador del celular elige «Agregar a la pantalla de inicio» (o «Instalar aplicación» en el computador). Queda con su icono, como cualquier app. ¿Olvidaste la contraseña? En la entrada usa «¿Olvidaste tu contraseña?» y llega un enlace al correo.') + fin())

add('<section class="cap" style="break-before:auto">' + '''<h3>Mi cuenta: el menú del cliente</h3>''' + tabla(['Sección', 'Para qué sirve'], [
    ['Mis Pedidos', 'En curso (lo que aún no termina) e Historial (entregados y cancelados). Aquí se ve el domiciliario, el mapa, los mensajes y el botón Cancelar pedido.'],
    ['Mi Perfil', 'Nombre, correo, teléfono y dirección de entrega habitual.'],
    ['Lista de Deseos', 'Productos que guardaste con el corazón para comprarlos después.'],
    ['Mis Direcciones', 'Varias direcciones (casa, trabajo) para elegirlas rápido al comprar.'],
    ['Métodos de Pago', 'Tus preferencias de pago. Hoy se paga en efectivo al recibir; el pago en línea llegará cuando el administrador lo active.'],
    ['Notificaciones', 'Avisos sobre el estado de tus pedidos y novedades.'],
    ['Reseñas', 'Califica los negocios donde compraste.'],
    ['Cupones', 'Códigos de descuento disponibles.'],
], ['26%', '74%']) + fig('perfil', 'Mi perfil: datos personales y dirección de entrega.', '140mm') + box('Pedidos de varios negocios', 'Puedes llevar productos de más de un negocio en el mismo carrito. El pedido se separa por negocio y cada uno tiene su propia preparación, su estado y su domiciliario.') + fin())

add(cap('13', 'Parte C · Guía de cada pantalla', 'Negocio', 'Todo lo que necesitas para vender: productos, pedidos en vivo, caja, equipo y las herramientas propias de tu tipo de negocio.') + '''
<h3>Registro y tipo de negocio</h3>
<p>Al registrar el negocio se elige su tipo. A partir de esa elección el panel cambia los nombres (por ejemplo, «Platos» en un restaurante o «Medicamentos» en una farmacia) y muestra solo las herramientas que ese negocio necesita. El negocio queda activo al registrarse; el administrador puede suspenderlo si es necesario.</p>
<p><b>Imagen opcional:</b> al registrarse se puede elegir una foto o el logo; si no, se usa una ilustración por defecto y se sube después en <b>Configuración</b>.</p>''' + fig('registro-negocio', 'Registro de negocio: se elige primero el tipo de negocio.', '150mm') + tabla(['Tipo de negocio', 'Cómo llama a sus cosas', 'Herramientas propias'], [
    ['Restaurante', 'Platos, comandas, ingredientes', 'Mesas, menú digital, mantenimiento de cocina, punto de venta'],
    ['Farmacia / Droguería', 'Medicamentos, stock', 'Ficha de medicamento, inventario rápido, punto de venta'],
    ['Mercado / Supermercado', 'Productos, stock', 'Catálogo, inventario rápido, punto de venta'],
    ['Tienda de ropa', 'Prendas, existencias', 'Variantes (talla y color), inventario rápido, punto de venta'],
    ['Agro / Cultivos', 'Cosechas, insumos, pedidos mayoristas', 'Cosechas, insumos y semillas, pedidos por volumen, entrenador virtual'],
    ['Hotel / Turismo', 'Habitaciones, reservas', 'Habitaciones, reservas, recepción, huéspedes'],
    ['Papelería · Panadería · Variedades · Veterinaria · Comercio general', 'Artículos / productos (la veterinaria usa «Cita/Venta»)', 'Catálogo ágil, inventario rápido, punto de venta'],
], ['26%', '32%', '42%']) + fin())

add('<section class="cap" style="break-before:auto">' + '''<h3>Los menús del panel</h3>''' + tabla(['Menú', 'Para qué sirve'], [
    ['Resumen', 'Primera pantalla: ventas totales, pedidos completados, inventario activo, comisión de la plataforma (12 %) y gráfica de ingresos por período.'],
    ['Productos (Platos, Medicamentos…)', 'Lo que vendes: nombre, precio, existencias, categoría, descripción y foto. Pon foto y descripción corta a tus productos más vendidos.'],
    ['Pedidos (Comandas)', 'El corazón del día a día: ver el Paso 2 (capítulo 7).'],
    ['Punto de venta', 'Venta en el mostrador: tocas los productos, se arma el pedido, ves el total y cobras. Descuenta del inventario como un pedido en línea.'],
    ['Finanzas', 'Balance, ventas, comisión de AmiOriente, historial y <b>liquidaciones a domiciliarios</b> (capítulo 10).'],
    ['Clientes', 'Quiénes te compran y con qué frecuencia.'],
    ['Descuentos', 'Códigos con porcentaje o valor fijo y fecha de vencimiento; el cliente los aplica al comprar.'],
    ['Analíticas', 'Gráficas de ventas y de los productos que más se mueven.'],
    ['Pagos', 'Hoy se recibe en efectivo al entregar. Los pagos en línea (tarjeta, PSE, Nequi) llegarán cuando el administrador los active: esos pedidos llegan ya pagados.'],
    ['Envíos <i>(solo dueño)</i>', 'Zonas y tarifas de domicilio que el cliente elige al pagar. Sin tarifas, se cobra el domicilio base de la plataforma.'],
    ['Impuestos <i>(solo dueño)</i>', 'Tasas (por ejemplo, IVA) que se suman al subtotal. Consulta a tu contador antes de configurarlas: se cobran tal cual a tus clientes.'],
    ['Equipo', 'Invita personas por su correo y asigna rol (ver tabla siguiente).'],
    ['Comisión', 'La comisión del 12 % por venta que cobra AmiOriente y el uso de tu equipo (hasta 10 personas).'],
    ['Configuración <i>(solo dueño)</i>', 'Datos públicos: nombre, descripción, logo, dirección, horario, contacto y redes.'],
    ['Soporte', 'Describe un problema y llega al equipo de administración.'],
    ['<i>Módulos que ves</i>', 'El administrador decide qué módulos aparecen en tu menú; Resumen, Configuración y Soporte siempre están. Si necesitas otro, pídelo por Soporte.'],
], ['26%', '74%']) + '''
<div class="dos"><div>''' + fig('platos', 'Productos (platos) con precio y existencias.') + '''</div><div>''' + fig('pos', 'Punto de venta: productos a la izquierda y el pedido actual a la derecha.') + '''</div></div>''' + fin())

add('<section class="cap" style="break-before:auto">' + '''<h3>Equipo de trabajo</h3>
<p>Invita a otras personas a trabajar en el mismo negocio con el correo con el que ya se registraron en AmiOriente.</p>''' + tabla(['Rol', 'Qué puede hacer'], [
    ['Dueño', 'Todo, incluidos pagos, envíos, impuestos y configuración. No se puede quitar.'],
    ['Administrador', 'Opera el negocio y el equipo.'],
    ['Colaborador', 'Gestiona pedidos y productos, y vende en caja. No toca pagos ni configuración.'],
], ['26%', '74%']) + '''<h3>Comisión: todo es por comisión</h3>''' + tabla(['Concepto', 'Cómo funciona'], [
    ['Comisión por venta', '<b>12 %</b> del subtotal de los productos de cada venta (no incluye servicio, domicilio ni impuestos).'],
    ['Mensualidad', 'No hay: sin planes ni costos fijos. Pagas solo cuando vendes.'],
    ['Equipo', 'Hasta 10 personas por negocio (el dueño cuenta).'],
    ['Ejemplo', 'Vendes $100.000 en productos: la comisión es $12.000 y te quedan $88.000.'],
], ['24%', '76%']) + '''<p style="font-size:8.5pt;color:#6b7280">La comisión se registra con la tasa vigente al momento de cada pedido; si algún día cambia, aplica solo a los pedidos nuevos. En «Tarifas» (/#/precios) y en el menú «Comisión» siempre ves la vigente.</p>
<div class="dos"><div>''' + fig('equipo', 'Equipo de trabajo: agregar una persona por correo y rol.') + '''</div><div>''' + fig('config', 'Configuración: datos públicos, horario y contacto.') + '''</div></div>
<h3>Herramientas según el nicho</h3>
<p><b>Restaurante:</b> mesas, menú digital, mantenimiento de cocina e ingredientes. <b>Farmacia:</b> ficha propia de medicamento y control de stock. <b>Ropa:</b> variantes de talla y color. <b>Agro:</b> cosechas, insumos y un entrenador virtual que explica cómo poner precios y vender más. <b>Hotel:</b> habitaciones, reservas, recepción y huéspedes. <b>Veterinaria:</b> productos y servicios («Cita/Venta»).</p>''' + fin())

add(cap('14', 'Parte C · Guía de cada pantalla', 'Domiciliario', 'Trabajo independiente: tú decides si te conectas, cuándo y qué pedidos aceptas.') + '''
<h3>Registro, declaración y fotografía</h3>''' + pasos([
    'Entra a <b>Domiciliario → Registro</b> y completa tus datos.',
    '<b>Firma la declaración de domiciliario independiente.</b> Afirmas, entre otras cosas, que prestas el servicio de forma autónoma, con tus propios medios, que tus documentos (licencia, SOAT, revisión técnico-mecánica si usas vehículo motorizado) están vigentes, que estás afiliado a seguridad social, y que informarás cualquier vencimiento.',
    'Autoriza el tratamiento de tu <b>fotografía</b> y tómala con la cámara de la app: el cliente la verá junto a tu nombre y tu placa.',
    'Confirma tu correo e inicia sesión. Sin declaración ni foto no podrás aceptar pedidos.']) + '''
<h3>Tu panel de entregas</h3>''' + tabla(['Pestaña', 'Qué muestra'], [
    ['Disponibles', 'Pedidos que esperan domiciliario: negocio, zona, tarifa y tu ganancia (los datos del cliente solo salen al aceptar). «Ver Detalles» y «Aceptar Pedido». Necesitas estar «Conectado».'],
    ['En curso', 'Tu entrega actual: direcciones, mapa, Navegar, Mensajes (puedes responder al cliente), Llamar, «Ya recogí el pedido», «No puedo entregar» y Completar (con foto opcional).'],
    ['Historial', 'Entregas que ya completaste.'],
    ['Ganancias', 'Ganancias totales y de hoy, pendiente de pago, ya pagado, entregas realizadas, promedio por entrega y rendimiento semanal.'],
], ['22%', '78%']) + '''
<div class="dos"><div class="tarjeta"><h3>Conectarse</h3><p>El botón «Conectarme» (en el menú del panel) te habilita para aceptar pedidos. Desconectarte no cancela nada. Estar conectado <b>no</b> comparte tu ubicación.</p></div>
<div class="tarjeta"><h3>Ubicación</h3><p>Solo se envía mientras llevas una entrega en curso, cada 30 segundos, para que el cliente te vea en el mapa. Mantén la app abierta y la pantalla encendida.</p></div></div>''' + box('Cómo se te paga', 'Por cada entrega completada ganas el 70 % del valor del domicilio. La liquidación queda «Pendiente de pago» y el negocio te la paga en efectivo o transferencia; cuando lo hace, la marca como pagada y tú lo ves en Ganancias.', 'clave') + fin())

add(cap('15', 'Parte C · Guía de cada pantalla', 'Administrador', 'El perfil de administrador es para el equipo del operador. Entra con su cuenta y abre el Panel de Administración en /#/admin.') + '''
<p>Las cuentas de administrador no se crean desde el registro público: las asigna SYNFLOW IA a las personas que el operador designe.</p>''' + fig('admin', 'Panel de Administración: resumen, negocios registrados, solicitudes de soporte y reportes de conversaciones.', '135mm') + tabla(['Sección', 'Para qué sirve'], [
    ['Resumen', 'Tres cifras: negocios totales, activos y suspendidos.'],
    ['Negocios registrados', 'Lista con buscador de cada negocio. Permite <b>Suspender</b> o reactivar un negocio y elegir los <b>Módulos</b> que ve cada negocio en su panel.'],
    ['Módulos por negocio', 'En «Módulos» marcas exactamente lo que cada negocio verá en su menú, según su tipo; lo no marcado no aparece. Un módulo nuevo no se muestra hasta habilitarlo.'],
    ['Pagos en línea (Wompi)', 'Se habilitan a solicitud del administrador: SYNFLOW IA configura las claves de la pasarela y el aviso de pagos, y se prueba con un monto pequeño. Guía técnica: documento «Pagos Wompi».'],
    ['Solicitudes de soporte', 'Mensajes que envían los negocios desde «Soporte». Se atienden desde aquí.'],
    ['Reportes de conversaciones', 'Reportes del chat entre cliente y domiciliario. Se abre la conversación, se atiende el reporte y se marca como resuelto; mientras tanto la conversación no se borra.'],
    ['Declaraciones de domiciliarios', 'Lista de declaraciones firmadas. Se puede abrir cada una y ver exactamente el texto que firmó la persona.'],
], ['28%', '72%']) + box('Qué no hay aquí', 'No hay una pantalla para «aprobar» negocios antes de que vendan (quedan activos al registrarse) ni para asignar pedidos a mano. Si un negocio incumple, se suspende; si un domiciliario no debe seguir, se resuelve con SYNFLOW IA.', 'aviso') + fin())

# =========================================================== PARTE D
add(parte('D', 'Operar el ecosistema', 'Lo que necesita el agente o representante legal que opera AmiOriente en el Oriente Antioqueño: rutina, altas, dinero, datos y soporte.', '#1e3a8a', '#e8eefb',
          ['<b>16</b> Rutina de operación', '<b>17</b> Incorporar negocios y domiciliarios', '<b>18</b> El dinero en el ecosistema', '<b>19</b> Cumplimiento y datos personales', '<b>20</b> Soporte y continuidad', '<b>21</b> Preguntas frecuentes y glosario']))

add(cap('16', 'Parte D · Operar el ecosistema', 'Rutina de operación', 'Una plataforma de pedidos vive de la confianza: que el negocio responda, que el domiciliario llegue y que el cliente reciba. Esta rutina ayuda a cuidar eso.') + tabla(['Cuándo', 'Qué revisar', 'Dónde'], [
    ['<b>Todos los días</b>', ['Solicitudes de soporte nuevas y reportes de chat abiertos.', 'Pedidos que llevan mucho tiempo en «Pendiente» o «Listo para recogida» sin movimiento.', 'Que haya domiciliarios conectados en las horas pico.'][0] + '<br>' + 'Pedidos que llevan mucho tiempo en «Pendiente» o «Listo para recogida» sin movimiento.<br>Que haya domiciliarios conectados en las horas pico.', 'Panel de Administración; avisos de los negocios'],
    ['<b>Cada semana</b>', 'Negocios nuevos y su configuración (horario, productos, fotos); domiciliarios nuevos con declaración y foto; negocios suspendidos o inactivos; sugerencias recibidas.', 'Negocios registrados; Declaraciones'],
    ['<b>Cada mes</b>', 'Reporte mensual de SYNFLOW IA (disponibilidad, soporte, copias, uso); liquidaciones pendientes de pago a domiciliarios; mejoras y funciones pedidas.', 'Reporte mensual; Finanzas de los negocios'],
    ['<b>Cada trimestre</b>', 'Revisión de las reglas operativas (zonas, tarifas, horarios), de los documentos de domiciliarios y de la satisfacción de negocios y clientes.', 'Reunión de operación'],
], ['16%', '58%', '26%']) + '''
<h3>Cifras que conviene mirar</h3>''' + checks(['Pedidos por día y por negocio; pedidos cancelados y sus motivos.', 'Tiempo desde que entra un pedido hasta que el negocio lo confirma, y hasta que un domiciliario lo acepta.', 'Entregas completadas por domiciliario y liquidaciones pendientes.', 'Solicitudes de soporte abiertas y tiempo de respuesta.']) + box('Metas operativas sugeridas', 'La plataforma no impone tiempos. Un punto de partida razonable: confirmar un pedido en menos de 5 minutos, tener un domiciliario asignado en menos de 10 minutos desde «Listo», y responder soporte el mismo día hábil. Ajústalas con la experiencia de la región.') + fin())

add(cap('17', 'Parte D · Operar el ecosistema', 'Incorporar negocios y domiciliarios', 'Un buen arranque se logra con pocas personas bien acompañadas. Estas listas guían el alta de cada perfil.') + '<div class="dos"><div class="tarjeta"><h3>' + R_NEG + ' Alta de un negocio</h3>' + pasos([
    'El negocio se registra desde «Para Negocios» y elige su tipo.',
    'Revisa con él su configuración: nombre, logo, dirección, horario, teléfono y WhatsApp.',
    'Ayúdale a cargar sus productos principales con precio, existencias y foto.',
    'Configura Envíos e Impuestos con su contador, si aplica.',
    'Explica el aviso de pedidos (sonido y notificaciones) y haz con él un pedido de prueba.',
    'Explícale que todo es por comisión (12 % por venta, sin mensualidad) y verifica que sepa cómo pagar las liquidaciones de domicilio.']) + '</div><div class="tarjeta"><h3>' + R_DOM + ' Alta de un domiciliario</h3>' + pasos([
    'Se registra, firma la declaración y se toma la fotografía.',
    'Verifica que sus documentos estén vigentes (licencia, SOAT y revisión técnico-mecánica si usa vehículo motorizado) y que esté afiliado a seguridad social.',
    'Explica cómo conectarse, aceptar, navegar, escribir y completar.',
    'Explica que solo verá los pedidos que el negocio deje «Listo para recogida», y acuerda cómo recibe su liquidación.',
    'Haz con él una entrega de prueba.']) + '</div></div>' + '''
<h3>Suspender o reactivar un negocio</h3>
<p>En el Panel de Administración, junto al negocio, pulsa <b>Suspender</b> (o <b>Reactivar</b>). Úsalo cuando el negocio incumpla las reglas del operador o a petición suya. Antes de suspender, asegúrate de que no tenga pedidos en curso.</p>
<h3>Capacitación mínima</h3>''' + checks(['30 minutos para cada negocio: panel, aviso de pedidos y cómo cancelar.', '20 minutos para cada domiciliario: conexión, aceptar, entrega, chat y ganancias.', 'Un canal (por ejemplo, un grupo de WhatsApp) para dudas rápidas, además de la sección Soporte.']) + fin())

add(cap('18', 'Parte D · Operar el ecosistema', 'El dinero en el ecosistema', 'Aquí se explica cómo se mueve el dinero. La plataforma registra los valores; el efectivo y las transferencias ocurren entre las personas.') + tabla(['Concepto', 'Quién paga', 'Quién recibe', 'Cómo se calcula', 'Cómo se mueve'], [
    ['Pago en línea <i>(próximamente)</i>', 'Cliente', 'Cuenta de SYNFLOW IA', 'Total del pedido, por Wompi', 'Reembolsos desde el panel de Wompi; la liquidación al negocio sigue manual'],
    ['Productos', 'Cliente', 'Negocio', 'Precios del negocio × cantidad', 'Efectivo al recibir'],
    ['Servicio', 'Cliente', 'Plataforma', '$2.000 por pedido', 'Incluido en el total del pedido'],
    ['Domicilio', 'Cliente', '70 % domiciliario, 30 % plataforma', 'Tarifa del negocio o $4.000 base', 'El negocio paga el 70 % al domiciliario y lo marca en Finanzas'],
    ['Impuestos', 'Cliente', 'Según el negocio', '% sobre el subtotal, configurado por el dueño', 'Los declara el negocio'],
    ['Comisión por venta', 'Negocio', 'Plataforma', '12 % del subtotal de productos', 'Se muestra en Finanzas del negocio'],
], ['16%', '12%', '20%', '28%', '24%']) + box('Lo que la plataforma NO hace hoy', 'Hoy el cobro es en efectivo: la plataforma solo calcula totales y registra liquidaciones; no paga a los domiciliarios ni a los negocios. El pago en línea con Wompi (tarjeta, PSE, Nequi) está construido y se activará cuando el administrador lo solicite; aun así, el dinero llega a la cuenta de SYNFLOW IA y el reparto a negocios y domiciliarios sigue siendo manual.', 'aviso') + '''
<h3>Acuerdos operativos que debe definir el operador</h3>
<p>Como el cobro es en efectivo, hay decisiones que no están automatizadas y deben quedar escritas y comunicadas a negocios y domiciliarios:</p>''' + tabla(['Decisión', 'Opciones habituales', 'Recomendación'], [
    ['¿Quién cobra el efectivo al cliente?', 'El domiciliario cobra el total y lo entrega al negocio; o el cliente paga el producto al negocio y el domicilio al domiciliario.', 'Elegir una sola regla y ponerla por escrito. Si el domiciliario cobra todo, definir cuándo y cómo entrega el dinero.'],
    ['¿Cada cuánto se liquida al domiciliario?', 'Por entrega, diario o semanal.', 'Semanal o diario, siempre contra la lista de «Liquidaciones» de Finanzas.'],
    ['¿Qué pasa si el cliente no paga?', 'El domiciliario retiene el pedido; se cancela; se reporta.', 'Definir una política clara y avisar a Soporte para dejar constancia.'],
    ['¿Quién cubre un pedido perdido o dañado?', 'Negocio, domiciliario o el operador, según la causa.', 'Una política simple por escrito evita conflictos.'],
    ['¿Qué zonas y horarios cubre el servicio?', 'Municipios, barrios, horas de atención.', 'Empezar con pocas zonas y ampliar con la experiencia.'],
], ['28%', '38%', '34%']) + '''
<h3>Valores que cambian solo con SYNFLOW IA</h3>
<p>La tarifa de servicio ($2.000), el domicilio base ($4.000), el reparto 70/30 del domicilio y la comisión del 12 % por venta están configurados en la plataforma. Para cambiarlos, el operador lo solicita a SYNFLOW IA (cotización de cambio según el contrato).</p>''' + fin())

add(cap('19', 'Parte D · Operar el ecosistema', 'Cumplimiento y datos personales', 'Resumen para el representante legal. No es asesoría jurídica: sirve para saber qué hace la plataforma y qué sigue siendo responsabilidad del operador.') + '''
<h3>Quién es responsable de los datos</h3>
<p>Para la Ley 1581 de 2012, el <b>operador es el responsable</b> del tratamiento de los datos personales de sus usuarios y <b>SYNFLOW IA actúa como encargado</b>: los aloja, los protege y solo los usa para prestar el servicio, según el contrato de encargo de tratamiento.</p>
<h3>Qué datos guarda la plataforma y por cuánto tiempo</h3>''' + tabla(['Dato', 'Para qué', 'Cuánto se conserva'], [
    ['Cuenta (nombre, correo, teléfono, dirección)', 'Operar la cuenta y los pedidos.', 'Mientras la cuenta exista.'],
    ['Pedidos y entregas', 'Prestar el servicio, historial y liquidaciones.', 'Según la política de tratamiento del operador.'],
    ['Mensajes del chat', 'Comunicar cliente y domiciliario durante la entrega.', 'Hasta 30 días después de cerrado el pedido; se eliminan solos. Un reporte abierto los conserva hasta resolverlo.'],
    ['Ubicación del domiciliario', 'Rastreo durante la entrega.', 'Solo mientras dura la entrega; se borra al completarla.'],
    ['Declaración y fotografía del domiciliario', 'Soporte de la relación independiente y verificación de identidad ante el cliente.', 'Según la política del operador. La fotografía es dato sensible: se trata con autorización expresa.'],
    ['Consentimientos', 'Constancia de aceptación de términos y privacidad (con versión y fecha).', 'Mientras la cuenta exista.'],
], ['32%', '38%', '30%']) + '''
<h3>Qué ofrece la plataforma</h3>''' + checks([
    'Aceptación obligatoria de <b>Términos y Política de Privacidad</b> al registrarse, con registro de versión y fecha.',
    'Páginas públicas de <b>Términos</b>, <b>Privacidad</b> y <b>Mis datos personales</b> (consulta, corrección y supresión).',
    'Declaración del domiciliario como <b>trabajador independiente</b>, guardada con el texto exacto que firmó.',
    'Cada persona ve solo lo suyo; el teléfono del cliente solo se entrega al domiciliario asignado, mientras el pedido va en curso.']) + '''
<h3>Lo que sigue siendo del operador</h3>''' + checks([
    'Publicar y mantener su política de tratamiento de datos y atender las consultas y reclamos de los titulares.',
    'Cumplir las normas de su actividad: tributarias y de facturación, protección al consumidor, registros de turismo cuando aplique, normas sanitarias para alimentos y medicamentos.',
    'Las obligaciones laborales y de seguridad social aplicables a quienes prestan servicios de reparto mediante plataformas, según la ley vigente.',
    'Notificar a las autoridades y a los titulares si ocurre un incidente de seguridad (SYNFLOW IA le avisa sin demora).']) + '<p style="font-size:8.5pt;color:#92400e"><b>Consulta a tu abogado:</b> las normas de plataformas de reparto cambian con frecuencia; valida las obligaciones vigentes antes de abrir el servicio.</p>' + fin())

add(cap('20', 'Parte D · Operar el ecosistema', 'Soporte y continuidad', 'Quién atiende qué, cómo se reporta y qué hace SYNFLOW IA para que la plataforma siga funcionando.') + tabla(['Nivel', 'Quién', 'Atiende'], [
    ['1', 'El operador (administración)', 'Dudas de uso de negocios, clientes y domiciliarios; reportes de chat; conflictos entre partes; altas y suspensiones; políticas de caja.'],
    ['2', 'SYNFLOW IA (soporte técnico)', 'Caídas, errores de la app, lentitud, restauración de datos, cambios de configuración, pedidos que quedan atascados «En curso» y cualquier cosa que el operador no pueda resolver desde su panel.'],
], ['10%', '30%', '60%']) + '''
<h3>Cómo reportar a SYNFLOW IA</h3>
<p>El administrador del operador escribe por el canal de soporte acordado en el contrato, indicando <b>qué pasó, cuándo, en qué pantalla y con captura si puede</b>. SYNFLOW IA confirma el recibido, asigna la gravedad y responde en los tiempos del acuerdo de servicio.</p>''' + tabla(['Gravedad', 'Ejemplo', 'Primera respuesta', 'Solución objetivo'], [
    ['Crítica', 'La app no abre o no se pueden crear pedidos', '4 horas hábiles', '1 día hábil'],
    ['Alta', 'Falla una función clave (chat, aceptar pedidos)', '1 día hábil', '3 días hábiles'],
    ['Media', 'Error con solución provisional', '2 días hábiles', '10 días hábiles'],
    ['Baja', 'Consulta, ajuste menor o mejora', '5 días hábiles', 'Se programa'],
], ['14%', '44%', '22%', '20%']) + '<p style="font-size:8.5pt;color:#6b7280">Tiempos de referencia del anexo de niveles de servicio del contrato; el contrato firmado prevalece.</p>' + '''
<h3>Qué hace SYNFLOW IA para mantener la plataforma</h3>''' + tabla(['Frecuencia', 'Tareas'], [
    ['Cada día', 'Copia cifrada de la base de datos y de las fotos, guardada fuera del servidor; vigilancia automática.'],
    ['Cada mes', 'Actualizaciones de seguridad, revisión de errores y consumo, verificación de copias y reporte mensual al operador.'],
    ['Cada trimestre', 'Restauración de prueba de una copia, revisión de dependencias y prueba de carga básica.'],
    ['Cada año', 'Revisión de seguridad, renovación de dominio y certificados, revisión del tamaño del servidor.'],
], ['20%', '80%']) + '''
<h3>Si «la app no abre»: lista de verificación</h3>''' + checks(['¿El celular tiene internet? Prueba con otro sitio.', 'Recarga la página (o cierra y abre la app instalada).', 'Prueba desde otro navegador o dispositivo.', 'Si ocurre a varias personas a la vez, avisa de inmediato a SYNFLOW IA como gravedad crítica.']) + fin())

add(cap('21', 'Parte D · Operar el ecosistema', 'Preguntas frecuentes y glosario') + '<div class="dos"><div>' +
    '<h3>' + 'Clientes' + '</h3><p><b>¿Puedo comprar sin cuenta?</b> Puedes mirar todo, pero al finalizar la compra la app te lleva a crear tu cuenta y vuelves al pago.</p><p><b>¿Cómo pago?</b> En efectivo al recibir el pedido; el pago en línea llegará cuando el administrador lo active.</p><p><b>¿Puedo cancelar?</b> Sí, mientras el pedido esté «Pendiente» o «Confirmado». Después, llama al negocio.</p><p><b>¿Cómo sé quién me trae el pedido?</b> En «Mis pedidos» ves su foto, nombre, placa y vehículo, y el mapa.</p>' +
    '<h3>Negocios</h3><p><b>¿Cómo me entero de un pedido?</b> Por el aviso en pantalla, el sonido y la notificación del navegador.</p><p><b>¿Puedo cancelar un pedido?</b> Hasta que el domiciliario lo recoja. Usa «Cancelar», no la papelera.</p><p><b>¿Quién paga al domiciliario?</b> El negocio, el 70 % del domicilio, y lo marca en Finanzas.</p><p><b>¿Cuánto cuesta usar AmiOriente?</b> Todo es por comisión: 12 % del subtotal de productos de cada venta, sin mensualidad.</p>' +
    '</div><div>' + '<h3>Domiciliarios</h3><p><b>¿Por qué no puedo aceptar?</b> Revisa que estés «Conectado» y que tengas la declaración y la fotografía.</p><p><b>¿Qué pasa si otro acepta primero?</b> La app avisa y el pedido sale de tu lista.</p><p><b>¿Cuándo comparto mi ubicación?</b> Solo mientras llevas una entrega en curso.</p><p><b>¿Cuánto gano?</b> El 70 % del valor del domicilio por entrega completada; lo ves en «Ganancias».</p><p><b>¿Puedo dejar un pedido que ya acepté?</b> Sí: en «En curso» pulsa «No puedo entregar», elige el motivo e indica si ya lo recogiste. Vuelve al negocio.</p>' +
    '<h3>Operador</h3><p><b>¿Puedo cambiar la tarifa de servicio o el domicilio base?</b> Se solicita a SYNFLOW IA.</p><p><b>¿Hay cobro en línea?</b> Está construido con Wompi y se activa a tu solicitud (ver capítulo 15 y el documento de pagos).</p><p><b>¿Dónde veo los errores o caídas?</b> En el reporte mensual de SYNFLOW IA; ante una falla, repórtala a soporte.</p></div></div>' + '''
<h2>Glosario</h2>''' + tabla(['Término', 'Significado'], [
    ['Pedido', 'Compra de un cliente a un negocio. Un carrito con varios negocios genera varios pedidos.'],
    ['Entrega', 'El trabajo del domiciliario para llevar un pedido; se crea al aceptar.'],
    ['Liquidación', 'Lo que se le debe al domiciliario por una entrega (70 % del domicilio).'],
    ['Panel', 'La pantalla principal de cada perfil.'],
    ['PWA (app instalable)', 'Una web que se instala en el celular o computador y se comporta como una app.'],
    ['Operador', 'Quien distribuye y administra AmiOriente en la región (el licenciatario).'],
    ['SYNFLOW IA', 'Proveedor técnico de la plataforma.'],
    ['Esperando pago', 'Estado de un pedido pagado en línea que aún no se aprueba; el negocio no lo ve.'],
    ['Wompi', 'Pasarela de pagos en línea (tarjeta, PSE, Nequi) de SYNFLOW IA.'],
    ['Módulo', 'Cada sección del panel de un negocio (Productos, Finanzas, Equipo…). El administrador puede ocultar los que no use.'],
], ['26%', '74%']) + fin())

add('<section class="cap">' + '''<div class="kicker">Anexo</div><h1>Hoja de referencia rápida</h1>
<p class="lead">Para imprimir o tener a mano en la operación diaria.</p>''' + estados_cadena() + '''
<div class="dos"><div class="tarjeta"><h3>Quién mueve cada estado</h3>''' + checks(['<b>Cliente:</b> crea el pedido; puede cancelar en Pendiente y Confirmado.', '<b>Negocio:</b> Confirmar → Preparar → Listo; puede cancelar hasta Listo.', '<b>Domiciliario:</b> acepta (pasa a En curso) y Completar (Entregado).', '<b>Nadie</b> cancela un pedido «En curso» desde la app; el domiciliario lo devuelve con «No puedo entregar» y, en otros casos, se escala a Soporte.']) + '''</div><div class="tarjeta"><h3>Lo que paga el cliente</h3>''' + checks(['Productos + servicio $2.000 + domicilio ($4.000 o tarifa del negocio) + impuestos − descuento.', 'Pago en efectivo al recibir.', 'Un pedido por negocio.']) + '''</div>
<div class="tarjeta"><h3>Reparto del domicilio</h3>''' + checks(['70 % domiciliario · 30 % plataforma.', 'El negocio paga y marca «Marcar pagado» en Finanzas.', 'Comisión del negocio: 12 % del subtotal de productos.']) + '''</div><div class="tarjeta"><h3>Chat y ubicación</h3>''' + checks(['Chat solo en «En curso»; 500 caracteres; 5 mensajes cada 10 s.', 'Se guarda 30 días y se borra.', 'Ubicación solo durante la entrega, cada 30 s.']) + '''</div>
<div class="tarjeta"><h3>Antes de aceptar (domiciliario)</h3>''' + checks(['Conectado.', 'Declaración firmada.', 'Fotografía tomada.']) + '''</div><div class="tarjeta"><h3>Contactos de soporte</h3><p>Canal del operador: [__________]<br>Soporte técnico SYNFLOW IA: [correo / WhatsApp según contrato]<br>Horario: lunes a viernes, [8:00 a. m. a 5:00 p. m.]</p></div></div>''' + fin())

def _pag(m):
    n = m.group(1)
    p = PAGS.get(n, '')
    return f'<i>{p}</i>'
html_body = ''.join(P)
import re as _re
html_body = _re.sub(r'<i data-n="([^"]+)"></i>', _pag, html_body)
html = f'<!doctype html><html lang="es"><head><meta charset="utf-8"><title>AmiOriente · Manual de operación y de usuario · {VERSION}</title><style>{CSS}</style></head><body>{html_body}</body></html>'
open(sys.argv[1], 'w', encoding='utf-8').write(html)
print('ok', len(html))
