import { z } from 'zod';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const uuidSchema = z.string().regex(UUID_REGEX, 'Expected a valid UUID');

export const createReportSchema = z.object({
  ward_id: uuidSchema,
  category_id: uuidSchema,
  latitude: z.union([z.number(), z.string()]).transform(Number).refine((n) => n >= -90 && n <= 90, 'latitude must be between -90 and 90'),
  longitude: z.union([z.number(), z.string()]).transform(Number).refine((n) => n >= -180 && n <= 180, 'longitude must be between -180 and 180'),
  address_description: z.string().max(500, 'address_description cannot exceed 500 characters').optional().nullable(),
  description: z.string().max(2000, 'description cannot exceed 2000 characters').optional().nullable(),
  photo_url: z.string().url().max(1000).optional().nullable(),
  bin_id: uuidSchema.optional().nullable(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional().default('medium'),
  idempotency_key: z.string().max(255).optional().nullable(),
});

export const updateReportStatusSchema = z.object({
  status: z.enum(['submitted', 'verified', 'assigned', 'in_progress', 'resolved', 'rejected']),
  reason: z.string().max(1000).optional().nullable(),
});

export const reportFeedbackSchema = z.object({
  rating: z.number().int().min(1).max(5, 'Rating must be between 1 and 5'),
  comments: z.string().max(1000).optional().nullable(),
});

export const reopenReportSchema = z.object({
  reason: z.string().min(5, 'Reason must be at least 5 characters').max(1000),
});

export const reportPrioritySchema = z.object({
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
  reason: z.string().max(1000).optional().nullable(),
});

export const createAssignmentSchema = z.object({
  driver_id: uuidSchema,
  vehicle_id: uuidSchema,
  report_id: uuidSchema.optional().nullable(),
  bin_id: uuidSchema.optional().nullable(),
  scheduled_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'scheduled_date must be YYYY-MM-DD').optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional().default('medium'),
  notes: z.string().max(1000).optional().nullable(),
});

export const completeAssignmentSchema = z.object({
  after_photo_url: z.string().url().max(1000),
  before_photo_url: z.string().url().max(1000).optional().nullable(),
  weight_collected_kg: z.number().positive().optional().nullable(),
  driver_notes: z.string().max(1000).optional().nullable(),
});

export const binFillLevelSchema = z.object({
  fill_level_percentage: z.number().int().min(0).max(100, 'fill_level_percentage must be between 0 and 100'),
});

export const vehicleLocationSchema = z.object({
  latitude: z.union([z.number(), z.string()]).transform(Number).refine((n) => n >= -90 && n <= 90, 'latitude must be between -90 and 90'),
  longitude: z.union([z.number(), z.string()]).transform(Number).refine((n) => n >= -180 && n <= 180, 'longitude must be between -180 and 180'),
  speed_kmh: z.number().nonnegative().optional().nullable(),
  heading: z.number().min(0).max(360).optional().nullable(),
});

export const staffInviteSchema = z.object({
  email: z.string().email('Valid email address is required'),
  role: z.enum(['citizen', 'driver', 'supervisor', 'admin']),
  ward_id: uuidSchema.optional().nullable(),
});
