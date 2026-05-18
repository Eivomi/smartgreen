const { pool } = require('./index');

const migrations = [
  // 1. Користувачі
  `CREATE TABLE IF NOT EXISTS users (
                                      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )`,

  // 2. Об'єкти (Теплиці)
  `CREATE TABLE IF NOT EXISTS greenhouses (
                                            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    timezone VARCHAR(100) DEFAULT 'Europe/Kyiv'
    )`,

  // 3. Обладнання (Девайси)
  `CREATE TABLE IF NOT EXISTS devices (
                                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    greenhouse_id UUID REFERENCES greenhouses(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,          
    type VARCHAR(100) NOT NULL,           
    device_uid VARCHAR(100) UNIQUE NOT NULL, 
    status VARCHAR(20) DEFAULT 'OFF',     
    mode VARCHAR(20) DEFAULT 'manual',    
    is_active BOOLEAN DEFAULT true,
    last_seen TIMESTAMP WITH TIME ZONE,
                                                    stream_url VARCHAR(500)
    )`,

  // 4. Моніторинг (Реєстр датчиків)
  `CREATE TABLE IF NOT EXISTS sensors (
                                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    greenhouse_id UUID REFERENCES greenhouses(id) ON DELETE CASCADE,
    device_id UUID REFERENCES devices(id) ON DELETE SET NULL, -- Зв'язок з девайсом
    type VARCHAR(100) NOT NULL,
    unit VARCHAR(50) NOT NULL
    )`,

  // 5. Логи (Історія показників)
  `CREATE TABLE IF NOT EXISTS sensor_readings (
                                                id BIGSERIAL PRIMARY KEY,
                                                sensor_id UUID REFERENCES sensors(id) ON DELETE CASCADE,
    value DECIMAL(10,4) NOT NULL,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )`,

  `CREATE INDEX IF NOT EXISTS idx_sensor_readings_time
    ON sensor_readings(sensor_id, timestamp DESC)`,

  // 6. Автоматика (Сценарії)
  `CREATE TABLE IF NOT EXISTS rules (
                                      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    greenhouse_id UUID REFERENCES greenhouses(id) ON DELETE CASCADE,
    trigger_sensor_id UUID REFERENCES sensors(id) ON DELETE SET NULL,
    threshold DECIMAL(10,4) NOT NULL,
    operator VARCHAR(10) DEFAULT '>',
    action_device_id UUID REFERENCES devices(id) ON DELETE SET NULL -- Який пристрій вмикати
    )`,

  // 7. Графік (Планувальник)
  `CREATE TABLE IF NOT EXISTS schedules (
                                          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_id UUID REFERENCES devices(id) ON DELETE CASCADE, 
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    days_of_week INTEGER[] 
    )`,

  // 8. Ресурси
  `CREATE TABLE IF NOT EXISTS resource_usage (
                                               id BIGSERIAL PRIMARY KEY,
                                               greenhouse_id UUID REFERENCES greenhouses(id) ON DELETE CASCADE,
    resource_type VARCHAR(50) NOT NULL, 
    amount DECIMAL(10,4) NOT NULL,
    date DATE DEFAULT CURRENT_DATE
    )`,

  // 9. Медіа
  `CREATE TABLE IF NOT EXISTS media_archive (
                                              id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    greenhouse_id UUID REFERENCES greenhouses(id) ON DELETE CASCADE,
    file_url VARCHAR(500) NOT NULL,
    type VARCHAR(50) NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )`,

  // 10. Система (Сповіщення)
  `CREATE TABLE IF NOT EXISTS alerts (
                                       id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    greenhouse_id UUID REFERENCES greenhouses(id) ON DELETE CASCADE,
    level VARCHAR(20) NOT NULL, 
    message TEXT NOT NULL,
    is_read BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )`
];

async function migrate() {
  const client = await pool.connect();
  try {
    console.log('Початок міграції на нову структуру...');

    await client.query('DROP TABLE IF EXISTS alerts, resource_usage, media_archive, schedules, rules, sensor_readings, sensors, devices, greenhouses, users CASCADE');

    for (const migration of migrations) {
      await client.query(migration);
      const shortSql = migration.substring(0, 50).replace(/\n/g, ' ').trim();
      console.log(`Виконано: ${shortSql}...`);
    }

    console.log('\nВсі таблиці створено успішно!');
  } catch (err) {
    console.error('Помилка міграції:', err.message);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

migrate().catch(console.error);