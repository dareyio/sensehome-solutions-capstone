const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { Pool } = require('pg');
const Redis = require('redis');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3004;

// Database connection pool
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

// Redis client
const redis = Redis.createClient({
  url: process.env.REDIS_URL
});

redis.on('error', (err) => console.log('Redis Client Error', err));
redis.on('connect', () => console.log('Connected to Redis'));

// Connect to Redis
(async () => {
  await redis.connect();
})();

// Basic middleware setup
app.use(helmet());
app.use(cors());
app.use(morgan('combined'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'analytics',
    version: '1.0.0'
  });
});

// Device analytics endpoint
app.get('/devices/:deviceId', async (req, res) => {
  try {
    const { deviceId } = req.params;
    const { period = '24h', sensorType } = req.query;
    
    // Validate device ID
    if (!deviceId) {
      return res.status(400).json({ error: 'Device ID is required' });
    }
    
    // Try to get from cache first
    const cacheKey = `analytics:${deviceId}:${period}:${sensorType || 'all'}`;
    const cachedData = await redis.get(cacheKey);
    
    if (cachedData) {
      return res.status(200).json({
        data: JSON.parse(cachedData),
        source: 'cache'
      });
    }
    
    // Calculate time period
    const now = new Date();
    let startTime;
    
    switch (period) {
      case '1h':
        startTime = new Date(now.getTime() - 60 * 60 * 1000);
        break;
      case '6h':
        startTime = new Date(now.getTime() - 6 * 60 * 60 * 1000);
        break;
      case '24h':
        startTime = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        break;
      case '7d':
        startTime = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case '30d':
        startTime = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      default:
        startTime = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    }
    
    // Build query
    let query = 'SELECT sensor_type, AVG(value) as avg_value, MIN(value) as min_value, MAX(value) as max_value, COUNT(*) as reading_count FROM sensor_data WHERE device_id = $1 AND timestamp >= $2';
    let params = [deviceId, startTime];
    
    if (sensorType) {
      query += ' AND sensor_type = $3';
      params.push(sensorType);
    }
    
    query += ' GROUP BY sensor_type ORDER BY sensor_type';
    
    // Execute query
    const analytics = await pool.query(query, params);
    
    // Calculate additional metrics
    const result = {
      deviceId,
      period,
      startTime: startTime.toISOString(),
      endTime: now.toISOString(),
      sensors: analytics.rows.map(row => ({
        type: row.sensor_type,
        average: parseFloat(row.avg_value),
        minimum: parseFloat(row.min_value),
        maximum: parseFloat(row.max_value),
        readingCount: parseInt(row.reading_count)
      })),
      summary: {
        totalReadings: analytics.rows.reduce((sum, row) => sum + parseInt(row.reading_count), 0),
        sensorTypes: analytics.rows.length
      }
    };
    
    // Cache the result
    await redis.setEx(cacheKey, 300, JSON.stringify(result));
    
    res.status(200).json({
      data: result,
      source: 'database'
    });
  } catch (error) {
    console.error('Device analytics error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// User dashboard analytics endpoint
app.get('/dashboard', async (req, res) => {
  try {
    const { userId, period = '7d' } = req.query;
    
    if (!userId) {
      return res.status(400).json({ error: 'User ID is required' });
    }
    
    // Try to get from cache
    const cacheKey = `dashboard:${userId}:${period}`;
    const cachedData = await redis.get(cacheKey);
    
    if (cachedData) {
      return res.status(200).json({
        data: JSON.parse(cachedData),
        source: 'cache'
      });
    }
    
    // Calculate time period
    const now = new Date();
    let startTime;
    
    switch (period) {
      case '24h':
        startTime = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        break;
      case '7d':
        startTime = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case '30d':
        startTime = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      default:
        startTime = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    }
    
    // Get user's devices
    const devices = await pool.query(
      'SELECT device_id, device_type, device_name FROM devices WHERE user_id = $1 AND status = $2',
      [userId, 'active']
    );
    
    if (devices.rows.length === 0) {
      return res.status(200).json({
        data: {
          userId,
          period,
          devices: [],
          summary: {
            totalDevices: 0,
            totalReadings: 0,
            activeSensors: 0
          }
        }
      });
    }
    
    const deviceIds = devices.rows.map(d => d.device_id);
    
    // Get analytics for all devices
    const analytics = await pool.query(
      'SELECT device_id, sensor_type, AVG(value) as avg_value, COUNT(*) as reading_count FROM sensor_data WHERE device_id = ANY($1) AND timestamp >= $2 GROUP BY device_id, sensor_type',
      [deviceIds, startTime]
    );
    
    // Organize data by device
    const deviceAnalytics = devices.rows.map(device => {
      const deviceData = analytics.rows.filter(row => row.device_id === device.device_id);
      return {
        deviceId: device.device_id,
        deviceType: device.device_type,
        deviceName: device.device_name,
        sensors: deviceData.map(row => ({
          type: row.sensor_type,
          average: parseFloat(row.avg_value),
          readingCount: parseInt(row.reading_count)
        })),
        totalReadings: deviceData.reduce((sum, row) => sum + parseInt(row.reading_count), 0)
      };
    });
    
    const result = {
      userId,
      period,
      startTime: startTime.toISOString(),
      endTime: now.toISOString(),
      devices: deviceAnalytics,
      summary: {
        totalDevices: devices.rows.length,
        totalReadings: deviceAnalytics.reduce((sum, device) => sum + device.totalReadings, 0),
        activeSensors: analytics.rows.length
      }
    };
    
    // Cache the result
    await redis.setEx(cacheKey, 300, JSON.stringify(result));
    
    res.status(200).json({
      data: result,
      source: 'database'
    });
  } catch (error) {
    console.error('Dashboard analytics error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Energy consumption analytics endpoint
app.get('/energy-consumption', async (req, res) => {
  try {
    const { userId, deviceId, period = '7d' } = req.query;
    
    if (!userId) {
      return res.status(400).json({ error: 'User ID is required' });
    }
    
    // Calculate time period
    const now = new Date();
    let startTime;
    
    switch (period) {
      case '24h':
        startTime = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        break;
      case '7d':
        startTime = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case '30d':
        startTime = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      default:
        startTime = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    }
    
    // Build query
    let query = `
      SELECT 
        DATE(timestamp) as date,
        sensor_type,
        AVG(value) as avg_consumption,
        SUM(value) as total_consumption,
        COUNT(*) as reading_count
      FROM sensor_data sd
      JOIN devices d ON sd.device_id = d.device_id
      WHERE d.user_id = $1 
        AND sd.timestamp >= $2
        AND sd.sensor_type IN ('power', 'energy', 'voltage', 'current')
    `;
    
    let params = [userId, startTime];
    
    if (deviceId) {
      query += ' AND sd.device_id = $3';
      params.push(deviceId);
    }
    
    query += ' GROUP BY DATE(timestamp), sensor_type ORDER BY date DESC, sensor_type';
    
    // Execute query
    const energyData = await pool.query(query, params);
    
    // Calculate daily totals
    const dailyTotals = {};
    energyData.rows.forEach(row => {
      const date = row.date;
      if (!dailyTotals[date]) {
        dailyTotals[date] = {
          date,
          totalEnergy: 0,
          avgPower: 0,
          sensorCount: 0
        };
      }
      
      if (row.sensor_type === 'energy') {
        dailyTotals[date].totalEnergy += parseFloat(row.total_consumption);
      } else if (row.sensor_type === 'power') {
        dailyTotals[date].avgPower = parseFloat(row.avg_consumption);
      }
      
      dailyTotals[date].sensorCount++;
    });
    
    const result = {
      userId,
      deviceId: deviceId || 'all',
      period,
      startTime: startTime.toISOString(),
      endTime: now.toISOString(),
      dailyData: Object.values(dailyTotals),
      summary: {
        totalDays: Object.keys(dailyTotals).length,
        totalEnergy: Object.values(dailyTotals).reduce((sum, day) => sum + day.totalEnergy, 0),
        avgDailyPower: Object.values(dailyTotals).reduce((sum, day) => sum + day.avgPower, 0) / Object.keys(dailyTotals).length
      }
    };
    
    res.status(200).json({
      data: result
    });
  } catch (error) {
    console.error('Energy consumption analytics error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Security analytics endpoint
app.get('/security', async (req, res) => {
  try {
    const { userId, period = '7d' } = req.query;
    
    if (!userId) {
      return res.status(400).json({ error: 'User ID is required' });
    }
    
    // Calculate time period
    const now = new Date();
    let startTime;
    
    switch (period) {
      case '24h':
        startTime = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        break;
      case '7d':
        startTime = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case '30d':
        startTime = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      default:
        startTime = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    }
    
    // Get security-related sensor data
    const securityQuery = `
      SELECT 
        d.device_name,
        sd.sensor_type,
        COUNT(*) as event_count,
        AVG(sd.value) as avg_value
      FROM sensor_data sd
      JOIN devices d ON sd.device_id = d.device_id
      WHERE d.user_id = $1 
        AND sd.timestamp >= $2
        AND sd.sensor_type IN ('motion', 'door', 'window', 'smoke', 'co2')
      GROUP BY d.device_name, sd.sensor_type
      ORDER BY event_count DESC
    `;
    
    const securityData = await pool.query(securityQuery, [userId, startTime]);
    
    // Calculate security metrics
    const totalEvents = securityData.rows.reduce((sum, row) => sum + parseInt(row.event_count), 0);
    const deviceCount = new Set(securityData.rows.map(row => row.device_name)).size;
    
    const result = {
      userId,
      period,
      startTime: startTime.toISOString(),
      endTime: now.toISOString(),
      securityEvents: securityData.rows.map(row => ({
        deviceName: row.device_name,
        sensorType: row.sensor_type,
        eventCount: parseInt(row.event_count),
        averageValue: parseFloat(row.avg_value)
      })),
      summary: {
        totalEvents,
        deviceCount,
        sensorTypes: securityData.rows.length,
        periodDays: Math.ceil((now - startTime) / (1000 * 60 * 60 * 24))
      }
    };
    
    res.status(200).json({
      data: result
    });
  } catch (error) {
    console.error('Security analytics error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Predictive analytics endpoint
app.get('/predictions', async (req, res) => {
  try {
    const { deviceId, sensorType, predictionHours = 24 } = req.query;
    
    if (!deviceId || !sensorType) {
      return res.status(400).json({ error: 'Device ID and sensor type are required' });
    }
    
    // Get historical data for the last 7 days
    const startTime = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    
    const historicalData = await pool.query(
      'SELECT value, timestamp FROM sensor_data WHERE device_id = $1 AND sensor_type = $2 AND timestamp >= $3 ORDER BY timestamp',
      [deviceId, sensorType, startTime]
    );
    
    if (historicalData.rows.length < 10) {
      return res.status(400).json({ error: 'Insufficient historical data for prediction' });
    }
    
    // Simple linear regression for prediction
    const data = historicalData.rows.map(row => ({
      x: new Date(row.timestamp).getTime(),
      y: parseFloat(row.value)
    }));
    
    // Calculate linear regression
    const n = data.length;
    const sumX = data.reduce((sum, point) => sum + point.x, 0);
    const sumY = data.reduce((sum, point) => sum + point.y, 0);
    const sumXY = data.reduce((sum, point) => sum + point.x * point.y, 0);
    const sumXX = data.reduce((sum, point) => sum + point.x * point.x, 0);
    
    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;
    
    // Generate predictions
    const predictions = [];
    const now = Date.now();
    const hourMs = 60 * 60 * 1000;
    
    for (let i = 1; i <= parseInt(predictionHours); i++) {
      const futureTime = now + (i * hourMs);
      const predictedValue = slope * futureTime + intercept;
      
      predictions.push({
        timestamp: new Date(futureTime).toISOString(),
        predictedValue: Math.max(0, predictedValue), // Ensure non-negative values
        confidence: Math.max(0.1, 1 - (i * 0.05)) // Decreasing confidence over time
      });
    }
    
    const result = {
      deviceId,
      sensorType,
      predictionHours: parseInt(predictionHours),
      historicalDataPoints: n,
      predictions,
      model: {
        slope,
        intercept,
        rSquared: calculateRSquared(data, slope, intercept)
      }
    };
    
    res.status(200).json({
      data: result
    });
  } catch (error) {
    console.error('Predictive analytics error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Helper function to calculate R-squared
function calculateRSquared(data, slope, intercept) {
  const meanY = data.reduce((sum, point) => sum + point.y, 0) / data.length;
  
  const ssRes = data.reduce((sum, point) => {
    const predicted = slope * point.x + intercept;
    return sum + Math.pow(point.y - predicted, 2);
  }, 0);
  
  const ssTot = data.reduce((sum, point) => {
    return sum + Math.pow(point.y - meanY, 2);
  }, 0);
  
  return 1 - (ssRes / ssTot);
}

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    error: 'Something went wrong!',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`Analytics Service running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV}`);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully');
  await pool.end();
  await redis.quit();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully');
  await pool.end();
  await redis.quit();
  process.exit(0);
});

module.exports = app; 