const express = require('express');
const router = express.Router();
const axios = require('axios');

const INGESTION_SERVICE_URL = process.env.INGESTION_SERVICE_URL || 'http://localhost:3003';

// Sensor data ingestion endpoint
router.post('/sensor-data', async (req, res) => {
  try {
    const response = await axios.post(`${INGESTION_SERVICE_URL}/ingest`, req.body, {
      headers: {
        'Content-Type': 'application/json'
      },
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

// Batch data ingestion endpoint
router.post('/batch-data', async (req, res) => {
  try {
    const response = await axios.post(`${INGESTION_SERVICE_URL}/ingest/batch`, req.body, {
      headers: {
        'Content-Type': 'application/json'
      },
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

// Data query endpoint
router.get('/data', async (req, res) => {
  try {
    const response = await axios.get(`${INGESTION_SERVICE_URL}/data`, {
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

// Data export endpoint
router.get('/export', async (req, res) => {
  try {
    const response = await axios.get(`${INGESTION_SERVICE_URL}/export`, {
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

// Ingestion status endpoint
router.get('/status', async (req, res) => {
  try {
    const response = await axios.get(`${INGESTION_SERVICE_URL}/status`, {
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