/**
 * Exports the sound data of src/letters.ts as JSON for generate.py (run with vite-node).
 *   npx vite-node scripts/generate-sounds/export-letters.ts > scripts/generate-sounds/letters.json
 */
import { GLYPHS } from '../../src/letters';

const out = GLYPHS.map((g) => ({ id: g.id, char: g.char, word: g.word.word, sayAs: g.word.sayAs ?? null, text: g.word.text, sound: g.sound, altSound: g.altSound ?? null }));
console.log(JSON.stringify(out, null, 2));
