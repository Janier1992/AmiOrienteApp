import React, { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Link } from 'react-router-dom';
import { planService } from '@/services/planService';
import { FALLBACK_PLANS, describeTeamLimit, formatCOP } from '@/config/plans';

const VENTA_DE_EJEMPLO = 100000;

/**
 * Tarifas: un solo modelo, todo por comisión. La tasa y el límite del equipo salen de la tabla `plans`
 * (con respaldo en `FALLBACK_PLANS`).
 */
const PricingPage = () => {
  const [plan, setPlan] = useState(FALLBACK_PLANS[0]);

  useEffect(() => {
    let active = true;
    planService.listarPlanes().then((list) => active && list[0] && setPlan(list[0]));
    return () => { active = false; };
  }, []);

  const porcentaje = Number(plan.commission_percent) || 0;
  const comision = Math.round((VENTA_DE_EJEMPLO * porcentaje) / 100);

  return (
    <>
      <Helmet>
        <title>Tarifas - AmiOriente</title>
        <meta name="description" content="En AmiOriente todo es por comisión: pagas un porcentaje solo cuando vendes, sin mensualidad." />
      </Helmet>
      <div className="bg-background">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="text-center">
            <h1 className="text-4xl md:text-5xl font-extrabold text-foreground">Todo es por comisión</h1>
            <p className="mt-4 text-xl text-muted-foreground">
              Sin mensualidad ni costos fijos. Pagas solo cuando vendes.
            </p>
          </div>

          <Card className="mt-12 border-primary border-2 shadow-xl bg-card text-card-foreground">
            <CardHeader className="text-center">
              <CardTitle className="text-3xl font-bold">{plan.name}</CardTitle>
              <CardDescription>{plan.description}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="text-center">
                <span className="text-6xl font-bold">{porcentaje} %</span>
                <span className="text-muted-foreground"> por venta</span>
                <p className="mt-2 text-sm text-muted-foreground">
                  Se calcula sobre el subtotal de los productos (no incluye el servicio ni el domicilio) · {describeTeamLimit(plan)}
                </p>
              </div>

              <div className="rounded-lg bg-muted p-4 text-sm" aria-label="Ejemplo">
                <p className="font-semibold">Ejemplo</p>
                <p>
                  Si vendes {formatCOP(VENTA_DE_EJEMPLO)} en productos, la comisión es {formatCOP(comision)} y te quedan {formatCOP(VENTA_DE_EJEMPLO - comision)}.
                </p>
              </div>

              <ul className="space-y-3">
                {(plan.features || []).map((feature) => (
                  <li key={feature} className="flex items-start">
                    <Check className="h-5 w-5 text-primary mr-3 mt-1 flex-shrink-0" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
            <CardFooter>
              <Link to="/tienda/registro" className="w-full">
                <Button size="lg" className="w-full">Registrar mi negocio</Button>
              </Link>
            </CardFooter>
          </Card>
        </div>
      </div>
    </>
  );
};

export default PricingPage;
