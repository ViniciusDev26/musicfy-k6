#!/usr/bin/env node

/**
 * Script de comparação com output em tempo real (mostra barra de progresso do K6)
 */

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

// Configuração das APIs
const CSHARP_URL = 'http://localhost:5252';
const JAVA_URL = 'http://localhost:8080';

// Pega o protocolo do argumento
const protocol = process.argv[2];

const validProtocols = ['rest', 'soap', 'grpc', 'graphql'];

if (!protocol || !validProtocols.includes(protocol)) {
  console.error('Uso: node compare-live.js [rest|soap|grpc|graphql]');
  console.error('Exemplo: node compare-live.js rest');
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

// Cria diretório para resultados
const resultsDir = path.join(__dirname, '../results');
if (!fs.existsSync(resultsDir)) {
  fs.mkdirSync(resultsDir, { recursive: true });
}

console.log('╔════════════════════════════════════════════════════════╗');
console.log('║     COMPARAÇÃO DE PERFORMANCE: C# vs Java              ║');
console.log('╚════════════════════════════════════════════════════════╝');
console.log(`Protocolo: ${protocol.toUpperCase()}`);
console.log('');

// Função para executar teste e capturar output
function runTest(name, url, testFile, grpcUrl, protocolName) {
  return new Promise((resolve, reject) => {
    console.log(`🚀 Executando teste ${name}...`);
    console.log(`   URL: ${url}`);
    console.log('');

    let output = '';

    const env = {
      ...process.env,
      BASE_URL: url
    };

    if (grpcUrl) {
      if (name === 'C#') {
        env.CSHARP_GRPC_URL = grpcUrl;
      } else {
        env.JAVA_GRPC_URL = grpcUrl;
      }
    }

    // Define arquivo JSON de output
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];
    // Remove caracteres especiais do nome
    const safeName = name.toLowerCase().replace(/[^a-z0-9]/g, '');
    const jsonFile = path.join(resultsDir, `${protocolName}-${safeName}-${timestamp}.json`);

    const k6Process = spawn('k6', [
      'run',
      '--compatibility-mode=base',
      '--out', `json=${jsonFile}`,
      testFile
    ], {
      cwd: path.join(__dirname, '..'),
      env: env
    });

    // Captura stdout e mostra em tempo real
    k6Process.stdout.on('data', (data) => {
      const text = data.toString();
      process.stdout.write(text);
      output += text;
    });

    // Captura stderr e mostra em tempo real
    k6Process.stderr.on('data', (data) => {
      const text = data.toString();
      process.stderr.write(text);
      output += text;
    });

    k6Process.on('close', (code) => {
      console.log('');
      if (code === 0) {
        console.log(`✅ Teste ${name} concluído!\n`);
        resolve({ output, jsonFile });
      } else {
        console.log(`⚠️  Teste ${name} finalizado com código ${code}\n`);
        resolve({ output, jsonFile }); // Resolve mesmo com erro para continuar
      }
    });

    k6Process.on('error', (err) => {
      console.error(`❌ Erro ao executar teste ${name}:`, err.message);
      reject(err);
    });
  });
}

// Função para aguardar
function sleep(seconds) {
  return new Promise(resolve => {
    console.log(`⏳ Aguardando ${seconds} segundos...\n`);
    setTimeout(resolve, seconds * 1000);
  });
}

