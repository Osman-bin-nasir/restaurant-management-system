import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import compression from 'compression';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

// Routes
import authRouter from './routes/authRoutes.js';
import userRouter from './routes/userRoutes.js';
import menuRouter from './routes/menuRoutes.js';
import roleRoutes from './routes/roleRoutes.js';
import permissionRoutes from './routes/permissionRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import tableRoutes from './routes/tableRoutes.js';
import kitchenRoutes from './routes/kitchenRoutes.js';
import cashierRoutes from './routes/cashierRoutes.js';
import revenueRoutes from './routes/revenueRoutes.js';
import expenseRoutes from './routes/expenseRoutes.js';
import parcelOrderRoutes from './routes/ParcelOrderRoutes.js';
import parcelRevenueRoutes from './routes/parcelRevenueRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import errorHandler from './middleware/errorHandler.js';
import sanitizeRequest from './middleware/sanitize.js';

// Ensure all Mongoose models are registered
import './models/Branch.js';
import './models/Expense.js';
import './models/Inventory.js';
import './models/MenuItem.js';
import './models/Order.js';
import './models/ParcelOrder.js';
import './models/Permissions.js';
import './models/Report.js';
import './models/Revenue.js';
import './models/Role.js';
import './models/Table.js';
import './models/User.js';

export const parseAllowedOrigins = (frontendUrlEnv = process.env.FRONTEND_URL) => {
  const raw = frontendUrlEnv || 'http://localhost:5173';
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
};

export const createApp = () => {
  const app = express();
  const allowedOrigins = parseAllowedOrigins();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    }),
  );

  app.use(compression({ threshold: 1024 }));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());
  app.use(sanitizeRequest);

  const authRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 60,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: (req) => req.path === '/isAuthenticated',
    message: {
      success: false,
      message: 'Too many authentication attempts. Please try again later.',
    },
  });

  const apiRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 600,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      success: false,
      message: 'Too many requests. Please slow down and try again shortly.',
    },
  });

  app.get('/', (_req, res) => {
    res.send('App is working');
  });

  app.get('/health', (_req, res) => {
    res.status(200).json({
      success: true,
      status: 'ok',
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRateLimiter, authRouter);
  app.use('/api', apiRateLimiter);
  app.use('/api/users', userRouter);
  app.use('/api/tables', tableRoutes);
  app.use('/api/menu', menuRouter);
  app.use('/api/orders', orderRoutes);
  app.use('/api/parcel', parcelOrderRoutes);
  app.use('/api/parcel-revenue', parcelRevenueRoutes);
  app.use('/api/kitchen', kitchenRoutes);
  app.use('/api/cashier', cashierRoutes);
  app.use('/api/revenue', revenueRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/roles', roleRoutes);
  app.use('/api/expenses', expenseRoutes);
  app.use('/api/permissions', permissionRoutes);

  app.use('/api', (_req, res) => {
    res.status(404).json({
      success: false,
      message: 'API route not found',
    });
  });

  app.use(errorHandler);

  return app;
};

export default createApp;
