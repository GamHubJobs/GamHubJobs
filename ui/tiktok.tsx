// One TikTok video in TikTok's own player (developers.tiktok.com/doc/embed-player). GamHub Jobs keeps only the link.
// Nothing is requested from TikTok before the person asks for the video; one plays at a time; it is closed when scrolled away.
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from './parts';

export type PlayerState = 'idle' | 'loading' | 'ready' | 'gone' | 'busy';
const ORIGIN = 'https://www.tiktok.com';
let closeOther: (() => void) | null = null;

export function TikTok(p: { id: string; url: string; creator: string; open?: boolean; onState?: (s: PlayerState) => void; onPlay?: () => void; onLeave?: () => void; busyNote?: string; children?: preact.ComponentChildren }) {
  const [state, setState] = useState<PlayerState>(p.open ? 'loading' : 'idle');
  const [slow, setSlow] = useState(false), [shown, setShown] = useState(false), [limit, setLimit] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null), box = useRef<HTMLDivElement>(null), played = useRef(false);
  const on = state === 'loading' || state === 'ready';
  const put = (s: PlayerState) => { setState(s); p.onState?.(s); };

  useEffect(() => {
    if (!on) return;
    const close = () => put('idle');
    if (closeOther && closeOther !== close) closeOther();
    closeOther = close;
    const hear = (e: MessageEvent) => {
      if (e.origin !== ORIGIN || e.source !== frame.current?.contentWindow || typeof e.data !== 'object' || !e.data) return;
      const { type, value } = e.data as { type: string; value: unknown };
      if (type === 'onPlayerReady') put('ready');
      if (type === 'onStateChange' && value === 1 && !played.current) { played.current = true; p.onPlay?.(); }
      // 1001: TikTok has no such video (deleted, private or wrong). 2005: TikTok's limit for this website's address (always reached on localhost, which everybody uses). The other codes pass by themselves.
      if (type === 'onPlayerError') { const code = (value as { errorCode?: number })?.errorCode; if (code !== 3002) { setLimit(code === 2005); put(code === 1001 ? 'gone' : 'busy'); } }
    };
    addEventListener('message', hear);
    // A slow connection can need more than half a minute: say so, but never take the player away while it loads.
    setSlow(false); setShown(false);
    const wait = setTimeout(() => setSlow(true), 8000);
    const seen = new IntersectionObserver(([e]) => { if (!e.isIntersecting && !p.open) close(); });
    if (box.current) seen.observe(box.current);
    return () => { removeEventListener('message', hear); clearTimeout(wait); seen.disconnect(); if (closeOther === close) closeOther = null; };
  }, [on, p.id]);

  const out = <a class="btn btn-ghost btn-sm" href={p.url} target="_blank" rel="noopener noreferrer" onClick={p.onLeave}>Open on TikTok</a>;
  return <div class={`tt tt-${state}`} ref={box}>
    {on ? <>
      <iframe ref={frame} title={`TikTok video by @${p.creator}`} src={`${ORIGIN}/player/v1/${encodeURIComponent(p.id)}?rel=0&description=1&music_info=1${p.open ? '' : '&autoplay=1'}`}
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" allowFullScreen onLoad={() => setShown(true)} />
      {/* The player says it is ready only once the video is played; its picture is there as soon as the frame has loaded. */}
      {state === 'loading' && !shown && <p class="tt-wait" role="status">{slow ? 'Still loading. TikTok is slow on this connection…' : 'Loading from TikTok…'}</p>}
    </> : state === 'idle' ? <button type="button" class="tt-poster" onClick={() => { played.current = false; put('loading'); }}>
      <span class="tt-play"><Icon name="play" /></span><span class="tt-name">Play video by @{p.creator}</span><span class="tt-from">Plays from TikTok</span></button>
      : <div class="tt-off" role="status">
        <p><strong>{state === 'gone' ? 'This video is not available' : 'TikTok is not playing it here right now'}</strong></p>
        <p>{state === 'gone' ? 'TikTok says it was deleted, made private or never existed.' : `${limit ? 'TikTok limits how many videos one website can show. Try again later, or watch it on TikTok.' : 'The video did not load. Try again in a minute, or watch it on TikTok.'}${p.busyNote ? ' ' + p.busyNote : ''}`}</p>
        <div class="disc-row">{state === 'busy' && <button type="button" class="btn btn-ghost btn-sm" onClick={() => put('loading')}>Try again</button>}{state === 'busy' && out}{p.children}</div></div>}
    {on && <div class="tt-bar"><span>Made by @{p.creator} on TikTok</span>{out}</div>}
  </div>;
}
