using Microsoft.AspNetCore.Authorization;
using Umbraco.Cms.Web.Common.Authorization;
using Microsoft.AspNetCore.Mvc;
using Umbraco.Cms.Web.Common.Controllers;
using SplatDev.Umbraco.Plugins.CustomLogin.Models;
using SplatDev.Umbraco.Plugins.CustomLogin.Services;

namespace SplatDev.Umbraco.Plugins.CustomLogin.Controllers;

/// <remarks>
/// Previously anonymous. SaveSettings rewrote the login configuration, and ValidateMember answered whether a username existed - username enumeration, and not something a login form needs.
/// </remarks>
[Authorize(Policy = AuthorizationPolicies.BackOfficeAccess)]
[Route("umbraco/api/customlogin/[action]")]
#if !NET10_0_OR_GREATER
// Umbraco 13 authenticates the backoffice cookie only on /umbraco/backoffice/ paths, so
// its dashboard calls this route; under /umbraco/api/ the same call arrives anonymous and
// BackOfficeAccess answers 401. The /umbraco/api/ route stays for Umbraco 17 and for any
// anonymous front-end action.
[Route("umbraco/backoffice/api/customlogin/[action]")]
#endif
public class CustomLoginApiController : ControllerBase
{
    private readonly ICustomLoginService _service;

    public CustomLoginApiController(ICustomLoginService service)
    {
        _service = service;
    }

    [HttpGet]
    public async Task<IActionResult> GetSettings()
    {
        var settings = await _service.GetSettingsAsync();
        return Ok(settings);
    }

    [HttpPost]
    public async Task<IActionResult> SaveSettings([FromBody] CustomLoginSettings settings)
    {
        if (!ModelState.IsValid)
            return BadRequest(ModelState);

        await _service.SaveSettingsAsync(settings);
        return Ok(new { message = "Settings saved." });
    }

    // Anonymous by necessity: this is the sign-in endpoint.
    [AllowAnonymous]
    [HttpPost]
    public async Task<IActionResult> Login([FromBody] LoginRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Username) || string.IsNullOrWhiteSpace(request.Password))
            return BadRequest("Username and password are required.");

        var success = await _service.LoginAsync(request.Username, request.Password);
        if (!success)
            return Unauthorized(new { message = "Invalid credentials." });

        return Ok(new { message = "Login successful." });
    }

    [HttpGet]
    public async Task<IActionResult> ValidateMember([FromQuery] string username)
    {
        if (string.IsNullOrWhiteSpace(username))
            return BadRequest("Username is required.");

        var valid = await _service.ValidateMemberAsync(username);
        return Ok(new { valid });
    }
}

public record LoginRequest(string Username, string Password);
