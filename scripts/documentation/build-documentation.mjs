import { fileURLToPath } from 'node:url';
import { buildSite } from './build-site.mjs';

await buildSite(fileURLToPath(new URL('../../', import.meta.url)));
