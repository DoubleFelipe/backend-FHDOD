import { z } from 'zod';
import { id } from './common.js';
export const questionSchema = z
  .object({
    text: z.string().trim().min(3).max(300),
    position: z.number().int().min(0).max(1000),
    sector_id: id.nullable(),
    tags: z.array(z.object({ id, triggerMaxScore: z.number().int().min(1).max(4) }).strict()).max(30).optional(),
  })
  .strict();
export const deactivateSchema = z.object({ active: z.literal(false) }).strict();
export const questionUpdateSchema = z.object({
  active: z.literal(false).optional(),
  tags: z.array(z.object({ id, triggerMaxScore: z.number().int().min(1).max(4) }).strict()).max(30).optional(),
}).strict().refine((value) => value.active === false || value.tags !== undefined);
export const tagSchema = z.object({ label: z.string().trim().min(2).max(100) }).strict();
export const tagUpdateSchema = z.object({ label: z.string().trim().min(2).max(100).optional(), active: z.boolean().optional() }).strict().refine((value) => value.label !== undefined || value.active !== undefined);
export type QuestionInput = z.infer<typeof questionSchema>;
