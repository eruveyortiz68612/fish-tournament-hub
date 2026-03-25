import { useState } from 'react';
import { Wifi, WifiOff, Cloud, CloudOff, RefreshCw, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useAppBootstrap } from '@/context/AppBootstrapContext';
import { cn } from '@/lib/utils';

interface OfflineIndicatorProps {
  variant?: 'minimal' | 'full';
  className?: string;
}

export function OfflineIndicator({ variant = 'minimal', className }: OfflineIndicatorProps) {
  const { offline } = useAppBootstrap();
  const { 
    isOnline, 
    pendingSync, 
    isSyncing, 
    lastSyncTime,
    forcSync,
    clearAllOfflineData 
  } = offline;
  const [isExpanded, setIsExpanded] = useState(false);

  if (variant === 'minimal') {
    return (
      <div className={cn('flex items-center gap-2', className)}>
        {isOnline ? (
          <div className="flex items-center gap-1.5 text-success">
            <Wifi className="h-4 w-4" />
            <span className="text-xs hidden sm:inline">En línea</span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-destructive">
            <WifiOff className="h-4 w-4" />
            <span className="text-xs hidden sm:inline">Sin conexión</span>
          </div>
        )}
        
        {pendingSync > 0 && (
          <Badge variant={isOnline ? 'secondary' : 'destructive'} className="text-xs">
            {isSyncing ? (
              <RefreshCw className="h-3 w-3 mr-1 animate-spin" />
            ) : (
              <CloudOff className="h-3 w-3 mr-1" />
            )}
            {pendingSync} pendiente{pendingSync > 1 ? 's' : ''}
          </Badge>
        )}
      </div>
    );
  }

  return (
    <Card className={cn('w-full', className)}>
      <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              {isOnline ? (
                <>
                  <Cloud className="h-4 w-4 text-success" />
                  Conectado
                </>
              ) : (
                <>
                  <CloudOff className="h-4 w-4 text-destructive" />
                  Modo Offline
                </>
              )}
            </CardTitle>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm">
                {isExpanded ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </Button>
            </CollapsibleTrigger>
          </div>
        </CardHeader>
        
        <CollapsibleContent>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Estado de conexión</span>
                <Badge variant={isOnline ? 'default' : 'destructive'}>
                  {isOnline ? 'En línea' : 'Offline'}
                </Badge>
              </div>
              
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Pendientes de sincronizar</span>
                <Badge variant={pendingSync > 0 ? 'secondary' : 'outline'}>
                  {pendingSync}
                </Badge>
              </div>
              
              {lastSyncTime && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Última sincronización</span>
                  <span className="text-xs">
                    {lastSyncTime.toLocaleTimeString()}
                  </span>
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={forcSync}
                disabled={!isOnline || isSyncing || pendingSync === 0}
                className="flex-1"
              >
                <RefreshCw className={cn('h-4 w-4 mr-2', isSyncing && 'animate-spin')} />
                {isSyncing ? 'Sincronizando...' : 'Sincronizar'}
              </Button>
              
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" size="sm">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>¿Limpiar datos offline?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Esto eliminará todos los datos guardados localmente, incluyendo 
                      capturas pendientes de sincronizar. Esta acción no se puede deshacer.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction onClick={clearAllOfflineData}>
                      Limpiar todo
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>

            {!isOnline && (
              <div className="p-3 bg-muted rounded-lg">
                <p className="text-xs text-muted-foreground">
                  <strong>Modo offline activo:</strong> Puedes registrar capturas y 
                  ver datos guardados. Todo se sincronizará 
                  automáticamente cuando recuperes la conexión.
                </p>
              </div>
            )}
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}

// Floating indicator for the corner of the screen
export function OfflineBadge() {
  const { offline } = useAppBootstrap();
  const { isOnline, pendingSync, isSyncing, forcSync } = offline;

  // Don't show anything if online and no pending
  if (isOnline && pendingSync === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50">
      <button
        onClick={() => {
          if (isOnline && pendingSync > 0) {
            forcSync();
          }
        }}
        className={cn(
          'flex items-center gap-2 px-4 py-2.5 rounded-full shadow-lg cursor-pointer transition-transform hover:scale-105 active:scale-95',
          isOnline ? 'bg-primary text-primary-foreground' : 'bg-destructive text-destructive-foreground'
        )}
      >
        {!isOnline && <WifiOff className="h-4 w-4" />}
        {pendingSync > 0 && (
          <>
            {isSyncing ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <CloudOff className="h-4 w-4" />
            )}
            <span className="text-sm font-medium">
              {isSyncing ? 'Sincronizando...' : `${pendingSync} pendiente${pendingSync > 1 ? 's' : ''}`}
            </span>
          </>
        )}
        {!isOnline && pendingSync === 0 && (
          <span className="text-sm font-medium">Sin conexión</span>
        )}
      </button>
    </div>
  );
}
