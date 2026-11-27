@echo off
echo Starting Smart Library...

echo Starting MongoDB...
start "MongoDB" cmd /c "mongod --dbpath C:\data\db"
timeout /t 3

echo Starting Express Backend...
cd backend
start "Backend API" cmd /c "npm run dev"
cd ..
timeout /t 3

echo Starting ML Service...
cd ml-service
start "ML Service" cmd /c "py -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload"
cd ..
timeout /t 3

echo Starting React Frontend...
cd frontend
start "Frontend UI" cmd /c "npm run dev"
cd ..

echo All services started! Check the separate console windows for logs.
