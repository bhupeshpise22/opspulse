import mongoose from 'mongoose';

export const INCIDENT_SEVERITIES = ['SEV1', 'SEV2', 'SEV3', 'SEV4'];
export const INCIDENT_STATUSES = ['open', 'investigating', 'mitigated', 'resolved'];

const incidentSchema = new mongoose.Schema(
  {
    incidentCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Incident title is required'],
      trim: true,
      minlength: 4,
      maxlength: 140,
    },
    description: {
      type: String,
      required: [true, 'Incident description is required'],
      trim: true,
      minlength: 10,
      maxlength: 2000,
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: [true, 'Affected service is required'],
      index: true,
    },
    severity: {
      type: String,
      enum: INCIDENT_SEVERITIES,
      default: 'SEV3',
      index: true,
    },
    status: {
      type: String,
      enum: INCIDENT_STATUSES,
      default: 'open',
      index: true,
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    rootCause: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1500,
    },
    resolutionSummary: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1500,
    },
  },
  { timestamps: true }
);

incidentSchema.index({ status: 1, severity: 1, createdAt: -1 });
incidentSchema.index({ service: 1, status: 1 });
incidentSchema.index({ title: 'text', description: 'text', incidentCode: 'text' });

export const Incident = mongoose.model('Incident', incidentSchema);
