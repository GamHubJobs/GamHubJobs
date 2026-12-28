// One TikTok video in TikTok's own player (developers.tiktok.com/doc/embed-player). GamHub Jobs keeps only the link.
// The player opens by itself when the card comes near the screen and shows the video's picture; nothing plays, and no
// sound is heard, before the person presses play. One plays at a time; it pauses when it leaves the screen, and the
// player is taken away when it is far from it, so a long list stays light.
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Icon } from './parts';

export type PlayerState = 'idle' | 'loading' | 'ready' | 'gone' | 'busy';
const ORIGIN = 'https://www.tiktok.com', REST = 10 * 60e3;
let pauseOther: (() => void) | null = null;
let restUntil = 0;   // TikTok's limit for this website was reached: do not ask again for every card, only when a person wants it
const saver = () => !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;

/** `open`: a window about this one video. It is loaded at once and stays. */
export function TikTok(p: { id: string; url: string; creator: string; open?: boolean; onState?: (s: PlayerState) => void; onLoaded?: () => void; onPlay?: () => void; onLeave?: () => void; busyNote?: string; children?: preact.ComponentChildren }) {
  const [state, setState] = useState<PlayerState>(p.open ? 'loading' : 'idle');
  const [slow, setSlow] = useState(false), [shown, setShown] = useState(false), [limit, setLimit] = useState(false), [asked] = useState(saver);
  const heard = useRef(false), frame = useRef<HTMLIFrameElement>(null), box = useRef<HTMLDivElement>(null), played = useRef(false), loaded = useRef(false), wanted = useRef(false);
  const on = state === 'loading' || state === 'ready';
  const put = (s: PlayerState) => { setState(s); p.onState?.(s); };

  // Near the screen: open the player. Far away: take it away; the box keeps its size.
  useEffect(() => {
    if (p.open || state === 'gone' || state === 'busy' || (state === 'idle' && asked)) return;
    let wait = 0;
    const seen = new IntersectionObserver(([e]) => {
      clearTimeout(wait);
      if (on) { if (!e.isIntersecting) { wanted.current = false; put('idle'); } }
      // A quarter of a second, so that a fast scroll past many cards opens none of them.
      else if (e.isIntersecting) wait = window.setTimeout(() => { if (Date.now() < restUntil) { setLimit(true); put('busy'); } else put('loading'); }, 250);
    }, { rootMargin: on ? '150% 0px' : '75% 0px' });
    seen.observe(box.current!);
    return () => { clearTimeout(wait); seen.disconnect(); };
  }, [on, state === 'gone' || state === 'busy', p.id]);

  // Before the browser draws, not after: a player that loads at once would otherwise be forgotten, and wait for ever.
  useLayoutEffect(() => {
    if (!on) return;
    const pause = () => frame.current?.contentWindow?.postMessage({ type: 'pause', 'x-tiktok-player': true }, ORIGIN);
    const hear = (e: MessageEvent) => {
      if (e.origin !== ORIGIN || e.source !== frame.current?.contentWindow) return;
      heard.current = true;
      if (typeof e.data !== 'object' || !e.data) return;
      const { type, value } = e.data as { type: string; value: unknown };
      if (type === 'onPlayerReady') put('ready');
      if (type === 'onStateChange' && value === 1) {
        if (pauseOther !== pause) { pauseOther?.(); pauseOther = pause; }
        if (!played.current) { played.current = true; p.onPlay?.(); }
      }
      // 1001: TikTok has no such video (deleted, private or wrong). 2005: TikTok's limit for this website's address (always reached on localhost, which everybody uses). 3002: the browser wants a press first. The other codes pass by themselves.
      if (type === 'onPlayerError') {
        const code = (value as { errorCode?: number })?.errorCode;
        if (code === 2005) restUntil = Date.now() + REST;
        if (code !== 3002) { setLimit(code === 2005); put(code === 1001 ? 'gone' : 'busy'); }
      }
    };
    addEventListener('message', hear);
    // A slow connection can need more than half a minute: say so, but never take the player away while it loads.
    setSlow(false); setShown(false); heard.current = false;
    const wait = setTimeout(() => setSlow(true), 8000);
    // The picture itself, not the line under it: with a sliver left the sound stops.
    const seen = new IntersectionObserver(([e]) => { if (e.intersectionRatio < .15 && pauseOther === pause) pause(); }, { threshold: [0, .15] });
    if (frame.current) seen.observe(frame.current);
    return () => { removeEventListener('message', hear); clearTimeout(wait); seen.disconnect(); if (pauseOther === pause) pauseOther = null; };
  }, [on, p.id]);

  // The frame has loaded, but is TikTok's player in it? The player tells its size whenever its frame changes size. If nothing was
  // heard for a while, change the size by one pixel; still nothing means an empty frame, so say it plainly.
  useEffect(() => {
    if (!on || !shown) return;
    let end = 0;
    const ask = setTimeout(() => {
      const f = frame.current;
      if (heard.current || !f) return;
      f.style.height = 'calc(100% - 1px)';
      end = window.setTimeout(() => { f.style.height = ''; if (!heard.current) put('busy'); }, 5000);
    }, 15000);
    return () => { clearTimeout(ask); clearTimeout(end); };
  }, [on, shown, p.id]);

  const out = <a class="btn btn-ghost btn-sm" href={p.url} target="_blank" rel="noopener noreferrer" onClick={p.onLeave}>Open on TikTok</a>;
  if (state === 'gone' || state === 'busy') return <div class={`tt tt-${state}`} ref={box}><div class="tt-off" role="status">
    <p><strong>{state === 'gone' ? 'This video is not available' : 'TikTok is not playing it here right now'}</strong></p>
    <p>{state === 'gone' ? 'TikTok says it was deleted, made private or never existed.' : `${limit ? 'TikTok limits how many videos one website can show. Try again later, or watch it on TikTok.' : 'The video did not load. Try again in a minute, or watch it on TikTok.'}${p.busyNote ? ' ' + p.busyNote : ''}`}</p>
    <div class="disc-row">{state === 'busy' && <button type="button" class="btn btn-ghost btn-sm" onClick={() => put('loading')}>Try again</button>}{state === 'busy' && out}{p.children}</div></div></div>;
  return <div class={`tt tt-${state}`} ref={box}>
    <div class={`tt-box${p.url.includes('/photo/') ? ' tt-photo' : ''}${p.open && !shown ? ' tt-small' : ''}`}>
      {on && <iframe ref={frame} class={shown ? 'seen' : ''} title={`TikTok video by @${p.creator}`} src={`${ORIGIN}/player/v1/${encodeURIComponent(p.id)}?rel=0&description=1&music_info=1${wanted.current ? '&autoplay=1' : ''}`}
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" allowFullScreen
        onLoad={() => { setShown(true); if (!loaded.current) { loaded.current = true; p.onLoaded?.(); } }} />}
      {/* The player says it is ready only once the video is played; its picture is there as soon as the frame has loaded. */}
      {state === 'idle' && asked ? <button type="button" class="tt-poster" onClick={() => { wanted.current = true; put('loading'); }}>
        <span class="tt-play"><Icon name="play" /></span><span class="tt-name">Play video by @{p.creator}</span><span class="tt-from">Your browser is saving data</span></button>
        : state !== 'ready' && !shown && <p class="tt-wait" role={on ? 'status' : undefined}>{slow ? 'Still loading. TikTok is slow on this connection…' : 'Loading from TikTok…'}</p>}
    </div>
    <div class="tt-bar"><span>Made by @{p.creator} on TikTok</span>{out}</div>
  </div>;
}
