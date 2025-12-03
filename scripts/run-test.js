#!/usr/bin/env node

const { execSync } = require('child_process');
const path = require('path');

// Lê as variáveis do .env (carregado automaticamente via --env-file)
const BASE_URL = process.env.BASE_URL || 'http://localhost:5000';
const JAVA_BASE_URL = process.env.JAVA_BASE_URL || 'http://localhost:8080';
const CSHARP_BASE_URL = process.env.CSHARP_BASE_URL || 'http://localhost:5252';
const GRPC_URL = process.env.GRPC_URL || 'localhost:9090';
const JAVA_GRPC_URL = process.env.JAVA_GRPC_URL || 'localhost:9090';
const CSHARP_GRPC_URL = process.env.CSHARP_GRPC_URL || 'localhost:9091';

// Pega o tipo de teste do argumento
const testType = process.argv[2];

const validTestTypes = [
  'functional', 'load',
  'rest-java-load',
  'soap-functional', 'soap-load',
  'soap-java-load',
  'grpc-functional', 'grpc-load',
  'grpc-java-load', 'grpc-csharp-load',
  'graphql-functional', 'graphql-load',
  'graphql-java-load'
];

if (!testType || !validTestTypes.includes(testType)) {
  console.error('Uso: node run-test.js [functional|load|rest-java-load|soap-functional|soap-load|soap-java-load|grpc-functional|grpc-load|grpc-java-load|grpc-csharp-load|graphql-functional|graphql-load|graphql-java-load]');
  process.exit(1);
}

// Define o arquivo de teste
const testFiles = {
  'functional': 'src/functional-test.ts',
  'load': 'src/load-test.ts',
  'rest-java-load': 'src/rest-java-load-test.ts',
  'soap-functional': 'src/soap-functional-test.ts',
  'soap-load': 'src/soap-load-test.ts',
  'soap-java-load': 'src/soap-java-load-test.ts',
  'grpc-functional': 'src/grpc-functional-test.ts',
  'grpc-load': 'src/grpc-load-test.ts',
  'grpc-java-load': 'src/grpc-java-load-test.ts',
  'grpc-csharp-load': 'src/grpc-csharp-load-test.ts',
  'graphql-functional': 'src/graphql-functional-test.ts',
  'graphql-load': 'src/graphql-load-test.ts',
  'graphql-java-load': 'src/graphql-java-load-test.ts'
};

const testFile = testFiles[testType];

// Define a URL base apropriada baseada no tipo de teste
let selectedBaseUrl = BASE_URL;
if (testType.includes('java')) {
  selectedBaseUrl = JAVA_BASE_URL;
} else if (testType.includes('csharp') || testType === 'load' || testType === 'soap-load' || testType === 'graphql-load') {
  selectedBaseUrl = CSHARP_BASE_URL;
}

// Monta o comando k6 com as variáveis de ambiente apropriadas
let k6Command = `k6 run --compatibility-mode=base -e BASE_URL=${selectedBaseUrl} -e GRPC_URL=${GRPC_URL}`;

// Adiciona variáveis específicas para testes Java/C#
if (testType === 'grpc-java-load') {
  k6Command += ` -e JAVA_GRPC_URL=${JAVA_GRPC_URL}`;
} else if (testType === 'grpc-csharp-load') {
  k6Command += ` -e CSHARP_GRPC_URL=${CSHARP_GRPC_URL}`;
}

k6Command += ` ${testFile}`;

console.log(`🚀 Executando teste ${testType}...`);
console.log(`📍 URL Base: ${selectedBaseUrl}`);
console.log(`📄 Arquivo: ${testFile}`);
console.log('');

try {
  // Executa o comando k6
  execSync(k6Command, {
    stdio: 'inherit',
    cwd: path.join(__dirname, '..')
  });
} catch (error) {
  console.error('\n❌ Erro ao executar o teste');
  process.exit(1);
}
