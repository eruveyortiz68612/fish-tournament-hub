// Transfer Routes
// Implemented by: Agent 3 (Transfers & Cascade)

const express = require('express');
const transferService = require('../services/transferService');
const cascadeEngine = require('../utils/cascadeEngine');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

// POST /api/transfers - Create simple transfer
router.post('/', authenticateToken, authorizeRoles('admin', 'treasury'), async (req, res) => {
    try {
        const { sourceCompanyId, targetCompanyId, amount, transferDate, description } = req.body;

        // Validation
        if (!sourceCompanyId || !targetCompanyId || !amount) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        if (amount <= 0) {
            return res.status(400).json({ error: 'Amount must be greater than 0' });
        }

        const transfer = await transferService.recordTransfer({
            sourceCompanyId,
            targetCompanyId,
            amount,
            transferDate: transferDate || new Date().toISOString().split('T')[0],
            description
        });

        res.status(201).json(transfer);

    } catch (error) {
        console.error('Create transfer error:', error);

        if (error.message.includes('must be different')) {
            return res.status(400).json({ error: error.message });
        }

        if (error.message === 'Company not found') {
            return res.status(404).json({ error: 'Company not found' });
        }

        res.status(500).json({ error: 'Failed to create transfer' });
    }
});

// POST /api/transfers/cascade - Execute cascade transfer
router.post('/cascade', authenticateToken, authorizeRoles('admin', 'treasury'), async (req, res) => {
    try {
        const { sourceCompanyId, amount, targetLevel, targetCompanyId } = req.body;

        // Validation
        if (!sourceCompanyId || !amount) {
            return res.status(400).json({ error: 'Source company ID and amount are required' });
        }

        if (!targetLevel && !targetCompanyId) {
            return res.status(400).json({ error: 'Either targetLevel or targetCompanyId must be provided' });
        }

        if (amount <= 0) {
            return res.status(400).json({ error: 'Amount must be greater than 0' });
        }

        const result = await cascadeEngine.executeCascade(sourceCompanyId, amount, {
            targetLevel,
            targetCompanyId
        });

        res.status(201).json(result);

    } catch (error) {
        console.error('Cascade error:', error);

        if (error.message.includes('descendant') ||
            error.message.includes('not found') ||
            error.message.includes('exhausted')) {
            return res.status(400).json({ error: error.message });
        }

        res.status(500).json({ error: 'Failed to execute cascade' });
    }
});

// GET /api/transfers/chain/:chainId - Get all transfers in a chain
router.get('/chain/:chainId', authenticateToken, async (req, res) => {
    try {
        const transfers = await transferService.getChainById(req.params.chainId);

        // Calculate totals
        const totalAmount = transfers[0]?.amount || 0;
        const finalAmount = transfers[transfers.length - 1]?.amount || 0;
        const totalCommission = totalAmount - finalAmount;

        res.json({
            chainId: req.params.chainId,
            totalAmount,
            finalAmount,
            totalCommission,
            transfers
        });

    } catch (error) {
        console.error('Get chain error:', error);
        res.status(500).json({ error: 'Failed to get transfer chain' });
    }
});

// POST /api/transfers/:id/reconcile - Mark transfer as reconciled
router.post('/:id/reconcile', authenticateToken, authorizeRoles('admin', 'treasury'), async (req, res) => {
    try {
        const transfer = await transferService.reconcileTransfer(req.params.id);
        res.json(transfer);
    } catch (error) {
        console.error('Reconcile error:', error);

        if (error.message === 'Transfer not found') {
            return res.status(404).json({ error: 'Transfer not found' });
        }

        res.status(500).json({ error: 'Failed to reconcile transfer' });
    }
});

// GET /api/transfers/pending - Get pending reconciliation transfers
router.get('/pending', authenticateToken, async (req, res) => {
    try {
        const { companyId } = req.query;

        if (!companyId) {
            return res.status(400).json({ error: 'Company ID is required' });
        }

        const transfers = await transferService.getPendingReconciliation(companyId);
        res.json(transfers);

    } catch (error) {
        console.error('Get pending error:', error);
        res.status(500).json({ error: 'Failed to get pending transfers' });
    }
});

// GET /api/transfers - Get transfers by company
router.get('/', authenticateToken, async (req, res) => {
    try {
        const { companyId, startDate, endDate, reconciled } = req.query;

        if (!companyId) {
            return res.status(400).json({ error: 'Company ID is required' });
        }

        const transfers = await transferService.getTransfersByCompany(companyId, {
            startDate,
            endDate,
            reconciled: reconciled === 'true' ? true : reconciled === 'false' ? false : undefined
        });

        res.json(transfers);

    } catch (error) {
        console.error('Get transfers error:', error);
        res.status(500).json({ error: 'Failed to get transfers' });
    }
});

module.exports = router;
