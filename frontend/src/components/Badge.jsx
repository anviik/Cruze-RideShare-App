const styles = {
  // Request statuses
  pending:   'bg-amber-100 text-amber-700 border border-amber-200',
  accepted:  'bg-emerald-100 text-emerald-700 border border-emerald-200',
  denied:    'bg-red-100 text-red-700 border border-red-200',
  cancelled: 'bg-slate-100 text-slate-500 border border-slate-200',
  // Trip statuses
  open:      'bg-indigo-100 text-indigo-700 border border-indigo-200',
  closed:    'bg-slate-100 text-slate-500 border border-slate-200',
  driver:    'bg-purple-100 text-purple-700 border border-purple-200',
  rider:     'bg-sky-100 text-sky-700 border border-sky-200',
};

const labels = {
  pending: 'Pending',
  accepted: 'Accepted',
  denied: 'Denied',
  cancelled: 'Cancelled',
  open: 'Open',
  closed: 'Closed',
  driver: 'Driver',
  rider: 'Rider',
};

export default function Badge({ status, className = '' }) {
  const style = styles[status] || 'bg-slate-100 text-slate-600';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${style} ${className}`}>
      {labels[status] || status}
    </span>
  );
}
