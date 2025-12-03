#!/usr/bin/env node

/**
 * Gera HTML com gráficos a partir dos arquivos JSON do K6
 * Uso: node generate-html-from-json.js [protocol] [csharp-json] [java-json]
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');

// Pega os argumentos
const protocol = process.argv[2];
const csharpFile = process.argv[3];
const javaFile = process.argv[4];

if (!protocol || !csharpFile || !javaFile) {
  console.error('Uso: node generate-html-from-json.js [protocol] [csharp-json] [java-json]');
  console.error('Exemplo: node generate-html-from-json.js rest results/rest-csharp-2025-12-03.json results/rest-java-2025-12-03.json');
  process.exit(1);
}

// Verifica se os arquivos existem
if (!fs.existsSync(csharpFile)) {
  console.error(`Arquivo não encontrado: ${csharpFile}`);
  process.exit(1);
}

if (!fs.existsSync(javaFile)) {
  console.error(`Arquivo não encontrado: ${javaFile}`);
  process.exit(1);
}

console.log('📊 Gerando HTML a partir dos JSONs...\n');
console.log(`C#: ${csharpFile}`);
console.log(`Java: ${javaFile}`);
console.log('');

// Função para processar arquivo JSON do K6 usando streaming
function parseK6Results(filePath) {
  const fileStream = fs.createReadStream(filePath);

  const metrics = {
    http_req_duration: [],
    grpc_req_duration: [],
    http_req_failed: [],
    http_reqs: 0,
    checks: [],
    iterations: 0,
    vus_max: 0,
    data_received: 0,
    data_sent: 0
  };

  return new Promise((resolve, reject) => {
    const rl = readline.createInterface({
      input: fileStream,
      crlfDelay: Infinity
    });

    let lineCount = 0;
    const sampleRate = 10; // Amostra 1 a cada 10 linhas

    rl.on('line', (line) => {
      lineCount++;
      try {
        const data = JSON.parse(line);

        if (data.type === 'Point') {
          const metricName = data.metric;
          const value = data.data?.value;

          // Amostra http_req_duration
          if (metricName === 'http_req_duration' && value && lineCount % sampleRate === 0) {
            metrics.http_req_duration.push(value);
          } else if (metricName === 'grpc_req_duration' && value && lineCount % sampleRate === 0) {
            metrics.grpc_req_duration.push(value);
          } else if (metricName === 'http_req_failed') {
            metrics.http_req_failed.push(value);
          } else if (metricName === 'http_reqs') {
            metrics.http_reqs++;
          } else if (metricName === 'checks') {
            metrics.checks.push(value);
          } else if (metricName === 'iterations') {
            metrics.iterations++;
          } else if (metricName === 'vus' && value > metrics.vus_max) {
            metrics.vus_max = value;
          } else if (metricName === 'data_received' && value) {
            metrics.data_received += value;
          } else if (metricName === 'data_sent' && value) {
            metrics.data_sent += value;
          }
        }
      } catch (e) {
        // Ignora linhas inválidas
      }
    });

    rl.on('close', () => {
      resolve(metrics);
    });

    rl.on('error', (err) => {
      reject(err);
    });
  });
}

// Função para calcular estatísticas
function calculateStats(values) {
  if (values.length === 0) return { min: 0, max: 0, avg: 0, p95: 0, p99: 0 };

  const sorted = [...values].sort((a, b) => a - b);
  const sum = sorted.reduce((a, b) => a + b, 0);

  return {
    min: sorted[0],
    max: sorted[sorted.length - 1],
    avg: sum / sorted.length,
    p95: sorted[Math.floor(sorted.length * 0.95)],
    p99: sorted[Math.floor(sorted.length * 0.99)]
  };
}

// Processa os resultados
async function analyze() {
  console.log('Processando JSONs...\n');

  const csharpMetrics = await parseK6Results(csharpFile);
  const javaMetrics = await parseK6Results(javaFile);

  // Usa http_req_duration ou grpc_req_duration
  const csharpDurations = csharpMetrics.http_req_duration.length > 0
    ? csharpMetrics.http_req_duration
    : csharpMetrics.grpc_req_duration;

  const javaDurations = javaMetrics.http_req_duration.length > 0
    ? javaMetrics.http_req_duration
    : javaMetrics.grpc_req_duration;

  const csharpStats = calculateStats(csharpDurations);
  const javaStats = calculateStats(javaDurations);

  // Verifica se os dados são válidos
  if (csharpDurations.length < 10) {
    console.warn('⚠️  AVISO: Poucos dados do C# encontrados!');
    console.warn(`   Apenas ${csharpDurations.length} amostras de duração.`);
    console.warn(`   O teste pode ter sido interrompido ou o JSON está incompleto.\n`);
  }

  if (javaDurations.length < 10) {
    console.warn('⚠️  AVISO: Poucos dados do Java encontrados!');
    console.warn(`   Apenas ${javaDurations.length} amostras de duração.`);
    console.warn(`   O teste pode ter sido interrompido ou o JSON está incompleto.\n`);
  }

  const csharpFailRate = csharpMetrics.http_req_failed.filter(v => v > 0).length / Math.max(csharpMetrics.http_req_failed.length, 1);
  const javaFailRate = javaMetrics.http_req_failed.filter(v => v > 0).length / Math.max(javaMetrics.http_req_failed.length, 1);

  const csharpCheckRate = csharpMetrics.checks.filter(v => v > 0).length / Math.max(csharpMetrics.checks.length, 1);
  const javaCheckRate = javaMetrics.checks.filter(v => v > 0).length / Math.max(javaMetrics.checks.length, 1);

  // Prepara dados para HTML
  const comparison = {
    csharp: {
      avg: csharpStats.avg.toFixed(2) + 'ms',
      p95: csharpStats.p95.toFixed(2) + 'ms',
      p99: csharpStats.p99.toFixed(2) + 'ms',
      requests: csharpMetrics.http_reqs,
      checkRate: (csharpCheckRate * 100).toFixed(2),
      iterations: csharpMetrics.iterations,
      dataReceived: (csharpMetrics.data_received / 1024 / 1024).toFixed(2) + ' MB',
      vusMax: csharpMetrics.vus_max,
      avgNum: csharpStats.avg,
      p95Num: csharpStats.p95,
      p99Num: csharpStats.p99
    },
    java: {
      avg: javaStats.avg.toFixed(2) + 'ms',
      p95: javaStats.p95.toFixed(2) + 'ms',
      p99: javaStats.p99.toFixed(2) + 'ms',
      requests: javaMetrics.http_reqs,
      checkRate: (javaCheckRate * 100).toFixed(2),
      iterations: javaMetrics.iterations,
      dataReceived: (javaMetrics.data_received / 1024 / 1024).toFixed(2) + ' MB',
      vusMax: javaMetrics.vus_max,
      avgNum: javaStats.avg,
      p95Num: javaStats.p95,
      p99Num: javaStats.p99
    }
  };

  // Determina vencedor
  let winner = 'EMPATE';
  let improvement = 0;

  if (javaStats.avg < csharpStats.avg * 0.95) {
    winner = 'JAVA';
    improvement = ((csharpStats.avg - javaStats.avg) / csharpStats.avg * 100);
  } else if (csharpStats.avg < javaStats.avg * 0.95) {
    winner = 'C#';
    improvement = ((javaStats.avg - csharpStats.avg) / javaStats.avg * 100);
  }

  comparison.winner = winner;
  comparison.improvement = improvement.toFixed(2);

  // Exibe resumo no console
  console.log('╔════════════════════════════════════════════════════════╗');
  console.log('║              RESUMO DA COMPARAÇÃO                      ║');
  console.log('╚════════════════════════════════════════════════════════╝\n');

  console.log('┌──────────────────────────────────────────────────────────┐');
  console.log('│ MÉTRICAS EXTRAÍDAS                                       │');
  console.log('├──────────────────────────────────────────────────────────┤');
  console.log(`│                    │      C#         │     Java        │`);
  console.log('├──────────────────────────────────────────────────────────┤');
  console.log(`│ Tempo Médio        │ ${comparison.csharp.avg.padStart(14)} │ ${comparison.java.avg.padStart(14)} │`);
  console.log(`│ P95                │ ${comparison.csharp.p95.padStart(14)} │ ${comparison.java.p95.padStart(14)} │`);
  console.log(`│ P99                │ ${comparison.csharp.p99.padStart(14)} │ ${comparison.java.p99.padStart(14)} │`);
  console.log(`│ Requisições        │ ${String(comparison.csharp.requests).padStart(14)} │ ${String(comparison.java.requests).padStart(14)} │`);
  console.log(`│ Taxa de Sucesso    │ ${(comparison.csharp.checkRate + '%').padStart(14)} │ ${(comparison.java.checkRate + '%').padStart(14)} │`);
  console.log(`│ Iterações          │ ${String(comparison.csharp.iterations).padStart(14)} │ ${String(comparison.java.iterations).padStart(14)} │`);
  console.log('└──────────────────────────────────────────────────────────┘');
  console.log('');

  if (winner !== 'EMPATE') {
    console.log(`🏆 ${winner} foi ${comparison.improvement}% mais rápido!\n`);
  } else {
    console.log('🤝 Performance similar\n');
  }

  // Gera HTML
  const htmlFile = generateHTML(comparison, protocol, csharpDurations.length, javaDurations.length);
  console.log(`📊 HTML gerado: ${htmlFile}`);
}

// Função para gerar HTML
function generateHTML(data, protocol, csharpSamples, javaSamples) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];

  const hasWarning = csharpSamples < 10 || javaSamples < 10;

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

    ${hasWarning ? `
    <div style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 16px; margin: 20px 0; border-radius: 8px;">
        <h3 style="margin: 0 0 8px 0; color: #b45309;">⚠️ Dados Incompletos</h3>
        <p style="margin: 0; color: #78350f;">
            ${csharpSamples < 10 ? `C# tem apenas ${csharpSamples} amostras. ` : ''}
            ${javaSamples < 10 ? `Java tem apenas ${javaSamples} amostras. ` : ''}
            Os testes podem ter sido interrompidos. Execute novamente para resultados completos.
        </p>
    </div>
    ` : ''}

    <div class="winner">
        ${data.winner === 'EMPATE'
          ? '🤝 Performance Similar'
          : `🏆 Vencedor: ${data.winner} | ${data.improvement}% mais rápido`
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
                    <td>${data.csharp.avg}</td>
                    <td>${data.java.avg}</td>
                    <td class="${data.java.avgNum < data.csharp.avgNum ? 'better' : (data.java.avgNum > data.csharp.avgNum ? 'worse' : '')}">
                        ${data.java.avgNum < data.csharp.avgNum ? '✓ Java' : (data.java.avgNum > data.csharp.avgNum ? '✓ C#' : '-')}
                    </td>
                </tr>
                <tr>
                    <td>P95</td>
                    <td>${data.csharp.p95}</td>
                    <td>${data.java.p95}</td>
                    <td class="${data.java.p95Num < data.csharp.p95Num ? 'better' : (data.java.p95Num > data.csharp.p95Num ? 'worse' : '')}">
                        ${data.java.p95Num < data.csharp.p95Num ? '✓ Java' : (data.java.p95Num > data.csharp.p95Num ? '✓ C#' : '-')}
                    </td>
                </tr>
                <tr>
                    <td>P99</td>
                    <td>${data.csharp.p99}</td>
                    <td>${data.java.p99}</td>
                    <td class="${data.java.p99Num < data.csharp.p99Num ? 'better' : (data.java.p99Num > data.csharp.p99Num ? 'worse' : '')}">
                        ${data.java.p99Num < data.csharp.p99Num ? '✓ Java' : (data.java.p99Num > data.csharp.p99Num ? '✓ C#' : '-')}
                    </td>
                </tr>
                <tr>
                    <td>Total de Requisições</td>
                    <td>${data.csharp.requests}</td>
                    <td>${data.java.requests}</td>
                    <td class="${data.java.requests > data.csharp.requests ? 'better' : 'worse'}">
                        ${data.java.requests > data.csharp.requests ? '✓ Java' : '✓ C#'}
                    </td>
                </tr>
                <tr>
                    <td>Taxa de Sucesso</td>
                    <td>${data.csharp.checkRate}%</td>
                    <td>${data.java.checkRate}%</td>
                    <td class="${parseFloat(data.java.checkRate) > parseFloat(data.csharp.checkRate) ? 'better' : 'worse'}">
                        ${parseFloat(data.java.checkRate) > parseFloat(data.csharp.checkRate) ? '✓ Java' : '✓ C#'}
                    </td>
                </tr>
                <tr>
                    <td>Iterações</td>
                    <td>${data.csharp.iterations}</td>
                    <td>${data.java.iterations}</td>
                    <td class="${data.java.iterations > data.csharp.iterations ? 'better' : 'worse'}">
                        ${data.java.iterations > data.csharp.iterations ? '✓ Java' : '✓ C#'}
                    </td>
                </tr>
                <tr>
                    <td>Dados Recebidos</td>
                    <td>${data.csharp.dataReceived}</td>
                    <td>${data.java.dataReceived}</td>
                    <td>-</td>
                </tr>
                <tr>
                    <td>VUs Máximo</td>
                    <td>${data.csharp.vusMax}</td>
                    <td>${data.java.vusMax}</td>
                    <td>-</td>
                </tr>
            </tbody>
        </table>
    </div>

    <div class="charts-container">
        <div class="chart-box">
            <div class="chart-title">Tempo de Resposta Médio (ms)</div>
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
                    data: [${data.csharp.avgNum}],
                    backgroundColor: chartColors.csharp
                }, {
                    label: 'Java',
                    data: [${data.java.avgNum}],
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
                    data: [${data.csharp.p95Num}, ${data.csharp.p99Num}],
                    backgroundColor: chartColors.csharp
                }, {
                    label: 'Java',
                    data: [${data.java.p95Num}, ${data.java.p99Num}],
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
                    data: [${data.csharp.requests}],
                    backgroundColor: chartColors.csharp
                }, {
                    label: 'Java',
                    data: [${data.java.requests}],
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
                    data: [${data.csharp.checkRate}],
                    backgroundColor: chartColors.csharp
                }, {
                    label: 'Java',
                    data: [${data.java.checkRate}],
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

  const outputDir = path.dirname(csharpFile);
  const htmlFile = path.join(outputDir, `comparison-${protocol}-${timestamp}.html`);
  fs.writeFileSync(htmlFile, htmlContent);

  return htmlFile;
}

// Executa
analyze().catch(err => {
  console.error('Erro:', err);
  process.exit(1);
});
