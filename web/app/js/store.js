// All state lives here. It is written to localStorage on this device and nowhere else.
const KEY = 'glowmotion.app.v1';
export const Q = new URLSearchParams(location.search);
export const isDemo = Q.get('demo') === '1';
export const isPreview = isDemo || Q.get('preview') === '1';   // in-memory only, nothing is saved

export const SIGNALS = [
  ['score', 'Early-Warning Score'], ['sleep', 'Sleep'], ['heart', 'Heart rate and HRV'], ['activity', 'Activity'],
  ['rhythm', 'Rhythm timing'], ['mood', 'Check-in mood'], ['meds', 'Medication answer'],
];
const none = () => Object.fromEntries(SIGNALS.map(([k]) => [k, false]));
const fresh = () => ({
  onboarded: false, useScore: false, checkin: null, track: 'groove', light: 0, hrMed: '', hrLimit: null,
  people: {
    sister: { name: 'My sister', role: 'Family', share: none() },
    clinician: { name: 'My clinician', role: 'Care team', share: none() },
    friend: { name: 'My friend', role: 'Friend', share: none() },
  },
  paused: false,
  settings: { motion: matchMedia('(prefers-reduced-motion: reduce)').matches, solid: matchMedia('(prefers-reduced-transparency: reduce)').matches, text: 0, calm: false },
});
function demoState() {
  const s = fresh(); s.onboarded = true; s.useScore = true; s.hrMed = 'no'; s.settings.motion = false; s.settings.solid = false;
  Object.assign(s.people.sister.share, { score: true, sleep: true, activity: true });
  Object.assign(s.people.clinician.share, { score: true, sleep: true, heart: true, activity: true, rhythm: true, mood: true });
  return s;
}
function load() {
  if (isPreview) return demoState();
  const f = fresh();
  try {
    const s = JSON.parse(localStorage.getItem(KEY)); if (!s || typeof s !== 'object') return f;
    const people = {}; for (const k in f.people) people[k] = { ...f.people[k], share: { ...f.people[k].share, ...s.people?.[k]?.share } };
    return { ...f, ...s, people, settings: { ...f.settings, ...s.settings } };
  } catch { return f; }
}
export const S = load();
export function save() { if (!isPreview) try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* storage blocked: the app still works for this visit */ } }
// Tempo rule. A limit set by a clinician always wins. Without one, only a clear "no" turns adaptive tempo on;
// "yes", "not sure" and no answer all get the gentle fixed tempo, because the age formula can push too hard.
export const LIMIT = [70, 200];
export const pace = () => (S.hrLimit ? 'limit' : S.hrMed === 'no' ? 'adaptive' : 'gentle');
export function wipe() { try { localStorage.removeItem(KEY); } catch {} for (const k in S) delete S[k]; Object.assign(S, fresh()); }
