import { Service } from '../models/Service.js';
import { Incident } from '../models/Incident.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { syncServiceStatus } from '../services/serviceStatus.js';

export const listServices = asyncHandler(async (_req, res) => {
  const [services, counts] = await Promise.all([
    Service.find().populate('createdBy', 'name email').sort({ name: 1 }).lean(),
    Incident.aggregate([
      {
        $group: {
          _id: '$service',
          totalIncidents: { $sum: 1 },
          activeIncidents: {
            $sum: {
              $cond: [{ $ne: ['$status', 'resolved'] }, 1, 0],
            },
          },
        },
      },
    ]),
  ]);

  const countMap = new Map(counts.map((c) => [String(c._id), c]));

  const enriched = services.map((svc) => {
    const stats = countMap.get(String(svc._id)) || {
      totalIncidents: 0,
      activeIncidents: 0,
    };
    return {
      ...svc,
      totalIncidents: stats.totalIncidents,
      activeIncidents: stats.activeIncidents,
    };
  });

  res.json({
    success: true,
    data: { services: enriched },
  });
});

export const getService = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id).populate(
    'createdBy',
    'name email'
  );
  if (!service) {
    throw new AppError('Service not found.', 404);
  }

  res.json({
    success: true,
    data: { service },
  });
});

export const createService = asyncHandler(async (req, res) => {
  const service = await Service.create({
    ...req.body,
    createdBy: req.user._id,
  });

  res.status(201).json({
    success: true,
    data: { service },
  });
});

export const updateService = asyncHandler(async (req, res) => {
  const service = await Service.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });

  if (!service) {
    throw new AppError('Service not found.', 404);
  }

  // Re-sync automatically if operator exits manual maintenance mode.
  if (req.body.status && req.body.status !== 'maintenance') {
    await syncServiceStatus(service._id);
  }

  const updated = await Service.findById(service._id).populate(
    'createdBy',
    'name email'
  );

  res.json({
    success: true,
    data: { service: updated },
  });
});

export const deleteService = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id);
  if (!service) {
    throw new AppError('Service not found.', 404);
  }

  const linkedCount = await Incident.countDocuments({ service: service._id });
  if (linkedCount > 0) {
    throw new AppError(
      `Cannot delete "${service.name}" because ${linkedCount} incident(s) reference it. Delete or reassign those incidents first.`,
      409
    );
  }

  await service.deleteOne();

  res.json({
    success: true,
    message: 'Service deleted successfully.',
  });
});
