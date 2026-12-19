#requires -Version 7.4
[CmdletBinding(SupportsShouldProcess)]
param([Parameter(Mandatory)][string]$InterfaceAlias,
      [Parameter(Mandatory)][ipaddress]$Address,
      [Parameter(Mandatory)][string]$OutputDirectory)
$ErrorActionPreference='Stop'
if(!(Get-NetAdapter -Physical|Where-Object Name -eq $InterfaceAlias)){throw 'Escolha uma interface fisica'}
if((Get-NetConnectionProfile -InterfaceAlias $InterfaceAlias).NetworkCategory -ne 'Private'){throw 'Rede nao privada'}
$ip=Get-NetIPAddress -InterfaceAlias $InterfaceAlias -IPAddress $Address.IPAddressToString -AddressFamily IPv4
$bytes=$Address.GetAddressBytes()
$prefix=$ip.PrefixLength
$min=if($bytes[0] -eq 10){8}elseif($bytes[0] -eq 172 -and $bytes[1] -in 16..31){12}elseif($bytes[0] -eq 192 -and $bytes[1] -eq 168){16}else{throw 'IPv4 privado obrigatorio'}
if($prefix -lt $min -or $prefix -gt 30){throw 'Sub-rede invalida'}
for($i=0;$i -lt 4;$i++){
 $bits=[Math]::Clamp([int]($prefix-8*$i),0,8)
 $bytes[$i]=$bytes[$i] -band (255 -shl (8-$bits))
}
$network=($bytes -join '.')+"/$prefix"
$dest=[IO.Path]::GetFullPath($OutputDirectory)
if((Test-Path $dest) -or $dest.StartsWith((Split-Path $PSScriptRoot),[StringComparison]::OrdinalIgnoreCase)){throw 'Escolha pasta nova fora do repositorio'}
if(!$PSCmdlet.ShouldProcess($dest,"Gerar perfil para $Address em $network")){return}
New-Item -ItemType Directory -Path $dest |Out-Null
$sid=[Security.Principal.WindowsIdentity]::GetCurrent().User.Value
icacls $dest /inheritance:r /grant:r "*${sid}:(OI)(CI)F" '*S-1-5-18:(OI)(CI)F' | Out-Null
if($LASTEXITCODE){throw 'ACL'}
(Get-Content "$PSScriptRoot/Caddyfile.template" -Raw).Replace('__IP__',$Address.IPAddressToString).Replace('__SUBNET__',$network)|Set-Content "$dest/Caddyfile" -Encoding ascii
$key=[Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
[IO.File]::WriteAllText("$dest/proxy.key",$key)
$ng=(Get-Content "$PSScriptRoot/../frontend/nginx.conf" -Raw).Replace('server_name _;',('server_name _; if ($http_x_deskhub_proxy != "'+$key+'") { return 403; }')).Replace('proxy_set_header Host $host;', 'proxy_set_header Host $http_host; proxy_set_header X-DeskHub-Proxy "";').Replace('X-Forwarded-Proto $scheme','X-Forwarded-Proto https').Replace('X-Forwarded-For $remote_addr','X-Forwarded-For $http_x_forwarded_for').Replace('X-Real-IP $remote_addr','X-Real-IP $http_x_forwarded_for')
[IO.File]::WriteAllText("$dest/internal.conf",$ng)
@"
services:
  frontend:
    ports: !override
      - "127.0.0.1:15173:5173"
    volumes:
      - "$($dest.Replace('\','/'))/internal.conf:/etc/nginx/conf.d/default.conf:ro"
"@|Set-Content "$dest/lan.yml"
"CORS_ORIGINS=https://localhost:5173,https://127.0.0.1:5173,https://${Address}:5173"
"Firewall: $InterfaceAlias / $network TCP 5173. Confirmar antes de aplicar."
