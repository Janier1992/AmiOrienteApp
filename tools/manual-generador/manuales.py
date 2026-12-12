# -*- coding: utf-8 -*-
"""Genera los 4 manuales por perfil de AmiOriente a partir del contenido del manual completo (build_manual.py).
Uso: python3 manuales.py <carpeta_salida> <pages_dir>
"""
import sys, json, os, re

AQUI = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(AQUI, 'build_manual.py'), encoding='utf-8').read().split('\n')
ns = {'sys': sys, 'json': json, 'os': os}
# Línea 4 lee PAGS de argv; la reemplazamos. Se ejecuta hasta el final del contenido (línea 680).
fin_contenido = next(i for i, l in enumerate(src) if l.startswith('def _pag'))
code = '\n'.join(src[:3] + ['PAGS = {}'] + src[4:fin_contenido])
exec(code, ns)
P = ns['P']
CSS0 = ns['CSS']
fig, tel, box, pasos, checks, tabla = (ns[k] for k in ('fig', 'tel', 'box', 'pasos', 'checks', 'tabla'))
R_CLI, R_NEG, R_DOM, R_ADM, R_PLAT = (ns[k] for k in ('R_CLI', 'R_NEG', 'R_DOM', 'R_ADM', 'R_PLAT'))
estados_cadena = ns['estados_cadena']

OUT = sys.argv[1]
PAGES_DIR = sys.argv[2] if len(sys.argv) > 2 else ''
VERSION = 'Diciembre 2026 · v2'

# ------------------------------------------------------------------ utilidades de composición
# Índices del manual completo (orden de los add()):
I = dict(portada=0, uso=1, pA=2, c01=3, c02=4, c03=5, pB=6, c04=7, c05=8, c06=9, c06b=10, c07=11, c07b=12,
         c08=13, c08b=14, c09=15, c09b=16, c10=17, c11=18, pC=19, c12=20, c12b=21, c13=22, c13b=23, c13c=24,
         c14=25, c15=26, pD=27, c16=28, c17=29, c18=30, c19=31, c20=32, c21=33, anexo=34)
def B(k): return P[I[k]]

def kick(html, key, kicker, title=None, lead=None):
    """Reemplaza el kicker (y opcionalmente el título y la entradilla) del primer encabezado de capítulo."""
    html = re.sub(r'<div class="kicker">[^<]*</div>', f'<div class="kicker">@@{key}@@ · {kicker}</div>', html, count=1)
    if title:
        html = re.sub(r'<h1>[^<]*</h1>', f'<h1>{title}</h1>', html, count=1)
    if lead is not None:
        html = re.sub(r'<p class="lead">.*?</p>', f'<p class="lead">{lead}</p>' if lead else '', html, count=1, flags=re.S)
    return html

def cont(html):
    """Convierte un bloque (sección) en continuación sin salto de página."""
    return html

def cuerpo(html):
    """Quita la etiqueta de sección de apertura/cierre y devuelve solo el contenido."""
    html = re.sub(r'^<section[^>]*>', '', html.strip())
    return re.sub(r'</section>$', '', html)

def nuevo(key, kicker, titulo, lead, inner):
    l = f'<p class="lead">{lead}</p>' if lead else ''
    return f'<section class="cap"><div class="kicker">@@{key}@@ · {kicker}</div><h1>{titulo}</h1>{l}{inner}</section>'

def seguir(inner):
    return f'<section class="cap" style="break-before:auto">{inner}</section>'

def sin_aviso(html):
    return re.sub(r'<div class="aviso">.*?</div>', '', html, flags=re.S)

# Partes de «Reglas del chat / ubicación / cobro» (bloque c09b)
_p = re.split(r'(?=<h3>)', cuerpo(B('c09b')))
CHAT_TABLA, UBICACION = '<div style="break-inside:avoid">' + _p[1] + '</div>', _p[2]

# ------------------------------------------------------------------ excepciones por perfil
EXC = [
    ('c n d', 'El cliente se arrepiente', 'Mientras el pedido esté Pendiente o Confirmado, el botón «Cancelar pedido» está disponible. Desde «En preparación» desaparece.',
     '<b>Cliente:</b> cancela con el botón. Si ya se prepara, llama al negocio (su teléfono está en la ficha). <b>Negocio:</b> puede cancelar hasta que el domiciliario recoja.'),
    ('c n', 'El negocio no puede cumplir (se acabó un producto, cerró)', 'El negocio puede cancelar hasta «Listo para recogida». El cliente ve «Cancelado» y el motivo; el inventario vuelve.',
     '<b>Negocio:</b> pulsa Cancelar con el motivo y avisa al cliente si es necesario.'),
    ('c n d', 'Nadie toma un pedido «Listo»', 'El pedido sigue en «Listo para recogida» y visible en «Disponibles».',
     '<b>Operador:</b> avisa a los domiciliarios conectados. <b>Negocio:</b> si tarda demasiado, puede cancelarlo (aún no está en curso). <b>Cliente:</b> puede llamar al negocio.'),
    ('c n d', 'El domiciliario no puede entregar un pedido «En curso»', 'El domiciliario pulsa «No puedo entregar», elige el motivo e indica si ya recogió el pedido. El pedido vuelve al negocio: a «Listo para recogida» (si no lo había recogido) o a «En preparación» (si ya lo tenía). Todos ven el cambio de estado.',
     '<b>Domiciliario:</b> devuelve el pedido desde su panel. <b>Negocio:</b> recibe un aviso con el motivo; si quedó «En preparación», lo marca «Listo» cuando tenga el producto de vuelta. <b>Cliente:</b> espera el nuevo domiciliario o llama al negocio. Si la app falla, avisan a Soporte.'),
    ('c d', 'El cliente no está o no contesta', 'El domiciliario puede usar Mensajes y Llamar.',
     '<b>Domiciliario:</b> intenta por chat y por llamada. El operador define cuánto esperar y qué hacer con el pedido. <b>Cliente:</b> mantén el teléfono a mano mientras llega.'),
    ('c d', 'Un mensaje del chat es abusivo o hay un conflicto', 'El botón «Reportar esta conversación» la envía al equipo de administración y la conserva hasta que se resuelva.',
     '<b>Cliente o domiciliario:</b> pulsa «Reportar esta conversación» y cuenta qué pasó. <b>Administración:</b> revisa el reporte, lo atiende y lo marca como resuelto.'),
    ('c n d', 'La app no responde o falla una pantalla', 'La app muestra «Algo salió mal» con el botón «Recargar página».',
     '<b>Usuario:</b> recarga e inténtalo de nuevo. Si sigue, reporta en Soporte con una captura y la hora.'),
    ('d', 'Documentos del domiciliario vencidos', 'La declaración que firmó dice que no presta el servicio con documentos vencidos y que debe informar cualquier cambio. La app no bloquea automáticamente por vencimiento.',
     '<b>Domiciliario:</b> renueva a tiempo y avisa al operador. <b>Operador:</b> verifica los documentos y, si corresponde, pide una nueva declaración.'),
]
def excepciones(rol, lead_extra=''):
    rows = [[a, b, c] for r, a, b, c in EXC if rol in r.split()]
    return tabla(['Situación', 'Qué pasa en la app', 'Quién actúa y cómo'], rows, ['24%', '38%', '38%'])

# ------------------------------------------------------------------ portada, uso e índice
def portada(m):
    chips = ''.join(f'<span>{c}</span>' for c in m['chips'])
    return f'''<section class="portada"><div class="caja">
<div class="logo">A</div><h1>{m['titulo']}</h1>
<div class="sub">{m['sub']}</div>
<div class="chips">{chips}</div>
<div class="panel"><b>Para quién es:</b> {m['para']}<br><br><b>Qué encuentras:</b> {m['encuentras']}</div>
<div class="version">{VERSION}<br>AmiOriente · Plataforma: SYNFLOW IA S.A.S.</div>
</div></section>'''

def uso_indice(m, chapters, separar=False):
    items = ''.join(f'<div class="it"><b>@@{k}@@</b>{t}<i data-n="@@{k}@@"></i></div>' for k, t, _ in chapters)
    items += '<div class="it"><b>▸</b>Hoja de referencia rápida<i data-n="▸"></i></div>'
    uso = f'''<div class="kicker">Antes de empezar</div><h1>Cómo usar este manual</h1>
<p class="lead">{m['uso']}</p>{m.get('uso_extra', '')}
<div class="nota"><b class="t">Sobre las capturas</b>Las pantallas de este manual usan datos de demostración (un restaurante, un cliente y un domiciliario inventados). Los nombres, direcciones, teléfonos y valores no corresponden a personas ni negocios reales.</div>'''
    ind = f'<div class="kicker">Contenido</div><h1>Índice</h1><div class="indice">{items}</div>'
    if separar:
        return f'<section class="cap">{uso}</section><section class="cap">{ind}</section>'
    return f'<section class="cap">{uso}{ind}</section>'

