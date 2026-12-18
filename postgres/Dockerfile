FROM postgres:16-alpine3.25@sha256:e7642ac3e515e24afb33f63eb6a21f3326e4c0ae6110129f5ef206ee48502c93
# O entrypoint oficial usa apenas "exec gosu postgres ...".
# Use o su-exec nativo do Alpine para essa troca de usuário.
RUN apk upgrade --no-cache \
    && apk add --no-cache su-exec \
    && test -x /sbin/su-exec \
    && rm /usr/local/bin/gosu
RUN ln -s /sbin/su-exec /usr/local/bin/gosu \
    && gosu postgres id -u | grep -qx "$(id -u postgres)"
