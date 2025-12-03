import grpc from 'k6/net/grpc';
import { check, sleep } from 'k6';
import { Rate, Counter, Trend } from 'k6/metrics';

// Métricas customizadas para C# gRPC
const errorRate = new Rate('csharp_grpc_errors');
const requestCount = new Counter('csharp_grpc_requests');
const responseTime = new Trend('csharp_grpc_response_time');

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
    grpc_req_duration: ['p(95)<500', 'p(99)<1000'],  // 95% < 500ms, 99% < 1000ms
    'checks{protocol:grpc,server:csharp}': ['rate>0.90'], // 90% dos checks devem passar
    csharp_grpc_errors: ['rate<0.1'],  // Taxa de erro menor que 10%
    csharp_grpc_response_time: ['p(95)<500'], // 95% das respostas < 500ms
  },
};

// URL do servidor C# gRPC
const CSHARP_GRPC_URL = __ENV.CSHARP_GRPC_URL || 'localhost:9091';

// Cliente gRPC
const client = new grpc.Client();
client.load(['../protos'], 'users.proto', 'musics.proto', 'playlists.proto');

export default function (): void {
  const startTime = Date.now();

  // Conecta ao servidor C# gRPC
  client.connect(CSHARP_GRPC_URL, {
    plaintext: true,
  });

  try {
    // Cenário 1: Operações básicas de leitura
    testBasicReads();

    // Cenário 2: Operações com filtros e paginação
    testFilteredReads();

    // Cenário 3: Fluxo completo de usuário
    testUserFlow();

  } catch (error) {
    console.error('Erro no teste C# gRPC:', error);
    errorRate.add(1);
  } finally {
    client.close();
    const duration = Date.now() - startTime;
    responseTime.add(duration);
  }
}

function testBasicReads(): void {
  requestCount.add(1);

  // 1. Listar usuários
  const usersResponse = client.invoke('users.UserService/GetUsers', {});
  const usersCheck = check(usersResponse, {
    'C# - GetUsers: status OK': (r) => r && r.status === grpc.StatusOK,
    'C# - GetUsers: retorna usuários': (r) => r?.message?.users !== undefined,
    'C# - GetUsers: total_count válido': (r) => typeof r?.message?.total_count === 'number',
  }, { protocol: 'grpc', server: 'csharp', operation: 'GetUsers' });

  errorRate.add(!usersCheck);
  sleep(0.5);

  // 2. Listar músicas
  requestCount.add(1);
  const musicsResponse = client.invoke('musics.MusicService/GetMusics', {});
  const musicsCheck = check(musicsResponse, {
    'C# - GetMusics: status OK': (r) => r && r.status === grpc.StatusOK,
    'C# - GetMusics: retorna músicas': (r) => r?.message?.musics !== undefined,
  }, { protocol: 'grpc', server: 'csharp', operation: 'GetMusics' });

  errorRate.add(!musicsCheck);
  sleep(0.5);

  // 3. Listar playlists
  requestCount.add(1);
  const playlistsResponse = client.invoke('playlists.PlaylistService/GetPlaylists', {});
  const playlistsCheck = check(playlistsResponse, {
    'C# - GetPlaylists: status OK': (r) => r && r.status === grpc.StatusOK,
    'C# - GetPlaylists: retorna playlists': (r) => r?.message?.playlists !== undefined,
  }, { protocol: 'grpc', server: 'csharp', operation: 'GetPlaylists' });

  errorRate.add(!playlistsCheck);
  sleep(0.5);
}

function testFilteredReads(): void {
  // 1. Buscar músicas por artista
  requestCount.add(1);
  const artistResponse = client.invoke('musics.MusicService/GetMusics', {
    artist: 'Queen',
    page: 1,
    page_size: 5,
  });

  check(artistResponse, {
    'C# - GetMusics (filtered): status OK': (r) => r && r.status === grpc.StatusOK,
  }, { protocol: 'grpc', server: 'csharp', operation: 'GetMusicsFiltered' });

  sleep(0.3);

  // 2. Buscar playlists do sistema
  requestCount.add(1);
  const systemPlaylistsResponse = client.invoke('playlists.PlaylistService/GetPlaylists', {
    system_only: true,
  });

  check(systemPlaylistsResponse, {
    'C# - GetPlaylists (system): status OK': (r) => r && r.status === grpc.StatusOK,
  }, { protocol: 'grpc', server: 'csharp', operation: 'GetPlaylistsSystem' });

  sleep(0.3);

  // 3. Paginação de usuários
  requestCount.add(1);
  const paginatedResponse = client.invoke('users.UserService/GetUsers', {
    page: 1,
    page_size: 10,
  });

  check(paginatedResponse, {
    'C# - GetUsers (paginated): status OK': (r) => r && r.status === grpc.StatusOK,
    'C# - GetUsers (paginated): retorna info de paginação': (r) =>
      r?.message?.page !== undefined && r?.message?.page_size !== undefined,
  }, { protocol: 'grpc', server: 'csharp', operation: 'GetUsersPaginated' });

  sleep(0.3);
}

