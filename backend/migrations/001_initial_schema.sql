CREATE EXTENSION IF NOT EXISTS pg_trgm;
-- Migration 001: Initial Schema - Users
-- Treasury Holding System
-- Created: 2024-12-04

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users table
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL CHECK (role IN ('admin', 'treasury', 'accountant', 'auditor')),
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create index on email for faster lookups
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);

-- Insert default admin user (password: admin123)
-- Hash generated with bcrypt, 10 rounds
INSERT INTO users (email, password_hash, name, role) VALUES
('admin@treasury.com', '$2a$10$8K1p/a0dL3.LKdAOc/HM3e5vJ5X3Y9qzO8E8wY6yP5f6TqKxN8vVa', 'System Administrator', 'admin');

COMMENT ON TABLE users IS 'System users with role-based access';
COMMENT ON COLUMN users.role IS 'User role: admin, treasury, accountant, or auditor';
