import path from 'path';
import { z } from 'zod';

const envSchema = z.object({
    BRAGS_FOLDER: z.string().default(path.resolve(process.cwd(), 'brags')),
    AUTHOR_NAME: z.string().min(1),
    AVATAR_URL: z.string().url().or(z.literal('')).default(''),
    ACCENT_HUE: z.coerce.number().min(0).max(360).default(75),
});

export const env = envSchema.parse(process.env);
