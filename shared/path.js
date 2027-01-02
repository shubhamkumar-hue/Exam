// The road from the first mock to the day of joining. General steps only: dates, posts and documents come from the official notice.
const S = {
  prepare: { name: 'Prepare', go: 'I am preparing', do: ['Take the Day 1 test and see your gap to the cutoff.', 'Win back your mistakes every day.', 'Sit one full mock a week at the real exam\'s hour.'], keep: ['Application form printed or saved', 'Name and date of birth match my Class 10 certificate', 'Category or EWS certificate is in the format and date the notice asks for'] },
  exam: { name: 'Exam day', go: 'My exam is close', do: ['Download the admit card from the official site and read its rules.', 'Visit or map the exam centre the day before.', 'Stop new topics two days before. Revise mistakes and sleep.'], keep: ['Admit card printed', 'Original photo ID', 'Photos like the one in my form', 'Travel and a place to stay are fixed'] },
  key: { name: 'Answer key', go: 'I have given the exam', do: ['Work out your likely marks below.', 'Raise an objection on the official site before the last date if a key looks wrong.', 'Near or above past cutoffs? Start the next stage today. Do not wait for the result.'], keep: ['Question paper or response sheet saved', 'My answers noted', 'Objection dates checked'] },
};
const stage = (id, name, go, steps, keep = []) => ({ id, name, go, do: steps, keep });
const mains = stage('mains', 'Mains', 'I am in the mains', ['Write full answers by hand against the clock.', 'Collect past mains papers from the official site.', 'Have someone you trust mark your answers.'], ['Mains form filled', 'Optional or language choices checked', 'Certificates uploaded as the notice asks']);
const talk = stage('interview', 'Interview', 'I have an interview', ['Know every line of your own form: subjects, hobbies, home district.', 'Practise speaking on ten current issues.', 'Do at least three mock interviews with a teacher or senior.'], ['Interview letter printed', 'Original certificates and copies in order', 'Clean formal clothes ready']);
const tier2 = (name, text) => stage('mains', name, `I am in ${name}`, [text, 'Practise the sections that count most for the final merit.', 'Practise typing every day if your post needs it.'], ['Post or zone preference thought through', 'Admit card for this stage']);
const lang = stage('language', 'Language test', 'I have the language test', ['Read and write the local language you chose every day.', 'Check in the notice who is exempt.'], ['Class 10 or 12 mark sheet that shows the language, if I have it']);
const body = (name) => stage('physical', name, `I have the ${name.toLowerCase()}`, ['Train on the exact distance and time in the notice.', 'Build up slowly. Rest one day a week to avoid injury.', 'Check height, chest and eyesight rules now.'], ['Running shoes used before', 'Admit card for this stage', 'Height or chest relaxation certificate, if it applies']);
const papers = stage('papers', 'Documents and medical', 'I am in document check', ['Make a file in the order of the official list.', 'Fix any spelling difference in your names early. It takes time.', 'Read the medical standards for your post.'], ['Class 10 and 12 certificates', 'Degree and mark sheets', 'Category, EWS or disability certificate', 'Domicile certificate, if asked', 'No-objection certificate, if I already have a job', 'Photos and copies, signed by myself']);
const result = stage('final', 'Final result', 'I am waiting for the final list', ['Check only the official site for the list.', 'Keep one other exam going until the letter is in your hand.', 'Nobody can sell you a selection. Report anyone who asks for money.'], ['Roll number saved', 'Email and phone in my form still work']);
const joined = (name) => stage('joined', name, `I have ${name === 'Joining' ? 'joined' : 'my seat'}`, ['Read the letter twice: date, place, documents, bond.', 'Thank the people who stood with you.', 'Help one person who is still at the start of this road.'], ['Letter saved in two places', 'Medical and character papers as the letter asks', 'Bank account, PAN and Aadhaar details ready']);
const first = (exam) => [stage('prepare', S.prepare.name, S.prepare.go, S.prepare.do, S.prepare.keep), stage('exam', exam, S.exam.go, S.exam.do, S.exam.keep), stage('key', S.key.name, S.key.go, S.key.do, S.key.keep)];
const job = (exam, ...mid) => [...first(exam), ...mid, papers, result, joined('Joining')];
const seat = (...mid) => [...first('Exam day'), ...mid, joined('Joining the college')];
const roads = {
  'bpsc-pre': job('Prelims', mains, talk), 'uppsc-pre-gs1': job('Prelims', mains, talk), 'jpsc-pre-gs1': job('Prelims', mains, talk), 'wbcs-pre': job('Prelims', mains, talk),
  'sbi-po-pre': job('Prelims', mains, talk), 'ibps-po-pre': job('Prelims', mains, talk), 'sbi-clerk-pre': job('Prelims', mains, lang), 'ibps-clerk-pre': job('Prelims', mains, lang),
  'ssc-cgl-t1': job('Tier 1', tier2('Tier 2', 'Tier 2 decides the merit, so move to its syllabus now.')), 'ssc-chsl-t1': job('Tier 1', tier2('Tier 2', 'Tier 2 decides the merit, so move to its syllabus now.')),
  'ssc-gd': job('Exam day', body('Physical test')), 'rrb-group-d': job('Exam day', body('Physical test')), 'rrb-ntpc-cbt1': job('CBT 1', tier2('CBT 2', 'CBT 2 is the same subjects at a higher level, for the merit.')),
  'army-agniveer-gd': job('Exam day', body('Physical test')), 'navy-agniveer-ssr': job('Exam day', body('Physical test')),
  'clat-ug': seat(stage('counsel', 'Counselling', 'I am in counselling', ['List colleges by what you want, not by rumour.', 'Keep the fee ready before each round.'], ['Class 10 and 12 mark sheets', 'Category or domicile certificate, if it applies'])),
  cat: seat(stage('counsel', 'Calls and interviews', 'I am in the interview round', ['Apply to colleges that take your score before their last date.', 'Write one page on why an MBA and why now.', 'Practise group discussion and interviews.'], ['Score card', 'Mark sheets', 'Work experience letter, if I have one'])),
};
export const roadOf = (examId) => roads[examId] || job('Exam day');

