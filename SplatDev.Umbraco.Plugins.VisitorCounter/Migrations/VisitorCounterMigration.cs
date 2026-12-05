using System.Threading.Tasks;
using Microsoft.Extensions.Logging;
using SplatDev.Umbraco.Plugins.VisitorCounter.Models;
using Umbraco.Cms.Infrastructure.Migrations;

namespace SplatDev.Umbraco.Plugins.VisitorCounter.Migrations;

#if NET10_0_OR_GREATER
public sealed class VisitorCounterMigration(
    IMigrationContext context,
    ILogger<VisitorCounterMigration> logger) : AsyncMigrationBase(context)
{
    protected override async Task MigrateAsync()
#else
public sealed class VisitorCounterMigration(
    IMigrationContext context,
    ILogger<VisitorCounterMigration> logger) : MigrationBase(context)
{
    protected override void Migrate()
#endif
    {
        // Deliberately does nothing now. This step used Umbraco's Create.Table<T>(), which reads
        // NPoco's attributes rather than the EF [Table] these entities carry, so it named and
        // shaped the tables differently from what the queries use - and on Umbraco 13 it threw
        // part-way through. A failed step stops the plan, so visitor-counter-v2, which builds
        // the tables from the EF model, never ran: the tracking middleware then failed on every
        // request with "no such table: VisitorCounter_Session". The state name stays so the
        // plan's history is unchanged; v2 does the work.
        logger.LogDebug("Running migration {MigrationStep}", "VisitorCounter-v1 (superseded by v2)");
#if NET10_0_OR_GREATER
        await Task.CompletedTask;
    }
#else
    }
#endif
}
