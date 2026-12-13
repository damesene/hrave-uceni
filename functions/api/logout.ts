import { logout, type Env } from '../_lib/api.js';

export const onRequestPost: PagesFunction<Env> = ({ request }) => logout(request);
