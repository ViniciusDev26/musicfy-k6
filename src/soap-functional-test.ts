import http from 'k6/http';
import { check, group } from 'k6';
import {
  createGetUsersRequest,
  createGetMusicsRequest,
  createGetPlaylistsRequest,
  getSoapHeaders
} from './soap-helpers.ts';

// Configuração para teste funcional (1 usuário, 1 iteração)
export const options = {
  vus: 1,
  iterations: 1,
  thresholds: {
    checks: ['rate>0.9'], // 90% dos checks devem passar
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:5000';

// URLs dos serviços SOAP
const USER_SOAP_URL = `${BASE_URL}/soap/UserService.asmx`;
const MUSIC_SOAP_URL = `${BASE_URL}/soap/MusicService.asmx`;
const PLAYLIST_SOAP_URL = `${BASE_URL}/soap/PlaylistService.asmx`;

export default function (): void {
  // 1. Teste: Listar todos os usuários via SOAP
  group('SOAP - Listar Usuários', () => {
    const soapBody = createGetUsersRequest();
    const response = http.post(USER_SOAP_URL, soapBody, {
      headers: getSoapHeaders('GetUsers'),
    });

    check(response, {
      'Status é 200': (r) => r.status === 200,
      'Tem resposta': (r) => r.body !== null && r.body !== undefined,
    });

    console.log('✓ SOAP GetUsers:', response.status);
  });

  // 2. Teste: Listar todas as músicas via SOAP
  group('SOAP - Listar Músicas', () => {
    const soapBody = createGetMusicsRequest();
    const response = http.post(MUSIC_SOAP_URL, soapBody, {
      headers: getSoapHeaders('GetMusics'),
    });

    check(response, {
      'Status é 200': (r) => r.status === 200,
      'Tem resposta': (r) => r.body !== null && r.body !== undefined,
    });

    console.log('✓ SOAP GetMusics:', response.status);
  });

  // 3. Teste: Listar playlists de um usuário (userId=1 como exemplo)
  group('SOAP - Listar Playlists de um Usuário', () => {
    const userId = 1;
    const soapBody = createGetPlaylistsRequest(userId);
    const response = http.post(PLAYLIST_SOAP_URL, soapBody, {
      headers: getSoapHeaders('GetPlaylists'),
    });

    check(response, {
      'Status é 200': (r) => r.status === 200,
      'Tem resposta': (r) => r.body !== null && r.body !== undefined,
    });

    console.log(`✓ SOAP GetPlaylists (userId=${userId}):`, response.status);
  });

  // 4. Teste: Listar músicas de uma playlist (playlistId=1 como exemplo)
  group('SOAP - Listar Músicas de uma Playlist', () => {
    const playlistId = 1;
    const soapBody = createGetMusicsRequest(playlistId);
    const response = http.post(MUSIC_SOAP_URL, soapBody, {
      headers: getSoapHeaders('GetMusics'),
    });

    check(response, {
      'Status é 200': (r) => r.status === 200,
      'Tem resposta': (r) => r.body !== null && r.body !== undefined,
    });

    console.log(`✓ SOAP GetMusics (playlistId=${playlistId}):`, response.status);
  });

  // 5. Teste: Listar todas as playlists (sem filtro)
  group('SOAP - Listar Todas as Playlists', () => {
    const soapBody = createGetPlaylistsRequest();
    const response = http.post(PLAYLIST_SOAP_URL, soapBody, {
      headers: getSoapHeaders('GetPlaylists'),
    });

    check(response, {
      'Status é 200': (r) => r.status === 200,
      'Tem resposta': (r) => r.body !== null && r.body !== undefined,
    });

    console.log('✓ SOAP GetPlaylists (all):', response.status);
  });

  // 6. Testes de paginação
  group('SOAP - Testes de Paginação', () => {
    // Paginação de usuários
    const usersPaginatedBody = createGetUsersRequest(1, 10);
    const usersResponse = http.post(USER_SOAP_URL, usersPaginatedBody, {
      headers: getSoapHeaders('GetUsers'),
    });
    check(usersResponse, {
      'Paginação de usuários funciona': (r) => r.status === 200,
    });

    // Paginação de músicas
    const musicsPaginatedBody = createGetMusicsRequest(undefined, undefined, undefined, 1, 10);
    const musicsResponse = http.post(MUSIC_SOAP_URL, musicsPaginatedBody, {
      headers: getSoapHeaders('GetMusics'),
    });
    check(musicsResponse, {
      'Paginação de músicas funciona': (r) => r.status === 200,
    });

    console.log('✓ Testes de Paginação SOAP concluídos');
  });

  // 7. Testes de filtros
  group('SOAP - Testes de Filtros', () => {
    // Filtro por artista
    const musicsByArtistBody = createGetMusicsRequest(undefined, 'TestArtist');
    const musicsByArtistResponse = http.post(MUSIC_SOAP_URL, musicsByArtistBody, {
      headers: getSoapHeaders('GetMusics'),
    });
    check(musicsByArtistResponse, {
      'Filtro por artista funciona': (r) => r.status === 200,
    });

    // Busca por termo
    const musicsSearchBody = createGetMusicsRequest(undefined, undefined, 'test');
    const musicsSearchResponse = http.post(MUSIC_SOAP_URL, musicsSearchBody, {
      headers: getSoapHeaders('GetMusics'),
    });
    check(musicsSearchResponse, {
      'Busca por termo funciona': (r) => r.status === 200,
    });

    // Playlists do sistema
    const systemPlaylistsBody = createGetPlaylistsRequest(undefined, true);
    const systemPlaylistsResponse = http.post(PLAYLIST_SOAP_URL, systemPlaylistsBody, {
      headers: getSoapHeaders('GetPlaylists'),
    });
    check(systemPlaylistsResponse, {
      'Filtro de playlists do sistema funciona': (r) => r.status === 200,
    });

    console.log('✓ Testes de Filtros SOAP concluídos');
  });
}

export function handleSummary(data: any): { [key: string]: string } {
  console.log('\n=== RESUMO DO TESTE FUNCIONAL SOAP ===');
  console.log(`Checks passados: ${data.metrics.checks.values.passes}/${data.metrics.checks.values.passes + data.metrics.checks.values.fails}`);
  console.log(`Taxa de sucesso: ${(data.metrics.checks.values.rate * 100).toFixed(2)}%`);
  console.log('======================================\n');

  return {
    'stdout': JSON.stringify(data, null, 2),
  };
}
