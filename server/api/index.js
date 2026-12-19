import app from '../src/app.js';
import { env, validateEnv } from '../src/config/env.js';
import { connectDB } from '../src/config/db.js';

export default async function handler(req, res) {
  try {
    validateEnv();
    await connectDB(env.mongoUri);
    return app(req, res);
  } catch (err) {
    console.error('[Serverless Startup Error]', err);
    return res.status(500).json({
      success: false,
      message: 'API initialization failed. Check server environment variables and database access.',
    });
  }
}
