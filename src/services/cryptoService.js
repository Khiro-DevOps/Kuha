/**
 * Crypto-Agility Service (Native Web Crypto API)
 *
 * - Integrity: SHA-256 digest of canonical ticket & document payloads.
 * - Confidentiality: Hybrid Encryption (AES-256-GCM payload encryption + RSA-OAEP-2048 key wrap).
 * - Post-Quantum Readiness: Key encapsulation is abstracted behind `KeyEncapsulationAdapter`
 *   so `RSA-OAEP-2048` can be swapped for NIST-standardized ML-KEM-768 (Kyber) without
 *   modifying callers or archival storage format.
 */

const getSubtle = () => {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || !cryptoObj.subtle) {
    throw new Error('Web Crypto API is not available in this environment.');
  }
  return cryptoObj.subtle;
};

const toHex = (buffer) =>
  Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

const toBase64 = (buffer) => {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
};

const fromBase64 = (base64) => {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
};

/**
 * Deterministic SHA-256 integrity hash for tickets and official documents.
 */
export async function computeSha256(payload) {
  const subtle = getSubtle();
  const canonical =
    typeof payload === 'string'
      ? payload
      : JSON.stringify(payload, Object.keys(payload).sort());
  const encoded = new TextEncoder().encode(canonical);
  const hashBuffer = await subtle.digest('SHA-256', encoded);
  return toHex(hashBuffer);
}

/**
 * Crypto-Agile Key Encapsulation Adapter (RSA-OAEP default; drop-in swap for ML-KEM / Kyber).
 */
export class RsaOaepKemAdapter {
  constructor() {
    this.algorithmId = 'RSA-OAEP-2048';
    this.postQuantumUpgradeTarget = 'ML-KEM-768 (FIPS 203 / Kyber)';
    this.keyPair = null;
  }

  async ensureKeys() {
    if (this.keyPair) return this.keyPair;
    const subtle = getSubtle();
    this.keyPair = await subtle.generateKey(
      {
        name: 'RSA-OAEP',
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256',
      },
      true,
      ['wrapKey', 'unwrapKey']
    );
    return this.keyPair;
  }

  async wrapSymmetricKey(aesKey) {
    const subtle = getSubtle();
    const { publicKey } = await this.ensureKeys();
    const wrapped = await subtle.wrapKey('raw', aesKey, publicKey, {
      name: 'RSA-OAEP',
    });
    return toBase64(wrapped);
  }

  async unwrapSymmetricKey(wrappedKeyBase64) {
    const subtle = getSubtle();
    const { privateKey } = await this.ensureKeys();
    return subtle.unwrapKey(
      'raw',
      fromBase64(wrappedKeyBase64),
      privateKey,
      { name: 'RSA-OAEP' },
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    );
  }
}

export class HybridCryptoService {
  constructor(kemAdapter = new RsaOaepKemAdapter()) {
    this.kemAdapter = kemAdapter;
  }

  getMetadata() {
    return {
      symmetricCipher: 'AES-256-GCM',
      keyEncapsulation: this.kemAdapter.algorithmId,
      postQuantumTarget: this.kemAdapter.postQuantumUpgradeTarget,
      integrityHash: 'SHA-256',
    };
  }

  async encryptArchivePayload(data) {
    const subtle = getSubtle();
    const plaintext = new TextEncoder().encode(JSON.stringify(data));
    const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));

    const aesKey = await subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    );

    const ciphertext = await subtle.encrypt(
      { name: 'AES-GCM', iv },
      aesKey,
      plaintext
    );

    const wrappedKey = await this.kemAdapter.wrapSymmetricKey(aesKey);
    const integrityHash = await computeSha256(data);

    return {
      version: '1.0',
      cipher: 'AES-256-GCM',
      kem: this.kemAdapter.algorithmId,
      pqcReadyTarget: this.kemAdapter.postQuantumUpgradeTarget,
      iv: toBase64(iv.buffer),
      wrappedKey,
      ciphertext: toBase64(ciphertext),
      sha256: integrityHash,
      encryptedAt: new Date().toISOString(),
    };
  }

  async decryptArchivePayload(envelope) {
    const subtle = getSubtle();
    const aesKey = await this.kemAdapter.unwrapSymmetricKey(envelope.wrappedKey);
    const decryptedBuffer = await subtle.decrypt(
      { name: 'AES-GCM', iv: new Uint8Array(fromBase64(envelope.iv)) },
      aesKey,
      fromBase64(envelope.ciphertext)
    );

    const decoded = JSON.parse(new TextDecoder().decode(decryptedBuffer));
    const verifiedHash = await computeSha256(decoded);

    if (verifiedHash !== envelope.sha256) {
      throw new Error('Integrity check failed: SHA-256 mismatch.');
    }

    return { data: decoded, integrityVerified: true, sha256: verifiedHash };
  }
}

export const cryptoService = new HybridCryptoService();
