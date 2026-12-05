import { useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink } from 'lucide-react';
import type { OfficialRule } from '../types.ts';
import { getSafeExternalUrl } from '../utils/safeUrl.ts';

interface OfficialRulesSectionProps {
  readonly rules: readonly OfficialRule[];
}

export function OfficialRulesSection({ rules }: OfficialRulesSectionProps) {
  const [expanded, setExpanded] = useState(false);

  if (rules.length === 0) {
    return null;
  }

  return (
    <section
      id="official-facts"
      aria-label="Official Indian government advisories"
      className="aegis-glass-panel p-6 sm:p-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <h2 className="text-[24px] sm:text-[26px] font-semibold tracking-[-0.025em] text-[#020C21]">
            Official facts from I4C, RBI, TRAI &amp; DoT
          </h2>
          <p className="text-[19px] text-[#59627E] leading-relaxed">
            Every warning comes directly from {rules.length} verified Indian government
            advisories — never invented sources.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="aegis-light-btn min-h-[52px] px-6 py-2.5 text-[19px] whitespace-nowrap"
        >
          <span>{expanded ? 'Hide all 12 facts' : 'Read all 12 facts'}</span>
          {expanded ? (
            <ChevronUp className="h-5 w-5 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-5 w-5 shrink-0" aria-hidden="true" />
          )}
        </button>
      </div>

      {expanded && (
        <ul className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4" role="list">
          {rules.map((rule) => {
            const safeUrl = getSafeExternalUrl(rule.url);
            return (
              <li
                key={rule.id}
                className="aegis-glass-subcard aegis-rise p-5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2 text-[17px]">
                  <span className="aegis-tabular font-semibold text-[#2A3A57]">{rule.id}</span>
                  <span
                    className={`font-semibold ${
                      rule.verdict === 'FALSE' ? 'text-[#B3261E]' : 'text-[#B26A00]'
                    }`}
                  >
                    {rule.verdict}
                  </span>
                </div>
                <p className="text-[19px] font-medium text-[#4D5B77] leading-snug">
                  {rule.claim}
                </p>
                <p className="text-[19px] font-semibold text-[#020C21] leading-snug">
                  {rule.truth}
                </p>
                {safeUrl && (
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[17px] font-semibold text-[#4A78B0] underline underline-offset-4 hover:text-[#0F1B31] transition-colors"
                  >
                    <span>{rule.source}</span>
                    <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
