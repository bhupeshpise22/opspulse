import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileText,
  MessageSquare,
  Send,
  Trash2,
} from 'lucide-react';
import { authApi, incidentsApi } from '../api/client.js';
import {
  IncidentStatusBadge,
  ServiceStatusBadge,
  SeverityBadge,
} from '../components/Badges.jsx';
import { LoadingSpinner } from '../components/LoadingSpinner.jsx';
import { extractApiError, formatDateTime } from '../utils/formatters.js';

export function IncidentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [incident, setIncident] = useState(null);
  const [updates, setUpdates] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Workflow update form
  const [workflow, setWorkflow] = useState({
    status: 'open',
    severity: 'SEV3',
    assignedTo: '',
    rootCause: '',
    resolutionSummary: '',
    statusNote: '',
  });
  const [savingWorkflow, setSavingWorkflow] = useState(false);

  // Timeline comment form
  const [comment, setComment] = useState('');
  const [commentType, setCommentType] = useState('comment');
  const [postingComment, setPostingComment] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [detail, userData] = await Promise.all([
        incidentsApi.get(id),
        authApi.listUsers(),
      ]);
      const inc = detail.incident;
      setIncident(inc);
      setUpdates(detail.updates);
      setUsers(userData.users);
      setWorkflow({
        status: inc.status,
        severity: inc.severity,
        assignedTo: inc.assignedTo?._id || '',
        rootCause: inc.rootCause || '',
        resolutionSummary: inc.resolutionSummary || '',
        statusNote: '',
      });
    } catch (err) {
      setError(extractApiError(err, 'Failed to load incident details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleSaveWorkflow = async (e) => {
    e.preventDefault();

    if (workflow.status === 'resolved' && !workflow.resolutionSummary.trim()) {
      toast.error('Please enter a resolution summary before marking as resolved.');
      return;
    }

    setSavingWorkflow(true);
    try {
      await incidentsApi.update(id, {
        status: workflow.status,
        severity: workflow.severity,
        assignedTo: workflow.assignedTo || null,
        rootCause: workflow.rootCause,
        resolutionSummary: workflow.resolutionSummary,
        statusNote: workflow.statusNote,
      });
      toast.success('Incident updated');
      await loadDetail();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setSavingWorkflow(false);
    }
  };

  const handleAddUpdate = async (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setPostingComment(true);
    try {
      await incidentsApi.addUpdate(id, {
        message: comment.trim(),
        type: commentType,
      });
      setComment('');
      toast.success('Timeline updated');
      await loadDetail();
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setPostingComment(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Permanently delete ${incident.incidentCode}?`)) return;
    try {
      await incidentsApi.remove(id);
      toast.success(`Deleted ${incident.incidentCode}`);
      navigate('/incidents');
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  if (loading) return <LoadingSpinner label="Loading incident..." />;

  if (error || !incident) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
        <p className="text-sm font-medium text-red-700">{error || 'Incident not found.'}</p>
        <Link
          to="/incidents"
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          <ArrowLeft className="h-4 w-4" /> Back to incidents
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/incidents"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" /> Back to incidents
        </Link>
        <button
          type="button"
          onClick={handleDelete}
          className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50"
        >
          <Trash2 className="h-3.5 w-3.5" /> Delete Incident
        </button>
      </div>

      {/* Header card */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-mono text-sm font-bold text-indigo-600">
            {incident.incidentCode}
          </span>
          <SeverityBadge severity={incident.severity} />
          <IncidentStatusBadge status={incident.status} />
          {incident.service && <ServiceStatusBadge status={incident.service.status} />}
        </div>

        <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
          {incident.title}
        </h1>
        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">
          {incident.description}
        </p>

        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 text-xs text-slate-500 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <span className="block font-semibold uppercase tracking-wide text-slate-400">
              Service
            </span>
            <span className="mt-0.5 block text-sm font-medium text-slate-800">
              {incident.service?.name || '—'}{' '}
              {incident.service?.environment && (
                <span className="text-xs font-normal text-slate-500">
                  ({incident.service.environment})
                </span>
              )}
            </span>
          </div>
          <div>
            <span className="block font-semibold uppercase tracking-wide text-slate-400">
              Reported by
            </span>
            <span className="mt-0.5 block text-sm font-medium text-slate-800">
              {incident.reportedBy?.name || '—'}
            </span>
          </div>
          <div>
            <span className="block font-semibold uppercase tracking-wide text-slate-400">
              Started
            </span>
            <span className="mt-0.5 flex items-center gap-1 text-sm font-medium text-slate-800">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              {formatDateTime(incident.startedAt)}
            </span>
          </div>
          <div>
            <span className="block font-semibold uppercase tracking-wide text-slate-400">
              Resolved
            </span>
            <span className="mt-0.5 flex items-center gap-1 text-sm font-medium text-slate-800">
              <CheckCircle2
                className={`h-3.5 w-3.5 ${
                  incident.resolvedAt ? 'text-emerald-500' : 'text-slate-300'
                }`}
              />
              {incident.resolvedAt ? formatDateTime(incident.resolvedAt) : 'Active'}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Timeline column */}
        <div className="space-y-4 lg:col-span-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="text-base font-semibold text-slate-900">Incident Timeline</h2>
            <p className="mb-5 text-xs text-slate-500">
              Chronological status changes, investigation notes, and postmortem findings.
            </p>

            <ol className="relative space-y-5 border-l-2 border-slate-200 pl-6">
              {updates.map((u) => {
                const isStatus = u.type === 'status_change';
                const isPostmortem = u.type === 'postmortem';
                return (
                  <li key={u._id} className="relative">
                    <span
                      className={`absolute -left-[31px] top-1 flex h-4 w-4 items-center justify-center rounded-full ring-4 ring-white ${
                        isStatus
                          ? 'bg-indigo-600'
                          : isPostmortem
                          ? 'bg-emerald-600'
                          : 'bg-slate-400'
                      }`}
                    />
                    <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-800">
                          {u.author?.name || 'System'}
                          {isPostmortem && (
                            <span className="ml-2 inline-flex items-center gap-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-emerald-700">
                              <FileText className="h-3 w-3" /> Postmortem
                            </span>
                          )}
                          {isStatus && u.newStatus && (
                            <span className="ml-2 inline-flex items-center gap-1 rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-indigo-700">
                              → {u.newStatus}
                            </span>
                          )}
                        </span>
                        <span className="text-slate-400">{formatDateTime(u.createdAt)}</span>
                      </div>
                      <p className="mt-1.5 whitespace-pre-line text-sm text-slate-700">
                        {u.message}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>

            {/* Add Update form */}
            <form onSubmit={handleAddUpdate} className="mt-6 border-t border-slate-200 pt-5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <MessageSquare className="h-3.5 w-3.5" /> Add Timeline Update
                </label>
                <select
                  value={commentType}
                  onChange={(e) => setCommentType(e.target.value)}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 outline-none"
                >
                  <option value="comment">Investigation note</option>
                  <option value="postmortem">Postmortem learning</option>
                </select>
              </div>
              <textarea
                rows={3}
                required
                minLength={2}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share investigation findings, mitigation steps, or follow-up actions..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />
              <div className="mt-2.5 flex justify-end">
                <button
                  type="submit"
                  disabled={postingComment || !comment.trim()}
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {postingComment ? 'Posting...' : 'Post Update'}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Workflow & Postmortem sidebar */}
        <div className="space-y-4">
          <form
            onSubmit={handleSaveWorkflow}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
          >
            <h2 className="text-base font-semibold text-slate-900">
              Status &amp; Postmortem
            </h2>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Status
              </label>
              <select
                value={workflow.status}
                onChange={(e) => setWorkflow((p) => ({ ...p, status: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
              >
                <option value="open">Open</option>
                <option value="investigating">Investigating</option>
                <option value="mitigated">Mitigated</option>
                <option value="resolved">Resolved</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Severity
              </label>
              <select
                value={workflow.severity}
                onChange={(e) => setWorkflow((p) => ({ ...p, severity: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
              >
                <option value="SEV1">SEV1 — Critical</option>
                <option value="SEV2">SEV2 — High</option>
                <option value="SEV3">SEV3 — Medium</option>
                <option value="SEV4">SEV4 — Low</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Assignee
              </label>
              <select
                value={workflow.assignedTo}
                onChange={(e) => setWorkflow((p) => ({ ...p, assignedTo: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
              >
                <option value="">Unassigned</option>
                {users.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Root Cause
              </label>
              <textarea
                rows={3}
                value={workflow.rootCause}
                onChange={(e) => setWorkflow((p) => ({ ...p, rootCause: e.target.value }))}
                placeholder="What caused this incident?"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Resolution Summary{' '}
                {workflow.status === 'resolved' && (
                  <span className="text-red-500">*</span>
                )}
              </label>
              <textarea
                rows={3}
                required={workflow.status === 'resolved'}
                value={workflow.resolutionSummary}
                onChange={(e) =>
                  setWorkflow((p) => ({ ...p, resolutionSummary: e.target.value }))
                }
                placeholder="Required when marking as resolved..."
                className={`w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-indigo-500 ${
                  workflow.status === 'resolved' && !workflow.resolutionSummary.trim()
                    ? 'border-amber-400 bg-amber-50/40'
                    : 'border-slate-300'
                }`}
              />
            </div>

            {workflow.status !== incident.status && (
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Status change note (optional)
                </label>
                <input
                  value={workflow.statusNote}
                  onChange={(e) => setWorkflow((p) => ({ ...p, statusNote: e.target.value }))}
                  placeholder="Logged automatically on timeline..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={savingWorkflow}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {savingWorkflow ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
