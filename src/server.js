const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;

// Rutas de archivos de datos
const dataDir = path.join(__dirname, '..', 'data');
const followersPath = path.join(dataDir, '1', 'insta-followers.json');
const followingPath = path.join(dataDir, '1', 'insta-following.json');
const sigoNoMeSiguenPath = path.join(dataDir, '2', 'sigo-no-me-siguen.json');
const meSiguenNoSigoPath = path.join(dataDir, '2', 'me-siguen-no-sigo.json');
const mutuosPath = path.join(dataDir, '2', 'mutuos.json');
const clasificadoPath = path.join(dataDir, '2', 'sigo-no-me-siguen-clasificado.json');

// Servir archivos estáticos del frontend
app.use(express.static(path.join(__dirname, '..', 'public')));

// Helper para leer JSON y responder
function serveJSONFile(filePath, res) {
    if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: `Archivo no encontrado en ${path.basename(filePath)}` });
    }
    fs.readFile(filePath, 'utf8', (err, data) => {
        if (err) {
            return res.status(500).json({ error: 'Error leyendo el archivo' });
        }
        try {
            res.json(JSON.parse(data));
        } catch (e) {
            res.status(500).json({ error: 'Error parseando el JSON' });
        }
    });
}

// API Endpoints
app.get('/api/followers', (req, res) => serveJSONFile(followersPath, res));
app.get('/api/following', (req, res) => serveJSONFile(followingPath, res));
app.get('/api/sigo-no-me-siguen', (req, res) => serveJSONFile(sigoNoMeSiguenPath, res));
app.get('/api/me-siguen-no-sigo', (req, res) => serveJSONFile(meSiguenNoSigoPath, res));
app.get('/api/mutuos', (req, res) => serveJSONFile(mutuosPath, res));
app.get('/api/clasificado', (req, res) => serveJSONFile(clasificadoPath, res));

// Servir index.html para cualquier otra ruta no capturada
app.get(/.*/, (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

app.listen(PORT, () => {
    console.log(`\n🚀 Servidor levantado con éxito!`);
    console.log(`🌍 Interfaz del Dashboard disponible en: http://localhost:${PORT}`);
    console.log(`--------------------------------------------------`);
});
