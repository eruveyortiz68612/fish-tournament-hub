'use client';

import { motion } from 'framer-motion';
import { ArrowDown, Building2, Wallet, ArrowRight } from 'lucide-react';

interface TransferHop {
    hopNumber: number;
    from: string;
    to: string;
    amount: number;
    commission: number;
    transferId: string;
}

interface CascadeVisualizerProps {
    chain: {
        chainId: string;
        totalAmount: number;
        finalAmount: number;
        totalCommission: number;
        transfers: TransferHop[];
    };
}

export default function CascadeVisualizer({ chain }: CascadeVisualizerProps) {
    if (!chain || !chain.transfers) return null;

    return (
        <div className="w-full max-w-2xl mx-auto bg-slate-50 rounded-xl p-8 border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900 mb-6 text-center">Fluido de Dinero (Cascada)</h3>

            <div className="relative">
                {/* Vertical Line */}
                <div className="absolute left-8 top-4 bottom-4 w-0.5 bg-slate-200" />

                <div className="space-y-8">
                    {chain.transfers.map((hop, index) => (
                        <motion.div
                            key={hop.transferId}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: index * 0.2 }}
                            className="relative flex items-start gap-6"
                        >
                            {/* Icon Node */}
                            <div className="relative z-10 flex h-16 w-16 items-center justify-center rounded-full bg-white border-4 border-slate-100 shadow-sm">
                                <div className="text-xs font-bold text-slate-400">#{hop.hopNumber}</div>
                            </div>

                            {/* Card Content */}
                            <div className="flex-1 bg-white rounded-lg p-4 border border-slate-200 shadow-sm">
                                <div className="flex items-center justify-between mb-2">
                                    <div className="flex items-center gap-2">
                                        <Building2 className="h-4 w-4 text-emerald-600" />
                                        <span className="font-semibold text-slate-800">{hop.from}</span>
                                    </div>
                                    <ArrowRight className="h-4 w-4 text-slate-300" />
                                    <div className="flex items-center gap-2">
                                        <Building2 className="h-4 w-4 text-emerald-600" />
                                        <span className="font-semibold text-slate-800">{hop.to}</span>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4 mt-3 bg-slate-50 p-3 rounded-md">
                                    <div>
                                        <p className="text-xs text-slate-500">Monto Transferido</p>
                                        <p className="text-sm font-bold text-slate-900">
                                            ${Number(hop.amount).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-slate-500">Comisión ({index === 0 ? '0' : 'Flexible'}%)</p>
                                        <p className="text-sm font-medium text-amber-600">
                                            -${Number(hop.commission).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                    ))}

                    {/* Final Result Node */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: chain.transfers.length * 0.2 + 0.2 }}
                        className="relative flex items-center gap-6"
                    >
                        <div className="relative z-10 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 border-4 border-emerald-50 shadow-sm">
                            <Wallet className="h-6 w-6 text-emerald-600" />
                        </div>
                        <div className="flex-1 bg-emerald-50 rounded-lg p-4 border border-emerald-100">
                            <div className="flex justify-between items-center">
                                <div>
                                    <p className="text-sm text-emerald-800 font-medium">Monto Final Recibido</p>
                                    <p className="text-xl font-bold text-emerald-900">
                                        ${Number(chain.finalAmount).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                                    </p>
                                </div>
                                <div className="text-right">
                                    <p className="text-xs text-emerald-600">Comisión Total</p>
                                    <p className="text-sm font-bold text-emerald-700">
                                        ${Number(chain.totalCommission).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                </div>
            </div>
        </div>
    );
}
