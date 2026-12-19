"""Local metadata only. Never print paths, hashes, matches or secret values."""
import json
import re
import subprocess

SENSITIVE = re.compile(rb'(^|/)(\.env(\.(production|local|development|test))?|[^/]*\.(dump|bak|backup|key|pem|pfx|p12|age|identity)|[^/]*(backup|export)[^/]*\.(zip|json|sql))$', re.I)


def git(*args):
    return subprocess.check_output(['git', *args], stderr=subprocess.DEVNULL)


def audit():
    if git('rev-parse', '--is-shallow-repository').strip() != b'false':
        raise SystemExit('Clone incompleto. Verificação histórica indisponível.')
    refs = git('for-each-ref', '--format=%(refname)', 'refs/heads', 'refs/remotes', 'refs/tags').splitlines()
    affected = sum(any(SENSITIVE.search(p) for p in git('ls-tree', '-rz', '--name-only', ref.decode()).split(b'\0')) for ref in refs)
    paths = git('log', '--all', '--format=', '--name-only', '-z').split(b'\0')
    return dict(localRefs=len(refs), affectedTips=affected,
                historicalPaths=len({p for p in paths if SENSITIVE.search(p)}))


if __name__ == '__main__':
    print(json.dumps(audit()))
