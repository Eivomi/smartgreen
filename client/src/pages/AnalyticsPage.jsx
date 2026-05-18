import { useEffect, useState } from 'react';
import { Line, Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement,
  BarElement, Tooltip, Legend, Filler,
} from 'chart.js';
import { format } from 'date-fns';
import { uk } from 'date-fns/locale';
import useGreenhouseStore from '../context/greenhouseStore';
import api from '../utils/api';
import clsx from 'clsx';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Tooltip, Legend, Filler);

const PARAMS = [
  { key: 'temp', label: 'Температура', unit: '°C', color: '#1c86fa' },
  { key: 'humidity', label: 'Вологість', unit: '%', color: '#32b4f0' },
  { key: 'CO2', label: 'CO₂', unit: 'ppm', color: '#f07530' },
  { key: 'lux', label: 'Освітленість', unit: 'lux', color: '#fbbf24' },
  { key: 'soil_moisture', label: 'Вологість ґрунту', unit: '%', color: '#a06828' },
  { key: 'water_level', label: 'Рівень води', unit: '%', color: '#67e8f9' },
  { key: 'ph', label: 'pH ґрунту', unit: 'pH', color: '#c084fc' },
  { key: 'battery', label: 'Заряд батареї', unit: '%', color: '#f87171' },
];

const PERIODS = [
  { key: '24h', label: '24 год' },
  { key: '7d', label: '7 днів' },
  { key: '30d', label: '30 днів' },
];

const chartOpts = (unit, period) => ({
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { display: false },
    tooltip: {
      backgroundColor: '#122917',
      borderColor: 'rgba(60,160,72,0.3)',
      borderWidth: 1,
      titleColor: '#8dbb95',
      bodyColor: '#c8f2cd',
      callbacks: { label: ctx => `${ctx.parsed.y.toFixed(1)} ${unit}` },
    },
  },
  scales: {
    x: {
      ticks: {
        color: '#ffffff',
        font: { size: 10 },
        maxRotation: 0,
        autoSkip: true,
        maxTicksLimit: period === '24h' ? 12 : 7 // Обмежуємо кількість міток для чистоти
      },
      grid: { color: 'rgba(60,160,72,0.06)' }
    },
    y: {
      beginAtZero: false,
      ticks: { color: '#ffffff', font: { size: 10 } },
      grid: { color: 'rgba(60,160,72,0.08)' }
    },
  },
});

