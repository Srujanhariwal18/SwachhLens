import { enablePush } from '@/lib/push';
import React,{ useState,useRef,useEffect } from 'react';
import { useQuery,useMutation,useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/AuthProvider';
import { getNotifications,markNotificationRead,markAllNotificationsRead } from '@/lib/api';
import { Bell,Check,CheckCheck,Clock,Sparkles } from 'lucide-react';
import { formatDate } from '@/lib/utils';
import { SystemNotification } from '@/types';

export const NotificationBell: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const { isSignedIn } = useAuth();

  const { data: notifications = [] } = useQuery<SystemNotification[]>({
    queryKey: ['notifications'],
    queryFn: getNotifications,
    enabled: isSignedIn,
    refetchInterval: isSignedIn ? 60000 : false,
    retry: false,
  });

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const markReadMutation = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  // Close on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isOpen]);

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => { setIsOpen(!isOpen); if (!isOpen) void enablePush().catch(() => {}); }}
        className="relative p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary/70 transition-all focus:outline-hidden focus:ring-2 focus:ring-primary/40 cursor-pointer"
        aria-label="View notifications"
        title="In-App Notifications"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-bold text-white shadow-xs animate-pulse">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-border bg-card shadow-2xl p-4 z-50 animate-in fade-in zoom-in-95 duration-150">
          <div className="flex items-center justify-between pb-3 border-b border-border/80">
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-foreground">Operational Alerts</span>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-mono font-bold">
                  {unreadCount} new
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllMutation.mutate()}
                className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer flex items-center gap-1"
              >
                <CheckCheck className="w-3.5 h-3.5" /> Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-border/60 py-1">
            {notifications.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground">
                <Sparkles className="w-6 h-6 mx-auto mb-2 opacity-40 text-primary" />
                No new notifications. Everything is up to date.
              </div>
            ) : (
              notifications.map((item) => (
                <div
                  key={item.id}
                  className={`py-3 px-2 rounded-xl transition-colors flex items-start justify-between gap-3 ${
                    item.is_read ? 'opacity-70 hover:bg-secondary/40' : 'bg-primary/5 hover:bg-primary/10'
                  }`}
                >
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-foreground leading-snug">{item.title}</p>
                    <p className="text-xs text-muted-foreground leading-relaxed">{item.message}</p>
                    <div className="flex items-center gap-1 text-[10px] text-muted-foreground/80 font-mono">
                      <Clock className="w-3 h-3" />
                      <span>{formatDate(item.created_at)}</span>
                    </div>
                  </div>
                  {!item.is_read && (
                    <button
                      type="button"
                      onClick={() => markReadMutation.mutate(item.id)}
                      className="p-1 rounded-lg text-muted-foreground hover:text-emerald-600 hover:bg-secondary transition-colors cursor-pointer shrink-0"
                      title="Mark as read"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

