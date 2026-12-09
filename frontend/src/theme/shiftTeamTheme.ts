/**
 * ShiftTeam theme — «Ночной капот».
 *
 * Built on top of the Neutral theme (`src/themes/neutral`) with the ShiftTeam
 * palette and typography:
 *
 * Dark (primary):
 *   night        #0B0D12   page background
 *   graphite     #141821   cards, panels, elevated surfaces
 *   steel        #1D2330   inputs, muted surfaces, hover base
 *   seam         #2A3242   borders, hairlines
 *   pastelBlue   #9CC3FF   primary accent, active buttons
 *   ice          #B8D4FF   accent hover
 *   blueMist     #1A2436   chip & selected row fill
 *   frost        #EEF2F8   primary text
 *   fog          #9AA4B5   secondary text
 *   amber        #F2C98B   warning
 *   mint         #A8D8B9   success
 *   coral        #F4A3A8   error / danger
 *
 * Light:
 *   bg           #F4F7FC   page background
 *   card         #FFFFFF   cards & panels
 *   muted        #EAEFF8   inputs & muted surfaces
 *   seamLight    #D5DFEE   borders
 *   accentLight  #3A64B0   accent (5.8:1 contrast on white)
 *   textLight    #10141C   primary text
 *   secLight     #5B6475   secondary text
 */

