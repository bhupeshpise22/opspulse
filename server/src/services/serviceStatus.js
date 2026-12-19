import { Incident } from '../models/Incident.js';
import { Service } from '../models/Service.js';

// Automatically derives service health from its currently unresolved incidents.
// Preserves manual "maintenance" status so operators aren't overridden unexpectedly.
export async function syncServiceStatus(serviceId) {
  const service = await Service.findById(serviceId);
  if (!service || service.status === 'maintenance') {
    return service;
  }

  const activeIncidents = await Incident.find({
    service: serviceId,
    status: { $in: ['open', 'investigating', 'mitigated'] },
  }).select('severity status');

  let nextStatus = 'operational';

  const hasCriticalOutage = activeIncidents.some(
    (inc) => inc.severity === 'SEV1' && inc.status !== 'mitigated'
  );
  const hasDegradedIncident = activeIncidents.some(
    (inc) =>
      inc.severity === 'SEV1' ||
      inc.severity === 'SEV2'
  );

  if (hasCriticalOutage) {
    nextStatus = 'outage';
  } else if (hasDegradedIncident) {
    nextStatus = 'degraded';
  }

  if (service.status !== nextStatus) {
    service.status = nextStatus;
    await service.save();
  }

  return service;
}
