// What `trim()` of JavaScript leaves and Laravel removes (`Str::trim`, used by its TrimStrings for every request): zero-width
// spaces and joiners, direction marks, fillers and the like. With \s it is exactly the 65 characters of Laravel 13.49.
const INVISIBLE_CHARACTERS = [
  // Marks that join the character before them, so they come first.
  String.raw`\u{34F}\u{17B4}\u{17B5}`,
  String.raw`\u{0}\u{85}\u{AD}\u{61C}\u{115F}\u{1160}\u{180E}`,
  String.raw`\u{200B}-\u{200F}\u{2060}-\u{2065}\u{206A}-\u{206F}\u{2800}\u{3164}\u{FFA0}`,
  String.raw`\u{1D159}\u{1D173}-\u{1D17A}\u{E0020}`
].join('');
const BLANK = String.raw`[\s${INVISIBLE_CHARACTERS}]`;
// The end is matched only from the first blank of a row. Without that check a long row of spaces inside a text would be
// tried again from each of its spaces, and a body of 1 MB could keep the server busy for minutes.
const BLANK_ENDS_SOURCE = `^${BLANK}+|(?<!${BLANK})${BLANK}+$`;
const BLANK_ENDS = new RegExp(BLANK_ENDS_SOURCE, 'gu');

/** Removes spaces and invisible characters from both ends; those inside stay (a joiner holds an emoji together). */
export const trimText = (text: string) => {
  return text.replaceAll(BLANK_ENDS, '');
};
