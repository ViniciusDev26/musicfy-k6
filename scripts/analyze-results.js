#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

// Pega os argumentos
const protocol = process.argv[2];
const csharpFile = process.argv[3];
const javaFile = process.argv[4];

if (!protocol || !csharpFile || !javaFile) {
  console.error('Uso: node analyze-results.js [protocol] [csharp-json] [java-json]');
  process.exit(1);
}

// Função para processar arquivo JSON do K6 usando streaming
function parseK6Results(filePath) {
  const readline = require('readline');
  const fileStream = fs.createReadStream(filePath);

  const metrics = {
    http_req_duration: [],
    http_req_failed: [],
    http_reqs: 0,
    checks: [],
    iterations: 0,
    vus: [],
    data_received: 0,
    data_sent: 0
  };

  return new Promise((resolve, reject) => {
    const rl = readline.createInterface({
      input: fileStream,
      crlfDelay: Infinity
    });

    let lineCount = 0;
    const sampleRate = 10; // Amostra 1 a cada 10 linhas para reduzir uso de memória

    rl.on('line', (line) => {
      lineCount++;
      try {
        const data = JSON.parse(line);

        if (data.type === 'Point') {
          const metricName = data.metric;
          const value = data.data.value;

          // Usa amostragem para duration (muito volumoso)
          if (metricName === 'http_req_duration' && value && lineCount % sampleRate === 0) {
            metrics.http_req_duration.push(value);
          } else if (metricName === 'http_req_failed') {
            metrics.http_req_failed.push(value);
          } else if (metricName === 'http_reqs') {
            metrics.http_reqs++;
          } else if (metricName === 'checks') {
            metrics.checks.push(value);
          } else if (metricName === 'iterations') {
            metrics.iterations++;
          } else if (metricName === 'vus' && lineCount % sampleRate === 0) {
            metrics.vus.push(value);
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
  console.log('📊 Analisando resultados...\n');

  const csharpMetrics = await parseK6Results(csharpFile);
  const javaMetrics = await parseK6Results(javaFile);

  const csharpStats = calculateStats(csharpMetrics.http_req_duration);
  const javaStats = calculateStats(javaMetrics.http_req_duration);

  const csharpFailRate = csharpMetrics.http_req_failed.filter(v => v > 0).length / Math.max(csharpMetrics.http_req_failed.length, 1);
  const javaFailRate = javaMetrics.http_req_failed.filter(v => v > 0).length / Math.max(javaMetrics.http_req_failed.length, 1);

  const csharpCheckRate = csharpMetrics.checks.filter(v => v > 0).length / Math.max(csharpMetrics.checks.length, 1);
  const javaCheckRate = javaMetrics.checks.filter(v => v > 0).length / Math.max(javaMetrics.checks.length, 1);

// Exibe comparação
console.log('╔════════════════════════════════════════════════════════════════════╗');
console.log(`║     COMPARAÇÃO DE PERFORMANCE - ${protocol.toUpperCase().padEnd(40)} ║`);
console.log('╚════════════════════════════════════════════════════════════════════╝');
console.log('');

console.log('┌─────────────────────────────────────────────────────────────────┐');
console.log('│ TEMPO DE RESPOSTA (ms)                                          │');
console.log('├─────────────────────────────────────────────────────────────────┤');
console.log(`│                      │      C#      │     Java     │  Diferença │`);
console.log('├─────────────────────────────────────────────────────────────────┤');
console.log(`│ Mínimo               │ ${csharpStats.min.toFixed(2).padStart(10)} │ ${javaStats.min.toFixed(2).padStart(10)} │ ${((javaStats.min - csharpStats.min) / csharpStats.min * 100).toFixed(1).padStart(8)}% │`);
console.log(`│ Máximo               │ ${csharpStats.max.toFixed(2).padStart(10)} │ ${javaStats.max.toFixed(2).padStart(10)} │ ${((javaStats.max - csharpStats.max) / csharpStats.max * 100).toFixed(1).padStart(8)}% │`);
console.log(`│ Média                │ ${csharpStats.avg.toFixed(2).padStart(10)} │ ${javaStats.avg.toFixed(2).padStart(10)} │ ${((javaStats.avg - csharpStats.avg) / csharpStats.avg * 100).toFixed(1).padStart(8)}% │`);
console.log(`│ P95                  │ ${csharpStats.p95.toFixed(2).padStart(10)} │ ${javaStats.p95.toFixed(2).padStart(10)} │ ${((javaStats.p95 - csharpStats.p95) / csharpStats.p95 * 100).toFixed(1).padStart(8)}% │`);
console.log(`│ P99                  │ ${csharpStats.p99.toFixed(2).padStart(10)} │ ${javaStats.p99.toFixed(2).padStart(10)} │ ${((javaStats.p99 - csharpStats.p99) / csharpStats.p99 * 100).toFixed(1).padStart(8)}% │`);
console.log('└─────────────────────────────────────────────────────────────────┘');
console.log('');

console.log('┌─────────────────────────────────────────────────────────────────┐');
console.log('│ REQUISIÇÕES E TAXAS                                             │');
console.log('├─────────────────────────────────────────────────────────────────┤');
console.log(`│                      │      C#      │     Java     │  Diferença │`);
console.log('├─────────────────────────────────────────────────────────────────┤');
console.log(`│ Total Requisições    │ ${csharpMetrics.http_reqs.toString().padStart(10)} │ ${javaMetrics.http_reqs.toString().padStart(10)} │ ${((javaMetrics.http_reqs - csharpMetrics.http_reqs) / csharpMetrics.http_reqs * 100).toFixed(1).padStart(8)}% │`);
console.log(`│ Taxa de Falha        │ ${(csharpFailRate * 100).toFixed(2).padStart(9)}% │ ${(javaFailRate * 100).toFixed(2).padStart(9)}% │ ${((javaFailRate - csharpFailRate) * 100).toFixed(1).padStart(8)}% │`);
console.log(`│ Taxa de Sucesso      │ ${(csharpCheckRate * 100).toFixed(2).padStart(9)}% │ ${(javaCheckRate * 100).toFixed(2).padStart(9)}% │ ${((javaCheckRate - csharpCheckRate) * 100).toFixed(1).padStart(8)}% │`);
console.log(`│ Iterações            │ ${csharpMetrics.iterations.toString().padStart(10)} │ ${javaMetrics.iterations.toString().padStart(10)} │ ${((javaMetrics.iterations - csharpMetrics.iterations) / csharpMetrics.iterations * 100).toFixed(1).padStart(8)}% │`);
console.log('└─────────────────────────────────────────────────────────────────┘');
console.log('');

console.log('┌─────────────────────────────────────────────────────────────────┐');
console.log('│ TRANSFERÊNCIA DE DADOS                                          │');
console.log('├─────────────────────────────────────────────────────────────────┤');
console.log(`│                      │      C#      │     Java     │  Diferença │`);
console.log('├─────────────────────────────────────────────────────────────────┤');
console.log(`│ Dados Recebidos (MB) │ ${(csharpMetrics.data_received / 1024 / 1024).toFixed(2).padStart(10)} │ ${(javaMetrics.data_received / 1024 / 1024).toFixed(2).padStart(10)} │ ${((javaMetrics.data_received - csharpMetrics.data_received) / csharpMetrics.data_received * 100).toFixed(1).padStart(8)}% │`);
console.log(`│ Dados Enviados (KB)  │ ${(csharpMetrics.data_sent / 1024).toFixed(2).padStart(10)} │ ${(javaMetrics.data_sent / 1024).toFixed(2).padStart(10)} │ ${((javaMetrics.data_sent - csharpMetrics.data_sent) / csharpMetrics.data_sent * 100).toFixed(1).padStart(8)}% │`);
console.log('└─────────────────────────────────────────────────────────────────┘');
console.log('');

// Determina o vencedor
console.log('┌─────────────────────────────────────────────────────────────────┐');
console.log('│ RESUMO                                                          │');
console.log('├─────────────────────────────────────────────────────────────────┤');

let winner = 'EMPATE';
let winnerIcon = '🤝';

if (javaStats.avg < csharpStats.avg * 0.95) {
  winner = 'JAVA';
  winnerIcon = '🏆';
} else if (csharpStats.avg < javaStats.avg * 0.95) {
  winner = 'C#';
  winnerIcon = '🏆';
}

const improvement = Math.abs((javaStats.avg - csharpStats.avg) / Math.max(csharpStats.avg, javaStats.avg) * 100);

console.log(`│ ${winnerIcon} Vencedor: ${winner.padEnd(52)} │`);
console.log(`│ 📈 Diferença no tempo médio: ${improvement.toFixed(2)}%${' '.repeat(29)} │`);

if (winner === 'JAVA') {
  console.log(`│ ✨ Java foi ${improvement.toFixed(1)}% mais rápido que C#${' '.repeat(28)} │`);
} else if (winner === 'C#') {
  console.log(`│ ✨ C# foi ${improvement.toFixed(1)}% mais rápido que Java${' '.repeat(28)} │`);
} else {
  console.log(`│ ⚖️  Ambas as implementações tiveram performance similar${' '.repeat(8)} │`);
}

console.log('└─────────────────────────────────────────────────────────────────┘');
console.log('');

// Salva comparação em arquivo
const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];
const comparisonFile = path.join(path.dirname(csharpFile), `comparison-${protocol}-${timestamp}.json`);

const comparison = {
  protocol,
  timestamp: new Date().toISOString(),
  csharp: {
    stats: csharpStats,
    total_requests: csharpMetrics.http_reqs,
    fail_rate: csharpFailRate,
    check_rate: csharpCheckRate,
    iterations: csharpMetrics.iterations,
    data_received: csharpMetrics.data_received,
    data_sent: csharpMetrics.data_sent
  },
  java: {
    stats: javaStats,
    total_requests: javaMetrics.http_reqs,
    fail_rate: javaFailRate,
    check_rate: javaCheckRate,
    iterations: javaMetrics.iterations,
    data_received: javaMetrics.data_received,
    data_sent: javaMetrics.data_sent
  },
  winner,
  improvement: improvement.toFixed(2)
};

fs.writeFileSync(comparisonFile, JSON.stringify(comparison, null, 2));
console.log(`💾 Comparação salva em: ${comparisonFile}`);

  // Gera gráfico HTML
  generateHTMLChart(comparison, protocol, path.dirname(csharpFile));
}

// Chama a função async
analyze().catch(err => {
  console.error('Erro ao analisar resultados:', err);
  process.exit(1);
});

function generateHTMLChart(data, protocol, outputDir) {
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
    <div class="subtitle">Protocolo: ${protocol.toUpperCase()} | Data: ${new Date(data.timestamp).toLocaleString('pt-BR')}</div>

    <div class="winner">
        🏆 Vencedor: ${data.winner} | Diferença: ${data.improvement}% mais rápido
    </div>

    <div class="stats-table">
        <h2 style="text-align: center; color: #333;">Estatísticas Detalhadas</h2>
        <table>
            <thead>
                <tr>
                    <th>Métrica</th>
                    <th>C#</th>
                    <th>Java</th>
                    <th>Diferença</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td>Tempo Médio (ms)</td>
                    <td>${data.csharp.stats.avg.toFixed(2)}</td>
                    <td>${data.java.stats.avg.toFixed(2)}</td>
                    <td class="${data.java.stats.avg < data.csharp.stats.avg ? 'better' : 'worse'}">
                        ${((data.java.stats.avg - data.csharp.stats.avg) / data.csharp.stats.avg * 100).toFixed(1)}%
                    </td>
                </tr>
                <tr>
                    <td>P95 (ms)</td>
                    <td>${data.csharp.stats.p95.toFixed(2)}</td>
                    <td>${data.java.stats.p95.toFixed(2)}</td>
                    <td class="${data.java.stats.p95 < data.csharp.stats.p95 ? 'better' : 'worse'}">
                        ${((data.java.stats.p95 - data.csharp.stats.p95) / data.csharp.stats.p95 * 100).toFixed(1)}%
                    </td>
                </tr>
                <tr>
                    <td>P99 (ms)</td>
                    <td>${data.csharp.stats.p99.toFixed(2)}</td>
                    <td>${data.java.stats.p99.toFixed(2)}</td>
                    <td class="${data.java.stats.p99 < data.csharp.stats.p99 ? 'better' : 'worse'}">
                        ${((data.java.stats.p99 - data.csharp.stats.p99) / data.csharp.stats.p99 * 100).toFixed(1)}%
                    </td>
                </tr>
                <tr>
                    <td>Total de Requisições</td>
                    <td>${data.csharp.total_requests}</td>
                    <td>${data.java.total_requests}</td>
                    <td>${((data.java.total_requests - data.csharp.total_requests) / data.csharp.total_requests * 100).toFixed(1)}%</td>
                </tr>
                <tr>
                    <td>Taxa de Sucesso</td>
                    <td>${(data.csharp.check_rate * 100).toFixed(2)}%</td>
                    <td>${(data.java.check_rate * 100).toFixed(2)}%</td>
                    <td class="${data.java.check_rate > data.csharp.check_rate ? 'better' : 'worse'}">
                        ${((data.java.check_rate - data.csharp.check_rate) * 100).toFixed(2)}%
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
                labels: ['Mínimo', 'Média', 'Máximo'],
                datasets: [{
                    label: 'C#',
                    data: [${data.csharp.stats.min}, ${data.csharp.stats.avg}, ${data.csharp.stats.max}],
                    backgroundColor: chartColors.csharp
                }, {
                    label: 'Java',
                    data: [${data.java.stats.min}, ${data.java.stats.avg}, ${data.java.stats.max}],
                    backgroundColor: chartColors.java
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: { position: 'top' }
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
                    data: [${data.csharp.stats.p95}, ${data.csharp.stats.p99}],
                    backgroundColor: chartColors.csharp
                }, {
                    label: 'Java',
                    data: [${data.java.stats.p95}, ${data.java.stats.p99}],
                    backgroundColor: chartColors.java
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: { position: 'top' }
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
                    data: [${data.csharp.total_requests}],
                    backgroundColor: chartColors.csharp
                }, {
                    label: 'Java',
                    data: [${data.java.total_requests}],
                    backgroundColor: chartColors.java
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: { position: 'top' }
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
                    data: [${data.csharp.check_rate * 100}],
                    backgroundColor: chartColors.csharp
                }, {
                    label: 'Java',
                    data: [${data.java.check_rate * 100}],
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
                        max: 100
                    }
                }
            }
        });
    </script>
</body>
</html>`;

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];
  const htmlFile = path.join(outputDir, `comparison-${protocol}-${timestamp}.html`);
  fs.writeFileSync(htmlFile, htmlContent);

  console.log(`📈 Gráfico HTML gerado: ${htmlFile}`);
}
