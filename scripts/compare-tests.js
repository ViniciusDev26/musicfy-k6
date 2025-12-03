#!/usr/bin/env node

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// Configuração das APIs
const CSHARP_URL = 'http://localhost:5252';
const JAVA_URL = 'http://localhost:8080';

// Pega o protocolo do argumento (rest, soap, grpc, graphql)
const protocol = process.argv[2];

const validProtocols = ['rest', 'soap', 'grpc', 'graphql'];

if (!protocol || !validProtocols.includes(protocol)) {
  console.error('Uso: node compare-tests.js [rest|soap|grpc|graphql]');
  console.error('Exemplo: node compare-tests.js rest');
  process.exit(1);
}

// Define os arquivos de teste baseado no protocolo
const testFiles = {
  'rest': {
    csharp: 'src/load-test.ts',
    java: 'src/rest-java-load-test.ts'
  },
  'soap': {
    csharp: 'src/soap-load-test.ts',
    java: 'src/soap-java-load-test.ts'
  },
  'grpc': {
    csharp: 'src/grpc-csharp-load-test.ts',
    java: 'src/grpc-java-load-test.ts'
  },
  'graphql': {
    csharp: 'src/graphql-load-test.ts',
    java: 'src/graphql-java-load-test.ts'
  }
};

// Cria diretório para resultados se não existir
const resultsDir = path.join(__dirname, '../results');
if (!fs.existsSync(resultsDir)) {
  fs.mkdirSync(resultsDir, { recursive: true });
}

const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];
const csharpResultFile = path.join(resultsDir, `${protocol}-csharp-${timestamp}.json`);
const javaResultFile = path.join(resultsDir, `${protocol}-java-${timestamp}.json`);

console.log('╔════════════════════════════════════════════════════════╗');
console.log('║     COMPARAÇÃO DE PERFORMANCE: C# vs Java              ║');
console.log('╚════════════════════════════════════════════════════════╝');
console.log(`Protocolo: ${protocol.toUpperCase()}`);
console.log(`Timestamp: ${timestamp}`);
console.log('');

// Executa teste C#
console.log('🚀 Executando teste C#...');
console.log(`   URL: ${CSHARP_URL}`);
console.log(`   Arquivo: ${testFiles[protocol].csharp}`);
console.log('');

try {
  const csharpCommand = `k6 run --compatibility-mode=base --out json=${csharpResultFile} -e BASE_URL=${CSHARP_URL} -e CSHARP_GRPC_URL=localhost:9091 ${testFiles[protocol].csharp}`;

  execSync(csharpCommand, {
    stdio: 'inherit',
    cwd: path.join(__dirname, '..')
  });

  console.log('✅ Teste C# concluído!\n');
} catch (error) {
  console.error('❌ Erro ao executar teste C#\n');
}

// Aguarda um pouco entre os testes
console.log('⏳ Aguardando 5 segundos antes do próximo teste...\n');
execSync('sleep 5');

// Executa teste Java
console.log('🚀 Executando teste Java...');
console.log(`   URL: ${JAVA_URL}`);
console.log(`   Arquivo: ${testFiles[protocol].java}`);
console.log('');

try {
  const javaCommand = `k6 run --compatibility-mode=base --out json=${javaResultFile} -e BASE_URL=${JAVA_URL} -e JAVA_GRPC_URL=localhost:9090 ${testFiles[protocol].java}`;

  execSync(javaCommand, {
    stdio: 'inherit',
    cwd: path.join(__dirname, '..')
  });

  console.log('✅ Teste Java concluído!\n');
} catch (error) {
  console.error('❌ Erro ao executar teste Java\n');
}

console.log('╔════════════════════════════════════════════════════════╗');
console.log('║              TESTES CONCLUÍDOS                         ║');
console.log('╚════════════════════════════════════════════════════════╝');
console.log('📊 Gerando comparação...\n');

// Executa script de análise
try {
  execSync(`node ${path.join(__dirname, 'analyze-results.js')} ${protocol} ${csharpResultFile} ${javaResultFile}`, {
    stdio: 'inherit',
    cwd: path.join(__dirname, '..')
  });
} catch (error) {
  console.error('❌ Erro ao gerar análise comparativa');
}

console.log(`\n📁 Resultados salvos em:`);
console.log(`   C#: ${csharpResultFile}`);
console.log(`   Java: ${javaResultFile}`);
