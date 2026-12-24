from .document import child, value, name, valid_key

def coherent_substitution(request):
    # NT 2018.004 P12-48 and P31. Check only evidence carried by the two keys.
    original = value(request, 'chNFe')
    other = value(request, 'detEvento/chNFeRef')
    return (valid_key(original) and valid_key(other) and original != other
            and original[:2] == other[:2] and original[6:22] == other[6:22]
            and original[34] == '1' and other[34] == '9')


def event(root,filename):
    if name(root) not in ('procEventoNFe','evento','retEvento'):
        return None
    request = child(root,'evento/infEvento' if name(root)=='procEventoNFe' else 'infEvento')
    response = child(root,'retEvento/infEvento')
    if request is None:
        return None
    kind = value(request,'tpEvento')
    matches = all(value(request,k) and value(response,k)==value(request,k)
                  for k in ('tpAmb','chNFe','tpEvento','nSeqEvento'))
    if name(root)=='retEvento':response=request
    status = value(response,'cStat')
    return dict(arquivo=filename,chave=value(request,'chNFe'),ambiente=value(request,'tpAmb'),
                tipoEvento=kind,descricao=value(request,'detEvento/descEvento'),
                dataEvento=value(request,'dhEvento'), numeroProtocolo=value(response,'nProt'),
                justificativa=value(request,'detEvento/xJust'), cStat=status,motivo=value(response,'xMotivo'),
                confirmado=bool(matches and value(request,'tpAmb') in ('1','2') and
                                 valid_key(value(request,'chNFe')) and kind in ('110111','110112') and
                                 (kind != '110112' or coherent_substitution(request)) and
                                 status in ('135','155') and value(response,'nProt')))
