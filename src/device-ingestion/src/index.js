const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const { Pool } = require("pg");
const Redis = require("redis");
const { Kafka } = require("kafkajs");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3003;

// Database connection pool
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl:
    process.env.NODE_ENV === "production"
      ? { rejectUnauthorized: false }
      : false,
});

// Redis client
const redis = Redis.createClient({
  url: process.env.REDIS_URL,
});

redis.on("error", (err) => console.log("Redis Client Error", err));
redis.on("connect", () => console.log("Connected to Redis"));

// Kafka client
const kafka = new Kafka({
  clientId: "device-ingestion-service",
  brokers: process.env.KAFKA_BROKERS
    ? process.env.KAFKA_BROKERS.split(",")
    : ["localhost:9092"],
});

const producer = kafka.producer();
const consumer = kafka.consumer({ groupId: "device-ingestion-group" });

// Connect to Redis and Kafka
(async () => {
  await redis.connect();
  await producer.connect();
  await consumer.connect();

  // Subscribe to analytics topic
  await consumer.subscribe({ topic: "analytics", fromBeginning: false });

  // Start consuming messages
  await consumer.run({
    eachMessage: async ({ topic, partition, message }) => {
      console.log("Received message:", {
        topic,
        partition,
        offset: message.offset,
        value: message.value.toString(),
      });
    },
  });
})();

// Basic middleware setup
app.use(helmet());
app.use(cors());
app.use(morgan("combined"));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check endpoint
app.get("/health", (req, res) => {
  res.status(200).json({
    status: "healthy",
    timestamp: new Date().toISOString(),
    service: "device-ingestion",
    version: "1.0.0",
  });
});

