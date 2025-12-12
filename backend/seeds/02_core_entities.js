const { v4: uuidv4 } = require('uuid');

// Fixed ID for Root Holding
const HOLDING_ID = '11111111-1111-1111-1111-111111111111';

// RFC Generation Function
function generateRfc(prefix, i, j, k, l) {
    const base = `${prefix}${i}${j}${k}${l}`;
    const date = '920101';
    const homoclave = `${String.fromCharCode(65 + i)}${String.fromCharCode(65 + j)}${String.fromCharCode(65 + l)}`;
    const rfc = `${base}${date}${homoclave}`;
    if (rfc.length > 13) {
        return rfc.substring(0, 13);
    }
    return rfc;
}

async function seedHoldingStructure(client) {
    // 1. Check if Holding exists (by RFC to handle legacy data)
    const existing = await client.query('SELECT id FROM companies WHERE rfc = $1', ['GFA850101AAA']);
    if (existing.rows.length > 0) {
        console.log('   ⏭️  Holding Structure already exists (Found by RFC). Skipping.');
        return;
    }

    console.log('   🏗️  Building fresh Holding Structure...');

    // Level 0: Holding
    await client.query(`
        INSERT INTO companies (id, name, legal_name, rfc, company_level, level_name, path, active)
        VALUES ($1, $2, $3, $4, $5, $6, $7, true)
    `, [HOLDING_ID, 'Grupo Financiero Atlas', 'Grupo Financiero Atlas S.A.B. de C.V.', 'GFA850101AAA', 0, 'Holding', `/${HOLDING_ID}`]);

    // Level 1: Sub-Holdings
    const subHoldings = ['Atlas Bank', 'Atlas Seguros', 'Atlas Inversiones'];
    for (let i = 0; i < subHoldings.length; i++) {
        const subId = uuidv4();
        await client.query(`
            INSERT INTO companies (id, name, legal_name, rfc, company_level, level_name, parent_company_id, path, active)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true)
        `, [subId, subHoldings[i], `${subHoldings[i]} S.A. de C.V.`, generateRfc('ATB', i, 0, 0, 0), 1, 'Sub-Holding', HOLDING_ID, `/${HOLDING_ID}/${subId}`]);

        // Level 2: Operadoras
        for (let j = 1; j <= 2; j++) {
            const opId = uuidv4();
            await client.query(`
                INSERT INTO companies (id, name, legal_name, rfc, company_level, level_name, parent_company_id, path, active)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true)
            `, [opId, `${subHoldings[i]} Operadora ${j}`, `${subHoldings[i]} Operadora ${j} S.A. de C.V.`, generateRfc('OPE', i, j, 0, 0), 2, 'Operadora', subId, `/${HOLDING_ID}/${subId}/${opId}`]);

            // Level 3: Razones Sociales
            for (let k = 1; k <= 2; k++) {
                const rsId = uuidv4();
                await client.query(`
                    INSERT INTO companies (id, name, legal_name, rfc, company_level, level_name, parent_company_id, path, active)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true)
                `, [rsId, `${subHoldings[i]} RS ${j}-${k}`, `${subHoldings[i]} RS ${j}-${k} S.A. de C.V.`, generateRfc('RSO', i, j, k, 0), 3, 'Razon Social', opId, `/${HOLDING_ID}/${subId}/${opId}/${rsId}`]);

                // Level 4: Sucursales
                for (let l = 1; l <= 2; l++) {
                    const sucId = uuidv4();
                    const rfc = generateRfc('S', i, j, k, l);

                    await client.query(`
                        INSERT INTO companies (id, name, legal_name, rfc, company_level, level_name, parent_company_id, path, active)
                        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true)
                    `, [sucId, `${subHoldings[i]} Sucursal ${j}-${k}-${l}`, `${subHoldings[i]} Sucursal ${j}-${k}-${l}`, rfc, 4, 'Sucursal', rsId, `/${HOLDING_ID}/${subId}/${opId}/${rsId}/${sucId}`]);
                }
            }
        }
    }
    console.log('   ✅ Created 46 companies in 5 levels.');
}

module.exports = { seedHoldingStructure, HOLDING_ID };
