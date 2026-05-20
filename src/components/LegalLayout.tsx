import { ReactNode } from "react";
import { Link } from "react-router-dom";
import mastersLogoColor from "@/assets/masters-logo-color.png";

interface LegalLayoutProps {
  title: string;
  lastUpdated: string;
  lang: "es" | "en";
  currentPath: "privacy" | "terms";
  children: ReactNode;
}

const LegalLayout = ({ title, lastUpdated, lang, currentPath, children }: LegalLayoutProps) => {
  const labels = {
    es: {
      backHome: "Volver al inicio",
      switchLang: "English",
      lastUpdated: "Última actualización",
      otherDoc: currentPath === "privacy" ? "Términos y Condiciones" : "Política de Privacidad",
      otherPath: currentPath === "privacy" ? "/terminos" : "/privacidad",
    },
    en: {
      backHome: "Back to home",
      switchLang: "Español",
      lastUpdated: "Last updated",
      otherDoc: currentPath === "privacy" ? "Terms & Conditions" : "Privacy Policy",
      otherPath: currentPath === "privacy" ? "/terms" : "/privacy",
    },
  }[lang];

  const switchLangPath =
    lang === "es"
      ? currentPath === "privacy"
        ? "/privacy"
        : "/terms"
      : currentPath === "privacy"
      ? "/privacidad"
      : "/terminos";

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="border-b bg-background/95 backdrop-blur sticky top-0 z-50">
        <div className="container flex h-16 items-center justify-between">
          <Link to="/" className="flex items-center space-x-2">
            <img src={mastersLogoColor} alt="Masters del Golfo" className="h-9 w-auto" />
            <span className="font-heading font-bold text-lg text-primary hidden sm:inline">
              Masters del Golfo
            </span>
          </Link>
          <Link
            to={switchLangPath}
            className="text-sm font-medium text-primary hover:underline"
          >
            {labels.switchLang}
          </Link>
        </div>
      </header>

      <main className="flex-1 container max-w-3xl py-10 px-4">
        <Link to="/" className="text-sm text-muted-foreground hover:text-primary mb-6 inline-block">
          ← {labels.backHome}
        </Link>
        <h1 className="font-heading text-3xl md:text-4xl font-bold text-primary mb-2">{title}</h1>
        <p className="text-sm text-muted-foreground mb-8">
          {labels.lastUpdated}: {lastUpdated}
        </p>
        <article className="max-w-none text-foreground [&_h2]:font-heading [&_h2]:text-primary [&_h2]:text-xl [&_h2]:md:text-2xl [&_h2]:font-semibold [&_h2]:mt-8 [&_h2]:mb-3 [&_h3]:font-semibold [&_h3]:text-lg [&_h3]:mt-6 [&_h3]:mb-2 [&_p]:mb-4 [&_p]:leading-relaxed [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:mb-4 [&_li]:mb-1 [&_a]:text-primary [&_a]:underline [&_strong]:font-semibold">
          {children}
        </article>

        <div className="mt-12 pt-6 border-t">
          <Link to={labels.otherPath} className="text-primary hover:underline text-sm">
            → {labels.otherDoc}
          </Link>
        </div>
      </main>

      <footer className="border-t py-6 bg-muted/30">
        <div className="container text-center text-sm text-muted-foreground">
          <p>&copy; {new Date().getFullYear()} Masters del Golfo.</p>
        </div>
      </footer>
    </div>
  );
};

export default LegalLayout;
