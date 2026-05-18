require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const { query } = require('./db');
const { startAllSimulators, startSimulator } = require('./simulators/sensorSimulator');

const app = express();
const httpServer = http.createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    methods: ['GET', 'POST'],
    credentials: true,
  },
  transports: ['websocket', 'polling'],
});

app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use((req, _res, next) => {
  if (process.env.NODE_ENV === 'development') {
    console.log(`${new Date().toISOString().slice(11,19)} ${req.method} ${req.path}`);
  }
  next();
});

app.use('/api/auth',        require('./routes/auth'));
app.use('/api/greenhouses', require('./routes/greenhouses'));
app.use('/api/sensors',     require('./routes/sensors'));
app.use('/api/devices',     require('./routes/devices'));
app.use('/api/rules',       require('./routes/rules'));
app.use('/api/schedules',   require('./routes/schedules'));

const RESOURCE_MAP = {
  water_pump:      { type: 'water',       amount: 0.5  },
  fertilizer_pump: { type: 'water',       amount: 0.2  },
  grow_light:      { type: 'electricity',  amount: 0.15 },
  fan:             { type: 'electricity',  amount: 0.05 },
};
app.get('/api/health', async (_req, res) => {
  try {
    await query('SELECT 1');
    res.json({ status: 'ok', db: 'connected', time: new Date().toISOString() });
  } catch {
    res.status(500).json({ status: 'error', db: 'disconnected' });
  }
});

app.use((_req, res) => res.status(404).json({ error: 'Route not found' }));

app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    error: 'Internal server error',
    details: process.env.NODE_ENV === 'development' ? err.message : undefined,
  });
});

app.set('io', io);

async function createAlert(greenhouseId, level, message) {
  try {
    const result = await query(
        `INSERT INTO alerts (greenhouse_id, level, message) VALUES ($1, $2, $3) RETURNING *`,
        [greenhouseId, level, message]
    );
    const alert = result.rows[0];
    io.to(`greenhouse:${greenhouseId}`).emit('alert:new', alert);
    return alert;
  } catch (err) {
    console.error('[Alert Error]:', err.message);
  }
}

async function checkRules() {
  try {
    const rulesRes = await query(
        `SELECT r.*, s.type AS sensor_type, s.greenhouse_id,
              d.name AS device_name
       FROM rules r
       JOIN sensors s ON r.trigger_sensor_id = s.id
       JOIN devices d ON r.action_device_id = d.id
       WHERE d.is_active = true`
    );

    for (const rule of rulesRes.rows) {
      const reading = await query(
          `SELECT value FROM sensor_readings WHERE sensor_id = $1 ORDER BY timestamp DESC LIMIT 1`,
          [rule.trigger_sensor_id]
      );
      if (!reading.rows[0]) continue;

      const val = parseFloat(reading.rows[0].value);
      const threshold = parseFloat(rule.threshold);
      let triggered = false;
      if (rule.operator === '<'  && val <  threshold) triggered = true;
      if (rule.operator === '>'  && val >  threshold) triggered = true;
      if (rule.operator === '<=' && val <= threshold) triggered = true;
      if (rule.operator === '>=' && val >= threshold) triggered = true;
      if (rule.operator === '='  && val === threshold) triggered = true;

      if (triggered) {
        await query(`UPDATE devices SET status = 'ON', mode = 'auto' WHERE id = $1`, [rule.action_device_id]);

        const devRes = await query('SELECT type FROM devices WHERE id = $1', [rule.action_device_id]);
        const resource = RESOURCE_MAP[devRes.rows[0]?.type];
        if (resource) {
          await query(
              `INSERT INTO resource_usage (greenhouse_id, resource_type, amount, date)
               VALUES ($1, $2, $3, CURRENT_DATE)`,
              [rule.greenhouse_id, resource.type, resource.amount]
          );
        }

        io.to(`greenhouse:${rule.greenhouse_id}`).emit('device:update', {
          id: rule.action_device_id, status: 'ON', mode: 'auto',
        });
        const msg = `Авто: ${rule.device_name} увімкнено (${rule.sensor_type} ${rule.operator} ${threshold})`;
        await createAlert(rule.greenhouse_id, rule.operator === '<' ? 'warning' : 'info', msg);
      }
    }
  } catch (err) {
    console.error('[Rules Engine Error]:', err.message);
  }
}

async function checkSchedules() {
  try {
    const now = new Date();
    const dow = now.getDay();
    const currentTime = now.toTimeString().slice(0, 5);

    const schedulesRes = await query(
        `SELECT sc.*, d.greenhouse_id FROM schedules sc
       JOIN devices d ON sc.device_id = d.id
       WHERE $1 = ANY(sc.days_of_week)`,
        [dow]
    );

    for (const sc of schedulesRes.rows) {
      const start = sc.start_time.slice(0, 5);
      const end   = sc.end_time.slice(0, 5);
      if (currentTime >= start && currentTime < end) {
        await query(`UPDATE devices SET status = 'ON', mode = 'auto' WHERE id = $1`, [sc.device_id]);
        io.to(`greenhouse:${sc.greenhouse_id}`).emit('device:update', { id: sc.device_id, status: 'ON', mode: 'auto' });
      } else if (currentTime === end) {
        await query(`UPDATE devices SET status = 'OFF' WHERE id = $1`, [sc.device_id]);
        io.to(`greenhouse:${sc.greenhouse_id}`).emit('device:update', { id: sc.device_id, status: 'OFF', mode: 'auto' });
      }
    }
  } catch (err) {
    console.error('[Scheduler Error]:', err.message);
  }
}

try {
  const cron = require('node-cron');
  cron.schedule('* * * * *', () => { checkRules(); checkSchedules(); });
  console.log('  [Cron] Планувальник запущено (щохвилини)');
} catch {
  console.warn('  [Cron] node-cron не встановлено, використовуємо setInterval');
  setInterval(() => { checkRules(); checkSchedules(); }, 60 * 1000);
}

io.on('connection', (socket) => {
  console.log(`  [WS] Client connected: ${socket.id}`);

  socket.on('join:greenhouse', async (greenhouseId) => {
    socket.join(`greenhouse:${greenhouseId}`);
    // Перевірка — запускати симулятор тільки якщо теплиця існує в БД
    const res = await query('SELECT id FROM greenhouses WHERE id = $1', [greenhouseId]);
    if (res.rows.length > 0) {
      startSimulator(greenhouseId, io);
    }
  });

  socket.on('leave:greenhouse', (greenhouseId) => {
    socket.leave(`greenhouse:${greenhouseId}`);
  });

  socket.on('disconnect', () => {
    console.log(`  [WS] Client disconnected: ${socket.id}`);
  });
});

const PORT = process.env.PORT || 5001;

httpServer.listen(PORT, async () => {
  console.log(`\nSmartGreen Server`);
  console.log(`   Port   : http://localhost:${PORT}`);
  console.log(`   Health : http://localhost:${PORT}/api/health`);
  console.log(`   Mode   : ${process.env.NODE_ENV || 'development'}\n`);
  setTimeout(() => startAllSimulators(io), 3000);
});

module.exports = { app, io, createAlert };
