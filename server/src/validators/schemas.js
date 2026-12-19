import { z } from 'zod';
import { INCIDENT_SEVERITIES, INCIDENT_STATUSES } from '../models/Incident.js';

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid identifier format');

export const idParamSchema = z.object({
  id: objectIdSchema,
});

// Auth schemas
export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().toLowerCase().email('Please provide a valid email'),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters')
    .max(100),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please provide a valid email'),
  password: z.string().min(1, 'Password is required'),
});

// Service schemas
export const createServiceSchema = z.object({
  name: z.string().trim().min(2, 'Service name must be at least 2 characters').max(80),
  description: z.string().trim().max(400).optional().default(''),
  ownerTeam: z.string().trim().min(2, 'Owner team is required').max(60),
  environment: z.enum(['production', 'staging', 'development']).optional().default('production'),
  status: z
    .enum(['operational', 'degraded', 'outage', 'maintenance'])
    .optional()
    .default('operational'),
});

export const updateServiceSchema = createServiceSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'Provide at least one field to update' }
);

// Incident schemas
export const createIncidentSchema = z.object({
  title: z.string().trim().min(4, 'Title must be at least 4 characters').max(140),
  description: z
    .string()
    .trim()
    .min(10, 'Description must be at least 10 characters')
    .max(2000),
  service: objectIdSchema,
  severity: z.enum(INCIDENT_SEVERITIES).optional().default('SEV3'),
  assignedTo: objectIdSchema.nullable().optional(),
  startedAt: z.string().datetime().optional(),
});

export const updateIncidentSchema = z
  .object({
    title: z.string().trim().min(4).max(140).optional(),
    description: z.string().trim().min(10).max(2000).optional(),
    service: objectIdSchema.optional(),
    severity: z.enum(INCIDENT_SEVERITIES).optional(),
    status: z.enum(INCIDENT_STATUSES).optional(),
    assignedTo: objectIdSchema.nullable().optional(),
    rootCause: z.string().trim().max(1500).optional(),
    resolutionSummary: z.string().trim().max(1500).optional(),
    statusNote: z.string().trim().max(1000).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update',
  });

export const listIncidentsQuerySchema = z.object({
  search: z.string().trim().optional(),
  status: z.enum(INCIDENT_STATUSES).optional(),
  severity: z.enum(INCIDENT_SEVERITIES).optional(),
  service: objectIdSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  sortBy: z.enum(['createdAt', 'updatedAt', 'severity', 'startedAt']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const createIncidentUpdateSchema = z.object({
  message: z.string().trim().min(2, 'Message must be at least 2 characters').max(1500),
  type: z.enum(['comment', 'postmortem']).optional().default('comment'),
});
