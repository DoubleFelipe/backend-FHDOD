import type { FastifyInstance } from 'fastify';
import * as controller from '../controllers/tag.js';
import { requirePanel } from '../middlewares/auth.js';

export async function tagRoutes(app: FastifyInstance) {
  app.get('/tags', { preHandler: requirePanel }, controller.list);
  app.post('/tags', { preHandler: requirePanel }, controller.create);
  app.patch('/tags/:id', { preHandler: requirePanel }, controller.update);
  app.get('/audit', { preHandler: requirePanel }, controller.audit);
}
