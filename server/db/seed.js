const { pool } = require('./index');
const bcrypt = require('bcryptjs');

async function seed() {
  const client = await pool.connect();
  try {
    console.log('Початок наповнення бази даних...');
    await client.query('BEGIN');

    const passwordHash = await bcrypt.hash('demo1234', 10);
    const userRes = await client.query(
        `INSERT INTO users (username, email, password_hash)
       VALUES ($1, $2, $3)
       ON CONFLICT (email) DO UPDATE SET username = EXCLUDED.username
       RETURNING id`,
        ['Анастасія Запісоцька', 'demo@smartgreen.ua', passwordHash]
    );
    const userId = userRes.rows[0].id;
    console.log('Користувач створений: demo@smartgreen.ua');

    const ghRes = await client.query(
        `INSERT INTO greenhouses (user_id, name, timezone)
       VALUES ($1, $2, $3) RETURNING id`,
        [userId, 'Теплиця №1 — Томати', 'Europe/Kyiv']
    );
    const ghId = ghRes.rows[0].id;

    const climateRes = await client.query(
        `INSERT INTO devices (greenhouse_id, name, type, device_uid, last_seen, is_active)
       VALUES ($1, $2, $3, $4, NOW() - INTERVAL '5 minutes', true)
       RETURNING id`,
        [ghId, 'Клімат-модуль А1', 'temperature_humidity', 'SG-CLM-0001']
    );
    const climateId = climateRes.rows[0].id;

    const soilRes = await client.query(
        `INSERT INTO devices (greenhouse_id, name, type, device_uid, last_seen, is_active)
         VALUES ($1, $2, $3, $4, NOW() - INTERVAL '5 minutes', true)
           RETURNING id`,
        [ghId, 'Зонд ґрунту B2', 'soil_probe', 'SG-SOIL-0001']
    );
    const soilId = soilRes.rows[0].id;

    const tankRes = await client.query(
        `INSERT INTO devices (greenhouse_id, name, type, device_uid, last_seen, is_active)
       VALUES ($1, $2, $3, $4, NOW() - INTERVAL '5 minutes', true)
       RETURNING id`,
        [ghId, 'Резервуар C3', 'water_tank', 'SG-TANK-0001']
    );
    const tankId = tankRes.rows[0].id;

    const pumpRes = await client.query(
        `INSERT INTO devices (greenhouse_id, name, type, device_uid, status, mode, is_active)
       VALUES ($1, $2, $3, $4, 'OFF', 'manual', true) RETURNING id`,
        [ghId, 'Помпа поливу', 'pump', 'SG-PUMP-0001']
    );
    const pumpId = pumpRes.rows[0].id;

    const fanRes = await client.query(
        `INSERT INTO devices (greenhouse_id, name, type, device_uid, status, mode, is_active)
       VALUES ($1, $2, $3, $4, 'OFF', 'manual', true) RETURNING id`,
        [ghId, 'Вентилятор', 'fan', 'SG-FAN-0001']
    );
    const fanId = fanRes.rows[0].id;

    const lightRes = await client.query(
        `INSERT INTO devices (greenhouse_id, name, type, device_uid, status, mode, is_active)
       VALUES ($1, $2, $3, $4, 'OFF', 'manual', true) RETURNING id`,
        [ghId, 'Освітлення', 'grow_light', 'SG-LITE-0001']
    );
    const lightId = lightRes.rows[0].id;

    console.log('Пристрої зареєстровані');

    const sensorDefs = [
      [ghId, climateId, 'temp',         '°C'],
      [ghId, climateId, 'humidity',      '%'],
      [ghId, climateId, 'CO2',           'ppm'],
      [ghId, climateId, 'lux',           'lux'],
      [ghId, soilId,   'soil_moisture',  '%'],
      [ghId, soilId,   'ph',             'pH'],
      [ghId, tankId,   'water_level',    '%'],
    ];

    const sensorIds = {};
    for (const [ghid, devId, type, unit] of sensorDefs) {
      const res = await client.query(
          `INSERT INTO sensors (greenhouse_id, device_id, type, unit)
         VALUES ($1, $2, $3, $4) RETURNING id`,
          [ghid, devId, type, unit]
      );
      sensorIds[type] = res.rows[0].id;
    }
    console.log('Датчики зареєстровані');

    await client.query(
        `INSERT INTO rules (greenhouse_id, trigger_sensor_id, threshold, operator, action_device_id)
       VALUES ($1, $2, $3, $4, $5)`,
        [ghId, sensorIds['temp'], 28, '>', fanId]
    );
    await client.query(
        `INSERT INTO rules (greenhouse_id, trigger_sensor_id, threshold, operator, action_device_id)
       VALUES ($1, $2, $3, $4, $5)`,
        [ghId, sensorIds['soil_moisture'], 40, '<', pumpId]
    );
    console.log('Правила автоматизації встановлені');

    await client.query(
        `INSERT INTO schedules (device_id, start_time, end_time, days_of_week)
       VALUES ($1, $2, $3, $4)`,
        [lightId, '18:00', '22:00', [1, 3, 5]]
    );
    await client.query(
        `INSERT INTO schedules (device_id, start_time, end_time, days_of_week)
       VALUES ($1, $2, $3, $4)`,
        [pumpId, '07:00', '07:30', [1, 2, 3, 4, 5, 6, 0]]
    );
    console.log('Розклади встановлені');

    const now = new Date();
    const baseValues = { temp: 24, humidity: 65, CO2: 800, lux: 15000, soil_moisture: 55, ph: 6.5, water_level: 70 };

    for (const type in sensorIds) {
      const sensorId = sensorIds[type];
      for (let h = 24; h >= 0; h--) {
        const time = new Date(now.getTime() - h * 3600000);
        let val = (baseValues[type] || 50) + (Math.random() - 0.5) * 5;
        if (type === 'lux' && (time.getHours() < 6 || time.getHours() > 20)) val = 0;
        await client.query(
            `INSERT INTO sensor_readings (sensor_id, value, timestamp) VALUES ($1, $2, $3)`,
            [sensorId, parseFloat(val.toFixed(2)), time]
        );
      }
    }
    console.log('Дані телеметрії згенеровані');

    await client.query(
        `INSERT INTO alerts (greenhouse_id, level, message) VALUES
       ($1, 'info', 'Система ініціалізована успішно'),
       ($1, 'warning', 'Рівень вологості ґрунту нижче норми (38%)'),
       ($1, 'critical', 'Критичне перевищення температури: 31.2°C')`,
        [ghId]
    );
    console.log('Журнал подій наповнений');

    await client.query(
        `INSERT INTO media_archive (greenhouse_id, file_url, type) VALUES
       ($1, 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4', 'video'),
       ($1, 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4', 'timelapse')`,
        [ghId]
    );
    console.log('Медіа-архів наповнений');

    await client.query('COMMIT');
    console.log('\nНаповнення бази даних завершено успішно.\n');
    console.log('  Email: demo@smartgreen.ua');
    console.log('  Pass:  demo1234\n');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Помилка при наповненні бази даних:', err.message);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch(console.error);
