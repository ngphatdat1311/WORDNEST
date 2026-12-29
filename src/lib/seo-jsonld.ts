/**
 * WordNest SEO JSON-LD Structured Data Builders (https://schema.org).
 *
 * Single Source of Truth:
 * - Organization & site origin from `src/lib/app-config.ts`
 * - Pricing & SKU offers directly from `src/lib/billing-catalog.ts` & `src/lib/plan-entitlements.ts`
 */

import {
  APP_NAME,
  OPERATOR_ADDRESS,
  OPERATOR_LEGAL_NAME,
  SUPPORT_EMAIL,
  getPublicSiteOrigin,
} from './app-config.ts';
import {
  BILLING_SKUS,
  CLUB_MIN_MEMBERS,
  CLUB_PRICE_PER_MEMBER_VND,
} from './billing-catalog.ts';
import { PLAN_ENTITLEMENTS } from './plan-entitlements.ts';

export interface FaqJsonLdItem {
  question: string;
  answer: string;
}

export interface OrganizationJsonLd {
  '@context': 'https://schema.org';
  '@type': 'Organization';
  name: string;
  legalName: string;
  url: string;
  logo: string;
  email: string;
  address: {
    '@type': 'PostalAddress';
    addressLocality: string;
    addressCountry: 'VN';
  };
  contactPoint: Array<{
    '@type': 'ContactPoint';
    contactType: string;
    email: string;
    availableLanguage: string[];
    areaServed: string;
  }>;
}

export interface SchemaOfferJsonLd {
  '@type': 'Offer';
  sku: string;
  name: string;
  description: string;
  price: number;
  priceCurrency: 'VND';
  availability: 'https://schema.org/InStock';
  url: string;
  priceSpecification?: {
    '@type': 'UnitPriceSpecification';
    price: number;
    priceCurrency: 'VND';
    unitText: string;
  };
}

export interface SoftwareApplicationJsonLd {
  '@context': 'https://schema.org';
  '@type': 'SoftwareApplication';
  name: string;
  description: string;
  applicationCategory: 'EducationalApplication';
  operatingSystem: string;
  inLanguage: 'vi';
  url: string;
  publisher: {
    '@type': 'Organization';
    name: string;
    url: string;
  };
  offers: SchemaOfferJsonLd[];
}

export interface PricingOffersJsonLd {
  '@context': 'https://schema.org';
  '@type': 'Product';
  name: string;
  description: string;
  url: string;
  brand: {
    '@type': 'Brand';
    name: string;
  };
  offers: {
    '@type': 'AggregateOffer';
    priceCurrency: 'VND';
    lowPrice: number;
    highPrice: number;
    offerCount: number;
    availability: 'https://schema.org/InStock';
    url: string;
    offers: SchemaOfferJsonLd[];
  };
}

export interface FaqPageJsonLd {
  '@context': 'https://schema.org';
  '@type': 'FAQPage';
  mainEntity: Array<{
    '@type': 'Question';
    name: string;
    acceptedAnswer: {
      '@type': 'Answer';
      text: string;
    };
  }>;
}

function normalizeOrigin(siteOrigin?: string): string {
  const raw = (siteOrigin || getPublicSiteOrigin()).trim();
  return raw.replace(/\/+$/, '');
}

