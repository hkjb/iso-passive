import type { SimUpdatePayload } from '@/events/gameEvents';
import { taxCollectorHudLine } from '@/ui/taxStatus';

export interface HudEventLine {
  icon: string;
  text: string;
}

/** Fits one line in the status event log (~236px @ 10px mono). */
const EVENT_LOG_MAX_CHARS = 34;

function truncateEventText(text: string): string {
  const trimmed = text.replace(/\s+/g, ' ').trim();
  if (trimmed.length <= EVENT_LOG_MAX_CHARS) return trimmed;
  const maxBody = EVENT_LOG_MAX_CHARS - 1;
  const slice = trimmed.slice(0, maxBody);
  const lastSpace = slice.lastIndexOf(' ');
  if (lastSpace > 0) {
    return `${slice.slice(0, lastSpace)}…`;
  }
  return `${slice}…`;
}

export function buildHudEventLines(data: SimUpdatePayload): HudEventLine[] {
  const lines: HudEventLine[] = [];

  if (data.raidTelegraphing && data.raidName) {
    lines.push({
      icon: '⚠',
      text: truncateEventText(
        `Major assault — ${data.raidName} from ${data.raidFront ?? '?'}`
      ),
    });
  } else if (data.raidActive && data.raidName) {
    const kind = data.raidIsMajor ? 'Major' : 'Skirmish';
    lines.push({
      icon: '⚔',
      text: truncateEventText(
        `${kind}: ${data.raidName} · ${data.enemyCount} foes`
      ),
    });
  } else {
    const s = data.peaceProgress.skirmishes;
    const m = data.peaceProgress.untilMajor;
    lines.push({
      icon: '⚠',
      text: truncateEventText(
        s > 0 ? `Threat ${s}/${m} until major` : 'Calm before first skirmish'
      ),
    });
  }

  lines.push({
    icon: '◎',
    text: truncateEventText(taxCollectorHudLine(data.tax)),
  });

  if (data.campaign) {
    const c = data.campaign;
    lines.push({
      icon: '★',
      text: truncateEventText(
        `Campaign ${c.levelId}: ${c.levelName} · majors ${c.majorsSurvived}/${c.majorsRequired}`
      ),
    });
  }

  if (data.growthHint) {
    lines.push({ icon: '↑', text: truncateEventText(data.growthHint) });
  }

  return lines.slice(0, 3);
}

export function formatEventLogBlock(
  lines: HudEventLine[],
  simMinute?: number
): string {
  const tick =
    simMinute !== undefined && simMinute > 0 ? `[${simMinute}m] ` : '';
  return lines
    .map((l) => truncateEventText(`${l.icon} ${tick}${l.text}`))
    .join('\n');
}
