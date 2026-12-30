import { ICONS, type IconName } from './icons';
import type { Job } from './bridge';
import { Component } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';

/** The shared loading shapes, "try again" panel and turning button of the whole site (motion.js). */
interface Feedback {
  busy(b: Element, on: boolean): void;
  problem(o: { error: unknown; title?: string; retry?: () => void }): HTMLElement;
  skeleton: { cards(kind: string, n?: number): string; list(n?: number): string };
}
export const feedback = () => (window as unknown as { GHJFeedback: Feedback }).GHJFeedback;

export const Loading = ({ rows = 3 }: { rows?: number }) => <div dangerouslySetInnerHTML={{ __html: feedback().skeleton.list(rows) }} />;
export const LoadingCards = ({ kind, n = 6 }: { kind: string; n?: number }) => <div dangerouslySetInnerHTML={{ __html: feedback().skeleton.cards(kind, n) }} />;
/** What could not be loaded, and a way on. */
export function Problem({ error, title, retry }: { error: unknown; title?: string; retry?: () => void }) {
  const box = useRef<HTMLDivElement>(null), latest = useRef(retry);
  latest.current = retry;
  useLayoutEffect(() => { box.current!.replaceChildren(feedback().problem({ error, title, retry: retry && (() => latest.current?.()) })); }, [error, title]);
  return <div ref={box} />;
}
export const noConnection = { code: 'NETWORK', message: 'GamHub Jobs could not be reached. Check your connection and try again.' };
/** A fault while drawing a page shows a message with a way on, not an empty page. */
export class Guard extends Component<{ children: preact.ComponentChildren }, { broken?: boolean }> {
  componentDidCatch(e: unknown) { console.error('[GHJ]', e); this.setState({ broken: true }); }
  render() { return this.state.broken ? <Problem error={null} title="This page could not be shown" retry={() => location.reload()} /> : this.props.children; }
}

export const Icon = ({ name }: { name: IconName }) =>
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[name] }} />;

/** A drawing from the set at the end of index.html. */
export const Art = ({ name, cls = 'art-mid' }: { name: string; cls?: string }) =>
  <img class={'art ' + cls} src={'/assets/mascot/' + name + '.svg'} width={480} height={300} alt="" loading="lazy" decoding="async" />;

export function Due({ job }: { job: Job }) {
  const d = ghjDeadlineInfo(job);
  if (!d) return null;
  return <span class={`due due-${d.tone}`}><span class="due-month">{d.month}</span><span class="due-day">{d.day}</span><span class="due-left">{d.label}</span></span>;
}

/** A real link that opens inside the app on a plain click, and in a new tab when asked. */
export function AppLink(p: { href: string; go: () => void; class?: string; children: preact.ComponentChildren }) {
  return <a href={p.href} class={p.class} onClick={(e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    e.preventDefault(); p.go();
  }}>{p.children}</a>;
}
