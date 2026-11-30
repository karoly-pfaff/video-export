# Changelog

## 0.1.0

Initial release of @karoly-pfaff/video-export.

- Encode ordered PNG sequences, PNG streams or RGBA streams into H.264 MP4 with optional AAC audio.
- Support custom resolutions, exact rational frame rates, quality profiles and software/Intel QSV encoder qualification.
- Provide progress reporting, cancellation, bounded backpressure and reusable encoder preflight caches.
- Verify every video frame and timestamp, compare source/output audio, and publish without overwriting existing files.
- Combine timestamp and image verification in one bounded video decode while preserving the original failure diagnostics.
- Include a complete API guide, checked TypeScript recipes and runnable examples.
- Supply strict quality gates, per-file unit coverage requirements and real FFmpeg/FFprobe integration tests.

The SDK's own code is MIT. Applications provide FFmpeg and FFprobe separately; see
[compatibility](docs/compatibility.md) for runtime requirements and qualification limits.
