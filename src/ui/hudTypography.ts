/** Three-level HUD typography — large (gold), medium (stats), small (supporting). */

export const HUD_TYPE = {
  lg: {
    fontSize: '24px',
    color: '#ffd166',
    fontStyle: 'bold' as const,
  },
  md: {
    fontSize: '14px',
    color: '#dee2e6',
  },
  mdAccent: {
    fontSize: '13px',
    color: '#e9c46a',
  },
  sm: {
    fontSize: '11px',
    color: '#adb5bd',
  },
  smMuted: {
    fontSize: '11px',
    color: '#868e96',
  },
  xs: {
    fontSize: '10px',
    color: '#6c757d',
  },
  xsMono: {
    fontSize: '10px',
    color: '#868e96',
  },
} as const;