// Sensor data ingestion endpoint
app.post("/ingest", async (req, res) => {
  try {
    const { deviceId, sensorType, value, unit, timestamp } = req.body;

    // Validate sensor data
    if (!deviceId || !sensorType || value === undefined) {
      return res.status(400).json({
        error: "deviceId, sensorType, and value are required",
      });
    }

    if (typeof value !== "number" || isNaN(value)) {
      return res.status(400).json({ error: "Value must be a valid number" });
    }

    // Authenticate device (in production, verify API key)
    const deviceExists = await pool.query(
      "SELECT id FROM devices WHERE device_id = $1 AND status = $2",
      [deviceId, "active"]
    );

    if (deviceExists.rows.length === 0) {
      return res.status(401).json({ error: "Device not found or inactive" });
    }

    // Store data in database
    const sensorData = await pool.query(
      "INSERT INTO sensor_data (device_id, sensor_type, value, unit, timestamp) VALUES ($1, $2, $3, $4, $5) RETURNING *",
      [deviceId, sensorType, value, unit, timestamp || new Date()]
    );

    // Cache recent data in Redis
    const cacheKey = `sensor:${deviceId}:${sensorType}`;
    await redis.setEx(
      cacheKey,
      300,
      JSON.stringify({
        value,
        unit,
        timestamp: sensorData.rows[0].timestamp,
        deviceId,
      })
    );

    // Send to Kafka for analytics processing
    await producer.send({
      topic: "analytics",
      messages: [
        {
          key: deviceId,
          value: JSON.stringify({
            type: "sensor_data",
            deviceId,
            sensorType,
            value,
            unit,
            timestamp: sensorData.rows[0].timestamp,
            ingestedAt: new Date().toISOString(),
          }),
        },
      ],
    });

    res.status(200).json({
      message: "Sensor data ingested successfully",
      data: sensorData.rows[0],
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Sensor data ingestion error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Batch data ingestion endpoint
app.post("/ingest/batch", async (req, res) => {
  try {
    const { deviceId, readings } = req.body;

    if (!deviceId || !Array.isArray(readings) || readings.length === 0) {
      return res.status(400).json({
        error: "deviceId and readings array are required",
      });
    }

    if (readings.length > 100) {
      return res.status(400).json({ error: "Maximum 100 readings per batch" });
    }

    // Authenticate device
    const deviceExists = await pool.query(
      "SELECT id FROM devices WHERE device_id = $1 AND status = $2",
      [deviceId, "active"]
    );

    if (deviceExists.rows.length === 0) {
      return res.status(401).json({ error: "Device not found or inactive" });
    }

    // Process batch readings
    const results = [];
    const kafkaMessages = [];

    for (const reading of readings) {
      const { sensorType, value, unit, timestamp } = reading;

      if (!sensorType || value === undefined || typeof value !== "number") {
        continue; // Skip invalid readings
      }

      try {
        // Store in database
        const sensorData = await pool.query(
          "INSERT INTO sensor_data (device_id, sensor_type, value, unit, timestamp) VALUES ($1, $2, $3, $4, $5) RETURNING *",
          [deviceId, sensorType, value, unit, timestamp || new Date()]
        );

        results.push(sensorData.rows[0]);

        // Prepare Kafka message
        kafkaMessages.push({
          key: deviceId,
          value: JSON.stringify({
            type: "sensor_data",
            deviceId,
            sensorType,
            value,
            unit,
            timestamp: sensorData.rows[0].timestamp,
            ingestedAt: new Date().toISOString(),
          }),
        });
      } catch (error) {
        console.error("Error processing reading:", error);
      }
    }

    // Send batch to Kafka
    if (kafkaMessages.length > 0) {
      await producer.send({
        topic: "analytics",
        messages: kafkaMessages,
      });
    }

    res.status(200).json({
      message: "Batch data ingested successfully",
      processed: results.length,
      total: readings.length,
      results,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Batch ingestion error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Data query endpoint
app.get("/data", async (req, res) => {
  try {
    const {
      deviceId,
      sensorType,
      startTime,
      endTime,
      limit = 100,
      offset = 0,
    } = req.query;

    if (!deviceId) {
      return res.status(400).json({ error: "deviceId is required" });
    }

    // Build query
    let query = "SELECT * FROM sensor_data WHERE device_id = $1";
    let params = [deviceId];
    let paramCount = 1;

    if (sensorType) {
      paramCount++;
      query += ` AND sensor_type = $${paramCount}`;
      params.push(sensorType);
    }

    if (startTime) {
      paramCount++;
      query += ` AND timestamp >= $${paramCount}`;
      params.push(new Date(startTime));
    }

    if (endTime) {
      paramCount++;
      query += ` AND timestamp <= $${paramCount}`;
      params.push(new Date(endTime));
    }

    query += ` ORDER BY timestamp DESC LIMIT $${paramCount + 1} OFFSET $${
      paramCount + 2
    }`;
    params.push(parseInt(limit), parseInt(offset));

    // Execute query
    const data = await pool.query(query, params);

    // Get total count
    let countQuery = "SELECT COUNT(*) FROM sensor_data WHERE device_id = $1";
    let countParams = [deviceId];

    if (sensorType) {
      countQuery += " AND sensor_type = $2";
      countParams.push(sensorType);
    }

    if (startTime) {
      countParams.push(new Date(startTime));
      countQuery += ` AND timestamp >= $${countParams.length}`;
    }

    if (endTime) {
      countParams.push(new Date(endTime));
      countQuery += ` AND timestamp <= $${countParams.length}`;
    }

    const totalCount = await pool.query(countQuery, countParams);

    res.status(200).json({
      data: data.rows,
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset),
        total: parseInt(totalCount.rows[0].count),
      },
      filters: {
        deviceId,
        sensorType,
        startTime,
        endTime,
      },
    });
  } catch (error) {
    console.error("Data query error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Ingestion status endpoint
app.get("/status", async (req, res) => {
  try {
    // Check service health
    const dbHealth = await pool.query("SELECT 1");
    const redisHealth = await redis.ping();
    const kafkaHealth = await producer.send({
      topic: "health-check",
      messages: [{ key: "health", value: "ping" }],
    });

    // Get ingestion metrics
    const totalReadings = await pool.query("SELECT COUNT(*) FROM sensor_data");
    const todayReadings = await pool.query(
      "SELECT COUNT(*) FROM sensor_data WHERE DATE(timestamp) = CURRENT_DATE"
    );

    res.status(200).json({
      message: "Service status",
      status: "operational",
      timestamp: new Date().toISOString(),
      health: {
        database: dbHealth.rows.length > 0 ? "healthy" : "unhealthy",
        redis: redisHealth === "PONG" ? "healthy" : "unhealthy",
        kafka: kafkaHealth.length > 0 ? "healthy" : "unhealthy",
      },
      metrics: {
        totalReadings: parseInt(totalReadings.rows[0].count),
        todayReadings: parseInt(todayReadings.rows[0].count),
      },
    });
  } catch (error) {
    console.error("Status check error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    error: "Something went wrong!",
    message:
      process.env.NODE_ENV === "development"
        ? err.message
        : "Internal server error",
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`Device Ingestion Service running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV}`);
});

// Graceful shutdown
process.on("SIGTERM", async () => {
  console.log("SIGTERM received, shutting down gracefully");
  await pool.end();
  await redis.quit();
  await producer.disconnect();
  await consumer.disconnect();
  process.exit(0);
});

process.on("SIGINT", async () => {
  console.log("SIGINT received, shutting down gracefully");
  await pool.end();
  await redis.quit();
  await producer.disconnect();
  await consumer.disconnect();
  process.exit(0);
});

module.exports = app;
