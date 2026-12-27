// Entry point: `pnpm --filter ./apps/api-node dev` (watch) or `start`.
import { assembleApp } from '@/assemble-app';
import { ConfigError, parseConfig } from '@/config';
import { listenUntilSignal } from '@/listen-until-signal';

const prepareServer = () => {
  try {
    const config = parseConfig(process.env);

    return { config, app: assembleApp(config) };
  } catch (error) {
    if (error instanceof ConfigError) {
      const helpMessage = `${error.message}\nCopy .env.example to .env and fill it in.\n`;

      process.stderr.write(helpMessage);
      process.exit(1);
    }

    throw error;
  }
};

const { config, app } = prepareServer();

await listenUntilSignal({ app, config });
