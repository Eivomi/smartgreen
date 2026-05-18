const express = require('express');
const router = express.Router();
const { query } = require('../db');
const auth = require('../middleware/auth');

router.patch('/:id/toggle', auth, async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;

    if (!['ON', 'OFF'].includes(status)) {
        return res.status(400).json({ error: "status must be 'ON' or 'OFF'" });
    }

    try {
        const result = await query(
            `UPDATE devices SET status = $1, mode = 'manual' WHERE id = $2 RETURNING *`,
            [status, id]
        );

        if (result.rows.length === 0) return res.status(404).json({ error: 'Device not found' });

        const dev = result.rows[0];

        // ↓ НОВИЙ КОД: записуємо витрати при вмиканні
        if (status === 'ON') {
            const resourceMap = {
                water_pump:      { type: 'water',       amount: 0.5  }, // 0.5 л за сесію
                fertilizer_pump: { type: 'water',       amount: 0.2  },
                grow_light:      { type: 'electricity',  amount: 0.15 }, // 0.15 кВт·год
                fan:             { type: 'electricity',  amount: 0.05 },
            };
            const resource = resourceMap[dev.type];
            if (resource) {
                await query(
                    `INSERT INTO resource_usage (greenhouse_id, resource_type, amount, date)
                     VALUES ($1, $2, $3, CURRENT_DATE)
                     ON CONFLICT DO NOTHING`,
                    [dev.greenhouse_id, resource.type, resource.amount]
                );
            }
        }

        const deviceName = dev.name || 'Пристрій';
        const statusText = status === 'ON' ? 'увімкнено' : 'вимкнено';

        await query(
            'INSERT INTO alerts (greenhouse_id, level, message, is_read) VALUES ($1, $2, $3, $4)',
            [dev.greenhouse_id, 'info', `${deviceName} ${statusText}`, false]
        );

        const io = req.app.get('io');
        if (io) {
            io.to(`greenhouse:${dev.greenhouse_id}`).emit('device:update', {
                id: dev.id, status: dev.status, mode: dev.mode,
            });
            io.to(`greenhouse:${dev.greenhouse_id}`).emit('alert:new');
        }

        res.json(dev);
    } catch (err) {
        console.error('Toggle error:', err.message);
        res.status(500).json({ error: err.message });
    }
});

/**
 * PATCH /api/devices/:id/active
 */
router.patch('/:id/active', auth, async (req, res) => {
    const { id } = req.params;
    const { is_active } = req.body;

    if (typeof is_active !== 'boolean') {
        return res.status(400).json({ error: 'is_active must be boolean' });
    }

    try {
        const result = await query(
            'UPDATE devices SET is_active = $1 WHERE id = $2 RETURNING *',
            [is_active, id]
        );

        if (result.rows.length === 0) return res.status(404).json({ error: 'Device not found' });

        const dev = result.rows[0];
        const deviceName = dev.name || 'Пристрій';
        const activeText = is_active ? 'активовано' : 'деактивовано';

        await query(
            'INSERT INTO alerts (greenhouse_id, level, message, is_read) VALUES ($1, $2, $3, $4)',
            [dev.greenhouse_id, 'info', `Пристрій "${deviceName}" ${activeText}`, false]
        );

        const io = req.app.get('io');
        if (io) {
            io.to(`greenhouse:${dev.greenhouse_id}`).emit('device:active_changed', {
                id: dev.id,
                is_active: dev.is_active,
            });
            io.to(`greenhouse:${dev.greenhouse_id}`).emit('alert:new');
        }

        res.json(dev);
    } catch (err) {
        console.error('Active toggle error:', err.message);
        res.status(500).json({ error: err.message });
    }
});

router.patch('/:deviceId/toggle', auth, async (req, res) => {
    const { deviceId } = req.params;
    const { is_active } = req.body;

    try {
        const deviceRes = await query(
            'SELECT name, greenhouse_id FROM devices WHERE id = $1',
            [deviceId]
        );
        const device = deviceRes.rows[0];

        if (!device) return res.status(404).json({ error: 'Пристрій не знайдено' });

        await query(
            'UPDATE devices SET is_active = $1 WHERE id = $2',
            [is_active, deviceId]
        );

        const statusText = is_active ? 'увімкнено' : 'вимкнено';
        await query(
            'INSERT INTO alerts (greenhouse_id, level, message) VALUES ($1, $2, $3)',
            [
                device.greenhouse_id,
                'info',
                `"${device.name}" ${statusText}`
            ]
        );

        res.json({ ok: true, is_active });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});
module.exports = router;
