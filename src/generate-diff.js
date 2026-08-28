const fs = require('fs');
const path = require('path');

// Configuración de rutas
const followersPath = path.join(__dirname, '..', 'data', '1', 'insta-followers.json');
const followingPath = path.join(__dirname, '..', 'data', '1', 'insta-following.json');
const outSigoNoMeSiguenPath = path.join(__dirname, '..', 'data', '2', 'sigo-no-me-siguen.json');
const outMeSiguenNoSigoPath = path.join(__dirname, '..', 'data', '2', 'me-siguen-no-sigo.json');
const outMutuosPath = path.join(__dirname, '..', 'data', '2', 'mutuos.json');

// Cargar y parsear JSON
function loadJSON(filePath) {
    try {
        const content = fs.readFileSync(filePath, 'utf8');
        return JSON.parse(content);
    } catch (error) {
        console.error(`Error al leer o parsear el archivo ${filePath}:`, error.message);
        process.exit(1);
    }
}

console.log('Cargando archivos...');
const followers = loadJSON(followersPath);
const following = loadJSON(followingPath);

// Normalizar nombres de usuario para la comparación
// (Elimina sufijos como "·Seguir", "·Siguiendo" y "Verificado" que quedan al scrapear)
function normalizeUsername(username) {
    if (!username) return '';
    // Separamos por el caracter '·' en caso de que exista (ej: "usuario·Seguir" -> "usuario")
    let cleaned = username.split('·')[0];
    // Removemos la palabra "Verificado" al final si existe (ej: "usuarioVerificado" -> "usuario")
    cleaned = cleaned.replace(/Verificado$/, '');
    return cleaned.trim().toLowerCase();
}

// Limpiar un objeto de usuario completo para que el output sea limpio
function cleanUserObject(user) {
    if (!user || !user.username) return null;
    return {
        ...user,
        username: normalizeUsername(user.username)
    };
}

// Eliminar usuarios duplicados por su nombre de usuario
function deduplicateUsers(users) {
    const seen = new Set();
    return users.filter(u => {
        if (!u || !u.username) return false;
        if (seen.has(u.username)) return false;
        seen.add(u.username);
        return true;
    });
}

// Crear listas limpias y deduplicadas
const followersClean = deduplicateUsers(followers.map(cleanUserObject).filter(Boolean));
const followingClean = deduplicateUsers(following.map(cleanUserObject).filter(Boolean));

// Crear Sets para búsquedas eficientes con los usernames limpios
const followerUsernames = new Set(followersClean.map(u => u.username));
const followingUsernames = new Set(followingClean.map(u => u.username));

// 1. Quienes sigo que no me siguen (están en following pero no en followers)
const sigoNoMeSiguen = followingClean.filter(u => !followerUsernames.has(u.username));

// 2. Quienes me siguen y no sigo (están en followers pero no en following)
const meSiguenNoSigo = followersClean.filter(u => !followingUsernames.has(u.username));

// 3. Seguidores mutuos (están en ambos conjuntos)
const mutuos = followersClean.filter(u => followingUsernames.has(u.username));

// Guardar resultados
try {
    fs.mkdirSync(path.dirname(outMutuosPath), { recursive: true });
    fs.writeFileSync(outSigoNoMeSiguenPath, JSON.stringify(sigoNoMeSiguen, null, 2), 'utf8');
    fs.writeFileSync(outMeSiguenNoSigoPath, JSON.stringify(meSiguenNoSigo, null, 2), 'utf8');
    fs.writeFileSync(outMutuosPath, JSON.stringify(mutuos, null, 2), 'utf8');
    
    console.log('\n¡Script ejecutado con éxito!');
    console.log('--------------------------------------------------');
    console.log(`Total de Seguidores (followers.json): ${followers.length}`);
    console.log(`Total de Seguidos (following.json): ${following.length}`);
    console.log('--------------------------------------------------');
    console.log(`-> A quienes sigo que no me siguen: ${sigoNoMeSiguen.length}`);
    console.log(`   Guardado en: ${path.relative(__dirname, outSigoNoMeSiguenPath)}`);
    console.log(`-> Quiénes me siguen y no sigo: ${meSiguenNoSigo.length}`);
    console.log(`   Guardado en: ${path.relative(__dirname, outMeSiguenNoSigoPath)}`);
    console.log(`-> Seguidores mutuos: ${mutuos.length}`);
    console.log(`   Guardado en: ${path.relative(__dirname, outMutuosPath)}`);
    console.log('--------------------------------------------------');
} catch (error) {
    console.error('Error al guardar los archivos de salida:', error.message);
}
