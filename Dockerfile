FROM node:lts as builder
WORKDIR /src
COPY package*.json ./
COPY tsconfig.json ./
COPY .npm* ./
RUN npm install
COPY . . 
RUN npm run build

# app
FROM node:lts
WORKDIR /opt/app
COPY --chown=node:node --from=builder /src/package* ./
COPY --chown=node:node --from=builder /src/.npm* ./
RUN npm install --omit=dev
COPY --chown=node:node --from=builder /src/dist ./
COPY --chown=node:node --from=builder /src/dist ./
COPY ./config ./config/

USER node
EXPOSE 8080