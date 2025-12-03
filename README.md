# Musicfy K6 - Testes de Performance

Projeto de testes de carga e comparação de performance entre implementações C# e Java da API Musicfy utilizando diferentes protocolos de comunicação.

## 📋 Índice

- [Sobre o Projeto](#sobre-o-projeto)
- [Aplicações Testadas](#aplicações-testadas)
- [Protocolos Suportados](#protocolos-suportados)
- [Rotas e Endpoints](#rotas-e-endpoints)
- [Instalação](#instalação)
- [Execução dos Testes](#execução-dos-testes)
- [Resultados e Comparações](#resultados-e-comparações)
- [População de Dados](#população-de-dados)

## 🎯 Sobre o Projeto

Este projeto utiliza [K6](https://k6.io/) para realizar testes de carga comparativos entre duas implementações da mesma API Musicfy:
- **C# (ASP.NET Core)** - Porta 5252
- **Java (Spring Boot)** - Porta 8080

Os testes avaliam performance, throughput e latência em 4 protocolos diferentes: REST, SOAP, gRPC e GraphQL.

## 🏗️ Aplicações Testadas

### Musicfy C# (ASP.NET Core)
- **Porta**: 5252
- **Localização**: `../musicfy`
- **Tecnologias**: ASP.NET Core, Entity Framework
- **Protocolos**: REST, SOAP (.asmx), gRPC, GraphQL

### Musicfy Java (Spring Boot)
- **Porta**: 8080
- **Localização**: `../musicfy-java`
- **Tecnologias**: Spring Boot, Spring Data JPA, Spring WS
- **Protocolos**: REST, SOAP (Spring WS), gRPC, GraphQL

## 🔌 Protocolos Suportados

### 1. REST (JSON/HTTP)
Arquitetura RESTful tradicional com JSON.

**C#**: `http://localhost:5252/api`
**Java**: `http://localhost:8080/api`

### 2. SOAP (XML/HTTP)
Protocolo baseado em XML com WSDL.

**C#**: `http://localhost:5252/soap/*.asmx`
**Java**: `http://localhost:8080/soap`

### 3. gRPC (Protocol Buffers)
RPC moderno usando Protocol Buffers sobre HTTP/2.

**C#**: `localhost:9091`
**Java**: `localhost:9090`

### 4. GraphQL
Query language para APIs com schema fortemente tipado.

**C#**: `http://localhost:5252/graphql`
**Java**: `http://localhost:8080/graphql`

## 🛣️ Rotas e Endpoints

### REST API

#### Usuários
```http
GET    /api/users              # Listar usuários
POST   /api/users              # Criar usuário
GET    /api/users/{id}         # Buscar usuário
```

**Modelo (C#)**:
```json
{
  "name": "string",
  "email": "string",
  "age": 0
}
```

**Modelo (Java)**:
```json
{
  "name": "string",
  "email": "string",
  "birthDate": "2000-01-01"
}
```

#### Músicas
```http
GET    /api/musics             # Listar músicas
POST   /api/musics             # Criar música
GET    /api/musics/{id}        # Buscar música
```

**Modelo**:
```json
{
  "name": "string",
  "artist": "string",
  "duration": 0,
  "audioUrl": "string"
}
```

#### Playlists
```http
GET    /api/playlists                    # Listar playlists
POST   /api/playlists                    # Criar playlist
GET    /api/playlists/by-music/{musicId} # Playlists por música
```

**Modelo**:
```json
{
  "name": "string",
  "userId": 0,
  "musicIds": [1, 2, 3]
}
```

### SOAP API

#### Endpoints C#
```
http://localhost:5252/soap/UserService.asmx
http://localhost:5252/soap/MusicService.asmx
http://localhost:5252/soap/PlaylistService.asmx
```

#### Endpoint Java (Spring WS)
```
http://localhost:8080/soap
```

**Namespaces**:
- Users: `http://musicfy.viniciusdev26.github.com/soap/users`
- Musics: `http://musicfy.viniciusdev26.github.com/soap/musics`
- Playlists: `http://musicfy.viniciusdev26.github.com/soap/playlists`

**Operações**:
- `GetUsers` / `ListUsers`
- `GetMusics` / `ListMusics`
- `GetPlaylists` / `ListPlaylists`
- `GetPlaylistsByMusic` / `ListPlaylistsByMusic`

### gRPC API

**C# Server**: `localhost:9091`
**Java Server**: `localhost:9090`

**Services**:
- `UserService`
  - `ListUsers(ListUsersRequest) returns (ListUsersResponse)`
- `MusicService`
  - `ListMusics(ListMusicsRequest) returns (ListMusicsResponse)`
- `PlaylistService`
  - `ListPlaylists(ListPlaylistsRequest) returns (ListPlaylistsResponse)`
  - `ListPlaylistsByMusic(ListPlaylistsByMusicRequest) returns (ListPlaylistsByMusicResponse)`

### GraphQL API

**C#**: `http://localhost:5252/graphql`
**Java**: `http://localhost:8080/graphql`

**Diferenças importantes**:
- C# usa campos lowercase: `users`, `musics`, `playlists`
- Java usa campos capitalized: `Users`, `Musics`, `Playlists`

**Schema (C#)**:
```graphql
query {
  users(input: {}) {
    users {
      id
      name
      email
      age
    }
    totalCount
  }

  musics(input: {}) {
    musics {
      id
      name
      artist
    }
    totalCount
  }

  playlists(input: {}) {
    playlists {
      id
      name
      userId
      isSystemPlaylist
    }
    totalCount
  }
}
```

**Schema (Java)**:
```graphql
query {
  Users(input: {}) {
    users {
      id
      name
      email
    }
    totalCount
  }

  Musics(input: {}) {
    musics {
      id
      name
      artist
    }
    totalCount
  }

  Playlists(input: {}) {
    playlists {
      id
      name
      userId
      isSystemPlaylist
    }
    totalCount
  }
}
```

## 📦 Instalação

### Pré-requisitos
- Node.js 18+
- K6 ([instalação](https://k6.io/docs/getting-started/installation/))
- APIs C# e Java rodando

### Setup
```bash
# Instalar dependências
npm install

# Copiar arquivo de ambiente
cp .env.example .env

# Editar URLs se necessário
nano .env
```

### Configuração (.env)
```bash
# URLs das APIs REST/SOAP/GraphQL
CSHARP_BASE_URL=http://localhost:5252
JAVA_BASE_URL=http://localhost:8080

# URLs dos servidores gRPC
CSHARP_GRPC_URL=localhost:9091
JAVA_GRPC_URL=localhost:9090
```

## 🚀 Execução dos Testes

### Testes Individuais

#### REST
```bash
# C#
npm run test:rest:csharp

# Java
npm run test:rest:java
```

#### SOAP
```bash
# C#
npm run test:soap:csharp

# Java
npm run test:soap:java
```

#### gRPC
```bash
# C#
npm run test:grpc:csharp

# Java
npm run test:grpc:java
```

#### GraphQL
```bash
# C#
npm run test:graphql:csharp

# Java
npm run test:graphql:java
```

### Comparações Automatizadas

Executa ambos os testes (C# e Java) e gera relatório comparativo:

```bash
# Comparar REST
npm run compare:rest

# Comparar SOAP
npm run compare:soap

# Comparar gRPC
npm run compare:grpc

# Comparar GraphQL
npm run compare:graphql
```

### Gerar HTML a partir de JSONs Existentes

Se você já executou os testes e tem os arquivos JSON, pode gerar o HTML sem rodar novamente:

```bash
npm run html:from-json
```

## 📊 Resultados e Comparações

### Configuração dos Testes

Todos os testes usam a mesma configuração de carga:

```javascript
stages: [
  { duration: '30s', target: 50 },   // Ramp up para 50 VUs
  { duration: '1m', target: 50 },    // Mantém 50 VUs
  { duration: '30s', target: 200 },  // Ramp up para 200 VUs
  { duration: '2m', target: 200 },   // Mantém 200 VUs
  { duration: '30s', target: 500 },  // Ramp up para 500 VUs (PICO)
  { duration: '2m', target: 500 },   // Mantém 500 VUs
  { duration: '30s', target: 0 }     // Ramp down
]
```

**Total**: 7 minutos de teste por implementação

### Métricas Coletadas

- **Tempo de Resposta Médio**: Latência média das requisições
- **P95**: 95% das requisições completam abaixo deste tempo
- **P99**: 99% das requisições completam abaixo deste tempo
- **Total de Requisições**: Throughput total durante o teste
- **Iterações**: Número de ciclos completos de teste executados

### Exemplo de Resultado

```
╔════════════════════════════════════════════════════════╗
║              COMPARAÇÃO DE RESULTADOS                  ║
╚════════════════════════════════════════════════════════╝

┌──────────────────────────────────────────────────────────┐
│                    │      C#         │     Java        │
├──────────────────────────────────────────────────────────┤
│ Tempo Médio        │         6.36ms │         2.49ms │
│ P95                │        21.25ms │         5.80ms │
│ P99                │        32.51ms │        38.42ms │
│ Requisições        │         110705 │         273394 │
│ Iterações          │          13838 │          30377 │
└──────────────────────────────────────────────────────────┘

🏆 JAVA foi 60.76% mais rápido!
```

### Relatórios HTML

Os relatórios HTML são gerados automaticamente em `results/`:

```
results/
├── comparison-rest-2025-12-03.html
├── comparison-soap-2025-12-03.html
├── comparison-grpc-2025-12-03.html
└── comparison-graphql-2025-12-03.html
```

Cada relatório inclui:
- 📊 Gráficos interativos (Chart.js)
- 📈 Comparação visual de métricas
- 🏆 Declaração de vencedor
- 📋 Tabela detalhada de estatísticas

### Arquivos de Saída

Cada execução gera:
- **JSON**: Dados brutos do K6 (`*-{protocol}-{server}-{date}.json`)
- **TXT**: Log completo do teste (`*-{protocol}-{server}-{date}.txt`)
- **HTML**: Relatório visual comparativo

## 🗄️ População de Dados

Para popular ambas as APIs com dados de teste:

```bash
npm run populate
```

O script cria:
- **15 usuários** com nomes brasileiros
- **30 músicas** (clássicos do rock)
- **10 playlists** temáticas
- **40-50 associações** música-playlist

### Dados Incluídos

**Músicas**:
- Queen - Bohemian Rhapsody
- Led Zeppelin - Stairway to Heaven
- The Beatles - Hey Jude, Let It Be, Yesterday
- Metallica - Nothing Else Matters, Enter Sandman
- AC/DC - Back in Black, Highway to Hell
- Pink Floyd - Wish You Were Here, Comfortably Numb
- E muito mais...

**Playlists**:
- Rock Classics
- Chill Vibes
- Workout Mix
- 80s Hits
- Road Trip
- Guitar Heroes
- Party Anthems

## 📁 Estrutura do Projeto

```
musicfy-k6/
├── src/                          # Testes K6
│   ├── load-test.ts             # REST C#
│   ├── rest-java-load-test.ts   # REST Java
│   ├── soap-load-test.ts        # SOAP C#
│   ├── soap-java-load-test.ts   # SOAP Java
│   ├── grpc-csharp-load-test.ts # gRPC C#
│   ├── grpc-java-load-test.ts   # gRPC Java
│   ├── graphql-load-test.ts     # GraphQL C#
│   └── graphql-java-load-test.ts# GraphQL Java
├── scripts/
│   ├── run-test.js              # Executor de testes
│   ├── compare-live.js          # Comparação com output ao vivo
│   ├── generate-html-from-json.js # Gerador de HTML
│   └── populate-data.js         # População de dados
├── results/                      # Resultados dos testes
├── .env.example                  # Exemplo de configuração
├── package.json
└── README.md
```

## 🔧 Troubleshooting

### Testes falhando com "connection refused"
Verifique se ambas as APIs estão rodando:
```bash
# C#
curl http://localhost:5252/api/users

# Java
curl http://localhost:8080/api/users
```

### gRPC com erro "no such host"
Verifique as URLs gRPC no `.env`:
```bash
CSHARP_GRPC_URL=localhost:9091  # Sem http://
JAVA_GRPC_URL=localhost:9090    # Sem http://
```

### GraphQL retornando erros
- C# usa campos lowercase: `users`, `musics`
- Java usa campos capitalized: `Users`, `Musics`

### Métricas aparecendo como N/A
Os testes Java tiveram a função `handleSummary` removida para compatibilidade com o script de comparação. Se você adicioná-la novamente, certifique-se de não retornar `{'stdout': ''}`.

## 📝 Scripts Disponíveis

```bash
# Testes individuais
npm run test:rest:csharp
npm run test:rest:java
npm run test:soap:csharp
npm run test:soap:java
npm run test:grpc:csharp
npm run test:grpc:java
npm run test:graphql:csharp
npm run test:graphql:java

# Comparações
npm run compare:rest
npm run compare:soap
npm run compare:grpc
npm run compare:graphql

# Utilitários
npm run populate            # Popula dados de teste
npm run html:from-json      # Gera HTML de JSONs existentes
```

## 📊 Comparações Visuais

### REST (JSON/HTTP)

![Comparação REST - Tempo de Resposta](docs/screenshots/rest-response-time.png)
![Comparação REST - Percentis](docs/screenshots/rest-percentiles.png)
![Comparação REST - Total de Requisições](docs/screenshots/rest-requests.png)

**Resultado**: Java foi **58.32% mais rápido** que C# no protocolo REST.

### SOAP (XML/HTTP)

![Comparação SOAP - Tempo de Resposta](docs/screenshots/soap-response-time.png)
![Comparação SOAP - Percentis](docs/screenshots/soap-percentiles.png)
![Comparação SOAP - Total de Requisições](docs/screenshots/soap-requests.png)

**Resultado**: As implementações SOAP apresentaram performance equilibrada.

### gRPC (Protocol Buffers)

![Comparação gRPC - Tempo de Resposta](docs/screenshots/grpc-response-time.png)
![Comparação gRPC - Percentis](docs/screenshots/grpc-percentiles.png)
![Comparação gRPC - Total de Requisições](docs/screenshots/grpc-requests.png)

**Resultado**: gRPC demonstrou a melhor performance absoluta entre todos os protocolos.

### GraphQL

![Comparação GraphQL - Tempo de Resposta](docs/screenshots/graphql-response-time.png)
![Comparação GraphQL - Percentis](docs/screenshots/graphql-percentiles.png)
![Comparação GraphQL - Total de Requisições](docs/screenshots/graphql-requests.png)

**Resultado**: Java foi **60.76% mais rápido** que C# no protocolo GraphQL.

---

**Nota**: Para adicionar os screenshots, coloque as imagens na pasta `docs/screenshots/` seguindo a nomenclatura acima.

## 📄 Licença

ISC
