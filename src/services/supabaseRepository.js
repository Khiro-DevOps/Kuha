import { supabase } from './supabaseClient.js';

/**
 * Snake-case (Postgres) <-> Camel-case (Frontend) Mappers
 */
function mapTicketFromDb(row) {
  return {
    id: row.id,
    studentId: row.student_id,
    studentName: row.student_name,
    program: row.program,
    documentType: row.document_type,
    quantity: Number(row.quantity),
    unitPrice: Number(row.unit_price),
    totalAmount: Number(row.total_amount),
    paymentMethod: row.payment_method,
    claimantType: row.claimant_type,
    representativeName: row.representative_name || '',
    authorizationConsent: Boolean(row.authorization_consent),
    pin: row.pin,
    status: row.status,
    failedAttempts: Number(row.failed_attempts || 0),
    sha256Hash: row.sha256_hash,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    claimedAt: row.claimed_at || null,
  };
}

function mapTicketToDb(ticket) {
  return {
    id: ticket.id,
    student_id: ticket.studentId,
    student_name: ticket.studentName,
    program: ticket.program || '',
    document_type: ticket.documentType,
    quantity: Number(ticket.quantity),
    unit_price: Number(ticket.unitPrice),
    total_amount: Number(ticket.totalAmount),
    payment_method: ticket.paymentMethod,
    claimant_type: ticket.claimantType,
    representative_name: ticket.representativeName || '',
    authorization_consent: Boolean(ticket.authorizationConsent),
    pin: ticket.pin,
    status: ticket.status,
    failed_attempts: Number(ticket.failedAttempts || 0),
    sha256_hash: ticket.sha256Hash,
    created_at: ticket.createdAt,
    expires_at: ticket.expiresAt,
    claimed_at: ticket.claimedAt || null,
  };
}

function mapAuditFromDb(row) {
  return {
    id: row.id,
    eventType: row.event_type,
    actor: row.actor,
    ticketId: row.ticket_id || null,
    details: row.details,
    nodeId: row.node_id,
    timestamp: row.created_at,
  };
}

function mapUserFromDb(row) {
  return {
    id: row.id,
    role: row.role,
    email: row.email,
    name: row.name,
    studentId: row.student_id || '',
    program: row.program || '',
    title: row.title || '',
    terminalLocation: row.terminal_location || '',
    badgeLabel: row.badge_label || '',
  };
}

export const supabaseRepository = {
  async authenticateUser(email, password, expectedRole = null) {
    if (!supabase) return null;

    let query = supabase
      .from('users')
      .select('*')
      .eq('email', String(email || '').trim().toLowerCase())
      .eq('password', password);

    if (expectedRole) {
      query = query.eq('role', expectedRole);
    }

    const { data, error } = await query.maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapUserFromDb(data) : null;
  },

  async findUserByRole(role) {
    if (!supabase) return null;
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('role', role)
      .limit(1)
      .maybeSingle();

    if (error) throw new Error(error.message);
    return data ? mapUserFromDb(data) : null;
  },

  async fetchAllState() {
    if (!supabase) return null;

    const [ticketsRes, logsRes] = await Promise.all([
      supabase.from('tickets').select('*').order('created_at', { ascending: false }),
      supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(200),
    ]);

    if (ticketsRes.error) throw new Error(ticketsRes.error.message);
    if (logsRes.error) throw new Error(logsRes.error.message);

    return {
      tickets: (ticketsRes.data || []).map(mapTicketFromDb),
      auditLogs: (logsRes.data || []).map(mapAuditFromDb),
    };
  },

  async insertTicket(ticket) {
    if (!supabase) return ticket;
    const { error } = await supabase.from('tickets').insert(mapTicketToDb(ticket));
    if (error) throw new Error(error.message);
    return ticket;
  },

  async updateTicket(ticket) {
    if (!supabase) return ticket;
    const { error } = await supabase
      .from('tickets')
      .update({
        pin: ticket.pin,
        status: ticket.status,
        failed_attempts: ticket.failedAttempts,
        claimed_at: ticket.claimedAt || null,
      })
      .eq('id', ticket.id);
    if (error) throw new Error(error.message);
    return ticket;
  },

  async insertAuditLog(log) {
    if (!supabase) return log;
    const { error } = await supabase.from('audit_logs').insert({
      id: log.id,
      event_type: log.eventType,
      actor: log.actor,
      ticket_id: log.ticketId || null,
      details: log.details,
      node_id: log.nodeId,
      created_at: log.timestamp,
    });
    if (error) throw new Error(error.message);
    return log;
  },

  async clearOperationalTables() {
    if (!supabase) return;
    await Promise.all([
      supabase.from('tickets').delete().neq('id', ''),
      supabase.from('audit_logs').delete().neq('id', ''),
    ]);
  },

  subscribeRealtime(onChange) {
    if (!supabase) return () => {};

    const channel = supabase
      .channel('registrar-express-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tickets' },
        () => onChange()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'audit_logs' },
        () => onChange()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },
};
