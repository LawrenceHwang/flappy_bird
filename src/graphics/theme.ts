/**
 * Visual design tokens for the whole game.
 *
 * Everything here is tuned for one art direction: a premium storybook
 * kingdom at golden hour — warm key light, jewel-toned glass chrome,
 * gold-leaf titles, and soft cinematic colour grading.
 */

const SERIF_DISPLAY = 'Georgia, Cambria, "Times New Roman", serif';
const UI_SANS = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

export const GRAPHICS_THEME = {
  fonts: {
    display: `700 46px ${SERIF_DISPLAY}`,
    title: `700 34px ${SERIF_DISPLAY}`,
    panelHeader: `700 23px ${SERIF_DISPLAY}`,
    eyebrow: `600 11px ${UI_SANS}`,
    label: `700 10px ${UI_SANS}`,
    body: `600 12px ${UI_SANS}`,
    button: `700 18px ${UI_SANS}`,
    buttonSub: `600 10px ${UI_SANS}`,
    hud: `700 48px ${UI_SANS}`,
    hudValue: `700 15px ${UI_SANS}`,
  },
  /** Canvas `letterSpacing` applied to small caps text. */
  tracking: {
    eyebrow: '1.6px',
    label: '1.2px',
    button: '0.4px',
  },
  radii: {
    chip: 14,
    button: 18,
    panel: 26,
  },
  text: {
    primary: '#FBF7EF',
    secondary: 'rgba(255, 244, 226, 0.84)',
    muted: 'rgba(255, 236, 206, 0.6)',
    faint: 'rgba(255, 235, 205, 0.4)',
    dark: '#241722',
    shadow: 'rgba(13, 12, 25, 0.44)',
  },
  /** Gold-leaf ramp used by titles and hero numerals. */
  gold: {
    highlight: '#FFFDF3',
    light: '#FFE7B4',
    mid: '#F3C778',
    deep: '#D89350',
    ember: '#B96A3C',
    outline: 'rgba(88, 48, 30, 0.9)',
    glow: 'rgba(255, 202, 130, 0.34)',
  },
  surface: {
    panelTop: 'rgba(43, 45, 82, 0.72)',
    panelUpper: 'rgba(28, 31, 60, 0.82)',
    panelMid: 'rgba(19, 22, 43, 0.88)',
    panelBottom: 'rgba(11, 13, 27, 0.94)',
    panelBorderTop: 'rgba(255, 245, 224, 0.34)',
    panelBorderBottom: 'rgba(255, 240, 216, 0.1)',
    panelInnerBorder: 'rgba(255, 255, 255, 0.07)',
    panelShadow: 'rgba(6, 8, 20, 0.5)',
    panelInnerShadow: 'rgba(0, 0, 0, 0.34)',
    highlight: 'rgba(255, 255, 255, 0.11)',
    sheen: 'rgba(255, 250, 236, 0.16)',
    footerGlow: 'rgba(122, 158, 250, 0.16)',
    candleGlow: 'rgba(255, 198, 122, 0.12)',
    chipTop: 'rgba(43, 48, 90, 0.9)',
    chipBottom: 'rgba(15, 19, 35, 0.94)',
    wellTop: 'rgba(8, 10, 22, 0.42)',
    wellBottom: 'rgba(8, 10, 22, 0.2)',
  },
  buttons: {
    violet: {
      base: '#5568F0',
      light: '#A6B6FF',
      dark: '#222C74',
      text: '#FBF7EF',
      glow: 'rgba(112, 132, 255, 0.55)',
      rim: 'rgba(226, 234, 255, 0.5)',
    },
    emerald: {
      base: '#1F9E86',
      light: '#79EFD3',
      dark: '#0C4A43',
      text: '#FBF7EF',
      glow: 'rgba(88, 231, 196, 0.5)',
      rim: 'rgba(206, 255, 242, 0.46)',
    },
    gold: {
      base: '#D89F35',
      light: '#FFE3A2',
      dark: '#7C4E14',
      text: '#2A1B14',
      glow: 'rgba(255, 214, 128, 0.56)',
      rim: 'rgba(255, 246, 216, 0.6)',
    },
    slate: {
      base: '#6D7488',
      light: '#D4DCEE',
      dark: '#2E3341',
      text: '#FBF7EF',
      glow: 'rgba(199, 214, 240, 0.34)',
      rim: 'rgba(232, 240, 255, 0.4)',
    },
    rose: {
      base: '#C85E72',
      light: '#FFB0C2',
      dark: '#6B2A3A',
      text: '#FBF7EF',
      glow: 'rgba(255, 146, 172, 0.44)',
      rim: 'rgba(255, 222, 232, 0.46)',
    },
    cyan: {
      base: '#2A8CC9',
      light: '#A5E4FF',
      dark: '#0F3B5D',
      text: '#FBF7EF',
      glow: 'rgba(122, 214, 255, 0.44)',
      rim: 'rgba(220, 245, 255, 0.46)',
    },
  },
  hud: {
    scoreOutline: '#3A1B2E',
    scoreFill: '#FBF7EF',
    scoreShadow: 'rgba(9, 8, 18, 0.55)',
    urgent: '#FF9A76',
    badgeStroke: 'rgba(255, 244, 220, 0.18)',
    badgeInnerStroke: 'rgba(255, 255, 255, 0.06)',
  },
  world: {
    vignetteTop: 'rgba(9, 16, 40, 0.3)',
    vignetteBottom: 'rgba(66, 26, 42, 0.32)',
    warmGlow: 'rgba(255, 214, 148, 0.3)',
    coolGlow: 'rgba(150, 190, 255, 0.16)',
    haze: 'rgba(196, 214, 240, 0.14)',
    gradeWarm: 'rgba(255, 176, 104, 0.12)',
    gradeCool: 'rgba(56, 82, 148, 0.16)',
  },
} as const;

export type ButtonTone = keyof typeof GRAPHICS_THEME.buttons;
