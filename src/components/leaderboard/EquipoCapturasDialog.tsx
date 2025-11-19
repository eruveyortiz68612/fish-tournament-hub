import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Fish } from "lucide-react";

interface Captura {
  id: string;
  especie: string;
  peso_lb: number | null;
  longitud_in: number | null;
  puntos: number | null;
  tipo: "PESAJE" | "LIBERACION";
  tag: boolean | null;
  estado: string;
  created_at: string;
}

interface EquipoCapturasDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  equipo: {
    nombre: string;
    capitan: string;
    puntos: number;
    capturas: number;
  } | null;
  capturas: Captura[];
}

export default function EquipoCapturasDialog({ 
  open, 
  onOpenChange, 
  equipo, 
  capturas 
}: EquipoCapturasDialogProps) {
  if (!equipo) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Fish className="h-5 w-5 text-primary" />
            Capturas de {equipo.nombre}
          </DialogTitle>
          <DialogDescription>
            Capitán: {equipo.capitan} | Total: {equipo.capturas} {equipo.capturas === 1 ? 'captura' : 'capturas'} | Puntos acumulados: {equipo.puntos}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4">
          {capturas.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No hay capturas registradas para este equipo
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Especie</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Peso (lb)</TableHead>
                  <TableHead>Longitud (in)</TableHead>
                  <TableHead>TAG</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Puntos</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {capturas.map((captura) => (
                  <TableRow key={captura.id}>
                    <TableCell>
                      <Badge variant="outline">{captura.especie}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={captura.tipo === "PESAJE" ? "default" : "secondary"}>
                        {captura.tipo}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-medium">
                      {captura.peso_lb ? `${captura.peso_lb} lb` : "-"}
                    </TableCell>
                    <TableCell className="font-medium">
                      {captura.longitud_in ? `${captura.longitud_in} in` : "-"}
                    </TableCell>
                    <TableCell>
                      {captura.tag ? (
                        <Badge className="bg-success">Con TAG</Badge>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge 
                        variant={
                          captura.estado === "VALIDADO" || captura.estado === "PUBLICADO" 
                            ? "default" 
                            : "secondary"
                        }
                      >
                        {captura.estado}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-bold text-primary">
                      {captura.puntos || 0}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>

        <div className="mt-4 p-4 bg-muted rounded-lg">
          <p className="text-sm text-muted-foreground">
            <strong>Nota:</strong> Solo se muestran capturas validadas y publicadas. Las capturas pendientes de revisión no aparecen en esta lista.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
