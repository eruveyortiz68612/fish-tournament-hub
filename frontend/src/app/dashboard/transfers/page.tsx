'use client';

import { useState, useEffect } from 'react';
import { transfersApi, companiesApi } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Loader2, RefreshCw, Plus } from 'lucide-react';
import NewTransferModal from '@/components/transfers/NewTransferModal';

// Simple list for now, reusing concepts if possible or just plain rows
const TransferItem = ({ transfer }: { transfer: any }) => (
    <div className="bg-white p-4 rounded-lg border border-zinc-200 shadow-sm flex items-center justify-between">
        <div>
            <div className="flex items-center gap-2 text-sm text-zinc-500 mb-1">
                <span>{new Date(transfer.transfer_date).toLocaleDateString()}</span>
                {transfer.chain_id && <span className="bg-blue-50 text-blue-600 px-2 py-0.5 rounded text-xs">Cascada/Automática</span>}
            </div>
            <div className="font-medium text-zinc-900 flex items-center gap-2">
                {transfer.source_company_name}
                <span className="text-zinc-400">→</span>
                {transfer.target_company_name}
            </div>
            {transfer.description && <div className="text-xs text-zinc-400 mt-1">{transfer.description}</div>}
        </div>
        <div className="text-right">
            <div className="font-bold text-zinc-900">${Number(transfer.amount).toLocaleString('es-MX', { minimumFractionDigits: 2 })}</div>
            <div className={`text-xs ${transfer.reconciled ? 'text-emerald-500' : 'text-amber-500'}`}>
                {transfer.reconciled ? 'Conciliado' : 'Pendiente'}
            </div>
        </div>
    </div>
);

export default function TransfersPage() {
    const [transfers, setTransfers] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);

    // Simplification: Load transfers for ALL companies for the admin dashboard
    // But API requires companyId. Let's use the Holding ID.
    const [holdingId, setHoldingId] = useState<string | null>(null);

    useEffect(() => {
        loadHolding();
    }, []);

    useEffect(() => {
        if (holdingId) loadData();
    }, [holdingId]);

    const loadHolding = async () => {
        const res: any = await companiesApi.getAll();
        const list = res.companies || res;
        if (list.length > 0) setHoldingId(list[0].id);
    };

    const loadData = async () => {
        setIsLoading(true);
        try {
            // Fetch ALL transfers involving the holding (should be most of them in a top-down view)
            // Or create an endpoint for "All Transfers" in admin.
            // For now, use existing getTransfersByCompany with Holding ID.
            const res: any = await transfersApi.getTransfersByCompany(holdingId!);
            setTransfers(res || []);
        } catch (err) {
            console.error(err);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Transferencias</h1>
                    <p className="text-zinc-500">Movimientos de fondos y dispersión en cascada</p>
                </div>
                <Button onClick={() => setIsModalOpen(true)} className="gap-2 bg-zinc-900 text-white hover:bg-zinc-800">
                    <Plus className="h-4 w-4" />
                    Nueva Transferencia
                </Button>
            </div>

            {isLoading ? (
                <div className="flex justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-zinc-300" />
                </div>
            ) : (
                <div className="space-y-3">
                    {transfers.length === 0 ? (
                        <div className="text-center py-12 text-zinc-400">No hay transferencias registradas</div>
                    ) : (
                        transfers.map(t => <TransferItem key={t.id} transfer={t} />)
                    )}
                </div>
            )}

            <NewTransferModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onSuccess={loadData}
            />
        </div>
    );
}
