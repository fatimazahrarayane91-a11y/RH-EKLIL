import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.jsx';
import { useTheme } from '../hooks/useTheme.jsx';
import clsx from 'clsx';
import {
  LayoutDashboard, Users, Clock, CalendarDays, DollarSign,
  Building2, FileText, BarChart3, Settings, Shield,
  ChevronsLeft, ChevronsRight, Sun, Moon, LogOut,
  ArrowUpDown, Wallet
} from 'lucide-react';

const NAV = [
  { path: '/',               label: 'Tableau de bord',   icon: LayoutDashboard, perm: null },
  { path: '/employees',      label: 'Employés',           icon: Users,           perm: 'view' },
  { path: '/attendance',     label: 'Présences',          icon: Clock,           perm: 'attendance' },
  { path: '/leaves',         label: 'Congés',             icon: CalendarDays,    perm: 'leaves' },
  { path: '/payroll',        label: 'Paie',               icon: DollarSign,      perm: 'payslip' },
  { path: '/virement',       label: 'Ordre de Virement',  icon: Building2,       perm: 'salary' },
  { path: '/documents',      label: 'Documents',          icon: FileText,        perm: 'documents' },
  { path: '/reports',        label: 'Rapports',           icon: BarChart3,       perm: 'reports' },
  { path: '/users',          label: 'Utilisateurs',       icon: Shield,          perm: 'users' },
  { path: '/settings',       label: 'Paramètres',         icon: Settings,        perm: 'settings' },
];

export default function Sidebar({ collapsed, setCollapsed }) {
  const { user, logout, can } = useAuth();
  const { dark, toggle } = useTheme();
  const location = useLocation();

  const visible = NAV.filter(n => !n.perm || can(n.perm));

  return (
    <aside className={clsx(
      'h-screen bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800 flex flex-col transition-all duration-300 ease-in-out sticky top-0 z-30 shadow-sm',
      collapsed ? 'w-16' : 'w-64'
    )}>
      {/* Logo */}
      <div className={clsx('flex items-center gap-3 px-4 py-5 border-b border-gray-200 dark:border-gray-800', collapsed && 'justify-center px-2')}>
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center text-white text-lg flex-shrink-0 shadow-sm">
          🏢
        </div>
        {!collapsed && (
          <div className="overflow-hidden">
            <p className="font-bold text-sm text-gray-900 dark:text-white leading-tight truncate">HR Pro</p>
            <p className="text-xs text-gray-400 truncate">Système RH</p>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-2 py-3 space-y-0.5 overflow-y-auto">
        {visible.map(item => {
          const Icon = item.icon;
          const active = item.path === '/'
            ? location.pathname === '/'
            : location.pathname.startsWith(item.path);
          return (
            <NavLink key={item.path} to={item.path}
              className={clsx('sidebar-item', active && 'active', collapsed && 'justify-center px-2')}
              title={collapsed ? item.label : undefined}>
              <Icon size={18} className="flex-shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="border-t border-gray-200 dark:border-gray-800 px-2 py-3 space-y-1">
        {/* Theme toggle */}
        <button onClick={toggle} className={clsx('sidebar-item w-full', collapsed && 'justify-center px-2')}>
          {dark ? <Sun size={18} className="flex-shrink-0" /> : <Moon size={18} className="flex-shrink-0" />}
          {!collapsed && <span>{dark ? 'Mode clair' : 'Mode sombre'}</span>}
        </button>

        {/* User info */}
        {user && (
          <div className={clsx('flex items-center gap-2.5 px-3 py-2 rounded-lg', collapsed && 'justify-center px-2')}>
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
              {user.nom?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            {!collapsed && (
              <div className="overflow-hidden flex-1">
                <p className="text-xs font-semibold text-gray-900 dark:text-white truncate">{user.nom}</p>
                <p className="text-xs text-gray-400 truncate capitalize">{user.role}</p>
              </div>
            )}
          </div>
        )}

        {/* Logout */}
        <button onClick={logout} className={clsx('sidebar-item w-full text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950', collapsed && 'justify-center px-2')}>
          <LogOut size={18} className="flex-shrink-0" />
          {!collapsed && <span>Déconnexion</span>}
        </button>

        {/* Collapse button */}
        <button onClick={() => setCollapsed(c => !c)}
          className={clsx('sidebar-item w-full', collapsed && 'justify-center px-2')}>
          {collapsed ? <ChevronsRight size={18} /> : <><ChevronsLeft size={18} /><span>Réduire</span></>}
        </button>
      </div>
    </aside>
  );
}
