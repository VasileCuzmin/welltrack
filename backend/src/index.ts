import { app } from './app';
import { env } from './config/env';

app.listen(env.PORT, (error) => {
  if (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
  console.log(`WellTrack API listening on http://localhost:${env.PORT}`);
});
