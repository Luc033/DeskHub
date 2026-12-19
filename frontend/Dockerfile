# frontend/Dockerfile
FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f

WORKDIR /app

# Copia os manifestos primeiro
COPY package.json package-lock.json ./

# Instala as dependências
COPY docker-dev.sh /usr/local/bin/docker-dev.sh
RUN sh /usr/local/bin/docker-dev.sh

# Copia o restante do código do frontend
COPY . .

# Expõe a porta padrão do Vite
EXPOSE 5173

ENTRYPOINT ["sh", "/usr/local/bin/docker-dev.sh"]
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
