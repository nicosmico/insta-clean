require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { GoogleGenerativeAI } = require('@google/generative-ai');

// Configuración de rutas
const inputPath = path.join(__dirname, '..', 'data', '2', 'sigo-no-me-siguen.json');
const outPersonasPath = path.join(__dirname, '..', 'data', '2', 'sigo-no-me-siguen-personas.json');
const outCreadoresPath = path.join(__dirname, '..', 'data', '2', 'sigo-no-me-siguen-creadores.json');
const outMarcasPath = path.join(__dirname, '..', 'data', '2', 'sigo-no-me-siguen-marcas.json');
const outPymesPath = path.join(__dirname, '..', 'data', '2', 'sigo-no-me-siguen-pymes.json');
const outMemesPath = path.join(__dirname, '..', 'data', '2', 'sigo-no-me-siguen-memes.json');
const outNoticiasPath = path.join(__dirname, '..', 'data', '2', 'sigo-no-me-siguen-noticias.json');
const outInstitucionesPath = path.join(__dirname, '..', 'data', '2', 'sigo-no-me-siguen-instituciones.json');
const outInactivasPath = path.join(__dirname, '..', 'data', '2', 'sigo-no-me-siguen-inactivas.json');
const outConsolidadoPath = path.join(__dirname, '..', 'data', '2', 'sigo-no-me-siguen-clasificado.json');

// Verificar API Key
const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
    console.error('❌ ERROR: No se encontró la variable de entorno GEMINI_API_KEY.');
    console.error('Por favor, crea un archivo .env en la raíz del proyecto con la clave:');
    console.error('GEMINI_API_KEY=tu_api_key_aqui');
    console.error('\nO ejecútalo como: GEMINI_API_KEY=tu_key node src/classify-users.js\n');
    process.exit(1);
}

// Inicializar SDK de Gemini
const genAI = new GoogleGenerativeAI(apiKey);
const model = genAI.getGenerativeModel({ model: 'gemini-3.6-flash' });

// Cargar archivo
if (!fs.existsSync(inputPath)) {
    console.error(`❌ ERROR: No se encontró el archivo de entrada en ${inputPath}.`);
    console.error('Asegúrate de ejecutar primero: npm run diff');
    process.exit(1);
}

const users = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
console.log(`Leídos ${users.length} usuarios a clasificar...`);

// Helper para pausar entre llamadas
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function classifyBatch(batch) {
    const prompt = `
Eres un asistente experto en analizar y categorizar perfiles de Instagram basándote únicamente en su nombre de usuario (username) y su nombre visible (name).
Tu tarea es clasificar cada perfil de la siguiente lista en una de estas 8 categorías específicas:

1. "persona_real": Cuentas de personas reales (perfiles personales, amigos, familiares, perfiles privados, cuentas personales normales). Ejemplos: "anita.a2726" (Anita Estay), "javiera.yb" (Javiera Yañez).
2. "creador": Cuentas públicas de personas individuales que crean contenido específico (música, desarrollo de software/web, diseño de muebles, arte, fotografía, blogs de pasatiempos, blogs de viajes o profesionales independientes que crean marca personal). Ejemplos: "rolemodel" (tucker pillsbury), "picandocodigoyt" (Consejos y Programación), "ging.pf" (preparador físico).
3. "marca": Cuentas de grandes empresas corporativas o marcas multinacionales reconocidas.
4. "emprendimiento_pyme": Cuentas de locales comerciales pequeños, tiendas online locales, marcas de productos locales, o servicios de tu zona (cafeterías locales, restobares, cabañas, campings, barberías locales, salones de belleza, comida a domicilio). Ejemplos: "desolgourmet", "camping_buenapaz", "takesmolina".
5. "memes": Cuentas dedicadas al humor, memes, posting general o páginas comunitarias/foros de chismes de universidad o escuela. Ejemplos: "profepauposting_" (spam de memes), "dantescomedia", "confesiones.ucm", "confesionesucmcurico".
6. "noticias": Portales de noticias informativos, diarios de comunas/regiones, o emisoras de radio local.
7. "institucion_organizacion": Cuentas oficiales de municipalidades, federaciones universitarias, universidades, organizaciones gubernamentales o corporaciones sin fines de lucro. Ejemplos: "corpoculturamolina" (Corporación Municipal de Cultura), "feucm.talca" (Federación de Estudiantes UCM).
8. "inactiva_spam": Cuentas abandonadas, bots, cuentas de spam o perfiles con nombres genéricos temporales que no indican uso real. Ejemplos: "yanoexiste3512", "usuario.3344.33.44".

Debes responder ÚNICAMENTE con un objeto JSON válido con la siguiente estructura, sin bloques de código Markdown (\`\`\`) ni textos adicionales:
{
  "categorias": [
    {
      "username": "nombre_de_usuario_original",
      "categoria": "persona_real" | "creador" | "marca" | "emprendimiento_pyme" | "memes" | "noticias" | "institucion_organizacion" | "inactiva_spam"
    }
  ]
}

Lista a clasificar:
${JSON.stringify(batch.map(u => ({ username: u.username, name: u.name })), null, 2)}
`;

    const maxRetries = 3;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            const result = await model.generateContent({
                contents: [{ role: 'user', parts: [{ text: prompt }] }],
                generationConfig: {
                    responseMimeType: 'application/json',
                }
            });

            const responseText = result.response.text();
            const parsed = JSON.parse(responseText);
            return parsed.categorias || [];
        } catch (error) {
            console.error(`⚠️ Error procesando lote (Intento ${attempt}/${maxRetries}):`, error.message);
            
            if (attempt < maxRetries) {
                // Detectar si es un error de cuota/tasa de límite (429) para esperar los 45s requeridos
                const isRateLimit = error.message.includes('429') || 
                                    error.message.toLowerCase().includes('quota') || 
                                    error.message.toLowerCase().includes('too many requests');
                                    
                const backoffTime = isRateLimit ? 45000 : (attempt * 5000); // 45s para cuota, 5s/10s para otros errores
                console.log(`Esperando ${backoffTime / 1000} segundos antes de reintentar...`);
                await sleep(backoffTime);
            } else {
                console.error('❌ Se alcanzaron los límites de reintentos para este lote.');
                return [];
            }
        }
    }
}

