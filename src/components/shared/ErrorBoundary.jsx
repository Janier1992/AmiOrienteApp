
import React from 'react';
import { Button } from '@/components/ui/button';
import { AlertTriangle } from 'lucide-react';
import { reportarError } from '@/lib/errorReporter';
import { esErrorDeCarga, recargarUnaVez } from '@/lib/recargaPorVersion';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Uncaught error:", error, errorInfo);
    reportarError(error, 'pantalla');
    // Versión vieja en el teléfono (archivos que ya no existen): se recarga sola, una vez, y se evita mostrar el error.
    if (esErrorDeCarga(error)) recargarUnaVez();
  }

  componentDidUpdate(prevProps) {
    // Se limpia el error al navegar (resetKey cambia, p.ej. la ruta) sin
    // desmontar el árbol completo — antes se forzaba con key={pathname} en
    // el padre, lo que remontaba TODO en cada click de pestaña dentro de un
    // mismo panel (recarga visible de datos y "parpadeo" en cada navegación).
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, error: null });
    }
  }

  // «Reintentar» vuelve a dibujar la pantalla sin recargar toda la app (suele bastar con un fallo pasajero).
  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  handleHome = () => {
    window.location.assign(`${window.location.pathname}#/`);
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[400px] flex flex-col items-center justify-center p-6 text-center bg-slate-50 rounded-lg border-2 border-dashed border-red-200 m-4">
          <div className="bg-red-100 p-4 rounded-full mb-4">
            <AlertTriangle className="h-8 w-8 text-red-600" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Algo salió mal</h2>
          <p className="text-gray-600 mb-6 max-w-md">
            Ocurrió un problema al mostrar esta pantalla. Prueba «Reintentar»; si sigue igual, recarga la página o vuelve al inicio.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button onClick={this.handleRetry}>Reintentar</Button>
            <Button onClick={this.handleReset} variant="outline">Recargar Página</Button>
            <Button onClick={this.handleHome} variant="ghost">Ir al inicio</Button>
          </div>
          {import.meta.env.DEV && (
            <pre className="mt-4 p-4 bg-gray-900 text-red-400 rounded text-xs text-left w-full overflow-auto max-w-lg">
              {this.state.error?.toString()}
              {this.state.error?.stack}
            </pre>
          )}
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
