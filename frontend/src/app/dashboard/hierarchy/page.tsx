'use client';

import { useEffect, useState } from 'react';
import { companiesApi } from '@/lib/api';
import CompanyTree, { CompanyNode } from '@/components/hierarchy/CompanyTree';
import { Button } from '@/components/ui/Button';
import { Plus } from 'lucide-react';

export default function HierarchyPage() {
    const [companies, setCompanies] = useState<CompanyNode[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            // Check cache or delay if needed in real app
            const result: any = await companiesApi.getTree();

            // Backend returns: { companies: [...] } or just array based on implementation.
            // My seed returns an array of root nodes.
            // Let's normalize just in case.
            const data = Array.isArray(result) ? result : (result.companies || []);
            setCompanies(data);
        } catch (err) {
            console.error(err);
            setError('Error cargando estructura corporativa');
        } finally {
            setIsLoading(false);
        }
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600"></div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Estructura Corporativa</h1>
                    <p className="text-zinc-500">Visualización jerárquica de 5 niveles</p>
                </div>
                <Button className="gap-2">
                    <Plus className="h-4 w-4" />
                    Nueva Empresa
                </Button>
            </div>

            {error ? (
                <div className="p-4 rounded-lg bg-red-50 text-red-600 border border-red-200">
                    {error}
                </div>
            ) : (
                <CompanyTree data={companies} />
            )}
        </div>
    );
}
