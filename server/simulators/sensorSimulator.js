//SensorSimulator — замінює реальні IoT-датчики.

const { query } = require('../db');

const SENSOR_CONFIG = {
  temp:           { base: 24,    amplitude: 3,   noise: 0.3, min: 15, max: 40 },
  humidity:       { base: 65,    amplitude: 10,  noise: 1.5, min: 20, max: 99 },
  CO2:            { base: 850,   amplitude: 150, noise: 20,  min: 400, max: 2000 },
  lux:            { base: 15000, amplitude: 10000, noise: 500, min: 0, max: 60000 },
  soil_moisture:  { base: 55,    amplitude: 10,  noise: 2,   min: 0, max: 100 },
  ph:             { base: 6.5,   amplitude: 0.5, noise: 0.1, min: 5, max: 8 },
  water_level:    { base: 70,    amplitude: 5,   noise: 1,   min: 0, max: 100 },
  battery:        { base: 95,    amplitude: 2,   noise: 0.5, min: 0, max: 100 }
};

const MODULES_LOGIC = {
  'temperature_humidity': ['temp', 'humidity', 'CO2', 'battery'],
  'soil_probe':           ['soil_moisture', 'ph', 'battery'],
  'water_tank':           ['water_level', 'battery'],
  'grow_light':           ['lux', 'battery'],
};

function generateValue(type, prevValue) {
  const cfg = SENSOR_CONFIG[type];
  if (!cfg) return null;

  const hour = new Date().getHours();
  const dailyCycle = Math.sin(((hour - 6) / 24) * 2 * Math.PI);
  let base = cfg.base + cfg.amplitude * dailyCycle;

  if (prevValue !== undefined && prevValue !== null) {
    base = prevValue * 0.8 + base * 0.2;
  }

  const noise = (Math.random() - 0.5) * 2 * cfg.noise;
  let value = Math.max(cfg.min, Math.min(cfg.max, base + noise));

  const decimals = (type === 'ph' || type === 'temp' || type === 'soil_moisture') ? 1 : 0;
  return parseFloat(value.toFixed(decimals));
}

const state = {
  prevValues: {},
  intervals: {}
};

async function persistModuleReadings(device, readings) {
  try {
    await query('UPDATE devices SET last_seen = NOW() WHERE id = $1', [device.id]);

    for (const [type, value] of Object.entries(readings)) {
      const sensorRes = await query(
          'SELECT id FROM sensors WHERE device_id = $1 AND type = $2',
          [device.id, type]
      );

      if (sensorRes.rows[0]) {
        await query(
            'INSERT INTO sensor_readings (sensor_id, value, timestamp) VALUES ($1, $2, NOW())',
            [sensorRes.rows[0].id, value]
        );
      }
    }
  } catch (err) {
  }
}

// ── Головний цикл симулятора для конкретної теплиці ──────────────────────────
async function startSimulator(greenhouseId, io, intervalMs = 5000) {
  if (state.intervals[greenhouseId]) return;

  const tick = async () => {
    try {
      const devicesRes = await query(
          'SELECT id, type, device_uid FROM devices WHERE greenhouse_id = $1',
          [greenhouseId]
      );

      const allReadingsForSocket = { timestamp: new Date().toISOString() };

      for (const device of devicesRes.rows) {
        const moduleTypes = MODULES_LOGIC[device.type] || [];
        const deviceReadings = {};

        for (const type of moduleTypes) {
          const prev = state.prevValues[device.id]?.[type];
          const val = generateValue(type, prev);

          deviceReadings[type] = val;
          allReadingsForSocket[type] = val; // Формуємо спільний пакет для фронтенду

          if (!state.prevValues[device.id]) state.prevValues[device.id] = {};
          state.prevValues[device.id][type] = val;
        }

        await persistModuleReadings(device, deviceReadings);
      }

      io.to(`greenhouse:${greenhouseId}`).emit('sensor:update', allReadingsForSocket);

    } catch (err) {
      console.error(`[Simulator Error ${greenhouseId}]:`, err.message);
    }
  };

  state.intervals[greenhouseId] = setInterval(tick, intervalMs);
  console.log(`  [Simulator] Запущено для теплиці: ${greenhouseId}`);
}

function stopSimulator(greenhouseId) {
  if (state.intervals[greenhouseId]) {
    clearInterval(state.intervals[greenhouseId]);
    delete state.intervals[greenhouseId];
  }
}

function getCurrentReadings(greenhouseId) {
  const ghState = state.prevValues;
  const result = {};
  for (const [deviceId, values] of Object.entries(ghState)) {
    Object.assign(result, values);
  }
  return Object.keys(result).length > 0 ? result : null;
}

async function startAllSimulators(io, intervalMs = 50000) {
  try {
    const res = await query(`SELECT id FROM greenhouses`);
    for (const row of res.rows) {
      await startSimulator(row.id, io, intervalMs);
    }
    console.log(`  [Simulator] Активно для ${res.rows.length} теплиць`);
  } catch (err) {
    console.warn('  [Simulator Start All Error]:', err.message);
  }
}

module.exports = {
  startSimulator,
  stopSimulator,
  startAllSimulators,
  getCurrentReadings,
  SENSOR_CONFIG,
};