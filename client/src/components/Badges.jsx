const SEVERITY_STYLES = {
  SEV1: 'bg-red-100 text-red-700 border-red-200',
  SEV2: 'bg-orange-100 text-orange-700 border-orange-200',
  SEV3: 'bg-amber-100 text-amber-800 border-amber-200',
  SEV4: 'bg-slate-100 text-slate-700 border-slate-200',
};

const INCIDENT_STATUS_STYLES = {
  open: 'bg-rose-100 text-rose-700 border-rose-200',
  investigating: 'bg-amber-100 text-amber-800 border-amber-200',
  mitigated: 'bg-sky-100 text-sky-700 border-sky-200',
  resolved: 'bg-emerald-100 text-emerald-700 border-emerald-200',
};

const SERVICE_STATUS_STYLES = {
  operational: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  degraded: 'bg-amber-100 text-amber-800 border-amber-200',
  outage: 'bg-red-100 text-red-700 border-red-200',
  maintenance: 'bg-indigo-100 text-indigo-700 border-indigo-200',
};

const SERVICE_DOT_STYLES = {
  operational: 'bg-emerald-500',
  degraded: 'bg-amber-500',
  outage: 'bg-red-500',
  maintenance: 'bg-indigo-500',
};

export function SeverityBadge({ severity }) {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold tracking-wide ${
        SEVERITY_STYLES[severity] || SEVERITY_STYLES.SEV4
      }`}
    >
      {severity}
    </span>
  );
}

export function IncidentStatusBadge({ status }) {
  const label = status ? status.charAt(0).toUpperCase() + status.slice(1) : 'Unknown';
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
        INCIDENT_STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200'
      }`}
    >
      {label}
    </span>
  );
}

export function ServiceStatusBadge({ status }) {
  const label = status ? status.charAt(0).toUpperCase() + status.slice(1) : 'Unknown';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
        SERVICE_STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200'
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          SERVICE_DOT_STYLES[status] || 'bg-slate-400'
        }`}
      />
      {label}
    </span>
  );
}
