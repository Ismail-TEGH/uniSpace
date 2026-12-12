// Builds the Express app but does not listen. index.js starts it; Supertest imports it.
// Do not load env or the database here: this file must import without a database.
import express from 'express';
import healthcheckRouter from './routes/healthcheck.routes.js';
import { notFound, errorHandler } from './middlewares/error.middleware.js';

const app = express();
app.use(express.json());

app.use('/api/healthcheck', healthcheckRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
