import grpc from 'k6/net/grpc';
import { check, group } from 'k6';

// Configuração para teste funcional (1 usuário, 1 iteração)
export const options = {
  vus: 1,
  iterations: 1,
  thresholds: {
    'checks{protocol:grpc}': ['rate>0.9'], // 90% dos checks devem passar
  },
};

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

  // 1. Teste: Listar todos os usuários via gRPC
  group('gRPC - Listar Usuários', () => {
    const request = {};
    const response = client.invoke('users.UserService/GetUsers', request);

    check(response, {
      'Status é OK': (r) => r && r.status === grpc.StatusOK,
      'Retorna dados de usuários': (r) => {
        if (r && r.message) {
          return r.message.users !== undefined;
        }
        return false;
      },
      'TotalCount é válido': (r) => {
        if (r && r.message) {
          return typeof r.message.total_count === 'number';
        }
        return false;
      },
    }, { protocol: 'grpc' });

    console.log('✓ gRPC GetUsers:', response.status);
  });

  // 2. Teste: Listar todas as músicas via gRPC
  group('gRPC - Listar Músicas', () => {
    const request = {};
    const response = client.invoke('musics.MusicService/GetMusics', request);

    check(response, {
      'Status é OK': (r) => r && r.status === grpc.StatusOK,
      'Retorna dados de músicas': (r) => {
        if (r && r.message) {
          return r.message.musics !== undefined;
        }
        return false;
      },
      'TotalCount é válido': (r) => {
        if (r && r.message) {
          return typeof r.message.total_count === 'number';
        }
        return false;
      },
    }, { protocol: 'grpc' });

    console.log('✓ gRPC GetMusics:', response.status);
  });

  // 3. Teste: Listar playlists de um usuário (userId=1 como exemplo)
  group('gRPC - Listar Playlists de um Usuário', () => {
    const userId = 1;
    const request = {
      user_id: userId,
    };
    const response = client.invoke('playlists.PlaylistService/GetPlaylists', request);

    check(response, {
      'Status é OK': (r) => r && r.status === grpc.StatusOK,
      'Retorna dados de playlists': (r) => {
        if (r && r.message) {
          return r.message.playlists !== undefined;
        }
        return false;
      },
      'TotalCount é válido': (r) => {
        if (r && r.message) {
          return typeof r.message.total_count === 'number';
        }
        return false;
      },
    }, { protocol: 'grpc' });

    console.log(`✓ gRPC GetPlaylists (userId=${userId}):`, response.status);
  });

  // 4. Teste: Listar músicas de uma playlist (playlistId=1 como exemplo)
  group('gRPC - Listar Músicas de uma Playlist', () => {
    const playlistId = 1;
    const request = {
      playlist_id: playlistId,
    };
    const response = client.invoke('musics.MusicService/GetMusics', request);

    check(response, {
      'Status é OK': (r) => r && r.status === grpc.StatusOK,
      'Retorna dados de músicas': (r) => {
        if (r && r.message) {
          return r.message.musics !== undefined;
        }
        return false;
      },
    }, { protocol: 'grpc' });

    console.log(`✓ gRPC GetMusics (playlistId=${playlistId}):`, response.status);
  });

  // 5. Teste: Listar todas as playlists (sem filtro)
  group('gRPC - Listar Todas as Playlists', () => {
    const request = {};
    const response = client.invoke('playlists.PlaylistService/GetPlaylists', request);

    check(response, {
      'Status é OK': (r) => r && r.status === grpc.StatusOK,
      'Retorna dados de playlists': (r) => {
        if (r && r.message) {
          return r.message.playlists !== undefined;
        }
        return false;
      },
    }, { protocol: 'grpc' });

    console.log('✓ gRPC GetPlaylists (all):', response.status);
  });

  // 6. Testes de paginação
  group('gRPC - Testes de Paginação', () => {
    // Paginação de usuários
    const usersRequest = {
      page: 1,
      page_size: 10,
    };
    const usersResponse = client.invoke('users.UserService/GetUsers', usersRequest);
    check(usersResponse, {
      'Paginação de usuários funciona': (r) => r && r.status === grpc.StatusOK,
      'Retorna page e page_size': (r) => {
        if (r && r.message) {
          return r.message.page !== undefined && r.message.page_size !== undefined;
        }
        return false;
      },
    }, { protocol: 'grpc' });

    // Paginação de músicas
    const musicsRequest = {
      page: 1,
      page_size: 10,
    };
    const musicsResponse = client.invoke('musics.MusicService/GetMusics', musicsRequest);
    check(musicsResponse, {
      'Paginação de músicas funciona': (r) => r && r.status === grpc.StatusOK,
    }, { protocol: 'grpc' });

    console.log('✓ Testes de Paginação gRPC concluídos');
  });

  // 7. Testes de filtros
  group('gRPC - Testes de Filtros', () => {
    // Filtro por artista
    const musicsByArtistRequest = {
      artist: 'TestArtist',
    };
    const musicsByArtistResponse = client.invoke('musics.MusicService/GetMusics', musicsByArtistRequest);
    check(musicsByArtistResponse, {
      'Filtro por artista funciona': (r) => r && r.status === grpc.StatusOK,
    }, { protocol: 'grpc' });

    // Busca por termo
    const musicsSearchRequest = {
      search_term: 'test',
    };
    const musicsSearchResponse = client.invoke('musics.MusicService/GetMusics', musicsSearchRequest);
    check(musicsSearchResponse, {
      'Busca por termo funciona': (r) => r && r.status === grpc.StatusOK,
    }, { protocol: 'grpc' });

    // Playlists do sistema
    const systemPlaylistsRequest = {
      system_only: true,
    };
    const systemPlaylistsResponse = client.invoke('playlists.PlaylistService/GetPlaylists', systemPlaylistsRequest);
    check(systemPlaylistsResponse, {
      'Filtro de playlists do sistema funciona': (r) => r && r.status === grpc.StatusOK,
    }, { protocol: 'grpc' });

    console.log('✓ Testes de Filtros gRPC concluídos');
  });

  // Fecha a conexão
  client.close();
}

export function handleSummary(data: any): { [key: string]: string } {
  console.log('\n=== RESUMO DO TESTE FUNCIONAL gRPC ===');
  console.log(`Checks passados: ${data.metrics.checks.values.passes}/${data.metrics.checks.values.passes + data.metrics.checks.values.fails}`);
  console.log(`Taxa de sucesso: ${(data.metrics.checks.values.rate * 100).toFixed(2)}%`);
  console.log('======================================\n');

  return {
    'stdout': JSON.stringify(data, null, 2),
  };
}
