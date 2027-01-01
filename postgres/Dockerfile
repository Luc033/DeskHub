FROM postgres:19-alpine3.25@sha256:6b82e2d3451fb17269ec8993e3aaad8e02f8d729c8c207a0a3cb83a3e938b6b8
# O entrypoint oficial usa apenas "exec gosu postgres ...".
# Use o su-exec nativo do Alpine para essa troca de usuário.
RUN apk upgrade --no-cache \
    && apk add --no-cache su-exec \
    && test -x /sbin/su-exec \
    && rm /usr/local/bin/gosu
RUN ln -s /sbin/su-exec /usr/local/bin/gosu \
    && gosu postgres id -u | grep -qx "$(id -u postgres)"
