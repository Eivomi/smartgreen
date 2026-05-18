const express = require('express');
const router = express.Router();
const { query } = require('../db');
const auth = require('../middleware/auth');

// GET /api/schedules/:greenhouseId
router.get('/:greenhouseId', auth, async (req, res) => {
    try {
        const result = await query(
            `SELECT sc.*, d.name AS device_name, d.type AS device_type
       FROM schedules sc
       JOIN devices d ON sc.device_id = d.id
       WHERE d.greenhouse_id = $1
       ORDER BY sc.start_time`,
            [req.params.greenhouseId]
        );
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/schedules
router.post('/', auth, async (req, res) => {
    const { device_id, start_time, end_time, days_of_week } = req.body;

    if (!device_id || !start_time || !end_time || !Array.isArray(days_of_week)) {
        return res.status(400).json({ error: 'device_id, start_time, end_time, days_of_week required' });
    }

    try {
        const result = await query(
            `INSERT INTO schedules (device_id, start_time, end_time, days_of_week)
       VALUES ($1, $2, $3, $4) RETURNING *`,
            [device_id, start_time, end_time, days_of_week]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// DELETE /api/schedules/:id
router.delete('/:id', auth, async (req, res) => {
    try {
        await query('DELETE FROM schedules WHERE id = $1', [req.params.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
