import { useState } from 'react';
import { Activity, ServerCrash, KeyRound, CheckCircle2 } from 'lucide-react';
import { useSystem } from '../../context/SystemContext.jsx';
import { cryptoService } from '../../services/cryptoService.js';
import { SoftButton, SoftCard, SoftInset } from '../../components/soft/SoftUI.jsx';

export default function SystemHealthPage() {
  const { tickets, health, simulatePrimaryCrash, togglePrimaryCrash } = useSystem();
  const [cryptoPreview, setCryptoPreview] = useState(null);
  const [isEncrypting, setIsEncrypting] = useState(false);

  const handleRunCryptoDemo = async () => {
    const sample = tickets[0];
    if (!sample) return;
    setIsEncrypting(true);
    try {
      const envelope = await cryptoService.encryptArchivePayload({
        ticketId: sample.id,
        studentId: sample.studentId,
        documentType: sample.documentType,
        status: sample.status,
      });
      const verified = await cryptoService.decryptArchivePayload(envelope);
      setCryptoPreview({
        ticketId: sample.id,
        cipher: envelope.cipher,
        kem: envelope.kem,
        pqcTarget: envelope.pqcReadyTarget,
        sha256: envelope.sha256,
        ciphertextSnippet: envelope.ciphertext.slice(0, 64) + '…',
        integrityVerified: verified.integrityVerified,
      });
    } finally {
      setIsEncrypting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
          Resilience &amp; Cryptography
        </span>
        <h1 className="text-xl font-extrabold text-slate-900">
          System Health &amp; Crypto-Agility
        </h1>
        <p className="mt-0.5 text-xs text-slate-500">
          Live Primary/Backup failover simulation and post-quantum-ready Web Crypto archival verification.
        </p>
      </div>

      {/* Distributed Failover Card */}
      <SoftCard className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-800">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                Distributed Failover Controller
              </h2>
              <p className="text-xs text-slate-500">
                Active Node:{' '}
                <strong className="font-mono-code text-slate-800">{health.activeNode}</strong> ·
                Timeout Guard: 1500ms · Latency: {health.lastLatencyMs}ms
              </p>
            </div>
          </div>

          <SoftButton
            variant={simulatePrimaryCrash ? 'danger' : 'primary'}
            onClick={() => togglePrimaryCrash(!simulatePrimaryCrash)}
            className="text-xs"
          >
            <ServerCrash className="h-4 w-4" />
            {simulatePrimaryCrash ? 'Restore Primary Node' : 'Simulate Primary Crash'}
          </SoftButton>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <SoftInset className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-extrabold text-slate-900">Primary Node (:4001)</p>
              <p className="text-[11px] text-slate-500">Default read/write registrar cluster</p>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                simulatePrimaryCrash
                  ? 'bg-rose-100 text-rose-700'
                  : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              {simulatePrimaryCrash ? 'OFFLINE (SIMULATED)' : 'HEALTHY'}
            </span>
          </SoftInset>

          <SoftInset className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-extrabold text-slate-900">Backup Node (:4002)</p>
              <p className="text-[11px] text-slate-500">Automatic zero-downtime failover target</p>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                simulatePrimaryCrash
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              {simulatePrimaryCrash ? 'ACTIVE FAILOVER' : 'STANDBY READY'}
            </span>
          </SoftInset>
        </div>
      </SoftCard>

      {/* Crypto-Agility Inspector */}
      <SoftCard className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-800">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                Crypto-Agility &amp; Archival Security Inspector
              </h2>
              <p className="text-xs text-slate-500">
                Hybrid AES-256-GCM + RSA-OAEP-2048 envelope with swappable ML-KEM-768 (Kyber) adapter
              </p>
            </div>
          </div>

          <SoftButton
            variant="primary"
            onClick={handleRunCryptoDemo}
            disabled={isEncrypting}
            className="text-xs"
          >
            {isEncrypting ? 'Encrypting & Verifying…' : 'Run Live Web Crypto Archive Test'}
          </SoftButton>
        </div>

        {cryptoPreview && (
          <SoftInset className="mt-4 space-y-2 p-4 text-xs">
            <p className="flex items-center gap-1.5 font-extrabold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              Round-Trip Decrypted &amp; SHA-256 Integrity Verified ({cryptoPreview.ticketId})
            </p>
            <div className="grid gap-2 sm:grid-cols-3 text-[11px]">
              <div>
                <span className="text-slate-500">Symmetric Cipher:</span>{' '}
                <strong className="font-mono-code text-slate-800">{cryptoPreview.cipher}</strong>
              </div>
              <div>
                <span className="text-slate-500">Active KEM:</span>{' '}
                <strong className="font-mono-code text-slate-800">{cryptoPreview.kem}</strong>
              </div>
              <div>
                <span className="text-slate-500">PQC Upgrade Path:</span>{' '}
                <strong className="font-mono-code text-slate-800">{cryptoPreview.pqcTarget}</strong>
              </div>
            </div>
            <p className="font-mono-code break-all text-[10px] text-slate-500">
              SHA-256: {cryptoPreview.sha256}
            </p>
            <p className="font-mono-code break-all text-[10px] text-slate-400">
              Ciphertext: {cryptoPreview.ciphertextSnippet}
            </p>
          </SoftInset>
        )}
      </SoftCard>
    </div>
  );
}
