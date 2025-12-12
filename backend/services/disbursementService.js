// Employee Disbursements Business Logic
// Implemented by: Agent 5 (Disbursements + Reports)

const db = require('../config/db');
const { v4: uuidv4 } = require('uuid');

/**
 * Create new disbursement with items
 * @param {object} data - Disbursement data
 * @returns {object} Created disbursement with items
 */
async function createDisbursement(data) {
    const { payerCompanyId, employees, disbursementDate } = data;

    // Validate payer company exists
    const companyResult = await db.query(
        'SELECT id, name FROM companies WHERE id = $1',
        [payerCompanyId]
    );

    if (companyResult.rows.length === 0) {
        throw new Error('Payer company not found');
    }

    // Calculate total
    const totalAmount = employees.reduce((sum, emp) => sum + emp.amount, 0);
    const employeeCount = employees.length;

    const client = await db.getClient();

    try {
        await client.query('BEGIN');

        // Create disbursement
        const disbursementResult = await client.query(
            `INSERT INTO disbursements (payer_company_id, total_amount, employee_count, disbursement_date)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
            [payerCompanyId, totalAmount, employeeCount, disbursementDate]
        );

        const disbursement = disbursementResult.rows[0];

        // Create disbursement items
        const items = [];
        for (const emp of employees) {
            const itemResult = await client.query(
                `INSERT INTO disbursement_items (disbursement_id, employee_id, amount, concept)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
                [disbursement.id, emp.employeeId, emp.amount, emp.concept]
            );
            items.push(itemResult.rows[0]);
        }

        await client.query('COMMIT');

        return {
            ...disbursement,
            items
        };

    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
}

/**
 * Get disbursement by ID with items
 * @param {string} id - Disbursement ID
 * @returns {object} Disbursement with items
 */
async function getDisbursementById(id) {
    const disbursementResult = await db.query(
        `SELECT d.*, c.name as payer_company_name
     FROM disbursements d
     JOIN companies c ON d.payer_company_id = c.id
     WHERE d.id = $1`,
        [id]
    );

    if (disbursementResult.rows.length === 0) {
        throw new Error('Disbursement not found');
    }

    const disbursement = disbursementResult.rows[0];

    // Get items
    const itemsResult = await db.query(
        `SELECT di.*, e.name as employee_name, e.rfc
     FROM disbursement_items di
     JOIN employees e ON di.employee_id = e.id
     WHERE di.disbursement_id = $1`,
        [id]
    );

    return {
        ...disbursement,
        items: itemsResult.rows
    };
}

/**
 * Get disbursements by company
 * @param {string} payerCompanyId - Payer company ID
 * @param {object} options - Filter options
 * @returns {Array} Array of disbursements
 */
async function getDisbursementsByCompany(payerCompanyId, options = {}) {
    let query = `
    SELECT d.*, c.name as payer_company_name
    FROM disbursements d
    JOIN companies c ON d.payer_company_id = c.id
    WHERE d.payer_company_id = $1
  `;

    const params = [payerCompanyId];
    let paramIndex = 2;

    if (options.status) {
        query += ` AND d.status = $${paramIndex}`;
        params.push(options.status);
        paramIndex++;
    }

    if (options.startDate) {
        query += ` AND d.disbursement_date >= $${paramIndex}`;
        params.push(options.startDate);
        paramIndex++;
    }

    if (options.endDate) {
        query += ` AND d.disbursement_date <= $${paramIndex}`;
        params.push(options.endDate);
        paramIndex++;
    }

    query += ` ORDER BY d.disbursement_date DESC`;

    const result = await db.query(query, params);
    return result.rows;
}

/**
 * Upload confirmation file
 * @param {string} disbursementId - Disbursement ID
 * @param {string} filePath - Path to confirmation file
 * @returns {object} Updated disbursement
 */
async function uploadConfirmation(disbursementId, filePath) {
    const result = await db.query(
        `UPDATE disbursements
     SET confirmation_file = $1, status = 'confirmed', updated_at = CURRENT_TIMESTAMP
     WHERE id = $2
     RETURNING *`,
        [filePath, disbursementId]
    );

    if (result.rows.length === 0) {
        throw new Error('Disbursement not found');
    }

    return result.rows[0];
}

/**
 * Get pending disbursements
 * @param {string} payerCompanyId - Payer company ID
 * @returns {Array} Array of pending disbursements
 */
async function getPendingDisbursements(payerCompanyId) {
    const result = await db.query(
        `SELECT d.*
     FROM disbursements d
     WHERE d.payer_company_id = $1 AND d.status = 'pending'
     ORDER BY d.disbursement_date DESC`,
        [payerCompanyId]
    );

    return result.rows;
}

module.exports = {
    createDisbursement,
    getDisbursementById,
    getDisbursementsByCompany,
    uploadConfirmation,
    getPendingDisbursements
};
