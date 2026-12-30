// Glimo's replies are fixed rules, matched on this device. No model, no network. Safety rules are always checked first.
const norm = (s) => s.toLowerCase().replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim();
const CRISIS = [
  /\b(suicid\w*|kill(ing)? (my ?self|me)|end(ing)? (my life|it all|everything)|take my (own )?life|want(ed)? to die|wanna die|better off dead|(don'?t|do not|no longer) want to (live|be alive|be here|wake up)|no reason to live|self[- ]?harm\w*|(hurt|harm|cut|cutting)(ing)? my ?self|overdos\w*|kms)\b/,
  /\b(hurt|kill|attack|stab|harm) (someone|somebody|people|him|her|them|my \w+|others)\b/,
  /\b(voices?|they|it)\b.{0,30}\b(tell|telling|told|say|saying|want|command\w*)\b.{0,24}\b(hurt|kill|harm|die|jump)\b/,
  /\b(bunuh diri|mau mati|ingin mati|pengen mati|pingin mati|mengakhiri hidup|akhiri hidup|menyakiti diri|melukai diri|lukai diri|bunuh (dia|orang))\b/,
  /\b(emergency|can'?t (stay|keep my ?self) safe|not safe|in danger|darurat)\b/,
];
const MEDS = /\b(meds?|medicines?|medications?|pills?|tablets?|dos(e|es|age)|antipsychotics?|olanzapine|risperidone|clozapine|aripiprazole|quetiapine|haloperidol|beta[- ]?blockers?|propranolol|bisoprolol|atenolol|metoprolol|injection|side effects?|obat)\b/;
const DX = /\b(diagnos\w*|relaps\w*|do i have|am i (ill|sick|psychotic|getting worse|schizophrenic)|is it schizophrenia|psychosis|kambuh)\b/;
const EXPER = /\b(voices?|hearing things|seeing things|watched|watching me|follow(ing|ed) me|paranoi\w*|hallucinat\w*|not real|unreal)\b/;

export function reply(text, ctx) {
  const t = norm(text), has = (r) => r.test(t);
  if (CRISIS.some(has)) return { kind: 'crisis' };
  if (has(MEDS)) return { text: 'I can’t give advice about medication, including doses, timing or side effects. Your prescriber or pharmacist can. Please don’t change or stop it on your own. If a side effect feels severe, get medical help today.', act: ['reach'] };
  if (has(EXPER)) return { text: 'Thank you for telling me. That can be tiring to carry alone. I can’t tell you what it means, but your clinician would want to hear about it, today if you can. Is there someone who can be with you now?', act: ['reach', 'help'] };
  if (has(DX)) return { text: `I can’t diagnose, and the score can’t tell you either. It only shows how different this week is from your own usual: ${ctx.total} of 100, ${ctx.band}. It is a way to start a conversation. If something feels different to you, that matters more than the number. Please talk with your clinician.`, act: ['why', 'reach'] };
  if (has(/\b(score|why|signals?|early[- ]warning|steady|number)\b/)) return { kind: 'score' };
  if (has(/\b(sleep|slept|tired|insomnia|awake|night|tidur)\b/)) return { text: `In this demo you slept ${ctx.sleep} h a night on average this week. Your usual is about 7.1 h. Short nights happen to everyone. A calm evening and the same bedtime tonight may help. If it lasts more than a few nights, let your clinician know.`, act: ['sleep'] };
  if (has(/\b(heart|pulse|bpm|hrv)\b/)) return { text: `Your resting heart rate is 71 bpm, inside your usual 66 to 76. ${ctx.pace} If you ever feel chest pain, faint or very short of breath, stop and get medical help.`, act: ['heart', 'tempo'] };
  if (has(/\b(play|session|train|exercise|workout|coach|song|music|move|swing)\b/)) return { text: `You’ve done two of three sessions this week. ${ctx.track} is a good fit: about 12 minutes with a warm-up and a cool-down. ${ctx.pace} You can stop at any time.`, act: ['play', 'tempo'] };
  if (has(/\b(sad|down|low|anxious|anxiety|worried|scared|afraid|stress\w*|lonely|alone|overwhelmed|panic|bad|angry|sedih|cemas|takut)\b/)) return { text: 'I’m sorry it feels like that. Try one small thing: put both feet on the floor and breathe out slowly, five times. Then, if you’d like company, someone in your circle may be glad to hear from you.', act: ['reach', 'help'] };
  if (has(/\b(share|sharing|privacy|private|data|who (can )?see)\b/)) return { text: 'You decide. Nothing is shared unless you switch it on, one signal at a time, for each person. You can pause everything in Circle.', act: ['circle'] };
  if (has(/\b(who are you|what are you|are you (real|an? ai|human)|what can you do|help)\b/)) return { text: 'I’m Glimo, a small assistant that follows fixed rules on this device. I can explain your score, coach a session and help you reach your people. I’m not a clinician.', act: ['why', 'play', 'help'] };
  if (has(/\b(hi|hello|hey|halo|good (morning|evening|afternoon))\b/)) return { text: 'Hello. Good to see you. Would you like to do the 1-minute check-in, or look at your score together?', act: ['checkin', 'why'] };
  if (has(/\b(good|great|fine|okay|ok|better|happy|calm|baik|senang)\b/)) return { text: 'Glad to hear it. Days like this are useful too. They teach the app what your usual looks like.', act: ['checkin'] };
  if (has(/\b(thanks|thank you|terima kasih)\b/)) return { text: 'Any time. Move with the light.' };
  return { text: 'I only know a few topics, so I may have missed your point. I can explain your score, talk about sleep, coach a session, or help you reach someone.', act: ['why', 'play', 'reach'] };
}
export const isCrisis = (t) => CRISIS.some((r) => r.test(norm(t)));
