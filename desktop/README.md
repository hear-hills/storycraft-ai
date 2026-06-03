# StoryCraft AI Desktop Packaging

This desktop package wraps:

- Frontend static bundle from `frontend/dist`
- Backend executable from `backend/dist/storycraft-backend.exe`

## Build on Windows

1. Build frontend:
   - `cd frontend`
   - `npm install`
   - `npm run build`
2. Build backend exe:
   - `powershell -ExecutionPolicy Bypass -File scripts/build-backend-exe.ps1`
3. Build desktop installer:
   - `cd desktop`
   - `npm install`
   - `npm run pack:win`

Final installer output:

- `desktop/release/StoryCraftAI-Setup-<version>.exe`
