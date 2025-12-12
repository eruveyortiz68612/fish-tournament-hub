// Migration Runner
// Runs all .sql migration files in order

const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
});

async function runMigrations() {
    const migrationsDir = __dirname;
    const files = fs.readdirSync(migrationsDir)
        .filter(f => f.endsWith('.sql'))
        .sort();

    console.log('🚀 Starting migrations...\n');

    for (const file of files) {
        console.log(`📄 Running ${file}...`);
        const filePath = path.join(migrationsDir, file);
        const sql = fs.readFileSync(filePath, 'utf8');

        try {
            await pool.query(sql);
            console.log(`✅ ${file} completed\n`);
        } catch (error) {
            console.error(`❌ Error in ${file}:`);
            console.error(error.message);
            process.exit(1);
        }
    }

    console.log('🎉 All migrations completed successfully!');
    await pool.end();
}

runMigrations().catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
});
