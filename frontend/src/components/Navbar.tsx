import { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTheme } from '../hooks/useTheme';
import { useAuthRole } from '../hooks/useAuthRole';
import { useBoardInteraction } from '../hooks/useBoardInteraction';
import { Sun, Moon, User, ShieldCheck, Truck, RefreshCw, ListFilter, Bell, Settings, Check, LogOut, KeyRound } from 'lucide-react';
import { api, AppNotification } from '../lib/api';

export function Navbar() {
  const { theme, toggleTheme } = useTheme();
  const { role, logout, userName } = useAuthRole();
  const { setIsKeyboardListOpen } = useBoardInteraction();
  const location = useLocation();

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [showNotifications, setShowNotifications] = useState<boolean>(false);
  const notifRef = useRef<HTMLDivElement>(null);

  const fetchNotifs = async () => {
    try {
      const data = await api.getNotifications();
      setNotifications(data.notifications);
      setUnreadCount(data.unread_count);
    } catch {
      // Ignore background notification fetch errors
    }
  };

  useEffect(() => {
    fetchNotifs();
    const interval = setInterval(fetchNotifs, 15000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
    };
    if (showNotifications) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [showNotifications]);

  const handleMarkAsRead = async (id: string) => {
    await api.markNotificationRead(id);
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
  };

  const handleMarkAllRead = async () => {
    await api.markAllNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
  };

  const handleResetData = () => {
    api.resetDemoData();
  };

  return (
    <header className="sticky top-4 z-30 max-w-6xl mx-auto px-4 pointer-events-auto transition-all">
      <div className="w-full rounded-full p-1 bg-white/[0.035] border border-white/[0.08] shadow-[0_20px_50px_rgba(0,0,0,0.45)] ring-1 ring-white/[0.05]">
        <div className="w-full glass-panel rounded-full px-4 sm:px-6 h-13 flex items-center justify-between gap-4 border-0">
          {/* Left-aligned brand */}
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="flex items-center gap-2.5 group focus-visible:ring-2 focus-visible:ring-accent rounded-full"
            >
              <div className="w-8 h-8 rounded-full bg-accent/20 border border-accent/40 flex items-center justify-center text-accent group-hover:scale-105 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] shadow-inner">
                <span className="w-2.5 h-2.5 rounded-sm bg-accent rotate-45" />
              </div>
              <div className="flex flex-col">
                <span className="font-headline font-bold text-xs tracking-headline text-ink leading-tight">
                  Public Waste Monitoring
                </span>
                <span className="text-[10px] text-muted tracking-tight hidden sm:inline">
                  Municipal Control Board
                </span>
              </div>
            </Link>
          </div>

          {/* Navigation Links with Floating Pill Styling */}
          <nav className="hidden md:flex items-center gap-1 text-xs font-semibold">
            <Link
              to="/"
              className={`px-3.5 py-1.5 rounded-full transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                location.pathname === '/'
                  ? 'btn-accent font-bold shadow-md scale-[1.02]'
                  : 'text-muted hover:text-ink hover:bg-glass'
              }`}
            >
              Overview
            </Link>
            <Link
              to="/report"
              className={`px-3.5 py-1.5 rounded-full transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                location.pathname === '/report'
                  ? 'btn-accent font-bold shadow-md scale-[1.02]'
                  : 'text-muted hover:text-ink hover:bg-glass'
              }`}
            >
              Report bin
            </Link>

            {/* Privileged Operational Routes (Visible strictly to authenticated staff) */}
            {(role === 'driver' || role === 'admin') && (
              <Link
                to="/driver"
                className={`px-3.5 py-1.5 rounded-full transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] flex items-center gap-1.5 ${
                  location.pathname === '/driver'
                    ? 'bg-state-assigned text-[#06140f] font-bold shadow-md scale-[1.02]'
                    : 'text-muted hover:text-state-assigned hover:bg-state-assigned/10'
                }`}
              >
                <Truck className="w-3.5 h-3.5" />
                <span>Driver route</span>
              </Link>
            )}

            {(role === 'supervisor' || role === 'admin') && (
              <Link
                to="/supervisor"
                className={`px-3.5 py-1.5 rounded-full transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] flex items-center gap-1.5 ${
                  location.pathname === '/supervisor'
                    ? 'bg-state-verified text-[#06140f] font-bold shadow-md scale-[1.02]'
                    : 'text-muted hover:text-state-verified hover:bg-state-verified/10'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Supervisor audit</span>
              </Link>
            )}

            {role === 'admin' && (
              <Link
                to="/admin"
                className={`px-3.5 py-1.5 rounded-full transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] flex items-center gap-1.5 ${
                  location.pathname === '/admin'
                    ? 'bg-state-reported text-[#06140f] font-bold shadow-md scale-[1.02]'
                    : 'text-muted hover:text-state-reported hover:bg-state-reported/10'
                }`}
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Admin</span>
              </Link>
            )}
          </nav>

          {/* Right side controls: Staff Authentication Portal / Active Staff Badge */}
          <div className="flex items-center gap-2">
            {role === 'citizen' ? (
              /* Public View: Clean Staff Portal Login CTA (Privileged roles removed from public navbar) */
              <Link
                to="/sign-in"
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full glass-panel hover:border-accent text-xs font-semibold text-ink hover:text-accent transition-all duration-300 shadow-sm border border-white/[0.08] group"
                title="Staff Portal (Driver, Supervisor, Admin)"
              >
                <KeyRound className="w-3.5 h-3.5 text-accent transition-transform duration-300 group-hover:rotate-12" />
                <span>Staff Login</span>
              </Link>
            ) : (
              /* Authenticated Staff View: Active Operational Session Badge + Exit/Sign Out */
              <div className="flex items-center gap-1.5 p-1 rounded-full glass-panel border border-white/[0.08] shadow-sm">
                <div
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                    role === 'driver'
                      ? 'bg-state-assigned/15 text-state-assigned border border-state-assigned/30'
                      : role === 'supervisor'
                      ? 'bg-state-verified/15 text-state-verified border border-state-verified/30'
                      : 'bg-state-reported/15 text-state-reported border border-state-reported/30'
                  }`}
                  title={`Active staff session: ${userName} (${role})`}
                >
                  {role === 'driver' && <Truck className="w-3.5 h-3.5" />}
                  {role === 'supervisor' && <ShieldCheck className="w-3.5 h-3.5" />}
                  {role === 'admin' && <Settings className="w-3.5 h-3.5" />}
                  <span className="capitalize">{role}:</span>
                  <span className="font-normal text-ink text-[11px] max-w-[120px] truncate hidden sm:inline">
                    {userName}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    logout();
                    window.location.href = '/';
                  }}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs text-muted hover:text-state-reported hover:bg-state-reported/10 transition-colors"
                  title="Sign out of staff session"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </div>
            )}

            {/* Notification Bell with Dropdown Popover */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => {
                  setShowNotifications((v) => !v);
                  if (!showNotifications) fetchNotifs();
                }}
                aria-label="View notifications"
                title="Notifications & Alerts"
                className="relative p-2 rounded-full glass-card text-muted hover:text-ink transition-colors"
              >
                <Bell className="w-3.5 h-3.5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-0.5 rounded-full bg-state-reported text-[9px] font-bold text-white flex items-center justify-center animate-pulse">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {/* Glassmorphism Notification Dropdown */}
              {showNotifications && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 p-4 rounded-2xl glass-panel border border-line shadow-2xl z-50 space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-line">
                    <div className="flex items-center gap-2">
                      <span className="font-headline font-bold text-sm text-ink">Notifications</span>
                      {unreadCount > 0 && (
                        <span className="px-2 py-0.5 text-[10px] font-mono font-bold rounded-full bg-accent/20 text-accent">
                          {unreadCount} unread
                        </span>
                      )}
                    </div>
                    {unreadCount > 0 && (
                      <button
                        onClick={handleMarkAllRead}
                        className="text-[11px] text-accent hover:underline font-medium flex items-center gap-1"
                      >
                        <Check className="w-3 h-3" />
                        <span>Mark all read</span>
                      </button>
                    )}
                  </div>

                  <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-muted">
                        No notifications right now.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          onClick={() => !n.is_read && handleMarkAsRead(n.id)}
                          className={`p-2.5 rounded-xl text-xs transition-colors cursor-pointer border ${
                            n.is_read
                              ? 'border-line/40 bg-bg/40 text-muted'
                              : 'border-accent/40 bg-accent/10 text-ink shadow-sm'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-semibold text-ink line-clamp-1">{n.title}</span>
                            {!n.is_read && (
                              <span className="w-2 h-2 rounded-full bg-accent shrink-0 mt-1" />
                            )}
                          </div>
                          <p className="text-[11px] text-muted mt-0.5 line-clamp-2">{n.message}</p>
                          <span className="text-[9px] font-mono text-muted/70 block mt-1">
                            {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Theme toggle */}
            <button
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
              className="p-2 rounded-full glass-card text-muted hover:text-ink transition-colors"
            >
              {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5 text-accent" />}
            </button>

            {/* Accessible 3D Board Objects Drawer Button */}
            <button
              onClick={() => setIsKeyboardListOpen(true)}
              aria-label="Accessible 3D board controls"
              title="Open accessible control list of bins, trucks and depot"
              className="p-2 rounded-full glass-card text-muted hover:text-ink transition-colors"
            >
              <ListFilter className="w-3.5 h-3.5" />
            </button>

            {/* Reset demo data */}
            <button
              onClick={handleResetData}
              aria-label="Reset test records"
              title="Reset test records"
              className="hidden lg:flex p-2 rounded-full glass-card text-muted hover:text-ink transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
