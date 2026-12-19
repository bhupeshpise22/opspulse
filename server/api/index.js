import app, { allowedOrigins } from '../src/app.js';
import { env, validateEnv } from '../src/config/env.js';
import { connectDB } from '../src/config/db.js';

function applyCorsFallback(req, res) {
  const origin = req.headers.origin;
  if (!origin) return;
  const normalized = origin.replace(/\/+$/, '');
  if (allowedOrigins.includes(normalized)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
  }
}

export default async function handler(req, res) {
  try {
    validateEnv();
    await connectDB(env.mongoUri);
    return app(req, res);
  } catch (err) {
    console.error('[Serverless Startup Error]', err);
    applyCorsFallback(req, res);
    return res.status(500).json({
      success: false,
      message:
        'API initialization failed. Check server environment variables and database access.',
    });
  }
}
