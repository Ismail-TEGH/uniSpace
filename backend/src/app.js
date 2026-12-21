// Builds the Express app but does not listen. index.js starts it; Supertest imports it.
// Do not load env or the database here: this file must import without a database.
import express from 'express';
import cookieParser from 'cookie-parser';
import healthcheckRouter from './routes/healthcheck.routes.js';
import authRouter from './routes/auth.routes.js';
import catalogRouter from './routes/catalog.routes.js';
import profileRouter from './routes/profile.routes.js';
import { notFound, errorHandler } from './middlewares/error.middleware.js';

const app = express();
// Render puts one proxy in front of the app; without this every request looks like the same IP
// and the rate limiter would count all students together.
app.set('trust proxy', 1);
app.use(express.json());
app.use(cookieParser()); // fills req.cookies from the Cookie header (the auth tokens live there)

app.use('/api/healthcheck', healthcheckRouter);
app.use('/api/auth', authRouter);
app.use('/api/catalog', catalogRouter);
app.use('/api/profile', profileRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
