#!/bin/bash
echo "📦 Installing server dependencies..."
npm install --silent

echo "📦 Installing client dependencies..."
cd client && npm install --silent && cd ..

echo "🚀 Starting HR Pro System..."
node server/index.js &
SERVER_PID=$!

cd client
npm run dev &
CLIENT_PID=$!

wait $SERVER_PID $CLIENT_PID
