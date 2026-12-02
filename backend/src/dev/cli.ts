/** Local fixtures database tools: `npm run seed:fixtures` (idempotent upsert) / `npm run reset:fixtures` (wipe local file, reseed). Never touches Supabase. */
import { getStore, devDir } from './index.js';

const cmd = process.argv[2];
const s = getStore();
if (cmd === 'reset') { console.log('Fixtures database reset. Created:', s.reset()); }
else if (cmd === 'seed') { console.log('Fixtures upserted (stable ids, no duplicates). Rows:', s.seed()); }
else { console.error('Usage: tsx src/dev/cli.ts seed|reset'); process.exit(1); }
console.log(`Fixtures data file: ${devDir}`);
