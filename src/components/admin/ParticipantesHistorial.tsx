import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Users, Search, Filter } from "lucide-react";

interface ParticipantRecord {
  nombre: string;
  email: string;
  telefono: string | null;
  torneos_count: number;
  ultimo_torneo: string;
  inscrito_actual: boolean;
}

export const ParticipantesHistorial = () => {
  const [participants, setParticipants] = useState<ParticipantRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterNoInscritos, setFilterNoInscritos] = useState(false);

  useEffect(() => {
    fetchParticipants();
  }, []);

  const fetchParticipants = async () => {
    try {
      // Get the active tournament
      const { data: activeTorneos } = await supabase
        .from("torneos")
        .select("id, nombre")
        .eq("activo", true)
        .eq("finalizado", false)
        .limit(1);

      const activeTorneoId = activeTorneos?.[0]?.id || null;

      // Get all participants with their inscriptions and tournament info
      const { data: participantes, error } = await supabase
        .from("participantes")
        .select(`
          nombre,
          email,
          telefono,
          equipo_id,
          equipos!inner (
            id,
            inscripciones (
              id,
              estado_pago,
              torneo_id,
              torneos:torneo_id (nombre)
            )
          )
        `);

      if (error) throw error;

      // Aggregate by participant name+email
      const map = new Map<string, ParticipantRecord>();

      for (const p of participantes || []) {
        const key = `${p.email || p.nombre}`;
        const equipos = p.equipos as any;
        const inscripciones = equipos?.inscripciones || [];
        const paidInscriptions = inscripciones.filter((i: any) => i.estado_pago === "PAGADO");

        const existing = map.get(key);
        const torneosSet = new Set<string>(existing?.ultimo_torneo ? [] : []);
        
        let lastTorneo = existing?.ultimo_torneo || "";
        let count = existing?.torneos_count || 0;
        let inscritoActual = existing?.inscrito_actual || false;

        for (const insc of paidInscriptions) {
          count++;
          const torneoNombre = (insc.torneos as any)?.nombre || "Torneo";
          lastTorneo = torneoNombre;
          if (activeTorneoId && insc.torneo_id === activeTorneoId) {
            inscritoActual = true;
          }
        }

        if (map.has(key)) {
          const prev = map.get(key)!;
          map.set(key, {
            ...prev,
            torneos_count: prev.torneos_count + paidInscriptions.length,
            ultimo_torneo: lastTorneo || prev.ultimo_torneo,
            inscrito_actual: inscritoActual || prev.inscrito_actual,
          });
        } else {
          map.set(key, {
            nombre: p.nombre,
            email: p.email || "",
            telefono: p.telefono,
            torneos_count: paidInscriptions.length,
            ultimo_torneo: lastTorneo,
            inscrito_actual: inscritoActual,
          });
        }
      }

      const records = Array.from(map.values()).sort((a, b) => b.torneos_count - a.torneos_count);
      setParticipants(records);
    } catch (error) {
      console.error("Error fetching participants:", error);
    } finally {
      setLoading(false);
    }
  };

  const filtered = participants.filter((p) => {
    const matchesSearch = !search || 
      p.nombre.toLowerCase().includes(search.toLowerCase()) ||
      p.email.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = !filterNoInscritos || !p.inscrito_actual;
    return matchesSearch && matchesFilter;
  });

  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5" />
          Historial de Participantes ({participants.length})
        </CardTitle>
        <div className="flex flex-col sm:flex-row gap-3 mt-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por nombre o email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Button
            variant={filterNoInscritos ? "default" : "outline"}
            onClick={() => setFilterNoInscritos(!filterNoInscritos)}
            className="gap-2"
          >
            <Filter className="h-4 w-4" />
            No inscritos en torneo actual
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p className="text-center text-muted-foreground py-8">Cargando historial...</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Teléfono</TableHead>
                <TableHead className="text-center">Torneos</TableHead>
                <TableHead>Último Torneo</TableHead>
                <TableHead className="text-center">Estado Actual</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                    No se encontraron participantes
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((p, i) => (
                  <TableRow key={i}>
                    <TableCell className="font-medium">{p.nombre}</TableCell>
                    <TableCell>{p.email || "—"}</TableCell>
                    <TableCell>{p.telefono || "—"}</TableCell>
                    <TableCell className="text-center">
                      <Badge variant="secondary">{p.torneos_count}</Badge>
                    </TableCell>
                    <TableCell className="text-sm">{p.ultimo_torneo || "—"}</TableCell>
                    <TableCell className="text-center">
                      {p.inscrito_actual ? (
                        <Badge variant="default">Inscrito</Badge>
                      ) : (
                        <Badge variant="outline">No inscrito</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
};
