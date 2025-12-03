import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Counter, Trend } from 'k6/metrics';
import type {
  User,
  Music,
  Playlist,
  ListUsersResponse,
  ListMusicsResponse,
  ListPlaylistsResponse
} from './types.ts';

// Métricas customizadas para REST Java
const errorRate = new Rate('java_rest_errors');
const requestCount = new Counter('java_rest_requests');
const responseTime = new Trend('java_rest_response_time');

// Configuração do teste de carga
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
    'checks{protocol:rest,server:java}': ['rate>0.90'], // 90% dos checks devem passar
    java_rest_errors: ['rate<0.1'],   // Taxa de erro menor que 10%
    java_rest_response_time: ['p(95)<1000'], // 95% das respostas < 1s
  },
};

// Configuração da URL base da API Java
const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';

// Função para fazer requisições REST com métricas
function makeRequest(
  name: string,
  url: string,
  tags: { [key: string]: string } = {}
): http.Response {
  const startTime = Date.now();
  requestCount.add(1);

  const response = http.get(url, {
    tags: { protocol: 'rest', server: 'java', ...tags },
  });

  const duration = Date.now() - startTime;
  responseTime.add(duration);

  const success = check(
    response,
    {
      [`${name}: status 200`]: (r) => r.status === 200,
      [`${name}: resposta não vazia`]: (r) => r.body && r.body.length > 0,
      [`${name}: JSON válido`]: (r) => {
        try {
          JSON.parse(r.body as string);
          return true;
        } catch (e) {
          return false;
        }
      },
    },
    { protocol: 'rest', server: 'java', operation: name }
  );

  errorRate.add(!success);

  return response;
}

export default function (): void {
  try {
    // Cenário 1: Operações básicas de leitura
    testBasicReads();

    // Cenário 2: Operações com filtros e paginação
    testFilteredReads();

    // Cenário 3: Fluxo completo de usuário
    testUserFlow();

  } catch (error) {
    console.error('Erro no teste Java REST:', error);
    errorRate.add(1);
  }
}

function testBasicReads(): void {
  // 1. Listar todos os usuários
  const usersResponse = makeRequest(
    'Java - GetUsers',
    `${BASE_URL}/api/users`,
    { operation: 'GetUsers' }
  );

  let users: User[] = [];
  try {
    const usersData = JSON.parse(usersResponse.body as string) as ListUsersResponse;
    users = usersData.users || usersData.data || [];
  } catch (e) {
    console.error('Erro ao parsear usuários:', e);
  }

  sleep(0.5);

  // 2. Listar todas as músicas
  const musicsResponse = makeRequest(
    'Java - GetMusics',
    `${BASE_URL}/api/musics`,
    { operation: 'GetMusics' }
  );

  let musics: Music[] = [];
  try {
    const musicsData = JSON.parse(musicsResponse.body as string) as ListMusicsResponse;
    musics = musicsData.musics || musicsData.data || [];
  } catch (e) {
    console.error('Erro ao parsear músicas:', e);
  }

  sleep(0.5);

  // 3. Listar todas as playlists
  makeRequest(
    'Java - GetPlaylists',
    `${BASE_URL}/api/playlists`,
    { operation: 'GetPlaylists' }
  );

  sleep(0.5);
}

function testFilteredReads(): void {
  // 1. Buscar músicas por artista
  makeRequest(
    'Java - GetMusics (by Artist)',
    `${BASE_URL}/api/musics?artist=Queen`,
    { operation: 'GetMusicsByArtist' }
  );

  sleep(0.3);

  // 2. Buscar playlists do sistema
  makeRequest(
    'Java - GetPlaylists (system)',
    `${BASE_URL}/api/playlists?systemOnly=true`,
    { operation: 'GetSystemPlaylists' }
  );

  sleep(0.3);

  // 3. Paginação de usuários
  makeRequest(
    'Java - GetUsers (paginated)',
    `${BASE_URL}/api/users?page=1&pageSize=10`,
    { operation: 'GetUsersPaginated' }
  );

  sleep(0.3);

  // 4. Músicas por playlist
  const playlistId = Math.floor(Math.random() * 5) + 1;
  makeRequest(
    'Java - GetMusics (by Playlist)',
    `${BASE_URL}/api/musics?playlistId=${playlistId}`,
    { operation: 'GetMusicsByPlaylist' }
  );

  sleep(0.3);
}

