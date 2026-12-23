import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Pause, Play, Square, Volume2 } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import type { LanguageCode } from '../context/LanguageContext';

type PlaybackStatus = 'idle' | 'speaking' | 'paused' | 'error';

const SPEECH_OWNER_EVENT = 'kojlux:speech-owner';
const SPEECH_LANGUAGE_TAGS: Record<LanguageCode, string> = {
  en: 'en-US',
  es: 'es-ES',
  fr: 'fr-FR',
  sw: 'sw-KE',
};
const NON_SPOKEN_KEYS = new Set([
  'metadata',
  'imagequeries',
  'id',
  'type',
  'kind',
  'generatedat',
  'estimatedexamdate',
  'orchestratorreasoning',
  'url',
  'sourceurl',
  'imageurl',
  'thumbnailurl',
  'mimetype',
  'passagetype',
]);

export function extractReadableText(value: unknown): string {
  const parts: string[] = [];
  const visit = (entry: unknown, key = ''): void => {
    if (NON_SPOKEN_KEYS.has(key.toLowerCase()) || entry == null) return;
    if (typeof entry === 'string') {
      if (entry.trim()) parts.push(entry.trim());
      return;
    }
    if (typeof entry === 'number' && Number.isFinite(entry)) {
      parts.push(String(entry));
      return;
    }
    if (Array.isArray(entry)) {
      entry.forEach((item) => visit(item));
      return;
    }
    if (typeof entry === 'object') {
      Object.entries(entry).forEach(([childKey, childValue]) => visit(childValue, childKey));
    }
  };

  visit(value);
  return normalizeSpeechText(parts.join('. '));
}

