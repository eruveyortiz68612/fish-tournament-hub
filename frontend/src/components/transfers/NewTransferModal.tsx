'use client';

import { useState, useEffect } from 'react';
import { transfersApi, companiesApi } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { X, Loader2, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import CascadeVisualizer from './CascadeVisualizer';

interface CompanySimple { id: string; name: string; level?: number; }

interface NewTransferModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
}

export default function NewTransferModal({ isOpen, onClose, onSuccess }: NewTransferModalProps) {
    const [companies, setCompanies] = useState<CompanySimple[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [step, setStep] = useState<'form' | 'preview'>('form');

    // Form State
    const [sourceId, setSourceId] = useState('');
    const [targetType, setTargetType] = useState<'direct' | 'level'>('direct');
    const [targetId, setTargetId] = useState('');
    const [targetLevel, setTargetLevel] = useState('3'); // Default to Sucursal
    const [amount, setAmount] = useState('');
    const [description, setDescription] = useState('');
    const [isCascade, setIsCascade] = useState(false);

    // Preview Data
    const [cascadePreview, setCascadePreview] = useState<any>(null);

    useEffect(() => {
        if (isOpen) {
            loadCompanies();
            setStep('form');
            setCascadePreview(null);
        }
    }, [isOpen]);

    const loadCompanies = async () => {
        try {
            const res: any = await companiesApi.getAll();
            setCompanies(res.companies || res);
        } catch (err) {
            console.error(err);
        }
    };

    const handlePreviewOrSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);

        try {
            if (isCascade) {
                // Execute Cascade (returns result directly)
                const res = await transfersApi.cascade({
                    sourceCompanyId: sourceId,
                    amount: parseFloat(amount),
                    targetCompanyId: targetType === 'direct' ? targetId : undefined,
                    targetLevel: targetType === 'level' ? parseInt(targetLevel) : undefined
                });

                // Show preview of what happened
                // Wait, cascade endpoint EXECUTES it. It doesn't dry run.
                // In a real app we'd have a dry-run endpoint. Here we trust the user.
                // But wait, if it executes, success is immediate.

                // Let's assume for this request, if we click "Visualizar Cascada" we mean "Review Result".
                // But usually we want to see it BEFORE executing.
                // Since backend doesn't support dry-run yet, we'll just execute and show result.
                setCascadePreview(res); // Has chainId and transfers
                setStep('preview');

            } else {
                // Direct Transfer
                await transfersApi.create({
                    sourceCompanyId: sourceId,
                    targetCompanyId: targetId,
                    amount: parseFloat(amount),
                    description
                });
                onSuccess();
                onClose();
            }
        } catch (err) {
            alert('Error: ' + (err as Error).message);
        } finally {
            setIsLoading(false);
        }
    };

    const handleConfirmCascade = () => {
        onSuccess();
        onClose();
    };

    if (!isOpen) return null;

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm overflow-y-auto">
                <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="bg-white rounded-xl shadow-xl w-full max-w-2xl overflow-hidden my-8"
                >
                    <div className="p-6 border-b border-zinc-100 flex items-center justify-between bg-zinc-50">
                        <h2 className="text-lg font-bold text-zinc-900">
                            {step === 'preview' ? 'Resumen de Cascada' : 'Nueva Transferencia'}
                        </h2>
                        <button onClick={onClose} className="text-zinc-400 hover:text-zinc-600">
                            <X className="h-5 w-5" />
                        </button>
                    </div>

                    {step === 'form' ? (
                        <form onSubmit={handlePreviewOrSubmit} className="p-6 space-y-5">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-zinc-700 mb-1">Origen (Paga)</label>
                                    <select
                                        className="w-full h-10 rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                                        value={sourceId}
                                        onChange={e => setSourceId(e.target.value)}
                                        required
                                    >
                                        <option value="">Seleccionar...</option>
                                        {companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                    </select>
                                </div>

                                <div className="flex items-end mb-2">
                                    <label className="flex items-center gap-2 cursor-pointer select-none">
                                        <input
                                            type="checkbox"
                                            className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500"
                                            checked={isCascade}
                                            onChange={e => setIsCascade(e.target.checked)}
                                        />
                                        <span className="text-sm font-medium text-zinc-900">
                                            Activar Modo Cascada 🌊
                                        </span>
                                    </label>
                                </div>
                            </div>

                            {isCascade && (
                                <div className="p-4 bg-blue-50 rounded-lg border border-blue-100 text-sm text-blue-800">
                                    El modo cascada transferirá el dinero automáticamente a través de todos los niveles intermedios, calculando comisiones en cada paso.
                                </div>
                            )}

                            <div>
                                <label className="block text-sm font-medium text-zinc-700 mb-2">Destino</label>
                                {isCascade ? (
                                    <div className="flex gap-4 mb-2">
                                        <label className="flex items-center gap-2">
                                            <input type="radio" name="targetType" value="direct" checked={targetType === 'direct'} onChange={() => setTargetType('direct')} />
                                            <span className="text-sm">Empresa Específica</span>
                                        </label>
                                        <label className="flex items-center gap-2">
                                            <input type="radio" name="targetType" value="level" checked={targetType === 'level'} onChange={() => setTargetType('level')} />
                                            <span className="text-sm">Nivel Jerárquico</span>
                                        </label>
                                    </div>
                                ) : null}

                                {targetType === 'direct' ? (
                                    <select
                                        className="w-full h-10 rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                                        value={targetId}
                                        onChange={e => setTargetId(e.target.value)}
                                        required={targetType === 'direct'}
                                    >
                                        <option value="">Seleccionar Destino...</option>
                                        {companies
                                            .filter(c => c.id !== sourceId)
                                            .map(c => <option key={c.id} value={c.id}>{c.name}</option>)
                                        }
                                    </select>
                                ) : (
                                    <select
                                        className="w-full h-10 rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                                        value={targetLevel}
                                        onChange={e => setTargetLevel(e.target.value)}
                                        required={targetType === 'level'}
                                    >
                                        <option value="1">Nivel 1 (Sub-Holding)</option>
                                        <option value="2">Nivel 2 (Operadora)</option>
                                        <option value="3">Nivel 3 (Razón Social)</option>
                                        <option value="4">Nivel 4 (Sucursal)</option>
                                    </select>
                                )}
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-zinc-700 mb-1">Monto Inicial</label>
                                <div className="relative">
                                    <span className="absolute left-3 top-2.5 text-zinc-500">$</span>
                                    <Input
                                        type="number"
                                        className="pl-7"
                                        value={amount}
                                        onChange={e => setAmount(e.target.value)}
                                        placeholder="0.00"
                                        min="0"
                                        step="0.01"
                                        required
                                    />
                                </div>
                            </div>

                            {!isCascade && (
                                <div>
                                    <label className="block text-sm font-medium text-zinc-700 mb-1">Descripción</label>
                                    <Input
                                        value={description}
                                        onChange={e => setDescription(e.target.value)}
                                        placeholder="Motivo de la transferencia"
                                        required={!isCascade}
                                    />
                                </div>
                            )}

                            <div className="pt-4 flex justify-end gap-3">
                                <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
                                <Button type="submit" disabled={isLoading} className="bg-emerald-600 hover:bg-emerald-700 min-w-[120px]">
                                    {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : (isCascade ? 'Ejecutar Cascada 🚀' : 'Transferir')}
                                </Button>
                            </div>
                        </form>
                    ) : (
                        <div className="p-6">
                            <CascadeVisualizer chain={cascadePreview} />
                            <div className="pt-6 flex justify-center">
                                <Button onClick={handleConfirmCascade} size="lg" className="w-full max-w-sm bg-zinc-900 text-white">
                                    Entendido, Cerrar
                                </Button>
                            </div>
                        </div>
                    )}
                </motion.div>
            </div>
        </AnimatePresence>
    );
}
