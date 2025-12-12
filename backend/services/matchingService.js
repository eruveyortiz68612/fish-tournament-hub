// Bank Reconciliation Matching Service
// Implemented by: Agent 4 (Reconciliation)
// Auto-matching algorithm with FIXED scoring (no ML yet)

const db = require('../config/db');
const fuzzyMatcher = require('../utils/fuzzyMatcher');

// Scoring weights (FIXED - will be replaced by ML in v0.6+)
const WEIGHTS = {
    AMOUNT: 0.60,  // 60% weight
    DATE: 0.30,    // 30% weight
    NAME: 0.10     // 10% weight
};

/**
 * Auto-match deposits against vouchers (invoices + transfers)
 * @param {string} statementId - Statement ID
 * @param {number} threshold - Minimum score for auto-match (default 0.85)
 * @returns {object} Match results
 */
async function autoMatch(statementId, threshold = 0.85) {
    // Get all unmatched deposits from statement
    const depositsResult = await db.query(
        `SELECT * FROM bank_deposits
     WHERE statement_id = $1 AND matched = false`,
        [statementId]
    );

    const deposits = depositsResult.rows;

    if (deposits.length === 0) {
        return {
            totalDeposits: 0,
            autoMatched: 0,
            needsReview: 0,
            matches: []
        };
    }

    // Get potential vouchers (invoices + transfers)
    const vouchersResult = await db.query(`
    SELECT
      'invoice' as type,
      id as voucher_id,
      amount,
      invoice_date as date,
      billable_company_id as company_id
    FROM intercompany_invoices
    WHERE payment_status = 'pending'
    UNION ALL
    SELECT
      'transfer' as type,
      id as voucher_id,
      amount,
      transfer_date as date,
      target_company_id as company_id
    FROM intercompany_transfers
    WHERE reconciled = false
  `);

    const vouchers = vouchersResult.rows;
    const matches = [];
    let autoMatched = 0;
    let needsReview = 0;

    // Match each deposit
    for (const deposit of deposits) {
        let bestMatch = null;
        let bestScore = 0;

        // Score against all vouchers
        for (const voucher of vouchers) {
            const score = await calculateScore(deposit, voucher);

            if (score > bestScore) {
                bestScore = score;
                bestMatch = voucher;
            }
        }

        const matched = bestScore >= threshold;

        if (matched && bestMatch) {
            // Auto-match
            await performMatch(deposit.id, bestMatch.voucher_id, bestMatch.type, bestScore);
            autoMatched++;
        } else {
            needsReview++;
        }

        // Log decision for AI training
        await logDecisionForTraining(deposit, bestMatch, bestScore, matched);

        matches.push({
            depositId: deposit.id,
            voucherId: bestMatch?.voucher_id || null,
            voucherType: bestMatch?.type || null,
            confidence: bestScore,
            autoMatched: matched
        });
    }

    return {
        totalDeposits: deposits.length,
        autoMatched,
        needsReview,
        matches
    };
}

/**
 * Calculate match score between deposit and voucher
 * FIXED WEIGHTS (60% amount, 30% date, 10% name)
 * @param {object} deposit - Bank deposit
 * @param {object} voucher - Invoice or transfer
 * @returns {number} Score (0.0 to 1.0)
 */
async function calculateScore(deposit, voucher) {
    // Amount score (60% weight)
    const amountScore = calculateAmountScore(deposit.amount, voucher.amount);

    // Date score (30% weight)
    const dateScore = calculateDateScore(deposit.deposit_date, voucher.date);

    // Name score (10% weight)
    const nameScore = await calculateNameScore(deposit, voucher);

    // Weighted total
    const totalScore =
        (amountScore * WEIGHTS.AMOUNT) +
        (dateScore * WEIGHTS.DATE) +
        (nameScore * WEIGHTS.NAME);

    return Math.round(totalScore * 100) / 100; // Round to 2 decimals
}

/**
 * Calculate amount similarity score
 * @param {number} depositAmount - Deposit amount
 * @param {number} voucherAmount - Voucher amount
 * @returns {number} Score (0.0 to 1.0)
 */
function calculateAmountScore(depositAmount, voucherAmount) {
    if (depositAmount === voucherAmount) return 1.0;

    const diff = Math.abs(depositAmount - voucherAmount);
    const diffPercent = diff / voucherAmount;

    if (diffPercent < 0.01) return 0.50; // < 1% difference
    if (diffPercent < 0.05) return 0.30; // < 5% difference
    return 0.0;
}