def ensamblar(m, chapters, anexo):
    nums = {k: f'{i + 1:02d}' for i, (k, _, _) in enumerate(chapters)}
    nums['▸'] = '▸'
    pag_file = os.path.join(PAGES_DIR, f"pages_{m['slug']}.json")
    pags = json.load(open(pag_file)) if PAGES_DIR and os.path.exists(pag_file) else {}
    partes = [portada(m), uso_indice(m, chapters, m.get('separar', False))] + [h for _, _, h in chapters] + [anexo]
    body = ''.join(partes)
    # Referencias cruzadas [[clave]] -> «capítulo N» o texto alterno si el capítulo no está en este manual
    def ref(mt):
        k = mt.group(1)
        if k in nums: return f'capítulo {int(nums[k])}'
        return m['fallback'].get(k, 'el manual de Administración y Soporte')
    body = re.sub(r'\[\[(\w+)\]\]', ref, body)
    body = re.sub(r'@@(\w+|▸)@@', lambda mt: nums[mt.group(1)], body)
    body = re.sub(r'<i data-n="([^"]+)"></i>', lambda mt: f'<i>{pags.get(mt.group(1), "")}</i>', body)
    css = CSS0.replace('MANUAL DE OPERACIÓN Y DE USUARIO', m['cabecera']).replace('VERSIÓN DICIEMBRE 2026 · V4', 'DICIEMBRE 2026 · V2')
    css = css.replace('--verde:#166534; --verde-claro:#dcfce7;', f"--verde:{m['color']}; --verde-claro:{m['claro']};")
    css += f".nota{{background:{m['fondo']};}} .logo{{background:{m['color']};}} .portada .caja{{background:{m['portada_bg']};}}\n"
    html = f'<!doctype html><html lang="es"><head><meta charset="utf-8"><title>AmiOriente · {m["titulo"]} · {VERSION}</title><style>{css}</style></head><body>{body}</body></html>'
    path = os.path.join(OUT, f"{m['slug']}.html")
    open(path, 'w', encoding='utf-8').write(html)
    json.dump([[nums[k], t] for k, t, _ in chapters] + [['▸', 'Hoja de referencia rápida']], open(os.path.join(OUT, f"{m['slug']}.chapters.json"), 'w'), ensure_ascii=False)
    print('ok', m['slug'], len(html))

def tarjeta(titulo, inner): return f'<div class="tarjeta"><h3>{titulo}</h3>{inner}</div>'
def hoja(estados_extra_html, cards, contacto=True):
    ct = '<div class="tarjeta"><h3>Contactos de soporte</h3><p>Canal del operador: [__________]<br>Horario: [__________]<br>Soporte técnico: lo contacta el operador.</p></div>' if contacto else ''
    return ('<section class="cap"><div class="kicker">Anexo</div><h1>Hoja de referencia rápida</h1><p class="lead">Para imprimir o tener a mano.</p>'
            + estados_cadena() + '<div class="dos">' + ''.join(cards) + ct + '</div></section>')

CAMPOS_COMUNES = ['Restaurantes', 'Farmacias', 'Mercados', 'Tiendas de ropa', 'Agro y cultivos', 'Hoteles y turismo', 'Papelerías', 'Panaderías', 'Variedades', 'Veterinarias', 'Comercio general']
PASOS_TITULO = 'El recorrido de un pedido'
RECORRIDO_LEAD = 'Un pedido pasa por cinco momentos. En cada uno hay una sola persona a cargo; las demás esperan o miran.'

# ================================================================== MANUAL DEL CLIENTE
def manual_cliente():
    m = dict(slug='AmiOriente_Manual_Cliente', titulo='Manual del Cliente', cabecera='MANUAL DEL CLIENTE',
             color='#166534', claro='#dcfce7', fondo='#f0fdf4', portada_bg='linear-gradient(#e9f6ec,#d9eedd)',
             sub='Cómo pedir en AmiOriente y seguir tu pedido hasta tu puerta.<br><b>Compra a los negocios del Oriente Antioqueño desde tu celular.</b>',
             chips=['Restaurantes', 'Farmacias', 'Mercados', 'Tiendas de ropa', 'Papelerías', 'Panaderías', 'Turismo'],
             para='cualquier persona que compre en AmiOriente: quiere encontrar negocios cerca, pedir y recibir en su casa.',
             encuentras='cómo crear tu cuenta, hacer un pedido, saber qué pasa en cada momento, hablar con tu domiciliario y qué hacer si algo sale mal.',
             uso='Este manual es solo para ti, el cliente. Sigue el orden en que realmente ocurre una compra: primero te preparas, luego pides, después sigues tu pedido y, si algo falla, ves qué hacer.',
             uso_extra=tabla(['Si quieres…', 'Ve a…'], [
                 ['Crear tu cuenta y mirar qué hay', 'Capítulo 3'], ['Hacer un pedido', 'Capítulo 4'], ['Saber dónde va tu pedido y escribirle al domiciliario', 'Capítulo 5'],
                 ['Cancelar o resolver un problema', 'Capítulo 7'], ['Guardar direcciones y ver tu historial', 'Capítulo 6']], ['55%', '45%']),
             fallback={'dinero': 'el operador de tu zona', 'soporte': 'el operador de tu zona'})
    ch = []
    ch.append(('que', 'Qué es AmiOriente y qué puedes hacer', nuevo('que', 'Para empezar', 'Qué es AmiOriente y qué puedes hacer',
        'AmiOriente es la plataforma donde los negocios del Oriente Antioqueño venden y llegan a tu casa con domiciliarios independientes. Todo se hace desde el celular o el computador.',
        '<div class="dos">' + tarjeta('Lo que puedes hacer', checks([
            'Buscar restaurantes, tiendas, farmacias y más, sin necesidad de cuenta.',
            'Comprar a uno o varios negocios en el mismo carrito.',
            'Seguir tu pedido en vivo y ver quién te lo lleva.',
            'Escribirle al domiciliario mientras va en camino.',
            'Guardar tus direcciones, favoritos y reseñas.'])) + tarjeta('Lo que debes saber', checks([
            'Pagas <b>en efectivo al recibir</b>. Hoy no se cobra en línea.',
            'Puedes mirar todo sin cuenta; la necesitas para finalizar la compra.',
            'Un carrito con varios negocios genera un pedido por negocio.',
            'Los precios y el total los calcula la plataforma: nadie los puede alterar.'])) + '</div>'
        + '<h2>Quién participa en tu pedido</h2>' + tabla(['Quién', 'Qué hace'], [
            [R_CLI, 'Tú: explora, hace el pedido, lo paga al recibir y lo sigue hasta su puerta.'],
            [R_NEG, 'Recibe tu pedido, lo confirma, lo prepara y lo deja listo para recoger.'],
            [R_DOM, 'Trabajador independiente que acepta el pedido, lo recoge y te lo entrega.'],
            [R_PLAT, 'El sistema: calcula el total, ordena los estados y te avisa en vivo.']], ['16%', '84%'])
        + '<h2>Por dónde entras</h2>' + tabla(['Qué', 'Dirección'], [
            ['Registro de cliente', '/#/cliente/registro'], ['Iniciar sesión', '/#/cliente/login'], ['Tu panel', '/#/cliente/dashboard'],
            ['Inicio, Productos, Servicios, Turismo', '/#/ · /#/productos · /#/servicios · /#/turismo'], ['Ayuda y contacto', '/#/centro-de-ayuda · /#/contacto'],
            ['Mis datos personales (consulta, corrección, eliminación)', '/#/datos-personales']], ['44%', '56%'])
        + box('Recorrido de bienvenida', 'La primera vez que entras, la app te ofrece un recorrido corto. Se muestra una sola vez; después puedes repetirlo con el botón «Ver recorrido».'))))
    ch.append(('recorrido', PASOS_TITULO, kick(B('c04'), 'recorrido', 'Tu pedido de principio a fin', PASOS_TITULO + ': de la compra a tu puerta')))
    ch.append(('cuenta', 'Crea tu cuenta y explora', kick(B('c12'), 'cuenta', 'Antes de tu primer pedido', 'Crea tu cuenta y explora').replace('max-width:140mm', 'max-width:105mm')))
    ch.append(('compra', 'Cómo hacer tu pedido', kick(B('c06'), 'compra', 'Paso 1', 'Cómo hacer tu pedido', 'Armas tu carrito, confirmas y listo. Todo el recorrido toma menos de dos minutos.').replace('</section>', '') + cuerpo(B('c06b')) + '</section>'))
    dom_acepta = tabla(['Estado en tu pantalla', 'Qué significa', 'Qué puedes hacer'], [
        ['Pendiente de pago en efectivo', 'El negocio aún no responde.', 'Esperar o cancelar con «Cancelar pedido».'],
        ['Confirmado', 'El negocio aceptó tu pedido.', 'Todavía puedes cancelar.'],
        ['En preparación', 'Lo están alistando.', 'Ya no puedes cancelar desde la app: si es urgente, llama al negocio.'],
        ['Listo para recogida', 'Espera a un domiciliario.', 'Esperar. Ya hay un domiciliario cerca.'],
        ['En curso', '<b>Tu pedido va en camino.</b> Ves la foto, el nombre, la placa y el mapa del domiciliario.', 'Escribirle por «Mensajes» y seguirlo en el mapa.'],
        ['Entregado', 'Lo recibiste. El pedido pasa a Historial.', 'Calificar el negocio en «Reseñas».']], ['25%', '40%', '35%'])
    ch.append(('camino', 'Tu pedido en camino', nuevo('camino', 'Paso 2', 'Tu pedido en camino',
        'Después de confirmar, el negocio prepara tu pedido y un domiciliario lo lleva. Tú solo miras la pantalla (se actualiza sola) y recibes.',
        '<h3>Qué ves en cada momento</h3>' + dom_acepta
        + '<h3>Cuando el domiciliario lo acepta</h3>' + checks([
            '<b>Tu domiciliario:</b> foto, nombre completo, documento parcialmente oculto, placa y tipo de vehículo.',
            '<b>Rastreo en tiempo real</b> en el mapa.',
            '<b>Mensajes</b> con tu domiciliario, sin compartir tu teléfono. Un número rojo indica mensajes sin leer.'])
        + tel(('c-encurso', 'Ves quién te lleva el pedido y dónde va.'), ('c-chat', 'Conversación con el domiciliario, con respuestas rápidas y la opción de reportar.'))
        + CHAT_TABLA + sin_aviso(UBICACION)
        + '<h3>El pago al recibir</h3><p>Pagas <b>en efectivo al recibir</b> el pedido. Ten el valor a la mano; el total aparece en la confirmación y en «Mis pedidos». Hoy no se cobra nada en línea.</p>'
        + '<div class="nota"><b class="t">No compartas datos sensibles</b>Ni contraseñas, ni códigos de verificación, ni datos bancarios por el chat. AmiOriente nunca los pide.</div>')))
    ch.append(('menu', 'Tu cuenta: el menú del cliente', kick(B('c12b'), 'menu', 'Tu cuenta', 'Tu cuenta: el menú del cliente').replace('<section class="cap" style="break-before:auto">', '<section class="cap"><div class="kicker">@@menu@@ · Tu cuenta</div><h1>Tu cuenta: el menú del cliente</h1>').replace('<h3>Mi cuenta: el menú del cliente</h3>', '')))
    ch.append(('problemas', 'Si algo sale mal', nuevo('problemas', 'Excepciones', 'Si algo sale mal',
        'No todos los pedidos salen perfectos. Esto es lo que pasa y qué puedes hacer. Si tu pedido ya va «En curso» y el domiciliario no puede entregarlo, lo devuelve al negocio; cualquier otro problema lo resuelve Soporte.',
        excepciones('c') + box('Cómo contactar a Soporte', 'Escribe al canal de soporte del operador de tu zona (aparece en la hoja de referencia al final) y cuenta <b>qué pasó, cuándo y el número de tu pedido</b>; si puedes, adjunta una captura de pantalla.'))))
    ch.append(('faq', 'Preguntas frecuentes y tus datos', nuevo('faq', 'Ayuda', 'Preguntas frecuentes y tus datos', '',
        '<div class="dos"><div><h3>Preguntas frecuentes</h3>'
        '<p><b>¿Puedo comprar sin cuenta?</b> Puedes mirar todo, pero necesitas cuenta para finalizar.</p>'
        '<p><b>¿Cómo pago?</b> En efectivo al recibir el pedido.</p>'
        '<p><b>¿Puedo cancelar?</b> Sí, mientras el pedido esté «Pendiente» o «Confirmado». Después, llama al negocio.</p>'
        '<p><b>¿Cómo sé quién me trae el pedido?</b> En «Mis pedidos» ves su foto, nombre, placa y vehículo, y el mapa.</p>'
        '<p><b>¿Por qué se crearon dos pedidos?</b> Porque tu carrito tenía productos de dos negocios: cada uno se prepara y se entrega por separado.</p>'
        '<p><b>No me llega el correo de confirmación.</b> Revisa spam o correo no deseado; si no aparece, usa «¿Olvidaste tu contraseña?» o pide ayuda a Soporte.</p>'
        '<p><b>Se me olvidó la contraseña.</b> En la entrada usa «¿Olvidaste tu contraseña?» y llega un enlace a tu correo.</p></div>'
        '<div><h3>Tus datos personales</h3>' + checks([
            'Aceptas Términos y Política de Privacidad al registrarte; queda registrada la versión y la fecha.',
            'Tu teléfono solo lo ve el domiciliario asignado, mientras tu pedido va en curso.',
            'Los mensajes del chat se pueden leer hasta 30 días después de cerrar el pedido y luego se eliminan.',
            'Puedes pedir consultar, corregir o eliminar tus datos en <b>/#/datos-personales</b>.'])
        + '<h3>Glosario</h3>' + tabla(['Término', 'Significado'], [
            ['Pedido', 'Tu compra a un negocio. Un carrito con varios negocios genera varios pedidos.'],
            ['Entrega', 'El trabajo del domiciliario para llevarte el pedido.'],
            ['Panel', 'Tu pantalla principal con tus pedidos y datos.'],
            ['PWA (app instalable)', 'Una web que se instala en el celular y funciona como una app.'],
            ['Operador', 'Quien administra AmiOriente en la región y te atiende.']], ['30%', '70%']) + '</div></div>')))
    anexo = hoja(None, [
        tarjeta('Cuándo puedes cancelar', checks(['<b>Sí:</b> Pendiente de pago en efectivo y Confirmado.', '<b>No desde la app:</b> En preparación en adelante; llama al negocio.', '<b>Nunca:</b> En curso (avisa a Soporte).'])),
        tarjeta('Lo que pagas', checks(['Productos + servicio $2.000 + domicilio ($4.000 o la tarifa del negocio) + impuestos − descuento.', 'Pago en efectivo al recibir.', 'Un pedido por negocio.'])),
        tarjeta('Chat y ubicación', checks(['Chat solo cuando va «En curso»; 500 caracteres.', 'Se guarda 30 días y se borra.', 'Tu domiciliario comparte su ubicación solo durante la entrega.'])),
        tarjeta('Tu cuenta', checks(['Direcciones y teléfono en «Mi perfil».', 'Califica en «Reseñas».', 'Tus datos: /#/datos-personales.'])),
    ])
    ensamblar(m, ch, anexo)

