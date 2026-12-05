import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Loader2,
  Mic,
  PhoneCall,
  Radio,
  SearchCheck,
  ShieldCheck,
  Square,
  Trash2,
} from 'lucide-react';
import { AegisBrandMark } from './components/AegisBrandMark.tsx';
import { AegisHeroStage } from './components/AegisHeroStage.tsx';
import { OfficialRulesSection } from './components/OfficialRulesSection.tsx';
import { ResultPanel } from './components/ResultPanel.tsx';
import { SAMPLE_CALLS } from './data/samples.ts';
import { useSpeechRecognition } from './hooks/useSpeechRecognition.ts';
import type { CheckResponse, OfficialRule, RulesApiPayload } from './types.ts';

const MAX_CHARS = 5000;
const LIVE_CHECK_INTERVAL_MS = 8000;

type AppView = 'home' | 'console';

function getInitialView(): AppView {
  if (typeof window === 'undefined') return 'home';
  const params = new URLSearchParams(window.location.search);
  if (window.location.hash === '#console' || params.get('view') === 'console') {
    return 'console';
  }
  return 'home';
}

export default function App() {
  const [view, setView] = useState<AppView>(getInitialView);
  const [text, setText] = useState('');
  const [result, setResult] = useState<CheckResponse | null>(null);
  const [dangerResetKey, setDangerResetKey] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [officialRules, setOfficialRules] = useState<readonly OfficialRule[]>([]);

  const resultsRef = useRef<HTMLDivElement | null>(null);
  const pendingScrollToReportRef = useRef(false);
  const textRef = useRef(text);
  textRef.current = text;

  const lastLiveCheckedTextRef = useRef('');
  const liveRequestInFlightRef = useRef(false);

  // Sync browser hash navigation (back / forward between hero stage and safety console)
  useEffect(() => {
    const onHashChange = () => {
      setView(window.location.hash === '#console' ? 'console' : 'home');
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (view === 'console' && pendingScrollToReportRef.current && resultsRef.current) {
      pendingScrollToReportRef.current = false;
      resultsRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [view]);

  const navigateTo = useCallback((next: AppView, scrollToReport = false) => {
    pendingScrollToReportRef.current = next === 'console' && scrollToReport;
    setView(next);
    if (typeof window !== 'undefined') {
      const targetHash = next === 'console' ? '#console' : '';
      if (window.location.hash !== targetHash) {
        window.history.pushState(null, '', next === 'console' ? '#console' : window.location.pathname);
      }
      if (!scrollToReport) {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    }
  }, []);

  // Load verified official rules once for the calm reference section below.
  useEffect(() => {
    let active = true;
    fetch('/api/rules')
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: RulesApiPayload | null) => {
        if (active && payload && Array.isArray(payload.rules)) {
          setOfficialRules(payload.rules);
        }
      })
      .catch(() => {
        // Non-critical reference section; ignore network errors silently.
      });
    return () => {
      active = false;
    };
  }, []);

  const runCheck = useCallback(
    async (
      inputText: string,
      options: { scrollToResult?: boolean; silentIfEmpty?: boolean } = {},
    ) => {
      const trimmed = inputText.trim();
      if (!trimmed) {
        if (!options.silentIfEmpty) {
          setError('Please type or speak what the caller said before checking.');
        }
        return;
      }

      if (trimmed.length > MAX_CHARS) {
        setError(`Please keep the text under ${MAX_CHARS} characters.`);
        return;
      }

      setError(null);
      setIsLoading(true);
      liveRequestInFlightRef.current = true;

      try {
        const response = await fetch('/api/check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: trimmed }),
        });

        const payload = (await response.json()) as CheckResponse | { error?: string };

        if (!response.ok) {
          const message =
            'error' in payload && typeof payload.error === 'string'
              ? payload.error
              : 'Could not check this call right now. Please try again.';
          setError(message);
          return;
        }

        const checked = payload as CheckResponse;
        setResult(checked);
        lastLiveCheckedTextRef.current = trimmed;

        if (checked.riskLevel === 'DANGER') {
          setDangerResetKey((prev) => prev + 1);
        }

        if (options.scrollToResult && resultsRef.current) {
          resultsRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      } catch {
        setError(
          'Could not reach the checker service. Please check your connection and try again.',
        );
      } finally {
        setIsLoading(false);
        liveRequestInFlightRef.current = false;
      }
    },
    [],
  );

  const handleFinalSpeechChunk = useCallback((chunk: string) => {
    setText((prev) => {
      const combined = prev.trim().length > 0 ? `${prev.trim()} ${chunk}` : chunk;
      return combined.slice(0, MAX_CHARS);
    });
  }, []);

  const speech = useSpeechRecognition(handleFinalSpeechChunk);
  const isLiveListening = speech.mode === 'live';
  const isDictating = speech.mode === 'dictate';

  // Live Call Mode: POST to /api/check every 8 seconds when new text has arrived.
  useEffect(() => {
    if (!isLiveListening) {
      return;
    }

    const timer = window.setInterval(() => {
      const currentTranscript = textRef.current.trim();
      if (
        currentTranscript.length > 0 &&
        currentTranscript !== lastLiveCheckedTextRef.current &&
        !liveRequestInFlightRef.current
      ) {
        void runCheck(currentTranscript, { silentIfEmpty: true });
      }
    }, LIVE_CHECK_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [isLiveListening, runCheck]);

  const handleToggleLiveCallMode = () => {
    if (isLiveListening) {
      speech.stopListening();
      const latest = textRef.current.trim();
      if (latest.length > 0 && latest !== lastLiveCheckedTextRef.current) {
        void runCheck(latest, { scrollToResult: true });
      }
    } else {
      setError(null);
      speech.startLiveCallMode();
    }
  };

  const handleToggleDictate = () => {
    if (isDictating) {
      speech.stopListening();
    } else {
      setError(null);
      speech.startSingleDictation();
    }
  };

  const handleSampleClick = (transcript: string) => {
    if (isLiveListening || isDictating) {
      speech.stopListening();
    }
    setText(transcript);
    void runCheck(transcript, { scrollToResult: true });
  };

  const handleClear = () => {
    if (isLiveListening || isDictating) {
      speech.stopListening();
    }
    setText('');
    setResult(null);
    setError(null);
    lastLiveCheckedTextRef.current = '';
    speech.clearError();
  };

  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void runCheck(text, { scrollToResult: true });
  };

  const handleReturnHome = () => {
    if (isLiveListening || isDictating) {
      speech.stopListening();
    }
    navigateTo('home');
  };

  if (view === 'home') {
    return (
      <AegisHeroStage
        text={text}
        result={result}
        isLoading={isLoading}
        error={error}
        onTextChange={(val) => {
          setText(val);
          if (error) setError(null);
        }}
        onRunCheck={async (input) => {
          await runCheck(input);
        }}
        onOpenConsole={(scrollToReport) => navigateTo('console', Boolean(scrollToReport))}
      />
    );
  }

  const remainingChars = MAX_CHARS - text.length;

  return (
    <div className="relative min-h-screen text-[#020C21]">
      {/* Exact Aegis guard.html blurred sphere backdrop + #E6EDF6 veil */}
      <div className="aegis-backdrop-blurred" aria-hidden="true" />
      <div className="aegis-veil" aria-hidden="true" />

      <div className="relative z-10 mx-auto max-w-[1040px] px-4 sm:px-7 pt-6 sm:pt-10 pb-16">
        {/* Topbar matching guard.html */}
        <header className="flex flex-wrap items-center justify-between gap-3 mb-8 sm:mb-10">
          <button
            type="button"
            onClick={handleReturnHome}
            className="inline-flex items-center gap-2.5 min-w-0 bg-transparent border-0 p-0 cursor-pointer text-left text-[#020C21]"
            aria-label="Back to Is This Really the Police? home"
          >
            <AegisBrandMark className="h-9 w-9 shrink-0" clipId="consoleBrandClip" />
            <b className="truncate text-[18px] sm:text-[21px] font-[520] tracking-[-0.03em]">
              Is This Really the Police?
            </b>
          </button>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleReturnHome}
              className="aegis-light-btn min-h-[44px] px-4 py-2 text-[15px] sm:text-[16px] whitespace-nowrap"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Back to home</span>
            </button>
            <a
              href="tel:1930"
              className="aegis-danger-btn min-h-[44px] px-4 sm:px-5 py-2 text-[15px] sm:text-[16px] whitespace-nowrap no-underline"
            >
              <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Call 1930</span>
            </a>
          </div>
        </header>

        <main className="space-y-7">
          {/* Status badge + Aegis light display title */}
          <section className="space-y-3">
            <div className="aegis-status-badge text-[15px]" role="status" aria-live="polite">
              <i
                className={`aegis-status-dot ${isLiveListening ? 'listening' : 'ready'}`}
                aria-hidden="true"
              />
              <span>
                {isLiveListening
                  ? 'LISTENING · auto-checking every 8s (en-IN)'
                  : `Ready · ${officialRules.length || 12} official Indian advisories loaded`}
              </span>
            </div>

            <h1 className="text-[36px] sm:text-[48px] font-[360] tracking-[-0.035em] leading-[1.06] text-[#020C21] [text-wrap:balance]">
              Call Safety Console
            </h1>
            <p className="max-w-3xl text-[20px] sm:text-[21px] font-[450] leading-relaxed text-[#59627E]">
              Put your phone on speaker and press <strong className="text-[#020C21] font-semibold">Listen to this call</strong>,
              or type what the caller is saying. Every claim is verified against I4C, RBI, TRAI &amp; DoT
              advisories — nothing you enter is stored.
            </p>
          </section>

          {/* Live Call Mode frosted panel */}
          <section
            aria-label="Live Call Mode"
            className={`aegis-glass-panel p-5 sm:p-7 space-y-4 transition-colors ${
              isLiveListening
                ? 'border-[#B3261E]/45 bg-[linear-gradient(135deg,rgba(255,255,255,0.72),rgba(179,38,30,0.08))]'
                : ''
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 max-w-2xl">
                <h2 className="text-[22px] sm:text-[24px] font-semibold tracking-[-0.02em] text-[#020C21]">
                  On a live call right now?
                </h2>
                <p className="text-[19px] text-[#4D5B77] leading-snug">
                  Turn on speakerphone. We listen in Indian English and auto-check every 8 seconds
                  as new speech arrives.
                </p>
              </div>

              {isLiveListening ? (
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    role="status"
                    aria-live="assertive"
                    className="aegis-status-badge border-[#B3261E]/40 text-[#B3261E] text-[16px] font-bold"
                  >
                    <i className="aegis-status-dot listening" aria-hidden="true" />
                    <span>LISTENING</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleToggleLiveCallMode}
                    className="aegis-danger-btn min-h-[56px] px-6 py-3 text-[20px] whitespace-nowrap"
                  >
                    <Square className="h-5 w-5 shrink-0 fill-current" aria-hidden="true" />
                    <span>Stop listening</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleToggleLiveCallMode}
                  className="aegis-primary-btn min-h-[56px] px-7 py-3 text-[20px] whitespace-nowrap"
                >
                  <Radio className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>Listen to this call</span>
                </button>
              )}
            </div>

            {isLiveListening && (
              <div
                aria-label="Rolling live transcript"
                className="aegis-glass-subcard p-4 space-y-1.5 border-[#B3261E]/25"
              >
                <p className="text-[16px] font-semibold text-[#59627E]">
                  Rolling transcript (auto-checks every 8s):
                </p>
                <p className="text-[20px] text-[#020C21] min-h-[52px] leading-relaxed">
                  {text || speech.interimText ? (
                    <>
                      <span>{text}</span>
                      {speech.interimText && (
                        <span className="text-[#59627E]"> {speech.interimText}</span>
                      )}
                    </>
                  ) : (
                    <span className="text-[#59627E]">
                      Waiting for voice on speakerphone…
                    </span>
                  )}
                </p>
              </div>
            )}

            {!speech.isSupported && (
              <p
                role="note"
                className="rounded-[16px] border border-[#B26A00]/35 bg-[#B26A00]/10 px-4 py-3 text-[18px] text-[#0F182F]"
              >
                Your browser does not support live voice listening. No problem — type or paste what
                the caller said in the box below and tap <strong>Check this call</strong>.
              </p>
            )}

            {speech.errorMessage && (
              <p
                role="alert"
                className="rounded-[16px] border border-[#B26A00]/35 bg-[#B26A00]/10 px-4 py-3 text-[18px] font-medium text-[#0F182F]"
              >
                {speech.errorMessage}
              </p>
            )}
          </section>

          {/* Main frosted guard-card form */}
          <form
            onSubmit={handleFormSubmit}
            className="aegis-glass-panel p-5 sm:p-7 space-y-5"
            noValidate
          >
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <label
                  htmlFor="caller-transcript"
                  className="text-[22px] font-semibold tracking-[-0.02em] text-[#020C21]"
                >
                  What is the caller saying?
                </label>
                <span className="aegis-tabular text-[16px] font-medium text-[#59627E]">
                  {remainingChars} left
                </span>
              </div>

              <textarea
                id="caller-transcript"
                name="transcript"
                rows={5}
                maxLength={MAX_CHARS}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Example: They said a parcel in my name has drugs and put me on a WhatsApp video call with a CBI officer…"
                className="aegis-textarea p-4 sm:p-5 text-[20px] sm:text-[21px] leading-relaxed"
              />
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-[16px] border border-[#B3261E]/40 bg-[#B3261E]/10 px-4 py-3 text-[19px] font-semibold text-[#B3261E]"
              >
                {error}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3.5">
              <button
                type="submit"
                disabled={isLoading}
                className="aegis-primary-btn min-h-[58px] px-7 py-3.5 text-[20px] flex-1 sm:flex-none whitespace-nowrap"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin shrink-0" aria-hidden="true" />
                    <span>Checking…</span>
                  </>
                ) : (
                  <>
                    <SearchCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>Check this call</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleToggleDictate}
                aria-label={isDictating ? 'Stop speaking into microphone' : 'Speak into microphone'}
                className={`${
                  isDictating ? 'aegis-danger-btn' : 'aegis-light-btn'
                } min-h-[58px] px-6 py-3.5 text-[20px] whitespace-nowrap`}
              >
                <Mic className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{isDictating ? 'Stop mic' : 'Speak'}</span>
              </button>

              {text.length > 0 && (
                <button
                  type="button"
                  onClick={handleClear}
                  aria-label="Clear call text"
                  className="aegis-light-btn min-h-[58px] px-5 py-3.5 text-[19px] whitespace-nowrap"
                >
                  <Trash2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              )}
            </div>

            {/* Instant sample scam chips */}
            <div className="pt-3 border-t border-[#4A78B0]/18 space-y-3">
              <p className="text-[18px] font-medium text-[#59627E]">
                Or try a real digital-arrest scam script:
              </p>
              <div className="flex flex-wrap gap-2.5" role="group" aria-label="Example scam calls">
                {SAMPLE_CALLS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => handleSampleClick(sample.transcript)}
                    className="aegis-console-chip min-h-[48px] px-5 py-2.5 text-[18px] whitespace-nowrap"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </div>
          </form>

          {/* Results section */}
          <div ref={resultsRef} className="scroll-mt-8">
            {result ? (
              <ResultPanel result={result} dangerResetKey={dangerResetKey} />
            ) : (
              <section
                id="how-it-works"
                aria-label="Three golden rules while you wait"
                className="aegis-glass-panel p-6 sm:p-8 space-y-5"
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#2E7D32]/12 text-[#2E7D32]"
                    aria-hidden="true"
                  >
                    <ShieldCheck className="h-7 w-7" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-[24px] font-semibold tracking-[-0.025em] text-[#020C21]">
                      3 facts every Indian family should know
                    </h2>
                    <p className="text-[19px] text-[#59627E]">
                      Your check result will appear right here with official links and a clear
                      script to hang up safely.
                    </p>
                  </div>
                </div>

                <ol className="grid grid-cols-1 md:grid-cols-3 gap-4 text-[19px] text-[#0F182F]">
                  <li className="aegis-glass-subcard p-5 space-y-1.5">
                    <strong className="block text-[20px] font-semibold text-[#020C21]">
                      1. “Digital arrest” does not exist in Indian law.
                    </strong>
                    <span className="text-[#4D5B77]">
                      No police officer, CBI, ED, or judge arrests anyone over WhatsApp or Skype
                      video.
                    </span>
                  </li>
                  <li className="aegis-glass-subcard p-5 space-y-1.5">
                    <strong className="block text-[20px] font-semibold text-[#020C21]">
                      2. There is no “RBI safe account”.
                    </strong>
                    <span className="text-[#4D5B77]">
                      Real agencies never ask you to transfer money to verify your innocence.
                    </span>
                  </li>
                  <li className="aegis-glass-subcard p-5 space-y-1.5">
                    <strong className="block text-[20px] font-semibold text-[#020C21]">
                      3. Secrecy is the scammer’s main weapon.
                    </strong>
                    <span className="text-[#4D5B77]">
                      If a caller says “do not tell your family”, hang up and call your family
                      right away.
                    </span>
                  </li>
                </ol>
              </section>
            )}
          </div>

          {/* Official advisories list */}
          <OfficialRulesSection rules={officialRules} />

          {/* Subtle Aegis model-note footer */}
          <footer className="pt-5 border-t border-[#7891B4]/25 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[16px] text-[#59627E]">
            <p>
              <strong className="font-semibold text-[#44506C]">Privacy first:</strong> No account
              required. No call text is stored. Built to stop digital-arrest scams before money
              moves.
            </p>
            <div className="flex flex-wrap items-center gap-5 font-semibold shrink-0">
              <a
                href="tel:1930"
                className="text-[#B3261E] underline underline-offset-4 hover:text-[#020C21]"
              >
                Cyber Helpline 1930
              </a>
              <a
                href="https://cybercrime.gov.in"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#4A78B0] underline underline-offset-4 hover:text-[#020C21]"
              >
                cybercrime.gov.in
              </a>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}
