import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ creditWithdrawal: vi.fn() }));

vi.mock('./client.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./client.js')>();
  return {
    ...actual,
    withConnectedPlatformSdk: async (_network: string, callback: (sdk: unknown) => Promise<unknown>) =>
      callback({ identities: { creditWithdrawal: mocks.creditWithdrawal } }),
    fetchIdentityWithSdk: async () => ({}),
    withPlatformOperationTimeout: <T>(operation: Promise<T>) => operation,
  };
});

vi.mock('./sdkModule.js', () => ({
  loadSdkModule: async () => ({
    IdentitySigner: class {
      addKeyFromWif() {}
    },
  }),
}));

import { withdrawCredits } from './withdrawal.js';

const ARGS = ['2ZqDG9z97YZrhA3UuuoLfk4b4XQdaMgTUowS7hTw6wGK', 'wif', 1000n, 'yAddress', 'testnet'] as const;

describe('withdrawCredits', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('treats an unconfirmed outcome as timedOut so the caller checks whether it landed', async () => {
    mocks.creditWithdrawal.mockRejectedValue({
      name: 'StateTransitionBroadcastError',
      message: 'state transition outcome is unconfirmed: a node accepted it or may have received it; '
        + 'reconcile the original operation before submitting a replacement; last error: connection reset',
      code: -1,
    });

    const result = await withdrawCredits(...ARGS);

    expect(result).toMatchObject({ success: false, timedOut: true });
    expect(mocks.creditWithdrawal).toHaveBeenCalledTimes(1);
  });

  it('reports a definite rejection as a failure, not timedOut', async () => {
    mocks.creditWithdrawal.mockRejectedValue({ name: 'Protocol', message: 'Insufficient identity balance', code: 40 });

    const result = await withdrawCredits(...ARGS);

    expect(result).toMatchObject({ success: false, timedOut: false });
  });
});
