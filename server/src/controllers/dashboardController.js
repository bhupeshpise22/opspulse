import { Incident } from '../models/Incident.js';
import { Service } from '../models/Service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getDashboardSummary = asyncHandler(async (_req, res) => {
  const fourteenDaysAgo = new Date();
  fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 13);
  fourteenDaysAgo.setHours(0, 0, 0, 0);

  const [incidentAgg, totalServices, degradedServices, recentIncidents] =
    await Promise.all([
      Incident.aggregate([
        {
          $facet: {
            totals: [
              {
                $group: {
                  _id: null,
                  total: { $sum: 1 },
                  active: {
                    $sum: { $cond: [{ $ne: ['$status', 'resolved'] }, 1, 0] },
                  },
                  criticalActive: {
                    $sum: {
                      $cond: [
                        {
                          $and: [
                            { $ne: ['$status', 'resolved'] },
                            { $in: ['$severity', ['SEV1', 'SEV2']] },
                          ],
                        },
                        1,
                        0,
                      ],
                    },
                  },
                  resolved: {
                    $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] },
                  },
                },
              },
            ],
            mttr: [
              {
                $match: {
                  status: 'resolved',
                  resolvedAt: { $ne: null },
                  startedAt: { $ne: null },
                },
              },
              {
                $project: {
                  durationMinutes: {
                    $max: [
                      0,
                      {
                        $divide: [{ $subtract: ['$resolvedAt', '$startedAt'] }, 60000],
                      },
                    ],
                  },
                },
              },
              {
                $group: {
                  _id: null,
                  avgMinutes: { $avg: '$durationMinutes' },
                },
              },
            ],
            bySeverity: [
              {
                $group: {
                  _id: '$severity',
                  total: { $sum: 1 },
                  active: {
                    $sum: { $cond: [{ $ne: ['$status', 'resolved'] }, 1, 0] },
                  },
                },
              },
            ],
            byStatus: [
              {
                $group: {
                  _id: '$status',
                  count: { $sum: 1 },
                },
              },
            ],
            trend: [
              {
                $match: { createdAt: { $gte: fourteenDaysAgo } },
              },
              {
                $group: {
                  _id: {
                    $dateToString: { format: '%Y-%m-%d', date: '$createdAt' },
                  },
                  count: { $sum: 1 },
                },
              },
              { $sort: { _id: 1 } },
            ],
          },
        },
      ]),
      Service.countDocuments(),
      Service.countDocuments({ status: { $in: ['degraded', 'outage'] } }),
      Incident.find()
        .populate('service', 'name status environment')
        .populate('assignedTo', 'name')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
    ]);

  const facet = incidentAgg[0] || {};
  const totals = facet.totals?.[0] || {
    total: 0,
    active: 0,
    criticalActive: 0,
    resolved: 0,
  };
  const avgMttrMinutes = Math.round(facet.mttr?.[0]?.avgMinutes || 0);

  const severityOrder = ['SEV1', 'SEV2', 'SEV3', 'SEV4'];
  const severityMap = new Map((facet.bySeverity || []).map((s) => [s._id, s]));
  const bySeverity = severityOrder.map((sev) => ({
    severity: sev,
    total: severityMap.get(sev)?.total || 0,
    active: severityMap.get(sev)?.active || 0,
  }));

  const statusOrder = ['open', 'investigating', 'mitigated', 'resolved'];
  const statusMap = new Map((facet.byStatus || []).map((s) => [s._id, s.count]));
  const byStatus = statusOrder.map((status) => ({
    status,
    count: statusMap.get(status) || 0,
  }));

  // Fill missing days so the trend chart has a continuous 14-day timeline.
  const trendMap = new Map((facet.trend || []).map((d) => [d._id, d.count]));
  const trend = [];
  for (let i = 0; i < 14; i += 1) {
    const date = new Date(fourteenDaysAgo);
    date.setDate(fourteenDaysAgo.getDate() + i);
    const key = date.toISOString().slice(0, 10);
    trend.push({ date: key, count: trendMap.get(key) || 0 });
  }

  res.json({
    success: true,
    data: {
      kpis: {
        totalIncidents: totals.total,
        activeIncidents: totals.active,
        criticalActive: totals.criticalActive,
        resolvedIncidents: totals.resolved,
        avgMttrMinutes,
        totalServices,
        degradedServices,
      },
      bySeverity,
      byStatus,
      trend,
      recentIncidents,
    },
  });
});
