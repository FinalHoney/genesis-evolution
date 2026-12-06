// Stand-in for a provider CLI. Tests start it with the Node binary that is
// running the tests, so it behaves the same on every operating system and no
// real provider is ever involved.
import { spawn } from 'node:child_process';

const [mode, ...rest] = process.argv.slice(2);

function print(value) {
  process.stdout.write(`${JSON.stringify(value)}\n`);
}

switch (mode) {
  case 'args':
    print({ args: rest });
    break;
  case 'env':
    print({ env: process.env });
    break;
  case 'cwd':
    print({ cwd: process.cwd() });
    break;
  case 'stdin': {
    let received = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => {
      received += chunk;
    });
    process.stdin.on('end', () => print({ stdin: received }));
    break;
  }
  case 'exit':
    process.stdout.write('some output');
    process.stderr.write('some error');
    process.exitCode = Number(rest[0] ?? 0);
    break;
  case 'flood':
    process.stdout.write('x'.repeat(Number(rest[0] ?? 0)));
    break;
  case 'hang': {
    // Optionally starts a child of its own, to prove the whole tree is stopped.
    let childPid = null;
    if (rest[0] === 'with-child') {
      const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });
      childPid = child.pid;
    }
    print({ pid: process.pid, childPid });
    setInterval(() => {}, 1000);
    break;
  }
  default:
    process.stderr.write(`unknown mode: ${String(mode)}\n`);
    process.exitCode = 64;
}
