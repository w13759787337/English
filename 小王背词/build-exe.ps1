$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe'
$temp = Join-Path ([IO.Path]::GetTempPath()) ('wordclub-build-' + [Guid]::NewGuid().ToString('N'))
$name = [string]::Concat([char]0x5c0f, [char]0x738b, [char]0x80cc, [char]0x8bcd)
$exe = Join-Path $PSScriptRoot ($name + '.exe')

New-Item -ItemType Directory -Path $temp | Out-Null
try {
    $page = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'index.html'))
    $style = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'style.css'))
    $page = $page.Replace('<link rel="stylesheet" href="style.css">', "<style>`n$style`n</style>")
    foreach ($asset in @('words.js', 'quiz.js', 'app.js')) {
        if ($asset -eq 'app.js') {
            $code = [IO.File]::ReadAllText((Join-Path $PSScriptRoot $asset))
            $page = $page.Replace('</body>', "<script>`n$code`n</script>`n</body>")
            $page = $page.Replace(('<script defer src="{0}"></script>' -f $asset), '')
        } else {
            $code = [IO.File]::ReadAllText((Join-Path $PSScriptRoot $asset))
            $page = $page.Replace(('<script defer src="{0}"></script>' -f $asset), "<script>`n$code`n</script>")
        }
    }
    $html = Join-Path $temp 'wordclub.html'
    [IO.File]::WriteAllText($html, $page, $utf8)

    $source = Join-Path $temp 'Launcher.cs'
    [IO.File]::WriteAllText($source, @'
using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Security.Cryptography;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("\u5c0f\u738b\u80cc\u8bcd")]
[assembly: AssemblyDescription("Offline English vocabulary practice")]
[assembly: AssemblyVersion("1.0.0.0")]

internal static class Launcher
{
    private const string Title = "\u5c0f\u738b\u80cc\u8bcd";

    [STAThread]
    private static int Main()
    {
        try
        {
            string edge = FindEdge();
            if (edge == null)
            {
                MessageBox.Show("\u8bf7\u5b89\u88c5 Microsoft Edge \u540e\u518d\u542f\u52a8\u3002", Title,
                    MessageBoxButtons.OK, MessageBoxIcon.Information);
                return 1;
            }

            string data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "WangWordClub");
            Directory.CreateDirectory(data);
            string page = SavePage(data);
            string profile = Path.Combine(data, "Browser");
            string arguments = "--no-first-run --user-data-dir=\"" + profile +
                "\" --app=\"" + new Uri(page).AbsoluteUri + "\"";
            using (Process.Start(new ProcessStartInfo(edge, arguments) { UseShellExecute = false }))
            {
                return 0;
            }
        }
        catch (Exception error)
        {
            MessageBox.Show("\u5e94\u7528\u542f\u52a8\u5931\u8d25\u3002\r\n" + error.Message, Title,
                MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }

    private static string SavePage(string directory)
    {
        byte[] contents;
        using (Stream resource = Assembly.GetExecutingAssembly().GetManifestResourceStream("wordclub.html"))
        using (var buffer = new MemoryStream())
        {
            resource.CopyTo(buffer);
            contents = buffer.ToArray();
        }

        string version;
        using (var sha = SHA256.Create())
            version = BitConverter.ToString(sha.ComputeHash(contents)).Replace("-", "");

        string page = Path.Combine(directory, "WordClub-" + version + ".html");
        if (File.Exists(page)) return page;

        string pending = Path.Combine(directory, Guid.NewGuid().ToString("N") + ".tmp");
        try
        {
            File.WriteAllBytes(pending, contents);
            try { File.Move(pending, page); }
            catch (IOException) { if (!File.Exists(page)) throw; }
        }
        finally
        {
            File.Delete(pending);
        }
        return page;
    }

    private static string FindEdge()
    {
        const string appPath = @"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe";
        foreach (RegistryHive hive in new[] { RegistryHive.CurrentUser, RegistryHive.LocalMachine })
        {
            foreach (RegistryView view in new[] { RegistryView.Registry64, RegistryView.Registry32 })
            {
                using (var root = RegistryKey.OpenBaseKey(hive, view))
                using (var key = root.OpenSubKey(appPath))
                {
                    string registeredPath = key == null ? null : key.GetValue(null) as string;
                    if (File.Exists(registeredPath)) return registeredPath;
                }
            }
        }

        foreach (Environment.SpecialFolder folder in new[] {
            Environment.SpecialFolder.ProgramFilesX86, Environment.SpecialFolder.ProgramFiles,
            Environment.SpecialFolder.LocalApplicationData })
        {
            string root = Environment.GetFolderPath(folder);
            if (String.IsNullOrEmpty(root)) continue;
            string candidate = Path.Combine(root, @"Microsoft\Edge\Application\msedge.exe");
            if (File.Exists(candidate)) return candidate;
        }
        return null;
    }
}
'@, $utf8)

    & $compiler /nologo /target:winexe /optimize+ /reference:System.Windows.Forms.dll "/resource:$html,wordclub.html" "/out:$exe" $source
    if ($LASTEXITCODE -ne 0) { throw "Compiler exited with code $LASTEXITCODE." }
    Write-Output $exe
} finally {
    foreach ($file in @('Launcher.cs', 'wordclub.html')) {
        $generated = Join-Path $temp $file
        if (Test-Path -LiteralPath $generated) { Remove-Item -LiteralPath $generated }
    }
    [IO.Directory]::Delete($temp)
}
