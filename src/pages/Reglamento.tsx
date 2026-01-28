import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileText, Download, ExternalLink } from "lucide-react";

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
        <div className="max-w-5xl mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
            <div>
              <h1 className="text-3xl font-bold flex items-center gap-2">
                <FileText className="h-8 w-8 text-primary" />
                Reglamento del Torneo
              </h1>
              <p className="text-muted-foreground mt-1">
                Marlin 2026 - Documento oficial
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={handleDownload}>
                <Download className="h-4 w-4 mr-2" />
                Descargar PDF
              </Button>
              <Button variant="outline" onClick={handleOpenInNewTab}>
                <ExternalLink className="h-4 w-4 mr-2" />
                Abrir en nueva pestaña
              </Button>
            </div>
          </div>

          <Card>
            <CardHeader className="border-b">
              <CardTitle className="text-lg">Vista del Documento</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <iframe
                src={pdfUrl}
                className="w-full h-[80vh] rounded-b-lg"
                title="Reglamento del Torneo"
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
};

export default Reglamento;
