// PostgreSQL Connection Pool
// Implemented by: Agent 1 (Foundation)

const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    max: 20, // Maximum number of clients in pool
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
});

// Error handling
pool.on('error', (err, client) => {
    console.error('Unexpected error on idle PostgreSQL client', err);
    process.exit(-1);
});

// Connection test
pool.on('connect', () => {
    console.log('✅ PostgreSQL connected');
});

// Query helper
const query = (text, params) => pool.query(text, params);

// Transaction helper
const getClient = () => pool.connect();

module.exports = {
    query,
    getClient,
    pool
};
