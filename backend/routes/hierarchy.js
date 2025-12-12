// Company Hierarchy Routes
// Implemented by: Agent 1 (Foundation)

const express = require('express');
const hierarchyService = require('../services/hierarchyService');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

// GET /api/hierarchy/companies - Get all companies (flat list)
router.get('/companies', authenticateToken, async (req, res) => {
    try {
        const companies = await hierarchyService.getAllCompanies();
        res.json(companies);
    } catch (error) {
        console.error('Get all companies error:', error);
        res.status(500).json({ error: 'Failed to get companies' });
    }
});

// GET /api/hierarchy/companies/tree - Get complete company tree
router.get('/companies/tree', authenticateToken, async (req, res) => {
    try {
        const tree = await hierarchyService.buildTree();
        res.json(tree);
    } catch (error) {
        console.error('Get tree error:', error);
        res.status(500).json({ error: 'Failed to get company tree' });
    }
});

// POST /api/hierarchy/companies - Create new company
router.post('/companies', authenticateToken, authorizeRoles('admin', 'treasury'), async (req, res) => {
    try {
        const { name, rfc, legalName, level, levelName, parentId, bankAccounts } = req.body;

        // Validation
        if (!name || !rfc || !legalName || level === undefined || !levelName) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        const company = await hierarchyService.createCompany({
            name,
            rfc,
            legalName,
            level,
            levelName,
            parentId: parentId || null,
            bankAccounts
        });

        res.status(201).json(company);

    } catch (error) {
        console.error('Create company error:', error);

        if (error.message.includes('not found') || error.message.includes('Level must be')) {
            return res.status(400).json({ error: error.message });
        }

        if (error.code === '23505') { // Unique constraint violation
            return res.status(409).json({ error: 'RFC already exists' });
        }

        res.status(500).json({ error: 'Failed to create company' });
    }
});

// GET /api/hierarchy/companies/:id - Get company by ID
router.get('/companies/:id', authenticateToken, async (req, res) => {
    try {
        const company = await hierarchyService.getCompanyById(req.params.id);
        res.json(company);
    } catch (error) {
        console.error('Get company error:', error);

        if (error.message === 'Company not found') {
            return res.status(404).json({ error: 'Company not found' });
        }

        res.status(500).json({ error: 'Failed to get company' });
    }
});

// GET /api/hierarchy/companies/:id/ancestors - Get ancestors
router.get('/companies/:id/ancestors', authenticateToken, async (req, res) => {
    try {
        const ancestors = await hierarchyService.getAncestors(req.params.id);
        res.json(ancestors);
    } catch (error) {
        console.error('Get ancestors error:', error);
        res.status(500).json({ error: 'Failed to get ancestors' });
    }
});

// GET /api/hierarchy/companies/:id/descendants - Get descendants
router.get('/companies/:id/descendants', authenticateToken, async (req, res) => {
    try {
        const maxDepth = req.query.maxDepth ? parseInt(req.query.maxDepth) : null;
        const descendants = await hierarchyService.getDescendants(req.params.id, maxDepth);
        res.json(descendants);
    } catch (error) {
        console.error('Get descendants error:', error);
        res.status(500).json({ error: 'Failed to get descendants' });
    }
});

// PUT /api/hierarchy/companies/:id/move - Move company to new parent
router.put('/companies/:id/move', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const { newParentId } = req.body;

        const company = await hierarchyService.moveCompany(req.params.id, newParentId || null);
        res.json(company);

    } catch (error) {
        console.error('Move company error:', error);

        if (error.message.includes('circular reference')) {
            return res.status(409).json({ error: error.message });
        }

        if (error.message.includes('not found')) {
            return res.status(404).json({ error: error.message });
        }

        res.status(500).json({ error: 'Failed to move company' });
    }
});

module.exports = router;
