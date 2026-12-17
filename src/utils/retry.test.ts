import { describe, expect, it, vi } from 'vitest';
import { isRetryableError, withRetry } from './retry.js';

const UNCONFIRMED =
  'state transition outcome is unconfirmed: a node accepted it or may have received it; ' +
  'reconcile the original operation before submitting a replacement; last error: ';

function wasmSdkError(message: string) {
  return { name: 'StateTransitionBroadcastError', message, code: -1 };
}

describe('isRetryableError', () => {
  it.each(['connection reset', 'timeout', '503 service unavailable'])('retries a plain transient error: %s', (inner) => {
    expect(isRetryableError(new Error(inner))).toBe(true);
  });

  it.each(['connection reset', 'timeout', '503 service unavailable'])(
    'never retries an unconfirmed outcome, even when the last error was transient: %s',
    (inner) => {
      expect(isRetryableError(new Error(UNCONFIRMED + inner))).toBe(false);
      expect(isRetryableError(wasmSdkError(UNCONFIRMED + inner))).toBe(false);
    },
  );
});

describe('withRetry', () => {
  it('submits an unconfirmed write only once', async () => {
    const fn = vi.fn().mockRejectedValue(new Error(UNCONFIRMED + 'gateway timeout'));

    await expect(withRetry(fn, { maxAttempts: 3, baseDelayMs: 0 })).rejects.toThrow('outcome is unconfirmed');
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
