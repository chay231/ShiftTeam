/**
 * Vehicle body silhouette SVG.
 */

import type {VehicleBodyType} from '../../data/catalog';

interface CarSilhouetteProps {
  body?: VehicleBodyType;
  isActive?: boolean;
}

export function CarSilhouette({body = 'Седан', isActive = false}: CarSilhouetteProps) {
  const stroke = isActive ? 'var(--color-accent)' : 'var(--color-text-secondary)';

  return (
    <svg
      viewBox="0 0 240 100"
      fill="none"
      aria-hidden="true"
      style={{width: '100%', height: 'auto', maxWidth: '180px', display: 'block'}}
    >
      {body === 'Хэтчбек' ? (
        <>
          <path
            d="M28 66 L36 47 L66 42 L95 23 H156 L192 43 L206 54 V66 H184 M142 66 H84 M44 66 H28"
            stroke={stroke}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M72 42 L97 27 H152 L182 43 H72 Z"
            stroke={stroke}
            strokeWidth="1.4"
            strokeLinejoin="round"
            opacity="0.7"
          />
          <line x1="126" y1="27" x2="126" y2="66" stroke={stroke} strokeWidth="1.2" opacity="0.55" />
        </>
      ) : body === 'Внедорожник' ? (
        <>
          <path
            d="M26 65 L32 45 L64 41 L82 21 H178 L196 42 L208 46 V65 H186 M142 65 H84 M44 65 H26"
            stroke={stroke}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M71 41 L87 25 H172 L188 42 H71 Z"
            stroke={stroke}
            strokeWidth="1.4"
            strokeLinejoin="round"
            opacity="0.7"
          />
          <line x1="130" y1="25" x2="130" y2="65" stroke={stroke} strokeWidth="1.2" opacity="0.55" />
        </>
      ) : (
        <>
          <path
            d="M24 66 L31 46 L68 42 L94 22 H152 L180 42 L211 46 L216 66 H187 M143 66 H83 M43 66 H24"
            stroke={stroke}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M74 42 L97 26 H148 L173 42 H74 Z"
            stroke={stroke}
            strokeWidth="1.4"
            strokeLinejoin="round"
            opacity="0.7"
          />
          <line x1="123" y1="26" x2="123" y2="66" stroke={stroke} strokeWidth="1.2" opacity="0.55" />
        </>
      )}

      {/* Front & rear wheels */}
      <circle cx="63" cy="66" r="16" stroke={stroke} strokeWidth="2.2" />
      <circle cx="63" cy="66" r="8" stroke={stroke} strokeWidth="1.3" opacity="0.7" />
      <circle cx="165" cy="66" r="16" stroke={stroke} strokeWidth="2.2" />
      <circle cx="165" cy="66" r="8" stroke={stroke} strokeWidth="1.3" opacity="0.7" />
    </svg>
  );
}
