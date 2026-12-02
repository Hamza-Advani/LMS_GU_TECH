import app from './app.js';
import { env, DEV_FIXTURES } from './config.js';
app.listen(env.PORT, () => console.info(`GU Tech LMS API listening on :${env.PORT}${DEV_FIXTURES ? ' (DEV FIXTURES)' : ''}`));
