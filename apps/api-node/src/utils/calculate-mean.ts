/** 0 for an empty list, so a report of a group without questions has no NaN. */
export const calculateMean = (values: number[]) => {
  const total = values.reduce((sum, value) => sum + value, 0);

  return values.length === 0 ? 0 : total / values.length;
};
