'use client';

import { useState, useEffect } from 'react';
import { invoicesApi, companiesApi } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { X } from 'lucide-react';
import { Loader2 } from '@/components/ui/Loader2';
import { motion, AnimatePresence } from 'framer-motion';

// Quick interface for Company to populate dropdowns
interface CompanySimple { id: string; name: string; }

interface NewInvoiceModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
}

export default function NewInvoiceModal({ isOpen, onClose, onSuccess }: NewInvoiceModalProps) {
    const [companies, setCompanies] = useState<CompanySimple[]>([]);
    const [isLoading, setIsLoading] = useState(false);

    // Form State
    const [billerId, setBillerId] = useState('');
    const [billableId, setBillableId] = useState('');
    const [amount, setAmount] = useState('');
    const [description, setDescription] = useState('');
    const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().split('T')[0]);
    const [dueDate, setDueDate] = useState('');

    useEffect(() => {
        if (isOpen) {
            loadCompanies();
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

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        try {
            await invoicesApi.create({
                billerCompanyId: billerId,
                billableCompanyId: billableId,
                amount: parseFloat(amount),
                serviceDescription: description,
                invoiceDate,
                dueDate
            });
            onSuccess();
            onClose();
        } catch (err) {
            alert('Error creating invoice: ' + (err as Error).message);
        } finally {
            setIsLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden"
                >
                    <div className="p-6 border-b border-zinc-100 flex items-center justify-between bg-zinc-50">
                        <h2 className="text-lg font-bold text-zinc-900">Nueva Factura Inter-Compañía</h2>
                        <button onClick={onClose} className="text-zinc-400 hover:text-zinc-600">
                            <X className="h-5 w-5" />
                        </button>
                    </div>

                    <form onSubmit={handleSubmit} className="p-6 space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-zinc-700 mb-1">Emisor (Biller)</label>
                                <select
                                    className="w-full h-10 rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                                    value={billerId}
                                    onChange={e => setBillerId(e.target.value)}
                                    required
                                >
                                    <option value="">Seleccionar...</option>
                                    {companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-zinc-700 mb-1">Receptor (Paga)</label>
                                <select
                                    className="w-full h-10 rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                                    value={billableId}
                                    onChange={e => setBillableId(e.target.value)}
                                    required
                                >
                                    <option value="">Seleccionar...</option>
                                    {companies
                                        .filter(c => c.id !== billerId) // Simple filter
                                        .map(c => <option key={c.id} value={c.id}>{c.name}</option>)
                                    }
                                </select>
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-zinc-700 mb-1">Concepto / Servicio</label>
                            <Input
                                value={description}
                                onChange={e => setDescription(e.target.value)}
                                placeholder="Ej: Servicios Administrativos Octubre"
                                required
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-zinc-700 mb-1">Monto (MXN)</label>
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

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-zinc-700 mb-1">Fecha Emisión</label>
                                <Input
                                    type="date"
                                    value={invoiceDate}
                                    onChange={e => setInvoiceDate(e.target.value)}
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-zinc-700 mb-1">Fecha Vencimiento</label>
                                <Input
                                    type="date"
                                    value={dueDate}
                                    onChange={e => setDueDate(e.target.value)}
                                    required
                                />
                            </div>
                        </div>

                        <div className="pt-4 flex justify-end gap-3">
                            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
                            <Button type="submit" disabled={isLoading} className="bg-emerald-600 hover:bg-emerald-700 min-w-[120px]">
                                {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Generar Factura'}
                            </Button>
                        </div>
                    </form>
                </motion.div>
            </div>
        </AnimatePresence>
    );
}
