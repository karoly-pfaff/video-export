# Video-export contributor instructions

Read and follow [coding standards](docs/development/coding-standards.md),
[quality and verification](docs/development/code-quality.md) and
[repository layout](docs/development/repository-layout.md). They are mandatory for all contributors
and coding assistants. CLAUDE.md imports this contract; keep the detailed rules in docs/development.

## Package boundaries

This MIT repository owns @karoly-pfaff/video-export: ordered frame/audio encoding and post-verification
for Node.js/Electron using host-provided FFmpeg/FFprobe. The host owns tool installation, capture,
rendering, project state and publication of externally encoded files. No application, analyzer, GPU
or browser dependency belongs in the SDK. Preserve the public root API and exact runtime dependencies.

Preserve rational source time, input bounds, explicit error codes, producer backpressure,
cancellation, iterator disposal and owned-only cleanup. Never replay a consumed producer implicitly.
Preflight caches reuse only completed successful probes bound to runtime/tool/profile identities;
hardware identity is mandatory for hardware reuse. Explicit opaque RGBA skips alpha handling, while
straight-alpha and PNG behavior remain supported. Post-verification retains every timing, frame,
image and audio check. Publication is atomic and never overwrites an existing or racing destination.
Progress is synchronous, cannot report failure after publication, and never runs after the commit.

## Mandatory source rules

Use English and strict TypeScript, explicit units, readonly public contracts and return types,
type-only imports and validation of unknown inputs. No any or unchecked casts masking missing
validation. Authored code lives in sources/ and generated output in build/. Colocate unit tests;
central tests/ owns shared fixtures and real/packed-package integration. No miscellaneous utility
collections or test-only public exports. Library code must not log or terminate the process.

Preserve limits: 200 nonblank/noncomment lines per file, 40 per function, eight statements,
cyclomatic complexity six, cognitive complexity eight, nesting depth two, three parameters and
two nested callbacks. No nested ternaries. Enforce declaration spacing and meaningful callable
names. Test exemptions cover size/statement limits only. Review directories above twelve direct
files and document retained ownership exceptions in the layout guide.

## Quality gates and configuration

All tool configurations live at the repository root; scripts/lint owns inherited rules and tests.
Follow the complete serial gate list in docs/development/code-quality.md, including docs:check,
package:check and real test:integration. Every executable production TypeScript file requires
100% statements, branches, functions AND lines individually, including unimported sources.
Do not weaken thresholds, ignore sources, add fake entries or discard failing tests.

Keep configurations, relative imports, package scripts, examples, tests and ownership documentation
aligned when moving files. Preserve the pinned pnpm version and pnpm-lock.yaml. Generated output
and private artifacts remain ignored. Record actual check outcomes and limits in the task response.

## Local workflow and resources

The owner-approved initial snapshot is on main. Follow the owner's branch instructions for
subsequent work. Local commits are authorized; stop before squash merge or the next story until
the owner approves. No remotes, registry publication, workflow dispatch or deployment without
explicit owner authorization. Leave other repositories and unrelated edits intact.
Do not change ParticleScore dependency pins or adopt new SDK archives without authorization.

Keep checks short, serial, BelowNormal and one worker, with 55-second outer command bounds.
Use only tiny owned synthetic integration fixtures and host-supplied native tools. No private-song
output, long export or broad GPU/performance campaign. Report platform qualification honestly.
