// Company Hierarchy Business Logic
// Implemented by: Agent 1 (Foundation)

const db = require('../config/db');
const { v4: uuidv4 } = require('uuid');

// Get all companies
async function getAllCompanies() {
    const result = await db.query(`
    SELECT id, name, rfc, legal_name, company_level, level_name,
           parent_company_id, path, bank_accounts, active, created_at
    FROM companies
    WHERE active = true
    ORDER BY company_level, name
  `);
    return result.rows;
}

// Build complete company tree
async function buildTree() {
    const companies = await getAllCompanies();
    const companyMap = {};
    const rootCompanies = [];

    // Create map
    companies.forEach(company => {
        companyMap[company.id] = {
            company,
            children: []
        };
    });

    // Build tree
    companies.forEach(company => {
        if (company.parent_company_id === null) {
            rootCompanies.push(companyMap[company.id]);
        } else if (companyMap[company.parent_company_id]) {
            companyMap[company.parent_company_id].children.push(companyMap[company.id]);
        }
    });

    return rootCompanies;
}

// Create new company
async function createCompany(data) {
    const { name, rfc, legalName, level, levelName, parentId, bankAccounts } = data;

    // Validate parent exists if provided
    if (parentId) {
        const parentResult = await db.query(
            'SELECT id, company_level, path FROM companies WHERE id = $1',
            [parentId]
        );

        if (parentResult.rows.length === 0) {
            throw new Error('Parent company not found');
        }

        const parent = parentResult.rows[0];

        // Validate level is parent + 1
        if (level !== parent.company_level + 1) {
            throw new Error(`Level must be ${parent.company_level + 1} for this parent`);
        }
    } else if (level !== 0) {
        throw new Error('Only level 0 companies can have no parent');
    }

    const id = uuidv4();
    const path = parentId
        ? (await db.query('SELECT path FROM companies WHERE id = $1', [parentId])).rows[0].path + '/' + id
        : '/' + id;

    const result = await db.query(
        `INSERT INTO companies
     (id, name, rfc, legal_name, company_level, level_name, parent_company_id, path, bank_accounts)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
        [id, name, rfc, legalName, level, levelName, parentId, path, JSON.stringify(bankAccounts || [])]
    );

    return result.rows[0];
}

// Get company by ID
async function getCompanyById(id) {
    const result = await db.query(
        'SELECT * FROM companies WHERE id = $1',
        [id]
    );

    if (result.rows.length === 0) {
        throw new Error('Company not found');
    }

    return result.rows[0];
}

// Get all ancestors of a company
async function getAncestors(companyId) {
    const result = await db.query(
        `SELECT c.id, c.name, c.company_level as level, h.depth
     FROM company_hierarchy h
     JOIN companies c ON h.ancestor_id = c.id
     WHERE h.company_id = $1 AND h.depth > 0
     ORDER BY h.depth DESC`,
        [companyId]
    );

    return result.rows;
}

// Get all descendants of a company
async function getDescendants(companyId, maxDepth = null) {
    const company = await getCompanyById(companyId);

    let query = `
    SELECT * FROM companies
    WHERE path LIKE $1 AND id != $2
  `;

    const params = [company.path + '%', companyId];

    if (maxDepth !== null) {
        query += ` AND company_level <= $3`;
        params.push(company.company_level + maxDepth);
    }

    query += ` ORDER BY company_level, name`;

    const result = await db.query(query, params);
    return result.rows;
}

// Move company to new parent
async function moveCompany(companyId, newParentId) {
    const client = await db.getClient();

    try {
        await client.query('BEGIN');

        // Get company and new parent
        const companyResult = await client.query(
            'SELECT * FROM companies WHERE id = $1',
            [companyId]
        );

        if (companyResult.rows.length === 0) {
            throw new Error('Company not found');
        }

        const company = companyResult.rows[0];

        // Validate no circular reference
        if (newParentId) {
            await validateNoCircular(companyId, newParentId, client);

            const parentResult = await client.query(
                'SELECT id, company_level, path FROM companies WHERE id = $1',
                [newParentId]
            );

            if (parentResult.rows.length === 0) {
                throw new Error('New parent company not found');
            }

            const newParent = parentResult.rows[0];
            const newLevel = newParent.company_level + 1;
            const newPath = newParent.path + '/' + companyId;

            // Update company
            await client.query(
                `UPDATE companies
         SET parent_company_id = $1, company_level = $2, path = $3, updated_at = CURRENT_TIMESTAMP
         WHERE id = $4`,
                [newParentId, newLevel, newPath, companyId]
            );

            // Update all descendants' paths and levels
            const descendants = await client.query(
                `SELECT id, path FROM companies WHERE path LIKE $1 AND id != $2`,
                [company.path + '%', companyId]
            );

            for (const desc of descendants.rows) {
                const oldPath = desc.path;
                const updatedPath = oldPath.replace(company.path, newPath);
                const levelDiff = (updatedPath.match(/\//g) || []).length - (oldPath.match(/\//g) || []).length;

                await client.query(
                    `UPDATE companies
           SET path = $1, company_level = company_level + $2
           WHERE id = $3`,
                    [updatedPath, levelDiff, desc.id]
                );
            }
        } else {
            // Moving to root (level 0)
            const newPath = '/' + companyId;

            await client.query(
                `UPDATE companies
         SET parent_company_id = NULL, company_level = 0, path = $1, updated_at = CURRENT_TIMESTAMP
         WHERE id = $2`,
                [newPath, companyId]
            );
        }

        await client.query('COMMIT');

        return await getCompanyById(companyId);

    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
}

// Validate no circular reference
async function validateNoCircular(companyId, newParentId, client = db) {
    const result = await client.query(
        `SELECT 1 FROM company_hierarchy
     WHERE company_id = $1 AND ancestor_id = $2`,
        [newParentId, companyId]
    );

    if (result.rows.length > 0) {
        throw new Error('Cannot move company to its own descendant (circular reference)');
    }
}

module.exports = {
    getAllCompanies,
    buildTree,
    createCompany,
    getCompanyById,
    getAncestors,
    getDescendants,
    moveCompany,
    validateNoCircular
};
