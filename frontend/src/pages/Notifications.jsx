import { formatDistanceToNow, parseISO } from 'date-fns';
import { useNotifications } from '../hooks/useNotifications';
import LoadingSpinner from '../components/LoadingSpinner';

const typeIcons = {
  request_received: '📥',
  request_accepted: '✅',
  request_denied: '❌',
  request_cancelled: '🔔',
};

export default function Notifications() {
  const { notifications, unreadCount, markRead, markAllRead, loading } = useNotifications();

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Notifications</h1>
          {unreadCount > 0 && (
            <p className="text-sm text-slate-500 mt-0.5">
              {unreadCount} unread
            </p>
          )}
        </div>
        {unreadCount > 0 && (
          <button
            onClick={markAllRead}
            className="text-sm text-indigo-600 hover:text-indigo-700 font-medium"
          >
            Mark all as read
          </button>
        )}
      </div>

      {loading && notifications.length === 0 && (
        <div className="flex justify-center py-12">
          <LoadingSpinner text="Loading notifications…" />
        </div>
      )}

      {!loading && notifications.length === 0 && (
        <div className="card p-12 text-center">
          <p className="text-4xl mb-3">🎉</p>
          <p className="text-slate-600 font-medium mb-1">You're all caught up!</p>
          <p className="text-slate-400 text-sm">New notifications will appear here.</p>
        </div>
      )}

      {notifications.length > 0 && (
        <div className="space-y-2">
          {notifications.map((notif) => (
            <button
              key={notif.id}
              onClick={() => !notif.read && markRead(notif.id)}
              className={`w-full text-left card p-4 transition-all hover:shadow-md ${
                !notif.read ? 'border-l-4 border-l-indigo-500' : ''
              }`}
            >
              <div className="flex items-start gap-3">
                <span className="text-xl flex-shrink-0 mt-0.5">
                  {typeIcons[notif.type] || '🔔'}
                </span>
                <div className="flex-1 min-w-0">
                  <p className={`text-sm leading-relaxed ${notif.read ? 'text-slate-500' : 'text-slate-900 font-medium'}`}>
                    {notif.message}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    {formatDistanceToNow(parseISO(notif.created_at), { addSuffix: true })}
                  </p>
                </div>
                {!notif.read && (
                  <span className="w-2 h-2 rounded-full bg-indigo-500 flex-shrink-0 mt-1.5" />
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
