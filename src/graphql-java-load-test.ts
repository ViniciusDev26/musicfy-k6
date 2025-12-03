import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Counter, Trend } from 'k6/metrics';

// Métricas customizadas para GraphQL Java
const errorRate = new Rate('java_graphql_errors');
const requestCount = new Counter('java_graphql_requests');
const responseTime = new Trend('java_graphql_response_time');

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
    http_req_duration: ['p(95)<1000', 'p(99)<2000'],  // 95% < 1s, 99% < 2s
    http_req_failed: ['rate<0.1'],     // Taxa de erro deve ser menor que 10%
    'checks{protocol:graphql,server:java}': ['rate>0.90'], // 90% dos checks devem passar
    java_graphql_errors: ['rate<0.1'],  // Taxa de erro GraphQL customizada menor que 10%
    java_graphql_response_time: ['p(95)<1000'], // 95% das respostas < 1s
  },
};

// Configuração da URL base da API Java
const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';
const GRAPHQL_URL = `${BASE_URL}/graphql`;

// Headers para GraphQL
const GRAPHQL_HEADERS = {
  'Content-Type': 'application/json',
};

// Função para fazer requisições GraphQL com métricas
function makeGraphQLRequest(
  name: string,
  query: string,
  variables?: object,
  tags: { [key: string]: string } = {}
): http.Response {
  const startTime = Date.now();
  requestCount.add(1);

  const payload = JSON.stringify({
    query,
    variables: variables || {},
  });

  const response = http.post(GRAPHQL_URL, payload, {
    headers: GRAPHQL_HEADERS,
    tags: { protocol: 'graphql', server: 'java', ...tags },
  });

  const duration = Date.now() - startTime;
  responseTime.add(duration);

  const success = check(
    response,
    {
      [`${name}: status 200`]: (r) => r.status === 200,
      [`${name}: sem erros GraphQL`]: (r) => {
        try {
          const body = JSON.parse(r.body as string);
          return !body.errors;
        } catch (e) {
          return false;
        }
      },
      [`${name}: tem data`]: (r) => {
        try {
          const body = JSON.parse(r.body as string);
          return body.data !== null && body.data !== undefined;
        } catch (e) {
          return false;
        }
      },
    },
    { protocol: 'graphql', server: 'java', operation: name }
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
    console.error('Erro no teste Java GraphQL:', error);
    errorRate.add(1);
  }
}

function testBasicReads(): void {
  // 1. Listar todos os usuários
  const usersQuery = `
    query GetUsers($input: ListUsersInput!) {
      Users(input: $input) {
        users {
          id
          name
          email
          age
        }
        totalCount
      }
    }
  `;

  const usersResponse = makeGraphQLRequest(
    'Java - GetUsers',
    usersQuery,
    { input: {} },
    { operation: 'GetUsers' }
  );

  let userIds: number[] = [];
  try {
    const data = JSON.parse(usersResponse.body as string);
    if (data.data && data.data.users && data.data.users.users) {
      userIds = data.data.users.users.map((user: any) => user.id);
    }
    if (userIds.length === 0) {
      userIds = [1, 2, 3, 4, 5];
    }
  } catch (e) {
    userIds = [1, 2, 3, 4, 5];
  }

  sleep(0.5);

  // 2. Listar todas as músicas
  const musicsQuery = `
    query GetMusics($input: ListMusicsInput!) {
      Musics(input: $input) {
        musics {
          id
          name
          artist
        }
        totalCount
      }
    }
  `;

  const musicsResponse = makeGraphQLRequest(
    'Java - GetMusics',
    musicsQuery,
    { input: {} },
    { operation: 'GetMusics' }
  );

  let musicIds: number[] = [];
  try {
    const data = JSON.parse(musicsResponse.body as string);
    if (data.data && data.data.musics && data.data.musics.musics) {
      musicIds = data.data.musics.musics.map((music: any) => music.id);
    }
    if (musicIds.length === 0) {
      musicIds = [1, 2, 3, 4, 5];
    }
  } catch (e) {
    musicIds = [1, 2, 3, 4, 5];
  }

  sleep(0.5);

  // 3. Listar todas as playlists
  const playlistsQuery = `
    query GetPlaylists($input: ListPlaylistsInput!) {
      Playlists(input: $input) {
        playlists {
          id
          name
          userId
          isSystemPlaylist
        }
        totalCount
      }
    }
  `;

  makeGraphQLRequest(
    'Java - GetPlaylists',
    playlistsQuery,
    { input: {} },
    { operation: 'GetPlaylists' }
  );

  sleep(0.5);
}

