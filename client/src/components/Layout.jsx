import { useState, useEffect, useRef } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Camera, Sliders, BarChart2, Settings,
  LogOut, Bell, Menu, Leaf, ChevronDown
} from 'lucide-react';
import useAuthStore from '../context/authStore';
import useGreenhouseStore from '../context/greenhouseStore';
import { useSocket } from '../hooks/useSocket';
import toast from 'react-hot-toast';
import clsx from 'clsx';
import { Link } from 'react-router-dom';
import Footer from './Footer';

const NAV = [
  { to: '/',          label: 'Панель',      icon: LayoutDashboard, end: true },
  { to: '/vision',    label: 'Відеонагляд', icon: Camera },
  { to: '/controls',  label: 'Керування',   icon: Sliders },
  { to: '/analytics', label: 'Аналітика',   icon: BarChart2 },
  { to: '/profile',   label: 'Профіль',     icon: Settings },
];

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const notificationRef = useRef(null);

  const { user, logout } = useAuthStore();
  const {
    greenhouses, activeId, setActiveId, alerts,
    fetchGreenhouses, fetchAlerts, fetchLatestSensors, markAlertsRead
  } = useGreenhouseStore();

  const navigate = useNavigate();
  useSocket();

  // Початкове завантаження даних
  useEffect(() => {
    fetchGreenhouses().then(() => {
      fetchAlerts();
      fetchLatestSensors();
    });

    const handleClickOutside = (e) => {
      if (notificationRef.current && !notificationRef.current.contains(e.target)) {
        setShowNotifications(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);

    const interval = setInterval(fetchLatestSensors, 10000);
    return () => {
      clearInterval(interval);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // БЕЗПЕЧНА ФІЛЬТРАЦІЯ: додано перевірку на існування кожного об'єкта alert
  const unreadAlerts = (alerts || []).filter(a => a && a.is_read === false);
  const unreadCount = unreadAlerts.length;
  const activeGh = (greenhouses || []).find(g => g.id === activeId);

  const handleLogout = () => {
    logout();
    toast.success('До побачення!');
    navigate('/login');
  };

  const Sidebar = () => (
      <aside className="flex flex-col h-full bg-green-900/60 backdrop-blur-sm border-r border-[rgba(60,160,72,0.18)]">
        <Link
            to="/"
            className="flex items-center gap-3 px-5 py-5 border-b border-[rgba(60,160,72,0.15)] hover:bg-white/5 transition-colors cursor-pointer group relative z-50"
        >
          <div className="w-8 h-8 bg-green-500 rounded-lg flex items-center justify-center flex-shrink-0 shadow-lg shadow-green-500/20 group-hover:scale-110 transition-transform">
            <Leaf size={16} color="white" strokeWidth={2.5} />
          </div>
          <span className="text-base font-semibold tracking-tight text-white uppercase tracking-widest">
          Smart<span className="text-green-400">Green</span>
        </span>
        </Link>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto scrollbar-thin">
          {NAV.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) => clsx(
                      'flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-200',
                      isActive ? 'bg-white text-green-900 shadow-xl scale-[1.02]' : 'text-white hover:bg-white/10'
                  )}
              >
                <Icon size={17} />
                {label}
              </NavLink>
          ))}
        </nav>

        <div className="px-3 py-4 border-t border-[rgba(60,160,72,0.15)] bg-black/10">
          <div className="flex items-center gap-3 px-3 py-2">
            <div className="w-8 h-8 rounded-full bg-green-700 flex items-center justify-center text-sm font-bold text-white flex-shrink-0 border border-white/20">
              {user?.username?.[0]?.toUpperCase() || 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-white truncate font-bold">
                {user?.username ? user.username.split(' ')[0] : 'Користувач'}
              </p>
            </div>
            <button onClick={handleLogout} className="text-white/40 hover:text-red-400 transition-colors" title="Вийти">
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>
  );

  return (
      <div className="flex h-screen overflow-hidden bg-app">
        <div className="hidden md:flex md:w-60 lg:w-64 flex-shrink-0 flex-col">
          <Sidebar />
        </div>

        {sidebarOpen && (
            <div className="fixed inset-0 z-[100] md:hidden flex">
              <div className="w-64 flex flex-col">
                <Sidebar />
              </div>
              <div className="flex-1 bg-black/60 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
            </div>
        )}

        <div className="flex-1 flex flex-col overflow-hidden">
          <header className="flex items-center justify-between px-4 md:px-6 py-3 border-b border-[rgba(60,160,72,0.18)] bg-green-950/80 backdrop-blur-sm flex-shrink-0 relative z-[90]">
            <div className="flex items-center gap-4">
              <button className="md:hidden text-white" onClick={() => setSidebarOpen(true)}>
                <Menu size={22} />
              </button>

              <div className="flex items-center gap-3 bg-white/5 px-3 py-1.5 rounded-full border border-white/5">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse shadow-[0_0_8px_rgba(34,197,94,0.6)]" />
                <div className="relative flex items-center">
                  {greenhouses && greenhouses.length > 0 ? (
                      <>
                        <select
                            value={activeId || ''}
                            onChange={(e) => setActiveId(e.target.value)}
                            className="appearance-none bg-transparent pr-6 text-[10px] text-white font-black uppercase tracking-[0.1em] focus:outline-none focus:ring-0 focus:border-none cursor-pointer border-none"
                            style={{ outline: 'none' }}
                        >
                          {greenhouses.map((gh) => (
                              <option key={gh.id} value={gh.id} className="bg-green-950 text-white">
                                {gh.name}
                              </option>
                          ))}
                        </select>
                        <ChevronDown size={12} className="absolute right-0 text-white/40 pointer-events-none" />
                      </>
                  ) : (
                      <span className="text-[10px] text-white/40 font-black uppercase tracking-[0.1em]">
                    {activeGh?.name || 'Пошук об’єктів...'}
                  </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 relative" ref={notificationRef}>
              <button
                  onClick={() => setShowNotifications(!showNotifications)}
                  className={clsx(
                      "relative p-2 rounded-xl transition-all duration-300",
                      showNotifications ? "bg-white text-green-900" : "text-white hover:bg-white/10"
                  )}
              >
                <Bell size={18} />
                {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white rounded-full text-[9px] flex items-center justify-center font-black border-2 border-green-950">
                  {unreadCount}
                </span>
                )}
              </button>

              {showNotifications && (
                  <div className="absolute right-0 top-full mt-3 w-80 bg-green-950/95 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                    <div className="p-4 border-b border-white/5 flex justify-between items-center bg-white/5">
                      <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-white/60">Центр повідомлень</h3>
                      {unreadCount > 0 && (
                          <button
                              onClick={() => markAlertsRead()}
                              className="text-[9px] text-green-400 hover:text-green-300 uppercase font-black tracking-tighter"
                          >
                            Прочитати все
                          </button>
                      )}
                    </div>

                    <div className="max-h-[380px] overflow-y-auto scrollbar-thin">
                      {(!greenhouses || greenhouses.length === 0) ? (
                          <div className="p-10 text-center space-y-4">
                            <div className="w-12 h-12 bg-white/5 rounded-2xl flex items-center justify-center mx-auto border border-white/5">
                              <Bell size={20} className="text-white/10" />
                            </div>
                            <div className="space-y-1">
                              <p className="text-[10px] text-white font-bold uppercase">Тут буде ваша історія</p>
                              <p className="text-[9px] text-white/30 uppercase leading-relaxed">
                                Додайте теплицю в налаштуваннях.
                              </p>
                            </div>
                          </div>
                      ) : (alerts && alerts.length > 0) ? (
                          /* ВИПРАВЛЕНО: Додано перевірку alert && alert.id */
                          alerts.slice(0, 10).map((alert) => {
                            if (!alert || !alert.id) return null;
                            return (
                                <div
                                    key={alert.id}
                                    className={clsx(
                                        "p-4 border-b border-white/5 transition-all",
                                        !alert.is_read ? "bg-white/5 border-l-2 border-l-green-500" : "opacity-40"
                                    )}
                                >
                                  <div className="flex justify-between items-start gap-3">
                                    <p className="text-xs text-white/90 leading-relaxed font-medium">
                                      {alert.message}
                                    </p>
                                    {!alert.is_read && (
                                        <div className="w-1.5 h-1.5 bg-green-500 rounded-full mt-1 flex-shrink-0 animate-pulse" />
                                    )}
                                  </div>
                                  <p className="text-[8px] text-white/20 mt-2 font-mono uppercase tracking-widest">
                                    {alert.created_at ? new Date(alert.created_at).toLocaleString('uk-UA') : '---'}
                                  </p>
                                </div>
                            );
                          })
                      ) : (
                          <div className="p-10 text-center">
                            <p className="text-[9px] text-white/20 uppercase font-black tracking-widest leading-relaxed">
                              Система в нормі.<br/>Поки немає подій для звіту.
                            </p>
                          </div>
                      )}
                    </div>
                  </div>
              )}
            </div>
          </header>

          <main className="flex-1 overflow-y-auto scrollbar-thin pt-4 px-4 md:pt-6 md:px-6 pb-0 bg-[#021508] flex flex-col">
            <div className="max-w-7xl mx-auto w-full flex-1">
              <Outlet />
            </div>
            <Footer />
          </main>
        </div>
      </div>
  );
}
