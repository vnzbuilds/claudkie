#!/usr/bin/env node

/**
 * CLAUDKIE - Autonomous Game Builder Orchestrator
 * 
 * 3-phase parallel pipeline:
 * 1. Guard Agent - Security scan + build planning (with file assignments)
 * 2. Parallel Build - Gameplay Agent + Visual Agent run simultaneously
 * 3. Integrator Agent - Wires everything together, fixes errors, polishes
 * 
 * All agent output streams live to terminal (thinking, tool calls, results).
 * Builds go into builds/<spec-name>/ for easy cleanup.
 * Created by Vincent Perez
 */

import { spawn } from 'child_process';
import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync, readdirSync, rmSync, copyFileSync } from 'fs';
import { resolve, dirname, basename, join } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const PROJECT_DIR = resolve(__dirname, '..');
const BUILDS_DIR = resolve(PROJECT_DIR, 'builds');
const AGENTS_DIR = resolve(PROJECT_DIR, 'agents');
const TEMPLATE_DIR = resolve(PROJECT_DIR, 'template');

// ============================================================
// Config
// ============================================================
const SPEC_FILE = process.argv[2];
if (!SPEC_FILE) {
    console.error('Usage: node orchestrator.js <spec.md>');
    process.exit(1);
}

const SPEC_PATH = resolve(SPEC_FILE);

// Derive build folder name from spec filename (e.g. sample-spec.md → sample-spec)
const BUILD_NAME = basename(SPEC_FILE, '.md');
const GAME_DIR = resolve(BUILDS_DIR, BUILD_NAME);
const LOG_DIR = resolve(GAME_DIR, '.logs');
const EXPLAINER_LOG = resolve(LOG_DIR, 'explainer.log');
const STATUS_FILE = resolve(LOG_DIR, 'status.json');

