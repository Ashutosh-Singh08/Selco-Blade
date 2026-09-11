import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import healthRouter from './routes/health.js';
import categoryRouter from './routes/category.routes.js';
import specificationRouter from './routes/specification.routes.js';
import productRouter from './routes/product.routes.js';
import applicationRouter from './routes/application.routes.js';
import companyRouter from './routes/company.routes.js';
import authRouter from './routes/auth.routes.js';
import addressRouter from './routes/address.routes.js';
import cartRouter from './routes/cart.routes.js';
import quoteRouter from './routes/quote.routes.js';
import adminQuoteRouter from './routes/adminQuote.routes.js';
import orderRouter from './routes/order.routes.js';
import adminOrderRouter from './routes/adminOrder.routes.js';
import paymentRouter from './routes/payment.routes.js';
import paymentWebhookRouter from './routes/paymentWebhook.routes.js';
import adminPaymentRouter from './routes/adminPayment.routes.js';
import manufacturingRouter from './routes/manufacturing.routes.js';
import shippingRouter from './routes/shipping.routes.js';
import invoiceRouter from './routes/invoice.routes.js';
import adminInvoiceRouter from './routes/adminInvoice.routes.js';
import adminRouter from './routes/admin.routes.js';
import adminCatalogRouter from './routes/adminCatalog.routes.js';
import homepageRouter from './routes/homepage.routes.js';
import adminHomepageRouter from './routes/adminHomepage.routes.js';
import adminMediaRouter from './routes/adminMedia.routes.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { corsOrigin, enforceTrustedOrigin, rejectDangerousInput, requestContext } from './middleware/security.js';
import { generalApiLimiter } from './middleware/rateLimit.js';
import { paymentFlow } from './config/env.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  if (process.env.NODE_ENV === 'production') app.set('trust proxy', Math.max(Number(process.env.TRUST_PROXY_HOPS || 1), 1));
  app.use(requestContext);
  app.use(helmet({
    crossOriginResourcePolicy: { policy: 'same-site' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
  }));
  app.use(cors({ origin: corsOrigin, credentials: true, methods: ['GET','HEAD','POST','PUT','PATCH','DELETE','OPTIONS'] }));

  // Gateway routes remain in the codebase for future reactivation, but are not exposed
  // while Selco uses seller-confirmed offline/manual payment handling.
  if (paymentFlow() === 'razorpay') {
    app.use('/api/payments/webhook', paymentWebhookRouter);
  }

  app.use(express.json({ limit: '1mb', strict: true }));
  app.use(express.urlencoded({ extended: false, limit: '64kb' }));
  app.use('/api', generalApiLimiter);
  app.use('/api', enforceTrustedOrigin, rejectDangerousInput);

  if (process.env.NODE_ENV !== 'production') {
    app.use('/uploads', (req, res, next) => {
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      next();
    }, express.static('uploads', { maxAge: '1h', fallthrough: true }));
  }

  app.get('/', (req, res) => {
    res.json({
      service: 'Selco Blade Industries API',
      version: '1.0.0',
      endpoints: {
        health: '/api/health',
        readiness: '/api/health/ready',
        products: '/api/products',
        applications: '/api/applications',
        company: '/api/company',
        auth: '/api/auth',
        quotes: '/api/quotes',
        orders: '/api/orders',
        paymentFlow: paymentFlow(),
        payments: paymentFlow() === 'razorpay' ? '/api/payments' : 'disabled (seller confirmation flow)',
        invoices: '/api/invoices',
        admin: '/api/admin'
      }
    });
  });

  app.use('/api/health', healthRouter);
  app.use('/api/categories', categoryRouter);
  app.use('/api/specifications', specificationRouter);
  app.use('/api/products', productRouter);
  app.use('/api/applications', applicationRouter);
  app.use('/api/company', companyRouter);
  app.use('/api/homepage', homepageRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/addresses', addressRouter);
  app.use('/api/cart', cartRouter);
  app.use('/api/quotes', quoteRouter);
  app.use('/api/admin/quotes', adminQuoteRouter);
  app.use('/api/orders', orderRouter);
  app.use('/api/admin/orders', adminOrderRouter);
  if (paymentFlow() === 'razorpay') {
    app.use('/api/payments', paymentRouter);
    app.use('/api/admin/payments', adminPaymentRouter);
  }
  app.use('/api/admin/manufacturing', manufacturingRouter);
  app.use('/api/admin/shipping', shippingRouter);
  app.use('/api/invoices', invoiceRouter);
  app.use('/api/admin/invoices', adminInvoiceRouter);
  app.use('/api/admin/catalog', adminCatalogRouter);
  app.use('/api/admin/homepage', adminHomepageRouter);
  app.use('/api/admin/media', adminMediaRouter);
  app.use('/api/admin', adminRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
