import { config } from './config.js';
import { contentStore } from './content.js';

const store = contentStore(config.contentDir);
const mocks = store.mocks();
console.log(`${store.exams().length} exams, ${mocks.length} mocks ready in ${config.contentDir}`);
for (const p of store.problems()) console.log(`\n${p.file}\n  ${p.errors.join('\n  ')}`);
process.exit(store.problems().length ? 1 : 0);
