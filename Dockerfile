FROM node:25-alpine

WORKDIR /app

COPY package*.json ./
RUN npm i

# aequitas' built dist/, passed in by docker-compose as a named build context.
COPY --from=aequitas . /aequitas/dist
ENV AEQUITAS_DIST=/aequitas/dist

COPY . .
RUN npm run build

EXPOSE 3000

CMD ["npm", "start"]
