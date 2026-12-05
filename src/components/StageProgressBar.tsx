import { Check } from 'lucide-react';

interface StageProgressBarProps {
  readonly currentStage: number;
}

const STAGES = [
  { n: 1, name: 'Bait' },
  { n: 2, name: 'Fake authority' },
  { n: 3, name: 'Isolation' },
  { n: 4, name: 'Money grab' },
] as const;

export function StageProgressBar({ currentStage }: StageProgressBarProps) {
  const fillPercent = Math.min(100, Math.max(0, currentStage * 25));
  const meterTone =
    currentStage >= 2 ? 'tone-DANGER' : currentStage === 1 ? 'tone-CAUTION' : 'tone-SAFE';

  return (
    <section
      aria-label="Digital arrest scam stage progress"
      className="aegis-glass-panel aegis-rise p-5 sm:p-7 space-y-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[21px] sm:text-[22px] font-semibold tracking-[-0.02em] text-[#020C21]">
          Scam script stage
        </h2>
        <p className="aegis-tabular text-[18px] font-medium text-[#59627E]">
          {currentStage > 0
            ? `Stage ${currentStage} of 4`
            : 'No scam stage detected'}
        </p>
      </div>

      <div className="aegis-big-meter" aria-hidden="true">
        <i className={meterTone} style={{ width: `${fillPercent}%` }} />
      </div>

      <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3" role="list">
        {STAGES.map((stage) => {
          const isCompleted = currentStage > stage.n;
          const isCurrent = currentStage === stage.n;
          const isDangerStage = currentStage >= 2 && (isCompleted || isCurrent);

          const cardClass = isCurrent
            ? isDangerStage
              ? 'border-[#B3261E]/50 bg-[#B3261E]/10 text-[#020C21] shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]'
              : 'border-[#B26A00]/50 bg-[#B26A00]/10 text-[#020C21] shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]'
            : isCompleted
              ? 'border-[#0F1B31]/80 bg-[#0F1B31]/88 text-white shadow-[0_8px_18px_rgba(11,26,50,0.16)]'
              : 'border-white/70 bg-white/48 text-[#59627E] shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]';

          return (
            <li
              key={stage.n}
              aria-current={isCurrent ? 'step' : undefined}
              className={`rounded-[18px] border px-4 py-3.5 transition-colors backdrop-blur-md ${cardClass}`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span
                  className={`aegis-tabular text-[15px] font-semibold ${
                    isCompleted
                      ? 'text-white/85'
                      : isCurrent
                        ? isDangerStage
                          ? 'text-[#B3261E]'
                          : 'text-[#B26A00]'
                        : 'text-[#59627E]'
                  }`}
                >
                  Stage {stage.n}
                </span>
                {isCompleted ? (
                  <Check className="h-5 w-5 shrink-0 text-white" aria-hidden="true" />
                ) : isCurrent ? (
                  <span
                    className={`text-[14px] font-bold uppercase tracking-[0.02em] ${
                      isDangerStage ? 'text-[#B3261E]' : 'text-[#B26A00]'
                    }`}
                  >
                    Now
                  </span>
                ) : null}
              </div>
              <p
                className={`text-[20px] font-semibold leading-snug tracking-[-0.015em] ${
                  isCompleted ? 'text-white' : isCurrent ? 'text-[#020C21]' : 'text-[#2A3A57]'
                }`}
              >
                {stage.name}
              </p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
