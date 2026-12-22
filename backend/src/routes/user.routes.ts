import { Router } from 'express';
import * as userController from '../controllers/user.controller';
import { requireAuth } from '../middleware/auth.middleware';

export const userRouter = Router();

userRouter.use(requireAuth);
userRouter.get('/me', userController.getMe);
userRouter.get('/me/stats', userController.getMyStats);
userRouter.patch('/me', userController.updateMe);
userRouter.delete('/me', userController.deleteMe);
