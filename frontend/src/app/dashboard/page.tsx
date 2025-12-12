'use client';

import {
    Building2,
    FileText,
    ArrowRightLeft,
    TrendingUp,
    Plus,
    Upload,
    FileBarChart,
    CheckCircle2,
    Clock,
    DollarSign
} from 'lucide-react';
import { motion } from 'framer-motion';

const stats = [
    { label: 'Empresas Activas', value: '46', sub: '5 niveles jerárquicos', icon: Building2, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Facturas Pendientes', value: '23', sub: '$1.2M total', icon: FileText, color: 'text-amber-600', bg: 'bg-amber-50' },
    { label: 'Transferencias Hoy', value: '8', sub: '$450K movido', icon: ArrowRightLeft, color: 'text-purple-600', bg: 'bg-purple-50' },
    { label: 'Conciliación', value: '94%', sub: 'Match automático', icon: TrendingUp, color: 'text-emerald-600', bg: 'bg-emerald-50' },
];

const activities = [
    { title: 'Transferencia Cascada', desc: 'Holding → Atlas Bank → Sucursal 1', amount: '$50,000', status: 'completed', icon: ArrowRightLeft },
    { title: 'Factura Pagada', desc: 'Atlas Seguros → Atlas Bank', amount: 'Pagada', status: 'success', icon: CheckCircle2 },
    { title: 'Conciliación Automática', desc: '15 movimientos matched', amount: '94%', status: 'info', icon: Clock },
];

const container = {
    hidden: { opacity: 0 },
    show: {
        opacity: 1,
        transition: {
            staggerChildren: 0.1
        }
    }
};

const item = {
    hidden: { y: 20, opacity: 0 },
    show: { y: 0, opacity: 1 }
};

export default function DashboardPage() {
    return (
        <motion.div
            variants={container}
            initial="hidden"
            animate="show"
            className="space-y-6"
        >
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Dashboard Principal</h1>
                    <p className="text-zinc-500">Resumen operativo del día</p>
                </div>
                <div className="flex gap-2">
                    <button className="bg-zinc-900 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-zinc-800 transition-colors flex items-center gap-2">
                        <Upload className="h-4 w-4" />
                        Subir Estado
                    </button>
                    <button className="bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors flex items-center gap-2">
                        <Plus className="h-4 w-4" />
                        Nueva Operación
                    </button>
                </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {stats.map((stat, idx) => (
                    <motion.div
                        key={idx}
                        variants={item}
                        className="bg-white p-6 rounded-xl border border-zinc-200 shadow-sm hover:shadow-md transition-shadow"
                    >
                        <div className="flex items-center justify-between mb-4">
                            <div className={`p-2 rounded-lg ${stat.bg} ${stat.color}`}>
                                <stat.icon className="h-6 w-6" />
                            </div>
                            <span className={`text-xs font-medium px-2 py-1 rounded-full ${stat.bg} ${stat.color}`}>
                                +2.5%
                            </span>
                        </div>
                        <p className="text-sm font-medium text-zinc-500">{stat.label}</p>
                        <p className="text-3xl font-bold text-zinc-900 mt-1">{stat.value}</p>
                        <p className="text-xs text-zinc-400 mt-1">{stat.sub}</p>
                    </motion.div>
                ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Recent Activity */}
                <motion.div variants={item} className="lg:col-span-2 bg-white rounded-xl border border-zinc-200 shadow-sm overflow-hidden">
                    <div className="p-6 border-b border-zinc-100 flex items-center justify-between">
                        <h2 className="text-lg font-semibold text-zinc-900">Actividad Reciente</h2>
                        <button className="text-sm text-emerald-600 font-medium hover:text-emerald-700">Ver todo</button>
                    </div>
                    <div className="p-6 space-y-4">
                        {activities.map((act, i) => (
                            <div key={i} className="flex items-center gap-4 p-3 hover:bg-zinc-50 rounded-lg transition-colors border border-transparent hover:border-zinc-100">
                                <div className="h-10 w-10 bg-zinc-100 rounded-full flex items-center justify-center text-zinc-500">
                                    <act.icon className="h-5 w-5" />
                                </div>
                                <div className="flex-1">
                                    <p className="text-sm font-medium text-zinc-900">{act.title}</p>
                                    <p className="text-xs text-zinc-500">{act.desc}</p>
                                </div>
                                <span className={`text-sm font-medium ${act.status === 'success' ? 'text-emerald-600' :
                                        act.status === 'completed' ? 'text-zinc-600' : 'text-blue-600'
                                    }`}>
                                    {act.amount}
                                </span>
                            </div>
                        ))}
                    </div>
                </motion.div>

                {/* Quick Actions */}
                <motion.div variants={item} className="bg-white rounded-xl border border-zinc-200 shadow-sm p-6">
                    <h2 className="text-lg font-semibold text-zinc-900 mb-4">Acciones Rápidas</h2>
                    <div className="space-y-3">
                        <button className="w-full flex items-center gap-3 p-3 text-left rounded-lg border border-zinc-200 hover:border-emerald-500 hover:bg-emerald-50/50 transition-all group">
                            <div className="h-8 w-8 bg-emerald-100 text-emerald-600 rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform">
                                <DollarSign className="h-4 w-4" />
                            </div>
                            <div>
                                <p className="text-sm font-medium text-zinc-900">Transferencia</p>
                                <p className="text-xs text-zinc-500">Cascada entre empresas</p>
                            </div>
                        </button>

                        <button className="w-full flex items-center gap-3 p-3 text-left rounded-lg border border-zinc-200 hover:border-blue-500 hover:bg-blue-50/50 transition-all group">
                            <div className="h-8 w-8 bg-blue-100 text-blue-600 rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform">
                                <FileText className="h-4 w-4" />
                            </div>
                            <div>
                                <p className="text-sm font-medium text-zinc-900">Factura</p>
                                <p className="text-xs text-zinc-500">Crear CFDIs internos</p>
                            </div>
                        </button>

                        <button className="w-full flex items-center gap-3 p-3 text-left rounded-lg border border-zinc-200 hover:border-purple-500 hover:bg-purple-50/50 transition-all group">
                            <div className="h-8 w-8 bg-purple-100 text-purple-600 rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform">
                                <FileBarChart className="h-4 w-4" />
                            </div>
                            <div>
                                <p className="text-sm font-medium text-zinc-900">Reportes</p>
                                <p className="text-xs text-zinc-500">Ver Cash Flow</p>
                            </div>
                        </button>
                    </div>
                </motion.div>
            </div>
        </motion.div>
    );
}
