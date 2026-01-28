import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FileText, Download, BookOpen, Award, Trophy } from "lucide-react";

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

  return (
    <Layout>
      <div className="container py-8">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-8">
            <div className="inline-flex p-4 bg-primary/10 rounded-full mb-4">
              <BookOpen className="h-12 w-12 text-primary" />
            </div>
            <h1 className="text-3xl font-bold">Reglamento del Torneo</h1>
            <p className="text-muted-foreground mt-2">
              Marlin 2026 - Documento oficial
            </p>
          </div>

          {/* Download Card */}
          <Card className="mb-8">
            <CardHeader className="text-center border-b">
              <CardTitle className="flex items-center justify-center gap-2">
                <FileText className="h-5 w-5 text-primary" />
                Reglamento Oficial
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="text-center space-y-6">
                <p className="text-muted-foreground">
                  Descarga el reglamento completo del torneo. 
                  Contiene todas las reglas, puntuación y normativas oficiales.
                </p>
                
                <Button size="lg" onClick={handleDownload} className="gap-2">
                  <Download className="h-5 w-5" />
                  Descargar Reglamento PDF
                </Button>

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

          {/* Puntuación Marlin Section */}
          <div className="text-center mb-8">
            <h2 className="text-2xl md:text-3xl font-bold mb-2">Puntuación Marlin</h2>
            <p className="text-muted-foreground">Sistema profesional de puntos</p>
          </div>

          <div className="grid md:grid-cols-2 gap-6 mb-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Award className="h-5 w-5 mr-2 text-secondary" />
                  Liberación
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex justify-between items-center py-2 border-b">
                  <span>Marlin Azul</span>
                  <Badge variant="secondary">300 pts</Badge>
                </div>
                <div className="flex justify-between items-center py-2 border-b">
                  <span>Marlin Blanco</span>
                  <Badge variant="secondary">100 pts</Badge>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span>TAG (bonificación)</span>
                  <Badge>+10 pts</Badge>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Trophy className="h-5 w-5 mr-2 text-warning" />
                  Pesaje
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex justify-between items-center py-2 border-b">
                  <span>1 punto por libra</span>
                  <Badge variant="outline">Base</Badge>
                </div>
                <div className="flex justify-between items-center py-2 border-b">
                  <span>≥ 350 lb</span>
                  <Badge className="bg-warning text-warning-foreground">+800 pts</Badge>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span>&gt; 99" y &lt; 350 lb</span>
                  <Badge className="bg-warning text-warning-foreground">+500 pts</Badge>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card className="border-destructive/50">
            <CardContent className="pt-6">
              <p className="text-sm text-center">
                <strong className="text-destructive">Penalización:</strong> Capturas &lt; 99" no pesan y reciben -100 pts
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
};

export default Reglamento;