# ================================================================== MANUAL DEL NEGOCIO
def manual_negocio():
    m = dict(slug='AmiOriente_Manual_Negocio', titulo='Manual del Negocio', cabecera='MANUAL DEL NEGOCIO',
             color='#b45309', claro='#fef3c7', fondo='#fff7ed', portada_bg='linear-gradient(#fbeedd,#f3dcc0)',
             sub='Cómo vender con AmiOriente: de tu catálogo al pedido entregado y liquidado.<br><b>Todo lo que necesita el dueño, el administrador y el equipo de un negocio.</b>',
             chips=CAMPOS_COMUNES,
             para='el dueño y el equipo de un negocio (restaurante, farmacia, tienda, hotel, agro y más) que vende en AmiOriente.',
             encuentras='cómo registrar tu negocio, recibir y aprobar pedidos, qué pasa después con el domiciliario, cómo liquidar y cómo manejar tu panel, tu equipo y tu plan.',
             uso='Este manual es para quien trabaja en un negocio. Sigue el orden de la operación real: registrar y preparar el negocio, recibir y aprobar pedidos, ver qué pasa después, cerrar y liquidar, y conocer tu panel.',
             uso_extra=tabla(['Si necesitas…', 'Ve a…'], [
                 ['Registrar tu negocio y dejarlo listo', 'Capítulos 3 y 4'], ['Aprobar y preparar un pedido', 'Capítulo 5'], ['Saber qué ve el cliente y el domiciliario', 'Capítulo 6'],
                 ['Pagar a un domiciliario y cerrar', 'Capítulo 7'], ['Productos, caja, equipo y plan', 'Capítulo 8'], ['Entender comisiones y dinero', 'Capítulo 9']], ['55%', '45%']),
             fallback={'soporte': 'el canal de soporte del operador', 'dinero': 'el capítulo de dinero de este manual'})
    ch = []
    ch.append(('que', 'Qué es AmiOriente para tu negocio', nuevo('que', 'Para empezar', 'Qué es AmiOriente para tu negocio',
        'AmiOriente te da una vitrina digital, pedidos con aviso inmediato, inventario, caja, ventas y equipo, y los domiciliarios que llevan tus pedidos. Tú preparas; la plataforma ordena el resto.',
        '<div class="dos">' + tarjeta('Lo que ganas', checks(['Catálogo con fotos y precios que los clientes buscan desde el celular.', 'Aviso inmediato (pantalla, sonido y notificación) de cada pedido.', 'Inventario que se descuenta solo y vuelve si cancelas.', 'Caja (punto de venta), ventas, clientes y descuentos.', 'Equipo de trabajo con roles, y herramientas propias de tu tipo de negocio.']))
        + tarjeta('Cómo funciona en una línea', '<p>El cliente pide → <b>tú confirmas, preparas y marcas «Listo»</b> → un domiciliario lo recoge y lo entrega → el cliente paga en efectivo → tú liquidas al domiciliario su parte del domicilio.</p>' + checks(['Un pedido por negocio.', 'Solo tú ves los pedidos de tu negocio.', 'No necesitas instalar nada: funciona desde el navegador y se puede instalar como app.'])) + '</div>'
        + '<h2>Quién participa</h2>' + tabla(['Quién', 'Qué hace'], [
            [R_CLI, 'Explora, hace el pedido, lo paga al recibir y lo sigue.'], [R_NEG, 'Tú: recibe, confirma, prepara, deja listo y liquida al domiciliario.'],
            [R_DOM, 'Trabajador independiente: acepta el pedido, lo recoge y lo entrega.'], [R_ADM, 'Equipo del operador: soporte, suspensiones y reportes.'],
            [R_PLAT, 'El sistema: calcula, ordena estados y avisa en vivo.']], ['16%', '84%'])
        + '<h2>Por dónde entras</h2>' + tabla(['Qué', 'Dirección'], [['Registro de negocio (botón «Para Negocios»)', '/#/tienda/registro'], ['Iniciar sesión', '/#/tienda/login'], ['Tu panel', '/#/tienda/dashboard'], ['Planes y precios', '/#/precios']], ['50%', '50%'])
        + box('Recorrido de bienvenida', 'La primera vez que abres tu panel, la app te ofrece un recorrido corto. Se muestra una sola vez; después puedes repetirlo con el botón «Ver recorrido».'))))
    ch.append(('recorrido', PASOS_TITULO, kick(B('c04'), 'recorrido', 'El recorrido de un pedido', PASOS_TITULO + ' y sus estados')))
    ch.append(('registro', 'Registra tu negocio', kick(B('c13'), 'registro', 'Antes de tu primer pedido', 'Registra tu negocio', 'Al registrarte eliges el tipo de negocio y el panel se adapta: nombres, menús y herramientas propias.')))
    pb = tarjeta('Lista de verificación del negocio', checks([
        'Configuración completa: nombre, logo, dirección, horario de atención, teléfono y WhatsApp.', 'Productos cargados con nombre, precio, existencias, foto y descripción corta.',
        'Envíos e Impuestos configurados, si aplica (solo el dueño los ve).', '«Sonido activado» y, en el computador, «Activar avisos del navegador».', 'Equipo invitado, si trabaja con más personas.']))
    ch.append(('listo', 'Deja tu negocio listo y haz un pedido de prueba', nuevo('listo', 'Paso 0', 'Deja tu negocio listo y haz un pedido de prueba',
        'Un pedido solo fluye si todo está listo. Esta lista sirve también para un pedido de prueba antes de abrir al público.',
        pb + '<h2>Pedido de prueba (15 minutos)</h2>' + pasos(['Con una cuenta de <b>cliente</b> de prueba, compra dos productos de tu negocio.', 'En tu panel, comprueba que suena el aviso; pulsa <b>Confirmar</b>, <b>Preparar</b> y <b>Listo</b>.', 'Si cuentas con un <b>domiciliario</b> de prueba, que se conecte, acepte el pedido y pulse Completar.', 'Revisa en <b>Finanzas</b> la liquidación generada.'])
        + box('Mantén tu perfil público al día', 'Un negocio con horario, fotos y productos disponibles vende más: el cliente ve exactamente lo que cargas en tu configuración y en el catálogo.'))))
    ch.append(('pedidos', 'Recibe y aprueba los pedidos', kick(B('c07'), 'pedidos', 'Paso 1', 'Recibe y aprueba los pedidos').replace('</section>', '') + '</section>' + B('c07b')))
    ch.append(('despues', 'Qué pasa después de marcar «Listo»', nuevo('despues', 'Paso 2', 'Qué pasa después de marcar «Listo»',
        'Cuando el pedido queda listo, un domiciliario lo acepta, lo recoge y lo entrega. Esto es lo que debes saber para coordinarte y para entender el total que paga el cliente.',
        cuerpo(B('c08b')) + cuerpo(B('c06b')).split('<h3>Qué pasa al confirmar</h3>')[0])))
    ch.append(('cierre', 'Cierre y liquidación', kick(B('c10'), 'cierre', 'Paso 3', 'Cierre y liquidación')))
    # Reemplazo directo (más simple y explícito):
    c13b = B('c13b').replace('(capítulo 7)', '([[pedidos]])').replace('(capítulo 10)', '([[cierre]])')
    c13b = c13b.replace('<section class="cap" style="break-before:auto">', '<section class="cap"><div class="kicker">@@panel@@ · Tu panel</div><h1>Tu panel: menús, equipo y plan</h1>', 1)
    ch.append(('panel', 'Tu panel: menús, equipo y plan', c13b + B('c13c')))
    ch.append(('dinero', 'El dinero de tu negocio', nuevo('dinero', 'Cuentas claras', 'El dinero de tu negocio',
        'La plataforma registra los valores; el efectivo y las transferencias ocurren entre las personas. Aquí ves qué te corresponde y qué debes pagar.',
        tabla(['Concepto', 'Quién paga', 'Quién recibe', 'Cómo se calcula', 'Cómo se mueve'], [
            ['Productos', 'Cliente', 'Tú (negocio)', 'Tus precios × cantidad', 'Efectivo al recibir'],
            ['Servicio', 'Cliente', 'Plataforma', '$2.000 por pedido', 'Incluido en el total del pedido'],
            ['Domicilio', 'Cliente', '70 % domiciliario, 30 % plataforma', 'Tu tarifa de Envíos o $4.000 base', 'Tú pagas el 70 % al domiciliario y lo marcas en Finanzas'],
            ['Impuestos', 'Cliente', 'Según tu negocio', '% sobre el subtotal, que tú configuras', 'Los declaras tú'],
            ['Comisión por venta', 'Tú', 'Plataforma', 'Plan Básico 10 %; Profesional sin comisión', 'Se muestra en Finanzas'],
            ['Suscripción del plan', 'Tú', 'Plataforma', '$59.900 al mes (Profesional)', 'Hoy lo activa el administrador']], ['16%', '11%', '20%', '28%', '25%'])
        + box('Lo que la plataforma NO hace hoy', 'No cobra en línea, no mueve el dinero del cliente y no paga a los domiciliarios. Solo calcula los totales y registra las liquidaciones.', 'aviso')
        + '<h3>Pregúntale a tu operador</h3>' + checks(['Quién cobra el efectivo al cliente (el domiciliario o tú) y cuándo se entrega el dinero.', 'Cada cuánto se liquida a los domiciliarios (por entrega, diario o semanal).', 'Qué pasa si el cliente no paga o si un pedido se pierde o se daña.', 'Qué zonas y horarios cubre el servicio.'])
        + '<p style="font-size:8.5pt;color:#6b7280">La tarifa de servicio, el domicilio base, el reparto 70/30 y los planes solo cambian a solicitud del operador con SYNFLOW IA.</p>')))
    ch.append(('problemas', 'Si algo sale mal', nuevo('problemas', 'Excepciones', 'Si algo sale mal',
        'Qué pasa y quién actúa en las situaciones más comunes. Cuando el pedido ya está «En curso», el domiciliario puede devolverlo al negocio; los demás problemas los resuelve Soporte.',
        excepciones('n') + box('Cómo contactar a Soporte', 'Desde tu panel abre <b>Soporte</b>, describe el problema (qué pasó, cuándo, número del pedido) y llega al equipo de administración. También puedes usar el canal que te dio el operador.'))))
    ch.append(('faq', 'Preguntas frecuentes y glosario', nuevo('faq', 'Ayuda', 'Preguntas frecuentes y glosario', '',
        '<div class="dos"><div><h3>Preguntas frecuentes</h3>'
        '<p><b>¿Cómo me entero de un pedido?</b> Por el aviso en pantalla, el sonido y la notificación del navegador.</p>'
        '<p><b>¿Puedo cancelar un pedido?</b> Hasta que el domiciliario lo recoja. Usa «Cancelar», no la papelera.</p>'
        '<p><b>¿Quién paga al domiciliario?</b> Tú, el 70 % del domicilio, y lo marcas en Finanzas.</p>'
        '<p><b>¿Cuánto cuesta usar AmiOriente?</b> Plan Básico gratis con 10 % de comisión por venta, o Profesional con cuota mensual y sin comisión.</p>'
        '<p><b>¿Un domiciliario puede aceptar mi pedido antes de que esté listo?</b> No: solo ven y aceptan los pedidos que marcaste «Listo para recogida». Marca «Listo» en cuanto lo termines.</p>'
        '<p><b>Un producto se agotó, ¿qué hago?</b> Actualiza las existencias; un producto agotado se bloquea al comprar.</p>'
        '<p><b>¿Quién ve mi panel de pagos y plan?</b> Solo el dueño; los colaboradores no.</p></div>'
        '<div><h3>Datos personales</h3>' + checks(['El operador es responsable de los datos de sus usuarios; SYNFLOW IA los protege como encargado.', 'Usa el teléfono y la dirección del cliente solo para entregar el pedido.', 'No compartas datos de tus clientes con terceros.'])
        + '<h3>Glosario</h3>' + tabla(['Término', 'Significado'], [
            ['Pedido', 'Compra de un cliente a tu negocio. Un carrito con varios negocios genera varios pedidos.'], ['Entrega', 'El trabajo del domiciliario para llevar un pedido; se crea al aceptar.'],
            ['Liquidación', 'Lo que debes pagar al domiciliario por una entrega (70 % del domicilio).'], ['Módulo', 'Cada sección de tu panel (Productos, Finanzas, Equipo…).'],
            ['Operador', 'Quien administra AmiOriente en la región.'], ['PWA', 'Web que se instala en el celular o computador como una app.']], ['30%', '70%']) + '</div></div>')))
    anexo = hoja(None, [
        tarjeta('Tu flujo', checks(['<b>Confirmar → Preparar → Listo.</b>', 'Puedes cancelar hasta «Listo para recogida»; usa «Cancelar», no la papelera.', 'En curso: ya no se cancela; si el domiciliario no puede entregar, lo devuelve y te llega un aviso.', 'Marca «Listo» solo cuando esté listo.'])),
        tarjeta('Avisos', checks(['Sonido activado.', 'Avisos del navegador activados.', 'Contador junto a «Pedidos»/«Comandas».'])),
        tarjeta('Dinero', checks(['Productos: efectivo al recibir.', 'Domicilio: 70 % domiciliario · 30 % plataforma.', 'Pagas y marcas «Marcar pagado» en Finanzas.', 'Comisión: 10 % Básico · 0 % Profesional.'])),
        tarjeta('Equipo', checks(['Dueño: todo.', 'Administrador: opera negocio y equipo.', 'Colaborador: pedidos, productos y caja.'])),
    ])
    ensamblar(m, ch, anexo)

