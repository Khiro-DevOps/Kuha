export default function PrintableDocument({ ticket }) {
  if (!ticket) return null;

  return (
    <div className="print-only mx-auto max-w-2xl border-2 border-slate-900 p-10 text-slate-900">
      <div className="border-b-2 border-slate-800 pb-4 text-center">
        <p className="text-xs font-bold tracking-[0.25em] uppercase text-slate-600">
          Republic of the Philippines · Office of the University Registrar
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight">
          OFFICIAL REGISTRAR DOCUMENT
        </h1>
        <p className="mt-1 text-xs text-slate-600">
          Generated On-Demand via Registrar Express Kiosk (Station 1)
        </p>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 text-sm">
        <div>
          <p className="text-xs font-semibold uppercase text-slate-500">Student Name</p>
          <p className="font-bold">{ticket.studentName}</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase text-slate-500">Student ID</p>
          <p className="font-mono-code font-bold">{ticket.studentId}</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase text-slate-500">Program</p>
          <p className="font-semibold">{ticket.program}</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase text-slate-500">Ticket Reference</p>
          <p className="font-mono-code font-bold">{ticket.id}</p>
        </div>
      </div>

      <div className="mt-6 rounded-lg border border-slate-300 bg-slate-50 p-5">
        <p className="text-xs font-semibold uppercase text-slate-500">Document Requested</p>
        <p className="mt-1 text-xl font-extrabold">{ticket.documentType}</p>
        <div className="mt-3 flex flex-wrap gap-6 text-xs text-slate-700">
          <span>
            <strong>Copies:</strong> {ticket.quantity}
          </span>
          <span>
            <strong>Claimant:</strong>{' '}
            {ticket.claimantType === 'REPRESENTATIVE'
              ? `Authorized Representative (${ticket.representativeName})`
              : 'Self-Claim (Student)'}
          </span>
          <span>
            <strong>Issued At:</strong>{' '}
            {new Date(ticket.claimedAt || Date.now()).toLocaleString()}
          </span>
        </div>
      </div>

      <div className="mt-8 border-t border-slate-300 pt-4 text-xs text-slate-600">
        <p className="font-semibold text-slate-800">
          Cryptographic Integrity Verification (SHA-256)
        </p>
        <p className="font-mono-code mt-1 break-all text-[11px]">{ticket.sha256Hash}</p>
        <p className="mt-2 italic">
          This QR Claim Ticket has been permanently burned upon printing to prevent
          unauthorized duplication.
        </p>
      </div>
    </div>
  );
}
