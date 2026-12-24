from fastapi import APIRouter, Header, UploadFile, HTTPException
from app.capacity import limited
from app.nfe_parser import BatchInspectionError
from .manager import access, activate, discard, lock, prepare, require
from .query import query

router=APIRouter(prefix='/sessions')

@router.post('/prepare')
def start_import(file:UploadFile,x_owner:str=Header()):
    from app.main import validate_uploaded_zip
    from .imports import submit
    _,limits=validate_uploaded_zip(file)
    return submit(x_owner,file.file,limits)

@router.post('/progress')
def import_progress(body:dict,x_owner:str=Header()):
    from .imports import progress
    return progress(x_owner,body.get('ticket'))

@router.post('/import')
@limited
def upload(file:UploadFile,x_owner:str=Header()):
    from app.main import validate_uploaded_zip
    _,limits=validate_uploaded_zip(file)
    try:
        return prepare(x_owner,file.file,limits,staged=True)
    except BatchInspectionError as exc:
        raise HTTPException(422,str(exc)) from exc

@router.post('/{action}')
@limited
def operation(action:str, body:dict, x_owner:str=Header()):
    with access(x_owner,body.get('id'),action not in ('confirm','discard')) as s:
        if action=='confirm':
            activate(s)
        elif action in ('discard','close'):
            with lock:discard(s)
            return {}
        elif action=='resolve':
            require(body.get('revision')==s.revision,'Recarregue a análise.',409)
            group=body.get('group')
            require(isinstance(group,str))
            ref=next((r for r in s.unresolved().get(group,[]) if r['id']==body.get('ref')),None)
            require(ref)
            for other in s.unresolved()[group]:
                if other['id']!=ref['id']:s.index.pop(other['id'],None)
            s.selected[group]=ref
            metadata=s.data['metadata']
            metadata['nfesUnicas']=len(s.notes())
            metadata['status'][ref['status']]+=1
            s.revision+=1
        elif action in ('query','export'):
            try:
                result=query(s,body,action=='export')
            except (KeyError,TypeError,ValueError,AttributeError):
                raise HTTPException(422,'Configuração inválida.')
            if action=='export' and any(result['issues'].values()):
                require(body.get('confirmed') is True,'Confirme a exportação parcial.',409)
            return result
        elif action=='document':
            require(isinstance(body.get('ref'),str))
            return s.read(s.lookup(body['ref']))
        else:
            require(action=='status')
        return s.report()
