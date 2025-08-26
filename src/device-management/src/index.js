const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { Pool } = require('pg');
const Redis = require('redis');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3002;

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
    service: 'device-management',
    version: '1.0.0'
  });
});

// Device registration endpoint
app.post('/devices', async (req, res) => {
  try {
    const { userId, deviceType, deviceName, deviceId } = req.body;
    
    // Validate input
    if (!userId || !deviceType || !deviceName || !deviceId) {
      return res.status(400).json({ 
        error: 'userId, deviceType, deviceName, and deviceId are required' 
      });
    }
    
    // Check if device already exists
    const existingDevice = await pool.query(
      'SELECT id FROM devices WHERE device_id = $1',
      [deviceId]
    );
    
    if (existingDevice.rows.length > 0) {
      return res.status(409).json({ error: 'Device already exists' });
    }
    
    // Generate API key
    const apiKey = generateApiKey();
    
    // Store device in database
    const newDevice = await pool.query(
      'INSERT INTO devices (user_id, device_type, device_name, device_id, api_key) VALUES ($1, $2, $3, $4, $5) RETURNING id, device_id, device_name, device_type, api_key, status, created_at',
      [userId, deviceType, deviceName, deviceId, apiKey]
    );
    
    // Cache device info in Redis
    await redis.setEx(`device:${deviceId}`, 3600, JSON.stringify({
      id: newDevice.rows[0].id,
      userId,
      deviceType,
      deviceName,
      status: 'active'
    }));
    
    res.status(201).json({
      message: 'Device registered successfully',
      device: newDevice.rows[0]
    });
  } catch (error) {
    console.error('Device registration error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Device list endpoint
app.get('/devices', async (req, res) => {
  try {
    const { userId, page = 1, limit = 10, status } = req.query;
    
    // Validate input
    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }
    
    const offset = (page - 1) * limit;
    
    // Build query
    let query = 'SELECT * FROM devices WHERE user_id = $1';
    let params = [userId];
    let paramCount = 1;
    
    if (status) {
      paramCount++;
      query += ` AND status = $${paramCount}`;
      params.push(status);
    }
    
    query += ` ORDER BY created_at DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
    params.push(parseInt(limit), offset);
    
    // Fetch devices
    const devices = await pool.query(query, params);
    
    // Get total count
    let countQuery = 'SELECT COUNT(*) FROM devices WHERE user_id = $1';
    let countParams = [userId];
    
    if (status) {
      countQuery += ' AND status = $2';
      countParams.push(status);
    }
    
    const totalCount = await pool.query(countQuery, countParams);
    
    res.status(200).json({
      devices: devices.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: parseInt(totalCount.rows[0].count),
        pages: Math.ceil(totalCount.rows[0].count / limit)
      }
    });
  } catch (error) {
    console.error('Device list error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Device details endpoint
app.get('/devices/:deviceId', async (req, res) => {
  try {
    const { deviceId } = req.params;
    
    // Try to get from cache first
    const cachedDevice = await redis.get(`device:${deviceId}`);
    
    if (cachedDevice) {
      return res.status(200).json({
        device: JSON.parse(cachedDevice),
        source: 'cache'
      });
    }
    
    // Fetch from database
    const device = await pool.query(
      'SELECT * FROM devices WHERE device_id = $1',
      [deviceId]
    );
    
    if (device.rows.length === 0) {
      return res.status(404).json({ error: 'Device not found' });
    }
    
    // Cache the result
    await redis.setEx(`device:${deviceId}`, 3600, JSON.stringify(device.rows[0]));
    
    res.status(200).json({
      device: device.rows[0],
      source: 'database'
    });
  } catch (error) {
    console.error('Device details error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Device update endpoint
app.put('/devices/:deviceId', async (req, res) => {
  try {
    const { deviceId } = req.params;
    const { deviceName, deviceType, status } = req.body;
    
    // Check if device exists
    const existingDevice = await pool.query(
      'SELECT id FROM devices WHERE device_id = $1',
      [deviceId]
    );
    
    if (existingDevice.rows.length === 0) {
      return res.status(404).json({ error: 'Device not found' });
    }
    
    // Update device
    const updatedDevice = await pool.query(
      'UPDATE devices SET device_name = COALESCE($1, device_name), device_type = COALESCE($2, device_type), status = COALESCE($3, status), updated_at = CURRENT_TIMESTAMP WHERE device_id = $4 RETURNING *',
      [deviceName, deviceType, status, deviceId]
    );
    
    // Update cache
    await redis.setEx(`device:${deviceId}`, 3600, JSON.stringify(updatedDevice.rows[0]));
    
    res.status(200).json({
      message: 'Device updated successfully',
      device: updatedDevice.rows[0]
    });
  } catch (error) {
    console.error('Device update error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Device deletion endpoint
app.delete('/devices/:deviceId', async (req, res) => {
  try {
    const { deviceId } = req.params;
    
    // Check if device exists
    const existingDevice = await pool.query(
      'SELECT id FROM devices WHERE device_id = $1',
      [deviceId]
    );
    
    if (existingDevice.rows.length === 0) {
      return res.status(404).json({ error: 'Device not found' });
    }
    
    // Soft delete device
    await pool.query(
      'UPDATE devices SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE device_id = $2',
      ['deleted', deviceId]
    );
    
    // Remove from cache
    await redis.del(`device:${deviceId}`);
    
    res.status(200).json({
      message: 'Device deleted successfully'
    });
  } catch (error) {
    console.error('Device deletion error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Device authentication endpoint
app.post('/devices/:deviceId/authenticate', async (req, res) => {
  try {
    const { deviceId } = req.params;
    const { apiKey } = req.body;
    
    if (!apiKey) {
      return res.status(400).json({ error: 'API key is required' });
    }
    
    // Verify device and API key
    const device = await pool.query(
      'SELECT * FROM devices WHERE device_id = $1 AND api_key = $2 AND status = $3',
      [deviceId, apiKey, 'active']
    );
    
    if (device.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid device credentials' });
    }
    
    // Generate device session token
    const sessionToken = generateSessionToken(deviceId);
    
    // Store session in Redis
    await redis.setEx(`session:${deviceId}`, 86400, JSON.stringify({
      deviceId,
      userId: device.rows[0].user_id,
      authenticated: true,
      lastSeen: new Date().toISOString()
    }));
    
    res.status(200).json({
      message: 'Device authenticated successfully',
      sessionToken,
      device: {
        id: device.rows[0].id,
        deviceId: device.rows[0].device_id,
        deviceName: device.rows[0].device_name,
        deviceType: device.rows[0].device_type
      }
    });
  } catch (error) {
    console.error('Device authentication error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Helper functions
function generateApiKey() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < 32; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

function generateSessionToken(deviceId) {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2);
  return `${deviceId}_${timestamp}_${random}`;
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
  console.log(`Device Management Service running on port ${PORT}`);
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