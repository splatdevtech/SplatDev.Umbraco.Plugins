using HotChocolate;

namespace SplatDev.Umbraco.Headless.GraphQL.Kit;

/// <summary>Maps <see cref="UnknownCultureException"/> to a stable <c>UNKNOWN_CULTURE</c> error code.</summary>
public sealed class KitErrorFilter : IErrorFilter
{
    public const string UnknownCultureCode = "UNKNOWN_CULTURE";

    public IError OnError(IError error) =>
        error.Exception is UnknownCultureException ex
            ? ErrorBuilder.FromError(error).SetMessage(ex.Message).SetCode(UnknownCultureCode).Build()
            : error;
}
