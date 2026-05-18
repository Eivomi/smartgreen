const express = require('express');
const router = express.Router();
const { query } = require('../db');
const auth = require('../middleware/auth');

// GET /api/rules/:greenhouseId — всі правила для теплиці
router.get('/:greenhouseId', auth, async (req, res) => {
    try {
        const result = await query(
            `SELECT r.*,
              s.type AS trigger_sensor_type, s.unit AS trigger_sensor_unit,
              d.name AS action_device_name, d.type AS action_device_type
       FROM rules r
       LEFT JOIN sensors s ON r.trigger_sensor_id = s.id
       LEFT JOIN devices d ON r.action_device_id = d.id
       WHERE r.greenhouse_id = $1
       ORDER BY r.id`,
            [req.params.greenhouseId]
        );
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/rules — створити нове правило автоматизації
router.post('/', auth, async (req, res) => {
    let { greenhouse_id, trigger_sensor_id, threshold, operator, action_device_id } = req.body;

    if (!greenhouse_id || !trigger_sensor_id || threshold == null || !operator || !action_device_id) {
        return res.status(400).json({ error: 'All fields required' });
    }

    try {
        if (!trigger_sensor_id.includes('-')) {
            const sensorRes = await query(
                'SELECT id FROM sensors WHERE greenhouse_id = $1 AND type = $2 LIMIT 1',
                [greenhouse_id, trigger_sensor_id]
            );

            if (sensorRes.rows.length === 0) {
                return res.status(404).json({ error: `Датчик типу ${trigger_sensor_id} не знайдено` });
            }
            trigger_sensor_id = sensorRes.rows[0].id;
        }

        const result = await query(
            `INSERT INTO rules (greenhouse_id, trigger_sensor_id, threshold, operator, action_device_id)
             VALUES ($1, $2, $3, $4, $5) RETURNING *`,
            [greenhouse_id, trigger_sensor_id, threshold, operator, action_device_id]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error('Помилка POST /rules:', err.message);
        res.status(500).json({ error: err.message });
    }
});

// DELETE /api/rules/:id
router.delete('/:id', auth, async (req, res) => {
    try {
        await query('DELETE FROM rules WHERE id = $1', [req.params.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
