import { useEffect, useState } from 'react';
import { AlertTriangle, Info, XCircle, Radio } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { uk } from 'date-fns/locale';
import useGreenhouseStore from '../context/greenhouseStore';
import clsx from 'clsx';
import {
  Thermometer, Droplets, Wind, Sun, Camera,
  Droplet, Fan, Lightbulb, Beaker
} from 'lucide-react';

const SENSOR_META = {
  temp:          { label: 'Температура',       unit: '°C',  color: '#f97316', min: 15, max: 40 },
  humidity:      { label: 'Вологість',         unit: '%',   color: '#38bdf8', min: 30, max: 95 },
  CO2:           { label: 'CO₂',               unit: 'ppm', color: '#a3e635', min: 400, max: 1800 },
  lux:           { label: 'Освітленість',       unit: 'lux', color: '#fbbf24', min: 0,  max: 60000 },
  soil_moisture: { label: 'Вологість ґрунту',   unit: '%',   color: '#86efac', min: 20, max: 90 },
  ph:            { label: 'pH',                 unit: 'pH',  color: '#c084fc', min: 5,  max: 8 },
  water_level:   { label: 'Резервуар',          unit: '%',   color: '#67e8f9', min: 0,  max: 100 },
  battery:       { label: 'Заряд модуля',       unit: '%',   color: '#f87171', min: 0,  max: 100 },
};

const deviceIcons = {
  temperature_humidity: { icon: Thermometer, color: 'text-orange-400' },
  soil_probe:           { icon: Droplets,    color: 'text-emerald-400' },
  soil_moisture:        { icon: Droplets,    color: 'text-emerald-400' },
  SOIL_MOISTURE:        { icon: Droplets,    color: 'text-emerald-400' },
  water_tank:           { icon: Droplet,     color: 'text-blue-500' },
  CO2:                  { icon: Wind,        color: 'text-blue-300' },
  lux:                  { icon: Sun,         color: 'text-yellow-400' },
  camera:               { icon: Camera,      color: 'text-purple-400' },
  pump:                 { icon: Droplet,     color: 'text-blue-500' },
  fan:                  { icon: Fan,         color: 'text-cyan-400' },
  grow_light:           { icon: Lightbulb,   color: 'text-amber-300' },
  fertilizer_pump:      { icon: Beaker,      color: 'text-pink-400' }
};

function DeviceIcon({ type }) {
  const config = deviceIcons[type] || { icon: Radio, color: 'text-white/40' };
  const Icon = config.icon;
  return <Icon size={22} className={config.color} />;
}

const severityIcon = { info: Info, warning: AlertTriangle, critical: XCircle };
const severityClass = {
  info: 'border-l-blue-400 text-white',
  warning: 'border-l-orange-400 text-white',
  critical: 'border-l-red-500 text-white',
};

// ── Спарклайн (міні-графік) ──────────────────────────
function Sparkline({ history, color, min, max }) {
  if (!history || history.length < 2) return null;
  const W = 100, H = 32, PAD = 2;
  const range = (max - min) || 1;
  const pts = history.map((v, i) => {
    const x = PAD + (i / (history.length - 1)) * (W - PAD * 2);
    const y = H - PAD - ((v - min) / range) * (H - PAD * 2);
    return `${x},${y}`;
  });
  return (
      <svg width={W} height={H} className="opacity-60">
        <polyline
            points={pts.join(' ')}
            fill="none"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
      </svg>
  );
}

function SensorRow({ type, value, history }) {
  const meta = SENSOR_META[type];
  if (!meta) return null;

  const hasValue = value !== null && value !== undefined;
  const pct = hasValue
      ? Math.max(0, Math.min(100, ((value - meta.min) / (meta.max - meta.min)) * 100))
      : 0;

  const fmt = !hasValue ? '—'
      : type === 'ph' ? value?.toFixed(2)
          : type === 'temp' || type === 'soil_moisture' || type === 'water_level' || type === 'battery' ? value?.toFixed(1)
              : type === 'lux' ? (value > 1000 ? `${(value / 1000).toFixed(1)}k` : Math.round(value))
                  : Math.round(value);

  return (
      <div className="bg-white/5 border border-white/10 flex items-center gap-4 px-5 py-4 rounded-2xl hover:bg-white/10 transition-all">
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline justify-between mb-2">
            <span className="text-xs font-bold text-white uppercase tracking-wider">{meta.label}</span>
            <span className="text-lg font-bold text-white tabular-nums">
                        {fmt} <span className="text-[10px] font-medium text-white/40">{meta.unit}</span>
                    </span>
          </div>
          <div className="h-1 bg-white/10 rounded-full overflow-hidden">
            <div
                className="h-full rounded-full transition-all duration-700 shadow-[0_0_8px_rgba(255,255,255,0.2)]"
                style={{ width: `${pct}%`, backgroundColor: hasValue ? meta.color : 'transparent' }}
            />
          </div>
        </div>
        <div className="flex-shrink-0 hidden sm:block ml-2">
          <Sparkline history={history} color={meta.color} min={meta.min} max={meta.max} />
        </div>
      </div>
  );
}

