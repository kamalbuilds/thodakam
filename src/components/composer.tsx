'use client';
import { useEffect, useState } from 'react';
import { audioForm } from './client';
import { Mic, Send } from './icons';
import { useRecorder } from './use-recorder';

const WORDS = {
  speak: 'Speak',
  stop: 'Stop and use this',
  send: 'Send',
  listening: 'Listening. Tap the mic when you are done.',
  unheard: 'I could not hear anything. Try again, or type it.',
  noMic: 'Allow the microphone in your browser, or type instead.',
};

/** The one input box: type and press Enter, or tap the mic and talk. `big` puts a large voice button first. */
export function Composer({ label, hint, busy, onSend, onError, big = false, words = WORDS, initial = '' }: {
  label: string;
  hint: string;
  busy: boolean;
  onSend: (body: FormData | { text: string }) => void;
  onError: (message: string) => void;
  big?: boolean;
  words?: typeof WORDS;
  /** Text to start with, shown for the person to check and send. */
  initial?: string;
}) {
  const [text, setText] = useState('');
  useEffect(() => {
    if (initial) setText(initial);
  }, [initial]);
  const mic = useRecorder((audio) => (audio ? onSend(audioForm(audio)) : onError(words.unheard)));
  const toggle = () => {
    onError('');
    if (mic.recording) mic.stop();
    else mic.start().catch(() => onError(words.noMic));
  };
  const submit = () => {
    if (!text.trim() || busy) return;
    onSend({ text: text.trim() });
    setText('');
  };
  const form = (
    <form
      className="flex items-end gap-1 rounded-[26px] border-[1.5px] border-ink bg-white p-1.5 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-ink"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <textarea
        rows={big ? 2 : 1}
        className="bare field-sizing-content max-h-48 min-h-12 min-w-0 flex-1 resize-none bg-transparent px-4 py-3 text-lg leading-6 placeholder:text-soft"
        aria-label={label}
        placeholder={mic.recording ? words.listening : hint}
        maxLength={500}
        value={text}
        disabled={mic.recording}
        onChange={(e) => setText(e.target.value.trim() ? e.target.value : '')}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            submit();
          }
        }}
      />
      {!big && (
        <button
          type="button"
          aria-label={mic.recording ? words.stop : words.speak}
          aria-pressed={mic.recording}
          disabled={busy}
          className={`round-btn ${mic.recording ? 'bg-serial text-white' : 'text-ink hover:bg-counter'}`}
          onClick={toggle}
        >
          <Mic />
        </button>
      )}
      <button aria-label={words.send} disabled={busy || mic.recording || !text.trim()} className="round-btn bg-ink text-white"><Send /></button>
    </form>
  );
  if (!big) return form;
  return (
    <div>
      <button type="button" aria-pressed={mic.recording} disabled={busy} className={`btn min-h-28 w-full flex-col text-2xl ${mic.recording ? 'bg-serial text-white' : 'btn-main'}`} onClick={toggle}>
        <Mic size={36} />
        {mic.recording ? words.stop : words.speak}
      </button>
      <div className="my-2 h-2 overflow-hidden rounded-full" aria-hidden="true">
        {mic.recording && <div className="h-full origin-left bg-serial" style={{ transform: `scaleX(${Math.max(0.04, mic.level)})` }} />}
      </div>
      {form}
    </div>
  );
}
