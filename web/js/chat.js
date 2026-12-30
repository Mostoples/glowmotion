// "Chat with Glimo": a small rule-based assistant. Runs locally, stores nothing, sends nothing.
const HELP = 'I’m really glad you told me. This is a moment for a person, not for me.\n\nIn Indonesia, call <a href="tel:119">119, extension 8</a> now. Anywhere else, call your local emergency number.\n\nIf you can, contact your clinician too, and ask someone you trust to stay with you. If you are in immediate danger, call emergency services first.';
const norm = s => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’`']/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
const CRISIS = [
  /\bsuicid/, /\bsucid/, /\bself ?harm/, /\bself ?injur/, /\bkms\b/, /\bkill(ing)? (my|him|her|them|your)?\s?self/, /\bkill (someone|somebody|him|her|them|people|everyone|me)\b/, /\b(hurt|hurting|harm|harming|cut|cutting|burn|burning) (my ?self|me|someone|somebody|him|her|them|people)\b/,
  /\b(want|wanna|going|ready|wish|better|rather|like|plan|planning|thinking|think|thought|thoughts|feel)\b.{0,24}\b(die|dying|dead|death)\b/, /\bend (it all|my life|it now|things|everything)\b/, /\bending (it all|my life)\b/, /\btake my (own )?life\b/, /\b(dont|do not|no longer|not) (want|wanna)( to)? (live|be alive|be here|exist|wake up|go on)\b/, /\bno (reason|point) (to|in) (live|living|go on|going on)\b/, /\bcant (go on|do this anymore|take it anymore|keep going)\b/, /\bbetter off without me\b/, /\bnot worth living\b/, /\boverdos/, /\bjump(ing)? (off|from)\b/, /\bhang(ing)? my ?self\b/, /\bgoodbye forever\b/, /\b(not|dont feel|do not feel|never feel) safe\b/, /\bunsafe\b/, /\bin danger\b/, /\bemergency\b/, /\bcrisis\b/, /\bvoices?\b.{0,30}\b(tell|telling|told|say|saying|command|order|want|make|making)/, /\b(hearing|hear) voices\b/, /\bgoing to (kill|hurt|stab|shoot)\b/, /\bhopeless\b/, /\b(took|taken|swallowed)\b.{0,16}\b(too many|all my|whole bottle|lots of)\b/,
  /\bbunuh diri\b/, /\bbundir\b/, /\bingin mati\b/, /\b(mau|pengen|pingin|pgn) mati\b/, /\bmengakhiri hidup/, /\bakhiri hidup/, /\bmelukai diri/, /\bmenyakiti diri/, /\btidak ingin hidup/, /\b(gak|ga|nggak|tidak|tak) (mau|ingin|kuat) hidup\b/, /\bcapek hidup\b/, /\bsilet\b/,
];
const MED = /\b(med|meds|medicine|medicines|medication|medications|dose|doses|dosage|pill|pills|tablet|tablets|drug|drugs|obat|dosis|injection|side effects?|antipsychotics?|antidepressants?|clozapine|olanzapine|risperidone|quetiapine|aripiprazole|haloperidol|paliperidone|lithium|sertraline|mg)\b/;
const RULES = [
  [/\b(chest pain|cant breathe|can not breathe|faint|fainted|dizzy|palpitations?|short of breath)\b/, 'Please stop moving and sit down. If you have chest pain, trouble breathing or you feel faint, call your local emergency number now (Indonesia: 119). Tell someone near you.'],
  [/\b(diagnos|do i have|am i (sick|ill|schizo|psychotic|bipolar)|symptoms?|relaps)/, 'I can’t diagnose or predict what will happen. I can only notice when signals drift from your own usual. If something feels different, that is a good reason to call your clinician, even when it seems small.'],
  [/\b(score|early warning|ews|band|baseline)\b/, 'The Early-Warning Score shows how different this week is from your own usual, from 0 to 100, across five signals: sleep, resting heart, activity, rhythm timing and your check-in.\n\nIt starts a conversation. It does not predict relapse. Steady, Watch and Reach out only suggest a different next step, and Reach out does not mean more danger than Watch. On this page it is a simulation, not medical advice.'],
  [/\b(privacy|data|store|stored|private|share|record)\b/, 'Nothing you write here is stored or sent. This chat is a set of rules inside your browser. In the full design, summaries are shared only with your consent.'],
  [/\b(are you (an? )?(ai|real|human|robot|bot|person)|who are you|what are you|chatgpt)\b/, 'I’m Glimo, a firefly guide. In this demo I’m a set of simple rules, not a person and not a large AI model. I can do a check-in, help you warm up, or explain GlowMotion.'],
  [/\b(play|game|start playing)\b/, 'You can play in the browser: <a href="./play/">open the game</a>. Notes arrive in four lanes, and you swing left, up, right or down on the beat. There is a Calm mode too.'],
  [/\b(coach|warm ?up|exercise|session|workout|train|practice|swing|tempo|move)\b/, 'Let’s warm up. Stand with space around you, soft knees.\n\n1. Roll your shoulders slowly, eight times.\n2. Swing left and right at an easy pace for one minute.\n3. Add up and down for one minute.\n\nYou should still be able to talk. Slow down or stop whenever you want. If you have a heart condition or an injury, ask your clinician first.'],
  [/\b(heart|hrmax|zone|bpm|pulse)\b/, 'Sessions aim for a moderate effort, 64 to 76% of estimated maximum heart rate. Above 76% the tempo eases. Above 85% the game pauses for a cool-down. Some heart medicines, such as beta blockers, lower heart rate, so the usual formula can push too hard. If you take one, ask your clinician to set your limit.'],
  [/\b(sleep|slept|tired|insomnia|awake|exhausted)\b/, 'Sleep carries a lot. Tonight, try dimming screens an hour earlier and keeping your usual bedtime. If you have slept much less than usual for a few nights, please tell your clinician or someone you trust.'],
  [/\b(watch|smartwatch|hrv|biomarkers?|spo2)\b/, 'The watch reads digital biomarkers: heart rate, heart rate variability, sleep and activity. SpO2 and skin temperature are optional, where the watch supports them.'],
  [/\b(controller|stick|glowstick|battery|imu|dock)\b/, 'The GlowStick Controller is a 310 mm light stick. It follows each swing, glows with the music and gives a soft tap on the beat. You hold one in each hand. This is a design concept. It has not been built and tested yet.'],
  [/\b(evidence|proof|study|studies|trial|work|works|effective)\b/, 'Exercise has shown small to medium effects on symptoms in published reviews, with low to moderate certainty. Direct evidence that it prevents relapse is limited, and GlowMotion itself has not been tested with patients. The references are at the end of this page.'],
  [/\b(caregiver|family|mother|father|friend|brother|sister|partner)\b/, 'Support from people close to you matters. In the design, you choose who hears from me and what they see. For caregivers: a calm “I noticed you slept less, how are you?” is often a good start.'],
  [/\b(sad|lonely|alone|anxious|worried|scared|afraid|stress|stressed|bad|awful|angry|empty|low|down)\b/, 'Thank you for telling me. That sounds heavy. Would you like to breathe with the light for a moment: in for four, out for six, three times? And is there one person you could message today? If it gets stronger or you feel unsafe, call your clinician, or 119 ext 8 in Indonesia.'],
  [/\b(good|great|fine|happy|okay|ok|better|calm)\b/, 'I’m glad to hear that. Would you like a short warm-up, or to play a session?'],
  [/\b(hi|hello|hey|halo|hai|good (morning|evening|afternoon))\b/, 'Hello. It’s good to see your light. Would you like a one-minute check-in, or some help warming up?'],
  [/\b(thanks|thank you|terima kasih|makasih)\b/, 'You’re welcome. I’m here whenever you want to keep time together.'],
];
const ASK = ['How did you sleep, compared with your usual? Better, the same or worse?', 'How is your mood right now, from 1 (hard) to 5 (good)?', 'Did today’s treatment go as planned with your care team? Yes, no or not sure.'];
export function createBrain() {
  let st = -1, ans = [];
  return function reply(raw) {
    const t = norm(raw); if (CRISIS.some(r => r.test(t))) { st = -1; return { help: true, html: HELP }; }
    if (/\b(check ?in|checkin)\b/.test(t)) { st = 0; ans = []; return { html: 'Let’s do it. Three short questions, and nothing is saved.\n\n' + ASK[0] }; }
    if (st >= 0) {
      if (/\b(stop|cancel|quit|skip)\b/.test(t)) { st = -1; return { html: 'Of course. We can check in another time.' }; }
      let v = null; if (st === 0) v = /worse|bad|less|little|poor|not|didnt|awful|terribl/.test(t) ? 1 : /better|same|good|fine|ok|well|usual|great/.test(t) ? 0 : null;
      if (st === 1) { const m = t.match(/\b([1-5])\b/); v = m ? (+m[1] <= 2 ? 1 : 0) : /bad|low|sad|hard|awful/.test(t) ? 1 : /good|fine|ok|great/.test(t) ? 0 : null; }
      if (st === 2) v = /\b(no|not|missed|forgot|skipped|unsure)\b/.test(t) ? 1 : /\b(yes|yeah|yep|ya)\b/.test(t) ? 0 : null;
      if (v === null) { if (MED.test(t)) { st = -1; return med(); } return { html: 'I didn’t quite catch that. ' + ASK[st] }; }
      ans.push(v); st++; if (st < 3) return { html: 'Thank you. ' + ASK[st] };
      st = -1; const n = ans.reduce((a, b) => a + b, 0);
      return { html: (n === 0 ? 'Thank you for checking in. Today sounds close to your usual. A session could be a nice next step.' : n === 1 ? 'Thank you for being honest. One thing is a little off today. Keep the day light, and check in again tomorrow.' : 'Thank you for telling me. A few things are harder than usual. Please contact your clinician or someone you trust today. You don’t have to explain everything, just say it has been a hard few days.') + (ans[2] ? '\n\nAbout treatment: please talk to your clinician or pharmacist about what happened. Don’t change anything on your own.' : '') };
    }
    if (MED.test(t)) return med();
    for (const [r, h] of RULES) if (r.test(t)) return { html: h };
    return { html: 'I’m a simple demo, so I may miss things. I can do a check-in, coach a warm-up, or explain the score, the watch, the controller and privacy. For anything about your health, your clinician is the right person.' };
  };
  function med() { return { html: 'I can’t give advice about medication. Please don’t stop, skip or change it on your own. Your clinician or pharmacist can help, and it’s fine to call them with a small question. If you feel very unwell, call 119 in Indonesia or your local emergency number.' }; }
}
const QUICK = ['Check in', 'Coach a warm-up', 'What is the score?', 'I need help now'];
// messages that call for calm: no sound, sparks or shake around them
export const urgent = s => { const t = norm(s); return CRISIS.some(r => r.test(t)) || RULES[0][0].test(t) || /\bhelp now\b/.test(t); };
export function mount({ panel, log, quick, form, input, btn, close }) {
  const reply = createBrain(); let opened = false, wait = 0;
  const say = (cls, txt, html) => { if (cls === 'h') { panel.dataset.calm = '1'; clearTimeout(wait); } const p = document.createElement('p'); p.className = cls; if (html) p.innerHTML = html; else p.textContent = txt; log.append(p); log.scrollTop = cls === 'u' ? log.scrollHeight : Math.min(log.scrollHeight, p.offsetTop - log.offsetTop - 14); };
  const send = v => { v = v.trim(); if (!v) return; say('u', v); if (urgent(v)) panel.dataset.calm = '1'; if (v === 'I need help now') return say('h', '', HELP); const r = reply(v); if (r.help) say('h', '', r.html); else { clearTimeout(wait); wait = setTimeout(() => say('g', '', r.html), 280); }; };
  QUICK.forEach(q => { const b = document.createElement('button'); b.type = 'button'; b.textContent = q; if (urgent(q)) b.dataset.fx = 'none'; b.onclick = () => send(q); quick.append(b); });
  form.addEventListener('submit', e => { e.preventDefault(); send(input.value); input.value = ''; delete go.dataset.fx; });
  const go = form.querySelector('button'); input.addEventListener('input', () => { if (urgent(input.value)) go.dataset.fx = 'none'; else delete go.dataset.fx; });
  const set = o => { panel.hidden = !o; if (!o) delete panel.dataset.calm; btn.setAttribute('aria-expanded', o); if (o) { if (!opened) { opened = true; say('g', '', 'Hello, I’m Glimo. How is your light today?'); } input.focus({ preventScroll: true }); } else btn.focus({ preventScroll: true }); };
  btn.onclick = () => set(panel.hidden); close.onclick = () => set(false); panel.addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
}
