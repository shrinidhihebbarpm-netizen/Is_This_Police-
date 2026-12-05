import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  MessageCircle,
  PhoneCall,
  ShieldAlert,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { CheckResponse } from '../types.ts';
import { buildWhatsAppShareUrl } from '../utils/safeUrl.ts';
import { ClaimCard } from './ClaimCard.tsx';
import { PauseBeforeYouPay } from './PauseBeforeYouPay.tsx';
import { StageProgressBar } from './StageProgressBar.tsx';

interface ResultPanelProps {
  readonly result: CheckResponse;
  readonly dangerResetKey: number;
}

const BANNER_CONFIG = {
  DANGER: {
    heading: 'THIS IS A SCAM',
    subtext:
      'Hang up right now. Real police, CBI, or RBI will never arrest you on a call or ask you to move money.',
    colorClass: 'text-[#B3261E]',
    panelTint:
      'border-[#B3261E]/45 bg-[linear-gradient(135deg,rgba(255,255,255,0.78),rgba(179,38,30,0.10))]',
    iconWrap: 'bg-[#B3261E]/12 text-[#B3261E]',
    meterTone: 'tone-DANGER',
    meterLabel: 'High scam risk',
    Icon: ShieldAlert,
  },
  CAUTION: {
    heading: 'BE CAREFUL',
    subtext:
      'This call has warning signs of a scam. Do not share OTPs, Aadhaar, or bank details.',
    colorClass: 'text-[#B26A00]',
    panelTint:
      'border-[#B26A00]/45 bg-[linear-gradient(135deg,rgba(255,255,255,0.78),rgba(178,106,0,0.09))]',
    iconWrap: 'bg-[#B26A00]/12 text-[#B26A00]',
    meterTone: 'tone-CAUTION',
    meterLabel: 'Suspicious warning signs',
    Icon: AlertTriangle,
  },
  SAFE: {
    heading: 'Looks safe',
    subtext:
      'No digital-arrest or fake police claims were found. Still never share OTPs or PINs on a phone call.',
    colorClass: 'text-[#2E7D32]',
    panelTint:
      'border-[#2E7D32]/40 bg-[linear-gradient(135deg,rgba(255,255,255,0.78),rgba(46,125,50,0.08))]',
    iconWrap: 'bg-[#2E7D32]/12 text-[#2E7D32]',
    meterTone: 'tone-SAFE',
    meterLabel: 'No scam claims matched',
    Icon: ShieldCheck,
  },
} as const;

function getRiskMeterWidth(result: CheckResponse): number {
  if (result.riskLevel === 'DANGER') return Math.min(100, Math.max(85, result.stage * 25));
  if (result.riskLevel === 'CAUTION') return 58;
  return 10;
}

