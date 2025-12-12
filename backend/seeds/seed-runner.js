require('dotenv').config();
const db = require('../config/db');

// Seed Imports
const { seedCatalogs } = require('./01_catalogs');
const { seedHoldingStructure } = require('./02_core_entities');
const { seedUsers } = require('./03_users');
const { seedTransactions } = require('./04_sample_data');

async function runSeeds() {
    console.log('🌱 Starting Elite Seed Process...\n');
    const client = await db.pool.connect();

    try {
        // 1. Catalogs
        console.log('📚 Seeding Catalogs...');
        await seedCatalogs(client);
        console.log('   ✅ Catalogs complete.\n');

        // 2. Core Entities (Holding Structure)
        console.log('🏢 Seeding Core Entities (Holding)...');
        await seedHoldingStructure(client);
        console.log('   ✅ Core Entities complete.\n');

        // 3. Users (Auth)
        console.log('🔐 Seeding Users...');
        await seedUsers(client);
        console.log('   ✅ Users complete.\n');

        // 4. Sample Data (Transactions) - Dev Only Guard
        if (process.env.NODE_ENV !== 'production') {
            console.log('💰 Seeding Sample Data (Dev Only)...');
            await seedTransactions(client);
            console.log('   ✅ Sample Data complete.\n');
        } else {
            console.log('⏭️  Skipping Demo Module (Production Environment)\n');
        }

        console.log('🎉 All seeds executed successfully!');
        process.exit(0);

    } catch (error) {
        console.error('\n❌ Seed Execution Failed:', error);
        process.exit(1);
    } finally {
        client.release();
    }
}

// Run
runSeeds();
