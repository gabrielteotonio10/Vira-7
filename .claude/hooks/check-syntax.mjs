// Depois de cada edição, confere a sintaxe do arquivo mudado. Um erro de sintaxe em um
// script clássico derruba todas as telas, então é melhor saber na hora.
// Recebe os dados da ferramenta em JSON pela entrada padrão; sair com 2 avisa o Claude.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

let input = {};
try {
  input = JSON.parse(readFileSync(0, 'utf8'));
} catch {
  process.exit(0);
}

const file = input.tool_input?.file_path;
if (!file || !existsSync(file) || /[\\/](node_modules|\.venv|assets[\\/]vendor)[\\/]/.test(file)) process.exit(0);

const ext = path.extname(file).toLowerCase();
let result = null;
if (ext === '.js' || ext === '.mjs') {
  result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
} else if (ext === '.py') {
  const code = 'import ast,sys; ast.parse(open(sys.argv[1], encoding="utf-8").read(), sys.argv[1])';
  result = spawnSync('python', ['-c', code, file], { encoding: 'utf8' });
} else if (ext === '.json') {
  try {
    JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    result = { status: 1, stderr: error.message };
  }
}

// `status` nulo: o programa não existe nesta máquina; não atrapalha o trabalho.
if (result && typeof result.status === 'number' && result.status !== 0) {
  process.stderr.write(`Erro de sintaxe em ${file}:\n${result.stderr || ''}`);
  process.exit(2);
}
