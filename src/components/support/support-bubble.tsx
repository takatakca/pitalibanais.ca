import { MessageCircle } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { usePPP } from "@/context/ppp-store";

/** Persistent help shortcut. It sits above the mobile cart bar and desktop cart CTA. */
export function SupportBubble() {
  const { t } = usePPP();

  return (
    <Link
      to="/support"
      aria-label={t("Help and support", "Aide et soutien", "Ayuda y soporte")}
      className="fixed right-4 z-[60] inline-flex h-12 w-12 items-center justify-center rounded-full border border-primary bg-primary text-primary-foreground shadow-xl transition-transform hover:scale-105 focus-ppp"
      style={{ bottom: "calc(6.5rem + env(safe-area-inset-bottom))" }}
    >
      <MessageCircle className="h-5 w-5" />
      <span className="sr-only">{t("Help", "Aide", "Ayuda")}</span>
    </Link>
  );
}
