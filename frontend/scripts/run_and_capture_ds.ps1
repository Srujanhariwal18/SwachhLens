Get-Process msedge -ErrorAction SilentlyContinue | Stop-Process -Force
$preview = Start-Process -FilePath "npx.cmd" -ArgumentList "vite", "preview", "--port", "4173", "--host" -WorkingDirectory "D:\Projects\New folder\frontend-v2" -PassThru
Start-Sleep -Seconds 3

try {
    node "D:\Projects\New folder\frontend-v2\scripts\capture_ds.mjs"
} finally {
    Stop-Process -Id $preview.Id -Force -ErrorAction SilentlyContinue
}

