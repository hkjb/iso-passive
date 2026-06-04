/** Three-level HUD typography — large (gold), medium (stats), small (supporting). */

const HUD_FONT =
  'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export const HUD_TYPE = {
  lg: {
    fontFamily: HUD_FONT,
    fontSize: '24px',
    color: '#ffd166',
    fontStyle: 'bold' as const,
  },
  md: {
    fontFamily: HUD_FONT,
    fontSize: '14px',
    color: '#dee2e6',
  },
  mdAccent: {
    fontFamily: HUD_FONT,
    fontSize: '13px',
    color: '#e9c46a',
  },
  sm: {
    fontFamily: HUD_FONT,
    fontSize: '11px',
    color: '#adb5bd',
  },
  smMuted: {
    fontFamily: HUD_FONT,
    fontSize: '11px',
    color: '#868e96',
  },
  xs: {
    fontFamily: HUD_FONT,
    fontSize: '10px',
    color: '#6c757d',
  },
  xsMono: {
    fontFamily: HUD_FONT,
    fontSize: '10px',
    color: '#868e96',
  },
} as const;
