import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import Layout from "@/components/Layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Trophy, Medal, Award } from "lucide-react";

const Leaderboard = () => {
  const [capturas, setCapturas] = useState<any[]>([]);
  const [torneos, setTorneos] = useState<any[]>([]);
  const [selectedTorneo, setSelectedTorneo] = useState<string>("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTorneos();
    fetchLeaderboard();

    // Subscribe to realtime updates for leaderboard and capturas
    const leaderboardChannel = supabase
      .channel('leaderboard-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'leaderboard_publicado'
        },
        () => {
          fetchLeaderboard();
        }
      )
      .subscribe();

    const capturasChannel = supabase
      .channel('capturas-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'capturas'
        },
        () => {
          fetchLeaderboard();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(leaderboardChannel);
      supabase.removeChannel(capturasChannel);
    };
  }, [selectedTorneo]);

  const fetchTorneos = async () => {
    const { data } = await supabase
      .from("torneos")
      .select("*")
      .eq("activo", true)
      .order("created_at", { ascending: false });
    
    setTorneos(data || []);
  };

  const fetchLeaderboard = async () => {
    let query = supabase
      .from("leaderboard_publicado")
      .select(`
        *,
        captura:captura_id (
          *,
          equipo:equipo_id (
            nombre,
            capitan
          ),
          torneo:torneo_id (
            nombre
          )
        )
      `)
      .order("publicado_at", { ascending: false });

    const { data } = await query;
    
    if (data) {
      let capturas = data.map((item: any) => item.captura);
      
      if (selectedTorneo !== "all") {
        capturas = capturas.filter((c: any) => c.torneo_id === selectedTorneo);
      }
      
      // Sort by points descending
      capturas.sort((a: any, b: any) => b.puntos - a.puntos);
      
      setCapturas(capturas);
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

  return (
    <Layout>
      <div className="container py-12">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
            <div>
              <h1 className="text-4xl font-bold mb-2">Leaderboard</h1>
              <p className="text-muted-foreground">Clasificación en tiempo real</p>
            </div>
            
            <Select value={selectedTorneo} onValueChange={setSelectedTorneo}>
              <SelectTrigger className="w-[250px]">
                <SelectValue placeholder="Seleccionar torneo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los torneos</SelectItem>
                {torneos.map((torneo) => (
                  <SelectItem key={torneo.id} value={torneo.id}>
                    {torneo.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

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
              ) : capturas.length > 0 ? (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[80px]">Pos.</TableHead>
                        <TableHead>Equipo</TableHead>
                        <TableHead>Capitán</TableHead>
                        <TableHead>Especie</TableHead>
                        <TableHead>Tipo</TableHead>
                        <TableHead>Peso (lb)</TableHead>
                        <TableHead>Long. (in)</TableHead>
                        <TableHead className="text-right">Puntos</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {capturas.map((captura: any, index: number) => (
                        <TableRow key={captura.id} className={index < 3 ? "bg-muted/50" : ""}>
                          <TableCell className="font-medium">
                            <div className="flex items-center gap-2">
                              {getRankIcon(index)}
                              {index + 1}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div>
                              <p className="font-medium">{captura.equipo?.nombre}</p>
                              {getRankBadge(index)}
                            </div>
                          </TableCell>
                          <TableCell>{captura.equipo?.capitan}</TableCell>
                          <TableCell>
                            <Badge variant="outline">{captura.especie}</Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant={captura.tipo === "PESAJE" ? "default" : "secondary"}>
                              {captura.tipo}
                            </Badge>
                          </TableCell>
                          <TableCell>{captura.peso_lb || "-"}</TableCell>
                          <TableCell>{captura.longitud_in || "-"}</TableCell>
                          <TableCell className="text-right font-bold text-lg">
                            {captura.puntos}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <div className="text-center py-12">
                  <Trophy className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-xl font-semibold mb-2">Sin resultados</h3>
                  <p className="text-muted-foreground">
                    Las capturas validadas aparecerán aquí
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Real-time indicator */}
          <div className="flex justify-center mt-6">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <div className="w-2 h-2 bg-success rounded-full animate-pulse"></div>
              Actualización en tiempo real activa
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default Leaderboard;
