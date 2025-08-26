const express = require('express');
const router = express.Router();
const axios = require('axios');

const USER_SERVICE_URL = process.env.USER_SERVICE_URL || 'http://localhost:3001';

// User registration endpoint
router.post('/register', async (req, res) => {
  try {
    const response = await axios.post(`${USER_SERVICE_URL}/register`, req.body, {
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

// User login endpoint
router.post('/login', async (req, res) => {
  try {
    const response = await axios.post(`${USER_SERVICE_URL}/login`, req.body, {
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

// User profile endpoint
router.get('/profile/:userId', async (req, res) => {
  try {
    const response = await axios.get(`${USER_SERVICE_URL}/profile/${req.params.userId}`, {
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

// User update endpoint
router.put('/profile/:userId', async (req, res) => {
  try {
    const response = await axios.put(`${USER_SERVICE_URL}/profile/${req.params.userId}`, req.body, {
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

// Protected route - get current user profile
router.get('/me', async (req, res) => {
  try {
    const token = req.headers.authorization;
    
    if (!token) {
      return res.status(401).json({ error: 'Access token required' });
    }
    
    const response = await axios.get(`${USER_SERVICE_URL}/me`, {
      headers: {
        'Authorization': token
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