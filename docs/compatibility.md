# Compatibility and developer workflow

Candidate: @karoly-pfaff/video-export@0.1.0. Own code is MIT. Development requires Node.js ≥24.18.1 <25 and pnpm 10.34.7. The package retains its public typed exports and exact runtime dependencies. No application workspace, UI/server, private fixture or runtime installation step is hidden in the SDK.

Runtime: Node.js/Electron main or Node process with host-provided FFmpeg/FFprobe; no browser encoder. Three input formats, optional local soundtrack and custom even geometry/rational fps preserve exact timing. H.264/MP4/yuv420p, AAC320/48k, compact/high/maximum and medium/slow are current profiles; legacy snapshots explicitly retain their old recipe. Only preflight can select automatic software fallback, never a consumed-producer runtime retry. Same-volume hard links are required for no-overwrite publication.

Build a sibling before linking its package root. Use only developer-local uncommitted overrides pointing at compiled package exports, never direct sources/ imports. Remove links/overrides for closing checks, pack a real versioned .tgz and install it into a clean external consumer with a frozen lock. Exact versions belong in committed host manifests once released;

Use pnpm package:pack and pnpm package:consumer after building. The package report binds archive SHA-256, contents and consumer. Consumers run offline locally and use the producer pnpm store across drives. The temporary consumer is removed on success or failure, and its result records cleanup completion.

Use pnpm docs:check to build and check the local site. Relative paths work under a GitHub Pages repository prefix; fonts/assets are local, no analytics or CDN is required. Documentation deployment is a separately authorized manual operation; see [site operations](site/README.md).

Keep platform limits honest: existing bounded Windows native evidence does not qualify all GPUs, visual families, export profiles, macOS, Linux or Electron bundles. Preserve abort/error/disposal behavior and explicit source clocks. Library code must not log or exit; runnable example entry points may report results.

## Package release

Run pnpm check with host-provided FFMPEG_PATH and FFPROBE_PATH, then pnpm release:check.
The latter checks the candidate archive checksum and its independent consumer receipt.
The manual GitHub Packages candidate workflow runs the complete serial gates on Ubuntu.
For publication, dispatch it from the exact vVERSION tag with the matching version and
publish=true; github-packages environment protections apply. Only the publication step receives
the workflow token. The publisher verifies package/repository identity, source commit, version,
archive digest and consumer binding again, then uploads that exact archive to GitHub Packages.
Direct local publication is blocked. First-publication package visibility is configured separately
in GitHub package settings. Never store registry tokens in the repository.

On a fresh machine, run pnpm package:cache-consumer once before package:consumer. It warms
public dependency resolution metadata using the manifest's exact versions in an owned temporary
workspace. It does not install the SDK or execute dependency scripts. The independent consumer
then installs the verified archive offline; this preparation does not replace its checks.
