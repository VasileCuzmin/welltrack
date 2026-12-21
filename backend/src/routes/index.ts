import { Router } from 'express';
import { getHealth } from '../controllers/health.controller';
import { symptomRouter } from './symptom.routes';

export const apiRouter = Router();

apiRouter.get('/health', getHealth);
apiRouter.use('/symptoms', symptomRouter);
