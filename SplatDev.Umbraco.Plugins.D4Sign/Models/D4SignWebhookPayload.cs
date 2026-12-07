using System.Text.Json.Serialization;

namespace SplatDev.Umbraco.Plugins.D4Sign.Models;

/// <summary>
/// Webhook payload posted by D4Sign on every document lifecycle event.
/// Configure the webhook URL in D4Sign's portal under the document settings.
/// </summary>
/// <remarks>
/// D4Sign posts these as form-data, not JSON, with the document id in <c>uuid</c>.
/// The controller reads either shape; <c>uuid_document</c> is still accepted from JSON.
/// </remarks>
public class D4SignWebhookPayload
{
    [JsonPropertyName("uuid_document")]
    public string UuidDocument { get; set; } = "";

    /// <summary>
    /// Event type, as D4Sign sends it: "1" document finished (every signer signed),
    /// "2" e-mail to a signer not delivered, "3" document cancelled, "4" one signer signed.
    /// </summary>
    [JsonPropertyName("type_post")]
    public string TypePost { get; set; } = "";

    [JsonPropertyName("message")]
    public string? Message { get; set; }

    /// <summary>The signer concerned, on type_post "2" and "4".</summary>
    [JsonPropertyName("email")]
    public string? Email { get; set; }

    /// <summary>True when D4Sign reports the whole document as finished (type_post "1").</summary>
    [JsonIgnore]
    public bool IsDocumentFinished => TypePost == "1";

    [JsonPropertyName("status")]
    public D4SignStatusInfo? Status { get; set; }

    [JsonPropertyName("signatures")]
    public List<D4SignSignatureInfo>? Signatures { get; set; }
}

public class D4SignStatusInfo
{
    [JsonPropertyName("name")]
    public string Name { get; set; } = "";

    /// <summary>D4Sign status id. "4" = Finalizado (all signed); "3" is still waiting for signatures.</summary>
    [JsonPropertyName("id")]
    public string Id { get; set; } = "";
}

public class D4SignSignatureInfo
{
    [JsonPropertyName("email")]
    public string Email { get; set; } = "";

    [JsonPropertyName("signed_at")]
    public string? SignedAt { get; set; }
}
