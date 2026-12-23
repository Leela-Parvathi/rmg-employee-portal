import React from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  FolderKanban,
  UserCircle,
  CalendarClock,
  Briefcase,
  ShieldCheck,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.userType === 'ADMIN_RMG';

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, show: true },
    { to: '/directory', label: 'Employee Directory', icon: Users, show: isAdmin },
    { to: '/projects', label: 'Project Directory', icon: FolderKanban, show: true },
    {
      to: '/my-profile',
      label: 'My Profile',
      icon: UserCircle,
      show: Boolean(user?.employeeId),
    },
    { to: '/availability', label: 'Availability & Allocation', icon: CalendarClock, show: isAdmin },
    { to: '/interviews', label: 'Interviews', icon: Briefcase, show: true },
    { to: '/admin', label: 'RMG Admin', icon: ShieldCheck, show: isAdmin },
  ].filter((item) => item.show);

  return (
    <div className="h-screen overflow-hidden flex bg-slate-50">
      <aside className="w-64 h-screen bg-slate-900 text-slate-100 flex flex-col shrink-0">
        <div className="p-5 border-b border-slate-800">
          <Link to="/dashboard" className="block">
            <div className="text-lg font-bold tracking-tight text-white">RMG Portal</div>
            <div className="text-xs text-slate-400 mt-0.5">Employee Resource Management</div>
          </Link>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800">
          <div className="text-xs font-medium text-white truncate">{user?.email}</div>
          <div className="text-xs text-slate-400 mt-0.5">
            {isAdmin ? 'Admin / RMG' : 'Employee'}
          </div>
          <button
            onClick={handleLogout}
            className="mt-3 w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      <main className="flex-1 min-w-0 overflow-y-auto">
        <div className="max-w-7xl mx-auto p-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
