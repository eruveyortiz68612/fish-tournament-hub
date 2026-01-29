import { useState } from "react";
import { useForm } from "react-hook-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Upload, FileImage } from "lucide-react";

interface EquipoFormProps {
  initialData: any;
  onSubmit: (data: any) => void;
}

export function EquipoForm({ initialData, onSubmit }: EquipoFormProps) {
  const [permisoFile, setPermisoFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  
  const form = useForm({
    defaultValues: initialData,
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        form.setError("permisoFoto", { 
          message: "La imagen no debe superar 5MB" 
        });
        return;
      }
      setPermisoFile(file);
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
      form.clearErrors("permisoFoto");
    }
  };

  const handleSubmit = (data: any) => {
    if (!permisoFile) {
      form.setError("permisoFoto", { 
        message: "Debes subir una foto del permiso de pesca" 
      });
      return;
    }
    onSubmit({ ...data, permisoFile });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Datos del Equipo</CardTitle>
        <CardDescription>Información general del equipo y permisos de pesca</CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="nombre"
              rules={{ required: "El nombre del equipo es requerido" }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nombre del Equipo</FormLabel>
                  <FormControl>
                    <Input placeholder="Ej: Los Marlinos" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="capitan"
              rules={{ required: "El nombre del capitán es requerido" }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Capitán</FormLabel>
                  <FormControl>
                    <Input placeholder="Nombre completo del capitán" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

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
                    <Input type="email" placeholder="Ej: capitan@ejemplo.com" {...field} />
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

            <FormField
              control={form.control}
              name="permisoNum"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Matrícula de la Lancha</FormLabel>
                  <FormControl>
                    <Input placeholder="Ej: ABC-1234" {...field} />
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

            <FormField
              control={form.control}
              name="permisoFoto"
              render={() => (
                <FormItem>
                  <FormLabel>Foto del Permiso de Pesca *</FormLabel>
                  <FormControl>
                    <div className="space-y-4">
                      <div className="flex items-center gap-4">
                        <label 
                          htmlFor="permiso-upload" 
                          className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-md cursor-pointer hover:bg-primary/90 transition-colors"
                        >
                          <Upload className="h-4 w-4" />
                          Subir Foto
                        </label>
                        <input
                          id="permiso-upload"
                          type="file"
                          accept="image/*"
                          onChange={handleFileChange}
                          className="hidden"
                        />
                        {permisoFile && (
                          <span className="text-sm text-muted-foreground flex items-center gap-2">
                            <FileImage className="h-4 w-4" />
                            {permisoFile.name}
                          </span>
                        )}
                      </div>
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

            <div className="flex justify-end pt-4">
              <Button type="submit">Continuar</Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