function normalizeSpeechText(text: string): string {
  return text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\\\[([\s\S]*?)\\\]|\\\(([\s\S]*?)\\\)/g, (_match, displayMath: string, inlineMath: string) => displayMath ?? inlineMath)
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '$1 divided by $2')
    .replace(/\\sqrt\{([^{}]+)\}/g, 'square root of $1')
    .replace(/\\(?:times|cdot)\b/g, ' times ')
    .replace(/\\div\b/g, ' divided by ')
    .replace(/\\pi\b/g, ' pi ')
    .replace(/\\[a-zA-Z]+/g, ' ')
    .replace(/\^(\{[^}]+\}|\w+)/g, ' to the power of $1')
    .replace(/[$*_`#>|{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitIntoChunks(text: string): string[] {
  const sentences = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [text];
  const chunks: string[] = [];
  let current = '';

  for (const sentence of sentences) {
    if (sentence.length > 1800) {
      if (current) {
        chunks.push(current.trim());
        current = '';
      }
      const words = sentence.split(/\s+/);
      let longChunk = '';
      for (const word of words) {
        if (longChunk && longChunk.length + word.length + 1 > 1800) {
          chunks.push(longChunk);
          longChunk = '';
        }
        longChunk = longChunk ? `${longChunk} ${word}` : word;
      }
      if (longChunk) chunks.push(longChunk);
      continue;
    }

    if (current && current.length + sentence.length > 1800) {
      chunks.push(current.trim());
      current = '';
    }
    current += sentence;
  }

  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

export default function ReadAloud({
  text,
  onReadingChange,
  className = '',
}: {
  text: string;
  onReadingChange?: (reading: boolean) => void;
  className?: string;
}) {
  const { language, t } = useLanguage();
  const id = useId();
  const [status, setStatus] = useState<PlaybackStatus>('idle');
  const [rate, setRate] = useState(1);
  const [errorMessage, setErrorMessage] = useState('');
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const chunksRef = useRef<string[]>([]);
  const chunkIndexRef = useRef(0);
  const onReadingChangeRef = useRef(onReadingChange);
  const previousTextRef = useRef(text);

  useEffect(() => {
    onReadingChangeRef.current = onReadingChange;
  }, [onReadingChange]);

  const updateStatus = useCallback((next: PlaybackStatus) => {
    setStatus(next);
    onReadingChangeRef.current?.(next === 'speaking' || next === 'paused');
  }, []);

  const stopReading = useCallback(() => {
    const ownsSpeech = utteranceRef.current !== null;
    utteranceRef.current = null;
    chunksRef.current = [];
    chunkIndexRef.current = 0;
    if (ownsSpeech && typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      window.dispatchEvent(new CustomEvent<string>(SPEECH_OWNER_EVENT, { detail: id }));
    }
    updateStatus('idle');
  }, [id, updateStatus]);

  useEffect(() => {
    const onSpeechOwnerChange = (event: Event): void => {
      const owner = (event as CustomEvent<string>).detail;
      if (owner === id || !utteranceRef.current) return;
      utteranceRef.current = null;
      chunksRef.current = [];
      chunkIndexRef.current = 0;
      updateStatus('idle');
    };
    window.addEventListener(SPEECH_OWNER_EVENT, onSpeechOwnerChange);
    return () => {
      window.removeEventListener(SPEECH_OWNER_EVENT, onSpeechOwnerChange);
      if (utteranceRef.current) {
        utteranceRef.current = null;
        window.speechSynthesis.cancel();
        window.dispatchEvent(new CustomEvent<string>(SPEECH_OWNER_EVENT, { detail: id }));
      }
    };
  }, [id, updateStatus]);

  useEffect(() => {
    if (previousTextRef.current !== text && utteranceRef.current) stopReading();
    previousTextRef.current = text;
  }, [text, stopReading]);

  useEffect(() => {
    if (utteranceRef.current) stopReading();
  }, [language, stopReading]);

  const startReading = (): void => {
    const speech = window.speechSynthesis;
    if (!speech || typeof SpeechSynthesisUtterance === 'undefined') {
      setErrorMessage(t('Read aloud is not available in this browser.'));
      updateStatus('error');
      return;
    }

    const cleanedText = normalizeSpeechText(text);
    if (!cleanedText) return;

    speech.cancel();
    window.dispatchEvent(new CustomEvent<string>(SPEECH_OWNER_EVENT, { detail: id }));
    chunksRef.current = splitIntoChunks(cleanedText);
    chunkIndexRef.current = 0;
    setErrorMessage('');
    updateStatus('speaking');

    const speakNextChunk = (): void => {
      const chunk = chunksRef.current[chunkIndexRef.current];
      if (!chunk) {
        utteranceRef.current = null;
        updateStatus('idle');
        return;
      }

      const utterance = new SpeechSynthesisUtterance(chunk);
      utterance.lang = SPEECH_LANGUAGE_TAGS[language];
      utterance.rate = rate;
      const matchingVoice = speech.getVoices().find((voice) =>
        voice.lang.toLowerCase().startsWith(language)
      );
      if (matchingVoice) utterance.voice = matchingVoice;

      utterance.onend = () => {
        if (utteranceRef.current !== utterance) return;
        chunkIndexRef.current += 1;
        speakNextChunk();
      };
      utterance.onerror = () => {
        if (utteranceRef.current !== utterance) return;
        utteranceRef.current = null;
        chunksRef.current = [];
        setErrorMessage(t('Speech playback failed. Try again.'));
        updateStatus('error');
      };

      utteranceRef.current = utterance;
      speech.speak(utterance);
    };

    speakNextChunk();
  };

  const toggleReading = (): void => {
    if (status === 'speaking') {
      window.speechSynthesis.pause();
      updateStatus('paused');
    } else if (status === 'paused') {
      window.speechSynthesis.resume();
      updateStatus('speaking');
    } else {
      startReading();
    }
  };

  const isActive = status === 'speaking' || status === 'paused';
  const buttonLabel = status === 'speaking'
    ? t('Pause reading')
    : status === 'paused'
      ? t('Resume reading')
      : t('Listen');

  return (
    <div className={`inline-flex max-w-full items-center gap-1 rounded-full border px-1.5 py-1 transition-colors ${
      isActive
        ? 'border-focus-primary/40 bg-focus-primary/10 text-focus-primary'
        : 'border-slate-200 bg-white/80 text-slate-600 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-200'
    } ${className}`}>
      <button
        type="button"
        onClick={toggleReading}
        disabled={!text.trim()}
        aria-label={buttonLabel}
        aria-pressed={isActive}
        className="inline-flex min-h-7 items-center gap-1.5 rounded-full px-2 text-xs font-semibold transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-slate-800"
      >
        {status === 'speaking' ? <Pause size={14} aria-hidden="true" /> : status === 'paused' ? <Play size={14} aria-hidden="true" /> : <Volume2 size={14} aria-hidden="true" />}
        <span>{buttonLabel}</span>
      </button>
      {isActive && (
        <button
          type="button"
          onClick={stopReading}
          aria-label={t('Stop reading')}
          title={t('Stop reading')}
          className="grid h-7 w-7 shrink-0 place-items-center rounded-full transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Square size={12} aria-hidden="true" />
        </button>
      )}
      <label className="shrink-0">
        <span className="sr-only">{t('Reading speed')}</span>
        <select
          value={rate}
          onChange={(event) => setRate(Number(event.target.value))}
          aria-label={t('Reading speed')}
          title={t('Reading speed')}
          className="max-w-14 cursor-pointer rounded-full border-0 bg-transparent py-1 pl-1 pr-1 text-[0.6875rem] font-semibold text-slate-600 outline-none dark:text-white"
        >
          <option value={0.75}>0.75×</option>
          <option value={1}>1×</option>
          <option value={1.25}>1.25×</option>
          <option value={1.5}>1.5×</option>
        </select>
      </label>
      <span className="sr-only" aria-live="polite">
        {status === 'speaking' ? t('Reading aloud') : errorMessage}
      </span>
      {errorMessage && (
        <span role="alert" className="max-w-40 px-2 text-[0.625rem] text-rose-600 dark:text-rose-300">
          {errorMessage}
        </span>
      )}
    </div>
  );
}
