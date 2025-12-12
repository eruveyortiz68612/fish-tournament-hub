'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
    LayoutDashboard,
    Building2,
    FileText,
    ArrowRightLeft,
    Scale,
    Wallet,
    BarChart3,
    Settings,
    LogOut,
    ChevronRight
} from 'lucide-react';
import { motion } from 'framer-motion';

const menuGroups = [
    {
        title: "Operaciones",
        items: [
            { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
            { name: 'Jerarquía', href: '/dashboard/hierarchy', icon: Building2 },
            { name: 'Facturas', href: '/dashboard/invoices', icon: FileText },
            { name: 'Transferencias', href: '/dashboard/transfers', icon: ArrowRightLeft },
        ]
    },
    {
        title: "Control & Reportes",
        items: [
            { name: 'Conciliación', href: '/dashboard/reconciliation', icon: Scale },
            { name: 'Dispersiones', href: '/dashboard/disbursements', icon: Wallet },
            { name: 'Reportes', href: '/dashboard/reports', icon: BarChart3 },
        ]
    }
];

export default function Sidebar() {
    const pathname = usePathname();

    return (
        <aside className="w-72 bg-zinc-950 text-zinc-100 min-h-screen flex flex-col border-r border-zinc-800">
            {/* Header */}
            <div className="p-6 border-b border-zinc-800">
                <div className="flex items-center gap-3">
                    <div className="h-10 w-10 bg-emerald-600 rounded-xl flex items-center justify-center shadow-lg shadow-emerald-900/20">
                        <Wallet className="h-6 w-6 text-white" />
                    </div>
                    <div>
                        <h1 className="text-lg font-bold tracking-tight text-white">Treasury</h1>
                        <p className="text-xs text-zinc-400 font-medium tracking-wide uppercase">Elite System</p>
                    </div>
                </div>
            </div>

            {/* Navigation */}
            <nav className="flex-1 overflow-y-auto py-6 px-4 space-y-8">
                {menuGroups.map((group, idx) => (
                    <div key={idx}>
                        <h3 className="px-3 text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-2">
                            {group.title}
                        </h3>
                        <ul className="space-y-1">
                            {group.items.map((item) => {
                                const isActive = pathname === item.href || pathname?.startsWith(item.href + '/');
                                return (
                                    <li key={item.href}>
                                        <Link
                                            href={item.href}
                                            className="relative group block"
                                        >
                                            {isActive && (
                                                <motion.div
                                                    layoutId="activeTab"
                                                    className="absolute inset-0 bg-zinc-800 rounded-lg"
                                                    initial={false}
                                                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                                                />
                                            )}
                                            <div className={`relative flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${isActive ? 'text-white' : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900'
                                                }`}>
                                                <item.icon className="h-5 w-5" strokeWidth={2} />
                                                <span className="text-sm font-medium">{item.name}</span>
                                                {isActive && (
                                                    <ChevronRight className="h-4 w-4 ml-auto text-emerald-500" />
                                                )}
                                            </div>
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                ))}
            </nav>

            {/* Footer */}
            <div className="p-4 border-t border-zinc-800">
                <button className="flex items-center gap-3 w-full px-3 py-2 text-zinc-400 hover:text-red-400 hover:bg-red-950/30 rounded-lg transition-all group">
                    <LogOut className="h-5 w-5 transition-transform group-hover:-translate-x-1" />
                    <span className="text-sm font-medium">Cerrar Sesión</span>
                </button>
            </div>
        </aside>
    );
}
