import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ fundFromAssetLock: vi.fn() }));

vi.mock('./client.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./client.js')>();
  return {
    ...actual,
    withConnectedPlatformSdk: async (_network: string, callback: (sdk: unknown) => Promise<unknown>) =>
      callback({ addresses: { fundFromAssetLock: mocks.fundFromAssetLock } }),
    withPlatformOperationTimeout: <T>(operation: Promise<T>) => operation,
  };
});

vi.mock('./sdkModule.js', () => ({
  loadSdkModule: async () => ({
    AssetLockProof: { createChainAssetLockProof: () => ({ proof: true }) },
    OutPoint: class {},
    PlatformAddressSigner: class {},
    PrivateKey: { fromWIF: () => ({ key: true }) },
  }),
}));

import { sendToPlatformAddress } from './identity.js';

describe('sendToPlatformAddress', () => {
  it('passes the fee strategy in the $type object form the SDK option parser requires', async () => {
    mocks.fundFromAssetLock.mockResolvedValue(new Map());

    await sendToPlatformAddress(
      'tdash1recipient',
      { type: 'chain', coreChainLockedHeight: 1, txid: '00'.repeat(32), vout: 0 },
      'wif',
      'testnet',
      { maxAttempts: 1 },
    );

    expect(mocks.fundFromAssetLock).toHaveBeenCalledTimes(1);
    expect(mocks.fundFromAssetLock.mock.calls[0][0].feeStrategy).toEqual([{ $type: 'reduceOutput', index: 0 }]);
  });
});
