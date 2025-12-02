# Musicfy gRPC Server - C#

Servidor gRPC implementado em C# (.NET 8) para a API Musicfy, fornecendo serviços de usuários, músicas e playlists.

## Pré-requisitos

- .NET 8.0 SDK ou superior

## Instalação

### Instalar .NET 8.0 SDK

```bash
# macOS (usando Homebrew)
brew install dotnet@8

# Ubuntu/Debian
wget https://dot.net/v1/dotnet-install.sh -O dotnet-install.sh
chmod +x ./dotnet-install.sh
./dotnet-install.sh --channel 8.0

# Windows
# Download do instalador: https://dotnet.microsoft.com/download/dotnet/8.0
```

Verificar instalação:
```bash
dotnet --version
```

## Compilação

```bash
# Restaurar dependências e compilar
dotnet build

# Ou apenas restaurar dependências
dotnet restore
```

## Execução

### Modo de Desenvolvimento

```bash
dotnet run
```

### Modo de Produção

```bash
# Compilar para release
dotnet build -c Release

# Executar
dotnet bin/Release/net8.0/MusicfyGrpcServer.dll
```

### Configurar Porta

Por padrão, o servidor roda na porta 9090. Para alterar:

```bash
# Linux/macOS
export GRPC_PORT=9091
dotnet run

# Windows (PowerShell)
$env:GRPC_PORT=9091
dotnet run

# Windows (CMD)
set GRPC_PORT=9091
dotnet run
```

## Serviços Disponíveis

### 1. UserService

- `GetUsers(GetUsersRequest) returns (GetUsersResponse)` - Lista usuários com paginação
- `CreateUser(CreateUserRequest) returns (UserResponse)` - Cria novo usuário

### 2. MusicService

- `GetMusics(GetMusicsRequest) returns (GetMusicsResponse)` - Lista músicas com filtros
- `CreateMusic(CreateMusicRequest) returns (MusicResponse)` - Cria nova música

### 3. PlaylistService

- `GetPlaylists(GetPlaylistsRequest) returns (GetPlaylistsResponse)` - Lista playlists
- `CreatePlaylist(CreatePlaylistRequest) returns (PlaylistResponse)` - Cria nova playlist

## Testando com K6

```bash
# No diretório raiz do projeto
npm run test:grpc:functional
npm run test:grpc:load
```

## Testando com grpcurl

```bash
# Instalar grpcurl
brew install grpcurl

# Listar serviços (usa gRPC reflection)
grpcurl -plaintext localhost:9090 list

# Listar usuários
grpcurl -plaintext -d '{"page": 1, "page_size": 10}' \
  localhost:9090 users.UserService/GetUsers

# Criar usuário
grpcurl -plaintext -d '{"name": "Test User", "email": "test@example.com", "birth_date": {"seconds": 946684800}}' \
  localhost:9090 users.UserService/CreateUser

# Listar músicas
grpcurl -plaintext -d '{"page": 1, "page_size": 10}' \
  localhost:9090 musics.MusicService/GetMusics

# Buscar músicas por artista
grpcurl -plaintext -d '{"artist": "Queen", "page": 1, "page_size": 10}' \
  localhost:9090 musics.MusicService/GetMusics

# Criar música
grpcurl -plaintext -d '{"name": "Test Song", "artist": "Test Artist", "audio_url": "https://example.com/song.mp3"}' \
  localhost:9090 musics.MusicService/CreateMusic

# Listar playlists
grpcurl -plaintext -d '{"page": 1, "page_size": 10}' \
  localhost:9090 playlists.PlaylistService/GetPlaylists

# Listar playlists do sistema
grpcurl -plaintext -d '{"system_only": true}' \
  localhost:9090 playlists.PlaylistService/GetPlaylists

# Criar playlist
grpcurl -plaintext -d '{"name": "My Playlist", "user_id": 1, "music_ids": [1, 2, 3]}' \
  localhost:9090 playlists.PlaylistService/CreatePlaylist
```

## Testando com .NET Client

Exemplo de código C# para consumir o servidor:

