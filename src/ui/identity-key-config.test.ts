// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { render } from './components.js';
import {
  addIdentityKey,
  addManageNewKey,
  createInitialState,
  removeIdentityKey,
  setMode,
  updateIdentityKey,
  updateManageNewKey,
} from './state.js';
import { MAX_IDENTITY_KEYS_IN_CREATION } from '../crypto/keys.js';
import type { BridgeState, KeyPurpose, ManageNewKeyConfig, SecurityLevel } from '../types.js';

const creating = () => setMode(createInitialState('testnet'), 'create');

function managing(purpose: KeyPurpose, securityLevel: SecurityLevel): BridgeState {
  const key: ManageNewKeyConfig = { tempId: 'new-1', keyType: 'ECDSA_SECP256K1', purpose, securityLevel, source: 'generate' };
  return addManageNewKey({ ...setMode(createInitialState('testnet'), 'manage'), step: 'manage_view_keys' }, key);
}

function draw(state: BridgeState): HTMLElement {
  const container = document.createElement('div');
  render(state, container);
  return container;
}

const values = (select: Element | null) =>
  Array.from(select!.querySelectorAll('option')).map((option) => option.getAttribute('value'));

describe('create identity key configuration', () => {
  it.each([['Encryption', 4, 'ENCRYPTION'], ['Decryption', 5, 'DECRYPTION']])(
    'shows a default %s key that only offers MEDIUM',
    (name, id, purpose) => {
      const row = draw(creating()).querySelector(`.key-row[data-key-id="${id}"]`)!;
      expect(row.querySelector('.key-name')!.textContent).toBe(name);
      expect(row.querySelector('.key-purpose-select option[selected]')!.getAttribute('value')).toBe(purpose);
      expect(values(row.querySelector('.key-security-select'))).toEqual(['MEDIUM']);
    },
  );

  it.each(['ENCRYPTION', 'DECRYPTION'] as const)('moves a key to MEDIUM when its purpose becomes %s', (purpose) => {
    const state = updateIdentityKey(creating(), 1, { purpose });
    expect(state.identityKeys[1]).toMatchObject({ purpose, securityLevel: 'MEDIUM' });
  });

  it('keeps a decryption key at MEDIUM across level and key type edits', () => {
    const level = updateIdentityKey(creating(), 5, { securityLevel: 'CRITICAL' });
    expect(level.identityKeys[5].securityLevel).toBe('MEDIUM');
    const type = updateIdentityKey(creating(), 5, { keyType: 'ECDSA_HASH160' });
    expect(type.identityKeys[5]).toMatchObject({ purpose: 'DECRYPTION', securityLevel: 'MEDIUM' });
  });

  it('stops adding keys at the most Platform accepts, and allows it again after a removal', () => {
    const full = creating();
    expect(full.identityKeys).toHaveLength(MAX_IDENTITY_KEYS_IN_CREATION);
    expect(addIdentityKey(full)).toBe(full);
    expect(draw(full).querySelector<HTMLButtonElement>('#add-key-btn')!.disabled).toBe(true);

    const removed = removeIdentityKey(full, 1);
    expect(draw(removed).querySelector<HTMLButtonElement>('#add-key-btn')!.disabled).toBe(false);
    expect(addIdentityKey(removed).identityKeys).toHaveLength(MAX_IDENTITY_KEYS_IN_CREATION);
  });
});

describe('manage identity new keys', () => {
  it.each(['ENCRYPTION', 'DECRYPTION'] as const)('offers %s and only MEDIUM for it', (purpose) => {
    const container = draw(managing('AUTHENTICATION', 'HIGH'));
    expect(values(container.querySelector('.manage-key-purpose-select'))).toContain(purpose);

    const state = updateManageNewKey(managing('AUTHENTICATION', 'HIGH'), 'new-1', { purpose });
    expect(state.manageKeysToAdd![0]).toMatchObject({ purpose, securityLevel: 'MEDIUM' });
    expect(values(draw(state).querySelector('.manage-key-security-select'))).toEqual(['MEDIUM']);
  });

  it('rejects another level for a decryption key', () => {
    const state = updateManageNewKey(managing('DECRYPTION', 'MEDIUM'), 'new-1', { securityLevel: 'HIGH' });
    expect(state.manageKeysToAdd![0].securityLevel).toBe('MEDIUM');
  });
});
