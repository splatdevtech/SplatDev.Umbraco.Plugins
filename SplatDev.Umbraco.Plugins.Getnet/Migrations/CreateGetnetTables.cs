using System.Data.Common;
using System.Linq;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.DependencyInjection;
using SplatDev.Umbraco.Plugins.Getnet.Models;
using Umbraco.Cms.Infrastructure.Migrations;

namespace SplatDev.Umbraco.Plugins.Getnet.Migrations;

/// <summary>
/// Creates this plugin's tables in the database <see cref="GetnetDbContext"/> reads.
/// </summary>
/// <remarks>
/// That is <em>not</em> Umbraco's database. The context is configured with its own SQLite
/// file (<c>umbraco/Data/getnet.db</c>, or the <c>GetnetDb</c> connection string), and this
/// migration used to run its DDL through <c>Execute.Sql</c> and check for the table with
/// <c>TableExists</c> - both of which act on Umbraco's database. So the table was created
/// where nothing queried it, the migration recorded itself as done, and every dashboard
/// request answered 500 with "no such table: GetnetTransactions". Everything here now goes
/// through the context's own connection.
///
/// The DDL still comes from EF's own model so it matches the entities and the provider.
/// EnsureCreated is avoided because it skips creation whenever the database already has
/// any tables, which is the case when <c>GetnetDb</c> points at a shared database.
/// </remarks>
public class CreateGetnetTables : MigrationBase
{
    private readonly IServiceProvider _serviceProvider;

    public CreateGetnetTables(IMigrationContext context, IServiceProvider serviceProvider)
        : base(context) => _serviceProvider = serviceProvider;

    protected override void Migrate()
    {
        var factory = _serviceProvider.GetRequiredService<IDbContextFactory<GetnetDbContext>>();
        using var dbContext = factory.CreateDbContext();
        var database = dbContext.Database;

        var creator = database.GetService<IRelationalDatabaseCreator>();
        if (!creator.Exists())
        {
            creator.Create();
        }

        // Idempotent: a site that already has the table (or ran an earlier fixed build) must
        // not fail here, because Umbraco would then retry - and fail - on every boot.
        if (LedgerTableExists(dbContext))
        {
            return;
        }

        var script = database.GenerateCreateScript();
        if (string.IsNullOrWhiteSpace(script))
        {
            return;
        }

        var connection = database.GetDbConnection();
        database.OpenConnection();
        try
        {
            foreach (var statement in SplitStatements(script))
            {
                using var command = connection.CreateCommand();
                command.CommandText = statement;
                command.ExecuteNonQuery();
            }
        }
        finally
        {
            database.CloseConnection();
        }
    }

    private static bool LedgerTableExists(GetnetDbContext dbContext)
    {
        try
        {
            _ = dbContext.Transactions.Take(1).Any();
            return true;
        }
        catch (DbException)
        {
            return false;
        }
    }

    /// <summary>
    /// Splits a generated script on GO batch separators, which SQL Server's provider emits and
    /// which are not valid SQL to send to the server.
    /// </summary>
    private static IEnumerable<string> SplitStatements(string script)
    {
        var batches = script.Split(["\nGO\n", "\r\nGO\r\n", "\nGO\r\n", "\r\nGO\n"],
            StringSplitOptions.RemoveEmptyEntries);

        foreach (var batch in batches)
        {
            var trimmed = batch.Trim();
            if (trimmed.Length > 0 && !string.Equals(trimmed, "GO", StringComparison.OrdinalIgnoreCase))
            {
                yield return trimmed;
            }
        }
    }
}
