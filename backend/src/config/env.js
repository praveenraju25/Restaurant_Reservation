import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must contain at least 32 characters'),
  CLIENT_ORIGIN: z.string()
    .default('http://localhost:5173')
    .refine(
      (value) => value.split(',').every((origin) => z.url().safeParse(origin.trim()).success),
      'CLIENT_ORIGIN must contain one or more comma-separated URLs'
    ),
  RESERVATION_DURATION_MINUTES: z.coerce.number().int().positive().default(90),
  SEED_ADMIN_NAME: z.string().default('Project Administrator'),
  SEED_ADMIN_EMAIL: z.string().email().optional(),
  SEED_ADMIN_PASSWORD: z.string().min(12).optional()
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:');
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
