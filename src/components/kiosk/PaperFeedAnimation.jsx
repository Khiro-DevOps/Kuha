import { useEffect, useRef } from 'react';

/**
 * Realistic A4 sheet feeding out of a (virtual) kiosk printer slot at the bottom of the screen.
 * Rendered inside the SoftModal overlay: above the dimmed backdrop, directly behind the modal card.
 *
 * Motion is driven by a requestAnimationFrame physics loop (no CSS transitions):
 *  - printing: a damped spring follows the print progress, so the paper advances in soft
 *    "line-feed" pulses, with roller vibration while moving and a slight curl near the slot.
 *  - done: the printer feeds the last few centimetres, releases the sheet, and it glides up
 *    and out of view with a small natural drift and rotation.
 */

const COURSES = [
  ['GE 101', 'Understanding the Self', '3.0', '1.25'],
  ['GE 102', 'Readings in Philippine History', '3.0', '1.50'],
  ['GE 103', 'The Contemporary World', '3.0', '1.25'],
  ['MATH 101', 'Mathematics in the Modern World', '3.0', '1.75'],
  ['CS 101', 'Introduction to Computing', '3.0', '1.00'],
  ['CS 102', 'Computer Programming 1', '3.0', '1.25'],
  ['PE 101', 'Physical Fitness and Wellness', '2.0', '1.00'],
  ['NSTP 1', 'National Service Training Program 1', '3.0', '1.50'],
  ['GE 104', 'Purposive Communication', '3.0', '1.50'],
  ['GE 105', 'Art Appreciation', '3.0', '1.25'],
  ['CS 103', 'Computer Programming 2', '3.0', '1.50'],
  ['CS 104', 'Discrete Structures 1', '3.0', '1.75'],
  ['MATH 102', 'Calculus 1', '3.0', '2.00'],
  ['PE 102', 'Rhythmic Activities', '2.0', '1.25'],
  ['NSTP 2', 'National Service Training Program 2', '3.0', '1.25'],
  ['CS 201', 'Data Structures and Algorithms', '3.0', '1.50'],
];

const MAX_EMERGED = 0.9; // fraction of the sheet visible while still held by the rollers

