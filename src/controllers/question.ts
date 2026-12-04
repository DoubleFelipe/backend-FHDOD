import type { FastifyReply, FastifyRequest } from 'fastify';
import * as service from '../services/question.js';
import { idParams } from '../validators/common.js';
import { questionSchema, questionUpdateSchema } from '../validators/question.js';
import { principalOf } from '../middlewares/auth.js';
export async function list(request: FastifyRequest) {
  return service.list(principalOf(request));
}
export async function create(request: FastifyRequest, reply: FastifyReply) {
  return reply
    .code(201)
    .send(await service.create(principalOf(request), questionSchema.parse(request.body)));
}
export async function update(request: FastifyRequest) {
  const { id } = idParams.parse(request.params);
  return service.update(principalOf(request), id, questionUpdateSchema.parse(request.body));
}
