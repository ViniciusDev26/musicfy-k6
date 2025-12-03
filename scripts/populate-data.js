#!/usr/bin/env node

/**
 * Script para popular os sistemas C# e Java com dados de teste
 * Cria usuários, músicas e playlists
 */

const https = require('https');
const http = require('http');

// Configuração das APIs
const CSHARP_URL = process.env.CSHARP_BASE_URL || 'http://localhost:5252';
const JAVA_URL = process.env.JAVA_BASE_URL || 'http://localhost:8080';

// Gera timestamp único para evitar duplicatas
const TIMESTAMP = Date.now();

// Dados de exemplo
const USERS = [
  { name: 'Alice Santos', email: `alice.${TIMESTAMP}@example.com`, age: 25 },
  { name: 'Bruno Silva', email: `bruno.${TIMESTAMP}@example.com`, age: 30 },
  { name: 'Carla Oliveira', email: `carla.${TIMESTAMP}@example.com`, age: 28 },
  { name: 'Daniel Costa', email: `daniel.${TIMESTAMP}@example.com`, age: 35 },
  { name: 'Elena Rodrigues', email: `elena.${TIMESTAMP}@example.com`, age: 22 },
  { name: 'Felipe Alves', email: `felipe.${TIMESTAMP}@example.com`, age: 27 },
  { name: 'Gabriela Lima', email: `gabriela.${TIMESTAMP}@example.com`, age: 24 },
  { name: 'Henrique Souza', email: `henrique.${TIMESTAMP}@example.com`, age: 31 },
  { name: 'Isabela Martins', email: `isabela.${TIMESTAMP}@example.com`, age: 26 },
  { name: 'João Pereira', email: `joao.${TIMESTAMP}@example.com`, age: 29 },
  { name: 'Karina Fernandes', email: `karina.${TIMESTAMP}@example.com`, age: 23 },
  { name: 'Lucas Barbosa', email: `lucas.${TIMESTAMP}@example.com`, age: 33 },
  { name: 'Marina Castro', email: `marina.${TIMESTAMP}@example.com`, age: 28 },
  { name: 'Nicolas Ribeiro', email: `nicolas.${TIMESTAMP}@example.com`, age: 30 },
  { name: 'Olivia Cardoso', email: `olivia.${TIMESTAMP}@example.com`, age: 25 }
];

const MUSICS = [
  { name: 'Bohemian Rhapsody', artist: 'Queen', duration: 354, audioUrl: 'https://example.com/queen-bohemian.mp3' },
  { name: 'Stairway to Heaven', artist: 'Led Zeppelin', duration: 482, audioUrl: 'https://example.com/led-zeppelin-stairway.mp3' },
  { name: 'Hotel California', artist: 'Eagles', duration: 391, audioUrl: 'https://example.com/eagles-california.mp3' },
  { name: 'Imagine', artist: 'John Lennon', duration: 183, audioUrl: 'https://example.com/lennon-imagine.mp3' },
  { name: 'Smells Like Teen Spirit', artist: 'Nirvana', duration: 301, audioUrl: 'https://example.com/nirvana-teen-spirit.mp3' },
  { name: 'Sweet Child O\' Mine', artist: 'Guns N\' Roses', duration: 356, audioUrl: 'https://example.com/gnr-sweet-child.mp3' },
  { name: 'Billie Jean', artist: 'Michael Jackson', duration: 294, audioUrl: 'https://example.com/mj-billie-jean.mp3' },
  { name: 'Like a Rolling Stone', artist: 'Bob Dylan', duration: 369, audioUrl: 'https://example.com/dylan-rolling-stone.mp3' },
  { name: 'Hey Jude', artist: 'The Beatles', duration: 431, audioUrl: 'https://example.com/beatles-hey-jude.mp3' },
  { name: 'Purple Haze', artist: 'Jimi Hendrix', duration: 170, audioUrl: 'https://example.com/hendrix-purple-haze.mp3' },
  { name: 'Born to Run', artist: 'Bruce Springsteen', duration: 270, audioUrl: 'https://example.com/springsteen-born-to-run.mp3' },
  { name: 'Let It Be', artist: 'The Beatles', duration: 243, audioUrl: 'https://example.com/beatles-let-it-be.mp3' },
  { name: 'Wonderwall', artist: 'Oasis', duration: 258, audioUrl: 'https://example.com/oasis-wonderwall.mp3' },
  { name: 'Come Together', artist: 'The Beatles', duration: 259, audioUrl: 'https://example.com/beatles-come-together.mp3' },
  { name: 'Yesterday', artist: 'The Beatles', duration: 123, audioUrl: 'https://example.com/beatles-yesterday.mp3' },
  { name: 'Wish You Were Here', artist: 'Pink Floyd', duration: 334, audioUrl: 'https://example.com/pink-floyd-wish.mp3' },
  { name: 'Nothing Else Matters', artist: 'Metallica', duration: 388, audioUrl: 'https://example.com/metallica-nothing.mp3' },
  { name: 'One', artist: 'Metallica', duration: 447, audioUrl: 'https://example.com/metallica-one.mp3' },
  { name: 'November Rain', artist: 'Guns N\' Roses', duration: 537, audioUrl: 'https://example.com/gnr-november-rain.mp3' },
  { name: 'Don\'t Stop Believin\'', artist: 'Journey', duration: 251, audioUrl: 'https://example.com/journey-believin.mp3' },
  { name: 'Sweet Home Alabama', artist: 'Lynyrd Skynyrd', duration: 284, audioUrl: 'https://example.com/skynyrd-alabama.mp3' },
  { name: 'Crazy Train', artist: 'Ozzy Osbourne', duration: 295, audioUrl: 'https://example.com/ozzy-crazy-train.mp3' },
  { name: 'Enter Sandman', artist: 'Metallica', duration: 331, audioUrl: 'https://example.com/metallica-sandman.mp3' },
  { name: 'Back in Black', artist: 'AC/DC', duration: 255, audioUrl: 'https://example.com/acdc-back-in-black.mp3' },
  { name: 'Thunder', artist: 'AC/DC', duration: 292, audioUrl: 'https://example.com/acdc-thunder.mp3' },
  { name: 'Highway to Hell', artist: 'AC/DC', duration: 208, audioUrl: 'https://example.com/acdc-highway.mp3' },
  { name: 'Paradise City', artist: 'Guns N\' Roses', duration: 406, audioUrl: 'https://example.com/gnr-paradise.mp3' },
  { name: 'Another Brick in the Wall', artist: 'Pink Floyd', duration: 397, audioUrl: 'https://example.com/pink-floyd-brick.mp3' },
  { name: 'Comfortably Numb', artist: 'Pink Floyd', duration: 382, audioUrl: 'https://example.com/pink-floyd-numb.mp3' },
  { name: 'Dream On', artist: 'Aerosmith', duration: 265, audioUrl: 'https://example.com/aerosmith-dream.mp3' }
];