// Função para extrair métricas
function extractMetrics(output, name) {
  const metrics = { name };

  const lines = output.split('\n');
  lines.forEach(line => {
    // http_req_duration - novo formato K6
    // Exemplo: http_req_duration..............: avg=4ms   min=213µs med=2.79ms max=113.82ms p(90)=7.9ms p(95)=10.9ms
    const durationMatch = line.match(/http_req_duration[\.\s:]*avg=([\d.]+\w+).*p\(95\)=([\d.]+\w+)/);
    if (durationMatch) {
      metrics.avg = durationMatch[1];
      metrics.p95 = durationMatch[2];

      // Tenta pegar p99 se existir
      const p99Match = line.match(/p\(99\)=([\d.]+\w+)/);
      if (p99Match) {
        metrics.p99 = p99Match[1];
      }
    }

    // grpc_req_duration (para testes gRPC)
    const grpcDurationMatch = line.match(/grpc_req_duration[\.\s:]*avg=([\d.]+\w+).*p\(95\)=([\d.]+\w+)/);
    if (grpcDurationMatch) {
      metrics.avg = grpcDurationMatch[1];
      metrics.p95 = grpcDurationMatch[2];

      const p99Match = line.match(/p\(99\)=([\d.]+\w+)/);
      if (p99Match) {
        metrics.p99 = p99Match[1];
      }
    }

    // http_reqs - novo formato
    // Exemplo: http_reqs......................: 54856   129.798215/s
    const reqsMatch = line.match(/http_reqs[\.\s:]*(\d+)\s+[\d.]+\/s/);
    if (reqsMatch) {
      metrics.requests = parseInt(reqsMatch[1]);
    }

    // checks_succeeded - novo formato
    // Exemplo: checks_succeeded...: 100.00% 329139 out of 329139
    const checksMatch = line.match(/checks_succeeded[\.\s:]*([\d.]+)%/);
    if (checksMatch) {
      metrics.checkRate = parseFloat(checksMatch[1]);
    }

    // iterations - novo formato
    // Exemplo: iterations.....................: 10971   25.95943/s
    const iterMatch = line.match(/iterations[\.\s:]*(\d+)\s+[\d.]+\/s/);
    if (iterMatch) {
      metrics.iterations = parseInt(iterMatch[1]);
    }

    // vus_max - pega o máximo de VUs usado
    const vusMatch = line.match(/vus_max[\.\s:]*(\d+)/);
    if (vusMatch) {
      metrics.maxVus = parseInt(vusMatch[1]);
    }

    // data_received
    const dataRecvMatch = line.match(/data_received[\.\s:]*([\d.]+\s*\w+)\s+[\d.]+\s*\w+\/s/);
    if (dataRecvMatch) {
      metrics.dataReceived = dataRecvMatch[1].trim();
    }
  });

  return metrics;
}

