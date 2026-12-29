'use client';
import { useState } from 'react';
import { audioForm } from './client';
import { Mic, Send } from './icons';
import { useRecorder } from './use-recorder';

/** The one input box: type and press Enter, or tap the mic and talk. */
export function Composer({ label, hint, busy, onSend, onError, big = false }: {
  label: string;
  hint: string;
  busy: boolean;
  onSend: (body: FormData | { text: string }) => void;
  onError: (message: string) => void;
  big?: boolean;
}) {
  const [text, setText] = useState('');
  const mic = useRecorder((audio) => (audio ? onSend(audioForm(audio)) : onError('I could not hear anything. Try again, or type it.')));
  const submit = () => {
    if (!text.trim() || busy) return;
    onSend({ text: text.trim() });
    setText('');
  };
  return (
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
        placeholder={mic.recording ? 'Listening. Tap the mic when you are done.' : hint}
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
      <button
        type="button"
        aria-label={mic.recording ? 'Stop and use this' : 'Speak'}
        aria-pressed={mic.recording}
        disabled={busy}
        className={`round-btn ${mic.recording ? 'bg-serial text-white' : 'text-ink hover:bg-counter'}`}
        onClick={() => {
          onError('');
          if (mic.recording) mic.stop();
          else mic.start().catch(() => onError('Allow the microphone in your browser, or type instead.'));
        }}
      >
        <Mic />
      </button>
      <button aria-label="Send" disabled={busy || mic.recording || !text.trim()} className="round-btn bg-ink text-white"><Send /></button>
    </form>
  );
}
