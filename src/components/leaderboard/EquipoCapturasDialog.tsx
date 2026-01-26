import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Fish, Image as ImageIcon, Video } from "lucide-react";
import { useState } from "react";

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
  media_url: string | null;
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
  const [selectedMedia, setSelectedMedia] = useState<string | null>(null);

  if (!equipo) return null;

  const isVideo = (url: string) => {
    return url.toLowerCase().match(/\.(mp4|mov|webm)$/);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-5xl max-h-[85vh] overflow-y-auto">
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
                    <TableHead>Media</TableHead>
                    <TableHead>Especie</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Peso (kg)</TableHead>
                    <TableHead>Longitud (cm)</TableHead>
                    <TableHead>TAG</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead className="text-right">Puntos</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {capturas.map((captura) => (
                    <TableRow key={captura.id}>
                      <TableCell>
                        {captura.media_url ? (
                          <button
                            onClick={() => setSelectedMedia(captura.media_url)}
                            className="flex items-center gap-1 text-primary hover:underline"
                          >
                            {isVideo(captura.media_url) ? (
                              <>
                                <Video className="h-4 w-4" />
                                <span className="text-xs">Ver video</span>
                              </>
                            ) : (
                              <>
                                <ImageIcon className="h-4 w-4" />
                                <span className="text-xs">Ver foto</span>
                              </>
                            )}
                          </button>
                        ) : (
                          <span className="text-muted-foreground text-xs">Sin media</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{captura.especie}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={captura.tipo === "PESAJE" ? "default" : "secondary"}>
                          {captura.tipo}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-medium">
                        {captura.peso_lb ? `${captura.peso_lb} kg` : "-"}
                      </TableCell>
                      <TableCell className="font-medium">
                        {captura.longitud_in ? `${captura.longitud_in} cm` : "-"}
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

      {/* Modal para ver imagen/video en tamaño completo */}
      <Dialog open={!!selectedMedia} onOpenChange={() => setSelectedMedia(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Vista de captura</DialogTitle>
          </DialogHeader>
          {selectedMedia && (
            <div className="mt-4">
              {isVideo(selectedMedia) ? (
                <video 
                  src={selectedMedia} 
                  controls 
                  className="w-full rounded-lg"
                  autoPlay
                >
                  Tu navegador no soporta el elemento de video.
                </video>
              ) : (
                <img 
                  src={selectedMedia} 
                  alt="Captura" 
                  className="w-full rounded-lg object-contain max-h-[70vh]"
                />
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