import {defineTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '../themes/neutral/neutralTheme';

const NIGHT = '#0B0D12';
const GRAPHITE = '#141821';
const STEEL = '#1D2330';
const SEAM = '#2A3242';
const PASTEL_BLUE = '#9CC3FF';
const BLUE_MIST = '#1A2436';
const FROST = '#EEF2F8';
const FOG = '#9AA4B5';
const AMBER = '#F2C98B';
const MINT = '#A8D8B9';
const CORAL = '#F4A3A8';

const LIGHT_BG = '#F4F7FC';
const LIGHT_CARD = '#FFFFFF';
const LIGHT_MUTED = '#EAEFF8';
const LIGHT_SEAM = '#D5DFEE';
const LIGHT_ACCENT = '#3A64B0';
const LIGHT_WASH = '#E3ECFA';
const LIGHT_TEXT = '#10141C';
const LIGHT_SEC = '#5B6475';

export const shiftTeamTheme = defineTheme({
  name: 'shiftteam',
  extends: neutralTheme,

  typography: {
    scale: {base: 16, ratio: 1.18},
    body: {
      family: '"Manrope"',
      fallbacks: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    },
    heading: {
      family: '"Unbounded"',
      fallbacks: '"Manrope", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      weights: {1: 'bold', 2: 'bold', 3: 'semibold', 4: 'semibold'},
    },
    code: {
      family: 'ui-monospace',
      fallbacks: '"SF Mono", Monaco, Consolas, "Liberation Mono", monospace',
    },
  },

  radius: {base: 6, multiplier: 1},

  motion: {fast: 120, medium: 240, slow: 480, ratio: 0.75},

  tokens: {
    // Surfaces
    '--color-background-body': [LIGHT_BG, NIGHT],
    '--color-background-surface': [LIGHT_CARD, GRAPHITE],
    '--color-background-card': [LIGHT_CARD, GRAPHITE],
    '--color-background-popover': [LIGHT_CARD, GRAPHITE],
    '--color-background-muted': [LIGHT_MUTED, STEEL],

    // Accent
    '--color-accent': [LIGHT_ACCENT, PASTEL_BLUE],
    '--color-accent-muted': [LIGHT_WASH, BLUE_MIST],
    '--color-on-accent': [LIGHT_CARD, NIGHT],
    '--color-text-accent': [LIGHT_ACCENT, PASTEL_BLUE],
    '--color-icon-accent': [LIGHT_ACCENT, PASTEL_BLUE],

    // Text
    '--color-text-primary': [LIGHT_TEXT, FROST],
    '--color-text-secondary': [LIGHT_SEC, FOG],
    '--color-text-disabled': ['#9AA3B2', '#5C6577'],

    // Icons
    '--color-icon-primary': [LIGHT_TEXT, FROST],
    '--color-icon-secondary': [LIGHT_SEC, FOG],
    '--color-icon-disabled': ['#9AA3B2', '#5C6577'],

    // Borders & hairlines
    '--color-border': [LIGHT_SEAM, SEAM],
    '--color-border-emphasized': ['#C3D0E4', '#384357'],
    '--color-border-control': ['#AEBED6', '#424E66'],

    // Semantic statuses
    '--color-info': [LIGHT_ACCENT, PASTEL_BLUE],
    '--color-info-muted': [LIGHT_WASH, BLUE_MIST],
    '--color-on-info': [LIGHT_CARD, NIGHT],
    '--color-text-info': [LIGHT_ACCENT, PASTEL_BLUE],
    '--color-on-info-muted': ['#23447D', '#D7E6FF'],

    '--color-success': ['#1F6E43', MINT],
    '--color-success-muted': ['#E3F3EA', '#142920'],
    '--color-on-success': [LIGHT_CARD, NIGHT],
    '--color-text-success': ['#1F6E43', MINT],
    '--color-on-success-muted': ['#175232', '#C5EAD1'],

    '--color-warning': ['#9C6514', AMBER],
    '--color-warning-muted': ['#FBF1DF', '#2B2214'],
    '--color-on-warning': [LIGHT_CARD, NIGHT],
    '--color-text-warning': ['#8A580F', AMBER],
    '--color-on-warning-muted': ['#6E450A', '#F7DAB0'],

    '--color-error': ['#B5353E', CORAL],
    '--color-error-muted': ['#FCEAE9', '#2E181B'],
    '--color-on-error': [LIGHT_CARD, NIGHT],
    '--color-text-error': ['#A12D35', CORAL],
    '--color-on-error-muted': ['#83232A', '#FAC5C9'],

    // Neutral interactive wash
    '--color-neutral': ['#E5ECF6', '#212836'],

    // Skeleton & hover tint
    '--color-skeleton': ['#E2E8F2', '#1F2634'],
    '--color-tint-hover': [LIGHT_TEXT, FROST],

    // Shape
    '--radius-inner': '0.375rem',
    '--radius-element': '0.625rem',
    '--radius-container': '0.875rem',
    '--radius-page': '1rem',

    // Shadows
    '--shadow-low':
      '0 1px 2px light-dark(rgba(16, 20, 28, 0.05), rgba(0, 0, 0, 0.45))',
    '--shadow-med':
      '0 2px 6px light-dark(rgba(16, 20, 28, 0.06), rgba(0, 0, 0, 0.55)), ' +
      '0 10px 24px light-dark(rgba(16, 20, 28, 0.05), rgba(0, 0, 0, 0.4))',
    '--shadow-high':
      '0 6px 14px light-dark(rgba(16, 20, 28, 0.08), rgba(0, 0, 0, 0.6)), ' +
      '0 20px 44px light-dark(rgba(16, 20, 28, 0.09), rgba(0, 0, 0, 0.55))',
  },

  components: {
    button: {
      base: {
        borderRadius: 'var(--radius-element)',
        fontWeight: 'var(--font-weight-semibold)',
      },
      'variant:primary': {
        fontWeight: 'var(--font-weight-semibold)',
      },
    },

    card: {
      base: {
        borderRadius: 'var(--radius-container)',
        borderColor: 'var(--color-border)',
        padding: 'var(--spacing-4)',
      },
    },

    section: {
      base: {
        padding: 'var(--spacing-5)',
      },
    },

    'top-nav': {
      base: {
        borderBottomColor: 'var(--color-border)',
      },
    },

    item: {
      selected: {
        backgroundColor: 'var(--color-accent-muted)',
        '--color-text-secondary': 'var(--color-text-primary)',
      },
    },
  },
});
