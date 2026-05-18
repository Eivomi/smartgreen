import { useEffect, useState } from 'react';
import {
  Plus, Power, Zap, Calendar, Trash2, X, ChevronDown
} from 'lucide-react';
import useGreenhouseStore from '../context/greenhouseStore';
import toast from 'react-hot-toast';
import clsx from 'clsx';

const WEEK_DAYS = [ 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб','Нд'];

// Словник перекладу
const DEVICE_FUNCTIONS = {
  water_pump: 'Полив',
  fan: 'Вентиляція',
  grow_light: 'Освітлення',
  fertilizer_pump: 'Подача добрив'
};
const SENSOR_LABELS = {
  temp: 'температура',
  lux: 'освітленість',
  soil_moisture: 'вологість ґрунту',
  ph: 'pH ґрунту',
};

const OPERATOR_LABELS = {
  '>': 'вище',
  '<': 'нижче',
};

const CONTROLLABLE_TYPES = Object.keys(DEVICE_FUNCTIONS);
const AUTO_ACTIONS = {
  temp: { deviceType: 'fan', label: 'Вентиляція' },
  soil_moisture: { deviceType: 'water_pump', label: 'Полив' },
  lux: { deviceType: 'grow_light', label: 'Освітлення' },
  ph: { deviceType: 'fertilizer_pump', label: 'Подача добрив' }
};

const ALLOWED_SENSORS = Object.keys(AUTO_ACTIONS);

function CustomSelect({ options, value, onChange, className }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
      <div className="relative w-full" onMouseLeave={() => setIsOpen(false)}>
        <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            className={clsx(className, "flex justify-between items-center w-full")}
        >
          <span>{options.find(o => o.value === value)?.label || 'Оберіть...'}</span>
          <ChevronDown size={16} className={clsx("transition-transform", isOpen && "rotate-180")} />
        </button>

        {isOpen && (
            <div className="absolute top-[calc(100%+8px)] left-0 w-full bg-emerald-800 border border-emerald-600 rounded-xl overflow-hidden z-50 shadow-2xl animate-fade-in">
              {options.map(opt => (
                  <div
                      key={opt.value}
                      onClick={() => {
                        onChange(opt.value);
                        setIsOpen(false);
                      }}
                      className={clsx(
                          "px-4 py-3 cursor-pointer text-white transition-colors",
                          value === opt.value ? "bg-emerald-600 font-bold" : "hover:bg-emerald-700"
                      )}
                  >
                    {opt.label}
                  </div>
              ))}
            </div>
        )}
      </div>
  );
}

function AddRuleModal({ isOpen, onClose, sensors, devices, onAdd }) {
  const [form, setForm] = useState({
    trigger_sensor_id: '',
    operator: '>',
    threshold: '',
    action_device_id: '',
  });

  if (!isOpen) return null;

  const handleSensorChange = (sensorId) => {
    const selectedSensor = sensors.find(s => s.id === sensorId);
    if (!selectedSensor) return;

    const actionConfig = AUTO_ACTIONS[selectedSensor.type];
    const targetDevice = devices.find(d => d.type === actionConfig?.deviceType);

    setForm(f => ({
      ...f,
      trigger_sensor_id: sensorId,
      action_device_id: targetDevice ? targetDevice.id : '',
      operator: (selectedSensor.type === 'temp' || selectedSensor.type === 'lux') ? '>' : '<'
    }));
  };

  return (
      <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={onClose}>
        <div className="bg-[#0d1f13] border border-white/10 rounded-3xl p-8 w-full max-w-md" onClick={e => e.stopPropagation()}>
          <div className="flex items-center justify-between mb-8">
            <p className="text-lg font-bold uppercase tracking-widest text-white">Автоматизація</p>
            <button onClick={onClose} className="text-white/40 hover:text-white"><X size={20}/></button>
          </div>

          <div className="space-y-6">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-white/40 block mb-2">Якщо показник</label>
              <select
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none"
                  value={form.trigger_sensor_id}
                  onChange={e => handleSensorChange(e.target.value)}
              >
                <option value="">Оберіть параметр</option>
                {sensors
                    .filter(s => ALLOWED_SENSORS.includes(s.type))
                    .map(s => (
                        <option key={s.id} value={s.id} className="bg-[#0d1f13]">
                          {SENSOR_LABELS[s.type] || s.type}
                        </option>
                    ))}
              </select>
            </div>

            <div className="flex gap-3 items-center">
              <div className="flex-1">
                <select
                    className="w-full h-[52px] bg-white/10 border border-white/10 rounded-xl px-4 text-white focus:outline-none cursor-pointer appearance-none"
                    value={form.operator}
                    onChange={e => setForm(f => ({ ...f, operator: e.target.value }))}
                >
                  <option value=">">Вище</option>
                  <option value="<">Нижче</option>
                </select>
              </div>

              <div className="flex-1">
                <input
                    type="number"
                    className="w-full h-[52px] bg-white/5 border border-white/10 rounded-xl px-4 text-white focus:outline-none focus:border-white/30"
                    placeholder="Значення"
                    value={form.threshold}
                    onChange={e => setForm(f => ({ ...f, threshold: e.target.value }))}
                />
              </div>
            </div>

            {form.trigger_sensor_id && (
                <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl animate-fade-in">
                  <p className="text-[10px] uppercase font-bold text-white tracking-widest mb-1">Система виконає дію:</p>
                  <p className="text-sm text-white font-medium">
                    Увімкнути <span className="text-emerald-400">
                  {AUTO_ACTIONS[sensors.find(s => s.id === form.trigger_sensor_id)?.type]?.label}
                </span>
                  </p>
                  {!form.action_device_id && (
                      <p className="text-[9px] text-red-400 mt-2">Попередження: пристрій для цієї дії не підключено!</p>
                  )}
                </div>
            )}
          </div>

          <button
              onClick={() => onAdd(form)}
              disabled={!form.action_device_id || !form.threshold}
              className="w-full mt-8 py-4 bg-white text-black rounded-xl font-bold uppercase tracking-widest text-xs hover:bg-white/90 disabled:opacity-20 transition-all"
          >
            Активувати сценарій
          </button>
        </div>
      </div>
  );
}

