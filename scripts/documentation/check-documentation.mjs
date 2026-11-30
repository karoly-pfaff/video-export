import { fileURLToPath } from 'node:url';
import { verifySite } from './verify-site.mjs';
import { verifyDocumentationArtifacts } from './verify-artifacts.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

console.log(verifySite(ROOT));
verifyDocumentationArtifacts(ROOT);
