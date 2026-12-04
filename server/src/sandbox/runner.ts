/**
 * §7.8 API path: run `runScript` in a short-lived child process (JSON over stdin/stdout), killed after 2000 ms of
 * guest execution, so even a sandbox-library crash cannot take down the API. Cold-start module loading is bounded
 * separately (CHILD_START_MS) so a busy machine cannot turn a slow import into a false SANDBOX_CRASH.
 * Run directly, this file is the child entry point.
 */
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SandboxResult, type ScriptInput } from '../../../shared/types';
import { runScript } from './quickjs';

export const CHILD_KILL_MS = 2000;
/** Module load + WASM init only; the 2 s guest deadline starts when the child prints READY. */
export const CHILD_START_MS = 10_000;
const READY = 'READY\n';
const MAX_CHILD_STDOUT_CHARS = 32_768;
const MAX_CHILD_STDIN_CHARS = 65_536;
const SELF = fileURLToPath(import.meta.url);

/** Allowlisted non-secret environment variables needed to launch Node + tsx cleanly across Windows/POSIX. */
function minimalChildEnv(): NodeJS.ProcessEnv {
  const allow = ['PATH', 'Path', 'SYSTEMROOT', 'SystemRoot', 'COMSPEC', 'ComSpec', 'WINDIR', 'TEMP', 'TMP', 'TMPDIR', 'HOME', 'USERPROFILE', 'NODE_ENV'];
  const env: NodeJS.ProcessEnv = {};
  for (const k of allow) {
    if (process.env[k] !== undefined) env[k] = process.env[k];
  }
  return env;
}

function tsxImport(): string {
  try {
    return import.meta.resolve('tsx');
  } catch {
    return 'tsx';
  }
}

const crash = (message: string, durationMs: number): SandboxResult => ({
  ok: false, verdict: 'no', reason: `SANDBOX_CRASH: ${message}`.slice(0, 200), logs: [], durationMs,
  error: { class: 'SANDBOX_CRASH', message },
});

export function runScriptIsolated(code: string, input: ScriptInput, killMs = CHILD_KILL_MS): Promise<SandboxResult> {
  const t0 = Date.now();
  return new Promise((done) => {
    let out = '';
    let ready = false;
    let settled = false;
    let killTimer: NodeJS.Timeout | undefined;
    let startTimer: NodeJS.Timeout | undefined;
    const finish = (r: SandboxResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(killTimer);
      clearTimeout(startTimer);
      done(r);
    };
    const child = spawn(process.execPath, ['--import', tsxImport(), SELF], {
      stdio: ['pipe', 'pipe', 'ignore'], env: minimalChildEnv(), windowsHide: true, shell: false,
    });
    startTimer = setTimeout(() => {
      child.kill('SIGKILL');
      finish(crash(`sandbox child failed to start within ${CHILD_START_MS} ms`, Date.now() - t0));
    }, CHILD_START_MS);
    const armKillTimer = () => {
      killTimer = setTimeout(() => {
        child.kill('SIGKILL');
        finish(crash(`sandbox child killed after ${killMs} ms`, Date.now() - t0));
      }, killMs);
    };
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (d: string) => {
      out += d;
      if (!ready) {
        if (!out.startsWith(READY)) return; // wait for the complete handshake line
        ready = true;
        out = out.slice(READY.length);
        clearTimeout(startTimer);
        armKillTimer();
      }
      if (out.length > MAX_CHILD_STDOUT_CHARS) {
        child.kill('SIGKILL');
        finish({
          ok: false, verdict: 'no', reason: `OUTPUT_TOO_LARGE: sandbox stdout exceeded ${MAX_CHILD_STDOUT_CHARS} chars`,
          logs: [], durationMs: Date.now() - t0,
          error: { class: 'OUTPUT_TOO_LARGE', message: `sandbox stdout exceeded ${MAX_CHILD_STDOUT_CHARS} chars` },
        });
      }
    });
    child.stdin.on('error', () => { /* child exited before consuming stdin; close handler resolves */ });
    child.on('error', (e) => finish(crash(e.message, Date.now() - t0)));
    child.on('close', (codeNum) => {
      if (!ready) {
        finish(crash(`sandbox child exited (${codeNum ?? 'signal'}) before ready`, Date.now() - t0));
        return;
      }
      const parsed = (() => { try { return SandboxResult.safeParse(JSON.parse(out)); } catch { return null; } })();
      if (parsed?.success) finish(parsed.data);
      else finish(crash(`sandbox child exited (${codeNum ?? 'signal'}) without a result`, Date.now() - t0));
    });
    child.stdin.end(JSON.stringify({ code, input }));
  });
}

async function childMain(): Promise<void> {
  process.stdout.write(READY); // imports are loaded; the parent may now start the guest-execution deadline
  let raw = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) {
    raw += chunk as string;
    if (raw.length > MAX_CHILD_STDIN_CHARS) {
      throw new Error(`sandbox stdin exceeded ${MAX_CHILD_STDIN_CHARS} chars`);
    }
  }
  const { code, input } = JSON.parse(raw) as { code: string; input: ScriptInput };
  const r = await runScript(code, input);
  process.stdout.write(JSON.stringify(r), () => process.exit(0));
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  childMain().catch((e: unknown) => {
    process.stdout.write(JSON.stringify(crash(e instanceof Error ? e.message : String(e), 0)), () => process.exit(1));
  });
}
