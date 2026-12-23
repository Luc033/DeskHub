import { useLayoutEffect } from 'react';
import { useAnimate } from 'motion/react-mini';
import { useReducedMotion } from 'motion/react';
import './motion.css';

const ink = { pathLength: 1, strokeDasharray: '1 2' };
const circle = <circle {...ink} cx="12" cy="12" r="9.5" />;
const shield = 'M12 2 21 6V12Q21 19 12 22Q3 19 3 12V6Z';
const timer = (
  <>
    <circle cx="12" cy="13.5" r="8.5" />
    <path d="M10 2h4M18 7l2-2" />
  </>
);
const check = 'm7.5 12 3 3 6-6';
const point = (
  <circle className="point" cx="12" cy="16" r="1.45" fill="currentColor" stroke="none" />
);
const alertMark = (
  <>
    <path {...ink} className="stem" d="M12 7.5v5" />
    {point}
  </>
);
const slash = 'M5 5l14 14';
const links = (
  <>
    <path className="upper" d="M10 8l3.5-3.5a4.25 4.25 0 0 1 6 6L16 14" />
    <path className="lower" d="M8 10l-3.5 3.5a4.25 4.25 0 0 0 6 6L14 16" />
    <path d="M9 15l6-6" />
  </>
);

// The gap is longer than the path, so its far end never wraps into view.

const glyphs = {
  fill: (
    <>
      <rect x="1.5" y="4.5" width="21" height="15" rx="3" />
      <g fill="currentColor" stroke="none">
        {[8, 12].map((y) =>
          [4.5, 7.5, 10.5, 13.5, 16.5, 19.5].map((x) => (
            <rect
              className="key"
              key={y + '-' + x}
              x={x - 1}
              y={y - 1}
              width="2"
              height="2"
              rx=".6"
            />
          )),
        )}
        <rect className="key" x="3.5" y="15" width="2.5" height="2" rx=".6" />
        <rect className="key" x="7.5" y="15" width="9" height="2" rx="1" />
        <rect className="key" x="18" y="15" width="2.5" height="2" rx=".6" />
      </g>
    </>
  ),
  waiting: (
    <>
      <g className="case">{timer}</g>
      <g className="hand">
        <path d="M12 13.5v-5" />
      </g>
    </>
  ),
  frequency: (
    <>
      {timer}
      <path className="hand" d="M12 13.5v-5" />
    </>
  ),
  confirm: (
    <>
      <path {...ink} d={shield} />
      {alertMark}
    </>
  ),
  pending: (
    <>
      {links}
      <path {...ink} className="break" d={slash} />
    </>
  ),
  linked: <g transform="rotate(45 12 12)">{links}</g>,
  timeout: (
    <>
      <circle {...ink} cx="12" cy="13.5" r="8.5" />
      <path {...ink} d="M10 2h4" />
      <path {...ink} d="M18 7l2-2" />
      <path {...ink} d="M12 10v2" />
      <path {...ink} d="M3 4l17 17" />
    </>
  ),
  failed: (
    <>
      {circle}
      {alertMark}
    </>
  ),
  limit: (
    <>
      <path {...ink} d={shield} />
      <path {...ink} d="M8 12h8" strokeWidth="3" />
    </>
  ),
  blocked: (
    <>
      {circle}
      <path {...ink} d="M9 9v6" />
      <path {...ink} d="M15 9v6" />
    </>
  ),
  cancelled: (
    <>
      {circle}
      <path {...ink} d={slash} />
    </>
  ),
  paused: (
    <>
      <path {...ink} d="M6 5.5a9 9 0 1 0 12 0" />
      <path {...ink} d="M12 2v9" />
    </>
  ),
  contract: (
    <>
      <path {...ink} d="M10.5 3.8Q12 1 13.5 3.8L22 19Q23 21 20 21H4Q1 21 2 19Z" />
      <g className="warning" transform="translate(0 2)">
        {alertMark}
      </g>
    </>
  ),
  duplicate: (
    <>
      <rect className="back" x="3" y="3" width="13" height="13" rx="3" />
      <rect className="front" x="8" y="8" width="13" height="13" rx="3" fill="var(--panel)" />
    </>
  ),
  stale: (
    <>
      <path d={shield} />
      <path className="seal" d={check} />
    </>
  ),
  queued: (
    <>
      {[6, 12, 18].map((y) => (
        <g key={y}>
          <path d={'M4 ' + y + 'h.2'} />
          <path className="row" d={'M10 ' + y + 'h10'} />
        </g>
      ))}
    </>
  ),
};