function testFilteredReads(): void {
  // 1. Buscar músicas por artista
  const musicsByArtistQuery = `
    query GetMusics($input: ListMusicsInput!) {
      Musics(input: $input) {
        musics {
          id
          name
          artist
        }
        totalCount
      }
    }
  `;

  makeGraphQLRequest(
    'Java - GetMusics (by Artist)',
    musicsByArtistQuery,
    { input: { artist: 'Queen' } },
    { operation: 'GetMusicsByArtist' }
  );

  sleep(0.3);

  // 2. Buscar playlists do sistema
  const systemPlaylistsQuery = `
    query GetPlaylists($input: ListPlaylistsInput!) {
      Playlists(input: $input) {
        playlists {
          id
          name
          isSystemPlaylist
        }
        totalCount
      }
    }
  `;

  makeGraphQLRequest(
    'Java - GetPlaylists (system)',
    systemPlaylistsQuery,
    { input: { systemOnly: true } },
    { operation: 'GetSystemPlaylists' }
  );

  sleep(0.3);

  // 3. Paginação de usuários
  const usersPaginatedQuery = `
    query GetUsers($input: ListUsersInput!) {
      Users(input: $input) {
        users {
          id
          name
          email
        }
        totalCount
        page
        pageSize
      }
    }
  `;

  makeGraphQLRequest(
    'Java - GetUsers (paginated)',
    usersPaginatedQuery,
    { input: { page: 1, pageSize: 10 } },
    { operation: 'GetUsersPaginated' }
  );

  sleep(0.3);

  // 4. Músicas por playlist
  const musicsByPlaylistQuery = `
    query GetMusics($input: ListMusicsInput!) {
      Musics(input: $input) {
        musics {
          id
          name
          artist
        }
        totalCount
      }
    }
  `;

  const playlistId = Math.floor(Math.random() * 5) + 1;
  makeGraphQLRequest(
    'Java - GetMusics (by Playlist)',
    musicsByPlaylistQuery,
    { input: { playlistId: playlistId } },
    { operation: 'GetMusicsByPlaylist' }
  );

  sleep(0.3);
}

