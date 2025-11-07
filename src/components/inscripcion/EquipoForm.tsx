import { useForm } from "react-hook-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface EquipoFormProps {
  initialData: any;
  onSubmit: (data: any) => void;
}

export function EquipoForm({ initialData, onSubmit }: EquipoFormProps) {
  const form = useForm({
    defaultValues: initialData,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Datos del Equipo</CardTitle>
        <CardDescription>Información general del equipo y permisos de pesca</CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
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
              name="contacto"
              rules={{ required: "El contacto es requerido" }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Teléfono/Email de Contacto</FormLabel>
                  <FormControl>
                    <Input placeholder="Ej: +52 123 456 7890" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="permisoNum"
              rules={{ required: "El número de permiso es requerido" }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Número de Permiso de Pesca</FormLabel>
                  <FormControl>
                    <Input placeholder="Ej: PERM-2025-001" {...field} />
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

            <div className="flex justify-end pt-4">
              <Button type="submit">Continuar</Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
