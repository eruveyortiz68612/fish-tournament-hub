import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileText, Download, ExternalLink, BookOpen } from "lucide-react";

const Reglamento = () => {
  const pdfUrl = "/docs/reglamento-marlin-2026.pdf";

  const handleDownload = () => {
    const link = document.createElement("a");
    link.href = pdfUrl;
    link.download = "Reglamento-Marlin-2026.pdf";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleOpenInNewTab = () => {
    window.open(pdfUrl, "_blank");
  };

  return (
    <Layout>
      <div className="container py-8">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-8">
            <div className="inline-flex p-4 bg-primary/10 rounded-full mb-4">
              <BookOpen className="h-12 w-12 text-primary" />
            </div>
            <h1 className="text-3xl font-bold">Reglamento del Torneo</h1>
            <p className="text-muted-foreground mt-2">
              Marlin 2026 - Documento oficial
            </p>
          </div>

          <Card className="mb-6">
            <CardHeader className="text-center border-b">
              <CardTitle className="flex items-center justify-center gap-2">
                <FileText className="h-5 w-5 text-primary" />
                Reglamento Oficial
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="text-center space-y-6">
                <p className="text-muted-foreground">
                  Descarga o visualiza el reglamento completo del torneo. 
                  Contiene todas las reglas, puntuación y normativas oficiales.
                </p>
                
                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                  <Button size="lg" onClick={handleOpenInNewTab} className="gap-2">
                    <ExternalLink className="h-5 w-5" />
                    Ver Reglamento
                  </Button>
                  <Button size="lg" variant="outline" onClick={handleDownload} className="gap-2">
                    <Download className="h-5 w-5" />
                    Descargar PDF
                  </Button>
                </div>

                <div className="pt-4 border-t">
                  <p className="text-sm text-muted-foreground">
                    Si tienes dudas sobre el reglamento, visita la sección de{" "}
                    <a href="/ayuda" className="text-primary hover:underline">
                      Ayuda
                    </a>
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Quick Rules Summary */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Resumen de Puntuación</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3">
                <div className="flex justify-between items-center py-2 border-b">
                  <span className="font-medium">Marlin Azul (Liberación)</span>
                  <span className="text-primary font-bold">300 pts</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b">
                  <span className="font-medium">Marlin Blanco (Liberación)</span>
                  <span className="text-primary font-bold">100 pts</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b">
                  <span className="font-medium">Bonificación TAG</span>
                  <span className="text-secondary font-bold">+10 pts</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b">
                  <span className="font-medium">Pesaje (por libra)</span>
                  <span className="text-primary font-bold">1 pt/lb</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b">
                  <span className="font-medium">Pesaje ≥350 lb</span>
                  <span className="text-warning font-bold">+800 pts</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b">
                  <span className="font-medium">Pesaje &gt;99" y &lt;350 lb</span>
                  <span className="text-warning font-bold">+500 pts</span>
                </div>
                <div className="flex justify-between items-center py-2 text-destructive">
                  <span className="font-medium">Captura &lt;99"</span>
                  <span className="font-bold">-100 pts</span>
                </div>
              </div>
              <p className="text-sm text-muted-foreground text-center pt-2">
                Para ver todas las reglas detalladas, consulta el documento completo.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
};

export default Reglamento;
