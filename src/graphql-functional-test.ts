import http from 'k6/http';
import { check, group } from 'k6';

// Configuração para teste funcional (1 usuário, 1 iteração)
export const options = {
  vus: 1,
  iterations: 1,
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.1'],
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

  check(response, {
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

  return response;
}

export default function (): void {
  // 1. Teste: Listar todos os usuários via GraphQL
  group('GraphQL - Listar Usuários', () => {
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

    const response = makeGraphQLRequest(
      'GraphQL Users',
      usersQuery,
      { input: {} }
    );

    console.log('✓ GraphQL Users');
  });

  // 2. Teste: Listar todas as músicas via GraphQL
  group('GraphQL - Listar Músicas', () => {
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

    const response = makeGraphQLRequest(
      'GraphQL Musics',
      musicsQuery,
      { input: {} }
    );

    console.log('✓ GraphQL Musics');
  });

  // 3. Teste: Listar playlists de um usuário específico (userId=1)
  group('GraphQL - Listar Playlists de um Usuário', () => {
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

    const response = makeGraphQLRequest(
      'GraphQL Playlists (by User)',
      playlistsByUserQuery,
      { input: { userId: 1 } }
    );

    console.log('✓ GraphQL Playlists (userId=1)');
  });

  // 4. Teste: Listar músicas de uma playlist específica (playlistId=1)
  group('GraphQL - Listar Músicas de uma Playlist', () => {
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

    const response = makeGraphQLRequest(
      'GraphQL Musics (by Playlist)',
      musicsByPlaylistQuery,
      { input: { playlistId: 1 } }
    );

    console.log('✓ GraphQL Musics (playlistId=1)');
  });

  // 5. Teste: Listar playlists que contêm uma música específica (musicId=1)
  // NOTA: Esta query pode falhar se não houver associações música-playlist no banco
  group('GraphQL - Listar Playlists por Música', () => {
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

    const response = makeGraphQLRequest(
      'GraphQL Playlists (by Music)',
      playlistsByMusicQuery,
      { input: { musicId: 1 } }
    );

    console.log('✓ GraphQL Playlists (musicId=1)');
  });

  // 6. Teste: Paginação - Usuários
  group('GraphQL - Paginação de Usuários', () => {
    const usersQuery = `
      query GetUsers($input: ListUsersInput!) {
        users(input: $input) {
          users {
            id
            name
            email
          }
          totalCount
        }
      }
    `;

    const response = makeGraphQLRequest(
      'GraphQL Users (paginated)',
      usersQuery,
      { input: { page: 1, pageSize: 10 } }
    );

    console.log('✓ GraphQL Users (page=1, pageSize=10)');
  });

  // 7. Teste: Paginação - Músicas
  group('GraphQL - Paginação de Músicas', () => {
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

    const response = makeGraphQLRequest(
      'GraphQL Musics (paginated)',
      musicsQuery,
      { input: { page: 1, pageSize: 10 } }
    );

    console.log('✓ GraphQL Musics (page=1, pageSize=10)');
  });

  // 8. Teste: Filtro - Músicas por artista
  group('GraphQL - Filtro por Artista', () => {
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

    const response = makeGraphQLRequest(
      'GraphQL Musics (by Artist)',
      musicsQuery,
      { input: { artist: 'TestArtist' } }
    );

    console.log('✓ GraphQL Musics (artist=TestArtist)');
  });

  // 9. Teste: Filtro - Playlists do sistema
  group('GraphQL - Filtro de Playlists do Sistema', () => {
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

    const response = makeGraphQLRequest(
      'GraphQL Playlists (system only)',
      systemPlaylistsQuery,
      { input: { systemOnly: true } }
    );

    console.log('✓ GraphQL Playlists (systemOnly=true)');
  });

  // 10. Teste: Busca por termo em músicas
  group('GraphQL - Busca por Termo', () => {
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

    const response = makeGraphQLRequest(
      'GraphQL Musics (search)',
      musicsQuery,
      { input: { searchTerm: 'test' } }
    );

    console.log('✓ GraphQL Musics (searchTerm=test)');
  });
}

// Função de setup - executa uma vez no início do teste
export function setup(): void {
  console.log('Iniciando teste funcional GraphQL...');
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
  console.log('Teste funcional GraphQL finalizado');
}

export function handleSummary(data: any): { [key: string]: string } {
  console.log('\n=== RESUMO DO TESTE FUNCIONAL GraphQL ===');
  console.log(`Checks passados: ${data.metrics.checks.values.passes}/${data.metrics.checks.values.passes + data.metrics.checks.values.fails}`);
  console.log(`Taxa de sucesso: ${(data.metrics.checks.values.rate * 100).toFixed(2)}%`);
  console.log('==========================================\n');

  return {
    'stdout': JSON.stringify(data, null, 2),
  };
}
