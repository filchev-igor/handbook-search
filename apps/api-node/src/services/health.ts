export type HealthReport = {
  status: 'ok' | 'error';
  database: 'up' | 'down';
};

type Ping = () => Promise<void>;

type FailureListener = (error: unknown) => void;

/** Never throws: a failed ping becomes a report with `database: "down"`, and the reason goes to `onFailure`. */
export const checkHealth = async (ping: Ping, onFailure: FailureListener): Promise<HealthReport> => {
  try {
    await ping();

    return { status: 'ok', database: 'up' };
  } catch (error) {
    onFailure(error);

    return { status: 'error', database: 'down' };
  }
};
