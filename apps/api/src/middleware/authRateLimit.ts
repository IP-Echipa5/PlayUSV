import { config } from '../config';
import { rateLimit } from './rateLimit';

export const authRateLimit = rateLimit({ max: config.authRateLimit, windowMs: 60_000 });
