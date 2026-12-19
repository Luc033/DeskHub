param([Parameter(Mandatory)][ipaddress]$Address,[Parameter(Mandatory)][string]$RootCertificate)
$ErrorActionPreference='Stop'
$root=[Security.Cryptography.X509Certificates.X509Certificate2]::new((Resolve-Path $RootCertificate).Path)
if(!('DeskHubTls' -as [type])){
 Add-Type -TypeDefinition @"
using System;
using System.Net.Sockets;
using System.Net.Security;
using System.Security.Cryptography.X509Certificates;
public static class DeskHubTls {
 public static X509Certificate2 Check(string host,string thumb) {
  using(var client = new TcpClient(host,5173))
  using(var tls = new SslStream(client.GetStream(),false,(sender,cert,chain,errors)=>
    errors==SslPolicyErrors.None && chain!=null && chain.ChainElements.Count>1 &&
    chain.ChainElements[chain.ChainElements.Count-1].Certificate.Thumbprint==thumb)) {
    tls.ReadTimeout=8000;
    tls.AuthenticateAsClient(host);
    return new X509Certificate2(tls.RemoteCertificate);
  }
 }
}
"@
}
foreach($site in 'localhost',$Address.IPAddressToString){
  $cert=[DeskHubTls]::Check($site,$root.Thumbprint)
  $health=Invoke-RestMethod -Uri "https://${site}:5173/api/health" -TimeoutSec 8
  [pscustomobject]@{HostName=$site;Expires=$cert.NotAfter;RootExpires=$root.NotAfter;Serial=$cert.SerialNumber;Health=$health.status;RenewalDue=$cert.NotAfter -lt (Get-Date).AddHours(1)}
}
