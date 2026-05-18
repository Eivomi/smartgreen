import { useState, useEffect } from 'react';
import { Plus, User, Bell, LayoutDashboard, Save, CheckCircle2, Cpu } from 'lucide-react';
import useAuthStore from '../context/authStore';
import useGreenhouseStore from '../context/greenhouseStore';
import AddDeviceModal from '../components/AddDeviceModal';
import api from '../utils/api';
import toast from 'react-hot-toast';
import clsx from 'clsx';

export default function ProfilePage() {
  const { user, updateUser } = useAuthStore();
  const {
    greenhouses = [],
    activeId,
    setActiveId,
    devices = [],
    alerts = [],
    isLoading,
    fetchGreenhouses,
    fetchDevices,
    fetchAlerts,
    toggleDeviceActive,
  } = useGreenhouseStore();

  const [profileForm, setProfileForm] = useState({ username: '' });
  const [saving, setSaving] = useState(false);
  const [notifSettings, setNotifSettings] = useState({ diseases: true, temperature: true, daily: false });
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    if (user?.username) {
      setProfileForm({ username: user.username });
    }
  }, [user]);

  useEffect(() => {
    fetchGreenhouses();
    if (activeId) {
      fetchDevices();
      fetchAlerts();
    }
  }, [activeId, fetchGreenhouses, fetchDevices, fetchAlerts]);

  const saveProfile = async (e) => {
    e.preventDefault();
    if (!profileForm.username.trim()) return toast.error("Ім'я не може бути порожнім");
    setSaving(true);
    try {
      const { data } = await api.put('/auth/profile', profileForm);
      updateUser(data);
      toast.success('Профіль оновлено');
    } catch (error) {
      toast.error(error.response?.data?.error || 'Помилка збереження');
    } finally {
      setSaving(false);
    }
  };

  const addNewGreenhouse = async () => {
    const name = prompt("Введіть назву нової теплиці:");
    if (!name || !name.trim()) return;

    try {
      const { data } = await api.post('/greenhouses', { name: name.trim() });
      await fetchGreenhouses();
      setActiveId(data.id);
      toast.success(`Теплиця "${name}" створена`);
    } catch (err) {
      toast.error('Помилка при створенні');
    }
  };

  const unreadAlerts = (alerts || []).filter(a => a && a.is_read === false);
  const visibleDevices = (devices || []).filter(d => d && !['water_pump', 'fertilizer_pump'].includes(d.type));

  return (
      <div className="space-y-8 animate-fade-in text-white pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

          {/* Секція профілю */}
          <div className="bg-white/5 border border-white/10 p-8 rounded-3xl shadow-xl">
            <div className="flex items-center gap-3 mb-6">
              <User size={20} className="text-white/60" />
              <p className="text-xl font-bold uppercase tracking-widest">Мій профіль</p>
            </div>

            <div className="flex items-center gap-6 mb-8">
              <div className="w-20 h-20 rounded-2xl bg-white/10 border border-white/10 flex items-center justify-center text-3xl font-bold text-white shadow-inner">
                {user?.username?.[0]?.toUpperCase() || 'U'}
              </div>
              <div>
                <p className="text-xl font-bold text-white">{user?.username}</p>
                <p className="text-sm text-white/50">{user?.email}</p>
              </div>
            </div>

            <form onSubmit={saveProfile} className="space-y-5">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-white/40 block mb-2 ml-1">Ім'я користувача</label>
                <input
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-white/30 transition-all"
                    value={profileForm.username}
                    onChange={e => setProfileForm(f => ({ ...f, username: e.target.value }))}
                />
              </div>
              <button type="submit" disabled={saving} className="w-full py-4 bg-white text-black rounded-xl font-bold uppercase tracking-widest hover:bg-white/90 transition-all flex items-center justify-center gap-2">
                <Save size={18} />
                {saving ? 'Збереження...' : 'Зберегти зміни'}
              </button>
            </form>
          </div>

          {/* Керування теплицями */}
          <div className="bg-white/5 border border-white/10 p-8 rounded-3xl">
            <div className="flex items-center justify-between mb-8">
              <div className="flex items-center gap-3">
                <LayoutDashboard size={20} className="text-white/60" />
                <p className="text-xl font-bold uppercase tracking-widest">Мої теплиці</p>
              </div>
              <button
                  onClick={addNewGreenhouse}
                  className="p-2 bg-white/10 hover:bg-white/20 rounded-xl transition-all text-white/60 hover:text-white"
              >
                <Plus size={20} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {greenhouses.map(gh => (
                  <div
                      key={gh.id}
                      onClick={() => setActiveId(gh.id)}
                      className={clsx(
                          "cursor-pointer p-5 rounded-2xl transition-all group border relative",
                          activeId === gh.id
                              ? "bg-white/10 border-white/30 shadow-lg"
                              : "bg-white/5 border-white/5 hover:bg-white/10 hover:border-white/20"
                      )}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <p className={clsx(
                          "text-sm font-bold uppercase tracking-tight transition-colors",
                          activeId === gh.id ? "text-white" : "text-white/60"
                      )}>
                        {gh.name}
                      </p>
                      {activeId === gh.id && <CheckCircle2 size={16} className="text-white" />}
                    </div>

                    <div className="space-y-1">
                      <p className="text-[10px] text-white/40 font-bold uppercase tracking-tighter">
                        ID: {gh.id?.substring(0, 8)}...
                      </p>
                    </div>
                  </div>
              ))}
            </div>
          </div>

          {/* Налаштування сповіщень */}
          <div className="bg-white/5 border border-white/10 p-8 rounded-3xl">
            <div className="flex items-center gap-3 mb-6">
              <Bell size={20} className="text-white/60" />
              <p className="text-xl font-bold uppercase tracking-widest">Сповіщення</p>
            </div>

            <div className="space-y-3">
              {[
                { key: 'water_low', label: 'Низький рівень води', sub: 'Сповіщення, коли в резервуарі менше 10%' },
                { key: 'temperature', label: 'Аномальна температура', sub: 'Критичні відхилення від встановленої норми' },
                { key: 'soil_dry', label: 'Сухість ґрунту', sub: 'Коли вологість ґрунту нижче норми для активного росту' },
                { key: 'ph_alert', label: 'Дисбаланс pH', sub: 'Сповіщення, якщо кислотність ґрунту виходить за межі 5.5-6.5' },
                { key: 'battery', label: 'Заряд модуля', sub: 'Сповіщення, коли заряд автономного датчика менше 15%' },
                { key: 'daily', label: 'Щоденні звіти', sub: 'Підсумкова аналітика стану теплиці за останні 24 години' },
              ].map(item => {
                const isActive = notifSettings[item.key];
                return (
                    <div key={item.key} className="bg-white/5 border border-white/5 px-5 py-4 rounded-2xl flex items-center gap-4 transition-all hover:bg-white/10">
                      <div className="flex-1">
                        <p className="text-sm font-bold text-white">{item.label}</p>
                        <p className="text-[10px] text-white/40 uppercase tracking-tight mt-1">{item.sub}</p>
                      </div>

                      <div className="flex flex-col items-end gap-2">
                        <span className={clsx("text-[7px] uppercase font-bold tracking-widest", isActive ? "white" : "text-white/20")}>
                          {isActive ? 'Увімкнено' : 'Вимкнено'}
                        </span>
                        <button
                            onClick={() => setNotifSettings(s => ({ ...s, [item.key]: !s[item.key] }))}
                            className={clsx('relative w-12 h-6 rounded-full transition-all border', isActive ? 'bg-white border-white' : 'bg-transparent border-white/20')}
                        >
                          <span className={clsx('absolute top-[2px] left-[2px] w-[18px] h-[18px] rounded-full transition-all duration-300', isActive ? 'bg-black translate-x-6' : 'bg-white/20 translate-x-0')} />
                        </button>
                      </div>
                    </div>
                );
              })}
            </div>
          </div>

          {/* Пристрої */}
          <div className="bg-white/5 border border-white/10 p-8 rounded-3xl">
            <div className="flex items-center justify-between mb-8">
              <div className="flex items-center gap-3">
                <Cpu size={20} className="text-white/60" />
                <p className="text-xl font-bold uppercase tracking-widest">Пристрої</p>
              </div>
              <button onClick={() => setIsModalOpen(true)} className="p-2 bg-green-500 rounded-lg text-black hover:bg-green-400 transition-all">
                <Plus size={20} />
              </button>
            </div>

            <div className="space-y-3">
              {visibleDevices.length === 0 ? (
                  <div className="text-center py-10 border border-dashed border-white/10 rounded-2xl">
                    <p className="text-xs text-white/20 uppercase tracking-[0.2em]">Пристрої не підключені</p>
                  </div>
              ) : (
                  visibleDevices.map(d => (
                      <div key={d?.id} className="group bg-white/5 border border-white/5 px-5 py-4 rounded-2xl flex items-center gap-4 hover:bg-white/10 transition-all">
                        <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center text-white/60 flex-shrink-0 border border-white/5 font-bold uppercase text-[10px]">IOT</div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-white truncate">{d?.name}</p>
                          <p className="text-[10px] text-white/30 font-mono tracking-tighter uppercase">{d?.type}</p>
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          <span className={clsx("text-[7px] uppercase font-bold tracking-widest", d?.is_active !== false ? "white" : "text-white/20")}>
                            {d?.is_active !== false ? 'Активний' : 'Вимкнено'}
                          </span>
                          <button
                              onClick={() => toggleDeviceActive(d.id, !(d.is_active !== false)).catch(() => toast.error('Помилка'))}
                              className={clsx('relative w-12 h-6 rounded-full transition-all border', d?.is_active !== false ? 'bg-white border-white' : 'bg-transparent border-white/20')}
                          >
                            <span className={clsx('absolute top-0.5 left-0.5 w-5 h-5 rounded-full transition-all duration-300', d?.is_active !== false ? 'bg-black translate-x-6' : 'bg-white/20')} />
                          </button>
                        </div>
                      </div>
                  ))
              )}
            </div>
          </div>
        </div>

        <AddDeviceModal
            isOpen={isModalOpen}
            onClose={() => setIsModalOpen(false)}
            onSuccess={fetchDevices}
        />
      </div>
  );
}