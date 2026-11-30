# Repository layout

Authored code lives in sources/; generated runtime, declarations, maps and examples live in build/.
Keep generated output, dependencies, coverage and private artifacts out of Git. Count direct files
including colocated tests, configurations and assets when reviewing directory size. More than
twelve is a review trigger, not an arbitrary maximum or a reason for numbered directory groups.

## Root configuration exception

The root has 24 direct tracked/authored files including the lockfile. This exception is intentional:
package, editor and tool configuration use their standard discovery locations. The ten relocated
configuration files belong beside package.json, not inside an extra configuration hierarchy.

- ESLint, Prettier, Knip and jscpd each have their root configuration.
- tsconfig.json checks sources, fixtures and root Vitest configurations; separate root example and
  build projects retain strict typechecking and the existing sources/build boundaries.
  tsconfig.documentation.json separately checks the DOM-only documentation script.
- vitest.config.ts owns deterministic tests and per-file coverage; vitest.integration.config.ts
  owns the separate real-tool integration suite. Both retain one worker and serial files.
- Package/lockfile, editor/Git/Node/registry settings, MIT LICENSE and README/changelog remain at
  conventional root locations. AGENTS.md is the contributor contract; CLAUDE.md imports it.

Every other authored directory has at most twelve direct files. Review and record any future
exception by responsibility, counting tests as well as production modules. Do not move discoverable
root configurations away merely to reduce this root count.

## Runtime ownership

| Directory                                            | Responsibility                                                                                                        |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| sources/contracts and sources/validation             | Public request/result contracts, unknown-input validation and bounds                                                  |
| sources/frames                                       | PNG validation, ordered frame consumption and RGBA preparation                                                        |
| sources/encoding/policy                              | Encoder preferences and concrete FFmpeg argument policy                                                               |
| sources/encoding/preflight                           | Exact profile/SSIM qualification and selection before consuming input                                                 |
| sources/encoding/process                             | Encoding process creation and arguments                                                                               |
| sources/cache and sources/tools                      | Positive preflight reuse, tool identity and host-provided executable inspection                                       |
| sources/processes and sources/cancellation           | Subprocess I/O, first-failure retention, abort and owned cleanup                                                      |
| sources/session, sources/progress and sources/output | Session sequencing, callback guarantees and atomic no-overwrite publication                                           |
| sources/verification                                 | Media metadata, decoded timestamps/images, source audio and final content checks, grouped into focused subdirectories |

Each source module keeps its unit tests alongside it. The root sources/index.ts is the supported
package boundary, not an internal forwarding layer. Preserve explicit units, readonly contracts
and imported owner relationships; no miscellaneous shared/common utility bucket.

## Fixtures, scripts and documentation

tests/fixtures owns reusable unit fixtures. tests/integration/encoding and verification exercise
real public API behavior through host-provided FFmpeg/FFprobe; fixtures holds only their small
synthetic media and native setup. tests/integration/consumer holds ordinary linted/formatted TypeScript and Node inputs for
the independent packed-package consumer. Runtime fixtures own and clean temporary directories, never caller data. The packed-package
consumer also cleans its owned OS temporary directory on success or failure.

scripts/lint contains the inherited rules and their colocated Node tests. scripts/release owns
package identity/content checks, offline consumer preparation and publication guards.
scripts/documentation builds and checks the self-contained site; scripts/clean-build.mjs removes
only the owned build output. No shell-based subprocess command construction is required.

docs/development contains mandatory standards, quality gates and this layout. docs/testing.md
explains actual unit/integration setup; docs/compatibility.md describes runtime boundaries.
docs/site owns the usage guide and local site operations. Six chapters, five Node recipes and
a focused browser script/style directory keep each directory below twelve files. Documentation
reference generators live under scripts/documentation/reference. The generated standalone build
stays ignored; it contains the complete public reference from compiled declarations.
.github/workflows contains the manual documentation build/deploy definition. A local documentation
check does not dispatch or deploy it.

Store local measurement and verification receipts under the ignored .local/verification/ directory.
They are workstation artifacts, not repository contents or package inputs. Preserve historical
receipts locally without rewriting their recorded commands. Current reproducible checks are
defined by package.json and the root configurations. Keep the legacy root verification/ path
ignored to prevent accidental reintroduction.
