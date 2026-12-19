import mongoose from 'mongoose';

const incidentUpdateSchema = new mongoose.Schema(
  {
    incident: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
      required: true,
      index: true,
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    message: {
      type: String,
      required: [true, 'Update message is required'],
      trim: true,
      minlength: 2,
      maxlength: 1500,
    },
    type: {
      type: String,
      enum: ['comment', 'status_change', 'postmortem'],
      default: 'comment',
    },
    previousStatus: {
      type: String,
      default: null,
    },
    newStatus: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

incidentUpdateSchema.index({ incident: 1, createdAt: 1 });

export const IncidentUpdate = mongoose.model('IncidentUpdate', incidentUpdateSchema);
