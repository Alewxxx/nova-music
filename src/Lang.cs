using System.Globalization;

namespace AppleMusicLauncher;

/// <summary>
/// Langue de l'appli : réglage "language" = "auto" (selon Windows), "fr" ou "en".
/// T(fr, en) renvoie le texte dans la langue courante. La page (Nova) reçoit la même langue.
/// </summary>
internal static class L
{
    public static string Setting => Settings.Get("language", "auto");

    public static string Code => Setting switch
    {
        "fr" => "fr",
        "en" => "en",
        _ => CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "fr" ? "fr" : "en",
    };

    public static string T(string fr, string en) => Code == "fr" ? fr : en;
}
