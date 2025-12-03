import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Counter, Trend } from 'k6/metrics';
import {
  createGetUsersRequest,
  createGetMusicsRequest,
  createGetPlaylistsRequest,
  createGetPlaylistsByMusicRequest,
  parseSoapResponse,
  getSoapHeaders
} from './soap-java-helpers.ts';

// Métricas customizadas para SOAP Java
const errorRate = new Rate('java_soap_errors');
const requestCount = new Counter('java_soap_requests');
const responseTime = new Trend('java_soap_response_time');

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
    http_req_duration: ['p(95)<2000', 'p(99)<4000'], // 95% < 2s, 99% < 4s (SOAP é mais lento)
    http_req_failed: ['rate<0.1'],     // Taxa de erro deve ser menor que 10%
    'checks{protocol:soap,server:java}': ['rate>0.90'], // 90% dos checks devem passar
    java_soap_errors: ['rate<0.1'],    // Taxa de erro SOAP customizada menor que 10%
    java_soap_response_time: ['p(95)<2000'], // 95% das respostas < 2s
  },
};

// Configuração da URL base da API Java
const BASE_URL = __ENV.BASE_URL || 'http://localhost:5000';

// URLs dos serviços SOAP Java
// Java usa Spring WS com endpoint único em /soap
const USER_SOAP_URL = `${BASE_URL}/soap`;
const MUSIC_SOAP_URL = `${BASE_URL}/soap`;
const PLAYLIST_SOAP_URL = `${BASE_URL}/soap`;

// Função para fazer requisições SOAP com métricas
function makeSoapRequest(
  name: string,
  url: string,
  soapBody: string,
  soapAction: string,
  tags: { [key: string]: string } = {}
): http.Response {
  const startTime = Date.now();
  requestCount.add(1);

  const response = http.post(url, soapBody, {
    headers: getSoapHeaders(soapAction),
    tags: { protocol: 'soap', server: 'java', ...tags },
  });

  const duration = Date.now() - startTime;
  responseTime.add(duration);

  const success = check(
    response,
    {
      [`${name}: status 200`]: (r) => r.status === 200,
      [`${name}: tem resposta válida`]: (r) => r.body !== null && r.body !== undefined && r.body.length > 0,
      [`${name}: é XML válido`]: (r) => {
        try {
          const body = r.body as string;
          return body.includes('<?xml') || body.includes('<soap:');
        } catch {
          return false;
        }
      },
    },
    { protocol: 'soap', server: 'java', operation: name }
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
    console.error('Erro no teste Java SOAP:', error);
    errorRate.add(1);
  }
}

function testBasicReads(): void {
  // 1. Listar todos os usuários
  const getUsersBody = createGetUsersRequest();
  const usersResponse = makeSoapRequest(
    'Java - GetUsers',
    USER_SOAP_URL,
    getUsersBody,
    'GetUsers',
    { operation: 'GetUsers' }
  );

  let userIds: number[] = [];
  try {
    const parsedUsers = parseSoapResponse(usersResponse.body as string, 'GetUsersResponse');
    if (parsedUsers) {
      userIds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    }
  } catch (e) {
    console.error('Erro ao parsear usuários:', e);
  }

  sleep(0.5);

  // 2. Listar todas as músicas
  const getMusicsBody = createGetMusicsRequest();
  const musicsResponse = makeSoapRequest(
    'Java - GetMusics',
    MUSIC_SOAP_URL,
    getMusicsBody,
    'GetMusics',
    { operation: 'GetMusics' }
  );

  let musicIds: number[] = [];
  try {
    const parsedMusics = parseSoapResponse(musicsResponse.body as string, 'GetMusicsResponse');
    if (parsedMusics) {
      musicIds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    }
  } catch (e) {
    console.error('Erro ao parsear músicas:', e);
  }

  sleep(0.5);

  // 3. Listar todas as playlists
  const getPlaylistsBody = createGetPlaylistsRequest();
  makeSoapRequest(
    'Java - GetPlaylists',
    PLAYLIST_SOAP_URL,
    getPlaylistsBody,
    'GetPlaylists',
    { operation: 'GetPlaylists' }
  );

  sleep(0.5);
}

