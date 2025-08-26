const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const compression = require('compression');
const axios = require('axios');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Service URLs
const USER_SERVICE_URL = process.env.USER_SERVICE_URL || 'http://localhost:3001';
const DEVICE_SERVICE_URL = process.env.DEVICE_SERVICE_URL || 'http://localhost:3002';
const INGESTION_SERVICE_URL = process.env.INGESTION_SERVICE_URL || 'http://localhost:3003';
const ANALYTICS_SERVICE_URL = process.env.ANALYTICS_SERVICE_URL || 'http://localhost:3004';

// Basic middleware setup
app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000'
}));
app.use(compression());
app.use(morgan('combined'));

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100
});
app.use(limiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'api-gateway',
    version: '1.0.0',
    services: {
      user: USER_SERVICE_URL,
      device: DEVICE_SERVICE_URL,
      ingestion: INGESTION_SERVICE_URL,
      analytics: ANALYTICS_SERVICE_URL
    }
  });
});

// Service discovery and health checks
app.get('/services/health', async (req, res) => {
  try {
    const healthChecks = {};
    
    // Check user service
    try {
      const userHealth = await axios.get(`${USER_SERVICE_URL}/health`, { timeout: 5000 });
      healthChecks.user = { status: 'healthy', responseTime: userHealth.headers['x-response-time'] };
    } catch (error) {
      healthChecks.user = { status: 'unhealthy', error: error.message };
    }
    
    // Check device service
    try {
      const deviceHealth = await axios.get(`${DEVICE_SERVICE_URL}/health`, { timeout: 5000 });
      healthChecks.device = { status: 'healthy', responseTime: deviceHealth.headers['x-response-time'] };
    } catch (error) {
      healthChecks.device = { status: 'unhealthy', error: error.message };
    }
    
    // Check ingestion service
    try {
      const ingestionHealth = await axios.get(`${INGESTION_SERVICE_URL}/health`, { timeout: 5000 });
      healthChecks.ingestion = { status: 'healthy', responseTime: ingestionHealth.headers['x-response-time'] };
    } catch (error) {
      healthChecks.ingestion = { status: 'unhealthy', error: error.message };
    }
    
    // Check analytics service
    try {
      const analyticsHealth = await axios.get(`${ANALYTICS_SERVICE_URL}/health`, { timeout: 5000 });
      healthChecks.analytics = { status: 'healthy', responseTime: analyticsHealth.headers['x-response-time'] };
    } catch (error) {
      healthChecks.analytics = { status: 'unhealthy', error: error.message };
    }
    
    const overallStatus = Object.values(healthChecks).every(service => service.status === 'healthy') ? 'healthy' : 'degraded';
    
    res.status(200).json({
      status: overallStatus,
      timestamp: new Date().toISOString(),
      services: healthChecks
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      error: 'Failed to check service health',
      message: error.message
    });
  }
});

// API routes for different microservices
app.use('/api/users', require('./routes/users'));
app.use('/api/devices', require('./routes/devices'));
app.use('/api/ingestion', require('./routes/ingestion'));
app.use('/api/analytics', require('./routes/analytics'));

// Metrics endpoint
app.get('/metrics', (req, res) => {
  res.status(200).json({
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    cpu: process.cpuUsage()
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    error: 'Something went wrong!',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Route not found',
    path: req.originalUrl
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`API Gateway running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV}`);
  console.log(`User Service: ${USER_SERVICE_URL}`);
  console.log(`Device Service: ${DEVICE_SERVICE_URL}`);
  console.log(`Ingestion Service: ${INGESTION_SERVICE_URL}`);
  console.log(`Analytics Service: ${ANALYTICS_SERVICE_URL}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  process.exit(0);
});

module.exports = app; 