function testUserFlow(): void {
  // Simula um fluxo completo de usuário navegando pelo sistema

  // 1. Buscar usuário específico (listar todos e pegar o primeiro)
  requestCount.add(1);
  const usersResponse = client.invoke('users.UserService/GetUsers', { page: 1, page_size: 1 });

  if (usersResponse?.message?.users && usersResponse.message.users.length > 0) {
    const userId = usersResponse.message.users[0].id;
    sleep(0.2);

    // 2. Buscar playlists desse usuário
    requestCount.add(1);
    const userPlaylistsResponse = client.invoke('playlists.PlaylistService/GetPlaylists', {
      user_id: userId,
    });

    check(userPlaylistsResponse, {
      'C# - User Flow: playlists do usuário': (r) => r && r.status === grpc.StatusOK,
    }, { protocol: 'grpc', server: 'csharp', operation: 'UserFlow' });

    sleep(0.2);

    // 3. Buscar músicas de uma playlist (se existir)
    if (userPlaylistsResponse?.message?.playlists && userPlaylistsResponse.message.playlists.length > 0) {
      const playlistId = userPlaylistsResponse.message.playlists[0].id;

      requestCount.add(1);
      const playlistMusicsResponse = client.invoke('musics.MusicService/GetMusics', {
        playlist_id: playlistId,
      });

      check(playlistMusicsResponse, {
        'C# - User Flow: músicas da playlist': (r) => r && r.status === grpc.StatusOK,
      }, { protocol: 'grpc', server: 'csharp', operation: 'UserFlow' });
    }
  }

  sleep(0.5);
}

// Função de setup - executa uma vez no início do teste
export function setup(): void {
  console.log('===========================================');
  console.log('🚀 TESTE DE CARGA - C# gRPC SERVER');
  console.log('===========================================');
  console.log(`Servidor: ${CSHARP_GRPC_URL}`);
  console.log(`Cenários:`);
  console.log(`  - Operações básicas de leitura`);
  console.log(`  - Operações com filtros e paginação`);
  console.log(`  - Fluxo completo de usuário`);
  console.log('===========================================\n');
}

// Função de teardown - executa uma vez no final do teste
export function teardown(data: any): void {
  console.log('\n===========================================');
  console.log('✅ TESTE DE CARGA C# gRPC FINALIZADO');
  console.log('===========================================');
}

// Função para gerar relatório customizado
export function handleSummary(data: any) {
  const checksRate = data.metrics.checks?.values?.rate || 0;
  const errorRateValue = data.metrics.csharp_grpc_errors?.values?.rate || 0;
  const avgResponseTime = data.metrics.csharp_grpc_response_time?.values?.avg || 0;
  const p95ResponseTime = data.metrics.csharp_grpc_response_time?.values?.['p(95)'] || 0;
  const totalRequests = data.metrics.csharp_grpc_requests?.values?.count || 0;

  console.log('\n╔════════════════════════════════════════════╗');
  console.log('║     RESUMO - C# gRPC LOAD TEST             ║');
  console.log('╚════════════════════════════════════════════╝');
  console.log(`  Total de requisições: ${totalRequests}`);
  console.log(`  Taxa de sucesso: ${(checksRate * 100).toFixed(2)}%`);
  console.log(`  Taxa de erro: ${(errorRateValue * 100).toFixed(2)}%`);
  console.log(`  Tempo médio: ${avgResponseTime.toFixed(2)}ms`);
  console.log(`  P95: ${p95ResponseTime.toFixed(2)}ms`);
  console.log('════════════════════════════════════════════\n');

  return {
    'stdout': '', // Evita output duplicado
  };
}
