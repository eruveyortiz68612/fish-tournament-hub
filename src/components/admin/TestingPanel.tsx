import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { 
  Database,
  Trash2,
  Play,
  CheckCircle,
  XCircle,
  RefreshCw,
  AlertTriangle,
  Loader2,
  ShieldCheck
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface TestResult {
  step: string;
  success: boolean;
  message: string;
  data?: any;
}

export function TestingPanel() {
  const [loading, setLoading] = useState<string | null>(null);
  const [results, setResults] = useState<TestResult[]>([]);
  const [lastAction, setLastAction] = useState<string | null>(null);
  const [modalidad, setModalidad] = useState<'MARLIN' | 'JUNIOR' | 'SABALO'>('MARLIN');

  const executeAction = async (action: 'seed' | 'clear' | 'verify') => {
    setLoading(action);
    setResults([]);
    setLastAction(action);
    
    try {
      const { data, error } = await supabase.functions.invoke('seed-test-data', {
        body: { action, modalidad },
      });

      if (error) throw error;

      setResults(data.results || []);
      
      const successCount = data.results?.filter((r: TestResult) => r.success).length || 0;
      const failCount = data.results?.filter((r: TestResult) => !r.success).length || 0;

      if (failCount === 0) {
        toast.success(`${action === 'seed' ? 'Seeds' : action === 'clear' ? 'Limpieza' : 'Verificación'} completada: ${successCount} pasos exitosos`);
      } else {
        toast.warning(`Completado con ${failCount} errores de ${successCount + failCount} pasos`);
      }
    } catch (error: any) {
      console.error('Error:', error);
      toast.error(error.message || `Error al ejecutar ${action}`);
    } finally {
      setLoading(null);
    }
  };

  const getActionLabel = (action: string) => {
    switch (action) {
      case 'seed': return 'Poblar datos de prueba';
      case 'clear': return 'Limpiar datos de prueba';
      case 'verify': return 'Verificar conteos';
      default: return action;
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5 text-primary" />
            Panel de Pruebas
          </CardTitle>
          <CardDescription>
            Gestiona datos de prueba aislados del torneo en producción
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert className="border-green-500/30 bg-green-500/5">
            <ShieldCheck className="h-4 w-4 text-green-600" />
            <AlertTitle className="text-green-700">Producción protegida</AlertTitle>
            <AlertDescription className="text-green-600">
              Todas las acciones operan SOLO sobre el torneo de prueba (🧪). Los datos del torneo real están completamente protegidos.
            </AlertDescription>
          </Alert>

          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Cómo funciona</AlertTitle>
            <AlertDescription>
              <ul className="list-disc list-inside mt-1 space-y-1 text-sm">
                <li><strong>Poblar:</strong> Crea un torneo "🧪 TORNEO DE PRUEBA" con equipos, inscripciones, capturas y finanzas ficticias</li>
                <li><strong>Limpiar:</strong> Elimina SOLO los datos del torneo de prueba</li>
                <li><strong>Verificar:</strong> Muestra conteos totales y del torneo de prueba por separado</li>
              </ul>
            </AlertDescription>
          </Alert>

          <div className="space-y-2">
            <p className="text-sm font-medium">Modalidad del torneo de prueba</p>
            <div className="flex flex-wrap gap-2">
              {(['MARLIN', 'JUNIOR', 'SABALO'] as const).map((m) => (
                <Button
                  key={m}
                  size="sm"
                  variant={modalidad === m ? 'default' : 'outline'}
                  disabled={loading !== null}
                  onClick={() => setModalidad(m)}
                >
                  {m === 'MARLIN' ? 'Marlín' : m === 'JUNIOR' ? 'Junior (niños)' : 'Sábalo'}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button
              onClick={() => executeAction('verify')}
              disabled={loading !== null}
              variant="outline"
            >
              {loading === 'verify' ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4 mr-2" />
              )}
              Verificar Estado
            </Button>

            <Button
              onClick={() => executeAction('seed')}
              disabled={loading !== null}
              variant="default"
            >
              {loading === 'seed' ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Play className="h-4 w-4 mr-2" />
              )}
              Poblar Datos de Prueba
            </Button>

            <Button
              onClick={() => executeAction('clear')}
              disabled={loading !== null}
              variant="destructive"
            >
              {loading === 'clear' ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4 mr-2" />
              )}
              Limpiar Datos de Prueba
            </Button>
          </div>
        </CardContent>
      </Card>

      {results.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              Resultados: {lastAction && getActionLabel(lastAction)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {results.map((result, idx) => (
                <div 
                  key={idx}
                  className={`flex items-center justify-between p-3 rounded-lg border ${
                    result.step.startsWith('───')
                      ? 'bg-muted/50 border-border'
                      : result.success 
                        ? 'bg-green-500/5 border-green-500/20' 
                        : 'bg-red-500/5 border-red-500/20'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {result.step.startsWith('───') ? (
                      <Database className="h-5 w-5 text-primary" />
                    ) : result.success ? (
                      <CheckCircle className="h-5 w-5 text-green-500" />
                    ) : (
                      <XCircle className="h-5 w-5 text-red-500" />
                    )}
                    <span className={`font-medium ${result.step.startsWith('───') ? 'text-primary' : ''}`}>
                      {result.step}
                    </span>
                  </div>
                  <Badge variant={result.success ? 'secondary' : 'destructive'}>
                    {result.message}
                  </Badge>
                </div>
              ))}
            </div>

            <div className="mt-4 pt-4 border-t">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Exitosos:</span>
                <span className="font-medium text-green-600">
                  {results.filter(r => r.success).length}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Fallidos:</span>
                <span className="font-medium text-red-600">
                  {results.filter(r => !r.success).length}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
