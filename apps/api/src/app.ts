import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yaml';
import { authRouter } from './auth/auth.routes';
import { config } from './config';
import { bookingsRouter } from './bookings/bookings.routes';
import { facilitiesRouter } from './facilities/facilities.routes';
import { healthRouter } from './health/health.routes';
import { authenticate } from './middleware/auth';
import { cors } from './middleware/cors';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { securityHeaders } from './middleware/securityHeaders';
import { authRateLimit } from './middleware/authRateLimit';
import { maintenanceRouter } from './maintenance/maintenance.routes';
import { statsRouter } from './stats/stats.routes';
import { usersRouter } from './users/users.routes';

const spec = YAML.parse(fs.readFileSync(path.resolve(__dirname, '../../../openapi.yaml'), 'utf8'));

export const app = express();
app.disable('x-powered-by');
// in spatele unui proxy (render, nginx) req.ip vine din X-Forwarded-For
if (config.trustProxy !== undefined) app.set('trust proxy', config.trustProxy);
app.use(securityHeaders);
app.use(cors);
app.use(express.json());

const api = express.Router();
api.use('/docs', swaggerUi.serve, swaggerUi.setup(spec));
api.use('/health', healthRouter);
api.use('/auth', authRateLimit, authRouter);
// Everything below requires a valid JWT.
api.use(authenticate);
api.use('/users', usersRouter);
api.use('/facilities', facilitiesRouter);
api.use('/bookings', bookingsRouter);
api.use('/stats', statsRouter);
api.use(maintenanceRouter);
app.use('/api', api);

app.use(notFoundHandler);
app.use(errorHandler);
