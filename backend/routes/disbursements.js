// Disbursement Routes
// Implemented by: Agent 5 (Disbursements + Reports)

const express = require('express');
const multer = require('multer');
const path = require('path');
const disbursementService = require('../services/disbursementService');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

// Configure Multer for confirmation file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'confirmation-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({
    storage,
    limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['.pdf', '.xlsx', '.jpg', '.png'];
        const ext = path.extname(file.originalname).toLowerCase();

        if (allowedTypes.includes(ext)) {
            cb(null, true);
        } else {
            cb(new Error('Invalid file type'));
        }
    }
});

// POST /api/disbursements - Create new disbursement
router.post('/', authenticateToken, authorizeRoles('admin', 'treasury'), async (req, res) => {
    try {
        const { payerCompanyId, employees, disbursementDate } = req.body;

        // Validation
        if (!payerCompanyId || !employees || !Array.isArray(employees) || employees.length === 0) {
            return res.status(400).json({ error: 'Invalid disbursement data' });
        }

        if (!disbursementDate) {
            return res.status(400).json({ error: 'Disbursement date is required' });
        }

        const disbursement = await disbursementService.createDisbursement({
            payerCompanyId,
            employees,
            disbursementDate
        });

        res.status(201).json(disbursement);

    } catch (error) {
        console.error('Create disbursement error:', error);

        if (error.message === 'Payer company not found') {
            return res.status(404).json({ error: error.message });
        }

        res.status(500).json({ error: 'Failed to create disbursement' });
    }
});

// GET /api/disbursements/:id - Get disbursement by ID
router.get('/:id', authenticateToken, async (req, res) => {
    try {
        const disbursement = await disbursementService.getDisbursementById(req.params.id);
        res.json(disbursement);
    } catch (error) {
        console.error('Get disbursement error:', error);

        if (error.message === 'Disbursement not found') {
            return res.status(404).json({ error: 'Disbursement not found' });
        }

        res.status(500).json({ error: 'Failed to get disbursement' });
    }
});

// GET /api/disbursements/company/:id - Get disbursements by company
router.get('/company/:id', authenticateToken, async (req, res) => {
    try {
        const { status, startDate, endDate } = req.query;

        const disbursements = await disbursementService.getDisbursementsByCompany(req.params.id, {
            status,
            startDate,
            endDate
        });

        res.json(disbursements);

    } catch (error) {
        console.error('Get disbursements error:', error);
        res.status(500).json({ error: 'Failed to get disbursements' });
    }
});

// GET /api/disbursements/pending - Get pending disbursements
router.get('/pending', authenticateToken, async (req, res) => {
    try {
        const { companyId } = req.query;

        if (!companyId) {
            return res.status(400).json({ error: 'Company ID is required' });
        }

        const disbursements = await disbursementService.getPendingDisbursements(companyId);
        res.json(disbursements);

    } catch (error) {
        console.error('Get pending error:', error);
        res.status(500).json({ error: 'Failed to get pending disbursements' });
    }
});

// POST /api/disbursements/:id/upload-confirmation - Upload confirmation file
router.post('/:id/upload-confirmation',
    authenticateToken,
    authorizeRoles('admin', 'treasury'),
    upload.single('file'),
    async (req, res) => {
        try {
            if (!req.file) {
                return res.status(400).json({ error: 'No file uploaded' });
            }

            const disbursement = await disbursementService.uploadConfirmation(
                req.params.id,
                req.file.path
            );

            res.json(disbursement);

        } catch (error) {
            console.error('Upload confirmation error:', error);

            if (error.message === 'Disbursement not found') {
                return res.status(404).json({ error: 'Disbursement not found' });
            }

            res.status(500).json({ error: 'Failed to upload confirmation' });
        }
    }
);

module.exports = router;
