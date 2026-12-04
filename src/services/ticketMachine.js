import { computeSha256 } from './cryptoService.js';

export const TICKET_STATUS = {
  ACTIVE: 'ACTIVE',
  CLAIMED: 'CLAIMED',
  CLAIMED_BY_REP: 'CLAIMED_BY_REP',
  LOCKED: 'LOCKED',
  EXPIRED: 'EXPIRED',
};

export const MAX_PIN_ATTEMPTS = 3;
export const TICKET_TTL_DAYS = 30;
export const DEPLOYMENT_BASE_URL = (
  import.meta.env?.VITE_APP_URL || 'https://kuha-beta.vercel.app'
).replace(/\/+$/, '');

export function buildQrTicketUrl(ticket) {
  if (!ticket) return DEPLOYMENT_BASE_URL;
  const hashPrefix = String(ticket.sha256Hash || '').slice(0, 16);
  const params = new URLSearchParams({ ticket: ticket.id });
  if (hashPrefix) params.set('hash', hashPrefix);
  return `${DEPLOYMENT_BASE_URL}/kiosk?${params.toString()}`;
}

export function generatePin() {
  const digits = Array.from({ length: 6 }, () => Math.floor(Math.random() * 10)).join('');
  return `${digits.slice(0, 3)}-${digits.slice(3)}`;
}

export function normalizePin(pin) {
  return String(pin || '').replace(/\D/g, '');
}

export function formatPin(pin) {
  const clean = normalizePin(pin).slice(0, 6);
  if (clean.length <= 3) return clean;
  return `${clean.slice(0, 3)}-${clean.slice(3)}`;
}

export function generateTicketId() {
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `TKT-2026-${suffix}`;
}

export async function createTicket({
  studentId,
  studentName,
  program,
  documentType,
  quantity,
  unitPrice,
  claimantType = 'SELF',
  representativeName = '',
  authorizationConsent = false,
  paymentMethod = 'GCash',
  now = new Date(),
}) {
  if (claimantType === 'REPRESENTATIVE') {
    if (!representativeName.trim()) {
      throw new Error('Representative full name is required.');
    }
    if (!authorizationConsent) {
      throw new Error('Digital Authorization Consent must be accepted.');
    }
  }

  const createdAt = now.toISOString();
  const expiresAt = new Date(
    now.getTime() + TICKET_TTL_DAYS * 24 * 60 * 60 * 1000
  ).toISOString();

  const id = generateTicketId();
  const pin = generatePin();
  const totalAmount = Number(unitPrice) * Number(quantity);

  const hashPayload = {
    id,
    studentId,
    documentType,
    quantity: Number(quantity),
    claimantType,
    representativeName: claimantType === 'REPRESENTATIVE' ? representativeName.trim() : '',
    createdAt,
  };

  const sha256Hash = await computeSha256(hashPayload);

  return {
    id,
    studentId,
    studentName,
    program,
    documentType,
    quantity: Number(quantity),
    unitPrice: Number(unitPrice),
    totalAmount,
    paymentMethod,
    claimantType,
    representativeName: claimantType === 'REPRESENTATIVE' ? representativeName.trim() : '',
    authorizationConsent: claimantType === 'REPRESENTATIVE' ? Boolean(authorizationConsent) : false,
    pin,
    status: TICKET_STATUS.ACTIVE,
    failedAttempts: 0,
    createdAt,
    expiresAt,
    claimedAt: null,
    sha256Hash,
  };
}

/**
 * Evaluates a QR scan without mutating state unless expired.
 */
