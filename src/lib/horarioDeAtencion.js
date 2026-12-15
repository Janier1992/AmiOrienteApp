/**
 * Estado real de un negocio según el horario que escribió su dueño («8:00 AM - 8:00 PM», «08:00 - 20:00»).
 * Devuelve 'abierto', 'cerrado' o null cuando no se puede saber con certeza (texto libre, días, varios turnos):
 * no se inventa un estado. Solo se interpreta un único tramo horario diario sin restricción de días.
 */
const DIAS = /(lun|mar|mi[eé]|jue|vie|s[aá]b|dom|festiv|domingo)/i;

const aMinutos = (h, m, ampm) => {
  let hora = Number(h);
  const min = Number(m || 0);
  if (min > 59) return null;
  if (ampm) {
    if (hora < 1 || hora > 12) return null;
    const pm = /p/i.test(ampm);
    hora = (hora % 12) + (pm ? 12 : 0);
  } else if (hora > 24) {
    return null;
  }
  return hora * 60 + min;
};

export function estadoDeHorario(texto, ahora = new Date()) {
  if (!texto || typeof texto !== 'string' || DIAS.test(texto)) return null;
  // Varios turnos («8-12 y 2-6», «8-12, 2-6») no se interpretan: sería un estado dudoso.
  if (/\sy\s|,|;|\//i.test(texto) || (texto.match(/\d{1,2}(?::\d{2})?\s*(?:[ap]\.?\s?m)?/gi) || []).length > 2) return null;
  const t = texto.replace(/\./g, '').trim();
  const partes = t.match(/(\d{1,2})(?::(\d{2}))?\s*([ap]\s?m)?\s*(?:-|–|a|hasta)\s*(\d{1,2})(?::(\d{2}))?\s*([ap]\s?m)?/i);
  if (!partes) return null;
  // Si solo el segundo extremo trae AM/PM («8 - 8 PM»), el primero hereda la jornada más lógica: se descarta por ambiguo.
  if (!partes[3] !== !partes[6]) return null;
  const abre = aMinutos(partes[1], partes[2], partes[3]);
  const cierra = aMinutos(partes[4], partes[5], partes[6]);
  if (abre == null || cierra == null || abre === cierra) return null;
  const actual = ahora.getHours() * 60 + ahora.getMinutes();
  const dentro = abre < cierra ? actual >= abre && actual < cierra : actual >= abre || actual < cierra; // cruza medianoche
  return dentro ? 'abierto' : 'cerrado';
}