/**
 * Calculate date proximity score
 * @param {Date} depositDate - Deposit date
 * @param {Date} voucherDate - Voucher date
 * @returns {number} Score (0.0 to 1.0)
 */
function calculateDateScore(depositDate, voucherDate) {
    const d1 = new Date(depositDate);
    const d2 = new Date(voucherDate);

    const diffDays = Math.abs((d1 - d2) / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 1.0;   // Same day
    if (diffDays <= 1) return 0.67;   // ±1 day
    if (diffDays <= 3) return 0.33;   // ±3 days
    return 0.0;
}

/**
 * Calculate name similarity score
 * @param {object} deposit - Deposit object
 * @param {object} voucher - Voucher object
 * @returns {number} Score (0.0 to 1.0)
 */
async function calculateNameScore(deposit, voucher) {
    if (!deposit.counterparty_name) return 0;

    // Get company name for voucher
    const companyResult = await db.query(
        'SELECT name, rfc FROM companies WHERE id = $1',
        [voucher.company_id]
    );

    if (companyResult.rows.length === 0) return 0;

    const company = companyResult.rows[0];

    // Try matching against both company name and RFC
    const nameScore = fuzzyMatcher.levenshteinSimilarity(
        deposit.counterparty_name,
        company.name
    );

    const rfcScore = fuzzyMatcher.levenshteinSimilarity(
        deposit.counterparty_name,
        company.rfc
    );

    return Math.max(nameScore, rfcScore);
}

/**
 * Perform the actual match (update deposit record)
 * @param {string} depositId - Deposit ID
 * @param {string} voucherId - Voucher ID
 * @param {string} voucherType - 'invoice' or 'transfer'
 * @param {number} confidence - Confidence score
 */
async function performMatch(depositId, voucherId, voucherType, confidence) {
    await db.query(
        `UPDATE bank_deposits
     SET matched = true,
         matched_voucher_id = $1,
         matched_voucher_type = $2,
         confidence = $3,
         matched_at = CURRENT_TIMESTAMP
     WHERE id = $4`,
        [voucherId, voucherType, confidence, depositId]
    );
}

/**
 * Manual match override by user
 * @param {string} depositId - Deposit ID
 * @param {string} voucherId - Voucher ID
 * @param {string} voucherType - 'invoice' or 'transfer'
 * @returns {object} Updated deposit
 */
async function manualMatch(depositId, voucherId, voucherType) {
    const result = await db.query(
        `UPDATE bank_deposits
     SET matched = true,
         matched_voucher_id = $1,
         matched_voucher_type = $2,
         confidence = 1.0,
         matched_at = CURRENT_TIMESTAMP
     WHERE id = $3
     RETURNING *`,
        [voucherId, voucherType, depositId]
    );

    // Log as human feedback for AI training
    await logDecisionForTraining(
        result.rows[0],
        { voucher_id: voucherId, type: voucherType },
        1.0,
        true,
        true // manual override
    );

    return result.rows[0];
}

/**
 * Log matching decision for AI training
 * @param {object} deposit - Deposit object
 * @param {object} voucher - Voucher object (or null)
 * @param {number} score - Match score
 * @param {boolean} autoMatched - Was it auto-matched?
 * @param {boolean} manual - Was it manual override?
 */
async function logDecisionForTraining(deposit, voucher, score, autoMatched, manual = false) {
    const inputFeatures = {
        deposit_amount: deposit.amount,
        voucher_amount: voucher?.amount || null,
        deposit_date: deposit.deposit_date,
        voucher_date: voucher?.date || null,
        counterparty_name: deposit.counterparty_name,
        company_id: voucher?.company_id || null
    };

    const modelPrediction = {
        score,
        autoMatched,
        threshold: 0.85
    };

    const humanFeedback = manual ? {
        override: true,
        matched: autoMatched
    } : null;

    await db.query(
        `INSERT INTO ai_training_data (agent_type, input_features, model_prediction, human_feedback)
     VALUES ($1, $2, $3, $4)`,
        [
            'matching',
            JSON.stringify(inputFeatures),
            JSON.stringify(modelPrediction),
            humanFeedback ? JSON.stringify(humanFeedback) : null
        ]
    );
}

module.exports = {
    autoMatch,
    calculateScore,
    manualMatch,
    logDecisionForTraining
};
