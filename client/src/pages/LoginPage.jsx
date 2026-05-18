import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import useAuthStore from '../context/authStore';
import toast from 'react-hot-toast';

export default function LoginPage() {
  const [email, setEmail] = useState('demo@smartgreen.ua');
  const [password, setPassword] = useState('demo1234');
  const { login, isLoading } = useAuthStore();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await login(email, password);
      toast.success('Ласкаво просимо!');
      navigate('/');
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
      <div className="min-h-screen flex items-center justify-center bg-app px-4 text-white">
        <div className="w-full max-w-md animate-slide-up">

          <div className="flex items-center justify-center gap-3 mb-10">
            <div className="w-10 h-10 bg-green-500 rounded-xl flex items-center justify-center shadow-[0_0_15px_rgba(34,197,94,0.3)]">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
                <path d="M12 2a9 9 0 0 1 9 9c0 4-2.5 7-6 8.5V22H9v-2.5C5.5 18 3 15 3 11a9 9 0 0 1 9-9z"/>
                <line x1="12" y1="22" x2="12" y2="11"/>
              </svg>
            </div>
            <span className="text-2xl font-bold tracking-tighter uppercase text-white">
            Smart<span className="text-green-400">Green</span>
          </span>
          </div>

          <div className="bg-white/5 border border-white/10 p-8 rounded-3xl shadow-2xl backdrop-blur-sm">
            <h1 className="text-2xl font-bold text-white mb-6 uppercase tracking-tight">Вхід до системи</h1>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-white/40 block mb-2 ml-1">Email</label>
                <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-white/30 transition-all placeholder:text-white/20"
                    placeholder="you@example.com"
                    required
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-white/40 block mb-2 ml-1">Пароль</label>
                <input
                    type="password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-white/30 transition-all placeholder:text-white/20"
                    placeholder="••••••••"
                    required
                />
              </div>

              <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-4 bg-white text-black rounded-xl font-bold uppercase tracking-widest hover:bg-white/90 transition-all disabled:opacity-50 mt-4 shadow-lg shadow-white/5"
              >
                {isLoading ? 'Вхід...' : 'Увійти'}
              </button>
            </form>

            <div className="mt-8 pt-6 border-t border-white/10 text-center">
              <p className="text-white/40 text-sm">
                Немає акаунту?{' '}
                <Link to="/register" className="text-white font-bold hover:underline">
                  Зареєструватись
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
  );
}