function testFilteredReads(): void {
  // 1. Buscar músicas por artista
  const getMusicsByArtistBody = createGetMusicsRequest(undefined, 'Queen');
  makeSoapRequest(
    'Java - GetMusics (by Artist)',
    MUSIC_SOAP_URL,
    getMusicsByArtistBody,
    'GetMusics',
    { operation: 'GetMusicsByArtist' }
  );

  sleep(0.3);

  // 2. Buscar playlists do sistema
  const getSystemPlaylistsBody = createGetPlaylistsRequest(undefined, true);
  makeSoapRequest(
    'Java - GetPlaylists (system)',
    PLAYLIST_SOAP_URL,
    getSystemPlaylistsBody,
    'GetPlaylists',
    { operation: 'GetSystemPlaylists' }
  );

  sleep(0.3);

  // 3. Paginação de usuários
  const getUsersPaginatedBody = createGetUsersRequest(1, 10);
  makeSoapRequest(
    'Java - GetUsers (paginated)',
    USER_SOAP_URL,
    getUsersPaginatedBody,
    'GetUsers',
    { operation: 'GetUsersPaginated' }
  );

  sleep(0.3);

  // 4. Músicas por playlist
  const getMusicsInPlaylistBody = createGetMusicsRequest(1); // playlist_id = 1
  makeSoapRequest(
    'Java - GetMusics (by Playlist)',
    MUSIC_SOAP_URL,
    getMusicsInPlaylistBody,
    'GetMusics',
    { operation: 'GetMusicsByPlaylist' }
  );

  sleep(0.3);
}

function testUserFlow(): void {
  // Simula um fluxo completo de usuário navegando pelo sistema

  // 1. Buscar primeiro usuário
  const getUsersBody = createGetUsersRequest(1, 1);
  const usersResponse = makeSoapRequest(
    'Java - User Flow: GetUsers',
    USER_SOAP_URL,
    getUsersBody,
    'GetUsers',
    { operation: 'UserFlow' }
  );

  sleep(0.2);

  // 2. Buscar playlists de um usuário específico
  const randomUserId = Math.floor(Math.random() * 10) + 1;
  const getPlaylistsByUserBody = createGetPlaylistsRequest(randomUserId);
  const playlistsResponse = makeSoapRequest(
    'Java - User Flow: GetPlaylists',
    PLAYLIST_SOAP_URL,
    getPlaylistsByUserBody,
    'GetPlaylists',
    { operation: 'UserFlow' }
  );

  sleep(0.2);

  // 3. Buscar músicas de uma playlist
  const randomPlaylistId = Math.floor(Math.random() * 5) + 1;
  const getMusicsByPlaylistBody = createGetMusicsRequest(randomPlaylistId);
  makeSoapRequest(
    'Java - User Flow: GetMusics',
    MUSIC_SOAP_URL,
    getMusicsByPlaylistBody,
    'GetMusics',
    { operation: 'UserFlow' }
  );

  sleep(0.2);

  // 4. Buscar todas as músicas (scroll infinito)
  const getAllMusicsBody = createGetMusicsRequest();
  makeSoapRequest(
    'Java - User Flow: GetAllMusics',
    MUSIC_SOAP_URL,
    getAllMusicsBody,
    'GetMusics',
    { operation: 'UserFlow' }
  );

  sleep(0.5);
}

// Função de setup - executa uma vez no início do teste
export function setup(): void {
  console.log('===========================================');
  console.log('🚀 TESTE DE CARGA - JAVA SOAP API');
  console.log('===========================================');
  console.log(`URL Base: ${BASE_URL}`);
  console.log(`User Service: ${USER_SOAP_URL}`);
  console.log(`Music Service: ${MUSIC_SOAP_URL}`);
  console.log(`Playlist Service: ${PLAYLIST_SOAP_URL}`);
  console.log(`Cenários:`);
  console.log(`  - Operações básicas de leitura`);
  console.log(`  - Operações com filtros e paginação`);
  console.log(`  - Fluxo completo de usuário`);
  console.log('===========================================\n');

  // Verifica se os serviços SOAP estão acessíveis
  const testBody = createGetUsersRequest();
  const healthCheck = http.post(USER_SOAP_URL, testBody, {
    headers: getSoapHeaders('GetUsers'),
  });

  if (healthCheck.status !== 200) {
    console.warn('⚠️  Aviso: Serviço SOAP Java pode não estar acessível');
    console.log(`   Status: ${healthCheck.status}`);
  } else {
    console.log('✅ Serviços SOAP Java acessíveis');
  }
}

// Função de teardown - executa uma vez no final do teste
export function teardown(data: any): void {
  console.log('\n===========================================');
  console.log('✅ TESTE DE CARGA JAVA SOAP FINALIZADO');
  console.log('===========================================');
}

// Função para gerar relatório customizado
// Função teardown já imprime o resumo customizado, não precisamos de handleSummary