export default function AnalyticsPage() {
  const { activeId } = useGreenhouseStore();
  const [param, setParam] = useState('temp');
  const [period, setPeriod] = useState('7d');

  const [histData, setHistData] = useState([]);
  const [compareData, setCompareData] = useState([]);
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(false);

  const currentParam = PARAMS.find(p => p.key === param);
  const currentPeriodLabel = PERIODS.find(p => p.key === period)?.label;

  useEffect(() => {
    if (!activeId) return;
    fetchHistory();
    fetchCompare();
    fetchResources();
  }, [activeId, param, period]);

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/sensors/${activeId}/history`, { params: { sensor_type: param, period } });
      setHistData(data);
    } catch (err) {
      console.error("Помилка завантаження історії:", err.message);
    }
    setLoading(false);
  };

  const fetchCompare = async () => {
    try {
      const { data } = await api.get(`/sensors/${activeId}/compare`, { params: { sensor_type: param } });
      setCompareData(data);
    } catch (err) {
      console.error("Помилка завантаження порівняння:", err.message);
    }
  };

  const fetchResources = async () => {
    try {
      const { data } = await api.get(`/greenhouses/${activeId}/resources`, { params: { period } });
      setResources(data);
    } catch (err) {
      console.error("Помилка завантаження ресурсів:", err.message);
    }
  };

  const labels = histData.map(d => {
    const dt = new Date(d.time_bucket);
    if (period === '30d' || period === '7d') {
      return format(dt, 'd MMM', { locale: uk });
    }
    return format(dt, 'HH:mm', { locale: uk });
  });

  const lineData = {
    labels,
    datasets: [{
      label: currentParam?.label,
      data: histData.map(d => parseFloat(d.avg_value)),
      borderColor: currentParam?.color,
      backgroundColor: currentParam?.color + '18',
      tension: 0.4,
      fill: true,
      pointRadius: 0,
      pointHoverRadius: 5,
      spanGaps: true,
      pointBackgroundColor: currentParam?.color,
    }],
  };

  const dowLabels = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
  const currentWeek = Array(7).fill(0);
  const prevWeek = Array(7).fill(0);

  if (Array.isArray(compareData)) {
    compareData.forEach(r => {
      const idx = parseInt(r.dow);
      if (r.period === 'current') currentWeek[idx] = parseFloat(r.avg_value);
      else prevWeek[idx] = parseFloat(r.avg_value);
    });
  }

  const barData = {
    labels: dowLabels,
    datasets: [
      { label: 'Поточний тиждень', data: currentWeek, backgroundColor: currentParam?.color + 'b0' },
      { label: 'Попередній тиждень', data: prevWeek, backgroundColor: currentParam?.color + '35' },
    ],
  };

  const safeResources = Array.isArray(resources) ? resources : [];
  const water = safeResources.find(r => r.resource_type === 'water');
  const elec = safeResources.find(r => r.resource_type === 'electricity');

  return (
      <div className="space-y-6 animate-fade-in text-white">
        {/* Селектори параметрів */}
        <div className="flex flex-wrap gap-3 items-center justify-between">
          <div className="flex flex-wrap gap-2">
            {PARAMS.map(p => (
                <button key={p.key} onClick={() => setParam(p.key)}
                        className={clsx('px-3 py-1.5 rounded-full text-xs border transition-all',
                            param === p.key
                                ? 'bg-white/20 border-white text-white'
                                : 'bg-transparent border-white/20 text-white/70 hover:text-white hover:border-white/50'
                        )}>
                  {p.label}
                </button>
            ))}
          </div>
          {/* Селектори періодів */}
          <div className="flex gap-1 bg-white/5 p-1 rounded-xl border border-white/10">
            {PERIODS.map(p => (
                <button key={p.key} onClick={() => setPeriod(p.key)}
                        className={clsx('px-4 py-1.5 rounded-lg text-xs transition-all',
                            period === p.key ? 'bg-white/20 text-white font-bold' : 'text-white/60 hover:text-white'
                        )}>
                  {p.label}
                </button>
            ))}
          </div>
        </div>

        {/* Головний графік динаміки */}
        <div className="card bg-white/5 border-white/10 backdrop-blur-sm p-6 rounded-3xl">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-white">Динаміка: {currentParam?.label}</h2>
            {loading && <span className="text-xs text-white/50 animate-pulse">Оновлення даних...</span>}
          </div>
          <div style={{ height: 300 }}>
            {histData.length > 0
                ? <Line data={lineData} options={chartOpts(currentParam?.unit, period)} />
                : <div className="h-full flex flex-col items-center justify-center text-white/40 border border-white/5 border-dashed rounded-2xl">
                  <span className="text-sm">Збір даних...</span>
                  <span className="text-[10px] mt-1 text-center">Графік з'явиться після запису перших значень</span>
                </div>
            }
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Порівняння тижнів */}
          <div className="card bg-white/5 border-white/10 p-6 rounded-3xl">
            <p className="text-lg font-semibold text-white mb-6">Порівняння за днями тижня</p>
            <div style={{ height: 200 }}>
              <Bar data={barData} options={{
                ...chartOpts(currentParam?.unit, '7d'),
                plugins: {
                  ...chartOpts(currentParam?.unit, '7d').plugins,
                  legend: {
                    display: true,
                    position: 'bottom',
                    labels: { color: '#ffffff', boxWidth: 8, font: { size: 10 }, padding: 20 },
                  },
                },
              }} />
            </div>
          </div>

          <div className="card bg-white/5 border-white/10 p-6 rounded-3xl">
            <p className="text-lg font-semibold text-white mb-6">Витрати ресурсів ({currentPeriodLabel})</p>

            {/* Верхні картки з цифрами */}
            <div className="grid grid-cols-3 gap-3 mb-8">
              {[
                { label: 'Вода', value: water?.total ?? '0', unit: 'л', delta: water?.delta, ok: true },
                { label: 'Електрика', value: elec?.total ?? '0', unit: 'кВт·г', delta: elec?.delta, ok: true },
                { label: 'Аптайм', value: '98', unit: '%', delta: '↑ стабільно', ok: true },
              ].map(r => (
                  <div key={r.label} className="bg-white/5 p-4 rounded-2xl border border-white/5">
                    <div className="text-xl font-bold text-white tabular-nums">
                      {r.value} <span className="text-[10px] font-normal opacity-50">{r.unit}</span>
                    </div>
                    <div className="text-[10px] text-white/50 mt-1 uppercase tracking-wider">{r.label}</div>
                    <div className="text-[10px] mt-2 font-medium" style={{ color: r.ok ? '#4ade80' : '#fb923c' }}>
                      {r.delta ?? 'фактичні дані'}
                    </div>
                  </div>
              ))}
            </div>

            {/* Прогрес-бари з новими лімітами */}
            <div className="space-y-5">
              {[
                {
                  label: 'Вода',
                  used: parseFloat(water?.total || 0),
                  // Динамічний ліміт: 24г -> 20л, 7д -> 140л, 30д -> 600л
                  max: period === '24h' ? 120 : period === '7d' ? 540 : 2000,
                  color: '#32b4f0',
                  unit: 'л'
                },
                {
                  label: 'Електрика',
                  used: parseFloat(elec?.total || 0),
                  // Динамічний ліміт: 24г -> 5кВт, 7д -> 35кВт, 30д -> 150кВт
                  max: period === '24h' ? 25 : period === '7d' ? 235 : 650,
                  color: '#fbbf24',
                  unit: 'кВт·год'
                },
              ].map(r => (
                  <div key={r.label}>
                    <div className="flex justify-between text-xs text-white mb-2">
                      <span className="opacity-60">{r.label}</span>
                      <span className="font-mono">{r.used} / {r.max} {r.unit}</span>
                    </div>
                    <div className="h-1.5 bg-white/10 rounded-full">
                      <div className="h-full rounded-full transition-all duration-1000 shadow-[0_0_8px] shadow-current"
                           style={{
                             width: `${Math.min((r.used / r.max) * 100, 100)}%`,
                             background: r.color,
                             color: r.color
                           }} />
                    </div>
                  </div>
              ))}
            </div>
          </div>
        </div>
      </div>
  );
}