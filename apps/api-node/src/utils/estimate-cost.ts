import type { LlmPrice, LlmUsage } from '@/types/llm';

const TOKENS_PER_PRICE_UNIT = 1_000_000;
// The same as in api-laravel (LlmModel.php).
const COST_DECIMALS = 8;

type CostOptions = {
  usage: LlmUsage;
  price: LlmPrice;
};

/** The price of one answer in USD; null when the provider did not count the tokens. */
export const estimateCost = ({ usage, price }: CostOptions) => {
  const { inputTokens, outputTokens } = usage;

  if (inputTokens === null || outputTokens === null) {
    return null;
  }

  // 2,500 × 0.3 + 400 × 2.5 = 1,750; divided by a million: 0.00175 USD.
  const inputCost = inputTokens * price.usdPerMillionInputTokens;
  const outputCost = outputTokens * price.usdPerMillionOutputTokens;

  const cost = (inputCost + outputCost) / TOKENS_PER_PRICE_UNIT;

  // Without it the log shows 0.0005770999999999999 in place of 0.0005771.
  return Number(cost.toFixed(COST_DECIMALS));
};