const PLAYLISTS = [
  { name: 'Rock Classics', description: 'The best rock songs of all time' },
  { name: 'Chill Vibes', description: 'Relaxing music for any occasion' },
  { name: 'Workout Mix', description: 'High energy songs to power your workout' },
  { name: '80s Hits', description: 'Greatest hits from the 80s' },
  { name: 'Road Trip', description: 'Perfect songs for a long drive' },
  { name: 'Acoustic Sessions', description: 'Unplugged and acoustic versions' },
  { name: 'Guitar Heroes', description: 'Best guitar solos ever' },
  { name: 'Party Anthems', description: 'Songs to get the party started' },
  { name: 'Sunday Morning', description: 'Easy listening for lazy mornings' },
  { name: 'Metal Masters', description: 'Heavy metal classics' }
];

// Função para fazer requisições HTTP
function makeRequest(url, method, data = null) {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(url);
    const isHttps = parsedUrl.protocol === 'https:';
    const lib = isHttps ? https : http;

    const options = {
      hostname: parsedUrl.hostname,
      port: parsedUrl.port || (isHttps ? 443 : 80),
      path: parsedUrl.pathname + parsedUrl.search,
      method: method,
      headers: {
        'Content-Type': 'application/json'
      }
    };

    if (data && method !== 'GET') {
      const payload = JSON.stringify(data);
      options.headers['Content-Length'] = Buffer.byteLength(payload);
    }

    const req = lib.request(options, (res) => {
      let responseData = '';

      res.on('data', (chunk) => {
        responseData += chunk;
      });

      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try {
            resolve({
              status: res.statusCode,
              data: responseData ? JSON.parse(responseData) : null
            });
          } catch (e) {
            resolve({
              status: res.statusCode,
              data: responseData
            });
          }
        } else {
          reject({
            status: res.statusCode,
            message: responseData
          });
        }
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    if (data && method !== 'GET') {
      req.write(JSON.stringify(data));
    }

    req.end();
  });
}

// Função auxiliar para calcular birthDate a partir da idade
function getBirthDateFromAge(age) {
  const currentYear = new Date().getFullYear();
  const birthYear = currentYear - age;
  return `${birthYear}-01-01`; // Usa 1 de janeiro como data padrão
}

