import type { ReactElement } from 'react';
import { Flame } from 'lucide-react';
import { badgeName, earnedMilestone, nextMilestoneFor, prevMilestoneFor, StreakRing } from './BadgeSystem';
import { useLanguage } from '../../context/LanguageContext';

interface StreakPillProps {
  /** Current streak shown inside the ring. */
  streak: number;
  /** Lifetime active days — drives tier + progress, same as the badge modal. */
  daysActive: number;
  onOpen: () => void;
}

/** Compact streak micro-widget: progress ring + tier name + days to go. */
export default function StreakPill({ streak, daysActive, onOpen }: StreakPillProps): ReactElement {
  const { t } = useLanguage();
  const earned: number = earnedMilestone(daysActive);
  const next: number = nextMilestoneFor(daysActive);
  const prev: number = prevMilestoneFor(daysActive);
  const progress: number = Math.min(Math.max((daysActive - prev) / Math.max(next - prev, 1), 0), 1);
  const remaining: number = Math.max(next - daysActive, 0);

  const tier: string = earned > 0 ? t(badgeName(earned)) : t('Start your streak');
  const milestone = t(badgeName(next));
  const sub: string = remaining > 0
    ? remaining === 1
      ? t('1 day to {{milestone}}', { milestone })
      : t('{{count}} days to {{milestone}}', { count: remaining, milestone })
    : t('{{milestone}} ready', { milestone });

  return (
    <button
      type="button"
      className="kh-streak"
      onClick={onOpen}
      aria-label={t('View streak progress. {{count}} day streak, {{tier}}. {{detail}}.', { count: streak, tier, detail: sub })}
    >
      <span className="kh-streak-ring" aria-hidden="true">
        <StreakRing progress={progress} size={36} stroke={3} color="currentColor" />
        <span className="kh-streak-count">{streak}</span>
      </span>
      <span className="kh-streak-copy">
        <span className="kh-streak-title">
          <Flame size={12} aria-hidden="true" /> {tier}
        </span>
        <span className="kh-streak-sub">{sub}</span>
      </span>
    </button>
  );
}
