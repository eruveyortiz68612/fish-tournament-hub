const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

// Fixed IDs for Core Users (Idempotency)
const ADMIN_ID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';

async function seedUsers(client) {
    const users = [
        {
            id: ADMIN_ID,
            email: 'admin@treasury.local',
            name: 'Admin Principal',
            role: 'admin'
        },
        {
            email: 'treasury@treasury.local',
            name: 'Tesorero General',
            role: 'treasury'
        },
        {
            email: 'accountant@treasury.local',
            name: 'Contador Principal',
            role: 'accountant'
        },
        {
            email: 'auditor@treasury.local',
            name: 'Auditor Externo',
            role: 'auditor'
        }
    ];

    const defaultPassword = 'Test123456!';
    const passwordHash = await bcrypt.hash(defaultPassword, 10);

    for (const user of users) {
        // Check if exists by Email
        const existing = await client.query(
            'SELECT id FROM users WHERE email = $1',
            [user.email]
        );

        if (existing.rows.length > 0) {
            // Optional: Update if needed, for now just skip
            // console.log(`   ⏭️  User ${user.email} exists.`);
            continue;
        }

        // Insert
        const userId = user.id || uuidv4();
        await client.query(`
            INSERT INTO users (id, email, password_hash, name, role, active)
            VALUES ($1, $2, $3, $4, $5, true)
        `, [userId, user.email, passwordHash, user.name, user.role]);

        console.log(`   ✅ Created user: ${user.email}`);
    }
}

module.exports = { seedUsers, ADMIN_ID };
