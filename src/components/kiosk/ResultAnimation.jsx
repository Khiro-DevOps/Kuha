/**
 * Animated status icon for kiosk result modals.
 * variant 'success' → drawn check mark with a pop + pulse ring.
 * variant 'fail'    → drawn X mark with a pop, pulse ring and shake.
 */
export default function ResultAnimation({ variant = 'success' }) {
  const ok = variant === 'success';
  const stroke = ok ? '#10b981' : '#f43f5e';
  const fill = ok ? '#ecfdf5' : '#fff1f2';

  return (
    <div className={`relative mx-auto h-20 w-20 ${ok ? '' : 'kiosk-shake'}`}>
      <span
        className="kiosk-ring absolute inset-0 rounded-full"
        style={{ backgroundColor: stroke }}
      />
      <svg viewBox="0 0 52 52" className="kiosk-pop relative h-20 w-20" fill="none">
        <circle
          cx="26"
          cy="26"
          r="24"
          fill={fill}
          stroke={stroke}
          strokeWidth="2.5"
          className="kiosk-draw"
          style={{ strokeDasharray: 151, strokeDashoffset: 151 }}
        />
        {ok ? (
          <path
            d="M15 27l7 7 15-15"
            stroke={stroke}
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="kiosk-draw"
            style={{ strokeDasharray: 36, strokeDashoffset: 36, animationDelay: '0.45s' }}
          />
        ) : (
          <>
            <path
              d="M18 18l16 16"
              stroke={stroke}
              strokeWidth="4"
              strokeLinecap="round"
              className="kiosk-draw"
              style={{ strokeDasharray: 23, strokeDashoffset: 23, animationDelay: '0.45s' }}
            />
            <path
              d="M34 18L18 34"
              stroke={stroke}
              strokeWidth="4"
              strokeLinecap="round"
              className="kiosk-draw"
              style={{ strokeDasharray: 23, strokeDashoffset: 23, animationDelay: '0.65s' }}
            />
          </>
        )}
      </svg>
    </div>
  );
}
