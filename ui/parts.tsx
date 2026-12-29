import { ICONS, type IconName } from './icons';
import type { Job } from './bridge';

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
