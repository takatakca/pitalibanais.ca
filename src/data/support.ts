/**
 * Customer knowledge base + FAQ content for /support and /faq.
 *
 * Ground rules:
 * - Every fact traces to project config (business/locations/external-presence)
 *   or is written as a truthful "not confirmed yet" fallback.
 * - Nothing here repeats unverified legacy claims (24/7, exact loyalty rates,
 *   old cancellation windows, old phone numbers) as current fact.
 * - This file only describes content. It never calls a backend or AI model.
 */

import { orderingChannels } from "@/config/external-presence";
import { comingSoonLocations, pastLocations, restaurantLocations } from "@/config/locations";

export type FaqCategory =
  | "ordering"
  | "delivery"
  | "pickup"
  | "payment"
  | "allergens"
  | "locations"
  | "account"
  | "gift-cards"
  | "franchise"
  | "careers"
  | "privacy";

export interface FaqEntry {
  id: string;
  category: FaqCategory;
  questionEn: string;
  questionFr: string;
  answerEn: string;
  answerFr: string;
  tags: string[];
  /** Optional cross-link CTA shown under the answer (e.g. open provider support). */
  ctaEn?: string;
  ctaFr?: string;
  ctaHref?: string;
  ctaExternal?: boolean;
}

export const faqCategories: { id: FaqCategory; labelEn: string; labelFr: string }[] = [
  { id: "ordering", labelEn: "Ordering", labelFr: "Commander" },
  { id: "delivery", labelEn: "Delivery", labelFr: "Livraison" },
  { id: "pickup", labelEn: "Pickup", labelFr: "Cueillette" },
  { id: "payment", labelEn: "Payment", labelFr: "Paiement" },
  { id: "allergens", labelEn: "Allergens & nutrition", labelFr: "Allergènes et nutrition" },
  { id: "locations", labelEn: "Locations", labelFr: "Emplacements" },
  { id: "account", labelEn: "Account & rewards", labelFr: "Compte et récompenses" },
  { id: "gift-cards", labelEn: "Gift cards", labelFr: "Cartes-cadeaux" },
  { id: "franchise", labelEn: "Franchise", labelFr: "Franchise" },
  { id: "careers", labelEn: "Careers", labelFr: "Carrières" },
  { id: "privacy", labelEn: "Privacy", labelFr: "Confidentialité" },
];

const uberEats = orderingChannels.find((c) => c.id === "uber_eats");
const doorDash = orderingChannels.find((c) => c.id === "doordash");
const skip = orderingChannels.find((c) => c.id === "skip");

const comingSoonNamesEn = comingSoonLocations.map((l) => l.neighborhood).join(", ") || "—";
const comingSoonNamesFr = comingSoonNamesEn;

