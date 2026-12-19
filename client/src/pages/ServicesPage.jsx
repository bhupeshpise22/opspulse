import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Pencil, Plus, Server, Trash2 } from 'lucide-react';
import { servicesApi } from '../api/client.js';
import { ServiceStatusBadge } from '../components/Badges.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { LoadingSpinner } from '../components/LoadingSpinner.jsx';
import { Modal } from '../components/Modal.jsx';
import { extractApiError } from '../utils/formatters.js';

const INITIAL_FORM = {
  name: '',
  ownerTeam: '',
  environment: 'production',
  status: 'operational',
  description: '',
};

export function ServicesPage() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const loadServices = async () => {
    setLoading(true);
    try {
      const data = await servicesApi.list();
      setServices(data.services);
    } catch (err) {
      toast.error(extractApiError(err, 'Could not load services.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadServices();
  }, []);

  const openCreateModal = () => {
    setEditing(null);
    setForm(INITIAL_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (svc) => {
    setEditing(svc);
    setForm({
      name: svc.name,
      ownerTeam: svc.ownerTeam,
      environment: svc.environment,
      status: svc.status,
      description: svc.description || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError('');

    try {
      if (editing) {
        await servicesApi.update(editing._id, form);
        toast.success(`Updated ${form.name}`);
      } else {
        await servicesApi.create(form);
        toast.success(`Created ${form.name}`);
      }
      setModalOpen(false);
      await loadServices();
    } catch (err) {
      setFormError(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (svc) => {
    if (!window.confirm(`Delete service "${svc.name}"?`)) return;
    try {
      await servicesApi.remove(svc._id);
      toast.success(`Deleted ${svc.name}`);
      await loadServices();
    } catch (err) {
      toast.error(extractApiError(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Service Catalog
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Status updates automatically from active SEV1/SEV2 incidents (unless set to maintenance).
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          Add Service
        </button>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading services..." />
      ) : services.length === 0 ? (
        <EmptyState
          icon={Server}
          title="No services registered"
          description="Add your first microservice or API so you can track incidents against it."
          action={
            <button
              type="button"
              onClick={openCreateModal}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Add Service
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {services.map((svc) => (
            <div
              key={svc._id}
              className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">{svc.name}</h3>
                  <p className="mt-0.5 text-xs font-medium text-slate-500">
                    {svc.ownerTeam} • <span className="capitalize">{svc.environment}</span>
                  </p>
                </div>
                <ServiceStatusBadge status={svc.status} />
              </div>

              <p className="mt-3 flex-1 text-sm text-slate-600">
                {svc.description || 'No description provided.'}
              </p>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5">
                <div className="flex items-center gap-3 text-xs text-slate-500">
                  <span>
                    <strong className="text-slate-800">{svc.activeIncidents || 0}</strong> active
                  </span>
                  <span>
                    <strong className="text-slate-800">{svc.totalIncidents || 0}</strong> total
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditModal(svc)}
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-indigo-600"
                    title="Edit service"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(svc)}
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                    title="Delete service"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'Add Service'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {formError}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Service name
            </label>
            <input
              required
              minLength={2}
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g. Auth API"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Owner team
              </label>
              <input
                required
                minLength={2}
                value={form.ownerTeam}
                onChange={(e) => setForm((p) => ({ ...p, ownerTeam: e.target.value }))}
                placeholder="e.g. Platform"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Environment
              </label>
              <select
                value={form.environment}
                onChange={(e) => setForm((p) => ({ ...p, environment: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="production">Production</option>
                <option value="staging">Staging</option>
                <option value="development">Development</option>
              </select>
            </div>
          </div>

          {editing && (
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Health override
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="operational">Auto (re-sync from incidents)</option>
                <option value="maintenance">Maintenance (manual lock)</option>
              </select>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Description
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="What does this service handle?"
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
              disabled={saving}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Service'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
