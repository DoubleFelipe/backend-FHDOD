import type { FastifyReply, FastifyRequest } from 'fastify';
import * as service from '../services/tag.js';
import { auditQuery, tagParams } from '../validators/tag.js';
import { tagSchema, tagUpdateSchema } from '../validators/question.js';
import { principalOf } from '../middlewares/auth.js';

export async function list(request: FastifyRequest) { return service.list(principalOf(request)); }
export async function create(request: FastifyRequest, reply: FastifyReply) {
  return reply.code(201).send(await service.create(principalOf(request), tagSchema.parse(request.body).label));
}
export async function update(request: FastifyRequest) {
  const { id } = tagParams.parse(request.params);
  return service.update(principalOf(request), id, tagUpdateSchema.parse(request.body));
}
export async function audit(request: FastifyRequest) { return service.audit(principalOf(request), auditQuery.parse(request.query)); }
