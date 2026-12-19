import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { authApi, incidentsApi, servicesApi } from '../api/client.js';
import { IncidentStatusBadge, SeverityBadge } from '../components/Badges.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { LoadingSpinner } from '../components/LoadingSpinner.jsx';
import { Modal } from '../components/Modal.jsx';
import { extractApiError, formatDateTime } from '../utils/formatters.js';

const INITIAL_FORM = {
  title: '',
  description: '',
  service: '',
  severity: 'SEV2',
  assignedTo: '',
};

export function IncidentsPage() {
  const [incidents, setIncidents] = useState([]);
  const [services, setServices] = useState([]);
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 8, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [searchInput, setSearchInput] = useState('');
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    severity: '',
    service: '',
    sortBy: 'createdAt',
    sortOrder: 'desc',
    page: 1,
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState('');
  const [creating, setCreating] = useState(false);

  // Load lookup lists (services + users) once
  useEffect(() => {
    Promise.all([servicesApi.list(), authApi.listUsers()])
      .then(([svcData, userData]) => {
        setServices(svcData.services);
        setUsers(userData.users);
      })
      .catch((err) => toast.error(extractApiError(err, 'Failed to load filter options.')));
  }, []);

  // Debounce search input before hitting the API
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((prev) =>
        prev.search === searchInput.trim()
          ? prev
          : { ...prev, search: searchInput.trim(), page: 1 }
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadIncidents = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page: filters.page,
        limit: 8,
        sortBy: filters.sortBy,
        sortOrder: filters.sortOrder,
      };
      if (filters.search) params.search = filters.search;
      if (filters.status) params.status = filters.status;
      if (filters.severity) params.severity = filters.severity;
      if (filters.service) params.service = filters.service;

      const data = await incidentsApi.list(params);
      setIncidents(data.incidents);
      setPagination(data.pagination);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to load incidents.'));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadIncidents();
  }, [loadIncidents]);

  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value, page: 1 }));
  };

  const clearFilters = () => {
    setSearchInput('');
    setFilters({
      search: '',
      status: '',
      severity: '',
      service: '',
      sortBy: 'createdAt',
      sortOrder: 'desc',
      page: 1,
    });
  };

  const hasActiveFilters = Boolean(
    filters.search || filters.status || filters.severity || filters.service
  );

  const openCreateModal = () => {
    setForm({ ...INITIAL_FORM, service: services[0]?._id || '' });
    setFormError('');
    setModalOpen(true);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    setFormError('');

    try {
      const payload = {
        title: form.title,
        description: form.description,
        service: form.service,
        severity: form.severity,
        assignedTo: form.assignedTo || null,
      };
      const data = await incidentsApi.create(payload);
      toast.success(`Reported ${data.incident.incidentCode}`);
      setModalOpen(false);
      await loadIncidents();
    } catch (err) {
      setFormError(extractApiError(err));
    } finally {
      setCreating(false);
    }
  };

  const handleExportCsv = () => {
    if (incidents.length === 0) return;

    const escapeCsvCell = (value) => {
      const str = value == null ? '' : String(value);
      return /[",\r\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
    };

    const headers = [
      'incidentCode',
      'title',
      'service',
      'severity',
      'status',
      'assignee',
      'createdAt',
    ];

    const rows = incidents.map((inc) => [
      inc.incidentCode,
      inc.title,
      inc.service?.name || '',
      inc.severity,
      inc.status,
      inc.assignedTo?.name || 'Unassigned',
      inc.createdAt ? new Date(inc.createdAt).toISOString() : '',
    ]);

    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCsvCell).join(','))
      .join('\r\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `opspulse-incidents-page-${pagination.page}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${incidents.length} incident(s) to CSV`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Incidents</h1>
          <p className="mt-1 text-sm text-slate-500">
            Track, triage, investigate, and resolve operational incidents.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={loading || incidents.length === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            disabled={services.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Report Incident
          </button>
        </div>
      </div>

      {/* Filters toolbar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by code, title, or description..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <select
            value={filters.status}
            onChange={(e) => updateFilter('status', e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
          >
            <option value="">All statuses</option>
            <option value="open">Open</option>
            <option value="investigating">Investigating</option>
            <option value="mitigated">Mitigated</option>
            <option value="resolved">Resolved</option>
          </select>

          <select
            value={filters.severity}
            onChange={(e) => updateFilter('severity', e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
          >
            <option value="">All severities</option>
            <option value="SEV1">SEV1 (Critical)</option>
            <option value="SEV2">SEV2 (High)</option>
            <option value="SEV3">SEV3 (Medium)</option>
            <option value="SEV4">SEV4 (Low)</option>
          </select>

          <select
            value={filters.service}
            onChange={(e) => updateFilter('service', e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
          >
            <option value="">All services</option>
            {services.map((svc) => (
              <option key={svc._id} value={svc._id}>
                {svc.name}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Showing <strong className="text-slate-700">{incidents.length}</strong> of{' '}
            <strong className="text-slate-700">{pagination.total}</strong> incident(s)
          </span>
          <div className="flex items-center gap-3">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:text-indigo-700"
              >
                <X className="h-3.5 w-3.5" /> Clear filters
              </button>
            )}
            <select
              value={`${filters.sortBy}:${filters.sortOrder}`}
              onChange={(e) => {
                const [sortBy, sortOrder] = e.target.value.split(':');
                setFilters((prev) => ({ ...prev, sortBy, sortOrder, page: 1 }));
              }}
              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-600 outline-none"
            >
              <option value="createdAt:desc">Newest first</option>
              <option value="createdAt:asc">Oldest first</option>
              <option value="severity:asc">Highest severity</option>
              <option value="updatedAt:desc">Recently updated</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <LoadingSpinner label="Loading incidents..." />
      ) : incidents.length === 0 ? (
        <EmptyState
          icon={AlertTriangle}
          title={hasActiveFilters ? 'No matching incidents' : 'No incidents yet'}
          description={
            hasActiveFilters
              ? 'Try adjusting or clearing your filters.'
              : 'Report your first incident to start tracking resolution progress.'
          }
          action={
            hasActiveFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Clear filters
              </button>
            ) : (
              <button
                type="button"
                onClick={openCreateModal}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Report Incident
              </button>
            )
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Code</th>
                  <th className="px-5 py-3 font-semibold">Incident</th>
                  <th className="px-5 py-3 font-semibold">Service</th>
                  <th className="px-5 py-3 font-semibold">Severity</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold">Assignee</th>
                  <th className="px-5 py-3 font-semibold">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {incidents.map((inc) => (
                  <tr key={inc._id} className="transition hover:bg-slate-50">
                    <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs font-semibold text-indigo-600">
                      <Link to={`/incidents/${inc._id}`} className="hover:underline">
                        {inc.incidentCode}
                      </Link>
                    </td>
                    <td className="max-w-sm px-5 py-3.5">
                      <Link
                        to={`/incidents/${inc._id}`}
                        className="block truncate font-semibold text-slate-900 hover:text-indigo-600"
                      >
                        {inc.title}
                      </Link>
                      <p className="truncate text-xs text-slate-500">{inc.description}</p>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-slate-600">
                      {inc.service?.name || '—'}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5">
                      <SeverityBadge severity={inc.severity} />
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5">
                      <IncidentStatusBadge status={inc.status} />
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-600">
                      {inc.assignedTo?.name || 'Unassigned'}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-500">
                      {formatDateTime(inc.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-5 py-3">
              <span className="text-xs text-slate-600">
                Page <strong>{pagination.page}</strong> of{' '}
                <strong>{pagination.totalPages}</strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setFilters((p) => ({ ...p, page: p.page - 1 }))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> Prev
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setFilters((p) => ({ ...p, page: p.page + 1 }))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Report Incident Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Report New Incident"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {formError}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Title
            </label>
            <input
              required
              minLength={4}
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g. Payment gateway timing out on checkout"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Affected Service
              </label>
              <select
                required
                value={form.service}
                onChange={(e) => setForm((p) => ({ ...p, service: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
              >
                {services.map((svc) => (
                  <option key={svc._id} value={svc._id}>
                    {svc.name} ({svc.environment})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Severity
              </label>
              <select
                value={form.severity}
                onChange={(e) => setForm((p) => ({ ...p, severity: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
              >
                <option value="SEV1">SEV1 — Critical outage</option>
                <option value="SEV2">SEV2 — Major degradation</option>
                <option value="SEV3">SEV3 — Minor issue</option>
                <option value="SEV4">SEV4 — Cosmetic / low</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Assign to (optional)
            </label>
            <select
              value={form.assignedTo}
              onChange={(e) => setForm((p) => ({ ...p, assignedTo: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
            >
              <option value="">Unassigned</option>
              {users.map((u) => (
                <option key={u._id} value={u._id}>
                  {u.name} ({u.email})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Description &amp; Impact
            </label>
            <textarea
              required
              minLength={10}
              rows={4}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Describe what users are experiencing, error codes, and scope..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {creating ? 'Reporting...' : 'Report Incident'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
