import { useState } from "react";
import { useForm } from "react-hook-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Upload, FileImage, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { MODALIDADES_PARTICIPACION_JUNIOR } from "@/lib/torneoConfig";
import type { ModalidadTorneo } from "@/lib/torneoConfig";
import { extractPermisoFromPdf } from "@/lib/permisoPdfExtractor";

interface EquipoFormProps {
  initialData: any;
  onSubmit: (data: any) => void;
  modalidadTorneo?: ModalidadTorneo;
}

export function EquipoForm({ initialData, onSubmit, modalidadTorneo = 'MARLIN' }: EquipoFormProps) {
  const [permisoFile, setPermisoFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [aceptaReglamento, setAceptaReglamento] = useState<boolean>(!!initialData?.aceptaReglamento);
  const [extracting, setExtracting] = useState(false);
  const [extractStatus, setExtractStatus] = useState<"ok" | "fallo" | null>(null);
  const [extractedPermiso, setExtractedPermiso] = useState<string>("");
  const isJunior = modalidadTorneo === 'JUNIOR';
  const isSabalo = modalidadTorneo === 'SABALO';

  const form = useForm({
    defaultValues: {
      ...initialData,
      embarcacion: initialData.embarcacion || "",
      edadParticipante: initialData.edadParticipante || "",
      modalidadParticipacion: initialData.modalidadParticipacion || "",
    },
  });

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      form.setError("permisoFoto", { message: "El archivo no debe superar 10MB" });
      return;
    }
    setPermisoFile(file);
    setExtractStatus(null);
    setExtractedPermiso("");
    const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
    if (isPdf) {
      setPreviewUrl("");
      setExtracting(true);
      try {
        const res = await extractPermisoFromPdf(file);
        if (res.status === "ok" && res.permisoNum) {
          setExtractStatus("ok");
          setExtractedPermiso(res.permisoNum);
          // Solo precargamos si el campo está vacío para no pisar lo que tecleó el usuario
          if (!form.getValues("permisoNum")) {
            form.setValue("permisoNum", res.permisoNum);
          }
          toast.success(`Número de permiso detectado: ${res.permisoNum}`);
        } else {
          setExtractStatus("fallo");
          toast.message("No pudimos leer el número del permiso", {
            description: "Captúralo manualmente en el campo de matrícula.",
          });
        }
      } finally {
        setExtracting(false);
      }
    } else {
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
    }
    form.clearErrors("permisoFoto");
  };

  const handleSubmit = (data: any) => {
    // For Junior, permit photo is optional
    if (!isJunior && !permisoFile) {
      form.setError("permisoFoto", { 
        message: "Debes subir una foto del permiso de pesca" 
      });
      return;
    }
    if (isJunior && !data.modalidadParticipacion) {
      form.setError("modalidadParticipacion", {
        message: "Selecciona la modalidad de participación"
      });
      return;
    }
    if (isSabalo && !aceptaReglamento) {
      toast.error("Debes aceptar el reglamento del torneo");
      return;
    }
    const finalData = isSabalo ? { ...data, capitan: data.nombre, aceptaReglamento: true } : data;
    // Pasamos también los datos de extracción para guardarlos en la BD
    onSubmit({
      ...finalData,
      permisoFile: permisoFile || null,
      permisoNumExtraido: extractedPermiso || null,
      permisoExtraccionStatus: extractStatus,
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{isJunior ? "Datos del Participante" : isSabalo ? "Datos del Pescador" : "Datos del Equipo"}</CardTitle>
        <CardDescription>
          {isJunior 
            ? "Información del participante junior y adulto responsable" 
            : isSabalo
            ? "Inscripción individual: información del pescador y permiso"
            : "Información general del equipo y permisos de pesca"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="nombre"
              rules={{ required: isJunior ? "El nombre del participante es requerido" : isSabalo ? "El nombre del pescador es requerido" : "El nombre del equipo es requerido" }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{isJunior ? "Nombre del Participante (Niño/a)" : isSabalo ? "Nombre del Pescador" : "Nombre del Equipo"}</FormLabel>
                  <FormControl>
                    <Input placeholder={isJunior ? "Nombre completo del niño/a" : isSabalo ? "Nombre completo del pescador" : "Ej: Los Marlinos"} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {isJunior && (
              <FormField
                control={form.control}
                name="edadParticipante"
                rules={{ 
                  required: "La edad es requerida",
                  validate: (value) => {
                    const edad = parseInt(value);
                    if (isNaN(edad) || edad < 6 || edad > 16) return "La edad debe ser entre 6 y 16 años";
                    return true;
                  }
                }}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Edad del Participante</FormLabel>
                    <FormControl>
                      <Input type="number" min={6} max={16} placeholder="Ej: 10" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {!isSabalo && (
              <FormField
                control={form.control}
                name="capitan"
                rules={{ required: isJunior ? "El nombre del adulto responsable es requerido" : "El nombre del capitán es requerido" }}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{isJunior ? "Adulto Responsable" : "Capitán"}</FormLabel>
                    <FormControl>
                      <Input placeholder={isJunior ? "Nombre completo del adulto responsable" : "Nombre completo del capitán"} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <FormField
              control={form.control}
              name="email"
              rules={{ 
                required: "El email es requerido",
                pattern: {
                  value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                  message: "Ingresa un email válido"
                }
              }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email de Contacto</FormLabel>
                  <FormControl>
                    <Input type="email" placeholder="Ej: contacto@ejemplo.com" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="contacto"
              rules={{ 
                required: "El teléfono es requerido",
                pattern: {
                  value: /^[\d\s\+\-\(\)]{10,20}$/,
                  message: "Ingresa un teléfono válido (10-20 dígitos)"
                }
              }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Teléfono de Contacto</FormLabel>
                  <FormControl>
                    <Input type="tel" placeholder="Ej: +52 123 456 7890" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {isJunior && (
              <FormField
                control={form.control}
                name="modalidadParticipacion"
                rules={{ required: "Selecciona la modalidad de participación" }}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Modalidad de Participación *</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Selecciona modalidad" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {MODALIDADES_PARTICIPACION_JUNIOR.map((m) => (
                          <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {!isJunior && (
              <>
                <FormField
                  control={form.control}
                  name="embarcacion"
                  rules={{ required: "El nombre de la embarcación es requerido" }}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nombre de la Embarcación</FormLabel>
                      <FormControl>
                        <Input placeholder="Ej: Sea Hunter" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="permisoNum"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2">
                        Matrícula / Número de Permiso
                        {extractStatus === "ok" && (
                          <Badge variant="secondary" className="gap-1">
                            <CheckCircle2 className="h-3 w-3" /> Detectado del PDF
                          </Badge>
                        )}
                      </FormLabel>
                      <FormControl>
                        <Input placeholder="Ej: DGOPA/12345/120524" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="permisoVigencia"
                  rules={{ required: "La vigencia del permiso es requerida" }}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Vigencia del Permiso</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="text-sm text-muted-foreground bg-muted/50 rounded-md p-3 border">
                  ¿No tienes permiso de pesca?{" "}
                  <a 
                    href="https://tramites.ebajacalifornia.gob.mx/ventanillaunica/tramites/pesca/pesca-deportiva" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-primary underline hover:text-primary/80"
                  >
                    Tramítalo aquí
                  </a>
                </div>
              </>
            )}

            <FormField
              control={form.control}
              name="permisoFoto"
              render={() => (
                <FormItem>
                  <FormLabel>
                    {isJunior ? "Permiso de Pesca (PDF o imagen, opcional)" : "Permiso de Pesca (PDF o imagen) *"}
                  </FormLabel>
                  <FormControl>
                    <div className="space-y-4">
                      <div className="flex items-center gap-4 flex-wrap">
                        <label
                          htmlFor="permiso-upload"
                          className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-md cursor-pointer hover:bg-primary/90 transition-colors"
                        >
                          <Upload className="h-4 w-4" />
                          Subir archivo
                        </label>
                        <input
                          id="permiso-upload"
                          type="file"
                          accept="image/*,application/pdf"
                          onChange={handleFileChange}
                          className="hidden"
                        />
                        {permisoFile && (
                          <span className="text-sm text-muted-foreground flex items-center gap-2">
                            <FileImage className="h-4 w-4" />
                            {permisoFile.name}
                          </span>
                        )}
                        {extracting && (
                          <span className="text-sm text-muted-foreground flex items-center gap-2">
                            <Loader2 className="h-4 w-4 animate-spin" /> Leyendo permiso…
                          </span>
                        )}
                      </div>
                      {extractStatus === "ok" && extractedPermiso && (
                        <div className="text-sm rounded-md border border-primary/30 bg-primary/5 p-2 flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 text-primary" />
                          Permiso detectado en el PDF: <strong>{extractedPermiso}</strong>
                        </div>
                      )}
                      {extractStatus === "fallo" && (
                        <div className="text-sm rounded-md border border-destructive/30 bg-destructive/5 p-2 flex items-center gap-2 text-destructive">
                          <AlertCircle className="h-4 w-4" />
                          No pudimos leer el número del permiso. Captúralo manualmente arriba.
                        </div>
                      )}
                      {previewUrl && (
                        <div className="border rounded-md p-2">
                          <img
                            src={previewUrl}
                            alt="Vista previa del permiso"
                            className="max-h-48 mx-auto object-contain"
                          />
                        </div>
                      )}
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {isSabalo && (
              <div className="flex items-start gap-2 rounded-md border bg-muted/50 p-3">
                <Checkbox
                  id="acepta-reglamento-sabalo"
                  checked={aceptaReglamento}
                  onCheckedChange={(checked) => setAceptaReglamento(!!checked)}
                  className="mt-0.5"
                />
                <label htmlFor="acepta-reglamento-sabalo" className="text-sm leading-snug cursor-pointer">
                  Acepto el{" "}
                  <a
                    href="/reglamento"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline hover:text-primary/80"
                  >
                    reglamento del torneo
                  </a>
                  .
                </label>
              </div>
            )}

            <div className="flex justify-end pt-4">
              <Button type="submit">Continuar</Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
