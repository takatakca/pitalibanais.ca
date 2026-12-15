import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { MailCheck } from "lucide-react";
import { AuthShell } from "@/components/account/auth-shell";
import { Field } from "@/components/account/field";
import { LocationSheet } from "@/components/layout/location-sheet";
import { OrderSheet } from "@/components/layout/order-sheet";
import { PPPFooter } from "@/components/layout/ppp-footer";
import { PPPHeader } from "@/components/layout/ppp-header";
import { SearchOverlay } from "@/components/search/search-overlay";
import { usePPP } from "@/context/ppp-store";
import { authRepository, backendEnabled } from "@/lib/customer/repositories";
import { emailError, maskEmail } from "@/lib/customer/validation";
import { canonicalUrl } from "@/config/site";

const pageTitle = backendEnabled ? "Reset your PPP password" : "PPP account help";
const description = backendEnabled
  ? "Request a password reset link for your PPP account."
  : "Order as a guest or get help with an existing PPP order.";

export const Route = createFileRoute("/account_/forgot-password")({
  head: () => ({
    meta: [
      { title: `${pageTitle} | PPP Pizzeria NDG` },
      { name: "description", content: description },
      { property: "og:title", content: pageTitle },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
    links: [{ rel: "canonical", href: canonicalUrl("/account/forgot-password") }],
  }),
  component: backendEnabled ? ForgotPasswordPage : GuestHelp,
});

// Old bookmarks still work without collecting an email or advertising account benefits.
function GuestHelp() {
  const { t } = usePPP();
  return (
    <div className="min-h-dvh bg-background">
      <PPPHeader />
      <main className="mx-auto max-w-3xl px-4 pb-16 pt-24 sm:px-6 lg:pt-32">
        <h1 className="font-display text-4xl uppercase leading-none sm:text-5xl">
          {t("PPP account help", "Aide au compte PPP", "Ayuda con la cuenta PPP")}
        </h1>
        <p className="mt-4 max-w-xl">
          {t(
            "Password resets are unavailable on this site. You can order or get help without a PPP account.",
            "La réinitialisation du mot de passe est indisponible sur ce site. Vous pouvez commander ou obtenir de l’aide sans compte PPP.",
            "No puedes restablecer la contraseña en este sitio. Puedes hacer un pedido o pedir ayuda sin una cuenta PPP.",
          )}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to="/order"
            className="press-tap bg-primary px-5 py-3 font-display text-xl uppercase leading-tight text-primary-foreground focus-ppp"
          >
            {t("Order as a guest", "Commander sans compte", "Pedir sin cuenta")}
          </Link>
          <Link
            to="/support"
            className="press-tap border border-border px-5 py-3 font-display text-xl uppercase leading-tight focus-ppp"
          >
            {t("Get order help", "Aide pour une commande", "Ayuda con un pedido")}
          </Link>
        </div>
      </main>
      <PPPFooter />
      <SearchOverlay />
      <LocationSheet />
      <OrderSheet />
    </div>
  );
}

function ForgotPasswordPage() {
  const { t } = usePPP();
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (emailError(email)) return;
    setPending(true);
    setNotice(null);
    const failure = t(
      "We couldn't process your request. Please try again later.",
      "Impossible de traiter la demande. Réessayez plus tard.",
      "No pudimos procesar tu solicitud. Inténtalo más tarde.",
    );
    try {
      const result = await authRepository.requestPasswordReset(email.trim());
      if (result.ok) setSentTo(email.trim());
      else setNotice(failure);
    } catch {
      setNotice(failure);
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthShell
      eyebrow={t("Account help", "Aide au compte", "Ayuda con tu cuenta")}
      title={t("Reset your password", "Réinitialiser le mot de passe", "Restablecer la contraseña")}
      intro={t(
        "Enter the email address associated with your PPP account.",
        "Entrez l’adresse courriel associée à votre compte PPP.",
        "Ingresa el correo electrónico de tu cuenta PPP.",
      )}
    >
      {sentTo ? (
        <div role="status" className="rise-in border border-border bg-card p-5">
          <MailCheck className="h-6 w-6 text-accent" />
          <p className="mt-3 text-sm text-muted-foreground">
            {t(
              "If you have an account, check your inbox for the reset link.",
              "Si vous avez un compte, consultez votre boîte de réception pour trouver le lien de réinitialisation.",
              "Si tienes una cuenta, busca el enlace de restablecimiento en tu bandeja de entrada.",
            )}
          </p>
          <p className="mt-1 font-display text-2xl uppercase">{maskEmail(sentTo)}</p>
        </div>
      ) : (
        <form onSubmit={submit} className="grid gap-3" noValidate>
          <Field
            label={t("Email", "Courriel", "Correo electrónico")}
            type="email"
            autoComplete="email"
            value={email}
            disabled={pending}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={touched && !!emailError(email)}
            error={
              touched && emailError(email)
                ? t(
                    "Enter a valid email address.",
                    "Entrez une adresse courriel valide.",
                    "Ingresa un correo electrónico válido.",
                  )
                : null
            }
          />
          {notice && (
            <p
              role="alert"
              className="rise-in border border-border bg-card p-3 text-[0.75rem] text-muted-foreground"
            >
              {notice}
            </p>
          )}
          <button
            type="submit"
            disabled={pending}
            className="press-tap bg-primary py-3.5 font-display text-xl uppercase leading-none text-primary-foreground disabled:opacity-60 focus-ppp"
          >
            {t("Send reset link", "Envoyer le lien", "Enviar enlace")}
          </button>
          <p className="text-center text-[0.65rem] uppercase tracking-widest text-muted-foreground">
            <Link to="/account/sign-in" className="text-accent underline focus-ppp">
              {t("Back to sign in", "Retour à la connexion", "Volver a iniciar sesión")}
            </Link>
          </p>
        </form>
      )}
    </AuthShell>
  );
}
