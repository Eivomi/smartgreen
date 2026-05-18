const express = require('express');
const router = express.Router();
const { query } = require('../db');
const auth = require('../middleware/auth');
const { getCurrentReadings } = require('../simulators/sensorSimulator');

const checkAlerts = async (greenhouseId, type, value) => {
    let message = "";
    let level = "warning";
    const sensorType = type.toLowerCase();

    if (sensorType === 'temp') {
        if (value > 35) message = `Температура занадто висока: ${value.toFixed(1)}°C`;
        else if (value < 12) message = `Температура занадто низька: ${value.toFixed(1)}°C`;
    }
    else if (sensorType === 'water_level') {
        if (value < 15) {
            message = `Рівень води критично низький: ${value.toFixed(0)}%`;
            level = "critical";
        }
    }
    else if (sensorType === 'soil_moisture') {
        if (value < 25) message = `Ґрунт занадто сухий, потрібен полив`;
    }
    else if (sensorType === 'battery') {
        if (value < 15) {
            message = `Низький заряд модуля керування: ${value.toFixed(0)}%`;
            level = "critical";
        }
    }

    if (message) {
        const recent = await query(
            `SELECT id FROM alerts 
             WHERE greenhouse_id = $1 AND message = $2 
             AND created_at > NOW() - INTERVAL '1 hour'`,
            [greenhouseId, message]
        );

        if (recent.rows.length === 0) {
            await query(
                'INSERT INTO alerts (greenhouse_id, level, message) VALUES ($1, $2, $3)',
                [greenhouseId, level, message]
            );
        }
    }
    else {

        const lastProblem = await query(
            `SELECT id, message FROM alerts 
             WHERE greenhouse_id = $1 AND level IN ('warning', 'critical')
             AND message LIKE $2 AND is_read = false 
             ORDER BY created_at DESC LIMIT 1`,
            [greenhouseId, `%${sensorType}%`]
        );

        if (lastProblem.rows.length > 0) {
            await query(
                'INSERT INTO alerts (greenhouse_id, level, message) VALUES ($1, $2, $3)',
                [greenhouseId, 'info', `Показник ${type} повернувся в норму: ${value.toFixed(1)}`]
            );
        }
    }
};

