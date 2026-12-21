using System.Data.Common;

// The test project does not reference Microsoft.Data.Sqlite, and KitInstaller must not either: it
// recognises the provider's exception by its full type name. This stand-in has that name and the
// real type's shape (17.x ships Microsoft.Data.Sqlite 8/9): the error code is SqliteErrorCode, and
// the base DbException is built from the message only, so DbException.ErrorCode is not the code.
namespace Microsoft.Data.Sqlite;

public class SqliteException : DbException
{
    public SqliteException(string? message, int errorCode)
        : base(message)
    {
        SqliteErrorCode = errorCode;
        SqliteExtendedErrorCode = errorCode;
    }

    public virtual int SqliteErrorCode { get; }

    public virtual int SqliteExtendedErrorCode { get; }
}
