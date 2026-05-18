import { useState } from 'react';
import { X, Cpu, CheckCircle2 } from 'lucide-react';
import useGreenhouseStore from '../context/greenhouseStore';
import toast from 'react-hot-toast';

export default function AddDeviceModal({ isOpen, onClose }) {
    const { addDevice } = useGreenhouseStore();
    const [step, setStep] = useState(1);
    const [loading, setLoading] = useState(false);
    const [form, setForm] = useState({
        category: 'temperature_humidity', // Має збігатися з типами в базі
        device_uid: '',
        name: ''
    });

    if (!isOpen) return null;

    const handleSubmit = async () => {
        if (!form.device_uid || !form.name) return toast.error("Заповніть усі поля");
        setLoading(true);
        try {
            await addDevice({
                type: form.category,
                device_uid: form.device_uid,
                name: form.name
            });
            setStep(3);
            setTimeout(() => {
                onClose();
                setStep(1);
                setForm({ category: 'temperature_humidity', device_uid: '', name: '' });
            }, 2000);
        } catch (err) {
            toast.error(err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
            <div className="bg-[#0a1a0f] border border-white/10 w-full max-w-md rounded-3xl overflow-hidden shadow-2xl">

                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
                    <p className="text-sm font-bold uppercase tracking-widest text-white/60">Новий пристрій</p>
                    <button onClick={onClose} className="text-white/40 hover:text-white"><X size={20} /></button>
                </div>

                <div className="p-8">
                    {step === 1 && (
                        <div className="space-y-6 animate-in fade-in zoom-in duration-300">
                            <div className="text-center space-y-2 mb-8">
                                <div className="w-16 h-16 bg-green-500/10 rounded-2xl flex items-center justify-center mx-auto border border-green-500/20 text-green-400">
                                    <Cpu size={32} />
                                </div>
                                <h2 className="text-xl font-bold">Що підключаємо?</h2>
                            </div>

                            <div className="space-y-4">
                                <div>
                                    <label className="text-[10px] font-bold uppercase text-white/40 mb-2 block ml-1">Категорія</label>
                                    <select
                                        value={form.category}
                                        onChange={(e) => setForm({...form, category: e.target.value})}
                                        className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-green-500/50 transition-all appearance-none"
                                    >
                                        {/* Головні модулі */}
                                        <option value="temperature_humidity" className="bg-[#0a1a0f]">Модуль Клімату</option>
                                        <option value="soil_probe" className="bg-[#0a1a0f]">Зонд Ґрунту</option>
                                        <option value="water_tank" className="bg-[#0a1a0f]">Контролер Резервуару</option>

                                        {/* Пристрої ручного керування */}
                                        <option value="fan" className="bg-[#0a1a0f]">Вентилятор</option>
                                        <option value="grow_light" className="bg-[#0a1a0f]">Освітлення</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold uppercase text-white/40 mb-2 block ml-1">Назва пристрою</label>
                                    <input
                                        placeholder="Напр: Теплиця 1 - Томати"
                                        value={form.name}
                                        onChange={(e) => setForm({...form, name: e.target.value})}
                                        className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-green-500/50"
                                    />
                                </div>
                            </div>
                            <button onClick={() => setStep(2)} className="w-full py-4 bg-white text-black rounded-2xl font-bold uppercase tracking-widest hover:bg-green-400 transition-all mt-4">Далі</button>
                        </div>
                    )}

                    {step === 2 && (
                        <div className="space-y-6 animate-in slide-in-from-right duration-300">
                            <div className="space-y-2 mb-8">
                                <h2 className="text-xl font-bold">Введіть ID</h2>
                                <p className="text-sm text-white/40">Унікальний серійний номер на корпусі модуля</p>
                            </div>
                            <input
                                placeholder="SG-XXXX-XXXX"
                                value={form.device_uid}
                                onChange={(e) => setForm({...form, device_uid: e.target.value})}
                                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-2xl font-mono text-center text-green-400 focus:outline-none focus:border-green-500/50"
                            />
                            <div className="flex gap-3">
                                <button onClick={() => setStep(1)} className="flex-1 py-4 bg-white/5 text-white rounded-2xl font-bold uppercase tracking-widest border border-white/10">Назад</button>
                                <button onClick={handleSubmit} disabled={loading} className="flex-[2] py-4 bg-green-500 text-black rounded-2xl font-bold uppercase tracking-widest hover:bg-green-400 transition-all">
                                    {loading ? 'Підключення...' : 'Підключити'}
                                </button>
                            </div>
                        </div>
                    )}

                    {step === 3 && (
                        <div className="py-10 text-center space-y-4 animate-in zoom-in duration-300">
                            <div className="w-20 h-20 bg-green-500 rounded-full flex items-center justify-center mx-auto shadow-[0_0_30px_rgba(34,197,94,0.4)]">
                                <CheckCircle2 size={40} className="text-black" />
                            </div>
                            <h2 className="text-2xl font-bold">Активовано!</h2>
                            <p className="text-white/40">Пристрій додано до вашої системи</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}