function AddScheduleModal({ isOpen, onClose, devices, onAdd }) {
  const [form, setForm] = useState({
    device_id: '',
    start_time: '08:00',
    end_time: '10:00',
    days_of_week: [1, 2, 3, 4, 5],
  });
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const toggleDay = (idx) => {
    setForm(f => ({
      ...f,
      days_of_week: f.days_of_week.includes(idx)
          ? f.days_of_week.filter(d => d !== idx)
          : [...f.days_of_week, idx].sort(),
    }));
  };

  const handleSubmit = async () => {
    if (!form.device_id) return toast.error('Оберіть пристрій');
    if (!form.days_of_week.length) return toast.error('Оберіть хоча б один день');
    setSaving(true);
    try {
      await onAdd(form);
      toast.success('Подію додано до розкладу');
      onClose();
    } catch (err) { toast.error(String(err)); }
    setSaving(false);
  };

  return (
      <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={onClose}>
        <div className="bg-[#0d1f13] border border-white/10 rounded-3xl p-8 w-full max-w-md" onClick={e => e.stopPropagation()}>
          <div className="flex items-center justify-between mb-6">
            <p className="text-lg font-bold uppercase tracking-widest text-white">Нова подія</p>
            <button onClick={onClose} className="text-white/40 hover:text-white"><X size={20}/></button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-white/40 block mb-2">Пристрій</label>
              <select
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none"
                  value={form.device_id}
                  onChange={e => setForm(f => ({ ...f, device_id: e.target.value }))}
              >
                <option value="" className="bg-[#0d1f13]">Оберіть пристрій</option>
                {devices
                    .filter(d => CONTROLLABLE_TYPES.includes(d.type))
                    .map(d => (
                        <option key={d.id} value={d.id} className="bg-[#0d1f13]">{d.name}</option>
                    ))}
              </select>
            </div>

            <div className="flex gap-3">
              <div className="flex-1">
                <label className="text-[10px] font-bold uppercase tracking-widest text-white/40 block mb-2">Початок</label>
                <input
                    type="time"
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none"
                    value={form.start_time}
                    onChange={e => setForm(f => ({ ...f, start_time: e.target.value }))}
                />
              </div>
              <div className="flex-1">
                <label className="text-[10px] font-bold uppercase tracking-widest text-white/40 block mb-2">Кінець</label>
                <input
                    type="time"
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none"
                    value={form.end_time}
                    onChange={e => setForm(f => ({ ...f, end_time: e.target.value }))}
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-widest text-white/40 block mb-3">Дні тижня</label>
              <div className="flex gap-2">
                {WEEK_DAYS.map((day, idx) => (
                    <button
                        key={idx}
                        onClick={() => toggleDay(idx)}
                        className={clsx(
                            'flex-1 py-2 rounded-xl text-[11px] font-bold uppercase transition-all border',
                            form.days_of_week.includes(idx)
                                ? 'bg-white text-black border-white'
                                : 'bg-white/5 text-white/40 border-white/10 hover:border-white/20'
                        )}
                    >
                      {day}
                    </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex gap-3 mt-8">
            <button onClick={onClose} className="flex-1 py-3 border border-white/10 rounded-xl text-white/60 hover:bg-white/5 font-bold uppercase tracking-widest text-xs">
              Скасувати
            </button>
            <button
                disabled={saving}
                onClick={handleSubmit}
                className="flex-1 py-3 bg-white text-black rounded-xl font-bold uppercase tracking-widest text-xs hover:bg-white/90 transition-all"
            >
              {saving ? 'Збереження...' : 'Зберегти'}
            </button>
          </div>
        </div>
      </div>
  );
}

export default function ControlsPage() {
  const {
    activeId, devices, rules, schedules, sensors,
    fetchDevices, fetchRules, fetchSchedules,
    toggleDeviceManual, addRule, deleteRule, addSchedule, deleteSchedule,
  } = useGreenhouseStore();

  const [toggling, setToggling]         = useState({});
  const [ruleModalOpen, setRuleModal]   = useState(false);
  const [schedModalOpen, setSchedModal] = useState(false);

  useEffect(() => {
    if (activeId) { fetchDevices(); fetchRules(); fetchSchedules(); }
  }, [activeId]);

  const sensorList = Object.entries(sensors).map(([type, data]) => ({
    id: data?.sensor_id || type,
    type,
    unit: data?.unit || '',
    ...data,
  }));

  const handleToggleManual = async (dev) => {
    if (dev.status === 'offline' || dev.status === 'inactive') return toast.error('Пристрій недоступний');
    setToggling(t => ({ ...t, [dev.id]: true }));
    try {
      const newStatus = (dev.device_status === 'ON' || dev.status === 'ON') ? 'OFF' : 'ON';
      await toggleDeviceManual(dev.id, newStatus);
    } catch (err) {
      toast.error(`Помилка: ${String(err)}`);
    } finally {
      setToggling(t => ({ ...t, [dev.id]: false }));
    }
  };

  return (
      <div className="space-y-8 animate-fade-in text-white">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

          {/* Ручне керування */}
          <div className="bg-white/5 border border-white/10 p-8 rounded-3xl">
            <div className="flex items-center gap-3 mb-6">
              <Power size={20} className="text-white/60" />
              <p className="text-xl font-bold uppercase tracking-widest">Ручне керування</p>
            </div>

            <div className="space-y-3">
              {devices.filter(d => d.is_active !== false && CONTROLLABLE_TYPES.includes(d.type)).length === 0 && (
                  <p className="text-sm text-white/30 py-10 text-center uppercase tracking-widest">Немає керованих пристроїв</p>
              )}

              {devices
                  .filter(d => d.is_active !== false && CONTROLLABLE_TYPES.includes(d.type))
                  .map(dev => {
                    const isOn = dev.status === 'ON';
                    const functionName = DEVICE_FUNCTIONS[dev.type] || dev.type;

                    return (
                        <div key={dev.id} className="bg-white/5 border border-white/5 px-5 py-4 rounded-2xl flex items-center gap-4 transition-all hover:bg-white/10">
                          <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center text-[10px] font-bold text-white/60 flex-shrink-0 uppercase tracking-tighter border border-white/5">
                            {functionName.slice(0, 3)}
                          </div>

                          <div className="flex-1 min-w-0">
                            <p className="text-md font-bold text-white truncate">{functionName}</p>
                            <p className="text-[10px] text-white/40 uppercase tracking-tight">{dev.name}</p>
                          </div>

                          <div className="flex flex-col items-end gap-1 mr-3">
                        <span className={isOn ? 'text-[9px] font-bold uppercase tracking-widest white' : 'text-[9px] font-bold uppercase tracking-widest text-white/30'}>
                          {isOn ? 'ON' : 'OFF'}
                        </span>
                          </div>

                          <button
                              disabled={toggling[dev.id]}
                              onClick={() => handleToggleManual(dev)}
                              className={`relative w-12 h-6 rounded-full transition-all duration-300 border focus:outline-none flex-shrink-0 ${
                                  isOn ? "bg-white border-white" : "bg-transparent border-white/20"
                              }`}
                          >
                            <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full transition-all duration-300 ${
                                isOn ? "bg-black translate-x-6" : "bg-white/20 translate-x-0"
                            }`} />
                          </button>
                        </div>
                    );
                  })}
            </div>
          </div>

          {/* Автоматизація (Rules) - ТУТ ЗМІНЕНО ВІДОБРАЖЕННЯ НА РЕЧЕННЯ */}
          <div className="bg-white/5 border border-white/10 p-8 rounded-3xl">
            <div className="flex items-center justify-between mb-8">
              <div className="flex items-center gap-3">
                <Zap size={20} className="text-white/60" />
                <p className="text-xl font-bold uppercase tracking-widest">Автоматизація</p>
              </div>
              <button
                  onClick={() => setRuleModal(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all"
              >
                <Plus size={14}/> Сценарій
              </button>
            </div>

            <div className="space-y-3">
              {rules.length === 0 && (
                  <p className="text-sm text-white/30 py-10 text-center uppercase tracking-widest">Сценарії відсутні</p>
              )}
              {rules.map(rule => (
                  <div key={rule.id} className="bg-white/5 border border-white/10 px-5 py-4 rounded-2xl flex items-start gap-4 transition-all hover:bg-white/10">
                    <div className="flex-1 min-w-0">
                      {/* Відображення як зрозуміле речення */}
                      <p className="text-sm text-white font-medium leading-relaxed">
                        Якщо <span className="white">{SENSOR_LABELS[rule.trigger_sensor_type] || 'показник'}</span>{' '}
                        {OPERATOR_LABELS[rule.operator] || rule.operator}{' '}
                        <span className="white">{Math.round(rule.threshold)}</span>
                        {sensors[rule.trigger_sensor_type]?.unit || ''}
                      </p>
                      <div className="flex items-center gap-2 mt-2 pt-2 border-t border-white/5">
                        <span className="text-[10px] font-black uppercase tracking-widest text-white/30">Дія:</span>
                        <p className="text-xs text-white/70 uppercase tracking-tight">
                          Увімкнути {DEVICE_FUNCTIONS[rule.action_device_type] || rule.action_device_name}
                        </p>
                      </div>
                    </div>
                    <button
                        onClick={() => deleteRule(rule.id).catch(err => toast.error(String(err)))}
                        className="text-white/20 hover:text-red-400 transition-colors p-2"
                    >
                      <Trash2 size={16}/>
                    </button>
                  </div>
              ))}
            </div>
          </div>

          {/* Розклад на тиждень */}
          <div className="bg-white/5 border border-white/10 p-8 rounded-3xl lg:col-span-2">
            <div className="flex items-center justify-between mb-8">
              <div className="flex items-center gap-3">
                <Calendar size={20} className="text-white/60" />
                <p className="text-xl font-bold uppercase tracking-widest">Розклад на тиждень</p>
              </div>
              <button
                  onClick={() => setSchedModal(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all"
              >
                <Plus size={14}/> Додати подію
              </button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-7 gap-3">
              {WEEK_DAYS.map((day, idx) => {
                const daySchedules = schedules.filter(s => s.days_of_week?.includes(idx));
                return (
                    <div key={day} className="space-y-3">
                      <p className="text-[10px] font-bold text-white/30 text-center uppercase tracking-widest mb-4">{day}</p>
                      <div className="space-y-2 min-h-[80px]">
                        {daySchedules.length === 0 ? (
                            <div className="h-16 border border-dashed border-white/5 rounded-2xl flex items-center justify-center">
                              <span className="text-[10px] text-white/10 uppercase font-bold">Пусто</span>
                            </div>
                        ) : daySchedules.map(s => (
                            <div
                                key={`${s.id}-${idx}`}
                                className="rounded-xl p-3 border border-white/10 bg-emerald-500/10 white text-center group relative"
                            >
                        <span className="block text-[10px] font-black uppercase tracking-tighter mb-1 truncate">
                          {DEVICE_FUNCTIONS[s.device_type] || s.device_name}
                        </span>
                              <span className="block text-[10px] font-mono opacity-60 tracking-widest">
                          {s.start_time?.slice(0,5)}–{s.end_time?.slice(0,5)}
                        </span>
                              <button
                                  onClick={() => deleteSchedule(s.id).catch(() => toast.error('Помилка'))}
                                  className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-red-500/80 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                              >
                                <X size={9}/>
                              </button>
                            </div>
                        ))}
                      </div>
                    </div>
                );
              })}
            </div>
          </div>
        </div>

        <AddRuleModal
            isOpen={ruleModalOpen}
            onClose={() => setRuleModal(false)}
            sensors={sensorList}
            devices={devices}
            onAdd={addRule}
        />
        <AddScheduleModal
            isOpen={schedModalOpen}
            onClose={() => setSchedModal(false)}
            devices={devices}
            onAdd={addSchedule}
        />
      </div>
  );
}