# Testing and coverage

Use Node.js 24.18.1 or later in the supported Node.js 24 line and the pinned pnpm version. Install dependencies with pnpm install --frozen-lockfile. Run checks serially; the Vitest configurations use one worker with file parallelism disabled.

## Unit coverage gate

Run pnpm test:coverage. Every production TypeScript file under sources/ must have 100% statements, branches, functions and lines. Only colocated unit tests and test helpers are excluded; barrel and type-only modules remain in the inventory. Reports are written to .local/coverage-current/. Native media tools are not needed for unit tests.

Unit tests isolate failure paths, bounds, backpressure, cancellation, profile/cache policy, publication and verification. Coverage measures executed code; real encoding behavior is qualified separately below.

## Real integration gate

Set absolute paths to host-installed FFmpeg and FFprobe. Both executables must support software H.264 (libx264), AAC, PNG and the filters used by verification. The SDK does not download or bundle them.

PowerShell example (replace the installation paths):

```powershell
$env:FFMPEG_PATH = 'C:\Tools\ffmpeg\bin\ffmpeg.exe'
$env:FFPROBE_PATH = 'C:\Tools\ffmpeg\bin\ffprobe.exe'
pnpm test:integration
```

POSIX shell example:

```sh
FFMPEG_PATH=/usr/bin/ffmpeg FFPROBE_PATH=/usr/bin/ffprobe pnpm test:integration
```

Missing tools or failing native operations fail the suite; tests are never silently skipped. Integration fixtures are generated at runtime: 64×48 images, half-second frame sequences and one two-second video with a synthetic chirp. They contain no private media. Each fixture owns a unique OS temporary directory and removes it on success or failure. Caller-owned sentinel files and existing/racing destination contents must survive SDK cleanup. Tests are under tests/integration/ and import the public API from sources/index.ts without mocking library modules or media tools.

| Area                   | Behavior checked                                                                                                  |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Frame inputs           | RGBA stream, PNG stream, explicitly ordered PNG sequence; source files retained                                   |
| Pixel semantics        | Independent first-frame decode, opaque input ignoring alpha, straight-alpha compositing                           |
| Timing                 | Exact rational 30000/1001 rate, geometry and frame count from real probes                                         |
| Producer lifecycle     | Missing, extra and out-of-order frames; active cancellation; producer failure; no replay                          |
| Publication            | Existing destination, race at commit, owned staging cleanup, caller data preservation                             |
| Tools                  | Missing FFmpeg rejected before producer consumption                                                               |
| Post-verification      | Every frame/timestamp, mismatched image/geometry/count, three audio correlation anchors and wrong-audio rejection |
| Read-only verification | Encoded file and source audio hashes unchanged                                                                    |

Run both pnpm test:coverage and pnpm test:integration: an integration-only run is not a replacement for the per-file unit coverage gate. pnpm test remains the deterministic unit suite. Individual integration files can be selected with pnpm test:integration tests/integration/encoding/inputFormats.test.ts.

## Local qualification limits

Store local check results and source-identity records under the ignored .local/verification/ directory; they are not part of the checkout or published package. The retained local qualification used Windows with host-provided FFmpeg/FFprobe. Portable Node.js tests alone do not qualify macOS/Linux, hardware encoders, Electron packaging or export throughput. Run the documented gates on each target environment and report actual outcomes and limits.
