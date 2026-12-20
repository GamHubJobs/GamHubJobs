import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Input, PaperPreview, PdfActions, Rows, Split } from '../editor.jsx';
import { SaveStatus, device, useSaved } from '../saved.jsx';
import { draft } from '../services/documents.service.js';
import { BUILDER_TIPS, FONTS, LANGUAGE_LEVELS, LIMITS, PALETTES, PROFESSIONS, THEMES, cleanCv, cvHasContent, cvHtml, cvProblems, cvStyle, isEmail, loadFont, readPhoto, readable, writeText } from '../site/cv.js';
import { Action, Loading, Page, Problem } from '../ui.jsx';
import { FIELDS } from '../layout.js';

/* Signed-out drafts use the website's own keys, so a draft started there is picked up. */
const KEYS = { data: 'gamhubjobs_cv_data', theme: 'gamhubjobs_cv_theme', wizard: 'gamhubjobs_cv_wizard' };
export const cvStore = {
  read() {
    const data = device.read(KEYS.data);
    if (!data || (!data.design && !cvHasContent(data))) return null;
    const { profession, palette, font } = device.read(KEYS.wizard) ?? {};
    return { ...data, design: data.design ?? { theme: device.read(KEYS.theme), profession, palette, font } };
  },
  write: (data) => device.write(KEYS.data, data) && device.write(KEYS.theme, data.design.theme)
    && device.write(KEYS.wizard, { ...device.read(KEYS.wizard), profession: data.design.profession, palette: data.design.palette, font: data.design.font }),
  remove: () => Object.values(KEYS).forEach(device.remove),
};
export const useCv = () => useSaved({ source: draft('cv'), store: cvStore, clean: cleanCv });

const STEPS = [['personal', 'Personal'], ['skills', 'Skills'], ['experience', 'Experience'], ['education', 'Education'], ['projects', 'Projects'], ['more', 'Languages & references'], ['design', 'Design']];

export function CvBuilder() {
  const doc = useCv();
  const [params, setParams] = useSearchParams();
  const step = Math.max(0, STEPS.findIndex(([k]) => k === params.get('step')));
  const cv = doc.data;
  const html = useMemo(() => cv && cvHtml(cv), [cv]);
  useEffect(() => { if (cv?.design.font) loadFont(cv.design.font); }, [cv?.design.font]);
  const intro = 'Fill in what applies to you. The preview is your finished CV.';
  if (doc.loadError) return <Page title="CV Builder"><Problem error={doc.loadError} retry={doc.reload} /></Page>;
  if (!cv) return <Page title="CV Builder"><Loading /></Page>;

  const go = (i) => { setParams({ step: STEPS[i][0] }, { replace: true, preventScrollReset: true }); };
  const Step = PARTS[STEPS[step][0]];
  const paper = { className: `cv-paper theme-${cv.design.theme}`, style: cvStyle(cv.design) };
  const build = () => {
    const el = Object.assign(document.createElement('div'), { className: paper.className, innerHTML: html });
    for (const [k, v] of Object.entries(paper.style)) k.startsWith('--') ? el.style.setProperty(k, v) : (el.style[k] = v);
    return el;
  };
  const missing = cvProblems(cv);
  return (
    <Page title="CV Builder" intro={intro} actions={<Link className="btn ghost" to="/cover-letter">Write a cover letter</Link>}>
      <SaveStatus doc={doc} what="a CV" />
      <Split
        editor={<>
          <nav className="tabs steps-nav" aria-label="CV sections">{STEPS.map(([k, t], i) => <button key={k} type="button" className={i === step ? 'tab on' : 'tab'} aria-current={i === step ? 'step' : undefined} onClick={() => go(i)}>{t}</button>)}</nav>
          <section className="card stack" aria-label={STEPS[step][1]}><Step cv={cv} set={doc.set} /></section>
          <div className="row between">
            <button type="button" className="btn ghost" disabled={!step} onClick={() => go(step - 1)}>Back</button>
            {step < STEPS.length - 1 && <button type="button" className="btn ghost" onClick={() => go(step + 1)}>Next: {STEPS[step + 1][1]}</button>}
          </div>
        </>}
        preview={<div className="stack">
          <div>
            <PdfActions build={build} name={cv.fullname} kind="cv" title={`${cv.fullname}, CV`} check={() => missing.length && `Please add ${missing.join(', ')} first.`} />
            {missing.length > 0 && cvHasContent(cv) && <p className="muted small">Still needed: {missing.join(', ')}.</p>}
          </div>
          {cvHasContent(cv)
            ? <PaperPreview><div {...paper} dangerouslySetInnerHTML={{ __html: html }} /></PaperPreview>
            : <div className="empty"><h2>Your CV appears here</h2><p className="muted">Start with your name and what you do.</p></div>}
        </div>} />
    </Page>
  );
}

