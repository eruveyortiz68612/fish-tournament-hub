// Inter-Company Invoice Routes
// Implemented by: Agent 2 (Invoicing)

const express = require('express');
const invoiceService = require('../services/invoiceService');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

// POST /api/invoices - Create new invoice
router.post('/', authenticateToken, authorizeRoles('admin', 'treasury', 'accountant'), async (req, res) => {
    try {
        const { billerCompanyId, billableCompanyId, amount, serviceDescription, invoiceDate, dueDate } = req.body;

        // Validation
        if (!billerCompanyId || !billableCompanyId || !amount || !serviceDescription || !invoiceDate || !dueDate) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        if (amount <= 0) {
            return res.status(400).json({ error: 'Amount must be greater than 0' });
        }

        if (new Date(dueDate) < new Date(invoiceDate)) {
            return res.status(400).json({ error: 'Due date must be after invoice date' });
        }

        const invoice = await invoiceService.generateInvoice({
            billerCompanyId,
            billableCompanyId,
            amount,
            serviceDescription,
            invoiceDate,
            dueDate
        });

        res.status(201).json(invoice);

    } catch (error) {
        console.error('Create invoice error:', error);

        if (error.message.includes('must be different') ||
            error.message.includes('parent and child')) {
            return res.status(400).json({ error: error.message });
        }

        if (error.message === 'Company not found') {
            return res.status(404).json({ error: 'Company not found' });
        }

        res.status(500).json({ error: 'Failed to create invoice' });
    }
});

// GET /api/invoices/:id - Get invoice by ID
router.get('/:id', authenticateToken, async (req, res) => {
    try {
        const invoice = await invoiceService.getInvoiceById(req.params.id);
        res.json(invoice);
    } catch (error) {
        console.error('Get invoice error:', error);

        if (error.message === 'Invoice not found') {
            return res.status(404).json({ error: 'Invoice not found' });
        }

        res.status(500).json({ error: 'Failed to get invoice' });
    }
});

// GET /api/invoices/company/:id/payable - Get payable invoices
router.get('/company/:id/payable', authenticateToken, async (req, res) => {
    try {
        const invoices = await invoiceService.getPayableByCompany(req.params.id);
        res.json(invoices);
    } catch (error) {
        console.error('Get payable error:', error);
        res.status(500).json({ error: 'Failed to get payable invoices' });
    }
});

// GET /api/invoices/company/:id/receivable - Get receivable invoices
router.get('/company/:id/receivable', authenticateToken, async (req, res) => {
    try {
        const invoices = await invoiceService.getReceivableByCompany(req.params.id);
        res.json(invoices);
    } catch (error) {
        console.error('Get receivable error:', error);
        res.status(500).json({ error: 'Failed to get receivable invoices' });
    }
});

// POST /api/invoices/:id/mark-paid - Mark invoice as paid
router.post('/:id/mark-paid', authenticateToken, authorizeRoles('admin', 'treasury', 'accountant'), async (req, res) => {
    try {
        const { paymentDate, relatedTransferId } = req.body;

        if (!paymentDate) {
            return res.status(400).json({ error: 'Payment date is required' });
        }

        const invoice = await invoiceService.markAsPaid(
            req.params.id,
            paymentDate,
            relatedTransferId || null
        );

        res.json(invoice);

    } catch (error) {
        console.error('Mark paid error:', error);

        if (error.message.includes('already paid') || error.message.includes('cancelled')) {
            return res.status(400).json({ error: error.message });
        }

        if (error.message === 'Invoice not found') {
            return res.status(404).json({ error: 'Invoice not found' });
        }

        res.status(500).json({ error: 'Failed to mark invoice as paid' });
    }
});

// GET /api/invoices/consolidated - Get consolidated report
router.get('/consolidated', authenticateToken, authorizeRoles('admin', 'treasury', 'auditor'), async (req, res) => {
    try {
        const report = await invoiceService.consolidatedReport();
        res.json(report);
    } catch (error) {
        console.error('Consolidated report error:', error);
        res.status(500).json({ error: 'Failed to generate report' });
    }
});

module.exports = router;
