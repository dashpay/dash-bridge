import { beforeAll, describe, expect, it } from 'vitest';
import {
  AssetLockProof,
  EvoSDK,
  OutPoint,
  PlatformAddress,
  PlatformAddressSigner,
  PrivateKey,
  ensureInitialized,
} from '@dashevo/evo-sdk';
import { REDUCE_FIRST_OUTPUT_FEE } from './identity.js';

async function fundingError(feeStrategy: unknown): Promise<string | undefined> {
  const sdk = EvoSDK.withAddresses(['https://127.0.0.1:1'], 'testnet');
  await sdk.connect().catch(() => undefined);
  const recipient = PlatformAddress.fromP2pkhHash(new Uint8Array(20).fill(7)).toBech32m('testnet');
  return sdk.addresses
    .fundFromAssetLock({
      assetLockProof: AssetLockProof.createChainAssetLockProof(1, new OutPoint('11'.repeat(32), 0)),
      assetLockPrivateKey: PrivateKey.fromBytes(new Uint8Array(32).fill(1), 'testnet'),
      outputs: [{ address: recipient }] as never,
      signer: new PlatformAddressSigner(),
      feeStrategy: feeStrategy as never,
    })
    .then(() => undefined, (e: unknown) => String((e as { message?: unknown })?.message ?? e));
}

describe('sendToPlatformAddress fee strategy against the real SDK parser', () => {
  beforeAll(async () => {
    await ensureInitialized();
  });

  it('gets past option parsing and signing to the network call', async () => {
    expect(await fundingError(REDUCE_FIRST_OUTPUT_FEE)).toMatch(/Dapi client error|fetch failed/);
  }, 30000);

  it('rejects the old object shape in the parser', async () => {
    expect(await fundingError([{ type: 'reduceOutput', index: 0 }])).toMatch(/missing field `?\$type/);
  }, 30000);
});