export default function PaperFeedAnimation({ progress = 0, phase = 'printing', ticket = null }) {
  const paperRef = useRef(null);
  const progressRef = useRef(progress);
  const phaseRef = useRef(phase);

  useEffect(() => {
    progressRef.current = progress;
    phaseRef.current = phase;
  }, [progress, phase]);

  useEffect(() => {
    const el = paperRef.current;
    if (!el) return undefined;

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let raf = 0;
    let last = performance.now();
    let t = 0;

    // Feed state (fractions of the sheet height)
    let emerged = 0;
    let vel = 0;

    // Eject state
    let stage = 'feeding'; // 'feeding' | 'finalFeed' | 'release' | 'gone'
    let stageTime = 0;
    let ejectY = 0;
    let ejectVy = 0;
    let ejectX = 0;
    let ejectRot = 0;
    const drift = (Math.random() - 0.5) * 2; // -1..1 direction for the release drift

    const render = (y, x, rotX, rotZ) => {
      el.style.transform = `translate3d(calc(-50% + ${x.toFixed(2)}px), ${y.toFixed(2)}px, 0) perspective(1600px) rotateX(${rotX.toFixed(3)}deg) rotateZ(${rotZ.toFixed(3)}deg)`;
    };

    const springTo = (target, dt, stiffness, dampingRatio) => {
      const damping = 2 * Math.sqrt(stiffness) * dampingRatio;
      const accel = stiffness * (target - emerged) - damping * vel;
      vel += accel * dt;
      emerged += vel * dt;
    };

    const frame = (now) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      t += dt;
      stageTime += dt;

      const H = el.offsetHeight || 1;
      const currentPhase = phaseRef.current;

      if (stage === 'feeding' && currentPhase === 'done') {
        stage = 'finalFeed';
        stageTime = 0;
      }

      if (reduceMotion) {
        if (currentPhase === 'done') {
          el.style.opacity = '0';
          return;
        }
        emerged = (Math.min(100, progressRef.current) / 100) * MAX_EMERGED;
        render(H * (1 - emerged), 0, 0, 0);
        raf = requestAnimationFrame(frame);
        return;
      }

      if (stage === 'feeding' || stage === 'finalFeed') {
        const target =
          stage === 'finalFeed'
            ? 1.02 // push the trailing edge out of the rollers
            : (Math.min(100, Math.max(0, progressRef.current)) / 100) * MAX_EMERGED;

        // Soft line-feed pulses: the spring smooths the stepped progress into gentle surges.
        springTo(target, dt, stage === 'finalFeed' ? 55 : 38, 0.92);
        if (emerged < 0) {
          emerged = 0;
          vel = 0;
        }

        const speed = Math.abs(vel);
        // Roller vibration only while the paper is moving
        const vibration = Math.sin(t * 95) * Math.min(1, speed * 6) * 0.45;
        const sway = Math.sin(t * 0.8) * 1.2;
        const x = vibration + sway;
        // The sheet curls back near the slot and flattens as more of it comes out
        const rotX = (1 - Math.min(1, emerged / MAX_EMERGED)) * 16 + Math.min(4, speed * 8);
        const rotZ = Math.sin(t * 0.6) * 0.25;
        const y = H * (1 - emerged);

        render(y, x, rotX, rotZ);

        if (stage === 'finalFeed' && (emerged >= 1 || stageTime > 0.9)) {
          stage = 'release';
          stageTime = 0;
          ejectY = y;
          ejectVy = -Math.max(60, vel * H); // carry the current feed speed (px/s, upward)
          ejectX = x;
          ejectRot = rotZ;
        }
      } else if (stage === 'release') {
        // Ease into an upward glide with a gentle sideways drift and rotation
        const lift = Math.min(1, stageTime / 0.6);
        ejectVy -= (900 + 2600 * lift) * dt;
        ejectY += ejectVy * dt;
        ejectX += drift * 60 * lift * dt;
        ejectRot += drift * 3.2 * lift * dt;
        const rotX = Math.max(0, 6 * (1 - lift));

        render(ejectY, ejectX, rotX, ejectRot);

        if (ejectY < -(window.innerHeight + H * 0.2)) {
          stage = 'gone';
          el.style.visibility = 'hidden';
          return;
        }
      }

      raf = requestAnimationFrame(frame);
    };

    render(el.offsetHeight || window.innerHeight, 0, 16, 0);
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  const issued = new Date(ticket?.claimedAt || Date.now()).toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden="true">
      <div
        ref={paperRef}
        className="kiosk-paper absolute bottom-0 left-1/2"
        style={{ transform: 'translate3d(-50%, 100vh, 0)' }}
      >
        <div className="kiosk-paper-ink flex h-full flex-col px-[4.5em] pb-[4em] pt-[4.5em]">
          {/* Letterhead */}
          <div className="flex items-center gap-[1.6em] border-b-[0.2em] border-double border-[#1f2430] pb-[1.4em]">
            <svg viewBox="0 0 100 100" className="h-[6.5em] w-[6.5em] shrink-0">
              <circle cx="50" cy="50" r="47" fill="none" stroke="#1f3a8a" strokeWidth="3" />
              <circle cx="50" cy="50" r="38" fill="none" stroke="#1f3a8a" strokeWidth="1.2" />
              <path
                d="M50 22 L56 40 L75 40 L60 51 L66 70 L50 58 L34 70 L40 51 L25 40 L44 40 Z"
                fill="#1f3a8a"
                opacity="0.85"
              />
            </svg>
            <div className="flex-1 text-center">
              <p className="text-[0.95em] tracking-[0.12em]">Republic of the Philippines</p>
              <p className="mt-[0.2em] text-[1.6em] font-bold tracking-[0.06em]">
                OFFICE OF THE UNIVERSITY REGISTRAR
              </p>
              <p className="mt-[0.15em] text-[1.05em] italic">Records &amp; Credentials Section</p>
            </div>
            <div className="w-[6.5em] shrink-0" />
          </div>

          <p className="mt-[1.8em] text-center text-[1.55em] font-bold tracking-[0.18em]">
            {(ticket?.documentType || 'Official Transcript of Records').toUpperCase()}
          </p>

          {/* Student information */}
          <div className="mt-[1.6em] grid grid-cols-2 gap-x-[3em] gap-y-[0.55em] text-[1.05em]">
            <p>
              <span className="text-[#5b6170]">Name: </span>
              <strong>{(ticket?.studentName || 'Juan Dela Cruz').toUpperCase()}</strong>
            </p>
            <p>
              <span className="text-[#5b6170]">Student No.: </span>
              <strong>{ticket?.studentId || '2022-04189'}</strong>
            </p>
            <p>
              <span className="text-[#5b6170]">Program: </span>
              {ticket?.program || 'BS Computer Science'}
            </p>
            <p>
              <span className="text-[#5b6170]">Date Issued: </span>
              {issued}
            </p>
          </div>

          {/* Course table */}
          <div className="mt-[1.6em] flex-1 border-[0.1em] border-[#1f2430]">
            <div className="grid grid-cols-[7em_1fr_4em_4em] border-b-[0.1em] border-[#1f2430] bg-[#1f2430]/[0.04] px-[0.8em] py-[0.45em] text-[0.95em] font-bold">
              <span>Course</span>
              <span>Descriptive Title</span>
              <span className="text-center">Units</span>
              <span className="text-center">Grade</span>
            </div>
            {COURSES.map(([code, title, units, grade], i) => (
              <div
                key={code}
                className={`grid grid-cols-[7em_1fr_4em_4em] px-[0.8em] py-[0.32em] text-[0.95em] ${
                  i === 7 ? 'border-b-[0.08em] border-dashed border-[#9aa0ab]' : ''
                }`}
              >
                <span>{code}</span>
                <span>{title}</span>
                <span className="text-center">{units}</span>
                <span className="text-center">{grade}</span>
              </div>
            ))}
            <p className="mt-[0.4em] text-center text-[0.85em] italic text-[#5b6170]">
              — nothing follows —
            </p>
          </div>

          {/* Certification & signature */}
          <div className="mt-[1.8em] flex items-end justify-between gap-[2em]">
            <div className="max-w-[55%] text-[0.85em] leading-[1.45] text-[#3d4350]">
              <p>
                I hereby certify that the foregoing records of the above-named student are true and
                correct as reflected in the official files of this Office.
              </p>
              <p className="mt-[0.6em] italic">Not valid without the University dry seal.</p>
            </div>
            <div className="text-center">
              <p className="font-['Brush_Script_MT',cursive] text-[2.2em] leading-none text-[#1f3a8a]">
                M. Santos
              </p>
              <div className="mt-[0.2em] h-[0.08em] w-[14em] bg-[#1f2430]" />
              <p className="mt-[0.3em] text-[0.95em] font-bold">MARIA L. SANTOS</p>
              <p className="text-[0.85em] italic">University Registrar</p>
            </div>
          </div>

          <div className="mt-[1.4em] flex items-center justify-between border-t-[0.08em] border-[#9aa0ab] pt-[0.6em] text-[0.75em] text-[#5b6170]">
            <span>Ref: {ticket?.id || 'TKT-2026-0000'}</span>
            <span>Printed via Kuha Express Kiosk · Page 1 of 1</span>
          </div>
        </div>
      </div>

      {/* Printer output slot: shades the part of the sheet still inside the printer */}
      <div className="absolute inset-x-0 bottom-0 h-[14vh] bg-gradient-to-t from-slate-950/55 via-slate-950/15 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-[10px] bg-slate-950 shadow-[0_-2px_6px_rgba(2,6,23,0.6)]" />
    </div>
  );
}