// [start, finish] in ms, in SVG paint order. The final mark ends at 1.2 s.
const drawing = {
  confirm: [[0], [840, 1080], [1080]],
  timeout: [[0], [320, 575], [590, 770], [770, 960], [840]],
  failed: [[0], [830, 1060], [1060]],
  limit: [[0], [850]],
  blocked: [[0], [790], [875]],
  cancelled: [[0], [840]],
  paused: [[0], [815]],
  contract: [[0], [820, 1070], [1070]],
};
// Each cycle starts and ends at rest. Holds are part of the timeline.
function choreograph(svg, state, animate) {
  const players = [];
  function track(target, frames, duration, times, ease = 'easeInOut') {
    const node = typeof target === 'string' ? svg.querySelector(target) : target;
    players.push(
      animate(node, frames, {
        duration,
        times,
        ease: times.slice(1).map(() => ease),
        repeat: Infinity,
      }),
    );
  }
  const move = (target, transform, duration, times) =>
    track(target, { transform }, duration, times);

  const rotate = (n) => 'rotate(' + n + 'deg)';
  const offset = (n) => 'translate(' + n + 'px,' + -n + 'px)';
  const width = (n) => 'scaleX(' + n + ')';
  // All strokes share a clock, including the hold and the fade before the next pass.
  const sequence = drawing[state];
  if (sequence) {
    const paths = svg.querySelectorAll('path,circle');
    sequence.forEach(([start, end = 1200], i) => {
      const node = paths[i];
      const dot = node.classList.contains('point');
      const times = [0, start, start + 16, end, 3700, 3900].map((t) => t / 3900);
      const frames = dot
        ? { transform: ['scale(0)', 'scale(0)', 'scale(.1)', 'scale(1)', 'scale(1)', 'scale(1)'] }
        : { strokeDashoffset: [1, 1, 1 - 16 / (end - start), 0, 0, 0] };
      track(node, { ...frames, opacity: [0, 0, 1, 1, 1, 0] }, 3.9, times, 'linear');
    });
    return players;
  }
  switch (state) {
    case 'fill': {
      const keys = svg.querySelectorAll('.key');
      const order = [6, 3, 9, 13, 1, 11, 4, 7, 14, 2, 10, 0, 12, 8, 5];
      order.forEach((key, i) => {
        const t = [
          0.01, 0.065, 0.11, 0.19, 0.31, 0.36, 0.425, 0.47, 0.54, 0.63, 0.69, 0.74, 0.825, 0.875,
          0.935,
        ][i];
        const rest = 'translateY(0px) scale(1)';
        track(
          keys[key],
          {
            transform: [rest, rest, 'translateY(1.25px) scale(.78)', rest, rest],
            opacity: [1, 1, 0.36, 1, 1],
          },
          4.8,
          [0, t, t + 0.019, t + 0.052, 1],
        );
      });
      break;
    }
    case 'waiting':
      move('.case', [0, 10, -10, 0].map(rotate), 2.8, [0, 0.25, 0.75, 1]);
      track('.hand', { transform: [0, 360].map(rotate) }, 3.6, [0, 1], 'linear');
      break;
    case 'frequency':
      move(
        '.hand',
        [0, 38, 38, 86, 86, 130, 130, 0, 0].map(rotate),
        3.4,
        [0, 0.055, 0.16, 0.215, 0.31, 0.365, 0.59, 0.78, 1],
      );
      break;
    case 'pending':
    case 'linked':
      if (state === 'pending') {
        // Draw the break as the links settle. Fade before the shared five-second loop restarts.
        track(
          '.break',
          {
            strokeDashoffset: [1, 1, 0.97, 0, 0, 0],
            opacity: [0, 0, 1, 1, 1, 0],
          },
          5,
          [0, 0.09, 0.095, 0.26, 0.96, 1],
          'linear',
        );
      }
      move('.upper', [0, -1, 0.25, 0, 0].map(offset), 5, [0, 0.09, 0.15, 0.21, 1]);
      move('.lower', [0, 1, -0.25, 0, 0].map(offset), 5, [0, 0.09, 0.15, 0.21, 1]);
      break;
    case 'duplicate':
      move(
        '.back',
        [0, 1.8, 0, 0].map((n) => 'translate(' + n + 'px,' + n + 'px)'),
        3.75,
        [0, 0.12, 0.24, 1],
      );
      move(
        '.front',
        [0, 0, -1.6, 0, 0].map((n) => 'translate(' + n + 'px,' + n + 'px)'),
        3.75,
        [0, 0.06, 0.15, 0.29, 1],
      );
      break;
    case 'stale':
      track(
        '.seal',
        { clipPath: [0, 68, 0, 0].map((n) => 'inset(0 ' + n + '% 0 0)') },
        4.8,
        [0, 0.06, 0.19, 1],
      );
      break;
    case 'queued':
      svg.querySelectorAll('.row').forEach((row, i) => {
        const t = 0.02 + i * 0.2;
        move(row, [1, 1, 0.32, 1, 1].map(width), 2.6, [0, t, t + 0.09, t + 0.21, 1]);
      });
      break;
  }
  return players;
}
export default function MotionIcon({ state }) {
  const [scope, animate] = useAnimate();
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    const svg = scope.current;
    const host = svg.closest('.dh-bot, .dh-current');
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    let players = [];
    function sync() {
      for (const player of players) {
        if (host.hasAttribute('data-paused')) player.pause();
        else player.play();
      }
    }
    function clear() {
      for (const player of players) player.cancel();
      players = [];
    }
    function start() {
      clear();
      if (!media.matches) {
        players = choreograph(svg, state, animate);
        sync();
      }
    }
    const observer = new MutationObserver(sync);
    observer.observe(host, { attributeFilter: ['data-paused'] });
    media.addEventListener('change', start);
    if (!reduced) start();
    return () => {
      observer.disconnect();
      media.removeEventListener('change', start);
      clear();
    };
  }, [animate, scope, state, reduced]);
  return (
    <svg
      ref={scope}
      className="dh-motion"
      data-motion={state}
      aria-hidden="true"
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {glyphs[state]}
    </svg>
  );
}
