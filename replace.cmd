powershell -Command "^"  
"Get-Content src\controllers\reports.js | Out-File -Encoding utf8 temp.js"  
"(Get-Content temp.js) | ForEach-Object { $_ -replace 'submitted: new Set\(\[\x27verified\x27, \x27rejected\x27\]\),', 'submitted: new Set([\x27verified\x27, \x27rejected\x27, \x27in_progress\x27])' } | Out-File -Encoding utf8 src\controllers\reports.js"  