export function ResultPanel({ result, dangerResetKey }: ResultPanelProps) {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechUnavailable, setSpeechUnavailable] = useState(false);

  const banner = BANNER_CONFIG[result.riskLevel];
  const BannerIcon = banner.Icon;
  const whatsAppUrl = buildWhatsAppShareUrl(result.familySummary);
  const meterWidth = getRiskMeterWidth(result);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [result.sayThis]);

  const handleReadAloud = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSpeechUnavailable(true);
      return;
    }

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(result.sayThis);
    utterance.lang = 'en-IN';
    utterance.rate = 0.92; // Slightly slower for clear elderly comprehension
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div
      className="space-y-6"
      role="region"
      aria-label="Call safety check result"
      aria-live="polite"
      aria-atomic="false"
    >
      {/* 1. Largest element first: Aegis frosted verdict card + animated risk meter */}
      <section
        data-testid="risk-banner"
        data-risk-level={result.riskLevel}
        className={`aegis-glass-panel aegis-rise p-6 sm:p-8 space-y-5 ${banner.panelTint}`}
      >
        <div className="flex items-start gap-4">
          <div
            className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full ${banner.iconWrap}`}
            aria-hidden="true"
          >
            <BannerIcon className="h-8 w-8" />
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2
                className={`text-[32px] sm:text-[40px] font-semibold leading-[1.08] tracking-[-0.03em] ${banner.colorClass}`}
              >
                {banner.heading}
              </h2>
              <span className="aegis-tabular text-[17px] font-medium text-[#59627E]">
                {result.claims.length} verified {result.claims.length === 1 ? 'rule' : 'rules'} matched
              </span>
            </div>
            <p className="text-[20px] sm:text-[22px] font-medium leading-snug text-[#0F182F]">
              {banner.subtext}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <div className="aegis-big-meter" aria-hidden="true">
            <i className={banner.meterTone} style={{ width: `${meterWidth}%` }} />
          </div>
          <div className="flex items-center justify-between text-[15px] font-medium text-[#59627E]">
            <span>Safe call</span>
            <span>{banner.meterLabel}</span>
          </div>
        </div>

        {result.mode === 'offline' && (
          <p className="text-[16px] font-medium text-[#59627E]">
            Checked using verified offline government safety rules.
          </p>
        )}
      </section>

      {/* 2. Pause Before You Pay 60s countdown on DANGER */}
      {result.riskLevel === 'DANGER' && <PauseBeforeYouPay resetKey={dangerResetKey} />}

      {/* 3. Scam Stage Progress Bar */}
      <StageProgressBar currentStage={result.stage} />

      {/* 4. Say this and hang up + Read aloud */}
      <section
        aria-label="What to say to end the call safely"
        className="aegis-glass-panel aegis-rise p-6 sm:p-7 space-y-4 border-[#4A78B0]/40 bg-[linear-gradient(135deg,rgba(255,255,255,0.72),rgba(74,120,176,0.10))]"
      >
        <h3 className="text-[20px] font-semibold tracking-[-0.015em] text-[#4A78B0]">
          Say this and hang up:
        </h3>
        <p className="text-[23px] sm:text-[26px] font-semibold text-[#020C21] leading-snug tracking-[-0.02em]">
          “{result.sayThis}”
        </p>
        <div className="flex flex-wrap items-center gap-3.5 pt-1">
          <button
            type="button"
            onClick={handleReadAloud}
            className="aegis-primary-btn min-h-[56px] px-7 py-3 text-[20px] whitespace-nowrap"
          >
            {isSpeaking ? (
              <>
                <VolumeX className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Stop reading</span>
              </>
            ) : (
              <>
                <Volume2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Read aloud</span>
              </>
            )}
          </button>
          {speechUnavailable && (
            <span className="text-[18px] text-[#59627E]">
              Voice reading is unavailable in this browser.
            </span>
          )}
        </div>
      </section>

      {/* 5. What they will ask next */}
      <section
        aria-label="What the caller will likely ask next"
        className="aegis-glass-panel aegis-rise p-6 sm:p-7 space-y-2"
      >
        <h3 className="text-[20px] font-semibold tracking-[-0.015em] text-[#59627E]">
          What they will ask next:
        </h3>
        <p className="text-[21px] sm:text-[22px] font-semibold text-[#020C21] leading-snug tracking-[-0.015em]">
          {result.nextDemand}
        </p>
      </section>

      {/* 6. Verified Claim Cards (server-joined from /data/rules.json) */}
      {result.claims.length > 0 && (
        <section aria-label="Checked caller claims" className="space-y-4">
          <h3 className="text-[23px] font-semibold tracking-[-0.02em] text-[#020C21]">
            What the caller claimed ({result.claims.length})
          </h3>
          <div className="space-y-4">
            {result.claims.map((claim, index) => (
              <ClaimCard key={`${claim.ruleId}-${index}`} claim={claim} index={index} />
            ))}
          </div>
        </section>
      )}

      {/* 7. Emergency Action Buttons */}
      <section
        aria-label="Get help and report this call"
        className="aegis-glass-panel aegis-rise p-6 sm:p-7 space-y-4"
      >
        <h3 className="text-[22px] font-semibold tracking-[-0.02em] text-[#020C21]">
          Safe next steps
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <a
            href={whatsAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="aegis-ok-btn min-h-[58px] px-5 py-3.5 text-[20px] text-center no-underline"
          >
            <MessageCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Tell my family</span>
          </a>

          <a
            href="tel:1930"
            className="aegis-danger-btn min-h-[58px] px-5 py-3.5 text-[20px] text-center no-underline"
          >
            <PhoneCall className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Call 1930</span>
          </a>

          <a
            href="https://cybercrime.gov.in"
            target="_blank"
            rel="noopener noreferrer"
            className="aegis-light-btn min-h-[58px] px-5 py-3.5 text-[19px] text-center no-underline"
          >
            <span>Report at cybercrime.gov.in</span>
            <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
          </a>
        </div>
      </section>
    </div>
  );
}
