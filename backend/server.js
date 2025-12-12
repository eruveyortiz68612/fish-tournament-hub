// TREASURY HOLDING SYSTEM - Backend Server
// Express Application Entry Point
// Implemented by: Agent 1 (Foundation)

const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();

// Middleware
app.use(cors({
    origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
    credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static files (uploads)
app.use('/uploads', express.static('uploads'));

// Health check
app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        service: 'treasury-holding-backend'
    });
});

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/hierarchy', require('./routes/hierarchy'));
app.use('/api/invoices', require('./routes/invoices'));
app.use('/api/transfers', require('./routes/transfers'));
app.use('/api/reconciliation', require('./routes/reconciliation'));
app.use('/api/disbursements', require('./routes/disbursements'));
app.use('/api/reports', require('./routes/reports'));

// 404 handler
app.use((req, res) => {
    res.status(404).json({ error: 'Route not found' });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error('Error:', err.stack);
    res.status(err.status || 500).json({
        error: err.message || 'Internal server error',
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    });
});

// Start server
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
    console.log(`📊 Health check: http://localhost:${PORT}/health`);
    console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
});

module.exports = app;