function testUserFlow(): void {
  // Simula um fluxo completo de usuário navegando pelo sistema

  // 1. Buscar usuários com paginação
  const usersResponse = makeRequest(
    'Java - User Flow: GetUsers',
    `${BASE_URL}/api/users?page=1&pageSize=5`,
    { operation: 'UserFlow' }
  );

  let users: User[] = [];
  try {
    const usersData = JSON.parse(usersResponse.body as string) as ListUsersResponse;
    users = usersData.users || usersData.data || [];
  } catch (e) {
    console.error('Erro ao parsear usuários:', e);
  }

  sleep(0.2);

  // 2. Buscar playlists de um usuário específico
  if (users.length > 0) {
    const randomUser = users[Math.floor(Math.random() * users.length)];
    const userId = randomUser.id;

    const playlistsResponse = makeRequest(
      'Java - User Flow: GetPlaylists',
      `${BASE_URL}/api/playlists?userId=${userId}`,
      { operation: 'UserFlow' }
    );

    let playlists: Playlist[] = [];
    try {
      const playlistsData = JSON.parse(playlistsResponse.body as string) as ListPlaylistsResponse;
      playlists = playlistsData.playlists || playlistsData.data || [];
    } catch (e) {
      console.error('Erro ao parsear playlists:', e);
    }

    sleep(0.2);

    // 3. Buscar músicas de uma playlist específica
    if (playlists.length > 0) {
      const randomPlaylist = playlists[Math.floor(Math.random() * playlists.length)];
      const playlistId = randomPlaylist.id;

      makeRequest(
        'Java - User Flow: GetMusics',
        `${BASE_URL}/api/musics?playlistId=${playlistId}`,
        { operation: 'UserFlow' }
      );

      sleep(0.2);
    }
  }

  // 4. Buscar todas as músicas (scroll infinito)
  const musicsResponse = makeRequest(
    'Java - User Flow: GetAllMusics',
    `${BASE_URL}/api/musics`,
    { operation: 'UserFlow' }
  );

  let musics: Music[] = [];
  try {
    const musicsData = JSON.parse(musicsResponse.body as string) as ListMusicsResponse;
    musics = musicsData.musics || musicsData.data || [];
  } catch (e) {
    console.error('Erro ao parsear músicas:', e);
  }

  sleep(0.2);

  // 5. Buscar playlists que contêm uma música (se houver músicas)
  if (musics.length > 0) {
    const randomMusic = musics[Math.floor(Math.random() * musics.length)];
    const musicId = randomMusic.id;

    makeRequest(
      'Java - User Flow: GetPlaylistsByMusic',
      `${BASE_URL}/api/playlists/by-music/${musicId}`,
      { operation: 'UserFlow' }
    );

    sleep(0.2);
  }

  sleep(0.5);
}

// Função de setup - executa uma vez no início do teste
export function setup(): void {
  console.log('===========================================');
  console.log('🚀 TESTE DE CARGA - JAVA REST API');
  console.log('===========================================');
  console.log(`URL Base: ${BASE_URL}`);
  console.log(`Cenários:`);
  console.log(`  - Operações básicas de leitura`);
  console.log(`  - Operações com filtros e paginação`);
  console.log(`  - Fluxo completo de usuário`);
  console.log('===========================================\n');

  // Verifica se a API está acessível
  const healthCheck = http.get(`${BASE_URL}/api/users`);

  if (healthCheck.status !== 200) {
    console.warn('⚠️  Aviso: API REST Java pode não estar acessível');
    console.log(`   Status: ${healthCheck.status}`);
  } else {
    console.log('✅ API REST Java acessível');
  }
}

// Função de teardown - executa uma vez no final do teste
export function teardown(data: any): void {
  console.log('\n===========================================');
  console.log('✅ TESTE DE CARGA JAVA REST FINALIZADO');
  console.log('===========================================');
}

// Função teardown já imprime o resumo customizado, não precisamos de handleSummary
