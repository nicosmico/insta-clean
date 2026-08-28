// Variables de estado
let followers = [];
let following = [];
let classified = [];
let consolidatedList = [];

// Elementos del DOM
const elements = {
    loading: document.getElementById('loading'),
    grid: document.getElementById('profiles-grid'),
    searchInput: document.getElementById('search-input'),
    clearSearch: document.getElementById('clear-search'),
    filterRelation: document.getElementById('filter-relation'),
    filterCategory: document.getElementById('filter-category'),
    resultsCount: document.getElementById('results-count'),
    btnRefresh: document.getElementById('btn-refresh'),
    btnTheme: document.getElementById('btn-theme'),
    
    // Stats
    statFollowing: document.getElementById('stat-following'),
    statFollowers: document.getElementById('stat-followers'),
    statMutuals: document.getElementById('stat-mutuals'),
    statNotFollowing: document.getElementById('stat-not-following')
};

// Inicialización al cargar la página
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    fetchData();
    setupEventListeners();
});

// Registrar eventos
function setupEventListeners() {
    elements.btnRefresh.addEventListener('click', fetchData);
    elements.btnTheme.addEventListener('click', toggleTheme);
    elements.searchInput.addEventListener('input', handleSearchInput);
    elements.clearSearch.addEventListener('click', clearSearch);
    elements.filterRelation.addEventListener('change', filterAndRender);
    elements.filterCategory.addEventListener('change', filterAndRender);
}

// Cargar archivos JSON desde el Backend
async function fetchData() {
    showLoading(true);
    try {
        // Ejecutar llamadas en paralelo
        const [resFollowers, resFollowing, resClassified] = await Promise.allSettled([
            fetch('/api/followers').then(r => r.ok ? r.json() : []),
            fetch('/api/following').then(r => r.ok ? r.json() : []),
            fetch('/api/clasificado').then(r => r.ok ? r.json() : [])
        ]);

        followers = resFollowers.status === 'fulfilled' ? resFollowers.value : [];
        following = resFollowing.status === 'fulfilled' ? resFollowing.value : [];
        classified = resClassified.status === 'fulfilled' ? resClassified.value : [];

        consolidateData();
        updateStats();
        filterAndRender();
    } catch (e) {
        console.error('Error cargando los datos:', e);
        elements.grid.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-triangle-exclamation"></i>
                <h4>Error al cargar datos</h4>
                <p>Ocurrió un error al intentar cargar los perfiles de Instagram. Asegúrate de que el servidor esté corriendo.</p>
            </div>
        `;
    } finally {
        showLoading(false);
    }
}

// Unificar los conjuntos de datos en una única lista
function consolidateData() {
    const userMap = new Map();

    // Helper de normalización
    function normalizeUsername(username) {
        if (!username) return '';
        let cleaned = username.split('·')[0];
        cleaned = cleaned.replace(/Verificado$/, '');
        return cleaned.trim().toLowerCase();
    }

    // 1. Procesar a quienes sigo
    following.forEach(user => {
        if (!user || !user.username) return;
        const cleanUsername = normalizeUsername(user.username);
        userMap.set(cleanUsername, {
            photo: user.photo,
            username: cleanUsername,
            name: user.name || '',
            lo_sigo: true,
            me_sigue: false,
            mutuo: false,
            categoria: 'sin_clasificar'
        });
    });

    // 2. Procesar quienes me siguen
    followers.forEach(user => {
        if (!user || !user.username) return;
        const cleanUsername = normalizeUsername(user.username);
        if (userMap.has(cleanUsername)) {
            const existing = userMap.get(cleanUsername);
            existing.me_sigue = true;
            existing.mutuo = true;
        } else {
            userMap.set(cleanUsername, {
                photo: user.photo,
                username: cleanUsername,
                name: user.name || '',
                lo_sigo: false,
                me_sigue: true,
                mutuo: false,
                categoria: 'sin_clasificar'
            });
        }
    });

    // 3. Cruzar con la clasificación por IA (si existe)
    classified.forEach(c => {
        if (!c || !c.username) return;
        const cleanUsername = normalizeUsername(c.username);
        if (userMap.has(cleanUsername)) {
            userMap.get(cleanUsername).categoria = c.categoria;
        }
    });

    consolidatedList = Array.from(userMap.values());
}

// Actualizar contadores del Dashboard
function updateStats() {
    const totalFollowing = consolidatedList.filter(u => u.lo_sigo).length;
    const totalFollowers = consolidatedList.filter(u => u.me_sigue).length;
    const totalMutuals = consolidatedList.filter(u => u.mutuo).length;
    const totalNotFollowing = consolidatedList.filter(u => u.lo_sigo && !u.me_sigue).length;

    animateCounter(elements.statFollowing, totalFollowing);
    animateCounter(elements.statFollowers, totalFollowers);
    animateCounter(elements.statMutuals, totalMutuals);
    animateCounter(elements.statNotFollowing, totalNotFollowing);
}

// Animación de los contadores
function animateCounter(element, targetValue) {
    let start = 0;
    const duration = 800; // ms
    const stepTime = Math.abs(Math.floor(duration / targetValue));
    
    if (targetValue === 0) {
        element.textContent = '0';
        return;
    }
    
    const timer = setInterval(() => {
        start += Math.ceil(targetValue / 40);
        if (start >= targetValue) {
            element.textContent = targetValue;
            clearInterval(timer);
        } else {
            element.textContent = start;
        }
    }, 15);
}

// Manejar lógica de búsqueda y visibilidad de botón "limpiar"
function handleSearchInput() {
    const value = elements.searchInput.value.trim();
    elements.clearSearch.style.display = value ? 'block' : 'none';
    filterAndRender();
}

// Limpiar barra de búsqueda
function clearSearch() {
    elements.searchInput.value = '';
    elements.clearSearch.style.display = 'none';
    filterAndRender();
}

// Filtrar la lista y renderizar tarjetas
function filterAndRender() {
    const query = elements.searchInput.value.toLowerCase().trim();
    const relationFilter = elements.filterRelation.value;
    const categoryFilter = elements.filterCategory.value;

    const filtered = consolidatedList.filter(user => {
        // Filtro de búsqueda
        const matchesQuery = user.username.toLowerCase().includes(query) || 
                             user.name.toLowerCase().includes(query);

        // Filtro de relación
        let matchesRelation = true;
        if (relationFilter === 'sigo-no-siguen') {
            matchesRelation = user.lo_sigo && !user.me_sigue;
        } else if (relationFilter === 'siguen-no-sigo') {
            matchesRelation = user.me_sigue && !user.lo_sigo;
        } else if (relationFilter === 'mutual') {
            matchesRelation = user.mutuo;
        }

        // Filtro de categoría
        let matchesCategory = true;
        if (categoryFilter !== 'all') {
            matchesCategory = user.categoria === categoryFilter;
        }

        return matchesQuery && matchesRelation && matchesCategory;
    });

    renderGrid(filtered);
}

// Renderizar las tarjetas en la cuadrícula
function renderGrid(usersToRender) {
    elements.grid.innerHTML = '';
    elements.resultsCount.textContent = `Mostrando ${usersToRender.length} cuenta${usersToRender.length !== 1 ? 's' : ''}`;

    if (usersToRender.length === 0) {
        elements.grid.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-users-slash"></i>
                <h4>No se encontraron perfiles</h4>
                <p>Prueba ajustando los filtros o la palabra de búsqueda.</p>
            </div>
        `;
        return;
    }

    usersToRender.forEach(user => {
        const card = document.createElement('div');
        card.className = 'profile-card';

        // Determinar categoría bonita
        const categoryLabels = {
            persona_real: 'Persona Real',
            creador: 'Creador',
            marca: 'Marca',
            emprendimiento_pyme: 'Pyme / Tienda',
            memes: 'Memes / Confesiones',
            noticias: 'Noticias / Radio',
            institucion_organizacion: 'Institución',
            inactiva_spam: 'Inactiva / Spam',
            sin_clasificar: 'Sin Clasificar'
        };
        const categoryLabel = categoryLabels[user.categoria] || 'Sin Clasificar';

        // Generar iniciales en caso de fallo de imagen (fallback)
        const initials = user.username.substring(0, 2).toUpperCase();

        card.innerHTML = `
            <div class="profile-avatar-container">
                ${user.photo && !user.photo.includes('profile-pic-null') ? 
                    `<img class="profile-avatar" src="/api/image-proxy?url=${encodeURIComponent(user.photo)}" alt="${user.username}" onerror="handleImageError(this, '${initials}')">` :
                    `<div class="avatar-fallback">${initials}</div>`
                }
            </div>
            <h4 class="profile-username" title="${user.username}">${user.username}</h4>
            <p class="profile-name" title="${user.name}">${user.name || '<i>Sin nombre visible</i>'}</p>
            
            <div class="profile-badges">
                <!-- Badge de Relación -->
                ${user.mutuo ? `<span class="badge badge-rel-mutuo">Mutuo</span>` : ''}
                ${user.lo_sigo && !user.me_sigue ? `<span class="badge badge-rel-sigo">No te Sigue</span>` : ''}
                ${user.me_sigue && !user.lo_sigo ? `<span class="badge badge-rel-me-sigue">No lo Sigues</span>` : ''}
                
                <!-- Badge de Categoría -->
                <span class="badge badge-cat-${user.categoria}">${categoryLabel}</span>
            </div>
            
            <a href="https://instagram.com/${user.username}" target="_blank" class="profile-link">
                <i class="fa-brands fa-instagram"></i> Ver Perfil
            </a>
        `;
        elements.grid.appendChild(card);
    });
}