function testUserFlow(): void {
  // Simula um fluxo completo de usuário navegando pelo sistema

  // 1. Buscar usuários com paginação
  const usersQuery = `
    query GetUsers($input: ListUsersInput!) {
      Users(input: $input) {
        users {
          id
          name
          email
        }
        totalCount
      }
    }
  `;

  const usersResponse = makeGraphQLRequest(
    'Java - User Flow: GetUsers',
    usersQuery,
    { input: { page: 1, pageSize: 5 } },
    { operation: 'UserFlow' }
  );

  let userIds: number[] = [];
  try {
    const data = JSON.parse(usersResponse.body as string);
    if (data.data && data.data.users && data.data.users.users) {
      userIds = data.data.users.users.map((user: any) => user.id);
    }
  } catch (e) {
    console.error('Erro ao parsear usuários:', e);
  }

  sleep(0.2);

  // 2. Buscar playlists de um usuário específico
  if (userIds.length > 0) {
    const randomUserId = userIds[Math.floor(Math.random() * userIds.length)];

    const playlistsByUserQuery = `
      query GetPlaylists($input: ListPlaylistsInput!) {
        Playlists(input: $input) {
          playlists {
            id
            name
            userId
            isSystemPlaylist
          }
          totalCount
        }
      }
    `;

    const playlistsResponse = makeGraphQLRequest(
      'Java - User Flow: GetPlaylists',
      playlistsByUserQuery,
      { input: { userId: randomUserId } },
      { operation: 'UserFlow' }
    );

    let playlistIds: number[] = [];
    try {
      const data = JSON.parse(playlistsResponse.body as string);
      if (data.data && data.data.playlists && data.data.playlists.playlists) {
        playlistIds = data.data.playlists.playlists.map((playlist: any) => playlist.id);
      }
    } catch (e) {
      console.error('Erro ao parsear playlists:', e);
    }

    sleep(0.2);

    // 3. Buscar músicas de uma playlist específica
    if (playlistIds.length > 0) {
      const randomPlaylistId = playlistIds[Math.floor(Math.random() * playlistIds.length)];

      const musicsByPlaylistQuery = `
        query GetMusics($input: ListMusicsInput!) {
          Musics(input: $input) {
            musics {
              id
              name
              artist
            }
            totalCount
          }
        }
      `;

      makeGraphQLRequest(
        'Java - User Flow: GetMusics',
        musicsByPlaylistQuery,
        { input: { playlistId: randomPlaylistId } },
        { operation: 'UserFlow' }
      );

      sleep(0.2);
    }
  }

  // 4. Buscar todas as músicas (scroll infinito)
  const allMusicsQuery = `
    query GetMusics($input: ListMusicsInput!) {
      Musics(input: $input) {
        musics {
          id
          name
          artist
        }
        totalCount
      }
    }
  `;

  const musicsResponse = makeGraphQLRequest(
    'Java - User Flow: GetAllMusics',
    allMusicsQuery,
    { input: {} },
    { operation: 'UserFlow' }
  );

  let musicIds: number[] = [];
  try {
    const data = JSON.parse(musicsResponse.body as string);
    if (data.data && data.data.musics && data.data.musics.musics) {
      musicIds = data.data.musics.musics.map((music: any) => music.id);
    }
  } catch (e) {
    console.error('Erro ao parsear músicas:', e);
  }

  sleep(0.2);

  // 5. Buscar playlists que contêm uma música (se houver músicas)
  if (musicIds.length > 0) {
    const randomMusicId = musicIds[Math.floor(Math.random() * musicIds.length)];

    const playlistsByMusicQuery = `
      query GetPlaylistsByMusic($input: ListPlaylistsByMusicInput!) {
        PlaylistsByMusic(input: $input) {
          playlists {
            playlistId
            playlistName
            userId
            isSystemPlaylist
            orderInPlaylist
          }
          totalCount
        }
      }
    `;

    makeGraphQLRequest(
      'Java - User Flow: GetPlaylistsByMusic',
      playlistsByMusicQuery,
      { input: { musicId: randomMusicId } },
      { operation: 'UserFlow' }
    );

    sleep(0.2);
  }

  sleep(0.5);
}

// Função de setup - executa uma vez no início do teste
export function setup(): void {
  console.log('===========================================');
  console.log('🚀 TESTE DE CARGA - JAVA GraphQL API');
  console.log('===========================================');
  console.log(`URL Base: ${BASE_URL}`);
  console.log(`GraphQL Endpoint: ${GRAPHQL_URL}`);
  console.log(`Cenários:`);
  console.log(`  - Operações básicas de leitura`);
  console.log(`  - Operações com filtros e paginação`);
  console.log(`  - Fluxo completo de usuário`);
  console.log('===========================================\n');

  // Verifica se o endpoint GraphQL está acessível
  const healthCheck = http.post(GRAPHQL_URL, JSON.stringify({
    query: '{ __typename }'
  }), {
    headers: GRAPHQL_HEADERS,
  });

  if (healthCheck.status !== 200) {
    console.warn('⚠️  Aviso: Endpoint GraphQL Java pode não estar acessível');
    console.log(`   Status: ${healthCheck.status}`);
  } else {
    console.log('✅ Endpoint GraphQL Java acessível');
  }
}

// Função de teardown - executa uma vez no final do teste
export function teardown(data: any): void {
  console.log('\n===========================================');
  console.log('✅ TESTE DE CARGA JAVA GraphQL FINALIZADO');
  console.log('===========================================');
}

// Função teardown já imprime o resumo customizado, não precisamos de handleSummary
