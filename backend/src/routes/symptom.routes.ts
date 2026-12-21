import { Router } from 'express';
import * as symptomController from '../controllers/symptom.controller';
import { requireAuth } from '../middleware/auth.middleware';

export const symptomRouter = Router();

symptomRouter.use(requireAuth);
symptomRouter.get('/', symptomController.list);
symptomRouter.post('/', symptomController.create);
symptomRouter.patch('/:id', symptomController.update);
symptomRouter.delete('/:id', symptomController.remove);
