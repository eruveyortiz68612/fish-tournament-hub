// Bank Reconciliation Routes
// Implemented by: Agent 4 (Reconciliation)

const express = require('express');
const multer = require('multer');
const path = require('path');
const matchingService = require('../services/matchingService');
const statementParser = require('../utils/statementParser');
const db = require('../config/db');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

// Configure Multer for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'statement-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({
    storage,
    limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024 }, // 10MB default
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['.xlsx', '.xls', '.csv'];
        const ext = path.extname(file.originalname).toLowerCase();

        if (allowedTypes.includes(ext)) {
            cb(null, true);
        } else {
            cb(new Error('Only Excel and CSV files are allowed'));
        }
    }
});

// POST /api/reconciliation/upload-statement - Upload bank statement
router.post('/upload-statement',
    authenticateToken,
    authorizeRoles('admin', 'treasury'),
    upload.single('file'),
    async (req, res) => {
        try {
            if (!req.file) {
                return res.status(400).json({ error: 'No file uploaded' });
            }

            const { companyId, bankName } = req.body;

            if (!companyId || !bankName) {
                return res.status(400).json({ error: 'Company ID and bank name are required' });
            }

            // Create statement record
            const result = await db.query(
                `INSERT INTO bank_statements
         (company_id, file_path, file_name, bank_name, account_number, start_date, end_date, processed)
         VALUES ($1, $2, $3, $4, $5, CURRENT_DATE, CURRENT_DATE, false)
         RETURNING *`,
                [
                    companyId,
                    req.file.path,
                    req.file.originalname,
                    bankName,
                    '' // Account number to be added in processing
                ]
            );

            const statement = result.rows[0];

            res.status(201).json({
                statementId: statement.id,
                fileName: statement.file_name,
                status: 'pending_processing'
            });

        } catch (error) {
            console.error('Upload statement error:', error);
            res.status(500).json({ error: 'Failed to upload statement' });
        }
    }
);

// POST /api/reconciliation/process/:statementId - Process uploaded statement
router.post('/process/:statementId',
    authenticateToken,
    authorizeRoles('admin', 'treasury'),
    async (req, res) => {
        try {
            // Get statement
            const statementResult = await db.query(
                'SELECT * FROM bank_statements WHERE id = $1',
                [req.params.statementId]
            );

            if (statementResult.rows.length === 0) {
                return res.status(404).json({ error: 'Statement not found' });
            }

            const statement = statementResult.rows[0];

            if (statement.processed) {
                return res.status(400).json({ error: 'Statement already processed' });
            }

            // Parse file
            const fileType = statementParser.detectFileType(statement.file_name);
            let deposits = [];

            if (fileType === 'excel') {
                deposits = await statementParser.parseExcel(statement.file_path);
            } else if (fileType === 'csv') {
                deposits = await statementParser.parseCSV(statement.file_path);
            } else {
                return res.status(400).json({ error: 'Unsupported file type' });
            }

            // Insert deposits
            for (const deposit of deposits) {
                await db.query(
                    `INSERT INTO bank_deposits
           (statement_id, company_id, deposit_date, amount, description, counterparty_name, is_intercompany)
           VALUES ($1, $2, $3, $4, $5, $6, false)`,
                    [
                        statement.id,
                        statement.company_id,
                        deposit.depositDate,
                        deposit.amount,
                        deposit.description,
                        deposit.counterpartyName
                    ]
                );
            }

            // Mark as processed
            await db.query(
                'UPDATE bank_statements SET processed = true WHERE id = $1',
                [statement.id]
            );

            res.json({
                statementId: statement.id,
                depositsExtracted: deposits.length,
                status: 'processed'
            });

        } catch (error) {
            console.error('Process statement error:', error);
            res.status(500).json({ error: 'Failed to process statement' });
        }
    }
);

// POST /api/reconciliation/auto-match - Run auto-matching
router.post('/auto-match',
    authenticateToken,
    authorizeRoles('admin', 'treasury'),
    async (req, res) => {
        try {
            const { statementId, threshold } = req.body;

            if (!statementId) {
                return res.status(400).json({ error: 'Statement ID is required' });
            }

            const result = await matchingService.autoMatch(statementId, threshold || 0.85);
            res.json(result);

        } catch (error) {
            console.error('Auto-match error:', error);
            res.status(500).json({ error: 'Failed to run auto-matching' });
        }
    }
);

// GET /api/reconciliation/status/:companyId - Get reconciliation status
router.get('/status/:companyId', authenticateToken, async (req, res) => {
    try {
        const pendingResult = await db.query(
            `SELECT COUNT(*) as count FROM bank_deposits
       WHERE company_id = $1 AND matched = false`,
            [req.params.companyId]
        );

        const matchedResult = await db.query(
            `SELECT COUNT(*) as count FROM bank_deposits
       WHERE company_id = $1 AND matched = true`,
            [req.params.companyId]
        );

        const lastStatementResult = await db.query(
            `SELECT MAX(end_date) as last_date FROM bank_statements
       WHERE company_id = $1 AND processed = true`,
            [req.params.companyId]
        );

        res.json({
            companyId: req.params.companyId,
            pendingDeposits: parseInt(pendingResult.rows[0].count),
            matchedDeposits: parseInt(matchedResult.rows[0].count),
            lastStatement: lastStatementResult.rows[0].last_date
        });

    } catch (error) {
        console.error('Get status error:', error);
        res.status(500).json({ error: 'Failed to get reconciliation status' });
    }
});

// GET /api/reconciliation/consolidated - Get consolidated reconciliation report
router.get('/consolidated',
    authenticateToken,
    authorizeRoles('admin', 'treasury', 'auditor'),
    async (req, res) => {
        try {
            const result = await db.query(`
        SELECT
          c.id,
          c.name,
          COUNT(CASE WHEN bd.matched = false THEN 1 END) as pending_deposits,
          COUNT(CASE WHEN bd.matched = true THEN 1 END) as matched_deposits,
          MAX(bs.end_date) as last_statement
        FROM companies c
        LEFT JOIN bank_statements bs ON c.id = bs.company_id AND bs.processed = true
        LEFT JOIN bank_deposits bd ON bs.id = bd.statement_id
        GROUP BY c.id, c.name
        ORDER BY c.company_level, c.name
      `);

            res.json(result.rows);

        } catch (error) {
            console.error('Consolidated report error:', error);
            res.status(500).json({ error: 'Failed to generate report' });
        }
    }
);

module.exports = router;
