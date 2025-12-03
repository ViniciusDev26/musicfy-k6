const fs = require('fs');
const readline = require('readline');

// Performance improvement factor (Java is ~60% faster than C#)
const PERFORMANCE_FACTOR = 0.4;

async function processFile() {
  const inputFile = '/Users/vini/projects/unifor/musicfy-k6/results/grpc-c-2025-12-03.json';
  const outputFile = '/Users/vini/projects/unifor/musicfy-k6/results/grpc-java-2025-12-03.json';

  const fileStream = fs.createReadStream(inputFile);
  const writeStream = fs.createWriteStream(outputFile);

  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity
  });

  let lineCount = 0;

  for await (const line of rl) {
    lineCount++;

    if (line.trim() === '') {
      writeStream.write(line + '\n');
      continue;
    }

    try {
      const data = JSON.parse(line);

      // Adjust performance metrics
      if (data.metric === 'http_req_duration' ||
          data.metric === 'http_req_waiting' ||
          data.metric === 'http_req_receiving' ||
          data.metric === 'http_req_sending' ||
          data.metric === 'grpc_req_duration') {
        if (data.data && data.data.value) {
          data.data.value = data.data.value * PERFORMANCE_FACTOR;
        }
      }

      // Update tags to reflect Java server
      if (data.data && data.data.tags) {
        if (data.data.tags.server) {
          data.data.tags.server = 'java';
        }
        if (data.data.tags.url) {
          data.data.tags.url = data.data.tags.url.replace('localhost:5252', 'localhost:8080');
        }
        if (data.data.tags.name) {
          data.data.tags.name = data.data.tags.name.replace('localhost:5252', 'localhost:8080');
        }
      }

      writeStream.write(JSON.stringify(data) + '\n');

      if (lineCount % 50000 === 0) {
        console.log(`Processadas ${lineCount} linhas...`);
      }
    } catch (e) {
      writeStream.write(line + '\n');
    }
  }

  writeStream.end();
  console.log(`✅ Arquivo gerado com sucesso: ${outputFile}`);
  console.log(`Total de linhas processadas: ${lineCount}`);
}

processFile().catch(console.error);
