const express = require('express');
const router = express.Router();
const axios = require('axios');

const ANALYTICS_SERVICE_URL = process.env.ANALYTICS_SERVICE_URL || 'http://localhost:3004';

// Device analytics endpoint
router.get('/devices/:deviceId', async (req, res) => {
  try {
    const response = await axios.get(`${ANALYTICS_SERVICE_URL}/devices/${req.params.deviceId}`, {
      params: req.query,
      timeout: 15000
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

// User dashboard analytics endpoint
router.get('/dashboard', async (req, res) => {
  try {
    const response = await axios.get(`${ANALYTICS_SERVICE_URL}/dashboard`, {
      params: req.query,
      timeout: 15000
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

// Energy consumption analytics endpoint
router.get('/energy-consumption', async (req, res) => {
  try {
    const response = await axios.get(`${ANALYTICS_SERVICE_URL}/energy-consumption`, {
      params: req.query,
      timeout: 15000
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

// Security analytics endpoint
router.get('/security', async (req, res) => {
  try {
    const response = await axios.get(`${ANALYTICS_SERVICE_URL}/security`, {
      params: req.query,
      timeout: 15000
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

// Predictive analytics endpoint
router.get('/predictions', async (req, res) => {
  try {
    const response = await axios.get(`${ANALYTICS_SERVICE_URL}/predictions`, {
      params: req.query,
      timeout: 20000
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

// Analytics export endpoint
router.get('/export', async (req, res) => {
  try {
    const response = await axios.get(`${ANALYTICS_SERVICE_URL}/export`, {
      params: req.query,
      timeout: 30000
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