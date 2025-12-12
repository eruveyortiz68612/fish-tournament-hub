'use client';

import { useState, useEffect } from 'react';
import { companiesApi } from '@/lib/api';
import StatementUpload from '@/components/reconciliation/StatementUpload';
import MatchingInterface from '@/components/reconciliation/MatchingInterface';
import { Loader2 } from '@/components/ui/Loader2';

export default function ReconciliationPage() {
    const [companyId, setCompanyId] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [refreshTrigger, setRefreshTrigger] = useState(0);

    useEffect(() => {
        const init = async () => {
            try {
                const res: any = await companiesApi.getAll();
                const list = res.companies || res;
                if (list.length > 0) {
                    setCompanyId(list[0].id);
                }
            } catch (err) {
                console.error(err);
            } finally {
                setIsLoading(false);
            }
        };
        init();
    }, []);

    if (isLoading) {
        return <div className="p-8 text-center text-zinc-500"><Loader2 /></div>;
    }

    return (
        <div className="space-y-8">
            <div>
                <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Conciliación Bancaria</h1>
                <p className="text-zinc-500">Carga de estados de cuenta y emparejamiento inteligente</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div>
                    <h2 className="text-lg font-semibold text-zinc-800 mb-4">1. Carga de Archivos</h2>
                    <StatementUpload onSuccess={() => setRefreshTrigger(p => p + 1)} />
                </div>

                <div>
                    <h2 className="text-lg font-semibold text-zinc-800 mb-4">2. Resumen de Conciliación</h2>
                    {companyId && <MatchingInterface companyId={companyId} />}
                </div>
            </div>
        </div>
    );
}
