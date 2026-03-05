FROM autoclipbeta-backend:latest

WORKDIR /app

# Install dependencies
RUN rm -rf /app/*
COPY package*.json ./
RUN npm install

# Copy source
COPY . .

# Build TypeScript  
RUN npm run build

CMD ["node", "dist/index.js"]