# ================================================================== MANUAL DEL DOMICILIARIO
def manual_dom():
    m = dict(slug='AmiOriente_Manual_Domiciliario', titulo='Manual del Domiciliario', cabecera='MANUAL DEL DOMICILIARIO',
             color='#6d28d9', claro='#ede9fe', fondo='#f5f3ff', portada_bg='linear-gradient(#efe9fb,#ded3f4)',
             sub='Cómo trabajar con AmiOriente: aceptar pedidos, entregarlos y ver tus ganancias.<br><b>Trabajo independiente en el Oriente Antioqueño.</b>',
             chips=['Conéctate cuando quieras', 'Tú eliges los pedidos', 'Ganas el 70 % del domicilio', 'Ves tu historial'],
             para='los domiciliarios independientes que reparten pedidos de los negocios de AmiOriente.',
             encuentras='cómo registrarte, qué necesitas para aceptar pedidos, cómo aceptar, recoger y entregar, cómo se calculan y pagan tus ganancias y qué hacer si algo falla.',
             uso='Este manual es para ti, domiciliario. Sigue el orden de tu trabajo: registrarte, conectarte y aceptar, recoger y entregar, y cobrar tus ganancias. Al final encuentras qué hacer si algo se sale del camino.',
             uso_extra=tabla(['Si necesitas…', 'Ve a…'], [
                 ['Registrarte y entender tu panel', 'Capítulo 3'], ['Aceptar un pedido', 'Capítulo 4'], ['Recoger, entregar y chatear', 'Capítulo 5'],
                 ['Saber cuándo y cómo te pagan', 'Capítulo 6'], ['Resolver un problema', 'Capítulo 7']], ['55%', '45%']),
             fallback={'soporte': 'el canal de soporte del operador', 'dinero': 'el operador'})
    ch = []
    ch.append(('que', 'Qué es AmiOriente y tu trabajo en él', nuevo('que', 'Para empezar', 'Qué es AmiOriente y tu trabajo en él',
        'AmiOriente conecta a los negocios del Oriente Antioqueño con sus clientes. Tú eres el domiciliario independiente que lleva el pedido del negocio a la puerta del cliente.',
        '<div class="dos">' + tarjeta('Cómo trabajas', checks(['<b>Tú decides</b> si te conectas, cuándo y qué pedidos aceptas.', 'Trabajas de forma <b>independiente</b>, con tus propios medios.', 'Ves los pedidos listos, aceptas uno y quien acepta primero se lo queda.', 'El cliente te sigue en el mapa y puede escribirte durante la entrega.']))
        + tarjeta('Cuánto ganas', '<p>Por cada entrega completada ganas el <b>70 %</b> del valor del domicilio. Con un domicilio de $4.000, son <b>$2.800</b>. El negocio te paga en efectivo o por transferencia y marca el pago en la app.</p>') + '</div>'
        + '<h2>Quién participa</h2>' + tabla(['Quién', 'Qué hace'], [
            [R_CLI, 'Hace el pedido y lo paga al recibir.'], [R_NEG, 'Confirma, prepara y marca «Listo para recogida».'], [R_DOM, 'Tú: aceptas, recoges, entregas y completas.'],
            [R_ADM, 'Equipo del operador: soporte, reportes y verificación de documentos.'], [R_PLAT, 'El sistema: crea la entrega, activa chat y ubicación, genera tu liquidación.']], ['16%', '84%'])
        + '<h2>Por dónde entras</h2>' + tabla(['Qué', 'Dirección'], [['Registro', '/#/domiciliario/registro'], ['Iniciar sesión', '/#/domiciliario/login'], ['Tu panel', '/#/domiciliario/dashboard']], ['40%', '60%'])
        + box('Recorrido de bienvenida', 'La primera vez que abres tu panel, la app te ofrece un recorrido corto. Se muestra una sola vez; después puedes repetirlo con «Ver recorrido».'))))
    ch.append(('recorrido', PASOS_TITULO, kick(B('c04'), 'recorrido', 'El recorrido de un pedido', PASOS_TITULO + ' y sus estados')))
    c14 = kick(B('c14'), 'registro', 'Antes de tu primera entrega', 'Registro, panel y ganancias', 'Lo que necesitas para empezar y cómo es tu pantalla de trabajo.')
    c14 = c14.replace('</section>', '<h3>Lista antes de cada jornada</h3>' + checks(['Estás «Conectado».', 'Tu celular tiene datos y batería.', 'La app está abierta (y la pantalla encendida durante la entrega).', 'Tu declaración y tu fotografía están completas.']) + '</section>')
    ch.append(('registro', 'Registro, panel y ganancias', c14))
    ch.append(('aceptar', 'Cómo aceptar un pedido', kick(B('c08'), 'aceptar', 'Paso 1', 'Cómo aceptar un pedido') + B('c08b')))
    ch.append(('entrega', 'Recogida, entrega y cobro', nuevo('entrega', 'Paso 2', 'Recogida, entrega y cobro',
        'Con el pedido «En curso» vas por él, lo llevas y lo entregas. El cliente te sigue en el mapa y puede escribirte.',
        '<h3>En la pestaña «En curso»</h3>' + checks([
            '<b>Recoger en / Entregar a:</b> las dos direcciones del recorrido.', '<b>Mapa</b> con el punto de entrega.', '<b>Navegar:</b> abre Google Maps con la ruta de recogida a entrega.',
            '<b>Mensajes:</b> chat con el cliente, con respuestas rápidas de un toque («Ya llegué», «Estoy afuera»).',
            '<b>Llamar:</b> llama al cliente. El teléfono lo entrega el servidor solo a ti y solo mientras el pedido va en curso.', '<b>Completar:</b> se pulsa al entregar. Cierra el pedido.'])
        + tel(('d-encurso', 'Tu entrega en curso: Navegar, Mensajes, Llamar y Completar.'), ('c-chat', 'Conversación con el cliente, con respuestas rápidas.'))
        + CHAT_TABLA + UBICACION
        + '<h3>El cobro al recibir</h3><p>El cliente paga <b>en efectivo al recibir</b>. Hoy la plataforma no mueve dinero: solo registra el pedido, el valor y tu liquidación. Pregunta a tu operador quién cobra el efectivo (tú o el negocio) y cómo se entrega ese dinero.</p>'
        + box('Si no puedes entregar', 'Pulsa <b>«No puedo entregar»</b> en el pedido, elige el motivo y marca si <b>ya recogiste</b> el pedido. Si no lo habías recogido, vuelve a «Listo para recogida» y otro domiciliario puede tomarlo. Si ya lo tenías, llévalo de vuelta al negocio: queda en «En preparación» y el negocio lo marca «Listo» cuando lo reciba. El negocio ve tu motivo y se borra el chat de esa entrega.', 'aviso')
        + '<div class="nota"><b class="t">No compartas datos sensibles</b>Ni contraseñas, ni códigos de verificación, ni datos bancarios por el chat. AmiOriente nunca los pide.</div>')))
    cierre = nuevo('cierre', 'Paso 3', 'Cierre y tus ganancias',
        'Al pulsar «Completar» el pedido queda entregado y el sistema deja listo todo lo que viene después.',
        tabla(['Quién', 'Qué pasa'], [
            [R_DOM, 'La entrega aparece en <b>Historial</b> y tu ganancia se suma en <b>Ganancias</b> como «Pendiente de pago».'],
            [R_CLI, 'El pedido pasa a <b>Historial</b> como «Entregado». El chat queda de solo lectura. Puede calificar.'],
            [R_NEG, 'El pedido queda «Entregado». En su <b>Finanzas</b> aparece la liquidación por pagarte.'],
            [R_PLAT, 'Cierra la entrega, genera la liquidación, deja de compartir tu ubicación y programa el borrado del chat a los 30 días.']], ['14%', '86%'])
        + '<h3>Cómo se reparte el domicilio</h3><p>Por cada pedido entregado, el <b>70 %</b> del valor del domicilio es tuyo y el <b>30 %</b> queda para la plataforma. Ejemplo con un domicilio de $4.000: $2.800 para ti y $1.200 para la plataforma.</p>'
        + tel(('d-ganancias', 'Ganancias: total, pendiente de pago, entregas y promedio.'))
        + '<h3>Cómo te pagan</h3>' + pasos(['El negocio ve tu liquidación en <b>Finanzas → Liquidaciones a Domiciliarios</b>.', 'Te paga <b>en efectivo o por transferencia, por fuera de la plataforma</b>.', 'Marca <b>Marcar pagado</b> y tú lo ves como «Ya pagado» en Ganancias.'])
        + box('Si no te han pagado', 'Cobra primero al negocio con tu lista de «Pendiente de pago». Si no se resuelve, avisa al operador por el canal de Soporte.', 'aviso'))
    ch.append(('cierre', 'Cierre y tus ganancias', cierre))
    ch.append(('problemas', 'Si algo sale mal', nuevo('problemas', 'Excepciones', 'Si algo sale mal',
        'Qué pasa y quién actúa. Si no puedes entregar un pedido «En curso», devuélvelo al negocio con el botón «No puedo entregar».',
        excepciones('d') + box('Cómo contactar a Soporte', 'Escribe al canal de soporte del operador (aparece en la hoja de referencia al final) con <b>qué pasó, cuándo, el número del pedido</b> y, si puedes, una captura.'))))
    ch.append(('faq', 'Preguntas frecuentes y glosario', nuevo('faq', 'Ayuda', 'Preguntas frecuentes y glosario', '',
        '<div class="dos"><div><h3>Preguntas frecuentes</h3>'
        '<p><b>¿Por qué no puedo aceptar?</b> Revisa que estés «Conectado» y que tengas la declaración y la fotografía.</p>'
        '<p><b>¿Qué pasa si otro acepta primero?</b> La app avisa y el pedido sale de tu lista.</p>'
        '<p><b>¿Cuándo comparto mi ubicación?</b> Solo mientras llevas una entrega en curso.</p>'
        '<p><b>¿Cuánto gano?</b> El 70 % del valor del domicilio por entrega completada; lo ves en «Ganancias».</p>'
        '<p><b>¿Puedo dejar un pedido que ya acepté?</b> Sí: en «En curso» pulsa «No puedo entregar», elige el motivo e indica si ya lo recogiste. El pedido vuelve al negocio.</p>'
        '<p><b>¿Por qué no veo un pedido nuevo?</b> En «Disponibles» solo aparecen los pedidos que el negocio ya dejó «Listo para recogida».</p>'
        '<p><b>¿Soy empleado de AmiOriente?</b> No: eres trabajador independiente, como firmaste en tu declaración.</p></div>'
        '<div><h3>Tus datos personales</h3>' + checks(['Tu fotografía se trata con tu autorización y el cliente la ve junto a tu nombre y placa.', 'Tu ubicación se guarda solo durante la entrega y se borra al completarla.', 'Tu declaración queda guardada con el texto exacto que firmaste.', 'Puedes pedir consultar o corregir tus datos en /#/datos-personales.'])
        + '<h3>Glosario</h3>' + tabla(['Término', 'Significado'], [
            ['Conectado', 'Estado que te habilita para aceptar pedidos. No comparte tu ubicación.'], ['Entrega', 'Tu trabajo para llevar un pedido; se crea al aceptar.'],
            ['Liquidación', 'Lo que te deben por una entrega (70 % del domicilio).'], ['Operador', 'Quien administra AmiOriente en la región.'], ['Panel', 'Tu pantalla principal de entregas.']], ['30%', '70%']) + '</div></div>')))
    anexo = hoja(None, [
        tarjeta('Antes de aceptar', checks(['Conectado.', 'Declaración firmada.', 'Fotografía tomada.', 'Documentos al día.'])),
        tarjeta('Tu entrega', checks(['Aceptar → pasa a «En curso».', 'Navegar, Mensajes, Llamar.', '<b>Completar</b> al entregar.', 'Mantén la app abierta y la pantalla encendida.', 'Si no puedes entregar: «No puedo entregar» y el motivo.'])),
        tarjeta('Tu dinero', checks(['70 % del domicilio para ti · 30 % plataforma.', 'El negocio te paga y marca «Marcar pagado».', 'Lo ves en «Ganancias».'])),
        tarjeta('Chat y ubicación', checks(['Chat solo «En curso»; 500 caracteres; 5 mensajes cada 10 s.', 'Se guarda 30 días y se borra.', 'Ubicación solo durante la entrega, cada 30 s.'])),
    ])
    ensamblar(m, ch, anexo)

