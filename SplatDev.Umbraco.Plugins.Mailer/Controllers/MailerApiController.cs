using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using Microsoft.Graph.Models;
#if NET10_0_OR_GREATER
using Umbraco.Cms.Api.Management.Controllers;
#else
using Umbraco.Cms.Web.BackOffice.Controllers;
#endif
using SplatDev.Umbraco.Plugins.Mailer.Services;

namespace SplatDev.Umbraco.Plugins.Mailer.Controllers
{
    // The action's "send-test" template is absolute without a class route, so it was mapped
    // at the site root (/send-test) on both Umbraco versions, and the dashboard's
    // /umbraco/backoffice/api/MailerApi/SendTestAsync matched nothing: the test send could
    // never succeed.
#if NET10_0_OR_GREATER
    [Route("umbraco/api/mailer")]
    public class MailerApiController(MicrosoftGraphMailerService mailerService, ILogger<MailerApiController> logger) : ManagementApiControllerBase
#else
    [Route("umbraco/backoffice/api/MailerApi")]
    public class MailerApiController(MicrosoftGraphMailerService mailerService, ILogger<MailerApiController> logger) : UmbracoAuthorizedApiController
#endif
    {
        private readonly MicrosoftGraphMailerService _mailerService = mailerService;
        private readonly ILogger<MailerApiController> _logger = logger;

        [HttpPost("send-test")]
        public async Task<IActionResult> SendTestAsync(string email)
        {
            if (string.IsNullOrWhiteSpace(email))
                return BadRequest("Enter an e-mail address to send the test to.");

            // A missing setting used to surface as an exception from deep inside the Azure SDK,
            // rethrown as a 500 with an empty body, so the dashboard could only say "500".
            var missing = _mailerService.MissingSettings();
            if (missing.Count > 0)
                return BadRequest($"The mailer is not configured. Set these under Umbraco:CMS:Global:Smtp: {string.Join(", ", missing)}.");

            var message = _mailerService.GetMessage(subject: "Testing Email Service", html: "<h1>Looks like email works!</h1>", appendBody: null, customValues: null, sources: null, recipients: [new EmailAddress { Name = email, Address = email }], cc: null, bcc: null);
            if (message is null)
            {
                _logger.LogError("Failed to create email message");
                return BadRequest("Failed to create email message");
            }

            try
            {
                await _mailerService.SendEmailAsync(message);
                return Ok();
            }
            catch (Exception ex)
            {
                // The provider refused or could not be reached. Say so, with its reason, rather
                // than an empty 500; the endpoint is backoffice-only.
                _logger.LogError(ex, "Could not send email");
                return StatusCode(StatusCodes.Status502BadGateway, $"The mail provider did not accept the message: {ex.Message}");
            }
        }
    }
}
