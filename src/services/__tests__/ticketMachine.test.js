import { describe, expect, it } from 'vitest';
import {
  createTicket,
  evaluateTicketScan,
  TICKET_STATUS,
  unlockAndResetPin,
  verifyPinAndClaim,
} from '../ticketMachine.js';

describe('ticketMachine', () => {
  it('creates an ACTIVE ticket with 6-digit PIN, 30-day expiry, and SHA-256 hash', async () => {
    const now = new Date('2026-01-01T00:00:00.000Z');
    const ticket = await createTicket({
      studentId: '2022-04189',
      studentName: 'Juan Dela Cruz',
      program: 'BSCS',
      documentType: 'Official TOR',
      quantity: 2,
      unitPrice: 350,
      claimantType: 'SELF',
      now,
    });

    expect(ticket.status).toBe(TICKET_STATUS.ACTIVE);
    expect(ticket.pin).toMatch(/^\d{3}-\d{3}$/);
    expect(ticket.totalAmount).toBe(700);
    expect(ticket.sha256Hash).toHaveLength(64);
    expect(new Date(ticket.expiresAt).getTime()).toBeGreaterThan(now.getTime());
  });

  it('requires representative name and digital consent for REPRESENTATIVE claims', async () => {
    await expect(
      createTicket({
        studentId: '2022-04189',
        studentName: 'Juan Dela Cruz',
        program: 'BSCS',
        documentType: 'Good Moral',
        quantity: 1,
        unitPrice: 120,
        claimantType: 'REPRESENTATIVE',
        representativeName: 'Maria',
        authorizationConsent: false,
      })
    ).rejects.toThrow('Digital Authorization Consent');
  });

  it('claims and burns QR on correct PIN (SELF -> CLAIMED, REP -> CLAIMED_BY_REP)', async () => {
    const selfTicket = await createTicket({
      studentId: '2022-04189',
      studentName: 'Juan Dela Cruz',
      program: 'BSCS',
      documentType: 'Official TOR',
      quantity: 1,
      unitPrice: 350,
      claimantType: 'SELF',
    });

    const selfClaim = verifyPinAndClaim(selfTicket, selfTicket.pin);
    expect(selfClaim.success).toBe(true);
    expect(selfClaim.ticket.status).toBe(TICKET_STATUS.CLAIMED);

    // Burn-on-print: second scan must be rejected
    const secondScan = evaluateTicketScan(selfClaim.ticket);
    expect(secondScan.allowed).toBe(false);
    expect(secondScan.effectiveStatus).toBe(TICKET_STATUS.CLAIMED);

    const repTicket = await createTicket({
      studentId: '2022-04189',
      studentName: 'Juan Dela Cruz',
      program: 'BSCS',
      documentType: 'Good Moral',
      quantity: 1,
      unitPrice: 120,
      claimantType: 'REPRESENTATIVE',
      representativeName: 'Maria Dela Cruz',
      authorizationConsent: true,
    });

    const repClaim = verifyPinAndClaim(repTicket, repTicket.pin);
    expect(repClaim.success).toBe(true);
    expect(repClaim.ticket.status).toBe(TICKET_STATUS.CLAIMED_BY_REP);
  });

  it('locks ticket after 3 wrong PIN attempts and supports Registrar unlock & PIN reset', async () => {
    const ticket = await createTicket({
      studentId: '2022-04189',
      studentName: 'Juan Dela Cruz',
      program: 'BSCS',
      documentType: 'COE',
      quantity: 1,
      unitPrice: 100,
    });

    const wrongPin = ticket.pin === '000-000' ? '111-111' : '000-000';
    const fail1 = verifyPinAndClaim(ticket, wrongPin);
    expect(fail1.success).toBe(false);
    expect(fail1.lockedNow).toBe(false);
    expect(fail1.ticket.failedAttempts).toBe(1);

    const fail2 = verifyPinAndClaim(fail1.ticket, wrongPin);
    expect(fail2.lockedNow).toBe(false);
    expect(fail2.ticket.failedAttempts).toBe(2);

    const fail3 = verifyPinAndClaim(fail2.ticket, wrongPin);
    expect(fail3.lockedNow).toBe(true);
    expect(fail3.ticket.status).toBe(TICKET_STATUS.LOCKED);

    const unlocked = unlockAndResetPin(fail3.ticket, '123456');
    expect(unlocked.status).toBe(TICKET_STATUS.ACTIVE);
    expect(unlocked.failedAttempts).toBe(0);
    expect(unlocked.pin).toBe('123-456');
  });

  it('rejects expired tickets on scan evaluation', async () => {
    const past = new Date('2025-01-01T00:00:00.000Z');
    const ticket = await createTicket({
      studentId: '2022-04189',
      studentName: 'Juan Dela Cruz',
      program: 'BSCS',
      documentType: 'COE',
      quantity: 1,
      unitPrice: 100,
      now: past,
    });

    const scan = evaluateTicketScan(ticket, new Date('2026-01-01T00:00:00.000Z'));
    expect(scan.allowed).toBe(false);
    expect(scan.effectiveStatus).toBe(TICKET_STATUS.EXPIRED);
  });
});
