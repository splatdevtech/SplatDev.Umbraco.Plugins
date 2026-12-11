namespace SplatDev.Umbraco.Headless.GraphQL.Kit;

/// <summary>Document type and property aliases the startup kits' content must use.</summary>
public static class KitContentTypes
{
    public const string Course = "kitCourse";
    public const string CaseStudy = "kitCaseStudy";
    public const string Article = "kitArticle";
    public const string PricingPlan = "kitPricingPlan";
    public const string Testimonial = "kitTestimonial";
    public const string ChangelogEntry = "kitChangelogEntry";
    public const string AppConfig = "kitAppConfig";

    /// <summary>The property aliases <see cref="KitMapper"/> reads for a document type; the only ones fetched.</summary>
    public static IReadOnlyList<string> PropertiesOf(string contentTypeAlias) =>
        Properties.TryGetValue(contentTypeAlias, out var aliases) ? aliases : [];

    private static readonly Dictionary<string, string[]> Properties = new(StringComparer.OrdinalIgnoreCase)
    {
        [Course] = [Props.Category, Props.Summary, Props.Image, Props.StartDate, Props.DurationHours, Props.Format, Props.ClassSize, Props.SeatsLeft, Props.EnrolUrl],
        [CaseStudy] = [Props.Industry, Props.Summary, Props.Image],
        [Article] = [Props.Summary, Props.Image, Props.PublishDate],
        [PricingPlan] = [Props.Summary, Props.MonthlyPrice, Props.YearlyPrice, Props.Currency, Props.Features, Props.IsPopular, Props.CtaText, Props.CtaUrl],
        [Testimonial] = [Props.Quote, Props.AuthorName, Props.AuthorRole, Props.Kind, Props.Photo],
        [ChangelogEntry] = [Props.Version, Props.Body, Props.ReleaseDate],
        [AppConfig] = [Props.IosStoreUrl, Props.AndroidStoreUrl, Props.MinimumIosVersion, Props.MinimumAndroidVersion, Props.FeatureFlags],
    };

    /// <summary>Property aliases, camelCase and identical to the model property names.</summary>
    public static class Props
    {
        public const string Category = "category";
        public const string Summary = "summary";
        public const string Image = "image";
        public const string StartDate = "startDate";
        public const string DurationHours = "durationHours";
        public const string Format = "format";
        public const string ClassSize = "classSize";
        public const string SeatsLeft = "seatsLeft";
        public const string EnrolUrl = "enrolUrl";
        public const string Industry = "industry";
        public const string PublishDate = "publishDate";
        public const string MonthlyPrice = "monthlyPrice";
        public const string YearlyPrice = "yearlyPrice";
        public const string Currency = "currency";
        public const string Features = "features";
        public const string IsPopular = "isPopular";
        public const string CtaText = "ctaText";
        public const string CtaUrl = "ctaUrl";
        public const string Quote = "quote";
        public const string AuthorName = "authorName";
        public const string AuthorRole = "authorRole";
        public const string Kind = "kind";
        public const string Photo = "photo";
        public const string Version = "version";
        public const string Body = "body";
        public const string ReleaseDate = "releaseDate";
        public const string IosStoreUrl = "iosStoreUrl";
        public const string AndroidStoreUrl = "androidStoreUrl";
        public const string MinimumIosVersion = "minimumIosVersion";
        public const string MinimumAndroidVersion = "minimumAndroidVersion";
        public const string FeatureFlags = "featureFlags";
    }
}
