FROM node:18-alpine

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm install --production

# Copy application files
COPY server.js .
COPY index.html .

# Expose port
EXPOSE 8080

# Start application
CMD ["node", "server.js"]
