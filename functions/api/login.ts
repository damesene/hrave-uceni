import { login, type Env } from '../_lib/api.js';

export const onRequestPost: PagesFunction<Env> = ({ request, env }) => login(request, env);