export const faqEntries: FaqEntry[] = [
  // Ordering
  {
    id: "how-to-order",
    category: "ordering",
    questionEn: "How do I order from Pita Libanais?",
    questionFr: "Comment commander chez Pita Libanais?",
    answerEn:
      "Order directly on this site for pickup or delivery from a Pita Libanais kitchen, or order through Uber Eats, DoorDash or SkipTheDishes where available. You can also call or walk in to order in person.",
    answerFr:
      "Commandez directement sur ce site pour la cueillette ou la livraison depuis une cuisine Pita Libanais, ou commandez via Uber Eats, DoorDash ou SkipTheDishes là où c'est offert. Vous pouvez aussi appeler ou vous présenter sur place.",
    tags: ["order", "how to order", "start order"],
  },
  {
    id: "guest-order",
    category: "ordering",
    questionEn: "Can I order as a guest?",
    questionFr: "Puis-je commander comme invité?",
    answerEn:
      "Yes. You can order without an account. Creating a free account lets you save favourites, reorder faster and keep track of any rewards.",
    answerFr:
      "Oui. Vous pouvez commander sans compte. Créer un compte gratuit permet d'enregistrer vos favoris, de recommander plus vite et de suivre vos récompenses.",
    tags: ["guest", "account required"],
  },
  {
    id: "change-location",
    category: "ordering",
    questionEn: "How do I change my location?",
    questionFr: "Comment changer d'emplacement?",
    answerEn:
      "Use the location selector in the header or on the order page to pick the Pita Libanais kitchen you want to order from. Only open locations can take an order.",
    answerFr:
      "Utilisez le sélecteur d'emplacement dans l'en-tête ou sur la page de commande pour choisir la cuisine Pita Libanais voulue. Seuls les emplacements ouverts peuvent traiter une commande.",
    tags: ["location", "switch store", "change store"],
  },
  {
    id: "direct-order-support",
    category: "ordering",
    questionEn: "Who do I contact about a Pita Libanais Direct order?",
    questionFr: "Qui contacter pour une commande Pita Libanais Direct?",
    answerEn:
      "For an order placed directly on this site, contact the restaurant location you ordered from by phone. Use the support form on the Support page to send the details as well.",
    answerFr:
      "Pour une commande passée directement sur ce site, contactez par téléphone l'emplacement où vous avez commandé. Vous pouvez aussi envoyer les détails via le formulaire de la page Support.",
    tags: ["ppp direct", "direct order", "my order"],
  },
  {
    id: "pickup-how",
    category: "pickup",
    questionEn: "How does pickup work?",
    questionFr: "Comment fonctionne la cueillette?",
    answerEn:
      "Order online or by phone, choose pickup, and pick up your order at the restaurant counter. Pickup time estimates are shown at checkout for locations that support Pita Libanais Direct ordering.",
    answerFr:
      "Commandez en ligne ou par téléphone, choisissez la cueillette, puis récupérez votre commande au comptoir. Les délais estimés s'affichent au paiement pour les emplacements offrant la commande Pita Libanais Direct.",
    tags: ["pickup", "takeout", "counter"],
  },
  {
    id: "delivery-how",
    category: "delivery",
    questionEn: "Do you deliver?",
    questionFr: "Livrez-vous?",
    answerEn:
      "Delivery is available through the third-party apps listed on each location's order page (Uber Eats, DoorDash, SkipTheDishes) where a listing exists. Availability and delivery radius are set by each app.",
    answerFr:
      "La livraison est offerte via les applications tierces listées sur la page de commande de chaque emplacement (Uber Eats, DoorDash, SkipTheDishes) lorsqu'une fiche existe. La disponibilité et le rayon de livraison sont déterminés par chaque application.",
    tags: ["delivery", "delivery zone", "delivery radius"],
  },
  {
    id: "payment-methods",
    category: "payment",
    questionEn: "What payment methods do you accept?",
    questionFr: "Quels modes de paiement acceptez-vous?",
    answerEn:
      "Accepted payment methods are shown at checkout and can vary by location and ordering channel. If you order through a delivery app, that app's payment options apply.",
    answerFr:
      "Les modes de paiement acceptés sont indiqués au moment du paiement et peuvent varier selon l'emplacement et le mode de commande. Si vous commandez via une application de livraison, ce sont ses options de paiement qui s'appliquent.",
    tags: ["payment", "credit card", "pay"],
  },
  {
    id: "allergens-info",
    category: "allergens",
    questionEn: "Do you have allergen or nutrition information?",
    questionFr: "Avez-vous de l'information sur les allergènes ou la valeur nutritive?",
    answerEn:
      "Detailed allergen and nutrition information is not published on the menu yet. If you have a food allergy or dietary restriction, please call the restaurant location directly before ordering.",
    answerFr:
      "L'information détaillée sur les allergènes et la valeur nutritive n'est pas encore publiée sur le menu. En cas d'allergie alimentaire ou de restriction, veuillez appeler l'emplacement directement avant de commander.",
    tags: ["allergy", "allergen", "nutrition", "gluten", "dietary"],
  },
  {
    id: "locations-list",
    category: "locations",
    questionEn: "Where are Pita Libanais locations?",
    questionFr: "Où se trouvent les emplacements Pita Libanais?",
    answerEn: `Open Pita Libanais kitchens today are in ${restaurantLocations
      .filter((l) => l.lifecycleStatus === "open")
      .map((l) => l.neighborhood)
      .join(" and ")}. See the Locations section for addresses, phone numbers and directions.`,
    answerFr: `Les cuisines Pita Libanais ouvertes aujourd'hui sont à ${restaurantLocations
      .filter((l) => l.lifecycleStatus === "open")
      .map((l) => l.neighborhood)
      .join(" et ")}. Consultez la section Emplacements pour les adresses, numéros et itinéraires.`,
    tags: ["locations", "where", "address"],
  },
  {
    id: "account-why",
    category: "account",
    questionEn: "Why should I create an account?",
    questionFr: "Pourquoi créer un compte?",
    answerEn:
      "An account lets you save favourites, reorder in one tap, keep saved addresses and see any member offers or rewards tied to your account.",
    answerFr:
      "Un compte permet d'enregistrer vos favoris, de recommander en un clic, de garder des adresses enregistrées et de voir les offres ou récompenses membres liées à votre compte.",
    tags: ["account", "sign up", "why account"],
  },
  {
    id: "rewards-guest",
    category: "account",
    questionEn: "Can I earn rewards as a guest?",
    questionFr: "Puis-je accumuler des récompenses en tant qu'invité?",
    answerEn:
      "Rewards and loyalty points are tracked on your Pita Libanais account. Create a free account before ordering so any eligible order counts toward your rewards.",
    answerFr:
      "Les récompenses et les points de fidélité sont suivis sur votre compte Pita Libanais. Créez un compte gratuit avant de commander pour qu'une commande admissible compte pour vos récompenses.",
    tags: ["rewards", "loyalty", "points", "guest"],
  },
  {
    id: "gift-cards-how",
    category: "gift-cards",
    questionEn: "How do gift cards work?",
    questionFr: "Comment fonctionnent les cartes-cadeaux?",
    answerEn:
      "Online gift-card checkout and email delivery are not yet available on this site. The gift-card page is only a preview: no payment is taken and no card is issued. Call the restaurant to confirm available cards, purchase options and redemption terms.",
    answerFr:
      "L'achat et l'envoi des cartes-cadeaux en ligne ne sont pas encore disponibles sur ce site. La page est un aperçu seulement : aucun paiement n'est perçu et aucune carte n'est émise. Appelez le restaurant pour confirmer les cartes offertes, les façons de les acheter et les conditions d'utilisation.",
    tags: ["gift card", "gift certificate"],
  },
  {
    id: "franchise-info",
    category: "franchise",
    questionEn: "How do I ask about a Pita Libanais franchise?",
    questionFr: "Comment me renseigner sur une franchise Pita Libanais?",
    answerEn:
      "Use the franchise contact option on the Contact or Support page to send a request. A member of the Pita Libanais team will follow up with next steps.",
    answerFr:
      "Utilisez l'option de contact franchise sur la page Contact ou Support pour envoyer une demande. Un membre de l'équipe Pita Libanais fera un suivi avec les prochaines étapes.",
    tags: ["franchise", "own a ppp", "franchising"],
  },
  {
    id: "careers-apply",
    category: "careers",
    questionEn: "How do I apply for a job at Pita Libanais?",
    questionFr: "Comment postuler pour un emploi chez Pita Libanais?",
    answerEn:
      "Use the careers contact option to reach out about kitchen, counter or delivery roles. Mention the location you'd like to work at.",
    answerFr:
      "Utilisez l'option de contact carrières pour vous informer sur les postes en cuisine, au comptoir ou en livraison. Mentionnez l'emplacement souhaité.",
    tags: ["careers", "job", "apply", "hiring"],
  },
  {
    id: "privacy-data",
    category: "privacy",
    questionEn: "How is my information used?",
    questionFr: "Comment mes renseignements sont-ils utilisés?",
    answerEn:
      "Account and order information is used to process orders, manage your account and, where applicable, track rewards. Contact Pita Libanais support with any privacy question.",
    answerFr:
      "Les renseignements de compte et de commande servent à traiter les commandes, gérer votre compte et, le cas échéant, suivre vos récompenses. Contactez le support Pita Libanais pour toute question de confidentialité.",
    tags: ["privacy", "data", "personal information"],
  },
  {
    id: "phone-not-published",
    category: "locations",
    questionEn: "A location's phone number isn't showing — why?",
    questionFr: "Le numéro de téléphone d'un emplacement ne s'affiche pas — pourquoi?",
    answerEn:
      "Some newer or upcoming locations don't have a published phone number yet. Once confirmed by the restaurant, it will appear on that location's page.",
    answerFr:
      "Certains emplacements récents ou à venir n'ont pas encore de numéro publié. Une fois confirmé par le restaurant, il apparaîtra sur la page de cet emplacement.",
    tags: ["phone", "not published", "no number"],
  },
  {
    id: "track-ppp-order",
    category: "ordering",
    questionEn: "How do I track my Pita Libanais order?",
    questionFr: "Comment suivre ma commande Pita Libanais?",
    answerEn:
      "For an order placed directly on this site (Pita Libanais Direct), use the Track Order page and choose Pita Libanais Direct. For a phone order, choose Phone order on the same page. Orders placed on Uber Eats, DoorDash or SkipTheDishes are tracked inside that app, not on this site.",
    answerFr:
      "Pour une commande passée directement sur ce site (Pita Libanais Direct), utilisez la page Suivi de commande et choisissez Pita Libanais Direct. Pour une commande par téléphone, choisissez Commande téléphonique sur la même page. Les commandes passées sur Uber Eats, DoorDash ou SkipTheDishes se suivent dans cette application, pas sur ce site.",
    tags: ["track", "tracking", "where is my order", "status"],
    ctaEn: "Go to Support",
    ctaFr: "Aller au Support",
    ctaHref: "/support",
  },
  {
    id: "phone-order-how",
    category: "ordering",
    questionEn: "How do I order by phone?",
    questionFr: "Comment commander par téléphone?",
    answerEn:
      "Call the Pita Libanais location you'd like to order from and place your order with the team. Phone numbers are listed on each location's page — some newer locations don't have a published number yet.",
    answerFr:
      "Appelez l'emplacement Pita Libanais où vous souhaitez commander et passez votre commande avec l'équipe. Les numéros sont indiqués sur la page de chaque emplacement — certains nouveaux emplacements n'ont pas encore de numéro publié.",
    tags: ["phone order", "call to order", "order by phone"],
    ctaEn: "Find a location's number",
    ctaFr: "Trouver le numéro d'un emplacement",
    ctaHref: "/contact",
  },
  {
    id: "callback-request",
    category: "ordering",
    questionEn: "Can I request a callback?",
    questionFr: "Puis-je demander un rappel?",
    answerEn:
      "A dedicated callback request feature is coming. For now, the fastest way to reach a Pita Libanais location is to call it directly during open hours — see the Contact page for numbers.",
    answerFr:
      "Une fonction de demande de rappel dédiée s'en vient. Pour l'instant, le moyen le plus rapide de joindre un emplacement Pita Libanais est de l'appeler directement pendant les heures d'ouverture — voir la page Contact pour les numéros.",
    tags: ["callback", "call me back", "request a call"],
    ctaEn: "Go to Contact",
    ctaFr: "Aller à Contact",
    ctaHref: "/contact",
  },
  {
    id: "refund-ppp-direct",
    category: "payment",
    questionEn: "How do I get a refund for a Pita Libanais Direct order?",
    questionFr: "Comment obtenir un remboursement pour une commande Pita Libanais Direct?",
    answerEn:
      "Call the location you ordered from with your order details. For a marketplace order (Uber Eats, DoorDash, Skip), the refund must be requested in that app — Pita Libanais cannot issue a refund on an order it doesn't control.",
    answerFr:
      "Appelez l'emplacement où vous avez commandé avec les détails de votre commande. Pour une commande sur une plateforme (Uber Eats, DoorDash, Skip), le remboursement doit être demandé dans cette application — Pita Libanais ne peut pas rembourser une commande qu'il ne contrôle pas.",
    tags: ["refund", "money back", "payment issue"],
  },
];

export const uberEatsHelpUrl = uberEats?.supportUrl ?? "";
export const doorDashHelpUrl = doorDash?.supportUrl ?? "";
export const skipHelpUrl = skip?.supportUrl ?? "";

export function faqByCategory(category: FaqCategory) {
  return faqEntries.filter((f) => f.category === category);
}

export { comingSoonLocations, pastLocations };
