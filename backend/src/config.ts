import 'dotenv/config';
import { z } from 'zod';

/** Local development/testing fixtures (fake in-process Supabase). Never allowed in production. */
export const DEV_FIXTURES = process.env.DEV_FIXTURES === 'true';
if (DEV_FIXTURES && process.env.NODE_ENV === 'production') {
  console.error('Refusing to start: DEV_FIXTURES=true is not allowed when NODE_ENV=production. Configure real Supabase credentials.');
  process.exit(1);
}

const required = (v: z.ZodString) => v; // real Supabase settings are mandatory unless fixtures are on
const supabaseUrl = DEV_FIXTURES ? z.string().default('http://fixtures.invalid') : z.string().url();
const schema = z.object({
  PORT: z.coerce.number().default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  FRONTEND_ORIGIN: z.string().url().default('http://localhost:5173'),
  SUPABASE_URL: supabaseUrl,
  SUPABASE_ANON_KEY: DEV_FIXTURES ? z.string().default('fixtures') : required(z.string().min(1)),
  SUPABASE_SERVICE_ROLE_KEY: DEV_FIXTURES ? z.string().default('fixtures') : required(z.string().min(1)),
  MAX_UPLOAD_BYTES: z.coerce.number().int().positive().default(10_485_760),
  /** Comma-separated emails of ADMIN accounts allowed to preview the Teacher/Student panels (temporary testing aid). Empty = feature off. */
  ROLE_SWITCH_EMAILS: z.string().default(''),
  SAMPLE_EMAIL_DOMAIN: z.string().default('gutech-sample.example.com'),
});
const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const missing = Object.keys(parsed.error.flatten().fieldErrors).join(', ');
  console.error(`Invalid or missing environment configuration: ${missing}.\nSet SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY (see backend/.env.example). The API will not fall back to fake data.`);
  process.exit(1);
}
export const env = parsed.data;
export const ROLE_SWITCH_EMAILS = new Set(env.ROLE_SWITCH_EMAILS.split(',').map(s => s.trim().toLowerCase()).filter(Boolean));
