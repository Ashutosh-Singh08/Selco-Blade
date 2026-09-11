import express, { Router } from 'express';
import { postWebhook } from '../controllers/payment.controller.js';

const router = Router();
router.post('/', express.raw({ type: 'application/json', limit: '1mb' }), postWebhook);
export default router;