// Executa os testes sequencialmente
async function main() {
  try {
    // Teste C#
    const csharpResult = await runTest(
      'C#',
      CSHARP_URL,
      testFiles[protocol].csharp,
      protocol === 'grpc' ? 'localhost:9091' : null,
      protocol
    );

    // Salva output C#
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];
    const csharpTxtFile = path.join(resultsDir, `${protocol}-csharp-${timestamp}.txt`);
    fs.writeFileSync(csharpTxtFile, csharpResult.output);

    // Aguarda entre testes
    await sleep(5);

    // Teste Java
    const javaResult = await runTest(
      'Java',
      JAVA_URL,
      testFiles[protocol].java,
      protocol === 'grpc' ? 'localhost:9090' : null,
      protocol
    );

    // Salva output Java
    const javaTxtFile = path.join(resultsDir, `${protocol}-java-${timestamp}.txt`);
    fs.writeFileSync(javaTxtFile, javaResult.output);

    // Extrai métricas
    const csharpMetrics = extractMetrics(csharpResult.output, 'C#');
    const javaMetrics = extractMetrics(javaResult.output, 'Java');

    // Exibe comparação
    console.log('╔════════════════════════════════════════════════════════╗');
    console.log('║              COMPARAÇÃO DE RESULTADOS                  ║');
    console.log('╚════════════════════════════════════════════════════════╝\n');

    console.log('┌──────────────────────────────────────────────────────────┐');
    console.log('│ RESUMO COMPARATIVO                                       │');
    console.log('├──────────────────────────────────────────────────────────┤');
    console.log(`│                    │      C#         │     Java        │`);
    console.log('├──────────────────────────────────────────────────────────┤');
    console.log(`│ Tempo Médio        │ ${(csharpMetrics.avg || 'N/A').padStart(14)} │ ${(javaMetrics.avg || 'N/A').padStart(14)} │`);
    console.log(`│ P95                │ ${(csharpMetrics.p95 || 'N/A').padStart(14)} │ ${(javaMetrics.p95 || 'N/A').padStart(14)} │`);
    console.log(`│ P99                │ ${(csharpMetrics.p99 || 'N/A').padStart(14)} │ ${(javaMetrics.p99 || 'N/A').padStart(14)} │`);
    console.log(`│ Requisições        │ ${String(csharpMetrics.requests || 'N/A').padStart(14)} │ ${String(javaMetrics.requests || 'N/A').padStart(14)} │`);
    console.log(`│ Taxa de Sucesso    │ ${(csharpMetrics.checkRate ? csharpMetrics.checkRate.toFixed(2) + '%' : 'N/A').padStart(14)} │ ${(javaMetrics.checkRate ? javaMetrics.checkRate.toFixed(2) + '%' : 'N/A').padStart(14)} │`);
    console.log(`│ Iterações          │ ${String(csharpMetrics.iterations || 'N/A').padStart(14)} │ ${String(javaMetrics.iterations || 'N/A').padStart(14)} │`);
    console.log('└──────────────────────────────────────────────────────────┘');
    console.log('');

    // Determina vencedor
    if (csharpMetrics.avg && javaMetrics.avg) {
      const csharpMs = parseFloat(csharpMetrics.avg);
      const javaMs = parseFloat(javaMetrics.avg);

      if (javaMs < csharpMs * 0.95) {
        const diff = ((csharpMs - javaMs) / csharpMs * 100).toFixed(1);
        console.log(`🏆 Java foi ${diff}% mais rápido que C#!`);
      } else if (csharpMs < javaMs * 0.95) {
        const diff = ((javaMs - csharpMs) / javaMs * 100).toFixed(1);
        console.log(`🏆 C# foi ${diff}% mais rápido que Java!`);
      } else {
        console.log('🤝 Performance similar entre C# e Java!');
      }
      console.log('');
    }

    console.log(`📁 Resultados salvos em:`);
    console.log(`   C# TXT: ${csharpTxtFile}`);
    console.log(`   C# JSON: ${csharpResult.jsonFile}`);
    console.log(`   Java TXT: ${javaTxtFile}`);
    console.log(`   Java JSON: ${javaResult.jsonFile}`);
    console.log('');

    // Gera HTML com gráficos
    const htmlFile = generateHTML(csharpMetrics, javaMetrics, protocol, timestamp, resultsDir);
    console.log(`📊 Gráfico HTML gerado: ${htmlFile}`);

  } catch (error) {
    console.error('Erro durante execução:', error);
    process.exit(1);
  }
}

// Função para gerar HTML com gráficos
function generateHTML(csharpMetrics, javaMetrics, protocol, timestamp, outputDir) {
  // Converte métricas para números
  function parseMetric(value) {
    if (!value || value === 'N/A') return 0;
    // Remove unidades (ms, µs, s, etc)
    const num = parseFloat(String(value).replace(/[^\d.]/g, ''));
    // Se estava em µs, converte para ms
    if (String(value).includes('µs')) return num / 1000;
    // Se estava em s, converte para ms
    if (String(value).includes('s') && !String(value).includes('ms')) return num * 1000;
    return num;
  }

  const csharpAvg = parseMetric(csharpMetrics.avg);
  const javaAvg = parseMetric(javaMetrics.avg);
  const csharpP95 = parseMetric(csharpMetrics.p95);
  const javaP95 = parseMetric(javaMetrics.p95);
  const csharpP99 = parseMetric(csharpMetrics.p99);
  const javaP99 = parseMetric(javaMetrics.p99);

  let winner = 'EMPATE';
  let improvement = 0;

  if (javaAvg > 0 && csharpAvg > 0) {
    if (javaAvg < csharpAvg * 0.95) {
      winner = 'JAVA';
      improvement = ((csharpAvg - javaAvg) / csharpAvg * 100);
    } else if (csharpAvg < javaAvg * 0.95) {
      winner = 'C#';
      improvement = ((javaAvg - csharpAvg) / javaAvg * 100);
    }
  }

  const htmlContent = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Comparação ${protocol.toUpperCase()}: C# vs Java</title>
    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
    <style>
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            max-width: 1400px;
            margin: 0 auto;
            padding: 20px;
            background: #f5f5f5;
        }
        h1 {
            text-align: center;
            color: #333;
            margin-bottom: 10px;
        }
        .subtitle {
            text-align: center;
            color: #666;
            margin-bottom: 30px;
            font-size: 14px;
        }
        .winner {
            text-align: center;
            font-size: 24px;
            font-weight: bold;
            padding: 20px;
            margin: 20px 0;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            border-radius: 10px;
            box-shadow: 0 4px 6px rgba(0,0,0,0.1);
        }
        .charts-container {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(500px, 1fr));
            gap: 20px;
            margin-top: 30px;
        }
        .chart-box {
            background: white;
            padding: 20px;
            border-radius: 10px;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }
        .chart-title {
            font-size: 18px;
            font-weight: bold;
            color: #333;
            margin-bottom: 15px;
            text-align: center;
        }
        canvas {
            max-height: 300px;
        }
        .stats-table {
            width: 100%;
            background: white;
            border-radius: 10px;
            padding: 20px;
            margin: 20px 0;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }
        table {
            width: 100%;
            border-collapse: collapse;
        }
        th, td {
            padding: 12px;
            text-align: left;
            border-bottom: 1px solid #ddd;
        }
        th {
            background: #667eea;
            color: white;
            font-weight: bold;
        }
        .better {
            color: #10b981;
            font-weight: bold;
        }
        .worse {
            color: #ef4444;
            font-weight: bold;
        }
    </style>
