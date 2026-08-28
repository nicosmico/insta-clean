import { Component, signal, computed, inject, PLATFORM_ID, OnInit } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

interface InstagramUser {
  photo: string;
  username: string;
  name: string;
  lo_sigo: boolean;
  me_sigue: boolean;
  mutuo: boolean;
  categoria: string;
}

@Component({
  imports: [],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App implements OnInit {
  private readonly platformId = inject(PLATFORM_ID);

  followers = signal<any[]>([]);
  following = signal<any[]>([]);
  classified = signal<any[]>([]);
  consolidatedList = signal<InstagramUser[]>([]);
  loading = signal<boolean>(false);
  
  searchQuery = signal<string>('');
  relationFilter = signal<string>('all');
  categoryFilter = signal<string>('all');
  isLightTheme = signal<boolean>(false);

  // Stats reactivos calculados dinámicamente
  statFollowing = computed(() => this.consolidatedList().filter(u => u.lo_sigo).length);
  statFollowers = computed(() => this.consolidatedList().filter(u => u.me_sigue).length);
  statMutuals = computed(() => this.consolidatedList().filter(u => u.mutuo).length);
  statNotFollowing = computed(() => this.consolidatedList().filter(u => u.lo_sigo && !u.me_sigue).length);

  // Listado filtrado reactivo
  filteredList = computed(() => {
    const query = this.searchQuery().toLowerCase().trim();
    const relation = this.relationFilter();
    const category = this.categoryFilter();

    return this.consolidatedList().filter(user => {
      const matchesQuery = user.username.toLowerCase().includes(query) || 
                           user.name.toLowerCase().includes(query);

      let matchesRelation = true;
      if (relation === 'sigo-no-siguen') {
        matchesRelation = user.lo_sigo && !user.me_sigue;
      } else if (relation === 'siguen-no-sigo') {
        matchesRelation = user.me_sigue && !user.lo_sigo;
      } else if (relation === 'mutual') {
        matchesRelation = user.mutuo;
      }

      let matchesCategory = true;
      if (category !== 'all') {
        matchesCategory = user.categoria === category;
      }

      return matchesQuery && matchesRelation && matchesCategory;
    });
  });

  // Mapeo de categorías
  categoryLabels: Record<string, string> = {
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

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.initTheme();
      this.fetchData();
    }
  }

  async fetchData() {
    this.loading.set(true);
    try {
      const [resFollowers, resFollowing, resClassified] = await Promise.allSettled([
        fetch('/api/followers').then(r => r.ok ? r.json() : []),
        fetch('/api/following').then(r => r.ok ? r.json() : []),
        fetch('/api/clasificado').then(r => r.ok ? r.json() : [])
      ]);

      const followersVal = resFollowers.status === 'fulfilled' ? resFollowers.value : [];
      const followingVal = resFollowing.status === 'fulfilled' ? resFollowing.value : [];
      const classifiedVal = resClassified.status === 'fulfilled' ? resClassified.value : [];

      this.followers.set(followersVal);
      this.following.set(followingVal);
      this.classified.set(classifiedVal);

      this.consolidateData();
    } catch (e) {
      console.error('Error cargando los datos:', e);
    } finally {
      this.loading.set(false);
    }
  }

  consolidateData() {
    const userMap = new Map<string, InstagramUser>();

    const normalizeUsername = (username: string) => {
      if (!username) return '';
      let cleaned = username.split('·')[0];
      cleaned = cleaned.replace(/Verificado$/, '');
      return cleaned.trim().toLowerCase();
    };

    this.following().forEach(user => {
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

    this.followers().forEach(user => {
      if (!user || !user.username) return;
      const cleanUsername = normalizeUsername(user.username);
      if (userMap.has(cleanUsername)) {
        const existing = userMap.get(cleanUsername)!;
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

    this.classified().forEach(c => {
      if (!c || !c.username) return;
      const cleanUsername = normalizeUsername(c.username);
      if (userMap.has(cleanUsername)) {
        userMap.get(cleanUsername)!.categoria = c.categoria;
      }
    });

    this.consolidatedList.set(Array.from(userMap.values()));
  }

  // --- Temas ---
  initTheme() {
    if (!isPlatformBrowser(this.platformId)) return;
    const savedTheme = localStorage.getItem('theme') || 'dark';
    const isLight = savedTheme === 'light';
    this.isLightTheme.set(isLight);
    this.applyTheme(isLight);
  }

  toggleTheme() {
    const nextLight = !this.isLightTheme();
    this.isLightTheme.set(nextLight);
    localStorage.setItem('theme', nextLight ? 'light' : 'dark');
    this.applyTheme(nextLight);
  }

  applyTheme(isLight: boolean) {
    if (!isPlatformBrowser(this.platformId)) return;
    if (isLight) {
      document.body.classList.add('light-theme');
    } else {
      document.body.classList.remove('light-theme');
    }
  }

  // --- Helpers Auxiliares ---
  getInitials(username: string): string {
    return username.substring(0, 2).toUpperCase();
  }

  handleImageError(event: Event, initials: string) {
    const img = event.target as HTMLImageElement;
    const parent = img.parentNode as HTMLElement;
    if (parent) {
      parent.innerHTML = `<div class="avatar-fallback">${initials}</div>`;
    }
  }

  encodeUrl(url: string): string {
    return encodeURIComponent(url);
  }

  clearSearch() {
    this.searchQuery.set('');
  }
}
