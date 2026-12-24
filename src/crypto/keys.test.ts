import { describe, expect, it } from 'vitest';
import {
  coerceSecurityLevel,
  findMatchingKeyIndex,
  generateDefaultIdentityKeys,
  generateDefaultIdentityKeysHD,
  getAllowedSecurityLevels,
  getPublicKey,
  MAX_IDENTITY_KEYS_IN_CREATION,
} from './keys.js';
import { deriveIdentityKey, generateNewMnemonic } from './hd.js';
import { privateKeyToWif } from '../utils/wif.js';
import { MAINNET, TESTNET } from '../config.js';
import { hash160 } from './hash.js';
import { hexToBytes } from '../utils/hex.js';
import type { IdentityPublicKeyInfo } from '../types.js';

describe('findMatchingKeyIndex', () => {
  const privateKey = new Uint8Array(32).fill(1);
  const publicKey = getPublicKey(privateKey);
  const identityKey: IdentityPublicKeyInfo = {
    id: 3, type: 0, purpose: 3, securityLevel: 1, data: publicKey,
  };

  it.each([
    ['zero', new Uint8Array(32)],
    ['curve order', hexToBytes('fffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141')],
    ['above curve order', new Uint8Array(32).fill(0xff)],
  ])('rejects a checksum-valid WIF with an invalid %s scalar without throwing', (_, scalar) => {
    const wif = privateKeyToWif(scalar, TESTNET);
    expect(findMatchingKeyIndex(wif, [identityKey], 'testnet')).toBeNull();
  });

  it('returns null for malformed WIFs and the wrong network', () => {
    expect(findMatchingKeyIndex('not-a-wif', [identityKey], 'testnet')).toBeNull();
    expect(findMatchingKeyIndex(privateKeyToWif(privateKey, MAINNET), [identityKey], 'testnet')).toBeNull();
  });

  it('still matches full and hashed public keys', () => {
    const wif = privateKeyToWif(privateKey, TESTNET);
    expect(findMatchingKeyIndex(wif, [identityKey], 'testnet')?.keyId).toBe(3);
    expect(findMatchingKeyIndex(wif, [{ ...identityKey, type: 2, data: hash160(publicKey) }], 'testnet')?.keyId).toBe(3);
  });
});

describe('default identity keys', () => {
  const mnemonic = generateNewMnemonic(128);

  it.each([
    ['HD', () => generateDefaultIdentityKeysHD('testnet', mnemonic)],
    ['random', () => generateDefaultIdentityKeys('testnet')],
  ])('%s keys include MEDIUM encryption and decryption keys within the creation limit', (_, generate) => {
    const keys = generate();
    expect(keys.map((key) => [key.id, key.name, key.keyType, key.purpose, key.securityLevel])).toEqual([
      [0, 'Master', 'ECDSA_SECP256K1', 'AUTHENTICATION', 'MASTER'],
      [1, 'High Auth', 'ECDSA_SECP256K1', 'AUTHENTICATION', 'HIGH'],
      [2, 'Critical Auth', 'ECDSA_SECP256K1', 'AUTHENTICATION', 'CRITICAL'],
      [3, 'Transfer', 'ECDSA_SECP256K1', 'TRANSFER', 'CRITICAL'],
      [4, 'Encryption', 'ECDSA_SECP256K1', 'ENCRYPTION', 'MEDIUM'],
      [5, 'Decryption', 'ECDSA_SECP256K1', 'DECRYPTION', 'MEDIUM'],
    ]);
    expect(new Set(keys.map((key) => key.privateKeyHex)).size).toBe(keys.length);
    expect(keys.length).toBeLessThanOrEqual(MAX_IDENTITY_KEYS_IN_CREATION);
  });

  it('derives the decryption key from the mnemonic at its own index', () => {
    const decryption = generateDefaultIdentityKeysHD('testnet', mnemonic)[5];
    const expected = deriveIdentityKey(mnemonic, 5, 'testnet');
    expect(decryption.privateKey).toEqual(expected.privateKey);
    expect(decryption.derivationPath).toBe(expected.derivationPath);
  });
});

describe('security levels per purpose', () => {
  it('fixes TRANSFER, ENCRYPTION and DECRYPTION to the one level Platform accepts', () => {
    expect(getAllowedSecurityLevels('TRANSFER')).toEqual(['CRITICAL']);
    expect(getAllowedSecurityLevels('ENCRYPTION')).toEqual(['MEDIUM']);
    expect(getAllowedSecurityLevels('DECRYPTION')).toEqual(['MEDIUM']);
    expect(getAllowedSecurityLevels('AUTHENTICATION')).toEqual(['MASTER', 'CRITICAL', 'HIGH', 'MEDIUM']);
    expect(getAllowedSecurityLevels('AUTHENTICATION', false)).toEqual(['CRITICAL', 'HIGH', 'MEDIUM']);
  });

  it('coerces only levels the purpose does not allow', () => {
    expect(coerceSecurityLevel('DECRYPTION', 'MASTER')).toBe('MEDIUM');
    expect(coerceSecurityLevel('ENCRYPTION', 'HIGH')).toBe('MEDIUM');
    expect(coerceSecurityLevel('TRANSFER', 'MEDIUM')).toBe('CRITICAL');
    expect(coerceSecurityLevel('AUTHENTICATION', 'MEDIUM')).toBe('MEDIUM');
  });
});
