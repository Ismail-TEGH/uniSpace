// Entry point: load .env, check the critical variables, start the server.
import 'dotenv/config';
import app from './app.js';

// Only what the app cannot run without. Add a name here when a feature truly needs it.
// OTP_SECRET: without it every register, resend and verify would fail with a 500.
// JWT_*_SECRET: without them nobody can log in or refresh.
const critical = ['DATABASE_URL', 'OTP_SECRET', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'];
const missing = critical.filter((name) => !process.env[name]);
if (missing.length > 0) {
  throw new Error(`Missing ${missing.join(', ')} in backend/.env. See backend/.env.example.`);
}

const port = Number(process.env.PORT) || 4000;
app.listen(port, () => {
  console.log(`UniSpace backend listening on port ${port}`);
});
