// One look for the whole site. Each exam category only adds a small colour tag.
export const themes = {
  banking: { name: 'Banking', short: 'SBI and IBPS clerk PO', tag: '#0c7a5b' },
  ssc: { name: 'SSC', short: 'CGL CHSL GD', tag: '#c2410c' },
  railway: { name: 'Railways', short: 'RRB NTPC Group D', tag: '#1d6fa5' },
  defence: { name: 'Army and Navy', short: 'Agniveer defence', tag: '#5b6b1f' },
  'state-psc': { name: 'State PSC', short: 'BPSC JPSC UPPSC WBCS', tag: '#a16207' },
  mba: { name: 'MBA', short: 'CAT', tag: '#4338ca' },
  law: { name: 'Law', short: 'CLAT', tag: '#9f1239' },
  teaching: { name: 'Teaching', short: 'Teacher eligibility tests', tag: '#475569' },
  other: { name: 'More exams', short: 'Other national exams', tag: '#475569' },
};
const alias = { clat: 'law', army: 'defence', navy: 'defence', statepsc: 'state-psc', psc: 'state-psc', railways: 'railway', tet: 'teaching' };
export const themeKey = (category) => (themes[category] ? category : alias[category] || 'other');
export const themeOf = (category) => themes[themeKey(category)];
export const order = ['banking', 'ssc', 'railway', 'defence', 'state-psc', 'mba', 'law', 'teaching', 'other'];
export const themeStyle = (category) => ({ '--tag': themeOf(category).tag });
export const BRAND_COLOR = '#17324d';