// GET /api/sensors/:greenhouseId/latest
router.get('/:greenhouseId/latest', auth, async (req, res) => {
    const { greenhouseId } = req.params;
    try {
        const sensorsRes = await query(
            `SELECT s.id, s.type, s.unit, s.device_id
             FROM sensors s
                      LEFT JOIN devices d ON s.device_id = d.id
             WHERE s.greenhouse_id = $1
               AND (s.device_id IS NULL OR d.is_active = true)`,
            [greenhouseId]
        );

        const readings = {};

        if (sensorsRes.rows.length > 0) {
            const sensorIds = sensorsRes.rows.map(s => s.id);
            const latestRes = await query(
                `SELECT DISTINCT ON (sensor_id)
                    sensor_id, value, timestamp
                 FROM sensor_readings
                 WHERE sensor_id = ANY($1::uuid[])
                 ORDER BY sensor_id, timestamp DESC`,
                [sensorIds]
            );

            const latestMap = {};
            for (const row of latestRes.rows) {
                latestMap[row.sensor_id] = row.value;
            }

            for (const sensor of sensorsRes.rows) {
                if (latestMap[sensor.id] !== undefined) {
                    readings[sensor.type] = {
                        value: parseFloat(latestMap[sensor.id]),
                        unit: sensor.unit,
                        source: 'database',
                    };
                }
            }
        }

        let simData = null;
        try {
            if (typeof getCurrentReadings === 'function') {
                simData = getCurrentReadings(greenhouseId);
            }
        } catch (e) {
            console.error('Simulator access error:', e.message);
        }

        if (simData) {
            for (const sensor of sensorsRes.rows) {
                if (readings[sensor.type] === undefined && simData[sensor.type] !== undefined) {
                    readings[sensor.type] = {
                        value: simData[sensor.type],
                        unit: sensor.unit,
                        source: 'simulator',
                    };
                }
            }
        }

        res.json(readings);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/sensors/:greenhouseId/history
router.get('/:greenhouseId/history', auth, async (req, res) => {
    const { greenhouseId } = req.params;
    const { sensor_type = 'temp', period = '24h' } = req.query;

    const intervals = { '24h': '24 hours', '7d': '7 days', '30d': '30 days' };
    const interval = intervals[period] || '24 hours';
    const groupBy = period === '30d' ? 'day' : 'hour';

    try {
        const result = await query(
            `SELECT
                 date_trunc('${groupBy}', r.timestamp) AS time_bucket,
                 ROUND(AVG(r.value)::numeric, 2) AS avg_value
             FROM sensor_readings r
                      JOIN sensors s ON r.sensor_id = s.id
             WHERE s.greenhouse_id = $1::uuid
               AND LOWER(s.type) = LOWER($2)
               AND r.timestamp >= (NOW() - CAST($3 AS INTERVAL))
             GROUP BY time_bucket
             ORDER BY time_bucket ASC`,
            [greenhouseId, sensor_type, interval]
        );

        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/sensors/:greenhouseId/compare
router.get('/:greenhouseId/compare', auth, async (req, res) => {
    const { greenhouseId } = req.params;
    const { sensor_type = 'temp' } = req.query;

    try {
        const result = await query(
            `SELECT
                 EXTRACT(dow FROM r.timestamp) AS dow,
                 CASE
                     WHEN r.timestamp >= date_trunc('week', NOW()) THEN 'current'
                     ELSE 'previous'
                     END as period,
                 ROUND(AVG(r.value)::numeric, 2) AS avg_value
             FROM sensor_readings r
                      JOIN sensors s ON r.sensor_id = s.id
             WHERE s.greenhouse_id = $1
               AND LOWER(s.type) = LOWER($2)
               AND r.timestamp >= (date_trunc('week', NOW()) - INTERVAL '1 week')
             GROUP BY dow, period`,
            [greenhouseId, sensor_type]
        );

        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/sensors/ingest - ПРИЙОМ ДАНИХ + ГЕНЕРАЦІЯ СПОВІЩЕНЬ
router.post('/ingest', async (req, res) => {
    const { device_uid, readings } = req.body;

    if (!device_uid || !readings) {
        return res.status(400).json({ error: 'device_uid and readings required' });
    }

    try {
        // 1. Оновлюємо час останньої активності та отримуємо greenhouse_id
        const deviceResult = await query(
            'UPDATE devices SET last_seen = NOW() WHERE device_uid = $1 RETURNING id, greenhouse_id, last_seen',
            [device_uid]
        );

        if (deviceResult.rows.length === 0) {
            return res.status(404).json({ error: 'Device not registered' });
        }

        const { id: device_id, greenhouse_id, last_seen } = deviceResult.rows[0];

        // 2. Системне сповіщення: якщо пристрій підключився після тривалої паузи (10 хв)
        const isNewConnection = !last_seen || (new Date() - new Date(last_seen)) > 10 * 60 * 1000;
        if (isNewConnection) {
            await query(
                'INSERT INTO alerts (greenhouse_id, level, message) VALUES ($1, $2, $3)',
                [greenhouse_id, 'info', 'Пристрій успішно підключено та ініціалізовано']
            );
        }

        for (const [type, value] of Object.entries(readings)) {
            const sensorRes = await query(
                'SELECT id FROM sensors WHERE device_id = $1 AND LOWER(type) = LOWER($2)',
                [device_id, type]
            );

            if (sensorRes.rows.length > 0) {
                // 3. Записуємо показник у базу
                await query(
                    'INSERT INTO sensor_readings (sensor_id, value, timestamp) VALUES ($1, $2, NOW() AT TIME ZONE \'UTC\')',
                    [sensorRes.rows[0].id, value]
                );

                // 4. ПЕРЕВІРКА НА АНОМАЛІЇ ТА СТВОРЕННЯ ALERTS
                await checkAlerts(greenhouse_id, type, parseFloat(value));
            }
        }

        res.json({ ok: true });
    } catch (err) {
        console.error('Ingest error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

module.exports = router;