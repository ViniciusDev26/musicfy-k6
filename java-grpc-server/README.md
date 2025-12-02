# Musicfy gRPC Server - Java

Servidor gRPC implementado em Java para a API Musicfy, fornecendo serviços de usuários, músicas e playlists.

## Pré-requisitos

- Java 17 ou superior
- Maven 3.6 ou superior

## Instalação

### 1. Instalar Java 17

```bash
# macOS (usando Homebrew)
brew install openjdk@17

# Ubuntu/Debian
sudo apt install openjdk-17-jdk

# Windows (usando Chocolatey)
choco install openjdk17
```

### 2. Instalar Maven

```bash
# macOS
brew install maven

# Ubuntu/Debian
sudo apt install maven

# Windows (usando Chocolatey)
choco install maven
```

## Compilação

```bash
# Compilar o projeto e gerar as classes gRPC
mvn clean compile

# Criar JAR executável
mvn clean package
```

## Execução

### Modo de Desenvolvimento

```bash
mvn compile exec:java -Dexec.mainClass="com.musicfy.grpc.MusicfyServer"
```

### Usando JAR Executável

```bash
java -jar target/grpc-server-1.0.0-jar-with-dependencies.jar
```

### Configurar Porta

Por padrão, o servidor roda na porta 9090. Para alterar:

```bash
# Linux/macOS
export GRPC_PORT=9091
mvn compile exec:java -Dexec.mainClass="com.musicfy.grpc.MusicfyServer"

# Windows
set GRPC_PORT=9091
mvn compile exec:java -Dexec.mainClass="com.musicfy.grpc.MusicfyServer"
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

# Listar serviços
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

# Criar música
grpcurl -plaintext -d '{"name": "Test Song", "artist": "Test Artist", "audio_url": "https://example.com/song.mp3"}' \
  localhost:9090 musics.MusicService/CreateMusic

# Listar playlists
grpcurl -plaintext -d '{"page": 1, "page_size": 10}' \
  localhost:9090 playlists.PlaylistService/GetPlaylists

# Criar playlist
grpcurl -plaintext -d '{"name": "My Playlist", "user_id": 1, "music_ids": [1, 2, 3]}' \
  localhost:9090 playlists.PlaylistService/CreatePlaylist
```

## Estrutura do Projeto

```
java-grpc-server/
├── src/
│   └── main/
│       ├── java/
│       │   └── com/
│       │       └── musicfy/
│       │           └── grpc/
│       │               ├── MusicfyServer.java        # Servidor principal
│       │               ├── UserServiceImpl.java      # Implementação UserService
│       │               ├── MusicServiceImpl.java     # Implementação MusicService
│       │               └── PlaylistServiceImpl.java  # Implementação PlaylistService
│       └── proto/
│           ├── users.proto       # Definição gRPC - Users
│           ├── musics.proto      # Definição gRPC - Musics
│           └── playlists.proto   # Definição gRPC - Playlists
├── pom.xml                       # Configuração Maven
└── README.md
```

## Dados de Exemplo

O servidor inicia com dados de exemplo:

### Usuários
- João Silva (ID: 1)
- Maria Santos (ID: 2)
- Pedro Costa (ID: 3)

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

## Troubleshooting

### Erro "protoc: command not found"

Execute:
```bash
mvn clean install
```

O plugin Maven irá baixar o protoc automaticamente.

### Porta já em uso

```bash
# Verificar o que está usando a porta
lsof -i :9090

# Matar o processo
kill -9 <PID>

# Ou use outra porta
export GRPC_PORT=9091
```

### Erro de compilação

```bash
# Limpar e recompilar
mvn clean compile
```

## Referências

- [gRPC Java](https://grpc.io/docs/languages/java/)
- [Protocol Buffers](https://developers.google.com/protocol-buffers)
- [Maven](https://maven.apache.org/)
