import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Fish, Image as ImageIcon, Video, Loader2 } from "lucide-react";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { formatPuntos } from "@/lib/sabaloWeight";

interface Captura {
  id: string;
  especie: string;
  peso_lb: number | null;
  longitud_in: number | null;
  largo_cm?: number | null;
  contorno_cm?: number | null;
  peso_kg?: number | null;
  hora_captura?: string | null;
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
  userRoles?: string[];
  modalidad?: string | null;
}

const STAFF_ROLES = ['ADMIN', 'JUEZ', 'OPERACIONES', 'MARKETING', 'FINANZAS'];

export default function EquipoCapturasDialog({ 
  open, 
  onOpenChange, 
  equipo, 
  capturas,
  userRoles = [],
  modalidad,
}: EquipoCapturasDialogProps) {
  const isStaff = userRoles.some(role => STAFF_ROLES.includes(role));
  const [selectedMedia, setSelectedMedia] = useState<string | null>(null);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loadingMedia, setLoadingMedia] = useState(false);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});

  // Pre-fetch signed URLs for all capturas when dialog opens
  useEffect(() => {
    if (!open || capturas.length === 0) return;

    const fetchSignedUrls = async () => {
      const newSignedUrls: Record<string, string> = {};
      
      for (const captura of capturas) {
        if (!captura.media_url) continue;
        
        try {
          let filePath = captura.media_url;
          if (filePath.includes('/capturas/')) {
            const parts = filePath.split('/capturas/');
            filePath = parts[1] || filePath;
          }

          // Skip if already a signed URL
          if (filePath.startsWith('http') && filePath.includes('token=')) {
            newSignedUrls[captura.id] = filePath;
            continue;
          }

          const { data, error } = await supabase.storage
            .from('capturas')
            .createSignedUrl(filePath, 3600);

          if (!error && data) {
            newSignedUrls[captura.id] = data.signedUrl;
          }
        } catch (err) {
          console.error('Error generating signed URL:', err);
        }
      }
      
      setSignedUrls(newSignedUrls);
    };

    fetchSignedUrls();
  }, [open, capturas]);

  // Load signed URL for selected media
  const handleMediaClick = async (captura: Captura) => {
    if (!captura.media_url) return;
    
    // Check if we already have this signed URL
    if (signedUrls[captura.id]) {
      setSignedUrl(signedUrls[captura.id]);
      setSelectedMedia(captura.media_url);
      return;
    }
    
    setLoadingMedia(true);
    try {
      let filePath = captura.media_url;
      if (filePath.includes('/capturas/')) {
        const parts = filePath.split('/capturas/');
        filePath = parts[1] || filePath;
      }

      // Already a signed URL
      if (filePath.startsWith('http') && filePath.includes('token=')) {
        setSignedUrl(filePath);
        setSelectedMedia(captura.media_url);
        setLoadingMedia(false);
        return;
      }

      const { data, error } = await supabase.storage
        .from('capturas')
        .createSignedUrl(filePath, 3600);

      if (error) {
        console.error('Error creating signed URL:', error);
      } else {
        setSignedUrl(data.signedUrl);
        setSelectedMedia(captura.media_url);
      }
    } catch (err) {
      console.error('Error generating signed URL:', err);
    } finally {
      setLoadingMedia(false);
    }
  };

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
              Capitán: {equipo.capitan} | Total: {equipo.capturas} {equipo.capturas === 1 ? 'captura' : 'capturas'} | Puntos acumulados: {formatPuntos(equipo.puntos, modalidad)}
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
                    {isStaff && <TableHead>Media</TableHead>}
                    <TableHead>Especie</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Peso</TableHead>
                    <TableHead>Medidas</TableHead>
                    {isStaff && <TableHead>Hora</TableHead>}
                    <TableHead>TAG</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead className="text-right">Puntos</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {capturas.map((captura) => {
                    const isSabalo = captura.peso_kg != null && (captura.largo_cm != null || captura.contorno_cm != null);
                    const isMarlinPesaje = !isSabalo && captura.tipo === "PESAJE" && (captura.peso_kg != null || captura.peso_lb != null);
                    const horaStr = captura.hora_captura
                      ? new Date(captura.hora_captura).toLocaleString("es-MX", {
                          day: "2-digit",
                          month: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "-";
                    return (
                      <TableRow key={captura.id}>
                        {isStaff && (
                          <TableCell>
                            {captura.media_url ? (
                              <button
                                onClick={() => handleMediaClick(captura)}
                                className="flex items-center gap-1 text-primary hover:underline"
                                disabled={loadingMedia}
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
                        )}
                        <TableCell>
                          <Badge variant="outline">{captura.especie}</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={captura.tipo === "PESAJE" ? "default" : "secondary"}>
                            {captura.tipo}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-medium">
                          {isSabalo
                            ? captura.peso_kg != null
                              ? `${Math.floor(Number(captura.peso_kg))} kg`
                              : "-"
                            : isMarlinPesaje
                              ? captura.peso_kg != null
                                ? `${Number(captura.peso_kg).toFixed(1)} kg`
                                : captura.peso_lb != null
                                  ? `${(Number(captura.peso_lb) / 2.20462).toFixed(1)} kg`
                                  : "-"
                              : captura.peso_lb
                                ? `${captura.peso_lb} lb`
                                : "-"}
                        </TableCell>
                        <TableCell className="font-medium text-xs">
                          {isSabalo
                            ? captura.largo_cm && captura.contorno_cm
                              ? `L ${captura.largo_cm}cm / C ${captura.contorno_cm}cm`
                              : "-"
                            : captura.longitud_in
                              ? `${captura.longitud_in} in`
                              : "-"}
                        </TableCell>
                        {isStaff && (
                          <TableCell className="text-xs text-muted-foreground">
                            {horaStr}
                          </TableCell>
                        )}
                        <TableCell>
                          {captura.tag ? (
                            <Badge className="bg-success">Con TAG</Badge>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="default">PUBLICADO</Badge>
                        </TableCell>
                        <TableCell className="text-right font-bold text-primary">
                          {formatPuntos(captura.puntos, modalidad ?? (isSabalo ? 'SABALO' : null))}
                        </TableCell>
                      </TableRow>
                    );
                  })}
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

      {/* Modal para ver imagen/video en tamaño completo - Solo staff */}
      {isStaff && (
        <Dialog open={!!selectedMedia} onOpenChange={() => {
          setSelectedMedia(null);
          setSignedUrl(null);
        }}>
          <DialogContent className="max-w-4xl">
            <DialogHeader>
              <DialogTitle>Vista de captura</DialogTitle>
            </DialogHeader>
            {loadingMedia ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : signedUrl && selectedMedia ? (
              <div className="mt-4">
                {isVideo(selectedMedia) ? (
                  <video 
                    src={signedUrl} 
                    controls 
                    className="w-full rounded-lg"
                    autoPlay
                  >
                    Tu navegador no soporta el elemento de video.
                  </video>
                ) : (
                  <img 
                    src={signedUrl} 
                    alt="Captura" 
                    className="w-full rounded-lg object-contain max-h-[70vh]"
                  />
                )}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                No se pudo cargar el medio
              </div>
            )}
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