// Fallback cuando la CDN de la imagen falla (URL expirada)
window.handleImageError = function(imgElement, initials) {
    const parent = imgElement.parentNode;
    if (parent) {
        parent.innerHTML = `<div class="avatar-fallback">${initials}</div>`;
    }
};

// Mostrar / Ocultar loading
function showLoading(show) {
    elements.loading.style.opacity = show ? '1' : '0';
    elements.loading.style.pointerEvents = show ? 'all' : 'none';
}

// Inicializar el Tema al cargar la página
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    if (savedTheme === 'light') {
        document.body.classList.add('light-theme');
        updateThemeIcon(true);
    } else {
        document.body.classList.remove('light-theme');
        updateThemeIcon(false);
    }
}

// Alternar el tema (oscuro/claro)
function toggleTheme() {
    const isLight = document.body.classList.toggle('light-theme');
    localStorage.setItem('theme', isLight ? 'light' : 'dark');
    updateThemeIcon(isLight);
}

// Actualizar el ícono de sol/luna en el botón
function updateThemeIcon(isLight) {
    const icon = elements.btnTheme.querySelector('i');
    if (icon) {
        if (isLight) {
            icon.className = 'fa-solid fa-moon';
            elements.btnTheme.title = 'Cambiar a Modo Oscuro';
        } else {
            icon.className = 'fa-solid fa-sun';
            elements.btnTheme.title = 'Cambiar a Modo Claro';
        }
    }
}
