import { useState, useEffect } from 'react';
import { Camera, Video, History, VideoOff, Play, Plus, X } from 'lucide-react';
import useGreenhouseStore from '../context/greenhouseStore';
import api from '../utils/api';
import clsx from 'clsx';
import toast from 'react-hot-toast';

const INITIAL_CAMERAS = [
  { id: 1, name: 'Камера 1 — Головний вхід',  status: 'online',  stream: '/video/video1.mp4' },
  { id: 2, name: 'Камера 2 — Сектор рослин',  status: 'online',  stream: '/video/video2.mp4' },
  { id: 3, name: 'Камера 3 — Зона поливу',    status: 'offline', stream: null },
];

export default function VisionPage() {
  const { activeId } = useGreenhouseStore();
  const [activeCamera, setActiveCamera]   = useState(1);
  const [mediaArchive, setMediaArchive]   = useState([]);
  const [loadingMedia, setLoadingMedia]   = useState(false);

  const [cameras, setCameras] = useState(INITIAL_CAMERAS);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newCamName, setNewCamName] = useState('');

  const current = cameras.find(c => c.id === activeCamera);

  useEffect(() => {
    if (activeId) loadMedia();
  }, [activeId]);

  const loadMedia = async () => {
    setLoadingMedia(true);
    try {
      const { data } = await api.get(`/greenhouses/${activeId}/media`);
      setMediaArchive(data);
    } catch { /* silent */ }
    setLoadingMedia(false);
  };

  const handleAddCamera = (e) => {
    e.preventDefault();
    if (!newCamName.trim()) return toast.error('Введіть назву камери');

    const newCamera = {
      id: Date.now(),
      name: newCamName,
      status: 'online',
      stream: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4'
    };

    setCameras([...cameras, newCamera]);
    setNewCamName('');
    setIsModalOpen(false);
    toast.success('Камеру успішно підключено');
  };

  return (
      <div className="space-y-8 animate-fade-in text-white">

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-3">
              <Camera size={26} /> Відеонагляд
            </h1>
            <p className="text-sm text-white/50 mt-1">Пряма трансляція та доступ до архіву записів</p>
          </div>
        </div>

        {isModalOpen && (
            <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-[#0d1f13] border border-white/10 rounded-3xl p-8 w-full max-w-md shadow-2xl animate-in zoom-in-95 duration-200">
                <div className="flex items-center justify-between mb-8">
                  <p className="text-lg font-bold uppercase tracking-widest text-white">Нова камера</p>
                  <button onClick={() => setIsModalOpen(false)} className="text-white/40 hover:text-white transition-colors">
                    <X size={20}/>
                  </button>
                </div>

                <form onSubmit={handleAddCamera} className="space-y-6">
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-widest text-white/40 block mb-2">Назва або сектор</label>
                    <input
                        autoFocus
                        type="text"
                        className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-emerald-500/50 transition-colors"
                        placeholder="Напр. Камера 5 — теплиця 2"
                        value={newCamName}
                        onChange={e => setNewCamName(e.target.value)}
                    />
                  </div>

                  <div className="p-4 bg-emerald-500/5 border border-emerald-500/10 rounded-2xl">
                    <p className="text-[9px] white uppercase font-black tracking-widest leading-relaxed">
                      Підказка: Система автоматично знайде IP-камери в мережі вашої теплиці.
                    </p>
                  </div>

                  <button
                      type="submit"
                      className="w-full py-4 bg-white text-black rounded-xl font-bold uppercase tracking-widest text-xs hover:bg-white/90 transition-all shadow-xl"
                  >
                    Підключити камеру
                  </button>
                </form>
              </div>
            </div>
        )}

        {!activeId && (
            <div className="text-center py-20 border-2 border-dashed border-white/10 rounded-3xl">
              <VideoOff size={40} className="mx-auto text-white/20 mb-4" />
              <p className="text-white/30 uppercase tracking-widest text-sm font-bold">Виберіть теплицю для перегляду камер</p>
            </div>
        )}

        {activeId && (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                <div className="lg:col-span-3 bg-white/5 border border-white/10 rounded-3xl overflow-hidden shadow-2xl self-start">
                  <div className="relative aspect-video bg-black rounded-t-3xl">
                    {current?.status === 'online' && current?.stream ? (
                        <video
                            key={current.id}
                            src={current.stream}
                            className="w-full h-full object-cover"
                            autoPlay muted loop
                            playsInline
                        />
                    ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <div className="text-center">
                            <VideoOff size={48} className="mx-auto text-white/20 mb-3" />
                            <p className="text-white/30 text-sm uppercase tracking-widest font-bold">Камера офлайн</p>
                          </div>
                        </div>
                    )}

                    {current?.status === 'online' && (
                        <div className="absolute top-4 left-4 flex items-center gap-2">
                          <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"/>
                          <span className="text-[10px] font-bold uppercase tracking-widest text-white bg-black/50 px-2 py-1 rounded-lg backdrop-blur-md">LIVE</span>
                        </div>
                    )}

                    <div className="absolute bottom-4 right-4">
                      <span className="text-[10px] font-bold text-white/60 bg-black/50 px-3 py-1 rounded-lg uppercase tracking-widest backdrop-blur-md border border-white/10">
                        {current?.name}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-3 h-full">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-white/30 mb-2">Активні вузли</p>

                  <div className="space-y-2 max-h-[350px] overflow-y-auto pr-2 scrollbar-thin flex-1">
                    {cameras.map(cam => (
                        <button
                            key={cam.id}
                            onClick={() => setActiveCamera(cam.id)}
                            disabled={cam.status === 'offline'}
                            className={clsx(
                                'w-full text-left p-4 rounded-2xl border transition-all duration-300',
                                activeCamera === cam.id
                                    ? 'bg-emerald-600/20 border-emerald-500/50 shadow-inner'
                                    : 'bg-white/5 border-white/5 hover:bg-white/10 hover:border-white/10',
                                cam.status === 'offline' && 'opacity-40 cursor-not-allowed grayscale'
                            )}
                        >
                          <div className="flex items-center gap-3">
                            <div className={clsx(
                                'w-2 h-2 rounded-full flex-shrink-0 shadow-[0_0_8px]',
                                cam.status === 'online' ? 'bg-emerald-400 shadow-emerald-400/50 animate-pulse' : 'bg-white/20'
                            )} />
                            <div className="min-w-0">
                              <p className={clsx(
                                  "text-xs font-bold truncate transition-colors",
                                  activeCamera === cam.id ? "white" : "text-white"
                              )}>{cam.name}</p>
                              <p className="text-[10px] text-white/30 uppercase tracking-tighter mt-0.5">
                                {cam.status === 'online' ? 'Активна' : 'Офлайн'}
                              </p>
                            </div>
                          </div>
                        </button>
                    ))}
                  </div>

                  <button
                      onClick={() => setIsModalOpen(true)}
                      className="w-full flex items-center justify-center gap-2 py-4 mt-12 accent-green-500 border border-emerald-400/30 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all duration-300  shadow-emerald-900/20"
                  >
                    <Plus size={14} className="text-white" /> Додати камеру
                  </button>
                </div>

              </div>

              <div className="bg-white/5 border border-white/10 rounded-3xl p-8">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <History size={20} className="text-white/60" />
                    <p className="text-xl font-bold uppercase tracking-widest">Архів записів</p>
                  </div>
                  <span className="text-[10px] text-white/30 font-bold uppercase">{mediaArchive.length} файлів</span>
                </div>

                {loadingMedia ? (
                    <p className="text-sm text-white/30 py-8 text-center uppercase tracking-widest animate-pulse">Завантаження...</p>
                ) : mediaArchive.length === 0 ? (
                    <div className="py-10 text-center bg-white/5 rounded-2xl border border-dashed border-white/5">
                      <p className="text-sm text-white/20 uppercase tracking-widest">Архів порожній</p>
                    </div>
                ) : (
                    <div className="space-y-3">
                      {mediaArchive.map(item => (
                          <div key={item.id} className="group bg-white/5 border border-white/5 px-5 py-4 rounded-2xl flex items-center gap-5 hover:bg-white/10 transition-all border-l-2 border-l-transparent hover:border-l-emerald-500">
                            <div className={clsx(
                                'w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-110',
                                item.type === 'video' ? 'bg-blue-500/20 text-blue-400' :
                                    item.type === 'timelapse' ? 'bg-purple-500/20 text-purple-400' :
                                        'bg-emerald-500/20 text-emerald-400'
                            )}>
                              {item.type === 'video' || item.type === 'timelapse' ? <Video size={18}/> : <Camera size={18}/>}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-bold text-white uppercase tracking-tight truncate">
                                {item.type === 'video' ? 'Відеозапис' : item.type === 'timelapse' ? 'Таймлапс' : 'Знімок'}
                              </p>
                              <p className="text-[10px] text-white/30 font-mono mt-0.5 truncate italic">{item.file_url}</p>
                            </div>
                            <span className="text-[10px] text-white/20 font-mono hidden sm:block">
                              {new Date(item.created_at).toLocaleDateString('uk-UA')}
                            </span>
                            <a
                                href={item.file_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-1.5 px-4 py-2 bg-white/5 hover:bg-emerald-600 border border-white/10 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all text-white/60 hover:text-white"
                            >
                              <Play size={12}/> Переглянути
                            </a>
                          </div>
                      ))}
                    </div>
                )}
              </div>
            </>
        )}
      </div>
  );
}