const express = require('express');
const router = express.Router();
const axios = require('axios');

const DEVICE_SERVICE_URL = process.env.DEVICE_SERVICE_URL || 'http://localhost:3002';

// Device registration endpoint
router.post('/register', async (req, res) => {
  try {
    const response = await axios.post(`${DEVICE_SERVICE_URL}/devices`, req.body, {
      headers: {
        'Content-Type': 'application/json'
      },
      timeout: 10000
    });
    
    res.status(response.status).json(response.data);
  } catch (error) {
    if (error.response) {
      res.status(error.response.status).json(error.response.data);
    } else {
      res.status(500).json({ error: 'Service unavailable' });
    }
  }
});

// Device list endpoint
router.get('/', async (req, res) => {
  try {
    const response = await axios.get(`${DEVICE_SERVICE_URL}/devices`, {
      params: req.query,
      timeout: 10000
    });
    
    res.status(response.status).json(response.data);
  } catch (error) {
    if (error.response) {
      res.status(error.response.status).json(error.response.data);
    } else {
      res.status(500).json({ error: 'Service unavailable' });
    }
  }
});

// Device details endpoint
router.get('/:deviceId', async (req, res) => {
  try {
    const response = await axios.get(`${DEVICE_SERVICE_URL}/devices/${req.params.deviceId}`, {
      timeout: 10000
    });
    
    res.status(response.status).json(response.data);
  } catch (error) {
    if (error.response) {
      res.status(error.response.status).json(error.response.data);
    } else {
      res.status(500).json({ error: 'Service unavailable' });
    }
  }
});

// Device update endpoint
router.put('/:deviceId', async (req, res) => {
  try {
    const response = await axios.put(`${DEVICE_SERVICE_URL}/devices/${req.params.deviceId}`, req.body, {
      headers: {
        'Content-Type': 'application/json'
      },
      timeout: 10000
    });
    
    res.status(response.status).json(response.data);
  } catch (error) {
    if (error.response) {
      res.status(error.response.status).json(error.response.data);
    } else {
      res.status(500).json({ error: 'Service unavailable' });
    }
  }
});

// Device deletion endpoint
router.delete('/:deviceId', async (req, res) => {
  try {
    const response = await axios.delete(`${DEVICE_SERVICE_URL}/devices/${req.params.deviceId}`, {
      timeout: 10000
    });
    
    res.status(response.status).json(response.data);
  } catch (error) {
    if (error.response) {
      res.status(error.response.status).json(error.response.data);
    } else {
      res.status(500).json({ error: 'Service unavailable' });
    }
  }
});

// Device authentication endpoint
router.post('/:deviceId/authenticate', async (req, res) => {
  try {
    const response = await axios.post(`${DEVICE_SERVICE_URL}/devices/${req.params.deviceId}/authenticate`, req.body, {
      headers: {
        'Content-Type': 'application/json'
      },
      timeout: 10000
    });
    
    res.status(response.status).json(response.data);
  } catch (error) {
    if (error.response) {
      res.status(error.response.status).json(error.response.data);
    } else {
      res.status(500).json({ error: 'Service unavailable' });
    }
  }
});

module.exports = router; 