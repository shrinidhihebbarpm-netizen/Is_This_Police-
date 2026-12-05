interface AegisBrandMarkProps {
  readonly className?: string;
  readonly clipId?: string;
}

/**
 * Exact striped-sphere brand mark from aegis-replica/public/index.html.
 */
export function AegisBrandMark({
  className = 'aegis-brand-mark',
  clipId = 'aegisBrandClip',
}: AegisBrandMarkProps) {
  return (
    <svg className={className} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <defs>
        <clipPath id={clipId}>
          <circle cx="20" cy="20" r="18.2" />
        </clipPath>
      </defs>
      <circle cx="20" cy="20" r="18.4" stroke="#0d1b30" strokeWidth="1.1" />
      <g clipPath={`url(#${clipId})`} stroke="#0d1b30" strokeLinecap="round" fill="none">
        <path d="M12.5 4.8c4.5-1.3 9.8-1.3 15 .1" strokeWidth="1.6" />
        <path d="M5 9.4c5.5-2.5 9.8-2 14.5-.5s8 1.2 15.5-1.6" strokeWidth="2.2" />
        <path d="M2 14.1c6.2-2.8 11-2.3 15.5-.7s8.4 1.3 20.5-2" strokeWidth="2.6" />
        <path d="M1.5 18.9c6.5-2.9 11.5-2.4 16-.8s8.6 1.3 21-2.1" strokeWidth="2.8" />
        <path d="M2.2 23.8c6.2-2.7 11-2.2 15.3-.7s8.2 1.2 19.5-1.9" strokeWidth="2.6" />
        <path d="M4.5 28.6c5.5-2.4 9.8-1.9 13.8-.5s7.4 1.1 16.2-1.6" strokeWidth="2.2" />
        <path d="M8.5 33c4.8-1.9 8.6-1.5 12-.4s6.2.9 11.5-1" strokeWidth="1.8" />
        <path d="M13.4 36c3.8-.9 8.2-.8 13.2.3" strokeWidth="1.4" />
      </g>
    </svg>
  );
}
