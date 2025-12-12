// Bank Statement Parser - Extract Deposits from Excel/CSV
// Implemented by: Agent 4 (Reconciliation)

const ExcelJS = require('exceljs');
const fs = require('fs').promises;

/**
 * Parse Excel statement file
 * @param {string} filePath - Path to Excel file
 * @returns {Array} Array of deposit objects
 */
async function parseExcel(filePath) {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(filePath);

    const worksheet = workbook.worksheets[0]; // First worksheet
    const deposits = [];

    // Assuming standard format: Date | Amount | Description | Counterparty
    // Skip header row (row 1)
    worksheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return; // Skip header

        const deposit = {
            depositDate: formatDate(row.getCell(1).value),
            amount: parseFloat(row.getCell(2).value),
            description: row.getCell(3).value?.toString() || '',
            counterpartyName: row.getCell(4).value?.toString() || ''
        };

        if (validateDepositRow(deposit)) {
            deposits.push(deposit);
        }
    });

    return deposits;
}

/**
 * Parse CSV statement file
 * @param {string} filePath - Path to CSV file
 * @returns {Array} Array of deposit objects
 */
async function parseCSV(filePath) {
    const content = await fs.readFile(filePath, 'utf-8');
    const lines = content.split('\n');
    const deposits = [];

    // Skip header
    for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;

        // Simple CSV parsing (assumes comma-separated, no quotes)
        const [date, amount, description, counterparty] = line.split(',');

        const deposit = {
            depositDate: formatDate(date),
            amount: parseFloat(amount),
            description: description?.trim() || '',
            counterpartyName: counterparty?.trim() || ''
        };

        if (validateDepositRow(deposit)) {
            deposits.push(deposit);
        }
    }

    return deposits;
}

/**
 * Detect file type from filename
 * @param {string} fileName - File name
 * @returns {string} File type: 'excel' | 'csv' | 'pdf' | 'unknown'
 */
function detectFileType(fileName) {
    const ext = fileName.toLowerCase().split('.').pop();

    if (ext === 'xlsx' || ext === 'xls') return 'excel';
    if (ext === 'csv') return 'csv';
    if (ext === 'pdf') return 'pdf';
    return 'unknown';
}

/**
 * Validate deposit row
 * @param {object} row - Deposit row object
 * @returns {boolean} True if valid
 */
function validateDepositRow(row) {
    // Must have valid date
    if (!row.depositDate || isNaN(new Date(row.depositDate).getTime())) {
        return false;
    }

    // Must have positive amount
    if (!row.amount || isNaN(row.amount) || row.amount <= 0) {
        return false;
    }

    return true;
}

/**
 * Format date to YYYY-MM-DD
 * @param {any} value - Date value (string, Date object, or Excel serial)
 * @returns {string} Formatted date
 */
function formatDate(value) {
    if (!value) return null;

    let date;

    // Excel serial date
    if (typeof value === 'number') {
        date = new Date((value - 25569) * 86400 * 1000);
    }
    // String date
    else if (typeof value === 'string') {
        date = new Date(value);
    }
    // Date object
    else if (value instanceof Date) {
        date = value;
    }
    else {
        return null;
    }

    if (isNaN(date.getTime())) return null;

    return date.toISOString().split('T')[0]; // YYYY-MM-DD
}

module.exports = {
    parseExcel,
    parseCSV,
    detectFileType,
    validateDepositRow,
    formatDate
};
