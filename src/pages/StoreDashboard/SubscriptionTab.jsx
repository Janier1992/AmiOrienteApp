import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2 } from 'lucide-react';
import { planService } from '@/services/planService';
import { describeCommission } from '@/config/plans';

/**
 * «Comisión»: modelo único, todo por comisión. Muestra la tasa que se cobra por cada venta y el uso del equipo.
 * Ya no hay planes para elegir ni cambiar.
 */
const SubscriptionTab = ({ store }) => {
  const [current, setCurrent] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    planService.obtenerPlanDelNegocio(store.id).catch(() => null).then((info) => {
      if (!active) return;
      setCurrent(info);
      setLoading(false);
    });
    return () => { active = false; };
  }, [store.id]);

  if (loading) return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Comisión</CardTitle>
        <CardDescription>Cómo cobra AmiOriente a {store.name} y el uso de tu equipo.</CardDescription>
      </CardHeader>
      <CardContent>
        {current ? (
          <div className="p-6 border rounded-lg bg-primary/5 space-y-3">
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-semibold">Todo es por comisión</h3>
              <Badge>Activo</Badge>
            </div>
            <p className="text-3xl font-bold">{describeCommission({ commission_percent: current.commission_percent })}</p>
            <ul className="space-y-1 text-sm text-muted-foreground">
              <li>Se calcula sobre el subtotal de los productos de cada venta; no incluye el servicio ni el domicilio.</li>
              <li>Sin mensualidad ni costos fijos.</li>
              <li>
                Equipo: {current.team_count} {current.max_team_members == null ? '(ilimitado)' : `de ${current.max_team_members}`}
              </li>
            </ul>
          </div>
        ) : (
          <p className="text-muted-foreground">No pudimos cargar tu información en este momento. Intenta de nuevo más tarde.</p>
        )}
      </CardContent>
    </Card>
  );
};

export default SubscriptionTab;
