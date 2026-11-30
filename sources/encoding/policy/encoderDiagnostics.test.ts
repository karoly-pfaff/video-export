import { expect, it } from 'vitest';
import { createEncoderDiagnostics, verifyQsvDiagnostics } from './encoderDiagnostics.ts';

const PREFIX =
  'Initialized an internal MFX session using hardware accelerated implementation\nTargetUsage: 4; RateControlMethod: CQP\n';

it('collects chunked diagnostics within a fixed byte budget', () => {
  const diagnostics = createEncoderDiagnostics();
  diagnostics.accept(Buffer.from(PREFIX + 'QPI: 18; QP'));
  diagnostics.accept(Buffer.from('P: 18; QPB: 18\n'));
  verifyQsvDiagnostics(diagnostics.read(), { quantizer: 18, preset: 'medium' });
  verifyQsvDiagnostics(diagnostics.read().replace('TargetUsage: 4;', 'TargetUsage: 3;'), {
    quantizer: 18,
    preset: 'slow',
  });
  diagnostics.accept(Buffer.alloc(100000, 120));
  diagnostics.accept(Buffer.from('not retained'));
  expect(Buffer.byteLength(diagnostics.read())).toBe(65536);
});

it.each([
  '',
  'RateControlMethod: CQP',
  'hardware accelerated implementation\nRateControlMethod: ICQ\nQPI: 18; QPP: 18; QPB: 18',
  PREFIX,
  PREFIX + 'QPI: 10; QPP: 10; QPB: 10',
  PREFIX + 'QPI: 14; QPP: 18; QPB: 23',
  PREFIX.replace('TargetUsage: 4;', 'TargetUsage: 5;') + 'QPI: 18; QPP: 18; QPB: 18',
])('rejects missing hardware or silently different quantization: %s', (text) => {
  expect(() => {
    verifyQsvDiagnostics(text, { quantizer: 18, preset: 'medium' });
  }).toThrow('encoder-unavailable');
});
