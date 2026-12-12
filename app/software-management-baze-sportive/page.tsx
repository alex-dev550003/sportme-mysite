import type { Metadata } from "next";
import { SeoContentPage, type SeoFaqItem } from "../components/SeoContentPage";
import { getServerLanguage, getServerVisitorCountry } from "../app/server-language";
import { makePageMetadata } from "../app/seo-copy";
import { translateDocumentText } from "../app/content-locales";
import { languages } from "../app/languages";
import { getManagerPremiumFaq } from "../../lib/public-pricing";

const title = "Software management baze sportive - SportMe Manager";
const description =
  "SportMe Manager ajută bazele sportive să administreze rezervări, calendare, angajați, notificări și activitatea terenurilor într-o platformă simplă.";
const canonical = "https://www.sportme.ro/software-management-baze-sportive";

const faqItems: SeoFaqItem[] = [
  {
    question: "Ce este SportMe Manager?",
    answer:
      "SportMe Manager este platforma pentru administrarea bazelor sportive, cu instrumente pentru rezervări, calendar, disponibilitate, angajați și comunicare cu jucătorii.",
  },
  {
    question: "Pot administra mai multe terenuri în aceeași platformă?",
    answer:
      "Da. Platforma este gândită pentru locații cu unul sau mai multe terenuri, inclusiv baze multisport care au programe și reguli diferite pentru fiecare activitate.",
  },
  {
    question: "Pot crea conturi pentru angajați?",
    answer:
      "Da. SportMe Manager include fluxuri pentru echipe operaționale, astfel încât angajații să poată lucra mai ușor cu rezervările și programul locației.",
  },
  {
    question: "Cum ajuta platforma la reducerea neprezentarilor?",
    answer:
      "Notificările și evidența rezervărilor ajută clienții să fie informați, iar operatorii pot urmări mai clar programul și modificările apărute.",
  },
  {
    question: "Cum pot înscrie baza sportivă în SportMe?",
    answer:
      "Poți începe din pagina SportMe Manager, unde găsești informații despre platformă și pașii pentru accesarea soluției de administrare.",
  },
];

export async function generateMetadata(): Promise<Metadata> {
  const language = await getServerLanguage();
  return makePageMetadata(language, {
    title: translateDocumentText(title, language, "romanian"),
    description: translateDocumentText(description, language, "romanian"),
  }, canonical);
}

function getStructuredData(language: Awaited<ReturnType<typeof getServerLanguage>>, visitorCountry: string | null) {
  const localize = (value: string) => translateDocumentText(value, language, "romanian");
  return [
  {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: localize(title),
    description: localize(description),
    url: canonical,
    inLanguage: languages.find(({ code }) => code === language)!.locale,
    isPartOf: {
      "@type": "WebSite",
      name: "SportMe",
      url: "https://www.sportme.ro/",
    },
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [...faqItems.map(item => ({
      question: localize(item.question),
      answer: localize(item.answer),
    })), getManagerPremiumFaq(language, visitorCountry)].map(item => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  },
  ];
}

export default async function SoftwareManagementBazeSportivePage() {
  const [language, visitorCountry] = await Promise.all([getServerLanguage(), getServerVisitorCountry()]);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(getStructuredData(language, visitorCountry)) }} />
      <SeoContentPage
        eyebrow="SportMe Manager"
        title="Administrează baza sportivă mai simplu cu SportMe Manager"
        description="SportMe Manager centralizează rezervările, disponibilitatea terenurilor și activitatea echipei într-o platformă clară pentru operatorii de baze sportive."
        primaryCta={{
          label: "Vezi SportMe Manager",
          href: "/#pentru-administratori",
        }}
        secondaryCta={{
          label: "Întrebări frecvente",
          href: "/intrebari-frecvente",
        }}
        sections={[
          {
            eyebrow: "Beneficii",
            title: "Operare mai clară pentru fiecare teren",
            body: "Platforma ajută echipele să urmărească programul, rezervările și modificările într-un singur loc, cu mai puține verificări manuale.",
            items: ["Calendar rezervări", "Notificări automate", "Conturi pentru angajați", "Reducerea neprezentărilor", "Evidență activitate"],
          },
          {
            eyebrow: "Potrivit pentru",
            title: "Baze sportive cu program dinamic",
            body: "SportMe Manager poate susține locații specializate sau baze cu mai multe tipuri de terenuri și activități.",
            items: ["Terenuri de fotbal", "Cluburi de tenis", "Terenuri de padel", "Săli de squash", "Baze multisport"],
          },
          {
            eyebrow: "Rezervări",
            title: "Calendar și disponibilitate într-un flux ușor de urmărit",
            body: "Administratorii pot lucra mai eficient când rezervările, intervalele disponibile și actualizările sunt organizate într-un sistem dedicat bazelor sportive.",
          },
          {
            eyebrow: "Echipa",
            title: "Instrumente pentru angajați și activitatea zilnică",
            body: "Conturile pentru angajați și evidența operațională ajută baza sportivă să păstreze controlul asupra programului, fără dependență de foi separate sau mesaje împrăștiate.",
          },
        ]}
        faqGroups={[{ title: "FAQ pentru administratori", items: faqItems, includeManagerPremium: true }]}
        links={[
          { label: "Pentru administratori", href: "/#pentru-administratori" },
          { label: "Întrebări frecvente", href: "/intrebari-frecvente" },
          { label: "Acasă", href: "/" },
        ]}
      />
    </>
  );
}
