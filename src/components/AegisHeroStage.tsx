import { useEffect, useRef, useState } from 'react';
import { PhoneCall } from 'lucide-react';
import { SAMPLE_CALLS } from '../data/samples.ts';
import type { CheckResponse } from '../types.ts';
import { AegisBrandMark } from './AegisBrandMark.tsx';

interface AegisHeroStageProps {
  readonly text: string;
  readonly result: CheckResponse | null;
  readonly isLoading: boolean;
  readonly error: string | null;
  readonly onTextChange: (value: string) => void;
  readonly onRunCheck: (inputText: string) => Promise<void>;
  readonly onOpenConsole: (scrollToReport?: boolean) => void;
}

function getMeterPercent(result: CheckResponse | null): number {
  if (!result) return 27.2;
  if (result.riskLevel === 'DANGER') return Math.min(100, Math.max(82, result.stage * 24));
  if (result.riskLevel === 'CAUTION') return 56;
  return 12;
}

function getVerdictSummary(result: CheckResponse | null, error: string | null, isLoading: boolean): string {
  if (error) return error;
  if (isLoading) return 'Checking call against official advisories…';
  if (!result) return 'Awaiting call check…';
  const label =
    result.riskLevel === 'DANGER'
      ? 'THIS IS A SCAM'
      : result.riskLevel === 'CAUTION'
        ? 'BE CAREFUL'
        : 'LOOKS SAFE';
  const hits = result.claims.length;
  return `${label} · ${hits} rule ${hits === 1 ? 'hit' : 'hits'}`;
}

/**
 * Hero Stage faithfully mirroring aegis-replica/public/index.html + home.js:
 * looping studio glass sphere video, WAAPI entrance choreography, play/pause toggle,
 * frosted Live Call Check glass console, "What is this?" popover, and bottom-right pill.
 */
