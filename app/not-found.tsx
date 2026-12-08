import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0A0908] text-[#F2EDE8] px-4">
      <div className="max-w-md w-full text-center space-y-4">
        <span className="text-xs font-semibold tracking-[0.24em] uppercase text-[#5CD62E]">
          Fehler 404
        </span>
        <h1 className="font-display text-4xl font-semibold text-[#F2EDE8]">
          Seite nicht gefunden
        </h1>
        <p className="text-sm text-[#F2EDE8]/70">
          Dieser Pfad existiert im AAP-Universum nicht oder wurde verschoben.
        </p>
        <div className="pt-4">
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-full bg-[#5CD62E] px-6 py-2.5 text-xs font-semibold text-black hover:bg-[#4AB91E] transition-colors"
          >
            Zurück zur Startseite
          </Link>
        </div>
      </div>
    </div>
  );
}