# ================================================================== MANUAL DE ADMINISTRACIÓN Y SOPORTE
def manual_admin():
    m = dict(slug='AmiOriente_Manual_Administracion_y_Soporte', titulo='Manual de Administración y Soporte', cabecera='MANUAL DE ADMINISTRACIÓN Y SOPORTE',
             color='#1e3a8a', claro='#dbeafe', fondo='#eff6ff', portada_bg='linear-gradient(#e8eefb,#d3def6)',
             sub='Todo lo que puede hacer el equipo de administración y soporte desde el Panel de Administración.<br><b>Funciones, permisos, solicitudes y procedimientos.</b>',
             chips=['Negocios y planes', 'Módulos', 'Cuentas', 'Tickets de soporte', 'Reportes de chat', 'Declaraciones', 'Errores de la app', 'Pagos en línea'],
             para='el administrador de la plataforma y el equipo de soporte del operador (el agente o representante legal que opera AmiOriente en la región).',
             encuentras='quién es quién en la administración, cada pantalla del Panel de Administración, qué se puede cambiar, qué solicitudes llegan y cómo atenderlas, la rutina diaria, los pagos en línea y a qué se le pide a SYNFLOW IA.',
             uso='Este manual cubre <b>solo la administración y el soporte</b>. Para saber cómo opera cada perfil (cliente, negocio y domiciliario) están sus manuales propios. Aquí aprendes qué hace cada pantalla del panel, con qué permisos, y cómo resolver cada solicitud paso a paso.',
             uso_extra=tabla(['Si necesitas…', 'Ve a…'], [
                 ['Entender quién puede hacer qué', '[[roles]]'], ['Cambiar el plan, suspender o ajustar los módulos de un negocio', '[[negocios]]'],
                 ['Buscar o eliminar una cuenta', '[[cuentas]]'], ['Responder a un negocio que escribió a Soporte', '[[tickets]]'],
                 ['Atender un reporte de conversación', '[[chats]]'], ['Revisar la declaración de un domiciliario', '[[declaraciones]]'],
                 ['Revisar errores que ven los usuarios', '[[errores]]'], ['Activar o atender pagos en línea', '[[pagos]]'],
                 ['Saber a quién pedirle algo que el panel no permite', '[[limites]]']], ['62%', '38%']),
             fallback={}, separar=True)
    ch = []

    ch.append(('roles', 'Roles: quién hace qué', nuevo('roles', 'Fundamentos', 'Roles: quién hace qué',
        'En la operación participan tres niveles. Conocerlos evita pedirle a la persona equivocada y evita acciones que no te corresponden.',
        tabla(['Nivel', 'Quién es', 'Qué puede hacer'], [
            ['<b>Administrador de la plataforma</b>', 'Persona designada por el operador; su cuenta tiene el perfil «admin».', 'Usar todo el Panel de Administración: negocios, planes, módulos, cuentas, tickets, reportes, declaraciones y errores.'],
            ['<b>Soporte del operador</b>', 'Quien atiende a negocios, clientes y domiciliarios (por el canal de soporte que defina el operador).', 'Recibir solicitudes, orientar con los manuales y, si tiene cuenta de administrador, resolverlas desde el panel. Si no la tiene, las traslada al administrador.'],
            ['<b>SYNFLOW IA (proveedor técnico)</b>', 'Quien construye y mantiene la plataforma.', 'Crear cuentas de administrador, cambiar tarifas y reparto, configurar el pago en línea, corregir fallos y restaurar información.'],
        ], ['24%', '32%', '44%']) +
        box('Cómo se obtiene el perfil de administrador', 'No existe un registro público para administradores. SYNFLOW IA asigna el perfil a las personas que el operador indique, y la base de datos impide que alguien se lo asigne a sí mismo. Si una persona deja el equipo, pídele a SYNFLOW IA que le retire el perfil.', 'clave') +
        '<h2>Lo que ve cada perfil de la plataforma (para orientar a quien te escribe)</h2>' +
        tabla(['Perfil', 'Qué hace', 'Dónde pide ayuda'], [
            [R_CLI, 'Compra, sigue su pedido, chatea con su domiciliario.', 'Con el operador o el negocio; reporta chats desde el pedido.'],
            [R_NEG, 'Vende, gestiona pedidos, caja, equipo y finanzas.', 'Menú «Soporte» del panel del negocio (llega como ticket).'],
            [R_DOM, 'Acepta y entrega pedidos.', 'Con el operador; reporta chats desde el pedido.'],
        ], ['16%', '44%', '40%']) + '')))

    ch.append(('entrar', 'Entrar al panel y mapa de funciones', nuevo('entrar', 'Fundamentos', 'Entrar al panel y mapa de funciones',
        'Todo el trabajo de administración se hace en una sola pantalla.',
        pasos(['Abre AmiOriente y entra con tu correo y contraseña de administrador.', 'Abre el Panel de Administración en la dirección <b>/#/admin</b> (la misma de la app, terminando en /#/admin).', 'Cierra sesión con «Cerrar sesión» cuando termines, sobre todo en un equipo compartido.']) +
        fig('admin', 'Panel de Administración: tarjetas de resumen y la lista de negocios con sus acciones.', '120mm') +
        '<h3>Mapa del panel</h3>' + tabla(['Sección', 'Para qué sirve', 'Capítulo'], [
            ['Resumen (3 tarjetas)', 'Negocios totales, activos y suspendidos.', '[[negocios]]'],
            ['Negocios registrados', 'Buscar, cambiar plan, suspender o reactivar y elegir los módulos de cada negocio.', '[[negocios]]'],
            ['Cuentas registradas', 'Buscar cualquier cuenta y eliminarla por completo.', '[[cuentas]]'],
            ['Solicitudes de soporte (tickets)', 'Mensajes que los negocios envían desde «Soporte».', '[[tickets]]'],
            ['Reportes de conversaciones', 'Chats cliente–domiciliario que alguien reportó.', '[[chats]]'],
            ['Declaraciones de domiciliarios', 'Declaraciones firmadas al registrarse.', '[[declaraciones]]'],
            ['Errores de la app', 'Fallos que vieron los usuarios al usar la aplicación.', '[[errores]]'],
        ], ['30%', '52%', '18%']) +
        box('Seguridad', 'Solo las cuentas con perfil de administrador pueden abrir el panel y las acciones se validan en el servidor, no solo en la pantalla. No compartas tu contraseña ni dejes la sesión abierta.', 'aviso') + '')))

    ch.append(('negocios', 'Negocios: planes, suspensión y módulos', nuevo('negocios', 'Funciones del panel', 'Negocios: planes, suspensión y módulos',
        'La lista «Negocios registrados» tiene un buscador y, por cada negocio, su plan, su estado y tres acciones.',
        '<h3>Resumen</h3><p>Las tres tarjetas del inicio cuentan los negocios <b>totales</b>, <b>activos</b> y <b>suspendidos</b>. Un negocio queda activo apenas se registra: no hay un paso de «aprobación» previa.</p>'
        '<h3>Cambiar el plan de un negocio</h3>' + pasos(['Busca el negocio por nombre.', 'En la columna <b>Plan</b> elige el nuevo plan (Básico, Profesional o Empresarial).', 'La app confirma «Plan actualizado». Si no se pudo, muestra el motivo real.']) +
        tabla(['Plan', 'Comisión por venta', 'Equipo'], [['Básico (gratis)', '10 %', 'Hasta 2 personas'], ['Profesional ($59.900/mes)', 'Sin comisión', 'Hasta 10 personas'], ['Empresarial', 'A convenir', 'Ilimitado']], ['40%', '30%', '30%']) +
        '<p style="font-size:8.5pt;color:#6b7280">La suscripción se activa hoy por el administrador: este cambio de plan es la forma de hacerlo.</p>'
        '<h3>Suspender o reactivar un negocio</h3>' + checks(['El botón <b>Suspender</b> cambia el estado a «Suspendido»; el mismo botón lo <b>reactiva</b>.', '<b>Efecto:</b> un negocio suspendido ya no puede recibir pedidos nuevos (el servidor rechaza la compra). Los pedidos que ya están en marcha no se cancelan solos: revisa con el negocio cómo cerrarlos.', '<b>Cuándo usarlo:</b> incumplimiento de las reglas, fraude, solicitud del propio negocio o falta de pago del plan.', 'Avísale siempre al negocio el motivo y qué debe hacer para volver.'])) +
        seguir('<h3>Módulos: qué ve cada negocio en su menú</h3><p>El botón <b>Módulos</b> abre una ventana con todas las secciones disponibles para el <b>tipo de ese negocio</b> (restaurante, farmacia, hotel…). Solo aparecen en su menú las que estén marcadas.</p>' +
            pasos(['Pulsa <b>Módulos</b> en la fila del negocio.', 'Marca los módulos que el negocio necesita; usa «Marcar todos» o «Desmarcar todos» si es más rápido.', 'Pulsa <b>Guardar</b>. La app confirma «Módulos actualizados».', 'El negocio verá el cambio al <b>recargar o volver a la aplicación</b>.']) +
            tabla(['Regla', 'Detalle'], [
                ['Siempre visibles', 'Resumen, Configuración y Soporte no se pueden ocultar.'],
                ['Módulos por tipo', 'Cada tipo de negocio tiene sus propias herramientas (mesas, variantes, reservas…). La ventana muestra exactamente las de su tipo, ni más ni menos.'],
                ['Módulos comunes', 'Productos, Pedidos, Punto de venta, Finanzas, Clientes, Descuentos, Analíticas, Pagos, Envíos, Impuestos, Equipo, Mi Plan.'],
                ['Módulo nuevo', 'Si SYNFLOW IA agrega un módulo, no aparece en el menú de un negocio ya configurado hasta que lo marques.'],
                ['Negocio sin configurar', 'Mientras no se guarde una lista, ve el conjunto estándar de su tipo.'],
            ], ['28%', '72%']) +
            box('Para comprobar', 'Pídele al negocio que recargue la app, o entra con su cuenta de prueba: el menú debe mostrar exactamente lo marcado. Si el menú no cambia, que cierre y vuelva a abrir la app (una versión guardada en el teléfono puede tardar en actualizarse).', 'clave') + '')))

    ch.append(('cuentas', 'Cuentas: buscar y eliminar', nuevo('cuentas', 'Funciones del panel', 'Cuentas: buscar y eliminar',
        'Aquí se ve <b>toda</b> cuenta de acceso de la plataforma: clientes, negocios, domiciliarios, administradores y accesos que quedaron sin perfil.',
        '<h3>Buscar</h3><p>Escribe un correo, nombre, negocio o perfil y pulsa <b>Buscar</b>. «Actualizar» recarga la lista. Cada fila muestra el correo, el perfil (Cliente, Negocio, Domiciliario, Admin) y avisos:</p>' +
        tabla(['Etiqueta', 'Qué significa'], [['Acceso sin perfil', 'La cuenta de acceso existe pero no tiene perfil (un registro que no terminó). El correo queda «ya registrado»; eliminarla libera el correo.'], ['N pedidos abiertos', 'Pedidos sin terminar ligados a esa cuenta: importante antes de eliminar.']], ['28%', '72%']) +
        '<h3>Eliminar una cuenta</h3>' + pasos(['Busca la cuenta y pulsa <b>Eliminar</b>.', 'Lee el aviso: el borrado es <b>definitivo y no se puede deshacer</b>.', 'Escribe el correo de la cuenta (o «ELIMINAR» si no tiene correo) para confirmar.', 'Si la cuenta tiene pedidos sin terminar, la app lo avisa y pide confirmar otra vez con «Eliminar de todos modos».', 'La app muestra un resumen de lo que también se borró.']) +
        tabla(['Qué se elimina', 'Detalle'], [
            ['Acceso y perfil', 'La cuenta de acceso con sus sesiones y el perfil; el correo puede volver a registrarse.'],
            ['Si era negocio', 'El negocio con sus productos, pedidos, entregas y movimientos.'],
            ['Si era cliente', 'Sus pedidos, con el chat y las entregas.'],
            ['Si era domiciliario', 'Su foto, declaración firmada, ubicación y reportes. Si tenía un pedido «En curso», el pedido <b>no se pierde</b>: queda libre para otro domiciliario («Listo para recogida», o «En preparación» si ya lo había recogido).'],
            ['Otros datos', 'Consentimientos, tickets de soporte y errores de la app ligados a la cuenta.'],
        ], ['26%', '74%']) +
        box('Cuándo NO eliminar', 'No se puede eliminar tu propia cuenta ni la de otro administrador (el sistema lo impide). No elimines una cuenta real para «suspender» a alguien: para un negocio usa <b>Suspender</b>. Las fotos de productos en Storage no se borran con la cuenta. No se guarda bitácora del borrado: anota tú el motivo y la fecha si lo necesitas.', 'aviso') +
        box('Datos personales', 'Eliminar una cuenta es también la forma de atender una solicitud de supresión de datos (Habeas Data). Verifica la identidad de quien lo pide antes de borrar.', 'nota') + '')))

    ch.append(('tickets', 'Tickets de soporte', nuevo('tickets', 'Solicitudes', 'Tickets de soporte (mensajes de los negocios)',
        'Cuando un negocio usa «Soporte» en su panel y describe un problema, llega aquí como ticket.',
        '<p>Cada ticket muestra el asunto, el negocio, quién lo escribió, la fecha, el mensaje y su estado.</p>' +
        tabla(['Estado', 'Significado', 'Cuándo usarlo'], [['Abierto', 'Nadie lo ha atendido.', 'Estado inicial.'], ['En proceso', 'Lo estás trabajando.', 'Ya lo leíste y estás resolviéndolo o esperando información.'], ['Resuelto', 'El problema quedó atendido.', 'Cuando ya se solucionó y respondiste.']], ['18%', '36%', '46%']) +
        '<h3>Cómo atender un ticket</h3>' + pasos(['Lee el asunto y el mensaje. Si falta información, pídela en la respuesta.', 'Escribe en el cuadro <b>«Escribe una respuesta para el negocio»</b> lo que se hizo o lo que debe hacer.', 'Pulsa <b>Marcar en proceso</b> (si sigue abierto) o <b>Marcar resuelto</b> (si ya terminó). La respuesta se guarda con el cambio de estado.']) +
        tabla(['Tipo de solicitud habitual', 'Qué hacer'], [
            ['«No veo un módulo en mi menú»', 'Revisa y ajusta los módulos del negocio ([[negocios]]).'],
            ['«Quiero cambiar de plan» o «me cobraron comisión»', 'Verifica el plan y cámbialo si corresponde.'],
            ['«No puedo entrar / mi correo ya está registrado»', 'Busca la cuenta en [[cuentas]]; si quedó sin perfil, elimínala para que se registre de nuevo.'],
            ['Error en una pantalla', 'Pide captura y hora; revisa [[errores]] y escala a SYNFLOW IA si se repite.'],
            ['Cambio de tarifa de servicio o domicilio base', 'No se hace desde el panel: se solicita a SYNFLOW IA.'],
        ], ['40%', '60%']) +
        box('Buenas prácticas', 'Responde siempre con un texto claro (el negocio lo lee tal cual). Define con el operador un tiempo objetivo de respuesta (por ejemplo, el mismo día hábil) y respétalo. No pidas contraseñas ni códigos por este canal.', 'clave') + '')))

    ch.append(('chats', 'Reportes de conversaciones', nuevo('chats', 'Solicitudes', 'Reportes de conversaciones',
        'El cliente y el domiciliario pueden reportar su conversación con el botón «Reportar esta conversación». Solo así se puede leer.',
        pasos(['Abre «Reportes de conversaciones»: los abiertos aparecen primero (usa «Mostrar resueltos» para ver el historial).', 'Lee el <b>motivo</b> que escribió quien reportó.', 'Pulsa <b>Ver conversación</b> para leer los mensajes (con el rol de quien escribió y la hora).', 'Decide y toma la acción necesaria (hablar con el domiciliario o el cliente, avisar al operador…).', 'Escribe una <b>nota de resolución</b> (qué se hizo) y pulsa <b>Marcar resuelto</b>.']) +
        tabla(['Regla', 'Detalle'], [
            ['Privacidad', 'El chat no es visible para administración mientras nadie lo reporte; el negocio nunca lo ve.'],
            ['Conservación', 'Una conversación reportada <b>no se borra</b> hasta que el reporte se resuelve; las demás se eliminan 30 días después de cerrado el pedido.'],
            ['Alcance', 'Solo el cliente y el domiciliario del pedido escriben, y solo mientras está «En curso».'],
        ], ['24%', '76%']) +
        box('Criterio', 'Trata la conversación como información sensible: úsala solo para resolver el reporte y no la compartas por fuera de la operación.', 'aviso') + '')))

    ch.append(('declaraciones', 'Declaraciones de domiciliarios', nuevo('declaraciones', 'Solicitudes', 'Declaraciones de domiciliarios',
        'Cada domiciliario firma, al registrarse, una declaración de trabajo independiente. El panel las guarda y puedes consultarlas.',
        pasos(['Abre «Declaraciones de domiciliarios» y busca por nombre, correo o documento.', 'Cada fila indica si ya tiene <b>«Cuenta creada»</b> o está <b>«Sin cuenta»</b> (firmó pero no completó el registro).', 'Pulsa para <b>abrir</b> la declaración: ves el texto exacto que firmó la persona y la fecha.', 'Usa <b>Imprimir</b> para sacar copia (permite las ventanas emergentes del navegador).']) +
        checks(['Un domiciliario <b>sin declaración y sin foto no puede aceptar pedidos</b> (la app lo bloquea).', 'La declaración dice que no presta el servicio con documentos vencidos; la app <b>no</b> bloquea automáticamente por vencimiento: el operador verifica los documentos cuando se renuevan y, si corresponde, pide una nueva declaración.', 'Si un domiciliario no debe seguir, se resuelve con SYNFLOW IA o eliminando su cuenta ([[cuentas]]).']) + '')))

    ch.append(('errores', 'Errores de la app', nuevo('errores', 'Solicitudes', 'Errores de la app',
        'La aplicación registra los fallos que ven las personas (por ejemplo, una pantalla que no carga) y los agrupa para que no tengas que esperar a que alguien los reporte.',
        '<p>Cada error muestra el mensaje, de dónde viene, la pantalla, <b>cuántas veces</b> ocurrió, <b>cuántas personas</b> afectó (con cuenta y sin sesión), los perfiles implicados, primera y última vez y la versión de la app.</p>' +
        pasos(['Abre «Errores de la app»: se muestran los abiertos (usa «Mostrar también los resueltos» para ver el resto).', 'Prioriza los que afectan a más personas o a un perfil crítico (domiciliarios durante la entrega, negocios con pedidos).', 'Pulsa <b>Ver detalle técnico</b> para copiar la información que necesita SYNFLOW IA.', 'Cuando se corrige, pulsa <b>Marcar resuelto</b>: si vuelve a ocurrir, aparece de nuevo como abierto.']) +
        box('Qué enviar a SYNFLOW IA', 'Mensaje del error, pantalla, perfil afectado, cantidad de veces, versión y, si el usuario lo reportó, la hora y una captura. Los registros se borran solos a los 30 días.', 'clave') + '')))

    ch.append(('pagos', 'Pagos en línea (Wompi)', nuevo('pagos', 'Dinero', 'Pagos en línea con Wompi',
        'La plataforma ya está preparada para cobrar en línea (tarjeta, PSE, Nequi) con la pasarela Wompi de SYNFLOW IA. <b>Se activa cuando el administrador lo solicite</b>; hasta entonces todo se paga en efectivo al recibir.',
        '<h3>Cómo funciona (cuando está activo)</h3>' + pasos(['El cliente elige «Pago en línea» al finalizar la compra (solo con un negocio por pago).', 'El pedido queda en <b>«Esperando pago»</b>: el negocio y los domiciliarios <b>no lo ven</b> todavía.', 'El cliente paga en la página segura de Wompi (la plataforma nunca ve datos de tarjeta).', 'Wompi avisa a la plataforma; con el pago aprobado el pedido pasa a «Pendiente» y el negocio lo recibe, marcado como «Pagado en línea».', 'Si el pago se rechaza, el cliente puede reintentar; si no paga en 30 minutos, el pedido se cancela solo y el inventario se repone.']) +
        '<h3>Qué debe hacer el administrador</h3>' + tabla(['Paso', 'Quién', 'Detalle'], [
            ['1. Solicitar la activación', 'Administrador', 'Pídele a SYNFLOW IA habilitar el pago en línea (hoy el cobro es en efectivo).'],
            ['2. Configuración técnica', 'SYNFLOW IA', 'Guarda las claves de la pasarela en el servidor, instala el aviso de pagos y registra su dirección en el panel de Wompi. Las claves nunca se comparten por chat ni se guardan en el repositorio.'],
            ['3. Prueba real', 'Administrador', 'Compra con un monto pequeño y reembolsa desde el panel de Wompi. Verifica que el negocio recibe el pedido ya pagado.'],
            ['4. Comunicar', 'Administrador', 'Informa a negocios y domiciliarios: pedido «Pagado en línea» = no se cobra efectivo.'],
        ], ['24%', '18%', '58%']) +
        '<h3>Reembolsos y conciliación</h3>' + checks(['Los reembolsos se hacen <b>desde el panel de Wompi</b>; el dinero de los pagos en línea llega a la cuenta de SYNFLOW IA.', 'Si un pago se aprueba <b>después</b> de que el pedido se canceló, queda marcado «por reembolsar»: pide a SYNFLOW IA la lista (documentada en <i>docs/PAGOS_WOMPI.md</i>) y reembolsa.', 'El reparto a negocios y domiciliarios sigue siendo manual (liquidaciones de Finanzas).', 'El administrador no ve automáticamente en su panel los pedidos «Esperando pago»; ante un reclamo, pide a SYNFLOW IA consultar el pago por la referencia.']) + '')))

    ch.append(('rutina', 'Rutina de administración', nuevo('rutina', 'Operación', 'Rutina de administración',
        'Una rutina corta mantiene la operación sana y evita que los problemas crezcan.',
        tabla(['Cuándo', 'Qué revisar'], [
            ['<b>Cada día</b>', '<ul class="checks"><li>Tickets abiertos y respuestas pendientes ([[tickets]]).</li><li>Reportes de conversación abiertos ([[chats]]).</li><li>Errores de la app nuevos o con muchas personas afectadas ([[errores]]).</li><li>Pedidos que nadie toma: avisa a los domiciliarios conectados.</li></ul>'],
            ['<b>Cada semana</b>', '<ul class="checks"><li>Negocios nuevos: módulos correctos y plan asignado ([[negocios]]).</li><li>Cuentas sin perfil o de prueba para depurar ([[cuentas]]).</li><li>Domiciliarios nuevos: declaración y foto completas ([[declaraciones]]).</li><li>Que los negocios estén pagando las liquidaciones de domicilio a tiempo.</li></ul>'],
            ['<b>Cada mes</b>', '<ul class="checks"><li>Planes y suscripciones por renovar.</li><li>Reembolsos pendientes de pagos en línea ([[pagos]]).</li><li>Revisión de solicitudes recurrentes para mejorar los manuales o pedir mejoras a SYNFLOW IA.</li></ul>'],
        ], ['18%', '82%']) +
        '<h3>Alta de un negocio nuevo</h3>' + pasos(['El dueño se registra como «Negocio» y elige su tipo.', 'Revisa en «Negocios registrados» que aparezca y su plan (Básico al inicio).', 'Ajusta los <b>módulos</b> que necesita.', 'Verifica que complete Configuración (logo, dirección, horario) y cargue productos.', 'Acompáñalo en su pedido de prueba y recuérdale cómo pagar las liquidaciones de domicilio.']) +
        '<h3>Alta de un domiciliario</h3>' + pasos(['Se registra, firma la declaración y toma su foto.', 'Confirma en «Declaraciones de domiciliarios» que su declaración aparece y tiene «Cuenta creada».', 'Revisa que tenga sus documentos al día (el operador los verifica; la app no).', 'Acompaña su primera entrega.']) + '')))

    ch.append(('limites', 'Lo que el panel no permite', nuevo('limites', 'Operación', 'Lo que el panel no permite y a quién pedirlo',
        'Algunas cosas no se pueden hacer desde el Panel de Administración. Esta tabla evita buscar donde no hay.',
        tabla(['Solicitud', '¿Desde el panel?', 'Quién y cómo'], [
            ['Aprobar un negocio antes de que venda', 'No (quedan activos al registrarse)', 'Suspéndelo si incumple.'],
            ['Asignar un pedido a un domiciliario', 'No', 'Aceptan los domiciliarios; avisa a los conectados.'],
            ['Cancelar o editar un pedido', 'No', 'Lo cancela el negocio o el cliente según el estado; si hay conflicto, soporte lo gestiona con ambos.'],
            ['Cambiar tarifa de servicio ($2.000), domicilio base ($4.000) o el reparto 70/30', 'No', 'Cambio solicitado a SYNFLOW IA.'],
            ['Cambiar precios y comisiones de los planes', 'No', 'SYNFLOW IA (los planes se asignan sí desde el panel).'],
            ['Crear o quitar cuentas de administrador', 'No', 'SYNFLOW IA, a petición del operador.'],
            ['Leer un chat sin reporte', 'No', 'No se permite por privacidad.'],
            ['Pagar liquidaciones a domiciliarios', 'No', 'Las paga el negocio y las marca en Finanzas.'],
            ['Reembolsar un pago en línea', 'No', 'Se hace en el panel de Wompi.'],
            ['Restaurar información borrada', 'No', 'La eliminación de cuentas es definitiva; SYNFLOW IA solo puede restaurar desde una copia de seguridad (si existe).'],
        ], ['38%', '20%', '42%']) + '')))

    ch.append(('faq', 'Preguntas frecuentes y glosario', nuevo('faq', 'Referencia', 'Preguntas frecuentes y glosario', '',
        '<div class="dos"><div><p><b>¿Un negocio suspendido pierde sus datos?</b> No: se conservan; solo deja de recibir pedidos nuevos.</p><p><b>¿Puedo ver los pedidos de un negocio?</b> No desde este panel; el negocio los ve en el suyo y, ante un reclamo, soporte pide el número de pedido.</p><p><b>El negocio dice que no ve un módulo.</b> Revisa sus módulos y pídele recargar la app.</p></div>'
        '<div><p><b>¿Puedo recuperar una cuenta eliminada?</b> No. El borrado es definitivo.</p><p><b>¿El cliente puede pagar en línea ya?</b> Solo si el administrador lo habilitó con SYNFLOW IA.</p><p><b>¿Quién ve mis respuestas a tickets?</b> El negocio que escribió.</p></div></div>'
        '<h2>Glosario</h2>' + tabla(['Término', 'Significado'], [
            ['Administrador', 'Perfil con acceso al Panel de Administración.'], ['Operador', 'Quien distribuye y administra AmiOriente en la región.'], ['SYNFLOW IA', 'Proveedor técnico de la plataforma.'],
            ['Ticket', 'Solicitud de un negocio a Soporte.'], ['Módulo', 'Sección del menú de un negocio (Productos, Finanzas, Equipo…).'], ['Suspender', 'Impedir que un negocio reciba pedidos nuevos, sin borrar nada.'],
            ['Esperando pago', 'Estado de un pedido de pago en línea aún no aprobado; invisible para negocio y domiciliarios.'], ['Wompi', 'Pasarela de pagos en línea de SYNFLOW IA.'],
        ], ['26%', '74%']) + '')))

    anexo = ('<section class="cap"><div class="kicker">Anexo</div><h1>Hoja de referencia rápida</h1><p class="lead">Para imprimir o tener a mano en la operación diaria.</p><div class="dos">' +
        tarjeta('Qué puedes hacer', checks(['Cambiar plan de un negocio.', 'Suspender / reactivar negocios.', 'Elegir los módulos de su menú.', 'Buscar y eliminar cuentas.', 'Responder tickets de soporte.', 'Atender reportes de chat.', 'Consultar declaraciones de domiciliarios.', 'Revisar y cerrar errores de la app.'])) +
        tarjeta('Qué NO puedes hacer', checks(['Aprobar negocios antes de vender.', 'Asignar o cancelar pedidos.', 'Cambiar tarifas, reparto o precios de planes.', 'Crear administradores.', 'Leer chats sin reporte.', 'Reembolsar (se hace en Wompi).'])) +
        tarjeta('Eliminar una cuenta', checks(['Verifica identidad y motivo.', 'Revisa pedidos abiertos.', 'Escribe el correo para confirmar.', 'Es definitivo: sin vuelta atrás.'])) +
        tarjeta('Contactos', '<p>Canal de soporte del operador: [__________]<br>Horario: [__________]<br>SYNFLOW IA (soporte técnico): lo contacta el operador.</p>') + '</div></section>')
    ensamblar(m, ch, anexo)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    manual_cliente(); manual_negocio(); manual_dom(); manual_admin()
