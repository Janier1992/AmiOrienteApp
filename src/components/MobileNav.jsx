import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Menu, Home, ShoppingBag, Store, Map, User, MoreHorizontal, ShieldCheck, HelpCircle } from 'lucide-react';
import { useAuth } from '@/contexts/SupabaseAuthContext';
import { useIsAdmin } from '@/hooks/use-is-admin';
import { ONBOARDING_REPLAY_EVENT } from '@/lib/onboarding';

const MobileNav = () => {
  const [isOpen, setIsOpen] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();
  const isAdmin = useIsAdmin();

  const closeSheetAndNavigate = (path) => {
    setIsOpen(false);
    navigate(path);
  };

  const getDashboardLink = () => {
    if (!user) return '/cliente/login';
    if (isAdmin) return '/admin';
    switch (user.user_metadata?.role) {
      case 'tienda':
        return '/tienda/dashboard';
      case 'cliente':
        return '/cliente/dashboard';
      case 'domiciliario':
        return '/domiciliario/dashboard';
      default:
        return '/cliente/login';
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          className="min-h-[44px] min-w-[44px] px-2 text-base hover:bg-transparent focus-visible:bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0"
        >
          <Menu className="h-6 w-6" />
          <span className="sr-only">Toggle Menu</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="pr-0 flex flex-col">
        <Link
          to="/"
          className="mb-8 flex items-center"
          onClick={() => closeSheetAndNavigate('/')}
        >
          <img src="/logo.png" alt="Logo" className="mr-2 h-6 w-6 object-contain" />
          <span className="font-bold text-lg">AmiOriente</span>
        </Link>
        <nav className="flex flex-col space-y-4">
          <button onClick={() => closeSheetAndNavigate('/')} className="flex items-center text-lg font-medium text-foreground/80 hover:text-primary"><Home className="mr-3 h-5 w-5" /> Inicio</button>
          <button onClick={() => closeSheetAndNavigate('/productos')} className="flex items-center text-lg font-medium text-foreground/80 hover:text-primary"><ShoppingBag className="mr-3 h-5 w-5" /> Productos</button>
          <button onClick={() => closeSheetAndNavigate('/servicios')} className="flex items-center text-lg font-medium text-foreground/80 hover:text-primary"><Store className="mr-3 h-5 w-5" /> Servicios</button>
          <button onClick={() => closeSheetAndNavigate('/turismo')} className="flex items-center text-lg font-medium text-foreground/80 hover:text-primary"><Map className="mr-3 h-5 w-5" /> Turismo</button>
          {user?.user_metadata?.role === 'tienda' && (
            <button onClick={() => closeSheetAndNavigate('/mas')} className="flex items-center text-lg font-medium text-foreground/80 hover:text-primary"><MoreHorizontal className="mr-3 h-5 w-5" /> Más Servicios</button>
          )}
        </nav>
        <div className="mt-auto flex flex-col space-y-2 pb-4">
          <Button
            onClick={() => { setIsOpen(false); setTimeout(() => window.dispatchEvent(new Event(ONBOARDING_REPLAY_EVENT)), 250); }}
            variant="ghost"
            className="w-full justify-start"
          >
            <HelpCircle className="mr-2 h-4 w-4" />
            Ver recorrido
          </Button>
          <Button onClick={() => closeSheetAndNavigate(getDashboardLink())} variant="outline" className="w-full">
            {isAdmin ? <ShieldCheck className="mr-2 h-4 w-4" /> : <User className="mr-2 h-4 w-4" />}
            {!user ? 'Ingresar' : isAdmin ? 'Admin' : 'Mi Cuenta'}
          </Button>
          <Button onClick={() => closeSheetAndNavigate('/servicios/registro')} className="w-full">
            <Store className="mr-2 h-4 w-4" />
            Para Negocios
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
};

export default MobileNav;