// Função para popular um sistema
async function populateSystem(baseUrl, systemName) {
  console.log(`\n╔════════════════════════════════════════════════════════╗`);
  console.log(`║  Populando Sistema: ${systemName.padEnd(33)}║`);
  console.log(`╚════════════════════════════════════════════════════════╝`);
  console.log(`URL: ${baseUrl}\n`);

  const createdUsers = [];
  const createdMusics = [];
  const createdPlaylists = [];
  const isJava = systemName === 'Java';

  try {
    // 1. Criar usuários
    console.log('👤 Criando usuários...');
    for (const user of USERS) {
      try {
        // Java usa birthDate, C# usa age
        const userData = isJava
          ? { name: user.name, email: user.email, birthDate: getBirthDateFromAge(user.age) }
          : user;

        const response = await makeRequest(`${baseUrl}/api/users`, 'POST', userData);
        createdUsers.push(response.data);
        process.stdout.write('.');
      } catch (error) {
        process.stdout.write('x');
      }
    }
    console.log(`\n   ✓ ${createdUsers.length}/${USERS.length} usuários criados`);

    // 2. Criar músicas
    console.log('\n🎵 Criando músicas...');
    for (const music of MUSICS) {
      try {
        const response = await makeRequest(`${baseUrl}/api/musics`, 'POST', music);
        createdMusics.push(response.data);
        process.stdout.write('.');
      } catch (error) {
        process.stdout.write('x');
      }
    }
    console.log(`\n   ✓ ${createdMusics.length}/${MUSICS.length} músicas criadas`);

    // 3. Criar playlists com músicas
    console.log('\n📋 Criando playlists com músicas...');
    let totalSongsInPlaylists = 0;
    for (let i = 0; i < PLAYLISTS.length && i < createdUsers.length; i++) {
      try {
        // Selecionar 3-7 músicas aleatórias para esta playlist
        const numSongs = Math.floor(Math.random() * 5) + 3;
        const shuffledMusics = [...createdMusics].sort(() => Math.random() - 0.5);
        const selectedMusicIds = shuffledMusics.slice(0, numSongs).map(m => m.id);

        const playlist = {
          name: PLAYLISTS[i].name,
          userId: createdUsers[i].id,
          musicIds: selectedMusicIds
        };

        const response = await makeRequest(`${baseUrl}/api/playlists`, 'POST', playlist);
        createdPlaylists.push(response.data);
        totalSongsInPlaylists += selectedMusicIds.length;
        process.stdout.write('.');
      } catch (error) {
        process.stdout.write('x');
      }
    }
    console.log(`\n   ✓ ${createdPlaylists.length}/${PLAYLISTS.length} playlists criadas`);
    console.log(`   ✓ ${totalSongsInPlaylists} associações música-playlist criadas`);

    console.log(`\n✅ ${systemName} populado com sucesso!`);
    console.log(`   - ${createdUsers.length} usuários`);
    console.log(`   - ${createdMusics.length} músicas`);
    console.log(`   - ${createdPlaylists.length} playlists`);
    console.log(`   - ${totalSongsInPlaylists} associações música-playlist`);

    return {
      users: createdUsers.length,
      musics: createdMusics.length,
      playlists: createdPlaylists.length,
      associations: totalSongsInPlaylists
    };

  } catch (error) {
    console.error(`\n❌ Erro ao popular ${systemName}:`, error.message || error);
    throw error;
  }
}

// Função principal
async function main() {
  console.log('╔════════════════════════════════════════════════════════╗');
  console.log('║     SCRIPT DE POPULAÇÃO DE DADOS - MUSICFY            ║');
  console.log('╚════════════════════════════════════════════════════════╝');

  const systems = [
    { url: CSHARP_URL, name: 'C#' },
    { url: JAVA_URL, name: 'Java' }
  ];

  const results = {};

  for (const system of systems) {
    try {
      results[system.name] = await populateSystem(system.url, system.name);

      // Aguarda 2 segundos entre sistemas
      if (systems.indexOf(system) < systems.length - 1) {
        console.log('\n⏳ Aguardando 2 segundos antes do próximo sistema...\n');
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    } catch (error) {
      console.error(`\n❌ Falha ao popular ${system.name}`);
      results[system.name] = null;
    }
  }

  // Resumo final
  console.log('\n╔════════════════════════════════════════════════════════╗');
  console.log('║              RESUMO DA POPULAÇÃO                       ║');
  console.log('╚════════════════════════════════════════════════════════╝\n');

  console.log('┌────────────┬──────────┬─────────┬───────────┬──────────────┐');
  console.log('│ Sistema    │ Usuários │ Músicas │ Playlists │ Associações  │');
  console.log('├────────────┼──────────┼─────────┼───────────┼──────────────┤');

  for (const [name, result] of Object.entries(results)) {
    if (result) {
      console.log(`│ ${name.padEnd(10)} │ ${String(result.users).padStart(8)} │ ${String(result.musics).padStart(7)} │ ${String(result.playlists).padStart(9)} │ ${String(result.associations).padStart(12)} │`);
    } else {
      console.log(`│ ${name.padEnd(10)} │ ${'-'.padStart(8)} │ ${'-'.padStart(7)} │ ${'-'.padStart(9)} │ ${'-'.padStart(12)} │`);
    }
  }
  console.log('└────────────┴──────────┴─────────┴───────────┴──────────────┘\n');

  const allSuccess = Object.values(results).every(r => r !== null);
  if (allSuccess) {
    console.log('🎉 Todos os sistemas foram populados com sucesso!\n');
    process.exit(0);
  } else {
    console.log('⚠️  Alguns sistemas falharam ao serem populados.\n');
    process.exit(1);
  }
}

// Executa o script
main().catch(error => {
  console.error('\n❌ Erro fatal:', error);
  process.exit(1);
});
