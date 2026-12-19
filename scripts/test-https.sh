#!/bin/sh
set -eu
umask 077
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
export HOME="$dir" TEST_KEY="$dir/leaf.key" TEST_CERT="$dir/leaf.crt"
openssl req -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -x509 -days 1 -subj /CN=TestRoot -keyout "$dir/ca.key" -out "$dir/ca.crt"
openssl req -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -subj /CN=localhost -keyout "$TEST_KEY" -out "$dir/leaf.csr"
echo 'subjectAltName=IP:127.0.0.1,DNS:localhost' > "$dir/san"
openssl x509 -req -days 1 -in "$dir/leaf.csr" -CA "$dir/ca.crt" -CAkey "$dir/ca.key" -CAcreateserial -extfile "$dir/san" -out "$TEST_CERT"
for db in "$dir/.pki/nssdb" "$dir/.local/share/pki/nssdb"; do
 mkdir -p "$db"
 certutil -N --empty-password -d sql:"$db"
 certutil -A -d sql:"$db" -n Test -t 'C,,' -i "$dir/ca.crt"
done
node --test tests/tls.test.js
