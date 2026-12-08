// Bidirectional Bijoy (ANSI) <-> Unicode Bangla converter with standard conjunct & vowel sign mappings

const UNI_TO_BIJOY_CHARS: Array<[string, string]> = [
  ['ক্ষ্ম', '¶¥'],
  ['ক্ষ', '¶'],
  ['জ্ঞ', 'Á'],
  ['ঞ্জ', 'Ä'],
  ['ঞ্চ', 'Â'],
  ['ঙ্ক', '¼'],
  ['ঙ্গ', '½'],
  ['ক্ত', '³'],
  ['ক্র', 'µ'],
  ['ক্ল', 'K¬'],
  ['ক্স', '·'],
  ['গ্ধ', '»'],
  ['গ্র', 'MÖ'],
  ['ঘ্ন', 'Nœ'],
  ['চ্ম', 'P¥'],
  ['চ্ছ', '”Q'],
  ['জ্জ', '¾'],
  ['জ্ব', 'R¡'],
  ['ট্ট', 'Æ'],
  ['ড্ড', 'Ç'],
  ['ণ্ঠ', 'Ú'],
  ['ণ্ড', 'Ê'],
  ['ত্ত', 'Ë'],
  ['ত্থ', 'Ì'],
  ['ত্র', 'Î'],
  ['ত্ম', 'Z¥'],
  ['দ্ম', 'Ù'],
  ['দ্ধ', '×'],
  ['দ্ব', 'Ø'],
  ['দ্র', '`ª'],
  ['ধ্ব', 'aŸ'],
  ['ন্ত', 'šÍ'],
  ['ন্থ', 'š’'],
  ['ন্দ', '›`'],
  ['ন্ধ', 'Ü'],
  ['ন্ন', 'bœ'],
  ['ন্ম', 'b¥'],
  ['প্ট', 'Þ'],
  ['প্ত', 'ß'],
  ['প্র', 'cÖ'],
  ['প্ল', 'c¬'],
  ['ব্দ', 'ã'],
  ['ব্ধ', 'ä'],
  ['ব্র', 'eª'],
  ['ভ্র', 'å'],
  ['ম্প', '¤ú'],
  ['ম্ফ', 'ç'],
  ['ম্ব', '¤^'],
  ['ম্ভ', '¤¢'],
  ['ম্ম', '¤§'],
  ['ল্ক', 'é'],
  ['ল্গ', 'ê'],
  ['ল্প', 'í'],
  ['ল্ম', 'î'],
  ['ল্ল', 'jø'],
  ['শ্চ', 'ð'],
  ['শ্ম', 'k¥'],
  ['শ্ল', 'k¬'],
  ['ষ্ক', '®‹'],
  ['ষ্ট', 'ó'],
  ['ষ্ঠ', 'ô'],
  ['ষ্ণ', 'ò'],
  ['ষ্প', '®ú'],
  ['ষ্ম', '®§'],
  ['স্ক', '¯‹'],
  ['স্ত', '¯Í'],
  ['স্থ', '¯’'],
  ['স্ন', 'mœ'],
  ['স্প', '¯ú'],
  ['স্ফ', 'ù'],
  ['স্ম', '¯§'],
  ['হ্ণ', 'nè'],
  ['হ্ন', 'nè'],
  ['হ্ম', 'þ'],
  ['হ্ল', 'n¬'],
  ['ড়', 'o'],
  ['ঢ়', 'p'],
  ['য়', 'q'],
  ['অ', 'A'],
  ['আ', 'Av'],
  ['ই', 'B'],
  ['ঈ', 'C'],
  ['উ', 'D'],
  ['ঊ', 'E'],
  ['ঋ', 'F'],
  ['এ', 'G'],
  ['ঐ', 'H'],
  ['ও', 'I'],
  ['ঔ', 'J'],
  ['ক', 'K'],
  ['খ', 'L'],
  ['গ', 'M'],
  ['ঘ', 'N'],
  ['ঙ', 'O'],
  ['চ', 'P'],
  ['ছ', 'Q'],
  ['জ', 'R'],
  ['ঝ', 'S'],
  ['ঞ', 'T'],
  ['ট', 'U'],
  ['ঠ', 'V'],
  ['ড', 'W'],
  ['ঢ', 'X'],
  ['ণ', 'Y'],
  ['ত', 'Z'],
  ['থ', '_'],
  ['দ', '`'],
  ['ধ', 'a'],
  ['ন', 'b'],
  ['প', 'c'],
  ['ফ', 'd'],
  ['ব', 'e'],
  ['ভ', 'f'],
  ['ম', 'g'],
  ['য', 'h'],
  ['র', 'i'],
  ['ল', 'j'],
  ['শ', 'k'],
  ['ষ', 'l'],
  ['স', 'm'],
  ['হ', 'n'],
  ['ৎ', 'r'],
  ['ং', 's'],
  ['ঃ', 't'],
  ['ঁ', 'u'],
  ['া', 'v'],
  ['ি', 'w'],
  ['ী', 'x'],
  ['ু', 'y'],
  ['ূ', '~'],
  ['ৃ', '…'],
  ['ে', '‡'],
  ['ৈ', '‰'],
  ['ো', '‡v'],
  ['ৌ', '‡Š'],
  ['্', '&'],
  ['০', '0'],
  ['১', '1'],
  ['২', '2'],
  ['৩', '3'],
  ['৪', '4'],
  ['৫', '5'],
  ['৬', '6'],
  ['৭', '7'],
  ['৮', '8'],
  ['৯', '9'],
  ['।', '|'],
];

