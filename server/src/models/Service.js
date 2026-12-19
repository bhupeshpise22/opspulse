import mongoose from 'mongoose';

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Service name is required'],
      unique: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: 400,
    },
    ownerTeam: {
      type: String,
      required: [true, 'Owner team is required'],
      trim: true,
      maxlength: 60,
    },
    environment: {
      type: String,
      enum: ['production', 'staging', 'development'],
      default: 'production',
    },
    status: {
      type: String,
      enum: ['operational', 'degraded', 'outage', 'maintenance'],
      default: 'operational',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

serviceSchema.index({ status: 1, environment: 1 });

export const Service = mongoose.model('Service', serviceSchema);
