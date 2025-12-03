import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';
import {
  createGetUsersRequest,
  createGetMusicsRequest,
  createGetPlaylistsRequest,
  parseSoapResponse,
  getSoapHeaders
} from './soap-helpers.ts';

// Métricas customizadas
const errorRate = new Rate('soap_errors');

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
    http_req_duration: ['p(95)<2000', 'p(99)<4000'], // 95% < 2s, 99% < 4s (SOAP é mais lento)
    http_req_failed: ['rate<0.1'],     // Taxa de erro deve ser menor que 10%
    soap_errors: ['rate<0.1'],          // Taxa de erro SOAP customizada menor que 10%
  },
};

// Configuração da URL base da API
const BASE_URL = __ENV.BASE_URL || 'http://localhost:5000';

// URLs dos serviços SOAP
const USER_SOAP_URL = `${BASE_URL}/soap/UserService.asmx`;
const MUSIC_SOAP_URL = `${BASE_URL}/soap/MusicService.asmx`;
const PLAYLIST_SOAP_URL = `${BASE_URL}/soap/PlaylistService.asmx`;

// Função para fazer requisições SOAP com verificação
function makeSoapRequest(
  name: string,
  url: string,
  soapBody: string,
  soapAction: string
): http.Response {
  const response = http.post(url, soapBody, {
    headers: getSoapHeaders(soapAction),
  });

  const success = check(response, {
    [`${name}: status é 200`]: (r) => r.status === 200,
    [`${name}: tem resposta`]: (r) => r.body !== null && r.body !== undefined,
  });

  errorRate.add(!success);

  return response;
}

export default function (): void {
  // 1. Listar todos os usuários via SOAP
  const getUsersBody = createGetUsersRequest();
  const usersResponse = makeSoapRequest(
    'SOAP GetUsers',
    USER_SOAP_URL,
    getUsersBody,
    'GetUsers'
  );

  let userIds: number[] = [];
  try {
    const parsedUsers = parseSoapResponse(usersResponse.body as string, 'GetUsersResponse');
    if (parsedUsers) {
      userIds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    }
  } catch (e) {
    console.error('Erro ao parsear resposta de usuários SOAP:', e);
  }

  sleep(1);

  // 2. Listar todas as músicas via SOAP
  const getMusicsBody = createGetMusicsRequest();
  const musicsResponse = makeSoapRequest(
    'SOAP GetMusics',
    MUSIC_SOAP_URL,
    getMusicsBody,
    'GetMusics'
  );

  let musicIds: number[] = [];
  try {
    const parsedMusics = parseSoapResponse(musicsResponse.body as string, 'GetMusicsResponse');
    if (parsedMusics) {
      musicIds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    }
  } catch (e) {
    console.error('Erro ao parsear resposta de músicas SOAP:', e);
  }

  sleep(1);

  // 3. Listar playlists de um usuário específico via SOAP (se houver usuários)
  if (userIds.length > 0) {
    const randomUserId = userIds[Math.floor(Math.random() * userIds.length)];

    const getPlaylistsBody = createGetPlaylistsRequest(randomUserId);
    const playlistsResponse = makeSoapRequest(
      'SOAP GetPlaylists (by User)',
      PLAYLIST_SOAP_URL,
      getPlaylistsBody,
      'GetPlaylists'
    );

    let playlistIds: number[] = [];
    try {
      const parsedPlaylists = parseSoapResponse(playlistsResponse.body as string, 'GetPlaylistsResponse');
      if (parsedPlaylists) {
        playlistIds = [1, 2, 3, 4, 5];
      }
    } catch (e) {
      console.error('Erro ao parsear resposta de playlists SOAP:', e);
    }

    sleep(1);

    // 4. Listar músicas de uma playlist específica via SOAP (se houver playlists)
    if (playlistIds.length > 0) {
      const randomPlaylistId = playlistIds[Math.floor(Math.random() * playlistIds.length)];

      const getMusicsInPlaylistBody = createGetMusicsRequest(randomPlaylistId);
      makeSoapRequest(
        'SOAP GetMusics (by Playlist)',
        MUSIC_SOAP_URL,
        getMusicsInPlaylistBody,
        'GetMusics'
      );

      sleep(1);
    }
  }

  // 5. Listar todas as playlists (sem filtro)
  const getAllPlaylistsBody = createGetPlaylistsRequest();
  makeSoapRequest(
    'SOAP GetPlaylists (all)',
    PLAYLIST_SOAP_URL,
    getAllPlaylistsBody,
    'GetPlaylists'
  );

  sleep(1);

  // 6. Teste de paginação - Usuários
  const getUsersPaginatedBody = createGetUsersRequest(1, 10);
  makeSoapRequest(
    'SOAP GetUsers (paginated)',
    USER_SOAP_URL,
    getUsersPaginatedBody,
    'GetUsers'
  );

  sleep(1);

  // 7. Teste de filtro - Músicas por artista
  const getMusicsByArtistBody = createGetMusicsRequest(undefined, 'TestArtist');
  makeSoapRequest(
    'SOAP GetMusics (by Artist)',
    MUSIC_SOAP_URL,
    getMusicsByArtistBody,
    'GetMusics'
  );

  sleep(1);

  // 8. Teste de filtro - Playlists do sistema
  const getSystemPlaylistsBody = createGetPlaylistsRequest(undefined, true);
  makeSoapRequest(
    'SOAP GetPlaylists (system only)',
    PLAYLIST_SOAP_URL,
    getSystemPlaylistsBody,
    'GetPlaylists'
  );

  sleep(1);
}

// Função de setup - executa uma vez no início do teste
export function setup(): void {
  console.log('Iniciando teste de carga SOAP...');
  console.log(`URL Base: ${BASE_URL}`);
  console.log(`User Service: ${USER_SOAP_URL}`);
  console.log(`Music Service: ${MUSIC_SOAP_URL}`);
  console.log(`Playlist Service: ${PLAYLIST_SOAP_URL}`);

  // Verifica se os serviços SOAP estão acessíveis
  const testBody = createGetUsersRequest();
  const healthCheck = http.post(USER_SOAP_URL, testBody, {
    headers: getSoapHeaders('GetUsers'),
  });

  if (healthCheck.status !== 200) {
    console.error('Aviso: Serviço SOAP pode não estar acessível');
  } else {
    console.log('✓ Serviços SOAP acessíveis');
  }
}

// Função de teardown - executa uma vez no final do teste
export function teardown(): void {
  console.log('Teste de carga SOAP finalizado');
}