const PRE_KARS_UNI = new Set(['ি', 'ে', 'ৈ']);

export function unicodeToBijoy(input: string): string {
  if (!input) return '';
  let text = input.normalize('NFC');
  // Reorder pre-base vowel signs (ি, ে, ৈ, ো, ৌ) before the base consonant/conjunct
  // Handle ো = ে + consonant + া, ৌ = ে + consonant + ৗ
  let out = '';
  let i = 0;
  while (i < text.length) {
    // Check multi-char conjuncts first
    let matchedConjunct = '';
    for (const [uni] of UNI_TO_BIJOY_CHARS) {
      if (uni.length > 1 && text.startsWith(uni, i)) {
        matchedConjunct = uni;
        break;
      }
    }
    if (matchedConjunct) {
      const nextChar = text[i + matchedConjunct.length];
      const mapped = UNI_TO_BIJOY_CHARS.find(([u]) => u === matchedConjunct)![1];
      if (nextChar && PRE_KARS_UNI.has(nextChar)) {
        const pre = UNI_TO_BIJOY_CHARS.find(([u]) => u === nextChar)![1];
        out += pre + mapped;
        i += matchedConjunct.length + 1;
      } else if (nextChar === 'ো') {
        out += '‡' + mapped + 'v';
        i += matchedConjunct.length + 1;
      } else if (nextChar === 'ৌ') {
        out += '‡' + mapped + 'Š';
        i += matchedConjunct.length + 1;
      } else {
        out += mapped;
        i += matchedConjunct.length;
      }
      continue;
    }

    const ch = text[i];
    const nextChar = text[i + 1];
    const baseEntry = UNI_TO_BIJOY_CHARS.find(([u]) => u === ch);
    if (baseEntry && nextChar && PRE_KARS_UNI.has(nextChar) && ch >= 'ক' && ch <= 'হ') {
      const pre = UNI_TO_BIJOY_CHARS.find(([u]) => u === nextChar)![1];
      out += pre + baseEntry[1];
      i += 2;
      continue;
    }
    if (baseEntry && nextChar === 'ো' && ch >= 'ক' && ch <= 'হ') {
      out += '‡' + baseEntry[1] + 'v';
      i += 2;
      continue;
    }
    if (baseEntry && nextChar === 'ৌ' && ch >= 'ক' && ch <= 'হ') {
      out += '‡' + baseEntry[1] + 'Š';
      i += 2;
      continue;
    }
    out += baseEntry ? baseEntry[1] : ch;
    i += 1;
  }
  return out;
}

const BIJOY_TO_UNI_SORTED = [...UNI_TO_BIJOY_CHARS]
  .filter(([uni]) => uni !== 'ো' && uni !== 'ৌ')
  .sort((a, b) => b[1].length - a[1].length);

const PRE_KARS_BIJOY = new Set(['w', '‡', '‰']);

export function bijoyToUnicode(input: string): string {
  if (!input) return '';
  let tokens: Array<{ text: string; isPreKar?: boolean; uni: string }> = [];
  let i = 0;

  while (i < input.length) {
    let matched: [string, string] | undefined;
    for (const pair of BIJOY_TO_UNI_SORTED) {
      if (input.startsWith(pair[1], i)) {
        matched = pair;
        break;
      }
    }
    if (matched) {
      tokens.push({
        text: matched[1],
        uni: matched[0],
        isPreKar: PRE_KARS_BIJOY.has(matched[1]),
      });
      i += matched[1].length;
    } else {
      tokens.push({ text: input[i], uni: input[i] });
      i += 1;
    }
  }

  let out = '';
  let idx = 0;
  while (idx < tokens.length) {
    const tok = tokens[idx];
    if (tok.isPreKar && idx + 1 < tokens.length) {
      const base = tokens[idx + 1];
      // Check for ে + base + া => base + ো
      if (tok.uni === 'ে' && idx + 2 < tokens.length && tokens[idx + 2].uni === 'া') {
        out += base.uni + 'ো';
        idx += 3;
        continue;
      }
      if (tok.uni === 'ে' && idx + 2 < tokens.length && tokens[idx + 2].text === 'Š') {
        out += base.uni + 'ৌ';
        idx += 3;
        continue;
      }
      out += base.uni + tok.uni;
      idx += 2;
      continue;
    }
    out += tok.uni;
    idx += 1;
  }

  return out;
}
