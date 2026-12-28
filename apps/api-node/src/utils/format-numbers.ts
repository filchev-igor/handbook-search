import { formatShare } from './format-markdown';

const COST_DECIMALS = 5;
const MILLISECONDS_PER_SECOND = 1_000;

type CountOptions = {
  count: number;
  total: number;
};

/** "49 of 56 (87.5%)": with so few questions the count says more than the percent. */
export const formatCount = ({ count, total }: CountOptions) => {
  const share = total === 0 ? 0 : count / total;

  return `${String(count)} of ${String(total)} (${formatShare(share)})`;
};

export const formatUsd = (value: number) => {
  return `${value.toFixed(COST_DECIMALS)} USD`;
};

export const formatSeconds = (milliseconds: number) => {
  const seconds = milliseconds / MILLISECONDS_PER_SECOND;

  return `${seconds.toFixed(1)} s`;
};
