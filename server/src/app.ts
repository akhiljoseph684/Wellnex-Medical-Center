import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import { ENV } from './config/env.js';
import apiRoutes from './routes/index.js';
import { errorHandler } from './middleware/error.middleware.js';
import { publicApiLimiter } from './middleware/rateLimiter.middleware.js';
import { SeoController } from './controllers/seo.controller.js';

const app: Application = express();

// Trust proxy for reverse proxy setup (Nginx / Docker)
app.set('trust proxy', 1);

// Security Headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
);

// CORS configuration allowing public site and admin portal with credentials (HTTP-only cookies)
const allowedOrigins = [
  ENV.PUBLIC_DOMAIN,
  ENV.ADMIN_DOMAIN,
  'http://localhost:4200',
  'http://localhost:4201',
  'http://localhost:4300',
  'https://www.wellnexmedicalcenter.in',
  'https://wellnexmedicalcenter.in',
  'https://admin.wellnexmedicalcenter.in',
  'https://api.wellnexmedicalcenter.in'
];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else if (ENV.NODE_ENV !== 'production') {
        callback(null, true);
      } else {
        callback(new Error(`Origin ${origin} not allowed by CORS policy`));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
  })
);

app.use(compression());

if (ENV.NODE_ENV !== 'test') {
  app.use(morgan(ENV.NODE_ENV === 'production' ? 'combined' : 'dev'));
}

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.get('/sitemap.xml', SeoController.getSitemapXml);
app.get('/robots.txt', SeoController.getRobotsTxt);

app.use('/api', publicApiLimiter, apiRoutes);

app.get('/', (req: Request, res: Response) => {
  res.status(200).json({
    name: 'Wellnex Medical Center API',
    status: 'operational',
    environment: ENV.NODE_ENV,
    timezone: ENV.TIMEZONE,
    version: '2.0.0'
  });
});

app.use('*', (req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: `Endpoint ${req.originalUrl} not found`
  });
});

app.use(errorHandler);

export default app;