const tip = (cv, part) => BUILDER_TIPS[part][cv.design.profession] ?? BUILDER_TIPS[part].default;
const Tip = ({ children }) => <p className="notice small">{children}</p>;
const NameList = ({ cv, set, k, name }) => (
  <Rows items={cv[k]} set={(v) => set({ [k]: v })} blank={{ name: '' }} name={name} max={60}>
    {(x, change) => <Input label={name} value={x.name} set={(v) => change({ name: v })} maxLength={60} />}
  </Rows>
);

function Personal({ cv, set }) {
  const text = (k, label, rest) => <Input label={label} value={cv[k]} set={(v) => set({ [k]: v })} maxLength={LIMITS[k]} {...rest} />;
  const profession = PROFESSIONS.find((p) => p.id === cv.design.profession);
  return <>
    <h2>About you</h2>
    <Input label="Your profession" value={cv.design.profession} set={(v) => set({ design: { ...cv.design, profession: v } })} options={[['', 'Choose one for tips'], ...PROFESSIONS.map((p) => [p.id, p.label])]} />
    {profession && <Tip>{profession.tips.join('. ')}.</Tip>}
    <Photo cv={cv} set={set} />
    <div className={FIELDS}>
      {text('fullname', 'Full name', { required: true, autoComplete: 'name' })}
      {text('title', 'Professional title', { required: true, placeholder: 'Accounts Assistant' })}
      {text('email', 'Email', { type: 'email', required: true, autoComplete: 'email', 'aria-invalid': !!cv.email && !isEmail(cv.email) })}
      {text('phone', 'Phone', { type: 'tel', autoComplete: 'tel' })}
      {text('location', 'Location', { placeholder: 'Banjul, The Gambia' })}
      {text('linkedin', 'LinkedIn or website', { placeholder: 'linkedin.com/in/you' })}
      {text('summary', 'Professional summary', { rows: 5, hint: `${tip(cv, 'personal')} ${cv.summary.length}/1000` })}
    </div>
    <Helper kind="summary" use={(v) => set({ summary: v.slice(0, 1000) })} has={!!cv.summary} />
  </>;
}
function Photo({ cv, set }) {
  const [error, setError] = useState('');
  const change = async (e) => {
    const input = e.target; const file = input.files[0];
    setError('');
    try { if (file) set({ photo: await readPhoto(file) }); } catch (err) { setError(err.message); }
    input.value = '';
  };
  return (
    <div className="row">
      {cv.photo && <img className="photo" src={cv.photo} alt="Your photo" width="72" height="72" />}
      <div className="field">
        <label htmlFor="cv-photo">Photo (optional)</label>
        <input id="cv-photo" type="file" accept="image/jpeg,image/png" onChange={change} aria-describedby="cv-photo-note" />
        <p id="cv-photo-note" className={error ? 'field-error' : 'hint'} role={error ? 'alert' : undefined}>{error || 'JPG or PNG, up to 2 MB. Many employers prefer a CV without a photo.'}</p>
      </div>
      {cv.photo && <button type="button" className="link" onClick={() => set({ photo: '' })}>Remove photo</button>}
    </div>
  );
}
const Skills = (p) => <>
  <h2>Technical skills</h2><Tip>{tip(p.cv, 'skills')}</Tip><NameList {...p} k="skills" name="Skill" />
  <h2>Core competencies</h2><p className="muted small">Strengths such as teamwork, planning or customer care.</p><NameList {...p} k="competencies" name="Competency" />
</>;
const Experience = ({ cv, set }) => <>
  <h2>Work experience</h2><p className="muted small">Newest first. Internships and volunteering count too.</p>
  <Rows items={cv.experience} set={(v) => set({ experience: v })} blank={{ title: '', org: '', duration: '', desc: '' }} name="Job" max={30}>
    {(x, change) => <>
      <div className={FIELDS}>
        <Input label="Job title" value={x.title} set={(v) => change({ title: v })} maxLength={100} />
        <Input label="Organisation" value={x.org} set={(v) => change({ org: v })} maxLength={100} />
        <Input label="Dates" value={x.duration} set={(v) => change({ duration: v })} maxLength={60} placeholder="Jan 2022 – Present" />
        <Input label="What you did and achieved" value={x.desc} set={(v) => change({ desc: v })} maxLength={1000} rows={5} hint={`One point per line. Add numbers where you can. ${x.desc.length}/1000`} />
      </div>
      <Helper kind="duties" initial={{ 'qa-roletitle': x.title }} use={(v) => change({ desc: v.slice(0, 1000) })} has={!!x.desc} />
    </>}
  </Rows>
