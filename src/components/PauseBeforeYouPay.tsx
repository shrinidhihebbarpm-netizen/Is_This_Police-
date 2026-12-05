import { useEffect, useState } from 'react';
import { PhoneCall, Timer } from 'lucide-react';

interface PauseBeforeYouPayProps {
  /** Incremented whenever a new DANGER result arrives so the 60s timer restarts cleanly. */
  readonly resetKey: number;
}

const PAUSE_SECONDS = 60;

/**
 * Mandatory 60-second cooling-off card shown on DANGER results to break the scammer's
 * manufactured panic before the victim sends money or shares banking details.
 */
export function PauseBeforeYouPay({ resetKey }: PauseBeforeYouPayProps) {
  const [secondsLeft, setSecondsLeft] = useState(PAUSE_SECONDS);

  useEffect(() => {
    setSecondsLeft(PAUSE_SECONDS);
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [resetKey]);

  const progressPct = Math.round(((PAUSE_SECONDS - secondsLeft) / PAUSE_SECONDS) * 100);

  return (
    <section
      aria-label="Pause before you pay safety countdown"
      data-testid="pause-before-you-pay"
      className="aegis-glass-panel aegis-rise p-6 sm:p-7 border-[#B3261E]/40 bg-[linear-gradient(135deg,rgba(255,255,255,0.68),rgba(179,38,30,0.08))]"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-[#B3261E] font-semibold text-[18px] tracking-[-0.015em]">
            <Timer className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Pause Before You Pay</span>
          </div>
          <h2 className="text-[24px] sm:text-[28px] font-semibold text-[#020C21] leading-snug tracking-[-0.025em]">
            Do not send money. Call a family member first.
          </h2>
          <p className="text-[20px] text-[#0F182F] leading-relaxed">
            Scammers rush you so you cannot think clearly. Take a breath, hang up, and talk to
            someone you trust before paying a single rupee.
          </p>
        </div>

        <div className="flex flex-col items-center justify-center rounded-[22px] bg-white/80 border border-[#B3261E]/35 px-6 py-4 shrink-0 min-w-[136px] shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_10px_24px_rgba(179,38,30,0.08)]">
          <span
            className="aegis-tabular text-[42px] font-semibold leading-none tracking-[-0.03em] text-[#B3261E]"
            aria-label={`${secondsLeft} seconds remaining`}
          >
            {secondsLeft}s
          </span>
          <span className="mt-1.5 text-[15px] font-medium text-[#59627E]">
            {secondsLeft > 0 ? 'wait timer' : 'time to verify'}
          </span>
        </div>
      </div>

      <div
        className="aegis-big-meter mt-5"
        role="progressbar"
        aria-valuenow={PAUSE_SECONDS - secondsLeft}
        aria-valuemin={0}
        aria-valuemax={PAUSE_SECONDS}
        aria-label="60 second cooling off timer progress"
      >
        <i className="tone-DANGER" style={{ width: `${progressPct}%` }} />
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3.5">
        <a
          href="tel:1930"
          className="aegis-danger-btn min-h-[56px] px-7 py-3 text-[20px] whitespace-nowrap no-underline"
        >
          <PhoneCall className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>Call 1930</span>
        </a>
        {secondsLeft === 0 && (
          <button
            type="button"
            onClick={() => setSecondsLeft(PAUSE_SECONDS)}
            className="aegis-light-btn min-h-[56px] px-6 py-3 text-[19px] whitespace-nowrap"
          >
            Restart 60s pause
          </button>
        )}
      </div>
    </section>
  );
}
