# _lib.ps1 — scriptler arası ortak yardımcılar (dot-source edilir, doğrudan çalıştırılmaz).

function ConvertTo-Slug([string]$Text) {
    # Not: PowerShell hash literal anahtarları büyük/küçük harf duyarsızdır;
    # bu yüzden 'ş' ve 'Ş' tek anahtar sayılır. Eşleme char çifti dizisiyle yapılır.
    $pairs = @(
        @([char]0x0131, [char]'i'),  # ı
        @([char]0x0130, [char]'i'),  # İ
        @([char]'ş', [char]'s'),
        @([char]'Ş', [char]'s'),
        @([char]'ğ', [char]'g'),
        @([char]'Ğ', [char]'g'),
        @([char]'ü', [char]'u'),
        @([char]'Ü', [char]'u'),
        @([char]'ö', [char]'o'),
        @([char]'Ö', [char]'o'),
        @([char]'ç', [char]'c'),
        @([char]'Ç', [char]'c')
    )
    foreach ($p in $pairs) { $Text = $Text.Replace($p[0], $p[1]) }

    $out = ''
    foreach ($ch in $Text.ToCharArray()) {
        # DİKKAT: -match harf sınıfları tr-TR yerel ayarında 'I' harfini eşleştirmez
        # ('I'.ToLower() = 'ı'). Bu yüzden case-sensitive -cmatch kullanılır.
        if ([string]$ch -cmatch '[A-Za-z0-9]') { $out += ([string]$ch).ToLowerInvariant() }
        else { $out += '-' }
    }
    $out = $out -replace '-{2,}', '-'
    return $out.Trim('-').ToLowerInvariant()
}

function Resolve-AbsPath([string]$Base, [string]$Path) {
    if ([System.IO.Path]::IsPathRooted($Path)) { return $Path }
    return (Join-Path $Base $Path)
}
