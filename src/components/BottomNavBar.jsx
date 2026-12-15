import React from 'react';
    import { NavLink, useLocation } from 'react-router-dom';
    import { MoreHorizontal } from 'lucide-react';
import { IconoInicio, IconoProductos, IconoServicios, IconoTurismo } from '@/components/ilustraciones/IconosNavegacion';
    import { useAuth } from '@/contexts/SupabaseAuthContext';

    // La pestaña «Más» (solo negocios) usa un ícono de la librería: se descarta `activo`, que no es un atributo del SVG.
const IconoMas = ({ activo, ...p }) => <MoreHorizontal {...p} />; // eslint-disable-line no-unused-vars

const NavItem = ({ to, icon: Icon, label }) => {
      const location = useLocation();
      const isActive = location.pathname === to;

      return (
        <NavLink to={to} aria-current={isActive ? 'page' : undefined} className="flex flex-col items-center justify-center flex-1 text-center transition-colors duration-200">
          <Icon activo={isActive} className={`h-7 w-7 mb-0.5 ${isActive ? 'text-primary' : 'text-muted-foreground'}`} />
          <span className={`text-xs font-medium ${isActive ? 'text-primary' : 'text-foreground'}`}>{label}</span>
        </NavLink>
      );
    };

    const BottomNavBar = () => {
      const { user } = useAuth();
      const isStoreUser = user?.user_metadata?.role === 'tienda';

      return (
        <nav data-tour="main-nav" className="fixed bottom-0 left-0 right-0 bg-background border-t border-border shadow-lg md:hidden z-30 pb-[env(safe-area-inset-bottom)]">
          <div className="flex justify-around items-center h-16">
            <NavItem to="/" icon={IconoInicio} label="Inicio" />
            <NavItem to="/productos" icon={IconoProductos} label="Productos" />
            <NavItem to="/servicios" icon={IconoServicios} label="Servicios" />
            <NavItem to="/turismo" icon={IconoTurismo} label="Turismo" />
            {isStoreUser && <NavItem to="/mas" icon={IconoMas} label="Más" />}
          </div>
        </nav>
      );
    };

    export default BottomNavBar;