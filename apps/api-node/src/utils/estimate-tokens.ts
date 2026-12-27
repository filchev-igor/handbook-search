/** A rough average for English text; a provider counts its own tokens in its own way. */
export const CHARACTERS_PER_TOKEN = 4;

export const estimateTokens = (characterCount: number) => {
  const tokenCount = characterCount / CHARACTERS_PER_TOKEN;

  return Math.ceil(tokenCount);
};