// ============================================================
// Colors for terminal output
// ============================================================
const C = {
    reset: '\x1b[0m',
    bold: '\x1b[1m',
    dim: '\x1b[2m',
    italic: '\x1b[3m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    magenta: '\x1b[35m',
    cyan: '\x1b[36m',
    white: '\x1b[37m',
    bgCyan: '\x1b[46m',
    bgMagenta: '\x1b[45m',
};

// Dynamic terminal width
function getWidth() {
    return process.stdout.columns || 80;
}

// Token usage tracking
const tokenUsage = { input: 0, output: 0, cacheRead: 0, cacheCreate: 0, cost: 0 };

// Agent color map for parallel display
const agentColors = {
    GUARD: C.cyan,
    GAMEPLAY: C.yellow,
    VISUALS: C.magenta,
    INTEGRATOR: C.green,
};

function log(color, prefix, msg) {
    const ts = new Date().toLocaleTimeString('en-US', { hour12: false });
    const line = `  ${C.dim}${ts}${C.reset} ${color}${C.bold}${prefix}${C.reset} ${msg}`;
    console.log(line);
    appendToExplainer(prefix, msg);
}

function logHeader(title) {
    const w = getWidth();
    const pad = Math.max(0, w - title.length - 6);
    console.log('');
    console.log(`${C.bold}${C.cyan}  ┌${'─'.repeat(w - 4)}┐${C.reset}`);
    console.log(`${C.bold}${C.cyan}  │  ${title}${' '.repeat(pad)}│${C.reset}`);
    console.log(`${C.bold}${C.cyan}  └${'─'.repeat(w - 4)}┘${C.reset}`);
    console.log('');
}

function logDivider() {
    const w = getWidth();
    console.log(`${C.dim}  ${'·'.repeat(w - 4)}${C.reset}`);
}

function logTokenSummary() {
    const w = getWidth();
    console.log(`${C.dim}  ${'─'.repeat(w - 4)}${C.reset}`);
    console.log(`  ${C.cyan}Tokens${C.reset}  in: ${C.bold}${tokenUsage.input.toLocaleString()}${C.reset}  out: ${C.bold}${tokenUsage.output.toLocaleString()}${C.reset}  cached: ${C.dim}${tokenUsage.cacheRead.toLocaleString()}${C.reset}  cost: ${C.green}$${tokenUsage.cost.toFixed(4)}${C.reset}`);
}

// ============================================================
// Explainer log
// ============================================================
function appendToExplainer(phase, msg) {
    const ts = new Date().toLocaleTimeString('en-US', { hour12: false });
    try {
        appendFileSync(EXPLAINER_LOG, `[${ts}] [${phase}] ${msg}\n`);
    } catch (e) { /* ignore */ }
}

function updateStatus(phase, step, totalSteps, task, errors = 0, fixes = 0) {
    const status = {
        phase,
        step,
        total_steps: totalSteps,
        current_task: task,
        started_at: new Date().toISOString(),
        errors,
        fixes,
    };
    try {
        writeFileSync(STATUS_FILE, JSON.stringify(status, null, 2));
    } catch (e) { /* ignore */ }
}

// ============================================================
// Display a stream-json event — bordered terminal output
// Each agent gets a colored left border for easy identification
// ============================================================
function displayStreamEvent(agentName, event) {
    const w = getWidth();
    const agentColor = agentColors[agentName] || C.white;
    // Pad all agent tags to same width for alignment (longest: INTEGRATOR = 12 with brackets)
    const maxTagLen = 12; // length of "[INTEGRATOR]"
    const rawTag = `[${agentName}]`;
    const padded = rawTag + ' '.repeat(Math.max(0, maxTagLen - rawTag.length));
    const boxW = w - maxTagLen - 3; // width available for box content
    
    // Colored agent prefix for every line (fixed width)
    function prefix() {
        return `${agentColor}${C.bold}${padded}${C.reset}`;
    }
    
    // Draw a bordered box: ┌─ TITLE ────┐ / │ content │ / └────────────┘
    function box(borderColor, icon, title, content, contentColor = C.reset) {
        const titleStr = `${icon} ${title}`;
        const dashLen = Math.max(0, boxW - titleStr.length - 4);
        console.log(`${prefix()} ${borderColor}┌─ ${titleStr} ${'─'.repeat(dashLen)}┐${C.reset}`);
        const lines = content.split('\n');
        for (const ln of lines) {
            const display = ln.substring(0, boxW - 3);
            const pad = Math.max(0, boxW - display.length - 2);
            console.log(`${prefix()} ${borderColor}│${C.reset} ${contentColor}${display}${C.reset}${' '.repeat(pad)}${borderColor}│${C.reset}`);
        }
        console.log(`${prefix()} ${borderColor}└${'─'.repeat(boxW)}┘${C.reset}`);
    }

    // Single line with accent bar
    function line(borderColor, icon, text) {
        console.log(`${prefix()} ${borderColor}▎${C.reset} ${icon} ${text}`);
    }

    switch (event.type) {
        case 'system':
            if (event.subtype === 'init') {
                line(C.cyan, '●', `${C.cyan}Model: ${C.bold}${event.model}${C.reset}`);
            }
            break;
            
        case 'assistant': {
            const content = event.message?.content;
            if (!content) break;
            
            // Track token usage
            const usage = event.message?.usage;
            if (usage) {
                tokenUsage.input += usage.input_tokens || 0;
                tokenUsage.output += usage.output_tokens || 0;
                tokenUsage.cacheRead += usage.cache_read_input_tokens || 0;
                tokenUsage.cacheCreate += usage.cache_creation_input_tokens || 0;
            }
            
            for (const block of content) {
                if (block.type === 'thinking') {
                    const thinking = (block.thinking || block.text || '').trim();
                    if (thinking) {
                        const truncated = thinking.length > 400 ? thinking.substring(0, 400) + '...' : thinking;
                        box(C.dim, '💭', 'THINKING', truncated, C.dim);
                    }
                } else if (block.type === 'text') {
                    const text = (block.text || '').trim();
                    if (text) {
                        const lines = text.split('\n');
                        const display = lines.length > 10 
                            ? lines.slice(0, 10).join('\n') + `\n... (${lines.length} lines total)`
                            : text;
                        box(C.green, '💬', 'OUTPUT', display, C.green);
                    }
                } else if (block.type === 'tool_use') {
                    const toolName = block.name || 'unknown';
                    const input = block.input || {};
                    
                    switch (toolName) {
                        case 'Write':
                            line(C.yellow, '📝', `${C.yellow}${C.bold}WRITE${C.reset} ${input.file_path || 'file'}`);
                            break;
                        case 'Edit':
                            line(C.yellow, '✏️ ', `${C.yellow}${C.bold}EDIT${C.reset}  ${input.file_path || 'file'}`);
                            break;
                        case 'Read':
                            line(C.blue, '📖', `${C.dim}read ${input.file_path || 'file'}${C.reset}`);
                            break;
                        case 'Bash': {
                            const cmd = (input.command || '').trim();
                            box(C.magenta, '▶', 'COMMAND', cmd.substring(0, boxW * 3), C.magenta);
                            break;
                        }
                        case 'Glob':
                            line(C.blue, '🔍', `${C.dim}glob ${input.pattern || ''}${C.reset}`);
                            break;
                        case 'Grep':
                            line(C.blue, '🔍', `${C.dim}grep ${input.regex || input.pattern || ''}${C.reset}`);
                            break;
                        case 'WebFetch':
                            line(C.cyan, '🌐', `${C.cyan}fetch ${input.url || ''}${C.reset}`);
                            break;
                        case 'TodoWrite':
                            line(C.yellow, '📋', `${C.dim}updating task list${C.reset}`);
                            break;
                        default:
                            line(C.yellow, '🔧', `${C.yellow}${toolName}${C.reset}`);
                    }
                }
            }
            break;
        }
            
        case 'user': {
            const content = event.message?.content;
            if (!content) break;
            
            for (const block of content) {
                if (block.type === 'tool_result') {
                    const resultText = typeof block.content === 'string' ? block.content : '';
                    if (block.is_error) {
                        box(C.red, '✗', 'ERROR', resultText.substring(0, boxW * 5), C.red);
                    } else if (resultText.length > 0) {
                        const lines = resultText.split('\n');
                        if (lines.length <= 4) {
                            for (const l of lines) {
                                console.log(`${prefix()} ${C.dim}  ↳ ${l.substring(0, boxW)}${C.reset}`);
                            }
                        } else {
                            console.log(`${prefix()} ${C.dim}  ↳ ${lines[0].substring(0, boxW)}${C.reset}`);
                            console.log(`${prefix()} ${C.dim}  ↳ ${lines[1].substring(0, boxW)}${C.reset}`);
                            console.log(`${prefix()} ${C.dim}  ↳ ... (${lines.length} lines)${C.reset}`);
                        }
                    }
                }
            }
            break;
        }
            
        case 'result': {
            const usage = event.usage;
            if (usage) {
                tokenUsage.input = usage.input_tokens || 0;
                tokenUsage.output = usage.output_tokens || 0;
                tokenUsage.cacheRead = usage.cache_read_input_tokens || 0;
                tokenUsage.cacheCreate = usage.cache_creation_input_tokens || 0;
            }
            tokenUsage.cost += event.total_cost_usd || 0;
            
            if (event.subtype === 'success') {
                const duration = event.duration_ms ? `${(event.duration_ms / 1000).toFixed(1)}s` : '';
                const turns = event.num_turns || 0;
                const cost = event.total_cost_usd ? `$${event.total_cost_usd.toFixed(4)}` : '';
                console.log(`${prefix()} ${C.green}${C.bold}✓ complete${C.reset} ${C.dim}(${turns} turns, ${duration}, ${cost})${C.reset}`);
            } else {
                console.log(`${prefix()} ${C.red}${C.bold}✗ failed${C.reset} ${C.dim}${event.error || ''}${C.reset}`);
            }
            break;
        }
    }
}

// ============================================================
// Run a Claude agent with FULL live output streaming
// Uses --output-format stream-json --verbose to show thinking,
// tool calls, and results in real-time.
// ============================================================
function runAgent(agentName, prompt, cwd, timeoutMs = 10 * 60 * 1000) {
    return new Promise((resolvePromise) => {
        log(C.magenta, 'ORCHESTRATOR', `Launching ${agentName} agent...`);
        logDivider();
        
        // Write prompt to temp file to avoid command-line length limits
        const promptFile = resolve(LOG_DIR, `${agentName.toLowerCase()}-prompt.txt`);
        writeFileSync(promptFile, prompt, 'utf-8');
        
        const outputFile = resolve(LOG_DIR, `${agentName.toLowerCase()}-output.txt`);
        let finalResult = '';
        let lineBuffer = '';
        let lastEventTime = Date.now();

        // Heartbeat - shows the agent is still alive during long generation gaps
        const maxTagLen = 12;
        const rawTag = `[${agentName}]`;
        const paddedTag = rawTag + ' '.repeat(Math.max(0, maxTagLen - rawTag.length));
        const heartbeat = setInterval(() => {
            const elapsed = Math.round((Date.now() - lastEventTime) / 1000);
            if (elapsed >= 15) {
                const totalElapsed = Math.round((Date.now() - startTime) / 1000);
                process.stdout.write(`${C.dim}${paddedTag} ⏳ generating... ${totalElapsed}s elapsed${C.reset}\n`);
            }
        }, 15000);
        const startTime = Date.now();

        // Use stream-json to get real-time events (thinking, tool calls, results)
        const psCmd = `$p = Get-Content '${promptFile.replace(/'/g, "''")}' -Raw; claude -p $p --output-format stream-json --verbose --dangerously-skip-permissions`;
        
        const child = spawn('powershell.exe', ['-Command', psCmd], {
            cwd,
            stdio: ['ignore', 'pipe', 'pipe'],
            env: { ...process.env },
        });

        // Parse stream-json lines and display nicely
        child.stdout.on('data', (data) => {
            lineBuffer += data.toString();
            lastEventTime = Date.now();
            const lines = lineBuffer.split('\n');
            lineBuffer = lines.pop(); // keep incomplete line in buffer
            
            for (const line of lines) {
                if (!line.trim()) continue;
                try {
                    const event = JSON.parse(line);
                    displayStreamEvent(agentName, event);
                    
                    // Capture final result text
                    if (event.type === 'result') {
                        finalResult = event.result || '';
                    }
                } catch (e) {
                    // Non-JSON line, just print it
                    process.stdout.write(line + '\n');
                }
            }
        });

        // Stream stderr 
        child.stderr.on('data', (data) => {
            const text = data.toString();
            process.stderr.write(`${C.dim}${text}${C.reset}`);
        });

        // Timeout handler
        const timer = setTimeout(() => {
            log(C.red, agentName, `TIMEOUT after ${timeoutMs / 1000}s - killing agent`);
            child.kill('SIGTERM');
        }, timeoutMs);

        child.on('close', (code) => {
            clearTimeout(timer);
            clearInterval(heartbeat);
            // Process any remaining buffer
            if (lineBuffer.trim()) {
                try {
                    const event = JSON.parse(lineBuffer);
                    displayStreamEvent(agentName, event);
                    if (event.type === 'result') {
                        finalResult = event.result || '';
                    }
                } catch (e) { /* ignore */ }
            }
            
            logDivider();
            
            // Save output to log file
            try { writeFileSync(outputFile, finalResult); } catch (e) { /* ignore */ }

            if (code === 0) {
                log(C.green, agentName, `Completed (exit 0, ${finalResult.length} chars)`);
                resolvePromise({ success: true, output: finalResult });
            } else {
                log(C.red, agentName, `Exited with code ${code}`);
                resolvePromise({ success: false, output: finalResult, error: `Exit code ${code}` });
            }
        });

        child.on('error', (err) => {
            clearTimeout(timer);
            clearInterval(heartbeat);
            logDivider();
            log(C.red, agentName, `Spawn error: ${err.message}`);
            resolvePromise({ success: false, output: finalResult, error: err.message });
        });
    });
}

// ============================================================
// Run multiple agents in PARALLEL — returns when ALL complete
// ============================================================
function runAgentsParallel(agents) {
    logHeader(`PARALLEL: ${agents.map(a => a.name).join(' + ')}`);
    log(C.magenta, 'ORCHESTRATOR', `Launching ${agents.length} agents in parallel...`);
    
    const promises = agents.map(({ name, prompt, cwd, timeout }) =>
        runAgent(name, prompt, cwd, timeout)
    );
    
    return Promise.all(promises);
}

// ============================================================
// Agent prompts (3-phase pipeline: Guard → Parallel Build → Integrate)
// ============================================================
function getGuardPrompt(specContent) {
    const agentInstructions = readFileSync(resolve(AGENTS_DIR, 'guard.md'), 'utf-8');
    return `${agentInstructions}\n\n---\n\nSPEC:\n\n${specContent}`;
}

function getGameplayPrompt(specContent, plan) {
    const agentInstructions = readFileSync(resolve(AGENTS_DIR, 'gameplay.md'), 'utf-8');
    return `${agentInstructions}\n\n---\n\nBUILD PLAN (focus on the GAMEPLAY section — ignore VISUALS, another agent handles that):\n${plan}\n\n---\n\nORIGINAL SPEC:\n\n${specContent}`;
}

function getVisualsPrompt(specContent, plan) {
    const agentInstructions = readFileSync(resolve(AGENTS_DIR, 'visuals.md'), 'utf-8');
    return `${agentInstructions}\n\n---\n\nBUILD PLAN (focus on the VISUALS section — ignore GAMEPLAY, another agent handles that):\n${plan}\n\n---\n\nORIGINAL SPEC:\n\n${specContent}`;
}

function getIntegratorPrompt(specContent, plan) {
    const agentInstructions = readFileSync(resolve(AGENTS_DIR, 'integrator.md'), 'utf-8');
    return `${agentInstructions}\n\n---\n\nBUILD PLAN (two agents built in parallel — read their files to see what they actually created):\n${plan}\n\n---\n\nORIGINAL SPEC:\n\n${specContent}`;
}

// ============================================================
// Copy template directory recursively (without node_modules)
// ============================================================
function copyTemplate(src, dest) {
    mkdirSync(dest, { recursive: true });
    for (const entry of readdirSync(src, { withFileTypes: true })) {
        if (entry.name === 'node_modules' || entry.name === '.git') continue;
        const srcPath = join(src, entry.name);
        const destPath = join(dest, entry.name);
        if (entry.isDirectory()) {
            copyTemplate(srcPath, destPath);
        } else {
            copyFileSync(srcPath, destPath);
        }
    }
}

// ============================================================
// Setup
// ============================================================
function setup() {
    // Stylish ASCII banner
    console.log('');
    console.log(`${C.cyan}${C.bold}   ██████╗██╗      █████╗ ██╗   ██╗██████╗ ██╗  ██╗██╗███████╗${C.reset}`);
    console.log(`${C.cyan}${C.bold}  ██╔════╝██║     ██╔══██╗██║   ██║██╔══██╗██║ ██╔╝██║██╔════╝${C.reset}`);
    console.log(`${C.cyan}${C.bold}  ██║     ██║     ███████║██║   ██║██║  ██║█████╔╝ ██║█████╗  ${C.reset}`);
    console.log(`${C.cyan}${C.bold}  ██║     ██║     ██╔══██║██║   ██║██║  ██║██╔═██╗ ██║██╔══╝  ${C.reset}`);
    console.log(`${C.cyan}${C.bold}  ╚██████╗███████╗██║  ██║╚██████╔╝██████╔╝██║  ██╗██║███████╗${C.reset}`);
    console.log(`${C.cyan}${C.bold}   ╚═════╝╚══════╝╚═╝  ╚═╝ ╚═════╝ ╚═════╝ ╚═╝  ╚═╝╚═╝╚══════╝${C.reset}`);
    console.log(`${C.dim}  Autonomous Game Builder  ·  created by Vincent Perez${C.reset}`);
    console.log('');

    // Check spec file
    if (!existsSync(SPEC_PATH)) {
        console.error(`${C.red}ERROR: Spec file '${SPEC_FILE}' not found${C.reset}`);
        process.exit(1);
    }

    // Create build directory fresh from template
    if (existsSync(GAME_DIR)) {
        log(C.yellow, 'SETUP', `Build folder exists: ${GAME_DIR}`);
        log(C.yellow, 'SETUP', 'Removing old build...');
        rmSync(GAME_DIR, { recursive: true, force: true });
    }

    log(C.blue, 'SETUP', `Creating build: builds/${BUILD_NAME}/`);
    copyTemplate(TEMPLATE_DIR, GAME_DIR);
    
    // Create logs dir inside build
    mkdirSync(LOG_DIR, { recursive: true });

    // Install npm deps (suppress verbose output)
    log(C.blue, 'SETUP', 'Installing npm dependencies...');
    const npmInstall = spawn('npm', ['install', '--silent'], {
        cwd: GAME_DIR,
        stdio: ['ignore', 'ignore', 'pipe'],
        shell: true,
    });

    return new Promise((res) => {
        npmInstall.on('close', () => {
            log(C.green, 'SETUP', 'Dependencies installed');
            
            // Initialize logs
            writeFileSync(EXPLAINER_LOG, `=== CLAUDKIE Game Builder ===\nStarted: ${new Date().toISOString()}\nSpec: ${SPEC_FILE}\nBuild: ${GAME_DIR}\n\n`);
            updateStatus('initializing', 0, 2, 'Setting up');
            
            log(C.green, 'SETUP', `Spec: ${SPEC_FILE}`);
            log(C.green, 'SETUP', `Build dir: builds/${BUILD_NAME}/`);
            res();
        });
    });
}

// ============================================================
// Main orchestration pipeline (3 phases: Guard → Parallel Build → Integrate)
// ============================================================
async function main() {
    const buildStartTime = Date.now();
    await setup();

    const specContent = readFileSync(SPEC_PATH, 'utf-8');

    // ── Phase 1: Guard + Plan Agent ────────────────────────
    logHeader('Phase 1/3: GUARD + PLAN');
    updateStatus('guard-plan', 1, 3, 'Security scan + build planning');
    
    const guardResult = await runAgent('GUARD', getGuardPrompt(specContent), PROJECT_DIR, 3 * 60 * 1000);
    const plan = guardResult.output || 'Build the game as specified with Three.js.';
    
    // Check for critical security issues
    if (plan.toLowerCase().includes('critical') && plan.toLowerCase().includes('reject')) {
        log(C.red, 'GUARD', 'CRITICAL: Spec may contain adversarial content!');
        log(C.yellow, 'GUARD', 'Proceeding with caution...');
    } else {
        log(C.green, 'GUARD', 'Spec OK — plan ready');
    }
    logTokenSummary();

    // ── Phase 2: Parallel Build (Gameplay + Visuals) ───────
    logHeader('Phase 2/3: PARALLEL BUILD');
    updateStatus('parallel-build', 2, 3, 'Building gameplay + visuals in parallel');

    const parallelResults = await runAgentsParallel([
        { name: 'GAMEPLAY', prompt: getGameplayPrompt(specContent, plan), cwd: GAME_DIR, timeout: 10 * 60 * 1000 },
        { name: 'VISUALS', prompt: getVisualsPrompt(specContent, plan), cwd: GAME_DIR, timeout: 10 * 60 * 1000 },
    ]);
    
    const [gameplayResult, visualsResult] = parallelResults;
    if (!gameplayResult.success) log(C.yellow, 'GAMEPLAY', 'Gameplay agent had issues — integrator will fix');
    if (!visualsResult.success) log(C.yellow, 'VISUALS', 'Visuals agent had issues — integrator will fix');
    logTokenSummary();

    // ── Phase 3: Integration Agent ─────────────────────────
    logHeader('Phase 3/3: INTEGRATE + FIX + POLISH');
    updateStatus('integration', 3, 3, 'Wiring, building, fixing, polishing');

    const integratorResult = await runAgent('INTEGRATOR', getIntegratorPrompt(specContent, plan), GAME_DIR, 10 * 60 * 1000);
    
    if (!integratorResult.success) {
        log(C.yellow, 'INTEGRATOR', 'Integrator exited with issues — game may still work');
    }
    logTokenSummary();

    // ── Done ───────────────────────────────────────────────
    const elapsed = Date.now() - buildStartTime;
    const mins = Math.floor(elapsed / 60000);
    const secs = Math.floor((elapsed % 60000) / 1000);
    const timeStr = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;

    logHeader('BUILD COMPLETE');
    updateStatus('complete', 3, 3, 'Game built');
    
    log(C.green, '✓', `Build: builds/${BUILD_NAME}/`);
    log(C.green, '⏱', `Total build time: ${timeStr}`);

    // List created files
    const gameFiles = listGameFiles();
    log(C.cyan, '📁', `Files: ${gameFiles.join(', ')}`);

    // Auto-launch Vite dev server and open browser
    logHeader('LAUNCHING GAME');
    log(C.green, '🎮', 'Starting Vite dev server...');
    
    const vite = spawn('npx', ['vite', '--host', '--open'], {
        cwd: GAME_DIR,
        stdio: 'inherit',
        shell: true,
    });

    vite.on('error', (err) => {
        log(C.red, '✗', `Vite failed: ${err.message}`);
    });

    vite.on('close', (code) => {
        log(C.dim, '●', `Vite exited (${code})`);
    });
}

function listGameFiles() {
    const files = [];
    function walk(dir, prefix = '') {
        try {
            for (const entry of readdirSync(dir, { withFileTypes: true })) {
                if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git' || entry.name === '.logs') continue;
                if (entry.isDirectory()) {
                    walk(resolve(dir, entry.name), prefix + entry.name + '/');
                } else {
                    files.push(prefix + entry.name);
                }
            }
        } catch (e) { /* ignore */ }
    }
    walk(GAME_DIR);
    return files;
}

main().catch(err => {
    console.error(`${C.red}FATAL: ${err.message}${C.reset}`);
    process.exit(1);
});
