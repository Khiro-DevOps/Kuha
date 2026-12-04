import { describe, expect, it } from 'vitest';
import { computeSha256, HybridCryptoService } from '../cryptoService.js';

describe('cryptoService', () => {
  it('produces deterministic SHA-256 hex digests', async () => {
    const a = await computeSha256({ ticketId: 'TKT-1', qty: 2 });
    const b = await computeSha256({ qty: 2, ticketId: 'TKT-1' });
    expect(a).toBe(b);
    expect(a).toHaveLength(64);
  });

  it('encrypts and decrypts archive payload via AES-256-GCM + RSA-OAEP with SHA-256 integrity', async () => {
    const service = new HybridCryptoService();
    const payload = {
      ticketId: 'TKT-2026-8841',
      studentId: '2022-04189',
      documentType: 'Official TOR',
    };

    const envelope = await service.encryptArchivePayload(payload);
    expect(envelope.cipher).toBe('AES-256-GCM');
    expect(envelope.kem).toBe('RSA-OAEP-2048');
    expect(envelope.pqcReadyTarget).toContain('ML-KEM-768');

    const decrypted = await service.decryptArchivePayload(envelope);
    expect(decrypted.integrityVerified).toBe(true);
    expect(decrypted.data).toEqual(payload);
  });
});
