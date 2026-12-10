$zapDir = "c:\ZAP"
Set-Location $zapDir

# Reuse the Windows user token when started at logon or from an old shell.
$savedZapLabelToken = [Environment]::GetEnvironmentVariable('ZAP_ML_LABEL_TOKEN', 'User')
if ($savedZapLabelToken -match '^[A-Za-z0-9_-]{32,128}$') {
    $env:ZAP_ML_LABEL_TOKEN = $savedZapLabelToken
}

# Aguardar inicializacao do Windows
Start-Sleep -Seconds 20

# Verificar se Node esta disponivel
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "Node.js nao encontrado" | Out-File -Append -FilePath "$zapDir\logs\autostart.log"
    exit 1
}

# Instalar dependencias se necessario
if (-not (Test-Path "$zapDir\node_modules")) {
    npm install 2>&1 | Out-File -Append -FilePath "$zapDir\logs\autostart.log"
}

# Iniciar servico
npm start 2>&1 | Out-File -Append -FilePath "$zapDir\logs\autostart.log"
