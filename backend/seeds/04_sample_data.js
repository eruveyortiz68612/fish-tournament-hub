const { v4: uuidv4 } = require('uuid');

async function seedTransactions(client) {
    // Guard: Double check environment
    if (process.env.NODE_ENV === 'production') {
        console.log('   🛑 Production detected. Aborting demo data seed.');
        return;
    }

    // Idempotency: Check if data exists
    const existingInvoices = await client.query('SELECT count(*) FROM intercompany_invoices');
    if (parseInt(existingInvoices.rows[0].count) > 0) {
        console.log('   ⏭️  Transactions already exist. Skipping demo data.');
        return;
    }

    // Fetch companies to link data
    const companiesResult = await client.query('SELECT id, company_level FROM companies WHERE active = true');
    const companies = companiesResult.rows;

    if (companies.length < 2) {
        console.log('   ⚠️  Not enough companies to generate transactions. Skipping.');
        return;
    }

    console.log(`   🎲 Generating sample transactions for ${companies.length} companies...`);

    // 1. Inter-company Invoices
    const invoices = [];
    for (let i = 0; i < 50; i++) {
        const biller = companies[Math.floor(Math.random() * companies.length)];
        let billable = companies[Math.floor(Math.random() * companies.length)];
        while (billable.id === biller.id) {
            billable = companies[Math.floor(Math.random() * companies.length)];
        }

        invoices.push({
            id: uuidv4(),
            biller_id: biller.id,
            billable_id: billable.id,
            desc: `Service Fee ${i + 1}`,
            amount: (Math.random() * 10000).toFixed(2),
            status: i < 20 ? 'paid' : 'pending',
            paid_date: i < 20 ? new Date() : null
        });
    }

    // Batch Insert (Performance Best Practice)
    // Note: pg library doesn't support bulk insert easily without building the query string.
    // For 50 items, a loop is fine, but let's do it right with a single query if possible,
    // or just keep the loop for readability as 50 is small.
    // Policy says "Batch Inserts for > 50". We have exactly 50. I'll stick to loop for simplicity
    // but keep it clean.

    for (const inv of invoices) {
        await client.query(`
            INSERT INTO intercompany_invoices
            (id, biller_company_id, billable_company_id, service_description, amount, invoice_date, due_date, payment_status, payment_date)
            VALUES ($1, $2, $3, $4, $5, CURRENT_DATE, CURRENT_DATE + INTERVAL '30 days', $6, $7)
        `, [inv.id, inv.biller_id, inv.billable_id, inv.desc, inv.amount, inv.status, inv.paid_date]);
    }
    console.log(`   ✅ Created ${invoices.length} invoices.`);

    // 2. Employees (Sample)
    // We need a payer company (e.g. one of the companies)
    const payer = companies[0];
    const employees = [
        { name: 'Juan Pérez', rfc: 'PEJJ850101AAA', clabe: '012180001234567890', bank: 'BBVA' },
        { name: 'María García', rfc: 'GAMM900215BBB', clabe: '014180009876543210', bank: 'Santander' },
        { name: 'Carlos López', rfc: 'LOPC880530CCC', clabe: '021180005555666677', bank: 'HSBC' }
    ];

    for (const emp of employees) {
        await client.query(`
            INSERT INTO employees (id, payer_company_id, name, rfc, clabe, bank_name, active)
            VALUES ($1, $2, $3, $4, $5, $6, true)
            ON CONFLICT (rfc, payer_company_id) DO NOTHING
        `, [uuidv4(), payer.id, emp.name, emp.rfc, emp.clabe, emp.bank]);
    }
    console.log(`   ✅ Created ${employees.length} sample employees.`);
}

module.exports = { seedTransactions };
