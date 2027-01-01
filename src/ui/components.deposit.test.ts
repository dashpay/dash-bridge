// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';

// QR rendering needs a canvas, which happy-dom does not provide.
vi.mock('./qrcode.js', () => ({
  generateQRCodeDataUrl: () => new Promise<string>(() => {}),
}));

import { render } from './components.js';
import { createInitialState, setContractReview } from './state.js';
import type { BridgeState } from '../types.js';

/** A new-identity contract deposit: 0.11 DASH of fees + 0.1 buffer + 0.00001 transaction fee. */
const NEEDED_DUFFS = 21_001_000;

function contractDeposit(overrides: Partial<BridgeState> = {}): BridgeState {
  const reviewed = setContractReview({
    ...createInitialState('testnet'),
    mode: 'contract',
    contractIdentitySource: 'new',
    contractEstimate: { totalCredits: 11_000_000_000, totalDash: 0.11 } as BridgeState['contractEstimate'],
  });
  return { ...reviewed, step: 'detecting_deposit', depositAddress: 'yAddr', ...overrides };
}

function renderText(state: BridgeState, selector: string): string {
  const container = document.createElement('div');
  render(state, container);
  return container.querySelector(selector)?.textContent ?? '';
}

describe('deposit step amounts', () => {
  it('asks for the whole amount the deposit check requires', () => {
    expect(contractDeposit().minimumDeposit).toBe(NEEDED_DUFFS);
    expect(renderText(contractDeposit(), '.deposit-headline')).toBe('Send exactly 0.21001 DASH');
  });

  it('shows a deposit that is too small for the contract, and how much is missing', () => {
    const text = renderText(
      contractDeposit({ depositTimedOut: true, detectedDepositAmount: 21_000_000 }),
      '.recheck-section'
    );
    expect(text).toContain('Deposit received: 0.21 DASH');
    expect(text).toContain('Minimum required: 0.21001 DASH. Send at least 0.00001 DASH more to continue.');
    expect(text).not.toContain('No transaction detected yet');
  });

  it('keeps the 0.003 DASH minimum of the other flows', () => {
    const state: BridgeState = {
      ...createInitialState('testnet'),
      mode: 'create',
      step: 'detecting_deposit',
      depositAddress: 'yAddr',
      depositTimedOut: true,
    };
    expect(renderText(state, '.deposit-headline')).toBe('Send at least 0.003 DASH');
    expect(renderText({ ...state, detectedDepositAmount: 200_000 }, '.recheck-section'))
      .toContain('Minimum required: 0.003 DASH. Send at least 0.001 DASH more to continue.');
    expect(renderText(state, '.recheck-section')).toContain('No transaction detected yet.');
  });
});
