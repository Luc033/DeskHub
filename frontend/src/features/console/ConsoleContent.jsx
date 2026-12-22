import { useEffect, useState, useRef } from 'react';
import { BookOpen } from 'lucide-react';
import { json } from '../system/api';
import './console.css';

function useRotation(userId, blocked, paused) {
  const [entry, show] = useState(null);
  const [hidden, hide] = useState(document.hidden);
  const [revision, reload] = useState(0);
  const last = useRef(null);
  const reset = useRef(true);
  const disabled = useRef(false);
  const confirmed = useRef(null);
  useEffect(() => {
    function refresh() {
      reset.current = true;
      last.current = null;
      show(null);
      reload((v) => v + 1);
    }
    const visibility = () => {
      hide(document.hidden);
      if (!document.hidden && disabled.current) refresh();
    };
    const channel = window.BroadcastChannel
      ? new BroadcastChannel('deskhub:console:' + userId)
      : null;
    window.addEventListener('deskhub:console', refresh);
    document.addEventListener('visibilitychange', visibility);
    if (channel)
      channel.onmessage = ({ data }) => {
        if (data === 'reload') refresh();
      };
    return () => {
      channel?.close();
      window.removeEventListener('deskhub:console', refresh);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [userId]);
  useEffect(() => {
    if (hidden || blocked || paused) return;
    const controller = new AbortController(),
      { signal } = controller;
    const channel = window.BroadcastChannel
      ? new BroadcastChannel('deskhub:console:' + userId)
      : null;
    let timer,
      leader = false;
    function receive(data) {
      if (signal.aborted) return;
      last.current = data;
      disabled.current = !!data.disabled;
      reset.current = false;
      show(data);
    }
    function publish(data) {
      receive(data);
      channel?.postMessage({ entry: data });
    }
    if (channel)
      channel.onmessage = ({ data }) => {
        if (data === 'request' && leader && last.current)
          channel.postMessage({ entry: last.current });
        if (data?.entry && !leader) receive(data.entry);
      };
    async function tick() {
      if (signal.aborted || document.hidden) return;
      try {
        if (reset.current) {
          const p = await json('console/preferences', 'GET', null, signal);
          if (signal.aborted) return;
          if (!p.enabled || p.kind !== 'bible') {
            publish({ disabled: true });
            return;
          }
        } else if (disabled.current) return;
        let delay = Date.parse(last.current?.until) - Date.now();
        if (!(delay > 0)) {
          const data = await json('console/next', 'POST', null, signal);
          if (signal.aborted) return;
          publish(data);
          if (data.disabled) return;
          delay = Date.parse(data.until) - Date.now();
        }
        timer = setTimeout(tick, Math.max(1000, delay || 60000));
      } catch {
        if (!signal.aborted) timer = setTimeout(tick, 60000);
      }
    }
    function lead() {
      if (signal.aborted) return;
      leader = true;
      timer = setTimeout(tick, 30);
      return new Promise((resolve) =>
        signal.addEventListener('abort', () => resolve(), { once: true }),
      );
    }
    if (channel && navigator.locks) {
      channel.postMessage('request');
      navigator.locks.request('deskhub:console:' + userId, { signal }, lead).catch(() => {
        if (!signal.aborted) lead();
      });
    } else lead();
    return () => {
      clearTimeout(timer);
      controller.abort();
      channel?.close();
    };
  }, [userId, revision, hidden, blocked, paused]);

  useEffect(() => {
    if (blocked || hidden || !entry?.verse || !entry.token || confirmed.current === entry.token)
      return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      if (!document.hidden)
        json('console/shown', 'POST', { token: entry.token }, controller.signal)
          .then(() => {
            if (!controller.signal.aborted) {
              confirmed.current = entry.token;
              window.dispatchEvent(new Event('deskhub:shown'));
            }
          })
          .catch(() => {});
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [entry, blocked, hidden]);
  return entry;
}

function Verse({ entry, pause }) {
  const { verse: v, abbreviated } = entry;
  const [hover, setHover] = useState(false),
    [focused, focus] = useState(false);
  const active = hover || focused;
  useEffect(() => {
    pause(active);
    return () => pause(false);
  }, [active, pause]);
  const reference = v.bookName + ' ' + v.chapter + ':' + v.verse;
  const short = v.bookName.replace(/([\p{L}]{3})[\p{L}]+/gu, '$1');
  return (
    <span
      tabIndex={0}
      className="console-verse"
      aria-describedby={active ? 'verse-credit' : undefined}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => focus(true)}
      onBlur={() => focus(false)}
      onKeyDown={(e) => {
        if (e.key === 'Escape') e.currentTarget.blur();
      }}
    >
      <BookOpen size={14} className="shrink-0" />
      <span className="truncate">{v.text}</span>
      <span className="console-ref">
        - {abbreviated ? short + ' ' + v.chapter + ':' + v.verse : reference} ·{' '}
        {v.translationId.toUpperCase()}
      </span>
      {active && (
        <span className="console-credit" id="verse-credit" role="tooltip">
          <strong>
            {reference} · {v.translation.edition}
          </strong>
          <span>{v.text}</span>
          <small>
            {v.translation.attribution} · {v.translation.license}
          </small>
        </span>
      )}
    </span>
  );
}
export default function ConsoleContent({ userId, blocked, children }) {
  const [paused, pause] = useState(false);
  const entry = useRotation(userId, blocked, paused);
  if (blocked || !entry?.verse) return children;
  return <Verse entry={entry} pause={pause} key={entry.verse.id} />;
}
