import path from 'node:path';
import { importData } from '../src/lib/importer';

const root = path.resolve(__dirname, '..');
const reset = process.argv.includes('--reset');
const summary = importData(path.join(root, 'data/rankscope.db'), path.join(root, 'data'), { reset });
console.log(`Imported into data/rankscope.db${reset ? ' (fresh database)' : ''}:`);
console.log(summary);
