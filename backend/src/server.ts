import 'dotenv/config';
import { createApp } from './app';
import { loadConfig } from './config/env';

const config = loadConfig();

createApp(config).listen(config.port, () => {
  console.log(`API listening on http://localhost:${config.port}`);
});