export function AegisHeroStage({
  text,
  result,
  isLoading,
  error,
  onTextChange,
  onRunCheck,
  onOpenConsole,
}: AegisHeroStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const infoBtnRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const [videoReady, setVideoReady] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);

  // Exact WAAPI entrance choreography from aegis-replica/public/assets/home.js
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !('animate' in Element.prototype)) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const EXPO = 'cubic-bezier(.16,1,.3,1)';
    const SOFT = 'cubic-bezier(.22,.7,.25,1)';
    const GLASS = 'cubic-bezier(.2,.75,.28,1)';
    const scaleT = window.matchMedia('(max-width: 640px)').matches ? 0.86 : 1;
    const running: Animation[] = [];

    const anim = (
      selector: string,
      keyframes: Keyframe[],
      duration: number,
      delay: number,
      easing: string,
    ) => {
      stage.querySelectorAll<HTMLElement>(selector).forEach((el) => {
        running.push(
          el.animate(keyframes, {
            duration,
            delay,
            easing,
            fill: 'both',
          }),
        );
      });
    };

    const lift = (selector: string, delay: number, dist: string, dur = 560) => {
      anim(
        selector,
        [
          { opacity: 0, translate: `0 ${dist}` },
          { opacity: 1, translate: '0 0' },
        ],
        dur * scaleT,
        delay * scaleT,
        SOFT,
      );
    };

    const settle = (
      selector: string,
      delay: number,
      fromScale: number,
      dist: string,
      dur: number,
    ) => {
      anim(
        selector,
        [
          { opacity: 0, scale: String(fromScale), translate: `0 ${dist}` },
          { opacity: 1, scale: '1', translate: '0 0' },
        ],
        dur * scaleT,
        delay * scaleT,
        GLASS,
      );
    };

    lift('.aegis-brand, .aegis-top-call', 60, '.55em', 600);
    lift('.aegis-hero-eyebrow', 300, '.8em', 520);
    stage.querySelectorAll<HTMLElement>('.aegis-headline .aegis-squash').forEach((el, i) => {
      running.push(
        el.animate(
          [
            { clipPath: 'inset(100% 0 -14% 0)', translate: '0 .16em' },
            { clipPath: 'inset(-18% 0 -14% 0)', translate: '0 0' },
          ],
          {
            duration: 980 * scaleT,
            delay: (380 + i * 90) * scaleT,
            easing: EXPO,
            fill: 'both',
          },
        ),
      );
    });
    lift('.aegis-tagline', 740, '.7em', 560);
    settle('.aegis-scanner', 800, 0.982, '1.4em', 880);
    anim('.aegis-shield-badge', [{ scale: '.86' }, { scale: '1' }], 700 * scaleT, 1020 * scaleT, EXPO);
    anim('.aegis-live-dot', [{ scale: '0' }, { scale: '1' }], 520 * scaleT, 1080 * scaleT, EXPO);
    anim('.aegis-meter-fill', [{ scale: '0 1' }, { scale: '1 1' }], 820 * scaleT, 1120 * scaleT, EXPO);
    settle('.aegis-guard-pill', 1140, 0.985, '1.2em', 820);

    let cancelled = false;
    void Promise.all(running.map((a) => a.finished.catch(() => undefined))).then(() => {
      if (!cancelled) {
        running.forEach((a) => a.cancel());
      }
    });

    return () => {
      cancelled = true;
      running.forEach((a) => a.cancel());
    };
  }, []);

  // Ambient sphere video playback + prefers-reduced-motion + visibility sync
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    const sync = () => {
      if (motionQuery.matches || document.hidden) {
        video.pause();
      } else {
        video.play().catch(() => undefined);
      }
    };

    const onCanPlay = () => {
      setVideoReady(true);
      sync();
    };
    const onError = () => {
      setVideoReady(false);
    };

    video.addEventListener('canplay', onCanPlay);
    video.addEventListener('error', onError);
    if (video.readyState >= 3) {
      setVideoReady(true);
    }

    motionQuery.addEventListener?.('change', sync);
    document.addEventListener('visibilitychange', sync);
    sync();

    return () => {
      video.removeEventListener('canplay', onCanPlay);
      video.removeEventListener('error', onError);
      motionQuery.removeEventListener?.('change', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);

  // Popover outside click + Escape key handling
  useEffect(() => {
    if (!infoOpen) return;
    const onDocClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        popoverRef.current &&
        !popoverRef.current.contains(target) &&
        infoBtnRef.current &&
        !infoBtnRef.current.contains(target)
      ) {
        setInfoOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setInfoOpen(false);
        infoBtnRef.current?.focus();
      }
    };
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [infoOpen]);

  const handleQuickSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void onRunCheck(text);
  };

  const handleSampleChip = (transcript: string) => {
    onTextChange(transcript);
    void onRunCheck(transcript);
  };

  const meterPercent = getMeterPercent(result);
  const verdictTone = error ? 'DANGER' : result?.riskLevel ?? '';
  const verdictText = getVerdictSummary(result, error, isLoading);

  return (
    <div ref={stageRef} className="aegis-stage">
      <video
        ref={videoRef}
        className={`aegis-bg-video${videoReady ? ' is-ready' : ''}`}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        disablePictureInPicture
        aria-hidden="true"
        poster="/assets/sphere-poster.jpg"
        src="/assets/sphere-loop.mp4"
      />
      <div className="aegis-tint" aria-hidden="true" />

      <div className="aegis-layout">
        <header className="aegis-topbar">
          <button
            type="button"
            className="aegis-brand aegis-pos aegis-at-top"
            style={{ '--x': 68, '--y': 47 } as React.CSSProperties}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="Is This Really the Police? home"
          >
            <AegisBrandMark clipId="heroBrandClip" />
            <b className="aegis-brand-name">Is This Really the Police?</b>
          </button>

          <a
            href="tel:1930"
            className="aegis-top-call aegis-pos aegis-at-top aegis-at-right"
            style={{ '--x': 59, '--y': 47 } as React.CSSProperties}
          >
            <PhoneCall style={{ width: '1em', height: '1em' }} aria-hidden="true" />
            <span>Call 1930</span>
          </a>
        </header>

        <main className="aegis-hero">
          <p
            className="aegis-hero-eyebrow aegis-pos aegis-at-center aegis-squash"
            style={{ '--x': 65.7, '--y': -209.2, '--sx': 0.94 } as React.CSSProperties}
          >
            India’s live digital-arrest shield
          </p>

          <h1
            className="aegis-headline aegis-pos aegis-at-center"
            style={{ '--x': 62.6, '--y': -167.3 } as React.CSSProperties}
          >
            <span className="aegis-squash" style={{ '--sx': 0.9431 } as React.CSSProperties}>
              Is This Really
            </span>
            <br />
            <span className="aegis-squash" style={{ '--sx': 0.9792 } as React.CSSProperties}>
              the Police?
            </span>
          </h1>

          <div className="aegis-tagrow">
            <span
              className="aegis-tagline aegis-pos aegis-at-center aegis-squash"
              style={{ '--x': 66, '--y': 44, '--sx': 0.91 } as React.CSSProperties}
            >
              Spot Fake Calls Live. Stop Before Money Moves.
            </span>
          </div>

          {/* Right-side Frosted Glass Live Call Check Console */}
          <aside
            className="aegis-scanner aegis-pos aegis-at-center aegis-at-right"
            style={{ '--x': 58, '--y': -174 } as React.CSSProperties}
            aria-label="Live call checker console"
          >
            <div className="aegis-scanner-head">
              <div>
                <div className="aegis-scanner-title-row">
                  <span className="aegis-scanner-title">Live Scanner</span>
                  <span className="aegis-live-dot" aria-hidden="true" />
                </div>
                <p className="aegis-scanner-sub">
                  Digital Arrest &amp; Fake Police
                  <br />
                  Fraud Shield Console
                </p>
              </div>
              <span className="aegis-shield-badge" aria-hidden="true">
                <svg viewBox="0 0 30 39" fill="none">
                  <path
                    d="M15 1.2 1.6 6.6v13.1c0 6.6 5.1 12.6 13.4 17.9 8.3-5.3 13.4-11.3 13.4-17.9V6.6z"
                    stroke="#101c33"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M2.1 18.9c4.6-1.1 8.9-1.6 12.9-1.6s8.3.5 12.9 1.6"
                    stroke="#101c33"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </div>

            <div className="aegis-info-wrap">
              <button
                ref={infoBtnRef}
                type="button"
                className="aegis-info-toggle"
                aria-expanded={infoOpen}
                aria-controls="aegisInfoPopover"
                onClick={(e) => {
                  e.stopPropagation();
                  setInfoOpen((prev) => !prev);
                }}
              >
                <span>What is this?</span>
                <svg viewBox="0 0 12 12" fill="none" aria-hidden="true">
                  <circle cx="6" cy="6" r="5" stroke="#4A78B0" strokeWidth="1.4" />
                  <path
                    d="M6 5.4v3M6 3.4v.2"
                    stroke="#4A78B0"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                </svg>
              </button>

              <div
                ref={popoverRef}
                id="aegisInfoPopover"
                role="note"
                data-open={infoOpen ? 'true' : 'false'}
                className="aegis-info-popover"
              >
                <strong>How it protects you:</strong> checks caller claims against 12 verified
                Indian government advisories (I4C, RBI, TRAI, DoT). Zero data saved.
                <span className="aegis-families">
                  <span>
                    <b>1. Bait</b> · parcel / SIM
                  </span>
                  <span>
                    <b>2. Authority</b> · fake CBI
                  </span>
                  <span>
                    <b>3. Isolation</b> · keep secret
                  </span>
                  <span>
                    <b>4. Money</b> · RBI safe acct
                  </span>
                </span>
              </div>
            </div>

            <div className="aegis-chips" role="group" aria-label="Sample scam calls">
              {SAMPLE_CALLS.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  className="aegis-chip-home"
                  onClick={() => handleSampleChip(sample.transcript)}
                >
                  {sample.label}
                </button>
              ))}
            </div>

            <form className="aegis-scanline" onSubmit={handleQuickSubmit}>
              <input
                type="text"
                className="aegis-scan-input"
                value={text}
                onChange={(e) => onTextChange(e.target.value)}
                placeholder="What did they say…"
                autoComplete="off"
                aria-label="What did the caller say"
              />
              <button type="submit" className="aegis-scan-btn" disabled={isLoading}>
                {isLoading ? 'Checking…' : 'Check'}
              </button>
            </form>

            <div className="aegis-verdict-row-home">
              <span
                className="aegis-verdict-home"
                data-tone={verdictTone}
                role="status"
                aria-live="polite"
              >
                {verdictText}
              </span>
              {result && (
                <button
                  type="button"
                  className="aegis-open-report-link"
                  onClick={() => onOpenConsole(true)}
                >
                  Full report →
                </button>
              )}
            </div>

            <div className="aegis-meter-track" aria-hidden="true">
              <i
                className="aegis-meter-fill"
                data-tone={verdictTone}
                style={{ width: `${meterPercent}%` }}
              />
            </div>
          </aside>
        </main>

        <footer className="aegis-bottombar">
          <button
            type="button"
            className="aegis-guard-pill aegis-pos aegis-at-bottom aegis-at-right"
            style={{ '--x': 59, '--y': 66 } as React.CSSProperties}
            onClick={() => onOpenConsole(Boolean(result))}
          >
            <span className="aegis-pill-thumb">
              <img alt="" src="/assets/sphere-thumb.png" width={64} height={64} />
            </span>
            <b className="aegis-pill-label">
              {result ? 'Full Safety Report' : 'Live Call Mode'}
            </b>
            <span className="aegis-pill-knob" aria-hidden="true">
              <svg viewBox="0 0 18 18" fill="none">
                <path
                  d="m6.6 3.6 6 5.4-6 5.4"
                  stroke="#fff"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          </button>
        </footer>
      </div>
    </div>
  );
}
