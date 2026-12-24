// Synthetic arithmetic probes. Only a deliberately divergent invoice and a cancelled control.
const assert = require('node:assert/strict');
const product = 'infNFe/det/prod/';
const item = 'infNFe/det/';
const tax = item + 'imposto/';
const rtc = tax + 'IBSCBS/';
const totals = 'infNFe/total/ICMSTot/';
const gross = { [product+'vProd']: '1.25' };
const value = { [totals+'vNF']: '1.25' };
const expected = [
  [['5102'],gross],
  [['00'],{[item+'valorICMS']:'0.20'}],
  [['AUTORIZADA'],{[totals+'vST']:'0.11'}],
  [['PR'],{[totals+'vICMSUFDest']:'0.07'}],
  [['01','02'],{[item+'valorPIS']:'0.02',[item+'valorCOFINS']:'0.09'}],
  [['000001'],{[rtc+'gIBSCBS/vIBS']:'0.25',[rtc+'gIBSCBS/gCBS/vCBS']:'0.12'}],
  [['0.9000'],gross],
  [['1'],value],
  [['000'],{[tax+'IS/vIS']:'0.03'}],
  [['61091000',null],gross],
  [['PR'],value],
  [['CANCELADA'],{[totals+'vNF']:'9.00'}],
  [['AUTORIZADA'],{[totals+'vIPIDevol']:'0.04'}],
  [['Sim'],gross],
  [[null],gross],
];
exports.verify = (index,data)=>{
  const [key,metrics]=expected[index];
  assert.equal(data.count,1,'Modelo '+(index+1));
  assert.deepEqual(data.rows[0]._key,key);
  assert.equal(data.rows[0].count,1);
  for(const [k,v] of Object.entries(metrics)) assert.equal(data.rows[0][k],v,k);
  assert.deepEqual(data.totals,{count:'1',...metrics});
};
exports.invoice = xml=>xml
  .replace('</emit>','<enderEmit><xLgr>Rua Teste</xLgr><nro>12</nro><xCpl>Sala 3</xCpl><xBairro>Centro</xBairro><xMun>Curitiba</xMun><UF>PR</UF><CEP>80000000</CEP><xPais>Brasil</xPais></enderEmit></emit><dest><xNome>Destinatário</xNome><enderDest><UF>PR</UF></enderDest><indIEDest>9</indIEDest></dest>')
  .replace('<CFOP>','<NCM>61091000</NCM><CFOP>')
  .replace('</ide>', '<dhEmi>2026-12-20T10:00:00-03:00</dhEmi><finNFe>1</finNFe></ide>')
  .replace('<qCom>1','<qCom>2')
  .replace('<IBSCBS>', '<ICMS><ICMS00><CST>00</CST><vICMS>0.20</vICMS></ICMS00></ICMS><PIS><PISAliq><CST>01</CST><vPIS>0.02</vPIS></PISAliq></PIS><COFINS><COFINSAliq><CST>02</CST><vCOFINS>0.09</vCOFINS></COFINSAliq></COFINS><IS><CSTIS>000</CSTIS><vIS>0.03</vIS></IS><IBSCBS><cClassTrib>000001</cClassTrib>')
  .replace('</gIBSCBS>','<gCBS><pCBS>0.9000</pCBS><vCBS>0.12</vCBS></gCBS></gIBSCBS>')
  .replace('</ICMSTot>','<vST>0.11</vST><vICMSUFDest>0.07</vICMSUFDest><vIPIDevol>0.04</vIPIDevol></ICMSTot>');
exports.cancelled = xml=>{
  const prefix='41261212ABC34501DE3555001000000002100000001';
  const sum=[...prefix].reverse().reduce((a,c,i)=>a+(c.charCodeAt(0)-48)*(2+i%8),0);
  const dv=11-sum%11;
  return xml.replaceAll('41261212ABC34501DE35550010000000011000000016',prefix+(dv>=10?0:dv))
    .replace('<nNF>1','<nNF>2').replace('<cStat>100','<cStat>101').replace('<vNF>1.25','<vNF>9.00');
};
