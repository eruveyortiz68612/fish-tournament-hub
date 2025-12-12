'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/Button';
import { Upload, FileSpreadsheet, CheckCircle2, AlertCircle } from 'lucide-react';
import { reconciliationApi, companiesApi } from '@/lib/api';

export default function StatementUpload({ onSuccess }: { onSuccess: () => void }) {
    const [file, setFile] = useState<File | null>(null);
    const [companyId, setCompanyId] = useState('');
    const [bankName, setBankName] = useState('BBVA');
    const [isLoading, setIsLoading] = useState(false);

    const [companies, setCompanies] = useState<any[]>([]);

    useEffect(() => {
        companiesApi.getAll().then((res: any) => setCompanies(res.companies || res));
    }, []);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            setFile(e.target.files[0]);
        }
    };

    const handleUpload = async () => {
        if (!file || !companyId || !bankName) return;
        setIsLoading(true);

        try {
            const formData = new FormData();
            formData.append('file', file);
            formData.append('companyId', companyId);
            formData.append('bankName', bankName);

            const uploadRes = await reconciliationApi.uploadStatement(formData);
            await reconciliationApi.processStatement(uploadRes.statementId);

            setFile(null);
            onSuccess();
            alert('Estado de cuenta subido y procesado correctamente');

        } catch (err) {
            alert('Error: ' + (err as Error).message);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="bg-white p-6 rounded-lg border border-zinc-200 shadow-sm max-w-xl mx-auto">
            <h3 className="text-lg font-semibold text-zinc-900 mb-4 flex items-center gap-2">
                <Upload className="h-5 w-5 text-emerald-600" />
                Cargar Estado de Cuenta
            </h3>

            <div className="space-y-4">
                <div>
                    <label className="block text-sm font-medium text-zinc-700 mb-1">Empresa</label>
                    <select
                        className="w-full h-10 rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                        value={companyId}
                        onChange={e => setCompanyId(e.target.value)}
                    >
                        <option value="">Seleccionar Empresa...</option>
                        {companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                </div>

                <div>
                    <label className="block text-sm font-medium text-zinc-700 mb-1">Banco</label>
                    <select
                        className="w-full h-10 rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                        value={bankName}
                        onChange={e => setBankName(e.target.value)}
                    >
                        <option value="BBVA">BBVA</option>
                        <option value="Banorte">Banorte</option>
                        <option value="Santander">Santander</option>
                        <option value="CitiBanamex">CitiBanamex</option>
                    </select>
                </div>

                <div className="border-2 border-dashed border-zinc-200 rounded-lg p-6 text-center hover:bg-zinc-50 transition-colors relative">
                    <input
                        type="file"
                        accept=".xlsx,.xls,.csv"
                        onChange={handleFileChange}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                    <div className="flex flex-col items-center">
                        {file ? (
                             <FileSpreadsheet className="h-8 w-8 text-emerald-500 mb-2" />
                        ) : (
                             <Upload className="h-8 w-8 text-zinc-300 mb-2" />
                        )}
                        <p className="text-sm font-medium text-zinc-700">
                            {file ? file.name : 'Arrastra o haz clic para subir Excel/CSV'}
                        </p>
                        <p className="text-xs text-zinc-400 mt-1">Soporta formatos estándar bancarios</p>
                    </div>
                </div>

                <Button
                    onClick={handleUpload}
                    disabled={!file || !companyId || isLoading}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                    {isLoading ? 'Procesando...' : 'Subir y Analizar'}
                </Button>
            </div>
        </div>
    );
}
