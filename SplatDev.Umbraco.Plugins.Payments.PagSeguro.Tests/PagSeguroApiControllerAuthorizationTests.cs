using System.Reflection;
using Microsoft.AspNetCore.Authorization;
using SplatDev.Umbraco.Plugins.Payments.PagSeguro.Controllers;
using Umbraco.Cms.Web.Common.Authorization;
using Xunit;

namespace SplatDev.Umbraco.Plugins.Payments.PagSeguro.Tests;

/// <summary>
/// CreateTransaction opens a PagBank checkout for an amount taken from the request body.
/// Until 4.0.0 it accepted anonymous calls, so anyone could open a checkout for any sum
/// against the site's account. These tests pin the gate in place.
/// </summary>
public class PagSeguroApiControllerAuthorizationTests
{
    private static bool AllowsAnonymous(string action) =>
        typeof(PagSeguroApiController).GetMethod(action)!.GetCustomAttribute<AllowAnonymousAttribute>() is not null;

    [Fact]
    public void Controller_requires_backoffice_access()
    {
        var authorize = typeof(PagSeguroApiController).GetCustomAttribute<AuthorizeAttribute>();

        Assert.NotNull(authorize);
        Assert.Equal(AuthorizationPolicies.BackOfficeAccess, authorize!.Policy);
    }

    [Theory]
    [InlineData(nameof(PagSeguroApiController.CreateTransaction))]
    [InlineData(nameof(PagSeguroApiController.GetConfig))]
    public void Actions_that_spend_or_describe_the_account_are_not_anonymous(string action) =>
        Assert.False(AllowsAnonymous(action));

    [Fact]
    public void Status_lookup_stays_anonymous_for_public_return_pages() =>
        Assert.True(AllowsAnonymous(nameof(PagSeguroApiController.GetTransactionStatus)));
}
