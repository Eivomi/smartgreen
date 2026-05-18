const express = require('express');
const router = express.Router();
const { query } = require('../db');
const auth = require('../middleware/auth');

// ─── GREENHOUSES ────────────────────────────────────────────────────────────

router.get('/', auth, async (req, res) => {
  try {
    const result = await query(
        'SELECT id, name, timezone FROM greenhouses WHERE user_id = $1',
        [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', auth, async (req, res) => {
  const { name, timezone } = req.body;
  if (!name) return res.status(400).json({ error: 'Name required' });
  try {
    const result = await query(
        'INSERT INTO greenhouses (user_id, name, timezone) VALUES ($1, $2, $3) RETURNING *',
        [req.user.id, name, timezone || 'Europe/Kyiv']
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// ─── DEVICES (Головний розділ для заліза) ───────────────────────────────────

router.get('/:id/devices', auth, async (req, res) => {
  try {
    const result = await query(`
      SELECT
        id,
        name,
        type,
        device_uid,
        is_active,
        mode,
        status
      FROM devices
      WHERE greenhouse_id = $1
      ORDER BY name ASC
    `, [req.params.id]);

    res.json(result.rows);
  } catch (err) {
    console.error('Помилка завантаження пристроїв:', err.message);
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/devices', auth, async (req, res) => {
  const { name, type, device_uid } = req.body;
  const greenhouse_id = req.params.id;

  try {
    const isManualActuator = ['fan', 'grow_light'].includes(type);
    const status = isManualActuator ? 'OFF' : null;
    const mode = isManualActuator ? 'manual' : null;

    const result = await query(`
      INSERT INTO devices (greenhouse_id, name, type, device_uid, status, mode)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `, [greenhouse_id, name, type, device_uid, status, mode]);

    const newDevice = result.rows[0];

    const sensorTemplates = {
      'temperature_humidity': [
        { type: 'temp',         unit: '°C'  },
        { type: 'humidity',     unit: '%'   },
        { type: 'CO2',          unit: 'ppm' },
        { type: 'battery',      unit: '%'   },
        // lux прибрали звідси
      ],
      'soil_probe': [
        { type: 'soil_moisture', unit: '%'  },
        { type: 'ph',            unit: 'pH' },
        { type: 'battery',       unit: '%'  },
      ],
      'water_tank': [
        { type: 'water_level',   unit: '%'  },
        { type: 'battery',       unit: '%'  },
      ],
      'grow_light': [
        { type: 'lux',           unit: 'lux' },
        { type: 'battery',       unit: '%'  },
      ],
    };

    const templates = sensorTemplates[type] || [];
    for (const s of templates) {
      await query(
          'INSERT INTO sensors (greenhouse_id, device_id, type, unit) VALUES ($1, $2, $3, $4)',
          [greenhouse_id, newDevice.id, s.type, s.unit]
      );
    }

    const actuatorTemplates = {
      'water_tank': [
        { name: 'Насос поливу', type: 'water_pump' }
      ],
      'soil_probe': [
        { name: 'Подача добрив', type: 'fertilizer_pump' }
      ]
    };

    const actuators = actuatorTemplates[type] || [];
    for (const act of actuators) {
      const actUid = `${device_uid}_${act.type}`;
      await query(`
          INSERT INTO devices (greenhouse_id, name, type, device_uid, status, mode)
          VALUES ($1, $2, $3, $4, 'OFF', 'manual')
        `, [greenhouse_id, act.name, act.type, actUid]);
    }

    res.status(201).json(newDevice);
  } catch (err) {
    console.error('Помилка створення пристрою:', err.message);
    res.status(500).json({ error: err.message });
  }
});
// ─── SENSORS ─────────────────────────────────────────────────────────────────

router.get('/:id/sensors', auth, async (req, res) => {
  try {
    const result = await query(
        'SELECT * FROM sensors WHERE greenhouse_id = $1 ORDER BY type',
        [req.params.id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
// PATCH /api/greenhouses/:id/alerts/read-all
router.patch('/:id/alerts/read-all', auth, async (req, res) => {
  const { id } = req.params;
  try {
    await query(
        `UPDATE alerts
         SET is_read = true
         WHERE greenhouse_id = $1 AND is_read = false`,
        [id]
    );

    res.json({ success: true, message: 'Всі сповіщення позначено як прочитані' });
  } catch (err) {
    console.error('Помилка при оновленні сповіщень:', err.message);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});
// ─── ALERTS ──────────────────────────────────────────────────────────────────

router.get('/:id/alerts', auth, async (req, res) => {
  const { limit = 20, unread_only } = req.query;
  try {
    let sql = 'SELECT * FROM alerts WHERE greenhouse_id = $1';
    const params = [req.params.id];

    if (unread_only === 'true') {
      sql += ' AND is_read = false';
    }

    sql += ' ORDER BY created_at DESC LIMIT $2';
    params.push(parseInt(limit));

    const result = await query(sql, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
// GET /api/greenhouses/:id/resources
router.get('/:id/resources', auth, async (req, res) => {
  const { id: greenhouseId } = req.params;
  const { period = '7d' } = req.query;

  const intervals = { '24h': '24 hours', '7d': '7 days', '30d': '30 days' };
  const interval = intervals[period] || '7 days';

  try {
    const result = await query(
        `SELECT
           resource_type,
           ROUND(SUM(amount)::numeric, 2) AS total
         FROM resource_usage
         WHERE greenhouse_id = $1
           AND date >= NOW() - $2::interval
         GROUP BY resource_type`,
        [greenhouseId, interval]
    );

    const usage = { water: 0, electricity: 0 };
    result.rows.forEach(row => {
      usage[row.resource_type] = parseFloat(row.total);
    });

    let maxWater = period === '30d' ? 600 : period === '24h' ? 20 : 140;
    let maxElec = period === '30d' ? 150 : period === '24h' ? 5 : 35;

    res.json([
      {
        resource_type: 'water',
        total: usage.water > 0 ? usage.water : '0',
        max: maxWater,
        delta: usage.water > 0 ? 'Фактичні дані' : 'Немає даних'
      },
      {
        resource_type: 'electricity',
        total: usage.electricity > 0 ? usage.electricity : '0',
        max: maxElec,
        delta: usage.electricity > 0 ? 'Фактичні дані' : 'Немає даних'
      }
    ]);
  } catch (err) {
    console.error('RESOURCES ERROR:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ─── MEDIA ARCHIVE ───────────────────────────────────────────────────────────

// GET /api/greenhouses/:id/media
router.get('/:id/media', auth, async (req, res) => {
  try {
    const result = await query(
        `SELECT * FROM media_archive WHERE greenhouse_id = $1 ORDER BY created_at DESC`,
        [req.params.id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/greenhouses/:id/media
router.post('/:id/media', auth, async (req, res) => {
  const { file_url, type } = req.body;
  if (!file_url || !type) return res.status(400).json({ error: 'file_url and type required' });
  try {
    const result = await query(
        `INSERT INTO media_archive (greenhouse_id, file_url, type) VALUES ($1, $2, $3) RETURNING *`,
        [req.params.id, file_url, type]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;