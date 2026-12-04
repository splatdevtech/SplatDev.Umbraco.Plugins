using Microsoft.Extensions.DependencyInjection;
using SplatDev.Umbraco.Plugins.Getnet.Migrations;
using Umbraco.Cms.Core.Composing;
using Umbraco.Cms.Core.Scoping;
using Umbraco.Cms.Core.Services;
using Umbraco.Cms.Core.Migrations;
using Umbraco.Cms.Infrastructure.Migrations;
using Umbraco.Cms.Infrastructure.Migrations.Upgrade;
using Umbraco.Cms.Core;

namespace SplatDev.Umbraco.Plugins.Getnet.Components;

/// <summary>
/// Runs the schema migration once the site is actually running.
/// </summary>
public class GetnetSchemaComponent(
    ICoreScopeProvider coreScopeProvider,
    IMigrationPlanExecutor migrationPlanExecutor,
    IKeyValueService keyValueService,
    IRuntimeState runtimeState) : IComponent
{
    public void Initialize()
    {
        // Below Run the database may not be upgraded yet, and migrating into a half-installed
        // site is how a plugin bricks a boot it had no business touching.
        if (runtimeState.Level < RuntimeLevel.Run)
        {
            return;
        }

        var plan = new MigrationPlan("SplatDev.Getnet.Schema");
        plan.From(string.Empty)
            .To<CreateGetnetTables>("getnet-schema-v1")
            // v1 created the table in Umbraco's database instead of the ledger's own, and is
            // recorded as done on every site that ran it. Running the corrected migration
            // again as a new step is what reaches those sites; it is a no-op where the table
            // already exists.
            .To<CreateGetnetTables>("getnet-schema-v2");

        new Upgrader(plan).Execute(migrationPlanExecutor, coreScopeProvider, keyValueService);
    }

    public void Terminate()
    {
    }
}