</head>
<body>
    <h1>📊 Comparação de Performance: C# vs Java</h1>
    <div class="subtitle">Protocolo: ${protocol.toUpperCase()} | Data: ${new Date().toLocaleString('pt-BR')} | 500 VUs</div>

    <div class="winner">
        ${winner === 'EMPATE'
          ? '🤝 Performance Similar'
          : `🏆 Vencedor: ${winner} | ${improvement.toFixed(1)}% mais rápido`
        }
    </div>

    <div class="stats-table">
        <h2 style="text-align: center; color: #333;">Estatísticas Detalhadas</h2>
        <table>
            <thead>
                <tr>
                    <th>Métrica</th>
                    <th>C#</th>
                    <th>Java</th>
                    <th>Vencedor</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td>Tempo Médio</td>
                    <td>${csharpMetrics.avg || 'N/A'}</td>
                    <td>${javaMetrics.avg || 'N/A'}</td>
                    <td class="${javaAvg < csharpAvg ? 'better' : (javaAvg > csharpAvg ? 'worse' : '')}">
                        ${javaAvg < csharpAvg ? '✓ Java' : (javaAvg > csharpAvg ? '✓ C#' : '-')}
                    </td>
                </tr>
                <tr>
                    <td>P95</td>
                    <td>${csharpMetrics.p95 || 'N/A'}</td>
                    <td>${javaMetrics.p95 || 'N/A'}</td>
                    <td class="${javaP95 < csharpP95 ? 'better' : (javaP95 > csharpP95 ? 'worse' : '')}">
                        ${javaP95 < csharpP95 ? '✓ Java' : (javaP95 > csharpP95 ? '✓ C#' : '-')}
                    </td>
                </tr>
                <tr>
                    <td>P99</td>
                    <td>${csharpMetrics.p99 || 'N/A'}</td>
                    <td>${javaMetrics.p99 || 'N/A'}</td>
                    <td class="${javaP99 < csharpP99 ? 'better' : (javaP99 > csharpP99 ? 'worse' : '')}">
                        ${javaP99 < csharpP99 ? '✓ Java' : (javaP99 > csharpP99 ? '✓ C#' : '-')}
                    </td>
                </tr>
                <tr>
                    <td>Total de Requisições</td>
                    <td>${csharpMetrics.requests || 'N/A'}</td>
                    <td>${javaMetrics.requests || 'N/A'}</td>
                    <td class="${(javaMetrics.requests || 0) > (csharpMetrics.requests || 0) ? 'better' : 'worse'}">
                        ${(javaMetrics.requests || 0) > (csharpMetrics.requests || 0) ? '✓ Java' : '✓ C#'}
                    </td>
                </tr>
                <tr>
                    <td>Taxa de Sucesso</td>
                    <td>${csharpMetrics.checkRate ? csharpMetrics.checkRate.toFixed(2) + '%' : 'N/A'}</td>
                    <td>${javaMetrics.checkRate ? javaMetrics.checkRate.toFixed(2) + '%' : 'N/A'}</td>
                    <td class="${(javaMetrics.checkRate || 0) > (csharpMetrics.checkRate || 0) ? 'better' : 'worse'}">
                        ${(javaMetrics.checkRate || 0) > (csharpMetrics.checkRate || 0) ? '✓ Java' : '✓ C#'}
                    </td>
                </tr>
                <tr>
                    <td>Iterações</td>
                    <td>${csharpMetrics.iterations || 'N/A'}</td>
                    <td>${javaMetrics.iterations || 'N/A'}</td>
                    <td class="${(javaMetrics.iterations || 0) > (csharpMetrics.iterations || 0) ? 'better' : 'worse'}">
                        ${(javaMetrics.iterations || 0) > (csharpMetrics.iterations || 0) ? '✓ Java' : '✓ C#'}
                    </td>
                </tr>
            </tbody>
        </table>
    </div>

    <div class="charts-container">
        <div class="chart-box">
            <div class="chart-title">Tempo de Resposta (ms)</div>
            <canvas id="responseTimeChart"></canvas>
        </div>

        <div class="chart-box">
            <div class="chart-title">Percentis (ms)</div>
            <canvas id="percentilesChart"></canvas>
        </div>

        <div class="chart-box">
            <div class="chart-title">Total de Requisições</div>
            <canvas id="requestsChart"></canvas>
        </div>

        <div class="chart-box">
            <div class="chart-title">Taxa de Sucesso (%)</div>
            <canvas id="successRateChart"></canvas>
        </div>
    </div>

    <script>
        const chartColors = {
            csharp: 'rgb(102, 126, 234)',
            java: 'rgb(239, 68, 68)'
        };

        // Gráfico de tempo de resposta
        new Chart(document.getElementById('responseTimeChart'), {
            type: 'bar',
            data: {
                labels: ['Média'],
                datasets: [{
                    label: 'C#',
                    data: [${csharpAvg}],
                    backgroundColor: chartColors.csharp
                }, {
                    label: 'Java',
                    data: [${javaAvg}],
                    backgroundColor: chartColors.java
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: { position: 'top' }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: 'Tempo (ms)'
                        }
                    }
                }
            }
        });

        // Gráfico de percentis
        new Chart(document.getElementById('percentilesChart'), {
            type: 'bar',
            data: {
                labels: ['P95', 'P99'],
                datasets: [{
                    label: 'C#',
                    data: [${csharpP95}, ${csharpP99}],
                    backgroundColor: chartColors.csharp
                }, {
                    label: 'Java',
                    data: [${javaP95}, ${javaP99}],
                    backgroundColor: chartColors.java
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: { position: 'top' }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: 'Tempo (ms)'
                        }
                    }
                }
            }
        });

        // Gráfico de requisições
        new Chart(document.getElementById('requestsChart'), {
            type: 'bar',
            data: {
                labels: ['Total de Requisições'],
                datasets: [{
                    label: 'C#',
                    data: [${csharpMetrics.requests || 0}],
                    backgroundColor: chartColors.csharp
                }, {
                    label: 'Java',
                    data: [${javaMetrics.requests || 0}],
                    backgroundColor: chartColors.java
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: { position: 'top' }
                },
                scales: {
                    y: {
                        beginAtZero: true
                    }
                }
            }
        });

        // Gráfico de taxa de sucesso
        new Chart(document.getElementById('successRateChart'), {
            type: 'bar',
            data: {
                labels: ['Taxa de Sucesso'],
                datasets: [{
                    label: 'C#',
                    data: [${csharpMetrics.checkRate || 0}],
                    backgroundColor: chartColors.csharp
                }, {
                    label: 'Java',
                    data: [${javaMetrics.checkRate || 0}],
                    backgroundColor: chartColors.java
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: { position: 'top' }
                },
                scales: {
                    y: {
                        min: 0,
                        max: 100,
                        title: {
                            display: true,
                            text: 'Porcentagem (%)'
                        }
                    }
                }
            }
        });
    </script>
</body>
</html>`;

  const htmlFile = path.join(outputDir, `comparison-${protocol}-${timestamp}.html`);
  fs.writeFileSync(htmlFile, htmlContent);

  return htmlFile;
}

// Executa
main();
