import { resolve } from 'node:path';
import { readJson, PACKAGE_ROOT } from './package-tools.mjs';
import { assertPublishContext } from './publication/release-contract.mjs';

assertPublishContext(readJson(resolve(PACKAGE_ROOT, 'package.json')), process.env);
