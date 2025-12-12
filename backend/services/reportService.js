// Consolidated Reports Service
// Implemented by: Agent 5 (Disbursements + Reports)

const db = require('../config/db');

/**
 * Cash flow waterfall report by hierarchy level
 * @param {string} startDate - Start date
 * @param {string} endDate - End date
 * @returns {object} Waterfall report
 */
async function cashFlowWaterfall(startDate, endDate) {
    const result = await db.query(`
    SELECT
      c.company_level as level,
      c.level_name,
      COALESCE(SUM(CASE WHEN t.target_company_id IN (SELECT id FROM companies WHERE company_level = c.company_level) THEN t.amount ELSE 0 END), 0) as inflow,
      COALESCE(SUM(CASE WHEN t.source_company_id IN (SELECT id FROM companies WHERE company_level = c.company_level) THEN t.amount ELSE 0 END), 0) as outflow
    FROM (SELECT DISTINCT company_level, level_name FROM companies) c
    LEFT JOIN intercompany_transfers t ON t.transfer_date BETWEEN $1 AND $2
    GROUP BY c.company_level, c.level_name
    ORDER BY c.company_level
  `, [startDate, endDate]);

    const levels = result.rows.map(row => ({
        level: row.level,
        levelName: row.level_name,
        inflow: parseFloat(row.inflow),
        outflow: parseFloat(row.outflow),
        balance: parseFloat(row.inflow) - parseFloat(row.outflow)
    }));

    return {
        period: `${startDate} to ${endDate}`,
        levels
    };
}

/**
 * Balance by hierarchy level
 * @returns {object} Levels balance
 */
async function levelsBalance() {
    const result = await db.query(`
    SELECT
      c.company_level as level,
      COUNT(c.id) as companies,
      COALESCE(SUM(inflows.amount), 0) - COALESCE(SUM(outflows.amount), 0) as total_balance
    FROM companies c
    LEFT JOIN (
      SELECT target_company_id, SUM(amount) as amount
      FROM intercompany_transfers
      GROUP BY target_company_id
    ) inflows ON c.id = inflows.target_company_id
    LEFT JOIN (
      SELECT source_company_id, SUM(amount) as amount
      FROM intercompany_transfers
      GROUP BY source_company_id
    ) outflows ON c.id = outflows.source_company_id
    WHERE c.active = true
    GROUP BY c.company_level
    ORDER BY c.company_level
  `);

    const levels = result.rows.map(row => ({
        level: row.level,
        companies: parseInt(row.companies),
        totalBalance: parseFloat(row.total_balance)
    }));

    return { levels };
}

/**
 * Inter-company summary report
 * @param {string} startDate - Start date
 * @param {string} endDate - End date
 * @returns {object} Summary report
 */
async function intercompanySummary(startDate, endDate) {
    // Invoices summary
    const invoicesResult = await db.query(`
    SELECT
      payment_status,
      COUNT(*) as count,
      SUM(amount) as total
    FROM intercompany_invoices
    WHERE invoice_date BETWEEN $1 AND $2
    GROUP BY payment_status
  `, [startDate, endDate]);

    // Transfers summary
    const transfersResult = await db.query(`
    SELECT
      COUNT(*) as count,
      SUM(amount) as total,
      SUM(commission) as total_commission
    FROM intercompany_transfers
    WHERE transfer_date BETWEEN $1 AND $2
  `, [startDate, endDate]);

    return {
        period: `${startDate} to ${endDate}`,
        invoices: invoicesResult.rows,
        transfers: transfersResult.rows[0] || { count: 0, total: 0, total_commission: 0 }
    };
}

/**
 * Reconciliation status for all companies
 * @returns {Array} Array of company statuses
 */
async function reconciliationStatus() {
    const result = await db.query(`
    SELECT
      c.id as company_id,
      c.name as company_name,
      COUNT(CASE WHEN bd.matched = false THEN 1 END) as pending_deposits,
      COUNT(CASE WHEN bd.matched = true THEN 1 END) as matched_deposits,
      MAX(bs.end_date) as last_statement
    FROM companies c
    LEFT JOIN bank_statements bs ON c.id = bs.company_id AND bs.processed = true
    LEFT JOIN bank_deposits bd ON bs.id = bd.statement_id
    WHERE c.active = true
    GROUP BY c.id, c.name
    ORDER BY c.company_level, c.name
  `);

    return result.rows.map(row => ({
        companyId: row.company_id,
        companyName: row.company_name,
        pendingDeposits: parseInt(row.pending_deposits),
        matchedDeposits: parseInt(row.matched_deposits),
        lastStatement: row.last_statement
    }));
}

module.exports = {
    cashFlowWaterfall,
    levelsBalance,
    intercompanySummary,
    reconciliationStatus
};
