import http from 'http';
import mongoose from 'mongoose';
import 'dotenv/config';

import { createApp } from './app.js';
import { initSocket } from './utils/socket.js';
import connectDB from './config/db.js';

const requiredEnvVars = ['MONGO_URI', 'JWT_SECRET'];
const missingEnvVars = requiredEnvVars.filter((key) => !process.env[key]);

if (missingEnvVars.length > 0) {
  console.error(`Missing required environment variables: ${missingEnvVars.join(', ')}`);
  process.exit(1);
}

const app = createApp();
const server = http.createServer(app);
const io = initSocket(server);
const port = process.env.PORT || 3000;

let isShuttingDown = false;
const shutdown = async (signal) => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`Received ${signal}. Closing server gracefully...`);

  io.close();
  server.close(async () => {
    try {
      await mongoose.connection.close(false);
    } catch (error) {
      console.error('Error closing MongoDB connection:', error.message);
    }
    process.exit(0);
  });

  setTimeout(() => {
    console.error('Forced shutdown after timeout');
    process.exit(1);
  }, 10_000).unref();
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

connectDB()
  .then(() => {
    server.listen(port, () => {
      console.log(`App is listening on port: ${port}`);
    });
  })
  .catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
