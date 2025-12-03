import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';
import type {
  User,
  Music,
  Playlist,
  ListUsersResponse,
  ListMusicsResponse,
  ListPlaylistsResponse
} from './types.ts';

// Métricas customizadas
const errorRate = new Rate('errors');

// Configuração do teste
export const options = {
  stages: [
    { duration: '30s', target: 50 },   // Ramp up para 50 usuários em 30s
    { duration: '1m', target: 50 },    // Mantém 50 usuários por 1 minuto
    { duration: '30s', target: 200 },  // Ramp up para 200 usuários em 30s
    { duration: '2m', target: 200 },   // Mantém 200 usuários por 2 minutos
    { duration: '30s', target: 500 },  // Ramp up para 500 usuários em 30s
    { duration: '2m', target: 500 },   // Mantém 500 usuários por 2 minutos (pico)
    { duration: '30s', target: 0 },    // Ramp down para 0
  ],
  thresholds: {
    http_req_duration: ['p(95)<1000', 'p(99)<2000'], // 95% < 1s, 99% < 2s
    http_req_failed: ['rate<0.1'],    // Taxa de erro deve ser menor que 10%
    errors: ['rate<0.1'],              // Taxa de erro customizada menor que 10%
  },
};

// Configuração da URL base da API
const BASE_URL = __ENV.BASE_URL || 'http://localhost:5000';

// Função para fazer requisições com verificação
function makeRequest(name: string, url: string): http.Response {
  const response = http.get(url);

  const success = check(response, {
    [`${name}: status é 200`]: (r) => r.status === 200,
    [`${name}: resposta não está vazia`]: (r) => r.body && r.body.length > 0,
    [`${name}: é JSON válido`]: (r) => {
      try {
        JSON.parse(r.body as string);
        return true;
      } catch (e) {
        return false;
      }
    },
  });

  errorRate.add(!success);

  return response;
}

export default function (): void {
  // 1. Listar todos os usuários
  const usersResponse = makeRequest(
    'Listar Usuários',
    `${BASE_URL}/api/users`
  );

  let users: User[] = [];
  try {
    const usersData = JSON.parse(usersResponse.body as string) as ListUsersResponse;
    users = usersData.users || usersData.data || [];
  } catch (e) {
    console.error('Erro ao parsear usuários:', e);
  }

  sleep(1);

  // 2. Listar todas as músicas
  const musicsResponse = makeRequest(
    'Listar Músicas',
    `${BASE_URL}/api/musics`
  );

  let musics: Music[] = [];
  try {
    const musicsData = JSON.parse(musicsResponse.body as string) as ListMusicsResponse;
    musics = musicsData.musics || musicsData.data || [];
  } catch (e) {
    console.error('Erro ao parsear músicas:', e);
  }

  sleep(1);

  // 3. Listar playlists de um usuário específico (se houver usuários)
  if (users.length > 0) {
    const randomUser = users[Math.floor(Math.random() * users.length)];
    const userId = randomUser.id;

    const playlistsResponse = makeRequest(
      'Listar Playlists do Usuário',
      `${BASE_URL}/api/playlists?userId=${userId}`
    );

    let playlists: Playlist[] = [];
    try {
      const playlistsData = JSON.parse(playlistsResponse.body as string) as ListPlaylistsResponse;
      playlists = playlistsData.playlists || playlistsData.data || [];
    } catch (e) {
      console.error('Erro ao parsear playlists:', e);
    }

    sleep(1);

    // 4. Listar músicas de uma playlist específica (se houver playlists)
    if (playlists.length > 0) {
      const randomPlaylist = playlists[Math.floor(Math.random() * playlists.length)];
      const playlistId = randomPlaylist.id;

      makeRequest(
        'Listar Músicas da Playlist',
        `${BASE_URL}/api/musics?playlistId=${playlistId}`
      );

      sleep(1);
    }
  }

  // 5. Listar playlists que contêm uma música específica (se houver músicas)
  if (musics.length > 0) {
    const randomMusic = musics[Math.floor(Math.random() * musics.length)];
    const musicId = randomMusic.id;

    makeRequest(
      'Listar Playlists por Música',
      `${BASE_URL}/api/playlists/by-music/${musicId}`
    );

    sleep(1);
  }
}

// Função de setup - executa uma vez no início do teste
export function setup(): void {
  console.log('Iniciando teste de carga...');
  console.log(`URL Base: ${BASE_URL}`);

  // Verifica se a API está acessível
  const healthCheck = http.get(`${BASE_URL}/api/users`);
  if (healthCheck.status !== 200) {
    console.error('Aviso: API pode não estar acessível');
  }
}

// Função de teardown - executa uma vez no final do teste
export function teardown(): void {
  console.log('Teste de carga finalizado');
}
