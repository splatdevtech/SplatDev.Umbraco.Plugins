// Mirrors SplatDev.Umbraco.Headless.GraphQL/Kit/Models (camelCase). Guid -> string,
// DateTime -> ISO string, decimal -> number.
export interface SplatKitCourse {
  key: string; name: string; url: string | null; category: string | null; summary: string | null;
  imageUrl: string | null; startDate: string | null; durationHours: number | null; format: string | null;
  classSize: number | null; seatsLeft: number | null; enrolUrl: string | null;
}
export interface SplatKitCaseStudy {
  key: string; name: string; url: string | null; industry: string | null; summary: string | null; imageUrl: string | null;
}
export interface SplatKitArticle {
  key: string; name: string; url: string | null; summary: string | null; imageUrl: string | null; publishDate: string | null;
}
export interface SplatKitPricingPlan {
  key: string; name: string; description: string | null; monthlyPrice: number | null; yearlyPrice: number | null;
  currency: string | null; features: string[]; isPopular: boolean; ctaText: string | null; ctaUrl: string | null; sortOrder: number;
}
export interface SplatKitTestimonial {
  key: string; quote: string; authorName: string; authorRole: string | null; kind: string | null; photoUrl: string | null;
}
export interface SplatKitChangelogEntry {
  key: string; version: string; title: string; body: string | null; releaseDate: string | null;
}
export interface SplatKitAppConfig {
  iosStoreUrl: string | null; androidStoreUrl: string | null; minimumIosVersion: string | null;
  minimumAndroidVersion: string | null; featureFlags: string[];
}
