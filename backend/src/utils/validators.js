import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.email(),
  password: z.string().min(8).max(72)
});

export const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1).max(72)
});

export const reservationSchema = z.object({
  restaurantId: z.string().regex(/^[a-f\d]{24}$/i),
  tableId: z.string().regex(/^[a-f\d]{24}$/i),
  guests: z.coerce.number().int().min(1).max(20),
  startAt: z.iso.datetime({ offset: true }),
  specialRequest: z.string().trim().max(300).optional().default('')
});

export const restaurantSchema = z.object({
  name: z.string().trim().min(2).max(100),
  cuisine: z.string().trim().min(2).max(60),
  description: z.string().trim().min(10).max(1200),
  area: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2).max(80),
  address: z.string().trim().min(5).max(240),
  priceForTwo: z.coerce.number().min(0).max(100000),
  coverEmoji: z.string().trim().max(8).optional().default('🍽️'),
  tags: z.array(z.string().trim().max(30)).max(10).optional().default([])
});

export const restaurantUpdateSchema = restaurantSchema.partial()
  .extend({
    coverEmoji: z.string().trim().max(8).optional(),
    tags: z.array(z.string().trim().max(30)).max(10).optional(),
    isActive: z.boolean().optional()
  })
  .refine((data) => Object.keys(data).length > 0, 'At least one restaurant field is required.');

export const tableSchema = z.object({
  tableNumber: z.string().trim().min(1).max(20),
  capacity: z.coerce.number().int().min(1).max(20),
  zone: z.enum(['Indoor', 'Outdoor', 'Window', 'Private']).default('Indoor')
});

export const tableUpdateSchema = z.object({
  tableNumber: z.string().trim().min(1).max(20).optional(),
  capacity: z.coerce.number().int().min(1).max(20).optional(),
  zone: z.enum(['Indoor', 'Outdoor', 'Window', 'Private']).optional(),
  isActive: z.boolean().optional()
}).refine((data) => Object.keys(data).length > 0, 'At least one table field is required.');