export default function Dashboard() {
  const {
    sensors,
    alerts,
    devices,
    fetchAlerts,
    fetchDevices,
    fetchLatestSensors,
    activeId
  } = useGreenhouseStore();

  const [history, setHistory] = useState({});

  useEffect(() => {
    if (activeId) {
      fetchLatestSensors();
      fetchAlerts();
      fetchDevices();
    }
  }, [activeId, fetchLatestSensors, fetchAlerts, fetchDevices]);

  useEffect(() => {
    const unsub = useGreenhouseStore.subscribe(
        (state) => state.sensors,
        (newSensors) => {
          if (!activeId) return;
          setHistory(prev => {
            const next = { ...prev };
            Object.keys(newSensors).forEach(type => {
              if (!SENSOR_META[type]) return;
              const obj = newSensors[type];
              const val = (obj && typeof obj === 'object') ? obj.value : obj;

              if (typeof val === 'number') {
                const arr = prev[type] ? [...prev[type], val] : [val];
                next[type] = arr.slice(-30); // Зберігаємо останні 30 значень
              }
            });
            return next;
          });
        }
    );
    return unsub;
  }, [activeId]);

  const getSensorValue = (key) => {
    const data = sensors[key];
    if (data === undefined || data === null) return undefined;
    return typeof data === 'object' ? data.value : data;
  };

  const temp = getSensorValue('temp');
  const humidity = getSensorValue('humidity');
  const ph = getSensorValue('ph');

  const activeSensorTypes = (activeId && sensors)
      ? Object.keys(sensors).filter(key => SENSOR_META[key])
      : [];

  return (
      <div className="space-y-8 animate-fade-in text-white pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* Головна картка температури */}
          <div className="lg:col-span-1 card bg-white/5 border-white/10 flex items-center gap-8 p-8 min-h-[180px]">
            <div className="relative flex-shrink-0">
              <svg width="130" height="130" viewBox="0 0 110 110">
                <circle cx="55" cy="55" r="46" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="8"/>
                <circle
                    cx="55" cy="55" r="46" fill="none" stroke="#4ade80" strokeWidth="8"
                    strokeDasharray={`${temp !== undefined ? ((temp - 15) / 25) * 289 : 0} 289`}
                    strokeLinecap="round" transform="rotate(-90 55 55)"
                    style={{ transition: 'stroke-dasharray 1s ease' }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-bold text-white tabular-nums leading-none">
                {temp !== undefined ? temp.toFixed(1) + '°' : '—'}
              </span>
                <span className="text-xs text-white/60 mt-1 uppercase tracking-wider">Темп.</span>
              </div>
            </div>
            <div className="flex-1">
              <p className="text-xl font-bold text-white mb-4">Теплиця зараз</p>
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <p className="text-xs text-white/50 uppercase tracking-tighter">Вологість повітря</p>
                  <p className="text-2xl font-semibold text-white">
                    {humidity !== undefined ? humidity.toFixed(0) + ' %' : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-white/50 uppercase tracking-tighter">pH ґрунту</p>
                  <p className="text-2xl font-semibold text-white">
                    {ph !== undefined ? ph.toFixed(1) + ' pH' : '—'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Рядки датчиків з графіками */}
          <div className="lg:col-span-2 grid grid-cols-1 xl:grid-cols-2 gap-4">
            {activeSensorTypes.length === 0 ? (
                <div className="col-span-full flex items-center justify-center border border-white/5 border-dashed rounded-2xl">
                  <p className="text-white/40 text-sm">Очікування даних від датчиків...</p>
                </div>
            ) : (
                activeSensorTypes.map(type => (
                    <SensorRow
                        key={type}
                        type={type}
                        value={getSensorValue(type)}
                        history={history[type] || []}
                    />
                ))
            )}
          </div>
        </div>

        <div className="w-full mt-8">
          <div className="card bg-white/5 border border-white/10 p-8 rounded-[2rem] shadow-2xl">
            <div className="flex items-center justify-between mb-8 px-2">
              <p className="text-xl font-bold text-white uppercase tracking-[0.2em]">Останні події</p>
              <div className="flex items-center gap-3">
                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_#10b981]" />
                <span className="text-[10px] text-white/30 uppercase font-bold tracking-widest">Live Monitoring</span>
              </div>
            </div>

            <div className="space-y-4">
              {alerts && alerts.length > 0 ? (
                  // Додаємо slice(0, 5), щоб показати лише останні 5 подій
                  alerts.slice(0, 5).map((alert) => {
                    // КРИТИЧНО: Перевіряємо, чи існує об'єкт alert перед доступом до level
                    if (!alert) return null;

                    return (
                        <div
                            key={alert.id}
                            className="flex items-center gap-4 p-4 bg-white/5 rounded-2xl border border-white/5"
                        >
                          <div className={clsx(
                              "w-2 h-2 rounded-full shrink-0",
                              alert?.level === 'critical' ? "bg-red-500 shadow-[0_0_8px_#ef4444]" :
                                  alert?.level === 'warning' ? "bg-amber-500" : "bg-emerald-500"
                          )} />

                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-white/90 font-medium truncate">
                              {alert?.message || 'Повідомлення без тексту'}
                            </p>
                            <p className="text-[10px] text-white/30 uppercase tracking-wider mt-1">
                              {alert?.created_at ? new Date(alert.created_at).toLocaleString('uk-UA') : 'Щойно'}
                            </p>
                          </div>
                        </div>
                    );
                  })
              ) : (
                  <div className="py-10 text-center border-2 border-dashed border-white/5 rounded-3xl">
                    <p className="text-xs text-white/20 uppercase tracking-widest">Подій не зафіксовано</p>
                  </div>
              )}
            </div>
          </div>
        </div>
      </div>
  );
}