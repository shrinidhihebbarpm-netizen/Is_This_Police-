import { ExternalLink } from 'lucide-react';
import type { VerifiedClaim } from '../types.ts';
import { getSafeExternalUrl } from '../utils/safeUrl.ts';

interface ClaimCardProps {
  readonly claim: VerifiedClaim;
  readonly index: number;
}

export function ClaimCard({ claim, index }: ClaimCardProps) {
  const safeUrl = getSafeExternalUrl(claim.url);
  const isFalse = claim.verdict === 'FALSE';

  return (
    <article
      className="aegis-glass-panel aegis-rise p-5 sm:p-6 space-y-3"
      style={{ animationDelay: `${Math.min(index * 70, 280)}ms` }}
      aria-label={`Caller claim checked against rule ${claim.ruleId}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#4A78B0]/20 pb-3">
        <span
          className={`text-[20px] font-semibold tracking-[-0.015em] ${
            isFalse ? 'text-[#B3261E]' : 'text-[#B26A00]'
          }`}
        >
          {claim.verdict}
        </span>
        <span className="aegis-tabular text-[16px] font-medium text-[#59627E]">
          Verified rule {claim.ruleId}
        </span>
      </div>

      <p className="text-[20px] text-[#4D5B77] leading-relaxed">
        <span className="font-medium text-[#59627E]">Caller said: </span>
        <q className="font-medium text-[#0F182F]">{claim.quote}</q>
      </p>

      <p className="text-[21px] font-semibold text-[#020C21] leading-snug tracking-[-0.015em]">
        {claim.truth}
      </p>

      <div className="pt-1">
        {safeUrl ? (
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-[18px] font-semibold text-[#4A78B0] underline underline-offset-4 hover:text-[#0F1B31] transition-colors"
          >
            <span>Source: {claim.source}</span>
            <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
          </a>
        ) : (
          <span className="text-[18px] font-medium text-[#59627E]">
            Source: {claim.source}
          </span>
        )}
      </div>
    </article>
  );
}
