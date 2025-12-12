// Reports Routes
// Implemented by: Agent 5 (Disbursements + Reports)

const express = require('express');
const reportService = require('../services/reportService');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

// GET /api/reports/cash-flow-waterfall - Cash flow waterfall by level
router.get('/cash-flow-waterfall',
    authenticateToken,
    authorizeRoles('admin', 'treasury', 'auditor'),
    async (req, res) => {
        try {
            const { startDate, endDate } = req.query;

            if (!startDate || !endDate) {
                return res.status(400).json({ error: 'Start date and end date are required' });
            }

            const report = await reportService.cashFlowWaterfall(startDate, endDate);
            res.json(report);

        } catch (error) {
            console.error('Cash flow waterfall error:', error);
            res.status(500).json({ error: 'Failed to generate cash flow waterfall report' });
        }
    }
);

// GET /api/reports/levels-balance - Balance by hierarchy level
router.get('/levels-balance',
    authenticateToken,
    authorizeRoles('admin', 'treasury', 'auditor'),
    async (req, res) => {
        try {
            const report = await reportService.levelsBalance();
            res.json(report);
        } catch (error) {
            console.error('Levels balance error:', error);
            res.status(500).json({ error: 'Failed to generate levels balance report' });
        }
    }
);

// GET /api/reports/intercompany-summary - Inter-company transactions summary
router.get('/intercompany-summary',
    authenticateToken,
    authorizeRoles('admin', 'treasury', 'auditor'),
    async (req, res) => {
        try {
            const { startDate, endDate } = req.query;

            if (!startDate || !endDate) {
                return res.status(400).json({ error: 'Start date and end date are required' });
            }

            const report = await reportService.intercompanySummary(startDate, endDate);
            res.json(report);

        } catch (error) {
            console.error('Intercompany summary error:', error);
            res.status(500).json({ error: 'Failed to generate intercompany summary' });
        }
    }
);

// GET /api/reports/reconciliation-status - Reconciliation status for all companies
router.get('/reconciliation-status',
    authenticateToken,
    authorizeRoles('admin', 'treasury', 'auditor'),
    async (req, res) => {
        try {
            const report = await reportService.reconciliationStatus();
            res.json(report);
        } catch (error) {
            console.error('Reconciliation status error:', error);
            res.status(500).json({ error: 'Failed to get reconciliation status' });
        }
    }
);

module.exports = router;
