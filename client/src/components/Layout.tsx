import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  AlertTriangle,
  Map as MapIcon,
  Warehouse,
  Package,
  Truck,
  Route as RouteIcon,
  Send,
  Bot,
  Activity,
  PlayCircle,
  BarChart3,
  User as UserIcon,
  Bell,
  LogOut,
  Menu,
  X,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';

const navGroups = [
  {
    label: 'Command Center',
    items: [
      { to: '/', label: 'Operations Dashboard', icon: LayoutDashboard },
      { to: '/map', label: 'Operations Map', icon: MapIcon },
      { to: '/simulation', label: 'Emergency Simulation', icon: PlayCircle },
    ],
  },
  {
    label: 'Emergency & Logistics',
    items: [
      { to: '/emergencies', label: 'Emergency Requests', icon: AlertTriangle },
      { to: '/deliveries', label: 'Delivery Management', icon: Send },
      { to: '/routes', label: 'Route Optimization', icon: RouteIcon },
    ],
  },
  {
    label: 'AI Swarm',
    items: [
      { to: '/swarm', label: 'Swarm Intelligence', icon: Bot },
      { to: '/activity', label: 'Agent Activity Center', icon: Activity },
    ],
  },
  {
    label: 'Assets & Analytics',
    items: [
      { to: '/warehouses', label: 'Warehouses', icon: Warehouse },
      { to: '/inventory', label: 'Resource Inventory', icon: Package },
      { to: '/vehicles', label: 'Vehicle Fleet', icon: Truck },
      { to: '/analytics', label: 'Analytics Dashboard', icon: BarChart3 },
    ],
  },
];

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotifs, setShowNotifs] = useState(false);

  const loadNotifications = () => {
    apiFetch<{ notifications: any[] }>('/analytics/notifications')
      .then((res) => setNotifications(res.notifications))
      .catch(() => {});
  };

  useEffect(() => {
    loadNotifications();
    const id = setInterval(loadNotifications, 8000);
    return () => clearInterval(id);
  }, []);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const markRead = async (id: string) => {
    await apiFetch(`/analytics/notifications/${id}/read`, { method: 'PATCH' });
    loadNotifications();
  };

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100 flex">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-navy-900 border-r border-slate-800 flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-sky-600/20 border border-sky-500/40 flex items-center justify-center text-sky-400">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-white tracking-tight leading-tight">ResQ Swarm</div>
              <div className="text-[11px] text-slate-400">Intelligence that moves relief forward.</div>
            </div>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-slate-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-5">
          {navGroups.map((group) => (
            <div key={group.label}>
              <div className="px-2 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {group.label}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm transition-colors ${
                          isActive
                            ? 'bg-sky-600/20 text-sky-300 border border-sky-500/30 font-medium'
                            : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                        }`
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-800 space-y-2">
          <NavLink
            to="/profile"
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm text-slate-300 hover:bg-slate-800/70"
          >
            <UserIcon className="w-4 h-4" />
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium text-white">{user?.name}</div>
              <div className="text-[11px] text-sky-400 font-mono">{user?.role}</div>
            </div>
          </NavLink>
          <button
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-400 hover:text-red-300 hover:bg-red-950/30 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="h-14 bg-navy-900/90 backdrop-blur border-b border-slate-800 px-4 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 rounded-lg bg-slate-800 text-slate-200"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-full bg-amber-950/60 border border-amber-700/50 text-amber-300 text-xs">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              SIMULATED ENVIRONMENT — Operation Flood Shield (Riverdale Basin)
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <button
                onClick={() => setShowNotifs(!showNotifs)}
                className="relative p-2 rounded-lg bg-slate-800/80 hover:bg-slate-800 text-slate-200 border border-slate-700"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-600 text-[10px] font-bold flex items-center justify-center text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showNotifs && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-navy-900 border border-slate-700 rounded-xl shadow-2xl z-50 max-h-96 overflow-y-auto">
                  <div className="p-3 border-b border-slate-800 flex items-center justify-between">
                    <span className="text-sm font-semibold">Operational Alerts</span>
                    <button onClick={() => setShowNotifs(false)} className="text-xs text-slate-400">
                      Close
                    </button>
                  </div>
                  <div className="divide-y divide-slate-800">
                    {notifications.length === 0 ? (
                      <div className="p-4 text-xs text-slate-400 text-center">No alerts</div>
                    ) : (
                      notifications.slice(0, 10).map((n) => (
                        <div
                          key={n.id}
                          onClick={() => markRead(n.id)}
                          className={`p-3 text-xs cursor-pointer hover:bg-slate-800/50 ${
                            n.isRead ? 'opacity-60' : 'bg-slate-800/20'
                          }`}
                        >
                          <div className="font-semibold text-slate-100">{n.title}</div>
                          <div className="text-slate-400 mt-0.5">{n.message}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <span className="hidden md:inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-xs font-mono text-sky-300">
              {user?.role}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 overflow-x-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
