-- SenseHome Solutions Database Initialization Script
-- This script creates all necessary databases and tables for the microservices

-- Create databases for different services
CREATE DATABASE sensehome_users;
CREATE DATABASE sensehome_devices;
CREATE DATABASE sensehome_ingestion;
CREATE DATABASE sensehome_analytics;

-- Connect to users database
\c sensehome_users;

-- Create users table schema
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create user sessions table
CREATE TABLE IF NOT EXISTS user_sessions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    session_token VARCHAR(255) UNIQUE NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_used_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create password reset tokens table
CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token VARCHAR(255) UNIQUE NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    used_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create user preferences table
CREATE TABLE IF NOT EXISTS user_preferences (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    preference_key VARCHAR(100) NOT NULL,
    preference_value TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, preference_key)
);

-- Create indexes for users database
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_created_at ON users(created_at);
CREATE INDEX idx_user_sessions_user_id ON user_sessions(user_id);
CREATE INDEX idx_user_sessions_token ON user_sessions(session_token);
CREATE INDEX idx_user_sessions_expires_at ON user_sessions(expires_at);

-- Connect to devices database
\c sensehome_devices;

-- Create devices table schema
CREATE TABLE IF NOT EXISTS devices (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL,
    device_type VARCHAR(100) NOT NULL,
    device_name VARCHAR(255) NOT NULL,
    device_id VARCHAR(255) UNIQUE NOT NULL,
    api_key VARCHAR(255) UNIQUE NOT NULL,
    status VARCHAR(50) DEFAULT 'active',
    location VARCHAR(255),
    firmware_version VARCHAR(100),
    last_seen_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create device configurations table
CREATE TABLE IF NOT EXISTS device_configurations (
    id SERIAL PRIMARY KEY,
    device_id INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
    config_key VARCHAR(100) NOT NULL,
    config_value TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(device_id, config_key)
);

-- Create device relationships table
CREATE TABLE IF NOT EXISTS device_relationships (
    id SERIAL PRIMARY KEY,
    parent_device_id INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
    child_device_id INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
    relationship_type VARCHAR(100) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(parent_device_id, child_device_id)
);

-- Create device logs table
CREATE TABLE IF NOT EXISTS device_logs (
    id SERIAL PRIMARY KEY,
    device_id INTEGER NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
    log_level VARCHAR(20) NOT NULL,
    message TEXT NOT NULL,
    metadata JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for devices database
CREATE INDEX idx_devices_user_id ON devices(user_id);
CREATE INDEX idx_devices_device_id ON devices(device_id);
CREATE INDEX idx_devices_api_key ON devices(api_key);
CREATE INDEX idx_devices_status ON devices(status);
CREATE INDEX idx_devices_type ON devices(device_type);
CREATE INDEX idx_device_configs_device_id ON device_configurations(device_id);
CREATE INDEX idx_device_logs_device_id ON device_logs(device_id);
CREATE INDEX idx_device_logs_created_at ON device_logs(created_at);

-- Connect to ingestion database
\c sensehome_ingestion;

-- Create sensor data tables
CREATE TABLE IF NOT EXISTS sensor_data (
    id SERIAL PRIMARY KEY,
    device_id VARCHAR(255) NOT NULL,
    sensor_type VARCHAR(100) NOT NULL,
    value DECIMAL(10,4) NOT NULL,
    unit VARCHAR(50),
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    metadata JSONB
);

-- Create batch processing tables
CREATE TABLE IF NOT EXISTS batch_processing (
    id SERIAL PRIMARY KEY,
    batch_id VARCHAR(255) UNIQUE NOT NULL,
    device_id VARCHAR(255) NOT NULL,
    total_readings INTEGER NOT NULL,
    processed_readings INTEGER DEFAULT 0,
    status VARCHAR(50) DEFAULT 'processing',
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP,
    error_message TEXT
);

-- Create data validation tables
CREATE TABLE IF NOT EXISTS data_validation (
    id SERIAL PRIMARY KEY,
    device_id VARCHAR(255) NOT NULL,
    sensor_type VARCHAR(100) NOT NULL,
    validation_rule VARCHAR(100) NOT NULL,
    is_valid BOOLEAN NOT NULL,
    error_details TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create data archiving table
CREATE TABLE IF NOT EXISTS data_archives (
    id SERIAL PRIMARY KEY,
    archive_date DATE NOT NULL,
    device_id VARCHAR(255) NOT NULL,
    sensor_type VARCHAR(100) NOT NULL,
    record_count INTEGER NOT NULL,
    archive_path VARCHAR(500),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for ingestion database
CREATE INDEX idx_sensor_data_device_id ON sensor_data(device_id);
CREATE INDEX idx_sensor_data_sensor_type ON sensor_data(sensor_type);
CREATE INDEX idx_sensor_data_timestamp ON sensor_data(timestamp);
CREATE INDEX idx_sensor_data_device_timestamp ON sensor_data(device_id, timestamp);
CREATE INDEX idx_batch_processing_batch_id ON batch_processing(batch_id);
CREATE INDEX idx_batch_processing_device_id ON batch_processing(device_id);
CREATE INDEX idx_batch_processing_status ON batch_processing(status);

-- Connect to analytics database
\c sensehome_analytics;

-- Create analytics tables
CREATE TABLE IF NOT EXISTS device_analytics (
    id SERIAL PRIMARY KEY,
    device_id VARCHAR(255) NOT NULL,
    metric_name VARCHAR(100) NOT NULL,
    metric_value DECIMAL(10,4) NOT NULL,
    period_start TIMESTAMP NOT NULL,
    period_end TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create dashboard metrics table
CREATE TABLE IF NOT EXISTS dashboard_metrics (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL,
    metric_type VARCHAR(100) NOT NULL,
    metric_value DECIMAL(10,4) NOT NULL,
    period VARCHAR(20) NOT NULL,
    calculated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create energy consumption analytics table
CREATE TABLE IF NOT EXISTS energy_analytics (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL,
    device_id VARCHAR(255),
    date DATE NOT NULL,
    total_energy DECIMAL(10,4) NOT NULL,
    avg_power DECIMAL(10,4),
    peak_power DECIMAL(10,4),
    cost_estimate DECIMAL(10,2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create security analytics tables
CREATE TABLE IF NOT EXISTS security_analytics (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL,
    device_id VARCHAR(255) NOT NULL,
    event_type VARCHAR(100) NOT NULL,
    event_count INTEGER NOT NULL,
    severity VARCHAR(20) NOT NULL,
    period_start TIMESTAMP NOT NULL,
    period_end TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create predictive analytics storage
CREATE TABLE IF NOT EXISTS predictive_analytics (
    id SERIAL PRIMARY KEY,
    device_id VARCHAR(255) NOT NULL,
    sensor_type VARCHAR(100) NOT NULL,
    prediction_horizon INTEGER NOT NULL,
    predicted_value DECIMAL(10,4) NOT NULL,
    confidence DECIMAL(3,2) NOT NULL,
    prediction_timestamp TIMESTAMP NOT NULL,
    model_version VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for analytics database
CREATE INDEX idx_device_analytics_device_id ON device_analytics(device_id);
CREATE INDEX idx_device_analytics_metric_name ON device_analytics(metric_name);
CREATE INDEX idx_device_analytics_period ON device_analytics(period_start, period_end);
CREATE INDEX idx_dashboard_metrics_user_id ON dashboard_metrics(user_id);
CREATE INDEX idx_dashboard_metrics_type_period ON dashboard_metrics(metric_type, period);
CREATE INDEX idx_energy_analytics_user_date ON energy_analytics(user_id, date);
CREATE INDEX idx_security_analytics_user_device ON security_analytics(user_id, device_id);
CREATE INDEX idx_predictive_analytics_device_sensor ON predictive_analytics(device_id, sensor_type);

-- Create database users and permissions
-- Note: In production, these should be created with proper security
-- CREATE USER sensehome_user WITH PASSWORD 'secure_password';
-- GRANT ALL PRIVILEGES ON DATABASE sensehome_users TO sensehome_user;
-- GRANT ALL PRIVILEGES ON DATABASE sensehome_devices TO sensehome_user;
-- GRANT ALL PRIVILEGES ON DATABASE sensehome_ingestion TO sensehome_user;
-- GRANT ALL PRIVILEGES ON DATABASE sensehome_analytics TO sensehome_user;

-- Create database backup strategies
-- Note: In production, implement automated backup procedures
-- - Daily full backups
-- - Hourly incremental backups
-- - Point-in-time recovery capability
-- - Cross-region backup replication

-- Insert sample data for testing (optional)
-- INSERT INTO users (email, password_hash, first_name, last_name) VALUES 
-- ('test@example.com', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj3bp.gSkmvG', 'Test', 'User');

-- INSERT INTO devices (user_id, device_type, device_name, device_id, api_key) VALUES 
-- (1, 'thermostat', 'Living Room Thermostat', 'TH001', 'ak_test_123456789');

-- INSERT INTO sensor_data (device_id, sensor_type, value, unit) VALUES 
-- ('TH001', 'temperature', 22.5, 'Celsius'); 