</>;
const Education = ({ cv, set }) => <>
  <h2>Education</h2><Tip>{tip(cv, 'edu')}</Tip>
  <Rows items={cv.education} set={(v) => set({ education: v })} blank={{ qualification: '', institution: '', year: '' }} name="Qualification" max={30}>
    {(x, change) => <div className={FIELDS}>
      <Input label="Qualification" value={x.qualification} set={(v) => change({ qualification: v })} maxLength={100} />
      <Input label="School or university" value={x.institution} set={(v) => change({ institution: v })} maxLength={100} />
      <Input label="Year" value={x.year} set={(v) => change({ year: v })} maxLength={20} />
    </div>}
  </Rows>
  <h2>Certifications and training</h2>
  <Rows items={cv.certifications} set={(v) => set({ certifications: v })} blank={{ name: '', org: '', year: '' }} name="Certificate" max={30}>
    {(x, change) => <div className={FIELDS}>
      <Input label="Certificate" value={x.name} set={(v) => change({ name: v })} maxLength={120} />
      <Input label="Awarded by" value={x.org} set={(v) => change({ org: v })} maxLength={100} />
      <Input label="Year" value={x.year} set={(v) => change({ year: v })} maxLength={20} />
    </div>}
  </Rows>
</>;
const Projects = ({ cv, set }) => <>
  <h2>Projects and achievements</h2>
  <Rows items={cv.achievements} set={(v) => set({ achievements: v })} blank={{ title: '', tools: '', desc: '', link: '', link2: '' }} name="Project" max={30}>
    {(x, change) => <>
      <div className={FIELDS}>
        <Input label="Title" value={x.title} set={(v) => change({ title: v })} maxLength={100} />
        <Input label="Tools and methods" value={x.tools} set={(v) => change({ tools: v })} maxLength={200} />
        <Input label="What you did and the result" value={x.desc} set={(v) => change({ desc: v })} maxLength={1000} rows={4} hint={`One point per line. ${x.desc.length}/1000`} />
        <Input label="Link" value={x.link} set={(v) => change({ link: v })} maxLength={500} placeholder="https://" />
        <Input label="Second link" value={x.link2} set={(v) => change({ link2: v })} maxLength={500} placeholder="https://" />
      </div>
      <Helper kind="project" initial={{ 'qa-ach-title': x.title }} use={(v) => change({ desc: v.slice(0, 1000) })} has={!!x.desc} />
    </>}
  </Rows>
</>;
const More = ({ cv, set }) => <>
  <h2>Languages</h2>
  <Rows items={cv.languages} set={(v) => set({ languages: v })} blank={{ lang: '', level: 'Fluent' }} name="Language" max={20}>
    {(x, change) => <div className={FIELDS}>
      <Input label="Language" value={x.lang} set={(v) => change({ lang: v })} maxLength={80} placeholder="Mandinka" />
      <Input label="Level" value={x.level} set={(v) => change({ level: v })} options={['', ...LANGUAGE_LEVELS]} />
    </div>}
  </Rows>
  <h2>References</h2>
  <label className="check"><input type="checkbox" checked={cv.refsOnRequest} onChange={(e) => set({ refsOnRequest: e.target.checked })} /> Write “Available upon request” if I list nobody</label>
  <Rows items={cv.references} set={(v) => set({ references: v })} blank={{ name: '', pos: '', company: '', contact: '' }} name="Reference" max={10}>
    {(x, change) => <div className={FIELDS}>
      <Input label="Name" value={x.name} set={(v) => change({ name: v })} maxLength={100} />
      <Input label="Position" value={x.pos} set={(v) => change({ pos: v })} maxLength={100} />
      <Input label="Organisation" value={x.company} set={(v) => change({ company: v })} maxLength={100} />
      <Input label="Phone or email" value={x.contact} set={(v) => change({ contact: v })} maxLength={100} hint="Ask them before you share their details." />
    </div>}
  </Rows>
