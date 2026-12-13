import { results, type Env } from '../_lib/api.js';

export const onRequestPost: PagesFunction<Env> = ({ request, env }) => results(request, env);
