# Quality and verification

The strictTypeChecked/stylisticTypeChecked ESLint presets, SonarJS and inherited
declaration-spacing, callable-naming and component/effect rules enforce the
[coding standards](coding-standards.md). Root configurations are canonical. Test exemptions
cover file/function size and statement count only; complexity, nesting and correctness remain active.

## Serial acceptance gates

Use the pinned Node.js and pnpm versions and install with pnpm install --frozen-lockfile.
On a fresh dependency cache, run pnpm package:cache-consumer once after installation to
warm public resolution metadata for the offline consumer. This does not install the SDK.
Build before typechecking the consumer: its normal .ts source imports the compiled public
package entry, then package:consumer independently checks the same source against the archive.
Run the following gates serially with one worker and bounded resource use. A configured command
is not evidence of a passed check. Preserve failures and report the actual results and limits.

| Command               | Required result                                                               |
| --------------------- | ----------------------------------------------------------------------------- |
| pnpm typecheck        | Strict library, test, root Vitest configuration and example types             |
| pnpm lint:code        | Entire repository, zero ESLint errors or warnings                             |
| pnpm lint:duplicates  | Zero duplicate production/tooling blocks                                      |
| pnpm lint:dead-code   | No unused files, exports, dependencies or configuration hints                 |
| pnpm test:tooling     | Inherited lint-rule, documentation and package-contract regressions           |
| pnpm test:coverage    | All-source, per-file 100% statements, branches, functions and lines           |
| pnpm test:integration | Real host-provided FFmpeg/FFprobe, public API and owned synthetic fixtures    |
| pnpm package:check    | Fresh clean build, inspected archive and independent offline package consumer |
| pnpm docs:check       | Documentation build, local assets, navigation and reference integrity         |
| pnpm format:check     | Prettier formatting for all applicable authored files                         |

package:check runs build, package:pack and package:consumer serially. These may also be run
separately to keep each command bounded. Inspect the actual archive and the independent consumer's
Node execution and strict public types; source-only tests do not establish package correctness.
Generated build output is cleaned before emit. Keep output out of Git and preserve the MIT license.
The host supplies FFmpeg/FFprobe and their redistribution obligations.

## Coverage and integration

Include every sources/**/*.ts module, including unimported sources, re-export barrels and
type-only contracts. Exclude only colocated tests and explicit test-support modules. Every
executable production file requires 100% lines, statements, functions AND branches; a global
average cannot hide a per-file shortfall. Declaration-only files remain in the inventory.

Do not lower thresholds, exclude difficult owners, add broad ignores, mark dead modules as
entries or remove failing cases. Fix real behavior and add meaningful tests of boundaries,
failure paths, cancellation, backpressure and resource ownership. Preserve numerical, timing,
image and audio checks. Existing strict coverage configuration is not negotiable.

jscpd uses strict mode, a four-line/fifty-token minimum and a zero threshold. It checks
production sources, scripts and examples, excluding generated output and test/support files.
Knip entries are real public exports, executable scripts, examples and tests. Keep source scopes
and actual entry points aligned when moving configurations; never silence findings with fake entries.

The deterministic unit coverage suite does not depend on native tools. Native integration is a
separate mandatory correctness gate with absolute FFMPEG_PATH and FFPROBE_PATH, no silent skips,
small synthetic media, real subprocesses and cleanup of verified owned paths. See
[testing and coverage](../testing.md) for environment setup and the behavior matrix.
Do not replace these tests with private-song, hardware, GPU or long performance campaigns.

## Package and documentation checks

Preserve package identity, exact dependency versions, supported input formats, rational frame
rates, compiled runtime/declaration imports and runnable examples. Build is not publication.
Remote setup, workflows, publishing and releases require explicit authorization. No token belongs
in source, configuration, fixture output or documentation.

The documentation gate checks Node recipes and the separate strict DOM project, then builds a
standalone guide with compiler-derived public declarations. It checks inline script syntax,
exact public-export coverage, template completion, navigation, unique
IDs, local files/fragments and remote runtime assets. Keep developer rules here and usage/API
semantics in the public guide; deployment/build operations belong in docs/site/README.md.
Do not add dated conversation logs or claim untested platforms.
