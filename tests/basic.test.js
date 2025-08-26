const axios = require('axios');

// Test configuration
const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:3000';
const USER_SERVICE_URL = process.env.USER_SERVICE_URL || 'http://localhost:3001';
const DEVICE_SERVICE_URL = process.env.DEVICE_SERVICE_URL || 'http://localhost:3002';
const INGESTION_SERVICE_URL = process.env.INGESTION_SERVICE_URL || 'http://localhost:3003';
const ANALYTICS_SERVICE_URL = process.env.ANALYTICS_SERVICE_URL || 'http://localhost:3004';

describe('SenseHome Solutions - Integration Tests', () => {
  let authToken;
  let testUserId;
  let testDeviceId;

  // Test setup and teardown
  beforeAll(async () => {
    // Wait for services to be ready
    await waitForServices();
    
    // Create test user
    const userResponse = await axios.post(`${USER_SERVICE_URL}/register`, {
      email: 'test@sensehome.com',
      password: 'testpassword123',
      firstName: 'Test',
      lastName: 'User'
    });
    
    testUserId = userResponse.data.user.id;
    authToken = userResponse.data.token;
  });

  afterAll(async () => {
    // Cleanup test data
    if (testUserId) {
      try {
        await axios.delete(`${USER_SERVICE_URL}/profile/${testUserId}`, {
          headers: { 'Authorization': `Bearer ${authToken}` }
        });
      } catch (error) {
        console.log('Cleanup error:', error.message);
      }
    }
  });

  // Helper function to wait for services
  async function waitForServices() {
    const services = [
      { name: 'API Gateway', url: `${BASE_URL}/health` },
      { name: 'User Service', url: `${USER_SERVICE_URL}/health` },
      { name: 'Device Service', url: `${DEVICE_SERVICE_URL}/health` },
      { name: 'Ingestion Service', url: `${INGESTION_SERVICE_URL}/health` },
      { name: 'Analytics Service', url: `${ANALYTICS_SERVICE_URL}/health` }
    ];

    for (const service of services) {
      let retries = 0;
      while (retries < 10) {
        try {
          await axios.get(service.url, { timeout: 5000 });
          console.log(`${service.name} is ready`);
          break;
        } catch (error) {
          retries++;
          if (retries === 10) {
            throw new Error(`${service.name} failed to start after 10 retries`);
          }
          await new Promise(resolve => setTimeout(resolve, 2000));
        }
      }
    }
  }

  describe('Health Checks', () => {
    test('API Gateway health check should return healthy status', async () => {
      const response = await axios.get(`${BASE_URL}/health`);
      expect(response.status).toBe(200);
      expect(response.data.status).toBe('healthy');
      expect(response.data.service).toBe('api-gateway');
    });

    test('User Service health check should return healthy status', async () => {
      const response = await axios.get(`${USER_SERVICE_URL}/health`);
      expect(response.status).toBe(200);
      expect(response.data.status).toBe('healthy');
      expect(response.data.service).toBe('user-management');
    });

    test('Device Service health check should return healthy status', async () => {
      const response = await axios.get(`${DEVICE_SERVICE_URL}/health`);
      expect(response.status).toBe(200);
      expect(response.data.status).toBe('healthy');
      expect(response.data.service).toBe('device-management');
    });

    test('Ingestion Service health check should return healthy status', async () => {
      const response = await axios.get(`${INGESTION_SERVICE_URL}/health`);
      expect(response.status).toBe(200);
      expect(response.data.status).toBe('healthy');
      expect(response.data.service).toBe('device-ingestion');
    });

    test('Analytics Service health check should return healthy status', async () => {
      const response = await axios.get(`${ANALYTICS_SERVICE_URL}/health`);
      expect(response.status).toBe(200);
      expect(response.data.status).toBe('healthy');
      expect(response.data.service).toBe('analytics');
    });
  });

  describe('User Management', () => {
    test('should register a new user successfully', async () => {
      const userData = {
        email: 'newuser@sensehome.com',
        password: 'newpassword123',
        firstName: 'New',
        lastName: 'User'
      };

      const response = await axios.post(`${BASE_URL}/api/users/register`, userData);
      expect(response.status).toBe(201);
      expect(response.data.message).toBe('User registered successfully');
      expect(response.data.user.email).toBe(userData.email);
      expect(response.data.token).toBeDefined();
    });

    test('should login user successfully', async () => {
      const loginData = {
        email: 'test@sensehome.com',
        password: 'testpassword123'
      };

      const response = await axios.post(`${BASE_URL}/api/users/login`, loginData);
      expect(response.status).toBe(200);
      expect(response.data.message).toBe('Login successful');
      expect(response.data.user.email).toBe(loginData.email);
      expect(response.data.token).toBeDefined();
    });

    test('should get user profile successfully', async () => {
      const response = await axios.get(`${BASE_URL}/api/users/profile/${testUserId}`);
      expect(response.status).toBe(200);
      expect(response.data.user.id).toBe(testUserId);
      expect(response.data.user.email).toBe('test@sensehome.com');
    });

    test('should update user profile successfully', async () => {
      const updateData = {
        firstName: 'Updated',
        lastName: 'Name'
      };

      const response = await axios.put(`${BASE_URL}/api/users/profile/${testUserId}`, updateData);
      expect(response.status).toBe(200);
      expect(response.data.message).toBe('Profile updated successfully');
      expect(response.data.user.first_name).toBe(updateData.firstName);
    });
  });

  describe('Device Management', () => {
    test('should register a new device successfully', async () => {
      const deviceData = {
        userId: testUserId,
        deviceType: 'thermostat',
        deviceName: 'Test Thermostat',
        deviceId: 'TH001'
      };

      const response = await axios.post(`${BASE_URL}/api/devices/register`, deviceData);
      expect(response.status).toBe(201);
      expect(response.data.message).toBe('Device registered successfully');
      expect(response.data.device.device_id).toBe(deviceData.deviceId);
      expect(response.data.device.api_key).toBeDefined();
      
      testDeviceId = response.data.device.device_id;
    });

    test('should get device list successfully', async () => {
      const response = await axios.get(`${BASE_URL}/api/devices`, {
        params: { userId: testUserId }
      });
      expect(response.status).toBe(200);
      expect(response.data.devices).toBeInstanceOf(Array);
      expect(response.data.devices.length).toBeGreaterThan(0);
      expect(response.data.pagination).toBeDefined();
    });

    test('should get device details successfully', async () => {
      const response = await axios.get(`${BASE_URL}/api/devices/${testDeviceId}`);
      expect(response.status).toBe(200);
      expect(response.data.device.device_id).toBe(testDeviceId);
      expect(response.data.device.device_name).toBe('Test Thermostat');
    });

    test('should update device successfully', async () => {
      const updateData = {
        deviceName: 'Updated Thermostat',
        status: 'active'
      };

      const response = await axios.put(`${BASE_URL}/api/devices/${testDeviceId}`, updateData);
      expect(response.status).toBe(200);
      expect(response.data.message).toBe('Device updated successfully');
      expect(response.data.device.device_name).toBe(updateData.deviceName);
    });

    test('should authenticate device successfully', async () => {
      // First get the device to get the API key
      const deviceResponse = await axios.get(`${BASE_URL}/api/devices/${testDeviceId}`);
      const apiKey = deviceResponse.data.device.api_key;

      const authData = { apiKey };
      const response = await axios.post(`${BASE_URL}/api/devices/${testDeviceId}/authenticate`, authData);
      expect(response.status).toBe(200);
      expect(response.data.message).toBe('Device authenticated successfully');
      expect(response.data.sessionToken).toBeDefined();
    });
  });

  describe('Data Ingestion', () => {
    test('should ingest sensor data successfully', async () => {
      const sensorData = {
        deviceId: testDeviceId,
        sensorType: 'temperature',
        value: 22.5,
        unit: 'Celsius'
      };

      const response = await axios.post(`${BASE_URL}/api/ingestion/sensor-data`, sensorData);
      expect(response.status).toBe(200);
      expect(response.data.message).toBe('Sensor data ingested successfully');
      expect(response.data.data.device_id).toBe(testDeviceId);
    });

    test('should ingest batch data successfully', async () => {
      const batchData = {
        deviceId: testDeviceId,
        readings: [
          { sensorType: 'temperature', value: 23.0, unit: 'Celsius' },
          { sensorType: 'humidity', value: 45.2, unit: '%' }
        ]
      };

      const response = await axios.post(`${BASE_URL}/api/ingestion/batch-data`, batchData);
      expect(response.status).toBe(200);
      expect(response.data.message).toBe('Batch data ingested successfully');
      expect(response.data.processed).toBe(2);
    });

    test('should query sensor data successfully', async () => {
      const response = await axios.get(`${BASE_URL}/api/ingestion/data`, {
        params: { deviceId: testDeviceId }
      });
      expect(response.status).toBe(200);
      expect(response.data.data).toBeInstanceOf(Array);
      expect(response.data.pagination).toBeDefined();
    });

    test('should get ingestion status successfully', async () => {
      const response = await axios.get(`${BASE_URL}/api/ingestion/status`);
      expect(response.status).toBe(200);
      expect(response.data.status).toBe('operational');
      expect(response.data.health).toBeDefined();
      expect(response.data.metrics).toBeDefined();
    });
  });

  describe('Analytics', () => {
    test('should get device analytics successfully', async () => {
      const response = await axios.get(`${BASE_URL}/api/analytics/devices/${testDeviceId}`);
      expect(response.status).toBe(200);
      expect(response.data.data).toBeDefined();
      expect(response.data.data.deviceId).toBe(testDeviceId);
    });

    test('should get dashboard analytics successfully', async () => {
      const response = await axios.get(`${BASE_URL}/api/analytics/dashboard`, {
        params: { userId: testUserId }
      });
      expect(response.status).toBe(200);
      expect(response.data.data).toBeDefined();
      expect(response.data.data.userId).toBe(testUserId);
    });

    test('should get energy consumption analytics successfully', async () => {
      const response = await axios.get(`${BASE_URL}/api/analytics/energy-consumption`, {
        params: { userId: testUserId }
      });
      expect(response.status).toBe(200);
      expect(response.data.data).toBeDefined();
      expect(response.data.data.userId).toBe(testUserId);
    });

    test('should get security analytics successfully', async () => {
      const response = await axios.get(`${BASE_URL}/api/analytics/security`, {
        params: { userId: testUserId }
      });
      expect(response.status).toBe(200);
      expect(response.data.data).toBeDefined();
      expect(response.data.data.userId).toBe(testUserId);
    });
  });

  describe('Error Handling', () => {
    test('should handle invalid user registration gracefully', async () => {
      const invalidData = {
        email: 'invalid-email',
        password: '123' // Too short
      };

      try {
        await axios.post(`${BASE_URL}/api/users/register`, invalidData);
        fail('Should have thrown an error');
      } catch (error) {
        expect(error.response.status).toBe(400);
        expect(error.response.data.error).toBeDefined();
      }
    });

    test('should handle invalid device ID gracefully', async () => {
      try {
        await axios.get(`${BASE_URL}/api/devices/invalid-device-id`);
        fail('Should have thrown an error');
      } catch (error) {
        expect(error.response.status).toBe(404);
        expect(error.response.data.error).toBeDefined();
      }
    });

    test('should handle invalid sensor data gracefully', async () => {
      const invalidData = {
        deviceId: 'invalid-device',
        sensorType: 'temperature',
        value: 'not-a-number'
      };

      try {
        await axios.post(`${BASE_URL}/api/ingestion/sensor-data`, invalidData);
        fail('Should have thrown an error');
      } catch (error) {
        expect(error.response.status).toBe(400);
        expect(error.response.data.error).toBeDefined();
      }
    });
  });

  describe('Performance Tests', () => {
    test('should handle concurrent requests efficiently', async () => {
      const concurrentRequests = 10;
      const promises = [];

      for (let i = 0; i < concurrentRequests; i++) {
        promises.push(
          axios.get(`${BASE_URL}/health`).catch(error => error)
        );
      }

      const startTime = Date.now();
      const results = await Promise.all(promises);
      const endTime = Date.now();

      const successfulRequests = results.filter(result => result.status === 200).length;
      const totalTime = endTime - startTime;

      expect(successfulRequests).toBe(concurrentRequests);
      expect(totalTime).toBeLessThan(5000); // Should complete within 5 seconds
    });

    test('should respond to health checks within acceptable time', async () => {
      const startTime = Date.now();
      const response = await axios.get(`${BASE_URL}/health`);
      const endTime = Date.now();

      const responseTime = endTime - startTime;
      expect(response.status).toBe(200);
      expect(responseTime).toBeLessThan(1000); // Should respond within 1 second
    });
  });
}); 