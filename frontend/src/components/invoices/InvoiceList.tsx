'use client';

import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow
} from '@/components/ui/table'; // We need to create this first, or just use raw HTML
// Actually, raw HTML/Tailwind is faster for now as I don't have shadcn Table component yet.

import { FileText, CheckCircle2, Clock, DollarSign, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export interface Invoice {
    id: string;
    biller_company_name: string;
    billable_company_name: string;
    amount: number;
    invoice_date: string;
    due_date: string;
    payment_status: 'pending' | 'paid' | 'cancelled';
    service_description: string;
}

interface InvoiceListProps {
    invoices: Invoice[];
    type: 'payable' | 'receivable'; // 'payable' = I owe money, 'receivable' = They owe me
    onMarkPaid?: (id: string) => void;
}

export default function InvoiceList({ invoices, type, onMarkPaid }: InvoiceListProps) {
    if (!invoices || invoices.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-12 text-zinc-400 bg-white rounded-xl border border-dashed border-zinc-200">
                <FileText className="h-12 w-12 mb-3 opacity-20" />
                <p>No hay facturas {type === 'payable' ? 'por pagar' : 'por cobrar'}</p>
            </div>
        );
    }

    return (
        <div className="bg-white rounded-xl border border-zinc-200 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                    <thead className="bg-zinc-50 text-zinc-500 font-medium border-b border-zinc-200">
                        <tr>
                            <th className="px-6 py-3">Concepto</th>
                            <th className="px-6 py-3">Contraparte</th>
                            <th className="px-6 py-3">Fechas</th>
                            <th className="px-6 py-3 text-right">Monto</th>
                            <th className="px-6 py-3 text-center">Estado</th>
                            {type === 'payable' && <th className="px-6 py-3 text-right">Acción</th>}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                        {invoices.map((inv) => (
                            <tr key={inv.id} className="hover:bg-zinc-50/50 transition-colors">
                                <td className="px-6 py-4">
                                    <div className="font-medium text-zinc-900">{inv.service_description}</div>
                                    <div className="text-xs text-zinc-400 font-mono mt-1">ID: {inv.id.slice(0, 8)}</div>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="flex items-center gap-2 text-zinc-600">
                                        {type === 'payable' ? (
                                            <>
                                                <ArrowRight className="h-4 w-4 text-red-400" />
                                                <span className="font-medium">{inv.biller_company_name}</span>
                                            </>
                                        ) : (
                                            <>
                                                <ArrowRight className="h-4 w-4 text-emerald-400 rotate-180" />
                                                <span className="font-medium">{inv.billable_company_name}</span>
                                            </>
                                        )}
                                    </div>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="flex flex-col gap-1">
                                        <div className="text-xs text-zinc-500">
                                            Emisión: {new Date(inv.invoice_date).toLocaleDateString()}
                                        </div>
                                        <div className={`text-xs font-medium ${new Date(inv.due_date) < new Date() ? 'text-red-600' : 'text-zinc-500'
                                            }`}>
                                            Vence: {new Date(inv.due_date).toLocaleDateString()}
                                        </div>
                                    </div>
                                </td>
                                <td className="px-6 py-4 text-right">
                                    <span className="font-bold text-zinc-900 text-base">
                                        ${Number(inv.amount).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                                    </span>
                                </td>
                                <td className="px-6 py-4 text-center">
                                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${inv.payment_status === 'paid'
                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                            : inv.payment_status === 'cancelled'
                                                ? 'bg-red-50 text-red-700 border-red-200'
                                                : 'bg-amber-50 text-amber-700 border-amber-200'
                                        }`}>
                                        {inv.payment_status === 'paid' && <CheckCircle2 className="h-3.5 w-3.5" />}
                                        {inv.payment_status === 'pending' && <Clock className="h-3.5 w-3.5" />}
                                        <span className="capitalize">{inv.payment_status === 'pending' ? 'Pendiente' : inv.payment_status}</span>
                                    </span>
                                </td>
                                {type === 'payable' && (
                                    <td className="px-6 py-4 text-right">
                                        {inv.payment_status === 'pending' && (
                                            <Button
                                                size="sm"
                                                className="bg-zinc-900 hover:bg-zinc-800 text-white shadow-sm"
                                                onClick={() => onMarkPaid?.(inv.id)}
                                            >
                                                Pagar
                                            </Button>
                                        )}
                                    </td>
                                )}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
