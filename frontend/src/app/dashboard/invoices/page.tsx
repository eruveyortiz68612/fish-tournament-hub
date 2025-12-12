'use client';

import { useState, useEffect } from 'react';
import { invoicesApi, companiesApi } from '@/lib/api';
import InvoiceList, { Invoice } from '@/components/invoices/InvoiceList';
import NewInvoiceModal from '@/components/invoices/NewInvoiceModal';
import { Button } from '@/components/ui/Button';
import { Loader2 } from '@/components/ui/Loader2';
import { Plus, Filter } from 'lucide-react';

export default function InvoicesPage() {
    const [activeTab, setActiveTab] = useState<'payable' | 'receivable'>('payable');
    const [invoices, setInvoices] = useState<Invoice[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);

    // In a real app, this would come from a Context or Selector (current company)
    // For now, let's auto-select the first company from API or hardcode one for demo if empty
    const [currentCompanyId, setCurrentCompanyId] = useState<string | null>(null);

    useEffect(() => {
        // Init: Load a default company ID to show invoices for
        const init = async () => {
            const res: any = await companiesApi.getAll();
            const list = res.companies || res;
            if (list.length > 0) {
                // Determine "My Company" (simulated).
                // In demo, we might want to see EVERYTHING.
                // But the API requires filtering by ID. Let's pick the first one (Holding).
                setCurrentCompanyId(list[0].id);
            }
        };
        init();
    }, []);

    useEffect(() => {
        if (currentCompanyId) {
            loadInvoices();
        }
    }, [currentCompanyId, activeTab]);

    const loadInvoices = async () => {
        setIsLoading(true);
        try {
            const res: any = activeTab === 'payable'
                ? await invoicesApi.getPayable(currentCompanyId!)
                : await invoicesApi.getReceivable(currentCompanyId!);

            setInvoices(res || []);
        } catch (err) {
            console.error(err);
            setInvoices([]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleMarkPaid = async (id: string) => {
        if (!confirm('¿Confirmar pago de esta factura?')) return;
        try {
            await invoicesApi.markPaid(id);
            loadInvoices(); // Refresh
        } catch (err) {
            alert('Error updating invoice');
        }
    };

    if (!currentCompanyId) {
        return <div className="p-8 text-center text-zinc-500">Cargando contexto de empresa...</div>;
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Gestión de Facturas</h1>
                    <p className="text-zinc-500">Control de cuentas por pagar y cobrar intercompañía</p>
                </div>
                <div className="flex gap-2">
                    <Button variant="outline" className="gap-2">
                        <Filter className="h-4 w-4" />
                        Filtrar
                    </Button>
                    <Button className="gap-2 bg-emerald-600 hover:bg-emerald-700" onClick={() => setIsModalOpen(true)}>
                        <Plus className="h-4 w-4" />
                        Nueva Factura
                    </Button>
                </div>
            </div>

            {/* Tabs */}
            <div className="border-b border-zinc-200">
                <nav className="-mb-px flex space-x-8">
                    <button
                        onClick={() => setActiveTab('payable')}
                        className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors ${activeTab === 'payable'
                            ? 'border-emerald-500 text-emerald-600'
                            : 'border-transparent text-zinc-500 hover:text-zinc-700 hover:border-zinc-300'
                            }`}
                    >
                        Por Pagar (Payables)
                    </button>
                    <button
                        onClick={() => setActiveTab('receivable')}
                        className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors ${activeTab === 'receivable'
                            ? 'border-blue-500 text-blue-600'
                            : 'border-transparent text-zinc-500 hover:text-zinc-700 hover:border-zinc-300'
                            }`}
                    >
                        Por Cobrar (Receivables)
                    </button>
                </nav>
            </div>

            {/* Content */}
            {isLoading ? (
                <div className="flex justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-zinc-300" />
                </div>
            ) : (
                <InvoiceList
                    invoices={invoices}
                    type={activeTab}
                    onMarkPaid={handleMarkPaid}
                />
            )}

            <NewInvoiceModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onSuccess={() => {
                    loadInvoices();
                    // Maybe show toast
                }}
            />
        </div>
    );
}
