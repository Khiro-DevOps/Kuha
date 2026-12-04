import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, CameraOff, AlertCircle } from 'lucide-react';
import { SoftButton } from './soft/SoftUI.jsx';

function extractTicketId(rawQrValue) {
  const trimmed = String(rawQrValue || '').trim();
  if (!trimmed) return '';

  // Support deployment URLs like https://kuha-beta.vercel.app/kiosk?ticket=TKT-2026-8841
  try {
    const parsedUrl = new URL(trimmed);
    const fromQuery =
      parsedUrl.searchParams.get('ticket') || parsedUrl.searchParams.get('ticketId');
    if (fromQuery) {
      return fromQuery.trim();
    }
  } catch {
    // Not a URL; try JSON or plain text
  }

  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed.ticketId === 'string') {
      return parsed.ticketId.trim();
    }
  } catch {
    // Plain text Ticket ID
  }
  return trimmed;
}

export default function QrCameraScanner({ onScan }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);

  const [isActive, setIsActive] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState('');

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const scanFrame = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !streamRef.current) return;

    if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'attemptBoth',
        });

        if (decoded?.data) {
          const ticketId = extractTicketId(decoded.data);
          if (ticketId) {
            stopCamera();
            onScan(ticketId);
            return;
          }
        }
      }
    }

    rafRef.current = requestAnimationFrame(scanFrame);
  }, [onScan, stopCamera]);

  const startCamera = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Camera access is not supported in this browser or context (requires localhost/HTTPS).');
      return;
    }

    setIsStarting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setIsActive(true);

      // Attach stream after video element renders
      requestAnimationFrame(async () => {
        if (videoRef.current && streamRef.current) {
          videoRef.current.srcObject = streamRef.current;
          try {
            await videoRef.current.play();
            rafRef.current = requestAnimationFrame(scanFrame);
          } catch {
            setError('Unable to start camera video playback.');
            stopCamera();
          }
        }
      });
    } catch (err) {
      if (err?.name === 'NotAllowedError') {
        setError('Camera permission denied. Please allow camera access in your browser settings.');
      } else if (err?.name === 'NotFoundError') {
        setError('No camera device detected on this machine.');
      } else {
        setError(err?.message || 'Unable to access camera.');
      }
      stopCamera();
    } finally {
      setIsStarting(false);
    }
  };

  return (
    <div className="flex w-full flex-1 flex-col">
      {!isActive ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white px-4 py-6 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-700">
            <Camera className="h-6 w-6" />
          </div>
          <p className="text-xs font-bold text-slate-800">
            Scan Student QR Claim Ticket via Camera
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Point webcam or tablet camera at the student&apos;s QR code
          </p>
          <SoftButton
            variant="primary"
            onClick={startCamera}
            disabled={isStarting}
            className="mt-4 px-5 py-2.5 text-xs"
          >
            <Camera className="h-4 w-4" />
            {isStarting ? 'Requesting Camera…' : 'Access Camera'}
          </SoftButton>
        </div>
      ) : (
        <div className="fixed inset-0 z-50 flex flex-col bg-slate-950">
          {/* Full-Screen Mirrored Video Feed */}
          <video
            ref={videoRef}
            playsInline
            muted
            className="h-full w-full -scale-x-100 object-cover"
          />

          {/* Top Bar Overlay */}
          <div className="absolute top-0 right-0 left-0 flex items-center justify-between bg-slate-950/75 px-5 py-4 text-white backdrop-blur-sm">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                Station 1 · Express Kiosk Optical Scanner
              </p>
              <p className="text-[11px] text-slate-400">
                Mirrored Full-Screen View · Scanning automatically
              </p>
            </div>
            <SoftButton
              onClick={stopCamera}
              className="bg-white px-4 py-2 text-xs font-bold text-slate-900"
            >
              <CameraOff className="h-4 w-4" />
              Close Camera
            </SoftButton>
          </div>

          {/* Centered Scan Frame Overlay */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-64 w-64 rounded-2xl border-2 border-white/90 shadow-[0_0_0_9999px_rgba(2,6,23,0.55)] sm:h-72 sm:w-72" />
          </div>

          {/* Bottom Instruction Bar */}
          <div className="absolute right-0 bottom-6 left-0 flex justify-center px-4">
            <span className="rounded-full bg-slate-900/85 px-5 py-2.5 text-xs font-semibold text-white shadow-lg">
              Hold your Student QR Claim Ticket inside the frame…
            </span>
          </div>
        </div>
      )}

      <canvas ref={canvasRef} className="hidden" />

      {error && (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-left text-xs font-medium text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
