import { Incident } from '../models/Incident.js';
import { IncidentUpdate } from '../models/IncidentUpdate.js';
import { Service } from '../models/Service.js';
import { User } from '../models/User.js';
import { getNextSequence } from '../models/Counter.js';
import { syncServiceStatus } from '../services/serviceStatus.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function escapeRegex(input) {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formatIncidentCode(seq) {
  return `INC-${String(seq).padStart(3, '0')}`;
}

export const listIncidents = asyncHandler(async (req, res) => {
  const { search, status, severity, service, page, limit, sortBy, sortOrder } =
    req.query;

  const filter = {};
  if (status) filter.status = status;
  if (severity) filter.severity = severity;
  if (service) filter.service = service;

  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { title: regex },
      { description: regex },
      { incidentCode: regex },
    ];
  }

  const direction = sortOrder === 'asc' ? 1 : -1;
  const sort =
    sortBy === 'severity'
      ? { severity: direction, createdAt: -1 }
      : { [sortBy]: direction };

  const skip = (page - 1) * limit;

  const [incidents, total] = await Promise.all([
    Incident.find(filter)
      .populate('service', 'name environment status')
      .populate('reportedBy', 'name email')
      .populate('assignedTo', 'name email')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Incident.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: {
      incidents,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    },
  });
});

export const getIncident = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id)
    .populate('service', 'name environment status ownerTeam')
    .populate('reportedBy', 'name email')
    .populate('assignedTo', 'name email');

  if (!incident) {
    throw new AppError('Incident not found.', 404);
  }

  const updates = await IncidentUpdate.find({ incident: incident._id })
    .populate('author', 'name email role')
    .sort({ createdAt: 1 })
    .lean();

  res.json({
    success: true,
    data: { incident, updates },
  });
});

export const createIncident = asyncHandler(async (req, res) => {
  const { title, description, service: serviceId, severity, assignedTo, startedAt } =
    req.body;

  const serviceExists = await Service.findById(serviceId);
  if (!serviceExists) {
    throw new AppError('Selected service does not exist.', 404);
  }

  if (assignedTo) {
    const assignee = await User.findById(assignedTo);
    if (!assignee) {
      throw new AppError('Assigned user does not exist.', 404);
    }
  }

  const seq = await getNextSequence('incident');
  const incidentCode = formatIncidentCode(seq);

  const incident = await Incident.create({
    incidentCode,
    title,
    description,
    service: serviceId,
    severity,
    reportedBy: req.user._id,
    assignedTo: assignedTo || null,
    startedAt: startedAt ? new Date(startedAt) : new Date(),
  });

  await IncidentUpdate.create({
    incident: incident._id,
    author: req.user._id,
    type: 'status_change',
    previousStatus: null,
    newStatus: 'open',
    message: `Incident ${incidentCode} reported with severity ${severity}.`,
  });

  await syncServiceStatus(serviceId);

  const populated = await Incident.findById(incident._id)
    .populate('service', 'name environment status ownerTeam')
    .populate('reportedBy', 'name email')
    .populate('assignedTo', 'name email');

  res.status(201).json({
    success: true,
    data: { incident: populated },
  });
});

export const updateIncident = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new AppError('Incident not found.', 404);
  }

  const previousServiceId = String(incident.service);
  const previousStatus = incident.status;
  const { statusNote, ...fields } = req.body;

  if (fields.service && String(fields.service) !== previousServiceId) {
    const newService = await Service.findById(fields.service);
    if (!newService) {
      throw new AppError('Selected service does not exist.', 404);
    }
  }

  if (fields.assignedTo) {
    const assignee = await User.findById(fields.assignedTo);
    if (!assignee) {
      throw new AppError('Assigned user does not exist.', 404);
    }
  }

  // Business rule: resolving an incident requires a documented resolution summary.
  const nextStatus = fields.status ?? previousStatus;
  const nextResolutionSummary =
    fields.resolutionSummary !== undefined
      ? fields.resolutionSummary
      : incident.resolutionSummary;

  if (nextStatus === 'resolved' && (!nextResolutionSummary || !nextResolutionSummary.trim())) {
    throw new AppError(
      'A resolution summary is required before marking an incident as resolved.',
      400,
      [{ field: 'resolutionSummary', message: 'Required when resolving an incident' }]
    );
  }

  Object.assign(incident, fields);

  // Manage resolvedAt timestamp consistently on resolve / reopen transitions.
  if (nextStatus === 'resolved' && previousStatus !== 'resolved') {
    incident.resolvedAt = new Date();
  } else if (nextStatus !== 'resolved' && previousStatus === 'resolved') {
    incident.resolvedAt = null;
  }

  await incident.save();

  if (nextStatus !== previousStatus) {
    const message =
      statusNote && statusNote.trim()
        ? statusNote.trim()
        : `Status changed from ${previousStatus} to ${nextStatus}.`;

    await IncidentUpdate.create({
      incident: incident._id,
      author: req.user._id,
      type: 'status_change',
      previousStatus,
      newStatus: nextStatus,
      message,
    });
  }

  // Keep health accurate for both old and new services if reassigned.
  await syncServiceStatus(incident.service);
  if (previousServiceId !== String(incident.service)) {
    await syncServiceStatus(previousServiceId);
  }

  const populated = await Incident.findById(incident._id)
    .populate('service', 'name environment status ownerTeam')
    .populate('reportedBy', 'name email')
    .populate('assignedTo', 'name email');

  res.json({
    success: true,
    data: { incident: populated },
  });
});

export const deleteIncident = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new AppError('Incident not found.', 404);
  }

  const serviceId = incident.service;

  await Promise.all([
    IncidentUpdate.deleteMany({ incident: incident._id }),
    incident.deleteOne(),
  ]);

  await syncServiceStatus(serviceId);

  res.json({
    success: true,
    message: 'Incident deleted successfully.',
  });
});

export const addIncidentUpdate = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new AppError('Incident not found.', 404);
  }

  const update = await IncidentUpdate.create({
    incident: incident._id,
    author: req.user._id,
    message: req.body.message,
    type: req.body.type,
  });

  const populated = await IncidentUpdate.findById(update._id).populate(
    'author',
    'name email role'
  );

  res.status(201).json({
    success: true,
    data: { update: populated },
  });
});
