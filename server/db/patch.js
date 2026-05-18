require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const { pool } = require('./index');

const PATCHES = [
    `ALTER TABLE devices ADD COLUMN IF NOT EXISTS last_seen  TIMESTAMP WITH TIME ZONE`,
    `ALTER TABLE devices ADD COLUMN IF NOT EXISTS stream_url VARCHAR(500)`,
    `ALTER TABLE devices ADD COLUMN IF NOT EXISTS status     VARCHAR(20) DEFAULT 'OFF'`,
    `ALTER TABLE devices ADD COLUMN IF NOT EXISTS mode       VARCHAR(20) DEFAULT 'manual'`,
    `ALTER TABLE devices ADD COLUMN IF NOT EXISTS is_active  BOOLEAN DEFAULT true`,
    `ALTER TABLE rules ADD COLUMN IF NOT EXISTS greenhouse_id UUID REFERENCES greenhouses(id) ON DELETE CASCADE`,
];

async function patch() {
    const client = await pool.connect();
    console.log('\n[SmartGreen] Запуск патчу схеми БД...\n');

    for (const sql of PATCHES) {
        const colMatch = sql.match(/ADD COLUMN IF NOT EXISTS (\w+)/);
        const colName  = colMatch ? colMatch[1] : sql.slice(0, 40);
        try {
            await client.query(sql);
            console.log(`  ✔  ${colName}`);
        } catch (err) {
            if (err.code === '42701') {
                console.log(`  –  ${colName} вже існує`);
            } else if (err.code === '42P01') {
                console.log(`  –  Таблиця ще не існує (${colName})`);
            } else {
                console.error(`  ✗  ${colName}: ${err.message}`);
            }
        }
    }

    console.log('\n[SmartGreen] Патч завершено.\n');
    client.release();
    await pool.end();
}

patch().catch(err => {
    console.error('Критична помилка патчу:', err.message);
    process.exit(1);
});
