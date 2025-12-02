#!/usr/bin/env node

const { execSync } = require('child_process');
const path = require('path');

// Lê a variável BASE_URL do .env (carregado automaticamente via --env-file)
const BASE_URL = process.env.BASE_URL || 'http://localhost:5000';

// Pega o tipo de teste do argumento
const testType = process.argv[2];

const validTestTypes = ['functional', 'load', 'soap-functional', 'soap-load', 'grpc-functional', 'grpc-load', 'graphql-functional', 'graphql-load'];

if (!testType || !validTestTypes.includes(testType)) {
  console.error('Uso: node run-test.js [functional|load|soap-functional|soap-load|grpc-functional|grpc-load|graphql-functional|graphql-load]');
  process.exit(1);
}

// Define o arquivo de teste
const testFiles = {
  'functional': 'src/functional-test.ts',
  'load': 'src/load-test.ts',
  'soap-functional': 'src/soap-functional-test.ts',
  'soap-load': 'src/soap-load-test.ts',
  'grpc-functional': 'src/grpc-functional-test.ts',
  'grpc-load': 'src/grpc-load-test.ts',
  'graphql-functional': 'src/graphql-functional-test.ts',
  'graphql-load': 'src/graphql-load-test.ts'
};

const testFile = testFiles[testType];

// Monta o comando k6
const k6Command = `k6 run --compatibility-mode=base -e BASE_URL=${BASE_URL} ${testFile}`;

console.log(`🚀 Executando teste ${testType}...`);
console.log(`📍 URL Base: ${BASE_URL}`);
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
