// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { findTopUpTargetProblem } from './client.js';

const ID = '4ufjwRfdhMM87uBaGmTvesgLm6k2Q2r7SVyZdTUzFebA';

describe('findTopUpTargetProblem', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('accepts an identity that exists, looked up on the selected network', async () => {
    const lookUp = vi.fn(async () => ({ id: ID }));
    expect(await findTopUpTargetProblem(ID, 'mainnet', lookUp)).toBeUndefined();
    expect(lookUp).toHaveBeenCalledWith(ID, 'mainnet');
  });

  it('refuses an identity that does not exist on the network', async () => {
    expect(await findTopUpTargetProblem(ID, 'mainnet', async () => undefined)).toBe(
      'No identity with this ID exists on mainnet. Check the ID and the selected network.'
    );
  });

  it('says that nothing was sent when the lookup fails', async () => {
    const failed = async () => { throw new Error('no available addresses'); };
    expect(await findTopUpTargetProblem(ID, 'testnet', failed)).toBe(
      'Could not check this identity (no available addresses). Nothing has been sent. Please try again.'
    );
  });

  it('gives up on a lookup that never answers', async () => {
    const pending = findTopUpTargetProblem(ID, 'testnet', () => new Promise(() => {}));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(await pending).toContain('Timed out while checking the identity');
  });
});
