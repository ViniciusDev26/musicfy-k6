#!/usr/bin/env node

/**
 * Script alternativo que usa o sumário do K6 ao invés de processar JSONs grandes
 * Executa os testes e captura apenas o sumário final
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// Configuração das APIs
const CSHARP_URL = 'http://localhost:5252';
const JAVA_URL = 'http://localhost:8080';

// Pega o protocolo do argumento
const protocol = process.argv[2];

const validProtocols = ['rest', 'soap', 'grpc', 'graphql'];

if (!protocol || !validProtocols.includes(protocol)) {
  console.error('Uso: node summary-from-k6.js [rest|soap|grpc|graphql]');
  console.error('Exemplo: node summary-from-k6.js rest');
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

console.log('╔════════════════════════════════════════════════════════╗');
console.log('║     COMPARAÇÃO DE PERFORMANCE: C# vs Java              ║');
console.log('╚════════════════════════════════════════════════════════╝');
console.log(`Protocolo: ${protocol.toUpperCase()}`);
console.log('');

// Executa teste C#
console.log('🚀 Executando teste C#...');
console.log(`   URL: ${CSHARP_URL}`);
console.log('');

let csharpOutput = '';
try {
  const csharpCommand = `k6 run --compatibility-mode=base -e BASE_URL=${CSHARP_URL} -e CSHARP_GRPC_URL=localhost:9091 ${testFiles[protocol].csharp}`;

  csharpOutput = execSync(csharpCommand, {
    cwd: path.join(__dirname, '..'),
    encoding: 'utf-8',
    stdio: 'inherit', // Mostra output em tempo real
    maxBuffer: 50 * 1024 * 1024 // 50MB
  }).toString();

  console.log('✅ Teste C# concluído!\n');
} catch (error) {
  console.error('❌ Erro ao executar teste C#');
  // Quando stdio é 'inherit', o output não fica disponível no error
  csharpOutput = '';
}

// Aguarda entre os testes
console.log('⏳ Aguardando 5 segundos antes do próximo teste...\n');
execSync('sleep 5');

// Executa teste Java
console.log('🚀 Executando teste Java...');
console.log(`   URL: ${JAVA_URL}`);
console.log('');

let javaOutput = '';
try {
  const javaCommand = `k6 run --compatibility-mode=base -e BASE_URL=${JAVA_URL} -e JAVA_GRPC_URL=localhost:9090 ${testFiles[protocol].java}`;

  javaOutput = execSync(javaCommand, {
    cwd: path.join(__dirname, '..'),
    encoding: 'utf-8',
    maxBuffer: 50 * 1024 * 1024 // 50MB
  });

  console.log('✅ Teste Java concluído!\n');
} catch (error) {
  console.error('❌ Erro ao executar teste Java');
  javaOutput = error.stdout || '';
}

console.log('╔════════════════════════════════════════════════════════╗');
console.log('║              COMPARAÇÃO DE RESULTADOS                  ║');
console.log('╚════════════════════════════════════════════════════════╝\n');

// Salva outputs em arquivos
const resultsDir = path.join(__dirname, '../results');
if (!fs.existsSync(resultsDir)) {
  fs.mkdirSync(resultsDir, { recursive: true });
}

const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];
const csharpFile = path.join(resultsDir, `summary-${protocol}-csharp-${timestamp}.txt`);
const javaFile = path.join(resultsDir, `summary-${protocol}-java-${timestamp}.txt`);

fs.writeFileSync(csharpFile, csharpOutput);
fs.writeFileSync(javaFile, javaOutput);

console.log(`📁 Resultados salvos:`);
console.log(`   C#: ${csharpFile}`);
console.log(`   Java: ${javaFile}`);
console.log('');

// Extrai métricas simples dos outputs
function extractMetrics(output) {
  const metrics = {};

  const lines = output.split('\n');
  lines.forEach(line => {
    // http_req_duration
    const durationMatch = line.match(/http_req_duration.*avg=([\d.]+\w+).*p\(95\)=([\d.]+\w+).*p\(99\)=([\d.]+\w+)/);
    if (durationMatch) {
      metrics.avg = durationMatch[1];
      metrics.p95 = durationMatch[2];
      metrics.p99 = durationMatch[3];
    }

    // http_reqs
    const reqsMatch = line.match(/http_reqs\.*\s+([\d.]+)/);
    if (reqsMatch) {
      metrics.requests = reqsMatch[1];
    }

    // checks
    const checksMatch = line.match(/checks\.*\s+([\d.]+)%/);
    if (checksMatch) {
      metrics.checks = checksMatch[1] + '%';
    }
  });

  return metrics;
}

const csharpMetrics = extractMetrics(csharpOutput);
const javaMetrics = extractMetrics(javaOutput);

console.log('┌─────────────────────────────────────────────────────┐');
console.log('│ RESUMO COMPARATIVO                                  │');
console.log('├─────────────────────────────────────────────────────┤');
console.log(`│                    │      C#       │     Java      │`);
console.log('├─────────────────────────────────────────────────────┤');
console.log(`│ Tempo Médio        │ ${(csharpMetrics.avg || 'N/A').padStart(12)} │ ${(javaMetrics.avg || 'N/A').padStart(12)} │`);
console.log(`│ P95                │ ${(csharpMetrics.p95 || 'N/A').padStart(12)} │ ${(javaMetrics.p95 || 'N/A').padStart(12)} │`);
console.log(`│ P99                │ ${(csharpMetrics.p99 || 'N/A').padStart(12)} │ ${(javaMetrics.p99 || 'N/A').padStart(12)} │`);
console.log(`│ Requisições        │ ${(csharpMetrics.requests || 'N/A').padStart(12)} │ ${(javaMetrics.requests || 'N/A').padStart(12)} │`);
console.log(`│ Taxa de Sucesso    │ ${(csharpMetrics.checks || 'N/A').padStart(12)} │ ${(javaMetrics.checks || 'N/A').padStart(12)} │`);
console.log('└─────────────────────────────────────────────────────┘');
console.log('');

console.log('💡 Dica: Para análise detalhada, veja os arquivos de output salvos.');
