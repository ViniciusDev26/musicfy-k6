import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

// Métricas customizadas
const errorRate = new Rate('graphql_errors');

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
    http_req_duration: ['p(95)<1000', 'p(99)<2000'],  // 95% < 1s, 99% < 2s
    http_req_failed: ['rate<0.1'],     // Taxa de erro deve ser menor que 10%
    graphql_errors: ['rate<0.1'],       // Taxa de erro GraphQL customizada menor que 10%
  },
};

// Configuração da URL base da API
const BASE_URL = __ENV.BASE_URL || 'http://localhost:5000';
const GRAPHQL_URL = `${BASE_URL}/graphql`;

// Headers para GraphQL
const GRAPHQL_HEADERS = {
  'Content-Type': 'application/json',
};

// Função para fazer requisições GraphQL com verificação
function makeGraphQLRequest(
  name: string,
  query: string,
  variables?: object
): http.Response {
  const payload = JSON.stringify({
    query,
    variables: variables || {},
  });

  const response = http.post(GRAPHQL_URL, payload, {
    headers: GRAPHQL_HEADERS,
  });

  const success = check(response, {
    [`${name}: status é 200`]: (r) => r.status === 200,
    [`${name}: não tem errors`]: (r) => {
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
  });

  errorRate.add(!success);

  return response;
}

export default function (): void {
  // 1. Listar todos os usuários via GraphQL
  const usersQuery = `
    query GetUsers($input: ListUsersInput!) {
      users(input: $input) {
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
    'GraphQL Users',
    usersQuery,
    { input: {} }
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

  sleep(1);

  // 2. Listar todas as músicas via GraphQL
  const musicsQuery = `
    query GetMusics($input: ListMusicsInput!) {
      musics(input: $input) {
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
    'GraphQL Musics',
    musicsQuery,
    { input: {} }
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

  sleep(1);

  // 3. Listar playlists de um usuário específico via GraphQL
  if (userIds.length > 0) {
    const randomUserId = userIds[Math.floor(Math.random() * userIds.length)];

    const playlistsByUserQuery = `
      query GetPlaylists($input: ListPlaylistsInput!) {
        playlists(input: $input) {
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
      'GraphQL Playlists (by User)',
      playlistsByUserQuery,
      { input: { userId: randomUserId } }
    );

    let playlistIds: number[] = [];
    try {
      const data = JSON.parse(playlistsResponse.body as string);
      if (data.data && data.data.playlists && data.data.playlists.playlists) {
        playlistIds = data.data.playlists.playlists.map((playlist: any) => playlist.id);
      }
      if (playlistIds.length === 0) {
        playlistIds = [1, 2, 3, 4, 5];
      }
    } catch (e) {
      playlistIds = [1, 2, 3, 4, 5];
    }

    sleep(1);

    // 4. Listar músicas de uma playlist específica via GraphQL
    if (playlistIds.length > 0) {
      const randomPlaylistId = playlistIds[Math.floor(Math.random() * playlistIds.length)];

      const musicsByPlaylistQuery = `
        query GetMusics($input: ListMusicsInput!) {
          musics(input: $input) {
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
        'GraphQL Musics (by Playlist)',
        musicsByPlaylistQuery,
        { input: { playlistId: randomPlaylistId } }
      );

      sleep(1);
    }
  }

  // 5. Listar playlists que contêm uma música específica via GraphQL
  // NOTA: Esta query pode falhar se não houver associações música-playlist no banco
  if (musicIds.length > 0) {
    const randomMusicId = musicIds[Math.floor(Math.random() * musicIds.length)];

    const playlistsByMusicQuery = `
      query GetPlaylistsByMusic($input: ListPlaylistsByMusicInput!) {
        playlistsByMusic(input: $input) {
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

    const response = http.post(GRAPHQL_URL, JSON.stringify({
      query: playlistsByMusicQuery,
      variables: { input: { musicId: randomMusicId } }
    }), {
      headers: GRAPHQL_HEADERS,
    });

    const playlistsByMusicCheck = check(response, {
      'GraphQL Playlists (by Music): status é 200': (r) => r.status === 200,
      'GraphQL Playlists (by Music): não tem errors': (r) => {
        try {
          const body = JSON.parse(r.body as string);
          return !body.errors;
        } catch (e) {
          return false;
        }
      },
      'GraphQL Playlists (by Music): tem data': (r) => {
        try {
          const body = JSON.parse(r.body as string);
          return body.data !== null && body.data !== undefined;
        } catch (e) {
          return false;
        }
      },
    });

    errorRate.add(!playlistsByMusicCheck);

    sleep(1);
  }

  // 6. Teste de paginação - Usuários
  makeGraphQLRequest(
    'GraphQL Users (paginated)',
    usersQuery,
    { input: { page: 1, pageSize: 10 } }
  );

  sleep(1);

  // 7. Teste de filtro - Músicas por artista
  makeGraphQLRequest(
    'GraphQL Musics (by Artist)',
    musicsQuery,
    { input: { artist: 'TestArtist' } }
  );

  sleep(1);

  // 8. Teste de filtro - Playlists do sistema
  const systemPlaylistsQuery = `
    query GetPlaylists($input: ListPlaylistsInput!) {
      playlists(input: $input) {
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
    'GraphQL Playlists (system only)',
    systemPlaylistsQuery,
    { input: { systemOnly: true } }
  );

  sleep(1);
}

// Função de setup - executa uma vez no início do teste
export function setup(): void {
  console.log('Iniciando teste de carga GraphQL...');
  console.log(`URL Base: ${BASE_URL}`);
  console.log(`GraphQL Endpoint: ${GRAPHQL_URL}`);

  // Verifica se o endpoint GraphQL está acessível
  const healthCheck = http.post(GRAPHQL_URL, JSON.stringify({
    query: '{ __typename }'
  }), {
    headers: GRAPHQL_HEADERS,
  });

  if (healthCheck.status !== 200) {
    console.error('Aviso: Endpoint GraphQL pode não estar acessível');
  } else {
    console.log('✓ Endpoint GraphQL acessível');
  }
}

// Função de teardown - executa uma vez no final do teste
export function teardown(): void {
  console.log('Teste de carga GraphQL finalizado');
}
