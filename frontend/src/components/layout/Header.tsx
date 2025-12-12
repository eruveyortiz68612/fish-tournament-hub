'use client';

import { Bell, Search, User } from 'lucide-react';
import { usePathname } from 'next/navigation';

export default function Header() {
    const pathname = usePathname();
    const segments = pathname?.split('/').filter(Boolean) || [];

    return (
        <header className="h-16 border-b border-zinc-200 bg-white/50 backdrop-blur-md sticky top-0 z-10 px-8 flex items-center justify-between">
            {/* Breadcrumbs */}
            <div className="flex items-center gap-2 text-sm">
                <span className="text-zinc-400">Treasury</span>
                {segments.map((segment, index) => (
                    <div key={index} className="flex items-center gap-2">
                        <span className="text-zinc-300">/</span>
                        <span className={`font-medium capitalize ${index === segments.length - 1 ? 'text-zinc-900' : 'text-zinc-500'}`}>
                            {segment}
                        </span>
                    </div>
                ))}
            </div>

            {/* Right Actions */}
            <div className="flex items-center gap-4">
                {/* Search */}
                <div className="relative group">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400 group-focus-within:text-emerald-500 transition-colors" />
                    <input
                        type="text"
                        placeholder="Buscar..."
                        className="h-9 w-64 rounded-full border border-zinc-200 bg-zinc-50 pl-10 pr-4 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all"
                    />
                </div>

                <div className="h-6 w-px bg-zinc-200 mx-2" />

                <button className="relative p-2 text-zinc-400 hover:text-zinc-600 hover:bg-zinc-100 rounded-full transition-colors">
                    <Bell className="h-5 w-5" />
                    <span className="absolute top-2 right-2 h-2 w-2 bg-red-500 rounded-full border-2 border-white" />
                </button>

                <div className="flex items-center gap-3 pl-2">
                    <div className="text-right hidden md:block">
                        <p className="text-sm font-medium text-zinc-900">Admin User</p>
                        <p className="text-xs text-zinc-500">CFO</p>
                    </div>
                    <div className="h-9 w-9 bg-emerald-100 rounded-full flex items-center justify-center border border-emerald-200 text-emerald-700">
                        <User className="h-5 w-5" />
                    </div>
                </div>
            </div>
        </header>
    );
}
