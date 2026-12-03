/** Prints the reel strips built from src/config/math.ts:  npm run strips */
import { STRIPS, stripText } from '../src/engine/game';
import { SYMBOL_CODES } from '../src/config/math';

console.log('BASE GAME\n' + stripText(STRIPS, SYMBOL_CODES));
