# Video Export

A TypeScript library for encoding PNG or RGBA frames and an optional soundtrack into verified
H.264 MP4 files in Node.js and Electron.

## Features

- Accepts PNG sequences, PNG streams and RGBA streams.
- Supports custom resolutions, frame rates and encoding profiles.
- Provides progress reporting, cancellation and backpressure.
- Verifies the finished video and protects existing output files from being overwritten.

## Requirements

Node.js 24.18.1 or later in the Node.js 24 line, or a compatible Electron Node process.
Your application supplies FFmpeg and FFprobe; see [compatibility](docs/compatibility.md).

## Installation

Released packages use GitHub Packages. Configure the scope in your project's .npmrc:

```ini
@karoly-pfaff:registry=https://npm.pkg.github.com
```

Then install the package:

```sh
npm install @karoly-pfaff/video-export
```

For local development, you can also install a built archive with
`npm install /absolute/path/video-export.tgz`.

## Quick start

Encode 24 PNG files named 0.png through 23.png into a one-second video. Each image must be 640×360;
replace the tool paths with your local installation and choose an output path that does not exist.

```ts
import { resolve } from 'node:path';
import { encodeVideo } from '@karoly-pfaff/video-export';

const files = Array.from({ length: 24 }, (_, index) => resolve('frames', index + '.png'));
const controller = new AbortController();

await encodeVideo(
  {
    tools: {
      ffmpeg: '/absolute/path/to/ffmpeg',
      ffprobe: '/absolute/path/to/ffprobe',
    },
    outputPath: resolve('output.mp4'),
    width: 640,
    height: 360,
    frameRate: { numerator: 24, denominator: 1 },
    frameCount: files.length,
    input: { kind: 'png-sequence', files },
  },
  controller.signal,
);
```

## Documentation

The [complete package guide](https://karoly-pfaff.github.io/video-export/) covers the API, audio,
encoding settings, progress, cancellation and verification. Build it locally with `pnpm docs:check`, then open `docs/site/build/index.html`.
See [documentation setup](docs/site/README.md) for local builds and GitHub Pages publishing.

- [Runnable examples](examples)
- [Runtime compatibility](docs/compatibility.md)
- [Changelog](CHANGELOG.md)

## Contributing

Start with the [coding standards](docs/development/coding-standards.md),
[quality gates](docs/development/code-quality.md) and [testing guide](docs/testing.md).

## License

[MIT](LICENSE). FFmpeg and FFprobe are distributed separately under their own licenses.