```csharp
using Grpc.Net.Client;
using Api.Grpc;

// Criar canal gRPC
using var channel = GrpcChannel.ForAddress("http://localhost:9090");

// Criar cliente do serviço de usuários
var userClient = new UserService.UserServiceClient(channel);

// Listar usuários
var usersResponse = await userClient.GetUsersAsync(new GetUsersRequest
{
    Page = 1,
    PageSize = 10
});

foreach (var user in usersResponse.Users)
{
    Console.WriteLine($"User: {user.Name} ({user.Email}) - Age: {user.Age}");
}

// Criar novo usuário
var newUser = await userClient.CreateUserAsync(new CreateUserRequest
{
    Name = "João Silva",
    Email = "joao@example.com",
    BirthDate = Google.Protobuf.WellKnownTypes.Timestamp.FromDateTime(
        new DateTime(1990, 1, 15, 0, 0, 0, DateTimeKind.Utc)
    )
});

Console.WriteLine($"Created user: {newUser.Name} (ID: {newUser.Id})");
```

## Estrutura do Projeto

```
csharp-grpc-server/
├── Protos/
│   ├── users.proto       # Definição gRPC - Users
│   ├── musics.proto      # Definição gRPC - Musics
│   └── playlists.proto   # Definição gRPC - Playlists
├── Services/
│   ├── UserServiceImpl.cs      # Implementação UserService
│   ├── MusicServiceImpl.cs     # Implementação MusicService
│   └── PlaylistServiceImpl.cs  # Implementação PlaylistService
├── Program.cs                   # Configuração e inicialização do servidor
├── appsettings.json            # Configurações da aplicação
├── MusicfyGrpcServer.csproj    # Arquivo de projeto .NET
└── README.md
```

## Dados de Exemplo

O servidor inicia com dados de exemplo:

### Usuários
- João Silva (ID: 1) - joao@example.com
- Maria Santos (ID: 2) - maria@example.com
- Pedro Costa (ID: 3) - pedro@example.com

### Músicas
- Bohemian Rhapsody - Queen (ID: 1)
- Hotel California - Eagles (ID: 2)
- Stairway to Heaven - Led Zeppelin (ID: 3)
- Imagine - John Lennon (ID: 4)
- Smells Like Teen Spirit - Nirvana (ID: 5)

### Playlists
- Rock Classics (ID: 1) - System Playlist
- 80s Hits (ID: 2) - System Playlist
- My Favorites (ID: 3) - User 1 Playlist

## Funcionalidades

### gRPC Reflection

O servidor suporta gRPC reflection, permitindo que ferramentas como `grpcurl` descubram automaticamente os serviços disponíveis sem precisar dos arquivos `.proto`.

### Logging

O servidor usa o sistema de logging do ASP.NET Core. Os logs podem ser configurados em `appsettings.json`.

### Paginação

Todos os endpoints de listagem suportam paginação:
- `page`: Número da página (padrão: 1)
- `page_size`: Itens por página (padrão: 10)

### Filtros

- **Músicas**: Filtrar por artista ou termo de busca
- **Playlists**: Filtrar por usuário ou playlists do sistema

## Troubleshooting

### Porta já em uso

```bash
# Linux/macOS - Verificar o que está usando a porta
lsof -i :9090

# Windows - Verificar o que está usando a porta
netstat -ano | findstr :9090

# Matar o processo ou usar outra porta
export GRPC_PORT=9091
```

### Erro de compilação

```bash
# Limpar e recompilar
dotnet clean
dotnet build
```

### Erro "Unable to start Kestrel"

Certifique-se de que a porta está disponível ou altere a porta usando a variável de ambiente `GRPC_PORT`.

## Hot Reload

Durante o desenvolvimento, você pode usar o hot reload:

```bash
dotnet watch run
```

Isso reiniciará automaticamente o servidor quando detectar mudanças no código.

## Deploy

### Docker (Opcional)

Você pode criar um Dockerfile para containerizar o servidor:

```dockerfile
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /app
COPY . .
RUN dotnet restore
RUN dotnet publish -c Release -o out

FROM mcr.microsoft.com/dotnet/aspnet:8.0
WORKDIR /app
COPY --from=build /app/out .
ENV GRPC_PORT=9090
EXPOSE 9090
ENTRYPOINT ["dotnet", "MusicfyGrpcServer.dll"]
```

Build e run:
```bash
docker build -t musicfy-grpc-csharp .
docker run -p 9090:9090 musicfy-grpc-csharp
```

## Referências

- [gRPC for .NET](https://docs.microsoft.com/en-us/aspnet/core/grpc/)
- [ASP.NET Core](https://docs.microsoft.com/en-us/aspnet/core/)
- [Protocol Buffers](https://developers.google.com/protocol-buffers)
- [.NET Documentation](https://docs.microsoft.com/en-us/dotnet/)
