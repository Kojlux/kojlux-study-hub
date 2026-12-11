import type { MouseEvent, ReactElement } from 'react';
import { AlignLeft, ChevronRight, FileText, HelpCircle } from 'lucide-react';
import type { HistoryItem } from '../../types';
import type { ActivityMeta } from './types';
import { formatRelativeTime } from './utils';
import { useLanguage } from '../../context/LanguageContext';

interface RecentActivityProps {
  items: readonly HistoryItem[];
  onSelect: (item: HistoryItem) => void;
  onCreate: () => void;
  guided?: boolean;
}

interface ActivityRowProps {
  item: HistoryItem;
  onSelect: (item: HistoryItem) => void;
}

/** Quiz -> question mark; summary -> page lines. */
function activityMeta(type: HistoryItem['type']): ActivityMeta {
  if (type === 'quiz') return { label: 'Quiz', icon: HelpCircle, tone: 'indigo' };
  return { label: 'Summary', icon: AlignLeft, tone: 'amber' };
}

function ActivityRow({ item, onSelect }: ActivityRowProps): ReactElement {
  const { t } = useLanguage();
  const meta: ActivityMeta = activityMeta(item.type);
  const Icon = meta.icon;
  const handleClick = (_event: MouseEvent<HTMLButtonElement>): void => onSelect(item);

  return (
    <article>
      <button type="button" className={`kh-activity kh-tone-${meta.tone}`} onClick={handleClick}>
        <span className="kh-activity-icon" aria-hidden="true">
          <Icon size={16} strokeWidth={2.1} />
        </span>
        <span className="kh-activity-copy">
          <span className="kh-activity-title">{item.title}</span>
          <span className="kh-activity-type">{t(meta.label)}</span>
        </span>
        <time className="kh-activity-time" dateTime={item.createdAt}>
          {formatRelativeTime(item.createdAt)}
        </time>
        <ChevronRight className="kh-activity-chevron" size={16} aria-hidden="true" />
      </button>
    </article>
  );
}

export default function RecentActivity({ items, onSelect, onCreate, guided = false }: RecentActivityProps): ReactElement {
  const { t } = useLanguage();
  const handleCreate = (_event: MouseEvent<HTMLButtonElement>): void => onCreate();

  return (
    <section className="kh-recent-section" aria-labelledby="kh-recent-title">
      <h2 id="kh-recent-title" className="kh-section-title">
        {t('Recent')}
      </h2>
      <div className="kh-recent-card">
        {items.length > 0 ? (
          <ul className="kh-recent">
            {items.map((item) => (
              <li key={item.id}>
                <ActivityRow item={item} onSelect={onSelect} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="kh-empty">
            <span className="kh-empty-icon" aria-hidden="true">
              <FileText size={18} />
            </span>
            <p>
              {guided
                ? t('Your first quiz or summary will appear here. Follow the highlighted steps to make one.')
                : t('Nothing here yet. Build your first quiz or summary to start your streak.')}
            </p>
            {!guided && (
              <button type="button" className="kh-link" onClick={handleCreate}>
                {t('Create your first quiz')}
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
