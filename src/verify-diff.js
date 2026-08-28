const fs = require('fs');
const path = require('path');

// Rutas de archivos de entrada
const followersPath = path.join(__dirname, '..', 'data', '1', 'insta-followers.json');
const followingPath = path.join(__dirname, '..', 'data', '1', 'insta-following.json');

// Rutas de archivos de salida
const outSigoNoMeSiguenPath = path.join(__dirname, '..', 'data', '2', 'sigo-no-me-siguen.json');
const outMeSiguenNoSigoPath = path.join(__dirname, '..', 'data', '2', 'me-siguen-no-sigo.json');
const outMutuosPath = path.join(__dirname, '..', 'data', '2', 'mutuos.json');

function loadJSON(filePath) {
    try {
        return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch (e) {
        console.error(`Error cargando ${filePath}:`, e.message);
        process.exit(1);
    }
}

// 1. Cargar las 3 listas resultantes
const sigoNoMeSiguen = loadJSON(outSigoNoMeSiguenPath);
const meSiguenNoSigo = loadJSON(outMeSiguenNoSigoPath);
const mutuos = loadJSON(outMutuosPath);

// Obtener usernames únicos resultantes
const unionResulting = new Set([
    ...sigoNoMeSiguen.map(u => u.username.trim().toLowerCase()),
    ...meSiguenNoSigo.map(u => u.username.trim().toLowerCase()),
    ...mutuos.map(u => u.username.trim().toLowerCase())
]);

// 2. Cargar y normalizar las listas originales
const followers = loadJSON(followersPath);
const following = loadJSON(followingPath);

function normalizeUsername(username) {
    if (!username) return '';
    let cleaned = username.split('·')[0];
    cleaned = cleaned.replace(/Verificado$/, '');
    return cleaned.trim().toLowerCase();
}

// Obtener usernames únicos originales
const unionOriginals = new Set([
    ...followers.map(u => normalizeUsername(u.username)),
    ...following.map(u => normalizeUsername(u.username))
]);

console.log('--- VERIFICACIÓN MATEMÁTICA ---');
console.log(`1. Suma de las 3 listas resultantes (Unión):`);
console.log(`   - Sigo no me siguen: ${sigoNoMeSiguen.length}`);
console.log(`   - Me siguen no sigo: ${meSiguenNoSigo.length}`);
console.log(`   - Mutuos: ${mutuos.length}`);
console.log(`   - Total elementos únicos en resultados: ${unionResulting.size}`);

console.log(`\n2. Suma de followers y following originales (filtrado por únicos):`);
console.log(`   - Followers originales (leídos): ${followers.length}`);
console.log(`   - Following originales (leídos): ${following.length}`);
console.log(`   - Total elementos únicos originales: ${unionOriginals.size}`);

console.log('\n--- COMPARANDO CONJUNTOS ---');

// Comparar si ambos conjuntos coinciden exactamente
let match = true;
const discrepancies = [];

// Chequear que todo resultado esté en los originales
for (const username of unionResulting) {
    if (!unionOriginals.has(username)) {
        match = false;
        discrepancies.push(`En Resultados pero NO en Originales: ${username}`);
    }
}

// Chequear que todo original esté en los resultados
for (const username of unionOriginals) {
    if (!unionResulting.has(username)) {
        match = false;
        discrepancies.push(`En Originales pero NO en Resultados: ${username}`);
    }
}

if (match && unionResulting.size === unionOriginals.size) {
    console.log('✅ ¡ÉXITO! Ambos conjuntos coinciden a la perfección.');
    console.log(`   Total de usuarios únicos analizados: ${unionResulting.size}`);
} else {
    console.log('❌ ¡DISCREPANCIA ENCONTRADA!');
    console.log(`Diferencia de tamaño: Resultados (${unionResulting.size}) vs Originales (${unionOriginals.size})`);
    console.log('Discrepancias detalladas:', discrepancies.slice(0, 10));
}
console.log('-------------------------------');