export function evaluateTicketScan(ticket, now = new Date()) {
  if (!ticket) {
    return {
      allowed: false,
      effectiveStatus: 'NOT_FOUND',
      reason: 'Ticket ID not found in Registrar records.',
    };
  }

  if (
    ticket.status === TICKET_STATUS.CLAIMED ||
    ticket.status === TICKET_STATUS.CLAIMED_BY_REP
  ) {
    return {
      allowed: false,
      effectiveStatus: ticket.status,
      reason: 'This QR Claim Ticket has already been printed and burned.',
    };
  }

  if (ticket.status === TICKET_STATUS.LOCKED) {
    return {
      allowed: false,
      effectiveStatus: TICKET_STATUS.LOCKED,
      reason:
        'Ticket is LOCKED after 3 failed PIN attempts. Please proceed to Station 2 (Registrar Counter) with valid ID.',
    };
  }

  const isPastExpiry =
    ticket.status === TICKET_STATUS.EXPIRED ||
    new Date(ticket.expiresAt).getTime() < now.getTime();

  if (isPastExpiry) {
    return {
      allowed: false,
      effectiveStatus: TICKET_STATUS.EXPIRED,
      reason: 'This QR Claim Ticket has expired (30-day claiming window passed).',
    };
  }

  return {
    allowed: true,
    effectiveStatus: TICKET_STATUS.ACTIVE,
    reason: 'Ticket verified. Enter 6-digit PIN to print and claim.',
  };
}

/**
 * Verifies the 6-digit PIN at Station 1 Express Kiosk.
 * - Correct PIN: transitions to CLAIMED or CLAIMED_BY_REP and burns QR.
 * - Wrong PIN: increments failedAttempts; at 3, transitions to LOCKED.
 */
export function verifyPinAndClaim(ticket, enteredPin, now = new Date()) {
  const scanCheck = evaluateTicketScan(ticket, now);
  if (!scanCheck.allowed) {
    return {
      success: false,
      lockedNow: false,
      ticket:
        scanCheck.effectiveStatus === TICKET_STATUS.EXPIRED &&
        ticket &&
        ticket.status !== TICKET_STATUS.EXPIRED
          ? { ...ticket, status: TICKET_STATUS.EXPIRED }
          : ticket,
      eventType: null,
      message: scanCheck.reason,
    };
  }

  const expected = normalizePin(ticket.pin);
  const provided = normalizePin(enteredPin);

  if (expected === provided && provided.length === 6) {
    const nextStatus =
      ticket.claimantType === 'REPRESENTATIVE'
        ? TICKET_STATUS.CLAIMED_BY_REP
        : TICKET_STATUS.CLAIMED;

    const updatedTicket = {
      ...ticket,
      status: nextStatus,
      claimedAt: now.toISOString(),
    };

    return {
      success: true,
      lockedNow: false,
      ticket: updatedTicket,
      eventType:
        nextStatus === TICKET_STATUS.CLAIMED_BY_REP
          ? 'CLAIMED_BY_REP'
          : 'DOCUMENT_PRINTED',
      message:
        nextStatus === TICKET_STATUS.CLAIMED_BY_REP
          ? `Authorized representative (${ticket.representativeName}) verified. Printing document & burning QR.`
          : 'PIN verified. Printing official document & burning QR.',
    };
  }

  const nextAttempts = (ticket.failedAttempts || 0) + 1;
  const lockedNow = nextAttempts >= MAX_PIN_ATTEMPTS;

  const updatedTicket = {
    ...ticket,
    failedAttempts: nextAttempts,
    status: lockedNow ? TICKET_STATUS.LOCKED : TICKET_STATUS.ACTIVE,
  };

  return {
    success: false,
    lockedNow,
    remainingAttempts: Math.max(0, MAX_PIN_ATTEMPTS - nextAttempts),
    ticket: updatedTicket,
    eventType: lockedNow ? 'TICKET_LOCKED' : 'PIN_FAILED',
    message: lockedNow
      ? '3 incorrect PIN attempts reached. Ticket is now LOCKED — proceed to Station 2 (Registrar Counter).'
      : `Incorrect PIN. ${MAX_PIN_ATTEMPTS - nextAttempts} attempt(s) remaining before lockout.`,
  };
}

/**
 * Registrar Station 2 override: verifies physical ID, unlocks ticket, and issues a fresh PIN.
 */
export function unlockAndResetPin(ticket, newPin = generatePin()) {
  if (!ticket) {
    throw new Error('Ticket is required to unlock.');
  }
  return {
    ...ticket,
    status: TICKET_STATUS.ACTIVE,
    failedAttempts: 0,
    pin: formatPin(newPin),
  };
}
