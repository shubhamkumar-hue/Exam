// One world per exam category: its colours and its scene (see ui/scenes.jsx).
export const themes = {
  banking:   { name: 'Banking', short: 'SBI and IBPS', line: 'Speed wins bank exams. Train against the section clock until it feels slow.', bg: '#0c5a47', fg: '#ffffff', accent: '#ffcf56', onAccent: '#17332a', soft: '#e4f1ec', deep: '#0c5a47' },
  ssc:       { name: 'SSC', short: 'CGL, CHSL and GD', line: 'Four subjects, one clock. Learn which questions to take and which to leave.', bg: '#a8371f', fg: '#ffffff', accent: '#ffd7a3', onAccent: '#4a170c', soft: '#fbebe4', deep: '#a8371f' },
  defence:   { name: 'Army and Navy', short: 'Agniveer GD and SSR', line: 'The written paper comes before the uniform. Get it out of your way first time.', bg: '#dbe3c2', fg: '#263018', accent: '#d9481c', onAccent: '#ffffff', soft: '#eef2e0', deep: '#46562a' },
  'state-psc': { name: 'State PSC', short: 'BPSC, JPSC, UPPSC and WBCS', line: 'Your state, its history, its land and its people. Read widely, then test it.', bg: '#f3a81f', fg: '#3b1a12', accent: '#8c1c2b', onAccent: '#ffffff', soft: '#fdf1d8', deep: '#8c1c2b' },
  law:       { name: 'CLAT and law', short: 'CLAT UG', line: 'Long passages, short time. Read once, reason cleanly, move on.', bg: '#5b1228', fg: '#ffffff', accent: '#f0b9a0', onAccent: '#3a0a18', soft: '#f8e9e9', deep: '#5b1228' },
  mba:       { name: 'MBA', short: 'CAT', line: 'Percentiles come from choosing well. Practise the choosing, not just the solving.', bg: '#1b3fd1', fg: '#ffffff', accent: '#ff8d6b', onAccent: '#2b0f06', soft: '#e8edff', deep: '#1b3fd1' },
  railway:   { name: 'Railways', short: 'NTPC and Group D', line: 'Crores apply. The ones who practised the clock get the seat.', bg: '#c4e3ec', fg: '#10303b', accent: '#c4152f', onAccent: '#ffffff', soft: '#e6f4f8', deep: '#1a5a6e' },
  teaching:  { name: 'Teaching', short: 'Teacher eligibility tests', line: 'You will stand in front of a class. First, clear the paper.', bg: '#33404b', fg: '#ffffff', accent: '#ffb3c1', onAccent: '#3a1620', soft: '#eaeef1', deep: '#33404b' },
  other:     { name: 'More exams', short: 'Other national exams', line: 'More papers with the same timing, marking and explanations.', bg: '#0f4c5c', fg: '#ffffff', accent: '#ffb48a', onAccent: '#3a1a0a', soft: '#e3f0f2', deep: '#0f4c5c' },
};
const alias = { clat: 'law', army: 'defence', navy: 'defence', statepsc: 'state-psc', psc: 'state-psc', railways: 'railway', tet: 'teaching' };
export const themeKey = (category) => (themes[category] ? category : alias[category] || 'other');
export const themeOf = (category) => themes[themeKey(category)];
export const order = ['banking', 'ssc', 'railway', 'defence', 'state-psc', 'mba', 'law', 'teaching', 'other'];
export const themeStyle = (category) => {
  const t = themeOf(category);
  return { '--bg': t.bg, '--fg': t.fg, '--accent': t.accent, '--on-accent': t.onAccent, '--soft': t.soft, '--deep': t.deep };
};
