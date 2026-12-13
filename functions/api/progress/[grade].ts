import { progress, type Env } from '../../_lib/api.js';

export const onRequestGet: PagesFunction<Env> = ({ request, env, params }) =>
  progress(request, env, typeof params.grade === 'string' ? params.grade : '');
