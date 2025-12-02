import grpc from 'k6/net/grpc';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

// Métricas customizadas
const errorRate = new Rate('grpc_errors');

// Configuração do teste
export const options = {
  stages: [
    { duration: '30s', target: 10 },  // Ramp up para 10 usuários em 30s
    { duration: '1m', target: 10 },   // Mantém 10 usuários por 1 minuto
    { duration: '30s', target: 50 },  // Ramp up para 50 usuários em 30s
    { duration: '2m', target: 50 },   // Mantém 50 usuários por 2 minutos
    { duration: '30s', target: 0 },   // Ramp down para 0
  ],
  thresholds: {
    grpc_req_duration: ['p(95)<500'],  // 95% das requisições devem completar em menos de 500ms
    'checks{protocol:grpc}': ['rate>0.9'], // 90% dos checks gRPC devem passar
    grpc_errors: ['rate<0.1'],          // Taxa de erro gRPC customizada menor que 10%
  },
};

// Configuração da URL base da API
// Para gRPC, precisamos apenas de host:porta, sem protocolo HTTP
const GRPC_URL = __ENV.GRPC_URL || 'localhost:9090';

// Cliente gRPC
const client = new grpc.Client();
client.load(['../protos'], 'users.proto', 'musics.proto', 'playlists.proto');

