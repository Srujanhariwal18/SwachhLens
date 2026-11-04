$edge = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
$outDir = "D:\Projects\New folder\frontend-v2\screenshots"
if (!(Test-Path $outDir)) { New-Item -ItemType Directory -Path $outDir -Force }

# Start Vite preview
$server = Start-Process -FilePath "npx.cmd" -ArgumentList "vite", "preview", "--port", "4173", "--host" -WorkingDirectory "D:\Projects\New folder\frontend-v2" -PassThru
Start-Sleep -Seconds 4

try {
    # 1. Landing Page Desktop (1280x800)
    & $edge --headless --disable-gpu --window-size=1280,850 --screenshot="$outDir\01_landing_desktop.png" "http://localhost:4173/"
    Start-Sleep -Seconds 1

    # 2. Landing Page Mobile (390x844)
    & $edge --headless --disable-gpu --window-size=390,844 --screenshot="$outDir\02_landing_mobile.png" "http://localhost:4173/"
    Start-Sleep -Seconds 1

    # 3. Citizen Home (Desktop & Mobile)
    & $edge --headless --disable-gpu --window-size=1280,850 --screenshot="$outDir\03_citizen_home_desktop.png" "http://localhost:4173/citizen"
    Start-Sleep -Seconds 1
    & $edge --headless --disable-gpu --window-size=390,844 --screenshot="$outDir\04_citizen_home_mobile.png" "http://localhost:4173/citizen"
    Start-Sleep -Seconds 1

    # 4. Citizen Report Wizard (Mobile phone-first)
    & $edge --headless --disable-gpu --window-size=390,844 --screenshot="$outDir\05_citizen_report_wizard_mobile.png" "http://localhost:4173/citizen/report"
    Start-Sleep -Seconds 1

    # 5. Driver Dashboard (Mobile phone-first)
    & $edge --headless --disable-gpu --window-size=390,844 --screenshot="$outDir\06_driver_dashboard_mobile.png" "http://localhost:4173/driver"
    Start-Sleep -Seconds 1

    # 6. Driver Assignment Detail (Mobile)
    & $edge --headless --disable-gpu --window-size=390,844 --screenshot="$outDir\07_driver_assignment_detail_mobile.png" "http://localhost:4173/driver/assignments/asg-01"
    Start-Sleep -Seconds 1

    # 7. Supervisor Overview & Verification Queue (Desktop)
    & $edge --headless --disable-gpu --window-size=1280,850 --screenshot="$outDir\08_supervisor_overview_desktop.png" "http://localhost:4173/supervisor"
    Start-Sleep -Seconds 1
    & $edge --headless --disable-gpu --window-size=1280,850 --screenshot="$outDir\09_supervisor_verification_queue_desktop.png" "http://localhost:4173/supervisor/verification"
    Start-Sleep -Seconds 1

    # 8. Admin KPI Analytics & Workers Roster (Desktop)
    & $edge --headless --disable-gpu --window-size=1280,850 --screenshot="$outDir\10_admin_overview_desktop.png" "http://localhost:4173/admin"
    Start-Sleep -Seconds 1
    & $edge --headless --disable-gpu --window-size=1280,850 --screenshot="$outDir\11_admin_workers_roster_desktop.png" "http://localhost:4173/admin/workers"
    Start-Sleep -Seconds 1
    & $edge --headless --disable-gpu --window-size=1280,850 --screenshot="$outDir\12_admin_wards_matrix_desktop.png" "http://localhost:4173/admin/wards"
    
    Write-Host "All screenshots captured successfully!"
} finally {
    Stop-Process -Id $server.Id -Force -ErrorAction SilentlyContinue
}

