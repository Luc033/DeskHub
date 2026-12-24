# Run from worktree root. No host ports, external network or existing volumes.
$ErrorActionPreference='Stop'
$env:JWT_SECRET=[guid]::NewGuid().ToString('N')
$env:ENCRYPTION_KEY=[guid]::NewGuid().ToString('N')+[guid]::NewGuid().ToString('N')
$env:POSTGRES_PASSWORD=[guid]::NewGuid().ToString('N')
$env:DATABASE_URL="postgresql://postgres:$($env:POSTGRES_PASSWORD)@127.0.0.1:5432/rollback311_test"
$image='deskhub-backend:3.10.0-8fbd044'
$base=New-Item -ItemType Directory -Path ("report/311/base-"+[guid]::NewGuid().ToString('N'))
git archive --format=tar -o "$base/source.tar" 8fbd044 nfe-analyzer/app
if ($LASTEXITCODE){throw 'archive'}
tar -xf "$base/source.tar" -C $base
if ($LASTEXITCODE){throw 'base'}
$volume="dh311-restore-"+[guid]::NewGuid().ToString('N')
docker volume create --label purpose=dh311-synthetic $volume
if($LASTEXITCODE){throw 'volume'}
$pg=docker run -v "${volume}:/snapshot" -d --rm --network none --add-host backend:127.0.0.1 --tmpfs /var/lib/postgresql/data -e POSTGRES_PASSWORD -e POSTGRES_DB=rollback311_test postgres:16-alpine postgres
if ($LASTEXITCODE){throw 'db'}
try {
 for ($i=0;$i -lt 45;$i++){
   docker exec $pg pg_isready -q -h 127.0.0.1 -U postgres
   if(!$LASTEXITCODE){break}
   Start-Sleep -Seconds 1
 }
 if ($LASTEXITCODE){throw 'postgres'}
 $net=@('--network',"container:$pg")
 $shared=@('run','--rm')+$net+@('--tmpfs','/tmp','-e','DATABASE_URL','-v',"$PWD/backend/tests/rollback311.cjs:/app/rollback311.cjs:ro")
 docker @shared $image node node_modules/prisma/build/index.js migrate deploy | Select-Object -Last 1
 if($LASTEXITCODE){throw 'migration'}
 foreach($step in @('seed','upgrade','rollback','reopen')){
   if($step -eq 'rollback'){
     docker exec $pg chown postgres:postgres /snapshot
     if($LASTEXITCODE){throw 'ownership'}
     docker exec -u postgres $pg pg_basebackup -U postgres -D /snapshot/data -X stream --manifest-checksums=SHA256
     if($LASTEXITCODE){throw 'backup'}
     docker exec -u postgres $pg pg_verifybackup /snapshot/data
     if($LASTEXITCODE){throw 'verify'}
     docker stop $pg | Out-Null
     if($LASTEXITCODE){throw 'stop test db'}
     $pg=docker run -d --rm --network none --add-host backend:127.0.0.1 -v "${volume}:/var/lib/postgresql/data" -e PGDATA=/var/lib/postgresql/data/data postgres:16-alpine
     if($LASTEXITCODE){throw 'restore'}
     for($i=0;$i -lt 45;$i++){
       docker exec $pg pg_isready -q -h 127.0.0.1 -U postgres
       if(!$LASTEXITCODE){break}
       Start-Sleep -Seconds 1
     }
     if($LASTEXITCODE){throw 'recovery'}
     $net=@('--network',"container:$pg")
     $shared[3]="container:$pg"
     Write-Output 'Recovered on a new PostgreSQL process from verified physical copy'
   }
   $source=@()
   $front=@()
   $svc="$base/nfe-analyzer/app"
   if($step -in @('upgrade','reopen')){
     $source=@('-v',"$PWD/backend/src:/app/src:ro")
     $front=@('-v',"$PWD/frontend/dist:/usr/share/nginx/html:ro")
     $svc="$PWD/nfe-analyzer/app"
   }
   $running=@()
   try {
     $nf=docker run -d --rm @net --read-only --tmpfs /tmp -v "$($svc):/app/app:ro" deskhub-nfe-analyzer:3.5.7
     if($LASTEXITCODE){throw 'analyzer'}
     $running+=$nf
     $api=docker run -d --rm @net @source -e DATABASE_URL -e JWT_SECRET -e ENCRYPTION_KEY -e PORT=3333 -e NFE_ANALYZER_URL=http://127.0.0.1:8000 $image node src/server.js
     if($LASTEXITCODE){throw 'api'}
     $running+=$api
     $ui=docker run -d --rm @net @front deskhub-frontend:3.10.0-8fbd044
     if($LASTEXITCODE){throw 'frontend'}
     $running+=$ui
     docker exec $api node -e "const wait=ms=>new Promise(r=>setTimeout(r,ms)); (async()=>{for(const url of ['8000/health','5173/','5173/api/health']){let ok=false; for(let i=0;i<40;i++){try{const r=await fetch('http://127.0.0.1:'+url);const t=await r.text();if(url.endsWith('/') && !t.includes('assets/'))throw Error('static');if(r.ok && t.length && (!url.endsWith('api/health') || JSON.parse(t).status==='OK')){ok=true;break}}catch{} await wait(500)}if(!ok)throw Error(url);console.log(url,'OK')}})()"
     if($LASTEXITCODE){throw "services $step"}
     docker @shared @source $image node rollback311.cjs $step
     if($LASTEXITCODE){throw $step}
   } finally {foreach($id in $running){docker stop $id | Out-Null}}
 }
} finally {if($pg){docker stop $pg | Out-Null}}
