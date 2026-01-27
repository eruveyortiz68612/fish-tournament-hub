import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import Layout from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Trophy, Medal, Award, WifiOff, RefreshCw, AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import EquipoCapturasDialog from "@/components/leaderboard/EquipoCapturasDialog";
import { useOffline } from "@/hooks/useOffline";
import { OfflineIndicator } from "@/components/OfflineIndicator";
import { Button } from "@/components/ui/button";

const Leaderboard = () => {
  const [equipos, setEquipos] = useState<any[]>([]);
  const [torneos, setTorneos] = useState<any[]>([]);
  const [selectedTorneo, setSelectedTorneo] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [selectedEquipo, setSelectedEquipo] = useState<any>(null);
  const [equipoCapturas, setEquipoCapturas] = useState<any[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [userRoles, setUserRoles] = useState<string[]>([]);
  const [usingCache, setUsingCache] = useState(false);
  const [cacheTime, setCacheTime] = useState<string | null>(null);

  const {
    isOnline,
    pendingSync,
    getCachedTorneos,
    getCachedLeaderboard,
    cacheTorneoData,
    cacheLeaderboardData,
  } = useOffline();

  useEffect(() => {
    fetchTorneos();
    fetchUserRoles();
  }, [isOnline]);

  useEffect(() => {
    if (selectedTorneo) {
      fetchLeaderboard();
    }
  }, [selectedTorneo, isOnline]);

  // Subscribe to realtime updates when online
  useEffect(() => {
    if (!isOnline || !selectedTorneo) return;

    const capturasChannel = supabase
      .channel('capturas-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'capturas',
          filter: 'estado=in.(VALIDADO,PUBLICADO)'
        },
        () => {
          fetchLeaderboard();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(capturasChannel);
    };
  }, [selectedTorneo, isOnline]);

  const fetchTorneos = async () => {
    if (!isOnline) {
      // Load from cache
      const cachedTorneos = await getCachedTorneos();
      if (cachedTorneos.length > 0) {
        setTorneos(cachedTorneos);
        if (!selectedTorneo) {
          setSelectedTorneo(cachedTorneos[0].id);
        }
      }
      return;
    }

    const { data } = await supabase
      .from("torneos")
      .select("*")
      .eq("activo", true)
      .order("created_at", { ascending: false });
    
    setTorneos(data || []);
    
    // Cache torneos for offline use
    if (data) {
      for (const torneo of data) {
        await cacheTorneoData(torneo);
      }
    }
    
    // Seleccionar el primer torneo activo por defecto si no hay selección
    if (data && data.length > 0 && !selectedTorneo) {
      setSelectedTorneo(data[0].id);
    }
  };

  const fetchUserRoles = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id);
      
      if (data) {
        setUserRoles(data.map(r => r.role));
      }
    }
  };

  const fetchLeaderboard = async () => {
    if (!selectedTorneo) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setUsingCache(false);
    setCacheTime(null);

    if (!isOnline) {
      // Load from cache
      const cached = await getCachedLeaderboard(selectedTorneo);
      if (cached) {
        setEquipos(cached.equipos);
        setUsingCache(true);
        setCacheTime(cached.cached_at);
      }
      setLoading(false);
      return;
    }

    // Use equipos_leaderboard view to avoid exposing contact info to public
    let query = supabase
      .from("capturas")
      .select(`
        *,
        equipo:equipos_leaderboard!equipo_id (
          id,
          nombre,
          capitan
        ),
        torneo:torneo_id (
          nombre
        )
      `)
      .in("estado", ["VALIDADO", "PUBLICADO"])
      .eq("torneo_id", selectedTorneo);

    const { data } = await query;
    
    if (data) {
      // Agrupar por equipo y sumar puntos
      const equiposMap = new Map();
      
      data.forEach((captura: any) => {
        const equipoId = captura.equipo.id;
        
        if (!equiposMap.has(equipoId)) {
          equiposMap.set(equipoId, {
            id: equipoId,
            nombre: captura.equipo.nombre,
            capitan: captura.equipo.capitan,
            puntos: 0,
            capturas: 0,
          });
        }
        
        const equipo = equiposMap.get(equipoId);
        equipo.puntos += captura.puntos || 0;
        equipo.capturas += 1;
      });
      
      // Convertir a array y ordenar por puntos descendente
      const equiposArray = Array.from(equiposMap.values())
        .sort((a, b) => b.puntos - a.puntos);
      
      setEquipos(equiposArray);

      // Cache for offline use
      await cacheLeaderboardData(selectedTorneo, equiposArray);
    }
    
    setLoading(false);
  };

  const getRankIcon = (index: number) => {
    if (index === 0) return <Trophy className="h-5 w-5 text-warning" />;
    if (index === 1) return <Medal className="h-5 w-5 text-muted-foreground" />;
    if (index === 2) return <Award className="h-5 w-5 text-amber-600" />;
    return null;
  };

  const getRankBadge = (index: number) => {
    if (index === 0) return <Badge className="bg-warning">1º Lugar</Badge>;
    if (index === 1) return <Badge variant="secondary">2º Lugar</Badge>;
    if (index === 2) return <Badge variant="outline">3º Lugar</Badge>;
    return null;
  };

  const handleEquipoClick = async (equipo: any) => {
    // Verificar si el usuario tiene rol ADMIN o JUEZ
    const canViewDetails = userRoles.includes('ADMIN') || userRoles.includes('JUEZ');
    
    if (!canViewDetails) {
      return; // No hacer nada si no tiene permisos
    }

    setSelectedEquipo(equipo);
    
    // Fetch capturas del equipo
    const { data } = await supabase
      .from("capturas")
      .select("*")
      .eq("equipo_id", equipo.id)
      .eq("torneo_id", selectedTorneo)
      .in("estado", ["VALIDADO", "PUBLICADO"])
      .order("created_at", { ascending: false });
    setEquipoCapturas(data || []);
    setDialogOpen(true);
  };

  const formatCacheTime = (isoString: string) => {
    const date = new Date(isoString);
    return date.toLocaleString('es-MX', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <Layout>
      <div className="container py-12">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
            <div>
              <h1 className="text-4xl font-bold mb-2">Leaderboard</h1>
              <p className="text-muted-foreground">
                {usingCache ? 'Datos guardados localmente' : 'Clasificación en tiempo real'}
              </p>
            </div>
            
            <div className="flex items-center gap-4">
              {!isOnline && (
                <Badge variant="destructive" className="flex items-center gap-1">
                  <WifiOff className="h-3 w-3" />
                  Offline
                </Badge>
              )}
              <Select value={selectedTorneo} onValueChange={setSelectedTorneo}>
                <SelectTrigger className="w-[250px]">
                  <SelectValue placeholder="Seleccionar torneo" />
                </SelectTrigger>
                <SelectContent>
                  {torneos.map((torneo) => (
                    <SelectItem key={torneo.id} value={torneo.id}>
                      {torneo.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Offline Status */}
          {(!isOnline || pendingSync > 0) && (
            <div className="mb-6">
              <OfflineIndicator variant="full" />
            </div>
          )}

          {/* Cache Notice */}
          {usingCache && cacheTime && (
            <Card className="mb-4 border-warning">
              <CardContent className="py-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm text-warning-foreground">
                    <WifiOff className="h-4 w-4" />
                    <span>
                      Mostrando datos guardados del {formatCacheTime(cacheTime)}
                    </span>
                  </div>
                  {isOnline && (
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={fetchLeaderboard}
                      className="flex items-center gap-2"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Actualizar
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Disclaimer - Resultados no oficiales */}
          <Alert className="mb-4 border-warning/50 bg-warning/10">
            <AlertCircle className="h-4 w-4 text-warning" />
            <AlertDescription className="text-warning-foreground">
              <strong>Resultados en vivo no oficiales.</strong> Los resultados serán oficiales una vez que se cierre la báscula y se validen todas las capturas.
            </AlertDescription>
          </Alert>

          <Card>
            <CardHeader>
              <CardTitle>Clasificación General</CardTitle>
              <CardDescription>
                Solo se muestran capturas validadas y publicadas
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="text-center py-8">
                  <p className="text-muted-foreground">Cargando resultados...</p>
                </div>
              ) : equipos.length > 0 ? (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[80px]">Pos.</TableHead>
                        <TableHead>Equipo</TableHead>
                        <TableHead>Capitán</TableHead>
                        <TableHead>Capturas</TableHead>
                        <TableHead className="text-right">Puntos Totales</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {equipos.map((equipo: any, index: number) => {
                        const canViewDetails = userRoles.includes('ADMIN') || userRoles.includes('JUEZ');
                        return (
                          <TableRow 
                            key={equipo.id} 
                            className={`${index < 3 ? "bg-muted/50" : ""} ${canViewDetails ? "cursor-pointer hover:bg-accent transition-colors" : ""}`}
                            onClick={() => handleEquipoClick(equipo)}
                          >
                            <TableCell className="font-medium">
                            <div className="flex items-center gap-2">
                              {getRankIcon(index)}
                              {index + 1}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col gap-1">
                              <span className="font-medium">{equipo.nombre}</span>
                              {getRankBadge(index)}
                            </div>
                          </TableCell>
                          <TableCell>{equipo.capitan}</TableCell>
                          <TableCell>
                            <Badge variant="secondary">{equipo.capturas} {equipo.capturas === 1 ? 'captura' : 'capturas'}</Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <span className="font-bold text-primary text-lg">{equipo.puntos}</span>
                          </TableCell>
                        </TableRow>
                      );
                      })}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <div className="text-center py-12">
                  <Trophy className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-xl font-semibold mb-2">Sin resultados</h3>
                  <p className="text-muted-foreground">
                    {usingCache 
                      ? 'No hay datos guardados para este torneo' 
                      : 'Las capturas validadas aparecerán aquí'}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Real-time indicator */}
          <div className="flex justify-center mt-6">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              {isOnline && !usingCache ? (
                <>
                  <div className="w-2 h-2 bg-success rounded-full animate-pulse"></div>
                  Actualización en tiempo real activa
                </>
              ) : (
                <>
                  <WifiOff className="w-4 h-4" />
                  {usingCache ? 'Mostrando datos guardados' : 'Sin conexión'}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Dialog de capturas del equipo */}
      <EquipoCapturasDialog 
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        equipo={selectedEquipo}
        capturas={equipoCapturas}
      />
    </Layout>
  );
};

export default Leaderboard;
