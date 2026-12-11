import { Languages } from 'lucide-react';
import { LANGUAGES, useLanguage } from '../context/LanguageContext';

export default function LanguageSelect({ compact = false }: { compact?: boolean }) {
  const { language, setLanguage, t } = useLanguage();
  const updateLanguage = (value: string) => {
    const selected = LANGUAGES.find(({ code }) => code === value);
    if (selected) setLanguage(selected.code);
  };

  if (compact) {
    return (
      <label className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white/80 px-3 py-2 text-slate-600 shadow-sm dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-300">
        <Languages className="h-4 w-4 text-focus-primary" aria-hidden="true" />
        <span className="sr-only">{t('Choose language')}</span>
        <select
          value={language}
          onChange={(event) => updateLanguage(event.target.value)}
          aria-label={t('Choose language')}
          className="max-w-28 bg-transparent text-xs font-semibold outline-none"
        >
          {LANGUAGES.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
        </select>
      </label>
    );
  }

  return (
    <div className="flex items-center justify-between gap-3 px-4 py-4">
      <span className="flex items-center gap-2.5 text-[0.9375rem] font-medium text-slate-900 dark:text-white">
        <Languages className="h-5 w-5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
        {t('Language')}
      </span>
      <label>
        <span className="sr-only">{t('Choose language')}</span>
        <select
          value={language}
          onChange={(event) => updateLanguage(event.target.value)}
          aria-label={t('Choose language')}
          className="max-w-40 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-focus-primary dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          {LANGUAGES.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
        </select>
      </label>
    </div>
  );
}
