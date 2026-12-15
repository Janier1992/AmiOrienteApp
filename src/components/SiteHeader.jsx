import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ShoppingBag, User, Store, ShieldCheck, HelpCircle } from 'lucide-react';
import { useAuth } from '@/contexts/SupabaseAuthContext';
import { useIsAdmin } from '@/hooks/use-is-admin';
import ThemeSwitcher from './ThemeSwitcher';
import MobileNav from './MobileNav';
import CartSidebar from './CartSidebar';
import { ONBOARDING_REPLAY_EVENT } from '@/lib/onboarding';

const SiteHeader = () => {
  const { user } = useAuth();
  const [isCartOpen, setIsCartOpen] = useState(false);
  const isAdmin = useIsAdmin();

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

  const navLinkClass = ({ isActive }) =>
    `text-sm font-medium transition-colors hover:text-primary ${isActive ? 'text-primary' : 'text-muted-foreground'}`;

  return (
    <header className="sticky top-0 z-40 w-full border-b pt-[env(safe-area-inset-top)] bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-14 items-center">
        <div className="mr-4 hidden md:flex">
          <Link id="site-header-logo" to="/" className="mr-6 flex items-center space-x-2">
            <img src="/logo.png" alt="Logo" className="h-8 w-8 object-contain" />
            <span className="hidden font-bold sm:inline-block">AmiOriente</span>
          </Link>
          <nav data-tour="main-nav" className="flex items-center space-x-6 text-sm font-medium">
            <NavLink to="/productos" className={navLinkClass}>
              Productos
            </NavLink>
            <NavLink to="/servicios" className={navLinkClass}>
              Servicios
            </NavLink>
            <NavLink to="/turismo" className={navLinkClass}>
              Turismo
            </NavLink>
            {user?.user_metadata?.role === 'tienda' && (
              <NavLink to="/mas" className={navLinkClass}>
                Más Servicios
              </NavLink>
            )}
          </nav>
        </div>

        <div className="md:hidden">
          <MobileNav />
        </div>

        <div className="flex flex-1 items-center justify-end space-x-1 md:space-x-2">
          <ThemeSwitcher />

          {/* Cart Button - Visible on Mobile */}
          <Button id="cart-button" data-tour="cart-button" variant="ghost" size="icon" onClick={() => setIsCartOpen(true)} className="relative h-11 w-11">
            <ShoppingBag className="h-5 w-5" />
            <span className="sr-only">Carrito</span>
          </Button>

          <div className="hidden md:flex items-center space-x-2">
            <Button variant="ghost" size="icon" onClick={() => window.dispatchEvent(new Event(ONBOARDING_REPLAY_EVENT))} title="Ver recorrido" aria-label="Ver recorrido de bienvenida">
              <HelpCircle className="h-5 w-5" />
            </Button>

            <Link to={getDashboardLink()}>
              <Button variant={isAdmin ? 'outline' : 'ghost'} size="sm">
                {isAdmin ? <ShieldCheck className="mr-2 h-4 w-4" /> : <User className="mr-2 h-4 w-4" />}
                {!user ? 'Ingresar' : isAdmin ? 'Admin' : 'Mi Cuenta'}
              </Button>
            </Link>
            <Link to="/servicios/registro">
              <Button size="sm">
                <Store className="mr-2 h-4 w-4" />
                Para Negocios
              </Button>
            </Link>
          </div>
        </div>
      </div>
      <CartSidebar isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />
    </header>
  );
};

export default SiteHeader;