# Guía de Uso del Analizador de Instagram

Este proyecto te permite comparar listas de seguidores/seguidos de Instagram, validar matemáticamente los conjuntos de datos, y clasificar las cuentas resultantes usando Inteligencia Artificial (Gemini) en base a su perfil.

---

## 1. Configuración Inicial

Para clasificar cuentas con IA, necesitas configurar tu API Key de Gemini:

1. Obtén tu API Key gratuita en [Google AI Studio](https://aistudio.google.com/).
2. Crea un archivo llamado `.env` en la raíz del proyecto.
3. Agrega tu clave en el archivo:
   ```env
   GEMINI_API_KEY=tu_api_key_aqui
   ```

---

## 2. Estructura de Directorios

El flujo del proyecto está organizado de la siguiente manera:
* `data/1/`: Contiene los archivos originales scrapeados (`insta-followers.json`, `insta-following.json`).
* `data/2/`: Contiene todos los archivos generados y procesados.
* `src/`: Contiene el código fuente de los scripts.

---

## 3. Comandos de Ejecución

Ejecuta los siguientes comandos desde la terminal en la raíz del proyecto:

### Generar Diferencias (Diff)
Calcula quiénes no te siguen, a quiénes no sigues, y quiénes son seguidores mutuos. Limpia y normaliza los nombres de usuario automáticamente.
```bash
npm run diff
```
* **Salidas en `data/2/`:** `sigo-no-me-siguen.json`, `me-siguen-no-sigo.json`, y `mutuos.json`.

### Verificar Resultados (Matemática)
Valida que la unión de las tres listas de salida coincida exactamente con la unión de las dos listas de entrada originales.
```bash
npm run verify
```
* **Resultado esperado:** `✅ ¡ÉXITO! Ambos conjuntos coinciden a la perfección.`

### Clasificar por Categorías (IA)
Envía la lista de perfiles que sigues y no te siguen a Gemini para clasificarlos en categorías específicas.
```bash
npm run classify
```
* **Salidas en `data/2/`:**
  * `sigo-no-me-siguen-personas.json` (Cuentas personales comunes)
  * `sigo-no-me-siguen-creadores.json` (Músicos, devs, artistas, blogs de hobbies)
  * `sigo-no-me-siguen-marcas.json` (Empresas grandes, marcas multinacionales)
  * `sigo-no-me-siguen-pymes.json` (Locales comerciales locales, comida, pymes)
  * `sigo-no-me-siguen-memes.json` (Páginas de memes, humor, confesiones estudiantiles)
  * `sigo-no-me-siguen-noticias.json` (Portales informativos, diarios, radios)
  * `sigo-no-me-siguen-instituciones.json` (Municipios, universidades, ONGs)
  * `sigo-no-me-siguen-inactivas.json` (Cuentas abandonadas, bots, spam)
  * `sigo-no-me-siguen-clasificado.json` (Consolidado completo)