async function start() {
    const batchSize = 50;
    const classifiedResults = [];
    
    console.log(`Iniciando clasificación en lotes de ${batchSize}...`);
    
    for (let i = 0; i < users.length; i += batchSize) {
        const batch = users.slice(i, i + batchSize);
        console.log(`Procesando lote ${Math.floor(i / batchSize) + 1}/${Math.ceil(users.length / batchSize)}...`);
        
        const classifications = await classifyBatch(batch);
        
        // Mapear clasificaciones de vuelta a los originales
        for (const user of batch) {
            const match = classifications.find(c => c.username.toLowerCase() === user.username.toLowerCase());
            classifiedResults.push({
                ...user,
                categoria: match ? match.categoria : 'persona_real' // fallback por defecto
            });
        }
        
        // Espera de 12 segundos entre lotes para evitar límites de tasa de la API gratuita
        if (i + batchSize < users.length) {
            console.log('Esperando 12 segundos antes del siguiente lote...');
            await sleep(12000);
        }
    }
    
    // Separar en categorías
    const personas = classifiedResults.filter(u => u.categoria === 'persona_real');
    const creadores = classifiedResults.filter(u => u.categoria === 'creador');
    const marcas = classifiedResults.filter(u => u.categoria === 'marca');
    const pymes = classifiedResults.filter(u => u.categoria === 'emprendimiento_pyme');
    const memes = classifiedResults.filter(u => u.categoria === 'memes');
    const noticias = classifiedResults.filter(u => u.categoria === 'noticias');
    const instituciones = classifiedResults.filter(u => u.categoria === 'institucion_organizacion');
    const inactivas = classifiedResults.filter(u => u.categoria === 'inactiva_spam');
    
    // Guardar archivos
    try {
        fs.writeFileSync(outPersonasPath, JSON.stringify(personas, null, 2), 'utf8');
        fs.writeFileSync(outCreadoresPath, JSON.stringify(creadores, null, 2), 'utf8');
        fs.writeFileSync(outMarcasPath, JSON.stringify(marcas, null, 2), 'utf8');
        fs.writeFileSync(outPymesPath, JSON.stringify(pymes, null, 2), 'utf8');
        fs.writeFileSync(outMemesPath, JSON.stringify(memes, null, 2), 'utf8');
        fs.writeFileSync(outNoticiasPath, JSON.stringify(noticias, null, 2), 'utf8');
        fs.writeFileSync(outInstitucionesPath, JSON.stringify(instituciones, null, 2), 'utf8');
        fs.writeFileSync(outInactivasPath, JSON.stringify(inactivas, null, 2), 'utf8');
        fs.writeFileSync(outConsolidadoPath, JSON.stringify(classifiedResults, null, 2), 'utf8');
        
        console.log('\n¡Clasificación completada con éxito!');
        console.log('--------------------------------------------------');
        console.log(`Total clasificados: ${classifiedResults.length}`);
        console.log(`-> Personas Reales: ${personas.length} guardadas en sigo-no-me-siguen-personas.json`);
        console.log(`-> Creadores: ${creadores.length} guardadas en sigo-no-me-siguen-creadores.json`);
        console.log(`-> Marcas: ${marcas.length} guardadas en sigo-no-me-siguen-marcas.json`);
        console.log(`-> Emprendimientos/Pymes: ${pymes.length} guardadas en sigo-no-me-siguen-pymes.json`);
        console.log(`-> Memes/Confesiones: ${memes.length} guardadas en sigo-no-me-siguen-memes.json`);
        console.log(`-> Noticias/Radios: ${noticias.length} guardadas en sigo-no-me-siguen-noticias.json`);
        console.log(`-> Instituciones/Universidades: ${instituciones.length} guardadas en sigo-no-me-siguen-instituciones.json`);
        console.log(`-> Inactivas/Spam/Bots: ${inactivas.length} guardadas en sigo-no-me-siguen-inactivas.json`);
        console.log(`-> Consolidado completo: guardado en sigo-no-me-siguen-clasificado.json`);
        console.log('--------------------------------------------------');
    } catch (e) {
        console.error('Error guardando los resultados clasificados:', e.message);
    }
}

start();
