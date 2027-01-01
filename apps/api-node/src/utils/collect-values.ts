/** Waits for all values of a stream and gives them as a list. For tests and small streams: everything stays in memory. */
export const collectValues = async <Value>(values: AsyncIterable<Value> | Iterable<Value>) => {
  const collected: Value[] = [];

  for await (const value of values) {
    collected.push(value);
  }

  return collected;
};
