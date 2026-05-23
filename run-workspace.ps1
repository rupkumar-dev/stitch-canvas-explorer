# Standalone Workspace PowerShell Utility
# Launches a local HTTP Server from parent scope.

# Robust Path Resolution
$currentPath = $PSScriptRoot
if ([string]::IsNullOrEmpty($currentPath)) {
    $currentPath = (Get-Location).Path
}

# If current path is the parent project root (does not end with stitch-canvas-explorer)
if ($currentPath -notmatch "stitch-canvas-explorer$") {
    $subFolder = Join-Path $currentPath "stitch-canvas-explorer"
    if (Test-Path $subFolder) {
        $currentPath = $subFolder
    }
}

$appPath = [System.IO.Path]::GetFullPath((Get-Item $currentPath).FullName)
$rootPath = [System.IO.Path]::GetFullPath((Get-Item $currentPath).Parent.FullName)
$rootPathWithSeparator = $rootPath.TrimEnd(
    [System.IO.Path]::DirectorySeparatorChar,
    [System.IO.Path]::AltDirectorySeparatorChar
) + [System.IO.Path]::DirectorySeparatorChar

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "Workspace Root resolved to: $rootPath" -ForegroundColor Cyan
Write-Host "Starting local HTTP Server..." -ForegroundColor Cyan

# Dynamic Port Probing
$port = 8080
$listener = New-Object System.Net.HttpListener
$started = $false

while (-not $started -and $port -le 8100) {
    try {
        $listener.Prefixes.Clear()
        $listener.Prefixes.Add("http://localhost:$port/")
        $listener.Start()
        $started = $true
    }
    catch {
        $port++
    }
}

if (-not $started) {
    Write-Host "Failed to bind to any port between 8080 and 8100." -ForegroundColor Red
    exit 1
}

try {
    Write-Host "Server is running! Click link or open browser to: http://localhost:$port/viewer.html" -ForegroundColor Green
    Write-Host "Press [Ctrl + C] in this console to stop the server." -ForegroundColor Yellow
    
    # Auto-open browser
    Start-Process "http://localhost:$port/viewer.html"
}
catch {
    Write-Host "Failed to start server: $_" -ForegroundColor Red
    Write-Host "Ensure port $port is not occupied by another app." -ForegroundColor Red
    exit 1
}

# Serve requests relative to parent directory
while ($listener.IsListening) {
    try {
        $context = $listener.GetContext()
        $request = $context.Request
        $response = $context.Response

        # Get local path
        $urlPath = $request.Url.LocalPath.TrimStart('/')
        if ([string]::IsNullOrEmpty($urlPath)) {
            $urlPath = "viewer.html"
        }
        
        # Replace %20 and other URL encodings
        $urlPath = [System.Uri]::UnescapeDataString($urlPath)
        
        if ($urlPath -eq "api/scan") {
            $response.ContentType = "application/json"
            $excludedDirs = @('node_modules', '.git', '.gemini', 'brain', '.system_generated', 'stitch-canvas-explorer')
            $excludedFiles = @('viewer.html', 'file-scanner.js', 'server.js', 'project-map.js', 'run-workspace.ps1', 'implementation_plan.md', 'task.md', 'walkthrough.md')

            $allFiles = Get-ChildItem -Path $rootPath -Recurse -File | Where-Object {
                $pathParts = $_.DirectoryName.Split([System.IO.Path]::DirectorySeparatorChar)
                $inExcludedDir = $false
                foreach ($dir in $excludedDirs) {
                    if ($pathParts -contains $dir) { $inExcludedDir = $true; break }
                }
                -not $inExcludedDir -and -not ($excludedFiles -contains $_.Name)
            }

            $crawledFiles = @()
            $crawledImages = @()

            foreach ($file in $allFiles) {
                $relPath = $file.FullName.Substring($rootPath.Length + 1).Replace("\", "/")
                $ext = $file.Extension.ToLower()

                $fileObj = [ordered]@{
                    name = $file.Name
                    type = "file"
                    path = $relPath
                    size = $file.Length
                }

                if ($ext -eq ".html" -or $ext -eq ".htm") {
                    $fileObj.fileType = "html"
                    $crawledFiles += $fileObj
                }
                elseif ($ext -eq ".png" -or $ext -eq ".jpg" -or $ext -eq ".jpeg" -or $ext -eq ".svg" -or $ext -eq ".webp" -or $ext -eq ".gif") {
                    $fileObj.fileType = "image"
                    $crawledImages += $fileObj
                }
            }

            $result = [ordered]@{
                generatedAt = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
                htmlCount = $crawledFiles.Count
                imageCount = $crawledImages.Count
                files = $crawledFiles
                images = $crawledImages
            }

            $jsonStr = $result | ConvertTo-Json -Depth 5 -Compress
            $jsonBytes = [System.Text.Encoding]::UTF8.GetBytes($jsonStr)
            $response.ContentLength64 = $jsonBytes.Length
            $response.OutputStream.Write($jsonBytes, 0, $jsonBytes.Length)
            $response.OutputStream.Close()
            continue
        }

        $localFilePath = [System.IO.Path]::GetFullPath((Join-Path $rootPath $urlPath))
        $appFilePath = [System.IO.Path]::GetFullPath((Join-Path $appPath $urlPath))

        if ((-not (Test-Path $localFilePath -PathType Leaf)) -and (Test-Path $appFilePath -PathType Leaf)) {
            $localFilePath = $appFilePath
        }

        if (
            -not $localFilePath.StartsWith($rootPathWithSeparator, [System.StringComparison]::OrdinalIgnoreCase) -and
            -not $localFilePath.StartsWith($appPath, [System.StringComparison]::OrdinalIgnoreCase)
        ) {
            $response.StatusCode = 403
            $response.StatusDescription = "Forbidden"
            $errBytes = [System.Text.Encoding]::UTF8.GetBytes("Forbidden")
            $response.OutputStream.Write($errBytes, 0, $errBytes.Length)
            $response.OutputStream.Close()
            continue
        }

        if (Test-Path $localFilePath -PathType Leaf) {
            $bytes = [System.IO.File]::ReadAllBytes($localFilePath)
            $ext = [System.IO.Path]::GetExtension($localFilePath).ToLower()
            
            # Determine content type
            $mimeType = "application/octet-stream"
            switch ($ext) {
                ".html" { $mimeType = "text/html" }
                ".htm" { $mimeType = "text/html" }
                ".css" { $mimeType = "text/css" }
                ".js" { $mimeType = "application/javascript" }
                ".png" { $mimeType = "image/png" }
                ".jpg" { $mimeType = "image/jpeg" }
                ".jpeg" { $mimeType = "image/jpeg" }
                ".svg" { $mimeType = "image/svg+xml" }
                ".webp" { $mimeType = "image/webp" }
                ".gif" { $mimeType = "image/gif" }
                ".json" { $mimeType = "application/json" }
            }
            
            $response.ContentType = $mimeType
            $response.ContentLength64 = $bytes.Length
            $response.OutputStream.Write($bytes, 0, $bytes.Length)
        }
        else {
            $response.StatusCode = 404
            $response.StatusDescription = "Not Found"
            $errBytes = [System.Text.Encoding]::UTF8.GetBytes("File Not Found: $urlPath")
            $response.OutputStream.Write($errBytes, 0, $errBytes.Length)
        }
        $response.OutputStream.Close()
    }
    catch {
        # Catch normal stops or connection resets silently
        if ($null -ne $response) {
            try { $response.OutputStream.Close() } catch {}
        }
    }
}