/**
 * Safely serializes JSON-LD for embedding inside `<script type="application/ld+json">`.
 * Escapes `<`, `>`, `&`, and Unicode line separators so `</script>` can never break out.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function buildPublicBillingOffers(origin: string, includeFreeAndClub: boolean): SchemaOfferJsonLd[] {
  const pricingUrl = `${origin}/bang-gia`;
  const offers: SchemaOfferJsonLd[] = [];

  if (includeFreeAndClub) {
    const free = PLAN_ENTITLEMENTS.free;
    offers.push({
      '@type': 'Offer',
      sku: 'free_tier',
      name: free.label,
      description: `Miễn phí trọn đời: 1 bộ đề TOEIC mẫu 200 câu, ${free.maxFsrsWords} từ FSRS, ${free.tutorQuotaLimit} lượt hỏi Cô My/${free.tutorQuotaPeriod}.`,
      price: 0,
      priceCurrency: 'VND',
      availability: 'https://schema.org/InStock',
      url: pricingUrl,
    });
  }

  for (const sku of Object.values(BILLING_SKUS)) {
    if (sku.testOnly) continue;
    offers.push({
      '@type': 'Offer',
      sku: sku.id,
      name: sku.name,
      description: sku.shortDesc,
      price: sku.amountVnd,
      priceCurrency: 'VND',
      availability: 'https://schema.org/InStock',
      url: pricingUrl,
      priceSpecification: {
        '@type': 'UnitPriceSpecification',
        price: sku.amountVnd,
        priceCurrency: 'VND',
        unitText: `${sku.durationDays} ngày`,
      },
    });
  }

  if (includeFreeAndClub) {
    const club = PLAN_ENTITLEMENTS.club;
    offers.push({
      '@type': 'Offer',
      sku: 'club_member_month',
      name: `${club.label} (từ ${CLUB_MIN_MEMBERS} thành viên)`,
      description: `Gói Lớp Học / CLB cho sinh viên & trung tâm (${club.tutorQuotaLimit} lượt Cô My/${club.tutorQuotaPeriod} · ${club.aoedeQuotaLimit} giọng Aoede · ${club.swGradeLimit} chấm Nói/Viết/tháng mỗi học viên).`,
      price: CLUB_PRICE_PER_MEMBER_VND,
      priceCurrency: 'VND',
      availability: 'https://schema.org/InStock',
      url: pricingUrl,
      priceSpecification: {
        '@type': 'UnitPriceSpecification',
        price: CLUB_PRICE_PER_MEMBER_VND,
        priceCurrency: 'VND',
        unitText: 'học viên / tháng',
      },
    });
  }

  return offers;
}

export function buildOrganizationJsonLd(siteOrigin?: string): OrganizationJsonLd {
  const origin = normalizeOrigin(siteOrigin);
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: APP_NAME,
    legalName: OPERATOR_LEGAL_NAME,
    url: origin,
    logo: `${origin}/icons/icon-512.png`,
    email: SUPPORT_EMAIL,
    address: {
      '@type': 'PostalAddress',
      addressLocality: OPERATOR_ADDRESS,
      addressCountry: 'VN',
    },
    contactPoint: [
      {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        email: SUPPORT_EMAIL,
        availableLanguage: ['vi', 'en'],
        areaServed: 'VN',
      },
    ],
  };
}

export function buildSoftwareApplicationJsonLd(siteOrigin?: string): SoftwareApplicationJsonLd {
  const origin = normalizeOrigin(siteOrigin);
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: APP_NAME,
    description:
      'Nền tảng tự học TOEIC thực chiến toàn diện: 2.000+ từ vựng FSRS v5, 12 Bộ Đề Thực Chiến độc quyền 2.400 câu, 373 câu Đi chợ tự lắp đề và Gia sư 1-1 Cô My.',
    applicationCategory: 'EducationalApplication',
    operatingSystem: 'Web, Windows, macOS, Linux',
    inLanguage: 'vi',
    url: origin,
    publisher: {
      '@type': 'Organization',
      name: APP_NAME,
      url: origin,
    },
    offers: buildPublicBillingOffers(origin, true),
  };
}

export function buildPricingOffersJsonLd(siteOrigin?: string): PricingOffersJsonLd {
  const origin = normalizeOrigin(siteOrigin);
  const pricingUrl = `${origin}/bang-gia`;
  const offers = buildPublicBillingOffers(origin, true);
  const prices = offers.map((o) => o.price);

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: 'Các gói tự học TOEIC WordNest',
    description:
      'So sánh minh bạch các gói học WordNest: Trải Nghiệm miễn phí, Tự Học mở trọn 12 Bộ Đề Thực Chiến TOEIC (2.400 câu), Gia Sư Pro kèm Cô My 1-1 và gói Lớp Học / CLB.',
    url: pricingUrl,
    brand: {
      '@type': 'Brand',
      name: APP_NAME,
    },
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'VND',
      lowPrice: prices.length > 0 ? Math.min(...prices) : 0,
      highPrice: prices.length > 0 ? Math.max(...prices) : 0,
      offerCount: offers.length,
      availability: 'https://schema.org/InStock',
      url: pricingUrl,
      offers,
    },
  };
}

export function buildFaqPageJsonLd(items: ReadonlyArray<FaqJsonLdItem>): FaqPageJsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };
}