</>;
function Design({ cv, set }) {
  const { design } = cv;
  const choose = (k, v) => set({ design: { ...design, [k]: v } });
  return <>
    <h2>Template</h2>
    <Choices name="Template" value={design.theme} set={(v) => choose('theme', v)} options={THEMES} />
    <h2>Colour</h2>
    <Choices name="Colour" value={design.palette} set={(v) => choose('palette', v)} options={[['', 'Template colour'], ...PALETTES.map((p) => [p.id, <><span className="swatch" style={{ background: readable(p.primary) }} />{p.name}</>])]} />
    <h2>Font</h2>
    <p className="muted small">The template font is the safest choice for employers’ software.</p>
    <Choices name="Font" value={design.font} set={(v) => choose('font', v)} options={[['', 'Template font'], ...FONTS.map((f) => [f.id, f.label])]} />
    <hr />
    <Action className="link" confirm="Clear every field in your CV? This cannot be undone." run={async () => set({ ...cleanCv(), design })}>Clear my CV</Action>
  </>;
}
export const Choices = ({ name, value, set, options }) => (
  <div className="choices" role="radiogroup" aria-label={name}>{options.map(([v, text]) => (
    <label key={v} className={value === v ? 'choice on' : 'choice'}><input type="radio" name={name} checked={value === v} onChange={() => set(v)} /> {text}</label>
  ))}</div>
);
const PARTS = { personal: Personal, skills: Skills, experience: Experience, education: Education, projects: Projects, more: More, design: Design };

/* ── Writing help: fills a template with the person's own answers ── */
const ASK = {
  summary: [
    { id: 'qa-title', label: 'Job title', placeholder: 'accountant' }, { id: 'qa-years', label: 'Years of experience', placeholder: '3 years' },
    { id: 'qa-industry', label: 'Field', placeholder: 'banking' }, { id: 'qa-skills-list', label: 'Two main skills, one per line', rows: 2 },
    { id: 'qa-orgs-list', label: 'Where you have worked, one per line', rows: 2 }, { id: 'qa-strength', label: 'What people praise you for', placeholder: 'accuracy' },
    { id: 'qa-tone', label: 'Tone', options: [['confident', 'Confident'], ['warm', 'Warm'], ['precise', 'Precise'], ['dynamic', 'Dynamic'], ['seasoned', 'Experienced']], value: 'confident' },
    { id: 'qa-achieve', label: 'A recent achievement (optional)', placeholder: 'I set up a new payroll system', optional: true },
  ],
  duties: [
    { id: 'qa-roletitle', label: 'Job title' }, { id: 'qa-resp-list', label: 'Your main duties, one per line', rows: 3 },
    { id: 'qa-impact', label: 'One thing you achieved', placeholder: 'cut waiting time by half' },
  ],
  project: [
    { id: 'qa-ach-title', label: 'Project' }, { id: 'qa-ach-goal', label: 'Its goal', placeholder: 'reduce late payments' },
    { id: 'qa-ach-actions-list', label: 'What you did, one per line', rows: 3 }, { id: 'qa-ach-result', label: 'The result', placeholder: 'collect all fees on time' },
    { id: 'qa-ach-proof', label: 'What it shows about you', placeholder: 'ability to plan ahead' },
  ],
};
function Helper({ kind, initial = {}, use, has }) {
  const start = () => Object.fromEntries(ASK[kind].map((f) => [f.id, initial[f.id] || f.value || '']));
  const [open, setOpen] = useState(false);
  const [answers, setAnswers] = useState(start);
  const [text, setText] = useState('');
  const left = ASK[kind].filter((f) => !f.optional && !answers[f.id].trim());
  return (
    <details open={open} onToggle={(e) => { if (e.currentTarget.open && !open) setAnswers((a) => ({ ...a, ...Object.fromEntries(Object.entries(initial).filter(([k]) => !a[k])) })); setOpen(e.currentTarget.open); }}>
      <summary>Help me write this</summary>
      {open && <>
        <p className="muted small">Answer in a few words. We place your answers in a ready-made paragraph, so check that every word is true for you.</p>
        <div className={FIELDS}>{ASK[kind].map(({ id, optional, value, ...f }) => <Input key={id} {...f} value={answers[id]} set={(v) => setAnswers({ ...answers, [id]: v })} maxLength={300} />)}</div>
        <button type="button" className="btn ghost" disabled={left.length > 0} onClick={() => setText(writeText(kind, answers))}>Write it</button>
        {left.length > 0 && <p className="hint">Still needed: {left.map((f) => f.label.split(',')[0].toLowerCase()).join(', ')}.</p>}
        {text && <>
          <Input label="Suggested text" value={text} set={setText} rows={5} />
          <button type="button" className="btn gold" onClick={() => { if (has && !window.confirm('Replace what you already wrote?')) return; use(text); setText(''); setOpen(false); }}>Use this text</button>
        </>}
      </>}
    </details>
  );
}
