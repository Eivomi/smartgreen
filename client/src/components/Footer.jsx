import React from 'react';

export default function Footer() {
    const currentYear = new Date().getFullYear();

    return (
        <footer className="mt-10 -mx-4 md:-mx-6 mb-0 w-auto py-6 border-t border-white/5 accent-green-500 backdrop-blur-md">
            <div className="max-w-7xl mx-auto px-8 flex flex-col md:flex-row justify-between items-center gap-4">
                <div className="flex flex-col items-center md:items-start">
                    <p className="text-[9px] text-white/20 uppercase tracking-[0.2em] leading-none">IoT Cloud Platform</p>
                    <p className="text-[10px] font-bold text-white/60 uppercase tracking-widest mt-1">Smart Greenhouse System</p>
                </div>
                <div className="text-center">
                    <p className="text-[9px] text-white/30 uppercase tracking-[0.2em] leading-none">Розробка системи</p>
                    <p className="text-xs font-bold text-white/70 mt-1">Запісоцька Анастасія</p>
                </div>
                <div className="flex flex-col items-center md:items-end">
                    <p className="text-[9px] text-white/20 uppercase tracking-[0.2em] leading-none">
                        {currentYear}
                    </p>
                    <p className="text-[9px] text-white/40 uppercase font-mono tracking-widest mt-1">
                        Lviv • UA
                    </p>
                </div>

            </div>
        </footer>
    );
}