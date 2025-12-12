// Cascade Transfer Engine - Multi-Level Transfer Algorithm
// Implemented by: Agent 3 (Transfers & Cascade)
// This is the MOST COMPLEX module in the system

const db = require('../config/db');
const hierarchyService = require('../services/hierarchyService');
const transferService = require('../services/transferService');
const { v4: uuidv4 } = require('uuid');

// Commission rates by level (configurable)
const COMMISSION_RATES = {
    0: 0.03,   // 3% for level 0 (Factoradora)
    1: 0.01,   // 1% for level 1
    2: 0.005,  // 0.5% for level 2
    default: 0  // 0% for level 3+
};

/**
 * Execute cascade transfer through multiple levels
 * @param {string} sourceCompanyId - Starting company ID
 * @param {number} amount - Initial amount
 * @param {object} options - { targetLevel?, targetCompanyId? }
 * @returns {object} Cascade summary with all transfers
 */
async function executeCascade(sourceCompanyId, amount, options = {}) {
    const { targetLevel, targetCompanyId } = options;

    // Validate source company
    const sourceCompany = await hierarchyService.getCompanyById(sourceCompanyId);

    // Determine target company
    let targetCompany;

    if (targetCompanyId) {
        targetCompany = await hierarchyService.getCompanyById(targetCompanyId);

        // Validate target is descendant of source
        const descendants = await hierarchyService.getDescendants(sourceCompanyId);
        const isDescendant = descendants.some(d => d.id === targetCompanyId);

        if (!isDescendant) {
            throw new Error('Target company must be a descendant of source company');
        }
    } else if (targetLevel !== undefined) {
        // Find first company at target level in descendants
        const descendants = await hierarchyService.getDescendants(sourceCompanyId);
        targetCompany = descendants.find(d => d.company_level === targetLevel);

        if (!targetCompany) {
            throw new Error(`No company found at level ${targetLevel} in descendants`);
        }
    } else {
        throw new Error('Either targetLevel or targetCompanyId must be provided');
    }

    // Build cascade path
    const path = await buildCascadePath(sourceCompanyId, targetCompany.id);

    if (path.length < 2) {
        throw new Error('Cascade requires at least 2 companies (source and target)');
    }

    // Start database transaction
    const client = await db.getClient();

    try {
        await client.query('BEGIN');

        const chainId = uuidv4();
        const transfers = [];
        let currentAmount = amount;

        // Execute  each hop in the cascade
        for (let i = 0; i < path.length - 1; i++) {
            const fromCompany = path[i];
            const toCompany = path[i + 1];
            const hopNumber = i + 1;

            // Calculate commission for intermediate company
            let commission = 0;
            if (i > 0) { // No commission on first transfer from source
                commission = await calculateCommission(fromCompany.id, currentAmount);
            }

            const transferAmount = currentAmount - commission;

            // Validate minimum amount
            if (transferAmount <= 0) {
                throw new Error('Transfer amount exhausted by commissions');
            }

            // Record transfer
            const transfer = await client.query(
                `INSERT INTO intercompany_transfers
         (source_company_id, target_company_id, source_level, target_level,
          transfer_direction, amount, commission, transfer_date, chain_id, hop_number)
         VALUES ($1, $2, $3, $4, 'down', $5, $6, CURRENT_DATE, $7, $8)
         RETURNING *`,
                [
                    fromCompany.id,
                    toCompany.id,
                    fromCompany.company_level,
                    toCompany.company_level,
                    transferAmount,
                    commission,
                    chainId,
                    hopNumber
                ]
            );

            transfers.push({
                hopNumber,
                from: fromCompany.name,
                to: toCompany.name,
                amount: transferAmount,
                commission,
                transferId: transfer.rows[0].id
            });

            // Update current amount for next hop
            currentAmount = transferAmount;
        }

        await client.query('COMMIT');

        return {
            chainId,
            totalHops: transfers.length,
            initialAmount: amount,
            finalAmount: currentAmount,
            totalCommission: amount - currentAmount,
            transfers
        };

    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
}

/**
 * Build ordered path of companies from source to target
 * @param {string} sourceId - Source company ID
 * @param {string} targetId - Target company ID
 * @returns {Array} Ordered array of companies in path
 */
async function buildCascadePath(sourceId, targetId) {
    const sourceCompany = await hierarchyService.getCompanyById(sourceId);
    const targetCompany = await hierarchyService.getCompanyById(targetId);

    // Parse paths (format: /id1/id2/id3)
    const sourcePath = sourceCompany.path.split('/').filter(Boolean);
    const targetPath = targetCompany.path.split('/').filter(Boolean);

    // Ensure target is descendant of source
    if (!targetCompany.path.startsWith(sourceCompany.path)) {
        throw new Error('Target is not a descendant of source');
    }

    // Extract IDs from source to target
    const pathIds = targetPath.slice(sourcePath.length - 1);
    pathIds.unshift(sourceId);

    // Get company details for each ID in order
    const companies = [];
    for (const id of pathIds) {
        const company = await hierarchyService.getCompanyById(id);
        companies.push(company);
    }

    return companies;
}

/**
 * Calculate commission for a company based on its level
 * @param {string} companyId - Company ID
 * @param {number} amount - Transfer amount
 * @returns {number} Commission amount
 */
async function calculateCommission(companyId, amount) {
    const company = await hierarchyService.getCompanyById(companyId);

    const rate = COMMISSION_RATES[company.company_level] || COMMISSION_RATES.default;
    const commission = amount * rate;

    return Math.round(commission * 100) / 100; // Round to 2 decimals
}

module.exports = {
    executeCascade,
    buildCascadePath,
    calculateCommission,
    COMMISSION_RATES
};
