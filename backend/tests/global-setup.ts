import { execSync } from 'node:child_process';
import './env';

// Creates the test database if needed and applies any pending migrations.
export default function globalSetup(): void {
  execSync('npx prisma migrate deploy', { stdio: 'pipe', env: process.env });
}
