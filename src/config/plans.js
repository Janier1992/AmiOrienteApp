/**
 * Planes de la plataforma.
 *
 * Modelo único: TODO es por comisión (12 % del subtotal de productos de cada venta, sin mensualidad).
 * La fuente de verdad es la tabla `plans` de Supabase (precio, comisión y límite
 * de equipo se cambian ahí con un UPDATE; ver database_updates/
 * 20261009_teams_plans_commissions.sql). Estos valores son SOLO el respaldo para
 * mostrar la página de precios cuando la base no responde o aún no tiene la
 * migración aplicada; deben mantenerse iguales a los valores iniciales de la tabla.
 */
export const FALLBACK_PLANS = [
  {
    id: 'basic',
    name: 'Comisión por venta',
    description: 'Sin mensualidad ni costos fijos: pagas solo cuando vendes.',
    price_cop: 0,
    commission_percent: 12,
    max_team_members: 10,
    features: [
      'Productos y pedidos ilimitados',
      'Panel de control del negocio, con las herramientas de tu tipo de negocio',
      'Equipo de hasta 10 personas (tú y 9 colaboradores)',
      'Domiciliarios, mapa y seguimiento del pedido incluidos',
      'Pagos en efectivo y, cuando el administrador lo active, pagos en línea',
    ],
  },
];

const copFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

/** $59.900 */
export const formatCOP = (value) => copFormatter.format(Number(value) || 0);

/** "Gratis", "$59.900 / mes" o "A convenir" según el plan. */
export const describePrice = (plan) => {
  if (!Number(plan.price_cop)) return { amount: 'Gratis', suffix: '' };
  return { amount: formatCOP(plan.price_cop), suffix: ' / mes' };
};

/** "10 % por venta" / "Sin comisión por venta" / "Comisión a convenir". */
export const describeCommission = (plan) => {
  const pct = Number(plan.commission_percent) || 0;
  return pct === 0 ? 'Sin comisión por venta' : `${pct} % por venta`;
};

/** "Hasta 2 personas" / "Equipo ilimitado". */
export const describeTeamLimit = (plan) =>
  plan.max_team_members == null ? 'Equipo ilimitado' : `Hasta ${plan.max_team_members} personas`;