export default function (): void {
  // Conecta ao servidor gRPC
  client.connect(GRPC_URL, {
    plaintext: true,
    reflect: true,
  });

  // 1. Listar todos os usuários via gRPC
  const getUsersRequest = {};
  const usersResponse = client.invoke('users.UserService/GetUsers', getUsersRequest);

  const usersCheck = check(usersResponse, {
    'gRPC GetUsers: status é OK': (r) => r && r.status === grpc.StatusOK,
    'gRPC GetUsers: retorna usuários': (r) => {
      if (r && r.message) {
        return r.message.users !== undefined;
      }
      return false;
    },
  }, { protocol: 'grpc' });

  errorRate.add(!usersCheck);

  let userIds: number[] = [];
  if (usersResponse && usersResponse.message && usersResponse.message.users) {
    userIds = usersResponse.message.users.map((user: any) => user.id);
    // Se não houver usuários, usar IDs de exemplo
    if (userIds.length === 0) {
      userIds = [1, 2, 3, 4, 5];
    }
  } else {
    userIds = [1, 2, 3, 4, 5];
  }

  sleep(1);

  // 2. Listar todas as músicas via gRPC
  const getMusicsRequest = {};
  const musicsResponse = client.invoke('musics.MusicService/GetMusics', getMusicsRequest);

  const musicsCheck = check(musicsResponse, {
    'gRPC GetMusics: status é OK': (r) => r && r.status === grpc.StatusOK,
    'gRPC GetMusics: retorna músicas': (r) => {
      if (r && r.message) {
        return r.message.musics !== undefined;
      }
      return false;
    },
  }, { protocol: 'grpc' });

  errorRate.add(!musicsCheck);

  let musicIds: number[] = [];
  if (musicsResponse && musicsResponse.message && musicsResponse.message.musics) {
    musicIds = musicsResponse.message.musics.map((music: any) => music.id);
    if (musicIds.length === 0) {
      musicIds = [1, 2, 3, 4, 5];
    }
  } else {
    musicIds = [1, 2, 3, 4, 5];
  }

  sleep(1);

  // 3. Listar playlists de um usuário específico via gRPC (se houver usuários)
  if (userIds.length > 0) {
    const randomUserId = userIds[Math.floor(Math.random() * userIds.length)];

    const getPlaylistsByUserRequest = {
      user_id: randomUserId,
    };
    const playlistsByUserResponse = client.invoke(
      'playlists.PlaylistService/GetPlaylists',
      getPlaylistsByUserRequest
    );

    const playlistsByUserCheck = check(playlistsByUserResponse, {
      'gRPC GetPlaylists (by User): status é OK': (r) => r && r.status === grpc.StatusOK,
      'gRPC GetPlaylists (by User): retorna playlists': (r) => {
        if (r && r.message) {
          return r.message.playlists !== undefined;
        }
        return false;
      },
    }, { protocol: 'grpc' });

    errorRate.add(!playlistsByUserCheck);

    let playlistIds: number[] = [];
    if (playlistsByUserResponse && playlistsByUserResponse.message && playlistsByUserResponse.message.playlists) {
      playlistIds = playlistsByUserResponse.message.playlists.map((playlist: any) => playlist.id);
      if (playlistIds.length === 0) {
        playlistIds = [1, 2, 3, 4, 5];
      }
    } else {
      playlistIds = [1, 2, 3, 4, 5];
    }

    sleep(1);

    // 4. Listar músicas de uma playlist específica via gRPC (se houver playlists)
    if (playlistIds.length > 0) {
      const randomPlaylistId = playlistIds[Math.floor(Math.random() * playlistIds.length)];

      const getMusicsByPlaylistRequest = {
        playlist_id: randomPlaylistId,
      };
      const musicsByPlaylistResponse = client.invoke(
        'musics.MusicService/GetMusics',
        getMusicsByPlaylistRequest
      );

      const musicsByPlaylistCheck = check(musicsByPlaylistResponse, {
        'gRPC GetMusics (by Playlist): status é OK': (r) => r && r.status === grpc.StatusOK,
        'gRPC GetMusics (by Playlist): retorna músicas': (r) => {
          if (r && r.message) {
            return r.message.musics !== undefined;
          }
          return false;
        },
      }, { protocol: 'grpc' });

      errorRate.add(!musicsByPlaylistCheck);

      sleep(1);
    }
  }

  // 5. Listar todas as playlists via gRPC
  const getAllPlaylistsRequest = {};
  const allPlaylistsResponse = client.invoke('playlists.PlaylistService/GetPlaylists', getAllPlaylistsRequest);

  const allPlaylistsCheck = check(allPlaylistsResponse, {
    'gRPC GetPlaylists (all): status é OK': (r) => r && r.status === grpc.StatusOK,
    'gRPC GetPlaylists (all): retorna playlists': (r) => {
      if (r && r.message) {
        return r.message.playlists !== undefined;
      }
      return false;
    },
  }, { protocol: 'grpc' });

  errorRate.add(!allPlaylistsCheck);

  sleep(1);

  // 6. Teste de paginação - Usuários
  const getUsersPaginatedRequest = {
    page: 1,
    page_size: 10,
  };
  const usersPaginatedResponse = client.invoke('users.UserService/GetUsers', getUsersPaginatedRequest);

  const usersPaginatedCheck = check(usersPaginatedResponse, {
    'gRPC GetUsers (paginated): status é OK': (r) => r && r.status === grpc.StatusOK,
  }, { protocol: 'grpc' });

  errorRate.add(!usersPaginatedCheck);

  sleep(1);

  // 7. Teste de filtro - Músicas por artista
  const getMusicsByArtistRequest = {
    artist: 'TestArtist',
  };
  const musicsByArtistResponse = client.invoke('musics.MusicService/GetMusics', getMusicsByArtistRequest);

  const musicsByArtistCheck = check(musicsByArtistResponse, {
    'gRPC GetMusics (by Artist): status é OK': (r) => r && r.status === grpc.StatusOK,
  }, { protocol: 'grpc' });

  errorRate.add(!musicsByArtistCheck);

  sleep(1);

  // 8. Teste de filtro - Playlists do sistema
  const getSystemPlaylistsRequest = {
    system_only: true,
  };
  const systemPlaylistsResponse = client.invoke('playlists.PlaylistService/GetPlaylists', getSystemPlaylistsRequest);

  const systemPlaylistsCheck = check(systemPlaylistsResponse, {
    'gRPC GetPlaylists (system only): status é OK': (r) => r && r.status === grpc.StatusOK,
  }, { protocol: 'grpc' });

  errorRate.add(!systemPlaylistsCheck);

  sleep(1);

  // Fecha a conexão
  client.close();
}

// Função de setup - executa uma vez no início do teste
export function setup(): void {
  console.log('Iniciando teste de carga gRPC...');
  console.log(`URL Base: ${GRPC_URL}`);
}

// Função de teardown - executa uma vez no final do teste
export function teardown(): void {
  console.log('Teste de carga gRPC finalizado');
}
