import React from 'react';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Se muestra cuando la dirección no existe (enlace viejo, mal escrito o de otro perfil). */
const NotFoundPage = () => (
  <>
    <Helmet>
      <title>Página no encontrada - AmiOriente</title>
    </Helmet>
    <div className="container mx-auto px-4 py-20 text-center max-w-md" data-testid="pagina-no-encontrada">
      <Compass className="h-14 w-14 mx-auto text-muted-foreground mb-4" aria-hidden="true" />
      <h1 className="text-2xl font-bold mb-2">No encontramos esa página</h1>
      <p className="text-muted-foreground mb-6">
        El enlace puede estar mal escrito o ya no existir. Vuelve al inicio y sigue desde ahí.
      </p>
      <div className="flex flex-col sm:flex-row gap-3 justify-center">
        <Button asChild><Link to="/">Ir al inicio</Link></Button>
        <Button asChild variant="outline"><Link to="/productos">Ver productos</Link></Button>
      </div>
    </div>
  </>
);

export default NotFoundPage;
