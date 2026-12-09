/**
 * ShiftTeam brand emblem.
 */

export function BrandMark({size = 28}: {size?: number}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      style={{display: 'block'}}
    >
      <circle cx="18" cy="18" r="16.5" stroke="var(--color-border-control)" strokeWidth="1.6" />
      <path
        d="M8.5 21 L11.5 14 C12.2 12.6 13.4 12 15 12 H21 C22.6 12 23.8 12.6 24.5 14 L27.5 21 V24.5 H24.5 V22.5 H11.5 V24.5 H8.5 Z"
        stroke="var(--color-accent)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="12.5" cy="19.5" r="1.2" fill="var(--color-accent)" />
      <circle cx="23.5" cy="19.5" r="1.2" fill="var(--color-accent)" />
    </svg>
  );
}