/** Likely marks from the number of right and wrong answers, by the exam's own marking. */
export function marksFrom(exam, right, wrong, blank = 0) {
  const all = exam.sections.reduce((a, s) => a + s.questions, 0), avg = (k) => exam.sections.reduce((a, s) => a + s[k] * s.questions, 0) / all;
  return Math.round((right * avg('marks_per_q') - wrong * avg('negative') - blank * (exam.skip_option?.blank_negative || 0)) * 100) / 100;
}

const subjects = [['maths', /arithmetic|percent|ratio|profit|interest|work|speed|mensuration|geometry|trigon|algebra|number system|simplif|approxim|quadratic|data interp|maths|quant|numerical|num/i], ['reasoning', /reason|coding|analogy|series|syllog|blood|classif|operation|seating|puzzle|inequal|direction|verbal \(|mental|logic|dice|miscellaneous|sets of|intelligence/i], ['english', /english|reading|error|cloze|filler|para|phrase|spelling|idiom|synonym|voice|sentence|word|swap/i],
  ['current affairs', /current/i], ['science', /science|environment|physics|biology|chemistry/i], ['history', /history|movement/i], ['geography', /geograph/i], ['polity and economy', /polity|economy|governance/i], ['general knowledge', /general (awareness|knowledge|studies)|static|gk|overview/i]];
const subjectOf = (text) => subjects.find(([, re]) => re.test(text))?.[0] || null;
/** How an exam's questions are spread over subjects, as shares that add up to 1. */
export function shareOf(exam) {
  const out = {}, all = exam.sections.reduce((a, s) => a + s.questions, 0);
  for (const s of exam.sections) {
    const list = (exam.weightage || []).filter((w) => w.section === s.id), sum = list.reduce((a, w) => a + w.min + w.max, 0), part = s.questions / all;
    if (sum) for (const w of list) { const k = subjectOf(w.topic) || subjectOf(s.name) || s.name; out[k] = (out[k] || 0) + (part * (w.min + w.max)) / sum; }
    else { const k = subjectOf(s.name) || s.name; out[k] = (out[k] || 0) + part; }
  }
  return out;
}
const GENERAL = ['current affairs', 'science', 'history', 'geography', 'polity and economy', 'general knowledge'];
/** Other exams where the same preparation counts, most overlap first. Shared subjects only: eligibility is for the student to check. */
export function otherDoors(exam, exams) {
  const mine = shareOf(exam), general = (x) => GENERAL.reduce((a, k) => a + (x[k] || 0), 0);
  return exams.filter((e) => e.id !== exam.id).map((e) => {
    const its = shareOf(e), same = Object.keys(its).filter((k) => mine[k] && !GENERAL.includes(k)), plain = same.reduce((a, k) => a + Math.min(mine[k], its[k]), 0), gk = Math.min(general(mine), general(its));
    return { id: e.id, name: e.name, share: Math.round((plain + gk) * 100), subjects: [...(gk > 0.1 ? ['general studies'] : []), ...same.sort((a, b) => its[b] - its[a])].slice(0, 3) };
  }).filter((x) => x.share >= 50).sort((a, b) => b.share - a.share).slice(0, 4);
}
